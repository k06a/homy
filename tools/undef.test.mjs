// No name in the game is used without being declared: node tools/undef.test.mjs
// The game is one script made of src/game/*.js in the order of their names, so a name declared at the top of any file is known in all.
// Parallel work breaks exactly here: one PR deletes a name (a version gate collapsed by the generator version floor), another, written
// before that, still reads it. Each PR is green alone, the two together throw a ReferenceError only where the new code runs
// (2026-12-02: the estates of gw 72 read STR, deleted by the floor; every town with an estate failed to generate, and no golden world
// reached one). The check is the rule of ESLint's no-undef (https://eslint.org/docs/latest/rules/no-undef) over the scopes of the
// language (as eslint-scope builds them: function scopes for var and function declarations, block scopes for let, const and class),
// done with the parser the build already has (acorn). `typeof X` may name what is not there: that is how the game asks.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';
import * as acorn from 'acorn';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, 'src/game');

// what the page and the worker give the game beyond what node itself has (those are taken from globalThis): exactly the ones the game
// uses today, so a new one is added here by hand and on purpose
const ENV = new Set(`window document self location history screen localStorage sessionStorage indexedDB IDBKeyRange innerWidth innerHeight
  devicePixelRatio matchMedia getComputedStyle requestAnimationFrame addEventListener removeEventListener postMessage prompt confirm
  Worker MutationObserver ResizeObserver IntersectionObserver Audio OfflineAudioContext MediaStream RTCPeerConnection RTCRtpReceiver
  XRWebGLLayer GPUTextureUsage GPUBufferUsage GPUMapMode arguments`.split(/\s+/));
// what the build puts around the game (build/build.mjs: BUILD, NOTES, the WASM cores, the item tables) and what the item files export to it
const built = () => {
  const r = new Set(), b = fs.readFileSync(path.join(ROOT, 'build/build.mjs'), 'utf8'), dir = path.join(ROOT, 'build/items');
  for (const m of b.matchAll(/const (\w+)=/g)) r.add(m[1]);   // (the build's own code writes "const a = ", the script it makes "const A=")
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.mjs'))) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/^export const (\w+) =/gm)) r.add(m[1]);
  return r;
};

// ----- the scopes -----
const names = (p, out) => {   // the names a pattern binds
  if (!p) return out;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') for (const q of p.properties) names(q.type === 'RestElement' ? q.argument : q.value, out);
  else if (p.type === 'ArrayPattern') for (const q of p.elements) names(q, out);
  else if (p.type === 'AssignmentPattern') names(p.left, out);
  else if (p.type === 'RestElement') names(p.argument, out);
  return out;
};
const FN = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
const kids = n => { const r = []; for (const k in n) { const v = n[k]; if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === 'string') r.push(c); } else if (v && typeof v.type === 'string') r.push(v); } return r; };
// var and function declarations anywhere under a function (not inside the functions within) belong to that function
const hoist = (n, S) => {
  if (n.type === 'VariableDeclaration' && n.kind === 'var') for (const d of n.declarations) for (const x of names(d.id, [])) S.v.add(x);
  if (n.type === 'FunctionDeclaration') { if (n.id) S.v.add(n.id.name); return; }
  if (FN.has(n.type) || n.type === 'StaticBlock') return;
  for (const c of kids(n)) hoist(c, S);
};
// let, const, class and function declarations standing directly in a list of statements belong to its block
const block = (list, S) => {
  for (const n of list) {
    if (n.type === 'VariableDeclaration' && n.kind !== 'var') for (const d of n.declarations) for (const x of names(d.id, [])) S.v.add(x);
    else if ((n.type === 'ClassDeclaration' || n.type === 'FunctionDeclaration') && n.id) S.v.add(n.id.name);
  }
};
const scope = up => ({ v: new Set(), up });
const has = (S, x) => { for (; S; S = S.up) if (S.v.has(x)) return true; return false; };

export const undef = (src, env = ENV) => {
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', locations: true, allowReturnOutsideFunction: true }), bad = [];
  const ref = (id, S) => { const x = id.name; if (!has(S, x) && !env.has(x) && !(x in globalThis)) bad.push({ name: x, line: id.loc.start.line }); };
  // the parts of a binding pattern that are read: defaults and computed keys
  const pat = (p, S) => {
    if (!p || p.type === 'Identifier') return;
    if (p.type === 'ObjectPattern') for (const q of p.properties) { if (q.type === 'RestElement') pat(q.argument, S); else { if (q.computed) walk(q.key, S); pat(q.value, S); } }
    else if (p.type === 'ArrayPattern') for (const q of p.elements) pat(q, S);
    else if (p.type === 'AssignmentPattern') { pat(p.left, S); walk(p.right, S); }
    else if (p.type === 'RestElement') pat(p.argument, S);
    else walk(p, S);   // (a member expression as the target of a for-in, say)
  };
  const fn = (n, S) => {
    const F = scope(S); if (n.type === 'FunctionExpression' && n.id) F.v.add(n.id.name);
    for (const p of n.params) for (const x of names(p, [])) F.v.add(x);
    if (n.body.type === 'BlockStatement') { hoist(n.body, F); block(n.body.body, F); }
    for (const p of n.params) pat(p, F);
    if (n.body.type === 'BlockStatement') for (const c of n.body.body) walk(c, F); else walk(n.body, F);
  };
  const walk = (n, S) => {
    if (!n) return;
    switch (n.type) {
      case 'Identifier': ref(n, S); return;
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': fn(n, S); return;
      case 'ClassDeclaration': case 'ClassExpression': { const C = scope(S); if (n.id) C.v.add(n.id.name); walk(n.superClass, S); for (const m of n.body.body) walk(m, C); return; }
      case 'MethodDefinition': case 'PropertyDefinition': case 'Property': if (n.computed) walk(n.key, S); walk(n.value, S); return;
      case 'StaticBlock': { const B = scope(S); hoist({ type: 'BlockStatement', body: n.body }, B); block(n.body, B); for (const c of n.body) walk(c, B); return; }
      case 'MemberExpression': walk(n.object, S); if (n.computed) walk(n.property, S); return;
      case 'UnaryExpression': if (n.operator === 'typeof' && n.argument.type === 'Identifier') return; walk(n.argument, S); return;
      case 'LabeledStatement': walk(n.body, S); return;
      case 'BreakStatement': case 'ContinueStatement': case 'MetaProperty': return;
      case 'VariableDeclaration': for (const d of n.declarations) { pat(d.id, S); walk(d.init, S); } return;
      case 'BlockStatement': { const B = scope(S); block(n.body, B); for (const c of n.body) walk(c, B); return; }
      case 'SwitchStatement': { walk(n.discriminant, S); const B = scope(S); for (const c of n.cases) block(c.consequent, B); for (const c of n.cases) { walk(c.test, B); for (const q of c.consequent) walk(q, B); } return; }
      case 'ForStatement': { const B = scope(S); if (n.init && n.init.type === 'VariableDeclaration') block([n.init], B); walk(n.init, B); walk(n.test, B); walk(n.update, B); walk(n.body, B); return; }
      case 'ForInStatement': case 'ForOfStatement': { const B = scope(S); if (n.left.type === 'VariableDeclaration') block([n.left], B); walk(n.left, B); walk(n.right, B); walk(n.body, B); return; }
      case 'CatchClause': { const B = scope(S); for (const x of names(n.param, [])) B.v.add(x); pat(n.param, B); block(n.body.body, B); for (const c of n.body.body) walk(c, B); return; }
      default: for (const c of kids(n)) walk(c, S);
    }
  };
  const G = scope(null); hoist(ast, G); block(ast.body, G);
  for (const c of ast.body) walk(c, G);
  return bad;
};

// ----- the rule knows the language: what it must catch and what it must leave alone -----
const U = s => [...new Set(undef(s, new Set(['undefined', 'arguments'])).map(b => b.name))].join();
assert.equal(U('const a = 1; function f(b) { return a + b + c; }'), 'c', 'a name nobody declares');
assert.equal(U('f(); function f() { return g(); var g = () => 1; }'), '', 'function and var declarations are known before their line');
assert.equal(U('{ let a = 1; } a;'), 'a', 'let stays in its block');
assert.equal(U('if (1) { var a = 1; } a; for (let i = 0; i < 2; i++) i; i;'), 'i', 'var leaves its block, a loop variable does not');
assert.equal(U('const { a, b: [c, ...d], ...e } = {}, f = ({ g = a }, ...h) => a + c + d + e + g + h; f;'), '', 'patterns bind every name in them');
assert.equal(U('const o = { k: 1, m() { return this.k; }, [x]: 2 }; o.z.w; o[y];'), 'x,y', 'keys and members are not names, computed ones are');
assert.equal(U('typeof Later !== "undefined" && 1; try { q; } catch (e) { e; } l: for (;;) break l;'), 'q', 'typeof may ask for what is not there');
assert.equal(U('class A extends B { static s = A; m(a = c) { return a; } } new A; const E = class F { m() { return F; } }; E; F;'), 'B,c,F', 'classes');
assert.equal(U('switch (1) { case 1: { let a; a; } case 2: const b = 1; b; } b; (function n() { n; arguments; })(); n;'), 'b,n', 'switch blocks and the name of a function expression');
assert.equal(U('const lp = al => STR ? al : null; lp;'), 'STR', 'the fault of 2026-12-02: a gate constant that the floor deleted');

// ----- the game -----
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.js')).sort(), at = []; let src = '', line = 1;
  for (const f of files) { const s = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\n?$/, '\n'); at.push([line, f]); src += s; line += s.split('\n').length - 1; }
  const where = l => { let i = at.length - 1; while (at[i][0] > l) i--; return `${at[i][1]}:${l - at[i][0] + 1}`; };
  const B = built(); assert.ok(B.has('BUILD') && B.has('ITEM_DEFS') && B.has('CAR'), 'the names of the build are found');
  const bad = undef(src, new Set([...ENV, ...B])), by = new Map();
  for (const b of bad) { const e = by.get(b.name) || []; e.push(where(b.line)); by.set(b.name, e); }
  for (const [name, w] of by) console.log(`✗ ${name} is not declared anywhere: ${w.slice(0, 4).join(', ')}${w.length > 4 ? ` and ${w.length - 4} more` : ''}`);
  assert.equal(by.size, 0, by.size + ' name(s) used without being declared: ' + [...by.keys()].join(', '));
  console.log(`ok: every name used in src/game is declared (${files.length} files, ${line - 1} lines)`);
}

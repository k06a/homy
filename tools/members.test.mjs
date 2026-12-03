// No module of the game is asked for a method it does not have.
// tools/undef.test.mjs finds a NAME nobody declares; this is the same hole one level down. Build 493 moved eleven "where is the ground"
// finders into one (71_ground.js) and took `Town.ground` away; build 494, written before, still called it for a train put on its track
// (79_train.js). Git merged them cleanly, every name was declared, the bundle built and the page loaded: the call only throws when its
// line runs. So it is looked for in the whole source: every `Mod.name(...)` where Mod is one of the game's own objects (a top-level
// `const Mod = { ... }`) must find `name` among what that object is given anywhere: the keys of its literal, `Mod.name = ...`,
// `this.name = ...` inside its own methods, `Object.assign(Mod, { ... })`. An object put together in a way this cannot read (a spread,
// a computed key, Object.assign from something that is not a literal) is left alone.
// And one step further (2026-12-03): a name that is there and is no function. Build 525 made `Mem.top` a number (the deepest level of the
// memory ladder) while another change, written before, called `Mem.top(5)` for the list of the heaviest parts; the list was renamed and one
// caller, in the code a land worker runs, was missed. The name was declared and the member was there, so nothing here saw it: the worker
// threw on every question about its memory, the page waited for an answer that never came and a picture run was killed after 40 minutes.
// So a member that is called must be given a function in plain sight somewhere: a method, a function, a name that may hold one, or
// the slot `null` that somebody fills. A number, a text, a list, an object, a `new` thing or the result of a call is none (a function
// made by a call is written as a method that calls it).
//   node tools/members.test.mjs
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { source, ROOT } from './gen/load.mjs';
const terser = await import(pathToFileURL(path.join(ROOT, 'node_modules/terser/main.js')));
const { AST_VarDef, AST_Object, AST_ObjectKeyVal, AST_ConciseMethod, AST_ObjectGetter, AST_ObjectSetter, AST_Expansion, AST_Assign, AST_Dot, AST_SymbolRef, AST_Call, AST_This, AST_Lambda, AST_Arrow, AST_Constant, AST_Null, AST_Array, AST_Unary, AST_Binary, AST_Conditional, AST_New, AST_Sequence, TreeWalker } = await import(pathToFileURL(path.join(ROOT, 'node_modules/terser/lib/ast.js')));   // (the same module the parser builds its tree from)
const PROTO = new Set(Object.getOwnPropertyNames(Object.prototype));
// may this value be a function? (what cannot be told is taken for one, except the result of a call)
const may = v => {
  if (v instanceof AST_Lambda || v instanceof AST_Null) return true;
  if (v instanceof AST_Constant || v instanceof AST_Array || v instanceof AST_Object || v instanceof AST_Unary || v instanceof AST_New || v instanceof AST_Call) return false;
  if (v instanceof AST_Assign) return v.operator === '=' ? may(v.right) : false;   // (before AST_Binary: an assignment is one of those to the parser)
  if (v instanceof AST_Binary) return ['||', '&&', '??'].includes(v.operator) ? may(v.left) || may(v.right) : false;
  if (v instanceof AST_Conditional) return may(v.consequent) || may(v.alternative);
  if (v instanceof AST_Sequence) return may(v.expressions[v.expressions.length - 1]);
  return true;
};
// → [{ mod, name, line, val }]: calls of a method the module does not have, or (val) of a member that is never given a function
export async function missing(code) {
  const r = await terser.minify(code, { parse: {}, compress: false, mangle: false, format: { ast: true, code: false } }); if (r.error) throw r.error;
  const ast = r.ast; ast.figure_out_scope({});
  const mods = new Map();   // the definition of a name → { name, keys, open: it cannot be read whole }
  const keyOf = p => typeof p.key === 'string' ? p.key : p.key && typeof p.key.name === 'string' && !(p.key instanceof AST_SymbolRef) ? p.key.name : null;
  const give = (M, k, fn) => { M.keys.set(k, M.keys.get(k) || fn); };
  const take = (M, obj) => { for (const p of obj.properties) { const k = p instanceof AST_Expansion ? null : (p instanceof AST_ObjectKeyVal || p instanceof AST_ConciseMethod || p instanceof AST_ObjectGetter || p instanceof AST_ObjectSetter) ? keyOf(p) : null; if (k == null) M.open = true; else give(M, k, p instanceof AST_ObjectKeyVal ? may(p.value) : true); } };
  // 1. the objects: const X = { ... } anywhere (the game is one function; a name declared twice in different scopes has two definitions)
  ast.walk(new TreeWalker(n => { if (n instanceof AST_VarDef && n.value instanceof AST_Object && n.name.thedef && (n.name.thedef.orig.length === 1)) { const M = { name: n.name.name, keys: new Map(), open: false, obj: n.value }; take(M, n.value); mods.set(n.name.thedef, M); } }));
  const modOf = e => e instanceof AST_SymbolRef && e.thedef ? mods.get(e.thedef) : null;
  // 2. what they are given later: X.k = …, Object.assign(X, {…}), and this.k = … inside the methods of the literal
  ast.walk(new TreeWalker(n => {
    if (n instanceof AST_Assign && n.left instanceof AST_Dot) { const M = modOf(n.left.expression); if (M) give(M, n.left.property, may(n)); }
    if (n instanceof AST_Call && n.expression instanceof AST_Dot && n.expression.property === 'assign' && n.expression.expression instanceof AST_SymbolRef && n.expression.expression.name === 'Object' && n.args.length) {
      const M = modOf(n.args[0]); if (M) for (const a of n.args.slice(1)) { if (a instanceof AST_Object) take(M, a); else M.open = true; }
    }
    // a module handed to something that may fill it (a function taking it as an argument) is not followed: only calls on the name itself count
  }));
  for (const M of mods.values()) M.obj.walk(new TreeWalker(function (n) {
    if (n instanceof AST_Lambda && !(n instanceof AST_Arrow) && this.parent() && !(this.parent() instanceof AST_ConciseMethod || this.parent() instanceof AST_ObjectKeyVal || this.parent() instanceof AST_ObjectGetter || this.parent() instanceof AST_ObjectSetter)) return true;   // (a plain function inside has a `this` of its own)
    if (n instanceof AST_Assign && n.left instanceof AST_Dot && n.left.expression instanceof AST_This) give(M, n.left.property, may(n));
  }));
  // 3. the calls
  const out = [];
  ast.walk(new TreeWalker(n => {
    if (!(n instanceof AST_Call) || !(n.expression instanceof AST_Dot)) return;
    const M = modOf(n.expression.expression), k = n.expression.property; if (!M || M.open || typeof k !== 'string') return;
    if (!M.keys.has(k)) { if (!PROTO.has(k)) out.push({ mod: M.name, name: k, line: n.start.line }); }
    else if (!M.keys.get(k)) out.push({ mod: M.name, name: k, line: n.start.line, val: true });
  }));
  return out;
}
let src = await source(); const t0 = Date.now(), lines = src.split('\n'), files = []; lines.forEach((l, i) => { const m = /^\/\/ ---- (\S+) ----$/.exec(l); if (m) files.push([i, m[1]]); });
const where = line => { let f = null; for (const e of files) { if (e[0] < line) f = e; else break; } return f ? `${f[1]}:${line - f[0] - 1}` : `line ${line}`; };
const bad = [], by = new Map();
for (const m of await missing(src)) { const k = (m.val ? 'called and no function: ' : 'called and not there: ') + m.mod + '.' + m.name + '()'; (by.get(k) || by.set(k, []).get(k)).push(where(m.line)); }
for (const [k, w] of by) bad.push(`${k} (${w.slice(0, 4).join(', ')}${w.length > 4 ? ', …' : ''})`);
// the check itself: a method taken away is found, and a member that is only ever a value (a number, the result of a call); one given
// later, one set through this, a slot to be filled, a name that may hold a function and an object that cannot be read are not
const self = (await missing(`(()=>{ const mk = () => 3, A = { f() { this.g = () => 1; this.top = mk(); this.cb = mk; }, h: 1, slot: null, n: 0 }, B = { ...A }, C = { x() {} }; A.late = () => 2; A.n = A.n + 1; Object.assign(C, { y() {}, z: [1] });
  A.f(); A.g(); A.late(); A.gone(); B.any(); C.x(); C.y(); C.lost(); A.toString(); A.h(); A.top(5); A.slot(); A.cb(); A.n(); C.z(); })();`)).map(m => m.mod + '.' + m.name + (m.val ? '=' : '')).join();
if (self !== 'A.gone,C.lost,A.h=,A.top=,A.n=,C.z=') bad.push(`the check itself: found "${self}" in the sample, want "A.gone,C.lost,A.h=,A.top=,A.n=,C.z="`);
if (bad.length) { for (const b of bad) console.log('✗ ' + b); console.log(`${bad.length} methods are called on modules that do not have them as functions`); process.exit(1); }
console.log(`OK every method called on a module of the game is a function it has, ${Date.now() - t0} ms`);

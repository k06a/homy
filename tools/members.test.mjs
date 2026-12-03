// No module of the game is asked for a method it does not have.
// tools/undef.test.mjs finds a NAME nobody declares; this is the same hole one level down. Build 493 moved eleven "where is the ground"
// finders into one (71_ground.js) and took `Town.ground` away; build 494, written before, still called it for a train put on its track
// (79_train.js). Git merged them cleanly, every name was declared, the bundle built and the page loaded: the call only throws when its
// line runs. So it is looked for in the whole source: every `Mod.name(...)` where Mod is one of the game's own objects (a top-level
// `const Mod = { ... }`) must find `name` among what that object is given anywhere: the keys of its literal, `Mod.name = ...`,
// `this.name = ...` inside its own methods, `Object.assign(Mod, { ... })`. An object put together in a way this cannot read (a spread,
// a computed key, Object.assign from something that is not a literal) is left alone.
// The same pass finds a method that is also GIVEN A VALUE (`this.top = 3` beside `top(n) {}`): build 525 made `Mem.top` a number,
// build 532 a method; the merge was clean and the call threw once a minute in a frame and in every worker.
// And a name that is there and is never a function (2026-12-03): after `Mem.top(n)` was renamed, one caller was left in the code a land
// worker runs, calling the number `Mem.top`. No name was missing and no method was given a value, so neither check above saw it: the
// worker threw on every question about its memory, the page waited for an answer that never came, and the picture run of a release
// was killed after 40 minutes. So a member that is called must be given a function in plain sight somewhere: a method, a function, a
// name that may hold one, or the slot `null` that somebody fills. A number, a text, a list, an object, a `new` thing or the result
// of a call is none (a function made by a call is written as a method that calls it).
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
// → [{ mod, name, line }]: calls of a method the module does not have; with val: of a member that is nowhere given a function; with clash: see there
export async function missing(code) {
  const r = await terser.minify(code, { parse: {}, compress: false, mangle: false, format: { ast: true, code: false } }); if (r.error) throw r.error;
  const ast = r.ast; ast.figure_out_scope({});
  const clash = [];   // a method of a module that is also given a value (X.k = 5, this.k = f()): the call then throws when its line runs.
  // (X.k = saved or X.k = s.saved, a name, is a method put back by whoever stood in for it: a measuring harness, a test hook)
  const meth = M => { if (!M.meth) { M.meth = new Set(); for (const p of M.obj.properties) if (p instanceof AST_ConciseMethod || (p instanceof AST_ObjectKeyVal && p.value instanceof AST_Lambda)) { const k = keyOf(p); if (k) M.meth.add(k); } } return M.meth; };
  const given = (M, n) => { const k = n.left.property; if (typeof k === 'string' && n.operator === '=' && !(n.right instanceof AST_Lambda) && !(n.right instanceof AST_SymbolRef) && !(n.right instanceof AST_Dot) && meth(M).has(k)) clash.push({ mod: M.name, name: k, line: n.start.line, clash: true }); };
  const mods = new Map();   // the definition of a name → { name, keys, open: it cannot be read whole }
  const keyOf = p => typeof p.key === 'string' ? p.key : p.key && typeof p.key.name === 'string' && !(p.key instanceof AST_SymbolRef) ? p.key.name : null;
  const give = (M, k, fn) => { M.fn.set(k, M.fn.get(k) || fn); };   // may the member be a function anywhere it is given
  const take = (M, obj) => { for (const p of obj.properties) { const k = p instanceof AST_Expansion ? null : (p instanceof AST_ObjectKeyVal || p instanceof AST_ConciseMethod || p instanceof AST_ObjectGetter || p instanceof AST_ObjectSetter) ? keyOf(p) : null; if (k == null) M.open = true; else { M.keys.add(k); give(M, k, p instanceof AST_ObjectKeyVal ? may(p.value) : true); } } };
  // 1. the objects: const X = { ... } anywhere (the game is one function; a name declared twice in different scopes has two definitions)
  ast.walk(new TreeWalker(n => { if (n instanceof AST_VarDef && n.value instanceof AST_Object && n.name.thedef && (n.name.thedef.orig.length === 1)) { const M = { name: n.name.name, keys: new Set(), fn: new Map(), open: false, obj: n.value }; take(M, n.value); mods.set(n.name.thedef, M); } }));
  const modOf = e => e instanceof AST_SymbolRef && e.thedef ? mods.get(e.thedef) : null;
  // 2. what they are given later: X.k = …, Object.assign(X, {…}), and this.k = … inside the methods of the literal
  ast.walk(new TreeWalker(n => {
    if (n instanceof AST_Assign && n.left instanceof AST_Dot) { const M = modOf(n.left.expression); if (M) { M.keys.add(n.left.property); give(M, n.left.property, may(n)); given(M, n); } }
    if (n instanceof AST_Call && n.expression instanceof AST_Dot && n.expression.property === 'assign' && n.expression.expression instanceof AST_SymbolRef && n.expression.expression.name === 'Object' && n.args.length) {
      const M = modOf(n.args[0]); if (M) for (const a of n.args.slice(1)) { if (a instanceof AST_Object) take(M, a); else M.open = true; }
    }
    // a module handed to something that may fill it (a function taking it as an argument) is not followed: only calls on the name itself count
  }));
  for (const M of mods.values()) M.obj.walk(new TreeWalker(function (n) {
    if (n instanceof AST_Lambda && !(n instanceof AST_Arrow) && this.parent() && !(this.parent() instanceof AST_ConciseMethod || this.parent() instanceof AST_ObjectKeyVal || this.parent() instanceof AST_ObjectGetter || this.parent() instanceof AST_ObjectSetter)) return true;   // (a plain function inside has a `this` of its own)
    if (n instanceof AST_Assign && n.left instanceof AST_Dot && n.left.expression instanceof AST_This) { M.keys.add(n.left.property); give(M, n.left.property, may(n)); given(M, n); }
  }));
  // 3. the calls
  const out = [];
  ast.walk(new TreeWalker(n => {
    if (!(n instanceof AST_Call) || !(n.expression instanceof AST_Dot)) return;
    const M = modOf(n.expression.expression), k = n.expression.property; if (!M || M.open || typeof k !== 'string') return;
    if (!M.keys.has(k)) { if (!PROTO.has(k)) out.push({ mod: M.name, name: k, line: n.start.line }); }
    else if (M.fn.get(k) === false) out.push({ mod: M.name, name: k, line: n.start.line, val: true });
  }));
  return out.concat(clash);
}
let src = await source(); const t0 = Date.now(), lines = src.split('\n'), files = []; lines.forEach((l, i) => { const m = /^\/\/ ---- (\S+) ----$/.exec(l); if (m) files.push([i, m[1]]); });
const where = line => { let f = null; for (const e of files) { if (e[0] < line) f = e; else break; } return f ? `${f[1]}:${line - f[0] - 1}` : `line ${line}`; };
const bad = [], by = new Map();
const all = await missing(src), over = all.filter(m => m.clash);
for (const m of all.filter(m => !m.clash && !m.val)) { const k = m.mod + '.' + m.name; (by.get(k) || by.set(k, []).get(k)).push(where(m.line)); }
for (const [k, w] of by) bad.push(`${k}() (${w.slice(0, 4).join(', ')}${w.length > 4 ? ', …' : ''})`);
// a call of what is there and is nowhere given a function (what is left of a method after its name went to a number)
{ const bv = new Map(); for (const m of all.filter(m => m.val)) { const k = m.mod + '.' + m.name; (bv.get(k) || bv.set(k, []).get(k)).push(where(m.line)); }
  for (const [k, w] of bv) bad.push(`${k}() is called and is nowhere given a function (${w.slice(0, 4).join(', ')}${w.length > 4 ? ', …' : ''})`); }
// a method and a value under one name (two changes that merge cleanly as text: a method `top(n)` and a number `this.top`)
for (const m of over) bad.push(`${m.mod}.${m.name} is a method and is given a value at ${where(m.line)}`);
// the check itself: a method taken away is found; one given later, one set through this, and an object that cannot be read are not
const self = (await missing(`(()=>{ const A = { f() { this.g = () => 1; }, h: 1 }, B = { ...A }, C = { x() {} }; A.late = () => 2; Object.assign(C, { y() {} });
  A.f(); A.g(); A.late(); A.gone(); B.any(); C.x(); C.y(); C.lost(); A.toString(); })();`)).filter(m => !m.val).map(m => m.mod + '.' + m.name).join();
if (self !== 'A.gone,C.lost') bad.push(`the check itself: found "${self}" in the sample, want "A.gone,C.lost"`);
const self2 = (await missing(`(()=>{ const D = { top(n) { return n; }, init() { this.top = 3; this.ok = 1; }, swap() { this.fn = () => 1; } }, E = { f() {} }; E.f = 5; E.g = 6; D.init(); })();`)).filter(m => m.clash).map(m => m.mod + '.' + m.name).join();
if (self2 !== 'E.f,D.top') bad.push(`the check itself: found "${self2}" among the methods given a value, want "E.f,D.top"`);
// ... and a member that is only ever a value (a number, a list, the result of a call) is found when it is called; a slot to be filled
// and a name that may hold a function are not
const self3 = (await missing(`(()=>{ const mk = () => 3, F = { f() { this.top = mk(); this.cb = mk; this.g = () => 1; }, h: 1, slot: null, n: 0 }, H = { x() {} }; F.n = F.n + 1; Object.assign(H, { z: [1] });
  F.f(); F.g(); F.h(); F.top(5); F.slot(); F.cb(); F.n(); H.x(); H.z(); })();`)).filter(m => m.val).map(m => m.mod + '.' + m.name).join();
if (self3 !== 'F.h,F.top,F.n,H.z') bad.push(`the check itself: found "${self3}" among the calls of what is no function, want "F.h,F.top,F.n,H.z"`);
if (bad.length) { for (const b of bad) console.log('✗ ' + (/ is a method and | is called and is nowhere /.test(b) ? '' : 'called and not there: ') + b); console.log(`${bad.length} faults in the methods of the modules`); process.exit(1); }
console.log(`OK every method called on a module of the game is a function it has, ${Date.now() - t0} ms`);

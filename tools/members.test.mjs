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
// And what was left of that on main (build 533): the method was renamed `Mem.heavy`, one caller in the worker still said `Mem.top(5)`.
// Now no method stood beside the value, and every member existed: the worker threw at its first memory question and the page took
// its workers away. So a member that is given nothing but data (numbers, texts, lists, objects, sums, answers of calls) must not be
// CALLED either.
//   node tools/members.test.mjs
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { source, ROOT } from './gen/load.mjs';
const terser = await import(pathToFileURL(path.join(ROOT, 'node_modules/terser/main.js')));
const { AST_VarDef, AST_Object, AST_ObjectKeyVal, AST_ConciseMethod, AST_ObjectGetter, AST_ObjectSetter, AST_Expansion, AST_Assign, AST_Dot, AST_SymbolRef, AST_Call, AST_This, AST_Lambda, AST_Arrow, AST_Number, AST_String, AST_Array, AST_Atom, AST_Null, AST_Undefined, AST_Binary, AST_Unary, AST_TemplateString, TreeWalker } = await import(pathToFileURL(path.join(ROOT, 'node_modules/terser/lib/ast.js')));   // (the same module the parser builds its tree from)
const PROTO = new Set(Object.getOwnPropertyNames(Object.prototype));
// → [{ mod, name, line }]: calls of a method the module does not have
export async function missing(code) {
  const r = await terser.minify(code, { parse: {}, compress: false, mangle: false, format: { ast: true, code: false } }); if (r.error) throw r.error;
  const ast = r.ast; ast.figure_out_scope({});
  const clash = [];   // a method of a module that is also given a value (X.k = 5, this.k = f()): the call then throws when its line runs.
  // (X.k = saved or X.k = s.saved, a name, is a method put back by whoever stood in for it: a measuring harness, a test hook)
  const meth = M => { if (!M.meth) { M.meth = new Set(); for (const p of M.obj.properties) if (p instanceof AST_ConciseMethod || (p instanceof AST_ObjectKeyVal && p.value instanceof AST_Lambda)) { const k = keyOf(p); if (k) M.meth.add(k); } } return M.meth; };
  const given = (M, n) => { const k = n.left.property; if (typeof k === 'string' && n.operator === '=' && !(n.right instanceof AST_Lambda) && !(n.right instanceof AST_SymbolRef) && !(n.right instanceof AST_Dot) && meth(M).has(k)) clash.push({ mod: M.name, name: k, line: n.start.line, clash: true }); };
  // a value that can never be called: a number, a text, a list, an object, a sum, the answer of a call (null is a place kept for
  // something given later, so it is not). M.fn: the members that are, or may be, something to call
  const data = v => v instanceof AST_Number || v instanceof AST_String || v instanceof AST_Array || v instanceof AST_Object || (v instanceof AST_Atom && !(v instanceof AST_Null) && !(v instanceof AST_Undefined)) || v instanceof AST_Binary || v instanceof AST_Unary || v instanceof AST_TemplateString || v instanceof AST_Call || (v instanceof AST_Assign && data(v.right));
  const give = (M, k, v) => { M.keys.add(k); if (!v || !data(v)) M.fn.add(k); };
  const mods = new Map();   // the definition of a name → { name, keys, open: it cannot be read whole }
  const keyOf = p => typeof p.key === 'string' ? p.key : p.key && typeof p.key.name === 'string' && !(p.key instanceof AST_SymbolRef) ? p.key.name : null;
  const take = (M, obj) => { for (const p of obj.properties) { const k = p instanceof AST_Expansion ? null : (p instanceof AST_ObjectKeyVal || p instanceof AST_ConciseMethod || p instanceof AST_ObjectGetter || p instanceof AST_ObjectSetter) ? keyOf(p) : null; if (k == null) M.open = true; else give(M, k, p instanceof AST_ObjectKeyVal ? p.value : null); } };
  // 1. the objects: const X = { ... } anywhere (the game is one function; a name declared twice in different scopes has two definitions)
  ast.walk(new TreeWalker(n => { if (n instanceof AST_VarDef && n.value instanceof AST_Object && n.name.thedef && (n.name.thedef.orig.length === 1)) { const M = { name: n.name.name, keys: new Set(), fn: new Set(), open: false, obj: n.value }; take(M, n.value); mods.set(n.name.thedef, M); } }));
  const modOf = e => e instanceof AST_SymbolRef && e.thedef ? mods.get(e.thedef) : null;
  // 2. what they are given later: X.k = …, Object.assign(X, {…}), and this.k = … inside the methods of the literal
  ast.walk(new TreeWalker(n => {
    if (n instanceof AST_Assign && n.left instanceof AST_Dot) { const M = modOf(n.left.expression); if (M) { give(M, n.left.property, n.operator === '=' ? n.right : null); given(M, n); } }
    if (n instanceof AST_Call && n.expression instanceof AST_Dot && n.expression.property === 'assign' && n.expression.expression instanceof AST_SymbolRef && n.expression.expression.name === 'Object' && n.args.length) {
      const M = modOf(n.args[0]); if (M) for (const a of n.args.slice(1)) { if (a instanceof AST_Object) take(M, a); else M.open = true; }
    }
    // a module handed to something that may fill it (a function taking it as an argument) is not followed: only calls on the name itself count
  }));
  for (const M of mods.values()) M.obj.walk(new TreeWalker(function (n) {
    if (n instanceof AST_Lambda && !(n instanceof AST_Arrow) && this.parent() && !(this.parent() instanceof AST_ConciseMethod || this.parent() instanceof AST_ObjectKeyVal || this.parent() instanceof AST_ObjectGetter || this.parent() instanceof AST_ObjectSetter)) return true;   // (a plain function inside has a `this` of its own)
    if (n instanceof AST_Assign && n.left instanceof AST_Dot && n.left.expression instanceof AST_This) { give(M, n.left.property, n.operator === '=' ? n.right : null); given(M, n); }
  }));
  // 3. the calls
  const out = [];
  ast.walk(new TreeWalker(n => {
    if (!(n instanceof AST_Call) || !(n.expression instanceof AST_Dot)) return;
    const M = modOf(n.expression.expression), k = n.expression.property; if (!M || M.open || typeof k !== 'string') return;
    if (!M.keys.has(k) && !PROTO.has(k)) out.push({ mod: M.name, name: k, line: n.start.line });
    else if (M.keys.has(k) && !M.fn.has(k)) out.push({ mod: M.name, name: k, line: n.start.line, data: true });
  }));
  return out.concat(clash);
}
let src = await source(); const t0 = Date.now(), lines = src.split('\n'), files = []; lines.forEach((l, i) => { const m = /^\/\/ ---- (\S+) ----$/.exec(l); if (m) files.push([i, m[1]]); });
const where = line => { let f = null; for (const e of files) { if (e[0] < line) f = e; else break; } return f ? `${f[1]}:${line - f[0] - 1}` : `line ${line}`; };
const bad = [], by = new Map();
const all = await missing(src), over = all.filter(m => m.clash);
for (const m of all.filter(m => !m.clash)) { const k = m.mod + '.' + m.name + (m.data ? ' is data, and' : ''); (by.get(k) || by.set(k, []).get(k)).push(where(m.line)); }
for (const [k, w] of by) bad.push(`${k} called (${w.slice(0, 4).join(', ')}${w.length > 4 ? ', …' : ''})`);
// a method and a value under one name (two changes that merge cleanly as text: a method `top(n)` and a number `this.top`)
for (const m of over) bad.push(`${m.mod}.${m.name} is a method and is given a value at ${where(m.line)}`);
// the check itself: a method taken away is found; one given later, one set through this, and an object that cannot be read are not
const self = (await missing(`(()=>{ const A = { f() { this.g = () => 1; }, h: 1 }, B = { ...A }, C = { x() {} }; A.late = () => 2; Object.assign(C, { y() {} });
  A.f(); A.g(); A.late(); A.gone(); B.any(); C.x(); C.y(); C.lost(); A.toString(); })();`)).map(m => m.mod + '.' + m.name).join();
if (self !== 'A.gone,C.lost') bad.push(`the check itself: found "${self}" in the sample, want "A.gone,C.lost"`);
const self2 = (await missing(`(()=>{ const D = { top(n) { return n; }, init() { this.top = 3; this.ok = 1; }, swap() { this.fn = () => 1; } }, E = { f() {} }; E.f = 5; E.g = 6; D.init(); })();`)).filter(m => m.clash).map(m => m.mod + '.' + m.name).join();
if (self2 !== 'E.f,D.top') bad.push(`the check itself: found "${self2}" among the methods given a value, want "E.f,D.top"`);
// ... and a member that is only ever data is found when it is called (h: a number; top: the answer of a call, set through this), while
// a place kept empty for a hook (hook: null), a member given a function somewhere (both) and one taken from a name (ref) are not
const self3 = (await missing(`(()=>{ const pick = () => 1, A = { f() { this.top = this.f(); }, h: 1, hook: null, both: 0, ref: pick }; A.both = () => 3;
  A.f(); A.h(); A.top(); A.hook(); A.both(); A.ref(); })();`)).filter(m => m.data).map(m => m.mod + '.' + m.name).join();
if (self3 !== 'A.h,A.top') bad.push(`the check itself: found "${self3}" among the data that is called, want "A.h,A.top"`);
if (bad.length) { for (const b of bad) console.log('✗ ' + (/ is a method and | is data, and /.test(b) ? '' : 'called and not there: ') + b); console.log(`${bad.length} faults in the methods of the modules`); process.exit(1); }
console.log(`OK every method called on a module of the game is one it has, ${Date.now() - t0} ms`);

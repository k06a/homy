// What a worker makes of the land is what the page makes of it: node tools/wkgen.test.mjs
// Most columns of the land are made by workers, and a worker has only its part of the game (build/worker.mjs: WK_KEEP); every name
// of the page's part is a "hole" there, which answers anything with nothing and never fails (src/game/00_util.js). A function of
// the generator that calls a function of the page's part therefore fails silently in a worker: the ground of a circus and the
// lawns of the games were found with a helper of the fairs, so in a worker no town had either and wild plants grew over the pitches
// of every column a worker made (tools/genw.test.mjs saw seven such columns differ in its world).
// Rule (docs/ARCHITECTURE.md, "The worker's part stands on its own"): what the generator calls is in the worker's part.
// 1. the game as a worker has it (the page's part cut out, its names holes) and the whole game give the same grounds of the circus
//    and of the games for the same towns, and there are some;
// 2. a column over such a ground is the same, block for block, in both;
// 3. while a worker makes columns and plans nothing of the page's part is read at all (each hole tells its name to the test).
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { game, house, land, colHash } from './gen/lib.mjs';
import { ROOT } from './gen/load.mjs';
const { stripWorkerSrc } = await import(pathToFileURL(path.join(ROOT, 'build/worker.mjs')));
const names = s => s.replace('globalThis.__W = {', 'globalThis.__W = { GLOBAL: globalThis, Circus, Sport,');
const spec = { seed: +(process.env.SEED || 20261129), type: 'cottage', site: ['town'], biome: 'meadow', town: 2 };
// the page: the whole game and its land; the worker: its part alone, told of the land the way a worker is (LodPool.hello → serve)
const W = await game({ patch: names }), L = land(W, spec, house(W, spec)).L, page = { W, L, T: L.T };
// (every name of the page's part tells when something of it is read while the test listens: a hole of its own name)
const HOLE = "for (const k of ext.split(' ')) if (!(k in g)) g[k] = hole;", NAMED = "for (const k of ext.split(' ')) if (!(k in g)) g[k] = new Proxy(function () {}, { get: (t, p) => { if (g.__holes && typeof p === 'string') g.__holes.add(k + '.' + p); return hole[p]; }, apply: () => { if (g.__holes) g.__holes.add(k + '()'); return hole; }, construct: () => hole, set: () => true, has: () => false, deleteProperty: () => true });";
const Wk = await game({ patch: s => { assert.ok(s.includes(HOLE), 'the holes of a worker are made where the test expects them (src/game/00_util.js)'); return 'globalThis.self = globalThis; self._wk = 1;' + stripWorkerSrc(names(s).replace(HOLE, NAMED)); } });
const hello = structuredClone(W.LodPool.hello(L, null)); Wk.LodPool.serve(hello);
const Lw = Wk.LodPool.gland(hello.id), work = { W: Wk, L: Lw, T: Lw.T };
assert.ok(Lw && Lw.T, 'the worker made the land it was told of');
assert.equal(typeof W.Circus.site, 'function'); assert.equal(typeof Wk.Circus.site, 'function', 'the worker has the circus and the games (they draw and keep ground)');
const towns = X => { const o = []; for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) { const s = X.W.Settle.cell(X.T, gx, gz).s; if (s) o.push(s); } return o; };
const A = towns(page), B = towns(work); assert.equal(A.length, B.length); assert.ok(A.length >= 6, 'towns to look at');
const flat = v => JSON.stringify(v, (k, x) => typeof x === 'number' ? Math.round(x * 100) / 100 : x);
let circ = 0, games = 0; const over = [];
for (let i = 0; i < A.length; i++) {
  const a = A[i], b = B[i]; assert.equal(a.name, b.name);
  const Pa = page.W.Settle.plan(page.L, a), Pb = work.W.Settle.plan(work.L, b);
  const ca = page.W.Circus.site(Pa, a), cb = work.W.Circus.site(Pb, b), ga = page.W.Sport.site(Pa, a), gb = work.W.Sport.site(Pb, b);
  assert.equal(flat(cb), flat(ca), `the ground of the circus of ${a.name} is the same in a worker`);
  assert.equal(flat(gb), flat(ga), `the lawns of the games of ${a.name} are the same in a worker`);
  if (ca) { circ++; over.push([a.name, Math.floor(ca.x / 16), Math.floor(ca.z / 16)]); }
  if (ga) for (const g of ga) { games++; over.push([a.name, Math.floor(g.x / 16), Math.floor(g.z / 16)]); }
}
assert.ok(circ >= 1 && games >= 3, `grounds to compare (circus ${circ}, games ${games})`);
console.log(`ok 1 the grounds of ${circ} circuses and ${games} games of ${A.length} towns are the same in a worker`);
let n = 0; for (const [name, cx, cz] of over.slice(0, 12)) { assert.equal(colHash(work.L, cx, cz).hex(), colHash(page.L, cx, cz).hex(), `the column ${cx},${cz} over a ground of ${name} is the same in a worker`); n++; }
console.log(`ok 2 ${n} columns over them are the same, block for block`);
// 3. nothing of the page's part is read while a worker makes a column or a plan: towns, their grounds, wild land, the home street
const seen = Wk.GLOBAL.__holes = new Set(), cols = over.slice(12, 30).map(o => [o[1], o[2]]);
for (let c = -24; c <= 24; c += 6) cols.push([c, c], [c, -c], [c + 60, 40 - c]);
for (const s of B) { s.plan = null; s.pj = null; Wk.Settle.plan(Lw, s); }
let made = 0; for (const [cx, cz] of cols) if (!Lw.lotCol(cx, cz)) { Lw.gen(cx, cz); made++; }   // (the lot itself comes to a worker as runs, with the job)
Wk.GLOBAL.__holes = null;
// (known and meant: a tree asks whether there are fires at all, and in a worker there are none: a column a fire came over is left to
// the page, Land.hot and rule 1 of tools/genw.test.mjs)
const MEANT = new Set(['Fire.list']);
assert.deepEqual([...seen].filter(k => !MEANT.has(k)).sort(), [], `nothing of the page's part is read by the generator in a worker (${made} columns, ${B.length} plans)`);
console.log(`ok 3 ${made} columns and ${B.length} plans made in a worker read nothing of the page's part`);
console.log('\n3 checks passed');

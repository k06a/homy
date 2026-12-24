// A column the page makes waits for the road net it reads, it does not make it (Land.tryCol, Roads.hold, docs/ARCHITECTURE.md "What a
// read of the ground needs is there before the read"). Lands of one seed in separate realms: A plays the worker, the others the page.
// 1. A column in a cell whose road net has not come gives its try up: nothing of the column is kept, the cell is not made here, it
//    is asked of a worker as due at once, and the job is due again a moment later. While the cell is on its way no column is tried.
// 2. When the cell has come the column is made, block for block the worker's column, and the page made no line of the net for it.
// 3. The same for a land that is not the world of the game (the start-screen preview): its fact is taken in by its own generator.
// 4. The wait is bounded: a cell that never comes is made here after HERE_WAIT.max and counted; and without workers nothing waits.
// 5. Another failure inside the try is not swallowed, and the hold is let go.
// 6. A plan of a settlement whose making was cut by the try (or by any failure) is not left as its plan: the half made one is dropped,
//    the land's quality is put back, and the next ask makes the plan whole (Settle.step, "A thing cut half way is not the thing").
import assert from 'node:assert/strict';
import { game, house, land, colHash } from './gen/lib.mjs';
const patch = s => s.replace('globalThis.__W = {', 'globalThis.__W = { Facts, HERE_WAIT, LODW, ckey,');
const spec = { seed: +(process.env.SEED || 42) }, mk = async () => { const W = await game({ patch }); return { W, L: land(W, spec, house(W, spec)).L }; };
const A = await mk(), WA = A.W, TA = A.L.T, G = WA.ST_G;
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
for (let gz = -4; gz <= 4; gz++) for (let gx = -4; gx <= 4; gx++) WA.Settle.cell(TA, gx, gz);
const sites = () => structuredClone(WA.StShare.all(TA));
// a page: its settlements are known, a pool of workers that we answer by hand
const page = async own => { const C = await mk(), W = C.W, L = C.L; W.StShare.put(L.T, sites()); W.Facts.reset(own ? L : null); L.pid = 7; W.LodPool.ok = true; W.LodPool.use = () => true; W.LodPool.land = id => id === 7 ? L : null;
  const asked = []; let seq = 0; W.LodPool.fact = (l, kind, gx, gz, due) => { asked.push({ kind, gx, gz, due, j: ++seq }); return seq; };
  const made = { n: 0 }, g = W.Roads.all; W.Roads.all = function () { made.n++; return g.apply(this, arguments); };
  const answer = a => W.Facts.took({ k: a.kind, id: 7, gx: a.gx, gz: a.gz, j: a.j, r: structuredClone(WA.Facts.kinds[a.kind].make(TA, a.gx, a.gz)) });
  return { W, L, asked, made, answer }; };
// a column in the middle of the cell next to home (the home cell was made by the land's constructor)
const cx = Math.floor((G + G / 2) / 16), cz = Math.floor(G / 2 / 16), same = (L, W) => assert.equal(colHash(L, cx, cz).hex(), colHash(A.L, cx, cz).hex(), 'the column is the worker\'s, block for block');
for (const own of [true, false]) {
  const P = await page(own), { W, L, asked, made } = P, N = L.T._rn || W.Roads.init(L.T), j = {}, n0 = N.cells.size, k = W.ckey(cx, cz);
  let t = 0; for (let i = 0; i < 6; i++) { t = L.tryCol(cx, cz, j); if (asked.some(a => a.kind === 'rdc')) break; for (const q of asked.splice(0)) P.answer(q); }   // (the ground record of its settlement comes first)
  assert.ok(t > 0 && t - L.jnow() <= W.HERE_WAIT.step + .01, 'the job steps aside for a moment'); assert.ok(!L.cols.has(k), 'nothing of the column is kept');
  assert.equal(N.cells.size, n0, 'no cell of the net was made here'); assert.equal(made.n, 0); assert.equal(W.Roads.hold, null, 'the hold is let go');
  const a = asked.find(a => a.kind === 'rdc'); assert.ok(a && a.due <= W.LODW.due, 'the cell is asked of a worker, due at once'); assert.equal(L.heldN, 1);
  const n1 = asked.length; assert.ok(L.tryCol(cx + 1, cz, {}) > 0 && L.heldN === 1 && asked.length === n1 && !L.cols.has(W.ckey(cx + 1, cz)), 'while it is on its way no other column is tried, and it is not asked twice');
  if (own) pass(`a column whose road cell (${a.gx}, ${a.gz}) has not come gives its try up and asks for it`);
  // the cells come, one after another, as the column finds it needs them
  let tries = 0; for (; tries < 12; tries++) { for (const q of asked.splice(0)) P.answer(q); if (!L.tryCol(cx, cz, j)) break; }
  assert.ok(L.cols.has(k), `the column is made once its cells are here (${tries + 1} tries)`); assert.equal(made.n, 0, 'the page made no line of the net'); assert.equal(W.Roads.late, 0); same(L, W);
  assert.equal([...W.Facts.got.keys()].filter(q => q.startsWith('rdc')).length, 0, 'a cell that came is not kept among the facts');
  pass(own ? `made after ${tries + 1} tries from ${N.cells.size - n0} cells that came: block for block the worker's column` : 'the same for a land that is not the world of the game (the preview)');
}
{ const P = await page(true), { W, L, made } = P, j = {}; assert.ok(L.tryCol(cx, cz, j) > 0); j.w0 -= W.HERE_WAIT.max + 1;
  assert.equal(L.tryCol(cx, cz, j), 0, 'after the bound the page makes it'); assert.ok(made.n > 0 && L.heldOut === 1); same(L, W);
  const Q = await page(true); Q.W.LodPool.ok = false; assert.equal(Q.L.tryCol(cx, cz, {}), 0, 'without workers nothing waits'); same(Q.L, Q.W);
  pass(`the wait is bounded (${W.HERE_WAIT.max} s), and there is none without workers`); }
{ const P = await page(true), { W, L } = P, g = L.gen; W.Settle.lack = () => 0; L.T.watersTold = () => true; L.gen = () => { throw new Error('boom'); };   // (nothing else is waited for: the try reaches the making)
 
  assert.throws(() => L.tryCol(cx, cz, {}), /boom/); assert.equal(W.Roads.hold, null); L.gen = g; pass('another failure is not swallowed, the hold is let go'); }
{ const P = await page(true), { W, L } = P, S = W.Settle, T = L.T, s = [...T._stm.values()].map(c => c.s).find(s => s && !s.plan && !s.pj), g = S.planG, q0 = T.q, ask = S.ask;
  S.ask = () => false; S.planG = function* (L, s) { s.plan = { half: 1 }; L.T.q = q0 + 1; yield 'grown'; throw new Error('cut'); };
  assert.equal(S.step(L, s, 0), false, 'the plan is under way'); assert.equal(s.plan, null); assert.equal(T.q, q0);
  assert.throws(() => S.step(L, s, 0), /cut/); assert.equal(s.plan, null, 'a plan cut half way is not left as the plan'); assert.equal(s.pj, null); assert.equal(S.pj, null); assert.equal(T.q, q0, 'the quality of the land is put back');
  assert.throws(() => S.plan(L, s), /cut/); assert.equal(s.plan, null, 'nor when it was made in one go'); S.planG = g; S.ask = ask; pass('a plan cut half way is dropped whole'); }
console.log(`\n${ok} checks passed`);

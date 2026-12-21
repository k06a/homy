// The homes of the animals of a block are a fact of the seed: node tools/lairfact.test.mjs
// A flight profile (build 692 with the waters told, the cloud machine): frames of 412 and 887 ms in Fauna.update and Bloom.update.
// Both list the homes of the animals round the eye (Terr.lairs / lairs0) after asking Land.readyAt for a box round the eye. A home
// asks for the trees of its cell, a tree asks which caves open under it, and a cave or a karst system asks the land at its own
// place: measured, up to 790 m outside the box that was asked (the grid of the karst is 832 m), where a settlement was not grown
// yet and was grown for the question, on the page. No box a reader could ask for bounds that honestly.
// RULE (docs/ARCHITECTURE.md, "A read that looks far through a near one is still a far read"): the homes of a block of cells are
// worked out by a worker (Facts 'lairs': Terr.lairBlock, put here by Terr.lairTake), and who lists them on the page asks first
// whether the blocks of its box are told (Terr.lairsTold).
//   1. Terr.lairBlock is a function of the seed and the block: the same on a second terrain of the same world, and it is what
//      Terr.lairs0 lists for the ground of the block;
//   2. while the fact is on its way lairsTold says no and no home is looked for; when it has come the homes of the box are listed
//      with no search (no cell worked out, the land asked nowhere);
//   3. where no worker works the page works out one block a scan; what was told is put again after the list was emptied; the home
//      a reader already holds is not replaced by a copy;
//   4. the readers of the frame (Fauna.update, Bloom.update) ask lairsTold for the box they list;
//   5. the same for the odd things of the land, whose place keeps off the homes (Odds.make lists them): the things of a block are
//      a fact (Facts 'odds'), and the name of the thing by the walker (Odds.label, every frame of a walk) asks Odds.told first.
import fs from 'node:fs';
import { game } from './gen/load.mjs';
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const W0 = await game(), W = W0.G, F = W.Facts, GW = (await import('./genv.mjs')).GW;
const mk = () => new W0.Terr(20261139, 120, 124, { site: ['town'], gw: GW }), T = mk(), T2 = mk(), T3 = mk(), B = W0.LAIR_B * 64;
ok(typeof T.lairBlock === 'function' && typeof T.lairsTold === 'function' && B > 0, `the terrain says what homes a block has (Terr.lairBlock, ${B} m a side) and whether they are known (Terr.lairsTold)`);
if (!fail) {
  // 1
  const bl = []; for (let bz = -3; bz < 3; bz++) for (let bx = -3; bx < 3; bx++) bl.push([bx, bz]);
  const A = bl.map(([x, z]) => structuredClone(T2.lairBlock(x, z))), homes = A.reduce((n, r) => n + r.filter(Boolean).length, 0);
  const same = bl.filter(([x, z], i) => i % 3 === 0).every(([x, z]) => JSON.stringify(T3.lairBlock(x, z)) === JSON.stringify(A[bl.findIndex(b => b[0] === x && b[1] === z)]));
  ok(same && homes > 20, `the same on a second terrain of the same world (${homes} homes in ${bl.length} blocks)`);
  const i0 = A.findIndex(r => r.filter(Boolean).length >= 2), [bx, bz] = bl[i0], box = [bx * B, bz * B, bx * B + B - 1, bz * B + B - 1];
  const want = T2.lairs0(...box, []).map(l => l.key).sort().join(), got = A[i0].filter(l => l && l.x + 14 >= box[0] && l.x - 14 <= box[2] && l.z + 14 >= box[1] && l.z - 14 <= box[3]).map(l => l.key).sort().join();
  ok(want.length > 0 && want.split(',').every(k => got.split(',').includes(k)), 'the block holds the homes Terr.lairs0 lists for its ground');
  // 2, 3
  const keepF = { w: F.w, got: F.got, ask: F.ask, n: F.n, own: F.own }, kp = { lair: T.lair, at: T.at }; let seek = 0;
  T.lair = function () { seek++; return kp.lair.apply(this, arguments); }; T.at = function () { seek++; return kp.at.apply(this, arguments); };
  try {
    const L = { inf: 1, T, px: 0, pz: 0 }; F.reset(L); F.own = 0;
    const inner = [box[0] + 20, box[1] + 20, box[2] - 20, box[3] - 20];
    ok(T.lairsTold(...inner, true) === false && seek === 0, `the fact on its way: lairsTold says so and looks for no home itself (${seek} searches)`);
    F.put('lairs', bx, bz, structuredClone(A[i0]));
    ok(T.lairsTold(...inner, true) === true && seek === 0, 'told by the fact: known, still no search');
    const list = T.lairs0(...inner, []), ref = T2.lairs0(...inner, []);
    ok(list.length > 0 && seek === 0 && JSON.stringify(list) === JSON.stringify(ref), `the ${list.length} homes of the box are listed with no search and are the homes found here`);
    const held = list[0]; T.lairTake(bx, bz, structuredClone(A[i0]));
    ok(T.lairs0(...inner, [])[0] === held, 'a home a reader holds is not replaced by a copy');
    const j = A.findIndex((r, k) => k !== i0), k2 = A.findIndex((r, k) => k !== i0 && k !== j), b = q => [bl[q][0] * B + 20, bl[q][1] * B + 20, bl[q][0] * B + 40, bl[q][1] * B + 40];
    F.begin(); const t1 = T.lairsTold(...b(j), true), t2 = T.lairsTold(...b(k2), true);
    ok(t1 === true && t2 === false, 'no worker: the page works out one block a scan and the next waits');
    T.lc.clear(); seek = 0;
    ok(T.lairsTold(...inner, true) === true && seek === 0 && T.lairs0(...inner, []).length === list.length, 'the list of the homes emptied: what was told is put again, with no search');
    ok(mk().lairsTold(...inner) === true, 'a terrain that is not the streamed world of the page is not asked to wait');
  } finally { T.lair = kp.lair; T.at = kp.at; Object.assign(F, keepF); }
}
// 5
{
  const O = W.Odds, G = W0.ODD.G * W0.ODD.B, Ta = mk(), Tb = mk(), keepF = { w: F.w, got: F.got, ask: F.ask, n: F.n, own: F.own }, mkO = O.make; let made = 0;
  ok(typeof O.block === 'function' && typeof O.told === 'function', 'the things of a block are a fact too (Odds.block, Odds.told)');
  if (typeof O.block === 'function') {
    let pick = null; for (let bz = -6; bz < 6 && !pick; bz++) for (let bx = -6; bx < 6 && !pick; bx++) { const r = O.block(Tb, bx, bz); if (r && r.some(Boolean)) pick = [bx, bz, structuredClone(r)]; }
    ok(!!pick, 'a block of that land has a thing' + (pick ? ` (${pick[0]}, ${pick[1]}: ${pick[2].filter(Boolean).map(o => o.kind).join(', ')})` : ''));
    if (pick) {
      const [bx, bz, r] = pick, o = r.find(Boolean), B = W0.ODD.B, i = r.indexOf(o), cx = bx * B + i % B, cz = bz * B + (i / B | 0);
      O.make = function () { made++; return mkO.apply(this, arguments); };
      try {
        const L = { inf: 1, T: Ta, px: 0, pz: 0 }; F.reset(L); F.own = 0;
        ok(O.told(Ta, o.x, o.z, o.x, o.z, true) === false && made === 0, `the fact on its way: Odds.told says so and finds nothing itself (${made} cells made)`);
        F.put('odds', bx, bz, r);
        ok(O.told(Ta, o.x, o.z, o.x, o.z, true) === true && made === 0 && JSON.stringify(O.cell(Ta, cx, cz)) === JSON.stringify(O.cell(Tb, cx, cz)), 'told by the fact: the thing of the cell is the thing found there, no cell made here');
      } finally { O.make = mkO; Object.assign(F, keepF); }
    }
  }
  const od = fs.readFileSync(new URL('../src/game/33_odds.js', import.meta.url), 'utf8'), lb = od.slice(od.indexOf('  label(T, x, z) {'), od.indexOf('  near(T, kind'));
  ok(lb.indexOf('this.told(') > 0 && lb.indexOf('this.told(') < lb.indexOf('this.cell('), 'the name of the thing by the walker (Odds.label) asks whether its cells are told before it reads them');
}
// 4
const src = f => fs.readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8'), fa = src('72_fauna.js'), bm = src('79_bloom.js');
ok(fa.includes('w.T.lairsTold(e.x - hr, e.z - hr, e.x + hr, e.z + hr)') && fa.includes('this.settle(e, hr)') && fa.includes('T.lairs(p.x - R, p.z - R, p.x + R, p.z + R, [])'), 'Fauna.update asks lairsTold for the box its scan of the homes lists');
ok(bm.includes('w.T.lairsTold(p.x - BLOOM.near, p.z - BLOOM.near, p.x + BLOOM.near, p.z + BLOOM.near)') && bm.includes('this.hives(w.T, p.x, p.z, F.near)'), 'Bloom.update asks lairsTold for the box its hives are listed in');
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);

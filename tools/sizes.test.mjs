// Settlements of every size, in the numbers real countries have them (src/game/34_settle.js, GENV.gw SIZE_GW). Before, every cell of
// the world rolled a village, a town or a city alike: a fifth of the settled land was cities, all of one size, and nothing was smaller
// than a village. The rule, as numbers (run with GW=<SIZE_GW − 1> to see the old generator fail 3 and 6):
//   1. central places (Christaller 1933, K = 4): every block of 2, 4, 8, 16 cells a side has exactly one centre of its order, and a
//      centre of an order is a centre of every order below it; the orders are a record of the world, the same whoever asks and in any order
//   2. what a cell may hold by its order alone (Settle.kmax, which the roads rely on) is never less than what stands there; a hamlet
//      stands only on a cell of order 0, a town or a city only on a centre
//   3. many small places, few large ones: hamlets and villages outnumber towns, towns outnumber cities, cities are under 5 % of the cells
//   4. a centre stands where there is land for it: of the centres of order 2 and up whose cell is dry, six in ten hold a town or a city
//      (the relief still makes some of them smaller: a place is levelled ground today)
//   5. a hamlet is a handful of farmsteads (1 to 20 houses, 3 to 9 on average) with no landmark of its own
//   6. the rank-size rule (Zipf 1949, Gabaix 1999): sizes rise with the order (a city > a town > a village > a hamlet, each step at least
//      1.5 times), and the slope of log size over log rank lies between −1.4 and −0.5
//   7. trunk roads (35_roads.js): two cities up to RD_FAR cells apart with no city nearer to both are joined by highways along the
//      shortest way over the roads that exist (no new line, at most RD_VIA times the straight line), a chain from the one to the other,
//      and the class of a road is the same whoever asks first
//   8. the roads of the towns: 95 in 100 towns and cities with roads have a road with lanes (class 2 and up), and the roads of class 2
//      are a tenth of all roads (fewer towns make fewer of them: 24 % before SIZE_GW, 12 % since)
//   node tools/sizes.test.mjs            (about 2 min)
import { load, fakeLand } from './doors.test.mjs';
import { GW as GENV_GW } from './genv.mjs';
import fs from 'node:fs';

const SRC = fs.readFileSync(new URL('../src/game/34_settle.js', import.meta.url), 'utf8');
const ORD = +SRC.match(/ST_ORD = (\d+)/)[1];   // the top order, read from the source
const GW = +(process.env.GW || GENV_GW), NEW = true, SEEDS = (process.env.SEEDS || '20261139,20261201,5150').split(',').map(Number), N = 1 << ORD;
const X = load(), bad = []; let checks = 0;
const ok = (c, msg) => { checks++; if (!c) { bad.push(msg); console.log('  ✗ ' + msg); } };
const world = seed => { const T = new X.Terr(seed, 120, 124, { gw: GW }); T.at(0, 0); return T; };
const name = s => !s ? 'none' : s.ham ? 'hamlet' : ['village', 'town', 'city'][s.kind];
const near = (T, gx, gz) => Math.max(Math.abs(gx - Math.floor(T.lx / 2 / 1600)), Math.abs(gz - Math.floor(T.lz / 2 / 1600))) <= 1;

const tot = { none: 0, hamlet: 0, village: 0, town: 0, city: 0 }, sizes = []; let cells = 0, dry = 0, dryCity = 0, dryTown = 0;
for (const seed of SEEDS) {
  const T = world(seed), L = fakeLand(X); L.T = T; L.opt = { gw: GW };
  // 1. the lattice
  if (NEW) {
    const o = (gx, gz) => X.Settle.order(T, gx, gz);
    for (let Lv = 1; Lv <= ORD; Lv++) { const b = 1 << Lv; let wrong = 0, nest = 0; for (let bz = -N / b; bz < N / b; bz++) for (let bx = -N / b; bx < N / b; bx++) { let n = 0; for (let j = 0; j < b; j++) for (let i = 0; i < b; i++) if (o(bx * b + i, bz * b + j) >= Lv) n++; if (n !== 1) wrong++; } ok(!wrong, `seed ${seed}: ${wrong} blocks of ${b} × ${b} cells without exactly one centre of order ${Lv}`); }
    const T2 = world(seed); let diff = 0; for (let gz = N - 1; gz >= -N; gz--) for (let gx = N - 1; gx >= -N; gx--) if (X.Settle.order(T2, gx, gz) !== o(gx, gz)) diff++;
    ok(!diff, `seed ${seed}: ${diff} cells change their order when asked in another order from a fresh world`);
  }
  // 2-4. what stands on the cells
  let over = 0, hamUp = 0, townOff = 0;
  for (let gz = -N; gz < N; gz++) for (let gx = -N; gx < N; gx++) {
    const s = X.Settle.cell(T, gx, gz).s, k = name(s); tot[k]++; cells++;
    if (s && s.kind > X.Settle.kmax(T, gx, gz)) over++;
    if (NEW && !near(T, gx, gz)) {
      const od = X.Settle.order(T, gx, gz);
      if (s && s.ham && od) hamUp++;
      if (s && s.kind > Math.min(2, od)) townOff++;
      if (od >= 2 && X.Settle.region(T, Math.floor(gx / N), Math.floor(gz / N)).sc[(gz - Math.floor(gz / N) * N) * N + gx - Math.floor(gx / N) * N] >= 9) { dry++; if (s && s.kind === 2) dryCity++; if (s && s.kind >= 1) dryTown++; }
    }
    // 5-6. the sizes, from the plans of a sample (every hamlet and village of the middle, every town and city)
    if (s && (s.kind > 0 || Math.abs(gx) < 5 && Math.abs(gz) < 5) && (s.kind < 2 || sizes.filter(a => a.k === 'city').length < 14) && (s.kind !== 1 || (gx + gz & 1) === 0)) {
      const P = X.Settle.plan(L, s); sizes.push({ k, n: P.bld.length, lmk: P.bld.some(b => b.lmk), seed, gx, gz }); s.plan = null;
    }
  }
  ok(!over, `seed ${seed}: ${over} cells hold a larger place than Settle.kmax allows (the roads would not look there)`);
  if (NEW) { ok(!hamUp, `seed ${seed}: ${hamUp} hamlets stand on a centre`); ok(!townOff, `seed ${seed}: ${townOff} towns or cities stand on a cell of a lower order`); }
}
// 3. many small places, few large ones
const small = tot.hamlet + tot.village;
console.log(`${cells} cells: ${JSON.stringify(tot)}`);
ok(small > tot.town * 2 && tot.town > tot.city * 2, `the numbers do not fall with the size: ${small} hamlets and villages, ${tot.town} towns, ${tot.city} cities`);
ok(tot.city / cells < .05, `cities stand on ${(tot.city / cells * 100).toFixed(1)} % of the cells (under 5 %)`);
ok(tot.hamlet >= small * .25, `only ${tot.hamlet} of ${small} small places are hamlets`);
// 4. centres on their land
if (NEW) { console.log(`centres of order 2+ on dry cells: ${dryCity} of ${dry} hold a city, ${dryTown} a town or a city`); ok(dryTown >= dry * .6, `only ${dryTown} of ${dry} centres of order 2 and up on dry land hold a town or a city`); }
// 5. hamlets
const by = {}; for (const a of sizes) (by[a.k] || (by[a.k] = [])).push(a);
const mean = k => by[k] ? by[k].reduce((t, a) => t + a.n, 0) / by[k].length : 0;
for (const k of ['hamlet', 'village', 'town', 'city']) if (by[k]) console.log(`${k}: ${by[k].length} plans, ${mean(k).toFixed(1)} buildings on average (${Math.min(...by[k].map(a => a.n))} to ${Math.max(...by[k].map(a => a.n))})`);
if (NEW) {
  const H = by.hamlet || [];
  ok(H.length >= 20, `only ${H.length} hamlets in the sample`);
  ok(mean('hamlet') >= 3 && mean('hamlet') <= 9, `a hamlet has ${mean('hamlet').toFixed(1)} buildings on average (3 to 9)`);
  ok(H.every(a => a.n <= 20), `a hamlet of ${Math.max(0, ...H.map(a => a.n))} buildings`);
  ok(H.filter(a => !a.n).length <= H.length * .02, `${H.filter(a => !a.n).length} of ${H.length} hamlets have no house`);
  ok(!H.some(a => a.lmk), 'a hamlet with a landmark of its own');
}
// 6. rank and size
const ks = ['hamlet', 'village', 'town', 'city'].filter(k => by[k]);
for (let i = 1; i < ks.length; i++) ok(mean(ks[i]) >= mean(ks[i - 1]) * 1.5, `a ${ks[i]} (${mean(ks[i]).toFixed(1)} buildings) is not 1.5 times a ${ks[i - 1]} (${mean(ks[i - 1]).toFixed(1)})`);
{
  // every place of the worlds by its class mean (the sample gives the mean, the counts give the ranks), least squares of log size on log rank
  const all = []; for (const k of ks) for (let i = 0; i < tot[k]; i++) all.push(by[k][i % by[k].length].n); all.sort((a, b) => b - a);
  let sx = 0, sy = 0, sxx = 0, sxy = 0, n = 0; for (let i = 0; i < all.length; i++) { if (all[i] < 2) continue; const x = Math.log(i + 1), y = Math.log(all[i]); sx += x; sy += y; sxx += x * x; sxy += x * y; n++; }
  const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx);
  console.log(`rank-size: slope ${slope.toFixed(2)} over ${n} places (Zipf: −1)`);
  ok(slope <= -.5 && slope >= -1.4, `the slope of log size over log rank is ${slope.toFixed(2)} (−1.4 to −0.5)`);
}
// 7. the trunk roads: the traffic between two neighbouring cities makes highways of the roads it takes
if (NEW && X.Roads.via) {
  const RS = fs.readFileSync(new URL('../src/game/35_roads.js', import.meta.url), 'utf8'), FAR = +RS.match(/RD_FAR = (\d+)/)[1], VIA = +RS.match(/RD_VIA = ([\d.]+)/)[1], VIAT = +RS.match(/RD_VIAT = ([\d.]+)/)[1];
  let nb = 0, joined = 0, hw = 0, roads = 0;
  for (const seed of SEEDS) {
    const T = world(seed), R = X.Roads, NN = T._rn || R.init(T), M = 12, C = R.cities(T, -M, -M, M - 1, M - 1), all = R.cities(T, -M - FAR - 1, -M - FAR - 1, M + FAR, M + FAR);
    // (a way names its roads by their keys, the cells of their two places: the road is asked for by those. N.pr, where the test looked
    // before, is kept by the number of the pair and emptied when it grows large)
    const cell = id => [Math.floor(id / 65536) - 32768, id % 65536 - 32768], edge = key => { const m = /^e(\d+):(\d+)$/.exec(key); if (!m) return null; const a = cell(+m[1]), b = cell(+m[2]); return R.base(T, NN, a[0], a[1], b[0] - a[0], b[1] - a[1]); },
      cls = e => R.pair(T, NN, e.a.gx, e.a.gz, e.b.gx - e.a.gx, e.b.gz - e.a.gz).cls;
    let first = null;
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const p = C[i], q = C[j], d = Math.hypot(q.x - p.x, q.z - p.z); if (Math.max(Math.abs(q.gx - p.gx), Math.abs(q.gz - p.gz)) > FAR || d > 1600 * (FAR + .2)) continue;
      if (all.some(c => c !== p && c !== q && Math.max(Math.hypot(c.x - p.x, c.z - p.z), Math.hypot(c.x - q.x, c.z - q.z)) < d)) { ok(!R.via(T, NN, p, q), `seed ${seed}: ${p.name} and ${q.name} have a trunk road though a city lies between them`); continue; }
      nb++; const V = R.via(T, NN, p, q); if (!V) continue; joined++;
      // the way is a chain of roads that exist, from the one city to the other, each of them a highway, and nobody goes far round
      const E = [...V.keys].map(edge); ok(E.every(e => e), `seed ${seed}: the trunk road ${p.name} to ${q.name} takes a road that is not there`);
      let at = p, left = E.filter(e => e), steps = 0; while (at !== q && steps++ < 99) { const k = left.findIndex(e => e.a === at || e.b === at); if (k < 0) break; const e = left.splice(k, 1)[0]; at = e.a === at ? e.b : e.a; }
      ok(at === q && !left.length, `seed ${seed}: the trunk road ${p.name} to ${q.name} is not one chain between them`);
      ok(E.every(e => e && cls(e) >= 3), `seed ${seed}: a road on the way ${p.name} to ${q.name} is no highway`);
      ok(V.d <= d * VIA + 1 && V.d >= d - 1, `seed ${seed}: the trunk road ${p.name} to ${q.name} is ${(V.d / d).toFixed(2)} times the straight line (at most ${VIA})`);
      if (!first && E.length > 2) first = E[E.length >> 1];
    }
    // asked first of a fresh world, a road in the middle of a trunk road has the class it has when the whole land was asked before it
    if (first) { const T2 = world(seed), N2 = T2._rn || R.init(T2), e2 = R.pair(T2, N2, first.a.gx, first.a.gz, first.b.gx - first.a.gx, first.b.gz - first.a.gz); ok(e2 && e2.cls === cls(first), `seed ${seed}: the class of the road ${first.a.name} to ${first.b.name} depends on who asks first (${e2 && e2.cls} or ${cls(first)})`); }
    // the classes of the roads of the middle: no road was added, so the net is the plane net of the neighbours' roads
    for (let gz = -M; gz < M; gz++) for (let gx = -M; gx < M; gx++) for (const e of R.own(T, NN, gx, gz)) { roads++; if (e.cls >= 3) hw++; ok(e.cls >= e.c0, `seed ${seed}: a road lost its class to the trunk rule`); }
  }
  console.log(`trunk roads: ${joined} of ${nb} pairs of neighbouring cities joined, ${hw} of ${roads} roads are highways`);
  ok(joined >= nb * .8, `only ${joined} of ${nb} pairs of neighbouring cities have a highway between them`);
  ok(hw >= roads * .04 && hw <= roads * .3, `${hw} of ${roads} roads are highways (4 to 30 %)`);
}
// 8. the roads of the towns: a town or a city that has roads has one with lanes (class 2 and up: a dirt track has a car every five
// minutes at its busiest hour, Town.rdPeak, so a town on tracks alone would have no traffic coming in)
if (NEW && X.Roads.via) {
  let places = 0, made = 0, roads = 0; const by = [0, 0, 0, 0, 0];
  for (const seed of SEEDS) {
    const T = world(seed), R = X.Roads, NN = T._rn || R.init(T), M = 12;
    for (let gz = -M; gz < M; gz++) for (let gx = -M; gx < M; gx++) {
      for (const e of R.own(T, NN, gx, gz)) { roads++; by[e.cls]++; }
      if (X.Settle.kmax(T, gx, gz) < 1 || near(T, gx, gz)) continue; const s = X.Settle.cell(T, gx, gz).s; if (!s || s.kind < 1) continue;
      const E = R.ends(T, NN, s); if (!E.length) continue; places++; if (E.some(e => e.cls >= 2)) made++;
    }
  }
  console.log(`roads of the towns: ${made} of ${places} towns and cities with roads have a road with lanes; of ${roads} roads ${by.slice(1).map((n, i) => `${n} of class ${i + 1}`).join(', ')}`);
  ok(made >= places * .95, `only ${made} of ${places} towns and cities with roads have a road with lanes (95 % at least)`);
  ok(by[2] >= roads * .09, `${by[2]} of ${roads} roads are of class 2 (at least 9 %)`);
}
console.log(bad.length ? `sizes: ${bad.length} of ${checks} checks failed` : `sizes: all ${checks} passed`);
process.exit(bad.length ? 1 : 0);

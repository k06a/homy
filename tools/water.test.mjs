// @parts PART=cut,seam,ways,brook
// The water of the world is what the land holds. Every column of a world has its ground (Terr.at) and its water level (WL, a field:
// WL0 over the world, WLB in the basin under the cliff of the home, the level of a pool or a brook where there is one), and the game
// fills the column with water up to that level. Three things went wrong with that (Anton, 2026-12-02: water with a wall at a road right
// behind the house; a lake cut along a straight line 284 m from home):
//   cut   — an earthwork makes no water and lets none out: where a way took land that nature has dry under the water level of its
//           place, its own cells are drained and its skirt keeps the bank (Terr.at). Before, a road under the cliff that reached over
//           its edge filled the cut with the water of the top: a wedge that ended in a wall at the road
//   seam  — the water level has no jump: where the basin under the cliff fades back into the world the level climbs a cell at a time
//           and the land of that rise stands over it (Terr.nat). Before, it jumped from WLB to WL0 along a straight line 1400 cells
//           from the home: water and its bed stood there as a wall of 40 cells
//   ways  — no way lies under water: a column of a road, a track, a path or the road to town is dry, on a deck or in a tunnel
//   brook — the stream of a waterfall keeps its water where a way crosses it (a deck over it), or ends before the way in its pond
// One scan checks them all over a set of worlds: no water that an earthwork made (a wet column that nature has dry), no hanging water
// (a water column whose neighbour's ground and water both lie more than a cell under its surface: a step of one cell is a rapid, a
// cascade of a brook falls onto its own lower water), no way under water. The worlds: the one of the remark, cliffs with a sea, a
// lake and a river out to the far ends of their basins, and plain worlds.
//   node tools/water.test.mjs            — all parts; PART=seam node tools/water.test.mjs — one; MAP=dir draws the places found
import { load } from './roads.mjs';
import { GW } from './genv.mjs';
const X = load('globalThis.XT = { CUT_DRY_GW, WL_EVEN_GW, WL0, WLB };');
const C = X.XT, only = process.env.PART ? process.env.PART.split(',') : null, part = p => !only || only.includes(p);
let fails = 0; const fail = m => { fails++; console.log('FAIL', m); }, ok = m => console.log('ok  ', m);
const ANTON = { seed: 7919914, lx: 154, lz: 390, opt: { site: ['cliff', 'mount'], biome: 'desert', town: 1, life: ['pet', 'wild', 'people'], bx: 77, road: 'none', hut: 0, relief: ['cave'] } };   // the world of the remark (seed code 01712ad9782001431c30…)
const world = (w, gw = GW) => { const T = new X.Terr(w.seed, w.lx || 120, w.lz || 124, { ...(w.opt || { site: w.site }), gw }); T.at(0, 0); return T; };
for (const c of ['CUT_DRY_GW', 'WL_EVEN_GW']) if (C[c] > GW) fail(`${c} ${C[c]} is above GENV.gw ${GW}: the rule is not in the current worlds`);

// One column as the game fills it (Land.gen): the ground, the water surface over it (0: dry), what stands there
const col = (T, x, z, o) => {
  T.q = 0; const hv = T.at(x, z), h = Math.floor(hv), wl = X.getWL(), p = T.pool || 0, s = Math.max(p, wl);
  o.h = h; o.s = h < s ? s : 0; o.p = p; o.wl = wl; o.way = T.rd && T.rd !== 5 || T.lk ? 1 : 0; o.deck = T.rtn || T.tn ? 2 : T.rdb > 0 ? (T.rdb >= s ? 2 : 0) : 0; o.work = T.rd || T.lk || T.flat > 0 ? 1 : 0; return o;   // (a path, rd 5, moves no earth: it may wade)
};
// The scan of a rectangle on a grid of `st` cells; what the grid finds between two of its points is looked at cell by cell
function scan(T, x0, z0, x1, z1, st = 4) {
  const nx = Math.floor((x1 - x0) / st) + 1, nz = Math.floor((z1 - z0) / st) + 1, H = new Int16Array(nx * nz), S = new Int16Array(nx * nz), o = {}, a = {}, b = {};
  const R = { cols: nx * nz, wet: 0, made: [], hang: [], sunk: [] };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * st, z = z0 + j * st, q = j * nx + i; col(T, x, z, o); H[q] = o.h; S[q] = o.s; if (o.s) R.wet++;
    if (o.way && !o.deck && o.s) R.sunk.push([x, z, o.h, o.s]);
    if (o.work && o.h < o.wl && !o.p) { const hn = Math.floor(T.nat(x, z)); if (hn >= T.wl) R.made.push([x, z, o.h, o.wl, hn]); }
  }
  const seen = new Set();
  const walk = (xa, za, xb, zb) => {   // the cells from one grid point to the next: is any water of the higher one left hanging?
    const dx = Math.sign(xb - xa), dz = Math.sign(zb - za); col(T, xa, za, a);
    for (let k = 1; k <= st; k++) {
      const x = xa + dx * k, z = za + dz * k; col(T, x, z, b);
      for (const [p, q, px, pz] of [[a, b, x - dx, z - dz], [b, a, x, z]]) if (p.s && q.h < p.s - 1 && q.s < p.s - 1 && !(p.p && q.p)) { const key = px + ',' + pz; if (!seen.has(key)) { seen.add(key); R.hang.push([px, pz, p.s, q.h, q.s]); } }
      Object.assign(a, b);
    }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const q = j * nx + i;
    for (const [di, dj] of [[1, 0], [0, 1]]) { if (i + di >= nx || j + dj >= nz) continue; const r = q + di + dj * nx;
      const lo = Math.min(S[q] || 1e9, S[r] || 1e9), hi = Math.max(S[q], S[r]); if (!hi) continue;
      if (Math.max(H[q], S[q]) < S[r] - 1 || Math.max(H[r], S[r]) < S[q] - 1 || (lo < 1e9 && hi - lo > 1)) walk(x0 + i * st, z0 + j * st, x0 + (i + di) * st, z0 + (j + dj) * st); }
  }
  return R;
}
const show = a => a.slice(0, 4).map(e => e.join(' ')).join(' | ');
const draw = async (T, name, x, z) => { if (!process.env.MAP) return; const { drawMap } = await import('./roads.mjs'); drawMap(X, T, `${process.env.MAP}/water-${name}.ppm`, x, z, 400, 800); };
const report = async (name, T, R, parts) => {
  const m = `${name}: ${R.cols} columns, ${R.wet} wet`;
  if (parts.cut) { if (R.made.length) { fail(`${m}; ${R.made.length} hold water an earthwork made (x z ground level nature): ${show(R.made)}`); await draw(T, name + '-made', R.made[0][0], R.made[0][1]); } else ok(`${m}; no water made by an earthwork`); }
  if (parts.seam) { if (R.hang.length) { fail(`${m}; ${R.hang.length} water columns hang over a neighbour (x z surface, the neighbour's ground and water): ${show(R.hang)}`); await draw(T, name + '-hang', R.hang[0][0], R.hang[0][1]); } else ok(`${m}; no hanging water`); }
  if (parts.ways) { if (R.sunk.length) { fail(`${m}; ${R.sunk.length} columns of a way lie under water (x z ground surface): ${show(R.sunk)}`); await draw(T, name + '-sunk', R.sunk[0][0], R.sunk[0][1]); } else ok(`${m}; no way under water`); }
};
const P = { cut: part('cut'), seam: part('seam'), ways: part('ways') };

// ---- the world of the remark: the place behind the house, then the whole of its basin ----
if (P.cut || P.seam || P.ways) {
  const T = world(ANTON), R = scan(T, -150, 100, 550, 700, 2); await report('the remark, behind the house', T, R, P);
  if (P.cut || P.seam) {   // the reproduction: the world before the rule held the wedge of water at the road (207..230, 367..386) and its wall
    const T0 = world(ANTON, C.CUT_DRY_GW - 1), R0 = scan(T0, -150, 100, 550, 700, 2);
    if (R0.made.length < 100 || R0.hang.length < 10) fail(`the reproduction no longer shows the fault at gw ${C.CUT_DRY_GW - 1}: ${R0.made.length} columns of made water, ${R0.hang.length} hanging (were 618 and over 40)`);
    else ok(`the reproduction: at gw ${C.CUT_DRY_GW - 1} the same place held ${R0.made.length} columns of water made by the road and ${R0.hang.length} hanging over it`);
  }
}
// ---- cliffs out to the far ends of their basins (the old seam ran at x = home ± 1400 and 1900 cells beyond the edge), plain worlds ----
const WORLDS = [
  ['cliff 7', { seed: 7, site: ['cliff'] }, [-1800, 100, 1900, 2600]], ['cliff + sea 5', { seed: 5, site: ['cliff', 'sea'] }, [-1800, 100, 1900, 2600]],
  ['cliff + river 99', { seed: 99, site: ['cliff', 'river'] }, [-1800, 100, 1900, 2600]], ['cliff + lake 20261129', { seed: 20261129, site: ['cliff', 'lake'] }, [-1800, 100, 1900, 2600]],
  ['the remark, the whole basin', ANTON, [-1700, -300, 1900, 2700]],
  ['river 20261129', { seed: 20261129, site: ['river'] }, [-1400, -1400, 1500, 1500]], ['sea 7', { seed: 7, site: ['sea'] }, [-1400, -1400, 1500, 1500]], ['mountains 99', { seed: 99, site: ['mount'] }, [-1400, -1400, 1500, 1500]],
];
if (P.cut || P.seam || P.ways) for (const [name, w, [x0, z0, x1, z1]] of WORLDS) { const T = world(w); await report(name, T, scan(T, x0, z0, x1, z1), P); }
if (P.seam) {   // the reproduction: the straight seam of the old field
  const T0 = world({ seed: 7, site: ['cliff'] }, C.WL_EVEN_GW - 1), R0 = scan(T0, 1300, 300, 1620, 1900, 4), at = R0.hang.filter(e => Math.abs(e[0] - 1460) < 6).length;
  if (at < 50) fail(`the reproduction no longer shows the seam at gw ${C.WL_EVEN_GW - 1}: ${at} hanging columns along x = 1460`); else ok(`the reproduction: at gw ${C.WL_EVEN_GW - 1} ${at} columns of water hung along the straight line x = 1460 (1400 cells from the home)`);
  // the level itself: between two columns next to each other it never differs by more than a cell where either is wet (walked across the rise)
  const T = world({ seed: 7, site: ['cliff'] }); let n = 0, worst = 0, levels = new Set(); const a = {}, b = {};
  for (const z of [537, 900, 1400, 1728]) { col(T, 1380, z, a); for (let x = 1381; x <= 1760; x++) { col(T, x, z, b); n++; levels.add(b.wl); if ((a.s || b.s) && Math.abs(a.wl - b.wl) > worst) worst = Math.abs(a.wl - b.wl); Object.assign(a, b); } }
  if (worst > 1 || levels.size < C.WL0 - C.WLB) fail(`the level across the rise of the basin: ${levels.size} levels over ${n} columns, the largest step between wet neighbours ${worst}`); else ok(`the level climbs from ${C.WLB} to ${C.WL0} through ${levels.size} levels, a cell at a time where there is water`);
}

// ---- brooks: every point of the stream of a waterfall has its water, or a deck of a way over it ----
if (part('brook')) {
  let falls = 0, pts = 0; const cut = [];
  for (const seed of [20261129, 20261139, 7, 99]) for (const site of [['mount'], ['river']]) {
    const T = world({ seed, site }), ws = new Set(); if (T.home) ws.add(T.home);
    for (let gz = -3; gz <= 3; gz++) for (let gx = -3; gx <= 3; gx++) { const w = T.fall(gx, gz, false); if (w) ws.add(w); }
    for (const w of ws) { const S = T.stream(w); falls++; let c = 0, first = null;
      for (let i = 0; i < S.n; i++) { const x = Math.round(S.P[i * 4]), z = Math.round(S.P[i * 4 + 1]); if (Math.hypot(x - w.x, z - (w.z - 11)) < 15) continue;   // (the rim of the plunge pool the stream leaves over)
        T.q = 0; T.at(x, z); pts++; if (!T.pool && !(T.rdb > 0)) { c++; if (!first) first = [x, z]; } }
      if (c) cut.push([seed, site.join('+'), `fall ${w.x},${w.z}`, `${c} of ${S.n} points dry, first at ${first}`]); }
  }
  if (cut.length) fail(`${cut.length} of ${falls} streams lose their water to an earthwork: ${show(cut)}`); else ok(`${falls} streams, ${pts} points: each has its water or a deck over it`);
}
console.log(fails ? `${fails} FAILED` : 'ALL OK'); process.exit(fails ? 1 : 0);

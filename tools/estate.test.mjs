// Estates: settlements of plots, each house with its own fenced piece of land (src/game/37_estate.js, GENV.gw EST_GW).
// Anton (2026-12-02) asked how townhouse communities and dacha partnerships with fenced plots are really built, and for a wide
// variety of such settlements. The defect, as numbers (GW=<EST_GW − 1> shows the old generator failing them):
//   1. no settlement of the world was ever one estate, and no town had one: every kind (EST_TY) must be built, as a village of its own
//      (Vill plan type 'est') and, the small ones, inside towns (Estate.parcels)
// and the rules the brochures and the norms give (docs/ESTATES.md):
//   2. the plots have the sizes of their kind (metres of the norm × EST_C, buildings × EST_C × EST_K), every house is one family's,
//      allotments (BKleingG §3) have no residents
//   3. a gate opens to a street of the settlement and every door is reachable from it on foot, through gaps in the fences only
//   4. a dead-end lane is at most 150 m (СП 53.13330, SP 30-102-99), a fence piece at most 30 cells (Folk.nav sees it as a wall)
//   5. deterministic: the same estates twice
//   6. the town keeps one street network: a town with estates in it can still be driven from any street to any other
//   node tools/estate.test.mjs     (about 1 min)
import { load, fakeLand, town } from './city.mjs';
import fs from 'node:fs';

const EGW = +fs.readFileSync(new URL('../src/game/37_estate.js', import.meta.url), 'utf8').match(/EST_GW = (\d+)/)[1];
const GW = +(process.env.GW || EGW);
process.env.GW = String(GW);
const X = load(); X.Settle.tree = () => {};
let fails = 0; const fail = m => { fails++; console.log('FAIL', m); }, ok = (c, m) => { if (!c) fail(m); };
const SM = X.SM, KEYS = Object.keys(X.EST_TY || { tf: 1, tr: 1, tc: 1, sd: 1, kp: 1, snt: 1, al: 1, kg: 1 });
const world = (o) => { const L = fakeLand(X, null); L.T.gw = GW; return { L, s: town(X, L, o) }; };

// how many street networks of more than 400 cells a plan has (cells a car drives, joined by their sides)
function nets(P) {
  const S = P.S, drv = v => v === SM.ROAD || v === SM.LINE, lab = new Int32Array(S * S); let pieces = 0, big = 0;
    for (let i = 0; i < S * S; i++) { if (lab[i] || !drv(P.m[i])) continue; pieces++; let c = 0; const st = [i]; lab[i] = pieces; while (st.length) { const q = st.pop(); c++; const x = q % S, z = (q / S) | 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= S || nz >= S) continue; const k = nz * S + nx; if (!lab[k] && drv(P.m[k])) { lab[k] = pieces; st.push(k); } } } if (c > 400) big++; }
  return big;
}
// walkers' grid of a plan: blocked = a building, water, or a fence / wall box (low, thin) standing on the cell
function walk(P) {
  const S = P.S, bl = new Uint8Array(S * S);
  for (let i = 0; i < S * S; i++) if (P.m[i] === SM.BLD || P.m[i] === SM.WATER) bl[i] = 1;
  for (const b of P.boxes) { if (b[1] > 1 || b[4] < 4 || b[4] > 14) continue; const x0 = b[0] - P.ox, z0 = b[2] - P.oz, x1 = b[3] - P.ox, z1 = b[5] - P.oz; if (x1 - x0 > 1 && z1 - z0 > 1) continue;
    for (let z = Math.max(0, z0); z <= Math.min(S - 1, z1); z++) for (let x = Math.max(0, x0); x <= Math.min(S - 1, x1); x++) bl[z * S + x] = 1; }
  return bl;
}
function reach(P, bl, x, z) {
  const S = P.S, seen = new Uint8Array(S * S), st = []; const i0 = Math.round(z) * S + Math.round(x); if (bl[i0]) return seen; seen[i0] = 1; st.push(i0);
  while (st.length) { const q = st.pop(), qx = q % S, qz = (q / S) | 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = qx + dx, nz = qz + dz; if (nx < 0 || nz < 0 || nx >= S || nz >= S) continue; const n = nz * S + nx; if (seen[n] || bl[n]) continue; seen[n] = 1; st.push(n); } }
  return seen;
}

// ---- 1-5: every kind as a village of its own ----
const sig = P => JSON.stringify(P.est.map(e => [e.k, e.x0, e.z0, e.x1, e.z1, e.n, e.homes.map(h => [h.x, h.z])]));
for (const key of KEYS) {
  if (X.Estate) X.Estate.force = key;
  const { L, s } = world({ style: 'euro', kind: 0, layout: 'grid', seed: 11, R: 420 });
  const P = X.Settle.plan(L, s), E = (P.est || [])[0];
  ok(E && E.k === key, `1. ${key}: a village of this kind is one estate (${P.est ? P.est.length : 'no'} estates)`); if (!E) continue;
  const T = X.EST_TY[key], row = T.row[1] > 1, u = row ? 5 * 1.2 : 5;
  // 2. sizes: plot width along its street and depth into it
  for (const p of E.plots) {
    const along = p.dir & 1 ? p.z1 - p.z0 + 1 : p.x1 - p.x0 + 1, into = p.dir & 1 ? p.x1 - p.x0 + 1 : p.z1 - p.z0 + 1;
    if (!(along / u >= T.pw[0] - .3 && along / u <= T.pw[1] + .3)) { fail(`2. ${key}: plot ${(along / u).toFixed(1)} m wide, the kind says ${T.pw}`); break; }
    if (!(into / 5 >= T.pd[0] - .3)) { fail(`2. ${key}: plot ${(into / 5).toFixed(1)} m deep, the kind says at least ${T.pd[0]}`); break; }
  }
  ok(E.n >= 4, `2. ${key}: at least 4 plots (${E.n})`);
  if (T.liv === 0) ok(E.homes.length === 0, `2. ${key}: allotment arbours have no residents (${E.homes.length})`);
  else { ok(E.homes.length === E.n, `2. ${key}: one home per plot (${E.homes.length} / ${E.n})`); ok(E.homes.every(h => h.one === 1), `2. ${key}: every house is one family's`); }
  // 3. the gate opens to a street outside, every door is reachable from the gate
  const bl = walk(P), R = reach(P, bl, E.gate.x - P.ox, E.gate.z - P.oz), S = P.S;
  let out = false; for (let i = 0; i < S * S && !out; i++) if (R[i]) { const x = i % S + P.ox, z = ((i / S) | 0) + P.oz, v = P.m[i]; if ((x < E.x0 - 2 || x > E.x1 + 2 || z < E.z0 - 2 || z > E.z1 + 2) && (v === SM.ROAD || v === SM.PATH || v === SM.LINE)) out = true; }
  ok(out, `3. ${key}: the gate opens to a street outside the estate`);
  let lost = 0; for (const h of E.homes) { let hit = false; for (let dz = -3; dz <= 3 && !hit; dz++) for (let dx = -3; dx <= 3 && !hit; dx++) { const x = Math.round(h.x - P.ox) + dx, z = Math.round(h.z - P.oz) + dz; if (x >= 0 && z >= 0 && x < S && z < S && R[z * S + x]) hit = true; } if (!hit) lost++; }
  ok(lost === 0, `3. ${key}: every door reachable on foot from the gate (${lost} of ${E.homes.length} not)`);
  // 4. dead ends and fence pieces
  for (const [a, b] of E.lanes) ok(Math.hypot(b[0] - a[0], b[1] - a[1]) <= 750, `4. ${key}: a lane of ${(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5).toFixed(0)} m (at most 150 m)`);
  let long = 0; for (const b of P.boxes) { if (b[1] > 1 || b[4] > 12 || b[4] < 1) continue; if (b[0] < E.x0 - 2 || b[3] > E.x1 + 2 || b[2] < E.z0 - 2 || b[5] > E.z1 + 2) continue; const ex = b[3] - b[0], ez = b[5] - b[2]; if (Math.min(ex, ez) <= 1 && Math.max(ex, ez) >= 40) long++; }
  ok(long === 0, `4. ${key}: ${long} fence pieces of 40 cells and more`);
  // 5. deterministic
  { const w = world({ style: 'euro', kind: 0, layout: 'grid', seed: 11, R: 420 }); ok(sig(X.Settle.plan(w.L, w.s)) === sig(P), `5. ${key}: the same estate twice`); }
  console.log(`${key}: ${E.n} plots, ${E.homes.length} homes, ${E.x1 - E.x0 + 1}×${E.z1 - E.z0 + 1} cells, ${E.lanes.length} lanes`);
}
if (X.Estate) X.Estate.force = null;

// ---- 1, 6: estates in towns (no kind forced): some towns have one, and their streets stay one network ----
{
  let n = 0, towns = 0;
  for (const [style, kind] of [['modern', 2], ['euro', 2], ['brick', 2], ['asian', 2], ['euro', 1], ['modern', 1]]) for (const seed of [3, 11, 29]) {
    const { L, s } = world({ style, kind, layout: 'grid', seed }); const P = X.Settle.plan(L, s); towns++;
    if (!P.est || !P.est.length) continue; n += P.est.length;
    // 6. the drivable cells outside the estates hang together (one network)
    const big = nets(P);
    ok(big <= 1, `6. ${style} k${kind} s${seed}: the streets of a town with ${P.est.length} estates fall into ${big} networks`);
  }
  console.log(`towns: ${n} estates in ${towns} towns`);
  ok(n > 0, '1. some towns have an estate inside');
}
// ---- 7: on rough land the lane from the street to the gate is built whole (EST_IN_GW; GW=<EST_IN_GW − 1> shows 5 towns cut in two) ----
// Found by the stream of the roads (tools/rdstream.test.mjs, build 499): a visitor found no stall in a town on hilly land. The estate was
// graded, the streets have their own earthworks, and the lane between them was clipped by the land, so the estate and its car parks hung on a
// piece of street no car of the town could reach.
{
  const NOW = GW > EGW ? GW : (await import('./genv.mjs')).GW; let n = 0, cut = 0;   // (the rules above run at EST_GW; this one at the world version of today, or the one asked for)
  for (const [style, kind] of [['modern', 2], ['euro', 2], ['brick', 2], ['asian', 2], ['euro', 1], ['modern', 1]]) for (const seed of [3, 11, 29, 41]) {
    const L = fakeLand(X, null); L.T.gw = L.opt.gw = NOW; L.T.natC = (x, z) => 70 + 10 * Math.sin(x / 61 + seed) * Math.sin(z / 47 + kind);   // hills of 2 m, 60 to 75 m apart
    const s = town(X, L, { style, kind, layout: 'grid', seed }), P = X.Settle.plan(L, s); if (!P.est || !P.est.length) continue; n += P.est.length;
    const big = nets(P); if (big > 1) cut++;
    ok(big <= 1, `7. ${style} k${kind} s${seed}: on rough land the streets of a town with ${P.est.length} estates fall into ${big} networks`);
  }
  console.log(`rough land: ${n} estates, towns cut in two ${cut}`);
  ok(n >= 5, `7. estates on rough land: ${n} (want at least 5 to test)`);
}
// ---- 1: villages of their own: a share of the villages of a culture are estates ----
{
  let est = 0, all = 0;
  for (const style of ['euro', 'modern', 'asian', 'rustic']) for (let seed = 1; seed <= 12; seed++) { const { L, s } = world({ style, kind: 0, layout: 'grid', seed: seed * 37, R: 380 }); const P = X.Settle.plan(L, s); all++; if (P.est && P.est.some(e => e.homes.length + e.n > 0) && s.vg && s.vg.ty === 'est') est++; }
  console.log(`villages: ${est} of ${all} are one estate`);
  ok(est >= 3 && est <= all * .6, `1. villages that are one estate: ${est} of ${all} (want some, not most)`);
}
console.log(fails ? `${fails} failed` : 'estate.test: all passed');
process.exit(fails ? 1 : 0);

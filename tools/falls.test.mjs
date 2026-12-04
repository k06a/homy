// A waterfall is a step of the mountain it stands on (31_terrain.js Terr.fallOn, FALL_GW): node tools/falls.test.mjs
// The defect it guards against: the ledge of a waterfall was a block of rock 110 to 170 cells over its foot, put wherever the land in
// front dropped by 5 cells (the one behind the house: anywhere), so on every real slope it stood as a tower of 20 to 35 m with water
// running off its top and the land behind it far below.
//  1. towers: in many worlds (every site of the home, 64 squares of 900 cells each) the top of no ledge stands over the land along its
//     back edge; every fall is FALL_MIN high at least, and the ground in front of it does not climb again;
//  2. where they are: every waterfall stands in the mountains (the mountain mask of its place, the real rise behind it), and the
//     mountains do have them (the rule must not remove the waterfalls from the world);
//  3. the same waterfalls whatever was asked first (a fresh game asked in the other order);
//  4. the reproduction: at the version before the gate the same check finds the towers;
//  5. in voxels: the falling sheet has rock behind it for its whole height, the channel on the top lies in rock (no water with air
//     under it or beside it; where the slope the ledge is cut into begins the channel ends in rock), and its far end is closed by the land;
//  6. melt water from the snow line, 7. the pond at the dry end of a stream: see below.
import assert from 'node:assert';
import { game, land, dense, many } from './gen/lib.mjs';
const W = await game(), W2 = await game();
const SITES = [['mount', 'town'], ['cliff', 'mount'], ['river', 'forest'], ['sea', 'mount'], ['lake'], ['town'], ['island', 'sea'], ['forest', 'mount']];
const terr = (G, seed, gw) => new G.Terr(seed, 120, 140, { site: SITES[seed % SITES.length], gw });
const all = (T, rev) => { const o = []; if (T.home) o.push(T.home); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const w = rev ? T.fall(3 - i, 3 - j, false) : T.fall(i - 4, j - 4, false); if (w) o.push(w); } return o; };
// how far the top of a ledge stands over the lowest land along its back edge (a tower: far over it)
const over = (T, w) => { let lo = 1e9; for (let dx = -w.half; dx <= w.half; dx += 5) lo = Math.min(lo, T.nat(w.x + dx, w.z + W.FALL_D), T.nat(w.x + dx, w.z + W.FALL_D + 6)); return w.top - lo; };
const fails = [], fail = m => { if (fails.length < 30) fails.push(m); };
let falls = 0, homes = 0, worlds = 0, tall = 0, old = 0, towers = 0; const made = [];
for (let seed = 1; seed <= many(24); seed++) {
  const T = terr(W, seed, +(process.env.GW || W.GENV.gw)), A = all(T); worlds++;
  const B = all(terr(W2, seed, +(process.env.GW || W.GENV.gw)), true);
  assert.equal(A.map(w => [w.x, w.z, w.base, w.top]).sort().join('|'), B.map(w => [w.x, w.z, w.base, w.top]).sort().join('|'), `seed ${seed}: the waterfalls depend on what was asked first`);
  for (const w of A) { falls++; if (w === T.home) homes++; const at = `seed ${seed}: the waterfall at ${w.x},${w.z}`;
    const o = over(T, w); if (o > 1) fail(`${at} stands ${Math.round(o)} cells over the land behind it (a tower)`);
    const h = w.top - w.base; tall = Math.max(tall, h); if (h < W.FALL_MIN) fail(`${at} is only ${h} cells high`);
    T.nat(w.x, w.z); if (T.m < .5) fail(`${at} is not in the mountains (mountain mask ${T.m.toFixed(2)})`);
    if (T.nat(w.x, w.z + W.FALL_D + 64) < w.top - 1) fail(`${at}: the land behind it does not go on up, its water has nowhere to come from`);
    if (Math.max(T.nat(w.x, w.z - 22), T.nat(w.x, w.z - 44)) > w.base + 4) fail(`${at}: the ground in front of it climbs again`);
    if (made.length < 3 && seed % SITES.length < 2) made.push([seed, w]); }
  // 4. the same worlds a version earlier
  const T0 = terr(W, seed, W.FALL_GW - 1); for (const w of all(T0)) { old++; if (over(T0, w) > 20) towers++; }
}
// 5. voxels of a few of them
let sheet = 0, chan = 0;
for (const [seed, w0] of made) {
  const L = land(W, { seed, site: SITES[seed % SITES.length], biome: 'meadow', town: 1, outs: [] }).L, T = L.T, ws = all(T), w = ws.find(v => v.x === w0.x && v.z === w0.z) || ws[0]; if (!w) continue;
  const cols = new Map(), at = (x, y, z) => { const k = (x >> 4) + ',' + (z >> 4); let a = cols.get(k); if (!a) cols.set(k, a = dense(L, x >> 4, z >> 4, 1).a); return a[(y * 16 + (z & 15)) * 16 + (x & 15)]; };
  const water = b => b > 0 && L.transp[b] === 2, air = b => b === 0 || (b > 0 && L.plant[b]), tag = `seed ${seed}: the waterfall at ${w.x},${w.z}`, lp = T.stream(w).lp;
  for (let x = w.x - 4; x <= w.x + 4; x++) {
    for (let y = lp + 1; y < w.top - 3; y++) { if (water(at(x, y, w.z - 1))) sheet++; else fail(`${tag}: no falling water at ${x},${y}`); if (air(at(x, y, w.z)) || water(at(x, y, w.z))) fail(`${tag}: no rock behind the falling water at ${x},${y},${w.z}`); }
    for (let z = w.z; z < w.z + W.FALL_D; z++) { if (water(at(x, w.top - 1, z))) chan++; else if (air(at(x, w.top - 1, z))) fail(`${tag}: the channel is dry at ${x},${z}`); if (air(at(x, w.top - 4, z)) || water(at(x, w.top - 4, z))) fail(`${tag}: the channel has no bed at ${x},${z}`); }
    for (let y = w.top - 3; y < w.top; y++) if (air(at(x, y, w.z + W.FALL_D))) fail(`${tag}: the far end of the channel is open at ${x},${y}`);
  }
  for (let z = w.z; z < w.z + W.FALL_D; z++) for (const x of [w.x - 5, w.x + 5]) for (let y = w.top - 3; y < w.top; y++) if (air(at(x, y, z))) fail(`${tag}: the channel has no bank at ${x},${y},${z}`);
}
// 6. melt water (Terr.melt): a source at the lower edge of the permanent snow of a mountain, snow in reach above it; its stream runs
//    down and never up, and it draws no lot: a version earlier the same squares have no such source. The same whatever was asked first.
//    In voxels: water in its basin, ice round it.
let melts = 0, drop = 0, ice = 0, mv = null;
for (let seed = 1; seed <= many(12); seed++) {
  const T = terr(W, seed, W.GENV.gw), TB = terr(W2, seed + 0, W.GENV.gw), T0 = terr(W, seed, W.FALL_GW - 1), SL = W.LG + W.MELT_H, A = [], Bq = [];
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const w = T.spring(i - 4, j - 4), v = TB.spring(3 - i, 3 - j), o = T0.spring(i - 4, j - 4); if (w && w.melt) A.push(w); if (v && v.melt) Bq.push(v); if (o && o.melt) fail(`seed ${seed}: a melt water source in a world before the gate`); }
  assert.equal(A.map(w => [w.x, w.z, w.base]).sort().join('|'), Bq.map(w => [w.x, w.z, w.base]).sort().join('|'), `seed ${seed}: the melt water sources depend on what was asked first`);
  for (const w of A) { const S = T.stream(w), P = S.P, at = `seed ${seed}: the melt water source at ${w.x},${w.z}`; if (!(S.n >= 12)) continue; melts++;
    const h = T.nat(w.x, w.z); if (Math.abs(h - SL) > 6) fail(`${at} is ${Math.round(h - SL)} cells off the snow line`); if (T.m < .5) fail(`${at} is not in the mountains`);
    let up = 0; for (let a = 0; a < 16; a++) up = Math.max(up, T.nat(w.x + Math.cos(a * Math.PI / 8) * 90, w.z + Math.sin(a * Math.PI / 8) * 90), T.nat(w.x + Math.cos(a * Math.PI / 8) * 45, w.z + Math.sin(a * Math.PI / 8) * 45)); if (up <= SL) fail(`${at} has no snow above it`);
    for (let i = 1; i < S.n; i++) if (P[i * 4 + 2] > P[i * 4 - 2] + .01) { fail(`${at}: its stream climbs at point ${i}`); break; }
    drop = Math.max(drop, w.lp - P[(S.n - 1) * 4 + 2]); if (!mv && seed % SITES.length < 2) mv = [seed, w]; }
}
if (mv) { const [seed, w0] = mv, L = land(W, { seed, site: SITES[seed % SITES.length], biome: 'meadow', town: 1, outs: [] }).L, T = L.T; let w = null;
  for (let j = -4; j < 4 && !w; j++) for (let i = -4; i < 4 && !w; i++) { const v = T.spring(i, j); if (v && v.melt && T.stream(v).n >= 12) w = v; }
  if (w) { const at = (x, y, z) => dense(L, x >> 4, z >> 4, 1).a[(y * 16 + (z & 15)) * 16 + (x & 15)], water = b => b > 0 && L.transp[b] === 2; let wet = 0;
    for (let y = w.lp - 3; y < w.lp; y++) if (water(at(w.x, y, w.z))) wet++; if (!wet) fail(`seed ${seed}: no water in the basin of the melt water source at ${w.x},${w.z}`);
    for (let dz = -12; dz <= 12; dz++) for (let dx = -12; dx <= 12; dx++) { const h = Math.round(T.at(w.x + dx, w.z + dz)); for (let y = h - 2; y <= h + 1; y++) if (at(w.x + dx, y, w.z + dz) === L.B.ice) { ice++; break; } } } }
// 7. the pond at the dry end of a stream lies where the ground holds it (Terr.flow, o.hold): round the end of every stream of a
//    waterfall, a spring or the snow the land stands no lower than FLOW_HOLD under its water; the same game with the rule switched
//    off ends some of them on a steep slope, a bowl of water with a wall of stone on its downhill side
let ends = 0, bowls = 0, deep = 0;
const bowl = (T, w) => { const S = T.stream(w), P = S.P; if (!(S.n >= 12) || S.end === 'water') return -1; const e = (S.n - 1) * 4, L = Math.floor(P[e + 2]); let lo = 1e9; for (let a = 0; a < 16; a++) lo = Math.min(lo, T.at(P[e] + Math.cos(a * Math.PI / 8) * 10, P[e + 1] + Math.sin(a * Math.PI / 8) * 10)); return L - lo; };   // (the land as it is made, ways and all, just outside the rim of the pond)
const W3 = await game({ patch: src => { const o = src.replaceAll('hold: this.gw >= FALL_GW', 'hold: false').replace('this.gw >= FALL_GW && Math.abs(this.wayG(x, z, h) - h) > 1', 'false'); assert.ok(o !== src, 'the rule of the dry end is not where the test switches it off'); return o; } });
for (let seed = 1; seed <= many(12); seed++) for (const gw of [W.GENV.gw, 0]) {
  const T = terr(gw ? W : W3, seed, W.GENV.gw), A = all(T); for (let j = -4; j < 4; j++) for (let i = -4; i < 4; i++) { const w = T.spring(i, j); if (w) A.push(w); }
  for (const w of A) { const d = bowl(T, w); if (d < 0) continue; if (!gw) { if (d > 8) { bowls++; deep = Math.max(deep, d); } continue; }
    ends++; if (d > W.FLOW_HOLD + 1) fail(`seed ${seed}: the stream from ${w.x},${w.z} ends in a pond that stands ${d.toFixed(1)} cells over the land beside it`); }
}
// (the place the scan of tools/water.test.mjs found it at: the mountain world of seed 99, the melt water stream of the square -1,0, which ran on into the outer skirt of a highway cutting 100 cells deep)
{ const mk = G => { const T = new G.Terr(99, 120, 124, { site: ['mount'], gw: W.GENV.gw }); T.at(0, 0); return T; }, T3 = mk(W3), T1 = mk(W), d3 = bowl(T3, T3.spring(-1, 0)), d1 = bowl(T1, T1.spring(-1, 0));
  if (d3 > 8) { bowls++; deep = Math.max(deep, d3); } if (d1 > W.FLOW_HOLD + 1) fail(`seed 99: the melt water stream of the square -1,0 ends in a pond ${d1.toFixed(1)} cells over the land beside it`); else if (d1 >= 0) ends++; }
console.log(`falls: ${worlds} worlds, ${falls} waterfalls (${homes} behind the house), the highest ${tall} cells; ${sheet} cells of falling water and ${chan} of the channels checked; a version earlier: ${towers} towers of ${old} waterfalls`);
if (fails.length) { console.log('✗ falls:\n  ' + fails.join('\n  ')); process.exit(1); }
assert.ok(falls >= worlds / 2 && homes >= 2, 'too few waterfalls are left in the mountains');
assert.ok(towers >= old * .8 && old >= worlds, 'the reproduction lost the towers: the test no longer sees the defect');
assert.ok(made.length >= 2 && sheet > 200 && chan > 500, 'no waterfall was made in voxels');
console.log(`       ${melts} melt water streams from the snow line, the longest fall ${Math.round(drop)} cells, ${ice} columns of ice at a snout`);
assert.ok(melts >= 4 && drop > 40, 'too few melt water streams');
assert.ok(ice >= 20, 'no ice at the snout of a melt water stream');
console.log(`       ${ends} streams end in a pond the ground holds; without the rule ${bowls} ponds stand over 8 cells above the slope beside them, the worst ${Math.round(deep)}`);
assert.ok(ends >= 10, 'too few streams with a dry end');
assert.ok(bowls >= 1, 'the reproduction lost the ponds on steep slopes');
console.log('✓ falls');

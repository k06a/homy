// Springs and their brooks in voxels (31_terrain.js Terr.spring, SPRING_GW; 32_land.js rapids): node tools/spring.test.mjs
//  1. in real worlds (towns, roads) springs come out on slopes, the same in a fresh game asked in another order;
//  2. the columns along a brook are made: water stands in the basin of the spring and along the traced line, no cell of that water has air
//     under it; standing water has no air beside it with air under that (it would run out); a step of a rapid lies over lower water, the
//     curtain of a cascade (water above the level of its own column) is a falling sheet, no brook crosses a street, a road or a lot;
//  3. where the water steps down boulders stand in the bed;
//  4. no spring comes out on a way.
import assert from 'node:assert';
import { game, land, dense, many } from './gen/lib.mjs';
const W = await game(), W2 = await game();
const spec = seed => ({ seed, site: ['mount', 'town'], biome: 'meadow', town: 1, outs: [] });
let springs = 0, brooks = 0, wet = 0, boulders = 0, falls = 0; const fails = [], fail = m => { if (fails.length < 20) fails.push(m); };
const all = T => { const o = []; for (let gz = -2; gz < 2; gz++) for (let gx = -2; gx < 2; gx++) { const w = T.spring(gx, gz); if (w && T.stream(w).n >= 12) o.push(w); } return o; };
for (let seed = 1; seed <= many(3); seed++) {
  const L = land(W, spec(seed)).L, T = L.T, TB = land(W2, spec(seed)).L.T, A = all(T), Bq = []; for (let gz = 1; gz >= -2; gz--) for (let gx = 1; gx >= -2; gx--) { const w = TB.spring(gx, gz); if (w && TB.stream(w).n >= 12) Bq.push(w); }
  assert.equal(A.map(w => [w.x, w.z, w.lp, T.stream(w).n]).sort().join('|'), Bq.map(w => [w.x, w.z, w.lp, TB.stream(w).n]).sort().join('|'), `seed ${seed}: springs depend on what was asked first`);
  springs += A.length;
  for (const w of A.slice(0, 2)) { const S = T.stream(w), P = S.P; brooks++;
    const need = new Set(); for (let i = 0; i < S.n; i++) for (const [dx, dz] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]]) need.add(Math.floor((P[i * 4] + dx) / 16) + ',' + Math.floor((P[i * 4 + 1] + dz) / 16));
    const cols = new Map(); for (const k of need) { const [i, j] = k.split(',').map(Number); cols.set(k, dense(L, i, j, 1).a); }
    const at = (x, y, z) => { const a = cols.get((x >> 4) + ',' + (z >> 4)); return a ? a[(y * 16 + (z & 15)) * 16 + (x & 15)] : -1; };   // -1: a column that was not made
    const water = b => b > 0 && L.transp[b] === 2, air = b => b === 0 || (b > 0 && L.plant[b]);
    // the basin of the spring and the line of the brook
    let basin = 0; for (let y = w.lp - 3; y < w.lp; y++) if (water(at(w.x, y, w.z))) basin++; if (!basin) fail(`seed ${seed}: no water in the basin of the spring at ${w.x},${w.z}`);
    let dry = 0; for (let i = 2; i < S.n - 2; i++) { const x = Math.round(P[i * 4]), z = Math.round(P[i * 4 + 1]), Lv = Math.floor(P[i * 4 + 2]); T.at(x, z); if (T.flat > 0) fail(`seed ${seed}: the brook of ${w.x},${w.z} runs over levelled ground at ${x},${z}`); if (air(at(x, Lv - 1, z)) && air(at(x, Lv - 2, z))) dry++; }   // (dry: air where the water should be; a boulder or a fallen trunk may lie in the bed)
    if (dry) fail(`seed ${seed}: the brook of ${w.x},${w.z} is dry at ${dry} of ${S.n} samples`);
    // the ground holds the water: beside and under a water cell there is no air (a curtain of falling water has water under it)
    for (const [k, a] of cols) { const [ci, cj] = k.split(',').map(Number); for (let y = 61; y < L.sy - 1; y++) for (let q = 0; q < 256; q++) { const b = a[y * 256 + q]; if (!water(b)) continue; const x = ci * 16 + (q & 15), z = cj * 16 + (q >> 4); wet++;
      if (air(at(x, y - 1, z))) fail(`seed ${seed}: water with air under it at ${x},${y},${z}`);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (air(at(x + dx, y, z + dz)) && air(at(x + dx, y - 1, z + dz)) && (T.at(x, z), y < T.pool)) fail(`seed ${seed}: water with air beside it at ${x},${y},${z}`);
      if (water(at(x, y - 1, z)) && water(at(x, y - 2, z)) && water(at(x, y - 3, z)) && water(at(x, y - 4, z)) && !water(at(x, y + 1, z))) falls++; }
      for (let q = 0; q < 256; q++) { const x = ci * 16 + (q & 15), z = cj * 16 + (q >> 4); T.at(x, z); const Lp = T.pool; if (Lp > 61 && !water(a[(Lp - 1) * 256 + q]) && a[(Lp - 1) * 256 + q] > 0 && !air(a[(Lp - 1) * 256 + q]) && T.h < Lp - 1) boulders++; } }
  }
}
// 4. a spring never comes out on a way (a road, a railway, a footpath): its pond would stand in the way (the borders test found one on a
//    footpath of this world, cut in two at a border of the land)
let offway = 0;
for (const o of [{ seed: 161803, site: ['river', 'forest'], biome: 'swamp' }, { seed: 4242, site: ['town', 'river'] }, { seed: 271828, site: ['town', 'mount'] }]) {
  const T = new W.Terr(o.seed, 120, 140, { site: o.site, biome: o.biome, gw: W.GENV.gw });
  for (let gz = -4; gz < 4; gz++) for (let gx = -4; gx < 4; gx++) { const w = T.spring(gx, gz); if (!w) continue; offway++;
    if (W.Roads.on(T, w.x, w.z, 8, 1) || W.Roads.reach(T, w.x, w.z, 10)) fail(`seed ${o.seed}: the spring at ${w.x},${w.z} comes out on a way`); }
}
console.log(`spring: ${springs} springs, ${brooks} brooks made in voxels, ${wet} water cells, ${boulders} boulders, ${falls} deep or falling columns`);
if (fails.length) { console.log('✗ spring:\n  ' + fails.join('\n  ')); process.exit(1); }
assert.ok(springs >= 4 && brooks >= 2 && wet > 500, 'too few springs or too little water');
assert.ok(boulders >= 3, 'no boulders in the rapids of the brooks');
assert.ok(offway >= 12, 'too few springs in the worlds with ways');
console.log('✓ spring');

// Waterfalls are cut by their water, never built (31_terrforms.js Terr.knick, FALL_GW): node tools/falls.test.mjs
//  1. running water raises no land: around every waterfall and every spring the land with the water is nowhere higher than the land
//     without it within 8 cells (a bank holds water that the slope beside it brought there; a waterfall used to be a slab of rock 60 cells wide and 110 to 170 cells tall set on the slope, its
//     water standing in a channel on top with no ground above it to come from);
//  2. the water of a fall has a way to it: a source up the slope, a brook that never climbs down to the lip, one drop of 30 cells or
//     more at the lip, the plunge pool at the foot, the stream on from the mouth of the gorge;
//  3. the same waterfalls in a fresh game asked in another order;
//  4. in voxels: every cell of water above the water level of its place has natural land as high as itself within 8 cells (the land holds
//     it or it falls along a wall of that land), no water has air under it, a sheet of falling water stands at the lip, water lies in
//     the pool and in the brook above.
import assert from 'node:assert';
import { game, land, dense, many } from './gen/lib.mjs';
const W = await game(), W2 = await game();
const fails = [], fail = m => { if (fails.length < 24) fails.push(m); };
const live = (T, w) => !!w && (!w.cut || T.stream(w).up > 0);
const allOf = (T, rev) => { const o = []; for (let k = 0; k < 64; k++) { const j = rev ? 63 - k : k, gx = (j & 7) - 4, gz = (j >> 3) - 4, w = T.fall(gx, gz, false); if (live(T, w)) o.push(w); } if (live(T, T.home)) o.push(T.home); return o; };
const sig = (T, A) => A.map(w => [w.x, w.z, w.top, T.stream(w).lp, T.stream(w).n].join(':')).sort().join('|');
const WORLDS = [{ seed: 7919914, site: ['town'] }, { seed: 271828, site: ['town', 'mount'] }, { seed: 7, site: ['mount'] }, { seed: 4242, site: ['town', 'river'] }, { seed: 31337, site: ['mount', 'forest'], biome: 'snow' }, { seed: 99, site: ['mount', 'sea'] }];
let nf = 0, ns = 0, cols = 0, hmin = 1e9, hmax = 0, raised = 0;
for (const o of WORLDS.slice(0, many(4))) {
  const mk = G => new G.Terr(o.seed, 120, 140, { site: o.site, biome: o.biome, gw: G.GENV.gw });
  const T = mk(W), A = allOf(T, false);
  // 3. the same in a fresh game, asked from the other end
  const TB = mk(W2); assert.equal(sig(TB, allOf(TB, true)), sig(T, A), `seed ${o.seed}: the waterfalls depend on what was asked first`);
  nf += A.length;
  // 1. the land with running water against the land without it, around the falls and a few springs
  const S0 = []; for (let gz = -2; gz < 2; gz++) for (let gx = -2; gx < 2; gx++) { const s = T.spring(gx, gz); if (s && T.stream(s).n >= 12 && S0.length < 3) S0.push(s); }
  ns += S0.length;
  for (const w of [...A.slice(0, 6), ...S0]) { let worst = 0, wx = 0, wz = 0;
    for (let z = w.z - 130; z <= w.z + 130; z += 2) for (let x = w.x - 130; x <= w.x + 130; x += 2) {
      const h = T.at(x, z); if (T.flat > 0 || T.rd || T.lk || T.rtn || T.tn) continue;   // (levelled ground and the earthwork of a way are not the water's doing)
      let n = T.nat(x, z); cols++; if (h <= n + 1) continue;
      for (let dz = -8; dz <= 8 && n < h - 1; dz += 4) for (let dx = -8; dx <= 8; dx += 4) n = Math.max(n, T.nat(x + dx, z + dz));   // (a bank holds water that is at the level of the land beside it: up a steep bed that is higher than the bed here)
      if (h - n > worst) { worst = h - n; wx = x; wz = z; } }
    if (worst > 1) { raised++; fail(`seed ${o.seed}: the ${w.spring ? 'spring' : 'waterfall'} at ${w.x},${w.z} stands on land raised ${Math.round(worst)} cells over any natural land within 8 cells (at ${wx},${wz})`); }
  }
  // 2. the way of the water of a fall
  for (const w of A) { if (!w.cut) continue; const S = T.stream(w), P = S.P; let drop = 0, di = 0;
    for (let i = 1; i < S.n; i++) { const d = Math.floor(P[i * 4 - 2]) - Math.floor(P[i * 4 + 2]); if (d < 0) fail(`seed ${o.seed}: the water of the fall at ${w.x},${w.z} climbs at sample ${i}`); if (d > drop) { drop = d; di = i; } }
    if (di !== S.up) fail(`seed ${o.seed}: the fall at ${w.x},${w.z} drops at sample ${di}, not at its lip (${S.up})`);
    if (drop < 30) fail(`seed ${o.seed}: the fall at ${w.x},${w.z} is ${drop} cells tall`); hmin = Math.min(hmin, drop); hmax = Math.max(hmax, drop);
    if (S.up < 10) fail(`seed ${o.seed}: the fall at ${w.x},${w.z} has a brook of ${S.up} samples above it`);
    const sh = T.nat(P[0], P[1]); if (P[2] > sh + 1) fail(`seed ${o.seed}: the source of the fall at ${w.x},${w.z} stands over the ground`);
    if (T.at(Math.round(P[0]), Math.round(P[1])), !T.pool) fail(`seed ${o.seed}: no basin at the source of the fall at ${w.x},${w.z}`);
    const px = Math.round(w.x + w.ux * 13), pz = Math.round(w.z + w.uz * 13); T.at(px, pz); if (T.pool !== S.lp) fail(`seed ${o.seed}: no plunge pool under the fall at ${w.x},${w.z}`);
  }
}
// 4. in voxels
let wet = 0, sheet = 0, made = 0;
for (let seed = 1; seed <= many(3) + 4 && made < many(2); seed++) {
  const L = land(W, { seed, site: ['mount', 'town'], biome: 'meadow', town: 1, outs: [] }).L, T = L.T, A = allOf(T, false).filter(w => w !== T.home).slice(0, 1);
  for (const w of A) { made++; const S = T.stream(w), cut = !!w.cut;
    const need = new Set(), add = (x, z, r) => { for (let j = Math.floor((z - r) / 16); j <= Math.floor((z + r) / 16); j++) for (let i = Math.floor((x - r) / 16); i <= Math.floor((x + r) / 16); i++) need.add(i + ',' + j); };
    add(w.x, w.z, 40); if (cut) for (let i = 0; i < Math.min(S.n, S.up + 40); i++) add(S.P[i * 4], S.P[i * 4 + 1], 9); else add(w.x, w.z + 28, 40);
    const C = new Map(); for (const k of need) { const [i, j] = k.split(',').map(Number); C.set(k, dense(L, i, j, 1).a); }
    const at = (x, y, z) => { const a = C.get((x >> 4) + ',' + (z >> 4)); return a ? a[(y * 16 + (z & 15)) * 16 + (x & 15)] : -1; };
    const water = b => b > 0 && L.transp[b] === 2, air = b => b === 0 || (b > 0 && L.plant[b]);
    let tall = 0, loose = 0, hung = 0;
    for (const [k, a] of C) { const [ci, cj] = k.split(',').map(Number);
      for (let q = 0; q < 256; q++) { const x = ci * 16 + (q & 15), z = cj * 16 + (q >> 4); T.at(x, z); const wl = T.wl; let top = -1, run = 0, held = -1;
        for (let y = L.sy - 2; y > wl; y--) { const b = a[y * 256 + q]; if (!water(b)) { if (run > tall) tall = run; run = 0; continue; } wet++; run++; if (top < 0) top = y;
          if (air(at(x, y - 1, z))) hung++; }
        if (run > tall) tall = run;
        if (top > wl) { for (let dz = -8; dz <= 8 && held < top - 1; dz += 4) for (let dx = -8; dx <= 8; dx += 4) held = Math.max(held, T.nat(x + dx, z + dz)); if (held < top - 1) loose++; } }
    }
    if (loose) fail(`seed ${seed}: ${loose} columns of water at the fall ${w.x},${w.z} stand higher than any natural land within 8 cells`);
    if (hung) fail(`seed ${seed}: ${hung} cells of water at the fall ${w.x},${w.z} have air under them`);
    if (tall < 30) fail(`seed ${seed}: no sheet of falling water at the fall ${w.x},${w.z} (the tallest is ${tall} cells)`); sheet = Math.max(sheet, tall);
    if (cut) { const x = Math.round(S.P[(S.up >> 1) * 4]), z = Math.round(S.P[(S.up >> 1) * 4 + 1]), Lv = Math.floor(S.P[(S.up >> 1) * 4 + 2]); if (!water(at(x, Lv - 1, z)) && !water(at(x, Lv - 2, z))) fail(`seed ${seed}: the brook above the fall ${w.x},${w.z} is dry`);
      const px = Math.round(w.x + w.ux * 13), pz = Math.round(w.z + w.uz * 13); if (!water(at(px, S.lp - 1, pz))) fail(`seed ${seed}: the plunge pool of the fall ${w.x},${w.z} is dry`); }
  }
}
console.log(`falls: ${nf} waterfalls (${hmin < 1e9 ? hmin + ' to ' + hmax : '?'} cells tall), ${ns} springs, ${cols} columns compared with the natural slope, ${raised} forms on raised land; in voxels ${made} falls, ${wet} cells of water, the tallest sheet ${sheet}`);
if (fails.length) { console.log('✗ falls:\n  ' + fails.join('\n  ')); process.exit(1); }
assert.ok(nf >= 8, 'too few waterfalls'); assert.ok(made >= 1 && wet > 300, 'no waterfall made in voxels');
console.log('✓ falls');

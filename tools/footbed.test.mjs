// The bed of a road keeps its cells under a footpath: node tools/footbed.test.mjs      (no build, no browser: the game in a Node vm)
// The rule of worlds since FP_BED_GW (src/game/35_span.js Span.apply). The ways at a point are laid the farthest first, by how deep
// the point lies inside each bed, so a footpath that ran along the outer cells of a carriageway was laid last there: its planks
// over a gorge, 8 cells under the embankment of the road beside it, cut the side of the carriageway away (seed 1622755537 at
// 539,1253: the reach critic's way.edge, a side of the car 9 cells in the air). Where a point lies in the bed of a road on the
// land, the footpaths are laid before the roads.
//   · every point of a footpath that lies in the bed of a road on the land (no bridge, no tunnel there) is a cell of that road at
//     the road's height, in the square round the home of each world of the list and at the named place.
// Knobs: V=1 lists every finding, GW=<n> another world version (the rule holds since FP_BED_GW: before it the test only counts).
import { game } from './gen/load.mjs';
import { world, forget } from './critics/lib.mjs';
const W = await game(), { Roads } = W, E = process.env, V = !!E.V, GW = E.GW ? +E.GW : W.GENV.gw, ON = GW >= W.FP_BED_GW;
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }, miss = m => { if (ON) fail(m); else if (V) console.log('  (old world) ' + m); };
const R = 1800; let pts = 0, cut = 0, named = 0;
for (const [seed, cx, cz] of [[1622755537, 539, 1253], [1767951604, 0, 0], [7, 0, 0], [20261129, 0, 0], [4, 0, 0]]) {
  const K = world(W, seed, { spec: { gw: GW } }), { T } = K; T.q = 0; T.at(cx, cz); const N = T._rn || Roads.init(T);
  const A = Roads.all(T, N, cx - R, cz - R, cx + R, cz + R).roads, feet = A.filter(r => r.cls === 5), roads = A.filter(r => r.cls < 5 && !r.rail); let n = 0, c = 0, first = '';
  // the distance from (x, z) to the line of road r: [cells, the number of the segment, the place along it]
  const dist = (r, x, z) => { let bd = 1e9, bj = -1, bt = 0; for (let j = 0; j + 1 < r.n; j++) { const ax = r.px[j], az = r.pz[j], dx = r.px[j + 1] - ax, dz = r.pz[j + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < bd) { bd = d; bj = j; bt = t; } } return [bd, bj, bt]; };
  for (const f of feet) for (let i = 0; i + 1 < f.n; i++) for (let u = 0; u < 4; u++) { const x = Math.round(f.px[i] + (f.px[i + 1] - f.px[i]) * u / 4), z = Math.round(f.pz[i] + (f.pz[i + 1] - f.pz[i]) * u / 4); if (Math.abs(x - cx) > R || Math.abs(z - cz) > R) continue;
    for (const r of roads) { if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue; const [bd, bj, bt] = dist(r, x, z);
      if (bd > r.w - 1 || bj < 1 || bj > r.n - 3 || r.br[bj - 1] || r.br[bj] || r.br[bj + 1] || r.br[bj + 2] || r.tn && (r.tn[bj] || r.tn[bj + 1])) continue; n++;
      const h = T.at(x, z), off = h - (r.hy[bj] + (r.hy[bj + 1] - r.hy[bj]) * bt);
      if (T.rd === 5 || Math.abs(off) > 2.5) { c++; if (!first) first = `at ${x},${z}: the land is ${off.toFixed(1)} off the class ${r.cls} road ${bd.toFixed(0)} cells from its axis (its bed is ${r.w} wide a side)`; } } }
  pts += n; cut += c; if (cx) named = c;
  if (c) miss(`seed ${seed}: ${c} of ${n} points of footpaths in the bed of a road on the land are not the road's: ${first}`); else if (V) console.log(`  seed ${seed} round ${cx},${cz}: ${n} points of footpaths in the bed of a road, all the road's`);
  forget(K);
}
console.log(`  ${pts} points of footpaths in the bed of a road on the land, ${cut} of them not at the road's height (${named} at the named place)`);
if (ON && !pts) fail('no footpath in the bed of a road in the worlds of the list: the rule is not tried');
console.log(bad ? `\n${bad} FAILED` : '\n✓ footbed'); process.exit(bad ? 1 : 0);

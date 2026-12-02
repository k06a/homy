// Street lamps never stand on a carriageway: node tools/lamps.test.mjs   (SEEDS=n: worlds, default 16; no browser)
// 1. the lamps of the home street (32_land.js, every 64 cells on the far sidewalk): read from the voxels of the generated world, each must be
//    out of the mouth of the link road to the nearest town (Terr.mkLink) and off every road of the world (Roads: T.rd after T.at);
// 2. the lamps of the settlements around (Settle.plan → P.lamps): off the carriageway of the plan (ROAD, LINE, the KEEP corridors of the
//    roads of the world) and off the roads of the world themselves (a town paints its sidewalks before those corridors are kept).
// A lamp in the middle of a T-junction (Anton, build 348) was a home street lamp right where the link road met the street.
import { game, land, seeds, vox } from './gen/lib.mjs';
const W = await game(), SM = W.SM, LG = W.LG, CAR = new Set([SM.ROAD, SM.LINE, SM.KEEP]);
const N = +process.env.SEEDS || 16, SITES = [['town'], ['town', 'river'], ['forest'], ['sea'], ['town', 'lake'], ['mount']], BIOMES = ['desert', 'meadow', 'snow', 'tropic', 'autumn'];
let worlds = 0, home = 0, towns = 0, lamps = 0, bad = 0;
const fail = m => { bad++; if (bad <= 30) console.log('✗ ' + m); };
const road = (T, x, z) => { T.at(x + .5, z + .5); return T.rd && T.rd !== 5 ? T.rd : 0; };
for (const [i, seed] of seeds(N, 41).entries()) {
  const spec = { seed, site: SITES[i % SITES.length], biome: BIOMES[i % BIOMES.length] }, id = JSON.stringify(spec);
  let w; try { w = land(W, spec); } catch (e) { fail(`${id}: the world threw ${e.message}`); continue; }
  const L = w.L, T = L.T; worlds++;
  // 1. the home street: a lamp is a solid post from LG up at z = side0 + 3 on x ≡ 32 (mod 64)
  const z = W.ROAD.side0 + 3, k = T.link;   // the far sidewalk of this world (ROAD.use: wider since gw 32)
  for (let x = -1024 + 32; x <= 1024; x += 64) {
    if (!vox(L, x, LG + 12, z) || !vox(L, x, LG + 20, z) || vox(L, x, LG + 12, z + 1)) continue;   // a thin post 12 to 20 cells up
    home++;
    if (k && Math.abs(x - k.x) <= k.w + 2) fail(`${id}: a home street lamp at x ${x} stands in the mouth of the road to ${k.s.name || 'the town'} (x ${Math.round(k.x)} ± ${k.w})`);
    const rd = road(T, x, z); if (rd) fail(`${id}: a home street lamp at x ${x} stands on a road of the world (class ${rd})`);
  }
  // 2. the lamps of the nearest settlements
  const S = W.Settle.over(T, -4000, -4000, 4000, 4000, []).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, 3);
  for (const s of S) {
    let P; try { P = W.Settle.plan(L, s); } catch (e) { fail(`${id}: the plan of ${s.style} at ${s.x},${s.z} threw ${e.message}`); continue; } towns++;
    for (const l of P.lamps || []) {
      lamps++; const i = l[0] - P.ox, j = l[1] - P.oz, v = i >= 0 && j >= 0 && i < P.S && j < P.S ? P.m[j * P.S + i] : 0;
      if (CAR.has(v)) fail(`${id}: a lamp of ${s.style} ${['village', 'town', 'city'][s.kind]} at ${l} stands on the carriageway of the plan (${v})`);
      const rd = road(T, l[0], l[1]); if (rd) fail(`${id}: a lamp of ${s.style} ${['village', 'town', 'city'][s.kind]} at ${l} stands on a road of the world (class ${rd})`);
    }
  }
}
console.log(`${worlds} worlds: ${home} home street lamps, ${lamps} lamps in ${towns} settlements, ${bad} on a carriageway`);
if (bad || !home) { if (!home) console.log('✗ no home street lamp found: has the lamp of 32_land.js changed? update this test'); process.exitCode = 1; }

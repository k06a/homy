// The voxels of the endless world (32_land.js with everything it draws: terrain, landforms, water, roads, bridges, towns, trees, animal
// homes, props) in three places of every world: around the home, in the middle of the nearest settlement and somewhere in the wild.
//  · no piece of blocks hangs in the air (26 neighbours count as support, a piece resting on water floats on purpose: lilies, boats;
//    a few loose leaves of a crown are let through and counted);
//  · no water stands on air;
//  · the player stands at the spawn point, in the open;
//  · (gw 86) no crown or tree hangs in the air by the two points of the roads within 500 m that dig deepest.
// The worlds walk through the places, natures, relief and roads the start screen offers, in turn.
import { land, seeds, many, dense, floating } from './lib.mjs';
import { FOLIAGE_MAX } from './house.mjs';
export async function run(R, W) {
  const SITES = ['town', 'river', 'lake', 'sea', 'cliff', 'forest', 'island', 'mount'], BIOMES = Object.keys(W.BIO || {}).filter(b => b !== 'any');
  const foliage = new Set([W.MAT.leaves, W.MAT.petal, W.MAT.biolum].filter(v => v != null));
  let regions = 0, leaves = 0, wet = 0, roadBoxes = 0, built = 0, twigs = 0;
  const TWIGS_MAX = 120;   // cells: more is a crown or a tree, not twigs
  const BUILT = new Set([W.MAT.metal, W.MAT.concrete, W.MAT.stone, W.MAT.brick, W.MAT.glass, W.MAT.tile, W.MAT.roof].filter(v => v != null));
  for (const [i, seed] of seeds(many(4), 5).entries()) {
    const spec = { seed, site: [SITES[i % 8], SITES[(i * 3 + 5) % 8]].filter((v, k, a) => a.indexOf(v) === k), biome: BIOMES.length ? BIOMES[i % BIOMES.length] : 'any', relief: i % 2 ? ['canyon', 'cave', 'volcano', 'rift', 'sink'] : [], way: ['any', 'track', 'road', 'highway'][i % 4] };
    let w; try { w = land(W, spec); } catch (e) { R.fail(`${JSON.stringify(spec)}: the world threw ${e.stack.split('\n').slice(0, 3).join(' ')}`); continue; }
    const L = w.L, T = L.T, id = JSON.stringify(spec), solid = b => b && L.transp[b] !== 2, water = b => b && L.transp[b] === 2;
    const town = W.Settle.over(T, -3000, -3000, 3000, 3000, []).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
    const d = n => (seed >>> n & 1023) - 512, places = [['home', -1, -1, 6]];
    if (town) places.push([`the ${['village', 'town', 'city'][town.kind]} at ${Math.round(town.x)},${Math.round(town.z)}`, Math.floor(town.x / 16) - 2, Math.floor(town.z / 16) - 2, 4]);
    places.push([`the wild at ${2600 + d(3)},${-1900 + d(13)}`, Math.floor((2600 + d(3)) / 16), Math.floor((-1900 + d(13)) / 16), 4]);
    for (const [where, cx, cz, n] of places) {
      regions++; let D; try { D = dense(L, cx, cz, n); } catch (e) { R.fail(`${id} ${where}: the land threw ${e.stack.split('\n').slice(0, 3).join(' ')}`); continue; }
      const { a, NX, NZ } = D, at = (x, y, z) => a[(y * NZ + z) * NX + x];
      for (const c of floating(D, solid, water)) {
        if (c.wet) { wet++; continue; }   // resting on water: some cell of the piece has water right under it
        const leafy = [...c.ids.keys()].every(b => foliage.has(L.pm[b]));
        if (leafy && c.cnt <= FOLIAGE_MAX) { leaves++; continue; }
        R.fail(`${id} ${where}: ${c.cnt} blocks hang in the air at ${c.at} (${[...c.ids.keys()].slice(0, 6).map(b => L.pal[b].join('')).join(' ')})`);
      }
      let hang = 0, ex = null;
      for (let y = 1; y < D.H; y++) for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) if (water(at(x, y, z)) && !at(x, y - 1, z)) { hang++; ex = ex || [x + D.X0, y, z + D.Z0]; }
      R.ok(!hang, () => `${id} ${where}: ${hang} cells of water stand on air (one at ${ex})`);
    }
    // gw 86 (31_terrain.js TRUNK_GW): nothing hangs by the two points of the roads within 500 m that dig deepest (cuttings, embankments,
    // bridges: where the land is steepest, caves open and the clearance of a road cuts what is wild). A tree that lost its trunk to a cave
    // mouth or to the hollow of an animal's home left its crown in the air (Anton's mountain screenshot)
    if (T.gw >= 86) {
      const RR = 2500, pts = [];
      for (const r of W.Roads.list(T, -RR, -RR, RR, RR, 1)) for (let j = 0; j < r.n; j += 2) { const x = r.px[j], z = r.pz[j], q0 = T.q; T.q = 0; const dg = Math.abs(T.nat(x, z) - r.hy[j]) + (r.br && r.br[j] ? 20 : 0); T.q = q0; if (dg > 10) pts.push({ x, z, dg }); }
      pts.sort((a, b) => b.dg - a.dg); const bx = [];
      for (const p of pts) { if (bx.length >= 2) break; if (!bx.some(b => Math.hypot(b.x - p.x, b.z - p.z) < 128)) bx.push(p); }
      for (const p of bx) {
        regions++; roadBoxes++; let D; try { D = dense(L, Math.floor(p.x / 16) - 4, Math.floor(p.z / 16) - 4, 8); } catch (e) { R.fail(`${id} by the road at ${p.x | 0},${p.z | 0}: the land threw ${e.stack.split('\n').slice(0, 3).join(' ')}`); continue; }
        for (const c of floating(D, solid, water)) {
          if (c.wet || c.cnt <= FOLIAGE_MAX) continue;
          const what = `${c.cnt} blocks hang in the air at ${c.at} by the road that digs ${p.dg | 0} cells at ${p.x | 0},${p.z | 0} (${[...c.ids.keys()].slice(0, 6).map(b => L.pal[b].join('')).join(' ')})`;
          // a piece of a structure (steel, concrete, stone: the members of a bridge) is the business of its own generator: logged, not failed;
          // a few twigs of a crown that leans over the road, cut off by its clearance (KEEP cells over the road), are counted
          if ([...c.ids.keys()].every(b => BUILT.has(L.pm[b]))) { built++; R.log(`${id}: ${what}`); } else if (c.cnt <= TWIGS_MAX) twigs++; else R.fail(`${id}: ${what}`);
        }
      }
    }
    // the spawn point
    const sp = L.meta.spawn, x = Math.floor(sp.x), y = Math.floor(sp.y), z = Math.floor(sp.z); let free = true;
    for (let k = 0; k < 9; k++) { const b = L.col(x >> 4, z >> 4).ch[(y + k) >> 4], v = typeof b === 'number' ? b : b[(((y + k) & 15) << 8) | ((z & 15) << 4) | (x & 15)]; if (solid(v)) free = false; }
    R.ok(free, `${id}: the player is put inside blocks at the spawn point ${[x, y, z]}`);
    // the far levels stand where the exact voxels stand: the top of a far cube (from the ray field of the tile, its low 9 bits) against
    // the top of the real column at the same spot. Until build 424 every far level stood a cell high: where it met the exact voxels a
    // step crossed the road, its riser lit by the head lights at night. Trees, houses and props raise single samples, so the middle counts
    for (const k of [0, 1]) {
      const st = 2 << k, size = 64 * st / 2, tx = Math.floor((2600 + d(3)) / size), tz = Math.floor((-1900 + d(13)) / size), fd = L.lodData(tx, tz, size, st, Math.max(1, st >> 1), 5), n = size / st, f = new Uint32Array(fd.buf), dif = [];
      for (let q = 0; q < n * n; q += 7) {
        const X = tx * size + (q % n) * st + st / 2, Z = tz * size + Math.floor(q / n) * st + st / 2, c = L.col(X >> 4, Z >> 4).ch; let Y = 383;
        for (; Y > 0; Y--) { const b = c[Y >> 4], v = typeof b === 'number' ? b : b[((Y & 15) << 8) | ((Z & 15) << 4) | (X & 15)]; if (v) break; }
        dif.push((f[q] & 511) - (Y + 1));
      }
      dif.sort((a, b) => a - b); const mid = dif[dif.length >> 1], hi = dif.filter(v => v > 0).length / dif.length;
      R.ok((k ? mid <= 0 && mid >= -1 : mid === 0) && hi < .25, () => `${id}: the ${st * 20} cm far level stands ${mid} cells off the exact voxels in the middle (${(hi * 100).toFixed(0)}% of samples higher), tile ${tx},${tz}`);   // the 0.8 m level is in steps of two cells, rounded down: never over the exact voxels where the two overlap at its ring
    }
  }
  R.log(`${regions} places (${roadBoxes} by the roads that dig deepest: ${built} pieces of structures and ${twigs} cut twigs hang there), ${leaves} stray leaves, ${wet} pieces floating on water`);
}

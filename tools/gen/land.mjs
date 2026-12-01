// The voxels of the endless world (32_land.js with everything it draws: terrain, landforms, water, roads, bridges, towns, trees, animal
// homes, props) in three places of every world: around the home, in the middle of the nearest settlement and somewhere in the wild.
//  · no piece of blocks hangs in the air (26 neighbours count as support, a piece resting on water floats on purpose: lilies, boats;
//    a few loose leaves of a crown are let through and counted);
//  · no water stands on air;
//  · the player stands at the spawn point, in the open.
// The worlds walk through the places, natures, relief and roads the start screen offers, in turn.
import { land, seeds, many, dense, floating } from './lib.mjs';
import { FOLIAGE_MAX } from './house.mjs';
export async function run(R, W) {
  const SITES = ['town', 'river', 'lake', 'sea', 'cliff', 'forest', 'island', 'mount'], BIOMES = Object.keys(W.BIO || {}).filter(b => b !== 'any');
  const foliage = new Set([W.MAT.leaves, W.MAT.petal, W.MAT.biolum].filter(v => v != null));
  let regions = 0, leaves = 0, wet = 0;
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
      for (const c of floating(D, solid)) {
        // resting on water: some cell of the piece has water right under it
        let afloat = false; const [x0, y0, z0] = c.at;
        for (let y = Math.max(1, y0 - 2); y < y0 + 40 && !afloat; y++) for (let z = 0; z < NZ && !afloat; z++) for (let x = 0; x < NX; x++) { const b = at(x, y, z); if (c.ids.has(b) && water(at(x, y - 1, z)) && Math.abs(x + D.X0 - x0) < 40 && Math.abs(z + D.Z0 - z0) < 40) { afloat = true; break; } }
        if (afloat) { wet++; continue; }
        const leafy = [...c.ids.keys()].every(b => foliage.has(L.pm[b]));
        if (leafy && c.cnt <= FOLIAGE_MAX) { leaves++; continue; }
        R.fail(`${id} ${where}: ${c.cnt} blocks hang in the air at ${c.at} (${[...c.ids.keys()].slice(0, 6).map(b => L.pal[b].join('')).join(' ')})`);
      }
      let hang = 0, ex = null;
      for (let y = 1; y < D.H; y++) for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) if (water(at(x, y, z)) && !at(x, y - 1, z)) { hang++; ex = ex || [x + D.X0, y, z + D.Z0]; }
      R.ok(!hang, () => `${id} ${where}: ${hang} cells of water stand on air (one at ${ex})`);
    }
    // the spawn point
    const sp = L.meta.spawn, x = Math.floor(sp.x), y = Math.floor(sp.y), z = Math.floor(sp.z); let free = true;
    for (let k = 0; k < 9; k++) { const b = L.col(x >> 4, z >> 4).ch[(y + k) >> 4], v = typeof b === 'number' ? b : b[(((y + k) & 15) << 8) | ((z & 15) << 4) | (x & 15)]; if (solid(v)) free = false; }
    R.ok(free, `${id}: the player is put inside blocks at the spawn point ${[x, y, z]}`);
  }
  R.log(`${regions} places, ${leaves} stray leaves, ${wet} pieces floating on water`);
}

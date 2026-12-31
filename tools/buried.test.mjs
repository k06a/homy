// Nothing is copied for a chunk that shows no face (Land.buried, src/game/32_land.js):  node tools/buried.test.mjs   (plain node, no build)
//  1. a chunk called buried has no face, by the mesher itself: no face of the land is ever lost by the short cut;
//  2. the short cut finds them: of the chunks of real land that come out of the mesher empty, all but a few are never sent to it;
//  3. one open cell next to any of the six sides, or inside, and the chunk is meshed again; glass, water, a plant or a cut block count as open.
import { game } from './gen/load.mjs';
import { land } from './gen/lib.mjs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('✗ ' + m); } };
const W = await game(), { LNCY } = W; let n = 0, lost = 0, empty = 0, found = 0;
for (const [seed, biome] of [[323441721, 'meadow'], [7, 'swamp'], [11, 'mushroom']]) {
  const { L } = land(W, { seed, site: [], biome, trees: 1 }), B = L.buried; let some = null;
  for (const [cx, cz] of [[14, 3], [40, -22], [-60, 35], [90, 90]]) {
    const col = L.col(cx, cz), Q = col.ch || col.z;
    for (let cy = 0; cy < LNCY; cy++) {
      if (Q[cy] === 0) continue; const b = B.call(L, col, cy); L.buried = () => false; col.mesh = null; L.meshChunk(col, cy); delete L.buried;
      const m = col.mesh[cy], none = !m || !(m.no + m.nt); n++; if (none) { empty++; if (b) found++; } else if (b) lost++; if (b && cy > 0 && cy < 4) some = [col, cy];
    }
  }
  ok(some, `${biome}: no buried chunk near the bottom`); if (!some) continue;
  const [col, cy] = some, x = col.cx * 16, y = cy * 16, z = col.cz * 16, glass = L.transp.findIndex((t, i) => i && t && i < L.pal.length);
  for (const [dx, dy, dz] of [[-1, 7, 7], [16, 7, 7], [7, -1, 7], [7, 16, 7], [7, 7, -1], [7, 7, 16], [0, 0, 0], [15, 15, 15], [8, 3, 9]]) for (const id of [0, glass]) {
    const old = L.get(x + dx, y + dy, z + dz); L.set(x + dx, y + dy, z + dz, id); ok(!L.buried(col, cy), `${biome}: a chunk with ${id ? 'glass' : 'air'} at ${dx}, ${dy}, ${dz} is still taken for buried`); L.set(x + dx, y + dy, z + dz, old);
  }
  ok(L.buried(col, cy), `${biome}: closed again and still open`);
  L.set(x - 1, y - 1, z - 1, 0); ok(L.buried(col, cy), `${biome}: a cell that only touches a corner opens nothing`);
}
console.log(`  ${n} chunks, ${empty} without a face, ${found} of them never sent to the mesher`);
ok(!lost, `${lost} chunks with faces were called buried`); ok(empty > 30 && found > empty * .85, `of ${empty} chunks without a face ${found} were found`);
console.log(fails ? `buried.test: ${fails} failed` : 'buried.test ok'); process.exit(fails ? 1 : 0);

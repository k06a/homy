// Bridges in far-LOD tiles stay open spans on piers (never opaque dam walls to the riverbed) & wooden bridges keep wood materials: node tools/test.mjs bridge_lod
import assert from 'node:assert/strict';
import { game, land } from './gen/lib.mjs';

const W = await game();

// 1. Home-street river/island bridge (T.brg): must be a floating 3-cell deck on piers with water underneath, never a solid B.walk wall
{
  let L = null, T = null, bx = null;
  for (const seed of [3, 7, 123, 4242, 777777]) {
    const w = land(W, { seed, site: ['river'], biome: 'meadow' });
    L = w.L; T = L.T;
    for (let x = -600; x <= 800; x += 4) {
      if (T.brg(x) && T.at(x, W.ROAD.c) < T.wl - 3) { bx = x; break; }
    }
    if (bx !== null) break;
  }
  assert.ok(bx !== null, 'found island bridge span over open water');
  for (const k of [0, 1, 2]) {
    const step = 2 << k, size = 32 * step;
    const tx = Math.floor(bx / size), tz = Math.floor(W.ROAD.c / size);
    const d = L.lodData(tx, tz, size, step, Math.max(1, step >> 1), 0);
    assert.ok(d.nt > 0, `level ${k} (${step * 20}cm): water surface quads (nt=${d.nt}) remain intact under home bridge`);
    // Count tall vertical wall quads under LG - 3 along z = ROAD.side0..side1: only narrow piers allowed, no continuous wall
    const u8 = new Uint8Array(d.buf.buffer || d.buf), i16 = new Int16Array(u8.buffer, u8.byteOffset, u8.byteLength >> 1);
    let wallArea = 0;
    for (let q = 0; q < d.nq; q++) {
      const x = i16[q * 8], y = i16[q * 8 + 1], z = i16[q * 8 + 2], qw = i16[q * 8 + 3];
      const qh = u8[q * 16 + 8] | (u8[q * 16 + 9] << 8), dir = u8[q * 16 + 13], mat = u8[q * 16 + 14];
      const wy = y;
      if ((dir === 4 || dir === 5) && wy < T.wl - 1 && wy + qh >= W.LG - 3) {
        const wx = tx * size + x, wz = tz * size + z;
        if (Math.abs(wx - bx) <= 24 && wz >= W.ROAD.side0 - step * 2 && wz <= W.ROAD.side1 + step * 2) {
          wallArea += qw * qh;
          assert.notEqual(mat, W.MAT.tile, `level ${k}: no MAT.tile sidewalk dam wall under bridge`);
        }
      }
    }
    const spanFullWall = size * 16;
    assert.ok(wallArea < spanFullWall * 0.25, `level ${k}: >75% open under home bridge (pier area ${wallArea} vs solid wall ${spanFullWall})`);
  }
  console.log('ok 1 Home-street bridge stays open over water across LOD levels 0..2 (zero MAT.tile dam wall)');
}

// 2. Wooden Span bridge (cls 1 dirt track / cls 5 footbridge): keeps MAT.wood in far-LOD tiles and stays open over water
{
  let found = null;
  for (const seed of [123, 4242, 777777, 20261201]) {
    const w = land(W, { seed, site: ['river', 'town'], biome: 'meadow', way: 'track' });
    const L = w.L, T = L.T;
    const spans = W.Span.find(T, 0, 0, 2400).filter(s => (s.r.cls === 1 || s.r.cls === 5) && T.at(s.x, s.z) < T.wl - 2 && T.wl > 0 && T.b !== 1);
    if (spans.length) { found = { L, T, sp: spans[0] }; break; }
  }
  assert.ok(found, 'found wooden track/footpath Span bridge over water');
  const { L, sp } = found;
  for (const k of [0, 1]) {
    const step = 2 << k, size = 32 * step;
    const tx = Math.floor(sp.x / size), tz = Math.floor(sp.z / size);
    const d = L.lodData(tx, tz, size, step, Math.max(1, step >> 1), 0);
    const u8 = new Uint8Array(d.buf.buffer || d.buf), i16 = new Int16Array(u8.buffer, u8.byteOffset, u8.byteLength >> 1);
    let woodDeckQuads = 0, concDeckQuads = 0;
    for (let q = 0; q < d.nq; q++) {
      const y = i16[q * 8 + 1], dir = u8[q * 16 + 13], mat = u8[q * 16 + 14];
      if (dir === 2 && Math.abs(y - (Math.round(sp.y) - 1)) <= 2) {
        if (mat === W.MAT.wood) woodDeckQuads++;
        if (mat === W.MAT.concrete || mat === W.MAT.tile) concDeckQuads++;
      }
    }
    assert.ok(woodDeckQuads > 0, `level ${k}: wooden Span bridge renders with MAT.wood deck quads (${woodDeckQuads})`);
    assert.equal(concDeckQuads, 0, `level ${k}: wooden Span bridge has 0 concrete/tile deck quads`);
    assert.ok(d.nt > 0, `level ${k}: water remains intact underneath wooden Span bridge`);
  }
  console.log('ok 2 Wooden Span bridge keeps MAT.wood and open water underneath in far-LOD tiles');
}
console.log('✅ bridge_lod.test ok');

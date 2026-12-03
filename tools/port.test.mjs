// Sea ports and the lanes between them (src/game/38_port.js), without a browser: node tools/port.test.mjs [seeds]
// For a few worlds: every port has a pier over water with room for its ships, the basin is deep enough, the lanes run over open water,
// lines are mutual, and everything follows from the seed (a second copy of the game gives the same ports).
//   node tools/port.test.mjs map out.png seed   — a map of the sea, the ports, their piers and lanes around the home
import assert from 'node:assert';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { game } from './gen/load.mjs';

const W = await game(), GW = W.GENV.gw, R = 6;
const world = (X, seed) => new X.Terr(seed, 120, 124, { site: ['town'], gw: GW });
const ports = (X, T) => { const hx = Math.floor(T.lx / 2 / X.ST_G), hz = Math.floor(T.lz / 2 / X.ST_G); return X.Port.around(T, hx, hz, R); };
const [cmd, out, sd] = process.argv.slice(2);
if (cmd === 'map') {
  const T = world(W, +sd || 1), P = ports(W, T), S = 1000, K = 16, c = (R + 1) * W.ST_G, img = Buffer.alloc(S * S * 3), hx = T.lx / 2, hz = T.lz / 2;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = hx - c + i * 2 * c / S, z = hz - c + j * 2 * c / S, e = T.seaE(x, z), o = (j * S + i) * 3; if (e < 0) { img[o] = 40; img[o + 1] = 90; img[o + 2] = 160; } else { img[o] = 120; img[o + 1] = 160; img[o + 2] = 90; } }
  const dot = (x, z, r, col) => { const i0 = Math.round((x - hx + c) * S / (2 * c)), j0 = Math.round((z - hz + c) * S / (2 * c)); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = i0 + i, Y = j0 + j; if (X >= 0 && Y >= 0 && X < S && Y < S) { const o = (Y * S + X) * 3; img[o] = col[0]; img[o + 1] = col[1]; img[o + 2] = col[2]; } } };
  const seg = (ax, az, bx, bz, col) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 20); for (let i = 0; i <= n; i++) dot(ax + (bx - ax) * i / n, az + (bz - az) * i / n, 1, col); };
  for (let gx = -R; gx <= R; gx++) for (let gz = -R; gz <= R; gz++) { const s = W.Settle.cell(T, Math.floor(hx / W.ST_G) + gx, Math.floor(hz / W.ST_G) + gz).s; if (s) dot(s.x, s.z, 3 + s.kind * 2, s.sea || s.geo === 'coast' ? [250, 220, 60] : [200, 200, 200]); }
  for (const p of P) {
    const [ex, ez] = W.Port.xz(p, 0, p.PL); seg(p.x, p.z, ex, ez, [255, 255, 255]);
    const L = W.Port.line(T, p); if (L && L.A === p) for (let i = 0; i + 3 < L.V.length; i += 2) seg(L.V[i], L.V[i + 1], L.V[i + 2], L.V[i + 3], [255, 80, 60]);
    const V = W.Port.loop(T, p); if (V) for (let i = 0; i + 3 < V.length; i += 2) seg(V[i], V[i + 1], V[i + 2], V[i + 3], [255, 170, 40]);
  }
  dot(hx, hz, 6, [255, 0, 255]);
  const crc = b => { let x = ~0; for (const v of b) { x ^= v; for (let k = 0; k < 8; k++) x = x >>> 1 ^ (0xedb88320 & -(x & 1)); } return ~x >>> 0; }, ch = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), cc = Buffer.alloc(4); cc.writeUInt32BE(crc(td)); return Buffer.concat([l, td, cc]); };
  const raw = Buffer.alloc((S * 3 + 1) * S); for (let y = 0; y < S; y++) img.copy(raw, y * (S * 3 + 1) + 1, y * S * 3, (y + 1) * S * 3); const hd = Buffer.alloc(13); hd.writeUInt32BE(S, 0); hd.writeUInt32BE(S, 4); hd[8] = 8; hd[9] = 2;
  fs.writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', hd), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))]));
  console.log(P.length, 'ports →', out);
} else {
  // (the default worlds have ports, lines and home voyages both before and since the sizes by rank, SIZE_GW: 2 and 7 have no line between two ports since)
  const SEEDS = (cmd ? cmd.split(',') : ['7', '8', '9']).map(Number); let nP = 0, nL = 0, nH = 0;
  const W2 = await game();
  for (const seed of SEEDS) {
    const T = world(W, seed), t0 = performance.now(), P = ports(W, T), ms = performance.now() - t0;
    for (const p of P) {
      // the pier stands in the water beyond its root, and the basin is deep enough at both berths
      for (const v of [130, p.PL / 2, p.PL - 40]) for (const u of [0, 70, -70]) { const [x, z] = W.Port.xz(p, u, v), h = T.at(x, z); assert(h < W.WL0 - 6, `seed ${seed} ${p.name}: no water at the pier (${u}, ${Math.round(v)}): ${h.toFixed(1)}`); }
      { const [x, z] = W.Port.xz(p, 90, p.PL - 200), h = T.at(x, z); assert(h <= W.WL0 - 30, `seed ${seed} ${p.name}: the basin is ${(W.WL0 - h).toFixed(0)} cells deep`); }
      const L = W.Port.line(T, p), V = W.Port.loop(T, p); if (L && L.A === p) { nL++; assert(W.Port.line(T, L.B) === L, 'a line is mutual'); } if (V) nH++;
    }
    // the same ports in a second copy of the game
    const P2 = ports(W2, world(W2, seed)); assert.deepEqual(P2.map(p => [p.x, p.z, p.PL, p.home.id]), P.map(p => [p.x, p.z, p.PL, p.home.id]), 'ports follow from the seed');
    nP += P.length; console.log(`seed ${seed}: ${P.length} ports (${P.map(p => p.name + ' ' + ['village', 'town', 'city'][p.kind] + (W.Port.line(T, p) ? ' ↔' : '')).join(', ')}) in ${Math.round(ms)} ms`);
  }
  assert(nP > 0 && nL > 0 && nH > 0, 'some ports, lines and home voyages');
  console.log(`✓ ${nP} ports, ${nL} lines, ${nH} home voyages over open water`);
}

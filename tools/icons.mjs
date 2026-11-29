// The game's pixel icon (a 16×16 house) → PNGs of different sizes without third-party libraries.
//   node tools/icons.mjs   → assets/icon-32.png (embedded into the bundle), apple-touch-icon.png, icon-512.png
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ART = [
  'bbbbbbbbbbbbbbbb',
  'bbbbbbbbbbbbyybb',
  'bbbbbbbrbbbbyybb',
  'bbbbbbrrrbccbbbb',
  'bbbbbrrrrrccbbbb',
  'bbbbrrrrrrrcbbbb',
  'bbbrrrrrrrrrbbbb',
  'bbrrrrrrrrrrrbbb',
  'bRRRRRRRRRRRRRbb',
  'bbwwwwwwwwwwwbbb',
  'bbwggwwwwwggwbbb',
  'bbwggwddwwggwbbb',
  'bbwwwwddwwwwwbbb',
  'bbWWWWddWWWWWbbb',
  'GGGGGGGGGGGGGGGG',
  'HHHHHHHHHHHHHHHH',
];
const PAL = { b: '#8fd3e8', y: '#fee761', r: '#c8503f', R: '#8a2f2a', c: '#6b4a2e', w: '#f4efe2', W: '#d9d2c4', g: '#3fb6e0', d: '#8a5a36', G: '#63c74d', H: '#3e8948' };
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function png(size) {
  const k = size / 16, raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) { const c = rgb(PAL[ART[Math.floor(y / k)][Math.floor(x / k)]]); raw.set(c, y * (size * 3 + 1) + 1 + x * 3); }
  }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
fs.mkdirSync(path.join(ROOT, 'assets'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'assets/icon-32.png'), png(32));
fs.writeFileSync(path.join(ROOT, 'apple-touch-icon.png'), png(192));
fs.writeFileSync(path.join(ROOT, 'icon-512.png'), png(512));
console.log('icons: assets/icon-32.png, apple-touch-icon.png (192), icon-512.png');

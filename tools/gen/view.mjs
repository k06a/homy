// Pictures for a failed check of tools/gen.test.mjs: an oblique view of voxels, written as PPM (and PNG when ImageMagick is there).
//   node tools/gen/view.mjs house '<spec json>' out.ppm [x0 z0 x1 z1]         — a lot as the house part builds it
//   node tools/gen/view.mjs land '<spec json>' out.ppm cx0 cz0 n              — n×n land columns from column (cx0, cz0)
// A spec is the one a failure prints, e.g. '{"seed":5,"type":"riad"}'. MARK=x,y,z paints a red cross at a cell.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { game, house, land, dense } from './lib.mjs';
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// get(x, y, z) → block id, pal: [[mat, '#rrggbb']]; the box x0..x1, z0..z1, y0..y1; S pixels per cell
export function draw(file, get, pal, x0, z0, x1, z1, y0, y1, S = 4, mark = null) {
  const NX = x1 - x0, NZ = z1 - z0, HY = y1 - y0, D = S >> 1, IW = NX * S + NZ * D + 8, IH = HY * S + NZ * D + 8, img = Buffer.alloc(IW * IH * 3, 0);
  for (let i = 0; i < IW * IH; i++) { img[i * 3] = 168; img[i * 3 + 1] = 206; img[i * 3 + 2] = 236; }
  const cols = pal.map(p => p ? rgb(p[1]) : [0, 0, 0]);
  const px = (x, y, c, f) => { if (x >= 0 && y >= 0 && x < IW && y < IH) { const o = (y * IW + x) * 3; img[o] = Math.min(255, c[0] * f); img[o + 1] = Math.min(255, c[1] * f); img[o + 2] = Math.min(255, c[2] * f); } };
  for (let k = NZ - 1; k >= 0; k--) for (let i = 0; i < NX; i++) for (let y = 0; y < HY; y++) {
    const id = get(x0 + i, y0 + y, z0 + k); if (!id) continue;
    const up = y + 1 < HY && get(x0 + i, y0 + y + 1, z0 + k), so = k > 0 && get(x0 + i, y0 + y, z0 + k - 1), ea = i + 1 < NX && get(x0 + i + 1, y0 + y, z0 + k);
    if (up && so && ea) continue;
    const m = mark && Math.abs(mark[0] - x0 - i) + Math.abs(mark[1] - y0 - y) + Math.abs(mark[2] - z0 - k) <= 1, c = m ? [255, 0, 0] : cols[id] || [255, 0, 255];
    const XX = i * S + k * D + 2, YY = IH - 4 - y * S - k * D;
    if (!so) for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) px(XX + a, YY - 1 - b, c, .8);
    if (!up) for (let b = 1; b <= D; b++) for (let a = 0; a < S; a++) px(XX + a + b, YY - S - b, c, 1.05);
    if (!ea) for (let a = 1; a <= D; a++) for (let b = 0; b < S; b++) px(XX + S - 1 + a, YY - 1 - b - a, c, .6);
  }
  fs.writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${IW} ${IH} 255\n`), img]));
  try { execFileSync('convert', [file, file.replace(/\.ppm$/, '.png')]); } catch (e) {}
}
if (process.argv[1] && process.argv[1].endsWith('view.mjs')) {
  const [what, js, out, ...a] = process.argv.slice(2), spec = JSON.parse(js), W = await game(), mark = process.env.MARK ? process.env.MARK.split(',').map(Number) : null;
  if (what === 'house') { const w = house(W, spec).lot, [x0, z0, x1, z1] = a.length ? a.map(Number) : [0, 0, w.sx, w.sz]; draw(out, (x, y, z) => w.get(x, y, z), w.pal, x0, z0, x1, z1, 0, w.sy, +(process.env.PX || 4), mark); }
  else { const L = land(W, spec).L, [cx0, cz0, n] = a.map(Number), D = dense(L, cx0, cz0, n); let lo = 1e9, hi = 0; for (let i = 0; i < D.a.length; i++) if (D.a[i] && L.transp[D.a[i]] !== 2) { const y = (i / (D.NX * D.NZ)) | 0; if (y > hi) hi = y; } lo = Math.max(0, (process.env.Y0 | 0) || 40);
    draw(out, (x, y, z) => D.a[(y * D.NZ + z - D.Z0) * D.NX + x - D.X0], L.pal, D.X0, D.Z0, D.X0 + D.NX, D.Z0 + D.NZ, lo, hi + 2, +(process.env.PX || 3), mark); }
}

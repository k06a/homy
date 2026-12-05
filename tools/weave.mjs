// Grown towns (src/game/34_weave.js) on real land, without a browser.
//   node tools/weave.mjs map <dir> [seed …]        — every town of the worlds round home: land, levelled ground, streets (PNG via PPM)
//   node tools/weave.mjs sheet <dir> <n> [seed0]    — a contact sheet of n towns from consecutive seeds, with their measures
// env GW (default: GENV.gw of the game), CORE / EXT / WALL force the traditions
import fs from 'node:fs';
import path from 'node:path';
import { load } from './roads.mjs';
import { stats, roundness } from './weave.lib.mjs';

export function towns(X, seed, gw, R = 4) {
  const T = new X.Terr(seed, 120, 124, { gw }), out = [];
  T.at(0, 0);
  for (let gz = -R; gz <= R; gz++) for (let gx = -R; gx <= R; gx++) { const s = X.Settle.cell(T, gx, gz).s; if (s && s.kind > 0) out.push(s); }
  return { T, out };
}
// a picture of a town: land (height shaded, water), the levelled ground lighter, the streets by class, the square
export function draw(X, T, s, V, W = 360) {
  const R = s.R + 60, sc = 2 * R / W, img = Buffer.alloc(W * W * 3);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = s.x - R + i * sc, z = s.z - R + j * sc, h = T.natC(x, z), o = (j * W + i) * 3, wl = X.getWL();
    let c = h < wl ? [63, 120, 190] : [90 + Math.min(80, (h - s.y) * 3), 140 + Math.min(60, (h - s.y) * 2), 80];
    if (h >= wl) { const hx = T.natC(x + 8, z) - h; c = c.map(v => Math.max(0, Math.min(255, v - hx * 6))); }
    if (X.Vill.d(V, x, z) <= 0) c = [214, 206, 186];
    img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2];
  }
  const dot = (x, z, r, c) => { const ci = (x - s.x + R) / sc, cj = (z - s.z + R) / sc, rr = Math.max(.6, r / sc); for (let b = Math.floor(cj - rr); b <= cj + rr; b++) for (let a = Math.floor(ci - rr); a <= ci + rr; a++) if (a >= 0 && b >= 0 && a < W && b < W && (a - ci) ** 2 + (b - cj) ** 2 <= rr * rr) { const o = (b * W + a) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; } };
  const col = q => q.ave ? [40, 40, 140] : q.art ? [150, 50, 40] : q.ring || q.sqr ? [120, 40, 120] : q.lv === 1 ? [70, 70, 75] : [115, 112, 108];
  for (const q of V.st) for (let k = 2; k < q.p.length; k += 2) { const n = Math.ceil(Math.hypot(q.p[k] - q.p[k - 2], q.p[k + 1] - q.p[k - 1]) / (sc * .7)); for (let t = 0; t <= n; t++) dot(q.p[k - 2] + (q.p[k] - q.p[k - 2]) * t / n, q.p[k - 1] + (q.p[k + 1] - q.p[k - 1]) * t / n, q.w * .45, col(q)); }
  const q = V.sq; for (let z = q.z - q.r - 40; z <= q.z + q.r + 40; z += sc * .7) for (let x = q.x - q.r - 40; x <= q.x + q.r + 40; x += sc * .7) if (q.t === 'disc' ? Math.hypot(x - q.x, z - q.z) <= q.r : X.Weave.inSq(q, x, z, 0)) dot(x, z, sc * .5, [232, 214, 160]);
  return { W, img };
}
export function measure(X, s, V) {
  const m = stats(V.st, { edge: (x, z) => X.Vill.d(V, x, z) > -40 || Math.hypot(x - s.x, z - s.z) > s.R - 60 });
  m.round = roundness((x, z) => X.Vill.d(V, x, z) <= 0, s.x, s.z, s.R);
  return m;
}
const ppm = (file, W, H, img) => fs.writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), img]));
const f2 = v => v.toFixed(2);
export const line = (s, V, m) => `${s.cu || s.style} k${s.kind} ${V.tr.core}+${V.tr.ext}${V.tr.wall ? '+wall' : ''}${V.site.shore ? ' shore' : ''}${V.site.hill > 1.6 ? ' hill' : ''} · φ ${f2(m.phi)} bent ${f2(m.bent)} T ${f2(m.T)} X ${f2(m.X)} dead ${f2(m.dead)} round ${f2(m.round)} n ${m.n}`;

import { GW } from './genv.mjs';
if (import.meta.url === `file://${process.argv[1]}`) {
  const X = load(), a = process.argv, mode = a[2], dir = a[3] || '/tmp/weave', gw = +(process.env.GW || GW);
  if (process.env.CORE || process.env.EXT || process.env.WALL) X.Weave.force = { core: process.env.CORE, ext: process.env.EXT, wall: process.env.WALL ? process.env.WALL === '1' : null };
  fs.mkdirSync(dir, { recursive: true });
  const seeds = mode === 'sheet' ? Array.from({ length: +(a[4] || 8) }, (_, i) => +(a[5] || 20261200) + i) : a.slice(4).map(Number);
  if (!seeds.length) seeds.push(20261139);
  for (const seed of seeds) {
    const { T, out } = towns(X, seed, gw, mode === 'sheet' ? 2 : 4);
    for (const s of out) {
      const t0 = performance.now(), V = X.Weave.make(T, s), ms = performance.now() - t0, m = measure(X, s, V), { W, img } = draw(X, T, s, V), f = path.join(dir, `wv-${seed}-${s.gx}_${s.gz}.ppm`);
      ppm(f, W, W, img); console.log(path.basename(f), line(s, V, m), `${ms.toFixed(0)} ms`);
    }
  }
}

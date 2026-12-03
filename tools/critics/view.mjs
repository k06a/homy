// A picture of a place a critic named: node tools/critics/view.mjs <seed> <x,z> <out.png> [span cells, default 600] [to x,z]
// The land as the generator answers (roads, decks, water, settlement plans) seen from above, the place marked with a red ring; with
// `to x,z` the way of a service car from the home to that point is drawn in cyan, as the reach critic drives it.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { game } from '../gen/load.mjs';
import { world } from './lib.mjs';
import { way } from './reach.mjs';
export function png(w, h, rgb) {
  const crc = b => { let x = ~0; for (const v of b) { x ^= v; for (let k = 0; k < 8; k++) x = x >>> 1 ^ (0xedb88320 & -(x & 1)); } return ~x >>> 0; }, ch = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), cc = Buffer.alloc(4); cc.writeUInt32BE(crc(td)); return Buffer.concat([l, td, cc]); };
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', hd), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))]);
}
export function draw(K, cx, cz, span, S, o = {}) {
  const { W, T, L } = K, SM = W.SM, img = Buffer.alloc(S * S * 3), sc = span / S, x0 = cx - span / 2, z0 = cz - span / 2;
  const col = { [SM.ROAD]: [70, 72, 78], [SM.LINE]: [240, 240, 235], [SM.WALK]: [190, 186, 176], [SM.PLAZA]: [214, 204, 180], [SM.PATH]: [150, 124, 92], [SM.PARK]: [70, 150, 70], [SM.BLD]: [170, 100, 80], [SM.YARD]: [120, 176, 96], [SM.LOT]: [100, 102, 110], [SM.WATER]: [63, 143, 208] };
  const towns = W.Settle.over(T, x0, z0, x0 + span, z0 + span, []).map(s => { try { return [s, W.Settle.plan(L, s)]; } catch (e) { return [s, null]; } });
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = Math.round(x0 + i * sc), z = Math.round(z0 + j * sc); let c = null; T.q = 0; T.dk = null;
    const h = T.at(x, z), wl = Math.max(T.pool || 0, W.getWL());
    if (T.dk && T.dk.some(e => e.d <= e.r.w)) c = T.dk.some(e => e.r.rail && e.d <= e.r.w) ? [120, 60, 30] : [40, 40, 44];
    else if (T.rd === 7 || T.rrl < 6) c = [120, 60, 30];
    else if (T.rd) c = T.rd === 5 ? [235, 215, 150] : T.rd === 1 ? [150, 120, 80] : [60, 60, 66];
    else if (T.lk) c = [60, 60, 66];
    if (!c) for (const [s, P] of towns) if (P && Math.hypot(x - s.x, z - s.z) < s.R + 60) { const u = Math.round(x - P.ox), v = Math.round(z - P.oz); if (u >= 0 && v >= 0 && u < P.S && v < P.S && col[P.m[v * P.S + u]]) c = col[P.m[v * P.S + u]]; }
    if (!c) { if (h < wl) c = [60, 130, 200]; else { const k = Math.min(1, Math.max(0, (h - 60) / 120)); c = [110 + k * 90, 165 - k * 20, 95 + k * 60]; } }
    const q = (j * S + i) * 3; img[q] = c[0]; img[q + 1] = c[1]; img[q + 2] = c[2];
  }
  const dot = (x, z, r, c) => { const u = Math.round((x - x0) / sc), v = Math.round((z - z0) / sc); for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (u + a < 0 || v + b < 0 || u + a >= S || v + b >= S) continue; const q = ((v + b) * S + u + a) * 3; img[q] = c[0]; img[q + 1] = c[1]; img[q + 2] = c[2]; } };
  if (o.line) for (let s = 0; s <= o.line.L; s += Math.max(1, sc)) { const p = K.G.Navi.at(o.line, s); dot(p.x, p.z, 0, [44, 232, 245]); }
  for (const m of o.marks || []) for (let a = 0; a < 6.3; a += .02) { const r = Math.max(8 * sc, 10); dot(m[0] + Math.cos(a) * r, m[1] + Math.sin(a) * r, 1, [255, 30, 30]); }
  return png(S, S, img);
}
if (process.argv[1] && process.argv[1].endsWith('view.mjs')) {
  const [seed, at, out, span = 600, to] = process.argv.slice(2), [x, z] = at.split(',').map(Number), K = world(await game(), +seed);
  let line = null; if (to) { const [tx, tz] = to.split(',').map(Number); line = way(K, [K.T.lx / 2, K.W.ROAD.c], [tx, tz]).l; }
  fs.writeFileSync(out, draw(K, x, z, +span, 900, { line, marks: [[x, z]] })); console.log(out);
}

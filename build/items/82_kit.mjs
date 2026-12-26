import { item } from '../dsl.mjs';

// ---------- a kit for families of items ----------
// The catalog grows through generators: one drawing function with parameters gives a whole family (sofas, tables, vases,
// rugs, lanterns, beasts), and an item is one short line. The files after this one use what it exports.

// I(id, name, English name, shelf, emoji, [w, h, d], slots, draw, more meta)
export const I = (id, name, en, cat, emoji, size, slots, fn, x) => item(id, Object.assign({ name, en, cat, emoji, size, slots }, x), fn);
// the recolourable parts every family shares: K.W('#a9794d') → ['Дерево', '#a9794d', 'wood']; (colour, another material, 0 = hidden from the editor)
const sl = (n, m0) => (c, m, h) => h === 0 ? [n, c, m || m0, 0] : [n, c, m || m0];
export const K = {
  W: sl('Дерево', 'wood'), N: sl('Ножки', 'wood'), F: sl('Ткань', 'fabric'), C: sl('Подушка', 'fabric'), U: sl('Узор', 'plain'), M: sl('Металл', 'metal'), S: sl('Камень', 'stone'),
  G: sl('Стекло', 'glass'), L: sl('Свет', 'glow'), Fl: sl('Пламя', 'flame'), Lf: sl('Листва', 'leaves'), Fw: sl('Цветы', 'petal'), P: sl('Горшок', 'plain'), B: sl('Основа', 'plain'),
  D: sl('Декор', 'plain'), A: sl('Акцент', 'plain'), R: sl('Крыша', 'roof'), Wa: sl('Вода', 'water'), Go: sl('Золото', 'metal'), Cl: sl('Глина', 'plain'), E: sl('Земля', 'dirt'),
  T: sl('Ствол', 'wood'), Sc: sl('Экран', 'screen'), Le: sl('Кожа', 'leather'), Pa: sl('Бумага', 'plain'), Ro: sl('Верёвки', 'fabric'), Bm: sl('Бамбук', 'wood'), St: sl('Солома', 'fabric'),
  Co: sl('Корпус', 'plain'), Wh: sl('Колёса', 'plain'), Wl: sl('Стены', 'plain'), Fu: sl('Шерсть', 'fabric'), Ey: sl('Глаза', 'plain'), Sn: sl('Песок', 'sand'), Bk: sl('Книги', 'books'),
};
// a ring or a disc in the xz plane: f(a, b, distance, angle) → [slot, shade] | null
export const ring = (m, cx, cz, r0, r1, y, h, f) => {
  for (let a = Math.floor(cx - r1); a <= Math.ceil(cx + r1); a++) for (let b = Math.floor(cz - r1); b <= Math.ceil(cz + r1); b++) {
    const d = Math.hypot(a + .5 - cx, b + .5 - cz); if (d > r1 || d < r0) continue;
    const r = f(a, b, d, Math.atan2(b + .5 - cz, a + .5 - cx)); if (r) m.box(a, y, b, 1, h, 1, r[0], r[1]);
  }
};
// a straight bar between two points, t thick
export const bar = (m, x0, y0, z0, x1, y1, z1, slot, shade, t = 1) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), 1);
  for (let i = 0; i <= n; i++) m.box(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), Math.round(z0 + (z1 - z0) * i / n), t, t, t, slot, shade);
};
// an ellipsoid clipped by the size of the item, hollow from `inner` (a fraction of the radius); f(x, y, z) → [slot, shade] | null
export const blob = (m, c, r, inner, f) => {
  const S = m.meta.size, lo = i => Math.max(0, Math.floor(c[i] - r[i])), hi = i => Math.min(S[i] - 1, Math.ceil(c[i] + r[i]));
  for (let y = lo(1); y <= hi(1); y++) for (let z = lo(2); z <= hi(2); z++) for (let x = lo(0); x <= hi(0); x++) {
    const d = ((x + .5 - c[0]) / r[0]) ** 2 + ((y + .5 - c[1]) / r[1]) ** 2 + ((z + .5 - c[2]) / r[2]) ** 2;
    if (d <= 1 && d >= inner * inner) { const v = f(x, y, z, d); if (v) m.set(x, y, z, v[0], v[1]); }
  }
};
// foliage: a blob with a restless shade; every `fl`-th voxel of the surface is a flower (slot fs)
export const leaf = (m, cx, cy, cz, rx, ry, rz, slot, fs, fl) => blob(m, [cx, cy, cz], [rx, ry || rx, rz || rx], 0, (x, y, z, d) => fs != null && d > .6 && (x * 7 + y * 13 + z * 5) % fl === 0 ? [fs, 5] : [slot, 3 + (x * 7 + y * 3 + z * 5) % 3]);
// a flat pattern (rugs, mats, panels): f(i, k) → [slot, shade] over w × d at height y
export const flat = (m, w, d, f, y = 0) => m.fn(0, y, 0, w, 1, d, (i, j, k) => f(i, k));
// a roof with turned-up eaves (pavilions, gates, tea houses): tiers of shrinking slabs from y, the lowest one overhangs
export const eave = (m, x, y, z, w, d, n, slot, up = 1) => {
  for (let i = 0; i < n; i++) m.box(x + i * 2, y + i, z + i * 2, w - i * 4, 1, d - i * 4, slot, i % 2 ? 3 : 4);
  if (up) for (const [a, b] of [[x, z], [x + w - 2, z], [x, z + d - 2], [x + w - 2, z + d - 2]]) m.box(a, y + 1, b, 2, 1, 2, slot, 5);
};
// four-legged beasts: the legs walk, the tail sways. o = { w, len, leg, body: height of the trunk, neck: [length, rise], head: [w, h, d], tail, ears, f(m, o) for the rest }
// slots: 0 coat, 1 second colour, 2 hooves/nose/eyes. Size = [w + 2, …, …]; the beast looks along +z.
const PI = Math.PI;
export const beast = (m, o) => {
  const w = o.w, L = o.len, lg = o.leg, bh = o.body, x0 = 1, z0 = o.z0 || 2, lw = o.lw || Math.max(2, Math.round(w / 3.4));
  m.box(x0, lg, z0, w, bh, L, 0);
  if (o.belly) m.box(x0 + 1, lg, z0 + 1, w - 2, 1, L - 2, 1);
  const nk = o.neck || [0, 0], hd = o.head, hx = x0 + (w - hd[0]) / 2 | 0, nw = Math.max(2, hd[0] - 2), nx = x0 + (w - nw) / 2 | 0;
  let y = lg + bh - Math.min(bh, hd[1]), z = z0 + L - 2;
  for (let i = 0; i < nk[0]; i++) m.box(nx, y + Math.round(i * nk[1] / nk[0]), z + i, nw, Math.min(bh, hd[1]) + 1, 2, 0);
  y += nk[1]; z += nk[0];
  m.box(hx, y, z, hd[0], hd[1], hd[2], 0);
  m.set(hx, y + hd[1] - 2, z + hd[2] - 1, 2); m.set(hx + hd[0] - 1, y + hd[1] - 2, z + hd[2] - 1, 2);   // eyes
  if (o.ears) { m.box(hx - (o.ears > 1 ? 1 : 0), y + hd[1], z, o.ears, o.ears, 1, o.earc || 0, 3); m.box(hx + hd[0] - o.ears + (o.ears > 1 ? 1 : 0), y + hd[1], z, o.ears, o.ears, 1, o.earc || 0, 3); }
  o.hy = y; o.hz = z; o.hx = hx;
  if (o.f) o.f(m, o);
  for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) {
    const lx = i ? x0 + w - lw : x0, lz = k ? z0 + L - lw - 1 : z0 + 1;
    m.part({ t: 'swing', axis: 'x', p: [lx + lw / 2, lg + .5, lz + lw / 2], amp: o.amp || .35, period: o.per || 1, walk: 1, ph: i ^ k ? PI : 0 }, () => { m.box(lx, 1, lz, lw, lg, lw, o.legc || 0, 3); m.box(lx, 0, lz, lw, 1, lw, 2); });
  }
  if (o.tail) m.part({ t: 'swing', axis: 'z', p: [x0 + w / 2, lg + bh - 1, z0], amp: .2, period: 2.3 }, () => { m.box(x0 + (w >> 1) - 1, lg + bh - o.tail, z0 - 1, 2, o.tail, 1, o.tailc || 0, 3); if (o.tuft) m.box(x0 + (w >> 1) - 1, lg + bh - o.tail - 2, z0 - 1, 2, 2, 1, 1); });
};

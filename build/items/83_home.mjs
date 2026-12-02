import { item } from '../dsl.mjs';
import { I, K, ring, bar, blob, leaf, flat } from './82_kit.mjs';

// ---------- families for the rooms of the house ----------
export const sits = (xs, y = 9, z = 12, f) => xs.map(x => f == null ? [x, y, z] : [x, y, z, f]);
// the seats of a sofa of any width (aw — the width of an arm): a person per 12 voxels between the arms, spread evenly
const sofaSit = (aw = 4) => W => { const n = Math.max(1, (W - 2 * aw) / 12 | 0); return sits(Array.from({ length: n }, (_, i) => Math.floor(aw + (i + .5) * (W - 2 * aw) / n))); };
const SOFA_W = { w: [20, 96] };
// a sofa w wide. slots: 0 upholstery, 1 cushions, 2 legs. o: arm/back — heights, aw — arm width (0: none), leg — leg height, tuft — a buttoned back
export const sofa = (m, w, o = {}) => {
  const ah = o.arm || 12, bh = o.back || 16, lg = o.leg == null ? 2 : o.leg, aw = o.aw == null ? 4 : o.aw;
  if (lg) m.legs(1, 0, 2, w - 2, 17, lg, 2, 4, 2);
  m.box(0, lg, 1, w, 7 - lg, 19, 0); m.box(0, 7, 0, w, bh - 7, 5, 0, 3);
  if (aw) { m.box(0, 7, 5, aw, ah - 7, 15, 0, 3); m.box(w - aw, 7, 5, aw, ah - 7, 15, 0, 3); }
  const n = Math.max(1, Math.round((w - 2 * aw) / 12)), cw = (w - 2 * aw) / n;
  for (let i = 0; i < n; i++) { const x = aw + Math.round(i * cw), x1 = aw + Math.round((i + 1) * cw); m.box(x, 7, 5, x1 - x, 2, 14, 1, i % 2 ? 4 : 5); if (!o.tuft) m.box(x + 1, 9, 4, x1 - x - 2, bh - 10, 2, 1, i % 2 ? 5 : 4); }
  if (o.tuft) for (let x = aw + 1; x < w - aw; x += 4) for (let y = 10; y < bh - 1; y += 3) m.set(x + (y % 2 && x + 2 < w - aw ? 2 : 0), y, 4, 0, 2);
};
I('sofa_chester', 'Диван', 'Sofa', 'sofa', '🛋️', [44, 15, 20], [K.Le('#6b3a2a'), K.C('#7a4532', 'leather'), K.N('#2e2018')], m => sofa(m, m.W, { tuft: 1, arm: 15, back: 15 }), { tag: 'classic', sit: sofaSit(), rs: SOFA_W });
// a majlis seat of the Gulf: a low mattress on the floor along the wall, firm cushions against the wall, a woven band along its front
I('majlis_sofa', 'Диван маджлиса', 'Majlis seat', 'sofa', '🛋️', [48, 12, 16], [K.F('#8a2f2e'), K.C('#d9b36a'), K.U('#e8d5a8', 'fabric')], m => {
  const W = m.W, n = Math.max(1, Math.round(W / 12)), cw = W / n;
  m.box(0, 0, 0, W, 4, 16, 0); m.box(0, 1, 15, W, 1, 1, 2); m.box(0, 3, 15, W, 1, 1, 2, 3);
  for (let i = 0; i < n; i++) { const x = Math.round(i * cw), x1 = Math.round((i + 1) * cw); m.box(x + 1, 4, 0, x1 - x - 2, 7, 4, 1, i % 2 ? 4 : 5); m.box(x + 2, 10, 1, x1 - x - 4, 1, 2, 1, 3); m.box(x + 1, 4, 4, x1 - x - 2, 1, 11, 0, i % 2 ? 5 : 4); }
}, { cul: 'ar', sit: W => sits(Array.from({ length: Math.max(1, W / 12 | 0) }, (_, i) => 6 + i * 12), 5, 10), rs: { w: [24, 96, 12] } });
I('sofa_modern', 'Диван', 'Sofa', 'sofa', '🛋️', [48, 14, 20], [K.F('#8b8681'), K.C('#b9b4aa'), K.N('#1b1b1f', 'metal')], m => sofa(m, m.W, { arm: 10, back: 14, leg: 3, aw: 2 }), { tag: 'modern', sit: sofaSit(2), rs: SOFA_W });
I('sofa_long', 'Диван', 'Sofa', 'sofa', '🛋️', [60, 16, 20], [K.F('#3a5fa8'), K.C('#8fd3e8'), K.N('#4a3324')], m => sofa(m, m.W), { tag: 'big', sit: sofaSit(), rs: SOFA_W });
I('sofa_loft', 'Диван', 'Sofa', 'sofa', '🛋️', [40, 14, 20], [K.W('#a47b52'), K.C('#f1ece2'), K.N('#1b1b1f', 'metal')], m => { sofa(m, m.W, { aw: 0, leg: 0, back: 14 }); for (const y of [1, 4]) m.del(0, y, 1, m.W, 1, 19); m.box(0, 0, 1, m.W, 1, 19, 2); }, { tag: 'loft', sit: sofaSit(0), rs: SOFA_W });
I('daybed', 'Кушетка', 'Daybed', 'sofa', '🛋️', [40, 14, 16], [K.W('#6b4a2e'), K.C('#d98b6a'), K.F('#f1ece2')], m => {
  m.legs(0, 0, 0, 40, 16, 5, 0, 4, 2); m.box(0, 5, 0, 40, 2, 16, 0); m.box(1, 7, 1, 38, 2, 14, 1); m.box(0, 7, 0, 2, 7, 16, 0, 3); m.cyl(5, 3, 11, 2.6, 10, 2, 5, 'z');
}, { sit: sits([14, 28], 9, 9) });

// an armchair: slots 0 upholstery, 1 cushion, 2 legs
I('wing_chair', 'Кресло', 'Armchair', 'seat', '💺', [20, 24, 20], [K.F('#3e8948'), K.C('#63c74d'), K.N('#4a3324')], m => {
  m.legs(1, 0, 2, 18, 17, 3, 2, 4, 2); m.box(0, 3, 1, 20, 4, 19, 0); m.box(0, 7, 0, 20, 17, 4, 0, 3); m.box(0, 7, 4, 3, 5, 16, 0, 3); m.box(17, 7, 4, 3, 5, 16, 0, 3);
  m.box(0, 12, 4, 3, 10, 5, 0, 3); m.box(17, 12, 4, 3, 10, 5, 0, 3); m.box(3, 7, 4, 14, 2, 15, 1, 5);
}, { tag: 'classic', sit: [[10, 9, 12]] });
I('egg_chair', 'Кресло-яйцо', 'Egg chair', 'seat', '🥚', [20, 26, 20], [K.Co('#f1ece2'), K.C('#e43b44'), K.M('#c9c9cf')], m => {
  blob(m, [10, 15, 10], [10, 11, 10], .78, (x, y, z) => z > 11 && y > 8 && Math.abs(x - 9.5) < 7 ? null : [0, 4]); m.box(4, 8, 5, 12, 2, 12, 1); m.box(5, 10, 3, 10, 9, 2, 1, 5);
  m.cyl(10, 1, 10, 1.5, 4, 2); m.cyl(10, 0, 10, 6, 1, 2, 3);
}, { tag: 'modern', sit: [[10, 10, 11]] });
I('recliner', 'Кресло-реклайнер', 'Recliner', 'seat', '💺', [20, 20, 28], [K.Le('#3a3a40'), K.C('#5a5a60', 'leather')], m => {
  m.box(0, 0, 1, 20, 7, 19, 0, 3); m.box(0, 7, 0, 20, 13, 5, 0); m.box(0, 7, 5, 4, 5, 15, 0, 3); m.box(16, 7, 5, 4, 5, 15, 0, 3); m.box(4, 7, 5, 12, 2, 15, 1); m.box(5, 15, 5, 10, 4, 1, 1, 5);
  m.box(4, 5, 20, 12, 2, 8, 1, 3); m.box(5, 0, 24, 10, 5, 2, 0, 2);
}, { sit: [[10, 9, 12]] });
I('stool', 'Табурет', 'Stool', 'seat', '🪑', [8, 9, 8], [K.W('#caa470')], m => { m.legs(0, 0, 0, 8, 8, 7, 0, 3); m.box(0, 7, 0, 8, 2, 8, 0); m.box(1, 3, 1, 6, 1, 6, 0, 2); m.del(2, 3, 2, 4, 1, 4); }, { sit: [[4, 9, 4, -1]] });
I('hanging_chair', 'Подвесное кресло', 'Hanging chair', 'seat', '🪺', [20, 48, 20], [K.St('#caa470'), K.C('#f1ece2'), K.Ro('#8a6a4a')], m => {
  m.box(9, 46, 9, 2, 2, 2, 2, 2);
  m.part({ t: 'swing', axis: 'x', p: [10, 46, 10], amp: .06, period: 3.4 }, () => {
    m.box(9, 26, 10, 2, 20, 1, 2); blob(m, [10, 14, 10], [10, 13, 10], .8, (x, y, z) => z > 12 && y > 6 ? null : [0, 3 + (x + y) % 2]); m.box(4, 5, 5, 12, 3, 11, 1); m.box(5, 8, 3, 10, 8, 2, 1, 5);
  });
}, { anchor: 'ceil', sit: [[10, 8, 11]] });

// a table: slots 0 top, 1 legs. o.r — round top of that radius; o.ped — one central leg; o.shelf — a lower shelf; o.x — crossed legs
export const table = (m, w, d, h, o = {}) => {
  const t = o.t || 2;
  if (o.r) { ring(m, w / 2, d / 2, 0, o.r, h - t, t, () => [0, 4]); } else m.box(0, h - t, 0, w, t, d, 0);
  if (o.ped) { m.cyl(w / 2, 1, d / 2, o.ped, h - t - 1, 1); m.cyl(w / 2, 0, d / 2, Math.min(w, d) * .32, 1, 1, 3); }
  else if (o.x) for (const z of [1, d - 2]) { bar(m, 1, 0, z, w - 2, h - t - 1, z, 1, 4); bar(m, w - 2, 0, z, 1, h - t - 1, z, 1, 3); }
  else { const i = o.in || 1; m.legs(i, 0, i, w - 2 * i, d - 2 * i, h - t, 1, 4, o.lt || 1); }
  if (o.shelf) m.box(2, o.shelf, 2, w - 4, 1, d - 4, 0, 3);
};
I('coffee_round', 'Журнальный столик', 'Coffee table', 'ltable', '☕', [20, 8, 20], [K.W('#a9794d', 0), K.N('#3a3a40', 'metal')], m => table(m, 20, 20, 8, { r: 10, in: 4 }), { tag: 'round' });
I('coffee_glass', 'Журнальный столик', 'Coffee table', 'ltable', '☕', [28, 8, 16], [K.G('#bfe3ea'), K.M('#c9c9cf')], m => { table(m, m.W, m.D, 8, { t: 1, shelf: 3 }); }, { tag: 'modern', rs: { w: [16, 48], d: [12, 24] } });
I('coffee_loft', 'Журнальный столик', 'Coffee table', 'ltable', '☕', [24, 9, 14], [K.W('#8a5a36'), K.M('#1b1b1f')], m => table(m, m.W, m.D, 9, { x: 1 }), { tag: 'loft', rs: { w: [16, 40], d: [10, 22] } });
I('nest_tables', 'Столики-матрёшки', 'Nesting tables', 'ltable', '🪜', [22, 11, 12], [K.W('#e8c9a0'), K.N('#f1ece2')], m => {
  m.legs(0, 0, 0, 14, 12, 9, 1); m.box(0, 9, 0, 14, 2, 12, 0); m.legs(10, 0, 2, 12, 9, 6, 1); m.box(10, 6, 2, 12, 1, 9, 0, 5);
});
I('serving_cart', 'Сервировочная тележка', 'Serving cart', 'ltable', '🛒', [16, 17, 10], [K.M('#caa470'), K.G('#bfe3ea'), K.Wh('#1b1b1f')], m => {
  m.legs(0, 2, 0, 16, 10, 15, 0); for (const y of [5, 14]) m.box(0, y, 0, 16, 1, 10, 1); for (const x of [0, 15]) for (const z of [0, 9]) m.box(x, 0, z, 1, 2, 1, 2); m.box(0, 16, 0, 1, 1, 10, 0, 5);
});
I('chest', 'Сундук', 'Chest', 'ltable', '🧰', [20, 12, 12], [K.W('#8a5a36'), K.M('#3a3a40')], m => {
  m.box(0, 0, 0, 20, 8, 12, 0); m.cyl(6, 0, 6, 6, 20, 0, 5, 'x'); m.box(0, 0, 0, 20, 6, 12, 0); m.box(0, 0, 0, 20, 2, 12, 0, 3);
  for (const x of [2, 17]) { m.cyl(6, x, 6, 6, 1, 1, 4, 'x'); m.box(x, 0, 0, 1, 6, 12, 1); } m.box(9, 6, 11, 2, 3, 1, 1, 6);
});

// a cabinet: slots 0 body, 1 fronts, 2 handles. cols × rows of doors (rows as heights from the bottom); glass: a slot for glazed fronts; legs
export const cab = (m, w, h, d, cols, rows, o = {}) => {
  const lg = o.leg || 0; if (lg) m.legs(1, 0, 1, w - 2, d - 2, lg, 0, 2);
  m.box(0, lg, 0, w, h - lg, d, 0); const cw = (w - 1) / cols; let y = lg + 1;
  rows.forEach((rh, r) => {
    for (let c = 0; c < cols; c++) {
      const x = 1 + Math.round(c * cw), x1 = Math.round((c + 1) * cw), g = o.glass != null && r >= (o.gfrom || 0);
      if (g) { m.del(x, y, 1, x1 - x, rh - 1, d - 1); m.box(x, y, d - 1, x1 - x, rh - 1, 1, o.glass); if (o.fill) m.box(x, y, 2, x1 - x, Math.min(rh - 2, 4), d - 4, o.fill, 3 + (c + r) % 3); }
      else { m.box(x, y, d - 1, x1 - x, rh - 1, 1, 1, 4 + (c + r) % 2); m.box(rh < 7 ? (x + x1 >> 1) - 1 : c % 2 ? x + 1 : x1 - 2, y + (rh >> 1) - (rh < 7 ? 0 : 1), d - 1, rh < 7 ? 2 : 1, rh < 7 ? 1 : 2, 1, 2); }
    }
    y += rh;
  });
};
I('sideboard', 'Буфет', 'Sideboard', 'shelf', '🗄️', [40, 18, 10], [K.W('#6b4a2e'), K.D('#8a5a36', 'wood'), K.M('#caa470')], m => cab(m, m.W, 18, 10, Math.round(m.W / 10), [16], { leg: 2 }), { rs: { w: [20, 80] } });   // a door per 10 voxels
I('china_cabinet', 'Сервант', 'China cabinet', 'shelf', '🍽️', [28, 40, 10], [K.W('#4a3324'), K.D('#6b4a2e', 'wood'), K.M('#caa470'), K.G('#cfe8ee'), K.Cl('#f1ece2', 0, 0)], m => cab(m, 28, 40, 10, 2, [13, 13, 12], { leg: 2, glass: 3, gfrom: 1, fill: 4 }), { tag: 'classic' });
I('shelf_loft', 'Стеллаж', 'Shelving unit', 'shelf', '📚', [32, 40, 8], [K.W('#a47b52'), K.M('#1b1b1f'), K.Bk('#b0a090', 0, 0)], m => {
  const W = m.W, H = m.H;   // a shelf per 9 voxels of the height
  for (const x of [0, W - 1]) for (const z of [0, 7]) m.box(x, 0, z, 1, H, 1, 1); for (let y = 2; y < H; y += 9) { m.box(0, y, 0, W, 1, 8, 0); if (y + 6 < H) m.box(3 + y % 5, y + 1, 1, Math.min(W - 5 - y % 5, Math.round((14 + y % 7) * W / 32)), 5, 5, 2); }
}, { tag: 'loft', rs: { w: [16, 64], h: [22, 67, 9] } });
I('ladder_shelf', 'Стеллаж-лесенка', 'Ladder shelf', 'shelf', '🪜', [16, 40, 10], [K.W('#e8c9a0'), K.P('#f1ece2')], m => {
  for (const x of [0, 15]) bar(m, x, 0, 9, x, 39, 0, 0, 3); for (let i = 0; i < 4; i++) { const y = 4 + i * 10, dd = 9 - i * 2; m.box(1, y, 0, 14, 1, dd, 0); }
  m.box(4, 5, 2, 3, 3, 3, 1); m.box(9, 25, 1, 3, 4, 3, 1, 3);
}, { anchor: 'wall' });
I('cube_shelf', 'Стеллаж', 'Shelving unit', 'shelf', '🔲', [32, 32, 8], [K.W('#f1ece2', 'plain'), K.A('#feae34'), K.Bk('#b0a090', 0, 0)], m => {
  m.box(0, 0, 0, 32, 32, 8, 0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { const x = 1 + c * 8 - (c > 1 ? 1 : 0), y = 1 + r * 8 - (r > 1 ? 1 : 0); m.del(x, y, 1, 7, 7, 7); if ((c * 3 + r * 5) % 4 === 0) m.box(x, y, 1, 7, 7, 6, 1); else if ((c + r) % 2) m.box(x, y, 2, 6, 5, 4, 2); }
}, { tag: 'modern' });
I('corner_shelf', 'Угловая полка', 'Corner shelf', 'shelf', '📐', [12, 36, 12], [K.W('#8a5a36')], m => { m.box(0, 0, 0, 1, 36, 1, 0, 3); m.box(11, 0, 0, 1, 36, 1, 0, 3); m.box(0, 0, 11, 1, 36, 1, 0, 3); for (let y = 0; y < 36; y += 7) m.fn(0, y, 0, 12, 1, 12, (i, j, k) => i + k < 12 ? [0, 4] : null); }, { tag: 'corner' });

I('speakers', 'Колонки', 'Speakers', 'media', '🔊', [8, 22, 8], [K.Co('#2e2018', 'wood'), K.F('#1b1b1f'), K.M('#c9c9cf')], m => { m.box(0, 0, 0, 8, 22, 8, 0); m.box(1, 1, 7, 6, 20, 1, 1); m.cyl(4, 7, 6, 2.6, 1, 2, 3, 'z'); m.cyl(4, 7, 15, 1.6, 1, 2, 5, 'z'); });
I('game_console', 'Игровая приставка', 'Game console', 'media', '🎮', [12, 3, 8], [K.Co('#f1ece2'), K.A('#3a5fa8', 'glow'), K.D('#1b1b1f')], m => { m.box(0, 0, 1, 7, 2, 6, 0); m.box(0, 1, 7, 7, 1, 1, 1); m.box(8, 0, 2, 4, 1, 3, 2); m.box(8, 0, 4, 1, 1, 2, 2); m.box(11, 0, 4, 1, 1, 2, 2); });
I('projector', 'Проектор', 'Projector', 'media', '📽️', [10, 6, 12], [K.Co('#f1ece2'), K.L('#9fd0ff'), K.D('#3a3a40')], m => { m.box(0, 1, 0, 10, 4, 12, 0); m.cyl(3.5, 11, 3, 1.6, 1, 1, 5, 'z'); m.box(6, 5, 2, 3, 1, 3, 2); m.legs(1, 0, 1, 8, 10, 1, 2); });
I('radio', 'Радио', 'Radio', 'media', '📻', [12, 9, 5], [K.W('#8a5a36'), K.F('#e8c9a0'), K.M('#caa470')], m => { m.box(0, 0, 0, 12, 7, 5, 0); m.box(1, 1, 4, 6, 5, 1, 1); m.cyl(9.5, 4, 4.5, 1.6, 1, 2, 4, 'z'); m.box(8, 1, 4, 3, 1, 1, 2); m.box(10, 7, 2, 1, 2, 1, 2); });
I('telephone', 'Телефон', 'Telephone', 'media', '☎️', [8, 5, 7], [K.Co('#b8443c'), K.D('#f1ece2')], m => { m.box(0, 0, 0, 8, 2, 7, 0); m.box(1, 2, 1, 6, 1, 5, 0); m.cyl(4, 3, 4, 1.6, 1, 1); m.box(0, 3, 5, 8, 1, 2, 0, 3); m.box(0, 4, 5, 2, 1, 2, 0, 3); m.box(6, 4, 5, 2, 1, 2, 0, 3); });

// rugs: one flat pattern each; slots 0 base, 1 pattern, (2 second pattern)
const R0 = (c, c2, c3) => c3 ? [K.B(c, 'fabric'), K.U(c2, 'fabric'), K.A(c3, 'fabric')] : [K.B(c, 'fabric'), K.U(c2, 'fabric')];
// f(i, k, W, D): the pattern follows the size, so a rug can be made any size (x.rs: 0 — a mat of one size)
const rug = (id, en, ru, w, d, slots, f, x) => I(id, ru, en, 'rug', '🟥', [w, 1, d], slots, m => flat(m, m.W, m.D, (i, k) => f(i, k, m.W, m.D)), Object.assign({ walk: true, rs: { w: [16, 96], d: [16, 96] } }, x));
rug('rug_stripe', 'Rug', 'Ковёр', 40, 28, R0('#f1ece2', '#3a3a40'), (i, k) => [k % 6 < 2 ? 1 : 0, 4], { tag: 'sc', cul: 'sc' });
rug('rug_persian', 'Rug', 'Ковёр', 48, 32, R0('#8f2d2d', '#e8d5a8', '#2a3a6a'), (i, k, W, D) => {
  const a = Math.abs(i - (W - 1) / 2), b = Math.abs(k - (D - 1) / 2), e = Math.min((W - 1) / 2 - a, (D - 1) / 2 - b);
  return e < 1 ? [2, 4] : e < 2 ? [1, 4] : e < 4 ? [2, (i + k) % 2 ? 4 : 5] : e < 5 ? [1, 4] : a / 10 + b / 7 < 1 ? [(a | 0) % 3 === (b | 0) % 3 ? 1 : 2, 4] : (i * 3 + k * 5) % 7 === 0 ? [1, 5] : [0, 4];
}, { tag: 'ir', cul: 'ir' });
rug('rug_kilim', 'Rug', 'Ковёр', 40, 24, R0('#b8443c', '#f1ece2', '#3a5fa8'), (i, k, W, D) => { const u = (i % 10) - 4.5, v = (k % 8) - 3.5, t = Math.abs(u) + Math.abs(v); return k < 2 || k > D - 3 ? [2, 4] : t < 2 ? [2, 4] : t < 4 ? [1, 4] : [0, 4]; }, { tag: 'tr', cul: 'tr' });
rug('rug_serape', 'Rug', 'Ковёр', 40, 24, R0('#e43b44', '#feae34', '#3e8948'), (i, k) => [[0, 1, 2, 1][(i / 3 | 0) % 4], 3 + (i / 3 | 0) % 3], { tag: 'mx', cul: 'mx' });
rug('rug_berber', 'Rug', 'Ковёр', 44, 28, R0('#f1ece2', '#3a3a40'), (i, k) => [((i + k) % 12 === 0 || (i - k + 240) % 12 === 0) ? 1 : 0, 4], { tag: 'ar', cul: 'ar' });
rug('rug_dhurrie', 'Rug', 'Ковёр', 40, 24, R0('#3a5fa8', '#feae34', '#f1ece2'), (i, k, W, D) => { const e = Math.min(i, k, W - 1 - i, D - 1 - k); return e < 2 ? [1, 4] : e < 3 ? [2, 4] : (Math.abs((i % 8) - 4) + Math.abs((k % 8) - 4)) % 4 === 0 ? [2, 4] : [0, 4]; }, { tag: 'in', cul: 'in' });
rug('tatami', 'Tatami', 'Татами', 20, 36, R0('#b9b56a', '#3a4a2a'), (i, k) => i < 1 || i > 18 ? [1, 4] : [0, 4 + k % 2], { cul: 'jp', rs: 0 });
rug('rug_hide', 'Cowhide', 'Шкура', 36, 28, R0('#f1ece2', '#4a3324'), (i, k) => { const a = (i - 18) / 18, b = (k - 14) / 14, r = a * a + b * b + .12 * Math.sin(i * .9) * Math.cos(k * .7); return r > .95 ? null : [Math.sin(i * .45) + Math.cos(k * .6 + i * .2) > .9 ? 1 : 0, 4]; }, { rs: 0 });
rug('rug_checker', 'Rug', 'Ковёр', 32, 32, R0('#1b1b1f', '#f1ece2'), (i, k) => [((i >> 2) + (k >> 2)) % 2, 4], { tag: 'modern' });
rug('play_mat', 'Play mat', 'Игровой коврик', 32, 32, R0('#63c74d', '#5a5a60', '#f1ece2'), (i, k) => { const r = Math.hypot(i - 15.5, k - 15.5); return r > 8 && r < 12 ? [(r > 9.6 && r < 10.4 && (i + k) % 3 === 0) ? 2 : 1, 4] : [0, 4 + (i * 5 + k * 3) % 2]; }, { cat: 'toys', rs: 0 });

I('wood_stove', 'Печь-буржуйка', 'Wood stove', 'heat', '🔥', [12, 44, 12], [K.M('#2a2a30'), K.Fl('#ff8a2a'), K.G('#3a2a20')], m => {
  m.legs(1, 0, 1, 10, 10, 3, 0, 3, 2); m.box(0, 3, 0, 12, 14, 12, 0); m.box(0, 17, 0, 12, 1, 12, 0, 5); m.del(3, 6, 10, 6, 7, 2); m.box(3, 6, 9, 6, 5, 1, 1); m.box(3, 6, 11, 6, 7, 1, 2);
  m.cyl(6, 18, 4, 2, 26, 0, 3);
});
I('heater', 'Обогреватель', 'Heater', 'heat', '♨️', [16, 14, 5], [K.M('#f1ece2'), K.D('#3a3a40'), K.L('#ff6a3a')], m => { for (let x = 1; x < 15; x += 2) m.box(x, 2, 1, 1, 11, 3, 0, x % 4 === 1 ? 4 : 5); m.box(0, 1, 1, 16, 1, 3, 0, 3); m.box(15, 3, 1, 1, 9, 3, 1); m.set(15, 10, 4, 2); for (const x of [1, 13]) m.box(x, 0, 0, 2, 1, 5, 1); });
I('floor_fan', 'Вентилятор', 'Fan', 'heat', '🌀', [12, 28, 10], [K.M('#c9c9cf'), K.Co('#3a5fa8'), K.D('#f1ece2')], m => {
  m.cyl(6, 0, 5, 4.6, 1, 2); m.box(5, 1, 4, 2, 17, 2, 0); m.box(4, 18, 2, 4, 4, 5, 2); 
  m.fn(0, 14, 7, 12, 12, 1, (i, j) => { const r = Math.hypot(i - 5.5, j - 5.5); return r > 4.6 && r < 6 ? [0, 4] : null; });
  m.part({ t: 'spin', axis: 'z', p: [6, 20, 8], speed: 9 }, () => { m.box(5, 15, 8, 2, 10, 1, 1); m.box(1, 19, 8, 10, 2, 1, 1); });
});
I('firewood', 'Дровница', 'Firewood rack', 'heat', '🪵', [20, 16, 8], [K.W('#8a5a36'), K.M('#1b1b1f'), K.A('#e8c9a0', 'wood')], m => {
  for (const x of [0, 19]) m.box(x, 0, 0, 1, 16, 8, 1); m.box(0, 0, 0, 20, 1, 8, 1); for (let y = 1; y < 13; y += 3) for (let x = 1 + (y % 2); x < 17; x += 3) { m.cyl(x + 1.5, 0, y + 1.5, 1.5, 8, 0, 3 + (x + y) % 3, 'z'); m.set(x + 1, y + 1, 7, 2); }
});
I('umbrella_stand', 'Подставка для зонтов', 'Umbrella stand', 'hall', '☂️', [8, 20, 8], [K.M('#3a3a40'), K.F('#b8443c'), K.A('#3a5fa8', 'fabric')], m => { m.lathe(4, 0, 4, '8888888888', 0); m.del(1, 1, 1, 6, 9, 6); m.box(2, 1, 2, 2, 17, 2, 1); m.box(2, 18, 2, 2, 1, 3, 1, 2); m.box(5, 1, 4, 2, 14, 2, 2); m.box(5, 15, 4, 2, 1, 3, 2, 2); });
I('hall_bench', 'Банкетка', 'Hall bench', 'hall', '🪑', [28, 10, 10], [K.W('#a9794d'), K.C('#8b8681'), K.D('#6b4a2e', 'wood', 0)], m => { m.legs(0, 0, 0, 28, 10, 7, 0, 3, 2); m.box(0, 7, 0, 28, 1, 10, 0); m.box(1, 8, 0, 26, 2, 10, 1); m.box(1, 2, 1, 26, 1, 8, 0, 3); m.box(3, 3, 2, 5, 2, 6, 2); m.box(10, 3, 2, 5, 3, 6, 2, 3); }, { sit: sits([8, 20], 10, 5, 4) });
I('key_holder', 'Ключница', 'Key holder', 'hall', '🔑', [12, 8, 3], [K.W('#8a5a36'), K.M('#caa470')], m => { m.box(0, 3, 0, 12, 5, 1, 0); m.box(0, 7, 0, 12, 1, 3, 0, 5); for (let x = 2; x < 12; x += 3) { m.set(x, 4, 1, 1); m.box(x, 1, 1, 1, 3, 1, 1, 5 + x % 2); } }, { anchor: 'wall' });

// ---------- bedroom ----------
// a bed: slots 0 frame, 1 linen, 2 cover. o.head — headboard height, canopy — posts and a top, low — a low platform
export const bed = (m, w, L, o = {}) => {
  const fh = o.low ? 3 : 6, hb = o.head || 18;
  m.box(0, o.low ? 0 : 2, 0, w, fh - (o.low ? 0 : 2), L, 0); if (!o.low) m.legs(0, 0, 0, w, L, 2, 0, 3, 2);
  m.box(0, 0, 0, w, hb, 2, 0, 3); if (!o.low) m.box(0, 0, L - 2, w, fh + 3, 2, 0, 3);
  m.box(1, fh, 2, w - 2, 3, L - 4, 1); const n = w > 30 ? 2 : 1, pw = (w - 4) / n;
  for (let i = 0; i < n; i++) m.box(3 + Math.round(i * pw), fh + 3, 3, Math.round(pw) - 2, 2, 7, 1, 6);
  m.box(1, fh + 3, 14, w - 2, 1, L - 17, 2); m.box(1, fh + 3, 12, w - 2, 1, 2, 2, 6);
  if (o.canopy) { for (const x of [0, w - 2]) for (const z of [0, L - 2]) m.box(x, 0, z, 2, o.canopy, 2, 0, 3); m.box(0, o.canopy - 2, 0, w, 2, L, 0); m.del(2, o.canopy - 2, 2, w - 4, 2, L - 4); if (o.veil != null) { m.box(0, fh + 6, 0, w, o.canopy - fh - 8, 1, o.veil); for (const x of [0, w - 1]) m.box(x, fh + 6, 1, 1, o.canopy - fh - 8, 6, o.veil, 5); } }
};
I('bed_canopy', 'Кровать с балдахином', 'Canopy bed', 'beds', '🛏️', [36, 44, 44], [K.W('#4a3324'), K.F('#f1ece2'), K.C('#b55088'), K.A('#f7d9c4', 'fabric')], m => bed(m, m.W, 44, { canopy: 44, veil: 3 }), { tag: 'classic', rs: { w: [20, 48] } });
I('bed_platform', 'Кровать', 'Bed', 'beds', '🛏️', [36, 12, 44], [K.W('#caa470'), K.F('#f1ece2'), K.C('#8b8681')], m => bed(m, m.W, 44, { low: 1, head: 12 }), { tag: 'low', rs: { w: [20, 48] } });
I('bed_loft', 'Кровать-чердак', 'Loft bed', 'beds', '🛏️', [24, 40, 44], [K.W('#e8c9a0'), K.F('#f1ece2'), K.C('#3a5fa8')], m => {
  for (const x of [0, 22]) for (const z of [0, 42]) m.box(x, 0, z, 2, 40, 2, 0, 3); m.box(0, 26, 0, 24, 2, 44, 0); m.box(1, 28, 2, 22, 2, 40, 1); m.box(3, 30, 3, 18, 2, 7, 1, 6); m.box(1, 30, 14, 22, 1, 27, 2);
  m.box(0, 28, 0, 24, 10, 1, 0, 3); m.box(23, 32, 2, 1, 2, 30, 0); for (let y = 4; y < 26; y += 5) m.box(22, y, 36, 2, 1, 6, 0, 5); m.box(1, 13, 1, 14, 2, 8, 0, 5);
});
I('bed_round', 'Кровать', 'Bed', 'beds', '🛏️', [44, 14, 44], [K.B('#5a5a60', 'fabric'), K.F('#f1ece2'), K.C('#e43b44')], m => {
  m.cyl(22, 0, 22, 22, 4, 0, 3); m.cyl(22, 4, 22, 20.5, 3, 1); m.fn(0, 7, 16, 44, 1, 28, (i, j, k) => Math.hypot(i - 21.5, k + 16 - 21.5) < 20.5 ? [2, 4] : null);
  m.fn(0, 4, 0, 44, 10, 4, (i, j, k) => Math.hypot(i - 21.5, k - 21.5) < 22 ? [0, 5] : null); m.box(10, 7, 5, 10, 2, 6, 1, 6); m.box(24, 7, 5, 10, 2, 6, 1, 6);
}, { tag: 'round' });
I('cradle', 'Колыбель', 'Cradle', 'baby', '👶', [14, 16, 24], [K.W('#e8c9a0'), K.F('#f1ece2'), K.C('#8fd3e8')], m => {
  for (const z of [1, 21]) { m.box(6, 0, z, 2, 12, 2, 0, 3); m.box(1, 0, z, 12, 1, 2, 0, 3); }
  m.part({ t: 'swing', axis: 'z', p: [7, 12, 12], amp: .12, period: 2.6 }, () => { m.shell(1, 4, 3, 12, 7, 18, 0); m.del(2, 10, 4, 10, 1, 16); m.box(2, 5, 4, 10, 2, 16, 1); m.box(2, 7, 10, 10, 1, 10, 2); m.box(3, 7, 5, 8, 1, 4, 1, 6); });
});
I('trunk_bed', 'Сундук для белья', 'Blanket chest', 'bstore', '🧺', [28, 10, 10], [K.W('#f1ece2', 'plain'), K.C('#b9b4aa')], m => { m.box(0, 0, 0, 28, 8, 10, 0); m.box(0, 4, 9, 28, 1, 1, 0, 2); m.box(1, 8, 1, 26, 2, 8, 1); }, { sit: sits([8, 20], 10, 5, 4) });
I('chest_tall', 'Комод', 'Dresser', 'bstore', '🗄️', [16, 28, 10], [K.W('#8a5a36'), K.D('#a9794d', 'wood'), K.M('#caa470')], m => cab(m, 16, 28, 10, 1, [5, 5, 5, 5, 5], { leg: 2 }), { tag: 'tall' });
I('wardrobe_mirror', 'Шкаф-купе', 'Sliding wardrobe', 'bstore', '🚪', [40, 44, 12], [K.W('#f1ece2', 'plain'), K.G('#cfe8ee', 'metal'), K.M('#8b8681')], m => { m.box(0, 0, 0, 40, 44, 12, 0); m.box(1, 2, 11, 19, 40, 1, 1, 5); m.box(20, 2, 11, 19, 40, 1, 0, 5); m.box(19, 2, 11, 2, 40, 1, 2); m.fn(1, 2, 11, 19, 40, 1, (i, j) => (i - j + 60) % 17 === 0 ? [1, 7] : null); });
I('clothes_rail', 'Вешалка для одежды', 'Clothes rail', 'bstore', '👔', [28, 32, 10], [K.M('#1b1b1f'), K.F('#3a5fa8'), K.A('#e43b44', 'fabric'), K.D('#f1ece2', 'fabric')], m => {
  for (const x of [0, 27]) { m.box(x, 0, 4, 1, 32, 1, 0); m.box(x, 0, 0, 1, 1, 10, 0); } m.box(0, 31, 4, 28, 1, 1, 0); m.box(0, 3, 4, 28, 1, 1, 0);
  [[3, 1, 16], [8, 2, 12], [13, 3, 18], [18, 1, 10], [22, 2, 14]].forEach(([x, s, h]) => { m.box(x, 30 - h, 2, 3, h, 5, s); m.box(x + 1, 30, 4, 1, 1, 1, 0); });
});
I('mirror_arch', 'Зеркало', 'Mirror', 'mirror', '🪞', [14, 32, 2], [K.M('#caa470'), K.G('#cfe8ee', 'metal')], m => { m.fn(0, 0, 0, 14, 32, 2, (i, j, k) => { const top = j > 24 ? Math.hypot(i - 6.5, j - 24.5) : Math.abs(i - 6.5); return top > 7 ? null : k === 0 ? [0, 4] : top > 5.8 || j < 1 ? [0, 5] : [1, (i - j + 40) % 11 === 0 ? 7 : 5]; }); }, { anchor: 'wall', tag: 'classic' });
I('mirror_sun', 'Зеркало-солнце', 'Sunburst mirror', 'mirror', '🌞', [20, 20, 2], [K.M('#caa470'), K.G('#cfe8ee', 'metal')], m => m.fn(0, 0, 0, 20, 20, 2, (i, j, k) => { const r = Math.hypot(i - 9.5, j - 9.5), a = Math.atan2(j - 9.5, i - 9.5); return r < 5 ? (k ? [1, 5] : [0, 3]) : k === 0 && r < 6 + 4 * Math.abs(Math.cos(a * 6)) && r < 10 ? [0, 4] : null; }), { anchor: 'wall' });
I('folding_screen', 'Ширма', 'Folding screen', 'curtain', '🪭', [36, 36, 6], [K.W('#4a3324'), K.Pa('#f1ece2', 'fabric')], m => { for (let p = 0; p < 3; p++) { const z = p % 2 ? 3 : 0; m.box(p * 12, 0, z + 1, 12, 36, 2, 0); m.box(p * 12 + 1, 3, z + 1, 10, 31, 2, 1, 4 + p % 2); } });
I('blinds', 'Жалюзи', 'Blinds', 'curtain', '🪟', [24, 28, 2], [K.B('#f1ece2'), K.M('#c9c9cf')], m => { const W = m.W, H = m.H; m.box(0, H - 2, 0, W, 2, 2, 1); m.part({ t: 'draw', axis: 'y', p: [0, H - 2, 0], s: [1, .16] }, () => { for (let y = 0; y < H - 2; y += 2) m.box(0, y, 0, W, 1, 2, 0, y % 4 ? 4 : 5); }); }, { anchor: 'wall', rs: { w: [8, 64], h: [12, 60] } });   // a tap pulls the slats up
I('curtains_long', 'Шторы', 'Curtains', 'curtain', '🪟', [40, 48, 4], [K.F('#3a5fa8'), K.M('#caa470')], m => { const W = m.W, H = m.H; m.box(0, H - 2, 1, W, 1, 1, 1); for (const s of [0, 1]) m.part({ t: 'draw', axis: 'x', p: [s ? W : 0, 0, 0], s: [.6, 1] }, () => { for (let x = 0; x < W / 2; x++) m.box(s ? W - 1 - x : x, 0, x % 3 ? 1 : 2, 1, H - 2, x % 3 === 1 ? 2 : 1, 0, 3 + x % 3); }); }, { anchor: 'wall', tag: 'big', rs: { w: [16, 80], h: [24, 72] } });   // two panels drawn half-way; a tap draws them together
I('light_switch', 'Выключатель', 'Light switch', 'lwall', '🔘', [4, 5, 2], [K.B('#fbf9f3'), K.D('#6f7885')], m => { m.box(0, 0, 0, 4, 5, 1, 0); m.part({ t: 'draw', v: [0, .5] }, () => m.box(1, 3, 1, 2, 1, 1, 1)); m.part({ t: 'draw', v: [.5, 1] }, () => m.box(1, 1, 1, 2, 1, 1, 1, 3)); }, { anchor: 'wall' });   // a tap switches every lamp of the room (Use.room)

// ---------- kids ----------
I('dollhouse', 'Кукольный домик', 'Dollhouse', 'toys', '🏠', [20, 24, 10], [K.Wl('#f7d9c4'), K.R('#e43b44'), K.D('#8fd3e8')], m => {
  m.shell(0, 0, 0, 20, 16, 10, 0); m.del(1, 1, 9, 18, 14, 1); m.box(1, 8, 1, 18, 1, 8, 0, 3); m.box(10, 1, 1, 1, 14, 8, 0, 3);
  for (let i = 0; i < 8; i++) m.box(i * 1.25 | 0, 16 + i, 0, 20 - 2 * (i * 1.25 | 0), 1, 10, 1, i % 2 ? 4 : 3); m.box(3, 3, 1, 4, 3, 2, 2); m.box(13, 10, 1, 4, 2, 4, 2, 6);
});
I('blocks', 'Кубики', 'Blocks', 'toys', '🧱', [12, 9, 10], [K.A('#e43b44'), K.D('#feae34'), K.B('#3a5fa8'), K.U('#63c74d')], m => { m.box(0, 0, 0, 4, 4, 4, 0); m.box(5, 0, 1, 4, 4, 4, 1); m.box(2, 4, 1, 4, 4, 4, 2); m.box(8, 0, 6, 4, 4, 4, 3); m.box(1, 0, 6, 3, 3, 3, 1, 5); });
I('ball', 'Мяч', 'Ball', 'toys', '⚽', [6, 6, 6], [K.B('#f1ece2'), K.U('#e43b44')], m => blob(m, [3, 3, 3], [3, 3, 3], 0, (x, y, z) => [(x + (y >> 1)) % 4 < 2 ? 0 : 1, 4]));
I('toy_car', 'Машинка', 'Toy car', 'toys', '🚗', [6, 5, 10], [K.Co('#e43b44'), K.Wh('#1b1b1f'), K.G('#9fd0ff')], m => { m.box(0, 1, 0, 6, 2, 10, 0); m.box(1, 3, 3, 4, 2, 4, 2); m.box(1, 5 - 1, 3, 4, 1, 4, 0, 5); for (const z of [1, 7]) for (const x of [0, 5]) m.box(x, 0, z, 1, 2, 2, 1); });
I('kite', 'Воздушный змей', 'Kite', 'toys', '🪁', [16, 24, 2], [K.F('#e43b44'), K.A('#feae34', 'fabric'), K.Ro('#f1ece2')], m => { m.fn(0, 6, 0, 16, 18, 1, (i, j) => Math.abs(i - 7.5) / 8 + Math.abs(j - 11) / (j > 11 ? 7 : 11) <= 1 ? [(i < 8) ^ (j > 11) ? 0 : 1, 4] : null); for (let y = 0; y < 6; y++) m.set(7 + (y % 2), y, 0, 2); }, { anchor: 'wall' });
I('teepee_play', 'Игровой вигвам', 'Play tent', 'toys', '⛺', [28, 32, 28], [K.F('#f1ece2'), K.W('#a9794d'), K.U('#feae34', 'fabric')], m => {
  for (let y = 0; y < 26; y++) { const r = 14 - y * .5; ring(m, 14, 14, r - 1.2, r, y, 1, (a, b) => b > 20 && Math.abs(a - 13.5) < 4 - y * .15 ? null : [y % 8 === 3 ? 2 : 0, 4]); }
  for (const [x, z] of [[11, 11], [16, 11], [11, 16], [16, 16]]) bar(m, x, 24, z, x + (x > 13 ? 2 : -2), 31, z + (z > 13 ? 2 : -2), 1, 4);
});
I('playpen', 'Манеж', 'Playpen', 'baby', '🧒', [28, 14, 28], [K.W('#f1ece2', 'plain'), K.F('#8fd3e8')], m => { m.box(0, 0, 0, 28, 1, 28, 1); for (let i = 0; i < 28; i += 3) { for (const z of [0, 27]) m.box(i, 1, z, 1, 12, 1, 0); for (const x of [0, 27]) m.box(x, 1, i, 1, 12, 1, 0); } for (const z of [0, 27]) m.box(0, 13, z, 28, 1, 1, 0); for (const x of [0, 27]) m.box(x, 13, 0, 1, 1, 28, 0); });
I('changing_table', 'Пеленальный столик', 'Changing table', 'baby', '🍼', [20, 20, 12], [K.W('#f1ece2', 'plain'), K.C('#f4a6c8'), K.D('#e8c9a0', 'wood'), K.M('#caa470', 0, 0)], m => { cab(m, 20, 16, 12, 2, [7, 7], { leg: 1 }); m.box(0, 16, 0, 20, 4, 1, 0); m.box(0, 16, 0, 1, 3, 12, 0); m.box(19, 16, 0, 1, 3, 12, 0); m.box(1, 16, 1, 18, 1, 11, 1); });
I('seesaw', 'Качели-балансир', 'Seesaw', 'play', '⚖️', [8, 12, 56], [K.W('#e43b44', 'plain'), K.M('#3a3a40'), K.A('#feae34')], m => {
  m.box(1, 0, 25, 6, 6, 6, 1); m.part({ t: 'swing', axis: 'x', p: [4, 6.5, 28], amp: .18, period: 2.4 }, () => { m.box(2, 6, 1, 4, 1, 54, 0); for (const z of [3, 50]) { m.box(1, 7, z, 6, 1, 4, 2); m.box(3, 7, z < 20 ? z + 5 : z - 2, 2, 4, 1, 1); m.box(1, 10, z < 20 ? z + 5 : z - 2, 6, 1, 1, 1); } });
}, { sit: [[4, 8, 5, 0], [4, 8, 52, 2]] });
I('carousel', 'Карусель', 'Merry-go-round', 'play', '🎠', [36, 14, 36], [K.M('#e43b44'), K.W('#feae34', 'plain'), K.A('#3a5fa8')], m => {
  m.cyl(18, 0, 18, 2, 12, 2);
  m.part({ t: 'spin', axis: 'y', p: [18, 0, 18], speed: .8 }, () => { ring(m, 18, 18, 0, 17.5, 2, 1, (a, b, d, an) => [Math.floor((an + 4) / .7854) % 2 ? 0 : 1, 4]); for (let i = 0; i < 4; i++) { const a = i * 1.5708, x = Math.round(18 + Math.cos(a) * 12), z = Math.round(18 + Math.sin(a) * 12); bar(m, x, 3, z, 18, 11, 18, 2, 4); m.box(x - 2, 6, z - 2, 4, 1, 4, 1, 5); } });
}, { sit: [[30, 7, 18, -1], [6, 7, 18, -1]] });
I('climbing_frame', 'Лазалка', 'Climbing frame', 'play', '🧗', [32, 40, 32], [K.M('#3a5fa8'), K.A('#feae34')], m => {
  for (const x of [0, 15, 30]) for (const z of [0, 15, 30]) m.box(x, 0, z, 2, 40 - (x === 15 && z === 15 ? 0 : 8), 2, 0); for (const y of [10, 20, 30]) { for (const z of [0, 15, 30]) m.box(0, y, z, 32, 1, 2, y === 20 ? 1 : 0, 5); for (const x of [0, 15, 30]) m.box(x, y, 0, 2, 1, 32, y === 20 ? 1 : 0, 5); }
});
I('spring_rider', 'Качалка на пружине', 'Spring rider', 'play', '🐴', [8, 16, 20], [K.Co('#feae34'), K.M('#3a3a40'), K.A('#e43b44')], m => {
  m.cyl(4, 0, 10, 2.2, 6, 1); m.part({ t: 'swing', axis: 'x', p: [4, 6, 10], amp: .15, period: 1.1 }, () => { m.box(1, 6, 2, 6, 5, 14, 0); m.box(2, 9, 14, 4, 6, 5, 0, 5); m.box(0, 12, 14, 8, 1, 1, 1); m.box(2, 11, 5, 4, 1, 6, 2); m.set(1, 13, 18, 1); m.set(6, 13, 18, 1); });
}, { sit: [[4, 12, 8]] });

// ---------- study ----------
I('desk_corner', 'Письменный стол', 'Desk', 'desks', '🖥️', [44, 15, 32], [K.W('#e8c9a0'), K.M('#f1ece2')], m => { m.box(0, 13, 0, 44, 2, 12, 0); m.box(0, 13, 12, 12, 2, 20, 0); for (const [x, z] of [[0, 0], [43, 0], [43, 11], [0, 31], [11, 31]]) m.box(x, 0, z, 1, 13, 1, 1); m.box(32, 4, 1, 11, 9, 10, 0, 3); }, { tag: 'corner' });
I('desk_standing', 'Письменный стол', 'Desk', 'desks', '🖥️', [32, 22, 14], [K.W('#f1ece2', 'plain'), K.M('#3a3a40')], m => { m.box(0, 20, 0, 32, 2, 14, 0); for (const x of [3, 27]) { m.box(x, 1, 6, 2, 19, 2, 1); m.box(x - 1, 0, 1, 4, 1, 12, 1); } }, { tag: 'tall' });
I('bureau', 'Бюро', 'Writing bureau', 'desks', '✒️', [24, 24, 12], [K.W('#6b4a2e'), K.D('#8a5a36', 'wood'), K.M('#caa470')], m => { cab(m, 24, 14, 12, 2, [6, 6], { leg: 2 }); m.box(0, 14, 0, 24, 10, 6, 0); m.fn(0, 14, 6, 24, 6, 6, (i, j, k) => j + k < 6 ? [1, 4] : null); m.box(11, 16, 7, 2, 1, 1, 2); }, { tag: 'classic' });
I('chair_exec', 'Офисное кресло', 'Office chair', 'desks', '💺', [14, 26, 14], [K.Le('#2e2018'), K.M('#c9c9cf')], m => { m.box(1, 0, 6, 12, 1, 2, 1, 3); m.box(6, 0, 1, 2, 1, 12, 1, 3); m.cyl(7, 1, 7, 1.2, 6, 1); m.box(1, 7, 2, 12, 3, 12, 0); m.box(1, 10, 1, 12, 16, 3, 0, 5); m.box(0, 10, 4, 2, 4, 8, 0, 3); m.box(12, 10, 4, 2, 4, 8, 0, 3); }, { sit: [[7, 10, 8]] });
I('filing_cabinet', 'Картотека', 'Filing cabinet', 'desks', '🗄️', [10, 26, 12], [K.M('#8b8681'), K.D('#b9b4aa', 'metal'), K.A('#3a3a40')], m => cab(m, 10, 26, 12, 1, [8, 8, 8]));
I('laptop', 'Ноутбук', 'Laptop', 'tech', '💻', [8, 6, 7], [K.M('#c9c9cf'), K.Sc('#9fd0ff'), K.D('#3a3a40')], m => { m.box(0, 0, 1, 8, 1, 6, 0); m.box(1, 0, 2, 6, 1, 3, 2); m.box(0, 1, 0, 8, 5, 1, 0); m.box(1, 2, 1, 6, 3, 1, 1); });
I('printer', 'Принтер', 'Printer', 'tech', '🖨️', [12, 8, 10], [K.Co('#f1ece2'), K.D('#3a3a40'), K.Pa('#ffffff')], m => { m.box(0, 0, 0, 12, 5, 10, 0); m.box(1, 2, 9, 10, 1, 1, 1); m.box(2, 5, 1, 8, 3, 2, 1); m.box(3, 5, 2, 6, 3, 1, 2); m.box(2, 2, 9, 8, 1, 1, 2); });
I('monitor2', 'Монитор', 'Monitor', 'tech', '🖥️', [20, 14, 5], [K.Co('#1b1b1f'), K.Sc('#9fd0ff'), K.M('#c9c9cf')], m => { m.box(6, 0, 0, 8, 1, 5, 2); m.box(9, 1, 1, 2, 3, 1, 2); m.box(0, 3, 1, 20, 11, 1, 0); m.box(1, 4, 2, 18, 9, 1, 1); });
I('server_rack', 'Серверная стойка', 'Server rack', 'tech', '🗄️', [12, 40, 14], [K.M('#1b1b1f'), K.L('#63c74d'), K.A('#2ce8f5', 'glow')], m => { m.box(0, 0, 0, 12, 40, 14, 0); for (let y = 2; y < 38; y += 4) { m.box(1, y, 13, 10, 3, 1, 0, 5); m.part({ t: 'blink', period: .4 + y % 5 * .3, duty: .5 }, () => m.set(2 + y % 3, y + 1, 13, 1)); m.set(8, y + 1, 13, 2); } });
I('whiteboard', 'Доска', 'Whiteboard', 'books', '📋', [32, 20, 2], [K.M('#c9c9cf'), K.B('#ffffff'), K.A('#e43b44'), K.D('#3a5fa8')], m => { m.box(0, 0, 0, 32, 20, 1, 0); m.box(1, 2, 1, 30, 17, 1, 1); m.box(0, 0, 1, 32, 1, 1, 0, 5); m.box(4, 13, 1, 12, 1, 1, 2); m.box(4, 10, 1, 18, 1, 1, 3); m.box(4, 7, 1, 9, 1, 1, 3); m.box(22, 5, 1, 6, 6, 1, 2, 6); m.del(23, 6, 1, 4, 4, 1); m.box(23, 6, 1, 4, 4, 1, 1); }, { anchor: 'wall' });
I('cork_board', 'Пробковая доска', 'Cork board', 'books', '📌', [20, 14, 1], [K.W('#8a5a36'), K.B('#caa470'), K.Pa('#ffffff'), K.A('#fee761')], m => { m.box(0, 0, 0, 20, 14, 1, 1); for (const x of [0, 19]) m.box(x, 0, 0, 1, 14, 1, 0); for (const y of [0, 13]) m.box(0, y, 0, 20, 1, 1, 0); m.box(3, 7, 0, 4, 5, 1, 2); m.box(9, 3, 0, 3, 3, 1, 3); m.box(13, 8, 0, 5, 3, 1, 2); m.box(4, 2, 0, 3, 3, 1, 3, 6); }, { anchor: 'wall' });
I('bookends', 'Книги', 'Books', 'books', '📚', [16, 9, 6], [K.Bk('#b0a090', 0, 0), K.M('#caa470')], m => { m.box(2, 0, 0, 12, 8, 6, 0); m.box(0, 0, 0, 2, 6, 6, 1); m.box(14, 0, 0, 2, 6, 6, 1); m.box(0, 0, 0, 16, 1, 6, 1, 3); });
I('safe', 'Сейф', 'Safe', 'books', '🔐', [12, 14, 12], [K.M('#3a3a40'), K.A('#caa470', 'metal')], m => { m.box(0, 0, 0, 12, 14, 12, 0); m.box(1, 1, 11, 10, 12, 1, 0, 5); m.cyl(6, 11, 7, 2, 1, 1, 4, 'z'); m.box(9, 4, 11, 1, 4, 1, 1); });
I('hourglass', 'Песочные часы', 'Hourglass', 'books', '⏳', [6, 10, 6], [K.W('#6b4a2e'), K.G('#cfe8ee'), K.Sn('#e8c9a0')], m => { m.box(0, 0, 0, 6, 1, 6, 0); m.box(0, 9, 0, 6, 1, 6, 0); m.lathe(3, 1, 3, '44222244', 1); m.lathe(3, 1, 3, '442', 2); m.set(2, 5, 2, 2); for (const [x, z] of [[0, 0], [5, 0], [0, 5], [5, 5]]) m.box(x, 1, z, 1, 8, 1, 0, 3); });

// ---------- kitchen and dining ----------
I('dining_long', 'Обеденный стол', 'Dining table', 'dining', '🍽️', [64, 15, 20], [K.W('#8a5a36', 0), K.N('#4a3324')], m => table(m, m.W, m.D, 15, { lt: 2, in: 2 }), { tag: 'big', rs: { w: [32, 96], d: [16, 28] } });
I('dining_pedestal', 'Обеденный стол', 'Dining table', 'dining', '🍽️', [28, 15, 28], [K.S('#f1ece2', 'marble'), K.M('#caa470')], m => table(m, 28, 28, 15, { r: 14, ped: 2 }), { tag: 'round' });
I('table_trestle', 'Обеденный стол', 'Dining table', 'dining', '🍽️', [44, 15, 18], [K.W('#a47b52', 0), K.N('#6b4a2e')], m => { table(m, m.W, 18, 15, { x: 1 }); m.box(4, 6, 8, m.W - 8, 1, 2, 1, 3); }, { tag: 'rustic', rs: { w: [28, 80] } });
I('bar_table', 'Барный стол', 'Bar table', 'dining', '🍸', [14, 22, 14], [K.W('#4a3324', 0), K.M('#1b1b1f')], m => table(m, 14, 14, 22, { r: 7, ped: 1.2 }));
// a chair: slots 0 frame, 1 seat. back: 0 slats, 1 solid pad, 2 ladder, 3 round, 4 cross
export const chair = (m, back, h = 20) => {
  m.legs(0, 0, 0, 9, 9, 8, 0, 3); m.box(0, 8, 0, 9, 1, 9, 0); m.box(1, 9, 1, 7, 1, 8, 1); m.box(0, 9, 0, 1, h - 9, 1, 0, 3); m.box(8, 9, 0, 1, h - 9, 1, 0, 3);
  if (back === 0) { m.box(0, h - 1, 0, 9, 1, 1, 0); for (let x = 2; x < 8; x += 2) m.box(x, 10, 0, 1, h - 11, 1, 0, 5); }
  else if (back === 1) m.box(1, 12, 0, 7, h - 12, 1, 1, 5);
  else if (back === 2) for (let y = 11; y < h; y += 3) m.box(1, y, 0, 7, 1, 1, 0);
  else if (back === 3) m.fn(0, 10, 0, 9, h - 10, 1, (i, j) => { const r = Math.hypot(i - 4, j - (h - 15)); return r < 5 && r > 3.2 ? [0, 4] : null; });
  else { bar(m, 1, 10, 0, 7, h - 2, 0, 0, 5); bar(m, 7, 10, 0, 1, h - 2, 0, 0, 5); m.box(0, h - 1, 0, 9, 1, 1, 0); }
};
[['chair_pad', 1, 'modern', '#3a3a40', '#b9b4aa'], ['chair_ladder', 2, 'rustic', '#8a5a36', '#caa470'], ['chair_round', 3, 'classic', '#4a3324', '#b8443c'], ['chair_cross', 4, 'fr', '#f1ece2', '#e8c9a0']]
  .forEach(([id, b, tag, c1, c2]) => I(id, 'Стул', 'Chair', 'dining', '🪑', [9, 20, 9], [K.W(c1), K.C(c2)], m => chair(m, b), { tag, sit: [[5, 10, 5]] }));
I('bench_corner', 'Кухонный уголок', 'Corner bench', 'dining', '🪑', [36, 18, 28], [K.W('#a9794d'), K.C('#b8443c')], m => { m.box(0, 0, 0, 36, 7, 9, 0, 3); m.box(0, 0, 9, 9, 7, 19, 0, 3); m.box(0, 7, 0, 36, 2, 9, 1); m.box(0, 7, 9, 9, 2, 19, 1); m.box(0, 9, 0, 36, 9, 2, 0); m.box(0, 9, 2, 2, 9, 26, 0); m.box(2, 10, 2, 34, 6, 1, 1, 5); m.box(2, 10, 3, 1, 6, 25, 1, 5); }, { tag: 'corner', sit: [[14, 9, 5], [26, 9, 5], [5, 9, 18, 1]] });
I('pantry', 'Шкаф-пенал', 'Pantry cabinet', 'kcab', '🚪', [12, 44, 12], [K.W('#f1ece2', 'plain'), K.D('#e8e2d4'), K.M('#8b8681')], m => cab(m, 12, 44, 12, 1, [16, 14, 12], { leg: 1 }), { tag: 'tall' });
I('counter_corner', 'Кухонный шкаф', 'Kitchen cabinet', 'kcab', '🍳', [12, 18, 12], [K.W('#f1ece2', 'plain'), K.S('#3a3a40'), K.M('#8b8681')], m => { m.box(0, 2, 0, 12, 14, 12, 0); m.box(1, 0, 1, 10, 2, 10, 0, 2); m.box(0, 16, 0, 12, 2, 12, 1); }, { tag: 'corner' });
I('open_shelf_k', 'Полка с посудой', 'Plate shelf', 'kcab', '🍽️', [24, 14, 5], [K.W('#a9794d'), K.Cl('#f1ece2'), K.A('#3a5fa8')], m => { m.box(0, 0, 0, 24, 1, 5, 0); m.box(0, 7, 0, 24, 1, 5, 0); m.box(0, 0, 0, 24, 14, 1, 0, 3); for (let x = 1; x < 20; x += 4) { m.cyl(x + 2.5, 1, 9 + 1.5, 2.4, 1, 1, 4, 'z'); m.box(x, 1, 1, 3, 3, 3, x % 8 === 1 ? 2 : 1); } m.del(0, 12, 1, 24, 2, 4); }, { anchor: 'wall' });
I('wine_rack', 'Винный стеллаж', 'Wine rack', 'kcab', '🍷', [16, 20, 8], [K.W('#6b4a2e'), K.G('#2a4a2a')], m => { m.shell(0, 0, 0, 16, 20, 8, 0); m.del(1, 1, 7, 14, 18, 1); m.del(1, 1, 0, 14, 18, 1); for (let y = 1; y < 16; y += 4) for (let x = 1; x < 13; x += 4) { m.box(x, y + 3, 0, 4, 1, 8, 0, 3); if ((x + y) % 3) m.cyl(x + 1.5, 1, y + 1.5, 1.4, 6, 1, 4, 'z'); } });
I('oven_range', 'Плита', 'Stove', 'kapp', '♨️', [20, 20, 12], [K.M('#c9c9cf'), K.G('#2a2a30'), K.D('#1b1b1f'), K.Fl('#3a8aff')], m => { m.box(0, 0, 0, 20, 18, 12, 0); m.box(1, 3, 11, 8, 10, 1, 1); m.box(11, 3, 11, 8, 10, 1, 1); m.box(1, 14, 11, 18, 1, 1, 2); m.box(0, 18, 0, 20, 2, 2, 0, 5); for (const x of [3, 9, 15]) for (const z of [4, 9]) { m.box(x, 18, z - 1, 3, 1, 3, 2); m.set(x + 1, 18, z, 3); } }, { tag: 'big' });
I('fridge_retro', 'Холодильник', 'Fridge', 'kapp', '🧊', [14, 36, 14], [K.M('#8fd3e8', 'plain'), K.A('#c9c9cf', 'metal')], m => { m.box(0, 1, 0, 14, 35, 13, 0); m.legs(1, 0, 1, 12, 11, 1, 1); m.box(0, 26, 13, 14, 1, 1, 0, 2); m.box(1, 2, 13, 12, 24, 1, 0, 5); m.box(1, 27, 13, 12, 8, 1, 0, 5); m.box(11, 18, 13, 1, 6, 1, 1); m.box(11, 28, 13, 1, 4, 1, 1); for (const [x, z] of [[0, 0], [13, 0]]) m.del(x, 35, z, 1, 1, 13); }, { tag: 'classic' });
I('mixer', 'Миксер', 'Stand mixer', 'kapp', '🥣', [6, 9, 9], [K.Co('#e43b44'), K.M('#c9c9cf')], m => { m.box(0, 0, 0, 6, 1, 9, 0); m.box(1, 1, 0, 4, 6, 3, 0); m.box(1, 6, 0, 4, 3, 8, 0, 5); m.lathe(3, 1, 6, '4666', 1); m.box(3, 4, 6, 1, 2, 1, 1, 3); });
I('blender', 'Блендер', 'Blender', 'kapp', '🥤', [4, 10, 4], [K.Co('#3a3a40'), K.G('#cfe8ee'), K.A('#63c74d')], m => { m.box(0, 0, 0, 4, 3, 4, 0); m.box(0, 3, 0, 4, 6, 4, 1); m.box(1, 3, 1, 2, 3, 2, 2); m.box(0, 9, 0, 4, 1, 4, 0); });
I('samovar_el', 'Чайник', 'Kettle', 'kapp', '🫖', [7, 7, 5], [K.Cl('#f1ece2'), K.A('#3a5fa8')], m => { m.lathe(3, 0, 2.5, '45554', 0); m.box(2, 5, 2, 2, 1, 1, 1); m.box(5, 2, 2, 2, 1, 1, 0); m.box(6, 3, 2, 1, 1, 1, 0); m.box(0, 1, 2, 1, 3, 1, 1); }, { tag: 'classic' });
I('bread_box', 'Хлебница', 'Bread box', 'dish', '🍞', [10, 6, 6], [K.W('#caa470'), K.D('#a9794d', 'wood')], m => { m.box(0, 0, 0, 10, 3, 6, 0); m.cyl(3, 0, 3, 3, 10, 0, 5, 'x'); m.box(4, 2, 5, 2, 1, 1, 1); });
I('tea_set', 'Чайный сервиз', 'Tea set', 'dish', '🍵', [12, 5, 8], [K.Cl('#f1ece2'), K.A('#3a5fa8'), K.W('#8a5a36')], m => { m.box(0, 0, 0, 12, 1, 8, 2); m.lathe(4, 1, 4, '4442', 0); m.box(6, 2, 4, 2, 1, 1, 0); m.set(1, 2, 4, 1); m.box(3, 2, 2, 2, 1, 1, 1); for (const [x, z] of [[9, 2], [9, 5]]) { m.box(x, 1, z, 2, 1, 2, 0); m.set(x, 1, z, 1); } });
I('cake', 'Торт', 'Cake', 'dish', '🎂', [10, 9, 10], [K.B('#f7d9c4'), K.A('#f77bba'), K.Cl('#f1ece2'), K.Fl('#feae34')], m => { m.cyl(5, 0, 5, 5, 1, 2); m.cyl(5, 1, 5, 4.2, 3, 0); m.cyl(5, 4, 5, 4.2, 1, 1); m.cyl(5, 5, 5, 3, 2, 0, 5); for (const [x, z] of [[3, 3], [6, 3], [3, 6], [6, 6]]) { m.set(x, 7, z, 1); m.set(x, 8, z, 3); } });
I('pizza', 'Пицца', 'Pizza', 'dish', '🍕', [10, 1, 10], [K.B('#e8c9a0'), K.A('#e43b44'), K.D('#fee761')], m => ring(m, 5, 5, 0, 5, 0, 1, (a, b, d) => d > 4 ? [0, 4] : (a * 3 + b * 5) % 5 === 0 ? [1, 4] : [2, 4 + (a + b) % 2]), { cul: 'it' });
I('sushi', 'Суши', 'Sushi', 'dish', '🍣', [12, 3, 6], [K.W('#2e2018'), K.Cl('#f1ece2'), K.A('#f77622'), K.D('#265c42')], m => { m.box(0, 0, 0, 12, 1, 6, 0); for (let x = 1; x < 11; x += 3) { m.box(x, 1, 1, 2, 1, 2, 1); m.box(x, 2, 1, 2, 1, 2, x % 2 ? 2 : 3); m.box(x, 1, 4, 2, 1, 1, 3); } }, { cul: 'jp' });
I('bread_basket', 'Корзина с хлебом', 'Bread basket', 'dish', '🥖', [10, 5, 8], [K.St('#caa470'), K.B('#e8a04a'), K.F('#f1ece2')], m => { m.shell(0, 0, 1, 10, 3, 6, 0); m.del(1, 2, 2, 8, 1, 4); m.box(1, 1, 2, 8, 1, 4, 2); bar(m, 1, 2, 2, 8, 4, 5, 1, 4); bar(m, 2, 2, 5, 8, 3, 3, 1, 5); }, { cul: 'fr' });
I('cheese_board', 'Сырная доска', 'Cheese board', 'dish', '🧀', [10, 3, 7], [K.W('#8a5a36'), K.A('#fee761'), K.D('#f1ece2'), K.Fw('#68386c')], m => { m.box(0, 0, 0, 10, 1, 7, 0); m.fn(1, 1, 1, 4, 2, 4, (i, j, k) => i + j < 4 ? [1, 4] : null); m.cyl(7, 1, 2, 1.6, 1, 2); m.box(5, 1, 5, 2, 1, 1, 3); m.set(8, 1, 5, 3); });
I('wine_set', 'Вино и бокалы', 'Wine and glasses', 'dish', '🍷', [8, 9, 5], [K.G('#2a4a2a'), K.G('#cfe8ee'), K.A('#8f2d2d')], m => { m.lathe(2, 0, 2, '444442222', 0); for (const x of [5, 7]) { m.box(x, 0, 2, 1, 3, 1, 1); m.box(x, 3, 2, 1, 2, 1, 2); m.set(x, 5, 2, 1); } });
I('spice_rack', 'Полка со специями', 'Spice rack', 'dish', '🧂', [14, 9, 3], [K.W('#a9794d'), K.G('#cfe8ee'), K.A('#b8443c'), K.D('#feae34')], m => { m.box(0, 0, 0, 14, 9, 1, 0); for (const y of [0, 4]) { m.box(0, y, 0, 14, 1, 3, 0, 5); for (let x = 1; x < 13; x += 2) { m.box(x, y + 1, 1, 1, 2, 1, 2 + (x >> 1) % 2); m.set(x, y + 3, 1, 1); } } }, { anchor: 'wall' });

// ---------- bathroom ----------
I('bath_claw', 'Ванна', 'Bathtub', 'plumb', '🛁', [18, 14, 36], [K.Cl('#f1ece2'), K.Go('#caa470'), K.Wa('#8fd3e8')], m => { blob(m, [9, 12, 18], [9, 10, 18], .82, (x, y) => y > 12 ? null : [0, 4]); m.fn(2, 10, 3, 14, 1, 30, (i, j, k) => ((i - 6.5) / 7) ** 2 + ((k - 14.5) / 15) ** 2 < .8 ? [2, 4] : null); for (const x of [3, 13]) for (const z of [8, 26]) m.box(x, 0, z, 2, 3, 2, 1); m.box(8, 12, 1, 2, 2, 2, 1); }, { tag: 'classic' });
I('bidet', 'Биде', 'Bidet', 'plumb', '🚽', [9, 8, 12], [K.Cl('#f1ece2'), K.M('#c9c9cf')], m => { m.box(1, 0, 1, 7, 5, 8, 0, 3); m.box(0, 5, 0, 9, 3, 12, 0); m.del(2, 7, 2, 5, 1, 8); m.box(4, 8 - 1, 0, 1, 1, 2, 1); });
I('sink_pedestal', 'Раковина', 'Sink', 'plumb', '🚰', [12, 18, 10], [K.Cl('#f1ece2'), K.M('#c9c9cf')], m => { m.box(4, 0, 2, 4, 14, 4, 0, 3); m.box(0, 14, 0, 12, 4, 10, 0); m.del(2, 16, 2, 8, 2, 6); m.box(5, 18 - 1, 0, 2, 1, 3, 1); }, { anchor: 'wall' });
I('shower_open', 'Душ', 'Shower', 'plumb', '🚿', [16, 44, 16], [K.M('#c9c9cf'), K.B('#f1ece2', 'tile'), K.Wa('#8fd3e8', 0, 0)], m => { m.box(0, 0, 0, 16, 1, 16, 1); m.box(1, 1, 1, 1, 40, 1, 0); m.box(1, 40, 1, 1, 1, 8, 0); m.box(1, 40, 8, 3, 1, 1, 0); m.cyl(4, 39, 8, 3, 1, 0, 5); m.box(1, 18, 2, 1, 2, 1, 0, 2); });
I('dryer', 'Сушилка для белья', 'Drying rack', 'laundry', '👕', [28, 18, 12], [K.M('#c9c9cf'), K.F('#f1ece2'), K.A('#3a5fa8', 'fabric')], m => { for (const z of [0, 11]) { bar(m, 4, 0, z, 23, 16, z, 0, 4); bar(m, 23, 0, z, 4, 16, z, 0, 4); } for (let x = 0; x < 28; x += 3) m.box(x, 17, 0, 1, 1, 12, 0); m.box(3, 12, 2, 1, 5, 8, 1); m.box(12, 10, 1, 1, 7, 9, 2); m.box(21, 13, 3, 1, 4, 6, 1, 5); });
I('ironing_board', 'Гладильная доска', 'Ironing board', 'laundry', '🧺', [8, 18, 28], [K.F('#8fd3e8'), K.M('#c9c9cf'), K.Co('#e43b44')], m => { m.box(0, 16, 0, 8, 1, 28, 0); m.box(1, 16, 26, 6, 1, 2, 0); for (const x of [1, 6]) { bar(m, x, 0, 4, x, 15, 22, 1, 4); bar(m, x, 0, 22, x, 15, 4, 1, 4); } m.box(2, 17, 3, 4, 1, 6, 2); m.box(3, 18 - 1, 4, 2, 1, 4, 2, 3); });
I('vacuum', 'Пылесос', 'Vacuum cleaner', 'laundry', '🧹', [8, 24, 12], [K.Co('#e43b44'), K.D('#3a3a40'), K.M('#c9c9cf')], m => { m.box(0, 0, 6, 8, 2, 6, 1); m.box(3, 2, 6, 2, 20, 2, 2); m.box(2, 4, 2, 4, 10, 4, 0); m.box(2, 22, 5, 4, 2, 3, 1); });
I('mop_bucket', 'Ведро и швабра', 'Mop and bucket', 'laundry', '🪣', [10, 26, 8], [K.Co('#3a5fa8'), K.W('#caa470'), K.F('#f1ece2'), K.Wa('#8fd3e8')], m => { m.lathe(4, 0, 4, '666888', 0); m.cyl(4, 5, 4, 3, 1, 3); bar(m, 4, 5, 4, 8, 25, 4, 1, 4); m.box(3, 3, 3, 3, 3, 3, 2); });
I('bath_shelf', 'Полка для ванной', 'Bathroom shelf', 'bathacc', '🧴', [14, 12, 4], [K.G('#cfe8ee'), K.M('#c9c9cf'), K.A('#f4a6c8'), K.D('#63c74d')], m => { for (const y of [0, 7]) { m.box(0, y, 0, 14, 1, 4, 0); m.box(0, y, 0, 1, 1, 4, 1); m.box(13, y, 0, 1, 1, 4, 1); } m.box(2, 1, 1, 2, 4, 2, 2); m.box(6, 1, 1, 2, 3, 2, 3); m.box(10, 8, 1, 2, 3, 2, 2, 6); m.box(3, 8, 1, 3, 2, 2, 3, 6); }, { anchor: 'wall' });
I('bath_scale', 'Весы', 'Scales', 'bathacc', '⚖️', [7, 1, 7], [K.G('#f1ece2'), K.Sc('#9fd0ff', 'glow')], m => { m.box(0, 0, 0, 7, 1, 7, 0); m.box(2, 0, 5, 3, 1, 1, 1); }, { walk: true });
I('towel_ladder', 'Лестница для полотенец', 'Towel ladder', 'bathacc', '🪜', [12, 36, 8], [K.Bm('#caa470'), K.F('#f1ece2'), K.A('#8fd3e8', 'fabric')], m => { for (const x of [0, 11]) bar(m, x, 0, 7, x, 35, 0, 0, 3); for (let i = 0; i < 4; i++) m.box(1, 6 + i * 8, 6 - i * 2 + (i > 2 ? 1 : 0), 10, 1, 1, 0); m.box(2, 9, 4, 8, 6, 1, 1); m.box(3, 18, 2, 6, 5, 1, 2); }, { anchor: 'wall' });
I('hamper', 'Корзина для белья', 'Laundry basket', 'laundry', '🧺', [10, 14, 10], [K.St('#caa470'), K.F('#f1ece2')], m => { m.lathe(5, 0, 5, '8899aaaaaaaaa', 0); m.cyl(5, 13, 5, 4, 1, 1); }, { tag: 'wicker' });

// ---------- light ----------
// a lamp on a stem: slots 0 shade (glows), 1 stem
const SH = (c, c2) => [K.L(c || '#ffe9a8'), K.M(c2 || '#caa470')];
I('lamp_tripod', 'Торшер', 'Floor lamp', 'lfloor', '💡', [14, 34, 14], [K.L('#ffe9a8'), K.W('#caa470')], m => { for (const [x, z] of [[1, 2], [12, 2], [7, 12]]) bar(m, x, 0, z, 7, 22, 7, 1, 4); m.lathe(7, 22, 7, 'cccbbaa99888', 0); }, { tag: 'sc', cul: 'sc' });
I('lamp_globe', 'Торшер', 'Floor lamp', 'lfloor', '💡', [10, 36, 10], SH('#fff7e0', '#1b1b1f'), m => { m.cyl(5, 0, 5, 4, 1, 1); m.box(4, 1, 4, 2, 25, 2, 1); blob(m, [5, 31, 5], [5, 5, 5], 0, () => [0, 5]); }, { tag: 'modern' });
I('lamp_paper', 'Бумажный фонарь', 'Paper lantern', 'lfloor', '🏮', [12, 22, 12], [K.L('#fff2d0'), K.W('#2e2018')], m => { m.box(1, 0, 1, 10, 1, 10, 1); m.lathe(6, 1, 6, 'acccccccccccccccccca', 0); for (let y = 4; y < 20; y += 4) ring(m, 6, 6, 5.2, 6.2, y, 1, () => [1, 4]); m.box(3, 21, 3, 6, 1, 6, 1); }, { cul: 'jp' });
I('lamp_bedside', 'Настольная лампа', 'Table lamp', 'lfloor', '💡', [8, 14, 8], [K.L('#ffe9a8'), K.Cl('#3a5fa8')], m => { m.lathe(4, 0, 4, '4466442', 1); m.lathe(4, 7, 4, '8887766', 0); }, { tag: 'classic' });
I('lamp_banker', 'Настольная лампа', 'Table lamp', 'lfloor', '💡', [10, 10, 6], [K.L('#63c74d'), K.Go('#caa470')], m => { m.cyl(7.5, 0, 3, 2.5, 10, 0, 4, 'x'); m.del(0, 5, 0, 10, 2, 6); m.del(1, 7, 1, 8, 1, 4); m.box(2, 0, 1, 6, 1, 4, 1); m.box(4, 1, 2, 2, 7, 2, 1); }, { tag: 'gb', cul: 'gb' });
I('candelabra', 'Канделябр', 'Candelabra', 'lfloor', '🕯️', [14, 16, 4], [K.Go('#caa470'), K.Pa('#f1ece2'), K.Fl('#ffb03a')], m => { m.cyl(7, 0, 2, 2, 1, 0); m.box(6, 1, 1, 2, 9, 2, 0); m.box(1, 9, 1, 12, 1, 2, 0); for (const x of [1, 6, 11]) { m.box(x, 10, 1, 2, 1, 2, 0, 5); m.box(x, 11, 1, 2, 3, 2, 1); m.box(x, 14, 1, 1, 2, 1, 2); } }, { tag: 'classic' });
I('lamp_salt', 'Соляная лампа', 'Salt lamp', 'lfloor', '🧂', [8, 10, 8], [K.L('#ff9a5a'), K.W('#4a3324')], m => { m.cyl(4, 0, 4, 4, 2, 1); m.lathe(4, 2, 4, '66665442', 0); });
I('lamp_ring', 'Люстра-кольцо', 'Ring chandelier', 'lceil', '⭕', [28, 12, 28], [K.L('#fff7e0'), K.M('#1b1b1f')], m => { ring(m, 14, 14, 11.5, 14, 0, 2, () => [1, 4]); ring(m, 14, 14, 12, 13.4, 0, 1, () => [0, 5]); for (const [x, z] of [[1, 13], [26, 13], [13, 1], [13, 26]]) bar(m, x, 2, z, 13, 11, 13, 1, 3); m.box(12, 11, 12, 3, 1, 3, 1); }, { anchor: 'ceil', tag: 'modern' });
I('lamp_wicker', 'Плетёный абажур', 'Wicker pendant', 'lceil', '🧺', [16, 20, 16], [K.St('#caa470'), K.L('#ffe9a8')], m => { m.box(7, 12, 7, 2, 8, 2, 0, 2); for (let y = 0; y < 12; y++) { const r = 8 - Math.abs(y - 3) * .55; ring(m, 8, 8, r - 1.1, r, y, 1, (a, b) => (a + b + y) % 2 ? [0, 4] : null); } m.box(7, 4, 7, 2, 3, 2, 1); }, { anchor: 'ceil', tag: 'wicker' });
I('lamp_tiffany', 'Витражная лампа', 'Stained glass lamp', 'lceil', '🌈', [16, 14, 16], [K.L('#feae34'), K.A('#e43b44', 'glow'), K.D('#3e8948', 'glow'), K.M('#4a3324')], m => { m.box(7, 6, 7, 2, 8, 2, 3); for (let y = 0; y < 6; y++) { const r = 8 - y * 1.1; ring(m, 8, 8, Math.max(0, r - 1.6), r, y, 1, (a, b, d, an) => [[0, 1, 0, 2][Math.floor((an + 3.2) * 2.5 + y) % 4], 4]); } }, { anchor: 'ceil', tag: 'classic' });
I('star_lamp', 'Звезда-светильник', 'Star lantern', 'lceil', '⭐', [14, 22, 4], [K.L('#fff2c0'), K.Ro('#f1ece2')], m => { m.box(6, 14, 1, 1, 8, 1, 1); m.fn(0, 0, 0, 14, 14, 3, (i, j, k) => { const a = Math.atan2(j - 6.5, i - 6.5), r = Math.hypot(i - 6.5, j - 6.5); return r < 3 + 3.8 * Math.abs(Math.cos(a * 2.5 + .8)) ** 2 && (k === 1 || r < 4) ? [0, 4 + (k === 1 ? 1 : 0)] : null; }); }, { anchor: 'ceil', cul: 'sc' });
I('sconce_torch', 'Факел', 'Torch', 'lwall', '🔥', [4, 14, 6], [K.W('#4a3324'), K.M('#3a3a40'), K.Fl('#ff8a2a')], m => { m.box(1, 2, 0, 2, 2, 3, 1); bar(m, 1, 0, 2, 1, 8, 4, 0, 4, 2); m.box(0, 9, 3, 4, 1, 3, 1); m.part({ t: 'bob', d: [0, .6, 0], period: .5 }, () => { m.box(1, 10, 4, 2, 3, 2, 2); m.set(1, 13, 4, 2); }); }, { anchor: 'wall' });
I('sconce_candle', 'Бра', 'Wall sconce', 'lwall', '🕯️', [8, 12, 4], [K.Go('#caa470'), K.Pa('#f1ece2'), K.Fl('#ffb03a')], m => { m.box(3, 0, 0, 2, 8, 1, 0); m.box(1, 3, 1, 6, 1, 2, 0); for (const x of [1, 6]) { m.box(x, 4, 2, 1, 4, 1, 1); m.set(x, 8, 2, 2); } }, { anchor: 'wall', tag: 'classic' });
I('led_strip', 'Световая панель', 'Light panel', 'lwall', '🟦', [24, 12, 1], [K.L('#2ce8f5'), K.A('#f77bba', 'glow'), K.D('#feae34', 'glow')], m => { for (let x = 0; x < 24; x += 6) for (let y = 0; y < 12; y += 6) m.fn(x, y, 0, 6, 6, 1, (i, j) => Math.abs(i - 2.5) + Math.abs(j - 2.5) < 4 ? [((x + y) / 6) % 3, 4] : null); }, { anchor: 'wall', tag: 'modern' });
I('string_bulbs', 'Гирлянда лампочек', 'String lights', 'lwall', '💡', [44, 8, 2], [K.L('#fff2c0'), K.Ro('#1b1b1f')], m => { for (let x = 0; x < 44; x++) { const y = 7 - Math.round(4 * Math.sin(x / 43 * Math.PI)); m.set(x, y, 0, 1); if (x % 5 === 2) { m.box(x, y - 2, 0, 1, 2, 2, 0); } } }, { anchor: 'wall' });
I('tiki_torch', 'Садовый факел', 'Garden torch', 'lout', '🔥', [4, 34, 4], [K.Bm('#caa470'), K.Fl('#ff8a2a')], m => { m.box(1, 0, 1, 2, 28, 2, 0); m.box(0, 28, 0, 4, 3, 4, 0, 3); m.part({ t: 'bob', d: [0, .6, 0], period: .6 }, () => { m.box(1, 31, 1, 2, 2, 2, 1); m.set(1, 33, 2, 1); }); }, { cul: 'oc' });
I('bollard_light', 'Садовый светильник', 'Path light', 'lout', '💡', [4, 12, 4], [K.M('#3a3a40'), K.L('#fff2c0')], m => { m.box(1, 0, 1, 2, 8, 2, 0); m.box(0, 8, 0, 4, 2, 4, 1); m.box(0, 10, 0, 4, 1, 4, 0); m.box(1, 11, 1, 2, 1, 2, 0); });
I('lamp_post_old', 'Уличный фонарь', 'Street lamp', 'lout', '🏮', [12, 60, 12], [K.M('#1b1b1f'), K.L('#fff2c0')], m => { m.lathe(6, 0, 6, '8664', 0); m.box(5, 4, 5, 2, 42, 2, 0); m.box(2, 40, 5, 8, 1, 2, 0); m.lathe(6, 46, 6, '46', 0); m.lathe(6, 48, 6, '6788888', 1); m.lathe(6, 55, 6, 'a8642', 0); }, { tag: 'classic' });
I('flood_light', 'Прожектор', 'Floodlight', 'lout', '🔦', [8, 10, 8], [K.M('#3a3a40'), K.L('#ffffff')], m => { m.box(1, 0, 2, 6, 1, 4, 0); m.box(3, 1, 3, 2, 3, 2, 0); m.box(0, 4, 2, 8, 6, 4, 0); m.box(1, 5, 6, 6, 4, 1, 1); });

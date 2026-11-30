import { item } from '../dsl.mjs';

// a ring/disc in the xz plane: f(a, b, d, angle) → [slot, shade] | null
const ring = (m, cx, cz, r0, r1, y, h, f) => {
  for (let a = Math.floor(cx - r1); a <= Math.ceil(cx + r1); a++) for (let b = Math.floor(cz - r1); b <= Math.ceil(cz + r1); b++) {
    const d = Math.hypot(a + .5 - cx, b + .5 - cz); if (d > r1 || d < r0) continue;
    const r = f(a, b, d, Math.atan2(b + .5 - cz, a + .5 - cx)); if (r) m.box(a, y, b, 1, h, 1, r[0], r[1]);
  }
};
// a segment in the yz plane (a bar w wide along x, with a t×t section)
const line = (m, x, w, y0, z0, y1, z1, slot, shade, t = 1) => {
  const n = Math.max(Math.abs(y1 - y0), Math.abs(z1 - z0));
  for (let i = 0; i <= n; i++) m.box(x, Math.round(y0 + (y1 - y0) * i / n), Math.round(z0 + (z1 - z0) * i / n), w, t, t, slot, shade);
};
// an ellipsoid (may be hollow: inner — fraction of the radius), clipped by the item size
const blob = (m, c, r, inner, f) => {
  const S = m.meta.size, lo = i => Math.max(0, Math.floor(c[i] - r[i])), hi = i => Math.min(S[i] - 1, Math.ceil(c[i] + r[i]));
  for (let y = lo(1); y <= hi(1); y++) for (let z = lo(2); z <= hi(2); z++) for (let x = lo(0); x <= hi(0); x++) {
    const d = ((x + .5 - c[0]) / r[0]) ** 2 + ((y + .5 - c[1]) / r[1]) ** 2 + ((z + .5 - c[2]) / r[2]) ** 2;
    if (d <= 1 && d >= inner * inner) { const v = f(x, y, z, d); if (v) m.set(x, y, z, v[0], v[1]); }
  }
};

// ---------- garden furniture ----------
item('garden_table', { name: 'Садовый стол', cat: 'garden', emoji: '🪵', size: [24, 15, 24], slots: [['Столешница', '#a47b52', 'wood'], ['Каркас', '#3a3a40', 'metal']] }, m => {
  m.legs(4, 0, 4, 16, 16, 13, 1, 4, 1);
  for (const y of [6, 12]) { m.box(4, y, 4, 16, 1, 1, 1, 3); m.box(4, y, 19, 16, 1, 1, 1, 3); m.box(4, y, 4, 1, 1, 16, 1, 3); m.box(19, y, 4, 1, 1, 16, 1, 3); }
  ring(m, 12, 12, 0, 11.9, 13, 2, a => [0, a % 4 < 2 ? 4 : 5]); m.cyl(12, 14, 12, 1.2, 1, 1, 2);
});
item('garden_chair', { name: 'Садовый стул', cat: 'garden', emoji: '🪑', size: [10, 18, 10], sit: [[5, 9, 5]], slots: [['Рейки', '#a47b52', 'wood'], ['Каркас', '#3a3a40', 'metal']] }, m => {
  m.legs(0, 0, 0, 10, 10, 8, 1, 4, 1); for (let i = 0; i < 5; i++) m.box(0, 8, i * 2, 10, 1, 2, 0, i % 2 ? 4 : 5);
  m.box(0, 9, 0, 1, 9, 1, 1); m.box(9, 9, 0, 1, 9, 1, 1); m.box(1, 11, 0, 8, 2, 1, 0); m.box(1, 14, 0, 8, 2, 1, 0, 5); m.box(1, 17, 0, 8, 1, 1, 0);
  m.box(0, 12, 1, 1, 1, 9, 1); m.box(9, 12, 1, 1, 1, 9, 1); m.box(0, 9, 9, 1, 3, 1, 1); m.box(9, 9, 9, 1, 3, 1, 1);
});
item('picnic_table', { name: 'Стол для пикника', cat: 'garden', emoji: '🧺', size: [32, 15, 28], sit: [[9, 9, 2], [23, 9, 2], [9, 9, 26, 2], [23, 9, 26, 2]], slots: [['Доски', '#b98a5a', 'wood'], ['Каркас', '#7a5638', 'wood']] }, m => {
  for (const x of [3, 27]) { line(m, x, 2, 0, 3, 11, 9, 1, 4, 2); line(m, x, 2, 0, 23, 11, 17, 1, 4, 2); m.box(x, 12, 8, 2, 1, 12, 1); m.box(x, 7, 0, 2, 1, 28, 1); }
  m.box(5, 9, 13, 22, 1, 2, 1, 3);
  for (let i = 0; i < 4; i++) m.box(0, 13, 8 + i * 3, 32, 2, 3, 0, i % 2 ? 4 : 5);
  m.box(0, 8, 0, 32, 1, 2, 0); m.box(0, 8, 2, 32, 1, 2, 0, 5); m.box(0, 8, 24, 32, 1, 2, 0, 5); m.box(0, 8, 26, 32, 1, 2, 0);
});
item('parasol', { name: 'Зонт от солнца', cat: 'garden', emoji: '⛱️', size: [36, 48, 36], slots: [['Купол', '#e8564a', 'fabric'], ['Полосы', '#f4efe2', 'fabric'], ['Стойка', '#8a6a4a', 'wood'], ['Основание', '#8a8f96', 'concrete']] }, m => {
  m.cyl(18, 0, 18, 4.9, 2, 3); m.cyl(18, 2, 18, 2.2, 1, 3, 3); m.box(17, 2, 17, 2, 45, 2, 2);
  const sec = an => Math.floor((an + Math.PI) / (Math.PI / 4) + .5) % 2;
  ring(m, 18, 18, 16.6, 17.9, 39, 1, (a, b, d, an) => [sec(an), 3]);
  for (let j = 0; j < 8; j++) { const r = 17.9 - j * 2.3; ring(m, 18, 18, Math.max(0, r - 3.4), r, 40 + j, 1, (a, b, d, an) => [sec(an), d > r - 1.2 ? 4 : 5]); }
});

// ---------- fire ----------
item('bbq_grill', { name: 'Мангал-гриль', cat: 'garden', emoji: '🍖', size: [16, 18, 16], slots: [['Чаша', '#b8332a', 'metal'], ['Ножки', '#3a3a40', 'metal'], ['Ручки', '#a47b52', 'wood'], ['Угли', '#3a2a24', 'stone', 0], ['Жар', '#ff7a2a', 'glow', 0], ['Пламя', '#ff8a2a', 'flame', 0]] }, m => {
  m.box(4, 0, 5, 1, 10, 1, 1); m.box(11, 0, 5, 1, 10, 1, 1); m.box(7, 0, 11, 2, 10, 1, 1); m.box(4, 4, 5, 8, 1, 1, 1, 3);
  m.box(3, 0, 4, 1, 3, 3, 1, 2); m.box(12, 0, 4, 1, 3, 3, 1, 2);
  [3, 5, 6.4, 7.2, 7.7].forEach((r, i) => m.cyl(8, 9 + i, 8, r, 1, 0, i === 4 ? 5 : 4));
  ring(m, 8, 8, 0, 6.6, 13, 1, (a, b) => (a * 7 + b * 13) % 5 === 0 ? [4, 4] : [3, 4 + ((a + b) % 2)]);
  ring(m, 8, 8, 0, 6.6, 14, 1, a => a % 2 === 0 ? [1, 5] : null);
  m.box(0, 12, 7, 1, 1, 2, 2); m.box(15, 12, 7, 1, 1, 2, 2);
  const SP = [[5, 7], [9, 9], [11, 6], [7, 5], [11, 10], [5, 10]], HH = [[2, 3, 1, 2, 2, 1], [3, 2, 2, 1, 3, 2], [1, 2, 3, 2, 1, 3]];
  HH.forEach((hs, i) => m.part({ t: 'frames', n: 3, i, fps: 6 }, () => SP.forEach(([x, z], k) => m.box(x, 15, z, 1, hs[k], 1, 5, 4 + (k % 2)))));
});
item('fire_pit', { name: 'Костровище', cat: 'garden', emoji: '🔥', size: [20, 10, 20], slots: [['Камни', '#8a8580', 'stone'], ['Дрова', '#6b4a2e', 'wood'], ['Зола', '#3a3230', 'dirt', 0], ['Пламя', '#ff8a2a', 'flame', 0]] }, m => {
  ring(m, 10, 10, 6.5, 9.6, 0, 3, (a, b, d, an) => [0, 3 + Math.floor((an + Math.PI) * 5 / Math.PI) % 3]);
  ring(m, 10, 10, 0, 6.5, 0, 1, () => [2, 4]);
  m.box(5, 1, 9, 10, 2, 2, 1); m.box(9, 1, 5, 2, 2, 10, 1, 3); m.box(6, 1, 6, 2, 1, 2, 1, 5); m.box(12, 1, 12, 2, 1, 2, 1, 5);
  [0, 1, 2].forEach(i => m.part({ t: 'frames', n: 3, i, fps: 6 }, () => {
    for (let dx = -2; dx <= 1; dx++) for (let dz = -2; dz <= 1; dz++) {
      const c = Math.abs(dx + .5) + Math.abs(dz + .5), y0 = c === 3 ? 1 : 3, h = Math.min(10 - y0, 8 - 2 * c + ((dx * 3 + dz * 5 + i * 7 + 20) % 3) - 1);
      if (h > 0) m.box(10 + dx, y0, 10 + dz, 1, h, 1, 3, c < 2 ? 6 : c < 3 ? 5 : 4);
    }
  }));
});

// ---------- playground ----------
item('swing_set', { name: 'Качели', cat: 'garden', emoji: '🎠', size: [40, 44, 24], sit: [[12, 10, 11.5, 0, 1, 4], [28, 10, 11.5, 0, 1, 4]], slots: [['Каркас', '#b8443c', 'metal'], ['Сиденья', '#f6c84a', 'plain'], ['Цепи', '#8a8f96', 'metal']] }, m => {
  for (const x of [0, 38]) { line(m, x, 2, 0, 0, 41, 11, 0, 4, 2); line(m, x, 2, 0, 22, 41, 11, 0, 4, 2); m.box(x, 14, 5, 2, 1, 14, 0, 3); }
  m.box(0, 42, 11, 40, 2, 2, 0);
  [[8, 2.6, .35], [24, 2.9, .28]].forEach(([x, period, amp]) => m.part({ t: 'swing', axis: 'x', p: [x + 4, 42, 11.5], amp, period }, () => {
    m.box(x, 10, 11, 1, 32, 1, 2); m.box(x + 7, 10, 11, 1, 32, 1, 2); m.box(x, 8, 9, 8, 2, 5, 1); m.box(x + 1, 9, 9, 6, 1, 5, 1, 5);
  }));
});
item('slide', { name: 'Горка', cat: 'garden', emoji: '🎢', size: [12, 30, 48], slots: [['Скат', '#f6c84a', 'plain'], ['Каркас', '#d8443c', 'metal'], ['Ступени', '#4a8fe8', 'plain']] }, m => {
  for (const x of [0, 11]) for (const z of [6, 13]) m.box(x, 0, z, 1, 30, 1, 1);
  m.box(0, 22, 6, 12, 1, 8, 2); for (const x of [0, 11]) { m.box(x, 28, 6, 1, 1, 8, 1); m.box(x, 25, 6, 1, 1, 8, 1, 3); }
  for (const x of [1, 10]) line(m, x, 1, 0, 0, 22, 5, 1, 3);
  for (let y = 3; y < 22; y += 4) m.box(2, y, Math.round(5 * y / 22), 8, 1, 1, 2);
  for (let z = 14; z < 48; z++) { const y = Math.max(2, Math.round(22 - (z - 14) * 20 / 30)); m.box(1, y - 1, z, 10, 2, 1, 0); m.box(0, y - 1, z, 1, 4, 1, 0, 3); m.box(11, y - 1, z, 1, 4, 1, 0, 3); }
  for (const x of [1, 10]) { m.box(x, 0, 28, 1, 12, 1, 1, 3); m.box(x, 0, 45, 1, 1, 1, 1, 3); }
});
item('sandbox', { name: 'Песочница', cat: 'garden', emoji: '🏖️', size: [32, 6, 32], slots: [['Бортики', '#c98a4a', 'wood'], ['Песок', '#e8d49a', 'sand'], ['Ведёрко', '#d8443c', 'plain'], ['Лопатка', '#4a8fe8', 'plain']] }, m => {
  m.box(0, 0, 0, 32, 4, 32, 0); m.del(2, 1, 2, 28, 3, 28); m.box(2, 1, 2, 28, 2, 28, 1);
  m.ell(12, 3, 14, 5, 2.2, 5, 1, 5); m.ell(22, 3, 9, 3, 1.6, 3, 1, 5);
  for (let i = 0; i < 6; i++) for (let k = 0; k < 6 - i; k++) for (const [fx, fz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) m.set(fx ? 31 - i : i, 4, fz ? 31 - k : k, 0, 5);
  m.cyl(21, 3, 20, 1.9, 3, 2); m.cyl(21, 5, 20, 1.9, 1, 2, 5); m.box(15, 3, 22, 1, 1, 5, 3); m.box(14, 3, 27, 3, 1, 2, 3);
});
item('trampoline', { name: 'Батут', cat: 'garden', emoji: '🤸', size: [36, 13, 36], slots: [['Мат', '#22242a', 'fabric'], ['Обкладка', '#3f7fd8', 'plain'], ['Каркас', '#b9bcc4', 'metal']] }, m => {
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; m.box(Math.floor(18 + 16.6 * Math.cos(a)), 0, Math.floor(18 + 16.6 * Math.sin(a)), 1, 11, 1, 2); }
  ring(m, 18, 18, 16.4, 17.9, 10, 1, () => [2, 3]);
  ring(m, 18, 18, 0, 14, 11, 1, (a, b, d) => [0, d < 3 ? 6 : 4]);
  ring(m, 18, 18, 14, 17.9, 11, 2, (a, b, d, an) => [1, Math.floor((an + Math.PI) * 6 / Math.PI) % 2 ? 4 : 5]);
});

// ---------- plants and decor ----------
item('flower_pot_big', { name: 'Вазон с цветами', cat: 'garden', emoji: '🌺', size: [14, 20, 14], slots: [['Горшок', '#c9704a', 'plain'], ['Листья', '#3f9a4a', 'leaves'], ['Цветы', '#f27ba0', 'plain'], ['Земля', '#5a4030', 'dirt', 0]] }, m => {
  for (let y = 0; y < 8; y++) m.cyl(7, y, 7, 3.9 + y * .25, 1, 0, y === 0 ? 3 : 4);
  m.cyl(7, 8, 7, 6.2, 1, 0, 5); m.cyl(7, 8, 7, 5, 1, 3);
  blob(m, [7, 14, 7], [6.6, 5.6, 6.6], 0, (x, y, z, d) => d > .62 && (x * 7 + y * 11 + z * 13) % 9 === 0 ? [2, 4 + (x + z) % 2] : [1, d > .8 ? 4 : 3]);
});
item('planter_box', { name: 'Ящик с цветами', cat: 'garden', emoji: '🌷', size: [28, 13, 8], slots: [['Ящик', '#a47b52', 'wood'], ['Цветы', '#e8564a', 'plain'], ['Цветы 2', '#f6d24a', 'plain'], ['Листья', '#3f9a4a', 'leaves', 0], ['Земля', '#5a4030', 'dirt', 0]] }, m => {
  for (let j = 0; j < 3; j++) m.box(0, j * 2, 0, 28, 2, 8, 0, 3 + j); m.legs(0, 0, 0, 28, 8, 6, 0, 2, 1); m.box(1, 5, 1, 26, 1, 6, 4);
  m.fn(1, 6, 1, 26, 2, 6, (i, j, k) => (i * 5 + k * 3 + j) % 3 ? [3, 3 + (i + k) % 2] : null);
  for (let x = 2, n = 0; x < 27; x += 3, n++) {
    const z = 2 + (n % 2) * 3, h = 2 + (n * 2) % 3, c = 1 + n % 2;
    m.box(x, 6, z, 1, h + 1, 1, 3, 5); m.box(x, 7 + h, z, 1, 2, 1, c); m.set(x - 1, 7 + h, z, c, 5); m.set(x + 1, 7 + h, z, c, 5);
  }
});
item('garden_gnome', { name: 'Садовый гном', cat: 'garden', emoji: '🧙', size: [6, 13, 4], slots: [['Колпак', '#d8443c', 'plain'], ['Кафтан', '#3f7fc4', 'plain'], ['Борода', '#f4f4f0', 'plain'], ['Лицо', '#f0c8a0', 'plain', 0], ['Сапоги', '#3a2a1e', 'plain', 0]] }, m => {
  m.box(1, 0, 1, 2, 1, 3, 4); m.box(3, 0, 1, 2, 1, 3, 4);
  m.box(1, 1, 0, 4, 4, 3, 1); m.box(1, 2, 0, 4, 1, 3, 4); m.box(0, 2, 1, 1, 3, 1, 1, 3); m.box(5, 2, 1, 1, 3, 1, 1, 3); m.set(0, 2, 1, 3); m.set(5, 2, 1, 3);
  m.box(1, 5, 0, 4, 3, 3, 3); m.box(1, 3, 3, 4, 3, 1, 2); m.box(2, 2, 3, 2, 1, 1, 2); m.box(2, 6, 3, 2, 1, 1, 3, 3); m.set(1, 7, 2, 4); m.set(4, 7, 2, 4);
  m.box(0, 8, 0, 6, 1, 4, 0, 3); m.box(1, 9, 0, 4, 2, 3, 0); m.box(2, 11, 0, 2, 1, 3, 0, 5); m.box(2, 12, 1, 2, 1, 1, 0, 5);
});
item('fountain', { name: 'Фонтан', cat: 'garden', emoji: '⛲', size: [28, 23, 28], slots: [['Камень', '#b0aaa0', 'stone'], ['Вода', '#6fc7e8', 'water']] }, m => {
  ring(m, 14, 14, 11.5, 13.9, 0, 4, () => [0, 4]); ring(m, 14, 14, 11.5, 13.9, 4, 1, () => [0, 5]);
  ring(m, 14, 14, 0, 11.5, 0, 1, () => [0, 3]); ring(m, 14, 14, 0, 11.5, 1, 3, () => [1, 4]);
  m.cyl(14, 1, 14, 3.2, 2, 0, 3); m.cyl(14, 1, 14, 2.2, 11, 0); m.cyl(14, 12, 14, 4.4, 1, 0, 3);
  m.cyl(14, 13, 14, 6.6, 1, 0); ring(m, 14, 14, 5.4, 6.6, 14, 1, () => [0, 5]); ring(m, 14, 14, 0, 5.4, 14, 1, () => [1, 5]);
  m.cyl(14, 14, 14, 1.4, 4, 0); m.cyl(14, 18, 14, 2.2, 1, 0, 5);
  m.part({ t: 'bob', d: [0, 1, 0], period: 1.2 }, () => m.box(13, 20, 13, 2, 3, 2, 1, 6));
  [0, 1].forEach(i => m.part({ t: 'frames', n: 2, i, fps: 5 }, () => { for (const [x, z] of [[7, 13], [20, 14], [13, 20], [14, 7]]) for (let y = 4 + i; y < 13; y += 2) m.set(x, y, z, 1, 6); }));
});
item('mailbox', { name: 'Почтовый ящик', cat: 'garden', emoji: '📬', size: [7, 24, 10], slots: [['Ящик', '#3f7fc4', 'metal'], ['Столбик', '#8a6a4a', 'wood'], ['Флажок', '#d8443c', 'plain']] }, m => {
  m.box(2, 0, 4, 2, 18, 2, 1); m.box(1, 17, 3, 4, 1, 4, 1, 3);
  m.box(0, 18, 0, 6, 4, 10, 0); m.box(1, 22, 0, 4, 1, 10, 0); m.box(2, 23, 0, 2, 1, 10, 0, 5);
  m.box(1, 19, 9, 4, 3, 1, 0, 5); m.box(1, 21, 9, 4, 1, 1, 0, 2); m.box(6, 19, 3, 1, 5, 1, 2, 3); m.box(6, 22, 3, 1, 2, 3, 2);
});
item('dog_house', { name: 'Собачья будка', cat: 'garden', emoji: '🐶', size: [20, 22, 24], slots: [['Стены', '#c98a5a', 'siding'], ['Крыша', '#8a3a2e', 'roof'], ['Табличка', '#f1ece2', 'plain']] }, m => {
  m.shell(2, 0, 2, 16, 12, 20, 0, 4, 1); m.box(3, 1, 3, 14, 10, 1, 0, 2);
  for (let j = 1; j <= 7; j++) { m.box(j + 2, 11 + j, 2, 16 - 2 * j, 1, 1, 0); m.box(j + 2, 11 + j, 21, 16 - 2 * j, 1, 1, 0); }
  for (let j = 0; j < 10; j++) { m.box(j, 11 + j, 0, 2, 1, 24, 1, j % 2 ? 4 : 5); m.box(18 - j, 11 + j, 0, 2, 1, 24, 1, j % 2 ? 4 : 5); }
  m.box(9, 21, 0, 2, 1, 24, 1, 3);
  m.del(7, 1, 21, 6, 8, 1); m.box(7, 8, 21, 1, 1, 1, 0); m.box(12, 8, 21, 1, 1, 1, 0); m.box(8, 10, 22, 4, 2, 1, 2);
});
item('wheelbarrow', { name: 'Тачка', cat: 'garden', emoji: '🛒', size: [8, 10, 25], slots: [['Кузов', '#4a9a5a', 'metal'], ['Рама', '#3a3a40', 'metal'], ['Колесо', '#22242a', 'plain'], ['Земля', '#5a4030', 'dirt', 0]] }, m => {
  m.box(0, 5, 6, 8, 5, 13, 0); m.del(1, 6, 7, 6, 4, 11); m.del(0, 5, 17, 8, 1, 2); m.box(1, 6, 7, 6, 3, 11, 3); m.ell(4, 8.5, 12, 2.9, 1.4, 4, 3, 5);
  m.cyl(3, 3, 22, 3, 2, 2, 4, 'x'); m.box(2, 3, 17, 1, 2, 6, 1); m.box(5, 3, 17, 1, 2, 6, 1);
  m.box(0, 8, 0, 1, 1, 6, 1); m.box(7, 8, 0, 1, 1, 6, 1); m.box(0, 8, 0, 1, 1, 2, 2); m.box(7, 8, 0, 1, 1, 2, 2);
  m.box(0, 0, 8, 1, 5, 1, 1); m.box(7, 0, 8, 1, 5, 1, 1); m.box(0, 0, 8, 8, 1, 1, 1, 3);
});
item('pinwheel', { name: 'Вертушка', cat: 'garden', emoji: '🎡', size: [9, 20, 3], slots: [['Лопасти', '#e8564a', 'plain'], ['Лопасти 2', '#f6d24a', 'plain'], ['Палочка', '#8a6a4a', 'wood']] }, m => {
  m.box(4, 0, 0, 1, 16, 1, 2);
  m.part({ t: 'spin', axis: 'z', p: [4.5, 15.5, 1.5], speed: 5 }, () => {
    let pts = []; for (let dy = 1; dy <= 4; dy++) for (let dx = 0; dx < dy; dx++) pts.push([dx, dy]);
    for (let q = 0; q < 4; q++) { for (const [dx, dy] of pts) m.set(4 + dx, 15 + dy, 1, q % 2, dx === 0 || dy === 0 ? 3 : 4); pts = pts.map(([dx, dy]) => [dy, -dx]); }
    m.set(4, 15, 1, 2, 2); m.set(4, 15, 2, 2, 5);
  });
});
item('flag_pole', { name: 'Флагшток', cat: 'garden', emoji: '🚩', size: [18, 60, 4], slots: [['Флагшток', '#c9ccd2', 'metal'], ['Флаг', '#3f7fc4', 'fabric'], ['Эмблема', '#f6d24a', 'fabric']] }, m => {
  m.cyl(2, 0, 2, 1.9, 2, 0, 3); m.box(1, 2, 1, 2, 56, 2, 0); m.box(1, 58, 1, 2, 2, 2, 0, 6);
  m.part({ t: 'swing', axis: 'y', p: [3, 0, 2], amp: .18, period: 2.4 }, () => {
    m.box(3, 46, 1, 15, 10, 1, 1); m.box(3, 46, 1, 15, 2, 1, 2); m.cyl(10.5, 1, 52, 2.6, 1, 2, 5, 'z');
  });
});
item('garden_tree', { name: 'Яблоня', cat: 'garden', emoji: '🌳', size: [26, 43, 24], slots: [['Листва', '#4f9a3c', 'leaves'], ['Ствол', '#6b4a2e', 'wood'], ['Яблоки', '#e43b44', 'plain']] }, m => {
  m.cyl(13, 0, 12, 3.4, 2, 1, 3); m.cyl(13, 2, 12, 2.4, 19, 1); m.box(9, 16, 11, 4, 2, 2, 1, 3); m.box(15, 17, 12, 4, 2, 2, 1, 3);
  const leaf = (x, y, z, d) => d > .8 && (x * 7 + y * 13 + z * 5) % 37 === 0 ? [2, 4] : [0, 3 + (x * 3 + y * 5 + z * 7) % 3];
  blob(m, [13, 30, 12], [12.5, 12, 12.5], .72, leaf); blob(m, [6, 24, 8], [6, 5.5, 6], .6, leaf); blob(m, [20, 26, 17], [6.5, 6, 6.5], .6, leaf); blob(m, [14, 36, 11], [8, 7, 8], .6, leaf);
});
item('bush', { name: 'Куст', cat: 'garden', emoji: '🌳', size: [16, 11, 16], slots: [['Листва', '#4a9440', 'leaves'], ['Цветы', '#ffffff', 'plain']] }, m => {
  blob(m, [8, 4.5, 8], [7.9, 7, 7.9], 0, (x, y, z, d) => d > .7 && (x * 7 + y * 13 + z * 5) % 17 === 0 ? [1, 4] : [0, 3 + (x * 3 + y * 5 + z * 7) % 3]);
});
item('hedge', { name: 'Живая изгородь', cat: 'garden', emoji: '🌲', size: [20, 16, 8], slots: [['Листва', '#3f8a3a', 'leaves'], ['Ягоды', '#e43b44', 'plain']] }, m => {
  m.fn(0, 0, 0, 20, 16, 8, (i, j, k) => {
    const e = Math.min(k, 7 - k); if (j === 15 && e < 2 || j === 14 && e < 1) return null;
    return (e === 0 || j > 13) && (i * 7 + j * 13 + k * 5) % 29 === 0 ? [1, 4] : [0, 3 + (i * 3 + j * 5 + k * 7) % 3];
  });
});
item('stepping_stone', { name: 'Камень для дорожки', cat: 'garden', emoji: '🪨', size: [10, 1, 10], walk: true, slots: [['Камень', '#9a958e', 'stone'], ['Мох', '#62b046', 'grass']] }, m => {
  ring(m, 5, 5, 0, 4.9, 0, 1, (a, b, d) => d > 4.2 && (a * 7 + b * 3) % 5 === 0 ? null : (a * 7 + b * 5) % 13 === 0 ? [1, 4] : [0, 3 + (a * 3 + b * 5) % 3]);
});

// ---------- yard ----------
item('fence', { name: 'Забор', cat: 'garden', emoji: '🚧', size: [20, 15, 2], slots: [['Штакетник', '#f1ece0', 'wood'], ['Перекладины', '#d8d2c4', 'wood']] }, m => {
  m.box(0, 4, 0, 20, 2, 1, 1); m.box(0, 10, 0, 20, 2, 1, 1);
  for (let x = 0; x < 20; x += 4) { m.box(x, 0, 1, 3, 14, 1, 0, x % 8 ? 4 : 5); m.set(x + 1, 14, 1, 0, x % 8 ? 4 : 5); }
});
item('gate', { name: 'Калитка', cat: 'garden', emoji: '🚪', size: [20, 17, 2], walk: true, slots: [['Штакетник', '#f1ece0', 'wood'], ['Столбы', '#d8d2c4', 'wood'], ['Петли', '#3a3a40', 'metal']] }, m => {
  m.box(0, 0, 0, 2, 16, 2, 1); m.box(18, 0, 0, 2, 16, 2, 1); m.box(0, 16, 0, 2, 1, 2, 1, 5); m.box(18, 16, 0, 2, 1, 2, 1, 5);
  m.part({ t: 'open', axis: 'y', p: [2, 0, 1], ang: 1.45 }, () => {
    m.box(2, 4, 0, 16, 2, 1, 1); m.box(2, 10, 0, 16, 2, 1, 1);
    for (let x = 2; x < 18; x += 4) { m.box(x, 1, 1, 3, 13, 1, 0, x % 8 === 2 ? 4 : 5); m.set(x + 1, 14, 1, 0); }
    m.box(2, 5, 1, 2, 1, 1, 2); m.box(2, 11, 1, 2, 1, 1, 2); m.box(16, 8, 1, 2, 1, 1, 2);
  });
});
item('street_lamp', { name: 'Уличный фонарь', cat: 'garden', emoji: '🏮', size: [8, 55, 8], slots: [['Свет', '#ffe9a8', 'glow'], ['Столб', '#2a2a30', 'metal']] }, m => {
  m.cyl(4, 0, 4, 2.9, 2, 1, 3); m.cyl(4, 2, 4, 2.1, 3, 1); m.box(3, 5, 3, 2, 38, 2, 1); m.box(2, 14, 2, 4, 1, 4, 1, 5); m.cyl(4, 43, 4, 2.1, 1, 1, 5);
  m.box(1, 44, 1, 6, 1, 6, 1); m.box(2, 45, 2, 4, 6, 4, 0); m.legs(1, 45, 1, 6, 6, 6, 1, 4, 1);
  m.box(0, 51, 0, 8, 1, 8, 1); m.box(1, 52, 1, 6, 1, 6, 1, 3); m.box(2, 53, 2, 4, 1, 4, 1); m.box(3, 54, 3, 2, 1, 2, 1, 5);
});
item('bicycle', { name: 'Велосипед', cat: 'garden', emoji: '🚲', size: [5, 17, 33], slots: [['Рама', '#d8443c', 'metal'], ['Колёса', '#22242a', 'plain'], ['Седло', '#3a2a1e', 'leather'], ['Детали', '#c9ccd2', 'metal']] }, m => {
  for (const cz of [5, 27]) m.fn(2, 0, cz - 5, 1, 11, 11, (i, j, k) => { const d = Math.hypot(j - 5, k - 5); return d >= 4.5 && d < 5.5 ? [1, 4] : d < 4.5 && (j === 5 || k === 5) ? [3, d < 1 ? 3 : 5] : null; });
  line(m, 2, 1, 5, 13, 14, 11, 0); line(m, 2, 1, 13, 11, 13, 23, 0); line(m, 2, 1, 12, 23, 5, 13, 0); line(m, 2, 1, 5, 13, 5, 5, 0); line(m, 2, 1, 13, 11, 5, 5, 0);
  line(m, 2, 1, 16, 23, 5, 27, 3, 3); m.box(0, 16, 23, 5, 1, 1, 3); m.set(0, 16, 23, 1); m.set(4, 16, 23, 1);
  m.box(1, 15, 9, 3, 1, 4, 2); m.box(1, 5, 13, 3, 1, 1, 3, 3); m.set(1, 4, 13, 3); m.set(3, 6, 13, 3); m.box(0, 3, 12, 1, 1, 3, 1); m.box(4, 7, 12, 1, 1, 3, 1);
});
// a pair of wheels on one axle as a single moving part: rolls with the distance driven (inst.roll), static when placed as furniture.
// z, cy — axle position, r — tyre radius, xs — [[tyre x, hub x], ...] for both sides, w — tyre width; tyre/hub — slots
export const wheelPair = (m, z, cy, r, xs, w, tyre, hub) => m.part({ t: 'spin', axis: 'x', p: [0, cy, z], walk: 1 }, () => {
  for (const [xw, xh] of xs) {
    m.cyl(cy, xw, z, r, w, tyre, 4, 'x'); m.cyl(cy, xh, z, r * .5, 1, hub, 4, 'x'); m.cyl(cy, xh, z, 1, 1, hub, 2, 'x');
    m.set(xh, Math.floor(cy + r * .5 - 1), Math.floor(z), hub, 1); m.set(xh, Math.floor(cy - r * .5), Math.floor(z), hub, 1);   // marks on the rim, so the rolling is visible
  }
});
// side doors, cut out of the finished body and hinged at their front edge. Each entry: [row (0 front, 1 back), x from, x to (of the low-x side,
// the other side is its mirror), y from, y to, z from, z to, keep]. Door numbers: 0 the driver's (high x), 1 next to it, 2 and 3 behind them (see Drive.door).
export const carDoors = (m, list) => {
  const W = m.meta.size[0];
  for (const [row, xa, xb, y0, y1, z0, z1, keep] of list) for (const s of [0, 1])
    m.cut({ t: 'open', axis: 'y', p: [s ? xa : W - xa, 0, z1 + 1], ang: s ? 1.15 : -1.15, d: s + row * 2 }, s ? xa : W - 1 - xb, s ? xb : W - 1 - xa, y0, y1, z0, z1, keep);
};
item('car', { name: 'Автомобиль', cat: 'garden', emoji: '🚗', size: [36, 28, 80], slots: [['Кузов', '#d8443c', 'metal'], ['Стёкла', '#9fc7dc', 'glass'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#c9ccd2', 'metal'], ['Фары', '#fff2c0', 'glow'], ['Стоп-сигналы', '#ff3a2a', 'glow'], ['Салон', '#34343c', 'fabric', 0], ['Бампер', '#2a2a30', 'plain']] }, m => {
  // lower part of the body (hollow inside), bumpers
  m.box(1, 4, 2, 34, 11, 76, 0); m.del(8, 6, 4, 20, 7, 72);
  m.del(1, 14, 72, 34, 1, 6); m.del(1, 13, 76, 34, 1, 2); m.del(1, 14, 2, 34, 1, 3);
  for (const x of [1, 34]) for (const z of [2, 77]) m.del(x, 4, z, 1, 11, 1);
  m.box(2, 4, 0, 32, 4, 2, 7); m.box(1, 4, 1, 34, 4, 1, 7); m.box(2, 4, 78, 32, 4, 2, 7); m.box(1, 4, 78, 34, 4, 1, 7);
  // wheel arches; the wheels themselves are moving parts (they roll when the car drives along the street)
  for (const z of [16, 62]) for (const x0 of [1, 30]) m.del(x0, 4, z - 7, 5, 9, 14);
  for (const z of [16, 62]) wheelPair(m, z, 6, 5.9, [[0, 0], [32, 35]], 4, 2, 3);
  // interior
  m.box(4, 15, 53, 28, 3, 4, 6, 3); m.box(8, 17, 51, 4, 3, 1, 6, 2);
  for (const x of [6, 20]) { m.box(x, 15, 40, 10, 3, 9, 6); m.box(x, 15, 38, 10, 10, 2, 6, 5); }
  m.box(6, 15, 26, 24, 3, 9, 6); m.box(6, 15, 24, 24, 9, 2, 6, 5);
  // glazing and pillars
  for (let j = 0; j <= 10; j++) {
    const y = 15 + j, zr = 18 + Math.round(j / 2), zf = 58 - Math.round(j * .7);
    m.box(4, y, zr, 28, 1, 1, 1); m.box(4, y, zf, 28, 1, 1, 1);
    for (const x of [3, 32]) { m.box(x, y, zr + 1, 1, 1, zf - zr - 1, 1); m.set(x, y, zr, 0); m.set(x, y, zf, 0); m.box(x, y, 37, 1, 1, 2, 0, 3); }
  }
  m.box(3, 26, 23, 30, 2, 29, 0); m.box(4, 27, 24, 28, 1, 27, 0, 5);
  // lights, grille, number plates, details
  m.box(2, 10, 77, 7, 3, 1, 4); m.box(27, 10, 77, 7, 3, 1, 4); m.box(11, 9, 77, 14, 3, 1, 7, 3); m.box(14, 5, 79, 8, 2, 1, 3, 6);
  m.box(2, 10, 2, 6, 3, 1, 5); m.box(28, 10, 2, 6, 3, 1, 5); m.box(14, 9, 2, 8, 2, 1, 3, 6);
  for (const x of [1, 34]) { for (const z of [24, 37, 55]) m.box(x, 5, z, 1, 10, 1, 0, 2); m.box(x, 12, 27, 1, 1, 3, 3); m.box(x, 12, 40, 1, 1, 3, 3); }
  m.box(1, 15, 55, 2, 2, 2, 0, 3); m.box(33, 15, 55, 2, 2, 2, 0, 3);
  carDoors(m, [[0, 1, 3, 5, 25, 39, 54, (x, y, z) => y < 15 || z < 58 - Math.round((y - 15) * .7)], [1, 1, 3, 5, 25, 24, 36]]);
});

// ---------- pool ----------
item('pool_float', { name: 'Надувной круг', cat: 'garden', emoji: '🍩', size: [14, 3, 14], slots: [['Круг', '#f27ba0', 'plain'], ['Полосы', '#ffffff', 'plain']] }, m => {
  m.part({ t: 'bob', d: [0, .5, 0], period: 2 }, () => {
    const sec = (a, b, d, an) => [Math.floor((an + Math.PI) * 4 / Math.PI) % 2, 4];
    ring(m, 7, 7, 4.2, 6.1, 0, 3, sec); ring(m, 7, 7, 3.4, 6.9, 1, 1, sec);
  });
});
item('kiddie_pool', { name: 'Надувной бассейн', cat: 'garden', emoji: '🏊', size: [32, 9, 32], slots: [['Борт', '#4a8fe8', 'plain'], ['Борт 2', '#f6c84a', 'plain'], ['Вода', '#6fc7e8', 'water'], ['Мяч', '#f4f4f0', 'plain']] }, m => {
  ring(m, 16, 16, 0, 15.9, 0, 1, () => [0, 3]);
  [0, 1, 2].forEach(t => { ring(m, 16, 16, 13.2, 15.2, t * 2, 2, () => [t % 2, 4]); ring(m, 16, 16, 12.5, 15.9, t * 2, 1, () => [t % 2, 4]); });
  ring(m, 16, 16, 0, 12.5, 1, 3, () => [2, 4]);
  m.part({ t: 'bob', d: [2, .5, 1], period: 4 }, () => { m.ell(20, 6.6, 12, 2.6, 2.6, 2.6, 3); m.cyl(20, 6, 12, 2.6, 1, 1); m.cyl(20, 8, 12, 1.2, 1, 0); });
});

import { item } from '../dsl.mjs';

// ---------- doors (the leaves open when the player comes near) ----------
item('door_glass', { name: 'Дверь стеклянная', cat: 'doors', emoji: '🚪', size: [20, 44, 4], walk: true, slots: [['Полотно', '#f1ece2', 'wood'], ['Коробка', '#efe6d6', 'plain'], ['Стекло', '#cfeaf5', 'glass'], ['Ручка', '#3a3a40', 'metal']] }, m => {
  m.box(0, 0, 1, 1, 44, 2, 1); m.box(19, 0, 1, 1, 44, 2, 1); m.box(0, 43, 1, 20, 1, 2, 1);
  m.part({ t: 'open', axis: 'y', p: [1, 0, 2], ang: 1.45 }, () => {
    m.box(1, 0, 1, 18, 43, 2, 0); m.box(4, 6, 1, 12, 34, 2, 2);
    m.box(9, 6, 1, 2, 34, 2, 0); m.box(4, 17, 1, 12, 1, 2, 0); m.box(4, 28, 1, 12, 1, 2, 0);
    m.box(17, 18, 3, 1, 5, 1, 3); m.box(17, 18, 0, 1, 5, 1, 3);
  });
});
// the doors of roomier houses (GENV.gh 2, 40_house.js HM_NEW): 1.2 × 2.4 m, the same leaves a size up
item('door_w', { name: 'Дверь широкая', cat: 'doors', emoji: '🚪', size: [24, 48, 4], walk: true, slots: [['Полотно', '#8a5a36', 'wood'], ['Коробка', '#efe6d6', 'plain'], ['Ручка', '#c9b06b', 'metal']] }, m => {
  m.box(0, 0, 1, 1, 48, 2, 1); m.box(23, 0, 1, 1, 48, 2, 1); m.box(0, 47, 1, 24, 1, 2, 1);
  m.part({ t: 'open', axis: 'y', p: [1, 0, 2], ang: 1.45 }, () => {
    m.box(1, 0, 1, 22, 47, 2, 0); m.box(3, 26, 3, 18, 17, 1, 0, 5); m.box(3, 4, 3, 18, 18, 1, 0, 5); m.box(20, 22, 3, 2, 1, 1, 2); m.box(20, 22, 0, 2, 1, 1, 2);
  });
});
item('door_glass_w', { name: 'Дверь стеклянная широкая', cat: 'doors', emoji: '🚪', size: [24, 48, 4], walk: true, slots: [['Полотно', '#f1ece2', 'wood'], ['Коробка', '#efe6d6', 'plain'], ['Стекло', '#cfeaf5', 'glass'], ['Ручка', '#3a3a40', 'metal']] }, m => {
  m.box(0, 0, 1, 1, 48, 2, 1); m.box(23, 0, 1, 1, 48, 2, 1); m.box(0, 47, 1, 24, 1, 2, 1);
  m.part({ t: 'open', axis: 'y', p: [1, 0, 2], ang: 1.45 }, () => {
    m.box(1, 0, 1, 22, 47, 2, 0); m.box(4, 6, 1, 16, 38, 2, 2);
    m.box(11, 6, 1, 2, 38, 2, 0); m.box(4, 19, 1, 16, 1, 2, 0); m.box(4, 31, 1, 16, 1, 2, 0);
    m.box(21, 20, 3, 1, 5, 1, 3); m.box(21, 20, 0, 1, 5, 1, 3);
  });
});
item('door_double', { name: 'Дверь двустворчатая', cat: 'doors', emoji: '🚪', size: [40, 44, 4], walk: true, slots: [['Полотно', '#8a5a36', 'wood'], ['Коробка', '#efe6d6', 'plain'], ['Стекло', '#cfeaf5', 'glass'], ['Ручки', '#c9b06b', 'metal']] }, m => {
  m.box(0, 0, 1, 1, 44, 2, 1); m.box(39, 0, 1, 1, 44, 2, 1); m.box(0, 43, 1, 40, 1, 2, 1);
  const leaf = (x0, hx) => {
    m.box(x0, 0, 1, 19, 43, 2, 0); m.box(x0 + 3, 4, 3, 13, 13, 1, 0, 5);
    m.box(x0 + 3, 21, 1, 13, 18, 2, 2); m.box(x0 + 9, 21, 1, 1, 18, 2, 0); m.box(x0 + 3, 30, 1, 13, 1, 2, 0);
    m.box(hx, 19, 3, 1, 4, 1, 3); m.box(hx, 19, 0, 1, 4, 1, 3);
  };
  m.part({ t: 'open', axis: 'y', p: [1, 0, 2], ang: 1.45 }, () => leaf(1, 17));
  m.part({ t: 'open', axis: 'y', p: [39, 0, 2], ang: -1.45 }, () => leaf(20, 22));
});

// ---------- windows (go into a wall opening; depth 4 = wall thickness) ----------
const win = (m, w) => { m.box(0, 0, 1, w, 28, 2, 0); m.del(2, 2, 1, w - 4, 24, 2); m.box(2, 2, 2, w - 4, 24, 1, 1); m.box(0, 0, 0, w, 1, 4, 0, 5); };
item('window', { name: 'Окно', cat: 'windows', emoji: '🪟', size: [20, 28, 4], slots: [['Рама', '#f4f1ea', 'plain'], ['Стекло', '#c4ecfa', 'glass'], ['Ручка', '#b9bcc4', 'metal']] }, m => {
  win(m, 20); m.box(9, 2, 1, 2, 24, 2, 0); m.box(2, 18, 1, 16, 1, 2, 0); m.box(10, 9, 3, 1, 3, 1, 2);
});
item('window_wide', { name: 'Окно широкое', cat: 'windows', emoji: '🪟', size: [40, 28, 4], slots: [['Рама', '#f4f1ea', 'plain'], ['Стекло', '#c4ecfa', 'glass'], ['Ручка', '#b9bcc4', 'metal']] }, m => {
  win(m, 40); m.box(13, 2, 1, 2, 24, 2, 0); m.box(25, 2, 1, 2, 24, 2, 0); m.box(13, 9, 3, 1, 3, 1, 2); m.box(26, 9, 3, 1, 3, 1, 2);
});
item('window_shutters', { name: 'Окно со ставнями', cat: 'windows', emoji: '🪟', size: [20, 28, 4], slots: [['Рама', '#f4f1ea', 'plain'], ['Стекло', '#c4ecfa', 'glass'], ['Ставни', '#3f7a6a', 'wood']] }, m => {
  win(m, 20); m.box(9, 2, 1, 2, 24, 2, 0); m.box(2, 18, 1, 16, 1, 2, 0);
  const leaf = x0 => { m.box(x0, 1, 3, 9, 26, 1, 2); for (let y = 3; y < 25; y += 2) if (y !== 13) m.box(x0 + 1, y, 3, 7, 1, 1, 2, 2); };
  m.part({ t: 'open', axis: 'y', p: [1, 0, 4], ang: -3.1 }, () => leaf(1));
  m.part({ t: 'open', axis: 'y', p: [19, 0, 4], ang: 3.1 }, () => leaf(10));
});

// ---------- stairs, columns, railings ----------
item('steps', { name: 'Ступеньки', cat: 'stairs', emoji: '🪜', size: [20, 12, 12], rs: { w: [12, 60] }, slots: [['Основание', '#a8a39a', 'concrete'], ['Проступи', '#8a5a36', 'wood']] }, m => {
  for (let i = 0; i < 3; i++) { m.box(0, 0, 8 - i * 4, m.W, 4 * i + 3, 4, 0, 4 - (i % 2)); m.box(0, 4 * i + 3, 8 - i * 4, m.W, 1, 4, 1); }
});
item('stairs', { name: 'Лестница на этаж', cat: 'stairs', emoji: '🪜', size: [20, 60, 60], rs: { w: [12, 40] }, slots: [['Косоуры', '#efe6d6', 'plain'], ['Проступи', '#8a5a36', 'wood']] }, m => {
  for (let i = 0; i < 15; i++) { const z = 56 - i * 4, y = i * 4; m.box(0, Math.max(0, y - 4), z, m.W, Math.min(y, 4) + 3, 4, 0, 4 - (i % 2)); m.box(0, y + 3, z, m.W, 1, 4, 1); }
});
item('ladder', { name: 'Приставная лестница', cat: 'stairs', emoji: '🪜', size: [10, 60, 6], rs: { h: [20, 100] }, slots: [['Стойки', '#a9794d', 'wood'], ['Перекладины', '#c9a26e', 'wood']] }, m => {
  for (let y = 0; y < m.H; y++) { const z = Math.round(5 - 5 * y / (m.H - 1)); m.set(0, y, z, 0); m.set(9, y, z, 0); if (y % 5 === 4) m.box(1, y, z, 8, 1, 1, 1); }
});
item('column', { name: 'Колонна', cat: 'stairs', emoji: '🏛️', size: [8, 52, 8], rs: { h: [20, 100] }, slots: [['Ствол', '#e8e2d5', 'marble'], ['База и капитель', '#d8d2c4', 'marble']] }, m => {
  m.box(0, 0, 0, 8, 2, 8, 1); m.cyl(4, 2, 4, 3.6, 1, 1, 5);
  const H = m.H;
  m.fn(1, 3, 1, 6, H - 7, 6, (i, j, k) => { const d = Math.hypot(i - 2.5, k - 2.5); return d > 2.9 ? null : [0, d > 2 && (i + k) % 2 ? 3 : 4]; });
  m.cyl(4, H - 4, 4, 3.6, 1, 1, 5); m.box(0, H - 3, 0, 8, 3, 8, 1); m.box(0, H - 2, 0, 8, 1, 8, 1, 5);
});
item('railing', { name: 'Перила', cat: 'stairs', emoji: '🚧', size: [20, 18, 2], rs: { w: [8, 80] }, slots: [['Поручень', '#6e4a2e', 'wood'], ['Балясины', '#f1ece2', 'plain']] }, m => {
  m.box(0, 16, 0, m.W, 2, 2, 0); m.box(0, 0, 0, m.W, 2, 2, 0, 3); for (let x = 1; x < m.W; x += 4) m.box(x, 2, 0, 2, 14, 2, 1);
});

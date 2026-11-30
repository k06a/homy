import { item } from '../dsl.mjs';

// ---------- living room ----------
item('sofa3', { name: 'Диван', cat: 'sofa', emoji: '🛋️', size: [44, 16, 20], rs: { w: [20, 92, 12] }, sit: W => Array.from({ length: (W - 8) / 12 }, (_, i) => [10 + i * 12, 9, 12]), slots: [['Обивка', '#b8554a', 'fabric'], ['Подушки', '#d98b6a', 'fabric'], ['Ножки', '#4a3324', 'wood']] }, m => {
  const W = m.W;   // a seat cushion per 12 voxels between the arms
  m.legs(1, 0, 2, W - 2, 17, 2, 2, 4, 2);
  m.box(0, 2, 1, W, 5, 19, 0);
  m.box(0, 7, 0, W, 9, 5, 0, 3);
  m.box(0, 7, 5, 4, 5, 15, 0, 3); m.box(W - 4, 7, 5, 4, 5, 15, 0, 3);
  for (let i = 0; i < (W - 8) / 12; i++) { m.box(4 + i * 12, 7, 5, 12, 2, 14, 1, i % 2 ? 4 : 5); m.box(5 + i * 12, 9, 4, 10, 6, 2, 1, i % 2 ? 5 : 4); }
});
item('armchair', { name: 'Кресло', cat: 'seat', emoji: '💺', size: [20, 16, 20], sit: [[10, 9, 12]], slots: [['Обивка', '#4f7a8c', 'fabric'], ['Подушка', '#7fb0bd', 'fabric'], ['Ножки', '#4a3324', 'wood']] }, m => {
  m.legs(1, 0, 2, 18, 17, 2, 2, 4, 2);
  m.box(0, 2, 1, 20, 5, 19, 0); m.box(0, 7, 0, 20, 9, 5, 0, 3);
  m.box(0, 7, 5, 4, 5, 15, 0, 3); m.box(16, 7, 5, 4, 5, 15, 0, 3);
  m.box(4, 7, 5, 12, 2, 14, 1, 5); m.box(5, 9, 4, 10, 6, 2, 1, 4);
});
item('coffee_table', { name: 'Журнальный столик', cat: 'ltable', emoji: '☕', size: [24, 8, 12], slots: [['Столешница', '#a9794d', 'wood'], ['Ножки', '#3a3a40', 'metal']] }, m => {
  m.legs(1, 0, 1, 22, 10, 6, 1, 4, 1); m.box(0, 6, 0, 24, 2, 12, 0); m.box(2, 2, 2, 20, 1, 8, 0, 3);
});
item('tv_stand', { name: 'Телевизор на тумбе', cat: 'media', emoji: '📺', size: [36, 28, 8], slots: [['Тумба', '#6b4a32', 'wood'], ['Корпус', '#1c1c22', 'plain'], ['Экран', '#9fd0ff', 'screen', 0]] }, m => {
  m.box(0, 0, 0, 36, 9, 8, 0); m.box(1, 1, 7, 16, 7, 1, 0, 3); m.box(19, 1, 7, 16, 7, 1, 0, 3); m.box(16, 4, 8 - 1, 1, 1, 1, 1); m.box(19, 4, 7, 1, 1, 1, 1);
  m.box(14, 9, 2, 8, 1, 4, 1); m.box(17, 10, 3, 2, 2, 1, 1);
  m.box(3, 12, 3, 30, 16, 1, 1); m.box(4, 13, 4, 28, 14, 1, 2);
});
item('bookshelf', { name: 'Книжный шкаф', cat: 'shelf', emoji: '📚', size: [20, 40, 8], rs: { w: [12, 60], h: [16, 64, 8] }, slots: [['Корпус', '#7a5638', 'wood'], ['Книги', '#b0a090', 'books', 0]] }, m => {
  const W = m.W, H = m.H;   // a shelf of books per 8 voxels of the height
  m.shell(0, 0, 0, W, H, 8, 0, 4, 1); m.box(1, 1, 0, W - 2, H - 2, 1, 0, 3); m.del(1, 1, 7, W - 2, H - 2, 1);
  for (let y = 8; y < H; y += 8) m.box(1, y, 1, W - 2, 1, 7, 0);
  for (let y = 1; y < H - 1; y += 8) m.box(1, y, 2, W - 2, 6, 4, 1);
});
item('rug', { name: 'Ковёр', cat: 'rug', emoji: '🟥', size: [48, 1, 32], rs: { w: [16, 96], d: [16, 96] }, walk: true, slots: [['Основа', '#b0473f', 'fabric'], ['Узор', '#e8d5a8', 'fabric']] }, m => {
  const W = m.W, D = m.D, cx = (W >> 1) - 4, cz = (D >> 1) - 4;
  m.box(0, 0, 0, W, 1, D, 0); m.box(2, 0, 2, W - 4, 1, 1, 1); m.box(2, 0, D - 3, W - 4, 1, 1, 1); m.box(2, 0, 2, 1, 1, D - 4, 1); m.box(W - 3, 0, 2, 1, 1, D - 4, 1);
  m.box(cx, 0, cz, 8, 1, 8, 1); m.box(cx + 2, 0, cz + 2, 4, 1, 4, 0, 3);
});
item('wall_clock', { name: 'Часы настенные', cat: 'clocks', emoji: '🕰️', size: [11, 11, 4], anchor: 'wall', slots: [['Корпус', '#3a2c22', 'wood'], ['Циферблат', '#f4efe2', 'plain'], ['Стрелки', '#1b1b1f', 'metal'], ['Секундная', '#d83a3a', 'plain', 0]] }, m => {
  m.cyl(5.5, 0, 5.5, 5.6, 2, 0, 4, 'z'); m.cyl(5.5, 2, 5.5, 4.6, 1, 1, 5, 'z');
  for (const [x, y] of [[5, 9], [5, 1], [1, 5], [9, 5]]) m.set(x, y, 2, 2, 3);
  m.part({ t: 'clock', hand: 'h', axis: 'z', p: [5.5, 5.5, 3] }, () => m.box(5, 5, 3, 1, 3, 1, 2));
  m.part({ t: 'clock', hand: 'm', axis: 'z', p: [5.5, 5.5, 3] }, () => m.box(5, 5, 3, 1, 5, 1, 2, 2));
  m.part({ t: 'clock', hand: 's', axis: 'z', p: [5.5, 5.5, 3] }, () => m.box(5, 4, 3, 1, 5, 1, 3));
});
item('led_clock', { name: 'Электронные часы', cat: 'clocks', emoji: '⏰', size: [24, 11, 2], anchor: 'wall', slots: [['Корпус', '#17171c', 'plain'], ['Цифры', '#ff4a3a', 'glow']] }, m => {
  m.box(0, 0, 0, 24, 11, 1, 0);
  const SEG = [[1, 6, 2, 1], [3, 4, 1, 2], [3, 1, 1, 2], [1, 0, 2, 1], [0, 1, 1, 2], [0, 4, 1, 2], [1, 3, 2, 1]]; // a b c d e f g
  [1, 6, 14, 19].forEach((x0, d) => SEG.forEach((s, i) => m.part({ t: 'seg', d, s: i }, () => m.box(x0 + s[0], 2 + s[1], 1, s[2], s[3], 1, 1))));
  m.part({ t: 'blink', period: 1, duty: .5 }, () => { m.box(11, 4, 1, 2, 1, 1, 1); m.box(11, 7, 1, 2, 1, 1, 1); });
});
item('ceiling_fan', { name: 'Потолочный вентилятор', cat: 'lceil', emoji: '🌀', size: [28, 8, 28], anchor: 'ceil', slots: [['Лопасти', '#8a6a4a', 'wood'], ['Корпус', '#c9c9cf', 'metal'], ['Плафон', '#fff2c0', 'glow']] }, m => {
  m.box(13, 3, 13, 2, 5, 2, 1); m.box(12, 7, 12, 4, 1, 4, 1); m.cyl(14, 0, 14, 2.2, 1, 2, 4);
  m.part({ t: 'spin', axis: 'y', p: [14, 0, 14], speed: 4 }, () => {
    m.cyl(14, 1, 14, 3.2, 2, 1, 4);
    m.box(1, 2, 12, 11, 1, 4, 0); m.box(16, 2, 12, 11, 1, 4, 0); m.box(12, 2, 1, 4, 1, 11, 0); m.box(12, 2, 16, 4, 1, 11, 0);
  });
});
item('floor_lamp', { name: 'Торшер', cat: 'lfloor', emoji: '💡', size: [8, 32, 8], slots: [['Абажур', '#ffe9a8', 'glow'], ['Стойка', '#3a3a40', 'metal']] }, m => {
  m.cyl(4, 0, 4, 3.2, 1, 1, 4); m.box(3, 1, 3, 2, 23, 2, 1); m.cyl(4, 24, 4, 4.1, 7, 0, 4); m.cyl(4, 31, 4, 3.2, 1, 0, 5);
});
item('ceiling_lamp', { name: 'Люстра', cat: 'lceil', emoji: '🔆', size: [12, 8, 12], anchor: 'ceil', slots: [['Плафон', '#fff4cf', 'glow'], ['Крепление', '#b9a36b', 'metal']] }, m => {
  m.box(5, 4, 5, 2, 4, 2, 1); m.cyl(6, 7, 6, 2.2, 1, 1, 4); m.cyl(6, 0, 6, 5.6, 2, 0, 4); m.cyl(6, 2, 6, 4.2, 2, 0, 5);
});
item('plant', { name: 'Фикус в горшке', cat: 'pot', emoji: '🪴', size: [12, 28, 12], slots: [['Листья', '#3f9a4a', 'leaves'], ['Горшок', '#c9704a', 'plain'], ['Ствол', '#6b4a2e', 'wood', 0]] }, m => {
  m.cyl(6, 0, 6, 3.6, 6, 1, 4); m.cyl(6, 5, 6, 4.2, 1, 1, 5); m.box(5, 6, 5, 2, 10, 2, 2);
  m.ell(6, 20, 6, 5.5, 7, 5.5, 0, 4); m.ell(4, 14, 7, 3, 3, 3, 0, 3); m.ell(8, 24, 5, 3, 3, 3, 0, 5);
});
item('painting', { name: 'Картина', cat: 'wallart', emoji: '🖼️', size: [20, 14, 1], anchor: 'wall', slots: [['Рама', '#a8823a', 'wood'], ['Небо', '#8fc7e8', 'plain'], ['Холмы', '#5aa04e', 'plain'], ['Солнце', '#f6d24a', 'plain']] }, m => {
  m.box(0, 0, 0, 20, 14, 1, 0); m.box(1, 1, 0, 18, 12, 1, 1);
  m.fn(1, 1, 0, 18, 6, 1, (i, j) => j < 3 + Math.round(2 * Math.sin(i * .5) + 1.2 * Math.sin(i * .23 + 2)) ? [2, j < 2 ? 3 : 4] : null);
  m.box(13, 9, 0, 3, 3, 1, 3, 5);
});

// ---------- bedroom ----------
item('bed_double', { name: 'Кровать двуспальная', cat: 'beds', emoji: '🛏️', size: [36, 18, 44], rs: { w: [28, 48] }, sit: W => [[4, 11, 28, 3], [W - 4, 11, 28, 1]], slots: [['Каркас', '#7a5638', 'wood'], ['Покрывало', '#5a7fb5', 'fabric'], ['Бельё', '#f1ece2', 'fabric']] }, m => {
  const W = m.W, pw = (W - 10) >> 1;   // two pillows share the width
  m.box(0, 0, 0, W, 18, 2, 0, 3); m.box(0, 2, 2, W, 5, 42, 0); m.legs(0, 0, 2, W, 42, 2, 0, 3, 2); m.box(0, 2, 42, W, 7, 2, 0, 3);
  m.box(1, 7, 2, W - 2, 3, 40, 2); m.box(1, 8, 14, W - 2, 3, 28, 1); m.box(1, 10, 14, W - 2, 1, 3, 2, 5);
  m.box(3, 10, 3, pw, 2, 8, 2, 6); m.box(W - 3 - pw, 10, 3, pw, 2, 8, 2, 6);
});
item('nightstand', { name: 'Тумбочка', cat: 'bstore', emoji: '🗄️', size: [10, 10, 8], slots: [['Корпус', '#7a5638', 'wood'], ['Ручки', '#c9b06b', 'metal']] }, m => {
  m.box(0, 1, 0, 10, 9, 8, 0); m.legs(0, 0, 0, 10, 8, 1, 0, 3, 1); m.box(1, 2, 7, 8, 3, 1, 0, 5); m.box(1, 6, 7, 8, 3, 1, 0, 5); m.del(1, 5, 7, 8, 1, 1);
  m.box(4, 3, 7, 2, 1, 1, 1); m.box(4, 7, 7, 2, 1, 1, 1);
});
item('wardrobe', { name: 'Шкаф', cat: 'bstore', emoji: '🚪', size: [24, 42, 12], slots: [['Корпус', '#8a6a4a', 'wood'], ['Двери', '#a8845e', 'wood'], ['Ручки', '#c9b06b', 'metal']] }, m => {
  m.box(0, 0, 0, 24, 42, 11, 0); m.box(1, 2, 11, 11, 39, 1, 1); m.box(12, 2, 11, 11, 39, 1, 1, 5); m.box(10, 18, 11, 1, 6, 1, 2); m.box(13, 18, 11, 1, 6, 1, 2);
});

// ---------- kitchen ----------
item('dining_table', { name: 'Обеденный стол', cat: 'dining', emoji: '🍽️', size: [32, 15, 18], rs: { w: [20, 72], d: [14, 30] }, slots: [['Столешница', '#b98a5a', 'wood'], ['Ножки', '#6b4a32', 'wood']] }, m => {
  const W = m.W, D = m.D; m.legs(1, 0, 1, W - 2, D - 2, 13, 1, 4, 2); m.box(0, 13, 0, W, 2, D, 0); m.box(2, 11, 2, W - 4, 2, D - 4, 1, 3); m.del(3, 11, 3, W - 6, 2, D - 6);
});
item('chair', { name: 'Стул', cat: 'dining', emoji: '🪑', size: [8, 18, 8], sit: [[4, 10, 4]], slots: [['Каркас', '#6b4a32', 'wood'], ['Сиденье', '#c9a26e', 'fabric']] }, m => {
  m.legs(0, 0, 0, 8, 8, 8, 0, 4, 1); m.box(0, 8, 0, 8, 1, 8, 0); m.box(1, 9, 1, 6, 1, 6, 1);
  m.box(0, 9, 0, 1, 9, 1, 0); m.box(7, 9, 0, 1, 9, 1, 0); m.box(1, 13, 0, 6, 4, 1, 0, 5); m.box(1, 10, 0, 6, 1, 1, 0, 5);
});
item('counter', { name: 'Кухонная тумба', cat: 'kcab', emoji: '🧰', size: [12, 18, 12], rs: { w: [12, 72, 12] }, slots: [['Фасад', '#e8e2d5', 'plain'], ['Столешница', '#4a4a52', 'stone'], ['Ручки', '#b0b0b8', 'metal']] }, m => {
  const W = m.W;   // a door per 12 voxels under one worktop
  m.box(0, 2, 0, W, 14, 11, 0); m.box(1, 0, 1, W - 2, 2, 9, 0, 2); m.box(0, 16, 0, W, 2, 12, 1);
  for (let x = 0; x < W; x += 12) { m.box(x + 1, 3, 11, 10, 12, 1, 0, 5); m.box(x + 4, 13, 11, 4, 1, 1, 2); }
});
item('fridge', { name: 'Холодильник', cat: 'kapp', emoji: '🧊', size: [14, 38, 14], slots: [['Корпус', '#dfe3e6', 'metal'], ['Ручки', '#8a8f96', 'metal']] }, m => {
  m.box(0, 0, 0, 14, 38, 13, 0); m.box(0, 1, 13, 14, 23, 1, 0, 5); m.box(0, 25, 13, 14, 12, 1, 0, 5); m.box(12, 12, 13, 1, 8, 1, 1); m.box(12, 27, 13, 1, 6, 1, 1);
});

// ---------- bathroom ----------
item('toilet', { name: 'Унитаз', cat: 'plumb', emoji: '🚽', size: [8, 16, 14], sit: [[4, 9, 8]], slots: [['Керамика', '#f4f4f0', 'plain'], ['Крышка', '#e6e6e0', 'plain']] }, m => {
  m.box(0, 6, 0, 8, 10, 4, 0); m.box(1, 15, 1, 2, 1, 1, 1, 2); m.box(2, 0, 3, 4, 6, 6, 0, 3);
  m.cyl(4, 6, 8.5, 4.1, 2, 0, 4); m.box(0, 6, 4, 8, 2, 5, 0); m.cyl(4, 8, 8.5, 4.1, 1, 1, 5); m.box(0, 8, 4, 8, 1, 5, 1, 5);
});
item('bathtub', { name: 'Ванна', cat: 'plumb', emoji: '🛁', size: [36, 12, 16], slots: [['Корпус', '#f4f4f0', 'plain'], ['Вода', '#6fc7e8', 'water', 0], ['Кран', '#b9bcc4', 'metal']] }, m => {
  m.box(0, 0, 0, 36, 12, 16, 0); m.del(2, 3, 2, 32, 9, 12); m.box(2, 3, 2, 32, 6, 12, 1);
  m.box(1, 12 - 1, 7, 1, 1, 2, 2); m.box(1, 11, 7, 3, 1, 2, 2);
});

// ---------- garden ----------
item('bench', { name: 'Скамейка', cat: 'gfurn', emoji: '🪑', size: [28, 16, 10], rs: { w: [16, 60] }, sit: W => { const n = Math.max(1, W / 12 | 0); return Array.from({ length: n }, (_, i) => [Math.round((i + .5) * W / n), 9, 6]); }, slots: [['Доски', '#a47b52', 'wood'], ['Каркас', '#3a3a40', 'metal']] }, m => {
  const W = m.W;
  m.box(1, 0, 1, 2, 8, 8, 1); m.box(W - 3, 0, 1, 2, 8, 8, 1); m.box(1, 8, 0, 2, 8, 2, 1); m.box(W - 3, 8, 0, 2, 8, 2, 1);
  for (let i = 0; i < 4; i++) m.box(0, 8, 2 + i * 2, W, 1, 2, 0, i % 2 ? 4 : 5);
  m.box(0, 11, 0, W, 2, 1, 0); m.box(0, 14, 0, W, 2, 1, 0, 5);
});
item('lounger', { name: 'Шезлонг', cat: 'gfurn', emoji: '🏖️', size: [12, 14, 40], sit: [[6, 6, 15]], slots: [['Ткань', '#f1ece2', 'fabric'], ['Каркас', '#a47b52', 'wood']] }, m => {
  m.legs(0, 0, 10, 12, 28, 4, 1, 4, 1); m.box(0, 4, 8, 12, 1, 32, 1); m.box(1, 5, 9, 10, 1, 30, 0);
  for (let i = 0; i < 8; i++) { m.box(0, 5 + i, 8 - i, 12, 1, 1, 1); m.box(1, 6 + i, 8 - i, 10, 1, 1, 0, 5); }
});
item('door', { name: 'Дверь', cat: 'doors', emoji: '🚪', size: [20, 44, 4], walk: true, slots: [['Полотно', '#8a5a36', 'wood'], ['Коробка', '#efe6d6', 'plain'], ['Ручка', '#c9b06b', 'metal']] }, m => {
  m.box(0, 0, 1, 1, 44, 2, 1); m.box(19, 0, 1, 1, 44, 2, 1); m.box(0, 43, 1, 20, 1, 2, 1);
  m.part({ t: 'open', axis: 'y', p: [1, 0, 2], ang: 1.45 }, () => {
    m.box(1, 0, 1, 18, 43, 2, 0); m.box(3, 24, 3, 14, 15, 1, 0, 5); m.box(3, 4, 3, 14, 16, 1, 0, 5); m.box(16, 20, 3, 2, 1, 1, 2); m.box(16, 20, 0, 2, 1, 1, 2);
  });
});

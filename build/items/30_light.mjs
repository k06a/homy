import { item } from '../dsl.mjs';

// ---------- настольные и напольные ----------
item('table_lamp', { name: 'Настольная лампа', cat: 'light', emoji: '💡', size: [8, 13, 8], slots: [['Абажур', '#ffe9a8', 'glow'], ['Основание', '#5a8fb5', 'plain'], ['Детали', '#c9b06b', 'metal']] }, m => {
  m.cyl(4, 0, 4, 2.1, 1, 2); m.ell(4, 3, 4, 2.2, 2.4, 2.2, 1); m.box(3, 5, 3, 2, 2, 2, 2);
  for (let i = 0; i < 6; i++) m.cyl(4, 7 + i, 4, 4.1 - i * .3, 1, 0, i === 0 || i === 5 ? 5 : 4);
});
item('desk_lamp', { name: 'Лампа на шарнирах', cat: 'light', emoji: '🔦', size: [10, 11, 5], slots: [['Свет', '#fff2c0', 'glow'], ['Корпус', '#d8443c', 'metal'], ['Шарниры', '#2a2a30', 'metal']] }, m => {
  m.cyl(2.5, 0, 2.5, 2.4, 1, 1);
  [[2, 1], [2, 2], [3, 3], [3, 4], [4, 5], [4, 6], [5, 7], [5, 8]].forEach(([x, y]) => m.set(x, y, 2, 1));
  m.set(2, 1, 2, 2); m.set(5, 9, 2, 2); m.set(6, 10, 2, 1);
  m.box(7, 10, 1, 2, 1, 3, 1); m.box(6, 9, 1, 4, 1, 3, 1); m.box(6, 8, 0, 4, 1, 5, 1, 3); m.box(7, 8, 1, 2, 1, 3, 0);
});
item('arc_lamp', { name: 'Дуговой торшер', cat: 'light', emoji: '🌙', size: [8, 37, 30], slots: [['Свет', '#fff2c0', 'glow'], ['Дуга', '#c9ccd2', 'metal'], ['Основание', '#e8e2d5', 'marble'], ['Плафон', '#2a2a30', 'metal']] }, m => {
  m.box(0, 0, 0, 8, 2, 8, 2); m.box(1, 2, 1, 6, 1, 6, 2, 3);
  for (let i = 0; i <= 200; i++) { const t = i / 200 * Math.PI / 2; m.box(3, Math.round(2 + 34 * Math.sin(t)), Math.round(4 + 22 * (1 - Math.cos(t))), 2, 1, 1, 1); }
  [3.9, 3.9, 3.4, 2.6, 1.6].forEach((r, i) => m.cyl(4, 31 + i, 26, r, 1, 3, i ? 4 : 5)); m.cyl(4, 31, 26, 2.9, 1, 0); m.cyl(4, 30, 26, 1.6, 1, 0, 5);
});
item('lava_lamp', { name: 'Лава-лампа', cat: 'light', emoji: '🧪', size: [5, 12, 5], slots: [['Корпус', '#b9bcc4', 'metal'], ['Колба', '#ff6ab0', 'glass'], ['Лава', '#ffd84a', 'glow']] }, m => {
  m.cyl(2.5, 0, 2.5, 2.4, 1, 0); m.cyl(2.5, 1, 2.5, 1.6, 2, 0, 3);
  m.cyl(2.5, 3, 2.5, 1.6, 6, 1); m.del(2, 3, 2, 1, 6, 1);
  m.cyl(2.5, 9, 2.5, 1.6, 2, 0, 3); m.set(2, 11, 2, 0, 5);
  m.part({ t: 'bob', d: [0, 3, 0], period: 5 }, () => m.box(2, 3, 2, 1, 2, 1, 2));
  m.part({ t: 'bob', d: [0, -2, 0], period: 3.6 }, () => m.set(2, 8, 2, 2, 6));
});
item('candle', { name: 'Свеча', cat: 'light', emoji: '🕯️', size: [5, 9, 5], slots: [['Свеча', '#f4ecd8', 'plain'], ['Подсвечник', '#c9b06b', 'metal'], ['Пламя', '#ffb03a', 'flame', 0]] }, m => {
  m.cyl(2.5, 0, 2.5, 2.4, 1, 1); m.box(1, 1, 1, 3, 4, 3, 0); m.set(1, 4, 3, 0, 3); m.set(3, 4, 1, 0, 3); m.set(1, 3, 3, 0, 5); m.set(2, 5, 2, 1, 1);
  [[2, 5], [3, 4], [2, 6]].forEach(([h, sh], i) => m.part({ t: 'frames', n: 3, i, fps: 5 }, () => m.box(2, 6, 2, 1, h, 1, 2, sh)));
});
item('garden_lantern', { name: 'Садовый фонарь', cat: 'light', emoji: '🏮', size: [6, 18, 6], slots: [['Свет', '#ffe9a8', 'glow'], ['Корпус', '#2a2a30', 'metal']] }, m => {
  m.cyl(3, 0, 3, 2.9, 1, 1, 3); m.box(2, 1, 2, 2, 8, 2, 1); m.box(1, 9, 1, 4, 1, 4, 1);
  m.box(1, 10, 1, 4, 5, 4, 0); m.legs(1, 10, 1, 4, 4, 5, 1, 4, 1);
  m.box(0, 15, 0, 6, 1, 6, 1); m.box(1, 16, 1, 4, 1, 4, 1, 3); m.box(2, 17, 2, 2, 1, 2, 1, 5);
});

// ---------- настенные ----------
item('wall_sconce', { name: 'Бра', cat: 'light', emoji: '🕯️', size: [6, 9, 5], anchor: 'wall', slots: [['Плафон', '#ffe9a8', 'glow'], ['Крепление', '#c9b06b', 'metal']] }, m => {
  m.box(2, 0, 0, 2, 6, 1, 1); m.box(2, 2, 1, 2, 2, 2, 1); m.box(1, 3, 1, 4, 1, 3, 1, 3);
  m.box(1, 4, 1, 4, 2, 3, 0); m.box(0, 6, 1, 6, 3, 4, 0, 5);
});
item('neon_sign', { name: 'Неоновая вывеска', cat: 'light', emoji: '💖', size: [15, 14, 1], anchor: 'wall', slots: [['Неон', '#ff4a9a', 'glow'], ['Неон 2', '#4ad8ff', 'glow']] }, m => {
  const ins = (x, y) => { const a = x * x + y * y - 1; return a * a * a - x * x * y * y * y <= 0; };
  const H = (i, j, s) => i >= 0 && j >= 0 && i < 15 && j < 14 && ins((i - 7) / (7 * s), (j - 6) / (6.2 * s));
  const edge = (i, j, s) => H(i, j, s) && !(H(i - 1, j, s) && H(i + 1, j, s) && H(i, j - 1, s) && H(i, j + 1, s));
  m.fn(0, 0, 0, 15, 14, 1, (i, j) => edge(i, j, 1) ? [0, 4] : null);
  const IN = ['..**...**..', '.*..*.*..*.', '.*...*...*.', '.*.......*.', '..*.....*..', '...*...*...', '....*.*....', '.....*.....'];
  m.part({ t: 'blink', period: 1.6, duty: .7 }, () => IN.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '*') m.set(2 + c, 9 - r, 0, 1); })));
});
item('garland', { name: 'Гирлянда', cat: 'light', emoji: '🎊', size: [48, 6, 2], anchor: 'wall', slots: [['Провод', '#2a3a2a', 'plain'], ['Красные', '#ff5a4a', 'glow'], ['Жёлтые', '#ffd84a', 'glow'], ['Синие', '#5aa8ff', 'glow'], ['Зелёные', '#6ae87a', 'glow']] }, m => {
  const Y = x => 5 - Math.round(3 * (1 - ((x % 24 - 11.5) / 11.5) ** 2));
  for (let x = 0; x < 48; x++) m.set(x, Y(x), 0, 0);
  for (const x of [0, 23, 24, 47]) m.set(x, 5, 1, 0, 2);
  const bulbs = []; for (let x = 2, n = 0; x < 48; x += 3, n++) { m.set(x, Y(x) - 1, 0, 0, 3); bulbs.push([x, Y(x) - 2, n % 4]); }
  [1, 1.3, 1.7, 2.1].forEach((period, c) => m.part({ t: 'blink', period, duty: .6 }, () => { for (const [x, y, cc] of bulbs) if (cc === c) m.box(x, y, 0, 1, 1, 2, 1 + c); }));
});

// ---------- потолочные ----------
item('pendant_lamp', { name: 'Подвесной светильник', cat: 'light', emoji: '💡', size: [9, 20, 9], anchor: 'ceil', slots: [['Свет', '#fff2c0', 'glow'], ['Подвес', '#2a2a30', 'metal'], ['Плафон', '#2f6a6a', 'metal']] }, m => {
  m.box(3, 19, 3, 3, 1, 3, 1); m.box(4, 7, 4, 1, 12, 1, 1);
  [4.4, 4.4, 4.0, 3.4, 2.6, 1.6].forEach((r, i) => m.cyl(4.5, 1 + i, 4.5, r, 1, 2, i ? 4 : 5));
  m.cyl(4.5, 1, 4.5, 3.4, 1, 0); m.cyl(4.5, 0, 4.5, 1.6, 1, 0, 5);
});
item('spot_track', { name: 'Трековые споты', cat: 'light', emoji: '🔦', size: [28, 6, 4], anchor: 'ceil', slots: [['Свет', '#fff2c0', 'glow'], ['Корпус', '#2a2a30', 'metal']] }, m => {
  m.box(0, 5, 1, 28, 1, 2, 1);
  for (const x of [2, 12, 22]) { m.box(x + 1, 4, 1, 2, 1, 2, 1, 3); m.box(x, 1, 0, 4, 3, 4, 1); m.box(x, 0, 0, 4, 1, 4, 1, 3); m.box(x + 1, 0, 1, 2, 1, 2, 0); }
});
item('chandelier', { name: 'Люстра большая', cat: 'light', emoji: '✨', size: [25, 20, 25], anchor: 'ceil', slots: [['Свечи', '#fff2c0', 'glow'], ['Каркас', '#c9b06b', 'metal'], ['Подвески', '#e8f4ff', 'glass']] }, m => {
  m.cyl(12.5, 19, 12.5, 2.6, 1, 1); m.box(12, 12, 12, 1, 7, 1, 1, 3);
  m.ell(12.5, 4, 12.5, 2.4, 2.4, 2.4, 1); m.cyl(12.5, 6, 12.5, 1.6, 6, 1); m.cyl(12.5, 9, 12.5, 2.4, 1, 1, 5); m.box(12, 0, 12, 1, 2, 1, 2);
  for (let k = 0; k < 8; k++) {
    const c = Math.cos(k * Math.PI / 4), s = Math.sin(k * Math.PI / 4); let ex, ey, ez;
    for (let t = 2; t <= 11; t++) { ex = 12 + Math.round(c * t); ez = 12 + Math.round(s * t); ey = 5 + Math.round(((t - 2) / 9) ** 2 * 3); m.set(ex, ey, ez, 1); }
    m.box(ex - 1, ey + 1, ez - 1, 3, 1, 3, 1, 5); m.box(ex, ey + 2, ez, 1, 3, 1, 0); m.box(ex, ey - 2, ez, 1, 2, 1, 2);
  }
});
item('disco_ball', { name: 'Диско-шар', cat: 'light', emoji: '🪩', size: [9, 14, 9], anchor: 'ceil', slots: [['Шар', '#dfe6ee', 'metal'], ['Блики', '#ffffff', 'glow'], ['Подвес', '#2a2a30', 'metal']] }, m => {
  m.box(3, 13, 3, 3, 1, 3, 2); m.box(4, 9, 4, 1, 4, 1, 2);
  m.part({ t: 'spin', axis: 'y', p: [4.5, 0, 4.5], speed: 1.5 }, () => m.fn(0, 0, 0, 9, 9, 9, (i, j, k) => {
    if ((i - 4) ** 2 + (j - 4) ** 2 + (k - 4) ** 2 > 19) return null;
    return (i * 7 + j * 13 + k * 5) % 11 === 0 ? [1, 4] : [0, 3 + ((i + j + k) % 3) * 2];
  }));
});

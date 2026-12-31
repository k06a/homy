import { item } from '../dsl.mjs';

// The dwellers of the deep (cat: 'deep', animal.kind 'magic'): ten harmless creatures nobody has seen in the light of day. The world does not
// spawn them round the player like the other animals (biome: []): who lives in which hall and gallery comes from the seed, and where everybody
// is at a moment from the clock of the world (src/game/72_cavern.js). Each carries a light of its own (a slot of 'glow').
// Conventions are those of 95_animals.mjs: they face +z, stand on y = 0, the body is centred on x.
const PI = Math.PI;
const A = (move, speed) => ({ move, speed, wild: 1, biome: [], kind: 'magic', ext: 1 });
const leg = (m, p, ph, period, f, amp = .5) => m.part({ t: 'swing', axis: 'x', p, amp, period, walk: 1, ph }, f);
const sway = (m, axis, p, amp, period, f, ph) => m.part({ t: 'swing', axis, p, amp, period, ph }, f);
const wings = (m, xl, xr, y, z, amp, period, f) => {
  m.part({ t: 'swing', axis: 'z', p: [xl, y, z], amp: -amp, period, walk: 1 }, () => f(i => xl - 1 - i));
  m.part({ t: 'swing', axis: 'z', p: [xr, y, z], amp, period, walk: 1 }, () => f(i => xr + i));
};
// a snail whose shell is a lamp: a spiral of dark bands over the light
item('lantern_snail', { name: 'Улитка-фонарик', en: 'Lantern snail', cat: 'deep', emoji: '🐌', size: [16, 20, 28], animal: A('walk', 1), slots: [['Свет', '#ffd88a', 'glow'], ['Панцирь', '#9a6ab8', 'plain'], ['Тельце', '#b9a6c8', 'plain'], ['Огоньки', '#8affe0', 'glow']] }, m => {
  m.box(4, 0, 1, 8, 2, 24, 2, 3); m.box(5, 2, 3, 6, 2, 20, 2); m.box(5, 4, 20, 6, 4, 5, 2, 5); m.box(6, 5, 25, 4, 2, 1, 2, 6);          // the foot, the neck, the head
  m.fn(2, 4, 3, 12, 14, 15, (i, j, k) => { const y = j - 6.5, z = k - 7, d = Math.hypot(y, z), x = Math.abs(i - 5.5), R = 7.2 - x * x * .16; if (d > R) return null; const t = (Math.atan2(y, z) / (PI * 2) + 1) % 1, s = (d / 2.6 - t + 4) % 1; return x > 4.6 || s < .28 || d > R - .8 && (k + j) % 5 === 0 ? [1, 3 + (i & 1)] : [0, 3 + Math.round(3 * (1 - d / 8))]; });
  for (const s of [0, 1]) sway(m, 'z', [s ? 10 : 6, 8, 23], s ? -.12 : .12, 3.1, () => { m.box(s ? 10 : 5, 8, 23, 1, 5, 1, 2, 5); m.set(s ? 10 : 5, 13, 23, 3, 6); m.set(s ? 10 : 5, 13, 24, 3, 4); }, s);
});
// a moth with embers on its wings: it comes to look at whoever carries no light
item('ember_moth', { name: 'Мотылёк-уголёк', en: 'Ember moth', cat: 'deep', emoji: '🦋', size: [20, 8, 12], animal: A('fly', 5), slots: [['Крылья', '#8a74d8', 'fabric'], ['Огоньки 2', '#ff9a5a', 'glow'], ['Тельце', '#d8c8e8', 'fabric'], ['Огоньки', '#ffe0a0', 'glow']] }, m => {
  m.box(9, 3, 2, 2, 2, 7, 2); m.box(9, 3, 9, 2, 2, 2, 2, 6); m.set(9, 4, 10, 1); m.set(10, 4, 10, 1);
  for (const s of [-1, 1]) { m.set(s < 0 ? 8 : 11, 5, 10, 2, 5); m.set(s < 0 ? 7 : 12, 6, 11, 3); }
  wings(m, 9, 11, 4, 5, .9, .34, xf => { for (let i = 0; i < 8; i++) { const b = 10 - (i > 5 ? i - 5 : 0); for (let z = i < 5 ? 1 : 4; z < b; z++) { const eye = Math.hypot(i - 4.5, z - 6.5), hind = i === 3 && z === 2; m.set(xf(i), 4, z, eye < 1.1 || hind || i === 7 ? 1 : 0, eye >= 1.1 && eye < 2 ? 7 : 3 + ((i + z) & 1)); } } });
});
// a beetle that carries a garden of crystals on its back
item('crystal_beetle', { name: 'Хрустальный жук', en: 'Crystal beetle', cat: 'deep', emoji: '🪲', size: [20, 18, 26], animal: A('walk', 2.4), slots: [['Панцирь', '#4a78b0', 'metal'], ['Свет', '#7fe8ff', 'glow'], ['Камень', '#b8a0ff', 'marble'], ['Ножки', '#141c28', 'plain']] }, m => {
  m.fn(4, 3, 3, 12, 7, 17, (i, j, k) => { const d = ((i - 5.5) / 6) ** 2 + ((j - 1) / 6) ** 2 + ((k - 8) / 8.6) ** 2; return d < 1 ? [0, i === 5 || i === 6 ? 2 : 4 + (k % 4 === 0 ? 1 : 0)] : null; });
  m.box(6, 3, 19, 8, 4, 4, 0, 3); m.set(6, 5, 23, 1, 6); m.set(13, 5, 23, 1, 6); m.box(8, 3, 23, 1, 1, 3, 3); m.box(11, 3, 23, 1, 1, 3, 3);
  for (const [x, z, h, s] of [[9, 10, 9, 1], [6, 8, 6, 2], [12, 13, 7, 2], [12, 7, 5, 1], [7, 14, 6, 1], [9, 5, 4, 2]]) { m.box(x, 8, z, 2, h, 2, s, 4); m.set(x + (x & 1), 8 + h, z, s, 7); }
  for (let i = 0; i < 3; i++) for (const s of [0, 1]) leg(m, [s ? 15 : 5, 4, 7 + i * 5], (i + s) & 1 ? PI : 0, .5, () => { m.box(s ? 15 : 2, 4, 6 + i * 5, 3, 1, 1, 3, 5); m.box(s ? 17 : 2, 0, 6 + i * 5, 1, 4, 1, 3, 5); }, .4);
});
// a millipede like a night train: a row of lit windows runs along its side
item('glow_train', { name: 'Светопоезд', en: 'Glow train', cat: 'deep', emoji: '🐛', size: [16, 14, 72], animal: A('walk', 5), slots: [['Панцирь', '#4a9a88', 'plain'], ['Окно', '#ffe39a', 'glow'], ['Ножки', '#d88a4a', 'plain'], ['Фары', '#c8fff0', 'glow']] }, m => {
  for (let s = 0; s < 8; s++) { const z = 2 + s * 8; sway(m, 'y', [8, 6, z + 4], .05, 1.6, () => {
    m.fn(3, 3, z, 10, 8, 7, (i, j, k) => { const r = Math.hypot(i - 4.5, (j - 2.5) * .95); return r < 5.1 - (k === 0 || k === 6 ? .7 : 0) ? [Math.abs(i - 4.5) > 3.8 && j > 1 && j < 5 && k > 1 && k < 5 ? 1 : 0, j > 5 ? 6 : 3 + (k & 1)] : null; }); m.box(6, 5, z + 7, 4, 3, 1, 0, 1); }, s * .8);
    for (const e of [0, 1]) for (const q of [1, 4]) leg(m, [e ? 12 : 4, 4, z + q], s * 1.1 + q * .4 + (e ? PI : 0), .7, () => { m.box(e ? 13 : 1, 3, z + q, 2, 1, 1, 2); m.box(e ? 14 : 1, 0, z + q, 1, 3, 1, 2, 3); }, .5); }
  m.box(4, 3, 65, 8, 6, 4, 0, 5); m.box(4, 5, 69, 2, 2, 1, 3, 6); m.box(10, 5, 69, 2, 2, 1, 3, 6);
  for (const e of [0, 1]) sway(m, 'y', [e ? 10 : 5, 9, 67], e ? .2 : -.2, 1.3, () => { m.box(e ? 10 : 5, 9, 67, 1, 2, 1, 2); m.box(e ? 10 : 5, 11, 67, 1, 1, 4, 2, 5); m.set(e ? 10 : 5, 11, 71, 1, 6); });
});
// a hare of moss: while it sits still it is a hummock
item('moss_hare', { name: 'Моховой заяц', en: 'Moss hare', cat: 'deep', emoji: '🐇', size: [10, 22, 18], animal: A('hop', 8), slots: [['Мох', '#5f9a4a', 'leaves'], ['Цветы', '#ff9ad8', 'glow'], ['Мех', '#d8e8b8', 'fabric'], ['Глаза', '#1b2a1b', 'plain']] }, m => {
  m.fn(1, 2, 1, 8, 9, 12, (i, j, k) => ((i - 3.5) / 4.2) ** 2 + ((j - 3.5) / 4.6) ** 2 + ((k - 5.5) / 6.2) ** 2 < 1 ? [j > 6 && (i * 5 + k * 3) % 7 === 0 ? 1 : 0, 3 + ((i * 3 + j * 5 + k) % 3)] : null);
  m.box(2, 8, 10, 6, 6, 6, 0, 5); m.box(3, 8, 16, 4, 3, 1, 2); m.set(4, 10, 17, 1); m.set(2, 11, 15, 3); m.set(7, 11, 15, 3); m.box(4, 5, 0, 2, 3, 2, 2, 6);
  for (const e of [0, 1]) sway(m, 'x', [e ? 7 : 3, 14, 12], .1, 2.7, () => { m.box(e ? 6 : 2, 14, 11, 2, 6, 1, 0, 3); m.box(e ? 6 : 2, 20, 11, 2, 1, 1, 1, 6); }, e);
  for (const e of [0, 1]) { leg(m, [e ? 7 : 3, 4, 13], 0, .4, () => m.box(e ? 6 : 2, 0, 12, 2, 4, 2, 0, 2)); leg(m, [e ? 7 : 3, 4, 4], PI, .4, () => { m.box(e ? 6 : 2, 1, 2, 2, 4, 4, 0, 2); m.box(e ? 6 : 2, 0, 2, 2, 1, 6, 2, 3); }); }
});
// a medusa that swims in the air of the great halls
item('air_jelly', { name: 'Воздушная медуза', en: 'Air jelly', cat: 'deep', emoji: '🪼', size: [28, 48, 28], animal: A('fly', 1.6), slots: [['Купол', '#a8d8ff', 'glass'], ['Свет', '#7ab8ff', 'glow'], ['Огоньки', '#d8a8ff', 'glow'], ['Полоса', '#8a9aff', 'plain']] }, m => {
  m.part({ t: 'bob', d: [0, 1.6, 0], period: 2.6 }, () => {
    m.fn(1, 30, 1, 26, 16, 26, (i, j, k) => { const r = Math.hypot(i - 12.5, k - 12.5), R = 12.6 * Math.sqrt(Math.max(0, 1 - ((j - 1) / 14.5) ** 2)); return r > R || r < R - 1.9 && j < 13 ? null : j < 2 ? [3, 4 + ((i + k) & 1)] : [Math.abs((Math.atan2(k - 12.5, i - 12.5) / PI * 6 + 12) % 1 - .5) < .1 ? 1 : 0, 4 + (j > 9 ? 1 : 0)]; });
    m.ell(14, 36, 14, 4, 5, 4, 1); });
  for (let i = 0; i < 8; i++) { const a = i * PI / 4, x = Math.round(13.5 + Math.cos(a) * 9), z = Math.round(13.5 + Math.sin(a) * 9), L = 16 + (i * 5) % 12; sway(m, i & 1 ? 'x' : 'z', [x, 30, z], .14, 3.2 + i * .13, () => { m.fn(x, 30 - L, z, 1, L, 1, (p, j) => [j % 5 === 0 || j < 2 ? 2 : 3, 5]); }, i * .9); }
  for (let i = 0; i < 4; i++) sway(m, i & 1 ? 'x' : 'z', [14, 32, 14], .1, 2.8, () => m.fn(12 + (i & 1) * 2, 14, 12 + (i >> 1) * 2, 2, 18, 2, (p, j, q) => (p + j + q) % 3 ? [2, 4 + (j % 3)] : null), i * 1.6);
});
// tall, slow and polite: it lights the way with a lamp that hangs before its nose
item('lamp_strider', { name: 'Длинноног-фонарщик', en: 'Lamp strider', cat: 'deep', emoji: '🦒', size: [24, 60, 48], animal: A('walk', 4), slots: [['Шерсть', '#a89ad8', 'fabric'], ['Свет', '#ffe9a8', 'glow'], ['Пятна', '#8ad8ff', 'glow'], ['Ножки', '#2a2438', 'plain']] }, m => {
  m.fn(6, 34, 6, 12, 11, 22, (i, j, k) => ((i - 5.5) / 6.1) ** 2 + ((j - 5) / 5.6) ** 2 + ((k - 10.5) / 11.2) ** 2 < 1 ? [(i * 7 + j * 5 + k * 3) % 23 === 0 ? 2 : 0, 3 + ((j + k) % 3 === 0 ? 1 : 0)] : null);
  for (let i = 0; i < 12; i++) m.box(10, 41 + i, 24 + Math.round(i * .45), 4, 2, 4, 0, 4 + (i % 4 === 0 ? 1 : 0));                                // the neck
  m.box(9, 52, 28, 6, 5, 9, 0, 5); m.box(10, 52, 37, 4, 3, 3, 0, 6); m.set(8, 55, 34, 2, 6); m.set(15, 55, 34, 2, 6); m.box(8, 57, 29, 1, 2, 2, 0); m.box(15, 57, 29, 1, 2, 2, 0);
  for (let i = 0; i < 9; i++) m.box(11, 57 + Math.round(Math.sin(i / 8 * PI) * 2), 34 + i, 2, 1, 1, 0, 2);                                           // the rod
  sway(m, 'x', [12, 57, 43], .16, 2.4, () => { m.box(11, 49, 43, 1, 8, 1, 0, 2); m.ell(12, 46, 43.5, 3, 3.6, 3, 1); });
  [[7, 9], [15, 9], [7, 23], [15, 23]].forEach(([x, z], i) => leg(m, [x + 1, 37, z + 1], i === 0 || i === 3 ? 0 : PI, 2.1, () => { m.box(x, 18, z, 2, 19, 2, 0, 3); m.box(x, 17, z, 2, 1, 2, 2, 5); m.box(x, 3, z, 2, 14, 2, 0, 3); m.box(x, 0, z, 2, 3, 3, 3); }, .32));
  sway(m, 'y', [12, 40, 6], .3, 2.9, () => { for (let i = 0; i < 6; i++) m.set(12, 40 - i, 6 - i, i === 5 ? 2 : 0, 3); });
});
// the salamander of still water: as pale as milk, with a branch of light behind each cheek
item('star_olm', { name: 'Звёздный тритон', en: 'Star olm', cat: 'deep', emoji: '🦎', size: [16, 8, 40], animal: A('walk', 2), slots: [['Кожа', '#ffe4e8', 'plain'], ['Плавники', '#ff8ab8', 'glow'], ['Огоньки', '#a8f0ff', 'glow']] }, m => {
  m.fn(5, 1, 14, 6, 5, 16, (i, j, k) => ((i - 2.5) / 3.1) ** 2 + ((j - 2) / 2.8) ** 2 < 1 ? [j === 4 && k % 4 === 1 ? 2 : 0, 4 + (j < 1 ? 1 : 0)] : null); m.box(4, 1, 30, 8, 4, 6, 0, 5); m.box(5, 1, 36, 6, 3, 2, 0, 6); m.set(5, 4, 35, 2, 1); m.set(10, 4, 35, 2, 1);
  for (const s of [0, 1]) for (let i = 0; i < 3; i++) sway(m, 'y', [s ? 12 : 4, 4, 31 + i], s ? .3 : -.3, 1.7, () => { for (let j = 0; j < 4; j++) m.set(s ? 12 + j : 3 - j, 3 + i + (j >> 1), 31 + i - j, 1, 3 + j); }, i);
  sway(m, 'y', [8, 3, 14], .3, 1.4, () => { for (let i = 0; i < 13; i++) m.box(7, 1, 13 - i, 2, i < 10 ? 5 : 4, 1, i % 4 === 2 ? 2 : 0, 5); });
  for (const s of [0, 1]) for (const z of [16, 27]) leg(m, [s ? 11 : 5, 2, z], (s ? PI : 0) + z, .9, () => { m.box(s ? 11 : 3, 1, z, 2, 1, 1, 0, 3); m.set(s ? 13 : 2, 0, z + 1, 0, 3); });
});
// a ray that found out the air of a big hall is nearly a sea
item('cave_ray', { name: 'Пещерный скат', en: 'Cavern ray', cat: 'deep', emoji: '🪁', size: [64, 10, 56], animal: A('fly', 6), slots: [['Спина', '#4a70b0', 'plain'], ['Брюшко', '#8ad0e8', 'plain'], ['Огоньки', '#8affd8', 'glow'], ['Глаза', '#ffd88a', 'glow']] }, m => {
  m.fn(26, 2, 20, 12, 6, 32, (i, j, k) => ((i - 5.5) / 6.2) ** 2 + ((j - 2.5) / 3.2) ** 2 + ((k - 14) / 17) ** 2 < 1 ? [j < 2 ? 1 : (i * 5 + k * 7) % 19 === 0 && j > 3 ? 2 : 0, 4] : null); m.set(27, 5, 47, 3, 6); m.set(36, 5, 47, 3, 6); m.box(26, 3, 50, 2, 2, 4, 0); m.box(36, 3, 50, 2, 2, 4, 0);
  wings(m, 27, 37, 5, 36, .42, 2.6, xf => { for (let i = 0; i < 26; i++) { const a = 24 + Math.round(i * .55 + Math.max(0, i - 18) * .3), b = 47 - Math.round(i * i * .012 + i * .2); for (let z = a; z < b; z++) { m.set(xf(i), 5, z, (i * 3 + z * 5) % 31 === 0 || i === 25 ? 2 : 0, z === b - 1 ? 6 : 4); if (i < 20) m.set(xf(i), 4, z, (i * 5 + z * 3) % 29 === 0 ? 2 : 1, 4); } } });
  sway(m, 'y', [32, 5, 22], .16, 2.2, () => { for (let i = 0; i < 21; i++) m.set(31 + (i < 12 && i & 1 ? 1 : 0), 5, 21 - i, i % 6 === 5 ? 2 : 0, 3); });
});
// a pebble that is somebody: it stands still for as long as it is looked at
item('pebbling', { name: 'Камнежка', en: 'Pebbling', cat: 'deep', emoji: '🪨', size: [16, 16, 16], animal: A('walk', 2.2), slots: [['Камень', '#8a8478', 'stone'], ['Глаза', '#c8ffb0', 'glow'], ['Мох', '#5fae8a', 'leaves'], ['Ножки', '#5e584e', 'stone']] }, m => {
  m.fn(1, 2, 1, 14, 12, 14, (i, j, k) => { const d = ((i - 6.5) / 6.8) ** 2 + ((j - 5) / 6) ** 2 + ((k - 6.5) / 6.6) ** 2, w = ((i * 13 + j * 7 + k * 17) % 5) * .03; return d + w < 1 ? [j > 8 && (i + k * 3) % 4 ? 2 : 0, 3 + ((i * 3 + j + k * 5) % 3)] : null; });
  for (const x of [4, 10]) { m.box(x, 7, 13, 2, 2, 2, 1, 6); }
  for (const s of [0, 1]) leg(m, [s ? 11 : 5, 3, 8], s ? PI : 0, .6, () => m.box(s ? 9 : 4, 0, 6, 3, 3, 5, 3), .45);
});

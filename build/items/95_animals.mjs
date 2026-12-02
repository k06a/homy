import { item } from '../dsl.mjs';

// Living creatures (cat: 'animal'): the engine moves them (they walk / hop / fly / swim).
// Conventions: they face +z (head at max z, tail at z=0), stand on y=0, the body is centred on x.
// Legs are separate parts (swing around x at the hip, walk: 1), diagonal pairs in the same phase; a tail is a calm swing without walk;
// wings swing around z at the shoulder with opposite amp signs, drawn spread out (flat, 1 thick).
// The step period (and, for big slow ones, the amplitude) is matched to the leg length and speed: sin(amp) ≈ speed·period/leg length, so the paws do not "skid".
// Thick legs are sunk 1–2 voxels into the body (strictly inside, no faces shared with the surface), thin ones join the bottom of the body.
const PI = Math.PI;
const A = (move, speed, wild, biome, aq) => ({ move, speed, wild, biome, aq });   // aq — its life as a wild water animal, see 95_aqua.mjs
// a leg: p — the hip point (inside the bottom of the body), f() draws the leg from y=0
const leg = (m, p, ph, period, f, amp = .5) => m.part({ t: 'swing', axis: 'x', p, amp, period, walk: 1, ph }, f);
// four legs with a w×d section: xs = [left, right], zs = [back, front], hip — hip height; f(x, z, front) draws one leg
const legs4 = (m, xs, zs, w, d, hip, period, f, amp) => xs.forEach((x, i) => zs.forEach((z, k) => leg(m, [x + w / 2, hip, z + d / 2], i ^ k ? PI : 0, period, () => f(x, z, k), amp)));
// a saddle with stirrups on a horse-shaped back (body x 1…10, the back at y 29), shown only while somebody rides (vis 'tack', Town.draw):
// the irons hang at y 17 beside the flanks under the seat (z 17); the rider's feet stand on them (grip f, 63_legs.js)
export const TACK_F = [[.5, 18, 17.5], [11.5, 18, 17.5]];
export const tack = (m, sl, irons) => m.part({ t: 'open', vis: 'tack', ang: 0, axis: 'x', p: [0, 0, 0] }, () => {
  m.box(2, 29, 13, 8, 1, 9, sl); m.box(4, 30, 20, 4, 1, 2, sl, 3); m.box(3, 30, 12, 6, 1, 1, sl, 3);   // the seat, the pommel, the cantle
  for (const x of [0, 11]) { m.box(x, 18, 17, 1, 11, 1, sl, 2); m.box(x, 17, 16, 1, 1, 3, irons); m.box(x, 28, 14, 1, 1, 7, sl); }   // the leathers, the irons, the flaps
});
// tail / ears: a calm sway that does not depend on movement
const sway = (m, axis, p, amp, period, f) => m.part({ t: 'swing', axis, p, amp, period }, f);
// a pair of wings: the body occupies x ∈ [xl, xr); f(sx) draws one wing, sx(i) — x of the i-th voxel outwards from the shoulder
const wings = (m, xl, xr, y, z, amp, period, f) => {
  m.part({ t: 'swing', axis: 'z', p: [xl, y, z], amp: -amp, period, walk: 1 }, () => f(i => xl - 1 - i));
  m.part({ t: 'swing', axis: 'z', p: [xr, y, z], amp, period, walk: 1 }, () => f(i => xr + i));
};

// ---------- domestic ----------
item('pet_cat', { name: 'Кошка', cat: 'pets', emoji: '🐈', size: [3, 8, 12], animal: A('walk', 6, 0, ['home', 'town']), slots: [['Шерсть', '#e8943a', 'fabric'], ['Грудка', '#f4efe2', 'fabric'], ['Глаза', '#4a8a3a', 'plain'], ['Нос', '#e8909a', 'plain']] }, m => {
  m.box(0, 3, 2, 3, 3, 6, 0); m.box(0, 5, 3, 3, 1, 1, 0, 3); m.box(0, 5, 5, 3, 1, 1, 0, 3); m.box(0, 3, 7, 3, 1, 1, 1);
  m.box(0, 4, 8, 3, 3, 3, 0); m.box(0, 4, 11, 3, 1, 1, 1); m.set(1, 4, 11, 3); m.set(0, 5, 10, 2); m.set(2, 5, 10, 2); m.set(0, 7, 9, 0, 3); m.set(2, 7, 9, 0, 3);
  legs4(m, [0, 2], [2, 7], 1, 1, 3.5, .3, (x, z) => { m.box(x, 1, z, 1, 2, 1, 0, 3); m.set(x, 0, z, 1); });
  sway(m, 'z', [1.5, 5.5, 1], .35, 2.2, () => { m.box(1, 5, 0, 1, 1, 2, 0); m.box(1, 6, 0, 1, 2, 1, 0, 3); });
});
item('pet_dog', { name: 'Собака', cat: 'pets', emoji: '🐕', size: [8, 13, 20], animal: A('walk', 8, 0, ['home', 'town']), slots: [['Шерсть', '#c9a26e', 'fabric'], ['Уши и хвост', '#8a6238', 'fabric'], ['Ошейник', '#d8443c', 'plain'], ['Нос и глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(1, 5, 3, 6, 5, 11, 0); m.box(2, 5, 4, 4, 1, 9, 0, 5); m.box(1, 7, 13, 6, 3, 1, 2);
  m.box(1, 8, 14, 6, 5, 4, 0); m.box(2, 8, 18, 4, 3, 2, 0, 5); m.box(3, 10, 19, 2, 1, 1, 3); m.set(2, 11, 17, 3); m.set(5, 11, 17, 3);
  m.box(0, 9, 14, 1, 4, 2, 1); m.box(7, 9, 14, 1, 4, 2, 1);
  legs4(m, [1, 5], [3, 12], 2, 2, 6, .35, (x, z) => { m.box(x, 1, z, 2, 4, 2, 0, 3); m.box(x, 0, z, 2, 1, 2, 0, 5); });
  sway(m, 'z', [4, 9.5, 2], .45, .7, () => { m.box(3, 9, 1, 2, 1, 2, 1); m.box(3, 9, 0, 2, 4, 1, 1); });
});
item('cow', { name: 'Корова', cat: 'farm', emoji: '🐄', size: [16, 30, 44], animal: A('walk', 3, 0, ['meadow']), slots: [['Шерсть', '#f4efe2', 'fabric'], ['Пятна', '#2a2622', 'fabric'], ['Нос и вымя', '#e8a8a0', 'plain'], ['Рога и копыта', '#b0a080', 'plain']] }, m => {
  m.box(1, 14, 1, 14, 16, 32, 0);
  const spots = [[0, 9, 8, 7], [7, 16, 17, 6.5], [13, 8, 23, 6.5], [13, 13, 5, 5], [0, 12, 26, 4.5], [5, 15, 0, 4]];   // spots: [x, y, z, radius] in body coordinates
  m.fn(1, 14, 1, 14, 16, 32, (i, j, k) => spots.some(([x, y, z, r]) => (i - x) ** 2 + (j - y) ** 2 + (k - z) ** 2 < r * r) ? [1, 4] : null);
  for (const x of [1, 14]) m.del(x, 29, 1, 1, 1, 32);
  m.box(5, 12, 6, 6, 2, 5, 2); for (const x of [6, 9]) for (const z of [7, 9]) m.set(x, 11, z, 2, 3);
  m.box(4, 18, 33, 8, 10, 3, 0); m.box(4, 17, 36, 8, 10, 5, 0); m.box(5, 17, 41, 6, 5, 3, 2); m.set(6, 20, 43, 2, 1); m.set(9, 20, 43, 2, 1);
  m.set(4, 24, 40, 1); m.set(11, 24, 40, 1); m.box(2, 24, 36, 2, 2, 2, 1); m.box(12, 24, 36, 2, 2, 2, 1);
  m.box(3, 27, 37, 2, 1, 1, 3, 7); m.set(3, 28, 37, 3, 7); m.box(11, 27, 37, 2, 1, 1, 3, 7); m.set(12, 28, 37, 3, 7);
  legs4(m, [2, 11], [3, 28], 3, 3, 16, 1.3, (x, z) => { m.box(x, 2, z, 3, 14, 3, 0, 3); m.box(x, 0, z, 3, 2, 3, 3, 1); }, .3);
  sway(m, 'z', [8, 28, .5], .12, 2.6, () => { m.box(7, 16, 0, 2, 12, 1, 0, 3); m.box(7, 13, 0, 2, 3, 1, 1); });
});
item('horse', { name: 'Лошадь', cat: 'farm', emoji: '🐎', size: [12, 40, 48], grip: [{ g: [[4, 32, 24], [8, 32, 24]], r: [[4, 30.5, 46], [8, 30.5, 46]], f: TACK_F }, { n: 1, f: [[.5, 20, 8], [11.5, 20, 8]] }], animal: A('walk', 9, 0, ['meadow']), slots: [['Шерсть', '#8a5a36', 'fabric'], ['Грива и хвост', '#2a2018', 'fabric'], ['Отметины', '#f4efe2', 'fabric'], ['Копыта и глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(1, 16, 2, 10, 13, 32, 0); for (const x of [1, 10]) m.del(x, 28, 2, 1, 1, 32);
  m.box(3, 22, 31, 6, 9, 5, 0); m.box(3, 26, 33, 6, 8, 5, 0); m.box(3, 30, 35, 6, 7, 4, 0); m.box(3, 31, 38, 6, 7, 5, 0); m.box(4, 29, 42, 4, 6, 6, 0);   // neck (3 steps), head, muzzle
  m.box(5, 35, 42, 2, 3, 1, 2); m.box(5, 34, 43, 2, 1, 4, 2); m.set(4, 31, 47, 3); m.set(7, 31, 47, 3); m.set(3, 35, 41, 3); m.set(8, 35, 41, 3);
  m.box(3, 38, 38, 1, 2, 1, 0, 3); m.box(8, 38, 38, 1, 2, 1, 0, 3);
  for (const [y, z, h, d] of [[38, 38, 1, 3], [37, 35, 1, 3], [34, 34, 3, 1], [34, 33, 1, 1], [31, 32, 3, 1], [31, 31, 1, 1], [29, 30, 2, 1]]) m.box(5, y, z, 2, h, d, 1);   // mane along the neck
  legs4(m, [2, 7], [4, 28], 3, 3, 18, .8, (x, z, f) => { m.box(x, 2, z, 3, 16, 3, 0, 3); if (!f) m.box(x, 2, z, 3, 3, 3, 2); m.box(x, 0, z, 3, 2, 3, 3); });
  sway(m, 'z', [6, 27, 1], .15, 2.2, () => m.box(5, 8, 0, 2, 19, 2, 1));
  tack(m, 1, 3);
});
item('sheep', { name: 'Овца', cat: 'farm', emoji: '🐑', size: [12, 18, 24], animal: A('walk', 4, 0, ['meadow', 'mountain']), slots: [['Шерсть', '#f4efe2', 'fabric'], ['Морда и ноги', '#3a302a', 'plain'], ['Глаза', '#f4efe2', 'plain']] }, m => {
  m.box(1, 7, 1, 10, 11, 19, 0); for (const x of [1, 10]) m.del(x, 17, 1, 1, 1, 19); m.del(1, 17, 1, 10, 1, 1); m.del(1, 17, 19, 10, 1, 1);
  m.box(3, 10, 20, 6, 7, 4, 1); m.box(3, 17, 20, 6, 1, 2, 0); m.box(1, 14, 20, 2, 1, 2, 1); m.box(9, 14, 20, 2, 1, 2, 1); m.set(3, 14, 23, 2); m.set(8, 14, 23, 2);
  legs4(m, [2, 8], [3, 16], 2, 2, 8, .8, (x, z) => m.box(x, 0, z, 2, 8, 2, 1));
  sway(m, 'z', [6, 15, .5], .25, 1.5, () => m.box(5, 12, 0, 2, 3, 1, 0, 3));
});
item('goat', { name: 'Коза', cat: 'farm', emoji: '🐐', size: [8, 20, 24], animal: A('walk', 5, 0, ['meadow', 'mountain']), slots: [['Шерсть', '#e6dfd0', 'fabric'], ['Рога и копыта', '#8a7a68', 'plain'], ['Нос и глаза', '#2a2622', 'plain']] }, m => {
  m.box(1, 7, 2, 6, 7, 16, 0); m.box(2, 7, 3, 4, 1, 14, 0, 5);
  m.box(2, 11, 16, 4, 6, 3, 0); m.box(2, 13, 18, 4, 5, 3, 0); m.box(2, 13, 21, 4, 3, 2, 0, 5); m.box(3, 15, 22, 2, 1, 1, 2); m.box(3, 11, 21, 2, 2, 1, 0, 2);
  m.set(2, 16, 20, 2); m.set(5, 16, 20, 2); m.box(1, 16, 18, 1, 1, 2, 0, 3); m.box(6, 16, 18, 1, 1, 2, 0, 3);
  for (const x of [2, 5]) { m.box(x, 18, 19, 1, 2, 1, 1, 6); m.box(x, 19, 17, 1, 1, 2, 1, 6); }
  legs4(m, [1, 5], [3, 15], 2, 2, 8, .6, (x, z) => { m.box(x, 1, z, 2, 6, 2, 0, 3); m.box(x, 0, z, 2, 1, 2, 1, 1); });
  sway(m, 'z', [4, 12.5, 1.5], .3, 1, () => m.box(3, 12, 1, 2, 3, 1, 0, 3));
});
item('pig', { name: 'Свинья', cat: 'farm', emoji: '🐖', size: [12, 14, 28], animal: A('walk', 4, 0, ['meadow']), slots: [['Кожа', '#f0a8a8', 'plain'], ['Пятачок', '#d87888', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(1, 4, 2, 10, 9, 20, 0); for (const x of [1, 10]) m.del(x, 12, 2, 1, 1, 20);
  m.box(2, 4, 22, 8, 8, 4, 0); m.box(4, 5, 26, 4, 3, 2, 1); m.set(4, 6, 27, 1, 1); m.set(7, 6, 27, 1, 1); m.set(2, 9, 25, 2); m.set(9, 9, 25, 2);
  m.box(2, 12, 23, 2, 2, 1, 0, 3); m.box(8, 12, 23, 2, 2, 1, 0, 3);
  legs4(m, [2, 7], [3, 18], 3, 3, 5, .5, (x, z) => { m.box(x, 1, z, 3, 4, 3, 0, 3); m.box(x, 0, z, 3, 1, 3, 1, 2); });
  sway(m, 'z', [6, 9.5, 1.5], .3, .9, () => { m.box(5, 9, 0, 2, 1, 2, 0, 3); m.box(5, 10, 0, 2, 2, 1, 0, 3); });
});
item('chicken', { name: 'Курица', cat: 'farm', emoji: '🐔', size: [5, 9, 8], animal: A('walk', 4, 0, ['meadow']), slots: [['Перья', '#f4efe2', 'plain'], ['Клюв и лапы', '#e8a83a', 'plain'], ['Гребешок', '#d8443c', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(0, 3, 1, 5, 2, 6, 0); m.box(1, 2, 2, 3, 1, 4, 0, 3); m.box(0, 3, 2, 1, 2, 4, 0, 3); m.box(4, 3, 2, 1, 2, 4, 0, 3);
  m.box(1, 4, 0, 3, 3, 1, 0, 5); m.box(1, 5, 1, 3, 1, 1, 0, 5);
  m.box(1, 5, 5, 3, 3, 2, 0); m.box(2, 8, 5, 1, 1, 2, 2); m.set(2, 6, 7, 1); m.set(2, 5, 7, 2); m.set(1, 7, 6, 3); m.set(3, 7, 6, 3);
  for (const [x, ph] of [[1, 0], [3, PI]]) leg(m, [x + .5, 2.5, 3.5], ph, .25, () => { m.box(x, 0, 3, 1, 2, 1, 1); m.set(x, 0, 4, 1); });
});
item('duck', { real: 0.56, name: 'Утка', cat: 'birds', emoji: '🦆', size: [5, 6, 8], animal: A('swim', 3, 0, ['lake'], { w: 'f', c: 'tw', d: [1, 6], n: [4, 7], y: 'top', v: 1.7, lag: 1.1, r: 2.2, p: [4, 12], act: ['dab', 8, 2.2, 1, .5], fear: 9, rest: [[21, 6]], kid: 'duckling', k: 2 }), slots: [['Перья', '#b8a88a', 'plain'], ['Голова', '#2f7a4a', 'plain'], ['Клюв', '#e8b03a', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(0, 0, 2, 5, 2, 4, 0); m.box(1, 0, 1, 3, 2, 6, 0); m.box(1, 2, 1, 3, 1, 5, 0, 3); m.box(1, 0, 6, 3, 2, 1, 0, 2);
  m.box(1, 2, 5, 3, 1, 2, 0, 2); m.box(1, 3, 5, 3, 1, 2, 0, 7); m.box(1, 4, 5, 3, 2, 2, 1); m.box(1, 4, 7, 3, 1, 1, 2); m.set(1, 5, 6, 3); m.set(3, 5, 6, 3);
  sway(m, 'y', [2.5, 2.5, 1], .3, 1.2, () => { m.box(1, 2, 0, 3, 1, 1, 0, 6); m.set(2, 3, 0, 0, 6); });
});
item('swan', { real: 1.5, name: 'Лебедь', cat: 'birds', emoji: '🦢', size: [5, 9, 12], animal: A('swim', 3, 1, ['lake']), slots: [['Перья', '#f8f8f4', 'plain'], ['Клюв', '#e8843a', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(0, 0, 2, 5, 2, 6, 0); m.box(1, 0, 1, 3, 2, 8, 0); m.box(1, 2, 1, 3, 1, 7, 0, 5); m.box(0, 2, 2, 1, 2, 5, 0, 5); m.box(4, 2, 2, 1, 2, 5, 0, 5);
  m.box(2, 2, 8, 1, 7, 1, 0); m.box(2, 7, 9, 1, 2, 2, 0); m.set(2, 8, 10, 2); m.set(2, 7, 11, 1);
  sway(m, 'y', [2.5, 2.5, 1], .25, 1.6, () => { m.box(1, 2, 0, 3, 1, 1, 0, 6); m.set(2, 3, 0, 0, 6); });
});

// ---------- wild ----------
item('deer', { name: 'Олень', cat: 'wild', emoji: '🦌', size: [12, 43, 36], animal: A('walk', 10, 1, ['forest', 'meadow']), slots: [['Шерсть', '#a8703a', 'fabric'], ['Брюшко', '#ecdcc0', 'fabric'], ['Рога', '#d8c8a0', 'plain'], ['Копыта и нос', '#1b1b1f', 'plain']] }, m => {
  m.box(2, 16, 1, 8, 10, 25, 0); m.box(3, 16, 2, 6, 1, 23, 1); m.box(3, 19, 1, 6, 5, 1, 1);
  m.box(3, 22, 24, 6, 7, 4, 0); m.box(3, 26, 26, 6, 6, 4, 0); m.box(4, 22, 27, 4, 4, 1, 1);
  m.box(3, 29, 28, 6, 6, 5, 0); m.box(4, 29, 33, 4, 4, 3, 0, 5); m.box(5, 31, 35, 2, 2, 1, 3); m.set(3, 32, 31, 3); m.set(8, 32, 31, 3);
  m.box(1, 33, 28, 2, 2, 1, 0, 3); m.box(9, 33, 28, 2, 2, 1, 0, 3);
  for (const [dx, y, dz] of [[1, 35, 0], [1, 36, 0], [2, 36, 0], [2, 37, 0], [3, 37, 0], [3, 38, 0], [3, 39, 0], [4, 39, 0], [4, 40, 0], [4, 41, 0], [4, 42, 0], [1, 36, 1], [1, 36, 2], [1, 37, 2], [3, 39, 1], [3, 39, 2], [3, 40, 2], [4, 40, -1], [4, 40, -2], [4, 41, -2]]) { m.set(6 + dx, y, 29 + dz, 2); m.set(5 - dx, y, 29 + dz, 2); }
  legs4(m, [3, 7], [2, 22], 2, 2, 17, .7, (x, z) => { m.box(x, 2, z, 2, 15, 2, 0, 3); m.box(x, 0, z, 2, 2, 2, 3); });
  sway(m, 'z', [6, 25, .5], .3, 1.4, () => m.box(5, 21, 0, 2, 4, 1, 1));
});
item('fox', { name: 'Лиса', cat: 'wild', emoji: '🦊', size: [5, 11, 24], animal: A('walk', 9, 1, ['forest', 'meadow']), slots: [['Шерсть', '#d8702a', 'fabric'], ['Грудка', '#f4efe2', 'fabric'], ['Лапы и нос', '#2a2018', 'plain']] }, m => {
  m.box(1, 4, 8, 3, 4, 10, 0); m.box(1, 4, 9, 3, 1, 9, 1);
  m.box(0, 5, 18, 5, 4, 4, 0); m.set(0, 5, 21, 1); m.set(4, 5, 21, 1); m.box(1, 5, 22, 3, 1, 2, 1); m.box(1, 6, 22, 3, 1, 2, 0, 5); m.set(2, 6, 23, 2); m.set(0, 7, 21, 2); m.set(4, 7, 21, 2);
  for (const x of [0, 4]) { m.set(x, 9, 19, 0); m.set(x, 10, 19, 2); }
  legs4(m, [1, 3], [9, 16], 1, 1, 4.5, .25, (x, z) => { m.box(x, 2, z, 1, 2, 1, 0, 3); m.box(x, 0, z, 1, 2, 1, 2); }, .6);
  sway(m, 'y', [2.5, 6, 8], .25, 1.8, () => { m.box(1, 5, 3, 3, 3, 5, 0); m.box(1, 5, 1, 3, 3, 2, 1); m.set(2, 6, 0, 1); });
});
item('wolf', { name: 'Волк', cat: 'wild', emoji: '🐺', size: [8, 17, 28], animal: A('walk', 9, 1, ['forest', 'mountain', 'snow']), slots: [['Шерсть', '#8a8a8e', 'fabric'], ['Грудка', '#d8d4cc', 'fabric'], ['Глаза', '#e8b83a', 'plain'], ['Нос', '#1b1b1f', 'plain']] }, m => {
  m.box(1, 7, 6, 6, 6, 14, 0); m.box(2, 7, 7, 4, 1, 12, 1); m.box(2, 7, 19, 4, 3, 1, 1); m.box(1, 12, 14, 6, 1, 6, 0, 3);
  m.box(1, 10, 20, 6, 5, 5, 0); m.box(2, 10, 25, 4, 2, 3, 1); m.box(2, 12, 25, 4, 1, 3, 0); m.box(3, 12, 27, 2, 1, 1, 3); m.set(2, 13, 24, 2); m.set(5, 13, 24, 2);
  m.box(1, 15, 21, 2, 2, 1, 0, 3); m.box(5, 15, 21, 2, 2, 1, 0, 3);
  legs4(m, [1, 5], [7, 17], 2, 2, 8, .4, (x, z) => m.box(x, 0, z, 2, 7, 2, 0, 3));
  sway(m, 'y', [4, 10.5, 6], .2, 2, () => { m.box(3, 9, 2, 2, 3, 4, 0, 3); m.box(3, 8, 0, 2, 3, 2, 0, 2); });
});
item('bear', { name: 'Медведь', cat: 'wild', emoji: '🐻', size: [16, 26, 40], animal: A('walk', 5, 1, ['forest', 'mountain']), slots: [['Шерсть', '#6a4a30', 'fabric'], ['Мордочка', '#b08a5a', 'fabric'], ['Нос и глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(0, 10, 2, 16, 14, 28, 0); for (const x of [0, 15]) m.del(x, 23, 2, 1, 1, 28);
  m.box(2, 24, 17, 12, 2, 10, 0); m.box(7, 19, 1, 2, 2, 1, 0, 3);
  m.box(3, 12, 30, 10, 10, 6, 0); m.box(5, 12, 36, 6, 5, 3, 1); m.box(7, 15, 38, 2, 2, 1, 2); m.set(5, 18, 35, 2); m.set(10, 18, 35, 2);
  m.box(3, 22, 31, 2, 2, 2, 0, 3); m.box(11, 22, 31, 2, 2, 2, 0, 3);
  legs4(m, [1, 10], [3, 23], 5, 5, 12, 1, (x, z) => { m.box(x, 2, z, 5, 10, 5, 0, 3); m.box(x, 0, z, 5, 2, 6, 0, 2); });
});
item('rabbit', { name: 'Заяц', cat: 'wild', emoji: '🐇', size: [3, 8, 8], animal: A('hop', 8, 1, ['meadow', 'forest']), slots: [['Шерсть', '#b89a72', 'fabric'], ['Брюшко', '#f4efe2', 'fabric'], ['Нос и глаза', '#2a2622', 'plain']] }, m => {
  m.box(0, 1, 1, 3, 3, 4, 0); m.box(0, 4, 2, 3, 1, 2, 0); m.box(1, 2, 0, 1, 2, 1, 1); m.set(1, 1, 5, 1);
  m.box(0, 2, 5, 3, 3, 3, 0); m.set(1, 3, 7, 2); m.set(0, 4, 6, 2); m.set(2, 4, 6, 2);
  sway(m, 'x', [1.5, 5, 5.5], .15, 3, () => { m.box(0, 5, 5, 1, 3, 1, 0, 3); m.box(2, 5, 5, 1, 3, 1, 0, 3); });
  for (const x of [0, 2]) {   // a jump: the hind legs push together, the front ones in the opposite phase
    leg(m, [x + .5, 2.5, 2.5], 0, .4, () => m.box(x, 0, 1, 1, 1, 3, 0, 3), .6);
    leg(m, [x + .5, 2, 5.5], PI, .4, () => m.box(x, 0, 5, 1, 2, 1, 0, 3));
  }
});
item('squirrel', { name: 'Белка', cat: 'wild', emoji: '🐿️', size: [3, 7, 8], animal: A('walk', 7, 1, ['forest', 'town']), slots: [['Шерсть', '#c8642a', 'fabric'], ['Брюшко', '#f4e6d0', 'fabric'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(0, 1, 2, 3, 3, 3, 0); m.box(0, 1, 3, 3, 1, 2, 1);
  m.box(0, 2, 5, 3, 3, 2, 0); m.set(1, 2, 6, 1); m.set(1, 2, 7, 1); m.set(0, 3, 6, 2); m.set(2, 3, 6, 2); m.set(0, 5, 5, 0, 3); m.set(2, 5, 5, 0, 3);
  legs4(m, [0, 2], [2, 4], 1, 1, 1.5, .2, (x, z) => m.set(x, 0, z, 0, 3), .6);
  sway(m, 'x', [1.5, 2.5, 1.5], .15, 1.5, () => { m.set(1, 2, 1, 0); m.box(0, 3, 0, 3, 3, 2, 0, 5); m.box(0, 6, 1, 3, 1, 2, 0, 5); });
});
item('hedgehog', { name: 'Ёж', cat: 'wild', emoji: '🦔', size: [5, 4, 8], animal: A('walk', 2, 1, ['forest', 'meadow']), slots: [['Иголки', '#6a5a48', 'plain'], ['Мордочка', '#d8b890', 'plain'], ['Нос и глаза', '#1b1b1f', 'plain']] }, m => {
  const spines = (x, y, z, w, h, d) => m.fn(x, y, z, w, h, d, (i, j, k) => [0, (x + i + y + j + z + k) & 1 ? 2 : 5]);   // a "prickly" checkerboard of shades
  spines(0, 1, 1, 5, 2, 5); spines(1, 1, 0, 3, 2, 1); spines(1, 3, 1, 3, 1, 4);
  m.box(1, 1, 6, 3, 2, 1, 1); m.set(1, 2, 6, 2); m.set(3, 2, 6, 2); m.set(2, 1, 7, 2);
  legs4(m, [1, 3], [1, 4], 1, 1, 1.5, .25, (x, z) => m.set(x, 0, z, 1, 3), .6);
});
item('frog', { name: 'Лягушка', cat: 'aqua', emoji: '🐸', size: [4, 4, 4], animal: A('hop', 3, 1, ['lake']), slots: [['Кожа', '#5aa83a', 'plain'], ['Брюшко', '#d8e0a0', 'plain'], ['Глаза', '#f0d040', 'plain']] }, m => {
  m.box(0, 1, 0, 4, 2, 4, 0); m.box(0, 1, 3, 4, 1, 1, 1); m.box(1, 2, 1, 2, 1, 1, 0, 3); m.set(0, 3, 2, 2); m.set(3, 3, 2, 2);
  for (const x of [0, 3]) {
    leg(m, [x + .5, 1.5, 1], 0, .5, () => m.box(x, 0, 0, 1, 1, 2, 0, 3), .7);
    leg(m, [x + .5, 1.5, 3.5], PI, .5, () => m.set(x, 0, 3, 0, 3));
  }
});
item('fish', { name: 'Рыба', cat: 'aqua', emoji: '🐟', size: [3, 5, 8], animal: A('swim', 4, 1, [], { w: 'fs', d: [2.5, 22], n: [3, 5], y: 'mid', lag: .25, r: 2.6, fear: 8, k: .35 }), slots: [['Чешуя', '#e8843a', 'plain'], ['Брюшко', '#f4e0c0', 'plain'], ['Плавники', '#d8502a', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(1, 1, 3, 1, 3, 4, 0); m.set(1, 2, 2, 0); m.set(1, 2, 7, 0); m.box(0, 2, 3, 3, 1, 3, 0); m.box(1, 1, 3, 1, 1, 3, 1);
  m.box(1, 4, 3, 1, 1, 2, 2); m.set(1, 0, 4, 2); m.set(0, 2, 5, 3); m.set(2, 2, 5, 3);
  m.part({ t: 'swing', axis: 'y', p: [1.5, 2.5, 2], amp: .5, period: .6 }, () => { m.set(1, 2, 1, 2); m.box(1, 1, 0, 1, 3, 1, 2); });
});

// ---------- birds and insects ----------
item('sparrow', { real: 0.3, name: 'Воробей', cat: 'birds', emoji: '🐦', size: [13, 4, 6], animal: A('fly', 14, 1, ['town', 'meadow', 'forest']), slots: [['Перья', '#8a6238', 'plain'], ['Грудка', '#d8c8b0', 'plain'], ['Клюв', '#d8a048', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(5, 0, 1, 3, 3, 3, 0); m.box(5, 0, 1, 3, 1, 3, 1); m.box(5, 1, 0, 3, 1, 1, 0, 3);
  m.box(5, 1, 4, 3, 3, 1, 0); m.box(5, 3, 3, 3, 1, 1, 0); m.box(5, 1, 4, 3, 1, 1, 1); m.set(6, 2, 5, 2); m.set(5, 2, 4, 3); m.set(7, 2, 4, 3);
  wings(m, 5, 8, 2.5, 2, .9, .25, sx => { for (let i = 0; i < 5; i++) m.box(sx(i), 2, 1, 1, 1, i < 3 ? 3 : 5 - i, 0, i < 3 ? 3 : 2); });
});
// a pigeon on the ground: wings folded on its sides, the head nods while it walks and pecks (the town flocks of 79_plaza_life.js fly as a grey sparrow model)
item('pigeon', { name: 'Голубь', en: 'Pigeon', cat: 'birds', emoji: '🕊️', size: [5, 6, 8], animal: A('walk', 2, 1, []), slots: [['Перья', '#9aa0aa', 'plain'], ['Крылья', '#6c717a', 'plain'], ['Грудка', '#4d8a7a', 'plain'], ['Клюв', '#d4707a', 'plain'], ['Глаза', '#e8803a', 'plain']] }, m => {
  m.set(1, 0, 3, 3); m.set(3, 0, 3, 3);                                     // feet
  m.box(1, 1, 1, 3, 3, 5, 0); m.box(1, 1, 2, 3, 1, 3, 0, 5);                  // the body, a paler belly
  m.box(0, 2, 1, 1, 2, 4, 1); m.box(4, 2, 1, 1, 2, 4, 1);                     // folded wings with two dark bars
  m.set(0, 2, 2, 1, 1); m.set(4, 2, 2, 1, 1); m.set(0, 2, 3, 1, 1); m.set(4, 2, 3, 1, 1);
  m.box(1, 2, 0, 3, 1, 1, 1, 2);                                              // the tail
  m.box(1, 3, 5, 3, 1, 1, 2);                                                 // the shining neck
  m.part({ t: 'swing', axis: 'x', p: [2.5, 3.5, 5], amp: .45, period: .42, walk: 1 }, () => {
    m.box(1, 4, 5, 3, 1, 1, 2); m.box(1, 5, 5, 3, 1, 2, 0, 5); m.set(2, 4, 6, 0, 5); m.set(2, 4, 7, 3, 1); m.set(1, 5, 6, 4); m.set(3, 5, 6, 4);
  });
});
item('eagle', { real: 2.0, name: 'Орёл', cat: 'birds', emoji: '🦅', size: [32, 5, 14], animal: A('fly', 16, 1, ['mountain', 'forest']), slots: [['Перья', '#4a3424', 'plain'], ['Голова и хвост', '#f4efe2', 'plain'], ['Клюв', '#e8b03a', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(14, 1, 3, 4, 3, 6, 0); m.box(14, 0, 4, 4, 1, 4, 0, 3); m.box(14, 2, 0, 4, 1, 3, 1); m.box(13, 2, 0, 6, 1, 1, 1);
  m.box(14, 2, 9, 4, 3, 3, 1); m.box(15, 3, 12, 2, 1, 2, 2); m.box(15, 2, 13, 2, 1, 1, 2); m.set(14, 3, 11, 3); m.set(17, 3, 11, 3);
  wings(m, 14, 18, 3.5, 6, .7, .6, sx => {
    for (let i = 0; i < 12; i++) m.box(sx(i), 3, i < 6 ? 3 : 4, 1, 1, i < 6 ? 6 : 5, 0, 3);
    for (const z of [4, 6, 8]) m.box(Math.min(sx(12), sx(13)), 3, z, 2, 1, 1, 0, 2);   // "fingers" of the flight feathers
  });
});
// a night bird (72_night.js places it): perched, the wings are folded down along its sides; in the air (inst.act 1) they come up level and beat slowly
item('owl', { name: 'Сова', en: 'Owl', cat: 'birds', emoji: '🦉', size: [9, 14, 9], animal: A('fly', 6, 1, []), slots: [['Перья', '#7a5a3a', 'plain'], ['Грудка', '#e8d8b8', 'plain'], ['Клюв и лапы', '#c8a050', 'plain'], ['Глаза', '#f0b020', 'plain'], ['Крылья', '#5a4028', 'plain']] }, m => {
  m.set(3, 0, 5, 2); m.set(5, 0, 5, 2); m.set(3, 0, 6, 2); m.set(5, 0, 6, 2);                         // talons
  m.box(2, 1, 2, 5, 7, 5, 0); m.box(3, 2, 6, 3, 5, 1, 1); for (const y of [3, 5]) { m.set(3, y, 6, 0); m.set(5, y + 1, 6, 0); }   // the body, a pale streaked breast
  m.box(3, 1, 0, 3, 3, 2, 4);                                                                        // the tail
  m.box(1, 8, 2, 7, 5, 6, 0); m.box(2, 8, 7, 5, 4, 1, 1);                                            // the round head and its facial disc
  m.box(2, 10, 8, 2, 2, 1, 3); m.box(5, 10, 8, 2, 2, 1, 3); m.set(3, 10, 8, 4); m.set(5, 10, 8, 4); m.set(4, 9, 8, 2); m.set(4, 8, 8, 2);   // eyes, beak
  m.set(1, 13, 3, 0); m.set(7, 13, 3, 0);                                                            // ear tufts
  for (const [x, s] of [[1, -1], [7, 1]]) m.part({ t: 'act', axis: 'z', p: [x + .5, 7.5, 4.5], lift: s * 1.45, amp: s * .55, period: .7 }, () => { m.box(x, 2, 2, 1, 6, 5, 4); m.box(x, 4, 2, 1, 3, 4, 0, 3); });
});
// bats come out at dusk (72_night.js): a dark body, membranes on thin fingers, big ears
item('bat', { real: 0.35, name: 'Летучая мышь', en: 'Bat', cat: 'birds', emoji: '🦇', size: [13, 3, 5], animal: A('fly', 8, 1, []), slots: [['Шерсть', '#3a2c28', 'plain'], ['Крылья', '#5a4440', 'plain'], ['Глаза', '#e8d870', 'plain']] }, m => {
  m.box(5, 0, 1, 3, 2, 3, 0); m.box(5, 1, 4, 3, 1, 1, 0); m.set(5, 2, 4, 0); m.set(7, 2, 4, 0); m.set(5, 1, 4, 2); m.set(7, 1, 4, 2);
  wings(m, 5, 8, 1.5, 2.5, 1.1, .14, sx => { for (let i = 0; i < 5; i++) m.box(sx(i), 1, i < 2 ? 0 : 1, 1, 1, i < 2 ? 4 : 5 - i, 1, i === 1 || i === 3 ? 3 : 0); });
});
item('seagull', { real: 1.35, name: 'Чайка', cat: 'birds', emoji: '🕊️', size: [21, 4, 12], animal: A('fly', 14, 1, ['sea', 'lake']), slots: [['Перья', '#f4f4f0', 'plain'], ['Крылья', '#a8b0b8', 'plain'], ['Клюв', '#e8b03a', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(9, 0, 3, 3, 3, 5, 0); m.box(9, 2, 3, 3, 1, 5, 1); m.box(9, 1, 0, 3, 1, 3, 0, 5);
  m.box(9, 1, 8, 3, 3, 2, 0); m.box(10, 2, 10, 1, 1, 2, 2); m.set(9, 2, 9, 3); m.set(11, 2, 9, 3);
  const len = [4, 4, 4, 4, 3, 3, 2, 2, 1];
  wings(m, 9, 12, 2.5, 5, .8, .45, sx => len.forEach((n, i) => m.box(sx(i), 2, 8 - (i > 5) - (i > 7) - n, 1, 1, n, 1, i > 6 ? 0 : 4)));
});
item('butterfly', { name: 'Бабочка', cat: 'birds', emoji: '🦋', size: [7, 1, 3], animal: A('fly', 3, 1, ['meadow', 'forest', 'town']), slots: [['Крылья', '#f08a2a', 'plain'], ['Узор', '#2a2622', 'plain'], ['Тельце', '#3a2c22', 'plain']] }, m => {
  m.box(3, 0, 0, 1, 1, 3, 2);
  wings(m, 3, 4, .5, 1.5, 1.1, .3, sx => { m.box(sx(0), 0, 0, 1, 1, 3, 0); m.box(sx(1), 0, 0, 1, 1, 3, 0); m.set(sx(1), 0, 0, 0, 6); m.box(sx(2), 0, 1, 1, 1, 2, 1); });
});
item('bee', { name: 'Пчела', cat: 'birds', emoji: '🐝', size: [6, 2, 4], animal: A('fly', 4, 1, ['meadow', 'forest']), slots: [['Тельце', '#f0c020', 'plain'], ['Полоски', '#2a2622', 'plain'], ['Крылья', '#d8ecf4', 'plain']] }, m => {
  for (let z = 0; z < 4; z++) m.box(2, 0, z, 2, 2, 1, z & 1);
  wings(m, 2, 4, 1.5, 2, 1, .2, sx => { m.box(sx(0), 1, 1, 1, 1, 2, 2); m.box(sx(1), 1, 1, 1, 1, 2, 2, 5); });
});

// ---------- desert, snow, sea ----------
// A dromedary in caravan dress: a saddle with a pommel on the hump and a fringed cloth over the sides; it can be ridden (Drive.horse, TOWN_VEH.camel).
// It paces: the two legs of one side step together (ph by side, not diagonal like legs4), which rolls the body from side to side, the walk
// it is known for (the rider sways with it, see Drive.stride); the neck nods twice per stride.
// a camel has no stirrups: its rider's feet hang against the saddle cloth (grip f)
item('camel', { real: [null, null, 3.0], name: 'Верблюд', cat: 'wild', emoji: '🐪', size: [12, 43, 48], grip: [{ g: [[4.5, 41, 22], [7.5, 41, 22]], f: [[-.5, 27, 17], [12.5, 27, 17]] }], animal: A('walk', 5, 1, ['desert']), slots: [['Шерсть', '#c8a060', 'fabric'], ['Копыта и нос', '#3a2c20', 'plain'], ['Попона', '#b8322a', 'fabric']] }, m => {
  m.box(1, 20, 2, 10, 11, 30, 0); for (const x of [1, 10]) m.del(x, 30, 2, 1, 1, 30);
  m.box(2, 31, 9, 8, 3, 14, 0); m.box(3, 34, 11, 6, 2, 10, 0); m.box(4, 36, 13, 4, 1, 6, 0, 5);   // hump
  // the saddle: a leather pad on the hump with a pommel in front and a low cantle behind; the cloth hangs down both sides with a fringe
  m.box(3, 37, 13, 6, 1, 7, 1, 3); m.box(5, 37, 20, 2, 3, 1, 1, 2); m.set(5, 40, 20, 2, 6); m.set(6, 40, 20, 2, 6); m.box(4, 37, 12, 4, 2, 1, 1, 3);
  for (const x of [0, 11]) { m.box(x, 25, 10, 1, 6, 13, 2); m.box(x, 30, 10, 1, 1, 13, 2, 6); for (let z = 10; z < 23; z += 2) m.set(x, 24, z, 2, 3); }
  m.box(1, 31, 7, 10, 1, 2, 2); m.box(1, 31, 23, 10, 1, 2, 2);   // its ends over the back, before and behind the hump
  m.part({ t: 'swing', axis: 'x', p: [6, 27, 33], amp: .07, period: .6, walk: 1, ph: 0, grip: { r: [[3, 36.5, 42], [9, 36.5, 42]] } }, () => {   // the neck and the head nod at every step (a walk part: only while it goes); the reins end at the halter
    m.box(3, 24, 32, 6, 7, 4, 0); m.box(4, 28, 35, 4, 12, 4, 0);   // neck
    m.box(3, 37, 37, 6, 5, 7, 0); m.box(4, 36, 44, 4, 4, 3, 0, 5); m.set(4, 38, 46, 1); m.set(7, 38, 46, 1); m.set(3, 40, 42, 1); m.set(8, 40, 42, 1); m.set(3, 42, 38, 0, 3); m.set(8, 42, 38, 0, 3);
    m.box(3, 36, 40, 1, 1, 4, 2); m.box(8, 36, 40, 1, 1, 4, 2);   // the halter
  });
  // the legs: walking ones that also fold under the body when it kneels for a rider or to rest (inst.act 0…1, Drive.kneel): the front ones fold back, the hind ones forward
  for (const [i, x] of [[0, 2], [1, 7]]) for (const z of [3, 27]) m.part({ t: 'act', axis: 'x', p: [x + 1.5, 22, z + 1.5], lift: z > 9 ? 1.45 : -1.45, amp: 0, period: 1, walk: 1, wa: .3, wp: 1.2, ph: i ? PI : 0 },
    () => { m.box(x, 1, z, 3, 21, 3, 0, 3); m.box(x, 10, z, 3, 2, 3, 0, 2); m.box(x, 0, z, 3, 1, 3, 1); });
  sway(m, 'z', [6, 29, 1.5], .12, 2.4, () => { m.box(5, 19, 1, 2, 10, 1, 0, 3); m.box(5, 17, 1, 2, 2, 1, 0, 1); });
});
item('penguin', { name: 'Пингвин', cat: 'birds', emoji: '🐧', size: [7, 12, 6], animal: A('walk', 3, 1, ['snow']), slots: [['Спина', '#2a2c34', 'plain'], ['Брюшко', '#f4f4f0', 'plain'], ['Клюв и лапы', '#e8943a', 'plain'], ['Глаза', '#f4f4f0', 'plain']] }, m => {
  m.box(1, 1, 1, 5, 11, 4, 0); m.del(1, 11, 1, 1, 1, 4); m.del(5, 11, 1, 1, 1, 4); m.box(2, 1, 4, 3, 8, 1, 1); m.box(2, 1, 0, 3, 1, 1, 0, 3);
  m.set(2, 10, 4, 3); m.set(4, 10, 4, 3); m.set(3, 10, 5, 2);
  for (const [x, ph] of [[1, 0], [4, PI]]) leg(m, [x + 1, 2.5, 4.5], ph, .4, () => m.box(x, 0, 3, 2, 1, 3, 2), .4);
  for (const [x, ph] of [[0, PI], [6, 0]]) leg(m, [x + .5, 8, 2.5], ph, .4, () => m.box(x, 3, 2, 1, 5, 2, 0, 3), .4);   // the flippers flap while walking
});
item('crab', { name: 'Краб', cat: 'aqua', emoji: '🦀', size: [8, 4, 6], animal: A('walk', 2, 1, ['sea']), slots: [['Панцирь', '#d8502a', 'plain'], ['Клешни', '#e8703a', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(2, 1, 0, 4, 2, 4, 0); m.box(3, 2, 1, 2, 1, 2, 0, 5); m.set(2, 3, 3, 2); m.set(5, 3, 3, 2);
  m.box(1, 1, 4, 2, 2, 2, 1); m.del(2, 2, 5, 1, 1, 1); m.box(5, 1, 4, 2, 2, 2, 1); m.del(5, 2, 5, 1, 1, 1);
  for (const s of [0, 1]) for (const k of [0, 1]) m.part({ t: 'swing', axis: 'y', p: [s ? 6 : 2, 1.5, k * 2 + .5], amp: .25, period: .3, walk: 1, ph: s ^ k ? PI : 0 }, () => { m.set(s ? 6 : 1, 1, k * 2, 0, 3); m.box(s ? 7 : 0, 0, k * 2, 1, 2, 1, 0, 3); });
});
item('turtle', { name: 'Черепаха', cat: 'aqua', emoji: '🐢', size: [7, 4, 12], animal: A('walk', 1, 1, ['sea', 'lake']), slots: [['Панцирь', '#5a7a3a', 'plain'], ['Кожа', '#9ab068', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(1, 1, 2, 5, 1, 7, 0, 2); m.box(2, 1, 1, 3, 1, 9, 0, 2); m.box(1, 2, 2, 5, 1, 7, 0); m.box(2, 2, 1, 3, 1, 9, 0); m.box(2, 3, 2, 3, 1, 7, 0, 5); for (const z of [3, 5, 7]) m.set(3, 3, z, 0, 3);
  m.box(2, 1, 10, 3, 2, 2, 1); m.set(2, 2, 11, 2); m.set(4, 2, 11, 2); m.set(3, 1, 0, 1);
  legs4(m, [0, 6], [2, 8], 1, 1, 1.5, 1, (x, z, f) => { m.box(x, 0, z, 1, 2, 1, 1); if (f) m.set(x, 0, z + 1, 1); }, .4);
});

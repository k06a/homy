import { item } from '../dsl.mjs';
import { tack, TACK_F } from './95_animals.mjs';

// Visitors from space and fairy-tale creatures (cat: 'animal', with animal.kind 'alien' | 'magic'): they live by the same rules as the animals
// (see 95_animals.mjs: they face +z, stand on y = 0, are centred on x) and are switched on and off as categories of their own.
const PI = Math.PI;
const A = (move, speed, biome, kind) => ({ move, speed, wild: 1, biome, kind });
const leg = (m, p, ph, period, f, amp = .5) => m.part({ t: 'swing', axis: 'x', p, amp, period, walk: 1, ph }, f);
const legs4 = (m, xs, zs, w, d, hip, period, f, amp) => xs.forEach((x, i) => zs.forEach((z, k) => leg(m, [x + w / 2, hip, z + d / 2], i ^ k ? PI : 0, period, () => f(x, z, k), amp)));
const sway = (m, axis, p, amp, period, f) => m.part({ t: 'swing', axis, p, amp, period }, f);
const wings = (m, xl, xr, y, z, amp, period, f) => {
  m.part({ t: 'swing', axis: 'z', p: [xl, y, z], amp: -amp, period, walk: 1 }, () => f(i => xl - 1 - i));
  m.part({ t: 'swing', axis: 'z', p: [xr, y, z], amp, period, walk: 1 }, () => f(i => xr + i));
};

// ---------- visitors from space ----------
// a little green man: a big head with black eyes, antennae with glowing tips
item('alien', { name: 'Инопланетянин', cat: 'myth', emoji: '👽', size: [10, 24, 8], animal: A('walk', 4, ['meadow', 'desert', 'town', 'forest', 'snow', 'mountain'], 'alien'), slots: [['Кожа', '#7fd45a', 'plain'], ['Костюм', '#b9c4d4', 'metal'], ['Глаза', '#14141c', 'glass'], ['Огоньки', '#7af0ff', 'glow']] }, m => {
  m.box(3, 6, 2, 4, 6, 4, 1); m.box(3, 8, 2, 4, 1, 4, 3); m.set(4, 10, 5, 3); m.set(5, 10, 5, 3);            // suit with a glowing belt
  m.box(4, 12, 3, 2, 1, 2, 0);                                                                                  // neck
  m.ell(5, 17, 4, 4.4, 4.4, 3.6, 0); m.box(2, 16, 6, 2, 3, 1, 2); m.box(6, 16, 6, 2, 3, 1, 2); m.box(4, 14, 7, 2, 1, 1, 0, 2);   // head, eyes, mouth
  for (const x of [3, 6]) { m.box(x, 21, 4, 1, 2, 1, 0, 3); m.set(x, 23, 4, 3); }                             // antennae
  leg(m, [4, 6, 4], 0, .5, () => { m.box(3, 1, 3, 2, 5, 2, 1, 3); m.box(3, 0, 3, 2, 1, 3, 1, 2); });
  leg(m, [6, 6, 4], PI, .5, () => { m.box(5, 1, 3, 2, 5, 2, 1, 3); m.box(5, 0, 3, 2, 1, 3, 1, 2); });
  m.part({ t: 'swing', axis: 'x', p: [2.5, 11, 4], amp: .5, period: .5, walk: 1, ph: PI }, () => { m.box(2, 6, 3, 1, 6, 2, 1, 3); m.box(2, 5, 3, 1, 1, 2, 0); });
  m.part({ t: 'swing', axis: 'x', p: [7.5, 11, 4], amp: .5, period: .5, walk: 1 }, () => { m.box(7, 6, 3, 1, 6, 2, 1, 3); m.box(7, 5, 3, 1, 1, 2, 0); });
});
// a flying saucer: a metal disc with a glass dome, a ring of running lights and a glowing hatch underneath
item('ufo', { name: 'Летающая тарелка', cat: 'myth', emoji: '🛸', size: [40, 16, 40], animal: A('fly', 11, ['meadow', 'desert', 'town', 'forest', 'snow', 'mountain', 'lake', 'sea'], 'alien'), slots: [['Корпус', '#aeb6c4', 'metal'], ['Купол', '#9fe8f0', 'glass'], ['Огни', '#ffe45a', 'glow'], ['Луч', '#7af0ff', 'glow'], ['Пилот', '#7fd45a', 'plain']] }, m => {
  m.ell(20, 6, 20, 19.5, 3.4, 19.5, 0); m.ell(20, 4.5, 20, 12, 3, 12, 0, 3); m.cyl(20, 1, 20, 6, 2, 3);       // disc, belly, hatch
  m.ell(20, 9, 20, 8.5, 6.5, 8.5, 1); m.del(0, 0, 0, 40, 1, 40);
  m.del(14, 9, 14, 12, 5, 12);                                                                                  // hollow dome
  m.ell(20, 11, 20, 2.6, 2.8, 2.4, 4); m.set(19, 11, 22, 3, 1); m.set(21, 11, 22, 3, 1); m.box(19, 8, 19, 3, 1, 3, 4, 3);   // the pilot's head peeking out
  m.part({ t: 'spin', axis: 'y', p: [20, 6, 20], speed: 1.6 }, () => { for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, x = Math.round(19.5 + Math.cos(a) * 18.4), z = Math.round(19.5 + Math.sin(a) * 18.4); m.box(Math.min(x, 38), 6, Math.min(z, 38), 2, 1, 2, 2, i % 2 ? 4 : 7); } });
  m.part({ t: 'blink', period: 1.4, duty: .6 }, () => m.cyl(20, 0, 20, 4, 1, 3, 7));
});

// ---------- fairy-tale creatures ----------
// a dragon: a long body with a spiked back, horns, big leathery wings
// a dragon's rider kneels up on its back: the feet against the flanks behind the wings (grip f)
item('dragon', { name: 'Дракон', cat: 'myth', emoji: '🐉', size: [72, 26, 80], grip: [{ g: [[33.5, 20, 47], [38.5, 20, 47]], r: [[33, 19.5, 73], [39, 19.5, 73]], f: [[28.5, 9, 38], [43.5, 9, 38]] }], animal: A('fly', 15, ['mountain', 'forest', 'snow', 'desert', 'meadow'], 'magic'), slots: [['Чешуя', '#c8372d', 'plain'], ['Брюхо', '#f0c060', 'plain'], ['Крылья', '#8a2a24', 'fabric'], ['Рога и когти', '#f4efe2', 'plain'], ['Глаза', '#ffe45a', 'glow']] }, m => {
  m.ell(36, 10, 38, 6.5, 6, 15, 0); m.ell(36, 7, 38, 5, 3.4, 13, 1);                                            // body and belly
  for (let i = 0; i < 22; i++) { const z = 23 - i, r = Math.max(1, 5 - i * .2), y = Math.round(9 - i * .12); m.box(Math.round(36 - r), y - Math.ceil(r * .7), z, Math.round(r * 2), Math.ceil(r * 1.4), 1, 0); }   // tail
  m.box(33, 6, 0, 6, 1, 4, 3); m.box(34, 6, 4, 4, 1, 2, 3);                                                     // tail spade
  for (let i = 0; i < 10; i++) m.box(33, 11 + i, 50 + i, 6, 6, 2, 0);                                           // neck
  for (let i = 0; i < 10; i++) m.box(34, 10 + i, 51 + i, 4, 1, 2, 1);
  m.box(32, 19, 60, 8, 6, 8, 0); m.box(33, 19, 68, 6, 4, 8, 0); m.box(33, 18, 68, 6, 1, 7, 1); m.box(33, 19, 76, 6, 2, 1, 0, 3);   // head, snout, jaw
  m.set(33, 22, 76, 0, 2); m.set(38, 22, 76, 0, 2); m.box(32, 22, 65, 1, 2, 2, 4); m.box(39, 22, 65, 1, 2, 2, 4);                // nostrils, eyes
  for (const x of [33, 38]) { m.box(x, 25, 59, 1, 1, 3, 3); m.box(x, 24, 61, 1, 1, 2, 3); }                     // horns
  for (let z = 26; z < 60; z += 4) m.box(36, z < 50 ? 16 : 17 + Math.round((z - 50) * .9), z, 1, 2, 2, 3, 3);    // spikes
  legs4(m, [29, 39], [29, 44], 4, 4, 6, 1, (x, z) => { m.box(x, 1, z, 4, 6, 4, 0, 3); m.box(x, 0, z + 1, 4, 1, 4, 3); }, .25);
  wings(m, 30, 42, 13, 40, .55, 1.1, sx => {
    for (let i = 0; i < 30; i++) {
      const lead = 50 - Math.round(i * .25), len = Math.max(5, Math.round(24 - i * .55 - (i % 10 > 6 ? 4 : 0)));   // a scalloped trailing edge
      m.box(sx(i), 13, lead - len, 1, 1, len, 2, i % 10 === 0 ? 2 : 4); m.box(sx(i), 13, lead, 1, 1, 2, 0, 3);      // membrane and the arm bone
    }
    m.box(sx(29), 13, 44, 1, 1, 2, 3);
  });
});
// a unicorn: a white horse with a rainbow mane and a golden horn
item('unicorn', { name: 'Единорог', cat: 'myth', emoji: '🦄', size: [12, 46, 48], grip: [{ g: [[4, 32, 24], [8, 32, 24]], r: [[4, 30.5, 46], [8, 30.5, 46]], f: TACK_F }], animal: A('walk', 9, ['meadow', 'forest'], 'magic'), slots: [['Шерсть', '#fbf7f2', 'fabric'], ['Грива', '#f77bba', 'fabric'], ['Грива 2', '#7ac8ff', 'fabric'], ['Копыта и глаза', '#3a2a4a', 'plain'], ['Рог', '#ffd84a', 'glow']] }, m => {
  m.box(1, 16, 2, 10, 13, 32, 0); for (const x of [1, 10]) m.del(x, 28, 2, 1, 1, 32);
  m.box(3, 22, 31, 6, 9, 5, 0); m.box(3, 26, 33, 6, 8, 5, 0); m.box(3, 30, 35, 6, 7, 4, 0); m.box(3, 31, 38, 6, 7, 5, 0); m.box(4, 29, 42, 4, 6, 6, 0);
  m.set(4, 31, 47, 3); m.set(7, 31, 47, 3); m.set(3, 35, 41, 3); m.set(8, 35, 41, 3);
  m.box(3, 38, 38, 1, 2, 1, 0, 3); m.box(8, 38, 38, 1, 2, 1, 0, 3);
  [[38, 38, 1, 3], [37, 35, 1, 3], [34, 34, 3, 1], [34, 33, 1, 1], [31, 32, 3, 1], [31, 31, 1, 1], [29, 30, 2, 1]].forEach(([y, z, h, d], i) => m.box(5, y, z, 2, h, d, 1 + (i & 1)));   // rainbow mane
  for (let i = 0; i < 7; i++) m.box(i < 4 ? 5 : 5 + (i & 1), 38 + i, 42 + (i >> 1), i < 4 ? 2 : 1, 1, i < 4 ? 2 : 1, 4, i % 2 ? 4 : 6);                                             // the horn
  legs4(m, [2, 7], [4, 28], 3, 3, 18, .8, (x, z) => { m.box(x, 2, z, 3, 16, 3, 0, 3); m.box(x, 0, z, 3, 2, 3, 3); });
  sway(m, 'z', [6, 27, 1], .18, 2, () => { m.box(5, 8, 0, 1, 19, 2, 1); m.box(6, 8, 0, 1, 19, 2, 2); });
  tack(m, 3, 4);
});
// a fairy: a tiny glowing girl with dragonfly wings
item('fairy', { name: 'Фея', cat: 'myth', emoji: '🧚', size: [11, 9, 3], animal: A('fly', 5, ['forest', 'meadow', 'town', 'lake'], 'magic'), slots: [['Платье', '#f7a6d8', 'glow'], ['Кожа', '#f6d5b4', 'plain'], ['Волосы', '#ffd84a', 'plain'], ['Крылья', '#c8f4ff', 'glow']] }, m => {
  m.box(5, 0, 1, 1, 2, 1, 1); m.box(4, 2, 1, 3, 1, 1, 0, 3); m.box(5, 3, 1, 1, 2, 1, 0); m.box(4, 4, 1, 3, 1, 1, 1);   // legs, skirt, body, arms
  m.box(4, 5, 0, 3, 3, 3, 1); m.box(4, 7, 0, 3, 2, 2, 2); m.box(4, 5, 0, 3, 2, 1, 2);                              // head and hair
  wings(m, 4, 7, 4.5, 1, .9, .18, sx => { m.box(sx(0), 3, 1, 1, 4, 1, 3); m.box(sx(1), 2, 1, 1, 6, 1, 3, 6); m.box(sx(2), 3, 1, 1, 5, 1, 3); m.box(sx(3), 5, 1, 1, 2, 1, 3, 6); });
});

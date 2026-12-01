import { item } from '../dsl.mjs';

// Legends (cat: 'legend', animal.kind 'magic', animal.lg 1): twenty rare creatures of folk tales and campfire stories.
// The world does not spawn them around the player like the other animals (biome: []): each one has a haunt the generator
// of legends gives a cell of the world (src/game/72_legend.js), with its own hours, days, route and ways of meeting people.
// Conventions are those of 95_animals.mjs: they face +z, stand on y = 0, the body is centred on x. Swimmers are drawn
// with the water line at the height their rule set sinks them by (o in LEGENDS, cells × 4 voxels).
// A part { t: 'act' } is a gesture the rule set plays (inst.act 0…1: a raised, waving arm); with walk: 1 it swings like an arm while not used.
const PI = Math.PI;
const A = (move, speed) => ({ move, speed, wild: 1, biome: [], kind: 'magic', lg: 1 });
const leg = (m, p, ph, period, f, amp = .5) => m.part({ t: 'swing', axis: 'x', p, amp, period, walk: 1, ph }, f);
const legs4 = (m, xs, zs, w, d, hip, period, f, amp) => xs.forEach((x, i) => zs.forEach((z, k) => leg(m, [x + w / 2, hip, z + d / 2], i ^ k ? PI : 0, period, () => f(x, z, k), amp)));
const sway = (m, axis, p, amp, period, f, ph) => m.part({ t: 'swing', axis, p, amp, period, ph }, f);
const bob = (m, d, period, ph, f) => m.part({ t: 'bob', d, period, ph }, f);
const wave = (m, p, period, f, ph = 0) => m.part({ t: 'act', axis: 'x', p, lift: -2.7, amp: .35, period: .55, walk: 1, wa: .5, wp: period, ph }, f);
const wings = (m, xl, xr, y, z, amp, period, f) => {
  m.part({ t: 'swing', axis: 'z', p: [xl, y, z], amp: -amp, period, walk: 1 }, () => f(i => xl - 1 - i));
  m.part({ t: 'swing', axis: 'z', p: [xr, y, z], amp, period, walk: 1 }, () => f(i => xr + i));
};
// shaggy fur: three shades in a fixed pattern
const shag = (i, j, k) => 4 + ((i * 7 + j * 3 + k * 5) % 3);
const ellF = (m, cx, cy, cz, rx, ry, rz, slot) => m.fn(Math.floor(cx - rx), Math.floor(cy - ry), Math.floor(cz - rz), Math.ceil(rx * 2) + 1, Math.ceil(ry * 2) + 1, Math.ceil(rz * 2) + 1, (i, j, k) => {
  const x = Math.floor(cx - rx) + i + .5, y = Math.floor(cy - ry) + j + .5, z = Math.floor(cz - rz) + k + .5;
  return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1 ? [slot, shag(i, j, k)] : null;
});

// ---------- the big shaggy wild men of the woods ----------
// one body for both: o — proportions; slots: 0 fur, 1 skin (face, hands, feet), 2 eyes
function wildman(m, o) {
  const W = m.W, cx = W / 2, hip = o.hip, sh = o.sh, lw = o.lw;
  ellF(m, cx, (hip + sh) / 2 + 1, 9, W / 2 - 4, (sh - hip) / 2 + 3, 7.5, 0);                                   // the torso, hunched forward a little
  ellF(m, cx, sh + 2, 10, W / 2 - 5, 4, 6, 0);                                                                // shoulders
  ellF(m, cx, sh + 6, 12, 6, 6.5, 5.5, 0);                                                                     // the head
  m.box(cx - 4, sh + 3, 16, 8, 6, 2, 1); m.box(cx - 3, sh + 9, 16, 6, 1, 1, 0, 3);                            // the face under a furry brow
  m.set(cx - 3, sh + 7, 17, 2); m.set(cx + 2, sh + 7, 17, 2); m.box(cx - 1, sh + 5, 17, 2, 2, 1, 1, 2); m.box(cx - 2, sh + 3, 17, 4, 1, 1, 1, 1);   // eyes, nose, mouth
  m.box(cx - 3, hip - 1, 3, 6, 3, 2, 0, 2);
  for (const s of [0, 1]) {
    const x = s ? cx + 1 : cx - 1 - lw;
    leg(m, [x + lw / 2, hip, 9], s ? PI : 0, o.per, () => { m.fn(x, 2, 6, lw, hip - 1, 6, (i, j, k) => [0, shag(i, j, k)]); m.box(x, 0, 6, lw, 2, 9, 1, 3); }, .45);
  }
  // the arms hang down to the knees; the right one can wave
  const al = (x0) => () => { m.fn(x0, o.hand + 3, 7, 4, sh + 1 - o.hand - 3, 5, (i, j, k) => [0, shag(i, j, k)]); m.box(x0, o.hand, 7, 4, 3, 5, 1, 3); };
  leg(m, [2, sh + 1, 9.5], PI, o.per, al(0), .4);
  wave(m, [W - 2, sh + 1, 9.5], o.per, al(W - 4));
}
item('yeti', { name: 'Йети', en: 'Yeti', cat: 'legend', emoji: '❄️', size: [28, 52, 20], animal: A('walk', 7), slots: [['Шерсть', '#f4f7fa', 'fabric'], ['Лицо', '#8a98ac', 'plain'], ['Глаза', '#1b1b2a', 'plain']] },
  m => wildman(m, { hip: 17, sh: 37, lw: 6, hand: 14, per: 1.1 }));
item('bigfoot', { name: 'Бигфут', en: 'Bigfoot', cat: 'legend', emoji: '🦶', size: [24, 46, 20], animal: A('walk', 6), slots: [['Шерсть', '#7e5a3c', 'fabric'], ['Лицо', '#4e3a2c', 'plain'], ['Глаза', '#e8d8b0', 'plain']] },
  m => wildman(m, { hip: 15, sh: 33, lw: 5, hand: 12, per: 1 }));

// ---------- the forest ----------
// the forest spirit: a tall figure of bark and moss with branches for antlers and glowing green eyes; fingers are twigs
item('forest_spirit', { name: 'Лесной дух', en: 'Forest spirit', cat: 'legend', emoji: '🌳', size: [26, 60, 14], animal: A('walk', 3), slots: [['Дерево', '#5a4230', 'wood'], ['Мох', '#5f8a3a', 'leaves'], ['Свет', '#9cff7a', 'glow']] }, m => {
  m.box(9, 18, 4, 8, 20, 6, 0); m.box(10, 38, 5, 6, 4, 5, 0); m.box(8, 42, 4, 10, 9, 7, 0);                      // trunk, neck, head
  m.fn(8, 18, 3, 10, 34, 9, (i, j, k) => (i * 5 + j * 3 + k * 7) % 11 < 3 && (k === 0 || k === 8 || i === 0 || i === 9) ? [1, 3 + (j % 3)] : null);   // moss on the bark
  m.box(9, 36, 3, 8, 3, 8, 1, 5); m.box(8, 50, 4, 10, 1, 7, 1, 4);                                              // a mossy collar and cap
  m.set(10, 46, 11, 2); m.set(15, 46, 11, 2); m.box(12, 44, 11, 2, 1, 1, 0, 1);                                  // eyes, mouth
  for (const s of [-1, 1]) {                                                                                     // antler branches
    const x = s < 0 ? 9 : 16; m.box(x, 51, 7, 1, 4, 1, 0, 3);
    for (let i = 0; i < 6; i++) m.set(x + s * i, 55 + (i >> 1), 7, 0, 3);
    m.box(x + s * 2, 57, 7, 1, 3, 1, 0, 3); m.set(x + s * 5, 58, 7, 1, 5); m.set(x + s * 2, 59, 8, 1, 5); m.set(x + s * 6, 57, 6, 1, 5);
  }
  for (const s of [0, 1]) {                                                                                      // root legs
    const x = s ? 13 : 9; leg(m, [x + 2, 18, 7], s ? PI : 0, 1.4, () => { m.box(x, 2, 5, 4, 16, 4, 0, 3); m.box(x - 1, 0, 4, 6, 2, 7, 0, 2); m.set(x - 1, 1, 10, 1); }, .35);
  }
  const arm = x => () => { m.box(x, 18, 6, 2, 19, 2, 0, 3); for (const [dx, dz] of [[-1, 0], [1, 0], [0, 2], [0, -1]]) m.box(x + (dx < 0 ? 0 : dx > 0 ? 1 : 0) + dx, 14, 6 + dz, 1, 4, 1, 0, 2); };
  leg(m, [7, 37, 7], PI, 1.4, arm(6), .3);
  wave(m, [19, 37, 7], 1.4, arm(18));
});
// the spirit fox: a white fox with five glowing tails fanned out behind
item('spirit_fox', { name: 'Лиса-дух', en: 'Spirit fox', cat: 'legend', emoji: '🦊', size: [24, 22, 44], animal: A('walk', 6), slots: [['Шерсть', '#f6f2ec', 'fabric'], ['Огоньки', '#8ae8ff', 'glow'], ['Глаза', '#ffd84a', 'glow']] }, m => {
  m.box(9, 7, 14, 6, 6, 16, 0); m.box(9, 7, 15, 6, 1, 14, 0, 6);                                                // body and belly
  m.box(9, 11, 28, 6, 6, 6, 0); m.box(10, 11, 34, 4, 3, 4, 0, 5); m.set(11, 13, 37, 1, 2); m.set(12, 13, 37, 1, 2);   // head, muzzle, nose
  m.set(9, 15, 33, 2); m.set(14, 15, 33, 2);
  for (const x of [9, 13]) { m.box(x, 17, 29, 2, 3, 2, 0); m.set(x + (x > 10 ? 0 : 1), 19, 30, 1); }           // ears with glowing tips
  legs4(m, [9, 13], [15, 26], 2, 2, 7.5, .45, (x, z) => { m.box(x, 1, z, 2, 6, 2, 0, 3); m.box(x, 0, z, 2, 1, 2, 1, 5); });
  for (let t = 0; t < 5; t++) {                                                                                  // five tails, each sways on its own
    const a = (t - 2) * .42;
    sway(m, 'y', [12, 10, 14], .2, 1.6 + t * .17, () => {
      for (let i = 0; i < 13; i++) {
        const z = Math.round(13 - Math.cos(a) * i), x = Math.round(11 + Math.sin(a) * i * 1.4), y = Math.round(10 + i * .55 - i * i * .02), r = i > 9 ? 1 : 2;
        m.box(clampX(x, r), y, Math.max(0, z), r, r, 1, i > 8 ? 1 : 0, i > 8 ? 6 : 5);
      }
    }, t);
  }
});
function clampX(x, r) { return Math.max(0, Math.min(24 - r, x)); }
// the mushroom folk: little walkers with red caps and glowing white spots (they come in families)
item('mushroom_folk', { name: 'Грибной народец', en: 'Mushroom folk', cat: 'legend', emoji: '🍄', size: [12, 16, 12], animal: A('walk', 2.5), slots: [['Шляпа', '#d8443c', 'plain'], ['Пятна', '#fff6dc', 'glow'], ['Тельце', '#f0e2c4', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.ell(6, 11, 6, 6, 4, 6, 0); m.del(0, 7, 0, 12, 3, 12); m.box(1, 9, 1, 10, 1, 10, 2, 3);                      // the cap and its gills
  for (const [x, z] of [[2, 5], [6, 1], [9, 6], [5, 9], [4, 4], [8, 3]]) m.set(x, 13 + ((x + z) % 2), z, 1);
  m.set(6, 15, 6, 1);
  m.box(4, 3, 4, 4, 6, 4, 2); m.set(4, 6, 8, 3); m.set(7, 6, 8, 3); m.set(5, 5, 8, 0, 2); m.set(6, 5, 8, 0, 2);    // stem body, eyes, cheeks
  leg(m, [5, 3, 6], 0, .35, () => m.box(4, 0, 5, 2, 3, 2, 2, 3)); leg(m, [7, 3, 6], PI, .35, () => m.box(6, 0, 5, 2, 3, 2, 2, 3));
  leg(m, [3.5, 8, 6], PI, .35, () => m.box(3, 4, 5, 1, 4, 1, 2, 3)); wave(m, [8.5, 8, 6], .35, () => m.box(8, 4, 5, 1, 4, 1, 2, 3));
});
// will-o'-the-wisps: a small floating light; they come in a cluster of several
item('wisp', { name: 'Блуждающий огонёк', en: "Will-o'-the-wisp", cat: 'legend', emoji: '✨', size: [8, 8, 8], animal: A('fly', 4), slots: [['Свет', '#9fe8ff', 'glow'], ['Огоньки', '#e8fcff', 'glow']] }, m => {
  m.ell(4, 4, 4, 3.2, 3.2, 3.2, 0, 3); m.ell(4, 4, 4, 2, 2, 2, 1);
  m.part({ t: 'blink', period: 1.7, duty: .7 }, () => { m.set(4, 7, 4, 1); m.set(1, 4, 4, 1, 6); m.set(6, 3, 5, 1, 6); });
});

// ---------- the snow ----------
// the frost stag: a white stag with antlers of glowing ice
item('frost_stag', { name: 'Ледяной олень', en: 'Frost stag', cat: 'legend', emoji: '🦌', size: [24, 52, 36], animal: A('walk', 9), slots: [['Шерсть', '#eaf4fa', 'fabric'], ['Рога', '#a8f0ff', 'glow'], ['Глаза', '#4ad8ff', 'glow'], ['Копыта и нос', '#5a6a7a', 'plain']] }, m => {
  const X = 6; m.box(X + 2, 16, 1, 8, 10, 25, 0); m.box(X + 3, 16, 2, 6, 1, 23, 0, 6);
  m.box(X + 3, 22, 24, 6, 7, 4, 0); m.box(X + 3, 26, 26, 6, 6, 4, 0, 5); m.box(X + 3, 29, 28, 6, 6, 5, 0); m.box(X + 4, 29, 33, 4, 4, 3, 0, 6); m.box(X + 5, 31, 35, 2, 2, 1, 3);
  m.set(X + 3, 32, 31, 2); m.set(X + 8, 32, 31, 2); m.box(X + 1, 33, 28, 2, 2, 1, 0, 3); m.box(X + 9, 33, 28, 2, 2, 1, 0, 3);
  for (const s of [-1, 1]) {                                                                                     // tall branching antlers of ice
    const x0 = s < 0 ? X + 5 : X + 6;
    for (let i = 0; i < 16; i++) m.set(x0 + s * Math.round(i * .55), 35 + i, 30 - Math.round(i * .25), 1, i % 4 ? 4 : 6);
    for (const [b, l] of [[4, 4], [8, 5], [12, 4]]) for (let j = 1; j <= l; j++) m.set(x0 + s * (Math.round(b * .55) + j), 35 + b + j, 30 - Math.round(b * .25) + (j >> 1), 1, 5);
  }
  legs4(m, [X + 3, X + 7], [2, 22], 2, 2, 17, .7, (x, z) => { m.box(x, 2, z, 2, 15, 2, 0, 3); m.box(x, 0, z, 2, 2, 2, 3); });
  sway(m, 'z', [X + 6, 25, .5], .3, 1.4, () => m.box(X + 5, 21, 0, 2, 4, 1, 0, 6));
});

// ---------- the meadows and the roads ----------
// the wandering wizard: a long grey robe, a white beard to the belt, a pointed hat with stars, a staff with a glowing stone
item('wizard', { name: 'Странствующий волшебник', en: 'Wandering wizard', cat: 'legend', emoji: '🧙', size: [20, 46, 16], animal: A('walk', 5), slots: [['Ткань', '#6a6f8a', 'fabric'], ['Шляпа', '#3a3f6a', 'fabric'], ['Звезда', '#ffe45a', 'glow'], ['Борода', '#f2f0ea', 'fabric'], ['Лицо', '#e8c0a0', 'plain'], ['Дерево', '#7a5232', 'wood'], ['Свет', '#7af0ff', 'glow']] }, m => {
  for (let y = 4; y < 26; y++) { const r = 5.4 - y * .08; m.cyl(10, y, 8, r, 1, 0, y % 6 ? 4 : 3); }            // the robe, wider at the hem
  m.box(7, 24, 5, 6, 3, 6, 0, 3); m.box(6, 26, 5, 8, 3, 6, 0);                                                 // belt, shoulders
  m.box(7, 29, 6, 6, 6, 5, 4); m.box(7, 34, 6, 6, 1, 5, 3);                                                     // the head, hair
  m.set(8, 32, 11, 3, 0); m.set(11, 32, 11, 3, 0); m.box(9, 31, 11, 2, 1, 1, 4, 3);                            // eyes, nose
  m.box(7, 20, 10, 6, 11, 2, 3); m.box(8, 16, 10, 4, 4, 2, 3, 3); m.box(9, 14, 10, 2, 2, 1, 3, 2);             // the beard
  m.box(4, 35, 4, 12, 1, 9, 1); m.box(6, 36, 6, 8, 2, 6, 1);                                                    // the brim and the crown of the hat
  for (let i = 0; i < 8; i++) m.box(8 + (i >> 2), 38 + i, 7 + (i >> 2), Math.max(1, 4 - (i >> 1)), 1, Math.max(1, 4 - (i >> 1)), 1);
  m.set(7, 37, 11, 2); m.set(12, 38, 6, 2, 6); m.set(9, 41, 10, 2);
  for (const s of [0, 1]) { const x = s ? 10 : 7; leg(m, [x + 1.5, 4, 8], s ? PI : 0, .9, () => m.box(x, 0, 7, 3, 4, 4, 5, 2), .35); }   // boots under the hem
  // the left hand holds the staff; the right one waves
  leg(m, [4.5, 28, 8], PI, .9, () => { m.box(3, 19, 7, 3, 9, 3, 0, 3); m.box(3, 18, 7, 3, 2, 3, 4); m.box(4, 2, 10, 1, 40, 1, 5); m.box(3, 41, 9, 3, 3, 3, 6); m.set(4, 44, 10, 6, 6); }, .25);
  wave(m, [15.5, 28, 8], .9, () => { m.box(14, 19, 7, 3, 9, 3, 0, 3); m.box(14, 18, 7, 3, 2, 3, 4); });
});
// the tortoise sage: a giant old tortoise with a long white beard and a little tree growing on its mossy shell
item('tortoise_sage', { name: 'Черепаха-мудрец', en: 'Tortoise sage', cat: 'legend', emoji: '🐢', size: [44, 48, 68], animal: A('walk', 1.2), slots: [['Панцирь', '#6b6a3e', 'plain'], ['Мох', '#6a9a3a', 'leaves'], ['Кожа', '#8a8a62', 'plain'], ['Борода', '#f2f0ea', 'fabric'], ['Листва', '#4f9a3a', 'leaves'], ['Дерево', '#6a4a2e', 'wood'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.fn(2, 5, 6, 40, 15, 50, (i, j, k) => {                                                                     // the domed shell in plates
    const x = (i + .5 - 20) / 20, y = (j + .5) / 15, z = (k + .5 - 25) / 25; if (x * x + y * y + z * z > 1) return null;
    const pl = (Math.floor((i + 3) / 8) + Math.floor((k + 2) / 9)) % 2, edge = (i + 3) % 8 === 0 || (k + 2) % 9 === 0;
    return y > .78 && (i * 3 + k * 5) % 4 ? [1, 3 + (i + k) % 3] : [0, edge ? 2 : pl ? 3 : 4];
  });
  m.box(4, 4, 8, 36, 2, 46, 0, 2);                                                                               // the rim
  m.box(20, 20, 30, 3, 10, 3, 5); m.ell(21.5, 33, 31.5, 8, 6, 8, 4); m.ell(17, 30, 28, 4, 3, 4, 4, 5);          // the little tree on top
  m.box(17, 6, 54, 10, 9, 8, 2); m.box(16, 9, 60, 12, 10, 8, 2);                                                 // neck and head
  m.set(16, 15, 65, 6); m.set(27, 15, 65, 6); m.box(19, 15, 68 - 1, 6, 1, 1, 2, 2);
  sway(m, 'x', [22, 9, 66], .12, 3.2, () => { m.box(18, 3, 66, 8, 6, 2, 3); m.box(19, 0, 66, 6, 3, 2, 3, 5); m.box(20, 0, 66, 4, 1, 1, 3, 6); });   // the beard
  legs4(m, [6, 32], [12, 46], 6, 7, 7, 2.6, (x, z) => { m.box(x, 0, z, 6, 7, 7, 2, 3); m.box(x, 0, z + 6, 6, 1, 1, 2, 5); }, .2);
  sway(m, 'y', [22, 6, 7], .2, 2.2, () => m.box(20, 4, 3, 4, 3, 4, 2, 3));                                       // the tail
});
// the horned hare: a small brown hare with little antlers
item('jackalope', { name: 'Рогатый заяц', en: 'Horned hare', cat: 'legend', emoji: '🐇', size: [8, 16, 16], animal: A('hop', 9), slots: [['Шерсть', '#a8825a', 'fabric'], ['Брюшко', '#f0e6d4', 'fabric'], ['Рога', '#d8c8a0', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(2, 2, 2, 4, 5, 8, 0); m.box(2, 2, 3, 4, 2, 6, 1); m.box(2, 5, 9, 4, 4, 4, 0); m.box(3, 5, 13, 2, 2, 1, 1); m.set(2, 7, 12, 3); m.set(5, 7, 12, 3);
  m.box(2, 9, 10, 1, 3, 1, 0, 3); m.box(5, 9, 10, 1, 3, 1, 0, 3);                                                // ears
  for (const s of [0, 1]) { const x = s ? 5 : 2, d = s ? 1 : -1; m.box(x, 9, 11, 1, 4, 1, 2); m.set(x + d, 12, 11, 2); m.set(x, 13, 12, 2); m.set(x + d, 14, 11, 2); m.set(x, 15, 10, 2); }   // antlers
  m.box(3, 4, 0, 2, 2, 2, 1, 6);
  legs4(m, [2, 5], [2, 8], 1, 2, 2.5, .3, (x, z) => m.box(x, 0, z, 1, 2, 2, 0, 3));
});
// the ghost: a sheet of pale light with dark eyes and long sleeves, floating above the ground
item('ghost', { name: 'Привидение', en: 'Ghost', cat: 'legend', emoji: '👻', size: [22, 36, 16], animal: A('walk', 3), slots: [['Ткань', '#e8f2ff', 'glass'], ['Глаза', '#1b2236', 'plain'], ['Свет', '#c8e4ff', 'glow']] }, m => {
  m.ell(11, 27, 8, 7, 8, 6, 0); for (let y = 4; y < 26; y++) m.cyl(11, y, 8, 7 + (26 - y) * .06, 1, 0);           // the head and the falling sheet
  m.fn(2, 0, 0, 18, 4, 16, (i, j, k) => { const x = i - 9 + .5, z = k - 8 + .5; return x * x + z * z < 70 && j > ((i * 3 + k * 5) % 4) ? [0, 4] : null; });   // a ragged hem
  m.box(7, 27, 14, 3, 4, 1, 1); m.box(12, 27, 14, 3, 4, 1, 1); m.box(10, 22, 14, 2, 3, 1, 1);                    // eyes and an open mouth
  m.set(8, 30, 14, 2); m.set(13, 30, 14, 2);                                                                     // a glint in the eyes
  leg(m, [3, 24, 8], 0, 2.4, () => m.box(1, 13, 7, 3, 11, 4, 0), .15);
  wave(m, [19, 24, 8], 2.4, () => m.box(18, 13, 7, 3, 11, 4, 0));
});
// the witch on her broom: a black dress, a pointed hat, red hair and a cloak fluttering behind
item('witch', { name: 'Ведьма на метле', en: 'Witch on a broom', cat: 'legend', emoji: '🧹', size: [16, 32, 48], animal: A('fly', 14), slots: [['Платье', '#2a2236', 'fabric'], ['Шляпа', '#1b1626', 'fabric'], ['Лицо', '#b8d89a', 'plain'], ['Волосы', '#e8642a', 'fabric'], ['Дерево', '#7a5232', 'wood'], ['Солома', '#d8b45a', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(7, 4, 4, 2, 2, 40, 4); m.fn(4, 1, 0, 8, 8, 8, (i, j, k) => (i - 3.5) ** 2 + (j - 3.5) ** 2 < (4 - k * .25) ** 2 * 1.2 + 4 ? [5, 3 + (i + j + k) % 3] : null);   // the broom
  m.box(5, 6, 20, 6, 4, 9, 0); m.box(6, 10, 22, 4, 8, 6, 0); m.box(4, 15, 22, 8, 2, 5, 0, 3);                   // seat of the dress, body, shoulders
  for (const x of [5, 9]) { m.box(x, 2, 27, 2, 4, 2, 0, 3); m.box(x, 1, 28, 2, 1, 3, 1); }                       // legs and boots
  m.box(6, 17, 23, 4, 5, 5, 2); m.set(6, 19, 27, 6); m.set(9, 19, 27, 6); m.box(7, 18, 28, 2, 1, 2, 2, 5);        // the head, eyes, a long nose
  m.box(5, 16, 21, 6, 6, 2, 3); m.box(5, 15, 21, 1, 4, 5, 3); m.box(10, 15, 21, 1, 4, 5, 3);                     // hair
  m.box(3, 22, 21, 10, 1, 9, 1); m.box(5, 23, 22, 6, 2, 6, 1); for (let i = 0; i < 7; i++) m.box(7 - (i > 3 ? 0 : 0), 25 + i, 23 - Math.round(i * .6), Math.max(1, 3 - (i >> 1)), 1, Math.max(1, 3 - (i >> 1)), 1);   // the hat, its tip bent back
  m.box(4, 10, 26, 2, 2, 8, 0, 3); m.box(10, 10, 26, 2, 2, 8, 0, 3);                                             // the arms holding the broom
  sway(m, 'x', [8, 16, 21], .25, .5, () => { m.box(5, 9, 12, 6, 7, 9, 0, 2); m.box(6, 7, 10, 4, 3, 3, 0, 2); }); // the cloak
});

// ---------- the mountains ----------
// the stone troll: a hunched giant of grey rock with moss on his back and amber eyes; by day he stands as a boulder
item('stone_troll', { name: 'Каменный тролль', en: 'Stone troll', cat: 'legend', emoji: '🪨', size: [44, 60, 28], animal: A('walk', 3.5), slots: [['Камень', '#a4a49a', 'stone'], ['Мох', '#6a8a3a', 'leaves'], ['Свет', '#ffb43a', 'glow']] }, m => {
  m.fn(6, 18, 2, 32, 30, 22, (i, j, k) => { const x = (i - 15.5) / 16, y = (j - 14) / 16, z = (k - 10.5) / 11; return x * x + y * y + z * z < 1 ? [0, 2 + ((i >> 2) + (j >> 2) + (k >> 2)) % 4] : null; });   // the body of rough blocks
  m.fn(8, 38, 2, 28, 10, 12, (i, j, k) => (i * 7 + k * 3 + j) % 5 < 3 ? [1, 3 + (i + j) % 3] : null);           // moss on the shoulders and back
  m.box(16, 42, 14, 12, 11, 12, 0, 3); m.box(18, 53, 15, 8, 2, 9, 0, 2);                                          // the head sunk between the shoulders
  m.set(18, 48, 25, 2); m.set(19, 48, 25, 2); m.set(24, 48, 25, 2); m.set(25, 48, 25, 2); m.box(20, 44, 26, 4, 2, 1, 0, 1); m.box(21, 46, 26, 2, 2, 1, 0, 5);   // eyes, mouth, nose
  for (const s of [0, 1]) { const x = s ? 23 : 12; leg(m, [x + 4.5, 20, 13], s ? PI : 0, 1.6, () => { m.box(x, 2, 9, 9, 18, 9, 0, 3); m.box(x - 1, 0, 9, 11, 3, 13, 0, 2); }, .3); }
  const arm = x => () => { m.box(x, 14, 10, 7, 26, 8, 0, 3); m.box(x - 1, 8, 9, 9, 7, 11, 0, 2); };
  leg(m, [4, 40, 14], PI, 1.6, arm(1), .25);
  wave(m, [40, 40, 14], 1.6, arm(36));
});
// the thunderbird: a giant dark bird with lightning patterns on its wings
item('thunderbird', { name: 'Громовая птица', en: 'Thunderbird', cat: 'legend', emoji: '⚡', size: [112, 18, 52], animal: A('fly', 16), slots: [['Перья', '#2a3350', 'plain'], ['Узор', '#ffe45a', 'glow'], ['Клюв', '#e8b03a', 'plain'], ['Глаза', '#ffe45a', 'glow'], ['Голова и хвост', '#f4efe2', 'plain']] }, m => {
  m.ell(56, 8, 26, 6, 5, 16, 0); m.box(52, 6, 0, 8, 2, 12, 0, 3); for (let i = 0; i < 4; i++) m.box(51 + i * 2, 6, 0, 1, 2, 3, 1);   // body, tail, its bands
  m.ell(56, 10, 44, 5, 5, 6, 4); m.box(54, 9, 48, 4, 3, 3, 2); m.box(55, 7, 50, 2, 3, 2, 2, 3); m.set(52, 11, 46, 3); m.set(59, 11, 46, 3);   // the white head, the hooked beak
  m.box(54, 14, 40, 3, 2, 4, 1); m.box(57, 15, 41, 2, 2, 3, 1);                                                    // a crest
  wings(m, 50, 62, 9, 26, .5, 1.6, sx => {
    for (let i = 0; i < 50; i++) {
      const lead = 36 - Math.round(i * .18), len = Math.max(6, Math.round(22 - i * .3 - (i % 8 > 5 ? 3 : 0)));
      m.box(sx(i), 9, lead - len, 1, 1, len, 0, 3 + (i % 3 === 0 ? 1 : 0));
      const zz = lead - 6 - (Math.floor(i / 4) % 2 ? 2 : 0) - (i % 4 === 0 ? 1 : 0); if (i > 4 && i < 44) m.box(sx(i), 9, zz, 1, 1, 2, 1);   // the zigzag of lightning
    }
  });
});
// the firebird: a golden bird of fire with a long flaming tail
item('firebird', { name: 'Жар-птица', en: 'Firebird', cat: 'legend', emoji: '🔥', size: [60, 22, 72], animal: A('fly', 12), slots: [['Перья', '#ffb43a', 'glow'], ['Пламя', '#ff5a1a', 'flame'], ['Клюв', '#ffe8a0', 'plain'], ['Глаза', '#1b1b1f', 'plain'], ['Узор', '#ff3a2a', 'glow']] }, m => {
  m.ell(30, 10, 44, 4.5, 4, 9, 0); m.ell(30, 12, 54, 3.5, 3.5, 4, 0); m.box(29, 11, 58, 2, 2, 3, 2); m.set(28, 13, 55, 3); m.set(31, 13, 55, 3);
  for (let i = 0; i < 5; i++) m.box(29 + (i % 2), 15 + i, 53 - i, 1, 1, 2, 4);                                       // a crest of flame-red feathers
  for (let t = 0; t < 3; t++) sway(m, 'y', [30, 10, 36], .15, 1.3 + t * .3, () => {                              // three long tails of fire
    for (let i = 0; i < 34; i++) { const x = Math.round(30 + (t - 1) * i * .35), y = Math.round(10 - Math.sin(i / 34 * PI) * 3 + (t === 1 ? 1 : 0)); m.box(Math.max(0, Math.min(58, x)), y, 35 - i, 2, i > 26 ? 2 : 1, 1, i % 5 === 4 ? 4 : i > 20 ? 1 : 0, 5); }
  }, t);
  wings(m, 26, 34, 11, 44, .6, 1, sx => { for (let i = 0; i < 24; i++) { const len = Math.max(4, 14 - Math.round(i * .4)); m.box(sx(i), 11, 48 - len, 1, 1, len, i % 6 === 5 ? 1 : 0, 4 + (i % 2)); } });
});

// ---------- the desert ----------
// the djinn: a blue spirit with golden bracelets and a turban whose body ends in a wisp of smoke
item('djinn', { name: 'Джинн', en: 'Djinn', cat: 'legend', emoji: '🧞', size: [28, 50, 22], animal: A('walk', 4), slots: [['Кожа', '#3a8ad8', 'plain'], ['Золото', '#ffd84a', 'metal'], ['Шляпа', '#f2ead8', 'fabric'], ['Глаза', '#ffffff', 'glow'], ['Борода', '#1b2a4a', 'plain']] }, m => {
  for (let y = 0; y < 22; y++) { const r = 1.2 + y * .2, cx = 14 + Math.sin(y * .45) * (3 - y * .12), cz = 9 + Math.cos(y * .4) * 1.5; m.cyl(cx, y, cz, r, 1, 0, y < 8 ? 6 : 5); }   // the smoke tail
  m.ell(14, 29, 10, 8, 8, 6, 0); m.box(7, 22, 6, 14, 2, 9, 1);                                                      // chest, a golden sash
  m.ell(14, 41, 11, 5, 5.5, 5, 0); m.set(12, 42, 15, 3); m.set(16, 42, 15, 3); m.box(13, 37, 15, 2, 3, 1, 4); m.box(11, 39, 15, 6, 1, 1, 4);   // head, eyes, beard and moustache
  m.ell(14, 47, 11, 6, 3, 6, 2); m.box(13, 49, 11, 2, 1, 2, 1);                                                    // the turban with a jewel
  for (const x of [11, 17]) m.set(x, 41, 15, 0, 6);
  leg(m, [5, 34, 10], 0, 2.2, () => { m.box(3, 24, 8, 4, 11, 4, 0); m.box(3, 25, 8, 4, 2, 4, 1); }, .12);
  wave(m, [23, 34, 10], 2.2, () => { m.box(21, 24, 8, 4, 11, 4, 0); m.box(21, 25, 8, 4, 2, 4, 1); });
});

// ---------- the waters (the water line is at y = 4 × o) ----------
// the lake monster: a long neck and a small head rising from a dark hump; flippers paddle under the water
item('lake_monster', { name: 'Озёрное чудище', en: 'Lake monster', cat: 'legend', emoji: '🦕', size: [24, 72, 68], animal: A('swim', 4), slots: [['Кожа', '#3d6b5a', 'plain'], ['Брюхо', '#a8c49a', 'plain'], ['Глаза', '#ffe45a', 'glow']] }, m => {
  m.ell(12, 11, 26, 11, 8, 18, 0); m.ell(12, 6, 26, 9, 4, 16, 1);                                                  // the hump and the belly
  for (let i = 0; i < 10; i++) m.box(9 + (i > 6 ? 1 : 0), 10 + Math.round(i * .3), 9 - i, 6 - (i > 6 ? 2 : 0), 4, 1, 0, 3);   // the tail
  for (const s of [0, 1]) leg(m, [s ? 20 : 4, 7, 32], s ? PI : 0, 1.6, () => m.box(s ? 20 : 0, 4, 28, 4, 2, 8, 0, 3), .4);   // flippers
  sway(m, 'z', [12, 16, 42], .06, 4.2, () => {
    for (let i = 0; i < 46; i++) { const y = 14 + i, z = Math.round(40 + Math.sin(i / 46 * PI * .9) * 8 + i * .12), r = i < 10 ? 3.6 : 2.8; m.cyl(12, z, y, r, 2, 0, 4, 'z'); m.box(11, y, z + 2, 2, 1, 1, 1); }
    m.ell(12, 62, 53, 4, 3.5, 7, 0); m.box(10, 59, 56, 4, 2, 5, 1); m.set(8, 63, 56, 2); m.set(15, 63, 56, 2);
    for (let i = 0; i < 6; i++) m.set(12, 65 - (i >> 1), 49 - i, 0, 2);
  });
});
// the sea serpent: humps of a long scaly body rising from the waves one after another, a finned head in front
item('sea_serpent', { name: 'Морской змей', en: 'Sea serpent', cat: 'legend', emoji: '🐉', size: [20, 36, 120], animal: A('swim', 7), slots: [['Чешуя', '#2f6f8a', 'plain'], ['Брюхо', '#c8e0d0', 'plain'], ['Плавники', '#d85a4a', 'plain'], ['Глаза', '#ffe45a', 'glow']] }, m => {
  for (let h = 0; h < 4; h++) {                                                                                     // four humps, each rises and sinks in turn
    const cz = 14 + h * 23, R = 9 - h * .5;
    bob(m, [0, 2.2, 0], 2.6, -h * 1.2, () => {
      for (let a = 0; a <= 24; a++) { const t = a / 24 * PI, z = Math.round(cz - Math.cos(t) * R), y = Math.round(6 + Math.sin(t) * R); m.box(7, y, z, 6, 4, 2, 0, 3 + (a % 3)); m.box(8, y, z, 4, 1, 2, 1); if (a % 4 === 2 && a > 2 && a < 22) m.box(9, y + 4, z, 2, 2, 1, 2); }
    });
  }
  bob(m, [0, 1.6, 0], 2.6, 1.2, () => {                                                                              // the head
    for (let i = 0; i < 12; i++) m.box(7, 6 + i, 104 + Math.round(i * .3), 6, 2, 3, 0);
    m.box(6, 18, 104, 8, 7, 12, 0); m.box(7, 17, 112, 6, 2, 6, 1); m.set(6, 22, 112, 3); m.set(13, 22, 112, 3);
    for (const x of [4, 15]) m.box(x, 21, 105, 1, 6, 5, 2); m.box(9, 25, 104, 2, 4, 6, 2);
  });
});
// the kraken: tentacles with pale suckers writhing up out of the sea around a hump with two big eyes
item('kraken', { name: 'Кракен', en: 'Kraken', cat: 'legend', emoji: '🐙', size: [64, 48, 64], animal: A('swim', 2), slots: [['Кожа', '#a84a6a', 'plain'], ['Пятна', '#f0c4c8', 'plain'], ['Глаза', '#ffe45a', 'glow']] }, m => {
  m.ell(32, 5, 32, 11, 5.4, 11, 0); m.ell(26, 7, 41, 2.6, 2.6, 2.6, 2); m.ell(38, 7, 41, 2.6, 2.6, 2.6, 2);          // the hump and its eyes
  m.box(25, 7, 43, 2, 1, 1, 0, 1); m.box(37, 7, 43, 2, 1, 1, 0, 1);
  for (let t = 0; t < 7; t++) {
    const a = t / 7 * PI * 2 + .3, ca = Math.cos(a), sa = Math.sin(a), bx = 32 + ca * 13, bz = 32 + sa * 13, H = 30 + (t * 7) % 12;
    sway(m, t % 2 ? 'x' : 'z', [bx, 4, bz], .22, 2.4 + t * .31, () => {
      for (let i = 0; i < H; i++) {
        const u = i / H, out = Math.sin(u * PI * .9) * 9 + u * u * 6, x = Math.round(bx + ca * out - 1), z = Math.round(bz + sa * out - 1), r = Math.max(1, Math.round(3 - u * 2.4));
        m.box(Math.max(0, Math.min(64 - r, x)), 4 + i, Math.max(0, Math.min(64 - r, z)), r, 1, r, 0, 3 + (i % 2));
        if (i % 3 === 1 && r > 1) m.set(Math.max(0, Math.min(63, x - Math.round(ca))), 4 + i, Math.max(0, Math.min(63, z - Math.round(sa))), 1);
      }
    }, t * .9);
  }
});
// the mermaid: a girl with long hair and a shell top, her fish tail flicking behind her as she swims
item('mermaid', { name: 'Русалка', en: 'Mermaid', cat: 'legend', emoji: '🧜', size: [16, 26, 40], animal: A('swim', 5), slots: [['Кожа', '#f2cfae', 'plain'], ['Волосы', '#3a8a6a', 'fabric'], ['Чешуя', '#2fa8a0', 'plain'], ['Верх', '#f2a8c4', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(5, 6, 24, 6, 9, 4, 0); m.box(5, 11, 24, 6, 2, 4, 3);                                                         // the body and the shell top
  m.box(5, 15, 24, 6, 6, 6, 0); m.set(6, 18, 29, 4); m.set(9, 18, 29, 4); m.box(7, 16, 29, 2, 1, 1, 0, 2);            // the head
  m.box(4, 20, 23, 8, 2, 7, 1); m.box(4, 8, 22, 1, 13, 5, 1); m.box(11, 8, 22, 1, 13, 5, 1); m.box(5, 6, 22, 6, 15, 2, 1);   // the hair down her back
  m.box(3, 8, 25, 2, 6, 2, 0, 3); m.box(11, 8, 25, 2, 6, 2, 0, 3);
  sway(m, 'x', [8, 6, 24], .25, 1.1, () => {                                                                          // the tail
    for (let i = 0; i < 18; i++) { const w = i < 12 ? 5 - (i >> 2) : 2; m.box(8 - (w >> 1) - 1, 6 - Math.round(i * .15), 23 - i, w + 2, 3, 1, 2, 3 + (i % 3)); }
    m.box(3, 3, 3, 10, 2, 3, 2, 6); m.box(2, 3, 1, 4, 2, 2, 2, 6); m.box(10, 3, 1, 4, 2, 2, 2, 6);
  });
});

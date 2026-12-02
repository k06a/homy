import { item } from '../dsl.mjs';

// Water life: the fish, sea animals and water birds that the generator of water life settles (src/game/72_aqua.js).
// Conventions are those of 95_animals.mjs: they face +z, the body is centred on x, 1 voxel = 5 cm.
// animal.aq describes how the species lives, one rule set per aspect of its life:
//   w — waters: f still fresh water, r running river, s sea;  c — climates: c cold, t temperate, w warm (all by default)
//   d — depth range of the places it visits, in cells;  n — group size;  g: 1 — an animal of the open sea (the coarse grid);  k — how common
//   y — its layer: top (on the surface, o cells deep in it), mid (in the water column), bed (on the bottom, o cells above it), wade, air
//   v — speed on the route when it is not the speed of the animal
//   lag, r — the formation: seconds between the members along the route and how far they spread around it
//   p — pause range at the stops of the route, seconds
//   act — [what, period, length, size, chance]: leap, dab (up-ending), dive, up (to the surface for air), peck
//   fear — runs from the player and from hunters this near;  pred — a hunter: others flee from it this far;  cur — curious instead: comes to the player on the water
//   rest — hours of rest [[from, to], …], sh: 1 — rests ashore;  kid — the species of the young that follow the first one
//   sch: 1 — a true school: a frame turned along the way, milling at the stops, a tight ball in fear, parting round a hunter (Aqua.school)
const PI = Math.PI;
const A = (move, speed, aq) => ({ move, speed, wild: 1, biome: [], aq });
const S = (a, b, c, n = 'Чешуя') => [[n, a, 'plain'], ['Брюшко', b, 'plain'], ['Плавники', c, 'plain'], ['Глаза', '#1b1b1f', 'plain']];
// A fish-shaped body along z: a tail fin of tl voxels (a swinging part), then a body of half-width bw and half-height bh around the height cy.
// o: pw — where it is thickest (above 1 — nearer the head), st — a dark stripe every st voxels, sp — spots, bl — where the belly colour ends,
//    fl — horizontal flukes of this half-width instead of a tail fin, th / tu — half-height of the tail fin (down / up), nose — voxels kept free in front
const fishy = (m, W, D, tl, cy, bw, bh, o = {}) => {
  const cx = (W - 1) / 2, X = Math.round(cx), L = D - tl - (o.nose || 0), ez = Math.round(L * (o.eye || .8)), ey = Math.round(cy + bh * .2);
  const p = k => .3 + .7 * Math.sin(PI * Math.pow((k + .5) / L, o.pw || 1.2)), inb = (i, j, k) => { const q = p(k); return ((i - cx) / (bw * q)) ** 2 + ((j - cy) / (bh * q)) ** 2 <= 1; };
  m.fn(0, 0, tl, W, m.H, L, (i, j, k) => {
    if (!inb(i, j, k)) return null;
    if (k === ez && j === ey && i !== cx && !inb(i + (i < cx ? -1 : 1), j, k)) return [3, 4];
    if (j < cy - bh * p(k) * (o.bl == null ? .3 : o.bl)) return [1, 4];
    return [0, o.st && k % o.st === 0 ? 2 : o.sp && (i * 7 + j * 13 + k * 5) % o.sp === 0 ? 2 : j > cy + bh * p(k) * .4 ? 3 : 4];
  });
  const ty = Math.round(cy), n = Math.max(1, tl - 1);
  if (o.fl) m.part({ t: 'swing', axis: 'x', p: [cx + .5, cy + .5, tl], amp: o.amp || .3, period: o.per || 1.1 }, () => {
    for (let k = 0; k < tl; k++) { const hw = Math.round(lerp1(o.fl, 1, k / n)); m.box(X - hw, ty, k, 2 * hw + 1, 1 + (o.fl > 8), 1, 2); }
    m.del(X - (o.fl > 8), ty, 0, 1 + 2 * (o.fl > 8), 1 + (o.fl > 8), 1 + (o.fl > 8));
  });
  else m.part({ t: 'swing', axis: 'y', p: [cx + .5, cy, tl], amp: o.amp || .5, period: o.per || .6 }, () => {
    const dn = o.th || Math.max(1, Math.round(bh * .9)), up = o.tu || dn;
    for (let k = 0; k < tl; k++) { const a = Math.round(lerp1(dn, 0, k / n)), b = Math.round(lerp1(up, 0, k / n)); m.box(X, ty - a, k, 1, a + b + 1, 1, 2); }
    if (dn > 1 && tl > 2) m.del(X, ty, 0, 1, 1, 1);
  });
  // a back fin leaning to the tail: [start along the body, length, height]; the body top at a place along it
  const top = k => Math.floor(cy + bh * p(k));
  if (o.df) { const [z0, len, h] = o.df; for (let k = 0; k < len; k++) m.box(X, top(z0 + k), tl + z0 + k, 1, 1 + Math.round(h * (1 - k / len)), 1, 2); }
  // side fins swept back: [start along the body, length, how far out]
  if (o.pf) { const [z0, len, wd] = o.pf, e = Math.ceil(bw * p(z0)) - 1, y = Math.round(cy - bh * .45); for (let r = 1; r <= wd; r++) for (const s of [-1, 1]) m.box(X + s * (e + r), y, tl + z0 - r, 1, 1, Math.max(1, len - r), 2); }
  return { X, L, top };
};
const lerp1 = (a, b, t) => a + (b - a) * t;

// ---------- fresh water ----------
item('minnow', { name: 'Малёк', en: 'Minnow', cat: 'aqua', emoji: '🐟', size: [1, 2, 4], animal: A('swim', 3, { w: 'frs', d: [.7, 3], n: [6, 10], y: 'mid', lag: .12, r: 2, fear: 6, k: 2.2, sch: 1 }), slots: S('#8fa6aa', '#e2eaec', '#73898d') }, m => {
  m.box(0, 0, 1, 1, 2, 2, 0); m.set(0, 0, 2, 1); m.set(0, 1, 3, 0); m.set(0, 0, 3, 1);
  m.part({ t: 'swing', axis: 'y', p: [.5, 1, 1], amp: .5, period: .35 }, () => m.box(0, 0, 0, 1, 2, 1, 2));
});
item('perch', { name: 'Окунь', en: 'Perch', cat: 'aqua', emoji: '🐟', size: [3, 8, 11], animal: A('swim', 3.5, { w: 'fr', d: [2.5, 12], n: [3, 6], y: 'mid', lag: .3, r: 2.6, fear: 8 }), slots: S('#7f9440', '#ead9a0', '#d8502a') }, m => {
  fishy(m, 3, 11, 2, 3, 1.5, 2.7, { st: 3, df: [2, 5, 2] }); m.set(1, 0, 6, 2); m.set(1, 0, 4, 2);
});
item('carp', { name: 'Карп', en: 'Carp', cat: 'aqua', emoji: '🐟', size: [7, 8, 15], animal: A('swim', 1.6, { w: 'f', c: 'tw', d: [2, 10], n: [1, 3], y: 'mid', lo: 1, lag: 1.5, r: 3, p: [3, 10], fear: 6 }), slots: S('#a8823a', '#e6d39a', '#8a5a2a') }, m => {
  fishy(m, 7, 15, 3, 3, 2.5, 2.9, { df: [3, 6, 1], pf: [8, 2, 1] }); m.set(2, 2, 14, 2); m.set(4, 2, 14, 2);
});
item('pike', { name: 'Щука', en: 'Pike', cat: 'aqua', emoji: '🐟', size: [3, 5, 21], animal: A('swim', 11, { w: 'fr', c: 'ct', d: [2, 9], n: [1, 1], y: 'mid', p: [14, 35], pred: 9, fear: 5, k: .9 }), slots: S('#5f7a3a', '#dfe0b0', '#9a6a3a') }, m => {
  fishy(m, 3, 21, 3, 2, 1.5, 1.9, { pw: .9, sp: 4, df: [1, 3, 1], eye: .84, th: 2 }); m.set(1, 0, 5, 2);
});
item('trout', { name: 'Форель', en: 'Trout', cat: 'aqua', emoji: '🐟', size: [3, 5, 12], animal: A('swim', 4, { w: 'r', c: 'ct', d: [2, 8], n: [2, 4], y: 'mid', lag: .6, r: 2.5, act: ['leap', 9, 1.1, 2.4, .35], fear: 8, k: 2.5 }), slots: S('#8a8f6a', '#f0d2c2', '#c87a5a') }, m => {
  fishy(m, 3, 12, 2, 2, 1.5, 1.9, { sp: 5, df: [4, 3, 1], th: 2 });
});
item('roach', { name: 'Плотва', en: 'Roach', cat: 'aqua', emoji: '🐟', size: [3, 5, 9], animal: A('swim', 3.2, { w: 'fr', c: 'ct', d: [1.2, 7], n: [9, 15], y: 'mid', lag: .08, r: 3.2, p: [6, 16], fear: 8, k: 2, sch: 1 }), slots: S('#9aa8b0', '#eef2f0', '#d8442a') }, m => {
  fishy(m, 3, 9, 2, 2, 1.4, 2.2, { th: 2 }); m.set(1, 0, 5, 2);
});
item('grayling', { name: 'Хариус', en: 'Grayling', cat: 'aqua', emoji: '🐟', size: [3, 7, 12], animal: A('swim', 4.2, { w: 'r', c: 'c', d: [1.5, 6], n: [3, 6], y: 'mid', lag: .4, r: 2.6, act: ['leap', 11, 1, 2, .3], fear: 8, k: 1.6 }), slots: S('#7a8a98', '#e8e2d8', '#8a4a8a') }, m => {
  fishy(m, 3, 12, 2, 2, 1.4, 1.9, { sp: 6, th: 2 }); m.box(1, 4, 5, 1, 3, 4, 2); m.box(1, 5, 4, 1, 1, 1, 2);   // the tall back fin like a sail
});
item('tetra', { name: 'Неон', en: 'Neon tetra', cat: 'aqua', emoji: '🐟', size: [1, 2, 4], animal: A('swim', 3.4, { w: 'f', c: 'w', d: [.7, 4], n: [10, 16], y: 'mid', lag: .06, r: 2, p: [4, 12], fear: 6, k: 1.8, sch: 1 }), slots: [['Полоска', '#38d0f0', 'glow'], ['Брюшко', '#e83a3a', 'plain'], ['Плавники', '#c8d8e0', 'plain']] }, m => {
  m.box(0, 1, 1, 1, 1, 3, 0); m.box(0, 0, 1, 1, 1, 2, 1); m.set(0, 0, 3, 2);
  m.part({ t: 'swing', axis: 'y', p: [.5, 1, 1], amp: .5, period: .3 }, () => m.box(0, 0, 0, 1, 2, 1, 2));
});
// a wader: stands in the shallows for a long time, then strikes
item('heron', { name: 'Цапля', en: 'Heron', cat: 'birds', emoji: '🐦', size: [5, 24, 16], animal: { move: 'walk', speed: 1.2, wild: 1, biome: [], aq: { w: 'fr', d: [.4, 1.7], n: [1, 1], y: 'wade', p: [12, 30], act: ['peck', 7, .8, 1, .5], pred: 5, fear: 13, rest: [[21, 6]], k: 1.4 } },
  slots: [['Перья', '#9aa6b0', 'plain'], ['Клюв и лапы', '#d8a03a', 'plain'], ['Грудка', '#f0f0ec', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.ell(2.5, 12, 6.5, 2.4, 2.6, 5, 0); m.box(1, 11, 0, 3, 1, 2, 0, 3); m.box(1, 10, 8, 3, 2, 3, 2);
  for (const [y, z, h] of [[13, 10, 3], [15, 11, 4], [18, 10, 3]]) m.box(2, y, z, 1, h, 1, 2);
  m.box(1, 20, 10, 3, 2, 3, 2); m.box(2, 20, 13, 1, 1, 3, 1); m.box(2, 22, 8, 1, 1, 4, 3); m.set(1, 21, 12, 3); m.set(3, 21, 12, 3);
  for (const [x, ph] of [[1, 0], [3, PI]]) m.part({ t: 'swing', axis: 'x', p: [x + .5, 9.5, 6.5], amp: .35, period: .9, walk: 1, ph }, () => { m.box(x, 0, 6, 1, 10, 1, 1); m.set(x, 0, 7, 1); });
});
item('otter', { name: 'Выдра', en: 'Otter', cat: 'aqua', emoji: '🦦', size: [5, 5, 20], animal: A('swim', 5, { w: 'fr', c: 'ct', d: [2, 10], n: [1, 2], y: 'top', o: .45, lag: 1.5, r: 2, p: [0, 4], act: ['dive', 13, 5, 2.6, .6], pred: 7, fear: 10, rest: [[11, 15]], sh: 1, k: .4 }),
  slots: [['Шерсть', '#6a4a30', 'fabric'], ['Брюшко', '#cdb592', 'fabric'], ['Плавники', '#5a3e28', 'fabric'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  fishy(m, 5, 20, 6, 2, 2.2, 1.9, { pw: 1.1, th: 1, per: 1, amp: .35, eye: 2, nose: 0 });
  m.ell(2.5, 3, 17.5, 2, 1.8, 2.2, 0); m.box(1, 1, 17, 3, 1, 3, 1); m.set(2, 3, 19, 3); m.set(1, 3, 18, 3); m.set(3, 3, 18, 3); m.set(1, 4, 16, 2); m.set(3, 4, 16, 2);
});
item('dragonfly', { name: 'Стрекоза', en: 'Dragonfly', cat: 'birds', emoji: '🦟', size: [13, 2, 10], animal: { move: 'fly', speed: 9, wild: 1, biome: [], aq: { w: 'fr', c: 'tw', d: [.3, 5], n: [1, 3], y: 'air', lag: .7, r: 3, p: [1.5, 5], rest: [[20, 7]], k: 2 } },
  slots: [['Тельце', '#2a8fc8', 'plain'], ['Крылья', '#d8ecf4', 'plain'], ['Глаза', '#3a5a2a', 'plain']] }, m => {
  m.box(6, 0, 0, 1, 1, 8, 0); m.box(5, 0, 8, 3, 1, 1, 2); m.set(6, 0, 9, 2); m.set(6, 1, 7, 0, 3);
  for (const [z, sh, amp] of [[6, 4, .7], [3, 5, -.7]]) for (const s of [0, 1]) m.part({ t: 'swing', axis: 'z', p: [s ? 7 : 6, 1.5, z + 1], amp: s ? amp : -amp, period: .09 }, () => { for (let i = 0; i < 6; i++) m.box(s ? 7 + i : 5 - i, 1, z, 1, 1, i > 4 ? 1 : 2, 1, sh); });
});
item('duckling', { name: 'Утёнок', en: 'Duckling', cat: 'birds', emoji: '🐥', size: [3, 4, 5], animal: A('swim', 2, null), slots: [['Перья', '#f2d24a', 'plain'], ['Клюв', '#e8943a', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.box(0, 0, 0, 3, 2, 4, 0); m.box(0, 2, 2, 3, 2, 2, 0); m.set(1, 2, 4, 1); m.set(0, 3, 3, 2); m.set(2, 3, 3, 2); m.set(1, 2, 0, 0, 3);
});

// ---------- the sea ----------
item('herring', { name: 'Сельдь', en: 'Herring', cat: 'aqua', emoji: '🐟', size: [3, 4, 9], animal: A('swim', 5, { w: 's', d: [5, 45], n: [9, 14], y: 'mid', lag: .1, r: 3.4, fear: 10, k: 1.6, sch: 1 }), slots: S('#5f7f95', '#dfe8ec', '#4a667a') }, m => {
  fishy(m, 3, 9, 2, 1.5, 1.4, 1.6, { th: 1 });
});
item('mackerel', { name: 'Скумбрия', en: 'Mackerel', cat: 'aqua', emoji: '🐟', size: [3, 4, 12], animal: A('swim', 6.5, { w: 's', c: 'ct', d: [6, 45], n: [12, 18], y: 'mid', lag: .07, r: 4.2, p: [5, 14], fear: 11, k: 1.4, sch: 1 }), slots: S('#2a6a7a', '#eef2f4', '#3a4a58') }, m => {
  fishy(m, 3, 12, 2, 1.5, 1.4, 1.6, { st: 2, bl: .1, th: 1 });
});
item('sardine', { name: 'Сардина', en: 'Sardine', cat: 'aqua', emoji: '🐟', size: [1, 2, 6], animal: A('swim', 5, { w: 's', c: 'tw', d: [4, 40], n: [16, 22], y: 'mid', lag: .05, r: 4, p: [6, 16], fear: 12, k: 1.6, sch: 1 }), slots: S('#5a8aa8', '#f2f6f8', '#4a6a80') }, m => {
  m.box(0, 0, 1, 1, 2, 4, 0); m.box(0, 0, 1, 1, 1, 4, 1); m.set(0, 1, 5, 0);
  m.part({ t: 'swing', axis: 'y', p: [.5, 1, 1], amp: .5, period: .3 }, () => m.box(0, 0, 0, 1, 2, 1, 2));
});
item('reef_fish', { name: 'Коралловая рыбка', en: 'Reef fish', cat: 'aqua', emoji: '🐠', size: [3, 8, 8], animal: A('swim', 3, { w: 's', c: 'tw', d: [2, 9], n: [4, 7], y: 'mid', lag: .3, r: 3, fear: 7, k: 1.5 }), slots: S('#f7d038', '#f4f4f0', '#1b1b1f') }, m => {
  fishy(m, 3, 8, 2, 3.5, 1.3, 3.4, { st: 3, th: 2, bl: .55 });
});
item('jellyfish', { name: 'Медуза', en: 'Jellyfish', cat: 'aqua', emoji: '🪼', size: [7, 10, 7], animal: A('swim', .5, { w: 's', d: [4, 45], n: [2, 5], y: 'mid', jel: 1, lag: 3, r: 6, k: .9 }), slots: [['Тельце', '#e7a6d8', 'glow'], ['Узор', '#f4d6ee', 'glow']] }, m => {
  m.part({ t: 'bob', d: [0, 1, 0], period: 2.2 }, () => m.fn(0, 5, 0, 7, 4, 7, (i, j, k) => { const r = Math.hypot(i - 3, k - 3) / 3.6, h = j / 3.8; return r * r + h * h <= 1 ? [r > .6 || j === 3 ? 0 : 1, j === 3 ? 5 : 4] : null; }));
  m.box(2, 3, 2, 3, 2, 3, 1); m.box(3, 0, 3, 1, 3, 1, 1, 3);
  [[1, 1], [5, 1], [1, 5], [5, 5]].forEach(([x, z], n) => m.part({ t: 'swing', axis: n & 1 ? 'x' : 'z', p: [x + .5, 5, z + .5], amp: .3, period: 2.2, ph: n * 1.6 }, () => m.box(x, 0, z, 1, 5, 1, 1, 5)));
});
item('stingray', { name: 'Скат', en: 'Stingray', cat: 'aqua', emoji: '🐟', size: [17, 3, 20], animal: A('swim', 2.5, { w: 's', c: 'tw', d: [4, 18], n: [1, 2], y: 'bed', o: .5, lag: 3, r: 4, fear: 6, k: .8 }),
  slots: [['Кожа', '#8a7a5a', 'plain'], ['Брюшко', '#e8e0cc', 'plain'], ['Плавники', '#6a5c44', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  const f = side => (i, j, k) => { const a = Math.abs(i - 8) / 8.6, b = Math.abs(k - 6) / 6.6; if (a + b > 1 || (side ? (i - 8) * side < 3 : Math.abs(i - 8) > 2) || j > 0 && a + b > .5) return null; return [j ? 0 : 1, (i * 5 + k * 3) % 7 === 0 ? 2 : 4]; };
  m.fn(0, 0, 7, 17, 2, 13, f(0)); m.box(8, 0, 0, 1, 1, 8, 2); m.set(7, 2, 16, 3); m.set(9, 2, 16, 3); m.box(7, 1, 15, 3, 1, 2, 0, 5);
  for (const s of [-1, 1]) m.part({ t: 'swing', axis: 'z', p: [8.5 + s * 2.5, .5, 13], amp: s * .32, period: 2.4 }, () => m.fn(0, 0, 7, 17, 2, 13, f(s)));
});
item('octopus', { name: 'Осьминог', en: 'Octopus', cat: 'aqua', emoji: '🐙', size: [11, 7, 11], animal: A('swim', 7, { w: 's', d: [3, 14], n: [1, 1], y: 'bed', p: [20, 45], fear: 8, k: .7 }), slots: [['Кожа', '#c8503a', 'plain'], ['Узор', '#e8907a', 'plain'], ['Глаза', '#f4efe2', 'plain']] }, m => {
  m.ell(5.5, 4, 5.5, 2.8, 3, 2.8, 0); m.set(4, 4, 8, 2); m.set(6, 4, 8, 2); m.box(4, 0, 4, 3, 1, 3, 1);
  [[[1, 0], [-1, 0]], [[0, 1], [0, -1]], [[1, 1], [-1, -1]], [[1, -1], [-1, 1]]].forEach((pair, n) => m.part({ t: 'swing', axis: 'y', p: [5.5, 0, 5.5], amp: .22, period: 1.7, ph: n * PI / 2 }, () => {
    for (const [dx, dz] of pair) { for (let r = 2; r <= 5; r++) m.set(5 + dx * r, 0, 5 + dz * r, 1, r > 4 ? 5 : 4); for (let r = 2; r <= 3; r++) m.set(5 + dx * r, 1, 5 + dz * r, 0); }
  }));
});
item('starfish', { name: 'Морская звезда', en: 'Starfish', cat: 'aqua', emoji: '⭐', size: [7, 1, 7], animal: { move: 'walk', speed: .06, wild: 1, biome: [], aq: { w: 's', d: [.8, 6], n: [1, 3], y: 'bed', r: 4, k: 1 } }, slots: [['Кожа', '#e8703a', 'plain']] }, m => {
  m.fn(0, 0, 0, 7, 1, 7, (i, j, k) => { const r = Math.hypot(i - 3, k - 3), a = Math.atan2(i - 3, k - 3); return r <= 1.2 + 2.4 * Math.pow((Math.cos(5 * a) + 1) / 2, 1.6) ? [0, r < 1.3 ? 5 : 4] : null; });
});
item('sea_turtle', { name: 'Морская черепаха', en: 'Sea turtle', cat: 'aqua', emoji: '🐢', size: [17, 4, 16], animal: A('swim', 2, { w: 's', c: 'tw', d: [5, 30], n: [1, 1], y: 'mid', act: ['up', 40, 6, 0, 1], k: .7 }), slots: [['Панцирь', '#6a7a4a', 'plain'], ['Кожа', '#9ab068', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  m.ell(8.5, 2, 7.5, 4.5, 2, 5.5, 0); m.fn(5, 3, 3, 7, 1, 9, (i, j, k) => (i + k) % 3 === 0 ? [0, 2] : null);
  m.box(7, 1, 13, 3, 2, 3, 1); m.set(7, 2, 14, 2); m.set(9, 2, 14, 2); m.box(5, 0, 1, 2, 1, 2, 1); m.box(10, 0, 1, 2, 1, 2, 1);
  for (const s of [0, 1]) m.part({ t: 'swing', axis: 'z', p: [s ? 12.5 : 4.5, 1.5, 10], amp: s ? .5 : -.5, period: 2.4 }, () => { for (let r = 0; r < 4; r++) m.box(s ? 13 + r : 3 - r, 1, 9 - r, 1, 1, 3, 1, r > 2 ? 3 : 4); });
});
item('seal', { real: 1.7, name: 'Тюлень', en: 'Seal', cat: 'aqua', emoji: '🦭', size: [9, 8, 24], animal: A('swim', 6, { w: 's', c: 'ct', d: [3, 25], n: [2, 4], y: 'top', o: 1.15, lag: 2, r: 5, p: [0, 5], act: ['dive', 15, 6, 3, .6], pred: 8, fear: 9, rest: [[11, 15], [22, 5]], sh: 1, k: 1 }),
  slots: [['Шерсть', '#7d858c', 'fabric'], ['Брюшко', '#c9ced2', 'fabric'], ['Плавники', '#5d656c', 'plain'], ['Глаза', '#1b1b1f', 'plain']] }, m => {
  fishy(m, 9, 24, 3, 3, 3.3, 3, { pw: 1.4, fl: 2, sp: 9, eye: 2, per: 1.4 });
  m.ell(4.5, 5.4, 20.5, 2.6, 2.4, 3, 0); m.set(4, 5, 23, 3); m.set(2, 6, 21, 3); m.set(6, 6, 21, 3); m.box(0, 1, 13, 2, 1, 4, 2); m.box(7, 1, 13, 2, 1, 4, 2);
});
item('cormorant', { name: 'Баклан', en: 'Cormorant', cat: 'birds', emoji: '🐦', size: [5, 10, 13], animal: A('swim', 3.5, { w: 'fs', d: [2, 15], n: [1, 3], y: 'top', lag: 1.5, r: 3, p: [2, 8], act: ['dive', 12, 4.5, 2.6, .6], pred: 5, fear: 11, rest: [[12, 14], [21, 6]], sh: 1, k: .35 }),
  slots: [['Перья', '#22262a', 'plain'], ['Клюв', '#d8a83a', 'plain'], ['Глаза', '#3aa8a0', 'plain']] }, m => {
  m.box(0, 0, 3, 5, 2, 6, 0); m.box(1, 0, 1, 3, 2, 10, 0); m.box(1, 2, 2, 3, 1, 7, 0, 3); m.box(1, 1, 0, 3, 1, 1, 0, 3);
  m.box(2, 2, 9, 1, 6, 1, 0, 5); m.box(1, 7, 9, 3, 2, 2, 0); m.box(2, 7, 11, 1, 1, 2, 1); m.set(1, 8, 10, 2); m.set(3, 8, 10, 2);
});
// ---------- the open sea ----------
item('dolphin', { name: 'Дельфин', en: 'Dolphin', cat: 'aqua', emoji: '🐬', size: [13, 14, 50], animal: A('swim', 13, { g: 1, w: 's', c: 'tw', d: [10, 60], n: [3, 6], y: 'top', o: 2.6, lag: 1.1, r: 8, act: ['leap', 6, 1.5, 4.6, .55], cur: 1, pred: 12, k: 2 }), slots: S('#6f8fa8', '#dfe8ee', '#5a7890', 'Кожа') }, m => {
  const b = fishy(m, 13, 50, 6, 5, 4, 4.2, { pw: 1.3, fl: 5, nose: 4, df: [18, 6, 4], pf: [27, 5, 2], eye: .86 });
  m.box(b.X - 1, 4, 46, 3, 2, 3, 0); m.box(b.X, 4, 49, 1, 1, 1, 0); m.box(b.X - 1, 3, 46, 3, 1, 3, 1);
});
item('shark', { name: 'Акула', en: 'Shark', cat: 'aqua', emoji: '🦈', size: [17, 17, 60], animal: A('swim', 5, { g: 1, w: 's', c: 'tw', d: [9, 60], n: [1, 1], y: 'top', o: 2.7, pred: 16, k: .8 }), slots: S('#6a7a88', '#e8ecee', '#566673', 'Кожа') }, m => {
  fishy(m, 17, 60, 8, 5, 4.6, 4.6, { pw: 1.35, th: 3, tu: 7, df: [24, 8, 6], pf: [33, 6, 4], eye: .88, per: 1.3, amp: .3 });
  for (const z of [40, 42, 44]) for (const x of [4, 12]) m.set(x, 5, z, 2);
});
// a humpback: comes up for air (act 'up'), and the blow — a frame of 2 s once in 48 — is timed with it by the clock of the animal
item('whale', { name: 'Кит', en: 'Whale', cat: 'aqua', emoji: '🐋', size: [53, 44, 180], animal: A('swim', 4, { g: 1, w: 's', d: [20, 60], n: [1, 2], y: 'top', o: 7.5, lag: 7, r: 26, act: ['up', 48, 12, 3.6, 1], k: .8 }), slots: S('#3d4a5a', '#d8dde0', '#33404e', 'Кожа') }, m => {
  const b = fishy(m, 53, 180, 16, 12, 14, 12, { pw: 1.5, fl: 20, bl: .15, df: [50, 9, 3], eye: .83, per: 3, amp: .22 }), X = b.X, z = 16 + Math.round(b.L * .8);
  for (const s of [0, 1]) m.part({ t: 'swing', axis: 'z', p: [X + .5 + (s ? 13 : -13), 8, 16 + 108], amp: s ? .16 : -.16, period: 4 }, () => { for (let r = 0; r < 12; r++) m.box(s ? X + 13 + r : X - 13 - r, 7, 16 + 104 - r * 2, 1, 2, 10 - (r > 8 ? (r - 8) * 2 : 0), r > 6 ? 1 : 2); });
  m.part({ t: 'frames', n: 24, i: 0, fps: .5 }, () => { m.box(X - 1, 24, z - 1, 4, 9, 4, 1, 6); m.box(X - 4, 33, z - 4, 10, 5, 10, 1, 6); m.box(X - 6, 36, z - 6, 14, 3, 14, 1, 7); m.box(X - 2, 38, z - 2, 6, 5, 6, 1, 7); });
});

import { item } from '../dsl.mjs';
import { wheelPair } from './70_garden.mjs';

// ---------- caravans and campers: trailers on the ball hitch (src/game/78_hitch.js), camps (src/game/79_camp.js) ----------
// The trailers face +z like the cars: the drawbar with its coupling head points forward (max z), the axle sits under the middle of the
// model (Kin.geo of a single axle: the middle), so the coupling head is the front end of the unit (Hitch.geo 'ball'). They stand in the
// garden as furniture; a car backs its ball up to the coupling head and takes them along (the 🔗 button). A tap in the 👆 mode on one
// that stands still makes camp (inst.use 0 → 1: the door opens, the step comes out; Camp puts the camp set and a fire pit beside it).
// A person is about 36 voxels tall: a caravan 2.4 m tall and 2.1 m wide, a teardrop 1.3 m tall that one sleeps in.

// the slots both share, in the same order (the lamps system finds the tail lights by their name, src/game/79_lamps.js)
const TR_SLOTS = [['Корпус', '#f4f1ea', 'metal'], ['Полоса', '#3a7ab8', 'metal'], ['Крыша', '#d9dde2', 'metal'], ['Стёкла', '#3a4652', 'glass'],
  ['Колёса', '#1c1c20', 'plain'], ['Диски', '#c9ccd2', 'metal'], ['Рама', '#2a2a30', 'metal'], ['Салон', '#c9a273', 'wood'], ['Обивка', '#5a7a4a', 'fabric'],
  ['Стоп-сигналы', '#ff3a2a', 'glow']];

// the A-frame drawbar from the front wall (z0) to the coupling head at the front end (z1), the jockey wheel under it; cx the middle
const drawbar = (m, cx, z0, z1, y, half) => {
  for (let z = z0; z < z1 - 3; z++) { const x = Math.round(half * (1 - (z - z0) / (z1 - 3 - z0))); m.box(cx - x - 1, y, z, 2, 2, 1, 6); m.box(cx + x - 1, y, z, 2, 2, 1, 6); }
  m.box(cx - 2, y, z1 - 5, 4, 3, 5, 6, 5); m.box(cx - 1, y + 3, z1 - 4, 2, 1, 2, 6, 6);   // the coupling head with its handle
  const zj = Math.round(z1 - 9); m.box(cx - 1, 2, zj, 2, y - 2, 2, 6, 5); m.cyl(2, cx - 1, zj + 1, 2, 2, 4, 3, 'x');   // the jockey wheel
};

// a caravan: a box with a rounded roof, a sloping nose with a big window, windows down both sides, the door on the low-x side (the kerb
// side: traffic keeps to the right), a gas locker on the drawbar, a single axle under fenders. Inside: a bed at the back, a dinette at the
// front, a kitchen along the far wall (seen through the open door).
item('caravan', { name: 'Дом на колёсах', en: 'Caravan', cat: 'carts', emoji: '🚐', size: [48, 52, 128], slots: TR_SLOTS }, m => {
  const W = 48, z0 = 10, z1 = 104, y0 = 10, y1 = 46, cx = 24;
  m.box(4, y0 - 2, z0 + 2, W - 8, 2, z1 - z0 - 4, 6, 3);   // the chassis
  m.box(3, y0, z0, W - 6, y1 - y0, z1 - z0, 0);
  m.box(4, y1, z0 + 1, W - 8, 2, z1 - z0 - 2, 2); m.box(6, y1 + 2, z0 + 3, W - 12, 1, z1 - z0 - 6, 2, 5);   // the roof, rounded at its edges
  m.box(18, y1 + 2, 30, 12, 2, 12, 2, 3); m.box(19, y1 + 4, 31, 10, 1, 10, 3, 5);   // a roof light
  // the nose slopes back above the waist, the tail is rounded at its top corners
  for (let y = 30; y < y1 + 2; y++) { const k = Math.floor((y - 30) / 2.4); if (k > 0) m.del(0, y, z1 - k, W, 1, k); }
  for (let y = y1 - 3; y < y1 + 2; y++) { const k = y - (y1 - 4); m.del(0, y, z0, W, 1, k); }
  // the band down the sides and round the ends, a darker skirt
  m.box(3, 22, z0, W - 6, 4, z1 - z0, 1); m.box(3, y0, z0, W - 6, 2, z1 - z0, 1, 2);
  for (let y = 22; y < 26; y++) { const k = Math.max(0, Math.floor((y - 30) / 2.4)); m.box(3, y, z1 - 1 - k, W - 6, 1, 1, 1); }
  // windows: both sides, the nose, the tail
  for (const x of [3, W - 4]) for (const [za, zb] of [[z0 + 8, z0 + 30], [z1 - 30, z1 - 10]]) m.box(x, 29, za, 1, 11, zb - za, 3);
  for (let y = 30; y < 42; y++) { const k = Math.floor((y - 30) / 2.4); m.box(8, y, z1 - 1 - k, W - 16, 1, 1, 3); }
  m.box(12, 30, z0, W - 24, 8, 1, 3);
  for (const x of [5, W - 9]) { m.box(x, 14, z0 - 1, 4, 3, 1, 9); m.box(x, 18, z0 - 1, 4, 1, 1, 1, 6); }   // tail lights and reflectors
  // the axle under fenders, the drawbar with the gas locker
  wheelPair(m, 64, 6, 5.9, [[0, 0], [W - 3, W - 1]], 3, 4, 5);
  for (const x of [0, W - 3]) { m.box(x, 12, 55, 3, 1, 18, 1, 3); m.box(x, 10, 54, 3, 2, 1, 1, 3); m.box(x, 10, 73, 3, 2, 1, 1, 3); }
  drawbar(m, cx, z1, 128, 8, 12);
  m.box(14, 10, z1, 20, 8, 8, 0, 5); m.box(14, 18, z1, 20, 1, 8, 2, 4);   // the gas locker
  // inside: the floor, the bed at the back, the dinette at the front, the kitchen along the far wall
  for (let y = y0; y < y1; y++) { const kn = Math.max(0, Math.floor((y - 30) / 2.4)), kt = Math.max(0, y - (y1 - 4)); m.del(4, y, z0 + 1 + kt, W - 8, 1, z1 - z0 - 2 - kn - kt); }
  m.box(4, y0, z0 + 1, W - 8, 1, z1 - z0 - 2, 7, 3);
  m.box(5, y0 + 1, z0 + 2, W - 10, 7, 24, 7, 3); m.box(5, y0 + 8, z0 + 2, W - 10, 3, 24, 8, 5); m.box(6, y0 + 11, z0 + 3, 10, 2, 6, 0, 6);   // the bed, a pillow
  m.box(5, y0 + 1, z1 - 22, W - 10, 6, 6, 8); m.box(5, y0 + 1, z1 - 8, W - 10, 6, 6, 8); m.box(14, y0 + 9, z1 - 16, 20, 1, 8, 7, 5); m.box(23, y0 + 1, z1 - 14, 2, 8, 2, 6);   // the dinette
  m.box(W - 13, y0 + 1, 44, 8, 13, 26, 7); m.box(W - 13, y0 + 14, 44, 8, 1, 26, 2, 5); m.box(W - 11, y0 + 15, 50, 4, 1, 4, 6, 5);   // the kitchen and its hob
  m.box(W - 12, 34, 44, 7, 8, 26, 7, 5);   // lockers over it
  // the door with a window, hinged at its front edge; it opens when camp is made (inst.use, 79_camp.js)
  m.cut({ t: 'open', k: 'use', axis: 'y', p: [3, 0, 62], ang: 1.35 }, 3, 3, y0 + 2, y1 - 6, 50, 61);
  m.box(3, 33, 53, 1, 6, 6, 3); m.box(2, 26, 52, 1, 2, 1, 6, 6);
  // the step: out under the door when camp is made
  m.part({ t: 'draw', axis: 'x', p: [3, 6, 56], s: [.1, 1], v: [.15, 1] }, () => { m.box(0, 6, 50, 3, 1, 12, 6, 5); m.box(0, 3, 51, 1, 3, 1, 6); m.box(0, 3, 60, 1, 3, 1, 6); });
});

// a teardrop camper: a bed on wheels; the side door is a round-cornered hole, the hatch at the back opens up over a little kitchen
item('camper', { name: 'Кемпер-капля', en: 'Teardrop camper', cat: 'carts', emoji: '🛏️', size: [36, 30, 80], slots: TR_SLOTS.map((s, i) => i === 0 ? ['Корпус', '#d8a03c', 'metal'] : i === 1 ? ['Полоса', '#f4f1ea', 'metal'] : s) }, m => {
  const W = 36, z0 = 4, z1 = 60, y0 = 8, cx = 18;
  // the profile: high at the front third, a long curve down to the tail
  const top = z => { const t = (z - z0) / (z1 - z0); return t > .62 ? y0 + 20 - Math.round(((t - .62) / .38) ** 2 * 12) : y0 + 8 + Math.round(Math.sqrt(Math.max(0, 1 - ((.62 - t) / .62) ** 2)) * 12); };
  for (let z = z0; z < z1; z++) { const h = top(z); m.box(4, y0, z, W - 8, h - y0, 1, 0); m.box(5, h, z, W - 10, 1, 1, 1); }
  m.box(4, y0 - 2, z0 + 2, W - 8, 2, z1 - z0 - 4, 6, 3);
  for (const x of [4, W - 5]) m.box(x, y0, z0, 1, 2, z1 - z0, 1, 3);
  // the side doors: windows in them; a big round window over the bed
  for (const x of [4, W - 5]) { m.box(x, y0 + 2, 34, 1, 14, 14, 1, 3); m.box(x, y0 + 8, 37, 1, 5, 8, 3); }
  m.box(10, 26, 40, W - 20, 1, 8, 3);
  for (const x of [6, W - 10]) m.box(x, 11, z0 - 1, 4, 2, 1, 9);
  wheelPair(m, 40, 5, 4.9, [[0, 0], [W - 3, W - 1]], 3, 4, 5);
  for (const x of [0, W - 3]) m.box(x, 11, 33, 3, 1, 14, 1, 3);
  drawbar(m, cx, z1, 80, 7, 9);
  m.box(11, 9, z1, 14, 6, 6, 1, 4);   // a box on the drawbar
  // the inside: the mattress
  m.box(5, y0 + 1, 20, W - 10, 3, 38, 8, 5);
  // the galley hatch at the back: hinged at the top, it swings up when camp is made, showing the kitchen
  m.cut({ t: 'open', k: 'use', axis: 'x', p: [0, 24, 12], ang: -1.25 }, 5, W - 6, y0 + 1, 22, z0, 11);
  m.box(6, y0 + 1, z0 + 1, W - 12, 8, 8, 7); m.box(6, y0 + 9, z0 + 1, W - 12, 1, 8, 2, 5); m.box(9, y0 + 10, z0 + 3, 4, 1, 4, 6, 5); m.box(24, y0 + 10, z0 + 2, 3, 4, 3, 1, 5);
  m.part({ t: 'draw', axis: 'y', p: [0, 18, 0], s: [.1, 1], v: [.4, 1] }, () => m.box(14, 18, z0 + 4, 8, 2, 2, 9, 6));   // a lamp under the hatch
});

// the camp set: an awning on two poles that hooks onto the side of the trailer, a rug, a folding table with a lantern and two camping
// chairs facing out over the view; Camp puts it beside the door side of a camped trailer (its +x edge against the wall). Not in the catalog.
item('camp_set', { name: 'Лагерь', en: 'Camp', cat: 'town', emoji: '⛺', size: [44, 44, 60], sit: [[16, 8, 22, 3], [16, 8, 40, 3]],
  slots: [['Тент', '#e8604c', 'fabric'], ['Полосы', '#f4f1ea', 'fabric'], ['Стойки', '#c9ccd2', 'metal'], ['Коврик', '#3a5fa8', 'fabric'], ['Стол', '#d9dde2', 'plain'], ['Стулья', '#2f6a4a', 'fabric'], ['Фонарь', '#ffe2a0', 'glow']] }, m => {
  // the awning: from the wall of the trailer (x 43, at the height of its roof edge) out to the poles, sloping down, in stripes
  for (let x = 0; x < 44; x++) { const y = 36 + Math.round((x / 43) * 6); m.box(x, y, 2, 1, 1, 56, x % 8 < 4 ? 0 : 1); }
  m.box(0, 35, 2, 1, 2, 56, 0, 3);   // the valance along its outer edge
  for (const z of [2, 57]) { m.box(0, 0, z, 1, 36, 1, 2); m.box(0, 0, z, 1, 1, 1, 2, 2); }
  m.box(6, 0, 6, 34, 1, 48, 3);   // the rug
  // the folding table with the lantern
  m.box(20, 8, 26, 10, 1, 10, 4, 5); for (const [x, z] of [[21, 27], [28, 27], [21, 34], [28, 34]]) m.box(x, 1, z, 1, 7, 1, 2);
  m.box(24, 9, 30, 2, 3, 2, 6); m.box(24, 12, 30, 2, 1, 2, 2, 3);
  // two camping chairs (seat at y 8, backs to the trailer: they look out from under the awning)
  for (const z of [18, 36]) {
    m.box(12, 7, z, 8, 1, 8, 5); m.box(19, 8, z, 1, 9, 8, 5, 5); m.box(12, 9, z, 8, 1, 1, 2); m.box(12, 9, z + 7, 8, 1, 1, 2);
    for (const [x, zz] of [[12, z], [19, z], [12, z + 7], [19, z + 7]]) m.box(x, 0, zz, 1, 7, 1, 2);
  }
});

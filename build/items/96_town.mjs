import { item } from '../dsl.mjs';
import { wheelPair, carDoors } from './70_garden.mjs';
import { steerWheel } from './71_cars.mjs';

// Street life: cars that drive along the street (they can also be placed in the garden) and the neighbours (cat: 'town',
// not in the catalog: the engine walks them around the street, see src/game/74_town.js).
// Same conventions as the animals: the model faces +z (front at max z), stands on y = 0, centred on x.

// ---------- cars ----------
// A painter that draws a model made for one size into a bigger box: every box keeps its place and share of the old one (the fire engine
// and the tractor grew to the real proportions of a person 1.75 m tall; wheels, doors and the steering wheel are drawn by hand at the new size)
const grow = (m, kx, ky, kz) => {
  const sp = (k, a, n) => { const a0 = Math.round(a * k), a1 = Math.round((a + n) * k); return [a0, Math.max(1, a1 - a0)]; };
  const at = (x, y, z, w, h, d) => [...sp(kx, x, w), ...sp(ky, y, h), ...sp(kz, z, d)];
  const g = {
    X: v => Math.round(v * kx), Y: v => Math.round(v * ky), Z: v => Math.round(v * kz),
    box(x, y, z, w, h, d, sl, sh) { const [x0, ww, y0, hh, z0, dd] = at(x, y, z, w, h, d); m.box(x0, y0, z0, ww, hh, dd, sl, sh); },
    del(x, y, z, w, h, d) { const [x0, ww, y0, hh, z0, dd] = at(x, y, z, w, h, d); m.del(x0, y0, z0, ww, hh, dd); },
    set(x, y, z, sl, sh) { g.box(x, y, z, 1, 1, 1, sl, sh); },
    part(a, fn) { const k = q => [q[0] * kx, q[1] * ky, q[2] * kz], G = a.grip; m.part(a.p ? Object.assign({}, a, { p: k(a.p) }, G ? { grip: { n: G.n, g: G.g && G.g.map(k), r: G.r && G.r.map(k) } } : {}) : a, fn); },
  };
  return g;
};
// a fire engine: a crew cab, a body with shutters, a turntable ladder on the roof (drawn by 79_arm.js) and two beacons (the game flashes them, see Town.dispatch)
item('car_fire', { name: 'Пожарная машина', cat: 'cars', emoji: '🚒', size: [56, 64, 168], slots: [['Кузов', '#c8281e', 'metal'], ['Стёкла', '#9fc7dc', 'glass'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#c9ccd2', 'metal'], ['Фары', '#fff2c0', 'glow'], ['Стоп-сигналы', '#ff3a2a', 'glow'], ['Салон', '#34343c', 'fabric', 0], ['Бампер', '#2a2a30', 'plain'], ['Шторки', '#d9dce2', 'metal'], ['Маячки', '#2f6bff', 'glow'], ['Лестница', '#b9bec8', 'metal']] }, M => {
  const m = M, g = grow(M, 1.4, 1.39, 1.62);
  g.box(1, 6, 1, 38, 30, 69, 0);   // the body
  g.box(3, 6, 70, 34, 27, 2, 7);
  g.box(1, 6, 72, 38, 32, 30, 0); g.del(4, 9, 75, 32, 26, 24);   // the cab, hollow
  g.box(4, 22, 99, 32, 11, 3, 1);   // windscreen, through the wall (3 thick) like the side windows (tools/windows.test.mjs)
  for (const x of [1, 38]) { g.box(x === 1 ? 1 : 36, 22, 78, 3, 11, 18, 1); g.box(x === 1 ? 1 : 36, 22, 86, 3, 11, 1, 0); g.box(x, 16, 1, 1, 2, 69, 8); g.box(x, 20, 5, 1, 13, 61, 8); for (let z = 5; z <= 66; z += 15) g.box(x, 20, z, 1, 13, 1, 0); }
  g.box(1, 16, 72, 38, 2, 30, 8, 5); g.del(4, 16, 75, 32, 2, 24);   // a white band around the cab
  g.box(7, 9, 80, 26, 8, 8, 6); g.box(7, 17, 78, 26, 10, 2, 6, 5);   // the bench of the crew
  g.box(2, 20, 0, 36, 13, 1, 8); g.box(2, 12, 0, 5, 6, 1, 5); g.box(33, 12, 0, 5, 6, 1, 5);   // the rear shutter and the tail lights
  g.box(3, 11, 102, 7, 4, 1, 4); g.box(30, 11, 102, 7, 4, 1, 4); g.box(1, 5, 102, 38, 5, 2, 7); g.box(1, 5, 0, 38, 3, 1, 7);
  g.box(12, 36, 4, 16, 2, 12, 7); g.box(18, 36, 60, 4, 5, 4, 7);   // the turntable's pedestal at the rear and the rest the ladder lies on
  g.box(5, 38, 86, 9, 3, 6, 9); g.box(26, 38, 86, 9, 3, 6, 9); g.box(14, 38, 87, 12, 2, 4, 8);   // the beacons
  for (const z of [20, 84]) for (const x0 of [0, 34]) g.del(x0, 4, z - 9, 6, 12, 18);
  for (const z of [20, 84]) wheelPair(m, g.Z(z), 10, 9.9, [[0, 0], [50, 55]], 6, 2, 3, z > 50);
  g.box(4, 9, 96, 32, 13, 5, 7, 3); g.box(24, 19, 96, 3, 2, 1, 4, 3); g.box(29, 19, 96, 3, 2, 1, 4, 3); g.box(27, 22, 89, 2, 2, 7, 7);   // the dashboard with dials, the column of the wheel
  carDoors(m, [[0, g.X(1), g.X(3), g.Y(16), g.Y(33), g.Z(78), g.Z(95)]]);
  steerWheel(m, g.X(28), g.Y(23), g.Z(88), 7, 8);   // within the reach of the driver on the bench (tools/grip.test.mjs)
  // the turntable ladder, drawn folded: the turntable and four sections that slide out of one another. Each is a part of its own ('arm' k),
  // moved at run time by the angles and the extension of src/game/79_arm.js (ARM.car_fire holds the same numbers: pivot 28, 53, 16; the axis of
  // the ladder 58 high; sections 140 long from 12 behind the axis, each 2 further out than the one under it)
  m.part({ t: 'arm', k: 't' }, () => { m.box(19, 53, 7, 18, 3, 18, 7, 3); m.box(15, 56, 12, 3, 4, 8, 7); m.box(38, 56, 12, 3, 4, 8, 7); m.box(24, 56, 20, 8, 2, 4, 3); });
  for (let i = 0; i < 4; i++) m.part({ t: 'arm', k: 'l' + i }, () => {
    const w = 20 - 4 * i, x0 = 28 - w / 2, y = 58 + i, z0 = 4 + 2 * i, L = 140;
    m.box(x0, y, z0, 2, 3, L, 10); m.box(x0 + w - 2, y, z0, 2, 3, L, 10);   // the rails
    for (let z = z0 + 3 + i * 2; z < z0 + L - 2; z += 8) m.box(x0 + 2, y, z, w - 4, 1, 1, 10, 3);   // the rungs (not where those of the other sections are)
    m.box(x0, y, z0 + L - 3, w, 1, 3, 0);   // a red band at the end of each section
    if (i === 3) { m.box(25, 61, 146, 6, 2, 4, 3); m.box(27, 61, 150, 2, 2, 5, 3, 5); }   // the water monitor and its nozzle at the top
  });

});

// a truck crane, 2.8 × 4.3 × 10.8 m on three axles: a cab in front, a deck with the slewing ring at the rear, four outrigger boxes and a rest
// for the boom over the cab. The superstructure is drawn folded as parts ('arm' k) that src/game/79_arm.js turns, raises, extends and lowers
// (ARM.car_crane holds the same numbers): the turret with its counterweight and the operator's cabin (pivot 28, 27, 52), the luffing ram, four
// boom sections 166 long (the foot of the boom 28, 76, 58, 24 of each section behind it, each 2 further out than the one under it), the cable,
// the hook block, the outrigger beams and their jacks
item('car_crane', { name: 'Автокран', cat: 'cars', emoji: '🏗️', size: [56, 86, 216], slots: [['Кузов', '#f2b705', 'metal'], ['Стёкла', '#9fc7dc', 'glass'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#c9ccd2', 'metal'], ['Фары', '#fff2c0', 'glow'], ['Стоп-сигналы', '#ff3a2a', 'glow'], ['Салон', '#34343c', 'fabric', 0], ['Бампер', '#2a2a30', 'plain'], ['Рама', '#3a3a42', 'metal'], ['Маячки', '#ffb000', 'glow'], ['Стрела', '#f2b705', 'metal']] }, m => {
  const W = 56, AX = [40, 68, 188];   // the axles: a tandem under the crane, one under the cab
  m.box(6, 10, 4, 44, 8, 160, 8);   // the frame
  m.box(2, 18, 4, W - 4, 5, 158, 0); m.box(2, 23, 4, W - 4, 1, 158, 8, 3);   // the deck and its dark edge
  for (const z of [8, 150]) { m.box(0, 12, z, W, 6, 8, 8, 5); m.del(1, 13, z + 1, W - 2, 4, 6); }   // the outrigger boxes, hollow: the beams slide out of them
  m.box(16, 24, 26, 24, 3, 24, 8);   // the slewing ring
  m.box(4, 24, 100, 12, 10, 40, 7); m.box(W - 16, 24, 100, 12, 10, 40, 7); m.box(5, 34, 101, 10, 1, 38, 8);   // tool boxes along the deck
  m.box(24, 24, 154, 8, 44, 6, 8); m.box(20, 66, 152, 16, 2, 9, 7);   // the rest the boom lies on, padded
  // the cab, hollow
  m.box(2, 10, 164, W - 4, 46, 48, 0); m.del(5, 13, 167, W - 10, 40, 41);
  m.box(5, 32, 208, W - 10, 18, 4, 1);   // windscreen, through the wall (4 thick) like the side windows (tools/windows.test.mjs)
  for (const x of [2, W - 3]) { m.box(x === 2 ? 2 : W - 5, 32, 174, 3, 16, 32, 1); m.box(x === 2 ? 2 : W - 5, 32, 189, 3, 16, 1, 0); m.box(x, 24, 164, 1, 3, 48, 8); }   // side windows, a dark band
  m.box(2, 55, 164, W - 4, 1, 48, 8, 3);   // the roof's edge
  m.box(9, 13, 176, 38, 10, 13, 6); m.box(9, 23, 172, 38, 14, 4, 6, 5);   // the bench and its back
  m.box(5, 13, 201, W - 10, 18, 7, 7, 3); m.box(30, 29, 201, 4, 2, 1, 4, 3); m.box(36, 29, 201, 4, 2, 1, 4, 3); m.box(38, 26, 191, 2, 3, 10, 7);   // the dashboard with dials, the column of the wheel
  m.box(5, 15, 211, 10, 6, 1, 4); m.box(W - 15, 15, 211, 10, 6, 1, 4); m.box(18, 15, 211, 20, 8, 1, 7, 3);   // head lights, the grille
  m.box(1, 6, 212, W - 2, 8, 3, 7); m.box(1, 6, 1, W - 2, 6, 3, 7); m.box(3, 12, 1, 7, 5, 1, 5); m.box(W - 10, 12, 1, 7, 5, 1, 5);   // the bumpers, the tail lights
  m.box(8, 56, 194, 10, 3, 6, 9); m.box(W - 18, 56, 194, 10, 3, 6, 9);   // amber beacons
  for (const z of AX) { m.del(0, 4, z - 13, 7, 19, 26); m.del(W - 7, 4, z - 13, 7, 19, 26); }   // the wheel arches
  for (const z of AX) wheelPair(m, z, 12, 11.9, [[0, 0], [50, 55]], 6, 2, 3, z > 100);
  carDoors(m, [[0, 2, 5, 23, 53, 176, 200]]);
  steerWheel(m, 39, 31, 190, 7, 8);
  // the superstructure, folded
  m.part({ t: 'arm', k: 't' }, () => {
    m.box(14, 27, 12, 28, 22, 46, 0); m.box(14, 47, 12, 28, 2, 46, 8, 3);   // the turret
    m.box(15, 28, 2, 26, 20, 10, 8); m.box(15, 44, 2, 26, 2, 10, 0, 3);   // the counterweight
    m.box(42, 27, 36, 12, 24, 22, 0); m.box(53, 36, 38, 1, 12, 18, 1); m.box(43, 36, 57, 10, 12, 1, 1); m.box(42, 50, 36, 12, 1, 22, 8, 3);   // the operator's cabin
    m.box(17, 49, 50, 3, 30, 14, 8); m.box(36, 49, 50, 3, 30, 14, 8);   // the cheeks that hold the foot of the boom
  });
  m.part({ t: 'arm', k: 'r' }, () => { for (let k = 0; k <= 56; k++) { const z = 64 + k, y = 50 + Math.round(k * 16 / 56); if (k < 30) m.box(26, y - 2, z, 4, 4, 1, 8); else m.box(27, y - 1, z, 2, 2, 1, 3); } });   // the luffing ram: a cylinder and its rod
  for (let i = 0; i < 4; i++) m.part({ t: 'arm', k: 'b' + i }, () => {
    const w = [16, 12, 8, 6][i], x0 = 28 - w / 2, y0 = 76 - w / 2, z0 = 34 + 2 * i, L = 166;
    m.box(x0, y0, z0, w, w, L, 10); m.box(x0, y0, z0 + L - 4, w, w, 4, 10, 3);   // the box section, a darker collar at its end
    if (i === 0) for (let z = z0 + 20; z < z0 + L - 20; z += 24) m.box(x0, y0 + w - 1, z, w, 1, 12, 8, 3);   // black stripes on the top
    if (i === 3) m.box(25, 68, 204, 6, 4, 6, 8);   // the head with its sheave
  });
  m.part({ t: 'arm', k: 'c' }, () => { m.box(26, 67, 206, 1, 1, 1, 7); m.box(29, 67, 206, 1, 1, 1, 7); });   // the cable (stretched to its length at run time)
  m.part({ t: 'arm', k: 'h' }, () => { m.box(23, 59, 203, 10, 8, 8, 8); m.box(23, 62, 203, 10, 2, 8, 0); m.box(27, 56, 206, 2, 3, 2, 3); m.box(29, 56, 206, 2, 1, 2, 3); });   // the hook block and its hook
  m.part({ t: 'arm', k: 'oL' }, () => { for (const z of [9, 151]) m.box(1, 13, z, 27, 4, 6, 8, 5); });
  m.part({ t: 'arm', k: 'oR' }, () => { for (const z of [9, 151]) m.box(28, 13, z, 27, 4, 6, 8, 5); });
  m.part({ t: 'arm', k: 'jL' }, () => { for (const z of [10, 152]) m.box(1, 6, z, 4, 6, 4, 8, 3); });
  m.part({ t: 'arm', k: 'jR' }, () => { for (const z of [10, 152]) m.box(51, 6, z, 4, 6, 4, 8, 3); });
});

// a city bus, 2.9 × 3.2 × 11.8 m (a real one is 2.55 × 3 × 12 m; the width follows the person, who is 0.6 m wide): rows of 2 + 1 seats
// behind big windows (the pair on the driver's side, +x), an aisle of 16 where people stand, two doors on the kerb side (x 1): the front
// one by the driver and one in the middle. BUS gives the measures; the places are listed in TOWN_VEH.car_bus (src/game/74_town.js)
export const BUS = { W: 58, H: 64, D: 236, floor: 8, hip: 18, pitch: 16, z0: 10, zr: 196, single: -20, pair: [8, 20], doors: [[100, 122], [204, 224]], axles: [46, 186], wr: 10 };
item('car_bus', { name: 'Автобус', cat: 'cars', emoji: '🚌', size: [BUS.W, BUS.H, BUS.D], slots: [['Кузов', '#f4f1ea', 'metal'], ['Стёкла', '#9fc7dc', 'glass'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#c9ccd2', 'metal'], ['Фары', '#fff2c0', 'glow'], ['Стоп-сигналы', '#ff3a2a', 'glow'], ['Сиденья', '#3a5fa8', 'fabric'], ['Бампер', '#2a2a30', 'metal'], ['Полоса', '#e8604c', 'metal']] }, m => {
  const B = BUS, W = B.W, D = B.D, cx = W / 2, top = B.H - 4, wy = 28, wh = 20;   // wy, wh: the windows
  m.box(1, 5, 1, W - 2, top - 4, D - 2, 0); m.del(2, B.floor, 2, W - 4, top - B.floor - 1, D - 4);
  for (const x of [1, W - 2]) for (const z of [1, D - 2]) m.del(x, 5, z, 1, top - 4, 1);
  m.box(2, top + 1, 2, W - 4, 1, D - 4, 0, 5);
  m.box(cx - 10, top + 2, 30, 20, 2, 60, 0, 5);   // the roof box of the air conditioning
  // the stripe, the windows between the pillars, the doors
  for (const x of [1, W - 2]) {
    m.box(x, wy - 7, 2, 1, 3, D - 4, 8);
    for (let z = 6; z < D - 30; z++) if ((z - 6) % B.pitch < B.pitch - 3) m.box(x, wy, z, 1, wh, 1, 1);
    m.box(x, wy, D - 28, 1, wh + 2, 24, 1);
  }
  for (const [z0, z1] of B.doors) { m.box(1, B.floor + 1, z0, 1, top - B.floor - 6, z1 - z0, 1); m.box(1, B.floor + 1, (z0 + z1) >> 1, 1, top - B.floor - 6, 2, 0, 3); m.box(1, B.floor, z0, 1, 1, z1 - z0, 7); }
  m.box(4, 22, D - 2, W - 8, 30, 1, 1); m.box(6, 30, 1, W - 12, 16, 1, 1); m.box(10, top - 5, D - 2, W - 20, 3, 1, 4, 3);   // the windscreen, the rear window, the route sign
  m.box(1, 5, D - 1, W - 2, 5, 1, 7); m.box(1, 5, 0, W - 2, 5, 1, 7); m.box(3, 12, D - 2, 8, 5, 1, 4); m.box(W - 11, 12, D - 2, 8, 5, 1, 4); m.box(2, 13, 1, 5, 8, 1, 5); m.box(W - 7, 13, 1, 5, 8, 1, 5);
  // seats as wide as a person (12): a single one by the door side, a pair by the driver's side, an aisle between them; no single seats at the
  // doors, none of the pair beside the driver
  const seat = (x, z) => { m.box(x, B.floor + 1, z + 2, 12, B.hip - B.floor - 2, 7, 6); m.box(x, B.hip - 1, z, 12, 12, 2, 6, 5); };
  for (let z = B.z0; z <= B.zr; z += B.pitch) {
    if (!B.doors.some(([z0, z1]) => z + 10 > z0 - 2 && z < z1 + 2)) seat(cx + B.single - 6, z);
    for (const x of B.pair) seat(cx + x - 6, z);
  }
  const dz = D - 24; seat(cx + 14, dz); m.box(cx + 13, 22, D - 10, 14, 2, 3, 7, 3);   // the driver
  m.box(cx + 18, 25, D - 10, 2, 2, 1, 7); steerWheel(m, cx + 20, 27, D - 11, 7, 3);   // the driver's wheel
  for (const z of B.axles) {
    for (const x of [1, W - 2]) m.del(x, 5, z - 12, 1, 15, 24);
    m.box(2, B.floor, z - 13, 7, 12, 26, 7, 2); m.box(W - 9, B.floor, z - 13, 7, 12, 26, 7, 2);
    wheelPair(m, z, B.wr, B.wr - .1, [[0, 0], [W - 6, W - 1]], 6, 2, 3, z > D / 2);
  }
});
// a horse trailer: solid below, open above the walls, so the horses look out
item('trailer_horse', { name: 'Коневозка', cat: 'carts', emoji: '🐴', size: [36, 56, 72], slots: [['Кузов', '#e9ecef', 'metal'], ['Крыша', '#3a5fa8', 'metal'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#c9ccd2', 'metal'], ['Стоп-сигналы', '#ff3a2a', 'glow'], ['Настил', '#8a6a48', 'wood'], ['Рама', '#2a2a30', 'metal']] }, m => {
  m.box(4, 8, 0, 28, 2, 56, 5, 3);
  for (const x of [4, 31]) { m.box(x, 10, 0, 1, 20, 56, 0); m.box(x, 20, 1, 1, 2, 54, 1); for (const z of [0, 1, 27, 28, 54, 55]) m.box(x, 30, z, 1, 22, 1, 0, 5); }
  m.box(4, 10, 55, 28, 42, 1, 0); m.box(10, 34, 55, 16, 10, 1, 1, 6);
  m.box(4, 10, 0, 28, 20, 1, 0, 3); for (let i = 0; i < 20; i++) { m.set(8 + i, 10 + i, 0, 6); m.set(27 - i, 10 + i, 0, 6); }   // the ramp door with a brace
  m.box(3, 52, 0, 30, 2, 57, 1); m.box(5, 54, 2, 26, 1, 53, 1, 5);
  for (const x of [0, 32]) m.box(x, 11, 12, 4, 1, 28, 6);
  m.box(5, 13, 0, 3, 4, 1, 4); m.box(28, 13, 0, 3, 4, 1, 4);
  for (let z = 56; z < 72; z++) { const x = Math.round(6 + 11 * (z - 56) / 15); m.box(x, 8, z, 2, 1, 1, 6); m.box(34 - x, 8, z, 2, 1, 1, 6); }   // the drawbar
  m.box(16, 4, 60, 4, 4, 2, 6); m.box(16, 9, 68, 4, 2, 4, 6, 5);
  for (const z of [20, 32]) wheelPair(m, z, 5, 4.9, [[0, 0], [32, 35]], 4, 2, 3);
});
// a farm tractor: big rear wheels, a roof on posts, an exhaust pipe
// (the tractors with a plough and with a mower of build/items/96_work.mjs draw the same one into a longer box: m may be a shifted view of it)
export const TRACTOR_SLOTS = [['Кузов', '#3e8948', 'metal'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#feae34', 'metal'], ['Крыша', '#f4f1ea', 'metal'], ['Сиденье', '#2a2a30', 'leather'], ['Фары', '#fff2c0', 'glow'], ['Рама', '#2a2a30', 'metal']];
export const tractorDraw = M => {
  const m = M, g = grow(M, 1.375, 1.2, 1.43);   // 2.2 × 2.9 × 4 m
  g.box(8, 8, 4, 16, 8, 48, 0, 3); g.box(6, 14, 4, 20, 2, 24, 0, 3);
  g.box(9, 16, 28, 14, 10, 24, 0); g.box(10, 26, 29, 12, 1, 22, 0, 5); g.box(11, 17, 51, 10, 7, 1, 6, 2); g.box(9, 22, 51, 2, 2, 1, 5); g.box(21, 22, 51, 2, 2, 1, 5);
  g.box(20, 27, 44, 2, 10, 2, 6); g.box(20, 37, 44, 2, 1, 3, 6, 2);
  for (const x of [0, 25]) { g.box(x, 22, 3, 7, 2, 22, 0); g.box(x, 18, 24, 7, 5, 2, 0); }   // mudguards over the rear wheels
  g.box(11, 16, 8, 10, 4, 8, 4); g.box(11, 20, 6, 10, 8, 2, 4, 5);
  g.box(15, 26, 20, 2, 2, 8, 6); g.part({ t: 'spin', axis: 'y', p: [16, 0, 19.5], steer: -1.6, grip: { g: [[13.5, 28.5, 19.5], [18.5, 28.5, 19.5]] } }, () => { g.box(13, 28, 18, 6, 1, 3, 6, 2); g.box(15, 28, 17, 2, 1, 5, 6, 2); });   // the wheel on its column, within the driver's reach (tools/grip.test.mjs)
  for (const x of [7, 24]) for (const z of [5, 27]) g.box(x, 16, z, 1, 30, 1, 6);
  g.box(5, 46, 3, 22, 2, 28, 3);
  g.box(14, 9, 0, 4, 2, 4, 6);   // the hitch
  wheelPair(m, g.Z(14), 13, 12.9, [[0, 0], [36, 43]], 8, 1, 2); wheelPair(m, g.Z(46), 7, 6.9, [[3, 3], [36, 40]], 5, 1, 2, 1);
};
item('tractor', { name: 'Трактор', cat: 'cars', emoji: '🚜', size: [44, 58, 80], slots: TRACTOR_SLOTS }, tractorDraw);
// a combine harvester (79_farm.js drives it over the fields at harvest): the header with its turning reel in front (+z), the cab over the
// feeder, the grain tank on top, big drive wheels in front and small steering ones at the back. 6.2 × 3.8 × 8 m
item('combine', { name: 'Комбайн', en: 'Combine harvester', cat: 'carts', emoji: '🌾', size: [124, 76, 160], slots: [['Кузов', '#c8402e', 'metal'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#feae34', 'metal'], ['Крыша', '#f4f1ea', 'metal'], ['Стекло', '#9fc6d8', 'glass'], ['Лопасти', '#e8c040', 'metal'], ['Рама', '#2a2a30', 'metal'], ['Фары', '#fff2c0', 'glow']] }, m => {
  m.box(32, 16, 18, 60, 40, 92, 0); m.box(34, 56, 28, 56, 12, 54, 0); m.box(36, 68, 30, 52, 2, 50, 3);   // the body, the grain tank and its lid
  m.box(46, 16, 96, 32, 26, 26, 0); m.box(44, 42, 98, 36, 26, 24, 4); m.del(45, 43, 99, 34, 25, 22); m.box(42, 68, 96, 40, 4, 30, 3);   // the cab over the feeder: panes round a hollow
  m.box(44, 42, 98, 36, 1, 24, 0); m.box(44, 43, 98, 36, 13, 1, 0); for (const x of [44, 79]) m.box(x, 43, 98, 1, 13, 12, 0);   // its floor, and its walls where the body stands behind them (a pane opens into air on both sides: tools/windows.test.mjs)
  m.box(49, 42, 99, 26, 18, 1, 6); m.box(60, 42, 99, 2, 26, 1, 6);   // the seat back and the post of the cab
  m.box(65, 42, 115, 2, 10, 2, 6); steerWheel(m, 66, 53, 114, 6, 2);   // the column and the wheel, within the reach of the driver (tools/grip.test.mjs): right of the middle, the second seat is on the left
  // the header on its feeder is lifted about the front axle (inst.hd, Drive.lift in 78_drive.js): it floats over the humps of the
  // field, the reel goes up with it
  const HD = { k: 'hd', axis: 'x', p: [62, 28, 96], ang: -1 };   // (about the front axle, as the feeder of a real one)
  m.part({ t: 'open', ...HD }, () => {
    m.box(50, 12, 110, 24, 16, 22, 0);   // the feeder house
    m.box(0, 4, 128, 124, 18, 3, 0); m.box(0, 4, 131, 124, 3, 27, 0); m.box(0, 4, 128, 3, 16, 32, 0); m.box(121, 4, 128, 3, 16, 32, 0);   // the header
    m.box(3, 4, 157, 118, 1, 3, 6); for (let x = 4; x < 120; x += 4) m.box(x, 4, 159, 2, 1, 1, 6);   // the cutter bar and its teeth
  });
  m.part({ t: 'spin', axis: 'x', p: [62, 24, 146], speed: -3, on: HD }, () => {   // the reel
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, y = Math.round(24 + Math.sin(a) * 11), z = Math.round(146 + Math.cos(a) * 11); m.box(5, y, z, 114, 2, 2, 5); }
    for (const x of [5, 60, 117]) m.box(x, 13, 145, 2, 23, 2, 6); for (const x of [5, 60, 117]) m.box(x, 23, 135, 2, 2, 23, 6);
  });
  m.box(26, 58, 36, 4, 4, 70, 6); m.box(26, 52, 36, 4, 6, 4, 6);   // the unloading auger, folded along the side
  m.box(84, 56, 24, 3, 14, 3, 6); m.box(38, 12, 12, 48, 10, 6, 6);   // the exhaust, the straw chopper at the back
  m.box(50, 66, 126, 5, 2, 1, 7); m.box(69, 66, 126, 5, 2, 1, 7); m.box(36, 50, 17, 4, 3, 1, 7); m.box(84, 50, 17, 4, 3, 1, 7);
  wheelPair(m, 96, 28, 27.9, [[20, 20], [94, 103]], 10, 1, 2); wheelPair(m, 30, 17, 16.9, [[24, 24], [92, 99]], 8, 1, 2);
});
// a hay cart: pulled by a tractor, a pickup or a horse; the back half of the deck is free to ride on
item('cart_hay', { name: 'Телега с сеном', cat: 'carts', emoji: '🌾', size: [32, 30, 72], grip: [{ g: [[20.5, 29.5, 51], [23.5, 29.5, 51]] }], slots: [['Дерево', '#a9743f', 'wood'], ['Колёса', '#3a2a1e', 'wood'], ['Диски', '#8a5a36', 'wood'], ['Сено', '#e2b84a', 'fabric'], ['Рама', '#2a2a30', 'metal']] }, m => {
  m.box(3, 9, 0, 26, 2, 56, 0); m.box(5, 7, 4, 2, 2, 48, 0, 2); m.box(25, 7, 4, 2, 2, 48, 0, 2);
  for (const z of [0, 55]) { for (const x of [3, 28]) m.box(x, 11, z, 1, 14, 1, 0, 3); for (const y of [15, 20, 24]) m.box(3, y, z, 26, 1, 1, 0, 3); }
  m.fn(5, 11, 30, 22, 8, 23, (i, j, k) => [3, 3 + ((i * 7 + j * 3 + k * 5) % 3)]); m.fn(7, 19, 33, 18, 6, 17, (i, j, k) => [3, 3 + ((i * 5 + j * 7 + k * 3) % 3)]);
  for (const x of [15, 16]) m.box(x, 8, 56, 1, 1, 16, 4);
  for (const z of [12, 44]) wheelPair(m, z, 6, 5.9, [[0, 0], [29, 31]], 3, 1, 2);
});

// ---------- neighbours ----------
// Chibi townsfolk: big head, small body. Legs and arms swing while walking (walk: 1), in opposite phases.
// size [w, h, d]; s — scale of the body parts (1 for adults, smaller for kids); hair(m) draws the hairstyle; extra(m) — clothes details
// a traffic light on a post: the lamps look towards +z (the engine swaps the lamp colours, see Town.lights)
item('traffic_light', { name: 'Светофор', cat: 'sfurn', emoji: '🚦', size: [8, 78, 7], slots: [['Красный', '#ff3b30', 'glow'], ['Жёлтый', '#4a3c10', 'glow'], ['Зелёный', '#12401c', 'glow'], ['Корпус', '#2a2a30', 'metal']] }, m => {
  m.box(2, 0, 2, 4, 2, 4, 3, 3); m.box(3, 2, 3, 2, 54, 2, 3); m.box(1, 56, 1, 6, 21, 4, 3); m.box(0, 77, 0, 8, 1, 6, 3, 3);
  for (const [i, y] of [[0, 70], [1, 64], [2, 58]]) { m.box(2, y, 5, 4, 4, 1, i); m.box(1, y + 4, 5, 6, 1, 2, 3, 3); }
});

// pplDraw is shared with the player's own character (PPL below, src/game/79_me.js): o.hz / o.bz move the head and the body
// away from the back of the box (room for a ponytail or a backpack), o.shorts and o.tee bare the shins and the forearms.
export const pplDraw = (m, size, o) => {
  const W = size[0], cx = W / 2, leg = o.leg, body = o.body, head = o.head, hw = o.hw, hd = o.hd, bz = o.bz != null ? o.bz : Math.floor((size[2] - 5) / 2), hz = o.hz || 0, period = .55;
  // legs (pants + shoes), each of two parts that bend at the knee (src/game/63_legs.js): the thigh swings about the hip (kn: where its
  // knee is), the shin with the shoe about the knee (hy: where its hip is, so it follows the thigh). Halves: the knee at the middle
  const kn = Math.max(2, Math.round(leg / 2));
  for (const [x, ph] of [[cx - 3, 0], [cx + 1, Math.PI]]) {
    const one = (y0, y1) => {   // the boxes of the leg, cut to the rows y0 … y1 − 1
      const B = [[x, 2, bz + 1, 2, leg - 2, 3, 3], [x, 0, bz + 1, 2, 2, 4, 4]]; if (o.skirt) B.push([x, 2, bz + 1, 2, 2, 3, 0]); if (o.shorts) B.push([x, 2, bz + 1, 2, Math.max(1, leg - 5), 3, 0]);
      for (const [bx, by, bzz, w, h, d, sl] of B) { const a = Math.max(by, y0), b = Math.min(by + h, y1); if (b > a) m.box(bx, a, bzz, w, b - a, d, sl); }
    };
    m.part({ t: 'swing', axis: 'x', p: [x + 1, leg, bz + 2.5], amp: .55, period, walk: 1, ph, kn }, () => one(kn, leg));
    m.part({ t: 'swing', axis: 'x', p: [x + 1, kn, bz + 2.5], amp: .55, period, walk: 1, ph, hy: leg }, () => one(0, kn));
  }
  // body (top), skirt or belt
  m.box(cx - 4, leg, bz, 8, body, 5, 2); m.box(cx - 2, leg + body - 1, bz + 4, 4, 1, 1, 0);
  if (o.skirt) { m.box(cx - 5, leg - 3, bz - 1, 10, 4, 7, 3); m.box(cx - 4, leg + 1, bz, 8, 1, 5, 3); }
  else m.box(cx - 4, leg, bz, 8, 1, 5, 3, 2);
  // arms (sleeves + hands)
  for (const [x, ph] of [[cx - 6, Math.PI], [cx + 4, 0]]) m.part({ t: 'swing', axis: 'x', p: [x + 1, leg + body - 1, bz + 2.5], amp: .5, period, walk: 1, ph }, () => {
    m.box(x, leg + 2, bz + 1, 2, body - 2, 3, 2); m.box(x, leg, bz + 1, 2, 2, 3, 0);
    if (o.tee) m.box(x, leg + 2, bz + 1, 2, body - 5, 3, 0);
  });
  // head: skin, eyes, rosy cheeks and a smile on the front face
  const y0 = leg + body, x0 = Math.round(cx - hw / 2), zf = hz + hd - 1;
  // the player's own body seen through its eyes has no head (src/game/79_fp.js); what is worn on the body stays
  if (o.fp) { if (o.extra) o.extra(m, { x0, y0, hw, head, hd, hz, zf, cx, ey: y0 + Math.round(head * .42), leg, body, bz }); return; }
  m.box(x0, y0, hz, hw, head, hd, 0);
  m.del(x0, y0, hz, 1, 1, hd); m.del(x0 + hw - 1, y0, hz, 1, 1, hd);
  const ey = y0 + Math.round(head * .42);
  for (const ex of [Math.round(cx - hw * .27) - 1, Math.round(cx + hw * .27)]) { m.box(ex, ey, zf, 1, 2, 1, 5); m.set(ex, ey + 1, zf, 5, 7); }
  m.set(x0 + 1, ey - 1, zf, 0, 2); m.set(x0 + hw - 2, ey - 1, zf, 0, 2);
  m.box(Math.round(cx) - 1, ey - 2, zf, 2, 1, 1, 5, 2);
  o.hair(m, { x0, y0, hw, head, hd, hz, zf, cx, ey });
  if (o.extra) o.extra(m, { x0, y0, hw, head, hd, hz, zf, cx, ey, leg, body, bz });
};
const ppl = (id, name, size, slots, o) => item(id, { name, cat: 'town', emoji: '🧑', size, slots }, m => pplDraw(m, size, o));
const SKIN = ['Кожа', '#f2c9a0', 'plain'], HAIR = ['Волосы', '#5a3a22', 'fabric'], TOP = ['Кофта', '#e8604c', 'fabric'], LEGS = ['Брюки', '#3a5fa8', 'fabric'], SHOES = ['Обувь', '#3a2a22', 'leather'], EYES = ['Глаза', '#1b1b1f', 'plain'];
// short hair
ppl('npc_short', 'Сосед', [14, 39, 10], [SKIN, HAIR, TOP, LEGS, SHOES, EYES], {
  leg: 14, body: 11, head: 10, hw: 10, hd: 9,
  hair: (m, h) => { m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 1); m.box(h.x0, h.y0 + 4, h.hz, h.hw, h.head - 6, 2, 1); for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 + 6, h.hz, 1, h.head - 8, h.hd - 3, 1); m.box(h.x0 + 1, h.y0 + h.head - 3, h.zf, h.hw - 5, 1, 1, 1); },
});
// long hair and a skirt
ppl('npc_long', 'Соседка', [14, 39, 10], [SKIN, HAIR, ['Платье', '#f77bba', 'fabric'], ['Юбка', '#68386c', 'fabric'], SHOES, EYES], {
  leg: 14, body: 11, head: 10, hw: 10, hd: 9, skirt: 1,
  hair: (m, h) => {
    m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 1); m.box(h.x0, h.y0 - 3, h.hz, h.hw, h.head + 1, 3, 1);
    for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 - 2, h.hz, 1, h.head - 2, h.hd - 2, 1);
    m.box(h.x0 + 1, h.y0 + h.head - 3, h.zf, h.hw - 2, 1, 1, 1); m.set(h.x0 + h.hw - 3, h.y0 + h.head - 1, h.zf - 1, 2, 6); m.set(h.x0 + h.hw - 2, h.y0 + h.head - 1, h.zf - 1, 2, 6);   // a bow
  },
});
// a kid in a cap
ppl('npc_kid', 'Ребёнок', [12, 28, 11], [SKIN, HAIR, ['Футболка', '#feae34', 'fabric'], ['Шорты', '#3e8948', 'fabric'], ['Кеды', '#f4f4f0', 'fabric'], EYES, ['Кепка', '#d8443c', 'fabric']], {
  leg: 6, body: 8, head: 11, hw: 10, hd: 9,
  hair: (m, h) => { m.box(h.x0, h.y0 + 5, h.hz, h.hw, h.head - 7, 2, 1); for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 + 6, h.hz, 1, 3, h.hd - 4, 1); m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 6); },
  extra: (m, h) => m.box(h.x0 + 1, h.y0 + h.head - 2, h.hz + h.hd, h.hw - 2, 1, 2, 6, 3),   // the peak of the cap
});
// a grandpa with a hat and a white beard
ppl('npc_old', 'Дедушка', [14, 40, 11], [SKIN, ['Седина', '#e6e2d6', 'fabric'], ['Пиджак', '#6e5a48', 'fabric'], ['Брюки', '#4a4e58', 'fabric'], SHOES, EYES, ['Шляпа', '#3a3a40', 'fabric']], {
  leg: 14, body: 11, head: 10, hw: 10, hd: 9,
  hair: (m, h) => {
    m.box(h.x0, h.y0 + 4, h.hz, h.hw, 4, 2, 1); for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 + 4, h.hz, 1, 4, h.hd - 3, 1);
    m.box(h.x0 + 2, h.y0, h.zf, h.hw - 4, 3, 1, 1); m.box(h.cx - 1, h.y0 + 3, h.zf, 2, 1, 1, 1);   // beard and moustache
    m.box(h.x0 - 1, h.y0 + h.head - 2, h.hz, h.hw + 2, 1, h.hd + 1, 6); m.box(h.x0 + 1, h.y0 + h.head - 1, h.hz + 1, h.hw - 2, 3, h.hd - 2, 6); m.box(h.x0 + 1, h.y0 + h.head - 1, h.hz + 1, h.hw - 2, 1, h.hd - 2, 6, 2);
  },
});
// a girl with pigtails, bows and a dress
ppl('npc_girl', 'Девочка', [16, 28, 11], [SKIN, HAIR, ['Платье', '#f77bba', 'fabric'], ['Юбка', '#e8604c', 'fabric'], ['Туфли', '#f4f4f0', 'fabric'], EYES, ['Бантики', '#feae34', 'fabric']], {
  leg: 6, body: 8, head: 11, hw: 10, hd: 9, skirt: 1,
  hair: (m, h) => {
    m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 1); m.box(h.x0, h.y0 + 3, h.hz, h.hw, h.head - 5, 2, 1); m.box(h.x0 + 1, h.y0 + h.head - 3, h.zf, h.hw - 2, 1, 1, 1);
    for (const x of [h.x0 - 2, h.x0 + h.hw]) { m.box(x, h.y0 + 2, h.hz + 3, 2, 5, 2, 1); m.box(x, h.y0 + 7, h.hz + 3, 2, 2, 2, 6); }
  },
});
// a teenager with a side fringe and headphones
ppl('npc_teen', 'Подросток', [14, 34, 10], [SKIN, HAIR, ['Худи', '#3a5fa8', 'fabric'], ['Джинсы', '#2a2a30', 'fabric'], ['Кеды', '#f4f4f0', 'fabric'], EYES, ['Наушники', '#e43b44', 'plain']], {
  leg: 11, body: 10, head: 10, hw: 10, hd: 9,
  hair: (m, h) => {
    m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 1); m.box(h.x0, h.y0 + 4, h.hz, h.hw, h.head - 6, 2, 1); m.box(h.x0, h.y0 + h.head - 4, h.zf, h.hw - 4, 2, 1, 1); m.box(h.x0, h.y0 + 5, h.hz, 1, h.head - 7, h.hd - 2, 1);
    for (const x of [h.x0 - 1, h.x0 + h.hw]) m.box(x, h.y0 + 3, h.hz + 4, 1, 5, 3, 6); m.box(h.x0, h.y0 + h.head, h.hz + 4, h.hw, 1, 2, 6);
  },
});
// a grandma: a grey bun, glasses and a shawl
ppl('npc_gran', 'Бабушка', [14, 40, 11], [SKIN, ['Седина', '#e6e2d6', 'fabric'], ['Кофта', '#8a5a7a', 'fabric'], ['Юбка', '#4a4e58', 'fabric'], SHOES, EYES, ['Шаль и очки', '#c9785a', 'fabric']], {
  leg: 14, body: 11, head: 10, hw: 10, hd: 9, skirt: 1,
  hair: (m, h) => {
    m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 1); m.box(h.x0, h.y0 + 3, h.hz, h.hw, h.head - 5, 2, 1); for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 + 5, h.hz, 1, h.head - 7, h.hd - 3, 1);
    m.box(h.cx - 2, h.y0 + h.head, h.hz + 1, 4, 3, 4, 1); m.box(h.x0 + 1, h.y0 + 7, h.zf, h.hw - 2, 1, 1, 6, 2);
  },
  extra: (m, h) => m.box(h.cx - 5, h.leg + h.body - 3, h.bz - 1, 10, 2, 7, 6),
});
// a man with a beard and a baseball cap
ppl('npc_beard', 'Сосед в кепке', [14, 39, 12], [SKIN, HAIR, ['Рубашка', '#3e8948', 'fabric'], LEGS, SHOES, EYES, ['Кепка', '#3a5fa8', 'fabric']], {
  leg: 14, body: 11, head: 10, hw: 10, hd: 9,
  hair: (m, h) => {
    m.box(h.x0, h.y0 + 4, h.hz, h.hw, h.head - 6, 2, 1); for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 + 1, h.hz + 2, 1, h.head - 3, h.hd - 3, 1);
    m.box(h.x0 + 1, h.y0, h.zf, h.hw - 2, 3, 1, 1); m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 6);
  },
  extra: (m, h) => m.box(h.x0 + 1, h.y0 + h.head - 2, h.hz + h.hd, h.hw - 2, 1, 2, 6, 3),
});
// a woman with a bob haircut, trousers and a beret
ppl('npc_beret', 'Соседка в берете', [14, 40, 10], [SKIN, HAIR, ['Пальто', '#c9785a', 'fabric'], ['Брюки', '#2a2a30', 'fabric'], SHOES, EYES, ['Берет', '#b8443c', 'fabric']], {
  leg: 14, body: 11, head: 10, hw: 10, hd: 9,
  hair: (m, h) => {
    m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 1); m.box(h.x0, h.y0 + 1, h.hz, h.hw, h.head - 3, 3, 1); for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 + 1, h.hz, 1, h.head - 3, h.hd - 2, 1);
    m.box(h.x0 + 1, h.y0 + h.head - 3, h.zf, h.hw - 2, 1, 1, 1); m.box(h.x0 + 1, h.y0 + h.head, h.hz + 1, h.hw - 2, 1, h.hd - 2, 6); m.set(h.cx, h.y0 + h.head + 1, h.hz + 5, 6);
  },
});

// ---------- the player's own character: parts to combine (the character editor, src/game/79_me.js) ----------
// A look is a few small numbers: build, hair, face, glasses, hat, top, bottom, extra + nine colours.
// Slots: 0 skin, 1 hair, 2 top, 3 bottom, 4 shoes, 5 eyes, 6 hat, 7 glasses, 8 extra (the slot names are never shown).
// Every part draws into the same box: the head stands 2 voxels from the sides, 1 from the back and 2 from the front.
const top2 = (m, h) => m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 1);                 // the crown of the head
const sides = (m, h, y, n, d) => { for (const x of [h.x0, h.x0 + h.hw - 1]) m.box(x, h.y0 + y, h.hz, 1, n, d, 1); };
const fringe = (m, h, n) => m.box(h.x0 + 1, h.y0 + h.head - 3, h.zf, n, 1, 1, 1);
export const PPL = {
  slots: [SKIN, HAIR, TOP, LEGS, SHOES, EYES, ['Шляпа', '#d8443c', 'fabric'], ['Кепка', '#1b1b1f', 'plain'], ['Берет', '#feae34', 'fabric']],
  build: [{ leg: 6, body: 8, head: 11, hw: 10, hd: 9 }, { leg: 11, body: 10, head: 10, hw: 10, hd: 9 }, { leg: 14, body: 11, head: 10, hw: 10, hd: 9 }, { leg: 16, body: 12, head: 10, hw: 10, hd: 9 }],
  hair: [
    () => {},                                                                                             // bald
    (m, h) => { top2(m, h); m.box(h.x0, h.y0 + 4, h.hz, h.hw, h.head - 6, 2, 1); sides(m, h, 6, h.head - 8, h.hd - 3); fringe(m, h, h.hw - 5); },   // short
    (m, h) => { top2(m, h); m.box(h.x0, h.y0 - 3, h.hz, h.hw, h.head + 1, 3, 1); sides(m, h, -2, h.head - 2, h.hd - 2); fringe(m, h, h.hw - 2); },  // long
    (m, h) => { top2(m, h); m.box(h.x0, h.y0 + 1, h.hz, h.hw, h.head - 3, 3, 1); sides(m, h, 1, h.head - 3, h.hd - 2); fringe(m, h, h.hw - 2); },   // bob
    (m, h) => { top2(m, h); m.box(h.x0, h.y0 + 3, h.hz, h.hw, h.head - 5, 2, 1); fringe(m, h, h.hw - 2); for (const x of [h.x0 - 2, h.x0 + h.hw]) m.box(x, h.y0 + 2, h.hz + 3, 2, 7, 2, 1); },   // pigtails
    (m, h) => { top2(m, h); m.box(h.x0, h.y0 + 4, h.hz, h.hw, h.head - 6, 2, 1); m.box(h.x0, h.y0 + h.head - 4, h.zf, h.hw - 4, 2, 1, 1); m.box(h.x0, h.y0 + 5, h.hz, 1, h.head - 7, h.hd - 2, 1); },   // side fringe
    (m, h) => { top2(m, h); m.box(h.x0, h.y0 + 3, h.hz, h.hw, h.head - 5, 2, 1); sides(m, h, 5, h.head - 7, h.hd - 3); m.box(h.cx - 2, h.y0 + h.head, h.hz + 1, 4, 3, 4, 1); },   // a bun
    (m, h) => { m.box(h.x0, h.y0 + 4, h.hz, h.hw, 4, 2, 1); sides(m, h, 4, 4, h.hd - 3); },                // a ring around a bald top
    (m, h) => { top2(m, h); m.box(h.x0, h.y0 + 4, h.hz, h.hw, h.head - 6, 2, 1); sides(m, h, 6, h.head - 8, h.hd - 3); fringe(m, h, h.hw - 2); m.box(h.cx - 1, h.y0 + 1, h.hz - 1, 2, h.head - 4, 1, 1); m.box(h.cx - 1, h.y0 + h.head - 4, h.hz - 1, 2, 2, 1, 1, 2); },   // a ponytail
    (m, h) => { m.box(h.x0 - 1, h.y0 + h.head - 3, h.hz - 1, h.hw + 2, 4, h.hd + 1, 1); m.box(h.x0 - 1, h.y0 + 3, h.hz - 1, h.hw + 2, h.head - 6, 4, 1); for (const x of [h.x0 - 1, h.x0 + h.hw - 1]) m.box(x, h.y0 + 4, h.hz + 3, 2, h.head - 7, h.hd - 6, 1); m.box(h.x0, h.y0 + h.head - 3, h.zf, h.hw, 1, 1, 1); },   // curls
    (m, h) => { m.box(h.x0, h.y0 + 4, h.hz, h.hw, h.head - 6, 1, 1, 2); sides(m, h, 6, h.head - 8, h.hd - 4); m.box(h.cx - 1, h.y0 + h.head - 1, h.hz, 2, 3, h.hd, 1); m.box(h.cx - 1, h.y0 + 5, h.hz, 2, h.head - 6, 1, 1); },   // a mohawk
  ],
  face: [
    () => {},
    (m, h) => m.box(h.cx - 2, h.y0 + 3, h.zf, 4, 1, 1, 1),                                                   // a moustache
    (m, h) => m.box(h.x0 + 1, h.y0, h.zf, h.hw - 2, 3, 1, 1),                                                // a beard
    (m, h) => { m.box(h.x0 + 2, h.y0, h.zf, h.hw - 4, 3, 1, 1); m.box(h.cx - 1, h.y0 + 3, h.zf, 2, 1, 1, 1); },   // a beard and a moustache
    (m, h) => m.box(h.cx - 1, h.y0, h.zf, 2, 2, 1, 1),                                                       // a goatee
  ],
  glass: [
    () => {},
    (m, h) => { for (const ex of [Math.round(h.cx - h.hw * .27) - 1, Math.round(h.cx + h.hw * .27)]) { m.box(ex - 1, h.ey - 1, h.zf, 3, 4, 1, 7, 2); m.box(ex, h.ey, h.zf, 1, 2, 1, 5); m.set(ex, h.ey + 1, h.zf, 5, 7); } m.box(Math.round(h.cx - h.hw * .27) + 1, h.ey + 1, h.zf, Math.round(h.cx + h.hw * .27) - Math.round(h.cx - h.hw * .27) - 2, 1, 1, 7, 2); },   // glasses: a frame around each eye and a bridge
    (m, h) => { m.box(h.x0 + 1, h.ey, h.zf, h.hw - 2, 2, 1, 7, 2); m.box(h.cx - 1, h.ey, h.zf, 2, 1, 1, 0); },   // sunglasses
  ],
  hat: [
    () => {},
    (m, h) => { m.box(h.x0, h.y0 + h.head - 2, h.hz, h.hw, 2, h.hd, 6); m.box(h.x0 + 1, h.y0 + h.head - 2, h.hz + h.hd, h.hw - 2, 1, 2, 6, 3); },   // a cap
    (m, h) => { m.box(h.x0 - 1, h.y0 + h.head - 2, h.hz - 1, h.hw + 2, 1, h.hd + 2, 6); m.box(h.x0 + 1, h.y0 + h.head - 1, h.hz + 1, h.hw - 2, 3, h.hd - 2, 6); m.box(h.x0 + 1, h.y0 + h.head - 1, h.hz + 1, h.hw - 2, 1, h.hd - 2, 6, 2); },   // a hat with a brim
    (m, h) => { m.box(h.x0 + 1, h.y0 + h.head, h.hz + 1, h.hw - 2, 1, h.hd - 2, 6); m.set(Math.floor(h.cx), h.y0 + h.head + 1, h.hz + 5, 6); },   // a beret
    (m, h) => { for (const x of [h.x0 - 1, h.x0 + h.hw]) m.box(x, h.y0 + 3, h.hz + 4, 1, 5, 3, 6); m.box(h.x0, h.y0 + h.head, h.hz + 4, h.hw, 1, 2, 6); },   // headphones
    (m, h) => { for (const x of [h.x0 - 2, h.x0 + h.hw]) m.box(x, h.y0 + 7, h.hz + 3, 2, 2, 2, 6); m.box(h.x0 + h.hw - 4, h.y0 + h.head, h.zf - 2, 3, 1, 2, 6); m.set(h.x0 + h.hw - 3, h.y0 + h.head + 1, h.zf - 2, 6, 3); },   // bows
    (m, h) => { m.box(h.x0, h.y0 + h.head - 3, h.hz, h.hw, 3, h.hd, 6); m.box(h.x0, h.y0 + h.head - 3, h.hz, h.hw, 1, h.hd, 6, 2); m.box(h.x0 + 1, h.y0 + h.head, h.hz + 1, h.hw - 2, 1, h.hd - 2, 6); m.box(Math.floor(h.cx) - 1, h.y0 + h.head + 1, h.hz + 4, 2, 2, 2, 6, 6); },   // a knitted hat with a pom-pom
    (m, h) => { m.shell(h.x0, h.y0 + h.head, h.hz, h.hw, 1, h.hd, 6); m.fn(h.x0, h.y0 + h.head, h.hz, h.hw, 3, h.hd, (i, j, k) => (i === 0 || i === h.hw - 1 || k === 0 || k === h.hd - 1) && (j === 0 || (i + k) % 3 === 0 && j < 3) ? [6, 5] : null); },   // a crown
    (m, h) => { m.box(h.x0 - 1, h.y0 + h.head - 4, h.hz - 1, h.hw + 2, 1, h.hd + 3, 6); m.box(h.x0, h.y0 + h.head - 3, h.hz, h.hw, 3, h.hd, 6); m.box(h.x0 + 1, h.y0 + h.head, h.hz + 1, h.hw - 2, 1, h.hd - 2, 6); m.box(Math.floor(h.cx) - 1, h.y0 + h.head + 1, h.hz + 1, 2, 1, h.hd - 2, 6, 2); },   // a hard hat with a peak (the builders, src/game/79_fix.js)
  ],
  extra: [
    () => {},
    (m, h) => m.box(h.cx - 5, h.leg + h.body - 3, h.bz - 1, 10, 2, 7, 8),                                    // a scarf
    (m, h) => { m.box(h.cx - 3, h.leg + 2, h.bz - 2, 6, h.body - 3, 2, 8); m.box(h.cx - 2, h.leg + 3, h.bz - 3, 4, 3, 1, 8, 2); for (const x of [h.cx - 3, h.cx + 2]) m.box(x, h.leg + h.body - 3, h.bz, 1, 3, 5, 8, 2); },   // a backpack
    (m, h) => { m.box(h.cx - 1, h.leg + 3, h.bz + 4, 2, h.body - 5, 1, 8); m.box(h.cx - 1, h.leg + h.body - 2, h.bz + 4, 2, 1, 1, 8, 2); },   // a tie
    (m, h) => m.box(h.cx - 4, 3, h.bz - 1, 8, h.leg + h.body - 4, 1, 8),                                     // a cape
  ],
  top: 2, bottom: 3,   // long sleeves / T-shirt; trousers / shorts / skirt
  // the model of a look: its box and what pplDraw is told
  make(q) {
    const b = this.build[q.b] || this.build[2], size = [b.hw + 4 + (b.hw & 1), b.leg + b.body + b.head + 3, b.hd + 3];
    return { size, hip: b.leg, o: Object.assign({}, b, { hz: 1, bz: 1 + Math.floor((b.hd - 5) / 2), fp: q.fp ? 1 : 0, skirt: q.o === 2 ? 1 : 0, shorts: q.o === 1 ? 1 : 0, tee: q.s === 1 ? 1 : 0,
      hair: (m, h) => { (this.hair[q.h] || this.hair[0])(m, h); (this.face[q.f] || this.face[0])(m, h); (this.glass[q.g] || this.glass[0])(m, h); (this.hat[q.t] || this.hat[0])(m, h); },
      extra: (m, h) => (this.extra[q.x] || this.extra[0])(m, h) }) };
  },
};

// ---------- surfers ----------
// A chibi surfer on a board (the board looks along +z, the way it rides). Fauna moves them on the sea with waves (see Fauna.surf):
// 'surfer' stands sideways on the board and rides, 'surfer_lie' lies on it and paddles with the arms (the same size, so the engine swaps the two poses).
const SURF = [SKIN, ['Волосы', '#e8c46a', 'fabric'], ['Гидрокостюм', '#2a3a5a', 'fabric'], ['Доска', '#f4f0e2', 'plain'], ['Полоса', '#e8604c', 'plain'], EYES];
const board = m => { m.box(4, 0, 0, 6, 2, 44, 3); m.box(3, 0, 1, 8, 2, 41, 3); m.box(2, 0, 3, 10, 2, 36, 3); m.box(6, 1, 2, 2, 1, 40, 4); m.box(3, 1, 8, 8, 1, 2, 4); };
const surfHead = (m, y0, z0) => {
  const zf = z0 + 9; m.box(1, y0, z0, 12, 12, 10, 0); m.del(1, y0, z0, 1, 1, 10); m.del(12, y0, z0, 1, 1, 10);
  for (const x of [4, 9]) { m.box(x, y0 + 5, zf, 1, 2, 1, 5); m.set(x, y0 + 6, zf, 5, 7); }
  m.set(2, y0 + 4, zf, 0, 2); m.set(11, y0 + 4, zf, 0, 2); m.box(6, y0 + 3, zf, 2, 1, 1, 5, 2);
  m.box(1, y0 + 10, z0, 12, 2, 10, 1); m.box(1, y0 + 3, z0, 12, 7, 2, 1); for (const x of [1, 12]) m.box(x, y0 + 6, z0, 1, 4, 6, 1); m.box(2, y0 + 9, zf, 7, 1, 1, 1);
};
item('surfer', { name: 'Серфер', cat: 'town', emoji: '🏄', size: [14, 34, 44], animal: { move: 'swim', speed: 5, wild: 1, biome: ['sea'], kind: 'people', surf: 1 }, slots: SURF }, m => {
  board(m);
  m.box(5, 2, 14, 4, 1, 4, 0); m.box(5, 2, 27, 4, 1, 4, 0);                                   // bare feet apart
  m.box(5, 3, 15, 4, 3, 3, 2); m.box(5, 3, 26, 4, 3, 3, 2); m.box(5, 6, 16, 4, 3, 4, 2); m.box(5, 6, 24, 4, 3, 4, 2);   // bent knees
  m.box(5, 8, 17, 4, 2, 10, 2, 3);                                                             // hips
  m.box(4, 10, 18, 6, 8, 8, 2); m.box(4, 13, 18, 6, 1, 8, 4);                                  // body sideways, a stripe across the chest
  surfHead(m, 18, 17);
  // arms out for balance: they sway a little all the time
  m.part({ t: 'swing', axis: 'x', p: [7, 16, 18], amp: .22, period: 1.7 }, () => { m.box(6, 15, 11, 2, 2, 7, 2); m.box(6, 15, 9, 2, 2, 2, 0); });
  m.part({ t: 'swing', axis: 'x', p: [7, 16, 26], amp: .22, period: 1.7, ph: 1 }, () => { m.box(6, 15, 26, 2, 2, 7, 2); m.box(6, 15, 33, 2, 2, 2, 0); });
});
item('surfer_lie', { name: 'Серфер гребёт', cat: 'town', emoji: '🏄', size: [14, 34, 44], slots: SURF }, m => {
  board(m);
  for (const x of [4, 8]) { m.box(x, 2, 6, 2, 3, 13, 2); m.box(x, 2, 3, 2, 2, 3, 0); }         // legs along the board
  m.box(4, 2, 19, 6, 4, 9, 2); m.box(4, 5, 21, 6, 1, 2, 4);                                    // body
  surfHead(m, 4, 27);
  // the arms paddle in turn (walk: only while moving)
  for (const [x, ph] of [[2, 0], [10, Math.PI]]) m.part({ t: 'swing', axis: 'x', p: [x + 1, 4, 25], amp: .8, period: 1.1, walk: 1, ph }, () => { m.box(x, 1, 24, 2, 4, 2, 2); m.box(x, 0, 24, 2, 1, 3, 0); });
});

// ---------- the ferry ----------
// A flat cable ferry (see 77_ferry.js): a deck 20 voxels above the keel (exactly the level of the quays), bulwarks along the sides, both ends open,
// a canopy with the wheel at the starboard side where the ferryman stands, a bench along the port side. It looks along +z and never turns around.
item('ferry', { name: 'Паром', cat: 'town', emoji: '⛴️', size: [88, 60, 192], sit: [[9, 27, 60, 1], [9, 27, 78, 1], [9, 27, 96, 1], [9, 27, 114, 1], [9, 27, 132, 1]], slots: [['Корпус', '#f4f1ea', 'metal'], ['Палуба', '#a9743f', 'wood'], ['Полоса', '#d8443c', 'plain'], ['Навес', '#3a5fa8', 'metal'], ['Фонарь', '#ffe9a8', 'glow'], ['Железо', '#2a2a30', 'metal']] }, m => {
  m.shell(0, 0, 0, 88, 20, 192, 0, 4, 2); m.box(0, 4, 0, 88, 4, 192, 2); m.box(2, 4, 2, 84, 4, 188, 0); m.box(0, 4, 0, 88, 4, 2, 2); m.box(0, 4, 190, 88, 4, 2, 2);   // hull with a red waterline
  m.fn(0, 19, 0, 88, 1, 192, (i, j, k) => [1, i % 8 === 0 ? 2 : 3 + ((i >> 3) + (k >> 5)) % 2]);                                                                // deck planks
  m.box(0, 19, 0, 88, 1, 4, 5); m.box(0, 19, 188, 88, 1, 4, 5);                                                                                                   // iron lips of the ramps
  for (const x of [0, 84]) { m.box(x, 20, 12, 4, 12, 168, 0); m.box(x, 32, 12, 4, 2, 168, 2); for (const z of [12, 176]) m.box(x, 20, z, 4, 16, 4, 5); }         // bulwarks with posts at the ends
  m.box(4, 20, 50, 7, 7, 92, 1, 3); m.box(4, 27, 50, 2, 6, 92, 1, 2);                                                                                             // the bench
  for (const [x, z] of [[62, 78], [80, 78], [62, 110], [80, 110]]) m.box(x, 20, z, 4, 36, 4, 5);                                                                  // the canopy on four posts
  m.box(58, 56, 74, 30, 3, 44, 3); m.box(60, 59, 76, 26, 1, 40, 3, 5); m.box(70, 52, 92, 6, 4, 6, 4);
  m.box(68, 20, 104, 10, 12, 4, 0, 3); m.box(66, 30, 103, 14, 2, 6, 5);                                                                                           // the console
  m.part({ t: 'swing', axis: 'z', p: [73, 36, 102], amp: .5, period: 3.2 }, () => { m.box(69, 35, 101, 9, 2, 1, 1, 2); m.box(72, 32, 101, 2, 9, 1, 1, 2); });     // the wheel
  for (const z of [30, 160]) { m.box(84, 22, z, 1, 8, 8, 2); m.box(84, 24, z + 2, 1, 4, 4, 0); }                                                                  // life rings on the inside
});

// ---------- the rowing boat ----------
// Moored at the jetty behind the garden; the player sits down at the oars and rows (see Boat in 77_ferry.js). The bow looks along +z,
// the oars swing while the boat moves. The hull is 28 voxels wide in the middle of the model, the rest of the width is for the oars.
item('rowboat', { name: 'Лодка', cat: 'town', emoji: '🚣', size: [68, 14, 64], slots: [['Борта', '#8a5a36', 'wood'], ['Полоса', '#f4f1ea', 'plain'], ['Скамьи', '#c9a273', 'wood'], ['Вёсла', '#e2c79a', 'wood']] }, m => {
  const hw = k => k < 3 ? 10 : k < 38 ? 14 : Math.max(2, Math.round(14 - (k - 38) * 12 / 25));
  m.fn(20, 0, 0, 28, 11, 64, (i, j, k) => { const a = Math.abs(i - 13.5), h = hw(k), e = j < 2 ? 2 : 0; if (a > h - e) return null; return j < 2 || a > h - 2.5 || k < 2 || k > 61 ? [j >= 9 ? 1 : 0, j >= 9 ? 4 : 3 + (j >> 2) % 2] : null; });
  for (const z of [18, 38]) m.box(22, 6, z, 24, 2, 5, 2);
  m.box(31, 2, 2, 6, 5, 4, 2, 3);                                                                       // the stern seat
  for (const [x0, sg] of [[48, 1], [2, -1]]) m.part({ t: 'swing', axis: 'y', p: [sg > 0 ? 47 : 21, 10, 30], amp: .55 * sg, period: 1.7, walk: 1, grip: { g: [[sg > 0 ? 41 : 27, 11, 30]] } }, () => {
    m.box(x0 - (sg > 0 ? 8 : 0), 10, 29, 26, 2, 2, 3); m.box(sg > 0 ? 62 : 2, 8, 28, 5, 5, 3, 3, 3);
  });   // the rower's hands on the inner ends, swinging with them (grip)
});

// ---------- the airliner (src/game/77_plane.js) ----------
// A regional jet of real size (E-Jet, A220): 30 m long, 28 m of wing, 10 m to the top of the fin: a big model (59_dsl.js), wider and longer
// than 250 voxels, drawn in chunks and still one model. The fuselage is a rounded box section (a superellipse) 3.6 m wide and 3.4 m tall
// (a person is 12 voxels wide: real × 1.15); the nose closes as a half ellipsoid, the tail cone rises and narrows. The cabin has twenty
// rows of 2 + 2 seats (x ±12 and ±24, 12 apart; the aisle between them is 12 wide, one person) at a pitch of 80 cm, the two pilots sit in
// the nose. Doors on the model's −x (the right, starboard side in the world: the model's +x shows as the left): one behind the cockpit,
// one at the back; the floor is 2 m over the ground, so the stairs at the stands of an airport (38_air.js) have ten steps. The places are
// listed in TOWN_VEH.plane (src/game/74_town.js) and checked by tools/seats.test.mjs; the scale by tools/scale.test.mjs.
export const PLANE = { W: 560, H: 200, D: 600, floor: 40, hip: 50, a: 36, b: 34, c: 60, rows: Array.from({ length: 20 }, (_, k) => 182 + 16 * k), cols: [-24, -12, 12, 24], pilots: 548, door: [500, 520], door2: [158, 178], cock: 526, gear: [300, 540] };
item('plane', { name: 'Самолёт', en: 'Airliner', cat: 'town', emoji: '✈️', size: [PLANE.W, PLANE.H, PLANE.D], grip: [0, 1].map(n => { const x = PLANE.W / 2 + (n ? -9 : 9); return { n, g: [[x - 3.5, PLANE.floor + 18, 556.5], [x + 3.5, PLANE.floor + 18, 556.5]] }; }), slots: [['Корпус', '#f4f1ea', 'metal'], ['Стёкла', '#2f4f6a', 'glass'], ['Хвост', '#3a5fa8', 'metal'], ['Полоса', '#d8443c', 'metal'], ['Двигатели', '#c9ccd2', 'metal'], ['Шасси', '#2a2a30', 'plain'], ['Кресла', '#3a5fa8', 'fabric'], ['Пол', '#6e7480', 'fabric'], ['Красный огонь', '#ff3a2a', 'glow'], ['Зелёный огонь', '#3cff6a', 'glow'], ['Белый огонь', '#fff2c0', 'glow'], ['Приборы', '#22242a', 'plain'], ['Салон', '#e9ecef', 'plain']] }, m => {
  const P = PLANE, cx = P.W / 2, pw = 2.4, F = P.floor;
  // the fuselage: the section at z (a — half width, b — half height, c — the middle over the ground)
  const sec = z => {
    // the nose: the crown stays high over the cockpit (the pilots look out level through the windscreen) while the chin sweeps up to the tip
    if (z >= 490) { const t = Math.min(.999, (z - 490) / 110), top = P.c + P.b - (P.b + 6) * (1 - Math.sqrt(1 - t ** 2.2)), lo = P.c - P.b + (P.b - 6) * (1 - Math.sqrt(1 - t ** 1.6)); return { a: P.a * Math.sqrt(1 - t * t), b: (top - lo) / 2, c: (top + lo) / 2 }; }
    if (z >= 150) return { a: P.a, b: P.b, c: P.c };
    const t = (150 - z) / 146, lo = 26 + 48 * t, top = P.c + P.b; return { a: P.a - 27 * t, b: (top - lo) / 2, c: (top + lo) / 2 };
  };
  const ext = (a, b, dy) => { const q = 1 - Math.abs(dy / b) ** pw; return q > 0 ? a * q ** (1 / pw) : -1; };
  for (let z = 4; z < P.D; z++) {
    const s = sec(z), y0 = Math.floor(s.c - s.b), y1 = Math.ceil(s.c + s.b);
    for (let y = Math.max(0, y0); y <= y1 && y < P.H; y++) {
      const dy = y + .5 - s.c, xo = ext(s.a, s.b, dy); if (xo < 0) continue;
      const xi = z > 6 && z < P.D - 3 ? ext(s.a - 2, s.b - 2, dy) : -1, o = Math.round(xo), i = xi < 0 ? -1 : Math.round(xi);
      const sh = y < s.c - s.b * .55 ? 3 : 4;   // the belly a shade darker
      if (i < 0) m.box(cx - o, y, z, 2 * o, 1, 1, 0, sh);
      else if (o > i) { m.box(cx - o, y, z, o - i, 1, 1, 0, sh); m.box(cx + i, y, z, o - i, 1, 1, 0, sh); }
    }
  }
  const side = (z, y) => { const s = sec(z); return Math.round(ext(s.a, s.b, y + .5 - s.c)); };
  // the livery: the cheat line under the windows
  for (let z = 60; z < 540; z++) { const xo = side(z, 56); if (xo > 2) for (const x of [cx - xo, cx + xo - 1]) m.box(x, 56, z, 1, 3, 1, 3); }
  // the cabin: the floor, the seats with a window by every row, the bins over the seats, a strip of light along the ceiling
  m.box(cx - 28, F - 2, 150, 56, 2, P.cock - 150, 7);
  for (const zr of P.rows) {
    for (let y = F + 22; y < F + 29; y++) { const xo = side(zr + 5, y); m.box(cx - xo, y, zr + 5, 3, 1, 6, 1); m.box(cx + xo - 3, y, zr + 5, 3, 1, 6, 1); }
    for (const sx of P.cols) { const x = cx + sx - 6; m.box(x, F, zr + 2, 12, 9, 7, 6); m.box(x, F + 9, zr, 12, 12, 2, 6, 3); m.box(x, F + 9, zr + 2, 1, 3, 6, 6, 2); m.box(x + 11, F + 9, zr + 2, 1, 3, 6, 6, 2); }
  }
  for (const sg of [-1, 1]) m.box(sg < 0 ? cx - 26 : cx + 16, 79, P.rows[0] - 2, 10, 6, P.rows[P.rows.length - 1] - P.rows[0] + 14, 12, 5);
  m.box(cx - 2, 91, 150, 4, 1, P.cock - 150, 10);
  m.box(cx - 24, F, 140, 48, 20, 10, 12, 5);   // the galley at the back
  m.box(cx - 28, F, P.cock, 56, 44, 2, 12, 4); m.del(cx - 5, F, P.cock, 10, 38, 2);   // the cockpit wall with its door
  // the doors: outlined on the model's −x side (front and back)
  for (const [z0, z1] of [P.door, P.door2]) { for (let y = F; y < F + 41; y++) { m.set(cx - side(z0, y), y, z0, 0, 2); m.set(cx - side(z1, y), y, z1, 0, 2); } for (let z = z0; z <= z1; z++) { m.set(cx - side(z, F + 40), F + 40, z, 0, 2); m.set(cx - side(z, F - 1), F - 1, z, 0, 2); } }
  // the cockpit: two seats, the panel with the yokes, the windows round the nose
  for (const sx of [-9, 9]) { const x = cx + sx - 6, z = P.pilots - 6; m.box(x, F, z + 2, 12, 9, 7, 5, 5); m.box(x, F + 9, z, 12, 14, 2, 5, 5); m.box(cx + sx - 1, F + 8, 557, 2, 10, 2, 5); m.box(cx + sx - 1, F + 15, 559, 2, 2, 7, 5); m.box(cx + sx - 4, F + 17, 556, 8, 2, 2, 5); }   // the yokes on their columns, within the pilots' reach (meta grip)
  m.box(cx - 22, F + 8, 566, 44, 12, 6, 11); m.box(cx - 16, F + 20, 568, 32, 3, 3, 11, 6);
  for (let z = 544; z < 592; z++) {
    if (z === 574) continue;   // the frame between the side windows and the windscreen
    const s = sec(z), y0 = Math.round(s.c + s.b * .1), y1 = Math.round(s.c + s.b * .75);   // the seated pilot's eye is 72 voxels up
    for (let y = y0; y < y1; y++) {
      const dy = y + .5 - s.c, xo = ext(s.a, s.b, dy); if (xo < 0) continue; const o = Math.round(xo), i = Math.max(0, Math.round(ext(s.a - 2, s.b - 2, dy)));
      if (z < 574) { if (o > i) { m.box(cx - o, y, z, o - i, 1, 1, 1); m.box(cx + i, y, z, o - i, 1, 1, 1); } }
      else if (o > 0) m.box(cx - o, y, z, 2 * o, 1, 1, 1);
    }
  }
  // the wings: swept back, a little dihedral, thinner towards the tips, winglets in the colour of the tail; navigation lights at the tips.
  // The wing box runs on through the belly under the floor.
  for (const sg of [-1, 1]) {
    for (let e = 10; e <= 278; e++) {
      const t = Math.max(0, (e - 34) / 244), zle = Math.round(400 - 116 * t), ch = Math.round(120 - 84 * t), yb = Math.round(30 + 16 * t), th = Math.max(2, Math.round(10 - 8 * t)), x = sg < 0 ? cx - 1 - e : cx + e;
      m.box(x, yb, zle - ch, 1, th, ch, 0, 5); m.box(x, yb, zle - ch, 1, 1, ch, 0, 3);
      if (e > 120 && e < 250 && (e & 31) < 30) m.box(x, yb + th - 1, zle - ch, 1, 1, 10, 4, 3);   // the flaps and the ailerons: a lighter band at the trailing edge
      if (e > 270) m.box(x, yb + th, zle - ch + 6, 1, 30, ch - 10, 2);
      if (e === 278) m.box(x, yb + 1, zle - 4, 1, 3, 3, sg > 0 ? 8 : 9);   // the model's +x is the left (port) side in the world: red light there, green on the right
    }
    // the engine under the wing: a nacelle, a dark intake with the fan, a nozzle, a pylon up into the wing
    const ex = cx + sg * 100; m.cyl(ex, 340, 22, 15, 80, 4, 4, 'z'); m.cyl(ex, 419, 22, 12, 1, 5, 2, 'z'); m.cyl(ex, 419, 22, 3, 1, 4, 6, 'z'); m.cyl(ex, 336, 22, 9, 4, 5, 1, 'z');
    m.box(ex - 1, 36, 350, 2, 6, 40, 4, 3);
  }
  // the tail: the fin (with a strobe on top) and the horizontal stabilisers low on the tail cone
  for (let y = 90; y < 196; y++) { const t = Math.max(0, (y - 96) / 100), zl = Math.round(130 - 80 * t), zt = Math.round(16 - 6 * t); m.box(cx - 2, y, zt, 4, 1, zl - zt, 2); }
  m.box(cx - 1, 196, 12, 2, 2, 6, 10);
  for (const sg of [-1, 1]) for (let e = 0; e <= 104; e++) { const t = e / 104, zl = Math.round(84 - 40 * t), ch = Math.round(56 - 30 * t), x = sg < 0 ? cx - 1 - e : cx + e; m.box(x, 80, zl - ch, 1, 3, ch, 0, 5); }
  // the landing gear: two wheels under the nose, two pairs under the wings
  { const z = P.gear[1]; m.box(cx - 1, 10, z - 1, 2, 22, 3, 4, 3); m.cyl(7, cx - 6, z, 7, 4, 5, 2, 'x'); m.cyl(7, cx + 2, z, 7, 4, 5, 2, 'x'); }
  for (const sg of [-1, 1]) { const x = cx + sg * 46, z = P.gear[0]; m.box(x - 1, 12, z - 1, 2, 24, 3, 4, 3); m.cyl(10, x - 6, z, 10, 4, 5, 2, 'x'); m.cyl(10, x + 2, z, 10, 4, 5, 2, 'x'); }
  m.box(cx - 2, P.c + P.b, 300, 4, 1, 3, 8);   // the red beacon on the back
});

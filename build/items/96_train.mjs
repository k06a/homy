import { item } from '../dsl.mjs';
import { wheelPair } from './70_garden.mjs';

// The railway (src/game/35_track.js, 79_train.js): the loco, the carriages and the gate of a level crossing (cat: 'town', not in the catalog).
// Same conventions as the cars: the model faces +z (front at max z), stands on y = 0 (the top of the rails), centred on x.
// To scale (build/scale.mjs) against the player (1.72 m, eyes at 1.6 m): a coach is 3.4 m wide, 4.3 m tall over the rail and 22 m long, as
// a mainline coach (Anton, build 417: the 3.9 m one looked small beside the player). A model is at most 250 voxels (12.5 m), so a vehicle
// is two HALVES of 11 m: 79_train.js puts the second one turned round behind the first, back to back on one rigid chord. A half coach is
// open at its inner end (z 0), so the two make one saloon; its outer end has the vestibule with the doors and the gangway.
// The track has a gauge of 7 cells (1.4 m): the wheels run 15 voxels off the middle. The floor is 16 voxels (0.8 m) over the rails, level
// with the platforms (RL_PH); the saloon is 3 m high, the windows 1 to 2.4 m over the floor; a person is 12 wide: two seats on each side
// of an aisle of 12, the standing places in the vestibule. D must stay 2 × RL_U (35_track.js); the seats and the door are in 79_train.js.
export const TRAIN = { W: 68, H: 86, D: 220, floor: 16, rows: [6, 22, 38, 54, 70, 86, 102, 118, 134, 150, 166], cols: [10, 22, 46, 58], door: 192 };
const bogie = (m, zs, slot) => {   // a bogie: a frame and its axles (the wheels roll, see Town.place)
  const o = (TRAIN.W - 60) / 2, z0 = zs[0] - 8, z1 = zs[zs.length - 1] + 8;
  m.box(12 + o, 5, z0, 36, 5, z1 - z0, slot); m.box(10 + o, 3, z0 + 4, 2, 4, z1 - z0 - 8, slot); m.box(48 + o, 3, z0 + 4, 2, 4, z1 - z0 - 8, slot);
  for (const z of zs) wheelPair(m, z, 5, 5, [[14 + o, 14 + o], [44 + o, 44 + o]], 2, 2, 7);
};
// half a passenger coach: a long body with a row of windows, the door at the outer end of both sides, two and two seats, lamps along the ceiling
item('train_car', { name: 'Вагон', en: 'Railway carriage', cat: 'town', emoji: '🚃', size: [TRAIN.W, TRAIN.H, TRAIN.D], slots: [['Кузов', '#2f6f4f', 'metal'], ['Стёкла', '#9fc7dc', 'glass'], ['Колёса', '#2a2a30', 'metal'], ['Двери', '#d9dce2', 'metal'], ['Полоса', '#f2c14e', 'metal'], ['Свет', '#fff2c0', 'glow'], ['Сиденья', '#3a5fa8', 'fabric'], ['Рама', '#26262c', 'metal'], ['Пол', '#6e7480', 'fabric'], ['Крыша', '#8a8f98', 'metal']] }, m => {
  const W = TRAIN.W, D = TRAIN.D, zd = TRAIN.door;
  m.box(6, 10, 0, W - 12, 4, D - 6, 7);                                     // the underframe
  bogie(m, [152, 170], 7);
  m.box(1, 14, 0, W - 2, 64, D - 2, 0); m.del(3, 16, 0, W - 6, 60, D - 5);  // the body, hollow and open at the inner end
  m.box(3, 15, 0, W - 6, 1, D - 5, 8);                                      // the floor
  m.box(4, 78, 0, W - 8, 3, D - 2, 9); m.box(10, 81, 0, W - 20, 3, D - 3, 9); m.box(20, 84, 0, W - 40, 2, D - 4, 9, 3);   // a rounded roof
  // the windows go through the whole wall (two voxels): the saloon and the passengers show from outside, the land from inside
  for (const x of [1, W - 2]) {
    const xw = x === 1 ? 1 : W - 3;
    m.box(x, 32, 0, 1, 3, D - 2, 4); m.box(x, 70, 0, 1, 2, D - 2, 4);      // stripes
    for (let z = 4; z + 22 <= zd - 8; z += 26) m.box(xw, 36, z, 2, 28, 22, 1);
    m.box(xw, 16, zd, 2, 52, 20, 3); m.box(xw, 40, zd + 2, 2, 22, 7, 1); m.box(xw, 40, zd + 11, 2, 22, 7, 1); m.box(x, 16, zd + 9, 1, 52, 2, 7);
  }
  m.box(14, 16, D - 2, W - 28, 52, 2, 7); m.box(20, 18, D - 2, W - 40, 46, 1, 1);   // the gangway
  m.box(1, 14, D - 3, W - 2, 64, 1, 0); m.del(24, 16, D - 3, W - 48, 50, 1);  // the end wall with the way through
  m.box(32, 75, 4, 4, 1, D - 12, 5);                                        // the lamps along the ceiling
  for (const z of TRAIN.rows) for (const xc of TRAIN.cols) { m.box(xc - 6, 16, z + 2, 12, 9, 7, 6); m.box(xc - 6, 25, z, 12, 10, 2, 6, 5); }
  for (const x of [8, W - 12]) m.box(x, 10, D - 2, 4, 4, 2, 7);           // couplings
});
// half a loco (a double-cab diesel is two of them): a hood with grilles and fans on the roof, the cab at the outer end with a wide
// windscreen, headlights and buffers
item('train_loco', { name: 'Локомотив', en: 'Locomotive', cat: 'town', emoji: '🚆', size: [TRAIN.W, TRAIN.H, TRAIN.D], grip: [{ g: [[14.5, 30.5, 204.5], [21.5, 30.5, 204.5]] }], slots: [['Кузов', '#c8281e', 'metal'], ['Стёкла', '#2f4f6a', 'glass'], ['Колёса', '#2a2a30', 'metal'], ['Решётка', '#3a3c44', 'metal'], ['Полоса', '#f4f1ea', 'metal'], ['Фары', '#fff2c0', 'glow'], ['Сиденья', '#34343c', 'fabric'], ['Рама', '#26262c', 'metal'], ['Приборы', '#22242a', 'plain'], ['Крыша', '#6e7480', 'metal'], ['Стоп-сигналы', '#ff3a2a', 'glow']] }, m => {
  const W = TRAIN.W, D = TRAIN.D;
  m.box(4, 10, 0, W - 8, 4, D - 4, 7);
  bogie(m, [148, 164, 180], 7);
  m.box(8, 14, 0, W - 16, 56, 176, 0); m.box(10, 70, 0, W - 20, 2, 174, 9);   // the hood, a walkway each side of it
  m.box(1, 14, 0, 5, 2, D - 4, 7); m.box(W - 6, 14, 0, 5, 2, D - 4, 7); for (let z = 4; z < 176; z += 12) { m.box(1, 16, z, 1, 10, 1, 7); m.box(W - 2, 16, z, 1, 10, 1, 7); } m.box(1, 26, 0, 1, 1, 176, 7); m.box(W - 2, 26, 0, 1, 1, 176, 7);   // railings
  for (const x of [8, W - 9]) { for (let z = 10; z < 160; z += 40) m.box(x, 32, z, 1, 26, 28, 3); m.box(x, 18, 0, 1, 4, 176, 4); }   // grilles, a stripe
  for (const z of [30, 90, 150]) { m.cyl(W / 2, 72, z, 10, 2, 3, 0); m.cyl(W / 2, 74, z, 3, 1, 7); }   // fans
  m.box(16, 72, 164, 8, 6, 6, 7); m.box(W - 24, 72, 164, 8, 6, 6, 7);       // the horns
  // the cab
  m.box(1, 14, 174, W - 2, 68, 42, 0); m.del(3, 16, 176, W - 6, 62, 38);
  m.box(3, 82, 176, W - 6, 3, 40, 9);
  m.box(1, 14, 216, W - 2, 34, 3, 0); m.box(4, 48, 215, W - 8, 28, 1, 0); m.del(6, 52, 215, W - 12, 20, 1); m.box(6, 52, 216, W - 12, 20, 1, 1);   // the nose and the windscreen
  for (const x of [1, W - 2]) { m.box(x === 1 ? 1 : W - 3, 50, 186, 2, 18, 22, 1); m.box(x, 18, 178, 1, 2, 38, 4); }   // the side windows of the cab, through the wall
  m.box(2, 18, 219, W - 4, 4, 1, 4); m.box(8, 26, 219, 8, 6, 1, 5); m.box(W - 16, 26, 219, 8, 6, 1, 5); m.box(W / 2 - 3, 76, 218, 6, 4, 1, 5);   // headlights
  m.box(18, 27, 219, 4, 4, 1, 10); m.box(W - 22, 27, 219, 4, 4, 1, 10);   // marker lamps
  m.box(8, 10, D - 1, 8, 4, 1, 7); m.box(W - 16, 10, D - 1, 8, 4, 1, 7);  // buffers
  m.box(6, 16, 204, W - 12, 12, 10, 8); m.box(10, 28, 210, W - 20, 4, 6, 8, 3);   // the desk
  for (const x of [14, 21]) { m.box(x, 28, 204, 1, 2, 1, 7, 5); m.set(x, 30, 204, 10); }   // the power and the brake handles, where the driver's hands are (meta grip)
  m.box(12, 16, 192, 12, 9, 8, 6); m.box(12, 25, 190, 12, 10, 2, 6, 5);   // the driver's seat
});
// the gate of a level crossing: a post with the St Andrew's cross and two red lights facing the traffic (+x), a bell, and a red and white
// arm that comes down across the lane (part 'open': inst.open 0 up … 1 down, turning towards +z). The lights flash in turn: three looks
// of the slots 2 and 3 (off, left, right), see Train.gate (src/game/79_train.js)
item('rail_gate', { name: 'Шлагбаум переезда', en: 'Level crossing gate', cat: 'town', emoji: '🚧', size: [10, 64, 18], slots: [['Столб', '#f4f1ea', 'metal'], ['Полоса', '#d8443c', 'plain'], ['Красный огонь', '#4a1512', 'glow'], ['Огни', '#4a1512', 'glow'], ['Корпус', '#22242a', 'metal']] }, m => {
  m.box(3, 0, 7, 4, 4, 4, 4); m.box(4, 4, 8, 2, 50, 2, 0); for (let y = 6; y < 50; y += 8) m.box(4, y, 8, 2, 3, 2, 1);
  for (let i = 0; i < 12; i++) { m.box(6, 50 + i, 2 + i, 1, 1, 2, 0); m.box(6, 50 + i, 14 - i, 1, 1, 2, 0); }   // the St Andrew's cross, facing the traffic
  m.box(6, 50, 1, 1, 1, 1, 1); m.box(6, 50, 16, 1, 1, 1, 1); m.box(6, 61, 1, 1, 1, 1, 1); m.box(6, 61, 16, 1, 1, 1, 1);
  m.box(6, 40, 2, 2, 2, 14, 4); m.box(6, 42, 2, 2, 5, 5, 4); m.box(6, 42, 11, 2, 5, 5, 4); m.box(8, 43, 3, 1, 3, 3, 2); m.box(8, 43, 12, 1, 3, 3, 3);   // the lights
  m.box(6, 30, 7, 3, 5, 4, 4);   // the bell
  m.part({ t: 'open', axis: 'x', p: [5, 24, 9], ang: Math.PI / 2 }, () => {
    m.box(2, 20, 7, 6, 8, 4, 4);   // the hub and the counterweight
    for (let y = 28; y < 64; y++) m.box(4, y, 9, 2, 1, 1, Math.floor((y - 28) / 6) % 2 ? 1 : 0);
  });
});
// a block signal beside the track: a post with a head of three lights facing the trains (+x): red at the top, yellow, green at the
// bottom, each under a hood, on a black plate. Three looks, one light lit each (slots 2 to 4), see Train.sig (src/game/79_train.js)
item('rail_signal', { name: 'Светофор железной дороги', en: 'Railway signal', cat: 'town', emoji: '🚦', size: [10, 76, 10], slots: [['Столб', '#5b5f66', 'metal'], ['Корпус', '#141518', 'metal'], ['Красный', '#3a1210', 'glow'], ['Жёлтый', '#3a2f10', 'glow'], ['Зелёный', '#0f3218', 'glow']] }, m => {
  m.box(2, 0, 2, 6, 4, 6, 0); m.box(4, 4, 4, 2, 50, 2, 0); for (let y = 8; y < 50; y += 6) m.box(3, y, 4, 1, 1, 2, 0);   // the foot, the post, the rungs
  m.box(3, 50, 2, 4, 24, 6, 1); m.box(7, 51, 1, 1, 22, 8, 1);   // the head and its plate
  [[68, 2], [61, 3], [54, 4]].forEach(([y, sl]) => { m.box(8, y, 3, 1, 4, 4, sl); m.box(8, y + 4, 2, 2, 1, 6, 1); m.box(8, y, 2, 2, 4, 1, 1); m.box(8, y, 7, 2, 4, 1, 1); });   // the lights, each under its hood
});

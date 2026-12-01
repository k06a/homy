import { item } from '../dsl.mjs';
import { wheelPair } from './70_garden.mjs';

// The railway (src/game/35_track.js, 79_train.js): the loco, the carriages and the gate of a level crossing (cat: 'town', not in the catalog).
// Same conventions as the cars: the model faces +z (front at max z), stands on y = 0 (the top of the rails), centred on x.
// The track has a gauge of 7 cells: the wheels run 14 voxels off the middle. The floor is 16 voxels (4 cells) over the rails, level with
// the platforms (RL_PH), and a person is 12 wide: two seats on each side of a narrow aisle, the standing places in the vestibules.
export const TRAIN = { W: 60, D: 248, floor: 16, rows: [40, 56, 72, 88, 104, 120, 136, 152, 168, 184, 200], cols: [9, 21, 39, 51], doors: [10, 218] };
const bogie = (m, zs, slot) => {   // a bogie: a frame and its axles (the wheels roll, see Town.place)
  const z0 = zs[0] - 8, z1 = zs[zs.length - 1] + 8; m.box(12, 5, z0, 36, 5, z1 - z0, slot); m.box(10, 3, z0 + 4, 2, 4, z1 - z0 - 8, slot); m.box(48, 3, z0 + 4, 2, 4, z1 - z0 - 8, slot);
  for (const z of zs) wheelPair(m, z, 5, 5, [[14, 14], [44, 44]], 2, 2, 7);
};
// a passenger carriage: a long body with a row of windows, a door at each end of both sides, two and two seats, lamps along the ceiling
item('train_car', { name: 'Вагон', en: 'Railway carriage', cat: 'town', emoji: '🚃', size: [TRAIN.W, 74, TRAIN.D], slots: [['Кузов', '#2f6f4f', 'metal'], ['Стёкла', '#9fc7dc', 'glass'], ['Колёса', '#2a2a30', 'metal'], ['Двери', '#d9dce2', 'metal'], ['Полоса', '#f2c14e', 'metal'], ['Свет', '#fff2c0', 'glow'], ['Сиденья', '#3a5fa8', 'fabric'], ['Рама', '#26262c', 'metal'], ['Пол', '#6e7480', 'fabric'], ['Крыша', '#8a8f98', 'metal']] }, m => {
  const W = TRAIN.W, D = TRAIN.D;
  m.box(6, 10, 18, W - 12, 4, D - 36, 7);                                  // the underframe
  bogie(m, [34, 52], 7); bogie(m, [196, 214], 7);
  m.box(1, 14, 2, W - 2, 52, D - 4, 0); m.del(3, 16, 4, W - 6, 48, D - 8);  // the body, hollow
  m.box(3, 15, 4, W - 6, 1, D - 8, 8);                                     // the floor
  m.box(4, 66, 4, W - 8, 2, D - 8, 9); m.box(10, 68, 6, W - 20, 2, D - 12, 9); m.box(18, 70, 10, W - 36, 1, D - 20, 9, 3);   // a rounded roof
  for (const x of [1, W - 2]) {
    m.box(x, 28, 2, 1, 3, D - 4, 4); m.box(x, 56, 2, 1, 2, D - 4, 4);     // stripes
    for (let z = 40; z + 20 <= 208; z += 26) m.box(x, 34, z, 1, 18, 20, 1);
    for (const zd of TRAIN.doors) { m.box(x, 16, zd, 1, 46, 20, 3); m.box(x, 36, zd + 2, 1, 18, 7, 1); m.box(x, 36, zd + 11, 1, 18, 7, 1); m.box(x, 16, zd + 9, 1, 46, 2, 7); }
  }
  for (const z of [0, D - 2]) { m.box(14, 16, z, W - 28, 46, 2, 7); m.box(20, 18, z, W - 40, 40, 1, 1); }   // the gangways at the ends
  for (const z of [2, D - 3]) { m.box(1, 14, z, W - 2, 52, 1, 0); m.del(22, 16, z, W - 44, 44, 1); }
  m.box(28, 63, 12, 4, 1, D - 24, 5);                                      // the lamps along the ceiling
  for (const z of TRAIN.rows) for (const xc of TRAIN.cols) { m.box(xc - 6, 16, z + 2, 12, 9, 7, 6); m.box(xc - 6, 25, z, 12, 10, 2, 6, 5); }
  for (const x of [8, W - 12]) m.box(x, 10, 0, 4, 4, 2, 7);  for (const x of [8, W - 12]) m.box(x, 10, D - 2, 4, 4, 2, 7);   // couplings
});
// the loco: a long hood with grilles and fans on the roof, the cab in front with a wide windscreen, headlights and buffers
item('train_loco', { name: 'Локомотив', en: 'Locomotive', cat: 'town', emoji: '🚆', size: [TRAIN.W, 78, TRAIN.D], slots: [['Кузов', '#c8281e', 'metal'], ['Стёкла', '#2f4f6a', 'glass'], ['Колёса', '#2a2a30', 'metal'], ['Решётка', '#3a3c44', 'metal'], ['Полоса', '#f4f1ea', 'metal'], ['Фары', '#fff2c0', 'glow'], ['Сиденья', '#34343c', 'fabric'], ['Рама', '#26262c', 'metal'], ['Приборы', '#22242a', 'plain'], ['Крыша', '#6e7480', 'metal'], ['Стоп-сигналы', '#ff3a2a', 'glow']] }, m => {
  const W = TRAIN.W, D = TRAIN.D;
  m.box(4, 10, 4, W - 8, 4, D - 8, 7);
  bogie(m, [26, 42, 58], 7); bogie(m, [190, 206, 222], 7);
  m.box(6, 14, 6, W - 12, 48, 196, 0); m.box(8, 62, 8, W - 16, 2, 192, 9);  // the hood, a walkway each side of it
  m.box(1, 14, 4, 5, 2, D - 8, 7); m.box(W - 6, 14, 4, 5, 2, D - 8, 7); for (let z = 8; z < 204; z += 12) { m.box(1, 16, z, 1, 10, 1, 7); m.box(W - 2, 16, z, 1, 10, 1, 7); } m.box(1, 26, 6, 1, 1, 198, 7); m.box(W - 2, 26, 6, 1, 1, 198, 7);   // railings
  for (const x of [6, W - 7]) { for (let z = 20; z < 190; z += 40) m.box(x, 30, z, 1, 22, 28, 3); m.box(x, 18, 6, 1, 4, 196, 4); }   // grilles, a stripe
  for (const z of [40, 100, 160]) { m.cyl(W / 2, 64, z, 10, 2, 3, 0); m.cyl(W / 2, 66, z, 3, 1, 7); }   // fans
  m.box(14, 64, 186, 8, 6, 6, 7); m.box(38, 64, 186, 8, 6, 6, 7);          // the horns
  // the cab
  m.box(1, 14, 202, W - 2, 60, 42, 0); m.del(3, 16, 204, W - 6, 54, 38);
  m.box(3, 74, 204, W - 6, 2, 40, 9);
  m.box(1, 14, 244, W - 2, 30, 3, 0); m.box(4, 44, 243, W - 8, 24, 1, 0); m.del(6, 48, 243, W - 12, 18, 1); m.box(6, 48, 244, W - 12, 18, 1, 1);   // the nose and the windscreen
  for (const x of [1, W - 2]) { m.box(x, 46, 214, 1, 16, 22, 1); m.box(x, 18, 206, 1, 2, 38, 4); }
  m.box(2, 18, 247, W - 4, 4, 1, 4); m.box(8, 26, 247, 8, 6, 1, 5); m.box(W - 16, 26, 247, 8, 6, 1, 5); m.box(W / 2 - 3, 68, 246, 6, 4, 1, 5);   // headlights
  m.box(8, 10, D - 1, 8, 4, 1, 7); m.box(W - 16, 10, D - 1, 8, 4, 1, 7);  // buffers
  m.box(8, 26, 4, 6, 4, 1, 10); m.box(W - 14, 26, 4, 6, 4, 1, 10);          // tail lights
  m.box(6, 16, 232, W - 12, 12, 10, 8); m.box(10, 28, 238, W - 20, 4, 6, 8, 3);   // the desk
  m.box(10, 16, 220, 12, 9, 8, 6); m.box(10, 25, 218, 12, 10, 2, 6, 5);   // the driver's seat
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

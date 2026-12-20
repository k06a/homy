import { item } from '../dsl.mjs';

// Rides of the world: what the player takes for a spin at a place made for it (src/game/77_rent.js: kayaks for rent at the water).
// Same conventions as the vehicles of 96_town.mjs: the model faces +z (front at max z), stands on y = 0, centred on x.

// ---------- a sit-on-top kayak, 3.6 m long, with a double paddle ----------
// The hull is pointed at both ends and a little higher there (the sheer), rounded under the water; the cockpit is a well in the deck
// with a seat. The paddle is a part that rocks about the length of the boat while it moves: one blade goes down into the water,
// then the other (walk: 1, the stroke follows the speed).
item('kayak', { name: 'Каяк', en: 'Kayak', cat: 'town', emoji: '🛶', size: [48, 16, 72], slots: [['Корпус', '#e8862a', 'plain'], ['Палуба', '#f2d24a', 'plain'], ['Сиденье', '#2a2a30', 'plain'], ['Весло', '#3a3a40', 'metal'], ['Лопасти', '#3a9ad8', 'plain']] }, m => {
  const cx = 7.5, hw = k => 7.2 * Math.pow(Math.sin(Math.PI * (k + .5) / 72), .55), top = k => 6 + Math.round(2.4 * Math.pow(Math.abs(k - 34) / 37, 2.2));
  m.fn(16, 0, 0, 16, 9, 72, (i, j, k) => {
    const a = Math.abs(i - cx), h = hw(k), r = j === 0 ? h * .45 : j === 1 ? h * .75 : j === 2 ? h * .92 : h, t = top(k);
    if (a > r || j > t) return null;
    const pit = k >= 24 && k <= 42, well = pit && a < 3.4 && j >= 2;
    if (well) return j === 2 && k >= 26 && k <= 33 ? [2, 4] : j === 2 ? [0, 2] : null;   // the seat, the floor of the well
    if (pit && a < 4.5 && j === t) return [2, 3];                                         // the rim of the cockpit
    if (j === t) return [1, k % 12 === 0 ? 3 : 4];                                         // the deck
    return [0, j < 2 ? 2 : 3 + (j >> 2) % 2];                                              // the hull
  });
  m.box(21, 3, 30, 6, 4, 1, 2, 3);                                                         // the back rest
  m.part({ t: 'swing', axis: 'z', p: [23.5, 12.5, 37.5], amp: .42, period: 1.25, walk: 1 }, () => {
    m.box(3, 12, 37, 42, 1, 1, 3);
    for (const x of [0, 45]) { m.box(x, 9, 36, 3, 7, 3, 4); m.box(x + 1, 8, 37, 1, 1, 1, 4, 3); }
  });
});

// ---------- a skateboard (80 cm) and a pair of roller skates: the rider stands on them (src/game/78_glide.js) ----------
// The skateboard: a deck with both ends turned up (the kicktails), two trucks, four wheels that spin with the speed. Ridden sideways.
item('skateboard', { lean: 1, name: 'Скейтборд', en: 'Skateboard', cat: 'carts', emoji: '🛹', size: [6, 6, 18], grip: [{ f: [[2, 5, 13.5], [4, 5, 4.5]] }], slots: [['Дека', '#d8443c', 'plain'], ['Шкурка', '#2a2a30', 'plain'], ['Траки', '#c9ccd2', 'metal'], ['Колёса', '#f2d24a', 'plain']] }, m => {
  m.box(0, 3, 2, 6, 1, 14, 0);                                                               // the deck
  for (const z of [0, 1, 16, 17]) m.box(0, z === 0 || z === 17 ? 5 : 4, z, 6, 1, 1, 0, z & 1 ? 2 : 0);   // the kicktails, turned up
  m.box(1, 4, 2, 4, 1, 14, 1);                                                               // the grip tape on top
  for (const z of [3, 13]) {
    m.box(2, 2, z, 2, 1, 2, 2);                                                              // a truck
    m.part({ t: 'spin', axis: 'x', p: [0, 1, z + 1], walk: 1 }, () => { m.box(0, 0, z, 1, 2, 2, 3); m.box(5, 0, z, 1, 2, 2, 3); m.box(1, 1, z, 4, 1, 2, 2, 3); });   // the axle and its wheels
  }
});
// A longboard (1.2 m): a long pintail deck that tapers to both ends, the trucks far apart under it, big soft wheels that stand out beside
// the narrow ends of the deck (nothing for them to bite into in a deep carve). Ridden sideways; pushed along with a foot (Kick, 78_glide.js)
item('longboard', { lean: 1, name: 'Лонгборд', en: 'Longboard', cat: 'carts', emoji: '🛹', size: [8, 5, 24], grip: [{ f: [[3, 5, 17.5], [5, 5, 6.5]] }], slots: [['Дека', '#c98a4a', 'wood'], ['Шкурка', '#23262c', 'plain'], ['Траки', '#c9ccd2', 'metal'], ['Колёса', '#ff7a3c', 'plain'], ['Полоса', '#2f8fd0', 'plain']] }, m => {
  m.box(1, 3, 3, 6, 1, 17, 0);                                                               // the deck: widest between the trucks
  m.box(2, 3, 1, 4, 1, 2, 0); m.box(3, 3, 0, 2, 1, 1, 0, 2);                                 // the tail tapers
  m.box(2, 3, 20, 4, 1, 2, 0); m.box(3, 3, 22, 2, 1, 2, 0, 2);                               // the nose is longer
  m.box(2, 4, 2, 4, 1, 19, 1); m.box(3, 4, 21, 2, 1, 2, 1);                                  // the grip tape
  m.box(3, 4, 4, 2, 1, 15, 4);                                                               // a stripe along the middle
  for (const z of [3, 18]) {
    m.box(3, 2, z, 2, 1, 3, 2);                                                              // a truck
    m.part({ t: 'spin', axis: 'x', p: [0, 1.5, z + 1.5], walk: 1 }, () => { m.box(0, 0, z, 1, 3, 3, 3); m.box(7, 0, z, 1, 3, 3, 3); m.box(1, 1, z + 1, 6, 1, 1, 2, 3); });   // the axle and its wheels
  }
});
// roller skates: two boots with four wheels in a row under each, the rider's feet in them
item('roller_skates', { name: 'Ролики', en: 'Roller skates', cat: 'carts', emoji: '🛼', size: [10, 9, 9], slots: [['Ботинки', '#f4f1ea', 'plain'], ['Колёса', '#e86a9a', 'plain'], ['Рама', '#3a3a40', 'metal'], ['Манжета', '#3a9ad8', 'plain']] }, m => {
  for (const x of [0, 6]) {
    m.box(x + 1, 2, 0, 2, 1, 9, 2);                                                          // the frame
    for (const z of [0, 2, 5, 7]) m.part({ t: 'spin', axis: 'x', p: [0, 1, z + 1], walk: 1 }, () => m.box(x + 1, 0, z, 2, 2, 2, 1));   // the wheels
    m.box(x, 3, 0, 4, 1, 9, 0, 2);                                                           // the sole
    m.box(x, 4, 0, 4, 4, 5, 0); m.box(x, 4, 5, 4, 2, 4, 0, 1);                               // the shaft and the toe
    m.box(x, 8, 0, 4, 1, 5, 3); m.box(x + 1, 6, 5, 2, 1, 2, 3, 2);                           // the cuff and the strap over the toe
  }
});
// ---------- a car of the roller coaster at the funfair (src/game/79_coaster.js): two seats one behind the other, lap bars ----------
// It rides on the two rails of the track (1 cell either side of its middle): the wheels hug them under the floor.
item('coaster_car', { name: 'Вагончик американских горок', en: 'Roller coaster car', cat: 'town', emoji: '🎢', size: [20, 18, 40], slots: [['Кузов', '#d8443c', 'plain'], ['Отделка', '#f2c83a', 'plain'], ['Сиденья', '#2a2a30', 'plain'], ['Рама', '#8a8f96', 'metal'], ['Колёса', '#3a3a40', 'plain']] }, m => {
  for (const z of [3, 33]) for (const x of [4, 14]) m.part({ t: 'spin', axis: 'x', p: [0, 1.5, z + 1.5], walk: 1 }, () => m.box(x, 0, z, 2, 3, 3, 4));   // the wheels on the rails
  m.box(2, 3, 1, 16, 2, 38, 3);                                                              // the frame
  m.box(0, 5, 0, 20, 2, 40, 0);                                                              // the floor of the tub
  for (const x of [0, 19]) m.box(x, 7, 0, 1, 6, 40, 0);                                      // the sides
  m.box(1, 7, 0, 18, 8, 2, 0); m.box(1, 13, 0, 18, 1, 2, 1);                                 // the back with a trim
  m.box(1, 7, 36, 18, 5, 4, 0); m.box(2, 12, 37, 16, 2, 3, 1); m.box(1, 7, 39, 18, 3, 1, 1);  // the nose
  for (const x of [0, 19]) m.box(x, 13, 0, 1, 1, 40, 1);                                     // the trim along the top of the sides
  for (const z of [6, 21]) {
    m.box(4, 7, z, 12, 1, 10, 2);                                                            // a seat
    m.box(4, 8, z - 2, 12, 9, 2, 2);                                                         // its back rest, up to the head
    m.box(5, 12, z + 10, 10, 1, 1, 3); for (const x of [5, 14]) m.box(x, 9, z + 10, 1, 3, 1, 3);   // the lap bar in front of it
  }
});
// ---------- skis, a snowboard and a chair of a ski lift (src/game/35_ski.js, 77_lift.js, 78_glide.js) ----------
// Skis: a pair 1.6 m long with turned-up tips, bindings and boots in them; the poles stand in the snow beside them. Ridden facing ahead.
item('ski_pair', { name: 'Горные лыжи', en: 'Alpine skis', cat: 'carts', emoji: '🎿', size: [10, 10, 32], slots: [['Лыжи', '#2f6fd8', 'plain'], ['Крепления', '#3a3a40', 'metal'], ['Ботинки', '#f4f1ea', 'plain'], ['Палки', '#c9ccd2', 'metal']] }, m => {
  for (const x of [1, 7]) {
    m.box(x, 0, 0, 2, 1, 30, 0); m.box(x, 1, 30, 2, 1, 1, 0); m.box(x, 2, 31, 2, 1, 1, 0);   // a ski, its tip turned up
    m.box(x, 1, 12, 2, 1, 6, 1);                                                               // the binding
    m.box(x - 1, 2, 12, 4, 3, 6, 2); m.box(x - 1, 5, 12, 4, 3, 4, 2);                          // the boot
  }
  for (const x of [0, 9]) { m.box(x, 0, 21, 1, 9, 1, 3); m.box(x - (x ? 0 : 0), 1, 21, 1, 1, 1, 3); }   // the poles
});
// a snowboard 1.5 m long with both ends turned up and two bindings across it: ridden sideways, as the skateboard
item('snowboard', { lean: 1, name: 'Сноуборд', en: 'Snowboard', cat: 'carts', emoji: '🏂', size: [7, 6, 30], slots: [['Доска', '#e8862a', 'plain'], ['Рисунок', '#2a2a30', 'plain'], ['Крепления', '#3a3a40', 'metal']] }, m => {
  m.box(0, 0, 2, 7, 1, 26, 0); for (const z of [0, 1, 28, 29]) m.box(1, z === 0 || z === 29 ? 2 : 1, z, 5, 1, 1, 0);   // the deck, the ends turned up
  m.box(1, 1, 6, 5, 1, 18, 1);                                                                 // the print on top
  for (const z of [8, 20]) { m.box(0, 1, z, 7, 2, 3, 2); m.box(0, 3, z, 1, 2, 3, 2); m.box(6, 3, z, 1, 2, 3, 2); }   // the bindings with their high backs
});
// a chair of a chairlift: a bench for two with a back, a foot rest and a safety bar, hanging on a bar from the grip on the cable (8 cells up)
item('lift_chair', { name: 'Кресло подъёмника', en: 'Chairlift chair', cat: 'town', emoji: '🚠', size: [24, 34, 14], slots: [['Сиденье', '#2f6fd8', 'plain'], ['Рама', '#c9ccd2', 'metal'], ['Зажим', '#3a3f46', 'metal']] }, m => {
  m.box(0, 6, 1, 24, 2, 10, 0);                                                                // the seat
  m.box(0, 8, 0, 24, 9, 2, 0);                                                                 // the back
  for (const x of [0, 23]) { m.box(x, 8, 2, 1, 5, 1, 1); m.box(x, 12, 2, 1, 1, 11, 1); }      // the arm rests that hold the bar
  m.box(1, 12, 12, 22, 1, 1, 1);                                                               // the safety bar across the front
  m.box(2, 0, 11, 20, 1, 3, 1); for (const x of [2, 21]) m.box(x, 1, 11, 1, 6, 1, 1);         // the foot rest on two struts
  m.box(11, 17, 0, 2, 16, 2, 1); m.box(11, 8, 0, 2, 9, 1, 1);                                  // the hanger up from the back to the cable
  m.box(9, 32, 0, 6, 2, 3, 2);                                                                 // the grip on the cable
});
// the car of a lift in a tall building (src/game/77_hoist.js): 1.0 x 1.2 m inside, open towards the landing, a window in its back wall
item('lift_cab', { name: 'Кабина лифта', en: 'Lift car', cat: 'town', emoji: '🛗', size: [20, 44, 24], slots: [['Стены', '#d9d6cf', 'metal'], ['Пол', '#6a5a4a', 'plain'], ['Окно', '#bfe3f2', 'glass'], ['Свет', '#fff2c8', 'glow']] }, m => {
  m.box(0, 0, 0, 20, 1, 24, 1);                                                                // the floor
  m.box(0, 42, 0, 20, 2, 24, 0); m.box(6, 41, 8, 8, 1, 8, 3);                                  // the roof and its lamp
  for (const x of [0, 19]) m.box(x, 1, 0, 1, 41, 24, 0);                                       // the side walls
  m.box(1, 1, 0, 18, 13, 1, 0); m.box(1, 14, 0, 18, 22, 1, 2); m.box(1, 36, 0, 18, 6, 1, 0);   // the back wall with its window
  m.box(1, 13, 1, 18, 1, 1, 0);                                                                // the handrail under the window
  m.box(0, 40, 23, 20, 2, 1, 0);                                                               // the header over the way out
});
// the door of a landing of that lift: two leaves that meet in the middle; it is shut whenever the car is not behind it
item('lift_door', { name: 'Дверь лифта', en: 'Lift door', cat: 'town', emoji: '🛗', size: [12, 40, 4], slots: [['Створки', '#b9bcc2', 'metal'], ['Рама', '#5a5e66', 'metal']] }, m => {
  m.box(0, 0, 1, 6, 40, 2, 0); m.box(6, 0, 1, 6, 40, 2, 0, 3);                                 // the two leaves
  m.box(5, 0, 0, 2, 40, 1, 1);                                                                 // the seam where they meet
});

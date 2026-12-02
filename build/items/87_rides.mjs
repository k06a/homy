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

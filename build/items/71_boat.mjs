import { item } from '../dsl.mjs';
import { wheelPair } from './70_garden.mjs';

// ---------- a motorboat and its trailer (src/game/79_slip.js) ----------
// The boat trailer goes on the ball hitch like a caravan (78_hitch.js) and carries a small open motorboat. Backed down to the water (a
// slipway, 35_rent.js, or any shore the car can reach), the boat slides off astern and floats: a vehicle of the water (kind 'boat', the
// one water physics of 77_ferry.js, Boat.step) with an outboard motor. Brought back to the stern of its trailer, the winch takes it up again.
// The boat on the trailer is a part of the trailer's model shown while inst.use < .5 (0: loaded, 1: the boat is on the water).
// Both face +z like the cars: the bow and the drawbar point forward.

// the colours of the boat, in this order in both items (a launched boat takes them from its trailer)
const BOAT = [['Корпус', '#f4f6f8', 'metal'], ['Полоса', '#1f5fa8', 'metal'], ['Палуба', '#c9a273', 'wood'], ['Сиденья', '#e8e2d0', 'fabric'], ['Стекло', '#9ec9e8', 'glass'], ['Мотор', '#2a2c30', 'metal']];
const BL = 104, BW = 40;   // the boat with its motor: length, beam (voxels)

// The hull at (X, Y, Z), the slots from s: a flat transom at the stern, a V bottom, a fine bow; a gunwale band, a foredeck, a windscreen,
// a console on the right with a wheel, two seats behind it, a bench at the stern, the outboard motor hanging off the transom.
const hull = (m, X, Y, Z, s) => {
  const cx = BW / 2, L = 96, z0 = Z + 8;
  const hw = k => k < 58 ? 18 : Math.max(1.5, 18 * Math.sqrt(Math.max(0, 1 - ((k - 58) / 39) ** 2)));
  const top = k => 12 + (k > 70 ? Math.round((k - 70) / 9) : 0);   // the sheer rises towards the bow
  m.fn(X, Y, z0, BW, 16, L, (i, j, k) => {
    const a = Math.abs(i + .5 - cx), w = hw(k) * Math.min(1, .5 + j * .07), t = top(k); if (j > t || a > w) return null;
    const rim = a > w - 2.2 || k < 2;
    if (rim && j >= t - 2) return [s + 1, j === t ? 0 : 2];   // the gunwale band
    if (rim || j < 2) return [s, (j >> 2) % 2 ? 0 : 3];
    if (k > 68 && j >= t - 1) return [s, 4];   // the foredeck
    if (j <= 3) return [s + 2, 0];   // the floor
    return null;
  });
  m.fn(X, Y, z0 + 64, BW, 22, 3, (i, j, k) => { const a = Math.abs(i + .5 - cx); return j >= 13 && j <= 19 && a < 14 - (j - 13) * .6 ? [s + 4, 0] : null; });   // the windscreen
  m.box(X + cx + 4, Y + 4, z0 + 54, 9, 9, 6, s, 4); m.box(X + cx + 6, Y + 13, z0 + 56, 5, 1, 3, s + 5, 3);   // the console, its wheel
  m.box(X + cx + 8, Y + 12, z0 + 54, 1, 4, 1, s + 5, 4);
  for (const x of [X + cx - 13, X + cx + 4]) { m.box(x, Y + 4, z0 + 42, 9, 4, 7, s + 3); m.box(x, Y + 8, z0 + 41, 9, 6, 2, s + 3, 3); }   // two seats
  m.box(X + 4, Y + 4, z0 + 6, BW - 8, 4, 8, s + 3); m.box(X + 4, Y + 8, z0 + 3, BW - 8, 4, 3, s + 3, 3);   // the stern bench
  // the outboard motor: the cowl over the transom, the leg down to the propeller
  m.box(X + cx - 3, Y + 10, Z + 1, 6, 8, 7, s + 5); m.box(X + cx - 2, Y + 18, Z + 2, 4, 1, 5, s + 5, 4); m.box(X + cx - 2, Y + 14, Z + 2, 4, 1, 5, s + 1);
  m.box(X + cx - 1, Y + 1, Z + 3, 2, 9, 3, s + 5, 3); m.box(X + cx - 3, Y + 1, Z + 4, 6, 2, 1, s + 5, 5);
};

item('motorboat', { name: 'Катер', en: 'Motorboat', cat: 'town', emoji: '🚤', size: [BW, 24, BL], slots: BOAT }, m => hull(m, 0, 0, 0, 0));

// the trailer: two rails on a single axle under the middle of the model, carpeted bunks the hull lies on, a light bar at the tail, the
// A-frame drawbar with the winch post and its bow stop at the front
item('trailer_boat', { name: 'Прицеп с катером', en: 'Boat trailer', cat: 'carts', emoji: '🚤', size: [44, 42, 152],
  slots: [['Рама', '#c9ccd2', 'metal'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#c9ccd2', 'metal'], ['Обивка', '#5a5f66', 'fabric'], ['Стоп-сигналы', '#ff3a2a', 'glow'], ...BOAT] }, m => {
  const W = 44, cx = 22;
  for (const x of [9, W - 12]) m.box(x, 6, 6, 3, 3, 108, 0);   // the rails
  for (const z of [8, 40, 76, 108]) m.box(9, 6, z, W - 18, 2, 3, 0, 3);   // cross members
  for (const x of [13, W - 16]) { m.box(x, 9, 14, 3, 2, 90, 3); for (const z of [20, 60, 96]) m.box(x, 7, z, 3, 2, 2, 0, 4); }   // the bunks on their brackets
  wheelPair(m, 76, 6, 5.9, [[2, 2], [W - 5, W - 3]], 3, 1, 2);
  for (const x of [2, W - 5]) { m.box(x, 12, 66, 3, 1, 20, 0, 3); m.box(x + (x < cx ? 3 : -4), 9, 74, 4, 1, 4, 0, 4); }   // the fenders, the axle stubs
  m.box(4, 7, 2, W - 8, 2, 3, 0, 3); for (const x of [4, W - 8]) m.box(x, 9, 2, 4, 3, 2, 4);   // the light bar at the tail
  // the drawbar, the winch post with its bow stop and crank, the coupling head
  for (let z = 114; z < 149; z++) { const h = Math.round(13 * (1 - (z - 114) / 35)); m.box(cx - h - 1, 6, z, 2, 2, 1, 0); m.box(cx + h - 1, 6, z, 2, 2, 1, 0); }
  m.box(cx - 2, 8, 114, 4, 18, 3, 0); m.box(cx - 3, 22, 110, 6, 4, 4, 3); m.box(cx + 2, 18, 116, 3, 2, 3, 0, 4); m.box(cx + 4, 15, 117, 1, 4, 1, 0, 5);
  m.box(cx - 2, 6, 147, 4, 3, 5, 0, 5); m.box(cx - 1, 9, 148, 2, 1, 2, 0, 6);
  m.box(cx - 1, 2, 136, 2, 4, 2, 0, 5); m.cyl(2, cx - 1, 137, 2, 2, 1, 3, 'x');   // the jockey wheel
  // the boat on the bunks; gone while it is on the water (inst.use: 79_slip.js)
  m.part({ t: 'draw', axis: 'y', p: [0, 0, 0], v: [0, .5] }, () => hull(m, 2, 11, 2, 5));
});

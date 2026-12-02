import { item } from '../dsl.mjs';
import { I, K, blob } from './82_kit.mjs';

// The things of town life (src/game/79_fest.js): street food carts, the hats and balls of street performers, what people carry away
// from a cart or the ice-cream van. cat 'town' is not in the catalog (the engine puts them in the streets); the cart is in the catalog too.
// Conventions of the town models: stands on y = 0, centred on x, the front (where the customers stand) at max z.

// a street food cart: two wheels, a counter with the goods on it, a striped canopy on four posts and a sign. The game paints it in the
// colours of what it sells (FEST_FOOD): slots 1 and 2 the stripes, 4 the goods
const cart = m => {
  for (const x of [0, 36]) { m.cyl(8, x, 12, 8, 4, 3, 2, 'x'); m.cyl(8, x, 12, 3, 4, 5, 5, 'x'); }   // the wheels and their hubs
  m.box(4, 8, 3, 32, 18, 18, 0); m.box(4, 8, 2, 32, 2, 20, 5, 3); m.box(4, 13, 21, 32, 8, 1, 1, 4); m.box(4, 15, 21, 32, 4, 1, 2, 5);   // the box, a band of the canopy's colours on its front
  m.box(2, 26, 1, 36, 2, 22, 5);   // the counter
  for (let x = 6; x < 34; x += 5) { m.box(x, 28, 14, 3, 2, 4, 4); m.set(x + 1, 30, 15, 4, 6); }   // the goods on show
  m.box(6, 28, 5, 12, 3, 6, 5, 2); m.box(22, 28, 4, 10, 4, 8, 5, 3); m.box(23, 32, 5, 8, 1, 6, 4, 3);   // a hot plate and a pot with a lid
  for (const x of [3, 35]) for (const z of [2, 20]) m.box(x, 28, z, 2, 16, 2, 5, 3);   // the posts
  m.fn(0, 44, 0, 40, 6, 24, (i, j, k) => { const top = 5 - Math.round(Math.abs(k - 11.5) / 2.4); return j === top || (j < top && (k === 0 || k === 23) && j >= top - 1) ? [(i >> 2) & 1 ? 1 : 2, 4] : null; });   // the canopy, a little ridged
  for (let x = 0; x < 40; x += 4) { m.set(x + 1, 43, 0, (x >> 2) & 1 ? 1 : 2, 3); m.set(x + 1, 43, 23, (x >> 2) & 1 ? 1 : 2, 3); }   // a scalloped edge
  m.box(8, 34, 23, 24, 7, 1, 3); m.box(10, 36, 23, 20, 3, 1, 1, 5);   // the sign over the counter
  for (const x of [13, 25]) m.box(x, 18, 0, 2, 7, 1, 5, 3); m.box(11, 24, 0, 18, 2, 1, 5, 3);   // the handle at the back
  m.box(18, 0, 18, 2, 8, 2, 5, 3); m.box(17, 0, 17, 4, 1, 4, 5, 2);   // the foot it stands on
};
I('fest_cart', 'Тележка уличной еды', 'Street food cart', 'sfurn', '🌭', [40, 50, 24], [K.Co('#f1ece2'), K.F('#e43b44'), K.U('#f4f1ea', 'fabric'), K.Pa('#3a5fa8'), K.D('#d8a04a'), K.M('#8a8f98')], cart);

// a crate to sit on (a street musician) and to stand on (a living statue)
I('fest_crate', 'Ящик', 'Crate', 'town', '📦', [12, 10, 12], [K.W('#a9794d')], m => { m.shell(0, 0, 0, 12, 10, 12, 0, 4); for (const y of [3, 6]) m.box(0, y, 0, 12, 1, 12, 0, 3); m.del(1, 9, 1, 10, 1, 10); m.box(1, 8, 1, 10, 1, 10, 0, 5); });
// an upturned hat on the ground with a few coins in it
I('prop_hat', 'Шляпа для монет', 'Hat for coins', 'town', '🎩', [8, 4, 8], [K.F('#2a2a30'), K.Go('#e8c46a')], m => {
  for (let y = 0; y < 3; y++) for (let x = 1; x < 7; x++) for (let z = 1; z < 7; z++) { const d = Math.hypot(x - 3.5, z - 3.5); if (d < 3 && (d > 2.1 || y === 0)) m.set(x, y, z, 0, 3 + y); }
  for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) { const d = Math.hypot(x - 3.5, z - 3.5); if (d < 4 && d > 2.8) m.set(x, 3, z, 0, 5); }
  m.set(3, 1, 3, 1, 5); m.set(4, 1, 4, 1, 4); m.set(3, 1, 4, 1, 6);
});
// a juggling ball (the game paints and throws them)
I('prop_jball', 'Мячик жонглёра', 'Juggling ball', 'town', '🔴', [2, 2, 2], [K.A('#e43b44')], m => { m.box(0, 0, 0, 2, 2, 2, 0, 4); });
// street food in a paper wrap (the game paints the filling in the colour of the food)
I('prop_snack', 'Уличная еда', 'Street food', 'town', '🌯', [3, 5, 3], [K.Pa('#f4efe2'), K.D('#c8783a'), K.A('#e43b44')], m => {
  m.box(0, 0, 0, 3, 3, 3, 0, 4); m.box(0, 3, 0, 3, 1, 3, 1, 4); m.set(1, 4, 1, 1, 5); m.set(0, 3, 0, 2, 4); m.set(2, 3, 2, 2, 5);
});
// an ice-cream cone: a waffle cone with two scoops and a cherry
I('prop_icecone', 'Рожок мороженого', 'Ice-cream cone', 'town', '🍦', [3, 7, 3], [K.B('#d9a35b'), K.A('#f7a8c8'), K.D('#fff2c8'), K.Fw('#e43b44', 'plain')], m => {
  m.set(1, 0, 1, 0, 3); m.box(1, 1, 1, 1, 2, 1, 0, 4); m.box(0, 2, 0, 3, 1, 3, 0, 5); m.box(0, 3, 0, 3, 2, 3, 1, 4); m.box(0, 5, 0, 3, 1, 3, 2, 4); m.set(1, 6, 1, 3, 4);
});
// a flower given from the cart of a flower seller, a candy floss on a stick, a toy windmill: the treats of a fair (game: 79_fest.js)
I('prop_floss', 'Сахарная вата', 'Candy floss', 'town', '🍭', [5, 11, 5], [K.W('#f1ece2', 'plain'), K.F('#f7a8c8')], m => {
  m.box(2, 0, 2, 1, 6, 1, 0, 4); blob(m, [2.5, 8, 2.5], [2.5, 3, 2.5], 0, (x, y, z) => [1, 3 + (x + y + z) % 3]);
});

// ---------- the travelling circus (src/game/79_circus.js) ----------
// the big top: a round tent of red and white stripes on a king pole, a scalloped valance at the eaves, a portal with an awning at the front (+z),
// flags on the top. 18 m across, 12 m high: a big model (built in tiles, see 59_dsl.js); only the surfaces are drawn
I('circus_tent', 'Шапито', 'Big top', 'town', '🎪', [272, 184, 300], [K.F('#e43b44'), K.U('#f4f1ea'), K.Go('#c9a64a'), K.A('#3a5fa8'), K.W('#6a4a30'), K.D('#fee761'), K.Sn('#d9b38a')], m => {
  // a small travelling big top, some 12 m across (79_circus.js CIRCUS.tent): the middle of the ring is the middle of the model
  const C = 136, RW = 124, WH = 50, TOP = 160, TAU = Math.PI * 2, N = 24, st = a => (Math.floor(((a % TAU) + TAU) % TAU / (TAU / N)) & 1);
  const door = a => { const d = Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))); return d < .2; };   // the front: +z
  // the floor: sawdust, and the ring with its red curb
  for (let z = -RW; z <= RW; z++) for (let x = -RW; x <= RW; x++) { const r = Math.hypot(x, z); if (r < RW - 1) m.set(C + x, 0, C + z, r < 38 ? 6 : 4, 4); if (r >= 38 && r < 42) for (let y = 1; y < 5; y++) m.set(C + x, y, C + z, 0, 3); }
  // the wall: a ring two voxels thick
  for (let i = 0, n = Math.ceil(TAU * RW * 1.3); i < n; i++) { const a = i / n * TAU, s = st(a); for (const r of [RW, RW - 1]) { const x = Math.round(C + Math.cos(a) * r), z = Math.round(C + Math.sin(a) * r); for (let y = 0; y < WH; y++) if (!door(a) || y > 40) m.set(x, y, z, s, 3 + (y > WH - 4 ? 1 : 0)); } }
  // the roof: a sagging cone from the eaves to the top of the pole, the stripes run up it
  const yAt = r => WH + (TOP - WH) * Math.pow((RW + 6 - r) / (RW + 6 - 5), 1.25);
  for (let r = 5; r <= RW + 6; r++) { const y0 = Math.round(yAt(r)), y1 = Math.round(yAt(r - 1)), n = Math.ceil(TAU * r * 1.3); for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.round(C + Math.cos(a) * r), z = Math.round(C + Math.sin(a) * r), s = st(a); for (let y = y0; y <= Math.max(y0, y1); y++) m.set(x, y, z, s, r > RW ? 3 : 4); } }
  // the valance: scallops of the other colour round the eaves
  for (let i = 0, n = Math.ceil(TAU * (RW + 7) * 1.3); i < n; i++) { const a = i / n * TAU, x = Math.round(C + Math.cos(a) * (RW + 7)), z = Math.round(C + Math.sin(a) * (RW + 7)), u = (a / TAU * 72) % 1, d = Math.round(5 * Math.sin(u * Math.PI)); for (let y = WH - 2 - d; y < WH + 1; y++) m.set(x, y, z, 5, 4); }
  // the king pole and the flags
  m.box(C - 2, 0, C - 2, 4, TOP + 18, 4, 4, 3); for (let y = 0; y < 12; y++) for (let x = 0; x < 16 - y; x++) m.set(C + 2 + x, TOP + 6 + y, C, y < 6 ? 0 : 3, 4);
  for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + TAU / 8, r = 72, x = Math.round(C + Math.cos(a) * r), z = Math.round(C + Math.sin(a) * r), y = Math.round(yAt(r)); m.box(x - 1, y, z - 1, 2, 18, 2, 4, 3); for (let j = 0; j < 6; j++) for (let i = 0; i < 8 - j; i++) m.set(x + 1 + i, y + 17 - j, z, k & 1 ? 5 : 3, 4); }
  // the portal: two posts, a gilded arch board and an awning of stripes over the way in
  const fz = C + RW; m.box(C - 24, 0, fz - 2, 4, 56, 4, 2, 4); m.box(C + 20, 0, fz - 2, 4, 56, 4, 2, 4); m.box(C - 28, 56, fz - 2, 56, 12, 4, 2, 5); m.box(C - 24, 59, fz + 2, 48, 6, 1, 3, 4);
  for (let z = 0; z < 26; z++) for (let x = -24; x < 24; x++) m.set(C + x, 50 - Math.round(z * .5), fz + 2 + z, st(x / 48 * Math.PI * 2 * 3 + 50), 4);
  for (const x of [C - 24, C + 23]) m.box(x, 0, fz + 26, 2, 38, 2, 4, 3);
});
// a circus wagon: a living van on wheels in the colours of the show (the caravan of the circus)
I('circus_wagon', 'Цирковой фургон', 'Circus wagon', 'town', '🚃', [40, 48, 84], [K.Co('#e43b44'), K.D('#fee761'), K.W('#6a4a30'), K.Wh('#2a2a30'), K.G('#bfe3f5')], m => {
  for (const z of [14, 66]) for (const x of [0, 36]) { m.cyl(10, x, z, 10, 4, 3, 2, 'x'); m.cyl(10, x, z, 4, 4, 1, 5, 'x'); }   // the wheels
  m.box(2, 8, 4, 36, 30, 76, 0, 4); m.box(2, 8, 4, 36, 3, 76, 1, 5); m.box(2, 34, 4, 36, 4, 76, 1, 5);   // the box, bands of gold
  for (let z = 4; z < 80; z++) { const h = Math.round(5 * Math.sin((z - 4) / 76 * Math.PI)); m.box(2, 38, z, 36, 2 + h, 1, 2, 3); }   // a rounded roof
  for (const z of [16, 40, 60]) { m.box(1, 20, z, 1, 10, 10, 4, 5); m.box(38, 20, z, 1, 10, 10, 4, 5); }   // windows
  m.box(14, 8, 3, 12, 24, 1, 2, 4); m.box(16, 4, 0, 8, 4, 3, 2, 3);   // the door at the back and its step
  m.box(18, 4, 80, 4, 4, 4, 3, 3);   // the hitch in front (+z: the way a towed unit faces, 74_town.js)
});
// a post box on the street (79_post.js): a round pillar on a dark foot with a domed cap, the slot for the letters and the plate with the
// collection times under it on its front. The game paints the body in the post colour of the town's culture (slot 0)
I('post_box', 'Почтовый ящик на улице', 'Post box', 'town', '📮', [10, 30, 10], [K.Co('#d8312c'), K.D('#1b1b1f'), K.Pa('#f4f1ea')], m => {
  m.fn(0, 0, 0, 10, 30, 10, (i, j, k) => {
    const d = Math.hypot(i - 4.5, k - 4.5), r = j < 2 ? 4.9 : j < 26 ? 4.4 : j < 28 ? 4.9 : 4.9 - (j - 27) * 1.4;
    if (d > r) return null;
    if (j < 2) return [1, 3];                                       // the foot
    if (j >= 26 && j < 28) return [0, 2];                           // the rim of the cap
    if (k >= 8 && Math.abs(i - 4.5) < 2.6 && j === 21) return [1, 5];   // the slot
    if (k >= 8 && Math.abs(i - 4.5) < 2 && j >= 14 && j <= 17) return [2, 3];   // the plate with the times
    return [0, j > 26 ? 4 : 3];
  });
});

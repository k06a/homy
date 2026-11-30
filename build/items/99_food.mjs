import { I, K, ring, blob, leaf } from './82_kit.mjs';

// ---------- food: the goods of a supermarket, by department ----------
// One line is one product; the shapes come from a few families (round things, sticks, packs, cartons, bags, turned bottles, cans
// and jars, trays). Every product is a catalog item of the "Food" section and at the same time the stock of the shops:
// FOODS[department] lists the items the shelves, chillers, crates and counters of a venue are filled with (src/game/48_stock.js).
// Departments: fr fruit, vg vegetables, bk bakery, da dairy, mt meat, fi fish, fz frozen, ic ice cream, dr drinks, sw sweets, sn snacks,
// cn cans and sauces, dy dry goods. An entry is [id, how many may lie on top of each other].
export const FOODS = { bk: [['croissant', 1], ['pretzel', 3]] };
const SHELF = { fr: 'ffruit', vg: 'fveg', bk: 'fbake', da: 'fdairy', mt: 'fmeat', fi: 'fmeat', fz: 'ffroz', ic: 'ffroz', dr: 'fdrink', sw: 'fsweet', sn: 'fsweet', cn: 'fcan', dy: 'fdry' };
// colours of a product → its recolourable parts; a letter in front of the colour picks the material: g glass, m metal, l leaves
const MATS = { g: 'glass', m: 'metal', l: 'leaves' };
const sl = a => a.map((c, i) => [K.B, K.A, K.D, K.U][i](c[0] === '#' ? c : c.slice(1), MATS[c[0]]));
// P(department, id, name, English name, emoji, [w, h, d] of the product itself, colours, draw(m, x, z, w, h, d), stack)
// The item takes whole cells (4 voxels); the product is drawn in their middle, at (x, 0, z).
const P = (dp, id, ru, en, e, [w, h, d], cols, draw, st) => {
  (FOODS[dp] || (FOODS[dp] = [])).push([id, st || 1]);
  I(id, ru, en, SHELF[dp], e, [Math.ceil(w / 4) * 4, h, Math.ceil(d / 4) * 4], sl(cols), m => draw(m, (m.W - w) >> 1, (m.D - d) >> 1, w, h, d));
};
// a turned product (bottle, can, jar, tub): the profile gives the size; layers l0..l1 carry the label (slot 1), the top `cap` layers are the lid (slot 2)
const L = (dp, id, ru, en, e, prof, cols, l0, l1, cap = 1, st) => {
  const w = Math.max(...[...prof].map(c => parseInt(c, 36)));
  P(dp, id, ru, en, e, [w, prof.length, w], cols, (m, x, z) => m.lathe(x + w / 2, 0, z + w / 2, prof, i => [i >= prof.length - cap ? 2 : i >= l0 && i < l1 ? 1 : 0, 4]), st);
};

// --- families ---
// round: an ellipsoid on the floor. top: 1 a stalk, 2 a tuft of leaves, 3 a calyx set into the top (slot 1); f(x, y, z) — its own colouring
const ball = (top, f) => (m, x, z, w, h, d) => {
  const b = h - (top === 1 ? 1 : top === 2 ? 2 : 0), cx = x + (w - 1 >> 1), cz = z + (d - 1 >> 1);
  blob(m, [x + w / 2, b / 2, z + d / 2], [w * .56, b * .56, d * .56], 0, f || ((i, j) => [0, j === 0 && b > 2 ? 3 : j === b - 1 ? 5 : 4]));
  if (top === 1) m.set(cx, b, cz, 1, 3); else if (top === 2) { m.set(cx, b, cz, 1, 4); m.set(cx, b + 1, cz, 1, 5); if (w > 3) { m.set(cx + 1, b, cz, 1, 5); m.set(cx, b, cz + 1, 1, 3); } } else if (top === 3) m.set(cx, b - 1, cz, 1, 4);
};
// a dome (buns, muffin tops): the upper half of an ellipsoid standing on y
const dome = (m, x, y, z, w, h, d, s, f) => blob(m, [x + w / 2, y, z + d / 2], [w * .56, h * 1.05, d * .56], 0, (i, j, k) => j < y ? null : f ? f(i, j, k) : [s, j === y + h - 1 ? 5 : 4]);
// long things lying along x: t(u) — the thickness along the length (u = 0..1), c(u, i) → [slot, shade]
const stick = (t, c) => (m, x, z, w, h, d) => {
  for (let i = 0; i < w; i++) { const u = w > 1 ? i / (w - 1) : 0, n = Math.max(1, Math.round(h * (t ? t(u) : 1))), s = c ? c(u, i) : [0, 4]; m.cyl(n / 2, x + i, z + ((d - n) >> 1) + n / 2, n * .465, 1, s[0], s[1], 'x'); }
};
// a pack: slot 0 with a label band (slot 1) from y0 to y1 and, if asked, a lid of `lid` layers (slot 2)
const pack = (y0, y1, lid) => (m, x, z, w, h, d) => { m.box(x, 0, z, w, h, d, 0); if (y1 > y0) m.box(x, y0, z, w, y1 - y0, d, 1); if (lid) m.box(x, h - lid, z, w, lid, d, 2); };
// a carton with a gable top
const carton = (m, x, z, w, h, d) => { m.box(x, 0, z, w, h - 2, d, 0); m.box(x, 1, z, w, h - 4, d, 1); m.box(x, h - 2, z + 1, w, 1, d - 2, 0, 5); m.box(x, h - 1, z + (d >> 1), w, 1, 1, 0, 6); };
// a pillow bag standing upright: the label between y0 and y1, a crimped top
const bag = (y0, y1) => (m, x, z, w, h, d) => { m.box(x, 0, z, w, h - 2, d, 0); if (y1 > y0) m.box(x, y0, z, w, y1 - y0, d, 1); m.box(x, h - 2, z + (d > 2 ? 1 : 0), w, 1, d > 2 ? d - 2 : d, 0, 5); m.box(x, h - 1, z + (d - 1 >> 1), w, 1, 1, 0, 6); };
// a foam tray with something on it: f(i, k) → [slot, shade] | null for the layer above the tray
const tray = f => (m, x, z, w, h, d) => { m.box(x, 0, z, w, 1, d, 0); m.fn(x, 1, z, w, h - 1, d, (i, j, k) => f(i, k, j)); };
// a punnet of berries: lf — every lf-th berry of the top has a leaf (slot 2)
const punnet = lf => (m, x, z, w, h, d) => { m.box(x, 0, z, w, 1, d, 1); m.fn(x, 1, z, w, h - 1, d, (i, j, k) => j < h - 2 || (i + k) % 2 ? lf && j === h - 2 && (i * 3 + k * 5) % lf === 0 ? [2, 4] : [0, 3 + (i * 3 + k * 5 + j) % 3] : null); };
// a round flat thing: f(a, b, dist) → [slot, shade] | null per layer j
const disc = (r0, f) => (m, x, z, w, h, d) => { for (let j = 0; j < h; j++) ring(m, x + w / 2, z + d / 2, r0, w / 2 + .05, j, 1, (a, b, q) => f ? f(a, b, q, j) : [0, 4]); };
// a fish lying on its side
const fish = (m, x, z) => m.fn(x, 0, z, 8, 2, 3, (i, j, k) => {
  const body = i < 6 && (k === 1 || (i >= 1 && i <= 4)), tail = i >= 6 && (i === 6 ? k === 1 : k !== 1);
  if (!(body || tail) || (j && !(i >= 1 && i <= 4 && k === 1))) return null;
  return [i === 1 && j ? 1 : 0, tail ? 3 : 4 + (i % 2)];
});
// an ice cream on a stick: stripes of slot 0 and slot 2
const lolly = n => (m, x, z) => { m.box(x + 1, 0, z, 1, 2, 1, 1); m.fn(x, 2, z, 3, 4, 1, (i, j) => [n && (j / n | 0) % 2 ? 2 : 0, 4]); };
const G = '#3e8948', GL = '#63a84d', BR = '#6b4a2e', WH = '#f4f1ea', RD = '#d8443c', YL = '#f6d24a', OR = '#f29a2a', ST = 'm#c9ccd2';

// the thin board between two tiers of low products (not in the catalog)
I('shelf_board', 'Полка', 'Shelf', 'town', '', [4, 1, 4], [K.B('#f4f4f0')], m => m.box(0, 0, 0, 4, 1, 4, 0));

// a store shelf: three boards for the goods (the grocery of the home street stands its food on them, see 46_shop.js)
I('shop_shelf', 'Торговый стеллаж', 'Store shelf', 'shelf', '🛒', [28, 34, 8], [K.M('#e4e6ea'), K.A('#d8443c')], m => { m.box(0, 0, 0, 28, 34, 1, 0, 3); m.box(0, 0, 0, 28, 2, 8, 0); for (const y of [11, 22, 33]) m.box(0, y, 0, 28, 1, 8, 0, 5); for (const y of [1, 11, 22]) m.box(0, y, 7, 28, 1, 1, 1); });

// --- fruit and berries ---
P('fr', 'f_apple', 'Яблоко', 'Apple', '🍎', [3, 4, 3], [RD, BR], ball(1));
P('fr', 'f_pear', 'Груша', 'Pear', '🍐', [3, 5, 3], ['#c8d048', BR], (m, x, z) => { ball()(m, x, z, 3, 3, 3); m.set(x + 1, 3, z + 1, 0, 5); m.set(x + 1, 4, z + 1, 1, 3); });
P('fr', 'f_orange', 'Апельсин', 'Orange', '🍊', [3, 3, 3], [OR, G], ball(3));
P('fr', 'f_lemon', 'Лимон', 'Lemon', '🍋', [4, 3, 3], [YL], ball());
P('fr', 'f_banana', 'Бананы', 'Bananas', '🍌', [6, 3, 3], [YL, BR], (m, x, z) => { m.fn(x, 0, z, 6, 2, 3, (i, j, k) => j === (i === 0 || i === 5 ? 1 : 0) ? [0, 4 + (k % 2)] : null); m.set(x, 2, z + 1, 1, 3); m.set(x + 5, 1, z + 1, 1, 2); });
P('fr', 'f_grapes', 'Виноград', 'Grapes', '🍇', [4, 4, 3], ['#68386c', BR], ball(1, (i, j, k) => [0, 2 + (i + j + k) % 2 * 3]));
P('fr', 'f_watermelon', 'Арбуз', 'Watermelon', '🍉', [6, 6, 7], [G, '#265c42'], ball(0, i => [i & 1, 4]));
P('fr', 'f_melon', 'Дыня', 'Melon', '🍈', [5, 5, 6], ['#e8c46a', '#caa470'], ball(0, (i, j, k) => [(i + k) % 3 ? 0 : 1, 4]));
P('fr', 'f_pineapple', 'Ананас', 'Pineapple', '🍍', [4, 8, 4], ['#d8a038', G], (m, x, z) => { ball(0, (i, j, k) => [0, 3 + (i + j + k) % 2 * 2])(m, x, z, 4, 5, 4); m.box(x + 1, 5, z + 1, 2, 2, 2, 1, 4); m.set(x + 1, 7, z + 1, 1, 5); m.set(x + 2, 7, z + 2, 1, 5); m.set(x, 6, z + 1, 1, 3); m.set(x + 3, 6, z + 2, 1, 3); });
P('fr', 'f_peach', 'Персик', 'Peach', '🍑', [3, 3, 3], ['#f7a072', '#e8704a'], ball(0, (i, j, k) => [i > k ? 1 : 0, 4]));
P('fr', 'f_mango', 'Манго', 'Mango', '🥭', [4, 3, 3], ['#f0a030', '#d8443c'], ball(0, (i, j) => [j > 1 ? 1 : 0, 4]));
P('fr', 'f_pomegranate', 'Гранат', 'Pomegranate', '🔴', [3, 4, 3], ['#b8372c', '#8f2d2d'], ball(1));
P('fr', 'f_coconut', 'Кокос', 'Coconut', '🥥', [4, 4, 4], ['#6b4a2e'], ball(0, (i, j, k) => [0, 3 + (i * 3 + j + k * 5) % 3]));
P('fr', 'f_kiwi', 'Киви', 'Kiwi', '🥝', [3, 2, 2], ['#8a6a3a'], ball());
P('fr', 'f_avocado', 'Авокадо', 'Avocado', '🥑', [3, 4, 3], ['#2f5a34'], (m, x, z) => { ball()(m, x, z, 3, 3, 3); m.set(x + 1, 3, z + 1, 0, 3); });
P('fr', 'f_persimmon', 'Хурма', 'Persimmon', '🟠', [3, 3, 3], ['#f08a2a', G], ball(3));
P('fr', 'f_strawberry', 'Клубника', 'Strawberries', '🍓', [4, 3, 4], [RD, 'g#cfe8ee', G], punnet(4));
P('fr', 'f_cherry', 'Вишня', 'Cherries', '🍒', [4, 3, 4], ['#9a1f2c', 'g#cfe8ee', G], punnet(7));
P('fr', 'f_blueberry', 'Голубика', 'Blueberries', '🫐', [4, 3, 4], ['#3a4a8a', 'g#cfe8ee'], punnet(0));
P('fr', 'f_raspberry', 'Малина', 'Raspberries', '🍇', [4, 3, 4], ['#d8447a', 'g#cfe8ee'], punnet(0));

// --- vegetables and greens ---
P('vg', 'f_tomato', 'Помидор', 'Tomato', '🍅', [3, 3, 3], [RD, G], ball(3));
P('vg', 'f_cucumber', 'Огурец', 'Cucumber', '🥒', [5, 2, 2], ['#3e7a3a'], stick(0, (u, i) => [0, 3 + i % 2 * 2]));
P('vg', 'f_carrot', 'Морковь', 'Carrot', '🥕', [7, 2, 2], [OR, G], stick(u => u > .6 ? .5 : 1, (u, i) => i === 0 ? [1, 4] : [0, 4 + i % 2]));
P('vg', 'f_potato', 'Картофель', 'Potato', '🥔', [4, 3, 3], ['#c9a26e'], ball(0, (i, j, k) => [0, (i * 5 + j * 3 + k * 7) % 5 ? 4 : 2]));
P('vg', 'f_onion', 'Лук', 'Onion', '🧅', [3, 4, 3], ['#d9a25e', '#b8743a'], ball(1));
P('vg', 'f_garlic', 'Чеснок', 'Garlic', '🧄', [3, 4, 3], ['#f1ece2', '#d8c8a8'], ball(1));
P('vg', 'f_cabbage', 'Капуста', 'Cabbage', '🥬', [5, 5, 5], ['#b8d878', '#8fc84a'], ball(0, (i, j, k) => [(i + j * 2 + k) % 3 ? 0 : 1, 4]));
P('vg', 'f_lettuce', 'Салат', 'Lettuce', '🥬', [5, 4, 5], ['l#7ab84a'], (m, x, z) => leaf(m, x + 2.5, 2, z + 2.5, 2.7, 2.2, 2.7, 0));
P('vg', 'f_broccoli', 'Брокколи', 'Broccoli', '🥦', [4, 5, 4], ['l#3e8948', '#8fc84a'], (m, x, z) => { m.box(x + 1, 0, z + 1, 2, 2, 2, 1); leaf(m, x + 2, 3.5, z + 2, 2.2, 1.7, 2.2, 0); });
P('vg', 'f_cauliflower', 'Цветная капуста', 'Cauliflower', '🥦', [5, 4, 5], ['#f1ece2', GL], ball(0, (i, j, k) => j < 2 && (i % 4 === 0 || k % 4 === 0) ? [1, 4] : [0, 4 + (i + k) % 2]));
P('vg', 'f_pepper', 'Сладкий перец', 'Bell pepper', '🫑', [3, 4, 3], ['#e8b020', G], ball(1));
P('vg', 'f_eggplant', 'Баклажан', 'Eggplant', '🍆', [6, 3, 3], ['#4a2a5a', G], stick(u => u < .2 ? .6 : 1, (u, i) => i === 0 ? [1, 4] : [0, 4]));
P('vg', 'f_zucchini', 'Кабачок', 'Zucchini', '🥒', [6, 2, 2], ['#a8c860', G], stick(0, (u, i) => i === 0 ? [1, 3] : [0, 4 + i % 2]));
P('vg', 'f_pumpkin', 'Тыква', 'Pumpkin', '🎃', [7, 5, 7], ['#f08a2a', BR], ball(1, i => [0, i % 2 ? 4 : 5]));
P('vg', 'f_corn', 'Кукуруза', 'Corn', '🌽', [6, 2, 2], [YL, GL], stick(0, (u, i) => i < 2 ? [1, 4] : [0, 4 + i % 2]));
P('vg', 'f_beet', 'Свёкла', 'Beetroot', '🟣', [3, 5, 3], ['#7a1f4a', G], ball(2));
P('vg', 'f_radish', 'Редис', 'Radishes', '🌱', [4, 3, 3], ['#e04a7a', G], (m, x, z) => { m.box(x, 0, z, 2, 2, 2, 0); m.box(x + 2, 0, z + 1, 2, 2, 2, 0, 5); m.box(x + 1, 2, z + 1, 2, 1, 1, 1); });
P('vg', 'f_mushroom', 'Шампиньоны', 'Mushrooms', '🍄', [3, 3, 3], ['#e8dcc8', '#f4f1ea'], (m, x, z) => { m.set(x + 1, 0, z + 1, 1); m.box(x, 1, z, 3, 1, 3, 0); m.set(x + 1, 2, z + 1, 0, 5); });
P('vg', 'f_scallion', 'Зелёный лук', 'Spring onions', '🌿', [7, 1, 2], ['#f1ece2', GL], (m, x, z) => m.fn(x, 0, z, 7, 1, 2, i => [i < 2 ? 0 : 1, i < 2 ? 5 : 3 + i % 2]));
P('vg', 'f_herbs', 'Зелень', 'Herbs', '🌿', [3, 5, 3], ['l#4f9a3c', GL], (m, x, z) => { m.box(x + 1, 0, z + 1, 1, 2, 1, 1); leaf(m, x + 1.5, 3.5, z + 1.5, 1.6, 1.6, 1.6, 0); });

// --- bread and pastry ---
P('bk', 'f_loaf', 'Батон', 'Loaf', '🍞', [7, 3, 4], ['#d9a25e'], ball(0, (i, j) => [0, j === 2 ? (i % 2 ? 6 : 3) : j ? 4 : 3]));
P('bk', 'f_rye', 'Ржаной хлеб', 'Rye bread', '🍞', [6, 4, 3], ['#7a4a2a'], (m, x, z) => { m.box(x, 0, z, 6, 3, 3, 0); m.box(x, 3, z + 1, 6, 1, 1, 0, 3); m.box(x, 3, z, 6, 1, 3, 0, 3); m.del(x, 3, z, 1, 1, 3); m.del(x + 5, 3, z, 1, 1, 3); });
P('bk', 'f_baguette', 'Багет', 'Baguette', '🥖', [10, 2, 2], ['#d9a25e'], stick(u => u < .08 || u > .92 ? .5 : 1, (u, i) => [0, i % 3 === 1 ? 6 : 4]));
P('bk', 'f_bun', 'Булочка', 'Bun', '🥯', [3, 2, 3], ['#d89a4a'], (m, x, z) => dome(m, x, 0, z, 3, 2, 3, 0));
P('bk', 'f_bagel', 'Бублик', 'Bagel', '🥯', [4, 1, 4], ['#c98a4a'], disc(.8, a => [0, 4 + a % 2]), 4);
P('bk', 'f_donut', 'Пончик', 'Donut', '🍩', [4, 2, 4], ['#d89a4a', '#f77bba'], disc(.8, (a, b, q, j) => [j, j && (a * 3 + b) % 4 === 0 ? 6 : 4]), 2);
P('bk', 'f_muffin', 'Маффин', 'Muffin', '🧁', [3, 4, 3], ['#8a5a36', '#f1ece2'], (m, x, z) => { m.fn(x, 0, z, 3, 2, 3, i => [1, 4 + i % 2]); dome(m, x, 2, z, 3, 2, 3, 0); });
P('bk', 'f_pie', 'Пирог', 'Pie', '🥧', [6, 2, 6], ['#d9a25e', '#b8372c'], disc(0, (a, b, q, j) => j ? q > 2.4 ? null : [(a + b) % 2, 5] : [0, 4]));
P('bk', 'f_toast', 'Тостовый хлеб', 'Sliced bread', '🍞', [4, 4, 6], ['#f0dcb0', '#3a7fa8'], (m, x, z) => { m.fn(x, 0, z, 4, 4, 6, (i, j, k) => k === 5 ? [1, 4] : [0, k % 2 ? 4 : 5]); m.del(x, 3, z, 1, 1, 6); m.del(x + 3, 3, z, 1, 1, 6); });
P('bk', 'f_flatbread', 'Лепёшка', 'Flatbread', '🫓', [6, 1, 6], ['#e8c48a'], disc(0, (a, b) => [0, (a * 3 + b * 5) % 4 ? 5 : 3]), 4);
P('bk', 'f_cinnamon', 'Булочка с корицей', 'Cinnamon roll', '🥮', [4, 2, 4], ['#d9a25e', '#7a4a2a'], disc(0, (a, b, q, j) => [q > .8 && q < 1.6 ? 1 : 0, j ? 5 : 4]));
P('bk', 'f_roll', 'Рулет', 'Swiss roll', '🍥', [6, 3, 3], ['#e8c48a', '#f7b8d0'], (m, x, z) => m.fn(x, 0, z, 6, 3, 3, (i, j, k) => (i === 0 || i === 5) && (j === 1 || k === 1) ? [1, 4] : [0, j === 2 ? 5 : 4]));

// --- dairy and eggs ---
P('da', 'f_milk', 'Молоко', 'Milk', '🥛', [3, 7, 3], [WH, '#3a7fa8'], carton);
L('da', 'f_milk_bottle', 'Бутылка молока', 'Milk bottle', '🍼', '3333311', [WH, WH, '#3a7fa8'], 0, 0);
P('da', 'f_kefir', 'Кефир', 'Kefir', '🥛', [3, 7, 3], [WH, GL], carton);
P('da', 'f_cream', 'Сливки', 'Cream', '🥛', [3, 5, 3], ['#f7e8c8', RD], carton);
L('da', 'f_yogurt', 'Йогурт', 'Yogurt', '🥣', '222', [WH, '#f77bba', ST], 0, 2, 1, 2);
L('da', 'f_sour_cream', 'Сметана', 'Sour cream', '🥣', '333', [WH, '#7ac8c0', WH], 1, 2, 1, 2);
P('da', 'f_curd', 'Творог', 'Cottage cheese', '🧀', [4, 2, 3], [WH, '#3a7fa8'], pack(0, 1), 3);
P('da', 'f_butter', 'Масло сливочное', 'Butter', '🧈', [4, 2, 2], ['#f2d24a', WH], pack(0, 1), 3);
P('da', 'f_cheese', 'Сыр', 'Cheese', '🧀', [5, 3, 4], ['#f2c84a', '#d8a030'], (m, x, z) => m.fn(x, 0, z, 5, 3, 4, (i, j, k) => Math.abs(k - 1.5) <= (i + 1) * .5 ? [(i * 3 + j * 5 + k * 7) % 6 ? 0 : 1, 4] : null));
P('da', 'f_cheese_wheel', 'Головка сыра', 'Cheese wheel', '🧀', [6, 3, 6], ['#b8372c', '#f2c84a'], (m, x, z) => { m.cyl(x + 3, 0, z + 3, 3, 3, 0); m.cyl(x + 3, 1, z + 3, 2.2, 1, 1); m.del(x + 3, 0, z + 3, 3, 3, 3); }, 2);
L('da', 'f_camembert', 'Камамбер', 'Camembert', '🧀', '44', ['#e8d9b0', WH, WH], 0, 0, 1, 3);
P('da', 'f_eggs', 'Яйца', 'Eggs', '🥚', [6, 3, 4], ['#b8b0a0', '#f7ecd8'], (m, x, z) => { m.box(x, 0, z, 6, 1, 4, 0); for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) m.box(x + i * 2, 1, z + k * 2 + 1, 1, 2, 1, 1, 4 + (i + k) % 2); });
L('da', 'f_condensed', 'Сгущёнка', 'Condensed milk', '🥫', '333', [ST, '#3a7fa8', ST], 0, 2, 1, 3);

// --- meat ---
P('mt', 'f_steak', 'Стейк', 'Steak', '🥩', [5, 2, 4], [WH, '#b8372c', '#f0d8d0'], tray((i, k) => i > 0 && i < 4 && k > 0 && k < 3 ? [i === 1 ? 2 : 1, 4] : null), 2);
P('mt', 'f_mince', 'Фарш', 'Minced meat', '🥩', [5, 2, 4], [WH, '#d86a5a'], tray((i, k) => i > 0 && i < 4 && k > 0 && k < 3 ? [1, 3 + (i + k) % 2 * 2] : null), 2);
P('mt', 'f_chicken', 'Курица', 'Whole chicken', '🍗', [5, 4, 6], ['#f0d0a8'], (m, x, z) => { ball()(m, x, z, 5, 3, 6); m.box(x, 1, z + 1, 1, 1, 2, 0, 3); m.box(x + 4, 1, z + 1, 1, 1, 2, 0, 3); m.set(x + 1, 3, z + 4, 0, 5); m.set(x + 3, 3, z + 4, 0, 5); });
P('mt', 'f_drumsticks', 'Куриные ножки', 'Chicken legs', '🍗', [5, 2, 4], [WH, '#f0c8a0', '#f4f1ea'], tray((i, k) => k % 2 ? null : i > 0 && i < 4 ? [i === 3 ? 2 : 1, i === 1 ? 5 : 4] : null), 2);
P('mt', 'f_sausages', 'Сосиски', 'Sausages', '🌭', [5, 2, 4], [WH, '#d8705a'], tray((i, k) => i > 0 && i < 4 ? [1, 4 + k % 2] : null), 2);
P('mt', 'f_meatballs', 'Тефтели', 'Meatballs', '🧆', [5, 2, 4], [WH, '#8a4a2a'], tray((i, k) => i % 2 && k % 2 === 0 ? [1, 4 + (i + k) % 3] : null), 2);
P('mt', 'f_bacon', 'Бекон', 'Bacon', '🥓', [5, 1, 4], ['#b8372c', '#f0d8d0'], (m, x, z) => m.fn(x, 0, z, 5, 1, 4, (i, j, k) => [k % 2, 4]), 4);
P('mt', 'f_ribs', 'Рёбрышки', 'Ribs', '🍖', [6, 2, 4], ['#a8483a', '#f1ece2'], (m, x, z) => { m.box(x, 0, z, 6, 1, 4, 0); for (let i = 0; i < 6; i += 2) m.box(x + i, 1, z, 1, 1, 4, 0, 5); for (let i = 1; i < 6; i += 2) { m.set(x + i, 0, z, 1); m.set(x + i, 0, z + 3, 1); } });
P('mt', 'f_ham', 'Окорок', 'Ham', '🍖', [6, 3, 3], ['#e88a7a', '#f1ece2'], stick(u => u > .7 ? .4 : 1, (u, i) => i === 5 ? [1, 5] : [0, i === 0 ? 5 : 4]));
P('mt', 'f_salami', 'Салями', 'Salami', '🥓', [7, 2, 2], ['#8f2d2d', '#f1ece2'], stick(0, (u, i) => i === 0 || i === 6 ? [1, 4] : [0, i % 3 ? 4 : 5]));
P('mt', 'f_bologna', 'Варёная колбаса', 'Bologna', '🥩', [6, 3, 3], ['#f0a8a0', '#b8372c'], stick(0, (u, i) => i === 0 || i === 5 ? [1, 4] : [0, 4]));

// --- fish and seafood ---
P('fi', 'f_fish', 'Свежая рыба', 'Fresh fish', '🐟', [8, 2, 3], ['m#a8b8c8', '#1c1c22'], fish, 2);
P('fi', 'f_smoked_fish', 'Копчёная рыба', 'Smoked fish', '🐟', [8, 2, 3], ['#c8963c', '#1c1c22'], fish, 2);
P('fi', 'f_salmon', 'Стейк лосося', 'Salmon steak', '🍣', [5, 2, 4], [WH, '#f08a5a', '#f7c8b0'], tray((i, k) => i > 0 && i < 4 && k > 0 && k < 3 ? [i === 2 ? 2 : 1, 4] : null), 2);
P('fi', 'f_fillet', 'Филе рыбы', 'Fish fillet', '🐟', [5, 2, 4], [WH, '#f4e0d8'], tray((i, k) => k > 0 && k < 3 ? [1, 4 + i % 2] : null), 2);
P('fi', 'f_shrimp', 'Креветки', 'Shrimp', '🦐', [5, 2, 4], [WH, '#f7a08a'], tray((i, k) => (i + k) % 2 ? [1, 3 + (i * 3 + k) % 3] : null), 2);
P('fi', 'f_crab', 'Краб', 'Crab', '🦀', [6, 2, 5], ['#d8443c', '#1c1c22'], (m, x, z) => { m.box(x + 1, 0, z, 4, 2, 3, 0); m.box(x, 0, z + 3, 1, 1, 2, 0, 5); m.box(x + 5, 0, z + 3, 1, 1, 2, 0, 5); m.set(x, 0, z + 1, 0, 3); m.set(x + 5, 0, z + 1, 0, 3); m.set(x + 2, 1, z + 3, 1); m.set(x + 3, 1, z + 3, 1); m.box(x + 2, 0, z + 3, 2, 1, 1, 0, 3); });
P('fi', 'f_mussels', 'Мидии', 'Mussels', '🦪', [5, 2, 4], [WH, '#2a3040'], tray((i, k) => (i * 3 + k * 5) % 4 ? [1, 2 + (i + k * 2) % 4] : null), 2);
L('fi', 'f_caviar', 'Икра', 'Caviar', '🥫', '33', ['m#e8c46a', '#d8443c', '#1c1c22'], 0, 0, 1, 4);

// --- frozen food and ice cream ---
P('fz', 'f_frozen_pizza', 'Замороженная пицца', 'Frozen pizza', '🍕', [6, 1, 6], ['#3a5fa8', '#f2c84a', RD], (m, x, z) => m.fn(x, 0, z, 6, 1, 6, (i, j, k) => Math.hypot(i - 2.5, k - 2.5) < 2.4 ? [(i * 3 + k * 5) % 4 ? 1 : 2, 4] : [0, 4]), 5);
P('fz', 'f_dumplings', 'Пельмени', 'Dumplings', '🥟', [4, 6, 2], ['#3a7fa8', '#f1ece2'], bag(1, 3));
P('fz', 'f_frozen_veg', 'Замороженные овощи', 'Frozen vegetables', '🥦', [4, 6, 2], [GL, OR], bag(1, 3));
P('fz', 'f_frozen_berries', 'Замороженные ягоды', 'Frozen berries', '🍓', [4, 6, 2], ['#f1ece2', '#9a1f5a'], bag(1, 3));
P('fz', 'f_fries', 'Картофель фри', 'French fries', '🍟', [4, 6, 2], [RD, YL], bag(1, 3));
P('fz', 'f_fish_fingers', 'Рыбные палочки', 'Fish fingers', '🐟', [5, 2, 3], ['#31506a', '#e8a04a'], pack(0, 1), 3);
P('fz', 'f_nuggets', 'Наггетсы', 'Nuggets', '🍗', [5, 2, 3], ['#e8862a', '#f6d24a'], pack(0, 1), 3);
P('fz', 'f_ice', 'Лёд', 'Ice', '🧊', [4, 6, 3], ['g#cfe8f4', '#3a7fa8'], bag(2, 3));
L('ic', 'f_ice_cream', 'Мороженое', 'Ice cream', '🍨', '444', [WH, '#f77bba', '#8a5a36'], 0, 2, 1, 2);
L('ic', 'f_sorbet', 'Сорбет', 'Sorbet', '🍧', '444', [WH, '#f2a030', '#e04a7a'], 0, 2, 1, 2);
L('ic', 'f_cone', 'Рожок мороженого', 'Ice cream cone', '🍦', '22222', ['#d9a25e', '#c98a4a', '#f7e8d0'], 1, 2, 2);
P('ic', 'f_ice_bar', 'Эскимо', 'Ice cream bar', '🍫', [3, 6, 1], ['#4a2a1a', '#e8c48a'], lolly(0));
P('ic', 'f_ice_lolly', 'Фруктовый лёд', 'Ice lolly', '🍭', [3, 6, 1], [RD, '#e8c48a', OR], lolly(1));

// --- drinks ---
L('dr', 'f_water', 'Вода', 'Water', '💧', '33333311', ['g#cfe8f4', '#3a7fa8', '#3a7fa8'], 2, 4);
L('dr', 'f_mineral', 'Минеральная вода', 'Mineral water', '🫧', '33333311', ['#5ab878', WH, WH], 2, 4);
L('dr', 'f_water_jug', 'Бутыль воды', 'Water jug', '🚰', '44444422', ['g#a8d8f0', WH, '#3a7fa8'], 2, 4);
L('dr', 'f_cola', 'Кола', 'Cola', '🥤', '33333311', ['#3a1f14', RD, RD], 2, 4);
L('dr', 'f_lemonade', 'Лимонад', 'Lemonade', '🍋', '33333311', ['#f0d850', GL, GL], 2, 4);
L('dr', 'f_kvass', 'Квас', 'Kvass', '🍺', '33333311', ['#6b3a1a', YL, YL], 2, 4);
L('dr', 'f_iced_tea', 'Холодный чай', 'Iced tea', '🧋', '33333311', ['#c8802a', GL, WH], 2, 4);
P('dr', 'f_juice', 'Сок', 'Juice', '🧃', [3, 7, 3], [OR, WH], carton);
P('dr', 'f_apple_juice', 'Яблочный сок', 'Apple juice', '🧃', [3, 7, 3], ['#8fc84a', YL], carton);
P('dr', 'f_tomato_juice', 'Томатный сок', 'Tomato juice', '🧃', [3, 7, 3], [RD, WH], carton);
L('dr', 'f_soda', 'Газировка', 'Soda', '🥤', '222', [RD, WH, ST], 1, 2, 1, 2);
L('dr', 'f_smoothie', 'Смузи', 'Smoothie', '🥤', '2222', ['#f08ab0', WH, WH], 1, 2);
L('dr', 'f_beer', 'Пиво', 'Beer', '🍺', '3333311', ['#6b3a1a', '#f1e0a8', 'm#e8c46a'], 1, 3);
L('dr', 'f_wine', 'Вино', 'Wine', '🍷', '333333111', ['#2a4a2a', '#f1ece2', '#8f2d2d'], 1, 4);
L('dr', 'f_champagne', 'Шампанское', 'Champagne', '🍾', '3333333111', ['#2a4a2a', '#e8c46a', 'm#e8c46a'], 2, 4, 3);
P('dr', 'f_tea', 'Чай', 'Tea', '🍵', [3, 4, 2], ['#3e8948', '#f1e0a8'], pack(1, 3));
L('dr', 'f_coffee', 'Кофе', 'Coffee', '☕', '3333', ['#4a2a1a', RD, '#1c1c22'], 1, 3);
P('dr', 'f_coffee_beans', 'Кофе в зёрнах', 'Coffee beans', '🫘', [3, 6, 2], ['#4a2a1a', '#e8c46a'], bag(1, 3));
L('dr', 'f_cocoa', 'Какао', 'Cocoa', '🍫', '3333', ['#f6d24a', '#6b3a1a', '#6b3a1a'], 1, 3);

// --- sweets ---
P('sw', 'f_chocolate', 'Шоколад', 'Chocolate', '🍫', [5, 1, 3], ['#8f2d2d', '#4a2a1a', '#e8c46a'], (m, x, z) => { m.box(x, 0, z, 5, 1, 3, 0); m.box(x, 0, z, 2, 1, 3, 1); m.box(x + 2, 0, z, 1, 1, 3, 2); }, 5);
P('sw', 'f_choc_box', 'Конфеты в коробке', 'Box of chocolates', '🎁', [5, 2, 5], [RD, '#e8c46a'], (m, x, z) => { m.box(x, 0, z, 5, 2, 5, 0); m.box(x + 2, 0, z, 1, 2, 5, 1); m.box(x, 0, z + 2, 5, 2, 1, 1); }, 3);
P('sw', 'f_candies', 'Конфеты', 'Candies', '🍬', [4, 6, 2], ['#e86ad8', YL], bag(1, 3));
P('sw', 'f_lollipop', 'Леденец', 'Lollipop', '🍭', [3, 6, 1], [RD, WH, WH], (m, x, z) => { m.box(x + 1, 0, z, 1, 3, 1, 1); m.fn(x, 3, z, 3, 3, 1, (i, j) => [(i + j) % 2 ? 0 : 2, 4]); });
P('sw', 'f_cookies', 'Печенье', 'Cookies', '🍪', [5, 2, 2], ['#3a5fa8', '#d9a25e'], stick(0, (u, i) => i < 1 ? [1, 4] : [0, i === 2 ? 6 : 4]), 2);
P('sw', 'f_gingerbread', 'Пряник', 'Gingerbread', '🍪', [4, 1, 4], ['#8a5a36', WH], disc(0, (a, b) => [(a * 3 + b * 5) % 5 ? 0 : 1, 4]), 3);
P('sw', 'f_wafers', 'Вафли', 'Wafers', '🧇', [4, 3, 3], ['#e8c48a', '#8a5a36'], (m, x, z) => m.fn(x, 0, z, 4, 3, 3, (i, j) => [j === 1 ? 1 : 0, 4 + i % 2]), 2);
P('sw', 'f_marshmallow', 'Зефир', 'Marshmallow', '☁️', [4, 6, 2], ['#f7b8d0', WH], bag(1, 3));
P('sw', 'f_gummies', 'Мармелад', 'Gummies', '🐻', [4, 6, 2], [RD, YL], bag(2, 4));
L('sw', 'f_choc_spread', 'Шоколадная паста', 'Chocolate spread', '🍫', '3333', ['#4a2a1a', WH, WH], 1, 2);
P('sw', 'f_halva', 'Халва', 'Halva', '🟫', [4, 2, 3], ['#c8b890', '#3e8948'], pack(0, 1), 3);
P('sw', 'f_snack_bar', 'Батончик', 'Snack bar', '🍫', [4, 1, 2], ['#e8862a', '#4a2a1a'], (m, x, z) => { m.box(x, 0, z, 4, 1, 2, 0); m.box(x + 1, 0, z, 1, 1, 2, 1); }, 6);
P('sw', 'f_eclair', 'Эклер', 'Eclair', '🥖', [4, 2, 2], ['#e8c48a', '#4a2a1a'], (m, x, z) => { m.box(x, 0, z, 4, 1, 2, 0); m.box(x, 1, z, 4, 1, 2, 1); });
// --- snacks ---
P('sn', 'f_chips', 'Чипсы', 'Chips', '🥔', [4, 7, 2], [YL, RD], bag(2, 4));
P('sn', 'f_popcorn', 'Попкорн', 'Popcorn', '🍿', [3, 5, 3], [RD, WH, '#f7ecc8'], (m, x, z) => { m.fn(x, 0, z, 3, 4, 3, (i, j, k) => [(i + k) % 2, 4]); m.fn(x, 4, z, 3, 1, 3, (i, j, k) => [2, 4 + (i + k) % 2]); });
P('sn', 'f_nuts', 'Орехи', 'Nuts', '🥜', [4, 6, 2], ['#8a5a36', '#e8c48a'], bag(1, 3));
P('sn', 'f_crackers', 'Крекеры', 'Crackers', '🍘', [4, 3, 3], ['#e8862a', '#f7ecc8'], pack(1, 2), 2);
P('sn', 'f_seeds', 'Семечки', 'Sunflower seeds', '🌻', [4, 6, 2], ['#1c1c22', YL], bag(2, 4));
P('sn', 'f_dried_fruit', 'Сухофрукты', 'Dried fruit', '🍑', [4, 6, 2], ['#f1e0a8', '#b8642a'], bag(1, 3));

// --- cans, jars and sauces ---
L('cn', 'f_peas', 'Зелёный горошек', 'Green peas', '🫛', '333', [ST, GL, ST], 0, 2, 1, 3);
L('cn', 'f_canned_corn', 'Кукуруза в банке', 'Canned corn', '🌽', '333', [ST, YL, ST], 0, 2, 1, 3);
L('cn', 'f_beans', 'Фасоль', 'Beans', '🫘', '333', [ST, '#a8483a', ST], 0, 2, 1, 3);
L('cn', 'f_stew', 'Тушёнка', 'Canned stew', '🥫', '333', [ST, '#6b4a2e', ST], 0, 2, 1, 3);
L('cn', 'f_soup', 'Суп в банке', 'Canned soup', '🥫', '3333', [RD, WH, ST], 0, 2, 1, 2);
L('cn', 'f_tomato_paste', 'Томатная паста', 'Tomato paste', '🥫', '222', [ST, RD, ST], 0, 2, 1, 3);
L('cn', 'f_tuna', 'Тунец', 'Tuna', '🐟', '33', [ST, '#3a5fa8', ST], 0, 1, 1, 5);
P('cn', 'f_sardines', 'Шпроты', 'Sardines', '🐟', [4, 1, 3], ['m#e8c46a', '#1c1c22'], (m, x, z) => { m.box(x, 0, z, 4, 1, 3, 0); m.box(x + 1, 0, z + 1, 2, 1, 1, 1); }, 6);
L('cn', 'f_pickles', 'Солёные огурцы', 'Pickles', '🥒', '33333', ['#5a8a3a', WH, ST], 2, 3);
L('cn', 'f_olives', 'Оливки', 'Olives', '🫒', '3333', ['#3a4a2a', YL, '#1c1c22'], 1, 2);
L('cn', 'f_jam', 'Варенье', 'Jam', '🍓', '3333', ['#9a1f2c', WH, RD], 1, 2);
L('cn', 'f_honey', 'Мёд', 'Honey', '🍯', '3333', ['#e8a020', WH, '#e8c46a'], 1, 2);
L('cn', 'f_peanut_butter', 'Арахисовая паста', 'Peanut butter', '🥜', '3333', ['#c8964a', RD, RD], 1, 3);
L('cn', 'f_mayonnaise', 'Майонез', 'Mayonnaise', '🥚', '3333', ['#f7f0d8', YL, '#3a5fa8'], 1, 2);
L('cn', 'f_baby_food', 'Детское пюре', 'Baby food', '🍼', '222', ['#f0a050', WH, WH], 1, 2, 1, 2);
L('cn', 'f_ketchup', 'Кетчуп', 'Ketchup', '🍅', '333331', [RD, WH, WH], 1, 3);
L('cn', 'f_mustard', 'Горчица', 'Mustard', '🌭', '33331', ['#e8b820', RD, RD], 1, 2);
L('cn', 'f_soy_sauce', 'Соевый соус', 'Soy sauce', '🍶', '3333311', ['#1c1410', RD, RD], 1, 3);
L('cn', 'f_sunflower_oil', 'Подсолнечное масло', 'Sunflower oil', '🌻', '33333311', ['#f2d040', YL, YL], 2, 4);
L('cn', 'f_olive_oil', 'Оливковое масло', 'Olive oil', '🫒', '33333311', ['#5a7a2a', '#f1e0a8', '#1c1c22'], 2, 4);

// --- dry goods ---
P('dy', 'f_flour', 'Мука', 'Flour', '🌾', [4, 5, 3], ['#f1ece2', '#3a7fa8'], pack(1, 3));
P('dy', 'f_sugar', 'Сахар', 'Sugar', '🍚', [4, 5, 3], ['#f4f1ea', RD], pack(1, 3));
P('dy', 'f_salt', 'Соль', 'Salt', '🧂', [3, 4, 2], ['#3a5fa8', WH], pack(1, 2));
P('dy', 'f_rice', 'Рис', 'Rice', '🍚', [4, 6, 2], ['#f7f4ec', GL], bag(1, 3));
P('dy', 'f_buckwheat', 'Гречка', 'Buckwheat', '🌾', [4, 6, 2], ['#8a5a36', YL], bag(1, 3));
P('dy', 'f_lentils', 'Чечевица', 'Lentils', '🫘', [4, 6, 2], ['#e8862a', WH], bag(1, 3));
P('dy', 'f_macaroni', 'Макароны', 'Macaroni', '🍝', [4, 6, 2], ['#f2d880', '#3a5fa8'], bag(2, 4));
P('dy', 'f_spaghetti', 'Спагетти', 'Spaghetti', '🍝', [2, 9, 2], ['#f2d880', RD], pack(3, 6));
P('dy', 'f_oatmeal', 'Овсянка', 'Oatmeal', '🥣', [4, 5, 2], ['#e8d9b0', RD], pack(1, 3));
P('dy', 'f_semolina', 'Манка', 'Semolina', '🥣', [4, 5, 2], ['#f4f1ea', YL], pack(1, 3));
P('dy', 'f_cornflakes', 'Кукурузные хлопья', 'Cornflakes', '🥣', [4, 7, 2], [YL, RD], pack(2, 5));
P('dy', 'f_muesli', 'Мюсли', 'Muesli', '🥣', [4, 7, 2], [GL, '#f1e0a8'], pack(2, 5));
L('dy', 'f_noodles', 'Лапша быстрого приготовления', 'Instant noodles', '🍜', '3333', [WH, RD, '#e8c46a'], 1, 3, 1, 2);
L('dy', 'f_spices', 'Специи', 'Spices', '🌶️', '222', ['#c8502a', WH, RD], 1, 2, 1, 2);
L('dy', 'f_baby_formula', 'Детская смесь', 'Baby formula', '🍼', '4444', ['#a8d8f0', WH, WH], 1, 3);

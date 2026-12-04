// ---------- materials (shared by house blocks and furniture slots; the ids are used in the shader and in the resource build) ----------
const MAT = {
  plain: 0, brick: 1, wood: 2, tile: 3, grass: 4, stone: 5, concrete: 6, metal: 7, glass: 8, water: 9, fabric: 10, roof: 11,
  dirt: 12, sand: 13, leaves: 14, glow: 15, marble: 16, leather: 17, screen: 18, siding: 19, books: 20, flame: 21, checker: 22, petal: 23, biolum: 24, lava: 25,
  neon: 27,   // a tube of a neon sign: dark glass by day, lit after sunset by the program of its block (19_neon.js); 26 is MAT_CLEAR below
  gmoss: 28,   // glowing moss, lichen and coral: a rigid crust that glows at night (terrain only; 26 is MAT_CLEAR below)
};
// the glass of a model (a vehicle window, a cabinet door) is drawn clear: a thin sheet one sees through, a rare glint (20_gl.js). A house window
// keeps MAT.glass, tinted and streaked like a thick pane. Only the shader sees this id: everything else asks for MAT.glass (62_items.js instColors)
const MAT_CLEAR = 26;
// smoke, ash and steam in the air (24_smoke.js): a translucent puff whose cover comes with the vertex. Only the shader sees this id: no block has it
const MAT_SMOKE = 29;
// materials the player can pick in the editor: [id, emoji, ru label, en label]
const MAT_UI = [
  [0, '⬜', 'Краска', 'Paint'], [2, '🪵', 'Дерево', 'Wood'], [19, '🏚️', 'Вагонка', 'Siding'], [1, '🧱', 'Кирпич', 'Brick'], [3, '🔲', 'Плитка', 'Tile'], [22, '🏁', 'Шашечки', 'Checker'],
  [5, '🪨', 'Камень', 'Stone'], [6, '🌫️', 'Бетон', 'Concrete'], [16, '🏛️', 'Мрамор', 'Marble'], [7, '🔩', 'Металл', 'Metal'], [10, '🧵', 'Ткань', 'Fabric'], [17, '🛋️', 'Кожа', 'Leather'],
  [8, '🪟', 'Стекло', 'Glass'], [15, '💡', 'Свет', 'Light'], [11, '🏠', 'Черепица', 'Roof tiles'], [4, '🌱', 'Трава', 'Grass'], [14, '🍃', 'Листва', 'Leaves'], [12, '🟫', 'Земля', 'Dirt'],
  [13, '🏖️', 'Песок', 'Sand'], [9, '💧', 'Вода', 'Water'], [20, '📚', 'Книги', 'Books'], [23, '🌸', 'Лепестки', 'Petals'],
];
// in the game the label follows the language (the resource build reads this file too, and trk is not defined there)
if (typeof trk !== 'undefined') for (const u of MAT_UI) u[2] = trk(u[2], u[3]);

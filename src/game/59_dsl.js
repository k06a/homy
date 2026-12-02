// ---------- catalog items: the generator ----------
// A catalog item is not stored as voxels: the bundle carries its description (build/items/*.mjs, a few boxes and cylinders)
// and the model is drawn from it when the game starts. The same code runs in the build (build/dsl.mjs) to check the items.
// The drawing calls are described in build/dsl.mjs. Needs MAT, ITEM_EN and SLOT_EN.
// The catalog is a tree: section → shelf → item. An item names its shelf (meta.cat); a shelf belongs to one section.
// [section, emoji, name, [[shelf, name], …]]. The last section (town: street life) is not shown in the catalog.
const CAT_TREE = [
  ['living', '🛋️', tr('Гостиная', 'Living room'), [['sofa', tr('Диваны', 'Sofas')], ['seat', tr('Кресла и пуфы', 'Armchairs and poufs')], ['ltable', tr('Столики', 'Small tables')], ['shelf', tr('Шкафы и полки', 'Cabinets and shelves')], ['media', tr('ТВ и техника', 'TV and devices')], ['rug', tr('Ковры', 'Rugs')], ['heat', tr('Камины и климат', 'Fireplaces and climate')], ['hall', tr('Прихожая', 'Hallway')]]],
  ['bed', '🛏️', tr('Спальня', 'Bedroom'), [['beds', tr('Кровати', 'Beds')], ['bstore', tr('Шкафы и комоды', 'Wardrobes and dressers')], ['mirror', tr('Зеркала', 'Mirrors')], ['curtain', tr('Шторы и ширмы', 'Curtains and screens')]]],
  ['kids', '🧸', tr('Детская', 'Kids’ room'), [['baby', tr('Малышам', 'Baby')], ['toys', tr('Игрушки', 'Toys')], ['play', tr('Площадка', 'Playground')]]],
  ['office', '💼', tr('Кабинет', 'Study'), [['desks', tr('Столы и стулья', 'Tables and chairs')], ['tech', tr('Техника', 'Appliances')], ['books', tr('Книги и мелочи', 'Books and small things')]]],
  ['kitchen', '🍳', tr('Кухня', 'Kitchen'), [['kcab', tr('Кухонные шкафы', 'Kitchen cabinets')], ['kapp', tr('Техника', 'Appliances')], ['dining', tr('Столы и стулья', 'Tables and chairs')], ['dish', tr('Посуда и еда', 'Dishes and food')]]],
  ['food', '🛒', tr('Еда', 'Food'), [['ffruit', tr('Фрукты и ягоды', 'Fruit and berries')], ['fveg', tr('Овощи и зелень', 'Vegetables and greens')], ['fbake', tr('Хлеб и выпечка', 'Bread and pastry')], ['fdairy', tr('Молочное и яйца', 'Dairy and eggs')], ['fmeat', tr('Мясо и рыба', 'Meat and fish')], ['ffroz', tr('Заморозка и мороженое', 'Frozen food and ice cream')], ['fdrink', tr('Напитки', 'Drinks')], ['fsweet', tr('Сладости и снеки', 'Sweets and snacks')], ['fcan', tr('Консервы и соусы', 'Cans and sauces')], ['fdry', tr('Крупы и бакалея', 'Grains and dry goods')]]],
  ['bath', '🚿', tr('Ванная', 'Bathroom'), [['plumb', tr('Сантехника', 'Fixtures')], ['laundry', tr('Стирка и уборка', 'Laundry and cleaning')], ['bathacc', tr('Аксессуары', 'Accessories')]]],
  ['light', '💡', tr('Свет', 'Lighting'), [['lceil', tr('Потолочные', 'Ceiling')], ['lfloor', tr('Напольные и настольные', 'Floor and table')], ['lwall', tr('Настенные', 'Wall')], ['lout', tr('Уличные', 'Outdoor')]]],
  ['decor', '🖼️', tr('Декор', 'Decor'), [['wallart', tr('Картины и панно', 'Pictures and wall art')], ['clocks', tr('Часы', 'Clocks')], ['vases', tr('Вазы и посуда', 'Vases and pottery')], ['statue', tr('Статуэтки и скульптуры', 'Figurines and sculptures')], ['holiday', tr('Праздники', 'Holidays')]]],
  ['plants', '🪴', tr('Растения', 'Plants'), [['pot', tr('Комнатные', 'Houseplants')], ['flowers', tr('Цветы', 'Flowers')], ['trees', tr('Деревья и кусты', 'Trees and bushes')]]],
  ['hobby', '🎸', tr('Хобби и спорт', 'Hobbies and sport'), [['music', tr('Музыка', 'Music')], ['gym', tr('Спорт', 'Sport')], ['games', tr('Игры и ремёсла', 'Games and crafts')]]],
  ['garden', '🌳', tr('Сад', 'Garden'), [['gfurn', tr('Садовая мебель', 'Garden furniture')], ['bbq', tr('Очаг и барбекю', 'Fire and barbecue')], ['water', tr('Вода', 'Water')], ['yard', tr('Двор', 'Yard')], ['fence', tr('Заборы и ворота', 'Fences and gates')]]],
  ['struct', '🚪', tr('Конструкции', 'Structures'), [['doors', tr('Двери', 'Doors')], ['windows', tr('Окна', 'Windows')], ['stairs', tr('Лестницы и опоры', 'Stairs and supports')], ['pavil', tr('Беседки и арки', 'Pavilions and arches')]]],
  ['street', '🚗', tr('Улица', 'Street'), [['cars', tr('Машины', 'Cars')], ['carts', tr('Велосипеды и повозки', 'Bikes and carts')], ['sfurn', tr('Городская среда', 'Street furniture')]]],
  ['tale', '✨', tr('Сказка', 'Fairy tale'), [['castle', tr('Замок', 'Castle')], ['magic', tr('Волшебство', 'Magic')]]],
  ['animal', '🐾', tr('Животные', 'Animals'), [['pets', tr('Домашние', 'Pets')], ['farm', tr('Ферма', 'Farm')], ['wild', tr('Дикие', 'Wild')], ['birds', tr('Птицы и насекомые', 'Birds and insects')], ['aqua', tr('Водные', 'Water animals')], ['exotic', tr('Экзотические', 'Exotic')], ['myth', tr('Сказочные', 'Fairy-tale creatures')], ['legend', tr('Легенды', 'Legends')]]],
  ['town', '', '', [['town', ''], ['art', '']]],   // art: the things found in the world (build/items/99_art.mjs, 79_art.js)
];
// a picture for every shelf: the rows of the open folder read at a glance, also by those who cannot read yet
const CAT_E = { sofa: '🛋️', seat: '💺', ltable: '☕', shelf: '🗄️', media: '📺', rug: '🧶', heat: '🔥', hall: '🧥', beds: '🛏️', bstore: '👔', mirror: '🪞', curtain: '🪟', baby: '🍼', toys: '🧸', play: '🛝',
  desks: '🪑', tech: '🖥️', books: '📚', kcab: '🗃️', kapp: '🧊', dining: '🍽️', dish: '🥣', ffruit: '🍎', fveg: '🥕', fbake: '🥐', fdairy: '🧀', fmeat: '🍖', ffroz: '🍦', fdrink: '🧃', fsweet: '🍬', fcan: '🥫', fdry: '🌾',
  plumb: '🚽', laundry: '🧺', bathacc: '🧴', lceil: '💡', lfloor: '🪔', lwall: '🕯️', lout: '🏮', wallart: '🖼️', clocks: '🕰️', vases: '🏺', statue: '🗿', holiday: '🎄', pot: '🪴', flowers: '🌷', trees: '🌳',
  music: '🎸', gym: '🏋️', games: '🎲', gfurn: '⛱️', bbq: '🍢', water: '⛲', yard: '🧹', fence: '🚧', doors: '🚪', windows: '🪟', stairs: '🪜', pavil: '⛩️', cars: '🚗', carts: '🚲', sfurn: '🚏',
  castle: '🏰', magic: '🪄', pets: '🐶', farm: '🐄', wild: '🦊', birds: '🐦', aqua: '🐟', exotic: '🦜', myth: '🐉' };
// cultures of the world: the second way through the catalog (meta.cul), across the sections
const CULTS = [['jp', '🇯🇵', tr('Япония', 'Japan')], ['cn', '🇨🇳', tr('Китай', 'China')], ['kr', '🇰🇷', tr('Корея', 'Korea')], ['in', '🇮🇳', tr('Индия', 'India')], ['th', '🇹🇭', tr('Таиланд', 'Thailand')], ['vn', '🇻🇳', tr('Вьетнам', 'Vietnam')],
  ['id', '🇮🇩', tr('Индонезия', 'Indonesia')], ['ph', '🇵🇭', tr('Филиппины', 'Philippines')], ['ar', '🕌', tr('Арабский Восток', 'Arab world')], ['ir', '🧿', tr('Персия', 'Persia')], ['tr', '🇹🇷', tr('Турция', 'Turkey')], ['eg', '🇪🇬', tr('Египет', 'Egypt')],
  ['af', '🌍', tr('Африка', 'Africa')], ['ru', '🪆', tr('Россия', 'Russia')], ['sc', '❄️', tr('Скандинавия', 'Scandinavia')], ['de', '🥨', tr('Германия и Альпы', 'Germany and the Alps')], ['gb', '🇬🇧', tr('Британия', 'Britain')], ['fr', '🇫🇷', tr('Франция', 'France')],
  ['it', '🇮🇹', tr('Италия', 'Italy')], ['gr', '🇬🇷', tr('Греция', 'Greece')], ['nl', '🇳🇱', tr('Нидерланды', 'Netherlands')], ['us', '🇺🇸', tr('Америка', 'America')], ['mx', '🇲🇽', tr('Мексика', 'Mexico')], ['la', '🦙', tr('Южная Америка', 'South America')], ['oc', '🌺', tr('Океания', 'Oceania')]];
// a second word after the name of an item ("Vase · China"): a culture or one of these
const TAGS = { small: tr('малый', 'small'), big: tr('большой', 'large'), round: tr('круглый', 'round'), low: tr('низкий', 'low'), tall: tr('высокий', 'tall'), corner: tr('угловой', 'corner'), wood: tr('дерево', 'wood'), stone: tr('камень', 'stone'), metal: tr('металл', 'metal'), wicker: tr('плетёный', 'wicker'), classic: tr('классика', 'classic'), modern: tr('модерн', 'modern'), loft: tr('лофт', 'loft'), rustic: tr('кантри', 'rustic') };
for (const c of CULTS) TAGS[c[0]] = c[2];
const CAT_TOP = {}, ITEM_CATS = [];   // shelf → its section; the shelves in the order of the catalog
for (const t of CAT_TREE) for (const s of t[3]) { CAT_TOP[s[0]] = t[0]; ITEM_CATS.push(s[0]); }
// A big model (an airliner of 30 m × 28 m: more than 250³ voxels by volume, up to 1000 a side) is a composite: its voxels live in tiles of
// DSL_T³ made when first touched (Tiles), and baking cuts it into chunks of at most DSL_CH voxels a side, each with a rim of one voxel of
// its neighbours so the faces and the shading meet without a seam (bakeItem); decodeItem meshes the chunks and joins the still ones into
// one part again, so the game draws it with the one matrix of its instance like any model. A model of up to 250³ is one dense box as ever.
const DSL_BIG = 250 ** 3, DSL_T = 16, DSL_CH = 32;
class Tiles {
  constructor(w, h, d) { this.w = w; this.h = h; this.d = d; this.nx = Math.ceil(w / DSL_T); this.nz = Math.ceil(d / DSL_T); this.t = new Array(this.nx * this.nz * Math.ceil(h / DSL_T)).fill(null); }
  get(x, y, z) { const b = this.t[((y >> 4) * this.nz + (z >> 4)) * this.nx + (x >> 4)]; return b ? b[((y & 15) << 8) | ((z & 15) << 4) | (x & 15)] : 0; }
  set(x, y, z, v) { const k = ((y >> 4) * this.nz + (z >> 4)) * this.nx + (x >> 4); let b = this.t[k]; if (!b) { if (!v) return; b = this.t[k] = new Uint8Array(4096); } b[((y & 15) << 8) | ((z & 15) << 4) | (x & 15)] = v; }
}
class Model {
  constructor(id, meta) {
    this.id = id; this.meta = meta; this.W = meta.size[0]; this.H = meta.size[1]; this.D = meta.size[2]; this.big = this.W * this.H * this.D > DSL_BIG;
    this.parts = [{ g: null, anim: null }]; this.cur = this.parts[0];
  }
  _val(slot, shade) {
    if (!(slot >= 0 && slot < this.meta.slots.length)) throw new Error(`${this.id}: no slot ${slot}`);
    shade = shade == null ? 4 : shade; if (!(shade >= 0 && shade <= 7)) throw new Error(`${this.id}: shade ${shade}`);
    return 1 + slot * 8 + shade;
  }
  _put(x, y, z, val) {
    const w = this.W, h = this.H, d = this.D;
    if (x < 0 || y < 0 || z < 0 || x >= w || y >= h || z >= d || x !== (x | 0) || y !== (y | 0) || z !== (z | 0)) throw new Error(`${this.id}: voxel (${x},${y},${z}) outside the size ${w}x${h}x${d}`);
    const p = this.cur; if (this.big) (p.g || (p.g = new Tiles(w, h, d))).set(x, y, z, val); else (p.g || (p.g = new Uint8Array(w * h * d)))[(y * d + z) * w + x] = val;
  }
  set(x, y, z, slot, shade) { this._put(x, y, z, this._val(slot, shade)); return this; }
  box(x, y, z, w, h, d, slot, shade) { const v = this._val(slot, shade); for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) this._put(x + i, y + j, z + k, v); return this; }
  del(x, y, z, w, h, d) { for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) this._put(x + i, y + j, z + k, 0); return this; }
  shell(x, y, z, w, h, d, slot, shade, t = 1) { this.box(x, y, z, w, h, d, slot, shade); if (w > 2 * t && h > 2 * t && d > 2 * t) this.del(x + t, y + t, z + t, w - 2 * t, h - 2 * t, d - 2 * t); return this; }
  fn(x, y, z, w, h, d, f) { for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) { const r = f(i, j, k); if (r) this._put(x + i, y + j, z + k, this._val(r[0], r[1])); } return this; }
  cyl(ca, a0, cb, r, len, slot, shade, axis = 'y') {
    const v = this._val(slot, shade), r2 = r * r;
    for (let a = Math.floor(ca - r); a <= Math.ceil(ca + r); a++) for (let b = Math.floor(cb - r); b <= Math.ceil(cb + r); b++) {
      if ((a + .5 - ca) ** 2 + (b + .5 - cb) ** 2 > r2) continue;
      for (let l = 0; l < len; l++) axis === 'y' ? this._put(a, a0 + l, b, v) : axis === 'x' ? this._put(a0 + l, a, b, v) : this._put(a, b, a0 + l, v);
    }
    return this;
  }
  ell(cx, cy, cz, rx, ry, rz, slot, shade) {
    const v = this._val(slot, shade);
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
      if (((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 + ((z + .5 - cz) / rz) ** 2 <= 1) this._put(x, y, z, v);
    return this;
  }
  // a turned shape (vase, column, lamp, drum): one layer per character of prof going up, the character is the diameter in voxels in base 36;
  // slot may be a function of the layer number → [slot, shade] (bands of a pattern)
  lathe(cx, y, cz, prof, slot, shade) { for (let i = 0; i < prof.length; i++) { const d = parseInt(prof[i], 36), s = typeof slot === 'function' ? slot(i) : [slot, shade]; if (d) this.cyl(cx, y + i, cz, d / 2 + .05, 1, s[0], s[1]); } return this; }
  legs(x, y, z, w, d, h, slot, shade, t = 1) { for (const [i, k] of [[0, 0], [w - t, 0], [0, d - t], [w - t, d - t]]) this.box(x + i, y, z + k, t, h, t, slot, shade); return this; }
  // moves the finished voxels of the main part inside a box into a new moving part (a car door cut out of the body); keep(x, y, z, slot) filters them
  cut(anim, x0, x1, y0, y1, z0, z1, keep) {
    const root = this.parts[0].g; if (!root) return this;
    const w = this.W, h = this.H, d = this.D, big = this.big; let g = null;
    for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) for (let z = Math.max(0, z0); z <= Math.min(d - 1, z1); z++) for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) {
      const i = (y * d + z) * w + x, v = big ? root.get(x, y, z) : root[i]; if (!v || keep && !keep(x, y, z, (v - 1) >> 3)) continue;
      if (big) { (g || (g = new Tiles(w, h, d))).set(x, y, z, v); root.set(x, y, z, 0); } else { (g || (g = new Uint8Array(w * h * d)))[i] = v; root[i] = 0; }
    }
    if (g) this.parts.push({ g, anim }); return this;
  }
  part(anim, f) { const p = { g: null, anim }; this.parts.push(p); const prev = this.cur; this.cur = p; f(); this.cur = prev; return this; }
}
// draws one item: { meta — everything the game keeps about it, chunks — the voxels of each non-empty part, cropped to its box }
function bakeItem(def) {
  const id = def.id, meta = def.meta, m = new Model(id, meta); def.fn(m);
  const W = m.W, H = m.H, D = m.D, parts = [], chunks = [];
  if (m.big) { for (const p of m.parts) bakeBig(m, p, parts, chunks); return { meta: itemMeta(def, parts), chunks }; }
  for (const p of m.parts) {
    let x0 = W, y0 = H, z0 = D, x1 = -1, y1 = -1, z1 = -1;
    if (p.g) for (let y = 0, i = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++, i++) if (p.g[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    if (x1 < 0) { if (p.anim) throw new Error(`${id}: empty moving part`); parts.push({ o: [0, 0, 0], d: [0, 0, 0], a: null }); continue; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, d = z1 - z0 + 1, buf = new Uint8Array(w * h * d);
    for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) { const s = ((y + y0) * D + z + z0) * W + x0; buf.set(p.g.subarray(s, s + w), (y * d + z) * w); }
    parts.push({ o: [x0, y0, z0], d: [w, h, d], a: p.anim }); chunks.push(buf);
  }
  return { meta: itemMeta(def, parts), chunks };
}
// one part of a big model as chunks: { o — the corner of the chunk with its rim, d — its size, a — the animation, m — the box inside it
// that is its own [x0, y0, z0, x1, y1, z1) }; empty chunks are left out
function bakeBig(m, p, parts, chunks) {
  const W = m.W, H = m.H, D = m.D, g = p.g; let x0 = W, y0 = H, z0 = D, x1 = -1, y1 = -1, z1 = -1;
  if (g) g.t.forEach((b, k) => { if (!b) return; const X = (k % g.nx) << 4, Z = (Math.floor(k / g.nx) % g.nz) << 4, Y = Math.floor(k / (g.nx * g.nz)) << 4;   // the box of the tiles in use
    x0 = Math.min(x0, X); y0 = Math.min(y0, Y); z0 = Math.min(z0, Z); x1 = Math.max(x1, Math.min(W, X + 16) - 1); y1 = Math.max(y1, Math.min(H, Y + 16) - 1); z1 = Math.max(z1, Math.min(D, Z + 16) - 1); });
  if (x1 < 0) { if (p.anim) throw new Error(`${m.id}: empty moving part`); parts.push({ o: [0, 0, 0], d: [0, 0, 0], a: null }); return; }
  const C = DSL_CH, al = v => Math.floor(v / C) * C, { nx, nz, t } = g;   // the chunks lie on a grid of C (a multiple of the tiles)
  for (let cy = al(y0); cy <= y1; cy += C) for (let cz = al(z0); cz <= z1; cz += C) for (let cx = al(x0); cx <= x1; cx += C) {
    const ex = Math.min(x1 + 1, cx + C), ey = Math.min(y1 + 1, cy + C), ez = Math.min(z1 + 1, cz + C);
    const ax = Math.max(0, cx - 1), ay = Math.max(0, cy - 1), az = Math.max(0, cz - 1), bx = Math.min(W, ex + 1), by = Math.min(H, ey + 1), bz = Math.min(D, ez + 1);
    // anything of its own: a tile of the chunk with a voxel set
    let any = false;
    for (let ty = cy >> 4; ty <= (ey - 1) >> 4 && !any; ty++) for (let tz = cz >> 4; tz <= (ez - 1) >> 4 && !any; tz++) for (let tx = cx >> 4; tx <= (ex - 1) >> 4; tx++) { const b = t[(ty * nz + tz) * nx + tx]; if (b && b.some(v => v)) { any = true; break; } }
    if (!any) continue;
    // the voxels with the rim, copied a row of a tile at a time
    const w = bx - ax, h = by - ay, d = bz - az, buf = new Uint8Array(w * h * d);
    for (let ty = ay >> 4; ty <= (by - 1) >> 4; ty++) for (let tz = az >> 4; tz <= (bz - 1) >> 4; tz++) for (let tx = ax >> 4; tx <= (bx - 1) >> 4; tx++) {
      const b = t[(ty * nz + tz) * nx + tx]; if (!b) continue;
      const qx0 = Math.max(ax, tx << 4), qx1 = Math.min(bx, (tx + 1) << 4), qy0 = Math.max(ay, ty << 4), qy1 = Math.min(by, (ty + 1) << 4), qz0 = Math.max(az, tz << 4), qz1 = Math.min(bz, (tz + 1) << 4);
      for (let y = qy0; y < qy1; y++) for (let z = qz0; z < qz1; z++) { const s = ((y & 15) << 8) | ((z & 15) << 4); buf.set(b.subarray(s + (qx0 & 15), s + (qx0 & 15) + qx1 - qx0), ((y - ay) * d + z - az) * w + qx0 - ax); }
    }
    parts.push({ o: [ax, ay, az], d: [w, h, d], a: p.anim, m: [cx - ax, cy - ay, cz - az, ex - ax, ey - ay, ez - az] }); chunks.push(buf);
  }
}
// everything the game keeps about an item, taken from its description alone (no voxels are drawn for it); `parts` is added
// when the model is drawn. Through JSON, so the game gets its own plain copy of the description
function itemMeta(def, parts) {
  const id = def.id, meta = def.meta;
  return JSON.parse(JSON.stringify(Object.assign({
    name: meta.name, en: itemEn(id, meta), cat: meta.cat, emoji: meta.emoji || '', size: meta.size, anchor: meta.anchor || 'floor', walk: meta.walk ? 1 : 0, animal: meta.animal || null,
    slots: meta.slots.map(s => [s[0], s[1], MAT[s[2]], s[3] === 0 ? 0 : 1, SLOT_EN[s[0]] || s[0]]), parts: parts || null,
  }, meta.sit ? { sit: typeof meta.sit === 'function' ? meta.sit(meta.size[0], meta.size[1], meta.size[2]) : meta.sit } : {}, meta.rs ? { rs: meta.rs } : {}, meta.grip ? { grip: meta.grip } : {}, meta.cul ? { cul: meta.cul } : {}, meta.tag ? { tag: meta.tag } : {})));
}
// the English name of an item (meta.en or the table in build/i18n.mjs); one without a translation gets it from the id (the build warns)
function itemEn(id, meta) { return meta && meta.en || ITEM_EN[id] || id.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()); }

// The sizes an item can take (meta.rs = { w: [min, max, step], h: …, d: … } in voxels; an axis that is not named stays as it is,
// the step is one cell when left out). A wanted size is brought into these limits and onto the step, counted from the catalog size.
function fitSize(meta, sz) {
  const rs = meta.rs, s0 = meta.size;
  return [0, 1, 2].map(k => { const q = rs['whd'[k]], v = Math.round(+sz[k]); if (!q || !(v > 0)) return s0[k]; const st = q[2] || 4; return Math.max(q[0], Math.min(q[1], s0[k] + Math.round((v - s0[k]) / st) * st)); });
}
// the description of an item at another size: the same drawing code, which reads the size from m.W, m.H and m.D
function sizedDef(def, size) { return { id: def.id, meta: Object.assign({}, def.meta, { size }), fn: def.fn }; }

// ---------- venues: shops, cafés and services inside settlements (kit K4) ----------
// A venue is a row of VENUES: its sign, opening hours and fittings. The settlement plan only knows the kind and the door
// (Settle.plan(L, s).shops); the interior is generated when the first column of the building is built next to the player
// (Venue.inner) and never for far views: it is the finest level of the world generator.
// Row: e — emoji, n — name, c — sign colour, i — 7×7 pictogram (rows top-down), h — opening hours [from, to],
// p / q — goods on the back wall / on the side walls and in the middle, pt — shelf pitch, cen — what stands in the middle,
// ctr — the counter, back — the back wall, ext — what stands outside, w — how common, old — fits pre-industrial styles, vil — fits a village.
const SIGN_RAIL_GW = 152, SIGN_RAIL = 6;   // the board of a venue keeps clear of a railway along its street: cells beyond the bed, the swing of a coach in a bend
const VEN_PAL = {
  food: ['#d8443c', '#e8a030', '#f2d24a', '#3e8948', '#3a7fa8', '#f4f1ea', '#8a5a36', '#e86a9a'], bread: ['#c98a4a', '#d9a25e', '#b8743a', '#e6c48a', '#a8642e'],
  cold: ['#f4f1ea', '#a8d8f0', '#f2d24a', '#e86a3c', '#7ac86a', '#f4f1ea'], veg: ['#d8443c', '#e8a030', '#4f9a3c', '#f2d24a', '#7a3c8a', '#8fc84a'],
  meds: ['#f4f1ea', '#f4f1ea', '#7ac8c0', '#e8eef2', '#d8443c', '#8fb8e0'], cloth: ['#d8443c', '#3a5fa8', '#f4f1ea', '#2a2a30', '#e8a030', '#68386c', '#3e8948', '#e86a9a'],
  tools: ['#e8862a', '#5a6068', '#3a5fa8', '#d8c23a', '#8a8f96', '#b8372c'], toys: ['#e8443c', '#3a9ad8', '#f2d24a', '#5ac85a', '#e86ad8', '#f08a2a'],
  tech: ['#2a2a30', '#e8eef2', '#5a6068', '#2a2a30'], sweet: ['#f7b8d0', '#f4e8c0', '#b8e0c0', '#c8a0e0', '#8a5a36', '#f2d24a'], parcel: ['#b8905a', '#c9a26e', '#a87a48', '#d8c8a8'],
  meat: ['#b8372c', '#d86a5a', '#e8b0a0', '#f4f1ea'], fish: ['#8fb8d0', '#c8d8e0', '#e89a8a', '#f4f1ea'], drink: ['#3a7fa8', '#3e8948', '#e8a030', '#b8372c', '#f4f1ea', '#5a3a22'],
  home: ['#f4f1ea', '#8fb8e0', '#f7b8d0', '#f2d24a', '#7ac8c0', '#c8a0e0'],
};
VEN_PAL.feed = VEN_PAL.food; VEN_PAL.ices = VEN_PAL.sweet;
// Food is not painted blocks: a palette with a department is stocked with real catalog items (FOODS in build/items/99_food.mjs,
// put on the shelves by 48_stock.js); the blocks draw only the shelf boards. Several departments share a shelf in stretches.
const VEN_DP = { food: 'cn,dy,sn,sw', bread: 'bk', cold: 'da', veg: 'vg,fr', sweet: 'sw', ices: 'ic', meat: 'mt', fish: 'fi', drink: 'dr' };
const VENUES = {
  market: { e: '🛒', n: tr('Супермаркет', 'Supermarket'), c: '#d8443c', i: 'X....../XXXXXXX/.X....X/.XXXXXX/.X...../.XXXXXX/..X..X.', h: [8, 22], w: 0 },
  grocery: { e: '🥫', n: tr('Продукты', 'Grocery'), c: '#3e8948', i: '..XXX../.X...X./XXXXXXX/X.X.X.X/X.X.X.X/.XXXXX./.......', h: [8, 21], p: 'drink', q: 'food', cen: 'gond', ctr: 'plain', back: 'fridge', w: 5, old: 1 },
  general: { e: '🏪', n: tr('Лавка', 'General store'), c: '#8a5a36', i: '...X.../..XXX../.XXXXX./XXXXXXX/.X...X./.X.X.X./.X.X.X.', h: [8, 19], p: 'food', q: 'tools', cen: 'crate', ctr: 'plain', w: 0, old: 1, vil: 6 },
  bakery: { e: '🥖', n: tr('Пекарня', 'Bakery'), c: '#b8743a', i: '......./.XXXXX./XXXXXXX/X.X.X.X/XXXXXXX/XXXXXXX/.......', h: [7, 19], p: 'bread', q: 'bread', cen: 'table', ctr: 'disp', back: 'oven', w: 4, old: 1, vil: 4 },
  butcher: { e: '🥩', n: tr('Мясная лавка', 'Butcher’s'), c: '#b8372c', i: '..XXX../.XXXXX./.XXXXX./..XXX../...X.../..XXX../.......', h: [8, 19], p: 'meat', q: 'meat', cen: '', ctr: 'disp', back: 'fridge', w: 2, old: 1 },
  fish: { e: '🐟', n: tr('Рыбная лавка', 'Fishmonger’s'), c: '#3a7fa8', i: '......./X..XXX./XXXXXXX/XXXXX.X/XXXXXXX/X..XXX./.......', h: [7, 18], p: 'fish', q: 'fish', cen: 'crate', ctr: 'disp', back: 'fridge', w: 1.5, old: 1 },
  green: { e: '🍎', n: tr('Овощи и фрукты', 'Greengrocer'), c: '#4f9a3c', i: '....X../...X.../.XX.XX./XXXXXXX/XXXXXXX/.XXXXX./..X.X..', h: [8, 20], p: 'veg', q: 'veg', cen: 'crate', ctr: 'plain', ext: 'crate', w: 3, old: 1 },
  pharmacy: { e: '💊', n: tr('Аптека', 'Pharmacy'), c: '#f4f1ea', f: '#3ec86a', i: '..XXX../..XXX../XXXXXXX/XXXXXXX/XXXXXXX/..XXX../..XXX..', h: [8, 21], p: 'meds', q: 'meds', cen: 'low', ctr: 'plain', w: 3, old: 1 },
  clothes: { e: '👗', n: tr('Одежда', 'Clothes'), c: '#68386c', i: 'XX...XX/XXXXXXX/XXXXXXX/.XXXXX./.XXXXX./.XXXXX./.XXXXX.', h: [10, 20], p: 'cloth', q: 'cloth', cen: 'rack', ctr: 'plain', w: 4, old: 1 },
  hardware: { e: '🔧', n: tr('Хозтовары', 'Hardware'), c: '#e8862a', i: '.XXXXX./.XXXXXX/.XXXXX./...X.../...X.../...X.../...X...', h: [9, 19], p: 'tools', q: 'tools', pt: 5, cen: 'gond', ctr: 'plain', w: 3, old: 1 },
  books: { e: '📚', n: tr('Книжный', 'Bookshop'), c: '#2f5a8a', i: 'XXX.XXX/X.XXX.X/X.XXX.X/X.XXX.X/X.XXX.X/XXXXXXX/...X...', h: [10, 20], p: 'books', q: 'books', pt: 3, cen: 'gond', ctr: 'plain', w: 2.5, old: 1 },
  toys: { e: '🧸', n: tr('Игрушки', 'Toy shop'), c: '#e86ad8', i: '...X.../...X.../XXXXXXX/.XXXXX./..XXX../.XX.XX./.X...X.', h: [10, 20], p: 'toys', q: 'toys', cen: 'blocks', ctr: 'plain', w: 2 },
  tech: { e: '📺', n: tr('Электроника', 'Electronics'), c: '#2a2a30', f: '#6ad8f0', i: '.X...X./..X.X../XXXXXXX/X.....X/X.....X/X.....X/XXXXXXX', h: [10, 21], p: 'tech', q: 'tech', cen: 'desk', ctr: 'plain', w: 2.5 },
  flowers: { e: '🌷', n: tr('Цветы', 'Flower shop'), c: '#f77bba', i: '..X.X../.XXXXX./..XXX../.XXXXX./..X.X../...X.../...X...', h: [8, 20], p: 'home', q: 'home', cen: 'pots', ctr: 'plain', ext: 'pots', w: 2.5, old: 1 },
  cafe: { e: '☕', n: tr('Кафе', 'Café'), c: '#8a5a36', i: '.X.X.../..X.X../XXXXX../XXXXXXX/XXXXX.X/XXXXXX./.XXX...', h: [8, 22], p: 'drink', q: 'sweet', cen: 'table', ctr: 'bar', ext: 'table', w: 5 },
  pizza: { e: '🍕', n: tr('Пиццерия', 'Pizzeria'), c: '#d8443c', i: 'XXXXXXX/XX.XX.X/.XXXXX./.X.XXX./..XXX../..X.X../...X...', h: [11, 23], p: 'drink', q: 'food', cen: 'table', ctr: 'bar', back: 'oven', ext: 'table', w: 2.5 },
  ice: { e: '🍦', n: tr('Мороженое', 'Ice cream'), c: '#7ac8c0', i: '..XXX../.XXXXX./.XXXXX./XXXXXXX/.X.X.X./..XXX../...X...', h: [10, 21], p: 'ices', q: 'sweet', cen: 'table', ctr: 'disp', ext: 'table', w: 2 },
  tavern: { e: '🍺', n: tr('Трактир', 'Tavern'), c: '#5a3a22', i: '.XXXX../XXXXXX./XXXXX.X/XXXXX.X/XXXXXX./XXXXX../XXXXX..', h: [11, 24], p: 'drink', q: 'drink', cen: 'table', ctr: 'bar', back: 'oven', w: 0, old: 3, vil: 4 },
  barber: { e: '💈', n: tr('Парикмахерская', 'Barbershop'), c: '#3a5fa8', i: 'X....X./.X..X../..XX.../..XX.../.X..X../XXX.XXX/XXX.XXX', h: [9, 19], p: 'home', q: 'home', cen: 'chair', ctr: 'plain', ext: 'pole', w: 2.5, old: 1 },
  bank: { e: '🏦', n: tr('Банк', 'Bank'), c: '#31506a', i: '...X.../.XXXXX./XXXXXXX/.X.X.X./.X.X.X./.X.X.X./XXXXXXX', h: [9, 17], p: 'parcel', q: 'parcel', cen: 'desk', ctr: 'teller', ext: 'atm', w: 2 },
  post: { e: '✉️', n: tr('Почта', 'Post office'), c: '#e8a030', i: '......./XXXXXXX/XX...XX/X.X.X.X/X..X..X/X.....X/XXXXXXX', h: [9, 18], p: 'parcel', q: 'parcel', cen: '', ctr: 'teller', ext: 'box', w: 2, old: 1 },
  laundry: { e: '🫧', n: tr('Прачечная', 'Laundromat'), c: '#8fb8e0', i: 'XXXXXXX/X.X...X/XXXXXXX/X.XXX.X/X.X.X.X/X.XXX.X/XXXXXXX', h: [7, 22], p: 'home', q: 'home', cen: 'mach', ctr: '', w: 1.5 },
  pets: { e: '🐾', n: tr('Зоомагазин', 'Pet shop'), c: '#3e8948', i: '.X...X./.X.X.X./...X.../..XXX../.XXXXX./.XXXXX./..X.X..', h: [9, 20], p: 'feed', q: 'toys', cen: 'tank', ctr: 'plain', w: 1.5 },
  // workplaces and the bar: only planned towns have them (37_urban.js gives them out by quarter: urb), w 0 keeps them out of every other town
  office: { e: '🏢', n: tr('Офис', 'Office'), c: '#4a6a8a', i: '.XXXXX./.X.X.X./.XXXXX./.X.X.X./.XXXXX./.X.X.X./.XX.XX.', h: [9, 18], p: 'parcel', q: 'books', pt: 3, cen: 'desk', ctr: 'plain', w: 0, urb: 1, j: tr('Офисный работник', 'Office worker') },
  works: { e: '🛠️', n: tr('Мастерская', 'Workshop'), c: '#6a5a4a', i: 'XX...XX/.XX.XX./..XXX../..XXX../.XX.XX./XX...XX/X.....X', h: [8, 17], p: 'tools', q: 'tools', pt: 5, cen: 'gond', ctr: 'plain', w: 0, urb: 1, j: tr('Мастер', 'Craftsman') },
  bar: { e: '🍸', n: tr('Бар', 'Bar'), c: '#68386c', f: '#f2d24a', i: 'XXXXXXX/.XXXXX./..XXX../...X.../...X.../...X.../.XXXXX.', h: [16, 24], p: 'drink', q: 'drink', cen: 'table', ctr: 'bar', w: 0, urb: 1, j: tr('Бармен', 'Bartender') },
  // public institutions: never picked for a shop building, the settlement plan places them itself (CIVIC in 34_settle.js); j — the job of the staff
  school: { e: '🏫', n: tr('Школа', 'School'), c: '#e8a030', i: '...X.../..XXX../.XXXXX./XXXXXXX/X.X.X.X/X.X.X.X/XXX.XXX', h: [8, 15], w: 0, civ: 1, j: tr('Учитель', 'Teacher') },
  kinder: { e: '🧒', n: tr('Детский сад', 'Kindergarten'), c: '#3a9ad8', f: '#f2d24a', i: '.XXXXX./X.....X/X.X.X.X/X.....X/X.XXX.X/X.....X/.XXXXX.', h: [7, 18], w: 0, civ: 1, j: tr('Воспитатель', 'Nursery teacher') },
  hospital: { e: '🏥', n: tr('Больница', 'Hospital'), c: '#d8443c', i: 'XX...XX/XX...XX/XXXXXXX/XXXXXXX/XX...XX/XX...XX/XX...XX', h: [0, 24], w: 0, civ: 1, j: tr('Врач', 'Doctor') },
  police: { e: '🚓', n: tr('Полиция', 'Police'), c: '#2a3f6a', i: 'XXXXXXX/X..X..X/X.XXX.X/XXXXXXX/.XXXXX./..XXX../...X...', h: [0, 24], w: 0, civ: 1, j: tr('Полицейский', 'Police officer') },
  fire: { e: '🚒', n: tr('Пожарная часть', 'Fire station'), c: '#b8372c', f: '#ffd24a', i: '...X.../..XX.../..XXX../.XXXXX./XXX.XXX/XX...XX/.XXXXX.', h: [0, 24], w: 0, civ: 1, j: tr('Пожарный', 'Firefighter') },
  townhall: { e: '🏛️', n: tr('Ратуша', 'Town hall'), c: '#31506a', i: '.X...../.XXXXX./.XXXXX./.XXXXX./.X...../.X...../XXX....', h: [9, 17], p: 'parcel', q: 'books', pt: 3, cen: 'desk', ctr: 'teller', w: 0, civ: 1, j: tr('Служащий', 'Clerk') },
  library: { e: '📖', n: tr('Библиотека', 'Library'), c: '#7a4a2a', i: '......./XXX.XXX/X.XXX.X/X.XXX.X/X.XXX.X/XXXXXXX/...X...', h: [10, 19], p: 'books', q: 'books', pt: 3, cen: 'gond', ctr: 'plain', w: 0, civ: 1, j: tr('Библиотекарь', 'Librarian') },
};
const VEN_KEYS = Object.keys(VENUES);
const Venue = {
  name(k) { const T = VENUES[k]; return T.e + ' ' + T.n; },
  // is the venue open at hour h (0..24)?
  open(k, h) { const a = VENUES[k].h; return h >= a[0] && h < a[1]; },
  hours(k) { const a = VENUES[k].h; return a[1] - a[0] >= 24 ? tr('круглосуточно', 'open 24 h') : a[0] + ':00–' + a[1] + ':00'; },
  // block ids of the goods (cached per land)
  pal(L) {
    if (L._ven) return L._ven; const o = L._ven = {};
    for (const k in VEN_PAL) { o[k] = VEN_PAL[k].map(c => L.bid(MAT.plain, c)); if (VEN_DP[k]) o[k].dp = VEN_DP[k]; }
    o.books = ['#8a3c2c', '#2f5a8a', '#3e7a48', '#b8963f', '#5a3a6a', '#c8c0a8'].map(c => L.bid(MAT.books, c));
    o.white = L.bid(MAT.plain, '#f4f4f0'); o.steel = L.bid(MAT.metal, '#b8bcc2'); o.skin = L.bid(MAT.plain, '#e8c8a8'); o.pot = L.bid(MAT.plain, '#b8643c'); o.belt = L.bid(MAT.plain, '#2a2a30');
    o.screen = L.bid(MAT.glow, '#8fd8f0'); o.fire = L.bid(MAT.glow, '#ff9a3c'); o.tank = L.bid(MAT.glass, '#6ab8d8'); o.mirror = L.bid(MAT.glass, '#d8eef4'); o.red = L.bid(MAT.plain, '#d8443c'); o.blue = L.bid(MAT.plain, '#3a5fa8'); o.board = L.bid(MAT.plain, '#2f4a3a'); o.teal = L.bid(MAT.fabric, '#7ac8c0'); o.soft = ['#f7b8d0', '#a8d8f0', '#f2e08a', '#b8e0c0'].map(c => L.bid(MAT.fabric, c));
    return o;
  },
  // which venue opens in the next shop building: common ones first, repeats get rarer
  pick(P, s, rnd) {
    if (P.zone) return Urban.pick(P, s, rnd);   // a planned town: by the menu of the quarter
    const old = s.style === 'rustic' || s.style === 'tropic' || s.style === 'adobe' || s.style === 'nordic', vil = s.kind === 0, cn = P.venN || (P.venN = {}); let sum = 0, best = 'grocery';
    const wt = k => { const T = VENUES[k], w = T.bg ? 0 : vil ? T.vil || 0 : old ? (T.old ? T.w || T.old : 0) : T.w; return w / (1 + 6 * (cn[k] || 0)); };
    for (const k of VEN_KEYS) sum += wt(k);
    let r = rnd() * sum; for (const k of VEN_KEYS) { r -= wt(k); if (r < 0) { best = k; break; } }
    cn[best] = (cn[best] || 0) + 1; return best;
  },
  // the venue the point stands in (or at the door of)
  at(P, x, z) { for (const sh of P.shops) { const v = sh.v; if (x >= v.x0 - 2 && x <= v.x1 + 3 && z >= v.z0 - 2 && z <= v.z1 + 3) return sh; } return null; },
  // where the board of a venue hangs over the street: yb — the height of its beam over the floor, su — its cell along the front
  signAt(v, len) { const two = v.h > v.fh + 4 || v.rt === 'flat'; return { yb: two ? 13 : 10, su: Math.min(len - 3, (len >> 1) + v.dw + 3) }; },
  // the space the board and its beam take: [x0, y0, z0, x1, y1, z1], heights over the ground of the plan; null: the trade hangs none.
  // (Detail.balcs: no deck of a balcony is hung into it)
  signBox(sh) {
    const T = VENUES[sh.kind], v = sh.v, dir = sh.dir; if (!T || T.nos || !v) return null;
    const len = dir & 1 ? v.z1 - v.z0 + 1 : v.x1 - v.x0 + 1, { yb, su } = this.signAt(v, len), pt = (u, w) => dir === 0 ? [v.x0 + u, v.z0 + w] : dir === 1 ? [v.x1 - w, v.z0 + u] : dir === 2 ? [v.x0 + u, v.z1 - w] : [v.x0 + w, v.z0 + u], p = pt(su, -1), q = pt(su, -9);
    return [Math.min(p[0], q[0]), v.y0 + yb, Math.min(p[1], q[1]), Math.max(p[0], q[0]), v.y0 + yb + 7, Math.max(p[1], q[1])];
  },
  // ---- the interior: boxes [x0, y0, z0, x1, y1, z1, id, pattern] above the settlement level, and spots for people ----
  inner(P, sh) { let r = this.inner0(P, sh); if (typeof Dwell !== 'undefined') r = Dwell.clip(P, sh, r); return typeof Vplan !== 'undefined' ? Vplan.route(P, sh, Vplan.keep(P, sh, r)) : r; },   // the ways of the people found on the plan
  inner0(P, sh) {
    const v = sh.v, dir = sh.dir, L = P.L, I = P.I, T = VENUES[sh.kind], C = this.pal(L), hz = !(dir & 1), y0 = v.y0, sd = v.seed, R = RNG(sd + 77);
    const len = hz ? v.x1 - v.x0 + 1 : v.z1 - v.z0 + 1, dep = hz ? v.z1 - v.z0 + 1 : v.x1 - v.x0 + 1, mid = len >> 1, H = v.fh - 2, a = 1, b = len - 2;
    let e = dep - 2;   // the back line of the floor (of the sales floor, in front of the back rooms)
    const VP = typeof Vplan !== 'undefined';
    const out = [], spots = { staff: [], browse: [], queue: [], sit: [], lie: [], cell: [], out: [] }, umb = [];   // out — chairs of the terrace, umb — where its parasols stand
    // local frame: u along the front, w into the building (w < 0 is the street side); the door is at u = mid, w = 0
    const pt = (u, w) => dir === 0 ? [v.x0 + u, v.z0 + w] : dir === 1 ? [v.x1 - w, v.z0 + u] : dir === 2 ? [v.x0 + u, v.z1 - w] : [v.x0 + w, v.z0 + u];
    const F = (u0, ya, w0, u1, yb, w1, id, pat) => { const p = pt(u0, w0), q = pt(u1, w1); out.push([Math.min(p[0], q[0]), y0 + ya, Math.min(p[1], q[1]), Math.max(p[0], q[0]), y0 + yb, Math.max(p[1], q[1]), id, pat]); };
    // a place for a person. face: 0 — to the street, 2 — to the back, 1 / 3 — along the front; via — the way there from the door in local cells
    // (by default along the front aisle and then down the column; lane 1 — down the middle aisle and then along the row)
    const P2 = (u, w) => { const p = pt(u, w); return [p[0] + .5, p[1] + .5]; };
    const spot = (k, u, w, face, via, up) => { const p = pt(u, w), q = pt(u + (face === 1 ? 1 : face === 3 ? -1 : 0), w + (face === 2 ? 1 : face === 0 ? -1 : 0)); spots[k].push({ x: p[0] + .5, z: p[1] + .5, y: y0 + (up || 0), yaw: Math.atan2(q[0] - p[0], q[1] - p[1]), via: (via === 1 ? [[mid, 3], [mid, w]] : via || [[mid, 3], [u, 3]]).map(c => P2(c[0], c[1])) }); };
    const au = hz ? 0 : 1, aw = 1 - au;   // world axis (0 — x, 1 — z) of the local u and w
    // a shelf faces the aisle: f — the local direction [du, dw] its goods look to; a heap is at most mh voxels high
    const wf = f => { const p = pt(0, 0), q = pt(f[0], f[1]); return [q[0] - p[0], q[1] - p[1]]; };
    const shelf = (ids, ax, p, fr, g, f) => { const o = { k: 1, ids, ax, p: p || 4, fr: fr || I.floor, g: g == null ? 1 : g, sd }; if (ids.dp && f) { const q = wf(f); o.dp = ids.dp; o.fx = q[0]; o.fz = q[1]; } return o; };
    const heap = (ids, e, mh) => ({ k: 2, ids, e: e || 0, sd, dp: ids.dp, mh: mh || 12 });
    const D = dp => ({ dp });   // a department without a palette
    const face = (u0, u1, w0, w1) => u1 - u0 > w1 - w0 ? [0, w0 + w1 > e ? -1 : 1] : [u0 + u1 > len - 1 ? -1 : 1, 0];   // a wall shelf looks into the room
    const pq = T.q ? C[T.q] : C.food, pp = T.p ? C[T.p] : C.food, pit = T.pt || 4, bookish = T.p === 'books';
    // --- kit ---
    const wallShelf = (u0, u1, w0, w1, ids, h) => { if (u1 < u0 || w1 < w0) return; F(u0, 0, w0, u1, h, w1, 0, shelf(ids, u1 - u0 > w1 - w0 ? au : aw, pit, 0, bookish ? 0 : 1, face(u0, u1, w0, w1))); };
    const gondU = (u0, u1, w, h, ids) => { F(u0, 0, w, u1, h, w, 0, shelf(ids, au, pit, C.white, bookish ? 0 : 1, [0, -1])); F(u0, 0, w + 1, u1, h + 1, w + 1, C.white); F(u0, 0, w + 2, u1, h, w + 2, 0, shelf(ids, au, pit, C.white, bookish ? 0 : 1, [0, 1])); };
    const gondW = (u, w0, w1, h, ids) => { F(u, 0, w0, u, h, w1, 0, shelf(ids, aw, pit, C.white, bookish ? 0 : 1, [-1, 0])); F(u + 1, 0, w0, u + 1, h + 1, w1, C.white); F(u + 2, 0, w0, u + 2, h, w1, 0, shelf(ids, aw, pit, C.white, bookish ? 0 : 1, [1, 0])); };
    const fridge = (u0, u1, w0, w1, ids) => { F(u0, 0, w0, u1, 8, w1, 0, shelf(ids, u1 - u0 > w1 - w0 ? au : aw, 4, C.white, 1, face(u0, u1, w0, w1))); F(u0, 9, w0, u1, 9, w1, I.lit); F(u0, 10, w0, u1, 10, w1, C.white); };   // an open chiller: white shelves under a lit canopy
    const chest = (u0, w0, u1, w1) => { F(u0, 0, w0, u1, 3, w1, C.white); F(u0 + (u1 - u0 > 2 ? 1 : 0), 3, w0 + (w1 - w0 > 2 ? 1 : 0), u1 - (u1 - u0 > 2 ? 1 : 0), 3, w1 - (w1 - w0 > 2 ? 1 : 0), 0, heap(D('fz,ic,fz'))); };
    const crate = (u0, w0, u1, w1, ids, h) => { F(u0, 0, w0, u1, h || 2, w1, I.floor); F(u0, (h || 2) + 1, w0, u1, (h || 2) + 1, w1, 0, heap(ids, .06)); };
    const table = (u, w, top) => { F(u, 0, w, u, 2, w, I.dark); F(u - 1, 3, w - 1, u + 1, 3, w + 1, top || I.floor); for (const [du, dw, f] of [[-3, 0, 1], [3, 0, 3], [0, -3, 2], [0, 3, 0]]) { F(u + du, 0, w + dw, u + du, 1, w + dw, I.w2); spot('sit', u + du, w + dw, f, 1); } };
    const mannequin = (u, w) => { F(u, 0, w, u, 1, w, C.belt); F(u, 2, w, u, 5, w, R.pick(C.cloth)); F(u, 6, w, u, 7, w, C.skin); };
    const pots = (u, w) => { F(u, 0, w, u, 1, w, C.pot); const h = 2 + R.int(0, 1), t = (((L && L.opt) || 0).gw | 0) >= VERN_GW ? h + 1 : 4; F(u, 2, w, u, h, w, L.B.stem); F(u, t, w, u, t, w, R.pick(L.B.flower)); };   // (the flower on its stem; before, every other one hung a cell over it)
    const lamps = (st) => { for (let w = 4; w <= e - 2; w += st) for (let u = a + 3; u <= b - 3; u += st) F(u, H, w, u, H, w, I.lit); };
    const sign = () => {   // a board hanging over the street on a beam: the pictogram of the trade
      const { yb, su } = this.signAt(v, len);
      // a sign is lit by one rule (19_neon.js: the trade's evening hours, the town, the quarter), in tubes that come on
      // at dusk; the always-lit signs of a few trades (f) are an input of that rule
      const nz = Neon.sign(T, { seed: sd, town: P.neon || 0, role: P.zones && P.zones[sh.zn] ? P.zones[sh.zn].role : '', top: Math.floor(P.y) + y0 + yb + 7 });   // top: the world's y of the top row
      const fg = nz ? L.bid(MAT.neon, Neon.hex(nz.hex, nz.code)) : C.white;
      // the board is not hung into the space the cars of a roller coaster sweep (its track runs along the inside of the fence
      // of a funfair, and a shop may face that fence): the door goes without it
      if (typeof Coaster !== 'undefined') { const p = pt(su, -1), q = pt(su, -9), x0 = Math.min(p[0], q[0]), z0 = Math.min(p[1], q[1]), x1 = Math.max(p[0], q[0]), z1 = Math.max(p[1], q[1]);
        if (Coaster.sweeps(P, x0, z0, x1, z1, y0 + yb, y0 + yb + 7)) return; }
      // (nor into the room of a railway that comes along the street, since SIGN_RAIL_GW: what the coaches sweep is kept from the wall by the lot, and
      // the board reaches 9 cells out of it)
      if (L && L.T && L.T.gw >= SIGN_RAIL_GW) for (const w of [-9, -5, -1]) { const c = pt(su, w), h = Rail.by(L.T, c[0] + .5, c[1] + .5, SIGN_RAIL); if (h !== null && h < P.y + y0 + yb + 7 && h + RL_CLR > P.y + y0 + yb) return; }
      F(su, yb, -1, su, yb, -9, I.dark); F(su, yb + 1, -2, su, yb + 7, -8, 0, { k: 5, rows: T.i.split('/'), bg: L.bid(MAT.plain, T.c), fg, ax: aw, o: pt(su, -2)[aw], s: dir === 0 || dir === 3 ? -1 : 1, y: y0 + yb + 7 });
    };
    // --- things outside, by the door ---
    const outside = () => {
      const ex = T.ext, ul = Math.max(a + 1, mid - v.dw - 5), ur = Math.min(b - 1, mid + v.dw + 6);
      if (ex === 'pole') { F(ul, 0, -1, ul, 1, -1, C.white); F(ul, 2, -1, ul, 9, -1, 0, { k: 4, ids: [C.red, C.white, C.blue, C.white] }); F(ul, 10, -1, ul, 10, -1, I.lit); }
      else if (ex === 'atm') { F(ul - 1, 0, -1, ul + 1, 8, -1, I.dark); F(ul, 5, -2, ul, 7, -2, C.screen); F(ul - 1, 4, -2, ul + 1, 4, -2, C.steel); }
      else if (ex === 'box') { F(ul, 0, -2, ul + 1, 4, -1, C.blue); F(ul, 5, -2, ul + 1, 5, -1, C.steel); }
      else if (ex === 'crate') { crate(a + 1, -2, Math.max(a + 2, mid - v.dw - 3), -1, C.veg); if (b - 1 - (mid + v.dw + 3) >= 2) crate(mid + v.dw + 3, -2, b - 1, -1, C.veg); }
      else if (ex === 'pots') { for (let u = a + 1; u <= b - 1; u += 2) if (Math.abs(u - mid) > v.dw + 2) pots(u, -1); }
      else if (ex === 'table') {
        // a terrace on the pavement: tables with a parasol through the middle (an item, see Dwell.umb) and two chairs each; only where the
        // plan has pavement, a square or the open ground of the plot for the whole of it (never the road or a car park), with no tree, fence
        // or other thing of the plan standing there, away from the door and from the sign
        const su = Math.min(b - 1, mid + v.dw + 3), S = P.S, ok = (u0, w0, u1, w1) => {
          for (let u = u0; u <= u1; u++) for (let w = w0; w <= w1; w++) { const q = pt(u, w), lx = q[0] - P.ox, lz = q[1] - P.oz; if (lx < 0 || lz < 0 || lx >= S || lz >= S) return false; const m = P.m[lz * S + lx]; if (m && m !== SM.WALK && m !== SM.PLAZA && m !== SM.YARD && m !== SM.PARK) return false; }
          const p = pt(u0, w0), q = pt(u1, w1), x0 = Math.min(p[0], q[0]) - 1, z0 = Math.min(p[1], q[1]) - 1, x1 = Math.max(p[0], q[0]) + 1, z1 = Math.max(p[1], q[1]) + 1;
          for (const t of P.trees) if (t.x >= x0 - 3 && t.x <= x1 + 3 && t.z >= z0 - 3 && t.z <= z1 + 3) return false;
          for (const k of P.boxes) if (k[3] >= x0 && k[0] <= x1 && k[5] >= z0 && k[2] <= z1 && k[1] <= y0 + 5 && k[4] >= y0) return false;
          return true;
        };
        // a table: the top at w −4…−6 round the pole, one chair on the house side of it and one on the street side, facing each other;
        // the guests come round by the street side (via w −9) so the way out of the door stays free. Tables stand 9 cells apart.
        // Under the sign a table goes without a parasol (the board hangs at the height of the canopy)
        // On a narrow pavement the tables stand against the wall (the top at w −1…−3, the chairs at its ends, facing each other), and get a
        // parasol only where its canopy hangs over no road
        const top = (u, w) => { F(u - 1, 3, w - 1, u + 1, 3, w - 1, C.white); F(u - 1, 3, w + 1, u + 1, 3, w + 1, C.white); F(u - 1, 3, w, u - 1, 3, w, C.white); F(u + 1, 3, w, u + 1, 3, w, C.white); };   // open in the middle for the pole
        for (let u = a + 2, last = -99; u <= b - 2; u++) {
          if (u - last < 9 || Math.abs(u - mid) < v.dw + 3) continue;
          if (ok(u - 2, -8, u + 2, -1)) {
            top(u, -5);
            F(u, 0, -3, u, 1, -3, I.w2); F(u, 2, -2, u, 4, -2, I.w2); spot('out', u, -3, 0, [[mid, -9], [u + 2, -9], [u + 2, -3]]);
            F(u, 0, -7, u, 1, -7, I.w2); F(u, 2, -8, u, 4, -8, I.w2); spot('out', u, -7, 2, [[mid, -9], [u + 2, -9], [u + 2, -7]]);
            if (Math.abs(u - su) >= 6) umb.push(P2(u, -5));   // no parasol under the sign
          } else if (Math.abs(u - mid) >= v.dw + 5 && ok(u - 3, -3, u + 3, -1)) {
            top(u, -2);
            for (const k of [-1, 1]) { F(u + 2 * k, 0, -2, u + 2 * k, 1, -2, I.w2); F(u + 3 * k, 2, -2, u + 3 * k, 4, -2, I.w2); spot('out', u + 2 * k, -2, k < 0 ? 1 : 3, [[mid, -3], [u + 2 * k, -3]]); }
            if (Math.abs(u - su) >= 6 && ok(u - 4, -6, u + 4, -1)) umb.push(P2(u, -2));
          } else continue;
          last = u;
        }
      }
    };
    if (T.inn && typeof Bldg !== 'undefined') { if (!T.nos) { sign(); outside(); } return Bldg.inner(T.inn, { sh, v, P, L, I, C, R, T, F, spot, pt, P2, a, b, e, mid, H, len, dep, au, aw, hz, y0, out, spots, shelf, heap, wallShelf, gondU, gondW, fridge, chest, crate, table, pots, mannequin, lamps }); }   // the kinds of 79_bldg.js
    if (!T.nos) sign(); outside();
    // the back of house (47_vplan.js): the partition, the stockroom or the kitchen behind the counter, the toilets; the sales floor in front
    const inv = (x, z) => dir === 0 ? [x - v.x0, z - v.z0] : dir === 1 ? [z - v.z0, v.x1 - x] : dir === 2 ? [x - v.x0, v.z1 - z] : [z - v.z0, x - v.x0];
    const pl = VP ? Vplan.lay({ kind: sh.kind, a, b, e, mid, H: Vplan.hall(P, sh, inv), gw: ((L && L.opt) || 0).gw | 0 }) : null, BK = pl && pl.rooms.length > 0;
    if (pl) { Object.assign(pl, { E: e, a, b, kind: sh.kind, seats: 0 }); e = pl.e; }
    const FD = pl && pl.food && T.cen === 'table';   // a dining room
    // the back wall of the floor in runs clear of the doorways in it (and of the way to the stair hall of the flats; none along a
    // lobby under 1.6 m deep in front of a stair hall)
    const runs = []; if (!(pl && e < 8)) { let s0 = a; const cut = pl ? pl.cuts.slice().sort((p, q) => p[0] - q[0]) : []; for (const g of cut) { if (g[0] - 2 >= s0) runs.push([s0, g[0] - 2]); s0 = Math.max(s0, g[1] + 2); } if (s0 <= b) runs.push([s0, b]); }
    if (sh.kind === 'market') {
      // checkouts on the left of the entrance, fruit and vegetables on the right, aisles of shelves behind, chillers along the walls
      const cats = [D('cn'), D('dy'), D('dr'), C.home, D('sw'), D('sn'), D('bk'), D('dr')];   // the aisles by department
      for (let u = a + 5, i = 0; u + 3 <= mid - v.dw - 6 && i < 5; u += 10, i++) { F(u, 0, 6, u + 1, 3, 13, C.steel); F(u, 4, 6, u + 1, 4, 11, C.belt); F(u, 4, 13, u + 1, 6, 13, C.belt); F(u, 7, 13, u, 7, 13, C.screen); F(u + 2, 0, 13, u + 3, 1, 13, I.w2); spot('staff', u + 3, 12, 3); for (let k = 0; k < 3; k++) spot('queue', u - 2, 12 - k * 3, 2, [[mid, 16], [u - 2, 16]]); }
      for (let u = mid + v.dw + 5, i = 0; u + 5 <= b - 3; u += 8, i++) for (let w = 5; w <= 13; w += 5) { crate(u, w, u + 5, w + 2, D((i + (w > 5)) % 2 ? 'fr' : 'vg'), 2 + (w > 5 ? 1 : 0)); if (w > 5) spot('browse', u + 2, w + 3, 0, [[mid, 16], [u + 2, 16]]); }
      for (const u of pl ? [mid - 5, mid + 5] : [mid - 2, mid + 2]) F(u, 0, 3, u, 4, 3, C.red);   // stacks of baskets (beside the way in, not in it)
      const w0 = 20, w1 = pl ? e - 10 : e - 8;   // a back aisle of 1.6 m along the chillers; a short gondola is not cut by a cross aisle
      if (w1 - w0 >= 8) for (let u = a + 6, i = 0; u + 2 <= b - 6; u += 9, i++) { const half = (w0 + w1) >> 1; if (pl && w1 - w0 < 22) gondW(u, w0, w1, 8, cats[i % cats.length]); else { gondW(u, w0, half - 3, 8, cats[i % cats.length]); gondW(u, half + 3, w1, 8, cats[(i + 3) % cats.length]); } spot('browse', u - 2, R.int(w0, w1), 1, [[mid, 16], [u - 2, 16]]); spot('browse', u + 4, R.int(w0, w1), 3, [[mid, 16], [u + 4, 16]]); }
      { const t = Math.round((b - a - 6) / 3), ch = (u0, u1, ids) => { for (const r of runs) { const p = Math.max(u0, r[0]), q = Math.min(u1, r[1]); if (q - p >= 2) fridge(p, q, e - 1, e, ids); } };
        ch(a + 3, a + 2 + t, C.cold); ch(a + 3 + t, a + 2 + 2 * t, C.meat); ch(a + 3 + 2 * t, b - 3, C.fish); }   // the chillers of the back wall: dairy, meat, fish (clear of the doors behind)
      fridge(a, a + 1, 18, e - 4, C.drink);
      if (pl) { const m = (18 + e - 4) >> 1; fridge(b - 1, b, 18, m - 1, D('fz,ic')); wallShelf(b - 1, b, m + 1, e - 4, C.bread, 12); }   // the freezers stand by the wall, not in the back aisle
      else wallShelf(b - 1, b, 18, e - 4, C.bread, 12);
      const cw0 = e - 6;
      if (!pl) for (let u = a + 8; u + 6 <= b - 8; u += 14) { chest(u, cw0, u + 6, cw0 + 2); const col = a + 6 + 9 * Math.round((u + 3 - a - 10) / 9) + 4; spot('browse', u + 3, cw0 - 1, 2, [[mid, 16], [col, 16], [col, cw0 - 1]]); }
      for (let w = 4; w <= e - 2; w += 7) for (let u = a + 2; u <= b - 2; u += 9) F(u, H, w, Math.min(b - 2, u + 4), H, w, I.lit);
      if (pl) { pl.cnt = null; Vplan.build({ F, C, I, H, spot, wallShelf, fridge, pots, pp, L }, pl); }
      return { x: out, spots, door: P2(mid, 1), plan: pl };
    }
    // --- public institutions: rooms behind partitions; every spot gets a clear way from the door ---
    if (T.civ && !T.cen) {
      const wl = C.white, res = { x: out, spots, door: P2(mid, 1) };
      // a partition at c from p0 to p1 with doorways at the given places (hz: it runs along the front)
      const gd = 3, gh = 12;   // a doorway: 7 × 12 cells
      const part = (hz, c, p0, p1, gaps) => { let s = p0; for (const g of [...gaps, 1e9]) { const t = Math.min(p1, g - gd - 1); if (t >= s) hz ? F(s, 0, c, t, H, c, wl) : F(c, 0, s, c, H, t, wl); if (g < 1e9) hz ? F(g - gd, gh, c, g + gd, H, c, wl) : F(c, gh, g - gd, c, H, g + gd, wl); s = g + gd + 1; } };
      // a bed n cells long (al: along the front), the head at its low end; via — the way to it for the one who lies down
      const bed = (u, w, al, n, col, via) => { const du = al ? n - 1 : 3, dw = al ? 3 : n - 1; F(u, 0, w, u + du, 1, w + dw, C.steel); F(u, 2, w, u + du, 2, w + dw, col); al ? F(u, 3, w + 1, u + 1, 3, w + 2, C.white) : F(u + 1, 3, w, u + 2, 3, w + 1, C.white); if (via) spot('lie', u + du / 2, w + dw / 2, al ? 1 : 2, via, 3); };
      const desk = (u0, w0, u1, w1, scr) => { F(u0, 0, w0, u1, 3, w1, I.floor); if (scr) { F(u0 + 1, 4, w1, u0 + 2, 6, w1, C.belt); F(u0 + 1, 5, w1, u0 + 2, 6, w1, C.screen); } };
      if (sh.kind === 'school') {
        // a lobby along the front, classrooms behind it: the blackboard and the teacher at one end, the door at the other, an aisle behind every row of desks
        const cw = 9, n = Math.max(1, Math.floor((b - a + 1) / 26)), rw = (b - a + 1) / n, gaps = [];
        for (let i = 0; i < n; i++) {
          const u0 = a + Math.round(i * rw), u1 = i === n - 1 ? b : a + Math.round((i + 1) * rw) - 1, gu = u1 - 3, ub = i ? u0 + 1 : a, mw = (cw + e) >> 1; gaps.push(gu);
          if (i) F(u0, 0, cw + 1, u0, H, e, wl);
          F(ub, 4, cw + 4, ub, 9, e - 3, C.board); F(ub + 4, 0, mw - 2, ub + 5, 3, mw + 2, I.floor); spot('staff', ub + 2, mw, 1, [[mid, 4], [gu, 4], [gu, cw + 2], [ub + 2, cw + 2]]);
          for (let u = ub + 9; u + 3 <= gu - 4; u += 5) for (let w = cw + 3; w + 3 <= e; w += 5) { F(u, 0, w, u + 1, 2, w + 1, I.floor); F(u + 3, 0, w, u + 3, 1, w, I.w2); spot('sit', u + 3, w, 3, [[mid, 4], [gu, 4], [gu, w + 3], [u + 3, w + 3]]); }
          F(u1 - (i === n - 1 ? 0 : 1), 0, e - 8, u1 - (i === n - 1 ? 0 : 1), 9, e - 1, 0, shelf(C.books, aw, 3, 0, 0));
        }
        part(1, cw, a, b, gaps);
        for (const [u0, u1] of [[a + 2, mid - 6], [mid + 6, b - 2]]) if (u1 - u0 > 4) { F(u0, 0, 1, u1, 1, 1, I.floor); F(u0, 4, 1, u1, 4, 1, I.dark); F(u0, 5, 1, u1, 8, 1, 0, { k: 3, ids: C.cloth, ax: au, sd }); }   // benches and coats under the windows
        lamps(8); return res;
      }
      if (sh.kind === 'kinder') {
        // one big play room: carpets, low tables, toys along the wall, cots for the nap at the back
        const cots = e - 8;
        for (const [u0, u1, k] of [[a + 4, mid - 5, 0], [mid + 5, b - 4, 1]]) if (u1 - u0 >= 6) {
          F(u0, -1, 5, u1, -1, cots - 6, C.soft[k]);
          for (let u = u0 + 3; u + 2 <= u1 - 2; u += 9) { F(u, 0, 8, u + 2, 1, 10, R.pick(C.toys)); spot('sit', u - 2, 9, 1, 1); spot('sit', u + 4, 9, 3, 1); spot('sit', u + 1, 12, 0, 1); }
          for (let k2 = 0; k2 < 5; k2++) { const u = R.int(u0, u1 - 1), w = R.int(14, Math.max(14, cots - 7)); F(u, 0, w, u + R.int(0, 1), R.int(0, 2), w, R.pick(C.toys)); }
        }
        wallShelf(a, a, 4, cots - 3, C.toys, 5); wallShelf(b, b, 4, cots - 3, C.toys, 5);
        for (let u = a + 2, i = 0; u + 3 <= b - 2; u += 6, i++) if (Math.abs(u + 1.5 - mid) > 3) bed(u, e - 6, 0, 7, C.soft[i & 3], [[mid, 3], [mid, cots - 2], [u + 1.5, cots - 2]]);
        spot('staff', mid + 4, 6, 0); spot('staff', b - 4, cots - 3, 3, [[mid, 3], [mid, cots - 3]]);
        lamps(8); return res;
      }
      if (sh.kind === 'hospital') {
        // the reception and the waiting chairs in front; behind them a corridor with wards on the left and doctors' rooms on the right
        const lw = 16, gl = [], cl = mid - 4, cr = mid + 4;
        F(a + 3, 0, 8, a + 14, 4, 9, C.white); F(a + 3, 5, 8, a + 14, 5, 9, C.teal); F(a + 5, 6, 9, a + 6, 7, 9, C.screen); spot('staff', a + 8, 11, 0, [[mid, 3], [mid, 12], [a + 16, 12], [a + 16, 11]]);
        for (let k = 0; k < 3; k++) spot('queue', a + 6 + k * 3, 6, 2);
        for (let u = mid + 7; u <= b - 3; u += 3) for (const w of [9, 13]) { F(u, 0, w, u, 1, w, C.blue); F(u, 2, w + 1, u, 3, w + 1, C.blue); spot('sit', u, w, 0, [[mid, 3], [u - 1, 3], [u - 1, w]]); }
        pots(mid + 5, 2); pots(a + 1, 2); part(1, lw, a, b, [mid]);
        for (let w0 = lw + 1; w0 + 11 <= e; w0 += 13) {
          const dw = w0 + 5, last = w0 + 24 > e; gl.push(dw);
          if (!last) { F(a, 0, w0 + 12, cl, H, w0 + 12, wl); F(cr, 0, w0 + 12, b, H, w0 + 12, wl); }
          for (const w of [w0 + 1, w0 + 7]) { bed(a + 1, w, 1, 10, C.teal, [[mid, 3], [mid, dw], [a + 13, dw], [a + 13, w + 1.5]]); F(a, 0, w + 4, a, 7, w + 4, C.steel); F(a, 8, w + 4, a, 9, w + 4, C.white); }
          desk(b - 7, w0 + 2, b - 3, w0 + 3, 1); spot('staff', b - 5, w0 + 5, 0, [[mid, 3], [mid, dw], [b - 5, dw]]); F(b - 9, 0, w0 + 5, b - 9, 1, w0 + 5, I.w2); spot('sit', b - 9, w0 + 5, 1, [[mid, 3], [mid, dw]]);
          bed(b - 10, w0 + 8, 1, 10, C.white); F(b, 0, w0 + 4, b, 8, w0 + 6, 0, shelf(C.meds, aw, 4, C.white, 0));
        }
        if (gl.length) { part(0, cl, lw + 1, e, gl); part(0, cr, lw + 1, e, gl); }
        lamps(7); return res;
      }
      if (sh.kind === 'police') {
        // the duty desk and a bench for visitors in front; the office and a holding cell behind the partition
        // the holding cell (Anton): four times the floor of a cell of 11 × 9 cells (2.2 × 1.8 m): the whole back of
        // the station behind a shorter hall (partition at 13, a 2-cell walk in front of the bars), wide enough for 396 cells (22 × 18), but
        // the office keeps a strip of one desk by the left wall (so in the smallest stations, 36 × 34, it is about 3.4 times); its bars are
        // whole across the front: a barred door in a steel frame in the middle, shut
        const lw = Math.min(13, e - 16), cw = lw + 3;
        const cu = Math.max(a + 13, b - Math.max(22, Math.ceil(396 / Math.max(1, e - cw)))), dm = (cu + b) >> 1;
        F(a + 2, 0, 8, mid - 5, 4, 9, I.dark2); F(a + 2, 5, 8, mid - 5, 5, 9, C.steel); F(a + 4, 6, 9, a + 5, 7, 9, C.screen); spot('staff', a + 6, 11, 0, [[mid, 3], [mid, 12], [a + 6, 12]]); spot('queue', a + 6, 6, 2); spot('queue', a + 10, 6, 2);
        F(b, 0, 4, b, 1, lw - 3, I.floor); for (let w = 5; w < lw - 3; w += 3) spot('sit', b, w, 3);
        F(a, 5, 3, a, 9, 6, 0, heap(C.parcel)); part(1, lw, a, b, [mid]);
        for (let u = a + 4; u + 5 <= cu - 4; u += 9) { desk(u, lw + 4, u + 4, lw + 5, 1); F(u + 2, 0, lw + 7, u + 2, 1, lw + 7, I.w2); spot('staff', u + 2, lw + 7, 0, [[mid, 3], [mid, lw + 2], [u + 6, lw + 2], [u + 6, lw + 9], [u + 2, lw + 9]]); }   // (along the bars and round the desk)
        wallShelf(a, a, lw + 2, e - 1, C.parcel, 8);
        const bars = ax => ({ k: 6, id: C.steel, ax });
        F(cu, 0, cw, b, H, cw, 0, bars(au)); for (const u of [dm - 3, dm + 3]) F(u, 0, cw, u, 11, cw, C.steel); F(dm - 3, 12, cw, dm + 3, 12, cw, C.steel);
        F(cu - 1, 0, cw, cu - 1, H, e, 0, bars(aw));
        F(cu + 1, 0, e, b - 1, 1, e, I.floor); spot('cell', dm, e - 1, 0, [[mid, 3], [mid, cw - 2], [dm, cw - 2]]);
        lamps(8); return res;
      }
      // the fire station: bays behind the gates, hoses on the wall, the crew room with lockers and a pole at the back
      const G = v.gt || [0], cw = e - 11; res.bays = [];
      for (const g of G) { for (const d of [-6, 6]) F(mid + g + d, -1, 2, mid + g + d, -1, cw - 2, I.line); if (g || G.length < 2) { const p = P2(mid + g, 13), q = P2(mid + g, 0); res.bays.push({ x: p[0], z: p[1], yaw: Math.atan2(q[0] - p[0], q[1] - p[1]) }); } }
      part(1, cw, a, b, [mid]);
      for (const u of [a, b]) F(u, 5, 5, u, 9, cw - 4, 0, { k: 4, ids: [C.red, C.steel, C.red, C.belt] });
      table(mid - 10, e - 5); for (let u = mid + 5; u + 1 <= b - 4; u += 3) { F(u, 0, e, u + 1, 8, e, (u - mid) % 2 ? C.red : C.steel); F(u, 9, e, u + 1, 9, e, C.fire); }
      spot('staff', mid + 7, e - 3, 0, [[mid, 3], [mid, e - 3]]); spot('staff', mid + 13, e - 5, 0, [[mid, 3], [mid, e - 5]]); spot('staff', mid - 3, cw - 3, 0, 1);
      F(b - 2, 0, cw + 3, b - 2, H, cw + 3, C.steel);
      for (let w = 5; w <= e - 2; w += 7) for (let u = a + 3; u <= b - 3; u += 9) F(u, H, w, u, H, w, I.lit);
      return res;
    }
    // --- an ordinary shop: the counter at the back, shelves along the walls, the trade's own things in the middle ---
    const deep = e >= 18, cw = deep ? e - 6 : -1;   // the counter row (two cells deep)
    const wall0 = 4, wall1 = deep ? e - 8 : e - 3; let ng = 0, fc = 0;   // ng: the side wall (1 left, 2 right) where the seller goes round the counter; fc: the side of a till by the door
    if (T.back === 'oven' && !BK && !(FD && T.ctr && e >= 14) && !(pl && e < 8)) { const u0 = Math.max(a, mid - 3); F(u0, 0, e - 2, u0 + 6, 7, e, I.stone); F(u0 + 2, 2, e - 2, u0 + 4, 4, e - 2, C.fire); F(u0 + 2, 8, e - 1, u0 + 4, H, e, I.stone); wallShelf(a, u0 - 2, e - 1, e, pp, 8); wallShelf(u0 + 8, b, e - 1, e, pp, 8); }
    else if (T.back === 'fridge') for (const r of runs) fridge(r[0], r[1], e - 1, e, pp);
    else if (T.cen === 'mach' || T.cen === 'chair') { /* the walls are used below */ }
    else if (!FD) for (const r of runs) wallShelf(r[0], r[1], e - 1, e, pp, bookish ? 12 : 8);
    // the counter: at the end of the main back room (its staff door behind it), clear of the guests' toilet and of the way to the stairs
    let cnt = null, dreg = null;
    // no room for the counter on the back line: the till by the door along a side wall, looking at the door (the seller between it and the wall)
    const till = () => {
      const L = !pl.cr && T.cen !== 'chair', c0 = L ? a + 2 : b - 3; fc = L ? 1 : 2;   // a barber's chairs keep the left wall F(c0, 0, 3, c0 + 1, 4, 8, I.floor); F(c0, 5, 4, c0, 6, 4, C.belt); F(c0, 7, 4, c0, 7, 4, C.screen);
      spot('staff', L ? a : b - 1, 6, L ? 1 : 3, [[mid, 3], [mid, 10], [L ? a + 1 : b - 1, 10]]); spot('queue', L ? a + 6 : b - 6, 5, L ? 3 : 1); cnt = [c0, 3, c0 + 1, 8];
    };
    if (FD && T.ctr && e >= 14) {
      // the counter of a café or a restaurant runs along a side wall from the kitchen door: the staff behind it come out of the
      // kitchen straight into their aisle (the shelf of the back bar on the wall), the guests queue or sit on stools in front of it, the
      // tables fill the rest of the room on a grid; the main aisle from the door and the band beside the counter stay free
      const cr = pl.cr, dr = pl.mg || (cr ? [b - 4, b] : [a, a + 4]), cu = cr ? dr[0] - 2 : dr[1] + 1, ws = Math.max(6, e - clamp(e - 8, 8, 20)), su = cr ? dr[1] - 1 : dr[0] + 1, f = cr ? 3 : 1, s1 = cr ? -1 : 1;
      if (T.ctr === 'disp') { F(cu, 0, ws, cu + 1, 1, e, C.white); F(cu, 2, ws, cu + 1, 3, e, 0, heap(pp, .1, 8)); F(cr ? cu : cu + 1, 4, ws, cr ? cu : cu + 1, 4, e, C.white); }
      else if (T.ctr === 'bar') { F(cu, 0, ws, cu + 1, 4, e, I.dark2); F(cu, 5, ws, cu + 1, 5, e, I.floor); }
      else { F(cu, 0, ws, cu + 1, 4, e, I.floor); F(cu, 5, ws, cu + 1, 5, e, C.white); }
      F(cu, 6, e - 2, cu + 1, 8, e - 1, C.steel);   // the coffee machine at the back end
      F(cu, 6, ws + 1, cu, 7, ws + 1, C.belt); F(cu, 8, ws + 1, cu, 8, ws + 1, C.screen);   // the till at the front end
      if ((cr ? b - dr[1] : dr[0] - a) <= 0) wallShelf(cr ? b : a, cr ? b : a, ws, e, pp, 9);   // the back bar
      cnt = [cu, ws, cu + 1, e];
      spot('staff', su, (ws + e) >> 1, f); if (e - ws >= 12) spot('staff', su, ws + 2, f);
      let qu = cu + s1 * (cr ? 3 : 4); const bar = T.ctr === 'bar' && (cr ? cu - 7 >= a : cu + 8 <= b), sq = cu + s1 * (cr ? 2 : 3); if (bar) qu += s1 * 3;   // no stools where the room is too narrow for them and the queue
      qu = clamp(qu, a + 1, b - 1);
      // the band of the guests along the counter (stools, the queue) stops short of a toilet in the back corner of a narrow room
      const cub = pl.rooms.find(r => r.cub), b0 = cr ? qu - 1 : cu, b1 = cr ? cu + 1 : qu + 1, wl = cub && cub.u1 >= b0 - 1 && cub.u0 <= b1 + 1 ? cub.w0 - 3 : e - 1;
      if (bar) for (let w = ws + 1; w <= Math.min(e - 1, wl); w += 3) { F(sq, 0, w, sq, 2, w, I.dark); spot('sit', sq, w, cr ? 1 : 3, 1); }
      // (a room with less than two cells beside the counter — the kitchen door takes five of its eight — has no band for the guests: the
      // place at the till was a cell of the counter itself, which nobody reaches. There the queue stands in the main aisle before the front
      // end of the counter. No block of the room changes with it)
      const tight = cr ? cu - a < 2 : b - cu - 1 < 2;
      if (tight) for (let k = 0, w = ws - 2; k < 3 && w >= 4; k++, w -= 3) spot('queue', mid, w, 2);
      else for (let k = 0, w = ws + 1; k < 3 && w <= Math.min(e - 2, wl); k++, w = ws + 1 - 3 * k >= 5 ? ws + 1 - 3 * k : w + 3) spot('queue', qu, w, cr ? 1 : 3);   // at the till, then back along the room
      const q0 = cr ? a : qu + 4, q1 = cr ? qu - 4 : b;   // the tables: on the far side of the main aisle; on the counter's side only in front of it
      dreg = [];
      for (const [u0, u1] of [[q0, mid - 4], [mid + 4, q1]]) {
        if (u1 - u0 < 2) continue; const near = cr ? u0 >= mid : u1 <= mid; let w1 = near ? Math.min(e - 1, ws - 5) : e - 1;
        if (T.back === 'fridge' && runs.some(r => r[1] >= u0 - 1 && r[0] <= u1 + 1)) w1 = Math.min(w1, e - 3);   // the chillers along the back
        if (u1 >= b0 - 2 && u0 <= b1 + 2) w1 = Math.min(w1, ws - 8);   // a narrow room: no table in the band of the counter, only in front of the queue
        if (cub && cub.u1 >= u0 - 1 && cub.u0 <= u1 + 1) {   // the toilet in the back corner: the tables in front of it, and beside it up to the back
          const v0 = cub.u0 > u0 ? u0 : cub.u1 + 2, v1 = cub.u0 > u0 ? cub.u0 - 2 : u1, cw = Math.min(w1, cub.w0 - 6); dreg.push([u0, u1, 5, cw]);
          if (v1 - v0 >= 2 && w1 - cw >= 9) dreg.push([v0, v1, cw + 5, w1]); continue;
        }
        dreg.push([u0, u1, 5, w1]);
      }
    } else if (deep && T.ctr) {
      let cl = clamp(b - a - 7, 6, 26);
      const cr = pl && pl.cr, ban = pl ? pl.cuts.filter(g => g !== pl.mg && !(pl.mg && g[0] === pl.mg[0])) : [];
      let A0 = a, B0 = b; for (const g of ban) { if (!cr && g[0] <= A0 + 1 && g[1] >= A0) A0 = g[1] + 1; if (cr && g[1] >= B0 - 1 && g[0] <= B0) B0 = g[0] - 1; }   // a cubicle in the corner: the counter starts past it
      let lim = cr ? (pl ? A0 - 1 : -1e9) : pl ? B0 + 1 : 1e9; for (const g of ban) { if (!cr && g[0] > A0) lim = Math.min(lim, g[0]); if (cr && g[1] < B0) lim = Math.max(lim, g[1]); }
      cl = Math.min(cl, cr ? B0 - 1 - (lim + 3) : lim - 3 - (A0 + 1));
      let u0 = cr ? B0 - 1 - Math.max(cl, 6) : A0 + 1, u1 = u0 + Math.max(cl, 6);
      if (cl < 6 && (cr ? B0 - 2 - (lim + 1) : lim - 1 - (A0 + 2)) >= 3) { u0 = cr ? lim + 1 : A0 + 2; u1 = cr ? B0 - 2 : lim - 1; ng = A0 === a && B0 === b ? cr ? 2 : 1 : 0; }   // a narrow floor by a back room: the seller's way round the wall end of a short counter
      else if (cl < 6 && pl) u0 = null;
      else if (pl && (cr ? u0 <= a + 4 : u1 >= b - 4)) ng |= cr ? 1 : 2;   // the seller's way past the far end along the side wall: its shelves stop short
      if (u0 === null) till(); else {
      cl = u1 - u0; cnt = [u0, cw, u1, cw + 1];
      if (T.ctr === 'disp') { F(u0, 0, cw, u1, 1, cw + 1, C.white); F(u0, 2, cw, u1, 3, cw + 1, 0, heap(pp, .1, 8)); F(u0, 4, cw + 1, u1, 4, cw + 1, C.white); }
      else if (T.ctr === 'bar') { F(u0, 0, cw, u1, 4, cw + 1, I.dark2); F(u0, 5, cw, u1, 5, cw + 1, I.floor); for (let u = u0 + 2; u < u1; u += 4) { F(u, 0, cw - 2, u, 2, cw - 2, I.dark); spot('sit', u, cw - 2, 2, 1); } F(u1 - 2, 6, cw + 1, u1 - 1, 8, cw + 1, C.steel); }
      else { F(u0, 0, cw, u1, 4, cw + 1, I.floor); F(u0, 5, cw, u1, 5, cw + 1, T.ctr === 'teller' ? I.stone : C.white); if (T.ctr === 'teller') for (let u = u0; u <= u1; u++) if ((u - u0) % 6 > 1) F(u, 6, cw, u, 10, cw, I.glass); }
      if (T.ctr !== 'teller') { F(u0 + 1, 6, cw + 1, u0 + 1, 7, cw + 1, C.belt); F(u0 + 1, 8, cw + 1, u0 + 1, 8, cw + 1, C.screen); }   // the till
      const su = clamp(mid, u0 + 1, u1 - 2); spot('staff', su, cw + 3, 0); for (let k = 0; k < 3; k++) spot('queue', su, cw - 2 - k * 3, 2, su === mid ? [[mid, 3]] : [[mid, 3], [mid, cw - 2 - k * 3]]);
      if (T.ctr === 'teller' && cl > 14) { spot('staff', u0 + 3, cw + 3, 0); spot('queue', u0 + 3, cw - 2, 2, 1); }
      }
    } else if (T.ctr && e >= 9) {
      let cu = pl && pl.cr ? b - 5 : a + 1, cu1 = cu + 4; const cw2 = pl ? e - 6 : e - 4;
      if (pl && !(pl.food && T.cen === 'table')) { if (pl.cr) cu = Math.max(cu, a + 4); else cu1 = Math.min(cu1, b - 4); }   // the shelves of the far wall leave the seller 0.4 m
      if (pl) for (const g of pl.cuts.filter(g => g !== pl.mg && !(pl.mg && g[0] === pl.mg[0]))) { if (!pl.cr && g[0] <= a + 1 && g[1] >= cu) { cu = g[1] + 1; cu1 = cu + 4; } if (pl.cr && g[1] >= b - 1 && g[0] <= cu1) { cu1 = g[0] - 1; cu = cu1 - 4; } }   // not in front of a cubicle in the corner
      if (pl) for (const g of pl.cuts.filter(g => g !== pl.mg && !(pl.mg && g[0] === pl.mg[0]))) { if (!pl.cr && g[0] > a && cu1 > g[0] - 3) { cu1 = g[0] - 3; cu = Math.max(a, cu1 - 4); } if (pl.cr && g[1] < b && cu < g[1] + 3) { cu = g[1] + 3; cu1 = Math.min(b, cu + 4); } }   // 0.4 m past its end to the seller
      if (pl && (cu1 - cu < 3 || cu < a || cu1 > b)) till(); else { F(cu, 0, cw2, cu1, 4, cw2 + 1, I.floor); const su = (cu + cu1) >> 1; spot('staff', su, pl ? e - 3 : e - 2, 0); spot('queue', su, cw2 - 2, 2); cnt = [cu, cw2, cu1, cw2 + 1]; }
    }   // (0.6 m behind it for the seller)   // a small room: a short counter in the corner
    // side walls (they stop 0.8 m short of a cubicle in the back corner, its door free)
    const cubW = (L) => pl ? Math.min(1e9, ...pl.rooms.filter(r => r.cub && (L ? r.u0 <= a + 1 : r.u1 >= b - 1)).map(r => r.w0 - 5)) : 1e9, w1L = Math.min(wall1, cubW(1)), w1R = Math.min(wall1, cubW(0));
    if (T.cen === 'mach') {   // washing machines along both walls
      for (let w = wall0; w + 2 <= wall1; w += 4) for (const u of [a, b - 2]) if (w + 2 <= (u === a ? w1L : w1R)) { F(u, 0, w, u + 2, 4, w + 2, C.white); F(u === a ? u + 2 : u, 2, w + 1, u === a ? u + 2 : u, 2, w + 1, C.tank); F(u, 5, w, u + 2, 5, w + 2, C.steel); spot('browse', u === a ? u + 4 : u - 2, w + 1, u === a ? 3 : 1); }
      if (!pl || b - a >= 18) for (let w = wall0 + 2; w + 4 <= wall1; w += 12) { F(mid - 1, 0, w, mid + 1, 1, w + 4, I.floor); spot('sit', mid - 2, w + 2, 3); }   // (a bench only where it leaves a way past)
    } else if (T.cen === 'chair') {   // the barber's chairs face the mirrors on the left wall; a waiting bench on the right
      for (let w = wall0 + 1; w + 3 <= w1L; w += 7) { F(a, 4, w - 1, a, 9, w + 3, C.mirror); F(a + 1, 0, w - 1, a + 1, 3, w + 3, C.white); F(a + 4, 0, w + 1, a + 4, 1, w + 1, C.belt); F(a + 5, 0, w + 1, a + 5, 4, w + 1, C.red); spot('sit', a + 4, w + 1, 3, 1); spot('staff', a + 6, w + 2, 3); }
      { const v0 = fc === 2 ? wall0 + 7 : wall0, v1 = Math.min(wall1 - (ng & 2 ? 2 : 0), v0 + 10); F(b - 1, 0, v0, b, 1, v1, I.floor); F(b, 2, v0, b, 4, v1, I.floor); for (let w = v0 + 1; w < v1; w += 3) spot('sit', b - 1, w, 3); }   // (after the till by the door, short of the seller's way round the counter)
      for (const [u0, u1] of pl ? runs : [[a, b]]) wallShelf(u0, u1, e - 1, e, pp, 8);   // (the doorways in the partition and the residents' way stay free)
    } else if (T.cen === 'tank') {
      for (let w = wall0; w + 4 <= wall1; w += 6) for (const u of [a, b - 1]) if (w + 4 <= (u === a ? w1L : w1R)) { F(u, 0, w, u + 1, 2, w + 4, I.dark); F(u, 3, w, u + 1, 6, w + 4, C.tank); F(u, 7, w, u + 1, 7, w + 4, I.dark); spot('browse', u === a ? u + 3 : u - 2, w + 2, u === a ? 3 : 1); }
    } else if (wall1 - wall0 >= 4 && !(pl && pl.food && T.cen === 'table')) {   // a dining room has its tables along the walls
      wallShelf(a, a + 1, fc === 1 ? wall0 + 7 : wall0, w1L - (ng & 1 ? 2 : 0), pq, bookish ? 12 : 8); wallShelf(b - 1, b, fc === 2 ? wall0 + 7 : wall0, w1R - (ng & 2 ? 2 : 0), pq, bookish ? 12 : 8);
      spot('browse', a + 3, Math.min(w1L, Math.max(fc === 1 ? wall0 + 8 : 0, R.int(wall0, wall1))), 3); spot('browse', b - 3, Math.min(w1R, Math.max(fc === 2 ? wall0 + 8 : 0, R.int(wall0, wall1))), 1);
    }
    // the middle: left and right of the aisle that leads from the door to the counter
    const c0 = 6, c1 = deep ? (pl ? e - 14 : e - 10) : pl ? e - 10 : e - 6, halves = [[a + 5, mid - 4], [mid + 4, b - 5]], cen = T.cen;
    if (c1 - c0 >= 5) for (const [h0, h1] of halves) {
      if (h1 - h0 < 2) continue;
      if (cen === 'gond' || cen === 'low') for (let u = h0; u + 2 <= h1; u += 8) { gondW(u, c0, c1, cen === 'low' ? 4 : 8, pq); spot('browse', u + 4, R.int(c0, c1), 3); }
      else if (cen === 'rack') for (let u = h0; u <= h1; u += 5) { F(u, 0, c0, u, 7, c0, I.dark); F(u, 0, c1, u, 7, c1, I.dark); F(u, 7, c0, u, 7, c1, I.dark); F(u, 3, c0 + 1, u, 6, c1 - 1, 0, { k: 3, ids: C.cloth, ax: aw, sd }); spot('browse', u + 2, R.int(c0, c1), 3); }
      else if (cen === 'crate') for (let u = h0; u + 3 <= h1; u += 6) for (let w = c0; w + 2 <= c1; w += 5) { crate(u, w, u + 3, w + 2, pq, 2); if (R() < .4) spot('browse', u + 4, w + 1, 3); }
      else if (cen === 'table' && FD) continue;   // the dining room below
      else if (cen === 'table') for (let u = h0 + 3; u + 3 <= h1 + 2; u += 9) for (let w = c0 + 3; w + 3 <= c1; w += 9) table(u, w, T.ctr === 'bar' ? I.floor : C.white);
      else if (cen === 'pots') for (let u = h0; u <= h1; u += 2) for (let w = c0; w <= c1; w += 3) if (R() < .7) pots(u, w);
      else if (cen === 'desk') for (let u = h0; u + 4 <= h1; u += 8) for (let w = c0; w + 1 <= c1; w += 6) { F(u, 0, w, u + 4, 3, w + 1, C.white); if (sh.kind === 'tech') { F(u + 1, 4, w, u + 3, 6, w, C.belt); F(u + 1, 4, w + 1, u + 3, 6, w + 1, C.screen); } else F(u + 2, 0, w + 3, u + 2, 1, w + 3, I.w2); spot(sh.kind === 'tech' ? 'browse' : 'sit', u + 2, w + 3, 0, 1); }
      else if (cen === 'blocks') { for (let u = h0; u + 2 <= h1; u += 8) gondW(u, c0 + 6, c1, 4, pq); for (let k = 0; k < 4; k++) { const u = R.int(h0, h1 - 1), w = R.int(c0, c0 + 3), n = R.int(1, 2); F(u, 0, w, u + 1, 1, w + 1, R.pick(C.toys)); if (n > 1) F(u, 2, w, u, 3, w, R.pick(C.toys)); } spot('browse', (h0 + h1) >> 1, c0 + 4, 2, [[mid, 3], [mid, c0 + 4]]); }
    }
    if (FD) {   // tables on a grid spaced for the m² a seat of the trade, the way behind the counter kept free
      const regs = dreg || [[a, mid - 4, 5, e - 3], [mid + 4, b, 5, e - 3]], ap = pl && pl.H && pl.H.ap;
      // (the residents of the flats above walk through the dining room to their stairs: the tables in the columns of their way stop
      // three cells short of the back line, an aisle across to it)
      if (ap) for (const r of regs) if (r[1] >= ap.u0 - 1 && r[0] <= ap.u1 + 1) r[3] -= 3;
      Vplan.dine({ a, b, mid, F, I, spot }, regs, Vplan.TRADE[sh.kind].q || 1.5, T.ctr === 'bar' ? I.floor : C.white);
    }
    if (pl) {
      pl.cnt = cnt; if (pl.food) pl.seats = spots.sit.length;
      const M = pl.rooms.find(r => r.t === 'kitchen');   // the pass: over the counter, into the kitchen, beside its door
      if (M && cnt && dreg) { if (cnt[0] >= M.u0 && cnt[2] <= M.u1) pl.pass = [cnt[0], cnt[2]]; }
      else if (M && cnt && pl.mg) { const p0 = Math.max(cnt[0] + 1, M.u0 + 1), p1 = Math.min(cnt[2] - 1, M.u1 - 1), d0 = pl.mg[0] - 2, d1 = pl.mg[1] + 2; let s0 = p0, s1 = p1; if (d0 - p0 >= p1 - d1) s1 = Math.min(p1, d0); else s0 = Math.max(p0, d1); if (s1 - s0 >= 2) pl.pass = [Math.max(s0, s1 - 7), s1]; }
      Vplan.build({ F, C, I, H, spot, wallShelf, fridge, pots, pp, L }, pl);
    }
    if (cen === 'rack') for (const u of [a + 3, b - 3]) if (Math.abs(u - mid) > v.dw + 2) mannequin(u, 2);
    if (cen === 'tank' && c1 - c0 >= 5) for (const u of [mid - 8, mid + 6]) if (u > a + 4 && u + 2 < b - 4) { F(u, 0, c0, u + 2, 3, c0 + 2, I.dark2); F(u, 4, c0, u + 2, 7, c0 + 2, I.dark); }   // cages
    lamps(8);
    return { x: out, spots, door: P2(mid, 1), umb, plan: pl };
  },
  // one cell of a patterned box (0 — nothing)
  cell(p, x, ry, y, z) {
    if (p.dp) return p.k === 1 && ry % p.p === 0 ? p.fr : 0;   // food: the boards only, the goods are items (48_stock.js)
    if (p.k === 1) { const m = ry % p.p; if (!m) return p.fr; if (p.p > 3 && m === p.p - 1) return 0; const h = hash2((p.ax ? z : x) >> p.g, ((ry / p.p) | 0) * 7 + (p.ax ? x : z), p.sd); return h < .07 ? 0 : p.ids[(h * 977 | 0) % p.ids.length]; }
    if (p.k === 2) { const h = hash2(x, z, p.sd + ry); return h < p.e ? 0 : p.ids[(h * 977 | 0) % p.ids.length]; }
    if (p.k === 3) { const a = p.ax ? z : x; if (a % 3 === 2) return 0; const h = hash2((a / 3) | 0, p.ax ? x : z, p.sd); return ry < 1 && h < .5 ? 0 : p.ids[(h * 977 | 0) % p.ids.length]; }
    if (p.k === 4) return p.ids[(ry >> 1) % p.ids.length];
    if (p.k === 6) return ((p.ax ? z : x) & 1) ? p.id : 0;   // bars
    if (p.k === 5) { const c = ((p.ax ? z : x) - p.o) * p.s, r = p.y - y, row = p.rows[r]; return row && row[c] === 'X' ? p.fg : p.bg; }
    return 0;
  },
  // Settle.draw hook: the part of the interior that falls into the column
  draw(inn, gy, X0, Z0, X1, Z1, put) {
    for (const b of inn.x) {
      if (b[3] < X0 || b[0] > X1 || b[5] < Z0 || b[2] > Z1) continue; const p = b[7];
      for (let z = Math.max(Z0, b[2]); z <= Math.min(Z1, b[5]); z++) for (let x = Math.max(X0, b[0]); x <= Math.min(X1, b[3]); x++) for (let y = b[1]; y <= b[4]; y++) { const id = p ? this.cell(p, x, y - b[1], y, z) : b[6]; if (id) put(x, gy + y, z, id < 0 ? 0 : id); }   // -1: cut out (an opening in a floor)
    }
  },
};

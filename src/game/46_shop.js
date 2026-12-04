// ---------- shops in town: a small building with a shop window, a sign and goods inside ----------
const SHOPS = {
  grocery: { e: '🛒', n: tr('Продукты', 'Grocery'), wall: '#e9e4d6', acc: '#3e8948', floor: [MAT.checker, '#e6e2d6'] },
  cafe: { e: '☕', n: tr('Кафе', 'Café'), wall: '#f1e3cf', acc: '#b8443c', floor: [MAT.wood, '#b07a48'] },
  furniture: { e: '🛋️', n: tr('Мебельный', 'Furniture store'), wall: '#dfe3e6', acc: '#3a5fa8', floor: [MAT.wood, '#c9a273'] },
  books: { e: '📚', n: tr('Книжный', 'Bookshop'), wall: '#e8dcc0', acc: '#68386c', floor: [MAT.wood, '#8f6a48'] },
  flowers: { e: '🌷', n: tr('Цветы', 'Flower shop'), wall: '#f4efe6', acc: '#f77bba', floor: [MAT.tile, '#d9e6dc'] },
};
const SHOP_KINDS = Object.keys(SHOPS);
function buildShop(seed, kind, lot, found) {   // found: the shop takes things from the shelves (45_furnish.js Haunt, FOUND_GW); lot: a car park in front, three places on each side of the entrance (Town.shopLot knows the places)
  const R = RNG(seed), T = SHOPS[kind], SX = 120, SZ = 124, w = new World(SX, GY + 40, SZ), B = (m, c) => w.bid(m, c);
  w.fill(0, 0, 0, SX - 1, 0, SZ - 1, B(MAT.stone, '#6b6966')); w.fill(0, 1, 0, SX - 1, GY - 2, SZ - 1, B(MAT.dirt, '#7a5a3c')); w.fill(0, GY - 1, 0, SX - 1, GY - 1, SZ - 1, B(MAT.grass, '#62b046'));
  const x0 = 20, x1 = 100, z0 = 30, z1 = 90, top = GY + 18;
  const wall = B(MAT.plain, T.wall), acc = B(MAT.plain, T.acc), white = B(MAT.plain, '#f6f3ec'), glass = B(MAT.glass, '#c4ecfa'), roof = B(MAT.concrete, '#8d8f92'), plinth = B(MAT.stone, '#8b8681');
  w.fill(8, GY - 1, 0, SX - 9, GY - 1, z0 - 1, B(MAT.tile, '#cfc8b8'));                                  // forecourt in front of the entrance
  if (lot) { const asp = B(MAT.concrete, '#5a5c60'), ln = B(MAT.plain, '#e9e6dc'); for (const [a, b] of [[8, 44], [76, 111]]) { w.fill(a, GY - 1, 0, b, GY - 1, 26, asp); for (let x = a; x <= b + 1; x += 12) w.fill(Math.min(x, b), GY - 1, 4, Math.min(x, b), GY - 1, 26, ln); } }
  w.fill(x0, GY, z0, x1, GY, z1, B(T.floor[0], T.floor[1]));
  for (const [a, b, c, d] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) { w.fill(a, GY + 1, b, c, top - 1, d, wall); w.fill(a, GY, b, c, GY, d, plinth); }
  w.fill(x0 - 1, top, z0 - 1, x1 + 1, top, z1 + 1, roof);
  for (const [a, b, c, d] of [[x0 - 1, z0 - 1, x1 + 1, z0 - 1], [x0 - 1, z1 + 1, x1 + 1, z1 + 1], [x0 - 1, z0 - 1, x0 - 1, z1 + 1], [x1 + 1, z0 - 1, x1 + 1, z1 + 1]]) w.fill(a, top + 1, b, c, top + 1, d, acc);
  w.fill(x0 + 3, GY + 2, z0, x1 - 3, GY + 12, z0, glass);                                                 // shop window
  w.fill(55, GY + 1, z0, 64, GY + 11, z0, 0);                                                             // entrance (double door)
  for (const x of [x0, x1]) w.fill(x, GY + 6, z0 + 14, x, GY + 11, z1 - 14, glass);
  for (let x = x0 - 1; x <= x1 + 1; x++) w.fill(x, GY + 13, z0 - 6, x, GY + 13, z0 - 1, ((x - x0 + 1) >> 2) & 1 ? acc : white);   // striped awning
  const glow = B(MAT.glow, T.acc); w.fill(38, GY + 15, z0 - 1, 82, GY + 16, z0 - 1, glow); w.fill(37, GY + 14, z0 - 1, 83, GY + 14, z0 - 1, white); w.fill(37, GY + 17, z0 - 1, 83, GY + 17, z0 - 1, white);   // glowing sign
  const hd = B(MAT.leaves, '#3d8a3c'); for (let x = 10; x < SX - 10; x++) if (x < x0 - 4 || x > x1 + 4) w.fill(x, GY, z0 + 2, x, GY + 3 + (R() < .3 ? 1 : 0), z0 + 3, hd);
  for (let i = 0; i < 3; i++) growTree(w, R, R.int(8, SX - 10), R.int(z1 + 10, SZ - 10), R.pick(['oak', 'birch', 'sakura', 'apple']));
  w.meta = { ox: x0, oz: z0, plan: null, seed, found: found | 0, shop: kind, lot: lot ? 1 : 0, doors: [['door_double', 55, GY + 1, z0, 0]], rooms: [], nf: 1, furn: 0, spawn: { x: 60.5, y: GY, z: 3.5, yaw: 0 },
    box: { x0, z0, x1: x1 + 1, z1: z1 + 1, h: 19, rh: 1, wm: MAT.plain, wc: T.wall, rm: MAT.concrete, rc: '#8d8f92' } };
  return w;
}
// goods and fittings of the shop
function furnishShop(w) {
  const m = w.meta; if (m.furn) return; m.furn = 1; w.initOcc();
  const kind = m.shop, y = GY + 1, x0 = 21, x1 = 99, z0 = 31, z1 = 89, R = RNG(kind.length * 977 + w.sx);
  const L = id => Lib.get(id);
  const put = (id, x, z, r, yy) => { const it = L(id); if (!it) return null; if (!w.canPlace(it, x, yy == null ? y : yy, z, r || 0, 0)) return null; const i = makeInst(it, x, yy == null ? y : yy, z, r || 0); i.inside = true; w.addInst(i); return i; };
  for (const d of m.doors) { const it = L(d[0]); if (it) w.addInst(makeInst(it, d[1], d[2], d[3], d[4])); }
  // a row of items along the back wall (backs to the wall) and along the sides
  const back = (ids, gap) => { let x = x0 + 1; for (let k = 0; x < x1 - 4; k++) { const it = L(ids[k % ids.length]); if (!it) break; put(it.id, x, z1 - it.model.cd + 1, 2); x += it.model.cw + (gap || 0); } };
  const side = (ids, gap) => { let z = z0 + 14; for (let k = 0; z < z1 - 8; k++) { const it = L(ids[k % ids.length]); if (!it) break; put(it.id, x0, z, 3); put(it.id, x1 - it.model.cd + 1, z, 1); z += it.model.cw + (gap || 0); } };
  const lamps = id => { const it = L(id); if (it) for (const x of [36, 60, 84]) for (const z of [45, 72]) put(id, x - (it.model.cw >> 1), z - (it.model.cd >> 1), 0, GY + 18 - it.model.ch); };
  if (kind === 'grocery') {
    // store shelves with real food on their three boards (FOODS, build/items/99_food.mjs): a shelf is one department
    const DP = ['cn', 'dy', 'dr', 'sw', 'bk', 'sn', 'da', 'vg', 'fr', 'dr', 'cn', 'mt'], BASE = [2, 12, 23]; let nsh = 0;
    const stock = s => {
      if (!s) return; const F = FOODS[DP[nsh++ % DP.length]], r = s.r, n = s.it.model.cw;
      for (const v of BASE) for (let c = 0; c < n;) {
        const it = L(R.pick(F)[0]), m = it && it.model; if (!m || m.cd > 2 || c + m.cw > n || m.size[1] > 9) { c++; continue; }
        const a = r === 0 || r === 3 ? c : n - c - m.cw, X = r === 0 || r === 2 ? s.x + a : s.x + (r === 3 ? 2 - m.cd : 0), Z = r === 0 || r === 2 ? s.z + (r === 0 ? 2 - m.cd : 0) : s.z + a;
        const i = makeInst(it, X, s.y + (v >> 2), Z, r, null, v & 3); i.inside = true; w.addInst(i); c += m.cw;
      }
    };
    back(['fridge'], 1);
    { let z = z0 + 14; const it = L('shop_shelf'); for (; it && z < z1 - 8; z += it.model.cw + 1) { stock(put('shop_shelf', x0, z, 3)); stock(put('shop_shelf', x1 - it.model.cd + 1, z, 1)); } }
    for (const z of [46, 62]) for (let x = 32; x < 86; x += 12) { stock(put('shop_shelf', x, z, 2)); stock(put('shop_shelf', x, z + 2, 0)); }
    for (let i = 0; i < 3; i++) put('counter', 26 + i * 3, 36, 2); put('trash_bin', 36, 36, 0); lamps('ceiling_lamp');
  } else if (kind === 'cafe') {
    for (const [tx, tz] of [[30, 42], [48, 42], [72, 42], [30, 62], [72, 62]]) { const t = put('round_table', tx, tz, 0), c = L('chair'); if (t && c) { put('chair', tx + 2, tz - 2, 0); put('chair', tx + 2, tz + 6, 2); put('chair', tx - 2, tz + 2, 3); put('chair', tx + 6, tz + 2, 1); } }
    back(['counter', 'counter_sink', 'counter', 'fridge', 'counter_drawers'], 0);
    for (let i = 0; i < 5; i++) put('bar_stool', 40 + i * 5, z1 - 6, 2); put('plant', x0 + 1, z0 + 2, 0); put('plant', x1 - 3, z0 + 2, 0); put('record_player', x0 + 1, 76, 3); lamps('pendant_lamp');
  } else if (kind === 'furniture') {
    put('sofa3', 26, 40, 0); put('coffee_table', 29, 47, 0); put('rug', 25, 44, 0); put('sofa_corner', 46, 40, 0); put('armchair', 66, 40, 0); put('armchair', 74, 40, 0); put('floor_lamp', 82, 40, 0);
    put('bed_double', 26, 62, 0); put('nightstand', 36, 62, 0); put('bed_single', 44, 62, 0); put('wardrobe', 56, 86, 2); put('wardrobe_wide', 66, 86, 2); put('dresser', 80, 86, 2);
    put('dining_table', 62, 60, 0); put('chair', 63, 58, 0); put('chair', 67, 58, 0); put('chair', 63, 64, 2); put('chair', 67, 64, 2); put('arc_lamp', 84, 62, 3); lamps('chandelier');
  } else if (kind === 'books') {
    back(['bookshelf'], 0); side(['bookshelf'], 0);
    for (const z of [48, 64]) for (let x = 34; x < 84; x += 6) { put('bookshelf', x, z, 0); put('bookshelf', x, z + 2, 2); }
    put('armchair', 30, 36, 0); put('armchair', 84, 36, 0); put('globe', 44, 36, 0); put('floor_lamp', 38, 36, 0); put('counter', 70, 36, 2); put('counter', 73, 36, 2); lamps('ceiling_lamp');
  } else {
    back(['planter_box', 'flower_pot_big'], 1); side(['flower_pot_big', 'plant', 'cactus'], 2);
    for (const z of [46, 60]) for (let x = 32; x < 86; x += 9) put(R.pick(['planter_box', 'flower_pot_big', 'plant', 'vase_flowers', 'cactus']), x, z, 0);
    put('counter', 28, 36, 2); put('counter', 31, 36, 2); const hp = L('hanging_plant'); if (hp) for (const x of [34, 50, 66, 82]) put('hanging_plant', x, 40, 0, GY + 18 - hp.model.ch); lamps('ceiling_lamp');
  }
  if (m.found) {
    // the goods of this shop alone: things of the shelves that haunt a shop of its kind, set down by the law of every room (furnKit
    // spare: at a wall, on a wall, under the ceiling, on a counter), clear of the way in from the door …
    const Q = RNG((m.seed ^ 0x5f0d) >>> 0), keep = [], add = (it, X, Y, Z, r, vo, h) => { if (!w.canPlace(it, X, Y, Z, r, 0, h)) return null; const i = makeInst(it, X, Y, Z, r, null, vo, h); i.inside = true; w.addInst(i); return i; };
    for (let z = z0; z < z0 + 12; z++) for (let x = 53; x <= 66; x++) for (let Y = y; Y < y + 2; Y++) { const q = (Y * w.sz + z) * w.sx + x; if (!w.occ[q]) { w.occ[q] = 65535; keep.push(q); } }
    furnKit(w, Q, L, add, { seed: m.seed, TH: THEMES[0], spare: m.found, acc() {} }).spare({ t: 'shop:' + kind, y, X0: x0, X1: x1, Z0: z0, Z1: z1, ch: 17 }, w.insts.filter(i => i && i.inside), 7);
    for (const q of keep) w.occ[q] = 0;
    // … and what stands before a shop (the haunt 'front') by the wall beside its door: a board on end against the wall (meta.lean), a
    // bicycle along it, a thing of the street with its back to it (one taller than the awning stands before the awning)
    const F = Haunt.pool('front', m.found);
    for (let n = Q.int(1, 3), t = 0; n > 0 && t < 30 && F.length; t++) {
      const it = Q.pick(F), z = it.def.meta.size, on = it.def.meta.lean ? 2 : 0, r = on || z[2] <= z[0] ? 2 : Q.chance(.5) ? 1 : 3, d = instDims(it, r, on), x = Q.chance(.5) ? Q.int(24, 52 - d[0]) : Q.int(67, 96 - d[0]), Z = (d[1] > 13 ? 24 : 30) - d[2];
      if (!w.canPlace(it, x, GY, Z, r, 0, on)) continue;
      w.addInst(makeInst(it, x, GY, Z, r, null, 0, on)); n--;
    }
  }
  for (const x of w.meta.lot ? [47, 68] : [30, 86]) { const b = L('bench'), z = w.meta.lot ? 24 : 18; if (b) { const i = makeInst(b, x, GY, z, 0); if (w.canPlace(b, x, GY, z, 0, 0)) w.addInst(i); } }
}

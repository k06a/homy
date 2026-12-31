// ---------- doors in the openings and basic furnishing of the rooms ----------
// The furniture "knows" about windows and doors: tall cabinets do not block windows, the desk and the sink reach for a window, the bed head goes to a solid wall,
// the sofa faces the TV, armchairs stand at 45°. Wood and fabric colours follow one scheme for the whole house.
const THEMES = [
  { wood: '#b98a5a', wood2: '#6b4a32', a: '#4f7a8c', b: '#d9a441', rug: '#3f6a8a', k: '#e8e2d5' },   // 0: light oak, turquoise and mustard
  { wood: '#7a5638', wood2: '#4a3324', a: '#b8554a', b: '#e8d5a8', rug: '#8a3a3a', k: '#f1ece2' },   // 1: walnut and terracotta
  { wood: '#d9c3a0', wood2: '#b08a5a', a: '#6f8f6a', b: '#e9dcc0', rug: '#6a8f7a', k: '#dfe7df' },   // 2: birch and sage
  { wood: '#4a403a', wood2: '#2a2624', a: '#7a7f8a', b: '#c9785a', rug: '#4a4a52', k: '#3f4650' },   // 3: dark modern, grey and rust
  { wood: '#a9794d', wood2: '#5a3a22', a: '#5a6fa8', b: '#e2b84a', rug: '#3a4a7a', k: '#34506b' },   // 4: classic, blue and gold
  { wood: '#c9a273', wood2: '#8a6a4a', a: '#a8708a', b: '#e8d5c8', rug: '#8a5a7a', k: '#efe6da' },   // 5: warm wood and dusty rose
  { wood: '#cdb083', wood2: '#4d3a2c', a: '#3d5875', b: '#dcd6c6', rug: '#5b6d5a', k: '#ece7da' },   // 6: Kyoto hinoki, indigo and tatami sage
  { wood: '#e2cfb0', wood2: '#a88963', a: '#5d7c8a', b: '#eae3d5', rug: '#7b8a8e', k: '#f2efe8' },   // 7: Nordic pale birch, fjord wool and linen
  { wood: '#8c6239', wood2: '#4f3520', a: '#2f6a9c', b: '#f2eadb', rug: '#b55c3c', k: '#f6f2ea' },   // 8: Mediterranean olive wood, cobalt and limestone
  { wood: '#9e6f43', wood2: '#563921', a: '#8c4438', b: '#dfd0b8', rug: '#6e3b32', k: '#e5dac8' },   // 9: Alpine larch, hearth crimson and natural wool
];
const TRAD_THEMES = {
  japan: [6, 2], china: [6, 1], asia: [6, 2], gadang: [6, 1], pavilion: [6, 2],
  nordic: [7, 2], north: [7, 0], izba: [9, 7], terem: [9, 4], chalet: [9, 1],
  medit: [8, 1], greek: [8, 2], south: [8, 1], riad: [8, 4], adobe: [1, 8], gulf: [4, 8],
  new: [3, 7], villa: [3, 8, 0], patio: [7, 3, 8],
  manor: [4, 1], victorian: [4, 5], french: [4, 2], tudor: [9, 4], castle: [9, 4],
};
const BED_ACCENTS = ['#5a7fb5', '#b5705a', '#6f9a7a', '#a87fb5', '#d9a441', '#5a9aa8', '#c96a7a'];
const THEMED_WOOD = new Set(['sofa2', 'sofa3', 'sofa_corner', 'armchair', 'bed_double', 'bed_single', 'bunk_bed', 'chair', 'dining_table', 'round_table', 'coffee_table', 'wardrobe', 'wardrobe_wide', 'nightstand', 'desk', 'bookshelf', 'side_table',
  'dresser', 'tv_stand', 'tv_console', 'console_table', 'bookcase_low', 'display_cabinet', 'vanity', 'bench_seat', 'shoe_rack', 'wall_shelf', 'pouf', 'rocking_chair', 'toy_box', 'crib', 'high_chair']);
const THEMED_SOFT = new Set(['sofa2', 'sofa3', 'sofa_corner', 'armchair', 'pouf', 'bean_bag', 'floor_cushion', 'rocking_chair', 'bed_double', 'bed_single', 'bunk_bed', 'office_chair', 'bench_seat']);
const THEMED_KITCHEN = new Set(['counter', 'counter_sink', 'counter_drawers', 'wall_cabinet', 'wall_cabinet_glass', 'kitchen_island', 'dishwasher']);
function mixHex(a, b, t) { const x = hex2rgb(a), y = hex2rgb(b); return rgb2hex(Math.round(lerp(x[0], y[0], t)), Math.round(lerp(x[1], y[1], t)), Math.round(lerp(x[2], y[2], t))); }

// an item's colours within the house scheme TH: wood, upholstery, rugs, kitchen fronts; accent — the fabric colour of the room
function themeSlots(it, TH, accent) {
  const id = it.id, wood = THEMED_WOOD.has(id), soft = THEMED_SOFT.has(id), rug = id.slice(0, 3) === 'rug', kit = THEMED_KITCHEN.has(id);
  if (!wood && !soft && !rug && !kit && id !== 'chair') return null;
  const sl = defSlots(it); let nw = 0, nf = 0;
  it.meta.slots.forEach((s, i) => {
    const mt = s[2];
    if (mt === MAT.wood && wood) sl[i][0] = nw++ ? TH.wood2 : TH.wood;
    else if ((mt === MAT.fabric || mt === MAT.leather) && (soft || rug || id === 'chair')) {
      if (rug) { if (!nf) sl[i][0] = mixHex(accent, TH.rug, .5); }
      else if (id === 'chair') sl[i][0] = TH.b;
      else if (id.slice(0, 3) === 'bed' || id === 'bunk_bed') { if (!nf) sl[i][0] = accent; }
      else sl[i][0] = nf === 0 ? accent : nf === 1 ? mixHex(accent, '#ffffff', .35) : TH.b;
      nf++;
    } else if (kit && mt === MAT.plain && i === 0) sl[i][0] = TH.k;
  });
  return sl;
}

// ---------- every thing of the catalog has a haunt: the places of the world where it is found ----------
// The kits below name what a room cannot do without (a bed, a sofa before the TV). Everything else the catalog holds is found by one
// law: a shelf of the catalog (CAT_TREE) names its haunts here, and every place of a kind (a room of a home, a yard, the floor of a
// shop, the wall by its door) takes a few things more from the shelves that haunt it, by its own seed. So a thing joins the world by
// standing on its shelf, and no generator names it. How a thing is set down follows from its description alone (anchor: wall, ceil;
// small: on a top; lean: on end at a wall), never from its id.
// Haunts: the room types of 45_furnish.js, 'yard' (the lots), 'shop:<kind>' (46_shop.js), 'front' (the wall by a shop door).
// The parts of buildings (doors, windows, stairs) are goods of the furniture shop until the houses choose theirs from the shelves.
// The catalog grows, and a world keeps what it held: a thing added later says so (meta.ep, the row of FOUND_EP it joined with), and a
// place takes from the shelves as they stood at its version. Row e: the lot version and the world version since which the things of
// epoch e are found (row 0: every thing that says nothing). A new thing of a haunted shelf: a new row here, both gates raised.
const FOUND_EP = [[11, 106], [12, 117]];
const HAUNT = {
  sofa: 'living majlis shop:furniture', seat: 'living bed office majlis shop:furniture', ltable: 'living majlis shop:furniture', shelf: 'living office hall shop:furniture shop:books',
  media: 'living play shop:furniture', rug: 'living bed dining majlis shop:furniture', heat: 'living shop:furniture', hall: 'hall corr', beds: 'bed maid shop:furniture',
  bstore: 'bed wardrobe maid shop:furniture', mirror: 'bed hall wardrobe bath', curtain: 'bed living', baby: 'play bed', toys: 'play shop:books', play: 'yard',
  desks: 'office shop:furniture', tech: 'office', books: 'office living shop:books', kcab: 'kitchen', kapp: 'kitchen shop:cafe', dining: 'dining kitchen shop:cafe shop:furniture', dish: 'kitchen dining shop:cafe',
  plumb: 'bath wc', laundry: 'laundry bath storage', bathacc: 'bath wc', lceil: 'living bed dining office', lfloor: 'living bed office shop:furniture', lwall: 'corr hall living', lout: 'yard',
  wallart: 'living corr bed office dining hall', clocks: 'living kitchen office hall', vases: 'living dining hall shop:flowers', statue: 'living office yard', holiday: 'living yard',
  pot: 'living office hall shop:flowers', flowers: 'yard hall shop:flowers', trees: 'yard', music: 'living play', gym: 'gym yard play', games: 'play living office storage shop:books',
  gfurn: 'yard', bbq: 'yard', water: 'yard bath', yard: 'yard storage hall', pavil: 'yard', carts: 'yard front', sfurn: 'front', fence: 'yard', doors: 'shop:furniture', windows: 'shop:furniture', stairs: 'yard shop:furniture', castle: 'yard corr hall', magic: 'yard play',
};
// the shelves another law of the world sets out: [the law, where it is written]
const HAUNT_ELSE = {
  cars: ['the traffic of roads and car parks', '74_town.js'], town: ['the people and the life of streets', '76_life.js'], art: ['the nests of things to pick up', '79_art.js Art'],
  ffruit: 0, fveg: 0, fbake: 0, fdairy: 0, fmeat: 0, ffroz: 0, fdrink: 0, fsweet: 0, fcan: 0, fdry: 0,   // the stock of shops and venues (48_stock.js, FOODS)
  pets: 1, farm: 1, wild: 1, birds: 1, aqua: 1, exotic: 1, myth: 1, legend: 1, deep: 1,   // the animals by their biome (72_fauna.js, 72_aqua.js, 72_legend.js), the dwellers of the caves by their halls (72_cavern.js)
};
const HAUNT_BIG = 40, HAUNT_FRONT = 16;   // a thing wider than this (cells: 8 m, 3.2 m) is no thing of a yard, of a shop front
const Haunt = {
  by: null,
  wide(it) { const z = it.def && it.def.meta.size; return z ? Math.ceil(Math.max(z[0], z[2]) / 4) : 99; },   // the longer side in cells, without drawing the model
  // can the thing stand in a place of this kind at all: under the sky only what stands on the ground, and nothing too wide for the place
  fits(it, h) { const fl = (it.def.meta.anchor || 'floor') === 'floor', w = this.wide(it); return h === 'yard' ? fl && w <= HAUNT_BIG : h === 'front' ? fl && w <= HAUNT_FRONT : w <= 30; },
  // the things of a haunt: every item of the shelves that name it and fits it (animals are set out by their biome)
  // (ep: how many epochs of the catalog the place sees, Haunt.ep: an older place is not offered a thing that came after it; none: all)
  pool(k, ep) {
    if (!this.by) { this.by = {}; for (const it of Lib.items) if (!(it.def && it.def.meta.animal)) for (const h of (HAUNT[it.cat] || '').split(' ')) if (h && this.fits(it, h)) (this.by[h] || (this.by[h] = [])).push(it); }
    const A = this.by[k] || []; if (!ep || ep >= FOUND_EP.length) return A;
    const q = k + ':' + ep; return this.cut[q] || (this.cut[q] = A.filter(it => (it.def.meta.ep | 0) < ep));
  },
  cut: {},
  // how many epochs of the catalog a place sees: a lot by its gl, a place of the world by its gw (0: it takes nothing from the shelves)
  ep(gl, gw) { let n = 0; for (const r of FOUND_EP) if (gl >= r[0] || gw >= r[1]) n++; return n; },
  small(it) { const m = it.model; return m.cw <= 3 && m.cd <= 3 && m.ch <= 4; },   // stands on a table, not on the floor
  top(i) { const m = i.it.model, c = i.it.cat; return (c === 'ltable' || c === 'dining' || c === 'desks' || c === 'kcab' || c === 'bstore' || c === 'shelf') && m.ch >= 2 && m.ch <= 6; },   // a top at hand
};

// The furnishing of a single room, shared by the houses of lots (furnishWorld) and the houses of towns (49_dwell.js).
// w — a world with get / transp (the walls, windows and doors around the room are read from it); add(it, x, y, z, r, vo, h) — puts an
// item if it fits and returns the instance; S — { seed, TH: the colour scheme, acc(c): the fabric colour of the current room }.
// room(rm, open, mat): rm = { t: type, y: floor, X0, Z0, X1, Z1: the free inside, up: how much higher the ceiling is than in a lot house };
// open — an open-plan kitchen; mat — { x, w } of the front door (a doormat in the hall)
function furnKit(w, R, L, add, S) {
  const TH = S.TH, L0 = L; L = id => typeof id === 'string' ? L0(id) : id;   // an item may be given as itself (a variant of another size: Lib.sized)
  // --- room walls: k = 0: z-min, 1: x-min, 2: z-max, 3: x-max ---
  const lo = (rm, k) => k & 1 ? rm.Z0 : rm.X0, hi = (rm, k) => k & 1 ? rm.Z1 : rm.X1;
  // is there an opening (window, door, arch) in wall k behind the segment [a, a + n) at heights y0..y1
  const gap = (rm, k, a, n, y0, y1) => {
    for (let i = 0; i < n; i++) {
      const x = k === 1 ? rm.X0 - 1 : k === 3 ? rm.X1 + 1 : a + i, z = k === 0 ? rm.Z0 - 1 : k === 2 ? rm.Z1 + 1 : a + i;
      for (let y = y0; y <= y1; y++) { const b = w.get(x, y, z); if (!b || w.transp[b]) return true; }
    }
    return false;
  };
  const wallInfo = (rm, k) => { const a = lo(rm, k), n = hi(rm, k) - a + 1; return { k, n, door: gap(rm, k, a, n, rm.y, rm.y + 1), win: gap(rm, k, a, n, rm.y + 6, rm.y + 7) }; };
  // walls by decreasing "suitability": fn(info) → score
  const rank = (rm, fn) => [0, 1, 2, 3].map(k => { const i = wallInfo(rm, k); i.s = fn(i) + R() * .4; return i; }).sort((a, b) => b.s - a.s).map(i => i.k);
  // against wall k with its back to the wall; want — desired coordinate along the wall; pref: 'win' — under a window, 'solid' — at a solid part
  const atWall = (rm, id, k, mode, yo, want, pref) => {
    const it = L(id); if (!it) return null;
    const r = [0, 3, 2, 1][k], d = instDims(it, r), wallIt = it.meta.anchor === 'wall', y = it.meta.anchor === 'ceil' ? rm.y + (rm.ch || 13) - d[1] : rm.y + (yo || 0);
    const horiz = k === 0 || k === 2, n = horiz ? d[0] : d[2], a0 = lo(rm, k), a1 = hi(rm, k) - n + 1;
    if (a1 < a0) return null;
    let cand = []; for (let a = a0; a <= a1; a++) cand.push(a);
    const mid = want != null ? want : (a0 + a1) / 2;
    if (mode === 'corner') cand.sort((a, b) => Math.min(a - a0, a1 - a) - Math.min(b - a0, a1 - b)); else cand.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
    if (mode === 'exact' && cand.length) cand.length = 1;
    if (pref) { const top = y + d[1], ok = a => pref === 'win' ? gap(rm, k, a + (n >> 1), 1, top + 1, top + 2) && !gap(rm, k, a, n, y, top - 1) : !gap(rm, k, a, n, y, y + 9); cand = cand.filter(ok).concat(cand.filter(a => !ok(a))); }
    for (const a of cand) {
      const x = horiz ? a : k === 1 ? rm.X0 : rm.X1 - d[0] + 1, z = horiz ? (k === 0 ? rm.Z0 : rm.Z1 - d[2] + 1) : a;
      if (wallIt) { if (gap(rm, k, a, n, y, y + d[1] - 1)) continue; }                       // pictures and shelves only on a solid wall
      else if (!yo) {
        if (gap(rm, k, a, n, rm.y, rm.y + 1)) continue;                                         // do not block passages
        if (d[1] >= 6 && gap(rm, k, a, n, rm.y + 4, rm.y + d[1] - 1)) continue;                 // tall things not in front of a window
      }
      const i = add(it, x, y, z, r); if (i) { i._k = k; i._a = a; return i; }
    }
    return null;
  };
  const wallAny = (rm, id, mode, yo, ks, pref) => { for (const k of ks || R.shuffle([0, 1, 2, 3])) { const i = atWall(rm, id, k, mode, yo, null, pref); if (i) return i; } return null; };
  const mid = (rm, id, r, cx, cz, y) => { const it = L(id); if (!it) return null; const d = instDims(it, r); return add(it, Math.round((cx == null ? (rm.X0 + rm.X1 + 1) / 2 : cx) - d[0] / 2), y == null ? rm.y : y, Math.round((cz == null ? (rm.Z0 + rm.Z1 + 1) / 2 : cz) - d[2] / 2), r); };
  const lamp = (rm, id, cx, cz) => { const it = L(id); if (it) return mid(rm, id, 0, cx, cz, rm.y + (rm.ch || 13) + (rm.up || 0) - it.model.ch); };   // rm.ch — the clear height of the room ; rm.up — a double-height room: its ceiling is a storey higher
  // put on top of item sup (table, nightstand), sitting at the real height of its surface
  const onTop = (sup, id, fx, r) => {
    const it = L(id); if (!it || !sup) return null;
    const ds = instDims(sup.it, sup.r), rr = r == null ? sup.r : r, d = instDims(it, rr);
    const x = sup.x + Math.round((ds[0] - d[0]) * (fx == null ? .5 : fx)), z = sup.z + Math.round((ds[2] - d[2]) * .5), y = sup.y + ds[1];
    let vo = topVoxel(sup, x + (d[0] >> 1), z + (d[2] >> 1)) - y * 4; if (!(vo < 0 && vo > -4)) vo = 0;
    return add(it, x, y, z, rr, vo);
  };
  const FR = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // direction of the item's "face" for rotation r
  const along = (i, k) => (k === 0 || k === 2 ? i.x : i.z);
  const wid = (i, k) => { const d = instDims(i.it, i.r); return k === 0 || k === 2 ? d[0] : d[2]; };
  const cen = i => { const d = instDims(i.it, i.r, i.h); return [i.x + d[0] / 2, i.z + d[2] / 2]; };
  // an item in front of another item's "face" (a chair at a table, a coffee table at a sofa); face — where the new one looks: 'to' — at the support
  const inFront = (sup, id, gapN, face) => {
    const it = L(id); if (!it || !sup) return null;
    const ds = instDims(sup.it, sup.r), fr = FR[sup.r], r = face === 'to' ? (sup.r + 2) & 3 : sup.r, d = instDims(it, r);
    const cx = sup.x + ds[0] / 2 + fr[0] * (ds[0] / 2 + gapN + d[0] / 2), cz = sup.z + ds[2] / 2 + fr[1] * (ds[2] / 2 + gapN + d[2] / 2);
    return add(it, Math.round(cx - d[0] / 2), sup.y, Math.round(cz - d[2] / 2), r);
  };
  // an item at 45°, "facing" the point (tx, tz): armchairs at a coffee table, in a corner of the room
  const diag = (rm, id, cx, cz, tx, tz) => {
    const it = L(id); if (!it) return null; let best = 0, bd = -2;
    for (let r = 0; r < 4; r++) { const a = (r * 2 + 1) * Math.PI / 4, dx = tx - cx, dz = tz - cz, l = Math.hypot(dx, dz) || 1, dot = (-Math.sin(a) * dx + Math.cos(a) * dz) / l; if (dot > bd) { bd = dot; best = r; } }
    const d = instDims(it, best, 1), x = Math.round(cx - d[0] / 2), z = Math.round(cz - d[2] / 2);
    if (x < rm.X0 || z < rm.Z0 || x + d[0] - 1 > rm.X1 || z + d[2] - 1 > rm.Z1) return null;
    return add(it, x, rm.y, z, best, 0, 1);
  };
  // an armchair in a free corner, turned towards the middle of the room
  const corner = (rm, id) => {
    const it = L(id); if (!it) return null; const n = Math.ceil((it.model.cw + it.model.cd) * R45), mx = (rm.X0 + rm.X1 + 1) / 2, mz = (rm.Z0 + rm.Z1 + 1) / 2;
    for (const c of R.shuffle([[rm.X0, rm.Z0], [rm.X1 + 1 - n, rm.Z0], [rm.X0, rm.Z1 + 1 - n], [rm.X1 + 1 - n, rm.Z1 + 1 - n]])) { const i = diag(rm, id, c[0] + n / 2, c[1] + n / 2, mx, mz); if (i) return i; }
    return null;
  };
  // a table with chairs: along the long side of the room, chairs on the sides and (if they fit) at the ends
  const table4 = (rm, id, cx, cz, ends) => {
    const wide = rm.X1 - rm.X0 >= rm.Z1 - rm.Z0, tb = mid(rm, id, wide ? 0 : 1, cx, cz) || mid(rm, id, wide ? 0 : 1), ch = L('chair'); if (!tb || !ch) return tb;
    const d = instDims(tb.it, tb.r), cw = ch.model.cw, cd = ch.model.cd;
    if (id === 'round_table') { const o = (d[0] - cw) >> 1; add(ch, tb.x + o, rm.y, tb.z - cd, 0); add(ch, tb.x + o, rm.y, tb.z + d[2], 2); add(ch, tb.x - cd, rm.y, tb.z + o, 3); add(ch, tb.x + d[0], rm.y, tb.z + o, 1); }
    else if (d[0] >= d[2]) {
      for (const dx of [1, d[0] - 1 - cw]) { add(ch, tb.x + dx, rm.y, tb.z - cd, 0); add(ch, tb.x + dx, rm.y, tb.z + d[2], 2); }
      if (ends) { const o = (d[2] - cw) >> 1; add(ch, tb.x - cd, rm.y, tb.z + o, 3); add(ch, tb.x + d[0], rm.y, tb.z + o, 1); }
    } else {
      for (const dz of [1, d[2] - 1 - cw]) { add(ch, tb.x - cd, rm.y, tb.z + dz, 3); add(ch, tb.x + d[0], rm.y, tb.z + dz, 1); }
      if (ends) { const o = (d[0] - cw) >> 1; add(ch, tb.x + o, rm.y, tb.z - cd, 0); add(ch, tb.x + o, rm.y, tb.z + d[2], 2); }
    }
    onTop(tb, R.pick(['fruit_bowl', 'vase_flowers', 'candle']));
    return tb;
  };
  // the desk goes to a window (light falls on the desk)
  const deskSet = rm => { const dk = wallAny(rm, 'desk', 'center', 0, null, 'win'); if (dk) { inFront(dk, 'office_chair', 0, 'to'); onTop(dk, 'computer', .3); onTop(dk, 'desk_lamp', .9); } return dk; };
  const noDoor = i => (i.door ? -5 : 0) + i.n * .04, blind = i => (i.door ? -5 : 0) + (i.win ? -2.5 : 0) + i.n * .04, sunny = i => i.win ? 2 : 0;

  let bedN = 0;
  const room0 = (rm, open, mat) => {
    const t = rm.t, sx = rm.X1 - rm.X0 + 1, sz = rm.Z1 - rm.Z0 + 1, big = sx * sz > 500, mx = (rm.X0 + rm.X1 + 1) / 2, mz = (rm.Z0 + rm.Z1 + 1) / 2;
    S.acc(TH.a);
    if (t === 'living') {
      // the TV on a solid wall, the sofa opposite (in a big room closer to the TV, not at the far wall)
      const ks = rank(rm, blind); let tv = null, s = null;
      for (const k of ks) { if ((tv = atWall(rm, 'tv_stand', k, 'center'))) break; }
      const sofa = R.chance(.35) ? 'sofa_corner' : 'sofa3';
      if (tv) {
        const k = tv._k, dep = k & 1 ? sx : sz, c = cen(tv);
        if (dep > 25) s = inFront(tv, sofa, 12, 'to') || inFront(tv, 'sofa3', 12, 'to');
        if (!s) { const it = L(sofa); if (it) s = atWall(rm, sofa, (k + 2) & 3, 'center', 0, (k & 1 ? c[1] : c[0]) - it.model.cw / 2); }
        if (!s) s = atWall(rm, 'sofa2', (k + 2) & 3, 'center', 0, (k & 1 ? c[1] : c[0]) - 4);
      }
      if (!s) s = wallAny(rm, sofa, 'center', 0, ks.slice().reverse()) || wallAny(rm, 'sofa2', 'center');
      if (s) {
        const d = instDims(s.it, s.r), fr = FR[s.r], c = cen(s), dep = s.r & 1 ? d[0] : d[2], len = s.r & 1 ? d[2] : d[0], tx = c[0] + fr[0] * (dep / 2 + 5), tz = c[1] + fr[1] * (dep / 2 + 5), px = -fr[1], pz = fr[0];
        mid(rm, R.chance(.5) ? 'rug' : 'rug_round', s.r & 1, tx, tz);
        const ct = mid(rm, 'coffee_table', s.r & 1, tx, tz); onTop(ct, R.pick(['books_stack', 'vase_flowers', 'candle']));
        // armchairs at 45° on both sides of the coffee table, facing it
        const off = len / 2 + 1;
        diag(rm, 'armchair', tx + px * off + fr[0] * 2, tz + pz * off + fr[1] * 2, tx, tz); if (big) diag(rm, R.chance(.5) ? 'armchair' : 'rocking_chair', tx - px * off + fr[0] * 2, tz - pz * off + fr[1] * 2, tx, tz);
        // a side table with a lamp at the armrest
        const st = L('side_table'); if (st) { const sd = add(st, Math.round(c[0] - px * (len / 2 + 1.5) - 1.5), rm.y, Math.round(c[1] - pz * (len / 2 + 1.5) - 1.5), s.r); onTop(sd, 'table_lamp'); }
        if (s._k != null) atWall(rm, R.chance(.5) ? 'painting' : 'picture_set', s._k, 'center', 7, along(s, s._k) + wid(s, s._k) / 2 - 3);
      }
      if (R.chance(.6)) wallAny(rm, 'fireplace', 'center', 0, rank(rm, blind));
      wallAny(rm, 'bookshelf', 'corner'); if (big) wallAny(rm, 'bookshelf', 'corner');
      wallAny(rm, R.chance(.5) ? 'floor_lamp' : 'arc_lamp', 'corner'); wallAny(rm, 'plant', 'corner', 0, rank(rm, sunny));
      if (big && R.chance(.6)) { const p = wallAny(rm, 'piano', 'center'); inFront(p, 'piano_stool', 0); }
      if (big && R.chance(.5)) wallAny(rm, 'aquarium', 'center');
      wallAny(rm, R.chance(.5) ? 'grandfather_clock' : 'display_cabinet', 'corner');
      wallAny(rm, 'wall_clock', 'center', 7); wallAny(rm, 'cat', 'corner');
      lamp(rm, R.chance(.5) ? 'ceiling_fan' : 'chandelier');
    } else if (t === 'bed') {
      // rm.bed: the bed the room was planned for (49_dwell.js: 1 = a single bed)
      const kind = rm.bed != null ? rm.bed : bedN === 0 ? 0 : R.int(1, 2); S.acc(BED_ACCENTS[(S.seed + bedN) % BED_ACCENTS.length]); bedN++;
      // bed head against a solid wall without a door, if possible not under a window
      const ks = rank(rm, blind), bid = kind === 0 ? 'bed_double' : kind === 1 ? 'bed_single' : 'bunk_bed';
      const b = wallAny(rm, bid, 'center', 0, ks, 'solid') || wallAny(rm, 'bed_single', 'center', 0, ks);
      if (b) {
        const k = b._k, a = along(b, k), ns = L('nightstand'), c = cen(b), fr = FR[b.r];
        if (ns) { const n1 = atWall(rm, 'nightstand', k, 'exact', 0, a - ns.model.cw); onTop(n1, 'table_lamp'); if (kind === 0) { const n2 = atWall(rm, 'nightstand', k, 'exact', 0, a + wid(b, k)); onTop(n2, R.pick(['alarm_clock', 'books_stack', 'table_lamp'])); } }
        if (kind !== 2) atWall(rm, 'painting', k, 'center', 8, a + wid(b, k) / 2 - 2.5);
        if (kind === 0) { mid(rm, 'rug', b.r & 1, c[0] + fr[0] * 5, c[1] + fr[1] * 5); inFront(b, R.chance(.5) ? 'bench_seat' : 'pouf', 1); }
      }
      if (kind === 0) {
        wallAny(rm, big ? 'wardrobe_wide' : 'wardrobe', 'corner');
        const v = wallAny(rm, 'vanity', 'center', 0, null, 'win'); if (v) inFront(v, 'pouf', 0);
        wallAny(rm, 'dresser', 'center'); wallAny(rm, 'mirror_floor', 'corner'); if (big) corner(rm, 'armchair');
      } else { wallAny(rm, 'wardrobe', 'corner'); deskSet(rm); wallAny(rm, 'toy_box', 'corner'); wallAny(rm, R.pick(['bean_bag', 'teddy_bear', 'rocking_horse', 'guitar_stand']), 'corner'); wallAny(rm, 'wall_shelf', 'center', 8); mid(rm, 'rug_round', 0); }
      wallAny(rm, 'plant', 'corner', 0, rank(rm, sunny)); lamp(rm, 'ceiling_lamp');
    } else if (t === 'kitchen') {
      // the kitchen run along the longest wall without doors; the sink under a window, the fridge at the end
      const kk = rank(rm, noDoor)[0], rr = [0, 3, 2, 1][kk], row = [], sink = atWall(rm, 'counter_sink', kk, 'center', 0, null, 'win');
      if (sink) {
        row.push(sink); let a0 = sink._a, a1 = sink._a + wid(sink, kk);
        const grow = (ids, dir) => { for (const id of ids) { const it = L(id); if (!it) continue; const dd = instDims(it, rr), n = kk & 1 ? dd[2] : dd[0], c = atWall(rm, id, kk, 'exact', 0, dir > 0 ? a1 : a0 - n); if (!c) return false; row.push(c); if (dir > 0) a1 += n; else a0 -= n; } return true; };
        grow(['counter', 'stove', 'counter_drawers'], 1); grow(['counter_drawers', 'dishwasher', 'counter'], -1);
        if (!grow(['fridge'], 1) && !grow(['fridge'], -1)) wallAny(rm, 'fridge', 'corner');
        for (const c of row) {
          if (c.id === 'stove') atWall(rm, 'range_hood', kk, 'exact', 9, c._a); else if (c.id !== 'fridge') atWall(rm, R.chance(.3) ? 'wall_cabinet_glass' : 'wall_cabinet', kk, 'exact', 9, c._a);
          if (c.id === 'counter') onTop(c, R.pick(['microwave', 'kettle', 'toaster', 'coffee_machine']));
        }
      } else wallAny(rm, 'fridge', 'corner');
      // an island with bar stools (in a spacious kitchen) or a dining table in the free part of the room
      const fr = FR[rr], fx = mx + fr[0] * 3, fz = mz + fr[1] * 3; let tb = null, il = null;
      if (sink && Math.min(sx, sz) >= 20 && (open || R.chance(.6))) il = inFront(sink, 'kitchen_island', 5);
      if (il) { const bs = L('bar_stool'), d = instDims(il.it, il.r), c = cen(il), len = il.r & 1 ? d[2] : d[0], dep = il.r & 1 ? d[0] : d[2]; if (bs) for (let i = -1; i <= 1; i++) add(bs, Math.round(c[0] + fr[0] * (dep / 2 + 1) - fr[1] * i * (len / 3) - 1), rm.y, Math.round(c[1] + fr[1] * (dep / 2 + 1) + fr[0] * i * (len / 3) - 1), (rr + 2) & 3); onTop(il, 'fruit_bowl'); }
      else tb = table4(rm, R.chance(.4) ? 'round_table' : 'dining_table', fx, fz);
      if (tb) { const d = instDims(tb.it, tb.r); lamp(rm, 'pendant_lamp', tb.x + d[0] / 2, tb.z + d[2] / 2); } else if (il) { const c = cen(il); lamp(rm, 'pendant_lamp', c[0], c[1]); } else lamp(rm, 'ceiling_lamp');
      wallAny(rm, 'trash_bin', 'corner');
    } else if (t === 'dining') {
      mid(rm, 'rug', sx >= sz ? 0 : 1);
      const tb = table4(rm, R.chance(.35) ? 'round_table' : 'dining_table', null, null, true);
      wallAny(rm, 'display_cabinet', 'center'); wallAny(rm, 'bookcase_low', 'center'); wallAny(rm, 'plant', 'corner', 0, rank(rm, sunny)); wallAny(rm, 'painting', 'center', 7);
      if (tb) { const d = instDims(tb.it, tb.r); lamp(rm, R.chance(.5) ? 'pendant_lamp' : 'chandelier', tb.x + d[0] / 2, tb.z + d[2] / 2); } else lamp(rm, 'ceiling_lamp');
    } else if (t === 'bath') {
      const ks = rank(rm, noDoor);
      wallAny(rm, R.chance(.6) ? 'bathtub' : 'shower_cabin', 'corner', 0, ks); wallAny(rm, 'toilet', 'center', 0, ks);
      const sk = wallAny(rm, 'sink_vanity', 'center', 0, ks, 'solid'); if (sk) atWall(rm, 'mirror_cabinet', sk._k, 'exact', 7, sk._a);
      wallAny(rm, 'washing_machine', 'corner'); wallAny(rm, 'laundry_basket', 'corner'); wallAny(rm, 'towel_rail', 'center', 6); mid(rm, 'bath_mat', 0); lamp(rm, 'ceiling_lamp');
    } else if (t === 'wc') {
      const tl = wallAny(rm, 'toilet', 'center', 0, rank(rm, noDoor)); if (tl) atWall(rm, 'tp_holder', (tl._k + 1) & 3, 'center', 3);
      const sk = wallAny(rm, 'sink_vanity', 'corner', 0, null, 'solid'); if (sk) atWall(rm, 'mirror_round', sk._k, 'exact', 7, sk._a); lamp(rm, 'ceiling_lamp');
    } else if (t === 'hall') {
      const dm = L('doormat'); if (dm && mat) add(dm, mat.x + ((mat.w - dm.model.cw) >> 1), rm.y, rm.Z0, 0);
      const cs = wallAny(rm, 'console_table', 'center'); if (cs) { atWall(rm, 'mirror_round', cs._k, 'center', 7, cs._a + 1); onTop(cs, 'vase_flowers', .2); }
      wallAny(rm, 'coat_rack', 'corner'); wallAny(rm, 'shoe_rack', 'center'); wallAny(rm, 'coat_hooks', 'center', 7); wallAny(rm, 'bench_seat', 'center'); wallAny(rm, 'plant', 'corner'); wallAny(rm, 'wall_clock', 'center', 8); lamp(rm, 'ceiling_lamp');
    } else if (t === 'office') {
      deskSet(rm); wallAny(rm, 'bookshelf', 'corner'); wallAny(rm, 'bookshelf', 'corner'); wallAny(rm, 'bookcase_low', 'center'); corner(rm, 'armchair') || wallAny(rm, 'armchair', 'corner');
      wallAny(rm, 'globe', 'corner'); wallAny(rm, 'plant', 'corner', 0, rank(rm, sunny)); wallAny(rm, 'painting', 'center', 7); mid(rm, 'rug_round', 0); lamp(rm, 'ceiling_lamp');
    } else if (t === 'play') {
      const tv = wallAny(rm, 'tv_stand', 'center', 0, rank(rm, blind)); mid(rm, 'rug_round', 0);
      if (tv) { const c = cen(tv), fr = FR[tv.r]; diag(rm, 'bean_bag', c[0] + fr[0] * 11 - fr[1] * 4, c[1] + fr[1] * 11 + fr[0] * 4, c[0], c[1]); diag(rm, 'bean_bag', c[0] + fr[0] * 11 + fr[1] * 4, c[1] + fr[1] * 11 - fr[0] * 4, c[0], c[1]); } else { wallAny(rm, 'bean_bag', 'corner'); wallAny(rm, 'bean_bag', 'corner'); }
      wallAny(rm, 'toy_box', 'corner'); wallAny(rm, 'rocking_horse', 'corner'); wallAny(rm, 'teddy_bear', 'corner'); wallAny(rm, 'arcade_machine', 'corner'); wallAny(rm, 'toy_train', 'center'); wallAny(rm, 'chess_table', 'center'); wallAny(rm, 'neon_sign', 'center', 8); lamp(rm, 'disco_ball');
    } else if (t === 'gym') { wallAny(rm, 'treadmill', 'center', 0, rank(rm, sunny)); wallAny(rm, 'exercise_bike', 'center'); wallAny(rm, 'dumbbell_rack', 'center'); wallAny(rm, 'punching_bag', 'corner'); mid(rm, 'yoga_mat', 0); wallAny(rm, 'mirror_floor', 'center'); wallAny(rm, 'bench_seat', 'center'); wallAny(rm, 'table_fan', 'corner'); wallAny(rm, 'air_conditioner', 'center', 9); lamp(rm, 'spot_track'); }
    else if (t === 'wardrobe') { wallAny(rm, 'wardrobe_wide', 'center'); wallAny(rm, 'wardrobe', 'corner'); wallAny(rm, 'wardrobe', 'corner'); wallAny(rm, 'mirror_floor', 'corner'); mid(rm, 'pouf', 0); lamp(rm, 'ceiling_lamp'); }
    else if (t === 'majlis') {
      // a majlis: low seats along every wall, each as long as the wall leaves between the doors and the corners; a carpet in the middle,
      // a low table with the coffee pot, a lantern and an oud in the corners
      const ms = L('majlis_sofa');
      if (ms) for (const k of rank(rm, noDoor)) {
        const n = hi(rm, k) - lo(rm, k) + 1;
        for (let len = Math.min(24, Math.floor(n / 3) * 3); len >= 6; len -= 3) if (atWall(rm, Lib.sized(ms, [len * 4, 12, 16]), k, 'center')) break;
      }
      mid(rm, R.chance(.5) ? 'rug_berber' : 'rug', sx >= sz ? 0 : 1);
      const ct = mid(rm, 'coffee_table', sx >= sz ? 0 : 1); onTop(ct, 'dallah', .3); onTop(ct, 'vase_flowers', .75);
      wallAny(rm, 'fanous', 'corner'); wallAny(rm, 'oud', 'corner'); wallAny(rm, 'plant', 'corner', 0, rank(rm, sunny)); wallAny(rm, 'painting', 'center', 8);
      lamp(rm, 'chandelier');
    } else if (t === 'maid') {
      const b = wallAny(rm, 'bed_single', 'center', 0, rank(rm, blind), 'solid');
      if (b) { const ns = L('nightstand'); if (ns) onTop(atWall(rm, 'nightstand', b._k, 'exact', 0, along(b, b._k) + wid(b, b._k)), 'table_lamp'); }
      wallAny(rm, 'wardrobe', 'corner'); wallAny(rm, 'mirror_floor', 'corner'); wallAny(rm, 'wall_shelf', 'center', 8); mid(rm, 'rug_round', 0); lamp(rm, 'ceiling_lamp');
    }
    else if (t === 'laundry') { wallAny(rm, 'washing_machine', 'corner'); wallAny(rm, 'washing_machine', 'corner'); wallAny(rm, 'laundry_basket', 'corner'); wallAny(rm, 'bookcase_low', 'center'); lamp(rm, 'ceiling_lamp'); }
    else if (t === 'shed') {   // a shed of a garden (37_estate.js): its garden tools, and the find it holds by its seed, if it holds one
      const f = EST_FINDS.find(q => q[0] === Estate.find(S.seed)); wallAny(rm, 'tool_rack', 'center'); wallAny(rm, 'watering_can', 'corner');
      for (const id of f ? f[2] : []) wallAny(rm, id, 'center') || wallAny(rm, id, 'corner') || mid(rm, id, 0);
    }
    else if (t === 'banya') { wallAny(rm, 'bench', 'center'); wallAny(rm, 'bench', 'center'); wallAny(rm, 'towel_rail', 'center'); wallAny(rm, 'laundry_basket', 'corner'); wallAny(rm, 'rain_barrel', 'corner'); }
    else if (t === 'storage') { wallAny(rm, 'bookcase_low', 'center'); wallAny(rm, 'bookcase_low', 'center'); wallAny(rm, 'gift_boxes', 'corner'); lamp(rm, 'ceiling_lamp'); }
    else if (t === 'corr') {
      // hallway: runners down the middle, sconces and pictures on the solid parts of the walls
      lamp(rm, 'ceiling_lamp'); if (sx > 36) { lamp(rm, 'ceiling_lamp', rm.X0 + 8); lamp(rm, 'ceiling_lamp', rm.X1 - 8); }
      for (let x = rm.X0 + 3; x + 12 <= rm.X1 - 2; x += 16) mid(rm, 'rug_runner', 1, x + 6, mz);
      for (let x = rm.X0 + 6, i = 0; x < rm.X1 - 6; x += 11, i++) atWall(rm, i % 2 ? 'wall_sconce' : R.pick(['painting', 'picture_set', 'wall_sconce']), i % 2 ? 0 : 2, 'exact', 7, x);
      wallAny(rm, 'plant', 'corner', 0, [1, 3]);
    }
    else if (t === 'stairs') lamp(rm, 'ceiling_lamp', null, rm.Z0 + 3);
  };
  // what a room holds beyond its kit: a few things of the shelves that haunt a room of its type (Haunt), each set down as its
  // description says: on the wall, under the ceiling, on a top of what stands in the room, at a wall or on the free floor
  const spare = (rm, got, n) => {
    const P = Haunt.pool(rm.t, S.spare); if (!P.length) return;
    const sx = rm.X1 - rm.X0 + 1, sz = rm.Z1 - rm.Z0 + 1; if (n == null) n = 1 + (sx * sz > 300 ? 1 : 0) + (sx * sz > 700 ? 1 : 0);
    const tops = got.filter(Haunt.top);
    for (let q = 0, t = 0; q < n && t < n * 5; t++) {
      const it = R.pick(P), m = it.model, an = it.meta.anchor; let i = null;
      if (Math.max(m.cw, m.cd) > Math.min(sx, sz) * .6 || m.ch > (rm.ch || 13) + (rm.up || 0)) continue;
      if (an === 'wall') i = wallAny(rm, it, 'center', 5 + R.int(0, 2));
      else if (an === 'ceil') i = lamp(rm, it, rm.X0 + 2 + R() * (sx - 4), rm.Z0 + 2 + R() * (sz - 4));
      else if (Haunt.small(it) && tops.length) i = onTop(R.pick(tops), it, R());
      else i = wallAny(rm, it, R.chance(.5) ? 'corner' : 'center', 0) || (m.ch <= 1 ? mid(rm, it, R.int(0, 1), rm.X0 + sx * (.3 + R() * .4), rm.Z0 + sz * (.3 + R() * .4)) : null);
      if (i) q++;
    }
  };
  const add0 = add; let got = null; add = (...a) => { const i = add0(...a); if (i && got) got.push(i); return i; };
  const room = (rm, open, mat) => { got = S.spare ? [] : null; room0(rm, open, mat); if (got) spare(rm, got); got = null; };
  return { room, spare, lo, hi, gap, rank, atWall, wallAny, mid, lamp, onTop, inFront, diag, corner, table4, deskSet, cen, FR, blind, sunny, noDoor };
}

// One rule for whatever is set down in a yard (the garden things of furnishWorld, the kennel of the dog: Fauna.starter, 72_fauna.js).
// yardWay: the footprint (x, z, cw × cd cells, pad cells round it) lies on a way the lot keeps: the path from the gate to the door, the
// driveway, the ground before a door, the back gate (meta.ways, 40_house.js). Nothing stands there, set by the plan or scattered.
// yardFree: a thing with no place of its own in the plan stands on the lawn: its footprint and a cell round it lie on the bare ground
// of the lot with nothing on it, off every way. w: the lot, or the land the lot is stitched into (its blocks by the land's numbers)
function yardWay(m, x, z, cw, cd, pad) { for (const a of m.ways || []) if (x - pad <= a[2] && x + cw - 1 + pad >= a[0] && z - pad <= a[3] && z + cd - 1 + pad >= a[1]) return true; return false; }
function yardFree(w, m, y, x, z, cw, cd) {
  if (yardWay(m, x, z, cw, cd, 1)) return false;
  const lot = w.lot || w, gid = lot.groundId && (w.lotMap ? w.lotMap[lot.groundId] : lot.groundId);
  for (let zz = z - 1; zz <= z + cd; zz++) for (let xx = x - 1; xx <= x + cw; xx++) {
    if (xx < 0 || zz < 0 || xx >= lot.sx || zz >= lot.sz || w.get(xx, y, zz) || (w.occAt ? w.occAt(xx, y, zz) : w.occ[(y * w.sz + zz) * w.sx + xx])) return false;
    const b = w.get(xx, y - 1, zz); if (!b || (gid ? b !== gid : w.pm[b] !== MAT.grass)) return false;
  }
  return true;
}
function furnishWorld(w, P) {
  const m = w.meta; if (m.furn || !m.plan) return; m.furn = true; w.initOcc();
  const plan = m.plan, { W, D } = plan, ox = m.ox, oz = m.oz, R = RNG(plan.seed + 99);
  const L = id => Lib.get(id);
  const semGl = (P && (P.gl | 0) >= 13);
  const th = (semGl && TRAD_THEMES[plan.type]) || (HTYPES[plan.type] || {}).th;
  const baseN = semGl ? THEMES.length : 6;
  const TH = THEMES[th ? th[plan.seed % th.length] : plan.seed % baseN];   // interior themes follow the house tradition
  let accent = TH.a;   // fabric colour of the current room
  const themed = it => themeSlots(it, TH, accent);
  const put = (it, x, y, z, r, vo, h) => {
    const ins = (x > ox && x < ox + W && z > oz && z < oz + D) || (plan.wings || []).some(g => x > ox + g.x0 && x < ox + g.x1 && z > oz + g.z0 && z < oz + g.z1), i = makeInst(it, x, y, z, r, ins ? themed(it) : null, vo, h);
    i.inside = it.id.slice(0, 4) !== 'door' && ins; w.addInst(i); return i;
  };
  const add = (it, x, y, z, r, vo, h) => it && w.canPlace(it, x, y, z, r, 0, h) ? put(it, x, y, z, r, vo, h) : null;
  for (const d of m.doors || []) add(L(d[0]), d[1], d[2], d[3], d[4]);
  if (!P.furnish) return;
  // keep the areas in front of doors free: temporarily mark them in the occupancy grid
  const keep = [], fh = fhOf(plan);   // fh — the storey of the plan (40_house.js HM)
  const xds = (plan.xd || []).concat((m.balc || 0).xd || []);   // the doors to the outside that are not the front door: of a villa, of the balconies (Detail.balcony)
  const zone = (x0, y, z0, x1, z1) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) for (let yy = y; yy < y + 2; yy++) if (w.inb(x, yy, z)) { const q = (yy * w.sz + z) * w.sx + x; if (!w.occ[q]) { w.occ[q] = 65535; keep.push(q); } } };
  // houses true to scale (40_house.js HM) have rooms just as big as their furniture needs, so a room one walks through to another
  // keeps a way 3 cells wide (0.6 m) from each of its doors to the first one: straight in from a door, across, straight to the other
  const walkway = (r, f, y) => {
    const fl = plan.floors[f], ds = [], X0 = r.x0 + 1, X1 = r.x1 - 1, Z0 = r.z0 + 1, Z1 = r.z1 - 1;
    const at = (ax, x, z, w) => { if (ax === 'x' ? (z === r.z0 || z === r.z1) && x + w > X0 && x <= X1 : (x === r.x0 || x === r.x1) && z + w > Z0 && z <= Z1) ds.push({ ax, c: (ax === 'x' ? x : z) + (w >> 1), e: ax === 'x' ? (z === r.z0 ? Z0 : Z1) : (x === r.x0 ? X0 : X1) }); };
    for (const d of fl.doors) at(d.ax, d.x, d.z, d.w);
    for (const d of xds) if (d.f === f) at(d.ax, d.x, d.z, d.w || 5);
    if (!f) at('x', plan.door.x, 0, plan.door.w);
    if (!f && plan.gdoor) at('x', plan.gdoor.x, D, plan.gdoor.w);
    const lane = (a0, b0, a1, b1) => zone(ox + Math.max(X0, Math.min(a0, a1) - 1), y, oz + Math.max(Z0, Math.min(b0, b1) - 1), ox + Math.min(X1, Math.max(a0, a1) + 1), oz + Math.min(Z1, Math.max(b0, b1) + 1));
    const pt = d => d.ax === 'x' ? [d.c, d.e] : [d.e, d.c];
    for (let i = 1; i < ds.length; i++) {
      const A = ds[0], B = ds[i], [ax, az] = pt(A), [bx, bz] = pt(B);
      if (A.ax === B.ax) { if (A.ax === 'x') { const m = (az + bz) >> 1; lane(ax, az, ax, m); lane(ax, m, bx, m); lane(bx, m, bx, bz); } else { const m = (ax + bx) >> 1; lane(ax, az, m, az); lane(m, az, m, bz); lane(m, bz, bx, bz); } }
      else if (A.ax === 'x') { lane(ax, az, ax, bz); lane(ax, bz, bx, bz); }
      else { lane(ax, az, bx, az); lane(bx, az, bx, bz); }
    }
  };
  plan.floors.forEach((fl, f) => {
    const y = GY + f * fh + 1;
    for (const d of fl.doors) d.ax === 'x' ? zone(ox + d.x, y, oz + d.z - 4, ox + d.x + d.w - 1, oz + d.z + 4) : zone(ox + d.x - 4, y, oz + d.z, ox + d.x + 4, oz + d.z + d.w - 1);
    if (plan.stairs) zone(ox + plan.stairs.x0 + 1, y, oz + plan.zc + 1, ox + plan.stairs.x0 + 11, oz + (plan.stairs.zs || D) - 1);
    for (const d of xds) if (d.f === f) d.ax === 'x' ? zone(ox + d.x, y, oz + d.z - 4, ox + d.x + (d.w || 5) - 1, oz + d.z + 4) : zone(ox + d.x - 4, y, oz + d.z, ox + d.x + 4, oz + d.z + (d.w || 5) - 1);
    if ((plan.hm || 0).st) for (const r of fl.rooms) if (r.type !== 'stairs') walkway(r, f, y);
  });
  zone(ox + plan.door.x, GY + 1, oz, ox + plan.door.x + plan.door.w - 1, oz + 6);
  if (plan.gdoor) zone(ox + plan.gdoor.x, GY + 1, oz + D - 6, ox + plan.gdoor.x + plan.gdoor.w - 1, oz + D);

  const found = Math.max(P.found | 0, Haunt.ep(P.gl | 0, 0)), K = furnKit(w, R, L, add, { seed: plan.seed, TH, spare: found, acc: c => { accent = c; } }), { lo, hi, atWall } = K;
  plan.floors.forEach((fl, f) => {
    for (const r of fl.rooms) {
      const tk = plan.vil ? 0 : 1;   // the outer walls of a villa are one block thick
      const rm = { t: r.type, ch: fh - 2, up: f === 0 && r.type === 'living' && plan.vil && plan.vil.b && plan.vil.b.dh ? fh : 0, y: GY + f * fh + 1, X0: ox + r.x0 + 1 + (r.x0 === 0 ? tk : 0), X1: ox + r.x1 - 1 - (r.x1 === W ? tk : 0), Z0: oz + r.z0 + 1 + (r.z0 === 0 ? tk : 0), Z1: oz + r.z1 - 1 - (r.z1 === D ? tk : 0) };
      const n0 = w.insts.length; K.room(rm, r.open, f === 0 ? { x: ox + plan.door.x, w: plan.door.w } : null);
      // a light switch by the door of every room that has lamps: on the room's side of the wall, right next to the opening
      if (w.insts.slice(n0).some(i => i && Use.lamp(i))) {
        const ds = fl.doors.slice(); if (!f) ds.push({ ax: 'x', x: plan.door.x, z: 0, w: plan.door.w - 1 });
        let sw = null;
        for (const d of ds) {
          if (sw) break;
          const k = d.ax === 'x' ? (Math.abs(d.z - r.z0) < 2 ? 0 : Math.abs(d.z - r.z1) < 2 ? 2 : -1) : (Math.abs(d.x - r.x0) < 2 ? 1 : Math.abs(d.x - r.x1) < 2 ? 3 : -1); if (k < 0) continue;
          const a = (k & 1 ? oz + d.z : ox + d.x), b = a + d.w - 1; if (b < lo(rm, k) || a > hi(rm, k)) continue;
          for (const want of [b + 2, a - 2, b + 3, a - 3]) if (want >= lo(rm, k) && want <= hi(rm, k) && (sw = atWall(rm, 'light_switch', k, 'exact', 6, want))) break;
        }
        for (let k = 0; k < 4 && !sw; k++) sw = atWall(rm, 'light_switch', k, 'corner', 6);
      }
    }
  });
  for (const q of keep) w.occ[q] = 0;
  // --- garden ---
  const g = (id, x, z, r, y) => { const it = L(id), d = it && instDims(it, r || 0); return it && !yardWay(m, x, z, d[0], d[2], 0) ? add(it, x, y == null ? GY : y, z, r || 0) : null; };
  if (m.pool) {
    const p = m.pool;
    for (let i = 0; i < 2; i++) g('lounger', p.x0 + 3 + i * 6, p.z1 + 5, 0);
    g('parasol', p.x0 + 16, p.z1 + 5, 0); g('pool_ladder', p.x1 - 3, p.z0 - 1, 0); g('pool_float', p.x0 + 12, p.z0 + 8, 0, GY - 1); g('rubber_duck', p.x1 - 8, p.z1 - 6, 0, GY - 1);
  }
  // outbuildings: a few things inside
  for (const o of m.outs || []) {
    const y = GY + 1, mx = (o.x0 + o.x1) >> 1, mz = (o.z0 + o.z1) >> 1;
    if (o.k === 'shed') { g('sofa2', o.x0 + 3, o.z1 - 6, 2, y); g('rug_round', mx - 3, mz - 3, 0, y); g('floor_lamp', o.x1 - 4, o.z1 - 4, 0, y); g('side_table', o.x1 - 6, o.z0 + 3, 0, y); g('plant', o.x0 + 2, o.z0 + 2, 0, y); }
    else if (o.k === 'hut') { g('chair', o.x1 - 5, o.z1 - 5, 2, y); g('side_table', o.x0 + 2, o.z1 - 5, 0, y); g('bench', o.x0 + 9, o.z0 - 2, 0, y); }
    else if (o.k === 'bath') { g('bench', o.x0 + 2, o.z1 - 4, 2, y); g('towel_rail', o.x1 - 6, o.z0 + 2, 0, y); g('laundry_basket', o.x1 - 4, o.z1 - 8, 0, y); }
    else if (o.k === 'gazebo') { const tb = g('garden_table', mx - 3, mz - 2, 0, y); if (tb) { const d = instDims(tb.it, 0), ch = L('garden_chair'); if (ch) { g('garden_chair', tb.x - ch.model.cd, tb.z + 1, 3, y); g('garden_chair', tb.x + d[0], tb.z + 1, 1, y); } } }
    else if (o.k === 'green') { g('wheelbarrow', mx - 2, o.z1 - 7, 0, y); g('herb_pot', mx, o.z0 + 6, 0, y); }
    else if (o.k === 'glass') {   // a guest studio seen from every side: fx, fz place a thing by the share of the free room left along x and z
      const put = (id, fx, fz, r) => { const it = L(id); if (!it) return null; const d = instDims(it, r); return g(id, Math.round(o.x0 + 1 + fx * (o.x1 - o.x0 - 1 - d[0])), Math.round(o.z0 + 1 + fz * (o.z1 - o.z0 - 1 - d[2])), r, y); };
      if (o.x1 - o.x0 > 20) { put('bed_double', 0, 1, 2); put('nightstand', .42, 1, 2); put('sofa2', 1, 1, 2); put('coffee_table', .92, .42, 0); put('rug_round', .5, .3, 0); put('floor_lamp', 1, 0, 0); put('plant', 0, 0, 0); }
      else { put('sofa2', .5, 1, 2); put('rug_round', .5, .45, 0); put('floor_lamp', 1, 1, 0); put('plant', 0, 1, 0); put('armchair', 0, .1, 1); }
    }
  }
  if (m.pond) g('bench', m.pond.x0 - 1, m.pond.z0 - 6, 0);
  // the large balconies (the one law of every house, 36_detail.js Detail.seat)
  if (m.balc) for (const q of m.balc.large) Detail.seat({ x0: ox + q.x0, z0: oz + q.z0, x1: ox + q.x1, z1: oz + q.z1, dw: q.dw, door: q.door.map(d => [ox + d[0], oz + d[1]]) }, (id, x, z, r) => { const it = L(id); return it ? add(it, x, q.y, z, r) : null; }, (id, r) => { const it = L(id); return it ? instDims(it, r) : null; });
  // the large balconies (the one law of every house, 36_detail.js Detail.seat)
  if (m.balc) for (const q of m.balc.large) Detail.seat({ x0: ox + q.x0, z0: oz + q.z0, x1: ox + q.x1, z1: oz + q.z1, dw: q.dw, door: q.door.map(d => [ox + d[0], oz + d[1]]) }, (id, x, z, r) => { const it = L(id); return it ? add(it, x, q.y, z, r) : null; }, (id, r) => { const it = L(id); return it ? instDims(it, r) : null; });
  if (m.terrace) {
    const t = m.terrace, y = GY + 1;
    g('bench', t.x0 + 3, t.z0 + 1, 0, y);
    const tb = g('garden_table', t.x0 + 16, t.z0 + 4, 0, y);
    if (tb) { const d = instDims(tb.it, 0), ch = L('garden_chair'); if (ch) { g('garden_chair', tb.x - ch.model.cd - 0, tb.z + 1, 3, y); g('garden_chair', tb.x + d[0], tb.z + 1, 1, y); } }
    g('bbq_grill', t.x0 + 30, t.z0 + 1, 0, y); g('planter_box', t.x0 + 38, t.z0 + 1, 0, y);
  }
  // around the lot: whatever the catalog has, wherever it is free (random spots on the grass)
  const free = (x, z, cw, cd) => yardFree(w, m, GY, x, z, cw, cd);
  const scatter = (id, back) => {
    const it = typeof id === 'string' ? L(id) : id; if (!it) return;
    const fit = (x, z, r) => add(it, x, GY, z, r);
    for (let t = 0; t < 40; t++) { const r = R.int(0, 3), d = instDims(it, r), x = R.int(4, w.sx - d[0] - 4), z = back ? R.int(oz + D + 6, w.sz - d[2] - 4) : R.int(4, w.sz - d[2] - 4); if (z > 4 && free(x, z, d[0], d[2]) && fit(x, z, r)) return; }
  };
  if (P.garden) for (const id of R.shuffle(['swing_set', 'fire_pit', 'sandbox', 'fountain', 'trampoline', 'picnic_table', 'slide', 'dog_house', 'pinwheel', 'garden_gnome', 'wheelbarrow', 'flag_pole', 'hammock', 'well', 'bird_house', m.pool ? 'garden_gnome' : 'kiddie_pool']).slice(0, P.garden === 2 ? 11 : 5)) scatter(id, true);
  // at the entrance: lanterns along the path, urns at the porch, a mailbox, a bicycle
  const px = ox + plan.door.x + 2;
  g('garden_lantern', px - 6, oz - 9, 0); g('garden_lantern', px + 5, oz - 9, 0); g('street_lamp', px + 5, 5, 0); g('mailbox', px - 6, 3, 0);
  g('flower_pot_big', px - 8, oz - 5, 0); g('flower_pot_big', px + 5, oz - 5, 0);
  scatter('bicycle', false); scatter('garden_gnome', false);
  if (plan.garage) g('car', ox + W + 5, oz + 6, 0, GY + 1);
  scatter('skateboard', false); scatter('roller_skates', false);   // to ride (78_glide.js)
  // … and the things of the shelves that haunt a yard (Haunt): whatever the catalog has may lie on a lot
  if (found) { const Y = Haunt.pool('yard', found); for (let i = 0, n = 3 + R.int(0, 2) + (w.sx * w.sz > 40000 ? 2 : 0); i < n && Y.length; i++) scatter(R.pick(Y), R.chance(.7)); }
}

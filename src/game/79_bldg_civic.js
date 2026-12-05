// ---------- civic, cultural, retail and industrial venue interiors (Bldg.IN of 79_bldg.js) ----------
// CONTRACT. Registers BLDG_TOP and the interior layout recipes for civic halls, clinics, hotels, stations, department stores, malls,
// workshops, factories, colleges and specialist ground-floor trades onto Bldg.IN so Venue.inner (47_venue.js) builds them deterministically.
const BLDG_TOP = [
  ['house', '🏠', 'have'], ['row', '🏘️', 'have'], ['block', '🏢', 'have'], ['tower', '🏙️', 'have'],
  ['market', '🛒', 'have'], ['grocery', '🥫', 'have'], ['general', '🏪', 'have'], ['bakery', '🥖', 'have'], ['butcher', '🥩', 'have'], ['fish', '🐟', 'have'], ['green', '🍎', 'have'], ['sweets', '🍬', 'ven'], ['wine', '🍷', 'ven'], ['hall', '🧺', 'own'],
  ['clothes', '👗', 'have'], ['shoes', '👟', 'ven'], ['jewel', '💍', 'ven'], ['optic', '👓', 'ven'], ['books', '📚', 'have'], ['toys', '🧸', 'have'], ['tech', '📺', 'have'], ['furniture', '🛋️', 'ven'], ['sport', '⚽', 'ven'],
  ['bikes', '🚲', 'ven'], ['music', '🎸', 'ven'], ['flowers', '🌷', 'have'], ['pets', '🐾', 'have'], ['hardware', '🔧', 'have'], ['dept', '🛍️', 'own'], ['mall', '🏬', 'own'], ['kiosk', '📰', 'own'],
  ['pharmacy', '💊', 'have'], ['hospital', '🏥', 'have'], ['clinic', '🩺', 'own'], ['dentist', '🦷', 'ven'], ['vet', '🐕', 'ven'],
  ['barber', '💈', 'have'], ['salon', '💅', 'ven'], ['laundry', '🫧', 'have'], ['tailor', '🧵', 'ven'], ['bank', '🏦', 'have'], ['post', '✉️', 'have'], ['realty', '🔑', 'ven'], ['office', '🏢', 'have'],
  ['cafe', '☕', 'have'], ['pizza', '🍕', 'have'], ['ice', '🍦', 'have'], ['tavern', '🍺', 'have'], ['bar', '🍸', 'have'], ['rest', '🍽️', 'ven'], ['burger', '🍔', 'ven'], ['noodle', '🍜', 'ven'], ['kebab', '🌯', 'ven'], ['tea', '🫖', 'ven'], ['club', '🪩', 'ven'],
  ['hotel', '🏨', 'own'], ['motel', '🛏️', 'own'],
  ['townhall', '🏛️', 'have'], ['police', '🚓', 'have'], ['fire', '🚒', 'have'], ['court', '⚖️', 'own'], ['culture', '🎭', 'own'],
  ['kinder', '🧒', 'have'], ['school', '🏫', 'have'], ['uni', '🎓', 'own'], ['library', '📖', 'have'],
  ['landmark', '⛪', 'have'], ['chapel', '🛐', 'own'], ['cemetery', '🪦', 'own'],
  ['cinema', '🎬', 'own'], ['theatre', '🎭', 'own'], ['museum', '🏺', 'own'], ['bowling', '🎳', 'own'], ['fair', '🎡', 'own'], ['park', '🌳', 'have'], ['square', '⛲', 'have'], ['play', '🛝', 'have'],
  ['stadium', '🏟️', 'own'], ['gym', '🏋️', 'ven'], ['pool', '🏊', 'own'], ['pitch', '🥅', 'own'], ['courts', '🎾', 'own'], ['skate', '🛹', 'own'],
  ['stop', '🚏', 'have'], ['carpark', '🅿️', 'have'], ['garage', '🏗️', 'thread'], ['airport', '✈️', 'thread'], ['busst', '🚌', 'own'], ['rail', '🚉', 'own'], ['fuel', '⛽', 'own'], ['wash', '🧽', 'own'], ['service', '🛠️', 'own'], ['dealer', '🚗', 'own'],
  ['works', '🛠️', 'have'], ['factory', '🏭', 'own'], ['warehouse', '📦', 'own'], ['site', '🏗️', 'own'], ['watertower', '🗼', 'own'], ['substation', '⚡', 'own'], ['farm', '🐄', 'own'],
];
Object.assign(Bldg.IN, {
  cinema(K, C, I) {
    const { a, b, e, mid, F, spot, H } = K, lw = 12, red = K.L.bid(MAT.fabric, '#b8372c');
    F(a + 1, 0, 5, a + 10, 4, 6, I.dark2); F(a + 1, 5, 5, a + 10, 5, 6, C.steel); spot('staff', a + 5, 8, 0, [[mid, 3], [mid, 9], [a + 5, 9]]);
    for (let k = 0; k < 3; k++) spot('queue', a + 5, 3, 2);
    F(b - 6, 0, 5, b - 2, 6, 7, I.glass); F(b - 5, 1, 6, b - 3, 4, 6, K.L.bid(MAT.plain, '#f2d24a'));
    Bldg.IN.part(K, lw, [mid], C.belt);
    F(a + 3, 6, e, b - 3, Math.min(H - 2, 20), e, C.screen); F(a + 2, 5, e, b - 2, 5, e, C.belt);
    Bldg.IN.rows(K, lw + 5, e - 9, red);
    return { x: K.out, spots: K.spots, door: K.P2(mid, 1) };
  },
  stage(K, C, I) {
    const { a, b, e, mid, F, H } = K, lw = 10, red = K.L.bid(MAT.fabric, '#8a1f2a'), sd = Math.min(14, (e - lw) >> 1);
    Bldg.IN.part(K, lw, [mid - 12, mid + 12], C.white); K.pots(a + 2, 3); K.pots(b - 2, 3); K.spot('staff', mid, 4, 0);
    F(a + 1, 0, e - sd, b - 1, 3, e, I.floor); F(a + 1, 4, e - sd, a + 8, H, e - sd, red); F(b - 8, 4, e - sd, b - 1, H, e - sd, red);
    F(a + 1, H - 3, e - sd, b - 1, H, e - sd, red); F(a + 2, 4, e, b - 2, H - 4, e, K.L.bid(MAT.plain, '#3a5f8a'));
    K.spot('staff', mid - 4, e - 4, 0, [[mid, 3], [mid, e - sd - 2], [a + 9, e - sd - 2], [a + 9, e - 3]], 4);
    K.spot('staff', mid + 4, e - 4, 0, [[mid, 3], [mid, e - sd - 2], [b - 9, e - sd - 2], [b - 9, e - 3]], 4);
    Bldg.IN.rows(K, lw + 5, e - sd - 4, red, 2);
    return Bldg.IN.done(K);
  },
  chapel(K, C, I) {
    const { a, b, e, mid, F, spot, sh } = K, f = K.P.faith || 'church';
    if (f === 'mosque') {
      for (let w = 6; w < e - 4; w += 4) F(a + 2, -1, w, b - 2, -1, w + 2, K.L.bid(MAT.fabric, (w >> 2) & 1 ? '#8a2f2a' : '#3a5f8a'));
      F(mid - 3, 0, e, mid + 3, 12, e, C.teal); F(mid - 2, 0, e, mid + 2, 10, e, I.gold); F(mid + 6, 0, e - 3, mid + 7, 6, e - 1, I.floor);
      for (let w = 9; w < e - 6; w += 4) for (let u = a + 3; u <= b - 3; u += 3) if (Math.abs(u - mid) > 1) spot('sit', u, w, 2, [[mid, 3], [mid, w - 1], [u, w - 1]]);
      spot('staff', mid, e - 3, 0, 1);
      return Bldg.IN.done(K);
    }
    if (f === 'temple') {
      F(mid - 5, 0, e - 6, mid + 5, 3, e - 1, I.dark2); F(mid - 2, 4, e - 4, mid + 2, 12, e - 2, I.gold); F(mid - 1, 13, e - 3, mid + 1, 14, e - 3, I.gold);
      for (const u of [mid - 8, mid + 8]) { F(u, 0, e - 8, u, 3, e - 8, I.gold); F(u, 4, e - 8, u, 4, e - 8, C.fire); }
      for (let w = 8; w < e - 10; w += 4) for (let u = a + 3; u <= b - 3; u += 4) if (Math.abs(u - mid) > 2) { F(u, 0, w, u + 1, 0, w + 1, K.L.bid(MAT.fabric, '#c8a040')); spot('sit', u, w, 2, [[mid, 3], [mid, w - 1], [u, w - 1]]); }
      spot('staff', mid, e - 8, 0, 1);
      return Bldg.IN.done(K);
    }
    const pp = SPR.row, pd = 1;
    for (let w = 8 + pd; w < e - 11; w += pp) for (const [u0, u1] of [[a + 2, mid - 3], [mid + 3, b - 2]]) { F(u0, 0, w - pd, u1, 1, w, I.floor); F(u0, 2, w + 1, u1, 4, w + 1, I.floor); for (let u = u0 + 1; u < u1; u += 3) spot('sit', u, w, 2, [[mid, 3], [mid, w - 1], [u, w - 1]]); }
    F(mid - 4, 0, e - 6, mid + 4, 3, e - 5, C.white); F(mid - 3, 4, e - 6, mid - 3, 5, e - 6, I.lit); F(mid + 3, 4, e - 6, mid + 3, 5, e - 6, I.lit);
    F(mid, 4, e, mid, 16, e, I.gold); F(mid - 3, 12, e, mid + 3, 12, e, I.gold); F(a + 2, 0, e - 2, a + 4, 0, e - 1, I.floor);
    spot('staff', mid, e - 3, 0, [[mid, 3], [mid, e - 8], [mid - 6, e - 8], [mid - 6, e - 3]]);
    void sh; return Bldg.IN.done(K, 9);
  },
  museum(K, C, I) {
    const { a, b, e, mid, F, spot, R, L } = K, bone = L.bid(MAT.plain, '#efe8d6');
    for (let w = 6; w < e - 2; w += 8) for (const u of [a, b]) { F(u, 5, w, u, 11, w + 5, I.gold); F(u, 6, w + 1, u, 10, w + 4, R.pick(C.cloth || C.food)); spot('browse', u === a ? u + 3 : u - 3, w + 2, u === a ? 3 : 1); }
    const big = e > 30 && b - a > 40, w0 = big ? (e >> 1) - 8 : 0;
    for (let w = 6; w < e - 3; w += 9) for (const u of [mid - 14, mid + 12]) { if (big && w > w0 - 6 && w < w0 + 18) continue; F(u, 0, w, u + 2, 3, w + 2, I.stone); F(u + 1, 4, w + 1, u + 1, 6, w + 1, R.pick([I.gold, C.pot, C.teal, C.steel])); spot('browse', u + 1, w + 4, 2, [[mid, 3], [mid, w + 4], [u + 1, w + 4]]); }
    if (big) {
      const u0 = mid - 12, w = w0; F(u0 - 2, 0, w - 3, u0 + 26, 0, w + 3, I.stone);
      F(u0 + 4, 9, w, u0 + 18, 10, w, bone); F(u0 + 18, 10, w, u0 + 24, 13, w, bone); F(u0 + 23, 13, w - 1, u0 + 27, 15, w + 1, bone); F(u0 - 4, 7, w, u0 + 4, 8, w, bone);
      for (const uu of [u0 + 6, u0 + 15]) for (const d of [-2, 2]) F(uu, 1, w + d, uu, 8, w + d, bone);
      for (let uu = u0 + 6; uu <= u0 + 16; uu += 2) F(uu, 6, w - 2, uu, 8, w + 2, bone);
      spot('browse', u0 + 10, w + 6, 2, [[mid, 3], [mid, w + 6], [u0 + 10, w + 6]]); spot('browse', u0 + 14, w - 6, 0, [[mid, 3], [mid, w - 6], [u0 + 14, w - 6]]);
    }
    spot('staff', a + 3, 4, 3);
    return Bldg.IN.done(K);
  },
  court(K, C, I) {
    const { a, b, e, mid, F, spot } = K;
    F(mid - 8, 0, e - 7, mid + 8, 2, e - 1, I.dark2); F(mid - 8, 3, e - 7, mid + 8, 7, e - 7, I.dark2); F(mid - 8, 8, e - 7, mid + 8, 8, e - 7, I.floor); F(mid, 9, e, mid, 15, e, I.gold); F(mid - 3, 13, e, mid + 3, 13, e, I.gold);
    spot('staff', mid, e - 4, 2, [[mid, 3], [mid, e - 10], [mid + 10, e - 10], [mid + 10, e - 4], [mid, e - 4]], 3);
    F(b - 8, 0, e - 12, b - 3, 4, e - 12, I.floor); spot('staff', b - 5, e - 10, 3, 1);
    for (let w = 6; w < e - 16; w += 4) for (const [u0, u1] of [[a + 2, mid - 3], [mid + 3, b - 2]]) { F(u0, 0, w, u1, 1, w, I.floor); F(u0, 2, w + 1, u1, 4, w + 1, I.floor); for (let u = u0 + 1; u < u1; u += 3) spot('sit', u, w, 2, [[mid, 3], [mid, w - 1], [u, w - 1]]); }
    return Bldg.IN.done(K);
  },
  clinic(K, C, I) {
    const { a, b, e, mid, F, spot, H } = K, lw = 14;
    F(a + 3, 0, 7, a + 13, 4, 8, C.white); F(a + 3, 5, 7, a + 13, 5, 8, C.teal); F(a + 5, 6, 8, a + 6, 7, 8, C.screen); spot('staff', a + 8, 10, 0, [[mid, 3], [mid, 11], [a + 8, 11]]);
    for (let k = 0; k < 3; k++) spot('queue', a + 6 + k * 3, 5, 2);
    for (let u = mid + 6; u <= b - 3; u += 3) { F(u, 0, 9, u, 1, 9, C.blue); F(u, 2, 10, u, 3, 10, C.blue); spot('sit', u, 9, 0, [[mid, 3], [u - 1, 3], [u - 1, 9]]); }
    const n = Math.max(2, Math.floor((b - a) / 16)), gaps = [];
    for (let i = 0; i < n; i++) {
      const u0 = a + Math.round(i * (b - a + 1) / n), u1 = a + Math.round((i + 1) * (b - a + 1) / n) - 1, gu = u0 + 4; gaps.push(gu); if (i) F(u0, 0, lw + 1, u0, H, e, C.white);
      F(u1 - 6, 0, e - 5, u1 - 2, 3, e - 4, I.floor); F(u1 - 5, 4, e - 4, u1 - 4, 6, e - 4, C.screen); spot('staff', u1 - 4, e - 2, 0, [[mid, 3], [mid, lw - 2], [gu, lw - 2], [gu, e - 2], [u1 - 4, e - 2]]);
      F(u1 - 4, 0, e - 8, u1 - 4, 1, e - 8, I.w2); spot('sit', u1 - 4, e - 8, 2, [[mid, 3], [mid, lw - 2], [gu, lw - 2], [gu, e - 8]]);
      F(u0 + 2, 0, lw + 6, u0 + 3, 2, lw + 15, C.white); F(u0 + 2, 3, lw + 13, u0 + 3, 3, lw + 15, C.teal);
    }
    Bldg.IN.part(K, lw, gaps, C.white);
    return Bldg.IN.done(K, 7);
  },
  hotel(K, C, I) {
    const { a, b, e, mid, F, spot } = K;
    F(a + 2, 0, 8, a + 14, 4, 9, I.dark2); F(a + 2, 5, 8, a + 14, 5, 9, I.stone); F(a + 4, 6, 9, a + 5, 7, 9, C.screen); spot('staff', a + 7, 11, 0, [[mid, 3], [mid, 12], [a + 7, 12]]); spot('queue', a + 7, 6, 2); spot('queue', a + 11, 6, 2);
    F(a, 5, 11, a, 11, 18, 0, K.shelf(K.C.parcel, K.aw, 3, I.dark2, 0));
    const su = mid + 8, sw = Math.min(e - 10, 14), soft = K.L.bid(MAT.fabric, '#3a5f8a');
    F(su - 1, 0, sw - 1, su + 1, 1, sw + 1, I.floor); for (const [du, dw, f] of [[-5, 0, 1], [5, 0, 3]]) { F(su + du, 0, sw + dw - 2, su + du, 1, sw + dw + 2, soft); F(su + du + (du < 0 ? -1 : 1), 2, sw + dw - 2, su + du + (du < 0 ? -1 : 1), 3, sw + dw + 2, soft); spot('sit', su + du, sw, f, 1); }
    for (const u of [mid - 6, mid + 4]) F(u, 0, e, u + 3, 11, e, C.steel); K.pots(a + 1, 2); K.pots(b - 1, 2); K.pots(b - 1, e - 1);
    F(b - 6, 0, 4, b - 5, 6, 4, I.gold); F(b - 6, 1, 4, b - 3, 1, 4, I.gold); F(b - 5, 2, 4, b - 4, 4, 4, R0(K).pick(C.cloth));
    return Bldg.IN.done(K, 7);
  },
  motel(K, C, I) {
    const { a, b, e, F, spot, H } = K, rec = 14;
    F(a + 2, 0, 5, a + 10, 4, 6, I.dark2); spot('staff', a + 6, 8, 0, [[8, 3], [8, 9], [a + 6, 9]]); spot('queue', a + 6, 3, 2, [[8, 3]]);
    F(a + rec, 0, 1, a + rec, H, e, C.white);
    for (let u = a + rec + 1; u + 12 <= b; u += 14) { F(u + 13, 0, 1, u + 13, H, e, C.white); F(u + 2, 0, e - 10, u + 10, 2, e, C.white); F(u + 2, 3, e - 10, u + 10, 3, e - 1, K.R.pick(C.soft)); F(u + 2, 3, e - 2, u + 10, 5, e, C.white); F(u + 11, 0, 3, u + 12, 3, 4, I.floor); F(u + 11, 4, 4, u + 12, 6, 4, C.screen); }
    return Bldg.IN.done(K, 7);
  },
  station(K, C, I) {
    const { a, b, e, mid, F, spot, sh } = K;
    for (let u = a + 3; u + 4 <= mid - 6; u += 8) { F(u, 0, e - 4, u + 5, 4, e - 3, I.floor); F(u, 5, e - 4, u + 5, 5, e - 3, I.stone); for (let uu = u; uu <= u + 5; uu++) if ((uu - u) % 6 > 0) F(uu, 6, e - 4, uu, 10, e - 4, I.glass); spot('staff', u + 2, e - 1, 0, [[mid, 3], [mid, e - 7], [u + 2, e - 7], [u + 2, e - 1]]); spot('queue', u + 2, e - 7, 2); }
    F(mid + 4, 9, e, b - 3, 15, e, C.belt); for (let u = mid + 5; u < b - 3; u += 2) for (let y = 10; y < 15; y += 2) F(u, y, e, u, y, e, K.R() < .6 ? C.fire : C.screen);
    for (let w = 7; w < e - 9; w += 6) for (const [u0, u1] of [[mid + 4, b - 4]]) { F(u0, 0, w, u1, 1, w, I.floor); F(u0, 2, w + 1, u1, 3, w + 1, I.floor); for (let u = u0 + 1; u < u1; u += 3) spot('sit', u, w, 2, [[mid, 3], [mid, w - 1], [u, w - 1]]); }
    F(mid - 1, 13, 2, mid + 1, 15, 2, C.white); void sh;
    return Bldg.IN.done(K);
  },
  hall(K, C, I) {
    const { a, b, e, mid, F, spot, R } = K, goods = [C.veg, C.fruit || C.veg, C.meat, C.fish, C.bread, C.cheese || C.cold, C.sweet];
    for (let w = 7, i = 0; w + 6 < e - 2; w += 12) for (const [u0, u1] of [[a + 3, mid - 5], [mid + 5, b - 3]]) for (let u = u0; u + 8 <= u1; u += 11, i++) {
      const g = goods[(i + R.int(0, 2)) % goods.length]; F(u, 0, w, u + 8, 3, w + 2, I.floor); F(u, 4, w, u + 8, 4, w + 2, 0, K.heap(g, .08, 2));
      for (const [du, dw] of [[0, 4], [8, 4]]) F(u + du, 0, w + dw, u + du, 12, w + dw, I.dark2); F(u - 1, 13, w - 2, u + 9, 13, w + 5, R.pick(K.I.awn));
      spot('staff', u + 4, w + 4, 0, [[mid, 3], [mid, w + 7], [u + 4, w + 7]]); spot('browse', u + 4, w - 2, 2, [[mid, 3], [mid, w - 3], [u + 4, w - 3]]);
    }
    return Bldg.IN.done(K, 10);
  },
  dept(K, C, I) {
    const { a, b, e, mid, F, spot, R } = K;
    for (const u of [mid - 12, mid + 8]) { F(u, 0, 6, u + 4, 3, 9, C.white); F(u, 4, 6, u + 4, 4, 9, 0, K.heap(C.home, .2, 2)); spot('staff', u + 2, 11, 0); spot('browse', u + 2, 4, 2); }
    for (let u = a + 3; u <= b - 3; u += 6) if (Math.abs(u - mid) > 16) for (let w = 14; w + 8 <= e - 10; w += 12) { F(u, 0, w, u, 7, w, I.dark); F(u, 0, w + 8, u, 7, w + 8, I.dark); F(u, 7, w, u, 7, w + 8, I.dark); F(u, 3, w + 1, u, 6, w + 7, 0, { k: 3, ids: C.cloth, ax: K.aw, sd: K.v.seed }); spot('browse', u + 2, w + 4, 3); }
    const fh = K.v.fh, n = fh - 1, w0 = e - n - 2, w1 = w0 + n - 1;
    if (w0 >= 6) {
      for (let i = 0; i < n; i++) F(mid - 3, i, w0 + i, mid + 3, i, w0 + i, C.steel);
      F(mid - 3, fh - 1, w0, mid + 3, fh - 1, w1, -1);
      for (const u of [mid - 4, mid + 4]) { F(u, 0, w0, u, fh - 1, w1, I.dark); F(u, fh, w0, u, fh + 2, w1, I.dark); }
      F(mid - 4, fh, w0 - 1, mid + 4, fh + 2, w0 - 1, I.dark);
    } else {
      for (let i = 0; i < 12 && mid + 4 + i <= b - 2; i++) F(mid - 3, i, e - 12 + i, mid + 3, i, e - 12 + i, C.steel);
      F(mid - 4, 0, e - 13, mid - 4, 13, e, I.dark); F(mid + 4, 0, e - 13, mid + 4, 13, e, I.dark);
    }
    for (const u of [a + 2, b - 2]) K.mannequin(u, 2); void R;
    return Bldg.IN.done(K);
  },
  mall(K, C, I) {
    const { a, b, e, mid, F, spot, R, H } = K, uw = 16;
    for (const [u0, u1, s] of [[a, a + uw, 1], [b - uw, b, -1]]) for (let w = 4; w + 12 <= e - 2; w += 14) {
      const fu = s > 0 ? u1 : u0; F(fu, 0, w, fu, H - 4, w + 3, I.glass); F(fu, 0, w + 9, fu, H - 4, w + 12, I.glass); F(fu, 12, w + 4, fu, H - 4, w + 8, I.glass);
      F(s > 0 ? u0 + 1 : u0 + 3, 0, w + 1, s > 0 ? u1 - 3 : u1 - 1, 6, w + 1, 0, K.shelf(R.pick([C.cloth, C.toys, C.tech, C.home, C.sport || C.toys]), K.au, 4, C.white, 1));
      spot('browse', fu - s * 3, w + 6, s > 0 ? 3 : 1); spot('staff', s > 0 ? u0 + 4 : u1 - 4, w + 8, s > 0 ? 1 : 3);
    }
    const fw = Math.min(e >> 1, 26); Bldg.IN.ring(K, mid, fw, 6, I.stone, I.water);
    for (const [du, dw, f] of [[-12, 0, 1], [12, 0, 3], [0, -12, 0], [0, 12, 2]]) { F(mid + du - (dw ? 2 : 0), 0, fw + dw - (du ? 2 : 0), mid + du + (dw ? 2 : 0), 1, fw + dw + (du ? 2 : 0), I.floor); spot('sit', mid + du, fw + dw, f, 1); }
    for (const u of [mid - 8, mid + 8]) for (const w of [fw - 8, fw + 8]) K.pots(u, w);
    return Bldg.IN.done(K, 9);
  },
  wash(K, C, I) {
    const { a, b, e, mid, F } = K, br = K.L.bid(MAT.fabric, '#3a7fd8'), br2 = K.L.bid(MAT.fabric, '#d8443c');
    for (const w of [8, e - 10]) { for (const u of [mid - 7, mid + 7]) F(u, 0, w, u + (u < mid ? 1 : -1), 12, w + 2, w > 10 ? br2 : br); F(mid - 6, 13, w, mid + 6, 14, w + 2, br); }
    F(mid - 8, 15, 4, mid - 8, 15, e - 2, C.steel); F(mid + 8, 15, 4, mid + 8, 15, e - 2, C.steel);
    Bldg.car({ bx: (u0, o0, y0, u1, o1, y1, id) => F(u0, y0, -o0, u1, y1, -o1, id) }, mid - 4, -(e >> 1) + 9, 0, K.R.pick(C.toys), Object.assign({}, Bldg._c(K)));
    K.spot('staff', a + 3, e - 3, 3, 1); void b;
    return Bldg.IN.done(K, 10);
  },
  service(K, C, I) {
    const { a, b, e, mid, F, spot, v } = K, G = v.gt || [0];
    for (const g of G) { const u = mid + g; F(u - 6, 0, 10, u - 6, 12, 11, C.steel); F(u + 6, 0, 10, u + 6, 12, 11, C.steel); spot('staff', u - 3, 18, 2, [[u, 3], [u - 3, 3], [u - 3, 18]]); }
    if (G.length) { const u = mid + G[0]; F(u - 6, 7, 6, u + 6, 7, 24, C.steel); Bldg.car({ bx: (u0, o0, y0, u1, o1, y1, id) => F(u0, y0, -o0, u1, y1, -o1, id) }, u - 4, -6, 8, K.R.pick(C.toys), Bldg._c(K)); }
    F(a, 4, e - 6, a, 11, e - 1, 0, K.shelf(C.tools, K.aw, 4, 0, 1)); F(b, 4, e - 6, b, 11, e - 1, 0, K.shelf(C.tools, K.aw, 4, 0, 1));
    for (let u = a + 2; u < a + 12; u += 3) F(u, 0, e, u + 1, 3, e - 1, K.R.pick([C.red, C.blue]));
    for (let u = b - 10; u < b - 1; u += 3) for (let y = 0; y < 6; y += 2) F(u, y, e - 1, u + 1, y + 1, e, C.belt);
    return Bldg.IN.done(K, 9);
  },
  dealer(K, C, I) {
    const { a, b, e, mid, F, spot } = K, c = Bldg._c(K), fk = { bx: (u0, o0, y0, u1, o1, y1, id) => F(u0, y0, -o0, u1, y1, -o1, id) };
    for (let u = a + 4, i = 0; u + 9 <= b - 4; u += 16, i++) if (Math.abs(u + 4 - mid) > 6) { F(u - 2, -1, 5, u + 10, -1, 25, C.white); Bldg.car(fk, u, -5, 0, K.R.pick(C.toys), c); spot('browse', u + 12, 14, 3, [[mid, 3], [u + 12, 3]]); }
    for (let u = a + 4; u + 5 <= b - 4; u += 14) { F(u, 0, e - 5, u + 5, 3, e - 4, C.white); F(u + 2, 0, e - 7, u + 2, 1, e - 7, I.w2); spot('staff', u + 2, e - 2, 0, [[mid, 3], [mid, e - 9], [u + 2, e - 9], [u + 2, e - 2]]); spot('sit', u + 2, e - 7, 2, [[mid, 3], [mid, e - 9], [u + 2, e - 9]]); }
    return Bldg.IN.done(K, 8);
  },
  factory(K, C, I) {
    const { a, b, e, mid, F, spot } = K, belt = C.belt, cw = e >> 1;
    F(a + 3, 0, cw, b - 3, 3, cw + 1, C.steel); F(a + 3, 4, cw, b - 3, 4, cw + 1, belt);
    for (let u = a + 6; u < b - 6; u += 7) F(u, 5, cw, u + 2, 6, cw + 1, K.R.pick(C.parcel));
    for (let u = a + 6; u + 6 < b - 4; u += 16) for (const w of [cw - 10, cw + 6]) {
      F(u, 0, w, u + 6, 8, w + 4, K.R.pick([C.blue, K.L.bid(MAT.metal, '#5a6068'), C.red]));
      const dw = w < cw ? 5 : -1; F(u + 2, 6, w + dw, u + 4, 7, w + dw, C.screen);
      const via = w < cw ? [[mid, 3], [mid, w + 7], [u + 3, w + 7]] : [[mid, 3], [mid, cw - 2], [u - 2, cw - 2], [u - 2, w - 3], [u + 3, w - 3]];
      spot('staff', u + 3, w < cw ? w + 7 : w - 3, w < cw ? 2 : 0, via);
    }
    for (let i = 0; i < 6; i++) { const u = K.R.int(a + 2, b - 6); F(u, 0, e - 3, u + 3, 2, e - 1, I.floor); F(u, 3, e - 3, u + 3, 5, e - 1, K.R.pick(C.parcel)); }
    return Bldg.IN.done(K, 10);
  },
  warehouse(K, C, I) {
    const { a, b, e, mid, F, spot } = K, yel = K.L.bid(MAT.metal, '#e8b830');
    for (let u = a + 4; u + 3 <= b - 4; u += 10) if (Math.abs(u + 1 - mid) > 5) { F(u, 0, 10, u + 3, 14, e - 3, 0, K.shelf(C.parcel, K.aw, 5, K.L.bid(MAT.metal, '#e8862a'), 1)); spot('staff', u + 6, K.R.int(12, e - 4), 3, [[mid, 3], [mid, 6], [u + 6, 6]]); }
    F(mid - 2, 0, 4, mid + 2, 3, 8, yel); F(mid - 1, 4, 6, mid + 1, 7, 8, I.glass); F(mid - 2, 0, 3, mid - 2, 6, 3, I.dark); F(mid + 2, 0, 3, mid + 2, 6, 3, I.dark);
    return Bldg.IN.done(K, 10);
  },
  uni(K, C, I) {
    const { a, b, e, mid, F, spot } = K;
    F(a + 4, 4, e, b - 4, 10, e, C.board); F(mid - 3, 0, e - 5, mid + 3, 4, e - 4, I.floor); spot('staff', mid, e - 2, 2, [[mid, 3], [mid + 6, 3], [mid + 6, e - 2], [mid, e - 2]]);
    for (let w = e - 9, i = 0; w > 6; w -= 3, i++) { const y = Math.min(6, i >> 1); for (let u = a + 2; u <= b - 2; u++) if (Math.abs(u - mid) > 2) F(u, 0, w - 1, u, y, w + 1, I.floor); for (let u = a + 3; u <= b - 3; u += 3) if (Math.abs(u - mid) > 3) spot('sit', u, w, 2, [[mid, 3], [mid, w], [u, w]], y + 1); }
    return Bldg.IN.done(K);
  },
  furniture(K, C, I) {
    const { a, b, e, mid, F, spot, R } = K;
    for (let w = 5; w + 8 <= e - 2; w += 11) for (const [u0, u1] of [[a + 2, mid - 4], [mid + 4, b - 2]]) for (let u = u0; u + 9 <= u1; u += 12) {
      const k = R.int(0, 2), col = R.pick(C.fabric);
      if (k === 0) { F(u, 0, w, u + 9, 2, w + 3, col); F(u, 3, w + 3, u + 9, 5, w + 3, col); F(u, 3, w, u, 3, w + 3, col); F(u + 9, 3, w, u + 9, 3, w + 3, col); }
      else if (k === 1) { F(u, 0, w, u + 7, 2, w + 8, I.floor); F(u, 3, w, u + 7, 3, w + 8, C.white); F(u, 3, w + 7, u + 7, 6, w + 8, I.floor); F(u + 1, 4, w + 5, u + 6, 4, w + 6, col); }
      else K.table(u + 4, w + 4, I.floor);
      spot('browse', u + 4, w - 1, 2);
    }
    K.spot('staff', a + 3, e - 2, 0); return Bldg.IN.done(K);
  },
  bikes(K, C, I) {
    const { a, b, e, mid, F, spot, R } = K, wh = C.belt;
    for (let w = 6; w + 2 <= e - 4; w += 5) for (const [u0, u1] of [[a + 2, mid - 4], [mid + 4, b - 2]]) for (let u = u0; u + 8 <= u1; u += 10) {
      const col = R.pick(C.sport); F(u, 0, w, u, 3, w, wh); F(u + 1, 4, w, u + 2, 4, w, wh); F(u + 1, 0, w, u + 2, 0, w, wh); F(u + 3, 0, w, u + 3, 3, w, wh);
      F(u + 6, 0, w, u + 6, 3, w, wh); F(u + 7, 4, w, u + 8, 4, w, wh); F(u + 7, 0, w, u + 8, 0, w, wh); F(u + 9, 0, w, u + 9, 3, w, wh);
      F(u + 2, 2, w, u + 7, 2, w, col); F(u + 4, 3, w, u + 4, 5, w, col); F(u + 3, 6, w, u + 5, 6, w, wh); F(u + 7, 3, w, u + 7, 6, w, col); F(u + 6, 7, w, u + 8, 7, w, wh);
      spot('browse', u + 5, w + 2, 2);
    }
    F(a, 4, 4, a, 10, e - 2, 0, K.shelf(C.tools, K.aw, 4, 0, 1)); K.spot('staff', b - 4, e - 3, 0);
    return Bldg.IN.done(K);
  },
  music(K, C, I) {
    const { a, b, e, mid, F, spot, R } = K, wood = K.L.bid(MAT.wood, '#8a5a36'), blk = C.belt;
    for (const u of [a, b]) for (let w = 5; w + 2 <= e - 4; w += 4) { const col = R.pick(C.music); F(u, 4, w, u, 6, w + 1, col); F(u, 7, w, u, 11, w, col); F(u, 12, w, u, 12, w, blk); }
    for (let k = 0, u = a + 4; k < 2 && u + 10 <= mid - 4; k++, u += 14) { F(u, 0, e - 9, u + 9, 4, e - 4, blk); F(u, 5, e - 9, u + 9, 5, e - 8, C.white); F(u, 5, e - 5, u + 9, 7, e - 4, blk); F(u + 3, 0, e - 12, u + 6, 1, e - 11, wood); spot('sit', u + 4, e - 11, 2, 1); }
    for (let u = mid + 6; u + 4 <= b - 4; u += 7) { K.heap && F(u, 0, 8, u + 4, 3, 11, I.dark); F(u + 1, 4, 9, u + 3, 4, 10, C.steel); for (const d of [0, 4]) F(u + d, 4, 8, u + d, 6, 8, I.gold); }
    spot('browse', mid, 10, 2); spot('staff', b - 4, e - 2, 0);
    return Bldg.IN.done(K);
  },
  dentist(K, C, I) {
    const { a, b, e, mid, F, spot } = K, n = Math.max(1, Math.floor((b - a - 10) / 14));
    for (let u = a + 2; u <= a + 11; u += 3) { F(u, 0, 4, u, 1, 4, K.L.bid(MAT.plain, '#3a9ad8')); spot('sit', u, 4, 0, [[mid, 3], [u, 3]]); }
    for (let i = 0; i < n; i++) {
      const u = mid + 4 + i * 14 - (n > 1 ? 8 : 0); if (u + 8 > b - 1) break;
      F(u, 0, e - 12, u + 2, 2, e - 4, C.white); F(u, 3, e - 6, u + 2, 6, e - 4, C.white); F(u + 4, 0, e - 9, u + 4, 9, e - 9, C.steel); F(u + 1, 9, e - 9, u + 4, 9, e - 9, C.steel); F(u + 1, 8, e - 9, u + 1, 8, e - 9, I.lit);
      spot('lie', u + 1, e - 8, 2, [[mid, 3], [mid, e - 14], [u + 1, e - 14]], 3); spot('staff', u + 5, e - 6, 3, [[mid, 3], [mid, e - 14], [u + 6, e - 14], [u + 6, e - 6]]);
    }
    F(a + 1, 0, e - 3, a + 8, 4, e - 2, C.white); F(a + 2, 5, e - 2, a + 3, 6, e - 2, C.screen);
    return Bldg.IN.done(K, 7);
  },
  vet(K, C, I) {
    const { a, b, e, mid, F, spot } = K;
    F(mid - 3, 0, e - 10, mid + 3, 4, e - 7, C.steel); spot('staff', mid, e - 5, 2, [[mid, 3], [mid + 5, 3], [mid + 5, e - 5], [mid, e - 5]]);
    for (const u of [a, b - 2]) for (let w = 5; w + 4 <= e - 3; w += 6) for (let y = 0; y < 8; y += 4) { F(u, y, w, u + 2, y + 3, w + 4, 0, { k: 6, id: C.steel, ax: K.aw }); F(u, y, w, u + 2, y, w + 4, C.steel); }
    for (let u = a + 5; u <= mid - 6; u += 3) { F(u, 0, 4, u, 1, 4, K.L.bid(MAT.plain, '#3e8948')); spot('sit', u, 4, 0, [[mid, 3], [u, 3]]); }
    F(mid + 6, 0, 4, b - 4, 8, 4, 0, K.shelf(C.feed, K.au, 4, 0, 1));
    return Bldg.IN.done(K, 7);
  },
  tailor(K, C, I) {
    const { a, b, e, mid, F, spot, R } = K;
    for (let u = a + 3; u + 6 <= mid - 4; u += 10) { F(u, 0, e - 9, u + 6, 3, e - 6, I.floor); F(u + 1, 4, e - 8, u + 3, 6, e - 7, C.white); F(u + 4, 4, e - 7, u + 5, 4, e - 7, R.pick(C.fabric)); spot('staff', u + 3, e - 4, 2, [[mid, 3], [mid, e - 3], [u + 3, e - 3]]); }
    for (let u = mid + 5; u <= b - 3; u += 5) { F(u, 0, 6, u, 7, 6, I.dark); F(u, 0, e - 6, u, 7, e - 6, I.dark); F(u, 7, 6, u, 7, e - 6, I.dark); F(u, 3, 7, u, 6, e - 7, 0, { k: 3, ids: C.cloth, ax: K.aw, sd: K.v.seed }); }
    K.mannequin(a + 3, 3); K.mannequin(a + 7, 3); F(b - 1, 2, e - 4, b - 1, 9, e - 1, C.mirror || C.white); spot('browse', b - 4, e - 3, 1);
    return Bldg.IN.done(K);
  },
  club(K, C, I) {
    const { a, b, e, mid, F, spot, R, H } = K, cols = ['#ff5ad8', '#5ad8ff', '#ffe14a', '#7aff6a'].map(h => K.L.bid(MAT.glow, h));
    for (let w = 8; w <= e - 10; w++) for (let u = a + 6; u <= b - 6; u++) if (((u >> 2) + (w >> 2)) & 1) F(u, -1, w, u, -1, w, cols[((u >> 2) * 3 + (w >> 2)) % 4]);
    F(mid - 5, 0, e - 6, mid + 5, 4, e - 4, C.belt); F(mid - 4, 5, e - 5, mid - 1, 5, e - 5, C.steel); F(mid + 1, 5, e - 5, mid + 4, 5, e - 5, C.steel); spot('staff', mid, e - 2, 0, [[mid, 3], [b - 3, 3], [b - 3, e - 2], [mid, e - 2]]);
    for (const [u0, u1] of [[a + 1, a + 2], [b - 2, b - 1]]) F(u0, 0, 5, u1, 4, e - 8, I.dark2);
    spot('staff', a + 4, 10, 3, [[mid, 3], [a + 4, 3]]);
    F(mid, H - 2, (e >> 1) - 1, mid, H, (e >> 1) - 1, C.belt); F(mid - 1, H - 5, (e >> 1) - 2, mid + 1, H - 3, e >> 1, C.mirror || C.white);
    for (let k = 0; k < 14; k++) { const u = R.int(a + 7, b - 7), w = R.int(9, e - 11); spot('browse', u, w, R.int(0, 3), [[mid, 3], [mid, w], [u, w]]); }
    for (let u = a + 4; u <= b - 4; u += 8) F(u, H, 4, u, H, 4, cols[u % 4]);
    return { x: K.out, spots: K.spots, door: K.P2(mid, 1) };
  },
  gym(K, C, I) {
    const { a, b, e, mid, F, spot, R } = K, blk = C.belt;
    for (let u = a + 3; u + 3 <= mid - 4; u += 6) { F(u, 0, 5, u + 3, 1, 12, blk); F(u, 2, 12, u + 3, 6, 12, I.dark); F(u + 1, 5, 12, u + 2, 6, 12, C.screen); spot('browse', u + 1, 9, 2, [[mid, 3], [u + 1, 3], [u + 1, 9]], 2); }
    for (let u = mid + 5; u + 6 <= b - 3; u += 10) { F(u, 0, 8, u + 6, 2, 9, I.dark); F(u + 2, 0, 6, u + 2, 7, 6, C.steel); F(u - 2, 7, 6, u + 6, 7, 6, C.steel); F(u - 2, 6, 6, u - 2, 8, 6, blk); F(u + 6, 6, 6, u + 6, 8, 6, blk); spot('lie', u + 3, 8, 3, [[mid, 3], [u + 3, 3], [u + 3, 6]], 3); }
    F(a + 1, 4, e, b - 1, 12, e, C.mirror || C.white); for (let u = a + 4; u <= b - 4; u += 3) F(u, 0, e - 2, u + 1, 1, e - 1, R.pick([blk, C.red, C.blue]));
    for (let k = 0; k < 4; k++) spot('browse', R.int(a + 4, b - 4), e - 5, 2);
    spot('staff', mid, (e >> 1) + 4, 0);
    return Bldg.IN.done(K, 8);
  },
  pool(K, C, I) {
    const { a, b, e, F, spot } = K, rope = [K.L.bid(MAT.plain, '#d8443c'), C.white];
    F(a + 4, -4, 6, b - 4, -1, e - 4, I.water); for (let u = a + 3; u <= b - 3; u++) for (const w of [5, e - 3]) F(u, -1, w, u, -1, w, I.tile || C.white);
    for (let u = a + 10; u < b - 6; u += 12) F(u, -1, 7, u, -1, e - 5, 0, { k: 4, ids: rope });
    for (let u = a + 4; u <= b - 6; u += 6) { F(u, 0, 2, u + 3, 0, 3, C.white); spot('sit', u + 1, 2, 2); }
    F(b - 2, 0, e - 8, b - 2, 7, e - 6, C.white); F(b - 3, 8, e - 8, b - 1, 8, e - 6, C.white); spot('staff', b - 2, e - 7, 1, [[K.mid, 3], [b - 2, 3], [b - 2, e - 7]], 9);
    return Bldg.IN.done(K, 8);
  },
  bowling(K, C, I) {
    const { a, b, e, mid, F, spot } = K, lane = K.L.bid(MAT.wood, '#d8b47a'), pin = C.white, n = Math.floor((b - a - 4) / 7);
    for (let i = 0; i < n; i++) {
      const u = a + 3 + i * 7; F(u, -1, 16, u + 4, -1, e - 2, lane); F(u - 1, -1, 16, u - 1, -1, e - 2, I.dark); F(u + 5, -1, 16, u + 5, -1, e - 2, I.dark);
      for (const [du, dw] of [[2, 0], [1, 1], [3, 1], [0, 2], [2, 2], [4, 2]]) F(u + du, 0, e - 6 + dw, u + du, 1, e - 6 + dw, pin);
      F(u, 6, 18, u + 4, 8, 18, C.screen); F(u + 5, 0, 13, u + 5, 2, 15, I.dark); F(u + 5, 3, 13, u + 5, 3, 13, K.R.pick(C.toys));
      spot('sit', u + 2, 10, 2, [[mid, 3], [mid, 8], [u + 2, 8]]);
    }
    F(a + 1, 0, 4, a + 12, 4, 5, I.dark2); spot('staff', a + 6, 7, 0, [[mid, 3], [mid, 8], [a + 6, 8]]);
    return Bldg.IN.done(K, 8);
  },
});

if (typeof FOLK_DO !== 'undefined') {
  const A = (id, e, n, o) => FOLK_DO[id] = Object.assign({ id, e, n, who: 'ako', per: 3, h: [9, 19], d: [.3, .5], pri: 3 }, o);
  A('movie', '🎬', tr('в кино', 'is at the cinema'), { at: ['cinema'], per: 7, h: [16.5, 19.2], d: [.8, 1.1], sit: 1, we: 2, t: 'soc' });
  A('show', '🎭', tr('на спектакле', 'is at a show'), { at: ['theatre', 'culture'], who: 'ao', per: 12, h: [17, 18.8], d: [1, 1.3], sit: 1, we: 2 });
  A('pray', '🛐', tr('в храме', 'is at the place of worship'), { at: ['chapel'], per: 7, h: [8.5, 11], d: [.5, .8], sit: 1, we: 4, old: 3 });
  A('sport', '🏋️', tr('тренируется', 'is working out'), { at: ['gym', 'pool', 'bowling'], who: 'ak', per: 3, h: [7.2, 19.5], d: [.6, 1], t: 'go' });
  A('dinner', '🍽️', tr('ужинает в ресторане', 'is having dinner out'), { at: ['rest', 'noodle', 'kebab', 'burger', 'tea'], who: 'ao', per: 6, h: [18, 19.6], d: [.6, .9], sit: 1, we: 2, t: 'soc' });
  A('dance', '🪩', tr('танцует в клубе', 'is dancing at the club'), { at: ['club'], who: 'a', per: 6, h: [18.6, 19.8], d: [.6, .9], we: 3, t: 'soc' });
  A('museum', '🏺', tr('в музее', 'is at the museum'), { at: ['museum'], per: 14, h: [11, 16], d: [.6, 1], we: 3, kid: 1.5 });
  A('teeth', '🦷', tr('у стоматолога', 'is at the dentist'), { at: ['dentist', 'clinic'], per: 24, d: [.4, .7], sit: 1 });
  A('vet', '🐕', tr('у ветеринара', 'is at the vet'), { at: ['vet'], who: 'ao', per: 20, d: [.3, .5], dog: 1, sit: 1 });
  A('trip', '🧳', tr('уезжает в соседний город', 'is off to the next town'), { at: ['busst', 'rail'], who: 'ao', per: 14, h: [8, 17], d: [.3, .5], sit: 1 });
  const add = (id, ks) => { const r = FOLK_DO[id]; if (r && Array.isArray(r.at)) for (const k of ks) if (!r.at.includes(k)) r.at.push(k); };
  add('food', ['hall']); add('fresh', ['hall']); add('things', ['shoes', 'jewel', 'optic', 'furniture', 'sport', 'bikes', 'music', 'sweets', 'wine', 'dept', 'mall']); add('errand', ['realty', 'court', 'tailor']);
  add('barber', ['salon']); add('doctor', ['clinic']); add('coffee', ['tea']); add('lunch', ['burger', 'kebab', 'noodle', 'rest']); add('pub', ['wine']);
  Object.assign(FOLK_ST, { hall: 4, dept: 3, mall: 4, clinic: 3, hotel: 2, motel: 2, court: 2, culture: 2, uni: 3, cinema: 2, theatre: 3, museum: 2, bowling: 2, pool: 2, busst: 2, rail: 2, fuel: 2, wash: 2, service: 3, dealer: 2, factory: 6, warehouse: 4, rest: 2, gym: 2, club: 2 });
  Object.assign(FOLK_ALWAYS, { hotel: 1, motel: 1, fuel: 1, busst: 1, rail: 1, cinema: 1, rest: 1, burger: 1, kebab: 1, club: 1, chapel: 1, mall: 1, hall: 1 });
  Object.assign(FOLK_WEEK, { court: 1, uni: 1, realty: 1, factory: 1, warehouse: 1, clinic: 1 });
  Object.assign(FOLK_UNI, { clinic: '#f4f1ea', dentist: '#f4f1ea', vet: '#3e8948', hotel: '#2a2a30', rest: '#2a2a30', burger: '#d8443c', fuel: '#d8443c', service: '#3a5fa8', factory: '#3a5fa8', warehouse: '#e8862a', court: '#2a2a30', chapel: '#2a2a30' });
}
const BLDG_LBL = {
  cemetery: ['🪦', tr('Кладбище', 'Cemetery')], site: ['🏗️', tr('Стройка', 'Building site')], watertower: ['🗼', tr('Водонапорная башня', 'Water tower')], substation: ['⚡', tr('Подстанция', 'Substation')],
  farm: ['🐄', tr('Ферма', 'Farm')], pitch: ['🥅', tr('Футбольное поле', 'Football pitch')], tennis: ['🎾', tr('Теннисный корт', 'Tennis court')], basket: ['🏀', tr('Баскетбольная площадка', 'Basketball court')],
  skate: ['🛹', tr('Скейт-парк', 'Skate park')], stadium: ['🏟️', tr('Стадион', 'Stadium')], fair: ['🎡', tr('Луна-парк', 'Funfair')], kiosk: ['📰', tr('Киоск', 'Kiosk')],
};
if (typeof Settle !== 'undefined') { const f = Settle.label; Settle.label = function (T, x, z) {
  const s = this.at(T, x, z), P = s && s.plan; if (P && P.place && !(P && Venue.at(P, x, z))) for (const q of P.place) if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) { const l = BLDG_LBL[q.k]; if (l) return l[0] + ' ' + l[1]; }
  return f.call(this, T, x, z);
}; }

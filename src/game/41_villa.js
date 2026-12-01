// ---------- villas: a plan grown from the seed out of bars standing around outdoor rooms ----------
// What the great villas share, boiled down to a handful of rules the generator can combine:
//   1. The lot is a carpet of rooms, and some of them have no roof. A court, a pool terrace or a loggia is a room of the plan like any other
//      (Mies' court houses, the Roman domus, Barragán, Sert's patio houses). The villa fills a W × D rectangle, and what is not built is designed.
//   2. The house is a few thin bars, one room deep, so every room has light and a view (Neutra, the Case Study houses, Bawa). How the bars stand
//      is the parti: 'bar' (a pavilion along the garden), 'ell' (an L holding a pool in its elbow), 'court' (a U around a court),
//      'aitch' (Breuer's binuclear H: a night bar and a day bar joined by a glazed link), 'atrium' (a ring around a patio).
//   3. Served rooms look at the private outdoor room, the servant strip looks at the street: a gallery runs along the outer side of a bar
//      and buffers the rooms from the street and the neighbours. The entry hall is the knuckle where the bars meet, and it shows the court straight ahead.
//   4. Glass follows the exposure, not the room: full height glass walls to a court or the garden, a high ribbon of light to the street,
//      narrow slots to the neighbours, a long ribbon window upstairs (Le Corbusier).
//   5. Day rooms are one open space (living, dining, kitchen) with wide openings, the night rooms are a row of cells with an ensuite bathroom.
//   6. Upstairs is a box of its own: shorter than the ground floor (roof terraces behind glass rails), deeper (it hangs over the terrace and shades
//      the glass below) or longer (it flies over a carport on pilotis: Villa Savoye, Fallingwater).
// A house type switches the generator on with the trait vil: { pt — weights of the partis, gl — the glazing ('glass' | 'arch' | 'open'),
// log — a loggia ('post' | 'arch'), cant — chance of an overhang, pil — chance of pilotis }. Its roof is a thin slab (flat) or a hip over every bar.
// The plan keeps the shape of an ordinary one (W, D, floors[{ rooms, doors, wins }], door, stairs), so furniture, people and saves need nothing new.
const VIL_OPEN = { living: 1, dining: 1, kitchen: 1, hall: 1, corr: 1 }, VIL_PUB = { living: 1, dining: 1, kitchen: 1 }, VIL_BLIND = { bath: 1, wc: 1, storage: 1, laundry: 1, wardrobe: 1, stairs: 1 };
const VIL_PARTIS = ['bar', 'ell', 'court', 'aitch', 'atrium'], VIL_MAXW = { wc: 10, bath: 15, storage: 14, laundry: 14, wardrobe: 16 };

// one attempt: am — the room area multiplier, nx — extra rooms; null when the rooms do not fit the parti
function villaTry(P, seed, type, am, nx, parti) {
  const K = HTYPES[type], V = K.vil, R = RNG(seed), F = P.floors, g = 7, tight = P.wings === 0;
  const dR = clamp(Math.round(R.int(19, 23) * Math.sqrt(am)), 17, 27), Df = g + dR + 1, dW = clamp(Math.round(R.int(17, 20) * Math.sqrt(am)), 16, 24), Dw = g + dW + 1;
  const S = (type, a0, a1, minW, o) => Object.assign({ type, area: Math.round(R.int(a0, a1) * am), minW, maxW: VIL_MAXW[type] || 40 }, o);
  // --- the programme: day rooms, night units (a bedroom with its bathroom), service rooms, spare rooms ---
  const day = [S('living', 620, 800, 16, { full: 1 }), S('dining', 280, 360, 12, { full: 1 }), S('kitchen', 340, 450, 13, { full: 1 })];
  if (R.chance(.5)) day.reverse();   // the living room next to the hall, or at the far end with glass on three sides
  const units = [];
  for (let i = 0, b = P.baths; i < P.beds; i++) { const u = [i ? S('bed', 280, 350, 13) : S('bed', 380, 470, 14)]; if (b > 0 && (i === 0 || P.beds - i <= b)) { u.push(S('bath', 150, 200, 9)); b--; } units.push(u); }
  const serv = [S('wc', 70, 95, 6), S(R.pick(['storage', 'laundry']), 90, 130, 7)];
  const spare = R.shuffle(['office', 'play', 'gym', 'wardrobe', 'office', 'play', 'storage', 'gym', 'laundry']);
  const ex = o => { const t = spare.pop() || 'storage', small = t === 'storage' || t === 'laundry' || t === 'wardrobe'; return S(t, small ? 120 : 240, small ? 180 : 340, small ? 7 : 11, o); };
  const ups = []; let priv = units;
  if (F > 1) {
    priv = []; for (let f = 1; f < F; f++) ups.push([]);
    units.forEach((u, i) => ups[F === 3 && i === 0 ? 1 : 0].push(u));   // of three storeys the top one is the master suite
    for (const u of ups) while (u.reduce((a, b) => a + b.length, 0) < 2) u.push([ex()]);
  }
  for (let i = 0; i < nx; i++) priv.push([ex()]);
  const count = us => us.reduce((a, u) => a + u.length, 0), need = n => { while (count(priv) < n) priv.push([ex()]); };
  const halves = us => { const a = [], b = []; for (const u of us) (a.length <= b.length ? a : b).push(...u); return [a, b]; };
  const hall = { type: 'hall', fix: 9, full: 1, minW: 9, area: 0 }, st = F > 1 ? [{ type: 'stairs', fix: 11, minW: 11, area: 0 }] : [], corner = () => ({ type: 'corr', fix: 6, full: 1, minW: 6, area: 0 });
  // --- the parti: which rooms stand in which bar. A slot that is not `full` stands behind the gallery ---
  let front, wingL = null, wingR = null, back = null;
  if (parti === 'bar') front = [...[].concat(...priv).reverse(), ...serv, ...st, hall, ...day];
  else if (parti === 'ell') { need(2); wingL = [].concat(...priv); front = [corner(), ...serv, ...st, hall, ...day]; }
  else if (parti === 'court') { need(4); [wingL, wingR] = halves(priv); front = [corner(), ...serv, ...st, hall, ...day]; }
  else if (parti === 'aitch') { const [a, b] = halves(priv); front = [...a, ...serv, ...st, hall, ...b]; back = day; }
  else { need(4); [wingL, wingR] = halves(priv); front = [corner(), ...serv, ...st, hall, corner()]; back = day; }
  // widths: the natural one follows the area, then a bar is stretched or squeezed to the length the parti needs
  const len = sl => sl.reduce((a, s) => a + s.w + 1, 0), natW = (s, dep) => s.fix || clamp(Math.round(s.area / (s.full ? dep : dep - g)), s.minW, s.maxW);
  const nat = (sl, dep) => { for (const s of sl) s.w = natW(s, dep); return len(sl); };
  const fit = (sl, L, dep, at, full) => {
    while (at != null && L - len(sl) >= 16) { const s = full ? S(R.pick(['office', 'play', 'gym']), 420, 560, 14, { full: 1 }) : ex(); s.w = natW(s, dep); sl.splice(at < 0 ? sl.length + at + 1 : at, 0, s); }   // a bar much longer than its rooms gets one more room
    let free = L - len(sl); const fl = sl.filter(s => !s.fix);
    for (; free > 0; free--) { let b = null; for (const s of fl) if (s.w < s.maxW && (!b || s.area / s.w > b.area / b.w)) b = s; if (!b) return false; b.w++; }
    for (; free < 0; free++) { let b = null; for (const s of fl) if (s.w > s.minW && (!b || s.area / s.w < b.area / b.w)) b = s; if (!b) return false; b.w--; }
    return true;
  };
  const depF = Df - 1, depW = Dw - 1; let Wg = nat(front, depF), Lw = 0;
  if (wingL) Lw = nat(wingL, depW); if (wingR) Lw = Math.max(Lw, nat(wingR, depW)); if (back) Wg = Math.max(Wg, nat(back, depF));
  if (parti === 'court' || parti === 'atrium') { Lw = Math.max(Lw, parti === 'atrium' ? 32 : 28); Wg = Math.max(Wg, 2 * Dw + Math.max(32, Math.round(Lw * .62))); }   // a court is never a slot between two long wings else if (parti === 'ell') { Wg = Math.max(Wg, Dw + 38); Lw = Math.max(Lw, 24); }
  const fi = front.findIndex(s => s.type === 'stairs' || s.type === 'hall');
  if (!fit(front, Wg, depF, fi) || (back && !fit(back, Wg, depF, -1, 1)) || (wingL && !fit(wingL, Lw, depW, -1)) || (wingR && !fit(wingR, Lw, depW, -1))) return null;
  let xs = -1, hx = 0, dx0 = 0, dx1 = 0; { let x = 0; for (const s of front) { if (s.type === 'stairs') xs = x; if (s.type === 'hall') hx = x; if (VIL_PUB[s.type]) { if (!dx1) dx0 = x; dx1 = x + s.w + 1; } x += s.w + 1; } }
  // --- upper storeys: one bar over the front bar, anchored at the stairs; rooms go to the side that has more room left ---
  const cz = F > 1 && !tight && R.chance(V.cant == null ? .5 : V.cant) ? R.int(8, 12) : 0, fly = parti === 'bar' && !tight ? 18 : 0, upl = [];
  for (const us of ups) {
    const L = [], Rr = [], lo = -fly, hi = Wg + fly, dep = Df + cz - 1; let wl = 0, wr = 0;
    const put = u => { const wu = nat(u, dep), a = xs - lo - wl, b = hi - xs - 12 - wr; if (wu > Math.max(a, b)) return false; if (a >= b) { L.unshift(...u); wl += wu; } else { Rr.push(...u); wr += wu; } return true; };
    for (const u of us) if (!put(u)) for (const r of u) if (!put([r])) return null;   // a unit that fits neither side is split
    upl.push({ L, Rr });
  }
  // a storey never hangs over the one below it: the lower one is stretched (or gets a room) to carry it
  for (let i = upl.length - 2; i >= 0; i--) for (const k of ['L', 'Rr']) {
    const a = upl[i][k], need = len(upl[i + 1][k]), dep = Df + cz - 1; if (len(a) >= need) continue;
    if (!a.length) { const r = ex(); r.w = natW(r, dep); a.push(r); }
    if (len(a) < need && !fit(a, need, dep)) return null;
  }
  for (const u of upl) { u.x0 = xs - len(u.L); u.slots = [...u.L, st[0], ...u.Rr]; }
  const sh = upl.length ? Math.max(0, -upl[0].x0) : 0, gx1 = sh + Wg, W = Math.max(gx1, upl.length ? upl[0].x0 + len(upl[0].slots) + sh : 0);
  // --- rooms: every bar lays its slots in a row; (u, v) — along and across the bar, gs — the side of the gallery ---
  const floors = [], bars = [], out = [], lg = []; for (let f = 0; f < F; f++) { floors.push({ rooms: [], doors: [], wins: [] }); bars.push([]); }
  const emit = (f, sl, u0, v0, v1, ax, gs, zs) => {
    let u = u0, c = null; const rs = floors[f].rooms;
    const rect = (type, a0, a1, b0, b1, o) => { const r = Object.assign(ax === 'x' ? { type, x0: a0, x1: a1, z0: b0, z1: b1 } : { type, x0: b0, x1: b1, z0: a0, z1: a1 }, o); rs.push(r); return r; };
    sl.forEach((s, i) => {
      const u1 = u + s.w + 1;
      if (s.full) { c = null; rect(s.type, u, u1, v0, v1); }
      else {
        if (!c) c = rect('corr', u, u1, gs < 0 ? v0 : v1 - g, gs < 0 ? v0 + g : v1); else if (ax === 'x') c.x1 = u1; else c.z1 = u1;
        const b0 = gs < 0 ? v0 + g : v0, b1 = gs < 0 ? v1 : v1 - g;
        if (s.type === 'stairs' && zs < b1) { rect(s.type, u, u1, b0, zs, { gal: c }); if (i > 0 && i < sl.length - 1) rect('wardrobe', u, u1, zs, b1); }   // the stairs keep their place under a deeper storey; a closet fills the rest
        else rect(s.type, u, u1, b0, b1, { gal: c });
      }
      u = u1;
    });
    bars[f].push(ax === 'x' ? { x0: u0, x1: u, z0: v0, z1: v1 } : { x0: v0, x1: v1, z0: u0, z1: u });
  };
  emit(0, front, sh, 0, Df, 'x', -1, Df);
  upl.forEach((b, i) => emit(i + 1, b.slots, b.x0 + sh, 0, Df + cz, 'x', -1, Df));
  let D = Df + cz, pool = null, deck = 0;
  const zone = (k, x0, z0, x1, z1) => out.push({ k, x0, z0, x1, z1 });
  const mkPool = (x0, z0, x1, z1) => {   // a pool inside a free rectangle, a walk of a metre and more around it
    const pw = Math.min(x1 - x0 - 10, R.int(34, 46)), pd = Math.min(z1 - z0 - 9, R.int(16, 24)); if (pw < 20 || pd < 11) return false;
    const px = x0 + 5 + R.int(0, x1 - x0 - 10 - pw), pz = z0 + 5; pool = { x0: px, z0: pz, x1: px + pw - 1, z1: pz + pd - 1 }; deck = 1; return true;
  };
  const tree = (x, z) => { if (P.trees) zone('tree', x, z, x, z); };
  const logg = (x0, z0, x1, z1) => { if (V.log && x1 - x0 >= 10 && z1 - z0 >= 5) { lg.push({ x0, z0, x1, z1 }); bars[0].push({ x0, z0, x1, z1 }); return 1; } return 0; };
  const lgd = V.log ? 6 : 0;
  if (parti === 'bar') {
    const a = sh + dx0, b = sh + dx1;
    if (V.log && !tight) { D = Math.max(D, Df + lgd); logg(a, Df, b, Df + lgd); }
    if (P.pool && !tight) { const z0 = Math.max(D, Df + 2), pd = R.int(16, 22); if (mkPool(a - 2, z0, b + 2, z0 + pd + 9)) { D = pool.z1 + 5; zone('deck', a - 2, Df + 1, b + 2, D); } }
  } else if (parti === 'ell') {
    emit(0, wingL, Df, sh, sh + Dw, 'z', -1); D = Math.max(D, Df + Lw);
    const x0 = sh + Dw, z0 = Df + logg(x0, Df, gx1, Df + lgd) * lgd;
    if (P.pool) { D = Math.max(D, z0 + 30); if (mkPool(x0, z0, gx1, D)) zone('deck', x0 + 1, Df + 1, gx1, D); }
    if (!pool) { zone('pave', x0 + 1, Df + 1, gx1, Df + 6 + lgd); zone('pave', x0 + 1, Df + 1, x0 + 6, D); tree(x0 + ((gx1 - x0) >> 1) + 3, z0 + ((D - z0) >> 1) + 2); }
  } else if (parti === 'court') {
    emit(0, wingL, Df, sh, sh + Dw, 'z', -1); emit(0, wingR, Df, gx1 - Dw, gx1, 'z', 1); D = Math.max(D, Df + Lw);
    const x0 = sh + Dw, x1 = gx1 - Dw, z0 = Df + logg(x0, Df, x1, Df + lgd) * lgd;
    zone(P.pool && mkPool(x0, z0, x1, D + 3) ? 'deck' : 'pave', x0 + 1, Df + 1, x1 - 1, D);
    if (!pool) { zone('water', x0 + 6, z0 + 5, x0 + 10, D - 5); tree(x1 - 9, z0 + ((D - z0) >> 1)); }
  } else if (parti === 'aitch') {
    const Ll = R.int(16, 24), x0 = sh + hx; floors[0].rooms.push({ type: 'corr', x0, x1: x0 + 10, z0: Df, z1: Df + Ll }); bars[0].push({ x0, x1: x0 + 10, z0: Df, z1: Df + Ll });
    emit(0, back, sh, Df + Ll, Df + Ll + Df, 'x', -1); D = Df + Ll + Df;
    if (x0 - sh >= 14) { zone('pave', sh + 1, Df + 1, x0 - 1, Df + Ll - 1); tree(sh + ((x0 - sh) >> 1), Df + (Ll >> 1)); }
    if (gx1 - x0 - 10 >= 14) { zone('pave', x0 + 11, Df + 1, gx1 - 1, Df + Ll - 1); zone('water', x0 + 14, Df + 4, gx1 - 4, Df + Ll - 4); }
  } else {
    emit(0, wingL, Df, sh, sh + Dw, 'z', -1); emit(0, wingR, Df, gx1 - Dw, gx1, 'z', 1); emit(0, back, sh, Df + Lw, Df + Lw + Df, 'x', -1); D = Df + Lw + Df;
    const x0 = sh + Dw, x1 = gx1 - Dw, z1 = Df + Lw;
    zone('pave', x0 + 1, Df + 1, x1 - 1, z1 - 1); logg(x0, Df, x1, Df + lgd); logg(x0, z1 - lgd, x1, z1);
    zone('water', x0 + 10, Df + lgd + 5, x0 + 14, z1 - lgd - 5); tree(x1 - 11, (Df + z1) >> 1);
  }
  if (W > (P.maxZ ? 108 : 132) || D > (P.maxZ ? 108 : 126) || (tight && W > 88)) return null;
  const vil = { parti, out, lg, bars, pool, deck, cz, pil: R.chance(V.pil == null ? .6 : V.pil) };
  // mirror along x for variety
  if (R.chance(.5)) {
    const mx = o => { const a = W - o.x1, b = W - o.x0; o.x0 = a; o.x1 = b; };
    for (const fl of floors) fl.rooms.forEach(mx); bars.forEach(bs => bs.forEach(mx)); out.forEach(mx); lg.forEach(mx); if (pool) mx(pool); if (xs >= 0) xs = W - (xs + sh) - 12 - sh;
  }
  const plan = { seed, kind: 0, W, D, F, zf: g, zc: g, floors, cabin: false, stairs: F > 1 ? { x0: xs + sh, flip: R.chance(.5), zs: Df } : null, garage: !!P.garage, wings: [], wl: 0, wr: 0, wb: 0, gdoor: null, xd: [], vil, pen: 0, area: 0 };
  // --- doors: a room opens to its gallery, the open rooms flow into each other, and whatever is still cut off gets a door to a neighbour ---
  const share = (a, b) => {   // the wall two rooms share: [axis of the wall, its line, first and last free cell]
    if (a.x1 === b.x0 || b.x1 === a.x0) { const s = Math.max(a.z0, b.z0) + 1, e = Math.min(a.z1, b.z1) - 1; if (e - s >= 4) return ['z', a.x1 === b.x0 ? a.x1 : a.x0, s, e]; }
    if (a.z1 === b.z0 || b.z1 === a.z0) { const s = Math.max(a.x0, b.x0) + 1, e = Math.min(a.x1, b.x1) - 1; if (e - s >= 4) return ['x', a.z1 === b.z0 ? a.z1 : a.z0, s, e]; }
    return null;
  };
  let ok = true;
  floors.forEach((fl, f) => {
    const rs = fl.rooms, n = rs.length, adj = rs.map(() => []);
    const link = (i, j, w, far) => {   // w: 0 — a door, -1 — an open plan (the wall is all but gone), else the width of an opening
      const s = share(rs[i], rs[j]); if (!s) return false; const L = s[3] - s[2] + 1, ww = w < 0 ? Math.max(5, L - 4) : w ? Math.min(L, w) : 5, a = w ? s[2] + ((L - ww) >> 1) : L < 8 ? s[2] + ((L - 5) >> 1) : far ? s[3] - 5 : s[2] + 1;
      fl.doors.push(s[0] === 'x' ? { ax: 'x', x: a, z: s[1], w: ww, h: w ? 13 : 11 } : { ax: 'z', x: s[1], z: a, w: ww, h: w ? 13 : 11 }); adj[i].push(j); adj[j].push(i); return true;
    };
    for (let i = 0; i < n; i++) {
      const a = rs[i]; if (a.gal) link(i, rs.indexOf(a.gal), a.type === 'stairs' ? 99 : 0, R.chance(.5));
      for (let j = i + 1; j < n; j++) { const b = rs[j]; if (VIL_OPEN[a.type] && VIL_OPEN[b.type]) link(i, j, VIL_PUB[a.type] && VIL_PUB[b.type] ? -1 : a.type === 'corr' || b.type === 'corr' ? 99 : 14); }
    }
    const seen = new Set(), walk = i => { if (seen.has(i)) return; seen.add(i); adj[i].forEach(walk); };
    walk(Math.max(0, rs.findIndex(r => r.type === (f ? 'stairs' : 'hall'))));
    const rank = t => t === 'corr' ? 0 : t === 'hall' ? 1 : t === 'bed' ? 2 : VIL_PUB[t] ? 3 : VIL_BLIND[t] ? 9 : 4;
    for (let more = true; more;) {
      more = false;
      for (let i = 0; i < n; i++) if (!seen.has(i) && rs[i].type !== 'stairs') {
        let b = -1; for (const j of seen) if (rs[j].type !== 'stairs' && rank(rs[j].type) < 9 && share(rs[i], rs[j]) && (b < 0 || rank(rs[j].type) < rank(rs[b].type))) b = j;
        if (b >= 0 && link(i, b, 0, true)) { walk(i); more = true; }
      }
    }
    if (seen.size < n) ok = false;
    // an ensuite: the first bathroom of the storey opens to the bedroom next to it too
    const bi = rs.findIndex(r => r.type === 'bath' && r.gal), ni = bi < 0 ? -1 : rs.findIndex(r => r.type === 'bed' && r.gal === rs[bi].gal && share(r, rs[bi]) && !adj[bi].includes(rs.indexOf(r)));
    if (ni >= 0 && R.chance(.8)) link(bi, ni, 0, true);
  });
  if (!ok) return null;
  const hl = floors[0].rooms.find(r => r.type === 'hall'); plan.door = { x: hl.x0 + 3, w: 5, h: 11 };
  // --- glass: every outer stretch of a wall is glazed by what it looks at ---
  const GW = W + 3, cov = floors.map(fl => { const a = new Uint8Array(GW * (D + 3)); for (const r of fl.rooms) for (let z = r.z0; z <= r.z1; z++) a.fill(1, (z + 1) * GW + r.x0 + 1, (z + 1) * GW + r.x1 + 2); return a; });
  const C = (f, x, z) => f >= 0 && f < F && x >= 0 && x <= W && z >= 0 && z <= D && cov[f][(z + 1) * GW + x + 1] === 1;
  const flat = (ROOFS[P.roof] ? P.roof : K.roofs[0]) === 'flat', gl = V.gl || 'glass';
  floors.forEach((fl, f) => {
    for (const r of fl.rooms) {
      let door = VIL_BLIND[r.type] ? 1 : 0;   // one glass door per room
      for (const k of [2, 3, 1, 0]) {   // sides: 0 — z0, 1 — x0, 2 — z1, 3 — x1; the garden side first
        const onX = !(k & 1), line = k === 0 ? r.z0 : k === 1 ? r.x0 : k === 2 ? r.z1 : r.x1, o = k < 2 ? -1 : 1, a0 = (onX ? r.x0 : r.z0) + 1, a1 = (onX ? r.x1 : r.z1) - 1;
        const cell = (a, d) => onX ? [a, line + d] : [line + d, a];
        const free = a => { const [x, z] = cell(a, o); if (C(f, x, z)) return false; if (f === 0 && k === 0 && line === 0 && a >= plan.door.x - 2 && a <= plan.door.x + 6) return false; if (f === 0 && plan.garage && k === 3 && line === W && a <= 32) return false; return true; };
        for (let s = a0; s <= a1; s++) {
          if (!free(s)) continue; let e = s; while (e < a1 && free(e + 1)) e++;
          const L = e - s + 1, [mx, mz] = cell((s + e) >> 1, o), roof = f > 0 && C(f - 1, mx, mz) && flat;
          const face = roof ? 'roof' : onX ? (line === 0 ? 'street' : line === D ? 'garden' : 'court') : line === 0 || line === W ? 'side' : 'court', view = face !== 'street' && face !== 'side';
          let q;   // [sill, height, width (0 — the whole stretch), pitch, flags]
          if (VIL_BLIND[r.type]) q = r.type === 'stairs' ? [f < F - 1 ? 10 : 4, 6, 5, 0] : [9, 3, 6, 0];
          else if (view) q = gl === 'open' && VIL_PUB[r.type] && f === 0 ? [0, 13, 0, 0, 'v'] : gl === 'arch' ? [0, 12, 5, r.type === 'corr' ? 8 : 9, 'a'] : [0, 13, 0, 0, 'g'];
          else if (gl === 'arch') q = [4, 7, 5, 12, 'a'];
          else if (face === 'street') q = f ? [4, 7, 0, 0] : gl === 'open' ? [5, 6, 8, 13] : [10, 3, 0, 0];
          else q = f ? [4, 7, Math.min(L, 18), 0] : gl === 'open' ? [5, 6, 8, 13] : [0, 13, 3, 12, 'g'];
          const [sill, h, w0, p, fg] = q, n = L < 4 ? 0 : !w0 ? 1 : p ? Math.max(1, Math.floor(L / p)) : 1, each = n ? Math.floor(L / n) : 0, ws = [];
          for (let i = 0; i < n; i++) { const w = w0 ? Math.min(w0, each) : L, a = s + i * each + ((each - w) >> 1), wn = { ax: onX ? 'x' : 'z', x: onX ? a : line, z: onX ? line : a, w, sill, h, o }; if (fg === 'a') wn.arch = 1; if (fg === 'g' || fg === 'a') wn.g = 1; if (fg === 'v') wn.v = 1; fl.wins.push(wn); ws.push(a); }
          // a glass door to the court, the garden or a roof terrace
          if (!door && n && (roof || (f === 0 && view)) && fg !== 'v' && L >= 7) { const a = w0 ? ws[ws.length >> 1] : s + ((L - 5) >> 1); plan.xd.push({ f, ax: onX ? 'x' : 'z', x: onX ? a : line, z: onX ? line : a }); door = 1; }
          s = e;
        }
      }
    }
  });
  // --- the score: no pencil-case rooms; the area ---
  for (const fl of floors) for (const r of fl.rooms) {
    const a = r.x1 - r.x0 - 1, b = r.z1 - r.z0 - 1; plan.area += a * b * .04;
    if (r.type !== 'corr' && r.type !== 'hall' && r.type !== 'stairs') { const ar = Math.max(a / b, b / a); if (ar > 2.2) plan.pen += (ar - 2.2) * .8; }
  }
  plan.area = Math.round(plan.area);
  return plan;
}

// the villa of a seed: the seed picks a parti that fits the size, then the rooms are sized to the target area
function villaPlan(P, seed, kind, type) {
  const V = HTYPES[type].vil, pt = V.pt || {}, R = RNG(seed ^ 0x7111a + kind * 977), tight = P.wings === 0;
  const fits = k => !tight && !(k === 'atrium' && (P.area ? P.area < 170 : P.beds < 3)) && !(k === 'court' && P.area && P.area < 110) && !(k === 'aitch' && P.area && P.area < 90);
  const order = VIL_PARTIS.filter(k => k !== 'bar' && fits(k) && pt[k]).map(k => [k, -Math.log(1 - R()) / pt[k]]).sort((a, b) => a[1] - b[1]).map(a => a[0]);   // a weighted shuffle
  if (!tight && pt.bar && (R() * (pt.bar + 6) < pt.bar || (P.area && P.area < 110 && P.floors === 1))) order.unshift('bar'); else order.push('bar');
  if (!tight) for (const k of VIL_PARTIS) if (!order.includes(k)) order.push(k);   // the last resort: any parti the rooms fit
  const gen = (am, nx) => {
    for (const parti of order) { let b = null; for (let i = 0, n = 0; i < 14 && n < 4; i++) { const p = villaTry(P, seed + i * 7919, type, am, nx, parti); if (p) { n++; if (!b || p.pen < b.pen) b = p; } } if (b) return b; }
    return null;
  };
  let best = null, am = [.84, 1, 1.2][P.size == null ? 1 : P.size], nx = P.extra || 0, err = 1e9;
  if (!P.area) { best = gen(am, nx); if (best) best.kind = kind; return best; }
  for (let it = 0; it < 7; it++) {
    const p = gen(am, nx); if (!p) { if (nx) { nx--; continue; } break; }
    const e = Math.abs(Math.log(p.area / P.area)); if (e < err) { err = e; best = p; } if (e < .07) break;
    const r = P.area / p.area;
    if (r > 1) { if (am < 1.4) am = Math.min(1.45, am * r); else nx += Math.max(1, Math.round((P.area - p.area) / 24)); }
    else if (nx) nx = Math.max(0, nx - Math.max(1, Math.round((p.area - P.area) / 24))); else if (am > .68) am = Math.max(.66, am * r); else break;
  }
  if (best) best.kind = kind;
  return best;
}

// builds the storeys, the roofs and the outdoor rooms of a villa plan into the lot (called from buildHouse, c — its tools and blocks)
function villaBody(c) {
  const { w, plan, P, K, R, hf, hp, hg, B, wallOf, ox, oz, bio, trim, inner, ceil, plinth, glass, stone, conc, rid, snowId, corrFl, stepId, rail, rough } = c;
  const V = plan.vil, { W, D, F } = plan, M = 8, GW = W + 1 + 2 * M, GD = D + 1 + 2 * M, q = (x, z) => (z + M) * GW + x + M, cov = [];
  for (let f = 0; f <= F; f++) { const a = new Uint8Array(GW * GD); if (f < F) for (const r of plan.floors[f].rooms) for (let z = r.z0; z <= r.z1; z++) a.fill(1, q(r.x0, z), q(r.x1, z) + 1); cov.push(a); }
  const C = (f, x, z) => f >= 0 && x >= -M && x <= W + M && z >= -M && z <= D + M && cov[f][q(x, z)] === 1;
  const lgm = new Uint8Array(GW * GD); for (const r of V.lg) for (let z = r.z0; z <= r.z1; z++) lgm.fill(1, q(r.x0, z), q(r.x1, z) + 1);
  const flat = plan.roof === 'flat', ov = Math.min(K.ov, 5), sl = Math.min(K.sl, 1), cap = K.cap || 12, wood = B(MAT.wood, '#a47b52'), frame = B(MAT.wood, K.fc || '#5a4632');
  let bedN = 0;
  for (let f = 0; f < F; f++) {
    const fy = GY + f * FH, fl = plan.floors[f], wf = wallOf(f), s = plan.stairs;
    const ext = (x, z) => { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!C(f, x + dx, z + dz)) return true; return false; };
    // the slab; where nothing stands below, its underside is a soffit
    for (let z = 0; z <= D; z++) for (let x = 0; x <= W; x++) if (C(f, x, z)) { hp(x, fy, z, f ? corrFl : ext(x, z) ? plinth : corrFl); if (f && !C(f - 1, x, z)) hp(x, fy - 1, z, trim); }
    for (const r of fl.rooms) { let d = ROOM[r.type].fl; if (r.type === 'bed') d = plan.bedFloors[bedN++ % plan.bedFloors.length]; hf(r.x0 + 1, fy, r.z0 + 1, r.x1 - 1, fy, r.z1 - 1, B(d[0], d[1])); }
    const a0 = s ? (s.flip ? s.x0 + 7 : s.x0 + 1) : 0, b0 = s ? (s.flip ? s.x0 + 1 : s.x0 + 7) : 0, mid = s ? s.x0 + 6 : 0, zs = s ? s.zs : 0;
    if (s && f > 0) { hf(a0, fy - 1, zs - 11, a0 + 4, fy, zs - 1, 0); hf(b0, fy - 1, zs - 11, b0 + 4, fy, zs - 1, 0); hf(b0, fy, zs - 12, b0 + 4, fy, zs - 12, 0); hf(mid, fy - 1, zs - 5, mid, fy, zs - 1, 0); }
    // walls one block thick: the facade material where the wall meets the open air, plaster between rooms; the street wall of the hall is rough stone
    for (const r of fl.rooms) {
      for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) if (x === r.x0 || x === r.x1 || z === r.z0 || z === r.z1) hf(x, fy + 1, z, x, fy + 14, z, !ext(x, z) ? inner : f === 0 && r.type === 'hall' && z === 0 ? rough : wf);
      hf(r.x0 + 1, fy + 14, r.z0 + 1, r.x1 - 1, fy + 14, r.z1 - 1, ceil);
    }
    for (const d of fl.doors) d.ax === 'x' ? hf(d.x, fy + 1, d.z, d.x + d.w - 1, fy + d.h, d.z, 0) : hf(d.x, fy + 1, d.z, d.x, fy + d.h, d.z + d.w - 1, 0);
    if (f === 0) hf(plan.door.x, fy + 1, 0, plan.door.x + 4, fy + plan.door.h, 0, 0);
    for (const n of fl.wins) {
      const onX = n.ax === 'x', y0 = fy + 1 + n.sill, y1 = y0 + n.h - 1, at = (a, y, id) => onX ? hp(n.x + a, y, n.z, id) : hp(n.x, y, n.z + a, id), k = Math.max(1, Math.round(n.w / 8));
      for (let a = 0; a < n.w; a++) {
        const bar = n.w >= 12 && a > 0 && a < n.w - 1 && Math.round(Math.round(a * k / n.w) * n.w / k) === a;   // mullions of a glass wall, posts of an open one
        for (let y = y0; y <= y1; y++) at(a, y, n.v ? (bar ? frame : 0) : bar && n.g ? trim : glass);
        if (!n.g && !n.v) { at(a, y0 - 1, trim); if (y1 + 1 <= fy + 13) at(a, y1 + 1, trim); }
      }
      if (n.arch) { at(0, y1, wf); at(n.w - 1, y1, wf); }
    }
    for (const d of plan.xd) if (d.f === f) d.ax === 'x' ? hf(d.x, fy + 1, d.z, d.x + 4, fy + 11, d.z, 0) : hf(d.x, fy + 1, d.z, d.x, fy + 11, d.z + 4, 0);
    if (s && f < F - 1) {   // two flights with a landing
      for (let k = 1; k <= 6; k++) hf(a0, fy + Math.max(1, k - 1), zs - 12 + k, a0 + 4, fy + k, zs - 12 + k, stepId);
      hf(s.x0 + 1, fy + 6, zs - 5, s.x0 + 11, fy + 7, zs - 1, stepId);
      for (let k = 8; k <= 14; k++) hf(b0, fy + k - 1, zs + 2 - k, b0 + 4, fy + k, zs + 2 - k, stepId);
      hf(mid, fy + 1, zs - 11, mid, fy + 19, zs - 6, inner);
    }
    if (s && f === F - 1 && f > 0) { for (let x = a0; x <= a0 + 4; x += 2) hf(x, fy + 1, zs - 12, x, fy + 4, zs - 12, rail); hf(a0, fy + 4, zs - 12, a0 + 4, fy + 4, zs - 12, rail); }
    // --- the roof of everything that has no storey above ---
    const ry = fy + FH, top = (x, z) => (C(f, x, z) || (f === 0 && lgm[q(x, z)])) && !C(f + 1, x, z);
    if (flat) {
      // a thin slab that runs out over the walls; under a higher storey it is a terrace with a deck and a glass rail
      for (let z = -ov; z <= D + ov; z++) for (let x = -ov; x <= W + ov; x++) {
        if (C(f + 1, x, z)) continue;
        if (top(x, z)) {
          const terr = f < F - 1 && C(f, x, z); hp(x, ry, z, terr ? wood : conc); if (bio === 1) hp(x, ry + 1, z, snowId);
          if (terr && !(top(x - 1, z) && top(x + 1, z) && top(x, z - 1) && top(x, z + 1)) && !C(f + 1, x - 1, z) && !C(f + 1, x + 1, z) && !C(f + 1, x, z - 1) && !C(f + 1, x, z + 1)) hf(x, ry + 1, z, x, ry + 4, z, glass);
        } else { let near = false; for (let dz = -ov; dz <= ov && !near; dz++) for (let dx = -ov; dx <= ov; dx++) if (top(x + dx, z + dz)) { near = true; break; } if (near) hp(x, ry, z, trim); }
      }
    } else {
      // a hip over every bar; where bars meet the higher roof wins
      const H = new Int8Array(GW * GD).fill(-1);
      for (const b of V.bars[f]) for (let z = Math.max(-M, b.z0 - ov); z <= Math.min(D + M, b.z1 + ov); z++) for (let x = Math.max(-M, b.x0 - ov); x <= Math.min(W + M, b.x1 + ov); x++) {
        if (C(f + 1, x, z)) continue; const h = Math.min(cap, Math.floor(Math.min(x - b.x0 + ov, b.x1 + ov - x, z - b.z0 + ov, b.z1 + ov - z) * sl)); if (h > H[q(x, z)]) H[q(x, z)] = h;
      }
      for (let z = -M; z <= D + M; z++) for (let x = -M; x <= W + M; x++) { const h = H[q(x, z)]; if (h < 0) continue; hf(x, ry + Math.max(0, h - 1), z, x, ry + h, z, rid); if (bio === 1) hp(x, ry + h + 1, z, snowId); }
    }
  }
  // --- pilotis: posts under the corners and the long edges of a storey that hangs in the air ---
  if (V.pil || !flat) for (let f = 1; f < F; f++) for (const b of V.bars[f]) {
    const pts = [], nx = Math.max(1, Math.round((b.x1 - b.x0) / 12)), nz = Math.max(1, Math.round((b.z1 - b.z0) / 12));
    for (let i = 0; i <= nx; i++) { const x = b.x0 + Math.round(i * (b.x1 - b.x0) / nx); pts.push([x, b.z0], [x, b.z1]); }
    for (let i = 1; i < nz; i++) { const z = b.z0 + Math.round(i * (b.z1 - b.z0) / nz); pts.push([b.x0, z], [b.x1, z]); }
    for (const [x, z] of pts) { if (C(f - 1, x, z) || !C(f, x, z)) continue; let ff = f - 1; while (ff >= 0 && !C(ff, x, z)) ff--; hf(x, GY + (ff + 1) * FH + (ff < 0 ? 0 : 1), z, x, GY + f * FH - 2, z, flat ? trim : frame); }
  }
  // --- outdoor rooms: paving, decks, water, a tree, the pool; the ground under a hanging storey is paved ---
  const open = (x, z) => x >= 0 && x <= W && z >= 0 && z <= D && !C(0, x, z), tile = B(MAT.tile, '#d9c9a8'), wat = B(MAT.water, '#3fb6e0');
  for (let z = 0; z <= D; z++) for (let x = 0; x <= W; x++) if (open(x, z)) { let up = lgm[q(x, z)]; for (let f = 1; f < F && !up; f++) up = C(f, x, z); if (up) hp(x, GY, z, stone); }
  for (const o of V.out) {
    if (o.k === 'pave' || o.k === 'deck') { const id = o.k === 'deck' ? wood : tile; for (let z = o.z0; z <= o.z1; z++) for (let x = o.x0; x <= o.x1; x++) if (open(x, z) && !lgm[q(x, z)]) hp(x, GY, z, id); }
    else if (o.k === 'water') { if (o.x1 - o.x0 < 2 || o.z1 - o.z0 < 2) continue; hf(o.x0 - 1, GY - 2, o.z0 - 1, o.x1 + 1, GY, o.z1 + 1, stone); hf(o.x0, GY - 1, o.z0, o.x1, GY - 1, o.z1, wat); hf(o.x0, GY, o.z0, o.x1, GY, o.z1, 0); }
    else if (o.k === 'tree' && open(o.x0, o.z0) && (P.gl | 0) >= 1 && bio !== 2 && bio !== 3 && bio !== 6) { hf(o.x0 - 2, GY, o.z0 - 2, o.x0 + 3, GY, o.z0 + 3, 0); const k = R.pick(bio === 1 ? ['spruce', 'fir'] : bio === 5 ? ['sakura', 'jmaple', 'bpine'] : bio === 4 ? ['maple', 'jmaple'] : ['jmaple', 'birch', 'sakura', 'maple', 'apple', 'bpine']); lotPlant(w, { x: ox + o.x0, z: oz + o.z0, y: GY, H: Math.min(SP[k].H[1], R.int(12, 26)), sp: k, seed: (R() * 1e9) | 0, b: bio, lot: 1 }, null); }
    else if (o.k === 'tree' && open(o.x0, o.z0)) { hf(o.x0 - 2, GY, o.z0 - 2, o.x0 + 3, GY, o.z0 + 3, 0); growTree(w, R, ox + o.x0, oz + o.z0, R.pick(bio === 1 ? ['pine'] : bio === 2 || bio === 3 || bio === 6 ? ['palm'] : bio === 5 ? ['sakura'] : bio === 4 ? ['maple'] : K.small || ['oak', 'birch', 'sakura', 'maple'])); }
  }
  if (V.pool) {
    const { x0, z0, x1, z1 } = V.pool, pt = B(MAT.tile, '#8fd3e8'), cop = B(MAT.stone, '#d9d2c4');
    hf(x0 - 2, GY, z0 - 2, x1 + 2, GY, z1 + 2, cop); hf(x0 - 1, GY - 8, z0 - 1, x1 + 1, GY - 1, z1 + 1, pt); hf(x0, GY - 7, z0, x1, GY - 1, z1, wat); hf(x0, GY, z0, x1, GY, z1, 0);
    for (let k = 1; k <= 6; k++) hf(x0 + k - 1, GY - 7, z0, x0 + k - 1, GY - 1 - k, z0 + 4, pt);
  }
  // loggias: a paved walk under the roof, posts (or arches) along its open sides
  for (const r of V.lg) {
    const arch = K.vil.log === 'arch', pc = arch ? wallOf(0) : flat ? trim : frame, edge = [];
    for (let x = r.x0; x <= r.x1; x++) for (const z of [r.z0, r.z1]) if (!C(0, x, z) && open(x, z + (z === r.z0 ? -1 : 1)) && !lgm[q(x, z + (z === r.z0 ? -1 : 1))]) edge.push([x, z, x - r.x0, r.x1 - r.x0]);
    for (let z = r.z0; z <= r.z1; z++) for (const x of [r.x0, r.x1]) if (!C(0, x, z) && open(x + (x === r.x0 ? -1 : 1), z) && !lgm[q(x + (x === r.x0 ? -1 : 1), z)]) edge.push([x, z, z - r.z0, r.z1 - r.z0]);
    for (const [x, z, a, L] of edge) {
      const n = Math.max(1, Math.round(L / 8)), i = Math.round(a * n / L), d = Math.abs(a - Math.round(i * L / n));   // d — distance to the nearest post
      hp(x, GY + 14, z, pc); if (d === 0) hf(x, GY + 1, z, x, GY + 13, z, pc); else if (arch && d <= 2) hf(x, GY + 11 + d, z, x, GY + 13, z, pc);
    }
  }
}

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
//
// THE BOLD MOVES (houses made since GENV.gh 1; a type asks for them with vil.bold, the roof has to be flat). The villas of the sales brochures are
// the same carpet of bars with a few loud gestures on top, and every gesture is a rule of its own that the seed switches on apart from the others:
//   cross  — a parti: the upper storey is a box turned across the ground bar; it starts at the street and flies out over the terrace and the pool
//   dh     — the living room is two storeys high behind one sheet of glass; the upper bar stops where it begins
//   frame  — a white picture frame with rounded corners around the garden face of the top box: its floor is a balcony, its sides and top shade the glass
//   fins   — a screen of vertical fins in front of the street face;  ov, round — deep roof slabs with rounded corners
//   deck   — the stairs go on to the roof: a glass headhouse, a deck behind a glass rail, a pergola
//   thru   — the pool of an H runs under the glazed link from court to court, the link gets a glass floor
//   sunk   — a sunken sitting court with a fire; beside a pool their common wall is glass and the water stands flush with its top
// plan.vil.b holds what was drawn: { ov, round, fins, deck, frame: { f, x0, z0, x1, z1, fs, p }, dh: rect, sunk: rect }.
const VIL_OPEN = { living: 1, dining: 1, kitchen: 1, hall: 1, corr: 1 }, VIL_PUB = { living: 1, dining: 1, kitchen: 1 }, VIL_BLIND = { bath: 1, wc: 1, storage: 1, laundry: 1, wardrobe: 1, stairs: 1 };
const VIL_PARTIS = ['bar', 'ell', 'court', 'aitch', 'atrium'], VIL_BOLD = ['bar', 'ell', 'court', 'aitch', 'atrium', 'cross'], VIL_MAXW = { wc: 10, bath: 15, storage: 14, laundry: 14, wardrobe: 16 };

// one attempt: am — the room area multiplier, nx — extra rooms; null when the rooms do not fit the parti
function villaTry(P, seed, type, am, nx, parti) {
  const K = HTYPES[type], V = K.vil, R = RNG(seed), F = P.floors, M = houseM(P), k = M.k, sc = v => Math.round(v * k), g = M.g, tight = P.wings === 0, sO = stairOf(M.fh, M.st || 1);   // M — the interior metrics (40_house.js)
  am *= k * k;
  // the bold moves draw from a stream of their own, so the calm rules below draw what they always drew
  const bold = (P.gh | 0) >= 1 && V.bold && !tight && (ROOFS[P.roof] ? P.roof : K.roofs[0]) === 'flat', Rb = RNG((seed ^ 0x5b01d) >>> 0), cross = parti === 'cross';
  const lo = (P.gh | 0) < 3, pc = (a, b) => lo ? a : b;   // since GENV.gh 3 every move comes up more often (the same draws, other odds: older houses stay as they were)
  const bd = bold ? { ov: Rb.int(4, 7), round: Rb.chance(pc(.6, .7)), fins: Rb.chance(pc(.45, .55)), frame: Rb.chance(pc(.6, .8)), deck: F > 1 && Rb.chance(pc(.45, .6)), dh: F > 1 && Rb.chance(pc(.5, .6)), sunk: Rb.chance(pc(.4, .55)), thru: Rb.chance(pc(.7, .85)) } : null;
  if (cross && (!bold || F !== 2)) return null;
  // GU — a Gulf villa (GENV.gh 9, the trait vil.gulf): crisp corners and a thin cornice, a mashrabiya screen on the street face, no double-height
  // living room (the day rooms run hall – living – dining – kitchen and the maid's room comes after the kitchen)
  const GU = !!V.gulf && (P.gh | 0) >= 9; if (GU && bd) Object.assign(bd, { ov: 1, round: false, fins: true, dh: false });
  const dR = Math.max(clamp(Math.round(R.int(19, 23) * Math.sqrt(am)), sc(17), sc(27)), F > 1 && M.st ? sO.sd : 0), Df = g + dR + 1, dW = clamp(Math.round(R.int(17, 20) * Math.sqrt(am)), sc(16), sc(24)), Dw = g + dW + 1;
  const S = (type, a0, a1, minW, o) => Object.assign({ type, area: Math.round(R.int(a0, a1) * am), minW: sc(minW), maxW: sc(VIL_MAXW[type] || 40) }, o);
  // --- the programme: day rooms, night units (a bedroom with its bathroom), service rooms, spare rooms ---
  const day = [S('living', 620, 800, 16, { full: 1 }), S('dining', 280, 360, 12, { full: 1 }), S('kitchen', 340, 450, 13, { full: 1 })];
  if (R.chance(.5) && !GU) day.reverse();   // the living room next to the hall, or at the far end with glass on three sides
  const dhOn = bd && bd.dh && (parti === 'bar' || parti === 'ell' || parti === 'court'); if (dhOn) day.sort((a, b) => (a.type === 'living') - (b.type === 'living'));   // a double-height living room stands at the far end
  const units = [];
  for (let i = 0, b = P.baths; i < P.beds; i++) { const u = [i ? S('bed', 280, 350, 13) : S('bed', 380, 470, 14)]; if (b > 0 && (i === 0 || P.beds - i <= b)) { u.push(S('bath', 150, 200, 9)); b--; } units.push(u); }
  const serv = [S('wc', 70, 95, 6)], sv = R.pick(['storage', 'laundry']); serv.push(S(GU ? 'storage' : sv, 90, 130, 7));   // a Gulf villa has its laundry by the maid's room
  // a Gulf villa: the majlis behind its own little hall (the guests' door) next to the entrance hall; the maid's room with a shower behind the kitchen
  const maj = GU ? [S('majlis', 430, 540, 17)] : [], maid = GU ? [S('laundry', 90, 120, 7), S('maid', 170, 210, 13), S('bath', 110, 130, 10)] : [];
  const spare = R.shuffle(['office', 'play', 'gym', 'wardrobe', 'office', 'play', 'storage', 'gym', 'laundry']);
  const ex = o => { const t = spare.pop() || 'storage', small = t === 'storage' || t === 'laundry' || t === 'wardrobe'; return S(t, small ? 120 : 240, small ? 180 : 340, small ? 7 : 11, o); };
  const ups = []; let priv = units;
  if (F > 1) {
    priv = []; for (let f = 1; f < F; f++) ups.push([]);
    units.forEach((u, i) => ups[F === 3 && i === 0 ? 1 : 0].push(u));   // of three storeys the top one is the master suite
    for (const u of ups) while (u.reduce((a, b) => a + b.length, 0) < 2) u.push([ex()]);
  }
  // the crossing box holds three rooms along its glass side and two bathrooms behind the stairs; what does not fit lives downstairs
  const east = [], west = [];
  if (cross) { for (const u of ups[0]) for (const r of u) { if (r.type === 'bath' ? west.length < 2 : east.length < 3) (r.type === 'bath' ? west : east).push(r); else priv.push([r]); } east.reverse(); west.push(S(R.pick(['office', 'play', 'gym']), 200, 300, 11)); ups.length = 0; }   // a study at the tip closes the row of bathrooms
  for (let i = 0; i < nx; i++) priv.push([ex()]);
  const count = us => us.reduce((a, u) => a + u.length, 0), need = n => { while (count(priv) < n) priv.push([ex()]); };
  const halves = us => { const a = [], b = []; for (const u of us) (a.length <= b.length ? a : b).push(...u); return [a, b]; };
  const hall = { type: 'hall', fix: sc(9), full: 1, minW: sc(9), area: 0 }, HM = [hall, ...maj], st = F > 1 ? [{ type: 'stairs', fix: 11, minW: 11, area: 0 }] : [], corner = () => ({ type: 'corr', fix: M.cw, full: 1, minW: M.cw, area: 0 });
  // --- the parti: which rooms stand in which bar. A slot that is not `full` stands behind the gallery ---
  let front, wingL = null, wingR = null, back = null;
  // the maid's rooms follow the kitchen: at the end of its bar, or (a court) at the head of the wing that starts behind the kitchen
  if (parti === 'bar' || cross) front = [...[].concat(...priv).reverse(), ...serv, ...st, ...HM, ...day, ...maid];
  else if (parti === 'ell') { need(2); wingL = [].concat(...priv); front = [corner(), ...serv, ...st, ...HM, ...day, ...maid]; }
  else if (parti === 'court' && GU) { if (F > 1) priv.unshift([S('bed', 280, 350, 13), S('bath', 150, 200, 9)]); need(2); wingL = [].concat(...priv); wingR = [...day, ...maid]; front = [corner(), ...serv, ...st, ...HM, corner()]; }   // the family's day rooms make a wing of their own along the court, the bedrooms the other one: nobody crosses the living room to bed
  else if (parti === 'court') { need(4); [wingL, wingR] = halves(priv); front = [corner(), ...serv, ...st, ...HM, ...day]; }
  else if (parti === 'aitch') { const [a, b] = halves(priv); front = [...a, ...serv, ...st, ...HM, ...b]; back = [...day, ...maid]; }
  else { need(4); [wingL, wingR] = halves(priv); front = [corner(), ...serv, ...st, ...HM, corner()]; back = [...day, ...maid]; }
  // widths: the natural one follows the area, then a bar is stretched or squeezed to the length the parti needs
  const len = sl => sl.reduce((a, s) => a + s.w + 1, 0), natW = (s, dep) => s.fix || clamp(Math.round(s.area / (s.full ? dep : dep - g)), s.minW, s.maxW);
  const nat = (sl, dep) => { for (const s of sl) s.w = natW(s, dep); return len(sl); };
  const fit = (sl, L, dep, at, full) => {
    while (at != null && L - len(sl) >= sc(16)) { const s = full ? S(R.pick(['office', 'play', 'gym']), 420, 560, 14, { full: 1 }) : ex(); s.w = natW(s, dep); sl.splice(at < 0 ? sl.length + at + 1 : at, 0, s); }   // a bar much longer than its rooms gets one more room
    let free = L - len(sl); const fl = sl.filter(s => !s.fix);
    for (; free > 0; free--) { let b = null; for (const s of fl) if (s.w < s.maxW && (!b || s.area / s.w > b.area / b.w)) b = s; if (!b) return false; b.w++; }
    for (; free < 0; free++) { let b = null; for (const s of fl) if (s.w > s.minW && (!b || s.area / s.w < b.area / b.w)) b = s; if (!b) return false; b.w--; }
    return true;
  };
  const depF = Df - 1, depW = Dw - 1; let Wg = nat(front, depF), Lw = 0;
  if (wingL) Lw = nat(wingL, depW); if (wingR) Lw = Math.max(Lw, nat(wingR, depW)); if (back) Wg = Math.max(Wg, nat(back, depF));
  if (parti === 'court' || parti === 'atrium') { Lw = Math.max(Lw, sc(parti === 'atrium' ? 32 : 28)); Wg = Math.max(Wg, 2 * Dw + Math.max(sc(32), Math.round(Lw * .62))); }   // a court is never a slot between two long wings else if (parti === 'ell') { Wg = Math.max(Wg, Dw + sc(38)); Lw = Math.max(Lw, sc(24)); }
  const fi = front.findIndex(s => s.type === 'stairs' || s.type === 'hall');
  const LwL = GU && parti === 'court' ? Math.max(sc(24), len(wingL)) : Lw;   // a Gulf court: the wing of the bedrooms keeps its own length (a U with arms of two lengths)
  if (!fit(front, Wg, depF, fi) || (back && !fit(back, Wg, depF, -1, 1)) || (wingL && !fit(wingL, LwL, depW, -1)) || (wingR && !fit(wingR, Lw, depW, -1))) return null;
  let Lz = 0;   // the length of the crossing box: its rooms in a row, never less than a flight of 6 m over the garden
  if (cross) { const lo = Df + Math.max(sc(R.int(30, 38)), west.reduce((a, s) => a + s.minW + 1, 0)); Lz = clamp(Math.max(nat(east, depW), lo), lo, Df + sc(48)); nat(west, g + 11); if (!fit(east, Lz, depW, 0) || !fit(west, Lz - Df, g + 11, -1)) return null; }
  let xs = -1, hx = 0, dx0 = 0, dx1 = 0; { let x = 0; for (const s of front) { if (s.type === 'stairs') xs = x; if (s.type === 'hall') hx = x; if (VIL_PUB[s.type]) { if (!dx1) dx0 = x; dx1 = x + s.w + 1; } x += s.w + 1; } }
  // --- upper storeys: one bar over the front bar, anchored at the stairs; rooms go to the side that has more room left ---
  const cz = !cross && F > 1 && !tight && R.chance(V.cant == null ? .5 : V.cant) ? R.int(8, 12) : 0, fly = parti === 'bar' && !tight ? 18 : 0, upl = [];
  const stack = hi => {   // hi — where the upper bars have to stop on the side of the day rooms
    upl.length = 0;
    for (const us of ups) {
      const L = [], Rr = [], lo = -fly, dep = Df + cz - 1; let wl = 0, wr = 0;
      const put = u => { const wu = nat(u, dep), a = xs - lo - wl, b = hi - xs - 12 - wr; if (wu > Math.max(a, b)) return false; if (a >= b) { L.unshift(...u); wl += wu; } else { Rr.push(...u); wr += wu; } return true; };
      for (const u of us) if (!put(u)) for (const r of u) if (!put([r])) return false;   // a unit that fits neither side is split
      if (hi < Wg && Rr.length && hi - xs - 12 - len(Rr) < sc(16)) fit(Rr, hi - xs - 12, dep);   // no slot of a roof between the bar and a double-height room
      upl.push({ L, Rr });
    }
    // a storey never hangs over the one below it: the lower one is stretched (or gets a room) to carry it
    for (let i = upl.length - 2; i >= 0; i--) for (const k of ['L', 'Rr']) {
      const a = upl[i][k], need = len(upl[i + 1][k]), dep = Df + cz - 1; if (len(a) >= need) continue;
      if (!a.length) { const r = ex(); r.w = natW(r, dep); a.push(r); }
      if (len(a) < need && !fit(a, need, dep)) return false;
    }
    return true;
  };
  // a double-height living room: the upper bars end at its wall; when the rooms do not fit beside it, the house keeps its ordinary section
  let lx0 = 0, lx1 = 0; { let x = 0; for (const s of front) { if (s.type === 'living') { lx0 = x; lx1 = x + s.w + 1; } x += s.w + 1; } }
  let dh = !!dhOn && ups.length > 0 && lx0 > xs + 12 && stack(lx0);
  if (!dh && !stack(Wg + fly)) return null;
  for (const u of upl) { u.x0 = xs - len(u.L); u.slots = [...u.L, st[0], ...u.Rr]; }
  const sh = upl.length ? Math.max(0, -upl[0].x0) : 0, gx1 = sh + Wg; let W = Math.max(gx1, upl.length ? upl[0].x0 + len(upl[0].slots) + sh : 0, cross ? xs + 12 + Dw : 0);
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
  let box = null;
  if (cross) {   // the crossing box: a landing over the gallery, a spine along the stairs, the rooms on its glass side, the bathrooms behind the stairs
    const rs = floors[1].rooms, x0 = xs, xa = xs + 12, xb = xa + g, x1 = xs + 12 + Dw, land = { type: 'corr', x0, x1: xa, z0: 0, z1: g }, spine = { type: 'corr', x0: xa, x1: xb, z0: 0, z1: Lz }; let u = 0;
    rs.push(land, { type: 'stairs', x0, x1: xa, z0: g, z1: Df, gal: land }, spine);
    for (const s of east) { rs.push({ type: s.type, x0: xb, x1, z0: u, z1: u + s.w + 1, gal: spine }); u += s.w + 1; }
    u = Df; for (const s of west) { rs.push({ type: s.type, x0, x1: xa, z0: u, z1: u + s.w + 1, gal: spine }); u += s.w + 1; }
    box = { x0, x1, z0: 0, z1: Lz, fs: 'x1' }; bars[1].push(box);
  }
  let D = Df + cz, pool = null, deck = 0;
  const zone = (k, x0, z0, x1, z1) => out.push({ k, x0, z0, x1, z1 });
  const mkPool = (x0, z0, x1, z1) => {   // a pool inside a free rectangle, a walk of a metre and more around it
    const pw = Math.min(x1 - x0 - 10, R.int(34, 46)), pd = Math.min(z1 - z0 - 9, R.int(16, 24)); if (pw < 20 || pd < 11) return false;
    const px = x0 + 5 + R.int(0, x1 - x0 - 10 - pw), pz = z0 + 5; pool = { x0: px, z0: pz, x1: px + pw - 1, z1: pz + pd - 1 }; deck = 1; return true;
  };
  const tree = (x, z) => { if (P.trees) zone('tree', x, z, x, z); };
  const logg = (x0, z0, x1, z1) => { if (V.log && x1 - x0 >= 10 && z1 - z0 >= 5) { lg.push({ x0, z0, x1, z1 }); bars[0].push({ x0, z0, x1, z1 }); return 1; } return 0; };
  const lgd = V.log ? 6 : 0;
  if (cross) {
    D = Math.max(D, Lz);
    if (P.pool) {   // the pool runs under the flying box and out into the sun, to the side that has more room
      const pw = R.int(46, 58), pd = R.int(18, 24), left = box.x0 + 16 - pw >= 6 && box.x0 > W - box.x1, px0 = left ? box.x0 + 16 - pw : box.x1 - 16;
      pool = { x0: px0, z0: Df + 7, x1: px0 + pw - 1, z1: Df + 6 + pd }; deck = 1; W = Math.max(W, pool.x1 + 6); D = Math.max(D, pool.z1 + 6);
      zone('deck', Math.max(1, Math.min(pool.x0, box.x0) - 4), Df + 1, Math.min(W - 1, Math.max(pool.x1, box.x1) + 4), D - 1);
    } else { D = Math.max(D, Lz + 5); zone('pave', Math.max(1, box.x0 - 5), Df + 1, Math.min(W - 1, box.x1 + 5), D - 1); if (box.x0 >= 14) tree(box.x0 - 8, Df + 12); else if (W - box.x1 >= 14) tree(box.x1 + 8, Df + 12); }
  } else if (parti === 'bar') {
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
    let Ll = R.int(16, 24); const x0 = sh + hx, lw = hall.fix + 1, tp = bd && bd.thru && P.pool ? { x0: Math.max(sh + 5, x0 - 26), z0: Df + 6, x1: Math.min(gx1 - 5, x0 + lw + 26), z1: 0 } : null;   // lw — the link is as wide as the hall
    const thru = tp && x0 - tp.x0 >= 9 && tp.x1 - x0 - lw >= 9; if (thru) { Ll = Math.max(Ll, 27); tp.z1 = Df + Ll - 6; }   // the pool runs through the house under the link
    floors[0].rooms.push({ type: 'corr', x0, x1: x0 + lw, z0: Df, z1: Df + Ll }); bars[0].push({ x0, x1: x0 + lw, z0: Df, z1: Df + Ll });
    emit(0, back, sh, Df + Ll, Df + Ll + Df, 'x', -1); D = Df + Ll + Df;
    if (thru) { pool = tp; deck = 1; zone('deck', sh + 1, Df + 1, gx1 - 1, Df + Ll - 1); }
    else {
      if (x0 - sh >= 14) { zone('pave', sh + 1, Df + 1, x0 - 1, Df + Ll - 1); tree(sh + ((x0 - sh) >> 1), Df + (Ll >> 1)); }
      if (gx1 - x0 - lw >= 14) { zone('pave', x0 + lw + 1, Df + 1, gx1 - 1, Df + Ll - 1); zone('water', x0 + lw + 4, Df + 4, gx1 - 4, Df + Ll - 4); }
    }
  } else {
    emit(0, wingL, Df, sh, sh + Dw, 'z', -1); emit(0, wingR, Df, gx1 - Dw, gx1, 'z', 1); emit(0, back, sh, Df + Lw, Df + Lw + Df, 'x', -1); D = Df + Lw + Df;
    const x0 = sh + Dw, x1 = gx1 - Dw, z1 = Df + Lw;
    zone('pave', x0 + 1, Df + 1, x1 - 1, z1 - 1); logg(x0, Df, x1, Df + lgd); logg(x0, z1 - lgd, x1, z1);
    zone('water', x0 + 10, Df + lgd + 5, x0 + 14, z1 - lgd - 5); tree(x1 - 11, (Df + z1) >> 1);
  }
  // a sunken sitting court: beyond the pool (they share a glass wall), or under the flying box, or at the end of the terrace
  let sunk = null;
  if (bd && bd.sunk && (parti === 'bar' || cross)) {
    // beside a pool it lies at the far end of the long side: the loungers and the parasol stand at the near end (45_furnish.js)
    const c = cross ? (box.x0 + box.x1) >> 1 : sh + ((dx0 + dx1) >> 1), sw = Math.min(Rb.int(18, 24), pool ? pool.x1 - pool.x0 - 25 : W - 8), z0 = pool ? pool.z1 + 2 : Df + (cross ? 9 : 12);
    if (sw >= 14) {
      const x0 = clamp(c - (sw >> 1), 4, W - 3 - sw);
      sunk = { x0, z0, x1: x0 + sw - 1, z1: z0 + 12, gl: pool ? 1 : 0 }; D = Math.max(D, sunk.z1 + 5);
      if (!pool && !cross) { deck = 1; zone('deck', sh + dx0 - 2, Df + 1, sh + dx1 + 2, z0 - 2); }
    }
  }
  if (W > (P.maxZ ? 108 : sc(132)) || D > (P.maxZ ? 108 : sc(126)) || (tight && W > sc(88))) return null;
  const vil = { parti, out, lg, bars, pool, deck, cz, pil: !cross && R.chance(V.pil == null ? .6 : V.pil) };
  const dhr = dh ? { x0: sh + lx0, z0: 0, x1: sh + lx1, z1: Df } : null;
  if (bd) vil.b = { ov: bd.ov, round: bd.round ? 1 : 0, fins: bd.fins ? 1 : 0, deck: bd.deck ? 1 : 0, frame: null, dh: dhr, sunk };
  // mirror along x for variety
  if (R.chance(.5)) {
    const mx = o => { const a = W - o.x1, b = W - o.x0; o.x0 = a; o.x1 = b; };
    for (const fl of floors) fl.rooms.forEach(mx); bars.forEach(bs => bs.forEach(mx)); out.forEach(mx); lg.forEach(mx); if (pool) mx(pool); if (sunk) mx(sunk); if (dhr) mx(dhr); if (box) box.fs = 'x0'; if (xs >= 0) xs = W - (xs + sh) - 12 - sh;
  }
  if (sunk) { if (pool) { const sw = sunk.x1 - sunk.x0; sunk.x1 = pool.x1 - 1; sunk.x0 = sunk.x1 - sw; } zone('pave', sunk.x0 - 4, sunk.z0 - (pool ? 0 : 3), sunk.x1 + 4, sunk.z1 + 4); }
  const plan = { seed, kind: 0, W, D, F, zf: g, zc: g, floors, cabin: false, stairs: F > 1 ? { x0: xs + sh, flip: R.chance(.5), zs: Df } : null, garage: !!P.garage, wings: [], wl: 0, wr: 0, wb: 0, gdoor: null, xd: [], vil, pen: 0, area: 0 };
  // --- doors: a room opens to its gallery, the open rooms flow into each other, and whatever is still cut off gets a door to a neighbour ---
  const share = (a, b) => {   // the wall two rooms share: [axis of the wall, its line, first and last free cell]
    if (a.x1 === b.x0 || b.x1 === a.x0) { const s = Math.max(a.z0, b.z0) + 1, e = Math.min(a.z1, b.z1) - 1; if (e - s >= 4) return ['z', a.x1 === b.x0 ? a.x1 : a.x0, s, e]; }
    if (a.z1 === b.z0 || b.z1 === a.z0) { const s = Math.max(a.x0, b.x0) + 1, e = Math.min(a.x1, b.x1) - 1; if (e - s >= 4) return ['x', a.z1 === b.z0 ? a.z1 : a.z0, s, e]; }
    return null;
  };
  let ok = true;
  // the little hall of the majlis: a door (not an open wall) to the day rooms of the family, so the guests stay in their part of the house
  const mg = GU ? (floors[0].rooms.find(r => r.type === 'majlis') || {}).gal : null; if (mg) mg.maj = 1;
  floors.forEach((fl, f) => {
    const rs = fl.rooms, n = rs.length, adj = rs.map(() => []);
    const link = (i, j, w, far) => {   // w: 0 — a door, -1 — an open plan (the wall is all but gone), else the width of an opening
      const s = share(rs[i], rs[j]); if (!s) return false; const dw = Math.min(M.dw, s[3] - s[2] + 1), L = s[3] - s[2] + 1, ww = w < 0 ? Math.max(5, L - 4) : w ? Math.min(L, w) : dw, a = w ? s[2] + ((L - ww) >> 1) : L < dw + 3 ? s[2] + ((L - dw) >> 1) : far ? s[3] - dw : s[2] + 1;
      fl.doors.push(s[0] === 'x' ? { ax: 'x', x: a, z: s[1], w: ww, h: w ? M.fh - 2 : M.dh } : { ax: 'z', x: s[1], z: a, w: ww, h: w ? M.fh - 2 : M.dh }); adj[i].push(j); adj[j].push(i); return true;
    };
    for (let i = 0; i < n; i++) {
      const a = rs[i]; if (a.gal) link(i, rs.indexOf(a.gal), a.type === 'stairs' ? 99 : 0, R.chance(.5));
      for (let j = i + 1; j < n; j++) { const b = rs[j]; if (VIL_OPEN[a.type] && VIL_OPEN[b.type]) link(i, j, VIL_PUB[a.type] && VIL_PUB[b.type] ? -1 : (a.maj && VIL_PUB[b.type]) || (b.maj && VIL_PUB[a.type]) ? 0 : a.type === 'corr' || b.type === 'corr' ? 99 : 14); }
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
    // the maid's shower opens to her room
    const mi = GU ? rs.findIndex(r => r.type === 'maid') : -1, si = mi < 0 ? -1 : rs.findIndex(r => r.type === 'bath' && r.gal === rs[mi].gal && share(r, rs[mi]));
    if (si >= 0 && !adj[si].includes(mi)) link(si, mi, 0, true);
  });
  if (!ok) return null;
  const hl = floors[0].rooms.find(r => r.type === 'hall'); plan.door = { x: hl.x0 + 3, w: M.dw, h: M.dh }; if (k !== 1) plan.hm = M;
  // the guests' door: in the street wall of the majlis hall, a solid door like the front door (gd marks it among the doors to the outside)
  if (mg && mg.z0 === 0 && mg.x1 - mg.x0 >= M.dw + 4) { plan.xd.push({ f: 0, ax: 'x', x: mg.x0 + ((mg.x1 - mg.x0 - M.dw + 1) >> 1), z: 0, w: M.dw, h: M.dh, s: 1 }); }
  if (GU) plan.garage = true;   // a car port for the family cars
  // --- glass: every outer stretch of a wall is glazed by what it looks at ---
  const GW = W + 3, cov = floors.map(fl => { const a = new Uint8Array(GW * (D + 3)); for (const r of fl.rooms) for (let z = r.z0; z <= r.z1; z++) a.fill(1, (z + 1) * GW + r.x0 + 1, (z + 1) * GW + r.x1 + 2); return a; });
  if (dhr) for (let z = dhr.z0; z <= dhr.z1; z++) cov[1].fill(1, (z + 1) * GW + dhr.x0 + 1, (z + 1) * GW + dhr.x1 + 2);   // the void over the living room belongs to the house
  const C = (f, x, z) => f >= 0 && f < F && x >= 0 && x <= W && z >= 0 && z <= D && cov[f][(z + 1) * GW + x + 1] === 1;
  // the frame: around the long open face of the top box, when nothing of that storey stands in its way; its floor is a balcony the rooms open to
  let fr = null;
  if (bd && bd.frame) {
    const f = F - 1, b = bars[f][0], fs = b.fs || 'z1', p = 5; let free = b.x1 - b.x0 >= 16 && b.z1 - b.z0 >= 16;
    for (let a = (fs === 'z1' ? b.x0 : b.z0) - 1; free && a <= (fs === 'z1' ? b.x1 : b.z1) + 1; a++) for (let d = 1; d <= p; d++) if (fs === 'z1' ? C(f, a, b.z1 + d) : C(f, fs === 'x1' ? b.x1 + d : b.x0 - d, a)) { free = false; break; }
    if (free) fr = vil.b.frame = { f, x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, fs, p };
  }
  const balc = (f, x, z) => fr && f > 0 && fr.f === f && (fr.fs === 'z1' ? z > fr.z1 && z <= fr.z1 + fr.p && x > fr.x0 && x < fr.x1 : z > fr.z0 && z < fr.z1 && (fr.fs === 'x1' ? x > fr.x1 && x <= fr.x1 + fr.p : x < fr.x0 && x >= fr.x0 - fr.p));
  if (bd && bd.deck && plan.stairs) plan.xd.push({ f: F, ax: 'x', x: plan.stairs.x0 + (plan.stairs.flip ? 1 : 7), z: Df - sO.sd - 6 });   // the door of the headhouse on the roof
  const flat = (ROOFS[P.roof] ? P.roof : K.roofs[0]) === 'flat', gl = V.gl || 'glass', ct = M.fh - 2, vs = v => Math.round(v * ct / 13), wq = v => Math.round(v * M.wk);   // vs, wq — taller and wider windows of a bigger storey (HM_XL)
  floors.forEach((fl, f) => {
    for (const r of fl.rooms) {
      let door = VIL_BLIND[r.type] ? 1 : 0;   // one glass door per room
      for (const k of [2, 3, 1, 0]) {   // sides: 0 — z0, 1 — x0, 2 — z1, 3 — x1; the garden side first
        const onX = !(k & 1), line = k === 0 ? r.z0 : k === 1 ? r.x0 : k === 2 ? r.z1 : r.x1, o = k < 2 ? -1 : 1, a0 = (onX ? r.x0 : r.z0) + 1, a1 = (onX ? r.x1 : r.z1) - 1;
        const cell = (a, d) => onX ? [a, line + d] : [line + d, a];
        const free = a => { const [x, z] = cell(a, o); if (C(f, x, z)) return false; if (f === 0 && k === 0 && line === 0 && a >= plan.door.x - 2 && a <= plan.door.x + plan.door.w + 1) return false; if (f === 0 && k === 0 && line === 0 && plan.xd.some(d => d.s && a >= d.x - 2 && a <= d.x + d.w + 1)) return false; if (f === 0 && plan.garage && k === 3 && line === W && a <= 32) return false; return true; };
        for (let s = a0; s <= a1; s++) {
          if (!free(s)) continue; let e = s; while (e < a1 && free(e + 1)) e++;
          const L = e - s + 1, [mx, mz] = cell((s + e) >> 1, o), roof = f > 0 && flat && (C(f - 1, mx, mz) || balc(f, mx, mz));
          const face = roof ? 'roof' : onX ? (line === 0 ? 'street' : line === D ? 'garden' : 'court') : line === 0 || line === W ? 'side' : 'court', view = face !== 'street' && face !== 'side';
          let q;   // [sill, height, width (0 — the whole stretch), pitch, flags]
          if (VIL_BLIND[r.type]) q = r.type === 'stairs' ? [f < F - 1 ? vs(10) : vs(4), vs(6), 5, 0] : [vs(9), vs(3), wq(6), 0];
          else if (view) q = gl === 'open' && VIL_PUB[r.type] && f === 0 ? [0, ct, 0, 0, 'v'] : gl === 'arch' ? [0, vs(12), M.dw, wq(r.type === 'corr' ? 8 : 9), 'a'] : [0, ct, 0, 0, 'g'];
          else if (gl === 'arch') q = [vs(4), vs(7), M.dw, wq(12), 'a'];
          else if (face === 'street') q = f ? [vs(4), vs(7), 0, 0] : gl === 'open' ? [vs(5), vs(6), wq(8), wq(13)] : [vs(10), vs(3), 0, 0];
          else q = f ? [vs(4), vs(7), Math.min(L, wq(18)), 0] : gl === 'open' ? [vs(5), vs(6), wq(8), wq(13)] : [0, ct, wq(3), wq(12), 'g'];
          const [sill, h, w0, p, fg] = q, n = L < 4 ? 0 : !w0 ? 1 : p ? Math.max(1, Math.floor(L / p)) : 1, each = n ? Math.floor(L / n) : 0, ws = [];
          for (let i = 0; i < n; i++) { const w = w0 ? Math.min(w0, each) : L, a = s + i * each + ((each - w) >> 1), wn = { ax: onX ? 'x' : 'z', x: onX ? a : line, z: onX ? line : a, w, sill, h, o }; if (fg === 'a') wn.arch = 1; if (fg === 'g' || fg === 'a') wn.g = 1; if (fg === 'v') wn.v = 1; fl.wins.push(wn); ws.push(a); }
          // a glass door to the court, the garden or a roof terrace
          if (!door && n && (roof || (f === 0 && view)) && fg !== 'v' && L >= M.dw + 2) { const a = w0 ? ws[ws.length >> 1] : s + ((L - M.dw) >> 1); plan.xd.push({ f, ax: onX ? 'x' : 'z', x: onX ? a : line, z: onX ? line : a }); if (M.k !== 1) Object.assign(plan.xd[plan.xd.length - 1], { w: M.dw, h: M.dh }); door = 1; }
          s = e;
        }
      }
    }
  });
  // --- the score: no pencil-case rooms; the area ---
  for (const fl of floors) for (const r of fl.rooms) {
    const a = r.x1 - r.x0 - 1, b = r.z1 - r.z0 - 1; plan.area += a * b * .04 / (k * k);
    if (r.type !== 'corr' && r.type !== 'hall' && r.type !== 'stairs') { const ar = Math.max(a / b, b / a); if (ar > 2.2) plan.pen += (ar - 2.2) * .8; }
  }
  plan.area = Math.round(plan.area);
  return plan;
}

// the villa of a seed: the seed picks a parti that fits the size, then the rooms are sized to the target area
function villaPlan(P, seed, kind, type) {
  const V = HTYPES[type].vil, pt = V.pt || {}, R = RNG(seed ^ 0x7111a + kind * 977), tight = P.wings === 0, PARTIS = (P.gh | 0) >= 1 && V.bold ? VIL_BOLD : VIL_PARTIS;
  const fits = k => !tight && !(k === 'cross' && P.floors !== 2) && !(k === 'atrium' && (P.area ? P.area < 170 : P.beds < 3)) && !(k === 'court' && P.area && P.area < 110) && !(k === 'aitch' && P.area && P.area < 90);
  const order = PARTIS.filter(k => k !== 'bar' && fits(k) && pt[k]).map(k => [k, -Math.log(1 - R()) / pt[k]]).sort((a, b) => a[1] - b[1]).map(a => a[0]);   // a weighted shuffle
  if (!tight && pt.bar && (R() * (pt.bar + 6) < pt.bar || (P.area && P.area < 110 && P.floors === 1))) order.unshift('bar'); else order.push('bar');
  if (!tight) for (const k of VIL_PARTIS) if (!order.includes(k)) order.push(k);   // the last resort: any parti the rooms fit
  const gen = (am, nx) => {
    // gh 8: the tries of a parti are graded by the critic of 42_plan.js too, and a few more of them are made
    // (the critic costs ≥ 0: a try whose penalty alone is no better than the best is not graded, the same villa wins)
    const g8 = (P.gh | 0) >= 8, cost = p => g8 ? p._c ??= p.pen + Grade.plan(p).cost / 8 : p.pen;
    for (const parti of order) { let b = null; for (let i = 0, n = 0; i < (g8 ? 20 : 14) && n < (g8 ? 6 : 4); i++) { const p = villaTry(P, seed + i * 7919, type, am, nx, parti); if (p) { n++; if (!b || p.pen < cost(b) && cost(p) < cost(b)) b = p; } } if (b) { delete b._c; return b; } }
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
  const V = plan.vil, Bb = V.b, { W, D, F } = plan, M = Bb ? 16 : 8, GW = W + 1 + 2 * M, GD = D + 1 + 2 * M, q = (x, z) => (z + M) * GW + x + M, cov = [];
  for (let f = 0; f <= F; f++) { const a = new Uint8Array(GW * GD); if (f < F) for (const r of plan.floors[f].rooms) for (let z = r.z0; z <= r.z1; z++) a.fill(1, q(r.x0, z), q(r.x1, z) + 1); cov.push(a); }
  const dh = Bb && Bb.dh; if (dh) for (let z = dh.z0; z <= dh.z1; z++) for (let x = dh.x0; x <= dh.x1; x++) if (!cov[1][q(x, z)]) cov[1][q(x, z)] = 2;   // 2 — the void over a double-height room: inside the house, but no floor
  const C = (f, x, z) => f >= 0 && x >= -M && x <= W + M && z >= -M && z <= D + M && cov[f][q(x, z)] > 0;
  const lgm = new Uint8Array(GW * GD); for (const r of V.lg) for (let z = r.z0; z <= r.z1; z++) lgm.fill(1, q(r.x0, z), q(r.x1, z) + 1);
  const flat = plan.roof === 'flat', gu = K.par === 'gulf' && (P.gh | 0) >= 9, ov = Bb && flat ? Bb.ov : Math.min(K.ov, 5), deckOn = !!(Bb && Bb.deck && flat && plan.stairs), sl = Math.min(K.sl, 1), cap = K.cap || 12, wood = B(MAT.wood, '#a47b52'), frame = B(MAT.wood, K.fc || '#5a4632');
  let bedN = 0; const fh = fhOf(plan), ct = fh - 2, sO = stairM(plan);   // fh — the storey of this plan (40_house.js HM_XL)
  for (let f = 0; f < F; f++) {
    const fy = GY + f * fh, fl = plan.floors[f], wf = wallOf(f), s = plan.stairs;
    const ext = (x, z) => { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!C(f, x + dx, z + dz)) return true; return false; };
    // the slab; where nothing stands below, its underside is a soffit
    for (let z = 0; z <= D; z++) for (let x = 0; x <= W; x++) if (C(f, x, z) && cov[f][q(x, z)] === 1) { hp(x, fy, z, f ? corrFl : ext(x, z) ? plinth : corrFl); if (f && !C(f - 1, x, z)) hp(x, fy - 1, z, trim); }
    for (const r of fl.rooms) { let d = ROOM[r.type].fl; if (r.type === 'bed') d = plan.bedFloors[bedN++ % plan.bedFloors.length]; hf(r.x0 + 1, fy, r.z0 + 1, r.x1 - 1, fy, r.z1 - 1, B(d[0], d[1])); }
    const a0 = s ? (s.flip ? s.x0 + 7 : s.x0 + 1) : 0, b0 = s ? (s.flip ? s.x0 + 1 : s.x0 + 7) : 0, mid = s ? s.x0 + 6 : 0, zs = s ? s.zs : 0;
    if (s && f > 0) stairHole(hf, fy, sO, a0, b0, mid, zs);
    // walls one block thick: the facade material where the wall meets the open air, plaster between rooms; the street wall of the hall is rough stone
    for (const r of fl.rooms) {
      for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) if (x === r.x0 || x === r.x1 || z === r.z0 || z === r.z1) hf(x, fy + 1, z, x, fy + ct + 1, z, !ext(x, z) ? inner : f === 0 && r.type === 'hall' && z === 0 ? rough : wf);
      if (!(dh && f === 0 && r.type === 'living')) hf(r.x0 + 1, fy + ct + 1, r.z0 + 1, r.x1 - 1, fy + ct + 1, r.z1 - 1, ceil);
    }
    if (dh && f === 0) {   // the walls of a double-height room go on to the next ceiling
      for (let z = dh.z0; z <= dh.z1; z++) for (let x = dh.x0; x <= dh.x1; x++) if ((x === dh.x0 || x === dh.x1 || z === dh.z0 || z === dh.z1) && cov[1][q(x, z)] === 2) { let e = false; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!C(1, x + dx, z + dz)) e = true; hf(x, fy + fh, z, x, fy + fh + ct + 1, z, e ? wf : inner); }
      hf(dh.x0 + 1, fy + fh + ct + 1, dh.z0 + 1, dh.x1 - 1, fy + fh + ct + 1, dh.z1 - 1, ceil);
    }
    for (const d of fl.doors) d.ax === 'x' ? hf(d.x, fy + 1, d.z, d.x + d.w - 1, fy + d.h, d.z, 0) : hf(d.x, fy + 1, d.z, d.x, fy + d.h, d.z + d.w - 1, 0);
    if (f === 0) hf(plan.door.x, fy + 1, 0, plan.door.x + plan.door.w - 1, fy + plan.door.h, 0, 0);
    for (const n of fl.wins) {
      const onX = n.ax === 'x', at = (a, y, id) => onX ? hp(n.x + a, y, n.z, id) : hp(n.x, y, n.z + a, id), k = Math.max(1, Math.round(n.w / 8));
      // a window of a double-height room: a glass wall runs up through both storeys, a small window comes again above
      const tall = dh && f === 0 && (onX ? (n.z === dh.z0 || n.z === dh.z1) && n.x > dh.x0 && n.x < dh.x1 : (n.x === dh.x0 || n.x === dh.x1) && n.z > dh.z0 && n.z < dh.z1) && cov[1][onX ? q(n.x + 1, n.z) : q(n.x, n.z + 1)] === 2;
      for (const up of tall && !n.g ? [0, fh] : [0]) {
        const y0 = fy + up + 1 + n.sill, y1 = tall && n.g ? fy + fh + ct : y0 + n.h - 1;
        for (let a = 0; a < n.w; a++) {
          const bar = n.w >= 12 && a > 0 && a < n.w - 1 && Math.round(Math.round(a * k / n.w) * n.w / k) === a;   // mullions of a glass wall, posts of an open one
          for (let y = y0; y <= y1; y++) at(a, y, n.v ? (bar ? frame : 0) : bar && n.g ? trim : glass);
          if (!n.g && !n.v) { at(a, y0 - 1, trim); if (y1 + 1 <= fy + up + ct) at(a, y1 + 1, trim); }
        }
        if (n.arch) { at(0, y1, wf); at(n.w - 1, y1, wf); }
      }
    }
    for (const d of plan.xd) if (d.f === f) { const dw = d.w || 5, dh = d.h || 11; d.ax === 'x' ? hf(d.x, fy + 1, d.z, d.x + dw - 1, fy + dh, d.z, 0) : hf(d.x, fy + 1, d.z, d.x, fy + dh, d.z + dw - 1, 0); }   // a door without w is an old 5 × 11 one
    if (s && (f < F - 1 || deckOn)) {   // two flights with a landing (the last one goes on to a roof deck)
      stairRun(hf, fy, sO, s.x0, a0, b0, mid, zs, stepId, inner);
    }
    if (s && f === F - 1 && f > 0 && !deckOn) stairRail(hf, fy, a0, zs - sO.s1 - 1, rail);
    // --- the roof of everything that has no storey above ---
    const ry = fy + fh, top = (x, z) => (C(f, x, z) || (f === 0 && lgm[q(x, z)])) && !C(f + 1, x, z);
    if (flat) {
      // a thin slab that runs out over the walls; under a higher storey it is a terrace with a deck and a glass rail
      for (let z = -ov; z <= D + ov; z++) for (let x = -ov; x <= W + ov; x++) {
        if (C(f + 1, x, z)) continue;
        if (top(x, z)) {
          const terr = (f < F - 1 || deckOn) && C(f, x, z); hp(x, ry, z, terr ? wood : conc); if (bio === 1) hp(x, ry + 1, z, snowId);
          // gh 8: a rail wherever the terrace has an open edge, also in a corner by the wall of the storey above (one stepped past it onto the eaves)
          const edge = (P.gh | 0) >= 8 ? [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !top(x + dx, z + dz) && !C(f + 1, x + dx, z + dz)) : !(top(x - 1, z) && top(x + 1, z) && top(x, z - 1) && top(x, z + 1)) && !C(f + 1, x - 1, z) && !C(f + 1, x + 1, z) && !C(f + 1, x, z - 1) && !C(f + 1, x, z + 1);
          if (gu && edge) { hf(x, ry + 1, z, x, ry + 2, z, wf); hp(x, ry + 3, z, trim); if (terr) hp(x, ry + 4, z, glass); }   // a Gulf villa: a parapet round every roof, glass on top where one walks
          else if (terr && edge) hf(x, ry + 1, z, x, ry + 4, z, glass);
        } else { let near = false; for (let dz = -ov; dz <= ov && !near; dz++) for (let dx = -ov; dx <= ov; dx++) if (!(Bb && Bb.round && dx * dx + dz * dz > ov * ov + ov) && top(x + dx, z + dz)) { near = true; break; } if (near) hp(x, ry, z, trim); }
      }
    } else {
      // a hip over every bar; where bars meet the higher roof wins
      // houses since GENV.gh 4: the roof sits on the walls (its height over the wall line is 0) and the eaves hang down beside them;
      // before, the eaves lay at the top of the walls and a steep roof (sl × ov ≥ 2) stood above them with a slit under it
      const H = new Int8Array(GW * GD).fill(-128), drop = (P.gh | 0) >= 4 ? Math.floor(ov * sl) : 0;
      for (const b of V.bars[f]) for (let z = Math.max(-M, b.z0 - ov); z <= Math.min(D + M, b.z1 + ov); z++) for (let x = Math.max(-M, b.x0 - ov); x <= Math.min(W + M, b.x1 + ov); x++) {
        if (C(f + 1, x, z)) continue; const h = Math.min(cap, Math.floor(Math.min(x - b.x0 + ov, b.x1 + ov - x, z - b.z0 + ov, b.z1 + ov - z) * sl)) - drop; if (h > H[q(x, z)]) H[q(x, z)] = h;
      }
      for (let z = -M; z <= D + M; z++) for (let x = -M; x <= W + M; x++) { const h = H[q(x, z)]; if (h === -128) continue; hf(x, ry + (drop ? h - 1 : Math.max(0, h - 1)), z, x, ry + h, z, rid); if (bio === 1) hp(x, ry + h + 1, z, snowId); }
    }
  }
  if (Bb && flat) villaBold(c, C, ov);
  // --- pilotis: posts under the corners and the long edges of a storey that hangs in the air ---
  if (V.pil || !flat) for (let f = 1; f < F; f++) for (const b of V.bars[f]) {
    const pts = [], nx = Math.max(1, Math.round((b.x1 - b.x0) / 12)), nz = Math.max(1, Math.round((b.z1 - b.z0) / 12));
    for (let i = 0; i <= nx; i++) { const x = b.x0 + Math.round(i * (b.x1 - b.x0) / nx); pts.push([x, b.z0], [x, b.z1]); }
    for (let i = 1; i < nz; i++) { const z = b.z0 + Math.round(i * (b.z1 - b.z0) / nz); pts.push([b.x0, z], [b.x1, z]); }
    for (const [x, z] of pts) { if (C(f - 1, x, z) || !C(f, x, z)) continue; let ff = f - 1; while (ff >= 0 && !C(ff, x, z)) ff--; hf(x, GY + (ff + 1) * fh + (ff < 0 ? 0 : 1), z, x, GY + f * fh - 2, z, flat ? trim : frame); }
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
    if (Bb) {   // a pool may run under the house: its edge stops at the walls, the floor over the water is glass
      for (let z = z0 - 2; z <= z1 + 2; z++) for (let x = x0 - 2; x <= x1 + 2; x++) if (!C(0, x, z)) hp(x, GY, z, cop);
      hf(x0 - 1, GY - 8, z0 - 1, x1 + 1, GY - 1, z1 + 1, pt); hf(x0, GY - 7, z0, x1, GY - 1, z1, wat);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) hp(x, GY, z, C(0, x, z) ? glass : 0);
    } else { hf(x0 - 2, GY, z0 - 2, x1 + 2, GY, z1 + 2, cop); hf(x0 - 1, GY - 8, z0 - 1, x1 + 1, GY - 1, z1 + 1, pt); hf(x0, GY - 7, z0, x1, GY - 1, z1, wat); hf(x0, GY, z0, x1, GY, z1, 0); }
    if (Bb && Bb.sunk) villaSunk(c);
    for (let k = 1; k <= 6; k++) hf(x0 + k - 1, GY - 7, z0, x0 + k - 1, GY - 1 - k, z0 + 4, pt);
  }
  // loggias: a paved walk under the roof, posts (or arches) along its open sides
  for (const r of V.lg) {
    const arch = K.vil.log === 'arch', pc = arch ? wallOf(0) : flat ? trim : frame, edge = [];
    for (let x = r.x0; x <= r.x1; x++) for (const z of [r.z0, r.z1]) if (!C(0, x, z) && open(x, z + (z === r.z0 ? -1 : 1)) && !lgm[q(x, z + (z === r.z0 ? -1 : 1))]) edge.push([x, z, x - r.x0, r.x1 - r.x0]);
    for (let z = r.z0; z <= r.z1; z++) for (const x of [r.x0, r.x1]) if (!C(0, x, z) && open(x + (x === r.x0 ? -1 : 1), z) && !lgm[q(x + (x === r.x0 ? -1 : 1), z)]) edge.push([x, z, z - r.z0, r.z1 - r.z0]);
    for (const [x, z, a, L] of edge) {
      const n = Math.max(1, Math.round(L / 8)), i = Math.round(a * n / L), d = Math.abs(a - Math.round(i * L / n));   // d — distance to the nearest post
      hp(x, GY + ct + 1, z, pc); if (d === 0) hf(x, GY + 1, z, x, GY + ct, z, pc); else if (arch && d <= 2) hf(x, GY + ct - 2 + d, z, x, GY + ct, z, pc);
    }
  }
}

// the bold moves of a villa that are pure building (see the head of the file): fins, the frame, the roof deck. C(f, x, z) — is the cell inside storey f
function villaBold(c, C, ov) {
  const { plan, hf, hp, hg, B, trim, glass, K, bio, snowId } = c, V = plan.vil, Bb = V.b, { W, D, F } = plan, fh = fhOf(plan), S = stairM(plan), sd = S.sd, ry = GY + F * fh, dark = B(MAT.wood, K.fc || '#5a4632');
  if (Bb.fins) {   // vertical fins on a lip of the slab: along the street face, and along the closed long side of a crossing box
    const mash = K.par === 'gulf', fin = mash ? B(MAT.wood, '#b08a5c') : B(MAT.wood, '#8a6a48'), fs = V.bars[F - 1][0].fs, dirs = fs ? [[0, -1], [fs === 'x1' ? -1 : 1, 0]] : [[0, -1]];
    const gal = (x, z) => plan.floors[0].rooms.some(r => r.type === 'corr' && x > r.x0 && x < r.x1 && z >= r.z0 && z <= r.z1);   // a house of one storey screens its gallery only
    for (let f = F > 1 ? 1 : 0; f < F; f++) for (const [dx, dz] of dirs) for (let z = 0; z <= D; z++) for (let x = 0; x <= W; x++) {
      if (!C(f, x, z) || C(f, x + dx, z + dz)) continue; const X = x + dx, Z = z + dz, fy = GY + f * fh;
      if (f === 0 && ((x >= plan.door.x - 3 && x <= plan.door.x + plan.door.w + 2) || !gal(x, z))) continue;
      if (f > 0 && !hg(X, fy, Z)) hp(X, fy, Z, trim);
      if (f === 0 && plan.xd.some(d => d.s && x >= d.x - 2 && x <= d.x + d.w + 1)) continue;   // the guests' door of a Gulf villa
      if (mash) { const a = dz ? x : z; for (let y = 1; y < fh; y++) { const u = (a + y) % 4, v = (a - y + 400) % 4; if (u === 0 || v === 0 || y === 1 || y === fh - 1) hp(X, fy + y, Z, fin); } }   // a mashrabiya: a lattice of diamonds
      else if ((dz ? x : z) % 3 === 0) hf(X, fy + 1, Z, X, fy + fh - 1, Z, fin);
      if (!hg(X, fy + fh, Z)) hp(X, fy + fh, Z, trim);
    }
  }
  if (Bb.frame) {   // the picture frame: a ring with rounded corners in the plane of the facade, pushed out p cells; its lower band is the balcony
    const fr = Bb.frame, { f, fs, p } = fr, fy = GY + f * fh, onX = fs === 'z1', a0 = (onX ? fr.x0 : fr.z0) - 1, a1 = (onX ? fr.x1 : fr.z1) + 1, line = onX ? fr.z1 : fs === 'x1' ? fr.x1 : fr.x0, o = fs === 'x0' ? -1 : 1, Y0 = f ? fy : GY - 6, Y1 = fy + fh + 1, white = B(MAT.plain, '#f4f1ea');
    const rin = (a, y, A0, A1, B0, B1, r) => { if (a < A0 || a > A1 || y < B0 || y > B1) return false; const ca = clamp(a, A0 + r, A1 - r), cy = clamp(y, B0 + r, B1 - r); return Math.hypot(a - ca, y - cy) <= r + .35; };
    for (let a = a0; a <= a1; a++) for (let y = Math.max(Y0, GY + 1); y <= Y1; y++) {
      if (!rin(a, y, a0, a1, Y0, Y1, 5) || rin(a, y, a0 + 2, a1 - 2, Y0 + (f ? 1 : 2), Y1 - 2, 3)) continue;
      for (let d = 1; d <= p; d++) onX ? hp(a, y, line + o * d, white) : hp(line + o * d, y, a, white);
    }
    if (f) for (let a = a0 + 2; a <= a1 - 2; a++) { const X = onX ? a : line + o * p, Z = onX ? line + o * p : a; hf(X, fy + 1, Z, X, fy + 4, Z, glass); }
  }
  if (Bb.deck && plan.stairs) {   // the roof deck: the stairwell comes out in a glass headhouse; a pergola stands at the far end of the roof
    const s = plan.stairs, zs = s.zs, a0 = s.flip ? s.x0 + 7 : s.x0 + 1, b0 = s.flip ? s.x0 + 1 : s.x0 + 7, mid = s.x0 + 6, x0 = s.x0, x1 = s.x0 + 12, z0 = zs - sd - 6;
    hf(a0, ry - 1, zs - S.s1, a0 + 4, ry + 1, zs - 1, 0); hf(b0, ry - 1, zs - sd + S.t, b0 + 4, ry + 1, zs - 1, 0); hf(b0, ry, zs - sd, b0 + 4, ry + 1, zs - sd + S.t - 1, 0); hf(mid, ry - 1, zs - 5, mid, ry, zs - 1, 0);
    for (let z = z0; z <= zs; z++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || z === z0 || z === zs) hf(x, ry + 1, z, x, ry + 12, z, (x === x0 || x === x1) && (z === z0 || z === zs) ? trim : glass);
    hf(x0 + 1, ry + 1, z0 + 1, x1 - 1, ry + 1, zs - sd, 0);   // no snow inside
    hf(x0 - 2, ry + 13, z0 - 2, x1 + 2, ry + 13, zs + 2, trim); if (bio === 1) hf(x0 - 2, ry + 14, z0 - 2, x1 + 2, ry + 14, zs + 2, snowId);
    hf(b0, ry + 1, z0, b0 + 4, ry + 11, z0, 0);
    stairRail(hf, ry, a0, zs - S.s1 - 1, B(MAT.wood, '#6e4a2e'));
    const tb = V.bars[F - 1][0], lf = x0 - tb.x0, rt = tb.x1 - x1, sp = Math.min(20, Math.max(lf, rt) - 6);
    if (sp >= 10 && tb.z1 - tb.z0 >= 20) {
      const px0 = rt >= lf ? tb.x1 - 3 - sp : tb.x0 + 3, px1 = px0 + sp, pz1 = tb.z1 - 3, pz0 = pz1 - 13;
      for (const x of [px0, px1]) for (const z of [pz0, pz1]) hf(x, ry + 1, z, x, ry + 11, z, dark);
      hf(px0, ry + 11, pz0, px1, ry + 11, pz0, dark); hf(px0, ry + 11, pz1, px1, ry + 11, pz1, dark);
      for (let x = px0; x <= px1; x += 2) hf(x, ry + 12, pz0 - 1, x, ry + 12, pz1 + 1, dark);
    }
  }
}

// a sunken sitting court: benches along three walls, a fire table, steps in a corner; the wall to a pool is glass and the water stands flush with it
function villaSunk(c) {
  const { plan, hf, hp, B, glass } = c, V = plan.vil, { x0, z0, x1, z1, gl } = V.b.sunk, y = GY - 5;
  const lin = B(MAT.stone, '#d9d2c4'), fl = B(MAT.tile, '#cdbb9a'), seat = B(MAT.fabric, '#ece4d2'), cush = B(MAT.fabric, plan.accent || '#3d6a8a');
  hf(x0 - 1, y - 2, z0 - 1, x1 + 1, GY, z1 + 1, lin); hf(x0, y, z0, x1, GY + 1, z1, 0); hf(x0, y - 1, z0, x1, y - 1, z1, fl);
  hf(x0, y, z0 + 2, x0 + 2, y + 1, z1, seat); hf(x0, y + 2, z0 + 2, x0, y + 2, z1, cush);
  hf(x0, y, z1 - 2, x1 - 4, y + 1, z1, seat); hf(x0, y + 2, z1, x1 - 4, y + 2, z1, cush);
  hf(x1 - 2, y, z0 + 2, x1, y + 1, z1 - 6, seat); hf(x1, y + 2, z0 + 2, x1, y + 2, z1 - 6, cush);
  for (let k = 0; k <= 4; k++) hf(x1 - 2, y, z1 - 4 + k, x1, y + k, z1 - 4 + k, lin);   // steps up to the garden
  hf(x1 - 2, GY, z1 + 1, x1, GY, z1 + 1, 0);
  const cx = (x0 + x1) >> 1, cz = (z0 + z1) >> 1; hf(cx - 2, y, cz - 2, cx + 2, y, cz + 2, lin); hf(cx - 1, y, cz - 1, cx + 1, y, cz - 1 + 2, B(MAT.flame, '#ff9a3a'));
  if (gl && V.pool) { const a = Math.max(x0, V.pool.x0), b = Math.min(x1, V.pool.x1); hf(a, y, z0 - 1, b, GY - 1, z0 - 1, glass); hf(a, GY, z0 - 2, b, GY, z0 - 1, 0); }
}

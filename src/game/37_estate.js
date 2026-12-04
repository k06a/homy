// ---------- estates: settlements of plots, each house with its own piece of land (worlds since GENV.gw EST_GW) ----------
// Most new housing of the world is not a street of single houses but an estate a developer or a cooperative laid out at once: a gate from
// the town's street, lanes inside, plots of one size in rows, the same few house types, and the shared things at the gate. Read from the
// brochures and the norms they are built by (docs/ESTATES.md lists the sources), every kind is the same few rules with other numbers:
//   tf  — townhouses with a drive in front (Dubai: Villanova, Mudon; Russian and Asian townhouses): rows of 4–8 units 6.5–8 m wide, 2–3
//         storeys, a covered parking pad in front, a private garden behind, a guarded gate, a clubhouse with a gym, a pool, a playground
//   tr  — rear-loaded townhouses (US new urbanism, UK mews): units 6–7.5 m, a stoop to the street, the garage at the back on an alley
//   tc  — terraces with front gardens (UK, the Netherlands, Germany): units 5–6 m, a 10 m back garden, the cars in parking courts
//         (Essex Design Guide: no front parking above 20 dwellings/ha; Homes England, Parking: what works where)
//   sd  — a suburb of detached houses on their lots (HUD subdivision study: lot ~60 ft, front 25 ft, side 8 ft, rear 21 ft): a drive
//         and a garage, an open lawn in front, a wooden privacy fence round the back yard
//   kp  — a cottage village behind a guarded gate (Russian КП, Gulf compounds): 10–15 sotka plots behind solid fences
//   snt — a garden partnership (СНТ, dachas; СП 53.13330): plots from 6 sotka on gravel passages, the house 5 m from the street and 3 m
//         from the neighbour, mesh fences between the plots, beds, a greenhouse, a shed, the privy 8 m from the house, a guard house and
//         the board at the gate, a water tower, a fire pond, a container pad, a shop
//   al  — allotments (Kleingartenanlage, BKleingG §3: a garden of at most 400 m², an arbour of at most 24 m² that nobody lives in):
//         narrow paths, hedges and picket fences, the club house with its pub and the car park at the gate
//   kg  — a kampong: houses on stilts in their yards along narrow lanes (gang), fruit trees, a prayer hall and a warung
// THE PLAN (Estate.lay) is a comb: one or more spines (lanes) run from the gate zone into the estate, plots face them from both sides,
// back to back with the plots of the next spine (or with an alley between them, where the garages are at the back), cross lanes join the
// spines at the front and the far end; a single spine ends in a turning head with a pocket green beside it. Everything is in metres of the
// norms, turned into cells here: land ×5 (EST_C), buildings ×6 (EST_C × EST_K, rooms 1.2 times real like every house since HM_REAL).
// Lanes a car may use are streets of the town (Settle.plan's road(): sidewalks, lamps, the car net of Urban); gravel passages and
// footpaths are painted. Houses are built by the town's architect (Arch.kit row / house), so they have doors, insides and residents.
const EST_GW = 72;
const EST_IN_GW = 90;   // the lane from a street to the gate of an estate has its ground made like every street (it was clipped by rough land: an estate nobody could drive to)
// Every yard is entered and everything built in it is a building (worlds since YARD_GW):
//  · rows of plots that stand back to back keep a passage between their back fences (each plot gives EST_BP cells of its depth: 2 m
//    between two rows, 1 m along the edge of the estate), a footpath that runs the length of the row and comes out at both its ends
//    (the gap between the row and the lane); every garden opens onto it by a gate of EST_GATE cells. A terraced house has one door, to its street: its garden was a
//    piece of land fenced on every side, nobody got into it;
//  · a gate is two posts and a leaf standing open, at every gap a person walks through in the fence of a plot (Estate.gate);
//  · what stands in a garden (a shed, an outhouse, a bath house, a greenhouse) is built as a building is: walls, a door to the
//    garden, windows, a floor, a roof, an inside (Estate.out: the town's architect, like the arbour of an allotment). They were
//    solid boxes;
//  · a shed holds a find or does not, by its seed (Estate.find, EST_FINDS): a bicycle, a workshop, a drum kit, a telescope …
//    (the furniture of the room 'shed', 45_furnish.js furnKit, put in by Dwell like the rooms of every house of a town).
const YARD_GW = 103;
// A garage is a room a car drives into (GENV.gw GAR_GW): walls one cell thick and an opening EST_GDH high towards its drive, where it was
// a solid box with a dark face. The car of the household stands inside (plots[].pk with the room it has there), the door that rolls up
// is a thing of the residents (Folk.doors, 77_folk_gar.js), not of the walls
const GAR_GW = 117, EST_GDH = 12;
// And a quarter of homes has a row of garages for those who live in flats (34_settle.js garrow, placed by Urban.lots): one of its car
// parks, where the land behind it is free, is rooms GAR_PIT wide in a row GAR_DEEP deep, each with its opening to the street (P.grow)
const GAR_PIT = 18, GAR_DEEP = 36, GAR_FORE = 16, GAR_ROAD = 6, GAR_WIDE = 14;
const EST_SEAM = [0, SM.YARD];   // (a yard or nothing: the line of cells between a plot and its way that a drive crosses is paving too, GAR_GW)
const EST_BP = 5, EST_PW = 4, EST_GATE = 4;
// the finds of a shed: [key, weight, the things]; what is left of 100 is a shed with its garden tools only
const EST_FINDS = [['bike', 12, ['bicycle', 'bicycle']], ['mower', 8, ['lawn_mower', 'wheelbarrow']], ['work', 8, ['workbench', 'tool_rack']], ['band', 5, ['drum_kit', 'amp', 'mic_stand']], ['art', 5, ['easel', 'pottery_wheel']],
  ['sport', 6, ['skis', 'surfboard', 'skateboard']], ['gym', 4, ['weight_bench', 'punching_bag']], ['game', 4, ['pinball', 'dartboard']], ['stars', 3, ['telescope']], ['craft', 3, ['sewing_machine', 'loom']], ['hoard', 2, ['treasure', 'armor']]];
const EST_C = 5, EST_K = 1.2;
const EST_GR = 2.5;   // an estate is graded: its land may lie this many times farther off the settlement's level than a block of houses
// facade programs of the developers' houses (a town's own grammar may have programs of the same name: then those are used)
Object.assign(Arch.FA0, {
  tnh: { wp: 9, ww: 5, ws: 2, wh: 10, fr: 1, bk: 3, bp: .45, cm: 2, pl: 1, ln: 1 },     // big panes, glass balconies
  sub: { wp: 8, ww: 3, ws: 4, wh: 7, fr: 2, sh: 1, pl: 2, ln: 1, qn: 1 },               // a suburban house: shutters, corner boards
  dch: { wp: 7, ww: 3, ws: 4, wh: 6, fr: 3, sh: 1, mu: 2, pl: 1 },                       // a dacha, an arbour, a kampong house
});
// the kinds. Metres: pw plot frontage, pd plot depth, fs front setback (the front yard), hw/hd house width/depth, side the least gap from
// the neighbour, gz the depth of the gate zone; row: units per building (1: detached), gap: between the buildings of a row; n storeys;
// park: drive (a pad in front), rear (a garage on the alley), court (car parks at the gate), gate (a car park at the gate only), none;
// lane: road (a street of the town) or path (gravel, lw metres); pf: the fence round the estate; fe: the fences of the plots;
// gd: what the gardens hold; com: the shared things at the gate in the order they are wanted; fa, roof: 'town' — the town's own row type
const EST_TY = {
  tf: { e: '🏘️', pw: [6.5, 8], pd: [26, 30], fs: [5.5, 6.5], hd: [10, 12], row: [4, 8], gap: [4, 6], n: [2, 3], park: 'drive', lane: 'road', pf: 'wall', fe: 'glass', gd: ['lawn', 'tree'], com: ['guard', 'club', 'pool', 'play', 'car', 'green'], gz: 15, k: [1, 2], fa: 'tnh', roof: 'flat', liv: 1 },
  tr: { e: '🏘️', pw: [6, 7.5], pd: [30, 34], fs: [2, 3], hd: [11, 12], row: [4, 7], gap: [5, 7], n: [2, 3], park: 'rear', lane: 'road', pf: 'none', fe: 'picket', gd: ['lawn'], com: ['play', 'club', 'pool', 'green', 'car'], gz: 14, k: [1, 2], fa: 'tnh', roof: 'town', liv: 1 },
  tc: { e: '🏘️', pw: [5, 6], pd: [22, 25], fs: [2.5, 3.5], hd: [8, 9], row: [4, 8], gap: [3, 4], n: [2, 3], park: 'court', lane: 'road', pf: 'none', fe: 'hedge', gd: ['lawn', 'shed', 'tree'], com: ['car', 'car', 'play', 'green'], gz: 11, k: [1, 2], fa: 'town', roof: 'town', liv: 1 },
  sd: { e: '🏡', pw: [16, 19], pd: [32, 36], fs: [6, 7.5], hw: [8, 10], hd: [9, 11], side: [1.5, 2.5], row: [1, 1], n: [1, 2], park: 'drive', lane: 'road', pf: 'none', fe: 'privacy', gd: ['lawn', 'tree', 'tramp', 'pool'], com: ['play', 'pool', 'green'], gz: 14, k: [1, 2], fa: 'sub', roof: 'hip', liv: 1 },
  kp: { e: '🏡', pw: [22, 27], pd: [38, 44], fs: [6, 8], hw: [10, 12], hd: [10, 12], side: [3, 4], row: [1, 1], n: [2, 2], park: 'drive', lane: 'road', pf: 'wall', fe: 'board', gd: ['lawn', 'tree', 'bath', 'veg'], com: ['guard', 'car', 'play', 'green'], gz: 10, k: [1, 2], fa: 'sub', roof: 'hip', liv: 1 },
  snt: { e: '🥒', pw: [20, 25], pd: [25, 30], fs: [5, 6], hw: [5, 7], hd: [5, 7], side: [3, 4], row: [1, 1], n: [1, 2], park: 'gate', lane: 'path', lw: 4.5, pf: 'board', fe: 'mesh', gd: ['veg', 'green', 'fruit', 'shed', 'loo', 'barrel'], com: ['guard', 'board', 'tower', 'car', 'shop', 'pond', 'bins'], gz: 11, k: [1, 3], fa: 'dch', roof: 'gf', liv: 1 },
  al: { e: '🥕', pw: [14, 17], pd: [20, 24], fs: [2, 3], hw: [4, 4.5], hd: [5, 5.5], side: [1, 1.5], row: [1, 1], n: [1, 1], park: 'gate', lane: 'path', lw: 2.5, pf: 'hedge', fe: 'picket', gd: ['veg', 'fruit', 'lawn', 'green', 'compost'], com: ['club', 'car', 'play', 'bins'], gz: 11, k: [1, 3], fa: 'dch', roof: 'gf', liv: 0 },
  kg: { e: '🛖', pw: [11, 14], pd: [13, 16], fs: [2, 3], hw: [6, 8], hd: [6, 8], side: [1.5, 2], row: [1, 1], n: [1, 1], st: 1, park: 'none', lane: 'path', lw: 2.5, pf: 'none', fe: 'bamboo', gd: ['fruit', 'veg'], com: ['hall', 'shop'], gz: 12, k: [1, 3], fa: 'dch', roof: 'gf', liv: 1 },
};
const EST_KEYS = Object.keys(EST_TY); for (const k of EST_KEYS) EST_TY[k].key = k;
// the kinds a culture builds (weights in the order of EST_KEYS); a culture not listed takes its family's line (36_cult.js f)
const EST_CW = {
  slavic: [3, 0, 0, 0, 2, 5, 0, 0], panel: [3, 0, 0, 0, 2, 4, 0, 0], brutal: [3, 0, 0, 0, 2, 3, 0, 0],
  fachwerk: [1, 0, 3, 1, 0, 0, 4, 0], hanse: [1, 0, 3, 1, 0, 0, 3, 0], dutch: [1, 0, 5, 0, 0, 0, 2, 0], baroque: [1, 0, 3, 1, 0, 0, 3, 0], paris: [2, 0, 3, 1, 0, 0, 2, 0],
  georgian: [0, 2, 5, 1, 0, 0, 2, 0], cotswold: [0, 1, 4, 1, 0, 0, 2, 0], croft: [0, 0, 3, 2, 0, 0, 2, 0],
  brownstone: [1, 5, 1, 3, 0, 0, 0, 0], mill: [1, 4, 1, 3, 0, 0, 0, 0], loft: [1, 4, 1, 2, 0, 0, 0, 0], farm: [0, 2, 0, 6, 0, 0, 0, 0], frontier: [0, 1, 0, 6, 0, 0, 0, 0],
  downtown: [2, 4, 0, 4, 0, 0, 0, 0], deco: [2, 3, 0, 4, 0, 0, 0, 0], pueblo: [1, 1, 0, 5, 1, 0, 0, 0], nordmod: [3, 1, 2, 2, 0, 0, 2, 0], kowloon: [5, 0, 0, 0, 1, 0, 0, 1],
  medina: [4, 0, 0, 0, 4, 0, 0, 0], yemen: [3, 0, 0, 0, 3, 0, 0, 0], persian: [4, 0, 0, 0, 3, 0, 0, 0], rajput: [3, 0, 0, 1, 2, 0, 0, 1],
  siam: [2, 0, 0, 0, 1, 0, 0, 5], stilts: [1, 0, 0, 0, 0, 0, 0, 6], pacific: [1, 0, 0, 1, 0, 0, 0, 5], kraal: [1, 0, 0, 1, 0, 0, 0, 3], antilles: [2, 0, 0, 2, 0, 0, 0, 3], colonial: [2, 1, 0, 2, 1, 0, 0, 2], latin: [3, 0, 0, 2, 2, 0, 0, 1],
  euro: [1, 0, 3, 1, 0, 0, 3, 0], brick: [1, 3, 3, 2, 0, 0, 1, 0], rustic: [0, 1, 2, 4, 0, 1, 1, 0], medit: [4, 0, 1, 2, 2, 0, 0, 0], nordic: [2, 0, 2, 2, 1, 2, 2, 0],
  asian: [5, 0, 0, 1, 1, 0, 0, 1], adobe: [4, 0, 0, 1, 3, 0, 0, 0], modern: [4, 2, 1, 2, 1, 0, 0, 0], tropic: [2, 0, 0, 1, 1, 0, 0, 4],
};
// the share of the villages of a culture (else its family) that are one estate, against the weight of all its other plan types (34_vill.js)
const EST_VW = { slavic: .5, euro: .25, fachwerk: .3, georgian: .3, brownstone: .35, farm: .3, modern: .6, brick: .35, rustic: .2, medit: .25, nordic: .2, asian: .3, adobe: .15, tropic: .35, stilts: .5, medina: .25 };
const EST_N = [.45, .8, 1.7];   // estates a village / town / city has (the fraction is the chance of one more)

const Estate = {
  force: null,   // tests: a kind by key
  on(L) { return ((L.opt || 0).gw | 0) >= EST_GW; },
  pick(s, R) {
    if (this.force) return this.force;
    const C = typeof CULT_BY !== 'undefined' && s.cu && CULT_BY[s.cu], W = EST_CW[s.cu] || (C && EST_CW[C.f]) || EST_CW[s.style] || EST_CW.euro;
    let tot = 0; for (const w of W) tot += w; let r = R() * tot; for (let i = 0; i < W.length; i++) { r -= W[i]; if (r < 0) return EST_KEYS[i]; }
    return EST_KEYS[0];
  },
  // the frame of rectangle r (local cells) whose front faces d: u runs along the front, w into it; side(+1 / -1): the way +u / -u faces
  fr(r, d) {
    const len = d & 1 ? r.z1 - r.z0 + 1 : r.x1 - r.x0 + 1, dep = d & 1 ? r.x1 - r.x0 + 1 : r.z1 - r.z0 + 1;
    const pt = (u, w) => d === 0 ? [r.x0 + u, r.z0 + w] : d === 1 ? [r.x1 - w, r.z0 + u] : d === 2 ? [r.x0 + u, r.z1 - w] : [r.x0 + w, r.z0 + u];
    const rc = (u0, w0, u1, w1, dir) => { const a = pt(u0, w0), b = pt(u1, w1); return { x0: Math.min(a[0], b[0]), z0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), z1: Math.max(a[1], b[1]), dir }; };
    return { len, dep, d, pt, rc, out: d, in: (d + 2) & 3, pu: d & 1 ? 2 : 1, mu: d & 1 ? 0 : 3 };
  },
  // the numbers of one estate (cells) from kind T: its spines k, plots a side n; null when the kind cannot make that many
  lay(T, R, k, n, LW, AW) {
    const cm = v => Math.round(v * EST_C), cb = v => Math.round(v * EST_C * EST_K), rr = a => R.range(a[0], a[1]), row = T.row[1] > 1, rear = T.park === 'rear';
    const g = { T, k, n, row, rear, LW, AW: rear ? AW : 0, FS: cm(rr(T.fs)), HD: cb(rr(T.hd)), GZ: cm(T.gz) };
    if (row) { g.PW = cb(rr(T.pw)); g.GP = cm(rr(T.gap)); g.GD = rear ? cb(6) : 0; g.PD = Math.max(cm(rr(T.pd)), g.FS + g.HD + g.GD + cm(rear ? 3 : 5)); }
    else { g.PW = cm(rr(T.pw)); g.HW = cb(rr(T.hw)); g.SD = cm(rr(T.side)); g.PD = Math.max(cm(rr(T.pd)), g.FS + g.HD + cm(4)); g.GW = T.park === 'drive' ? cb(3.6) : 0; if (g.HW + 2 * g.SD + (g.GW ? g.GW + 2 : 0) > g.PW) g.GW = 0; if (g.HW + 2 * g.SD > g.PW) return null; }
    // the rows along a spine: buildings of row[0]..row[1] units with gaps, the same sequence on every side (the developer's plan)
    g.seq = []; let left = n; while (left > 0) { let b = row ? Math.min(left, R.int(T.row[0], T.row[1])) : 1; if (row && left - b > 0 && left - b < T.row[0]) b = left - T.row[0] >= T.row[0] ? left - T.row[0] : left; g.seq.push(b); left -= b; }
    const EG = row ? 4 : 0; g.run = 2 * EG; for (let i = 0; i < g.seq.length; i++) g.run += g.seq[i] * g.PW + (row && i ? g.GP : 0); g.EG = EG;
    // across: [alley] [plots | spine | plots] [alley] … ; along: the gate zone, the front cross lane, the run, the far cross lane or the turning head
    g.cross = k > 1 || rear; g.HL = g.cross ? 0 : Math.round(LW * 1.6);
    let u = 0; g.sp = []; g.al = []; g.cols = [];
    if (rear) { g.al.push(u + (AW >> 1)); u += AW; }
    for (let c = 0; c < k; c++) { g.cols.push(u); g.sp.push(u + g.PD + (LW >> 1)); u += 2 * g.PD + LW; if (rear) { g.al.push(u + (AW >> 1)); u += AW; } }
    g.W = u; g.wS = g.GZ + (g.cross ? LW : 0); g.wE = g.wS + g.run; g.D = g.wE + (g.cross ? LW : g.HL);
    g.uE = g.cross ? g.W >> 1 : g.sp[0];
    return g;
  },
  // the land of the estates of a town that grows (34_weave.js, Weave.grow, once its streets are one network and before its distance field):
  // a developer buys a field at the edge of the town and lays it out at once, so an estate is a rectangle beside a street of the town (its
  // gate in front of a point of it) that takes the place of the side streets that would have grown there: the lanes of the town that
  // cross it are cut back to its fence (they end there, as streets end at the wall of a real estate), but never a main street, the old
  // core, the ring or the square's, and the network must stay one piece. On land the town may level, inside its disc, never wet.
  // (c: Weave.grow's land and streets in world cells; st is changed in place, then c.reindex() rebuilds its lookup)
  parcels(c) {
    const { s, R, kind, fit, TOL, dC, st, sq, SW } = c;
    const Rn = RNG((s.seed ^ 0x5e57a7e5) >>> 0), out = [];
    let n = EST_N[kind] || 0; n = (n | 0) + (Rn() < n % 1 ? 1 : 0); if (this.force) n = Math.max(n, 1); if (!n) return out;
    const LW = 2 * (SW[2].w + SW[2].sw) + 3, AW = 2 * SW[2].w + 3, sqR = (sq.t === 'rect' ? Math.max(sq.w, sq.d) / 2 : sq.r || 0) + 40;
    const ww = c.ww || (q => SW[Math.min(2, q.lv)].w + SW[Math.min(2, q.lv)].sw), firm = c.firm || (q => q.art || q.ring || q.sqr || q.core || q.ave);
    const LG = 16, lx0 = c.X - R - LG, lz0 = c.Z - R - LG, LN = Math.ceil((2 * R + 2 * LG) / LG) + 1, L1 = LN + 1, LQ = new Int32Array(L1 * L1);
    for (let j = 0; j < LN; j++) { let r = 0; for (let i = 0; i < LN; i++) { const x = lx0 + i * LG, z = lz0 + j * LG; r += fit(x, z) > TOL * EST_GR || dC(x, z) > R - 16 || Math.hypot(x - sq.x, z - sq.z) < sqR ? 1 : 0; LQ[(j + 1) * L1 + i + 1] = LQ[j * L1 + i + 1] + r; } }
    const land = (x0, z0, x1, z1) => { const i0 = Math.floor((x0 - lx0) / LG), j0 = Math.floor((z0 - lz0) / LG), i1 = Math.ceil((x1 - lx0) / LG), j1 = Math.ceil((z1 - lz0) / LG); if (i0 < 0 || j0 < 0 || i1 >= LN || j1 >= LN) return false;
      return LQ[(j1 + 1) * L1 + i1 + 1] - LQ[j0 * L1 + i1 + 1] - LQ[(j1 + 1) * L1 + i0] + LQ[j0 * L1 + i0] === 0; };   // the land of a rectangle: every 16 cells of it (and round it) on level dry ground in the disc, away from the square
    // the parts of polyline p outside the box (Liang–Barsky on every piece); a part shorter than 24 cells is dropped
    const clip = (p, b) => {
      const parts = []; let cur = null;
      for (let k = 2; k < p.length; k += 2) {
        const ax = p[k - 2], az = p[k - 1], dx = p[k] - ax, dz = p[k + 1] - az; let t0 = 0, t1 = 1, hit = true;
        for (const [pp, qq] of [[-dx, ax - b[0]], [dx, b[2] - ax], [-dz, az - b[1]], [dz, b[3] - az]]) { if (pp === 0) { if (qq < 0) hit = false; continue; } const t = qq / pp; if (pp < 0) { if (t > t1) hit = false; else if (t > t0) t0 = t; } else { if (t < t0) hit = false; else if (t < t1) t1 = t; } }
        if (!hit || t1 <= t0) { if (!cur) cur = [ax, az]; cur.push(p[k], p[k + 1]); continue; }
        if (t0 > 0) { if (!cur) cur = [ax, az]; cur.push(ax + dx * t0, az + dz * t0); }
        if (cur) { parts.push(cur); cur = null; }
        if (t1 < 1) cur = [ax + dx * t1, az + dz * t1, p[k], p[k + 1]];
      }
      if (cur) parts.push(cur);
      return parts.filter(q => { let L = 0; for (let k = 2; k < q.length; k += 2) L += Math.hypot(q[k] - q[k - 2], q[k + 1] - q[k - 1]); return L >= 24; });
    };
    const box = (q, x0, z0, x1, z1, mg) => { const p = q.p; for (let k = 2; k < p.length; k += 2) { if (Math.max(p[k - 2], p[k]) < x0 - mg || Math.min(p[k - 2], p[k]) > x1 + mg || Math.max(p[k - 1], p[k + 1]) < z0 - mg || Math.min(p[k - 1], p[k + 1]) > z1 + mg) continue; return true; } return false; };
    // one network: every street meets another within 14 cells (as Weave.grow's union-find)
    const one = list => { const par = list.map((_, i) => i), f = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
      for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) { if (f(a) === f(b)) continue; const P = list[a], Q = list[b]; let hit = false;
        for (let i = 0; i < P.length && !hit; i += 2) for (let k = 2; k < Q.length && !hit; k += 2) { const ax = Q[k - 2], az = Q[k - 1], ux = Q[k] - ax, uz = Q[k + 1] - az, ll = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((P[i] - ax) * ux + (P[i + 1] - az) * uz) / ll)); if ((P[i] - ax - ux * t) ** 2 + (P[i + 1] - az - uz * t) ** 2 < 196) hit = true; }
        if (!hit) for (let i = 0; i < Q.length && !hit; i += 2) for (let k = 2; k < P.length && !hit; k += 2) { const ax = P[k - 2], az = P[k - 1], ux = P[k] - ax, uz = P[k + 1] - az, ll = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((Q[i] - ax) * ux + (Q[i + 1] - az) * uz) / ll)); if ((Q[i] - ax - ux * t) ** 2 + (Q[i + 1] - az - uz * t) ** 2 < 196) hit = true; }
        if (hit) par[f(a)] = f(b); }
      const r = f(0); return list.every((_, i) => f(i) === r); };
    // the places of a gate: points of the streets, both sides, the outer part of the town first
    // the streets on a raster of 4 cells (the index of the street whose asphalt or sidewalk covers it), for the way out of a gate
    let RS = null;
    const raster = () => { RS = new Map(); st.forEach((q, qi) => { if (q.core || q.ring || q.sqr) return; const w = ww(q), p = q.p;
      for (let k = 2; k < p.length; k += 2) { const ax = p[k - 2], az = p[k - 1], L = Math.hypot(p[k] - ax, p[k + 1] - az), nn = Math.max(1, Math.ceil(L / 3));
        for (let t = 0; t <= nn; t++) { const x = ax + (p[k] - ax) * t / nn, z = az + (p[k + 1] - az) * t / nn; for (let dz = -w; dz <= w; dz += 3) for (let dx = -w; dx <= w; dx += 3) if (dx * dx + dz * dz <= w * w) RS.set(((Math.round(x + dx) >> 2) + 4096) * 8192 + (Math.round(z + dz) >> 2) + 4096, qi); } } }); };
    const onSt = (x, z) => RS.get(((Math.round(x) >> 2) + 4096) * 8192 + (Math.round(z) >> 2) + 4096);
    raster();
    // the places of a gate: every 16 cells of the outer part of the town, facing each way, the edge of the town first
    const cand = [];
    for (let z = c.Z - R; z <= c.Z + R; z += 24) for (let x = c.X - R; x <= c.X + R; x += 24) { const d = dC(x, z); if (d < .2 * R || d > R - 60) continue;
      for (let dir = 0; dir < 4; dir++) cand.push({ x, z, dir, o: d / R + Rn() * .35 }); }
    cand.sort((a, b) => b.o - a.o);
    // the way out of each gate: a street within 120 cells straight ahead of it (none: no gate there)
    const rays = () => { for (const p of cand) { const ax = p.dir === 3 ? 1 : p.dir === 1 ? -1 : 0, az = p.dir === 0 ? 1 : p.dir === 2 ? -1 : 0; p.qi = undefined;
      for (let t = 6; t <= 120 && p.qi === undefined; t += 3) { p.ex = p.x - ax * t; p.ez = p.z - az * t; p.qi = onSt(p.ex, p.ez); } } };
    rays();
    const used = [], done = [];
    for (let e = 0; e < n; e++) {
      const key = this.pick(s, Rn), T = EST_TY[key]; if (used.includes(key) && Rn() < .5) continue; used.push(key);
      const lw = T.lane === 'road' ? LW : Math.round(T.lw * EST_C) | 1, rowT = T.row[1] > 1, nMax = rowT ? Rn.int(6, 9) : Rn.int(4, 6), nMin = 2, k0 = Rn.int(T.k[0], T.k[1]);
      let got = null;
      for (let k = k0; k >= 1 && !got; k--) for (let nn = nMax; nn >= nMin && !got; nn -= nn > 4 ? 2 : 1) {
        const sd = (s.seed ^ Math.imul(e + 1, 0x9e3779b1) ^ k * 977 ^ nn) >>> 0, g = this.lay(T, RNG(sd), k, nn, lw, AW); if (!g) continue;
        for (const p of cand) {
          if (p.qi === undefined) continue;
          const sx = p.dir & 1 ? g.D : g.W, sz = p.dir & 1 ? g.W : g.D, fx = p.x, fz = p.z, ex = p.ex, ez = p.ez, gq = st[p.qi];
          const x0 = p.dir === 0 || p.dir === 2 ? fx - g.uE : p.dir === 3 ? fx : fx - sx + 1, z0 = p.dir & 1 ? fz - g.uE : p.dir === 0 ? fz : fz - sz + 1, x1 = x0 + sx - 1, z1 = z0 + sz - 1;
          if (dC(x0, z0) > R - 16 || dC(x1, z0) > R - 16 || dC(x0, z1) > R - 16 || dC(x1, z1) > R - 16) continue;   // (the cheap test first)
          if (done.some(r => x1 + 30 >= r.x0 && x0 - 30 <= r.x1 && z1 + 30 >= r.z0 && z0 - 30 <= r.z1)) continue;
          if (!land(x0, z0, x1, z1)) continue;
          // the streets on it: only side lanes, cut back to its fence (and their sidewalk); the street of the gate must keep clear of it
          const hitS = st.filter(q => box(q, x0, z0, x1, z1, ww(q) + 4)); if (hitS.includes(gq) || hitS.some(firm)) continue;
          const keep = st.filter(q => !hitS.includes(q)).map(q => q.p), cut = [];
          for (const q of hitS) { const m = ww(q) + 4; for (const pp of clip(q.p, [x0 - m, z0 - m, x1 + m, z1 + m])) cut.push({ q, p: pp }); }
          if (!one(keep.concat(cut.map(t => t.p)))) continue;
          // taken: the cut lanes replace the old ones (a piece keeps the level and the marks of its street)
          for (const q of hitS) st.splice(st.indexOf(q), 1);
          for (const t of cut) st.push(Object.assign({}, t.q, { p: t.p }));
          got = { key, k, nn, sd, LW: lw, AW, dir: p.dir, x0, z0, x1, z1, sx: Math.round(ex), sz: Math.round(ez), gx: fx, gz: fz }; raster(); rays(); break;
        }
      }
      if (got) { done.push(got); out.push(got); }
    }
    if (out.length) c.reindex();
    return out;
  },
  // a settlement that is one estate (a village of these worlds may be one: Vill.grow, plan type 'est'): a dacha partnership, a cottage
  // village, a townhouse community standing on its own in the country, as most of them do. The biggest layout of its kind that fits the
  // disc of the village and its level land, its middle in the middle of the village, its gate looking the way a (the road comes from
  // there). Returns the parcel (as Estate.parcels) with the gate point, or null (the village takes another plan)
  whole(c) {
    const Rn = RNG((c.s.seed ^ 0x3e57a7e5) >>> 0), tried = [];
    for (let i = 0; i < 3; i++) {   // the kind rolled by the culture; if it cannot fit, two more rolls (the culture's smaller kinds)
      const key = this.pick(c.s, Rn); if (tried.includes(key)) continue; tried.push(key);
      const e = this.whole1(c, key); if (e) return e;
    }
    return null;
  },
  whole1(c, key) {
    const { s, R, X, Z, fit, TOL, a, SW } = c;
    const T = EST_TY[key], ux = Math.cos(a), uz = Math.sin(a);
    const dir = Math.abs(ux) > Math.abs(uz) ? (-ux > 0 ? 3 : 1) : (-uz > 0 ? 0 : 2), ax = dir === 3 ? 1 : dir === 1 ? -1 : 0, az = dir === 0 ? 1 : dir === 2 ? -1 : 0;
    const lw = T.lane === 'road' ? 2 * (SW[2].w + SW[2].sw) + 3 : Math.round(T.lw * EST_C) | 1, AW = 2 * SW[2].w + 3, rowT = T.row[1] > 1;
    const opts = []; for (let k = T.k[1]; k >= 1; k--) for (let nn = rowT ? 14 : 10; nn >= 2; nn--) opts.push([k, nn]);
    opts.sort((p, q) => q[0] * q[1] - p[0] * p[1] || q[1] - p[1]);
    for (const [k, nn] of opts) {
      const sd = (s.seed ^ Math.imul(k, 0x9e3779b1) ^ nn * 7919) >>> 0, g = this.lay(T, RNG(sd), k, nn, lw, AW); if (!g) continue;
      const sx = dir & 1 ? g.D : g.W, sz = dir & 1 ? g.W : g.D; if (Math.hypot(sx / 2, sz / 2) > R - 40) continue;
      // its middle in the middle of the village, else moved off it (a river or a hill in the middle) as far as the disc lets it
      let x0 = 0, z0 = 0, x1 = 0, z1 = 0, ok = false;
      spot: for (const [fx, fz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]) for (const f of fx || fz ? [.18, .32] : [0]) {
        x0 = Math.round(X + fx * f * R - sx / 2); z0 = Math.round(Z + fz * f * R - sz / 2); x1 = x0 + sx - 1; z1 = z0 + sz - 1;
        if (Math.hypot(Math.max(Math.abs(x0 - X), Math.abs(x1 - X)), Math.max(Math.abs(z0 - Z), Math.abs(z1 - Z))) > R - 40) continue;
        ok = true; for (let z = z0; z <= z1 + 15 && ok; z += 16) for (let x = x0; x <= x1 + 15; x += 16) if (fit(Math.min(x, x1), Math.min(z, z1)) > TOL * EST_GR) { ok = false; break; }
        if (ok) break spot;
      }
      if (!ok) continue;
      const gx = dir === 1 ? x1 : dir === 3 ? x0 : x0 + g.uE, gz = dir === 0 ? z0 : dir === 2 ? z1 : z0 + g.uE, w = SW[1].w + SW[1].sw;
      return { key, k, nn, sd, LW: lw, AW, dir, x0, z0, x1, z1, gx, gz, sx: gx - ax * (w + 10), sz: gz - az * (w + 10), whole: 1 };
    }
    return null;
  },
  // the land of the estates joins the blocks of the town (the field DL of Weave.grow, levelled by Settle.pad), with the way to the gate.
  // Returns the mask of the grid nodes on the land of an estate: they are levelled however far the land lay off (the developer grades it)
  land(est, c) {
    const { DL, gx0, gz0, GN, G, capsule } = c, EM = new Uint8Array(GN * GN);
    for (const e of est) {
      const cx = (e.x0 + e.x1) / 2, cz = (e.z0 + e.z1) / 2, hx = (e.x1 - e.x0) / 2 + 6, hz = (e.z1 - e.z0) / 2 + 6;
      const i0 = Math.max(0, Math.floor((e.x0 - 40 - gx0) / G)), i1 = Math.min(GN - 1, Math.ceil((e.x1 + 40 - gx0) / G)), j0 = Math.max(0, Math.floor((e.z0 - 40 - gz0) / G)), j1 = Math.min(GN - 1, Math.ceil((e.z1 + 40 - gz0) / G));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = gx0 + i * G, z = gz0 + j * G, d = Math.max(Math.abs(x - cx) - hx, Math.abs(z - cz) - hz), q = j * GN + i; if (d < DL[q]) DL[q] = d; if (d < 0) EM[q] = 1; }
      capsule(DL, e.sx, e.sz, e.gx, e.gz, (e.LW >> 1) + 4);
      if (c.DR) capsule(c.DR, e.sx, e.sz, e.gx, e.gz, (e.LW >> 1) + 4);   // EST_IN_GW: the lane from the street to the gate is a street of the town: its ground is made whatever the land is
    }
    return EM;
  },
  // build the estates of a town on the land Weave.grow kept for them (Estate.parcels): the same numbers again from the seed of each, the
  // gate in front of the street point it was given. A street that came to lie on the land since (none should) is taken up (o.clear), but
  // never one the town needs: the drivable streets left must hang together as they did (Estate.cutsG). (o: the tools of Settle.plan)
  // (a generator: a step of the plan ends after the look at the streets of every estate and after every estate built, Settle.step)
  *placeG(P, s, o) {
    P.est = []; const V = o.wv; if (!V || !V.est) return;
    const S = P.S, m = P.m;
    for (const e of V.est) {
      const T = EST_TY[e.key], g = this.lay(T, RNG(e.sd), e.k, e.nn, e.LW, e.AW); if (!g) continue;
      const r = { x0: e.x0 - P.ox, z0: e.z0 - P.oz, x1: e.x1 - P.ox, z1: e.z1 - P.oz, dir: e.dir };
      if (r.x0 < 2 || r.z0 < 2 || r.x1 >= S - 2 || r.z1 >= S - 2) continue;
      let ok = true; for (let z = r.z0; z <= r.z1 && ok; z++) for (let x = r.x0; x <= r.x1; x++) { const v = m[z * S + x]; if (v === SM.BLD || v === SM.WATER || v === SM.KEEP || v === SM.LOT || v === SM.PLAZA) { ok = false; break; } }
      const no = !ok || (yield* this.cutsG(P, r)); yield 'estates'; if (no) continue;
      o.clear(r.x0, r.z0, r.x1, r.z1);
      if (this.build(P, s, o, r, g, e.key, RNG((e.sd ^ 0x0e57a7e) >>> 0))) o.resat(1);
      yield 'estates';
    }
  },
  // would taking up the streets in r cut the drivable net of the town apart? (counts the pieces of it with and without r)
  // (a generator: a step of the plan ends every 2^18 cells of each count, Settle.step)
  *cutsG(P, r) {
    const S = P.S, m = P.m, drv = v => v === SM.ROAD || v === SM.LINE || v === SM.LOT || v === SM.PLAZA, lab = new Int32Array(S * S), st = new Int32Array(S * S); let n = 0;
    // the pieces that begin in the cells q0 .. q1 - 1 (a plain function: a loop in the body of a generator is not compiled as well)
    const scan = (cut, q0, q1) => {
      for (; q0 < q1; q0++) {
        if (lab[q0] || !drv(m[q0])) continue; const x0 = q0 % S, z0 = (q0 / S) | 0; if (cut && x0 >= r.x0 && x0 <= r.x1 && z0 >= r.z0 && z0 <= r.z1) continue;
        n++; lab[q0] = n; let sp = 0; st[sp++] = q0;
        while (sp) { const q = st[--sp], x = q % S, z = (q / S) | 0;
          for (let k = 0; k < 4; k++) { const X = x + (k === 0) - (k === 1), Z = z + (k === 2) - (k === 3); if (X < 0 || Z < 0 || X >= S || Z >= S) continue; const i = Z * S + X; if (lab[i] || !drv(m[i])) continue; if (cut && X >= r.x0 && X <= r.x1 && Z >= r.z0 && Z <= r.z1) continue; lab[i] = n; st[sp++] = i; } }
      }
    };
    const count = function* (cut) { lab.fill(0); n = 0; for (let q0 = 0; q0 < S * S; q0 += 262144) { scan(cut, q0, Math.min(S * S, q0 + 262144)); yield 'estates'; } return n; };
    return (yield* count(true)) > (yield* count(false));
  },
  // a street of the town in front of the gate: the first cell of asphalt out of the front middle, [x, z] local, or null
  street(P, F, u, sf) {
    const S = P.S; for (let w = -1; w > -130; w--) { const [x, z] = F.pt(u, w); if (x < 0 || z < 0 || x >= S || z >= S) return null; const v = P.m[z * S + x]; if (v === SM.ROAD || v === SM.LINE || v === sf) return F.pt(u, w - 4); if (v === SM.BLD || v === SM.WATER || v === SM.LOT) return null; }
    return null;
  },
  build(P, s, o, r, g, key, R) {
    const T = g.T, F = this.fr(r, r.dir), S = P.S, m = P.m, A = o.A, K = A.K, I = P.I, L = P.L, snow = s.b === 1, dry = s.b === 2 || s.b === 6, ox = P.ox, oz = P.oz;
    const ent = this.street(P, F, g.uE, o.sf); if (!ent) return false;
    const E = { k: key, e: T.e, x0: r.x0 + ox, z0: r.z0 + oz, x1: r.x1 + ox, z1: r.z1 + oz, dir: r.dir, homes: [], plots: [], gate: null, lanes: [], outs: [] };
    const YD = ((L.opt || 0).gw | 0) >= YARD_GW, GR = ((L.opt || 0).gw | 0) >= GAR_GW; g.BP = YD && g.row && !g.rear ? EST_BP : 0;
    const paint = (u0, w0, u1, w1, v, only) => { const q = F.rc(u0, w0, u1, w1); for (let z = Math.max(0, q.z0); z <= Math.min(S - 1, q.z1); z++) for (let x = Math.max(0, q.x0); x <= Math.min(S - 1, q.x1); x++) { const i = z * S + x; if (only == null || only.includes(m[i])) m[i] = v; } };
    const W2 = (u, w) => { const p = F.pt(u, w); return [p[0] + ox, p[1] + oz]; };
    const box = (u0, w0, y0, u1, w1, y1, id, lod) => { const a = W2(u0, w0), b = W2(u1, w1); return A.box(a[0], y0, a[1], b[0], y1, b[1], id, lod); };
    const pl = h => L.bid(MAT.plain, h), wood = I.floor, dark = I.dark, white = I.white;
    const C = { glass: I.glass, hedge: L.bid(MAT.leaves, snow ? '#e8eef0' : '#3d8a3c'), board: L.bid(MAT.metal, R.pick(['#3d6b4f', '#7a4a32', '#5a6a7a'])), bamboo: L.bid(MAT.wood, '#c8b070'), stone: I.stone, conc: I.slab,
      wall: R.pick(K.TH.tr), cream: pl('#efe6d2'), blue: pl('#3a7fd8'), green: pl('#3e8948'), tank: L.bid(MAT.metal, '#8aa2b8'), soil: I.soil, veg: I.veg, white };
    // ---- lanes: streets of the town (they join its car net) or painted gravel / footpaths ----
    const lane = (u0, w0, u1, w1, alley) => {
      if (T.lane === 'road') { const a = F.pt(u0, w0), b = F.pt(u1, w1); o.lane(a[0], a[1], b[0], b[1], alley); }
      else { const h = (alley ? g.AW : g.LW) >> 1; if (u0 === u1) paint(u0 - h, Math.min(w0, w1), u0 + h, Math.max(w0, w1), SM.PATH); else paint(Math.min(u0, u1), w0 - h, Math.max(u0, u1), w0 + h, SM.PATH); }
      E.lanes.push([W2(u0, w0), W2(u1, w1), T.lane === 'road' ? 0 : (alley ? g.AW : g.LW) >> 1]);   // (the third: the half width of a lane that is a path, 0 for a street of the plan)
    };
    const eu = g.uE, wG = g.cross ? g.GZ + (g.LW >> 1) : g.wE + (g.HL >> 1);
    { const a = F.pt(eu, 0); if (T.lane === 'road') o.lane(ent[0], ent[1], a[0], a[1]); else { const n = Math.ceil(Math.hypot(a[0] - ent[0], a[1] - ent[1])), h = g.LW >> 1; for (let i = 0; i <= n; i++) { const x = Math.round(ent[0] + (a[0] - ent[0]) * i / n), z = Math.round(ent[1] + (a[1] - ent[1]) * i / n); for (let dz = -h; dz <= h; dz++) for (let dx = -h; dx <= h; dx++) { const q = (z + dz) * S + x + dx; if (x + dx >= 0 && z + dz >= 0 && x + dx < S && z + dz < S && (m[q] === 0 || m[q] === SM.YARD || m[q] === SM.WALK)) m[q] = SM.PATH; } } E.lanes.push([[ent[0] + ox, ent[1] + oz], W2(eu, 0), h]); } }
    lane(eu, 0, eu, wG);
    if (g.cross) {
      const ends = g.sp.concat(g.al), lo = Math.min(...ends), hi = Math.max(...ends), wF = g.wE + (g.LW >> 1);
      lane(lo, g.GZ + (g.LW >> 1), hi, g.GZ + (g.LW >> 1)); lane(lo, wF, hi, wF);
      for (const u of g.sp) lane(u, g.GZ + (g.LW >> 1), u, wF);
      for (const u of g.al) lane(u, g.GZ + (g.LW >> 1), u, wF, 1);
    }
    paint(0, 0, g.W - 1, g.D - 1, SM.YARD, [0, SM.PARK]);   // the rest of the estate is its land (no lot of the town is put in it)
    paint(-2, -2, g.W + 1, g.D + 1, SM.YARD, [0]);
    // the passages behind the rows (YARD_GW): a walk of flags EST_PW cells wide along the backs of the plots of every side of every spine,
    // and across the end gaps of the rows (g.EG) out to the lane. It is laid in the ground and the plan keeps the passage as yard: a
    // path in the plan of a village is a street a car takes (Settle.drv: the taxi of the reach critic drove into the hedges), and at
    // the end wall of a row it would be a way the front of the end house should look at (tools/front.test.mjs).
    if (g.BP) for (let ci = 0; ci < g.k; ci++) {
      const c0 = g.cols[ci], c1 = c0 + 2 * g.PD + g.LW - 1, h = EST_PW >> 1;
      for (const [u0, u1] of [ci ? [c0, c0 + h - 1] : [c0 + 1, c0 + EST_PW], ci < g.k - 1 ? [c1 - h + 1, c1] : [c1 - EST_PW, c1 - 1]]) box(u0, g.wS, -1, u1, g.wE - 1, -1, I.walk);
      for (const w of [g.wS + 1, g.wE - 3]) { box(c0 + 1, w, -1, c0 + g.PD - 1, w + 1, -1, I.walk); box(c1 - g.PD + 1, w, -1, c1 - 1, w + 1, -1, I.walk); }
    }
    // ---- the fence round it, the gate ----
    const gh = (g.LW >> 1) + 2;
    E.gate = { x: W2(eu, 0)[0], z: W2(eu, 0)[1] };
    if (T.pf !== 'none') {
      this.fence(box, C, T.pf, 0, 0, eu - gh, 0); this.fence(box, C, T.pf, eu + gh, 0, g.W - 1, 0);
      this.fence(box, C, T.pf, 0, 0, 0, g.D - 1); this.fence(box, C, T.pf, g.W - 1, 0, g.W - 1, g.D - 1); this.fence(box, C, T.pf, 0, g.D - 1, g.W - 1, g.D - 1);
      for (const u of [eu - gh - 1, eu + gh + 1]) box(u - 1, -1, 0, u + 1, 1, 12, T.pf === 'wall' ? C.wall : C.conc, 1);   // the gate posts
    }
    // ---- the gate zone: the shared things, packed out from the entry lane on both sides ----
    const zn = P.zoneAt ? P.zoneAt((r.x0 + r.x1) >> 1, (r.z0 + r.z1) >> 1) : null, h0 = P.homes.length, s0 = P.shops.length;
    // (YARD_GW: a building of the gate zone stands at a lane its door opens onto: at the entry lane, one on each side of it; the next ones
    // at the cross lane inside, their fronts to it; with no cross lane, by the turning head. Before, the second one on a side faced the back
    // wall of the first)
    const cur = [eu - gh - 2, eu + gh + 2], fit = [], heads = [], at = [0, 0];
    for (const k of T.com) {
      if ((k === 'pool' && snow) || (k === 'green' && dry)) continue;
      const it = this.ITEM[k], wd = typeof it.wd === 'function' ? it.wd(g) : it.wd; if (wd > g.GZ - 4) { heads.push(k); continue; }
      let put = false; const hut = YD && it.hut;
      for (const sd of hut && at[0] && !at[1] ? [1, 0] : [0, 1]) {
        const a = cur[sd], b = sd ? a + it.wu - 1 : a - it.wu + 1, far = hut && at[sd]; if ((sd ? b > g.W - 3 : b < 2) || (far && !g.cross)) continue;
        fit.push({ k, u0: Math.min(a, b), u1: Math.max(a, b), w0: 2, w1: 2 + wd - 1, face: far ? F.in : sd ? F.mu : F.pu, sd }); cur[sd] = sd ? b + 3 : b - 3; at[sd]++; put = true; break;
      }
      if (!put) heads.push(k);
    }
    // ---- the turning head of a single spine, with a pocket green on both sides of it (the shared things that did not fit go there) ----
    if (!g.cross) {
      const u = g.sp[0], hh = Math.round(g.HL * .8) >> 1, w0 = g.wE, w1 = g.D - 3;
      if (T.lane === 'road') paint(u - hh, w0 + 2, u + hh, w1, SM.LOT, [SM.YARD, SM.WALK, SM.ROAD]); else paint(u - (g.LW >> 1), w0, u + (g.LW >> 1), w1, SM.PATH);
      for (const sd of [-1, 1]) {
        const a = sd < 0 ? g.cols[0] + 2 : u + hh + 3, b = sd < 0 ? u - hh - 3 : g.W - 3; if (b - a < 20) continue;
        const k = heads.shift() || (sd < 0 ? 'green' : 'play'), it = this.ITEM[k];
        if (it.wu <= b - a + 1 && it.head !== 0) fit.push({ k, u0: sd < 0 ? b - it.wu + 1 : a, u1: sd < 0 ? b : a + it.wu - 1, w0: w0 + 2, w1: Math.min(w1, w0 + 2 + (typeof it.wd === 'function' ? it.wd(g) : it.wd) - 1), face: sd < 0 ? F.pu : F.mu, head: 1 });
        else fit.push({ k: 'green', u0: a, u1: b, w0: w0 + 2, w1, face: sd < 0 ? F.pu : F.mu, head: 1 });
      }
    }
    for (const q of fit) this.ITEM[q.k].mk(this, { P, s, o, A, K, I, L, C, F, R, box, paint, W2, g, T, snow, dry }, q);
    // ---- the plots ----
    const pk = { P, s, o, A, K, I, L, C, F, R, box, paint, W2, g, T, snow, dry, E, YD, GR };
    const fa = this.facade(o.st, T, R);
    for (let ci = 0; ci < g.k; ci++) for (const sd of [-1, 1]) {
      const u0 = sd < 0 ? g.cols[ci] : g.cols[ci] + g.PD + g.LW, face = sd < 0 ? F.pu : F.mu;   // the left plots look +u (to the spine), the right ones −u
      // in the frame of the side: a = along the spine (w of the estate), b = into the plot from the spine (0 at its front)
      const B = (a, b) => sd < 0 ? [u0 + g.PD - 1 - b, a] : [u0 + b, a];
      let a = g.wS + g.EG;
      g.seq.forEach((nb, bi) => {
        if (bi && g.row) a += g.GP;
        const run = { a0: a, a1: a + nb * g.PW - 1, B, face, sd, ci, bi, nb };
        if (g.row) this.row(pk, run, fa); else for (let i = 0; i < nb; i++) this.plot(pk, { a0: a + i * g.PW, a1: a + (i + 1) * g.PW - 1, B, face, sd, ci, bi: bi + i, nb: 1 }, fa);
        a += nb * g.PW;
      });
    }
    // the residents: every house is one family's, in the quarter of the estate
    for (let i = h0; i < P.homes.length; i++) { const h = P.homes[i]; h.one = 1; h.est = P.est.length; E.homes.push(h); if (zn) { h.zn = zn.i; zn.homes++; } }
    for (let i = s0; i < P.shops.length; i++) { P.shops[i].est = P.est.length; if (zn) P.shops[i].zn = zn.i; }
    E.n = E.plots.length; P.est.push(E);
    return true;
  },
  // the fence of a straight run from (u0, w0) to (u1, w1) of the estate frame (one of them equal): kinds as in EST_TY pf / fe; runs of
  // at most 30 cells, so a walker's way (Folk.nav) sees every piece of it as a wall
  fence(box, C, k, u0, w0, u1, w1, gap) {
    const along = u0 !== u1, a0 = along ? Math.min(u0, u1) : Math.min(w0, w1), a1 = along ? Math.max(u0, u1) : Math.max(w0, w1), at = along ? w0 : u0;
    const seg = (a, b, y0, y1, id, t) => { for (let s = a; s <= b; s += 30) { const e = Math.min(b, s + 29); if (gap && e >= gap[0] && s <= gap[1]) { if (s < gap[0]) seg(s, gap[0] - 1, y0, y1, id, t); if (e > gap[1]) seg(gap[1] + 1, e, y0, y1, id, t); continue; } along ? box(s, at, y0, e, at + (t || 0), y1, id) : box(at, s, y0, at + (t || 0), e, y1, id); } };
    const posts = (step, h, id) => { for (let a = a0; a <= a1; a += step) { if (gap && a >= gap[0] && a <= gap[1]) continue; along ? box(a, at, 0, a, at, h, id) : box(at, a, 0, at, a, h, id); } };
    if (k === 'wall') { seg(a0, a1, 0, 9, C.wall); posts(30, 10, C.conc); }
    else if (k === 'board') seg(a0, a1, 0, 8, C.board);
    else if (k === 'hedge') seg(a0, a1, 0, 5, C.hedge);
    else if (k === 'mesh') { posts(10, 7, C.tank); seg(a0, a1, 1, 1, C.tank); seg(a0, a1, 4, 4, C.tank); seg(a0, a1, 7, 7, C.tank); }
    else if (k === 'picket' || k === 'bamboo') { const id = k === 'picket' ? C.white : C.bamboo; posts(3, 4, id); seg(a0, a1, 2, 2, id); }
    else if (k === 'privacy') seg(a0, a1, 0, 8, C.bamboo);
    else if (k === 'glass') { seg(a0, a1, 0, 1, C.conc); seg(a0, a1, 2, 5, C.glass); }
  },
  // the facade and the roof of the houses: the developers' own, or the town's own row type ('town')
  facade(st, T, R) {
    let tr = null; const ty = st.A && st.A.ty; if (ty) for (let z = ty.length - 1; z >= 0 && !tr; z--) for (const t of ty[z]) if (t[0] === 'row') { tr = t[2]; break; }
    const o = { fa: T.fa === 'town' ? tr ? tr.fa : 'tnh' : T.fa, roof: T.roof, k: null, ge: 0 };
    if (T.roof === 'town') { o.roof = tr ? (Array.isArray(tr.roof) ? R.pick(tr.roof) : tr.roof) : 'gf'; o.k = tr && tr.k ? tr.k : null; o.ge = tr && tr.ge != null ? (Array.isArray(tr.ge) ? 0 : tr.ge) : 0; }
    return o;
  },
  // a row of townhouses along a spine: run.a0..a1 along it, the plots run.B(a, b) deep from the spine
  row(q, run, fa) {
    const { g, T, K, F, paint, box, C, R, E, I } = q, P = q.P, B = run.B, b0 = g.FS, b1 = g.FS + g.HD - 1;
    const loc = (a0, bA, a1, bB) => { const p = B(a0, bA), p2 = B(a1, bB); return F.rc(Math.min(p[0], p2[0]), Math.min(p[1], p2[1]), Math.max(p[0], p2[0]), Math.max(p[1], p2[1]), run.face); };
    // the land of every unit: the front yard (a parking pad or a garden), the house, the garden, the garage on the alley
    for (let i = 0; i < run.nb; i++) {
      const a0 = run.a0 + i * g.PW, a1 = a0 + g.PW - 1, mid = (a0 + a1) >> 1; let rg = null;
      const pad = (aa, ab, bb0, bb1, v, only) => { const p = B(aa, bb0), p2 = B(ab, bb1); paint(Math.min(p[0], p2[0]), Math.min(p[1], p2[1]), Math.max(p[0], p2[0]), Math.max(p[1], p2[1]), v, only); };
      const fbx = (aa, bb0, y0, ab, bb1, y1, id, lod) => { const p = B(aa, bb0), p2 = B(ab, bb1); box(p[0], p[1], y0, p2[0], p2[1], y1, id, lod); };
      // (GAR_GW: the drive is paved out to its way, and so is the line between two drives, where their fence stands: with the verge
      // before the drives paved, that line was left a strip of garden two cells wide that nobody can walk into, tools/critics home.yard)
      if (T.park === 'drive') { const e = q.GR ? 0 : 1; pad(a0 + e, a1 - e, 0, b0 - 1, SM.LOT); if (q.GR) pad(a0, a1, -2, -1, SM.LOT, EST_SEAM); fbx(mid - 1, 0, -1, mid + 1, b0 - 1, -1, I.walk); }
      else { pad(a0, a1, 0, b0 - 1, SM.YARD); fbx(mid - 1, 0, -1, mid + 1, b0 - 1, -1, I.walk); }
      // the garden behind: fenced from the neighbours, a shed or a tree
      const g0 = b1 + 1, g1 = g.PD - 1 - (g.rear ? g.GD : 0) - g.BP, ga = a0 + 3;   // (ga: the gate onto the passage behind, away from the shed)
      if (T.fe !== 'none') { this.fenceB(q, B, a0, g0, a0, g1); if (i === run.nb - 1) this.fenceB(q, B, a1, g0, a1, g1); if (!g.rear) this.fenceB(q, B, a0, g1, a1, g1, g.BP ? [ga, ga + EST_GATE - 1] : undefined); }
      if (g.BP && T.fe !== 'none') this.gate(q, B, ga, ga + EST_GATE - 1, g1, -1);
      if (T.park === 'drive' && T.fe === 'glass') { this.fenceB(q, B, a0, 0, a0, b0 - 2); if (i === run.nb - 1) this.fenceB(q, B, a1, 0, a1, b0 - 2); }
      if (T.park !== 'drive' && T.fe === 'hedge') { this.fenceB(q, B, a0, 0, mid - 3, 0); this.fenceB(q, B, mid + 3, 0, a1, 0); }
      this.garden(q, B, a0 + 2, g0 + 2, a1 - 2, g1 - 2, run.bi * 31 + i, run, g.BP ? [a0 + 2, a0 + 8, g1 - 8, g1 - 2] : null);
      if (g.rear) {   // the garage on the alley: its door to the alley, a gate in the back fence beside it
        const gb0 = g.PD - g.GD, gb1 = g.PD - 1, gw = Math.min(g.PW - 6, 30);
        const GR = q.GR && gw >= 18;
        if (GR) this.garage(q, fbx, a0 + 1, gb0, a0 + gw, gb1, 14, a0 + 3, a0 + gw - 2, gb1); else { fbx(a0 + 1, gb0, 0, a0 + gw, gb1, 14, C.wall, 1); fbx(a0 + 3, gb1, 1, a0 + gw - 2, gb1, 11, I.dark, 1); }
        fbx(a0 + 1, gb0 - 1, 15, a0 + gw, gb1 + 1, 15, I.slab, 1);
        pad(a0 + 1, a0 + gw, gb0, gb1, SM.BLD); pad(a0 + gw + 1, a1 - 1, gb0, gb1, SM.YARD);
        if (GR) { pad(a0 + 2, a0 + gw - 1, gb0 + 1, gb1 - 1, SM.LOT); pad(a0 + 3, a0 + gw - 2, gb1, gb1, SM.LOT); pad(a0 + 3, a0 + gw - 2, gb1 + 1, gb1 + 2, SM.LOT, EST_SEAM); rg = [[a0 + (gw + 1) / 2, (gb0 + gb1) / 2, { fb: gb1 + 6, L: gb1 - gb0 - 1, W: gw - 2, d0: a0 + 3, d1: a0 + gw - 2, db: gb1 }]]; }
        // (the gap stood behind the garage, mid + 2..6 of a fence that begins past it: the garden had no way in. Since YARD_GW the gate is in the fence)
        const gA = q.YD ? a0 + gw + 2 : mid + 2, gB = q.YD ? Math.min(a1 - 1, gA + EST_GATE - 1) : mid + 6;
        this.fenceB(q, B, a0 + gw + 1, gb0 - 1, a1, gb0 - 1, [gA, gB]); if (q.YD) this.gate(q, B, gA, gB, gb0 - 1, -1);
      }
      E.plots.push(this.plotRec(q, B, a0, a1, run, [a0 + 1, g0 + 1, a1 - 1, g1 - 1], g.BP && T.fe !== 'none' ? [ga + 1, g1] : null, rg || (T.park === 'drive' && mid - a0 >= 14 && b0 >= 24 ? [[(a0 + mid - 1) / 2, b0 / 2], [(mid + 1 + a1) / 2, b0 / 2]] : null)));
    }
    // the building: units wall to wall (Arch.kit row: own colours, a door and insides each, one family each)
    const r0 = loc(run.a0, b0, run.a1, b1), r = q.A.gar.W(r0);
    for (let z = r0.z0; z <= r0.z1; z++) for (let x = r0.x0; x <= r0.x1; x++) if (x >= 0 && z >= 0 && x < P.S && z < P.S) P.m[z * P.S + x] = SM.BLD;
    K.row(r0, r, r0.dir, 1, { n: T.n, uw: [g.PW, g.PW], fa: fa.fa, roof: fa.roof, k: fa.k || (fa.roof === 'flat' ? null : [.9, 1.2]), ge: fa.ge, even: 1, shop: 0, stoop: T.park !== 'drive' ? 1 : 0, chim: 0, dorm: fa.roof === 'ef' ? .5 : 0 });
  },
  // a detached house on its plot
  plot(q, run, fa) {
    const { g, T, K, F, box, C, R, E, I } = q, P = q.P, B = run.B, a0 = run.a0, a1 = run.a1;
    const loc = (aa, bA, ab, bB) => { const p = B(aa, bA), p2 = B(ab, bB); return F.rc(Math.min(p[0], p2[0]), Math.min(p[1], p2[1]), Math.max(p[0], p2[0]), Math.max(p[1], p2[1]), run.face); };
    const fbx = (aa, bb0, y0, ab, bb1, y1, id, lod) => { const p = B(aa, bb0), p2 = B(ab, bb1); box(p[0], p[1], y0, p2[0], p2[1], y1, id, lod); };
    // the fences: the front with a gate (and a wide one for the car), the sides, the back
    const flip = (run.bi & 1) === 1, gw = g.GW, dw = gw || (T.park === 'drive' ? 18 : 0), gA0 = flip ? a0 + g.SD : a1 - g.SD - dw + 1, gA1 = gA0 + dw - 1;   // the garage strip, the drive in front of it
    const hA0 = gw ? (flip ? gA1 + 2 : a0 + g.SD) : a0 + g.SD, hA1 = gw ? (flip ? a1 - g.SD : gA0 - 2) : a1 - g.SD;
    const mid = (hA0 + hA1) >> 1;
    if (T.fe !== 'none') {
      const front = T.fe === 'privacy' ? null : [[mid - 3, mid + 3]].concat(dw ? [[gA0 - 1, gA1 + 1]] : []);
      if (front) { this.fenceB(q, B, a0, 0, a1, 0, front[0], front[1]); if (q.YD) this.gate(q, B, front[0][0], front[0][1], 0, 1); }
      const fb = T.fe === 'privacy' ? g.FS + g.HD + 2 : 0;   // a suburb: the lawn in front is open, the back yard is fenced
      this.fenceB(q, B, a0, fb, a0, g.PD - 1); if (run.bi === g.seq.length - 1) this.fenceB(q, B, a1, fb, a1, g.PD - 1); this.fenceB(q, B, a0, g.PD - 1, a1, g.PD - 1);
      if (fb) { this.fenceB(q, B, a0, fb, hA0 - 1, fb); this.fenceB(q, B, hA1 + 1, fb, a1, fb, [hA1 + 2, hA1 + 6]); if (q.YD && a1 - hA1 > 7) this.gate(q, B, hA1 + 2, hA1 + 6, fb, 1); }
    }
    // the house (Arch.kit house: a path from the gate to the door, a porch now and then); on stilts in a kampong
    const r0 = loc(hA0, 0, hA1, g.PD - 1);
    const o = { n: T.n, fa: q.fa || fa.fa, roof: fa.roof === 'gf' ? R.pick(['gf', 'ef']) : fa.roof === 'hip' ? R.pick(['hip', 'hip', 'ef']) : fa.roof, k: fa.k || [.7, 1.1], fg: [g.FS, g.FS], hw: [Math.min(g.HW, hA1 - hA0 - 3), Math.min(g.HW, hA1 - hA0 - 3)], hd: [g.HD, g.HD], gard: 0, porch: T.st ? 0 : .5, chim: T.key === 'snt' || T.key === 'kp' ? 1 : 0, dorm: 0, wing: T.key === 'kp' ? .4 : 0, treeP: 0, beds: T.liv ? 1 : 0, st: T.st ? 9 : 0 };
    const nb = P.bld.length, nh = P.homes.length;
    if (T.liv) K.house(r0, q.A.gar.W(r0), r0.dir, 1, o);
    else this.arbour(q, B, hA0, g.FS, hA1, run);
    if (!T.liv) { for (let i = nb; i < P.bld.length; i++) P.bld[i].arb = 1; }
    void nh;
    if (gw) {   // the garage beside the house, its door to the drive; the drive itself
      if (q.GR) this.garage(q, fbx, gA0, g.FS, gA1, g.FS + Math.min(g.HD, 36) - 1, 14, gA0 + 2, gA1 - 2, g.FS); else { fbx(gA0, g.FS, 0, gA1, g.FS + Math.min(g.HD, 36) - 1, 14, C.wall, 1); fbx(gA0 + 2, g.FS - 1, 1, gA1 - 2, g.FS - 1, 11, I.dark, 1); }
      const p = B(gA0, 0), p2 = B(gA1, g.FS - 1); q.paint(Math.min(p[0], p2[0]), Math.min(p[1], p2[1]), Math.max(p[0], p2[0]), Math.max(p[1], p2[1]), SM.LOT);
      const p3 = B(gA0, g.FS), p4 = B(gA1, g.FS + Math.min(g.HD, 36) - 1); q.paint(Math.min(p3[0], p4[0]), Math.min(p3[1], p4[1]), Math.max(p3[0], p4[0]), Math.max(p3[1], p4[1]), SM.BLD);
      if (q.GR) { const s0 = B(gA0, -2), s1 = B(gA1, -1); q.paint(Math.min(s0[0], s1[0]), Math.min(s0[1], s1[1]), Math.max(s0[0], s1[0]), Math.max(s0[1], s1[1]), SM.LOT, EST_SEAM); }
      if (q.GR) { const p5 = B(gA0 + 1, g.FS + 1), p6 = B(gA1 - 1, g.FS + Math.min(g.HD, 36) - 2), p7 = B(gA0 + 2, g.FS), p8 = B(gA1 - 2, g.FS); q.paint(Math.min(p5[0], p6[0]), Math.min(p5[1], p6[1]), Math.max(p5[0], p6[0]), Math.max(p5[1], p6[1]), SM.LOT); q.paint(Math.min(p7[0], p8[0]), Math.min(p7[1], p8[1]), Math.max(p7[0], p8[0]), Math.max(p7[1], p8[1]), SM.LOT); }
    } else if (T.park === 'drive') { const p = B(gA0, 0), p2 = B(gA1, g.FS - 2); q.paint(Math.min(p[0], p2[0]), Math.min(p[1], p2[1]), Math.max(p[0], p2[0]), Math.max(p[1], p2[1]), SM.LOT); }
    // the garden behind the house
    this.garden(q, B, a0 + g.SD, g.FS + g.HD + 4, a1 - g.SD, g.PD - 3, run.bi * 7 + run.ci * 3 + (run.sd > 0 ? 1 : 0), run);
    E.plots.push(this.plotRec(q, B, a0, a1, run, [a0 + 1, g.FS + g.HD + 1, a1 - 1, g.PD - 2], null, dw >= 14 && g.FS >= 24 && T.liv ? [q.GR && gw ? [(gA0 + gA1) / 2, g.FS + (Math.min(g.HD, 36) - 1) / 2, { fb: g.FS - 6, L: Math.min(g.HD, 36) - 2, W: gw - 2, d0: gA0 + 2, d1: gA1 - 2, db: g.FS, ab: (g.FS - 1) / 2 }] : [(gA0 + gA1) / 2, (g.FS - 1) / 2]] : null));
  },
  // the record of a plot (world cells): its land, the way its front looks; gd: its garden [x0, z0, x1, z1], gate: a cell of its gate onto the passage behind
  // pk: where a car of the household stands on the plot ([a, b] in the frame of the plot: the middle of each half of the pad of a row
  // unit, of the drive before a garage) → [x, z, the side its street is on (0 north, 1 east, 2 south, 3 west: the car's tail)] of the land.
  // A stall inside a garage (GAR_GW) has a fourth member: { L, W: the room inside along and across the car, x0, z0, x1, z1: the cells of
  // its opening, ax, az: the stall on the drive before it for a car the room does not hold (null: none) }.
  // A record only: nothing is built from it; the residents take these stalls before any car park (Folk.homeLots, 77_folk_cars.js)
  plotRec(q, B, a0, a1, run, gd, gt, pk) {
    const wr = (aA, bA, aB, bB) => { const p = B(aA, bA), p2 = B(aB, bB), w = q.W2(p[0], p[1]), w2 = q.W2(p2[0], p2[1]); return [Math.min(w[0], w2[0]), Math.min(w[1], w2[1]), Math.max(w[0], w2[0]), Math.max(w[1], w2[1])]; };
    const r = wr(a0, 0, a1, q.g.PD - 1), o = { x0: r[0], z0: r[1], x1: r[2], z1: r[3], dir: run.face };
    if (gd) o.gd = wr(gd[0], gd[1], gd[2], gd[3]); if (gt) o.gate = wr(gt[0], gt[1], gt[0], gt[1]).slice(0, 2);
    const at = (a, b) => { const c = B(a, b); return q.W2(c[0], c[1]); };
    o.pk = (pk || []).map(([a, b, G]) => {
      const c = at(a, b), f = at(a, G ? G.fb : b - 6), dx = f[0] - c[0], dz = f[1] - c[1], r = [Math.floor(c[0]), Math.floor(c[1]), Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz < 0 ? 0 : 2];
      if (G) { const d0 = at(G.d0, G.db), d1 = at(G.d1, G.db), al = G.ab != null ? at(a, G.ab) : null; r.push({ L: G.L, W: G.W, x0: Math.floor(Math.min(d0[0], d1[0])), z0: Math.floor(Math.min(d0[1], d1[1])), x1: Math.floor(Math.max(d0[0], d1[0])), z1: Math.floor(Math.max(d0[1], d1[1])), ax: al ? Math.floor(al[0]) : null, az: al ? Math.floor(al[1]) : null }); }
      return r;
    });
    return o;
  },
  // a gate in the fence of a plot (YARD_GW): the gap aA..aB of the fence that runs along the spine at depth b; two posts, and a leaf
  // standing open into the plot (sg: +1 the plot is deeper than the fence, −1 it is nearer the spine); a wide gap has two leaves
  gate(q, B, aA, aB, b, sg) {
    const { I, box } = q, fbx = (aa, bb0, y0, ab, bb1, y1, id) => { const p = B(aa, bb0), p2 = B(ab, bb1); box(Math.min(p[0], p2[0]), Math.min(p[1], p2[1]), y0, Math.max(p[0], p2[0]), Math.max(p[1], p2[1]), y1, id); };
    const w = aB - aA + 1, two = w > 5, n = two ? (w + 1) >> 1 : w;
    for (const a of [aA - 1, aB + 1]) fbx(a, b, 0, a, b, 7, I.dark2);
    fbx(aA - 1, b + sg, 1, aA - 1, b + sg * n, 5, I.floor); if (two) fbx(aB + 1, b + sg, 1, aB + 1, b + sg * n, 5, I.floor);
  },
  // a garage a car drives into (GAR_GW) on a0..a1 × b0..b1 of the plot frame: walls one cell thick up to its flat roof at H, in the
  // wall on the line bd (b0 or b1: the side of its drive) an opening d0..d1 wide and EST_GDH high
  garage(q, fbx, a0, b0, a1, b1, H, d0, d1, bd) {
    const w = q.C.wall, bo = bd === b0 ? b1 : b0;
    fbx(a0, bo, 0, a1, bo, H - 1, w, 1); fbx(a0, b0, 0, a0, b1, H - 1, w, 1); fbx(a1, b0, 0, a1, b1, H - 1, w, 1);
    fbx(a0, bd, 0, d0 - 1, bd, H - 1, w, 1); fbx(d1 + 1, bd, 0, a1, bd, H - 1, w, 1); fbx(d0, bd, EST_GDH, d1, bd, H - 1, w, 1); fbx(a0, b0, H, a1, b1, H, w, 1);
  },
  // a building of a garden (YARD_GW): a shed, an outhouse, a bath house on a..ab × bb0..bb1 of the plot frame, its door to the spine
  // (to the house); k is the room Dwell gives it ('shed', 'wc', 'banya'): one room, no household
  out(q, B, k, aa, bb0, ab, bb1, run, o) {
    const { K, F, E } = q, P = q.P, p = B(aa, bb0), p2 = B(ab, bb1), r0 = F.rc(Math.min(p[0], p2[0]), Math.min(p[1], p2[1]), Math.max(p[0], p2[0]), Math.max(p[1], p2[1]), run.face);
    const R = [r0.x0 + P.ox, r0.z0 + P.oz, r0.x1 + P.ox, r0.z1 + P.oz], mm = K.mass(R, r0.dir, Object.assign({ n: 1, fa: 'dch', roof: 'gf', k: .7 }, o));
    const b = q.A.gar.build(mm.vols); b.out = k;
    for (let z = r0.z0; z <= r0.z1; z++) for (let x = r0.x0; x <= r0.x1; x++) if (x >= 0 && z >= 0 && x < P.S && z < P.S) P.m[z * P.S + x] = SM.BLD;
    E.outs.push({ k, x0: R[0], z0: R[1], x1: R[2], z1: R[3], seed: mm.G.seed | 0, dir: r0.dir });   // (dir: the side its door is on)
  },
  // has this shed a find? → its key ('' none): a pure function of the seed of the shed (the seed of its ground volume)
  find(seed) { let h = hash2(seed | 0, 7701, 513) * 100; for (const f of EST_FINDS) { if (h < f[1]) return f[0]; h -= f[1]; } return ''; },
  // a fence of a plot in its own frame (a along the spine, b into the plot); gaps: [from, to] along it
  fenceB(q, B, aA, bA, aB, bB, gap, gap2) {
    const p = B(aA, bA), p2 = B(aB, bB), k = q.T.fe;
    const go = (x0, z0, x1, z1, gp) => this.fence(q.box, q.C, k, x0, z0, x1, z1, gp);
    if (!gap) return go(p[0], p[1], p2[0], p2[1]);
    // gaps along the a axis (the spine direction) map onto the frame axis the fence runs along
    const along = p[0] !== p2[0], map = g => { const s = B(g[0], bA), e = B(g[1], bA); return along ? [Math.min(s[0], e[0]), Math.max(s[0], e[0])] : [Math.min(s[1], e[1]), Math.max(s[1], e[1])]; };
    const g1 = map(gap), g2 = gap2 ? map(gap2) : null;
    if (!g2) return go(p[0], p[1], p2[0], p2[1], g1);
    // two gaps: split at the middle between them
    const lo = along ? Math.min(p[0], p2[0]) : Math.min(p[1], p2[1]), hi = along ? Math.max(p[0], p2[0]) : Math.max(p[1], p2[1]), [ga, gb] = g1[0] < g2[0] ? [g1, g2] : [g2, g1], cut = (ga[1] + gb[0]) >> 1;
    if (along) { go(lo, p[1], cut, p[1], ga); go(cut + 1, p[1], hi, p[1], gb); } else { go(p[0], lo, p[0], cut, ga); go(p[0], cut + 1, p[0], hi, gb); }
  },
  // an arbour of an allotment (24 m² with its porch, not for living): the town's architect builds it, no household moves in
  arbour(q, B, hA0, b0, hA1, run) {
    const { g, K, F, R } = q, P = q.P, w = Math.min(hA1 - hA0, Math.round(4 * EST_C * EST_K)), d = Math.round(5 * EST_C * EST_K), a0 = R() < .5 ? hA0 : hA1 - w;
    const p = B(a0, b0), p2 = B(a0 + w - 1, b0 + d - 1), r0 = F.rc(Math.min(p[0], p2[0]), Math.min(p[1], p2[1]), Math.max(p[0], p2[0]), Math.max(p[1], p2[1]), run.face);
    const mm = K.mass([r0.x0 + P.ox, r0.z0 + P.oz, r0.x1 + P.ox, r0.z1 + P.oz], r0.dir, { n: 1, fa: 'dch', roof: R.pick(['gf', 'ef']), k: .8, wl: R.pick(K.TH.walls), w2: R.pick(K.TH.tr), ac: R.pick(K.TH.ac) });
    q.A.gar.build(mm.vols);
    for (let z = r0.z0; z <= r0.z1; z++) for (let x = r0.x0; x <= r0.x1; x++) P.m[z * P.S + x] = SM.BLD;
  },
  // what grows and stands in a garden: rect a0..a1 × b0..b1 of the plot frame (hA: the house's span, kept free at the front)
  garden(q, B, a0, b0, a1, b1, seed, run, keep) {
    if (q.YD) return this.yard(q, B, a0, b0, a1, b1, run, keep);
    const { T, C, R, snow, dry, A, I, box } = q; if (a1 - a0 < 8 || b1 - b0 < 8) return;
    const fbx = (aa, bb0, y0, ab, bb1, y1, id, lod) => { const p = B(aa, bb0), p2 = B(ab, bb1); box(p[0], p[1], y0, p2[0], p2[1], y1, id, lod); };
    const wpt = (a, b) => { const p = B(a, b); return q.W2(p[0], p[1]); };
    let b = b1;   // things are put from the back of the garden forwards
    for (const k of T.gd) {
      if (k === 'veg' && !snow && !dry && b - b0 > 16) { for (let i = 0; i < 3 && b - b0 > 12; i++) { fbx(a0 + 1, b - 3, 0, Math.min(a1 - 1, a0 + 1 + Math.round((a1 - a0) * .6)), b - 1, 0, C.soil); for (let a = a0 + 2; a < Math.min(a1 - 1, a0 + Math.round((a1 - a0) * .6)); a += 2) fbx(a, b - 2, 1, a, b - 2, 1, C.veg); b -= 6; } }
      else if (k === 'green' && b - b0 > 20 && a1 - a0 > 24) { const s0 = a1 - 20; fbx(s0, b - 34 < b0 ? b0 : b - 34, 0, a1 - 2, b - 2, 0, C.conc); fbx(s0, b - 34 < b0 ? b0 : b - 34, 1, a1 - 2, b - 2, 12, C.glass, 1); fbx(s0, b - 34 < b0 ? b0 : b - 34, 13, a1 - 2, b - 2, 13, C.glass, 1); }
      else if (k === 'fruit' && !dry) { for (let i = 0; i < 2; i++) { const p = wpt(R.int(a0 + 4, Math.max(a0 + 4, a1 - 4)), R.int(b0 + 4, Math.max(b0 + 4, b1 - 4))); q.K.tree(p[0], p[1], R.int(10, 14)); } }
      else if (k === 'tree' && R() < .6) { const p = wpt((a0 + a1) >> 1, b1 - 3); q.K.tree(p[0], p[1], R.int(11, 16)); }
      else if (k === 'shed' && a1 - a0 > 16) fbx(a1 - 12, b1 - 16, 0, a1 - 1, b1 - 1, 12, R.pick([C.board, I.dark2, C.wall]), 1);
      else if (k === 'loo') { fbx(a0, b1 - 7, 0, a0 + 6, b1, 11, I.dark2, 1); fbx(a0, b1 - 7, 12, a0 + 6, b1, 12, I.dark, 1); }
      else if (k === 'barrel') fbx(a1 - 3, b0, 0, a1 - 1, b0 + 2, 5, C.blue, 1);
      else if (k === 'compost') fbx(a0, b1 - 5, 0, a0 + 5, b1, 3, I.dark2, 1);
      else if (k === 'tramp' && R() < .35 && a1 - a0 > 30) { const ca = a0 + 12, cb = b1 - 14; for (const [da, db] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) fbx(ca + da, cb + db, 0, ca + da, cb + db, 3, I.dark); fbx(ca - 7, cb - 7, 4, ca + 7, cb + 7, 4, I.dark); fbx(ca - 7, cb - 7, 5, ca + 7, cb - 7, 5, C.blue); fbx(ca - 7, cb + 7, 5, ca + 7, cb + 7, 5, C.blue); }
      else if (k === 'pool' && !snow && R() < .3 && a1 - a0 > 40 && b1 - b0 > 30) { const p = B(a0 + 6, b1 - 26), p2 = B(a1 - 6, b1 - 8); q.paint(Math.min(p[0], p2[0]), Math.min(p[1], p2[1]), Math.max(p[0], p2[0]), Math.max(p[1], p2[1]), SM.PLAZA); const p3 = B(a0 + 9, b1 - 23), p4 = B(a1 - 9, b1 - 11); q.paint(Math.min(p3[0], p4[0]), Math.min(p3[1], p4[1]), Math.max(p3[0], p4[0]), Math.max(p3[1], p4[1]), SM.WATER); }
      else if (k === 'bath' && R() < .6 && a1 - a0 > 30) { fbx(a1 - 26, b1 - 22, 0, a1 - 2, b1 - 2, 14, I.dark2, 1); fbx(a1 - 27, b1 - 23, 15, a1 - 1, b1 - 1, 15, I.dark, 1); fbx(a1 - 6, b1 - 6, 16, a1 - 5, b1 - 5, 20, C.stone, 1); }   // a banya (a log sauna)
    }
    void seed; void A;
  },
  // (since YARD_GW) the same garden laid out: every thing takes its own piece of it from the back forwards (take: a span along the
  // spine, a depth, an apron kept free before its door), so nothing stands in anything and no door opens onto a wall; what is built
  // is a building (Estate.out), the greenhouse is glass on a frame with a door. keep: a piece to leave free (the gate at the back)
  yard(q, B, a0, b0, a1, b1, run, keep) {
    const { T, C, R, snow, dry, I, box, K } = q; if (a1 - a0 < 8 || b1 - b0 < 8) return;
    const fbx = (aa, bb0, y0, ab, bb1, y1, id, lod) => { const p = B(aa, bb0), p2 = B(ab, bb1); box(p[0], p[1], y0, p2[0], p2[1], y1, id, lod); };
    const wpt = (a, b) => { const p = B(a, b); return q.W2(p[0], p[1]); };
    const used = keep ? [keep] : [], hit = (aa, ab, e0, e1) => used.find(r => r[0] <= ab + 1 && r[1] >= aa - 1 && r[2] <= e1 + 1 && r[3] >= e0 - 1);
    const take = (aa, ab, d, ap) => { let e1 = b1; for (let h; (h = hit(aa, ab, e1 - d + 1 - ap, e1));) e1 = h[2] - 2; if (e1 - d + 1 - ap < b0) return null; used.push([aa, ab, e1 - d + 1 - ap, e1]); return [e1 - d + 1, e1]; };
    const free = (a, b) => a > a0 + 2 && a < a1 - 2 && b > b0 + 2 && b < b1 - 1 && !hit(a - 2, a + 2, b - 2, b + 2);
    const cols = () => ({ wl: R.pick([C.board, I.dark2, C.wall]), w2: I.dark2, ac: R.pick(K.TH.ac) });
    for (const k of T.gd) {
      if (k === 'veg' && !snow && !dry) { const ab = Math.min(a1 - 1, a0 + 1 + Math.round((a1 - a0) * .6)); for (let i = 0; i < 3; i++) { const r = take(a0 + 1, ab, 3, 3); if (!r || r[0] - b0 < 9) break; fbx(a0 + 1, r[0], 0, ab, r[1], 0, C.soil); for (let a = a0 + 2; a < ab; a += 2) fbx(a, r[0] + 1, 1, a, r[0] + 1, 1, C.veg); } }
      else if (k === 'green' && a1 - a0 > 24) {   // a greenhouse: glass on a frame, a door at its front end, two beds along the sides
        const r = take(a1 - 20, a1 - 2, Math.min(33, b1 - b0 - 8), 4); if (!r || r[1] - r[0] < 14) continue;
        const s0 = a1 - 20, s1 = a1 - 2, e0 = r[0], e1 = r[1], dm = (s0 + s1) >> 1;
        fbx(s0, e0, 0, s1, e1, 0, C.conc);
        for (const a of [s0, s1]) fbx(a, e0, 1, a, e1, 12, C.glass, 1);
        fbx(s0, e1, 1, s1, e1, 12, C.glass, 1); fbx(s0, e0, 1, dm - 2, e0, 12, C.glass, 1); fbx(dm + 2, e0, 1, s1, e0, 12, C.glass, 1); fbx(dm - 1, e0, 11, dm + 1, e0, 12, C.glass, 1);
        fbx(s0, e0, 13, s1, e1, 13, C.glass, 1);
        for (const a of [s0, s1]) for (const bb of [e0, e1]) fbx(a, bb, 1, a, bb, 13, I.dark, 1);
        for (const [aa, ab] of [[s0 + 1, s0 + 5], [s1 - 5, s1 - 1]]) { fbx(aa, e0 + 3, 1, ab, e1 - 1, 1, C.soil); for (let bb = e0 + 4; bb < e1 - 1; bb += 2) fbx(aa + 1, bb, 2, ab - 1, bb, 2 + (bb & 2 ? 1 : 0), C.veg); }
        const w = wpt(s0, e0), w2 = wpt(s1, e1); q.E.outs.push({ k: 'green', x0: Math.min(w[0], w2[0]), z0: Math.min(w[1], w2[1]), x1: Math.max(w[0], w2[0]), z1: Math.max(w[1], w2[1]), seed: 0 });
      }
      else if (k === 'fruit' && !dry) { for (let i = 0; i < 2; i++) for (let t = 0; t < 6; t++) { const a = R.int(a0 + 4, Math.max(a0 + 4, a1 - 4)), b = R.int(b0 + 4, Math.max(b0 + 4, b1 - 4)); if (!free(a, b)) continue; const p = wpt(a, b); q.K.tree(p[0], p[1], R.int(10, 14)); used.push([a - 1, a + 1, b - 1, b + 1]); break; } }
      else if (k === 'tree' && R() < .6) { for (const [a, b] of [[(a0 + a1) >> 1, b1 - 3], [a0 + ((a1 - a0) >> 2) + 2, b1 - 9], [(a0 + a1) >> 1, (b0 + b1) >> 1]]) { if (!free(a, b)) continue; const p = wpt(a, b); q.K.tree(p[0], p[1], R.int(11, 16)); used.push([a - 1, a + 1, b - 1, b + 1]); break; } }
      else if (k === 'shed' && a1 - a0 > 16) { const sw = a1 - a0 >= 24 ? 14 : 12, r = take(a1 - sw, a1 - 1, sw + 4, 5); if (r) this.out(q, B, 'shed', a1 - sw, r[0], a1 - 1, r[1], run, cols()); }
      else if (k === 'loo') { const r = take(a0, a0 + 8, 10, 4); if (r) this.out(q, B, 'wc', a0, r[0], a0 + 8, r[1], run, Object.assign(cols(), { wl: I.dark2 })); }
      else if (k === 'barrel') fbx(a1 - 3, b0, 0, a1 - 1, b0 + 2, 5, C.blue, 1);
      else if (k === 'compost') { const r = take(a0, a0 + 5, 6, 0); if (r) fbx(a0, r[0], 0, a0 + 5, r[1], 3, I.dark2, 1); }
      else if (k === 'tramp' && R() < .35 && a1 - a0 > 30) { const r = take(a0 + 5, a0 + 19, 15, 0); if (!r) continue; const ca = a0 + 12, cb = r[0] + 7;
        for (const [da, db] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) fbx(ca + da, cb + db, 0, ca + da, cb + db, 3, I.dark); fbx(ca - 7, cb - 7, 4, ca + 7, cb + 7, 4, I.dark); fbx(ca - 7, cb - 7, 5, ca + 7, cb - 7, 5, C.blue); fbx(ca - 7, cb + 7, 5, ca + 7, cb + 7, 5, C.blue); }
      else if (k === 'pool' && !snow && R() < .3 && a1 - a0 > 40 && b1 - b0 > 30) { const r = take(a0 + 6, a1 - 6, 19, 3); if (!r) continue; const p = B(a0 + 6, r[0]), p2 = B(a1 - 6, r[1]); q.paint(Math.min(p[0], p2[0]), Math.min(p[1], p2[1]), Math.max(p[0], p2[0]), Math.max(p[1], p2[1]), SM.PLAZA);
        const p3 = B(a0 + 9, r[0] + 3), p4 = B(a1 - 9, r[1] - 3); q.paint(Math.min(p3[0], p4[0]), Math.min(p3[1], p4[1]), Math.max(p3[0], p4[0]), Math.max(p3[1], p4[1]), SM.WATER); }
      else if (k === 'bath' && R() < .6 && a1 - a0 > 30) { const r = take(a1 - 26, a1 - 2, 21, 5); if (r) this.out(q, B, 'banya', a1 - 26, r[0], a1 - 2, r[1], run, Object.assign(cols(), { wl: I.dark2, chim: 2 })); }   // a banya (a log sauna)
    }
  },
  // the shared things: wu × wd cells in the estate frame (u across, w in), mk builds one on fit q (u0..u1, w0..w1, face: where its front looks)
  ITEM: {
    guard: { hut: 1, wu: 28, wd: 28, mk(E, c, q) { E.hut(c, q, 24, 24, 'tnh', null); } },
    board: { hut: 1, wu: 42, wd: 36, mk(E, c, q) { E.hut(c, q, 38, 32, 'dch', null); } },
    shop: { hut: 1, wu: 42, wd: 40, mk(E, c, q) { E.hut(c, q, 38, 36, 'dch', 'general'); } },
    hall: { hut: 1, wu: 56, wd: 56, mk(E, c, q) { E.hut(c, q, 50, 50, 'dch', VENUES.chapel ? 'chapel' : null); } },
    club: { hut: 1, wu: 66, wd: 52, mk(E, c, q) { E.hut(c, q, 62, 48, c.T.fa === 'dch' ? 'dch' : 'tnh', c.T.lane === 'path' ? 'tavern' : VENUES.gym ? 'gym' : 'cafe'); } },
    car: { wu: 28, wd: g => clamp((g.GZ - 6) / 14 | 0, 3, 5) * 14 + 1, mk(E, c, q) {
      const n = Math.max(3, Math.min(5, (q.w1 - q.w0) / 14 | 0)), r0 = c.F.rc(q.u0, q.w0, q.u1, q.w0 + n * 14, q.face);
      c.A.carpark(r0); c.P.parking[c.P.parking.length - 1].est = 1;
    } },
    pool: { wu: 80, wd: 52, mk(E, c, q) {
      c.paint(q.u0, q.w0, q.u1, q.w1, SM.PLAZA); c.paint(q.u0 + 10, q.w0 + 10, q.u1 - 10, q.w1 - 10, SM.WATER);
      for (let u = q.u0 + 12; u < q.u1 - 12; u += 14) c.box(u, q.w0 + 3, 0, u + 3, q.w0 + 8, 1, c.C.white);   // loungers
      E.fence(c.box, c.C, 'glass', q.u0, q.w0, q.u1, q.w0); E.fence(c.box, c.C, 'glass', q.u0, q.w1, q.u1, q.w1); E.fence(c.box, c.C, 'glass', q.u0, q.w0, q.u0, q.w1); E.fence(c.box, c.C, 'glass', q.u1, q.w0, q.u1, q.w1, [((q.w0 + q.w1) >> 1) - 3, ((q.w0 + q.w1) >> 1) + 3]);
    } },
    play: { wu: 60, wd: 56, mk(E, c, q) {
      c.paint(q.u0, q.w0, q.u1, q.w1, SM.PARK); const cu = (q.u0 + q.u1) >> 1, cw = (q.w0 + q.w1) >> 1;
      for (const [k, du, dw] of [[0, -14, -12], [1, 12, -10], [2, -10, 14]]) { if (q.w0 + 8 > cw + dw || cw + dw > q.w1 - 8) continue; const p = c.W2(cu + du, cw + dw); c.A.play(p[0], p[1], k, !(c.F.d & 1)); }
      const b = c.W2(cu + 14, Math.min(q.w1 - 6, cw + 14)); c.A.bench(b[0], b[1], !(c.F.d & 1), 1);
    } },
    green: { wu: 50, wd: 40, mk(E, c, q) {
      c.paint(q.u0, q.w0, q.u1, q.w1, SM.PARK); const cu = (q.u0 + q.u1) >> 1, cw = (q.w0 + q.w1) >> 1;
      for (let i = 0; i < 3; i++) { const p = c.W2(c.R.int(q.u0 + 6, Math.max(q.u0 + 6, q.u1 - 6)), c.R.int(q.w0 + 6, Math.max(q.w0 + 6, q.w1 - 6))); c.K.tree(p[0], p[1], c.R.int(13, 20)); }
      const b = c.W2(cu, cw); c.A.bench(b[0], b[1], !(c.F.d & 1), -1);
    } },
    tower: { wu: 30, wd: 30, mk(E, c, q) {
      const cu = (q.u0 + q.u1) >> 1, cw = (q.w0 + q.w1) >> 1, h = 44;
      for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) c.box(cu + a, cw + b, 0, cu + a, cw + b, h, c.C.tank, 1);
      for (let y = 10; y < h; y += 12) { c.box(cu - 5, cw - 5, y, cu + 5, cw - 5, y, c.C.tank); c.box(cu - 5, cw + 5, y, cu + 5, cw + 5, y, c.C.tank); }
      c.box(cu - 7, cw - 7, h + 1, cu + 7, cw + 7, h + 14, c.C.tank, 1); c.box(cu - 6, cw - 6, h + 15, cu + 6, cw + 6, h + 15, c.I.dark, 1);
      c.paint(cu - 6, cw - 6, cu + 6, cw + 6, SM.BLD);
    } },
    pond: { wu: 46, wd: 36, mk(E, c, q) { c.paint(q.u0 + 3, q.w0 + 3, q.u1 - 3, q.w1 - 3, SM.WATER); c.box(q.u0 + 3, q.w0 + 1, 0, q.u1 - 3, q.w0 + 1, 2, c.C.wall); } },   // the fire pond (СП 53.13330 5.9), a rail on the lane side
    bins: { wu: 24, wd: 18, mk(E, c, q) {
      c.paint(q.u0, q.w0, q.u1, q.w1, SM.PLAZA); c.box(q.u0, q.w1, 0, q.u1, q.w1, 7, c.C.conc); c.box(q.u0, q.w0, 0, q.u0, q.w1, 7, c.C.conc); c.box(q.u1, q.w0, 0, q.u1, q.w1, 7, c.C.conc);   // three walls 1.5 m (5.11)
      for (let i = 0; i < 3; i++) c.box(q.u0 + 2 + i * 7, q.w0 + 4, 0, q.u0 + 6 + i * 7, q.w0 + 10, 6, [c.C.green, c.C.blue, c.I.dark][i], 1);
    } },
  },
  // a small building of the estate (a guard house, the board, a shop, the club): its front to the lane; k: the venue in it (null: none)
  hut(c, q, wu, wd, fa, k) {
    const { F, P, K, A, R } = c, in_ = q.face === F.in && !q.head, u1 = (in_ ? !q.sd : q.face === F.pu) ? q.u1 : q.u0 + wu - 1, u0 = u1 - wu + 1, w1 = in_ ? c.g.GZ - 3 : Math.min(q.w1, q.w0 + wd - 1);   // (in_: at the cross lane, its front to it)
    const r0 = F.rc(u0, in_ ? w1 - wd + 1 : q.w0, u1, w1, q.face);
    const mm = K.mass([r0.x0 + P.ox, r0.z0 + P.oz, r0.x1 + P.ox, r0.z1 + P.oz], r0.dir, { n: 1, fa, roof: fa === 'dch' ? 'gf' : 'flat', k: .8, wl: R.pick(K.TH.walls), w2: R.pick(K.TH.tr), ac: R.pick(K.TH.ac) });
    const bd = A.gar.build(mm.vols); if (k && VENUES[k]) A.shop(bd, mm.G, r0.dir, k);
    for (let z = r0.z0; z <= r0.z1; z++) for (let x = r0.x0; x <= r0.x1; x++) if (x >= 0 && z >= 0 && x < P.S && z < P.S) P.m[z * P.S + x] = SM.BLD;
  },
};

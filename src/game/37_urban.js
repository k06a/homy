// ---------- town planning: districts, what stands where, where cars drive and park (towns and cities) ----------
// A town is planned the way a real one works, in three small generators on top of the street plan of 34_settle.js:
//   1. districts (Urban.zone) — the middle is the centre, the rest is cut into quarters around it; every quarter gets a role:
//        core — the centre: bank, post, offices, shops of things, cafés;        fun  — the leisure quarter of a city: cafés, bars, pizza, ice cream;
//        work — the business quarter: offices and workshops, big car parks;     res  — a residential quarter: homes, and by its middle a
//        neighbourhood centre: the grocery, a bakery or a café, a pharmacy or a barber.
//      The role decides what a building of the quarter becomes (Urban.shopP: how often a ground floor is a venue; Urban.pick: which one;
//      Urban.band: how tall the architect builds) and how many car parks the quarter gets (Urban.lotsG).
//   2. the car net (Urban.net) — the street pieces of the plan cut where they meet: nodes and edges with a width. A stall of a car park
//      knows the point of the street it is entered from (its gate).
//   3. a drive (Urban.drive) — from one stall to another: backwards out of the stall, along the right-hand lane of the shortest way
//      (broad streets are preferred, lanes are the last resort and slow), nose first into the other stall. A list of points with the
//      time at each, so that where a car is follows from the clock alone (77_folk_cars.js).
// Nothing here is stored: districts, net and drives are pure functions of the plan, and the plan of the seed.
const URB_ROLE = { core: ['🏛️', tr('Центр', 'Centre')], fun: ['🎭', tr('Весёлый квартал', 'Leisure quarter')], work: ['🏢', tr('Деловой квартал', 'Business quarter')], res: ['🏘️', ''] };
// residential quarters are named by where they lie (the octant of the compass, +x east, +z south)
const URB_DIR = [tr('Восточный район', 'East End'), tr('Юго-восточный район', 'South-East End'), tr('Южный район', 'South End'), tr('Юго-западный район', 'South-West End'),
  tr('Западный район', 'West End'), tr('Северо-западный район', 'North-West End'), tr('Северный район', 'North End'), tr('Северо-восточный район', 'North-East End')];
// what the ground floors of a quarter become: venue kind → weight
const URB_MENU = {
  core: { office: 5, bank: 2, clothes: 3, books: 2, tech: 2, cafe: 3, pharmacy: 1.5, flowers: 1.5, barber: 1.5, toys: 1, post: 1, bakery: 1.5, pizza: 1.5, bar: 1.5, ice: 1, pets: 1, hardware: 1, grocery: 1, tavern: 1 },
  fun: { cafe: 5, bar: 5, pizza: 4, ice: 3, tavern: 3, books: 1, clothes: 1.5, toys: 1, flowers: 1, bakery: 1 },
  work: { office: 10, works: 5, cafe: 1.5, hardware: 1.5, tech: 1, laundry: .5 },
  res: { grocery: 2, general: 2, bakery: 3, green: 2, butcher: 1.5, fish: 1, pharmacy: 2, barber: 2, laundry: 2, flowers: 1.5, pets: 1, cafe: 2, ice: 1 },
};
// the venues a quarter must have, in the order they are given out (a town has no leisure quarter: its centre is where people go out)
const URB_MUST = {
  core: [['cafe', 'bank', 'post', 'office', 'bar', 'pizza', 'office', 'clothes', 'ice'], ['bank', 'office', 'cafe', 'office', 'post', 'clothes', 'office', 'books', 'office']],
  fun: [[], ['cafe', 'bar', 'pizza', 'ice', 'bar', 'cafe', 'tavern']],
  work: [['office', 'office', 'works', 'cafe', 'office', 'works'], ['office', 'office', 'works', 'cafe', 'office', 'works', 'office', 'office']],
};
// The homes a residential quarter has when its first shops come (zn.mh). A quarter was given its grocery at the first shop lot met
// after its tenth home, and a quarter that ended with eight to ten homes had none: its lots were cut before the count was reached
// (six of 44 quarters of the towns of tools/urban.test.mjs). Since URB_SHOP_GW the shops come with the eighth home: a quarter the size of a neighbourhood has its grocery.
// Since URB_SHOP1_GW only the first of them, the grocery, comes that early and the others wait for the tenth home as before: three
// shops at eight homes stood on the lots of homes (the places of tools/meet.test.mjs: 405 homes → 391, under what its law may cost).
const URB_SHOP_GW = 134, URB_SHOP1_GW = 135, URB_SHOP_H = [10, 8];
const URB_SOON = 2;   // ms of the build of a car net a call of one who can come again gives (Urban.soon)
const URB_LOCAL = ['pharmacy', 'barber', 'laundry'];
const URB_CLIMB = 2;   // cells: the step wheels climb (DRIVE_STEP of 78_drive.js, which is loaded after the towns and not at all where only plans are made)
const URB_ROOF = 8;   // cells over the street: what hangs higher (the arm of a lamp, an awning, an arch) a car drives under
const URB_ROOM = 7;   // cells from the middle of a car to what stands on a square: half the width of a car and the room it is passed with
const URB_V = [28, 21, 11, 5];
const URB_HW = 5;   // half the width of a car (1.8 m) with a hand's breadth to spare, in cells of 20 cm: Urban.hits
const URB_AX = 6.5;   // half the wheelbase of a car, cells (2.6 m between the axles): the two points of a way a body is driven by (Urban.at2)
const URB_OUT = 20;   // straight out of a stall and straight into it, cells from its middle (a stall may ask for more: q.out, a garage)
const URB_BACK = 9;   // how far behind the start of its way the tail of a car comes when it backs out of a stall (Urban.lane)
const URB_FW = [[0, 1], [-1, 0], [0, -1], [1, 0]];   // where the nose of a car in a stall of a car park points, by lot.dir (yaw 0, -90°, 180°, 90°)   // how fast a car goes, cells a second: a broad street, a street, a lane, in and out of a stall

const Urban = {
  // ---- 1. districts ----
  // o: { c — the middle of the plan (local cells), Re — the radius of the built town, plaza }
  zone(P, s, o) {
    const R = RNG((s.seed ^ 0x2b7e15) >>> 0), kind = s.kind, c = o.c, Re = o.Re, city = kind === 2 ? 1 : 0, rc = Re * (city ? .3 : .34) + Math.abs(o.plaza[2]) * .3, n = city ? R.int(6, 8) : R.int(4, 5), a0 = R() * TAU, Z = [];
    const old = s.style === 'rustic' || s.style === 'tropic' || s.style === 'adobe' || s.style === 'nordic', ok = k => { const T = VENUES[k]; return !!T && (!old || !!T.old || !!T.urb); };
    const used = {};
    const mh = ((P.L && P.L.T || 0).gw | 0) >= URB_SHOP_GW ? URB_SHOP_H[1] : URB_SHOP_H[0];
    const m1 = ((P.L && P.L.T || 0).gw | 0) >= URB_SHOP1_GW;
    const mk = (role, x, z, a) => {
      const T = URB_ROLE[role], i = Z.length; let nm = T[1];
      if (role === 'res') { let d = ((Math.round(a / (TAU / 8)) % 8) + 8) % 8; for (let t = 0; t < 8 && used[d]; t++) d = (d + (t & 1 ? 8 - t : t) + 1) % 8; used[d] = 1; nm = URB_DIR[d]; }
      const must = (role === 'res' ? ['grocery', i & 1 ? 'bakery' : 'cafe', URB_LOCAL[i % 3]].concat(city ? [URB_LOCAL[(i + 1) % 3]] : []) : URB_MUST[role][city]).filter(ok);
      const zn = { i, role, x: P.ox + x, z: P.oz + z, lx: x, lz: z, e: T[0], nm, cn: {}, shops: 0, homes: 0, must, cap: must.length, mh, m1 };
      Z.push(zn); return zn;
    };
    mk('core', c, c, 0);
    const roles = []; for (let i = 0; i < n; i++) roles.push('res');
    const w0 = R.int(0, n - 1); roles[w0] = 'work';
    if (city) { roles[(w0 + (n >> 1)) % n] = 'work'; roles[(w0 + 1 + R.int(0, 1)) % n] = 'fun'; }
    for (let i = 0; i < n; i++) { const a = a0 + (i + R.range(-.18, .18)) / n * TAU, r = Re * R.range(.58, .68); mk(roles[i], c + Math.cos(a) * r, c + Math.sin(a) * r, a); }
    P.zones = Z; P.urb = { rc, c, R, old };
    P.zoneAt = this.zoneFn(P);
    return P.urb;
  },
  // the district of a cell of the plan, from what the plan holds (P.zones, P.urb): a plan that came from a worker gets its own (Settle.pgot)
  zoneFn(P) {
    const Z = P.zones, c = P.urb.c, rc = P.urb.rc;
    return (lx, lz) => { if (Math.hypot(lx - c, lz - c) < rc) return Z[0]; let b = Z[1], bd = 1e18; for (let i = 1; i < Z.length; i++) { const q = Z[i], d = (q.lx - lx) * (q.lx - lx) + (q.lz - lz) * (q.lz - lz); if (d < bd) { bd = d; b = q; } } return b; };
  },
  // the district of a point of the world (null outside a planned town)
  at(P, x, z) { return P.zoneAt ? P.zoneAt(x - P.ox, z - P.oz) : null; },
  // the height band the architect builds in (0 — the tall middle … 2 — the low edge): the centre and the business quarter are tall, homes are low
  band(zn, z) { return zn.role === 'core' ? 0 : zn.role === 'work' || zn.role === 'fun' ? Math.min(z, 1) : Math.max(z, 1); },
  // how often the ground floor of a building here is a venue (p — what the building type would do by itself; P.zone, P.znear are set by the lot being built)
  // will a lot of the quarter most likely hold a venue (the first line of shopP read before the lot is placed)? Then the lot is asked as
  // deep as a house over a shop wants (Arch.next): the quarter chose the venue after the lot was cut, and a house on a lot
  // too shallow for a stair hall behind the sales floor stayed one storey, with no flat over the shop
  // the homes a residential quarter has when its next shop comes (URB_SHOP_H)
  mh(Z) { return Z.m1 && Z.must.length < Z.cap ? URB_SHOP_H[0] : Z.mh; },
  shopLot(Z) { return Z.role === 'res' ? Z.must.length > 0 && Z.homes >= this.mh(Z) : Z.must.length > 0 || Z.shops < Z.cap * 2; },
  shopP(P, p) {
    const Z = P.zone;
    if (Z.role === 'res') return (P.znear || Z.homes >= this.mh(Z)) && Z.must.length ? 1 : Z.shops < Z.cap + 2 ? Math.min(p, .5) * .12 : 0;
    const r = Z.must.length ? 1 : Z.shops >= Z.cap * 2 ? Math.min(p, .5) * .3 : Math.max(p, Z.role === 'work' ? .45 : .7);   // past twice the musts a quarter fills up with homes
    return P.ep && P.epX ? Epoch.shopBoost(P, P.epX, P.epZ, r) : r;
  },
  // which venue: first what the quarter must have, then by its menu (a kind that is already there is less likely)
  pick(P, s, rnd) {
    const Z = P.zone, cn = Z.cn, old = P.urb.old, M = (P.menu || URB_MENU)[Z.role]; let k = null;
    if (Z.must.length && (Z.role !== 'res' || P.znear || Z.homes >= this.mh(Z))) k = Z.must.shift();
    else { let sum = 0; const wt = q => VENUES[q] && (!old || VENUES[q].old || VENUES[q].urb) ? M[q] / (1 + 3 * (cn[q] || 0)) : 0; for (const q in M) sum += wt(q); let r = rnd() * sum; for (const q in M) { r -= wt(q); if (r < 0) { k = q; break; } } if (!k) k = 'grocery'; }
    cn[k] = (cn[k] || 0) + 1; Z.shops++; return k;
  },
  // car parks of the quarters, each beside a street a car can drive: homes get places for the cars of those who live there, the business quarter for
  // those who work there. o: { place, carpark, segs, m, S } of Settle.plan
  lots(P, s, o) { const g = this.lotsG(P, s, o); while (!g.next().done); },
  // (a generator: a step of the plan ends after the fronts of a quarter are listed and after its car parks, Settle.step)
  *lotsG(P, s, o) {
    const R = P.urb.R, city = s.kind === 2, m = o.m, S = o.S, cm = P.urb.c;
    for (const zn of P.zones) {
      let need = zn.role === 'res' ? (city ? 4 : 3) : zn.role === 'work' ? 3 : zn.role === 'fun' ? 2 : 1; const C = [], got = [];
      for (const [ax, az, bx, bz, w, sw, len] of o.segs) {
        if (w < 4) continue; const ux = (bx - ax) / len, uz = (bz - az) / len;
        for (let t = Math.min(6, len / 2); t < len; t += 12) for (const sd of [1, -1]) { const px = Math.round(ax + ux * t - uz * (w + sw + 15) * sd), pz = Math.round(az + uz * t + ux * (w + sw + 15) * sd); if (px < 4 || pz < 4 || px >= S - 4 || pz >= S - 4 || P.zoneAt(px, pz) !== zn) continue; C.push([Math.hypot(px - zn.lx, pz - zn.lz) + R() * 50 + (w < 5 ? 80 : 0), px, pz]); }
      }
      C.sort((a, b) => a[0] - b[0]); yield 'urban lots';
      for (const q of C) {
        if (!need) break; if (m[q[2] * S + q[1]] || got.some(g => Math.hypot(g[0] - q[1], g[1] - q[2]) < 70)) continue;
        const n = zn.role === 'work' ? R.int(5, 7) : R.int(5, 7), r = o.place(q[1], q[2], n * 12 + 1, 26, 0, 1) || o.place(q[1], q[2], 37, 26, 0, 1); if (!r) continue;
        // (a car park of a quarter of homes that lies further from the middle of the town than the middle of its quarter is a row of
        // garages where the land behind it is free, Urban.garLot)
        if (o.garrow && zn.role === 'res' && Math.hypot(q[1] - cm, q[2] - cm) > Math.hypot(zn.lx - cm, zn.lz - cm) && this.garLot(r, m, S, GAR_DEEP - 26)) o.garrow(r); else { o.carpark(r); P.parking[P.parking.length - 1].zn = zn.i; }
        got.push([q[1], q[2]]); need--;
      }
      o.resat(1); yield 'urban lots';
    }
  },
  // The lot r of a car park (local cells, its front on the side r.dir) as the lot of a row of garages: grown k cells at its back and, a
  // garage at a time, along its front to either side (to five garages), wherever that land and a cell round it is free. Before the
  // whole of its front lies a carriageway with nothing but open ground and its pavement between, GAR_FORE cells at most: that ground
  // is the forecourt of the row, paving from the doors to the street, and the street is GAR_WIDE cells of roadway and pavement
  // across: the tail of a car that turns out of a door comes that far (a car park in the depth of a block, with a yard, a footpath
  // or a narrow lane before it, stays a car park). true: r is that lot now (two garages at least)
  garLot(r, m, S, k) {
    const hz = !(r.dir & 1), bx = r.dir === 1 ? -1 : r.dir === 3 ? 1 : 0, bz = r.dir === 0 ? 1 : r.dir === 2 ? -1 : 0;
    // the rectangle a..b along the front, c..d cells into the lot from its front line (c = -1: the line of cells before the front)
    const rc = (a, b, c, d) => { const f0 = r.dir === 0 ? r.z0 : r.dir === 2 ? r.z1 : r.dir === 1 ? r.x1 : r.x0, u0 = hz ? r.x0 : r.z0, lo = Math.min(c, d), hi = Math.max(c, d), p = f0 + (hz ? bz : bx) * lo, q = f0 + (hz ? bz : bx) * hi; return hz ? [u0 + a, Math.min(p, q), u0 + b, Math.max(p, q)] : [Math.min(p, q), u0 + a, Math.max(p, q), u0 + b]; };
    const all = (e, f) => { if (e[0] < 0 || e[1] < 0 || e[2] >= S || e[3] >= S) return false; for (let z = e[1]; z <= e[3]; z++) for (let x = e[0]; x <= e[2]; x++) if (!f(m[z * S + x])) return false; return true; };
    // the forecourt before the cells a..b of the front (put: make it paving)
    const at = (u, c) => { const e = rc(u, u, c, c); return e[0] < 0 || e[1] < 0 || e[0] >= S || e[1] >= S ? -1 : e[1] * S + e[0]; }, way = v => v === SM.ROAD || v === SM.LINE;
    const fore = (a, b, put) => {
      for (let u = a; u <= b; u++) for (let c = -1; ; c--) {
        const i = at(u, c); if (c < -GAR_FORE || i < 0) return false; const v = m[i];
        if (way(v)) { for (let k = 1; k < GAR_WIDE; k++) { const j = at(u, c - k), w = j < 0 ? SM.BLD : m[j]; if (!way(w) && w !== SM.WALK && w !== SM.PLAZA) return false; } break; }
        if (v && v !== SM.WALK && v !== SM.PLAZA) return false; if (put && !v) m[i] = SM.LOT;
      }
      return true;
    };
    let len = (hz ? r.x1 - r.x0 : r.z1 - r.z0) + 1, a0 = 0, a1 = len - 1; const dep = (hz ? r.z1 - r.z0 : r.x1 - r.x0) + 1, free = v => !v;
    if (len < 2 * GAR_PIT + 1 || !all(rc(-1, len, dep, dep + k), free) || !fore(0, len - 1)) return false;
    for (let n = Math.floor((len - 1) / GAR_PIT), go = 1; go && n < 5;) { go = 0;
      for (const sd of [1, -1]) { if (n >= 5) break; const p0 = sd > 0 ? a1 + 1 : a0 - GAR_PIT, p1 = p0 + GAR_PIT - 1; if (all(rc(p0 - (sd < 0 ? 1 : 0), p1 + (sd > 0 ? 1 : 0), 0, dep + k), free) && fore(p0, p1)) { if (sd > 0) a1 = p1; else a0 = p0; n++; go = 1; } } }
    fore(a0, a1, 1); const e = rc(a0, a1, 0, dep + k - 1); r.x0 = e[0]; r.z0 = e[1]; r.x1 = e[2]; r.z1 = e[3];
    return true;
  },
  // when the plan is done: every door, venue and car park learns its quarter; the street pieces a car can drive are kept for the net
  finish(P, s, o) {
    for (const L of [P.homes, P.shops, P.parking]) for (const q of L) if (q.zn == null) q.zn = this.at(P, q.x, q.z).i;
    for (const zn of P.zones) { zn.homes = 0; zn.shops = 0; } for (const h of P.homes) P.zones[h.zn].homes++; for (const sh of P.shops) P.zones[sh.zn].shops++;
    const rd = []; for (const g of o.segs) if (g[4] >= 4) rd.push([g[0] + P.ox, g[1] + P.oz, g[2] + P.ox, g[3] + P.oz, g[4], g[7]]);
    P.rd = this.ave(P, rd);
  },
  // the avenue from the home street and the roundabout it ends in, as street pieces [x0, z0, x1, z1, half width] (world cells) added to rd.
  // Streets with lanes give each piece its profile too: the avenue one lane each way (6.5 off the middle, as
  // Town drives it), the roundabout one-way anticlockwise on the map (the way Town.path goes round it)
  ave(P, rd) {
    const a = P.ave; if (!a) return rd;
    const cx = a.x, cz = P.oz + (P.S >> 1), n = Math.max(12, Math.round(TAU * a.rr / 16));
    const av = Object.assign(Street.mk(0, 1, 0, 13, 0, 0, 0), { av: 1, id: -1 }), rg = Object.assign(Street.mk(1, 1, 1, 11, 0, 0, 0), { av: 1, id: -2 });
    rd.push([cx, a.z0 - 2, cx, a.z1 + 8, 13, av]);
    for (let i = 0; i < n; i++) { const p = i / n * TAU, q = (i + 1) / n * TAU; rd.push([cx + Math.cos(q) * a.rr, cz + Math.sin(q) * a.rr, cx + Math.cos(p) * a.rr, cz + Math.sin(p) * a.rr, 7, rg]); }
    return rd;
  },

  // ---- 2. the car net ----
  // the street pieces G = [[x0, z0, x1, z1, half width, profile (see Street)], …] cut where they meet (chk(ax, az, bx, bz): may an
  // edge join the two points): { N: [{ x, z, e: [edge numbers], g: the part of the net }], E: [{ a, b, w, len, c (the price of a car: lanes are dear),
  // p: the profile (a one-way piece is driven from a to b), gi, t0, t1: the piece and the part of it }], main: the biggest part }. Also the streets of the navigator (73_navi.js)
  graph(G, chk, old) { const g = this.graphG(G, chk, old); let r; while (!(r = g.next()).done); return r.value; },
  // (the same in steps: a yield every 16 pieces of each pass; who asks at once runs it to its end, so the net is the same net)
  *graphG(G, chk, old) {
    const n = G.length, cuts = G.map(() => [0, 1]), links = [], N = [], E = [], hash = new Map();
    const pt = (g, t) => [g[0] + (g[2] - g[0]) * t, g[1] + (g[3] - g[1]) * t];
    for (let i = 0; i < n; i++) {
      if (!(i & 15) && i) yield;
      const a = G[i], ax0 = Math.min(a[0], a[2]), ax1 = Math.max(a[0], a[2]), az0 = Math.min(a[1], a[3]), az1 = Math.max(a[1], a[3]);
      for (let j = i + 1; j < n; j++) {
        const b = G[j], e = a[4] + b[4] + 4; if (Math.min(b[0], b[2]) > ax1 + e || Math.max(b[0], b[2]) < ax0 - e || Math.min(b[1], b[3]) > az1 + e || Math.max(b[1], b[3]) < az0 - e) continue;
        const rx = a[2] - a[0], rz = a[3] - a[1], sx = b[2] - b[0], sz = b[3] - b[1], d = rx * sz - rz * sx, qx = b[0] - a[0], qz = b[1] - a[1];
        if (Math.abs(d) > 1e-6) { const t = (qx * sz - qz * sx) / d, u = (qx * rz - qz * rx) / d; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) { cuts[i].push(t); cuts[j].push(u); links.push(i, t, j, u); continue; } }
        // an end of one piece on the body of the other: a T junction, or two pieces of one winding street
        // (beside the body the other piece reaches out to its half width; past its end only as far as the narrower of the two: a ring of
        // lanes round a square 33 cells from the middle of a 62-cell avenue got a spoke to the end of every piece of the avenue, and the
        // residents drove those spokes, along the avenue left of its middle: streets.test, 1.03 % of the points of their drives)
        // old: the reach of before, past the ends too. The plan of a town is made with it for good (Street.joinG decides with this net
        // which one-way pieces become two-way, the underground lays its tunnels along it: both are the land of worlds already made,
        // and tools/gen.test.mjs golden holds them). What drives reads the net without the spokes (Urban.net, Navi.tg) in every world.
        const end = (g, gi, t, h, hi) => { const p = pt(g, t), hx = h[2] - h[0], hz = h[3] - h[1], ll = hx * hx + hz * hz || 1, u0 = ((p[0] - h[0]) * hx + (p[1] - h[1]) * hz) / ll, u = clamp(u0, 0, 1), q = pt(h, u); if (Math.hypot(p[0] - q[0], p[1] - q[1]) <= (!old && (u0 < 0 || u0 > 1) ? Math.min(g[4], h[4]) : h[4]) + 2.5) { cuts[hi].push(u); links.push(gi, t, hi, u); } };
        end(a, i, 0, b, j); end(a, i, 1, b, j); end(b, j, 0, a, i); end(b, j, 1, a, i);
      }
    }
    const node = (x, z) => {
      const gx = Math.floor(x / 4), gz = Math.floor(z / 4);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const L = hash.get((gx + dx) * 65536 + gz + dz); if (L) for (const k of L) if (Math.hypot(N[k].x - x, N[k].z - z) < 3.2) return k; }
      const k = N.length, key = gx * 65536 + gz; N.push({ x, z, e: [] }); let L = hash.get(key); if (!L) hash.set(key, L = []); L.push(k); return k;
    };
    const edge = (a, b, w, p, gi, t0, t1) => { if (a === b || chk && !chk(N[a].x, N[a].z, N[b].x, N[b].z)) return; for (const k of N[a].e) { const e = E[k]; if ((e.a === a ? e.b : e.a) === b) { if (e.p && e.p.ow && (p || old) && !(p && p.ow && e.a === a)) e.p = p && !p.ow ? p : Street.two(e.p); return; } } const len = Math.hypot(N[a].x - N[b].x, N[a].z - N[b].z); N[a].e.push(E.length); N[b].e.push(E.length); E.push({ a, b, w, len, c: len * (p ? Street.cost(p) : w >= 7 ? 1 : w >= 5 ? 1.35 : 3), p, gi, t0, t1 }); };
    for (let i = 0; i < n; i++) { if (!(i & 15) && i) yield; const g = G[i], ts = cuts[i].sort((a, b) => a - b); let pr = -1, tp = 0; for (const t of ts) { const p = pt(g, t), k = node(p[0], p[1]); if (pr >= 0) edge(pr, k, g[4], g[5], i, tp, t); pr = k; tp = t; } }
    for (let k = 0; k < links.length; k += 4) { if (!(k & 63) && k) yield; const p = pt(G[links[k]], links[k + 1]), q = pt(G[links[k + 2]], links[k + 3]); edge(node(p[0], p[1]), node(q[0], q[1]), Math.min(G[links[k]][4], G[links[k + 2]][4])); }
    return { N, E, main: this.parts(N, E) };
  },
  parts(N, E) {
    let nc = 0; for (const q of N) q.g = -1;
    for (let i = 0; i < N.length; i++) { if (N[i].g >= 0) continue; const st = [i]; N[i].g = nc; while (st.length) { const k = st.pop(); for (const ei of N[k].e) { const e = E[ei], o = e.a === k ? e.b : e.a; if (N[o].g < 0) { N[o].g = nc; st.push(o); } } } nc++; }
    const size = new Int32Array(nc); for (const q of N) size[q.g]++; let main = 0; for (let i = 1; i < nc; i++) if (size[i] > size[main]) main = i;
    return main;
  },
  // the street pieces G (world cells, the profile of a street with lanes kept) where the mask under them is ok: a piece a building, a yard or a sidewalk was put over later (the stages
  // after the streets: buildings, squares) is cut there; the bits shorter than 2.5 cells are dropped
  keep(P, G, ok) {
    const m = P.m, S = P.S, at = (x, z) => { const i = Math.round(x - P.ox), j = Math.round(z - P.oz); return i < 0 || j < 0 || i >= S || j >= S ? 0 : m[j * S + i]; }, out = [];
    for (const g of G) {
      const len = Math.hypot(g[2] - g[0], g[3] - g[1]), n = Math.max(1, Math.ceil(len / 2)); let s0 = -1;
      for (let k = 0; k <= n + 1; k++) {
        const t = k / n, good = k <= n && ok(at(g[0] + (g[2] - g[0]) * t, g[1] + (g[3] - g[1]) * t));
        if (good && s0 < 0) s0 = k; else if (!good && s0 >= 0) { const e = Math.min(n, k - 1); if ((e - s0) * len / n >= 2.5 || s0 === 0 && e === n) out.push([g[0] + (g[2] - g[0]) * s0 / n, g[1] + (g[3] - g[1]) * s0 / n, g[0] + (g[2] - g[0]) * e / n, g[1] + (g[3] - g[1]) * e / n, ...g.slice(4)]); s0 = -1; }
      }
    }
    return out;
  },
  // what a car of the town drives on: the rule of the plan (Settle.drv); the paving of a square only where no street goes round it (ped: P.sqp)
  drv(v, ped, vil) { return Settle.drv(v, vil, ped); },
  // The street pieces of a plan that a car drives on [x0, z0, x1, z1, half width, profile]: one answer for a settlement of any kind. A
  // planned town has its own list (P.rd, finish); a grown village has the streets it was drawn with (P.sg), of dirt (vil) or not. While only
  // the towns had one, a village was the end of the world for whoever came along a road: he turned round before the first house, one car
  // after another on the lane itself, and the row behind him waited, though the road goes on behind the last house.
  rd(P) {
    if (P.rd) return P.rd; if (P._rd) return P._rd; const rd = [];
    for (const g of P.sg || []) if (g[4] >= 4) rd.push([g[0] + P.ox, g[1] + P.oz, g[2] + P.ox, g[3] + P.oz, g[4], g[7]]);
    return P._rd = this.ave(P, rd);
  },
  vil(P) { return !!P.s && P.s.kind === 0; },
  stands(P) {
    if (P._sb) return P._sb;
    const S = P.S, m = P.m, ox = P.ox, oz = P.oz, r = URB_ROOM, b = P._sb = new Uint8Array(S * S);
    const mark = (x0, z0, x1, z1) => {
      for (let z = Math.max(0, z0 - r - oz); z <= Math.min(S - 1, z1 + r - oz); z++)
        for (let x = Math.max(0, x0 - r - ox); x <= Math.min(S - 1, x1 + r - ox); x++) if (m[z * S + x] === SM.PLAZA) b[z * S + x] = 1;
    };
    for (const q of P.boxes || []) if (q[4] >= URB_CLIMB && q[1] <= 12) mark(q[0], q[2], q[3], q[5]);
    for (const t of P.trees || []) mark(Math.round(t.x), Math.round(t.z), Math.round(t.x), Math.round(t.z));
    return b;
  },
  // Round a square: streets that met only on a square whose furniture closes it are joined round its roadway (Kosaraju SCCs, no recursion).
  bypass(P, N, lost, go) {
    const out = [], n = N.length; if (!lost.length) return out;
    const near = (x, z) => {
      let b = -1, bd = 3.3;
      for (let k = 0; k < n; k++) { const d = Math.abs(N[k].x - x) + Math.abs(N[k].z - z); if (d < bd) { bd = d; b = k; } }
      return b;
    };
    const succ = [], pred = N.map(() => []);
    for (let k = 0; k < n; k++) { const l = go(k); succ.push(l); for (const o of l) pred[o].push(k); }
    const seen = new Uint8Array(n), order = [], comp = new Int32Array(n).fill(-1); let nc = 0;
    for (let r = 0; r < n; r++) {
      if (seen[r]) continue; const st = [[r, 0]]; seen[r] = 1;
      while (st.length) {
        const f = st[st.length - 1], l = succ[f[0]];
        if (f[1] < l.length) { const o = l[f[1]++]; if (!seen[o]) { seen[o] = 1; st.push([o, 0]); } }
        else { order.push(f[0]); st.pop(); }
      }
    }
    for (let i = n - 1; i >= 0; i--) {
      const r = order[i]; if (comp[r] >= 0) continue; const st = [r]; comp[r] = nc;
      while (st.length) { const k = st.pop(); for (const o of pred[k]) if (comp[o] < 0) { comp[o] = nc; st.push(o); } }
      nc++;
    }
    const p = new Int32Array(n); for (let i = 0; i < n; i++) p[i] = i;
    const f = i => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; }, ends = new Set(), groups = new Map();
    for (const q of lost) {
      const a = near(q[0], q[1]), b = near(q[2], q[3]); if (a < 0 || b < 0) continue;
      p[f(a)] = f(b); ends.add(a); ends.add(b);
    }
    for (const k of ends) { const g = f(k); let l = groups.get(g); if (!l) groups.set(g, l = []); l.push(k); }
    for (const K of groups.values()) {
      let cx = 0, cz = 0; for (const k of K) { cx += N[k].x; cz += N[k].z; } cx /= K.length; cz /= K.length;
      const F = K.filter(k => succ[k].length || pred[k].length).sort((a, b) => Math.atan2(N[a].z - cz, N[a].x - cx) - Math.atan2(N[b].z - cz, N[b].x - cx));
      for (let i = 0; i < F.length && F.length > 1; i++) {
        const j = (i + 1) % F.length; if (comp[F[i]] === comp[F[j]] || j === 0 && F.length === 2) continue;
        const r = this.skirt(P, N[F[i]], N[F[j]]); if (r) out.push({ a: F[i], b: F[j], pts: r.pts, w: r.w });
      }
    }
    return out;
  },
  skirt(P, A, B) {
    const S = P.S, m = P.m, sb = this.stands(P), M = 70, CL = 6;
    const x0 = Math.max(0, Math.round(Math.min(A.x, B.x) - P.ox) - M), z0 = Math.max(0, Math.round(Math.min(A.z, B.z) - P.oz) - M);
    const x1 = Math.min(S - 1, Math.round(Math.max(A.x, B.x) - P.ox) + M), z1 = Math.min(S - 1, Math.round(Math.max(A.z, B.z) - P.oz) + M);
    const W = x1 - x0 + 1, H = z1 - z0 + 1; if (W < 2 || H < 2) return null;
    const cl = new Uint8Array(W * H), Q = new Int32Array(W * H); let h = 0, t = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = (z0 + j) * S + x0 + i;
      if (this.drv(m[k], P.sqp) && Settle.offSq(P, x0 + i + P.ox, z0 + j + P.oz) && !sb[k]) cl[j * W + i] = 255; else Q[t++] = j * W + i;
    }
    while (h < t) {
      const c = Q[h++], i = c % W, j = (c / W) | 0, v = cl[c] + 1; if (v > CL) continue;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= H) continue;
        const o = b * W + a; if (cl[o] > v) { cl[o] = v; Q[t++] = o; }
      }
    }
    for (let c = 0; c < W * H; c++) if (cl[c] > CL) cl[c] = CL;
    const cell = q => { const i = Math.round(q.x - P.ox) - x0, j = Math.round(q.z - P.oz) - z0; return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
    const a = cell(A), b = cell(B); if (a < 0 || b < 0 || !cl[a] || !cl[b]) return null;
    const d = new Float64Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), hp = [], hk = [];
    const push = (c, k) => {
      let i = hp.length; hp.push(c); hk.push(k);
      while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hp[i] = hp[p]; hk[i] = hk[p]; i = p; }
      hp[i] = c; hk[i] = k;
    };
    const pop = () => {
      const top = hp[0], c = hp.pop(), k = hk.pop(), len = hp.length;
      if (len) {
        let i = 0;
        for (;;) { let q = 2 * i + 1; if (q >= len) break; if (q + 1 < len && hk[q + 1] < hk[q]) q++; if (hk[q] >= k) break; hp[i] = hp[q]; hk[i] = hk[q]; i = q; }
        hp[i] = c; hk[i] = k;
      }
      return top;
    };
    d[a] = 0; push(a, 0);
    while (hp.length) {
      const k = hk[0], c = pop(); if (k > d[c]) continue; if (c === b) break; const i = c % W, j = (c / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const u = i + di, v = j + dj; if (u < 0 || v < 0 || u >= W || v >= H) continue;
        const o = v * W + u, r = cl[o]; if (!r) continue;
        const f = k + (di && dj ? 1.414 : 1) * (1 + (CL - r) * 1.5 + (m[(z0 + v) * S + x0 + u] === SM.PLAZA ? 3 : 0));
        if (f < d[o]) { d[o] = f; from[o] = c; push(o, f); }
      }
    }
    if (from[b] < 0) return null;
    const path = []; for (let c = b; c >= 0; c = from[c]) path.push(c); path.reverse();
    const room = c => cl[c], see = (p, q) => {
      const pi = p % W, pj = (p / W) | 0, qi = q % W, qj = (q / W) | 0, l = Math.ceil(Math.hypot(qi - pi, qj - pj)), need = Math.min(3, room(p), room(q));
      for (let k = 1; k < l; k++) { const c = Math.round(pj + (qj - pj) * k / l) * W + Math.round(pi + (qi - pi) * k / l); if (cl[c] < need) return false; }
      return true;
    };
    const pts = []; let w = CL, i = 0;
    while (i < path.length - 1) {
      let j = Math.min(path.length - 1, i + 60); while (j > i + 1 && !see(path[i], path[j])) j--; i = j;
      if (i < path.length - 1) { const c = path[i]; pts.push([x0 + c % W + P.ox, z0 + ((c / W) | 0) + P.oz]); w = Math.min(w, room(c)); }
    }
    return { pts, w: Math.max(3, w) };
  },
  net(P) { if (!P.net) { const g = P.netg || (P.netg = this.netG(P)); while (!g.next().done); P.netg = null; } return P.net; },
  // (the lines of the network that end in the settlement come with its piece of the world, 'cprep' of Facts: laid here they were 400 ms of one frame)
  fed(P) {
    const s = P.s, L = P.L, T = L && L.T, N = T && T._rn; if (!s || s.gx == null || !T || !L.inf || !L.pid || !(typeof Land !== 'undefined' && Land.fr) || typeof Facts === 'undefined' || !Roads.ok(T)) return true;
    const k = Roads.key(s.gx, s.gz); return !!(N && N.ftInto && N.ftInto.has(k) && N.inc.has(k)) || Facts.get('cprep', s.gx, s.gz, L) !== undefined;
  },
  soon(P) { if (P.net) return P.net; if (!P.netg && !this.fed(P)) return null; const g = P.netg || (P.netg = this.netG(P)), t0 = now(); do { if (g.next().done) { P.netg = null; return P.net; } } while (now() - t0 < URB_SOON); return null; },
  wait(P) { return !P.net && !!this.rd(P).length && !this.soon(P); },
  *netG(P) {
    let N, E, main;
    if (typeof HNav !== 'undefined' && HNav.blockDataG) {
      const sbCur = this.stands ? this.stands(P) : null;
      let hd = P._hnav && P._hnav.sb === sbCur && P._hnav.byFn === this.bypass ? P._hnav : null;
      if (!hd) { const hg = HNav.blockDataG(P.L, P.s, P); let hr; while (!(hr = hg.next()).done) yield 'car net'; hd = hr.value; }
      const car = hd && hd.car;
      N = car ? car.N : []; E = car ? car.E : []; main = car ? car.main : 0;
    } else {
      const m = P.m, S = P.S, sb = this.stands(P), lost = [], vil = this.vil(P);
      const ok = (x, z) => {
        const i = Math.round(x - P.ox), j = Math.round(z - P.oz);
        return i >= 0 && j >= 0 && i < S && j < S && this.drv(m[j * S + i], P.sqp, vil) && Settle.offSq(P, x, z) ? 1 + sb[j * S + i] : 0;
      };
      const G = this.keep(P, this.rd(P), v => this.drv(v, P.sqp, vil)); yield 'car net';
      const gg = this.graphG(G, (ax, az, bx, bz) => {
        const n = Math.ceil(Math.hypot(bx - ax, bz - az)); let st = 0;
        for (let k = 0; k <= n; k++) { const r = ok(ax + (bx - ax) * k / (n || 1), az + (bz - az) * k / (n || 1)); if (!r) return false; if (r === 2) st = 1; }
        if (st) lost.push([ax, az, bx, bz]); return !st;
      });
      let r; while (!(r = gg.next()).done) yield 'car net'; N = r.value.N; E = r.value.E;
      for (const q of this.bypass(P, N, lost, k => {
        const o = []; for (const i of N[k].e) { const e = E[i]; if (!e.p || !e.p.ow || e.a === k) o.push(e.a === k ? e.b : e.a); } return o;
      })) {
        let pr = q.a;
        const put = k => { const A = N[pr], B = N[k], len = Math.hypot(B.x - A.x, B.z - A.z); A.e.push(E.length); B.e.push(E.length); E.push({ a: pr, b: k, w: q.w, len, c: len * 3 }); pr = k; };
        for (const p of q.pts) { N.push({ x: p[0], z: p[1], e: [], g: -1 }); put(N.length - 1); } put(q.b);
      }
      main = lost.length ? this.parts(N, E) : r.value.main;
      Street.fix(N, E, main); yield 'car net';
    }
    const net = { N, E, main, rc: new Map(), d: new Float64Array(N.length), from: new Int32Array(N.length), st: new Uint32Array(N.length), stamp: 0 };
    // the stalls: every one gets a number and its gate, the point of the nearest street that lies in front of the car park
    const FX = [0, 1, 0, -1], FZ = [-1, 0, 1, 0]; let id = 0, li = 0;
    for (const lot of P.parking) { lot.i = li++; lot.ok = 0; const dx = FX[lot.dir & 3], dz = FZ[lot.dir & 3]; for (const q of lot.stalls) { q.id = id++; q.lot = lot; q.g = this.gate(P, net, q.x + .5, q.z + .5, dx, dz); if (q.g) lot.ok = 1; } yield 'car net'; }
    P.net = net;   // (handed over whole: nobody sees a net without its stalls)
  },
  // The kerb bays of the streets (P.kerb, 34_settle.js Street.bays) as stalls of the residents (since build 443, 77_folk_cars.js): one lot
  // of one stall each, the car parallel to the kerb with its nose the way the traffic of that side goes; it pulls out forwards into the
  // lane and comes in from behind (g.go / g.come: the end of its piece of street it leaves towards and comes from). The ids go on after
  // those of the car parks (a drive is cached by the pair of ids).
  kerbs(P) {
    if (P.kl) return P.kl;
    const net = this.net(P), out = P.kl = [], N = net.N, E = net.E, m = P.m, S = P.S; if (!P.kerb) return out;
    let id = 0; for (const lot of P.parking) id += lot.stalls.length;
    for (const b of P.kerb) {
      const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), q = { x: b.x - .5, z: b.z - .5, id: id++, kerb: 1, yaw: b.yaw, g: null }, lot = { kerb: 1, stalls: [q], x: q.x, z: q.z, ok: 0, dir: -1, pool: [] }; q.lot = lot; b.st = q;
      let g = null, bd = 40;
      for (let i = 0; i < E.length; i++) {
        const e = E[i], A = N[e.a], B = N[e.b]; if (A.g !== net.main) continue;
        const hx = B.x - A.x, hz = B.z - A.z, h2 = hx * hx + hz * hz || 1, t = clamp(((b.x - A.x) * hx + (b.z - A.z) * hz) / h2, 0, 1), px = A.x + hx * t, pz = A.z + hz * t, al = Math.abs(hx * fx + hz * fz) / Math.sqrt(h2);
        const d = Math.hypot(px - b.x, pz - b.z) + (al < .9 ? 100 : 0); if (d < bd) { bd = d; g = { e: i, t, x: px, z: pz }; g.go = hx * fx + hz * fz > 0 ? 'b' : 'a'; g.come = g.go === 'b' ? 'a' : 'b'; }
      }
      q.g = g; lot.ok = g ? 1 : 0;
      // where its driver gets in: on the sidewalk beside it (the kerb is on the right of the nose)
      const rx = -fz, rz = fx; let k = 4; for (; k < 24; k++) { const i = Math.round(b.x + rx * k - P.ox), j = Math.round(b.z + rz * k - P.oz); if (i >= 0 && j >= 0 && i < S && j < S && m[j * S + i] === SM.WALK) break; }
      q.pl = { x: b.x + rx * (k + 2), z: b.z + rz * (k + 2), snap: 1, nm: '🅿️' };
      if (P.zoneAt) lot.zn = this.at(P, lot.x, lot.z).i;
      out.push(lot);
    }
    return out;
  },
  // where a stall at (x, z) that opens towards (dx, dz) meets the net: { e — the edge, t — where on it, x, z }; null — no street a car can take is near
  gate(P, net, x, z, dx, dz) {
    const N = net.N, E = net.E; let b = null, bd = 70;
    for (let i = 0; i < E.length; i++) {
      const e = E[i], A = N[e.a], B = N[e.b]; if (A.g !== net.main) continue;
      const hx = B.x - A.x, hz = B.z - A.z, t = clamp(((x - A.x) * hx + (z - A.z) * hz) / (hx * hx + hz * hz || 1), 0, 1), px = A.x + hx * t, pz = A.z + hz * t, fr = (px - x) * dx + (pz - z) * dz;
      const d = Math.hypot(px - x, pz - z) + (fr < 6 ? 200 : 0) + (e.w < 5 ? 14 : 0); if (d < bd) { bd = d; b = { e: i, t, x: px, z: pz }; }
    }
    if (!b) return null;
    // nothing built may stand between the stall and its gate
    const m = P.m, S = P.S, k = Math.ceil(Math.hypot(b.x - x, b.z - z) / 2); for (let i = 1; i < k; i++) { const lx = Math.floor(x + (b.x - x) * i / k - P.ox), lz = Math.floor(z + (b.z - z) * i / k - P.oz); if (lx < 0 || lz < 0 || lx >= S || lz >= S || m[lz * S + lx] === SM.BLD) return null; }
    return b;
  },

  // ---- 3. a drive from stall a to stall b ----
  // { p: [x, z, …], L: the length driven at every point, T: the time (seconds) at every point, len, dur, rev: the length of the backing out }; null — no way
  drive(P, a, b) {
    const net = this.net(P), key = a.id * 65536 + b.id; let r = net.rc.get(key); if (r !== undefined) return r;
    r = null;
    if (a.g && b.g && a !== b) { const pts = this.way(P, a.g, b.g) || (a.kerb || b.kerb ? this.way(P, a.g, b.g, 1) : null); if (pts) r = this.lane(pts, a, b, P); }   // (a bay in a dead end: turned round)
    if (net.rc.size > 500) net.rc.delete(net.rc.keys().next().value);
    net.rc.set(key, r); return r;
  },
  // the middle line of the cheapest way along the streets from one point of the net to another (gates: { e — the edge, t — where on it, x, z }):
  // [[x, z, half width, profile], …]; null — no way. (For a car already on the move, which cannot turn round on the spot: Town.rmField)
  way(P, ga, gb, loose) {
    const net = this.net(P); {
      const N = net.N, E = net.E, d = net.d, from = net.from, st = net.st, stamp = ++net.stamp, ea = E[ga.e], eb = E[gb.e], a = { g: ga }, b = { g: gb };
      const heap = [], hk = [];
      const push = (n, k) => { let i = heap.length; heap.push(n); hk.push(k); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = n; hk[i] = k; };
      const pop = () => { const top = heap[0], n = heap.pop(), k = hk.pop(), len = heap.length; if (len) { let i = 0; for (;;) { let q = 2 * i + 1; if (q >= len) break; if (q + 1 < len && hk[q + 1] < hk[q]) q++; if (hk[q] >= k) break; heap[i] = heap[q]; hk[i] = hk[q]; i = q; } heap[i] = n; hk[i] = k; } return top; };
      const seed = (n, c) => { if (st[n] !== stamp || d[n] > c) { st[n] = stamp; d[n] = c; from[n] = -1; push(n, c); } };
      let pts = null;   // the middle line of the way: [x, z, half width, profile] per point
      // one-way pieces are only driven from a to b: the start leaves its piece forwards, the end is reached forwards
      // a kerb bay (Urban.kerbs) is left forwards and come into from behind: only towards one end of its piece (go) and from the other (come)
      const owA = ea.p && ea.p.ow, owB = eb.p && eb.p.ow, go = loose ? 0 : ga.go, come = loose ? 0 : gb.come, fw = b.g.t >= a.g.t;
      if (a.g.e === b.g.e && (!owA || fw) && (!go || (go === 'b') === fw) && (!come || (come === 'a') === fw)) pts = [[a.g.x, a.g.z, ea.w, ea.p], [b.g.x, b.g.z, ea.w, ea.p]];
      else {
        if (!owA && go !== 'b') seed(ea.a, a.g.t * ea.c); if (go !== 'a') seed(ea.b, (1 - a.g.t) * ea.c);
        let end = -1, best = 1e18;
        while (heap.length) {
          const k = hk[0], n = pop(); if (k > d[n] + 1e-9) continue; if (k >= best) break;
          if (n === eb.a && come !== 'b' || n === eb.b && !owB && come !== 'a') { const c = k + (n === eb.a ? b.g.t : 1 - b.g.t) * eb.c; if (c < best) { best = c; end = n; } }
          for (const ei of N[n].e) { const e = E[ei]; if (e.p && !Street.go(e, n)) continue; const o = e.a === n ? e.b : e.a, c = k + e.c; if (st[o] !== stamp || d[o] > c) { st[o] = stamp; d[o] = c; from[o] = n; push(o, c); } }
        }
        if (end >= 0) {
          const seq = []; for (let n = end; n >= 0; n = from[n]) seq.push(n); seq.reverse();
          pts = [[a.g.x, a.g.z, ea.w, ea.p]];
          for (let i = 0; i < seq.length; i++) { let w = eb.w, p = eb.p; if (i + 1 < seq.length) for (const ei of N[seq[i]].e) { const e = E[ei]; if ((e.a === seq[i] ? e.b : e.a) === seq[i + 1] && (!e.p || Street.go(e, seq[i]))) { w = e.w; p = e.p; break; } } pts.push([N[seq[i]].x, N[seq[i]].z, w, p]); }
          pts.push([b.g.x, b.g.z, eb.w, eb.p]);
        }
      }
      return pts;
    }
  },
  // how many points of a car's body (URB_HW to either side) on the piece a→b of a way moved o to its right (d: its direction) stand on what
  // a car cannot drive through: a building, a yard, a park, water
  // what a car cannot drive through on the plan, a cell each (made once a plan): buildings, yards, parks, water, and what stands on a
  // street or a square: lamps, benches, bus stops, tree trunks (a square counts as a street of the net, and its lamps stand where a lane may run)
  obst(P) {
    if (P._ob) return P._ob;
    const m = P.m, S = P.S, ob = P._ob = new Uint8Array(S * S);
    for (let i = 0; i < S * S; i++) { const v = m[i]; if (v === SM.BLD || v === SM.YARD || v === SM.PARK || v === SM.WATER) ob[i] = 1; }
    const disc = (x, z, r) => { const cx = Math.round(x - P.ox), cz = Math.round(z - P.oz); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = cx + i, b = cz + j; if (i * i + j * j <= r * r + 1 && a >= 0 && b >= 0 && a < S && b < S) ob[b * S + a] = 1; } };
    for (const l of P.lamps || []) disc(l[0], l[1], 1);
    for (const q of P.seats || []) disc(q.x, q.z, 2);
    for (const q of P.stops || []) disc(q.x, q.z, 3);
    for (const t of P.trees || []) disc(t.x, t.z, 1);
    // (and whatever else the plan put up higher than wheels climb and lower than a roof. What stands on a street has a cell of room round it, as a
    // lamp has: the flower bed at the edge of the main street of a village stood a cell inside the lane, and the first car through the village stood
    // before it for good. What stands beside one has none: a wall at the edge of a street would close it)
    const vil = this.vil(P), fill = (q, r, f) => { for (let z = Math.max(0, q[2] - r - P.oz); z <= Math.min(S - 1, q[5] + r - P.oz); z++) for (let x = Math.max(0, q[0] - r - P.ox); x <= Math.min(S - 1, q[3] + r - P.ox); x++) if (f(z * S + x)) return true; return false; };
    for (const q of P.boxes || []) if (q[4] >= URB_CLIMB && q[1] <= URB_ROOF) fill(q, fill(q, 0, i => this.drv(m[i], P.sqp, vil)) ? 1 : 0, i => { ob[i] = 1; return false; });
    return ob;
  },
  // how many points of a path (arrays x, z of n points, as Town.pathOf makes) have a body hw wide on what a car cannot drive through
  blocked(P, X, Z, n, hw) {
    let k = 0; for (let i = 1; i < n; i++) if (this.across(P, X[i], Z[i], X[i] - X[i - 1], Z[i] - Z[i - 1], hw)) k++; return k;
  },
  // does a body hw wide to either side stand on what a car cannot drive through at (x, z), on its way in the direction (dx, dz)
  across(P, x, z, dx, dz, hw) {
    const ob = this.obst(P), S = P.S, l = Math.hypot(dx, dz) || 1;
    for (let w = -hw; w <= hw; w += 1) { const ci = Math.round(x - dz / l * w - P.ox), cj = Math.round(z + dx / l * w - P.oz); if (ci >= 0 && cj >= 0 && ci < S && cj < S && ob[cj * S + ci]) return true; }
    return false;
  },
  // the same for a straight piece from point a to point b ([x, z])
  seg(P, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return this.hits(P, a, b, [dx / l, dz / l], 0); },
  hits(P, a, b, d, o) {
    const ob = this.obst(P), S = P.S, nx = -d[1], nz = d[0], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let k = 0;
    for (let t = 0; t <= L; t += 1) for (let w = -URB_HW; w <= URB_HW; w += 1) {
      const i = Math.round(a[0] + d[0] * t + nx * (o + w) - P.ox), j = Math.round(a[1] + d[1] * t + nz * (o + w) - P.oz); if (i < 0 || j < 0 || i >= S || j >= S) continue;
      if (ob[j * S + i]) k++;
    }
    return k;
  },
  // the middle line of a way → what a car really drives: out of stall a backwards, the right-hand lane with rounded corners, into stall b;
  // P (the plan): no piece of the lane runs a car's half width from a building, a yard, a park or water (it keeps nearer the middle there)
  lane(pts, a, b, P) {
    // drop points that sit on top of each other
    const C = [pts[0].slice()]; for (let i = 1; i < pts.length; i++) { const p = C[C.length - 1], q = pts[i]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 1.5 || i === pts.length - 1) C.push(q.slice()); else if (q[2] < p[2]) { p[2] = q[2]; p[3] = q[3]; } }
    if (C.length > 2 && Math.hypot(C[C.length - 1][0] - C[C.length - 2][0], C[C.length - 1][1] - C[C.length - 2][1]) < 1.5) C.splice(C.length - 2, 1);
    if (C.length < 2 || Math.hypot(C[1][0] - C[0][0], C[1][1] - C[0][1]) < .5) { if (!a) return null; const e = C[C.length - 1]; C.length = 0; C.push([a.x + .5, a.z + .5, 5], e); if (Math.hypot(e[0] - C[0][0], e[1] - C[0][1]) < .5) return null; }
    // a way that turns back (sharper than 135°: a car of a kerb bay that faces the other way goes to the next corner and comes back along
    // the same street) turns round to the left there in two corners: the point is in the way twice, with the heading half way round
    // between its two copies. (One point with the lane before it on one side of the street and the lane after it on the other was a body
    // that turned about on the spot and drove the whole street slantwise, from one lane into the lane of the other way.)
    for (let i = C.length - 2; i > 0; i--) { const p = C[i], h = (u, v) => { const x = v[0] - u[0], z = v[1] - u[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; }, d0 = h(C[i - 1], p), d1 = h(p, C[i + 1]);
      if (d0[0] * d1[0] + d0[1] * d1[1] < -.7) { const x = d0[1] - d1[1], z = d1[0] - d0[0], l = Math.hypot(x, z); C.splice(i, 0, [p[0], p[1], p[2], p[3], [x / l, z / l]]); } }
    // the lane: a street with lanes (C[i][3], a profile) keeps to the kerb lane or, on two lanes each way, now and then to the inner one (by the drive)
    let n = C.length; const r = hash2(a ? a.id : 7, b ? b.id : 11, 4099), off = q => q[3] ? Street.lane(q[3], r) : Math.max(0, Math.min(q[2] / 2, q[2] - 4.4)), dir = [], O = [], K = [];
    for (let i = 0; i + 1 < n; i++) { const u = C[i][4]; if (u) { dir.push([u[0], u[1], 0, URB_V[2]]); continue; } const dx = C[i + 1][0] - C[i][0], dz = C[i + 1][1] - C[i][1], l = Math.hypot(dx, dz) || 1; dir.push([dx / l, dz / l, off(C[i]), C[i][3] ? Street.v(C[i][3]) : URB_V[C[i][2] >= 8 ? 0 : C[i][2] >= 5 ? 1 : 2]]); }
    // a street with something built on it after its lanes were laid out (a kiosk in the middle of a square, build 452: a visitor's car
    // stood against its corner for good): that piece of the lane moves over towards the middle line until the car's body clears it, past
    // the middle when it must (round a kiosk that stands in the right half of a square)
    // And what stands on the street may leave the kerb side free (a block built over the far half of a very wide street, with its yard
    // along the middle of the roadway): the nearest clear line is looked for on both sides of the lane, out as far as the kerb lets a
    // car's body go. The first piece is looked at from where the tail of a car that backs out of its stall onto it comes to (URB_BACK
    // before its start): a car swung its tail over the corner of a yard that began just behind the first point of its way.
    // Both sides means as far on the left of the middle line as on the right: where the block and its yard take the middle line itself,
    // all that is left of the street is a roadway beyond the lane of the other way (the search stopped at that lane, and a car backed
    // out of a car park with its side 2 cells in the yard)
    if (P) for (let i = 0; i < dir.length; i++) {
      const d = dir[i], p0 = i === 0 && a && !a.kerb ? [C[0][0] - d[0] * (URB_BACK + URB_AX), C[0][1] - d[1] * (URB_BACK + URB_AX)] : C[i], hi = Math.max(d[2], C[i][2] - URB_HW), lo = -hi; let best = d[2], bn = 1e9;
      for (let s = 0; bn && (d[2] - s >= lo || d[2] + s <= hi); s++) for (const o of s ? [d[2] - s, d[2] + s] : [d[2]]) { if (o < lo || o > hi) continue; const k = this.hits(P, p0, C[i + 1], d, o); if (k < bn) { bn = k; best = o; } if (!k) break; }
      d[2] = best;
    }
    // the lane: every piece moved to its right; at a corner the two moved lines meet
    const lay = () => {
      n = C.length; O.length = K.length = 0;
      for (let i = 0; i < n; i++) {
        const p = C[i], d0 = dir[Math.max(0, i - 1)], d1 = dir[Math.min(n - 2, i)];
        if (i === 0 || i === n - 1 || Math.abs(d0[0] * d1[1] - d0[1] * d1[0]) < .05) { const d = i === 0 ? d1 : d0, o = i === 0 || i === n - 1 ? d[2] : (d0[2] + d1[2]) / 2; O.push([p[0] - d[1] * o, p[1] + d[0] * o]); continue; }
        const ax = p[0] - d0[1] * d0[2], az = p[1] + d0[0] * d0[2], bx = p[0] - d1[1] * d1[2], bz = p[1] + d1[0] * d1[2], den = d0[0] * d1[1] - d0[1] * d1[0], t = ((bx - ax) * d1[1] - (bz - az) * d1[0]) / den;
        const x = ax + d0[0] * t, z = az + d0[1] * t; O.push(Math.hypot(x - p[0], z - p[1]) < Math.max(18, 1.6 * Math.max(Math.abs(d0[2]), Math.abs(d1[2]))) ? [x, z] : [(ax + bx) / 2, (az + bz) / 2]);   // the wide streets meet further from the middle
        K[i] = [[ax, az], [bx, bz], [p[0], p[1]]];
      }
      // (with the plan: a corner whose straight pieces to the corners before and after would run a car into something built moves to the end
      // of either moved line, or onto the middle line: the moved lines of two pieces that keep to different sides meet far off)
      if (P) for (let i = 1; i < n - 1; i++) {
        const bad = q => this.seg(P, O[i - 1], q) + this.seg(P, q, O[i + 1]); let b0 = bad(O[i]); if (!b0) continue;
        for (const q of K[i] || [[C[i][0], C[i][1]]]) { const k = bad(q); if (k < b0) { b0 = k; O[i] = q; if (!k) break; } }
      }
    };
    lay();
    // A piece of the lane is driven the way its street goes. Where the moved lines of the pieces before and after it meet behind its
    // beginning (a short piece that ends on an avenue with its lane 34 cells from the middle: the corner into that lane begins before
    // the piece does), the piece is not driven at all: its two ends are one corner, of the piece before it and the piece after it.
    // (Left in the way, it was driven backwards: the body turned about on the spot at either end of it.)
    for (let g = 0; g < 12 && n > 2; g++) {
      let i = 0; for (; i < n - 1; i++) if (!C[i][4] && (O[i + 1][0] - O[i][0]) * dir[i][0] + (O[i + 1][1] - O[i][1]) * dir[i][1] < 2) break;
      if (i >= n - 1) break;
      if (i === 0) { C.shift(); dir.shift(); } else if (i === n - 2) { C.pop(); dir.pop(); } else {
        const u = dir[i - 1], v = dir[i + 1], A = C[i], B = C[i + 1], den = u[0] * v[1] - u[1] * v[0]; let x = (A[0] + B[0]) / 2, z = (A[1] + B[1]) / 2;
        if (Math.abs(den) > .3) { const t = ((B[0] - A[0]) * v[1] - (B[1] - A[1]) * v[0]) / den; x = A[0] + u[0] * t; z = A[1] + u[1] * t; }   // (where their middle lines meet)
        C.splice(i, 2, [x, z, B[2], B[3]]); dir.splice(i, 1);
        if (u[0] * v[0] + u[1] * v[1] < -.7) { const mx = u[1] - v[1], mz = v[0] - u[0], l = Math.hypot(mx, mz); C.splice(i, 0, [x, z, B[2], B[3], [mx / l, mz / l]]); dir.splice(i, 0, [mx / l, mz / l, 0, URB_V[2]]); }   // (and a way that turns back there turns round)
      }
      lay();
    }
    const out = [], sp = [], add = (x, z, v) => { const k = out.length; if (k && Math.hypot(x - out[k - 2], z - out[k - 1]) < .05) return; out.push(x, z); sp.push(v); };
    const bez = (x0, z0, cx, cz, x1, z1, v, k) => { for (let i = 1; i <= k; i++) { const t = i / k, u = 1 - t; add(u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * z0 + 2 * u * t * cz + t * t * z1, v); } };
    // (a or b null: the way starts or ends on the street itself, in its lane: the ice-cream van of 79_icevan.js)
    const vOf = v => v, ax = a ? a.x + .5 : 0, az = a ? a.z + .5 : 0, bx = b ? b.x + .5 : 0, bz = b ? b.z + .5 : 0, d0 = dir[0], dn = dir[n - 2], back = URB_BACK;
    // backwards out of the stall, turning the tail against the way to go
    const kf = q => [Math.sin(q.yaw), Math.cos(q.yaw)], fa = !a ? [0, 0] : a.kerb ? kf(a) : URB_FW[a.lot.dir & 3], fb = !b ? [0, 0] : b.kerb ? kf(b) : URB_FW[b.lot.dir & 3], la = a && a.out || URB_OUT, lb = b && b.out || URB_OUT, sx0 = ax - fa[0] * la, sz0 = az - fa[1] * la, tx0 = bx - fb[0] * lb, tz0 = bz - fb[1] * lb;   // straight out of the stall and straight into it, clear of the cars beside
    let revN = 0;
    // The lane is shared in the order it is driven: a rounded corner takes its rounding, the way out of a bay and the way into a stall
    // take of the straight run between the stall and the nearest rounded corner what is left of it, however many points of the way lie
    // in that run. (A way into a stall that began before the rounding of the corner ended went back on itself, and so did a way out
    // of a bay that reached past the beginning of the next corner: the body spun round there. And a way into a car park whose last
    // piece was 4 cells long had 3 cells for the bend into it: a turn on the spot.)
    const cut = i => i > 0 && i < n - 1 && Math.abs(dir[i - 1][0] * dir[i][1] - dir[i - 1][1] * dir[i][0]) >= .05, rr = l => Math.min(9, l * .45), pc = [], nc = [];
    // pc[i], nc[i]: along the lane from point i back to the rounded corner before it (or the start) and on to the next one (or the end); c0, c1: the first and the last rounded corner
    let c0 = n - 1, c1 = 0; const runs = () => { pc[0] = nc[n - 1] = 0; for (let i = 1; i < n; i++) pc[i] = (cut(i - 1) ? 0 : pc[i - 1]) + Math.hypot(O[i][0] - O[i - 1][0], O[i][1] - O[i - 1][1]); for (let i = n - 2; i >= 0; i--) nc[i] = (cut(i + 1) ? 0 : nc[i + 1]) + Math.hypot(O[i + 1][0] - O[i][0], O[i + 1][1] - O[i][1]); };
    for (let i = 1; i < n - 1; i++) if (cut(i)) { c0 = Math.min(c0, i); c1 = i; } runs();
    let runA = nc[0] - (c1 ? rr(nc[0]) : 0), runB = pc[n - 1] - (c1 ? rr(pc[n - 1]) : 0); if (!c1 && a && a.kerb) { runA *= .5; runB *= .5; }   // (one straight run from a bay to the end: half of it each)
    const kA = a && a.kerb ? runA >= URB_AX + 6 ? Math.min(12 + URB_AX, runA) : -1 : 0, kB = !b ? 0 : Math.min(b.kerb ? 14 : back, runB);   // how much of its run each takes (-1: the bay has no room for the bend into the lane)
    if (a && a.kerb) {   // out of a kerb bay: forwards, into the lane a little ahead
      // (half a wheelbase straight first: the front axle is where the bend begins when the car starts, the body lies in its bay. A bay
      // with no room before the next corner for the bend into the lane: straight from the bay to that corner)
      const hx = ax + fa[0] * URB_AX, hz = az + fa[1] * URB_AX; add(ax, az, URB_V[3]); add(hx, hz, URB_V[3]);
      if (kA > 0) { const c = Math.min(6, (kA - URB_AX) / 2); bez(hx, hz, hx + fa[0] * c, hz + fa[1] * c, O[0][0] + d0[0] * kA, O[0][1] + d0[1] * kA, URB_V[3], 8); } else { for (let i = 0; i < c0; i++) O[i] = [hx, hz]; runs(); }
    } else {
      if (a) { add(ax, az, URB_V[3]); add(sx0, sz0, URB_V[3]); const q0 = [O[0][0] - d0[0] * back, O[0][1] - d0[1] * back]; bez(sx0, sz0, O[0][0], O[0][1], q0[0], q0[1], URB_V[3], 8);
        add(q0[0] - d0[0] * URB_AX, q0[1] - d0[1] * URB_AX, URB_V[3]); revN = out.length >> 1; }   // (backing ends straight on by half a wheelbase: both axles in the lane before it goes on)
      add(O[0][0], O[0][1], URB_V[3]);
    }
    for (let i = 1; i < n - 1; i++) {   // a rounded corner
      const p = O[i], a0 = dir[i - 1], a1 = dir[i], v = vOf(Math.min(a0[3], a1[3]));
      if (!cut(i)) { const r = rr(pc[i] + nc[i]); if ((i > c0 ? pc[i] > r + .5 : pc[i] > kA + .5) && (i < c1 ? nc[i] > r + .5 : nc[i] > kB + .5)) add(p[0], p[1], vOf(a0[3])); continue; }   // (a point of a straight run: in the way unless a rounding, the way out of the bay or the way into the stall passes it)
      const l0 = Math.hypot(p[0] - O[i - 1][0], p[1] - O[i - 1][1]), l1 = Math.hypot(O[i + 1][0] - p[0], O[i + 1][1] - p[1]), r0 = rr(pc[i]), r1 = rr(nc[i]);
      const sx = p[0] - (p[0] - O[i - 1][0]) / (l0 || 1) * r0, sz = p[1] - (p[1] - O[i - 1][1]) / (l0 || 1) * r0, ex = p[0] + (O[i + 1][0] - p[0]) / (l1 || 1) * r1, ez = p[1] + (O[i + 1][1] - p[1]) / (l1 || 1) * r1;
      add(sx, sz, vOf(a0[3])); bez(sx, sz, p[0], p[1], ex, ez, Math.min(v, 10), 5);
    }
    // nose first into the stall
    const e = O[n - 1], k = kB, wx = e[0] - dn[0] * k, wz = e[1] - dn[1] * k;
    if (b && b.kerb) { const k2 = kB; add(e[0] - dn[0] * k2, e[1] - dn[1] * k2, vOf(dn[3])); bez(e[0] - dn[0] * k2, e[1] - dn[1] * k2, e[0] - dn[0] * 2, e[1] - dn[1] * 2, bx - fb[0] * (URB_AX + .5), bz - fb[1] * (URB_AX + .5), URB_V[3], 8); add(bx, bz, URB_V[3]); }   // into a kerb bay: from the lane behind it
    else if (b) { add(wx, wz, vOf(dn[3])); bez(wx, wz, e[0], e[1], tx0, tz0, URB_V[3], 8); add(bx, bz, URB_V[3]); } else add(e[0], e[1], vOf(dn[3]));
    const m = out.length >> 1, L = new Float32Array(m), T = new Float32Array(m);
    for (let i = 1; i < m; i++) { const d = Math.hypot(out[i * 2] - out[i * 2 - 2], out[i * 2 + 1] - out[i * 2 - 1]); L[i] = L[i - 1] + d; T[i] = T[i - 1] + d / sp[i]; }
    return { p: out, L, T, len: L[m - 1], dur: T[m - 1] + 3, rev: revN ? L[revN - 1] : 0, revT: revN ? T[revN - 1] : 0, rn: revN };   // + 3 s: the door, the belt, the key
  },
  // where a car is t seconds into a drive: o.x, o.z, o.yaw (the way its nose points), o.rev — it is backing, o.d — the length driven.
  // A way is driven by the axles of the car on it: both are on the line, URB_AX before and behind the point reached, and the body is
  // the chord between them. (A body turned about its middle swings its nose aside while its tail takes the bend: a car that backed
  // out of a garage struck the jamb of the door with it and stood there.) Backing out and going on are two lines, the way turns round
  // between them: an axle beyond an end of its line is straight on from that end.
  at2(r, t, o) {
    const T = r.T, L = r.L, n = T.length - 1; let lo = 1, hi = n; t = clamp(t - 1.5, 0, T[hi]);
    while (lo < hi) { const m = (lo + hi) >> 1; if (T[m] < t) lo = m + 1; else hi = m; }
    const a = lo - 1, f = (t - T[a]) / Math.max(1e-6, T[lo] - T[a]), rev = t < r.revT, s = L[a] + (L[lo] - L[a]) * f, k = r.rn ? r.rn - 1 : 0, n0 = rev ? 0 : k, n1 = rev ? k : n;
    const A = this.on(r, s + URB_AX, n0, n1, this._a || (this._a = [0, 0])), B = this.on(r, s - URB_AX, n0, n1, this._b || (this._b = [0, 0]));   // (A: ahead on the way, the rear axle while it backs)
    o.x = (A[0] + B[0]) / 2; o.z = (A[1] + B[1]) / 2; o.yaw = rev ? Math.atan2(B[0] - A[0], B[1] - A[1]) : Math.atan2(A[0] - B[0], A[1] - B[1]); o.rev = rev; o.d = s;
    return o;
  },
  // the point s cells along the way r on its points n0 … n1 (q: [x, z]); before the first or past the last: straight on
  on(r, s, n0, n1, q) {
    const p = r.p, L = r.L; let a, b;
    if (n1 <= n0) { q[0] = p[n0 * 2]; q[1] = p[n0 * 2 + 1]; return q; }
    if (s <= L[n0]) { a = n0; b = n0 + 1; } else if (s >= L[n1]) { a = n1 - 1; b = n1; } else { let lo = n0 + 1, hi = n1; while (lo < hi) { const m = (lo + hi) >> 1; if (L[m] < s) lo = m + 1; else hi = m; } a = lo - 1; b = lo; }
    const f = (s - L[a]) / Math.max(1e-6, L[b] - L[a]); q[0] = p[a * 2] + (p[b * 2] - p[a * 2]) * f; q[1] = p[a * 2 + 1] + (p[b * 2 + 1] - p[a * 2 + 1]) * f; return q;
  },
};

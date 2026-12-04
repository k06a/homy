// ---------- venue floor plans: the back of house, the ways of the people, the critic ----------
// docs/PLANS.md has the norms of real plans this follows. A shop or a café on the ground floor of a street building is two zones with a
// hard line between them: the sales floor or the dining room at the front, the back of house behind a partition: the stockroom or the
// kitchen right behind the counter (the staff door is behind the counter), the staff toilet off it, and in a place with seats a toilet
// for the guests with its own door from the dining room. The stair hall of the flats above (49_dwell.js) is a fixed obstacle: the back
// rooms fill the strip beside it, and the sales floor is the full width in front of it (before, the fittings were laid as if it were not
// there and then cut away: a café under flats lost its counter and its tables). The ways of the people (spot.via) are found on the plan
// itself (Vplan.route) for every venue, so nobody walks through a shelf. Vplan.grade is the critic of tools/venue.test.mjs.
// the trades: m — the main back room (stock, kitchen, bake, cold, disp, staff), d — the depth of the back strip in cells (20 cm),
// k — a kitchen's share of the dining area (a full restaurant a third and more, a café a quarter, a bar less), q — m² of dining per seat
const VP_TRADE = {
  market: { m: 'stock', d: 14 }, grocery: { m: 'stock', d: 10 }, general: { m: 'stock', d: 11 }, green: { m: 'stock', d: 11 }, hardware: { m: 'stock', d: 11 }, wine: { m: 'stock', d: 10 },
  bakery: { m: 'bake', d: 12 }, butcher: { m: 'cold', d: 10 }, fish: { m: 'cold', d: 10 }, pharmacy: { m: 'disp', d: 9 }, sweets: { m: 'stock', d: 9 },
  clothes: { m: 'stock', d: 9 }, shoes: { m: 'stock', d: 9 }, jewel: { m: 'stock', d: 8 }, books: { m: 'stock', d: 9 }, toys: { m: 'stock', d: 9 }, tech: { m: 'stock', d: 9 },
  flowers: { m: 'stock', d: 9 }, pets: { m: 'stock', d: 9 }, sport: { m: 'stock', d: 9 }, fuel: { m: 'stock', d: 10 },
  barber: { m: 'staff', d: 8 }, salon: { m: 'staff', d: 8 }, laundry: { m: 'stock', d: 8 }, bank: { m: 'stock', d: 9 }, post: { m: 'stock', d: 11 },
  optic: { m: 'staff', d: 8 }, realty: { m: 'staff', d: 8 },
  cafe: { m: 'kitchen', k: .25, q: 1.5 }, tea: { m: 'kitchen', k: .22, q: 1.5 }, ice: { m: 'kitchen', k: .15, q: 1.4 }, bar: { m: 'kitchen', k: .15, q: 1.4 },
  tavern: { m: 'kitchen', k: .3, q: 1.6 }, pizza: { m: 'kitchen', k: .35, q: 1.6 }, rest: { m: 'kitchen', k: .4, q: 1.8 }, noodle: { m: 'kitchen', k: .35, q: 1.5 },
  burger: { m: 'kitchen', k: .3, q: 1.2 }, kebab: { m: 'kitchen', k: .3, q: 1.2 },
};
// the critic: weight of a finding, whether it is an error (the test fails on it), and what it means
const VP_WIDE_GW = 101;   // since this world version a wide unit gets its back strip behind a shallower floor (Vplan.lay)
const VP_BAKE_GW = 101;   // since this world version the kneading table of a bakery whose back room is 8 cells deep stands a cell nearer the oven (Vplan.fit)
const VP_HALL_GW = 117;   // since this world version the way to the stair hall of the flats above is kept clear in a shop of any kind (Vplan.keep)
const VP_COST = { lost: 20, way: 10, thru: 14, aisle: 8, stock: 6, wc: 6, guestwc: 8, kitchen: 8, seat: 3, share: 2 };
const VP_ERR = { lost: 1, way: 1, thru: 1, aisle: 1, stock: 1, wc: 1, guestwc: 1, kitchen: 1 };
const Vplan = {
  COST: VP_COST, TRADE: VP_TRADE,
  // the stair hall of the flats above in the frame of the venue: the cells Dwell.clip keeps free (its walls, the stairs and the way to its
  // door) as a local rect { u0, w0, u1, w1 }, or null
  hall(P, sh, inv) {
    const b = P.bld.find(o => o.shop === sh), d = b && typeof Dwell !== 'undefined' && Dwell.lay(P, b), st = d && d.st; if (!st || d.sb >= d.s0) return null;
    const lr = r => { const p = inv(r[0], r[1]), q = inv(r[2], r[3]); return { u0: Math.min(p[0], q[0]), w0: Math.min(p[1], q[1]), u1: Math.max(p[0], q[0]), w1: Math.max(p[1], q[1]) }; };
    const o = lr(st.rect(st.u0 - st.ft - 5, st.wr - 2, st.uE + (st.ins ? 3 : 1), st.e + (st.ins ? 3 : 1)));
    o.ap = lr(st.rect(st.u0 - st.ft - 5, st.wr - 2, st.u0 - st.ft - 3, st.e));   // the way to its door: the three cells along the end of the hall away from the stairs
    // a hall wider than the shop: its way in runs beside the side wall of the shop (the three cells inside it)
    const v = sh.v, len = sh.dir & 1 ? v.z1 - v.z0 + 1 : v.x1 - v.x0 + 1, ap = o.ap;
    if (ap.u0 < 1) { ap.u0 = 1; ap.u1 = 3; } else if (ap.u1 > len - 2) { ap.u1 = len - 2; ap.u0 = len - 4; }
    return o;
  },
  // the residents' way to their stairs stays clear: what stands in the 0.8 m in front of the hall's approach (the back line of the floor) goes
  // (Dwell.clip clears the hall itself; since the back zone ends at the front of a hall across the back, the back line is right before it)
  // (VP_HALL_GW: at every kind. A shop without a plan programme, the kinds of 79_bldg.js, has that hall behind it all the same, and the
  // shelves along its side wall used to end right at the mouth of the residents' way: a storey of homes over a vet's that nobody reached)
  keep(P, sh, inn) {
    const v = sh.v, dir = sh.dir; let H = inn.plan && inn.plan.H;
    if (!inn.plan && (((P.L || 0).opt || 0).gw | 0) >= VP_HALL_GW) H = this.hall(P, sh, (x, z) => dir === 0 ? [x - v.x0, z - v.z0] : dir === 1 ? [z - v.z0, v.x1 - x] : dir === 2 ? [x - v.x0, v.z1 - z] : [z - v.z0, x - v.x0]);
    if (!H || !H.ap) return inn;
    const pt = (u, w) => dir === 0 ? [v.x0 + u, v.z0 + w] : dir === 1 ? [v.x1 - w, v.z0 + u] : dir === 2 ? [v.x0 + u, v.z1 - w] : [v.x0 + w, v.z0 + u];
    const p = pt(H.ap.u0, H.ap.w0 - 4), q = pt(H.ap.u1, H.ap.w0), r = [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])], y1 = v.y0 + 9;
    inn.x = inn.x.filter(o => o[3] < r[0] || o[0] > r[2] || o[5] < r[1] || o[2] > r[3] || o[1] >= y1 || o[4] < v.y0 + 1);
    return inn;
  },
  // ---- the programme: where the partition runs and which rooms stand behind it ----
  // K: { kind, a, b, e, mid, H } → { e (the back line of the sales floor), wb (the partition), rooms [{ t, u0, w0, u1, w1, dr }], walls, gaps, cr } or null
  // (a room's dr is its doorway: [u0, w0, u1, w1] of the wall cells it opens; gaps are the doorways in the partition, cr — the main room is on the right)
  lay(K) {
    const { kind, a, b, e, H } = K, T = VP_TRADE[kind]; if (!T) return null;
    const food = !!T.k, FLOOR = 14;
    // a wide unit (4.8 m and more along the front) may keep a shallower floor, 2.4 m, when its back strip would not fit otherwise: a wide
    // shallow room, or the floor in front of a stair core that stands in the middle of the unit (VP_WIDE_GW; before, such a café or bar
    // of 25 m² and more had no kitchen at all: three in a row in Wan Tau of seed 2718, tools/venue.test.mjs)
    const roomy = (K.gw | 0) >= VP_WIDE_GW && b - a + 1 >= 24;
    // the depth of the strip: the trade's, never over 0.36 of the unit (a shallow unit keeps its floor); a kitchen ≈ k × the dining room,
    // at least a galley (a line 0.6 m deep and 1.2 m to work in front of it)
    let db = Math.min(T.d || 12, Math.max(7, Math.round(e * .36)));
    if (food) db = clamp(Math.round(T.k * (e - 1) / (1 + T.k)), 9, Math.max(9, Math.min(16, Math.round(e * .36))));
    let wb = e - db;
    // a stair hall across the back (wider than 0.4 of the unit) that is deeper than the strip: the back zone runs level with its front;
    // a hall along a side wall stands in the sales floor (its foot) and the back zone beside it
    const wide = H && H.u1 - H.u0 + 1 > .4 * (b - a + 1);
    if (wide && H.w0 - 1 < wb) wb = H.w0 - 1;
    if (wb - 1 < FLOOR) { if (wide) { if (H.w0 - 1 < 8) return this.none(e, H, a, b, food, T.m); wb = H.w0 - 1; } else { db = e - FLOOR - 1; if (db < 7 && roomy && e - 13 >= 7) db = 7; wb = e - db; if (db < 7) return this.none(e, H, a, b, food, T.m); } }
    const w0 = wb + 1, w1 = e;
    // the free runs of the back zone along u (the stair hall and the way to its door taken out)
    let runs = [[a, b]];
    if (H && H.w1 >= w0 && H.w0 <= w1) {
      runs = []; if (H.u0 - 2 >= a) runs.push([a, H.u0 - 2]); if (H.u1 + 2 <= b) runs.push([H.u1 + 2, b]);   // a wall cell between a run and the hall's corridor
    }
    const walls = [], rooms = [], gaps = [], W = r => r[1] - r[0] + 1;
    const want = [T.m]; if (food) want.push('gwc'); want.push('wc');
    const MIN = { gwc: 6, wc: 6 }, minMain = T.m === 'staff' ? 7 : 8;   // a galley kitchen: a line 0.6 m deep and 1 m to work in front of it
    // the main room takes the widest run, at its outer end (by a side wall of the unit); the toilets the other end, or another run
    runs.sort((p, q) => W(q) - W(p) || p[0] - q[0]);
    // the stair hall across the back leaves only a sliver beside it (or a kitchen under its share): the back zone stands in front of the
    // hall instead, a corridor through it to the hall's door (a stair core at the back of a shop: the usual plan of such a building)
    if (wide && !K.front && H.w0 - 1 >= (roomy ? 20 : FLOOR + 8) && (!runs.length || W(runs[0]) < minMain || food && W(runs[0]) * (w1 - w0 + 1) < .6 * T.k * (b - a + 1) * wb)) {
      const fr = this.lay({ ...K, e: H.w0 - 1, front: 1, H: { u0: H.ap.u0, u1: H.ap.u1, w0: 0, w1: H.w0 + 1, ap: H.ap } });
      if (fr && fr.wb) { fr.H = H; fr.hc = [H.ap.u0, H.ap.u1]; return fr; }
    }
    if (!runs.length || W(runs[0]) < minMain) return this.none(e, H, a, b, food, T.m);
    const R0 = runs[0], cr = R0[1] === b && R0[0] !== a ? 1 : R0[0] === a && R0[1] !== b ? 0 : 0;   // a run at the right side wall: the counter goes right
    let lo = R0[0], hi = R0[1];
    const put = (t, u0, u1) => { rooms.push({ t, u0, w0, u1, w1 }); };
    // the toilets: in the main run when they fit beside a main room of its minimum, else in another run
    const wcs = want.filter(t => t !== T.m);
    const other = runs.slice(1);
    for (const t of wcs) {
      const n = MIN[t];
      if (cr ? hi - lo + 1 - (n + 1) >= Math.max(minMain, food ? 12 : minMain) : hi - lo + 1 - (n + 1) >= Math.max(minMain, food ? 12 : minMain)) {
        if (cr) { put(t, lo, lo + n - 1); walls.push([lo + n, w0, lo + n, w1]); lo += n + 1; } else { put(t, hi - n + 1, hi); walls.push([hi - n, w0, hi - n, w1]); hi -= n + 1; }
      } else { const o = other.find(r => W(r) >= n && !rooms.some(q => q.run === r)); if (o) { rooms.push({ t, u0: o[0], w0, u1: Math.min(o[1], o[0] + Math.max(n, W(o)) - 1), w1, run: o }); } }
    }
    if (food && !rooms.some(r => r.t === 'gwc')) { const s = rooms.find(r => r.t === 'wc'); if (s) s.t = 'gwc'; }   // one toilet for all: the guests' (a small café shares it)
    put(T.m, lo, hi);
    // a shop with no room for its toilet beside the stockroom: a cubicle in the far back corner of the stockroom (1.2 × 1.2 m), entered from it
    if (!food && !rooms.some(r => r.t === 'wc' || r.t === 'gwc')) {
      const M = rooms[rooms.length - 1], n = 6;
      if (M.u1 - M.u0 + 1 >= n + 3 && w1 - w0 + 1 >= n + 7) {
        const u0 = cr ? M.u0 : M.u1 - n + 1, u1 = u0 + n - 1, xs = cr ? u1 + 1 : u0 - 1, fw = w1 - n;
        rooms.push({ t: 'wc', u0, w0: fw + 1, u1, w1, dr: [cr ? u0 : u0 + 1, fw, cr ? u0 + 3 : u0 + 4, fw], in: M });
        walls.push([Math.min(xs, u0), fw, Math.max(xs, u1), fw], [xs, fw, xs, w1]); M.x = [Math.min(xs, u0), fw, Math.max(xs, u1), w1];
      }
    }
    // the partition along wb over every run with rooms, the walls at the ends of the runs next to the stair hall
    for (const r of runs) if (rooms.some(q => q.u0 >= r[0] && q.u1 <= r[1])) {
      walls.push([r[0], wb, r[1], wb, 1]);   // 1: the partition (doorways cut below)
      if (H && r[1] < H.u0) walls.push([r[1] + 1, wb, r[1] + 1, w1]); if (H && r[0] > H.u1) walls.push([r[0] - 1, wb, r[0] - 1, w1]);
    }
    // the doorways: the main room behind the counter (at its outer end), the guests' toilet from the dining room, the staff toilet from the main room
    // when they share a wall, else from the floor
    const M = rooms.find(r => r.t === T.m);
    for (const r of rooms) {
      if (r.dr) { if (r.dr[1] === wb) gaps.push([r.dr[0], r.dr[2]]); continue; }   // the cubicle has its doorway already
      if (r === M) { const u = food ? (cr ? r.u1 - 4 : r.u0) : cr ? r.u1 - 7 : r.u0 + 3; r.dr = [u, wb, u + (food ? 4 : 3), wb]; }   // a kitchen: in line with the aisle behind the counter
      else if (r.t === 'wc' && (r.u1 + 1 === M.u0 - 0 || r.u1 + 2 === M.u0 || r.u0 - 2 === M.u1 || r.u0 - 1 === M.u1)) { const u = r.u1 < M.u0 ? r.u1 + 1 : r.u0 - 1; r.dr = [u, w0 + 1, u, w0 + 4]; }
      else { const u = (r.u0 + r.u1 + 1) >> 1; r.dr = [u - 2, wb, u + 1, wb]; }
      if (r.dr[1] === wb && r.dr[3] === wb) gaps.push([r.dr[0], r.dr[2]]);
    }
    // a place with seats and no room for the guests' toilet behind: a cubicle in the back corner of the dining room on the far side from the
    // counter (1.2 × 1.4 m inside), its door to the room
    if (food && !rooms.some(r => r.t === 'gwc')) this.cubicle(rooms, walls, wb - 1, a, b, cr, H);
    // what the back line of the sales floor keeps clear: the doorways, the mouth of the way to the stair hall (the three cells of its end away
    // from the side wall) or, for a hall standing in the floor, all of it
    const cuts = gaps.slice(), mg = M.dr && M.dr[1] === wb ? [M.dr[0], M.dr[2]] : null;
    if (H && H.w0 <= wb - 1) cuts.push([H.u0 - 1, H.u1 + 1]); else if (wide) cuts.push([H.ap.u0, H.ap.u1]);
    return { e: wb - 1, wb, rooms, walls, gaps, cuts, mg, cr, food, H, main: T.m };
  },
  // small rooms in a back corner of the floor (6 cells deep inside): list [{ t, n — the width }] from the corner on; the far side from the
  // counter first, the other one if the stair hall stands there
  cubicle(rooms, walls, E, a, b, cr, H, list) {
    list = list || [{ t: 'gwc', n: 6 }];
    let tot = list.reduce((s, q) => s + q.n + 1, 0); if (E < 16) return;
    if (tot > b - a - 6) { list = list.slice(0, 1); tot = list[0].n + 1; if (tot > b - a - 6) return; }   // too narrow for all: the toilet alone
    for (const r of cr ? [0, 1] : [1, 0]) {
      const x0 = r ? b - tot + 1 : a, x1 = x0 + tot - 1, fw = E - 7;
      if (H && H.w0 <= E + 1 && H.u1 >= x0 - 3 && H.u0 <= x1 + 3) continue;
      if (H && H.ap && H.ap.u1 >= x0 - 2 && H.ap.u0 <= x1 + 2) continue;   // nor in front of the residents' way to their stairs
      let u = r ? b : a;
      for (const q of list) {
        const u0 = r ? u - q.n + 1 : u, u1 = u0 + q.n - 1, xs = r ? u0 - 1 : u1 + 1;
        rooms.push({ t: q.t, u0, w0: fw + 1, u1, w1: E, dr: [u0 + 1, fw, u0 + Math.min(4, q.n - 2), fw], cub: 1 });
        walls.push([xs, fw, xs, E]); u = r ? xs - 1 : xs + 1;
      }
      walls.push([x0, fw, x1, fw]); return;
    }
  },
  // no back zone fits (a unit too shallow or too narrow): the plan of the floor alone, the critic says what is missing
  none(e, H, a, b, food, m) {
    const wide = H && H.u1 - H.u0 + 1 > .4 * (b - a + 1), E = wide ? Math.max(1, H.w0 - 2) : e, rooms = [], walls = [];   // (a hall across nearly all the back leaves a lobby in front of it)
    // the toilet (and a shop's stock closet, about an eighth of the floor) in a corner of the floor
    const cl = clamp(Math.ceil(.12 * (b - a + 1) * E / 6), 8, 14);
    this.cubicle(rooms, walls, E, a, b, 0, H, food ? null : m === 'staff' ? [{ t: 'wc', n: 6 }] : [{ t: 'wc', n: 6 }, { t: m, n: cl }]);
    const cuts = H && !wide && H.w0 <= E ? [[H.u0 - 1, H.u1 + 1]] : wide ? [[H.ap.u0, H.ap.u1]] : [];
    if (rooms.length) cuts.push([Math.min(...rooms.map(r => r.u0)) - 1, Math.max(...rooms.map(r => r.u1)) + 1]);   // the cubicles: nothing along the back there, the counter stops short of them
    return { e: E, wb: null, rooms, walls, gaps: [], cuts, mg: null, cr: 0, food, H }; },
  // ---- the blocks of the plan: partitions with doorways (2.2 m high, a lintel above), the fittings of the back rooms, the people in them ----
  build(K, pl) {
    const { F, C, I, H: Hh, spot, L } = K, wl = C.white;
    const dh = 11;
    for (const q of pl.walls) {
      const [u0, w0, u1, w1] = q; let cuts = pl.rooms.map(r => r.dr).filter(d => d && d[0] <= u1 && d[2] >= u0 && d[1] <= w1 && d[3] >= w0);
      if (u0 === u1) { let s = w0; for (const d of cuts.sort((p, r) => p[1] - r[1])) { if (d[1] - 1 >= s) F(u0, 0, s, u0, Hh, d[1] - 1, wl); F(u0, dh, d[1], u0, Hh, d[3], wl); s = d[3] + 1; } if (s <= w1) F(u0, 0, s, u0, Hh, w1, wl); }
      else {   // the partition: doorways, and over a kitchen's counter the pass (an opening from 1 to 1.8 m)
        if (q[4] && pl.pass && pl.pass[0] >= u0 && pl.pass[1] <= u1) cuts.push([pl.pass[0], w0, pl.pass[1], w0, 1]);
        let s = u0; for (const d of cuts.sort((p, r) => p[0] - r[0])) { if (d[0] - 1 >= s) F(s, 0, w0, d[0] - 1, Hh, w0, wl); if (d[4]) { F(d[0], 0, w0, d[2], 4, w0, wl); F(d[0], 10, w0, d[2], Hh, w0, wl); } else F(d[0], dh, w0, d[2], Hh, w0, wl); s = d[2] + 1; } if (s <= u1) F(s, 0, w0, u1, Hh, w0, wl);
      }
    }
    for (const r of pl.rooms) this.fit(K, pl, r);
  },
  // the fittings of one back room; the doorway and a cell in front of it stay free
  fit(K, pl, r) {
    const { F, C, I, spot, wallShelf: ws0, fridge, pots } = K, { u0, w0, u1, w1, t } = r, d = r.dr;
    // a fitting keeps 2 cells clear of every doorway of the plan (its own and its neighbours' doors in its walls)
    const clr = (a0, b0, a1, b1) => !pl.rooms.some(q => q.dr && a1 >= q.dr[0] - 2 && a0 <= q.dr[2] + 2 && b1 >= q.dr[1] - 2 && b0 <= q.dr[3] + 2);
    const wallShelf = (a0, a1, b0, b1, ids, h) => { if (clr(a0, b0, a1, b1)) ws0(a0, a1, b0, b1, ids, h); };
    const free = (a, b) => !(d && b >= d[0] - 1 && a <= d[2] + 1);   // u-range a..b clear of the room's own doorway
    const side = d && d[0] === d[2];   // a doorway in a side wall
    const mu = (u0 + u1) >> 1, W = u1 - u0 + 1, D = w1 - w0 + 1;
    F(mu, K.H, (w0 + w1) >> 1, mu, K.H, (w0 + w1) >> 1, I.lit);
    if (t === 'wc' || t === 'gwc') {
      const c = d && !side ? (d[0] - u0 > u1 - d[2] ? u0 : u1 - 1) : mu;   // the bowl away from the door
      F(c, 0, w1 - 2, c + 1, 2, w1, C.white); F(c, 3, w1, c + 1, 5, w1, C.white);
      const s = c === u0 ? u1 : u0; F(s, 4, w1 - 1, s, 4, w1 - 1, C.white); F(s, 5, w1 - 1, s, 6, w1, C.mirror);   // the basin, a mirror over it
      return;
    }
    if (t === 'kitchen') {
      // the cooking line along the back wall, the range in its middle under a hood, a tall fridge by a side wall, the cook at the range
      F(u0, 0, w1 - 1, u1, 4, w1, C.steel); const rg = clamp(mu - 2, u0 + 1, u1 - 4);
      F(rg, 4, w1 - 1, rg + 3, 4, w1, I.dark); F(rg + 1, 5, w1 - 1, rg + 2, 5, w1 - 1, C.fire); F(rg - 1, 9, w1 - 2, rg + 4, 10, w1, C.steel);
      const fu = free(u0, u0 + 1) ? u0 : u1 - 1; F(fu, 0, w0 + 1, fu + 1, 9, w0 + 2, C.white);
      if (D >= 11 && W >= 12) { const iu = clamp(mu - 3, u0 + 3, u1 - 9); F(iu, 0, w1 - 7, iu + 6, 4, w1 - 6, C.steel); }   // a prep table in the middle of a deep kitchen
      spot('staff', rg + 1, w1 - 3, 2); if (W >= 18) spot('staff', clamp(rg + 8, u0 + 2, u1 - 2), w1 - 3, 2);
      return;
    }
    if (t === 'bake') {
      // the oven against the back wall with its chimney, a kneading table, sacks of flour
      const ou = clamp(mu - 3, u0, u1 - 6); F(ou, 0, w1 - 2, ou + 6, 7, w1, I.stone); F(ou + 2, 2, w1 - 2, ou + 4, 4, w1 - 2, C.fire); F(ou + 2, 8, w1 - 1, ou + 4, K.H, w1, I.stone);
      // (the baker stands before the table with a way two cells wide along the partition: the oven is 3 deep, the table 2, and in a room
      // 8 deep the table two cells off the oven left the baker one row, which nobody walks into. There it stands one cell off the oven)
      if (D >= 8) { const tw = D === 8 && (((K.L && K.L.opt) || 0).gw | 0) >= VP_BAKE_GW ? w1 - 5 : w1 - 6, tu = clamp(mu - 3, u0 + 1, u1 - 7); F(tu, 0, tw, tu + 6, 3, tw + 1, I.floor); spot('staff', tu + 3, tw - 1, 2); }
      const su = free(u0, u0 + 1) ? u0 : u1 - 1; F(su, 0, w0 + 1, su + 1, 2, w0 + 2, C.white);
      return;
    }
    if (t === 'cold') {
      fridge(u0, u1, w1 - 1, w1, K.pp); if (D >= 8 && W >= 8) { const tu = clamp(mu - 2, u0 + 1, u1 - 5); F(tu, 0, w1 - 5, tu + 4, 3, w1 - 4, C.steel); spot('staff', tu + 2, w1 - 6, 2); }
      return;
    }
    if (t === 'staff') {   // a room for the staff: a table, two chairs, lockers
      const tu = clamp(mu - 1, u0 + 2, u1 - 3); F(tu, 0, w1 - 4, tu + 2, 3, w1 - 3, I.floor); F(tu - 2, 0, w1 - 4, tu - 2, 1, w1 - 4, I.w2); F(tu + 4, 0, w1 - 3, tu + 4, 1, w1 - 3, I.w2);
      for (let u = u0; u + 1 <= u1; u += 3) if (free(u, u + 1)) F(u, 0, w0, u + 1, 9, w0, C.steel);
      return;
    }
    // a stockroom (a dispensary): shelving along the back wall and the side walls, boxes on the floor; a way of 5 cells from the doorway kept free
    const ids = t === 'disp' ? C.meds : K.stock || C.parcel, x = r.x;   // x: the toilet cubicle in a corner of the room
    const bw = x ? x[1] - 1 : w1;   // the back of the room clear of the cubicle (at the side away from it the shelves go to the wall)
    const xl = x && x[0] <= u0;   // the cubicle at the low end of u
    if (x) { const s0 = xl ? x[2] + 1 : u0, s1 = xl ? u1 : x[0] - 1; if (s1 - s0 >= 1) wallShelf(s0, s1, w1 - 1, w1, ids, 9); }
    else wallShelf(u0, u1, w1 - 1, w1, ids, 9);
    if (D >= 8) {   // the side walls: on the side of a cubicle only in front of it (a way of 3 cells left to its door)
      const e0 = x && xl ? bw - 4 : w1 - 3, e1 = x && !xl ? bw - 4 : w1 - 3;
      if (free(u0, u0 + 1) && e0 - w0 >= 3) wallShelf(u0, u0 + 1, w0 + 1, e0, ids, 9); if (free(u1 - 1, u1) && e1 - w0 >= 3) wallShelf(u1 - 1, u1, w0 + 1, e1, ids, 9);
    }
    if (W >= 12 && bw - w0 + 1 >= 9) { const bu = d && !side ? (d[0] - u0 > u1 - d[2] ? u0 + 3 : u1 - 6) : mu - 1; F(bu, 0, bw - 5, bu + 2, 3, bw - 4, C.parcel[0]); F(bu + 1, 4, bw - 5, bu + 2, 5, bw - 5, C.parcel[2]); }
    void pots;
  },
  // the tables of a dining room: fours on a grid with aisles of q (m² a seat) between them, twos where a four does not fit. Rows w0 … w1, the main
  // aisle from the door (mid ± 3) and the way to the side the staff take (sa) kept free
  dine(K, regs, q, top) {
    const { F, I, spot } = K, chair = (u, w, f) => { F(u, 0, w, u, 1, w, I.w2); spot('sit', u, w, f, 1); };
    const gap = clamp(Math.round(Math.sqrt(q * 4 / .04) - 7), 4, 8);   // a four: 7 × 7 cells with its chairs; the pitch so that one four has q × 4 m²
    let n = 0;
    for (const [p, r, w0, w1] of regs) {
      const Wu = r - p + 1, Ww = w1 - w0 + 1; if (Wu < 3 || Ww < 7) continue;
      // columns of fours (7 wide with the side chairs), then one of twos (3 wide) if it fits; spread evenly over the width
      const cols = []; let used = 0; while (used + (cols.length ? gap : 0) + 7 <= Wu) { used += (cols.length ? gap : 0) + 7; cols.push(7); }
      if (used + (cols.length ? gap : 0) + 3 <= Wu) { used += (cols.length ? gap : 0) + 3; cols.push(3); }
      const nw = Math.max(1, Math.floor((Ww + gap) / (7 + gap))), sw = (Ww - nw * 7 - (nw - 1) * gap) >> 1, sp = cols.length > 1 ? gap + Math.floor((Wu - used) / (cols.length - 1)) : gap;
      let uc = p + (cols.length > 1 ? 0 : (Wu - used) >> 1);
      for (const fu of cols) {
        const u = uc + (fu >> 1); uc += fu + sp;
        for (let j = 0; j < nw; j++) {
          const w = w0 + sw + j * (7 + gap) + 3;
          F(u, 0, w, u, 2, w, I.dark); F(u - 1, 3, w - 1, u + 1, 3, w + 1, top || I.floor);
          chair(u, w - 3, 0); chair(u, w + 3, 2); n += 2; if (fu === 7) { chair(u - 3, w, 1); chair(u + 3, w, 3); n += 2; }
        }
      }
    }
    return n;
  },
  // ---- the ways: from the door to every place of a person, found on the plan (a walker 2 × 2 cells, 40 cm, round everything that stands on the floor) ----
  // inn: the result of Venue.inner0 (after Dwell.clip); its spots get via = the corners of the shortest way, smoothed
  route(P, sh, inn) {
    const v = sh.v, dir = sh.dir, hz = !(dir & 1), len = hz ? v.x1 - v.x0 + 1 : v.z1 - v.z0 + 1, dep = hz ? v.z1 - v.z0 + 1 : v.x1 - v.x0 + 1, mid = len >> 1, y0 = v.y0;
    const inv = (x, z) => dir === 0 ? [x - v.x0, z - v.z0] : dir === 1 ? [z - v.z0, v.x1 - x] : dir === 2 ? [x - v.x0, v.z1 - z] : [z - v.z0, x - v.x0];
    const pt = (u, w) => dir === 0 ? [v.x0 + u, v.z0 + w] : dir === 1 ? [v.x1 - w, v.z0 + u] : dir === 2 ? [v.x0 + u, v.z1 - w] : [v.x0 + w, v.z0 + u];
    const g = new Uint8Array(len * dep);
    for (let u = 0; u < len; u++) for (let w = 0; w < dep; w++) if (u === 0 || u === len - 1 || w === 0 || w === dep - 1) g[w * len + u] = 1;
    for (const q of inn.x) {
      if (q[4] < y0 + 1 || q[1] > y0 + 8) continue;
      const p0 = inv(q[0], q[2]), p1 = inv(q[3], q[5]);
      for (let w = Math.max(0, Math.min(p0[1], p1[1])); w <= Math.min(dep - 1, Math.max(p0[1], p1[1])); w++) for (let u = Math.max(0, Math.min(p0[0], p1[0])); u <= Math.min(len - 1, Math.max(p0[0], p1[0])); u++) g[w * len + u] = 1;
    }
    const H = this.hall(P, sh, inv); if (H) for (let w = Math.max(0, H.w0); w <= Math.min(dep - 1, H.w1); w++) for (let u = Math.max(0, H.u0); u <= Math.min(len - 1, H.u1); u++) g[w * len + u] = 1;
    for (let u = mid - 1; u <= mid + 1; u++) g[u] = 0;   // the door
    const ok = (u, w) => u >= 0 && w >= 0 && u + 1 < len && w + 1 < dep && !g[w * len + u] && !g[w * len + u + 1] && !g[(w + 1) * len + u] && !g[(w + 1) * len + u + 1];
    const par = new Int32Array(len * dep).fill(-2), Q = [];
    for (const u of [mid - 1, mid]) if (ok(u, 0)) { par[u] = -1; Q.push(u); }
    for (let i = 0; i < Q.length; i++) { const c = Q[i], u = c % len, w = (c / len) | 0; for (const [du, dw] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const nu = u + du, nw = w + dw, k = nw * len + nu; if (ok(nu, nw) && par[k] === -2) { par[k] = c; Q.push(k); } } }
    // a straight line from walker cell p to q with the walker clear all along it
    const clear = (p, q) => { const pu = p % len, pw = (p / len) | 0, qu = q % len, qw = (q / len) | 0, n = Math.max(Math.abs(qu - pu), Math.abs(qw - pw)) * 2 || 1; for (let k = 0; k <= n; k++) { const u = pu + (qu - pu) * k / n, w = pw + (qw - pw) * k / n; if (!ok(Math.floor(u), Math.floor(w)) || !ok(Math.ceil(u), Math.ceil(w)) || !ok(Math.floor(u), Math.ceil(w)) || !ok(Math.ceil(u), Math.floor(w))) return false; } return true; };
    const W = c => { const u = c % len, w = (c / len) | 0, a = pt(u, w), b = pt(u + 1, w + 1); return [(a[0] + b[0]) / 2 + .5, (a[1] + b[1]) / 2 + .5]; };   // the middle of the walker in the world
    for (const k in inn.spots) {
      if (k === 'out' || k === 'cell') continue;
      for (const s of inn.spots[k]) {
        if (s.y > y0 + 1) continue;   // a place up on a stage or a platform keeps its way
        const sp = inv(Math.floor(s.x), Math.floor(s.z)); let best = -1, bd = 1e9;
        for (let dw = -3; dw <= 2; dw++) for (let du = -3; du <= 2; du++) { const u = sp[0] + du, w = sp[1] + dw; if (u < 0 || w < 0 || u >= len || w >= dep) continue; const c = w * len + u; if (par[c] === -2) continue; const dd = (u + .5 - sp[0]) ** 2 + (w + .5 - sp[1]) ** 2; if (dd < bd) { bd = dd; best = c; } }
        if (best < 0) continue;   // out of reach: keeps its old way (the test shows it)
        const path = []; for (let c = best; c >= 0; c = par[c]) path.push(c); path.reverse();
        const via = [path[0]]; for (let i = 0; i < path.length - 1;) { let j = path.length - 1; while (j > i + 1 && !clear(path[i], path[j])) j--; via.push(path[j]); i = j; }
        s.via = via.map(W);
      }
    }
    inn.reach = { len, dep };
    return inn;
  },
  // ---- the critic: findings of a plan on the raster V of tools/venue.test.mjs ({ len, dep, mid, g, sp }) ----
  grade(pl, V) {
    const f = [], add = (k, x) => f.push(x != null ? { k, x } : { k }), T = VP_TRADE[pl.kind] || {}, A = (r) => (r.u1 - r.u0 + 1) * (r.w1 - r.w0 + 1);
    const { len, dep, g, mid } = V; const A2 = r => A(r) - (r.x ? (r.x[2] - r.x[0] + 1) * (r.x[3] - r.x[1] + 1) : 0); const sales = (pl.b - pl.a + 1) * pl.e - (pl.H ? Math.max(0, (Math.min(pl.H.u1, pl.b) - Math.max(pl.H.u0, pl.a) + 1) * (pl.e - Math.max(1, pl.H.w0) + 1)) : 0);
    const M = pl.rooms.find(r => r.t === T.m), wc = pl.rooms.find(r => r.t === 'wc'), gwc = pl.rooms.find(r => r.t === 'gwc');
    pl.tiny = sales < 500;   // under 20 m² of floor: a kiosk or a takeaway counter (no back rooms of its own, the building's toilet)
    if (!pl.tiny) {
      if (T.m && T.m !== 'kitchen' && T.m !== 'staff' && (!M || A2(M) < Math.max(50, .1 * sales))) add('stock', M ? A2(M) : 0);
      const loo = wc || gwc; if (!loo || Math.min(loo.u1 - loo.u0 + 1, loo.w1 - loo.w0 + 1) < 5 || A(loo) < 30) add('wc');
      if (pl.food && pl.seats >= 8 && (!gwc || !gwc.dr || pl.wb != null && gwc.dr[1] > pl.wb)) add('guestwc');
      if (pl.food) { const din = sales; if (!M || A(M) < .6 * T.k * din) add('kitchen', M ? +(A(M) / din).toFixed(2) : 0); else if (pl.cnt && M.dr && (M.dr[2] < pl.cnt[0] - 2 || M.dr[0] > pl.cnt[2] + 2)) add('kitchen', 'door'); }
    }
    if (pl.food && pl.seats) { const q = sales * .04 / pl.seats; if (q < .9 || q > 3.2) add('seat', +q.toFixed(2)); }
    if (pl.wb != null && !pl.H && sales < .5 * (pl.b - pl.a + 1) * (pl.E || pl.e)) add('share');
    // customers: every place of a guest reached from the door without entering a back room
    const back = new Uint8Array(len * dep); for (const r of pl.rooms) for (let w = r.w0; w <= r.w1; w++) for (let u = r.u0; u <= r.u1; u++) back[w * len + u] = 1;
    const walk = (n, ban) => { const ok = (u, w) => { if (u < 0 || w < 0 || u + n > len || w + n > dep) return false; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = (w + j) * len + u + i; if (g[c] || ban && ban[c]) return false; } return true; }; const seen = new Uint8Array(len * dep), q = []; for (let u = mid - n + 1; u <= mid; u++) for (const w of [0, 1]) if (ok(u, w)) { seen[w * len + u] = 1; q.push(w * len + u); } while (q.length) { const c = q.pop(), u = c % len, w = (c / len) | 0; for (const [du, dw] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nu = u + du, nw = w + dw; if (ok(nu, nw) && !seen[nw * len + nu]) { seen[nw * len + nu] = 1; q.push(nw * len + nu); } } } return seen; };
    const near = (seen, u, w, n) => { for (let dw = -n - 1; dw <= 1; dw++) for (let du = -n - 1; du <= 1; du++) { const a = u + du, b = w + dw; if (a >= 0 && b >= 0 && a < len && b < dep && seen[b * len + a]) return true; } return false; };
    const cs = walk(2, back); for (const s of V.sp) if ((s.k === 'browse' || s.k === 'queue' || s.k === 'sit') && !near(cs, s.u, s.w, 2)) { add('thru', s.k); break; }
    // the main aisle: from the door to the counter (the first of the queue) a person with a trolley or a pram, 1.2 m (1 m in a unit under
    // 4.8 m; a supermarket: 0.8 m down a checkout lane)
    const qu = V.sp.find(s => s.k === 'queue'); if (qu && !pl.tiny) { const n = pl.kind === 'market' ? 4 : len >= 24 ? 6 : 5, ws = walk(n); if (!near(ws, qu.u, qu.w, n)) add('aisle', n); }
    let cost = 0, err = 0; for (const x of f) { cost += VP_COST[x.k] || 1; if (VP_ERR[x.k]) err++; }
    return { f, cost, err };
  },
};

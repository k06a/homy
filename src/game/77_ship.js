// ---------- ships at sea: the lines and home voyages of the sea ports (38_port.js), the models of SHIP (build/items/72_ships.mjs) ----------
// A ship is a vehicle of the street (Town.cars, kind 'ship', mode 'sea') that is wherever its timetable puts it: every frame it takes its
// place and heading from the world clock (Wx.clock), so nothing about it is saved and every player sees the same ship at the same place.
// A voyage is a list of legs: lying at the berth, moving sideways off it on the thrusters, turning on the spot, sailing the smoothed lane
// (speeding up and slowing down over SHIP_ACC cells, keeping to the right of a ship coming the other way), turning, moving in sideways.
// A line has two ships, half a round trip apart; a port's own ship goes out to sea and comes back. On the water a ship heaves, pitches
// and rolls with the waves under its bow, stern and sides (Sea.h), the less the bigger it is. Its decks are solid ground (the top of every
// cell column, veh.hc), so the player walks on them and is carried along (Town.rideOf). People stand about the open decks: the crew, and on
// the ships that take passengers the passengers. At a passenger ship lying at a pier the player boards with 🛳️ (led up the gangway to the
// deck) and goes ashore with 🚶 at the other end.
const SHIP_VIS = 3200, SHIP_KEEP = 5, SHIP_SIDE = 7, SHIP_TURN = .09, SHIP_ACC = 360, SHIP_WALK = 9, SHIP_HARB = 14;   // (HARB: cells/s at most in a harbour)
const SHIP_DWELL = { line: 170, home: 260 };   // seconds at a berth
const SHIP_LAT = 8;   // cells/s² sideways a hull holds in a bend (its side force is 14: Ships.step)
const SHIP_SLOT = 10, SHIP_FINE = 2, SHIP_GAP = 10;   // s: the step a timetable is moved by when it is fitted to the others of its harbour; cells of water two hulls keep between them
TOWN_EMO.ship = '🚢';
const Ships = {
  w: null, m: new Map(), vg: new Map(), live: new Map(), scanT: 0, list: [], go: null, near: null, nearT: 0, trip: null,
  reset(w) { this.w = w; this.vg = new Map(); this.live = new Map(); this.scanT = 0; this.list = []; this.go = null; this.near = null; this.trip = null; },
  T() { return this.w && this.w.inf ? this.w.T : null; },
  clock() { return Wx.clock(); },
  // the model of look n of kind id, or null while it is being made: a worker bakes and meshes it (LodPool.ship, seconds for the biggest on
  // a slow device) and the page only uploads it; without workers it is made here at once. The least used are dropped beyond SHIP_KEEP.
  it(id, n) {
    const key = id + '~' + n; let it = this.m.get(key);
    if (it) { if (it.j && !LodPool.ok) this.fill(it, this.bake(id, n)); if (!it.model) return null; this.m.delete(key); this.m.set(key, it); return it; }
    if (this.m.size >= SHIP_KEEP) this.gc();
    const q = SHIP.look(id, n), em = SHIP.K[q.i].e;
    it = { i: -1, id: 'ship', vn: n, name: '', cat: 'town', top: 'town', cul: '', emoji: em, def: null, state: 2, meta: null, model: null, thumb: null, veh: null, q, key, j: 0 };
    this.m.set(key, it); it.j = LodPool.ship(id, n);
    if (!it.j) this.fill(it, this.bake(id, n));
    return it.model ? it : null;
  },
  // bake and mesh a ship (in a worker, or here): { meta, veh, o (the fields of its ItemModel), buf, nq }
  bake(id, n) {
    const q = SHIP.look(id, n), mk = SHIP.make(q), b = bakeItem({ id: 'ship_' + id, meta: { name: 'Корабль', cat: 'town', emoji: SHIP.K[q.i].e, size: mk.size, slots: mk.slots }, fn: mk.draw }), t = {};
    decodeItem(t, b.meta, b.chunks, 1); const M = t.model, o = {};
    for (const k of ['parts', 'cw', 'ch', 'cd', 'mask', 'hmap', 'size', 'anim', 'use', 'animT', 'see', 'slotC']) o[k] = M[k];
    Mem.cpu -= M.bytes; return { meta: b.meta, veh: mk.veh, o, buf: M.buf, nq: M.nq };
  },
  // the answer of a worker to LodPool.ship: the buffers are moved, not copied
  serve(m) { const r = this.bake(m.id, m.n); return { j: m.j, ship: 1, r, tr: [r.buf, r.o.mask.buffer, r.o.hmap.buffer, r.veh.hc.buffer] }; },
  got(m) {
    let it = null; for (const v of this.m.values()) if (v.j === m.j) { it = v; break; }
    if (!it) return;   // dropped while it was being made
    if (m.err) { Log.add('worker', 'ship: ' + m.err); this.fill(it, this.bake(it.key.split('~')[0], it.vn)); return; }
    this.fill(it, m.r);
  },
  fill(it, r) {
    const o = r.o; o.id = it.id; o.i16 = new Int16Array(r.buf); o.u8 = new Uint8Array(r.buf);
    itemLabel(it, r.meta); it.meta = r.meta; it.model = new ItemModel(r.buf, r.nq, o); it.model.own(); it.model.vs = r.veh.vs; it.veh = r.veh; it.j = 0;
  },
  gc() {
    const used = new Set(); for (const c of Town.cars) if (c.kind === 'ship') used.add(c.it);
    for (const [key, it] of this.m) { if (this.m.size < SHIP_KEEP) break; if (!used.has(it) && !it.j) { it.model.free(); this.m.delete(key); } }
  },
  // ---- voyages (cached by id) ----
  // a path through points [x, z, …], rounded at the corners (Chaikin), sampled every 16 cells: { x, z (arrays), n, len }
  path(V) {
    let P = []; for (let i = 0; i < V.length; i += 2) P.push([V[i], V[i + 1]]);
    for (let it = 0; it < 4; it++) { const Q = [P[0]]; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; Q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } Q.push(P[P.length - 1]); P = Q; }
    const xs = [P[0][0]], zs = [P[0][1]], ds = [0]; let d = 0;
    for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (l < 1e-6) continue; d += l; xs.push(P[i][0]); zs.push(P[i][1]); ds.push(d); }
    return { xs, zs, ds, len: d };
  },
  // a point of a path at distance s along it: [x, z, heading]
  at(P, s, o) {
    s = clamp(s, 0, P.len); const ds = P.ds; let lo = 0, hi = ds.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ds[m] <= s) lo = m; else hi = m; }
    const t = ds[hi] > ds[lo] ? (s - ds[lo]) / (ds[hi] - ds[lo]) : 0; o[0] = lerp(P.xs[lo], P.xs[hi], t); o[1] = lerp(P.zs[lo], P.zs[hi], t);
    const a = this.pt(P, s - 40), b = this.pt(P, s + 40); o[2] = Math.atan2(b[0] - a[0], b[1] - a[1]); return o;
  },
  pt(P, s) { s = clamp(s, 0, P.len); const ds = P.ds; let lo = 0, hi = ds.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ds[m] <= s) lo = m; else hi = m; } const t = ds[hi] > ds[lo] ? (s - ds[lo]) / (ds[hi] - ds[lo]) : 0; return [lerp(P.xs[lo], P.xs[hi], t), lerp(P.zs[lo], P.zs[hi], t)]; },
  // the legs of one way: off berth a, along path P (reversed: rev), onto berth b. Returns [legs], each { k, T, … }:
  //   sideways off the berth on the thrusters, ahead along the pier into the turning basin, round on the spot to the lane, the lane
  //   (speeding up and slowing down), round in the other basin to bow-out, astern along the pier, sideways onto the berth. Every turn on
  //   the spot is where the whole hull has water around it (Port.berth: the basin), as a pilot brings a ship in
  way(a, b, P, rev, v, keep) {
    const L = [], h0 = rev ? this.at(P, P.len, [0, 0, 0])[2] + Math.PI : this.at(P, 0, [0, 0, 0])[2], h1 = rev ? this.at(P, 0, [0, 0, 0])[2] + Math.PI : this.at(P, P.len, [0, 0, 0])[2];
    const side = (x0, z0, x1, z1, yaw) => ({ k: 'side', T: Math.hypot(x1 - x0, z1 - z0) / SHIP_SIDE, x0, z0, x1, z1, yaw });
    const turn = (y0, y1, x, z) => { const d = _wrap(y1 - y0); return { k: 'turn', T: Math.abs(d) / SHIP_TURN + 2, y0, d, x, z }; };
    // the speed of a run of D cells: never a harder pull than the ship has (it gains its cruise v over SHIP_ACC cells), so a short run is slower
    const am = v * v / (2 * SHIP_ACC), pace = (u, D) => Math.min(u, Math.sqrt(am * D)), acc = (u, D) => Math.min(SHIP_ACC * (u / v) ** 2, D / 2);
    const run = (x0, z0, x1, z1, back) => { const Q = this.path([x0, z0, x1, z1]), D = Q.len, vh = pace(Math.min(v * .4, SHIP_HARB), D), a = acc(vh, D); return { k: 'run', T: D / vh + a / vh * 2, P: Q, rev: false, v: vh, acc: a, keep: 0, back }; };   // (moved as a sail leg by pose)
    L.push(side(a.x, a.z, a.ox, a.oz, a.yaw), run(a.ox, a.oz, a.sx, a.sz, 0), turn(a.yaw, h0, a.sx, a.sz));
    const D = P.len, vs = pace(v, D), as = acc(vs, D); L.push({ k: 'sail', T: D / vs + as / vs * 2, P, rev, v: vs, acc: as, keep });
    L.push(turn(h1, b.yaw, b.sx, b.sz), run(b.sx, b.sz, b.ox, b.oz, 1), side(b.ox, b.oz, b.x, b.z, b.yaw));
    return L;
  },
  // a voyage: { id, kind 'line' | 'home', q (the look of its ship), legs, T (the round trip), n (ships), ends (the berths, each with its port P) }
  // It is made in two steps. Its FACTS (lineSpec, homeSpec) are read from the landscape: the lane, the berths and their turning basins
  // (Port.berth tries circles of water with Terr.at), and the ship that can sail it (fit: the voyage made of the facts is checked whole,
  // sound); they are plain data, so a worker can work them out (spec, scan below). The voyage itself (plan, build) is arithmetic on the
  // facts: the smoothed path and the legs.
  voyage(T, id, mk) { let v = this.vg.get(id); if (v === undefined) { v = mk(); this.vg.set(id, v); } return v; },
  // the ship of a voyage: the one drawn for it if it has room at every berth it uses (ends: [[port, side], …]) and its whole voyage is
  // over open water (sound below), else the next of the list L that has (Port.room: the short pier of a village does not take every
  // ship; a long hull swings an end over what a short one clears). mk(ship, b) → the facts of the voyage with that ship. → the facts,
  // or null: no ship of the list can sail it, and the voyage is not sailed
  fit(T, L, ship, ends, mk) {
    const i0 = Math.max(0, L.indexOf(ship.id)), seen = new Set();
    for (let k = 0; k < L.length; k++) {
      const id = L[(i0 + k) % L.length]; if (seen.has(id)) continue; seen.add(id);
      const q = SHIP.look(id, ship.n), len = q.L * 5, beam = q.B * 5, b = ends.map(e => Port.berth(e[0], e[1], len, beam, T));
      if (!b.every((o, j) => Port.room(T, ends[j][0], o, len, beam))) continue;
      const sp = mk(id === ship.id ? ship : { id, n: ship.n }, b); if (this.sound(T, this.plan(T, sp))) return sp;
    }
    return null;
  },
  lineSpec(T, ln) {
    return this.fit(T, PORT_LINE[Math.min(ln.A.kind, ln.B.kind)], ln.ship, [[ln.A, 1], [ln.B, 1]], (ship, b) => ({ id: 'l' + ln.id, kind: 'line', ship, V: ln.V, P: [Port.plain(ln.A), Port.plain(ln.B)], b, ph: hash2(ln.A.gx, ln.B.gz, T.s + 4720) * 1e4 }));
  },
  homeSpec(T, P, sd, ship, V) {
    return this.fit(T, sd < 0 ? PORT_HOME[P.kind] : PORT_LINE[P.kind], ship, [[P, sd]], (ship, b) => ({ id: 'h' + P.key + ':' + sd, kind: 'home', ship, V, P: [Port.plain(P)], b, ph: hash2(P.gx, P.gz, T.s + 4721 + sd) * 1e4 }));
  },
  // the tightest bend of a path, as a radius (cells), and the speed a hull holds it at: the sideways pull v²/r within what its keel and
  // thrusters give (SHIP_LAT). A timetable faster than that is one no helm can keep: the ship slides out of its lane (a hovercraft on the
  // half circle of a bay cruise, 64 cells/s on 260 cells, went 19 cells wide). The turn is taken over chords of 100 cells: a hull answers
  // its helm in seconds, so the short kink where two legs were rounded into each other is no bend to it
  bend(P) {
    let r = Infinity; const C = 100;
    for (let s = C; s + C <= P.len; s += 40) { const a = this.pt(P, s - C), b = this.pt(P, s), c = this.pt(P, s + C), d = Math.abs(_wrap(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]))); if (d > 1e-4) r = Math.min(r, C / d); }
    return r;
  },
  pace(P, v) { return Math.min(v, Math.sqrt(SHIP_LAT * this.bend(P))); },
  // the voyage of its facts: arithmetic alone (no ground is read), so the thread that works the facts out makes it too, to check it
  // (fit); build keeps one voyage per id for the thread that sails it
  build(T, sp) { return this.voyage(T, sp.id, () => this.plan(T, sp)); },
  plan(T, sp) {
    // every berth knows its port (the name on the card of a ship, the pier a passenger boards from): the port this thread keeps for the cell
    const q = SHIP.look(sp.ship.id, sp.ship.n), beam = q.B * 5, b = sp.b.map((o, i) => Object.assign({}, o, { P: Port.take(T, sp.P[i].gx, sp.P[i].gz, sp.P[i]) || sp.P[i] })), A = b[0];
    if (sp.kind === 'line') {
      // from basin to basin: the swing points off the pier ends (the ends of the lane V) are the turning basins' job now
      const B = b[1], P = this.path([A.sx, A.sz, ...sp.V.slice(2, -2), B.sx, B.sz]), keep = beam * .7 + 40, dw = SHIP_DWELL.line;
      const v = this.pace(P, q.v * 5), legs = [{ k: 'dock', T: dw, b: A }, ...this.way(A, B, P, false, v, keep), { k: 'dock', T: dw, b: B }, ...this.way(B, A, P, true, v, keep)];
      return this.timed({ id: sp.id, kind: 'line', q, legs, T: 0, n: sp.n || 2, ends: [A, B], ph: sp.ph }, sp);
    }
    const Pt = this.path([A.sx, A.sz, ...sp.V.slice(2, -2), A.sx, A.sz]);   // (the lane from the turning basin: the swing point off the pier end, V's ends, is the basin's job now)
    const legs = [{ k: 'dock', T: SHIP_DWELL.home, b: A }, ...this.way(A, A, Pt, false, this.pace(Pt, q.v * 5 * .8), 0)];
    return this.timed({ id: sp.id, kind: 'home', q, legs, T: 0, n: 1, ends: [A], ph: sp.ph }, sp);
  },
  // the round trip of a voyage: what its legs take, or the period its harbour's timetable gave it (sp.T, slot below): the ship lies
  // at its berths that much longer
  timed(G, sp) {
    const T0 = G.legs.reduce((s, l) => s + l.T, 0); G.T = T0;
    if (sp.T > T0) { const D = G.legs.filter(g => g.k === 'dock'), e = (sp.T - T0) / D.length; for (const g of D) g.T += e; G.T = sp.T; }
    return G;
  },
  // the voyages of a port as the game sails them (the facts of its cell, with the timetable of its harbour): for the tools and the tests
  line(T, ln) { const sp = this.spec(T, ln.A.gx, ln.A.gz).vs.find(v => v.kind === 'line'); return sp ? this.build(T, sp) : null; },
  home(T, P, sd) { const sp = this.spec(T, P.gx, P.gz).vs.find(v => v.id === 'h' + P.key + ':' + sd); return sp ? this.build(T, sp) : null; },
  // ---- the timetable of a harbour is made as one ----
  // Two hulls never take the same water at the same time. A ship at sea follows its timetable, a pure function of the clock, so nobody
  // can wait for anybody on the day: the waiting is put into the timetables. The voyages that share water (those of one port, and of
  // the two ports of a line) get periods that divide one common period (each lies longer at its berths for it), and then the start of
  // each is moved, a step at a time, until over the whole common period none of its hulls comes within SHIP_GAP of a hull already
  // placed: the line first, then the ships of the ports' own. This is a periodic timetable as railways make them (the periodic event
  // scheduling problem of Serafini and Ukovich, 1989: events with one period and bounds on their differences), solved the simple way,
  // by putting the voyages in one after another, and checked whole, with the hulls and not with bounds: a berth window, as a port gives
  // a liner. A voyage that finds no place is not sailed; a line whose two ships would meet each other has one ship.
  // sps: the facts of the voyages, the first the most senior. → the facts of those that sail, with their period T and start ph
  // (RX, since SEAWAY_GW, the timetable made again once the ways are known, final below: id → the railway spans that open for that
  // voyage. The trains are one more bound of the same problem: the common period is a whole number of the headways of that line, such a
  // voyage takes the whole of it, and starts, a finer step at a time, where no train is due while its ships pass, Seaway.free)
  slot(T, sps, RX) {
    const N = sps.map(sp => this.plan(T, sp)), put = [], out = []; let Tc = Math.max(0, ...N.map(G => G.T)), Q = 0, bad = null;
    if (RX) {
      for (let j = 0; j < sps.length; j++) { const rx = RX.get(sps[j].id), b = rx ? Seaway.beat(rx) : 0; if (!rx) continue; if (!b || Q && Math.abs(b - Q) > 1e-6) (bad || (bad = new Set())).add(j); else Q = b; }
      if (Q) { Q *= Math.max(1, ...N.map((G, j) => RX.get(sps[j].id) ? G.n : 1)); Tc = Math.ceil(Tc / Q - 1e-9) * Q; }
    }
    for (let j = 0; j < sps.length; j++) {
      if (bad && bad.has(j)) continue; const rx = RX ? RX.get(sps[j].id) : null;
      const sp = Object.assign({}, sps[j]); sp.T = rx ? Tc : Tc / Math.max(1, Math.floor(Tc / N[j].T + 1e-9));
      let G = this.plan(T, sp); if (G.n > 1 && !this.apart(G, 0, G, 1, Tc)) { sp.n = 1; G = this.plan(T, sp); }
      const st = rx ? SHIP_FINE : SHIP_SLOT, n = Math.ceil(sp.T / st); let ok = false;
      for (let m = 0; m < n && !ok; m++) { G.ph = (sps[j].ph + m * st) % sp.T; ok = (!rx || Seaway.free(G, rx)) && put.every(H => this.clear(G, H, Tc)); }
      if (ok) { sp.ph = G.ph; put.push(G); out.push(sp); }
    }
    return out;
  },
  // The timetable of a harbour once the ways over its lanes are known (since SEAWAY_GW: the lanes are laid before the ways, the ways
  // read them, and only then is it known which voyages a way bars and which pass a railway span that opens between the trains). The
  // voyages a way bars stay in port (a ship of the port's own first tries the other way round its bay) and the others keep their times;
  // where a railway span opens for one of them or a tour changed, the timetable of those that sail is made again (slot, with the trains in it), and the voyages as the generator keeps them (all) take the new times:
  // the spans open by them (Seaway.open). Does voyage G sail by it → true / false (null: not known within ms, the page asks in slices)
  final(T, G, ms) {
    const F = T._vfin || (T._vfin = new Map()); let R = F.get(G.hk);
    if (!R) {
      const Gs = T._vco.get(G.hk).map(sp => this.kept(T, sp, G.hk)); let again = false;
      for (const H of Gs) {
        const w = Seaway.ways(T, H, ms); if (w == null) return null; if (w && H.rx) again = true;
        // a ship of the port's own whose bridge cannot let it through goes the other way round its bay: the tour that crosses the plan
        // of no way (Port.tour), if its water is still there on the finished land
        if (!w && H.kind === 'home' && H.alt === undefined) {
          const q = H.sp.P[0], P = Port.site(T, q.gx, q.gz), V = P && Port.tour(T, P, 2), sp = V ? this.homeSpec(T, P, +H.id.slice(H.id.lastIndexOf(':') + 1), H.sp.ship, V) : null;
          H.alt = sp ? Object.assign(this.plan(T, sp), { sp }) : null;
        }
        if (!w && H.alt) {
          const v = Seaway.ways(T, H.alt, ms); if (v == null) return null;
          if (v) { const A = H.alt; H.alt = null; H.was = H.low; Object.assign(H, this.plan(T, A.sp)); H.sp = A.sp; H.way = true; H.low = null; H.rx = A.rx; again = true; } else H.alt = null;
        }
      }
      const keep = Gs.filter(H => H.way); R = new Set();
      if (!again) for (const H of keep) R.add(H.id);
      else {
        for (const sp of this.slot(T, keep.map(H => Object.assign({}, H.sp, { T: 0 })), new Map(keep.filter(H => H.rx).map(H => [H.id, H.rx])))) { const H = this.kept(T, sp, G.hk); Object.assign(H, this.plan(T, sp)); H.sp = sp; R.add(H.id); }
        for (const H of keep) if (!R.has(H.id)) H.low = H.rx ? H.rx[0] : { x: H.ends[0].x, z: H.ends[0].z, r: { cls: 0 } };   // (no second between the trains, or no water left in the timetable)
      }
      F.set(G.hk, R);
    }
    return R.has(G.id);
  },
  // the voyage of facts sp as the generator keeps it (hk: its harbour, the key of specs)
  kept(T, sp, hk) { const M = T._vg || (T._vg = new Map()); let G = M.get(sp.id); if (G === undefined) { G = this.plan(T, sp); G.sp = sp; G.hk = hk; M.set(sp.id, G); } return G; },
  clear(G, H, Tc) { for (let i = 0; i < G.n; i++) for (let j = 0; j < H.n; j++) if (!this.apart(G, i, H, j, Tc)) return false; return true; },
  // do ship i of voyage G and ship j of voyage H keep apart over the clock 0 … Tc: their hulls, SHIP_GAP wider all round, never overlap.
  // The clock goes on by what the two can close of the water between them, half a second at the least
  apart(G, i, H, j, Tc) {
    const a = this._pa || (this._pa = [0, 0, 0, 0, 0, 0]), b = this._pb || (this._pb = [0, 0, 0, 0, 0, 0]), la = G.q.L * 2.5 + SHIP_GAP, wa = G.q.B * 2.5 + SHIP_GAP, lb = H.q.L * 2.5 + SHIP_GAP, wb = H.q.B * 2.5 + SHIP_GAP;
    const R = Math.hypot(la, wa) + Math.hypot(lb, wb), V = this.fast(G) + this.fast(H);
    for (let S = 0; S < Tc;) {
      this.pose(G, i, S, a); this.pose(H, j, S, b); const dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz);
      if (d < R && this.lap(dx, dz, a[2], la, wa, b[2], lb, wb)) return false;
      S += Math.max(.5, (d - R) / V);
    }
    return true;
  },
  fast(G) { if (!G.vm) { let v = SHIP_SIDE; for (const g of G.legs) if (g.v > v) v = g.v; G.vm = v + 1; } return G.vm; },
  // two rectangles (half length l, half width w, heading y; the second (dx, dz) from the first) overlap: no axis of either parts them
  lap(dx, dz, ya, la, wa, yb, lb, wb) {
    const sa = Math.sin(ya), ca = Math.cos(ya), sb = Math.sin(yb), cb = Math.cos(yb), c = Math.abs(sa * sb + ca * cb), s = Math.abs(sa * cb - ca * sb);
    return Math.abs(dx * sa + dz * ca) <= la + lb * c + wb * s && Math.abs(dx * ca - dz * sa) <= wa + lb * s + wb * c && Math.abs(dx * sb + dz * cb) <= lb + la * c + wa * s && Math.abs(dx * cb - dz * sb) <= wb + la * s + wa * c;
  },
  // what sails from the port of a settlement cell, as plain data: { gx, gz, P (Port.plain, null: no port there), vs: [the facts of its
  // voyages] }. A pure function of the seed, the same on every thread; always at full detail. It is the dear part of the ships: the lanes
  // are tried over the landscape of whole regions (Port.line: the ports of 9 × 9 cells, Port.clear: the ground every 24 cells of a lane)
  // the facts of the voyages of port P, with the timetable of its harbour
  specs(T, P) {
    const vs = [];
    // the voyages that share its water: its line with the ships of both ports' own, or its own ship and (no line) a passenger ship
    // that takes people round the bay and back; their timetable is made as one (slot), the same from either port of a line
    const ln = Port.line(T, P), M = T._vco || (T._vco = new Map()), key = ln ? 'l' + ln.id : 'p' + P.key; let all = M.get(key);
    if (!all) {
      all = [];
      if (ln) { all.push(this.lineSpec(T, ln)); for (const Q of [ln.A, ln.B]) { const V = Port.loop(T, Q); if (V) all.push(this.homeSpec(T, Q, -1, Q.home, V)); } }
      else { const V = Port.loop(T, P), L = PORT_LINE[P.kind]; if (V) all.push(this.homeSpec(T, P, -1, P.home, V), this.homeSpec(T, P, 1, { id: L[Math.floor(hash2(P.gx, P.gz, T.s + 4722) * L.length)], n: P.home.n + 1 }, V)); }
      all = this.slot(T, all.filter(Boolean)); M.set(key, all);   // (a voyage no ship of its list has room for is not sailed)
    }
    for (const sp of all) if (sp.P.some(q => q.key === P.key)) vs.push(sp);
    return vs;
  },
  // the voyages of port P as the generator knows them (a way asks which ships pass under it, 38_seaway.js): planned from the same facts,
  // kept with the land they are worked out from (a worker serves several lands), the line of two ports the same object from either end
  all(T, P) {
    if (P.vy) return P.vy; const ln = Port.line(T, P), hk = ln ? 'l' + ln.id : 'p' + P.key;
    return P.vy = this.specs(T, P).map(sp => this.kept(T, sp, hk));
  },
  spec(T, gx, gz) {
    const q0 = T.q, w0 = WL; T.q = 0;
    try {
      const P = Port.site(T, gx, gz); if (!P) return { gx, gz, P: null, vs: [] };
      // since SEAWAY_GW only the voyages every way over their lanes lets through (Seaway.sails; a railway span that opens fits the
      // voyage between its trains: the timetable of the harbour made again, final)
      const vs = T.gw >= SEAWAY_GW ? this.all(T, P).filter(G => Seaway.sails(T, G)).map(G => G.sp) : this.specs(T, P);
      return { gx, gz, P: Port.plain(P), vs };
    } finally { T.q = q0; WL = w0; }
  },
  // The passage plan is checked before anybody sails it, as a route is checked on the chart (the route check of an ECDIS, IMO resolution
  // MSC.232(82): the whole planned track against the depth and against what stands in its way): the voyage itself, with the hull of
  // its own ship, whatever the lanes and the basins it was put together from were checked for (a lane is checked as a strip between the
  // ends of two piers, a ship sails it from its own turning basin, rounded at the bends and to the right of the ship coming the other
  // way). Where it lies still (at a berth, at the start of every leg) the whole outline of the hull a step apart; under way, a step
  // apart along its track, the bow, the stern and both sides (what crosses the strip a hull sweeps crosses the tracks of its sides);
  // a turn on the spot is the turning circle's own check (Port.swing: its whole rim). Every point is open water (Port.open): deep, and
  // nothing built over it. A voyage that fails with one ship is tried with the next of its list (fit); one that fails with every ship
  // is not sailed, rather than sailed through a bridge. It reads the ground, so it is part of the facts a worker works out. → G or null
  sound(T, G) {
    if (G.ends.some(b => !b.ok)) return null;
    const len = G.q.L * 5, hw = G.q.B * 2.5 * .8, la = len * .46, o = [0, 0, 0, 0, 0, 0], ST = PORT_STEP, pts = [[la, 0], [-la, 0], [len * .2, hw], [len * .2, -hw], [0, hw], [0, -hw], [-len * .3, hw], [-len * .3, -hw]];   // (the points of Hull.free, and the middle of each side)
    // (mo: out at sea and swinging round in a basin the hull keeps off the water of every berth too, Port.moor: a ship lying there cannot give way)
    const ok = (x, z, mo) => Port.open(T, x, z, 1) && !(mo && Port.moor(T, x, z));
    const at = (t, all, mo) => {
      this.pose(G, 0, t - G.ph, o); const s = Math.sin(o[2]), k = Math.cos(o[2]);
      if (all) { for (let a = -la; a <= la; a += ST) for (const b of [-hw, 0, hw]) if (!ok(o[0] + s * a + k * b, o[1] + k * a - s * b, mo)) return false; return true; }
      for (const [a, b] of pts) if (!ok(o[0] + s * a + k * b, o[1] + k * a - s * b, mo)) return false; return true;
    };
    let t0 = 0;
    for (const g of G.legs) {
      const mo = g.k === 'sail' || g.k === 'turn'; if (!at(t0 + 1e-3, true, mo)) return null;
      const D = g.k === 'side' ? Math.hypot(g.x1 - g.x0, g.z1 - g.z0) * 1.5 : g.k === 'run' || g.k === 'sail' ? g.P.len + 2 * g.acc : g.k === 'turn' ? Math.abs(g.d) * la * 1.5 : 0, n = Math.ceil(D / ST);   // (the way made in equal steps of time: a start and a stop are slower; a turn: the way its ends go)
      for (let i = 1; i < n; i++) if (!at(t0 + g.T * i / n, false, mo)) return null;
      t0 += g.T;
    }
    return G;
  },
  // where ship i of a voyage is at clock S: o = [x, z, yaw, v, leg index, t in the leg]
  pose(G, i, S, o) {
    let t = ((S + G.ph + i * G.T / 2) % G.T + G.T) % G.T, j = 0; const L = G.legs;
    while (j < L.length - 1 && t >= L[j].T) { t -= L[j].T; j++; }
    const g = L[j], k = clamp(t / g.T, 0, 1); o[4] = j; o[5] = t;
    if (g.k === 'dock') { o[0] = g.b.x; o[1] = g.b.z; o[2] = g.b.yaw; o[3] = 0; }
    else if (g.k === 'side') { const s = k * k * (3 - 2 * k); o[0] = lerp(g.x0, g.x1, s); o[1] = lerp(g.z0, g.z1, s); o[2] = g.yaw; o[3] = 0; }
    else if (g.k === 'turn') { const s = k * k * (3 - 2 * k); o[0] = g.x; o[1] = g.z; o[2] = g.y0 + g.d * s; o[3] = 0; }
    else {   // sailing: speed up over acc, cruise, slow down over acc
      const v = g.v, a = g.acc, ta = 2 * a / v, D = g.P.len; let s, sp;
      if (t < ta) { sp = v * t / ta; s = .5 * sp * t; } else if (t > g.T - ta) { const r = g.T - t; sp = v * r / ta; s = D - .5 * sp * r; } else { sp = v; s = a + (t - ta) * v; }
      // keep to the right of the ship coming the other way: away from the middle of the lane once out of the harbours. The heading is
      // the way the shifted line goes (the bow points where the ship moves: a hull does not crab), astern the other way round
      // (the shift eased in over ten times its width: a gentle change of lane)
      const w = (u, q) => { this.at(g.P, g.rev ? D - u : u, q); const y = g.rev ? q[2] + Math.PI : q[2], f = g.keep * sstep(0, Math.max(500, g.keep * 10), Math.min(u, D - u)); q[0] -= Math.cos(y) * f; q[1] += Math.sin(y) * f; return q; };
      const q = w(s, this._q || (this._q = [0, 0, 0])), x = q[0], z = q[1], qa = w(s - 40, this._qa || (this._qa = [0, 0, 0])), qb = w(s + 40, this._qb || (this._qb = [0, 0, 0]));
      let yaw = Math.hypot(qb[0] - qa[0], qb[1] - qa[1]) > 1 ? Math.atan2(qb[0] - qa[0], qb[1] - qa[1]) : g.rev ? q[2] + Math.PI : q[2]; if (g.back) { yaw += Math.PI; sp = -sp; }
      o[0] = x; o[1] = z; o[2] = yaw; o[3] = sp;
    }
    return o;
  },
  // ---- the ships around the player ----
  update(dt, p) {
    const T = this.T(); if (!T || !Port.ok(T) || !Town.ready() || typeof SHIP === 'undefined') return;
    const e = Sim.eye(p);
    if ((this.scanT -= dt) <= 0) { this.scanT = 1; this.scan(T, e); }
    const S = this.clock(), o = this._o || (this._o = [0, 0, 0, 0, 0, 0]);
    for (const G of this.list) for (let i = 0; i < G.n; i++) {
      const k = G.id + '#' + i; this.pose(G, i, S, o); const d = Math.hypot(o[0] - e.x, o[1] - e.z); let c = this.live.get(k);
      if (c && Town.cars.indexOf(c) < 0) { this.live.delete(k); c = null; }
      if (!c && d < SHIP_VIS) { c = this.make(G, i, o); if (c) this.live.set(k, c); }
      else if (c && d > SHIP_VIS + 300 && Town.ride !== c && !(this.trip && this.trip.c === c)) { Town.cars.splice(Town.cars.indexOf(c), 1); this.live.delete(k); }
    }
    if (this.go) this.walk(dt, p);
    if ((this.nearT -= dt) <= 0) { this.nearT = .25; const n = this.boardable(p); if (n !== this.near) { this.near = n; Walk.refreshActs(); } }
    this.tripTick(S, p);
  },
  // the voyages of the ports within 3 settlement cells, the nearest first. What sails from a cell (spec) is a fact of the seed that a
  // worker works out (Facts 'port', 32_land.js): Anton's report of build 484 showed a frame of half a second in here, when the page
  // itself read the ground of far lanes. A ship is there a moment after its cell is known, as its model is (it).
  scan(T, e) {
    const gx = Math.floor(e.x / ST_G), gz = Math.floor(e.z / ST_G), out = new Set(); Facts.begin();
    for (let r = 0; r <= 3; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const c = Facts.get('port', gx + dx, gz + dz); if (c) for (const sp of c.vs) out.add(this.build(T, sp));
    }
    this.list = [...out];
  },
  make(G, i, o) {
    const it = this.it(G.q.id, G.q.n); if (!it) return null; const m = it.model, s = m.size, vs = m.vs, v = it.veh;
    const u = Town.make(it, defSlots(it), o[0], WL0 - v.draft, o[1], o[2]);
    Object.assign(u, { id: 'ship', kind: 'ship', mode: 'sea', units: [u], car: u, dir: 1, len: s[2] * vs, wid: s[0] * vs, off: 0, roll: 0, crew: [], occ: [], sto: [], veh: v, hc: v.hc, cw: v.cw, cd: v.cd,
      edge: true, vmax: G.q.v * 5, v: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, tilt: 0, bank: 0, bp: v.draft / vs, seed: 7919 * i + G.legs.length, empty: false, G, i, far: SHIP_VIS + 600, hv: 0, hornT: 0, leg: -1 });
    this.people(u, RNG(((G.ph * 1000) | 0) ^ (i * 977)));
    Spawn.track(u); this.step(u, 0); return u;
  },
  // the open decks: the flat cells (all eight around at the same height), by height; spots where people stand
  decks(u) {
    if (u.it.dk) return u.it.dk; const { hc, cw, cd } = u, by = new Map();
    for (let k = 2; k < cd - 2; k++) for (let i = 2; i < cw - 2; i++) {
      const h = hc[k * cw + i]; if (!h) continue; let flat = true;
      for (let dz = -2; dz <= 2 && flat; dz++) for (let dx = -2; dx <= 2; dx++) if (hc[(k + dz) * cw + i + dx] !== h) { flat = false; break; }
      if (flat) { let L = by.get(h); if (!L) by.set(h, L = []); L.push(k * cw + i); }
    }
    return u.it.dk = [...by.entries()].filter(e => e[1].length > 30).sort((a, b) => b[1].length - a[1].length);
  },
  people(u, R) {
    const D = this.decks(u); if (!D.length) return; const pax = u.veh.pax, n = pax ? Math.min(40, Math.round(u.len / 22)) : 2 + Math.floor(u.len / 300);
    for (let j = 0; j < n; j++) {
      const L = D[pax && D.length > 1 && j % 3 === 0 ? 1 : 0][1], q = L[Math.floor(R() * L.length)], i = q % u.cw, k = Math.floor(q / u.cw);
      const crew = !pax || j < 2, o = Life.person(R, crew ? 'a' : R.chance(.2) ? 'k' : R.chance(.2) ? 'o' : 'a', R.chance(.5) ? 'm' : 'f', R.pick(TOWN_COL.skin), u.x, u.z); if (!o) continue;
      o.inst.legs = 0; o.inst.arms = R.chance(.3) ? 4 : 0; o.sx = i + .5 - u.wid / 2; o.sz = k + .5 - u.len / 2; o.sy = u.hc[q]; o.ry = R() * TAU; u.crew.push(o);
    }
  },
  // one step of a ship (from Town.update). The voyage is its plan (pose: where the timetable puts it now); the crew at the helm keeps to it
  // through the one physics of a hull (77_hull.js): the propeller and the rudder under way, the thrusters off and onto the berth and in
  // the turns on the spot. Far from the player it lies exactly on its plan (Helm.keep), so every device sees it in the same place
  step(c, dt) {
    const v = c.veh, G = c.G, S = this.clock(), o = this.pose(G, c.i, S, this._s || (this._s = [0, 0, 0, 0, 0, 0]));
    if (!c.H) { const vm = G.q.v * 5; c.H = Hull.make({ len: c.len, wid: c.wid, vmax: vm, acc: vm * vm / (2 * SHIP_ACC), draft: v.draft, turn: .22, rud: .14, side: 14 }); }
    const ref = Helm.ref((t, q) => { const r = this.pose(G, c.i, S + t, this._t || (this._t = [0, 0, 0, 0, 0, 0])); q[0] = r[0]; q[1] = r[1]; q[2] = r[2]; return q; }, 0, this._ref || (this._ref = {}));
    if (dt > 0 && Hull.near(c, Walk.p)) Hull.phys(c, Helm.follow(c, ref, null), dt, null); else Helm.keep(c, ref);
    Hull.float(c, dt);   // the sea under the bow, the stern and both sides: heave, pitch and roll, damped (a hovercraft rides its skirt)
    Town.place(c, dt); c.roll = c.dist / 16;   // the paddle wheels turn with the way made
    // the horn when it casts off, the bow wave while it sails (near the player)
    if (o[4] !== c.leg) { const was = c.leg, g = c.G.legs[o[4]]; c.leg = o[4]; if (was >= 0 && g && g.k === 'side' && c.G.legs[was].k === 'dock' && Math.hypot(c.x - Walk.p.x, c.z - Walk.p.z) < 900) Horn.toot(c, 2, null, 2.2); }
    if (dt && c.v > 8 && (c.sprT = (c.sprT || 0) - dt) <= 0 && Math.hypot(c.x - Walk.p.x, c.z - Walk.p.z) < 220) { c.sprT = .35; const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), a = c.len / 2; Splash.at(c.x + fx * a + fz * (Math.random() - .5) * c.wid * .5, WL0 + .5, c.z + fz * a - fx * (Math.random() - .5) * c.wid * .5, .3 + c.v / 120); }
  },
  // the name of a kind of ship (marked strings: made when asked, in the language of the moment)
  kind(id) {
    switch (id) {
      case 'container': return tr('Контейнеровоз', 'Container ship'); case 'tanker': return tr('Танкер', 'Tanker'); case 'bulk': return tr('Балкер', 'Bulk carrier');
      case 'lng': return tr('Газовоз', 'Gas carrier'); case 'carrier': return tr('Ролкер', 'Car carrier'); case 'cruise': return tr('Круизный лайнер', 'Cruise liner');
      case 'ferry': return tr('Паром', 'Ferry'); case 'catferry': return tr('Скоростной катамаран', 'Fast catamaran'); case 'river': return tr('Речной теплоход', 'River cruiser');
      case 'paddle': return tr('Колёсный пароход', 'Paddle steamer'); case 'trawler': return tr('Траулер', 'Trawler'); case 'tug': return tr('Буксир', 'Tug');
      case 'icebreaker': return tr('Ледокол', 'Icebreaker'); case 'research': return tr('Научное судно', 'Research vessel'); case 'destroyer': return tr('Эсминец', 'Destroyer');
      case 'tallship': return tr('Парусник', 'Tall ship'); case 'yacht': return tr('Яхта', 'Yacht'); case 'superyacht': return tr('Мегаяхта', 'Superyacht');
      case 'hover': return tr('Судно на воздушной подушке', 'Hovercraft'); default: return tr('Баржа', 'Barge');
    }
  },
  // a tap on a ship: what it is and where it goes
  tap(c) {
    const G = c.G, em = SHIP.K[G.q.i].e, k = this.kind(G.q.id);
    if (G.kind === 'line') return toast(em + ' ' + k + ' · ' + tr('линия {0} — {1}', 'line {0} to {1}', G.ends[0].P.name, G.ends[1].P.name), 3000);
    toast(em + ' ' + k + ' · ' + (c.veh.pax ? tr('прогулки по заливу из {0}', 'cruises round the bay from {0}', G.ends[0].P.name) : tr('порт приписки {0}', 'home port {0}', G.ends[0].P.name)), 3000);
  },
  // ---- the passenger ----
  // the passenger ship lying at the pier the player stands on (or the one the player stands on, lying at a pier): { c, P, b, on }
  boardable(p) {
    if (Walk.ride || this.go) return null; const S = this.clock(), o = [0, 0, 0, 0, 0, 0];
    for (const c of Town.cars) {
      if (c.kind !== 'ship' || !c.veh.pax) continue; this.pose(c.G, c.i, S, o); const g = c.G.legs[o[4]]; if (g.k !== 'dock') continue;
      const P = g.b.P, on = Town.ride === c; if (!P) continue;
      if (on) return { c, P, b: g.b, on, left: g.T - o[5] };
      const [u, v] = Port.uv(P, p.x, p.z); if (Math.abs(u) <= PORT_PW / 2 && v > P.PL - c.len - 30 && v < P.PL && Math.abs(p.y - P.y) < 3 && g.T - o[5] > 12) return { c, P, b: g.b, on, left: g.T - o[5] };
    }
    return null;
  },
  btn() {
    const n = this.near; if (!n) return '';
    return n.on ? `<button class="btn go" data-act="ashore">${tr('🚶 На берег', '🚶 Go ashore')}</button>` : `<button class="btn go" data-act="sail">${tr('🛳️ На борт', '🛳️ Board')}</button>`;
  },
  // the gangway: from the pier edge by the ship onto the open deck nearest to it (the one nearest the height of the pier first), a few
  // steps in. The led walk passes through rails and bulwarks (Walk does not move the player meanwhile, nor do the bumpers push)
  board() {
    const n = this.near; if (!n || n.on) return; const c = n.c, p = Walk.p, P = n.P, sd = n.b.sd, D = this.decks(c);
    if (!D.length) return; const v = clamp(Port.uv(P, p.x, p.z)[1], P.PL - c.len * .8, P.PL - 20), [ex, ez] = Port.xz(P, sd * (PORT_PW / 2 - 2), v);
    let best = null, bd = 1e9;
    for (const [h, L] of D) for (const q of L) {
      const [x, z] = Drive.world(c, Math.floor(q / c.cw) + .5 - c.len / 2, q % c.cw + .5 - c.wid / 2), d = Math.hypot(x - ex, z - ez) + Math.abs(c.y + h - P.y) * 2;
      if (d < bd) { bd = d; best = [x, c.y + h, z]; }
    }
    const [bx, by, bz] = best, k = 2.5 / Math.max(1, Math.hypot(bx - ex, bz - ez)), [dx, dz] = [bx + (bx - ex) * k, bz + (bz - ez) * k];
    this.go = { P: [[p.x, p.y, p.z], [ex, P.y, ez], [bx, by, bz], [dx, by, dz]], i: 1, k: 'on', c };
    Sfx.play('ui'); toast(tr('🛳️ По трапу на борт. Отправление через {0} с', '🛳️ Up the gangway. We sail in {0} s', Math.round(n.left)), 3000);
  },
  ashore() {
    const n = this.near; if (!n || !n.on) return; const c = n.c, p = Walk.p, P = n.P, sd = n.b.sd, v = Port.uv(P, p.x, p.z)[1], vv = clamp(v, P.PL - c.len + 20, P.PL - 20);
    const [ex, ez] = Port.xz(P, sd * (PORT_PW / 2 - 2), vv), [fx, fz] = Port.xz(P, 0, vv - 30);
    this.go = { P: [[p.x, p.y, p.z], [ex, P.y, ez], [fx, P.y, fz]], i: 1, k: 'off', c, to: P };
    Sfx.play('ui');
  },
  // the led walk (Walk does not move the player meanwhile, see 70_walk.js)
  walk(dt, p) {
    const G = this.go; let d = SHIP_WALK * dt;
    while (d > 0 && G.i < G.P.length) {
      const B = G.P[G.i], dx = B[0] - p.x, dz = B[2] - p.z, L = Math.hypot(dx, dz);
      if (L <= d) { p.x = B[0]; p.z = B[2]; p.y = B[1]; G.i++; d -= L; continue; }
      const A = G.P[G.i - 1], f = d / L; p.x += dx * f; p.z += dz * f; const tot = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1; p.y = A[1] + (B[1] - A[1]) * clamp(1 - Math.hypot(B[0] - p.x, B[2] - p.z) / tot, 0, 1);
      p.yaw += _wrap(Math.atan2(dx, dz) - p.yaw) * Math.min(1, dt * 5); d = 0;
    }
    p.vy = 0; p.ground = true; if (Walk.me) Walk.me.gait = 1;
    if (G.i < G.P.length) return;
    this.go = null; p.y += .05;
    if (G.k === 'on') { const G2 = G.c.G, to = G2.kind === 'line' ? G2.ends.find(b => b.P !== this.boardable0(G.c)) : null; this.trip = { c: G.c, st: 'dock' }; toast(G2.kind === 'line' && to ? tr('🛳️ Добро пожаловать на борт! Курс на {0}', '🛳️ Welcome aboard! Bound for {0}', to.P.name) : tr('🛳️ Добро пожаловать на борт! Прогулка по заливу', '🛳️ Welcome aboard! A cruise round the bay'), 3600); }
    else { this.trip = null; toast(tr('⚓ Добро пожаловать в {0}!', '⚓ Welcome to {0}!', G.to.name), 3200); }
    Walk.refreshActs();
  },
  boardable0(c) { const o = this.pose(c.G, c.i, this.clock(), [0, 0, 0, 0, 0, 0]), g = c.G.legs[o[4]]; return g.k === 'dock' ? g.b.P : null; },
  // on board: the captain's words when it casts off and when it comes in
  tripTick(S, p) {
    const F = this.trip; if (!F) return; const c = F.c;
    if (Town.cars.indexOf(c) < 0 || Town.ride !== c && !this.go && Math.hypot(p.x - c.x, p.z - c.z) > c.len) { this.trip = null; return; }
    const o = this.pose(c.G, c.i, S, [0, 0, 0, 0, 0, 0]), g = c.G.legs[o[4]], st = g.k === 'dock' ? 'dock' : g.k === 'sail' ? 'sail' : 'move'; if (st === F.st) return;
    const was = F.st; F.st = st; const who = tr('Капитан', 'Captain') + ': ';
    if (st === 'move' && was === 'dock') toast('🛳️ ' + who + tr('отдать швартовы!', 'cast off!'), 2600);
    else if (st === 'sail') toast('🌊 ' + who + tr('полный вперёд, в пути {0} мин', 'full ahead, {0} minutes to go', Math.max(1, Math.round(g.T * 840 / DAY_S))), 3200);
    else if (st === 'dock' && g.b.P) toast('⚓ ' + who + tr('{0}, причаливаем. Сходите на берег', '{0}, we are alongside. You may go ashore', g.b.P.name), 3600);
  },
};
// what sails from a cell is a fact of the seed (Facts, 32_land.js); its port becomes the page's own answer for that cell (Port.take)
Facts.kind('port', (T, gx, gz) => Ships.spec(T, gx, gz), (T, gx, gz, r) => { if (r) Port.take(T, gx, gz, r.P); });

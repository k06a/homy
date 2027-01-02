// ---------- town routes, deterministic road streams, urban arrivals and bus door boarding ----------
// Extends Town (74_town.js) with route paths, inter-settlement road traffic streams (rdTraffic), urban visitor routing (roadIn / roam / rdTurn),
// and bus stop door boarding via Drive.board / Drive.through.
const RD_STUB = 160;   // a road shorter than this (cells) joins two others and has no traffic of its own: the cars of a road came out of nowhere on it, one after the other
const RD_BEND = 45;   // the radius of the bend by which a lane comes onto the ring of a roundabout and leaves it (cells, 9 m: Navi.isle)
const RM_OUT = 1e5, RM_ON = 34;   // Town.leave: the numbers of the ways out among those of roaming; where on the lane of the road the way joins it
Object.assign(Town, {
  net() {
    if (this._net !== undefined) return this._net;
    const w = this.w, T = w.T;
    if (T.link === undefined) {
      if (Land.fr && w.pid && LodPool.ok && Settle.lack(w, -64, -1800, 64, 1800)) return null;
      T.mkLink();
    }
    const k = T.link; if (!k) return this._net = null;
    if (!k.s.plan) {
      if ((Land.fr || Walk.arr) && w.pid && LodPool.ok) { w.townAsk(k.s, 0); return null; }
      if (!Settle.soon(w, k.s)) return null;
    }
    const Pl = k.s.plan;
    this._net = null; const a = Pl.ave; if (!a) return null;
    const N = { k, a, kx: k.x, sg: k.sg, hs: k.hs, term: T.rdc && T.rdc.term ? T.rdc : null, zo: TOWN_LANE[-k.sg], zi: TOWN_LANE[k.sg], far: Math.abs(T.lx / 2 - k.x) + 1200, cz: k.s.z, y: k.s.y, busT: [-1e9, -1e9], col: TOWN_BUS[((k.s.seed | 0) >>> 3) % TOWN_BUS.length] };
    const bays = a.stops.map(z => [z, a.bay, 32, 30]), P = N.bus = this.path(N, bays, bays), st = (s, name) => ({ s, name, t: 5, bus: 1 });
    const zs = a.stops.slice().sort((p, q) => q - p), nm = i => zs.length > 1 && i === 0 ? 'gate' : 'centre';
    N.busStops = [st(this.pathAt(P, k.hs, 0, 0), 'home'), ...zs.map((z, i) => st(this.pathAt(P, z, 1, 0), nm(i))), ...zs.map((z, i) => st(this.pathAt(P, z, 1, 1), nm(i))).reverse(), st(this.pathAt(P, k.hs, 0, 1), 'home')];
    return this._net = N;
  },
  // (ease: the line is given to it, points [x, z], and comes back as one a car can follow: legOf; keep: the last so many points stay, the way
  // into a stall)
  pathOf(V, marks, raw, r0, ease, keep = 0) {
    const X = [], Z = [], dv = [];
    for (let i = 0; i + 3 < V.length; i += 2) { dv[i >> 1] = X.length; const n = Math.max(1, Math.round(Math.hypot(V[i + 2] - V[i], V[i + 3] - V[i + 1]))); for (let j = 0; j < n; j++) { X.push(lerp(V[i], V[i + 2], j / n)); Z.push(lerp(V[i + 1], V[i + 3], j / n)); } }
    X.push(V[V.length - 2]); Z.push(V[V.length - 1]);
    const se = raw != null ? Math.min(X.length - 5, dv[raw] + 1) : X.length - 5, s0 = Math.max(5, r0 != null ? dv[r0] : 0);
    for (let it = 0; it < 3; it++) for (const A of [X, Z]) { const B = A.slice(); for (let i = s0; i < se; i++) { let q = 0; for (let j = -5; j <= 5; j++) q += B[i + j]; A[i] = q / 11; } }
    if (ease && !marks) { const n = X.length, a = r0 != null ? s0 : 0, e = n - keep, Q = []; for (let i = a; i < e; i++) Q.push([X[i], Z[i]]);
      const E = e - a > 12 ? ease(Q) : Q; if (E !== Q) { const tx = X.slice(Math.max(e, 0)), tz = Z.slice(Math.max(e, 0)); X.length = Z.length = a; for (const q of E) { X.push(q[0]); Z.push(q[1]); } for (let i = 0; i < tx.length; i++) { X.push(tx[i]); Z.push(tz[i]); } } }
    const px = [X[0]], pz = [Z[0]], ov = (marks || []).map(j => dv[j]), mo = []; let need = 1;
    for (let i = 1; i < X.length; i++) {
      for (let j = 0; j < ov.length; j++) if (ov[j] === i) mo[j] = px.length;
      let ax = X[i - 1], az = Z[i - 1], d = Math.hypot(X[i] - ax, Z[i] - az);
      while (d >= need) { const t = need / d; ax += (X[i] - ax) * t; az += (Z[i] - az) * t; px.push(ax); pz.push(az); d -= need; need = 1; }
      need -= d;
    }
    const n = px.length, vm = new Float32Array(n).fill(60);
    for (let i = 4; i < n - 4; i++) { const k = Math.abs(_wrap(Math.atan2(px[i + 4] - px[i], pz[i + 4] - pz[i]) - Math.atan2(px[i] - px[i - 4], pz[i] - pz[i - 4]))) / 4; vm[i] = clamp(Math.sqrt(20 / Math.max(k, 1e-4)), 8, 60); }
    if (mo.length === 2) for (let i = Math.max(0, mo[0] - 30); i < Math.min(n, mo[1] + 8); i++) vm[i] = Math.min(vm[i], i < mo[0] ? 12 : 9);
    for (let i = n - 2; i >= 0; i--) vm[i] = Math.min(vm[i], Math.sqrt(vm[i + 1] * vm[i + 1] + 24));
    return { x: Float32Array.from(px), z: Float32Array.from(pz), n, vm, mid: 0, lights: [], loop: 0, st: mo.length === 2 ? mo[0] : 0, rv: mo.length === 2 ? mo : null };
  },
  pathAt(P, v, ax, leg) {
    let b = 0, bd = 1e9;
    for (let i = leg ? P.mid : 0, e = leg ? P.n : P.mid; i < e; i++) { if (ax ? P.z[i] > ROAD.side0 : P.z[i] < ROAD.z0) continue; const d = Math.abs((ax ? P.z[i] : P.x[i]) - v); if (d < bd) { bd = d; b = i; } }
    return b;
  },
  tripPath(sp) {
    if (!sp.path) { const N = this._net, b = [sp.lot ? [sp.z, sp.dx, 0, 16, 1] : [sp.z, N.a.w - 4.5, 9, 16]]; sp.path = this.path(N, sp.sd > 0 ? b : [], sp.sd > 0 ? [] : b); sp.s = sp.path.st || this.pathAt(sp.path, sp.z, 1, sp.sd > 0 ? 0 : 1); }
    return sp.path;
  },
  sigState(g) { const t = this.sigT % 32; return g === 0 ? (t < 17 ? 2 : t < 19.5 ? 1 : 0) : t >= 21 && t < 28 ? 2 : t >= 28 && t < 30.5 ? 1 : 0; },
  lights() {
    const N = this._net; if (!N) return null; if (N.lamps) return N.lamps;
    const it = this.it('traffic_light'); if (!it) return null;
    const cols = [['#ff3b30', '#4a1512'], ['#ffc400', '#4a3c10'], ['#35d04a', '#12401c']];
    const mk = (x, z, yaw, g) => ({ g, st: [0, 1, 2].map(q => { const sl = defSlots(it); for (let i = 0; i < 3; i++) sl[i][0] = cols[i][i === q ? 0 : 1]; return this.make(it, sl, x, LG, z, yaw); }) });
    const o = N.k.w + 2.5; return N.lamps = [mk(N.kx - o, -3.5, -Math.PI / 2, 0), mk(N.kx + o, ROAD.side0 + 2.5, Math.PI / 2, 0), mk(N.kx - o, ROAD.fw, Math.PI, 1)];
  },
  // the ground of (x, z): on a path of a road, the way of that road; off a path, the ground next under the height `y` the asker
  // knows (where it stood a moment ago, where its car stands); only an asker that names no height is taken to be on the home
  // street. The home street is not the world: a town a road leads to has a ground of its own, and a world may have no home street.
  // (i: the point of the path it is at. What the land says of the level of a way is kept with the path, at every fourth point: every car on it asks twice a
  // frame, and the land was worked out for each. It only says where to begin to look, the blocks are read anew every time)
  hAt(x, z, P, y, i) {
    if (P && P.rd) {
      const by = { r: P.rd.town ? P.via : P.rd }; if (i == null || y == null) return Ground.road(x, z, y, 0, by);
      const H = P.hw || (P.hw = new Float32Array(P.n).fill(NaN)), e = P.n - 1, a = Math.min(e, i >> 2 << 2), b = Math.min(e, a + 4);
      const lv = k => { let h = H[k]; if (!(Math.abs(h - y) < 8)) { h = Ground.level(P.x[k], P.z[k], y, by); if (!Ground.untold) H[k] = h; } return h; };
      let h = lv(a); if (i > a) { const q = lv(b); h = Math.abs(q - h) < 8 ? h + (q - h) * (i - a) / (b - a || 1) : i - a < b - i ? h : q; }
      return Ground.stand(x, z, y, 0, h);
    }
    const N = this._net; let a = y;
    if (a == null) a = z > ROAD.side0 - .5 || !N ? LG : z > N.k.z1 ? Math.floor(this.w.T.linkH(z)) : N.y;
    if (y == null) { const g = this.loaded(x, z) ? Ground.at(x, z, a) : null; return g != null ? g : a; }
    return Ground.from(x, z, a);   // (a rise of more than a step since the height was known, or no blocks there yet: from the land)
  },
  entries(P, p, r) { const out = []; let was = true; for (let i = 0; i < P.n; i += 6) { const inn = Math.hypot(P.x[i] - p.x, P.z[i] - p.z) < r; if (inn && !was) out.push(i); was = inn; } return out; },
  // where a route puts its next vehicle on: where it comes into the circle, and a route that lies in the circle as a whole at the start of each
  // of its legs, no nearer than RD_NEAR (with a far sight a line between two near towns never crossed the edge, and no bus ever came on it)
  starts(P, p, r) {
    const L = this.entries(P, p, r); if (L.length) return L; const q = Sim.r(RD_NEAR);
    return [0, P.mid || 0].filter((s, k) => (s > 0 || !k) && s < P.n && Math.hypot(P.x[s | 0] - p.x, P.z[s | 0] - p.z) > q);
  },
  addRoute(kind, P, s, stops, opt) {
    const x = P.x[s | 0], z = P.z[s | 0];
    if (!opt.seed) for (const k of this.cars) for (const u of k.units) if (Math.hypot(u.x - x, u.z - z) < 45) return null;
    const c = this.build(kind, x, z, 0, opt); if (!c) return null;
    c.edge = false; c.mode = 'route'; c.dir = 1; c.route = { path: P, s, stops, i: 0, wait: 0, at: 0 }; c.v = Math.min(this.lim(c, P.vl || TOWN_VL), P.vm[s | 0]) * .9;
    return Spawn.way(c, opt.seed ? 'fit' : 'skip', { y: P.rd ? null : this.hAt(x, z, P), r: P.rd && P.rd.town ? P.via : P.rd, put: () => this.placeRoute(c, 0) });
  },
  trip(sp, e, r) {
    const R = this.R, P = this.tripPath(sp), back = e != null && e > sp.s;
    const stops = back ? (P.rv && e < P.rv[1] ? [{ s: P.rv[1], t: .7, pause: 1 }] : []) : [{ s: sp.s, t: (sp.lot ? 40 : 25) + R() * (sp.lot ? 110 : 70), park: sp }].concat(P.rv ? [{ s: P.rv[1], t: .7, pause: 1 }] : []);
    const c = this.addRoute(r ? r.kind : carPick(R), P, e == null ? sp.s : e, stops, { solo: true, seed: r ? r.seed : null }); if (!c) return null;
    c.route.trip = sp; if (!back) sp.car = c;
    if (e == null) { c.v = 0; c.route.at = 1; c.route.wait = R() * 20; c.empty = true; }
    return c;
  },
  reroute(r) {
    if (r.rt >= 3000) {
      const q = r.rt - 3000, L = this.shopLot((q >> 3) - 400), sp = L && L[q & 7]; if (!sp || sp.car && this.cars.indexOf(sp.car) >= 0) return null;
      const c = this.spawnCar(Walk.p, { seed: r.seed, kind: r.kind, x: sp.x - 60, z: TOWN_LANE[1], y: LG, yaw: Math.PI / 2, v: 0, mode: 0 }); if (!c || c.units.length > 1) return c || null;
      return this.shopTrip(c, sp, r.rs - 1);
    }
    const N = this.net(); if (!N) return null; const sp = r.rt ? N.a.spots[r.rt - 1] : null; if (r.rt && !sp) return null;
    const P = sp ? this.tripPath(sp) : N.bus, s = clamp(r.rs - 1, 0, P.n - 40); if (sp && sp.car && s < sp.s + 2) return null;
    const c = sp ? this.trip(sp, Math.abs(s - sp.s) < 2 ? null : s, r) : this.addRoute('car_bus', P, s, N.busStops, { col: N.col, seed: r.seed }); if (!c) return null;
    if (TOWN_MODES[r.mode] !== 'route') { for (const u of c.units) { u.x = r.x; u.z = r.z; u.y = r.y; u.yaw = r.yaw; } c.v = 0; c.empty = false; c.mode = 'back'; this.place(c, 1); }
    return c;
  },
  busDue() { return this.met >= this.busAt && !this.cars.some(k => Veh.bus(k) && !k.met); },
  meet(p) {
    for (const c of this.cars) if (!c.met && c.v > 1 && Math.abs(c.x - p.x) < BUS_SEE && Math.abs(c.z - p.z) < BUS_SEE && Math.hypot(c.x - p.x, c.z - p.z) < BUS_SEE) {
      c.met = 1; const k = c.kind;
      if (Veh.bus(c)) this.busAt = this.met + BUS_EVERY; else if (CARS_N[k]) this.met++;
    }
  },
  lim(c, vl) { return Math.min(c.vmax, vl * (.92 + (c.dv || .5) * .16)); },
  wallAhead(c, dt, pt) {
    if ((c.wdT = (c.wdT || 0) - dt) > 0) return c.wd - (c.dist - c.wdS);
    c.wdT = .25; c.wdS = c.dist; c.wd = 1e9;
    const p = Walk.p, w = this.w; if (!w.inf || Math.abs(c.x - p.x) > 260 || Math.abs(c.z - p.z) > 260) return 1e9;
    let y = null; const hw = c.wid / 2 - .5;
    for (let k = 0; k < 64; k++) {
      const [x, z, sx, sz, yw] = pt(k), X0 = Math.floor(x), Z0 = Math.floor(z);
      if (yw != null) y = Math.round(yw);
      else if (w.cols.has(ckey(X0 >> 4, Z0 >> 4))) { const y1 = y == null ? Pilot.foot(c, x, z, 1) : y, t = Ground.cell(w, X0, Z0, y1 + DRIVE_STEP, y1 - 7); y = t >= 0 ? t : y1; }
      if (y == null) continue;
      for (const b of [-hw, 0, hw]) { const X = Math.floor(x + sx * b), Z = Math.floor(z + sz * b); if (!w.cols.has(ckey(X >> 4, Z >> 4))) continue; if (!Ground.clear(w, X, Z, y + DRIVE_STEP, y + 7)) return (c.wd = k); }
    }
    return 1e9;
  },
  ram(c, dt, wd, nx, nz) {
    const K = Vcls.get(c);
    if (c.ram === 1) {
      c.v = Math.max(c.v - K.brk * dt, -10);
      if (c.ramD - c.dist > c.ramB) { c.ram = 2; c.v = 0; c.ramW = c.dist + (wd < 1e8 ? wd : c.ramB); }
      return true;
    }
    if (wd > 60 && c.dist > c.ramW + 2) { c.ram = 0; c.wallT = 0; return null; }
    c.v = Math.min(K.top, c.v + K.acc * dt);
    if (!Crash.scan(c, nx, nz, c.yaw)) return true;
    const h = Crash.hit(c, nx, nz, c.yaw); c.ramN++;
    if (h === 1) return true;
    c.v = 0; if (c.ramN > 12) { c.ram = 0; c.wallT = -60; } else this.ramFrom(c); return false;
  },
  ramFrom(c) { const K = Vcls.get(c); c.ram = 1; c.ramD = c.dist; c.ramB = clamp(this.behind(c) - 2, 2, 26 + K.top * .3); },
  behind(c) {
    let r = 1e9; const R = c.route;
    for (const k of this.cars) {
      if (k === c) continue;
      const d = R ? k.route && k.route.path === R.path ? R.s - k.route.s : -1 : k.mode === 'lane' && k.dir === c.dir && !k.edge === !c.edge ? (c.x - k.x) * c.dir : -1;
      if (d > 0) r = Math.min(r, d - (c.len + k.len) / 2 - c.tail - k.head);
    }
    return r;
  },
  spawnRoute(p) {
    const N = this._net, R = this.R, night = Walk.night, a = N.a;
    for (const sp of a.spots) {
      if (sp.car && this.cars.indexOf(sp.car) < 0) sp.car = null;
      const near = Math.hypot(sp.x - p.x, sp.z - p.z) < Sim.visR(10, 40);
      if (near && !sp.seen && !sp.car && R.chance(night ? .25 : .5)) this.trip(sp, null);
      sp.seen = near;
    }
    for (const e of this.starts(N.bus, p, Sim.visR(10, 42))) {
      const leg = e < N.bus.mid ? 0 : 1; if (this.sigT - N.busT[leg] < (night ? 110 : 55) || !this.busDue()) continue;
      if (this.cars.some(k => k.route && k.route.path === N.bus && Math.abs(k.route.s - e) < 500)) continue;
      if (this.addRoute('car_bus', N.bus, e, N.busStops, { col: N.col })) N.busT[leg] = this.sigT;
    }
    if (a.spots.length && R.chance(.6) && this.cars.filter(k => k.route && k.route.trip && !k.route.at).length < (night ? 2 : 5)) {
      const free = a.spots.filter(q => !q.car);
      if (free.length) { const sp = R.pick(free), es = this.starts(this.tripPath(sp), p, Sim.visR(10, 42)); if (es.length) this.trip(sp, R.pick(es)); }
    }
  },
  rdN: 0, rdI: 0, feK: 0, feE: null,
  rdPath(r, dir, lane) {
    const tp = r.tp || (r.tp = []), k = dir * 4 + lane; if (tp[k]) return tp[k];
    const C = RD_CLS[r.cls], off = C.md ? C.md + 1.4 + (C.w - 4 - C.md) / C.ln * (lane + .5) : C.ln ? C.w * .5 : 0, V = [], n = r.n;
    for (let j = 0; j < n; j += 2) {
      const i = dir ? n - 1 - j : j, a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), sg = dir ? -1 : 1, dx = (r.px[b] - r.px[a]) * sg, dz = (r.pz[b] - r.pz[a]) * sg, l = Math.hypot(dx, dz) || 1;
      V.push([r.px[i] - dz / l * off, r.pz[i] + dx / l * off]);
    }
    // round the island of a roundabout on the right-hand side, by an arc (Navi.isle: one way round it for whoever drives). Pushing each point of
    // the lane out to the ring was not enough: the points next to the middle land on its far sides, and the chord between them ran over the island
    const T = this.w.T, W = Navi.isle(Xing.isls(T, T._rn || Roads.init(T), r), V, null, RD_BEND);
    const P = tp[k] = this.pathOf(W.flatMap(p => [p[0], p[1]])); P.rd = r; P.vl = RD_CLS[r.cls].vl; P.one = !C.ln; if (r.cls > 2) for (let i = 0; i < P.n; i++) P.vm[i] *= 1.5; return P;
  },
  // THE LANES OF THE ROADS THAT HAVE COME WITHIN REACH ARE LAID A FEW MS A FRAME: a game resumed by a city meets all its roads at once, and
  // their lanes (rdPath), what they carry (rdQ) and the times along them (rdTab) were 107 to 163 ms of one frame. 1: every lane is there, and
  // rdTraffic, which lays what is missing itself, has only the cars to place, so what it gives is the same. ms: what this frame gives (one lane at least)
  rdReady(p, ms) {
    const T = this.w.T; if (!Roads.ok(T)) return 1; const rr = Sim.visR(12, 43), t0 = now(), t = Wx.clock(); let n = 0;
    for (const r of Roads.listAvail(this.w, p.x - rr, p.z - rr, p.x + rr, p.z + rr, 1)) if (!r.ring) for (let k = 0, ln = Math.max(1, RD_CLS[r.cls].ln); k < 2 * ln; k++) {
      const dir = k / ln | 0, lane = k % ln, P0 = r.tp && r.tp[dir * 4 + lane]; if (P0 && P0.laid) continue;
      if (n++ && now() - t0 > ms) return 0;
      const P = this.rdPath(r, dir, lane), Q = this.rdQ(P, r, dir, lane); P.laid = 1;
      for (let j = Math.floor((t - Q.tmax) / Q.D), j1 = Math.floor(t / Q.D); j <= j1; j++) if (this.rdOn(Q, j, t)) this.rdTab(P, this.rdCar(Q, j));
    }
    return 1;
  },
  rdTraffic(p) {
    const T = this.w.T; if (!Roads.ok(T)) return;
    const rr = Sim.visR(12, 43), E = Sim.E, I = ++this.rdI, me = Walk.p, t = Wx.clock();
    const rds = Roads.listAvail(this.w, p.x - rr, p.z - rr, p.x + rr, p.z + rr, 1);
    if (!rds.length && this.w.pid && typeof LodPool !== 'undefined' && LodPool.ok) { this.rdN = .3; return; }
    for (const r of rds) {
      if (r.ring) continue;
      const C = RD_CLS[r.cls];
      for (let dir = 0; dir < 2; dir++) for (let lane = 0; lane < Math.max(1, C.ln); lane++) {
        const P = this.rdPath(r, dir, lane), Q = this.rdQ(P, r, dir, lane), fresh = P.on !== I - 1 || !!E && P.fe !== this.feK; P.on = I; P.fe = this.feK;
        const R = E ? E.r : Sim.visR(10, 44), see = Sim.visR(10, 32), near = Sim.r(RD_NEAR), inn = Math.hypot(P.x[0] - me.x, P.z[0] - me.z) < see, made = P.made || (P.made = new Set());
        for (const j of made) if (t - j * Q.D > Q.tmax) made.delete(j);
        if (P.due) for (const [j, t0] of P.due) if (t - t0 > RDFAR.due * 2 || t < t0) P.due.delete(j);
        for (let j = Math.floor((t - Q.tmax) / Q.D), j1 = Math.floor(t / Q.D); j <= j1; j++) {
          if (made.has(j) || !this.rdOn(Q, j, t)) continue;
          const J = this.rdCar(Q, j), s = this.rdAt(P, J, t - j * Q.D), i = s | 0; if (i < 0 || s > P.n - 80 || Math.hypot(P.x[i] - p.x, P.z[i] - p.z) > R) continue;
          // (a lane that starts inside the circle, at the edge of the town the player looks at, sends its cars off like any other: the first are
          // those that have come to the town and drive on (Town.leave), the rest are made no nearer than RD_NEAR and dissolve in, Vis.see)
          const d = Math.hypot(P.x[i] - me.x, P.z[i] - me.z), late = !fresh && d < see; if (late && !inn) continue;
          if (late && P.got > 0) { P.got--; made.add(j); continue; }
          if (late && d < near) continue;
          // (its far look waited RDFAR.due seconds for it and is gone: the living car does not come either, out of nowhere, with nobody there before)
          const t0 = P.fw && P.due ? P.due.get(j) : null; if (t0 != null && t - t0 >= RDFAR.due) { made.add(j); P.due.delete(j); continue; }
          if (late && this.rdFull(P)) { made.add(j); continue; }
          if (!this.rdClear(P, s) || !late && this.rdFull(P)) { if (!late) this.rdWait(P, j, t); continue; }   // (it waits for room behind a living car: its far look stays meanwhile, as below)
          if (Shut.at(P.x[i], P.z[i]) || this.keptAt(P.x[i], P.z[i], Math.atan2(P.x[i + 1] - P.x[i], P.z[i + 1] - P.z[i]))) continue;
          // (a car that is not made at once, its model is asked of a worker: P.due tells its far look to stay meanwhile, RdFar.frame)
          if (this.rdMake(P, Q, j, s, late)) { made.add(j); if (P.due) P.due.delete(j); } else if (!late) this.rdWait(P, j, t);
        }
      }
    }
  },
  // is there room for a new car at s of a lane: nobody within 40 cells of the lane, nobody who comes on to it from the town, no body there
  rdClear(P, s) {
    const i = clamp(s | 0, 0, P.n - 2), l = Math.hypot(P.x[i + 1] - P.x[i], P.z[i + 1] - P.z[i]) || 1, u = (P.x[i + 1] - P.x[i]) / l, v = (P.z[i + 1] - P.z[i]) / l;
    return !this.cars.some(k => {
      const R = k.route; if (R && (R.path === P && Math.abs(R.s - s) < 40 || R.out === P && R.path.n - R.s < 60 && s < 90)) return true;
      const dx = k.x - P.x[i], dz = k.z - P.z[i], a = dx * u + dz * v; return Math.abs(a) < 40 && Math.abs(dx * v - dz * u) < 11 && Math.abs(k.y - this.hAt(P.x[i], P.z[i], P)) < 8;
    });
  },
  // a lane sends no more cars than its end takes in: while RD_FULL of its cars stand at an end with no way on (each turns round there, one
  // after another), it sends none. The row is held to a length whatever the lane is meant to carry (metering at the way in, as a ramp
  // meter does: Papageorgiou's ALINEA, 1991); without it the row grew for as long as somebody watched. The cars of the street and of the towns
  // it leads out of are held to it too (rdOut, leave). A row stands before a town that is full, too, or before a crossing where nobody gets on:
  // there the end is not a dead one, and nothing held the lane (650 cars stood round two towns after an hour). So RD_ROW that stand in the
  // lane are enough, whatever for, and so are RD_GATE.n that stand in the streets round its end (a town is let as many in as it can carry:
  // Daganzo, "Urban gridlock", 2007; who is parked stands in nobody's way and does not count)
  rdFull(P) {
    const G = RD_GATE, ex = P.x[P.n - 1], ez = P.z[P.n - 1]; let n = 0, d = 0, one = 0, near = 0;
    for (const k of this.cars) {
      const R = k.route; if (!R) continue; if (P.one && R.path.rd === P.rd) one++;
      if (Math.abs(k.v) < 1 && !(R.at && !R.dead) && Math.abs(k.x - ex) < G.r && Math.abs(k.z - ez) < G.r) near++;
      if (R.path !== P) continue; if (R.dead) { d++; n++; } else if (Math.abs(k.v) < 2) n++;
    }
    return d > 0 && n >= RD_FULL || n >= RD_ROW || near >= G.n || one >= RD_FULL;   // (on a track of one lane two cars are a crowd: each that comes the other way has to back up to a place to pass)
  },
  // may one who is on the road already drive on into lane P: 0: yes; 1: it is full, but its beginning is free and the row in it is no more
  // than RD_STORE.n cars (he waits there, on the road, and not in the streets he came through); 2: no
  rdTakes(P) {
    if (!this.rdFull(P)) return 0; if (P.one) return 2; let n = 0;
    for (const k of this.cars) { const R = k.route; if (R && R.path === P && Math.abs(k.v) < 2) { if (R.s < RD_STORE.s) return 2; n++; } } return n < RD_STORE.n ? 1 : 2;
  },
  rdWait(P, j, t) { const D = P.due || (P.due = new Map()); if (!D.has(j)) D.set(j, t); },
  // which of the roads that go on from a place a driver takes: each as often as it is driven (rdPeak), the least of -ln(u) / w first
  // (weighted sampling without replacement: Efraimidis and Spirakis, 2006), u of the driver's seed, the same on every device. Traffic divides
  // at a node by what its arms carry (turns estimated from the volumes of the arms: NCHRP Report 255, 1982). While all roads were alike, one
  // in two of a highway turned into a track of one lane, a hundred times what it carries, and the row before it stood through the village.
  // X: [{ k: the number of the road, r: the road }]; returns the order they are tried in
  rdBy(seed, salt, X) { const u = new Map(X.map(e => [e, -Math.log(1 - hash2(seed, e.k, salt)) / this.rdPeak(e.r.cls, 0)])); return X.sort((a, b) => u.get(a) - u.get(b) || a.k - b.k); },
  rdKinds(r, lane) { return r.cls === 1 ? ['tractor', 'car_pickup', 'quad', 'moto'] : lane ? ['car', 'car', 'car_mini', 'moto', 'car_tri'] : ['car', 'car', 'car_mini', 'car_van', 'car_pickup', 'car_van', 'car_xl', 'moto']; },
  rdPeak(cls, lane) { return cls === 1 ? 12 : cls === 2 ? 380 : cls === 3 ? (lane ? 600 : 900) : cls === 4 ? (lane ? 750 : 1000) : 500; },
  rdOn(Q, j, t) { return !Q.stub && hash2(Q.sd, j, 311) <= this.rdShare(this.rdHour(t - j * Q.D)) * (this.kept() ? KEPT.share : 1); },
  rdHour(tau) { return Life.hourOf((((Walk.dayT || 0) - tau) % CYC_S + CYC_S) % CYC_S); },
  rdShare(h) { const H = RD_HOURS, a = ((h % 24) + 24) % 24, i = a | 0, f = a - i; return H[i] + (H[(i + 1) % 24] - H[i]) * f; },
  // what lane P of road r carries at the busiest hour: what a road of its class does, and no more than the place where it ends lets through. The road goes on there as
  // one street with crossings and houses along it, and a flow is the flow of its narrowest place (Daganzo, "The cell transmission model", 1994)
  rdFlow(P, r, lane) {
    const q = this.rdPeak(r.cls, lane), ln = RD_CLS[r.cls].ln; if (ln < 2) return q; const e = P.n - 1, s = Settle.at(this.w.T, P.x[e], P.z[e]); if (!s || s.kind) return q; P.vil = 1;
    let all = 0; for (let i = 0; i < ln; i++) all += this.rdPeak(r.cls, i); return q * Math.min(1, RD_VILLAGE / all);
  },
  rdQ(P, r, dir, lane) {
    if (P.q) return P.q; const v = Math.min(P.vl || TOWN_VL, 60), G = Math.max(60, v * 3600 / this.rdFlow(P, r, lane));
    return P.q = { v, G, D: G / v, sd: Math.floor(r.px[0] * 7 + r.pz[0] * 13) * 8 + dir * 4 + lane, ks: this.rdKinds(r, lane), vil: P.vil, tmax: P.n / 4, stub: P.n < RD_STUB };
  },
  rdSeed(Q, j) { return (hash2(Q.sd, j, 313) * 4294967296) >>> 0 || 1; },
  // (no vehicle of the widest circle, RD_WIDE, takes a road that goes on as the street of a village, as the sign before such a street says: a
  // limousine needs 108 cells to turn and stood across the only crossing there for half a minute; an ordinary car comes in its place)
  rdCar(Q, j) {
    const seed = this.rdSeed(Q, j), dv = hash2(Q.sd, j, 314), cls = k => { const vn = CARS_N[k]; return VCLS[Vcls.name({ id: k, it: vn ? { vn: (Math.imul(seed, 2654435761) >>> 9) % vn } : null })] || VCLS.sedan; };
    let kind = this.force || Q.ks[Math.floor(hash2(Q.sd, j, 312) * Q.ks.length)], A = cls(kind); if (Q.vil && !this.force && A.sa <= RD_WIDE) A = cls(kind = 'car');
    return { kind, seed, dv, top: A.top * (A.p || .85) * (.88 + dv * .24) };
  },
  rdAt(P, J, tau) {
    if (tau < 0) return -1;
    const T = this.rdTab(P, J); let lo = 0, hi = T.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= tau) lo = m; else hi = m; }
    return hi >= T.length - 1 ? P.n + 1 : lo * 8 + 8 * (tau - T[lo]) / ((T[hi] - T[lo]) || 1);
  },
  rdTab(P, J) {
    const dq = Math.round(J.dv * 4), k = .92 + dq / 4 * .16, key = Math.round(J.top / 3) * 16 + dq, M = P.tt || (P.tt = new Map()); let T = M.get(key);
    if (!T) {
      const n = P.n, vl = P.vl || TOWN_VL, top = Math.round(J.top / 3) * 3, w = Math.round(60 + Math.min(vl * 1.2, 60) * 2.5);
      if (!P.op) { P.op = new Uint8Array(n); let bad = 1e9; for (let i = n - 1; i >= 0; i--) { if (P.vm[i] < 55) bad = i; P.op[i] = P.rd && bad - i > w ? 1 : 0; } }
      T = new Float32Array((n >> 3) + 2); let a = 0; for (let i = 0; i < n; i++) { if (!(i & 7)) T[i >> 3] = a; a += 1 / Math.max(.5, Math.min(top, k * vl * (P.op[i] ? 1.2 : 1), P.vm[i])); }
      T[(n >> 3) + 1] = 1e9; if (!(n & 7)) T[n >> 3] = a; M.set(key, T);
    }
    return T;
  },
  rdGo(P, T, tau, o) {
    let lo = o.lo | 0; if (T[lo] > tau) lo = 0; const m = T.length - 2; while (lo < m && T[lo + 1] <= tau) lo++; o.lo = lo;
    return lo >= m ? P.n + 1 : lo * 8 + 8 * (tau - T[lo]) / ((T[lo + 1] - T[lo]) || 1);
  },
  rdMake(P, Q, j, s, late) {
    const J = this.rdCar(Q, j), c = this.addRoute(J.kind, P, clamp(s, 0, P.n - 2), [], { solo: true, seed: J.seed, soft: 1 }); if (!c) return null;   // (the scan comes again: nothing of the car is drawn in a frame)
    c.dv = J.dv; c.vmax = Math.min(J.top, Vcls.get(c).top); c.v = Math.min(c.v, c.vmax); c.rdn = 1; c.rk = P; c.rj = j;
    for (const u of c.units) { u.far = 1e6; u.whole = late ? 0 : 1; }
    return c;
  },
  rdGone(c) {
    const P = c.rk, R = c.route; if (c.rj == null || !P || !P.made || c.mode !== 'route' || !R || R.path !== P || R.visit) return;
    const Q = P.q, e = Sim.eye(Walk.p), s = Q ? this.rdAt(P, this.rdCar(Q, c.rj), Wx.clock() - c.rj * Q.D) : -1, i = clamp(s | 0, 0, P.n - 1);
    if (s >= 0 && Math.hypot(P.x[i] - e.x, P.z[i] - e.z) > (Sim.E ? Sim.E.r : Sim.visR(10, 44))) P.made.delete(c.rj);
  },
  paintOf(kind, seed) {
    const vn = CARS_N[kind]; if (vn) return Cars.paint(kind, (Math.imul(seed, 2654435761) >>> 9) % vn, Math.imul(seed ^ 0x9e3779b9, 2246822519) >>> 0);
    const R = RNG(seed); R.pick(TOWN_COL.skin); return R.pick(TOWN_COL.car);
  },
  rdFind(seed, x, z, sec) {
    const T = this.w.T; if (!Roads.ok(T)) return null; const t = Wx.clock();
    for (const r of Roads.listAvail(this.w, x - 900, z - 900, x + 900, z + 900, 1)) {
      if (r.ring) continue;
      for (let dir = 0; dir < 2; dir++) for (let lane = 0; lane < Math.max(1, RD_CLS[r.cls].ln); lane++) {
        const P = this.rdPath(r, dir, lane), Q = this.rdQ(P, r, dir, lane);
        for (let j = Math.floor((t - Q.tmax - (sec || 600)) / Q.D), j1 = Math.floor(t / Q.D); j <= j1; j++) if (this.rdSeed(Q, j) === seed) return { P, Q, j };
      }
    }
    return null;
  },
  rdRevive(seed, a) {
    const rt = a[9], off = rt <= -2, vis = off && rt > -1e6, f = this.rdFind(seed, a[2], a[4], off ? 3600 : 600); if (!f) return null; const { P, Q, j } = f;
    (P.made || (P.made = new Set())).add(j);
    const c = this.rdMake(P, Q, j, off ? P.n - 40 : a[8] - 1); if (!c) return null;
    if (vis) { const n = this.roadIn(c, -2 - rt, { x: a[2], z: a[4], yaw: a[5], own: 1 }) || this.roadIn(c, -2 - rt); if (n) { c.route = n; n.visit.vc = c; } else c.route = null; }
    else if (rt <= -2e6) c.route = this.roam(c, -2e6 - rt, { x: a[2], z: a[4], yaw: a[5], own: 1 }, 1) || null;
    else if (off) { const B = this.rdBack(P); c.route = B ? { path: B, s: clamp(a[8] - 1, 0, B.n - 2), stops: [], i: 0, wait: 0, at: 0, back: 1 } : null; }
    return c;
  },
  rowS(c, a, all) { const R = c.route, P = R.path, h = P.n / 2; return c.rj != null && P.rd && P.rd.town ? clamp(Pilot.proj(Pilot.arr(P), a[2], a[4], all ? h : R.s, all ? h : 80, all ? h : 240), 0, P.n - 2) : a[8] - 1; },
  rdHold(seed, x, z, rt) { const f = this.rdFind(seed, x, z, rt <= -2 ? 3600 : 600); if (f) (f.P.made || (f.P.made = new Set())).add(f.j); },
  rdSame(c, rt) {
    const R = c.route; if (!R || c.mode !== 'route') return true;
    if (rt <= -2e6) { if (R.rm !== -2e6 - rt) { const n = this.roam(c, -2e6 - rt, null, 1); if (n) { if (R.visit && R.visit.vc === c) R.visit.vc = null; c.route = n; } } return c.route.rm != null; }
    if (rt === -1e6) { if (!R.back) { const B = !R.visit && R.rm == null && this.rdBack(R.path); if (B) { c.route = { path: B, s: clamp(Pilot.proj(Pilot.arr(B), c.x, c.z, B.n - 1 - R.s, 80, 80), 0, B.n - 2), stops: [], i: 0, wait: 0, at: 0, back: 1 }; c.ps = c.route.s; } } return !!c.route.back; }
    if (rt === -1 && (R.rm != null || R.back)) return false;
    if (rt <= -2 && !(R.visit && R.vi === -2 - rt)) { const n = R.next && R.next.vi === -2 - rt ? R.next : this.roadIn(c, -2 - rt); if (n) { if (R.visit && R.visit.vc === c) R.visit.vc = null; c.route = n; n.visit.vc = c; } }
    return (rt <= -2) === !!(c.route && c.route.visit);
  },
  rdOut(c) {
    const T = this.w.T, sd = c.x > T.rdx1 ? 1 : -1; if (c.edge || c.dir !== sd || !(sd > 0 ? T.se1 : T.se0) || !Roads.ok(T)) return false;
    const r = Roads.listAvail(this.w, c.x - 40, c.z - 40, c.x + 40, c.z + 40, 1).find(q => q.home === sd); if (!r) return false;
    const P = this.rdPath(r, 0, 0);
    if (this.rdFull(P)) { c.dir = -c.dir; c.mode = 'back'; c.stuck = 0; c.rev = 0; c.lost = 0; return true; }   // (the road is full: it turns round here, as at the cut end of a street)
    c.mode = 'route'; c.rdn = 1; c.route = { path: P, s: clamp(Math.abs(c.x - (sd > 0 ? T.rdx1 : T.rdx0)), 0, 40), stops: [], i: 0, wait: 0, at: 0 }; return true;
  },
  // is the end of this car's road the end of the home street
  rdHs(c) { const r = c.route && c.route.path.rd; return !!(r && r.home && r.tp && c.route.path === r.tp[4]); },
  // from the road into the home street: the car goes on where it is, along the lane it is in (it may be looked at: nothing jumps)
  rdIn(c) {
    if (!this.rdHs(c)) return false; const dir = -c.route.path.rd.home;
    c.mode = 'lane'; c.route = null; c.rdn = 0; c.goal = null; c.dir = dir; c.stuck = 0; c.rev = 0;
    if (Math.abs(c.z - TOWN_LANE[dir]) > 4) { c.z = TOWN_LANE[dir]; c.yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2; c.y = LG; }
    this.place(c, 1); return true;
  },
  seen(c, p) { return !!(Walk.ride && Walk.ride.car === c) || Math.hypot(c.x - p.x, c.z - p.z) < Sim.visR(10, 32); },
  roadIn(c, want, at) {
    if (c.units.length > 1) return this.roadNo = 'tow', false;
    const F = this.rdFrom(c, at); if (!F) return false; const { P, g, ex, ez } = F;
    const L = P.lots || P.parking.concat(Urban.kerbs(P)), cand = []; let vi = -1;
    for (const lot of L) for (const q of lot.stalls) {
      if (want != null) { if (++vi === want && q.g) cand.push([0, q, vi]); continue; }
      vi++; if (!q.g || P.lots && !q.vis || this.held(q)) continue;
      const qx = q.x + .5, qz = q.z + .5, d = Math.hypot(qx - ex, qz - ez);
      if (this.cars.some(k => k.units.some(u => Math.abs(u.x - qx) < 4 && Math.abs(u.z - qz) < 4))) continue;
      cand.push([d, q, vi]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    for (let k = 0, kn = Math.min(8, cand.length), f0 = null, f1 = null; k < kn; k++) {
      const [, q, qi] = cand[(k + (c.seed >>> 3)) % kn];
      const pts = g.go ? this.rmTo(f0 || (f0 = this.rmField(P, F.net, g)), q.g) || this.rmTo(f1 || (f1 = this.rmField(P, F.net, g, 1)), q.g) : Urban.way(P, g, q.g) || Urban.way(P, g, q.g, 1);
      const r = pts && Urban.lane(pts, null, q, P); if (!r) continue;
      const V = this.rdJoin(F, r.p);
      const qx = q.x + .5, qz = q.z + .5, m = V.length, fx = V[m - 2] - V[m - 4], fz = V[m - 1] - V[m - 3], fl = Math.hypot(fx, fz) || 1;
      V.push(qx + fx / fl * (c.len * .5 + 2), qz + fz / fl * (c.len * .5 + 2));
      const W = this.legOf(V, F, c, 40);
      let sq = W.n - 2, bq = 1e9; for (let i = W.n - 1; i > W.n - 80 && i > 0; i--) { const d = Math.hypot(W.x[i] - qx, W.z[i] - qz); if (d < bq) { bq = d; sq = i; } }
      if (want == null && Urban.blocked(P, W.x, W.z, sq, c.wid / 2 - .5)) { this.roadNo = 'blocked'; continue; }
      const a = q.pl || { x: qx, z: qz }; let sh = null, bd = 160;
      for (const v of P.shops) if (!v.v.y0) { const d = Math.hypot(v.x - a.x, v.z - a.z); if (d < bd) { bd = d; sh = v; } }
      const gp = [[qx, qz], [a.x, a.z]]; if (sh) gp.push([sh.x, sh.z]); const GL = [0]; let gl = 0;
      for (let i = 1; i < gp.length; i++) GL.push(gl += Math.hypot(gp[i][0] - gp[i - 1][0], gp[i][1] - gp[i - 1][1]));
      c.goal = { pts: gp, L: GL, len: gl, sh, bag: 0 }; q.vc = c;
      return { path: W, s: this.rdS0(W, F), lead: F.lead, stops: [{ s: sq, t: 1e9, park: { car: c }, visit: 1 }], i: 0, wait: 0, at: 0, visit: q, vi: qi };
    }
    return this.roadNo = cand.length ? 'no way to ' + cand.length + ' stalls' : 'no free stall', false;
  },
  rdJoin(F, p) {
    const V = F.V.slice(), x0 = V[2], z0 = V[3], m = V.length, l = Math.hypot(V[m - 2] - x0, V[m - 1] - z0) || 1; let lead = !!(F.tl || F.lead);
    for (let i = 0; i < p.length; i += 2) {
      if (lead) { const dx = p[i] - x0, dz = p[i + 1] - z0; if (Math.hypot(dx, dz) < F.hn + 4 && (dx * (V[m - 2] - x0) + dz * (V[m - 1] - z0)) / l < F.hn) continue; lead = false; }
      if (Math.hypot(p[i] - V[V.length - 2], p[i + 1] - V[V.length - 1]) > .5) V.push(p[i], p[i + 1]);
    }
    return V;
  },
  // the way of a leg through a town, from the points of its lane. No bend of it is tighter than a car turns where the street has room for
  // that: the lane has a corner of seven cells at every crossing, every car went round it at a walk, and the road behind it waited for the
  // crossing. The last two steps of every way of the navigator (Navi.carWay), the other way about: a corner of a street is taken in a swing
  // over the asphalt of the crossing (Kin.sweep), and what bend is left is spread as far as there is room beside it for the body (Kin.ease). A
  // corner square is more than ease can spread: first, it tried 400 rounds at each and gave every one of them up to the swing (.9 ms of a leg).
  // The circle is this vehicle's own (R: a pickup turns in 26, a small car in 14; the rest is what Pilot.lock keeps for corrections)
  // fit(W): may it be this way at all; asked before the second lay (a leg that is not is not worth one: four ways are looked at for one that is
  // taken, and a limousine that found none paid eight lays), and null where it may not
  legOf(V, F, c, keep, fit) {
    const P = F.P, h = c.wid / 2 - .5, R = Math.max(KIN_TURN, Kin.rmin(c) * 1.12), T = Walk.w.T, vil = !!P.s && P.s.kind === 0, M = new Map(), D = P.tar || (P.tar = new Map());
    // (the same places over and over while a bend is eased; what the net of roads says of a place, the dear half, is kept with the plan: every car asks at
    // the same corners)
    const on = (x, z) => { x = Math.round(x); z = Math.round(z); const k = (x - P.ox) * 16384 + z - P.oz; let v = M.get(k); if (v === undefined) { v = !!Settle.way(P, vil, x, z); if (!v) { v = D.get(k); if (v === undefined) D.set(k, v = !!Navi.drives(T, x, z)); } M.set(k, v); } return v; };
    // may the way run through (x, z): nothing there the body would touch (null: never), and both its sides on the asphalt or (the swing) where the lane had them
    const ok = (x, z, dx, dz, off) => { if (Urban.across(P, x, z, dx, dz, h + 1)) return null; const l = Math.hypot(dx, dz) || 1, nx = -dz / l * h, nz = dx / l * h, free = (x, z) => on(x, z) || off && off([x, z]) <= h + .5; return free(x + nx, z + nz) && free(x - nx, z - nz); };
    // (what this car still cannot keep to at a pace, two bends too near for a swing each, is taken as one: up to KIN_BOW beside the lane, and only where it would walk for more than two steps)
    const own = Kin.rmin(c) * 1.05, memo = new Map(), lay = bow => this.pathOf(V, null, F.raw, F.r0, Q => { Q = Kin.sweep(Q, R, ok, KIN_WIDE, bow, memo); return Kin.ease(R > KIN_TURN ? Kin.sweep(Q, KIN_TURN, ok, KIN_WIDE, bow) : Q, KIN_TURN, KIN_JOG, ok); }, keep);
    Kin.pairs = 0; let W = lay(0); const n = Kin.pairs && Kin.tight(W, own); if (fit && !fit(W)) return null;
    if (n > 6) { const B = lay(KIN_BOW); if (Kin.tight(B, own) < n && (!fit || fit(B))) W = B; }
    W.rd = { town: 1 }; W.plan = P; W.via = F.via; W.vl = F.vl; return W;
  },
  rdS0(W, F) { if (!F.tl) return 0; let b = 0, bd = 1e9; for (let i = 0, n = Math.min(W.n - 1, Math.ceil(F.tl * 3)); i <= n; i++) { const d = Math.hypot(W.x[i] - F.V[2], W.z[i] - F.V[3]); if (d < bd) { bd = d; b = i; } } return b; },
  rdFrom(c, at) {
    const w = this.w, P0 = c.route.path, in0 = !!at || !P0.rd || !!P0.rd.town, n0 = P0.n, q = at || c, ex = in0 ? q.x : P0.x[n0 - 1], ez = in0 ? q.z : P0.z[n0 - 1];
    const s = Settle.at(w.T, ex, ez), P = s && Settle.soon(w, s); if (!P) return this.roadNo = s ? 'the plan of the town is under way' : 'no town', null;
    const net = Urban.net(P); if (!net || !net.E.length) return this.roadNo = 'no streets', null;
    let g; if (in0) g = this.onNet(net, q.x, q.z, q.yaw); else { const hx = ex - P0.x[n0 - 8], hz = ez - P0.z[n0 - 8], hl = Math.hypot(hx, hz) || 1; g = Urban.gate(P, net, ex, ez, hx / hl, hz / hl); }
    if (!g) return this.roadNo = 'no gate', null;
    const i0 = n0 - 34, kg = at && at.own ? Kin.geo(c) : null, ax = kg ? Math.max(Math.abs(kg.af), Math.abs(kg.ar)) + 2 : 0;
    const tl = kg ? Math.max(1, c.len * .4, ax) : 0, hn = Math.max(1, c.len * .32, ax) + 1, sx = tl ? Math.sin(q.yaw) : 0, cz = tl ? Math.cos(q.yaw) : 0;
    // (a leg after a leg begins as one after a road does, with the last cells of the way before it: a way that began where the other one ended began
    // with a corner there, for the lanes of the two are not one line, up to a radian on the spot, and a van left its way at it for good)
    const leg = !!at && !kg && in0 && n0 > 60;
    return {
      s, P, net, g, ex, ez, via: P0.via || (P0.rd && !P0.rd.town ? P0.rd : null), tl, hn: leg ? 28 : hn,   // (the lane of the next leg is joined ten cells on from the last one)
      V: tl ? [q.x - sx * tl, q.z - cz * tl, q.x, q.z, q.x + sx * hn, q.z + cz * hn] : in0 && !leg ? [q.x, q.z] : [P0.x[i0], P0.z[i0], P0.x[n0 - 18], P0.z[n0 - 18], ex, ez],
      raw: tl || !in0 || leg ? 3 : 1, lead: leg ? 34 : undefined, r0: tl ? 2 : null, vl: Math.min(in0 ? TOWN_VL : P0.vl || TOWN_VL, 40),
    };
  },
  // the town a road ends in is made ready for the driver who comes to it: its plan is asked for and the net of its streets is laid in the frames of the last
  // RD_TOLD cells, a few milliseconds each, so the driver finds both when he looks for his way in (rdFrom; made there and then the net was half a second of one frame)
  rdTold(c) {
    const w = this.w, P0 = c.route.path; if (!P0.rd || P0.rd.town) return 1; const s = Settle.at(w.T, P0.x[P0.n - 1], P0.z[P0.n - 1]); if (!s) return 1;
    const P = Settle.soon(w, s); return P && Pilot.spend(() => Urban.soon(P)) ? 1 : 0;
  },
  onNet(net, x, z, yaw) {
    const N = net.N, E = net.E, fx = Math.sin(yaw), fz = Math.cos(yaw); let b = null, bd = 60;
    for (let i = 0; i < E.length; i++) {
      const e = E[i], A = N[e.a], B = N[e.b]; if (A.g !== net.main) continue;
      const hx = B.x - A.x, hz = B.z - A.z, h2 = hx * hx + hz * hz || 1, t = clamp(((x - A.x) * hx + (z - A.z) * hz) / h2, 0, 1), px = A.x + hx * t, pz = A.z + hz * t, al = (hx * fx + hz * fz) / Math.sqrt(h2);
      const d = Math.hypot(px - x, pz - z) + (Math.abs(al) < .7 ? 30 : 0); if (d < bd) { bd = d; b = { e: i, t, x: px, z: pz, go: al > 0 ? 'b' : 'a' }; }
    }
    return b;
  },
  // the lanes of the roads that leave settlement s, each with the number that names it in a row (rtOf): RM_OUT and the hash of its road
  rdExits(s) {
    const T = this.w.T, R = s.R + 60, out = [];
    for (const r of Roads.listAvail(this.w, s.x - R, s.z - R, s.x + R, s.z + R, 1)) if (!r.ring) for (let dir = 0; dir < 2; dir++) {
      const e = dir ? r.n - 1 : 0; if (Math.hypot(r.px[e] - s.x, r.pz[e] - s.z) > R) continue;
      const L = this.rdPath(r, dir, 0); if (L.n >= RD_STUB) out.push({ k: this.rdCode(r, dir), L, r });
    }
    return out;
  },
  // a car that has come to a town and finds no stall drives on: through the streets to another road of the town (of the seed, the same on
  // every device), by the road it came only where there is no other. So what the roads bring in they carry out, and the streets hold the
  // cars of a few minutes; roaming (Town.roam) until out of sight they filled up. code: that road alone.
  // Where there is no way this car drives in one go the least sharp one is kept for Town.roam (lvS: it shunts at the corner, Drive.pilotRoute)
  leave(c, at, code) {
    const F = this.rdFrom(c, at); if (!F || c.units.length > 1) return null; const { P, net, g } = F;
    const X = this.rdExits(F.s).filter(e => code == null ? (e.f = this.rdTakes(e.L)) < 2 : e.k === code); if (!X.length) return this.roadNo = 'no road out', null;
    if (code == null) this.rdBy(c.seed, 3311, X).sort((a, b) => (a.r === F.via) - (b.r === F.via) || a.f - b.f); const f = []; let own = null, os = 0, tight = null;   // (own: a way the row of another device names, sharp as it is)
    for (const { k, L } of X.slice(0, 4)) {
      const l = Math.hypot(L.x[8] - L.x[0], L.z[8] - L.z[0]) || 1, t = Urban.gate(P, net, L.x[0], L.z[0], (L.x[0] - L.x[8]) / l, (L.z[0] - L.z[8]) / l); if (!t) continue;
      if (code != null && at && at.own) { const leg = this.leaving(F, c, at, k, L, t); if (leg) return leg; }
      for (let any = 0, was = null; any < 2; any++) {
        const pts = this.rmTo(f[any] || (f[any] = this.rmField(P, net, g, any)), t), nm = pts && pts.map(q => q[0] + ' ' + q[1]).join(); if (!pts || nm === was) continue; was = nm;   // (the same streets once more)
        const r = Urban.lane(pts, null, null, P); if (!r) continue;
        const V = this.rdJoin(F, r.p); V.push(L.x[0], L.z[0], L.x[18], L.z[18], L.x[RM_ON], L.z[RM_ON]);
        const W = this.legOf(V, F, c, 0, W => !Urban.blocked(P, W.x, W.z, W.n, c.wid / 2 - .5) && !((W.sh = this.rmSharp(W, c)) && own && W.sh >= os)); if (!W) { if (at && at.own && !tight) tight = { V, k, L }; continue; } const sharp = W.sh;
        const leg = { path: W, s: this.rdS0(W, F), lead: F.lead, stops: [], i: 0, wait: 0, at: 0, rm: k, out: L }; if (!sharp) return leg; own = leg; os = sharp;
      }
    }
    if (own && code != null) return own;
    // (a long car that another device has on this way, in the middle of a corner: from here the body would touch something, and it is there all the same)
    if (tight && code != null) { const W = this.legOf(tight.V, F, c, 0); if (W) return { path: W, s: this.rdS0(W, F), lead: F.lead, stops: [], i: 0, wait: 0, at: 0, rm: tight.k, out: tight.L }; }
    this.lvS = own && { c, path: c.route.path, leg: own }; return this.roadNo = 'no way out along the streets', null;
  },
  // the end of such a way, for a car another device has on it at `at`: on the street the road begins at, or on the first cells of the road itself.
  // There is no way over the net from a street to that same street, so a car a player rode out of a town was nobody's on the other device for
  // its last 45 cells in it, and gone if that device met it there. null: not there yet
  leaving(F, c, at, k, L, t) {
    const fx = Math.sin(at.yaw), fz = Math.cos(at.yaw), ahead = (x, z) => (x - at.x) * fx + (z - at.z) * fz; let on = -1, bd = 12;
    for (let i = 0; i <= Math.min(L.n - 12, RM_ON + 12); i++) { const d = Math.hypot(L.x[i] - at.x, L.z[i] - at.z); if (d < bd) { bd = d; on = i; } }
    if (on < 1) on = -1; const l = Math.max(0, on), by = fx * (L.x[l + 8] - L.x[l]) + fz * (L.z[l + 8] - L.z[l]) > 0, d0 = Math.hypot(L.x[0] - at.x, L.z[0] - at.z), gate = on > 0 || d0 < 30;
    if (gate ? !by : t.e !== F.g.e || ahead(L.x[0], L.z[0]) < 0) return null;   // (between the last corner of the streets and the road: straight on to it)
    const e = F.net.E[t.e], r = !gate && Urban.lane([[F.g.x, F.g.z, e.w, e.p], [t.x, t.z, e.w, e.p]], null, null, F.P), V = r ? this.rdJoin(F, r.p) : F.V.slice(), os = clamp(Math.ceil(on + F.hn + 8), RM_ON, L.n - 2);
    for (const i of [0, 18, os]) if (i === os || i < os - 8 && ahead(L.x[i], L.z[i]) > F.hn + 4) V.push(L.x[i], L.z[i]);
    const W = this.legOf(V, F, c, 0); return W && { path: W, s: this.rdS0(W, F), lead: F.lead, stops: [], i: 0, wait: 0, at: 0, rm: k, out: L, os };
  },
  // on the road out: a car of the road from here on, as one that leaves the home street (Town.rdOut); the stream of the lane sends one less
  rdGoOn(c, L, s = RM_ON) { L.got = Math.min(3, (L.got || 0) + 1); c.rj = null; c.rk = null; c.rdn = 1; c.route = { path: L, s, stops: [], i: 0, wait: 0, at: 0 }; c.ps = s; return true; },
  // the way of car c ends and the next one begins (the streets behind a road, the next leg of them, the road out): at place s along the way it is on.
  // near: so many cells sooner, for one that comes back to its way after a push (Drive.pilotRoute): it drives beside the way and is never on
  // the last cell of it. Asked only of cars on their way, it left such a one at the end of its leg for good, with the whole street behind it
  handOver(c, s, near = 0) {
    const R = c.route, n = R.next, e = this.legEnd(R); if (s < e - near) return false; if (!n) return R.out ? this.rdGoOn(c, R.out, R.os) : false;
    c.route = n; if (!n.s) n.s = clamp(s - e, 0, 33);   // (it begins there; one that waited for it stands further on)
    if (n.visit) n.visit.vc = c; c.ps = 0; return true;
  },
  // has car c lost its way: further beside its place on it (less what it means to go beside it round something, and not what it is beside it: that is the distance asked about) than a driver on it ever is, for STRAY.t
  // seconds. Its place on the way stands still then, for there is nothing of the way near it, and it crawled on by its last bend, into a yard
  // or across the street, for good. It is one that comes back to its way from there (Drive.pilotRoute: it looks for the way anew and manoeuvres)
  // So is one whose wheels turn and who does not move: a long car that took a corner wide pushed at a fence there with its nose, 10 cells beside
  // its way, and the village stood behind it
  astray(c, dt) {
    const R = c.route, P = R.path, i = clamp(R.s | 0, 0, P.n - 1), d = Math.hypot(c.x - P.x[i], c.z - P.z[i]) - Math.abs(c.lo || 0);
    const m = c.asP ? Math.hypot(c.x - c.asP[0], c.z - c.asP[1]) : 1e9; c.asP = [c.x, c.z];
    c.asT = d > STRAY.d || Math.abs(c.v) > .3 && m < Math.abs(c.v) * dt * .2 ? (c.asT || 0) + dt : 0; if (c.asT <= STRAY.t) return false; c.asT = 0; c.mode = 'back'; c.stuck = 0; c.rev = 0; c.lost = 0; return true;
  },
  // car c, touched by another one, is still on its way: beside its line by no more than STRAY.on cells and along it, as a driver who follows it can be.
  // It drives on: a touch between two bumpers at a walk made it one that has lost its way, it manoeuvred back to it across the street, touched the
  // next one, and in a queue every second car was astray, three abreast, for good (a taxi stood 271 s among them)
  // (its heading is that of the way under its two axles: in a bend a long body stands across the way at its middle.) One that comes back to its way is on it
  // as soon as this holds, with a margin (k): in a queue it had no room to come within a cell of the line, stood beside it 168 s and nobody got by
  onWay(c, k = 1) {
    const R = c.route; if (!R || R.at) return false; const P = R.path, h = Math.round((c.len || 24) * .3), i = clamp(R.s | 0, 0, P.n - 1), a = Math.max(0, i - h), b = Math.min(P.n - 1, i + h); if (b <= a) return false;
    const y = Math.atan2(P.x[b] - P.x[a], P.z[b] - P.z[a]), g = Math.min(1, (i - a) / (b - a)), x = P.x[a] + (P.x[b] - P.x[a]) * g, z = P.z[a] + (P.z[b] - P.z[a]) * g;
    return Math.abs(Math.abs((c.x - x) * Math.cos(y) - (c.z - z) * Math.sin(y)) - Math.abs(c.lo || 0)) <= STRAY.on * k && Math.cos(c.yaw - y) > 1 - .1 * k;
  },
  // where along the way of route R the next one begins: so many cells before its end as that one has in common with it (lead), the last ones of a road
  legEnd(R) { const n = R.next; return R.path.n - (n ? n.lead || (R.rm == null ? 34 : 1.5) : 1.5); },
  roam(c, n, at, same) {
    if (n >= RM_OUT) return this.leave(c, at, n) || this.tee(c, n, at);
    const F = this.rdFrom(c, at); if (!F) return null; const { P, net, g } = F, N = net.N, E = net.E;
    const C = this.rmE(P, net); if (!C.length) return this.roadNo = 'no street to drive on to', null;
    const f0 = this.rmField(P, net, g); let f1 = null;
    for (let k = n, dear = 0; k < n + 24 && dear < 4; k++) {
      const ei = C[Math.floor(hash2(c.seed, k, 3307) * C.length) % C.length], e = E[ei], A = N[e.a], B = N[e.b], t = { e: ei, t: .5, x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 };
      const it = same && k === n; if (k === n + 12 && !same) { const o = this.lvS; if (o && o.c === c && o.path === c.route.path) return this.lvS = null, o.leg; }   // (a long car: out of the place by a sharp corner sooner than round in it by one)
      if (!it && Math.hypot(t.x - g.x, t.z - g.z) < 160) continue;
      const pts = this.rmTo(f0, t) || (it || k >= n + 12) && this.rmTo(f1 || (f1 = this.rmField(P, net, g, 1)), t); if (!pts) continue;
      dear++; const r = Urban.lane(pts, null, null, P); if (!r) continue;
      const V = this.rdJoin(F, r.p); if (V.length < 6) continue;
      const W = this.legOf(V, F, c, 0, W => !(Urban.blocked(P, W.x, W.z, W.n, c.wid / 2 - .5) || !it && k < n + 12 && this.rmSharp(W, c))); if (!W) continue;
      return { path: W, s: this.rdS0(W, F), lead: F.lead, stops: [], i: 0, wait: 0, at: 0, rm: k };
    }
    return this.roadNo = 'no way on along the streets', null;
  },
  // a way car c cannot drive in one go: a turn on the spot, or a turn back within less than its own turning circle (two places of the way
  // that head against one another, nearer than two smallest radii, with less way between them than the shortest one there is: out by the
  // angle a, back by pi + 2a and in by a again, cos a = (1 + d / 2R) / 2; Dubins, 1957). One length for all, 6.3 radii, took a round of a whole
  // block for a turn on the spot: a long car found no way out of a village, went round in it and at last turned back across both lanes.
  // The lane is a line and the street is wider: the driver swings out by RM_SWING on either side.
  // Returns 0, or how sharp: the way that is missing, in circles.
  // (Found at the gate of a town whose other roads were full: in by one lane and out by the next, 24 cells beside it, into one another)
  rmSharp(W, c) {
    for (let i = 8; i + 8 < W.n; i += 2) { const ax = W.x[i] - W.x[i - 8], az = W.z[i] - W.z[i - 8], bx = W.x[i + 8] - W.x[i], bz = W.z[i + 8] - W.z[i]; if (ax * bx + az * bz < -.5 * Math.hypot(ax, az) * Math.hypot(bx, bz)) return 9; }
    const D = Kin.rmin(c) * 1.8, far = d => D / 2 * (Math.PI + 4 * Math.acos((1 + d / D) / 2)), H = []; let sh = 0; for (let i = 4; i + 4 < W.n; i += 4) { const x = W.x[i + 4] - W.x[i - 4], z = W.z[i + 4] - W.z[i - 4], l = Math.hypot(x, z) || 1; H.push([W.x[i], W.z[i], x / l, z / l]); }
    for (let i = 0; i < H.length; i++) for (let j = i + 2, m = far(0); j < H.length && (j - i) * 4 <= m; j++) { const a = H[i], b = H[j]; if (a[2] * b[2] + a[3] * b[3] > -.8) continue; const d = Math.hypot(a[0] - b[0], a[1] - b[1]) + RM_SWING * 2; if (d < D) sh = Math.max(sh, (far(d) - (j - i) * 4) / D); }
    return sh;
  },
  rmField(P, net, g, any) {
    const N = net.N, E = net.E, bad = this.rmBad(P, net), n2 = E.length * 2;
    const S = net.rmS || (net.rmS = [0, 1].map(() => ({ d: new Float64Array(n2), from: new Int32Array(n2), hx: new Float32Array(n2), hz: new Float32Array(n2), heap: [], hk: [] })));
    const F = S[any ? 1 : 0], { d, from, hx, hz, heap, hk } = F;
    d.fill(1e18); from.fill(-1); heap.length = hk.length = 0; F.g = g; F.net = net;
    const push = (n, k) => { let i = heap.length; heap.push(n); hk.push(k); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = n; hk[i] = k; };
    const pop = () => { const top = heap[0], n = heap.pop(), k = hk.pop(), len = heap.length; if (len) { let i = 0; for (;;) { let q = 2 * i + 1; if (q >= len) break; if (q + 1 < len && hk[q + 1] < hk[q]) q++; if (hk[q] >= k) break; heap[i] = heap[q]; hk[i] = hk[q]; i = q; } heap[i] = n; hk[i] = k; } return top; };
    const head = (s, pr) => { const e = E[s >> 1], A = N[s & 1 ? e.b : e.a], B = N[s & 1 ? e.a : e.b]; if (e.len < 8 && pr >= 0) { hx[s] = hx[pr]; hz[s] = hz[pr]; } else { hx[s] = (B.x - A.x) / (e.len || 1); hz[s] = (B.z - A.z) / (e.len || 1); } };
    const e0 = E[g.e], ow0 = e0.p && e0.p.ow;
    if (g.go !== 'a') { const s = g.e * 2; d[s] = (1 - g.t) * e0.c; head(s, -1); push(s, d[s]); }
    if (g.go !== 'b' && !ow0) { const s = g.e * 2 + 1; d[s] = g.t * e0.c; head(s, -1); push(s, d[s]); }
    while (heap.length) {
      const k = hk[0], s = pop(); if (k > d[s] + 1e-9) continue;
      const ei = s >> 1, e = E[ei], n = s & 1 ? e.a : e.b;
      for (const ej of N[n].e) {
        if (ej === ei || ej === g.e || bad[ej]) continue; const f = E[ej]; if (f.p && !Street.go(f, n)) continue;
        const s2 = ej * 2 + (f.a === n ? 0 : 1), o = N[f.a === n ? f.b : f.a], l = f.len || 1;
        if (!any && f.len >= 4 && ((o.x - N[n].x) * hx[s] + (o.z - N[n].z) * hz[s]) / l < (f.len < 8 ? -.92 : -.7)) continue;
        const c = k + f.c; if (c < d[s2]) { d[s2] = c; from[s2] = s; head(s2, s); push(s2, c); }
      }
    }
    return F;
  },
  rmTo(F, t) {
    const net = F.net, N = net.N, E = net.E, g = F.g, et = E[t.e], d = F.d, s0 = t.e * 2, s1 = s0 + 1;
    const c0 = t.come === 'b' ? 1e18 : d[s0] - (1 - t.t) * et.c, c1 = t.come === 'a' ? 1e18 : d[s1] - t.t * et.c, end = c0 <= c1 ? s0 : s1;
    if (t.e === g.e || Math.min(c0, c1) > 1e17) return null;
    const seq = []; for (let s = F.from[end]; s >= 0; s = F.from[s]) seq.push(s); seq.reverse();
    const e0 = E[g.e], pts = [[g.x, g.z, e0.w, e0.p]];
    for (let i = 0; i < seq.length; i++) { const e = E[seq[i] >> 1], n = N[seq[i] & 1 ? e.a : e.b], f = i + 1 < seq.length ? E[seq[i + 1] >> 1] : et; pts.push([n.x, n.z, f.w, f.p]); }
    pts.push([t.x, t.z, et.w, et.p]); return pts;
  },
  rmBad(P, net) {
    if (P.rmB) return P.rmB;
    const N = net.N, E = net.E, bad = P.rmB = new Uint8Array(E.length);
    for (let i = 0; i < E.length; i++) {
      const e = E[i], A = N[e.a], B = N[e.b], l = e.len || 1, dir = [(B.x - A.x) / l, (B.z - A.z) / l], a = [A.x, A.z], b = [B.x, B.z], o = Math.max(0, Math.min(e.w / 2, e.w - 4.4));
      if (e.len >= 2 && Urban.hits(P, a, b, dir, 0) && Urban.hits(P, a, b, dir, o) && Urban.hits(P, a, b, dir, -o)) bad[i] = 1;
    }
    return bad;
  },
  rmE(P, net) {
    if (P.rmE) return P.rmE;
    const N = net.N, E = net.E, n = N.length, disc = new Int32Array(n).fill(-1), low = new Int32Array(n), br = new Uint8Array(E.length); let t = 0;
    for (let r = 0; r < n; r++) {
      if (disc[r] >= 0 || N[r].g !== net.main) continue;
      const st = [[r, -1, 0]]; disc[r] = low[r] = t++;
      while (st.length) {
        const f = st[st.length - 1], u = f[0], es = N[u].e;
        if (f[2] < es.length) { const ei = es[f[2]++]; if (ei === f[1]) continue; const e = E[ei], v = e.a === u ? e.b : e.a; if (disc[v] < 0) { disc[v] = low[v] = t++; st.push([v, ei, 0]); } else if (disc[v] < low[u]) low[u] = disc[v]; }
        else { st.pop(); if (st.length) { const q = st[st.length - 1][0]; if (low[u] < low[q]) low[q] = low[u]; if (low[u] > disc[q]) br[f[1]] = 1; } }
      }
    }
    return P.rmE = E.map((e, i) => i).filter(i => { const e = E[i]; return N[e.a].g === net.main && !br[i] && !this.rmBad(P, net)[i] && e.w >= 3.5 && e.len >= 6 && !(e.p && e.p.ow); });
  },
  rdBack(P) { const r = P.rd, k = r && r.tp ? r.tp.indexOf(P) : -1; return k < 0 ? null : this.rdPath(r, (k >> 2) ^ 1, 0); },
  rdTurn(c, dt) {
    const R = c.route, B = R.tb, P2 = B.P || (B.P = this.rdBack(R.path)); if (!P2 || c.units.length > 1) return;
    const busy = k => k !== c && k.route && k.route.tb && (k.route.tb.j || k.route.tb.m) && Math.hypot(k.x - c.x, k.z - c.z) < 70;
    if (B.m) {
      if (!Pilot.man(c, B.m, dt)) return;
      if (B.m.no) { B.m = null; B.f = (B.f | 0) + 1; B.t = Math.min(30, 3 * B.f); B.why = 'held'; return; }   // (the next in the row has its try meanwhile)
      Kin.sync(c, false); c.lo = 0; const s = clamp(Pilot.proj(Pilot.arr(P2), c.x, c.z, B.s, 60, 160), 0, P2.n - 2);
      c.route = { path: P2, s, stops: [], i: 0, wait: 0, at: 0, back: P2 === c.rk ? 0 : 1 }; c.ps = s; return;   // (turned back twice: it is on its own lane again, and its row says so, rtOf)
    }
    if (B.j) { const M = B.j.step(PILOT_MS); if (M === undefined) return; B.j = null; if (M) B.m = M; else { B.f = (B.f | 0) + 1; B.t = Math.min(30, 3 * B.f); } return; }
    if (B.t > 0) { B.t -= dt; return; }
    if (this.cars.some(busy)) return;
    const W = Pilot.arr(P2), s0 = B.s = clamp(P2.n - 1 - R.s, 0, P2.n - 2), q = Pilot.goal(c, W, s0, B.f | 0);
    if (!q) { B.f = (B.f | 0) + 1; B.t = Math.min(30, 3 * B.f); B.why = 'g'; return; }
    B.j = Pilot.job(c, q[0], q[1], q[2], { R: 30 });
  },
  stopName(n) { return n === 'home' ? tr('Дом', 'Home') : n === 'gate' ? tr('Городские ворота', 'Town gate') : tr('Центральная площадь', 'Central square'); },
  // Bus stop door boarding/alighting via Drive.board & Drive.through (shared enter pipeline)
  busDoorSeat(u, seat) {
    if (seat >= 1 && Drive.door(u, seat) >= 0) return seat;
    for (let j = 1; j < u.veh.seats.length; j++) if (Drive.door(u, j) >= 0) return j;
    return 1;
  },
  arrive(c, st, p) {
    const R = this.R;
    if (st.pause) return;
    if (st.park) { c.empty = true; return; }
    Sfx.play('door', c);
    const h = Life.h, rush = (h > 7.3 && h < 9.2) || (h > 16.8 && h < 18.8), io = c.busIO = [];
    for (let n = Math.floor(R() * (rush ? 4 : 3)); n > 0; n--) {
      const out = c.crew.filter(o => o.seat !== 0 && o.back == null && !io.some(q => q.o === o));
      if (out.length < 3) break;
      const o = R.pick(out), ds = this.busDoorSeat(c, o.seat != null ? o.seat : 1), [bx, bz] = Drive.beside(c, ds, 1.4);
      const at = [bx, c.y, bz], q = Drive.body(c, ...Drive.seatAB(c, ds), 2);
      this.vacate(c, o); const idx = c.crew.indexOf(o); if (idx >= 0) c.crew.splice(idx, 1);
      o.inst.legs = 0; o.inst.arms = 0; o.gait = 1;
      io.push({ k: 'out', o, B: Drive.board(c, ds, 'out', at, q), delay: io.length * .25 });
    }
    this.settle(c);
    let n = Math.floor(R() * (rush ? 8 : 4)) + (st.q | 0);
    const role = () => R.chance(.6) ? 'a' : R.chance(.5) ? 'o' : 'k';
    while (n > 0) {
      const freeS = [], freeSt = [];
      for (let j = 1; j < c.veh.seats.length; j++) if (!c.occ[j] && !io.some(q => q.seat === j)) freeS.push(j);
      let slot = null;
      if (freeS.length) slot = R.pick(freeS);
      else {
        (c.veh.stand || []).forEach((q, k) => { if (!c.sto[k] && !io.some(x => x.stand === k)) freeSt.push(k); });
        if (freeSt.length) slot = ~R.pick(freeSt);
      }
      if (slot == null) break;
      const ds = this.busDoorSeat(c, slot >= 0 ? slot : 1), [bx, bz] = Drive.beside(c, ds, 1.4);
      const o = Life.person(R, role(), R.chance(.5) ? 'm' : 'f', R.pick(TOWN_COL.skin), bx, bz);
      if (!o) break;
      o.y = c.y; o.inst.legs = 0; o.inst.arms = 0; o.gait = 1;
      const at = [bx, c.y, bz], q = Drive.body(c, ...Drive.seatAB(c, ds), 2);
      io.push({ k: 'in', o, seat: slot >= 0 ? slot : null, stand: slot < 0 ? ~slot : null, B: Drive.board(c, ds, 'in', at, q), delay: io.length * .22 });
      n--;
    }
    st.q = Math.min(n, 8);
    if (Walk.ride && Walk.ride.car === c) toast(tr('🚏 Остановка «{0}»', '🚏 Stop: {0}', this.stopName(st.name)), 2600);
  },
  busStep(c, dt) {
    const io = c.busIO; if (!io || !io.length) return;
    for (let i = io.length - 1; i >= 0; i--) {
      const q = io[i]; if ((q.delay -= dt) > 0) continue;
      if (Drive.through(q.B, dt * 1.4, q.o)) {
        if (q.k === 'in') {
          q.o.gait = 0;
          if (q.seat != null && !c.occ[q.seat]) { q.o.inst.legs = 1; this.seat(c, q.o, q.seat); c.crew.push(q.o); }
          else if (q.stand != null && !c.sto[q.stand]) { this.stand(c, q.o, q.stand); c.crew.push(q.o); }
        }
        io.splice(i, 1);
      } else {
        const s = q.k === 'in' ? q.B.m : 1 - q.B.m;
        q.o.yaw = Math.atan2(q.B.q[0] - q.B.at[0], q.B.q[2] - q.B.at[2]) + (q.k === 'out' ? Math.PI : 0);
        q.o.gait = s < .85 ? 1 : 0;
      }
    }
  },
  why(v) { return [0, 0, 1, 2][(v.seed >>> 5) % 4]; },
  errand(v) {
    if (v.goal) return v.goal;
    const N = this._net, sp = v.route.trip, a = N.a, P = N.P || (N.P = Settle.plan(this.w, N.k.s)), q = this.why(v), sx = a.x + sp.sd * (a.w + 2.5);
    let best = null, bd = 95;
    if (q < 2) for (const sh of P.shops) {
      if ((sh.x - a.x) * sp.sd <= 0 || (q === 0 && (sh.kind !== 'market' && (FOLK_WEEK[sh.kind] || FOLK_ALWAYS[sh.kind]) || !VENUES[sh.kind].c))) continue;
      const d = Math.abs(sh.z - sp.z) + Math.abs(sh.x - sx); if (d < bd) { bd = d; best = sh; }
    }
    let pts;
    if (sp.lot) {
      const sh = sp.lot.shop, zz = sp.z + 5.6; best = sh || best;
      if (sh) pts = [[sp.x, zz], [sh.x - sp.sd * 2, zz], [sh.x - sp.sd * 2, sh.z], [sh.x, sh.z]];
      else { pts = [[sp.x, zz], [sx, zz]]; if (best) pts.push([sx, best.z], [best.x, best.z]); else pts.push([sx, zz + (Math.round(sp.z / 7) % 2 ? 40 : -40)]); }
    } else { pts = [[sp.x + sp.sd * 2.6, sp.z], [sx, sp.z]]; if (best) pts.push([sx, best.z], [best.x, best.z]); else pts.push([sx, sp.z + (Math.round(sp.z / 7) % 2 ? 30 : -30)]); }
    const L = [0]; let len = 0; for (let i = 1; i < pts.length; i++) L.push(len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return v.goal = { pts, L, len, sh: best, bag: best && q === 0 ? VENUES[best.kind].c : 0 };
  },
  afoot(v, c, one) {
    const R = v.route, st = R.stops[R.i]; if (!st || !st.park || !v.goal && !this._net) return;
    const g = v.goal || this.errand(v), W = st.t, w = R.wait, SP = 6.5, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw); let k = 0;
    for (const o of c.crew) {
      if (!o.inst.hip) { o.x = c.x + cs * o.sx + sn * o.sz; o.z = c.z - sn * o.sx + cs * o.sz; o.y = c.y + o.sy; o.yaw = c.yaw; one(o); continue; }
      const y0 = R.visit ? (o.l0 == null ? c.y : o.y) : null;   // a visitor walks the ground of the town it came to: from its car, then from its last step (the home street has its own rule, hAt)
      if (o.l0 == null) { o.l0 = o.inst.legs; o.a0 = o.inst.arms; }
      const lag = k * .9, far = Math.min(g.len, Math.max(0, (W - 4 - lag) / 2) * SP), dOut = (w - lag) * SP, dBack = (W - 3 - w) * SP, back = dBack < dOut, d = Math.max(0, Math.min(dOut, far, dBack)), carry = back && g.bag && !k; k++;
      if (g.sh && d >= g.len - .05) continue;
      let i = 1; while (i < g.L.length - 1 && g.L[i] < d) i++;
      const A = g.pts[i - 1], B = g.pts[i], f = (d - g.L[i - 1]) / (g.L[i] - g.L[i - 1] || 1);
      let x = A[0] + (B[0] - A[0]) * f, z = A[1] + (B[1] - A[1]) * f + (d < .05 ? (k - 1) * 1.6 - .8 : 0);
      let yaw = Math.atan2((B[0] - A[0]) * (back ? -1 : 1), (B[1] - A[1]) * (back ? -1 : 1)), move = d > .05 && d < far - .05 || d > .05 && back;
      if (carry && dBack <= 0) { x = c.x - sn * (c.len / 2 + 1.3); z = c.z - cs * (c.len / 2 + 1.3); yaw = c.yaw; move = 0; }
      else if (d < .05) yaw = Math.atan2(c.x - x, c.z - z);
      o.x = x; o.z = z; o.y = this.hAt(x, z, null, y0); o.yaw = yaw; o.gait = move ? 1 : 0; o.inst.legs = 0; o.inst.arms = carry ? (dBack <= 0 ? 4 : 7) : 0; Nav.mind(o, Nav.MAN, 1); one(o);
      if (carry) {
        const b = v.bagO || (v.bagO = Folk.prop('bag', o, g.bag));
        if (b) {
          if (b.col !== g.bag) { b.col = b.inst.slots[0][0] = g.bag; instColors(b.inst); }
          const bc = Math.cos(yaw), bs = Math.sin(yaw);
          if (dBack <= 0) { b.x = x + bs * .9; b.z = z + bc * .9; b.y = o.y + 1.3; }
          else { b.x = x + bc * 1.45; b.z = z - bs * 1.45; b.y = o.y + Math.max(0, o.inst.hip - 7) / 4; }
          b.yaw = yaw; one(b);
        }
      }
    }
  },
  depart(c, st, p) {
    if (st.pause) return;
    if (st.park) {
      c.empty = false; st.park.car = null;
      for (const o of c.crew) if (o.l0 != null) { o.inst.legs = o.l0; o.inst.arms = o.a0; o.l0 = null; }
      const g = c.goal; c.goal = null;
      if (g && g.bag && Veh.bed(c) && c.crew.every(o => o.inst.hip)) {
        const b = Folk.prop('bag', c, g.bag);
        if (b) { b.sx = 0; b.sz = ((c.veh.bz || 30) - 4 - c.it.model.size[2] / 2) / 4; b.sy = (c.veh.bed || 11) / 4; c.crew.push(b); }
      }
      return;
    }
    if (c.busIO && c.busIO.length) {
      for (const q of c.busIO) {
        if (q.B && q.B.d >= 0 && c.inst.dr) c.inst.dr[q.B.d] = 0;
        if (q.k === 'in') {
          q.o.gait = 0;
          if (q.seat != null && !c.occ[q.seat]) { q.o.inst.legs = 1; this.seat(c, q.o, q.seat); c.crew.push(q.o); }
          else if (q.stand != null && !c.sto[q.stand]) { this.stand(c, q.o, q.stand); c.crew.push(q.o); }
        }
      }
      c.busIO.length = 0;
    }
    Sfx.play('door', c);
  },
});

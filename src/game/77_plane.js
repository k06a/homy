// ---------- planes: the scheduled flights between the airports (38_air.js) and a plane of one's own to fly ----------
// The airliners of the routes are vehicles of the street (Town.cars, kind 'plane', mode 'air') that are wherever the timetable puts them:
// every frame a plane takes its pose (place, heading, pitch, bank) from Air.when / Air.pose for the world clock, so nothing about it is
// saved and every player sees it at the same place. Planes are made when they come within sight and dropped beyond it.
// A passenger taps ✈️ Board at a check-in desk: the plane at the gate that leaves soonest takes them, they are walked through the hall,
// out to the stairs, in at the front door and along the aisle to their row, seated (Drive.enter), fly with the plane and at the stand of
// the other town are walked back along the aisle, down the stairs and into the terminal. The plane is of real size (30 m, PLANE in
// build/items/96_town.mjs): a big model of the composite kind (59_dsl.js). A pilot takes the controls of the plane parked by the hangar (Drive.find → seat 0): the joystick
// pushed forward is full power and the plane goes where the pilot looks (like the dragon), pulled back it idles and brakes, sideways it
// turns; 🔼 🔽 pitch up and down. Take-off needs speed, a landing needs a gentle sink and wings level.
const PLANE_VIS = 2200, PLANE_WALK = 10, PLANE_EYE = [0, 0, 0], PLANE_GO = 45, PLANE_XFER = 70;   // seconds: from the hall to a plane, from one stand to another
const PLANE_LET = ['D', 'A', 'C', 'B'];   // the seats of a row in the order of TOWN_VEH.plane (x −24, 24, −12, 12); the model's +x is the left side, A by the left window
// ---- the aircraft (the jet: PLANE in build/items/96_town.mjs; the others from one generator: AIRC in build/items/96_town_air.mjs) ----
// The places: the captain (0, on the model's +x, the left) and the first officer (1) in the nose, then the rows of 2 + 2 seats
// (tools/seats.test.mjs reads this block). lt: where the lights are, in model voxels (see AIRC).
// A row of four is listed windows first (x −24, 24, −12, 12, like the jet's), a row of two as it stands (both are window seats).
const planeVeh = P => { const v = { hip: P.hip, floor: P.floor, hw: P.a / 4 + .5, seats: [[9, P.pilots], [-9, P.pilots]] }; for (const z of P.rows) for (const k of P.cols.length === 4 ? [0, 3, 1, 2] : P.cols.map((_, i) => i)) v.seats.push([P.cols[k], z + 6]); return v; };
TOWN_VEH.plane_prop = planeVeh(AIRC.prop);
TOWN_VEH.plane_sea = planeVeh(AIRC.sea);
// (end of the places)
const PLANE_TY = {
  jet: { id: 'plane', P: PLANE, lt: { tip: [278.5, 48.5, 281.5], tail: [84, 3], bcn: [[95.5, 301.5], [24.5, 301.5]], land: [60, 33, 388], taxi: [22, 548], strobe: [[198, 15]] }, prop: 0 },
  prop: { id: 'plane_prop', P: AIRC.prop, lt: AIRC.prop.lt, prop: 1 },
  sea: { id: 'plane_sea', P: AIRC.sea, lt: AIRC.sea.lt, prop: 1, let: ['B', 'A'] },   // a row of two: B on the right, A on the left
};
const PLANE_OF = { plane: PLANE_TY.jet, plane_prop: PLANE_TY.prop, plane_sea: PLANE_TY.sea };   // by the model
TOWN_EMO.plane = '✈️'; TOWN_EMO.plane_prop = '🛩️'; TOWN_EMO.plane_sea = '🛩️';
const Plane = {
  w: null, o: [0, 0, 0, 0, 0, 0, 0], live: new Map(), scanT: 0, rts: [], go: null, fl: null, pend: null, desk: 0, deskT: 0, park: new Map(), own: null, ownRow: null, hud: '', tk: null, tkRow: null, nw: null, bd: null, bdA: null, bdL: null, bdT: 0, growT: 0,
  reset(w) { this.w = w; this.live = new Map(); this.scanT = 0; this.rts = []; this.go = null; this.fl = null; this.desk = 0; this.park = new Map(); this.own = null; this.hud = ''; this.tk = null; this.tkRow = null; this.nw = null; this.hide(); },
  // a ticket after a reload: the airports by their regions (the next flight is looked up when the player is at that airport)
  reticket(T) {
    const r = this.tkRow, D = this.readySite(r.w, T, r.dx, r.dz); if (D === undefined) return;
    const X = r.a != null ? this.readySite(r.w, T, r.a, r.b) : null; if (X === undefined) return;
    this.tkRow = null; if (D) this.tk = { d: D, legs: [], k: 0, at: X };
  },
  // the airport (w: 0) or the seaplane dock (w: 1) of a region, and the one the player is in
  siteOf(w) { return w ? (T, rx, rz) => Air.dsite(T, rx, rz) : (T, rx, rz) => Air.site(T, rx, rz); },
  readySite(w, T, rx, rz) { const k = Air.key(rx, rz) + (w ? DOCK_K : 0), M = w ? T._dock : T._air; if (!(M && M.has(k)) && Air.askRegion(T, rx, rz)) return undefined; return this.siteOf(w)(T, rx, rz); },
  port(T, p) { return Air.at(T, p.x, p.z) || Air.dat(T, p.x, p.z); },
  clock() { return Wx.clock(); },
  T() { return this.w && this.w.inf ? this.w.T : null; },
  // ---- the planes of the timetable around the player ----
  update(dt, p) {
    const T = this.T(); if (!T || !Air.ok(T) || !Town.ready()) return;
    const e = Sim.eye(p);   // the planes in sight of the player, or of the big map (Sim.E)
    if ((this.scanT -= dt) <= 0) { this.scanT = .5; this.scan(T, e); }
    const S = this.clock();
    for (const R of this.rts) for (let i = 0; i < 2; i++) {
      const k = R.id * 2 + i, q = Air.when(R, i, S), o = Air.pose(q.p, q.t, this.o), d = Math.hypot(o[0] - e.x, o[2] - e.z); let c = this.live.get(k);
      if (c && Town.cars.indexOf(c) < 0) { this.live.delete(k); c = null; }
      if (!c && d < PLANE_VIS) { c = this.make(R, i, o); if (c) this.live.set(k, c); }
      else if (c && d > PLANE_VIS + 200 && !(Walk.ride && Walk.ride.car === c)) { Town.cars.splice(Town.cars.indexOf(c), 1); this.live.delete(k); }
    }
    if (this.pend) this.rejoin();
    this.parked(T, e);
    if (this.go) this.onWay(dt, p);
    this.trip(S);
    if ((this.deskT -= dt) <= 0) {
      this.deskT = .2; const k = this.atDesk(T, p) ? 1 : 0; if (k !== this.desk) { this.desk = k; Walk.refreshActs(); if (!k) this.hide(); }
      const A = !Walk.ride && this.port(T, p); if (A && (this.growT -= .2) <= 0) { this.growT = .5; this.grow(T, A); }   // the network around the airport, one new piece at a time
      if (this.tkRow) this.reticket(T);
      this.tick(T, p, S);
      if (this.bdA && (this.bdT -= .2) <= 0) { this.bdT = 1; this.show(); }
    }
  },
  // the routes of the airports within a region of the player (a new region is worked out at most once a scan: it takes a few milliseconds)
  scan(T, p) {
    const rx = Math.floor(p.x / AIR_G), rz = Math.floor(p.z / AIR_G), M = T._air || (T._air = new Map()), DM = T._dock || (T._dock = new Map()), out = new Set(); let budget = 1;
    if (typeof Facts !== 'undefined') Facts.begin();
    const add = A => { if (A) for (let k = 0; k < 4; k++) { if (!Air.known(T, A, k) && (budget-- <= 0 || !Air.step(T, A, k))) continue; const R = Air.route(T, A, k); if (R) out.add(R); } };
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const x = rx + dx, z = rz + dz, key = Air.key(x, z), ka = M.has(key), kd = !Air.dok(T) || DM.has(key + DOCK_K);
      if ((!ka || !kd) && Air.askRegion(T, x, z)) continue;
      if (ka || budget-- > 0) add(Air.site(T, x, z));
      if (Air.dok(T) && (kd || budget-- > 0)) add(Air.dsite(T, x, z));   // the seaplane dock (38_dock.js)
    }
    this.rts = [...out];
  },
  // the colours of a route: the tail and the stripe of its airline
  livery(R, id) {
    const it = Town.it(id); if (!it) return null; const sl = it.meta.slots.map(s => [s[1], s[2]]); sl[2][0] = R.al.tail; sl[3][0] = R.al.band; sl[6][0] = R.al.tail; return sl;
  },
  // the type of a plane (PLANE_TY) by its model
  ty(c) { return PLANE_OF[c.it.id] || PLANE_TY.jet; },
  make(R, i, o) {
    const K = PLANE_TY[R.ty] || PLANE_TY.jet; if (!Lib.warm(Town.it(K.id))) return null;   // (a worker draws the model: the plane comes when it is there)
    const u = Town.unit(K.id, this.livery(R, K.id), o[0], o[2], o[3]); if (!u) return null;
    Object.assign(u, { units: [u], car: u, kind: 'plane', edge: true, vmax: 300, v: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, mode: 'air', dir: 1, tilt: 0, bank: 0, bp: K.P.c, y: o[1], seed: R.id * 2 + i, empty: false, R, i, far: PLANE_VIS + 400, sndT: 0, pr: 0, prw: 0 });
    this.crew(u, RNG((R.id * 2 + i) * 7919 + 17));
    Spawn.track(u); this.step(u, 0); return u;
  },
  // the captain and the first officer; the passengers in about half of the seats
  crew(u, R) {
    Town.sit(u, 0, 'a', 1, 4, null, R); Town.sit(u, 1, 'a', 1, 4, null, R);
    const f = .35 + R() * .4; for (let j = 2; j < u.veh.seats.length; j++) if (R() < f) Town.sit(u, j, R.chance(.75) ? 'a' : R.chance(.5) ? 'o' : 'k', 1, 0, null, R);
  },
  // one step of a plane of the timetable (from Town.update): Sim.step with timetable in PLAN/COARSE, Pilot + flight dynamics in EXACT
  pilot(c, q, S, dt) {
    const o1 = this._p1 || (this._p1 = [0, 0, 0, 0, 0, 0, 0]);
    Air.pose(q.p, Math.min(q.p.dur, q.t + 1.2), o1);
    const dx = o1[0] - c.x, dz = o1[2] - c.z, dy = o1[1] - c.y, d = Math.hypot(dx, dz) || 1;
    const tyaw = d > 2 ? Math.atan2(dx, dz) : o1[3], errY = _wrap(tyaw - c.yaw);
    const yr = clamp(errY * 1.8, -.85, .85);
    c.yaw += yr * dt;
    const vt = Math.max(0, o1[6] + clamp((d - o1[6] * 1.2) * .8, -18, 18));
    c.v += (vt - c.v) * Math.min(1, dt * 2.5);
    c.x += Math.sin(c.yaw) * c.v * dt + (o1[0] - Math.sin(tyaw) * o1[6] * 1.2 - c.x) * Math.min(1, dt * 1.6);
    c.z += Math.cos(c.yaw) * c.v * dt + (o1[2] - Math.cos(tyaw) * o1[6] * 1.2 - c.z) * Math.min(1, dt * 1.6);
    const vyT = clamp(dy / 1.2, -35, 35);
    c.vy = (c.vy || 0) + (vyT - (c.vy || 0)) * Math.min(1, dt * 2.4);
    c.y += c.vy * dt + (o1[1] - vyT * 1.2 - c.y) * Math.min(1, dt * 2);
    c.bank += (clamp(o1[5] || Math.atan(c.v * yr / 49), -.6, .6) - c.bank) * Math.min(1, dt * 3);
    c.tilt += (-o1[4] - c.tilt) * Math.min(1, dt * 3);
    c.dist += c.v * dt;
  },
  step(c, dt) {
    const S = this.clock(), q = Air.when(c.R, c.i, S), o = Air.pose(q.p, q.t, this.o);
    c.q = q; c.aid = c.aid || ('air:' + c.seed);
    const kit = {
      plan: pl => { pl.x = o[0]; pl.y = o[1]; pl.z = o[2]; pl.yaw = o[3]; pl.tilt = -o[4]; pl.bank = o[5]; pl.v = o[6]; pl.vy = 0; pl.dist += o[6] * dt; },
      exact: (pl, _t, sdt) => {
        if (!(sdt > 0) || q.gate || Math.hypot(o[0] - pl.x, o[2] - pl.z) > 45) return kit.plan(pl);
        this.pilot(pl, q, S, sdt);
      },
    };
    const id0 = c.id; c.id = c.aid;
    Sim.step(c, [Sim.R * 2.5, PLANE_VIS], kit, S, dt);
    c.id = id0;
    if (c.R.ty === 'sea' && o[1] < WL0 + 1) {
      const f = Math.sin(c.yaw), g = Math.cos(c.yaw), L = 30, B = 16, e = dt ? Math.min(1, dt * 6) : 1, h = Sea.h(c.x, c.z);
      c.wy = (c.wy || 0) + (h * .85 - (c.wy || 0)) * e; c.y += c.wy;
      c.tilt -= Math.atan2(Sea.h(c.x + f * L, c.z + g * L) - Sea.h(c.x - f * L, c.z - g * L), 2 * L) * .7; c.bank += Math.atan2(Sea.h(c.x - g * B, c.z + f * B) - Sea.h(c.x + g * B, c.z - f * B), 2 * B) * .7;
    }
    Town.place(c, dt); this.props(c, dt, !q.gate || q.left > q.stay - 25 || q.left < 30);
    if (dt && c.v > 25 && (c.sndT -= dt) <= 0) { c.sndT = 1.5; const p = Walk.p; if (Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) < 900 && !(Walk.ride && Walk.ride.car === c && Walk.tpOn && !Walk.tpOn())) Sfx.play('jet', c); }
  },
  // the propellers of a turboprop (their parts spin by the roll of the model, see AIRC): they spin up and down with the engines
  props(c, dt, on) { if (!this.ty(c).prop) return; c.prw += ((on ? 26 : 0) - c.prw) * Math.min(1, dt * (on ? .7 : .35)); c.pr = (c.pr + c.prw * dt) % (TAU * 64); c.roll = c.pr; },
  // ---- a point of the plane model (voxels) in the world, with its pitch and bank: the same matrix Town.draw builds ----
  pt(c, mx, my, mz, o) {
    const s = c.it.model.size, hx = s[0] / 2, hz = s[2] / 2, cs = Math.cos(c.yaw) * .25, sn = Math.sin(c.yaw) * .25, t = c.tilt || 0, tc = Math.cos(t), ts = Math.sin(t), y = c.y + (c.jy || 0);
    let X0 = cs, X1 = 0, X2 = -sn, Y0 = sn * ts, Y1 = .25 * tc, Y2 = cs * ts, ox, oy, oz; const Z0 = sn * tc, Z1 = -.25 * ts, Z2 = cs * tc;
    if (c.bank) {
      const bc = Math.cos(c.bank), bs = Math.sin(c.bank), py = c.bp || 0, y0 = Y0, y1 = Y1, y2 = Y2, x0 = X0, x2 = X2;
      X0 = x0 * bc + y0 * bs; X1 = y1 * bs; X2 = x2 * bc + y2 * bs; Y0 = y0 * bc - x0 * bs; Y1 = y1 * bc; Y2 = y2 * bc - x2 * bs;
      ox = c.x + y0 * py - (X0 * hx + Y0 * py + Z0 * hz); oy = y + y1 * py - (X1 * hx + Y1 * py + Z1 * hz); oz = c.z + y2 * py - (X2 * hx + Y2 * py + Z2 * hz);
    } else { ox = c.x - (X0 * hx + Z0 * hz); oy = y - Z1 * hz; oz = c.z - (X2 * hx + Z2 * hz); }
    o[0] = X0 * mx + Y0 * my + Z0 * mz + ox; o[1] = X1 * mx + Y1 * my + Z1 * mz + oy; o[2] = X2 * mx + Y2 * my + Z2 * mz + oz; return o;
  },
  // where the player's feet go in seat n (so that the eyes are where a seated person's are)
  eye(u, n) { const st = u.veh.seats[n], q = this.pt(u, u.it.model.size[0] / 2 + st[0], u.veh.hip + (n < 2 ? 22 : 17), st[1], PLANE_EYE); return [q[0], q[1] - EYE, q[2]]; },   // the pilots sit high: the eye in the middle of the windscreen
  // the crew and the passengers sit in the cabin as it pitches and banks (Town.draw)
  seatOf(c, o) { const s = c.it.model.size, q = this.pt(c, s[0] / 2 + o.sx * 4, o.sy * 4, s[2] / 2 + o.sz * 4, PLANE_EYE); o.x = q[0]; o.y = q[1]; o.z = q[2]; o.yaw = c.yaw + (o.ry || 0); o.tilt = c.tilt || 0; o.bank = c.bank || 0; o.bp = 0; },
  seatName(n, c) { const L = (c && this.ty(c).let) || PLANE_LET; return n < 2 ? '' : (Math.floor((n - 2) / L.length) + 1) + L[(n - 2) % L.length]; },
  // the clock time s seconds from now (the day runs 7:00 → 21:00 in DAY_S, the night 21:00 → 7:00 in NIGHT_S)
  hhmm(s) { const k = (((Walk.dayT || 0) + s) % CYC_S + CYC_S) % CYC_S; return Ferry.hhmm(k < DAY_S ? 7 + 14 * k / DAY_S : 21 + 10 * (k - DAY_S) / NIGHT_S); },

  // ---- the passenger ----
  // the player stands in front of the check-in desks (the town side)
  atDesk(T, p) {
    if (Walk.ride || this.go) return null; const D = Air.dat(T, p.x, p.z); if (D) { const [u, v] = Air.uv(D, p.x, p.z); return Math.abs(u) <= 9 && v >= DOCK_SH + 1 && v <= DOCK_SH + 8 && Math.abs(p.y - D.y - D.ky - 1) <= 3 ? D : null; }   // at the window of the dock's kiosk
    const A = Air.at(T, p.x, p.z); if (!A || Math.abs(p.y - A.y) > 3) return null;
    const [u, v] = Air.uv(A, p.x, p.z), a = Math.abs(u); return v >= AIR_TV + 30.5 && v <= AIR_TV + 40 && a >= 8 && a <= 68 ? A : null;
  },
  btn() { return this.desk && !Walk.ride && !this.go ? `<button class="btn go" data-act="board">${tr('🎫 Билеты', '🎫 Tickets')}</button>` : ''; },

  // ---- the departures board and the tickets ----
  // The network around the airport the player is in: its own routes and the routes of the airports they lead to (one transfer), found a
  // few at a time while the player is at the airport, like scan (an airport or a route takes tens of milliseconds the first time).
  grow(T, A) {
    const N = this.nw && this.nw.A === A ? this.nw : (this.nw = { A, q: [[A, 0]], E: new Map(), seen: new Set([A.key]), done: false });
    let budget = 1;
    while (N.q.length) {
      const [X, d] = N.q[0];
      for (let k = 0; k < 4; k++) {
        if (N.E.has(X.key * 4 + k)) continue;
        if (!Air.known(T, X, k) && (budget-- <= 0 || !Air.step(T, X, k))) return;
        const R = Air.route(T, X, k); N.E.set(X.key * 4 + k, R);
        if (R && d < 1) { const Y = R.A === X ? R.B : R.A; if (!N.seen.has(Y.key)) { N.seen.add(Y.key); N.q.push([Y, d + 1]); } }
      }
      N.q.shift();
    }
    N.done = true;
  },
  // the routes out of airport X that the network knows
  outs(X) { const N = this.nw, o = []; if (N) for (let k = 0; k < 4; k++) { const R = N.E.get(X.key * 4 + k); if (R) o.push(R); } return o; },
  // The quickest way from A at clock second S to every airport of the network, straight or with one transfer: { to, legs: [{ R, i, X, Y,
  // dep (the second the doors close at X), arr (the second it stands at Y) }] } by the arrival. The player needs PLANE_GO seconds to walk
  // from the hall to a plane, and PLANE_XFER from one stand to another.
  plan(A, S, first) {
    const best = new Map(), leg = (R, X, t) => { let L = null; for (let i = 0; i < 2; i++) { const dep = Air.dep(R, i, X, t), Y = R.A === X ? R.B : R.A, arr = dep + (X === R.A ? R.ab.dur : R.ba.dur); if (!L || arr < L.arr) L = { R, i, X, Y, dep, arr }; } return L; };
    const put = legs => { const Y = legs[legs.length - 1].Y, b = best.get(Y.key); if (Y !== A && (!b || legs[legs.length - 1].arr < b.legs[b.legs.length - 1].arr - .01)) best.set(Y.key, { to: Y, legs }); };
    for (const R of this.outs(A)) { const L1 = leg(R, A, S + (first || PLANE_GO)); put([L1]); for (const R2 of this.outs(L1.Y)) if (R2 !== R) put([L1, leg(R2, L1.Y, L1.arr + PLANE_XFER)]); }
    return [...best.values()].sort((a, b) => a.legs[a.legs.length - 1].arr - b.legs[b.legs.length - 1].arr);
  },
  // the stand (u) of route R at airport X, and its gate number
  stand(R, X) { return AIR_ST[R.A === X ? R.k : (R.k + 2) % 4]; },
  gate(R, X) { return (R.A === X ? R.k : (R.k + 2) % 4) + 1; },
  gl(R, X) { const n = this.gate(R, X); return X.dock ? tr('причал {0}', 'pier {0}', n) : tr('выход {0}', 'gate {0}', n); },   // a dock's moorings are its piers
  // the board: tap Tickets at a check-in desk
  board() {
    const T = this.T(), p = Walk.p, A = T && this.atDesk(T, p); if (!A) return;
    Sfx.play('ui'); this.grow(T, A); this.bdA = A; this.bdT = 0; this.show();
  },
  show() {
    const A = this.bdA; if (!A) return;
    if (!this.bd || !this.bd.isConnected) {
      const e = this.bd = el('<div id="fly"></div>'); (Walk.hud || $('#ui')).appendChild(e);
      for (const ev of ['pointerdown', 'pointerup', 'pointercancel', 'click']) e.addEventListener(ev, x => { x.stopPropagation(); if (ev !== 'click') return; const b = x.target.closest('[data-fly]'); if (b) this.pick(b.dataset.fly); });
    }
    const S = this.clock(), L = this.plan(A, S), K = this.tk, N = this.nw, st = q => { const d = q.dep - S; return d <= AIR_GATE ? `<b class="yb">${tr('посадка', 'boarding')}</b>` : `<i>${tr('посадка в {0}', 'boards {0}', this.hhmm(d - AIR_GATE))}</i>`; };
    const row = (f, j) => {
      const a = f.legs[0], z = f.legs[f.legs.length - 1], mine = K && K.d === f.to;
      const via = f.legs.length > 1 ? ' <i>' + tr('через {0}', 'via {0}', esc(a.Y.name)) + '</i>' : '';
      return `<div class="yr${mine ? ' mine' : ''}" data-fly="${j}"><span class="yt">${this.hhmm(a.dep - S)}</span> ${AIR_K[a.R.ty].emo} <span class="yn">${Air.fno(a.R, a.i, A)}</span> <b>${esc(f.to.name)}</b>${via}<div class="ys">${this.gl(a.R, A)} · ${st(a)} · ${tr('прилёт {0}', 'arrives {0}', this.hhmm(z.arr - S))}</div></div>`;
    };
    this.bdL = L;
    this.bd.innerHTML = `<div class="yh"><b>${A.dock ? '🛩️ ' + tr('Гидросамолёты', 'Seaplanes') : '🛫 ' + tr('Вылеты', 'Departures')} · ${esc(A.name)}</b><span class="yc">${this.hhmm(0)}</span><button class="xb" data-fly="x"><i class="xx"></i></button></div>`
      + (K ? `<div class="yk">🎫 ${tr('Ваш билет: {0}', 'Your ticket: {0}', esc(K.d.name))}${K.legs.length > 1 ? ' ' + tr('через {0}', 'via {0}', esc(K.legs[0].Y.name)) : ''}</div>` : '')
      + (L.length ? L.map(row).join('') : `<div class="ys">${A.dock ? tr('Отсюда пока никуда не летают: на берегах вокруг нет гидропортов', 'No flights from here yet: there are no seaplane docks on the shores around') : tr('Отсюда пока никуда не летают: в соседних краях нет аэропортов', 'No flights from here yet: there are no airports in the lands around')}</div>`)
      + (N && !N.done ? `<div class="ys">⏳ ${tr('ищем рейсы с пересадкой…', 'looking up connecting flights…')}</div>` : '')
      + `<div class="ys">${tr('Нажмите рейс, чтобы купить билет. Посадка начнётся сама, ждите в зале', 'Tap a flight to buy a ticket. Boarding starts by itself, wait in the hall')}</div>`;
    this.bd.classList.remove('hidden');
  },
  hide() { this.bdA = null; if (this.bd) this.bd.classList.add('hidden'); },
  pick(j) {
    if (j === 'x') return this.hide();
    const f = this.bdL && this.bdL[+j]; if (!f) return; Sfx.play('ui');
    this.tk = { d: f.to, legs: f.legs, k: 0, called: 0 };
    const a = f.legs[0], S = this.clock();
    toast(tr('🎫 Билет до {0}: рейс {1}, {2}, посадка в {3}', '🎫 A ticket to {0}: flight {1}, {2}, boarding at {3}', f.to.name, Air.fno(a.R, a.i, a.X), this.gl(a.R, a.X), this.hhmm(Math.max(0, a.dep - AIR_GATE - S))), 5200);
    this.show();
  },
  // the ticket: when the boarding of its flight opens and the player is in the terminal (or at its door), they are led to the plane; a flight
  // missed is rebooked onto the next one from the same airport; at a transfer the next flight is looked up again (ticket ↔ the timetable)
  tick(T, p, S) {
    const K = this.tk; if (!K || this.go || this.fl) return;
    if (!K.legs.length) { if (K.at && this.port(T, p) === K.at) this.rebook(K.at, S); return; }   // after a reload or a transfer the next flight is not known yet
    let L = K.legs[K.k]; const A = this.port(T, p), here = A === L.X && this.hall(A, p);
    if (S > L.dep - (here ? this.walkT(L, p) : 0)) {   // too late for this one
      if (A !== L.X) { this.tk = null; return toast(tr('🛫 Рейс {0} улетел без вас', '🛫 Flight {0} left without you', Air.fno(L.R, L.i, L.X)), 4000); }
      if (!this.rebook(L.X, S)) return; L = this.tk.legs[0];
    }
    if (S < L.dep - AIR_GATE) return;
    if (!here) { if (!K.called) { K.called = 1; toast(tr('🎫 Идёт посадка на рейс {0} в {1}: {2}', '🎫 Flight {0} to {1} is boarding: {2}', Air.fno(L.R, L.i, L.X), L.Y.name, this.gl(L.R, L.X)), 4200); } return; }
    this.lead(L, p);
  },
  // the network's best way from X to the ticket's destination now (a transfer, a missed flight); false when there is none
  rebook(X, S) {
    const T = this.T(); if (T) this.grow(T, X);
    const K = this.tk, f = this.nw && this.nw.A === X ? this.plan(X, S, 1).find(q => q.to === K.d) : null;
    if (!f) { if (this.nw && this.nw.A === X && this.nw.done) { this.tk = null; toast(tr('🛫 Отсюда до {0} сегодня не долететь', '🛫 No way to {0} from here today', K.d.name), 4000); } else this.tk = { d: K.d, legs: [], k: 0, at: X }; return false; }
    this.tk = { d: K.d, legs: f.legs, k: 0, called: 0 }; return true;
  },
  // in the terminal building of airport A (the hall, the desks, the doors)
  hall(A, p) { const [u, v] = Air.uv(A, p.x, p.z); return A.dock ? Math.abs(u) <= AIR_ST[3] + 40 && v >= DOCK_SH - 1 && v <= DOCK_SH + 24 && Math.abs(p.y - A.y - DOCK_DY) < 5 : Math.abs(u) <= AIR_TU + 4 && v >= AIR_TV - 8 && v <= AIR_TV + 56 && Math.abs(p.y - A.y) < 4; },   // a dock: the boardwalk and the kiosk
  // seconds the walk from here to the farthest row of the plane of leg L takes
  walkT(L, p) { const P = this.path(L.X, this.stand(L.R, L.X), p, null, 2); return P.reduce((s, q, i) => i ? s + Math.hypot(q[0] - P[i - 1][0], q[2] - P[i - 1][2]) : 0, 0) / PLANE_WALK + 4; },
  // to the plane of leg L: a free seat, by the window when there is one, then the walk
  lead(L, p) {
    const key = L.R.id * 2 + L.i; let c = this.live.get(key);
    if (!c || Town.cars.indexOf(c) < 0) { const q = Air.when(L.R, L.i, this.clock()); c = this.make(L.R, L.i, Air.pose(q.p, q.t, this.o)); if (!c) return; this.live.set(key, c); }
    const free = []; for (let j = 2; j < c.veh.seats.length; j++) if (!c.occ[j]) free.push(j);
    if (!free.length) { toast(tr('✈️ На этот рейс мест нет, ждём следующий', '✈️ This flight is full, the next one then'), 3000); this.tk.legs[this.tk.k] = Object.assign({}, L, { dep: L.dep + L.R.P / 2 }); return; }
    const win = free.filter(j => (j - 2) % ((this.ty(c).let || PLANE_LET).length) < 2), pool = win.length ? win : free;
    const seat = pool[Math.floor(Sim.rnd(this.w ? this.w.seed : 1, 'air:' + key, Math.floor(this.clock()), 0) * pool.length)];
    c.occ[seat] = 'held'; this.hide();
    this.go = { c, seat, P: this.path(L.X, this.stand(L.R, L.X), p, c, seat), i: 1, k: 'in', A: L.X };
    toast(tr('✈️ Рейс {0} в {1}, место {2}. Проходите к самолёту!', '✈️ Flight {0} to {1}, seat {2}. This way to the plane, please!', Air.fno(L.R, L.i, L.X), L.Y.name, this.seatName(seat, c)), 4200);
    Walk.refreshActs();
  },
  // The way from the desk through the hall, out of the gate door, across the apron, up the stairs, in at the front door of the plane at
  // stand uk and along the aisle to the row of seat n. At a stand the plane looks at the terminal (+v) with its door side towards +u: a
  // place x voxels to the side of the model's middle and z along it is at u = uk − x / 4, v = AIR_SV + (z − PLANE.D / 2) / 4.
  row(c, n) { const K = c ? this.ty(c) : PLANE_TY.jet; return AIR_K[c && c.R ? c.R.ty : 'jet'].sv + (TOWN_VEH[K.id].seats[n][1] - K.P.D / 2) / 4; },
  // At a dock: along the finger pier to the door, a step onto the float, up its ladder and in.
  stairs(A, uk, at, down) {
    const D = A.dock ? DOCK_DOOR : AIR_DOOR, F = A.dock ? DOCK_FL : AIR_FL, q = A.dock ? [[uk + 24, D, DOCK_DY], [uk + 17, D, DOCK_FT], [uk + 11, D, DOCK_FT], [uk + 10, D, F], [uk + 7, D, F], [uk, D, F]] : [[uk + 36, D, 0], [uk + 33, D, 0], [uk + 13, D, F - 1], [uk + 11, D, F], [uk + 9, D, F], [uk, D, F]];
    for (const [u, v, dy] of down ? q.reverse() : q) at(u, v, dy);
  },
  path(A, uk, p, c, n) {
    const y = A.y, P = [[p.x, p.y, p.z]], at = (u, v, dy) => { const q = Air.xz(A, u, v); P.push([q[0], y + (dy || 0), q[1]]); }, TV = AIR_TV;
    if (A.dock) { at(0, DOCK_SH + 4, DOCK_DY); at(uk + 24, DOCK_SH + 4, DOCK_DY); this.stairs(A, uk, at); at(uk, this.row(c, n), DOCK_FL); return P; }   // along the boardwalk to the pier of the mooring
    P[0][1] = y; at(0, TV + 33); at(0, TV + 5); at(uk + 23, TV + 5); at(uk + 23, TV - 6); this.stairs(A, uk, at); at(uk, this.row(c, n), AIR_FL);
    return P;
  },
  // between the desk and the plane the player is led along the points (Walk.lead: the one led walk); at the end of the way in, the seat
  // (Drive.enter)
  onWay(dt, p) {
    const G = this.go, c = G.c; if (Town.cars.indexOf(c) < 0) { if (c.occ[G.seat] === 'held') c.occ[G.seat] = null; this.go = null; return; }
    if (!Walk.lead(G, PLANE_WALK, dt)) return;
    this.go = null;
    if (G.k === 'in') {
      if (c.occ[G.seat] === 'held') c.occ[G.seat] = null; const yaw = c.yaw; Drive.enter({ u: c, n: G.seat, now: 1 }); p.yaw = yaw; p.pitch = 0;
      this.fl = { c, seat: G.seat, to: c.q && c.q.to, st: 'gate' };
      toast(tr('🧳 Вы на месте {0}. Пристегните ремни, скоро вылет', '🧳 You are in seat {0}. Fasten your seat belt, we leave soon', this.seatName(G.seat, c)), 3600);
    } else if (!G.xfer) toast(tr('✈️ Добро пожаловать в {0}!', '✈️ Welcome to {0}!', G.A.name), 3200);
    Walk.refreshActs();
  },
  // on board: what the captain says on the way, and getting off at the other end
  trip(S) {
    const F = this.fl; if (!F) return; const u = Walk.ride, c = F.c;
    if (!u || u.car !== c) { this.fl = null; return; }
    const q = c.q || Air.when(c.R, c.i, S), p = q.p, st = q.gate ? (q.gate === F.to ? 'in' : 'gate') : q.t < p.tRoll ? 'taxi' : q.t < p.tOff ? 'roll' : q.t < p.tTd - Math.min(40, (p.tTd - p.tOff) / 2) ? 'air' : q.t < p.tTd ? 'down' : 'land';
    if (st === F.st) return; const was = F.st; F.st = st; const who = tr('Капитан', 'Captain') + ': ';
    if (st === 'taxi') toast('✈️ ' + who + tr('рейс в {0}, выруливаем на полосу', 'flight to {0}, taxiing to the runway', F.to.name), 3000);
    else if (st === 'roll') { toast('✈️ ' + who + tr('экипаж, взлетаем!', 'cabin crew, take-off!'), 2400); Sfx.play('jet', c); }
    else if (st === 'air') toast('☁️ ' + who + tr('набираем высоту, в пути {0} мин', 'climbing now, {0} minutes to go', Math.max(1, Math.round((q.p.tTd - q.t) * 840 / DAY_S))), 3200);   // game minutes: the day of 14 hours lasts DAY_S
    else if (st === 'down') toast('🛬 ' + who + tr('снижаемся к {0}, пристегните ремни', 'descending to {0}, fasten your seat belts', F.to.name), 3200);
    else if (st === 'land' && was === 'down') toast('🛬 ' + tr('Касание! Добро пожаловать в {0}', 'Touchdown! Welcome to {0}', F.to.name), 2600);
    else if (st === 'in') this.off();
  },
  // at the stand of the destination: out of the door, down the stairs, through the hall to the town side of the terminal
  // (with a ticket further on: a transfer, into the hall to wait for the next flight)
  off() {
    const F = this.fl, c = F.c, A = F.to, p = Walk.p; this.fl = null; if (!A) return;
    const K = this.tk, on = K && K.d !== A;
    if (K && !on) this.tk = null;
    const uk = this.stand(c.R, A), y = A.y, P = [], at = (u, v, dy) => { const q = Air.xz(A, u, v); P.push([q[0], y + (dy || 0), q[1]]); }, TV = AIR_TV;
    const W = A.dock, FL = W ? DOCK_FL : AIR_FL, H = DOCK_SH + 4, dy = W ? DOCK_DY : 0;
    at(uk, this.row(c, Math.max(2, Walk.seat)), FL); Drive.leave(Walk.ride, Walk.seat, P[0]);
    this.stairs(A, uk, at, 1); if (W) at(uk + 24, H, dy); else { at(uk + 23, TV - 6); at(uk + 23, TV + 5); }
    if (on) { if (W) at(uk + 14, H, dy); else at(uk + 23, TV + 12); if (this.rebook(A, this.clock())) { const L = this.tk.legs[0]; toast(tr('🔁 Пересадка: рейс {0} в {1}, {2}, посадка в {3}', '🔁 Transfer: flight {0} to {1}, {2}, boarding at {3}', Air.fno(L.R, L.i, A), L.Y.name, this.gl(L.R, A), this.hhmm(Math.max(0, L.dep - AIR_GATE - this.clock()))), 5200); } }
    else if (W) { at(0, H, dy); at(0, DOCK_SH + 2, dy); } else { at(0, TV + 5); at(0, TV + 40); }
    p.yaw = Air.yaw(A, 1, 0); this.go = { c, seat: -1, P, i: 1, k: 'out', A, xfer: on }; Walk.refreshActs();
  },
  // the Get out button in a plane of the timetable: only at the gate
  exit() {
    const F = this.fl, c = Walk.ride && Walk.ride.car; if (!c || c.mode !== 'air') return false;
    const q = c.q; if (q && q.gate) { if (F && q.gate === F.to) this.off(); else { this.fl = null; Drive.exit(true); } return true; }
    toast(tr('🛫 Двери откроются после посадки', '🛫 The doors open after landing'), 2200); return true;
  },
  // after a reload: back into the seat of the same flight
  rejoin() {
    const r = this.pend, T = this.T(), A = this.readySite(r.w, T, r.a, r.b); if (A === undefined) return;
    if (!A) { this.pend = null; return; }
    const R = Air.route(T, A, r.k); if (!R) { this.pend = null; return; } const c = this.live.get(R.id * 2 + r.i); if (!c) return;
    this.pend = null; if (c.occ[r.s] && c.occ[r.s] !== 'you') { const o = c.occ[r.s], i = c.crew.indexOf(o); if (i >= 0) c.crew.splice(i, 1); Town.vacate(c, o); }
    const p = Walk.p, yaw = p.yaw, pitch = p.pitch; Drive.enter({ u: c, n: r.s, now: 1 }); p.yaw = yaw; p.pitch = pitch;
    this.fl = { c, seat: r.s, to: r.to ? this.readySite(r.w, T, r.ta, r.tb) || null : null, st: '' }; if (!this.fl.to) this.fl.to = c.q && c.q.to;
    if (r.dx != null) { const D = this.readySite(r.w, T, r.dx, r.dz); if (D) this.tk = { d: D, legs: [], k: 0, at: null }; }   // flying on a ticket further on
  },
  isPlane(c) { return !!(c && Veh.body(c) === 'wing' && !Veh.has(c, 'solo')); },
  // the Walk hint while flying: where to, height and speed
  hint() {
    const u = Walk.ride, c = u && u.car; if (!this.isPlane(c) || !Drive.sit) return '';
    const g = c.gy == null ? c.y : c.gy, km = Math.round(Math.abs(c.v) / 5 * 3.6), m = Math.max(0, Math.round((c.y - g) / 5));
    if (c.mode === 'air') { const to = this.fl && this.fl.to; return '✈️ ' + (to ? tr('Рейс в {0}', 'Flight to {0}', to.name) + ' · ' : '') + tr('{0} км/ч · {1} м', '{0} km/h · {1} m', km, Math.round((c.y - LG) / 5)); }
    return '✈️ ' + tr('{0} км/ч · {1} м · тяга {2}%', '{0} km/h · {1} m · power {2}%', km, m, Math.round((c.pw || 0) * 100));
  },

  // ---- the pilot: a plane parked by the hangar of every airport near the player ----
  parked(T, p) {
    const rx = Math.floor(p.x / AIR_G), rz = Math.floor(p.z / AIR_G), M = T._air;
    for (const [k, c] of this.park) if (Town.cars.indexOf(c) < 0 || !c.loose && Math.hypot(c.x - p.x, c.z - p.z) > 1000 && Walk.ride !== c) { const i = Town.cars.indexOf(c); if (i >= 0 && !c.loose) Town.cars.splice(i, 1); this.park.delete(k); }
    if (this.ownRow && Town.ready() && Lib.warm(Town.it('plane'))) { const r = this.ownRow; this.ownRow = null; const c = this.mine(r.x, r.y, r.z, r.yaw, null); if (c) { c.loose = 1; this.own = c; if (r.you) { const yaw = p.yaw, pitch = p.pitch; Drive.enter({ u: c, n: 0, now: 1 }); p.yaw = yaw; p.pitch = pitch; } } }
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const key = Air.key(rx + dx, rz + dz); if (!M || !M.has(key)) continue; const A = M.get(key); if (!A || this.park.has(key)) continue;
      const [x, z] = Air.xz(A, AIR_PU, AIR_PV); if (Math.hypot(x - p.x, z - p.z) > 800) continue;
      if (this.own && Town.cars.indexOf(this.own) >= 0 && Math.hypot(this.own.x - x, this.own.z - z) < 60) continue;   // the player's own plane stands there
      if (!Lib.warm(Town.it('plane'))) continue;
      const c = this.mine(x, A.y, z, Air.yaw(A, 0, -1), A); if (c) this.park.set(key, c);
    }
  },
  mine(x, y, z, yaw, A) {
    const it = Town.it('plane'); if (!it) return null; const sl = it.meta.slots.map(s => [s[1], s[2]]); sl[2][0] = '#e8eaee'; sl[3][0] = '#2a8f4a'; sl[6][0] = '#2a8f4a';
    const u = Town.unit('plane', sl, x, z, yaw); if (!u) return null;
    Object.assign(u, { units: [u], car: u, kind: 'plane', edge: true, vmax: 300, v: 0, vy: 0, pw: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, mode: 'park', dir: 1, tilt: 0, bank: 0, bp: PLANE.c, y, seed: 77, empty: true, far: PLANE_VIS, air: 0, sndT: 0, home: A });
    return Spawn.place(u, 'must');
  },
  // one step of a plane flown by the player (or left to itself: it rolls to a stop on the ground, glides down in the air)
  fly(c, dt, p) {
    const you = c.mode === 'you', w = Walk.w, k = Walk.keys; let thr = 0, st = 0, up = 0, look = 0;
    if (you) { st = Drive.in[0]; thr = Drive.in[1]; up = (k.hold_up || k.Space ? 1 : 0) - (k.hold_down || k.ShiftLeft ? 1 : 0); c.loose = 1; if (this.own !== c) { if (this.own && this.own !== c && Town.cars.indexOf(this.own) >= 0 && Walk.ride !== this.own) Town.cars.splice(Town.cars.indexOf(this.own), 1); this.own = c; for (const [key, q] of this.park) if (q === c) this.park.delete(key); } }
    if (Drive.halt) { thr = -1; st = 0; }
    // the power lever: forward opens it, back closes it (and brakes on the ground)
    if (thr > .2) c.pw = Math.min(1, c.pw + dt * .6); else if (thr < -.2) c.pw = Math.max(0, c.pw - dt * .8);
    const g = Ground.under(c.x, c.z, c.y); c.gy = g;
    if (!c.air) {
      // on the ground: the engines pull, the brakes and the rolling hold back, the nose wheel steers
      const pull = c.pw * 34 - (thr < -.2 ? 45 : 2 + Math.abs(c.v) * .02); c.v = Math.max(0, c.v + pull * dt); if (!you && c.v < 2) c.v = Math.max(0, c.v - 10 * dt);
      c.yaw += -st * 1.1 * clamp(c.v / 12, 0, 1) / (1 + c.v / 60) * dt;
      // rotation: fast enough and the nose pulled up (🔼, or looking up with the joystick forward) and it flies
      const want = up > 0 || thr > .2 && p.pitch > .15; if (you && c.v > 115 && want) { c.air = 1; c.vy = 8; c.toT = 6; toast(tr('🛫 Взлетели! Смотри куда лететь, 🔽 вниз, назад сбросить тягу', '🛫 Airborne! Look where to fly, 🔽 to go down, back to cut the power'), 3200); }
      c.tilt += ((want && c.v > 90 ? -.12 : 0) - c.tilt) * Math.min(1, dt * 3); c.bank += (0 - c.bank) * Math.min(1, dt * 4);
    } else {
      // in the air: the speed follows the power, the plane turns and climbs towards the gaze while the joystick is pushed forward
      c.v += ((70 + c.pw * 230) - c.v) * Math.min(1, dt * .35);
      if (you && thr > .2 && !Drive.tr) { const a = _wrap(p.yaw - c.yaw); look = clamp(a * 1.4, -.7, .7); }
      const yr = -st * .7 + look; c.yaw += yr * dt; if (you && Drive.yaw0 != null) Drive.yaw0 += look * dt;
      let gam = c.v < 90 ? -.3 : clamp((up ? up * .3 : thr > .2 ? p.pitch * .8 : 0), -.35, .35);
      if (c.toT > 0) { c.toT -= dt; if (up >= 0 && c.v >= 90) gam = Math.max(gam, .2); }   // the climb-out after the take-off goes by itself unless 🔽 is held
      c.vy += (c.v * Math.sin(gam) - c.vy) * Math.min(1, dt * 1.5);
      c.bank += (clamp(Math.atan(c.v * yr / 49), -.6, .6) - c.bank) * Math.min(1, dt * 2.5);
      c.tilt += (-(Math.atan2(c.vy, Math.max(30, c.v)) + .05) - c.tilt) * Math.min(1, dt * 3);
    }
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let nx = c.x + fx * c.v * dt, nz = c.z + fz * c.v * dt, ny = c.air ? Math.min(LG + 560, c.y + c.vy * dt) : c.y;
    // something solid at the nose or a wing tip: it stops dead (in the air it drops)
    const hit = (a, b, h) => { const x = Math.floor(nx + fx * a + fz * b), z = Math.floor(nz + fz * a - fx * b); return Town.loaded(x, z) && w.solid(x, Math.floor(ny + h), z); };
    if (c.v > 3 && (hit(c.len / 2, 0, 10) || hit(-2, c.wid / 2 - 1, 10) || hit(-2, -c.wid / 2 + 1, 10))) { nx = c.x; nz = c.z; if (c.v > 30) { Sfx.play('crash', c); c.shake = 1; toast(tr('💥 Самолёт во что-то врезался', '💥 The plane hit something'), 2400); } c.v = 0; if (c.air) c.vy = Math.min(c.vy, -20); c.pw = 0; }
    const g2 = Ground.under(nx, nz, Math.max(ny, c.y));
    if (c.air && ny <= g2) {   // touchdown
      // soft only on level ground (a runway, a field) — not on treetops or roofs: the ground under the nose, the tail and the wing tips agrees
      const flat = [[c.len / 2 - 3, 0], [3 - c.len / 2, 0], [0, c.wid / 2 - 2], [0, 2 - c.wid / 2]].every(([a, b]) => Math.abs(Ground.under(nx + fx * a + fz * b, nz + fz * a - fx * b, g2 + 4) - g2) <= 2);
      const hard = c.vy < -24 || Math.abs(c.bank) > .35 || !flat; c.air = 0; ny = g2; c.vy = 0; c.bank = 0;
      if (hard) { c.v *= .3; c.shake = 1; Sfx.play('crash', c); toast(flat ? tr('💥 Жёсткая посадка! Снижайся плавнее и держи крылья ровно', '💥 A hard landing! Sink gently and keep the wings level') : tr('💥 Тут не сесть: нужна полоса или ровное поле', '💥 No place to land: it needs a runway or a level field'), 3200); }
      else if (you) toast(tr('🛬 Мягкая посадка! Назад — тормоза', '🛬 A soft landing! Back to brake'), 2400);
    } else if (!c.air) { if (g2 > ny + 3) { c.v = 0; nx = c.x; nz = c.z; } else if (g2 < ny - 3) { c.air = 1; c.vy = 0; } else ny = g2; }   // a step up stops it; a drop: it flies (or falls)
    c.x = nx; c.y = ny; c.z = nz; c.dist += c.v * dt; c.dir = fx < 0 ? -1 : 1;
    if (c.v > 25 && (c.sndT -= dt) <= 0) { c.sndT = 1.5; Sfx.play('jet', c); }
    Town.place(c, dt);
  },
};
// 'flight': the player sits in a plane of the timetable (a, b — the region of the airport that owns the route, k — its direction, i — which
// of its two planes, s — the seat; ta, tb — the region of the destination; w: 1 — the docks of the seaplanes). 'plane': the player's own plane where it was left.
Ent.reg('flight', { v: 1,
  save() { const F = Plane.fl, u = Walk.ride, K = Plane.tk; if (!F || Net.pk || !u || u.car !== F.c) return []; const R = F.c.R; return [{ a: R.A.rx, b: R.A.rz, k: R.k, i: F.c.i, s: Walk.seat, to: F.to ? 1 : 0, ta: F.to ? F.to.rx : 0, tb: F.to ? F.to.rz : 0, dx: K ? K.d.rx : null, dz: K ? K.d.rz : null, w: R.A.dock ? 1 : 0 }]; },
  load(rows) { Plane.pend = rows[0] || null; },
});
// 'ticket': a ticket held on the ground (waiting in a hall, or bought and walked away): the destination and the airport it flies from (w: 1 — docks)
Ent.reg('ticket', { v: 1,
  save() { const K = Plane.tk; if (!K || Plane.fl || Net.pk) return []; const X = K.legs.length ? K.legs[K.k].X : K.at; return [{ a: X ? X.rx : null, b: X ? X.rz : null, dx: K.d.rx, dz: K.d.rz, w: K.d.dock ? 1 : 0 }]; },
  load(rows) { Plane.tkRow = rows[0] || null; },
});
Ent.reg('plane', { v: 1, q: { x: 8, y: 8, z: 8, yaw: 40 },
  save() { const c = Plane.own; if (!c || Town.cars.indexOf(c) < 0 || Net.pk && Walk.ride && Walk.ride.car === c) return []; return [{ x: c.x, y: c.air ? Ground.under(c.x, c.z, c.y) : c.y, z: c.z, yaw: _ang(c.yaw), you: Walk.ride && Walk.ride.car === c && !c.air ? 1 : 0 }]; },
  load(rows) { Plane.ownRow = rows[0] || null; },
});
// ---- the lights: the field's (Air.lamps) and the planes' own, as the eye sees them (Flare, 57_flare.js) ----
const PLANE_L = { o: [0, 0, 0], q: [0, 0, 0], d: { dx: 0, dy: 0, dz: 1, cone: 1, day: .15 }, b: { per: 1, ph: 0, on: .1, day: .9 } };
Plane.lights = function (F, cam, t) {
  const T = this.T(), M = T && T._air, e = cam.eye; if (!M) return;
  const D = PLANE_L.d, B = PLANE_L.b;
  for (const A of M.values()) {
    if (!A || Math.hypot(A.x - e[0], A.z - e[2]) > 3200) continue;
    const L = Air.lamps(A), ux = A.dx, uz = A.dz;
    for (let i = 0; i < L.length; i += 8) {
      const x = L[i], y = L[i + 1], z = L[i + 2], k = L[i + 3], du = L[i + 4], a = L[i + 5], b = L[i + 6];
      if (k === 0) F.add(x, y, z, 1, .92, .75, .35);
      else if (k === 5) F.add(x, y, z, .25, .45, 1, .3);
      else if (k === 6) { D.cone = 0; D.day = 0; F.add(x, y, z, 1, .88, .66, 1.2, D); }
      else if (k === 7) { B.per = 2; B.on = .07; B.day = .3; B.ph = 0; F.add(x, y, z, 1, 1, .95, 1, B); B.ph = .5; F.add(x, y, z, .2, 1, .35, 1, B); }
      else {
        D.dx = du * ux; D.dy = 0; D.dz = du * uz; D.day = .15;
        if (k === 1) { D.dx = -D.dx; D.dz = -D.dz; D.cone = 1.3; const red = a < .1 || a < .3 && b; F.add(x, y, z, 1, red ? .16 : .97, red ? .1 : .9, .25, D); }   // seen by one rolling towards that end
        else if (k === 2) { D.cone = 1.4; F.add(x, y, z, .2, 1, .3, .4, D); D.dx = -D.dx; D.dz = -D.dz; F.add(x, y, z, 1, .12, .08, .4, D); }
        else if (k === 3) { D.cone = 1; F.add(x, y, z, 1, .93, .8, .4, D); if (a >= 0) { B.per = .5; B.on = .07; B.ph = -a / b; B.day = .5; F.add(x, y + .2, z, 1.4, 1.4, 1.5, .8, B); } }   // the flashers run to the runway twice a second
        else if (k === 4) { D.cone = 1; D.day = .7; const el = Math.atan2(e[1] - y, Math.hypot(e[0] - x, e[2] - z)), w = el > a; F.add(x, y, z, 1, w ? .95 : .12, w ? .9 : .08, .5, D); }
      }
    }
  }
  // the planes: red and green at the wing tips, white at the tail, the red beacons while the engines run, the white strobes from the runway on,
  // the landing lights from the take-off roll until high up and on the approach
  const o = PLANE_L.o;
  const pt = (c, x, y, z) => this.pt(c, x, y, z, o);
  const dir = (c, x, y, z, dx, dy, dz) => this.ldir(c, x, y, z, dx, dy, dz, D);
  for (const c of Town.cars) {
    if (!this.isPlane(c) || Math.hypot(c.x - e[0], c.z - e[2]) > 2600) continue;
    const own = c.mode !== 'air', run = own ? (c.pw || 0) > 0 || !!(Walk.ride && Walk.ride.car === c) : !(c.q && c.q.gate), alt = c.y - T.nat(c.x, c.z), fast = Math.abs(c.v || 0) > 25;
    const L = this.ty(c).lt, cx = c.it.model.size[0] / 2, [tx, ty, tz] = L.tip;
    D.day = .25;
    for (const sg of [1, -1]) { dir(c, cx + sg * tx, ty, tz, sg * .82, 0, .57); D.cone = .96; F.add(o[0], o[1], o[2], sg > 0 ? 1 : .15, sg > 0 ? .12 : 1, sg > 0 ? .08 : .35, .3, D); }
    dir(c, cx, L.tail[0], L.tail[1], 0, 0, -1); D.cone = 1.22; F.add(o[0], o[1], o[2], 1, 1, .95, .3, D);
    if (!run) continue;
    B.per = 1; B.on = .1; B.day = .6; L.bcn.forEach(([y, z], k) => { pt(c, cx, y, z); B.ph = k * .5; F.add(o[0], o[1], o[2], 1, .1, .06, .5, B); });
    if (alt > 3 || fast) {
      B.per = 1.2; B.on = .035; B.day = .9;
      for (const [x, y, z] of [[cx + tx + 1, ty + .5, tz - 1.5], [cx - tx - 1, ty + .5, tz - 1.5], ...L.strobe.map(([y, z]) => [cx, y, z])]) { pt(c, x, y, z); for (const ph of [0, -.12]) { B.ph = ph; F.add(o[0], o[1], o[2], 1.6, 1.6, 1.7, .6, B); } }
    }
    if (this.landing(c, alt)) {   // the landing lights in the wings, the taxi light on the nose gear (their beams on the ground: Plane.beams)
      D.day = .35; D.cone = .3;
      for (const sg of [1, -1]) { dir(c, cx + sg * L.land[0], L.land[1], L.land[2], 0, -.06, 1); F.add(o[0], o[1], o[2], 1.5, 1.45, 1.3, .7, D); }
      dir(c, cx, L.taxi[0], L.taxi[1], 0, -.1, 1); D.cone = .5; F.add(o[0], o[1], o[2], 1.2, 1.15, 1, .5, D);
    }
  }
};
// a point of the model and a direction from it, in the world: o = the point, D.dx/dy/dz = the unit direction (model voxels, as Plane.pt)
Plane.ldir = function (c, x, y, z, dx, dy, dz, D) {
  const o = PLANE_L.o, q = PLANE_L.q;
  this.pt(c, x + dx * 8, y + dy * 8, z + dz * 8, o); q[0] = o[0]; q[1] = o[1]; q[2] = o[2]; this.pt(c, x, y, z, o);
  const l = Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) || 1; D.dx = (q[0] - o[0]) / l; D.dy = (q[1] - o[1]) / l; D.dz = (q[2] - o[2]) / l;
};
// the landing lights burn from the take-off roll until high up, on the approach, and while rolling on the ground
Plane.landing = function (c, alt) { const v = Math.abs(c.v || 0); return v > 25 && alt < 400 || alt < 3 && v > 2; };
// the beams of the landing lights on the runway and the ground ahead (57_beam.js), in the dark: the list is built before the views,
// so they come from a Beam producer and not from the flares (those are drawn after the scene)
const PLANE_BD = { dx: 0, dy: 0, dz: 1 };
Plane.beams = function (cam) {
  if (Render.day > .8) return;
  const T = this.T(); if (!T || !T._air) return; const e = cam.eye, D = PLANE_BD, o = PLANE_L.o;
  for (const c of Town.cars) {
    if (!this.isPlane(c) || Math.hypot(c.x - e[0], c.z - e[2]) > 2600 || !this.landing(c, c.y - T.nat(c.x, c.z))) continue;
    const pri = Walk.ride && Walk.ride.car === c ? 2 : 1, L = this.ty(c).lt, cx = c.it.model.size[0] / 2;
    for (const sg of [1, -1]) { this.ldir(c, cx + sg * L.land[0], L.land[1], L.land[2], 0, -.06, 1, D); Beam.add(o[0], o[1], o[2], D.dx, D.dy, D.dz, 1.6, 1.52, 1.4, 260, .3, pri); }
    this.ldir(c, cx, L.taxi[0], L.taxi[1], 0, -.1, 1, D); Beam.add(o[0], o[1], o[2], D.dx, D.dy, D.dz, 1, .96, .88, 120, .5, pri);
  }
};
Flare.on('plane', (F, cam, t) => Plane.lights(F, cam, t));
Beam.on('plane', cam => Plane.beams(cam));

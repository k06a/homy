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
const PLANE_VIS = 2200, PLANE_WALK = 10, PLANE_EYE = [0, 0, 0];
const PLANE_LET = ['D', 'A', 'C', 'B'];   // the seats of a row in the order of TOWN_VEH.plane (x −24, 24, −12, 12); the model's +x is the left side, A by the left window
TOWN_EMO.plane = '✈️';
const Plane = {
  w: null, o: [0, 0, 0, 0, 0, 0, 0], live: new Map(), scanT: 0, rts: [], go: null, fl: null, pend: null, desk: 0, deskT: 0, park: new Map(), own: null, ownRow: null, hud: '',
  reset(w) { this.w = w; this.live = new Map(); this.scanT = 0; this.rts = []; this.go = null; this.fl = null; this.desk = 0; this.park = new Map(); this.own = null; this.hud = ''; },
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
    if (this.go) this.walk(dt, p);
    this.trip(S);
    if ((this.deskT -= dt) <= 0) { this.deskT = .2; const k = this.atDesk(T, p) ? 1 : 0; if (k !== this.desk) { this.desk = k; Walk.refreshActs(); } }
  },
  // the routes of the airports within a region of the player (a new region is worked out at most once a scan: it takes a few milliseconds)
  scan(T, p) {
    const rx = Math.floor(p.x / AIR_G), rz = Math.floor(p.z / AIR_G), M = T._air || (T._air = new Map()), out = new Set(); let budget = 1;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const key = Air.key(rx + dx, rz + dz); if (!M.has(key) && budget-- <= 0) continue;
      const A = Air.site(T, rx + dx, rz + dz); if (!A) continue;
      for (let k = 0; k < 4; k++) { const B = Air.key(A.rx + AIR_DIR[k][0], A.rz + AIR_DIR[k][1]); if (!M.has(B) && budget-- <= 0) continue; const R = Air.route(T, A, k); if (R) out.add(R); }
    }
    this.rts = [...out];
  },
  // the colours of a route: the tail and the stripe of its airline
  livery(R) {
    const L = [['#3a5fa8', '#d8443c'], ['#c8202a', '#1d2a55'], ['#1f8a5b', '#f2c230'], ['#f28c28', '#3a3a40'], ['#5b3fa8', '#36c2d8'], ['#0f6e8c', '#e8e2d2'], ['#b8202a', '#f4f1ea']][Math.floor(hash2(R.A.rx * 3 + R.k, R.A.rz, 4471) * 7)];
    const it = Town.it('plane'); if (!it) return null; const sl = it.meta.slots.map(s => [s[1], s[2]]); sl[2][0] = L[0]; sl[3][0] = L[1]; sl[6][0] = L[0]; return sl;
  },
  make(R, i, o) {
    const u = Town.unit('plane', this.livery(R), o[0], o[2], o[3]); if (!u) return null;
    Object.assign(u, { units: [u], car: u, kind: 'plane', edge: true, vmax: 300, v: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, mode: 'air', dir: 1, tilt: 0, bank: 0, bp: PLANE.c, y: o[1], seed: R.id * 2 + i, empty: false, R, i, far: PLANE_VIS + 400, sndT: 0 });
    this.crew(u, RNG((R.id * 2 + i) * 7919 + 17));
    Town.cars.push(u); this.step(u, 0); return u;
  },
  // the captain and the first officer; the passengers in about half of the seats
  crew(u, R) {
    Town.sit(u, 0, 'a', 1, 4, null, R); Town.sit(u, 1, 'a', 1, 4, null, R);
    const f = .35 + R() * .4; for (let j = 2; j < u.veh.seats.length; j++) if (R() < f) Town.sit(u, j, R.chance(.75) ? 'a' : R.chance(.5) ? 'o' : 'k', 1, 0, null, R);
  },
  // one step of a plane of the timetable (from Town.update)
  step(c, dt) {
    const q = Air.when(c.R, c.i, this.clock()), o = Air.pose(q.p, q.t, this.o);
    c.x = o[0]; c.y = o[1]; c.z = o[2]; c.yaw = o[3]; c.tilt = -o[4]; c.bank = o[5]; c.v = o[6]; c.dist += o[6] * dt; c.q = q;
    Town.place(c, dt);
    // the engines: a roar that grows with the speed, heard far away
    if (dt && c.v > 25 && (c.sndT -= dt) <= 0) { c.sndT = 1.5; const p = Walk.p; if (Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) < 900 && !(Walk.ride && Walk.ride.car === c && Walk.tpOn && !Walk.tpOn())) Sfx.play('jet', c); }
  },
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
  seatName(n) { return n < 2 ? '' : (Math.floor((n - 2) / 4) + 1) + PLANE_LET[(n - 2) % 4]; },
  // the clock time s seconds from now (the day runs 7:00 → 21:00 in DAY_S, the night 21:00 → 7:00 in NIGHT_S)
  hhmm(s) { const k = (((Walk.dayT || 0) + s) % CYC_S + CYC_S) % CYC_S; return Ferry.hhmm(k < DAY_S ? 7 + 14 * k / DAY_S : 21 + 10 * (k - DAY_S) / NIGHT_S); },

  // ---- the passenger ----
  // the player stands in front of the check-in desks (the town side)
  atDesk(T, p) {
    if (Walk.ride || this.go) return null; const A = Air.at(T, p.x, p.z); if (!A || Math.abs(p.y - A.y) > 3) return null;
    const [u, v] = Air.uv(A, p.x, p.z), a = Math.abs(u); return v >= AIR_TV + 30.5 && v <= AIR_TV + 40 && a >= 8 && a <= 68 ? A : null;
  },
  btn() { return this.desk && !Walk.ride && !this.go ? `<button class="btn go" data-act="board">${tr('✈️ Посадка', '✈️ Board')}</button>` : ''; },
  // the flights from airport A: [{ R, i, left (s until boarding closes; 0 — not boarding), next (s until boarding opens), to }]
  flights(T, A) {
    const S = this.clock(), out = [];
    for (let k = 0; k < 4; k++) { const R = Air.route(T, A, k); if (!R) continue; for (let i = 0; i < 2; i++) { const q = Air.when(R, i, S); out.push({ R, i, left: q.gate === A ? q.left : 0, next: Air.next(R, i, S, A), to: R.A === A ? R.B : R.A }); } }
    return out;
  },
  board() {
    const T = this.T(), p = Walk.p, A = T && this.atDesk(T, p); if (!A) return;
    const F = this.flights(T, A); Sfx.play('ui');
    if (!F.length) return toast(tr('✈️ Отсюда пока никуда не летают: в соседних краях нет аэропортов', '✈️ No flights from here yet: there are no airports in the lands around'), 4200);
    const stand = f => AIR_ST[f.R.A === A ? f.R.k : (f.R.k + 2) % 4], len = P => P.reduce((s, q, i) => i ? s + Math.hypot(q[0] - P[i - 1][0], q[2] - P[i - 1][2]) : 0, 0);
    const now = F.filter(f => f.left >= len(this.path(A, stand(f), p, 2)) / PLANE_WALK + 4).sort((a, b) => a.left - b.left)[0];   // a flight the player still reaches on foot (to the last row)
    if (!now) {
      const n = F.slice().sort((a, b) => a.next - b.next)[0];
      return toast(tr('✈️ Посадка на рейс в {0} откроется в {1}. Табло: {2}', '✈️ Boarding for {0} opens at {1}. Departures: {2}', n.to.name, this.hhmm(n.next), [...new Set(F.map(f => f.to.name))].join(', ')), 5200);
    }
    const key = now.R.id * 2 + now.i; let c = this.live.get(key);
    if (!c || Town.cars.indexOf(c) < 0) { const q = Air.when(now.R, now.i, this.clock()); c = this.make(now.R, now.i, Air.pose(q.p, q.t, this.o)); if (!c) return; this.live.set(key, c); }
    // a free seat, by the window when there is one
    const free = []; for (let j = 2; j < c.veh.seats.length; j++) if (!c.occ[j]) free.push(j);
    if (!free.length) return toast(tr('✈️ На этот рейс мест нет, ждём следующий', '✈️ This flight is full, the next one then'), 3000);
    const win = free.filter(j => (j - 2) % 4 < 2), seat = (win.length ? win : free)[Math.floor(Math.random() * (win.length ? win : free).length)];
    c.occ[seat] = 'held';
    this.go = { c, seat, P: this.path(A, stand(now), p, seat), i: 1, k: 'in', A };
    toast(tr('✈️ Рейс в {0}, место {1}. Проходите к самолёту!', '✈️ Flight to {0}, seat {1}. This way to the plane, please!', now.to.name, this.seatName(seat)), 4200);
    Walk.refreshActs();
  },
  // The way from the desk through the hall, out of the gate door, across the apron, up the stairs, in at the front door of the plane at
  // stand uk and along the aisle to the row of seat n. At a stand the plane looks at the terminal (+v) with its door side towards +u: a
  // place x voxels to the side of the model's middle and z along it is at u = uk − x / 4, v = AIR_SV + (z − PLANE.D / 2) / 4.
  row(n) { return AIR_SV + (TOWN_VEH.plane.seats[n][1] - PLANE.D / 2) / 4; },
  stairs(A, uk, at, down) {
    const D = AIR_DOOR, F = AIR_FL, q = [[uk + 36, D, 0], [uk + 33, D, 0], [uk + 13, D, F - 1], [uk + 11, D, F], [uk + 9, D, F], [uk, D, F]];
    for (const [u, v, dy] of down ? q.reverse() : q) at(u, v, dy);
  },
  path(A, uk, p, n) {
    const y = A.y, P = [[p.x, y, p.z]], at = (u, v, dy) => { const q = Air.xz(A, u, v); P.push([q[0], y + (dy || 0), q[1]]); }, TV = AIR_TV;
    at(0, TV + 33); at(0, TV + 5); at(uk + 23, TV + 5); at(uk + 23, TV - 6); this.stairs(A, uk, at); at(uk, this.row(n), AIR_FL);
    return P;
  },
  // the walk between the desk and the plane: the player is led along the points at a walking pace, looking ahead
  walk(dt, p) {
    const G = this.go, c = G.c; if (Town.cars.indexOf(c) < 0) { if (c.occ[G.seat] === 'held') c.occ[G.seat] = null; this.go = null; return; }
    let d = PLANE_WALK * dt;
    while (d > 0 && G.i < G.P.length) {
      const B = G.P[G.i], dx = B[0] - p.x, dz = B[2] - p.z, L = Math.hypot(dx, dz);
      if (L <= d) { p.x = B[0]; p.z = B[2]; p.y = B[1]; G.i++; d -= L; continue; }
      const A = G.P[G.i - 1], f = d / L; p.x += dx * f; p.z += dz * f; const tot = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1; p.y = A[1] + (B[1] - A[1]) * clamp(1 - Math.hypot(B[0] - p.x, B[2] - p.z) / tot, 0, 1);
      p.yaw += _wrap(Math.atan2(dx, dz) - p.yaw) * Math.min(1, dt * 5); p.pitch *= 1 - Math.min(1, dt * 3); d = 0;
    }
    p.vy = 0; p.ground = true; if (Walk.me) Walk.me.gait = 1;
    if (G.i < G.P.length) return;
    this.go = null;
    if (G.k === 'in') {
      if (c.occ[G.seat] === 'held') c.occ[G.seat] = null; const yaw = c.yaw; Drive.enter({ u: c, n: G.seat, now: 1 }); p.yaw = yaw; p.pitch = 0;
      this.fl = { c, seat: G.seat, to: c.q && c.q.to, st: 'gate' };
      toast(tr('🧳 Вы на месте {0}. Пристегните ремни, скоро вылет', '🧳 You are in seat {0}. Fasten your seat belt, we leave soon', this.seatName(G.seat)), 3600);
    } else toast(tr('✈️ Добро пожаловать в {0}!', '✈️ Welcome to {0}!', G.A.name), 3200);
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
  off() {
    const F = this.fl, c = F.c, A = F.to, p = Walk.p; this.fl = null; if (!A) return;
    const uk = AIR_ST[c.R.A === A ? c.R.k : (c.R.k + 2) % 4], y = A.y, P = [], at = (u, v, dy) => { const q = Air.xz(A, u, v); P.push([q[0], y + (dy || 0), q[1]]); }, TV = AIR_TV;
    at(uk, this.row(Math.max(2, Walk.seat)), AIR_FL); Drive.leave(Walk.ride, Walk.seat, P[0]);
    this.stairs(A, uk, at, 1); at(uk + 23, TV - 6); at(uk + 23, TV + 5); at(0, TV + 5); at(0, TV + 40);
    p.yaw = Air.yaw(A, 1, 0); this.go = { c, seat: -1, P, i: 1, k: 'out', A }; Walk.refreshActs();
  },
  // the Get out button in a plane of the timetable: only at the gate
  exit() {
    const F = this.fl, c = Walk.ride && Walk.ride.car; if (!c || c.mode !== 'air') return false;
    const q = c.q; if (q && q.gate) { if (F && q.gate === F.to) this.off(); else { this.fl = null; Drive.exit(true); } return true; }
    toast(tr('🛫 Двери откроются после посадки', '🛫 The doors open after landing'), 2200); return true;
  },
  // after a reload: back into the seat of the same flight
  rejoin() {
    const r = this.pend, T = this.T(), A = Air.site(T, r.a, r.b); if (!A) { this.pend = null; return; }
    const R = Air.route(T, A, r.k); if (!R) { this.pend = null; return; } const c = this.live.get(R.id * 2 + r.i); if (!c) return;
    this.pend = null; if (c.occ[r.s] && c.occ[r.s] !== 'you') { const o = c.occ[r.s], i = c.crew.indexOf(o); if (i >= 0) c.crew.splice(i, 1); Town.vacate(c, o); }
    const p = Walk.p, yaw = p.yaw, pitch = p.pitch; Drive.enter({ u: c, n: r.s, now: 1 }); p.yaw = yaw; p.pitch = pitch;
    this.fl = { c, seat: r.s, to: r.to ? Air.site(T, r.ta, r.tb) : null, st: '' }; if (!this.fl.to) this.fl.to = c.q && c.q.to;
  },
  // the Walk hint while flying: where to, height and speed
  hint() {
    const u = Walk.ride, c = u && u.car; if (!c || c.kind !== 'plane' || !Drive.sit) return '';
    const g = c.gy == null ? c.y : c.gy, km = Math.round(Math.abs(c.v) / 5 * 3.6), m = Math.max(0, Math.round((c.y - g) / 5));
    if (c.mode === 'air') { const to = this.fl && this.fl.to; return '✈️ ' + (to ? tr('Рейс в {0}', 'Flight to {0}', to.name) + ' · ' : '') + tr('{0} км/ч · {1} м', '{0} km/h · {1} m', km, Math.round((c.y - LG) / 5)); }
    return '✈️ ' + tr('{0} км/ч · {1} м · тяга {2}%', '{0} km/h · {1} m · power {2}%', km, m, Math.round((c.pw || 0) * 100));
  },

  // ---- the pilot: a plane parked by the hangar of every airport near the player ----
  parked(T, p) {
    const rx = Math.floor(p.x / AIR_G), rz = Math.floor(p.z / AIR_G), M = T._air;
    for (const [k, c] of this.park) if (Town.cars.indexOf(c) < 0 || !c.loose && Math.hypot(c.x - p.x, c.z - p.z) > 1000 && Walk.ride !== c) { const i = Town.cars.indexOf(c); if (i >= 0 && !c.loose) Town.cars.splice(i, 1); this.park.delete(k); }
    if (this.ownRow && Town.ready()) { const r = this.ownRow; this.ownRow = null; const c = this.mine(r.x, r.y, r.z, r.yaw, null); if (c) { c.loose = 1; this.own = c; if (r.you) { const yaw = p.yaw, pitch = p.pitch; Drive.enter({ u: c, n: 0, now: 1 }); p.yaw = yaw; p.pitch = pitch; } } }
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const key = Air.key(rx + dx, rz + dz); if (!M || !M.has(key)) continue; const A = M.get(key); if (!A || this.park.has(key)) continue;
      const [x, z] = Air.xz(A, AIR_PU, AIR_SV); if (Math.hypot(x - p.x, z - p.z) > 800) continue;
      if (this.own && Town.cars.indexOf(this.own) >= 0 && Math.hypot(this.own.x - x, this.own.z - z) < 60) continue;   // the player's own plane stands there
      const c = this.mine(x, A.y, z, Air.yaw(A, 0, -1), A); if (c) this.park.set(key, c);
    }
  },
  mine(x, y, z, yaw, A) {
    const it = Town.it('plane'); if (!it) return null; const sl = it.meta.slots.map(s => [s[1], s[2]]); sl[2][0] = '#e8eaee'; sl[3][0] = '#2a8f4a'; sl[6][0] = '#2a8f4a';
    const u = Town.unit('plane', sl, x, z, yaw); if (!u) return null;
    Object.assign(u, { units: [u], car: u, kind: 'plane', edge: true, vmax: 300, v: 0, vy: 0, pw: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, mode: 'park', dir: 1, tilt: 0, bank: 0, bp: PLANE.c, y, seed: 77, empty: true, far: PLANE_VIS, air: 0, sndT: 0, home: A });
    Town.cars.push(u); return u;
  },
  // one step of a plane flown by the player (or left to itself: it rolls to a stop on the ground, glides down in the air)
  fly(c, dt, p) {
    const you = c.mode === 'you', w = Walk.w, k = Walk.keys; let thr = 0, st = 0, up = 0, look = 0;
    if (you) { st = Drive.in[0]; thr = Drive.in[1]; up = (k.hold_up || k.Space ? 1 : 0) - (k.hold_down || k.ShiftLeft ? 1 : 0); c.loose = 1; if (this.own !== c) { if (this.own && this.own !== c && Town.cars.indexOf(this.own) >= 0 && Walk.ride !== this.own) Town.cars.splice(Town.cars.indexOf(this.own), 1); this.own = c; for (const [key, q] of this.park) if (q === c) this.park.delete(key); } }
    if (Drive.halt) { thr = -1; st = 0; }
    // the power lever: forward opens it, back closes it (and brakes on the ground)
    if (thr > .2) c.pw = Math.min(1, c.pw + dt * .6); else if (thr < -.2) c.pw = Math.max(0, c.pw - dt * .8);
    const g = Drive.floor(c.x, c.z, c.y); c.gy = g;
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
    const g2 = Drive.floor(nx, nz, Math.max(ny, c.y));
    if (c.air && ny <= g2) {   // touchdown
      // soft only on level ground (a runway, a field) — not on treetops or roofs: the ground under the nose, the tail and the wing tips agrees
      const flat = [[c.len / 2 - 3, 0], [3 - c.len / 2, 0], [0, c.wid / 2 - 2], [0, 2 - c.wid / 2]].every(([a, b]) => Math.abs(Drive.floor(nx + fx * a + fz * b, nz + fz * a - fx * b, g2 + 4) - g2) <= 2);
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
// of its two planes, s — the seat; ta, tb — the region of the destination). 'plane': the player's own plane where it was left.
Ent.reg('flight', { v: 1,
  save() { const F = Plane.fl, u = Walk.ride; if (!F || Net.pk || !u || u.car !== F.c) return []; const R = F.c.R; return [{ a: R.A.rx, b: R.A.rz, k: R.k, i: F.c.i, s: Walk.seat, to: F.to ? 1 : 0, ta: F.to ? F.to.rx : 0, tb: F.to ? F.to.rz : 0 }]; },
  load(rows) { Plane.pend = rows[0] || null; },
});
Ent.reg('plane', { v: 1, q: { x: 8, y: 8, z: 8, yaw: 40 },
  save() { const c = Plane.own; if (!c || Town.cars.indexOf(c) < 0 || Net.pk && Walk.ride && Walk.ride.car === c) return []; return [{ x: c.x, y: c.air ? Drive.floor(c.x, c.z, c.y) : c.y, z: c.z, yaw: _ang(c.yaw), you: Walk.ride && Walk.ride.car === c && !c.air ? 1 : 0 }]; },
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
  const P = PLANE, cx = P.W / 2, o = PLANE_L.o, q = PLANE_L.q;
  const pt = (c, x, y, z) => this.pt(c, x, y, z, o);
  const dir = (c, x, y, z, dx, dy, dz) => this.ldir(c, x, y, z, dx, dy, dz, D);
  for (const c of Town.cars) {
    if (c.kind !== 'plane' || Math.hypot(c.x - e[0], c.z - e[2]) > 2600) continue;
    const own = c.mode !== 'air', run = own ? (c.pw || 0) > 0 || !!(Walk.ride && Walk.ride.car === c) : !(c.q && c.q.gate), alt = c.y - T.nat(c.x, c.z), fast = Math.abs(c.v || 0) > 25;
    D.day = .25;
    for (const sg of [1, -1]) { const x = sg > 0 ? cx + 278.5 : cx - 278.5; dir(c, x, 48.5, 281.5, sg * .82, 0, .57); D.cone = .96; F.add(o[0], o[1], o[2], sg > 0 ? 1 : .15, sg > 0 ? .12 : 1, sg > 0 ? .08 : .35, .3, D); }
    dir(c, cx, 84, 3, 0, 0, -1); D.cone = 1.22; F.add(o[0], o[1], o[2], 1, 1, .95, .3, D);
    if (!run) continue;
    B.per = 1; B.on = .1; B.day = .6; for (const [y, ph] of [[95.5, 0], [24.5, .5]]) { pt(c, cx, y, 301.5); B.ph = ph; F.add(o[0], o[1], o[2], 1, .1, .06, .5, B); }
    if (alt > 3 || fast) {
      B.per = 1.2; B.on = .035; B.day = .9;
      for (const [x, y, z] of [[cx + 279.5, 49, 280], [cx - 279.5, 49, 280], [cx, 198, 15]]) { pt(c, x, y, z); for (const ph of [0, -.12]) { B.ph = ph; F.add(o[0], o[1], o[2], 1.6, 1.6, 1.7, .6, B); } }
    }
    if (this.landing(c, alt)) {   // the landing lights in the wing roots, the taxi light on the nose gear (their beams on the ground: Plane.beams)
      D.day = .35; D.cone = .3;
      for (const sg of [1, -1]) { dir(c, cx + sg * 60, 33, 388, 0, -.06, 1); F.add(o[0], o[1], o[2], 1.5, 1.45, 1.3, .7, D); }
      dir(c, cx, 22, 548, 0, -.1, 1); D.cone = .5; F.add(o[0], o[1], o[2], 1.2, 1.15, 1, .5, D);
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
  const T = this.T(); if (!T || !T._air) return; const e = cam.eye, D = PLANE_BD, o = PLANE_L.o, cx = PLANE.W / 2;
  for (const c of Town.cars) {
    if (c.kind !== 'plane' || Math.hypot(c.x - e[0], c.z - e[2]) > 2600 || !this.landing(c, c.y - T.nat(c.x, c.z))) continue;
    const pri = Walk.ride && Walk.ride.car === c ? 2 : 1;
    for (const sg of [1, -1]) { this.ldir(c, cx + sg * 60, 33, 388, 0, -.06, 1, D); Beam.add(o[0], o[1], o[2], D.dx, D.dy, D.dz, 1.6, 1.52, 1.4, 260, .3, pri); }
    this.ldir(c, cx, 22, 548, 0, -.1, 1, D); Beam.add(o[0], o[1], o[2], D.dx, D.dy, D.dz, 1, .96, .88, 120, .5, pri);
  }
};
Flare.on('plane', (F, cam, t) => Plane.lights(F, cam, t));
Beam.on('plane', cam => Plane.beams(cam));

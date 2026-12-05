// ---------- a roller coaster at the funfair ----------
// The track runs round the inside of the fence of a funfair lot (79_bldg.js fair), a rounded rectangle 4 cells in: a station on the left
// side, a chain lift up the first half of the back, the first drop, a camel hump up the right side, a span over the gate (people walk in
// under it), magnetic brakes and back into the station. One small train of two cars goes round it.
// Where the train is follows from the world clock alone (Wx.clock), like the trains of the railways: every device that plays the world sees
// it in the same place. Its speed is real physics all the same, worked out once per track (Coaster.prep) by the physics of every rail
// body (09_rphys.js RailPhys): the chain pulls at a steady pace, after the crest gravity takes over (v² changes by 2g·Δh) less the rolling
// friction and the air, the brakes and the station take it down to a stop. A lap is the dwell at the station (the bars open: people get in and out) and the run.
// The player sits in a free seat while the train waits (Drive.find), cannot get out on the way (Drive.exit), and the view pitches with
// the track and rolls with the banking of the turns (u.tilt, u.bank: Drive.up), so the drop is felt in the first person and in VR.
const COAST = {
  lift: 5,        // the chain, cells/s
  launch: 4,      // the tyres that push the train out of the station to the chain, cells/s
  body: { a: 60, b: 30, mu: .011, air: .0005 },   // a rail body (RailPhys): the pull of the chain and the tyres (only where they are), the magnetic brakes, rolling friction, air
  brk: 4,         // the speed the brakes leave, cells/s
  sb: 60,         // the brakes of the station: the last cells before the stop
  dw: 16,         // the dwell at the station, s (the bars open for all but the last 3)
  U: 10,          // a car, cells long (between its couplers)
  gap: 1,         // between the cars
  n: 2,           // cars a train
  m: 4,           // the track, cells in from the fence
  rc: 12,         // the radius of a corner
  ds: .5,         // the step of the samples along the track
};
TOWN_VEH.coaster_car = { pax: 1, hip: 7, hw: 2.5, seats: [[0, 12], [0, 27]] }; TOWN_EMO.coaster_car = '🎢';

const Coaster = {
  // the last u the middle of a ride inside the track may reach (the rim of the Ferris wheel): the half of a car, a gondola and 2 cells to spare
  room(len) { return len - 1 - COAST.m - 9; },
  // ---- 1. the track of a lot len × dep (u along the front, o into the lot: negative), pure: the same in a worker and on the page ----
  // the line: { L, n, u[], o[], y[], st: [s0, s1] of the station, stop, lift: [s0, s1], brake: [s0, s1], gate: [s0, s1] }
  track(len, dep, Hm) {
    const m = COAST.m, rc = COAST.rc, ds = COAST.ds, u0 = m, u1 = len - 1 - m, o0 = -m, o1 = -(dep - 1 - m);
    const SL = (o0 - o1) - 2 * rc, SB = (u1 - u0) - 2 * rc, C = Math.PI * rc / 2;
    // the plan: the left side from the front to the back, the back to the right, the right side to the front, the front back to the left
    const segs = [
      { L: SL, at: s => [u0, o0 - rc - s] },
      { L: C, at: s => { const a = s / rc; return [u0 + rc - rc * Math.cos(a), o1 + rc - rc * Math.sin(a)]; } },
      { L: SB, at: s => [u0 + rc + s, o1] },
      { L: C, at: s => { const a = s / rc; return [u1 - rc + rc * Math.sin(a), o1 + rc - rc * Math.cos(a)]; } },
      { L: SL, at: s => [u1, o1 + rc + s] },
      { L: C, at: s => { const a = s / rc; return [u1 - rc + rc * Math.cos(a), o0 - rc + rc * Math.sin(a)]; } },
      { L: SB, at: s => [u1 - rc - s, o0] },
      { L: C, at: s => { const a = s / rc; return [u0 + rc - rc * Math.sin(a), o0 - rc + rc * Math.cos(a)]; } },
    ];
    const L = segs.reduce((a, g) => a + g.L, 0), S = []; let acc = 0; for (const g of segs) { S.push(acc); acc += g.L; }
    // the heights: key points [s, y], eased from one to the next (level at each: the crests and the valleys are round)
    const b0 = SL + C, f0 = 2 * SL + SB + 3 * C, fm = f0 + SB / 2, H = Math.max(14, Math.min(28, Hm | 0));
    const K = [[0, 2], [SL - 6, 2], [SL + C * .5, 4], [b0 + SB * .45, H], [b0 + SB * .45 + 3, H], [b0 + SB * .8, 4], [b0 + SB + C * .5, H - 8], [b0 + SB + C + SL * .5, 7],
      [2 * SL + SB + 2 * C + C * .5, H - 12], [fm - 13, 13], [fm, 14], [fm + 13, 13], [f0 + SB * .92, 3], [L - C * .5, 2], [L, 2]];
    const ys = s => { let i = 0; while (i < K.length - 2 && s > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], t = clamp((s - a[0]) / (b[0] - a[0]), 0, 1); return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t); };
    const n = Math.round(L / ds), u = new Float32Array(n), o = new Float32Array(n), y = new Float32Array(n);
    for (let i = 0; i < n; i++) { const s = i * L / n; let k = 0; while (k < 7 && s >= S[k + 1]) k++; const q = segs[k].at(s - S[k]); u[i] = q[0]; o[i] = q[1]; y[i] = ys(s); }
    return { L, n, u, o, y, H, st: [3, SL - 8], stop: SL - 9, lift: [SL - 4, b0 + SB * .45], brake: [f0 + SB * .62, f0 + SB], gate: [fm - 9, fm + 9], mid: len >> 1 };
  },
  // ---- 2. drawing the track into the lot (79_bldg.js fair): two rails, a tie every 3 cells, a column under every 8th, a platform with a roof ----
  draw(H, F, C, R, tr) {
    const L = H.L, rail = L.bid(MAT.metal, R.pick(['#d8443c', '#e8b830', '#2f6fd8', '#3e8948'])), tie = L.bid(MAT.metal, '#5a6068'), col = L.bid(MAT.metal, '#c9ccd2');
    const n = tr.n, cells = new Map(), put = (u, o, y, id) => { cells.set(u + ',' + o + ',' + y, id); };
    const cu = F.len / 2, co = -F.dep / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, du = tr.u[j] - tr.u[i], do_ = tr.o[j] - tr.o[i], dl = Math.hypot(du, do_) || 1;
      let nu = -do_ / dl, no = du / dl; if ((cu - tr.u[i]) * nu + (co - tr.o[i]) * no < 0) { nu = -nu; no = -no; }   // + is towards the middle of the lot
      const Y = Math.round(tr.y[i]) - 1, Yp = Math.round(tr.y[(i + n - 1) % n]) - 1, s = i * tr.L / n;
      for (const k of [-1, 1]) for (let y = Math.min(Y, Yp + 1); y <= Math.max(Y, Yp - 1); y++) put(Math.round(tr.u[i] + nu * k), Math.round(tr.o[i] + no * k), y, rail);   // no holes in the rails on a steep drop
      if (i % Math.round(3 / COAST.ds) === 0) put(Math.round(tr.u[i]), Math.round(tr.o[i]), Y, tie);
      const gate = s > tr.gate[0] && s < tr.gate[1];
      if (i % Math.round(8 / COAST.ds) === 0 && Y > 1 && !gate) for (let k = 0; k < Y; k++) put(Math.round(tr.u[i]), Math.round(tr.o[i]), k, col);
      // the station: a platform on the inner side with a roof on posts
      if (s >= tr.st[0] - 2 && s <= tr.st[1] + 2) { for (let k = 2; k <= 5; k++) put(Math.round(tr.u[i] + nu * k), Math.round(tr.o[i] + no * k), 0, C.wood); if (i % Math.round(6 / COAST.ds) === 0) for (let k = 1; k < 12; k++) put(Math.round(tr.u[i] + nu * 5), Math.round(tr.o[i] + no * 5), k, C.white); for (let k = -2; k <= 6; k++) put(Math.round(tr.u[i] + nu * k), Math.round(tr.o[i] + no * k), 12, C.red); }
    }
    // runs of the same block along u, then along o, become one box each (P.boxes stays short)
    const rows = new Map(); for (const [k, id] of cells) { const [u, o, y] = k.split(',').map(Number); const r = o + ',' + y + ',' + id; (rows.get(r) || rows.set(r, []).get(r)).push(u); }
    for (const [r, us] of rows) { const [o, y, id] = r.split(',').map(Number); us.sort((a, b) => a - b); let a = us[0]; for (let i = 1; i <= us.length; i++) if (i === us.length || us[i] !== us[i - 1] + 1) { F.bx(a, o, y, us[i - 1], o, y, id); a = us[i]; } }
  },
  // ---- 3. the record a fair keeps in the plan of its town: where the lot is, the line of the track goes with it (pure numbers) ----
  rec(F, H, tr, k) {
    const a = F.fr(0, 0), b = F.fr(1, 0), c = F.fr(0, 1);
    return { key: H.s.seed + ':' + k + ':' + a[0] + ':' + a[1], len: F.len, dep: F.dep, H: tr.H, a, U: [b[0] - a[0], b[1] - a[1]], O: [c[0] - a[0], c[1] - a[1]] };
  },
  // does the box (world x, z; y over the ground of the town) meet the space the cars and their riders sweep (2 cells to either side of
  // the line, 8 up from the rails)? For the other generators of the plan that put things up late (Venue: the signs over the doors)
  sweeps(P, x0, z0, x1, z1, ya, yb) {
    for (const r of P.coast || []) {
      const ex = r.U[0] * r.len - r.O[0] * r.dep, ez = r.U[1] * r.len - r.O[1] * r.dep;
      if (x1 < Math.min(r.a[0], r.a[0] + ex) - 3 || x0 > Math.max(r.a[0], r.a[0] + ex) + 3 || z1 < Math.min(r.a[1], r.a[1] + ez) - 3 || z0 > Math.max(r.a[1], r.a[1] + ez) + 3) continue;
      if (!r.env) {   // x,z → [lowest, highest] of the swept space there, made once per track
        const t = this.track(r.len, r.dep, r.H), env = r.env = new Map();
        for (let i = 0; i < t.n; i++) {
          const j = (i + 1) % t.n, du = t.u[j] - t.u[i], do_ = t.o[j] - t.o[i], d = Math.hypot(du, do_) || 1, y = Math.round(t.y[i]);
          for (let l = -2.5; l <= 2.5; l += .5) { const u = t.u[i] - do_ / d * l, o = t.o[i] + du / d * l, x = Math.floor(r.a[0] + .5 + u * r.U[0] + o * r.O[0]), z = Math.floor(r.a[1] + .5 + u * r.U[1] + o * r.O[1]), k = x * 65536 + z, e = env.get(k);
            if (e) { e[0] = Math.min(e[0], y - 1); e[1] = Math.max(e[1], y + 8); } else env.set(k, [y - 1, y + 8]); }
        }
      }
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const e = r.env.get(x * 65536 + z); if (e && e[0] <= yb && e[1] >= ya) return true; }
    }
    return false;
  },
  // ---- 4. the run, worked out once per track: the line in the world, its turn, and the time table of a lap ----
  prep(r, y0) {
    const t = this.track(r.len, r.dep, r.H), n = t.n, ds = t.L / n, X = new Float32Array(n), Z = new Float32Array(n), Y = new Float32Array(n), K = new Float32Array(n);
    for (let i = 0; i < n; i++) { X[i] = r.a[0] + .5 + t.u[i] * r.U[0] + t.o[i] * r.O[0]; Z[i] = r.a[1] + .5 + t.u[i] * r.U[1] + t.o[i] * r.O[1]; Y[i] = y0 + t.y[i]; }
    // the turn per cell of the way (the change of the heading over ±2 cells), smoothed over ±3 cells: the banking follows it
    const w = Math.round(2 / ds), yaw = i => { const a = (i - w + n) % n, b = (i + w) % n; return Math.atan2(X[b] - X[a], Z[b] - Z[a]); }, k0 = new Float32Array(n);
    for (let i = 0; i < n; i++) { let d = yaw((i + 1) % n) - yaw(i); d = Math.atan2(Math.sin(d), Math.cos(d)); k0[i] = d / ds; }
    const sm = Math.round(3 / ds); for (let i = 0; i < n; i++) { let a = 0; for (let j = -sm; j <= sm; j++) a += k0[(i + j + n) % n]; K[i] = a / (2 * sm + 1); }
    // the lap from the station: v² by the energy along the way, the chain, the tyres, the brakes, the stop
    const B = COAST.body, i0 = Math.round(t.stop / ds), T = new Float32Array(n + 1), V = new Float32Array(n + 1), inZ = (s, z) => s >= z[0] && s <= z[1];
    // the train is short (two cars): gravity is taken at its front, where the lap is timed
    const Ym = i => Y[i];
    // how fast the train may be anywhere from the magnetic brakes to the stop so that it can still stop at the mark: back from the stop,
    // braking (at .7 of their hold, the rest kept for the operator to trim with; gravity and the drag counted) where the track has brakes, coasting between
    const LIM = new Float32Array(n + 1).fill(1e9), sb = COAST.sb, bz = (t.brake[0] - t.stop + 2 * n * ds) % (n * ds); LIM[n] = 0;
    for (let k = n; k > 1; k--) {
      const i = (i0 + k) % n, p = (i0 + k - 1) % n, s = p * ds, run = (k - 1) * ds, left = (n - k + 1) * ds; if (run < bz) break;
      const dh = Ym(i) - Ym(p), sl = dh / ds, br = inZ(s, t.brake) || left < sb ? .7 : 0, l2 = LIM[k] ** 2 + 2 * (RailPhys.drag(B, LIM[k], sl, br) - RailPhys.grav(sl)) * Math.hypot(ds, dh);
      LIM[k - 1] = Math.sqrt(Math.max(l2, .01));
    }
    let v = 0, tt = 0, vmin = 1e9, vmax = 0;
    for (let k = 1; k <= n; k++) {
      const i = (i0 + k) % n, p = (i0 + k - 1) % n, s = i * ds, left = (n - k) * ds, dh = Ym(i) - Ym(p);
      let e = RailPhys.e2(B, v, dh, ds, 0);
      if (k * ds < 30 && !inZ(s, t.lift) && v < COAST.launch) e = Math.max(e, Math.min(COAST.launch ** 2, v * v + 2 * 3 * ds));   // the tyres push it out
      if (this.chain(t, s)) e = Math.max(e, COAST.lift ** 2);   // the chain holds its pace
      if (inZ(s, t.brake) && e > COAST.brk ** 2) e = Math.max(COAST.brk ** 2, RailPhys.e2(B, v, dh, ds, .8));   // the magnetic brakes down to their speed (a fifth kept for the operator to trim with)
      e = Math.min(e, LIM[k] ** 2);   // brakes on in time to stop at the mark
      const vn = Math.sqrt(Math.max(e, 0)); tt += 2 * Math.hypot(ds, dh) / Math.max(.05, v + vn); v = vn; T[k] = tt; V[k] = v;   // v along the rail, s over the ground
      if (left > 2 && k * ds > 2) { vmin = Math.min(vmin, v); vmax = Math.max(vmax, v); }
    }
    return { r, t, n, ds, X, Z, Y, K, T, V, i0, run: tt, P: tt + COAST.dw, vmin, vmax, ph: hash2(r.a[0], r.a[1], 813) * 1000 };
  },
  // where the front of the train is at clock S: { s (cells from the start of the line), v, open (the bars are up at the station), lap }
  at(q, S) {
    const P = q.P, x = S + q.ph, lap = Math.floor(x / P), tau = x - lap * P, s0 = q.i0 * q.ds;
    if (tau < COAST.dw) return { s: s0, v: 0, a: 0, open: tau < COAST.dw - 3, lap, wait: COAST.dw - tau };
    const r = tau - COAST.dw, T = q.T; let lo = 0, hi = q.n; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= r) lo = mid; else hi = mid; }
    const f = T[hi] > T[lo] ? (r - T[lo]) / (T[hi] - T[lo]) : 0, k = lo + f;
    return { s: (s0 + k * q.ds) % (q.n * q.ds), v: q.V[lo] + (q.V[hi] - q.V[lo]) * f, a: T[hi] > T[lo] ? (q.V[hi] - q.V[lo]) / (T[hi] - T[lo]) : 0, open: false, lap, wait: 0 };
  },
  // a point of the line at s: [x, z, y, turn]
  pt(q, s) {
    const n = q.n, f = ((s / q.ds) % n + n) % n, i = Math.floor(f), j = (i + 1) % n, k = f - i;
    return [q.X[i] + (q.X[j] - q.X[i]) * k, q.Z[i] + (q.Z[j] - q.Z[i]) * k, q.Y[i] + (q.Y[j] - q.Y[i]) * k, q.K[i] + (q.K[j] - q.K[i]) * k];
  },

  // ---- 5. the coasters near the player: the fairs of the town they are in, a train on each ----
  w: null, Q: new Map(), scanT: 0,
  reset(w) { this.w = w; this.Q = new Map(); this.scanT = 0; },
  update(dt, p) {
    const w = this.w; if (!w || !w.inf || !Settle.on || !Town.ready()) return;
    if ((this.scanT -= dt) <= 0) {
      this.scanT = 2; const s = Settle.at(w.T, p.x, p.z), want = new Set(), cr = typeof Sim !== 'undefined' && Sim.visR ? Sim.r(Sim.visR(10, 2.5)) : 420;
      if (s && Math.hypot(p.x - s.x, p.z - s.z) < s.R + 300) {
        const P = Settle.soon(w, s); if (!P) { this.scanT = 0; return; }
        for (const r of P.coast || []) if (Math.hypot(r.a[0] - p.x, r.a[1] - p.z) < cr) { want.add(r.key); if (!this.Q.has(r.key)) this.Q.set(r.key, this.prep(r, s.y)); }
      }
      for (const k of [...this.Q.keys()]) if (!want.has(k) && !(Walk.ride && Walk.ride.car.ck === k)) this.Q.delete(k);
      for (let i = Town.cars.length - 1; i >= 0; i--) { const c = Town.cars[i]; if (c.mode === 'coast' && !this.Q.has(c.ck)) Town.cars.splice(i, 1); }
      for (const [k, q] of this.Q) if (!Town.cars.some(c => c.ck === k)) this.make(q);
    }
  },
  make(q) {
    const lp = this.at(q, Wx.clock()), R = RNG((hash2(q.r.a[0], q.r.a[1], 77) * 4294967296 ^ lp.lap * 2654435761) >>> 0);
    const look = [['#d8443c', '#f2c83a'], ['#2f6fd8', '#f4f1ea'], ['#3e8948', '#f2c83a'], ['#e8862a', '#2a2a30']][Math.floor(hash2(q.r.a[0], q.r.a[1], 78) * 4)];
    const unit = () => { const it = Town.it('coaster_car'); if (!it) return null; const sl = defSlots(it); sl[0][0] = look[0]; sl[1][0] = look[1]; return Town.unit('coaster_car', sl, q.X[0], q.Z[0], 0, it); };
    const c = unit(); if (!c) return null; c.units = [c]; for (let k = 1; k < COAST.n; k++) { const u = unit(); if (!u) return null; c.units.push(u); }
    for (const u of c.units) u.car = c;
    Object.assign(c, { kind: 'coaster', mode: 'coast', ck: q.r.key, q, lap: lp.lap, open: lp.open, dir: 0, head: 0, tail: 0, v: 0, dist: 0, stopT: 0, honkT: 0, empty: false, vmax: q.vmax });
    this.seatLap(c, R, 1); Spawn.track(c); this.step(c, 0, Walk.p); return c;
  },
  // riders of a lap board from the station platform via shared Drive.board / Drive.through (no Coaster.ride bypass)
  seatLap(c, R, instant) {
    for (const u of c.units) {
      for (const o of u.crew.slice()) if (o !== Walk.me) { Town.vacate && Town.vacate(u, o); }
      u.crew = u.crew.filter(o => o === Walk.me);
      for (let j = 0; j < u.occ.length; j++) if (u.occ[j] !== 'you') u.occ[j] = null;
    }
    for (const u of c.units) for (let j = 0; j < u.veh.seats.length; j++) {
      if (u.occ[j] || !R.chance(.55)) continue;
      const o = Town.sit(u, j, R.chance(.7) ? 'a' : 'k', 1, 0, null, R);
      if (o && !instant && typeof Drive !== 'undefined' && Drive.board && Drive.beside) {
        const [bx, bz] = Drive.beside(u, j, 1.4), q = Drive.body(u, o.sz, o.sx, o.sy);
        o.brd = Drive.board(u, j, 'in', [bx, u.y, bz], q);
        Drive.through(o.brd, 0, o);
      }
    }
  },
  open(c) { return !!(c && c.mode === 'coast' && c.open); },
  // a tap on a car: when the next ride starts, or that it is on its way
  tap(c) {
    const lp = this.at(c.q, Wx.clock()), fr = c.units.reduce((a, u) => a + u.occ.filter(o => !o).length, 0);
    const msg = lp.open
      ? tr('🎢 Поезд ждёт на станции, свободных мест: {0}. Садись, отправление через {1} с', '🎢 The train waits at the station, {0} free seats. Get in, it leaves in {1} s', fr, Math.ceil(lp.wait))
      : tr('🎢 Поезд на трассе, {0} км/ч. Он вернётся на станцию, и можно будет сесть', '🎢 The train is on the run, {0} km/h. It comes back to the station, and you can get in', Math.round(lp.v * .72));
    toast(msg, 2600);
  },
  // is the chain pulling a train whose front is at s?
  chain(t, s) { return s >= t.lift[0] && s <= t.lift[1]; },
  // the grade under the front of the train at s
  grade(q, s) { return (this.pt(q, s + .25)[2] - this.pt(q, s - .25)[2]) / .5; },
  // the operator: the lap worked out by prep is the plan (Coaster.at), the train a rail body (RailPhys). Where the track can act on it
  // (the tyres out of the station, the chain up the lift: pull; the magnetic brakes, the station: brake) the operator trims it to the
  // plan; everywhere else it runs free, by gravity, friction and the air alone. Far from the player there is no train, only the plan.
  drive(c, dt, S) {
    const q = c.q, lp = this.at(q, S), L = q.n * q.ds;
    const far = c.s != null && Math.abs((((lp.s - c.s) % L) + 1.5 * L) % L - L / 2) > 8;   // the clock was moved (the time of day set by hand)
    if (c.s == null || dt > .5 || far) { c.s = lp.s; c.v = lp.v; c.err = 0; return lp; }
    if (!(dt > 0)) return lp;
    const t = q.t, st = { s: c.s, v: c.v }, n = RailPhys.steps(dt, c.v), h = dt / n, inZ = (s, z) => s >= z[0] && s <= z[1];
    for (let i = 0; i < n; i++) {
      const p = n > 1 ? this.at(q, S - dt + (i + 1) * h) : lp, e = (((p.s - st.s) % L) + 1.5 * L) % L - L / 2 - (st.v + p.v) / 2 * h, s = ((st.s % L) + L) % L;
      const run = ((s - t.stop + 3) % L + L) % L - 3, left = ((t.stop - s) % L + L) % L, may = { th: this.chain(t, s) || run < 30 && p.v > 0, br: inZ(s, t.brake) || left < COAST.sb || run < 3 || !p.v };
      RailPhys.follow(COAST.body, st, e, p.v, p.a, h, this.grade(q, s), may, 2);
    }
    c.ds = Math.abs(st.s - c.s); c.s = ((st.s % L) + L) % L; c.v = st.v; c.err = (((lp.s - c.s) % L) + 1.5 * L) % L - L / 2;
    return lp;
  },
  // ---- 6. one step (from Town.update): every car a chord of the line behind the one ahead ----
  step(c, dt, p) {
    const q = c.q, lp = this.drive(c, dt, Wx.clock()), was = c.open; c.open = lp.open && Math.abs(c.v) < .3; c.dist += c.ds || 0; c.ds = 0;
    if (lp.lap !== c.lap) { c.lap = lp.lap; this.seatLap(c, RNG((hash2(q.r.a[0], q.r.a[1], 77) * 4294967296 ^ lp.lap * 2654435761) >>> 0), 0); }
    for (const u of c.units) for (const o of u.crew) if (o && o.brd && Drive.through(o.brd, dt, o)) o.brd = null;
    c.units.forEach((u, k) => {
      const sc = c.s - k * (COAST.U + COAST.gap), a = this.pt(q, sc - COAST.U * .36), b = this.pt(q, sc + COAST.U * .36), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      u.x = (a[0] + b[0]) / 2; u.z = (a[1] + b[1]) / 2; u.y = (a[2] + b[2]) / 2; u.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); u.tilt = Math.atan2(a[2] - b[2], d); u.jy = 0;
      const kk = (a[3] + b[3]) / 2; u.bank = clamp(Math.atan(c.v * c.v * kk / RP_G), -1.1, 1.1); u.bp = 0; u.bx = 0;
      u.roll = c.dist / 1.2; if (u.inst) { u.inst.steer = 0; u.inst.wa = 0; }
    });
    c.y = c.units[0].y; c.bank = c.units[0].bank;
    // the sounds: the chain clacks up the lift, the brakes hiss, the riders scream down the first drop
    const near = Walk.ride && Walk.ride.car === c || Math.hypot(c.x - p.x, c.z - p.z) < 120;
    if (near && dt > 0) {
      const s = c.s, t = q.t; if (s > t.lift[0] && s < t.lift[1] && (c.clT = (c.clT || 0) - dt) <= 0) { c.clT = .35; Sfx.play('clack', Walk.ride && Walk.ride.car === c ? Walk.ride : c); }
      if (was && !c.open) Sfx.play('door', c);
      if (s > t.lift[1] + 2 && s < t.lift[1] + 6 && !c.wh) { c.wh = 1; Sfx.play('swish', c); } else if (s < t.lift[1]) c.wh = 0;
    }
  },
};

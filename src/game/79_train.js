// ---------- the trains (the railways of 35_track.js) ----------
// Every loop has its trains (Rail.tt): a loco and RL_CARS carriages that go round by the timetable of the world clock (Wx.clock), so after
// a reload a train is where the timetable puts it, and every player sees it at the same place. A train near the player is a vehicle of the
// street (Town.cars, mode 'rail'): solid, its driver in the cab and its passengers in their seats; nothing of it is saved.
// At a station the doors open: some passengers step out and walk off along the platform, those who waited on the platform walk to the
// nearest door and get in, and the player may board too (Drive.find) and ride to another town; the doors stay shut between stations.
// At a level crossing (Rail.xstate) the two red lights flash in turn, the bell rings and the arms come down; the cars of the roads stop in
// front of the crossing like at a red light (Shut.stop from Town.stepRoute, 79_bascule.js) and go on when the arms are up again.
// Every vehicle of a train is two half models back to back (build/items/96_train.mjs, TRAIN: a model is at most 12.5 m, a coach is 20 m):
// the front half faces ahead, the back half is turned round (u.flip), both on one rigid chord of the loop. The places of a half coach follow
// from its body (96_train.mjs TRAIN): 11 rows of 2 + 2 seats facing its outer end, the middles at x 10, 22, 46, 58 of the 68 wide body,
// cushions 2 voxels behind each row line; 6 standing places in its vestibule. So a coach seats 88 and has 12 standing places.
TOWN_VEH.train_loco = { wr: 5, hip: 26, floor: 16, hw: 9.6, seats: [[-16, 196]] };
TOWN_VEH.train_car = { wr: 5, hip: 26, floor: 16, hw: 9.6, seats: [], stand: [] };
TOWN_EMO.train_loco = '🚆'; TOWN_EMO.train_car = '🚃';
(() => {
  const v = TOWN_VEH.train_car; for (let z = 6; z <= 166; z += 16) for (const x of [10, 22, 46, 58]) v.seats.push([x - 34, z + 6]);
  for (const z of [197, 207]) for (const x of [-15, 0, 15]) v.stand.push([x, z, 0]);
})();
const TRAIN_LOOK = [['#c8281e', '#2f6f4f'], ['#1f4e8c', '#d9dce2'], ['#e2b84a', '#3a5fa8'], ['#2a6a3a', '#e9ecef'], ['#d8443c', '#f4f1ea'], ['#5c3a8a', '#c9ccd2']];   // loco, carriages: one livery a loop
// a train as a rail body (09_rphys.js RailPhys): traction 1.6 m/s² (headroom over the 1 m/s² of the timetable for the grades), service
// brakes 2 m/s², the rolling friction of steel on steel and the air of a long train
const TRAIN_BODY = { a: 8, b: 10, mu: .002, air: .00003 };
const TRAIN_DOOR = 23, TRAIN_WALK = 4.5;   // the door of a half coach (cells from its middle towards its outer end), the pace on foot (cells a second)
const Train = {
  w: null, L: [], scanT: 0, walk: [], gates: new Map(), xs: [], sgs: new Map(), ss: [], crowd: new Map(), bellT: 0, clackT: 0,
  reset(w) { this.w = w; this.L = []; this.scanT = 0; this.walk = []; this.gates = new Map(); this.xs = []; this.sgs = new Map(); this.ss = []; this.crowd = new Map(); },
  ok() { const w = this.w; return w && w.inf && Rail.ok(w.T) && Town.ready(); },
  // a point of loop r at t cells along it, l across (+ is the side of Rail station sides): [x, z, hy]
  pt(r, t, l) {
    const L = (r.n - 1) * RD_STEP;
    if (r.jn && (t < 0 ? r.jn[0] : t > L && r.jn[1])) {   // beyond a joint of a trunk line (35_track_trunk.js): on the next piece's own track where that piece is known, else straight and level on, as this one came
      const e = t < 0 ? 0 : 1, o = r.nb && r.nb[e]; if (o && o.hy) return this.pt(o, e ? t - L : t + (o.n - 1) * RD_STEP, l);
      const i = e ? r.n - 1 : 0, j = e ? r.n - 2 : 1, dx = (r.px[i] - r.px[j]) * (e ? 1 : -1), dz = (r.pz[i] - r.pz[j]) * (e ? 1 : -1), n = Math.hypot(dx, dz) || 1, u = e ? t - L : t;
      return [r.px[i] + dx / n * u - dz / n * (l || 0), r.pz[i] + dz / n * u + dx / n * (l || 0), r.hy[i]];
    }
    t = r.ln ? clamp(t, 0, L - .001) : (t % L + L) % L; const f = t / RD_STEP, i = Math.min(r.n - 2, Math.floor(f)), k = f - i, dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], n = Math.hypot(dx, dz) || 1;
    return [r.px[i] + dx * k - dz / n * (l || 0), r.pz[i] + dz * k + dx / n * (l || 0), r.hy[i] + (r.hy[i + 1] - r.hy[i]) * k];
  },
  // ---- the trains near the player ----
  update(dt, p) {
    this.xs.length = 0; if (!this.ok()) return; const T = this.w.T, S = Wx.clock();
    if ((this.scanT -= dt) <= 0) {
      const D = Sim.r(Sim.visR(40, 8.2));
      this.L = Rail.listAvail(this.w, p.x - D, p.z - D, p.x + D, p.z + D, 1);
      this.scanT = this.w.pid && typeof LodPool !== 'undefined' && LodPool.ok && !Roads.cellsReady(this.w, p.x - ST_G, p.z - ST_G, p.x + ST_G, p.z + ST_G) ? .4 : 1.5;
    }
    for (let i = Town.cars.length - 1; i >= 0; i--) { const c = Town.cars[i]; if (c.tr && c.tr.r.jn && Rail.at(c.tr.r, c.tr.j, S).off && !this.hand(c, S) && c.tr.lost++ > 60) Town.cars.splice(i, 1); }
    const D = Sim.r(Sim.visR(40, 3.6)), want = new Set();
    for (const r of this.L) { const tt = Rail.tt(r); for (let j = 0; j < tt.m; j++) { const q = Rail.at(r, j, S); if (!q || q.off) continue; const sp = r.ln ? Rail.span(q) : null; for (const s of sp ? [sp[0], (sp[0] + sp[1]) / 2, sp[1]] : [q.s, q.s - RL_LEN / 2, q.s - RL_LEN]) { const a = this.pt(r, s); if (Math.hypot(a[0] - p.x, a[1] - p.z) < D) { want.add(r.key + ':' + j); break; } } } }
    const have = new Set();
    for (let i = Town.cars.length - 1; i >= 0; i--) { const c = Town.cars[i]; if (c.mode !== 'rail') continue; if (want.has(c.tk) || Walk.ride && Walk.ride.car === c) have.add(c.tk); else Town.cars.splice(i, 1); }
    for (const r of this.L) { const tt = Rail.tt(r); for (let j = 0; j < tt.m; j++) { const k = r.key + ':' + j; if (want.has(k) && !have.has(k)) this.make(r, j, S); } }
    for (const [k, cr] of this.crowd) if (!Town.cars.some(c => c.tk && k.endsWith(':' + c.tk))) { this.crowd.delete(k); for (const w of cr) w.wait = 1; }
    this.gate(dt, p, S); this.sig(p, S); this.wait(p, S);
    for (let i = this.walk.length - 1; i >= 0; i--) if (this.stroll(this.walk[i], dt)) this.walk.splice(i, 1);
  },
  // a train with its crew: the driver in the cab, the passengers in the seats; who they are follows from the loop, the train and its round
  // NO MODEL IS DRAWN IN A FRAME THAT CAN WAIT FOR IT: the train comes when a worker has drawn its cars and the looks of its people
  // (the update asks again; who they are follows from the train and its round, so every pass asks for the same)
  make(r, j, S) {
    if (!Lib.warm(Town.it('train_loco')) | !Lib.warm(Town.it('train_car'))) return null;
    const c = Bake.soft(() => this.body(r, j, S), 'train ' + r.key + ':' + j); if (!c) return null;
    Spawn.track(c); this.step(c, 0, Walk.p); return c;
  },
  body(r, j, S) {
    const lap = Rail.lt(r, j, S)[3], seed = (Math.imul(r.rx * 73856093 ^ r.rz * 19349663, 1) ^ j * 83492791 ^ lap * 2654435761) >>> 0, R = RNG(seed);
    const look = TRAIN_LOOK[Math.floor((r.lk != null ? r.lk : hash2(r.rx, r.rz, 516)) * TRAIN_LOOK.length)];
    const unit = (id, col) => { const it = Town.it(id); if (!it) return null; const sl = defSlots(it); sl[0][0] = col; return Town.unit(id, sl, r.px[0], r.pz[0], 0, it); };
    const c = unit('train_loco', look[0]); if (!c) return null;
    c.units = [c]; for (let k = 0; k <= RL_CARS * 2; k++) { const u = unit(k ? 'train_car' : 'train_loco', look[k ? 1 : 0]); if (!u) return null; c.units.push(u); }
    c.units.forEach((u, k) => { u.car = c; u.flip = k & 1; u.coach = k > 1 ? 1 : 0; });
    Town.sit(c, 0, R.chance(.8) ? 'a' : 'o', 1, 4, null, R);
    for (const u of c.units) if (u.coach) this.fill(u, R.int(4, 20), R);
    Object.assign(c, { kind: 'train', mode: 'rail', tk: r.key + ':' + j, tr: { r, j, k: -2, xk: new Set(), lost: 0 }, dir: 0, head: 0, tail: 0, v: 0, dist: 0, stopT: 0, honkT: 0, seed, vmax: RL_V, empty: false, y: 0 });
    return c;
  },
  // n more passengers take free seats, then standing places
  fill(u, n, R) {
    const S = u.veh.seats, free = []; for (let j = 0; j < S.length; j++) if (!u.occ[j]) free.push(j);
    const role = () => R.chance(.62) ? 'a' : R.chance(.5) ? 'o' : 'k';
    for (; n > 0 && free.length; n--) Town.sit(u, free.splice(Math.floor(R() * free.length), 1)[0], role(), 1, 0, null, R);
    const st = []; (u.veh.stand || []).forEach((q, k) => { if (!u.sto[k]) st.push(k); });
    for (; n > 0 && st.length; n--) Town.sit(u, ~st.splice(Math.floor(R() * st.length), 1)[0], role(), 0, 0, null, R);
    return n;
  },
  // the grade under a whole train whose head is at s: the rise from its tail to its head over its length (what gravity pulls it back with)
  grade(r, s) { return (this.pt(r, s)[2] - this.pt(r, s - RL_LEN)[2]) / RL_LEN; },
  // the driver of train c: the timetable is the plan (Rail.at: where the head should be, how fast), the train a rail body. The driver only
  // sets throttle and brake (RailPhys.follow), the body moves by the forces of the rails like the roller coaster; doors open only once
  // it stands at the mark. Far from the player there is no train, only the plan: a train that comes near starts exactly on it.
  drive(c, dt, S) {
    if (c.tr.r.ln) return this.driveL(c, dt, S);   // a line: shuttles, the loco runs round its train at the termini
    const tr = c.tr, r = tr.r, q = Rail.at(r, tr.j, S); if (!q) return null; const L = Rail.tt(r).L;
    const far = c.s != null && Math.abs((((q.s - c.s) % L) + 1.5 * L) % L - L / 2) > 30;   // the clock was moved (the time of day set by hand)
    if (c.s == null || dt > .5 || far) { c.s = q.s; c.v = q.v; c.th = 0; c.br = q.v ? 0 : 1; c.err = 0; return q; }   // a train made now, or after a hitch of the clock
    if (!(dt > 0)) return q;
    const st = { s: c.s, v: c.v }, n = RailPhys.steps(dt, c.v), h = dt / n; let u = null;
    for (let i = 0; i < n; i++) {   // the plan at the end of each small step: where the train should be by then
      const p = n > 1 ? Rail.at(r, tr.j, S - dt + (i + 1) * h) : q, e = (((p.s - st.s) % L) + 1.5 * L) % L - L / 2 - (st.v + p.v) / 2 * h;
      u = RailPhys.follow(TRAIN_BODY, st, e, p.v, p.a, h, this.grade(r, st.s), null, 1.2);
    }
    c.ds = ((st.s - c.s) % L + L) % L; c.s = (st.s % L + L) % L; c.v = st.v; c.th = u.th; c.br = u.br; c.err = (((q.s - c.s) % L) + 1.5 * L) % L - L / 2;
    return q;
  },
  // A train of a trunk line (35_track_trunk.js) whose plan on its piece is over has passed the joint: the same train, its crew and
  // whoever rides it go on with the plan of the next piece, at the same place (the pieces agree on the clock a train passes a joint
  // and on its speed there). true: handed over
  hand(c, S) {
    const tr = c.tr, r = tr.r, L = (r.n - 1) * RD_STEP, e = c.s > L / 2 ? 1 : 0;
    if (!Roads.cellsReady(this.w, r.x0 - ST_G, r.z0 - ST_G, r.x1 + ST_G, r.z1 + ST_G)) return false;
    const nb = Rail.trNb(this.w.T, r, e); if (!nb) return false;
    if (!nb.hy) { const T = this.w.T, q0 = T.q, w0 = WL; T.q = 0; Rail.prof(T, T._rn || Roads.init(T), nb); T.q = q0; WL = w0; }
    const s = e ? c.s - L : c.s + (nb.n - 1) * RD_STEP, tt = Rail.tt(nb); let bj = -1, bd = 60;
    for (let j = 0; j < tt.m; j++) { const q = Rail.at(nb, j, S); if (q.off || q.d !== (e ? 1 : -1)) continue; const d = Math.abs(q.s - s); if (d < bd) { bd = d; bj = j; } }
    if (bj < 0) return false;
    c.tr = { r: nb, j: bj, k: -1, xk: new Set(), lost: 0, d: tr.d }; c.tk = nb.key + ':' + bj; c.s = s; return true;
  },
  // ---- the trains of a line (35_track_net.js): the plan moves the whole train or its loco alone, either way ----
  // The driver of a line's train: the same rail body and the same follow as on a loop, in the frame of the way the plan goes now (the
  // body runs forwards in it; between two moves it stands, so the frame turns round only at a standstill). The plan's s is the loco's end
  // towards s = L whether it hauls the train or runs round it alone: the body is the train, or the loco when it is uncoupled.
  driveL(c, dt, S) {
    const tr = c.tr, r = tr.r, q = Rail.at(r, tr.j, S); if (!q) return null;
    if (q.off) { if (c.s != null && dt > 0 && dt < .5) { c.ds = Math.abs(c.v * dt); c.s += c.v * dt; } return q; }   // (between two pieces for a moment: it rolls on as it came)
    if (c.s == null || dt > .5 || Math.abs(q.s - c.s) > 30) { c.s = q.s; c.v = q.v; c.th = 0; c.br = q.v ? 0 : 1; c.err = 0; c.ds = 0; return q; }
    if (!(dt > 0)) return q;
    const n = RailPhys.steps(dt, c.v), h = dt / n; let u = null, s = c.s, v = c.v;
    for (let i = 0; i < n; i++) {
      const p = n > 1 ? Rail.at(r, tr.j, S - dt + (i + 1) * h) : q, d = p.d || 1, st = { s: d * s, v: d * v }, one = p.mv === 'L' || !p.cp;
      u = RailPhys.follow(TRAIN_BODY, st, d * p.s - st.s - (st.v + d * p.v) / 2 * h, d * p.v, d * p.a, h, d * this.gradeL(r, s, one ? RL_U : RL_LEN, p), null, 1.2);
      s = d * st.s; v = d * st.v;
    }
    c.ds = Math.abs(s - c.s); c.s = s; c.v = v; c.th = u.th; c.br = u.br; c.err = q.s - c.s;
    return q;
  },
  // the rise along a line under a body of length len whose end towards s = L is at s (over the way it goes: + when it climbs going +s)
  gradeL(r, s, len, q) { const lo = len === RL_U ? s - RL_U : q.le > 0 ? s - RL_LEN : s - RL_U, hi = lo + len; return (this.pt(r, hi)[2] - this.pt(r, lo)[2]) / len; },
  // every unit of a line's train on its route through the points: the loco where the driver has it, the coaches behind it, or standing
  // where it left them (the plan's cm) while it runs round
  placeL(c, q) {
    const r = c.tr.r, cm = q.cp ? (q.le > 0 ? c.s - RL_U - RL_GAP - LN_LC : c.s + RL_GAP) : q.cm;
    c.units.forEach((u, k) => {
      const lo = k < 2, sc = lo ? c.s - RL_U / 2 : cm + RL_U / 2 + ((k >> 1) - 1) * (RL_U + RL_GAP), R = lo ? q.R : q.RC;
      const s0 = sc - RL_U * RL_BG, s1 = sc + RL_U * RL_BG, a = this.pt(r, s0, Rail.lane(r, R, s0)), b = this.pt(r, s1, Rail.lane(r, R, s1)), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, sl = (b[2] - a[2]) / d;
      const f = u.flip ? -1 : 1, h = RL_U / 4 / d;
      u.x = (a[0] + b[0]) / 2 + (b[0] - a[0]) * h * f; u.z = (a[1] + b[1]) / 2 + (b[1] - a[1]) * h * f; u.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) + (u.flip ? Math.PI : 0); u.tilt = Math.atan2(a[2] - b[2], d) * f; u.jy = 0;
      u.y = (a[2] + b[2]) / 2 + (b[2] - a[2]) * h * f + 1 - .5 * clamp(Math.abs(sl) * 20, 0, 1);
      u.roll = f * (lo || q.cp ? c.dist : c.dist0 || 0) / (u.veh.wr / 4); u.inst.steer = 0; u.inst.wa = 0;
    });
    if (q.cp) c.dist0 = c.dist;
    // riding in a coach while the loco runs round: say what happens
    if (q.mv === 'L' && c.tr.rr !== q.g && Walk.ride && Walk.ride.car === c && Walk.ride !== c.units[0] && Walk.ride !== c.units[1]) { c.tr.rr = q.g; if (q.R.y.includes('Q')) toast(tr('🚂 Локомотив обгоняет состав по соседнему пути, чтобы прицепиться с другого конца', '🚂 The loco runs round the train on the other track to couple at the far end'), 3200); }
  },
  // the side of the platform of station st for train c (the way it came in; a double line has a platform for each track)
  side(c, st) { return c.tr.r.ln ? Rail.pside(c.tr.r, st, c.tr.d || 1) : st.side; },
  // the next stop of train j of r after clock S: { k, dt (s until it is there), to (the stop after it) }
  next(r, j, S, q) {
    if (r.ln) {
      const [t, , P] = Rail.lt(r, j, S); let b = null;
      for (const g of Rail.stops(r, j)) { const w = ((g.ta - t) % P + P) % P; if (!b || w < b.dt) b = { k: g.k, dt: w, to: g.to }; }
      return b;
    }
    const tt = Rail.tt(r), g = tt.seg.find(g => { const d = ((q.s - g.s0) % tt.L + tt.L) % tt.L; return d <= g.D; }); if (!g) return null;
    const nk = (g.k + 1) % r.st.length, dd = ((r.st[nk].i * RD_STEP - q.s) % tt.L + tt.L) % tt.L;
    return { k: nk, dt: dd / RL_V, to: (nk + 1) % r.st.length };
  },
  // the next departure of train j of line r from station k at or after clock S: [clock, the stop it goes to], or null
  depL(r, k, j, S) {
    const [t, , P] = Rail.lt(r, j, S); let b = null;
    for (const g of Rail.stops(r, j)) if (g.k === k) { const w = ((g.td - t) % P + P) % P; if (!b || w < b[0]) b = [w, g.to]; }
    return b && [S + b[0], b[1]];
  },
  // ---- one step of a train (from Town.update): the driver moves it, every unit a chord of the loop ----
  step(c, dt, p) {
    const tr = c.tr, r = tr.r, q = this.drive(c, dt, Wx.clock()); if (!q) return;
    const L = Rail.tt(r).L; c.dist += c.ds || 0; c.ds = 0;
    if (r.ln) this.placeL(c, q); else c.units.forEach((u, k) => {   // a vehicle is a rigid chord between its bogies; its front half ahead of the middle, its back half turned round behind
      const sc = c.s - RL_U / 2 - (k >> 1) * (RL_U + RL_GAP), a = this.pt(r, sc - RL_U * RL_BG), b = this.pt(r, sc + RL_U * RL_BG), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, sl = (b[2] - a[2]) / d;
      const f = u.flip ? -1 : 1, h = RL_U / 4 / d;
      u.x = (a[0] + b[0]) / 2 + (b[0] - a[0]) * h * f; u.z = (a[1] + b[1]) / 2 + (b[1] - a[1]) * h * f; u.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) + (u.flip ? Math.PI : 0); u.tilt = Math.atan2(a[2] - b[2], d) * f; u.jy = 0;
      u.y = (a[2] + b[2]) / 2 + (b[2] - a[2]) * h * f + 1 - .5 * clamp(Math.abs(sl) * 20, 0, 1);   // the top of the rails: one cell over the bed where it is level, half a cell on a grade (the steps of the voxels)
      u.roll = f * c.dist / (u.veh.wr / 4); u.inst.steer = 0; u.inst.wa = 0;
    });
    c.y = c.units[0].y;
    // at a station: the doors open once the train stands at its mark, people get out and in
    const k = q.k >= 0 && (r.ln && !q.cp || Math.abs(c.v) < .3 && Math.abs(c.err || 0) < 2) ? q.k : -1;   // (while its loco runs round, the coaches stand at the platform)
    if (k !== tr.k) {
      if (k >= 0) tr.d = q.d;   // the way it came in: which platform of a double line
      if (k >= 0 && tr.k !== -2) this.arrive(c, r.st[k], q);
      if (k < 0 && tr.k >= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 260) Sfx.play('horn', c);
      tr.k = k;
    }
    if (k >= 0 && tr.in == null && q.left < RL_DW - 5) {
      tr.in = 1;
      const st = r.st[k], cr = this.crowd.get(st.s.name + ':' + c.tk);
      if (cr) {
        this.crowd.delete(st.s.name + ':' + c.tk);
        for (const w of cr) {
          let best = null, bd = 1e9;
          for (const u of c.units) if (u.coach) { const [x, z] = this.door(u, this.side(c, st), 1.5), d = Math.hypot(x - w.o.x, z - w.o.z); if (d < bd) { bd = d; best = { u, x, z }; } }
          if (!best) continue;
          w.pts = [[w.o.x, w.o.z], [best.x, best.z]]; w.t = 0; w.u = best.u; w.gone = 0; w.wait = 0;
        }
      }
    }
    if (k < 0) tr.in = null;
    // the horn before a level crossing; the wheels over the rail joints
    if (c.v > 5 && Math.hypot(c.x - p.x, c.z - p.z) < 700) for (const j of r.xs) {
      const sj = (j.A.rail ? j.iA : j.iB) * RD_STEP, d = r.ln ? (c.v >= 0 ? sj - c.s : c.s - RL_LEN - sj) : ((sj - c.s) % L + L) % L; if (d > c.v * 7 || tr.xk.has(j.key)) { if (d > c.v * 7 && d < L - RL_LEN) tr.xk.delete(j.key); continue; }
      tr.xk.add(j.key); Sfx.play('horn', c);
    }
    if (c.v > 5 && (Walk.ride && Walk.ride.car === c || Math.hypot(c.x - p.x, c.z - p.z) < 90) && (this.clackT -= dt) <= 0) { this.clackT = 90 / c.v; Sfx.play('clack', Walk.ride && Walk.ride.car === c ? Walk.ride : c); }
    if (c.v > 1) this.sweep(c, p);
  },
  // nobody stands in the way of a running train: whoever is on the track is pushed aside (a car too), with a blast of the horn
  sweep(c, p) {
    const you = Walk.ride, car = you && you.car.mode === 'you' ? you.car : null; if (you && !car) return;   // a passenger rides with whatever carries them
    for (const u of c.units) {
      const tx = car ? car.x : p.x, tz = car ? car.z : p.z, ty = car ? car.y : p.y, pad = car ? car.wid / 2 + .3 : .6;
      if (Math.abs(ty - u.y) > 6 || !Drive.inside(u, u.x, u.z, u.yaw, tx, tz, pad)) continue;
      const [, b] = Drive.local(u, tx, tz), sd = b < 0 ? -1 : 1, off = (u.veh.hw + pad + 1) - Math.abs(b), cs = Math.cos(u.yaw), sn = Math.sin(u.yaw);
      if (car) { car.x += cs * sd * off; car.z -= sn * sd * off; car.v = 0; Town.place(car, 0); } else { p.x += cs * sd * off; p.z -= sn * sd * off; }
      if (!(c.honkT > Render.time)) { c.honkT = Render.time + 3; Sfx.play('horn', c); toast(tr('🚂 Осторожно, поезд! Не стойте на путях', '🚂 Watch out, a train! Keep off the track'), 2400); }
      return;
    }
  },
  // is the train standing at a platform with its doors open?
  open(c) { return !!(c && c.mode === 'rail' && c.tr && c.tr.k >= 0); },
  // the side of a station seen from unit u (a half turned round sees it on its other hand)
  sd(u, side) { return u.flip ? -side : side; },
  // the door of unit u on the platform side: [x, z] outside it
  door(u, side, out) { return Drive.world(u, TRAIN_DOOR, -this.sd(u, side) * (u.veh.hw - .9 + (out || 0))); },
  // the platform level of a station (the walkers' feet)
  floor(x, z, q, far) { const g = Town.loaded(x, z) ? Ground.at(x, z, q.y + RL_PH + 2) : null; return g != null && (far ? g > q.y - 4 : Math.abs(g - q.y - RL_PH) < 3) ? g : far ? q.y : q.y + RL_PH; },   // far: off the platform (the hall, its steps, the way to town)
  // the way from [x, z] on the platform of station st through its hall: in at the middle door, across, out of the town door down the steps (and on to the gate)
  via(c, st, x, z, R, gate) {
    const r = c.tr.r, ss = st.i * RD_STEP + (st.hu || 0), sd = st.side, o = st.off || 0, p = (u, a) => this.pt(r, ss + (R() - .5) * u, sd * (a + o)).slice(0, 2);
    const P = [[x, z], p(3, RL_PW[1] - 2.5), p(4, RL_HA + RL_HD / 2), p(3, RL_HB + 6)]; if (gate) P.push([gate.x + (R() - .5) * 2, gate.z + (R() - .5) * 2]); return P;
  },
  // ---- the people of a station ----
  // A train in: in each carriage some passengers stand up and step out of the nearest door, then walk off along the platform to its end
  arrive(c, st, q) {
    const R = RNG((c.seed ^ Math.imul(st.i + 1, 40503)) >>> 0), near = Math.hypot(c.x - Walk.p.x, c.z - Walk.p.z) < 320; Sfx.play('door', c);
    if (Walk.ride && Walk.ride.car === c) toast(tr('🚉 Станция «{0}»', '🚉 Station: {0}', st.name), 2600);
    const k = c.tr.r.st.indexOf(st), home = Folk.P && Folk.s && this.stn(Folk.P, Folk.s), gate = home && home.r === c.tr.r && home.k === k ? home.gate : null;
    for (const u of c.units) {
      if (!u.coach) continue; const out = u.crew.filter(o => o.inst.hip && !o.fk); let n = Math.floor(R() * Math.min(7, out.length * .5 + 1));
      for (const o of u.crew) if (o.fk && (o.fk.ret ? o.fk.k === k : o.fk.to === k)) out.push(o), n++;   // the townsfolk: home again, or there
      for (; n > 0 && out.length; n--) {
        const f = out.findIndex(o => o.fk), o = out.splice(f >= 0 ? f : Math.floor(R() * out.length), 1)[0];
        const q0 = Drive.body(u, o.sz, o.sx, o.sy), s0 = Math.max(0, o.seat | 0);
        Town.vacate(u, o); u.crew.splice(u.crew.indexOf(o), 1); if (!near) continue;
        const [dx, dz] = this.door(u, this.side(c, st)), [px, pz] = this.door(u, this.side(c, st), 3);
        const fy = this.floor(dx, dz, st, false);
        o.inst.legs = 0; o.inst.arms = 0; o.gait = 0;
        o.brd = Drive.board(u, s0, 'out', [dx, fy, dz], q0); Drive.through(o.brd, 0, o);
        if (st.hall) { this.walk.push({ o, q: st, pts: [[dx, dz], ...this.via(c, st, px, pz, R, o.fk && o.fk.ret ? gate : null)], t: -(R() * 4 + 1), gone: 1, fi: 3 }); continue; }
        const et = st.i * RD_STEP + (R.chance(.5) ? 1 : -1) * (150 + R() * 40), e0 = Rail.edge(c.tr.r, et) + 3, end = this.pt(c.tr.r, et, this.side(c, st) * ((st.off || 0) + e0 + R() * Math.min(7, RL_PW[1] - e0)));
        this.walk.push({ o, q: st, pts: [[dx, dz], [px, pz], [end[0], end[1]]], t: -(R() * 4 + 1), gone: 1 });
      }
    }
    this.settle(c);
  },
  // standing passengers sit down where seats got free
  settle(c) { for (const u of c.units) if (u.coach) for (const o of u.crew) if (o.st != null) { const j = u.veh.seats.findIndex((s, n) => !u.occ[n]); if (j < 0) break; Town.seat(u, o, j); o.inst.legs = 1; } },
  // those who wait for the next train: a few people along the edge of the platform where the train will stand, facing the track
  wait(p, S) {
    for (const c of Town.cars) {
      if (c.mode !== 'rail') continue; const tr = c.tr, r = tr.r, tt = Rail.tt(r), q = Rail.at(r, tr.j, S); if (!q || q.k >= 0) continue;
      // the next stop of this train and how soon it is there
      const nx = this.next(r, tr.j, S, q); if (!nx) continue;
      const nk = nx.k, st = r.st[nk], key = st.s.name + ':' + c.tk; if (this.crowd.has(key)) continue;
      const ss = st.i * RD_STEP; if (nx.dt > 45) continue;
      const sd = r.ln ? Rail.pside(r, st, q.d) : st.side, so = st.off || 0;
      const mid = this.pt(r, ss); if (Math.hypot(mid[0] - p.x, mid[1] - p.z) > 280) continue;
      const R = RNG((c.seed ^ Math.imul(nk + 7, 7919)) >>> 0), list = [];
      // the residents of the town who leave on this train, and those who come back on it (they get seats now, away from the player)
      const Sd = this.depJ(r, nk, tr.j, S), out = Sd != null ? this.riders(c, nk, Sd, 0) : [], back = Sd != null ? this.riders(c, nk, Sd, 1) : [], D = Folk.D;
      for (const ag of back) {
        const o = Folk.body(ag, c.x, c.z, D); if (!o) continue; o.fk = { ag, ret: 1, k: nk };
        let ok = false; for (const u of c.units) { if (!u.coach || Walk.ride === u) continue; const j = u.veh.seats.findIndex((q, n) => !u.occ[n]); if (j < 0) continue; o.inst.legs = 1; Town.seat(u, o, j); u.crew.push(o); ok = true; break; }
        void ok;
      }
      for (let n = out.length + Math.max(0, R.int(2, 12) - out.length); n > 0; n--) {
        const a = (R() - .5) * ((st.term ? LN_LC : RL_LEN) - 40), e0 = Rail.edge(r, ss + a) + 2.5, l = sd * (so + e0 + R() * Math.min(5, RL_PW[1] - e0)), [x, z] = this.pt(r, ss + a, l), b = this.pt(r, ss + a, sd * so), ag = out[n - 1];
        const o = ag ? Folk.body(ag, x, z, D) : Life.person(R, R.chance(.62) ? 'a' : R.chance(.5) ? 'o' : 'k', R.chance(.5) ? 'm' : 'f', R.pick(TOWN_COL.skin), x, z); if (!o) continue;
        if (ag) o.fk = { ag, to: nx.to };
        o.x = x; o.z = z; o.y = Spawn.life(null, x, z, { y: st.y + RL_PH, near: 3, body: 0 }) ?? st.y + RL_PH;   /* on the platform of their station; its blocks not made: at its level by the record (71_spawn.js) */ o.yaw = Math.atan2(b[0] - x, b[1] - z) + (R() - .5) * .8; o.gait = 0; o.inst.legs = 0; o.inst.arms = 0;
        const w = { o, q: st, pts: null, t: 0, gone: 0, wait: 1 }; list.push(w); this.walk.push(w);
      }
      this.crowd.set(key, list);
    }
  },
  // one walker on a platform: along its points; true when it is done (out of sight at the end of the platform, or in the train)
  stroll(w, dt) {
    const o = w.o;
    if (o.brd) { if (Drive.through(o.brd, dt, o)) { o.brd = null; if (w.inSeat) return true; } return false; }
    if (w.wait) { o.gait = 0; return Math.hypot(o.x - Walk.p.x, o.z - Walk.p.z) > Sim.r(Sim.visR(8.5, 2.5)); }
    w.t += dt; if (w.t < 0) { o.gait = 0; return false; }
    let a = w.t * TRAIN_WALK, i = 1; const P = w.pts; while (i < P.length - 1 && a > Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])) { a -= Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); i++; }
    const A = P[i - 1], B = P[i], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, f = Math.min(1, a / l);
    o.x = A[0] + (B[0] - A[0]) * f; o.z = A[1] + (B[1] - A[1]) * f; o.y = this.floor(o.x, o.z, w.q, w.fi != null && i >= w.fi); o.yaw = Math.atan2(B[0] - A[0], B[1] - A[1]); o.gait = f < 1 ? 1 : 0;
    if (f < 1 || i < P.length - 1) return false;
    if (w.u) {
      const u = w.u, c = u.car, at = [o.x, o.y, o.z];
      if (Town.cars.indexOf(c) >= 0 && this.open(c) && this.fill1(u, o)) {
        o.brd = Drive.board(u, Math.max(0, o.seat | 0), 'in', at, Drive.body(u, o.sz, o.sx, o.sy));
        w.inSeat = 1; w.u = null; return false;
      }
      w.u = null; o.gait = 0; w.wait = 1; return false;
    }
    return w.gone;
  },
  // a walker takes a free seat (or a standing place) of unit u
  fill1(u, o) {
    let n = -1; for (let j = 0; j < u.veh.seats.length; j++) if (!u.occ[j]) { n = j; break; }
    if (n >= 0) { o.inst.legs = 1; Town.seat(u, o, n); u.crew.push(o); return true; }
    const k = (u.veh.stand || []).findIndex((s, j) => !u.sto[j]); if (k < 0) return false; Town.stand(u, o, k); u.crew.push(o); return true;
  },
  // ---- the level crossings near the player ----
  // Each has two gates, one at the kerb of each lane, before the track for the cars coming that way; three looks of a gate: the lights off,
  // the left one or the right one lit. The state comes from the timetable (Rail.xstate). Town.stepRoute asks Shut.stop (79_bascule.js).
  gate(dt, p, S) {
    const R = Sim.r(Sim.visR(10, 2.5)), seen = new Set(); let ring = null;
    for (const r of this.L) for (const j of r.xs) {
      if (Math.abs(j.x - p.x) > R || Math.abs(j.z - p.z) > R) continue; seen.add(j.key);
      let G = this.gates.get(j.key); if (!G) { G = this.mkGate(r, j); if (!G) continue; this.gates.set(j.key, G); }
      const st = Rail.xstate(r, G.s, S); G.on = st.on; G.k = st.k; this.xs.push(G); Shut.L.push(G);   // (the cars wait at it: 79_bascule.js Shut)
      const look = st.on ? 1 + (Math.floor(Render.time * 1.7) & 1) : 0;
      for (const g of G.g) { if (g.y == null) g.y = this.gy(g.x, g.z, j.yA + 4); for (const i of g.st) i.inst.open = st.k; g.cur = g.y == null ? null : g.st[look]; }
      if (st.on && Math.hypot(j.x - p.x, j.z - p.z) < 160 && (!ring || Math.hypot(j.x - p.x, j.z - p.z) < Math.hypot(ring.x - p.x, ring.z - p.z))) ring = G;
    }
    for (const k of this.gates.keys()) if (!seen.has(k)) this.gates.delete(k);
    if (ring && (this.bellT -= dt) <= 0) { this.bellT = .55; Sfx.play('xbell', ring.g[0]); }
  },
  // what the post of a gate stands on beside its way (a level crossing here, an opening bridge in 79_bascule.js): asked from above y, once the blocks are there
  gy(x, z, y) { if (!Town.loaded(x, z)) return null; const g = Ground.at(x, z, y); return g == null ? null : g; },
  mkGate(r, j) {
    const it = Town.it('rail_gate'); if (!it) return null;
    const rA = !!j.A.rail, O = rA ? j.B : j.A; if (!Roads.whole(O)) return null;   // (the road of the crossing has not come from the workers yet: gate() asks again)
    const tO = rA ? j.tb : j.ta, tR = rA ? j.ta : j.tb, sn = Math.max(.42, j.sn), w = RD_CLS[O.cls].w, a = (RL_W + 3) / sn, g = [];
    for (const sg of [1, -1]) {
      const tx = tO[0] * sg, tz = tO[1] * sg, nx = -tz, nz = tx, x = j.x - tx * a + nx * (w + 1.5), z = j.z - tz * a + nz * (w + 1.5), yaw = Math.atan2(-nx, -nz);
      const st = [0, 1, 2].map(q => { const sl = defSlots(it); sl[2][0] = q === 1 ? '#ff3a2a' : '#4a1512'; sl[3][0] = q === 2 ? '#ff3a2a' : '#4a1512'; const o = Town.make(it, sl, x, 0, z, yaw); o.rad = 10; return o; });
      g.push({ x, z, y: null, st, cur: null });
    }
    return { j, x: j.x, z: j.z, tR, hw: RL_W + 3, R: 120, rr: 900, s: (rA ? j.iA : j.iB) * RD_STEP, g, on: false, k: 0 };
  },
  // the block signals near the player (Rail.sigs, Rail.aspect): a post beside the track the trains of its way run on, its lights towards them
  sig(p, S) {
    this.ss.length = 0; const it = Town.it('rail_signal'), R = Sim.r(Sim.visR(8, 2.5)), seen = new Set(); if (!it) return;
    for (const r of this.L) Rail.sigs(r).forEach((g, k) => {
      const key = r.key + ':' + k; let o = this.sgs.get(key);
      if (!o) {
        const a = this.pt(r, g.s, g.l); if (Math.abs(a[0] - p.x) > R || Math.abs(a[1] - p.z) > R) return;
        const i = Math.round(g.s / RD_STEP); if (r.br && (r.br[i] || r.rtun[i])) return;   // (on a bridge or in a tunnel: the signal works, no post is drawn)
        const b = this.pt(r, g.s + g.d * 4, g.l), tx = (b[0] - a[0]) / 4, tz = (b[1] - a[1]) / 4, yaw = Math.atan2(tz, -tx);   // (+x of the model towards the trains coming)
        o = { x: a[0], z: a[1], y0: a[2], y: null, cur: null, st: ['#ff3a2a', '#ffc21a', '#3aff6a'].map((c, q) => { const sl = defSlots(it); sl[2 + q][0] = c; const u = Town.make(it, sl, a[0], 0, a[1], yaw); u.rad = 8; return u; }) };
        this.sgs.set(key, o);
      }
      if (Math.abs(o.x - p.x) > R || Math.abs(o.z - p.z) > R) return; seen.add(key);
      if (o.y == null && Town.loaded(o.x, o.z)) o.y = Ground.at(o.x, o.z, o.y0 + 4);
      o.cur = o.y == null ? null : o.st[Rail.aspect(r, g, S)]; this.ss.push(o);
    });
    for (const k of this.sgs.keys()) if (!seen.has(k)) this.sgs.delete(k);
  },
  // drawn with the street (Town.draw)
  each(one) { for (const w of this.walk) one(w.o); for (const G of this.xs) for (const g of G.g) if (g.cur) { g.cur.y = g.y; one(g.cur); } for (const o of this.ss) if (o.cur) { o.cur.y = o.y; one(o.cur); } },
  // ---- townsfolk who go by train (the station halls) ----
  // Now and then a resident of a town with a station spends a day in the next town of the line: out on a morning train, back on an
  // afternoon one (Train.plan, a fixed visit of Folk.day to the gate: the point of the town's streets nearest the hall). The person walks
  // there and is away until the return: Train gives the same people their bodies on the platform, in the seats and at the doors (Train.wait,
  // Train.arrive). All of it from the seed, the day and the timetable, so every device sees the same people on the same trains.
  // the world clock (Wx.clock) at hour h of day D of Folk, and the hour of clock S on day D
  // the world clock (Wx.clock: 60 per hour of Life.T) at 7:00 of day D: a function of D alone. It was the live clock minus the time of day,
  // the same while Life.T and Walk.dayT agree, but a hidden input of a resident's day all the same (tools/gen.test.mjs determinism)
  c7(D) { return (D * 24 + 7) * 60; },
  clk(D, h) { return this.c7(D) + (h >= 7 && h < 21 ? (h - 7) / 14 * DAY_S : DAY_S + ((h - 21 + 24) % 24) / 10 * NIGHT_S); },
  hr(D, S) { return Life.hourOf(clamp(S - this.c7(D), 0, CYC_S - .01)); },
  // the station of town s and the gate of its streets towards the hall (cached on its plan P), or null
  stn(P, s) {
    if (P.rl !== undefined) return P.rl; P.rl = null; const T = P.L && P.L.T; if (!T || !Rail.ok(T)) return null;   // the land of the town only: a day must not depend on what is loaded
    const D = s.R + 700; let st = null;
    for (const r of Rail.list(T, s.x - D, s.z - D, s.x + D, s.z + D, 1)) r.st.forEach((q, k) => { if (!st && q.hall && Math.abs(q.s.x - s.x) < .5 && Math.abs(q.s.z - s.z) < .5) st = { r, q, k }; });
    if (!st) return null;
    const { r, q } = st, ss = q.i * RD_STEP + q.hu, [dx, dz] = this.pt(r, ss, q.side * (RL_HB + 6)), d = Math.hypot(dx - s.x, dz - s.z) || 1, f = (s.R - 14) / d, nv = Folk.nav(P);
    const n = Folk.snap(P, nv, s.x + (dx - s.x) * f, s.z + (dz - s.z) * f); if (n < 0) return null;
    const [gx, gz] = Folk.rep(P, nv, n);
    st.gate = { x: gx, z: gz, snap: 1, rl: 1, nm: '🚉 ' + tr('вокзал «{0}»', '{0} station', q.name) }; st.door = [dx, dz];
    st.back = (Math.hypot(gx - dx, gz - dz) + RL_HD + 40 + RL_LEN / 2) / TRAIN_WALK + 8;   // the longest walk from a door of a train to the gate (s)
    return P.rl = st;
  },
  // the clock of the first departure of train j from station k of loop r at or after clock S
  depJ(r, k, j, S) { if (r.ln) { const o = this.depL(r, k, j, S); return o && o[0]; } const tt = Rail.tt(r), g = tt.seg.find(g => g.k === k); if (!g) return null; const base = g.t0 - tt.ph - j * tt.P / tt.m; return base + Math.ceil((S - base) / tt.P - 1e-9) * tt.P; },
  // the clock of the first departure from station k of loop r at or after clock S: [S, train]
  dep(r, k, S) {
    if (r.ln) { let b = null; for (let j = 0; j < Rail.tt(r).m; j++) { const o = this.depL(r, k, j, S); if (o && (!b || o[0] < b[0])) b = [o[0], j, o[1]]; } return b; }
    const tt = Rail.tt(r), g = tt.seg.find(g => g.k === k); if (!g) return null; let b = null;
    for (let j = 0; j < tt.m; j++) { const base = g.t0 - tt.ph - j * tt.P / tt.m, t = base + Math.ceil((S - base) / tt.P - 1e-9) * tt.P; if (!b || t < b[0]) b = [t, j]; }
    return b;
  },
  // a day out by train for resident ag on day D (a fixed visit of Folk.day), or null
  plan(P, ag, D, wd) {
    if (ag.role === 'k' || Folk.works(ag, wd)) return null; const st = this.stn(P, P.s); if (!st) return null;
    const R = Folk.R(ag.seed, 977, D); if (R() >= (wd > 4 ? .2 : .09) * (.55 + ag.go)) return null;
    const lim = Folk.eve(ag.role) - .15;   // home before the end of the person's day (Folk.day)
    const { r, k } = st, ns = r.st.length, o = this.dep(r, k, this.clk(D, R.range(8, 11.5))); if (!o || o[2] === -1) return null;   // (-1: the train goes on to another piece of a trunk line; a day out there is not planned yet)
    const h0 = this.hr(D, o[0] - RL_DW - 50); if (h0 < 7.6) return null;
    let b = null, h1 = 0;   // the train home: the first after a random hour of the afternoon, or an earlier one if that is too late for the person's day
    for (let t = R.range(15.2, lim - 1.6), i = 0; i < 3 && !b; i++, t -= 1.8) { const c = this.dep(r, k, this.clk(D, t) + RL_DW); if (!c || c[0] <= o[0]) break; h1 = this.hr(D, c[0] - RL_DW + st.back); if (h1 <= lim) b = c; }
    if (!b || h1 - h0 < 3) return null;
    const to = r.st[o[2] != null ? o[2] : (k + 1) % ns];
    return { fx: 1, p: st.gate, s: h0, d: h1 - h0, e: '🚆', tx: '🚆 ' + sexed(ag.sex, tr('уехал{g:|а} на поезде в {0}', 'has gone by train to {0}', to.name)), rl: { j0: o[1], S0: o[0], j1: b[1], S1: b[0], k, to: o[2] != null ? o[2] : (k + 1) % ns } };
  },
  // the residents of the town near the player who leave on (out) or come back on (back) train c at its next stop k, whose departure is S
  riders(c, k, S, back) {
    const P = Folk.P, s = Folk.s; if (!P || !s || Folk.D == null) return []; const st = this.stn(P, s); if (!st || st.r !== c.tr.r || st.k !== k) return [];
    const L = []; for (const ag of Folk.pop(P, s)) { const day = Folk.day(P, ag, Folk.D); for (const v of day.V) { const t = v.rl; if (t && (back ? t.j1 === c.tr.j && Math.abs(t.S1 - S) < 2 : t.j0 === c.tr.j && Math.abs(t.S0 - S) < 2)) L.push(ag); } }
    return L;
  },
  // ---- the player ----
  tap(c) {
    const k = c.car || c, r = k.tr && k.tr.r; if (!r) return; Sfx.play('horn', k);
    const q = Rail.at(r, k.tr.j, Wx.clock()), tt = Rail.tt(r); let nm = '';
    if (q && q.k >= 0) nm = r.st[q.k].name; else if (q) { const nx = this.next(r, k.tr.j, Wx.clock(), q); if (nx) nm = r.st[nx.k].name; } void tt;
    const thru = r.jn && (r.jn[0] || r.jn[1]);
    if (thru && q && q.k < 0) { const g = Rail.stops(r, k.tr.j).find(g => g.ta > q.t); nm = g ? r.st[g.k].name : Rail.trAhead(this.w.T, r, q.d) || '…'; }   // (the next stop may be on a piece ahead)
    const names = r.st.map(s => s.name);
    const msg = q && q.k >= 0 ? tr('Поезд стоит на станции «{0}», двери открыты: заходите!', 'The train stands at {0}, the doors are open: get in!', nm)
      : thru ? tr('Поезд идёт по магистрали без конца, от города к городу. Следующая станция: «{0}»', 'The train runs on the trunk line, on and on from town to town. Next station: {0}', nm)
      : r.ln ? tr('Поезд идёт по линии {0}. Следующая станция: «{1}»', 'The train runs on the line {0}. Next station: {1}', names.join(' ↔ '), nm)
      : tr('Поезд идёт по кольцу {0}. Следующая станция: «{1}»', 'The train runs round the loop {0}. Next station: {1}', names.join(' → '), nm);
    toast('🚆 ' + msg, 4200);
  },
};
// The light inside the carriages: after dark (or in a tunnel) the row of ceiling lamps of every half coach lights its saloon, the faces of
// the passengers at the windows and a little of the platform beside it (a light under a roof, 57_beam.js: it reaches through the walls).
const TRAIN_LIT = { y: 14, r: 34, c: [1.55, 1.4, 1.05], far: 320 };
Beam.on('train', cam => {
  const e = cam.eye, L = TRAIN_LIT; if (!Town.cars.length) return;
  for (const c of Town.cars) {
    if (c.mode !== 'rail') continue; const dark = Lamps.dark || c.units[0].rf; if (!dark) continue;
    for (const u of c.units) { if (!u.coach || Math.hypot(u.x - e[0], u.z - e[2]) > L.far) continue; Beam.add(u.x, u.y + L.y, u.z, 0, -1, 0, L.c[0], L.c[1], L.c[2], L.r, 0, 1, 0); }
  }
});

// ---------- chairlifts and skis on the snowy slopes ----------
// The lifts are a pure function of the seed (35_ski.js: Terr.lifts, SkiGen.draw: the stations, the towers, the cable). Here the chairs go
// round: a loop of the cable (up on the +v line, round the bull wheel at the top, down on the -v line, round the wheel at the bottom) at
// LIFT.v, the chairs evenly spaced on it. The cable is a rail body of the one rail physics (09_rphys.js, like the trains and the roller
// coasters): the drive at the bull wheel is its agent and keeps it on the world clock (Wx.clock: where the cable is at time t, so every
// device sees the same chairs in the same places) with throttle and brake alone, against the friction of the sheaves and the weight of a
// rider on the way up (the empty chairs balance up and down).
// The player gets on at the bottom: standing on the platform by the line, the usual button seats them on a chair coming round the wheel
// (Drive.find: only there). On the way up one cannot get off (Drive.exit); the chair sets them down on the top platform by itself. There
// a rack holds skis and snowboards (vehicles of the street, Town.cars, kind 'ski'): the usual button puts the player on them, and down
// the slope they go (78_glide.js: on snow they glide, anywhere else they barely move). Skis left anywhere go back to the rack once the
// player is far away (the staff fetch them).
// the skis at the top: [kind, w out of the station towards the slope, v across the line]; they lie along the line, tips downhill, on the
// aprons of packed snow beside the path of the chairs (a chair sweeps 0…6 cells to either side of the middle; 35_ski.js SkiGen.draw)
const SKI_RACK = [['ski_pair', 8.5, 10.5], ['ski_pair', 8.5, -10.5], ['ski_pair', 8.5, -13], ['snowboard', 8.5, 13], ['snowboard', 8.5, 15]];
TOWN_VEH.lift_chair = { pax: 1, hip: 8, hw: 3, sh: 9, seats: [[-6, 6], [6, 6]] };   // pax: a passenger seat, no horn or radio TOWN_EMO.lift_chair = '🚠';

const LIFT_BODY = { a: 1.2, b: 3, mu: .002, air: 0 }, LIFT_KG = { chair: 60, cable: 1.6, rider: 80 };   // the cable (RailPhys): drive, brake, sheaves; kg a chair, a cell of cable, a rider

const Lift = {
  w: null, Q: new Map(), live: new Map(), t: 0, rideT: 0,
  nearR() { return Sim.visR(9, 3); },
  farR() { return Sim.visR(9, 3.6); },
  reset(w) { this.w = w; this.Q = new Map(); this.live = new Map(); this.t = 0; },
  // ---- the loop of a lift: its length and the place, height and heading of a chair at s along it ----
  loop(r) { const R = LIFT.r, Lc = r.D + 4 * R; return { Lc, P: 2 * Lc + 2 * Math.PI * R }; },
  at(r, L, s) {
    const R = LIFT.r, { Lc, P } = L, q = ((s % P) + P) % P; let u, v, hu, hv;
    if (q < Lc) { u = -2 * R + q; v = R; hu = 1; hv = 0; }
    else if (q < Lc + Math.PI * R) { const a = (q - Lc) / R; u = r.D + 2 * R + R * Math.sin(a); v = R * Math.cos(a); hu = Math.cos(a); hv = -Math.sin(a); }
    else if (q < 2 * Lc + Math.PI * R) { u = r.D + 2 * R - (q - Lc - Math.PI * R); v = -R; hu = -1; hv = 0; }
    else { const a = (q - 2 * Lc - Math.PI * R) / R; u = -2 * R - R * Math.sin(a); v = -R * Math.cos(a); hu = -Math.cos(a); hv = Math.sin(a); }
    const { dx, dz } = r, x = r.x + dx * u - dz * v, z = r.z + dz * u + dx * v, hx = dx * hu - dz * hv, hz = dz * hu + dx * hv;
    return [x, z, liftCable(r, clamp(u, -2 * R, r.D + 2 * R)) - LIFT.hang, Math.atan2(hx, hz), q];
  },
  // where the k-th chair is at the clock S (an even spacing of about LIFT.gap)
  sOf(L, k, S) { const n = Math.max(4, Math.round(L.P / LIFT.gap)); return S * LIFT.v + k * L.P / n; },
  // the cable st { s, v } over dt up to the clock S: the drive follows the plan (s = S·LIFT.v, the nearest lap of it) through RailPhys;
  // sl: the grade it feels (a rider going up: their share of the weight of the loop times the grade of the line, else 0)
  cable(st, L, S, dt, sl) {
    if (!(dt > 0)) return; const n = RailPhys.steps(dt, st.v), h = dt / n;
    for (let j = 1; j <= n; j++) { let e = (S - dt + (j - 1) * h) * LIFT.v - st.s; e -= Math.round(e / L.P) * L.P; RailPhys.follow(LIFT_BODY, st, e, LIFT.v, 0, h, sl, null, 1); }
  },
  // the grade a rider on the way up makes the loop feel
  load(r, L, n) { const up = r.y1 - r.y0, M = n * LIFT_KG.chair + L.P * LIFT_KG.cable + LIFT_KG.rider; return LIFT_KG.rider / M * up / Math.hypot(r.D, up); },
  // ---- the lifts near the player: a car of chairs for each (one unit a chair), the skis of the rack at its top ----
  update(dt, p) {
    const w = this.w; if (!w || !w.inf || !Town.ready()) return;
    for (const [id, c] of this.live) if (Town.cars.indexOf(c) < 0) this.live.delete(id);
    if ((this.t -= dt) > 0) return; this.t = .5;
    const T = w.T, want = new Set(), mine = Walk.ride && Walk.ride.car, nr = this.nearR(), fr = this.farR();
    Facts.begin();
    for (const r of T.lifts(p.x - nr, p.z - nr, p.x + nr, p.z + nr, [], this.of)) {
      if (Math.hypot((r.x + r.x2) / 2 - p.x, (r.z + r.z2) / 2 - p.z) > nr + r.D / 2) continue;
      want.add(r.key); if (!this.Q.has(r.key)) this.Q.set(r.key, { r, L: this.loop(r) });
      for (let k = 0; k < SKI_RACK.length; k++) { const id = r.key * 8 + k; if (!this.live.has(id)) this.ski(id, r, k); }
    }
    for (const [k, q] of this.Q) if (!want.has(k) && !(mine && mine.lk === k)) this.Q.delete(k);
    for (let i = Town.cars.length - 1; i >= 0; i--) { const c = Town.cars[i]; if (c.mode === 'lift' && !c.hoist && !this.Q.has(c.lk)) Town.cars.splice(i, 1); }
    for (const [k, q] of this.Q) if (!Town.cars.some(c => c.mode === 'lift' && c.lk === k)) this.make(q);
    for (const [id, c] of this.live) {
      if (c === mine) continue; const r = this.Q.get(c.lk), d = Math.hypot(c.x - p.x, c.z - p.z);
      if (!r || d > fr) { const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); this.live.delete(id); }
    }
  },
  make(q) {
    const { r, L } = q, it = Town.it('lift_chair'); if (!it) return null; const n = Math.max(4, Math.round(L.P / LIFT.gap)), S = Wx.clock();
    const look = [['#2f6fd8', '#c9ccd2'], ['#d8443c', '#c9ccd2'], ['#f2c83a', '#3a3f46'], ['#3e8948', '#c9ccd2']][(r.seed >>> 0) % 4];
    const units = []; for (let k = 0; k < n; k++) { const sl = defSlots(it); sl[0][0] = look[0]; sl[1][0] = look[1]; const a = this.at(r, L, this.sOf(L, k, S)), u = Town.unit('lift_chair', sl, a[0], a[1], a[3], it); if (!u) return null; units.push(u); }
    const c = units[0]; c.units = units; for (const u of units) u.car = c;
    Object.assign(c, { id: 'lift:' + r.key, kind: 'lift', mode: 'lift', lk: r.key, q, cab: { s: S * LIFT.v, v: LIFT.v }, dir: 0, head: 0, tail: 0, v: LIFT.v, dist: 0, stopT: 0, honkT: 0, empty: false, vmax: LIFT.v });
    Spawn.track(c); this.step(c, 0, Walk.p); return c;
  },
  // the chairs where the clock says; bull-wheel pilot drives RailPhys.follow in EXACT, analytical clock in PLAN/COARSE
  step(c, dt, p) {
    if (c.hoist) return Hoist.step(c, dt, p);   // (the car of a lift in a building: 77_hoist.js)
    const { r, L } = c.q, S = Wx.clock(), me = Walk.ride && Walk.ride.car === c ? Walk.ride : null, st = c.cab, n = c.units.length;
    const sl = me && me.lq < L.Lc ? this.load(r, L, n) : 0;
    const kit = {
      plan: () => { st.s = S * LIFT.v; st.v = LIFT.v; },
      exact: (_o, _t, sdt) => this.cable(st, L, S, sdt, sl),
    };
    Sim.step(c, [Sim.R * 2, this.nearR() + r.D], kit, S, dt);
    c.units.forEach((u, k) => {
      const a = this.at(r, L, st.s + k * L.P / n); u.x = a[0]; u.z = a[1]; u.y = a[2]; u.yaw = a[3]; u.lq = a[4]; u.v = st.v; u.jy = 0;
      u.tilt = .035 * Math.sin(S * 1.3 + k * 2.1); u.bank = .045 * Math.sin(S * .9 + k * 1.7); u.bp = 0; u.bx = 0;
    });
    c.bank = c.units[0].bank; c.v = st.v; c.dist += st.v * dt;
    if (me && me.lq > L.Lc - 7 && me.lq < L.Lc + 2) this.off(c, me, r);
  },
  off(c, u, r) {
    Drive.exit(true); const p = Walk.p, R = LIFT.r, uu = r.D - 3, v = R + 4;
    p.x = r.x + r.dx * uu - r.dz * v; p.z = r.z + r.dz * uu + r.dx * v; p.y = r.y1 + 1; p.vy = 0; p.yaw = Math.atan2(-r.dx, -r.dz);
    toast(tr('🎿 Верхняя станция! Лыжи и сноуборды лежат на снегу в конце площадки: подойди и вставай на них. Вниз по склону — джойстиком', '🎿 The top station! Skis and snowboards lie on the snow at the end of the platform: walk up and step on. Down the slope with the joystick'), 4200);
  },
  // can one get on this chair now: at the bottom, round the bull wheel and the first cells of the way up
  open(u) { if (u.car.hoist) return Hoist.open(u); const q = u.car.q; if (!q || u.lq == null) return false; const { L } = q, R = LIFT.r, P = L.P; return u.lq > P - Math.PI * R * .9 || u.lq < 2 * R + 3; },
  // what a rider hears: getting on, and asking for the way out where there is none
  hail(c) { return c.hoist ? Hoist.hail() : tr('🚠 Кресло подхватило тебя, рама опустилась. Наверху оно само высадит на площадку', '🚠 The chair scooped you up and the bar came down. At the top it sets you down on the platform by itself'); },
  out(c) { return c.hoist ? Hoist.out(c) : null; },   // where a rider leaves to, when the car has but one way out
  stay(c) { return c.hoist ? Hoist.stay(c) : tr('🚠 Сиди! Кресло само высадит тебя на верхней станции', '🚠 Stay seated! The chair sets you down at the top station by itself'); },
  // ---- the skis at the top: lying on the platform by its rail ----
  rack(r, k) { const [, w, v] = SKI_RACK[k], uu = r.D - w; return [r.x + r.dx * uu - r.dz * v, r.z + r.dz * uu + r.dx * v, Math.atan2(-r.dx, -r.dz)]; },
  ski(id, r, k) {
    const [x, z, yaw] = this.rack(r, k), kind = SKI_RACK[k][0], it = Town.it(kind); if (!it) return null;
    const sl = defSlots(it), H = ['#2f6fd8', '#d8443c', '#e8862a', '#3e8948', '#f2c83a', '#e86a9a'], i = ((r.seed >>> 0) + k * 7) % H.length; sl[0][0] = H[i];
    const u = Town.unit(kind, sl, x, z, yaw, it); if (!u) return null;
    Object.assign(u, { units: [u], car: u, kind: 'ski', lk: r.key, edge: true, vmax: 30, v: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, mode: 'park', dir: 1, tilt: 0, y: r.y1 + 1, empty: false, ski: id });
    Spawn.track(u); this.live.set(id, u); return u;
  },
  // the lifts within reach, for the 🔍 list of the big map
  // (the generator's own answer, whole: for a list somebody asked for, not for a frame)
  near(x, z, R) { const w = this.w; return w ? w.T.lifts(x - R, z - R, x + R, z + R, []) : []; },
  // the lift of a cell of the ski grid as far as the page knows it: a fact of the seed that a worker works out (Facts 'lift', 32_land.js).
  // The page used to look for the lifts of the cells around itself, twice a second: a snowy slope is looked for at points all over a cell
  // (Terr.lift), and every new game began with a second in here (the first frames of the walk: the plans of the regions those points lie in)
  of(gx, gz) { return Facts.get('lift', gx, gz); },
};

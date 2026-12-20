// ---------- windmills and wind turbines: what turns ----------
// Where they stand and what is built of blocks is a pure function of the seed (35_mill.js: Terr.mills, MillGen.draw). Here are the
// bodies: a machine near the player is a vehicle of Town.cars (kind 'mill', mode 'mill') of two or three units: the rotor (the sails of
// a mill, the wheel of a wind pump, the blades of a turbine), the head that carries it and turns into the wind (the cap of a tower
// mill, the buck of a post mill, the gearbox and the tail of a pump, the nacelle of a turbine) and, for a turbine, its tower.
//
// THE ROTOR IS A RAIL BODY (09_rphys.js, as the cable of a chairlift and a train): its way is the circle its tips run round, st.s the
// distance a tip has gone, st.v its speed. Nobody sets its angle. The PLAN is the wind run of the world clock (Wind.run, the closed
// integral of the slow wind): a tip runs tsr times as far as the air goes by, so at the clock t the rotor of every device stands at
// the same angle, after any pause and at any frame rate (Mill.plan). The AGENT is the miller (the controller of a turbine): with the
// two inputs of a rail body, throttle (how much sail is set, the pitch of the blades: what the wind may pull, more in more wind) and
// the brake, he keeps the rotor on the plan while the wind is between the wind it starts in and the wind it is stopped in (MILL_KIND
// vin, vout), and otherwise brings it to rest in its rest position (the sails of a mill in a cross, a blade of a turbine up) and
// holds it on the brake (Mill.miller). The wind at a mill is the wind of the clock times its place (m.e) with the squalls of the
// world and the storm over the mill itself (Mill.wind): pure functions of the clock and the place.
// THE HEAD follows the mean wind of the clock (Wind.mean, without the quick wobble no cap can follow) at no more than MILL_YAW a
// second: the fantail, the tail pole, the yaw drive.
// The models are drawn here once per look (bakeItem, as the cars and the ships are) in voxels of the size their real measures need
// (model.vs): a rotor of 52 m does not fit the 5 cm voxels of the furniture. A rotor and a head block nobody (one walks under the
// sails); the tower of a turbine and the buck of a post mill are solid.
const MILL_YAW = .02, MILL_SCAN = .5;
// the bodies: a — what the wind pulls at full sail in a wind of 6 m/s (cells/s² at the tip; it grows with the square of the wind, and
// a miller can always haul the sails round by hand: amin), b — the brake, mu — the bearings; rest — where it is parked
const MILL_BODY = {
  dutch: { a: 7, amin: .6, b: 9, mu: .002, air: 0, rest: Math.PI / 4 },
  tower: { a: 7, amin: .6, b: 9, mu: .002, air: 0, rest: Math.PI / 4 },
  medit: { a: 6, amin: .6, b: 8, mu: .002, air: 0, rest: Math.PI / 4 },
  post: { a: 6, amin: .6, b: 8, mu: .002, air: 0, rest: Math.PI / 4 },
  pump: { a: 8, amin: .4, b: 8, mu: .003, air: 0, rest: 0 },
  turbine: { a: 22, amin: 1.5, b: 30, mu: .001, air: 0, rest: 0 },
};
const Mill = {
  w: null, Q: new Map(), M: new Map(), t: 0,
  reset(w) { this.w = w; this.Q = new Map(); this.t = 0; },
  on() { const w = this.w; return !!w && w.inf; },
  // the site of a cell as far as the page knows it: a fact of the seed that a worker works out (undefined while it is not known)
  of(kind, gx, gz) { return Facts.get(kind, gx, gz); },

  // ---- the law of the rotor: pure functions of the clock (tests call them without a world) ----
  // the wind at a machine at the clock t (m/s): the slow wind of the clock times the wind of its place
  wind(m, t) { return MILL.ms * Wind.k * m.e * Math.max(0, Wind.base(t)); },
  // … and the strongest it blows there now: with the gust front at its place and the storm over the mill (0…1 rain, thunder)
  gust(m, t, rain, thunder) { return (this.wind(m, t) + MILL.ms * m.e * Wind.gust(m.x, m.z, t)) * (1 + .5 * (rain || 0) + .9 * (thunder || 0)); },
  // does the miller let it turn: the wind is enough to work in and not so strong that the sails are furled
  runs(K, m, t, rain, thunder) { return this.wind(m, t) >= K.vin && this.gust(m, t, rain, thunder) <= K.vout; },
  // the plan: how far a tip has run by the clock t and how fast it goes (cells; 5 cells a metre)
  // (tsr times the wind, and never faster than the tips were made for, K.vt: the governor of a turbine, the reefed sails of a mill)
  plan(K, m, t) { const c = Math.min(K.tsr * MILL.ms * Wind.k * m.e, K.vt / Wind.top) * 5; return { s: c * Wind.run(t), v: c * Wind.base(t), a: c * Wind.rise(t) }; },
  // the turn of the rotor (radians) a place s of its tips stands for, and turns a minute at tip speed v
  ang(K, s) { return s / K.R; },
  rpm(K, v) { return v / K.R * 60 / TAU; },
  // The miller and the step of the body over dt up to the clock t: on the plan while it runs (the nearest of the places that look the
  // same: a rotor of nb blades is the same every 1/nb of a turn), else to the rest position and held there. on: does it run.
  miller(K, B, st, m, t, dt, on) {
    if (!(dt > 0)) return; const n = RailPhys.steps(dt, st.v), h = dt / n, P = TAU * K.R / K.nb, vw = this.wind(m, t);
    const body = { a: Math.max(B.amin, B.a * (vw / 6) * (vw / 6)), b: B.b, mu: B.mu, air: B.air };
    for (let j = 1; j <= n; j++) {
      const tt = t - dt + (j - 1) * h, p = on ? this.plan(K, m, tt) : null; let e = (on ? p.s : B.rest * K.R) - st.s;
      if (on) e -= Math.round(e / P) * P; else e -= Math.floor((e + 2) / P) * P;   // (a rotor does not turn back: it is parked in the next rest position ahead, or where it stands within two cells of one)
      RailPhys.follow(body, st, e, on ? p.v : 0, on ? p.a : 0, h, 0, null, on ? 1.2 : .6);
    }
  },
  // where the head looks at the clock t: the heading of its front, into the mean wind (model +z → (sin, cos), as Town.mat turns it)
  into(t) { const d = Wind.mean(t); return Math.atan2(-Math.cos(d), -Math.sin(d)); },
  // a point of the rotor in the world: r cells from the axle at the angle phi in its plane, the head at the heading yaw (the pose
  // Mill.step gives the rotor, written out: tests ask what the sails sweep)
  at(kind, m, yaw, r, phi) {
    const K = MILL_KIND[kind], B = MILL_BODY[kind], ts = -Math.sin(K.tilt), tc = Math.cos(K.tilt), sn = Math.sin(yaw), cs = Math.cos(yaw), a = r * Math.cos(phi), b = r * Math.sin(phi);
    return [m.x + .5 + sn * K.ov + a * cs + b * sn * ts, m.y + 1 + K.hub + b * tc, m.z + .5 + cs * K.ov - a * sn + b * cs * ts];
  },
  yaw(y, t, dt) { let e = this.into(t) - y; e -= Math.round(e / TAU) * TAU; return y + clamp(e, -MILL_YAW * dt, MILL_YAW * dt); },

  // ---- the machines near the player ----
  update(dt, p) {
    const w = this.w; if (!this.on() || !Town.ready()) return;
    if ((this.t -= dt) > 0) return; this.t = MILL_SCAN;
    const T = w.T, want = new Map(), of = this.of, look = (kind, G, R, far) => {
      for (let gz = Math.floor((p.z - R) / G); gz <= Math.floor((p.z + R) / G); gz++) for (let gx = Math.floor((p.x - R) / G); gx <= Math.floor((p.x + R) / G); gx++) {
        if (kind === 'wfarm') { const P = T.farmPlan(gx, gz); const D = Math.min(MILL_KIND.turbine.far, far) * 1.12; if (!P || P.x0 > p.x + D || P.x1 < p.x - D || P.z0 > p.z + D || P.z1 < p.z - D) continue; }   // (a row out of reach is not sited: 35_mill.js farmPlan)
        const r = of(kind, gx, gz); if (!r) continue; const K = MILL_KIND[r.kind];
        r.ms.forEach((m, i) => { const id = kind + ' ' + r.key + ' ' + i, d = Math.hypot(m.x - p.x, m.z - p.z); if (d < Math.min(K.far, far) * (this.Q.has(id) ? 1.12 : 1)) want.set(id, { r, m, K, id }); });
      }
    };
    Facts.begin(); const far = Math.max(1400, w.farR ? w.farR() : 1400);
    look('mill', ST_G, 2600 + MILL.rv, far); look('wfarm', MILL_FG, Math.min(MILL_KIND.turbine.far, far) + MILL.rf, far);
    for (const [id, c] of this.Q) if (!want.has(id) || Town.cars.indexOf(c) < 0) { const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); this.Q.delete(id); }
    // a machine appears when its models are there: a worker draws them (ask), or, with no worker, one model a scan is drawn here
    let drawn = 0; for (const [id, q] of want) if (!this.Q.has(id)) {
      const L = this.looks(q.r); let ready = true; for (const key of [L.rotor, L.head, L.tower]) if (key && !this.M.has(key)) { ready = false; if (!this.ask(key) && !drawn++) this.it(key); }
      if (ready) this.Q.set(id, this.make(q));
    }
  },
  // the storm over a machine now (the weather map: rain, thunder), 0 where the map does not reach
  storm(m) { return typeof Wx !== 'undefined' && Wx.at ? [Wx.at(m.x, m.z, 1), Wx.at(m.x, m.z, 2)] : [0, 0]; },
  make(q) {
    const { r, m, K } = q, B = MILL_BODY[r.kind], L = this.looks(r), t = Wx.clock(), yaw = this.into(t), cx = m.x + .5, cz = m.z + .5;
    const U = (key, ghost) => { const it = this.it(key, L); const u = Town.unit('mill', defSlots(it), cx, cz, yaw, it); u.far = K.far; this.solid(u, ghost); return u; };
    const rotor = U(L.rotor, 1), head = U(L.head, r.kind !== 'post'), units = [rotor, head]; if (L.tower) units.push(U(L.tower, 0));
    const c = rotor; c.units = units; for (const u of units) { u.car = c; u.v = 0; }
    const st = this.storm(m), on = this.runs(K, m, t, st[0], st[1]), pl = this.plan(K, m, t);
    Object.assign(c, { kind: 'mill', mode: 'mill', mill: q, lk: 'mill ' + q.id, rot: { s: on ? pl.s : B.rest * K.R, v: on ? pl.v : 0 }, hy: yaw, run: on, dir: 0, head: 0, tail: 0, v: 0, dist: 0, stopT: 0, honkT: 0, empty: false, far: K.far, vmax: 0 });
    Spawn.track(c); this.step(c, 0); return c;
  },
  // the solid shape of a unit in the cells of the world (Town.topU): the top of each of its columns, or nothing for a ghost
  solid(u, ghost) {
    const M = u.it.model, vs = M.vs, s = M.size; u.len = s[2] * vs; u.wid = s[0] * vs;
    if (ghost) { u.cw = u.cd = 1; u.hc = Mill._no || (Mill._no = new Uint8Array(1)); return; }
    if (!M.whc) { const cw = Math.ceil(u.wid), cd = Math.ceil(u.len), hc = new Uint8Array(cw * cd), g = vs * 4;   // (the model's own field is in cells of four voxels)
      for (let k = 0; k < cd; k++) for (let i = 0; i < cw; i++) { const a = Math.min(M.cd - 1, Math.floor((k + .5) / g)), b = Math.min(M.cw - 1, Math.floor((i + .5) / g)), v = M.hmap[a * M.cw + (M.cw - 1 - b)]; hc[k * cw + i] = v ? Math.min(255, Math.max(1, Math.round(v * vs))) : 0; }
      M.whc = hc; M.wcw = cw; M.wcd = cd; }
    u.hc = M.whc; u.cw = M.wcw; u.cd = M.wcd;
  },
  // the units where the clock and the wind say: the head into the wind, the rotor in front of it at the angle of its body
  step(c, dt) {
    const { r, m, K } = c.mill, B = MILL_BODY[r.kind], t = Wx.clock(), st = this.storm(m), cx = m.x + .5, cz = m.z + .5, y0 = m.y + 1;
    c.run = this.runs(K, m, t, st[0], st[1]); this.miller(K, B, c.rot, m, t, dt, c.run);
    const yaw = c.hy = dt > 0 ? this.yaw(c.hy, t, dt) : c.hy, ux = Math.sin(yaw), uz = Math.cos(yaw), rotor = c.units[0], head = c.units[1], tower = c.units[2];
    const RM = rotor.it.model, HM = head.it.model, hub = y0 + K.hub;
    rotor.x = cx + ux * K.ov; rotor.z = cz + uz * K.ov; rotor.y = hub - RM.size[1] / 2 * RM.vs; rotor.yaw = yaw; rotor.bank = this.ang(K, c.rot.s) % TAU; rotor.bp = RM.size[1] / 2; rotor.bx = 0; rotor.tilt = -K.tilt; rotor.tp = RM.size[1] / 2; rotor.jy = 0;
    const ho = HM.ho || 0, hy = HM.hy || 0;   // ho: the axis of the tower in front of the middle of the head's model (cells); hy: its windshaft over its foot
    head.x = cx - ux * ho; head.z = cz - uz * ho; head.y = hub - hy; head.yaw = yaw; head.jy = 0; head.bank = 0; head.tilt = 0;
    if (tower) { tower.x = cx; tower.z = cz; tower.y = y0; tower.yaw = 0; tower.jy = 0; }
    c.v = 0; c.rv = c.rot.v;
  },
  // a tap on a machine: what it is and what it does now
  tap(c) {
    const { r, m, K } = c.mill, t = Wx.clock(), v = this.wind(m, t), n = Math.round(Math.abs(this.rpm(K, c.rot.v)));
    toast(K.e + ' ' + K.n + ': ' + (c.run ? tr('{0} об/мин при ветре {1} м/с', '{0} turns a minute in a wind of {1} m/s', n, v.toFixed(1)) : v < K.vin ? tr('стоит, ветер слаб: {0} м/с', 'at rest, the wind is too light: {0} m/s', v.toFixed(1)) : tr('остановлена: шторм', 'stopped: a storm')), 2600);
  },
  label(T, x, z) { return this.on() ? MillGen.label(T, x, z, this.of) : ''; },

  // ---- the models ----
  // the looks of a site: which models its machines are made of. A village builds its mills alike; the colours come from its seed
  looks(r) {
    const k = r.kind, v = (r.seed >>> 3) & 3, jib = k === 'medit' && (r.cu === 'cycladic' || r.cu === 'lusitan' || r.cu === 'adriatic' || !r.cu && (r.seed & 4));
    return { rotor: (jib ? 'jib' : 'rot') + ' ' + k + ' ' + v, head: 'head ' + k + ' ' + v, tower: k === 'turbine' ? 'tow ' + k : '', k, v, jib };
  },
  // A BIG MODEL IS MADE BY A WORKER (Bake, 62_items.js): the model of a part is asked of a worker and comes into M by itself; true
  // while one is at it (false: none can, the part is drawn here, one a scan as before)
  ask(key) {
    const A = this.A || (this.A = new Map()); let a = A.get(key);
    if (a === undefined) { a = Bake.ask('mill', key, r => { A.set(key, 0); if (r && !this.M.has(key)) this.fill(key, r); }) ? now() : 0; A.set(key, a); }
    else if (a && Bake.late(a)) A.set(key, a = 0);   // (the worker never answered)
    return a > 0;
  },
  // what a worker (or the page) draws of a part: its description and what the unit reads off the model beside it
  def(key) {
    const [part, kind, v] = key.split(' '), mk = MILL_DRAW[part](kind, v | 0);
    return { def: { id: 'mill_' + part, meta: { name: MILL_KIND[kind].n, cat: 'town', emoji: MILL_KIND[kind].e, size: mk.size, slots: mk.slots }, fn: mk.draw }, x: { vs: mk.vs, ho: mk.ho || 0, hy: mk.hy || 0 } };
  },
  fill(key, r) {
    const kind = key.split(' ')[1], it = { i: -1, id: 'mill', vn: 0, name: MILL_KIND[kind].n, cat: 'town', top: 'town', cul: '', emoji: MILL_KIND[kind].e, def: null, state: 2, meta: r.meta, model: Bake.model('mill', r), thumb: null, veh: {}, key, _lp: null };
    itemLabel(it, r.meta); Object.assign(it.model, r.x); it.model.own();
    this.M.set(key, it); return it;
  },
  it(key, L) { return this.M.get(key) || this.fill(key, Bake.make('mill', key)); },
};
// The drawings. Each is a function of the voxel (i, j, k) of its grid → [slot, shade] or nothing (Model.fn): x to the right seen from
// the front, y up, z towards the wind. vs: cells a voxel. A rotor has its axle through the middle of its x-y face.
const MILL_SL = {
  wood: [['Дерево', '#6b4a2e', 'wood'], ['Парус', '#efe6d0', 'fabric'], ['Железо', '#3a3f46', 'metal'], ['Краска', '#f4f1ea', 'plain']],
  cap: [['Кровля', '#5a4630', 'wood'], ['Дерево', '#6b4a2e', 'wood'], ['Краска', '#f4f1ea', 'plain'], ['Окно', '#9fc6e0', 'glass']],
  steel: [['Сталь', '#eef0f2', 'plain'], ['Гондола', '#e4e7ea', 'plain'], ['Металл', '#8f979e', 'metal'], ['Полоса', '#c8402e', 'plain']],
};
const MILL_DRAW = {
  // four lattice sails on two crossed stocks: the stock, the sail bars across and the hemlaths along it on the trailing side, the
  // wind board on the leading one; cloth spread over the lattice (a share of its length: the miller reefs by the wind); the windshaft back to the cap
  rot(kind, v) {
    if (kind === 'pump') return this.wheel(); if (kind === 'turbine') return this.blades();
    const K = MILL_KIND[kind], vs = .5, R = Math.round(K.R / vs), N = 2 * R + 2, c = R + .5, D = 14, zs = 9, wd = kind === 'dutch' ? 21 : kind === 'tower' ? 18 : 15, u0 = Math.round(R * .2);
    const cloth = kind === 'dutch' ? 1 : kind === 'tower' ? 1 : kind === 'post' ? .6 : .35, sl = MILL_SL.wood.map(s => s.slice()); if (kind === 'tower') { sl[0][1] = '#f4f1ea'; sl[1][1] = '#f4f1ea'; } if (v & 1) sl[1][1] = '#d8c9a0';
    const draw = m => m.fn(0, 0, 0, N, N, D, (i, j, k) => {
      const dx = i + .5 - c, dy = j + .5 - c; if ((k < zs - 1 || k > zs + 2) && (dx > 3.3 || dx < -3.3 || dy > 3.3 || dy < -3.3)) return null;
      const r = Math.hypot(dx, dy);
      if (r < 3.2) return [2, 3];                                                // the windshaft through the stocks and back
      if (k < zs - 1 || k > zs + 2) return null;
      let u = dx, w = dy; if (Math.abs(dy) > Math.abs(dx)) { u = dy; w = -dx; } if (u < 0) { u = -u; w = -w; }   // the arm the voxel is on: u along it, w to its trailing side
      if (u > R) return null;
      if (w >= -1 && w < 1) return k <= zs + 1 ? [0, 3] : null;                  // the stock
      if (u < u0) return null;
      if (w < -1 && w >= -4) return k === zs ? [0, 5] : null;                    // the wind board
      if (w >= 1 && w <= wd) {
        const bar = Math.floor(u - u0) % 6 === 0 || Math.abs(w - wd) < 1 || Math.abs(w - wd / 2) < .6 || u > R - 1;
        if (k === zs && bar) return [0, 4];
        if (k === zs + 1 && u - u0 < (R - u0) * cloth) return [1, (Math.floor(u) + Math.floor(w)) % 7 === 0 ? 3 : 4];   // the cloth on the side of the wind
      }
      return null;
    });
    return { size: [N, N, D], slots: sl, vs, draw };
  },
  // the jib sails of the Aegean and of Portugal: eight spars, a triangle of cloth from each to the next, the stays from tip to tip and to the bowsprit
  jib(kind, v) {
    const K = MILL_KIND[kind], vs = .5, R = Math.round(K.R / vs), N = 2 * R + 2, c = R + .5, D = 14, zs = 8, S = TAU / 8;
    const draw = m => m.fn(0, 0, 0, N, N, D, (i, j, k) => {
      const dx = i + .5 - c, dy = j + .5 - c, r = Math.hypot(dx, dy);
      if (r < 2.6) return [0, 3];                                                // the windshaft and the bowsprit
      if (k < zs || k > zs + 1 || r > R) return null;
      const a = (Math.atan2(dy, dx) + TAU) % TAU, al = a % S, arc = al * r;      // al: the angle past the spar behind
      if (arc < 1 || (S - al) * r < .4) return k === zs ? [0, 4] : null;          // a spar
      if (Math.abs(r - R + 1) < .7) return k === zs ? [2, 3] : null;              // the stay from tip to tip
      const lim = r < R * .78 ? .8 * S * (r - R * .16) / (R * .62) : .8 * S * (R - r) / (R * .22);
      return k === zs + 1 && r > R * .16 && al < lim ? [1, (Math.floor(r) % 6 === 0) ? 3 : 4] : null;   // the sail
    });
    return { size: [N, N, D], slots: MILL_SL.wood, vs, draw };
  },
  // the wheel of a wind pump: eighteen blades of sheet steel between two rings on six spokes
  wheel() {
    const K = MILL_KIND.pump, vs = .25, R = Math.round(K.R / vs), N = 2 * R + 2, c = R + .5, D = 8, S = TAU / K.nb, sl = [['Лопасти', '#b9bec6', 'metal'], ['Обод', '#8f979e', 'metal'], ['Ступица', '#c8402e', 'plain']];
    const draw = m => m.fn(0, 0, 0, N, N, D, (i, j, k) => {
      const dx = i + .5 - c, dy = j + .5 - c, r = Math.hypot(dx, dy), a = (Math.atan2(dy, dx) + TAU) % TAU;
      if (r < 3) return [2, 4]; if (k < 4 || k > 5 || r > R) return null;
      if (Math.abs(r - R * .34) < .8 || Math.abs(r - R * .96) < .8) return [1, 3];
      if (r < R * .34) return k === 4 && (a % (TAU / 6)) * r < 1.2 ? [1, 3] : null;
      return (a % S) < S * .68 && k === (((a % S) < S * .34) ? 4 : 5) ? [0, 4] : null;   // (a blade is set at an angle to the wind)
    });
    return { size: [N, N, D], slots: sl, vs, draw };
  },
  // the rotor of a turbine: three blades, the chord widest near the root and fine at the tip, round the spinner
  blades() {
    const K = MILL_KIND.turbine, vs = 1.05, R = Math.round(K.R / vs), N = 2 * R + 2, c = R + .5, D = 20, zc = 10;
    const draw = m => m.fn(0, 0, 0, N, N, D, (i, j, k) => {
      const dx = i + .5 - c, dy = j + .5 - c, dz = k + .5 - zc; if ((dz < -4 || dz > 4) && (dx > 8.5 || dx < -8.5 || dy > 8.5 || dy < -8.5)) return null;
      const r = Math.hypot(dx, dy);
      if (r < 8.5) return (r / 8.5) ** 2 + (dz < 0 ? (dz / 6) ** 2 : (dz / 9.5) ** 2) <= 1 ? [0, 4] : null;   // the spinner, its nose to the wind
      if (r > R) return null;
      for (let b = 0; b < 3; b++) {
        const f = Math.PI / 2 + b * TAU / 3, u = dx * Math.cos(f) + dy * Math.sin(f), w = -dx * Math.sin(f) + dy * Math.cos(f); if (u < 0) continue;
        const q = u / R, ch = q < .06 ? 4.5 : q < .22 ? 4.5 + (q - .06) / .16 * 4.5 : 9 - (q - .22) / .78 * 7.2, th = q < .3 ? 1.6 : q < .7 ? 1 : .6;
        if (w > -ch * .35 && w < ch * .65 && Math.abs(dz + .5 - (w / ch) * 1.2) < th) return [0, q > .9 ? 3 : 4];
      }
      return null;
    });
    return { size: [N, N, D], slots: MILL_SL.steel, vs, draw };
  },
  // The heads. ho: the axis of the tower in front of the middle of the model (cells), hy: the windshaft over the foot of the model (cells)
  head(kind, v) {
    const K = MILL_KIND[kind], B = MILL_BODY[kind], P = MILL_TW[kind];
    if (P) {   // the cap of a tower mill: a boat of boards on the curb (a cone of thatch on a Mediterranean mill), the fantail or the tail beam behind
      const vs = .5, hy = K.hub - P.hb, r = Math.round((P.r1 + 1.5) / vs), cone = kind === 'medit', H = Math.round((cone ? 17 : 13) / vs), tail = cone ? 0 : 10, N = 2 * r + 2, D = N + tail, c = r + 1, zc = tail + r + 1;
      const sl = MILL_SL.cap.map(s => s.slice()); if (cone) sl[0] = ['Кровля', v & 1 ? '#6a5a44' : '#3d3a36', v & 1 ? 'wood' : 'roof']; else if (kind === 'tower') sl[0][1] = '#f4f1ea';   // (the white ogee cap of an English tower mill)
      const draw = m => m.fn(0, 0, 0, N, H, D, (i, j, k) => {
        const dx = i + .5 - c, dz = k + .5 - zc, y = j + .5, d = Math.hypot(dx, dz);
        if (cone) return d <= r * (1 - y / H) + .6 ? [0, d > r * (1 - y / H) - .9 && (j & 3) === 0 ? 3 : 4] : null;
        if (dz < -r) return Math.abs(dx) < 1.5 && Math.abs(y - hy / vs) < 1.5 ? [1, 3] : kind === 'tower' && dz < -r - 6 && Math.abs(dx) < 1 && Math.hypot(y - hy / vs - 6, dz + r + 8) < 6 && ((j + k) & 1) ? [2, 4] : null;   // the tail beam; the fantail of an English mill
        const e = (dx / r) ** 2 + (y / H) ** 2 + (dz / (r + .5)) ** 2; if (e > 1) return null;
        if (j === 0) return [1, 3];                                               // the curb ring
        return e > .72 ? [0, (j % 3) ? 4 : 3] : null;                             // the shell of boards
      });
      return { size: [N, H, D], slots: sl, vs, ho: (zc - D / 2) * vs, hy, draw };
    }
    if (kind === 'post') {   // the buck: a house of boards on the post, a gable roof, the door and the ladder at the tail, the tail pole
      const vs = .25, W = 60, Dp = 92, Hb = 112, Hr = 30, tail = 44, D = Dp + tail, hy = K.hub - MILL_POST, sl = MILL_SL.cap.map(s => s.slice()); sl[0][1] = v & 1 ? '#7a5a3a' : '#4a3a2c'; sl[1][1] = v & 1 ? '#8a6a44' : '#5e4a36';
      const draw = m => m.fn(0, 0, 0, W, Hb + Hr, D, (i, j, k) => {
        const z = k - tail, dx = Math.abs(i + .5 - W / 2);
        if (z < 0) { const run = (-z) / tail; return dx < 9 && Math.abs(j - (1 - run) * 8) < 1.5 && ((k >> 2) & 1 || dx > 6) ? [1, 3] : dx < 2 && j < 3 && false ? [1, 3] : null; }   // the ladder down from the door, its rungs
        if (j >= Hb) { const y = j - Hb, half = (W / 2 + 2) * (1 - y / Hr); return dx <= half ? (dx > half - 2.5 || z < 2 || z >= Dp - 2 ? [0, (i + j) % 5 ? 4 : 3] : null) : null; }   // the roof
        const wall = dx > W / 2 - 2 || z < 2 || z >= Dp - 2 || j < 2;
        if (!wall) return null;
        if (z < 2 && dx < 7 && j >= 2 && j < 38) return null;                      // the door at the tail
        if ((z < 2 || z >= Dp - 2) && dx < 5 && j > 70 && j < 84) return [3, 4];    // a window in each end
        return [1, (j % 8) ? 4 : 3];                                               // weatherboards
      });
      return { size: [W, Hb + Hr, D], slots: sl, vs, ho: (tail + Dp / 2 - D / 2) * vs, hy, draw };
    }
    if (kind === 'pump') {   // the head of a wind pump: the gearbox on the mast and the tail vane that keeps the wheel to the wind
      const vs = .25, W = 12, H = 40, D = 76, sl = [['Хвост', '#b9bec6', 'metal'], ['Редуктор', '#6f7780', 'metal'], ['Полоса', '#c8402e', 'plain']];
      const draw = m => m.fn(0, 0, 0, W, H, D, (i, j, k) => {
        const dx = Math.abs(i + .5 - W / 2), y = j - H / 2;
        if (k >= D - 20) return dx < 4 && Math.abs(y) < 5 ? [1, 4] : null;        // the gearbox
        if (k >= 30) return dx < 1 && Math.abs(y) < 1 ? [1, 3] : null;            // the tail boom
        return dx < 1 && Math.abs(y) < 8 + (30 - k) * .28 ? [k < 4 || Math.abs(y) > 6 + (30 - k) * .28 ? 2 : 0, 4] : null;   // the vane
      });
      return { size: [W, H, D], slots: sl, vs, ho: (D - 10 - D / 2) * vs, hy: H / 2 * vs, draw };
    }
    // the nacelle of a turbine: a rounded box on the tower, the hub at its front
    const vs = 1.05, W = 17, H = 17, D = 46, za = 30, draw = m => m.fn(0, 0, 0, W, H, D, (i, j, k) => {
      const dx = (i + .5 - W / 2) / (W / 2), dy = (j + .5 - H / 2) / (H / 2), e = dx ** 4 + dy ** 4, tp = k < 6 ? .55 + k * .075 : 1;
      return e <= tp * tp * tp * tp ? [1, j === 1 || k === D - 1 ? 3 : dy > .2 && dy < .45 && k > 8 && k < 26 && Math.abs(dx) > .9 ? 3 : 4] : null;
    });
    return { size: [W, H, D], slots: MILL_SL.steel, vs, ho: (za - D / 2) * vs, hy: H / 2 * vs, draw };
  },
  // the tower of a turbine: a steel tube that tapers to the nacelle, a door at its foot
  tow() {
    const K = MILL_KIND.turbine, vs = 1.3, r0 = 8.2, r1 = 4.6, H = Math.round((K.hub - 8) / vs), N = 2 * Math.ceil(r0) + 2, c = N / 2;
    const draw = m => m.fn(0, 0, 0, N, H, N, (i, j, k) => {
      const dx = i + .5 - c, dz = k + .5 - c, d = Math.hypot(dx, dz), r = r0 + (r1 - r0) * j / H; if (d > r) return null;
      return [0, j < 9 && dz > 0 && Math.abs(dx) < 2 && d > r - 1.5 ? 2 : (j % 48) === 47 ? 3 : 4];
    });
    return { size: [N, H, N], slots: MILL_SL.steel, vs, draw };
  },
};

Bake.kinds.mill = key => Mill.def(key);

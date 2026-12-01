// ---------- the trains (the railways of 35_track.js, GENV.gw 23) ----------
// Every loop has its trains (Rail.tt): a loco and RL_CARS carriages that go round by the timetable of the world clock (Wx.clock), so after
// a reload a train is where the timetable puts it, and every player sees it at the same place. A train near the player is a vehicle of the
// street (Town.cars, mode 'rail'): solid, its driver in the cab and its passengers in their seats; nothing of it is saved.
// At a station the doors open: some passengers step out and walk off along the platform, those who waited on the platform walk to the
// nearest door and get in, and the player may board too (Drive.find) and ride to another town; the doors stay shut between stations.
// At a level crossing (Rail.xstate) the two red lights flash in turn, the bell rings and the arms come down; the cars of the roads stop in
// front of the crossing like at a red light (Train.stop from Town.stepRoute) and go on when the arms are up again.
// Every vehicle of a train is two half models back to back (build/items/96_train.mjs, TRAIN: a model is at most 12.5 m, a coach is 20 m):
// the front half faces ahead, the back half is turned round (u.flip), both on one rigid chord of the loop. The places of a half coach follow
// from its body: 10 rows of 2 + 2 seats facing its outer end, the middles at x 10, 22, 46, 58 of the 68 wide body, cushions 2 voxels behind
// each row line; 6 standing places in its vestibule. So a coach seats 80 and has 12 standing places.
TOWN_VEH.train_loco = { wr: 5, hip: 26, floor: 16, hw: 9.6, seats: [[-16, 176]] };
TOWN_VEH.train_car = { wr: 5, hip: 26, floor: 16, hw: 9.6, seats: [], stand: [] };
TOWN_EMO.train_loco = '🚆'; TOWN_EMO.train_car = '🚃';
(() => {
  const v = TOWN_VEH.train_car; for (let z = 6; z <= 150; z += 16) for (const x of [10, 22, 46, 58]) v.seats.push([x - 34, z + 6]);
  for (const z of [177, 187]) for (const x of [-15, 0, 15]) v.stand.push([x, z, 0]);
})();
const TRAIN_LOOK = [['#c8281e', '#2f6f4f'], ['#1f4e8c', '#d9dce2'], ['#e2b84a', '#3a5fa8'], ['#2a6a3a', '#e9ecef'], ['#d8443c', '#f4f1ea'], ['#5c3a8a', '#c9ccd2']];   // loco, carriages: one livery a loop
const TRAIN_DOOR = 20.5, TRAIN_WALK = 4.5;   // the door of a half coach (cells from its middle towards its outer end), the pace on foot (cells a second)
const Train = {
  w: null, L: [], scanT: 0, walk: [], gates: new Map(), xs: [], crowd: new Map(), bellT: 0, clackT: 0,
  reset(w) { this.w = w; this.L = []; this.scanT = 0; this.walk = []; this.gates = new Map(); this.xs = []; this.crowd = new Map(); },
  ok() { const w = this.w; return w && w.inf && Rail.ok(w.T) && Town.ready(); },
  // a point of loop r at t cells along it, l across (+ is the side of Rail station sides): [x, z, hy]
  pt(r, t, l) {
    const L = (r.n - 1) * RD_STEP; t = (t % L + L) % L; const f = t / RD_STEP, i = Math.min(r.n - 2, Math.floor(f)), k = f - i, dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], n = Math.hypot(dx, dz) || 1;
    return [r.px[i] + dx * k - dz / n * (l || 0), r.pz[i] + dz * k + dx / n * (l || 0), r.hy[i] + (r.hy[i + 1] - r.hy[i]) * k];
  },
  // ---- the trains near the player ----
  update(dt, p) {
    this.xs.length = 0; if (!this.ok()) return; const T = this.w.T, S = Wx.clock();
    if ((this.scanT -= dt) <= 0) { this.scanT = 1.5; const D = Sim.r(1400); this.L = Rail.list(T, p.x - D, p.z - D, p.x + D, p.z + D, 1); }
    // which trains are close enough to be there: any of the head, the middle and the tail within reach
    const D = Sim.r(620), want = new Set();
    for (const r of this.L) { const tt = Rail.tt(r); for (let j = 0; j < tt.m; j++) { const q = Rail.at(r, j, S); if (!q) continue; for (const d of [0, RL_LEN / 2, RL_LEN]) { const a = this.pt(r, q.s - d); if (Math.hypot(a[0] - p.x, a[1] - p.z) < D) { want.add(r.key + ':' + j); break; } } } }
    const have = new Set();
    for (let i = Town.cars.length - 1; i >= 0; i--) { const c = Town.cars[i]; if (c.kind !== 'train') continue; if (want.has(c.tk) || Walk.ride && Walk.ride.car === c) have.add(c.tk); else Town.cars.splice(i, 1); }
    for (const r of this.L) { const tt = Rail.tt(r); for (let j = 0; j < tt.m; j++) { const k = r.key + ':' + j; if (want.has(k) && !have.has(k)) this.make(r, j, S); } }
    for (const [k, cr] of this.crowd) if (!Town.cars.some(c => c.tk && k.endsWith(':' + c.tk))) { this.crowd.delete(k); for (const w of cr) w.wait = 1; }
    this.gate(dt, p, S); this.wait(p, S);
    for (let i = this.walk.length - 1; i >= 0; i--) if (this.stroll(this.walk[i], dt)) this.walk.splice(i, 1);
  },
  // a train with its crew: the driver in the cab, the passengers in the seats; who they are follows from the loop, the train and its round
  make(r, j, S) {
    const tt = Rail.tt(r), lap = Math.floor(((S + tt.ph + j * tt.P / tt.m) / tt.P)), seed = (Math.imul(r.rx * 73856093 ^ r.rz * 19349663, 1) ^ j * 83492791 ^ lap * 2654435761) >>> 0, R = RNG(seed);
    const look = TRAIN_LOOK[Math.floor(hash2(r.rx, r.rz, 516) * TRAIN_LOOK.length)];
    const unit = (id, col) => { const it = Town.it(id); if (!it) return null; const sl = defSlots(it); sl[0][0] = col; return Town.unit(id, sl, r.px[0], r.pz[0], 0, it); };
    const c = unit('train_loco', look[0]); if (!c) return null;
    c.units = [c]; for (let k = 0; k <= RL_CARS * 2; k++) { const u = unit(k ? 'train_car' : 'train_loco', look[k ? 1 : 0]); if (!u) return null; c.units.push(u); }
    c.units.forEach((u, k) => { u.car = c; u.flip = k & 1; u.coach = k > 1 ? 1 : 0; });   // the halves: 0, 1 the loco, then two a coach
    Town.sit(c, 0, R.chance(.8) ? 'a' : 'o', 1, 4, null, R);
    for (const u of c.units) if (u.coach) this.fill(u, R.int(4, 20), R);
    Object.assign(c, { kind: 'train', mode: 'rail', tk: r.key + ':' + j, tr: { r, j, k: -2, xk: new Set() }, dir: 0, head: 0, tail: 0, v: 0, dist: 0, stopT: 0, honkT: 0, seed, vmax: RL_V, empty: false, y: 0, far: 900 });
    for (const u of c.units) u.far = 900;
    Town.cars.push(c); this.step(c, 0, Walk.p); return c;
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
  // ---- one step of a train (from Town.update): where the timetable puts it, every unit a chord of the loop ----
  step(c, dt, p) {
    const tr = c.tr, r = tr.r, q = Rail.at(r, tr.j, Wx.clock()); if (!q) return;
    const s0 = c.s == null ? q.s : c.s, L = Rail.tt(r).L, ds = ((q.s - s0) % L + L) % L; c.s = q.s; c.v = ds < L / 2 && dt > 0 ? Math.min(ds / dt, RL_V * 1.5) : q.v; c.dist += ds < L / 2 ? ds : 0;
    c.units.forEach((u, k) => {   // a vehicle is a rigid chord between its bogies; its front half ahead of the middle, its back half turned round behind
      const sc = q.s - RL_U / 2 - (k >> 1) * (RL_U + RL_GAP), a = this.pt(r, sc - RL_U * .36), b = this.pt(r, sc + RL_U * .36), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, sl = (b[2] - a[2]) / d;
      const f = u.flip ? -1 : 1, h = RL_U / 4 / d;
      u.x = (a[0] + b[0]) / 2 + (b[0] - a[0]) * h * f; u.z = (a[1] + b[1]) / 2 + (b[1] - a[1]) * h * f; u.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) + (u.flip ? Math.PI : 0); u.tilt = Math.atan2(a[2] - b[2], d) * f; u.jy = 0;
      u.y = (a[2] + b[2]) / 2 + (b[2] - a[2]) * h * f + 1 - .5 * clamp(Math.abs(sl) * 20, 0, 1);   // the top of the rails: one cell over the bed where it is level, half a cell on a grade (the steps of the voxels)
      u.roll = f * c.dist / (u.veh.wr / 4); u.inst.steer = 0; u.inst.wa = 0;
    });
    c.y = c.units[0].y;
    // at a station: the doors open, people get out and in
    const k = q.k;
    if (k !== tr.k) {
      if (k >= 0 && tr.k !== -2) this.arrive(c, r.st[k], q);
      if (k < 0 && tr.k >= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 260) Sfx.play('horn', c);
      tr.k = k;
    }
    if (k >= 0 && tr.in == null && q.left < RL_DW - 5) { tr.in = 1; this.board(c, r.st[k]); }
    if (k < 0) tr.in = null;
    // the horn before a level crossing; the wheels over the rail joints
    if (q.v > 5 && Math.hypot(c.x - p.x, c.z - p.z) < 700) for (const j of r.xs) {
      const sj = (j.A.rail ? j.iA : j.iB) * RD_STEP, d = ((sj - q.s) % L + L) % L; if (d > q.v * 7 || tr.xk.has(j.key)) { if (d > q.v * 7 && d < L - RL_LEN) tr.xk.delete(j.key); continue; }
      tr.xk.add(j.key); Sfx.play('horn', c);
    }
    if (q.v > 5 && (Walk.ride && Walk.ride.car === c || Math.hypot(c.x - p.x, c.z - p.z) < 90) && (this.clackT -= dt) <= 0) { this.clackT = 90 / q.v; Sfx.play('clack', Walk.ride && Walk.ride.car === c ? Walk.ride : c); }
    if (q.v > 1) this.sweep(c, p);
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
  open(c) { return c && c.kind === 'train' && c.tr.k >= 0; },
  // the side of a station seen from unit u (a half turned round sees it on its other hand)
  sd(u, side) { return u.flip ? -side : side; },
  // the door of unit u on the platform side: [x, z] outside it
  door(u, side, out) { return Drive.world(u, TRAIN_DOOR, -this.sd(u, side) * (u.veh.hw - .9 + (out || 0))); },
  // the platform level of a station (the walkers' feet)
  floor(x, z, q) { const g = Town.loaded(x, z) ? Town.ground(x, z, q.y + RL_PH + 2) : null; return g != null && Math.abs(g - q.y - RL_PH) < 3 ? g : q.y + RL_PH; },
  // ---- the people of a station ----
  // A train in: in each carriage some passengers stand up and step out of the nearest door, then walk off along the platform to its end
  arrive(c, st, q) {
    const R = RNG((c.seed ^ Math.imul(st.i + 1, 40503)) >>> 0), near = Math.hypot(c.x - Walk.p.x, c.z - Walk.p.z) < 320; Sfx.play('door', c);
    if (Walk.ride && Walk.ride.car === c) toast(tr('🚉 Станция «{0}»', '🚉 Station: {0}', st.name), 2600);
    for (const u of c.units) {
      if (!u.coach) continue; const out = u.crew.filter(o => o.inst.hip); let n = Math.floor(R() * Math.min(7, out.length * .5 + 1));
      for (; n > 0 && out.length; n--) {
        const o = out.splice(Math.floor(R() * out.length), 1)[0]; Town.vacate(u, o); u.crew.splice(u.crew.indexOf(o), 1); if (!near) continue;
        const [dx, dz] = this.door(u, st.side), [px, pz] = this.door(u, st.side, 3);
        const end = this.pt(c.tr.r, st.i * RD_STEP + (R.chance(.5) ? 1 : -1) * (150 + R() * 40), st.side * (RL_PW[0] + 3 + R() * 7));
        o.inst.legs = 0; o.inst.arms = 0; o.gait = 0; this.walk.push({ o, q: st, pts: [[dx, dz], [px, pz], [end[0], end[1]]], t: -(R() * 4 + 1), gone: 1 });
      }
    }
    this.settle(c);
  },
  // standing passengers sit down where seats got free
  settle(c) { for (const u of c.units) if (u.coach) for (const o of u.crew) if (o.st != null) { const j = u.veh.seats.findIndex((s, n) => !u.occ[n]); if (j < 0) break; Town.seat(u, o, j); o.inst.legs = 1; } },
  // ... a few seconds later those who waited walk to the nearest door and get in (a full carriage leaves them on the platform)
  board(c, st) {
    const cr = this.crowd.get(st.s.name + ':' + c.tk); if (!cr) return; this.crowd.delete(st.s.name + ':' + c.tk);
    for (const w of cr) {
      let best = null, bd = 1e9; for (const u of c.units) if (u.coach) { const [x, z] = this.door(u, st.side, 1.5), d = Math.hypot(x - w.o.x, z - w.o.z); if (d < bd) { bd = d; best = { u, x, z }; } }
      if (!best) continue; w.pts = [[w.o.x, w.o.z], [best.x, best.z]]; w.t = 0; w.u = best.u; w.gone = 0; w.wait = 0;
    }
  },
  // those who wait for the next train: a few people along the edge of the platform where the train will stand, facing the track
  wait(p, S) {
    for (const c of Town.cars) {
      if (c.kind !== 'train') continue; const tr = c.tr, r = tr.r, tt = Rail.tt(r), q = Rail.at(r, tr.j, S); if (!q || q.k >= 0) continue;
      // the next stop of this train and how soon it is there
      const g = tt.seg.find(g => { const d = ((q.s - g.s0) % tt.L + tt.L) % tt.L; return d <= g.D; }); if (!g) continue;
      const nk = (g.k + 1) % r.st.length, st = r.st[nk], key = st.s.name + ':' + c.tk; if (this.crowd.has(key)) continue;
      const ss = st.i * RD_STEP, dd = ((ss - q.s) % tt.L + tt.L) % tt.L; if (dd > RL_V * 45) continue;
      const mid = this.pt(r, ss); if (Math.hypot(mid[0] - p.x, mid[1] - p.z) > 280) continue;
      const R = RNG((c.seed ^ Math.imul(nk + 7, 7919)) >>> 0), list = [], y = this.floor(mid[0], mid[1], st);
      for (let n = R.int(2, 12); n > 0; n--) {
        const a = (R() - .5) * (RL_LEN - 40), l = st.side * (RL_PW[0] + 2.5 + R() * 5), [x, z] = this.pt(r, ss + a, l), b = this.pt(r, ss + a, 0);
        const o = Life.person(R, R.chance(.62) ? 'a' : R.chance(.5) ? 'o' : 'k', R.chance(.5) ? 'm' : 'f', R.pick(TOWN_COL.skin), x, z); if (!o) continue;
        o.x = x; o.z = z; o.y = this.floor(x, z, st) || y; o.yaw = Math.atan2(b[0] - x, b[1] - z) + (R() - .5) * .8; o.gait = 0; o.inst.legs = 0; o.inst.arms = 0;
        const w = { o, q: st, pts: null, t: 0, gone: 0, wait: 1 }; list.push(w); this.walk.push(w);
      }
      this.crowd.set(key, list);
    }
  },
  // one walker on a platform: along its points; true when it is done (out of sight at the end of the platform, or in the train)
  stroll(w, dt) {
    const o = w.o; if (w.wait) { o.gait = 0; return Math.hypot(o.x - Walk.p.x, o.z - Walk.p.z) > Sim.r(420); }   // waits until the player is far
    w.t += dt; if (w.t < 0) { o.gait = 0; return false; }
    let a = w.t * TRAIN_WALK, i = 1; const P = w.pts; while (i < P.length - 1 && a > Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])) { a -= Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); i++; }
    const A = P[i - 1], B = P[i], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, f = Math.min(1, a / l);
    o.x = A[0] + (B[0] - A[0]) * f; o.z = A[1] + (B[1] - A[1]) * f; o.y = this.floor(o.x, o.z, w.q); o.yaw = Math.atan2(B[0] - A[0], B[1] - A[1]); o.gait = f < 1 ? 1 : 0;
    if (f < 1 || i < P.length - 1) return false;
    if (w.u) { const u = w.u, c = u.car; if (Town.cars.indexOf(c) >= 0 && this.open(c) && this.fill1(u, o)) return true; w.u = null; o.gait = 0; w.wait = 1; return false; }   // got in, or the doors shut: waits for the next one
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
  // the left one or the right one lit. The state comes from the timetable (Rail.xstate). Town.stepRoute asks Train.stop.
  gate(dt, p, S) {
    const R = Sim.r(420), seen = new Set(); let ring = null;
    for (const r of this.L) for (const j of r.xs) {
      if (Math.abs(j.x - p.x) > R || Math.abs(j.z - p.z) > R) continue; seen.add(j.key);
      let G = this.gates.get(j.key); if (!G) { G = this.mkGate(r, j); if (!G) continue; this.gates.set(j.key, G); }
      const st = Rail.xstate(r, G.s, S); G.on = st.on; G.k = st.k; this.xs.push(G);
      const look = st.on ? 1 + (Math.floor(Render.time * 1.7) & 1) : 0;
      for (const g of G.g) { if (g.y == null) g.y = this.gy(g.x, g.z, j); for (const i of g.st) i.inst.open = st.k; g.cur = g.y == null ? null : g.st[look]; }
      if (st.on && Math.hypot(j.x - p.x, j.z - p.z) < 160 && (!ring || Math.hypot(j.x - p.x, j.z - p.z) < Math.hypot(ring.x - p.x, ring.z - p.z))) ring = G;
    }
    for (const k of this.gates.keys()) if (!seen.has(k)) this.gates.delete(k);
    if (ring && (this.bellT -= dt) <= 0) { this.bellT = .55; Sfx.play('xbell', ring.g[0]); }
  },
  gy(x, z, j) { if (!Town.loaded(x, z)) return null; const g = Town.ground(x, z, j.yA + 4); return g == null ? null : g; },
  mkGate(r, j) {
    const it = Town.it('rail_gate'); if (!it) return null;
    const rA = !!j.A.rail, O = rA ? j.B : j.A, tO = rA ? j.tb : j.ta, tR = rA ? j.ta : j.tb, sn = Math.max(.42, j.sn), w = RD_CLS[O.cls].w, a = (RL_W + 3) / sn, g = [];
    for (const sg of [1, -1]) {
      const tx = tO[0] * sg, tz = tO[1] * sg, nx = -tz, nz = tx, x = j.x - tx * a + nx * (w + 1.5), z = j.z - tz * a + nz * (w + 1.5), yaw = Math.atan2(-nx, -nz);
      const st = [0, 1, 2].map(q => { const sl = defSlots(it); sl[2][0] = q === 1 ? '#ff3a2a' : '#4a1512'; sl[3][0] = q === 2 ? '#ff3a2a' : '#4a1512'; const o = Town.make(it, sl, x, 0, z, yaw); o.rad = 10; return o; });
      g.push({ x, z, y: null, st, cur: null });
    }
    return { j, x: j.x, z: j.z, tR, s: (rA ? j.iA : j.iB) * RD_STEP, g, on: false, k: 0 };
  },
  // drawn with the street (Town.draw)
  each(one) { for (const w of this.walk) one(w.o); for (const G of this.xs) for (const g of G.g) if (g.cur) { g.cur.y = g.y; one(g.cur); } },
  // ---- the cars of the roads at a closed crossing ----
  // How far a car on path P with its front at s may go: up to the gate, once the lights flash and it can still stop (or the arms move)
  stop(c, P, front) {
    let lim = 1e9; if (!this.xs.length) return lim; const s0 = Math.min(P.n - 1, front | 0);
    for (const G of this.xs) {
      if (!G.on || Math.abs(G.x - c.x) > 120 || Math.abs(G.z - c.z) > 120) continue;
      for (let d = 0; d < 90; d++) {
        const i = Math.min(P.n - 1, s0 + d), dx = P.x[i] - G.x, dz = P.z[i] - G.z; if (dx * dx + dz * dz > 900) continue;
        if (Math.abs(dx * G.tR[1] - dz * G.tR[0]) > RL_W + 3) continue;   // not on the track yet
        if (d > 1 && (G.k > 0 || d > c.v * c.v / 50 + 2)) lim = Math.min(lim, Math.max(0, d - 2));
        break;
      }
    }
    return lim;
  },
  // ---- the player ----
  tap(c) {
    const k = c.car || c, r = k.tr && k.tr.r; if (!r) return; Sfx.play('horn', k);
    const q = Rail.at(r, k.tr.j, Wx.clock()), tt = Rail.tt(r); let nm = '';
    if (q && q.k >= 0) nm = r.st[q.k].name; else if (q) { const g = tt.seg.find(g => { const d = ((q.s - g.s0) % tt.L + tt.L) % tt.L; return d <= g.D; }); if (g) nm = r.st[(g.k + 1) % r.st.length].name; }
    toast('🚆 ' + (q && q.k >= 0 ? tr('Поезд стоит на станции «{0}», двери открыты: заходите!', 'The train stands at {0}, the doors are open: get in!', nm) : tr('Поезд идёт по кольцу {0}. Следующая станция: «{1}»', 'The train runs round the loop {0}. Next station: {1}', r.st.map(s => s.name).join(' → '), nm)), 4200);
  },
};

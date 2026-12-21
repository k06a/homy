// ---------- the lifts of tall buildings ----------
// A building whose top floor lies higher than one climbs on foot has a shaft beside the foot of its stairs (49_dwell.js, HOIST_GW;
// Dwell.hoist: where the car runs, its stops, its doors). Here the car runs in it. It is a vehicle of the street like the chairs of a
// chairlift (Town.cars, mode 'lift', c.hoist: 77_lift.js hands such a car over to this file) and a rail body of the one rail physics
// (09_rphys.js): a traction lift hangs against a counterweight of its own weight and 45 % of its rated load, so what the machine feels
// is the difference, a grade that changes sign with the load and the way (Hoist.grade). Nobody moves it any other way: its controller
// only sets throttle and brake.
//   The controller (Hoist.ctl, a pure function of its state and the inputs of the frame) is the collective control of real lifts: the
// car answers the calls ahead of it in the order of the floors, turns round when none is left ahead, and goes home to the ground floor
// when nobody has wanted it for a while. On the way it follows the distance law every lift drive follows: as fast as it may be and
// still stop at its floor with the deceleration of comfort (1 m/s², speed 1.6 m/s: CIBSE Guide D), creeping the last centimetres,
// level with the floor within 2 cm (EN 81-20), then held on its brake.
//   Who calls it: whoever stands in the lobby before its door on a floor (no button: the lobby sees the person). Inside, the rider is
// the attendant of an old car-switch lift: the joystick forward is "up", back is "down", held it runs past the floors, let go it
// stops at the next floor it can still stop at; the way out is the usual button, and it opens only where the car stands level with
// a floor with its door open. A landing door (the thing lift_door) shuts every doorway the car is not behind: nobody falls down a shaft.
//   Hoist.ctl / run / pick / grade are the law (tools/hoist.test.mjs runs them without a page); update / make / step / doors are the page.
TOWN_VEH.lift_cab = { pax: 1, st: 1, hip: 17, hw: 2.5, sh: 9, seats: [[-5, 8], [5, 8], [-5, 18], [5, 18]] }; TOWN_EMO.lift_cab = '🛗';
// the machine (RailPhys): traction and brake in cells/s², the friction of the guide shoes; kg of the car, of a rider, the rated load
const HOIST_BODY = { a: 12, b: 12, mu: .004, air: 0 }, HOIST_KG = { car: 600, rider: 80, rated: 320, bal: .45 };
// v: the rated speed (cells/s, 1.6 m/s) · a: the acceleration of comfort (1 m/s²) · lvl: level with a floor within this (cells) ·
// door: seconds a door takes · dwell: seconds it stays open · home: seconds of nobody before the car goes home · R: cells from the player
// within which a building has its car · call: cells from the cell before a door within which somebody is waiting for the lift
const HOIST_RUN = { v: 8, a: 5, lvl: .1, door: .9, dwell: 2.5, home: 25, R: 110, call: 3.2 };
const HOIST_PH = { shut: 0, opening: 1, open: 2, closing: 3, run: 4 };

const Hoist = {
  w: null, Q: new Map(), t: 0,
  reset(w) { this.w = w; this.Q = new Map(); this.t = 0; },
  // ---- the law ----
  // a new controller for stops at the heights y (cells, the floor of each): standing shut at the lowest
  state(y) { return { y, n: y.length, pos: y[0], v: 0, i: 0, tgt: -1, dir: 0, ph: HOIST_PH.shut, door: 0, t: 0, idle: 0, calls: new Uint8Array(y.length), held: 0, load: 0 }; },
  // the grade the machine feels going the way sg (+1 up) with n riders: the car and its riders against the counterweight, as a share
  // of everything that moves (dh/ds of the rail physics)
  grade(n, sg) { const K = HOIST_KG, m = n * K.rider, cw = K.car + K.bal * K.rated, k = (K.car + m - cw) / (K.car + m + cw); return sg * k / Math.sqrt(1 - k * k); },
  // the least way the car needs to stop from speed v (cells)
  stop(v) { return v * v / (2 * HOIST_RUN.a) + .3; },
  // the floor the car goes to next, or -1: the nearest call ahead it can still stop at, else the nearest call behind (it turns round)
  pick(q) {
    const C = q.calls, at = (k) => (q.y[k] - q.pos), need = this.stop(q.v), sg = q.v > .05 ? 1 : q.v < -.05 ? -1 : 0;
    let best = -1, bd = 1e9;
    for (const d of q.dir ? [q.dir, -q.dir] : [1, -1]) {
      if (sg && d !== sg) continue;   // (a car that runs answers only what lies ahead)
      for (let k = 0; k < q.n; k++) if (C[k]) { const a = at(k) * d; if (a < (sg ? need : .001) || a >= bd) continue; bd = a; best = k; }
      if (best >= 0) return best;
    }
    return -1;
  },
  // the nearest floor ahead of a running car that it can still stop at (the rider let the switch go), or its target
  near(q) { const sg = Math.sign(q.v) || q.dir, need = this.stop(q.v); let best = q.tgt, bd = 1e9; for (let k = 0; k < q.n; k++) { const a = (q.y[k] - q.pos) * sg; if (a >= need && a < bd) { bd = a; best = k; } } return best; },
  // one step of the body towards its target floor: the distance law gives the speed wanted, the machine answers with throttle and brake
  // through the rail physics. True once it stands level with the floor on its brake
  run(q, dt) {
    const R = HOIST_RUN, B = HOIST_BODY, yt = q.y[q.tgt], d = yt - q.pos, sg = Math.abs(q.v) > 1e-6 ? Math.sign(q.v) : Math.sign(d) || 1, sl = this.grade(q.load, sg);
    const u = q.v * sg, a = d * sg;   // the speed and the way left along the way it goes
    if (a <= R.lvl * .2 && u < .25) { q.v = 0; q.acc = 0; return Math.abs(d) <= R.lvl; }   // level: the brake holds it
    const want = Math.max(0, Math.min(R.v, Math.sqrt(2 * R.a * .85 * Math.max(0, a)), 3.2 * a + .12)), acc = clamp((want - u) / Math.max(dt, .05), -R.a, R.a);
    const k = RailPhys.drive(B, u, sl, acc), u1 = RailPhys.step(B, u, dt, sl, k.th, k.br);
    q.acc = (u1 - u) / dt * sg; q.pos += (u + u1) / 2 * dt * sg; q.v = u1 * sg; q.th = k.th; q.br = k.br;
    return false;
  },
  // one frame of the controller. inp: { cmd: the rider's switch (+1 up, -1 down, 0), stop: the rider asks for the next floor, hold:
  // somebody in the doorway, riders: how many ride, hall: [floors somebody waits on] }. Returns the floor it has just arrived at, or -1
  ctl(q, dt, inp) {
    const P = HOIST_PH, R = HOIST_RUN, C = q.calls; let came = -1; q.load = inp.riders | 0;
    for (const k of inp.hall || []) if (k >= 0 && k < q.n && !(k === q.i && q.ph !== P.shut && q.ph !== P.run)) C[k] = 1;
    if (inp.cmd && inp.riders) { const k = inp.cmd > 0 ? q.n - 1 : 0; if (q.ph !== P.run ? k !== q.i : (q.y[k] - q.pos) * Math.sign(q.v || q.dir) > this.stop(q.v)) { C[k] = 1; q.held = inp.cmd; } }
    if (q.ph === P.run) {
      // the switch let go (or the way out asked for): the next floor it can still stop at; the call the switch made is forgotten
      if (q.held && (!inp.cmd || inp.stop) && inp.riders) { const far = q.held > 0 ? q.n - 1 : 0, k = this.near(q); if (k !== far) C[far] = 0; C[k] = 1; q.tgt = k; q.held = 0; }
      else if (inp.stop && inp.riders) { const k = this.near(q); C[k] = 1; q.tgt = k; }
      else { const k = this.pick(q), sg = Math.sign(q.v) || q.dir; if (k >= 0 && k !== q.tgt && (q.y[k] - q.y[q.tgt]) * sg < 0) q.tgt = k; }   // a call on the way, nearer than where it is going, is taken on the way
      if (this.run(q, dt)) { q.i = q.tgt; C[q.i] = 0; q.tgt = -1; q.held = 0; came = q.i; const more = C.some(v => v); if (!more) q.dir = 0; q.ph = q.home && !inp.riders && !more ? P.shut : P.opening; q.home = 0; q.t = 0; q.idle = 0; }
      return came;
    }
    if (q.ph === P.shut) {
      if (C[q.i]) { C[q.i] = 0; q.ph = P.opening; q.idle = 0; return came; }
      const k = this.pick(q);
      if (k >= 0) { q.tgt = k; q.dir = Math.sign(q.y[k] - q.pos) || 1; q.ph = P.run; q.i = -1; q.idle = 0; return came; }
      q.dir = 0; q.idle += dt; if (q.idle > R.home && q.i > 0 && !inp.riders) { C[0] = 1; q.home = 1; }
    } else if (q.ph === P.opening) { q.door = Math.min(1, q.door + dt / R.door); if (q.door >= 1) { q.ph = P.open; q.t = 0; } }
    else if (q.ph === P.open) {
      q.t += dt; if (inp.hold) q.t = 0;
      const more = C.some((v, k) => v && k !== q.i); C[q.i] = 0;
      // it shuts when somebody wants it elsewhere, or when nobody is in it; a rider who has not chosen keeps it open
      if (q.t > R.dwell && (more || !inp.riders)) q.ph = P.closing;
    } else if (q.ph === P.closing) {
      if (inp.hold || C[q.i]) { C[q.i] = 0; q.ph = P.opening; return came; }
      q.door = Math.max(0, q.door - dt / R.door); if (q.door <= 0) { q.ph = P.shut; q.idle = 0; }
    }
    return came;
  },
  // ---- the page: the cars of the buildings near the player ----
  update(dt, p) {
    const w = this.w; if (!w || !w.inf || !Town.ready()) return;
    if ((this.t -= dt) > 0) return; this.t = .5;
    const want = new Set(), mine = Walk.ride && Walk.ride.car, R = HOIST_RUN.R;
    for (const [b, e] of Dwell.m) {
      const d = b.dw; if (!d || !d.st || !d.st.lf || e.P.L !== w || !(e.d < R)) continue;
      want.add(b); if (this.Q.has(b) || !w.hasBox(b.x0, b.z0, b.x1, b.z1)) continue;
      const h = Dwell.hoist(d, e.gy), c = this.make(b, h); if (c) this.Q.set(b, c);
    }
    for (const [b, c] of this.Q) if (!want.has(b) && c !== mine) { this.drop(c); this.Q.delete(b); }
  },
  make(b, h) {
    const it = Town.it('lift_cab'); if (!it) return null;
    const u = Town.unit('lift_cab', defSlots(it), h.x, h.z, h.yaw, it); if (!u) return null;
    u.units = [u]; u.car = u;
    Object.assign(u, { id: 'lift_cab', kind: 'lift', mode: 'lift', hoist: { h, b, q: this.state(h.y), doors: new Map(), stopQ: 0 }, dir: 0, head: 0, tail: 0, v: 0, dist: 0, stopT: 0, honkT: 0, empty: true, vmax: HOIST_RUN.v, y: h.y[0], tilt: 0, bank: 0, jy: 0 });
    u.key = 'hoist:' + b.x0 + ',' + b.z0; Spawn.track(u); this.doors(u); this.pose(u); return u;
  },
  drop(c) { const w = this.w; this.mute(() => { for (const q of c.hoist.doors.values()) if (w.insts.indexOf(q) >= 0) w.removeInst(q); }); c.hoist.doors.clear(); const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); },
  mute(f) { Net.mute++; Dwell.busy++; try { f(); } finally { Net.mute--; Dwell.busy--; } },
  // the landing doors: one in every doorway but the one the car stands behind with its door open
  doors(c) {
    const w = this.w, H = c.hoist, { h, q, doors } = H, it = Lib.get('lift_door'); if (!it) return;
    const open = q.ph !== HOIST_PH.shut && q.ph !== HOIST_PH.run && q.door > .15 ? q.i : -1, along = h.ax !== 0;
    this.mute(() => {
      for (let i = 0; i < h.y.length; i++) {
        let d = doors.get(i); const there = d && w.insts.indexOf(d) >= 0;
        if (i === open) { if (there) w.removeInst(d); continue; }
        if (there) continue;
        const x = h.door[0] - (along ? 0 : 1), z = h.door[1] - (along ? 1 : 0), r = along ? 1 : 0;
        if (!d) { d = makeInst(it, x, h.y[i], z, r); d.tmp = c.key + ':' + i; d.inside = true; d.hold = 1; doors.set(i, d); }
        if (w.canPlace(it, x, h.y[i], z, r, 0)) w.addInst(d);
      }
    });
  },
  pose(c) { const { h, q } = c.hoist; c.x = h.x; c.z = h.z; c.y = q.pos; c.yaw = h.yaw; c.v = Math.abs(q.v); c.tilt = 0; c.bank = 0; c.jy = 0; c.bp = 0; c.bx = 0; },
  // the floor a point stands on in the lobby of lift h (-1: none)
  floor(h, x, y, z) { if (Math.hypot(x - h.out[0] - .5 - h.ax, z - h.out[1] - .5 - h.az) > HOIST_RUN.call) return -1; for (let i = 0; i < h.y.length; i++) if (Math.abs(y - h.y[i]) < 2) return i; return -1; },
  step(c, dt, p) {
    const H = c.hoist, { h, q } = H, me = Walk.ride && Walk.ride.car === c, k = Walk.keys || {}, P = HOIST_PH;
    const cmd = me && !Drive.tr ? Math.sign(Math.abs(Drive.in[1]) > .35 ? Drive.in[1] : 0) || (k.hold_up || k.Space ? 1 : 0) - (k.hold_down || k.ShiftLeft ? 1 : 0) : 0;
    const f = me ? -1 : this.floor(h, p.x, p.y, p.z), inp = { cmd, stop: H.stopQ, hold: !me && f === q.i && Math.hypot(p.x - h.door[0] - .5, p.z - h.door[1] - .5) < 1.3, riders: me ? 1 : 0, hall: f >= 0 ? [f] : null };
    H.stopQ = 0; const ph0 = q.ph; let came = -1;
    const kit = {
      plan: () => { if (q.ph === P.run) { q.pos = q.y[q.tgt]; q.v = 0; } const a = this.ctl(q, dt, inp); if (a >= 0) came = a; },
      exact: (_o, _t, sdt) => { const n = RailPhys.steps(sdt, q.v); for (let j = 0; j < n; j++) { const a = this.ctl(q, sdt / n, inp); if (a >= 0) came = a; } },
    };
    Sim.step(c, [Sim.R, HOIST_RUN.R], kit, Wx.clock(), dt);
    this.pose(c); c.dist += Math.abs(q.v) * dt; c.empty = !me;
    if (q.ph !== ph0 || (q.ph === P.opening || q.ph === P.closing)) this.doors(c);
    if (q.ph !== ph0 && (q.ph === P.opening || q.ph === P.shut && ph0 === P.closing)) Sfx.play('door', c);
    if (came >= 0 && me) toast('🛗 ' + (came + 1 + h.sb), 1500);
  },
  // can one get in or out now: level with a floor, the door open
  open(u) { const q = u.car.hoist.q; return q.ph === HOIST_PH.open || q.ph === HOIST_PH.opening && q.door > .6; },
  // where the rider steps out: the lobby before the door of the floor the car stands at
  out(c) { const { h, q } = c.hoist; return q.i < 0 ? null : [h.out[0] + .5, q.y[q.i], h.out[1] + .5]; },
  // the rider wants out between two floors: the next floor it is
  stay(c) { c.hoist.stopQ = 1; return tr('🛗 Выйти можно на этаже: лифт встанет на ближайшем', '🛗 The way out is at a floor: the lift stops at the next one'); },
  hail() { return tr('🛗 Джойстик вперёд — вверх, назад — вниз. Держи, чтобы ехать мимо этажей; отпусти, и лифт встанет на ближайшем', '🛗 Joystick forward goes up, back goes down. Hold it to ride past the floors; let go and the lift stops at the next one'); },
};

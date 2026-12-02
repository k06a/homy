// ---------- the driver: how everybody but the player drives a vehicle ----------
// One physics for every vehicle on wheels (Drive.phys, 78_drive.js): the pedals and the brakes of its class, the front wheels and the turn
// about the rear axle (Kin.drive), the body against the blocks and the other vehicles, the wheels on the ground. The player works it with the
// joystick; a driver of the game (the traffic, the buses, the fire engine, the taxi, the police) works the very same pedals and wheel, and
// nothing else: Pilot turns a way to follow and a speed to keep into the two inputs, and the physics moves the car.
//  - the wheel: pure pursuit. The rear axle rolls only where the car points, so the arc through a point of the way a little ahead of it
//    (further at speed) gives the curvature, and the wheelbase the angle of the front wheels for it: tan δ = 2·wb·sin α / look. Backing up
//    the rear axle leads and the same arc is driven backwards;
//  - the pedals: the speed the driver wants (the road, the bends, the stops, whatever is ahead: the caller works that out) against the speed
//    it has: the throttle as far as it takes, the brake as hard as it takes, up to what the class can.
// Near the player (PILOT_R, where the world is loaded) a car is driven so. Further away nobody sees it and the world is not there to drive
// on: the car goes along the way kinematically (Kin.track: front axle on the way, the rear one trailing) at the speed the same pedals give,
// so a car that comes into sight carries on from where it is, and one that leaves it is put back on its way without a jump.
// API: Pilot.drive(c, W, s, vt, dt, o) — one step; W a way (Pilot.arr for the paths of the traffic, Pilot.navi for Navi lines, Pilot.ray for
// a straight lane), s — where the middle of the car is along it, vt — the speed the driver wants (below 0: backing up). Returns the new s when
// the physics drove the car (it is in place, its height and tilt done), or null when the car is far: then the caller moves s by c.v·dt
// (Pilot.speed gives c.v by the same pedals) and places the car as before. o.thr — how hard the driver presses (traffic .5, in a hurry 1).
const PILOT_R = 200;   // cells from the player within which the cars are driven through the physics
const PILOT_TR = { thr: .5 }, PILOT_GO = { thr: 1 };   // a driver of the traffic pulls away gently; one in a hurry (a siren) presses all the way
// the weights of the wheel (see steer): the winner of the cone course
const PILOT_CTL = { pp: 1.37, a: 2.49, b: .257, lo: 4.94, w: .293, ff: 0, fj: 15.3, fo: 0, st: 0, k: 3.64, ks: .815, hr: 1.16, m1: .11, m2: .67, mla: 1 };   // the winner of the race of 2026-12-02 (pursuit, 458.1 over 4 starts × 8 generations)
const PILOT_TRAIT = { skill: 1, aggr: .5, care: .5, patience: .5, back: .5, courtesy: .5 };
// the drivers by trade: a taxi driver backs up and squeezes through like nobody else; the police press on and wait for nobody; a bus driver
// is calm and gives way; a fire engine is in a hurry but careful (a resident's own car takes the character of its owner, see trait)
const PILOT_KIND = {
  taxi: { skill: .95, aggr: .6, care: .55, patience: .35, back: .9, courtesy: .6 },
  cop: { skill: 1, aggr: .85, care: .45, patience: .15, back: .85, courtesy: .4 },
  call: { skill: .95, aggr: .75, care: .7, patience: .2, back: .6, courtesy: .7 },
  bus: { skill: .9, aggr: .25, care: .8, patience: .75, back: .3, courtesy: .85 },
};
const Pilot = {
  R: PILOT_R, rays: new Map(), ctl: PILOT_CTL,
  // ways: L, at(s) → [x, z, yaw]; beyond the ends a way goes straight on
  arr(P) { return P.pw || (P.pw = { L: P.n - 1, at(s) { const i = clamp(s | 0, 0, P.n - 2), t = s - i, dx = P.x[i + 1] - P.x[i], dz = P.z[i + 1] - P.z[i]; return [P.x[i] + dx * t, P.z[i] + dz * t, Math.atan2(dx, dz)]; } }); },
  navi(l) { return l.pw || (l.pw = { L: l.L, at(s) { const a = Navi.at(l, s), o = s < 0 ? s : s > l.L ? s - l.L : 0; return [a.x + Math.sin(a.yaw) * o, a.z + Math.cos(a.yaw) * o, a.yaw]; } }); },
  ray(z, dir) { const k = z * 4 + dir; let r = this.rays.get(k); if (!r) { const y = dir * Math.PI / 2; r = { L: 1e9, at: s => [s * dir, z, y] }; this.rays.set(k, r); } return r; },
  // the s of the point of the way nearest to (x, z), looked for from s0 - lo to s0 + hi
  proj(W, x, z, s0, lo, hi) {
    let bs = s0, bd = 1e18;
    for (let s = s0 - lo; s <= s0 + hi; s++) { const q = W.at(s), d = (q[0] - x) * (q[0] - x) + (q[1] - z) * (q[1] - z); if (d < bd) { bd = d; bs = s; } }
    let r = bs; bd = 1e18;
    for (const s of [bs - 1, bs]) {
      const a = W.at(s), b = W.at(s + 1), dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), ex = a[0] + dx * t - x, ez = a[1] + dz * t - z, d = ex * ex + ez * ez;
      if (d < bd) { bd = d; r = s + t; }
    }
    return r;
  },
  // the wheel: one rule with a few weights (PILOT_CTL, raced and bred on the cone course, tools/cones.mjs), the sum of three classical terms:
  //  - pursuit (pp): the arc of the rear axle through the point `look` ahead on the way (behind, backing up): tan δ = 2·wb·sin α / look,
  //    look = a + b·v (at least lo) + w·wheelbase;
  //  - the bend ahead fed forward (ff): δ = atan(wb·κ), κ — how fast the way turns a little ahead;
  //  - Stanley (st): the leading axle (the front one, the rear one backing up) onto its nearest point of the way: δ = heading error +
  //    atan(k·e / (ks + v)).
  // A driver's traits (c.drv, Pilot.trait) make the same rule sloppier: less skill looks further and reacts later.
  steer(c, W, s, rev) {
    const C = this.ctl, T = this.trait(c), g = Kin.geo(c), K = Vcls.get(c), v = Math.abs(c.v), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), sg = rev ? -1 : 1;
    let wa = 0;
    const loose = 1 + (1 - T.skill) * .8;
    if (C.pp) {
      const rx = c.x + fx * g.ar, rz = c.z + fz * g.ar, look = (Math.min(26, Math.max(C.lo, C.a + v * C.b)) + g.wb * C.w) * loose, q = W.at(s + g.ar + sg * look);
      const dx = q[0] - rx, dz = q[1] - rz, D = Math.max(1, Math.hypot(dx, dz)), al = _wrap(Math.atan2(dx, dz) - c.yaw - (rev ? Math.PI : 0));
      wa += C.pp * Math.atan(2 * g.wb * Math.sin(al) / D) * sg;
    }
    if (C.ff) { const j = Math.max(2, C.fj + v * .2), k = _wrap(W.at(s + sg * (j + C.fo))[2] - W.at(s + sg * C.fo)[2]) / j; wa += C.ff * Math.atan(g.wb * k); }
    if (C.st) {
      const ax = rev ? g.ar : g.af, px = c.x + fx * ax, pz = c.z + fz * ax, sa = this.proj(W, px, pz, s + ax, 3, 3), q = W.at(sa);
      const e = (q[0] - px) * fz - (q[1] - pz) * fx, psi = _wrap(q[2] - c.yaw), ct = Math.atan(C.k * e / ((C.ks + v) * loose));
      wa += C.st * (rev ? -psi * C.hr + ct : psi + ct);
    }
    return clamp(-wa * (1 + Math.max(0, v - 12) / 22) / K.sa, -1, 1);   // the stick for that angle (Kin.drive turns the wheels less at speed)
  },
  // the traits of a driver (0 … 1): skill (how true the wheel and the pedals are), aggr (pace, taking bends hard), care (room kept),
  // patience (waiting before going round), back (ease backing up: the pace of a manoeuvre), courtesy (room given to people and animals).
  // One rule for everybody, only these numbers differ: c.drv sets them outright (any missing ones are those of a good, calm driver); else
  // the trade (PILOT_KIND: taxi, police, fire engine, bus); else the owner of the car (a resident: the character of Mind, 79_mind.js, and
  // how they feel now — angry presses on, frightened keeps more room, tired is sloppier); else the temperament of a driver of the traffic
  // (c.dv). Worked out once every two seconds of the world clock.
  trait(c) {
    const d = c.drv; if (d) return d.T || (d.T = Object.assign({}, PILOT_TRAIT, d));
    const k = c.mode === 'taxi' ? 'taxi' : c.mode === 'cop' ? 'cop' : c.mode === 'call' ? 'call' : c.kind === 'car_bus' ? 'bus' : null; if (k) return PILOT_KIND[k];
    const t = typeof Life !== 'undefined' && Life.T || 0; if (c._tr && Math.abs(t - c._trT) < 2 / 3600) return c._tr;
    const T = c._tr || (c._tr = {}); c._trT = t; Object.assign(T, PILOT_TRAIT);
    if (c.res && typeof Mind !== 'undefined') {
      const b = { ag: c.res }, m = Mind.of(b), n = Mind.now(b), i = m.i / 4, w = m.w / 4;   // the two axes, 0 … 1: "I" (strength, achievement) and "We" (order, warmth)
      T.skill = clamp(.6 + .35 * Math.max(i, w) - (1 - n.r) * .25, .3, 1); T.aggr = clamp(.35 + .5 * (i - w) + n.a * .6, 0, 1); T.care = clamp(.35 + .4 * w + n.f * .5, 0, 1);
      T.patience = clamp(.25 + .5 * w - n.a * .6, 0, 1); T.courtesy = clamp(.2 + .6 * w, 0, 1); T.back = clamp(T.skill - .2, 0, 1);
    } else if (c.dv != null) { T.aggr = clamp(c.dv, 0, 1); T.patience = clamp(1 - c.dv, .1, .9); T.courtesy = clamp(.8 - c.dv * .5, 0, 1); }
    return T;
  },
  // the pedals for the speed vt: the acceleration it takes to get there in about a fifth of a second, as far as the class allows
  pedals(c, vt, hard) {
    const K = Vcls.get(c), v = c.v, f = 1 - .5 * Math.min(1, Math.abs(v) / K.top) ** 2, a = (vt - v) * 5;
    if (Math.abs(vt - v) < .08 && Math.abs(vt) < .3) return 0;   // standing: nothing pressed
    let thr;
    if (a >= 0) thr = v < -.05 ? Math.min(1, a / K.brk) : Math.min(hard, a / (K.acc * f));
    else thr = v > .05 ? Math.max(-1, a / K.brk) : Math.max(-hard, a / (K.acc * .6 * f));
    return Math.abs(thr) < .06 ? Math.sign(thr) * .06 : thr;   // (a touch of the pedal: let go it would roll on the drag)
  },
  // the speed of a car that is too far to be driven through the physics: the same pedals, nothing else
  speed(c, vt, dt, o) { Drive.pedal(c, Vcls.get(c), this.pedals(c, vt, o && o.thr || .5), dt); },
  // is the car driven through the physics this frame: near the player, on loaded land ahead of it and under it
  near(c) {
    const p = Walk.p, w = Walk.w; if (!p || !w || !w.inf || c.ghost) return false;
    if (c.pk > 0) return false;   // just put somewhere else (see drive)
    const r = c.phy ? this.R + 30 : this.R, dx = c.x - p.x, dz = c.z - p.z; if (dx * dx + dz * dz > r * r) return false;
    const a = c.len / 2 + 6 + Math.abs(c.v) * .6;
    return Town.loaded(c.x, c.z) && Town.loaded(c.x + Math.sin(c.yaw) * a, c.z + Math.cos(c.yaw) * a);
  },
  // the car leaves the physics: its axles where it stands, for the kinematic placing (Kin.track eases it onto its way)
  off(c) { if (c.phy) { c.phy = 0; Kin.sync(c, c.v < -.1); } },
  // one step of the driver (see the top of the file)
  drive(c, W, s, vt, dt, o) {
    c.lw = W; c.ls = s;   // the way ahead: where the turn signals look (79_lamps.js)
    if (c.pk > 0) c.pk -= dt;
    if (!dt || !this.near(c)) { this.off(c); return null; }
    // the way was moved under the car (playing together, the owner's version of where it is): the old placing eases it over for a moment
    if (c.phy && Math.abs(s - c.ps) > 3) { this.off(c); c.pk = 1; return null; }
    c.phy = 1;
    const rev = o && o.dir ? o.dir < 0 : c.v < -.1 || vt < 0 && c.v < .3, st = this.steer(c, W, s, rev), thr = this.pedals(c, vt, o && o.thr || .5);
    Drive.phys(c, thr, st, dt); c.jy = 0; Town.place(c, dt);
    return (c.ps = this.proj(W, c.x, c.z, s + c.v * dt, 4, 4));
  },
  // a manoeuvre (Plan, 73_plan.js): the moves forward and back to (gx, gz, gyaw); null when there is no way there
  plan(c, gx, gz, gyaw, o) { let S = Plan.search(c, gx, gz, gyaw, o); if (!S && !(o && o.margin)) S = Plan.search(c, gx, gz, gyaw, Object.assign({}, o, { margin: .85 }));   // (too tight to keep a cell clear: closer, still not touching)
    return S && { moves: Plan.moves(c, S), i: 0, s: null, hold: 0, n: S.n, v: (o && o.v || 8) * (.7 + this.trait(c).back * .6) }; },
  // one step of a manoeuvre: each move at a walking pace, braking to a stop at its end; standing, the wheels are turned for the next move
  // before the car rolls (as a driver turns the wheel at the cusp). Returns true once the last move is done
  // The moves are tracked on the rear axle (which rolls only where the car points): the angle the search drove each piece with, fed forward,
  // plus a correction for how far the axle is off the arc (e) and how far the heading is off it (ψ) — the kinematic law κ = κ_plan − sg·m2·ψ
  // − m1·e, stable both ways (backing up the heading term changes sign). Far from the player (nothing to drive on) the middle of the car
  // follows W as any way.
  man(c, M, dt) {
    const m = M.moves[M.i], K = Vcls.get(c);
    if (!m) { if (this.near(c)) { Drive.phys(c, this.pedals(c, 0, .5), 0, dt); Town.place(c, dt); } else this.speed(c, 0, dt); return true; }
    const L = m.R ? m.R.L : m.W.L;
    if (M.s == null) { M.s = m.dir > 0 ? 0 : L; c.ps = M.s; M.hold = M.i ? .45 : .25; }
    const rem = m.dir > 0 ? L - M.s : M.s;
    if (M.hold > 0) M.hold -= dt;
    let vt = M.hold > 0 || rem < .3 ? 0 : m.dir * Math.min(M.v, Math.sqrt(2 * K.brk * .3 * Math.max(0, rem - .2)) + .6);
    // somebody steps into the move: wait for them (the move goes on where it was)
    if (vt && m.R) { const lv = this.life(c, m.R, M.s - Kin.geo(c).ar, m.dir < 0, M.skip, true); if (lv < Math.abs(vt)) vt = m.dir * (lv < .5 ? 0 : lv); }
    if (m.R && dt && this.near(c)) {
      c.phy = 1; const g = Kin.geo(c);
      Drive.phys(c, this.pedals(c, vt, .5), this.track(c, m, M.s), dt); c.jy = 0; Town.place(c, dt);
      M.s = this.proj(m.R, c.x + Math.sin(c.yaw) * g.ar, c.z + Math.cos(c.yaw) * g.ar, M.s + c.v * dt, 3, 3); c.ps = M.s;
    } else {
      const o = M.o || (M.o = { thr: .5, dir: 1 }); o.dir = m.dir;
      const ns = this.drive(c, m.W, M.s, vt, dt, o); if (ns != null) M.s = ns; else { this.speed(c, vt, dt); M.s += c.v * dt; }
    }
    if (rem < .3 && Math.abs(c.v) < .3) { M.i++; M.s = null; }
    return false;
  },
  // the wheel on a move of a plan (see man): the stick for the angle of the front wheels
  track(c, m, s) {
    const C = this.ctl, T = this.trait(c), g = Kin.geo(c), K = Vcls.get(c), R = m.R, sg = m.dir, q = R.at(s), rx = c.x + Math.sin(c.yaw) * g.ar, rz = c.z + Math.cos(c.yaw) * g.ar;
    const psi = _wrap(c.yaw - q[2]), e = (rx - q[0]) * Math.cos(q[2]) - (rz - q[1]) * Math.sin(q[2]), loose = 1 + (1 - T.skill) * .8;
    const d = m.ff[R.seg(clamp(s + sg * C.mla, 0, R.L))], kap = Math.tan(d) / g.wb - (sg * C.m2 * psi + C.m1 * e) / loose;
    const wa = Math.atan(g.wb * kap), v = Math.abs(c.v);
    return clamp(-wa * (1 + Math.max(0, v - 12) / 22) / K.sa, -1, 1);
  },
  // a way with getting out of trouble. G: { W, s, v, o } (a Pilot way, where along it, the pace, the pedal options). The car follows W; when
  // something stands in the way (Pilot.clear) or the car pushes and does not move for longer than the driver's patience, the driver works
  // out a manoeuvre (Plan) to the first free pose of the way beyond the obstacle, forward and back as it takes, and drives it; then it goes on
  // along W. Nothing found: it waits and looks again in a moment. Nothing is ever passed through. Returns true at the end of W
  go(c, G, dt) {
    if (G.M) { if (this.man(c, G.M, dt)) { G.M = null; G.s = this.proj(G.W, c.x, c.z, G.s + G.j, G.j + 4, 8); c.ps = G.s; G.wait = 0; } return false; }
    const K = Vcls.get(c), T = this.trait(c), rest = G.W.L - G.s, free = this.clear(c, G.W, G.s);
    let vt = rest < .3 ? 0 : Math.min(G.v, this.bend(c, G.W, G.s, 34), Math.sqrt(2 * K.brk * .45 * Math.max(0, rest)) + .3);
    const lv = free ? this.life(c, G.W, G.s) : 0, q = c.wq, still = lv < .5 && q && Math.hypot(q.vx || 0, q.vz || 0) < .3;   // (one that stands on the way: round it after a while)
    vt = Math.min(vt, lv);
    const ns = this.drive(c, G.W, G.s, vt, dt, G.o || PILOT_TR);
    if (ns != null) G.s = ns; else { this.speed(c, vt, dt, G.o); G.s += c.v * dt; }
    const stall = vt > 1 && Math.abs(c.v) < .4;   // pressing on and not moving: against something
    G.wait = (!free || stall || still) && Math.abs(c.v) < .6 && rest > 1 ? (G.wait || 0) + dt : 0;
    if (G.wait > 1.5 + T.patience * 5 && (G.retry = (G.retry || 0) - dt) <= 0) {
      G.retry = 2;
      const room = Plan.around(c, G.W, G.s, 90), dk = Plan.discs(c), g = Kin.geo(c);
      for (let j = c.len + 8; j < 90 && G.s + j < G.W.L + 4; j += 3) {
        const q = G.W.at(G.s + j), rx = q[0] + Math.sin(q[2]) * g.ar, rz = q[1] + Math.cos(q[2]) * g.ar;
        if (!Plan.free(room, dk, rx, rz, q[2])) continue;
        const M = this.plan(c, q[0], q[1], q[2], { room, max: 40000 }); if (M) { G.M = M; G.j = j; }
        break;
      }
    }
    return rest < 2 && Math.abs(c.v) < .3;
  },
  // people and animals near the way (Nav.bodies, with how they move): the driver lets them go and passes only behind one that crosses,
  // never in front of it. Whoever is in the corridor of the car, or will be before its tail is past that point (and a moment more, the
  // more courteous the driver the longer), makes it stop short of them; one walking away from the way frees it as soon as it is out.
  // Returns the speed that still stops in time (1e9: nobody), c.wq — who it waits for (not c.lq: the taxi keeps its pose of the frame there, 79_taxi.js); skip: one not to wait for (the fare of a taxi)
  // (mov: only those on the move: the plan of a manoeuvre already keeps clear of whoever stands)
  life(c, W, s, rev, skip, mov) {
    const K = Vcls.get(c), T = this.trait(c), brk = K.brk * .55, v = Math.abs(c.v), hl = c.len / 2, hw = (c.wid || 6) / 2 + .8 + T.courtesy, sg = rev ? -1 : 1, look = v * v / (2 * brk) + 14;
    c.wq = null; let lim = 1e9; const near = this._near || (this._near = []); near.length = 0;
    for (const e of Nav.bodies) { const q = e.o; if (e.car || q === skip || Math.abs(q.y - c.y) > 6 || mov && Math.hypot(q.vx || 0, q.vz || 0) < .3) continue; const dx = q.x - c.x, dz = q.z - c.z; if (dx * dx + dz * dz < (look + hl + 16) ** 2) near.push(q); }
    if (!near.length) { c.hb = 0; return lim; }
    const vs = Math.max(v, 3), t2 = (c.len + 3) / vs + .6 + T.courtesy;
    for (let e = 0; e <= look; e += 2) {
      const a = W.at(s + sg * (hl + e)), t1 = e / vs + t2;
      for (const q of near) {
        const vx = q.vx || 0, vz = q.vz || 0, ax = q.x - a[0], az = q.z - a[1], L2 = vx * vx + vz * vz, t = L2 > .01 ? clamp(-(ax * vx + az * vz) / L2, 0, t1) : 0, ex = ax + vx * t, ez = az + vz * t;
        if (ex * ex + ez * ez < hw * hw) { const u = Math.sqrt(2 * brk * Math.max(0, e - 2.5)); if (u < lim) { lim = u; c.wq = q; } }
      }
      if (lim < 1e8) break;
    }
    this.honk(c, T, lim);
    return lim;
  },
  // somebody stands on the way and does not go: after a moment the driver honks, sooner and more often the less patient, twice if bold
  // (the horn is heard by those in front: 79_mind.js makes each step aside in their own manner). c.hb — since when it waits (seconds)
  honk(c, T, lim) {
    const q = c.wq, t = now() / 1000, still = q && lim < 1 && Math.abs(c.v) < 1 && Math.hypot(q.vx || 0, q.vz || 0) < .3 && c.mode !== 'you';
    if (!still) { c.hb = 0; return; } if (!c.hb) c.hb = t;
    if (t - c.hb > .8 + T.patience * 3 && t > (c.hn || 0)) { c.hn = t + 5 + T.patience * 8; if (typeof Horn !== 'undefined') Horn.toot(c, T.aggr > .6 ? 2 : 1); }
  },
  // the speed a bend ahead allows (A: how hard the tyres may be pushed sideways, cells/s²), braking for it in time with the brakes of the class
  bend(c, W, s, A) {
    const K = Vcls.get(c), T = Kin.tip(c), y0 = W.at(s)[2], a = Math.min(A || 30, T ? T.A * .7 : 1e9) * (.8 + this.trait(c).aggr * .4); let v = 1e9;   // (a bold driver takes the bend harder; nobody takes it near tipping over: Kin.tip)
    for (const j of [6, 14, 26, 44]) { const dy = Math.abs(_wrap(W.at(s + j)[2] - y0)); if (dy < .02) continue; v = Math.min(v, Math.sqrt(a * j / dy + K.brk * .6 * j)); }
    return v;
  },
  // nothing in the way a stopping distance ahead along the way (behind, backing up): blocks at body height over the ground the car is on
  // (a wall, a fence, a row of cones: whatever a good driver would not drive into, a stick it could crush too) across the width of the car,
  // and vehicles, people and animals at the pose there (Drive.free)
  clear(c, W, s, rev) {
    const K = Vcls.get(c), w = Walk.w, look = c.v * c.v / (2 * K.brk) + 2 + this.trait(c).care * 2, hl = c.len / 2, hw = (c.wid || 6) / 2 + .4, sg = rev ? -1 : 1, y0 = Math.round(c.y);
    if (w) for (let e = 0; e <= look; e += 1) {
      const q = W.at(s + sg * (hl + e)), nx = Math.cos(q[2]), nz = -Math.sin(q[2]);
      for (let k = -hw; k <= hw + .01; k += 2 * hw / Math.ceil(2 * hw / .7)) { const X = Math.floor(q[0] + nx * k), Z = Math.floor(q[1] + nz * k); for (let Y = y0 + 1; Y <= y0 + 4; Y++) if (w.solid(X, Y, Z)) return false; }
    }
    const q = W.at(s + sg * look); return Drive.free(c, q[0] - Math.sin(q[2]) * hl * sg, q[1] - Math.cos(q[2]) * hl * sg, q[2]);
  },
};

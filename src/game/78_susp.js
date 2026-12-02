// ---------- the suspension: a spring and a damper over each wheel of a vehicle (the same for every driver: Drive.phys) ----------
// The body of a car is not glued to the ground. It rides on four springs, one over each wheel, and swings on them:
//  - the ground under a wheel is the voxel steps smoothed over the footprint of the tyre (a wheel rolls up a 1-cell step, it does not
//    hit it; a bigger wheel smooths a bigger step: veh.wr). A road of 1-cell terraces is a slope, not a stair;
//  - each spring pushes the body up by its preload (a quarter of the weight) plus the stiffness times how far it is pressed, and the
//    damper takes the speed out of it. A spring that is not pressed any more pushes nothing: the wheel leaves the ground. When no
//    wheel touches, the body flies on what it had: over the crest of a ramp at speed the car jumps, and lands on its springs;
//  - pressed past its travel the spring hits the bump stop (much stiffer), and past that the body is lifted out of the ground at once,
//    taking the speed of the ground (a step taken fast kicks the car up);
//  - the pedals and the turns load the springs: speeding up the nose lifts, braking it dives, in a turn the body rolls out of it
//    (the inertia of a body whose weight sits SUSP.h above the axles).
// The body's pose is the vehicle's pose: c.y (its height where the wheels touch at rest), c.vy, c.tilt (pitch, + nose down) with its
// rate c.tw, c.bank (roll, + the right side up) with its rate c.bw; everything that checks a vehicle against the blocks (Drive.worldFree,
// buried), draws it (Town.draw) or rides in it (Drive.seatP, the first person view, VR) reads the same numbers. c.air: seconds in the air.
// Units: cells (20 cm), seconds; gravity is the game's 62 cells/s².
const SUSP = {
  g: 62,
  w: 9.5,     // rad/s: the body bounces about 1.5 times a second
  z: .34,     // the share of critical damping: a little more than one swing after a bump
  up: 1,      // cells: the travel of a spring, then the bump stop
  stop: .6,   // cells: how far the bump stop gives before the body is lifted out of the ground
  ks: 10,     // the bump stop is this much stiffer than the spring
  h: .4,      // the weight sits this share of the body's height above the ground (how much the pedals and the turns tilt the body)
  rk: 1.2,    // the roll is stiffer than the pitch (anti-roll bars)
  n: 4,       // sub-steps per frame (the bump stop is stiff)
  max: .45,   // rad: the body never tilts further than this on its springs (a jump may pitch it more: no spring holds it in the air)
};
const Susp = {
  // the corners of a vehicle: along (a, cells from the middle, + ahead) and across (b, + right), and the half width of the tyre footprint
  geo(c) {
    const u = c, m = u.it.model; if (m.susp) return m.susp;
    const k = Kin.geo(u), v = u.veh || {}, wr = (v.wr || 6.5) / 4, tk = v.tk ? v.tk / 8 : Math.max(.5, u.wid / 2 - 1.2), lean = !!v.lean;
    const af = k.wb > 1 ? k.af : u.len * .35, ar = k.wb > 1 ? k.ar : -u.len * .35, b = lean ? 0 : tk;
    // the weight on each wheel: the axle nearer the middle carries more (the springs hold the body level at rest); the height of the
    // weight: veh.cg if the model gives it, else 0.4 of the body's height
    const wf = -ar / (af - ar) / 2, h = v.cg ? v.cg[0] / 4 : m.size[1] / 4 * SUSP.h;
    return (m.susp = { A: [af, af, ar, ar], B: [-b, b, -b, b], W: [wf, wf, .5 - wf, .5 - wf], h, fp: clamp(Math.round(wr * 1.6), 2, 6), Ip: Math.max(1, ((af - ar) / 2) ** 2 * 1.1), Ir: Math.max(.5, b * b * 1.1), lean });
  },
  // the smoothed ground under one wheel at (x, z): the heights of the columns along the heading over the footprint, weighted to its
  // middle; null if nothing under the wheel (a void, water, or the wheel inside a wall)
  wheel(x, z, fx, fz, y, fp) {
    let s = 0, n = 0;
    for (let k = -fp; k <= fp; k++) { const g = Town.ground(x + fx * k, z + fz * k, y), q = fp + 1 - Math.abs(k); if (g != null && g < y + 3.5) { s += g * q; n += q; } }
    return n ? s / n : null;
  },
  // the ground under the four wheels of c (Gs: an array of 4, null where none)
  sample(c, S, Gs) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), t = Math.tan(c.tilt || 0), r = Math.tan(c.bank || 0); let any = 0;
    for (let i = 0; i < 4; i++) {
      const a = S.A[i], b = S.B[i]; if (S.lean && (i & 1)) { Gs[i] = Gs[i - 1]; continue; }
      const x = c.x + fx * a + fz * b, z = c.z + fz * a - fx * b, h = c.y - t * a + r * b;
      Gs[i] = this.wheel(x, z, fx, fz, h + 1, S.fp); if (Gs[i] != null) any++;
    }
    return any;
  },
  // one frame: G (the ground under the wheels now) and the motion of the car (ax: how fast it speeds up along its heading, al: sideways
  // towards the inside of the turn). Moves c.y, c.vy, c.tilt, c.tw, c.bank, c.bw; returns the hardest blow of a spring this frame (cells/s)
  step(c, S, G, ax, al, dt) {
    const P = SUSP, g = P.g, K = P.w * P.w / 4, C = 2 * P.z * P.w / 4, n = P.n, h = dt / n, G0 = c.sg || (c.sg = G.slice()), A = S.A, B = S.B;
    // a jump of the ground (a vehicle put somewhere else, a world loaded under it): no speed is taken from it
    for (let i = 0; i < 4; i++) if (G[i] != null && (G0[i] == null || Math.abs(G[i] - G0[i]) > 6)) G0[i] = G[i];
    let y = c.y, vy = c.vy || 0, p = c.tilt || 0, pw = c.tw || 0, r = S.lean ? 0 : c.bank || 0, rw = S.lean ? 0 : c.bw || 0, hit = 0, touch = 0;
    for (let s = 1; s <= n; s++) {
      const f = s / n; let fy = -g, fp = -ax * S.h / S.Ip, fr = S.lean ? 0 : al * S.h / S.Ir * (1 / P.rk);
      const tp = Math.tan(p), tr = Math.tan(r), cp = 1 + tp * tp, cr = 1 + tr * tr;
      for (let i = 0; i < 4; i++) {
        if (G[i] == null) continue;
        const gi = G0[i] + (G[i] - G0[i]) * f, dg = (G[i] - G0[i]) / dt, a = A[i], b = B[i];
        const hi = y - a * tp + b * tr, dh = vy - a * cp * pw + b * cr * rw, x = gi - hi, dv = dg - dh;
        let F = g * S.W[i] + K * x + C * dv;
        if (x > P.up) F += P.ks * K * (x - P.up) + P.ks * .3 * C * dv;   // the bump stop
        if (F <= 0) continue;   // the spring is not pressed: the wheel hangs in the air
        touch = 1; fy += F; fp -= F * a / S.Ip; if (!S.lean) fr += F * b / S.Ir * P.rk;
      }
      vy += fy * h; pw += fp * h; rw += fr * h;
      y += vy * h; p += pw * h; r += rw * h;
      // pressed through the bump stop: the corner is lifted out of the ground at once and moves with it (a blow, shared by the lift
      // of the body and its turn about the middle as their inertias say)
      for (let i = 0; i < 4; i++) {
        if (G[i] == null) continue;
        const gi = G0[i] + (G[i] - G0[i]) * f, a = A[i], b = B[i], hi = y - a * Math.tan(p) + b * Math.tan(r), x = gi - hi - P.up - P.stop;
        if (x <= 0) continue;
        const ka = a * a / S.Ip, kb = S.lean ? 0 : b * b / S.Ir * P.rk, kk = 1 + ka + kb;
        y += x / kk; p -= x * a / S.Ip / kk; if (!S.lean) r += x * b * P.rk / S.Ir / kk;
        const dv = (G[i] - G0[i]) / dt - (vy - a * pw + b * rw); if (dv > 0) { vy += dv / kk; pw -= dv * a / S.Ip / kk; if (!S.lean) rw += dv * b * P.rk / S.Ir / kk; hit = Math.max(hit, dv); }
      }
    }
    for (let i = 0; i < 4; i++) G0[i] = G[i];
    // on the ground the springs keep the body within its tilt; in the air nothing turns it but the spin it took off with (a little air drag)
    if (touch) { const m = P.max + Math.abs(Math.atan2(((G[2] ?? G[0] ?? 0) + (G[3] ?? G[1] ?? 0)) / 2 - ((G[0] ?? G[2] ?? 0) + (G[1] ?? G[3] ?? 0)) / 2, A[0] - A[2])); if (Math.abs(p) > m) { p = Math.sign(p) * m; pw *= .5; } if (Math.abs(r) > P.max) { r = Math.sign(r) * P.max; rw *= .5; } }
    else { pw *= 1 - Math.min(1, dt * .4); rw *= 1 - Math.min(1, dt * .4); }
    c.air = touch ? 0 : (c.air || 0) + dt;
    c.y = y; c.vy = Math.max(-90, vy); c.tilt = clamp(p, -1.2, 1.2); c.tw = pw; if (!S.lean) { c.bank = clamp(r, -.6, .6); c.bw = rw; }
    return hit;
  },
};

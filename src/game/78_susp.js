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
// rate c.tw, c.bank (roll, + the right side up) with its rate c.bw (up on two wheels the roll is Drive.tip's: c.tp); everything that checks a vehicle against the blocks (Drive.worldFree,
// buried), draws it (Town.draw) or rides in it (Drive.seatP, the first person view, VR) reads the same numbers. c.air: seconds in the air.
// Units: cells (20 cm), seconds; gravity is the world's (GRAV, 00_util.js).
const SUSP = {
  g: GRAV,
  w: 9.5,     // rad/s: the body bounces about 1.5 times a second
  z: .34,     // the share of critical damping: a little more than one swing after a bump
  up: 1,      // cells: the travel of a spring, then the bump stop
  stop: .6,   // cells: how far the bump stop gives before the body is lifted out of the ground
  ks: 10,     // the bump stop is this much stiffer than the spring
  h: .4,      // the weight sits this share of the body's height above the ground (how much the pedals and the turns tilt the body)
  rk: .8,     // the roll is softer than the pitch: weaving, the body leans a few degrees out of each turn (about 18° per g)
  n: 4,       // sub-steps per frame (the bump stop is stiff)
  max: .45,   // rad: the body never tilts further than this on its springs (a jump may pitch it more: no spring holds it in the air)
};
const Susp = {
  // the corners of a vehicle: along (a, cells from the middle, + ahead) and across (b, + right), and the half width of the tyre footprint
  geo(c) {
    const u = c, m = u.it.model; if (m.susp) return m.susp;
    const k = Kin.geo(u), v = u.veh || {}, s = m.size, wr = (v.wr || 6.5) / 4, lean = !!v.lean;
    const af = k.wb > 1 ? Math.max(k.af, k.ar) : u.len * .35, ar = k.wb > 1 ? Math.min(k.af, k.ar) : -u.len * .35;   // (the axles where they are: rear-wheel steering names them by their job, Kin.geo)
    // the half tracks of the two axles (veh.tk from CAR.make, voxels: one wheel in front has none), else the body less the tyres
    const t0 = Math.max(.5, u.wid / 2 - 1.2), tk = v.tk ? [v.tk[0] / 8, v.tk[1] / 8] : [t0, t0], bf = lean ? 0 : tk[0], br = lean ? 0 : tk[1];
    // the weight on each wheel: as near to an axle as the weight is (veh.cg: its height and where along, voxels; else 0.4 of the body's
    // height, in the middle), so the springs hold the body level at rest
    // The weight is always between the axles (at least .15 of the wheelbase in from either): a model whose middle is behind its rear axle
    // (a tractor with the plough on its hitch, 96_work.mjs) is no wheelie at rest. The body turns about the weight (zc), not about its middle
    const k0 = af - ar > .5 ? clamp(((v.cg ? (v.cg[1] - s[2] / 2) / 4 : 0) - ar) / (af - ar), .15, .85) : .5, zc = af - ar > .5 ? ar + k0 * (af - ar) : 0, wf = k0 / 2, h = v.cg ? v.cg[0] / 4 : s[1] / 4 * SUSP.h, bm = Math.max(.5, (bf + br) / 2);
    return (m.susp = { A: [af, af, ar, ar], B: [-bf, bf, -br, br], W: [wf, wf, .5 - wf, .5 - wf], zc, h, fp: clamp(Math.round(wr * 1.6), 2, 6), Ip: Math.max(1, ((af - ar) / 2) ** 2 * 1.1), Ir: Math.max(.5, bm * bm * 1.1), lean });
  },
  // the smoothed ground under one wheel at (x, z): the heights of the columns along the heading over the footprint, weighted to its
  // middle; null if nothing under the wheel (a void, water, or the wheel inside a wall)
  // (a step higher than a wheel climbs, DRIVE_STEP, is not smoothed into a ramp: it stays a wall that the body runs into, worldFree)
  wheel(x, z, fx, fz, y, fp) {
    let s = 0, n = 0; const g0 = Ground.at(x, z, y), lim = DRIVE_STEP + .5;
    for (let k = -fp; k <= fp; k++) { const g = k ? Ground.at(x + fx * k, z + fz * k, y) : g0, q = fp + 1 - Math.abs(k); if (g != null && g < y + 3.5 && (g0 == null || Math.abs(g - g0) <= lim)) { s += g * q; n += q; } }
    return n ? s / n : null;
  },
  // A wall for the wheels: at the pose (x, z, yaw) the ground under a wheel stands more than a step the wheels climb (DRIVE_STEP)
  // over the ground under the same wheel now. The body of a vehicle is checked from DRIVE_STEP + 1 cells up (the springs sag, Occ.slack),
  // so a step of 3 was no wall for the body, and the wheels rolled up it as up a step of 2 (Ground.at reaches three cells up)
  wall(c, x, z, yaw) {
    if (!c.it || !c.it.model) return false;
    const S = this.geo(c), f0 = Math.sin(c.yaw), z0 = Math.cos(c.yaw), fx = Math.sin(yaw), fz = Math.cos(yaw), t = Math.tan(clamp(c.tilt || 0, -1.2, 1.2)), r = S.lean ? 0 : Math.tan(clamp(c.bank || 0, -1.2, 1.2));
    for (let i = 0; i < 4; i++) {
      const a = S.A[i], b = S.B[i]; if (S.lean && (i & 1)) continue;
      if (Ground.rise(c.x + f0 * a + z0 * b, c.z + z0 * a - f0 * b, x + fx * a + fz * b, z + fz * a - fx * b, c.y - t * a + r * b + 1) > DRIVE_STEP + .5) return true;
    }
    return false;
  },
  // the ground under the four wheels of c (Gs: an array of 4, null where none)
  sample(c, S, Gs) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), t = Math.tan(clamp(c.tilt || 0, -1.2, 1.2)), r = Math.tan(clamp(c.bank || 0, -1.2, 1.2)); let any = 0;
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
    const P = SUSP, nr = S.lean || c.tp > 0, vg = Math.abs(c.v || 0) + 4, g = P.g, K = P.w * P.w / 4, C = 2 * P.z * P.w / 4, n = P.n, h = dt / n, G0 = c.sg || (c.sg = G.slice()), B = S.B;
    // a jump of the ground (a vehicle put somewhere else, a world loaded under it): no speed is taken from it
    for (let i = 0; i < 4; i++) if (G[i] != null && (G0[i] == null || Math.abs(G[i] - G0[i]) > 6)) G0[i] = G[i];
    // (worked out at the weight, zc along from the middle: the arms of the wheels from there, its height and speed; c.y is the middle's)
    const zc = S.zc || 0, A = zc ? S.zA || (S.zA = S.A.map(a => a - zc)) : S.A;
    let p = c.tilt || 0, pw = c.tw || 0, y = c.y - zc * Math.tan(p), vy = (c.vy || 0) - zc * (1 + Math.tan(p) ** 2) * pw, r = nr ? 0 : c.bank || 0, rw = nr ? 0 : c.bw || 0, hit = 0, touch = 0;
    for (let s = 1; s <= n; s++) {
      const f = s / n; let fy = -g, fp = -ax * S.h / S.Ip, fr = nr ? 0 : al * S.h / S.Ir * (1 / P.rk);
      const tp = Math.tan(p), tr = Math.tan(r), cp = 1 + tp * tp, cr = 1 + tr * tr;
      for (let i = 0; i < 4; i++) {
        if (G[i] == null) continue;
        const gi = G0[i] + (G[i] - G0[i]) * f, dg = clamp((G[i] - G0[i]) / dt, -vg, vg), a = A[i], b = B[i];   // (the ground under a rolling wheel rises at most as fast as the wheel rolls on: a step is climbed, not a catapult)
        const hi = y - a * tp + b * tr, dh = vy - a * cp * pw + b * cr * rw, x = gi - hi, dv = dg - dh;
        const Fs = g * S.W[i] + K * x; if (Fs <= 0) continue;   // the spring is out to its full length: the wheel hangs in the air
        let F = Fs + C * dv;
        if (x > P.up) F += P.ks * K * (x - P.up) + P.ks * .3 * C * dv;   // the bump stop
        if (F <= 0) continue;   // the body rises off it faster than the spring follows: the wheel leaves the ground
        touch = 1; fy += F; fp -= F * a / S.Ip; if (!nr) fr += F * b / S.Ir * P.rk;
      }
      vy += fy * h; pw += fp * h; rw += fr * h;
      y += vy * h; p += pw * h; r += rw * h;
      // pressed through the bump stop: the corner is lifted out of the ground at once and moves with it (a blow, shared by the lift
      // of the body and its turn about the middle as their inertias say)
      for (let i = 0; i < 4; i++) {
        if (G[i] == null) continue;
        const gi = G0[i] + (G[i] - G0[i]) * f, a = A[i], b = B[i], hi = y - a * Math.tan(p) + b * Math.tan(r), x = gi - hi - P.up - P.stop;
        if (x <= 0) continue;
        const ka = a * a / S.Ip, kb = nr ? 0 : b * b / S.Ir * P.rk, kk = 1 + ka + kb;
        y += x / kk; p -= x * a / S.Ip / kk; if (!nr) r += x * b * P.rk / S.Ir / kk;
        const dv = clamp((G[i] - G0[i]) / dt, -vg, vg) - (vy - a * pw + b * rw); if (dv > 0) { vy += dv / kk; pw -= dv * a / S.Ip / kk; if (!nr) rw += dv * b * P.rk / S.Ir / kk; hit = Math.max(hit, dv); }
      }
    }
    for (let i = 0; i < 4; i++) G0[i] = G[i];
    // the slope of the ground across the vehicle (+ the right side up): the body may lean that much more, and gravity pushes it over (Drive.tip)
    const gl = (G[0] ?? G[1]) != null && (G[2] ?? G[3]) != null ? 1 : 0, wl = ((G[0] ?? G[1] ?? 0) + (G[2] ?? G[3] ?? 0)) / 2, wr = ((G[1] ?? G[0] ?? 0) + (G[3] ?? G[2] ?? 0)) / 2, bw = (B[1] - B[0] + B[3] - B[2]) / 2;
    const gr = gl && bw > .5 ? Math.atan2(wr - wl, bw) : 0; c.gsl = gr;
    // on the ground the springs keep the body within its tilt; in the air nothing turns it but the spin it took off with (a little air drag)
    if (touch) { const m = P.max + Math.abs(Math.atan2(((G[2] ?? G[0] ?? 0) + (G[3] ?? G[1] ?? 0)) / 2 - ((G[0] ?? G[2] ?? 0) + (G[1] ?? G[3] ?? 0)) / 2, A[0] - A[2])); if (Math.abs(p) > m) { p = Math.sign(p) * m; pw *= .5; } const mr = P.max + Math.abs(gr); if (Math.abs(r) > mr) { r = Math.sign(r) * mr; rw *= .5; } }
    else { pw *= 1 - Math.min(1, dt * .4); rw *= 1 - Math.min(1, dt * .4); }
    c.air = touch ? 0 : (c.air || 0) + dt;
    p = clamp(p, -1.2, 1.2); c.y = y + zc * Math.tan(p); c.vy = Math.max(-90, vy + zc * (1 + Math.tan(p) ** 2) * pw); c.tilt = p; c.tw = pw; if (!nr) { c.bank = clamp(r, -1.4, 1.4); c.bw = rw; }
    return hit;
  },
};

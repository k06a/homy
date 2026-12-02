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
const Pilot = {
  R: PILOT_R, rays: new Map(),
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
  // the wheel: the front wheels for the arc of the rear axle through the point `look` ahead on the way (behind, backing up)
  steer(c, W, s, rev) {
    const g = Kin.geo(c), K = Vcls.get(c), v = Math.abs(c.v), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), rx = c.x + fx * g.ar, rz = c.z + fz * g.ar;
    const look = clamp(3 + v * .35, 4, 26) + g.wb * .5, q = W.at(s + g.ar + (rev ? -look : look));
    const dx = q[0] - rx, dz = q[1] - rz, D = Math.max(1, Math.hypot(dx, dz)), al = _wrap(Math.atan2(dx, dz) - c.yaw - (rev ? Math.PI : 0));
    const wa = Math.atan(2 * g.wb * Math.sin(al) / D) * (rev ? -1 : 1);
    return clamp(-wa * (1 + Math.max(0, v - 12) / 22) / K.sa, -1, 1);   // the stick for that angle (Kin.drive turns the wheels less at speed)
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
    if (c.pk > 0) c.pk -= dt;
    if (!dt || !this.near(c)) { this.off(c); return null; }
    // the way was moved under the car (playing together, the owner's version of where it is): the old placing eases it over for a moment
    if (c.phy && Math.abs(s - c.ps) > 3) { this.off(c); c.pk = 1; return null; }
    c.phy = 1;
    const rev = c.v < -.1 || vt < 0 && c.v < .3, st = this.steer(c, W, s, rev), thr = this.pedals(c, vt, o && o.thr || .5);
    Drive.phys(c, thr, st, dt); c.jy = 0; Town.place(c, dt);
    return (c.ps = this.proj(W, c.x, c.z, s + c.v * dt, 4, 4));
  },
  // the speed a bend ahead allows (A: how hard the tyres may be pushed sideways, cells/s²), braking for it in time with the brakes of the class
  bend(c, W, s, A) {
    const K = Vcls.get(c), y0 = W.at(s)[2]; let v = 1e9;
    for (const j of [6, 14, 26, 44]) { const dy = Math.abs(_wrap(W.at(s + j)[2] - y0)); if (dy < .02) continue; v = Math.min(v, Math.sqrt((A || 30) * j / dy + K.brk * .6 * j)); }
    return v;
  },
  // nothing in the way a stopping distance ahead along the way: the blocks, vehicles, people, animals (Drive.free at that pose)
  clear(c, W, s) { const look = c.v * c.v / (2 * Vcls.get(c).brk) + c.len / 2 + 3, q = W.at(s + look); return Drive.free(c, q[0] - Math.sin(q[2]) * c.len / 2, q[1] - Math.cos(q[2]) * c.len / 2, q[2]); },
};

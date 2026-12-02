// ---------- hovering: one physics for a body held up by its own thrust (the flying saucer), and the pilot that flies it ----------
// The body is a point mass with a thrust it can point anywhere within limits (as a multirotor does by tilting: the attitude follows the
// thrust, Mellinger & Kumar 2011, "Minimum snap trajectory generation and control for quadrotors"; Faessler, Franchi, Scaramuzza 2018,
// "Differential flatness of quadrotor dynamics subject to rotor drag", arXiv 1712.02402): the thrust acceleration a (aH sideways, aV up
// and down beyond what holds it against gravity) against a linear drag (the "rotor drag" of Faessler et al.):
//   v' = a − kd·v,   x' = v,   the disc tilted towards a: pitch = atan(a_z / g), roll = atan(−a_x / g)   (flatness: attitude from acceleration)
// Its top speed is a / kd. The pilot (Hover.seek / Hover.follow) is a tracker of a point or of a plan: the wanted velocity is the plan's
// own (fed forward) plus the error times kp, no faster than the body may go and slow enough to stop in time (√(2·a·d)); the thrust is
// what holds the drag at that velocity plus kv times what is missing. A saucer far from the player sits on its plan (Hover.keep).
const HOVER_G = 49;   // gravity, cells/s² (9.8 m/s² at 5 cells a metre), for the tilt
const HOVER = { kp: 1.2, kv: 3, kpy: 1.6, brake: .6 };
const Hover = {
  // the parameters of a body: aH, aV (cells/s²), kd (1/s), vV (cells/s up or down at most)
  make(o) { return { aH: o.aH || 80, aV: o.aV || 160, kd: o.kd || .5, vV: o.vV || 300 }; },
  // one step: s { x, y, z, vx, vy, vz }, the thrust acceleration the pilot asks (clamped to what the body can); s.ax, s.az keep what it gave
  phys(s, B, ax, ay, az, dt) {
    if (!(dt > 0)) return; const h = Math.hypot(ax, az), k = h > B.aH ? B.aH / h : 1; ax *= k; az *= k; ay = clamp(ay, -B.aV, B.aV);
    const e = Math.exp(-B.kd * dt), f = (1 - e) / B.kd;   // exact for a constant thrust over the step: v → a/kd + (v − a/kd)·e^(−kd·dt)
    let vt = ax / B.kd, v0 = s.vx || 0; s.x += vt * dt + (v0 - vt) * f; s.vx = vt + (v0 - vt) * e;
    vt = ay / B.kd; v0 = s.vy || 0; s.y += vt * dt + (v0 - vt) * f; s.vy = vt + (v0 - vt) * e;
    vt = az / B.kd; v0 = s.vz || 0; s.z += vt * dt + (v0 - vt) * f; s.vz = vt + (v0 - vt) * e;
    s.ax = ax; s.ay = ay; s.az = az;
  },
  // the tilt of the disc from the thrust it gives: [about x, about z]
  tilt(s) { const g = HOVER_G + (s.ay || 0) * .3; return [Math.atan2(s.az || 0, g), Math.atan2(-(s.ax || 0), g)]; },
  // the pilot: to the point (x, y, z), no faster than V sideways, with the plan's own velocity r (or null) fed forward. Returns the distance
  // left sideways
  seek(s, B, x, y, z, V, dt, r) {
    const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), rx = r ? r.vx : 0, rz = r ? r.vz : 0, ry = r ? r.vy : 0;
    let vx = rx + dx * HOVER.kp, vz = rz + dz * HOVER.kp; const lim = Math.min(V, Math.sqrt(2 * B.aH * HOVER.brake * d) + Math.hypot(rx, rz)), vh = Math.hypot(vx, vz);
    if (vh > lim) { vx *= lim / vh; vz *= lim / vh; }
    const vy = clamp(ry + (y - s.y) * HOVER.kpy, -B.vV, B.vV);
    this.phys(s, B, B.kd * vx + HOVER.kv * (vx - (s.vx || 0)), B.kd * vy + HOVER.kv * (vy - (s.vy || 0)), B.kd * vz + HOVER.kv * (vz - (s.vz || 0)), dt);
    return Math.hypot(x - s.x, z - s.z);
  },
  // far from the player: on the plan exactly, with its velocity (the drag held: the thrust it would give)
  keep(s, B, x, y, z, r) { s.x = x; s.y = y; s.z = z; s.vx = r ? r.vx : 0; s.vy = r ? r.vy : 0; s.vz = r ? r.vz : 0; s.ax = B.kd * s.vx; s.ay = 0; s.az = B.kd * s.vz; },
};

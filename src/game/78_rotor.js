// ---------- a helicopter in the air: one physics for every rotorcraft, and a pilot that only works its controls ----------
// Anton: police, taxis and builders obey the same rules as everybody; their tasks are what makes them special, never a way round the rules.
// So a helicopter is not put where it should be: it flies. Rotor.step is the machine: the main rotor pulls along the mast with the
// collective (col, 0 … 1 of its full pull ROTOR.T × g), the cyclic tilts the disc (cp nose down / up, cr to the right / left, −1 … 1 of
// ROTOR.A), the pedals turn it about the mast (cy, −1 … 1 of ROTOR.W rad/s). The body follows the disc with a lag, gravity pulls, the air
// holds it back (more across the way it flies than along it, and much more up and down), and it never goes through blocks: its skids, its
// nose, its tail and the tips of its rotor stop at whatever stands there (a wall, a roof, a tree), and it sits down on the ground or a roof.
// Rotor.aim is the pilot: from where it should be (and how fast it may go there) it works out the controls, nothing more. Its numbers
// (how hard it may lean, how fast it climbs) are the machine's, so whatever it does a player at the same controls could do too.
// H: x, y (the skids), z, yaw; vx, vy, vz (cells/s); tilt (nose down, rad), bank (Town.mat: + lifts the right side, so the right turn is
// a negative bank); in: { col, cp, cr, cy } the controls; gnd: sits on something. Units: cells (20 cm) and seconds.
const ROTOR = {
  g: 49, T: 1.6, A: .42, W: 1.3, lag: 4, wlag: 3,   // gravity (9.8 m/s²), full pull (× g), the most the disc tilts, the fastest turn, how fast the body follows
  dF: .02, dQ: 2.0e-4, dS: .12, dY: .3,           // the air: along the way (linear and with the square of the speed), across it, up and down
  // the body, in cells from the mast: ahead (f), to the right (r), up (h): skids, nose, tail, and the tips of the rotor. Written for a
  // machine of half-length r0 and height h0; Rotor.body scales them to the model that flies (H.rad, H.ht: 79_law.js Law.dim)
  r0: 20, h0: 14,
  pts: [[14, 0, 2], [8, 4.7, .1], [8, -4.7, .1], [-4, 4.7, .1], [-4, -4.7, .1], [-20, 0, 8], [0, 0, 6], [16, 0, 13], [-16, 0, 13], [0, 16, 13], [0, -16, 13]],
};
const Rotor = {
  m0: 0,   // the points of the body in a block before the step (Rotor.hits)
  P: ROTOR.pts,   // the points of the body of the machine being moved (Rotor.body)
  // the points of H's own body: ROTOR.pts at the size of its model, so a bigger machine keeps its longer tail and wider rotor out of the blocks
  body(H) { if (!H._pts || H._pr !== H.rad || H._ph !== H.ht) { const kr = (H.rad || ROTOR.r0) / ROTOR.r0, kh = (H.ht || ROTOR.h0) / ROTOR.h0; H._pr = H.rad; H._ph = H.ht; H._pts = ROTOR.pts.map(([f, r, h]) => [f * kr, r * kr, h * kh]); } return H._pts; },
  // a new rotorcraft state on H (hovering where it is; put above whatever it would be in: a roof, a crown, a tower)
  init(H) { this.P = this.body(H); if (Walk.w) for (let n = 0; n < 150 && this.pose(H.x, H.y, H.z, H.yaw); n++) H.y += 4;  H.vx = H.vy = H.vz = 0; H.wy = 0; H.tilt = H.tilt || 0; H.bank = H.bank || 0; H.in = { col: 1 / ROTOR.T, cp: 0, cr: 0, cy: 0 }; H.gnd = 0; return H; },
  // the ground the skids cannot go below where nothing is loaded yet (the terrain, the water)
  // the points of the body at (x, y, z) heading yaw that are in a block, as bits (where the land is loaded: elsewhere only the ground counts, Rotor.floor)
  pose(x, y, z, yaw) {
    const w = Walk.w, s = Math.sin(yaw), c = Math.cos(yaw), P = this.P; let m = 0;
    for (let i = 0; i < P.length; i++) { const [f, r, h] = P[i], px = x + s * f + c * r, pz = z + c * f - s * r; if (Town.loaded(px, pz) && w.solid(Math.floor(px), Math.floor(y + h), Math.floor(pz))) m |= 1 << i; }
    return m;
  },
  // would the body at (x, y, z) heading yaw go into a block: a point that is not in one now (H.in0: those that are, as the pose of the frame
  // found them; whatever it is already in does not count, and a move that leaves fewer points in is a way out, so a rotor caught in a
  // crown gets out of it, as a car does, Drive.free / Pilot.touch)
  hits(x, y, z, yaw) { const m = this.pose(x, y, z, yaw); return (m & ~this.m0) !== 0 && this.bits(m) >= this.bits(this.m0); },   // (fewer points in than before: on its way out, Pilot.touch)
  // does the machine H fit over (x, z), whatever way it is turned, from its landing at height y up to y + up? Every point of its body is taken
  // round the mast at its own reach with 2 cells to spare (that is how far a landing may be off): the skids need the least room, the tips
  // of the rotor and the tail the most. A place chosen by the skids alone lets the rotor sit down on the crown beside it
  room(H, x, z, y, up) {
    const w = Walk.w, low = []; for (const [f, r, h] of this.body(H)) { const d = Math.hypot(f, r); if (d) low.push([d + 2, h]); }
    low.sort((a, b) => a[0] - b[0]); for (let i = low.length - 2; i >= 0; i--) low[i][1] = Math.min(low[i][1], low[i + 1][1]);   // (the lowest point at this reach or farther)
    const R = low[low.length - 1][0], X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), n = Math.ceil(R);
    for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) {
      const r = Math.hypot(dx, dz); if (r > R) continue;
      if (Ground.hit(w, X + dx, Z + dz, Y + Math.max(1, Math.floor(low.find(e => r <= e[0])[1])), Y + up) >= 0) return false;
    }
    return true;
  },
  bits(m) { let n = 0; for (; m; m &= m - 1) n++; return n; },
  // one step of the machine (dt in seconds; long frames in short steps)
  step(H, dt) {
    if (!H.in) this.init(H);
    for (let n = Math.ceil(dt / (1 / 30)), h = dt / Math.max(1, n); n > 0; n--) this.sub(H, h);
  },
  sub(H, dt) {
    const R = ROTOR, I = H.in, k = Math.min(1, dt * R.lag), y0 = H.yaw;
    this.P = this.body(H);
    // the body follows the disc: the cyclic sets the tilt and the bank it leans to, the pedals the rate of turn
    H.tilt += (clamp(I.cp, -1, 1) * R.A - H.tilt) * k; H.bank += (-clamp(I.cr, -1, 1) * R.A - H.bank) * k;
    H.wy += (clamp(I.cy, -1, 1) * R.W - H.wy) * Math.min(1, dt * R.wlag); H.yaw = _wrap(H.yaw + H.wy * dt);
    this.m0 = this.pose(H.x, H.y, H.z, y0); if (this.hits(H.x, H.y, H.z, H.yaw)) { H.yaw = y0; H.wy = 0; }   // the turn too: the tail and the rotor never sweep into a block
    // the pull of the rotor along the mast, tilted with the body: ahead by the tilt, to the right by minus the bank
    const T = clamp(I.col, 0, 1) * R.T * R.g, st = Math.sin(H.tilt), sb = Math.sin(-H.bank), up = Math.cos(H.tilt) * Math.cos(H.bank);
    const s = Math.sin(H.yaw), c = Math.cos(H.yaw), af = T * st, ar = T * sb;
    let ax = s * af + c * ar, az = c * af - s * ar, ay = T * up - R.g;
    // the air: along the way it flies (the nose), across it and up and down
    const vf = H.vx * s + H.vz * c, vr = H.vx * c - H.vz * s, df = (R.dF + R.dQ * Math.abs(vf)) * vf, dr = (R.dS + R.dQ * Math.abs(vr)) * vr;
    ax -= s * df + c * dr; az -= c * df - s * dr; ay -= R.dY * H.vy;
    H.vx += ax * dt; H.vy += ay * dt; H.vz += az * dt;
    // where it would be; whatever is in the way stops that part of the move (it slides along a wall, sits down on a roof)
    let nx = H.x + H.vx * dt, ny = H.y + H.vy * dt, nz = H.z + H.vz * dt;
    if (this.hits(nx, ny, nz, H.yaw)) {   // each way it can still go on its own: along the ground, along one wall, up or down
      let x1 = H.x, z1 = H.z;
      if (!this.hits(nx, H.y, nz, H.yaw)) { x1 = nx; z1 = nz; }
      else if (!this.hits(nx, H.y, H.z, H.yaw)) { x1 = nx; H.vz *= -.1; }
      else if (!this.hits(H.x, H.y, nz, H.yaw)) { z1 = nz; H.vx *= -.1; }
      else { H.vx *= -.1; H.vz *= -.1; }
      if (this.hits(x1, ny, z1, H.yaw)) { if (H.vy < 0) H.gnd = 1; H.vy = 0; ny = H.y; }
      nx = x1; nz = z1; H.blk = (H.blk || 0) + dt;
    } else { H.blk = Math.max(0, (H.blk || 0) - dt); if (H.vy > .5 || !this.hits(nx, ny - .3, nz, H.yaw)) H.gnd = 0; }
    const fl = Ground.land(nx, nz); if (ny <= fl) { ny = fl; if (H.vy < 0) H.vy = 0; H.gnd = 1; }
    if (H.gnd && T * up < R.g) { const f = Math.max(0, 1 - dt * 6); H.vx *= f; H.vz *= f; H.wy *= f; }   // the skids hold it where it sits (while its weight is on them)
    H.x = nx; H.y = ny; H.z = nz; H.v = Math.hypot(H.vx, H.vz);
  },
  // what the pilot sees ahead on the way to the point (as far as it takes to stop, at least 30 cells): a block anywhere from the skids
  // to the rotor (right under it: from 4 cells below the skids, it keeps that clear of roofs and walls it passes over). Returns [the height to fly at to clear it, how far it is] or null
  see(H, dx, dz, d) {
    const vx = d > .01 ? dx / d : H.v > 4 ? H.vx / H.v : 0, vz = d > .01 ? dz / d : H.v > 4 ? H.vz / H.v : 0, far = Math.min(Math.max(60, H.v * H.v / (2 * ROTOR.g * Math.tan(ROTOR.A) * .5) + 30), d + 20);
    if (!vx && !vz) return null;
    let top = -1, at = 0; const tip = (H.rad || ROTOR.r0) * .7;
    for (let k = 0, st = Math.max(8, far / 24); k <= far; k += st) for (const sd of [0, -tip, tip]) {   // under the mast and under the tips of the rotor
      const t = this.top(H.x + vx * k + vz * sd, H.z + vz * k - vx * sd);
      if (t > H.y - 6 && t > top) { if (top < 0) at = k; top = t; }
    }
    return top < 0 ? null : [top + 5, at];
  },
  // the top of whatever stands at (x, z): the highest block of the column where the land is loaded (a crown, a roof, a tower), else the ground
  top(x, z) {
    const X = Math.floor(x), Z = Math.floor(z), g = Ground.land(X, Z); return Town.loaded(X, Z) ? Math.max(g, Ground.sky(X, Z)) : g;
  },
  // ---- the pilot: the controls that take it to (tx, ty, tz) at up to V cells/s over the ground ----
  // It flies at the point, faster the further it is but never faster than it can still stop there (leaning back as hard as the machine
  // lets it), keeps up with a point that moves (the speed of the point is added), climbs or sinks to ty at up to o.vy cells/s (o.dn
  // down), and turns its nose the way it flies once it goes faster than a walk (o.yaw: a heading of its own). Returns the distance.
  aim(H, tx, ty, tz, V, dt, o) {
    if (!H.in) this.init(H);
    const R = ROTOR, I = H.in, aMax = R.g * Math.tan(R.A) * .85;
    // the speed of the point it follows (smoothed): to keep up with something that moves
    let tvx = 0, tvz = 0; if (H.ptx != null && dt > 0) { const k = Math.min(1, dt * 3); H.tvx += ((tx - H.ptx) / dt - H.tvx) * k; H.tvz += ((tz - H.ptz) / dt - H.tvz) * k; tvx = H.tvx; tvz = H.tvz; } else { H.tvx = H.tvz = 0; }
    H.ptx = tx; H.ptz = tz;
    // and how that speed changes (smoothed the same way): one that turns takes a part of the lean for good, and only the rest of it is there to stop beside it
    let tax = 0, taz = 0; if (H.pvx != null && dt > 0) { const k = Math.min(1, dt * 2); H.tax += ((tvx - H.pvx) / dt - H.tax) * k; H.taz += ((tvz - H.pvz) / dt - H.taz) * k; tax = H.tax; taz = H.taz; } else { H.tax = H.taz = 0; }
    H.pvx = tvx; H.pvz = tvz; const ta = Math.hypot(tax, taz), tc = Math.min(1, aMax * .75 / (ta || 1)); tax *= tc; taz *= tc; const aStop = Math.sqrt(aMax * aMax - (ta * tc) ** 2);
    if (H.blk > 1.2 && !(H.esc > 0)) H.esc = 2;   // caught on something (a crown, a ledge): back off it and up, then on
    if (H.esc > 0) { H.esc -= dt; const ex = tx - H.x, ez = tz - H.z, ed = Math.hypot(ex, ez) || 1; tx = H.x - ex / ed * 30; tz = H.z - ez / ed * 30; ty = Math.max(ty, H.y + 30); V = 12; }
    const dx = tx - H.x, dz = tz - H.z, d = Math.hypot(dx, dz), see = o && o.land ? null : this.see(H, dx, dz, d);   // a tower, a hill, a tree in the way: over it
    if (see) { H.clrY = see[0]; H.clrT = 3; } else if ((H.clrT = (H.clrT || 0) - dt) <= 0) H.clrY = null;   // it stays over what it saw until well past it
    if (H.clrY != null) ty = Math.max(ty, H.clrY);
    // as fast as it may go, as it can still stop at the point, and no faster than it climbs over what is ahead in time
    const u = Math.min(Math.max(V, 12), Math.sqrt(2 * aStop * .6 * d), d * 1.2, see && see[0] > H.y ? Math.max(0, (see[1] - 20) * (o && o.vy || 30) / (see[0] - H.y)) : 1e9), ux = d > .01 ? dx / d * u : 0, uz = d > .01 ? dz / d * u : 0;
    let wx = ux + tvx, wz = uz + tvz; const wv = Math.hypot(wx, wz), cap = Math.max(V, Math.hypot(tvx, tvz) + 12); if (wv > cap) { wx *= cap / wv; wz *= cap / wv; }
    // the lean that gets that speed in about two thirds of a second, as far as the disc tilts
    let axw = (wx - H.vx) * 1.5 + tax, azw = (wz - H.vz) * 1.5 + taz; const am = Math.hypot(axw, azw); if (am > aMax) { axw *= aMax / am; azw *= aMax / am; }
    // the air holds it back at speed: lean that much more to keep the speed (as the pilot feels it)
    const s = Math.sin(H.yaw), c = Math.cos(H.yaw), vf = H.vx * s + H.vz * c, vr = H.vx * c - H.vz * s;
    const af = axw * s + azw * c + (R.dF + R.dQ * Math.abs(vf)) * vf, ar = axw * c - azw * s + (R.dS + R.dQ * Math.abs(vr)) * vr;
    I.cp = clamp(Math.atan2(af, R.g) / R.A, -1, 1); I.cr = clamp(Math.atan2(ar, R.g) / R.A, -1, 1);
    // up and down: the collective that holds the height plus what it takes to climb or sink at the speed wanted
    const up = o && o.vy || 30, dn = o && o.dn || up, vy = clamp((ty - H.y) * 1.1, -dn, up), ay = clamp((vy - H.vy) * 2.5, -R.g * .8, R.g * (R.T - 1));
    I.col = clamp((R.g + ay + R.dY * H.vy) / (R.T * R.g * Math.max(.5, Math.cos(H.tilt) * Math.cos(H.bank))), 0, 1);
    // the nose: the way it flies (or wants to), or its own heading
    const Y = o && o.yaw != null ? o.yaw : H.v > 10 ? Math.atan2(H.vx, H.vz) : null;
    I.cy = Y == null ? clamp(-H.wy, -1, 1) * .5 : clamp(_wrap(Y - H.yaw) * 1.6 - H.wy * .4, -1, 1);
    return Math.hypot(d, ty - H.y);
  },
};

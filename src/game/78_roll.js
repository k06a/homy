// ---------- the tumble: a vehicle that went over rolls as a rigid body until it rests (the same for every driver: Drive.phys) ----------
// Up on two wheels the roll is Drive.tip's. Once the weight is past the outer wheels the wheels hold nothing any more, and the body is a
// rigid box that turns about its long axis: its cross-section (the two wheels, the shoulders of the body, the edges of the roof) lands on
// the ground corner after corner, gravity and the slope under it turn it on, the ground pushes back where a corner touches and rubs
// sideways (friction), each blow takes a little of the spin (restitution). Nothing else slows it: down a steep side slope it rolls over
// and over, on the flat it rocks onto its side or its roof, or back onto its wheels, as the spin it has says. When it comes back onto its
// wheels with little spin left the springs take it again (Susp). Lying still on its side or its roof for a while, those inside rock it
// back onto its wheels (the game would be over otherwise).
// The state: c.rl (u: the sideways speed of the weight, cells/s, + to the right; vy; t: seconds at rest off its wheels), c.bank — the
// roll (any angle), c.bw — its rate, c.y — the height of the line under the middle of the body (b 0, h 0 of the body: Drive.body turns
// the body about it, c.bx 0). c.tpd — seconds since it went over (others read it as "not on its wheels").
const ROLL = {
  n: 8,       // sub-steps per frame
  mu: .55,    // the body on the ground: steel on earth and stone
  mw: .9,     // a tyre across: it does not slide sideways
  e: .12,     // restitution of a blow of a corner
  rest: 2.2,  // s lying still before it is rocked back
  back: 1.3,  // rad/s: how fast it is rocked back onto its wheels
};
const Roll = {
  // the cross-section of the body: [b across (+ right), h up from where the wheels touch, a wheel?]; hc the height of the weight; k2 the
  // square of the radius of gyration about the long axis (Kin.tip)
  hull(c, T) {
    const m = c.it.model; if (m.roll) return m.roll;
    const s = m.size, H = Math.max(2, s[1] / 4), W = Math.max(T.w + .2, c.wid / 2), w = T.d;   // (the wheels where the line it tips about is: a three-wheeler tips about the line from its front wheel to a rear one)
    const P = [[-w, 0, 1], [w, 0, 1], [W, H * .32, 0], [W * .82, H, 0], [-W * .82, H, 0], [-W, H * .32, 0]];
    return (m.roll = { P, hc: Math.min(T.h, H * .7), k2: Math.max(.5, T.k2), H });
  },
  // the top of the ground in the column at (x, z) at most a little above y; null: nothing to stand on (a void, water)
  top(x, z, y) {
    const w = Walk.w, X = Math.floor(x), Z = Math.floor(z);
    for (let Y = Math.floor(y) + 2; Y > y - 40; Y--) { if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z)) return Y; const id = w.get(X, Y - 1, Z); if (id && w.transp[id] === 2) return null; }
    return null;
  },
  // the highest ground across the body's length at lateral offset X (cells to the right of c.x, c.z)
  ground(c, X, y) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), x = c.x + fz * X, z = c.z - fx * X, hl = c.len * .3; let g = null;
    for (let k = -1; k <= 1; k++) { const q = this.top(x + fx * hl * k, z + fz * hl * k, y); if (q != null && (g == null || q > g)) g = q; }
    return g;
  },
  // over it goes (Drive.tip, the weight past the outer wheels): from the turn about the outer wheels to a free body. ph, om: the tip and
  // its rate, ts its side; the body keeps its pose (the line it turns about moves under its middle) and its motion
  start(c, T, ph, om) {
    const R = this.hull(c, T), ts = c.ts || 1, th = (c.gsl || 0) + ph * ts, w = om * ts, px = -ts * T.w, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    const X0 = px * (1 - Math.cos(th)), Y0 = -px * Math.sin(th);   // where b 0, h 0 of the body is now, turned about the outer wheels
    c.x += fz * X0; c.z -= fx * X0; c.y += Y0; c.bx = 0; c.bp = 0; c.bank = th; c.bw = w;
    const rx = -px * Math.cos(th) - R.hc * Math.sin(th), ry = -px * Math.sin(th) + R.hc * Math.cos(th);   // the weight from the outer wheels
    c.rl = { u: -w * ry, vy: w * rx, t: 0, hits: 0 };   // (ω × r: the weight turning about the wheels on the ground)
    c.tp = 0; c.tpw = 0; c.tpd = 1e-3; c.air = 0; c.sg = null; c.vy = 0;
    // the body as drawn may stand off the ground or in it (the tip turns about the outer wheels as if the ground were level): down or up
    // onto it, the lowest corner on the ground
    let gap = Infinity; const sn = Math.sin(th), cs = Math.cos(th);
    for (const p of R.P) { const X = p[0] * cs - p[1] * sn, Y = c.y + p[0] * sn + p[1] * cs, g = this.ground(c, X, Y + 1); if (g != null) gap = Math.min(gap, Y - g); }
    if (isFinite(gap) && Math.abs(gap) < 12) c.y -= gap;
  },
  // one frame of the tumble. Returns true while it goes on (false: back on its wheels, the springs have it)
  step(c, dt) {
    const T = Kin.tip(c); if (!T || !c.rl) { c.rl = null; c.tpd = 0; return false; }
    const R = this.hull(c, T), P = ROLL, S = c.rl, n = P.n, h = dt / n, g = SUSP.g, k2 = R.k2, hc = R.hc, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    let th = c.bank || 0, w = c.bw || 0, Xc = -hc * Math.sin(th), Yc = c.y + hc * Math.cos(th), u = S.u, vy = S.vy, body = 0, wheels = 0, hit = 0;
    c.tpd += dt;
    if (S.fix) {   // rocked back onto its wheels by those inside: turned towards upright about the corner on the ground, kept on the ground
      const up = Math.round(th / TAU) * TAU, d = up - th; th += Math.sign(d) * Math.min(Math.abs(d), P.back * dt); w = 0; u = 0; vy = 0;
      let lo = Infinity; for (const p of R.P) lo = Math.min(lo, p[0] * Math.sin(th) + (p[1] - hc) * Math.cos(th));
      const gy = this.ground(c, Xc, Yc + lo + 2); if (gy != null) Yc = gy - lo;
      if (Math.abs(d) < 1e-3) { Sfx.play('step', c); c.shake = Math.max(c.shake || 0, .5); return this.done(c, 0, 0, 0, Yc, hc); }
      c.bank = th; c.y = Yc - hc * Math.cos(th); c.bw = 0; return true;
    }
    for (let s = 0; s < n; s++) {
      vy -= g * h; Xc += u * h; Yc += vy * h; th += w * h;
      const sn = Math.sin(th), cs = Math.cos(th); let pen = 0, px = 0; body = 0; wheels = 0;
      for (const p of R.P) {
        const rx = p[0] * cs - (p[1] - hc) * sn, ry = p[0] * sn + (p[1] - hc) * cs, X = Xc + rx, Y = Yc + ry, gy = this.ground(c, X, Y + 1);
        if (gy == null || gy - Y < -.05) continue;
        if (p[2]) wheels++; else body++;
        // the face it touches: the top of a column (up, as the voxels are: a corner on a step stands on it) or, a corner sunk into the side
        // of a higher column, that side (it is pushed back out sideways, towards the lower ground)
        let nx = 0, ny = 1;
        if (gy - Y > .7) { let side = 0; for (const d of [.25, .5, .75, 1]) { for (const sg of [-1, 1]) if (!side) { const q = this.ground(c, X + sg * d, Y + 1); if (q == null || q - Y < .3) side = sg * d; } if (side) break; }
          if (side) { nx = Math.sign(side); ny = 0; px += side * .8; } else pen = Math.max(pen, gy - Y); }
        else pen = Math.max(pen, gy - Y);
        let vx = u - w * ry, vv = vy + w * rx; const vn = vx * nx + vv * ny;
        if (vn >= 0) continue;
        const rn = rx * ny - ry * nx, jn = -(1 + (vn < -3 ? P.e : 0)) * vn / (1 + rn * rn / k2);
        u += jn * nx; vy += jn * ny; w += rn * jn / k2;
        if (-vn > hit) hit = -vn;
        if (!p[2] && (-vn > 7 || !S.hits && -vn > 1.5) && S.hits < 3) { S.hits++; Dent.roll(c, Math.sign(p[0]) || 1, T); }   // the body lands on its side, its roof: dents (78_dent.js)
        // friction along the ground at that corner, at most mu times the push
        vx = u - w * ry; vv = vy + w * rx; const tx = ny, ty = -nx, vt = vx * tx + vv * ty, rt = rx * ty - ry * tx, mu = p[2] ? P.mw : P.mu;
        const jt = clamp(-vt / (1 + rt * rt / k2), -mu * jn, mu * jn); u += jt * tx; vy += jt * ty; w += rt * jt / k2;
      }
      if (pen > 0) Yc += pen * .8;   // out of the ground (the push above took the speed into it)
      if (px) Xc += clamp(px, -1, 1);
    }
    // along its length it slides on the body and rolls on the wheels: only the body rubs the speed away
    if (body) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), P.mu * g * dt * body / (body + wheels)); else if (!wheels) c.v -= c.v * Math.min(1, dt * .05);
    if (hit > 5) { Sfx.play(hit > 14 ? 'crash' : 'step', c); c.shake = Math.max(c.shake || 0, Math.min(1, hit / 20)); c.bump = Math.max(c.bump || 0, hit); }
    th = Math.atan2(Math.sin(th), Math.cos(th));
    // back on both its wheels (on a slope too) with little spin left: the springs take it from here
    const up = Math.abs(Math.atan2(Math.sin(th), Math.cos(th)));
    if (wheels === 2 && !body && up < 1 && Math.abs(w) < 2) return this.done(c, th, w, vy, Yc, hc);
    // lying still on its side or its roof: rocked back after a while
    if (Math.abs(w) < .4 && Math.abs(u) < 1 && Math.abs(vy) < 2 && Math.abs(c.v) < .5 && (body || wheels)) { if ((S.t += dt) > P.rest) { S.fix = 1; if (c === (Walk.ride && Walk.ride.car)) toast(tr('💥 Перевернулись! Сейчас поставим на колёса', '💥 Tipped over! Putting it back on its wheels'), 2600); } } else S.t = 0;
    // along its heading it goes on as it went: a wall at the front (or the back, going backwards) stops it with a thump
    const d = c.v * dt; if (d) { const a = Math.sign(d) * c.len / 2 + d, gw = this.top(c.x + fx * a + fz * Xc, c.z + fz * a - fx * Xc, Yc + 1);
      if (gw != null && gw > Yc + 1.5) { if (Math.abs(c.v) > 6) { Sfx.play('crash', c); c.shake = 1; } c.v *= -.15; } else { c.x += fx * d; c.z += fz * d; } }
    // the line under the middle of the body moves with it: sideways over the ground (a wall it rolls into stops it)
    const Xo = Xc + hc * Math.sin(th), nx = c.x + fz * Xo, nz = c.z - fx * Xo, Yo = Yc - hc * Math.cos(th);
    if (Math.abs(Xo) > 1e-4) { const gw = this.ground(c, Xc + Math.sign(Xo) * .5, Yc + 1); if (gw != null && gw > Yc + 1.5) { S.u = -u * .2; Xc = -hc * Math.sin(th); } else { c.x = nx; c.z = nz; S.u = u; } } else S.u = u;
    c.y = Yo; c.bank = th; c.bw = w; S.vy = vy; c.tilt = (c.tilt || 0) * (1 - Math.min(1, dt * 2)); c.tw = 0;
    return true;
  },
  // back on its wheels: the springs carry on from this pose and motion
  done(c, th, w, vy, Yc, hc) {
    th = Math.atan2(Math.sin(th), Math.cos(th));
    c.bank = th; c.bw = w; c.y = Yc - hc * Math.cos(th); c.vy = vy; c.rl = null; c.tpd = 0; c.tp = 0; c.tpw = 0; c.bx = 0; c.sg = null; c.air = 0;
    return false;
  },
};

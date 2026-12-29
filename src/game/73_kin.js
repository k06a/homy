// ---------- how a vehicle on wheels turns: the kinematic bicycle ----------
// A car does not turn about its middle. Its rear wheels roll only where they point, the front ones are turned by the steering, and the body
// swings about a point on the line of the rear axle: the smallest circle it can drive is wheelbase / tan(full lock). Everything on wheels
// takes this from three numbers of its model (Kin.geo: the wheelbase and where the two axles are) and one of its class (VCLS[].sa, how far
// the front wheels turn at full lock):
//  - the player at the wheel and a driver steering back to the lane (Drive.step) drive the bicycle itself: the steering turns the front
//    wheels (less at speed, as a driver does), the heading changes by v·tan(δ)/wb and the middle moves a little inwards (β);
//  - traffic that follows a path (routes and buses, the police, the taxi, the fire engine) puts its front axle on the path and drags the rear
//    axle after it (Kin.track: the tractrix of a towed point), so the rear cuts a bend inwards the way a real one does; backing up, the rear
//    axle leads and the front one follows. Nothing is stored but the two axle points;
//  - whatever moves a vehicle, its front wheels show where its front axle really goes (Kin.wheels, from Town.place): lane cars, the cars of
//    the townsfolk, the works truck and the cars of other players turn their wheels with no rules of their own.
// The ways along the roads get their corners rounded to a radius a car can drive (Kin.round, Navi.carWay).
// API for the drivers of the game (the taxi, the police…): Kin.follow(c, line, s, dt) puts the car with its middle at s along a Navi line;
// Kin.rmin(c) is the smallest radius it can turn; Kin.round(points, R) rounds the corners of a way, Kin.ease takes the last tight bends out; Kin.drive(c, st, dt) is one step of the
// steering of a driven car (st: -1 … 1, the joystick) and gives the yaw rate.
const KIN_R = 26, KIN_JOG = 3.5, KIN_TURN = 21, KIN_STEP = 2, KIN_EASE = 400, KIN_WIDE = 16, KIN_FOLD = .1, KIN_CLIP = 2, KIN_BOW = 9, KIN_LAG = .15, KIN_SWING = 8;   // KIN_TURN: no bend of a way tighter than this (a car turns in 18.6)
const KIN_G = 49;   // gravity, cells/s² (9.8 m/s², 5 cells to the metre)   // the corners of a way along the roads: a fire engine (the widest turn of the services) still makes them
const Kin = {
  // the axles of a model, in cells from its middle (+ ahead): wb — the wheelbase, af / ar — the front and the rear axle (rs: the other way
  // round, see below), st — the front wheels steer
  geo(u) {
    const m = u.it.model; if (m.kin) return m.kin;
    let zf = -1e9, zr = 1e9, zs = -1e9;
    for (const p of m.parts) { const a = p.a; if (!a || !a.walk || !a.p) continue; if (a.t === 'wheel') zs = Math.max(zs, a.p[2]); else if (a.t === 'spin' && a.axis === 'x') { zf = Math.max(zf, a.p[2]); zr = Math.min(zr, a.p[2]); } }
    const D = m.size[2], h = D / 2, st = zs > -1e9;
    if (st) zf = zs;
    if (zr > 1e8 || zf - zr < 4) { zf = D * .75; zr = D * .25; }   // no wheels of its own (a horse): as if it had them under the legs
    // the rear wheels steer (veh.rs: a combine harvester, a forklift): the body turns about its front axle. The bicycle is the same with
    // the two axles named by what they do: af — the axle that steers (here behind), ar — the one that only rolls, the pivot (here ahead).
    // So the smallest circle (rmin) is that of the front axle, and the tail swings out in a turn while the nose stays on its line
    if (u.veh && u.veh.rs) return (m.kin = { wb: (zf - zr) / 4, af: (zr - h) / 4, ar: (zf - h) / 4, st, rs: 1 });
    return (m.kin = { wb: (zf - zr) / 4, af: (zf - h) / 4, ar: (zr - h) / 4, st });
  },
  rmin(c) { const g = this.geo(c); return g.wb / Math.tan(Vcls.get(c).sa); },
  // ---- how hard a turn tips a vehicle over ----
  // In a turn the weight pushes outwards at the height of its centre (h) and the wheels hold it at the line through the outer contact
  // points: the vehicle stays on its wheels while a·h < g·d, d — how far inside that line the weight is. With four wheels the line is the
  // outer side (d ≈ half the track, about 1.6 × h: a car slides long before it tips). With one wheel in front (a tuk-tuk, a three-wheel
  // saloon, a cargo trike) the line runs from that wheel to the outer rear one, and at the weight it is much nearer the middle: they tip at
  // about half a g, as they do in life. Two wheels in front and one behind (the roadster) keep the wide side under the weight: steady.
  // Everything follows from the model: the tracks of the two axles and where the weight is (veh.tk, veh.cg from CAR.make; a box of the
  // model if not given). Returns { d, h, w, k2, A }: cells; w — where the line is beside the middle at the weight (the pivot of the roll);
  // k2 — the radius of gyration² about the weight; A — the sideways acceleration (cells/s²) that lifts the inner wheels. null: it does not tip
  // this way (two wheels lean, a horse or a camel is no box on wheels).
  tip(u) {
    const m = u.it.model; if (m.tip !== undefined) return m.tip;
    const v = u.veh || {}; if (!v.wr || v.lean || v.sway || v.off) return (m.tip = null);
    const g = this.geo(u), s = m.size, tk = v.tk || [s[0] - 8, s[0] - 8], cg = v.cg || [s[1] * .36, s[2] / 2];
    const zc = (cg[1] - s[2] / 2) / 4, t = g.af > g.ar ? clamp((zc - g.ar) / (g.af - g.ar), 0, 1) : .5, tf = tk[0] / 8, tr = tk[1] / 8;   // half tracks, cells
    const w = tr + (tf - tr) * t, d = w * Math.cos(Math.atan2(Math.abs(tr - tf), g.wb || 1)), h = cg[0] / 4;
    return (m.tip = { d, h, w, k2: (s[0] * s[0] + s[1] * s[1]) / 192, A: KIN_G * d / h });
  },
  // one step of the steering of a driven vehicle: the wheels follow the hands (all the way at a crawl, less and less above 12 cells/s, as a
  // driver turns the wheel less at speed); returns the yaw rate, c.kb — how far the middle moves off the heading (β)
  drive(c, st, dt) {
    const g = this.geo(c), sa = Vcls.get(c).sa, v = Math.abs(c.v), t = -clamp(st, -1, 1) * sa / (1 + Math.max(0, v - 12) / 22);
    if (st || v > .5) c.wa = (c.wa || 0) + (t - (c.wa || 0)) * Math.min(1, dt * 8);   // standing with the hands off: the wheels stay where they were
    c.wk = 1;
    const tn = Math.tan(c.wa || 0), b = Math.atan(-g.ar * tn / g.wb); c.kb = b;
    return c.v * Math.cos(b) * tn / g.wb;
  },
  // the front wheels of a vehicle moved by anything else: the way its front axle went since the last look (every .15 cells at least,
  // so the noise of a frame does not shake them); standing, they stay as they were. Drive.drive set them itself this frame: c.wk
  wheels(c, dt) {
    if (c.wk) { c.wk = 0; c.kp = null; return true; }
    const g = this.geo(c); if (!g.st) return false;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), x = c.x + fx * g.af, z = c.z + fz * g.af, q = c.kp;
    if (!q || !dt) { c.kp = [x, z]; return false; }
    const mx = x - q[0], mz = z - q[1], d = mx * mx + mz * mz; if (d < .0225) return false;
    q[0] = x; q[1] = z; if (d > 64) return false;   // a jump (a car put somewhere else)
    let a = _wrap(Math.atan2(mx, mz) - c.yaw); if (Math.abs(a) > Math.PI / 2) a = _wrap(a + Math.PI);   // backing up
    const sa = Vcls.get(c).sa * 1.1; c.wa = (c.wa || 0) + (clamp(a, -sa, sa) - (c.wa || 0)) * Math.min(1, dt * 10);
    return false;
  },
  // the steering wheel of a car whose driver is not the player: as far as the front wheels are turned
  hands(c) { return -(c.wa || 0) / Vcls.get(c).sa; },
  // a driver holds the middle of the car in the lane, not its front wheels: in a bend it steers wide by as much as the rear axle cuts in, and
  // each end is off the line by half of what the rear would be alone (wb² / 2R). (gx, gz) — where the way has the front axle, (px, pz) — where
  // it has the rear one, (rx, rz) — where the rear one is, s and k — the heading: the way moved sideways for the front axle
  wide(gx, gz, px, pz, rx, rz, s, k) { const e = Math.max(-3, Math.min(3, (px - rx) * k - (pz - rz) * s)); return [gx + k * e, gz - s * e]; },
  // a vehicle led by one of its axles: (gx, gz) is where the front axle should be (rev: the rear one, backing up), gyaw — the heading of the
  // vehicle there. The other axle trails at the wheelbase. When the leading axle changes (the turn of a car backing out of a parking place)
  // the car stays where it is and closes the gap to the path within a moment. c.kt keeps the two axles.
  track(c, gx, gz, gyaw, rev, dt) {
    const g = this.geo(c), wb = g.wb; let k = c.kt;
    const gap = k ? Math.hypot((rev ? k.rx : k.fx) - k.ox - gx, (rev ? k.rz : k.fz) - k.oz - gz) : 0, mv = Math.abs(c.v || 0) * (dt || 0) + 1;
    if (!k || !dt || gap > 3 * wb + mv + 6) {   // first placed, or put somewhere else
      const sx = Math.sin(gyaw) * wb * (g.rs ? -1 : 1), sz = Math.cos(gyaw) * wb * (g.rs ? -1 : 1);   // (rear-wheel steering: the steering axle is behind the pivot)
      k = c.kt = rev ? { rx: gx, rz: gz, fx: gx + sx, fz: gz + sz, ox: 0, oz: 0, rev } : { fx: gx, fz: gz, rx: gx - sx, rz: gz - sz, ox: 0, oz: 0, rev };
    }
    // the other axle leads now (backing out of a parking place), or the way itself jumped (a new way from where the car stands): the car stays
    // where it is and closes the gap within a moment
    if (k.rev !== rev || gap > mv) { k.rev = rev; k.ox = (rev ? k.rx : k.fx) - gx; k.oz = (rev ? k.rz : k.fz) - gz; }
    const e = Math.exp(-dt * 1.6), px = gx + (k.ox *= e), pz = gz + (k.oz *= e);
    if (rev) { const dx = k.fx - px, dz = k.fz - pz, l = Math.hypot(dx, dz) || 1; k.rx = px; k.rz = pz; k.fx = px + dx / l * wb; k.fz = pz + dz / l * wb; }
    else { const dx = px - k.rx, dz = pz - k.rz, l = Math.hypot(dx, dz) || 1; k.fx = px; k.fz = pz; k.rx = px - dx / l * wb; k.rz = pz - dz / l * wb; }
    c.yaw = g.rs ? Math.atan2(k.rx - k.fx, k.rz - k.fz) : Math.atan2(k.fx - k.rx, k.fz - k.rz);   // (the steering axle behind: it points back)
    c.x = k.rx - Math.sin(c.yaw) * g.ar; c.z = k.rz - Math.cos(c.yaw) * g.ar;
  },
  // the two axles where the car stands now: a car the physics drove (Pilot, 73_pilot.js) goes on along its way from here without a jump
  sync(c, rev) { const g = this.geo(c), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); c.kt = { fx: c.x + fx * g.af, fz: c.z + fz * g.af, rx: c.x + fx * g.ar, rz: c.z + fz * g.ar, ox: 0, oz: 0, rev: !!rev }; },
  // a car with its middle at s along a Navi line (73_navi.js), heading along it: its front axle on the line, the rear one trailing
  follow(c, l, s, dt) {
    const g = this.geo(c), f = s + g.af;
    if (f <= l.L) { const a = Navi.at(l, f); this.track(c, a.x, a.z, a.yaw, false, dt); return; }
    const a = Navi.at(l, l.L), o = f - l.L; this.track(c, a.x + Math.sin(a.yaw) * o, a.z + Math.cos(a.yaw) * o, a.yaw, false, dt);   // past the end: straight on
  },
  // what a vehicle tows (units behind it, u.off < 0: a horse box, a hay cart, a car on the hitch of 78_hitch.js) hangs on the hitch at its
  // rear and turns about it: the pivot (the tip of the drawbar; the lifted axle of a car on a wheel-lift) stays on the hitch, the trailing
  // axle follows it (the same tractrix), so in a bend it swings inwards and straightens out behind on its own. u.ka keeps the axle; nothing
  // else is stored. A unit on the hitch of 78_hitch.js (u.hk) also stands on the ground under its trailing axle and tilts up to the hitch,
  // and one pulled backwards (hk.rv) faces the other way.
  tow(c, dt) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    for (const u of c.units) {
      if (u === c || u.off >= 0) continue;
      const hk = u.hk, ho = hk ? hk.ho : u.off + u.len / 2, hx = c.x + fx * ho, hz = c.z + fz * ho;   // the hitch: where the pivot was hooked on (Town.build, Hitch.join)
      const g = this.geo(u), am = hk ? hk.ta : (g.af + g.ar) / 2, dl = hk ? hk.hb - hk.ta : u.len / 2 - am; let k = u.ka;
      if (!k || !dt || Math.abs(Math.hypot(hx - k[0], hz - k[1]) - dl) > 3) k = u.ka = [hx - fx * dl, hz - fz * dl];
      const dx = hx - k[0], dz = hz - k[1], l = Math.hypot(dx, dz) || 1; k[0] = hx - dx / l * dl; k[1] = hz - dz / l * dl;
      let ax = Math.atan2(dx, dz);
      // pushed back it would jackknife: a driver backing up keeps it straight
      if (c.v < 0 || c.kt && c.kt.rev) { ax = _turn(ax, c.yaw, dt * 1.5); k[0] = hx - Math.sin(ax) * dl; k[1] = hz - Math.cos(ax) * dl; }
      u.x = k[0] - Math.sin(ax) * am; u.z = k[1] - Math.cos(ax) * am; u.yaw = hk && hk.rv ? ax + Math.PI : ax; u.dir = Math.sin(u.yaw) < 0 ? -1 : 1;
      if (hk) {
        // on the ground under the trailing axle, the pivot up at the hitch (dy above the ground under the vehicle in front: the wheel-lift)
        if (hk.dy !== hk.dyT) hk.dy = hk.dyT > hk.dy ? Math.min(hk.dyT, hk.dy + dt * 1.2) : Math.max(hk.dyT, hk.dy - dt * 1.2);
        const gy = Ground.at(k[0], k[1], c.y + 2), y0 = gy == null ? c.y : gy, th = Math.atan2(c.y + hk.dy - y0, dl), tl = hk.rv ? th : -th, zt = hk.rv ? -am : am;
        const y = y0 + Math.sin(tl) * zt; hk.y = !dt || hk.y == null ? y : hk.y + (y - hk.y) * Math.min(1, dt * 10); u.y = hk.y; u.tilt = tl;
      }
    }
  },
  // A way laid from pieces (a road, the street it runs into, a guess through a village) has jogs of a few cells where two pieces meet: a step
  // aside, a corner in three short pieces, a hook past the corner and back. The arc round() can put between two short pieces is as small as
  // they are, so bends stayed there that no vehicle takes: a driver stopped and turned round in three moves on an open street. So around every
  // corner that gets an arc of less than half of R, the way is drawn again through the points it has that make it smoothest: the polyline
  // simplified within a tolerance (Imai and Iri 1988: a shortest path over the chords that stay near the way, KIN_JOG), its cost
  // the turns, each the dearer the smaller the arc that fits it. A way without a jog stays point for point as it is.
  unjog(P, R) {
    const n = P.length; if (n < 4) return P; const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), dir = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
    const turn = (a, b, c) => { const l = Math.min(len(a, b), len(b, c)); if (l < 1e-3) return 40; const t = Math.abs(_wrap(dir(b, c) - dir(a, b))); return t < .02 ? 0 : t * t * Math.max(1, R * Math.tan(Math.min(t, 3) / 2) / (l / 2)); };
    const cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + len(P[i - 1], P[i]));
    const W = []; for (let i = 1; i < n - 1; i++) {   // where the arc is too small: the stretches to draw again
      const l = Math.min(len(P[i - 1], P[i]), len(P[i], P[i + 1])), t = Math.abs(_wrap(dir(P[i], P[i + 1]) - dir(P[i - 1], P[i]))); if (t < .5 || l / 2 / Math.tan(Math.min(t, 3) / 2) > R / 2) continue;
      const a = Math.max(0, cum[i] - R * 1.4), b = Math.min(cum[n - 1], cum[i] + R * 1.4), w = W[W.length - 1]; if (w && a < w[1] && b - w[0] < R * 5) w[1] = b; else W.push([w ? Math.max(a, w[1]) : a, b]);
    }
    if (!W.length) return P; const out = []; let at = 0;
    for (const [a, b] of W) {
      while (at < n && cum[at] <= a) out.push(P[at++]);
      const Q = [out[out.length - 1]], step = R * .35; let i = at, s = cum[at - 1];   // the points of the stretch, a long piece cut into steps
      for (; i < n && (s < b || i < 2); i++) { const p = P[i - 1], q = P[i], l = cum[i] - cum[i - 1], m = Math.min(6, Math.ceil(l / step)); for (let k = 1; k <= m; k++) { s = cum[i - 1] + l * k / m; if (s <= a) continue; Q.push(k === m ? q : [p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m]); if (s >= b && k < m) break; } if (s >= b) break; }
      const m = Q.length; if (m < 4 || m > 48) continue;
      const pre = out.length > 1 ? out[out.length - 2] : null, post = P[i + 1] && s >= cum[i] - 1e-6 ? P[i + 1] : P[i];
      const seg = (p, u, v) => { const x = v[0] - u[0], z = v[1] - u[1], L = x * x + z * z, f = L ? clamp(((p[0] - u[0]) * x + (p[1] - u[1]) * z) / L, 0, 1) : 0; return Math.hypot(u[0] + x * f - p[0], u[1] + z * f - p[1]); };
      // (the new way lies on the old one, not the other way round: the tip of a hook may be left out however long it is, an island may not be crossed)
      const ok = (x, y) => { if (y === x + 1) return true; for (const f of [.2, .35, .5, .65, .8]) { const p = [Q[x][0] + (Q[y][0] - Q[x][0]) * f, Q[x][1] + (Q[y][1] - Q[x][1]) * f]; let d = 1e9; for (let k = x; k < y && d > KIN_JOG; k++) d = Math.min(d, seg(p, Q[k], Q[k + 1])); if (d > KIN_JOG) return false; } return true; };
      const C = new Float64Array(m * m).fill(1e9), F = new Int16Array(m * m).fill(-1);   // C[x·m + y]: the cheapest way whose last piece goes from x to y
      for (let y = 1; y < m; y++) for (let x = 0; x < y; x++) {
        if (!ok(x, y)) continue; if (!x) { C[y] = pre ? turn(pre, Q[0], Q[y]) : 0; continue; }
        for (let v = 0; v < x; v++) { if (C[v * m + x] > 1e8) continue; const c = C[v * m + x] + turn(Q[v], Q[x], Q[y]) + .002; if (c < C[x * m + y]) { C[x * m + y] = c; F[x * m + y] = v; } }
      }
      let bx = -1, bc = 1e9; for (let x = 0; x < m - 1; x++) { const c = C[x * m + m - 1] + (post && post !== Q[m - 1] ? turn(Q[x], Q[m - 1], post) : 0); if (c < bc) { bc = c; bx = x; } }
      if (bx < 0) continue; const R1 = [Q[m - 1]]; for (let x = bx, y = m - 1; x > 0;) { R1.push(Q[x]); const v = F[x * m + y]; y = x; x = v; } out.push(...R1.reverse()); while (at < n && cum[at] <= s + 1e-6) at++;
    }
    for (; at < n; at++) out.push(P[at]); return out;
  },
  // the corners of a way (points [x, z]) rounded into arcs of radius R, or as much of it as the two pieces next to a corner leave room for
  round(P, R) {
    if (P.length < 3) return P; const out = [P[0]];
    for (let i = 1; i < P.length - 1; i++) {
      const A = P[i - 1], B = P[i], C = P[i + 1];
      let ux = B[0] - A[0], uz = B[1] - A[1], vx = C[0] - B[0], vz = C[1] - B[1]; const l1 = Math.hypot(ux, uz), l2 = Math.hypot(vx, vz);
      if (l1 < 1e-3 || l2 < 1e-3) continue;
      ux /= l1; uz /= l1; vx /= l2; vz /= l2;
      const th = Math.acos(clamp(ux * vx + uz * vz, -1, 1)); if (th < .03 || th > 3) { out.push([B[0], B[1]]); continue; }
      const t = Math.min(R * Math.tan(th / 2), l1 * .5, l2 * .5), r = t / Math.tan(th / 2);
      let wx = vx - ux, wz = vz - uz; const wl = Math.hypot(wx, wz); wx /= wl; wz /= wl;   // towards the middle of the arc
      const h = r / Math.cos(th / 2), ox = B[0] + wx * h, oz = B[1] + wz * h, sx = B[0] - ux * t - ox, sz = B[1] - uz * t - oz, ex = B[0] + vx * t - ox, ez = B[1] + vz * t - oz;
      const a0 = Math.atan2(sx, sz), da = _wrap(Math.atan2(ex, ez) - a0), n = Math.max(2, Math.ceil(Math.abs(da) / .14));
      for (let j = 0; j <= n; j++) { const a = a0 + da * j / n; out.push([ox + Math.sin(a) * r, oz + Math.cos(a) * r]); }
    }
    out.push([P[P.length - 1][0], P[P.length - 1][1]]); return out;
  },
  // The last word on a way: no bend of it is tighter than R where the road has room for that. round() gives a corner no more than half of the
  // shorter piece beside it, so where two ways are joined (a lane that steps aside, a street that meets a ring, a corner in a dozen short
  // pieces) bends of 3 to 10 cells were left, and a car turns in 18: it ran wide there into a kerb or a post. This is the elastic band
  // (Quinlan and Khatib 1993; with the least turning circle as a bound on each point: DL-IAPS, Zhou et al. 2020): the way in even steps, and every
  // point where it turns more than a step of the circle does goes towards the middle of its two neighbours, which hands the turn on to
  // them, until the turn is spread or no point may go farther, KIN_JOG from where the way was. A stretch nobody had to move stays point for point.
  // ok(x, z, dx, dz): may the way run through (x, z) in the direction (dx, dz); a point that would move to where it may not stays where it is,
  // and its neighbours take the turn on
  ease(P, R, J = KIN_JOG, ok = null) {
    const H = KIN_STEP, n0 = P.length; if (n0 < 3) return P; const X = [], Z = [], S = [], cum = [0]; let c = 0, at = 0;
    for (let i = 1; i < n0; i++) { const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); cum.push(at + l); while (c <= l) { const f = l ? c / l : 0; X.push(a[0] + (b[0] - a[0]) * f); Z.push(a[1] + (b[1] - a[1]) * f); S.push(at + c); c += H; } c -= l; at += l; }
    const n = X.length, m = Math.ceil((J * 3 + 6) / H), lim = H / R; if (n < 7) return P;
    // how far the way turns at a point, more than its share of the circle: 0, or the part of the step to the middle that takes the rest away
    const over = i => { const ax = X[i] - X[i - 1], az = Z[i] - Z[i - 1], bx = X[i + 1] - X[i], bz = Z[i + 1] - Z[i], t = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)), k = lim * (Math.hypot(ax, az) + Math.hypot(bx, bz)) / (2 * H); return t > k * 1.02 ? (1 - k / t) * .9 : 0; };
    const on = new Uint8Array(n), dir = i => Math.atan2(X[i + 1] - X[i], Z[i + 1] - Z[i]);
    let act = []; for (let i = 1; i < n - 5; i++) if (Math.abs(_wrap(dir(i + 3) - dir(i))) > lim * 3.3) for (let j = i + 1; j < i + 4; j++) if (!on[j]) { on[j] = 1; act.push(j); }   // (over three steps: an arc of round() is a chain of chords, each longer than a step)
    if (!act.length) return P;
    const X0 = X.slice(), Z0 = Z.slice(), mv = new Uint8Array(n);
    for (let k = 0; k < KIN_EASE && act.length; k++) {
      const nx = [];
      for (const i of act) {
        on[i] = 0; const w = over(i); if (!w) continue; let x = X[i] + ((X[i - 1] + X[i + 1]) / 2 - X[i]) * w, z = Z[i] + ((Z[i - 1] + Z[i + 1]) / 2 - Z[i]) * w, bd = 1e9, qx = 0, qz = 0;
        for (let j = Math.max(0, i - m), e = Math.min(n - 1, i + m); j < e; j++) { const ux = X0[j], uz = Z0[j], vx = X0[j + 1] - ux, vz = Z0[j + 1] - uz, L = vx * vx + vz * vz, f = L ? clamp(((x - ux) * vx + (z - uz) * vz) / L, 0, 1) : 0, dx = ux + vx * f - x, dz = uz + vz * f - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; qx = x + dx; qz = z + dz; } }
        if (bd > J * J) { const f = J / Math.sqrt(bd); x = qx + (x - qx) * f; z = qz + (z - qz) * f; }
        if (Math.abs(x - X[i]) + Math.abs(z - Z[i]) < 1e-3 || ok && !ok(x, z, X[i + 1] - X[i - 1], Z[i + 1] - Z[i - 1])) continue; X[i] = x; Z[i] = z; mv[i] = 1; for (let j = Math.max(2, i - 1); j <= i + 1 && j < n - 2; j++) if (!on[j]) { on[j] = 1; nx.push(j); }
      }
      act = nx;
    }
    const out = []; let p = 0;
    for (let i = 0; i < n; i++) { if (!mv[i]) continue; while (p < n0 && cum[p] < S[i - 1]) out.push(P[p++]); if (!mv[i - 1]) out.push([X[i - 1], Z[i - 1]]); out.push([X[i], Z[i]]); if (!mv[i + 1]) out.push([X[i + 1], Z[i + 1]]); while (p < n0 && cum[p] <= S[i + 1]) p++; }
    while (p < n0) out.push(P[p++]); return out;
  },
  // A bend that no room of KIN_JOG makes drivable, on a road with room to spare: round the point of a wedge between two roads the lane turns back
  // in a circle of ten cells, a car with the wheel hard over needs twice that, and it came out on the far side of the road, against its edge.
  // A driver swings out first: away from the bend at full lock, round it, and back into the lane (the swept turn of the road design guides:
  // AASHTO, design vehicle turning paths), which is an arc, an arc and an arc of the same circle, the words L R L and R L R of Dubins (1957).
  // From d cells before the bend to e cells after it, for every d and e; of those within KIN_WIDE of the way the one that goes least far from it
  // and is all on the road is taken. ok(x, z, dx, dz, off): may a car be at (x, z) on its way in the direction (dx, dz); off([x, z])
  // is how far a place is from the way as it was (where that itself hugs the point of the wedge, the swing may cover what the way covers).
  // null from ok: a thing stands there, no step may touch it (a kerb may be clipped for a step or two)
  pairs: 0,
  // memo (a Map): the swings found are kept there for the next call with the same P and R, which asks again only what came out another way
  sweep(P, R, ok, W = KIN_WIDE, bow = 0, memo = null) {
    const H = KIN_STEP, G = 3 * H, n = P.length, C = [0]; for (let i = 1; i < n; i++) C.push(C[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = C[n - 1]; if (n < 3 || L < 3 * R) return P;
    let c = 1; const at = s => { s = clamp(s, 0, L); while (c < n - 1 && C[c] < s) c++; while (c > 1 && C[c - 1] > s) c--; const a = P[c - 1], b = P[c], f = (s - C[c - 1]) / (C[c] - C[c - 1] || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
    const dir = s => { const a = at(s - H), b = at(s + H); return Math.atan2(b[0] - a[0], b[1] - a[1]); };
    // the bends a good deal tighter than the circle: more than KIN_FOLD of turning that R cannot take in the length it has
    const B = []; let sa = -1, sb = 0, th = 0, y0 = dir(H);
    for (let s = H; s < L - H; s += H) { const y1 = dir(s + H), t = _wrap(y1 - y0), more = Math.abs(t) > H / R * 1.15; y0 = y1;
      if (sa >= 0 && (s - sb > G || more && Math.sign(t) !== Math.sign(th))) { if (Math.abs(th) - (sb - sa) / R > KIN_FOLD) B.push([sa, sb, Math.sign(th)]); sa = -1; }
      if (more) { if (sa < 0) { sa = s; th = 0; } th += t; sb = s + H; } }
    if (!B.length) return P; const O = []; let a0 = 0;
    for (let i = 0, l = -1; i < B.length; i++) { const [a, b, sg] = B[i]; const key = memo && i + '|' + a0; let o = memo ? memo.get(key) : undefined; if (o === undefined) { o = this.swing(at, dir, a, b, a0, L, R, sg, ok, W); if (memo) memo.set(key, o); }
      const two = !o && i && a - B[i - 1][1] < 2 * R; if (two) this.pairs++;   // (counted: with none of them there is nothing to try again with a bow)
      if (two && bow) { const p = l === i - 1 ? O.pop() : null; o = this.bow(at, dir, B[i - 1][0], b, O.length ? O[O.length - 1].b : 0, L, R, ok, bow) || (p && O.push(p), null); }
      if (o) { O.push(o); a0 = o.b; l = i; } }
    if (!O.length) return P; const out = []; let i = 0;
    for (const o of O) { while (i < n && C[i] < o.a - .1) out.push(P[i++]); out.push(...o.P); while (i < n && C[i] <= o.b + .1) i++; }
    while (i < n) out.push(P[i++]); return out;
  },
  // how much of a path { x, z, n } a driver walks whose wheels turn in the circle R (cells): where in a bend tighter than that the heading has fallen more than
  // KIN_LAG radians behind the way, taken over three cells as he feels it (Pilot.lock)
  tight(W, R) {
    const yaw = i => Math.atan2(W.x[i + 1] - W.x[i], W.z[i + 1] - W.z[i]); let m = 0, lag = 0, sg = 0;
    for (let i = 4; i < W.n - 10; i += 3) { const t = _wrap(yaw(i + 3) - yaw(i)), g = Math.sign(t); lag = Math.max(0, (g === sg ? lag : 0) + Math.abs(t) - 3 / R); sg = g; if (lag > KIN_LAG) m += 3; } return m;
  },
  // Where no swing fits, for the next bend is too near (a street set off sideways at a crossing: to the right and at once to the left): the two are one
  // manoeuvre, the shortest way of the same circle from a place before both to a place behind both: a turn, a straight, a turn (Dubins 1957; shortcuts of
  // that kind over a way that was found: Geraerts and Overmars 2007). Of all the places it is the one that goes least far from the way and is all on
  // the road. { a, b, P } or null
  bow(at, dir, sa, sb, L0, L, R, ok, W) {
    const D = [2, 8, 14, 20, 26, 32, 38, 44, 50, 56, 62, 68], O = [], s0 = Math.max(0, sa - 77), q = []; for (let s = s0; s <= Math.min(L, sb + 77); s += 3) q.push(at(s));
    const off = (p, a, b) => { let m = 1e9; for (let i = Math.max(0, Math.floor((a - s0) / 3)), e = Math.min(q.length - 1, Math.ceil((b - s0) / 3)); i <= e; i++) { const x = q[i][0] - p[0], z = q[i][1] - p[1], d = x * x + z * z; if (d < m) m = d; } return Math.sqrt(m); };
    const pose = s => { const p = at(s); return [p[0], p[1], dir(s)]; };
    for (const d of D) if (sa - d >= L0 + 1) { const A = pose(sa - d); for (const e of D) if (sb + e <= L - 1) {
      const G = this.dubins(A, pose(sb + e), R), l = G.reduce((v, g) => v + g.L, 0), a = sa - d, b = sb + e; if (l > (b - a) * 1.15) continue;   // (a loop)
      const o = { a, b, G, l, m: Math.ceil(l), far: 0 }; for (let i = 4; i < o.m && o.far <= W; i += 8) { const s = a + (b - a) * i / o.m; o.far = Math.max(o.far, off(this.along(G, l * i / o.m), s - 20, s + 20)); } if (o.far <= W) O.push(o); } }
    O.sort((p, q) => p.far - q.far || p.a - q.a); let best = null, bc = W + .01, bad = .5;
    for (const o of O) { if (o.far >= bc) break; const m = o.m, i0 = Math.round(bad * m); let k = 0;
      for (let g = 0; g <= m * 2 && k <= KIN_CLIP; g++) { const i = i0 + (g & 1 ? -(g + 1 >> 1) : g >> 1); if (i < 0 || i > m) continue; const p = this.along(o.G, o.l * i / m), y = ok(p[0], p[1], Math.sin(p[2]), Math.cos(p[2]), q => off(q, o.a - 9, o.b + 9)); if (!y) { k += y === null ? 99 : 1; bad = i / m; } }
      if (k <= KIN_CLIP && o.far + 2 * k < bc) { best = o; bc = o.far + 2 * k; } }
    if (best) { best.P = []; for (let i = 0; i <= best.m; i++) { const p = this.along(best.G, best.l * i / best.m); best.P.push([p[0], p[1]]); } }
    return best;
  },
  // the place [x, z, yaw] s cells along the segments of dubins
  along(G, s) { let g = G[0]; for (let i = 0; i < G.length - 1 && s > g.L; ) { s -= g.L; g = G[++i]; } if (!g.k) return [g.x + Math.sin(g.y) * s, g.z + Math.cos(g.y) * s, g.y];
    const y = g.y + g.k * s / g.R, r = g.k * g.R; return [g.x + r * (Math.cos(g.y) - Math.cos(y)), g.z + r * (Math.sin(y) - Math.sin(g.y)), y]; },
  // the shortest turn – straight – turn from pose A to pose B ([x, z, yaw]) with turns of radius R: its segments { x, z, y, k, R, L }
  dubins(A, B, R) {
    const T2 = 2 * Math.PI, md = a => (a % T2 + T2) % T2; let best = null;
    for (const k1 of [1, -1]) for (const k2 of [1, -1]) {
      const c1x = A[0] + k1 * R * Math.cos(A[2]), c1z = A[1] - k1 * R * Math.sin(A[2]), c2x = B[0] + k2 * R * Math.cos(B[2]), c2z = B[1] - k2 * R * Math.sin(B[2]);
      const dx = c2x - c1x, dz = c2z - c1z, d = Math.hypot(dx, dz), ph = Math.atan2(dx, dz); let t, Ls;
      if (k1 === k2) { t = ph; Ls = d; } else { if (d < 2 * R) continue; t = ph + Math.asin(2 * k1 * R / d); Ls = Math.sqrt(d * d - 4 * R * R); }
      const a1 = R * md(k1 * (t - A[2])), a2 = R * md(k2 * (B[2] - t)), L = a1 + Ls + a2;
      if (!best || L < best.L) best = { L, k1, k2, a1, a2, Ls, t };
    }
    const b = best, g1 = { x: A[0], z: A[1], y: A[2], k: b.k1, R, L: b.a1 }, p1 = this.along([g1], b.a1), g2 = { x: p1[0], z: p1[1], y: b.t, k: 0, L: b.Ls };
    return [g1, g2, { x: p1[0] + Math.sin(b.t) * b.Ls, z: p1[1] + Math.cos(b.t) * b.Ls, y: b.t, k: b.k2, R, L: b.a2 }].filter(g => g.L > 1e-6);
  },
  // the swing for a bend from sa to sb of a way (at(s): its point, dir(s): its heading, from L0 to L) to the side sg: { a, b, P } or null
  swing(at, dir, sa, sb, L0, L, R, sg, ok, W) {
    const D = [4, 10, 16, 22, 28, 34, 40, 46, 52, 58], O = [], s0 = Math.max(0, sa - 67), Q = new Float64Array((Math.ceil((sb - sa + 134) / 3) + 1) * 2), nq = Q.length / 2;
    for (let i = 0; i < nq; i++) { const q = at(Math.min(s0 + i * 3, L)); Q[i * 2] = q[0]; Q[i * 2 + 1] = q[1]; }
    const off = (p, a, b) => { let m = 1e9; for (let i = Math.max(0, Math.floor((a - s0) / 3)), e = Math.min(nq - 1, Math.ceil((b - s0) / 3)); i <= e; i++) { const x = Q[i * 2] - p[0], z = Q[i * 2 + 1] - p[1], d = x * x + z * z; if (d < m) m = d; } return Math.sqrt(m); };
    // the ends: the place, and the middle of the circle on the outer side of the way there
    const end = s => { const p = at(s), y = dir(s); return { s, p, c: [p[0] - sg * Math.cos(y) * R, p[1] + sg * Math.sin(y) * R] }; }, E0 = [], E1 = []; for (const d of D) { if (sa - d >= L0 + 1) E0.push(end(sa - d)); if (sb + d <= L - 1) E1.push(end(sb + d)); }
    const arc = (c, u, v, s) => { let t = (Math.atan2(v[0] - c[0], v[1] - c[1]) - Math.atan2(u[0] - c[0], u[1] - c[1])) * s % TAU; if (t < 0) t += TAU; return t; };
    for (const { s: a, p: A, c: c1 } of E0) for (const { s: b, p: B, c: c3 } of E1) {
      // the circle that touches both of them from between (two of them: the two sides)
      const dx = c3[0] - c1[0], dz = c3[1] - c1[1], q = Math.hypot(dx, dz); if (q >= 4 * R || q < 1e-3) continue;
      for (const f of [1, -1]) {
        const h = Math.sqrt(4 * R * R - q * q / 4) * f, m = [(c1[0] + c3[0]) / 2 - dz / q * h, (c1[1] + c3[1]) / 2 + dx / q * h], u = [(c1[0] + m[0]) / 2, (c1[1] + m[1]) / 2], v = [(c3[0] + m[0]) / 2, (c3[1] + m[1]) / 2];
        const t1 = arc(c1, A, u, -sg); if (t1 > 1.4) continue; const t3 = arc(c3, v, B, -sg); if (t3 > 1.4) continue; const t2 = arc(m, u, v, sg); if (t2 > 5) continue;
        // (the middle of the bend is a point of it, so the whole is no nearer to the way than that: what is laid is the few that may be the best)
        const y = Math.atan2(u[0] - m[0], u[1] - m[1]) + sg * t2 / 2, far = off([m[0] + Math.sin(y) * R, m[1] + Math.cos(y) * R], a, b); if (far <= W) O.push({ a, b, far, c: [[c1, A, t1, -sg], [m, u, t2, sg], [c3, v, t3, -sg]] });
      }
    }
    // how far each goes from the way in all (a point a cell: over chords of two the driver, who feels for a bend three cells at a time
    // (Pilot.lock), found every other piece of a circle he can turn too tight for him, and walked round it)
    const put = (o, i) => { const [c, y0, dy, i0] = o.V[i <= o.V[0][4] ? 0 : i <= o.V[1][4] ? 1 : 2], y = y0 + dy * (i - i0), x = Math.sin(y), z = Math.cos(y); return [c[0] + x * R, c[1] + z * R, dy > 0 ? z : -z, dy > 0 ? -x : x]; };
    for (const o of O) { let m = 0; o.V = o.c.map(([c, p, t, s]) => { const n = Math.max(1, Math.ceil(t * R)), i0 = m; m += n; return [c, Math.atan2(p[0] - c[0], p[1] - c[1]), s * t / n, i0, m]; }); o.m = m; for (let i = 0; i <= m && o.far <= W; i += 8) { const s = o.a + (o.b - o.a) * i / m; o.far = Math.max(o.far, off(put(o, i), s - 15, s + 15)); } }   // (from the part of the way beside it)
    // the least far of those on the road; a corner over the edge for a step or two counts as so many cells farther. Each is asked from the
    // place where the last one went off the road, to both sides of it: the next one mostly goes off there too
    O.sort((p, q) => p.far - q.far || p.a - q.a); let best = null, bc = W + .01, bad = .5;
    for (const o of O) { if (o.far >= bc) break; const m = o.m, i0 = Math.round(bad * m); let k = 0;
      for (let g = 0; g <= m + 1 && k <= KIN_CLIP; g++) { const i = i0 + (g & 1 ? -(g + 1) : g); if (i < 0 || i > m) continue; const p = put(o, i), y = ok(p[0], p[1], p[2], p[3], q => off(q, o.a - 9, o.b + 9)); if (!y) { k += y === null ? 99 : 1; bad = i / m; } }
      if (k <= KIN_CLIP && o.far + 2 * k < bc) { best = o; bc = o.far + 2 * k; } }
    if (best) { best.P = []; for (let i = 0; i <= best.m; i++) { const p = put(best, i); best.P.push([p[0], p[1]]); } }
    return best;
  },
};

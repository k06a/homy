// ---------- the camera of a ride: it follows the vehicle the player sits in and looks for a view ----------
// Contract. While Cine.on the camera of the walk is Cine's (Walk.draw asks Cine.frame after its own third person one). It never touches the
// world: it only looks. Two kinds of shots:
//   following: the camera flies round the vehicle. Its place is five numbers against the vehicle: az (0 behind, + to the right, π in front),
//     r, h, lead (how far ahead of the vehicle it looks), up, and fov. Each goes to what the shot asks for by a critically damped spring (the
//     closed form, Lowe, "Critically Damped Ease-In/Ease-Out Smoothing", Game Programming Gems 4), so one shot flies over into the next;
//   standing: the camera waits by the road ahead (in the grass, at a puddle, on a rise) and turns after the vehicle that goes past. It comes and goes by a cut.
// Which shot: a director, as in Christianson et al., "Declarative Camera Control for Automatic Cinematography" (AAAI 1996), and He, Cohen, Salesin,
// "The Virtual Cinematographer" (SIGGRAPH 1996): a table of idioms with a time each may last, and of the candidates the best is taken by what
// it would show. The way of the car is known (Taxi's line), so a candidate is tried before it is shown: at moments of the shot to come, is the camera in the
// open and is the vehicle seen from it (Haigh-Hutchinson, "Real-Time Cameras", 2009: rays from the subject to the camera), what is behind it (water, relief, the low sun,
// lamps of a town), has this idiom been shown lately. Calm ones are common, striking ones rare (`gap` of CINE_SHOTS).
// Other vehicles: the camera flies in the lanes beside the vehicle, where others drive. It rises over them in time, like a crane (Cine.over: how
// high the eye must be for the line to the roof to pass over every body on it, now and in the next second), and sinks again behind them. In dense
// traffic the shots close to the road are liked less (`busy`), and one that stays hidden is given up like any that lost sight.
// In the viewer's hands: a drag or a pinch takes the camera from where it is (Cine.turn, Cine.zoom) round the vehicle, and CINE.back seconds after
// the last touch the director has it again. On the head (VR.mode: a headset, a viewer for a phone, the gyroscope): no shots and no cuts. The eye goes with
// the vehicle a little over its roof, where nothing stands in its way, at an even height, and only the head turns it: a camera that turns by itself or
// jolts makes people sick, and a vehicle seen under one tells the turns ahead (Meta, "Locomotion comfort and usability").
// When: a shot ends on the beat, where a phrase of the music starts (Music.at), once its least time is over; at once when it lost sight of the vehicle.
// body: cells kept free between the eye and another vehicle; lift: the most the eye rises over one; soon: the moments looked at (s); back: seconds the viewer keeps the camera; zoom: how near and how far they may put it
const CINE = { w: 1.1, wq: 7, wide: 1.2, lost: .8, near: 5, probe: 7, vis: .78, plan: 2.5, clear: 1.1, phrase: 7, body: 5, lift: 24, soon: [0, .35, .8], back: 20, zoom: [15, 110] };
// T: the least and the most seconds; gap: seconds before the idiom may come again; w: how much it is liked as such; rain, night, town, bend, open: what
// raises it, busy: what traffic takes off. rig(o, k, a): the numbers of a following shot k of the way through (a: chances of this take, 0..1); at: a standing one
const CINE_SHOTS = {
  chase: { w: 1, T: [22, 48], gap: 0, rig: (o, k, a) => { o.az = (a[0] - .5) * .9 + Math.sin(k * 3 + a[1] * 6) * .16; o.r = 27 + a[2] * 10; o.h = 9 + a[1] * 6; o.lead = 12; o.up = 5; o.fov = 58; } },
  drift: { w: .9, T: [24, 50], gap: 40, rig: (o, k, a) => { const s = a[0] < .5 ? -1 : 1; o.az = s * (.35 + 1.5 * k); o.r = 30 + 6 * a[2]; o.h = 7 + 4 * a[1]; o.lead = 5; o.up = 4; o.fov = 54; } },
  side: { w: .7, open: .7, busy: .4, T: [18, 34], gap: 60, rig: (o, k, a) => { const s = a[0] < .5 ? -1 : 1; o.az = s * (Math.PI / 2 + .25 - .4 * k); o.r = 26 + 12 * a[1]; o.h = 4 + 3 * a[2]; o.lead = 5; o.up = 4; o.fov = 46; } },
  low: { w: .5, rain: .4, busy: .7, T: [10, 18], gap: 100, rig: (o, k, a) => { const s = a[0] < .5 ? -1 : 1; o.az = s * (.5 + .3 * k); o.r = 17; o.h = 1.7; o.lead = 9; o.up = 4.5; o.fov = 66; } },
  front: { w: .5, night: .3, busy: .3, T: [14, 26], gap: 90, rig: (o, k, a) => { const s = a[0] < .5 ? -1 : 1; o.az = Math.PI - s * (.25 + .5 * k); o.r = 25 + 7 * a[1]; o.h = 4.5 + 3 * a[2]; o.lead = 1; o.up = 4.5; o.fov = 50; } },
  high: { w: .4, bend: 1, T: [16, 30], gap: 110, rig: (o, k, a) => { o.az = (a[0] - .5) * 1.4 + .5 * k; o.r = 48 + 20 * a[1]; o.h = 46 + 26 * a[2] - 10 * k; o.lead = 26; o.up = 0; o.fov = 52; } },
  grass: { w: .45, T: [7, 14], gap: 80, at: 1, y: [1.2, 2.6], d: [13, 22], fov: [50, 38] },
  puddle: { w: 0, wet: 1.6, T: [7, 14], gap: 45, at: 1, y: [.9, 1.3], d: [8, 15], fov: [56, 46] },
  rise: { w: .35, bend: .6, open: .4, T: [9, 18], gap: 120, at: 1, y: [16, 30], d: [24, 44], fov: [44, 34] },
};
// the views that are no shots: the camera held by the viewer and the one on the head. k: the rate of the springs
const CINE_HELD = {
  own: { k: 7, rig: o => { const h = Cine.hold; o.az = h.az; o.r = h.r * Math.cos(h.el); o.h = 3 + h.r * Math.sin(h.el); o.lead = 0; o.up = 4; o.fov = 56; } },
  head: { k: 1.1, rig: o => { o.az = 0; o.r = 8; o.h = 13; o.lead = 30; o.up = 6; o.fov = 70; } },
};
const Cine = {
  hold: { az: 0, el: .3, r: 34 },
  up: 0, uv: [0], on: 0, shot: null, next: null, seen: {}, t: 0, st: null, sp: null, q: null, n: 0, lost: 0, vt: 0, log: [], pull: 1,
  // one step of a critically damped spring: x to `to`, V[i] its speed, w its rate
  spring(x, to, V, i, w, dt) { const d = x - to, e = Math.exp(-w * dt), j = (V[i] + w * d) * dt; V[i] = (V[i] - w * j) * e; return to + (d + j) * e; },
  start() { this.on = 1; this.shot = this.next = this.st = this.job = null; this.seen = {}; this.t = 0; this.n = 0; this.log.length = 0; this.pull = 1; },
  stop() { this.on = 0; },
  // ---- the beat ----
  // has a phrase of the music begun since the last frame? With no sound running, a phrase of CINE.phrase seconds is counted
  beat(dt) {
    const c = typeof Sfx !== 'undefined' && Sfx.ctx, live = c && c.state === 'running' && Music.at, t = live ? c.currentTime : (this.vt += dt), at = live ? Music.at.filter(x => x <= t).pop() || 0 : Math.floor(t / CINE.phrase);
    const b = this.bt != null && at !== this.bt; this.bt = at; return b;
  },
  // ---- where the vehicle is, and where it will be ----
  pose(c, o = {}) { o.x = c.x; o.y = c.y; o.z = c.z; o.yaw = c.yaw; o.v = Math.max(0, c.v || 0); return o; },
  // where the vehicle is in t seconds, along the way it follows (its driver's line), else straight on
  ahead(c, t, o = {}) {
    const L = c.lg && c.lg.l, v = Math.max(18, c.v || 0), d = v * t;
    if (L) { const a = Navi.at(L, Math.min(L.L, c.lg.s + d)); o.x = a.x; o.z = a.z; o.yaw = a.yaw; } else { o.x = c.x + Math.sin(c.yaw) * d; o.z = c.z + Math.cos(c.yaw) * d; o.yaw = c.yaw; }
    o.y = d < 1 ? c.y : Ground.road(o.x, o.z, o.y != null ? o.y : c.y, 1); o.v = v; return o;
  },
  // the eye and the point looked at of the numbers o round pose q: E, F
  place(o, q, E, F) {
    const s = Math.sin(q.yaw), c = Math.cos(q.yaw), a = -Math.cos(o.az) * o.r, b = Math.sin(o.az) * o.r;
    E[0] = q.x + s * a - c * b; E[1] = q.y + o.h; E[2] = q.z + c * a + s * b;
    F[0] = q.x + s * o.lead; F[1] = q.y + o.up; F[2] = q.z + c * o.lead;
  },
  // how much of the way from the vehicle at q to the eye E is free (0..1); the ray starts over the roof
  free(q, E, ht) {
    const y = q.y + (ht || 8) * .8 + 1, dx = E[0] - q.x, dy = E[1] - y, dz = E[2] - q.z, l = Math.hypot(dx, dy, dz) || 1, h = Walk.w.raycast(q.x, y, q.z, dx / l, dy / l, dz / l, l + CINE.clear, 0);
    return h ? clamp((h.t - CINE.clear) / l, 0, 1) : 1;
  },
  // the height the eye must have, from E, so that the line from the roof S to it passes over the bodies B ([x, z, sin yaw, cos yaw, half length, half
  // width, top]) and the eye itself is not in one: a slab test of the line against each box from above (pure)
  over(S, E, B) {
    let y = E[1]; const m = CINE.body;
    for (const b of B) {
      const ax = S[0] - b[0], az = S[2] - b[1], dx = E[0] - S[0], dz = E[2] - S[2], a0 = ax * b[2] + az * b[3], c0 = ax * b[3] - az * b[2], a1 = dx * b[2] + dz * b[3], c1 = dx * b[3] - dz * b[2], hl = b[4] + 1, hw = b[5] + 1;
      if (Math.abs(a0 + a1) < b[4] + m && Math.abs(c0 + c1) < b[5] + m) y = Math.max(y, b[6] + m);
      let t0 = 0, t1 = 1; for (const [o, d, h] of [[a0, a1, hl], [c0, c1, hw]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h) t1 = -1; continue; } const p = (-h - o) / d, q = (h - o) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
      if (t1 <= t0) continue; const top = b[6] + .5, t = Math.max(top > S[1] ? t0 : t1, .02); y = Math.max(y, S[1] + (top - S[1]) / t);   // (a body higher than the roof is met where the line comes to it, a lower one where it leaves it)
    }
    return y;
  },
  // the bodies of the others near vehicle c, dt seconds from now as seen from it (it drives too)
  others(c, dt) {
    const B = [], vx = Math.sin(c.yaw) * (c.v || 0), vz = Math.cos(c.yaw) * (c.v || 0);
    for (const k of Town.cars) if (k !== c && !k.hid && Math.abs(k.x - c.x) < 140 && Math.abs(k.z - c.z) < 140) for (const u of k.units) {
      const s = Math.sin(u.yaw), e = Math.cos(u.yaw), v = k.v || 0; B.push([u.x + (s * v - vx) * dt, u.z + (e * v - vz) * dt, s, e, u.len / 2, u.wid / 2, (u.y != null ? u.y : k.y) + (u.ht || k.ht || 8)]);
    }
    return B;
  },
  // ---- the director ----
  // the score of a candidate from what was found out about it (pure): m { vis, water, relief, sun, town, wet, rain, night, bend }, D its idiom, since: seconds since it was last shown
  score(D, m, since) {
    if (m.vis < CINE.vis || since < D.gap) return -1;
    const open = clamp(m.water + m.relief * .6, 0, 1);
    return D.w * (.6 + .4 * m.vis) + open * (.35 + (D.open || 0)) + m.sun * .5 + m.town * (.2 + (D.night || 0)) * (.4 + .6 * m.night) + m.rain * (D.rain || 0) + m.wet * (D.wet || 0) + m.bend * (D.bend || 0) - (m.busy || 0) * (D.busy || 0) + .35 * Math.min(1, since / 240);
  },
  // the candidates of the next shot, tried one by one over the frames (a generator: Cine.frame runs it a slice at a time)
  *seek(c, t0) {
    const best = { v: -1 }, R = RNG((hash2(this.n, Cruise.sd | 0, 91) * 4294967296) >>> 0), q = {}, E = [0, 0, 0], F = [0, 0, 0], O = {}, ht = c.ht;
    const env = this.env(c); yield;
    for (const id in CINE_SHOTS) {
      const D = CINE_SHOTS[id], since = this.t - (this.seen[id] != null ? this.seen[id] : -999); if (since < D.gap || id === 'puddle' && env.rain < .1 && env.wet < .1) continue;
      for (let k = 0; k < (id === 'puddle' ? 1 : D.at ? 4 : 2); k++) {
        const a = [R(), R(), R(), R()], T = D.T[0] + (D.T[1] - D.T[0]) * a[3]; let S = { id, D, a, T }, vis = 0, n = 0;
        if (D.at) { S = this.stand(c, S, t0, env); if (!S) { yield; continue; } }
        q.y = null;
        for (let i = 0; i < CINE.probe; i++) {
          const f = (i + .5) / CINE.probe;
          if (D.at) { this.ahead(c, t0 + S.lead + (f - .55) * 5, q); vis += this.free(q, S.E, ht) >= 1 ? 1 : 0; }
          else { this.ahead(c, t0 + Math.min(T, 16) * f, q); D.rig(O, f, a); this.place(O, q, E, F); vis += this.free(q, E, ht) > .75 ? 1 : 0; }
          n++; if (i & 1) yield;
        }
        if (D.at) { E[0] = S.E[0]; E[1] = S.E[1]; E[2] = S.E[2]; this.ahead(c, t0 + S.lead, q); } else { this.ahead(c, t0 + 6, q); D.rig(O, .4, a); this.place(O, q, E, F); }
        const m = { ...env, ...this.view(E, q), vis: vis / n, wet: S.wet || 0 }; const v = this.score(D, m, since) + a[3] * .12;
        if (v > best.v) { best.v = v; best.S = S; best.m = m; } yield;
      }
    }
    return best.S || null;
  },
  // the weather, the light and the road ahead, the same for every candidate
  env(c) {
    const h = Life.hourOf(Walk.dayT || 0), a = this.ahead(c, 1), b = this.ahead(c, 5), d = this.ahead(c, 9);
    return { busy: clamp(this.others(c, 0).length / 6, 0, 1), rain: Wx.on ? Wx.r : 0, wet: 0, night: Math.max(1 - Render.day, 0), hour: h, bend: clamp((Math.abs(_wrap(b.yaw - a.yaw)) + Math.abs(_wrap(d.yaw - b.yaw))) / 1.2, 0, 1) };
  },
  // what stands behind the vehicle as seen from E: water, relief, the low sun, a settlement (0..1 each)
  view(E, q) {
    const T = Walk.w.T, dx = q.x - E[0], dz = q.z - E[2], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l; let wa = 0, hi = 0, tw = 0; const q0 = T.q, w0 = WL; T.q = 2;
    for (const d of [60, 140, 300, 600, 1000]) for (const s of [-.35, .35]) { const x = q.x + (ux + uz * s) * d, z = q.z + (uz - ux * s) * d, h = T.at(x, z); if (h < Math.max(WL, T.pool || 0)) wa++; hi = Math.max(hi, (h - E[1]) / (d + 60)); const S = Settle.at(T, x, z); if (S && Math.hypot(S.x - x, S.z - z) < S.R) tw++; }
    T.q = q0; WL = w0; const s = Sky.sun;
    return { water: wa / 10, relief: clamp(hi * 1.6, 0, 1), town: tw / 10, sun: s[1] > -.05 && s[1] < .35 ? clamp((s[0] * ux + s[2] * uz) / Math.hypot(s[0], s[2]) - .6, 0, .4) * 2.5 : 0 };
  },
  // a place by the road ahead for a camera that waits there: { E, lead: in how many seconds the vehicle is level with it }, or null
  stand(c, S, t0, env) {
    const D = S.D, a = S.a, P = S.id === 'puddle' ? this.puddle(c, t0, env.rain) : null; if (S.id === 'puddle' && !P) return null;
    const lead = P ? P[3] : 2.6 + 1.6 * a[1], q = this.ahead(c, t0 + lead), sd = a[0] < .5 ? -1 : 1, rx = -Math.cos(q.yaw), rz = Math.sin(q.yaw); let d = D.d[0] + (D.d[1] - D.d[0]) * a[2], x = q.x + rx * d * sd, z = q.z + rz * d * sd, wet = 0;
    if (P) { x = P[0]; z = P[1]; wet = P[2]; }
    if (!Town.loaded(x, z) || Ground.drive(x, z)) return null;   // (never on the carriageway: somebody else drives there)
    const g = Ground.road(x, z, q.y + 4, 1); if (g < q.y - 12 || g > q.y + 26) return null;
    const y = Math.max(g, D.y[0] > 10 ? q.y : g) + D.y[0] + (D.y[1] - D.y[0]) * a[1]; if (Ground.hit(Walk.w, Math.floor(x), Math.floor(z), Math.floor(y - 1), Math.floor(y + 2)) >= 0) return null;
    return { ...S, E: [x, y, z], lead, wet, T: lead + D.T[0] * .5 };
  },
  // a low place at the edge of the road with a puddle between it and the vehicle that will go past: [x, z, how much of the ground between is
  // water, seconds until the vehicle is there] or null. Looked for along the way of the next seconds, on both sides
  puddle(c, t0, rain) {
    let best = .34, out = null; const q = {};
    for (let k = 0; k < 26; k++) {
      const lead = 2.4 + k * .16; this.ahead(c, t0 + lead, q); const rx = -Math.cos(q.yaw), rz = Math.sin(q.yaw);
      for (const d of [9, 12, 15, -27, -31, -35]) {
        const s = Math.sign(d), x = q.x + rx * d, z = q.z + rz * d; let n = 0; for (let e = 2; e <= 8; e++) if (Puddle.at(x - rx * s * e, z - rz * s * e, rain) > .6) n++;
        const v = n / 7 - (s < 0 ? .1 : 0); if (v > best && !Ground.drive(x, z) && Puddle.hard(Ground.stuff(x - rx * s * 5, z - rz * s * 5, q.y))) { best = v; out = [x, z, v, lead]; }
      }
    }
    return out;
  },
  // the next shot is taken (cut: a standing one comes and goes by a cut)
  take(S, c) {
    const was = this.shot; this.shot = { ...S, t: 0, cut: !was || !!S.D.at || !!(was && was.D.at) }; this.seen[S.id] = this.t; this.n++; this.lost = 0; this.next = this.job = null; this.nextT = 0;
    this.log.push([+this.t.toFixed(1), S.id]); if (this.log.length > 60) this.log.shift();
  },
  // the viewer takes the camera: from where it is now. false: there is none to take
  grab() {
    const S = this.shot, u = Walk.ride, c = u && u.car, E = this.E, h = this.hold; if (!this.on || !S || !c || !E || VR.mode) return false;
    if (S.id !== 'own') {
      const dx = E[0] - c.x, dz = E[2] - c.z, y = E[1] - c.y - 3, sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), d = Math.hypot(dx, dz); h.az = Math.atan2(dz * sn - dx * cs, -(dx * sn + dz * cs));
      h.el = clamp(Math.atan2(y, d), .02, 1.4); h.r = clamp(Math.hypot(d, y), CINE.zoom[0], CINE.zoom[1]); this.take({ id: 'own', D: CINE_HELD.own, a: [], T: 0 }, c);
    }
    this.shot.T = this.shot.t + CINE.back; return true;
  },
  turn(ax, ay) { if (!this.grab()) return false; const h = this.hold; h.az = _wrap(h.az - ax); h.el = clamp(h.el + ay, .02, 1.4); return true; },   // the scene goes with the finger: ax to the right, ay down (radians)
  zoom(k) { if (!this.grab()) return false; this.hold.r = clamp(this.hold.r * k, CINE.zoom[0], CINE.zoom[1]); return true; },
  // the viewer asks for another view: the next one comes as soon as it is planned
  skip() { const S = this.shot; if (S && S.id !== 'head') S.T = Math.min(S.T, S.t); },
  // ---- every frame ----
  frame(cam, dt) {
    const u = Walk.ride, c = u && u.car; if (!c) return false;
    this.t += dt; const beat = this.beat(dt); let S = this.shot; if (!S) { this.take({ id: 'chase', D: CINE_SHOTS.chase, a: [.5, .5, .3, .5], T: 14 }, c); S = this.shot; }
    const head = !!VR.mode || Pano.on; if (Pano.on) Pano.follow(c.yaw, dt);
    if (head !== (S.id === 'head')) { this.take(head ? { id: 'head', D: CINE_HELD.head, a: [], T: 1e9 } : { id: 'chase', D: CINE_SHOTS.chase, a: [.5, .4, .1, .5], T: 12 }, c); S = this.shot; S.cut = true; }
    S.t += dt; const D = S.D, q = this.pose(c, this.q || (this.q = {})), e = cam.eye, f = cam.f, E = this.E || (this.E = [0, 0, 0]), F = this.F || (this.F = [0, 0, 0]);
    // the plan of the next shot is made in the last seconds of this one, a slice of a millisecond a frame
    const left = S.T - S.t; if (!this.job && !this.next && left < CINE.plan) this.job = this.seek(c, Math.max(.3, left * .5));
    if (this.job) { const t1 = now() + 1; let r; do r = this.job.next(); while (!r.done && now() < t1); if (r.done) { this.next = r.value; this.job = null; this.nextT = this.t; } }
    if (this.next && this.t - this.nextT > 5) this.next = null;   // (planned for a place that is behind by now)
    let see = 1;
    if (D.at) {
      E[0] = S.E[0]; E[1] = S.E[1]; E[2] = S.E[2]; F[0] = q.x; F[1] = q.y + 4; F[2] = q.z; see = this.free(q, E, c.ht) >= 1 && this.over([q.x, q.y + (c.ht || 8) * .8 + 1, q.z], E, this.others(c, 0)) <= E[1] ? 1 : 0;
      const far = Math.hypot(q.x - E[0], q.z - E[2]), k = clamp(far / 90, 0, 1), fv = D.fov[0] + (D.fov[1] - D.fov[0]) * k;
      if (S.t < dt * 1.5) { this.sf = [F[0], F[1], F[2], fv]; this.sv = [0, 0, 0, 0]; }
      for (let i = 0; i < 3; i++) F[i] = this.sf[i] = this.spring(this.sf[i], F[i], this.sv, i, 9, dt); cam.fov = (this.sf[3] = this.spring(this.sf[3], fv, this.sv, 3, 2, dt)) * Math.PI / 180;
      if (S.t > S.lead && far > 110) S.T = Math.min(S.T, S.t);
    } else {
      const o = this.o || (this.o = {}), K = ['az', 'r', 'h', 'lead', 'up', 'fov']; D.rig(o, clamp(S.t / S.T, 0, 1), S.a);
      if (!this.st || S.cut) { this.st = K.map(k => o[k]); this.sp = K.map(() => 0); this.yw = q.yaw; this.yv = [0, 0]; this.sy = q.y; S.cut = false; this.pull = 1; this.up = 0; this.uv[0] = 0; }
      const st = this.st, P = this.p || (this.p = {}); st[0] = o.az + _wrap(st[0] - o.az);
      for (let i = 0; i < 6; i++) P[K[i]] = st[i] = this.spring(st[i], o[K[i]], this.sp, i, D.k || CINE.w, dt);
      // the heading and the height the camera goes by are those of the vehicle, calmer: a bump or a jerk of the wheel does not shake the picture
      this.yw = q.yaw + _wrap(this.yw - q.yaw); this.yw = this.spring(this.yw, q.yaw, this.yv, 0, 2.2, dt); this.sy = this.spring(this.sy, q.y, this.yv, 1, 5, dt);
      q.yaw = this.yw; q.y = this.sy; this.place(P, q, E, F);
      // something stands between: the camera comes nearer along its ray, at once, and goes back slowly
      const fr = head ? 1 : this.free(q, E, c.ht); this.pull = fr < this.pull ? Math.max(fr, this.pull - dt * 5) : Math.min(fr, this.pull + dt * .35); see = fr > .55 ? 1 : 0;
      const k = Math.min(this.pull, fr < .999 ? fr : 1), y = q.y + (c.ht || 8) * .8 + 1; E[0] = q.x + (E[0] - q.x) * k; E[1] = y + (E[1] - y) * k; E[2] = q.z + (E[2] - q.z) * k; cam.fov = P.fov * Math.PI / 180;
      // somebody else drives where the line of sight or the eye is: over them
      const R = [q.x, y, q.z]; let up = 0; if (!head) for (const t of CINE.soon) up = Math.max(up, this.over(R, E, this.others(c, t)) - E[1]); if (up > CINE.lift) { up = CINE.lift; if (this.over(R, [E[0], E[1] + this.up, E[2]], this.others(c, 0)) > E[1] + this.up + 1) see = 0; }
      this.up = this.spring(this.up, up, this.uv, 0, up > this.up ? 5 : 1.4, dt); if (this.up > .05) { const Y = E[1]; E[1] += this.up; if (this.free(q, E, c.ht) < .99) E[1] = Y; }
    }
    if (head) { const p = Pano.on ? Pano : Walk.p, a = Math.cos(p.pitch); F[0] = E[0] + a * Math.sin(p.yaw); F[1] = E[1] + Math.sin(p.pitch); F[2] = E[2] + a * Math.cos(p.yaw); } else if (S.id === 'own') see = 1;   // (the head looks for itself; the viewer sees what hides the vehicle)
    this.lost = see ? Math.max(0, this.lost - dt * 2) : this.lost + dt;
    const dx = F[0] - E[0], dy = F[1] - E[1], dz = F[2] - E[2], l = Math.hypot(dx, dy, dz) || 1; e[0] = E[0]; e[1] = E[1]; e[2] = E[2]; f[0] = dx / l; f[1] = dy / l; f[2] = dz / l; cam.roll = 0;
    if (S.t >= S.T && (beat || S.t > S.T + 8 || D.at) || this.lost > CINE.lost) {
      if (this.next) this.take(this.next, c); else if (this.lost > CINE.lost || S.t > S.T + 8 || D.at) this.take({ id: 'chase', D: CINE_SHOTS.chase, a: [.5, .4, .1, .5], T: 12 }, c);
    }
    return true;
  },
};

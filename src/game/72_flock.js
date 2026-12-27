// ---------- flocks: one steering kernel for the folds, the paddocks, the wild herds and the dogs that drive them ----------
// A flock is a handful of bodies that obey the same few forces, so the group behaviour is not scripted anywhere, it comes out of them:
//   space     — nobody stands inside the personal space of a neighbour (separation)
//   herd      — a frightened animal heads for the middle of its nearest neighbours (selfish herd: the cohesion is fear-driven)
//   align     — a running animal turns the way its neighbours run (strong in wild herds, weak in sheep)
//   flee      — away from every threat inside its radius (the player, a dog, a shepherd, a car), harder the nearer it is
//   alarm     — fear spreads from neighbour to neighbour, so the whole herd bolts when one animal has seen the danger
//   home      — a calm animal drifts back towards the place its group belongs to (a pasture, a pen, the grazing stop of a herd)
//   graze     — a calm animal stands with its head down for a while, then takes a few slow steps (hashed by the tick: no Math.random)
// It runs on a fixed tick (FLOCK_DT), so the same start, the same threats and the same world give the same moves on every machine.
// The dog follows the shepherding rule of Strömbom et al. (2014): if the flock is cohesive it goes behind it, on the line from the
// target through the middle of the flock, and pushes (drive); if not, it goes behind the animal that is furthest out and brings it in
// (collect). To get to the far side it runs round the flock at a distance (the outrun) instead of through it, and it slows down when it
// is close to any animal (a good dog never rushes the sheep). 79_pen.js and 72_herd.js own the animals; this file only moves them.
const FLOCK_DT = .1;
// per species: r — personal space (cells), walk / run — speeds (cells a second), coh — pull to the neighbours when afraid, ali — alignment,
// calm — seconds the fear takes to fade, gr — grazing pauses [min, max] s, st — the steps between them [min, max] s, see — how far it notices the player
const FLOCK_SP = {
  sheep: { r: 4, walk: 1.3, run: 6.5, coh: 1.05, ali: .25, calm: 5, gr: [5, 20], st: [1.5, 4], see: 15 },
  goat: { r: 4, walk: 1.5, run: 7.5, coh: .8, ali: .2, calm: 4, gr: [4, 14], st: [1, 4], see: 12 },
  cow: { r: 7.5, walk: 1.2, run: 6, coh: .7, ali: .25, calm: 6, gr: [10, 40], st: [2, 6], see: 9 },
  horse: { r: 7, walk: 1.7, run: 14, coh: .9, ali: .55, calm: 8, gr: [8, 30], st: [2, 6], see: 26 },
  pig: { r: 4, walk: 1.2, run: 6, coh: .45, ali: .1, calm: 4, gr: [5, 18], st: [1, 4], see: 8 },
  deer: { r: 6, walk: 1.5, run: 17, coh: 1, ali: .65, calm: 14, gr: [6, 24], st: [1.5, 4], see: 46 },
  antelope: { r: 5, walk: 1.7, run: 19, coh: 1.1, ali: .7, calm: 12, gr: [5, 20], st: [1.5, 4], see: 52 },
  zebra: { r: 6, walk: 1.5, run: 15, coh: 1.1, ali: .6, calm: 10, gr: [8, 26], st: [2, 5], see: 36 },
  bison: { r: 8, walk: 1.1, run: 11, coh: .9, ali: .6, calm: 12, gr: [12, 40], st: [2, 6], see: 22 },
  reindeer: { r: 6, walk: 1.5, run: 13, coh: 1, ali: .6, calm: 10, gr: [8, 30], st: [2, 5], see: 34 },
};
// the dog: speeds, how near it may come to an animal before it slows down (in personal spaces), the run round the flock
const FLOCK_DOG = { walk: 3, trot: 9, run: 15, near: 3, out: 18, see: 30 };

const Flock = {
  // the parameters of a species (an unknown one gets those of the sheep)
  sp(id) { return FLOCK_SP[id] || FLOCK_SP.sheep; },
  // a member of a group: c — the animal (Fauna-like: x, y, z, yaw), i — its place in the group; the sim state lives next to it
  join(c, i, seed) { c.sx = c.ox = c.x; c.sz = c.oz = c.z; c.sy = c.y; c.vx = c.vz = 0; c.al = 0; c.fi = i; c.fs = (seed ^ (i * 2654435761)) >>> 0; c.gs = 0; c.gt = 0; c.hd = c.hd || 1; return c; },
  // a hashed number 0…1 of this member at this tick (deterministic, nothing random)
  h(c, t, k) { return hash2(t, c.fs & 65535, (c.fs >>> 16) + k * 977); },
  // the middle of the members (only those that pass the filter)
  mid(m, out, f) { let x = 0, z = 0, n = 0; for (const c of m) if (!f || f(c)) { x += c.sx; z += c.sz; n++; } out.x = n ? x / n : 0; out.z = n ? z / n : 0; out.n = n; return out; },
  // advance a group by dt seconds of fixed ticks. G: { m: members, sp, t: tick, acc, gx, gz, gr: the home point and its radius,
  // thr: [{ x, z, r, s }] threats (s — how scary, 0…1), pass(c, x, z) → the height of the feet there or null, keep(c) → 0…1 how much
  // the member wants home (default 1), bolt: a threat inside the flight distance sets off full flight (wild herds) }. Returns the number of ticks done; c.x / c.z are the smooth positions between two ticks.
  run(G, dt) {
    G.acc = (G.acc || 0) + Math.min(dt, .5); let n = 0;
    while (G.acc >= FLOCK_DT) { G.acc -= FLOCK_DT; this.tick(G); n++; }
    const k = G.acc / FLOCK_DT;
    for (const c of G.m) if (!c.fix) { c.x = lerp(c.ox, c.sx, k); c.z = lerp(c.oz, c.sz, k); Drop.feet(c, c.sy, dt); }   // (the height of the tick is the floor: up a step, down by the fall of every body, 71_drop.js)
    return n;
  },
  tick(G) {
    const m = G.m, N = m.length, S = G.sp, t = G.t = (G.t || 0) + 1, D = FLOCK_DT, r = S.r, near = this._n || (this._n = []);
    for (const c of m) { c.ox = c.sx; c.oz = c.sz; c.al0 = c.al; }
    for (let i = 0; i < N; i++) {
      const c = m[i]; if (c.fix) continue;
      let rx = 0, rz = 0, ax = 0, az = 0, na = 0;
      // the neighbours: personal space, alignment, and the nearest few for the herd pull
      near.length = 0;
      for (let j = 0; j < N; j++) {
        if (j === i) continue; const o = m[j], dx = c.sx - o.sx, dz = c.sz - o.sz, d = Math.hypot(dx, dz) || .01;
        if (G.link && !G.link(c, o)) continue;   // a fence between them: they do not follow each other
        if (d < r) { const w = (r - d) / r; rx += dx / d * w; rz += dz / d * w; }
        if (d < r * 3) { ax += o.vx; az += o.vz; na++; if (o.al0 > c.al) c.al = Math.max(c.al, o.al0 * .86); }   // the alarm spreads to the neighbours
        near.push(Math.floor(d * 16) * 4096 + j);
      }
      near.sort((a, b) => a - b);
      let lx = 0, lz = 0; const k = Math.min(near.length, 6); for (let q = 0; q < k; q++) { const o = m[near[q] & 4095]; lx += o.sx; lz += o.sz; } if (k) { lx = lx / k - c.sx; lz = lz / k - c.sz; }
      // the threats
      let fx = 0, fz = 0, fear = 0;
      for (const h of G.thr || []) {
        // inside r it frightens; wild ones (bolt) keep running away from what they saw out to 2.5 r
        const dx = c.sx - h.x, dz = c.sz - h.z, d = Math.hypot(dx, dz) || .01, far = G.bolt ? h.r * 2.5 : h.r; if (d >= far) continue;
        const kk = h.k ? h.k(c) : 1; if (kk <= 0) continue;   // k: how much this one minds it (behind a fence: hardly)
        const w = d < h.r ? (1 - d / h.r) * kk : 0, wd = Math.max(w, (1 - d / far) * .3 * kk);
        fx += dx / d * wd; fz += dz / d * wd; if (w > 0) fear = Math.max(fear, Math.min(1, w * 1.6) * (h.s == null ? 1 : h.s));
      }
      if (G.bolt && fear > 0) fear = 1;   // wild ones: once a threat is inside the flight distance they bolt, not just step aside
      c.al = Math.max(c.al, fear) - (fear > 0 ? 0 : D / S.calm); if (c.al < 0) c.al = 0;
      // home: outside its radius the member drifts back, harder the further out
      const hx = G.gx - c.sx, hz = G.gz - c.sz, hd = Math.hypot(hx, hz) || .01, hw = hd > G.gr ? Math.min(1, (hd - G.gr) / Math.max(4, G.gr * .5)) * (G.keep ? G.keep(c) : 1) : 0;
      let ux, uz, sp;
      const pv = Math.hypot(c.vx, c.vz) || 1, ld = Math.hypot(lx, lz) || 1, fl = Math.hypot(fx, fz) || 1, rl = Math.hypot(rx, rz);
      if (c.al > .04) {   // afraid: run away from the threats and towards the neighbours, the way they run (Strömbom's sheep)
        const a = c.al, nz = this.h(c, t, 1) * TAU;
        ux = .5 * c.vx / pv + S.coh * a * lx / ld + 2 * rx + 1.4 * fx / fl * (fear > 0 || G.bolt ? 1 : .35) + S.ali * (na ? ax / na : 0) / Math.max(1, S.run * .6) + hw * hx / hd * (1 - a) + .25 * Math.cos(nz);
        uz = .5 * c.vz / pv + S.coh * a * lz / ld + 2 * rz + 1.4 * fz / fl * (fear > 0 || G.bolt ? 1 : .35) + S.ali * (na ? az / na : 0) / Math.max(1, S.run * .6) + hw * hz / hd * (1 - a) + .25 * Math.sin(nz);
        sp = lerp(S.walk * 1.6, S.run, Math.min(1, a * 1.3)); c.gs = 1; c.gt = 0;
      } else {   // calm: graze (stand, head down), then a few steps: on towards home, to the others when they are far, or anywhere
        if ((c.gt -= D) <= 0) { c.gs = c.gs ? 0 : 1; const R = S[c.gs ? 'st' : 'gr']; c.gt = lerp(R[0], R[1], this.h(c, t, 2)); c.ga = this.h(c, t, 3) * TAU; }
        const far = ld > r * 2.2 ? Math.min(1, (ld - r * 2.2) / (r * 3)) : 0;
        ux = (c.gs ? .6 * Math.cos(c.ga) : 0) + far * lx / ld * .8 + hw * 1.3 * hx / hd + 2 * rx;
        uz = (c.gs ? .6 * Math.sin(c.ga) : 0) + far * lz / ld * .8 + hw * 1.3 * hz / hd + 2 * rz;
        sp = c.gs || hw > .05 || far > .05 ? S.walk * (1 + hw) : rl > .05 ? S.walk : 0;
        if (G.to && G.to(c)) { const q = G.to(c); ux += q[0] * 1.5; uz += q[1] * 1.5; sp = Math.max(sp, S.walk * (q[2] || 1)); }   // a pull of its own (the trough, a hand with food)
      }
      const ul = Math.hypot(ux, uz);
      let tx = ul > 1e-3 ? ux / ul * sp : 0, tz = ul > 1e-3 ? uz / ul * sp : 0; const ak = Math.min(1, D * (c.al > .04 ? 6 : 3));
      // what stands in the way is seen and gone round (a tree, a rock, a fence): the heading wanted turns to the nearest free one, to
      // the side taken a moment ago (no dithering in front of a trunk). Two looks ahead, and only then the looks to the sides
      if (sp > 0 && ul > 1e-3 && G.pass) {
        const hx0 = ux / ul, hz0 = uz / ul, free = (dx, dz) => G.pass(c, c.sx + dx * 1.2, c.sz + dz * 1.2) != null && G.pass(c, c.sx + dx * 2.4, c.sz + dz * 2.4) != null;
        if (free(hx0, hz0)) { if (c.avT > 0 && --c.avT === 0) c.av = 0; }
        else {
          const s0 = c.av || (this.h(c, t, 4) < .5 ? 1 : -1); c.avT = 12;
          look: for (let k = 1; k <= 5; k++) for (const sd of [s0, -s0]) {
            const an = sd * k * .5, ca = Math.cos(an), sa = Math.sin(an), dx = hx0 * ca - hz0 * sa, dz = hx0 * sa + hz0 * ca;
            if (free(dx, dz)) { tx = dx * sp; tz = dz * sp; c.av = sd; break look; }
          }
        }
      }
      c.vx += (tx - c.vx) * ak; c.vz += (tz - c.vz) * ak;
    }
    // move: the world says where the feet can go; along a wall the animal slides, against a corner it turns back (what it saw
    // coming it has already turned away from, above)
    for (const c of m) {
      if (c.fix) continue;
      const v = Math.hypot(c.vx, c.vz); if (v < .02) { c.vx = c.vz = 0; continue; }
      const ns = Math.ceil(v * D / .8);   // never more than 0.8 cell at once: nothing jumps over a fence one cell thick
      for (let q = 0; q < ns; q++) {
        const nx = c.sx + c.vx * D / ns, nz = c.sz + c.vz * D / ns; let y = G.pass(c, nx, nz);
        if (y != null) { c.sx = nx; c.sz = nz; c.sy = y; c.stk = 0; }
        else if ((y = G.pass(c, nx, c.sz)) != null) { c.sx = nx; c.sy = y; c.vz *= .5; c.stk = 0; }
        else if ((y = G.pass(c, c.sx, nz)) != null) { c.sz = nz; c.sy = y; c.vx *= .5; c.stk = 0; }
        else { c.vx *= -.4; c.vz *= -.4; c.stk = (c.stk || 0) + 1; if (c.gs) c.ga += 2.2; break; }
      }
    }
    for (const c of m) {   // heading, gait and the head: down while grazing
      if (c.fix) continue; const v = Math.hypot(c.vx, c.vz);
      if (v > .25) c.yaw = _turnF(c.yaw, Math.atan2(c.vx, c.vz), D * (3 + v));
      c.gait = Math.min(1, v / Math.max(.5, G.sp.walk * 1.4)); c.run = v > G.sp.run * .55 ? 1.8 : 1;
      c.nod = c.al < .04 && !c.gs && !c.eat0 ? .5 : c.eat0 ? .6 : 0;
    }
  },
  // ---- the dog (Strömbom et al. 2014, with an outrun) ----
  // D — the dog (x, z, yaw, sx, sz like a member), m — the animals it works (only those f lets through), to — the target point,
  // S — the species of the flock, pass — the rules of the place for the dog (see walk), rt — a pen to run round ({ P, in }, see go; wp(s) — where a straggler s should go on its way to the pen). Returns the mode: 'collect', 'drive', or '' when there is nobody to work.
  dog(D, m, to, S, pass, f, rt) {
    const c = this.mid(m, this._c || (this._c = {}), f); if (!c.n) { D.mode = ''; return ''; }
    const N = c.n, ra = S.r, fN = ra * Math.pow(N, 2 / 3) + ra;   // the flock is cohesive while everyone is within fN of the middle
    let far = null, fd = -1, nd = 1e9;
    for (const s of m) { if (f && !f(s)) continue; const d = Math.hypot(s.sx - c.x, s.sz - c.z); if (d > fd) { fd = d; far = s; } nd = Math.min(nd, Math.hypot(s.sx - D.sx, s.sz - D.sz)); }
    let px, pz, mode;
    if (fd > fN) {   // collect the one that is furthest out: behind it, on the line from the middle (from its own way to a pen, when the pen is between)
      const w = rt && rt.wp && rt.wp(far) || c, dx = far.sx - w.x, dz = far.sz - w.z, d = Math.hypot(dx, dz) || 1; px = far.sx + dx / d * ra * 1.6; pz = far.sz + dz / d * ra * 1.6; mode = 'collect';
    } else {   // drive: behind the flock, on the line from the target through its middle
      const dx = c.x - to.x, dz = c.z - to.z, d = Math.hypot(dx, dz) || 1; px = c.x + dx / d * (ra * Math.sqrt(N) + ra); pz = c.z + dz / d * (ra * Math.sqrt(N) + ra); mode = 'drive';
    }
    // a dog that stays out of the pen: a place behind the animals that falls inside the fence (they stand along it) is taken just outside it
    const keepOut = rt && rt.P && !rt.in;
    if (keepOut && this.inPen(rt.P, px, pz, -1.5)) {
      // (from there it can still push them along the fence; where that would push them the wrong way, as with one that is just
      // coming out through the gate, a good dog waits where it is)
      const o = this.outPen(rt.P, px, pz, this._op || (this._op = {})), a = mode === 'collect' ? far : c, w = mode === 'collect' ? (rt.wp && rt.wp(far) || c) : to;
      const ux = a === far ? far.sx - o.x : c.x - o.x, uz = a === far ? far.sz - o.z : c.z - o.z, wx = w.x - (a === far ? far.sx : c.x), wz = w.z - (a === far ? far.sz : c.z);
      if (ux * wx + uz * wz < -.1 * Math.hypot(ux, uz) * Math.hypot(wx, wz)) { D.ox = D.sx; D.oz = D.sz; D.v = 0; D.od = 0; return D.mode = mode; }
      px = o.x; pz = o.z;
    }
    // the outrun: if the straight way to that point crosses the flock, run round it wide, on the side chosen once and kept until the
    // dog is round (no dithering: the run starts when the way comes within 6 cells of the animals and goes on until it is 9 clear).
    // Of the two ways round, not the one through the pen
    const ex = D.sx - c.x, ez = D.sz - c.z, ed = Math.hypot(ex, ez) || 1, sx = px - D.sx, sz = pz - D.sz, sl = Math.hypot(sx, sz) || 1;
    const k = clamp(-(ex * sx + ez * sz) / (sl * sl), 0, 1), cd = Math.hypot(ex + sx * k, ez + sz * k), R = fd + FLOCK_DOG.out;
    let gx = px, gz = pz, run = sl > 30 ? FLOCK_DOG.run : FLOCK_DOG.trot;
    if (sl > 8 && cd < fd + (D.od ? 9 : 6) && (D.ot = (D.ot || 0) + FLOCK_DT) < 12) {
      const a0 = Math.atan2(ez, ex), rr = Math.max(R, Math.min(ed, R + 10)), at = sd => { gx = c.x + Math.cos(a0 + sd * .6) * rr; gz = c.z + Math.sin(a0 + sd * .6) * rr; return !(keepOut && this.inPen(rt.P, gx, gz, -1.5)); };
      if (!D.od) { D.od = _wrapF(Math.atan2(pz - c.z, px - c.x) - a0) < 0 ? -1 : 1; if (!at(D.od)) D.od = -D.od; }
      at(D.od); run = FLOCK_DOG.run;
    } else { D.od = 0; if (cd >= fd + 6 || sl <= 8) D.ot = 0; }
    if (nd < ra * FLOCK_DOG.near && !D.od) run = FLOCK_DOG.walk;   // close to an animal: slow, never rush in
    this.go(D, gx, gz, run, pass, rt);   // (round the pen, rt: { P, in })
    return D.mode = mode;
  },
  // ---- a pen: where to drive the animals that are outside it ----
  // P: cx, cz — the middle; nx, nz — the way out through the gate (a unit vector); hw, hd — half the width (along the gate side) and half the
  // depth; gw — half the gate. The flock is brought round the pen to the front of the gate and then in: one waypoint at a time,
  // chosen by where the middle of the flock is in the frame of the pen (u across the gate, v out of it).
  // a walker hovering high over the land (a free camera, a flight) is out of the animals' world: 3 m and more above the ground
  aloft(T, e) { return !!T && Number.isFinite(e.y) && Ground.high(e.x, e.y, e.z) > 15; },
  inPen(P, x, z, pad = 0) { const dx = x - P.cx, dz = z - P.cz, v = dx * P.nx + dz * P.nz, u = dx * P.nz - dz * P.nx; return Math.abs(u) < P.hw + .5 - pad && Math.abs(v) < P.hd + .5 - pad; },   // (the middle of the fence line is the border)
  // the point of the ground just outside the fence of P that is nearest to (x, z)
  outPen(P, x, z, out) {
    const dx = x - P.cx, dz = z - P.cz; let v = dx * P.nx + dz * P.nz, u = dx * P.nz - dz * P.nx; const W = P.hw + 2, H = P.hd + 2;
    if (W - Math.abs(u) < H - Math.abs(v)) u = (u < 0 ? -1 : 1) * W; else v = (v < 0 ? -1 : 1) * H;
    out.x = P.cx + P.nx * v + P.nz * u; out.z = P.cz + P.nz * v - P.nx * u; return out;
  },
  // (w — how wide the flock is across the gate: a flock wider than the gate is gathered in front of it first)
  penTo(P, x, z, out, w = 0) {
    const dx = x - P.cx, dz = z - P.cz, v = dx * P.nx + dz * P.nz - P.hd, u = dx * P.nz - dz * P.nx, s = u < 0 ? -1 : 1;
    let U, V;
    if (v > -1 && Math.abs(u) < P.gw * 1.2 + Math.max(0, v) * .45 && (w < P.gw * 2.2 || v > 10)) { U = 0; V = -P.hd; }   // in the funnel in front of the gate: in, to the middle of the pen
    else if (v > -3) { U = 0; V = P.gw * 2 + 10; }   // in front: to the gate's axis first
    else if (Math.abs(u) > P.hw - 1 && v > -P.hd * 2) { U = s * (P.hw + 4); V = P.gw * 2 + 14; }   // beside the pen (even along its wall): round its front corner
    else { U = s * (P.hw + 8); V = -P.hd * 2 - 3; }   // behind it: along the back wall, round its back corner
    out.x = P.cx + P.nx * (V + P.hd) + P.nz * U; out.z = P.cz + P.nz * (V + P.hd) - P.nx * U; return out;
  },
  // how wide the members that f lets through are across the gate of P
  across(P, m, f) { let lo = 1e9, hi = -1e9; for (const c of m) if (!f || f(c)) { const u = (c.sx - P.cx) * P.nz - (c.sz - P.cz) * P.nx; lo = Math.min(lo, u); hi = Math.max(hi, u); } return hi > lo ? hi - lo : 0; },
  // a way round a pen for a walker from a to b (a waypoint into out, or null: straight on). The fenced rectangle of P is an obstacle;
  // inOk — the walker may go in (through the gate gap only). Around it: by one or two of its corners, whichever way is shorter.
  around(P, ax, az, bx, bz, inOk, out) {
    const U = (x, z) => (x - P.cx) * P.nz - (z - P.cz) * P.nx, V = (x, z) => (x - P.cx) * P.nx + (z - P.cz) * P.nz;
    const put = (u, v) => { out.x = P.cx + P.nx * v + P.nz * u; out.z = P.cz + P.nz * v - P.nx * u; return out; };
    const ua = U(ax, az), va = V(ax, az), ub = U(bx, bz), vb = V(bx, bz), W = P.hw + 1.1, H = P.hd + 1.1;   // (the outer face of the fence)
    const ins = (u, v) => Math.abs(u) < P.hw && Math.abs(v) < P.hd, ia = ins(ua, va), ib = ins(ub, vb);
    const gap = Math.abs(ua) < P.gw - 1.5 && va > P.hd - 5 && va < P.hd + 5;   // lined up with the gate: straight through it
    if (ia && ib) return null;
    if (ia) return gap ? null : put(0, P.hd - 3);   // inside: to the gate first
    let tu = ub, tv = vb;
    if (ib && inOk) { if (gap) return null; tu = 0; tv = P.hd + 4; }   // going in: to the front of the gate first
    else if (Math.abs(tu) < W && Math.abs(tv) < H) {   // a goal inside or on the fence for one who may not go in: just outside it
 if (W - Math.abs(tu) < H - Math.abs(tv)) tu = (tu < 0 ? -1 : 1) * (W + .4); else tv = (tv < 0 ? -1 : 1) * (H + .4); }
    // does the way from (u0, v0) to (u1, v1) cut the rectangle (Liang–Barsky)
    const cut = (u0, v0, u1, v1) => { let t0 = 0, t1 = 1; const du = u1 - u0, dv = v1 - v0;
      for (const [p, q] of [[-du, u0 + W], [du, W - u0], [-dv, v0 + H], [dv, H - v0]]) { if (p === 0) { if (q < 0) return false; continue; } const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } }
      return t1 - t0 > 1e-3; };
    if (!cut(ua, va, tu, tv)) return tu === ub && tv === vb ? null : put(tu, tv);
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * (P.hw + 5), b * (P.hd + 5)]), d = (u0, v0, u1, v1) => Math.hypot(u1 - u0, v1 - v0);
    let best = 1e9, wu = tu, wv = tv, nd = 1e9;
    for (const c of C) if (!cut(ua, va, c[0], c[1]) && d(c[0], c[1], tu, tv) < nd) { nd = d(c[0], c[1], tu, tv); wu = c[0]; wv = c[1]; }   // (no way found: the visible corner nearest the goal)
    for (let i = 0; i < 4; i++) { const c = C[i]; if (cut(ua, va, c[0], c[1])) continue; const at = d(ua, va, c[0], c[1]) < 2;
      if (!cut(c[0], c[1], tu, tv)) { const k = d(ua, va, c[0], c[1]) + d(c[0], c[1], tu, tv); if (k < best) { best = k; [wu, wv] = at ? [tu, tv] : c; } continue; }
      for (const j of [(i + 1) % 4, (i + 3) % 4]) { const e = C[j]; if (cut(e[0], e[1], tu, tv)) continue; const k = d(ua, va, c[0], c[1]) + d(c[0], c[1], e[0], e[1]) + d(e[0], e[1], tu, tv); if (k < best) { best = k; [wu, wv] = at ? e : c; } } }
    return put(wu, wv);
  },
  // toward, round a pen when one is given (R: { P, in }: may the walker go in; R.pf — the walker's body for Nav)
  go(D, x, z, sp, may, R) {
    if (R && R.P) { const w = this.around(R.P, D.sx, D.sz, x, z, R.in, this._w || (this._w = {})); if (w) { x = w.x; z = w.z; } }
    return this.walk(D, x, z, sp, may, R && R.pf || Nav.DOG);
  },
  // one fixed-tick step of a walker (the dog, a shepherd, a keeper) towards (x, z) over the land as it is: straight while the way is
  // free, and round whatever stands in it (a tree, a fallen trunk, a crown down to the ground, a rock, a step of the land) by the search
  // every walker of the world uses (Nav.go, 71_nav.js). pf — the body for Nav (its steps up and down, its height);
  // may(D, x, z) — the rules of the place on top of the land (a pen: the dog stays out of it, nobody through a shut gate)
  walk(D, x, z, sp, may, pf) {
    D.ox = D.sx; D.oz = D.sz; if (D.sy == null) D.sy = D.y || 0;
    const d = Math.hypot(x - D.sx, z - D.sz), s = Math.min(d, sp * FLOCK_DT); if (d < .3) { D.v = 0; return 1; }
    const b = D.nb || (D.nb = { x: 0, y: 0, z: 0, nv: null, nx: 0, nz: 1, jam: 0 }), ns = Math.ceil(s / .8); let done = 0;
    for (let q = 0; q < ns; q++) {
      b.x = D.sx; b.z = D.sz; b.y = D.sy;
      if (Nav.go(b, x, z, s / ns, pf) !== 1 || may && !may(D, b.x, b.z)) break;
      const X = Math.floor(b.x), Z = Math.floor(b.z), y = Nav.loaded(X, Z) ? Nav.feet(X, Z, Math.floor(D.sy + .01), pf, 1) : -1;
      D.sx = b.x; D.sz = b.z; if (y >= 0) D.sy = y; done++;
    }
    if (!done) { D.v = 0; D.stk = (D.stk || 0) + 1; return 0; }
    D.stk = 0; D.v = s / FLOCK_DT * done / ns; D.yaw = _turnF(D.yaw || 0, Math.atan2(b.nx, b.nz), FLOCK_DT * 9); return 1;
  },
  // the walkers' smooth place between two ticks (the dog and the people are stepped on the same tick as the flock)
  smooth(D, k, dt) { D.x = lerp(D.ox, D.sx, k); D.z = lerp(D.oz, D.sz, k); Drop.feet(D, D.sy, dt); },
};
const _turnF = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return a + clamp(d, -k, k); };
const _wrapF = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };

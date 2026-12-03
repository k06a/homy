// ---------- hands on the controls: where a driver or a rider holds on ----------
// Every vehicle and every mount says in its own model where the hands of the one who steers it go (build/items): a grip set
//   { g: [[x, y, z], [x, y, z]] — the two points the hands hold, r: [[x, y, z], [x, y, z]] — where the reins end (a bit, a halter),
//     f: [[x, y, z], [x, y, z]] — the treads the soles stand on (the stirrups, the pegs; on a turning part the axles of the pedals, the
//     tread anim.tread above them kept level, as pedals hang level on their spindles; 63_legs.js), n: seat }
// in model voxels, either on a moving part (anim.grip: the rim of a steering wheel, the ends of handlebars, the handles of the oars, the
// halter on a nodding head) or on the body itself (meta.grip, a list: the reins over the withers, a yoke on the panel). A point on a part
// moves with the part, so the hands turn with the wheel and the bars as they steer. A unit with no reins of its own (a hay cart) takes those
// of the animal that pulls it. n is the seat (0, the driver, when left out; the airliner has two pilots).
// One arm rule for everybody (partState → Grip.arm): the arms of a person are single swinging parts from the shoulder, so an arm is turned
// from hanging down to point at its grip (a pitch about the shoulder, then a turn outwards) and stretched or shortened a little along itself
// to reach it. The same rule poses the drivers of the traffic, the player in the third person view, the other players and the player's own
// arms in the first person view (79_fp.js). The reins are two thin lines from the hands to their ends (Town.drawLines).
// Costs: per driver in view a few matrix products a frame; nothing is stored but the points of each model.
const GRIP_REACH = 1.3, GRIP_SLIDE = 1.5;   // the longest an arm is drawn when the body can still move closer (× its length); how far it may (cells)
const Grip = {
  reins: [], fr: 0, P: new Float32Array(16), F: [0, 0, 0],   // fr: the count of drawings, a hold lasts for the drawing it was made for
  // the grip sets of a model, once: [{ k — part index (-1: the body), n, g, r }], each pair of points ordered by x (the right hand first:
  // the model's +x is the left side of whoever faces +z)
  sets(it) {
    const m = it.model; if (!m) return []; if (m.grips) return m.grips;
    const out = [], add = (k, s) => { if (!s) return; const o = x => x ? x.slice().sort((a, b) => a[0] - b[0]) : null; out.push({ k, n: s.n || 0, g: o(s.g), r: o(s.r), f: o(s.f), tr: k >= 0 && m.parts[k].a.tread || 0 }); };
    m.parts.forEach((p, k) => { if (p.a && p.a.grip && !out.some(q => q.k >= 0 && m.parts[q.k].a === p.a)) add(k, p.a.grip); });
    for (const s of it.meta.grip || []) add(-1, s);
    return (m.grips = out);
  },
  // the matrix of a set now: the body's, or that of its part as it is posed this frame (t0 — the clock of the drawing)
  mat(u, s, t0) {
    if (s.k < 0) return u.inst.M;
    const a = u.it.model.parts[s.k].a, i = u.inst, t = Anim.t; i.gait = u.gait || 0; i.roll = u.roll || 0; i.crank = u.crank || 0;
    Anim.t = (u.sc != null ? u.sc : t0) + (u.ph || 0); partState(a, i); Anim.t = t; this.P.set(_PM); return this.P;
  },
  pt(M, p, o) { o[0] = M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12]; o[1] = M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13]; o[2] = M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]; return o; },
  // where the hands of seat n of unit u hold, where its reins end and where the feet go, in the world, now: { g, r, f: [right, left] | null } or
  // null. The points of all the sets of the seat are taken together, the right hand gets the one furthest to −x (a pair of oars: one each)
  at(u, n, t0) {
    if (!u || !u.it || !u.inst) return null; const S = this.sets(u.it); if (!S.length) return null;
    const W = u.gw || (u.gw = []), o = W[n] || (W[n] = { g: [[0, 0, 0], [0, 0, 0]], r: [[0, 0, 0], [0, 0, 0]], f: [[0, 0, 0], [0, 0, 0]], x: { g: [0, 0], r: [0, 0], f: [0, 0] }, c: { g: 0, r: 0, f: 0 } }); o.c.g = o.c.r = o.c.f = 0;
    let at = null; const put = (w, s, q) => {
      if (at !== w) { Town.mat(w); at = w; } const M = this.mat(w, s, t0), X = o.x[q];
      for (const p of s[q]) { const j = !o.c[q] ? -1 : p[0] < X[0] ? 0 : p[0] > X[1] ? 1 : -2; if (j === -2) continue; if (j < 1) { X[0] = p[0]; this.pt(M, p, o[q][0]); } if (j !== 0) { X[1] = p[0]; this.pt(M, p, o[q][1]); } o.c[q]++; }
    };
    for (const s of S) if (s.n === n) { if (s.g) put(u, s, 'g'); if (s.r) put(u, s, 'r'); if (s.f) { put(u, s, 'f'); if (s.tr) { const h = s.tr * (u.it.model.vs || .25); o.f[0][1] += h; o.f[1][1] += h; } } }
    if (!o.c.g && !o.c.f) return null;
    // the reins of the animal in front (a hay cart behind a horse)
    if (!o.c.r && !n && u.car && u.car.units && u.car.units.length > 1) for (const w of u.car.units) if (w !== u && w.it) for (const s of this.sets(w.it)) if (!s.n && s.r) put(w, s, 'r');
    return { g: o.c.g ? o.g : null, r: o.c.r ? o.r : null, f: o.c.f ? o.f : null };
  },
  // the shoulders of a model of a person: the arm parts, [pivot, length from the shoulder to the middle of the fist, side (1: the left,
  // the model's +x), the part's anim] each
  arms(inst) {
    const m = inst.it.model; if (m.armP) return m.armP;
    const out = []; for (const p of m.parts) { const a = p.a; if (a && a.t === 'swing' && a.walk && a.p[1] > inst.hip) out.push([a.p, Math.max(3, a.p[1] - inst.hip - 1), a.p[0] > m.size[0] / 2 ? 1 : 0, a]); }
    return (m.armP = out);
  },
  // a person in seat n of unit u takes the controls (k: 0 … 1, how far the hands are there; 0 or no grips — the arms as they are).
  // o — the body as it is placed for this drawing (x, y, z, yaw): one too small to reach (a kid on a scooter, at a wheel) slides forward
  // on the seat or the deck, at most SLIDE cells, until both hands reach with the arms at most GRIP_REACH long, as a short driver moves the
  // seat up. The first person view does not move the body (the eyes are where they are): its arms stretch further (inst.gs)
  hold(inst, u, n, t0, k, o) {
    if (o) Side.put(o);   // which foot pushes (63_side.js)
    const G = k > 0 && n != null ? this.at(u, n, t0) : null; inst.gw = G ? G.g : null; inst.gk = k; inst.gr = G && G.r; inst.gf = this.fr;
    inst.fw = G ? G.f : null; inst.fk = k;   // the feet (63_legs.js)
    if (G && G.f && Kick.of(u)) Kick.feet(u, G.f, !inst.sdf);   // on a board: the feet by the stance, the one that pushes off the deck, on the ground (78_glide.js)
    if (G && k > .5) u.tk = this.fr;   // somebody rides it: a saddle that shows only then is on (vis 'tack', Town.draw)
    if (G && G.g && G.r && k > .5) this.reins.push(inst);
    if (G && G.g && o && k > .5) {
      const M = (Town.mat(o), inst.M), sc = Math.hypot(M[0], M[1], M[2]), fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), S = this.F; let t = 0;
      for (const [P, Lr, side] of this.arms(inst)) {
        this.pt(M, P, S); const wx = G.g[side][0] - S[0], wy = G.g[side][1] - S[1], wz = G.g[side][2] - S[2], R = GRIP_REACH * Lr * sc, al = wx * fx + wz * fz, pp = wx * wx + wy * wy + wz * wz - al * al;
        if (wx * wx + wy * wy + wz * wz > R * R) t = Math.max(t, pp < R * R ? al - Math.sqrt(R * R - pp) : al);
      }
      t = Math.min(t, GRIP_SLIDE); if (t > 0) { o.x += fx * t; o.z += fz * t; }
    }
  },
  // the arm a of a person, turned to its grip (inst.gw, in the world): sets _PM like partState; ang — the angle it would have otherwise
  arm(a, inst, ang) {
    const m = inst.it.model, side = a.p[0] > m.size[0] / 2 ? 1 : 0, G = inst.gw[side], M = inst.M, P = a.p, k = inst.gk == null ? 1 : inst.gk;
    // the grip in the person's own voxels (the matrix is a turn times a scale)
    const s2 = M[0] * M[0] + M[1] * M[1] + M[2] * M[2], wx = G[0] - M[12], wy = G[1] - M[13], wz = G[2] - M[14];
    const vx = (M[0] * wx + M[1] * wy + M[2] * wz) / s2 - P[0], vy = (M[4] * wx + M[5] * wy + M[6] * wz) / s2 - P[1], vz = (M[8] * wx + M[9] * wy + M[10] * wz) / s2 - P[2];
    const len = Math.hypot(vx, vy, vz) || 1, Lr = Math.max(3, P[1] - inst.hip - 1);   // the arm: from the shoulder to the middle of the fist (see arms)
    const dz = clamp(vz / len, -1, 1), ca = Math.sqrt(1 - dz * dz);
    const a1 = ang + (-Math.asin(dz) - ang) * k, b1 = (ca > 1e-4 ? Math.atan2(vx / len, -vy / len) : 0) * k, sc = 1 + (clamp(len / Lr, .6, inst.gs || 1.6) - 1) * k;
    const c1 = Math.cos(a1), s1 = Math.sin(a1), cb = Math.cos(b1), sb = Math.sin(b1), L = _L;
    // Rz(b)·Rx(a)·(stretch along the arm) about the shoulder
    L[0] = cb; L[1] = sb; L[2] = 0; L[3] = 0; L[4] = -sb * c1 * sc; L[5] = cb * c1 * sc; L[6] = s1 * sc; L[7] = 0; L[8] = sb * s1; L[9] = -cb * s1; L[10] = c1; L[11] = 0;
    L[12] = P[0] - (L[0] * P[0] + L[4] * P[1] + L[8] * P[2]); L[13] = P[1] - (L[1] * P[0] + L[5] * P[1] + L[9] * P[2]); L[14] = P[2] - (L[6] * P[1] + L[10] * P[2]); L[15] = 1;
    M4.mul(_PM, M, L);
    // where the fist is now (the reins start there)
    const H = inst.hw || (inst.hw = [[0, 0, 0], [0, 0, 0]]), F = this.F; F[0] = P[0] - L[4] * Lr; F[1] = P[1] - L[5] * Lr; F[2] = P[2] - L[6] * Lr;
    this.pt(M, F, H[side]);
    return true;
  },
  // the reins of everybody drawn this frame: from each fist to its end of the reins, sagging a little (PFLAT lines, see Town.drawLines)
  lines(seg) {
    for (const i of this.reins) if (i.gr && i.hw) for (let s = 0; s < 2; s++) {
      const A = i.hw[s], B = i.gr[s], l = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
      if (l > 20) continue;   // the hands are not there (yet): a hay cart driver holds the reins of a horse some 14 cells ahead
      const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2 - .06 - l * .07, mz = (A[2] + B[2]) / 2;
      seg(A[0], A[1], A[2], mx, my, mz); seg(mx, my, mz, B[0], B[1], B[2]);
    }
  },
};

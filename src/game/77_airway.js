// ---------- airways: airliners passing high over on the long lines between far cities, with contrails ----------
// The regional flights (38_air.js) cruise a few hundred cells up; far above them, over the clouds, the long-haul traffic crosses the
// sky on straight airways. An airway is a line of the world: three families of parallel lines at angles of the world's own (the seed),
// SKY.S cells apart, each line with a direction, a flight level (one for each family and way: lines that cross never share a level),
// a speed and a period: plane n of a line is at v·(t − n·P − ph) along it at the world clock t. Nothing is stored: the planes in sight
// are found from the eye every frame, the same on every device and after a reload. Jets leave contrails: puffs along the path at fixed
// points of the line (so they stay put as the plane moves on), a few far apart for the old part of the trail, growing, drifting
// with the wind and sinking, living longer in humid air; turboprops fly lower and leave none.
// A plane far up is a few boxes made from the measures of its model (AIRWAY_SH): at that distance the model's voxels are far below a
// pixel, and the boxes turn with its heading. At night they show their navigation lights, the beacon and the strobes.
const SKY = { S: 4600, R: 3600, fam: 3, life: 40, trail: 1000, A: [.25, 2, 8, 32, 128], D: [6, 12, 24, 48] };
// the look of each type, in model voxels (4 to a cell), its middle at the origin, the nose towards +z: the fuselage (length, half width,
// half height), the wings (span, chord at the root, how far back the tip sits per voxel of span, low or high on the body), the fin and the
// tailplane (height or half span, chord), the engines (x off the middle, radius, length, where the jet's hang or the prop's sit)
const AIRWAY_SH = {
  jet: { L: 600, a: 36, b: 34, span: 560, wz: 10, wc: 110, sw: .45, wy: -20, fin: 116, fc: 100, st: 112, sc: 52, sty: 6, ex: 100, er: 14, el: 80, ey: -48, ez: 40 },
  prop: { L: 500, a: 30, b: 30, span: 536, wz: 40, wc: 84, sw: .06, wy: 24, fin: 92, fc: 84, st: 92, sc: 40, sty: 92, ex: 96, er: 15, el: 120, ey: 18, ez: 70, pr: 38 },
};
const Airway = {
  s: null, sh: new Map(), on: [], trail: Motes(4, 6000, true), tiers: null, M: new Float32Array(16), sndT: 0, o: [0, 0, 0], tc: [240, 240, 245], pk: [0, 0, 0, 0], eye: [0, 0, 0], held: null,   // held: a moment of the world clock kept still (pictures, tests)
  T() { return Plane.T(); },
  // the airways of a world (their families: the direction and the offset of line 0)
  lines(T) {
    if (this.s && this.s.seed === T.s) return this.s;
    const h = k => hash2(T.s, k, 9157), a0 = h(1) * Math.PI, F = [];
    for (let f = 0; f < SKY.fam; f++) { const a = a0 + f * Math.PI / SKY.fam + (h(10 + f) - .5) * .5; F.push({ f, dx: Math.cos(a), dz: Math.sin(a), off: h(20 + f) * SKY.S }); }
    return (this.s = { seed: T.s, F });
  },
  // line j of family F: its offset across, direction, level, speed, period, phase and type (null: a quiet line)
  line(T, F, j) {
    const h = k => hash2(T.s + F.f * 7919, j, 4231 + k);
    if (h(0) < .18) return null;
    const sg = h(1) < .5 ? 1 : -1, prop = h(2) < .2, lv = 2 * F.f + (F.dx * sg >= 0 ? 0 : 1);   // a level of its own for each family and way: crossing lines never meet
    return { id: (F.f * 100003 + j) | 0, F, j, o: F.off + (j + .5 + (h(4) - .5) * .5) * SKY.S, sg, dx: F.dx * sg, dz: F.dz * sg, ty: prop ? 'prop' : 'jet',
      y: prop ? 900 + lv * 70 : 1400 + lv * 120, v: (prop ? 190 : 250) * (.92 + h(5) * .16), P: 45 + h(6) * 110, ph: h(7) * 200 };
  },
  // the planes in sight of the eye e at the clock t (this.on), each with its line, number, place along the line and in the world
  find(T, e, t) {
    const out = this.on; out.length = 0; const S = this.lines(T), R = SKY.R;
    for (const F of S.F) {
      const nx = -F.dz, nz = F.dx, q = e.x * nx + e.z * nz;   // across the family
      for (let j = Math.floor((q - R - F.off) / SKY.S) - 1, j1 = Math.ceil((q + R - F.off) / SKY.S); j <= j1; j++) {
        const L = this.line(T, F, j); if (!L || Math.abs(L.o - q) > R) continue;
        const sp = e.x * L.dx + e.z * L.dz, n0 = Math.ceil((t - L.ph - (sp + R) / L.v) / L.P), n1 = Math.floor((t - L.ph - (sp - R) / L.v) / L.P);
        for (let n = n0; n <= n1; n++) {
          const s = L.v * (t - n * L.P - L.ph), x = nx * L.o + L.dx * s, z = nz * L.o + L.dz * s;
          if (Math.hypot(x - e.x, z - e.z) > R) continue;
          out.push({ L, n, s, x, y: L.y, z, yaw: Math.atan2(L.dx, L.dz), al: AIR_LINES[Math.floor(hash2(L.id, n, 3301) * AIR_LINES.length)] });
        }
      }
    }
    return out;
  },
  // one frame (from Walk, with the motes): the planes, their contrails, now and then the far roar of one
  frame(p, dt) {
    this.on.length = 0; const E = this.eye; E[0] = p.x; E[1] = p.y + EYE; E[2] = p.z;
    // The trails in tiers by age, one after the other in one set of boxes (one draw): the old part (older than 2 s) changes slowly, its
    // puffs grow and drift by a fraction of a pixel in half a second, so it is built and uploaded only that often; the middle part every
    // few frames; only the head near the planes every frame. A tier is built again when its time is up, the eye has moved or the clock
    // jumped, and then every younger tier with it: the set is cut back to where that tier began. Tier i holds the puffs at lo < sg <= hi
    // along the line: hi, the place that was `age` seconds behind the plane when the tier was built, stays put.
    const S = this.trail, Q = this.tiers || (this.tiers = [{ age: SKY.A[1], per: .5 }, { age: .6, per: .12 }, { age: 0, per: 0 }]);
    const T = this.T(); if (!T || !Town.ready()) { S.begin(p.x, p.y, p.z); for (const q of Q) q.tb = null; return; }
    const t = this.held != null ? this.held : Wx.clock(), pl = this.find(T, p, t), am = Wx.ambient(), dc = Sky.dc, C = this.tc;
    for (let i = 0; i < 3; i++) C[i] = Math.min(255, 255 * (am[i] * .6 + dc[i] * .75));   // ice in the sunlight: white by day, pink at sunset, grey under the moon (it shines by itself: no dark undersides)
    let i0 = 0; while (i0 < Q.length - 1 && !(Q[i0].tb == null || t < Q[i0].tb || t - Q[i0].tb >= Q[i0].per || !i0 && Math.hypot(p.x - S.ox, p.z - S.oz) > 100)) i0++;
    if (!i0) S.begin(p.x, p.y, p.z); else S.cut(Q[i0].i);
    for (let i = i0; i < Q.length; i++) {
      const q = Q[i], P = Q[i - 1]; q.i = S.n; q.tb = t;
      for (const c of pl) if (c.L.ty === 'jet') this.contrail(c, p, S, P ? c.s - c.L.v * (t - P.tb + P.age) : -Infinity, i < Q.length - 1 ? c.s - c.L.v * q.age : Infinity);
    }
    if ((this.sndT -= dt) <= 0) {
      this.sndT = 2; let b = null, bd = 2600;
      for (const c of pl) { const d = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z); if (d < bd) { bd = d; b = c; } }
      if (b) Sfx.play('jet', b);
    }
  },
  // the contrail of plane c: puffs at multiples of D[b] along the line for the ages in [A[b], A[b+1]), so a puff stays where it was left;
  // every other one fades out as the trail gets older and its puffs bigger
  // (into the set Tr, only the puffs at lo < sg <= hi along the line)
  contrail(c, e, Tr = this.trail, lo = -Infinity, hi = Infinity) {
    const L = c.L, K = AIRWAY_SH.jet, A = SKY.A, D = SKY.D, v = L.v, nx = -L.dz, nz = L.dx, F = L.F;
    const hum = Wx.humid(c.x, c.z), life = 3 + (SKY.life - 3) * hum ** 1.5;
    const Wo = Wind.at(c.x, c.z), wx = Wo.x * (4 + 10 * Wo.s), wz = Wo.z * (4 + 10 * Wo.s);   // the wind up there: cells a second
    const ox = -F.dz * L.o, oz = F.dx * L.o, ey = K.ey / 4, ex = K.ex / 4;
    for (let b = 0; b < D.length; b++) {
      const a0 = A[b], a1 = Math.min(A[b + 1], life * 1.3); if (a0 >= a1) break;
      const d = D[b], k0 = Math.max(Math.ceil((c.s - a1 * v) / d), Math.floor(lo / d) + 1), k1 = Math.min(Math.floor((c.s - a0 * v) / d), Math.floor(hi / d));
      for (let k = k0; k <= k1; k++) {
        const sg = k * d, a = (c.s - sg) / v, hh = hash2(L.id, Math.round(sg / D[0]), 5531), lf = life * (.7 + .6 * hh); if (a > lf) continue;
        let sz = (3 + 7 * Math.sqrt(a)) * Math.min(1, (lf - a) / (.3 * life)), st = d;
        if (b < D.length - 1 && k & 1) { const f = clamp((A[b + 1] - a) / ((A[b + 1] - a0) * .3), 0, 1); sz *= f; st = d * (2 - f); }
        if (sz < .6) continue;
        const x = ox + L.dx * sg + wx * a, z = oz + L.dz * sg + wz * a, y = L.y + ey - .15 * a; if (this.hid(this.eye, x, y, z)) continue;   // behind a cloud
        const w = Math.max(sz, st * Math.abs(L.dx) * 1.1), dd = Math.max(sz, st * Math.abs(L.dz) * 1.1), h = sz * .8, C = this.tc, f = .95 + .05 * hh, r = C[0] * f, g = C[1] * f, bl = C[2] * f;
        const u = clamp(a / 2.5, 0, 1), sp = ex * (1 - u * u * (3 - 2 * u));   // the two engines' trails run together
        if (sp > sz * .35) for (const s of [1, -1]) Tr.box(x + nx * sp * s - w / 2, y - h / 2, z + nz * sp * s - dd / 2, w, h, dd, r, g, bl, MAT.glow);
        else Tr.box(x - w / 2, y - h / 2, z - dd / 2, w, h, dd, r, g, bl, MAT.glow);
      }
    }
  },
  // the far look of a type in an airline's colours: a set of boxes made once
  shape(ty, al) {
    const key = ty + al[0] + al[1]; let S = this.sh.get(key); if (S) return S;
    S = Motes(16, 64); S.begin(0, 0, 0); this.sh.set(key, S);
    const K = AIRWAY_SH[ty], v = 4, [tr, tg, tb] = hex2rgb(al[0]), [br, bg, bb] = hex2rgb(al[1]);
    const box = (x, y, z, w, h, d, r, g, b) => S.box(x / v, y / v, z / v, w / v, h / v, d / v, r, g, b, 0);
    // the fuselage: ten pieces from the tail (thin, swept up) to the nose (rounding off)
    for (let i = 0; i < 10; i++) {
      const t = (i + .5) / 10, f = t < .2 ? .45 + .55 * t / .2 : t > .85 ? 1 - .5 * ((t - .85) / .15) ** 1.5 : 1, cy = t < .2 ? K.b * (1 - f) * .8 : t > .85 ? -K.b * (1 - f) * .3 : 0;
      box(-K.a * f, cy - K.b * f, -K.L / 2 + i * K.L / 10, 2 * K.a * f, 2 * K.b * f, K.L / 10, 244, 241, 234);
    }
    box(-K.a - 1, -K.b * .1, -K.L * .3, 2 * K.a + 2, 7, K.L * .65, br, bg, bb);   // the airline's stripe
    // the wings (five pieces a side, narrowing and swept back), the tailplane, the fin in the airline's colour
    for (const sg of [1, -1]) {
      for (let i = 0; i < 5; i++) { const x0 = K.a * .6 + i * (K.span / 2 - K.a * .6) / 5, w = (K.span / 2 - K.a * .6) / 5, ch = K.wc * (1 - .55 * (i + .5) / 5), z = K.wz - K.sw * (x0 + w / 2) - ch / 2; box(sg > 0 ? x0 : -x0 - w, K.wy - 4, z, w, 8, ch, 226, 228, 232); }
      for (let i = 0; i < 3; i++) { const w = K.st / 3, x0 = i * w, ch = K.sc * (1 - .4 * (i + .5) / 3); box(sg > 0 ? x0 : -x0 - w, K.sty - 3, -K.L / 2 + 10 + .5 * x0 * K.sw * 2, w, 6, ch, 226, 228, 232); }
      box(sg * K.ex - K.er, K.ey - K.er, K.wz - K.sw * K.ex + K.ez - K.el, 2 * K.er, 2 * K.er, K.el, 201, 204, 210);   // the engines
      if (K.pr) box(sg * K.ex - K.pr, K.ey - K.pr, K.wz - K.sw * K.ex + K.ez, 2 * K.pr, 2 * K.pr, 2, 90, 92, 98);   // the propellers' blur
    }
    for (let i = 0; i < 3; i++) { const hgt = K.fin / 3, ch = K.fc * (1 - .45 * (i + .5) / 3); box(-3, K.b * .5 + i * hgt, -K.L / 2 + 6 + i * hgt * .7, 6, hgt, ch, tr, tg, tb); }
    return S;
  },
  // with the other moving things of a view
  draw(cam) {
    if (cam.sh) return; const P = this.pk; P[0] = cam.bx || 0; P[1] = cam.bz || 0; P[2] = cam.bk || 0; P[3] = cam.bw || 0; this.trail.draw(cam);
    const M = this.M, e = cam.eye, far = (cam.far || 3000) * .98;
    for (const c of this.on) {
      if (Math.hypot(c.x - e[0], c.y - e[1], c.z - e[2]) > far || cam.boxVisible && !cam.boxVisible(c.x - 80, c.y - 20, c.z - 80, c.x + 80, c.y + 40, c.z + 80) || this.hid(e, c.x, c.y, c.z)) continue;
      const S = this.shape(c.L.ty, c.al), cs = Math.cos(c.yaw) / 16, sn = Math.sin(c.yaw) / 16;
      M.fill(0); M[0] = cs; M[2] = -sn; M[5] = 1 / 16; M[8] = sn; M[10] = cs; M[12] = c.x; M[13] = c.y; M[14] = c.z; M[15] = 1;
      S.draw(cam, M);
    }
  },
  // where a point high up is seen: the little planet draws far things lower (Render.uni: cam.bk, cam.bw around cam.bx, cam.bz)
  seen(x, y, z) { const P = this.pk; if (!P[2]) return y; const d = Math.max(0, Math.hypot(x - P[0], z - P[1]) - P[3]); return y - d * d * P[2]; },
  // hidden behind a cloud from the eye e ([x, y, z])
  hid(e, x, y, z) { return Wx.hides(e[0], e[1], e[2], x, this.seen(x, y, z), z); },
  // a point of plane c's model (voxels, AIRWAY_SH: the middle at the origin) in the world
  pt(c, x, y, z) { const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), o = this.o; x /= 4; y /= 4; z /= 4; o[0] = c.x + cs * x + sn * z; o[1] = c.y + y; o[2] = c.z - sn * x + cs * z; return o; },
};
// the lights: red on the left wing tip, green on the right, white at the tail, the red beacon, the white strobes
const AIRWAY_B = { per: 1, ph: 0, on: .1, day: .6 };
Flare.on('airway', (F, cam) => {
  const B = AIRWAY_B;
  for (const c of Airway.on) {
    if (Airway.hid(cam.eye, c.x, c.y, c.z)) continue;
    const K = AIRWAY_SH[c.L.ty], tx = K.span / 2, tz = K.wz - K.sw * tx - K.wc * .25, ph = hash2(c.L.id, c.n, 77);
    let o = Airway.pt(c, tx, K.wy, tz); F.add(o[0], o[1], o[2], 2, .24, .16, 4);   // far up a lamp is a point: big and bright enough to be seen from the ground
    o = Airway.pt(c, -tx, K.wy, tz); F.add(o[0], o[1], o[2], .3, 2, .7, 4);
    o = Airway.pt(c, 0, K.b * .3, -K.L / 2); F.add(o[0], o[1], o[2], 1.6, 1.6, 1.5, 3);
    B.per = 1; B.on = .1; B.day = .6; B.ph = ph; o = Airway.pt(c, 0, -K.b, 0); F.add(o[0], o[1], o[2], 2, .2, .12, 5, B);
    B.per = 1.2; B.on = .05; B.day = .9;
    for (const s of [1, -1]) { o = Airway.pt(c, s * (tx + 2), K.wy, tz - 4); B.ph = ph; F.add(o[0], o[1], o[2], 2.4, 2.4, 2.5, 6, B); }
  }
});

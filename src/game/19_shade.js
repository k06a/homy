// ---------- Shade: the light of a lamp stops at the first body in its way ----------
// The moving lights (57_beam.js: head lights, brake lamps, beacons, torches, landing lights), the flame of a flamethrower and the beam of
// a saucer are added per texel by distance and cone. With nothing between them and the texel that is right; with a body between them the
// light used to go on as if the body were not there: the head lights of a car lit the car ahead on every side and the road beyond it.
// Here every body that is drawn as a mover tells its box, and a texel asks whether the straight way to the lamp is free.
//   A body    whatever is drawn through the one draw of the movers (Town.draw: people, vehicles and their units, trains, dogs, things
//             lying about; Fauna.draw: animals; Ufo.draw; PlazaLife.draw). Its box is the box of its model under the matrix it is drawn
//             with (Shade.rec, called beside drawInst), so the yaw, the tilt on a slope and the bank of a turn are in it, and no kind
//             has a rule of its own. A body whose middle is inside a larger one is part of it (a driver in a car, a crew on a deck).
//   A frame   Shade.begin(dt) at the start of the walk's frame; the movers' shadow pass (21_sun.js) draws every body before the views,
//             so their boxes are of this frame; a body it did not draw (shadows off, the classic light) is taken from the view of the
//             frame before, moved on by its last step. Shade.build() makes the list of the frame (B, 12 numbers a box, at most SHADE_N).
//   A lamp    Shade.pick(...) gives a lamp the SHADE_K boxes nearest to it that its light can reach; a box that holds the lamp (grown by
//             SHADE.own) is the body that carries it and never shades it. Beam packs the picks beside each light (two texels of uClL),
//             the boxes go into the same texture (three texels a box), Shade.X holds the picks of the flame and of the saucer's beam.
//   A texel   shade() of SHADE_GLSL (in FS_MAIN, 20_gl.js), and its twin Shade.hit for the tests: the segment from the texel to the lamp
//             against each picked box in the frame of the box (the slab test, Kay and Kajiya 1986; Majercik et al., JCGT 2018). A texel of
//             the body itself (inside its box, off its foot) is shaded by that body only when its face is turned away from the lamp:
//             a model is not its box, and a windscreen set back from the bumper must not be shaded by the air in front of it.
// Analytic occluders in place of a shadow map per light: Iwanicki, "Lighting Technology of The Last of Us" (SIGGRAPH 2013), where
// capsules stand for the characters; boxes fit the bodies of this world. Cost: nothing for a texel no lamp reaches, a few box tests
// for one in a beam that has bodies in it.
// Not here (yet): blocks (a moving light under the open sky lights only what is under it, see 57_beam.js), and the lamps that stand
// still (their light is the flood fill of the light volume, 35_light.js, which knows the blocks and not the bodies).
const SHADE_N = 255, SHADE_K = 8, SHADE_Q = 12;
// pad: how far outside its box a texel still counts as the body's own (cells); foot: the bottom slab of a box that is not its own
// (the ground under a car is shaded by it); skin: a way through a box shorter than this is no shadow; own: a lamp this near a box is
// carried by that body; step: a body that moved further than this in a frame was put there, not moved (no guess where it is now)
const SHADE = { pad: .15, foot: .15, skin: .05, own: 1, step: 4 };
const SHADE_GLSL = `
// does box bi stand between the texel sp (its normal wn) and the lamp at sp + d (19_shade.js; the twin of Shade.hit)
bool shadeHit(int bi, vec3 sp, vec3 wn, vec3 d){
  vec4 A = texelFetch(uClL, ivec2(6, bi), 0), X = texelFetch(uClL, ivec2(7, bi), 0), Y = texelFetch(uClL, ivec2(8, bi), 0);
  vec3 Z = cross(X.xyz, Y.xyz), h = vec3(A.w, X.w, Y.w), q = sp - A.xyz;
  vec3 o = vec3(dot(q, X.xyz), dot(q, Y.xyz), dot(q, Z)), v = vec3(dot(d, X.xyz), dot(d, Y.xyz), dot(d, Z));
  if (all(lessThan(abs(o), h + ${SHADE.pad.toFixed(3)})) && o.y > ${SHADE.foot.toFixed(3)} - h.y) return dot(wn, d) <= 0.;
  vec3 iv = 1./mix(v, vec3(1e-5), lessThan(abs(v), vec3(1e-5))), t1 = (-h - o)*iv, t2 = (h - o)*iv, a = min(t1, t2), b = max(t1, t2);
  float tn = max(max(a.x, a.y), max(a.z, 0.)), tf = min(min(b.x, b.y), min(b.z, 1.));
  return (tf - tn)*length(d) > ${SHADE.skin.toFixed(3)};
}
// how much of a lamp at sp + d reaches the texel past the boxes picked for it (O0, O1: up to ${SHADE_K} rows of boxes, -1 ends the list)
float shade(vec4 O0, vec4 O1, vec3 sp, vec3 wn, vec3 d){
  for (int i = 0; i < ${SHADE_K}; i++) { float f = i < 4 ? O0[i] : O1[i - 4]; if (f < 0.) break; if (shadeHit(int(f + .5), sp, wn, d)) return 0.; }
  return 1.;
}
`;
const Shade = {
  f: 0, n: 0, live: false, on: true, dt: 0, dt0: 0, cur: [], old: [], made: -1,
  B: new Float32Array(SHADE_N * SHADE_Q), R: new Float32Array(SHADE_N), X: new Float32Array(16).fill(-1), X0: new Float32Array(16).fill(-1),
  // the start of a frame of the walk (before the shadow maps): what was drawn in the last frame is what is known of the bodies so far
  begin(dt) { const o = this.old; this.old = this.cur; this.cur = o; o.length = 0; this.f++; this.dt0 = this.dt; this.dt = dt || 0; this.live = true; this.n = 0; this.X.fill(-1); },
  end() { this.live = false; },
  // a body is drawn with the matrix inst.M (a model of inst.it.model.size voxels): its box of this frame. Kept on the instance (sb: the
  // middle, the half sizes, two unit axes, and its last step; on `at` when many bodies share one instance), once a frame however
  // many views draw it
  rec(inst, at) {
    at = at || inst; if (!this.live || at.sf === this.f) return;
    const M = inst.M, s = inst.it.model.size, lx = Math.hypot(M[0], M[1], M[2]), ly = Math.hypot(M[4], M[5], M[6]), lz = Math.hypot(M[8], M[9], M[10]);
    if (!(lx > 0 && ly > 0 && lz > 0)) return;
    const hx = s[0] / 2, hy = s[1] / 2, hz = s[2] / 2, cx = M[12] + M[0] * hx + M[4] * hy + M[8] * hz, cy = M[13] + M[1] * hx + M[5] * hy + M[9] * hz, cz = M[14] + M[2] * hx + M[6] * hy + M[10] * hz;
    let b = at.sb; if (!b) { b = at.sb = new Float32Array(SHADE_Q + 3); at.sf = -9; }
    if (at.sf === this.f - 1) { b[12] = cx - b[0]; b[13] = cy - b[1]; b[14] = cz - b[2]; if (Math.abs(b[12]) + Math.abs(b[13]) + Math.abs(b[14]) > SHADE.step) b[12] = b[13] = b[14] = 0; }
    else b[12] = b[13] = b[14] = 0;
    b[0] = cx; b[1] = cy; b[2] = cz; b[3] = hx * lx; b[4] = M[0] / lx; b[5] = M[1] / lx; b[6] = M[2] / lx; b[7] = hy * ly; b[8] = M[4] / ly; b[9] = M[5] / ly; b[10] = M[6] / ly; b[11] = hz * lz;
    at.sf = this.f; this.cur.push(at);
  },
  // where a point is in the frame of box i: out[0..2] along its three axes from its middle
  loc(i, x, y, z, out) {
    const B = this.B, o = i * SHADE_Q, ax = B[o + 4], ay = B[o + 5], az = B[o + 6], ux = B[o + 8], uy = B[o + 9], uz = B[o + 10];
    out[0] = x * ax + y * ay + z * az; out[1] = x * ux + y * uy + z * uz; out[2] = x * (ay * uz - az * uy) + y * (az * ux - ax * uz) + z * (ax * uy - ay * ux); return out;
  },
  // the boxes of this frame (after the shadow pass, before the views): those drawn in this frame as they are, those known only from
  // the last frame moved on by their last step; a body inside a larger one is left out; when there are more than SHADE_N, the nearest
  // to the eye. Once a frame
  build(cam) {
    if (this.made === this.f) return this.n; this.made = this.f; this.n = 0; if (!this.on) return 0;
    const L = this._l || (this._l = []), k = this.dt0 > 0 ? Math.min(3, this.dt / this.dt0) : 0, f = this.f; L.length = 0;
    for (const i of this.cur) L.push(i); for (const i of this.old) if (i.sf === f - 1) L.push(i);
    if (L.length > SHADE_N && cam) { const e = cam.eye, d = i => (i.sb[0] - e[0]) ** 2 + (i.sb[1] - e[1]) ** 2 + (i.sb[2] - e[2]) ** 2; L.sort((a, b) => d(a) - d(b)); }
    const B = this.B, R = this.R, n = Math.min(SHADE_N, L.length), q = this._q || (this._q = [0, 0, 0]);
    for (let j = 0; j < n; j++) { const b = L[j].sb, o = j * SHADE_Q, m = L[j].sf === f ? 0 : k; for (let a = 0; a < SHADE_Q; a++) B[o + a] = b[a]; B[o] += b[12] * m; B[o + 1] += b[13] * m; B[o + 2] += b[14] * m; R[j] = Math.hypot(b[3], b[7], b[11]); }
    // a body whose middle is inside a larger body is part of it: it is taken out (the last box takes its row)
    let m = n;
    for (let j = 0; j < m; j++) {
      const o = j * SHADE_Q; let ins = false;
      for (let i = 0; i < m && !ins; i++) {
        const p = i * SHADE_Q; if (i === j || B[p + 3] * B[p + 7] * B[p + 11] <= B[o + 3] * B[o + 7] * B[o + 11]) continue; const dx = B[o] - B[p], dy = B[o + 1] - B[p + 1], dz = B[o + 2] - B[p + 2]; if (dx * dx + dy * dy + dz * dz > R[i] * R[i]) continue;
        this.loc(i, dx, dy, dz, q); ins = Math.abs(q[0]) < B[p + 3] && Math.abs(q[1]) < B[p + 7] && Math.abs(q[2]) < B[p + 11];
      }
      if (ins) { m--; const l = m * SHADE_Q; for (let a = 0; a < SHADE_Q; a++) B[o + a] = B[l + a]; R[j] = R[m]; j--; }
    }
    return this.n = m;
  },
  // the boxes a lamp may be shaded by: out[o .. o + SHADE_K) gets the rows of the nearest ones its light can reach, then -1.
  // The lamp is at (x, y, z) and reaches rg cells; (dx, dy, dz) and cs: where a beam shines and the cosine of half its cone (cs < -1.5:
  // a point light); ext: half the length of a pair or a bar of lamps round that middle
  pick(out, o, x, y, z, rg, dx, dy, dz, cs, ext) {
    const B = this.B, R = this.R, n = this.n, q = this._q || (this._q = [0, 0, 0]), D = this._d || (this._d = new Float32Array(SHADE_K)), K = SHADE_K; let c = 0;
    const tn = cs > .05 ? Math.sqrt(1 - cs * cs) / cs : -1;
    for (let i = 0; i < n; i++) {
      const p = i * SHADE_Q, vx = B[p] - x, vy = B[p + 1] - y, vz = B[p + 2] - z, r = R[i] + ext, d2 = vx * vx + vy * vy + vz * vz, lim = rg + r; if (d2 > lim * lim) continue;
      this.loc(i, -vx, -vy, -vz, q); if (Math.abs(q[0]) < B[p + 3] + SHADE.own && Math.abs(q[1]) < B[p + 7] + SHADE.own && Math.abs(q[2]) < B[p + 11] + SHADE.own) continue;   // the body that carries the lamp
      if (tn >= 0) { const al = vx * dx + vy * dy + vz * dz; if (al < -r || Math.sqrt(Math.max(0, d2 - al * al)) > Math.max(al, 0) * tn + r) continue; }   // out of the cone
      const d = Math.sqrt(d2) - R[i]; if (c === K) { if (D[K - 1] <= d) continue; } else c++;   // the nearest K, in order
      let j = c - 1; while (j > 0 && D[j - 1] > d) { D[j] = D[j - 1]; out[o + j] = out[o + j - 1]; j--; }
      D[j] = d; out[o + j] = i;
    }
    for (let j = c; j < K; j++) out[o + j] = -1; return c;
  },
  // the twin of shadeHit() in SHADE_GLSL: does box i stand between the texel at s (normal n) and the lamp at s + d
  hit(i, sx, sy, sz, nx, ny, nz, dx, dy, dz) {
    const B = this.B, p = i * SHADE_Q, o = this.loc(i, sx - B[p], sy - B[p + 1], sz - B[p + 2], this._o || (this._o = [0, 0, 0])), v = this.loc(i, dx, dy, dz, this._v || (this._v = [0, 0, 0]));
    const h0 = B[p + 3], h1 = B[p + 7], h2 = B[p + 11], P = SHADE.pad;
    if (Math.abs(o[0]) < h0 + P && Math.abs(o[1]) < h1 + P && Math.abs(o[2]) < h2 + P && o[1] > SHADE.foot - h1) return nx * dx + ny * dy + nz * dz <= 0;
    let tn = 0, tf = 1;
    for (let a = 0; a < 3; a++) { const h = a === 0 ? h0 : a === 1 ? h1 : h2, iv = 1 / (Math.abs(v[a]) < 1e-5 ? 1e-5 : v[a]), t1 = (-h - o[a]) * iv, t2 = (h - o[a]) * iv; tn = Math.max(tn, Math.min(t1, t2)); tf = Math.min(tf, Math.max(t1, t2)); }
    return (tf - tn) * Math.hypot(dx, dy, dz) > SHADE.skin;
  },
  // the twin of shade(): 1 — the lamp at s + d is seen from the texel past the boxes of a pick (out[o .. o + SHADE_K)), 0 — it is not
  lit(out, o, sx, sy, sz, nx, ny, nz, dx, dy, dz) { for (let j = 0; j < SHADE_K; j++) { const i = out[o + j]; if (i < 0) break; if (this.hit(i, sx, sy, sz, nx, ny, nz, dx, dy, dz)) return 0; } return 1; },
  // the lights that are not in Beam's list: the flame of a flamethrower (rows 0..7 of X) and the beam of a saucer (8..15), 20_gl.js
  extra(jet, bm) {
    this.X.fill(-1);
    if (jet) this.pick(this.X, 0, jet[0], jet[1], jet[2], jet[3], 0, 0, 0, -2, 0);
    if (bm) this.pick(this.X, 8, bm[0], bm[1], bm[2], 200, 0, -1, 0, -2, 0);
  },
};

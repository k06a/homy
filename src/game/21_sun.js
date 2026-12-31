// ---------- the sun, the moon and their shadows ----------
// Sky: where the sun and the moon stand for the time of day, what colour the direct light and the light of the sky have.
// Shadow: the shadow maps around the player, drawn from the light.
//   The still world (land, trees, houses, furniture) is kept in three maps, a hierarchy of squares with half-sides of 19 m, 77 m
//   and 320 m. They are not redrawn every frame: a map gets a new picture when the light or the player has moved enough,
//   piece by piece into a spare layer (a budget of triangles per frame), and is swapped in when complete. A nearer map holds only what stands
//   close by; what casts from further away is found in the next one. The farthest is drawn from the coarse far tiles of the land.
//   Whatever moves (people, cars, animals, door leaves, the player's own body) goes into a map of its own every frame.
//   A map answers only for its box (the square across the light, the range along it): outside it the next map is asked, past the last
//   one the light is the open sky of the light volume (shStill in 20_gl.js). The movers' map reaches ZM cells along the light; a
//   shadow in it keeps the size of its caster and pales as the caster covers less of the sun's disc (shMove).
//   Leaves let the light through in patches (see FS_SHADOW): the forest floor is dark with spots of sun on it.
// The beams of light in the air are added in the post pass (FS_POST marches through the two nearer maps).
const Sky = {
  E: null, N: null, N2: null,
  sun: SUN.slice(), moon: [-SUN[0], -SUN[1], -SUN[2]], L: SUN.slice(),
  dc: [0, 0, 0], amb: [0, 0, 0], disc: [1, .97, .8], ray: [0, 0, 0], dusk: 0, t: null,
  // the classic light (a menu switch): a fixed sun, no cast shadows and no beams, the picture as it was before the sun got its arc; cd — its brightness of the day
  classic: store.get('light', 1) === 0, cd: 1,
  init() {
    const n3 = v => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
    const E = this.E = n3([.94, 0, -.34]), orth = v => { const d = v[0] * E[0] + v[1] * E[1] + v[2] * E[2]; return n3([v[0] - E[0] * d, v[1] - E[1] * d, v[2] - E[2] * d]); };
    this.N = orth([.18, .86, .48]); this.N2 = orth([-.3, .8, .36]);   // the highest point of the sun's arc and of the moon's
    this.reset();
  },
  // menus, the house picker, the catalog: a fixed bright day
  reset() { this.t = null; this.cd = 1; this.sun = SUN.slice(); this.moon = [-SUN[0], -SUN[1], -SUN[2]]; this.light(); },
  // the clock of the walk: 0..DAY_S is the day (sunrise → sunset), DAY_S..CYC_S the night. A jump of the clock (the 🌙 / 🌞 button)
  // is not a cut: the sun runs across the sky to its new place in a second or two.
  tick(dt, dayT) {
    if (this.classic) { this.t = null; this.cd += ((dayT < DAY_S ? 1 : 0) - this.cd) * Math.min(1, dt * 1.5); this.light(); return; }
    if (this.t == null) this.t = dayT;
    else { let d = ((dayT - this.t) % CYC_S + CYC_S) % CYC_S; if (d > CYC_S / 2) d -= CYC_S; this.t = Math.abs(d) < 1 + 3 * dt * (Walk.tk || 1) ? dayT : ((this.t + d * Math.min(1, dt * 2.2)) % CYC_S + CYC_S) % CYC_S; }
    const t = this.t, E = this.E, a = t < DAY_S ? Math.PI * t / DAY_S : Math.PI * (1 + (t - DAY_S) / NIGHT_S), m = a + Math.PI;
    const put = (o, N, a) => { const c = Math.cos(a), s = Math.sin(a); o[0] = E[0] * c + N[0] * s; o[1] = E[1] * c + N[1] * s; o[2] = E[2] * c + N[2] * s; };
    put(this.sun, this.N, a); put(this.moon, this.N2, m);
    this.light();
  },
  light() {
    if (this.classic) {
      const d = Render.day = this.cd, K = [.2, .25, .42];
      for (let i = 0; i < 3; i++) { this.sun[i] = this.moon[i] = this.L[i] = SUN[i]; this.amb[i] = K[i] + (1 - K[i]) * d; this.dc[i] = this.ray[i] = 0; }
      this.dusk = 0; this.disc[0] = 1; this.disc[1] = .97; this.disc[2] = .8; return;
    }
    const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
    const sy = this.sun[1], my = this.moon[1], day = Render.day = ss(-.1, .12, sy), sI = ss(-.02, .08, sy), warm = ss(0, .45, sy), dc = this.dc, amb = this.amb, L = this.L;
    // the lower the sun, the redder; a low sun lights walls strongly and the ground weakly, so its strength grows a little to keep the ground readable
    const src = sI > 0 ? this.sun : this.moon, k = sI > 0 ? sI * .55 / (Math.max(sy, 0) * .6 + .34) : ss(0, .15, my) * .9;
    if (sI > 0) { dc[0] = k; dc[1] = k * mix(.5, .95, warm); dc[2] = k * mix(.2, .8, warm); } else { dc[0] = k * .1; dc[1] = k * .13; dc[2] = k * .21; }
    // shadows never get longer than at 10° above the horizon
    const y = Math.max(src[1], .17), h = Math.hypot(src[0], src[2]) || 1, q = Math.sqrt(1 - y * y) / h; L[0] = src[0] * q; L[1] = y; L[2] = src[2] * q;
    const hi = ss(0, .35, sy), D = [.46, .5, .6], K = [.44, .37, .46], Nt = [.15, .19, .33];
    for (let i = 0; i < 3; i++) amb[i] = mix(Nt[i], mix(K[i], D[i], hi), day);
    this.dusk = sI * (1 - warm);
    this.disc[0] = 1; this.disc[1] = mix(.62, .97, warm); this.disc[2] = mix(.3, .82, warm);
    const rk = .13 + .2 * this.dusk; this.ray[0] = dc[0] * rk; this.ray[1] = dc[1] * rk; this.ray[2] = dc[2] * rk;
  },
};

const FS_SHADOW = `#version 300 es
precision highp float;
in vec3 vWorld;
flat in vec3 vWN;
flat in float vMat;
uniform float uTime, uShow;   // uShow: the share of a body that is shown (71_vis.js): it casts that share of its shadow
float h3(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  // a crown is not a solid lump: whole cells of leaves let the light pass, in patches a few cells wide that slowly drift with the wind
  // (the near map is redrawn about twice a second, so the spots of light on the ground flicker)
  if (int(vMat + .5) == 14) { vec3 c = floor(vWorld - vWN*.5); if (n3(c*.31 + vec3(0., uTime, 0.)) > .5) discard; }
  if (uShow < 1. && h3(floor(vWorld*2.) + .5) > uShow) discard;   // a body that dissolves in or out: its shadow in half cells, as many of them as there is of the body
}`;
const PSH = compile(VS_MAIN.replace('gl_Position = uVP * w;', 'gl_Position = uVP * w; gl_Position.z = max(gl_Position.z, -1.);'), FS_SHADOW);   // whatever stands between the map and the light still casts

const Shadow = {
  R: [96, 384, 1600, 160], Z: [160, 640, 0], ZM: [1040, 400], zk: 1, BUD: 110000, size: 0, tex: null, def: null, fbo: [], cam: [], st: [],
  M: new Float32Array(64), P: new Float32Array(16), Lr: new Float32Array([0, 1, 2, 4]), Nr: new Float32Array(3),
  ok: false, last: 1, job: null, back: 3, views: [], nv: 0, on: true, tri: [0, 0],
  init() {
    const t = this.def = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.DEPTH_COMPONENT16, 1, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, new Uint16Array([65535]));
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    for (let i = 0; i < 2; i++) { const c = new Camera(); c.pl = new Float32Array(24); c.sh = true; c.P = new Float32Array(4); c.L = [0, 1, 0]; c.c = [0, 0, 0]; c.R = 1; this.cam.push(c); }   // [0] a still map being redrawn, [1] the movers
    // A still map is redrawn over several frames: the land offers its meshes in the same order every frame (Land.drawPass, drawFurn),
    // and each frame takes the next ones until its budget of triangles is spent. nq — quads of the mesh on offer.
    const c = this.cam[0]; c.di = c.from = c.done = c.spent = 0; c.bud = 1e9; c.more = false;
    c.take = function (nq) { const i = this.di++; if (i < this.from) return false; if (this.spent >= this.bud) { this.more = true; return false; } this.spent += nq * 2; this.done = i + 1; return true; };
    for (let i = 0; i < 3; i++) this.st.push({ ok: false, L: [0, 1, 0], c: [0, 0, 0], R: 1, t: 0, layer: i });
    for (let i = 0; i < 2; i++) this.views.push({ rect: [0, 0, 1, 1], e: [0, 0, 0], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], z: [0, 0], vp: new Float32Array(16) });
  },
  // layers: three still maps and a spare one (they change places), and the movers' map (always the fifth)
  alloc(size) {
    if (this.tex) { gl.deleteTexture(this.tex); for (const f of this.fbo) gl.deleteFramebuffer(f); }
    const t = this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.DEPTH_COMPONENT16, size, size, 5, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.fbo = [];
    for (let i = 0; i < 5; i++) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, t, 0, i); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); this.fbo.push(f); }
    this.size = size; this.off(); Mem.setTex('shadow', size * size * 10);
    if (typeof Wgpu !== 'undefined' && Wgpu.dev) Wgpu.shAlloc(size);
  },
  off() { this.ok = false; this.job = null; for (const s of this.st) s.ok = false; },
  // the light's own view of the square of side 2R around c: an orthographic camera looking down the light, moved in whole texels
  // (a shadow that slid by a fraction of a texel every frame would shimmer)
  fit(cam, i, L, c, R) {
    // (zk: the ranges made longer for a test, which compares the picture with one whose maps reach everything: tools/shade.test.mjs)
    // the range along the light. A still map: as far to the light as from it. The movers' map (i = 3): ZM[1] cells towards the light
    // and all the rest of 2·ZM[0] away from it, for the shadow of whoever flies must reach the land far below (shMove in 20_gl.js)
    const m = cam.vp, ZR = (i === 3 ? this.ZM[0] : R + 360) * this.zk, tx = 2 * R / this.size, zs = i === 3 ? ZR - this.ZM[1] : 0;
    let xx = L[2], xz = -L[0]; const xl = Math.hypot(xx, xz) || 1; xx /= xl; xz /= xl;            // X = up × L
    const yx = L[1] * xz, yy = L[2] * xx - L[0] * xz, yz = -L[1] * xx;                              // Y = L × X
    const cx = Math.round((c[0] * xx + c[2] * xz) / tx) * tx, cy = Math.round((c[0] * yx + c[1] * yy + c[2] * yz) / tx) * tx, cz = c[0] * L[0] + c[1] * L[1] + c[2] * L[2];
    m[0] = xx / R; m[1] = yx / R; m[2] = -L[0] / ZR; m[3] = 0; m[4] = 0; m[5] = yy / R; m[6] = -L[1] / ZR; m[7] = 0; m[8] = xz / R; m[9] = yz / R; m[10] = -L[2] / ZR; m[11] = 0;
    m[12] = -cx / R; m[13] = -cy / R; m[14] = (cz - zs) / ZR; m[15] = 1;
    cam.eye[0] = c[0]; cam.eye[1] = c[1]; cam.eye[2] = c[2]; cam.bk = 0; cam.coarse = i === 2;
    cam.L[0] = L[0]; cam.L[1] = L[1]; cam.L[2] = L[2]; cam.c[0] = c[0]; cam.c[1] = c[1]; cam.c[2] = c[2]; cam.R = R;
    cam.zn = this.Z[i] ? this.Z[i] / ZR : 1;   // how far towards the light casters are taken, in map depth units (the next, coarser map has whatever stands further)
    // for the receivers: half-side, depth range, depth bias, offset along the normal
    const P = cam.P; P[0] = R; P[1] = 2 * ZR; P[2] = (tx * .6 + .03) / (2 * ZR); P[3] = i ? tx * .9 : .1;
  },
  // the radius of the sun's disc as seen from a texel, D cells behind what shades it (the mirror of shMove in 20_gl.js)
  disc(D) { return D * SUN_TAN; },
  // the culling planes of the map: its square, and no further towards the light than the map takes casters
  planes(cam) {
    const m = cam.vp, pl = cam.pl, zn = cam.zn;
    for (let j = 0; j < 4; j++) { const w = m[j * 4 + 3], a = m[j * 4], b = m[j * 4 + 1], d = m[j * 4 + 2]; pl[j] = w + a; pl[4 + j] = w - a; pl[8 + j] = w + b; pl[12 + j] = w - b; pl[16 + j] = d + zn * w; pl[20 + j] = w - d; }
  },
  pass(cam, layer, i, casters, time) {
    if (typeof Wgpu !== 'undefined' && Wgpu.rec) {
      const t0 = Stats.tris;
      Wgpu.beginShadow(cam, layer, !cam.from, time);
      try { casters(cam, i); } finally { Wgpu.endShadow(); }
      this.tri[i === 3 ? 0 : 1] = Stats.tris - t0;
      return;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[layer]); gl.viewport(0, 0, this.size, this.size); if (!cam.from) gl.clear(gl.DEPTH_BUFFER_BIT);
    // the scene code talks to "the main program": for this pass that is the depth-only one
    const mp = PM.p, mu = PM.u, t0 = Stats.tris; PM.p = PSH.p; PM.u = PSH.u;
    try {
      const u = PSH.u; gl.useProgram(PSH.p);
      gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniformMatrix4fv(u.uModel, false, M_BLOCK); gl.uniform4f(u.uPlanet, 0, 0, 0, 0);
      gl.uniform4f(u.uWind, 0, 0, 0, 0); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uShow, 1);
      casters(cam, i);
    } finally { PM.p = mp; PM.u = mu; }
    this.tri[i === 3 ? 0 : 1] = Stats.tris - t0;
  },
  // Once per frame, before the views are drawn. c — the player's eye, far — how far the world is shown,
  // casters(cam, i) draws what casts: i = 0..2 — the still world for that map, 3 — the movers
  update(t, c, far, casters) {
    if (!this.on || Sky.classic) { this.off(); return; }
    const wg = typeof Wgpu !== 'undefined' && Wgpu.rec;
    // The size is chosen once and may only grow, and only well above the threshold: the quality number moves all the time, and a new
    // texture means every map is drawn anew while the light falls back to the plain one (the whole picture would blink at the threshold)
    const px = Quality.px(), big = !Mem.small();
    if (!this.size) this.alloc(big && px >= 360 ? 2048 : 1024);
    else if (big && this.size < 2048 && px >= 440) this.alloc(2048);   // five layers of 2048² take 40 MB: not on a device with little memory
    else if (wg && Wgpu.dev && Wgpu.shSize !== this.size) Wgpu.shAlloc(this.size);
    if (!wg) {
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.def); gl.activeTexture(gl.TEXTURE0);   // no program may read the maps while they are drawn
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clearDepth(1); gl.enable(gl.CULL_FACE);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.5, 4);
      gl.disable(gl.SCISSOR_TEST);
    }
    // --- the movers: every frame
    const cd = this.cam[1]; this.fit(cd, 3, Sky.L, c, this.R[3]); this.planes(cd); this.pass(cd, 4, 3, casters, 0);
    const L = Sky.L, st = this.st;
    this.M.set(cd.vp, 48); this.P.set(cd.P, 12);
    // --- the still world: on cold entry, draw cascades 0 & 1 (full 154m×154m house/yard/street, ~4ms) + clear cascade 2 so Frame 1 has crisp shadows in ~4ms!
    const coldInit = !this.job && !st[0].ok && !st[1].ok && !st[2].ok;
    if (coldInit) {
      const cam = this.cam[0];
      for (let i = 0; i < 2; i++) {
        this.fit(cam, i, L, c, this.R[i]); this.planes(cam);
        cam.di = cam.from = cam.done = cam.spent = 0; cam.bud = this.BUD * 2; cam.more = false;
        const s = st[i], b = s.layer; s.layer = this.back; this.back = b;
        this.pass(cam, s.layer, i, casters, i ? 0 : Wind.ph[0] * .12);
        this.M.set(cam.vp, i * 16); this.P.set(cam.P, i * 4);
        s.L[0] = cam.L[0]; s.L[1] = cam.L[1]; s.L[2] = cam.L[2];
        s.c[0] = cam.c[0]; s.c[1] = cam.c[1]; s.c[2] = cam.c[2];
        s.R = cam.R; s.t = t; s.ok = true;
        this.Lr[i] = s.layer; this.Nr[i] = .5 - .5 * cam.zn;
      }
      // Initialize far cascade 2 cleared (sunlit horizon) with s.t = -99 so it streams smoothly via BUD without stalling Frame 1
      {
        const i = 2, s = st[2];
        this.fit(cam, i, L, c, clamp(far + 64, 700, this.R[2])); this.planes(cam);
        if (wg) Wgpu.clearShadowLayer(s.layer);
        else { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[s.layer]); gl.viewport(0, 0, this.size, this.size); gl.clear(gl.DEPTH_BUFFER_BIT); }
        this.M.set(cam.vp, i * 16); this.P.set(cam.P, i * 4);
        s.L[0] = cam.L[0]; s.L[1] = cam.L[1]; s.L[2] = cam.L[2];
        s.c[0] = cam.c[0]; s.c[1] = cam.c[1]; s.c[2] = cam.c[2];
        s.R = cam.R; s.t = -99; s.ok = true;
        this.Lr[i] = s.layer; this.Nr[i] = .5 - .5 * cam.zn;
      }
      this.ok = true; this.last = 1; this.lastF = 1;
    } else {
      if (!this.job) {
        const stale = i => {
          const s = st[i]; if (!s.ok) return 3;
          const dot = s.L[0] * L[0] + s.L[1] * L[1] + s.L[2] * L[2]; if (dot < .9) return 3;
          return 1 - dot > [4e-6, 6e-5, 8e-4][i] || Math.hypot(s.c[0] - c[0], s.c[1] - c[1], s.c[2] - c[2]) > s.R * .09 ? 2 : t - s.t > [.4, 3, 9][i] ? 1 : 0;
        };
        const s = [stale(0), stale(1), stale(2)], fr = s[1] > s[2] ? 1 : s[2] > s[1] ? 2 : s[1] ? (this.lastF === 1 ? 2 : 1) : 0;
        const i = s[0] === 3 ? 0 : fr && s[fr] === 3 ? fr : s[0] && (this.last !== 0 || !fr) ? 0 : fr ? fr : -1;
        if (i >= 0) { this.last = i; if (i) this.lastF = i; const cam = this.cam[0]; this.job = { i, time: i ? 0 : Wind.ph[0] * .12 }; this.fit(cam, i, L, c, i === 2 ? clamp(far + 64, 700, this.R[2]) : this.R[i]); this.planes(cam); cam.from = cam.done = 0; cam.bud = s[i] === 3 ? 1e9 : this.BUD; }
      }
      const job = this.job;
      if (job) {
        const cam = this.cam[0], i = job.i; cam.di = 0; cam.spent = 0; cam.more = false;
        this.pass(cam, this.back, i, casters, job.time); cam.from = cam.done;
        if (!cam.more) {
          const s = st[i], b = s.layer; s.layer = this.back; this.back = b; this.M.set(cam.vp, i * 16); this.P.set(cam.P, i * 4);
          s.L[0] = cam.L[0]; s.L[1] = cam.L[1]; s.L[2] = cam.L[2]; s.c[0] = cam.c[0]; s.c[1] = cam.c[1]; s.c[2] = cam.c[2]; s.R = cam.R; s.t = t; s.ok = true;
          this.Lr[i] = s.layer; this.Nr[i] = .5 - .5 * cam.zn; this.ok = st[0].ok && st[1].ok && st[2].ok; this.job = null;
        }
      }
    }
    if (!wg) gl.disable(gl.POLYGON_OFFSET_FILL);
  },
  // the maps for a program that receives shadows (the main one, the post pass)
  bind(u, on) {
    const ok = on && this.ok;
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, ok ? this.tex : this.def); gl.uniform1i(u.uShT, 5); gl.activeTexture(gl.TEXTURE0);
    if (ok) { gl.uniformMatrix4fv(u.uShM, false, u.uShP ? this.M : this.M.subarray(0, 32)); gl.uniform4fv(u.uShL, this.Lr); if (u.uShP) { gl.uniform4fv(u.uShP, this.P); gl.uniform3fv(u.uShN, this.Nr); } }
    return ok;
  },
  // a view of the main picture (one per eye in VR): the post pass needs its rays to draw the beams of light
  view(cam) {
    if (this.nv > 1) return;
    const v = this.views[this.nv++], t = Math.tan(cam.fov / 2), sx = cam.sx || t * cam.aspect, sy = cam.sy || t, f = cam.sf || cam.f, c = Render.cur;
    for (let i = 0; i < 3; i++) { v.e[i] = cam.eye[i]; v.f[i] = f[i]; v.r[i] = cam.r[i] * sx; v.u[i] = cam.u[i] * sy; }
    v.rect[0] = c[0]; v.rect[1] = c[1]; v.rect[2] = c[2]; v.rect[3] = c[3]; v.z[0] = cam.p[10]; v.z[1] = cam.p[14]; v.vp.set(cam.vp);
  },
  // uniforms of the post pass
  post(u) {
    const n = this.ok && Sky.ray[0] + Sky.ray[1] + Sky.ray[2] > .004 && !Shaft.live ? this.nv : 0;
    this.bind(u, n > 0); gl.uniform4f(u.uRay, Sky.ray[0], Sky.ray[1], Sky.ray[2], n);
    if (!n) return;
    gl.uniform3fv(u.uRayL, Sky.L);
    for (let i = 0; i < n; i++) {
      const v = this.views[i], s = '[' + i + ']', U = PPOST.loc;
      gl.uniform4fv(U('uVw' + s), v.rect); gl.uniform3fv(U('uVE' + s), v.e); gl.uniform3fv(U('uVF' + s), v.f); gl.uniform3fv(U('uVR' + s), v.r); gl.uniform3fv(U('uVU' + s), v.u); gl.uniform2fv(U('uVZ' + s), v.z);
    }
  },
};
PPOST.locs = {}; PPOST.loc = n => PPOST.locs[n] || (PPOST.locs[n] = gl.getUniformLocation(PPOST.p, n));
Sky.init(); Shadow.init();

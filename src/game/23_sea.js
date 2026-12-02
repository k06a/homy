// ---------- the sea: real waves ----------
// The open sea is a swell made of a few wave trains, and every formula here is the textbook one (lengths in cells, 5 cells = 1 m):
//
// - Shape: the trochoidal (Gerstner) wave, the exact steep-wave solution: a water particle circles, x = a − s/k·sin θ, y = A·cos θ,
//   which gives a narrow peaked crest and a long flat trough. The game needs the height above a fixed column, so the profile is
//   inverted: θ' = θ + s·sin θ' is Kepler's equation, solved by two fixed-point steps; s = k·A is the steepness (0 — a sine,
//   1 — a cusp; the tallest stable wave, the Stokes limit, has H/λ = 1/7).
// - Speed: deep-water dispersion ω² = g·k: a long wave runs faster than a short one. Gravity is taken a third of the real one,
//   so a 40 m swell rolls majestically at 4.5 m/s, in step with the slow clock of the game.
// - Sets: two swells of close lengths beat against each other: several tall waves, then a lull (the groups travel at half the speed).
// - Wind sea: two short trains along the prevailing wind of the world; their height follows the wind of the moment (22_wind.js).
// - Shoaling: Green's law, the height grows as depth^(−1/4) when the bottom rises.
// - Breaking: McCowan's criterion, a wave cannot be taller than 0.78 of the depth. Where it hits that limit it leans forward,
//   its crest sharpens and it turns into white water; at the waterline nothing is left of it.
// - Shelter: the swell needs room. The mean depth over a few hundred cells around (a coarse mip level of the depth field) scales it,
//   so straits, harbours and the lee of rocks stay calm. Lakes and rivers are not the sea at all, and frozen sea (frozen() of 31_terrain.js) has no waves.
//
// The look stays voxel: the surface is a sheet of water columns, one per cell, each lifted by a whole number of cells above the
// still water (which keeps its own flat surface below, so there are never holes at the shore). Rings of coarser columns go further
// out (1, 2, 4, 8, 16 cells, switching where a cube shrinks to a few pixels, as the land does). Everything is computed in the vertex
// shader from the position alone: no mesh is ever rebuilt. The only data is the depth field: a 256×256 texture that scrolls with
// the player (a texel is 8 cells, filled from Terr.at by a time budget, nearest texels first).
// Sea.h(x, z) is the same formula in JS: surfers, boats and swimming animals sit exactly on the drawn surface.
const SEA_G = 16, SEA_TX = 8, SEA_TX2 = 32, SEA_RMAX = 7, SEA_FINE = 5, SEA_N = 256, SEA_NR = 64, SEA_IN = 900, SEA_OFF = .7, SEA_LEAN = -.9;
// wave trains: [direction offset (rad), length, height amplitude, steepness s, 0 — swell (towards the shore, −z) | 1 — wind sea]
const SEA_W = [[0, 112, 6, .72, 0], [.14, 90, 4.2, .68, 0], [-.32, 54, 1.6, .5, 0], [0, 31, .9, .5, 1], [.55, 17, .5, .45, 1]];

// Pass 1 (transform feedback, once per frame): the height of every column of every ring → a buffer. A column costs one evaluation,
// whatever the number of its vertices, of views (the two eyes of a headset, the screens with a neighbour's camera) and of faces.
const VS_SEAC = `#version 300 es
precision highp float;
layout(location=0) in vec2 aCell;
uniform vec4 uSeaP, uRing, uHole;
uniform vec4 uSeaK[5];
uniform float uSeaA[5];
uniform vec3 uSeaC;
uniform highp sampler2D uSeaT, uSeaT2;
uniform float uSeaF;   // 1 — this ring reads the coarse field (texels of ${SEA_TX2} cells, 4 times as far): the outer rings reach past the fine one
out vec4 oA, oB;   // oA: height above the still water (−1 — no column), still water level, the wave −1..1, how much it breaks; oB: slope x, z, colour band
const float SH[5] = float[5](${SEA_W.map(w => w[3].toFixed(3)).join(',')});
void main(){
  vec2 p = uRing.xy + (aCell + .5)*uRing.z;   // the middle of the column
  oA = vec4(-1., 0., 0., 0.); oB = vec4(0.); gl_Position = vec4(0., 0., 0., 1.);
  if (p.x > uHole.x && p.x < uHole.z && p.y > uHole.y && p.y < uHole.w) return;   // the finer ring draws here
  bool cf = uSeaF > .5; vec2 uv = p*uSeaP.z*(cf ? ${SEA_TX / SEA_TX2} : 1.);
  vec4 tx = cf ? textureLod(uSeaT2, uv, 0.) : textureLod(uSeaT, uv, 0.); float d = tx.r*63.75; if (d < .5) return;
  float e = (cf ? textureLod(uSeaT2, uv, 3.) : textureLod(uSeaT, uv, 5.)).r*63.75;   // the mean depth over 256 cells: open water or a sheltered bay
  float F = tx.b*smoothstep(2., 11., e)*(1. - smoothstep(uSeaP.y*.7, uSeaP.y*.94, max(abs(p.x - uSeaC.x), abs(p.y - uSeaC.y))));
  if (F < .01) return;
  float G = clamp(pow(42./d, .25), 1., 1.45), S = uSeaP.x*F*G, b = min(1., .39*d/(.6*S)), br = clamp((1. - b)*1.6, 0., 1.), M = F*G*b, n = 0.; vec2 g = vec2(0.);
  for (int i = 0; i < 5; i++) {
    vec4 w = uSeaK[i]; float th = dot(w.xy, p) + w.z + .35*sin(dot(vec2(-w.y, w.x), p)*.35 + float(i)*1.7), s = mix(SH[i], .93, br), ln = ${SEA_LEAN.toFixed(2)}*br;
    float a = th + s*sin(th + ln); a = th + s*sin(a + ln); n += w.w*uSeaA[i]*cos(a);
    g -= w.xy*(w.w*uSeaA[i]*sin(a)/max(.25, 1. - s*cos(a + ln)));   // the slope of the smooth surface: it lights the flat tops
  }
  float q = max(1., uRing.z*.25), h = floor(M*(n + ${SEA_OFF.toFixed(2)}*uSeaP.x)/q + .5)*q;   // 0 — a trough: the still water
  vec2 wu = (floor(uv*${SEA_N}.) + .5)/${SEA_N}.; float wl = floor((cf ? textureLod(uSeaT2, wu, 0.) : textureLod(uSeaT, wu, 0.)).g*255. + .5);
  oA = vec4(h, wl, n/uSeaP.x, br); oB = vec4(g*M, d <= 1. ? 0. : d <= 3. ? 1. : d <= 8. ? 2. : 3., 0.);
}`;
// Pass 2: a column is a top and its two sides turned to the eye, down to the still water
const VS_SEA = `#version 300 es
precision highp float;
layout(location=0) in vec2 aCell;
layout(location=1) in vec4 aA;
layout(location=2) in vec4 aB;
uniform mat4 uVP;
uniform vec4 uPlanet, uRing;
uniform vec3 uSeaCol[4], uEye;
out vec3 vPos, vWorld, vCol;
flat out vec3 vColF;
out vec2 vUV;
out float vAO;
flat out vec3 vN, vWN;
flat out float vMat, vRot, vSm;
flat out vec3 vSea;
flat out vec2 vSg;
const vec3 FO[5] = vec3[5](vec3(0,1,0), vec3(1,0,0), vec3(0,0,0), vec3(0,0,1), vec3(0,0,0));
const vec3 FU[5] = vec3[5](vec3(0,0,1), vec3(0,1,0), vec3(0,0,1), vec3(1,0,0), vec3(0,1,0));
const vec3 FV[5] = vec3[5](vec3(1,0,0), vec3(0,0,1), vec3(0,1,0), vec3(0,1,0), vec3(1,0,0));
const vec3 FN[5] = vec3[5](vec3(0,1,0), vec3(1,0,0), vec3(-1,0,0), vec3(0,0,1), vec3(0,0,-1));
const vec2 QC[4] = vec2[4](vec2(0,0), vec2(1,0), vec2(1,1), vec2(0,1));
void main(){
  gl_Position = vec4(0., 0., 2., 1.);
  if (aA.x < .5) return;   // a trough: the still water itself shows there, in the same tone (see FS_MAIN)
  int f = gl_VertexID/4; vec2 c0 = uRing.xy + aCell*uRing.z, qc = QC[gl_VertexID - f*4];
  if (f > 0) { f = f == 1 ? (uEye.x > c0.x ? 1 : 2) : (uEye.z > c0.y ? 3 : 4); }   // of the four sides only the two turned to the eye can be seen
  vec3 o = FO[f] + qc.x*FU[f] + qc.y*FV[f];
  vec3 w = vec3(c0.x + o.x*uRing.z, aA.y + o.y*aA.x, c0.y + o.z*uRing.z);
  vWorld = w; vPos = w; vN = FN[f]; vWN = vN; vMat = 9.; vSm = 0.; vAO = 1.; vUV = vec2(-1.);
  vCol = uSeaCol[int(aB.z + .5)]; vColF = vCol; vRot = 12. + aB.z; vSea = vec3(1., aA.zw); vSg = aB.xy;
  if (uPlanet.z > 0.) { float pd = max(0., length(w.xz - uPlanet.xy) - uPlanet.w); w.y -= pd*pd*uPlanet.z; }
  gl_Position = uVP*vec4(w, 1.);
}`;
const PSEA = compile(VS_SEA, FS_MAIN), PSEAC = compile(VS_SEAC, `#version 300 es
precision lowp float; out vec4 o; void main(){ o = vec4(0.); }`, ['oA', 'oB']);

const Sea = {
  w: null, tex: null, vao: null, data: new Uint8Array(SEA_N * SEA_N * 4), wx: new Int32Array(SEA_N * SEA_N), wz: new Int32Array(SEA_N * SEA_N), tx: SEA_TX, n: 0,
  // the coarse field: the same 256×256 texels, 4 times as big, for the outer rings (waves all the way out, coarser with distance)
  F2: { tex: null, data: new Uint8Array(SEA_N * SEA_N * 4), wx: new Int32Array(SEA_N * SEA_N), wz: new Int32Array(SEA_N * SEA_N), tx: SEA_TX2, cur: 0, ci: 1e9, ck: 1e9, dirty: false, upT: 0, n: 0 },
  m5: new Float32Array(64), order: null, cur: 0, ci: 1e9, ck: 1e9, dirty: false, upT: 0, nsea: 0, frame: -1, on: 1,
  cx: 0, cz: 0, R: 512, max: 0, nr: 5, cnr: 0, pc: false, fb: null, vaoC: null, ro: new Float32Array(10), K: new Float32Array(20), ra: new Float32Array(5), wv: [], sum: 1, sw: new Float32Array([0, -.03, 0, 1]), sw2: new Float32Array([0, -.037, 0, 1]), col: new Float32Array(12), state: 1, t: 0,
  // every world has its own sea: where the swell comes from, how heavy it is; the wind sea runs along the prevailing wind
  world(seed) {
    const s = seed | 0, a0 = (hash2(s, 81, 9) - .5) * .5, k0 = .8 + .45 * hash2(s, 82, 9); this.wv.length = 0;
    for (const [da, L, A, sh, wind] of SEA_W) {
      const k = TAU / L, a = wind ? hash2(s, 72, 9) * TAU + da : a0 + da, dx = wind ? Math.cos(a) : Math.sin(a), dz = wind ? Math.sin(a) : -Math.cos(a);
      this.wv.push({ kx: k * dx, kz: k * dz, om: Math.sqrt(SEA_G * k), A: A * (wind ? 1 : k0), sh, wind, ph: 0, a: 0 });
    }
    this.state = k0; this.clock(Render.time || 0);
  },
  // the phases and heights of the moment (once per frame)
  clock(t) {
    this.t = t; const K = this.K, wn = clamp(Wind.s, 0, 1.7), slow = .82 + .18 * Math.sin(t * .011 + this.state * 9);   // the swell breathes over minutes
    let sum = 0;
    this.wv.forEach((w, i) => { w.ph = -((w.om * t) % TAU); w.a = w.A * (w.wind ? .25 + wn * .9 : slow); sum += w.a; K[i * 4] = w.kx; K[i * 4 + 1] = w.kz; K[i * 4 + 2] = w.ph; K[i * 4 + 3] = w.a; });
    this.sum = sum || 1;
    const a = this.wv[0], b = this.wv[1]; if (a) { this.sw[0] = a.kx; this.sw[1] = a.kz; this.sw[2] = a.ph; this.sw2[0] = b.kx; this.sw2[1] = b.kz; this.sw2[2] = b.ph; }
  },
  bind(w) {
    if (this.w === w) return; this.w = w; this.cnr = 0; this.m5.fill(0); this.nsea = 0;
    for (const F of [this, this.F2]) { F.wx.fill(1e9); F.data.fill(0); F.ci = 1e9; F.n = 0; F.dirty = true; }
    this.world(w.seed);
    const B = w.B.sea; for (let i = 0; i < 4; i++) { this.col[i * 3] = w.pr[B[i]] / 255; this.col[i * 3 + 1] = w.pg[B[i]] / 255; this.col[i * 3 + 2] = w.pb[B[i]] / 255; }
  },
  // the depth field around (cx, cz): texels that scrolled into the window are sampled from the terrain, nearest first
  fill(F, cx, cz, ms) {
    const w = this.w, T = w.T, N = SEA_N, X = F.tx, ci = Math.floor(cx / X), ck = Math.floor(cz / X);
    if (!this.order) { const o = []; for (let k = -N / 2; k < N / 2; k++) for (let i = -N / 2; i < N / 2; i++) o.push([i, k, (i + .5) * (i + .5) + (k + .5) * (k + .5)]); o.sort((a, b) => a[2] - b[2]); this.order = new Int16Array(N * N * 2); o.forEach((e, j) => { this.order[j * 2] = e[0]; this.order[j * 2 + 1] = e[1]; }); }
    if (ci !== F.ci || ck !== F.ck) { F.ci = ci; F.ck = ck; F.cur = 0; }
    if (F.cur >= N * N) return;
    const t0 = now(), O = this.order, D = F.data, wx = F.wx, wz = F.wz, wl0 = WL, tq = T.q, Fe = T.fer; T.q = 0; let n = 0;
    for (; F.cur < N * N; F.cur++) {
      const j = F.cur * 2, i = ci + O[j], k = ck + O[j + 1], q = (k & (N - 1)) * N + (i & (N - 1));
      if (wx[q] === i && wz[q] === k) continue;
      if ((++n & 63) === 0 && now() - t0 > ms) break;
      const h = T.at((i + .5) * X, (k + .5) * X), was = D[q * 4], v = T.sea && !T.pool && !frozen(T.b, T.pool) ? clamp(Math.round((T.wl - h) * 4), 0, 255) : 0;
      wx[q] = i; wz[q] = k; D[q * 4] = v; D[q * 4 + 1] = clamp(T.wl, 0, 255);
      // the fairway of a ferry is sheltered water: its deck lies level with the quays and must stay dry
      const x = (i + .5) * X, z = (k + .5) * X; D[q * 4 + 2] = Fe && x > Math.min(Fe.xm, Fe.xi) - 90 && x < Math.max(Fe.xm, Fe.xi) + 90 ? 255 * clamp(.22 + (Math.abs(z - Fe.z) - 30) / 70, .22, 1) : 255; F.n += (v ? 1 : 0) - (was ? 1 : 0);
    }
    T.q = tq; WL = wl0; if (n) F.dirty = true; this.nsea = this.n + this.F2.n;
  },
  upload(F, t) {
    if (!F.dirty || (F.cur < SEA_N * SEA_N && t - F.upT < .25)) return;   // while the field is filling: four times a second is enough
    F.dirty = false; F.upT = t; const N = SEA_N, D = F.data, m = this.m5;
    if (F === this) { m.fill(0); for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) m[(k >> 5) * 8 + (i >> 5)] += D[(k * N + i) * 4];
      for (let i = 0; i < 64; i++) m[i] /= 1024 * 4; }   // the same box filter as the mip level 5 of the texture, in cells
    if (!F.tex) {
      F.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, F.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    } else gl.bindTexture(gl.TEXTURE_2D, F.tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, D); gl.generateMipmap(gl.TEXTURE_2D);
  },
  // bilinear samples of the field, as the texture gives them: the depth of the sea at a point and the mean depth far around it
  depth(x, z, ch = 0) {
    const N = SEA_N, M = N - 1, D = this.data, fx = x / SEA_TX - .5, fz = z / SEA_TX - .5, i = Math.floor(fx), k = Math.floor(fz), a = fx - i, b = fz - k;
    const g = (i, k) => D[((k & M) * N + (i & M)) * 4 + ch];
    return lerp(lerp(g(i, k), g(i + 1, k), a), lerp(g(i, k + 1), g(i + 1, k + 1), a), b) / (ch ? 255 : 4);
  },
  room(x, z) {
    const m = this.m5, S = SEA_TX * 32, fx = x / S - .5, fz = z / S - .5, i = Math.floor(fx), k = Math.floor(fz), a = fx - i, b = fz - k, g = (i, k) => m[(k & 7) * 8 + (i & 7)];
    return lerp(lerp(g(i, k), g(i + 1, k), a), lerp(g(i, k + 1), g(i + 1, k + 1), a), b);
  },
  // The height of the sea above its still level at (x, z), in cells: the same formula as VS_SEA, not rounded to whole cells.
  // out (optional): [0] — the wave −1..1, [1] — how much it breaks 0..1
  h(x, z, out) {
    if (out) out[0] = out[1] = 0;
    if (!this.nsea || !this.on) return 0;
    const d = this.depth(x, z); if (d < .5) return 0;
    const F = this.depth(x, z, 2) * sstep(2, 11, this.room(x, z)) * (1 - sstep(this.R * .7, this.R * .94, Math.max(Math.abs(x - this.cx), Math.abs(z - this.cz)))); if (F < .01) return 0;
    const G = clamp(Math.pow(42 / d, .25), 1, 1.45), S = this.sum * F * G, b = Math.min(1, .39 * d / (.6 * S)), br = clamp((1 - b) * 1.6, 0, 1), M = F * G * b, ln = SEA_LEAN * br; let n = 0;
    for (let i = 0; i < this.wv.length; i++) {
      const w = this.wv[i], th = w.kx * x + w.kz * z + w.ph + .35 * Math.sin((-w.kz * x + w.kx * z) * .35 + i * 1.7), s = lerp(w.sh, .93, br);
      let a = th + s * Math.sin(th + ln); a = th + s * Math.sin(a + ln); n += w.a * Math.cos(a);
    }
    if (out) { out[0] = n / this.sum; out[1] = br; }
    return Math.max(0, M * (n + SEA_OFF * this.sum));
  },
  // how far the drawn surface stands above the still water at (x, z): the column of the nearest ring, a whole number of cells
  lift(x, z) { const h = this.h(Math.floor(x) + .5, Math.floor(z) + .5); return Math.round(h); },
  // how much of the surface motion is left at a depth of d cells under it: the orbits of the water shrink as e^(−k·d), with k of the dominant swell
  fade(d) { const w = this.wv[0]; return w && d > 0 ? Math.exp(-Math.hypot(w.kx, w.kz) * d) : 1; },
  // the phase of the dominant swell in turns: a whole number at a crest, growing where the crest has not arrived yet
  row(x, z) { const w = this.wv[0]; return (w.kx * x + w.kz * z + w.ph + .35 * Math.sin((-w.kz * x + w.kx * z) * .35)) / TAU; },
  // once per frame: scroll the depth field (around the player, or around the lot on the start screen)
  tick(w, cx, cz, ms) {
    this.bind(w); this.clock(Render.time); this.cx = cx; this.cz = cz;
    // The rings reach as far as the view (up to 7 rings, 410 m): every wave stays visible, only coarser with distance. A ring of
    // columns twice as wide starts twice as far, so a column covers about the same number of pixels in every ring (as the far
    // levels of the land do); past the last ring a swell is smaller than a pixel on any screen.
    this.pc = !!(w.opt && w.opt.hole); { let r = 1; const v = w.fogR || Quality.view(); while (r < SEA_RMAX && (SEA_NR / 2 << (r - 1)) * .7 < v) r++; this.nr = Math.min(this.max || (navigator.webdriver && !this.pc ? 3 : SEA_RMAX), this.pc ? 5 : r); }
    this.R = SEA_NR / 2 << (this.nr - 1);
    // (an automated run draws with a software renderer, where every vertex is dear: three rings there, unless the recipe asks for more through Sea.max)
    if (!w.T.wS) return;
    this.fill(this, cx, cz, ms); this.upload(this, Render.time);
    if (this.cur >= SEA_N * SEA_N && this.nr > SEA_FINE) { this.fill(this.F2, cx, cz, ms / 2); this.upload(this.F2, Render.time); }   // the coarse field once the fine one is complete
    if (!this.F2.tex && this.nr > SEA_FINE) { this.nr = SEA_FINE; this.R = SEA_NR / 2 << (this.nr - 1); }   // the outer rings wait for their field
    if (this.tex && this.nsea && this.on) this.compute(); else this.cnr = 0;
  },
  // pass 1: the heights of the columns of all rings, once per frame
  compute() {
    const n = SEA_NR, N = n * n, nr = this.nr, u = PSEAC.u, cx = this.cx, cz = this.cz;
    if (!this.vao) {
      // nearest columns first: with the depth written, what lies behind is not drawn at all. The order is by square rings, so the
      // middle SEA_IN columns, which in an outer ring always lie under the finer ring, are the head of the list and are simply left out
      const o = []; for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) o.push([i, k, Math.max(Math.abs(i - n / 2 + .5), Math.abs(k - n / 2 + .5)) * 1e3 + Math.abs(i - n / 2 + .5) + Math.abs(k - n / 2 + .5)]); o.sort((a, b) => a[2] - b[2]);
      const a = new Uint8Array(N * 2); o.forEach((e, j) => { a[j * 2] = e[0]; a[j * 2 + 1] = e[1]; });
      const cells = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cells); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
      this.fb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.fb); gl.bufferData(gl.ARRAY_BUFFER, N * SEA_RMAX * 32, gl.DYNAMIC_COPY);
      this.vaoC = gl.createVertexArray(); gl.bindVertexArray(this.vaoC); gl.bindBuffer(gl.ARRAY_BUFFER, cells); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.UNSIGNED_BYTE, false, 2, 0);
      this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.UNSIGNED_BYTE, false, 2, 0); gl.vertexAttribDivisor(0, 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.fb); for (let i = 1; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11]), gl.STATIC_DRAW);
      gl.bindVertexArray(null); this.cells = cells;
    }
    gl.useProgram(PSEAC.p); gl.bindVertexArray(this.vaoC); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.uSeaT, 5);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.F2.tex || this.tex); gl.uniform1i(u.uSeaT2, 6); gl.activeTexture(gl.TEXTURE0);
    gl.uniform4fv(u.uSeaK, this.K); gl.uniform4f(u.uSeaP, this.sum, this.R, 1 / (SEA_TX * SEA_N), SEA_TX); gl.uniform3f(u.uSeaC, cx, cz, 0);
    gl.enable(gl.RASTERIZER_DISCARD);
    let hx0 = 0, hz0 = 0, hx1 = 0, hz1 = 0; const ro = this.ro;
    for (let r = 0, s = 1; r < nr; r++, s *= 2) {
      const ox = Math.round(cx / (2 * s)) * 2 * s - n / 2 * s, oz = Math.round(cz / (2 * s)) * 2 * s - n / 2 * s; ro[r * 2] = ox; ro[r * 2 + 1] = oz;
      for (let i = 0; i < 5; i++) this.ra[i] = clamp((SEA_W[i][1] / s - 1.2) / 1.8, 0, 1);   // a train shorter than two columns of this ring cannot be shown by it (at three it is whole)
      gl.uniform4f(u.uRing, ox, oz, s, 0); gl.uniform1f(u.uSeaF, r >= SEA_FINE && this.F2.tex ? 1 : 0); gl.uniform4f(u.uHole, hx0, hz0, hx1, hz1); gl.uniform1fv(u.uSeaA, this.ra);
      const i0 = r ? SEA_IN : 0;
      gl.bindBufferRange(gl.TRANSFORM_FEEDBACK_BUFFER, 0, this.fb, (r * N + i0) * 32, (N - i0) * 32);
      gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, i0, N - i0); gl.endTransformFeedback(); Stats.draws--; Stats.tris -= (N - i0) / 3;
      hx0 = ox; hz0 = oz; hx1 = ox + n * s; hz1 = oz + n * s;
    }
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); gl.disable(gl.RASTERIZER_DISCARD); gl.bindVertexArray(null); this.cnr = nr;
  },
  // pass 2: the sheet of waves; called first in the translucent pass of the land, with blending on
  draw(cam, w) {
    if (this.w !== w || !this.cnr || !this.nsea || !this.on) return;
    const o = Render.lo || {}, u = PSEA.u, n = SEA_NR, N = n * n;
    gl.useProgram(PSEA.p); Render.uni(u, cam, o);
    gl.uniform1i(u.uLight, 2); gl.uniform1f(u.uLMix, 0); gl.uniform3f(u.uLSize, 1, 1, 1); gl.uniform3f(u.uLOrg, 0, 0, 0); gl.uniform3fv(u.uSeaCol, this.col);
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.fb); gl.depthMask(true); gl.enable(gl.CULL_FACE);
    for (let r = 0, s = 1; r < this.cnr; r++, s *= 2) {
      const i0 = r ? SEA_IN : 0, b = (r * N + i0) * 32;
      if (r < 2) { gl.bindBuffer(gl.ARRAY_BUFFER, this.cells); gl.vertexAttribPointer(0, 2, gl.UNSIGNED_BYTE, false, 2, i0 * 2); gl.bindBuffer(gl.ARRAY_BUFFER, this.fb); }
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, b); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, b + 16);
      gl.uniform4f(u.uRing, this.ro[r * 2], this.ro[r * 2 + 1], s, 0);
      gl.drawElementsInstanced(gl.TRIANGLES, 18, gl.UNSIGNED_BYTE, 0, N - i0); Stats.draws++; Stats.tris += (N - i0) * 6;
    }
    gl.depthMask(false); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null); gl.useProgram(PM.p);
    if (o.clipY != null) gl.disable(gl.CULL_FACE);
  },
};

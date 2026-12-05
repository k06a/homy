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
const SEA_G = 16, SEA_TX = 8, SEA_TX2 = 32, SEA_RMAX = 7, SEA_FINE = 5, SEA_N = 256, SEA_B = 32, SEA_NR = 64, SEA_IN = 900, SEA_OFF = .7, SEA_LEAN = -.9;
// wave trains: [direction offset (rad), length, height amplitude, steepness s, 0 — swell (towards the shore, −z) | 1 — wind sea]
const SEA_W = [[0, 112, 6, .72, 0], [.14, 90, 4.2, .68, 0], [-.32, 54, 1.6, .5, 0], [0, 31, .9, .5, 1], [.55, 17, .5, .45, 1]];
// where water may show (Sea.cover): the mask window (cells), how high over the still water solids are looked for, how far (cells) a wave runs
// over a top; the run-up against a steep face, the swash up a beach (of the unbroken height), the speed (cells/s), the thinning (cells per cell) and the deepest sheet (cells) of what spills
const SEA_MN = 256, SEA_HM = 48, SEA_RU = 12, SEA_RUN = 1.35, SEA_SWASH = .5, SEA_SPV = 5, SEA_SPK = .35, SEA_SPH = 3;

// Pass 1 (transform feedback, once per frame): the height of every column of every ring → a buffer. A column costs one evaluation,
// whatever the number of its vertices, of views (the two eyes of a headset, the screens with a neighbour's camera) and of faces.
const VS_SEAC = `#version 300 es
precision highp float;
layout(location=0) in vec2 aCell;
uniform vec4 uSeaP, uRing, uHole, uSeaMW;
uniform vec4 uSeaK[5];
uniform float uSeaA[5];
uniform vec3 uSeaC;
uniform vec2 uSeaML;   // the still level the mask is measured from, 1 — the mask is there
uniform highp sampler2D uSeaT, uSeaT2;
uniform highp usampler2D uSeaM;
uniform float uSeaF;   // 1 — this ring reads the coarse field (texels of ${SEA_TX2} cells, 4 times as far): the outer rings reach past the fine one
out vec4 oA, oB;   // oA: height above the still water (−1 — no column), still water level, the wave −1..1, how much it breaks; oB: slope x, z, colour band, the foot of the column above the still water
const float SH[5] = float[5](${SEA_W.map(w => w[3].toFixed(3)).join(',')});
// The sea at p as it was tau seconds ago: x — the column, a whole number q of cells above the still water (−1: no sea here); y — the wave
// −1..1; z — how much it breaks; w — how tall the wave would stand if it did not break (the swash that runs up a beach). g — the slope,
// lv — the still level and the colour band.
vec4 seaAt(vec2 p, float tau, float q, out vec2 g, out vec2 lv){
  g = vec2(0.); lv = vec2(0.);
  bool cf = uSeaF > .5; vec2 uv = p*uSeaP.z*(cf ? ${SEA_TX / SEA_TX2} : 1.);
  vec4 tx = cf ? textureLod(uSeaT2, uv, 0.) : textureLod(uSeaT, uv, 0.); float d = tx.r*63.75; if (d < .5) return vec4(-1.);
  float e = (cf ? textureLod(uSeaT2, uv, 3.) : textureLod(uSeaT, uv, 5.)).r*63.75;   // the mean depth over 256 cells: open water or a sheltered bay
  float F = tx.b*smoothstep(2., 11., e)*(1. - smoothstep(uSeaP.y*.7, uSeaP.y*.94, max(abs(p.x - uSeaC.x), abs(p.y - uSeaC.y))));
  if (F < .01) return vec4(-1.);
  float G = clamp(pow(42./d, .25), 1., 1.45), S = uSeaP.x*F*G, b = min(1., .39*d/(.6*S)), br = clamp((1. - b)*1.6, 0., 1.), M = F*G*b, n = 0.;
  for (int i = 0; i < 5; i++) {
    vec4 w = uSeaK[i]; float th = dot(w.xy, p) + w.z + sqrt(${SEA_G}.*length(w.xy))*tau + .35*sin(dot(vec2(-w.y, w.x), p)*.35 + float(i)*1.7), s = mix(SH[i], .93, br), ln = ${SEA_LEAN.toFixed(2)}*br;
    float a = th + s*sin(th + ln); a = th + s*sin(a + ln); n += w.w*uSeaA[i]*cos(a);
    g -= w.xy*(w.w*uSeaA[i]*sin(a)/max(.25, 1. - s*cos(a + ln)));   // the slope of the smooth surface: it lights the flat tops
  }
  float u = n + ${SEA_OFF.toFixed(2)}*uSeaP.x;
  vec2 wu = (floor(uv*${SEA_N}.) + .5)/${SEA_N}.; float wl = floor((cf ? textureLod(uSeaT2, wu, 0.) : textureLod(uSeaT, wu, 0.)).g*255. + .5);
  g *= M; lv = vec2(wl, d <= 1. ? 0. : d <= 3. ? 1. : d <= 8. ? 2. : 3.);
  return vec4(floor(M*u/q + .5)*q, n/uSeaP.x, br, F*G*u);   // x 0 — a trough: the still water
}
// The level (over the still water) of the water a wave spills onto the top t of a solid at cell c, whose nearest open water is at c + o
// (the run-up of main below); -1: no wave there
float spillL(vec2 c, vec2 o, float t, out vec2 g2){
  float ds = length(o); vec2 lv2; vec4 Fr = seaAt(c + o, ds/${SEA_SPV}., 1., g2, lv2);
  if (Fr.x < 0.) return -1.;
  uvec4 fm = texelFetch(uSeaM, ivec2(mod(floor(c + o - round(o/ds)), ${SEA_MN}.)), 0);
  float cr = fm.r > 254u ? t : min(t, float(fm.g));   // the crest: the top of the edge the wave pours over
  return cr + min((mix(Fr.x*${SEA_RUN}, max(Fr.x, Fr.w*${SEA_SWASH}), Fr.z) - cr)*.667 - ds*${SEA_SPK}, ${SEA_SPH}.);
}
// Water cannot stand higher over a top than over a lower top beside it: it would run down there (a post or a rock on a flooded deck, the
// terraces of a rock). L, the level over the top t of cell c, is capped by its lower neighbours, and theirs by their own lower neighbours
// (two steps: GLSL has no recursion)
float spillN(vec2 c, float t, float L, bool deep){
  for (int j = 0; j < 4; j++) {
    if (L <= t) break;
    vec2 n = c + vec2(j == 0 ? 1. : j == 1 ? -1. : 0., j == 2 ? 1. : j == 3 ? -1. : 0.), gn;
    uvec4 m = texelFetch(uSeaM, ivec2(mod(floor(n), ${SEA_MN}.)), 0); float tn = float(m.g);
    if (m.r > 254u || tn > t - .5) continue;
    float Ln = tn;
    if (m.b > 0u && m.a != 32896u) {
      Ln = spillL(n, vec2(float(m.a >> 8u), float(m.a & 255u)) - 128., tn, gn);
      if (deep && Ln > tn) for (int i = 0; i < 4; i++) {
        vec2 k = n + vec2(i == 0 ? 1. : i == 1 ? -1. : 0., i == 2 ? 1. : i == 3 ? -1. : 0.), gk;
        uvec4 mk = texelFetch(uSeaM, ivec2(mod(floor(k), ${SEA_MN}.)), 0); float tk = float(mk.g);
        if (mk.r > 254u || tk > tn - .5) continue;
        Ln = min(Ln, mk.b > 0u && mk.a != 32896u ? max(tk, spillL(k, vec2(float(mk.a >> 8u), float(mk.a & 255u)) - 128., tk, gk)) : tk);
      }
    }
    L = min(L, max(tn, Ln));
  }
  return L;
}
void main(){
  vec2 p = uRing.xy + (aCell + .5)*uRing.z;   // the middle of the column
  oA = vec4(-1., 0., 0., 0.); oB = vec4(0.); gl_Position = vec4(0., 0., 0., 1.);
  if (p.x > uHole.x && p.x < uHole.z && p.y > uHole.y && p.y < uHole.w) return;   // the finer ring draws here
  float s = uRing.z, q = max(1., s*.25);
  // Where water may show (Sea.cover): the mask of the solids over the still water, a texel per cell. r — the lowest solid over the still
  // water (0: it stands in the surface itself: sand, rock, ice, a deck; 255: nothing), g — the top of that solid, b — the room over that
  // top up to the next solid (a rail, a roof), a — the way to the nearest open water (x + 128)·256 + z + 128. A wider column looks at all its
  // cells: it is as covered as the most covered one, water spilt over it lies on the highest top and stays under the lowest roof.
  float mb = 255., mt = -1., mr = 1e4; vec2 mo = vec2(0.), mc = p;
  if (uSeaML.y > .5 && s < 7.5 && p.x - s*.5 >= uSeaMW.x && p.y - s*.5 >= uSeaMW.y && p.x + s*.5 <= uSeaMW.z && p.y + s*.5 <= uSeaMW.w) {
    int k = int(s + .5);
    for (int j = 0; j < 16; j++) {
      if (j >= k*k) break;
      vec2 c = p - s*.5 + vec2(float(j % k), float(j / k)) + .5;
      uvec4 m = texelFetch(uSeaM, ivec2(mod(floor(c), ${SEA_MN}.)), 0);
      if (m.r > 254u) continue;
      float t = float(m.g); mt = max(mt, t); mr = min(mr, m.b > 254u || m.g > 254u ? 1e4 : t + float(m.b));
      if (float(m.r) < mb) { mb = float(m.r); mo = vec2(float(m.a >> 8u), float(m.a & 255u)) - 128.; mc = c; }
    }
  }
  vec2 g, lv; vec4 S = seaAt(p, 0., q, g, lv);
  if (mb > 254.5 || (S.x >= 0. && abs(lv.x - uSeaML.x) > .5)) {   // open water (or other water than the mask was measured for): the wave as it is
    if (S.x < 0.) return;
    oA = vec4(S.x, lv.x, S.y, S.z); oB = vec4(g, lv.y, 0.); return;
  }
  // A solid stands in this column. The water shows under it (a deck on stilts) and over its top, where the wave ran up its front and
  // spills over the edge; never through it. Run-up: against a steep face the wave is reflected and climbs higher than it stands
  // (${SEA_RUN}×), a breaking wave runs up a beach as a sheet of swash (${SEA_SWASH} of its unbroken height). Over the edge flows 2/3 of
  // the head above its crest (the critical depth over a weir), thinning by ${SEA_SPK} of a cell per cell as it spreads (a sheet, at most ${SEA_SPH} cells
  // over the crest). That is one level of water for the whole top: a post or a rock standing on it sticks out of it or is just awash, never
  // carries a pillar of its own; up a slope the sheet ends where the sand rises over it. The wave arrives
  // ${SEA_SPV} cells a second later the further it goes: it floods the top as the crest hits the front, then drains as the trough comes.
  float hu = S.x >= 0. ? min(S.x, floor(mb/q)*q) : 0., lay = 0.; vec2 g2 = vec2(0.);
  if (dot(mo, mo) > .5 && mt < 254.5 && mr > mt + .5) {
    float L = spillL(mc, mo, mt, g2);
    if (s < 1.5) L = spillN(mc, mt, L, true);
    lay = L - mt;
  }
  if (lay >= .5) oA = vec4(min(mr, mt + max(q, floor(lay/q + .5)*q)), uSeaML.x, .25, .45), oB = vec4(g2*.5, 1., mt);   // foaming water over the top
  else if (hu >= .5) oA = vec4(hu, lv.x, S.y, S.z), oB = vec4(g, lv.y, 0.);
}`;

// Pass 2: a column is a top and its two sides turned to the eye, down to its foot (the still water, or the top a wave spills over)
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
  vec3 w = vec3(c0.x + o.x*uRing.z, aA.y + aB.w + o.y*(aA.x - aB.w), c0.y + o.z*uRing.z);   // from its foot (the still water, or the top a wave spills over) up
  vWorld = w; vPos = w; vN = FN[f]; vWN = vN; vMat = 9.; vSm = 0.; vAO = 1.; vUV = vec2(-1.);
  vCol = uSeaCol[int(aB.z + .5)]; vColF = vCol; vRot = 12. + aB.z; vSea = vec3(1., aA.zw); vSg = aB.xy;
  if (uPlanet.z > 0.) { float pd = max(0., length(w.xz - uPlanet.xy) - uPlanet.w); w.y -= pd*pd*uPlanet.z; }
  gl_Position = uVP*vec4(w, 1.);
}`;
const PSEA = compile(VS_SEA, FS_MAIN), PSEAC = compile(VS_SEAC, `#version 300 es
precision lowp float; out vec4 o; void main(){ o = vec4(0.); }`, ['oA', 'oB']);

const Sea = {
  w: null, tex: null, vao: null, data: new Uint8Array(SEA_N * SEA_N * 4), wx: new Int32Array(SEA_N * SEA_N), wz: new Int32Array(SEA_N * SEA_N), tx: SEA_TX, n: 0, kind: 'sea', bx: null, bz: null, bo: null,
  // the coarse field: the same 256×256 texels, 4 times as big, for the outer rings (waves all the way out, coarser with distance)
  F2: { tex: null, data: new Uint8Array(SEA_N * SEA_N * 4), wx: new Int32Array(SEA_N * SEA_N), wz: new Int32Array(SEA_N * SEA_N), tx: SEA_TX2, kind: 'sea4', bx: null, bz: null, cur: 0, ci: 1e9, ck: 1e9, dirty: false, upT: 0, n: 0 },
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
    this.t = t; const K = this.K, wn = clamp(Wind.s0, 0, 1.7), slow = .82 + .18 * Math.sin(t * .011 + this.state * 9);   // the swell breathes over minutes
    let sum = 0;
    this.wv.forEach((w, i) => { w.ph = -((w.om * t) % TAU); w.a = w.A * (w.wind ? .25 + wn * .9 : slow); sum += w.a; K[i * 4] = w.kx; K[i * 4 + 1] = w.kz; K[i * 4 + 2] = w.ph; K[i * 4 + 3] = w.a; });
    this.sum = sum || 1;
    const a = this.wv[0], b = this.wv[1]; if (a) { this.sw[0] = a.kx; this.sw[1] = a.kz; this.sw[2] = a.ph; this.sw2[0] = b.kx; this.sw2[1] = b.kz; this.sw2[2] = b.ph; }
  },
  // The glowing sea: plankton blooms in some waters of a world, and there the water lights up at night where it is stirred
  // (FS_MAIN, uBio: the same field). bio: three phases from the seed and the strength.
  bio: new Float32Array(4),
  glow(w) { const s = w.seed | 0, B = this.bio; B[0] = hash2(s, 91, 9) * TAU; B[1] = hash2(s, 92, 9) * TAU; B[2] = hash2(s, 93, 9) * TAU; B[3] = w.T ? 1 : 0; },
  // how much the water blooms at a place, 0..1 (mirror of the shader)
  bloom(x, z) { const B = this.bio; if (!B[3]) return 0; return sstep(.3, .75, Math.sin(x * .0131 + B[0]) * Math.sin(z * .0117 + B[1]) + .6 * Math.sin((x + z) * .0079 + B[2]) * Math.sin((x - z) * .0093 + B[0] * 1.7)) * B[3]; },
  bind(w) {
    if (this.w === w) return; this.w = w; this.cnr = 0; this.m5.fill(0); this.nsea = 0;
    for (const F of [this, this.F2]) { F.wx.fill(1e9); if (F.bx) F.bx.fill(1e9); F.data.fill(0); F.ci = 1e9; F.n = 0; F.dirty = true; }
    const K = this.Mk; K.ml = -1; K.gl = -1; K.on = 0; K.bx.fill(1e9); K.col.fill(null);
    this.world(w.seed); this.glow(w);
    const B = w.B.sea; for (let i = 0; i < 4; i++) { this.col[i * 3] = w.pr[B[i]] / 255; this.col[i * 3 + 1] = w.pg[B[i]] / 255; this.col[i * 3 + 2] = w.pb[B[i]] / 255; }
  },
  // The field comes in blocks of SEA_B × SEA_B texels, each a fact of the seed (Facts, 32_land.js: 'sea' for the fine field, 'sea4' for
  // the coarse one) that a worker works out: a read of the ground of a place the page holds no land of plans a whole region there, so
  // the page never reads the ground for the sea inside a frame. A block that is not known yet is asked for and stays as it was.
  ord() { if (!this.order) { const N = SEA_N, o = []; for (let k = -N / 2; k < N / 2; k++) for (let i = -N / 2; i < N / 2; i++) o.push([i, k, (i + .5) * (i + .5) + (k + .5) * (k + .5)]); o.sort((a, b) => a[2] - b[2]);
    this.order = new Int16Array(N * N * 2); o.forEach((e, j) => { this.order[j * 2] = e[0]; this.order[j * 2 + 1] = e[1]; }); } return this.order; },
  bord() { if (!this.bo) { const n = SEA_N / SEA_B, o = []; for (let k = -n / 2; k < n / 2; k++) for (let i = -n / 2; i < n / 2; i++) o.push([i, k, (i + .5) * (i + .5) + (k + .5) * (k + .5)]); o.sort((a, b) => a[2] - b[2]); this.bo = o; } return this.bo; },
  // a block of the field as the seed has it: [depth in quarters of a cell, still level] a texel, or null where no texel of it is sea
  block(T, X, bi, bk) {
    const B = SEA_B, out = new Uint8Array(B * B * 2), wl0 = WL, tq = T.q; T.q = 0; let any = 0;
    for (let k = 0; k < B; k++) for (let i = 0; i < B; i++) {
      const h = T.at((bi * B + i + .5) * X, (bk * B + k + .5) * X), v = T.sea && !T.pool && !frozen(T.b, T.pool) ? clamp(Math.round((T.wl - h) * 4), 0, 255) : 0, j = (k * B + i) * 2;
      out[j] = v; out[j + 1] = clamp(T.wl, 0, 255); any |= v;
    }
    T.q = tq; WL = wl0; return any ? out : null;
  },
  // a block that came: into the window of the field
  take(F, bi, bk, r) {
    const N = SEA_N, B = SEA_B, X = F.tx, D = F.data, wx = F.wx, wz = F.wz, Fe = this.w.T.fer;
    for (let kk = 0; kk < B; kk++) for (let ii = 0; ii < B; ii++) {
      const i = bi * B + ii, k = bk * B + kk, q = (k & (N - 1)) * N + (i & (N - 1)), was = D[q * 4], j = (kk * B + ii) * 2, v = r ? r[j] : 0;
      wx[q] = i; wz[q] = k; D[q * 4] = v; D[q * 4 + 1] = r ? r[j + 1] : clamp(WL, 0, 255);
      // the fairway of a ferry is sheltered water: its deck lies level with the quays and must stay dry
      const x = (i + .5) * X, z = (k + .5) * X; D[q * 4 + 2] = Fe && x > Math.min(Fe.xm, Fe.xi) - 90 && x < Math.max(Fe.xm, Fe.xi) + 90 ? 255 * clamp(.22 + (Math.abs(z - Fe.z) - 30) / 70, .22, 1) : 255; F.n += (v ? 1 : 0) - (was ? 1 : 0);
    }
    F.dirty = true;
  },
  // the depth field around (cx, cz): the blocks that scrolled into the window are taken as they come, nearest first
  fill(F, cx, cz) {
    const w = this.w, N = SEA_N, B = SEA_B, M = N / B - 1, X = F.tx * B, ci = Math.floor(cx / X + .5), ck = Math.floor(cz / X + .5);
    if (ci !== F.ci || ck !== F.ck) { F.ci = ci; F.ck = ck; F.cur = 0; }
    if (F.cur >= N * N) return;
    if (!F.bx) { F.bx = new Int32Array((M + 1) * (M + 1)).fill(1e9); F.bz = new Int32Array((M + 1) * (M + 1)).fill(1e9); }
    let left = 0; Facts.begin();
    for (const o of this.bord()) {
      const bi = ci + o[0], bk = ck + o[1], q = (bk & M) * (M + 1) + (bi & M); if (F.bx[q] === bi && F.bz[q] === bk) continue;
      const r = Facts.get(F.kind, bi, bk, w); if (r === undefined) { left++; continue; }
      this.take(F, bi, bk, r); F.bx[q] = bi; F.bz[q] = bk; Facts.drop(F.kind, bi, bk, w);   // (the field keeps it: the fact itself is let go)
    }
    if (!left) F.cur = N * N; this.nsea = this.n + this.F2.n;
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
  // The sea at (x, z) as it was tau seconds ago, the same formula as VS_SEAC, not rounded to whole cells. out (optional): [0] — the
  // wave −1..1, [1] — how much it breaks 0..1, [2] — how tall it would stand unbroken, [3] — the still level there (−1: no sea)
  raw(x, z, tau, out) {
    if (out) { out[0] = out[1] = out[2] = 0; out[3] = -1; }
    if (!this.nsea || !this.on) return 0;
    const d = this.depth(x, z); if (d < .5) return 0;
    const F = this.depth(x, z, 2) * sstep(2, 11, this.room(x, z)) * (1 - sstep(this.R * .7, this.R * .94, Math.max(Math.abs(x - this.cx), Math.abs(z - this.cz)))); if (F < .01) return 0;
    const G = clamp(Math.pow(42 / d, .25), 1, 1.45), S = this.sum * F * G, b = Math.min(1, .39 * d / (.6 * S)), br = clamp((1 - b) * 1.6, 0, 1), M = F * G * b, ln = SEA_LEAN * br; let n = 0;
    for (let i = 0; i < this.wv.length; i++) {
      const w = this.wv[i], th = w.kx * x + w.kz * z + w.ph + w.om * tau + .35 * Math.sin((-w.kz * x + w.kx * z) * .35 + i * 1.7), s = lerp(w.sh, .93, br);
      let a = th + s * Math.sin(th + ln); a = th + s * Math.sin(a + ln); n += w.a * Math.cos(a);
    }
    const u = n + SEA_OFF * this.sum;
    if (out) { out[0] = n / this.sum; out[1] = br; out[2] = F * G * u; const D = this.data, q = ((Math.floor(z / SEA_TX) & (SEA_N - 1)) * SEA_N + (Math.floor(x / SEA_TX) & (SEA_N - 1))) * 4; out[3] = D[q + 1]; }
    return Math.max(0, M * u);
  },
  // The height of the sea above its still level at (x, z), in cells, where water may show: under a solid it stays below it (a deck on
  // stilts), on a solid that stands in the surface (sand, rock, ice) it is not there. out: as for raw
  h(x, z, out) {
    const o = out || this._o, v = this.raw(x, z, 0, o), m = this.cover(x, z);
    return !m || m[0] === 255 || o[3] !== this.Mk.gl ? v : Math.min(v, m[0]);
  },
  // the water a wave spills over the top of a solid at (x, z) (the run-up of VS_SEAC): [foot, top] above the still water, whole cells, or null
  spill(x, z) {
    const m = this.cover(x, z); if (!m || m[0] === 255 || m[1] === 255 || m[2] === 0 || m[3] === 32896) return null;
    const X = Math.floor(x), Z = Math.floor(z), t = m[1], top = m[2] === 255 ? 1e4 : t + m[2], a = m[3];
    const lay = this.spillN(X, Z, t, this.spillL(X, Z, a, t), 1) - t;
    return lay >= .5 ? [t, Math.min(top, t + Math.max(1, Math.round(lay)))] : null;
  },
  // not higher than over a lower top beside it, two steps deep (spillN of VS_SEAC)
  spillN(X, Z, t, L, deep) {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (L <= t) break;
      const n = this.cover(X + dx + .5, Z + dz + .5); if (!n || n[0] === 255 || n[1] > t - .5) continue;
      const tn = n[1], b = n[2], a = n[3]; let Ln = tn;
      if (b > 0 && a !== 32896) { Ln = this.spillL(X + dx, Z + dz, a, tn); if (deep && Ln > tn) Ln = this.spillN(X + dx, Z + dz, tn, Ln, 0); }
      L = Math.min(L, Math.max(tn, Ln));
    }
    return L;
  },
  // the level of the water spilt onto the top t of cell X, Z whose way to open water is a (the mask's packed offset): spillL of VS_SEAC
  spillL(X, Z, a, t) {
    const o = this._o, ox = (a >> 8) - 128, oz = (a & 255) - 128, ds = Math.hypot(ox, oz), f = Math.round(this.raw(X + .5 + ox, Z + .5 + oz, ds / SEA_SPV, o));
    if (o[3] < 0) return -1;
    const fm = this.cover(X + .5 + ox - Math.round(ox / ds), Z + .5 + oz - Math.round(oz / ds)), cr = !fm || fm[0] === 255 ? t : Math.min(t, fm[1]);   // the crest
    return cr + Math.min((lerp(f * SEA_RUN, Math.max(f, o[2] * SEA_SWASH), o[1]) - cr) * .667 - ds * SEA_SPK, SEA_SPH);
  },
  // how far the drawn surface stands above the still water at (x, z): the column of the nearest ring, a whole number of cells
  lift(x, z) { const h = this.h(Math.floor(x) + .5, Math.floor(z) + .5); return Math.round(h); },
  // how much of the surface motion is left at a depth of d cells under it: the orbits of the water shrink as e^(−k·d), with k of the dominant swell
  fade(d) { const w = this.wv[0]; return w && d > 0 ? Math.exp(-Math.hypot(w.kx, w.kz) * d) : 1; },
  // the phase of the dominant swell in turns: a whole number at a crest, growing where the crest has not arrived yet
  row(x, z) { const w = this.wv[0]; return (w.kx * x + w.kz * z + w.ph + .35 * Math.sin((-w.kz * x + w.kx * z) * .35)) / TAU; },
  // ---- where water may show ----
  // One rule for every water surface that moves (Sea; the same as a frozen sea, which has no waves at all): water shows only where the
  // column over the still water is open. A wave never rises through a solid voxel (a pier, a seawall, a rock, a boathouse, the sand of
  // a beach, ice), it runs up the front of it and spills over the top (VS_SEAC). The mask holds, for every cell of a 256×256 window around
  // the player, from the exact voxels of the loaded columns: [0] the lowest solid over the still water (0: in the surface itself; 255: none
  // within SEA_HM), [1] the top of that solid, [2] the room over that top up to the next solid (255: free), [3] the way to the nearest open
  // cell within SEA_RU, (x + 128)·256 + z + 128 (128·257: none).
  // Blocks of 16×16 cells follow their column (Land.set, clear, regen and meshChunk count its changes in col.sv), the way to open water is spread over the window
  // (a brushfire from the open cells, at most five times a second; a block just read goes to the GPU at once, Sea.msend). Cells the window has not
  // read yet are open, as before; the nearest blocks are read first, 1.5 ms a frame.
  Mk: { tex: null, data: new Uint16Array(SEA_MN * SEA_MN * 4), gd: new Uint16Array(SEA_MN * SEA_MN * 4), bx: new Int32Array(256).fill(1e9), bz: new Int32Array(256), col: new Array(256).fill(null), sv: new Int32Array(256),
    x0: 0, z0: 0, ml: -1, gx: 0, gz: 0, gl: -1, on: 0, ch: false, dtT: -9, ord: null, ox: new Int16Array(SEA_MN * SEA_MN), oz: new Int16Array(SEA_MN * SEA_MN), od: new Int32Array(SEA_MN * SEA_MN), n: 0, ms: 0 },
  _o: [0, 0, 0, -1], _m: [255, 255, 255, 32896], wash: 1,   // wash 0: the sheet as before, through every solid (for comparisons, as on)
  // the mask at (x, z) as the GPU has it: [lowest solid, its top, room over it, the way to open water], or null outside the window
  cover(x, z) {
    const K = this.Mk; if (!K.on || K.gl < 0 || !this.wash) return null; const X = Math.floor(x), Z = Math.floor(z);
    if (X < K.gx || Z < K.gz || X >= K.gx + SEA_MN || Z >= K.gz + SEA_MN) return null;
    const q = ((Z & (SEA_MN - 1)) * SEA_MN + (X & (SEA_MN - 1))) * 4, D = K.gd, m = this._m; m[0] = D[q]; m[1] = D[q + 1]; m[2] = D[q + 2]; m[3] = D[q + 3]; return m;
  },
  // an empty integer texture for the sampler while there is no mask (a float texture there is an error)
  mtex() { if (!this._mt) { this._mt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this._mt); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16UI, 1, 1, 0, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, new Uint16Array([255, 255, 255, 32896])); } return this._mt; },
  // the still level of the sea nearest to (cx, cz) in the depth field (−1: no sea near)
  level(cx, cz) {
    const N = SEA_N, O = this.ord(), D = this.data, ci = Math.floor(cx / SEA_TX), ck = Math.floor(cz / SEA_TX);
    for (let j = 0; j < 4096; j++) { const i = ci + O[j * 2], k = ck + O[j * 2 + 1], q = (k & (N - 1)) * N + (i & (N - 1)); if (this.wx[q] === i && this.wz[q] === k && D[q * 4]) return D[q * 4 + 1]; }
    return -1;
  },
  mopen(K, bx, bz) { const D = K.data; for (let z = bz * 16; z < bz * 16 + 16; z++) for (let x = bx * 16; x < bx * 16 + 16; x++) { const q = ((z & (SEA_MN - 1)) * SEA_MN + (x & (SEA_MN - 1))) * 4; D[q] = D[q + 1] = D[q + 2] = 255; D[q + 3] = 32896; } },
  // the solids of one column of 16×16 cells over the still level ml (a chunk of one block, air mostly, is passed in one step)
  mblock(w, c, ml) {
    const K = this.Mk, D = K.data, occ = c.occ, tr = w.transp, pl = w.plant, y0 = ml - 1, y1 = Math.min(LSY, ml + SEA_HM);
    // 0 — water (a water plant in the surface counts as water), 1 — air (a plant counts as air), 2 — a solid
    const kid = (id, y) => !id ? 1 : tr[id] === 2 ? 0 : pl[id] ? (y === y0 ? 0 : 1) : 2;
    const kind = (y, i) => { const id = w.cell(c, i, y); if (!id) { const o = occ && occ[y >> 4]; return o && o[(y & 15) << 8 | i] ? 2 : 1; } return kid(id, y); };
    // the first y from y on (below y1) that is solid (want 1) or not (want 0)
    const seek = (y, i, want) => { while (y < y1) { const cy = y >> 4, a = w.one(c, cy); if (a >= 0 && !(occ && occ[cy])) { if ((kid(a, -1) === 2) === !!want) return y; y = (cy + 1) << 4; continue; } if ((kind(y, i) === 2) === !!want) return y; y++; } return y1; };
    for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
      const i = lz << 4 | lx; let b = 255, t = 255, r = 255; const k0 = y0 < 0 ? 2 : kind(y0, i);
      if (k0 === 1) b = 0;   // no water under it: nothing rises there, and nothing is spilt into a dry pit
      else {
        let y = k0 === 2 ? y0 : seek(ml, i, 1); if (y < y1) b = Math.max(0, y - ml);
        if (b !== 255) { y = seek(y, i, 0); if (y < y1) { t = Math.max(0, y - ml); const y2 = seek(y, i, 1); if (y2 < y1) r = y2 - y; } }
      }
      const q = (((c.cz * 16 + lz) & (SEA_MN - 1)) * SEA_MN + ((c.cx * 16 + lx) & (SEA_MN - 1))) * 4; D[q] = Math.min(b, 255); D[q + 1] = Math.min(t, 255); D[q + 2] = Math.min(r, 255);
    }
  },
  // the way from every covered cell of the window to the nearest open one within SEA_RU: a brushfire from the open cells, every cell passes on
  // the open cell nearest to it (the work is the band of covered cells along open water, not the window)
  reach() {
    const K = this.Mk, N = SEA_MN, D = K.data, ox = K.ox, oz = K.oz, od = K.od, x0 = K.x0, z0 = K.z0, INF = 1e9, M = N - 1, R2 = SEA_RU * SEA_RU, Q = K.q || (K.q = []);
    const tq = (u, v) => ((((z0 + v) & M) * N) + ((x0 + u) & M)) * 4;
    for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) { const j = v * N + u; ox[j] = oz[j] = 0; od[j] = D[tq(u, v)] === 255 ? 0 : INF; }
    Q.length = 0;
    for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) { const j = v * N + u; if (od[j]) continue;
      for (let dv = -1; dv <= 1; dv++) for (let du = -1; du <= 1; du++) { const U = u + du, V = v + dv; if (U < 0 || V < 0 || U >= N || V >= N) continue; const n = V * N + U, d = du * du + dv * dv; if (d < od[n]) { od[n] = d; ox[n] = -du; oz[n] = -dv; Q.push(n); } } }
    for (let i = 0; i < Q.length; i++) {
      const j = Q[i], u = j % N, v = (j - u) / N;
      for (let dv = -1; dv <= 1; dv++) for (let du = -1; du <= 1; du++) { const U = u + du, V = v + dv; if ((!du && !dv) || U < 0 || V < 0 || U >= N || V >= N) continue;
        const n = V * N + U, a = ox[j] - du, b = oz[j] - dv, d = a * a + b * b; if (d < od[n] && d <= R2) { od[n] = d; ox[n] = a; oz[n] = b; Q.push(n); } }
    }
    for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) { const j = v * N + u, f = od[j] > 0 && od[j] <= R2; D[tq(u, v) + 3] = f ? (ox[j] + 128) * 256 + oz[j] + 128 : 32896; }
  },
  // one block of 16×16 cells to the GPU (and to the copy the JS mirror reads) right after it was read
  msend(bx, bz) {
    const K = this.Mk, D = K.data, G = K.gd, B = K.blk || (K.blk = new Uint16Array(16 * 16 * 4)), x0 = (bx * 16) & (SEA_MN - 1), z0 = (bz * 16) & (SEA_MN - 1);
    for (let z = 0; z < 16; z++) { const q = ((z0 + z) * SEA_MN + x0) * 4; B.set(D.subarray(q, q + 64), z * 64); G.set(D.subarray(q, q + 64), q); }
    gl.bindTexture(gl.TEXTURE_2D, K.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, z0, 16, 16, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, B);
  },
  // once per frame: the blocks of the window that are new or whose column changed, nearest first, within ms
  mask(w, cx, cz, ms) {
    const K = this.Mk, t0 = now(), ml = this.level(cx, cz);
    if (ml !== K.ml) { K.ml = ml; K.bx.fill(1e9); K.col.fill(null); K.on = 0; K.gl = -1; }
    if (ml < 0) return;
    if (!K.ord) { const o = []; for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) o.push([i, k, (i - 7.5) ** 2 + (k - 7.5) ** 2]); o.sort((a, b) => a[2] - b[2]); K.ord = o.map(e => [e[0], e[1]]); }
    const bx0 = (Math.floor(cx) >> 4) - 8, bz0 = (Math.floor(cz) >> 4) - 8; K.x0 = bx0 * 16; K.z0 = bz0 * 16; K.todo = 0;   // todo: loaded columns still to read
    for (const [i, k] of K.ord) {
      const bx = bx0 + i, bz = bz0 + k, s = (bz & 15) * 16 + (bx & 15);
      if (K.bx[s] !== bx || K.bz[s] !== bz) { this.mopen(K, bx, bz); K.bx[s] = bx; K.bz[s] = bz; K.col[s] = null; K.ch = true; }
      const c = w.cols.get(ckey(bx, bz));
      if (!c || !c.mesh) { if (K.col[s]) { this.mopen(K, bx, bz); K.col[s] = null; K.ch = true; } continue; }
      if (K.col[s] === c && K.sv[s] === (c.sv | 0)) continue;
      if (now() - t0 > ms) { K.todo++; continue; }
      this.mblock(w, c, ml); K.col[s] = c; K.sv[s] = c.sv | 0; K.ch = true; K.n++;
      if (K.tex && K.on && K.gl === ml && K.gx === K.x0 && K.gz === K.z0) this.msend(bx, bz);   // what is solid shows at once; the way to open water follows
    }
    if (K.ch && (Render.time - K.dtT > .2 || K.gx !== K.x0 || K.gz !== K.z0 || K.gl !== ml)) {   // the window moved: at once
      K.ch = false; K.dtT = Render.time; const t1 = now(); this.reach(); K.ms = now() - t1;
      K.gd.set(K.data); K.gx = K.x0; K.gz = K.z0; K.gl = ml; K.on = 1;
      if (!K.tex) { K.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, K.tex); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16UI, SEA_MN, SEA_MN); }
      else gl.bindTexture(gl.TEXTURE_2D, K.tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SEA_MN, SEA_MN, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, K.gd);
    }
  },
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
    this.fill(this, cx, cz); this.upload(this, Render.time);
    if (this.cur >= SEA_N * SEA_N && this.nr > SEA_FINE) { this.fill(this.F2, cx, cz); this.upload(this.F2, Render.time); }   // the coarse field once the fine one is complete
    if (!this.F2.tex && this.nr > SEA_FINE) { this.nr = SEA_FINE; this.R = SEA_NR / 2 << (this.nr - 1); }   // the outer rings wait for their field
    if (this.tex && this.nsea) this.mask(w, cx, cz, 1.5);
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
      gl.bindVertexArray(null); this.cells = cells; this.co = a;
    }
    gl.useProgram(PSEAC.p); gl.bindVertexArray(this.vaoC); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.uSeaT, 5);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.F2.tex || this.tex); gl.uniform1i(u.uSeaT2, 6);
    const K = this.Mk; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, K.tex || Sea.mtex()); gl.uniform1i(u.uSeaM, 7); gl.activeTexture(gl.TEXTURE0);
    gl.uniform4f(u.uSeaMW, K.gx, K.gz, K.gx + SEA_MN, K.gz + SEA_MN); gl.uniform2f(u.uSeaML, K.gl, K.on && K.tex && K.gl >= 0 && this.wash ? 1 : 0);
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
  // tests: the columns of ring r as the GPU made them in the last frame, [x0, z0, size, still level, foot, top] each (feet and tops above the still level)
  peek(r = 0) {
    if (!this.fb || r >= this.cnr) return []; const n = SEA_NR * SEA_NR, a = new Float32Array(n * 8), o = [], s = 1 << r, ox = this.ro[r * 2], oz = this.ro[r * 2 + 1];
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fb); gl.getBufferSubData(gl.ARRAY_BUFFER, r * n * 32, a); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    for (let j = r ? SEA_IN : 0; j < n; j++) if (a[j * 8] >= .5) o.push([ox + this.co[j * 2] * s, oz + this.co[j * 2 + 1] * s, s, a[j * 8 + 1], a[j * 8 + 7], a[j * 8]]);
    return o;
  },
  // pass 2: the sheet of waves; called first in the translucent pass of the land, with blending on
  draw(cam, w) {
    if (this.w !== w || !this.cnr || !this.nsea || !this.on) return;
    if (typeof Wgpu !== 'undefined' && Wgpu.rec) { Wgpu.drawSea(this, cam, w); return; }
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

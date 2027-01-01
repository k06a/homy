// ---------- grass as blades: from a cushion of moss to a field of rye ----------
// The world stays blocks; grass and every low plant is the one thing in it drawn as itself: thin curved blades, not cubes. The land keeps
// a plant as a stack of plant cells over its root (Land.gen, the trails of 79_grass.js, the fields of 79_farm.js change those cells and
// nothing here), and this file is the picture of such a stack, and of the turf on the bare grass between them:
//  - Blade.scan(L, col) reads a column of the land into records of 8 bytes, one a stack or a cell of turf: where, which kind, how tall, two
//    colours. A stack is as tall as its cells; the turf is as tall as its ground and its place say (Blade.turf): moss 3-7 cm, a mown lawn 6 cm,
//    a meadow from there up into its tussocks, steppe grass and sedge to over half a metre, standing rye 1.2 m.
//  - Blade.strip(L, P) takes the cells drawn here out of the padded copy the mesher reads, by the same rule (a plant with a root).
//  - VS_BLADE grows the blades of a record: no vertex is stored. A blade is an arc of constant curvature, so it keeps its length however far
//    the wind (waveAt, gustAt: the one wind, 19_gust.js) or a walker (uPart, 79_grass.js) lays it over, and its foot stays where it is.
//  - Far off a cell has fewer blades, each as much wider, and never thinner than a pixel, so a meadow neither thins out nor shimmers. The
//    number falls continuously with the distance: a blade shrinks away, none disappears in one frame.
// Built on: Wohllaib, Procedural Grass in Ghost of Tsushima (GDC 2021: blades grown in the vertex shader, wider and fewer with distance);
// Jahrmann & Wimmer, Responsive Real-Time Grass Rendering (I3D 2017: one curve a blade, pushed as a whole); Cook, Halstead, Planck & Ryu,
// Stochastic Simplification of Aggregate Detail (SIGGRAPH 2007: what is left out is made up for by the area of what stays).
// The light is that of the land: the main fragment shader with the material fixed (FS_BLADE), so weather, lamps and shadows are the same.
const BLADE = {
  up: 16,               // cells: the tallest stack read as one plant
  q: 20,                // steps of height in a cell (1 cm)
  R0: 90, R1: 26,       // how far the turf goes, cells: R0 + R1 · quality (a plant goes as far as the exact voxels)
  full: 26,             // cells from the eye within which a cell has all of its blades
  pow: 1.15,            // the number of blades falls as (full / distance)^pow
  dens: q => clamp(.5 + .1 * q, .5, 1),   // … and with the quality the device holds
  least: 1.6,           // blades of a cell of turf that stay at any distance
  seg: [[44, 3], [110, 2], [1e9, 1]],   // [distance, pieces of a blade]
  trod: .3,             // what stands of the turf where somebody has just walked
};
// A kind is a row: n blades a cell, w their width (cells), lean how far they part (radians at the tip), stiff the share of the length that
// stands straight, taper (1 a thin leaf, 4 a blunt one), hs where the head begins (share of the length, 1 none), hw the width of the head,
// jit how uneven the heights are, pet petals round the top of a single stem (0: the blades grow from the ground), pl their length (cells)
const BLADE_K = {
  turf:    { n: 13, w: .15, lean: .75, stiff: .1, taper: 1.3, hs: 1, hw: 0, jit: .55, pet: 0, pl: 0 },
  moss:    { n: 13, w: .2, lean: 1.1, stiff: 0, taper: 2, hs: 1, hw: 0, jit: .6, pet: 0, pl: 0 },
  tall:    { n: 9, w: .14, lean: .7, stiff: .25, taper: 1.2, hs: 1, hw: 0, jit: .45, pet: 0, pl: 0 },
  corn:    { n: 7, w: .055, lean: .22, stiff: .55, taper: 9, hs: .8, hw: .17, jit: .16, pet: 0, pl: 0 },
  reed:    { n: 4, w: .15, lean: .3, stiff: .5, taper: 1.6, hs: 1, hw: 0, jit: .3, pet: 0, pl: 0 },
  cattail: { n: 3, w: .1, lean: .16, stiff: .6, taper: 9, hs: .8, hw: .2, jit: .22, pet: 0, pl: 0 },
  stubble: { n: 7, w: .07, lean: .2, stiff: 1, taper: 9, hs: 1, hw: 0, jit: .3, pet: 0, pl: 0 },
  spike:   { n: 9, w: .07, lean: .55, stiff: .3, taper: 9, hs: .52, hw: .16, jit: .3, pet: 0, pl: 0 },
  flower:  { n: 7, w: .08, lean: .3, stiff: .5, taper: 9, hs: 1, hw: .3, jit: .2, pet: 6, pl: .42 },
  sun:     { n: 9, w: .16, lean: .1, stiff: .8, taper: 9, hs: 1, hw: .56, jit: .08, pet: 8, pl: 1.05 },
  glow:    { n: 7, w: .08, lean: .3, stiff: .5, taper: 9, hs: 1, hw: .3, jit: .2, pet: 6, pl: .4 },
};
const BLADE_ID = Object.fromEntries(Object.keys(BLADE_K).map((k, i) => [k, i]));
const _bkv = f => Object.values(BLADE_K).map(k => 'vec4(' + f(k).map(v => (+v).toFixed(3)).join(',') + ')').join(','), _bkn = Object.keys(BLADE_K).length;

const VS_BLADE = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in uvec2 aRec;   // x 5 · z 5 · y 9 · kind 4 · height 9: a number, or 256 and the level 3 of the leaf it stands on and the height 5 (Blade.scan) | the colour of the foot 565 · of the head 565
uniform mat4 uVP; uniform vec3 uEye; uniform vec4 uWind, uPlanet, uPart[8];
${WIND_GLSL}${SWAY_GLSL}uniform vec4 uOrg;   // xz: the corner of the group; z: pieces of a blade; w: blades drawn for a record
uniform vec4 uBl;    // x: the angle of a pixel (or its size, a map), y: how far the turf goes, z: 1 seen from above without perspective, w: density
uniform vec3 uSunB;  // where a sunflower looks
out vec3 vPos, vWorld, vCol; flat out vec3 vColF; out vec2 vUV; out float vAO;
flat out vec3 vN, vWN; flat out float vMat, vRot, vSm; flat out vec3 vSea; flat out vec2 vSg;
const vec4 K1[${_bkn}] = vec4[${_bkn}](${_bkv(k => [k.n, k.w, k.lean, k.stiff])});
const vec4 K2[${_bkn}] = vec4[${_bkn}](${_bkv(k => [k.taper, k.hs, k.hw, k.jit])});
const vec4 K3[${_bkn}] = vec4[${_bkn}](${_bkv(k => [k.pet, k.pl, 0, 0])});
vec3 c565(uint c){ return vec3(float(c >> 11u)/31., float((c >> 5u) & 63u)/63., float(c & 31u)/31.); }
// the point at the share t of a blade of the length L that leaves its foot at the angle a from the axis U and turns by b on its way, towards D:
// an arc of constant curvature after a straight part st, so its length is L whatever a and b are
vec3 arc(vec3 U, vec3 D, float L, float a, float b, float st, float t){
  float s = min(t, st), r = t - s, c = b/max(1. - st, .05), x = sin(a)*s, y = cos(a)*s;
  if (abs(c) < 1e-3) { x += sin(a)*r; y += cos(a)*r; } else { x += (cos(a) - cos(a + c*r))/c; y += (sin(a + c*r) - sin(a))/c; }
  return (D*x + U*y)*L;
}
void main(){
  uint p0 = aRec.x; int seg = int(uOrg.z + .5), sv = 2*seg + 3, bi = gl_VertexID/sv, j = clamp(gl_VertexID - bi*sv - 1, 0, 2*seg);
  int k = int((p0 >> 19) & 15u); vec4 A = K1[k], B = K2[k], P = K3[k];
  vec2 cell = vec2(float(p0 & 31u), float((p0 >> 5) & 31u)) + uOrg.xy; float y0 = float((p0 >> 10) & 511u), H = float(p0 >> 23)/${BLADE.q.toFixed(1)}, lf = 0.;
  if (p0 >> 31 > 0u) { lf = float((p0 >> 28) & 7u); H = float((p0 >> 23) & 31u)/4.; }   // on a leaf
  ivec2 ic = ivec2(cell); vec3 R = vec3(cell.x + .5, y0, cell.y + .5);
  // how many blades the cell has at this distance, and how much wider each is for those that are not there
  float d = uBl.z > .5 ? 1e3 : distance(R, uEye), dn = uBl.z > .5 ? 0. : clamp(pow(${BLADE.full.toFixed(1)}/max(d, 1.), ${BLADE.pow.toFixed(2)}), 0., 1.);
  bool turf = k < 2; float n = max(A.x*dn*uBl.w, turf ? ${BLADE.least.toFixed(1)} : P.x > 0. ? 3. : 2.); n = min(n, A.x);
  float live = clamp(n - float(bi), 0., 1.), far = 1.; if (turf) far = 1. - smoothstep(uBl.y*.7, uBl.y, d);
  gl_Position = vec4(2., 2., 2., 1.); vPos = vWorld = R; vCol = vColF = vec3(0.); vUV = vec2(0.); vAO = 1.; vN = vWN = vec3(0., 1., 0.); vMat = k == ${BLADE_ID.glow} ? 24. : 14.; vRot = vSm = 0.; vSea = vec3(0.); vSg = vec2(0.);
  if (live <= 0. || far <= 0. || float(bi) >= uOrg.w) return;
  float h1 = wvH(ic, bi*4 + 11), h2 = wvH(ic, bi*4 + 12), h3 = wvH(ic, bi*4 + 13), h4 = wvH(ic, 9), az = h1*6.2832;
  bool pet = P.x > 0. && bi > 0;
  // the foot: the blades of a cell stand spread over it (the R2 sequence from a start of the cell's own); a flower has one stem near the middle
  vec2 q = P.x > 0. ? vec2(.3) + .4*vec2(h4, wvH(ic, 10)) : fract(vec2(h4, wvH(ic, 10)) + float(bi)*vec2(.754878, .569840));
  if (turf) q = (q - .5)*1.4 + .5;   // turf grows a little over the edge of its cell, so two grounds meet in a ragged line, not in a square one
  vec3 F = vec3(cell.x + q.x, y0, cell.y + q.y);
  if (P.x > 0.) { h1 = wvH(ic, 11); h2 = wvH(ic, 12); h3 = wvH(ic, 13); az = h1*6.2832; }   // (every petal knows the stem it sits on)
  H *= (1. - B.w*h2)*far*(P.x > 0. ? 1. : live);
  // where it leans: its own way, the wind at its foot (the wave that runs over the field, the front that lays it down), whoever walks here
  vec2 own = vec2(cos(az), sin(az))*A.z*(.35 + .65*h3), T = vec2(0.); float sheen = 1.;
  if (uWind.z > 0.) {
    float wv = waveAt(F.xz), gf = gustAt(F.xz), fl = min(1., .25 + H*.35);
    T = (uWind.xy*(uWind.z*(${WAVE.lean} + ${WAVE.tilt}*wv)) + vec2(sin(F.z*.9 + h1*3. + uWind.w*5.3), sin(F.x*1.3 + h2*3. + uWind.w*4.7))*(.05*(uWind.z + gf)) + uGustF.xy*(gf*(.6 + .25*wv)))*fl*1.3;
    sheen = waveSheen(wv, uWind.z, gf);
  }
  if (uPart[0].w > 0.) {
    vec2 dir = vec2(0.); float ws = 0., ms = 0.;
    for (int i = 0; i < 8; i++) { vec4 W = uPart[i]; if (W.w <= 0.) break; vec2 e = F.xz - W.xz; float l = length(e);
      if (l < W.w && abs(y0 - W.y) < 1.5) { float kk = 1. - l/W.w, s = kk*(2. - kk); dir += e/max(l, .3)*s; ws += s; ms = max(ms, s); } }
    if (ws > 0.) { float al = length(dir/ws); if (al > .001) T += dir/(ws*al)*(1.35*ms); }
  }
  if (lf > 0. && uWind.z > 0.) F += leafSway(F, lf);
  vec2 L2 = own + T; float th = min(length(L2), 1.45); vec3 U = vec3(0., 1., 0.), D = th > 1e-4 ? vec3(L2.x, 0., L2.y)/length(L2) : vec3(1., 0., 0.);
  int r = j >> 1; float t = float(r)/float(seg), hs = B.y, a0 = .25*th, a1 = .75*th, st = A.w, len = H; float w = A.y;
  if (hs < 1. && r > 0) t = seg == 1 ? 1. : r == 1 ? (seg == 2 ? hs + (1. - hs)*.4 : hs) : r < seg ? hs + (1. - hs)*.45 : 1.;
  vec3 X; vec3 tan;
  if (pet) {   // a petal: a short blade from the top of the stem, out from the axis of the flower (up along the stem; a sunflower looks at the sun)
    vec3 top = F + arc(U, D, H, a0, a1, st, 1.), ax = k == ${BLADE_ID.sun} ? normalize(vec3(uSunB.x, .45, uSunB.z)) : normalize(U*cos(th) + D*sin(th));
    vec3 e1 = normalize(cross(ax, abs(ax.x) < .8 ? vec3(1., 0., 0.) : vec3(0., 0., 1.))), e2 = cross(ax, e1); float pa = (float(bi) + h1)*6.2832/P.x*(mod(P.x, 2.) < .5 ? 5. : 2.);
    // (in this order two that stay far off are not side by side)
    D = e1*cos(pa) + e2*sin(pa); U = ax; F = top; a0 = 1.05; a1 = .5; st = 0.; len = P.y*(.85 + .3*h3)*live*far; w = B.z*min(1.8, sqrt(P.x/max(n - 1., 1.)));
    X = F + arc(U, D, len, a0, a1, st, t); float an = a0 + a1*t; tan = D*sin(an) + U*cos(an);
    w *= t < .01 ? .35 : t > .99 ? 0. : 1.;
    vUV = vec2(t, .34);
  } else {
    X = F + arc(U, D, len, a0, a1, st, t); float an = a0 + a1*clamp((t - st)/max(1. - st, .05), 0., 1.); tan = D*sin(an) + U*cos(an);
    float fw = P.x > 0. ? 1. : min(A.x/n, 6.); fw = mix(1., fw, .85);   // what is not there is made up for by the width of what is
    w *= fw; float body = hs < 1. ? 1. : 1. - pow(t, B.x);
    if (hs < 1. && t > hs - .01) w = r == 1 && seg == 3 ? w : t > .99 ? 0. : B.z*fw; else w *= body;
    vUV = vec2(t, hs);
  }
  // across: its own flat side, turned half way to the eye, so a blade seen edge on does not vanish
  vec3 V = uBl.z > .5 ? vec3(0., 1., 0.) : normalize(uEye - X), s1 = cross(tan, V), s0 = cross(tan, vec3(cos(az*1.7 + float(bi)), 0., sin(az*1.7 + float(bi))));
  float l1 = length(s1), l0 = length(s0); s1 = l1 > .02 ? s1/l1 : vec3(1., 0., 0.); s0 = l0 > .05 ? s0/l0 : s1; if (dot(s0, s1) < 0.) s0 = -s0;
  vec3 S = normalize(mix(s0, s1, clamp(.5 + d*.012, 0., 1.)));
  float px = uBl.z > .5 ? uBl.x : uBl.x*d; if (w > 0.) w = max(w, min(px*1.1, w*5.));
  if (j < 2*seg) X += S*(w*((j & 1) == 0 ? -.5 : .5));
  X.y += .01; vWorld = X; vPos = X*4.; vRot = 0.;
  float v = .86 + .28*h2; vCol = c565(aRec.y >> 16)*v*sheen; vColF = c565(aRec.y & 65535u)*(pet ? .92 + .16*h3 : v*sheen);
  vAO = pet ? 1. : turf ? mix(.72, 1.08, t) : mix(.5, 1.08, smoothstep(0., .7, t));
  if (hs >= 1. && !pet && P.x > 0.) vColF = vCol;   // the stem of a flower has its own green to the top
  vSm = pet ? 1. : 0.;
  vec4 wp = vec4(X, 1.);
  if (uPlanet.z > 0.) { float pd = max(0., length(wp.xz - uPlanet.xy) - uPlanet.w), dr = pd*pd*uPlanet.z; wp.y -= dr; if (dr > 140.) return; }
  gl_Position = uVP*wp;
}`;
// The light is that of everything else: the main fragment shader (20_gl.js, FS_MAIN) with BLADE defined, which fixes the material and stands there
// for the colour. vUV: the share of the length and where the head begins; the colour goes from the foot to the tip, or is that of the head; a
// petal (vSm) has the middle of its flower at its foot, brown in a yellow or a dry one, and a glowing one breathes as the plankton does
const FS_BLADE = String(FS_MAIN).replace('#version 300 es', '#version 300 es\n#define BLADE ' + [
  'float hs = vUV.y; if (vSm < .5) c = hs < 1. ? (vUV.x > hs ? vColF : vCol) : mix(vCol, vColF, vUV.x*vUV.x);',
  'else c = vUV.x > hs ? vColF : vColF.r > vColF.g && vColF.g > vColF.r*.65 && vColF.b < vColF.g*.72 ? vec3(.42,.27,.13) : vec3(1.,.84,.3);',
  'if (vMat > 23.5 && vSm > .5) { float ph = h3(floor(vWorld/5.) + 2.); gw = .8 + .34*sin(uTime*(.5 + ph) + ph*40.); } vc = c;'].join(' '));

// The records of a group of columns on the card: np plants, then nf cells of turf, 8 bytes each. A mesh of the near land owns one (QMesh.tb)
class BladeBuf {
  constructor(d) {
    this.np = d.np; this.nf = d.nf; this.bytes = d.tbuf.byteLength; Mem.gpu += this.bytes; this.vbo = gl.createBuffer(); this.v = gl.createVertexArray();
    gl.bindVertexArray(this.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, d.tbuf, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
    if (typeof Wgpu !== 'undefined') Wgpu.took(this, d.tbuf); this._wver = 1;   // (the second renderer keeps its own copy on its card: 20_gl.js, RULE "A mesh is held once")
  }
  // the next draw starts at the record from
  bind(from) { gl.bindVertexArray(this.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.vertexAttribIPointer(0, 2, gl.UNSIGNED_INT, 8, from * 8); }
  read(off, len) { return cardBytes(this.vbo, off, len); }
  free() { if (this._wb) { Wgpu.gone(this._wb); this._wb = null; } gl.deleteVertexArray(this.v); gl.deleteBuffer(this.vbo); Mem.gpu -= this.bytes; }
  static pack(t) { return t ? { tbuf: t.read(0, t.bytes), np: t.np, nf: t.nf } : null; }
}

const Blade = {
  on: true, pg: null, tris: 0, _st: new Int16Array(256), _top: new Uint16Array(256), _bot: new Uint16Array(256), _brk: new Uint16Array(4096), _out: new Uint32Array(0),
  // are the plants drawn here: with either renderer (WebGPU grows the same blades, 23_blade_wgsl.js), so which one draws a frame changes nothing in the land
  live() { return this.on; },
  // ---- the cells drawn here leave the copy the mesher reads: every stack of plant cells with a root under it, and what touches one (the leaf of a
  // sunflower beside its stalk). A plant that hangs in the air by itself stays a cube. (No root within the copy: it is further down.) A glowing
  // flower on a pale stem (B.dot, the flesh of a mushroom) is one plant with it; with a cap right over it it is a part of the mushroom and
  // stays with it, stem and all. at: the corner of the copy in the land, for a stem that goes on over its top.
  // The copy is gone over once, layer by layer as it lies in memory, and only its plant cells are asked anything: the root of a cell is the
  // cell under it, or what was found of that one (_ok, a flag a column). A chunk of bare ground costs one look at each cell. ----
  _ok: new Uint8Array(324), _cut: [], _loose: [],
  strip(L, P, at) {
    const pl = L.plant, dot = L.B.dot, n = P.length, low = 324 * (PADB - 3); let i = 324 * (PADB - 1); while (i < n && !pl[P[i]] && P[i] !== dot) i++; if (i >= n) return 0;
    const over = o => { if (o < n && (o >= low || !at)) return P[o] || 0; if (!at) return 0; const c = (o % 324 + 324) % 324; return L.get(at[0] + c % 18, at[1] + Math.floor(o / 324), at[2] + (c / 18 | 0)); };
    const okc = this._ok, cut = this._cut, loose = this._loose; cut.length = loose.length = 0; let at0 = 0; const above = k => over(at0 + 324 * k);
    for (let o = 0; o < n; o++) {
      const id = P[o], stem = id === dot; if (!pl[id] && !stem) continue;
      const u = o - 324, c = o % 324, x = c % 18; let from = 0;
      if (o < low + 324 && (x < 1 || x > 16 || c < 18 || c > 305)) { if (o < low) continue; from = low; }   // (the rows deep under the chunk are copied for its own cells only: Land.meshChunk)
      let ok = u < from || P[u] === 65535; if (!ok) { const b = P[u]; ok = pl[b] || b === dot ? !!okc[c] : L.holds(b); }
      if (stem && !pl[id]) { at0 = o; if (!ok || !L.stem(0, 0, 0, above)) { okc[c] = L.holds(id) ? 1 : 0; continue; } }
      else if (L.pm[id] === MAT.biolum && L.holds(over(o + 324))) { okc[c] = 1; continue; }
      okc[c] = ok ? 1 : 0; if (ok) { P[o] = 65535; cut.push(o); } else loose.push(o);
    }
    let k = cut.length;
    for (const o of loose) { const x = o % 18, z = (o / 18 | 0) % 18; if (x && P[o - 1] === 65535 || x < 17 && P[o + 1] === 65535 || z && P[o - 18] === 65535 || z < 17 && P[o + 18] === 65535) { P[o] = 0; k++; } }
    // a cell under the level of a lake is water again, so the water round a stem has no shaft in it (Land.still; asked only in a layer that holds water)
    let ly = -1, wet = false; const cell = (x, y, z) => { const c = z * 18 + x, q = y * 324 + c; if (x < 0 || x > 17 || z < 0 || z > 17 || q < 0) return 0; if (q >= n) return over(q); const id = P[q]; return id === 65535 ? dot : id; };
    for (const o of cut) { const y = o / 324 | 0; if (y !== ly) { ly = y; wet = false; for (let q = y * 324, e = q + 324; q < e && !wet; q++) wet = L.transp[P[q]] === 2; } const c = o % 324, w = wet ? L.still(c % 18, y, c / 18 | 0, cell) : 0; P[o] = w; }
    return k;
  },
  // ---- the kind of a stack by its top and its foot, of a turf by its ground: worked out once for a block of the palette ----
  tabs(L) {
    let t = L._bk; if (t && t.n === L.pal.length) return t; const ff = L.ffx(), B = L.B, hx = id => L.pal[id] && L.pal[id][1];
    t = L._bk = { n: L.pal.length, top: new Uint8Array(L.pal.length), ground: new Uint8Array(L.pal.length) };
    const I = BLADE_ID, corn = new Set([ff.wheat, ff.ear, ff.rye, ff.rear]), dry = new Set(['#5a3d20', '#c2ab74']);   // (the head of a sunflower gone to seed, and one no bee has seen)
    for (let id = 1; id < t.n; id++) {
      const m = L.pm[id];
      if (L.plant[id]) t.top[id] = m === MAT.biolum ? I.glow : id === ff.sun || m === MAT.plain && dry.has(hx(id)) ? I.sun : id === B.cat ? I.cattail : id === ff.lavf || id === ff.lav ? I.spike : m === MAT.petal ? I.flower : corn.has(id) ? I.corn : id === B.reed ? I.reed : hx(id) === '#d6bb62' || hx(id) === '#6a4a26' ? I.stubble : I.tall;
      // the ground: 0 none, 1 lawn, 2 meadow, 3 the floor of a wood, 4 steppe, 5 marsh, 6 stubble, 7 a field
      else if (m === MAT.grass && !L.shp[id]) t.ground[id] = id === B.grass || id === B.tgrass || id === B.agrass || id === B.pgrass ? 2 : id === B.fgrass || id === ff.moss || id === B.myc ? 3 : id === B.sgrass ? 4 : id === B.wgrass ? 5 : hx(id) === '#c4a85e' ? 6 : ff.k.has(id) ? 7 : 1;
    }
    return t;
  },
  // how tall the turf of a ground is at (x, z), in cells, and which kind it is: [kind, height]. A pure function of the ground and the place
  _t: [0, 0],
  turf(L, g, x, z) {
    const o = this._t, s = L.seed, lot = L.lot; o[0] = BLADE_ID.turf; o[1] = 0;
    if (g === 2 && lot && x >= 0 && z >= 0 && x < lot.sx && z < lot.sz) g = 1;   // the lawn of the house is mown
    if (g === 1) o[1] = .3;
    else if (g === 2) { const mg = vnoise(x / 23, z / 23, s + 311) - .4, lo = vnoise(x / 61, z / 61, s + 1311), cl = vnoise(x / 5, z / 5, s + 1312); o[1] = .3 + .5 * lo + .55 * cl * lo + 2.3 * clamp(mg * 2.8, 0, 1) * (.35 + .65 * cl); }   // (the noise its tussocks grow by, Land.gen: it rises into them)
    else if (g === 3) { const a = vnoise(x / 9, z / 9, s + 1313); if (a < .62) { o[0] = BLADE_ID.moss; o[1] = .16 + .3 * a; } else o[1] = .35 + (a - .62) * 2.6; }
    else if (g === 4) o[1] = .5 + 2.2 * vnoise(x / 13, z / 13, s + 1314);
    else if (g === 5) o[1] = .7 + 2.4 * vnoise(x / 11, z / 11, s + 1315);
    else if (g === 6) { o[0] = BLADE_ID.stubble; o[1] = .7; }
    else if (g === 7) o[1] = .35;
    return o;
  },
  c565(L, id, k = 1) { const f = (v, m) => Math.min(m, Math.round(v * k * m / 255)); return f(L.pr[id], 31) << 11 | f(L.pg[id], 63) << 5 | f(L.pb[id], 31); },
  // ---- the records of a column of the land, kept with it until a chunk of it is meshed again (Land.meshChunk): { p: plants, t: turf }, pairs of words ----
  scan(L, col) {
    if (col.tf) return col.tf; const T = this.tabs(L), st = this._st, top = this._top, bot = this._bot, ch = Vox._ch(col), pl = L.plant, dot = L.B.dot, p = [], t = [], x0 = col.cx * 16, z0 = col.cz * 16, bx = (col.cx & 1) * 16, bz = (col.cz & 1) * 16;
    st.fill(0);   // the cell above: 0 air, -1 anything solid, -2 water, n a stack of n plant cells
    const layer = (y, at) => {
      for (let i = 0; i < 256; i++) {
        const id = at ? at[y << 8 & 0xf00 | i] : this._u, s = st[i];
        if (!id) { st[i] = 0; continue; }
        if (pl[id] || id === dot && s > 0 && (bot[i] === dot || L.pm[bot[i]] === MAT.biolum && L.stem(x0 + (i & 15), y, z0 + (i >> 4)))) {
          if (s > 0) st[i] = s + 1; else if (s === -1 && L.pm[id] === MAT.biolum) continue; else { st[i] = 1; top[i] = id; } bot[i] = id; continue;   // (a glow right under a cap is the mushroom's: strip)
        }
        st[i] = L.transp[id] === 2 ? -2 : -1; if (s < 0) continue; const x = i & 15, z = i >> 4, W = bx + x | bz + z << 5 | y + 1 << 10; let bare = !s;
        if (s > 0 && L.transp[id] !== 2) {
          const k = T.top[top[i]], h = Math.min(s, BLADE.up) - (s > 1 ? .1 : .25), ht = top[i] !== bot[i] || BLADE_K[Object.keys(BLADE_K)[k]].pet ? top[i] : bot[i];
          // a flower of a bush stands on a leaf, which bends: it is told how high that leaf is over what holds it (softLv) and goes with it (leafSway)
          let hb = Math.min(255, Math.round(h * BLADE.q)); if (L.soft[id]) { let u = 1; for (let b; u < LEAF_LV && y - u >= 0 && (!(b = L.get(x0 + x, y - u, z0 + z)) || L.soft[b]); u++); hb = 256 | u << 5 | Math.min(31, Math.round(h * 4)); }
          p.push((W | k << 19 | hb << 23) >>> 0, (this.c565(L, s === 1 && L.pm[top[i]] !== MAT.leaves ? L.B.stem : bot[i], s === 1 ? .86 : .8) << 16 | this.c565(L, ht, k === BLADE_ID.tall || k === BLADE_ID.reed ? 1.18 : 1)) >>> 0);
          bare = s < 3 || BLADE_K_PET[k];
        }
        let g = T.ground[id], tr = 1; const g0 = Grass.L === L ? Grass.tint.get(-id) : 0; if (g0) { g = T.ground[g0]; tr = BLADE.trod; }   // (just trodden: Grass.trod)
        if (!g || !bare || g === 7 && s > 0) continue;
        const o = this.turf(L, g, x0 + x, z0 + z); if (!(o[1] > 0)) continue;
        t.push((W | o[0] << 19 | Math.max(1, Math.min(255, Math.round(o[1] * tr * BLADE.q))) << 23) >>> 0, (this.c565(L, id, .96) << 16 | this.c565(L, id, 1.16)) >>> 0);
      }
    };
    for (let cy = LNCY - 1; cy >= 0; cy--) {
      if (col.bur >> cy & 1) { let i = 0; while (i < 256 && st[i] === -1) i++; if (i === 256) continue; }   // (rock under rock, Land.buried: nothing grows in it, and it is as solid under the next one)
      let a = Vox.brick(ch, cy); if (a === 0) { st.fill(0); continue; }
      if (typeof a === 'number') { if (a > 0) { this._u = a; layer(cy * 16 + 15, null); if (pl[a]) for (let y = 14; y >= 0; y--) layer(cy * 16 + y, null); continue; } a = Vox.cells(a, this._brk); }
      for (let y = 15; y >= 0; y--) layer(cy * 16 + y, a);
    }
    return col.tf = { p: Uint32Array.from(p), t: Uint32Array.from(t) };
  },
  // the records of a group (2 × 2 columns), the plants first: { tbuf, np, nf } for QMesh, or nothing
  group(L, gx, gz) {
    const cs = []; let np = 0, nf = 0;
    for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) { const c = L.cols.get(ckey(gx * 2 + i, gz * 2 + k)); if (c && c.mesh) { const r = this.scan(L, c); cs.push(r); np += r.p.length >> 1; nf += r.t.length >> 1; } }
    if (!np && !nf) return null; const b = new Uint32Array((np + nf) * 2); let o = 0;
    for (const r of cs) { b.set(r.p, o); o += r.p.length; } for (const r of cs) { b.set(r.t, o); o += r.t.length; }
    return { tbuf: b, np, nf };
  },
  // ---- the draw ----
  _og: [0, 0, 0, 0],   // uOrg: the corner of a group, pieces of a blade, blades of a record
  // the uniform of the ground (FS_MAIN uTurf): how far its own pattern gives way to the blades over it
  reach() { return BLADE.R0 + BLADE.R1 * Quality.cur(); },
  ground(cam) { return cam.ortho || !this.live() ? 0 : this.reach(); },
  // what the shader of a blade knows of the eye (uBl): the angle of a pixel (a map: its size), how far the turf goes, 1 for a map, the density
  _ln: [0, 0, 0, 0],
  lens(cam) {
    const o = this._ln, ort = !!cam.ortho, r = Render.cur;
    o[0] = ort ? Math.abs(2 / (cam.vp[0] || 1)) / Math.max(1, r[2]) || 1 : 2 * Math.tan((cam.fov || 1) / 2) / Math.max(1, r[3]); o[1] = this.reach(); o[2] = ort ? 1 : 0; o[3] = BLADE.dens(Quality.cur()); return o;
  },
  _sb: [0, 0, 0],
  sunB() { const S = Sky.sun, l = Math.hypot(S[0], S[2]) || 1, o = this._sb; o[0] = S[0] / l; o[2] = S[2] / l; return o; },   // where a sunflower looks
  draw(L, cam) {
    if (cam.sh || !this.live() || Render.ug || L.layer === 2) return;
    const GL = L._grpSync(), GB = L._grpBox, e = cam.eye, o = Render.lo || {}, ln = this.lens(cam), R = ln[1], ort = !!ln[2], dens = ln[3], px = ort ? ln[0] : 0, wg = typeof Wgpu !== 'undefined' && Wgpu.rec, org = this._og; let u = null, sg = 0; this.tris = 0;
    const list = this._l || (this._l = []); list.length = 0;
    for (let i = 0; i < GL.length; i++) {
      const g = GL[i], m = g.mesh; if (!m || !m.tb || !g._ds || g._ds[cam._fi | 0] !== cam._dv) continue;   // (drawn just now by Land.drawPass)
      const b = i * 6, dx = Math.max(GB[b] - e[0], 0, e[0] - GB[b + 3]), dz = Math.max(GB[b + 2] - e[2], 0, e[2] - GB[b + 5]), dy = Math.max(0, e[1] - GB[b + 4]); g._bd = ort ? 1e3 : Math.hypot(dx, dy, dz); list.push(g);
    }
    if (!list.length) return; list.sort((a, b) => a._bd - b._bd);   // the near ones first: what they hide is not shaded
    const oc = L._oc && L._of > -9;
    if (wg) { if (oc) Wgpu.setOwn(L, 0, L._oz, OWN_N * 8 - 32, OWN_N - 1); }   // (the scene is the one the land was just drawn in)
    else {
      if (!this.pg) this.pg = compile(VS_BLADE, FS_BLADE);
      u = this.pg.u; gl.useProgram(this.pg.p); Render.uni(u, cam, o); LightTex.bind(o.light, o.light ? 1 : 0, u);
      gl.uniform2f(u.uLodO, L.px, L.pz); if (oc) gl.uniform4f(u.uOwn, 0, L._oz, OWN_N * 8 - 32, OWN_N - 1);
      gl.uniform4fv(u.uBl, ln); gl.uniform3fv(u.uSunB, this.sunB()); gl.disable(gl.CULL_FACE);
    }
    for (const g of list) {
      const m = g.mesh.tb, d = g._bd, c = g._dc[cam._fi | 0], turf = ort ? px < .35 : d < R; if (ort && px > 1.2) continue;
      for (const s of BLADE.seg) if (d < s[0]) { sg = s[1]; break; }
      if (wg) Wgpu.setLod(0, c, 0, 0, 0); else gl.uniform2f(u.uLod, 0, c);
      const dn = Math.min(1, Math.pow(BLADE.full / Math.max(1, d), BLADE.pow)) * dens;
      const go = (from, n, max, least, s) => {   // n records from one on, with no more blades than any of them has at this distance
        if (!n) return; const nb = Math.min(max, Math.max(least, Math.ceil(max * dn))), nv = nb * (2 * s + 3);
        org[0] = g.x0; org[1] = g.z0; org[2] = s; org[3] = nb;
        if (wg) Wgpu.drawBlade(m, from, n, nv, org); else { gl.uniform4fv(u.uOrg, org); m.bind(from); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, nv, n); }
        Stats.draws++; Stats.tris += nb * (2 * s - 1) * n; this.tris += nb * (2 * s - 1) * n;
      };
      go(0, m.np, BLADE_N[1], 3, Math.max(2, sg)); if (turf) go(m.np, m.nf, BLADE_N[0], 2, sg);
    }
    if (wg) { Wgpu.setLod(0, 1e9, 0, 0, 0); if (oc) Wgpu.setOwn(null, 0, 0, 0, 0); return; }
    gl.bindVertexArray(null); gl.useProgram(PM.p); if (o.clipY == null) gl.enable(gl.CULL_FACE);
  },
};
const BLADE_K_PET = Object.values(BLADE_K).map(k => k.pet > 0), BLADE_N = [Math.max(BLADE_K.turf.n, BLADE_K.moss.n), Math.max(...Object.values(BLADE_K).map(k => k.n))];

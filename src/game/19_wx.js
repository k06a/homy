// ---------- the weather over a point, for whatever draws the world (the map itself: 25_wx.js) ----------
// Contract. The weather of a point of the world is one thing at every distance and for every way of drawing: the meshes of the
// near and far land, the sea, the ray of the far horizon and the sky all ask the same map through the functions below, and the light
// a cloud leaves is one formula (WXL, wxLit) for all of them. A shader that lights the world includes WX_GLSL and calls wxMap + wxLit;
// none keeps a weather term of its own, and none takes the weather over the eye for the weather of what it draws
// (docs/ARCHITECTURE.md "The weather of a point"; tools/wxfar.test.mjs reads the sources for it).
//   The map is a clipmap (Tanner et al. 1998; Losasso and Hoppe 2004): WX_LV square levels of WX_N texels around the eye, a texel
//   of level l being 2^l texels of level 0, in one array texture on unit WX_U. A coarser level holds the mean of the finer one
//   (25_wx.js, Wx.step), so a point changes its level without changing its weather. How many levels live follows from how far
//   the view reaches (Wx.levels): a phone with a short view pays for one or two.
//   uWxO: x levels alive, w on (the walk's own views only). uWxL[l]: xy the corner of level l from the eye (cells), z 1 / its side.
//   uWxE: x the rain over the eye (the haze the eye looks through), y how much of the rain is snow.
//   wxMap(p)  the weather over a point p (cells from the eye), smooth: r cloud, g rain, b thunder. Near the border of a level it
//             blends into the next one; past the last one there is no weather (the view does not reach there).
//   wxAt(p, id) the same by whole texels (the sky draws clouds as voxels): id tells the voxel.
//   wxLit(w)  what a cloud leaves of the light: x of the sky, y of the sun, z of the sky in the classic light.
//   wxWet, wxHaze  wet ground in the rain; the grey of the rain between the eye and a thing fd cells away.
// The numbers of the light live in WXL once: the GLSL is written from them and Wx.light (25_wx.js) is their twin for the game code.
const WX_N = 256, WX_LV = 5, WX_U = 15;
// The clouds as bodies (the sky draws them, Wx.cast is the twin for the game code). A cloud is columns of voxels over the texels of the
// map: the A channel of a texel holds how many voxels stand there (low 6 bits; a voxel is DH cells tall), and two hints for the ray,
// bit 7: there is a cloud in the 4 x 4 block of texels this one lies in, bit 6: in its 16 x 16 block. The base of every cloud is
// one level, H cells over the zero of the world (the condensation level; the land ends at 384), thin rims hang one voxel higher.
//   H base, DH height of a voxel, NT the tallest column, min: the least density (of 255) that is a cloud, rim: columns this short hang a voxel up,
//   fog: how far the eye sees inside a cloud (cells), sun: the steps towards the sun that shade a face (cells), k: how fast the cloud above dims it
const WXC = { H: 624, DH: 40, NT: 24, min: 26, rim: 2, fog: 40, sun: [60, 150, 330, 700], k: .42 };
const WXL = { c0: .1, c1: .55, sun: .88, sky: .2, th: .22, csky: .3, cth: .2, g0: .2, g1: .75, gc: .4, gr: .2, gs: .4, gloom: .25, wet: .16 };
const WX_GLSL = (() => { const f = v => v.toFixed(3), L = WXL; return `
uniform mediump sampler2DArray uWx; uniform vec4 uWxO; uniform vec3 uWxL[${WX_LV}]; uniform vec2 uWxE;
vec4 wxMap(vec2 p){
  if (uWxO.w <= 0.) return vec4(0.);
  vec4 a = vec4(0.); float left = 1.; int n = int(uWxO.x);
  for (int l = 0; l < ${WX_LV}; l++) { if (l >= n) break;
    vec2 q = (p - uWxL[l].xy)*uWxL[l].z, e = min(q, 1. - q); float k = clamp(min(e.x, e.y)*14., 0., 1.);
    if (k > 0.) { a += textureLod(uWx, vec3(q, float(l)), 0.)*(left*k); left *= 1. - k; if (left < .004) break; } }
  return a*min(uWxO.w, 1.); }
vec4 wxAt(vec2 p, out vec2 id){
  int n = int(uWxO.x); id = vec2(0.);
  for (int l = 0; l < ${WX_LV}; l++) { if (l >= n) break;
    vec2 q = (p - uWxL[l].xy)*uWxL[l].z*${WX_N}.; ivec2 i = ivec2(floor(q));
    if (i.x >= 0 && i.y >= 0 && i.x < ${WX_N} && i.y < ${WX_N}) { id = floor(q) + float(l)*131.; return texelFetch(uWx, ivec3(i, l), 0); } }
  return vec4(0.); }
float wxGloom(vec4 w){ return ${f(L.gc)}*smoothstep(${f(L.g0)}, ${f(L.g1)}, w.r) + ${f(L.gr)}*w.g + ${f(L.gs)}*w.b; }
vec3 wxLit(vec4 w){ float c = smoothstep(${f(L.c0)}, ${f(L.c1)}, w.r), g = 1. - ${f(L.gloom)}*wxGloom(w);
  return vec3((1. - ${f(L.sky)}*c - ${f(L.th)}*w.b)*g, 1. - ${f(L.sun)}*c, (1. - ${f(L.csky)}*c - ${f(L.cth)}*w.b)*g); }
vec3 wxWet(vec3 c, vec4 w, float open){ return c*(1. - ${f(L.wet)}*w.g*open*(1. - uWxE.y)); }
vec3 wxHaze(vec3 c, vec4 w, float fd, float open, float day){ return mix(c, mix(vec3(.08,.09,.14), vec3(.52,.57,.65), day), .8*(.5*w.g + .5*uWxE.x)*(1. - exp(-fd*.0035))*(.25 + .75*open)); }
`; })();
// ---------- the clouds as voxels, for the sky (20_gl.js FS_SKY). Wx.cast (25_wx.js) is the same walk in JS: tools/cloud.test.mjs ----------
// The ray crosses the map texel by texel (Amanatides and Woo 1987, here without a state: the texel under the ray tells its own
// borders, so the ray changes the level of the clipmap on its way and skips clear blocks by their hints) and meets the first
// column of voxels: through a side, the top or the base. The little planet (Render.uni: far land is drawn lower) bends the layer
// the same way: wxY is the height of the ray over the eye in the unbent world.
//   uWxC: x the base of the clouds over the eye (cells), y the steps a ray may take (0: no clouds), z, w the little planet (its k, its flat radius)
//   uWxF: the forward of the camera, uWxZ: the two numbers of its depth (p[10], p[14]); uWxH (FS_SKY): z how far the map reaches
//   uWxI[l]: the corner of level l in its own texels, in the frame of the clouds (mod 1024): a voxel keeps its name when the level is made anew
const WX_CLOUD_GLSL = (() => { const C = WXC, f = v => v.toFixed(1); return `
uniform vec4 uWxC; uniform vec3 uWxF; uniform vec2 uWxZ, uWxI[${WX_LV}];
float wxY(float t, float dy, float h){ float e = max(0., h*t - uWxC.w); return dy*t + uWxC.z*e*e; }
// the first t after t0 at which the ray is Y over the eye (1e9: never). wxY is convex: a line, then a parabola
float wxRoot(float Y, float t0, float dy, float h){
  float k = uWxC.z, tb = k > 0. && h > 1e-6 ? uWxC.w/h : 1e9;
  if (t0 < tb && abs(dy) > 1e-7) { float t = Y/dy; if (t > t0 && t <= tb) return t; }
  if (tb < 1e8) { float A = k*h*h, B = dy - 2.*k*h*uWxC.w, D = B*B - 4.*A*(k*uWxC.w*uWxC.w - Y);
    if (D >= 0.) { float q = sqrt(D), a = (-B - q)/(2.*A), b = (-B + q)/(2.*A), m = max(t0, tb); if (a > m) return a; if (b > m) return b; } }
  return 1e9; }
// The texel of the finest level over p (cells from the eye): s the map there, cell: xy its corner, z its side (a clear block of
// 4 or 16 texels answers as one cell), id: which texel, col: the bottom and the top of its column over the base (cells; equal: no cloud)
bool wxCell(vec2 p, out vec4 s, out vec3 cell, out vec2 id, out vec2 col){
  int n = int(uWxO.x);
  for (int l = 0; l < ${WX_LV}; l++) { if (l >= n) break;
    float S = 1./(uWxL[l].z*${WX_N}.); vec2 fi = floor((p - uWxL[l].xy)/S);
    if (fi.x >= 0. && fi.y >= 0. && fi.x < ${WX_N}. && fi.y < ${WX_N}.) {   // (asked in floats: a point far outside a level is past a 16 bit int)
      ivec2 i = ivec2(fi); s = texelFetch(uWx, ivec3(i, l), 0); int a = int(s.a*255. + .5), m = (a & 128) != 0 ? 1 : (a & 64) != 0 ? 4 : 16;
      float nt = floor(float(a & 63)*(1. - smoothstep(.7, 1., length(p)/uWxH.z)) + .5), nb = nt > 0. && nt < ${f(C.rim + .5)} ? 1. : 0.;   // the clouds thin out towards the end of the map
      cell = vec3(uWxL[l].xy + vec2((i/m)*m)*S, S*float(m)); id = mod(fi + uWxI[l], 1024.) + float(l)*1031.; col = vec2(nb, nb + nt)*${f(C.DH)}; return true; } }
  return false; }
// The first voxel of a cloud along d from the eye. T: how far (0: the eye is inside a cloud), nr: the face, s: the map of its column,
// vox: xy its texel, z its voxel from the base, col: the column, cell: its texel
bool wxCast(vec3 d, out float T, out vec3 nr, out vec4 s, out vec3 vox, out vec2 col, out vec3 cell){
  int steps = int(uWxC.y), ent = 3;   // ent: the ray came into the cell across x (0), across z (1), through the top or the base of the layer (2), or it starts here (3)
  T = 0.; nr = vec3(0., 1., 0.); vox = vec3(0.); col = vec2(0.); s = vec4(0.); cell = vec3(0.);
  float h = length(d.xz), B = uWxC.x, top = B + ${f((C.NT + 1) * C.DH)}, t = 0.; vec2 id;
  // an eye under or over the layer: straight to where the ray meets it, or nowhere (most of the pixels of the land end here, with no texel read)
  if (B > 0. || top < 0.) { t = min(wxRoot(B, 0., d.y, h), wxRoot(top, 0., d.y, h)); if (t > 1e8) return false; ent = 2; }
  for (int i = 0; i < 96; i++) { if (i >= steps) break;
    if (!wxCell(d.xz*(t + max(.03, t*2e-5)), s, cell, id, col)) break;
    vec2 e = vec2(d.x > 0. ? cell.x + cell.z : cell.x, d.z > 0. ? cell.y + cell.z : cell.y);
    float tx = abs(d.x) > 1e-7 ? e.x/d.x : 1e9, tz = abs(d.z) > 1e-7 ? e.y/d.z : 1e9, te = max(min(tx, tz), t), ya = wxY(t, d.y, h), yb = wxY(te, d.y, h);
    if (max(ya, yb) < B || min(ya, yb) > top) {   // under or over the layer all the way through the cell: on to where the ray meets the layer
      float r = min(wxRoot(B, t, d.y, h), wxRoot(top, t, d.y, h)); if (r > 1e8) break;
      if (r > te) { t = r; ent = 2; continue; } }
    float c0 = B + col.x, c1 = B + col.y;
    if (col.y > col.x) {
      if (ya > c0 && ya < c1) {   // it comes in through a side (or it began inside)
        T = ent == 3 ? 0. : t; nr = ent == 0 ? vec3(-sign(d.x), 0., 0.) : ent == 1 ? vec3(0., 0., -sign(d.z)) : vec3(0., ya - c0 < c1 - ya ? -1. : 1., 0.);
        vox = vec3(id, floor((ya - B)/${f(C.DH)})); return true; }
      if (ya >= c1 && yb < c1) { T = t + (ya - c1)/(ya - yb)*(te - t); nr = vec3(0., 1., 0.); vox = vec3(id, col.y/${f(C.DH)} - 1.); return true; }
      if (ya <= c0 && yb > c0) { T = t + (c0 - ya)/(yb - ya)*(te - t); nr = vec3(0., -1., 0.); vox = vec3(id, col.x/${f(C.DH)}); return true; }
    }
    ent = tx < tz ? 0 : 1; t = te; }
  return false; }
// how deep under the top of its cloud a point lies, in voxels (q: xz cells from the eye, y cells over the base; 0: in the open)
float wxIn(vec3 q){ vec4 s; vec3 cell; vec2 id, col; if (!wxCell(q.xz, s, cell, id, col) || q.y <= col.x || q.y >= col.y) return 0.; return (col.y - q.y)/${f(C.DH)}; }
// how much the four columns around stand over the top of this one, in voxels (0 to 8): a nook between turrets gets less of the sky
float wxNook(vec3 cell, float top){
  vec2 c = cell.xy + .5*cell.z; vec4 s; vec3 ce; vec2 id, col; float n = 0.;
  if (wxCell(c + vec2(cell.z, 0.), s, ce, id, col)) n += clamp((col.y - top)/${f(C.DH)}, 0., 2.);
  if (wxCell(c - vec2(cell.z, 0.), s, ce, id, col)) n += clamp((col.y - top)/${f(C.DH)}, 0., 2.);
  if (wxCell(c + vec2(0., cell.z), s, ce, id, col)) n += clamp((col.y - top)/${f(C.DH)}, 0., 2.);
  if (wxCell(c - vec2(0., cell.z), s, ce, id, col)) n += clamp((col.y - top)/${f(C.DH)}, 0., 2.);
  return n; }
// what of the light of the sun reaches the middle of the face nr of a voxel: the cloud between it and the sun dims it (Beer's law)
float wxSun(vec3 cell, vec3 vox, vec3 nr, vec3 L){
  vec3 P = vec3(cell.x + .5*cell.z, (vox.z + .5)*${f(C.DH)}, cell.y + .5*cell.z) + nr*vec3(.5*cell.z + 2., ${f(C.DH / 2 + 2)}, .5*cell.z + 2.); float od = 0.;
  ${C.sun.map(v => `od += min(wxIn(P + L*${f(v)}), 3.);`).join(' ')}
  return exp(-${C.k.toFixed(2)}*od); }
`; })();

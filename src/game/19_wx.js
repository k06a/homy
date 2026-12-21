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
// The end of the view: the share of the view's length where the land of a flat world begins to go over into the colour of the sky,
// and where it is that colour whole. One pair for the meshes (20_gl.js, 20_wgpu_vox.js) and for the far ray (33_ray.js), and it stands
// here because the far ray is a file of the workers: what such a file reads while it loads is declared in a file of the workers.
const FADE0 = .82, FADE1 = .98;
// The clouds as bodies (the sky draws them, Wx.cast is the twin for the game code). A cloud is columns of voxels over the texels of the
// map: the A channel of a texel holds how many voxels stand there (low 6 bits; a voxel is DH cells tall), and two hints for the ray,
// bit 7: there is a cloud in the 4 x 4 block of texels this one lies in, bit 6: in its 16 x 16 block. The base of every cloud is
// one level, H cells over the zero of the world (the condensation level; the land ends at 384), thin rims hang one voxel higher.
//   H base, DH height of a voxel, NT the tallest column, min: the least density (of 255) that is a cloud, rim: columns this short hang a voxel up,
//   fog: how far the eye sees inside a cloud (cells), sun: the steps towards the sun that shade a face (cells), k: how fast the cloud above dims it
const WXC = { H: 624, DH: 40, NT: 24, min: 26, rim: 2, fog: 40, sun: [60, 150, 330, 700], k: .42, sub: [4, 2, 1] };   // sub: the voxels of a level are that many times finer than its texels (and as many times lower): the near clouds are of small cubes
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
// The texel of the finest level over p (cells from the eye) as a column: its bottom and its top over the base (cells; equal: no
// cloud). The light asks this way (how deep a point lies, what stands around): one read, near enough for a shade
bool wxTex(vec2 p, out vec2 col){
  int n = int(uWxO.x);
  for (int l = 0; l < ${WX_LV}; l++) { if (l >= n) break;
    float S = 1./(uWxL[l].z*${WX_N}.); vec2 fi = floor((p - uWxL[l].xy)/S);
    if (fi.x >= 0. && fi.y >= 0. && fi.x < ${WX_N}. && fi.y < ${WX_N}.) {   // (asked in floats: a point far outside a level is past a 16 bit int)
      float nt = floor(mod(floor(texelFetch(uWx, ivec3(ivec2(fi), l), 0).a*255. + .5), 64.)*(1. - smoothstep(.7, 1., length(p)/uWxH.z)) + .5), nb = nt > 0. && nt < ${f(C.rim + .5)} ? 1. : 0.;
      col = vec2(nb, nb + nt)*${f(C.DH)}; return true; } }
  col = vec2(0.); return false; }
// The cell of the ray over p (cells from the eye). The body of a cloud is a field of heights between the middles of the texels: the
// cell between four of them is cut into small columns (WXC.sub a side on its level), each as tall as the four heights blended at its
// middle, in steps as fine as it is narrow. cell: its two corners, n: into how many small columns a side it is cut (0: nothing
// stands in it: a block clear with its ring, or four empty texels), hh: the four heights (voxels), sm: the map at the four,
// il: xy which cell of its level, z the level. The twin of Wx.col (25_wx.js).
bool wxCell(vec2 p, out vec4 cell, out float n, out vec4 hh, out mat4 sm, out vec3 il){
  int nl = int(uWxO.x); n = 0.; hh = vec4(0.); sm = mat4(0.); il = vec3(0.);
  for (int l = 0; l < ${WX_LV}; l++) { if (l >= nl) break;
    float S = 1./(uWxL[l].z*${WX_N}.); vec2 fp = (p - uWxL[l].xy)/S - .5, fi = floor(fp), org = uWxL[l].xy + .5*S;
    if (fi.x >= 0. && fi.y >= 0. && fi.x < ${WX_N - 1}. && fi.y < ${WX_N - 1}.) {   // (asked in floats: a point far outside a level is past a 16 bit int)
      ivec2 i = ivec2(fi); vec4 s = texelFetch(uWx, ivec3(i, l), 0); int a = int(s.a*255. + .5), m = (a & 128) != 0 ? 1 : (a & 64) != 0 ? 4 : 16;
      if (m > 1) { vec2 b = vec2((i/m)*m); cell = vec4(org + max(b - 1., 0.)*S, org + min(b + float(m), ${WX_N - 1}.)*S); return true; }   // (clear with its ring; no farther than the level reaches: past it the next level answers)
      sm = mat4(s, texelFetch(uWx, ivec3(i + ivec2(1, 0), l), 0), texelFetch(uWx, ivec3(i + ivec2(0, 1), l), 0), texelFetch(uWx, ivec3(i + 1, l), 0));
      hh = mod(floor(vec4(sm[0].a, sm[1].a, sm[2].a, sm[3].a)*255. + .5), 64.); il = vec3(mod(fi + uWxI[l], 1024.), float(l));
      cell = vec4(org + fi*S, org + fi*S + S); if (hh.x + hh.y + hh.z + hh.w > .5) n = l == 0 ? ${f(C.sub[0])} : l == 1 ? ${f(C.sub[1])} : ${f(C.sub[2])}; return true; } }
  return false; }
// The first voxel of a cloud along d from the eye. T: how far (0: the eye is inside a cloud), nr: the face, s: the map blended at its
// small column, vox: xy which small column, z its voxel from the base, col: the column, cell: xy its corner, z its side, w how many
// times it is finer than a voxel of WXC. Two grids, one inside the other: the cells between the texels (clear blocks in one step),
// and the small columns of a cell that holds a cloud, walked with no more reads of the map.
bool wxCast(vec3 d, out float T, out vec3 nr, out vec4 s, out vec3 vox, out vec2 col, out vec4 cell){
  int steps = int(uWxC.y), ent = 3;   // ent: the ray came into the cell across x (0), across z (1), through the top or the base of the layer (2), or it starts here (3)
  T = 0.; nr = vec3(0., 1., 0.); vox = vec3(0.); col = vec2(0.); s = vec4(0.); cell = vec4(0.);
  float h = length(d.xz), B = uWxC.x, top = B + ${f((C.NT + 1) * C.DH)}, t = 0., n; vec4 dc, hh; mat4 sm; vec3 il;
  vec2 pu = vec2(0.);   // the push across the side the ray has just crossed: the next cell is asked for a little way inside it (a point on the side itself falls to either cell by the rounding, and a ray along an axis would stand still)
  // an eye under or over the layer: straight to where the ray meets it, or nowhere (most of the pixels of the land end here, with no texel read)
  if (B > 0. || top < 0.) { t = min(wxRoot(B, 0., d.y, h), wxRoot(top, 0., d.y, h)); if (t > 1e8) return false; ent = 2; }
  for (int i = 0; i < 128; i++) { if (i >= steps) break;
    if (!wxCell(d.xz*t + pu, dc, n, hh, sm, il)) break;
    vec2 e = vec2(d.x > 0. ? dc.z : dc.x, d.z > 0. ? dc.w : dc.y);
    float tx = abs(d.x) > 1e-7 ? e.x/d.x : 1e9, tz = abs(d.z) > 1e-7 ? e.y/d.z : 1e9, te = max(min(tx, tz), t), ya = wxY(t, d.y, h), yb = wxY(te, d.y, h);
    if (max(ya, yb) < B || min(ya, yb) > top) {   // under or over the layer all the way through the cell: on to where the ray meets the layer
      float r = min(wxRoot(B, t, d.y, h), wxRoot(top, t, d.y, h)); if (r > 1e8) break;
      if (r > te) { t = r; ent = 2; pu = vec2(0.); continue; } }
    float hm = max(max(hh.x, hh.y), max(hh.z, hh.w)), rb = clamp((${f(C.rim + .5)} - hm)/2., 0., 1.);
    if (n > 0. && !(min(ya, yb) > B + (hm + rb + 1./n)*${f(C.DH)} || max(ya, yb) < B + (rb - 1./n)*${f(C.DH)})) {   // (no small column of the cell is lower or taller than that)
      float ss = (dc.z - dc.x)/n, ts = t; int es = ent; vec2 qu = pu;
      for (int k = 0; k < 8; k++) {
        vec2 sv = clamp(floor((d.xz*ts + qu - dc.xy)/ss), 0., n - 1.), c = dc.xy + sv*ss, uv = (sv + .5)/n, x = vec2(d.x > 0. ? c.x + ss : c.x, d.z > 0. ? c.y + ss : c.y);
        float sx = abs(d.x) > 1e-7 ? x.x/d.x : 1e9, sz = abs(d.z) > 1e-7 ? x.y/d.z : 1e9, tes = max(min(sx, sz), ts);
        float nt = floor(mix(mix(hh.x, hh.y, uv.x), mix(hh.z, hh.w, uv.x), uv.y)*(1. - smoothstep(.7, 1., length(c + .5*ss)/uWxH.z))*n + .5)/n;   // the clouds thin out towards the end of the map
        if (nt >= .5) {
          float nb = floor(clamp((${f(C.rim + .5)} - nt)/2., 0., 1.)*n + .5)/n, c0 = B + nb*${f(C.DH)}, c1 = c0 + nt*${f(C.DH)}, y0 = wxY(ts, d.y, h), y1 = wxY(tes, d.y, h); bool hit = true;
          if (y0 > c0 && y0 < c1) {   // it comes in through a side (or it began inside)
            T = es == 3 ? 0. : ts; nr = es == 0 ? vec3(-sign(d.x), 0., 0.) : es == 1 ? vec3(0., 0., -sign(d.z)) : vec3(0., y0 - c0 < c1 - y0 ? -1. : 1., 0.); vox.z = floor((y0 - B)/${f(C.DH)}*n)/n; }
          else if (y0 >= c1 && y1 < c1) { T = ts + (y0 - c1)/(y0 - y1)*(tes - ts); nr = vec3(0., 1., 0.); vox.z = nb + nt - 1./n; }
          else if (y0 <= c0 && y1 > c0) { T = ts + (c0 - y0)/(y1 - y0)*(tes - ts); nr = vec3(0., -1., 0.); vox.z = nb; }
          else hit = false;
          if (hit) { cell = vec4(c, ss, n); col = vec2(nb, nb + nt)*${f(C.DH)}; s = mix(mix(sm[0], sm[1], uv.x), mix(sm[2], sm[3], uv.x), uv.y); vox.xy = il.xy*n + sv + il.z*4127.; return true; } }
        if (tes >= te - max(.01, te*1e-6)) break;
        es = sx < sz ? 0 : 1; ts = tes; qu = max(.05, ts*1e-5)*(es == 0 ? vec2(sign(d.x), 0.) : vec2(0., sign(d.z))); } }
    ent = tx < tz ? 0 : 1; t = te; pu = max(.05, t*1e-5)*(ent == 0 ? vec2(sign(d.x), 0.) : vec2(0., sign(d.z))); }
  return false; }
// how deep under the top of its cloud a point lies, in voxels (q: xz cells from the eye, y cells over the base; 0: in the open)
float wxIn(vec3 q){ vec2 col; if (!wxTex(q.xz, col) || q.y <= col.x || q.y >= col.y) return 0.; return (col.y - q.y)/${f(C.DH)}; }
// how much the columns around stand over the top of this one, in voxels (0 to 8): a nook between turrets gets less of the sky
float wxNook(vec4 cell, float top){
  vec2 c = cell.xy + .5*cell.z, col; float st = .75*cell.z*cell.w, n = 0.;
  if (wxTex(c + vec2(st, 0.), col)) n += clamp((col.y - top)/${f(C.DH)}, 0., 2.);
  if (wxTex(c - vec2(st, 0.), col)) n += clamp((col.y - top)/${f(C.DH)}, 0., 2.);
  if (wxTex(c + vec2(0., st), col)) n += clamp((col.y - top)/${f(C.DH)}, 0., 2.);
  if (wxTex(c - vec2(0., st), col)) n += clamp((col.y - top)/${f(C.DH)}, 0., 2.);
  return n; }
// what of the light of the sun reaches the middle of the face nr of a voxel: the cloud between it and the sun dims it (Beer's law)
float wxSun(vec4 cell, vec3 vox, vec3 nr, vec3 L){
  vec3 P = vec3(cell.x + .5*cell.z, (vox.z + .5/cell.w)*${f(C.DH)}, cell.y + .5*cell.z) + nr*vec3(.5*cell.z + 2., ${f(C.DH / 2)}/cell.w + 2., .5*cell.z + 2.); float od = 0.;
  ${C.sun.map(v => `od += min(wxIn(P + L*${f(v)}), 3.);`).join(' ')}
  return exp(-${C.k.toFixed(2)}*od); }
`; })();

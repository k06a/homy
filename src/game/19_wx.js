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
const WX_N = 256, WX_LV = 5, WX_U = 14;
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

// ---------- WebGL2 renderer: voxels → low resolution → pixel-art post-processing ----------
const canvas = $('#c');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
// no context: an old browser, or the tab has run out of graphics memory (happens on iOS after several reloads in one tab);
// say so and offer a reload instead of leaving an empty screen
if (!gl) {
  const s0 = 'position:fixed;inset:0;z-index:999;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;padding:30px;text-align:center;background:#1a1c2c;color:#f4f4f4;font:16px sans-serif';
  document.body.insertAdjacentHTML('beforeend', `<div style="${s0}"><div>` + tr('😿 Не удалось запустить графику (WebGL2)', '😿 Could not start the graphics (WebGL2)') + '</div><button onclick="location.reload()" style="font:inherit;padding:10px 18px">' + tr('🔄 Перезагрузить', '🔄 Reload') + '</button><div style="opacity:.7;font-size:13px">' + tr('Не помогло: откройте игру в новой вкладке', 'Did not help: open the game in a new tab') + '</div></div>');
}

// draw call and triangle counters per frame (shown in the ☰ menu: handy for measuring on a tablet)
const Stats = { draws: 0, tris: 0, lastDraws: 0, lastTris: 0 };
if (gl) {
  const de = gl.drawElements.bind(gl), da = gl.drawArrays.bind(gl);
  gl.drawElements = (m, n, t, o) => { Stats.draws++; Stats.tris += n / 3; de(m, n, t, o); };
  gl.drawArrays = (m, f, n) => { Stats.draws++; Stats.tris += n / 3; da(m, f, n); };
}

function compile(vs, fs, tf) {   // tf — the outputs of the vertex shader to capture (transform feedback)
  const mk = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n'));
    return s;
  };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); if (tf) gl.transformFeedbackVaryings(p, tf, gl.INTERLEAVED_ATTRIBS); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}

const VS_MAIN = `#version 300 es
layout(location=0) in vec4 aPos;
layout(location=1) in vec4 aCol;
layout(location=2) in vec4 aMisc;
layout(location=3) in float aExt;      // a face of a far tile (QMesh): its height; its width is aPos.w
layout(location=4) in float aCorner;   // and which corner of it this is, 1..4 (0 — an ordinary mesh with four vertices per face)
layout(location=5) in vec4 aIm0;       // instanced rigid model matrix columns (InstBatch, 62_items.js); disabled = (0,0,0,1)
layout(location=6) in vec4 aIm1;
layout(location=7) in vec4 aIm2;
layout(location=8) in vec4 aIm3;
uniform mat4 uVP, uModel, uBone[7];   // uBone: the matrices of the other parts of a group drawn in one call (bone k = side byte / 8, 62_items.js partGroups)
uniform vec4 uWind;
uniform vec2 uWindP;${WIND_GLSL}uniform vec4 uPart[8];   // grass parts around these walkers: x, y (feet), z, radius (79_grass.js)
uniform vec4 uPlanet;
uniform vec3 uSlotCol[16];
uniform float uSlotMat[16];
out vec3 vPos, vWorld, vCol;
flat out vec3 vColF;   // the colour of the provoking vertex: a sloped far cell is one flat colour (GridMesh)
out vec2 vUV;
out float vAO;
flat out vec3 vN, vWN;
flat out float vMat, vRot, vSm;
flat out vec3 vSea;
flat out vec2 vSg;
const vec3 NRM[6] = vec3[6](vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1));
const int CORN[16] = int[16](1,2,0,3, 3,2,0,1, 2,3,1,0, 2,1,3,0);   // the corner of a strip vertex: + and − faces, then the same cut along the other diagonal
const float AOL[4] = float[4](150./255., 190./255., 225./255., 1.);
void main(){
  int ni = int(aMisc.x + .5), bn = aCorner < .5 ? ni >> 3 : 0; ni -= bn * 8; vSm = ni > 5 ? 1. : 0.;   // 6 — a smooth far surface: the fragment shader takes the real slope
  vec3 n = NRM[ni > 5 ? 2 : ni]; vSea = vec3(0.); vSg = vec2(0.);
  int slot = int(aMisc.z + .5); vec3 lp = aPos.xyz; float uvw = aPos.w, rot = aMisc.w;
  float ao = aCol.a; vec3 cc = vec3(-1e9);   // a low plant: the middle of its cell (local units), the axis its stem bends about
  if (aCorner < .5 && uvw < -.5) {   // an ordinary mesh: the vertex says which corner of its cell it is (quadsToVerts)
    int k = int(-uvw + .5) - 1, ax = ni >> 1; vec3 d = vec3((ni & 1) == 1 ? 0. : 1., k == 1 || k == 2 ? 1. : 0., k > 1 ? 1. : 0.);
    cc = lp - (ax == 0 ? d : ax == 1 ? d.zxy : d.yzx)*4. + 2.;
  }
  if (aCorner > .5) {
    // a face kept as one record (QMesh): the corners are made here, drawn as a strip of four.
    // Far tiles (corner 1..4): cell, width (aPos.w), height (aExt), colour, side, material, wind.
    // Near columns (corner 5..8): width and height share aPos.w; aExt holds the light of the four corners, which diagonal
    // the face is cut along and whether the sway grows with height.
    int ci = int(aCorner + .5) - 1, ax = ni >> 1, e = 0; bool neg = (ni & 1) == 1; float qw = aPos.w, qh = aExt;
    if (ci > 3) { ci -= 4; e = int(aExt + .5); qh = floor(qw / 256.); qw -= qh * 256.; }
    int cn = CORN[((e & 256) != 0 ? 8 : 0) + (neg ? 4 : 0) + ci];
    vec3 d = vec3(neg ? 0. : 1., cn == 1 || cn == 2 ? qw : 0., cn > 1 ? qh : 0.);
    if (aCorner > 4.5) cc = (lp + .5) * 4.;   // a near face is one cell (a plant's never merges): its record is the cell
    lp = (lp + (ax == 0 ? d : ax == 1 ? d.zxy : d.yzx)) * 4.; uvw = 0.; rot = aMisc.z; slot = 255;
    if (aCorner > 4.5) {
      ao = AOL[(e >> (cn == 0 ? 0 : cn == 1 ? 2 : cn == 2 ? 6 : 4)) & 3];
      if ((e & 512) != 0) rot = min(rot + (ax == 0 ? d.y : ax == 2 ? d.z : 0.), rot > 15.5 ? 28. : 5.);
    }
  }
  if (slot < 16) { vCol = uSlotCol[slot] * aCol.rgb * 2.0; vMat = uSlotMat[slot]; }
  else { vCol = aCol.rgb; vMat = aMisc.y; }
  vColF = vCol; vAO = ao;
  bool instM = aIm0.x != 0. || aIm0.y != 0. || aIm0.z != 0.;
  mat4 Mm = instM ? mat4(aIm0, aIm1, aIm2, aIm3) : bn > 0 ? uBone[bn - 1] : uModel; vec4 w = Mm * vec4(lp, 1.0);
  // blocks and baked furniture: the pattern is in world coordinates (continuous across groups)
  vWorld = w.xyz; vPos = slot < 16 ? aPos.xyz : w.xyz*4.0; vN = n;
  vWN = normalize(mat3(Mm) * n); vRot = rot;
  vUV = uvw > .5 ? vec2(mod(uvw - 1., 128.), floor((uvw - 1.)/128.))/127. : vec2(-1.);   // screens: where on the picture
  // low plants (grass, flowers, crops, reeds: wind byte 16 + the cells above the root, 16..28) bend away from whoever goes through them
  // and lean with the wind. As in grass of games built on it (Jahrmann & Wimmer 2017, Ghost of Tsushima 2020) the bend is worked out once
  // per blade, at its root, and the whole blade follows: here a stem is a column of voxel cells, and it tilts about its foot as one rigid
  // piece, so its cells stay cubes, stay stacked on each other and keep the stem's length (no vertex is pushed on its own: no shear, no
  // stretching); it pivots on the edge of its foot it leans away from, so the foot never lifts off the ground. The tilt is one vector
  // (direction × angle), the sum of two pushes:
  //  - every walker within its radius (uPart) pushes the root away from itself, the nearer the more; the direction is their weighted mean
  //    and the angle follows the strongest push (two walkers side by side do not tilt it twice as far); right under the feet the direction
  //    fades out instead of flipping (the feet trample that cell anyway, 79_grass.js). Only stems rooted at the walker's feet level (not a
  //    strand that hangs from a tree: its root is far over the feet);
  //  - the wind: the same long wave and ripples as the leaves below, read at the root.
  bool stem = rot > 15.5 && rot < 28.5 && cc.x > -1e8;
  if (stem && (uPart[0].w > 0. || uWind.z > 0.)) {
    float hh = rot - 16.; vec3 C = (Mm * vec4(cc, 1.)).xyz, R = vec3(C.x, w.y - hh, C.z); vec2 T = vec2(0.);
    if (uPart[0].w > 0.) {
      vec2 dir = vec2(0.); float ws = 0., ms = 0.;
      for (int i = 0; i < 8; i++) {
        vec4 P = uPart[i]; if (P.w <= 0.) break;
        vec2 d = R.xz - P.xz; float l = length(d);
        if (l < P.w && abs(R.y - P.y) < 1.5) { float k = 1. - l/P.w, s = k*(2. - k); dir += d/max(l, .7)*s; ws += s; ms = max(ms, s); }
      }
      if (ws > 0.) { vec2 a = dir/ws; float al = length(a); if (al > .001) T = a/al*(1.25*ms*min(al, 1.)); }   // up to 72°
    }
    if (uWind.z > 0.) {
      float d = dot(R.xz, uWind.xy), s = dot(R.xz, vec2(-uWind.y, uWind.x)), gf = gustAt(R.xz);   // gf: a gust front lays the stems down along its way (22_wind.js)
      float g = .62*sin(d*.045 - uWindP.x + 1.3*sin(s*.031)) + .38*sin(d*.13 - uWindP.y + s*.05 + R.y*.06);
      T += (uWind.xy*(uWind.z*(.5 + .5*g)*.42*clamp((R.y - 40.)/70., .45, 2.)) + vec2(sin(R.y*1.7 + R.z*.9 + uWind.w*5.3), sin(R.x*1.3 - R.y*.8 + uWind.w*4.7))*(.02*(uWind.z + gf)))/3. + uGustF.xy*(gf*(.7 + .12*g));
    }
    float th = min(length(T), 1.3);
    if (th > .0005) {
      vec2 b = normalize(T); float cs = cos(th), sn = sin(th);
      R.xz -= b*.5; vec3 r = w.xyz - R; float p = dot(r.xz, b);
      w.xyz = R + vec3(r.xz + b*(p*cs + r.y*sn - p), 0.).xzy + vec3(0., -p*sn + r.y*cs, 0.);
    }
  }
  // wind: leaves (wind byte 2..5) lean with the wind, and plants whose cell is not known (far tiles: 16..28); light and pattern use the original position
  float sw = rot > 15.5 && rot < 28.5 ? min(rot - 14., 5.) : rot;
  if (!stem && sw > 2.5 && sw < 7.5 && uWind.z > 0.) {
    float wf = (sw - 2.)/3., d = dot(w.xz, uWind.xy), s = dot(w.xz, vec2(-uWind.y, uWind.x));
    float g = .62*sin(d*.045 - uWindP.x + 1.3*sin(s*.031)) + .38*sin(d*.13 - uWindP.y + s*.05 + w.y*.06);   // a long wave sways the whole tree, a short one runs as ripples
    float hk = clamp((w.y - 40.)/70., .45, 2.)*wf, lean = uWind.z*(.5 + .5*g)*.42*hk;                          // tall crowns sway more
    // a gust front bends the crown along its way, far more than the slow wind sways it, and shakes the leaves
    float gf = gustAt(w.xz); vec2 lv = uWind.xy*lean + uGustF.xy*(gf*(2.2 + .4*g)*hk*(.35/max(wf, .3) + .65)); float ll = dot(lv, lv);
    w.xz += lv + vec2(sin(w.y*1.7 + w.z*.9 + uWind.w*5.3), sin(w.x*1.3 - w.y*.8 + uWind.w*4.7))*(.02*(uWind.z + 2.*gf)*wf);
    w.y -= ll*.35/(1. + .12*ll);   // the bent crown comes down as a bent rod does, and no further
  }
  // "little planet": beyond uPlanet.w cells from the camera the world bends down like the surface of a small globe
  // (only the picture: light, pattern and fog use the real position)
  if (uPlanet.z > 0.) {
    float pd = max(0., length(w.xz - uPlanet.xy) - uPlanet.w);
    float drop = pd * pd * uPlanet.z;
    w.y -= drop;
    // dynamic curvature cutoff: if drop exceeds world bedrock height, clip hardware primitive
    if (drop > 140.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
  }
  gl_Position = uVP * w;
}`;

// The fog of war is a bank of clouds: blocky value noise on the view direction, two octaves drifting against each other.
// It depends on the direction only, so the ground fog and the sky fog match and both eyes of a VR view see the same puffs.
const FOG_GLSL = `
float fgh(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
float fgn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(mix(fgh(i), fgh(i + vec3(1,0,0)), f.x), mix(fgh(i + vec3(0,1,0)), fgh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(fgh(i + vec3(0,0,1)), fgh(i + vec3(1,0,1)), f.x), mix(fgh(i + vec3(0,1,1)), fgh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fogN(vec3 d, float t){ vec3 q = floor(d*70.)/70.; return fgn(q*4.5 + vec3(t*.05, -t*.03, t*.04))*.62 + fgn(q*11. - vec3(t*.08, t*.03, -t*.06))*.38; }
vec3 fogC(vec3 base, float n){ return mix(base, mix(vec3(.06,.07,.14), vec3(.76,.84,.94), base.r), floor(smoothstep(.36, .6, 1. - n)*3. + .5)/3.); }
`;
// the sun as the eye sees it: a disc SUN_DISC degrees across (the tangent of half of it: the radius of the disc a cell away)
const SUN_DISC = .53, SUN_TAN = Math.tan(SUN_DISC / 2 * Math.PI / 180);
const FS_MAIN = `#version 300 es
precision highp float;
in vec3 vPos, vWorld, vCol;
in vec2 vUV;
in float vAO;
flat in vec3 vN, vWN;
flat in float vMat, vRot, vSm;
flat in vec3 vColF;
flat in vec3 vSea;
flat in vec2 vSg;
uniform vec4 uSw, uSw2, uSeaZ, uRip[4], uUW, uBio; uniform vec3 uUWC;   // uUW: the eye is under water (w) whose surface is at height x, y is the density of the water; uUWC its colour
uniform float uTime, uAlpha, uClipY, uLit, uFogK, uFogR;
uniform float uShow;   // the share of a body that is shown (71_vis.js): 1 all of it, less while it dissolves in or out
uniform vec4 uTint, uGrid, uCut, uCut2;
uniform vec4 uJL, uJLC;   // the flame of a flamethrower (79_jet.js): where it is and how far it lights; its light (rgb)
uniform vec4 uVL[16], uVD[16], uVC[16], uVS[16]; uniform int uVN;   // moving lights (57_beam.js): where (xyz) and how far (w); where to (xyz) and the cosine of the half cone (w, -2: a point light); the colour and whether only the open sky is lit (w); the shape (a pair, a bar, soft); how many
uniform highp usampler2D uClG, uClI; uniform highp sampler2D uClL; uniform vec4 uCl;   // the same lights binned on a grid of tiles over the ground (57_beam.js, Beam.tiles): the corner of the grid (x, z), 1 / the side of a tile, tiles a side (0: off, the list above is used); per tile the start and the count of its lights in uClI; uClL: four texels a light (L, D, C, S)
uniform vec4 uXO[4];   // the bodies that may stand in the way of the flame (two texels of rows of boxes) and of a saucer's beam (two more): 19_shade.js
uniform vec4 uBm, uBmC;   // the beam of a flying saucer (79_ufo.js): the hatch (x, y, z) and its radius there; the light (rgb) and how much it widens per cell down
uniform vec4 uOcc; uniform vec3 uOccK;   // the map in play mode (73_minimap_big.js): whatever rises over the player (x, y, z) within the radius w is screened; uOccK: how much of it stays right over the player, how much of what the floor cut lifts away stays as a ghost, 1 / the cells of a pixel
uniform vec3 uEye, uFogCol, uFogO, uSun, uLSize, uLOrg; uniform vec2 uLod, uLodO, uLWrap; uniform vec3 uLodQ; uniform vec4 uOwn; uniform lowp sampler2D uOwnT; uniform float uCov;   // uLWrap: where the origin of the light window lies in its texture, which goes round in x and z (LightVol.put)
// uOwn, uOwnT: the built columns of exact voxels (Land.ownBind): the radius they are cut out of a far level in (0: off; negative: no dither), the side (see where it is read), half the side of the map in cells, its side in columns - 1
uniform mediump sampler3D uLight;
${HZ_GLSL}uniform float uLMix, uLFade, uDay, uShOn, uFeedOn;   // uLFade: how many cells the edge of the light volume blends over (wide on the map seen from above, where the edge is in plain view)
uniform highp sampler2DArray uShT;
uniform mat4 uShM[4];
uniform vec4 uShP[4], uShL;
uniform vec3 uAmb, uSunC, uShN;
uniform sampler2D uFeed;
uniform vec4 uWind;
uniform vec2 uWindP;
${WX_GLSL}
${GLOW_GLSL}
${NEON_GLSL}
out vec4 o;
${FOG_GLSL}
const float FOGB[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float h3(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
float shTap(vec2 uv, float l, float z){ return step(z, texture(uShT, vec3(uv, l)).r); }
// A map answers only for its box: the square across the light and its range along it. A point further down the light than the
// range of a map is not in its shade (the cleared depth is no caster): the next map is asked, and past the last one the answer is
// open — the open sky of the light volume, as with the shadows off.
float shStill(vec3 p, vec3 n, float rnd, float open){
  int l = 0; vec3 s = (uShM[0]*vec4(p + n*uShP[0].w, 1.)).xyz;
  if (max(abs(s.x), abs(s.y)) > .95 || s.z > 1.) { l = 1; s = (uShM[1]*vec4(p + n*uShP[1].w, 1.)).xyz;
    if (max(abs(s.x), abs(s.y)) > .95 || s.z > 1.) { l = 2; s = (uShM[2]*vec4(p + n*uShP[2].w, 1.)).xyz; } }
  float edge = max(abs(s.x), abs(s.y)); if (edge > .99) return 1.; if (s.z > 1.) return open;
  s = s*.5 + .5; vec4 P = uShP[l]; float L = uShL[l], z = s.z - P.z;
  if (l == 2) return mix(shTap(s.xy, L, z), 1., smoothstep(.85, .99, edge));
  // a nearer map holds only what stands close by: is there anything in the next map that casts from beyond its reach?
  vec3 f = (uShM[l + 1]*vec4(p + n*uShP[l + 1].w, 1.)).xyz*.5 + .5; vec4 Q = uShP[l + 1];
  float fd = texture(uShT, vec3(f.xy, uShL[l + 1])).r;
  if (f.z < 1. && fd < f.z - Q.z && s.z - (f.z - fd)*Q.y/P.y < uShN[l]) return 0.;
  float a = .4 + 1.5708*floor(rnd*4.)*.25, sr = .6/P.x; vec2 r0 = vec2(cos(a), sin(a)), r1 = vec2(-r0.y, r0.x);
  float zb = 0., nb = 0., d;
  d = texture(uShT, vec3(s.xy, L)).r; if (d < z) { zb += d; nb++; }
  d = texture(uShT, vec3(s.xy + r0*sr, L)).r; if (d < z) { zb += d; nb++; }
  d = texture(uShT, vec3(s.xy - r0*sr, L)).r; if (d < z) { zb += d; nb++; }
  d = texture(uShT, vec3(s.xy + r1*sr, L)).r; if (d < z) { zb += d; nb++; }
  d = texture(uShT, vec3(s.xy - r1*sr, L)).r; if (d < z) { zb += d; nb++; }
  if (nb < .5) return 1.;
  float pen = clamp((s.z - zb/nb)*P.y*.03, .06, .9)*.5/P.x;
  return (shTap(s.xy + r0*pen, L, z) + shTap(s.xy - r0*pen, L, z) + shTap(s.xy + r1*pen, L, z) + shTap(s.xy - r1*pen, L, z))*.25;
}
// What moves, in its own map. The rays of the sun are parallel, so the shadow has the size of its caster at any height; the sun
// is a disc ${SUN_DISC}° across, so the further the caster, the less of the disc it covers and the paler its shadow: the share of
// nine taps over the disc as seen from the texel (its radius there: the distance to the caster × SUN_TAN, Shadow.disc) that the
// caster covers. A person 50 m up shades the ground by half, a wide wing as far up still fully. The last fifth of the range fades out.
float shMove(vec3 p, vec3 n, float rnd){
  vec3 s = (uShM[3]*vec4(p + n*uShP[3].w, 1.)).xyz;
  if (max(abs(s.x), abs(s.y)) >= .98 || s.z >= 1.) return 1.;
  s = s*.5 + .5; float L = uShL.w, z = s.z - uShP[3].z, d = texture(uShT, vec3(s.xy, L)).r; if (d >= z) return 1.;
  float r = (s.z - d)*uShP[3].y*${SUN_TAN.toFixed(6)}*.5/uShP[3].x; if (r*uShP[3].x < .1) return 0.;
  float a = .4 + 1.5708*rnd; vec2 r0 = vec2(cos(a), sin(a))*r, r1 = vec2(-r0.y, r0.x);
  float k = 9. - shTap(s.xy + r0*.4, L, z) - shTap(s.xy - r0*.4, L, z) - shTap(s.xy + r1*.4, L, z) - shTap(s.xy - r1*.4, L, z)
               - shTap(s.xy + (r0 + r1)*.6, L, z) - shTap(s.xy - (r0 + r1)*.6, L, z) - shTap(s.xy + (r0 - r1)*.6, L, z) - shTap(s.xy - (r0 - r1)*.6, L, z);
  return 1. - k/9.*(1. - smoothstep(.8, 1., s.z));
}
// How much of the sun reaches p (the centre of a 5 cm texel just off the surface with the normal n): 1 — all of it.
// The movers have a map of their own; the still world has three, and the nearest whose box holds the point is used.
// The edge of a shadow is soft in proportion to the distance to whatever casts it (sharp at the foot of a wall, blurred under
// a tall crown); the blur is an ordered dither that is fixed per texel, so it does not crawl.
float shadow(vec3 p, vec3 n, float rnd, float open){
  float m = shMove(p, n, rnd); return m > 0. ? m*shStill(p, n, rnd, open) : 0.;
}
${SHADE_GLSL}// one moving light on the texel sp (57_beam.js): whole bands like the rest of the light, brighter near and on the faces turned to it; a beam
// fades out over the outer third of its cone. One under the open sky lights only what is under it too (la: the A channel of the light volume).
// S: a pair (w 1: two lights at ±xyz, the two head lights of a car) or a bar (w 2: the nearest point of the segment ±xyz, a row of tail
// lights); w + 4: soft — a smooth glow that fades to nothing, as the glowing plants light their ground, instead of the bands
// O0, O1: the bodies that may stand between the light and the texel (19_shade.js): the light stops at the first of them
vec3 vlight(vec4 L, vec4 D, vec4 C, vec4 S, vec4 O0, vec4 O1, vec3 sp, vec3 wn, float la){
  vec3 d0 = L.xyz - sp, r = vec3(0.); float rr = L.w + length(S.xyz);
  if (dot(d0, d0) >= rr*rr) return r;
  float sw = S.w; bool soft = sw > 3.5; int sm = int((soft ? sw - 4. : sw) + .5);
  for (int j = 0; j < 2; j++) {
    vec3 d = d0;
    if (sm == 1) d += j == 0 ? S.xyz : -S.xyz;
    else if (j == 1) break;
    else if (sm == 2) d -= S.xyz*clamp(dot(sp - L.xyz, S.xyz)/max(dot(S.xyz, S.xyz), 1e-4), -1., 1.);
    float l2 = dot(d, d);
    if (l2 >= L.w*L.w) continue;
    float l = sqrt(l2); vec3 dn = d/max(l, .01);
    float a = D.w < -1.5 ? 1. : clamp((dot(-dn, D.xyz) - D.w)/max(1. - D.w, .001)*3., 0., 1.), k = 1. - l/L.w;
    k = soft ? k*k*a : floor(k*sqrt(k)*a*6. + .5)/6.; if (k <= 0. || shade(O0, O1, sp, wn, d) <= 0.) continue;
    r += C.rgb*k*(.4 + .6*max(dot(wn, dn), 0.))*mix(1., la, C.w);
  }
  return r;
}
void main(){
  if (vWorld.y > uClipY || hzHid(vWorld, uEye)) discard;   // (behind the horizon of the little planet: the globe itself hides it, 19_horizon.js)
  // a body that dissolves in or out (Vis.see): the share of its pixels kept by an ordered dither fixed on the screen, so no blending and no sorting
  float show = uShow > 1.5 ? uShow - 2. : uShow;   // (2 + the share in the pass of the see-through parts, where the alpha is the blend and carries no mark)
  if (show < 1.) { ivec2 sq = ivec2(gl_FragCoord.xy) & 3; if ((FOGB[sq.x + sq.y*4] + .5)/16. > show) discard; }
  // (uLod.x != 0: up to build 579 the test was uLod.x > 0, so the hard cut of the far layer (a negative uLod.x) was made only for a tile
  // that also had an outer cut. A 0.8 m tile kept near the player after its parent had gone was drawn whole under the exact voxels,
  // and wherever its cubes stood out in front of a wall set back, the wall flickered with them: a phone, where the far layer is on)
  float mix2 = 0.;   // a place the exact voxels are dissolving into: marked like a body that dissolves, by how far it is from either end
  if (uLod.x != 0. || uLod.y < 1e8 || uOwn.x != 0. || uOwn.y > 0.) {   // a far level inside its ring: both sides of a border use the same dither, so they interleave without gaps
    ivec2 lp = ivec2(gl_FragCoord.xy) >> 1; float dw = distance(vWorld.xz, uLodO), ld = dw*(1. + (FOGB[(lp.x & 3) + (lp.y & 3)*4]/16. - .47)*.1);
    float lin = abs(uLod.x);   // negative: a hard cut with no dither (the far layer under the sharp near one: they overlap a little instead, see Land.drawPass)   // the inner cut holds only in the quarters of the tile where the finer tile is built (uLodQ: the centre of the tile, a bit per quarter)
    if (lin > 0.) { float qb = (vWorld.x >= uLodQ.x ? 1. : 0.) + (vWorld.z >= uLodQ.y ? 2. : 0.); if (mod(floor(uLodQ.z/exp2(qb)), 2.) < .5) lin = 0.; }
    if ((uLod.x < 0. ? dw : ld) < lin || ld >= uLod.y) discard;
    // one owner for every place (32_own.js): a column of exact voxels that is built is drawn by them alone, so a far level is cut there
    // out to where the exact voxels end (uOwn.x, the same cut as theirs). The point is taken half a cell inside the cube of the face.
    // The map holds the share of the column the exact voxels show (Land.ownPut: it rises over VIS.born seconds from the moment the
    // column is whole), and the two sides take the two halves of one ordered dither: the exact voxels (uOwn.y > 0: the side of a
    // cell of the pattern in pixels, the factor of the far layer) keep the pixels under the share, a far level (uOwn.y <= 0: 1 - that side) the rest.
    // So a column that arrives dissolves in over the cubes that stood for it, with no hole and no place drawn twice. uOwn.y = -9: a picture taken
    // on purpose (Vis.see answers 1 there): the exact voxels whole, a far level cut wherever a column is owned.
    if (uOwn.y > 0. || uOwn.x != 0. && (uOwn.x < 0. ? dw : ld) < abs(uOwn.x)) { vec2 oq = vWorld.xz - vWN.xz*.5;
      if (max(abs(oq.x - uLodO.x), abs(oq.y - uLodO.y)) < uOwn.z) { float os = texelFetch(uOwnT, ivec2(floor(oq/16.)) & int(uOwn.w), 0).r;
        ivec2 oi = (ivec2(gl_FragCoord.xy)/int(uOwn.y > 0. ? uOwn.y : 1. - uOwn.y)) & 3; float od = (FOGB[oi.x + oi.y*4] + .5)/16.;
        if (uOwn.y > 0. ? os < od : uOwn.y < -8. ? os > 0. : os >= od) discard;
        if (uOwn.y > -8.) mix2 = clamp(5.*os*(1. - os), 0., 1.); } }
  }
  // preview: things between the camera and the lot are cut away where they rise above the line of sight to the near edge of the lot
  // (uCut2: the lot as a circle and the slope of that line), so a tree at the fence goes and a neighbour's house further off stays whole
  // Screen-door transparency from above (the map in play mode): a pixel is kept where the ordered dither of its pixel, fixed in the world,
  // is below the share that stays. Over the player little is left, so the body shows through a crown, a roof or a bridge; the share grows
  // to all of it at the edge of the circle. The floor cut (uCut) keeps uOccK.y of what it lifts away: the floor above as a ghost.
  float occT = 2.;
  if (uOcc.w > 0. || uOccK.y > 0.) { vec2 q = mod(uOccK.z > 0. ? floor(vWorld.xz*uOccK.z) : floor(gl_FragCoord.xy), 4.); occT = (FOGB[int(q.x) + int(q.y)*4] + .5)/16.; }
  if (uCut.w > 0. && distance(vWorld.xz, uCut.xy) < uCut.w && vWorld.y > uCut.z + max(0., distance(vWorld.xz, uCut2.xy) - uCut2.z)*uCut2.w && occT > (vWorld.y < uCut.z + 10. ? uOccK.y : 0.)) discard;   // the ghost: only the floor right above, not the roof over it
  if (uOcc.w > 0. && vWorld.y > uOcc.y && occT > mix(uOccK.x, 1., smoothstep(.45, 1., distance(vWorld.xz, uOcc.xz)/uOcc.w))) discard;
  vec3 t = floor(vPos - vN*.5);
  vec3 an = abs(vN);
  if (vRot > .5 && vRot < 1.5) { t = t.zyx; an = an.zyx; } // batched furniture rotated by 90°: the material pattern uses the model's own axes
  vec2 ab = an.x > .5 ? t.zy : an.y > .5 ? t.xz : t.xy;
  int m = int(vMat + .5);
  vec3 c = vSm > .5 ? vColF : vCol, sn = vec3(0., 1., 0.); float al = 1., em = 0., gw = 0., ao = vAO;
  float n1 = h3(t);
  if (m == 0 || m == 23) c *= .97 + .06*n1;
  else if (m == 1) { // brick
    float row = floor(ab.y/2.), xx = ab.x + mod(row,2.)*2.;
    c *= .8 + .3*h3(vec3(floor(xx/4.), row, 3.));
    if (mod(ab.y,2.) < .5) c *= .9; if (mod(xx,4.) < .5) c *= .93;
  } else if (m == 2) { // planks
    float pl = floor(ab.y/4.), ph = h3(vec3(pl, 1., an.x*7. + an.y*3.));
    c *= .88 + .2*ph; c *= .96 + .08*h3(vec3(floor(ab.x/3. + ph*5.), ab.y, 2.));
    if (mod(ab.y,4.) < .5) c *= .87; if (mod(ab.x + floor(ph*24.), 24.) < .5) c *= .87;
  } else if (m == 3) { // tiles
    vec2 q = mod(ab, 8.);
    if (q.x < .5 || q.y < .5) c *= .76; else { c *= .95 + .08*h3(vec3(floor(ab/8.), 5.)); if (q.x < 1.5 && q.y > 6.5) c *= 1.07; }
  } else if (m == 4) { // grass (from the side: soil with a green edge)
    float ty = mod(t.y,4.);
    if (an.y < .5 && ty < 3. - step(.6, h3(vec3(ab.x, 7., floor(t.y/4.))))) c = vec3(.43,.31,.2)*(.85 + .3*n1);
    else {
      c *= .84 + .32*n1; if (h3(t*1.7 + 3.) > .88) c *= 1.16;
      if (an.y > .5) { // wind waves run over the grass: light and dark bands
        vec2 q = floor(vWorld.xz*2.)*.5; float d = dot(q, uWind.xy), s = dot(q, vec2(-uWind.y, uWind.x));
        float g = .6*sin(d*.13 - uWindP.y + s*.05) + .4*sin(d*.31 - uWindP.y*1.7 + 2.*sin(s*.09));
        c *= 1. + .1*min(uWind.z, 1.4)*floor(g*2. + .5)*.5;
      }
    }
  } else if (m == 5) { c *= .78 + .3*h3(floor(t/2.)); c *= .95 + .1*n1; }
  else if (m == 6) c *= .92 + .12*n1;
  else if (m == 7) { c *= .94 + .05*n1; if (mod(ab.x + ab.y, 7.) < 1.) c *= 1.14; }
  else if (m == 8) { al = .26; if (mod(ab.x - ab.y, 13.) < 2.) { c = mix(c, vec3(1.), .5); al = .42; } }
  else if (m == 26) { al = .09; if (mod(ab.x - ab.y, 37.) < 1.) { c = mix(c, vec3(1.), .4); al = .2; } }   // the clear glass of a model (MAT_CLEAR)
  else if (m == 29) { // smoke (24_smoke.js): the vertex carries how much the puff covers; coarse texels of it are thinner or thicker
    al = vAO*(.72 + .56*h3(floor((vWorld - vWN*.5)*.5))); ao = 1.; c *= .95 + .08*n1;
  }
  else if (m == 9) { // water
    float wv = sin(t.x*.9 + uTime*1.6) + sin(t.z*1.1 - uTime*1.3) + sin((t.x + t.z)*.5 + uTime*.7), stir = 0.;   // stir: how much the water is stirred here (foam, a crest, a splash)
    c *= .92 + .07*floor(wv + .5); al = .66;
    if (an.y > .5 && wv > 2.1) { c = mix(c, vec3(1.), .55); al = .8; stir = .35; }
    if (an.y > .5 && vRot > 7.5) {   // 8..11 — a lake by depth, 12..15 — the sea: pixel surf
      float k = mod(vRot - 8., 4.); vec2 q = floor(vWorld.xz*2.)*.5;   // 10 cm "pixels"
      // inside the sheet of real waves the still surface is their trough: no painted lines on deep water, the tone of a trough
      float zn = vRot > 11.5 ? uSeaZ.w*(1. - smoothstep(uSeaZ.z*.7, uSeaZ.z*.94, max(abs(vWorld.x - uSeaZ.x), abs(vWorld.z - uSeaZ.y)))) : 0.;
      if (vSea.x < .5 && zn > 0.) { c *= mix(1., .9, zn); c = mix(c, c*vec3(.72,.9,1.12), .5*zn); al = max(al, .66 + .04*zn); }
      if (vRot > 11.5 && (k < 1.5 || (vSea.x < .5 && zn < .5))) {
        // Swell lines of the dominant swell (the same phase as the sea sheet of 23_sea.js, which lifts the real waves): painted where
        // the waves have no height: far away beyond the sheet, and in the shallows, where they turn white and run up the beach as foam.
        float bn = .35*sin(dot(vec2(-uSw.y, uSw.x), q)*.35), bn2 = .35*sin(dot(vec2(-uSw2.y, uSw2.x), q)*.35 + 1.7);
        float u = -(dot(uSw.xy, q) + uSw.z + bn)/6.2832;
        float f = fract(u), row = floor(u);
        float big = smoothstep(-.2, .7, cos(dot(uSw.xy - uSw2.xy, q) + uSw.z - uSw2.z + bn - bn2));   // sets: where the two swells add up
        float wd = (k < .5 ? .3 : k < 1.5 ? .16 : k < 2.5 ? .08 : .05)*(.6 + big*.9);
        float seg = step((k < 1.5 ? .1 : .38)*(1. - big*.75), h3(vec3(floor(q.x/(3. + k*2.)), row, 3.)));   // crests are broken into dashes
        if (f < wd && seg > .5 && h3(vec3(q*2., row)) > (k < .5 ? .25 : .08)) { float a = k < .5 ? .9 : k < 1.5 ? .75 : k < 2.5 ? .35 + big*.35 : .2 + big*.3; c = mix(c, vec3(1.), a); al = max(al, .66 + a*.3); stir = a; }
        else if (f < wd*2.3 && k < 2.5 + big) c *= .93 - big*.05;   // the darker back of the wave
        else if (big > .5 && k < 2.5 && f < wd*4. && h3(vec3(q, row + floor(uTime*3.))) > .8) { c = mix(c, vec3(1.), .5); al = .8; stir = .5; }   // foam left behind a tall wave
      } else if (vRot < 11.5 && k < .5) {
        float lap = sin(uTime*1.2 + h3(vec3(floor(q/2.), 1.))*6.28 + q.x*.2);
        if (lap > .5) { c = mix(c, vec3(1.), .32); al = .75; stir = .45; }   // lakes: a quietly lapping edge
      }
    }
    if (vSea.x > .5) {   // the sea sheet (23_sea.js): vSea = (1, height of the wave −1..1, how much it breaks)
      float cr = vSea.y, br = vSea.z; vec2 q = floor(vWorld.xz*2.)*.5;
      if (an.y > .5) {
        sn = normalize(vec3(-vSg.x*1.8, 1., -vSg.y*1.8));   // a top is flat, but it is lit as the slope of the wave it belongs to
        float lv = floor(clamp(cr*.55 + .5, 0., .99)*5.);
        c *= lv < .5 ? .9 : .92 + .07*lv; c = mix(c, c*vec3(.72,.9,1.12), clamp(.5 - cr, 0., 1.)*.5);   // deep blue in the troughs                                         // troughs are darker, crests lighter: five flat tones
        if (cr > .4) c = mix(c, vec3(.45,.95,.86), .26);                             // light shines through a thin crest
        float fo = max((cr - .3)*br*1.6, (cr - .52)*2.2);                          // foam: breaking water near the shore, whitecaps on the tallest crests
        if (fo > 0. && h3(vec3(q*2., floor(uTime*2.5))) < fo) { c = mix(c, vec3(1.), .88); al = .96; stir = 1.; }
        else if (br > .2 && h3(vec3(q, floor(uTime*1.5) + 5.)) < br*.1) { c = mix(c, vec3(1.), .4); al = .85; stir = .5; }   // foam left behind in the surf zone
        al = max(al, .7 + .05*lv);
      } else {   // the face of the wave: white water runs down a breaking one
        c *= .95; float fl = h3(vec3(ab.x, floor((ab.y + uTime*7.)/2.), 3.)); al = .84;
        if (fl < br*clamp(cr*1.6, 0., 1.)*.9 + max(0., cr - .75)) { c = mix(c, vec3(1.3), .8); al = .95; stir = .9; }
      }
    }
    if (an.y < .5 && vSea.x < .5) { float fl = h3(vec3(ab.x, floor((ab.y + uTime*46.)/6.), 3.)); al = .78; if (fl > .55) { c = mix(c, vec3(1.), .25 + .5*fl); al = .92; } }   // falling water: streams running down
    if (an.y > .5) {   // every water surface: seen at a low angle it mirrors the sky and hides the bottom (Fresnel, in flat steps); the sun leaves a path of sparks
      vec3 V = normalize(uEye - vWorld); float fr = 1. - clamp(dot(V, sn), 0., 1.); fr = floor(fr*fr*fr*5. + .5)/5.;
      c = mix(c, vec3(.74,.88,1.), fr*.42); al = mix(al, max(al, .94), fr);
      vec2 gq = floor(vWorld.xz*2.); float gl = dot(normalize(vec3(-V.x, V.y, -V.z)), uSun);
      if (gl > .95 && h3(vec3(gq, floor(uTime*5.))) > 1.03 - (gl - .95)*3.) { c = mix(c, vec3(1.5,1.45,1.25), uDay*.8); al = 1.; }
      for (int i = 0; i < 4; i++) {   // rings of a splash (24_splash.js): x, z, radius, strength; drawn cell by cell, a second ring follows the first
        vec4 rp = uRip[i]; if (rp.w <= 0.) continue; float d = length(floor(vWorld.xz) + .5 - rp.xy);
        if (abs(d - rp.z) < .9 || (rp.z > 5. && abs(d - rp.z*.5) < .7)) { c = mix(c, vec3(1.15)*(.35 + .65*uDay), min(1., rp.w*1.2)); al = max(al, .6 + .38*rp.w); stir = max(stir, min(1., rp.w*1.5)); } else if (d < rp.z) { c *= 1. - .15*rp.w; stir = max(stir, .35*rp.w); }
      }
    }
    // The glowing sea (uBio.w): where plankton blooms (Sea.bloom, the same field) the water lights up in the dark
    // wherever it is stirred: the foam of the surf and of the crests, the lapping edge of a lake, the rings round a swimmer and a
    // boat; and here and there a speck flashes on its own. Still water stays dark.
    if (uBio.w > 0. && uDay < .98) {
      float bl = sin(vWorld.x*.0131 + uBio.x)*sin(vWorld.z*.0117 + uBio.y) + .6*sin((vWorld.x + vWorld.z)*.0079 + uBio.z)*sin((vWorld.x - vWorld.z)*.0093 + uBio.x*1.7);
      bl = smoothstep(.3, .75, bl)*uBio.w;
      if (bl > 0.) { vec2 sq = floor(vWorld.xz*2.); if (an.y > .5 && h3(vec3(sq, floor(uTime*1.3 + h3(vec3(sq, 9.))*4.))) > .993) stir = max(stir, .8); gw = stir*bl; if (gw > .2) al = max(al, .9); }
    }
  } else if (m == 10) c *= .93 + .08*mod(t.x + t.y + t.z, 2.) + .05*n1;
  else if (m == 11) { // roof tiles
    float row = floor(ab.y/3.), xx = ab.x + mod(row,2.)*2.;
    c *= .8 + .3*h3(vec3(floor(xx/4.), row, 4.));
    if (mod(xx,4.) < .5) c *= .82; if (mod(ab.y,3.) < .5) c *= .85;
  } else if (m == 12) { c *= .82 + .3*n1; c *= .92 + .16*h3(floor(t/3.)); }
  else if (m == 13) { c *= .94 + .1*n1; if (h3(t + 11.) > .95) c *= .8; }
  else if (m == 14) { c *= .72 + .5*n1; if (h3(t + 5.) > .86) c *= .62; if (h3(t + 9.) > .93) c *= 1.3; if (vRot > 1.5) c *= 1. + .09*min(uWind.z, 1.4)*sin(uWind.w*(4. + 3.*n1) + n1*40.); }   // leaves flicker in the wind
  else if (m == 15) { em = 1.; c *= mix(.22, 1.2, uLit); }
  else if (m == 16) { c *= .96 + .05*n1; float vv = abs(fract((ab.x + ab.y*.6 + h3(floor(t/4.))*3.)/9.) - .5); if (vv < .06) c *= .82; }
  else if (m == 17) c *= .93 + .08*h3(floor(t/2.));
  else if (m == 18) { // screen: the live view of a neighbour, or flickering noise when there is no broadcast
    em = 1.;
    if (uFeedOn > .5) { vec3 f = vUV.x >= 0. ? texture(uFeed, vUV).rgb : c*.25; c = mix(f*.12, f*1.06 + .03, uLit); }   // the thin edges of a screen stay dark
    else { float fr = floor(uTime*1.5); vec3 q = vec3(floor(ab/2.), fr); vec3 s = vec3(h3(q), h3(q + 7.), h3(q + 13.)); c = mix(c*.2, mix(c, s, .7), uLit); }
  } else if (m == 19) { // clapboard
    c *= .9 + .14*h3(vec3(floor(ab.y/4.), 2., 2.)); if (mod(ab.y,4.) < .5) c *= .8; c *= .97 + .05*n1;
  } else if (m == 20) { // book spines
    float sh = floor(ab.y/8.), bi = floor((ab.x + sh*3.)/1.5);
    vec3 bc = .5 + .5*cos(6.2832*(h3(vec3(bi, sh, 1.)) + vec3(0.,.33,.67)));
    c = mix(c, bc, .75)*(.82 + .18*n1);
  } else if (m == 21) { // flame
    em = 1.; float fl = h3(vec3(ab.x, ab.y, floor(uTime*9.)));
    c = mix(vec3(1.,.32,.05), vec3(1.,.9,.35), fl);
  } else if (m == 22) { // checkers
    c *= mod(floor(ab.x/4.) + floor(ab.y/4.), 2.) < .5 ? 1. : .7; c *= .97 + .05*n1;
  } else if (m == 25) { // lava: plates of dark crust that drift and break, the glowing melt between them
    // running lava (wind byte 32 + direction 0..8 + 9 × speed, see Land.lavaId): the plates ride along the flow on the top,
    // down the face on the sides
    vec3 tl = t; if (vRot > 31.5) { float cd = vRot - 32., dr = mod(cd, 9.), v = 1.2 + floor(cd/9. + .01)*1.4;
      if (an.y > .5) { if (dr > .5) { float a = (dr - 1.)*.7853982; tl.xz = floor(vPos.xz - vec2(cos(a), sin(a))*v*uTime); } }
      else tl.y = floor(vPos.y + (v + 1.5)*uTime); }
    em = 1.; vec3 q = floor(tl/3.); float pl = h3(q), heat = .5 + .5*sin(uTime*(.25 + pl*.5) + pl*40.);
    c = mix(vec3(1.,.62,.12), vec3(.62,.1,.03), smoothstep(.3, .8, pl*.55 + heat*.5))*(.86 + .28*h3(tl));
    if (h3(tl + floor(uTime*2.)) > .96) c = vec3(1.,.9,.5);
  } else if (m == 27) { // a neon tube (19_neon.js): dull glass by day, lit by the program of its block once the sky is dark
    float nl = neonLit(vRot, floor(vWorld - vWN*.5), uClock, uDay);
    if (nl > 0.) { em = 1.; c *= nl; } else c = mix(c, vec3(dot(c, vec3(.3,.5,.2))), .45)*.62;
  } else if (m == 24) { // bioluminescent plants: pale by day; at night every plant glows with a slow pulse of its own and brighter specks
    float ph = h3(floor(vWorld/5.) + 2.);
    gw = (.66 + .34*sin(uTime*(.5 + ph) + ph*40.))*(h3(t + 5.) > .78 ? 1.5 : .8 + .3*n1);
    c = mix(c, vec3(dot(c, vec3(.3,.5,.2)))*.9, .5*uDay)*(.8 + .25*n1);
  } else if (m == 28) { // glowing moss, lichen and coral: a crust in cushions of two texels on rock and bark, which show through between them;
    // in the dark the cushions glow, each breathing slowly on its own
    float cu = h3(floor(t/2.) + 7.), ph = h3(floor(vWorld/7.) + 4.);
    // (a soft light: the crust shines itself and tints the rock between its cushions, it does not light the cave as a glowing plant does)
    float br = .3 + .12*sin(uTime*(.3 + .3*ph) + ph*40.);
    if (cu*.7 + n1*.3 < .4) { gw = br*.08; c = vec3(.37,.32,.28)*(.8 + .4*n1); }
    else { gw = br*(.4 + .8*cu); c = mix(c, vec3(dot(c, vec3(.3,.5,.2))), .5)*(.26 + .14*cu + .08*n1); }
  }
  // a light of its own (19_glow.js): as bright as its material says while it is on. A colour over white (a brake lamp at 3× its red, a
  // beacon) says the light is that much brighter: the hue goes on, the excess joins its brightness, so it too goes through emit()
  if (em > .5) { float pk = max(max(c.r, c.g), max(c.b, 1.)); c = emit(c/pk, mix(1., LUM[m]*pow(pk, ${GLOW.gamma.toFixed(1)}), uLit)); }
  // the weather over this very spot: r — cloud, g — rain, b — thunder
  // (19_wx.js: the same map and the same light for every distance and every way the land is drawn). wl: what is left of the light
  vec4 wx = wxMap(vWorld.xz - uEye.xz); vec3 wl = wxLit(wx);
  float wo = 1.;   // wo: open to the sky (no rain and no haze of it under a roof)
  float cvb = max(vRot, uCov); bool cov = cvb > 223.5;   // under a cover (35_tunnel.js Cover): the byte of the face or of the body
  if (em < .5) {
    vec3 pw = fwidth(vPos); c = mix(c, vCol*.94, smoothstep(2., 5., max(pw.x, max(pw.y, pw.z))));   // far away the material pattern blends into a flat colour (no shimmer)
    vec4 lg = vec4(1., 0., 0., 1.); vec3 alb = c, sp = (floor(vWorld*4. + vWN*.5) + .5)*.25;   // sp — the centre of the texel in front of the face
    // Where the light volume does not reach, a texel is open land under the sky, unless it is under a cover (35_tunnel.js Cover): a face
    // says so in its byte (vRot from 224: a block laid under the crown of a tunnel), a body in uCov. Then no sky and the lamps of the cover
    if (cov) lg = vec4(0., (cvb - 224.)/31., 0., 0.);
    if (uLMix > .5) { // light from the volume around the player; near its borders blend smoothly into "open sky"
      vec3 lp = sp + vWN*.5 - uLOrg, e = min(lp, uLSize - lp);
      lg = mix(lg, texture(uLight, vec3((lp.x + uLWrap.x)/uLSize.x, (lp.z + uLWrap.y)/uLSize.z, lp.y/uLSize.y)), clamp(min(e.x, min(e.y, e.z))/uLFade, 0., 1.));
    }
    if (uUW.w > 0. && vWorld.y < uUW.x) lg.r = max(lg.r, .8);   // seen from under water: water lets the light of the sky through (the volume counts it as a roof)
    float ad = seen(uDay, lg.r);   // the eye's adaptation at this texel (19_glow.js): how much of a lamp's light on it is seen
    vec3 wn = sn.y < .999 ? sn : vWN;
    if (vSm > .5) { wn = normalize(cross(dFdx(vWorld), dFdy(vWorld))); if (wn.y < 0.) wn = -wn; wn = normalize(wn + vec3(0., .6, 0.)); }   // smooth far relief: the slope of the triangle itself, softened
    // the light of the sky (weaker where less of the sky is seen; a room under a roof is filled by what bounces in through its windows)
    // + the direct light of the sun or the moon where nothing stands in its way; lamps light their surroundings on their own
    float ndl = dot(wn, uSun), ind = .87 + .09*wn.y + .05*wn.x, sh = 0.;
    if (m == 29) { wn = normalize(vWN*.4 + vec3(0., 1., 0.)); ndl = dot(wn, uSun); }   // smoke takes the light as a soft body: its faces differ little, and it asks no shadow map
    if (ndl > 0. && !(cov && lg.r < .004)) sh = uShOn > .5 && m != 29 ? shadow(sp, vWN, n1, lg.r) : lg.r;   // (under a cover no sun: the far part of the mountain over it is in no shadow map)
    if (sn.y < .999) ndl = floor((.25 + .75*ndl)*7. + .5)/7.;   // the sea: a few flat tones over the slopes of the waves
    wo = lg.a; c = wxWet(c, wx, wo);   // wet in the rain
    vec3 lit = uAmb*(ind*(.39 + .61*lg.r)*(1. + .75*(1. - lg.a))*wl.x) + uSunC*(max(ndl, 0.)*sh*wl.y);   // a cloud takes the sun away, a thundercloud the light of the sky too
    // the classic light: no sun as such, faces are simply toned by where they look
    if (uShOn < -.5) lit = uAmb*wl.z*((.39 + .61*lg.r)*mix(ind, wn.y < -.5 ? .9 : sn.y < .999 ? floor((.4 + .75*dot(wn, uSun))*7. + .5)/7. : .72 + .32*dot(wn, uSun), lg.r));
    c *= max(lit, vec3(1.,.86,.62)*(.28 + .9*lg.g)*ind)*ao;
    c += alb*vec3(.3,.95,.8)*lg.b*ao*ad;   // in the dark: the soft light of glowing plants on everything around them (their own glow below)
    if (uBm.w > 0.) {   // the beam of a flying saucer: a cone of light straight down from its hatch, in whole cells (a stepped disc on the ground), brighter in the middle
      vec3 bq = floor(sp) + .5; float by = uBm.y - bq.y, bd = length(bq.xz - uBm.xz), br = floor(uBm.w + max(by, 0.)*uBmC.w + .5);
      if (by > 0. && bd < br && shade(uXO[2], uXO[3], sp, wn, uBm.xyz - sp) > 0.) c += alb*uBmC.rgb*(bd < br*.5 ? 1. : .6)*(.5 + .5*max(wn.y, 0.))*lg.a*ao*ad;
    }
    // moving lights (57_beam.js: headlights, brake lamps, beacons, head torches): the lights of the tile of the ground under this texel
    // (any number of them over the view, a short list per tile), or the short list of the nearest that matter most
    vec3 vl = vec3(0.);
    if (uCl.w > 0.) {
      ivec2 tq = ivec2(floor((sp.xz - uCl.xy)*uCl.z)); int gn = int(uCl.w);
      if (tq.x >= 0 && tq.y >= 0 && tq.x < gn && tq.y < gn) {
        uint h = texelFetch(uClG, tq, 0).r; int o0 = int(h >> 8u), cn = int(h & 255u);
        for (int q = 0; q < cn; q++) { int ix = o0 + q, li = int(texelFetch(uClI, ivec2(ix & 1023, ix >> 10), 0).r);
          vl += vlight(texelFetch(uClL, ivec2(0, li), 0), texelFetch(uClL, ivec2(1, li), 0), texelFetch(uClL, ivec2(2, li), 0), texelFetch(uClL, ivec2(3, li), 0), texelFetch(uClL, ivec2(4, li), 0), texelFetch(uClL, ivec2(5, li), 0), sp, wn, lg.a); }
      }
    } else for (int i = 0; i < 16; i++) { if (i >= uVN) break; vl += vlight(uVL[i], uVD[i], uVC[i], uVS[i], texelFetch(uClL, ivec2(4, i), 0), texelFetch(uClL, ivec2(5, i), 0), sp, wn, lg.a); }
    c += alb*vl*ao*ad;
    if (uJL.w > 0.) {   // the flame of a flamethrower lights what is around it: whole bands, brighter near it and on the faces turned to it
      vec3 jd = uJL.xyz - sp; float jl = length(jd), jk = 1. - jl/uJL.w;
      if (jk > 0. && shade(uXO[0], uXO[1], sp, wn, jd) > 0.) { jk = floor(jk*jk*6. + .5)/6.; c += alb*uJLC.rgb*jk*(.3 + .7*max(dot(wn, jd/max(jl, .01)), 0.))*ao*ad; }
    }
    // lit, not shining: a surface gives back at most white (the lamps were tuned against that limit); glowing plants add their own glow,
    // white at most as well, and only what emit() makes of it over that (the one way over white)
    // (the glow is there day and night, the eye sees it where little of the sky's light falls: at night, and by day deep in a cave;
    // lg.r is the share of the sky the texel sees. The sea sparkle of plankton glows in its own blue, 23_sea.js)
    vec3 gp = (m == 9 ? vec3(.3,.82,1.) : vCol)*gw*ad; c = min(c + gp, vec3(1.)) + emit(gp, m == 9 ? LUM_SEA : LUM[m == 28 ? 28 : 24]) - gp;
  }
  if (!gl_FrontFacing) {
    if (uUW.w > 0.) {   // from under water only the water surface is drawn from behind: its underside
      if (m != 9 || an.y < .5) discard;
      // Snell's window: all the sky above squeezes into a cone of 48.6° around the vertical (cos = .66 for n = 1.33);
      // beyond it the surface is a mirror of the deep (total internal reflection). The edge wobbles cell by cell with the ripples
      vec3 V = normalize(vWorld - uEye);
      float cw = V.y + (h3(vec3(floor(vWorld.xz*.5), floor(uTime*4.))) - .5)*.07 + .03*sin(dot(uSw.xy, vWorld.xz) + uSw.z);
      if (cw > .66) {
        float k = floor(clamp((cw - .66)/.34, 0., .99)*4.)/4.; c = mix(vec3(.5,.78,.95), vec3(.92,.98,1.), k)*(.2 + .8*uDay); al = .86;
        vec2 a2 = V.xz*1.33; vec3 A = vec3(a2.x, sqrt(max(0., 1. - dot(a2, a2))), a2.y);   // the ray after it leaves the water: the sun is seen where it points at it
        if (dot(A, uSun) > .985) c = mix(c, vec3(1.6,1.5,1.2), uDay);
        if (cw < .69) c *= 1.15;
      } else { float k = floor(clamp(cw/.66, 0., .99)*4.)/4.; c = mix(uUWC*1.25 + vec3(0.,.04,.06)*uDay, uUWC*.7, k); al = .95; }
    } else c = vec3(.1,.09,.16);
  }
  if (uGrid.w > 0.) { // build grid: lines along cell borders on any surface (floor, walls, ceiling)
    vec3 fw = fwidth(vWorld), g = abs(fract(vWorld + .5) - .5);
    vec3 ln = step(g, max(fw*.5, vec3(.03)))*(1. - step(.5, abs(vWN)));
    float fade = 1. - smoothstep(uGrid.w*.3, uGrid.w, distance(vWorld, uGrid.xyz));
    float lum = dot(c, vec3(.3,.6,.1));
    c = mix(c, lum > .6 ? vec3(.25,.3,.45) : vec3(1.), max(ln.x, max(ln.y, ln.z))*fade*.5);
  }
  float fd = distance(vWorld, uEye);
  // regular haze + the pixel "fog of war" at the edge of the view (a flat world): opaque billows, not a tint. A pixel is either
  // clear or wholly cloud; where the cloud starts follows a slow noise, so puffs reach in and out, and the cloud is shaded in a
  // few flat tones by the same noise. What stands behind a puff is hidden, not washed out
  float fN = uFogR < 1e8 ? fogN(normalize(vWorld - uEye), uTime) : .5;
  float fw2 = step(uFogR*.6, distance(vWorld, uFogO)*(1. + .45*(fN - .5)));   // measured from the player; on the start screen from the lot
  if (uUW.w > 0.) {   // the eye is under water: the water itself is seen, and the light in it
    float dw = uUW.x - vWorld.y;
    if (gl_FrontFacing && dw > 0.) {
      if (vWN.y > .5 && m != 9) {   // caustics: the ripples of the surface focus the sunlight into a net of bright lines on whatever faces up; it fades with depth
        vec2 q = floor(vWorld.xz*2.)*.5 + vWorld.y*.37; float tq = floor(uTime*8.)*.1;
        float a = sin(q.x*.55 + 1.7*sin(q.y*.31 + tq)) + sin(q.y*.6 + 1.7*sin(q.x*.27 - tq*.8));
        c += vec3(.85,1.,.8)*floor(smoothstep(.42, 0., abs(a))*3. + .5)/3.*uDay*.45*exp(-dw*.022);
      }
      c *= exp(-dw*vec3(.02,.006,.003));   // Beer–Lambert on the way down from the surface: red goes first
    }
    c *= exp(-fd*vec3(.012,.003,.001));   // and on the way to the eye
    c = mix(uUWC, c, exp(-fd*uUW.y));
  } else {
  if (!cov) c = wxHaze(c, wx, fd, wo, uDay);   // the haze of rain between the eye and whatever stands in it
  c = mix(c, uFogR < 1e8 ? fogC(uFogCol, fN) : uFogCol, max(cov ? 0. : 1. - exp(-fd*uFogK), fw2));   // (the haze is the light of the sky scattered on the way: under a cover there is none, a tunnel is seen to its end)
  }
  c = mix(c, uTint.rgb, uTint.a);
  o = vec4(c, uShow < 1. ? .5 : mix2 > 0. && al*uAlpha > .99 ? .74 - .24*mix2 : al*uAlpha);   // .5: the mark of a body that dissolves (FS_POST draws no outlines through its dither); nothing else writes that alpha
}`;

const VS_FS = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p*2. - 1., 0., 1.); }`;

const FS_SKY = `#version 300 es
precision highp float;
uniform vec4 uRect; uniform vec3 uF, uR, uU, uSun, uMoon, uSunC, uFogC; uniform float uTime, uDay, uDusk, uFogA; uniform vec2 uCl;
// the night sky through a spyglass or a telescope (79_art.js): uPx — the angle of one pixel (radians), uZ — the magnification;
// uPl[i] — the direction of a planet (w: its kind), uPc[i] — its colour (w: 0 — none)
uniform float uPx, uZ; uniform vec4 uPl[5], uPc[5];
// the weather (25_wx.js): the map of the clouds around the eye, level by level (19_wx.js);
// uWxH: x — the base of the clouds above the eye, y — the height of a slab, z — how far the map reaches, w — how gloomy it is overhead
// (the eye's own view of the sky, never the light of a surface); uFl: xy — where a bolt has struck (from the eye), z — its flash
${WX_GLSL}
uniform vec4 uWxH, uFl;
${WX_CLOUD_GLSL}
// a rainbow (25_wx.js, Wx.bow): xyz — the point opposite the sun, w — how strong it may be (the sun shines on the eye, low enough)
uniform vec4 uBow;
${GLOW_GLSL}
out vec4 o;
// the six bands of a rainbow from the inside out: violet, blue, green, yellow, orange, red
vec3 bowC(float i){ return i < .5 ? vec3(.55,.32,.85) : i < 1.5 ? vec3(.25,.45,1.) : i < 2.5 ? vec3(.3,.85,.35) : i < 3.5 ? vec3(1.,.9,.25) : i < 4.5 ? vec3(1.,.55,.15) : vec3(.95,.2,.15); }
vec4 wxSky(vec2 p, out vec2 id){ return wxAt(p, id)*(1. - smoothstep(.7, 1., length(p)/uWxH.z)); }   // the clouds thin out towards the end of the map
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }
${FOG_GLSL}
void main(){
  vec2 p = (gl_FragCoord.xy - uRect.xy)/uRect.zw*2. - 1.;
  vec3 d = normalize(uF + p.x*uR + p.y*uU); float dep = 1.;   // dep: the depth of the pixel (a voxel of a cloud; the sky itself is behind everything)
  vec3 hor = vec3(.78,.9,1.), top = vec3(.3,.58,.96);
  // sunrise and sunset: the horizon glows orange on the side of the sun and fades to violet opposite it, the zenith deepens
  float sd = dot(d, uSun), sa = .5 + .5*dot(normalize(d.xz + 1e-4), normalize(uSun.xz + 1e-4));
  hor = mix(hor, mix(vec3(.62,.56,.72), vec3(1.,.6,.3), sa*sa), uDusk); top = mix(top, vec3(.22,.32,.66), uDusk);
  vec3 c = mix(hor, top, pow(clamp(d.y, 0., 1.), .55 + .25*uDusk));
  if (d.y < 0.) c = mix(hor, mix(vec3(.56,.74,.9), hor*.8, uDusk), clamp(-d.y*2.5, 0., 1.));
  if (uWxO.w > 0.) c = mix(c, vec3(.52,.56,.62)*dot(c, vec3(.3,.5,.2))*1.15, uWxH.w*.8);   // under heavy clouds the sky itself is grey
  else if (d.y > .02) {
    vec2 cp = floor(d.xz/(d.y + .1)*14. + uCl);
    float n = vn(cp/7.)*.65 + vn(cp/2.5)*.35;
    if (n > .6) c = mix(c, mix(vec3(1.), mix(vec3(.72,.6,.74), vec3(1.,.74,.56), sa), uDusk), .9*smoothstep(.02, .2, d.y));   // clouds take the colour of the low sun
  }
  // the glow around the sun: a tight bright halo and a wide soft one (wider and warmer when the sun is low)
  float up = smoothstep(-.06, .02, d.y), sg = max(sd, 0.);
  c += uSunC*uDay*up*(.5*pow(sg, 700.) + .2*pow(sg, 90.) + (.05 + .22*uDusk)*pow(sg, 9.));
  vec3 nc = mix(vec3(.07,.09,.2), vec3(.015,.02,.07), pow(clamp(d.y, 0., 1.), .5));
  if (d.y > .02) {
    // stars stay points at any magnification: each lies somewhere in its cell and lights only the pixels within reach of it; the more the
    // view is magnified, the more of the faint ones show (a second, denser layer)
    float k = 1./(d.y + .25), rp = max(uPx*.7, .5/110.)/k*110.;
    vec2 g = d.xz*k*110., sp = floor(g); float st = h2(sp);
    if (st > .9965 && length(fract(g) - .2 - .6*vec2(h2(sp + .31), h2(sp + .77))) < rp) nc += vec3(.9)*(.6 + .4*sin(uTime*2. + st*900.));
    // the faint layer is laid out on a grid that shrinks with the magnification, so a telescope finds as many new stars in its small
    // field as binoculars do in their wide one (each star about a pixel across)
    if (uZ > 1.5) { float S2 = 55.*uZ; vec2 g2 = d.xz*k*S2, s2 = floor(g2); float t2 = h2(s2 + 17.); if (t2 > .988 && length(fract(g2) - .2 - .6*vec2(h2(s2 + .13), h2(s2 + .57))) < max(uPx*.9, .5/S2)*k*S2) nc += vec3(.75, .8, 1.)*(.2 + .6*fract(t2*977.))*smoothstep(1.5, 6., uZ); }
  }
  // the planets: bright points to the eye, discs through a telescope (Jupiter's bands and moons, Saturn's ring, the phase lit by the sun)
  for (int i = 0; i < 5; i++) {
    if (uPc[i].w < .5 || d.y < .0) continue; vec3 P = uPl[i].xyz; float kd = uPl[i].w, R = kd == 2. ? 9e-4 : kd == 3. ? 7e-4 : kd == 1. ? 3.5e-4 : 4.5e-4, a = length(d - P);
    if (a > max(R*2.6, uPx*1.2)) continue;
    vec3 col = uPc[i].rgb;
    if (R < uPx*1.5) { nc += col*1.4*(1. - smoothstep(uPx*.5, uPx*1.2, a)); continue; }
    vec3 e1 = normalize(cross(P, vec3(0., 1., 0.)) + 1e-5), e2 = cross(e1, P); vec2 q = vec2(dot(d - P, e1), dot(d - P, e2))/R; float r2 = dot(q, q);
    if (kd == 3.) { vec2 rq = vec2(q.x, q.y*3.2); float rr = length(rq); if (rr > 1.35 && rr < 2.3 && (r2 > 1. || q.y < 0.)) { nc = mix(nc, vec3(.85, .78, .6)*(rr < 1.8 ? 1. : .7), .9); continue; } }
    if (kd == 2.) for (int j = 0; j < 4; j++) { float mx = (float(j) - 1.5)*2.2 + .6*sin(uTime*.01 + float(j)*2.); if (length(q - vec2(mx + sign(mx)*1.2, 0.)) < max(.12, uPx/R*.8)) nc = vec3(.95); }
    if (r2 > 1.) continue;
    vec3 n = vec3(q, sqrt(1. - r2)), L = normalize(vec3(dot(uSun, e1), dot(uSun, e2), -dot(uSun, P)) + vec3(0., 0., .35));
    if (kd == 2.) col *= .8 + .25*sin(q.y*11. + .6*sin(q.x*4.)); if (kd == 1.) col *= .85 + .3*vn(q*3.5 + 7.); if (kd == 3.) col *= .9 + .12*sin(q.y*8.);
    nc = col*(.18 + .9*max(dot(n, L), 0.));
  }
  c = mix(nc + c*.06, c, uDay);
  if (uFogA > 0.) {   // the fog of war rises from the horizon in the same dithered bands
    float fN = fogN(d, uTime), fa = 1. - smoothstep(0., .14 + .4*fN, d.y); ivec2 fp = ivec2(gl_FragCoord.xy) >> 1;
    const float FB[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
    c = mix(c, fogC(uFogC, fN), uFogA*step(.5, fa));   // the same opaque billows over the horizon
  }
  if (sd > .99875 && d.y > -.03) c = mix(c, emit(uSunC*1.12, LUM_SUN), uDay);   // the disc of the sun (about 3° across)
  float md = dot(d, uMoon);
  if (uMoon.y > -.05 && d.y > -.03) {   // the moon: a disc with a bitten-off edge (the dark part hides the stars too) and a faint halo
    vec3 mo = normalize(uMoon + normalize(cross(uMoon, vec3(0., 1., 0.)))*.022 + vec3(0., .012, 0.));
    float nt = 1. - uDay;
    c += vec3(.5,.56,.75)*nt*.16*pow(max(md, 0.), 250.);
    vec2 mq = vec2(dot(d - uMoon, normalize(cross(uMoon, vec3(0., 1., 0.)))), d.y - uMoon.y)*700.;   // seas and craters show as it is magnified
    vec3 mc = vec3(.93,.95,1.)*(1. - .18*smoothstep(.5, .7, vn(mq*.11 + 3.)) - .12*smoothstep(.62, .8, vn(mq*.6))*smoothstep(1.5, 5., uZ));
    if (md > .99915) c = mix(c, dot(d, mo) > .99935 ? vec3(.07,.09,.2) : emit(mc, LUM_MOON), nt);
  }
  if (uWxO.w > 0.) {
    // The clouds are bodies of voxels (19_wx.js): the ray meets the first voxel and its face is lit as a whole, flat, like every block here.
    // The light is the sun on the face (wrapped: a cloud scatters), less what the cloud between the face and the sun takes (Beer's law,
    // wxSun), and the light of the sky, less the deeper in the body the voxel lies (the height gradient of Schneider's cloudscapes);
    // the base is the darker the thicker the cloud above it, a thin rim glows against the sun (forward scattering), and the air
    // between takes a far cloud into the colour of the sky. The depth of the voxel is written: the land hides a cloud and a cloud the land.
    float T, near = 1e9; vec3 nr, vox, cell; vec4 s; vec2 col;   // near: how far the cloud of this pixel is over the ground (the rain behind it is behind it)
    // (on the way up to the big map the weather fades, uWxO.w: the clouds go by a dither, not at once)
    if (uWxC.y > 0. && (uWxO.w >= 1. || (float(((int(gl_FragCoord.x) & 3)*5 + (int(gl_FragCoord.y) & 3)*7) & 15) + .5)/16. < uWxO.w) && wxCast(d, T, nr, s, vox, col, cell)) {
      vec3 L = uSun.y > -.05 ? uSun : uMoon; vec2 q = d.xz*T;
      float nt = (col.y - col.x)/${WXC.DH}., dark = max(s.b, .45*s.g), g = clamp((vox.z + .5)/10., 0., 1.), lit = wxSun(cell, vox, nr, L);
      float dr = lit*(.3 + .7*max(dot(nr, L), 0.)), thick = smoothstep(1., 12., nt);
      float am = nr.y > .5 ? .76*mix(.88, 1., g)*(1. - .07*wxNook(cell, col.y)) : nr.y < -.5 ? mix(.9, .5, thick) : .76*mix(.8, 1., g);
      vec3 sc = mix(vec3(1.,.97,.92), mix(vec3(1.,.74,.6), vec3(1.,.55,.28), sa), uDusk), ac = mix(vec3(.82,.87,.97), vec3(.46,.42,.62), uDusk);
      // a thin cloud lets the sun through its base, and a low sun lights the bases from under the layer
      vec3 cc = ac*am + sc*(dr*(.4 + .3*uDusk) + (nr.y < -.5 ? .16*exp(-.4*nt) + .4*uDusk*(1. - .6*thick) : 0.));
      cc *= (1. - .5*dark*(1. - .6*g))*(1. + (h2(vox.xy + vox.z*7.) - .5)*.05);   // rain clouds are grey from the base up, and every voxel has a shade of its own
      cc += sc*pow(max(sd, 0.), 10.)*(1. - smoothstep(1., 6., nt))*.35;
      cc = mix(vec3(.035,.045,.08) + cc*.09, cc, uDay) + vec3(.75,.8,1.)*uFl.z*exp(-distance(q, uFl.xy)/700.);
      if (T <= 0.) { T = ${WXC.fog}.; c = mix(c, cc, .97); }   // the eye is inside a cloud: a wall of mist a few steps away
      else c = mix(cc, c, .9*(1. - exp(-T/(uWxH.z*.45))));
      dep = clamp(.5 + .5*(uWxZ.y/max(T*dot(d, uWxF), .01) - uWxZ.x), 0., 1.); near = T*length(d.xz);
    }
    // rain seen from afar: a grey veil that hangs from the base of the cloud to the ground
    float dv = max(d.y, .03), tm = min(min(uWxH.x*length(d.xz)/dv, uWxH.z), near), ra = 0.; vec2 dn = normalize(d.xz + 1e-5);
    { vec2 vi; for (int i = 0; i < 6; i++) ra += wxSky(dn*tm*(float(i) + .5)/6., vi).g; }
    if (ra > 0.) {
      const float FB[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); ivec2 fp = ivec2(gl_FragCoord.xy) >> 1;
      float veil = (1. - exp(-ra*tm*.00022))*smoothstep(-.12, .0, d.y)*smoothstep(-40., 40., uWxC.x);   // the veil hangs under the clouds: an eye over their base looks through none
      c = mix(c, mix(vec3(.06,.07,.12), vec3(.36,.42,.52), uDay), .9*clamp(floor(veil*6. + (FB[(fp.x & 3) + (fp.y & 3)*4] + .5)/16.)/6., 0., 1.));
    }
    // A rainbow: sunlight turned back by the drops of a rain that falls in front of the eye while the sun shines on it from behind.
    // It is a circle of 42° around the point opposite the sun (the second one at 51°, its colours the other way round, fainter, the sky
    // a little brighter inside the first one), seen only where the view meets the rain. In six flat bands, like everything here.
    if (uBow.w > 0. && ra > 0.) {
      float th = degrees(acos(clamp(dot(d, uBow.xyz), -1., 1.))), k = uBow.w*clamp(ra*.9, 0., 1.)*smoothstep(-.03, .03, d.y);
      ivec2 bp = ivec2(gl_FragCoord.xy) >> 1; float dz = ((float((bp.x & 1)*2 + (bp.y & 1)) + .5)/4. - .5)*.35;   // dithered edges of the bands
      vec3 rb = vec3(0.); float a = 0.;
      if (th > 40.3 && th < 42.7) { rb = bowC(clamp(floor((th - 40.3)/2.4*6. + dz), 0., 5.)); a = .62; }
      else if (th > 50.1 && th < 53.7) { rb = bowC(clamp(floor((53.7 - th)/3.6*6. + dz), 0., 5.)); a = .26; }
      else if (th < 40.3) c += vec3(.05)*k*smoothstep(30., 40.3, th);
      c = mix(c, c*.5 + rb*.75, a*k);
    }
    c += vec3(.5,.55,.7)*uFl.z*.12;
  }
  o = vec4(c, 1.); gl_FragDepth = dep;
}`;

const FS_POST = `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform highp sampler2D uDep;
uniform vec2 uRes; uniform float uK, uNear, uFar, uOutline, uLevels, uFogD, uOrtho;   // uOrtho: the depth is linear (the map seen from straight above)
uniform vec4 uOccP;   // the map in play mode: the player in pixels (x, y), the radius of the screened circle, the depth over the player's head
// Beams of light: where the air between the eye and what it sees is lit by the sun, it glows a little; where it is in shade, it does not.
// A ray that keeps crossing from light to shade and back (under a crown with gaps, behind a fence) glows much more: there the beams
// are seen one by one. uRay.rgb — the colour of the glow, uRay.a — the number of views in the picture (two eyes in VR), each with its rectangle and its rays
uniform highp sampler2DArray uShT; uniform mat4 uShM[2]; uniform vec4 uRay, uVw[2]; uniform vec4 uShL; uniform vec3 uRayL, uVE[2], uVF[2], uVR[2], uVU[2]; uniform vec2 uVZ[2];
float lit(vec3 a, vec3 b, float l){ return max(abs(a.x), abs(a.y)) < .97 && a.z < 1. ? step(a.z*.5 + .5, texture(uShT, vec3(a.xy*.5 + .5, uShL.x)).r) : max(abs(b.x), abs(b.y)) < .97 && b.z < 1. ? step(b.z*.5 + .5, texture(uShT, vec3(b.xy*.5 + .5, uShL.y)).r) : l; }   // outside the box of a map (also along the light) the next one answers
// What is over white (19_glow.js, 20_hdr.js): uBloom — the bloom with its mip levels, uGlow: x — its strength, z — the top of the HDR range (E), w — the levels.
// o — the picture for an ordinary screen (the tone curve: up to white as it was, over it the hue washed towards white), o2 — the
// codes of the HDR picture (value / E, in the same whole steps)
uniform sampler2D uBloom; uniform vec4 uGlow;
vec3 tone(vec3 c){ float pk = max(c.r, max(c.g, c.b)); if (pk <= 1.) return c; return mix(c/pk, vec3(1.), clamp((pk - 1.)/${GLOW.white.toFixed(2)}, 0., 1.)*${GLOW.wmax.toFixed(2)}); }
layout(location=0) out vec4 o; layout(location=1) out vec4 o2;
float W(ivec2 p){ p = clamp(p, ivec2(0), ivec2(uRes) - 1); float d = texelFetch(uDep, p, 0).r; return uOrtho > .5 ? uNear + d*(uFar - uNear) : (uFar - d*(uFar - uNear))/(uNear*uFar); }
const float B[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy/uK);
  vec3 c = texelFetch(uTex, p, 0).rgb;
  float w = W(p);
  float lx = W(p + ivec2(1,0)) + W(p - ivec2(1,0)) - 2.*w, ly = W(p + ivec2(0,1)) + W(p - ivec2(0,1)) - 2.*w;
  float e = uOrtho > .5 ? max(lx, ly)*.03 : max(lx, ly)/w;   // from above: the edge of whatever stands 2 cells or more over its neighbour
  // the screen door over the player is no edge: its pixels next to the ones it lets through would all be outlined
  if (uOccP.z > 0. && distance(vec2(p), uOccP.xy) < uOccP.z + 2. && min(min(w, min(W(p + ivec2(1,0)), W(p - ivec2(1,0)))), min(W(p + ivec2(0,1)), W(p - ivec2(0,1)))) < uOccP.w) e = 0.;
  // a body that dissolves in or out (71_vis.js) is no edge either: every pixel of its dither would be outlined and the body would come as a
  // dark cloud. Its pixels carry the alpha .5 (FS_MAIN); looked at only where an edge is about to be drawn
  if (e > .03) {
    ivec2 hi = ivec2(uRes) - 1; float m = abs(texelFetch(uTex, p, 0).a - .5);
    m = min(m, min(abs(texelFetch(uTex, clamp(p + ivec2(1,0), ivec2(0), hi), 0).a - .5), abs(texelFetch(uTex, clamp(p - ivec2(1,0), ivec2(0), hi), 0).a - .5)));
    m = min(m, min(abs(texelFetch(uTex, clamp(p + ivec2(0,1), ivec2(0), hi), 0).a - .5), abs(texelFetch(uTex, clamp(p - ivec2(0,1), ivec2(0), hi), 0).a - .5)));
    e *= clamp(m/.24, 0., 1.); }   // (.5: none; a place of the land half way through its dissolve writes .5 too and fades to .74 at either end, so its outlines go and come back by degrees; a blend over an opaque pixel leaves .75 or more)
  c *= 1. - .45*smoothstep(.03, .09, e)*uOutline*(1. - step(uFogD*.45, 1./w));   // no outlines where the billows of the fog of war may be: they must hide shapes, not trace them
  float th = (B[(p.x & 3) + (p.y & 3)*4] + .5)/16.;
  if (uRay.a > .5) {
    int v = uRay.a > 1.5 && float(p.x) >= uVw[1].x && float(p.x) < uVw[1].x + uVw[1].z && float(p.y) >= uVw[1].y ? 1 : 0;
    vec2 q = (vec2(p) + .5 - uVw[v].xy)/uVw[v].zw*2. - 1.;
    if (max(abs(q.x), abs(q.y)) <= 1.) {
      vec3 dir = uVF[v] + q.x*uVR[v] + q.y*uVU[v]; float len = length(dir);
      float dist = min(uVZ[v].y/(texelFetch(uDep, p, 0).r*2. - 1. + uVZ[v].x)*len, 176.);   // the first 35 m of the ray
      vec3 e = uVE[v], f = e + dir/len*dist;
      vec3 a0 = (uShM[0]*vec4(e, 1.)).xyz, b0 = (uShM[0]*vec4(f, 1.)).xyz, a1 = (uShM[1]*vec4(e, 1.)).xyz, b1 = (uShM[1]*vec4(f, 1.)).xyz;
      float s = 0., tr = 0., was = 1.;
      for (int i = 0; i < 16; i++) { float k = (float(i) + th)/16., l = lit(mix(a0, b0, k), mix(a1, b1, k), 1.); s += l; tr += abs(l - was); was = l; }
      float cs = max(dot(dir/len, uRayL), 0.);
      c += uRay.rgb*(s/16.)*(dist/176.)*(.3 + .7*cs*cs*cs*cs)*(1. + 4.*clamp((tr - 2.)/6., 0., 1.));   // looking towards the sun the air is brightest
    }
  }
  if (uGlow.x > 0.) { vec2 uv = (vec2(p) + .5)/uRes; vec3 b = vec3(0.);   // the bloom: its mip levels summed, each as a tent of four bilinear taps
    for (int i = 0; i < 6; i++) { if (float(i) >= uGlow.w) break; vec2 t = .5/vec2(textureSize(uBloom, i)); float l = float(i);
      b += textureLod(uBloom, uv - t, l).rgb + textureLod(uBloom, uv + t, l).rgb + textureLod(uBloom, uv + vec2(t.x, -t.y), l).rgb + textureLod(uBloom, uv + vec2(-t.x, t.y), l).rgb; }
    c += b*.25*uGlow.x; }
  float pk = max(c.r, max(c.g, c.b)); vec3 hc = pk > uGlow.z ? c*(uGlow.z/pk) : c;
  o2 = vec4(floor(hc*uLevels + th)/uLevels/uGlow.z, 1.);
  c = floor(tone(c)*uLevels + th)/uLevels;
  o = vec4(c, 1.);
}`;

const FS_FLAT = `#version 300 es
precision highp float;
uniform vec4 uColor; out vec4 o; void main(){ o = uColor; }`;
const VS_FLAT = `#version 300 es
layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform vec3 uOff, uSize;
void main(){ gl_Position = uVP*vec4(uOff + aPos*uSize, 1.); }`;

const OCC0 = new Float32Array(4);   // no screen door (see uOccP)
const BM0 = new Float32Array(4);
const PM = compile(VS_MAIN, FS_MAIN), PSKY = compile(VS_FS, FS_SKY), PPOST = compile(VS_FS, FS_POST), PFLAT = compile(VS_FLAT, FS_FLAT);
// The map of built columns (32_own.js: a far level is cut out of every column of exact voxels that is built) has its unit from the
// start, a 1×1 nothing until a land binds its own (Land.ownBind): no sampler of the main shader is ever left on a unit of another kind.
const OWN_U = 14;   // texture unit of the built-columns map (OWN_N = 256, 10_vox.js)
{
  gl.activeTexture(gl.TEXTURE0 + OWN_U); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1)); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.activeTexture(gl.TEXTURE0); gl.useProgram(PM.p); gl.uniform1i(PM.u.uOwnT, OWN_U);
}

// shared index buffer for quads
const QuadIdx = {
  buf: gl.createBuffer(), cap: 0,
  ensure(n) {
    if (n <= this.cap) return;
    let c = Math.max(8192, this.cap); while (c < n) c *= 2;
    const a = new Uint32Array(c * 6);
    for (let i = 0; i < c; i++) { const o = i * 6, v = i * 4; a[o] = v; a[o + 1] = v + 1; a[o + 2] = v + 2; a[o + 3] = v; a[o + 4] = v + 2; a[o + 5] = v + 3; }
    gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW); this.cap = c;
  },
};
const InstVbo = {
  buf: null, cap: 0,
  upload(mats, n) {
    if (!this.buf) this.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    const bytes = n * 64;
    if (bytes > this.cap) {
      let c = Math.max(256 * 64, this.cap); while (c < bytes) c *= 2;
      gl.bufferData(gl.ARRAY_BUFFER, c, gl.DYNAMIC_DRAW); this.cap = c;
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mats, 0, n * 16);
  },
};
class Mesh {
  constructor() {
    this.vao = gl.createVertexArray(); this.vbo = gl.createBuffer(); this.iv = null; this.nq = 0; this.bytes = 0;   // bytes — what the buffer takes on the graphics card (counted in Mem)
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 16, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, false, 16, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, QuadIdx.buf); gl.bindVertexArray(null);
  }
  upload(buf, nq) {
    this.nq = nq;
    this._cpu = new Uint8Array(buf.buffer ? new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength) : buf);
    this._wver = (this._wver | 0) + 1;
    if (this.vao) { Mem.gpu += buf.byteLength - this.bytes; this.bytes = buf.byteLength; }
    if (typeof Wgpu !== 'undefined' && Wgpu.active) { this._glDirty = 1; return; }
    this._glDirty = 0; QuadIdx.ensure(nq); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
  }
  _syncGl() {
    if (!this._glDirty || !this._cpu) return;
    this._glDirty = 0; QuadIdx.ensure(this.nq); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, this._cpu, gl.STATIC_DRAW);
  }
  // bytes from off on, within what upload gave the buffer
  sub(off, buf) {
    if (this._cpu) { const u = buf.buffer ? new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength) : buf; if (off + u.length <= this._cpu.length) this._cpu.set(u, off); }
    this._wver = (this._wver | 0) + 1;
    if (typeof Wgpu !== 'undefined' && Wgpu.active) { this._glDirty = 1; return; }
    if (this._glDirty) this._syncGl(); else { gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, off, buf); }
  }
  draw(q0, n) {
    if (n <= 0 || q0 + n > this.nq) return;
    if (typeof Wgpu !== 'undefined' && Wgpu.rec) { Wgpu.drawMesh(this, q0, n, null, 1); return; }
    if (this._glDirty) this._syncGl();
    if (this.vao) { gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_INT, q0 * 24); }
  }
  drawInst(q0, n, mats, count) {
    if (n <= 0 || count <= 0 || q0 + n > this.nq) return;
    if (typeof Wgpu !== 'undefined' && Wgpu.rec) { Wgpu.drawMesh(this, q0, n, mats, count); return; }
    if (this._glDirty) this._syncGl();
    if (!this.vao) return;
    if (typeof gl.drawElementsInstanced !== 'function' || typeof gl.vertexAttribDivisor !== 'function') {
      for (let i = 0; i < count; i++) { gl.uniformMatrix4fv(PM.u.uModel, false, mats.subarray(i * 16, i * 16 + 16)); this.draw(q0, n); }
      return;
    }
    InstVbo.upload(mats, count);
    if (!this.iv) {
      const v = this.iv = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 16, 8);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, false, 16, 12);
      gl.bindBuffer(gl.ARRAY_BUFFER, InstVbo.buf);
      for (let k = 0; k < 4; k++) { const loc = 5 + k; gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 64, k * 16); gl.vertexAttribDivisor(loc, 1); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, QuadIdx.buf);
    } else gl.bindVertexArray(this.iv);
    gl.drawElementsInstanced(gl.TRIANGLES, n * 6, gl.UNSIGNED_INT, q0 * 24, count);
    Stats.draws++; Stats.tris += n * 2 * count;
  }
  free() {
    if (this._wb) { try { this._wb.destroy(); } catch (e) {} this._wb = null; }
    this._cpu = null;
    if (!this.vao) return; if (this.iv) gl.deleteVertexArray(this.iv); gl.deleteVertexArray(this.vao); gl.deleteBuffer(this.vbo); this.vao = this.vbo = this.iv = null; Mem.gpu -= this.bytes; this.bytes = 0;
  }
}

// A far tile: one record of 16 bytes per face instead of four vertices of 16 (a quarter of the memory); the vertex shader
// makes the corners. Record: x, y, z, width (shorts, in cells) · height (short) · r, g, b · side, material, wind.
// The opaque faces come first, the see-through ones after them; the few sloped faces (four free corners) stay an ordinary mesh.
const QCorner = [[1, 2, 3, 4], [5, 6, 7, 8]].map(v => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(v), gl.STATIC_DRAW); return b; });
class QMesh {
  // near: the records of near columns (see packQuads) instead of those of far tiles
  constructor(near) { this.vbo = gl.createBuffer(); this.vo = this.vt = this.sm = this.gm = null; this.nq = this.ns = this.nt = 0; this.bytes = 0; this.near = near ? 1 : 0; }
  _vao(off) {
    const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, off); gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.UNSIGNED_SHORT, false, 16, off + 8); gl.vertexAttribDivisor(3, 1);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.UNSIGNED_BYTE, true, 16, off + 10); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.UNSIGNED_BYTE, false, 16, off + 13); gl.vertexAttribDivisor(2, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, QCorner[this.near]); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.UNSIGNED_BYTE, false, 1, 0);
    gl.bindVertexArray(null); return v;
  }
  // d: { buf — the records, nq opaque ones and then nt see-through ones; sbuf, ns — the sloped faces as vertices }
  upload(d) {
    this._drop();
    this._cpu = new Uint8Array(d.buf.buffer ? new Uint8Array(d.buf.buffer, d.buf.byteOffset, d.buf.byteLength) : d.buf);
    this._wver = (this._wver | 0) + 1;
    const deferGl = typeof Wgpu !== 'undefined' && Wgpu.active;
    if (!deferGl) { this._glDirty = 0; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, d.buf, gl.STATIC_DRAW); }
    else this._glDirty = 1;
    this._set(d, d.buf.byteLength, deferGl);
  }
  join(parts, bytes, d) {
    const oc = this._cpu, cpu = new Uint8Array(bytes); let o = 0; this._drop();
    const deferGl = typeof Wgpu !== 'undefined' && Wgpu.active;
    if (deferGl) {
      for (const p of parts) {
        if (p.buffer) { cpu.set(p, o); o += p.length; }
        else { if (oc && p[0] + p[1] <= oc.length) cpu.set(oc.subarray(p[0], p[0] + p[1]), o); o += p[1]; }
      }
      this._cpu = cpu; this._glDirty = 1; this._wver = (this._wver | 0) + 1; this._set(d, bytes, true);
      return;
    }
    if (this._glDirty && oc) { gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, oc, gl.STATIC_DRAW); this._glDirty = 0; }
    const old = this.vbo, b = gl.createBuffer();
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW); gl.bindBuffer(gl.COPY_READ_BUFFER, old);
    for (const p of parts) {
      if (p.buffer) { gl.bufferSubData(gl.ARRAY_BUFFER, o, p); cpu.set(p, o); o += p.length; }
      else { gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.ARRAY_BUFFER, p[0], o, p[1]); if (oc && p[0] + p[1] <= oc.length) cpu.set(oc.subarray(p[0], p[0] + p[1]), o); o += p[1]; }
    }
    gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.deleteBuffer(old); this.vbo = b; this._cpu = cpu; this._wver = (this._wver | 0) + 1; this._set(d, bytes, false);
  }
  _syncGl() {
    if (!this._glDirty || !this._cpu) return;
    this._glDirty = 0;
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, this._cpu, gl.STATIC_DRAW);
    if (this.nq && !this.vo) this.vo = this._vao(0);
    if (this.nt && !this.vt) this.vt = this._vao(this.nq * 16);
  }
  // the records as the card holds them (tests and the verifier only: a read from the card waits for it)
  read(off, len) {
    if (this._cpu && off === 0 && len <= this._cpu.length) return this._cpu.slice(0, len);
    if (this._glDirty) this._syncGl();
    const a = new Uint8Array(len); if (len) { gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.getBufferSubData(gl.ARRAY_BUFFER, off, a); } return a;
  }
  _drop() { if (this.vo) gl.deleteVertexArray(this.vo); if (this.vt) gl.deleteVertexArray(this.vt); if (this.sm) this.sm.free(); if (this.gm) this.gm.free(); this.vo = this.vt = this.sm = this.gm = null; }
  _set(d, bytes, deferGl) {
    Mem.gpu += bytes - this.bytes; this.bytes = bytes; this.nq = d.nq; this.nt = d.nt; this.ns = d.ns | 0;
    if (!deferGl) { if (d.nq) this.vo = this._vao(0); if (d.nt) this.vt = this._vao(d.nq * 16); }
    if (this.ns) { this.sm = new Mesh(); this.sm.upload(d.sbuf, d.ns); }
    if (d.gbuf) this.gm = new GridMesh(d.gbuf);
  }
  // the same call as Mesh.draw of a tile: (0, opaque) or (opaque, see-through)
  draw(q0) {
    if (typeof Wgpu !== 'undefined' && Wgpu.rec) { Wgpu.drawQMesh(this, q0); return; }
    if (this._glDirty) this._syncGl();
    if (q0 || !(this.nq + this.ns || this.gm)) { if (this.vt) { gl.bindVertexArray(this.vt); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nt); } return; }   // nothing opaque: (0, n) asks for the see-through faces
    if (this.vo) { gl.bindVertexArray(this.vo); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nq); }
    if (this.sm) this.sm.draw(0, this.ns);
    if (this.gm) this.gm.draw();
  }
  free() {
    if (this._wb) { try { this._wb.destroy(); } catch (e) {} this._wb = null; }
    if (!this.vbo) return; if (this.vo) gl.deleteVertexArray(this.vo); if (this.vt) gl.deleteVertexArray(this.vt); if (this.sm) this.sm.free(); if (this.gm) this.gm.free();
    gl.deleteBuffer(this.vbo); this.vbo = this.vo = this.vt = this.sm = this.gm = this._cpu = null; Mem.gpu -= this.bytes; this.bytes = 0;
  }
}

// The ground of a far tile as one sloped surface: a grid of 33×33 shared vertices (16 bytes each), two triangles a cell, one
// index list for all tiles. Every cell has a vertex of its own as the last of both its triangles (the provoking vertex),
// which carries the colour of the cell: the cells stay flat patches of one colour, lit by the slope of each triangle.
const GridIdx = (() => {
  const n = GRID_N, V = n + 1, a = new Uint16Array(n * n * 6);
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
    const o = (k * n + i) * 6, va = k * V + i, vb = va + 1, vc = va + V, vd = vc + 1;
    a[o] = vb; a[o + 1] = va; a[o + 2] = vd; a[o + 3] = va; a[o + 4] = vc; a[o + 5] = vd;   // both end on d: the cell's own vertex
  }
  const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW); return b;
})();
class GridMesh {
  constructor(buf) {
    this._cpu = new Uint8Array(buf.buffer ? new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength) : buf); this._wver = 1;
    this.vao = gl.createVertexArray(); this.vbo = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 16, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, false, 16, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, GridIdx); gl.bindVertexArray(null); this.bytes = buf.byteLength; Mem.gpu += this.bytes;
  }
  draw() {
    if (typeof Wgpu !== 'undefined' && Wgpu.rec) { Wgpu.drawGrid(this); return; }
    gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, GRID_N * GRID_N * 6, gl.UNSIGNED_SHORT, 0);
  }
  free() {
    if (this._wb) { try { this._wb.destroy(); } catch (e) {} this._wb = null; }
    this._cpu = null;
    if (!this.vao) return; gl.deleteVertexArray(this.vao); gl.deleteBuffer(this.vbo); this.vao = this.vbo = null; Mem.gpu -= this.bytes; this.bytes = 0;
  }
}

// unit cube (edges as lines and faces) for block highlights and ghosts
const Cube = (() => {
  const v = new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1]);
  const lines = new Uint16Array([0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7]);
  const tris = new Uint16Array([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 6, 2, 3, 7, 6, 0, 7, 3, 0, 4, 7, 1, 2, 6, 1, 6, 5]);
  const mk = idx => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null); return vao;
  };
  return { lines: mk(lines), tris: mk(tris) };
})();

class Camera {
  constructor() {
    this.eye = [0, 0, 0]; this.f = [0, 0, 1]; this.fov = 1.3; this.near = .35; this.far = 1200;
    this.p = M4.create(); this.v = M4.create(); this.vp = M4.create(); this.aspect = 1;
    this.r = [1, 0, 0]; this.u = [0, 1, 0]; this.bk = 0; this.bx = 0; this.bz = 0; this.bw = 0; this.roll = 0;
    this.pl = new Float32Array(24);
    this.frustum = new Float32Array(24);
  }
  update(aspect) {
    this.aspect = aspect; M4.persp(this.p, this.fov, aspect, this.near, this.far);
    M4.view(this.v, this.eye[0], this.eye[1], this.eye[2], this.f[0], this.f[1], this.f[2]);
    const f = this.f; let rx = -f[2], rz = f[0]; const l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l;
    const r = this.r, u = this.u; r[0] = rx; r[1] = 0; r[2] = rz; u[0] = -rz * f[1]; u[1] = rz * f[0] - rx * f[2]; u[2] = rx * f[1];
    // roll around the line of sight (the view from a banking dragon): the right and up axes turn together, in the matrix and for the sky
    if (this.roll) { const c = Math.cos(this.roll), s = Math.sin(this.roll), v = this.v; for (let i = 0; i < 16; i += 4) { const a = v[i], b = v[i + 1]; v[i] = a * c + b * s; v[i + 1] = b * c - a * s; } for (let i = 0; i < 3; i++) { const a = r[i], b = u[i]; r[i] = a * c + b * s; u[i] = b * c - a * s; } }
    M4.mul(this.vp, this.p, this.v); this.ortho = 0; this.planes();
  }
  // straight down from above with no perspective (the real picture of the big map, 73_minimap_big.js): the view spans x0..x1 to the
  // right and zt..zb from the top of the picture to its bottom (north, −z, is up), the heights y0..y1 front to back
  orthoTop(x0, x1, zt, zb, y0, y1) {
    const W = x1 - x0, H = zb - zt, R = y1 - y0, m = this.vp; m.fill(0);
    m[0] = 2 / W; m[12] = -2 * x0 / W - 1; m[9] = -2 / H; m[13] = 2 * zb / H - 1; m[6] = -2 / R; m[14] = 2 * y1 / R - 1; m[15] = 1;
    this.p.set(m); this.v.fill(0); this.v[0] = this.v[5] = this.v[10] = this.v[15] = 1;   // the projection carries it all, the view is the identity
    this.eye[0] = (x0 + x1) / 2; this.eye[1] = y1; this.eye[2] = (zt + zb) / 2; this.f[0] = 0; this.f[1] = -1; this.f[2] = 0;
    this.r[0] = 1; this.r[1] = this.r[2] = 0; this.u[0] = this.u[1] = 0; this.u[2] = -1; this.aspect = W / H; this.roll = 0; this.bk = 0; this.ortho = R;
    this.planes();
  }
  planes() {
    // frustum planes (for culling invisible chunks and items); frustum holds normalized planes for fast sphere tests
    const m = this.vp, pl = this.pl || (this.pl = new Float32Array(24)), fr = this.frustum || (this.frustum = new Float32Array(24));
    for (let i = 0; i < 4; i++) {
      const w = m[i * 4 + 3], a = m[i * 4], b = m[i * 4 + 1], c = m[i * 4 + 2];
      pl[i] = w + a; pl[4 + i] = w - a; pl[8 + i] = w + b; pl[12 + i] = w - b; pl[16 + i] = w + c; pl[20 + i] = w - c;
    }
    for (let p = 0; p < 24; p += 4) {
      const l = Math.hypot(pl[p], pl[p + 1], pl[p + 2]);
      if (l > 0) { const inv = 1 / l; fr[p] = pl[p] * inv; fr[p + 1] = pl[p + 1] * inv; fr[p + 2] = pl[p + 2] * inv; fr[p + 3] = pl[p + 3] * inv; }
      else fr[p] = fr[p + 1] = fr[p + 2] = fr[p + 3] = 0;
    }
  }
  sphereVisible(cx, cy, cz, r) {
    const fr = this.frustum, bk = this.bk;
    if (bk > 0) {
      const de = Math.hypot(cx - this.eye[0], cz - this.eye[2]);
      if (Horizon.box(this, Math.max(0, de - r), de + r, cy + r)) return false;
      const dh = Math.hypot(cx - this.bx, cz - this.bz);
      const d0 = Math.max(0, dh - r - this.bw), d1 = Math.max(0, dh + r - this.bw);
      const drop0 = d0 * d0 * bk, drop1 = d1 * d1 * bk;
      cy -= (drop0 + drop1) * .5;
      r += (drop1 - drop0) * .5;
    }
    for (let p = 0; p < 24; p += 4) if (fr[p] * cx + fr[p + 1] * cy + fr[p + 2] * cz + fr[p + 3] < -r) return false;
    return true;
  }
  boxVisible(x0, y0, z0, x1, y1, z1) {
    const pl = this.pl;
    // on the curved world far things are drawn lower than they really are: test the box where it ends up on screen
    const bk = this.bk;
    if (bk > 0) {
      const dx = Math.max(x0 - this.bx, 0, this.bx - x1), dz = Math.max(z0 - this.bz, 0, this.bz - z1), d0 = Math.max(0, Math.hypot(dx, dz) - this.bw), d1 = d0 + Math.hypot(x1 - x0, z1 - z0);
      if (Horizon.box(this, Math.hypot(dx, dz), Math.hypot(dx, dz) + Math.hypot(x1 - x0, z1 - z0), y1)) return false;   // behind the horizon: the globe hides the whole box (19_horizon.js)
      y1 -= d0 * d0 * bk; y0 -= d1 * d1 * bk;
    }
    for (let i = 0; i < 24; i += 4) { const a = pl[i], b = pl[i + 1], c = pl[i + 2]; if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + pl[i + 3] < 0) return false; }
    return true;
  }
  // a ray from normalized viewport coordinates (-1..1)
  ray(nx, ny) {
    const t = Math.tan(this.fov / 2), a = nx * t * this.aspect, b = ny * t, f = this.f, r = this.r, u = this.u;
    const d = [f[0] + r[0] * a + u[0] * b, f[1] + r[1] * a + u[1] * b, f[2] + r[2] * a + u[2] * b], l = Math.hypot(d[0], d[1], d[2]);
    return [d[0] / l, d[1] / l, d[2] / l];
  }
}

const SUN = (() => { const v = [.5, .8, .33], l = Math.hypot(...v); return v.map(x => x / l); })();
const SKYFOG = [.78, .9, 1];
const M_BLOCK = new Float32Array([.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, 0, 0, 0, 1]);

const Render = {
  rt: { fbo: null, fbo2: null, col: null, dep: null, out: null, w: 0, h: 0, k: 1, ck: 1, big: false },
  far: 1200, near: .35, ortho: 0, fogA: 0, fogD: 0, dpr: 1, vh: 0, time: 0, pixel: store.get('pixel', 300), outline: 1, cur: [0, 0, 1, 1], day: 1,
  tgt: null,       // VR: { w, h — the size of a foreign framebuffer (an XR layer), px — its own sharpness }
  present: null,   // VR: replaces the final blit to the screen (lens distortion, an XR layer)
  // does a pass of this frame draw finer than a game pixel (then the canvas is as large as the screen, see resize)
  fine() { return !!this.present || !!(Optic.on && !VR.two); },
  // The picture of a screen of cw×ch device pixels at a pixel size px: [k screen pixels a game pixel, its width, its height].
  plan(cw, ch, px) { const k = Math.max(1, Math.round(Math.min(cw, ch) / px)); return [k, Math.ceil(cw / k), Math.ceil(ch / k)]; },
  // What it weighs, bytes: the colour targets (the picture, the finished one, its HDR codes) and the depth, plus the canvas itself with
  // its copy for the compositor (b: bytes a pixel of the targets; big: the canvas has the screen's pixels).
  weigh(w, h, cw, ch, b, big) { return w * h * b + (big ? cw * ch : w * h) * 8; },
  scr() { const tg = this.tgt, dpr = Math.min(window.devicePixelRatio || 1, 3); return [tg && tg.w || Math.max(2, Math.round(innerWidth * dpr)), tg && tg.h || Math.max(2, Math.round(innerHeight * dpr)), dpr]; },
  // Every texture that has the picture's size, were the picture drawn at the pixel size px, bytes (Quality.fits asks before a step):
  // the targets and the canvas exactly, the rest (the far pass, the bloom, the HDR twin) by the number of pixels.
  cost(px) {
    const rt = this.rt, S = this.scr(), p = this.plan(S[0], S[1], px), T = Mem.texs, at = rt.w * rt.h || 1;
    return this.weigh(p[1], p[2], S[0], S[1], Glow.fmt()[0] === gl.RGBA16F ? 20 : 16, rt.big) + ((T.far || 0) + (T.bloom || 0) + (T.hdr || 0)) * p[1] * p[2] / at;
  },
  resize() {
    // The scene and the post-processing run at a low resolution (~100k pixels), one game "pixel" = k×k screen pixels.
    // The canvas holds the game's pixels, not the screen's: the browser stretches it k times without smoothing (image-rendering:
    // pixelated, style.css), the very picture a blit to a canvas of the screen's size made, and the canvas with its copy for the
    // compositor weighs k×k times less (a phone at 3 device pixels a point and k = 2: 25 MB → 6). Only a pass that draws finer
    // than a game pixel takes the screen's own (big: the lenses of a phone viewer, an instrument looked through, 79_art.js).
    Hdr.init();
    const tg = this.tgt, S = this.scr(), cw = S[0], ch = S[1], dpr = S[2], p = this.plan(cw, ch, tg && tg.px || this.pixel), k = p[0], rt = this.rt, w = p[1], h = p[2], big = this.fine();
    if (rt.fbo && rt.w === w && rt.h === h && rt.k === k && this.dpr === dpr && this.vh === ch && rt.big === big) return;
    this.dpr = dpr; this.vh = ch; rt.k = k; rt.w = w; rt.h = h; rt.big = big; rt.ck = big ? k : 1;
    if (!(tg && tg.w)) Mem.setTex('rt', this.weigh(w, h, cw, ch, Glow.fmt()[0] === gl.RGBA16F ? 20 : 16, big));
    // held by its lower left corner, as the blit was: the odd pixels past the screen fall off the top and the right
    if (!(tg && tg.w)) { canvas.width = big ? cw : w; canvas.height = big ? ch : h; const s = canvas.style, css = k / dpr; s.top = big ? '' : 'auto'; s.width = big ? '' : w * css + 'px'; s.height = big ? '' : h * css + 'px'; }
    if (rt.fbo) { gl.deleteFramebuffer(rt.fbo); gl.deleteFramebuffer(rt.fbo2); gl.deleteFramebuffer(rt.fbo3); gl.deleteTexture(rt.col); gl.deleteTexture(rt.dep); gl.deleteTexture(rt.out); gl.deleteTexture(rt.hdr); }
    const tex = (ifmt, fmt, type) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, rt.w, rt.h, 0, fmt, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
    };
    rt.col = tex(...Glow.fmt()); rt.dep = tex(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);   // the picture keeps what is over white (19_glow.js)
    rt.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt.col, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, rt.dep, 0);
    rt.out = tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); rt.hdr = tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);   // the finished picture; the codes of its HDR twin (20_hdr.js)
    rt.fbo2 = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo2);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt.out, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, rt.hdr, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    rt.fbo3 = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo3); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt.hdr, 0);
  },
  frame(t, dt) {
    this.time = t; this.resize(); this.far = 1200; this.near = .35; this.fogA = 0; this.ortho = 0; this.occP = null; Shadow.nv = 0; Wx.live = 0;
    Stats.lastDraws = Stats.draws; Stats.lastTris = Stats.tris; Stats.draws = 0; Stats.tris = 0;
    if (typeof Wgpu !== 'undefined' && Wgpu.canFrame()) {
      if (Wgpu.frame(t, dt)) return;
    } else if (typeof Wgpu !== 'undefined') Wgpu.hide();
    const rt = this.rt;
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo); gl.viewport(0, 0, rt.w, rt.h); gl.disable(gl.SCISSOR_TEST);
    gl.depthMask(true); gl.clearColor(.102, .11, .173, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const fr0 = typeof Land !== 'undefined' ? Land.fr : 0;
    if (typeof Land !== 'undefined') Land.fr = 1;
    try { Game.draw(t, dt); } finally { if (typeof Land !== 'undefined') Land.fr = fr0; }
    const hl = Hdr.live(); if (!hl) Hdr.hide();
    Glare.run(rt, hl ? GLOW.bloomHdr : GLOW.bloom);   // what is over white spills around (20_hdr.js)
    // post-processing (outlines + dithering), also at the low resolution
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo2); gl.viewport(0, 0, rt.w, rt.h); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(PPOST.p); const u = PPOST.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rt.col); gl.uniform1i(u.uTex, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, rt.dep); gl.uniform1i(u.uDep, 1);
    Shadow.post(u); gl.uniform2f(u.uRes, rt.w, rt.h); gl.uniform1f(u.uK, 1); gl.uniform1f(u.uNear, this.ortho ? 0 : this.near); gl.uniform1f(u.uFar, this.ortho || this.far); gl.uniform1f(u.uOrtho, this.ortho ? 1 : 0); gl.uniform4fv(u.uOccP, this.occP || OCC0); gl.uniform1f(u.uOutline, this.outline); gl.uniform1f(u.uFogD, this.fogD || 1e9); gl.uniform1f(u.uLevels, 48);
    gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, Glare.tex()); gl.uniform1i(u.uBloom, 13); gl.activeTexture(gl.TEXTURE0); gl.uniform4f(u.uGlow, Glare.gain(), hl ? 1 : 0, GLOW.E, Glare.levels());
    gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (hl) Hdr.present(rt);   // the HDR twin to its canvas (20_hdr.js); the usual picture still goes to the WebGL canvas below
    if (this.present) return this.present(rt);
    if (Optic.draw(rt)) return;   // looking through a spyglass, a kaleidoscope, night vision (79_art.js): its own pass to the screen
    // to the screen: k× upscale without smoothing
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.fbo2); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, rt.w, rt.h, 0, 0, rt.w * rt.ck, rt.h * rt.ck, gl.COLOR_BUFFER_BIT, gl.NEAREST);   // ck: 1 while the browser does the stretching (resize)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },
  // output area in CSS pixels → rectangle at the low resolution; returns the aspect ratio
  view(x, y, w, h) {
    const rt = this.rt, s = this.dpr / rt.k;
    const x0 = Math.max(0, Math.floor(x * s)), x1 = Math.min(rt.w, Math.ceil((x + w) * s));
    const yb = this.vh / rt.k - (y + h) * s, y0 = Math.max(0, Math.floor(yb)), y1 = Math.min(rt.h, Math.ceil(yb + h * s));
    const r = this.cur; r[0] = x0; r[1] = y0; r[2] = Math.max(1, x1 - x0); r[3] = Math.max(1, y1 - y0);
    if (typeof Wgpu !== 'undefined' && Wgpu.rec) { Wgpu.setView(r[0], r[1], r[2], r[3]); return r[2] / r[3]; }
    gl.viewport(r[0], r[1], r[2], r[3]); gl.scissor(r[0], r[1], r[2], r[3]); gl.enable(gl.SCISSOR_TEST);
    return r[2] / r[3];
  },
  sky(cam) {
    if (typeof Wgpu !== 'undefined' && Wgpu.rec) { Wgpu.drawSky(cam); return; }
    if (this.uw) { const c = this.uw; gl.clearColor(c[2], c[3], c[4], 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }   // under water there is no sky: the water itself is the background (the view is scissored)
    if (this.ug) { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }   // under a town: the dark
    gl.useProgram(PSKY.p); const u = PSKY.u, t = Math.tan(cam.fov / 2), r = this.cur;
    const sx = cam.sx || t * cam.aspect, sy = cam.sy || t;   // a VR eye brings its own spans and centre ray (an off-centre, rolled frustum)
    gl.uniform4f(u.uRect, r[0], r[1], r[2], r[3]); gl.uniform3fv(u.uF, cam.sf || cam.f);
    gl.uniform3f(u.uR, cam.r[0] * sx, cam.r[1] * sx, cam.r[2] * sx); gl.uniform3f(u.uU, cam.u[0] * sy, cam.u[1] * sy, cam.u[2] * sy);
    gl.uniform1f(u.uPx, 2 * t / Math.max(1, r[3])); gl.uniform1f(u.uZ, Art.zoom); Planets.tick(); gl.uniform4fv(u.uPl, Planets.u); gl.uniform4fv(u.uPc, Planets.c);
    gl.uniform3fv(u.uSun, Sky.sun); gl.uniform3fv(u.uMoon, Sky.moon); gl.uniform3fv(u.uSunC, Sky.disc); gl.uniform1f(u.uDusk, Sky.dusk); gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uDay, this.day); gl.uniform2fv(u.uCl, Wind.cl); Glow.uni(u, this.day);
    { const fc = this.day * Wx.fog(); gl.uniform1f(u.uFogA, this.fogA); gl.uniform3f(u.uFogC, fc, fc, fc); } Wx.sky(u, cam);
    // the sky writes its depth (the voxels of the clouds; 1 elsewhere), so whatever is drawn after it is in front of a cloud or behind it
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LEQUAL);
  },
  _pk: [0, 0, 0, 0, 0],
  planetK(R, E, w, off) {
    const c = this._pk; if (Math.abs(c[0] - R) < R * .01 && Math.abs(c[1] - E) < 1 && Math.abs(c[2] - w) < 1 && Math.abs(c[3] - off) < 1) return c[4];
    const g = WL0 - 1, e = Math.max(E, g + 1), top = LSY + 4, far = R + off, n = 48;
    let k = 1.6 / R;
    for (let i = 0; i < 30; i++) {
      let hz = -1e9;
      for (let j = 1; j <= n; j++) { const t = far * j / n, d = Math.abs(t - off), D = d > w ? k * (d - w) * (d - w) : 0, a = (g - D - e) / t; if (a > hz) hz = a; }
      if ((top - k * (R - w) * (R - w) - e) / far < hz) break;
      k *= 1.25;
    }
    c[0] = R; c[1] = E; c[2] = w; c[3] = off; c[4] = k; return k;
  },
  // set up the main shader
  // the uniforms of the main fragment shader for a program that shares it (the main one, the sea sheet)
  uni(u, cam, o) {
    gl.uniform2f(u.uLod, 0, 1e9); gl.uniform4f(u.uOwn, 0, 0, 0, 0); gl.uniform1i(u.uOwnT, OWN_U); gl.uniform1f(u.uCov, 0); gl.uniform1f(u.uLFade, cam.ortho ? 48 : 6);
    gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3fv(u.uEye, cam.eye); gl.uniform3fv(u.uSun, Sky.L); gl.uniform3fv(u.uAmb, Wx.ambient()); Wx.bind(u, cam); gl.uniform3fv(u.uSunC, Sky.dc); gl.uniform1f(u.uShOn, Shadow.bind(u, o.sh && !Sky.classic) ? 1 : Sky.classic ? -1 : 0); gl.uniform1f(u.uTime, this.time);
    gl.uniform4fv(u.uWind, Wind.u); gl.uniform2fv(u.uWindP, Wind.ph); if (u.uGust) { gl.uniform4fv(u.uGust, Wind.gs); gl.uniform4fv(u.uGustF, Wind.gf); } if (u.uPart) gl.uniform4fv(u.uPart, Grass.part);
    const dy = this.day, fc = dy * Wx.fog(); gl.uniform1f(u.uDay, dy); Glow.uni(u, dy);
    if (o.planet && o.fogR) {
      cam.bx = o.pc ? o.pc[0] : cam.eye[0]; cam.bz = o.pc ? o.pc[1] : cam.eye[2]; cam.bw = o.pw || o.fogR * .4;
      cam.bk = this.planetK(o.fogR, cam.eye[1], cam.bw, Math.hypot(cam.eye[0] - cam.bx, cam.eye[2] - cam.bz));
      gl.uniform4f(u.uPlanet, cam.bx, cam.bz, cam.bk, cam.bw);
    } else { cam.bk = 0; gl.uniform4f(u.uPlanet, 0, 0, 0, 0); }
    if (o.pc && cam.bk > 0) Horizon.setPreview(cam, o.pc, o.fogR, o.light); else Horizon.set(cam, !o.pc, o.light); Horizon.uni(u, cam);
    if (o.pc) gl.uniform3f(u.uFogO, o.pc[0], LG, o.pc[1]); else gl.uniform3fv(u.uFogO, cam.eye);
    if (o.planet && o.fogR) { gl.uniform3f(u.uFogCol, fc, fc, fc); gl.uniform1f(u.uFogR, 1e9); gl.uniform1f(u.uFogK, 0); }
    else if (o.fogR) { gl.uniform3f(u.uFogCol, fc, fc, fc); gl.uniform1f(u.uFogR, o.fogR); gl.uniform1f(u.uFogK, 0); }
    else { gl.uniform3f(u.uFogCol, .07 + (SKYFOG[0] - .07) * dy, .09 + (SKYFOG[1] - .09) * dy, .2 + (SKYFOG[2] - .2) * dy); gl.uniform1f(u.uFogR, 1e9); gl.uniform1f(u.uFogK, o.fog == null ? .0012 : o.fog); } gl.uniform1f(u.uClipY, o.clipY == null ? 1e9 : o.clipY);
    if (u.uJL) { const j = typeof Jet !== 'undefined' && Jet.light; gl.uniform4fv(u.uJL, j || BM0); gl.uniform4fv(u.uJLC, j ? Jet.LC : BM0); }
    Beam.bind(u);
    if (u.uBm) { const b = this.bm; gl.uniform4fv(u.uBm, b || BM0); gl.uniform4fv(u.uBmC, b ? this.bmC : BM0); }
    if (o.occ) { gl.uniform4fv(u.uOcc, o.occ); gl.uniform3fv(u.uOccK, o.occK); } else { gl.uniform4f(u.uOcc, 0, 0, 0, 0); gl.uniform3f(u.uOccK, 0, 0, 0); }
    if (o.cut) { gl.uniform4fv(u.uCut, o.cut); if (o.cut2) gl.uniform4fv(u.uCut2, o.cut2); else gl.uniform4f(u.uCut2, 0, 0, 0, 0); } else gl.uniform4f(u.uCut, 0, 0, 0, 0);
    if (o.grid) gl.uniform4fv(u.uGrid, o.grid); else gl.uniform4f(u.uGrid, 0, 0, 0, 0);
    gl.uniform4f(u.uTint, 0, 0, 0, 0); gl.uniform1f(u.uAlpha, 1); gl.uniform1f(u.uShow, 1); gl.uniform1f(u.uLit, 1); gl.uniform1f(u.uFeedOn, 0); gl.uniform1i(u.uFeed, 3);
    gl.uniform4fv(u.uSw, Sea.sw); gl.uniform4fv(u.uSw2, Sea.sw2); gl.uniform4f(u.uSeaZ, Sea.cx, Sea.cz, Sea.R, Sea.cnr ? 1 : 0); gl.uniform4fv(u.uRip, Splash.rip); if (u.uBio) gl.uniform4fv(u.uBio, Sea.bio);
    if (o.uw) { gl.uniform4f(u.uUW, o.uw[0], o.uw[1], 0, 1); gl.uniform3f(u.uUWC, o.uw[2], o.uw[3], o.uw[4]); } else gl.uniform4f(u.uUW, 0, 0, 0, 0);
  },
  main(cam, o) {
    o = o || {}; this.lcam = cam; this.lo = o;
    if (typeof Wgpu !== 'undefined' && Wgpu.rec) { Wgpu.setScene(cam, o); return; }
    gl.useProgram(PM.p); const u = PM.u; this.uni(u, cam, o);
    gl.uniformMatrix4fv(u.uModel, false, M_BLOCK);
    LightTex.bind(o.light, o.light ? 1 : 0);
    if (o.clipY != null) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
  },
  blend(on) {
    if (typeof Wgpu !== 'undefined' && Wgpu.rec) { Wgpu.setBlend(on); return; }
    if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); } else { gl.disable(gl.BLEND); gl.depthMask(true); }
  },
  // a box: edges (wire) or translucent faces
  box(cam, x, y, z, w, h, d, rgba, wire) {
    if (typeof Wgpu !== 'undefined' && Wgpu.rec) { Wgpu.drawBox(cam, x, y, z, w, h, d, rgba, wire); return; }
    gl.useProgram(PFLAT.p); const u = PFLAT.u;
    gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3f(u.uOff, x, y, z); gl.uniform3f(u.uSize, w, h, d); gl.uniform4fv(u.uColor, rgba);
    if (wire) { gl.bindVertexArray(Cube.lines); gl.drawElements(gl.LINES, 24, gl.UNSIGNED_SHORT, 0); }
    else { gl.bindVertexArray(Cube.tris); gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0); }
  },
};

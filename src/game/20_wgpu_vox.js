// ---------- WGSL shaders (part 2): 1:1 port of FS_MAIN procedural voxel materials, 4-cascade PCSS shadows & cloud lighting ----------
// Zero Phong glare on matte blocks: non-emissive surfaces clamp at <= 1.0 just like FS_MAIN ("lit, not shining").

const WGSL_SCENE_HEAD = `
struct SceneU {
  vp: mat4x4f,              // 0..15
  eye: vec4f,               // 16..19: xyz = eye, w = day
  sun: vec4f,               // 20..23: xyz = Sky.L, w = time
  amb: vec4f,               // 24..27: xyz = Wx.ambient(), w = shOn (1=shadows, 0=plain, -1=classic)
  sunC: vec4f,              // 28..31: xyz = Sky.dc, w = clipY
  planet: vec4f,            // 32..35: bx, bz, bk, bw
  fogC: vec4f,              // 36..39: rgb = fogCol, w = fogR
  fogO: vec4f,              // 40..43: xyz = fogO, w = fogK
  wind: vec4f,              // 44..47: Wind.u
  windP: vec4f,             // 48..51: xy = Wind.ph, z = uGlowE, w = uGlowX
  lSize: vec4f,             // 52..55: xyz = lv size, w = lMix
  lOrg: vec4f,              // 56..59: xyz = lv origin, w = lFade
  lWrap: vec4f,             // 60..63: xy = wrap, z = uwY, w = uwOn
  uwC: vec4f,               // 64..67: xyz = uwCol, w = uwDens
  cut: vec4f,               // 68..71: roof/preview cut
  cut2: vec4f,              // 72..75
  grid: vec4f,              // 76..79: build grid
  shM: array<mat4x4f, 4>,   // 80..143: 3 static cascades + 1 movers cascade
  shP: array<vec4f, 4>,     // 144..159: R, 2*ZR, bias, normOff
  shL: vec4f,               // 160..163: layer indices [l0, l1, l2, 4]
  shN: vec4f,               // 164..167: xyz = Nr, w = neonClock
  wxO: vec4f,               // 168..171: x = nl, y = rainEye, z = snow, w = live
  wxL: array<vec4f, 5>,     // 172..191: xyz = corner_x, corner_z, inv_side
  gust: array<vec4f, 4>,    // 192..207: Wind.gs, the fronts
  gustF: vec4f,             // 208..211: Wind.gf, the axis of the wind and the origin
  wave: array<vec4f, 3>,    // 212..223: Wind.wv, the waves
  part: array<vec4f, 8>,    // 224..255: Grass.part, who walks through the plants
  bl: vec4f,                // 256..259: Blade.lens: the angle of a pixel, how far the turf goes, 1 = a map from above, density
  sunB: vec4f,              // 260..263: xyz = where a sunflower looks, w = how far the ground lies under blades (0: it does not)
};
@group(0) @binding(0) var<uniform> sc: SceneU;
@group(0) @binding(1) var ownTex: texture_2d<u32>;
@group(0) @binding(2) var lightTex: texture_3d<f32>;
@group(0) @binding(3) var lightSmp: sampler;
@group(0) @binding(4) var shTex: texture_depth_2d_array;
@group(0) @binding(5) var wxTex: texture_2d_array<f32>;

${WIND_WGSL}
// what a blade says to shadeVox beside its colour (23_blade_wgsl.js): rgb = the colour of its own glow, w = how strong; its material is MAT_BLADE
var<private> bladeGlow: vec4f = vec4f(0.0);
const MAT_BLADE = 31;

const FOGB = array<f32, 16>(0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5);
const LUM_TAB = array<f32, 32>(
  1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,10,
  1,1,1.6,1, 1,5,1,1, 3,4,1,4, 2.6,1,1,1
);

fn nrmOf(ni: u32) -> vec3f {
  switch (ni) {
    case 0u: { return vec3f(1,0,0); } case 1u: { return vec3f(-1,0,0); }
    case 2u: { return vec3f(0,1,0); } case 3u: { return vec3f(0,-1,0); }
    case 4u: { return vec3f(0,0,1); } default: { return vec3f(0,0,-1); }
  }
}

fn h3(p0: vec3f) -> f32 { var p = fract(p0 * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
fn fgn3(p: vec3f) -> f32 {
  let i = floor(p); var f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(h3(i), h3(i + vec3f(1,0,0)), f.x), mix(h3(i + vec3f(0,1,0)), h3(i + vec3f(1,1,0)), f.x), f.y),
    mix(mix(h3(i + vec3f(0,0,1)), h3(i + vec3f(1,0,1)), f.x), mix(h3(i + vec3f(0,1,1)), h3(i + vec3f(1,1,1)), f.x), f.y), f.z);
}
fn fogNW(d: vec3f, t: f32) -> f32 {
  let q = floor(d * 70.0) / 70.0;
  return fgn3(q * 4.5 + vec3f(t * 0.05, -t * 0.03, t * 0.04)) * 0.62 + fgn3(q * 11.0 - vec3f(t * 0.08, t * 0.03, -t * 0.06)) * 0.38;
}
fn fogCW(base: vec3f, n: f32) -> vec3f {
  return mix(base, mix(vec3f(0.06, 0.07, 0.14), vec3f(0.76, 0.84, 0.94), base.r), floor(smoothstep(0.36, 0.6, 1.0 - n) * 3.0 + 0.5) / 3.0);
}
fn mod1(x: f32, y: f32) -> f32 { return x - y * floor(x / y); }
fn mod2(x: vec2f, y: f32) -> vec2f { return x - y * floor(x / y); }

fn emitW(c: vec3f, L: f32) -> vec3f {
  if (sc.windP.z <= 0.0001) { return c; }
  return c * pow(max(1.0 + (L - 1.0) * sc.windP.w, 1.0), sc.windP.z);
}
fn seenW(day: f32, sky: f32) -> f32 { let d = 1.0 - clamp(day, 0.0, 1.0) * clamp(sky, 0.0, 1.0); return d * d; }

// ---- 4-cascade shadow map lookup (mirrors shStill + shMove in 20_gl.js) ----
fn shLoad(uv: vec2f, layer: f32, shSz: f32) -> f32 {
  let c = clamp(uv, vec2f(0.0), vec2f(0.9999));
  return textureLoad(shTex, vec2i(c * shSz), i32(layer + 0.5), 0);
}
fn shTap(uv: vec2f, layer: f32, z: f32, shSz: f32) -> f32 {
  return select(0.0, 1.0, z <= shLoad(uv, layer, shSz));
}
fn shStill(p: vec3f, n: vec3f, rnd: f32, open: f32, shSz: f32, one: bool) -> f32 {   // one: a single tap is enough (a blade)
  var l = 0;
  var s = (sc.shM[0] * vec4f(p + n * sc.shP[0].w, 1.0)).xyz;
  if (max(abs(s.x), abs(s.y)) > 0.95 || s.z > 1.0) {
    l = 1; s = (sc.shM[1] * vec4f(p + n * sc.shP[1].w, 1.0)).xyz;
    if (max(abs(s.x), abs(s.y)) > 0.95 || s.z > 1.0) {
      l = 2; s = (sc.shM[2] * vec4f(p + n * sc.shP[2].w, 1.0)).xyz;
    }
  }
  let edge = max(abs(s.x), abs(s.y));
  if (edge > 0.99) { return 1.0; }
  if (s.z > 1.0) { return open; }
  let uv = vec2f(s.x * 0.5 + 0.5, 0.5 - s.y * 0.5);
  let sz01 = s.z * 0.5 + 0.5;
  let P = sc.shP[l];
  let L = sc.shL[l];
  let z = sz01 - P.z;
  if (one) { return mix(shTap(uv, L, z, shSz), 1.0, select(0.0, smoothstep(0.85, 0.99, edge), l == 2)); }
  if (l == 2) { return mix(shTap(uv, L, z, shSz), 1.0, smoothstep(0.85, 0.99, edge)); }

  let fraw = (sc.shM[l + 1] * vec4f(p + n * sc.shP[l + 1].w, 1.0)).xyz;
  let fuv = vec2f(fraw.x * 0.5 + 0.5, 0.5 - fraw.y * 0.5);
  let fz = fraw.z * 0.5 + 0.5;
  let Q = sc.shP[l + 1];
  let fd = shLoad(fuv, sc.shL[l + 1], shSz);
  if (fz < 1.0 && fd < fz - Q.z && sz01 - (fz - fd) * Q.y / P.y < sc.shN[l]) { return 0.0; }

  let a = 0.4 + 1.5708 * floor(rnd * 4.0) * 0.25;
  let sr = 0.6 / P.x;
  let r0 = vec2f(cos(a), sin(a)); let r1 = vec2f(-r0.y, r0.x);
  var zb = 0.0; var nb = 0.0; var d = 0.0;
  d = shLoad(uv, L, shSz); if (d < z) { zb += d; nb += 1.0; }
  d = shLoad(uv + r0 * sr, L, shSz); if (d < z) { zb += d; nb += 1.0; }
  d = shLoad(uv - r0 * sr, L, shSz); if (d < z) { zb += d; nb += 1.0; }
  d = shLoad(uv + r1 * sr, L, shSz); if (d < z) { zb += d; nb += 1.0; }
  d = shLoad(uv - r1 * sr, L, shSz); if (d < z) { zb += d; nb += 1.0; }
  if (nb < 0.5) { return 1.0; }
  let pen = clamp((sz01 - zb / nb) * P.y * 0.03, 0.06, 0.9) * 0.5 / P.x;
  return (shTap(uv + r0 * pen, L, z, shSz) + shTap(uv - r0 * pen, L, z, shSz) + shTap(uv + r1 * pen, L, z, shSz) + shTap(uv - r1 * pen, L, z, shSz)) * 0.25;
}
fn shMove(p: vec3f, n: vec3f, rnd: f32, shSz: f32) -> f32 {
  let s = (sc.shM[3] * vec4f(p + n * sc.shP[3].w, 1.0)).xyz;
  if (max(abs(s.x), abs(s.y)) >= 0.98 || s.z >= 1.0) { return 1.0; }
  let uv = vec2f(s.x * 0.5 + 0.5, 0.5 - s.y * 0.5);
  let sz01 = s.z * 0.5 + 0.5;
  let L = sc.shL.w; let z = sz01 - sc.shP[3].z;
  let d = shLoad(uv, L, shSz);
  if (d >= z) { return 1.0; }
  let r = (sz01 - d) * sc.shP[3].y * 0.004625 * 0.5 / sc.shP[3].x;
  if (r * sc.shP[3].x < 0.1) { return 0.0; }
  let a = 0.4 + 1.5708 * rnd;
  let r0 = vec2f(cos(a), sin(a)) * r; let r1 = vec2f(-r0.y, r0.x);
  let k = 9.0
    - shTap(uv + r0 * 0.4, L, z, shSz) - shTap(uv - r0 * 0.4, L, z, shSz)
    - shTap(uv + r1 * 0.4, L, z, shSz) - shTap(uv - r1 * 0.4, L, z, shSz)
    - shTap(uv + (r0 + r1) * 0.6, L, z, shSz) - shTap(uv - (r0 + r1) * 0.6, L, z, shSz)
    - shTap(uv + (r0 - r1) * 0.6, L, z, shSz) - shTap(uv - (r0 - r1) * 0.6, L, z, shSz);
  return 1.0 - k / 9.0 * (1.0 - smoothstep(0.8, 1.0, sz01));
}
fn shadowW(p: vec3f, n: vec3f, rnd: f32, open: f32, one: bool) -> f32 {
  let shSz = f32(textureDimensions(shTex).x);
  let m = shMove(p, n, rnd, shSz);
  if (m <= 0.0) { return 0.0; }
  return m * shStill(p, n, rnd, open, shSz, one);
}

// ---- Weather cloud clipmap (mirrors 19_wx.js WXL) ----
fn wxMapW(p: vec2f) -> vec4f {
  if (sc.wxO.w <= 0.0) { return vec4f(0.0); }
  var a = vec4f(0.0); var left = 1.0; let nl = i32(sc.wxO.x + 0.5);
  for (var l = 0; l < 5; l = l + 1) {
    if (l >= nl) { break; }
    let q = (p - sc.wxL[l].xy) * sc.wxL[l].z;
    let e = min(q, vec2f(1.0) - q);
    let k = clamp(min(e.x, e.y) * 14.0, 0.0, 1.0);
    if (k > 0.0) {
      a += textureSampleLevel(wxTex, lightSmp, clamp(q, vec2f(0.002), vec2f(0.998)), l, 0.0) * (left * k);
      left *= 1.0 - k;
      if (left < 0.004) { break; }
    }
  }
  return a * min(sc.wxO.w, 1.0);
}
fn wxLitW(w: vec4f) -> vec3f {
  let c = smoothstep(0.100, 0.550, w.r);
  let gm = 0.400 * smoothstep(0.200, 0.750, w.r) + 0.200 * w.g + 0.400 * w.b;
  let g = 1.0 - 0.250 * gm;
  return vec3f((1.0 - 0.200 * c - 0.220 * w.b) * g, 1.0 - 0.880 * c, (1.0 - 0.300 * c - 0.200 * w.b) * g);
}

// ---- Exact FS_MAIN voxel shading (all 30 procedural materials, 4-cascade shadows, 3D LightVol, matte clamp <= 1.0) ----
// how far the ground at a point shows its own pattern: 0 under the blades (23_blade.js), 1 beyond them
fn turfK(p: vec3f) -> f32 { return select(1.0, smoothstep(sc.sunB.w * 0.45, sc.sunB.w * 0.9, distance(p, sc.eye.xyz)), sc.sunB.w > 0.0); }
fn shadeVox(
  wpos: vec3f, vpos: vec3f, vN0: vec3f, wn0: vec3f, baseCol: vec3f, ao0: f32,
  mat: f32, rot: f32, lit: f32, alpha: f32, covB: f32, show0: f32, mix2: f32,
  tint: vec4f, pw: vec3f, fragPos: vec2f
) -> vec4f {
  if (wpos.y > sc.sunC.w) { discard; }
  if (sc.cut.w > 0.0 && distance(wpos.xz, sc.cut.xy) < sc.cut.w && wpos.y > sc.cut.z + max(0.0, distance(wpos.xz, sc.cut2.xy) - sc.cut2.z) * sc.cut2.w) { discard; }

  var t = floor(vpos - vN0 * 0.5);
  var an = abs(vN0);
  if (rot > 0.5 && rot < 1.5) { t = t.zyx; an = an.zyx; }
  let ab = select(select(t.xy, t.xz, an.y > 0.5), t.zy, an.x > 0.5);
  let m = clamp(i32(mat + 0.5), 0, 31);
  var c = baseCol;
  var al = 1.0; var em = 0.0; var gw = 0.0; var ao = ao0;
  let n1 = h3(t);
  let uTime = sc.sun.w; let uDay = sc.eye.w;

  if (m == 0 || m == 23) { c *= 0.97 + 0.06 * n1; }
  else if (m == 1) { // brick
    let row = floor(ab.y / 2.0); let xx = ab.x + mod1(row, 2.0) * 2.0;
    c *= 0.8 + 0.3 * h3(vec3f(floor(xx / 4.0), row, 3.0));
    if (mod1(ab.y, 2.0) < 0.5) { c *= 0.9; }
    if (mod1(xx, 4.0) < 0.5) { c *= 0.93; }
  } else if (m == 2) { // wood planks
    let pl = floor(ab.y / 4.0); let ph = h3(vec3f(pl, 1.0, an.x * 7.0 + an.y * 3.0));
    c *= 0.88 + 0.2 * ph; c *= 0.96 + 0.08 * h3(vec3f(floor(ab.x / 3.0 + ph * 5.0), ab.y, 2.0));
    if (mod1(ab.y, 4.0) < 0.5) { c *= 0.87; }
    if (mod1(ab.x + floor(ph * 24.0), 24.0) < 0.5) { c *= 0.87; }
  } else if (m == 3) { // tiles
    let q = mod2(ab, 8.0);
    if (q.x < 0.5 || q.y < 0.5) { c *= 0.76; }
    else { c *= 0.95 + 0.08 * h3(vec3f(floor(ab / 8.0), 5.0)); if (q.x < 1.5 && q.y > 6.5) { c *= 1.07; } }
  } else if (m == 4 || m == 30) { // grass, and a field of a far tile (MAT_CROP: here in the mean colour of its year) (soil with green edge on sides + wind wave bands on top)
    let ty = mod1(t.y, 4.0);
    if (an.y < 0.5 && ty < select(3.0, 1.0, sc.sunB.w > 0.0) - step(0.6, h3(vec3f(ab.x, 7.0, floor(t.y / 4.0))))) {
      c = vec3f(0.43, 0.31, 0.2) * (0.85 + 0.3 * n1);
    } else {
      let tk = turfK(wpos);   // under the blades the ground is plain and in their shade
      c *= mix(0.8, 0.84 + 0.32 * n1, tk); if (h3(t * 1.7 + 3.0) > 0.88) { c *= 1.0 + 0.16 * tk; }
      if (an.y > 0.5) {
        let k = 1.0 - smoothstep(500.0, 900.0, distance(wpos.xz, sc.eye.xz));
        if (k > 0.0) { c *= 1.0 + 0.3 * k * min(sc.wind.z, 1.4) * (floor(waveAt(floor(wpos.xz * 2.0) * 0.5) * 5.0 + 0.5) * 0.2 - 0.4); }
      }
    }
  } else if (m == 5) { c *= 0.78 + 0.3 * h3(floor(t / 2.0)); c *= 0.95 + 0.1 * n1; }
  else if (m == 6) { c *= 0.92 + 0.12 * n1; }
  else if (m == 7) { c *= 0.94 + 0.05 * n1; if (mod1(ab.x + ab.y, 7.0) < 1.0) { c *= 1.14; } }
  else if (m == 8) { al = 0.26; if (mod1(ab.x - ab.y, 13.0) < 2.0) { c = mix(c, vec3f(1.0), 0.5); al = 0.42; } }
  else if (m == 26) { al = 0.09; if (mod1(ab.x - ab.y, 37.0) < 1.0) { c = mix(c, vec3f(1.0), 0.4); al = 0.2; } }
  else if (m == 29) { al = ao0 * (0.72 + 0.56 * h3(floor((wpos - wn0 * 0.5) * 0.5))); ao = 1.0; c *= 0.95 + 0.08 * n1; }
  else if (m == 9) { // water: stepped waves, waterfalls, sky Fresnel & sun sparkles
    let wv = sin(t.x * 0.9 + uTime * 1.6) + sin(t.z * 1.1 - uTime * 1.3) + sin((t.x + t.z) * 0.5 + uTime * 0.7);
    c *= 0.92 + 0.07 * floor(wv + 0.5); al = 0.66;
    if (an.y > 0.5 && wv > 2.1) { c = mix(c, vec3f(1.0), 0.55); al = 0.8; }
    if (an.y < 0.5) {
      let fl = h3(vec3f(ab.x, floor((ab.y + uTime * 46.0) / 6.0), 3.0)); al = 0.78;
      if (fl > 0.55) { c = mix(c, vec3f(1.0), 0.25 + 0.5 * fl); al = 0.92; }
    } else {
      let V = normalize(sc.eye.xyz - wpos);
      var fr = 1.0 - clamp(V.y, 0.0, 1.0); fr = floor(fr * fr * fr * 5.0 + 0.5) / 5.0;
      c = mix(c, vec3f(0.74, 0.88, 1.0), fr * 0.42); al = mix(al, max(al, 0.94), fr);
      let gq = floor(wpos.xz * 2.0);
      let gl = dot(normalize(vec3f(-V.x, V.y, -V.z)), sc.sun.xyz);
      if (gl > 0.95 && h3(vec3f(gq, floor(uTime * 5.0))) > 1.03 - (gl - 0.95) * 3.0) {
        c = mix(c, vec3f(1.5, 1.45, 1.25), uDay * 0.8); al = 1.0;
      }
    }
  } else if (m == 10) { c *= 0.93 + 0.08 * mod1(t.x + t.y + t.z, 2.0) + 0.05 * n1; }
  else if (m == 11) { // roof tiles
    let row = floor(ab.y / 3.0); let xx = ab.x + mod1(row, 2.0) * 2.0;
    c *= 0.8 + 0.3 * h3(vec3f(floor(xx / 4.0), row, 4.0));
    if (mod1(xx, 4.0) < 0.5) { c *= 0.82; }
    if (mod1(ab.y, 3.0) < 0.5) { c *= 0.85; }
  } else if (m == 12) { c *= 0.82 + 0.3 * n1; c *= 0.92 + 0.16 * h3(floor(t / 3.0)); }
  else if (m == 13) { c *= 0.94 + 0.1 * n1; if (h3(t + 11.0) > 0.95) { c *= 0.8; } }
  else if (m == 14) { // leaves
    c *= 0.72 + 0.5 * n1;
    if (h3(t + 5.0) > 0.86) { c *= 0.62; }
    if (h3(t + 9.0) > 0.93) { c *= 1.3; }
    if (rot > 1.5) { c *= 1.0 + 0.09 * min(sc.wind.z, 1.4) * sin(sc.wind.w * (4.0 + 3.0 * n1) + n1 * 40.0); }
  } else if (m == 15) { em = 1.0; c *= mix(0.22, 1.2, lit); }
  else if (m == 16) { c *= 0.96 + 0.05 * n1; let vv = abs(fract((ab.x + ab.y * 0.6 + h3(floor(t / 4.0)) * 3.0) / 9.0) - 0.5); if (vv < 0.06) { c *= 0.82; } }
  else if (m == 17) { c *= 0.93 + 0.08 * h3(floor(t / 2.0)); }
  else if (m == 18) { em = 1.0; let q = vec3f(floor(ab / 2.0), floor(uTime * 1.5)); c = mix(c * 0.2, mix(c, vec3f(h3(q), h3(q + 7.0), h3(q + 13.0)), 0.7), lit); }
  else if (m == 19) { c *= 0.9 + 0.14 * h3(vec3f(floor(ab.y / 4.0), 2.0, 2.0)); if (mod1(ab.y, 4.0) < 0.5) { c *= 0.8; } c *= 0.97 + 0.05 * n1; }
  else if (m == 20) {
    let sh = floor(ab.y / 8.0); let bi = floor((ab.x + sh * 3.0) / 1.5);
    let bc = 0.5 + 0.5 * cos(6.2832 * (h3(vec3f(bi, sh, 1.0)) + vec3f(0.0, 0.33, 0.67)));
    c = mix(c, bc, 0.75) * (0.82 + 0.18 * n1);
  } else if (m == 21) { em = 1.0; c = mix(vec3f(1.0, 0.32, 0.05), vec3f(1.0, 0.9, 0.35), h3(vec3f(ab.x, ab.y, floor(uTime * 9.0)))); }
  else if (m == 22) { c *= select(0.7, 1.0, mod1(floor(ab.x / 4.0) + floor(ab.y / 4.0), 2.0) < 0.5); c *= 0.97 + 0.05 * n1; }
  else if (m == 25) {
    em = 1.0; let q = floor(t / 3.0); let pl = h3(q); let heat = 0.5 + 0.5 * sin(uTime * (0.25 + pl * 0.5) + pl * 40.0);
    c = mix(vec3f(1.0, 0.62, 0.12), vec3f(0.62, 0.1, 0.03), smoothstep(0.3, 0.8, pl * 0.55 + heat * 0.5)) * (0.86 + 0.28 * h3(t));
  } else if (m == 27) {
    if (uDay < 0.65) { em = 1.0; } else { c = mix(c, vec3f(dot(c, vec3f(0.3, 0.5, 0.2))), 0.45) * 0.62; }
  } else if (m == 24) {
    let ph = h3(floor(wpos / 5.0) + 2.0);
    gw = (0.66 + 0.34 * sin(uTime * (0.5 + ph) + ph * 40.0)) * select(0.8 + 0.3 * n1, 1.5, h3(t + 5.0) > 0.78);
    c = mix(c, vec3f(dot(c, vec3f(0.3, 0.5, 0.2))) * 0.9, 0.5 * uDay) * (0.8 + 0.25 * n1);
  } else if (m == 28) {
    let cu = h3(floor(t / 2.0) + 7.0); let ph = h3(floor(wpos / 7.0) + 4.0);
    let br = 0.3 + 0.12 * sin(uTime * (0.3 + 0.3 * ph) + ph * 40.0);
    if (cu * 0.7 + n1 * 0.3 < 0.4) { gw = br * 0.08; c = vec3f(0.37, 0.32, 0.28) * (0.8 + 0.4 * n1); }
    else { gw = br * (0.4 + 0.8 * cu); c = mix(c, vec3f(dot(c, vec3f(0.3, 0.5, 0.2))), 0.5) * (0.26 + 0.14 * cu + 0.08 * n1); }
  }

  if (em > 0.5) {
    let pk = max(max(c.r, c.g), max(c.b, 1.0));
    c = emitW(c / pk, mix(1.0, LUM_TAB[u32(m)] * pow(pk, 2.2), lit));
  }

  let wx = wxMapW(wpos.xz - sc.eye.xz);
  let wl = wxLitW(wx);
  var wo = 1.0;
  let cvb = max(rot, covB);
  let cov = cvb > 223.5;

  if (em < 0.5) {
    c = mix(c, baseCol * 0.94, smoothstep(2.0, 5.0, max(pw.x, max(pw.y, pw.z))));
    var lg = vec4f(1.0, 0.0, 0.0, 1.0);
    let alb = c;
    let sp = select((floor(wpos * 4.0 + wn0 * 0.5) + 0.5) * 0.25, wpos + vec3f(0.0, 0.12, 0.0), m == MAT_BLADE);
    if (cov) { lg = vec4f(0.0, (cvb - 224.0) / 31.0, 0.0, 0.0); }
    if (sc.lSize.w > 0.5) {
      let lp = sp + wn0 * 0.5 - sc.lOrg.xyz;
      let e = min(lp, sc.lSize.xyz - lp);
      let fade = clamp(min(e.x, min(e.y, e.z)) / max(sc.lOrg.w, 1.0), 0.0, 1.0);
      if (fade > 0.001) {
        let uvw = vec3f(fract((lp.x + sc.lWrap.x) / sc.lSize.x), fract((lp.z + sc.lWrap.y) / sc.lSize.z), clamp(lp.y / sc.lSize.y, 0.002, 0.998));
        lg = mix(lg, textureSampleLevel(lightTex, lightSmp, uvw, 0.0), fade);
      }
    }
    if (sc.lWrap.w > 0.5 && wpos.y < sc.lWrap.z) { lg.r = max(lg.r, 0.8); }
    let ad = seenW(uDay, lg.r);
    var wn = normalize(wn0);
    if (m == 29) { wn = normalize(wn0 * 0.4 + vec3f(0.0, 1.0, 0.0)); }
    if (m == 4 && sc.sunB.w > 0.0 && wn0.y > -0.5) { wn = normalize(mix(vec3f(0.0, 1.0, 0.0), wn, turfK(wpos) + 0.001)); }   // the side of a sod among the blades takes the light as they do
    let ndl = dot(wn, sc.sun.xyz);
    let ind = 0.87 + 0.09 * wn.y + 0.05 * wn.x;
    var sh = 0.0;
    if (ndl > 0.0 && !(cov && lg.r < 0.004)) {
      if (sc.amb.w > 0.5 && m != 29) { sh = shadowW(sp, wn0, n1, lg.r, m == MAT_BLADE); }
      else { sh = lg.r; }
    }
    wo = lg.a;
    c *= 1.0 - 0.160 * wx.g * wo * (1.0 - sc.wxO.z);
    var litV = sc.amb.xyz * (ind * (0.39 + 0.61 * lg.r) * (1.0 + 0.75 * (1.0 - lg.a)) * wl.x) + sc.sunC.xyz * (max(ndl, 0.0) * sh * wl.y);
    if (sc.amb.w < -0.5) {
      litV = sc.amb.xyz * wl.z * ((0.39 + 0.61 * lg.r) * mix(ind, select(0.72 + 0.32 * ndl, 0.9, wn.y < -0.5), lg.r));
    }
    c *= max(litV, vec3f(1.0, 0.86, 0.62) * (0.28 + 0.9 * lg.g) * ind) * ao;
    c += alb * vec3f(0.3, 0.95, 0.8) * lg.b * ao * ad;
    if (m == MAT_BLADE) { gw = bladeGlow.w; }
    let gp = select(select(baseCol, vec3f(0.3, 0.82, 1.0), m == 9), bladeGlow.rgb, m == MAT_BLADE) * gw * ad;
    let lumG = select(select(3.0, 2.6, m == 28), 2.6, m == 9);
    c = min(c + gp, vec3f(1.0)) + emitW(gp, lumG) - gp;
  }

  if (sc.grid.w > 0.0) {
    let gd = distance(wpos, sc.grid.xyz);
    if (gd < sc.grid.w) {
      let g = abs(fract(wpos + 0.5) - 0.5);
      let ln = step(g, vec3f(0.032)) * (1.0 - step(vec3f(0.5), abs(wn0)));
      let fade = 1.0 - smoothstep(sc.grid.w * 0.3, sc.grid.w, gd);
      let lum = dot(c, vec3f(0.3, 0.6, 0.1));
      c = mix(c, select(vec3f(1.0), vec3f(0.25, 0.3, 0.45), lum > 0.6), max(ln.x, max(ln.y, ln.z)) * fade * 0.5);
    }
  }

  let fd = distance(wpos, sc.eye.xyz);
  let fw2 = select(0.0, smoothstep(sc.fogC.w * ${FADE0}, sc.fogC.w * ${FADE1}, distance(wpos, sc.fogO.xyz)), sc.fogC.w < 1e8);   // the end of the view of a flat world, as in FS_MAIN
  if (sc.lWrap.w > 0.5) {
    let dw = sc.lWrap.z - wpos.y;
    if (dw > 0.0) {
      if (wn0.y > 0.5 && m != 9) {
        let q = floor(wpos.xz * 2.0) * 0.5 + wpos.y * 0.37; let tq = floor(uTime * 8.0) * 0.1;
        let ca = sin(q.x * 0.55 + 1.7 * sin(q.y * 0.31 + tq)) + sin(q.y * 0.6 + 1.7 * sin(q.x * 0.27 - tq * 0.8));
        c += vec3f(0.85, 1.0, 0.8) * floor(smoothstep(0.42, 0.0, abs(ca)) * 3.0 + 0.5) / 3.0 * uDay * 0.45 * exp(-dw * 0.022);
      }
      c *= exp(-dw * vec3f(0.02, 0.006, 0.003));
    }
    c *= exp(-fd * vec3f(0.012, 0.003, 0.001));
    c = mix(sc.uwC.xyz, c, exp(-fd * sc.uwC.w));
  } else {
    if (!cov) {
      c = mix(c, mix(vec3f(0.08, 0.09, 0.14), vec3f(0.52, 0.57, 0.65), uDay), 0.8 * (0.5 * wx.g + 0.5 * sc.wxO.y) * (1.0 - exp(-fd * 0.0035)) * (0.25 + 0.75 * wo));
    }
    let fcol = sc.fogC.rgb;
    let fk = max(select(1.0 - exp(-fd * sc.fogO.w), 0.0, cov), fw2);
    c = mix(c, fcol, clamp(fk, 0.0, 1.0));
  }
  c = mix(c, tint.rgb, tint.a);
  let outA = select(select(al * alpha, 0.74 - 0.24 * mix2, mix2 > 0.0 && al * alpha > 0.99), 0.5, show0 < 0.999);
  return vec4f(max(c, vec3f(0.0)), outA);
}
`;

// a draw of the land: its place in the list of draws, and where it ends (the quads, WGSL_VOX_Q, and the blades, 23_blade_wgsl.js)
const WGSL_LAND_HEAD = WGSL_SCENE_HEAD + `
struct QDraw { model: mat4x4f, lod: vec4f, lodQ: vec4f, own: vec4f };
@group(1) @binding(0) var<storage, read> qDraws: array<QDraw>;
struct QIdx { idx: u32, pad0: u32, pad1: u32, pad2: u32 };
@group(2) @binding(0) var<uniform> qCur: QIdx;
// where a draw of the land ends: the ring of its level of detail, and the columns another level owns; what is left out is discarded.
// Returns how far the texel stands in the seam of two levels
fn lodCut(dr: QDraw, wpos: vec3f, wn: vec3f, fpos: vec2f) -> f32 {
  var mix2 = 0.0;
  if (dr.lod.x != 0.0 || dr.lod.y < 1e8 || dr.own.x != 0.0 || dr.own.y > 0.0) {
    let lp = vec2i(fpos) >> vec2u(1u);
    let dw = distance(wpos.xz, sc.eye.xz);
    let ld = dw * (1.0 + (FOGB[u32(lp.x & 3) + u32(lp.y & 3) * 4u] / 16.0 - 0.47) * 0.1);
    var lin = abs(dr.lod.x);
    if (lin > 0.0) {
      let qb = select(0.0, 1.0, wpos.x >= dr.lodQ.x) + select(0.0, 2.0, wpos.z >= dr.lodQ.y);
      if (mod1(floor(dr.lodQ.z / exp2(qb)), 2.0) < 0.5) { lin = 0.0; }
    }
    if (select(ld, dw, dr.lod.x < 0.0) < lin || ld >= dr.lod.y) { discard; }
    if (dr.own.w > 0.5 && (dr.own.y > 0.0 || (dr.own.x != 0.0 && select(ld, dw, dr.own.x < 0.0) < abs(dr.own.x)))) {
      let oq = wpos.xz - wn.xz * 0.5;
      if (max(abs(oq.x - sc.eye.x), abs(oq.y - sc.eye.z)) < dr.own.z) {
        let os = f32(textureLoad(ownTex, vec2i(floor(oq / 16.0)) & vec2i(i32(dr.own.w)), 0).r) / 255.0;
        let div = max(1, i32(select(1.0 - dr.own.y, dr.own.y, dr.own.y > 0.0)));
        let oi = (vec2i(fpos) / vec2i(div)) & vec2i(3);
        let od = (FOGB[u32(oi.x) + u32(oi.y) * 4u] + 0.5) / 16.0;
        var dropIt = os >= od;
        if (dr.own.y > 0.0) { dropIt = os < od; }
        else if (dr.own.y < -8.0) { dropIt = os > 0.0; }
        if (dropIt) { discard; }
        if (dr.own.y > -8.0) { mix2 = clamp(5.0 * os * (1.0 - os), 0.0, 1.0); }
      }
    }
  }
  return mix2;
}
`;

const WGSL_VOX_Q = WGSL_LAND_HEAD + `
struct VOut {
  @builtin(position) pos: vec4f,
  @location(0) wpos: vec3f,
  @location(1) vpos: vec3f,
  @location(2) col: vec3f,
  @location(3) ao: f32,
  @location(4) @interpolate(flat) wn: vec3f,
  @location(5) @interpolate(flat) mat: f32,
  @location(6) @interpolate(flat) rot: f32,
  @location(7) @interpolate(flat) alpha: f32,
};

const CORN = array<i32, 16>(1,2,0,3, 3,2,0,1, 2,3,1,0, 2,1,3,0);
const AOL = array<f32, 4>(0.588235, 0.745098, 0.882353, 1.0);

@vertex fn vs(@location(0) q: vec4u, @builtin(vertex_index) vi: u32) -> VOut {
  let dr = qDraws[qCur.idx];
  let x = f32((i32(q.x << 16u)) >> 16); let y = f32(i32(q.x) >> 16);
  let z = f32((i32(q.y << 16u)) >> 16); let qwRaw = f32(i32(q.y) >> 16);
  let ext = q.z & 0xffffu;
  let r = f32((q.z >> 16u) & 0xffu) / 255.0;
  let g = f32((q.z >> 24u) & 0xffu) / 255.0;
  let b = f32(q.w & 0xffu) / 255.0;
  let ni = (q.w >> 8u) & 0xffu;
  let mat = f32((q.w >> 16u) & 0xffu);
  var rot = f32((q.w >> 24u) & 0xffu);

  let isNear = dr.lod.z > 0.5; let ax = ni >> 1u; let neg = (ni & 1u) == 1u;
  var qw = qwRaw; var qh = f32(ext); var e = 0u;
  if (isNear) { e = ext; qh = floor(qw / 256.0); qw -= qh * 256.0; }
  let cn = CORN[select(0u, 8u, (e & 256u) != 0u) + select(0u, 4u, neg) + (vi & 3u)];
  let d = vec3f(select(1.0, 0.0, neg), select(0.0, qw, cn == 1 || cn == 2), select(0.0, qh, cn > 1));
  let sh = select(select(d.yzx, d.zxy, ax == 1u), d, ax == 0u);
  let lp = (vec3f(x, y, z) + sh) * 4.0;
  var ao = 1.0;
  if (isNear) {
    let shf = select(select(select(4u, 6u, cn == 2), 2u, cn == 1), 0u, cn == 0);
    ao = AOL[(e >> shf) & 3u];
    if ((e & 512u) != 0u) {
      let dy = select(select(0.0, d.z, ax == 2u), d.y, ax == 0u);
      rot = min(rot + dy, select(5.0, 28.0, rot > 15.5));
    }
  }
  var w = (dr.model * vec4f(lp, 1.0)).xyz;
  let wReal = w;
  let sw = select(rot, min(rot - 14.0, 5.0), rot > 15.5 && rot < 28.5);
  if (sw > 2.5 && sw < 7.5 && sc.wind.z > 0.0) {
    let wf = (sw - 2.0) / 3.0;
    let wd = dot(w.xz, sc.wind.xy); let ws = dot(w.xz, vec2f(-sc.wind.y, sc.wind.x));
    let wv = 0.62 * sin(wd * 0.045 - sc.windP.x + 1.3 * sin(ws * 0.031)) + 0.38 * sin(wd * 0.13 - sc.windP.y + ws * 0.05 + w.y * 0.06);
    let hk = clamp((w.y - 40.0) / 70.0, 0.45, 2.0) * wf;
    let lean = sc.wind.z * (0.5 + 0.5 * wv) * 0.42 * hk;
    w.x += sc.wind.x * lean; w.z += sc.wind.y * lean;
  }
  if (sc.planet.z > 0.0) {
    let pd = max(0.0, length(w.xz - sc.planet.xy) - sc.planet.w);
    let drop = pd * pd * sc.planet.z;
    w.y -= drop;
    if (drop > 140.0) {
      var culled: VOut; culled.pos = vec4f(2.0, 2.0, 2.0, 1.0);
      culled.wpos = wReal; culled.vpos = wReal * 4.0; culled.col = vec3f(r, g, b); culled.ao = ao;
      culled.wn = nrmOf(min(ni, 5u)); culled.mat = mat; culled.rot = rot; culled.alpha = 1.0;
      return culled;
    }
  }
  var clip = sc.vp * vec4f(w, 1.0);
  clip.z = 0.5 * (clip.z + clip.w);
  var out: VOut;
  out.pos = clip; out.wpos = wReal; out.vpos = wReal * 4.0; out.col = vec3f(r, g, b);
  out.ao = ao; out.wn = nrmOf(min(ni, 5u)); out.mat = mat; out.rot = rot;
  out.alpha = select(1.0, 0.99, dr.lod.w > 0.5);
  return out;
}

@fragment fn fs(in: VOut) -> @location(0) vec4f {
  let pw = abs(dpdx(in.vpos)) + abs(dpdy(in.vpos));
  let dr = qDraws[qCur.idx];
  let mix2 = lodCut(dr, in.wpos, in.wn, in.pos.xy);
  return shadeVox(in.wpos, in.vpos, in.wn, in.wn, in.col, in.ao, in.mat, in.rot, 1.0, in.alpha, 0.0, 1.0, mix2, vec4f(0.0), pw, in.pos.xy);
}`;

const WGSL_VOX_M = WGSL_SCENE_HEAD + `
struct MInst { bones: array<mat4x4f, 8>, slots: array<vec4f, 16>, tint: vec4f, par: vec4f };
@group(1) @binding(0) var<storage, read> mInsts: array<MInst>;

struct MVOut {
  @builtin(position) pos: vec4f,
  @location(0) wpos: vec3f,
  @location(1) vpos: vec3f,
  @location(2) col: vec3f,
  @location(3) ao: f32,
  @location(4) @interpolate(flat) vN: vec3f,
  @location(5) @interpolate(flat) wn: vec3f,
  @location(6) @interpolate(flat) mr: vec2f,  // x = mat (-1 if smooth GridMesh), y = rot
  @location(7) @interpolate(flat) tint: vec4f,
  @location(8) @interpolate(flat) par: vec4f, // x = alpha, y = show, z = lit, w = cov
};

@vertex fn vs(@location(0) aPos: vec4i, @location(1) aCol: vec4f, @location(2) aMisc: vec4u, @builtin(instance_index) ii: u32) -> MVOut {
  let inst = mInsts[ii];
  var ni = aMisc.x; let bn = min(ni >> 3u, 7u); ni = ni - bn * 8u;
  let sm = ni > 5u;
  let n = nrmOf(select(ni, 2u, sm));
  let slot = aMisc.z;
  var col = aCol.rgb; var mat = f32(aMisc.y);
  if (slot < 16u) { let sl = inst.slots[slot]; col = sl.rgb * aCol.rgb * 2.0; mat = sl.w; }
  let Mm = inst.bones[bn];
  let lp = vec3f(f32(aPos.x), f32(aPos.y), f32(aPos.z));
  var w = (Mm * vec4f(lp, 1.0)).xyz;
  let wReal = w;
  let wn = normalize((Mm * vec4f(n, 0.0)).xyz);
  if (sc.planet.z > 0.0) {
    let pd = max(0.0, length(w.xz - sc.planet.xy) - sc.planet.w);
    w.y -= pd * pd * sc.planet.z;
  }
  var clip = sc.vp * vec4f(w, 1.0);
  clip.z = 0.5 * (clip.z + clip.w);

  var out: MVOut;
  out.pos = clip; out.wpos = wReal; out.vpos = select(wReal * 4.0, lp, slot < 16u);
  out.col = col; out.ao = aCol.a; out.vN = n; out.wn = wn;
  out.mr = vec2f(select(mat, -1.0, sm), f32(aMisc.w));
  out.tint = inst.tint; out.par = inst.par;
  return out;
}

@fragment fn fs(in: MVOut) -> @location(0) vec4f {
  let dx = dpdx(in.wpos); let dy = dpdy(in.wpos);
  let pw = abs(dpdx(in.vpos)) + abs(dpdy(in.vpos));
  let sh = in.par.y;
  let share = select(sh, sh - 2.0, sh > 1.5);
  if (share < 0.999) {
    let p = vec2u(u32(in.pos.x), u32(in.pos.y));
    if ((FOGB[(p.x & 3u) + (p.y & 3u) * 4u] + 0.5) / 16.0 > share) { discard; }
  }
  var wn = in.wn; var mat = in.mr.x;
  if (mat < -0.5) {
    var cn = cross(dy, dx);
    if (dot(cn, cn) > 1e-8) {
      cn = normalize(cn); if (cn.y < 0.0) { cn = -cn; }
      wn = normalize(cn + vec3f(0.0, 0.6, 0.0));
    }
    mat = 0.0;
  }
  return shadeVox(in.wpos, in.vpos, in.vN, wn, in.col, in.ao, mat, in.mr.y, in.par.z, in.par.x, in.par.w, share, 0.0, in.tint, pw, in.pos.xy);
}`;

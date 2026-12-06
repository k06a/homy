// ---------- WGSL shaders (part 1): @compute culler, sky, 4-cascade shadow pass, flat boxes & volumetric god-ray post ----------
// Mirrors 20_gl.js (FS_SKY, FS_POST) & 21_sun.js (PSH, FS_SHADOW) 1:1 in WGSL with WebGPU [0, 1] depth.

const WGSL_CULL = `
struct CullUni {
  pl: array<vec4f, 6>,
  eye: vec4f,
  planet: vec4f,
  count: u32, pad0: u32, pad1: u32, pad2: u32,
};
@group(0) @binding(0) var<uniform> cu: CullUni;
@group(0) @binding(1) var<storage, read> boxes: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> visOut: array<u32>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= cu.count) { return; }
  let b0 = boxes[i * 2u]; let b1 = boxes[i * 2u + 1u];
  var x0 = b0.x; var y0 = b0.y; var z0 = b0.z;
  var x1 = b1.x; var y1 = b1.y; var z1 = b1.z;
  let dxE = max(max(x0 - cu.eye.x, 0.0), cu.eye.x - x1);
  let dzE = max(max(z0 - cu.eye.z, 0.0), cu.eye.z - z1);
  if (cu.eye.w > 0.0 && dxE * dxE + dzE * dzE > cu.eye.w * cu.eye.w) { visOut[i] = 0u; return; }
  if (cu.planet.z > 0.0) {
    let dx = max(max(x0 - cu.planet.x, 0.0), cu.planet.x - x1);
    let dz = max(max(z0 - cu.planet.y, 0.0), cu.planet.y - z1);
    let d0 = max(0.0, sqrt(dx * dx + dz * dz) - cu.planet.w);
    let d1 = d0 + sqrt((x1 - x0) * (x1 - x0) + (z1 - z0) * (z1 - z0));
    y1 -= d0 * d0 * cu.planet.z; y0 -= d1 * d1 * cu.planet.z;
  }
  for (var p = 0u; p < 6u; p = p + 1u) {
    let pl = cu.pl[p];
    let px = select(x0, x1, pl.x > 0.0);
    let py = select(y0, y1, pl.y > 0.0);
    let pz = select(z0, z1, pl.z > 0.0);
    if (pl.x * px + pl.y * py + pl.z * pz + pl.w < 0.0) { visOut[i] = 0u; return; }
  }
  visOut[i] = 1u;
}`;

const WGSL_SKY = `
struct SkyU {
  rect: vec4f,    // x, y, w, h (bottom-up GL rect)
  f: vec4f,       // forward xyz, zoom w
  r: vec4f,       // right*sx xyz, day w
  u: vec4f,       // up*sy xyz, dusk w
  sun: vec4f,     // sun xyz, time w
  moon: vec4f,    // moon xyz, fogA w
  sunC: vec4f,    // disc rgb, mode w (0=sky, 1=uw, 2=ug)
  fogC: vec4f,    // fog/uw rgb, clX w
  extra: vec4f,   // clY, glowX, gloom, tgtH
};
@group(0) @binding(0) var<uniform> su: SkyU;

fn h2(p: vec2f) -> f32 {
  var q = fract(vec3f(p.x, p.y, p.x) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
fn vn(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2f(1.0, 0.0)), u.x), mix(h2(i + vec2f(0.0, 1.0)), h2(i + vec2f(1.0, 1.0)), u.x), u.y);
}
fn fgh(p0: vec3f) -> f32 { var p = fract(p0 * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
fn fgn(p: vec3f) -> f32 {
  let i = floor(p); var f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(fgh(i), fgh(i + vec3f(1,0,0)), f.x), mix(fgh(i + vec3f(0,1,0)), fgh(i + vec3f(1,1,0)), f.x), f.y),
    mix(mix(fgh(i + vec3f(0,0,1)), fgh(i + vec3f(1,0,1)), f.x), mix(fgh(i + vec3f(0,1,1)), fgh(i + vec3f(1,1,1)), f.x), f.y), f.z);
}
fn fogN(d: vec3f, t: f32) -> f32 {
  let q = floor(d * 70.0) / 70.0;
  return fgn(q * 4.5 + vec3f(t * 0.05, -t * 0.03, t * 0.04)) * 0.62 + fgn(q * 11.0 - vec3f(t * 0.08, t * 0.03, -t * 0.06)) * 0.38;
}
fn fogC(base: vec3f, n: f32) -> vec3f {
  return mix(base, mix(vec3f(0.06, 0.07, 0.14), vec3f(0.76, 0.84, 0.94), base.r), floor(smoothstep(0.36, 0.6, 1.0 - n) * 3.0 + 0.5) / 3.0);
}
fn emitSky(c: vec3f, L: f32) -> vec3f {
  let gx = su.extra.y;
  if (gx <= 0.0001) { return c; }
  return c * pow(1.0 + (L - 1.0) * gx, 1.0 / 2.2);
}

@vertex fn vs(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  return vec4f(p * 2.0 - 1.0, 0.99999, 1.0);
}

@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  if (su.sunC.w > 1.5) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  if (su.sunC.w > 0.5) { return vec4f(su.fogC.rgb, 1.0); }
  let py = su.extra.w - pos.y;
  let uv = (vec2f(pos.x, py) - su.rect.xy) / max(su.rect.zw, vec2f(1.0)) * 2.0 - 1.0;
  let d = normalize(su.f.xyz + su.r.xyz * uv.x + su.u.xyz * uv.y);
  let day = su.r.w; let dusk = su.u.w; let t = su.sun.w;
  let sunDir = normalize(su.sun.xyz);
  let sd = dot(d, sunDir);
  let sa = 0.5 + 0.5 * dot(normalize(d.xz + vec2f(1e-4)), normalize(sunDir.xz + vec2f(1e-4)));
  var hor = mix(vec3f(0.78, 0.9, 1.0), mix(vec3f(0.62, 0.56, 0.72), vec3f(1.0, 0.6, 0.3), sa * sa), dusk);
  let top = mix(vec3f(0.3, 0.58, 0.96), vec3f(0.22, 0.32, 0.66), dusk);
  var c = mix(hor, top, pow(clamp(d.y, 0.0, 1.0), 0.55 + 0.25 * dusk));
  if (d.y < 0.0) { c = mix(hor, mix(vec3f(0.56, 0.74, 0.9), hor * 0.8, dusk), clamp(-d.y * 2.5, 0.0, 1.0)); }
  if (su.extra.z > 0.01) {
    c = mix(c, vec3f(0.52, 0.56, 0.62) * dot(c, vec3f(0.3, 0.5, 0.2)) * 1.15, su.extra.z * 0.8);
  } else if (d.y > 0.02) {
    let cp = floor(d.xz / (d.y + 0.1) * 14.0 + vec2f(su.fogC.w, su.extra.x));
    let n = vn(cp / 7.0) * 0.65 + vn(cp / 2.5) * 0.35;
    if (n > 0.6) { c = mix(c, mix(vec3f(1.0), mix(vec3f(0.72, 0.6, 0.74), vec3f(1.0, 0.74, 0.56), sa), dusk), 0.9 * smoothstep(0.02, 0.2, d.y)); }
  }
  let up = smoothstep(-0.06, 0.02, d.y); let sg = max(sd, 0.0);
  c += su.sunC.rgb * day * up * (0.5 * pow(sg, 700.0) + 0.2 * pow(sg, 90.0) + (0.05 + 0.22 * dusk) * pow(sg, 9.0));
  var nc = mix(vec3f(0.07, 0.09, 0.2), vec3f(0.015, 0.02, 0.07), pow(clamp(d.y, 0.0, 1.0), 0.5));
  if (d.y > 0.02) {
    let k = 1.0 / (d.y + 0.25);
    let g = d.xz * k * 110.0; let sp = floor(g); let st = h2(sp);
    if (st > 0.9965 && length(fract(g) - 0.2 - 0.6 * vec2f(h2(sp + 0.31), h2(sp + 0.77))) < 0.45) {
      nc += vec3f(0.9) * (0.6 + 0.4 * sin(t * 2.0 + st * 900.0));
    }
  }
  c = mix(nc + c * 0.06, c, day);
  if (su.moon.w > 0.0) {
    let fN = fogN(d, t); let fa = 1.0 - smoothstep(0.0, 0.14 + 0.4 * fN, d.y);
    c = mix(c, fogC(su.fogC.rgb, fN), su.moon.w * step(0.5, fa));
  }
  if (sd > 0.99875 && d.y > -0.03) { c = mix(c, emitSky(su.sunC.rgb * 1.12, 16.0), day); }
  let moonDir = normalize(su.moon.xyz);
  let md = dot(d, moonDir);
  if (moonDir.y > -0.05 && d.y > -0.03) {
    let nt = 1.0 - day;
    c += vec3f(0.5, 0.56, 0.75) * nt * 0.16 * pow(max(md, 0.0), 250.0);
    if (md > 0.99915) {
      let mo = normalize(moonDir + normalize(cross(moonDir, vec3f(0.0, 1.0, 0.0))) * 0.022 + vec3f(0.0, 0.012, 0.0));
      c = mix(c, select(emitSky(vec3f(0.93, 0.95, 1.0), 2.2), vec3f(0.07, 0.09, 0.2), dot(d, mo) > 0.99935), nt);
    }
  }
  return vec4f(max(c, vec3f(0.0)), 1.0);
}`;

// ---- Shadow depth shaders (mirrors PSH + FS_SHADOW in 21_sun.js: wind-drifting dappled leaf crowns & Vis dissolve) ----
const WGSL_SH_HEAD = `
struct ShPassU {
  vp: mat4x4f,
  par: vec4f, // x = time
};
@group(0) @binding(0) var<uniform> shU: ShPassU;

fn shNrm(ni: u32) -> vec3f {
  switch (ni) {
    case 0u: { return vec3f(1,0,0); } case 1u: { return vec3f(-1,0,0); }
    case 2u: { return vec3f(0,1,0); } case 3u: { return vec3f(0,-1,0); }
    case 4u: { return vec3f(0,0,1); } default: { return vec3f(0,0,-1); }
  }
}
fn shH3(p0: vec3f) -> f32 { var p = fract(p0 * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
fn shN3(p: vec3f) -> f32 {
  let i = floor(p); var f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(shH3(i), shH3(i + vec3f(1,0,0)), f.x), mix(shH3(i + vec3f(0,1,0)), shH3(i + vec3f(1,1,0)), f.x), f.y),
    mix(mix(shH3(i + vec3f(0,0,1)), shH3(i + vec3f(1,0,1)), f.x), mix(shH3(i + vec3f(0,1,1)), shH3(i + vec3f(1,1,1)), f.x), f.y), f.z);
}
fn shMask(wpos: vec3f, wn: vec3f, mat: f32, show: f32) {
  if (i32(mat + 0.5) == 14) {
    let c = floor(wpos - wn * 0.5);
    if (shN3(c * 0.31 + vec3f(0.0, shU.par.x, 0.0)) > 0.5) { discard; }
  }
  if (show < 0.999 && shH3(floor(wpos * 2.0) + 0.5) > show) { discard; }
}
`;

const WGSL_SH_Q = WGSL_SH_HEAD + `
struct QDraw { model: mat4x4f, lod: vec4f, lodQ: vec4f, own: vec4f };
@group(1) @binding(0) var<storage, read> qDraws: array<QDraw>;
struct QIdx { idx: u32, p0: u32, p1: u32, p2: u32 };
@group(2) @binding(0) var<uniform> qCur: QIdx;
struct ShOut { @builtin(position) pos: vec4f, @location(0) wpos: vec3f, @location(1) @interpolate(flat) wn: vec3f, @location(2) @interpolate(flat) mat: f32 };
const SH_CORN = array<i32, 16>(1,2,0,3, 3,2,0,1, 2,3,1,0, 2,1,3,0);

@vertex fn vs(@location(0) q: vec4u, @builtin(vertex_index) vi: u32) -> ShOut {
  let dr = qDraws[qCur.idx];
  let x = f32((i32(q.x << 16u)) >> 16); let y = f32(i32(q.x) >> 16);
  let z = f32((i32(q.y << 16u)) >> 16); let qwRaw = f32(i32(q.y) >> 16);
  let ext = q.z & 0xffffu; let ni = (q.w >> 8u) & 0xffu; let mat = f32((q.w >> 16u) & 0xffu);
  let isNear = dr.lod.z > 0.5; let ax = ni >> 1u; let neg = (ni & 1u) == 1u;
  var qw = qwRaw; var qh = f32(ext); var e = 0u;
  if (isNear) { e = ext; qh = floor(qw / 256.0); qw -= qh * 256.0; }
  let cn = SH_CORN[select(0u, 8u, (e & 256u) != 0u) + select(0u, 4u, neg) + (vi & 3u)];
  let d = vec3f(select(1.0, 0.0, neg), select(0.0, qw, cn == 1 || cn == 2), select(0.0, qh, cn > 1));
  let sh = select(select(d.yzx, d.zxy, ax == 1u), d, ax == 0u);
  let w = (dr.model * vec4f((vec3f(x, y, z) + sh) * 4.0, 1.0)).xyz;
  var clip = shU.vp * vec4f(w, 1.0);
  clip.z = max(clip.z, -1.0) * 0.5 + 0.5;
  var o: ShOut; o.pos = clip; o.wpos = w; o.wn = shNrm(min(ni, 5u)); o.mat = mat; return o;
}
@fragment fn fs(in: ShOut) { shMask(in.wpos, in.wn, in.mat, 1.0); }
`;

const WGSL_SH_M = WGSL_SH_HEAD + `
struct MInst { bones: array<mat4x4f, 8>, slots: array<vec4f, 16>, tint: vec4f, par: vec4f };
@group(1) @binding(0) var<storage, read> mInsts: array<MInst>;
struct ShMOut { @builtin(position) pos: vec4f, @location(0) wpos: vec3f, @location(1) @interpolate(flat) wn: vec3f, @location(2) @interpolate(flat) mat: f32, @location(3) @interpolate(flat) show: f32 };

@vertex fn vs(@location(0) aPos: vec4i, @location(1) aCol: vec4f, @location(2) aMisc: vec4u, @builtin(instance_index) ii: u32) -> ShMOut {
  let inst = mInsts[ii];
  var ni = aMisc.x; let bn = min(ni >> 3u, 7u); ni = ni - bn * 8u;
  let n = shNrm(select(ni, 2u, ni > 5u));
  let slot = aMisc.z;
  var mat = f32(aMisc.y);
  if (slot < 16u) { mat = inst.slots[slot].w; }
  let Mm = inst.bones[bn];
  let w = (Mm * vec4f(f32(aPos.x), f32(aPos.y), f32(aPos.z), 1.0)).xyz;
  let wn = normalize((Mm * vec4f(n, 0.0)).xyz);
  var clip = shU.vp * vec4f(w, 1.0);
  clip.z = max(clip.z, -1.0) * 0.5 + 0.5;
  var o: ShMOut; o.pos = clip; o.wpos = w; o.wn = wn; o.mat = mat; o.show = inst.par.y; return o;
}
@fragment fn fs(in: ShMOut) {
  let sh = select(in.show, in.show - 2.0, in.show > 1.5);
  shMask(in.wpos, in.wn, in.mat, sh);
}
`;

const WGSL_FLAT = `
struct FlatRec { mvp: mat4x4f, col: vec4f };
@group(0) @binding(0) var<storage, read> fRecs: array<FlatRec>;
struct FVOut { @builtin(position) pos: vec4f, @location(0) @interpolate(flat) col: vec4f };
@vertex fn vs(@location(0) aPos: vec3f, @builtin(instance_index) ii: u32) -> FVOut {
  let r = fRecs[ii]; var c = r.mvp * vec4f(aPos, 1.0); c.z = 0.5 * (c.z + c.w);
  var o: FVOut; o.pos = c; o.col = r.col; return o;
}
@fragment fn fs(in: FVOut) -> @location(0) vec4f { return in.col; }
`;

// ---- Post pass (mirrors FS_POST in 20_gl.js: Laplacian depth outlines, 16-step sun god-rays through cascades 0 & 1, bloom & SDR/HDR tone) ----
const WGSL_POST = `
struct PostU {
  res: vec4f,               // 0..3: w, h, near, far
  opt: vec4f,               // 4..7: outline, levels, bloomGain, hdrMode
  glow: vec4f,              // 8..11: fogD, ortho, glowE_max (5.0), pad
  ray: vec4f,               // 12..15: Sky.ray rgb, nViews
  rayL: vec4f,              // 16..19: Sky.L xyz, shL.x
  shL2: vec4f,              // 20..23: shL.x, shL.y, 0, 0
  shM: array<mat4x4f, 2>,   // 24..55: cascades 0 & 1
  vw: array<vec4f, 2>,      // 56..63: view rects (GL bottom-up)
  ve: array<vec4f, 2>,      // 64..71: xyz = eye, w = z0 (cam.p[10])
  vf: array<vec4f, 2>,      // 72..79: xyz = f, w = z1 (cam.p[14])
  vr: array<vec4f, 2>,      // 80..87: xyz = r*sx
  vu: array<vec4f, 2>,      // 88..95: xyz = u*sy
};
@group(0) @binding(0) var tCol: texture_2d<f32>;
@group(0) @binding(1) var tDep: texture_depth_2d;
@group(0) @binding(2) var shTex: texture_depth_2d_array;
@group(0) @binding(3) var<uniform> pu: PostU;

const POST_B = array<f32, 16>(0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5);

fn invW(p0: vec2i, sz: vec2i) -> f32 {
  let p = clamp(p0, vec2i(0), sz - vec2i(1));
  let d = textureLoad(tDep, p, 0);
  let n = max(pu.res.z, 0.05); let f = max(pu.res.w, n + 1.0);
  if (pu.glow.y > 0.5) { return n + d * (f - n); }
  return (f - d * (f - n)) / (n * f);
}

fn shLit(a: vec3f, b: vec3f, shSz: f32) -> f32 {
  if (max(abs(a.x), abs(a.y)) < 0.97 && a.z < 1.0) {
    let uv = clamp(vec2f(a.x * 0.5 + 0.5, 0.5 - a.y * 0.5), vec2f(0.0), vec2f(0.9999));
    let d = textureLoad(shTex, vec2i(uv * shSz), i32(pu.shL2.x + 0.5), 0);
    return select(0.0, 1.0, a.z * 0.5 + 0.5 <= d);
  }
  if (max(abs(b.x), abs(b.y)) < 0.97 && b.z < 1.0) {
    let uv = clamp(vec2f(b.x * 0.5 + 0.5, 0.5 - b.y * 0.5), vec2f(0.0), vec2f(0.9999));
    let d = textureLoad(shTex, vec2i(uv * shSz), i32(pu.shL2.y + 0.5), 0);
    return select(0.0, 1.0, b.z * 0.5 + 0.5 <= d);
  }
  return 1.0;
}

fn toneSdr(c: vec3f) -> vec3f {
  let pk = max(c.r, max(c.g, c.b));
  if (pk <= 1.0) { return c; }
  return mix(c / pk, vec3f(1.0), clamp((pk - 1.0) / 4.0, 0.0, 1.0) * 0.75);
}

@vertex fn vs(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}

@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let sz = vec2i(i32(pu.res.x), i32(pu.res.y));
  let hi = sz - vec2i(1);
  let p = clamp(vec2i(pos.xy), vec2i(0), hi);
  let px0 = textureLoad(tCol, p, 0);
  var c = px0.rgb;
  let w = invW(p, sz);
  let lx = invW(p + vec2i(1, 0), sz) + invW(p - vec2i(1, 0), sz) - 2.0 * w;
  let ly = invW(p + vec2i(0, 1), sz) + invW(p - vec2i(0, 1), sz) - 2.0 * w;
  var e = select(max(lx, ly) / max(w, 1e-6), max(lx, ly) * 0.03, pu.glow.y > 0.5);
  if (e > 0.03) {
    var m = abs(px0.a - 0.5);
    m = min(m, min(abs(textureLoad(tCol, clamp(p + vec2i(1, 0), vec2i(0), hi), 0).a - 0.5), abs(textureLoad(tCol, clamp(p - vec2i(1, 0), vec2i(0), hi), 0).a - 0.5)));
    m = min(m, min(abs(textureLoad(tCol, clamp(p + vec2i(0, 1), vec2i(0), hi), 0).a - 0.5), abs(textureLoad(tCol, clamp(p - vec2i(0, 1), vec2i(0), hi), 0).a - 0.5)));
    e *= clamp(m / 0.24, 0.0, 1.0);
  }
  let fogCut = select(1.0, 1.0 - step(pu.glow.x * 0.45, 1.0 / max(w, 1e-6)), pu.glow.x > 0.0);
  c *= 1.0 - 0.45 * smoothstep(0.03, 0.09, e) * pu.opt.x * fogCut;

  let th = (POST_B[u32(p.x & 3) + u32(p.y & 3) * 4u] + 0.5) / 16.0;

  // Volumetric sun beams / god-rays marching 16 steps through shadow cascades 0 & 1 (exact FS_POST port!)
  if (pu.ray.w > 0.5) {
    let glY = pu.res.y - (f32(p.y) + 0.5);
    let fx = f32(p.x) + 0.5;
    let v = select(0u, 1u, pu.ray.w > 1.5 && fx >= pu.vw[1].x && fx < pu.vw[1].x + pu.vw[1].z && glY >= pu.vw[1].y);
    let q = (vec2f(fx, glY) - pu.vw[v].xy) / max(pu.vw[v].zw, vec2f(1.0)) * 2.0 - 1.0;
    if (max(abs(q.x), abs(q.y)) <= 1.0) {
      let dir = pu.vf[v].xyz + q.x * pu.vr[v].xyz + q.y * pu.vu[v].xyz;
      let len = length(dir);
      let dep = textureLoad(tDep, p, 0);
      let rawD = pu.vf[v].w / (dep * 2.0 - 1.0 + pu.ve[v].w) * len;
      let dist = clamp(select(176.0, rawD, rawD > 0.0), 0.0, 176.0);
      let eyeP = pu.ve[v].xyz;
      let endP = eyeP + dir / max(len, 1e-4) * dist;
      let a0 = (pu.shM[0] * vec4f(eyeP, 1.0)).xyz;
      let b0 = (pu.shM[0] * vec4f(endP, 1.0)).xyz;
      let a1 = (pu.shM[1] * vec4f(eyeP, 1.0)).xyz;
      let b1 = (pu.shM[1] * vec4f(endP, 1.0)).xyz;
      let shSz = f32(textureDimensions(shTex).x);
      var s = 0.0; var tr = 0.0; var was = 1.0;
      for (var i = 0; i < 16; i = i + 1) {
        let k = (f32(i) + th) / 16.0;
        let l = shLit(mix(a0, b0, k), mix(a1, b1, k), shSz);
        s += l; tr += abs(l - was); was = l;
      }
      let cs = max(dot(dir / max(len, 1e-4), pu.rayL.xyz), 0.0);
      let cs4 = cs * cs * cs * cs;
      c += pu.ray.rgb * (s / 16.0) * (dist / 176.0) * (0.3 + 0.7 * cs4) * (1.0 + 4.0 * clamp((tr - 2.0) / 6.0, 0.0, 1.0));
    }
  }

  // Soft bloom only for emissive pixels > 1.0 (threshold knee at 1.0..2.0, never blooms matte sunlit blocks!)
  if (pu.opt.z > 0.001) {
    var bl = vec3f(0.0);
    for (var oy = -4; oy <= 4; oy += 2) {
      for (var ox = -4; ox <= 4; ox += 2) {
        let s = textureLoad(tCol, clamp(p + vec2i(ox, oy), vec2i(0), hi), 0).rgb;
        let pk = max(s.r, max(s.g, s.b));
        if (pk > 1.02) { bl += s * ((pk - 1.0) / pk); }
      }
    }
    c += bl * (0.018 * pu.opt.z);
  }

  let lv = max(pu.opt.y, 32.0);
  if (pu.opt.w > 0.5) {
    let pk = max(c.r, max(c.g, c.b));
    let hc = select(c, c * (pu.glow.z / pk), pk > pu.glow.z);
    c = floor(hc * lv + th) / lv;
  } else {
    c = floor(toneSdr(c) * lv + th) / lv;
  }
  return vec4f(max(c, vec3f(0.0)), 1.0);
}`;

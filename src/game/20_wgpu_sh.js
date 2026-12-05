// ---------- WGSL shaders for the native WebGPU renderer, compute culler & WebXR XRGPUBinding ----------
// Contract: pure WGSL shader sources consumed by Wgpu (20_wgpu.js). Uses WebGPU [0, 1] clip-space depth
// (`pos.z = 0.5 * (pos.z + pos.w)`) so both Camera.vp and WebXR XRView.projectionMatrix produce exact hardware depth.

const WGSL_CULL = `
struct CullUni {
  pl: array<vec4f, 6>,
  eye: vec4f,     // xyz = eye, w = maxR
  planet: vec4f,  // x = bx, y = bz, z = bk, w = bw
  count: u32, pad0: u32, pad1: u32, pad2: u32,
};
@group(0) @binding(0) var<uniform> cu: CullUni;
@group(0) @binding(1) var<storage, read> boxes: array<vec4f>; // 2 vec4f per box: (x0,y0,z0,0), (x1,y1,z1,0)
@group(0) @binding(2) var<storage, read_write> visOut: array<u32>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= cu.count) { return; }
  let b0 = boxes[i * 2u];
  let b1 = boxes[i * 2u + 1u];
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
    y1 -= d0 * d0 * cu.planet.z;
    y0 -= d1 * d1 * cu.planet.z;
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
  rect: vec4f,    // x, y, w, h in target pixels
  f: vec4f,       // forward xyz, zoom w
  r: vec4f,       // right*sx xyz, day w
  u: vec4f,       // up*sy xyz, dusk w
  sun: vec4f,     // sun xyz, time w
  moon: vec4f,    // moon xyz, fogA w
  sunC: vec4f,    // disc rgb, mode w (0=sky, 1=underwater, 2=underground)
  fogC: vec4f,    // fog/uw rgb, clX w
  extra: vec4f,   // clY, glowE, rain, tgtH
};
@group(0) @binding(0) var<uniform> su: SkyU;

fn h21(p: vec2f) -> f32 {
  var q = fract(p * vec2f(123.34, 456.21));
  q += dot(q, q + 45.32);
  return fract(q.x * q.y);
}
fn vnoise2(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2f(1.0, 0.0)), u.x), mix(h21(i + vec2f(0.0, 1.0)), h21(i + vec2f(1.0, 1.0)), u.x), u.y);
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
  let day = su.r.w; let dusk = su.u.w;
  let up = clamp(d.y, -0.2, 1.0);
  let zen = mix(vec3f(0.015, 0.022, 0.055), vec3f(0.24, 0.49, 0.88), day);
  let hor = mix(vec3f(0.04, 0.05, 0.11), vec3f(0.70, 0.84, 0.98), day) + vec3f(0.55, 0.22, 0.06) * dusk;
  var col = mix(hor, zen, pow(clamp(up, 0.0, 1.0), 0.58));
  if (d.y < 0.0) { col = mix(hor, vec3f(0.06, 0.08, 0.13) * (0.25 + 0.75 * day), clamp(-d.y * 3.0, 0.0, 1.0)); }
  let sd = dot(d, normalize(su.sun.xyz));
  if (sd > 0.9985) { col += su.sunC.rgb * (1.4 + su.extra.y * 0.6); }
  else if (sd > 0.96) { let k = (sd - 0.96) / 0.0385; col += su.sunC.rgb * k * k * 0.45; }
  let md = dot(d, normalize(su.moon.xyz));
  if (md > 0.999) { col += vec3f(0.85, 0.9, 1.0) * (1.2 - 0.8 * day); }
  if (day < 0.45 && d.y > 0.02) {
    let sp = floor(d.xz / (d.y + 0.35) * 95.0);
    let st = h21(sp);
    if (st > 0.993) { col += vec3f((0.45 - day) * 1.9 * (0.6 + 0.4 * sin(su.sun.w * 2.5 + st * 90.0))); }
  }
  if (d.y > 0.03) {
    let cp = d.xz / (d.y + 0.18) * 1.9 + vec2f(su.fogC.w, su.extra.x) * 0.002;
    let c1 = vnoise2(cp) * 0.65 + vnoise2(cp * 2.3) * 0.35;
    let cf = smoothstep(0.52 - su.extra.z * 0.18, 0.82, c1) * smoothstep(0.03, 0.22, d.y);
    let clCol = mix(vec3f(0.08, 0.10, 0.16), vec3f(0.97, 0.98, 1.0), day) + vec3f(0.35, 0.14, 0.05) * dusk;
    col = mix(col, clCol * (1.0 - su.extra.z * 0.35), cf * 0.82);
  }
  if (su.moon.w > 0.0) { col = mix(col, su.fogC.rgb, clamp((1.0 - abs(d.y)) * 0.35 * su.moon.w, 0.0, 0.85)); }
  return vec4f(max(col, vec3f(0.0)), 1.0);
}`;

const WGSL_SCENE_HEAD = `
struct SceneU {
  vp: mat4x4f,    // 0..15
  eye: vec4f,     // 16..19: xyz = eye, w = day
  sun: vec4f,     // 20..23: xyz = Sky.L, w = time
  amb: vec4f,     // 24..27: xyz = ambient, w = shOn
  sunC: vec4f,    // 28..31: xyz = Sky.dc, w = clipY
  planet: vec4f,  // 32..35: bx, bz, bk, bw
  fogC: vec4f,    // 36..39: rgb = fogCol, w = fogR
  fogO: vec4f,    // 40..43: xyz = fogO, w = fogK
  wind: vec4f,    // 44..47: Wind.u
  windP: vec4f,   // 48..51: xy = Wind.ph, zw = glowK, rain
  lSize: vec4f,   // 52..55: xyz = lv size, w = lMix
  lOrg: vec4f,    // 56..59: xyz = lv origin, w = lFade
  lWrap: vec4f,   // 60..63: xy = wrap, zw = uwY, uwOn
  uwC: vec4f,     // 64..67: xyz = uwCol, w = 0
  cut: vec4f,     // 68..71: roof/preview cut
  cut2: vec4f,    // 72..75
  grid: vec4f,    // 76..79: build grid
};
@group(0) @binding(0) var<uniform> sc: SceneU;
@group(0) @binding(1) var ownTex: texture_2d<u32>;
@group(0) @binding(2) var lightTex: texture_3d<f32>;
@group(0) @binding(3) var lightSmp: sampler;

fn nrmOf(ni: u32) -> vec3f {
  switch (ni) {
    case 0u: { return vec3f(1.0, 0.0, 0.0); }
    case 1u: { return vec3f(-1.0, 0.0, 0.0); }
    case 2u: { return vec3f(0.0, 1.0, 0.0); }
    case 3u: { return vec3f(0.0, -1.0, 0.0); }
    case 4u: { return vec3f(0.0, 0.0, 1.0); }
    default: { return vec3f(0.0, 0.0, -1.0); }
  }
}

fn bayer4(p: vec2u) -> f32 {
  let x = p.x & 3u; let y = p.y & 3u;
  let a = ((x ^ y) & 1u) << 3u;
  let b = (y & 1u) << 2u;
  let c = (x ^ y) & 2u;
  let d = (y & 2u) >> 1u;
  return (f32(((a | b) | (c | d)) & 15u) + 0.5) / 16.0;
}

fn shadeVox(wpos: vec3f, vpos: vec3f, wn: vec3f, baseCol: vec3f, ao: f32, mat: f32, lit: f32, alpha: f32, cov: f32, fragPos: vec2f) -> vec4f {
  if (wpos.y > sc.sunC.w) { discard; }
  if (sc.cut.w > 0.0 && wpos.y > sc.cut.z) {
    let dc = length(wpos.xz - sc.cut2.xy);
    if (dc < sc.cut2.z) { discard; }
  }
  var col = baseCol;
  // Subtle voxel cell grain so blocks read crisp like WebGL2 FS_MAIN
  let cell = floor(vpos * 0.25 + vec3f(0.001));
  let h = fract(sin(dot(cell, vec3f(12.9898, 78.233, 37.719))) * 43758.5453);
  if (mat < 8.5 && abs(mat - 6.0) > 0.5) { col *= 0.955 + 0.09 * h; }

  // Emissive glow material (MAT.glow == 6)
  if (abs(mat - 6.0) < 0.5) {
    let e = col * (1.0 + sc.windP.z * 1.35) * max(lit, 0.0);
    return vec4f(e, alpha);
  }

  let N = normalize(wn);
  let ndl = max(dot(N, sc.sun.xyz), 0.0);
  let hemi = 0.5 + 0.5 * N.y;
  var skyF = 1.0;
  var lamp = vec3f(0.0);
  if (sc.lSize.w > 0.5) {
    let rel = wpos + N * 0.45 - sc.lOrg.xyz;
    let fade = clamp(min(min(rel.x, sc.lSize.x - rel.x), min(min(rel.z, sc.lSize.z - rel.z), min(rel.y + 4.0, sc.lSize.y - rel.y))) / max(sc.lOrg.w, 1.0), 0.0, 1.0);
    if (fade > 0.001) {
      let uvw = vec3f(fract((rel.x + sc.lWrap.x) / sc.lSize.x), fract((rel.z + sc.lWrap.y) / sc.lSize.z), clamp(rel.y / sc.lSize.y, 0.002, 0.998));
      let lv = textureSampleLevel(lightTex, lightSmp, uvw, 0.0);
      skyF = mix(1.0, lv.r, fade);
      let lm = lv.g * fade;
      let bio = lv.b * fade * (1.0 - sc.eye.w * 0.75);
      lamp = vec3f(1.05, 0.86, 0.58) * (lm * lm * 1.45) + vec3f(0.35, 0.95, 0.75) * (bio * 1.1);
    }
  } else if (cov > 0.001) {
    skyF = 0.12;
    lamp = vec3f(1.0, 0.88, 0.65) * cov * 1.25;
  }

  let dirTerm = sc.sunC.xyz * ndl * (0.25 + 0.75 * skyF);
  let ambTerm = sc.amb.xyz * (0.55 + 0.45 * hemi) * (0.18 + 0.82 * skyF);
  var shaded = col * (ambTerm + dirTerm) * ao + col * lamp;

  // Water / glass specular highlight
  if (abs(mat - 4.0) < 0.5 || abs(mat - 5.0) < 0.5) {
    let V = normalize(sc.eye.xyz - wpos);
    let H = normalize(V + sc.sun.xyz);
    let sp = pow(max(dot(N, H), 0.0), 48.0);
    shaded += sc.sunC.xyz * sp * 0.65 * skyF;
  }

  // Build placement grid highlight
  if (sc.grid.w > 0.0) {
    let gd = length(wpos - sc.grid.xyz);
    if (gd < sc.grid.w) {
      let gf = fract(wpos + vec3f(0.002));
      let edge = min(min(gf.x, 1.0 - gf.x), min(gf.z, 1.0 - gf.z));
      if (edge < 0.045 && abs(N.y) > 0.5) {
        shaded = mix(shaded, vec3f(1.0, 0.95, 0.65), (1.0 - gd / sc.grid.w) * 0.55);
      }
    }
  }

  // Underwater tint
  if (sc.lWrap.w > 0.5 && wpos.y < sc.lWrap.z) {
    let wd = length(wpos - sc.eye.xyz);
    shaded = mix(shaded, sc.uwC.xyz, clamp(1.0 - exp(-wd * 0.018), 0.0, 0.92));
  }

  // Distance fog
  let df = length(wpos - sc.fogO.xyz);
  var fk = 0.0;
  if (sc.fogO.w > 0.0) { fk = 1.0 - exp(-df * sc.fogO.w); }
  else if (sc.fogC.w < 1e8) { fk = smoothstep(sc.fogC.w * 0.72, sc.fogC.w, df); }
  shaded = mix(shaded, sc.fogC.rgb, clamp(fk, 0.0, 1.0));
  return vec4f(max(shaded, vec3f(0.0)), alpha);
}
`;

const WGSL_VOX_Q = WGSL_SCENE_HEAD + `
struct QDraw {
  model: mat4x4f,
  lod: vec4f,   // x=lod0, y=lod1, z=nearFlag, w=alpha
  lodQ: vec4f,  // x=qx, y=qz, z=qmask, w=0
  own: vec4f,   // x=r, y=side, z=halfSpan, w=mask
};
@group(1) @binding(0) var<storage, read> qDraws: array<QDraw>;
struct QIdx { idx: u32, pad0: u32, pad1: u32, pad2: u32 };
@group(2) @binding(0) var<uniform> qCur: QIdx;

struct VOut {
  @builtin(position) pos: vec4f,
  @location(0) wpos: vec3f,
  @location(1) vpos: vec3f,
  @location(2) col: vec3f,
  @location(3) ao: f32,
  @location(4) @interpolate(flat) wn: vec3f,
  @location(5) @interpolate(flat) mat: f32,
  @location(6) @interpolate(flat) alpha: f32,
};

const CORN = array<i32, 16>(1,2,0,3, 3,2,0,1, 2,3,1,0, 2,1,3,0);
const AOL = array<f32, 4>(0.588235, 0.745098, 0.882353, 1.0);

@vertex fn vs(@location(0) q: vec4u, @builtin(vertex_index) vi: u32) -> VOut {
  let dr = qDraws[qCur.idx];
  let x = f32((i32(q.x << 16u)) >> 16);
  let y = f32(i32(q.x) >> 16);
  let z = f32((i32(q.y << 16u)) >> 16);
  let qwRaw = f32(i32(q.y) >> 16);
  let ext = q.z & 0xffffu;
  let r = f32((q.z >> 16u) & 0xffu) / 255.0;
  let g = f32((q.z >> 24u) & 0xffu) / 255.0;
  let b = f32(q.w & 0xffu) / 255.0;
  let ni = (q.w >> 8u) & 0xffu;
  let mat = f32((q.w >> 16u) & 0xffu);
  var rot = f32((q.w >> 24u) & 0xffu);

  let isNear = dr.lod.z > 0.5;
  let ax = ni >> 1u;
  let neg = (ni & 1u) == 1u;
  var qw = qwRaw;
  var qh = f32(ext);
  var e = 0u;
  if (isNear) {
    e = ext;
    qh = floor(qw / 256.0);
    qw -= qh * 256.0;
  }
  let cOff = select(0u, 8u, (e & 256u) != 0u) + select(0u, 4u, neg) + (vi & 3u);
  let cn = CORN[cOff];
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
    let wd = dot(w.xz, sc.wind.xy);
    let ws = dot(w.xz, vec2f(-sc.wind.y, sc.wind.x));
    let wv = 0.62 * sin(wd * 0.045 - sc.windP.x + 1.3 * sin(ws * 0.031)) + 0.38 * sin(wd * 0.13 - sc.windP.y + ws * 0.05 + w.y * 0.06);
    let hk = clamp((w.y - 40.0) / 70.0, 0.45, 2.0) * wf;
    let lean = sc.wind.z * (0.5 + 0.5 * wv) * 0.42 * hk;
    w.x += sc.wind.x * lean; w.z += sc.wind.y * lean;
  }
  if (sc.planet.z > 0.0) {
    let pd = max(0.0, length(w.xz - sc.planet.xy) - sc.planet.w);
    w.y -= pd * pd * sc.planet.z;
  }
  var clip = sc.vp * vec4f(w, 1.0);
  clip.z = 0.5 * (clip.z + clip.w);

  var out: VOut;
  out.pos = clip;
  out.wpos = wReal;
  out.vpos = wReal * 4.0;
  out.col = vec3f(r, g, b);
  out.ao = ao;
  out.wn = nrmOf(min(ni, 5u));
  out.mat = mat;
  out.alpha = select(1.0, 0.72, dr.lod.w > 0.5);
  return out;
}

@fragment fn fs(in: VOut) -> @location(0) vec4f {
  let dr = qDraws[qCur.idx];
  // Seamless near/far LOD cutout via ownTex + distance band
  let d2d = length(in.wpos.xz - sc.eye.xz);
  if (d2d < dr.lod.x || d2d > dr.lod.y) { discard; }
  if (dr.lodQ.z > 0.5) {
    let qbit = u32(select(0, 1, in.wpos.x >= dr.lodQ.x) + select(0, 2, in.wpos.z >= dr.lodQ.y));
    if ((u32(dr.lodQ.z + 0.5) & (1u << qbit)) != 0u) { discard; }
  }
  if (dr.own.w > 0.5) {
    let cx = i32(floor(in.wpos.x / 16.0)) & i32(dr.own.w);
    let cz = i32(floor(in.wpos.z / 16.0)) & i32(dr.own.w);
    let ov = textureLoad(ownTex, vec2i(cx, cz), 0).r;
    if (dr.own.x == 0.0) {
      if (ov == 0u) { discard; }
    } else if (ov >= 255u && (dr.own.x > 1e8 || d2d < dr.own.x)) {
      discard;
    }
  }
  return shadeVox(in.wpos, in.vpos, in.wn, in.col, in.ao, in.mat, 1.0, in.alpha, 0.0, in.pos.xy);
}`;

const WGSL_VOX_M = WGSL_SCENE_HEAD + `
struct MInst {
  bones: array<mat4x4f, 8>,
  slots: array<vec4f, 16>, // rgb = slotCol, w = slotMat
  tint: vec4f,             // rgb = tint, w = tintMix
  par: vec4f,              // x = alpha, y = show, z = lit, w = cov
};
@group(1) @binding(0) var<storage, read> mInsts: array<MInst>;

struct MVOut {
  @builtin(position) pos: vec4f,
  @location(0) wpos: vec3f,
  @location(1) vpos: vec3f,
  @location(2) col: vec3f,
  @location(3) ao: f32,
  @location(4) @interpolate(flat) wn: vec3f,
  @location(5) @interpolate(flat) mat: f32,
  @location(6) @interpolate(flat) par: vec4f,
};

@vertex fn vs(
  @location(0) aPos: vec4i,
  @location(1) aCol: vec4f,
  @location(2) aMisc: vec4u,
  @builtin(instance_index) ii: u32
) -> MVOut {
  let inst = mInsts[ii];
  var ni = aMisc.x;
  let bn = min(ni >> 3u, 7u);
  ni = ni - bn * 8u;
  let sm = ni > 5u;
  let n = nrmOf(select(ni, 2u, sm));
  let slot = aMisc.z;
  var col = aCol.rgb;
  var mat = f32(aMisc.y);
  if (slot < 16u) {
    let sl = inst.slots[slot];
    col = sl.rgb * aCol.rgb * 2.0;
    mat = sl.w;
  }
  col = mix(col, inst.tint.rgb, inst.tint.w);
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
  out.pos = clip;
  out.wpos = wReal;
  out.vpos = select(wReal * 4.0, lp, slot < 16u);
  out.col = col;
  out.ao = aCol.a;
  out.wn = wn;
  out.mat = select(mat, -1.0, sm);
  out.par = inst.par;
  return out;
}

@fragment fn fs(in: MVOut) -> @location(0) vec4f {
  let dx = dpdx(in.wpos);
  let dy = dpdy(in.wpos);
  // Vis screen-door dissolve (One law of sight)
  let sh = in.par.y;
  let share = select(sh, sh - 2.0, sh > 1.5);
  if (share < 0.999) {
    let b = bayer4(vec2u(u32(in.pos.x), u32(in.pos.y)));
    if (b >= share) { discard; }
  }
  var wn = in.wn;
  var mat = in.mat;
  if (mat < -0.5) {
    let cn = cross(dy, dx);
    if (dot(cn, cn) > 1e-8) { wn = normalize(cn); }
    mat = 0.0;
  }
  return shadeVox(in.wpos, in.vpos, wn, in.col, in.ao, mat, in.par.z, in.par.x, in.par.w, in.pos.xy);
}`;

const WGSL_FLAT = `
struct FlatRec {
  mvp: mat4x4f,
  col: vec4f,
};
@group(0) @binding(0) var<storage, read> fRecs: array<FlatRec>;
struct FVOut { @builtin(position) pos: vec4f, @location(0) @interpolate(flat) col: vec4f };

@vertex fn vs(@location(0) aPos: vec3f, @builtin(instance_index) ii: u32) -> FVOut {
  let r = fRecs[ii];
  var c = r.mvp * vec4f(aPos, 1.0);
  c.z = 0.5 * (c.z + c.w);
  var o: FVOut; o.pos = c; o.col = r.col; return o;
}
@fragment fn fs(in: FVOut) -> @location(0) vec4f { return in.col; }
`;

const WGSL_POST = `
struct PostU {
  res: vec4f,   // w, h, near, far
  opt: vec4f,   // outline, levels, bloomGain, hdrMode
};
@group(0) @binding(0) var tCol: texture_2d<f32>;
@group(0) @binding(1) var tDep: texture_depth_2d;
@group(0) @binding(2) var<uniform> pu: PostU;

fn linD(d: f32) -> f32 {
  let n = max(pu.res.z, 0.05); let f = max(pu.res.w, n + 1.0);
  return (n * f) / max(f - d * (f - n), 1e-5);
}
fn bayerP(p: vec2u) -> f32 {
  let x = p.x & 3u; let y = p.y & 3u;
  let a = ((x ^ y) & 1u) << 3u;
  let b = (y & 1u) << 2u;
  let c = (x ^ y) & 2u;
  let d = (y & 2u) >> 1u;
  let v = (a | b) | (c | d);
  return (f32(v) + 0.5) / 16.0 - 0.5;
}

@vertex fn vs(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}

@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let sz = vec2i(i32(pu.res.x), i32(pu.res.y));
  let p = clamp(vec2i(pos.xy), vec2i(0), sz - vec2i(1));
  var c = textureLoad(tCol, p, 0).rgb;
  let d0 = textureLoad(tDep, p, 0);
  if (pu.opt.x > 0.5 && d0 < 0.9999) {
    let z0 = linD(d0);
    let zr = linD(textureLoad(tDep, min(p + vec2i(1, 0), sz - vec2i(1)), 0));
    let zd = linD(textureLoad(tDep, min(p + vec2i(0, 1), sz - vec2i(1)), 0));
    let zl = linD(textureLoad(tDep, max(p - vec2i(1, 0), vec2i(0)), 0));
    let zu = linD(textureLoad(tDep, max(p - vec2i(0, 1), vec2i(0)), 0));
    let edge = max(abs(zr - z0), max(abs(zd - z0), max(abs(zl - z0), abs(zu - z0)))) / max(z0, 1.0);
    if (edge > 0.065) { c *= 1.0 - clamp((edge - 0.065) * 2.4, 0.0, 0.34); }
  }
  // Soft local 5-tap glow halo for emissive pixels > 1.0
  if (pu.opt.z > 0.001) {
    var bl = vec3f(0.0);
    for (var oy = -2; oy <= 2; oy += 2) {
      for (var ox = -2; ox <= 2; ox += 2) {
        let s = textureLoad(tCol, clamp(p + vec2i(ox, oy), vec2i(0), sz - vec2i(1)), 0).rgb;
        bl += max(s - vec3f(1.0), vec3f(0.0));
      }
    }
    c += bl * (0.045 * pu.opt.z);
  }
  let lv = max(pu.opt.y, 32.0);
  let dth = bayerP(vec2u(u32(p.x), u32(p.y))) / lv;
  if (pu.opt.w < 0.5) { c = clamp(c, vec3f(0.0), vec3f(1.0)); }
  c = max(floor((c + dth) * lv + 0.5) / lv, vec3f(0.0));
  return vec4f(c, 1.0);
}`;

// ---------- grass as blades for the second renderer: VS_BLADE and the colour of FS_BLADE (23_blade.js) in WGSL ----------
// The same kinds, the same wind, the same light: the numbers are those of BLADE_K, BLADE and WAVE, the shading is shadeVox (20_wgpu_vox.js)
// with the material MAT_BLADE. What a blade looks like is changed in both files: tools/wgpu.test.mjs compares the two pictures.
// Recorded by Wgpu.drawBlade: the corner of the group, the pieces of a blade and the blades of a record stand in lodQ of the draw,
// which a near draw does not use.
const WGSL_BLADE = WGSL_LAND_HEAD + ((K, N, tab, I) => `
const BK1 = array<vec4f, ${N}>(${tab(k => [k.n, k.w, k.lean, k.stiff])});
const BK2 = array<vec4f, ${N}>(${tab(k => [k.taper, k.hs, k.hw, k.jit])});
const BK3 = array<vec4f, ${N}>(${tab(k => [k.pet, k.pl, 0, 0])});

struct BOut {
  @builtin(position) pos: vec4f,
  @location(0) wpos: vec3f,
  @location(1) uv: vec2f,                          // the share of the length, and where the head begins
  @location(2) ao: f32,
  @location(3) @interpolate(flat) foot: vec3f,
  @location(4) @interpolate(flat) head: vec3f,
  @location(5) @interpolate(flat) kind: vec2f,     // 1: a petal; 1: it glows
};
fn c565(c: u32) -> vec3f { return vec3f(f32(c >> 11u) / 31.0, f32((c >> 5u) & 63u) / 63.0, f32(c & 31u) / 31.0); }
// a point of an arc of constant curvature: arc() of VS_BLADE
fn arc(U: vec3f, D: vec3f, L: f32, a: f32, b: f32, st: f32, t: f32) -> vec3f {
  let s = min(t, st); let r = t - s; let c = b / max(1.0 - st, 0.05); var x = sin(a) * s; var y = cos(a) * s;
  if (abs(c) < 1e-3) { x += sin(a) * r; y += cos(a) * r; } else { x += (cos(a) - cos(a + c * r)) / c; y += (sin(a + c * r) - sin(a)) / c; }
  return (D * x + U * y) * L;
}

@vertex fn vs(@location(0) rec: vec2u, @builtin(vertex_index) vi: u32) -> BOut {
  let org = qDraws[qCur.idx].lodQ;
  let p0 = rec.x; let seg = i32(org.z + 0.5); let sv = 2 * seg + 3; let bi = i32(vi) / sv; let j = clamp(i32(vi) - bi * sv - 1, 0, 2 * seg);
  let k = i32((p0 >> 19u) & 15u); let A = BK1[k]; let B = BK2[k]; let P = BK3[k]; let fb = f32(bi);
  let cell = vec2f(f32(p0 & 31u), f32((p0 >> 5u) & 31u)) + org.xy; let y0 = f32((p0 >> 10u) & 511u); var H = f32(p0 >> 23u) / ${BLADE.q.toFixed(1)}; var lf = 0.0;
  if ((p0 >> 31u) > 0u) { lf = f32((p0 >> 28u) & 7u); H = f32((p0 >> 23u) & 31u) / 4.0; }   // on a leaf
  let ic = vec2i(cell); let R = vec3f(cell.x + 0.5, y0, cell.y + 0.5);
  var out: BOut;
  out.pos = vec4f(2.0, 2.0, 2.0, 1.0); out.wpos = R; out.uv = vec2f(0.0); out.ao = 1.0; out.foot = vec3f(0.0); out.head = vec3f(0.0); out.kind = vec2f(0.0);
  // how many blades the cell has at this distance
  let flat2 = sc.bl.z > 0.5; let d = select(distance(R, sc.eye.xyz), 1e3, flat2);
  let dn = select(clamp(pow(${BLADE.full.toFixed(1)} / max(d, 1.0), ${BLADE.pow.toFixed(2)}), 0.0, 1.0), 0.0, flat2);
  let turf = k < 2; let stem = P.x > 0.0;
  let n = min(max(A.x * dn * sc.bl.w, select(select(2.0, 3.0, stem), ${BLADE.least.toFixed(1)}, turf)), A.x);
  let live = clamp(n - fb, 0.0, 1.0); let far = select(1.0, 1.0 - smoothstep(sc.bl.y * 0.7, sc.bl.y, d), turf);
  if (live <= 0.0 || far <= 0.0 || fb >= org.w) { return out; }
  var h1 = wvH(ic, bi * 4 + 11); var h2 = wvH(ic, bi * 4 + 12); var hc = wvH(ic, bi * 4 + 13); let h4 = wvH(ic, 9); let h5 = wvH(ic, 10);
  let pet = stem && bi > 0;
  // the foot
  var q = select(fract(vec2f(h4, h5) + fb * vec2f(0.754878, 0.569840)), vec2f(0.3) + 0.4 * vec2f(h4, h5), stem);
  if (turf) { q = (q - 0.5) * 1.4 + 0.5; }
  var F = vec3f(cell.x + q.x, y0, cell.y + q.y);
  if (stem) { h1 = wvH(ic, 11); h2 = wvH(ic, 12); hc = wvH(ic, 13); }
  let az = h1 * 6.2832;
  H *= (1.0 - B.w * h2) * far * select(live, 1.0, stem);
  // where it leans: its own way, the wind at its foot, whoever walks here
  let own = vec2f(cos(az), sin(az)) * A.z * (0.35 + 0.65 * hc); var T = vec2f(0.0); var sheen = 1.0;
  if (sc.wind.z > 0.0) {
    let wv = waveAt(F.xz); let gf = gustAt(F.xz); let fl = min(1.0, 0.25 + H * 0.35);
    T = (sc.wind.xy * (sc.wind.z * (${WAVE.lean} + ${WAVE.tilt} * wv)) + vec2f(sin(F.z * 0.9 + h1 * 3.0 + sc.wind.w * 5.3), sin(F.x * 1.3 + h2 * 3.0 + sc.wind.w * 4.7)) * (0.05 * (sc.wind.z + gf)) + sc.gustF.xy * (gf * (0.6 + 0.25 * wv))) * fl * 1.3;
    sheen = waveSheen(wv, sc.wind.z, gf);
  }
  if (sc.part[0].w > 0.0) {
    var dir = vec2f(0.0); var ws = 0.0; var ms = 0.0;
    for (var i = 0; i < 8; i++) {
      let W = sc.part[i]; if (W.w <= 0.0) { break; }
      let e = F.xz - W.xz; let l = length(e);
      if (l < W.w && abs(y0 - W.y) < 1.5) { let kk = 1.0 - l / W.w; let s = kk * (2.0 - kk); dir += e / max(l, 0.3) * s; ws += s; ms = max(ms, s); }
    }
    if (ws > 0.0) { let al = length(dir / ws); if (al > 0.001) { T += dir / (ws * al) * (1.35 * ms); } }
  }
  if (lf > 0.0 && sc.wind.z > 0.0) { F += leafSway(F, lf); }
  let L2 = own + T; let th = min(length(L2), 1.45); var U = vec3f(0.0, 1.0, 0.0); var D = vec3f(1.0, 0.0, 0.0);
  if (th > 1e-4) { D = vec3f(L2.x, 0.0, L2.y) / length(L2); }
  let r = j >> 1u; var t = f32(r) / f32(seg); let hs = B.y; var a0 = 0.25 * th; var a1 = 0.75 * th; var st = A.w; var w = A.y;
  if (hs < 1.0 && r > 0) {
    if (seg == 1) { t = 1.0; } else if (r == 1) { t = select(hs, hs + (1.0 - hs) * 0.4, seg == 2); } else if (r < seg) { t = hs + (1.0 - hs) * 0.45; } else { t = 1.0; }
  }
  var X: vec3f; var tan1: vec3f;
  if (pet) {   // a petal: a short blade from the top of the stem, out from the axis of the flower
    let top = F + arc(U, D, H, a0, a1, st, 1.0); var ax = normalize(U * cos(th) + D * sin(th));
    if (k == ${I.sun}) { ax = normalize(vec3f(sc.sunB.x, 0.45, sc.sunB.z)); }
    let e1 = normalize(cross(ax, select(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), abs(ax.x) < 0.8))); let e2 = cross(ax, e1);
    let pa = (fb + h1) * 6.2832 / P.x * select(2.0, 5.0, mod1(P.x, 2.0) < 0.5);
    D = e1 * cos(pa) + e2 * sin(pa); U = ax; F = top; a0 = 1.05; a1 = 0.5; st = 0.0; w = B.z * min(1.8, sqrt(P.x / max(n - 1.0, 1.0)));
    X = F + arc(U, D, P.y * (0.85 + 0.3 * hc) * live * far, a0, a1, st, t); let an = a0 + a1 * t; tan1 = D * sin(an) + U * cos(an);
    if (t < 0.01) { w *= 0.35; } else if (t > 0.99) { w = 0.0; }
    out.uv = vec2f(t, 0.34);
  } else {
    X = F + arc(U, D, H, a0, a1, st, t); let an = a0 + a1 * clamp((t - st) / max(1.0 - st, 0.05), 0.0, 1.0); tan1 = D * sin(an) + U * cos(an);
    let fw = mix(1.0, select(min(A.x / n, 6.0), 1.0, stem), 0.85);
    w *= fw;
    if (hs < 1.0 && t > hs - 0.01) { if (!(r == 1 && seg == 3)) { w = select(B.z * fw, 0.0, t > 0.99); } }
    else if (hs >= 1.0) { w *= 1.0 - pow(t, B.x); }
    out.uv = vec2f(t, hs);
  }
  // across: its own flat side, turned half way to the eye
  let V = select(normalize(sc.eye.xyz - X), vec3f(0.0, 1.0, 0.0), flat2); var s1 = cross(tan1, V); var s0 = cross(tan1, vec3f(cos(az * 1.7 + fb), 0.0, sin(az * 1.7 + fb)));
  let l1 = length(s1); let l0 = length(s0);
  if (l1 > 0.02) { s1 = s1 / l1; } else { s1 = vec3f(1.0, 0.0, 0.0); }
  if (l0 > 0.05) { s0 = s0 / l0; } else { s0 = s1; }
  if (dot(s0, s1) < 0.0) { s0 = -s0; }
  let S = normalize(mix(s0, s1, clamp(0.5 + d * 0.012, 0.0, 1.0)));
  let px = select(sc.bl.x * d, sc.bl.x, flat2); if (w > 0.0) { w = max(w, min(px * 1.1, w * 5.0)); }
  if (j < 2 * seg) { X += S * (w * select(0.5, -0.5, (j & 1) == 0)); }
  X.y += 0.01; out.wpos = X;
  let v = 0.86 + 0.28 * h2; out.foot = c565(rec.y >> 16u) * v * sheen; out.head = c565(rec.y & 65535u) * select(v * sheen, 0.92 + 0.16 * hc, pet);
  out.ao = select(select(mix(0.5, 1.08, smoothstep(0.0, 0.7, t)), mix(0.72, 1.08, t), turf), 1.0, pet);
  if (hs >= 1.0 && !pet && stem) { out.head = out.foot; }
  out.kind = vec2f(select(0.0, 1.0, pet), select(0.0, 1.0, k == ${I.glow}));
  var wp = X;
  if (sc.planet.z > 0.0) { let pd = max(0.0, length(wp.xz - sc.planet.xy) - sc.planet.w); let dr = pd * pd * sc.planet.z; wp.y -= dr; if (dr > 140.0) { return out; } }
  var clip = sc.vp * vec4f(wp, 1.0); clip.z = 0.5 * (clip.z + clip.w); out.pos = clip;
  return out;
}

@fragment fn fs(in: BOut) -> @location(0) vec4f {
  let vpos = in.wpos * 4.0; let pw = abs(dpdx(vpos)) + abs(dpdy(vpos)); let up = vec3f(0.0, 1.0, 0.0);
  _ = lodCut(qDraws[qCur.idx], in.wpos, up, in.pos.xy);
  let f = in.head; var c = mix(in.foot, f, in.uv.x * in.uv.x);
  if (in.kind.x < 0.5) { if (in.uv.y < 1.0) { c = select(in.foot, f, in.uv.x > in.uv.y); } }
  else {
    c = select(select(vec3f(1.0, 0.84, 0.3), vec3f(0.42, 0.27, 0.13), f.r > f.g && f.g > f.r * 0.65 && f.b < f.g * 0.72), f, in.uv.x > in.uv.y);
    if (in.kind.y > 0.5) { let ph = h3(floor(in.wpos / 5.0) + 2.0); bladeGlow = vec4f(in.foot, 0.8 + 0.34 * sin(sc.sun.w * (0.5 + ph) + ph * 40.0)); }
  }
  return shadeVox(in.wpos, vpos, up, up, c, in.ao, f32(MAT_BLADE), 0.0, 1.0, 1.0, 0.0, 0.5, 0.0, vec4f(0.0), pw, in.pos.xy);   // (show .5: no outline round a blade)
}`)(BLADE_K, _bkn, f => _bkv(f).replaceAll('vec4(', 'vec4f('), BLADE_ID);

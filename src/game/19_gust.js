// ---------- gust fronts and the waves of the wind: the numbers and the shader's part (the field itself is Wind, 22_wind.js) ----------
// Here because the shaders (20_gl.js) are made before the wind: they take WIND_GLSL, the same sums as Wind.slots and Wind.waves.
// A front is a wide curved band that travels downwind; the lattice of the fronts, their profile and who reads them: 22_wind.js.
const GUST = {
  L: 4096, W: 3072,     // a cell of the lattice: cells along the wind and across it
  p: .34,               // the share of the cells that hold a front
  rise: 56, tail: 760,  // the front comes in over rise cells and dies down over tail cells behind it
  bow: .22,             // the middle of the band runs ahead of its ends by bow × its half-width
  b0: .27, b1: .19,     // the half-width of a band across the wind, in W: b0 … b0 + b1
  a0: .8, a1: .9,       // the strength a front adds at its peak, in units of Wind.s: a0 … a0 + a1 (times the weather and the climate)
  c0: 46, c1: 64,       // the fronts travel c0 + c1 · k · base(t) cells a second (9 … 20 m/s)
  cs: 4,                // and drift cs cells a second across the wind, so no place keeps its seat in a row of the lattice
};
// THE WAVES (honami, the waves one sees run over ripe corn). Gusts of a few metres sweep the top of a canopy one after another, faster than
// the air among the stems, and each lays a patch of it over. Seen from the side or from afar the patches are light bands that run downwind.
// They are a frozen pattern in the frame that travels with the wind run, as the fronts are: two layers of value noise that go at
// different paces (so a wave changes its form as it goes) and a slow layer of lulls. Every plant, crown and lawn reads this one function at its
// own place, so a wave that crosses a field goes on over the grass beside it and into the trees.
const WAVE = {
  L: [[34, 58], [21, 33], [230, 310]],   // cells along the wind and across it, for the three layers: 7 × 12 m and 4 × 7 m gusts, 50 m lulls
  v: [1, .72, .9],      // the pace of the layers, in that of the pattern
  c0: 8, c1: 40,        // the pattern travels c0 + c1 · k · base(t) cells a second (2 … 9 m/s)
  mix: .62, n0: .38, n1: .62, lull: .45,   // the share of the first layer; the noise a gust begins and is whole at; what is left of it in a lull
  hi: .8, lo: .32, front: .2,             // the sheen: laid over, standing, under a front
  tilt: .62, lean: .07,                   // a stem tilts lean + tilt · wave radians in a wind of strength 1
};
const WAVE_M = 1048575, WAVE_IL = WAVE.L.map(l => `vec2(${(1 / l[0]).toFixed(7)}, ${(1 / l[1]).toFixed(7)})`);   // (the lattice goes round after 2^20 cells: a float holds its numbers whole)
// the fronts in the vertex shader (VS_MAIN): the same sum as Wind.slots (22_wind.js), with the numbers of GUST
const WIND_GLSL = `
uniform vec4 uGust[4]; uniform vec4 uGustF;
float gustAt(vec2 p) {
  vec2 q = p - uGustF.zw; float la = dot(q, uGustF.xy), lc = dot(q, vec2(-uGustF.y, uGustF.x)), g = 0.;
  for (int i = 0; i < 4; i++) {
    vec4 S = uGust[i]; if (S.w <= 0.) continue;
    float cr = (lc - S.y)*S.z, c2 = cr*cr; if (c2 >= 1.) continue;
    float d = S.x - ${GUST.bow.toFixed(3)}*c2/S.z - la; if (d <= 0. || d >= ${GUST.tail.toFixed(1)}) continue;
    float k = min(1., d/${GUST.rise.toFixed(1)}), f = 1. - d/${GUST.tail.toFixed(1)}, h = 1. - c2; g += S.w*k*k*(3. - 2.*k)*f*f*h*h;
  }
  return g;
}
uniform vec4 uWave[3];
float wvH(ivec2 p, int s) { p &= ${WAVE_M}; uint h = uint(p.x)*374761393u ^ uint(p.y)*668265263u ^ uint(s)*1274126177u; h = (h ^ (h >> 13))*1274126177u; return float((h ^ (h >> 16)) >> 8)/16777216.; }
float wvN(vec2 q, vec4 O, vec2 il, int s) {
  vec2 u = q*il + O.yw, i = floor(u), f = u - i; ivec2 p = ivec2(i) + ivec2(O.xz); f *= f*(3. - 2.*f);
  return mix(mix(wvH(p, s), wvH(p + ivec2(1, 0), s), f.x), mix(wvH(p + ivec2(0, 1), s), wvH(p + ivec2(1, 1), s), f.x), f.y);
}
float waveAt(vec2 p) {
  vec2 q = p - uGustF.zw; q = vec2(dot(q, uGustF.xy), dot(q, vec2(-uGustF.y, uGustF.x)));
  float n = ${WAVE.mix.toFixed(2)}*wvN(q, uWave[0], ${WAVE_IL[0]}, 1) + ${(1 - WAVE.mix).toFixed(2)}*wvN(q, uWave[1], ${WAVE_IL[1]}, 2);
  return smoothstep(${WAVE.n0.toFixed(2)}, ${WAVE.n1.toFixed(2)}, n)*(${WAVE.lull.toFixed(2)} + ${(1 - WAVE.lull).toFixed(2)}*smoothstep(.3, .7, wvN(q, uWave[2], ${WAVE_IL[2]}, 3)));
}
// how much lighter a canopy looks where the wind lays it over: w the wave, U the slow wind, gf the front
float waveSheen(float w, float U, float gf) { return 1. + min(U, 1.2)*(${WAVE.hi.toFixed(2)}*w - ${WAVE.lo.toFixed(2)}) + ${WAVE.front.toFixed(2)}*min(gf, 1.2); }
`;
// the same in WGSL, for the second renderer (20_wgpu_vox.js: the fields gust, gustF and wave of its SceneU)
const WIND_WGSL = `
fn gustAt(p: vec2f) -> f32 {
  let q = p - sc.gustF.zw; let la = dot(q, sc.gustF.xy); let lc = dot(q, vec2f(-sc.gustF.y, sc.gustF.x)); var g = 0.0;
  for (var i = 0; i < 4; i++) {
    let S = sc.gust[i]; if (S.w <= 0.0) { continue; }
    let cr = (lc - S.y) * S.z; let c2 = cr * cr; if (c2 >= 1.0) { continue; }
    let d = S.x - ${GUST.bow.toFixed(3)} * c2 / S.z - la; if (d <= 0.0 || d >= ${GUST.tail.toFixed(1)}) { continue; }
    let k = min(1.0, d / ${GUST.rise.toFixed(1)}); let f = 1.0 - d / ${GUST.tail.toFixed(1)}; let h = 1.0 - c2; g += S.w * k * k * (3.0 - 2.0 * k) * f * f * h * h;
  }
  return g;
}
fn wvH(p0: vec2i, s: i32) -> f32 {
  let p = p0 & vec2i(${WAVE_M}); var h = (u32(p.x) * 374761393u) ^ (u32(p.y) * 668265263u) ^ (u32(s) * 1274126177u);
  h = (h ^ (h >> 13u)) * 1274126177u; return f32((h ^ (h >> 16u)) >> 8u) / 16777216.0;
}
fn wvN(q: vec2f, O: vec4f, il: vec2f, s: i32) -> f32 {
  let u = q * il + O.yw; let i = floor(u); var f = u - i; let p = vec2i(i) + vec2i(O.xz); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wvH(p, s), wvH(p + vec2i(1, 0), s), f.x), mix(wvH(p + vec2i(0, 1), s), wvH(p + vec2i(1, 1), s), f.x), f.y);
}
fn waveAt(p: vec2f) -> f32 {
  let r = p - sc.gustF.zw; let q = vec2f(dot(r, sc.gustF.xy), dot(r, vec2f(-sc.gustF.y, sc.gustF.x)));
  let n = ${WAVE.mix.toFixed(2)} * wvN(q, sc.wave[0], ${WAVE_IL[0].replace('vec2', 'vec2f')}, 1) + ${(1 - WAVE.mix).toFixed(2)} * wvN(q, sc.wave[1], ${WAVE_IL[1].replace('vec2', 'vec2f')}, 2);
  return smoothstep(${WAVE.n0.toFixed(2)}, ${WAVE.n1.toFixed(2)}, n) * (${WAVE.lull.toFixed(2)} + ${(1 - WAVE.lull).toFixed(2)} * smoothstep(0.3, 0.7, wvN(q, sc.wave[2], ${WAVE_IL[2].replace('vec2', 'vec2f')}, 3)));
}
fn waveSheen(w: f32, U: f32, gf: f32) -> f32 { return 1.0 + min(U, 1.2) * (${WAVE.hi.toFixed(2)} * w - ${WAVE.lo.toFixed(2)}) + ${WAVE.front.toFixed(2)} * min(gf, 1.2); }
`;
// HOW EVERYTHING SOFT THAT IS NO STEM BENDS: leaves, what hangs on them, a flower on a leaf. h: how high the point w is over what holds it, in
// cells, up to LEAF_LV (softLv, 10_vox.js). A plant bends as a beam held at its foot (Sousa, Vegetation Procedural Animation and Shading in
// Crysis, GPU Gems 3 ch. 16: the main bending grows with the square of the height), so the foot stays on its ground and nothing slides over the
// floor. The way is a function of the place and the height alone, so whatever touches moves together. Both renderers, cells and blades call this.
const SWAY_GLSL = `
vec3 leafSway(vec3 w, float h) {
  float hf = h/${LEAF_LV.toFixed(1)}, wf = hf*hf, g = 1.8*waveAt(w.xz) - .8, gf = gustAt(w.xz);   // the wave that runs over the land, the front that bends far more
  float hk = clamp((w.y - 40.)/70., .45, 2.)*wf, lean = uWind.z*(.5 + .5*g)*.42*hk;   // tall crowns sway more
  vec2 lv = uWind.xy*lean + uGustF.xy*(gf*(2.2 + .4*g)*hk); float ll = dot(lv, lv);
  vec2 fl = vec2(sin(w.y*1.7 + w.z*.9 + uWind.w*5.3), sin(w.x*1.3 - w.y*.8 + uWind.w*4.7))*(.02*(uWind.z + 2.*gf)*wf);
  return vec3(lv.x + fl.x, -ll*.35/(1. + .12*ll), lv.y + fl.y);   // what is bent comes down as a bent rod does, and no further
}
`;
const SWAY_WGSL = `
fn leafSway(w: vec3f, h: f32) -> vec3f {
  let hf = h / ${LEAF_LV.toFixed(1)}; let wf = hf * hf; let g = 1.8 * waveAt(w.xz) - 0.8; let gf = gustAt(w.xz);
  let hk = clamp((w.y - 40.0) / 70.0, 0.45, 2.0) * wf; let lean = sc.wind.z * (0.5 + 0.5 * g) * 0.42 * hk;
  let lv = sc.wind.xy * lean + sc.gustF.xy * (gf * (2.2 + 0.4 * g) * hk); let ll = dot(lv, lv);
  let fl = vec2f(sin(w.y * 1.7 + w.z * 0.9 + sc.wind.w * 5.3), sin(w.x * 1.3 - w.y * 0.8 + sc.wind.w * 4.7)) * (0.02 * (sc.wind.z + 2.0 * gf) * wf);
  return vec3f(lv.x + fl.x, -ll * 0.35 / (1.0 + 0.12 * ll), lv.y + fl.y);
}
`;

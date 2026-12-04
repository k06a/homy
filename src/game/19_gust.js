// ---------- gust fronts: the numbers and the shader's part (the field itself is Wind, 22_wind.js) ----------
// Here because the shaders (20_gl.js) are made before the wind: the vertex shader takes WIND_GLSL, the same sum as Wind.slots.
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
`;

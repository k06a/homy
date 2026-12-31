// ---------- Tone: the tone of the whole picture by the hour, the weather and the land ----------
// Contract. The last step of the picture before the tone curve (FS_POST): one formula for every pixel, the ASC CDL of film (slope, offset, power per
// channel, then saturation; ASC Technology Committee, "ASC Color Decision List", 2009) and a contrast round the middle grey. The numbers of the hour,
// of the sky and of the land are rows of TONE and are blended, never switched: a row says how it differs from the plain picture, the differences
// add up, and the sum is eased over seconds. What shines (over white) keeps its hue: the curve bends only what is under white.
// Tone.on = false or a row of zeros is the picture as it was, to the bit.
//   s slope (three channels, minus one), o offset, p power (minus one), sat saturation (minus one), con contrast (minus one)
const TONE = {
  dawn: { s: [.05, .0, .02], o: [.006, .002, .014], p: [-.03, 0, -.05], sat: .05, con: -.03 },
  noon: { s: [.02, .015, -.005], o: [-.004, -.004, 0], p: [0, 0, 0], sat: .1, con: .07 },
  dusk: { s: [.09, .0, -.07], o: [0, -.002, .012], p: [-.05, 0, .03], sat: .14, con: .06 },
  night: { s: [-.05, 0, .07], o: [-.004, 0, .010], p: [.03, 0, -.05], sat: -.1, con: .08 },
  cloud: { s: [-.03, -.01, .015], o: [.004, .005, .008], p: [0, 0, 0], sat: -.16, con: -.05 },
  land: {
    meadow: { s: [0, .01, -.01], sat: .03 }, snow: { s: [-.025, 0, .035], sat: -.05, con: .02 }, desert: { s: [.05, .01, -.05], sat: .02, con: .03 }, tropic: { s: [0, .02, .01], sat: .12, con: .03 },
    autumn: { s: [.04, .0, -.035], sat: .07 }, sakura: { s: [.025, -.008, .02], sat: .02, con: -.03 }, savanna: { s: [.045, .02, -.05], sat: .03 }, swamp: { s: [-.025, .015, -.03], o: [.003, .006, .003], sat: -.1 }, mushroom: { s: [.01, -.015, .035], sat: .04 },
  },
};
const TONE_GLSL = `
uniform vec4 uGrS, uGrO; uniform vec3 uGrP;   // slope and saturation; offset and contrast; power
vec3 grade(vec3 c){
  float pk = max(c.r, max(c.g, c.b)), over = max(pk, 1.); vec3 x = c/over;   // what is over white is graded as the hue at full strength and gets its strength back
  x = pow(max(x*uGrS.rgb + uGrO.rgb, vec3(0.)), uGrP); float l = dot(x, vec3(.2126,.7152,.0722)); x = max(l + (x - l)*uGrS.a, vec3(0.));
  float m = clamp(l, 0., 1.), k = m + uGrO.a*4.*m*(1. - m)*(m - .42); x *= (k + 1e-4)/(m + 1e-4);   // contrast: a gentle S, black and white stay where they are
  return x*over; }
`;
const Tone = {
  on: true, v: null, t: new Float64Array(11), S: new Float32Array(4), O: new Float32Array(4), P: new Float32Array(3), scan: 0, b: 'meadow',
  add(r, k) { const t = this.t; if (!r || !k) return; for (let i = 0; i < 3; i++) { if (r.s) t[i] += r.s[i] * k; if (r.o) t[3 + i] += r.o[i] * k; if (r.p) t[6 + i] += r.p[i] * k; } t[9] += (r.sat || 0) * k; t[10] += (r.con || 0) * k; },
  // the numbers of this moment: h the height of the sun (-1..1), am before noon, c the clouds over the eye (0..1), b the land
  want(h, am, c, b) { this.t.fill(0); const lo = sstep(-.12, .03, h) * (1 - sstep(.12, .5, h)), up = sstep(.12, .5, h), ng = 1 - sstep(-.12, .03, h); this.add(TONE[am ? 'dawn' : 'dusk'], lo * (1 - .7 * c)); this.add(TONE.noon, up * (1 - c)); this.add(TONE.night, ng); this.add(TONE.cloud, c * (1 - ng)); this.add(TONE.land[b], 1 - .6 * ng); return this.t; },
  tick(dt, p, w) {
    if (!w || !w.T || Sky.classic) { this.v = null; return; }
    if ((this.scan -= dt) <= 0) { this.scan = 2; w.T.biome(p.x, p.z); this.b = BIOMES[w.T.b] || 'meadow'; }
    const t = this.want(Sky.sun[1], Sky.t != null && Sky.t < DAY_S / 2, clamp(Wx.c + Wx.r * .5, 0, 1), this.b); if (!this.v) this.v = Float64Array.from(t); else { const k = Math.min(1, dt * .5); for (let i = 0; i < 11; i++) this.v[i] += (t[i] - this.v[i]) * k; }
  },
  // the numbers for the shader (S.w below zero: the picture stays as it is); both renderers send them their own way
  vals() { const v = this.on && Shadow.nv && this.v, S = this.S, O = this.O, P = this.P; for (let i = 0; i < 3; i++) { S[i] = 1 + (v ? v[i] : 0); O[i] = v ? v[3 + i] : 0; P[i] = 1 + (v ? v[6 + i] : 0); } S[3] = v ? 1 + v[9] : -1; O[3] = v ? v[10] * 2 : 0; },
  uni(u) { this.vals(); gl.uniform4fv(u.uGrS, this.S); gl.uniform4fv(u.uGrO, this.O); gl.uniform3fv(u.uGrP, this.P); },
};

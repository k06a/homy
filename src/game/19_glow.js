// ---------- glow: everything that shines with a light of its own, in one scale ----------
// Every glowing thing says how bright it is in one unit: L = 1 is the white of the picture (SDR white, paper in daylight), linear
// light. Lamps, screens, flames, lava and glowing plants by their material (GLOW.lum, by MAT id), the sun and the moon in the sky,
// the lamp points of Flare: all of them go through the one function emit() of GLOW_GLSL, which every program that draws light
// includes. Nothing else may push a colour over white.
//   emit(c, L) = c · (1 + (L − 1)·X)^(1/γ): the picture keeps its sRGB-like values (the shaders work in them), so a light L times
//   brighter than white is the value L^(1/γ). X is the eye's adaptation: at night it takes the lights at their full strength, by day
//   (Render.day = 1) only GLOW.day of their excess over white, the way a street lamp hardly glows in sunshine; times the player's
//   ✨ Glow (Glow.k, ☰ → Screen and sound), the one setting of light.
// The picture is then drawn into a float target (Glow.fmt), so values over 1 live on to the post pass, which makes of them:
//   · on an HDR screen (20_hdr.js, WebGPU canvas in 'extended' tone mapping, Chrome 129+): the values themselves, up to GLOW.E
//     (5 → 5^2.2 ≈ 34× SDR white), the display clips at its own peak;
//   · on an ordinary screen: a bloom (Jimenez, "Next Generation Post Processing in Call of Duty: Advanced Warfare", SIGGRAPH 2014:
//     13-tap downsamples with a Karis average, tent upsamples) of what is over white, and a tone curve that leaves every value up
//     to white exactly as it was and turns what is over it into its hue at full strength washed towards white (Glow.sdr).
// With no float targets (an old GPU) emit() is off (γ exponent 0: L^0 = 1) and the picture is exactly the old one.
// The light a lamp throws on a surface (the moving lights of 57_beam.js, a flame, the beam of a saucer, the soft light and the glow of
// glowing plants) is added to the light of the day, so the same adaptation holds for it, texel by texel: seen(day, sky) is how much
// of it the eye sees, all of it in the dark and none where the daylight of the open sky falls (sky: the share of the sky the texel
// sees, the R channel of the light volume). A head light inside a tunnel lights the tunnel at noon as at night, and adds nothing to
// the sunlit snow at its mouth: a lamp never outshines the day. One function, GLSL and JS (Glow.seen), for every such light.
const GLOW = {
  lum: { 15: 10, 18: 1.6, 21: 5, 24: 3, 25: 4, 27: 4, 28: 2.6 },   // glow (lamps, vehicle lights), screen, flame, glowing plants, lava, a neon tube, glowing moss and coral
  sun: 16, moon: 2.2, flare: 12, sea: 2.6,              // the disc of the sun, the moon, the core of a lamp point (Flare), the sparkle of a glowing sea (plankton)
  day: .25,         // how much of its excess over white a light keeps for an eye in daylight
  gamma: 2.2,
  E: 5,             // the top of the HDR range sent to the screen (a picture value)
  white: 4,         // SDR: a value this far over white is washed WMAX of the way to white
  wmax: .75,
  bloom: 1, bloomHdr: .25,   // the bloom on an ordinary screen and on an HDR one (there the light itself is bright; a little glare stays)
  mips: 5,
  calm: .3,         // how much less a pixel counts in the bloom for being bright (the Karis average): per unit of its excess over white
  hold: .2, leap: 40,       // s the bloom is gathered over, so that the halo of a small lamp does not flicker as the eye moves; cells of a step of the eye that is a cut
  hdrLost: 20,     // s after HDR came on within which a lost picture (or a lost WebGPU device) is put down to it
  hdrMs: 4, hdrShare: .2,   // what the HDR hand-over should take of the main thread per frame at most (an average): ms, or this share of the
                            // frame of the rate to hold if that is more. Over it the other way of handing over is tried and the cheaper kept;
                            // HDR itself is never switched off for speed (20_hdr.js)
  ks: [0, .25, .5, .75, 1, 1.5, 2],   // the stops of the ✨ Glow slider (☰ → Screen and sound): how much of its excess over white a light keeps
};
const Glow = {
  ok: false,   // float colour targets: the picture keeps values over white
  on: true,    // ?glow=0 switches it all off (to measure what it costs)
  k: 1,        // the player's ✨ Glow (store 'glow'): multiplies every light's excess over white, on an ordinary screen and an HDR one alike;
               // 0 = lights stop at white (no bloom, nothing for HDR), 2 = twice the excess. The one knob of light, not a switch per kind.
  init() {
    if (this.inited) return; this.inited = true;
    this.k = clamp(+store.get('glow', 1) || 0, 0, 2);
    if (!IN_WORKER && /[?&]glow=0/.test(location.search)) this.on = false;
    this.ok = this.on && !!gl && !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  },
  // the format of a colour target that holds the picture before the post pass
  fmt() { this.init(); return this.ok ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE]; },
  lum(m) { return GLOW.lum[m] || 1; },
  expo(day) { return (1 - (1 - GLOW.day) * clamp(day, 0, 1)) * this.k; },
  setK(k) { this.init(); this.k = clamp(+k || 0, 0, 2); store.set('glow', this.k); },
  // how much of a lamp's light on a surface the eye sees (mirror of seen() in the GLSL): day is Render.day, sky the share of the sky seen there
  seen(day, sky) { const d = 1 - clamp(day, 0, 1) * clamp(sky, 0, 1); return d * d; },
  // the value multiplier emit() gives a light L (mirror of the GLSL)
  scale(L, day) { return this.ok ? Math.pow(1 + (L - 1) * this.expo(day), 1 / GLOW.gamma) : 1; },
  // the uniforms of emit() for a program that includes GLOW_GLSL
  uni(u, day) { this.init(); if (u.uGlowE) gl.uniform1f(u.uGlowE, this.ok ? 1 / GLOW.gamma : 0); if (u.uGlowX) gl.uniform1f(u.uGlowX, this.expo(day)); if (u.uClock) gl.uniform1f(u.uClock, Neon.clock()); },
  // SDR tone curve (mirror of tone() in FS_POST): values up to white stay; over white the hue at full strength, washed towards white
  sdr(c) {
    const pk = Math.max(c[0], c[1], c[2]); if (pk <= 1) return c.slice();
    const w = clamp((pk - 1) / GLOW.white, 0, 1) * GLOW.wmax; return c.map(v => v / pk + (1 - v / pk) * w);
  },
  // HDR: the value sent to the screen (hue kept under the top of the range), its 8-bit code on the way to WebGPU and back
  hdr(c) { const pk = Math.max(c[0], c[1], c[2]); return pk > GLOW.E ? c.map(v => v * GLOW.E / pk) : c.slice(); },
  enc(q) { return Math.round(q / GLOW.E * 255) / 255; },
  dec(v, lv) { return Math.round(v * GLOW.E * lv) / lv; },
};
const GLOW_LUM = Array.from({ length: 32 }, (_, i) => GLOW.lum[i] || 1);
const GLOW_GLSL = `
uniform float uGlowE, uGlowX;   // 1/γ (0: no glow), the eye's adaptation (19_glow.js)
const float LUM[32] = float[32](${GLOW_LUM.map(v => v.toFixed(2)).join(',')});
const float LUM_SUN = ${GLOW.sun.toFixed(2)}, LUM_MOON = ${GLOW.moon.toFixed(2)}, LUM_FLARE = ${GLOW.flare.toFixed(2)}, LUM_SEA = ${GLOW.sea.toFixed(2)};
vec3 emit(vec3 c, float L){ return c*pow(1. + (L - 1.)*uGlowX, uGlowE); }
float seen(float day, float sky){ float d = 1. - clamp(day, 0., 1.)*clamp(sky, 0., 1.); return d*d; }
`;

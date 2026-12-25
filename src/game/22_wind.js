// ---------- wind: ONE FIELD of the world clock ----------
// The wind of a world is a pure function of the seed, the place and the world clock (the weather's real seconds, Wx.clock): Wind.at(x, z, t).
// Nothing in it is summed over the frames, so every device that plays the world, at any frame rate and after any pause, has the same
// wind at the same place and moment, and so has a reload. Everything the wind moves reads this field and nothing else: crowns, stems and
// flowers (the shader gets the same numbers: u, ph, gs, gf), smoke, bubbles, kites, vanes and flags, the sails of mills, rain, the chop of
// the sea, contrails, the sound in the ears. No kind has a wind of its own.
//  - CLIMATE (the seed): how windy the world is on the whole (k) and where its wind mostly blows to (dir0).
//  - WEATHER (the clock): base — the strength over minutes, wob — the quick breathing of seconds, mean — the heading that wanders by tens
//    of degrees; run — the wind run, the integral of base in closed form (what the counter of a cup anemometer shows). Phases of the waves
//    that sway the plants, the drift of the sky and the turn of a pinwheel are the wind run times a constant.
//  - GUST FRONTS (the place and the clock): now and then a squall crosses the land as a wide curved band, bends the trees and lays the grass
//    down as it passes, and is gone. The fronts are a frozen pattern carried by the wind (Taylor's hypothesis of frozen turbulence, 1938):
//    a lattice of cells in the frame that travels downwind by way(t) (and a little across, side(t)); a cell holds one front or none (blob), all of it inside the cell, so a
//    place asks ONE cell. The profile along the wind is that of a real gust front: it comes in sharply and dies down slowly.
//  - WAVES (the place and the clock): the gusts of a few metres that run over a canopy as light bands (WAVE, 19_gust.js): a frozen
//    pattern carried downwind by the wind run, wave(x, z, t) in 0 … 1. It lies along dir0 and drifts across with the wandering heading, so
//    a turn of the wind never swings the pattern about a far origin.
// Outside a world (the start screen, the catalog) the clock is one of its own. The numbers of the fronts (GUST) and the shader's part
// (WIND_GLSL) are in 19_gust.js: the shaders are made before this file.
const Wind = {
  k: 1, wx: 0, t: 0, t0: 0, seed: 0, dir0: 0, dir: 0, s: 0, s0: 0, g: 0, turn: 0, ex: 1, ez: 0,
  u: new Float32Array(4), ph: new Float32Array(2), cl: new Float32Array(2),
  gs: new Float32Array(16), gf: new Float32Array(4), wv: new Float32Array(12),   // the fronts and the waves round the eye for the shader (fronts, under)
  o: { x: 1, z: 0, s: 0, g: 0 }, e: { x: 1, z: 0, s: 0, g: 0 }, _b:   // o: the answer of at() when no place for it is given; e: the wind at the eye this frame
  { af: 0, cc: 0, b: 1, A: 0 },
  // every world has its own climate: how windy it is on the whole and where the wind mostly blows from come from the seed;
  // the weather of the moment (calm spells, gusts, fronts) comes from the clock. There is no setting for it.
  world(seed) { this.seed = seed | 0; this.k = this.kOf(seed); this.dir0 = this.dirOf(seed); this.ex = Math.cos(this.dir0); this.ez = Math.sin(this.dir0); },
  // the climate of a seed for who has no world at hand (the generator on any thread: where the wind farms stand and how their rows lie)
  kOf(seed) { return .6 + .8 * hash2(seed | 0, 71, 9); },
  dirOf(seed) { return hash2(seed | 0, 72, 9) * TAU; },
  // THE WIND OF THE CLOCK. The slow part of the wind is a pure function of the world clock t, with no state behind it: base — the
  // "weather" of the strength, mean — where it blows to without the quick wobble, run — the wind run, the integral of base from the
  // start of the clock in closed form. Whatever must be the same on every device and after any pause of a frame is worked out from
  // these: the angle the sails of a mill have turned is the wind run times a constant (77_mill.js), not a sum over the frames.
  top: .83,   // the most base(t) reaches
  base(t) { return .4 + .26 * Math.sin(t * .021 + 1.3) + .17 * Math.sin(t * .057 + 4.1); },
  rise(t) { return .26 * .021 * Math.cos(t * .021 + 1.3) + .17 * .057 * Math.cos(t * .057 + 4.1); },   // how fast base changes
  run(t) { return .4 * t - .26 / .021 * Math.cos(t * .021 + 1.3) - .17 / .057 * Math.cos(t * .057 + 4.1); },
  mean(t) { return this.dir0 + .9 * Math.sin(t * .008 + 2.1) + .35 * Math.sin(t * .031); },
  wob(t) { return .2 * Math.sin(t * .31 + 2 * Math.sin(t * .13)) + .12 * Math.sin(t * .83 + 1.7) + .06 * Math.sin(t * 2.3 + .5); },   // the breathing of seconds
  slow(t) { return clamp(this.base(t) + this.wob(t), .04, 1.9) * this.k; },   // the strength without the fronts and the storm
  head(t) { return this.mean(t) + .12 * Math.sin(t * .19 + 1); },             // the heading of the slow wind
  // GUST FRONTS. way — how far the frame of the fronts has travelled downwind (dir0) by t, in closed form.
  way(t) { return GUST.c0 * t + GUST.c1 * this.k * this.run(t); },
  side(t) { return GUST.cs * t; },   // and how far across the wind
  // the front of the cell (i along, j across) of the lattice, or null: af — the frame coordinate of its leading edge on the axis of the
  // band, cc — the axis across the wind, b — the half-width, A — the strength at the peak. All of the band lies inside its cell.
  blob(i, j, o) {
    const G = GUST, s = this.seed; if (hash2(i, j, s ^ 0x57a1) >= G.p) return null;
    o = o || this._b; const bw = G.b0 + G.b1 * hash2(i, j, s ^ 0x57a2), b = bw * G.W, lo = G.tail + G.bow * b + 1;
    o.b = b; o.cc = (j + bw + (1 - 2 * bw) * hash2(i, j, s ^ 0x57a3)) * G.W; o.af = this.shift(j) + i * G.L + lo + (G.L - lo - 1) * hash2(i, j, s ^ 0x57a4);
    o.A = G.a0 + G.a1 * hash2(i, j, s ^ 0x57a5); return o;
  },
  shift(j) { return hash2(j, 77, this.seed ^ 0x57a6) * GUST.L; },   // the rows of the lattice are shifted against each other: no grid shows
  // the profile of a band at la along the frame and lc across it: a smooth step in, a square fall behind, a dome across
  prof(B, la, lc) {
    const cr = (lc - B.cc) / B.b, c2 = cr * cr; if (c2 >= 1) return 0;
    const d = B.af - GUST.bow * B.b * c2 - la; if (d <= 0 || d >= GUST.tail) return 0;
    const k = Math.min(1, d / GUST.rise), f = 1 - d / GUST.tail, h = 1 - c2; return B.A * k * k * (3 - 2 * k) * f * f * h * h;
  },
  mood(t) { return this.k * (.55 + .6 * this.base(t) / this.top); },   // calm weather has weak fronts
  // what the fronts add to the strength at a place and moment (0 between them)
  gust(x, z, t) {
    const G = GUST, la = x * this.ex + z * this.ez - this.way(t), lc = z * this.ex - x * this.ez - this.side(t), j = Math.floor(lc / G.W);
    const B = this.blob(Math.floor((la - this.shift(j)) / G.L), j); return B ? this.prof(B, la, lc) * this.mood(t) : 0;
  },
  // the storm over a place: rain and thunder bring wind (the weather map, 25_wx.js)
  storm(x, z) { return typeof Wx !== 'undefined' && Wx.at ? .5 * Wx.at(x, z, 1) + .9 * Wx.at(x, z, 2) : 0; },
  // THE FIELD: the wind at a place and moment: o.x, o.z — where it blows to (a unit vector), o.s — its strength, o.g — the share a
  // front adds. The slow wind blows along head(t), a front along dir0, where it travels; the wind is their sum. t left out — the
  // clock of this frame; wx left out — the storm of the weather map at the place.
  at(x, z, t, o, wx) {
    o = o || this.o; if (t === undefined) t = this.t;
    const s0 = this.slow(t), d = this.head(t), g = this.gust(x, z, t), vx = Math.cos(d) * s0 + this.ex * g, vz = Math.sin(d) * s0 + this.ez * g, l = Math.hypot(vx, vz) || 1e-9;
    o.x = vx / l; o.z = vz / l; o.s = l * (1 + (wx === undefined ? this.storm(x, z) : wx)); o.g = g; return o;
  },
  // the fronts round a place for the shader: the two rows of the lattice nearest to it and in each the two cells nearest to it (they
  // cover L/2 along the wind and W/2 across it on every side). gf — the axis of the wind and an origin near the place, gs — four of
  // (leading edge along, axis across, 1 / half-width, strength), from the origin; strength 0 — no front. slots() is the shader's sum.
  fronts(x, z, t) {
    const G = GUST, f = this.gf, S = this.gs, ox = Math.round(x / 64) * 64, oz = Math.round(z / 64) * 64, D = this.way(t), Sd = this.side(t), m = this.mood(t);
    const la = x * this.ex + z * this.ez - D, lc = z * this.ex - x * this.ez - Sd, oa = ox * this.ex + oz * this.ez - D, oc = oz * this.ex - ox * this.ez - Sd, j0 = Math.round(lc / G.W) - 1;
    f[0] = this.ex; f[1] = this.ez; f[2] = ox; f[3] = oz;
    for (let n = 0; n < 4; n++) {
      const j = j0 + (n >> 1), i = Math.round((la - this.shift(j)) / G.L) - 1 + (n & 1), B = this.blob(i, j);
      if (B) { S[n * 4] = B.af - oa; S[n * 4 + 1] = B.cc - oc; S[n * 4 + 2] = 1 / B.b; S[n * 4 + 3] = B.A * m; } else S[n * 4] = S[n * 4 + 1] = S[n * 4 + 2] = S[n * 4 + 3] = 0;
    }
  },
  // the sum the vertex shader makes of gf and gs (WIND_GLSL below, line for line): what the plants at (x, z) are bent by
  slots(x, z) {
    const G = GUST, f = this.gf, S = this.gs, qx = x - f[2], qz = z - f[3], la = qx * f[0] + qz * f[1], lc = qz * f[0] - qx * f[1]; let g = 0;
    for (let n = 0; n < 16; n += 4) {
      if (S[n + 3] <= 0) continue; const cr = (lc - S[n + 1]) * S[n + 2], c2 = cr * cr; if (c2 >= 1) continue;
      const d = S[n] - G.bow * c2 / S[n + 2] - la; if (d <= 0 || d >= G.tail) continue;
      const k = Math.min(1, d / G.rise), fl = 1 - d / G.tail, h = 1 - c2; g += S[n + 3] * k * k * (3 - 2 * k) * fl * fl * h * h;
    }
    return g;
  },
  // THE WAVES. adrift — how far the pattern has gone along dir0 and across it by t, in closed form: along with the wind run, across by the
  // sine of the heading's wander (its two slow terms, integrated)
  adrift(t, o) { const c = WAVE.c1 * this.k; o[0] = WAVE.c0 * t + c * this.run(t); o[1] = -c * .12 * (.78 / .008 * Math.cos(t * .008 + 2.1) + .33 / .031 * Math.cos(t * .031)); return o; },
  // the lattice of layer n under a point (la along, lc across) at t, as the shader is told it: the cell and the place in it
  under(n, la, lc, t, o, i) {
    const D = this.adrift(t, this._d || (this._d = [0, 0])), L = WAVE.L[n], v = WAVE.v[n], a = (la - D[0] * v) / L[0], c = (lc - D[1] * v) / L[1], fa = Math.floor(a), fc = Math.floor(c), M = WAVE_M + 1;
    o[i] = (fa % M + M) % M; o[i + 1] = a - fa; o[i + 2] = (fc % M + M) % M; o[i + 3] = c - fc; return o;
  },
  // the noise of a layer q cells (along, across) from the point o was made for: the shader's wvN, line for line
  lay(n, qa, qc, o, i) {
    const L = WAVE.L[n], u = qa / L[0] + o[i + 1], v = qc / L[1] + o[i + 3], x = Math.floor(u), y = Math.floor(v), p = o[i] + x, r = o[i + 2] + y, H = (a, b) => hash2(a & WAVE_M, b & WAVE_M, n + 1);
    let f = u - x, g = v - y; f *= f * (3 - 2 * f); g *= g * (3 - 2 * g); const a = H(p, r), b = H(p, r + 1); return (a + (H(p + 1, r) - a) * f) * (1 - g) + (b + (H(p + 1, r + 1) - b) * f) * g;
  },
  crest(a, b, c) { const W = WAVE, S = (l, h, x) => { x = clamp((x - l) / (h - l), 0, 1); return x * x * (3 - 2 * x); }; return S(W.n0, W.n1, W.mix * a + (1 - W.mix) * b) * (W.lull + (1 - W.lull) * S(.3, .7, c)); },
  // the wave at a place and moment, 0 … 1: how far a gust lays the canopy over there
  wave(x, z, t) {
    const la = x * this.ex + z * this.ez, lc = z * this.ex - x * this.ez, o = this._w || (this._w = [0, 0, 0, 0]);
    return this.crest(this.lay(0, 0, 0, this.under(0, la, lc, t, o, 0), 0), this.lay(1, 0, 0, this.under(1, la, lc, t, o, 0), 0), this.lay(2, 0, 0, this.under(2, la, lc, t, o, 0), 0));
  },
  // the same from what the shader is given (wv, about the origin of gf): waveAt of WIND_GLSL
  waves(x, z) { const f = this.gf, qx = x - f[2], qz = z - f[3], a = qx * f[0] + qz * f[1], c = qz * f[0] - qx * f[1], w = this.wv; return this.crest(this.lay(0, a, c, w, 0), this.lay(1, a, c, w, 4), this.lay(2, a, c, w, 8)); },
  // The wind of this frame at the eye. Everything here is worked out from the clock: dt only runs the clock of the screens without a world.
  tick(dt) {
    const W = typeof Walk !== 'undefined' ? Walk : null, inW = W && W.w && W.w.inf, t = this.t = inW ? Wx.clock() : (this.t0 += dt), k = this.k, P = inW && W.p;
    const x = P ? P.x : 0, z = P ? P.z : 0, o = this.at(x, z, t, this.e, this.wx), R = k * this.run(t), M = TAU * 4096;   // wx: the storm over the head, eased (25_wx.js)
    this.s = o.s; this.g = o.g; this.s0 = this.slow(t) * (1 + this.wx); this.dir = Math.atan2(o.z, o.x);
    const d = this.head(t);
    this.ph[0] = (.45 * t + 1.5 * R) % M; this.ph[1] = (1.1 * t + 3.4 * R) % M;                 // the long and the short wave run with the wind run
    this.cl[0] = this.ex * (.1 * t + .45 * R) % 65536; this.cl[1] = this.ez * (.1 * t + .45 * R) % 65536;   // the sky drifts downwind
    this.turn = (R / .6) % 4096;   // how far a pinwheel has turned
    this.u[0] = Math.cos(d); this.u[1] = Math.sin(d); this.u[2] = this.s0; this.u[3] = t % 4096;   // the shader: the slow wind; the fronts come with gs
    this.fronts(x, z, t);
    const f = this.gf, oa = f[2] * f[0] + f[3] * f[1], oc = f[3] * f[0] - f[2] * f[1]; for (let n = 0; n < 3; n++) this.under(n, oa, oc, t, this.wv, n * 4);
  },
  // the heading (radians about y, in the frame of a placed item) of a vane, a flag or a sock that turns its tail downwind, by the wind
  // at its place: the item's local +x goes where the wind blows; flutter — how much it shakes in the gusts
  vane(inst, flutter) {
    const M = inst.M, o = this.at(M[12], M[14], this.t, this._v || (this._v = {})), lx = o.x * M[0] + o.z * M[2], lz = o.x * M[8] + o.z * M[10];
    return Math.atan2(-lz, lx) + (flutter || 0) * Math.sin(this.t * (2.1 + o.s * 3) + M[12]) * Math.min(1, .3 + o.s);
  },
};

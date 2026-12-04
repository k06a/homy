// ---------- wind: variable, with gusts, lulls and a slowly changing direction ----------
// The strength is the sum of a slow "weather" (minutes), gusts (seconds) and rare squalls; the direction wanders by tens of degrees.
// The shader gets the direction, the strength and two phases — the distance travelled by a long and a short wave: crowns, stems and flowers sway with them,
// light and dark stripes run across the grass, clouds drift faster. The phases grow faster the stronger the wind.
const Wind = {
  k: 1, wx: 0, t: 0, t0: 0, seed: 0, dir0: 0, dir: 0, s: 0, gust: 0, turn: 0,
  u: new Float32Array(4), ph: new Float32Array(2), cl: new Float32Array(2),
  // every world has its own climate: how windy it is on the whole and where the wind mostly blows from come from the seed;
  // the weather of the moment (calm spells, gusts, squalls) is added in tick(). There is no setting for it.
  world(seed) { this.seed = seed | 0; this.k = this.kOf(seed); this.dir0 = this.dirOf(seed); },
  // the climate of a seed for who has no world at hand (the generator on any thread: where the wind farms stand and how their rows lie)
  kOf(seed) { return .6 + .8 * hash2(seed | 0, 71, 9); },
  dirOf(seed) { return hash2(seed | 0, 72, 9) * TAU; },
  // THE WIND OF THE CLOCK. The slow part of the wind is a pure function of the world clock t, with no state behind it: base — the
  // "weather" of the strength (the gusts and what the smoothing of tick adds ride on it), mean — where it blows to without the quick
  // wobble, run — the wind run, the integral of base from the start of the clock in closed form (what the counter of a cup anemometer
  // shows: how far the air has gone by). Whatever must be the same on every device and after any pause of a frame is worked out from
  // these: the angle the sails of a mill have turned is the wind run times a constant (77_mill.js), not a sum over the frames.
  top: .83,   // the most base(t) reaches
  base(t) { return .4 + .26 * Math.sin(t * .021 + 1.3) + .17 * Math.sin(t * .057 + 4.1); },
  rise(t) { return .26 * .021 * Math.cos(t * .021 + 1.3) + .17 * .057 * Math.cos(t * .057 + 4.1); },   // how fast base changes
  run(t) { return .4 * t - .26 / .021 * Math.cos(t * .021 + 1.3) - .17 / .057 * Math.cos(t * .057 + 4.1); },
  mean(t) { return this.dir0 + .9 * Math.sin(t * .008 + 2.1) + .35 * Math.sin(t * .031); },
  // The wind of a world is a function of its clock (the weather's real seconds, Wx.clock): every device that plays the world feels
  // the same gusts at the same moment, the kites, the vanes and the sails of the mills agree, and a reload finds the same weather.
  // Outside a world (the start screen, the catalog) it runs on a clock of its own.
  tick(dt) {
    const inW = typeof Walk !== 'undefined' && Walk.w && Walk.w.inf, t = this.t = inW ? Wx.clock() : (this.t0 += dt), k = this.k;
    const base = this.base(t);                                                                                                       // "weather": now calmer, now windier
    const gusts = .2 * Math.sin(t * .31 + 2 * Math.sin(t * .13)) + .12 * Math.sin(t * .83 + 1.7) + .06 * Math.sin(t * 2.3 + .5);     // gusts
    this.gust = this.squall(t);
    const target = clamp((base + gusts) * (1 + this.gust), .04, 1.9) * k * (1 + this.wx);   // wx: rain and thunder bring wind (25_wx.js)
    this.s += (target - this.s) * Math.min(1, dt * (target > this.s ? 2.2 : .9));                                                     // comes in faster than it dies down
    this.dir = this.mean(t) + .12 * Math.sin(t * .19 + 1);
    const s = this.s, dx = Math.cos(this.dir), dz = Math.sin(this.dir), W = TAU * 4096;
    this.ph[0] = (this.ph[0] + dt * (.45 + s * 1.5)) % W; this.ph[1] = (this.ph[1] + dt * (1.1 + s * 3.4)) % W;
    this.cl[0] += dx * dt * (.1 + s * .45); this.cl[1] += dz * dt * (.1 + s * .45);
    this.turn = (this.turn + dt * s / .6) % 4096;   // how far the sails of a mill have turned: at the average wind as fast as they were made to turn
    this.u[0] = dx; this.u[1] = dz; this.u[2] = s; this.u[3] = t % 4096;
  },
  // a squall comes in sharply and dies down: about every other slot of 30 s has one, at an hour and of a strength of its own
  squall(t) {
    let g = 0; const n = Math.floor(t / 30);
    for (let i = n - 2; i <= n; i++) { const h = hash2(i, this.seed, 74); if (h > .5) continue; const t0 = (i + hash2(i, this.seed, 75)) * 30; if (t >= t0) g = Math.max(g, (.5 + .8 * hash2(i, this.seed, 76)) * Math.exp(-(t - t0) * .3)); }
    return g;
  },
  // the heading (radians about y, in the frame of a placed item) of a vane, a flag or a sock that turns its tail downwind:
  // the item's local +x goes where the wind blows; flutter — how much it shakes in the gusts
  vane(inst, flutter) {
    const M = inst.M, dx = Math.cos(this.dir), dz = Math.sin(this.dir), lx = dx * M[0] + dz * M[2], lz = dx * M[8] + dz * M[10];
    return Math.atan2(-lz, lx) + (flutter || 0) * Math.sin(Anim.t * (2.1 + this.s * 3) + inst.x) * Math.min(1, .3 + this.s);
  },
};

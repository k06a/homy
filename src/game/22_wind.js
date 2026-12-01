// ---------- wind: variable, with gusts, lulls and a slowly changing direction ----------
// The strength is the sum of a slow "weather" (minutes), gusts (seconds) and rare squalls; the direction wanders by tens of degrees.
// The shader gets the direction, the strength and two phases — the distance travelled by a long and a short wave: crowns, stems and flowers sway with them,
// light and dark stripes run across the grass, clouds drift faster. The phases grow faster the stronger the wind.
const Wind = {
  k: 1, wx: 0, t: Math.random() * 600, dir0: Math.random() * TAU, dir: 0, s: 0, gust: 0, gustT: 8,
  u: new Float32Array(4), ph: new Float32Array(2), cl: new Float32Array(2),
  // every world has its own climate: how windy it is on the whole and where the wind mostly blows from come from the seed;
  // the weather of the moment (calm spells, gusts, squalls) is added in tick(). There is no setting for it.
  world(seed) { this.k = .6 + .8 * hash2(seed | 0, 71, 9); this.dir0 = hash2(seed | 0, 72, 9) * TAU; },
  tick(dt) {
    this.t += dt; const t = this.t, k = this.k;
    const base = .4 + .26 * Math.sin(t * .021 + 1.3) + .17 * Math.sin(t * .057 + 4.1);                                              // "weather": now calmer, now windier
    const gusts = .2 * Math.sin(t * .31 + 2 * Math.sin(t * .13)) + .12 * Math.sin(t * .83 + 1.7) + .06 * Math.sin(t * 2.3 + .5);     // gusts
    this.gustT -= dt; if (this.gustT <= 0) { this.gustT = 14 + Math.random() * 45; this.gust = .5 + Math.random() * .8; }             // a squall: comes in sharply and dies down
    this.gust *= Math.exp(-dt * .3);
    const target = clamp((base + gusts) * (1 + this.gust), .04, 1.9) * k * (1 + this.wx);   // wx: rain and thunder bring wind (25_wx.js)
    this.s += (target - this.s) * Math.min(1, dt * (target > this.s ? 2.2 : .9));                                                     // comes in faster than it dies down
    this.dir = this.dir0 + .9 * Math.sin(t * .008 + 2.1) + .35 * Math.sin(t * .031) + .12 * Math.sin(t * .19 + 1);
    const s = this.s, dx = Math.cos(this.dir), dz = Math.sin(this.dir), W = TAU * 4096;
    this.ph[0] = (this.ph[0] + dt * (.45 + s * 1.5)) % W; this.ph[1] = (this.ph[1] + dt * (1.1 + s * 3.4)) % W;
    this.cl[0] += dx * dt * (.1 + s * .45); this.cl[1] += dz * dt * (.1 + s * .45);
    this.u[0] = dx; this.u[1] = dz; this.u[2] = s; this.u[3] = t % 4096;
  },
};

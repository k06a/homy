// ---------- the geography of the world far from home: seas with their coasts, rivers in their valleys ----------
// Two noise fields add the seas and the rivers to the hills, lakes and mountains of the world beyond the home's own scene, so every scale of the world (the exact voxels, the far cubes, the maps) gets them for free, like the landforms of 31_terrforms.js:
//  · the sea: a slow "continent" field c; where it falls under the threshold of the world (gthr, 7 to 18 % of the land) the land goes down
//    to a beach and on under the water; mountains stand in it as rocky headlands and islands;
//  · the rivers: the line where a second field crosses its middle value. Such lines wind for kilometres, join the lakes and end at the sea; the
//    distance to the line comes from the value and its slope, so the bed keeps its width. Around the bed a valley is carved: gentle on the
//    plains, deep and steep through the mountains (the Swiss way: the valleys are where the rivers, the towns and the roads are).
// Nothing of it comes near the home (GEO_H0..GEO_H1): the scene the player chose stays as it is.
// What a point tells the rest of the generator (set by Terr.geo, read after Terr.nat / Terr.at): gco — the continent field over the
// threshold (< 0 is the sea), grd — the distance to the nearest river axis in cells (1e9: no river near), grw — that river's half width.
const OXB = 700;   // what rivers leave: islands and bars in mid-stream, fords, oxbow lakes (Terr.geo)
const RIV_V = 4.2;   // the current in the middle of a river, cells a second (about 0.8 m/s)
const GEO_C = 15000, GEO_R = 3800, GEO_GR = .493 / GEO_R, GEO_MID = .49, GEO_H0 = 1900, GEO_H1 = 2700;
// ---- the level above: continents and oceans, climate belts, islands of many kinds ----
// The world gets one more level on top of its hierarchy, so the coarse scales (the big map out to 200 km) show real shapes instead of noise:
//  · continents: a slow field (GEO_M, warped by another, GEO_MW) under the world's threshold is the ocean, 5 to 40 km across; the old field
//    of GEO_C breaks the coasts into bays, headlands and coastal islands (GEO_DK) and leaves a few inland seas (GEO_IN). The world's origin
//    in that field is chosen (macroInit) so that the home stands well inside a continent: the home scene never changes;
//  · climate belts: a slower field still (GEO_K) warms or cools whole regions (Terr.biome), so a continent has a snowy north or a desert;
//  · islands: a sparse grid (ISL_G) puts an island of a kind (ISL) in about half of the cells of the open sea; the kind follows the
//    climate, each kind has its own shape and nature (a volcano, an atoll with its lagoon, a fjord island, an archipelago, …);
//  · the rivers open into estuaries at the sea and get tributaries, so there are mouths and confluences for the towns (34_settle.js).
// Both slow fields are kept on a grid of GEO_MG cells and interpolated: they cost a few look-ups a point.
const GEO_M = 110000, GEO_MW = 230000, GEO_K = 330000, GEO_MG = 640, GEO_DK = .9, GEO_IN = .012, GEO_R2 = 2300, GEO_GR2 = .45 / GEO_R2, GEO_TB = .16;
const ISL_G = 8000;
Object.assign(Terr.prototype, {
  geoInit() { this.gthr = .27 + hash2(this.s, 1, 1999) * .08; this.gco = 1; this.grd = 1e9; this.grw = 0; this.gtd = 1e9; this.ib = -1; this.isl0 = null; this.macroInit(); },
  // the sea field: < 0 under the sea (more negative: further out, deeper), > 0 on land: the continents and the oceans,
  // their coasts broken into bays and headlands by the field of GEO_C, a few inland seas
  geoE(x, z) {
    const fc = fbm(x / GEO_C, z / GEO_C, this.s + 150, 3, this.oc(GEO_C, 3, 2.03));
    let e = this.macro(x, z) + (fc - .5) * GEO_DK;
    if (e > -.05 && e < .05) e += (fbm(x / 1100, z / 1100, this.s + 155, 3, this.oc(1100, 3, 2.03)) - .5) * .07 * sstep(.05, .02, Math.abs(e));   // coves, points and skerries along the coast
    return Math.min(e, fc - this.gthr + GEO_IN);
  },
  // the same with the islands (31_terrgeo.js below): what ships, ports and seaplanes ask (seaE < 0: open water)
  seaE(x, z) {
    let e = this.geoE(x, z);
    const I = this.isleAt(x, z); if (I) { const d = this.isleD(I, x, z); if (d < 1) e = Math.max(e, (1 - d) * .05 + .001); }
    return e;
  },
  // The oxbow lake of a square of OXB cells (or null): the loop a meander left when the river cut it off. A ring whose centre stands
  // a little off the bank, so the part of it away from the river is a horseshoe open to the river, as the real ones are; the part by
  // the bank is the plug of silt that sealed the loop (Terr.geo leaves it dry). A few candidates a square, the first that fits wins;
  // the river is asked at the centre with all its octaves, so every scale of the world has the same lakes.
  oxbow(cx, cz) {
    const k = 'o' + cx + ',' + cz; let o = this.gc.get(k); if (o !== undefined) return o; o = null;
    const s = this.s, f = (u, v) => fbm(u / GEO_R, v / GEO_R, s + 160, 4, 4) - GEO_MID;
    for (let i = 0; i < 6 && !o; i++) {
      const r = 70 + 50 * hash2(cx + i * 7, cz, s + 177), x = (cx + .28 + .44 * hash2(cx, cz + i * 7, s + 175)) * OXB, z = (cz + .28 + .44 * hash2(cx + i * 7, cz + i * 7, s + 176)) * OXB;   // (the ring stays in its square)
      const n0 = f(x, z); if (Math.abs(n0) > .03) continue;
      const d = Math.abs(n0) / Math.max(Math.hypot(f(x + 12, z) - n0, f(x, z + 12) - n0) / 12, GEO_GR * .3), wr = 15 + 20 * vnoise(x / 3000, z / 3000, s + 163);
      if (!(d > wr + 24 + r * .15 && d < wr + 24 + r * .6)) continue;
      const w = wr * .55, R = r + w + 60; let free = 1;   // as wide as the river that left it, a little silted up; not where a landform (a volcano, a sinkhole, a rift) has its ground
      for (let j = 0; j < 5 && free; j++) for (const F of this.forms(Math.floor((x + [0, R, -R, 0, 0][j]) / FORM_G), Math.floor((z + [0, 0, 0, R, -R][j]) / FORM_G))) if (F.t < 3 && Math.hypot(F.x - x, F.z - z) < R + (F.t === 0 ? F.R : F.t === 1 ? F.R + 12 : F.L + 300)) { free = 0; break; }   // (stones, t 3 and 4, stand on a flood plain as on any other)
      if (free) o = { x, z, r, w, sg: n0 > 0 ? 1 : -1 };   // sg: its side of the river
    }
    this.gc.set(k, o); return o;
  },
  // Terr.nat hook (before the landforms): h — the height so far, m — how much of a mountain it is. Returns the height; this.gm is the new m,
  // this.gs — the point is under the sea (swell), this.gsd — sand
  geo(x, z, h, m) {
    this.gco = 1; this.grd = 1e9; this.grw = 0; this.gs = 0; this.gsd = 0; this.gm = m; this.gtd = 1e9; this.ilf = 0; this.ick = 0; this.igf = -1;
    const dh = Math.hypot(x - this.lx / 2, z - this.lz / 2); if (dh < GEO_H0) return h;
    const mk = sstep(GEO_H0, GEO_H1, dh), s = this.s, hill = sstep(.25, .7, m);
    // ---- the sea ----
    const e = this.geoE(x, z); this.gco = e;
    let g = h;
    if (e < .03) {   // the coast: the land comes down to a beach (≈ 1000 cells of shore), then the bed goes down to about 11 m;
      // its mountains go under too, only those near a coast stay as headlands and rocks: the islands of the open sea are the islands below)
      const t = e > 0 ? WL0 + 1.6 + e * 200 : WL0 + .6 - Math.min(54, -e * 2200), w = (e > 0 ? sstep(.03, .004, e) : 1) * (1 - hill * .85 * sstep(-.03, -.006, e));
      if (t < g) g += (t - g) * w;
      if (e < 0 && g < WL0) this.gs = 1;
      if (e > -.002 && e < .005 && g > WL0 - 4 && g < WL0 + 5 && hill < .5) this.gsd = 1;
    }
    // ---- the rivers ----
    if (e > -.004) {
      const n0 = fbm(x / GEO_R, z / GEO_R, s + 160, 4, this.oc(GEO_R, 4, 2.03)) - GEO_MID, a = Math.abs(n0);
      if (a < .065) {
        let gr = GEO_GR;
        if (a < .022) {   // near the water the true slope of the field: the bed keeps its width where the field is flat or steep
          const nx = fbm((x + 12) / GEO_R, z / GEO_R, s + 160, 4, this.oc(GEO_R, 4, 2.03)) - GEO_MID, nz = fbm(x / GEO_R, (z + 12) / GEO_R, s + 160, 4, this.oc(GEO_R, 4, 2.03)) - GEO_MID;
          gr = lerp(Math.max(Math.hypot(nx - n0, nz - n0) / 12, GEO_GR * .3), GEO_GR, sstep(.012, .022, a));
        }
        const d = a / gr, wr = (15 + 20 * vnoise(x / 3000, z / 3000, s + 163)) * (1 + 1.6 * sstep(.022, -.002, e)); this.grd = d; this.grw = wr;   // the mouth opens into an estuary
        // the valley: its floor a little over the water, its sides rise gently on the plains and steeply in the mountains
        let v = WL0 + 3.5 + Math.max(0, d - wr - 10) * (.09 + .55 * m);
        if (d < wr) { const k = d / wr; v = Math.min(v, WL0 - .5 - 7 * (1 - k * k)); }
        else if (d < wr + 10) v = Math.min(v, WL0 + .3 + (d - wr) * .32);
        if (e > .03) {   // (not in an estuary: ships turn there)
          // what a river leaves in its bed and beside it (docs/LANDFORMS.md): an island or a bar of sand in mid-stream where the river is
          // wide, a ford where the whole bed is shallow gravel, an oxbow lake on the plain: a piece of an old channel beside the river.
          // Each is a patch of a slow noise along the river, so its place is the seed's and every scale of the world has it.
          const ti = wr >= 22 ? sstep(.75, .81, vnoise(x / 240, z / 240, s + 171)) : 0, tf = ti > 0 ? 0 : sstep(.8, .86, vnoise(x / 200, z / 200, s + 173));
          if (ti > 0 && d < wr * .5) { const t = ti * sstep(wr * .5, wr * .28, d); v = lerp(v, WL0 + 1.4 + 1.2 * vnoise(x / 23, z / 23, s + 172), t); if (t > .4) this.gsd = 1; }
          else if (tf > 0 && d < wr) { v = Math.max(v, lerp(v, WL0 - 1.7, tf)); if (tf > .5) this.gsd = 1; }
        }
        if (v < g) { g = v; this.gm = m * sstep(wr + 30, wr + 300, d); }
        if (d < wr + 5 && g > WL0 - 9 && g < WL0 + 3) this.gsd = 1;
        if (e > .03 && m < .25) {   // the oxbow: dug into the land as it is (the valley rule above is not asked again)
          const o = this.oxbow(Math.floor(x / OXB), Math.floor(z / OXB));
          if (o && d > wr + 24 && n0 * o.sg > 0) { const od = Math.hypot(x - o.x, z - o.z), t = sstep(wr + 24, wr + 34, d) * sstep(.25, .15, m) * sstep(WL0 + 30, WL0 + 20, g) * sstep(.625, .615, this._c[4]);   // (_c[4]: a table land rises here, 31_terrforms.js)
            // the loop lies on its own piece of flood plain (the river levelled it while it wandered here; the valley side ends at it in a bluff)
            g = Math.min(g, lerp(g, WL0 + 3.5, t * sstep(o.r + o.w + 46, o.r + o.w + 6, od)));
            const q = (od - o.r) / o.w; if (q > -1 && q < 1) g = Math.min(g, lerp(g, WL0 - .5 - 3 * (1 - q * q), t)); } }
      }
      // a tributary. The line of a third field, kept only on one side of the river (gts) and only within GEO_TB of it: it rises
      // at a spring, grows as it goes and runs into the river, so the land gets confluences (and a town likes to stand at one)
      const sd = n0 * this.gts;
      if (sd > 0 && sd < GEO_TB) {
        const S2 = GEO_R2, sd2 = s + 166, o2 = this.oc(S2, 3, 2.03), f2 = (u, v) => fbm(u / S2, v / S2, sd2, 3, o2) - .5, n1 = f2(x, z), a1 = Math.abs(n1);
        if (a1 < .05) {
          // only where its line heads for the river (across the band, not along it): the field's closed loops break into streams that come down to it
          const gx = f2(x + 12, z) - n1, gz = f2(x, z + 12) - n1, g1 = Math.hypot(gx, gz), f0 = (u, v) => fbm(u / GEO_R, v / GEO_R, s + 160, 4, this.oc(GEO_R, 4, 2.03)) - GEO_MID;
          const hx = f0(x + 24, z) - n0, hz = f0(x, z + 24) - n0, cs = Math.abs(gx * hx + gz * hz) / (g1 * Math.hypot(hx, hz) + 1e-12);
          let gr = GEO_GR2; if (a1 < .016) gr = lerp(Math.max(g1 / 12, GEO_GR2 * .3), GEO_GR2, sstep(.008, .016, a1));
          const d1 = a1 / gr, w1 = 3 + 11 * sstep(GEO_TB, .01, sd), fd = sstep(GEO_TB, GEO_TB * .75, sd) * sstep(.8, .5, cs); this.gtd = fd > .5 ? d1 : 1e9; this.gtw = w1;
          let v = WL0 + 3 + Math.max(0, d1 - w1 - 8) * (.12 + .5 * m);
          if (d1 < w1) { const k = d1 / w1; v = Math.min(v, WL0 - .5 - (2 + w1 * .3) * (1 - k * k)); }
          else if (d1 < w1 + 8) v = Math.min(v, WL0 + .3 + (d1 - w1) * .35);
          if (v < g) { g += (v - g) * fd; this.gm = Math.min(this.gm, m * (1 - fd + fd * sstep(w1 + 20, w1 + 200, d1))); }
          if (d1 < w1 + 3 && fd > .5 && g > WL0 - 6 && g < WL0 + 2) this.gsd = 1;
        }
      }
    }
    const I = this.isleAt(x, z); if (I) g = this.isleH(I, x, z, g, e);   // the islands of the open sea
    if (mk < 1) { g = h + (g - h) * mk; this.gm = m + (this.gm - m) * mk; if (mk < .5) { this.gs = 0; this.gsd = 0; } }
    return g;
  },
  // the distance from (x, z) to the nearest river axis, from the field and its true slope (T.grd is exact only near the water)
  geoDist(x, z) {
    const S = GEO_R, sd = this.s + 160, f = (u, v) => fbm(u / S, v / S, sd, 4) - GEO_MID, n0 = f(x, z), g = Math.hypot(f(x + 16, z) - n0, f(x, z + 16) - n0) / 16;
    return g < 1e-9 ? 1e9 : Math.abs(n0) / g;
  },
  // the spot that stands D cells from the nearest river axis (k 0) or the coast (k 1), on the side of (x, z): [x, z], or null when that
  // water is further than reach (for the settlements: a town by the river, a port on the sea)
  geoPull(x, z, k, D, reach) {
    const f = k ? (u, v) => this.geoE(u, v) : (u, v) => fbm(u / GEO_R, v / GEO_R, this.s + 160, 4) - GEO_MID;
    const x0 = x, z0 = z; let sg = 0;
    for (let it = 0; it < 4; it++) {   // a few Newton steps along the slope of the field
      const n0 = f(x, z), gx = (f(x + 16, z) - n0) / 16, gz = (f(x, z + 16) - n0) / 16, g = Math.hypot(gx, gz); if (g < 1e-9) return null;
      if (!it) sg = k ? 1 : Math.sign(n0); const d = sg * n0 / g; if (!it && (d - D > reach || d < -D)) return null;
      x -= sg * gx / g * (d - D); z -= sg * gz / g * (d - D); if (Math.abs(d - D) < 8) break;
    }
    return Math.hypot(x - x0, z - z0) > reach + D ? null : [Math.round(x), Math.round(z)];
  },
  // The current of the water at (x, z), cells a second, into o = [x, z]. Rivers run along their beds, fastest in the middle (RIV_V) and slower
  // towards the banks; lakes, ponds and the sea stand still (the sea has its waves, Sea.h). The river of the home scene runs towards its
  // mouth (or, without one, the way the seed says); the rivers far from home (31_terrgeo.js) run along the line of their field, all of them
  // with the field's higher side on the same hand (the way is the seed's), so a river never turns back on itself.
  current(x, z, o) {
    const T = this; o[0] = o[1] = 0;
    if (T.wR && (T.rv || T.near(x) > 0)) {
      let d, tx, tz, sg;
      if (T.rv) { d = x - T.rx(z); tx = (T.rx(z + 4) - T.rx(z - 4)) / 8; tz = 1; sg = T.rm ? 1 : hash2(T.s, 61, 977) < .5 ? 1 : -1; }
      else { d = z - T.river(x); tx = 1; tz = (T.river(x + 4) - T.river(x - 4)) / 8; sg = T.rm ? T.rm.e || 1 : hash2(T.s, 62, 977) < .5 ? 1 : -1; }
      const k = 1 - (d / 21) * (d / 21); if (k > 0) { const v = RIV_V * Math.sqrt(k) * sg / Math.hypot(tx, tz); o[0] = tx * v; o[1] = tz * v; return o; }
    }
    if (T.geo) {
      T.at(x, z); if (!(T.grd < T.grw + 2)) return o;
      const S = GEO_R, sd = T.s + 160, f = (u, v) => fbm(u / S, v / S, sd, 4) - GEO_MID, n0 = f(x, z), gx = f(x + 8, z) - n0, gz = f(x, z + 8) - n0, g = Math.hypot(gx, gz);
      if (g < 1e-12) return o;
      const sg = hash2(T.s, 63, 977) < .5 ? 1 : -1, tx = -gz / g * sg, tz = gx / g * sg;   // along the line of the field, the higher side always on the same hand: one way along the whole river
      const q = Math.max(0, T.grd) / Math.max(4, T.grw), v = RIV_V * Math.sqrt(Math.max(0, 1 - q * q)); o[0] = tx * v; o[1] = tz * v;
    }
    return o;
  },
});
// ---- the islands: kinds, with the share of each in a cold, a mild and a hot climate, the radius (cells) and the height over the sea ----
// b: the biome by climate [cold, mild, hot]; f: how wooded; sand: beaches. The names are in Terr.isleName.
const ISL = [
  { id: 'volcano', w: [1, 2, 2], r: [500, 1300], H: [170, 260], b: [1, 0, 3], f: .35, sand: 1 },
  { id: 'atoll', w: [0, 0, 3], r: [650, 1300], H: [1, 2], b: [3, 3, 3], f: .35, sand: 1 },
  { id: 'archipelago', w: [2, 3, 1], r: [900, 1800], H: [14, 42], b: [1, 0, 3], f: .6, sand: 1 },
  { id: 'fjord', w: [3, .6, 0], r: [1000, 2200], H: [140, 230], b: [1, 0, 0], f: .3, sand: 0 },
  { id: 'tropic', w: [0, .5, 4], r: [400, 1500], H: [14, 44], b: [3, 3, 3], f: .6, sand: 1 },
  { id: 'polar', w: [3, 0, 0], r: [500, 1800], H: [25, 70], b: [1, 1, 1], f: .12, sand: 0 },
  { id: 'desert', w: [0, .3, 2], r: [500, 1400], H: [6, 16], b: [2, 2, 2], f: 0, sand: 1 },
  { id: 'rocky', w: [2, 2, .6], r: [300, 900], H: [30, 62], b: [1, 0, 6], f: .3, sand: 0 },
  { id: 'cay', w: [0, .4, 2], r: [130, 280], H: [2, 3], b: [3, 3, 3], f: .2, sand: 1 },
  { id: 'mangrove', w: [0, .3, 2], r: [400, 1100], H: [1, 2], b: [7, 7, 7], f: .9, sand: 0 },
  { id: 'forest', w: [1.5, 3, .5], r: [400, 1500], H: [25, 70], b: [0, 4, 3], f: 1, sand: 1 },
  { id: 'sakura', w: [0, 1.6, .3], r: [400, 1100], H: [15, 35], b: [5, 5, 5], f: .55, sand: 1 },
  { id: 'mushroom', w: [0, 1, .4], r: [400, 1000], H: [15, 40], b: [8, 8, 8], f: .95, sand: 1 },
  { id: 'mesa', w: [0, .8, 1.5], r: [450, 1100], H: [70, 120], b: [6, 6, 6], f: .1, sand: 1 },
];
const ISL_P = .55;   // the share of the cells of the open sea that hold an island
Object.assign(Terr.prototype, {
  // the world's place in the continent field: the first of a row of seeded origins that puts the home well inside a continent
  macroInit() {
    const s = this.s, hx = this.lx / 2, hz = this.lz / 2; this.mcn = new Map(); this.icn = new Map(); this._mx = NaN;
    this.mthr = .52 + (hash2(s, 3, 1999) - .5) * .04; this.gts = hash2(s, 64, 977) < .5 ? 1 : -1;
    for (let k = 0; k < 96; k++) {
      this.mox = Math.round((hash2(s, k, 2003) - .5) * 6e6); this.moz = Math.round((hash2(s, k, 2005) - .5) * 6e6);
      if (this.macroRaw(hx + this.mox, hz + this.moz)[0] - this.mthr > .035) break;
    }
  },
  // the two slow fields at a point of the field's own frame: [continent, climate]
  macroRaw(u, v) {
    const s = this.s, wu = fbm(u / GEO_MW, v / GEO_MW, s + 171, 2) - .5, wv = fbm(u / GEO_MW, v / GEO_MW, s + 172, 2) - .5;
    return [fbm((u + wu * GEO_M * 1.2) / GEO_M, (v + wv * GEO_M * 1.2) / GEO_M, s + 170, 5), fbm(u / GEO_K, v / GEO_K, s + 180, 2)];
  },
  macroN(ix, iz) {
    const M = this.mcn, k = (ix + 32768) * 65536 + (iz + 32768); let n = M.get(k);
    if (!n) { n = this.macroRaw(ix * GEO_MG + this.mox, iz * GEO_MG + this.moz); if (M.size > 60000) M.clear(); M.set(k, n); }
    return n;
  },
  macroAt(x, z) {
    if (x === this._mx && z === this._mz) return; this._mx = x; this._mz = z;
    const fx = x / GEO_MG, fz = z / GEO_MG, ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
    const a = this.macroN(ix, iz), b = this.macroN(ix + 1, iz), c = this.macroN(ix, iz + 1), d = this.macroN(ix + 1, iz + 1);
    this._mc = (a[0] * (1 - u) + b[0] * u) * (1 - v) + (c[0] * (1 - u) + d[0] * u) * v; this._mk = (a[1] * (1 - u) + b[1] * u) * (1 - v) + (c[1] * (1 - u) + d[1] * u) * v;
  },
  // the continent value (> 0 land) and the climate bias of the region (added to the temperature of Terr.biome)
  macro(x, z) { this.macroAt(x, z); return (this._mc - this.mthr) * 2.4; },
  climB(x, z) { this.macroAt(x, z); return (this._mk - .5) * 1.1; },
  // ---- islands ----
  // the island of a cell of ISL_G (or null): always computed at full detail, so every scale of the world sees the same islands
  isleCell(ix, iz) {
    const M = this.icn, key = (ix + 32768) * 65536 + (iz + 32768); let I = M.get(key); if (I !== undefined) return I;
    I = null; const s = this.s, h = j => hash2(ix, iz, s + 2100 + j);
    if (h(0) < ISL_P) {
      const q0 = this.q; this.q = 0;
      const cx = Math.round((ix + .5 + (h(1) - .5) * .12) * ISL_G), cz = Math.round((iz + .5 + (h(2) - .5) * .12) * ISL_G), e0 = this.geoE(cx, cz);
      const tt = fbm(cx / 2600, cz / 2600, s + 50, 3) + this.climB(cx, cz), cl = tt < .41 ? 0 : tt > .59 ? 2 : 1;
      this.q = q0;
      if (e0 < -.014 && Math.hypot(cx - this.lx / 2, cz - this.lz / 2) > GEO_H1 + ISL_G) {
        let tot = 0; for (const K of ISL) tot += K.w[cl]; let p = h(3) * tot, k = 0; for (; k < ISL.length - 1; k++) { p -= ISL[k].w[cl]; if (p < 0) break; }
        const K = ISL[k], r = Math.round(K.r[0] + h(4) * (K.r[1] - K.r[0])), sd = (h(5) * 65536) | 0;
        I = { id: key, k, kind: K.id, x: cx, z: cz, r, R: Math.ceil(r * 1.6 + 120), H: K.H[0] + h(6) * (K.H[1] - K.H[0]), b: K.b[cl], f: K.f, sand: K.sand, sd, sub: null, fj: null };
        if (k === 2) {   // an archipelago: islets of a few sizes scattered over its circle
          const n = 5 + Math.floor(h(7) * 7); I.sub = [];
          for (let i = 0; i < n; i++) { const a = h(10 + i) * TAU, rr = Math.sqrt(h(30 + i)) * r * .8, ri = r * (.08 + h(50 + i) * .17); I.sub.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr, ri]); }
        }
        if (k === 3) {   // a fjord island: deep narrow inlets reach into its mountains from the sea
          const n = 4 + Math.floor(h(7) * 4), a0 = h(8) * TAU; I.fj = [];
          for (let i = 0; i < n; i++) I.fj.push([a0 + (i + (h(10 + i) - .5) * .5) * TAU / n, .45 + h(30 + i) * .35]);
        }
      }
    }
    if (M.size > 4000) M.clear(); M.set(key, I); return I;
  },
  // the island whose reach covers (x, z), or null
  isleAt(x, z) {
    const I = this.isleCell(Math.floor(x / ISL_G), Math.floor(z / ISL_G));
    return I && Math.abs(x - I.x) < I.R && Math.abs(z - I.z) < I.R ? I : null;
  },
  // the islands whose reach meets a rectangle (for the settlements, ports, ferries and seaplanes)
  isles(x0, z0, x1, z1) {
    const out = [];
    for (let iz = Math.floor((z0 - 4000) / ISL_G); iz <= Math.floor((z1 + 4000) / ISL_G); iz++) for (let ix = Math.floor((x0 - 4000) / ISL_G); ix <= Math.floor((x1 + 4000) / ISL_G); ix++) {
      const I = this.isleCell(ix, iz); if (I && I.x + I.R >= x0 && I.x - I.R <= x1 && I.z + I.R >= z0 && I.z - I.R <= z1) out.push(I);
    }
    return out;
  },
  isle(x, z) { const I = this.isleAt(x, z); return I && this.isleD(I, x, z) < 1 ? I : null; },
  // how far into the island (x, z) is: < 1 on it, 1 at the shore (the shore is ragged), > 1 out in the water
  isleD(I, x, z) {
    if (I.sub) { let b = 9; for (const q of I.sub) { const d = Math.hypot(x - q[0], z - q[1]) / q[2]; if (d < b) b = d; } return b + (vnoise(x / 60, z / 60, I.sd + 1) - .5) * .3; }
    const r = I.r, a = r * .32, c = r * .09 + 20;
    return Math.hypot(x - I.x, z - I.z) / r + (vnoise(x / a, z / a, I.sd) - .5) * .34 + (vnoise(x / c, z / c, I.sd + 1) - .5) * .12;
  },
  // the land of the island over the bed g (e: the sea field there). Sets the fields of the point the island decides: the sea, the sand,
  // the rock (gm), its kind (ilf: 1 red rock, 2 basalt, 3 ash), cliffs (ick), the woods (igf)
  isleH(I, x, z, g, e) {
    const d = this.isleD(I, x, z);
    if (d >= 1) { const t = WL0 + 1 - (d - 1) * 80; if (t > g) { g = t; if (I.sand && t > WL0 - 7) this.gsd = 1; } return g; }   // the shelf: the bed rises towards the shore
    const u = 1 - d, sd = I.sd, n = vnoise(x / 260, z / 260, sd + 2), H = I.H; let p = 0; this.igf = I.f; this.gm = 0;   // the island's own rock, not the mountains of the field under the sea
    switch (I.k) {
      case 0: {   // volcano: a round cone steepening to a crater, basalt flanks, ash at the top, black beaches
        const c = Math.hypot(x - I.x, z - I.z) / I.r, rim = H * Math.pow(.87, 1.3);
        p = H * Math.pow(Math.max(0, 1 - c), 1.3) * sstep(0, .2, u) + 3 * u + (ridged(x / 90, z / 90, sd + 3, 2, this.oc(90, 2, 2.1)) - .4) * 10 * u;
        if (c < .13) p = rim - 50 * (1 - (c / .13) * (c / .13));
        this.gm = Math.max(this.gm, sstep(.35, .75, 1 - c)); this.ilf = c < .22 ? 3 : c < .7 || d > .9 ? 2 : 0; if (c < .6) this.igf = 0; break;
      }
      case 1: {   // atoll: a ring of sand round a shallow lagoon, cut by a few passes
        const a = Math.atan2(z - I.z, x - I.x), pass = vnoise(Math.cos(a) * 2.6 + 9, Math.sin(a) * 2.6 + 9, sd + 5) < .3;
        p = d < .76 ? -3 - 4 * sstep(.72, .3, d) : 1.2 + 1.6 * sstep(.78, .86, d) * sstep(.98, .9, d);
        if (pass && d > .7) p = Math.min(p, -3); this.gsd = 1; break;
      }
      case 2: p = 2 + H * Math.pow(u, 1.3) * (.5 + n); if (d > .82) this.gsd = 1; if (p > 30) this.gm = Math.max(this.gm, .4); break;   // archipelago (d is to the nearest islet)
      case 3: {   // fjord island: a mountain mass, the sea reaching into it along narrow deep inlets with sheer walls
        const mass = 4 + H * (.45 + .55 * ridged(x / 420, z / 420, sd + 3, 3, this.oc(420, 3, 2.1))) * sstep(0, .25, u);
        const rho = Math.hypot(x - I.x, z - I.z), th = Math.atan2(z - I.z, x - I.x); let fh = mass;
        for (const [a0, L] of I.fj) {
          if (u > L + .08) continue; const wig = (vnoise(rho / 260, a0 * 3, sd + 7) - .5) * .6, da = ((th - a0 - wig) % TAU + TAU * 1.5) % TAU - Math.PI;
          const w = (26 + 44 * (1 - u / L)) * (1 + 30 * Math.max(0, u - L)), k = Math.abs(da) * rho / w;
          const t = k < 1 ? -5 - 26 * (1 - k * k) : k < 2.2 ? -2 + (k - 1) / 1.2 * (mass + 2) : mass; if (t < fh) { fh = t; if (k > .85 && k < 2.2) this.ick = 1; }
        }
        p = fh; this.gm = Math.max(this.gm, sstep(25, 70, p)); break;
      }
      case 4: p = 3 + H * Math.pow(u, 1.6) * (.55 + .9 * n); if (d > .8) this.gsd = 1; break;   // tropic: low green hills, wide beaches
      case 5: p = 4 + H * Math.pow(u, 1.2) * (.5 + .8 * ridged(x / 300, z / 300, sd + 4, 2, this.oc(300, 2, 2.1))); this.gm = Math.max(this.gm, sstep(.4, .8, u * n * 1.6)); break;   // polar: snow and ice, pack ice round it (Terr.biome)
      case 6: p = 3 + H * u + ridged(x / 110, z / 110, sd + 4, 2, this.oc(110, 2, 2.1)) * 14 * sstep(0, .3, u); this.gsd = 1; break;   // desert: dunes to the water
      case 7: p = 1 + H * (.8 + .3 * n) * sstep(.985, .91, d); if (d > .88) this.ick = 1; this.gm = Math.max(this.gm, .45); break;   // rocky: a plateau on sheer cliffs
      case 8: p = 1 + 2.5 * u; this.gsd = 1; break;   // cay: a low bank of sand with a few palms
      case 9: p = .3 + 1.4 * u; if (d > .12 && vnoise(x / 50, z / 50, sd + 6) < .34) p = -2.5; break;   // mangrove: a swamp forest at the water, channels through it
      case 10: p = 4 + H * Math.pow(u, 1.1) * (.4 + .9 * n); if (d > .9) this.gsd = 1; break;   // forest: wooded hills
      case 11: p = 4 + H * Math.pow(u, 1.3) * (.5 + .6 * n); if (d > .88) this.gsd = 1; break;   // sakura: gentle hills in blossom
      case 12: p = 4 + H * Math.pow(u, 1.3) * (.6 + .6 * n); if (d > .9) this.gsd = 1; break;   // mushroom: the glowing forest of the fairy tales
      case 13: {   // mesa: a table mountain of red rock on a skirt of savanna
        p = d < .62 ? H + 4 * (n - .5) : d < .7 ? lerp(H, 14, sstep(.62, .7, d)) : 14 * sstep(1, .7, d);
        if (d > .58 && d < .72) this.ick = 1; if (p > 8) this.ilf = 1; if (d > .9) this.gsd = 1; break;
      }
    }
    const t = WL0 + 1 + p;
    if (t >= WL0) { this.gco = Math.max(e, u * .05 + .001); this.gs = 0; } else this.gco = Math.min(e, -.001);
    return t;
  },
  // the name of the island the player stands on (the label of the place), or ''
  isleName(x, z) {
    const I = this.isle(x, z); if (!I) return '';
    return [tr('🌋 Вулканический остров', '🌋 Volcanic island'), tr('🪸 Атолл', '🪸 Atoll'), tr('🏝️ Архипелаг', '🏝️ Archipelago'), tr('🏔️ Остров фьордов', '🏔️ Fjord island'), tr('🌴 Тропический остров', '🌴 Tropical island'),
      tr('🧊 Полярный остров', '🧊 Polar island'), tr('🏜️ Остров-пустыня', '🏜️ Desert island'), tr('🪨 Скалистый остров', '🪨 Rocky island'), tr('🏖️ Песчаный островок', '🏖️ Sandy cay'), tr('🌿 Мангровый остров', '🌿 Mangrove island'),
      tr('🌲 Лесной остров', '🌲 Forest island'), tr('🌸 Остров сакуры', '🌸 Sakura island'), tr('🍄 Грибной остров', '🍄 Mushroom island'), tr('⛰️ Столовая гора', '⛰️ Table mountain island')][I.k];
  },
  // ---- Level M ('macro', 20.48 km): H_M (320 m grid) + eps_M, continent/island/climate fields, Strahler river summary, home footprint ----
  mkMacro(i, j, x0, z0, s) {
    return this.withProbe(LV_G, 1, () => {
      const G = LV_G, N = (s / G) | 0, W = N + 1, hm = new Float32Array(W * W), cont = new Float32Array(W * W), clim = new Float32Array(W * W);
      let maxM = 0, maxDs = 0;
      for (let v = 0; v < W; v++) {
        const pz = z0 + v * G;
        for (let u = 0; u < W; u++) {
          const px = x0 + u * G, k = v * W + u;
          hm[k] = this.natC(px, pz);
          cont[k] = this.gco;
          clim[k] = this.climB(px, pz);
          if (this.m > maxM) maxM = this.m;
          if (this.ds > maxDs) maxDs = this.ds;
        }
      }
      // Conservative error bound |Terr.natC(x, z) - H_M(x, z)| <= eps_M across all finer octaves + landforms
      const epsM = Math.ceil(68 + this.amp * 0.55 + 14 * maxDs + 290 * Math.pow(maxM, 1.2) + 260);
      // Islands owned by or overlapping this macro chunk
      const isls = this.isles(x0, z0, x0 + s, z0 + s), islArr = new Float32Array(isls.length * 8);
      for (let k = 0; k < isls.length; k++) {
        const I = isls[k], o = k * 8;
        islArr[o] = I.x; islArr[o + 1] = I.z; islArr[o + 2] = I.r; islArr[o + 3] = I.R;
        islArr[o + 4] = I.H; islArr[o + 5] = I.k; islArr[o + 6] = I.b; islArr[o + 7] = I.f;
      }
      // River Strahler network summary segments on the 320 m grid (tributaries order 1, trunk rivers order 2..3)
      const rivs = [], sd = this.s, cxH = this.lx / 2, czH = this.lz / 2;
      const rf = (u, v) => fbm(u / GEO_R, v / GEO_R, sd + 160, 4) - GEO_MID;
      const tf = (u, v) => fbm(u / GEO_R2, v / GEO_R2, sd + 166, 3) - 0.5;
      const rGrid = new Float32Array(W * W), tGrid = new Float32Array(W * W);
      for (let v = 0; v < W; v++) for (let u = 0; u < W; u++) {
        const px = x0 + u * G, pz = z0 + v * G, k = v * W + u;
        rGrid[k] = rf(px, pz); tGrid[k] = tf(px, pz);
      }
      for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) {
        const k = v * W + u, e = cont[k];
        if (e <= -0.004) continue;
        const px = x0 + (u + 0.5) * G, pz = z0 + (v + 0.5) * G;
        if (Math.hypot(px - cxH, pz - czH) < GEO_H0) continue;
        const r00 = rGrid[k], r10 = rGrid[k + 1], r01 = rGrid[k + W], r11 = rGrid[k + W + 1];
        const rMin = Math.min(r00, r10, r01, r11), rMax = Math.max(r00, r10, r01, r11);
        const t00 = tGrid[k], t10 = tGrid[k + 1], t01 = tGrid[k + W], t11 = tGrid[k + W + 1];
        const tCross = Math.min(t00, t10, t01, t11) <= 0 && Math.max(t00, t10, t01, t11) >= 0;
        if (rMin <= 0 && rMax >= 0) {
          const wr = (15 + 20 * vnoise(px / 3000, pz / 3000, sd + 163)) * (1 + 1.6 * sstep(0.022, -0.002, e));
          const ord = e < 0.03 || tCross ? 3 : 2;
          const sg = lvHash(sd, 1, i, j, u, v) & 1 ? 1 : -1;
          const gx = (r10 - r00 + r11 - r01) * 0.5, gz = (r01 - r00 + r11 - r10) * 0.5, gl = Math.hypot(gx, gz) || 1;
          const tx = -gz / gl * sg * (G * 0.5), tz = gx / gl * sg * (G * 0.5);
          rivs.push(px - tx, pz - tz, px + tx, pz + tz, ord, wr);
        } else if (tCross && r00 * this.gts > 0 && r00 * this.gts < GEO_TB) {
          const sd0 = r00 * this.gts, w1 = 3 + 11 * sstep(GEO_TB, 0.01, sd0);
          const gx = (t10 - t00 + t11 - t01) * 0.5, gz = (t01 - t00 + t11 - t10) * 0.5, gl = Math.hypot(gx, gz) || 1;
          const tx = -gz / gl * (G * 0.5), tz = gx / gl * (G * 0.5);
          rivs.push(px - tx, pz - tz, px + tx, pz + tz, 1, w1);
        }
      }
      const rivArr = new Float32Array(rivs);
      // Home scene footprint reservation (invariant to lazy street end discovery)
      const hx0 = this.noRoad ? -600 : -1800, hx1 = this.lx + (this.noRoad ? 600 : 1800);
      const hz0 = -500, hz1 = Math.max(this.lz + 500, SLOT + 320);
      const hasHome = hx1 >= x0 && hx0 <= x0 + s && hz1 >= z0 && hz0 <= z0 + s ? 1 : 0;
      const meta = Float32Array.from([i, j, x0, z0, s, epsM, hasHome, hx0, hz0, hx1, hz1, LG]);
      return {
        i, j, x0, z0, s, epsM,
        home: hasHome ? { x0: hx0, z0: hz0, x1: hx1, z1: hz1, y: LG } : null,
        meta, hm, cont, clim, isl: islArr, riv: rivArr,
      };
    });
  },
  macroChunk(x, z) { return Lv.get(this, 'macro', Lv.idx('macro', x), Lv.idx('macro', z)); },
  hM(x, z) {
    const M = this.macroChunk(x, z), G = LV_G, W = ((M.s / G) | 0) + 1;
    const fx = clamp((x - M.x0) / G, 0, W - 1.0001), fz = clamp((z - M.z0) / G, 0, W - 1.0001);
    const u = fx | 0, v = fz | 0, tx = fx - u, tz = fz - v, k = v * W + u, hm = M.hm;
    return (hm[k] * (1 - tx) + hm[k + 1] * tx) * (1 - tz) + (hm[k + W] * (1 - tx) + hm[k + W + 1] * tx) * tz;
  },
  epsM(x, z) { return this.macroChunk(x, z).epsM; },
});
Terr.packMacro = r => Lv.pack(1, [r.meta, r.hm, r.cont, r.clim, r.isl, r.riv]);
Terr.unpackMacro = buf => {
  const u = Lv.unpack(buf); if (!u || u.secs.length < 6) return null;
  const [meta, hm, cont, clim, isl, riv] = u.secs;
  return {
    i: meta[0] | 0, j: meta[1] | 0, x0: meta[2], z0: meta[3], s: meta[4], epsM: meta[5],
    home: meta[6] ? { x0: meta[7], z0: meta[8], x1: meta[9], z1: meta[10], y: meta[11] } : null,
    meta, hm, cont, clim, isl, riv,
  };
};
Lv.def('macro', {
  lv: 'M',
  reads: { macro: LV_S.M },
  pack: r => Terr.packMacro(r),
  unpack: b => Terr.unpackMacro(b),
  make: (T, i, j, x0, z0, s) => T.mkMacro(i, j, x0, z0, s),
});

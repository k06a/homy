// ---------- seams of the land: where two kinds of ground meet there is a band of both, never a line ----------
// RULE (docs/ARCHITECTURE.md, World generator: "A seam is a band, not a line"). The makers of the land decide by a threshold (a biome by the
// climate, rock by the mountain measure, sand by the height over the water), and those of the ways by a corridor of a fixed width. Each
// threshold drew a line one cell thin and each corridor a smooth plane, whatever stood on the two sides. In nature a border is an ECOTONE: the two
// sides stand in patches in each other, large ones first, then single plants (Clements 1905; the mixing of ecosystems over a terrain follows
// Cordonnier et al. 2017); at the foot of a rock lies its scree; a water has its margin; an earthwork takes rounded, benched and stony faces by its height
// and its ground (FHWA, Context Sensitive Rock Slope Design, 2011, chapter 4: rounding, warping, staggered benches).
// THE DECISIONS STAY PLAIN. Terr.b and Terr.nat are what they were: a town, a field, the ice of a water ask the plain biome, so a field has no holes and
// a lake no speckles of ice. The band is asked for by what covers the ground (Land.surf) and by what grows on it (Terr.small, Terr.under, Terr.prop).
// Everything is a pure function of the seed and the place; a coarse caller (step) leaves out what is finer than its cells.
//
//   Eco.on(T)                       the law holds in this world (ECO_GW)
//   Eco.biome(T, x, z, b, step)     whose nature covers (x, z), b — the plain biome there: near a border that of a place a little aside
//   Eco.mixed(T, x, z)              can a border of two biomes be felt there (once a block of ECO.BK cells)
//   Eco.of(T, x, z)                 the same for the point the land was asked for last
//   Eco.snowy(T, x, z, b, step)     does snow cover a WAY there, b the plain biome: the one question of a road, a track, a deck and the far tiles
//   Eco.way(T, b, m)                the biome a way at a point asks by: b the plain one, m the one that covers the land there
//   Eco.bank(T)                     how thick the bushes stand on the skirt of an earthwork
//   Eco.wob(T, x, z, step)          the swing of every threshold: patches and grain, about -1 to 1
//   Eco.cover(L, …)                 the block of the ground of the open land (the chain of Land.surf); leaves what lies under it in L._u
//   Eco.face(T, x, z, h, y, w)      the height of an earthwork that blends the land h into the level y by the weight w (0 the land, 1 the level):
//                                   low ones as before, high ones uneven and benched. The one law of every skirt: roads, railways, places, airports
//   Eco.work(L, …)                  the ground of an earthwork: the verge of a way, the rock or the earth of a cut, stones where a bank stands in water
const ECO_GW = 153, VERGE_ISL_GW = 155;   // VERGE_ISL_GW: no verge of a way runs over the island of a roundabout (35_span.js)
// Worlds where a way takes its snow by the plain biome. The snow of a way is a cell high and wheels go over it: in patches every one of them was
// a step across the lane (230 on the tracks of one world, 33 on its decks). What is driven on turns white once, along one line
const WAY_SNOW_GW = 156;
// BK: the block the borders are asked for by · R: how far a border is felt (no less than half the reaches of A together) · A: how far aside the biome is looked up, by scales [cells of a patch, reach]
// scree: the mountain measure where the stones begin under the rock (which begins at .22) · low: earthworks under this height keep their plain
// skirt · step: the least height of a bench · stone: a cut deeper than this shows the rock · bush: how far off a carriageway its verge takes bushes
const ECO = { BK: 64, R: 118, A: [[88, 150], [21, 60], [2, 26]], scree: .17, low: 10, step: 25, bench: 42, stone: 11, bush: 10 };
const Eco = {
  on(T) { return (T.gw | 0) >= ECO_GW; },
  // the plain biome of a point; the point the land was asked for last stays as it was
  plain(T, x, z) { return T.withProbe(0, 0, () => T.biome(x, z)); },
  mixed(T, x, z) {
    const M = T._eco || (T._eco = new Map()), K = ECO.BK, gx = Math.floor(x / K), gz = Math.floor(z / K), key = (gx + 32768) * 65536 + gz + 32768; let v = M.get(key); if (v !== undefined) return v;
    v = T.withProbe(0, 0, () => { const R = ECO.R, d = (K + 2 * R) / 6, b = T.biome(gx * K - R, gz * K - R); for (let k = 0; k <= 6; k++) for (let i = 0; i <= 6; i++) if (T.biome(gx * K - R + i * d, gz * K - R + k * d) !== b) return true; return false; });
    if (M.size > 16384) M.clear(); M.set(key, v); return v;
  },
  biome(T, x, z, b, step = 0) {
    if (step > 16 || !this.mixed(T, x, z)) return b;
    let dx = 0, dz = 0; const s = T.s + 610;
    for (let k = 0; k < 3; k++) { const [g, a] = ECO.A[k]; if (g < step) break; const X = x / g, Z = z / g; dx += a * ((k < 2 ? vnoise(X, Z, s + k * 2) : hash2(Math.floor(X), Math.floor(Z), s + 4)) - .5); dz += a * ((k < 2 ? vnoise(X, Z, s + k * 2 + 1) : hash2(Math.floor(X), Math.floor(Z), s + 5)) - .5); }
    return this.plain(T, x + dx, z + dz);
  },
  // the nature that covers the point the land was asked for last (Terr.small, Terr.under, Terr.prop)
  of(T, x, z) { return this.on(T) ? this.biome(T, x, z, T.b) : T.b; },
  // does snow cover the way at the point asked for last: one line across it, no patches (WAY_SNOW_GW)
  snowy(T, x, z, b = T.b, step = 0) { return (this.on(T) && (T.gw | 0) < WAY_SNOW_GW ? this.biome(T, x, z, b, step) : b) === 1; },
  way(T, b, m) { return (T.gw | 0) >= WAY_SNOW_GW ? b : m; },
  // the skirt of an earthwork at the point asked for last: how thick its bushes stand (the share of the cells of Terr.under), 0 where it is none
  bank(T) { return this.on(T) && T.flat > 0 && T.flat < .9 && !T.rd && !T.lk ? T.ew < -ECO.stone ? .1 : .3 : 0; },
  wob(T, x, z, step = 0) {
    let v = (vnoise(x / 41, z / 41, T.s + 620) - .5) * 1.5; if (step <= 8) v += (vnoise(x / 9, z / 9, T.s + 621) - .5) * .9; if (step <= 2) v += (hash2(Math.floor(x), Math.floor(z), T.s + 622) - .5) * .6; return v;
  },
  pal(L) { return L._eco || (L._eco = this.mk(L)); },
  mk(L) { const P = { grav: L.bid(MAT.stone, '#a79f90'), grav2: L.bid(MAT.stone, '#8d8578') }; for (const k in P) L.nat[P[k]] = 1; return P; },
  // step: 0 the exact blocks, else the cell of a coarse caller; sea: the water here is the sea; sl: the height of the step to the neighbours
  cover(L, x, z, h, sl, b, m, f, rk, sd, step, sea) {
    const B = L.B, T = L.T, w = this.wob(T, x, z, step), up = h - (WL + 1); let s;
    if (rk) return L._u = B.rock;
    b = this.biome(T, x, z, b, step);
    const dune = sd && b !== 2 && up > 1 + (1 - w) * 2.2;   // the back of a beach: the grass comes down between the sand
    if (sd && !dune || up <= (sd ? 0 : w * .9)) {
      if (b === 1 && h >= WL) { L._u = B.dirt; return B.snow; }
      if (b === 7 && !sd) return L._u = B.mud;
      if (sd || sea || b === 2 || b === 6) return L._u = B.sand;
      // the margin of a lake or a river: stretches of sand, of gravel, of mud, and of turf down to the water
      const p = vnoise(x / 58, z / 58, T.s + 623) + w * .06;
      if (p < .4 || up < -6 - w * 4) return L._u = B.sand;
      if (p < .52) { const G = this.pal(L); L._u = B.sand; return step > 2 || hash2(x, z, T.s + 624) < .6 ? G.grav : G.grav2; }
      if (p < .64 || up < 0) return L._u = B.mud;
    }
    L._u = B.dirt;
    const mw = m + w * .035, hw = h + w * 16;
    if (mw > .22 && (sl >= 2 || hw > LG + 110)) { L._u = B.stone; return hw + w * 12 > LG + (b === 1 ? 40 : MELT_H) && sl < 3 ? B.snow : B.rock; }
    // the scree under the rock: narrow tongues of stones on the slope at its foot, single stones where the ground is level;
    // none on ground somebody levelled, and in the land of snow only where the slope sheds it
    if (mw > ECO.scree && b !== 2 && sl < 3 && !L._nc && (b !== 1 || sl === 2)) {
      const k = Math.min(1, (mw - ECO.scree) / (.22 - ECO.scree)), n = vnoise(x / 13, z / 13, T.s + 625) + w * .08;
      if (n > (sl >= 1 ? 1 - .22 * k : 1.12 - .2 * k)) { const G = this.pal(L); L._u = B.stone; const r = hash2(x, z, T.s + 626); return step > 2 || r < .5 ? G.grav2 : r < .85 ? G.grav : B.stone; }
    }
    if (b === 0) s = f + w * .09 > .45 ? (!step && hash2(x, z, 77) < .12 ? B.dirt : B.fgrass) : B.grass;
    else if (b === 2) { s = B.sand; L._u = B.sstone; }
    else s = B.bg[b];
    if (sl >= 2 && sl <= 4 && b !== 1 && b !== 2 && w > -.35) L._u = s;   // a slope the turf holds: grass on its steps too
    return s;
  },
  face(T, x, z, h, y, w) {
    const D = h - y, a = Math.abs(D); if (a <= ECO.low || w <= 0 || w >= 1) return h - D * w;
    let u = 1 - w; const e = 4 * u * (1 - u), k = Math.min(1, (a - ECO.low) / 24);   // u: 0 at the level, 1 at the land; e: nothing at both ends
    u += e * k * ((vnoise(x / 29, z / 29, T.s + 630) - .5) * .5 + (T.q > 8 ? 0 : (vnoise(x / 7, z / 7, T.s + 631) - .5) * .14));
    // the ledges: a quarter of a very high face each, or they would be too narrow to hold anything; half of the way is level ground, half a wall
    if (D > ECO.bench) { const S = Math.max(ECO.step, a / 4), v = u * a / S + (vnoise(x / 60, z / 60, T.s + 632) - .5) * .9, i = Math.floor(v), g = i + sstep(.5, 1, v - i); u += (g - v) * S / a * Math.min(1, e * 3) * Math.min(1, (a - ECO.bench) / 20); }
    return y + D * clamp(u, 0, 1);
  },
  // e: how far the land stands over (a fill) or under (a cut) what it was; vg: the class of the way whose verge this is (0 none); s: the block of the open land here
  work(L, x, z, h, sl, e, vg, b, s, step) {
    const B = L.B, T = L.T, w = this.wob(T, x, z, step), G = this.pal(L), r = step > 2 ? .5 : hash2(x, z, T.s + 640);
    const bank = e > 2 && h <= WL + 3 + w * 2 && h > WL - 5;
    if (vg && !bank) { if (vg === 5) return s; if (r > .82 + w * .1 && s !== B.snow) return s; if (b === 1) return s; L._u = B.stone; return vg === 1 ? (r < .5 ? B.dirt : s) : r < .45 ? G.grav : G.grav2; }
    if (bank) { L._u = B.stone; return r < .4 ? B.stone : r < .75 ? B.rock : G.grav2; }   // stones laid where a bank stands in water (a riprap)
    if (sl < 2 || s === B.rock || s === B.snow && sl < 3) return s;
    if (e < -ECO.stone - w * 5) { L._u = B.stone; return b === 1 && sl < 3 ? s : B.rock; }
    if (e < -2) { L._u = B.dirt; return w > .1 && sl < 4 ? s : r < .15 ? G.grav2 : B.dirt; }
    if (e > 2) { if (w > .42 && sl >= 3) { L._u = B.stone; return r < .5 ? G.grav2 : B.stone; } L._u = b === 1 || b === 2 ? L._u : s; }
    return s;
  },
};

// ---------- the geography of the world far from home: seas with their coasts, rivers in their valleys (worlds since GENV.gw GEO_GW) ----------
// Before this the world beyond the home's own scene had hills, lakes in the hollows and mountains, but no sea and no river. Two noise fields
// add them, so every scale of the world (the exact voxels, the far cubes, the maps) gets them for free, like the landforms of 31_terrforms.js:
//  · the sea: a slow "continent" field c; where it falls under the threshold of the world (gthr, 7 to 18 % of the land) the land goes down
//    to a beach and on under the water; mountains stand in it as rocky headlands and islands;
//  · the rivers: the line where a second field crosses its middle value. Such lines wind for kilometres, join the lakes and end at the sea; the
//    distance to the line comes from the value and its slope, so the bed keeps its width. Around the bed a valley is carved: gentle on the
//    plains, deep and steep through the mountains (the Swiss way: the valleys are where the rivers, the towns and the roads are).
// Nothing of it comes near the home (GEO_H0..GEO_H1): the scene the player chose stays as it is.
// What a point tells the rest of the generator (set by Terr.geo, read after Terr.nat / Terr.at): gco — the continent field over the
// threshold (< 0 is the sea), grd — the distance to the nearest river axis in cells (1e9: no river near), grw — that river's half width.
const GEO_C = 15000, GEO_R = 3800, GEO_GR = .493 / GEO_R, GEO_MID = .49, GEO_H0 = 1900, GEO_H1 = 2700;
Object.assign(Terr.prototype, {
  geoInit() { this.gthr = .27 + hash2(this.s, 1, 1999) * .08; this.gco = 1; this.grd = 1e9; this.grw = 0; },
  // Terr.nat hook (before the landforms): h — the height so far, m — how much of a mountain it is. Returns the height; this.gm is the new m,
  // this.gs — the point is under the sea (swell), this.gsd — sand
  geo(x, z, h, m) {
    this.gco = 1; this.grd = 1e9; this.grw = 0; this.gs = 0; this.gsd = 0; this.gm = m;
    const dh = Math.hypot(x - this.lx / 2, z - this.lz / 2); if (dh < GEO_H0) return h;
    const mk = sstep(GEO_H0, GEO_H1, dh), s = this.s, hill = sstep(.25, .7, m);
    // ---- the sea ----
    const e = fbm(x / GEO_C, z / GEO_C, s + 150, 3, this.oc(GEO_C, 3, 2.03)) - this.gthr; this.gco = e;
    let g = h;
    if (e < .03) {   // the coast: the land comes down to a beach (≈ 1000 cells of shore), then the bed goes down to about 9 m
      const t = e > 0 ? WL0 + 1.6 + e * 200 : WL0 + .6 - Math.min(44, -e * 2200), w = (e > 0 ? sstep(.03, .004, e) : 1) * (1 - hill * .85);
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
        const d = a / gr, wr = 15 + 20 * vnoise(x / 3000, z / 3000, s + 163); this.grd = d; this.grw = wr;
        // the valley: its floor a little over the water, its sides rise gently on the plains and steeply in the mountains
        let v = WL0 + 3.5 + Math.max(0, d - wr - 10) * (.09 + .55 * m);
        if (d < wr) { const k = d / wr; v = Math.min(v, WL0 - .5 - 7 * (1 - k * k)); }
        else if (d < wr + 10) v = Math.min(v, WL0 + .3 + (d - wr) * .32);
        if (v < g) { g = v; this.gm = m * sstep(wr + 30, wr + 300, d); }
        if (d < wr + 5 && g > WL0 - 9 && g < WL0 + 3) this.gsd = 1;
      }
    }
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
    const S = k ? GEO_C : GEO_R, sd = this.s + (k ? 150 : 160), o = k ? 3 : 4, f = (u, v) => fbm(u / S, v / S, sd, o) - (k ? this.gthr : GEO_MID);
    const x0 = x, z0 = z; let sg = 0;
    for (let it = 0; it < 4; it++) {   // a few Newton steps along the slope of the field
      const n0 = f(x, z), gx = (f(x + 16, z) - n0) / 16, gz = (f(x, z + 16) - n0) / 16, g = Math.hypot(gx, gz); if (g < 1e-9) return null;
      if (!it) sg = k ? 1 : Math.sign(n0); const d = sg * n0 / g; if (!it && (d - D > reach || d < -D)) return null;
      x -= sg * gx / g * (d - D); z -= sg * gz / g * (d - D); if (Math.abs(d - D) < 8) break;
    }
    return Math.hypot(x - x0, z - z0) > reach + D ? null : [Math.round(x), Math.round(z)];
  },
});

// ---------- one owner for every place of the land: who draws what while the levels of detail load ----------
// The land is drawn as exact voxels near the player and as far tiles in levels round them (Land.lodR): level k is a quadtree
// level, a tile of level k + 1 holds four of level k, a tile of level 0 holds one tile of exact voxels (4×4 columns).
// RULE (docs/ARCHITECTURE.md, Performance: "One owner for every place"): in every state of loading a place is drawn once.
//   1. A column of exact voxels that is built is drawn by them and by nothing else: every far level is cut there, per column
//      (the map of built columns, OWN_N columns a side, wraps round the player; Land.ownPut writes it, FS_MAIN reads it).
//   2. Between far levels the cut is the one of a quadtree: a tile gives a quarter to the finer level only when that level
//      draws all of it (Own.covered), and a tile draws only where every mesh tile over it has given its quarter (Own.place).
// A coarse cube is thicker than the wall it stands for, so two levels in one place are not hidden by the depth test: the
// coarse one stands out in front of every wall set back, and where both lie in one plane they share the pixels. That was
// seen as houses that flicker until the last column round them is built (minutes on a phone).
// Built on the cut of chunked level of detail (T. Ulrich, "Rendering Massive Terrains using Chunked Level of Detail Control",
// SIGGRAPH 2002) and the replacement refinement of 3D Tiles (a parent is replaced only by children that are all loaded).
//
// Everything here is a pure function of E, what the frame knows (Land.drawPass builds it, tools/own.test.mjs builds its own):
//   E.has(k, tx, tz)   0: no tile of level k there, 1: a mesh tile, 2: a field of the ray horizon (drawn by the ray, in its ring)
//   E.fine(tx, tz)     every column of the exact tile is built (always false for a view that draws no exact voxels)
//   E.R(k)             the inner radius of the ring of level k; E.px, E.pz the centre; E.top the coarsest level of the plan
//   E.far              1: the far layer drawn at its own resolution (its level 1 starts under the near layer with a hard cut)
//   E.farM             that layer's margin, a share of the radius; E.ex: this view draws exact voxels
//
//   Own.covered(E, k, tx, tz)        the place of the tile is drawn by level k or finer ones, all of it
//   Own.place(E, k, tx, tz)          the place is given down to level k: no coarser mesh tile keeps it for itself
//   Own.above(E, k, tx, tz)          the radius where the level that draws beyond this tile starts (1e9: none does)
//   Own.near(E, x0, z0, x1, z1)      a group of exact voxels: -1 not drawn, else the radius it is cut at (1e9: whole)
//   Own.tile(E, k, x0, z0, size, o)  a far tile: false not drawn, else o = [inner cut, outer cut, quarters mask, columns cut]
//                                    for the shader (FS_MAIN in 20_gl.js: uLod.x, uLod.y, uLodQ.z, uOwn.x); a set bit of the
//                                    mask: the inner cut holds in that quarter; columns cut: the radius inside which the
//                                    built columns are cut out of the tile (negative: no dither, as the inner cut)
//   Own.share(a)                     the byte of that map for a column whole for the share a of VIS.born: the share of it the exact
//                                    voxels show (they dissolve in over the far level: docs/ARCHITECTURE.md "One law of sight")
//   Own.at(B, cx, cz)                the place of column (cx, cz) in the map of built columns B (OWN_N × OWN_N bytes)
//   Own.d3(dn, ey, top)              the distance from the eye to the matter of a place (docs/ARCHITECTURE.md "One law of sight":
//                                    the reach of a level is measured to what stands there, in three dimensions)
//   Own.clear(dn, top, r)            the height of the eye from which that place is farther than r
//   Own.things(inn, shown, d, far)   is a batch of things drawn: the contents of a house with the exact voxels of its place (the shell
//                                    and what it holds change level together), a thing in the open as far as its size shows
// (OWN_N, the side of that map in columns, and OWN_U, its texture unit, stand in 20_gl.js: the unit is set up when the shader is made)
const Own = {
  covered(E, k, tx, tz) {
    if (E.has(k, tx, tz)) return true;
    if (!k) return E.fine(tx, tz);
    return this.covered(E, k - 1, 2 * tx, 2 * tz) && this.covered(E, k - 1, 2 * tx + 1, 2 * tz) && this.covered(E, k - 1, 2 * tx, 2 * tz + 1) && this.covered(E, k - 1, 2 * tx + 1, 2 * tz + 1);
  },
  // the first mesh tile over the place decides: it gives away the quarter the place lies in when that quarter is covered
  // (and it must have been given its own place the same way); with no mesh tile over it the place is nobody else's
  place(E, k, tx, tz) {
    for (let a = k + 1; a < LODN; a++) { const cx = tx, cz = tz; tx >>= 1; tz >>= 1; if (E.has(a, tx, tz) === 1) return this.covered(E, a - 1, cx, cz) && this.place(E, a, tx, tz); }
    return true;
  },
  // A coarse mesh tile on a tunnel sightline gives its whole square to level k - 1 once all four quarters are covered,
  // keeping the bore and the scene framed by the exit portal in exact voxels / level 0 with no ring seam or double draw.
  gave(E, k, tx, tz) {
    return !!(k && E.tun && E.tun(k, tx, tz)) && this.covered(E, k - 1, 2 * tx, 2 * tz) && this.covered(E, k - 1, 2 * tx + 1, 2 * tz)
      && this.covered(E, k - 1, 2 * tx, 2 * tz + 1) && this.covered(E, k - 1, 2 * tx + 1, 2 * tz + 1);
  },
  // beyond the inner radius of the first coarser tile over it that draws (a mesh tile given its place: its own ring; a field: where
  // the ray horizon starts) that tile draws the place, so this one is cut there. A mesh tile that is not given its place draws
  // nothing and ends nothing: the exact voxels under it reach on to the tile that keeps the quarter.
  above(E, k, tx, tz) {
    for (let a = k + 1; a <= E.top; a++) { tx >>= 1; tz >>= 1; const h = E.has(a, tx, tz); if (h === 2) return E.R(Math.max(a, RAYK)); if (h && this.place(E, a, tx, tz) && !this.gave(E, a, tx, tz)) return E.R(a); }
    return 1e9;
  },
  // how far a place is from the eye: dn cells on the plan to its nearest point, and the height of the eye over the TOP of what stands
  // there (an eye level with a wall, or under a roof, is as far as on the plan). The ground is not the measure: a tower is matter too
  d3(dn, ey, top) { const v = ey - top; return v > 0 ? Math.hypot(dn, v) : dn; },
  clear(dn, top, r) { return dn < r ? top + Math.sqrt(r * r - dn * dn) : -1e9; },   // the height of the eye from which nothing of that place is within r
  // a batch of things made near the player: what stands inside a house is a part of that house and is drawn where the exact voxels of
  // its place are (shown), never over a far stand-in of the shell; a thing in the open goes by its own size, d cells away (Vis.far)
  things(inn, shown, d, far) { return inn ? shown : d < far; },
  at(B, cx, cz) { return (cz & OWN_N - 1) * OWN_N + (cx & OWN_N - 1); },
  // the byte of the map for a column that has been whole for the share a of the time a thing takes to come (VIS.born): 1 (owned, nothing of it shown yet) .. 255
  share(a) { return a >= 1 ? 255 : Math.max(1, Math.floor(a * 255)); },
  // exact voxels are drawn wherever they are built: only the ring of the first coarser tile over them ends them
  near(E, x0, z0, x1, z1) {
    const px = E.px, pz = E.pz, r = this.above(E, 0, Math.floor(x0 / TILE), Math.floor(z0 / TILE)); if (r >= 1e9) return 1e9;
    if (Math.hypot(Math.max(x0 - px, 0, px - x1), Math.max(z0 - pz, 0, pz - z1)) > r * 1.06) return -1;
    return Math.hypot(Math.max(px - x0, x1 - px), Math.max(pz - z0, z1 - pz)) > r * .94 ? r : 1e9;
  },
  tile(E, k, x0, z0, size, o) {
    const tx = Math.round(x0 / size), tz = Math.round(z0 / size), px = E.px, pz = E.pz, half = size / 2, rout = this.above(E, k, tx, tz);
    if (rout < 1e9 && Math.hypot(Math.max(x0 - px, 0, px - x0 - size), Math.max(z0 - pz, 0, pz - z0 - size)) > rout * 1.06) return false;
    if (!k && E.fine(tx, tz) || !this.place(E, k, tx, tz) || this.gave(E, k, tx, tz)) return false;
    let cin = 0, mask = 0, col = 1e9;
    if (k) {
      // in the far layer the 0.8 m level starts under the near one with no dither: the two are drawn at different resolutions,
      // so their dithers would not interleave. It reaches in past the farthest pixel of the finer side (5% of dither) and two
      // coarse pixels more, and the depth test keeps the nearer surface where both are
      const rin = E.R(k); col = E.far && k === 1 ? -rin * (.95 - (E.farM || 0)) : rin;
      for (let j = 0; j < 4; j++) {
        const qx = x0 + (j & 1) * half, qz = z0 + (j >> 1) * half;
        if (Math.hypot(Math.max(qx - px, 0, px - qx - half), Math.max(qz - pz, 0, pz - qz - half)) > rin * 1.06 || this.covered(E, k - 1, 2 * tx + (j & 1), 2 * tz + (j >> 1))) mask |= 1 << j;
      }
      if (mask) cin = col;
      if (mask === 15 && Math.hypot(Math.max(px - x0, x0 + size - px), Math.max(pz - z0, z0 + size - pz)) < Math.abs(cin) * (cin < 0 ? 1 : .94)) return false;
    }
    o[0] = cin; o[1] = rout; o[2] = mask; o[3] = E.ex ? col : 0; return true;
  },
};

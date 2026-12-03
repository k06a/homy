// ---------- shaped blocks: sloped road surfaces ----------
// A road climbs one cell in four or five cells at most (Span.ease, SP_CLIMB), so cut into whole cells it was a staircase of 20 cm steps.
// The top cell of a road is a shaped block instead: it fills its cell up to a sloped top, each of its four corners
// standing 0..4 quarters of a cell high (5 cm, the voxel of the models). The top is two flat triangles cut along the diagonal from the
// corner (x 0, z 0) to (x 1, z 1), the same cut for the picture and for the feet and wheels. Neighbouring road cells take their corners
// from the same heights of the land, so a ramp is one unbroken surface of small flat facets: voxels to the eye, a slope under the wheels.
// Where a corner would leave its cell (a steep bend, a junction) it is clamped, and the side of the higher cell shows a step of 5 cm.
//
// A shape lives in the palette: its colour is written '#rrggbb/c' with the shape code c, so the saves, the network, the far workers and
// every map from one palette to another carry the shape with no change (hex2rgb stops at the '/'). In the land a shaped block is
// see-through to the light (transp 3) and not solid (Land.solid): the walkers and the wheels stand on its top through Shape.top
// (Ground.at in 71_ground.js, Walk.moveStep), everything else sees the ground cell under it as the floor, as before.
// The mesher of the land cuts the shaped blocks out of the padded chunk before the greedy mesher (JS, Rust or the worker) sees it and draws
// them as vertices of their own (QMesh.sm, the same path as the sloped faces of far tiles).
const SHSNOW_GW = 77;   // since SHSNOW_GW the snow on a ramp is a shaped block of snow over a whole cell of the road (Land.gen) instead of whole cells on whole cells
// the corners of each code: a (x 0, z 0), b (x 1, z 0), c (x 0, z 1), d (x 1, z 1), in quarters of a cell
const SHC = new Uint8Array(625 * 4);
for (let i = 0; i < 625; i++) { SHC[i * 4] = i % 5; SHC[i * 4 + 1] = (i / 5 | 0) % 5; SHC[i * 4 + 2] = (i / 25 | 0) % 5; SHC[i * 4 + 3] = i / 125 | 0; }
const Shape = {
  // the code of a shape from its corners (0..4 each): 0 — all 0 (no block), 624 — all 4 (a whole block)
  code(a, b, c, d) { return a + b * 5 + c * 25 + d * 125; },
  // the height of the top of a shape over the bottom of its cell at (fx, fz) inside it, 0..1
  h(c, fx, fz) {
    const o = c * 4, a = SHC[o], b = SHC[o + 1], cc = SHC[o + 2], d = SHC[o + 3];
    return (fx >= fz ? a + (b - a) * fx + (d - b) * fz : a + (cc - a) * fz + (d - cc) * fx) * .25;
  },
  // the block id of block `base` (a road surface) cut to shape c
  id(L, base, c) {
    const m = L._shid || (L._shid = new Map()), k = base * 1024 + c; let id = m.get(k);
    if (!id) { const p = L.pal[base]; id = L.bid(p[0], p[1].split('/')[0] + '/' + c); m.set(k, id); }
    return id;
  },
  // the block a shaped block is cut from (its base: the road surface, the snow on a ramp); a block that is not shaped is its own base
  base(L, id) {
    if (!id || !L.shp || !L.shp[id]) return id; const m = L._shb || (L._shb = new Map()); let b = m.get(id);
    if (b === undefined) { const p = L.pal[id]; b = L.bid(p[0], p[1].split('/')[0]); m.set(id, b); }
    return b;
  },
  // The road surface over the 18×18 corner heights hf of a column (Land.gen): the shape code of cell o (inside index q = o's place in hf)
  // and the cell its block stands in. Corners are rounded down to quarters, so a top is never higher than the road and a level road keeps
  // the whole cell under it (floor of its height, as an unshaped road): no ramp rises a cell over its unshaped neighbours. The block stands in
  // the cell of the lowest corner, a corner that would rise out of it is clamped (a step of 5 cm). Returns the code, the cell in Shape.y; code 0: a flat top at Shape.y.
  y: 0,
  fit(hf, q) {
    const A = Math.floor(hf[q] * 4 + 1e-3), Bq = Math.floor(hf[q + 1] * 4 + 1e-3), C = Math.floor(hf[q + 18] * 4 + 1e-3), D = Math.floor(hf[q + 19] * 4 + 1e-3), lo = Math.min(A, Bq, C, D), Y = lo >> 2, b = Y * 4;
    const a = Math.min(4, A - b), bb = Math.min(4, Bq - b), c = Math.min(4, C - b), d = Math.min(4, D - b);
    if (a === 4 && bb === 4 && c === 4 && d === 4) { this.y = Y + 1; return 0; }
    this.y = Y; return this.code(a, bb, c, d);
  },
  // the top of the walkable surface in cell Y at (x, z): Y + the height of the shaped block there, or null when the cell holds none
  top(w, x, Y, z) {
    if (!w.shp || !w.nshp) return null;
    const X = Math.floor(x), Z = Math.floor(z), id = w.get(X, Y, Z), c = id ? w.shp[id] : 0;
    return c ? Y + this.h(c, x - X, z - Z) : null;
  },
  // how high the shaped block in cell Y lifts a foot at (x, z) (0 when there is none)
  lift(w, x, Y, z) { const t = this.top(w, x, Y, z); return t == null ? 0 : t - Y; },
  // ---- the mesher ----
  // The faces of the shaped blocks inside the padded copy P of a chunk (18×PADY×18 cells, its own cells 1..16 × PADB..PADB+15 × 1..16), as
  // vertices (16 bytes, four per face, like quadsToVerts with scale 4: positions in quarters of a cell, ax/ay/az added). Then every shaped
  // block of P is cleared, so the greedy mesher draws the faces of their neighbours as if the cell were open. → Uint8Array or null.
  _b: new ArrayBuffer(64 * 1024), _v: null, _i16: null, _u8: null, n: 0,
  cut(L, P, ax, ay, az) {
    const shp = L.shp, tr = L.transp; let list = null;
    for (let i = (PADB - 3) * 324; i < P.length; i++) { const id = P[i]; if (id && shp[id]) (list || (list = [])).push(i); }   // (the rows further down are only there for the roots of stems)
    if (!list) return null;
    this.n = 0;
    const full = j => { const id = P[j]; return id && !tr[id]; };
    for (const i of list) {
      const px = i % 18, pz = (i / 18 | 0) % 18, py = i / 324 | 0;
      if (px < 1 || px > 16 || pz < 1 || pz > 16 || py < PADB || py > PADB + 15) continue;
      const id = P[i], c = shp[id], o = c * 4, a = SHC[o], b = SHC[o + 1], cc = SHC[o + 2], d = SHC[o + 3], X = (px + ax) * 4, Y = (py + ay) * 4, Z = (pz + az) * 4;
      // the top: (0, 0) (0, 1) (1, 1) (1, 0) is counter-clockwise seen from above, the triangles 0 1 2 and 0 2 3 share the diagonal 0..2
      if (!full(i + 324)) this.face(L, id, a === b && b === cc && cc === d ? 2 : 6, X, Y + a, Z, X, Y + cc, Z + 4, X + 4, Y + d, Z + 4, X + 4, Y + b, Z);
      if (py > 0 && !full(i - 324)) this.face(L, id, 3, X, Y, Z, X + 4, Y, Z, X + 4, Y, Z + 4, X, Y, Z + 4);
      // the sides: from the bottom of the cell to the two corners over that edge, unless the neighbour hides them
      const side = (j, e0, e1, n0, n1, dir, x0, z0, x1, z1) => {
        if (!e0 && !e1 || full(j)) return;
        const nid = P[j], nc = nid && shp[nid]; if (nc && SHC[nc * 4 + n0] >= e0 && SHC[nc * 4 + n1] >= e1) return;
        this.face(L, id, dir, x0, Y, z0, x1, Y, z1, x1, Y + e1, z1, x0, Y + e0, z0);
      };
      side(i + 1, b, d, 0, 2, 0, X + 4, Z, X + 4, Z + 4);
      side(i - 1, a, cc, 1, 3, 1, X, Z, X, Z + 4);
      side(i + 18, cc, d, 0, 1, 4, X, Z + 4, X + 4, Z + 4);
      side(i - 18, a, b, 2, 3, 5, X, Z, X + 4, Z);
    }
    for (const i of list) P[i] = 0;
    if (!this.n) return null;
    return new Uint8Array(this._b.slice(0, this.n * 64));
  },
  // one face: four corners in quarters, turned so that it faces along its side (NRM of 20_gl.js; 6 is a sloped top)
  face(L, id, ni, x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3) {
    const NX = [1, -1, 0, 0, 0, 0, 0][ni], NY = [0, 0, 1, -1, 0, 0, 1][ni], NZ = [0, 0, 0, 0, 1, -1, 0][ni];
    // Newell's normal of the polygon: right also when one triangle has no area (a corner of height 0)
    const nx = (y0 - y1) * (z0 + z1) + (y1 - y2) * (z1 + z2) + (y2 - y3) * (z2 + z3) + (y3 - y0) * (z3 + z0);
    const ny = (z0 - z1) * (x0 + x1) + (z1 - z2) * (x1 + x2) + (z2 - z3) * (x2 + x3) + (z3 - z0) * (x3 + x0);
    const nz = (x0 - x1) * (y0 + y1) + (x1 - x2) * (y1 + y2) + (x2 - x3) * (y2 + y3) + (x3 - x0) * (y3 + y0);
    const v = nx * NX + ny * NY + nz * NZ > 0 ? [x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3] : [x0, y0, z0, x3, y3, z3, x2, y2, z2, x1, y1, z1];
    if ((this.n + 1) * 64 > this._b.byteLength) { const nb = new ArrayBuffer(this._b.byteLength * 2); new Uint8Array(nb).set(new Uint8Array(this._b)); this._b = nb; }
    if (this._v !== this._b) { this._v = this._b; this._i16 = new Int16Array(this._b); this._u8 = new Uint8Array(this._b); }
    const i16 = this._i16, u8 = this._u8, ao = ni === 6 || ni === 2 ? 255 : ni === 3 ? 150 : 225;
    for (let k = 0; k < 4; k++) {
      const s = (this.n * 4 + k) * 8, b = s * 2;
      i16[s] = v[k * 3]; i16[s + 1] = v[k * 3 + 1]; i16[s + 2] = v[k * 3 + 2]; i16[s + 3] = 0;
      L._fill(id, u8, b); u8[b + 11] = ao; u8[b + 12] = ni; u8[b + 15] = 0;
    }
    this.n++;
  },
};

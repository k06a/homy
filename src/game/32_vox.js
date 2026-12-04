// ---------- the exact voxels as a tree: reading a region (docs/VOXTREE.md) ----------
// The exact voxels are a shallow tree already: a hash of columns (16×16 cells in plan), 24 bricks of 16³ cells in each, and a brick of
// one kind of block kept as a number. Who needed a region of it used to walk that tree by hand, cell row by cell row (the light window:
// 205 thousand copies of 16 cells through 205 thousand views, 12 ms of one frame). A region is read here, once for everybody:
// brick by brick, a brick of air costing nothing and no object made on the way.
const Vox = {
  // ---- one column: ch is its 24 bricks, o = (z & 15) << 4 | (x & 15) the place of a cell in plan ----
  // the block of a cell (air above and below the world)
  at(ch, o, y) { if (y < 0 || y >= LSY) return 0; const a = ch[y >> 4]; return typeof a === 'number' ? a >= 0 ? a : Cold.at(-a, (y & 15) << 8 | o) : a[(y & 15) << 8 | o]; },
  // a block put into a cell: a brick of one block is spread out first (and stays a number when the block is the same). The column is
  // spread out (Land.thaw): no packed brick comes here
  put(ch, o, y, id) { if (y < 0 || y >= LSY) return; let a = ch[y >> 4]; if (typeof a === 'number') { if (a === id) return; const v = a; a = ch[y >> 4] = new Uint16Array(4096); if (v) a.fill(v); } a[(y & 15) << 8 | o] = id; },
  // the one block a brick is made of, or -1 when it holds cells of its own (a brick of air: 0)
  uni(ch, cy) { const a = ch[cy]; return typeof a === 'number' && a >= 0 ? a : -1; },
  // a brick as it is kept, to read and never to write: a number (all its cells are that block) or 4096 ids at (y & 15) << 8 | o
  brick(ch, cy) { return ch[cy]; },
  // a brick made of one block; fold: a brick of cells that are all one block becomes that number again (true when it is one block now)
  fill(ch, cy, id) { ch[cy] = id; },
  fold(ch, cy) { const a = ch[cy]; if (typeof a === 'number') return true; const v = a[0]; for (let i = 1; i < 4096; i++) if (a[i] !== v) return false; ch[cy] = v; return true; },
  // the cells of a brick that has cells of its own, for reading: its own array, or a packed one spread into the scratch t (4096 ids)
  cells(a, t) { return typeof a === 'number' ? Cold.into(-a, t) : a; },
  // the highest cell at o that is not air, from y down (-1: none); bricks of air are passed in one step
  top(ch, o, y = LSY - 1) {
    if (y >= LSY) y = LSY - 1;
    for (let cy = y >> 4; cy >= 0; cy--) {
      const a = ch[cy]; if (a === 0) continue; const hi = cy === y >> 4 ? y & 15 : 15; if (typeof a !== 'number') { for (let ly = hi; ly >= 0; ly--) if (a[ly << 8 | o]) return cy * 16 + ly; continue; }
      if (a > 0) return cy * 16 + hi; for (let ly = hi; ly >= 0; ly--) if (Cold.at(-a, ly << 8 | o)) return cy * 16 + ly;
    }
    return -1;
  },
  // are two bricks the same blocks, however each is kept (a number, cells or packed)
  same(a, b) {
    if (a === b) return true; const na = typeof a === 'number' && a >= 0, nb = typeof b === 'number' && b >= 0; if (na && nb) return false;
    if (!na) a = this.cells(a, this.t0 || (this.t0 = new Uint16Array(4096))); if (!nb) b = this.cells(b, this.t1 || (this.t1 = new Uint16Array(4096)));
    if (na) { for (let i = 0; i < 4096; i++) if (b[i] !== a) return false; return true; }
    if (nb) { for (let i = 0; i < 4096; i++) if (a[i] !== b) return false; return true; }
    for (let i = 0; i < 4096; i++) if (a[i] !== b[i]) return false; return true;
  },
  // ---- a region ----
  // The blocks of the box x0 ≤ x < x0 + nx, y0 ≤ y < y0 + ny, z0 ≤ z < z0 + nz into dst, laid out as every volume of the game is:
  // dst[(y - y0) * nz * nx + (z - z0) * nx + (x - x0)]. at(cx, cz) gives the 24 bricks of a column (a number, 4096 ids or minus the handle of a packed brick each) or null
  // where there is no column: air there, as above and below the world. Returns the number of columns that were not there.
  // With o0, rx, rxz the box goes straight into its place in a wider volume: dst[o0 + (y - y0) * rxz + (z - z0) * rx + (x - x0)]
  // (the window of light takes a slab so, with no copy in between).
  box(at, dst, x0, y0, z0, nx, ny, nz, o0, rx, rxz) {
    if (rx) { for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) { const o = o0 + y * rxz + z * rx; dst.fill(0, o, o + nx); } } else { dst.fill(0, 0, nx * ny * nz); o0 = 0; rx = nx; rxz = nx * nz; }
    const x1 = x0 + nx, z1 = z0 + nz, ya = y0 < 0 ? 0 : y0, yb = y0 + ny > LSY ? LSY : y0 + ny; let miss = 0;
    for (let cz = z0 >> 4; cz <= (z1 - 1) >> 4; cz++) for (let cx = x0 >> 4; cx <= (x1 - 1) >> 4; cx++) {
      const ch = at(cx, cz); if (!ch) { miss++; continue; }
      const ax = Math.max(cx << 4, x0), w = Math.min((cx << 4) + 16, x1) - ax, az = Math.max(cz << 4, z0), bz = Math.min((cz << 4) + 16, z1), lx = ax & 15;
      for (let cy = ya >> 4; cy <= (yb - 1) >> 4; cy++) {
        let a = ch[cy]; if (a === 0) continue; if (typeof a === 'number' && a < 0) a = Cold.into(-a, this.t0 || (this.t0 = new Uint16Array(4096)));
        const ay = Math.max(cy << 4, ya), by = Math.min((cy << 4) + 16, yb);
        if (typeof a === 'number') { for (let y = ay; y < by; y++) for (let z = az; z < bz; z++) { const o = o0 + (y - y0) * rxz + (z - z0) * rx + ax - x0; for (let i = 0; i < w; i++) dst[o + i] = a; } }
        else for (let y = ay; y < by; y++) for (let z = az; z < bz; z++) { const o = o0 + (y - y0) * rxz + (z - z0) * rx + ax - x0, s = (y & 15) << 8 | (z & 15) << 4 | lx; for (let i = 0; i < w; i++) dst[o + i] = a[s + i]; }
      }
    }
    return miss;
  },
};

// ---------- a dense box of cells kept as runs ----------
// The dense world of a lot (a house with its garden, a shop) is made to be read, never changed again: its columns are copied into the
// land, a far tile takes its outline. As one number per cell (and one more per cell for the furniture) it was 5 to 7 MB a lot, in
// every thread that keeps six of them. A lot is air four fifths, and upward a column of it is a few runs (the ground, a wall, a room,
// the roof), so it is kept as runs: for the column (x, z) the pairs [end height, block] upward, the air above the last one left out.
const Runs = {
  of(blk, sx, sy, sz) {
    const o = new Uint32Array(sx * sz + 1), L = sx * sz; let n = 0;
    for (let pass = 0, r = null; pass < 2; pass++) {
      if (pass) r = new Uint16Array(n * 2); n = 0;
      for (let q = 0; q < L; q++) {
        let top = sy - 1; while (top >= 0 && !blk[top * L + q]) top--;
        if (pass) o[q] = n;
        for (let y = 0; y <= top;) { const v = blk[y * L + q]; let e = y + 1; while (e <= top && blk[e * L + q] === v) e++; if (pass) { r[n * 2] = e; r[n * 2 + 1] = v; } n++; y = e; }
      }
      if (pass) { o[L] = n; return { sx, sy, sz, o, r }; }
    }
  },
  at(p, x, y, z) { const q = z * p.sx + x, r = p.r; for (let i = p.o[q], e = p.o[q + 1]; i < e; i++) if (y < r[i * 2]) return r[i * 2 + 1]; return 0; },
  bytes(p) { return p.o.byteLength + p.r.byteLength; },
};

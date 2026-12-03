// ---------- the exact voxels as a tree: reading a region (docs/VOXTREE.md) ----------
// The exact voxels are a shallow tree already: a hash of columns (16×16 cells in plan), 24 bricks of 16³ cells in each, and a brick of
// one kind of block kept as a number. Who needed a region of it used to walk that tree by hand, cell row by cell row (the light window:
// 205 thousand copies of 16 cells through 205 thousand views, 12 ms of one frame). A region is read here, once for everybody:
// brick by brick, a brick of air costing nothing and no object made on the way.
const Vox = {
  // The blocks of the box x0 ≤ x < x0 + nx, y0 ≤ y < y0 + ny, z0 ≤ z < z0 + nz into dst, laid out as every volume of the game is:
  // dst[(y - y0) * nz * nx + (z - z0) * nx + (x - x0)]. at(cx, cz) gives the 24 bricks of a column (a number or 4096 ids each) or null
  // where there is no column: air there, as above and below the world. Returns the number of columns that were not there.
  box(at, dst, x0, y0, z0, nx, ny, nz) {
    dst.fill(0, 0, nx * ny * nz);
    const x1 = x0 + nx, z1 = z0 + nz, ya = y0 < 0 ? 0 : y0, yb = y0 + ny > LSY ? LSY : y0 + ny, sxz = nx * nz; let miss = 0;
    for (let cz = z0 >> 4; cz <= (z1 - 1) >> 4; cz++) for (let cx = x0 >> 4; cx <= (x1 - 1) >> 4; cx++) {
      const ch = at(cx, cz); if (!ch) { miss++; continue; }
      const ax = Math.max(cx << 4, x0), w = Math.min((cx << 4) + 16, x1) - ax, az = Math.max(cz << 4, z0), bz = Math.min((cz << 4) + 16, z1), lx = ax & 15;
      for (let cy = ya >> 4; cy <= (yb - 1) >> 4; cy++) {
        const a = ch[cy]; if (a === 0) continue;
        const ay = Math.max(cy << 4, ya), by = Math.min((cy << 4) + 16, yb);
        if (typeof a === 'number') { for (let y = ay; y < by; y++) for (let z = az; z < bz; z++) { const o = (y - y0) * sxz + (z - z0) * nx + ax - x0; for (let i = 0; i < w; i++) dst[o + i] = a; } }
        else for (let y = ay; y < by; y++) for (let z = az; z < bz; z++) { const o = (y - y0) * sxz + (z - z0) * nx + ax - x0, s = (y & 15) << 8 | (z & 15) << 4 | lx; for (let i = 0; i < w; i++) dst[o + i] = a[s + i]; }
      }
    }
    return miss;
  },
};

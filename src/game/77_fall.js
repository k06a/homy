// ---------- gravity: what comes down when blocks are knocked out from under a building or a tree ----------
// A pure kernel on flat typed arrays and whole numbers only: no world, no page, no floats. It runs in a worker thread (LodPool.fall) or
// on the spot, gives the same answer on every device (so players together need only the blow itself to agree) and can move to WASM as is.
//
// The model is a "support distance". Every block gets the cost of the cheapest way its weight can reach the ground:
//   resting on the block below, or on one a step down and aside (a corbel, as in an arch of masonry), costs nothing (1 across a corner),
//   holding on to a neighbour of the same course costs 2 or 3, hanging from a block above costs 4 or 5.
// A block stands while that cost is within what its material can carry (FALL_L). Buildings as generated are full of spans the model
// would not allow (a floor across a room), so the cost before the blow is the baseline: a block falls only when its support got
// clearly worse than it was (and worse than its material allows). So a hole in a wall brings down a triangle of masonry above it,
// a free-standing wall cut along its foot comes down whole (one bonded to other walls keeps what hangs on them), an overhang that lost
// its post falls, a tree or a post cut through loses everything above the cut.
//
// The grid g holds one byte per cell, index (y * nz + z) * nx + x: 0 is air, 255 an anchor (the ground, the border of the region),
// anything else the limit of the block's material. The outermost layer of the grid must be air (no bounds are checked).
const FALL = { r: 40, up: 150, cap: 60000, pass: 5, slack: 3, keep: 1 << 20 };   // keep: cells of a region whose work arrays are kept
const FALL_L = (() => { const s = new Uint8Array(64).fill(3), M = MAT; for (const [m, v] of [[M.wood, 5], [M.concrete, 5], [M.metal, 9], [M.glass, 2], [M.leaves, 5], [M.siding, 4]]) s[m] = v; return s; })();
const Fall = {
  B: null, s: null,
  // the 26 neighbours a block can pass support to: [dx, dy, dz, cost]
  table(nx, nz) {
    const off = new Int32Array(26), cst = new Uint8Array(26); let k = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const h = Math.abs(dx) + Math.abs(dz); if (!h && !dy) continue;
      off[k] = (dy * nz + dz) * nx + dx; cst[k++] = dy > 0 ? h >> 1 : dy === 0 ? h + 1 : h + 4;   // the neighbour above rests on us, the one beside holds on, the one below hangs
    }
    return { off, cst };
  },
  // the cost of support of every block (255: nothing holds it): Dijkstra with a ring of 8 buckets, as no step costs more than 5
  dist(g, D, T) {
    const n = g.length, off = T.off, cst = T.cst; D.fill(255);
    if (!this.B) { this.B = []; for (let i = 0; i < 8; i++) this.B.push({ a: new Int32Array(4096), n: 0 }); }
    const B = this.B; for (const b of B) b.n = 0;
    const b0 = B[0]; let left = 0;
    for (let i = 0; i < n; i++) if (g[i] === 255) { D[i] = 0; if (b0.n === b0.a.length) { const a = new Int32Array(b0.n * 2); a.set(b0.a); b0.a = a; } b0.a[b0.n++] = i; left++; }
    for (let d = 0; left > 0 && d < 250; d++) {
      const b = B[d & 7];
      while (b.n) {
        const i = b.a[--b.n]; left--; if (D[i] !== d) continue;
        for (let k = 0; k < 26; k++) {
          const j = i + off[k], gj = g[j]; if (!gj || gj === 255) continue;
          const nd = d + cst[k]; if (nd >= D[j] || nd >= 250) continue;
          D[j] = nd; const q = B[nd & 7]; if (q.n === q.a.length) { const a = new Int32Array(q.n * 2); a.set(q.a); q.a = a; } q.a[q.n++] = j; left++;
        }
      }
    }
    for (const b of B) b.n = 0;
  },
  // hit: the cells the blow removes. Returns the cells that fall, grouped into pieces that hold together:
  // { idx: cells, comp: where each piece starts in idx (one more entry than pieces), att: 1 for a piece that still touches something standing }
  solve(g, nx, ny, nz, hit) {
    if (this.wasm) { const r = this.rust(g, nx, ny, nz, hit); if (r) return r; }
    return this.js(g, nx, ny, nz, hit);
  },
  // the Rust twin (wasm/fall, carried as FALL_B64): the same cells, pieces and order, about twice as fast. One instance is kept for small
  // regions; a big one gets a fresh instance that is dropped right after, so the memory of a big blast goes with it (a WebAssembly
  // memory never shrinks). Off: localStorage hsh.fallw = 0 or G.Fall.wasm = false
  wasm: true, wm: undefined, wx: null, last: '',   // last: which twin solved the last region
  module() {
    if (this.wm === undefined) { this.wm = null; try { if (typeof FALL_B64 === 'string' && FALL_B64 && typeof WebAssembly !== 'undefined' && (typeof store === 'undefined' || store.get('fallw', 1))) { const s = atob(FALL_B64), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); this.wm = new WebAssembly.Module(b); } } catch (e) { this.wm = null; } }
    return this.wm;
  },
  rust(g, nx, ny, nz, hit) {
    if (!this.module()) return null;
    try {
      const n = g.length, small = n <= FALL.keep, x = small && this.wx || new WebAssembly.Instance(this.wm, {}).exports; this.wx = small ? x : null;
      const gp = x.begin(n, hit.length); new Uint8Array(x.memory.buffer, gp, n).set(g); new Int32Array(x.memory.buffer, x.hit_ptr(), hit.length).set(hit);
      const k = x.run(nx, ny, nz, hit.length), m = x.memory.buffer, np = x.pieces();
      const r = { idx: new Int32Array(m, x.idx_ptr(), k).slice(), comp: new Int32Array(m, x.comp_ptr(), np + 1).slice(), att: new Uint8Array(m, x.att_ptr(), np).slice() };
      g.set(new Uint8Array(m, gp, n)); this.last = 'rust'; return r;   // the grid is changed as by the JS twin
    } catch (e) { this.wm = null; this.wx = null; return null; }
  },
  js(g, nx, ny, nz, hit) {
    this.last = 'js';
    const n = nx * ny * nz, T = this.table(nx, nz), off = T.off;
    let s = this.s; if (!s || s.n < n) s = this.s = { n, D: new Uint8Array(n), thr: new Uint8Array(n), m: new Uint8Array(n) };
    const D = s.D.subarray(0, n), thr = s.thr.subarray(0, n), m = s.m.subarray(0, n); m.fill(0);
    this.dist(g, D, T);
    for (let i = 0; i < n; i++) { const L = g[i]; if (!L || L === 255) continue; const d = D[i]; thr[i] = d === 255 ? 255 : Math.min(249, Math.max(L, d + Math.max(FALL.slack, d >> 1))); }
    for (let i = 0; i < hit.length; i++) g[hit[i]] = 0;
    const F = [];
    for (let pass = 0; pass < FALL.pass && F.length < FALL.cap; pass++) {
      this.dist(g, D, T); let any = 0;
      for (let i = 0; i < n; i++) { const L = g[i]; if (L && L !== 255 && D[i] > thr[i]) { F.push(i); m[i] = 1; any++; } }
      if (!any) break;
      for (let i = F.length - any; i < F.length; i++) g[F[i]] = 0;
    }
    // pieces: fallen cells that touch (corners count, so a stepped roof is one piece)
    const idx = new Int32Array(F.length), comp = [0], att = []; let k = 0;
    for (let f = 0; f < F.length; f++) {
      if (m[F[f]] !== 1) continue;
      const from = k; let a = 0; m[F[f]] = 2; idx[k++] = F[f];
      for (let h = from; h < k; h++) { const i = idx[h]; for (let e = 0; e < 26; e++) { const j = i + off[e]; if (m[j] === 1) { m[j] = 2; idx[k++] = j; } else if (g[j]) a = 1; } }
      comp.push(k); att.push(a);
    }
    this.trim(n);
    return { idx, comp: Int32Array.from(comp), att: Uint8Array.from(att) };
  },
  // the work arrays of a big region are not kept for the next blow: a blast of dynamite needs some 30 MB of them for a moment, and a phone
  // must not carry that for the rest of the game (small regions keep theirs: a car through a fence comes again soon)
  trim(n) {
    if (n > FALL.keep) this.s = null;
    if (this.B) for (const b of this.B) if (b.a.length > 16384) b.a = new Int32Array(4096);
  },
};

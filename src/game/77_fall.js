// ---------- gravity: what comes down when blocks are knocked out from under a building or a tree ----------
// A pure kernel on flat typed arrays and whole numbers only: no world, no page, no floats. It runs in a worker thread (LodPool.fall) or
// on the spot, gives the same answer on every device (so players together need only the blow itself to agree) and can move to WASM as is.
//
// The model is a "support distance". Every block gets the cost of the cheapest way its weight can reach the ground:
//   resting on the block below, or on one a step down and aside (a corbel, as in an arch of masonry), costs nothing,
//   holding on to a neighbour of the same course costs 2 (3 along a diagonal), hanging from a block above costs 4 (5 along a diagonal).
// Support passes through faces only (build 466: within a blast and twice as far out nothing may hang): two blocks
// that touch at an edge hold each other only when a block beside both of them closes the corner (a corbel inside a wall does; a lone
// cube on the edge of another does not, it looks as if it hangs in the air), and a touch at a corner alone holds nothing. So every
// chain of support is a chain of blocks that share faces, and what is left of a crater's rim cannot hang on edges and corners.
// A block stands while that cost is within what its material can carry (FALL_L). Buildings as generated are full of spans the model
// would not allow (a floor across a room), so the cost before the blow is the baseline: a block falls only when its support got
// clearly worse than it was (and worse than its material allows). So a hole in a wall brings down a triangle of masonry above it,
// a free-standing wall cut along its foot comes down whole (one bonded to other walls keeps what hangs on them), an overhang that lost
// its post falls, a tree or a post cut through loses everything above the cut.
// A block that held on to nothing even before the blow (a leaf a tree touches at a corner) goes with whatever it touches that falls
// or that the blow took.
//
// The grid g holds one byte per cell, index (y * nz + z) * nx + x: 0 is air, 255 an anchor (the ground, the border of the region),
// 254 the edge of the picture (an anchor as well, but one that tells nothing of the world past it: see lean), anything else the limit of the block's material. The outermost layer of the grid must be air (no bounds are checked).
const FALL = { r: 40, up: 150, cap: 60000, pass: 5, slack: 3, keep: 1 << 20 };   // keep: cells of a region whose work arrays are kept
const FALL_L = (() => { const s = new Uint8Array(64).fill(3), M = MAT; for (const [m, v] of [[M.wood, 5], [M.concrete, 5], [M.metal, 9], [M.glass, 2], [M.leaves, 5], [M.siding, 4], [M.sand, 2]]) s[m] = v; return s; })();   // (sand holds no overhang; earth and grass as stone)
const Fall = {
  B: null, s: null,
  // the 18 neighbours a block can pass support to (faces and edges; a corner alone holds nothing): offsets, costs, and for an edge the two
  // cells beside both (ia, ib: one of them must be a block, or the edge passes nothing; 0 for a face)
  table(nx, nz) {
    const off = new Int32Array(18), cst = new Uint8Array(18), ia = new Int32Array(18), ib = new Int32Array(18); let k = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const h = Math.abs(dx) + Math.abs(dz), e = h + Math.abs(dy); if (!e || e === 3) continue;
      off[k] = (dy * nz + dz) * nx + dx; cst[k] = dy > 0 ? h >> 1 : dy === 0 ? h + 1 : h + 4;   // the neighbour above rests on us, the one beside holds on, the one below hangs
      if (e === 2) { const v = [dx, dy, dz], f = v.findIndex(u => u), a = v.map((u, j) => j === f ? u : 0); ia[k] = (a[1] * nz + a[2]) * nx + a[0]; ib[k] = off[k] - ia[k]; }   // the two steps of the edge, one axis each
      k++;
    }
    return { off, cst, ia, ib };
  },
  // the cost of support of every block (255: nothing holds it): Dijkstra with a ring of 8 buckets, as no step costs more than 5
  // E (when given): 1 for a block whose cheapest way ends at the edge of the picture (an anchor 254) and at no ground at the same cost:
  // its real cost may be higher than the picture says. A way that ends at the ground is the real one, so it wins a tie
  dist(g, D, T, E) {
    const n = g.length, off = T.off, cst = T.cst, ia = T.ia, ib = T.ib; D.fill(255); if (E) E.fill(0);
    if (!this.B) { this.B = []; for (let i = 0; i < 8; i++) this.B.push({ a: new Int32Array(4096), n: 0 }); }
    const B = this.B; for (const b of B) b.n = 0;
    const b0 = B[0]; let left = 0;
    for (let i = 0; i < n; i++) if (g[i] >= 254) { D[i] = 0; if (E && g[i] === 254) E[i] = 1; if (b0.n === b0.a.length) { const a = new Int32Array(b0.n * 2); a.set(b0.a); b0.a = a; } b0.a[b0.n++] = i; left++; }
    for (let d = 0; left > 0 && d < 250; d++) {
      const b = B[d & 7];
      while (b.n) {
        const i = b.a[--b.n]; left--; if (D[i] !== d) continue; const ei = E ? E[i] : 0;
        for (let k = 0; k < 18; k++) {
          const j = i + off[k], gj = g[j]; if (!gj || gj >= 254 || ia[k] && !g[i + ia[k]] && !g[i + ib[k]]) continue;
          const nd = d + cst[k];
          if (nd >= D[j] || nd >= 250) {   // a tie with a way from the ground: the block is held for real (one already looked at tells its neighbours again)
            if (E && nd === D[j] && nd < 250 && E[j] && !ei) { E[j] = 0; if (!cst[k]) { if (b.n === b.a.length) { const a = new Int32Array(b.n * 2); a.set(b.a); b.a = a; } b.a[b.n++] = j; left++; } }
            continue;
          }
          D[j] = nd; if (E) E[j] = ei; const q = B[nd & 7]; if (q.n === q.a.length) { const a = new Int32Array(q.n * 2); a.set(q.a); q.a = a; } q.a[q.n++] = j; left++;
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
      const r = { idx: new Int32Array(m, x.idx_ptr(), k).slice(), comp: new Int32Array(m, x.comp_ptr(), np + 1).slice(), att: new Uint8Array(m, x.att_ptr(), np).slice(), lean: x.lean() };
      g.set(new Uint8Array(m, gp, n)); this.last = 'rust'; return r;   // the grid is changed as by the JS twin
    } catch (e) { this.wm = null; this.wx = null; return null; }
  },
  js(g, nx, ny, nz, hit) {
    this.last = 'js';
    const n = nx * ny * nz, T = this.table(nx, nz), off = this.off26(nx, nz);
    let s = this.s; if (!s || s.n < n) s = this.s = { n, D: new Uint8Array(n), thr: new Uint8Array(n), X: null };
    const D = s.D.subarray(0, n), thr = s.thr.subarray(0, n); thr.fill(0);   // thr: 0 air, 1 fallen (not yet in a piece), else what the block may come to
    // a picture with an edge (anchors 254): the cost before the blow and where the ways end, before and after, are kept for `lean`
    let X = null; if (g.indexOf(254) >= 0) { X = s.X && s.X.n >= n ? s.X : (s.X = { n, D0: new Uint8Array(n), E0: new Uint8Array(n), E1: new Uint8Array(n) }); X = { D0: X.D0.subarray(0, n), E0: X.E0.subarray(0, n), E1: X.E1.subarray(0, n) }; }
    this.dist(g, D, T, X && X.E0); if (X) X.D0.set(D);
    for (let i = 0; i < n; i++) { const L = g[i]; if (!L || L >= 254) continue; const d = D[i]; thr[i] = d === 255 ? 255 : Math.min(249, Math.max(L, d + Math.max(FALL.slack, d >> 1))); }
    for (let i = 0; i < hit.length; i++) g[hit[i]] = 0;
    const F = []; let fresh = false;   // fresh: D is the cost in the grid as it is now
    for (let pass = 0; pass < FALL.pass && F.length < FALL.cap; pass++) {
      this.dist(g, D, T, X && X.E1); let any = 0;
      for (let i = 0; i < n; i++) { const L = g[i]; if (L && L < 254 && D[i] > thr[i]) { F.push(i); thr[i] = 1; any++; } }
      if (!any) { fresh = true; break; }
      for (let i = F.length - any; i < F.length; i++) g[F[i]] = 0;
    }
    const lean = X ? this.lean(g, D, thr, T, X, hit, F, fresh) : 0;
    // what held on to nothing before and touches a cell the blow took goes too (the rest of it joins the piece it touches, below). A cell
    // the blow took that held on to nothing itself takes nothing along: what was put into the air stands in the air, and to take a block
    // out of it is no loss of support for the others (gravity acts on the loss of support, never on its absence)
    for (let h = 0; h < hit.length; h++) { if (thr[hit[h]] === 255) continue; for (let e = 0; e < 26; e++) { const j = hit[h] + off[e], v = g[j]; if (v && v < 254 && thr[j] === 255) { F.push(j); thr[j] = 1; g[j] = 0; } } }
    // pieces: fallen cells that touch (corners count, so a stepped roof is one piece); a block that held on to nothing before goes with
    // the piece it touches
    const idx = [], comp = [0], att = [];
    for (let f = 0; f < F.length; f++) {
      if (thr[F[f]] !== 1) continue;
      const from = idx.length; let a = 0; thr[F[f]] = 0; idx.push(F[f]);
      for (let h = from; h < idx.length; h++) {
        const i = idx[h];
        for (let e = 0; e < 26; e++) { const j = i + off[e], v = g[j]; if (thr[j] === 1) { thr[j] = 0; idx.push(j); } else if (v && v < 254 && thr[j] === 255) { thr[j] = 0; g[j] = 0; idx.push(j); } else if (v) a = 1; }
      }
      comp.push(idx.length); att.push(a);
    }
    this.trim(n);
    return { idx: Int32Array.from(idx), comp: Int32Array.from(comp), att: Uint8Array.from(att), lean };
  },
  // Does the answer lean on the edge of the picture? The edge holds whatever touches it, which is true only of the picture: a bridge deck
  // cut off by the edge "holds on" to it. A block whose cheapest way ends at the ground has its real cost, in any larger picture too.
  // So the answer is the real one unless (1) a block fell whose cost before the blow came from the edge (it may have been allowed
  // more), or (2) a block that stands beside what changed (the cells taken, the fallen, the blocks whose cost rose) has its cost
  // from the edge (its real cost may have risen, or risen more). Then the caller looks at a larger picture (78_bear.js)
  lean(g, D, thr, T, X, hit, F, fresh) {
    const n = g.length, off = T.off, D0 = X.D0, E0 = X.E0, E1 = X.E1;
    for (let f = 0; f < F.length; f++) if (E0[F[f]]) return 1;
    if (!fresh) this.dist(g, D, T, E1);
    const near = i => { for (let k = 0; k < 18; k++) { const j = i + off[k]; if (g[j] && E1[j]) return 1; } return 0; };   // (the edge itself too: what it stands for may have come down)
    for (let h = 0; h < hit.length; h++) if (near(hit[h])) return 1;
    for (let f = 0; f < F.length; f++) if (near(F[f])) return 1;
    for (let i = 0; i < n; i++) { const v = g[i]; if (v && v < 254 && D[i] !== D0[i] && (E1[i] || near(i))) return 1; }
    return 0;
  },
  // all 26 neighbours (pieces and what they carry with them)
  off26(nx, nz) { const o = new Int32Array(26); let k = 0; for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (dx || dy || dz) o[k++] = (dy * nz + dz) * nx + dx; return o; },
  // the work arrays of a big region are not kept for the next blow: a blast of dynamite needs some 30 MB of them for a moment, and a phone
  // must not carry that for the rest of the game (small regions keep theirs: a car through a fence comes again soon)
  trim(n) {
    if (n > FALL.keep) this.s = null;
    if (this.B) for (const b of this.B) if (b.a.length > 16384) b.a = new Int32Array(4096);
  },
};

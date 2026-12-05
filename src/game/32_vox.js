// ---------- the exact voxels as a tree v2: region reads, column summaries, brick mips & edit quadtree (docs/VOXTREE.md) ----------
// Provides the single contract for exact voxel storage:
//  - Vox: brick-by-brick region reads (step 1, 2, 4, 8, 16), lazy brick mip pyramids (2/4/8/16), and column summaries (top16x16, yMin/yMax, ver);
//  - Runs: vertical span compression for static lot/model volumes, plus coarse mip folding for far-LOD stamping;
//  - VoxEditTree: 4x4 quadtree (64, 256, 1024, 4096) with versions and Merkle FNV-1a hashes of edited subtrees for O(log N) save & net sync.
const Vox = {
  at(ch, o, y) {
    if (y < 0 || y >= LSY || !ch) return 0;
    const b = Array.isArray(ch) || ArrayBuffer.isView(ch) ? ch : (ch.ch || ch.z);
    if (!b) return 0;
    const a = b[y >> 4];
    return typeof a === 'number' ? a >= 0 ? a : Cold.at(-a, (y & 15) << 8 | o) : a[(y & 15) << 8 | o];
  },

  put(ch, o, y, id) {
    if (y < 0 || y >= LSY) return;
    let a = ch[y >> 4];
    if (typeof a === 'number') {
      if (a === id) return;
      const v = a; a = ch[y >> 4] = new Uint16Array(4096); if (v) a.fill(v);
    }
    a[(y & 15) << 8 | o] = id;
  },

  uni(ch, cy) { const a = ch[cy]; return typeof a === 'number' && a >= 0 ? a : -1; },
  brick(ch, cy) { return ch[cy]; },
  fill(ch, cy, id) { ch[cy] = id; },

  fold(ch, cy) {
    const a = ch[cy]; if (typeof a === 'number') return true;
    const v = a[0]; for (let i = 1; i < 4096; i++) if (a[i] !== v) return false;
    ch[cy] = v; return true;
  },

  cells(a, t) { return typeof a === 'number' ? Cold.into(-a, t) : a; },
  _ch(nd) { return !nd ? null : Array.isArray(nd) || nd instanceof Int32Array ? nd : nd.ch || nd.z || null; },

  top(ch, o, y = LSY - 1) {
    if (y >= LSY) y = LSY - 1;
    for (let cy = y >> 4; cy >= 0; cy--) {
      const a = ch[cy]; if (a === 0) continue;
      const hi = cy === y >> 4 ? y & 15 : 15;
      if (typeof a !== 'number') { for (let ly = hi; ly >= 0; ly--) if (a[ly << 8 | o]) return cy * 16 + ly; continue; }
      if (a > 0) return cy * 16 + hi;
      for (let ly = hi; ly >= 0; ly--) if (Cold.at(-a, ly << 8 | o)) return cy * 16 + ly;
    }
    return -1;
  },

  same(a, b) {
    if (a === b) return true;
    const na = typeof a === 'number' && a >= 0, nb = typeof b === 'number' && b >= 0;
    if (na && nb) return false;
    if (!na) a = this.cells(a, this.t0 || (this.t0 = new Uint16Array(4096)));
    if (!nb) b = this.cells(b, this.t1 || (this.t1 = new Uint16Array(4096)));
    if (na) { for (let i = 0; i < 4096; i++) if (b[i] !== a) return false; return true; }
    if (nb) { for (let i = 0; i < 4096; i++) if (a[i] !== b) return false; return true; }
    for (let i = 0; i < 4096; i++) if (a[i] !== b[i]) return false;
    return true;
  },

  // ---- VOXTREE Step 3: Column summaries (top 16x16, [yMin, yMax], per-brick version) ----
  sumCol(nd) {
    const ch = this._ch(nd); if (!ch) return null;
    const top = nd.top || (nd.top = new Int16Array(256));
    if (!nd.ver) nd.ver = new Uint32Array(24);
    top.fill(-1);
    let yMin = LSY, yMax = -1, left = 256;
    for (let cy = 23; cy >= 0; cy--) {
      const a = ch[cy]; if (a === 0) continue;
      if (typeof a === 'number' && a > 0) {
        const hi = cy * 16 + 15, lo = cy * 16;
        if (hi > yMax) yMax = hi;
        if (lo < yMin) yMin = lo;
        if (left > 0) { for (let o = 0; o < 256; o++) if (top[o] < 0) { top[o] = hi; left--; } }
        continue;
      }
      const c = typeof a === 'number' ? Cold.into(-a, this.t0 || (this.t0 = new Uint16Array(4096))) : a;
      for (let ly = 15; ly >= 0; ly--) {
        const base = ly << 8, y = cy * 16 + ly;
        for (let o = 0; o < 256; o++) {
          if (!c[base | o]) continue;
          if (y > yMax) yMax = y;
          if (y < yMin) yMin = y;
          if (top[o] < 0) { top[o] = y; left--; }
        }
      }
    }
    nd.yMin = yMax < 0 ? 0 : yMin;
    nd.yMax = yMax;
    nd.sumOk = 1;
    return nd;
  },

  // Incremental column summary update on single-cell write
  touchCell(nd, o, y, id) {
    if (!nd || y < 0 || y >= LSY) return;
    const cy = y >> 4;
    if (nd.ver) nd.ver[cy] = (nd.ver[cy] + 1) >>> 0;
    if (nd._mips) nd._mips[cy] = null;
    if (!nd.sumOk || !nd.top) return;
    if (id) {
      if (y > nd.top[o]) nd.top[o] = y;
      if (nd.yMax < 0 || y < nd.yMin) nd.yMin = y;
      if (y > nd.yMax) nd.yMax = y;
    } else if (y === nd.top[o]) {
      const ch = this._ch(nd);
      nd.top[o] = ch ? this.top(ch, o, y - 1) : -1;
      if (y === nd.yMax || y === nd.yMin) nd.sumOk = 0;
    } else if (y === nd.yMin) {
      nd.sumOk = 0;
    }
  },

  // Incremental invalidation when an entire brick is replaced or folded
  touchBrick(nd, cy) {
    if (!nd || cy < 0 || cy >= 24) return;
    if (nd.ver) nd.ver[cy] = (nd.ver[cy] + 1) >>> 0;
    if (nd._mips) nd._mips[cy] = null;
    nd.sumOk = 0;
  },

  // ---- VOXTREE Step 6: Lazy brick mip pyramid (step = 2 -> 8^3, step = 4 -> 4^3, step = 8 -> 2^3, step = 16 -> 1) ----
  // Stated folding rule: a parent cube of 8 children is solid when >= 3 children are non-air (surface preservation), taking majority id.
  foldHalf(src, n, dst) {
    const m = n >> 1, ids = this._fIds || (this._fIds = new Uint16Array(8)), cnt = this._fCnt || (this._fCnt = new Uint8Array(8));
    let di = 0;
    for (let y = 0; y < m; y++) {
      const y0 = (y * 2) * n * n, y1 = (y * 2 + 1) * n * n;
      for (let z = 0; z < m; z++) {
        const z0 = (z * 2) * n, z1 = (z * 2 + 1) * n;
        for (let x = 0; x < m; x++, di++) {
          const x0 = x * 2;
          let solid = 0, u = 0;
          const p0 = src[y0 + z0 + x0], p1 = src[y0 + z0 + x0 + 1], p2 = src[y0 + z1 + x0], p3 = src[y0 + z1 + x0 + 1];
          const p4 = src[y1 + z0 + x0], p5 = src[y1 + z0 + x0 + 1], p6 = src[y1 + z1 + x0], p7 = src[y1 + z1 + x0 + 1];
          const acc = v => {
            if (!v) return;
            solid++;
            for (let k = 0; k < u; k++) if (ids[k] === v) { cnt[k]++; return; }
            ids[u] = v; cnt[u++] = 1;
          };
          acc(p0); acc(p1); acc(p2); acc(p3); acc(p4); acc(p5); acc(p6); acc(p7);
          if (solid < 3) { dst[di] = 0; continue; }
          let best = ids[0], bc = cnt[0];
          for (let k = 1; k < u; k++) if (cnt[k] > bc) { bc = cnt[k]; best = ids[k]; }
          dst[di] = best;
        }
      }
    }
    return dst;
  },

  // Returns mip of brick cy at step (2 -> Uint16Array(512), 4 -> Uint16Array(64), 8 -> Uint16Array(8), 16 -> number), or number if uniform
  mip(nd, cy, step) {
    const isCol = !Array.isArray(nd) && !(nd instanceof Int32Array) && !!nd;
    const ch = isCol ? this._ch(nd) : nd;
    if (!ch) return 0;
    const a = ch[cy];
    if (typeof a === 'number' && a >= 0) return a;
    if (step <= 1) return this.cells(a, this.t0 || (this.t0 = new Uint16Array(4096)));
    let slot = null, ver = 0;
    if (isCol) {
      ver = nd.ver ? nd.ver[cy] : 0;
      const mips = nd._mips || (nd._mips = new Array(24).fill(null));
      slot = mips[cy];
      if (!slot || slot.ver !== ver) slot = mips[cy] = { ver, m2: null, m4: null, m8: null, m16: -1 };
      if (step === 2 && slot.m2) return slot.m2;
      if (step === 4 && slot.m4) return slot.m4;
      if (step === 8 && slot.m8) return slot.m8;
      if (step === 16 && slot.m16 >= 0) return slot.m16;
    }
    const c16 = this.cells(a, this.t0 || (this.t0 = new Uint16Array(4096)));
    const m2 = slot && slot.m2 ? slot.m2 : this.foldHalf(c16, 16, new Uint16Array(512));
    if (slot) slot.m2 = m2;
    if (step === 2) return m2;
    const m4 = slot && slot.m4 ? slot.m4 : this.foldHalf(m2, 8, new Uint16Array(64));
    if (slot) slot.m4 = m4;
    if (step === 4) return m4;
    const m8 = slot && slot.m8 ? slot.m8 : this.foldHalf(m4, 4, new Uint16Array(8));
    if (slot) slot.m8 = m8;
    if (step === 8) return m8;
    const m16 = this.foldHalf(m8, 2, this._m1 || (this._m1 = new Uint16Array(1)))[0];
    if (slot) slot.m16 = m16;
    return m16;
  },

  // ---- Region read at exact (step = 1) or mip resolution (step = 2, 4, 8, 16) ----
  // Coordinates x0, y0, z0 and dimensions nx, ny, nz are in units of `step` cells (so at step = 1, exact cells; at step = 4, 4-cell cubes).
  box(at, dst, x0, y0, z0, nx, ny, nz, o0, rx, rxz, step = 1) {
    if (rx) {
      for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) { const o = o0 + y * rxz + z * rx; dst.fill(0, o, o + nx); }
    } else {
      dst.fill(0, 0, nx * ny * nz); o0 = 0; rx = nx; rxz = nx * nz;
    }
    if (step > 1) return this._boxMip(at, dst, x0, y0, z0, nx, ny, nz, o0, rx, rxz, step);
    const x1 = x0 + nx, z1 = z0 + nz, ya = y0 < 0 ? 0 : y0, yb = y0 + ny > LSY ? LSY : y0 + ny; let miss = 0;
    for (let cz = z0 >> 4; cz <= (z1 - 1) >> 4; cz++) for (let cx = x0 >> 4; cx <= (x1 - 1) >> 4; cx++) {
      const nd = at(cx, cz), ch = this._ch(nd);
      if (!ch) { miss++; continue; }
      let cy0 = ya >> 4, cy1 = (yb - 1) >> 4;
      if (nd && nd.sumOk) {
        if (nd.yMax < 0 || ya > nd.yMax || yb <= nd.yMin) continue;
        if (nd.yMin >> 4 > cy0) cy0 = nd.yMin >> 4;
        if (nd.yMax >> 4 < cy1) cy1 = nd.yMax >> 4;
      }
      const ax = Math.max(cx << 4, x0), w = Math.min((cx << 4) + 16, x1) - ax;
      const az = Math.max(cz << 4, z0), bz = Math.min((cz << 4) + 16, z1), lx = ax & 15;
      for (let cy = cy0; cy <= cy1; cy++) {
        let a = ch[cy]; if (a === 0) continue;
        if (typeof a === 'number' && a < 0) a = Cold.into(-a, this.t0 || (this.t0 = new Uint16Array(4096)));
        const ay = Math.max(cy << 4, ya), by = Math.min((cy << 4) + 16, yb);
        if (typeof a === 'number') {
          for (let y = ay; y < by; y++) for (let z = az; z < bz; z++) {
            const o = o0 + (y - y0) * rxz + (z - z0) * rx + ax - x0;
            for (let i = 0; i < w; i++) dst[o + i] = a;
          }
        } else {
          for (let y = ay; y < by; y++) for (let z = az; z < bz; z++) {
            const o = o0 + (y - y0) * rxz + (z - z0) * rx + ax - x0, s = (y & 15) << 8 | (z & 15) << 4 | lx;
            for (let i = 0; i < w; i++) dst[o + i] = a[s + i];
          }
        }
      }
    }
    return miss;
  },

  _boxMip(at, dst, x0, y0, z0, nx, ny, nz, o0, rx, rxz, step) {
    const bs = 16 / step, sh = step === 2 ? 3 : step === 4 ? 2 : step === 8 ? 1 : 0, mask = bs - 1;
    const maxY = LSY / step, ya = y0 < 0 ? 0 : y0, yb = y0 + ny > maxY ? maxY : y0 + ny;
    const x1 = x0 + nx, z1 = z0 + nz; let miss = 0;
    for (let cz = z0 >> sh; cz <= (z1 - 1) >> sh; cz++) for (let cx = x0 >> sh; cx <= (x1 - 1) >> sh; cx++) {
      const nd = at(cx, cz); if (!nd) { miss++; continue; }
      const ax = Math.max(cx << sh, x0), w = Math.min((cx << sh) + bs, x1) - ax;
      const az = Math.max(cz << sh, z0), bz = Math.min((cz << sh) + bs, z1), lx = ax & mask;
      for (let cy = ya >> sh; cy <= (yb - 1) >> sh; cy++) {
        const m = this.mip(nd, cy, step);
        if (m === 0) continue;
        const ay = Math.max(cy << sh, ya), by = Math.min((cy << sh) + bs, yb);
        if (typeof m === 'number') {
          for (let y = ay; y < by; y++) for (let z = az; z < bz; z++) {
            const o = o0 + (y - y0) * rxz + (z - z0) * rx + ax - x0;
            for (let i = 0; i < w; i++) dst[o + i] = m;
          }
        } else {
          for (let y = ay; y < by; y++) for (let z = az; z < bz; z++) {
            const o = o0 + (y - y0) * rxz + (z - z0) * rx + ax - x0;
            const s = ((y & mask) << (sh * 2)) | ((z & mask) << sh) | lx;
            for (let i = 0; i < w; i++) dst[o + i] = m[s + i];
          }
        }
      }
    }
    return miss;
  },
};

// ---------- Runs: dense vertical span storage + pre-folded coarse LOD pyramids ----------
const Runs = {
  of(blk, sx, sy, sz) {
    const o = new Uint32Array(sx * sz + 1), L = sx * sz; let n = 0;
    for (let pass = 0, r = null; pass < 2; pass++) {
      if (pass) r = new Uint16Array(n * 2); n = 0;
      for (let q = 0; q < L; q++) {
        let top = sy - 1; while (top >= 0 && !blk[top * L + q]) top--;
        if (pass) o[q] = n;
        for (let y = 0; y <= top;) {
          const v = blk[y * L + q]; let e = y + 1;
          while (e <= top && blk[e * L + q] === v) e++;
          if (pass) { r[n * 2] = e; r[n * 2 + 1] = v; }
          n++; y = e;
        }
      }
      if (pass) { o[L] = n; return { sx, sy, sz, o, r, _mips: null }; }
    }
  },
  at(p, x, y, z) {
    const q = z * p.sx + x, r = p.r;
    for (let i = p.o[q], e = p.o[q + 1]; i < e; i++) if (y < r[i * 2]) return r[i * 2 + 1];
    return 0;
  },
  bytes(p) { return p.o.byteLength + p.r.byteLength; },

  // Lazily folds a Runs volume by step (2, 4, 8) once for fast far-LOD stamping
  mip(p, step) {
    if (step <= 1) return p;
    if (!p._mips) p._mips = {};
    if (p._mips[step]) return p._mips[step];
    const nx = Math.max(1, Math.ceil(p.sx / step)), ny = Math.max(1, Math.ceil(p.sy / step)), nz = Math.max(1, Math.ceil(p.sz / step));
    const dst = new Uint16Array(nx * ny * nz), thresh = Math.max(1, (step * step * step * 3) >> 3);
    const ids = new Uint16Array(16), cnt = new Uint16Array(16);
    for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      let solid = 0, u = 0;
      const y1 = Math.min(p.sy, (y + 1) * step), z1 = Math.min(p.sz, (z + 1) * step), x1 = Math.min(p.sx, (x + 1) * step);
      for (let dz = z * step; dz < z1; dz++) for (let dx = x * step; dx < x1; dx++) {
        for (let dy = y * step; dy < y1; dy++) {
          const v = this.at(p, dx, dy, dz); if (!v) continue;
          solid++;
          let f = -1; for (let k = 0; k < u; k++) if (ids[k] === v) { f = k; break; }
          if (f >= 0) cnt[f]++; else if (u < 16) { ids[u] = v; cnt[u++] = 1; }
        }
      }
      if (solid < thresh || !u) continue;
      let best = ids[0], bc = cnt[0];
      for (let k = 1; k < u; k++) if (cnt[k] > bc) { bc = cnt[k]; best = ids[k]; }
      dst[(y * nz + z) * nx + x] = best;
    }
    return (p._mips[step] = this.of(dst, nx, ny, nz));
  },
};

// ---------- VOXTREE Step 7: Quadtree of edited subtrees (64, 256, 1024, 4096 cells in plan) ----------
// Keeps version counters and 32-bit FNV-1a Merkle hashes over edited columns so saves and multiplayer compare from top down in O(log N).
const VOX_QT_SIZES = [64, 256, 1024, 4096];

const VoxEditTree = {
  create() {
    return {
      cols: new Map(), // colKey -> u32 hash of edited bricks (0 = unedited)
      lv: [new Map(), new Map(), new Map(), new Map()], // level 0..3 -> { ver, hash }
      rootHash: 0,
      rootVer: 0,
    };
  },

  colKey(cx, cz) { return cx + ',' + cz; },

  // Computes a deterministic 32-bit hash of all edited bricks of a column (mod bitmask), packed or spread out
  hashCol(nd) {
    const ch = Vox._ch(nd);
    if (!nd || !nd.mod || !ch) return 0;
    let h = 0x811c9dc5 | 0, m = nd.mod;
    for (let cy = 0; cy < 24; cy++) {
      if (!(m & (1 << cy))) continue;
      h = Math.imul(h ^ cy, 16777619);
      const a = ch[cy];
      if (typeof a === 'number' && a >= 0) { h = Math.imul(h ^ (a + 0x10000), 16777619); continue; }
      const c = Vox.cells(a, Vox.t0 || (Vox.t0 = new Uint16Array(4096)));
      for (let i = 0; i < 4096; i += 4) {
        const w = c[i] | (c[i + 1] << 16), w2 = c[i + 2] | (c[i + 3] << 16);
        h = Math.imul(h ^ w, 16777619);
        h = Math.imul(h ^ w2, 16777619);
      }
    }
    return (h >>> 0) || 1;
  },

  // Marks column (cx, cz) edited or reverted and folds Merkle hashes up through 64 -> 256 -> 1024 -> 4096 -> root
  mark(T, cx, cz, nd) {
    if (!T) return;
    const ck = this.colKey(cx, cz), ch = typeof nd === 'number' ? nd >>> 0 : this.hashCol(nd);
    if (ch) T.cols.set(ck, ch); else T.cols.delete(ck);

    for (let li = 0; li < 4; li++) {
      const sh = 2 + li * 2;
      const nx = cx >> sh, nz = cz >> sh, nk = nx + ',' + nz;
      let h = 0x811c9dc5 | 0, any = 0;
      if (li === 0) {
        const bx = nx << 2, bz = nz << 2;
        for (let dz = 0; dz < 4; dz++) for (let dx = 0; dx < 4; dx++) {
          const v = T.cols.get((bx + dx) + ',' + (bz + dz)) || 0;
          if (v) any = 1;
          h = Math.imul(h ^ v, 16777619);
        }
      } else {
        const prev = T.lv[li - 1], bx = nx << 2, bz = nz << 2;
        for (let dz = 0; dz < 4; dz++) for (let dx = 0; dx < 4; dx++) {
          const cNode = prev.get((bx + dx) + ',' + (bz + dz));
          const v = cNode ? cNode.hash : 0;
          if (v) any = 1;
          h = Math.imul(h ^ v, 16777619);
        }
      }
      if (!any) T.lv[li].delete(nk);
      else {
        const cur = T.lv[li].get(nk);
        T.lv[li].set(nk, { ver: cur ? (cur.ver + 1) >>> 0 : 1, hash: (h >>> 0) || 1, nx, nz });
      }
    }
    let rh = 0x811c9dc5 | 0;
    const topKeys = [...T.lv[3].keys()].sort();
    for (const k of topKeys) {
      for (let i = 0; i < k.length; i++) rh = Math.imul(rh ^ k.charCodeAt(i), 16777619);
      rh = Math.imul(rh ^ T.lv[3].get(k).hash, 16777619);
    }
    T.rootHash = topKeys.length ? (rh >>> 0) || 1 : 0;
    T.rootVer = (T.rootVer + 1) >>> 0;
  },

  // Compact plain-JSON serialization for multiplayer sync & incremental save inspection
  toJSON(T) {
    if (!T) return { rootHash: 0, rootVer: 0, cols: [], lv: [[], [], [], []] };
    return {
      rootHash: T.rootHash >>> 0,
      rootVer: T.rootVer >>> 0,
      cols: [...T.cols.entries()],
      lv: T.lv.map(m => [...m.entries()].map(([k, v]) => [k, v.hash >>> 0, v.ver >>> 0])),
    };
  },

  fromJSON(d) {
    const T = this.create();
    if (!d) return T;
    T.rootHash = (d.rootHash || 0) >>> 0;
    T.rootVer = (d.rootVer || 0) >>> 0;
    if (Array.isArray(d.cols)) for (const [k, h] of d.cols) if (h) T.cols.set(String(k), h >>> 0);
    if (Array.isArray(d.lv)) for (let li = 0; li < 4; li++) {
      const src = d.lv[li]; if (!Array.isArray(src)) continue;
      for (const e of src) {
        const k = String(e[0]), p = k.indexOf(',');
        T.lv[li].set(k, { hash: e[1] >>> 0, ver: (e[2] || 1) >>> 0, nx: +k.slice(0, p), nz: +k.slice(p + 1) });
      }
    }
    return T;
  },

  // Top-down Merkle tree diff between two VoxEditTrees: returns edited [cx, cz] columns that differ in O(log N)
  diff(A, B) {
    if (A && !(A.cols instanceof Map)) A = this.fromJSON(A);
    if (B && !(B.cols instanceof Map)) B = this.fromJSON(B);
    const out = [];
    if (!A && !B) return out;
    if ((A ? A.rootHash : 0) === (B ? B.rootHash : 0)) return out;
    const walk = (li, nx, nz) => {
      const nk = nx + ',' + nz;
      const ha = A && A.lv[li].get(nk) ? A.lv[li].get(nk).hash : 0;
      const hb = B && B.lv[li].get(nk) ? B.lv[li].get(nk).hash : 0;
      if (ha === hb) return;
      if (li === 0) {
        const bx = nx << 2, bz = nz << 2;
        for (let dz = 0; dz < 4; dz++) for (let dx = 0; dx < 4; dx++) {
          const ck = (bx + dx) + ',' + (bz + dz);
          const ca = A ? A.cols.get(ck) || 0 : 0, cb = B ? B.cols.get(ck) || 0 : 0;
          if (ca !== cb) out.push([bx + dx, bz + dz]);
        }
        return;
      }
      const bx = nx << 2, bz = nz << 2;
      for (let dz = 0; dz < 4; dz++) for (let dx = 0; dx < 4; dx++) walk(li - 1, bx + dx, bz + dz);
    };
    const roots = new Set([...(A ? A.lv[3].keys() : []), ...(B ? B.lv[3].keys() : [])]);
    for (const k of roots) {
      const p = k.indexOf(',');
      walk(3, +k.slice(0, p), +k.slice(p + 1));
    }
    return out;
  },
};

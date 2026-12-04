// ---------- Far-LOD 2D greedy quad mesher (32_land.js lodTrees, lodData) ----------
// Merges adjacent coplanar top, bottom and vertical side faces of identical appearance (r, g, b, material, wind)
// into minimal 2D rectangles clamped to QMesh 16-bit extent limits (LOD_MAX_EXT <= 32767).
// Sorting by appearance rather than local palette index keeps worker and main-thread buffers byte-for-byte identical.
const LOD_GREEDY_GW = 117, LOD_MAX_EXT = 16384;
const _lmQ = new Uint8Array(16);

const LodMesh = {
  on: true,
  _v: new Float64Array(65536), _vg: new Uint32Array(65536), _gen: 1, _cid: new Map(),
  _m: new Float64Array(4096), _g: new Uint8Array(4096),
  _cap: 0, _dir: null, _pl: null, _u0: null, _v0: null, _u1: null, _v1: null, _vis: null, _ord: null, _out: null,
  _ru0: new Int32Array(256), _rv0: new Int32Array(256), _ru1: new Int32Array(256), _rv1: new Int32Array(256), _ro: new Int32Array(256),
  _tu0: new Int32Array(256), _tv0: new Int32Array(256), _tu1: new Int32Array(256), _tv1: new Int32Array(256),
  _cu: new Int32Array(512), _cv: new Int32Array(512), _gu0: new Int32Array(1024), _gv0: new Int32Array(1024), _gu1: new Int32Array(1024), _gv1: new Int32Array(1024),

  begin() { this._gen = (this._gen + 1) >>> 0 || 1; this._cid.clear(); },

  // lossless 40-bit appearance key of a block id as quadsToRecs writes it
  vis(id, fill) {
    if (id >= 0 && id < 65536 && this._vg[id] === this._gen) return this._v[id];
    _lmQ[15] = 0; fill(id, _lmQ, 0);
    const w = _lmQ[15] === 2 || _lmQ[15] === 16 ? _lmQ[15] + 3 : _lmQ[15];
    const v = ((_lmQ[8] * 256 + _lmQ[9]) * 256 + _lmQ[10]) * 65536 + (_lmQ[13] * 256 + w) + 1;
    if (id >= 0 && id < 65536) { this._vg[id] = this._gen; this._v[id] = v; }
    if (!this._cid.has(v)) this._cid.set(v, id);
    return v;
  },

  // emit [u0, u1) x [v0, v1) on (dir, plane), tiled to LOD_MAX_EXT so QMesh int16 extents never overflow
  emit(qb, dir, plane, u0, v0, u1, v1, id) {
    const ax = dir >> 1, M = LOD_MAX_EXT;
    for (let v = v0; v < v1; v += M) {
      const qh = Math.min(M, v1 - v);
      for (let u = u0; u < u1; u += M) {
        const qw = Math.min(M, u1 - u);
        if (ax === 0) qb.push(plane, u, v, dir, qw, qh, id, 255);
        else if (ax === 1) qb.push(v, plane, u, dir, qw, qh, id, 255);
        else qb.push(u, v, plane, dir, qw, qh, id, 255);
      }
    }
  },

  // 2D greedy rectangle extraction over one slice mask M (nu x nv)
  _slice(M, nu, nv, qb, dir, plane, u0, v0, step) {
    for (let iv = 0; iv < nv; iv++) for (let iu = 0; iu < nu;) {
      const m = M[iv * nu + iu]; if (!m) { iu++; continue; }
      let wu = 1, hv = 1;
      while (iu + wu < nu && M[iv * nu + iu + wu] === m) wu++;
      grow: for (; iv + hv < nv; hv++) for (let k = 0; k < wu; k++) if (M[(iv + hv) * nu + iu + k] !== m) break grow;
      for (let b = 0; b < hv; b++) for (let k = 0; k < wu; k++) M[(iv + b) * nu + iu + k] = 0;
      this.emit(qb, dir, plane, (u0 + iu) * step, (v0 + iv) * step, (u0 + iu + wu) * step, (v0 + iv + hv) * step, this._cid.get(m));
      iu += wu;
    }
  },

  // 2D slice greedy mesher for coarse voxel tree crowns (Land.lodTrees)
  _cl: new Int32Array(8192),
  trees(lc, li, thr, n, j0, j1, step, qb, fill) {
    this.begin();
    const nj = j1 - j0 + 1, nn = n * n, need = Math.max(nn, n * nj);
    // Non-cascading 3D morphological closing: seals 1-cube internal gaps between twig clumps on coarse levels
    // without expanding any crown's outer bounding box.
    const passes = step >= 4 ? 2 : 1;
    for (let p = 0; p < passes; p++) {
      let nf = 0, cl = this._cl;
      for (let j = j0; j <= j1; j++) for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
        const c = (j * n + k) * n + i; if (lc[c] >= thr) continue;
        const xm = i > 0 && lc[c - 1] >= thr, xp = i + 1 < n && lc[c + 1] >= thr;
        const zm = k > 0 && lc[c - n] >= thr, zp = k + 1 < n && lc[c + n] >= thr;
        const ym = j > j0 && lc[c - nn] >= thr, yp = j < j1 && lc[c + nn] >= thr;
        const nb = xm + xp + zm + zp + ym + yp;
        const opp = step >= 4 && !p && ((xm && xp) || (zm && zp) || (ym && yp));
        if (opp || nb >= (step >= 4 ? 3 : 4)) {
          const nid = xm ? li[c - 1] : xp ? li[c + 1] : ym ? li[c - nn] : yp ? li[c + nn] : zm ? li[c - n] : li[c + n];
          if (nf * 2 + 2 > cl.length) { const b = new Int32Array(cl.length * 2); b.set(cl); cl = this._cl = b; }
          cl[nf * 2] = c; cl[nf * 2 + 1] = nid; nf++;
        }
      }
      for (let s = 0; s < nf; s++) { const c = cl[s * 2]; lc[c] = thr; li[c] = cl[s * 2 + 1]; }
      if (!nf) break;
    }
    if (step >= 4) {
      let nf = 0, cl = this._cl;
      for (let j = j0; j <= j1; j++) for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
        const c = (j * n + k) * n + i; if (lc[c] < thr) continue;
        const xm = i > 0 && lc[c - 1] >= thr, xp = i + 1 < n && lc[c + 1] >= thr;
        const zm = k > 0 && lc[c - n] >= thr, zp = k + 1 < n && lc[c + n] >= thr;
        const ym = j > j0 && lc[c - nn] >= thr, yp = j < j1 && lc[c + nn] >= thr;
        const nb = xm + xp + zm + zp + ym + yp;
        // Prune detached 0-neighbour floaters and 1-neighbour warts attached to a 3+-neighbour crown body
        let drop = nb === 0;
        if (nb === 1) {
          const p = xm ? c - 1 : xp ? c + 1 : zm ? c - n : zp ? c + n : ym ? c - nn : c + nn;
          const pi = p % n, pk = ((p / n) | 0) % n, pj = (p / nn) | 0;
          const pnb = (pi > 0 && lc[p - 1] >= thr) + (pi + 1 < n && lc[p + 1] >= thr) + (pk > 0 && lc[p - n] >= thr)
            + (pk + 1 < n && lc[p + n] >= thr) + (pj > j0 && lc[p - nn] >= thr) + (pj < j1 && lc[p + nn] >= thr);
          drop = pnb >= 3;
        }
        if (drop) {
          if (nf + 1 > cl.length) { const b = new Int32Array(cl.length * 2); b.set(cl); cl = this._cl = b; }
          cl[nf++] = c;
        } else if (nb >= 3) {
          // Smooth isolated 1-cube colour interpenetration flecks where 3+ neighbours agree on another crown id
          const id0 = li[c];
          if ((xm && li[c - 1] === id0) + (xp && li[c + 1] === id0) + (zm && li[c - n] === id0) + (zp && li[c + n] === id0) === 0) {
            const cand = xm ? li[c - 1] : xp ? li[c + 1] : zm ? li[c - n] : zp ? li[c + n] : id0;
            if ((xm && li[c - 1] === cand) + (xp && li[c + 1] === cand) + (zm && li[c - n] === cand) + (zp && li[c + n] === cand) >= 2) li[c] = cand;
          }
        }
      }
      for (let s = 0; s < nf; s++) lc[cl[s]] = 0;
    }
    if (this._m.length < need) this._m = new Float64Array(need);
    const M = this._m;
    for (let side = 0; side < 2; side++) {
      const dir = side, d = side ? -1 : 1;
      for (let i = 0; i < n; i++) {
        let any = 0;
        for (let k = 0; k < n; k++) for (let j = j0; j <= j1; j++) {
          const c = (j * n + k) * n + i, ok = lc[c] >= thr && (i + d < 0 || i + d >= n || lc[c + d] < thr);
          M[k * nj + (j - j0)] = ok ? (any = 1, this.vis(li[c], fill)) : 0;
        }
        if (any) this._slice(M, nj, n, qb, dir, i * step + (side ? 0 : step - 1), j0, 0, step);
      }
    }
    for (let side = 0; side < (step >= 4 ? 1 : 2); side++) {
      const dir = 2 + side;
      for (let j = j0; j <= j1; j++) {
        let any = 0;
        for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
          const c = (j * n + k) * n + i, ok = lc[c] >= thr && (side ? j === j0 || lc[c - nn] < thr : j === j1 || lc[c + nn] < thr);
          M[i * n + k] = ok ? (any = 1, this.vis(li[c], fill)) : 0;
        }
        if (any) this._slice(M, n, n, qb, dir, j * step + (side ? 0 : step - 1), 0, 0, step);
      }
    }
    for (let side = 0; side < 2; side++) {
      const dir = 4 + side, d = side ? -n : n;
      for (let k = 0; k < n; k++) {
        let any = 0;
        for (let j = j0; j <= j1; j++) for (let i = 0; i < n; i++) {
          const c = (j * n + k) * n + i, ok = lc[c] >= thr && (k + d < 0 || k + d >= n || lc[c + d] < thr);
          M[(j - j0) * n + i] = ok ? (any = 1, this.vis(li[c], fill)) : 0;
        }
        if (any) this._slice(M, n, nj, qb, dir, k * step + (side ? 0 : step - 1), 0, j0, step);
      }
    }
  },

  _grow(n) {
    if (n <= this._cap) return;
    let c = Math.max(512, this._cap || 512); while (c < n) c *= 2;
    this._cap = c;
    this._dir = new Int32Array(c); this._pl = new Int32Array(c);
    this._u0 = new Int32Array(c); this._v0 = new Int32Array(c); this._u1 = new Int32Array(c); this._v1 = new Int32Array(c);
    this._vis = new Float64Array(c); this._ord = new Int32Array(c);
  },

  _growR(m) {
    if (m <= this._ru0.length) return;
    let c = this._ru0.length; while (c < m) c *= 2;
    this._ru0 = new Int32Array(c); this._rv0 = new Int32Array(c); this._ru1 = new Int32Array(c); this._rv1 = new Int32Array(c); this._ro = new Int32Array(c);
    this._tu0 = new Int32Array(c); this._tv0 = new Int32Array(c); this._tu1 = new Int32Array(c); this._tv1 = new Int32Array(c);
    this._cu = new Int32Array(c * 2); this._cv = new Int32Array(c * 2);
  },

  // coordinate-compressed 2D union greedy merge for a plane of k <= 96 coplanar rectangles
  _gridPlane(k, qb, dir, plane, id) {
    const u0 = this._ru0, v0 = this._rv0, u1 = this._ru1, v1 = this._rv1, cu = this._cu, cv = this._cv;
    for (let i = 0; i < k; i++) { cu[i * 2] = u0[i]; cu[i * 2 + 1] = u1[i]; cv[i * 2] = v0[i]; cv[i * 2 + 1] = v1[i]; }
    const su = cu.subarray(0, k * 2).sort(), sv = cv.subarray(0, k * 2).sort();
    let nu = 1, nv = 1;
    for (let i = 1; i < k * 2; i++) { if (su[i] !== su[nu - 1]) su[nu++] = su[i]; if (sv[i] !== sv[nv - 1]) sv[nv++] = sv[i]; }
    const W = nu - 1, H = nv - 1; if (W <= 0 || H <= 0 || W * H > 4096) return false;
    const G = this._g; G.fill(0, 0, W * H);
    let over = 0;
    const idx = (arr, len, val) => { let lo = 0, hi = len - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m] === val) return m; if (arr[m] < val) lo = m + 1; else hi = m - 1; } return lo; };
    for (let r = 0; r < k; r++) {
      const a0 = idx(su, nu, u0[r]), a1 = idx(su, nu, u1[r]), b0 = idx(sv, nv, v0[r]), b1 = idx(sv, nv, v1[r]);
      for (let b = b0; b < b1; b++) for (let a = a0; a < a1; a++) { if (G[b * W + a]) over = 1; else G[b * W + a] = 1; }
    }
    let ng = 0; const gu0 = this._gu0, gv0 = this._gv0, gu1 = this._gu1, gv1 = this._gv1;
    for (let b = 0; b < H; b++) for (let a = 0; a < W;) {
      if (!G[b * W + a]) { a++; continue; }
      let wa = 1, hb = 1;
      while (a + wa < W && G[b * W + a + wa]) wa++;
      grow: for (; b + hb < H; hb++) for (let x = 0; x < wa; x++) if (!G[(b + hb) * W + a + x]) break grow;
      for (let y = 0; y < hb; y++) for (let x = 0; x < wa; x++) G[(b + y) * W + a + x] = 0;
      if (ng >= gu0.length) return false;
      gu0[ng] = su[a]; gv0[ng] = sv[b]; gu1[ng] = su[a + wa]; gv1[ng] = sv[b + hb]; ng++;
      a += wa;
    }
    if (!(over ? ng <= k : ng < k)) return false;
    for (let i = 0; i < ng; i++) this.emit(qb, dir, plane, gu0[i], gv0[i], gu1[i], gv1[i], id);
    return true;
  },

  // coalesce coplanar rectangles across an entire QuadBuf in-place
  coalesce(qb, fill) {
    const n = qb.n; if (!n) return;
    this.begin(); this._grow(n);
    const a = qb.a, D = this._dir, P = this._pl, U0 = this._u0, V0 = this._v0, U1 = this._u1, V1 = this._v1, VS = this._vis, O = this._ord;
    for (let i = 0; i < n; i++) {
      const o = i * 8, x = a[o], y = a[o + 1], z = a[o + 2], dir = a[o + 3], qw = a[o + 4], qh = a[o + 5], ax = dir >> 1;
      D[i] = dir; VS[i] = this.vis(a[o + 6], fill); O[i] = i;
      if (ax === 0) { P[i] = x; U0[i] = y; V0[i] = z; U1[i] = y + qw; V1[i] = z + qh; }
      else if (ax === 1) { P[i] = y; U0[i] = z; V0[i] = x; U1[i] = z + qw; V1[i] = x + qh; }
      else { P[i] = z; U0[i] = x; V0[i] = y; U1[i] = x + qw; V1[i] = y + qh; }
    }
    O.subarray(0, n).sort((i, j) => (D[i] - D[j]) || (P[i] - P[j]) || (VS[i] - VS[j]) || (U0[i] - U0[j]) || (U1[i] - U1[j]) || (V0[i] - V0[j]));
    const out = this._out || (this._out = new QuadBuf()); out.n = 0;
    for (let g0 = 0; g0 < n;) {
      const i0 = O[g0], dir = D[i0], pl = P[i0], vis = VS[i0], cid = this._cid.get(vis);
      let g1 = g0 + 1; while (g1 < n) { const j = O[g1]; if (D[j] !== dir || P[j] !== pl || VS[j] !== vis) break; g1++; }
      const m = g1 - g0;
      if (m === 1) { this.emit(out, dir, pl, U0[i0], V0[i0], U1[i0], V1[i0], cid); g0 = g1; continue; }
      this._growR(m);
      const ru0 = this._ru0, rv0 = this._rv0, ru1 = this._ru1, rv1 = this._rv1, ro = this._ro;
      let k1 = 0;
      for (let g = g0; g < g1; g++) {
        const j = O[g], u0 = U0[j], v0 = V0[j], u1 = U1[j], v1 = V1[j];
        if (k1 && ru0[k1 - 1] === u0 && ru1[k1 - 1] === u1 && v0 <= rv1[k1 - 1]) { if (v1 > rv1[k1 - 1]) rv1[k1 - 1] = v1; }
        else { ru0[k1] = u0; rv0[k1] = v0; ru1[k1] = u1; rv1[k1] = v1; ro[k1] = k1; k1++; }
      }
      let k2 = k1;
      if (k1 > 1) {
        ro.subarray(0, k1).sort((x, y) => (rv0[x] - rv0[y]) || (rv1[x] - rv1[y]) || (ru0[x] - ru0[y]));
        k2 = 0;
        const tu0 = this._tu0, tv0 = this._tv0, tu1 = this._tu1, tv1 = this._tv1;
        for (let s = 0; s < k1; s++) {
          const r = ro[s], u0 = ru0[r], v0 = rv0[r], u1 = ru1[r], v1 = rv1[r];
          if (k2 && tv0[k2 - 1] === v0 && tv1[k2 - 1] === v1 && u0 <= tu1[k2 - 1]) { if (u1 > tu1[k2 - 1]) tu1[k2 - 1] = u1; }
          else { tu0[k2] = u0; tv0[k2] = v0; tu1[k2] = u1; tv1[k2] = v1; k2++; }
        }
        for (let s = 0; s < k2; s++) { ru0[s] = tu0[s]; rv0[s] = tv0[s]; ru1[s] = tu1[s]; rv1[s] = tv1[s]; }
      }
      if (!(k2 >= 2 && k2 <= 96 && this._gridPlane(k2, out, dir, pl, cid))) {
        for (let s = 0; s < k2; s++) this.emit(out, dir, pl, ru0[s], rv0[s], ru1[s], rv1[s], cid);
      }
      g0 = g1;
    }
    if (qb.a.length < out.n * 8) qb.a = new Int32Array(out.a.length);
    qb.a.set(out.a.subarray(0, out.n * 8)); qb.n = out.n;
  },
};

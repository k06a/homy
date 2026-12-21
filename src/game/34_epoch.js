// ---------- 4D historical city growth, land value and morphological redevelopment ----------
// Bridges the scientific urban growth model (tools/grow.lib.mjs) into real settlements of the world (Settle.planG, Urban):
//  - Weber, Mueller, Wonka, Gross 2009 ("Interactive Geometric Simulation of 4D Cities"): settlements grow through historical epochs
//    by central-place rank (towns: Epochs 0..2; cities: Epochs 0..4), with selective redevelopment where land value outgrows old stock;
//  - Chen, Esch, Wonka, Mueller, Zhang 2008 ("Interactive Procedural Street Modeling"): outer extensions align to terrain contours;
//  - Vanegas, Kelly, Weber, Halatsch, Aliaga, Mueller 2012 ("Procedural Generation of Parcels in Urban Modeling"): frontage-kept lots
//    and biophilic pocket parks on outer contour slopes;
//  - Waddell 2002 (UrbanSim) & Vanegas et al. 2009: 2D land value and Clark height gradient from civic, station, harbour and gate peaks;
//  - Hillier & Hanson 1984 (Space Syntax) & Boeing 2019 ("Urban spatial order"): axial street integration drives avenue mixed-use fronts.
// Pure function of the settlement plan P and seed: typed arrays on an 8-cell grid, step-budgeted with yields ('epoch …') inside Settle.planG.
const EPOCH_G = 8, EPOCH_WORK = 40000;   // EPOCH_WORK: the visits of a walk between two steps of the plan (about 2 ms)

const Epoch = {
  // active for towns and cities (kind >= 1)
  on(L, s) {
    return !!(s && s.kind > 0);
  },

  // Space Syntax axial integration of the street segments of plan P: connected broad avenues score highest in [0, 1]
  // (in steps: the reach of every line is a walk over all the lines, a city has a thousand of them)
  syntax(segs, P) { return runG(this.syntaxG(segs, P)); },
  *syntaxG(segs, P) {
    const byId = new Map(), lines = [];
    for (let i = 0; i < segs.length; i++) {
      const g = segs[i], pid = g[7] && g[7].id ? g[7].id : -(i + 1);
      let ln = byId.get(pid);
      if (!ln) { ln = { id: lines.length, segs: [], w: g[4], len: 0 }; byId.set(pid, ln); lines.push(ln); }
      ln.segs.push(g); ln.len += g[6] || Math.hypot(g[2] - g[0], g[3] - g[1]);
      if (g[4] > ln.w) ln.w = g[4];
    }
    if (P.ave) {
      const c = P.ave.x - P.ox, z0 = P.ave.z0 - P.oz, z1 = P.ave.z1 - P.oz;
      lines.push({ id: lines.length, segs: [[c, z0, c, z1, P.ave.w, 3, Math.max(1, z1 - z0)]], w: P.ave.w, len: Math.max(1, z1 - z0) });
    }
    const n = lines.length, integ = new Float32Array(n);
    if (!n) return { lines, integ };
    const adj = Array.from({ length: n }, () => []), Bk = new Map(), BS = 48;
    const put = (x, z, li) => { const k = ((x / BS | 0) << 12) + (z / BS | 0); let a = Bk.get(k); if (!a) Bk.set(k, a = []); a.push(x, z, li); };
    for (const ln of lines) for (const g of ln.segs) {
      const L = Math.max(1, Math.hypot(g[2] - g[0], g[3] - g[1])), st = Math.max(1, Math.ceil(L / 16));
      for (let k = 0; k <= st; k++) put(g[0] + (g[2] - g[0]) * k / st, g[1] + (g[3] - g[1]) * k / st, ln.id);
    }
    const seen = new Set();
    for (const ln of lines) for (const g of ln.segs) {
      const mx = (g[0] + g[2]) * .5, mz = (g[1] + g[3]) * .5, reach = g[4] + 14;
      const bx0 = mx / BS | 0, bz0 = mz / BS | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const a = Bk.get(((bx0 + dx) << 12) + bz0 + dz); if (!a) continue;
        for (let k = 0; k < a.length; k += 3) {
          const o = a[k + 2]; if (o <= ln.id) continue;
          const r = reach + lines[o].w;
          if ((a[k] - g[0]) ** 2 + (a[k + 1] - g[1]) ** 2 > r * r && (a[k] - g[2]) ** 2 + (a[k + 1] - g[3]) ** 2 > r * r && (a[k] - mx) ** 2 + (a[k + 1] - mz) ** 2 > r * r) continue;
          const key = ln.id * n + o; if (seen.has(key)) continue;
          seen.add(key); adj[ln.id].push(o); adj[o].push(ln.id);
        }
      }
    }
    const dep = new Int16Array(n), q = new Int32Array(n);
    let hi = 1e-6, work = 0;
    yield 'epoch net';
    for (let s0 = 0; s0 < n; s0++) {
      if ((work += n) > EPOCH_WORK) { work = 0; yield 'epoch reach'; }
      dep.fill(-1); dep[s0] = 0; q[0] = s0; let qh = 0, qt = 1, sum = 0, cnt = 0;
      while (qh < qt) {
        const u = q[qh++], du = dep[u] + 1;
        for (const v of adj[u]) if (dep[v] < 0) { dep[v] = du; sum += du; cnt++; q[qt++] = v; }
      }
      const cl = cnt > 0 ? (cnt / sum) * (cnt / Math.max(1, n - 1)) : .25;
      const wb = lines[s0].w >= 10 ? 1.25 : lines[s0].w >= 7 ? 1.12 : lines[s0].w <= 4 ? .82 : 1;
      integ[s0] = cl * wb; if (integ[s0] > hi) hi = integ[s0];
    }
    for (let i = 0; i < n; i++) integ[i] = clamp(integ[i] / hi, .1, 1);
    return { lines, integ };
  },

  // historical value and accessibility peaks in local plan coordinates: civic square, harbour/shore, transit station, highway gates, uptown
  peaks(P, s, o) {
    const S = P.S, c = o ? o.c : S >> 1, Re = o ? o.Re : (S >> 1) - 10, ox = P.ox, oz = P.oz;
    const pz = o && o.plaza ? o.plaza : [c, c, 24], out = [{ x: pz[0], z: pz[1], w: 1, kind: 'civic', e: 0 }];
    const add = (lx, lz, w, kind, e) => {
      lx = clamp(Math.round(lx), 8, S - 9); lz = clamp(Math.round(lz), 8, S - 9);
      if (out.some(p => Math.hypot(p.x - lx, p.z - lz) < 42)) return;
      out.push({ x: lx, z: lz, w, kind, e });
    };
    for (const sh of P.shops || []) {
      const k = sh.kind;
      if (k === 'rail' || k === 'busst') add(sh.x - ox, sh.z - oz, k === 'rail' ? .88 : .74, 'station', 2);
    }
    const T = P.L && P.L.T;
    if (T && typeof Port !== 'undefined' && Port.of) {
      const pr = Port.of(T, s); if (pr) add(pr.x - ox, pr.z - oz, .76, 'harbour', 1);
    }
    if (!out.some(p => p.kind === 'harbour')) {
      const m = P.m; let bx = -1, bz = -1, bd = 1e9;
      for (let z = 12; z < S - 12; z += 12) for (let x = 12; x < S - 12; x += 12) {
        if (m[z * S + x] !== SM.WATER) continue;
        const d = Math.hypot(x - pz[0], z - pz[1]);
        if (d > 48 && d < bd) { bd = d; bx = x; bz = z; }
      }
      if (bx >= 0) add(bx + (pz[0] - bx) * .22, bz + (pz[1] - bz) * .22, .68, 'harbour', 1);
    }
    if (P.ave) add(P.ave.x - ox, clamp((P.ave.z1 - oz) - 36, c + 48, S - 16), .72, 'gate', 1);
    if (T && typeof Roads !== 'undefined' && Roads.ok && Roads.ok(T)) {
      const into = Roads.into(T, s).slice().sort((a, b) => b.cls - a.cls);
      for (let i = 0; i < Math.min(3, into.length); i++) {
        const e = into[i], dx = e.x - ox - c, dz = e.z - oz - c, d = Math.hypot(dx, dz) || 1, r = Math.min(d, Re * .78);
        add(c + dx / d * r, c + dz / d * r, e.cls >= 3 ? .75 : .58, e.cls >= 3 ? 'station' : 'gate', e.cls >= 3 ? 2 : 1);
      }
    }
    if (s.kind === 2 && P.zones) {
      const wk = P.zones.find(z => z.role === 'work');
      if (wk) add(wk.lx, wk.lz, .78, 'uptown', 3);
    }
    return out;
  },

  // 2-pass chamfer distance transform on an M x M grid (cells of size EPOCH_G)
  chamfer(src, M, step) {
    const D = new Float32Array(M * M).fill(1e6), d2 = step * 1.4142;
    for (let i = 0; i < src.length; i++) if (src[i]) D[i] = 0;
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const k = j * M + i; let v = D[k];
      if (i > 0) v = Math.min(v, D[k - 1] + step);
      if (j > 0) { v = Math.min(v, D[k - M] + step); if (i > 0) v = Math.min(v, D[k - M - 1] + d2); if (i < M - 1) v = Math.min(v, D[k - M + 1] + d2); }
      D[k] = v;
    }
    for (let j = M - 1; j >= 0; j--) for (let i = M - 1; i >= 0; i--) {
      const k = j * M + i; let v = D[k];
      if (i < M - 1) v = Math.min(v, D[k + 1] + step);
      if (j < M - 1) { v = Math.min(v, D[k + M] + step); if (i < M - 1) v = Math.min(v, D[k + M + 1] + d2); if (i > 0) v = Math.min(v, D[k + M - 1] + d2); }
      D[k] = v;
    }
    return D;
  },

  // Dijkstra travel cost over M x M coarse grid: integrated streets carry fast transit, steep slopes slow early epochs
  travel(starts, M, costFn) { return runG(this.travelG(starts, M, costFn)); },
  *travelG(starts, M, costFn) {
    const dist = new Float64Array(M * M).fill(1e9), hk = [], hv = [];
    const push = (k, v) => {
      let i = hk.length; hk.push(k); hv.push(v);
      while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; }
      hk[i] = k; hv[i] = v;
    };
    const pop = () => {
      const top = hv[0], lk = hk.pop(), lv = hv.pop(), n = hk.length;
      if (n) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1; if (c >= n) break;
          if (c + 1 < n && hk[c + 1] < hk[c]) c++;
          if (hk[c] >= lk) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c;
        }
        hk[i] = lk; hv[i] = lv;
      }
      return top;
    };
    for (const [c, d0] of starts) if (c >= 0 && c < M * M && d0 < dist[c]) { dist[c] = d0; push(d0, c); }
    const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [-1, 1, 1.4142], [1, -1, 1.4142], [-1, -1, 1.4142]];
    let work = 0;
    while (hk.length) {
      if (++work > EPOCH_WORK >> 4) { work = 0; yield 'epoch walk'; }
      const d = hk[0], c = pop(); if (d > dist[c]) continue;
      const ci = c % M, cj = (c / M) | 0;
      for (let q = 0; q < 8; q++) {
        const ni = ci + NB[q][0], nj = cj + NB[q][1]; if (ni < 0 || nj < 0 || ni >= M || nj >= M) continue;
        const nc = nj * M + ni, nd = d + costFn(c, nc, NB[q][2] * EPOCH_G);
        if (nd < dist[nc]) { dist[nc] = nd; push(nd, nc); }
      }
    }
    return dist;
  },

  // computes P.ep in short steps: Space Syntax, biophilic amenities, 2D land value, 4D epoch rings and city peak redevelopment
  *valueG(P, s, o) {
    const G = EPOCH_G, S = P.S, M = Math.ceil(S / G), NN = M * M, m = P.m, c = o ? o.c : S >> 1, Re = o ? o.Re : (S >> 1) - 10;
    const segs = o && o.segs ? o.segs : P.sg || [], syn = yield* this.syntaxG(segs, P);
    yield 'epoch lines';
    const stMask = new Uint8Array(NN), integG = new Float32Array(NN), watSrc = new Uint8Array(NN), pkSrc = new Uint8Array(NN);
    for (let li = 0; li < syn.lines.length; li++) {
      const ln = syn.lines[li], iv = syn.integ[li];
      for (const g of ln.segs) {
        const L = Math.max(1, Math.hypot(g[2] - g[0], g[3] - g[1])), st = Math.max(1, Math.ceil(L / 6));
        for (let k = 0; k <= st; k++) {
          const ix = clamp((g[0] + (g[2] - g[0]) * k / st) / G | 0, 0, M - 1), iz = clamp((g[1] + (g[3] - g[1]) * k / st) / G | 0, 0, M - 1);
          const q = iz * M + ix; stMask[q] = ln.w >= 7 ? 2 : 1; if (iv > integG[q]) integG[q] = iv;
        }
      }
    }
    const T = P.L && P.L.T, natC = T && typeof T.natC === 'function' ? T.natC.bind(T) : null, wl = typeof WL !== 'undefined' ? WL : 0;
    const H = new Float32Array(NN), slp = new Float32Array(NN);
    for (let j = 0; j < M; j++) {
      if ((j & 7) === 7) yield 'epoch land';
      for (let i = 0; i < M; i++) {
        const k = j * M + i, lx = Math.min(S - 1, i * G + (G >> 1)), lz = Math.min(S - 1, j * G + (G >> 1)), mv = m[lz * S + lx];
        if (mv === SM.WATER) watSrc[k] = 1;
        if (mv === SM.PARK || mv === SM.PLAZA) pkSrc[k] = 1;
        const h = natC ? natC(P.ox + lx, P.oz + lz) : s.y; H[k] = h;
        if (natC && h < wl + 1) watSrc[k] = 1;
      }
    }
    for (const pk of P.parks || []) {
      const ix = clamp((pk.x - P.ox) / G | 0, 0, M - 1), iz = clamp((pk.z - P.oz) / G | 0, 0, M - 1); pkSrc[iz * M + ix] = 1;
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const a = H[j * M + Math.max(0, i - 1)], b = H[j * M + Math.min(M - 1, i + 1)], u = H[Math.max(0, j - 1) * M + i], d = H[Math.min(M - 1, j + 1) * M + i];
      slp[j * M + i] = Math.hypot(b - a, d - u) / (2 * G);
    }
    yield 'epoch slope';
    // propagate nearest-street integration along chamfer steps so parcels beside integrated avenues inherit accessibility
    const dSt = new Float32Array(NN).fill(1e6), nearI = new Float32Array(NN);
    for (let k = 0; k < NN; k++) if (stMask[k]) { dSt[k] = 0; nearI[k] = integG[k]; }
    const FW = [-1, 0, G, 0, -1, G, -1, -1, G * 1.4142, 1, -1, G * 1.4142], BW = [1, 0, G, 0, 1, G, 1, 1, G * 1.4142, -1, 1, G * 1.4142];   // (the steps of the two passes, in one list each: a list made at every cell was 30 ms of a city)
    for (let j = 0; j < M; j++) { if ((j & 63) === 63) yield 'epoch streets'; for (let i = 0; i < M; i++) {
      const k = j * M + i;
      for (let q = 0; q < 12; q += 3) {
        const di = FW[q], dj = FW[q + 1], stp = FW[q + 2], ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= M) continue;
        const nk = nj * M + ni; if (dSt[nk] + stp < dSt[k]) { dSt[k] = dSt[nk] + stp; nearI[k] = nearI[nk]; }
      }
    } }
    yield 'epoch streets';
    for (let j = M - 1; j >= 0; j--) { if ((j & 63) === 63) yield 'epoch streets'; for (let i = M - 1; i >= 0; i--) {
      const k = j * M + i;
      for (let q = 0; q < 12; q += 3) {
        const di = BW[q], dj = BW[q + 1], stp = BW[q + 2], ni = i + di, nj = j + dj; if (ni < 0 || nj >= M || ni >= M) continue;
        const nk = nj * M + ni; if (dSt[nk] + stp < dSt[k]) { dSt[k] = dSt[nk] + stp; nearI[k] = nearI[nk]; }
      }
    } }
    yield 'epoch streets';
    const hasW = watSrc.some(v => v > 0), hasP = pkSrc.some(v => v > 0);
    const dW = hasW ? this.chamfer(watSrc, M, G) : null; if (dW) yield 'epoch water';
    const dP = hasP ? this.chamfer(pkSrc, M, G) : null;
    yield 'epoch parks';

    const peaks = this.peaks(P, s, o), inv = new Float32Array(NN).fill(1), invH = new Float32Array(NN).fill(1);
    const tau = Re * .46 + 40, tauH = Re * .24 + 24;
    const tv = (a, b, l) => watSrc[b] && !stMask[b] ? 1e5 : l * (stMask[b] === 2 ? .42 : stMask[b] ? .62 : 1) * (1 + slp[b] * 2.5);
    for (let pi = 0; pi < peaks.length; pi++) {
      const p = peaks[pi], pc = clamp(p.z / G | 0, 0, M - 1) * M + clamp(p.x / G | 0, 0, M - 1);
      const dist = yield* this.travelG([[pc, 0]], M, tv);
      yield 'epoch walked';
      for (let k = 0; k < NN; k++) {
        const dh = Math.hypot((k % M + .5) * G - p.x, ((k / M | 0) + .5) * G - p.z);
        inv[k] *= 1 - p.w * .88 * Math.exp(-dist[k] / tau);
        invH[k] *= 1 - p.w * .9 * Math.exp(-(dist[k] * .55 + dh * .45) / tauH);
      }
      yield 'epoch peak';
    }
    // 4D growth distance from Founding Core: roads and gentle shore pull early epochs; steep contour slopes wait for later epochs
    const coreP = peaks[0], cc = clamp(coreP.z / G | 0, 0, M - 1) * M + clamp(coreP.x / G | 0, 0, M - 1), slK = s.kind === 2 ? 4.5 : .9;
    const gDist = yield* this.travelG([[cc, 0]], M, (a, b, l) => {
      if (watSrc[b] && !stMask[b]) return 1e5;
      const amenity = dW ? 1 - .18 * Math.exp(-dW[b] / 140) : 1;
      return l * (stMask[b] === 2 ? .68 : stMask[b] ? .82 : 1.12) * (1 + slp[b] * slK) * amenity;
    });
    yield 'epoch growth';

    const eMax = s.kind === 2 ? 4 : 2, V = new Float32Array(NN), Vh = new Float32Array(NN), E = new Uint8Array(NN), red = new Uint8Array(NN);
    const r0 = Re * .24, r1 = Re * .63, r2 = Re * .53, r3 = Re * .66, coreKeep = Re * .22;
    const cand = [];
    for (let k = 0; k < NN; k++) {
      const lx = (k % M + .5) * G, lz = ((k / M | 0) + .5) * G;
      const gd = gDist[k], e0 = eMax === 2 ? (gd < r0 ? 0 : gd < r1 ? 1 : 2) : (gd < r0 ? 0 : gd < Re * .38 ? 1 : gd < r2 ? 2 : gd < r3 ? 3 : 4);
      E[k] = e0;
      const bio = (dW ? .16 * Math.exp(-dW[k] / 130) : 0) + (dP ? .14 * Math.exp(-dP[k] / 95) : 0);
      const ax = dSt[k] < 64 ? .18 * nearI[k] * Math.exp(-dSt[k] / 42) : 0;
      const view = e0 >= 3 ? .06 * clamp((H[k] - s.y) / 18, 0, 1) : 0;
      const v = clamp((1 - inv[k]) * .76 + bio + ax + view, 0, 1);
      const vh = clamp((1 - invH[k]) * .82 + ax * .85 + bio * .45, 0, 1);
      V[k] = v; Vh[k] = vh;
      // Weber 2009 / grow.lib.mjs redevelopment: high-value non-core city parcels outgrow early stock; core round market is kept
      if (s.kind === 2 && !watSrc[k] && Math.hypot(lx - c, lz - c) < Re * .88) {
        const dc = Math.hypot(lx - coreP.x, lz - coreP.z);
        if (dc >= coreKeep && dSt[k] <= 44 && vh >= .56) cand.push([vh + nearI[k] * .2 + (hash2(k % M, k / M | 0, s.seed ^ 0x51e) - .5) * .06, k]);
      }
    }
    if (cand.length) {
      cand.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
      const lim = Math.min(cand.length, Math.max(6, Math.floor(cand.length * .28)));
      for (let i = 0; i < lim; i++) red[cand[i][1]] = 1;
    }
    const ep = P.ep = { M, G, S, c, Re, eMax, V, Vh, E, red, nearI, dSt, slp, H, peaks, integ: syn.integ };
    return ep;
  },

  // builds P.ep synchronously when asked outside Settle.planG
  value(P, s) {
    if (P.ep) return P.ep;
    const st = s || P.s || { kind: 1, seed: 1, y: P.y || 70 };
    return runG(this.valueG(P, st, { c: P.S >> 1, Re: (P.S >> 1) - 10, segs: P.sg || [] }));
  },

  // full step-budgeted hook inside Settle.planG: computes 4D fields and lays open biophilic greenway pocket parks on Epoch 3-4 slopes
  *planG(P, s, o) {
    const ep = yield* this.valueG(P, s, o);
    const pre = s.style === 'adobe' || s.style === 'rustic' || s.style === 'tropic' || s.style === 'nordic';
    if (s.kind === 2 && !pre && o && o.PX && !o.PX.st.stilt && o.cnt && o.free) {
      const { c, Rb, PX, cnt, free } = o, A = PX.A, S = P.S, m = P.m, ox = P.ox, oz = P.oz;
      const rnd = RNG((s.seed ^ 0x34e90c) >>> 0), M = ep.M, G = ep.G, snow = s.b === 1;
      let made = 0;
      for (let t = 0; t < 36 && made < 2; t++) {
        const a = rnd() * TAU, rr = rnd.range(.58, .84) * Rb, w = rnd.int(26, 38), d = rnd.int(26, 38);
        const x0 = Math.round(c + Math.cos(a) * rr - w / 2), z0 = Math.round(c + Math.sin(a) * rr - d / 2);
        const ck = clamp((z0 + (d >> 1)) / G | 0, 0, M - 1) * M + clamp((x0 + (w >> 1)) / G | 0, 0, M - 1);
        if (P.zones && P.zones.some(z => Math.hypot(x0 + (w >> 1) - z.lx, z0 + (d >> 1) - z.lz) < 70)) continue;
        if (ep.E[ck] < 3 || cnt(x0 - 2, z0 - 2, x0 + w + 1, z0 + d + 1) || !free(x0 - 2, z0 - 2, x0 + w + 1, z0 + d + 1)) continue;
        // open walkable biophilic pocket greenway: garden lawn (SM.YARD so surrounding lots still face their streets), shade trees & bench
        for (let zz = z0; zz < z0 + d; zz++) for (let xx = x0; xx < x0 + w; xx++) if (m[zz * S + xx] === 0) m[zz * S + xx] = SM.YARD;
        const mx = x0 + (w >> 1), mz = z0 + (d >> 1);
        if (A && A.bench) A.bench(ox + mx, oz + mz - 3, true, -1);
        if (!snow && A && A.K && A.K.tree) { A.K.tree(ox + x0 + 5, oz + z0 + 5, rnd.int(14, 20)); A.K.tree(ox + x0 + w - 6, oz + z0 + d - 6, rnd.int(14, 20)); }
        P.parks.push({ x: ox + mx, z: oz + mz, w, d, sp: 1 });
        made++;
      }
    }
    yield 'epoch';
    return ep;
  },

  // bilinear sample of a coarse M x M array at world coordinates (x, z)
  sample(ep, F, x, z, ox, oz) {
    const fx = clamp((x - ox) / ep.G - .5, 0, ep.M - 1.001), fz = clamp((z - oz) / ep.G - .5, 0, ep.M - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * ep.M + i;
    return (F[k] * (1 - u) + F[k + 1] * u) * (1 - v) + (F[k + ep.M] * (1 - u) + F[k + ep.M + 1] * u) * v;
  },

  // deterministic land value in [0, 1] at world coordinates (x, z)
  valueAt(P, x, z) {
    const ep = P.ep || this.value(P, P.s);
    return this.sample(ep, ep.V, x, z, P.ox, P.oz);
  },

  // historical morphological epoch (0..4) at world coordinates (x, z), including Epoch 4 redevelopment peaks
  epochOf(P, x, z) {
    const ep = P.ep || this.value(P, P.s);
    const i = clamp(((x - P.ox) / ep.G) | 0, 0, ep.M - 1), j = clamp(((z - P.oz) / ep.G) | 0, 0, ep.M - 1), k = j * ep.M + i;
    return ep.red[k] ? 4 : ep.E[k];
  },

  // architect height/density band (0 tall peak/core, 1 boulevard mixed-use, 2 garden suburb) driven by land value & Space Syntax
  band(P, zn, x, z) {
    const ep = P.ep; if (!ep) return zn ? Urban.band(zn, 1) : 1;
    if (P.urb && P.urb.old) {
      const t = Math.hypot(x - P.ox - ep.c, z - P.oz - ep.c) / ep.Re, z0 = ep.eMax <= 2 ? (t < .3 ? 0 : t < .66 ? 1 : 2) : (t < .38 ? 0 : t < .72 ? 1 : 2);
      return zn ? Urban.band(zn, z0) : z0;
    }
    const i = clamp(((x - P.ox) / ep.G) | 0, 0, ep.M - 1), j = clamp(((z - P.oz) / ep.G) | 0, 0, ep.M - 1), k = j * ep.M + i;
    const vh = this.sample(ep, ep.Vh, x, z, P.ox, P.oz), v = this.sample(ep, ep.V, x, z, P.ox, P.oz), iv = ep.nearI[k], e = ep.red[k] ? 4 : ep.E[k];
    const role = zn ? zn.role : 'res', nearZ = zn && Math.hypot(x - zn.x, z - zn.z) < 50;
    if (ep.eMax <= 2) { const z0 = e === 0 ? 0 : e === 1 || nearZ ? 1 : 2; return zn ? Urban.band(zn, z0) : z0; }
    const z0 = e === 0 ? 0 : e <= 2 || nearZ || (v >= .58 && iv >= .78) ? 1 : 2;
    if (ep.red[k] && (role === 'core' || role === 'work')) return 0;
    return zn ? Urban.band(zn, z0) : z0;
  },

  // modulates ground-floor commercial probability along Space Syntax integrated boulevards while keeping garden suburbs calm
  shopBoost(P, x, z, baseP) {
    const ep = P.ep; if (!ep || ep.eMax <= 2 || baseP <= 0 || baseP >= 1 || P.urb && P.urb.old) return baseP;
    const i = clamp(((x - P.ox) / ep.G) | 0, 0, ep.M - 1), j = clamp(((z - P.oz) / ep.G) | 0, 0, ep.M - 1), k = j * ep.M + i;
    const iv = ep.nearI[k], e = ep.E[k];
    if (iv >= .68 && e <= 2) return clamp(baseP * 1.35, 0, .92);
    if (e >= 4 && !ep.red[k] && iv < .45) return baseP * .55;
    return baseP;
  },

  // redevelops high-value city peak parcels into Dwell-safe stepped biophilic vertical-forest towers with cascading green terraces
  tower(P, s, A, r0, q, z, rnd) {
    const ep = P.ep; if (!ep || s.kind !== 2 || z !== 0 || s.style === 'adobe' || s.style === 'nordic') return false;
    const wx = P.ox + ((r0.x0 + r0.x1) >> 1), wz = P.oz + ((r0.z0 + r0.z1) >> 1);
    const i = clamp(((wx - P.ox) / ep.G) | 0, 0, ep.M - 1), j = clamp(((wz - P.oz) / ep.G) | 0, 0, ep.M - 1), k = j * ep.M + i;
    if (!ep.red[k]) return false;
    const vh = this.sample(ep, ep.Vh, wx, wz, P.ox, P.oz);
    if (vh < .56 || hash2(r0.x0, r0.z0, s.seed ^ 0x4d09) > .55) return false;
    const K = A.K, H = A.H, dir = r0.dir, r = H.W(r0), f = K.fm(r, dir);
    const minW = K.lotW || 32, minD = K.lotDs || K.lotD || 40, pad = q.g >= 2 ? 0 : 2;
    if (f.len < minW + 6 + 2 * pad || f.dep < minD + 8 + pad) return false;
    const fh = H.st.fh, topF = Math.max(6, Math.floor(H.LIM / fh) - 3);
    const F = clamp(Math.round(7 + vh * 11 + rnd.int(-1, 2)), 7, Math.min(18, topF));
    const podN = Math.min(2, F - 4), wl = rnd.pick(K.TH.walls), w2 = rnd.pick(K.TH.tr), ac = rnd.pick(K.TH.ac), gl = rnd.pick(P.I.tints);
    const sk = (!P.zone || Urban.shopP(P, .75) > .2) ? Venue.pick(P, s, rnd) : '';
    const faKey = Object.keys(H.st.A.fa)[0], prc = f.rc(pad, 0, f.len - 1 - pad, f.dep - 1 - pad);
    if (pad) {
      for (let zz = r0.z0; zz <= r0.z1; zz++) for (let xx = r0.x0; xx <= r0.x1; xx++) P.m[zz * P.S + xx] = SM.YARD;
      for (let zz = prc[1] - P.oz; zz <= prc[3] - P.oz; zz++) for (let xx = prc[0] - P.ox; xx <= prc[2] - P.ox; xx++) P.m[zz * P.S + xx] = SM.BLD;
    }
    const pod = K.mass(prc, dir, { n: podN, fa: faKey, roof: 'flat', par: 2, sk, wl, w2, ac, gl, aw: 0 });
    const bd = H.build(pod.vols);
    if (sk) { const sh = A.shop(bd, pod.G, dir, sk); P.homes.push(bd.hm = { x: sh.x + .5, z: sh.z + .5, b: bd }); }
    else { const d = H.front(pod.G, dir, H.flen(pod.G, dir) >> 1, 1); P.homes.push(bd.hm = { x: d[0] + .5, z: d[1] + .5, b: bd }); }

    const lim = Math.min(f.len - 2 * pad - minW - 4, f.dep - pad - minD - 4);
    // (HOIST_GW: the shaft of a tower keeps the width of its stairs and of the lift beside them, 49_dwell.js: it steps back less, or not at all)
    const HO = ((P.L && P.L.T || 0).gw | 0) >= HOIST_GW, wid = f.len - 2 * pad, SW = minW - 4 + HOIST.W;
    const ins1 = HO ? (lim >= 8 && wid - 8 >= SW ? 4 : wid - 4 >= SW ? 2 : 0) : lim >= 8 ? 4 : 2, rem = F - podN;
    const has2 = rem >= 6 && lim >= (ins1 + 2) * 2 && (!HO || wid - 2 * (ins1 + 2) >= SW);
    const n1 = has2 ? Math.max(3, rem - rnd.int(2, 4)) : rem, n2 = rem - n1;
    const r1 = f.rc(pad + ins1, ins1, f.len - 1 - pad - ins1, f.dep - 1 - pad - ins1);
    const vs = [], m1 = K.mass(r1, dir, { up: 1, y0: podN * fh, n: n1, fa: faKey, roof: 'flat', par: 2, wl, w2, ac, gl });
    for (const v of m1.vols) { v.f0 = (v.f0 | 0) + podN; v.nf = F; v.door = -1; }
    vs.push(...m1.vols);
    const leaf = P.I.leaf || P.I.veg, dark = P.I.dark;
    const greenLedge = (o0, ty) => {
      const [x0, z0, x1, z1] = o0;
      H.box(x0, ty + 1, z0, x1, ty + 2, z0, dark); H.box(x0, ty + 1, z1, x1, ty + 2, z1, dark);
      H.box(x0, ty + 1, z0, x0, ty + 2, z1, dark); H.box(x1, ty + 1, z0, x1, ty + 2, z1, dark);
      if (x1 - x0 > 4 && z1 - z0 > 4) {
        H.box(x0 + 1, ty + 1, z0 + 1, x1 - 1, ty + 2, z0 + 1, leaf, 1); H.box(x0 + 1, ty + 1, z1 - 1, x1 - 1, ty + 2, z1 - 1, leaf, 1);
        H.box(x0 + 1, ty + 1, z0 + 2, x0 + 1, ty + 2, z1 - 2, leaf, 1); H.box(x1 - 1, ty + 1, z0 + 2, x1 - 1, ty + 2, z1 - 2, leaf, 1);
      }
      for (let xx = x0 + 3; xx <= x1 - 3; xx += 6) { H.box(xx, ty - 1, z0, xx + 1, ty + 1, z0, leaf); H.box(xx, ty - 1, z1, xx + 1, ty + 1, z1, leaf); }
      for (let zz = z0 + 3; zz <= z1 - 3; zz += 6) { H.box(x0, ty - 1, zz, x0, ty + 1, zz + 1, leaf); H.box(x1, ty - 1, zz, x1, ty + 1, zz + 1, leaf); }
    };
    greenLedge(prc, podN * fh);
    let topR = r1;
    if (n2 > 0) {
      const ins2 = ins1 + 2, r2 = f.rc(pad + ins2, ins2, f.len - 1 - pad - ins2, f.dep - 1 - pad - ins2);
      const m2 = K.mass(r2, dir, { up: 1, y0: (podN + n1) * fh, n: n2, fa: faKey, roof: 'flat', par: 2, wl, w2, ac, gl });
      for (const v of m2.vols) { v.f0 = (v.f0 | 0) + podN + n1; v.nf = F; v.door = -1; }
      vs.push(...m2.vols);
      greenLedge(topR, (podN + n1) * fh);
      topR = r2;
    }
    H.build(vs);
    const ty = F * fh, cx = (topR[0] + topR[2]) >> 1, cz = (topR[1] + topR[3]) >> 1;
    if (topR[2] - topR[0] > 8 && topR[3] - topR[1] > 8) {
      H.box(topR[0] + 2, ty + 1, topR[1] + 2, topR[2] - 2, ty + 2, topR[1] + 2, leaf, 1);
      H.box(topR[0] + 2, ty + 1, topR[3] - 2, topR[2] - 2, ty + 2, topR[3] - 2, leaf, 1);
    }
    H.box(cx - 2, ty, cz - 2, cx + 2, ty + 4, cz + 2, dark, 1);
    return true;
  },
};

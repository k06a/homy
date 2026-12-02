// Town growth prototype (review only, not wired into the game).
//
// A town is grown over epochs on a test terrain patch. Every epoch is a pure function
// step(prev) -> next of (seed, epoch, previous state): no Math.random, no traversal-order dice.
//
// Built on published work (see docs in the PR / report):
//  - Weber, Mueller, Wonka, Gross 2009, "Interactive Geometric Simulation of 4D Cities": growth by time steps,
//    streets first, then land use / parcels / buildings re-derived from the new state.
//  - Chen, Esch, Wonka, Mueller, Zhang 2008, "Interactive Procedural Street Modeling": streets are hyperstreamlines of
//    a tensor field blended from basis fields (grid, radial, heightfield contours, shore).
//  - Vanegas, Kelly, Weber, Halatsch, Aliaga, Mueller 2012, "Procedural Generation of Parcels in Urban Modeling":
//    oriented-bounding-box splits of a block, lots must keep street frontage, lots without access become open space.
//  - Waddell 2002 (UrbanSim) and Vanegas et al. 2009 ("Interactive Design of Urban Spaces using Geometrical and
//    Behavioral Modeling"): land value from accessibility and amenities drives density and height.
//  - Hillier & Hanson 1984 (space syntax): integration of the axial graph picks main and shopping streets.
//  - Christaller 1933 (K=4) / Zipf: the rank of a place = how many epochs it lives through.
//  - Boeing 2019, "Urban spatial order": street-network indicators used to compare with real cities.

export const N = 1024, CELL = 3, M = 256, CC = 12, W = N * CELL, K = CC / CELL;

// ---------------------------------------------------------------- hashing / noise
export function hash(seed, a, b = 0, c = 0) {
  let h = (seed | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (a | 0), 0x85ebca6b); h ^= h >>> 13;
  h = Math.imul(h ^ (b | 0), 0xc2b2ae35); h ^= h >>> 16;
  h = Math.imul(h ^ (c | 0), 0x27d4eb2f); h ^= h >>> 15;
  h = Math.imul(h, 0x165667b1); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
const sm = t => t * t * (3 - 2 * t);
function vnoise(seed, x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = sm(x - i), v = sm(z - j);
  const a = hash(seed, i, j), b = hash(seed, i + 1, j), c = hash(seed, i, j + 1), d = hash(seed, i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(seed, x, z, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let o = 0; o < oct; o++) { s += a * vnoise(seed + o * 101, x * f, z * f); a *= 0.5; f *= 2; }
  return s / (1 - Math.pow(0.5, oct));
}
const gauss = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------------------------------------------------------------- test terrains
function meander(seed, from, to, amp, n = 48) {
  const pts = [], dx = to[0] - from[0], dz = to[1] - from[1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L;
  for (let i = 0; i <= n; i++) {
    const t = i / n, o = (fbm(seed, t * 3.1, 7.7, 3) - 0.5) * 2 * amp * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.08));
    pts.push([from[0] + dx * t + nx * o, from[1] + dz * t + nz * o]);
  }
  return pts;
}
export const TERRAINS = {
  mouth: seed => {
    const river = { pts: meander(seed + 1, [1250, -60], [1380, 2480], 230), w0: 46, w1: 120 };
    const shore = x => 2380 + 110 * Math.sin(x / 520 + 1) + 60 * (fbm(seed + 2, x / 400, 0) - 0.5);
    return { title: 'River mouth with a hill', rivers: [river],
      h0: (x, z) => (shore(x) - z) * 0.011 + 78 * gauss(x, z, 2080, 1560, 330) + 26 * gauss(x, z, 620, 900, 420)
        + (fbm(seed + 3, x / 300, z / 300) - 0.5) * 7 };
  },
  plain: seed => ({ title: 'Flat plain', rivers: [],
    h0: (x, z) => 12 + (fbm(seed + 3, x / 500, z / 500) - 0.5) * 7 + (x + z) * 0.0006 }),
  peninsula: seed => {
    const hills = [[1080, 1250, 96, 290], [1830, 1020, 78, 250], [1500, 1960, 112, 360], [2140, 2080, 70, 250],
      [960, 2260, 64, 260], [1560, 820, 44, 200]];
    return { title: 'Peninsula with steep hills', rivers: [],
      h0: (x, z) => {
        const hw = 1130 + 70 * Math.sin(z / 330) + 130 * (fbm(seed + 2, z / 500, x / 900) - 0.5);
        const tip = 330 + 90 * (fbm(seed + 4, x / 400, 0) - 0.5);
        const ax = Math.abs(x - 1536);
        // signed distance to a rounded-tip peninsula that leaves the map to the south
        const zc = tip + hw;
        const d = z > zc ? hw - ax : hw - Math.hypot(ax, z - zc);
        let hh = 0; for (const [cx, cz, a, r] of hills) hh += a * gauss(x, z, cx, cz, r);
        return d < 0 ? d * 0.05 : Math.min(d * 0.035, 9) + hh * sm(clamp(d / 260, 0, 1))
          + (fbm(seed + 3, x / 260, z / 260) - 0.5) * 6 * sm(clamp(d / 120, 0, 1));
      } };
  },
  valley: seed => {
    const river = { pts: meander(seed + 1, [-60, 1560], [3140, 1500], 170), w0: 40, w1: 56 };
    return { title: 'Valley between ridges', rivers: [river],
      h0: (x, z) => {
        const zc = 1530 + 120 * Math.sin(x / 700 + 0.6);
        const d = Math.max(0, Math.abs(z - zc) - 300);
        const side = Math.pow(d, 1.32) * 0.019;
        return 5 + side * (0.75 + 0.6 * fbm(seed + 5, x / 420, z / 900)) + (fbm(seed + 3, x / 300, z / 300) - 0.5) * 5;
      } };
  },
  coast: seed => {
    const creek = { pts: meander(seed + 1, [3130, 1050], [1010, 1620], 150), w0: 12, w1: 30 };
    const shore = z => 760 + 290 * gauss(0, z, 0, 1560, 430) - 190 * gauss(0, z, 0, 2500, 380)
      + 70 * (fbm(seed + 2, z / 380, 0) - 0.5);
    return { title: 'Sea coast with a bay', rivers: [creek],
      h0: (x, z) => {
        const d = x - shore(z);
        return d < 0 ? d * 0.03 : Math.min(d * 0.016, 30) + 62 * gauss(x, z, 1500, 780, 330) + 48 * gauss(x, z, 2400, 2250, 430)
          + 36 * gauss(x, z, 1120, 2520, 260) + (fbm(seed + 3, x / 300, z / 300) - 0.5) * 6 * sm(clamp(d / 150, 0, 1));
      } };
  },
};

// ---------------------------------------------------------------- epochs (the only tuning table)
// area: built-up hectares at the end of the epoch; lot: [width, depth] m (the minimum parcel is half of it);
// level: metres of cut/fill a builder of that time would do; grade: steepest street; slope: steepest lot;
// speed: cost of a metre on a road against open ground (the lower, the longer the rays along roads);
// field: weights of the tensor basis fields.
export const EPOCHS = [
  { name: 'Founding', year: 1300, area: 8, lot: [7, 24], sep: [50, 64], w: 6, level: 4, grade: 0.09, slope: 0.12, speed: 0.75,
    cap: 3, front: 0, side: 0, maxLen: 420, f: { terr: 1, shore: 1.3, rad: 0.9, road: 1.3, grid: 0.15, wig: 0.35 } },
  { name: 'Trade town', year: 1650, area: 22, lot: [9, 27], sep: [58, 84], w: 8, level: 3, grade: 0.1, slope: 0.14, speed: 0.6,
    cap: 4, front: 0, side: 0, maxLen: 700, f: { terr: 1, shore: 1.2, rad: 0.3, road: 1.5, grid: 0.3, wig: 0.2 } },
  { name: 'Railway age', year: 1870, area: 56, lot: [9, 30], sep: [66, 126], w: 12, level: 1.5, grade: 0.14, slope: 0.2, speed: 0.42,
    cap: 6, front: 0, side: 0, maxLen: 2500, f: { terr: 0.3, shore: 0.3, rad: 0, road: 0, grid: 1, wig: 0 } },
  { name: 'Planned grid', year: 1920, area: 125, lot: [8, 30], sep: [84, 150], w: 15, level: 0, grade: 0.33, slope: 0.4, speed: 0.3,
    cap: 14, front: 1, side: 0, maxLen: 4000, f: { terr: 0, shore: 0, rad: 0, road: 0, grid: 1, wig: 0 } },
  { name: 'Car suburbs', year: 1980, area: 250, lot: [20, 34], sep: [84, 230], w: 10, level: 0, grade: 0.15, slope: 0.25, speed: 0.14,
    cap: 45, front: 2, side: 1, maxLen: 520, f: { terr: 1.2, shore: 0.5, rad: 0, road: 0.5, grid: 0.5, wig: 0.5 } },
];
const GS = [0.06, 0.07, 0.1, 0.6, 0.14];
export const USE = { res: 1, com: 2, ind: 3, civic: 4, yard: 5 };
export const CLS = { lane: 1, street: 2, main: 3, art: 4, ave: 5, sq: 6, rail: 7 };

// ---------------------------------------------------------------- small tools
class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(k, v) {
    const K_ = this.k, V = this.v; let i = K_.length; K_.push(k); V.push(v);
    while (i > 0) { const p = (i - 1) >> 1; if (K_[p] <= k) break; K_[i] = K_[p]; V[i] = V[p]; i = p; }
    K_[i] = k; V[i] = v;
  }
  pop() {
    const K_ = this.k, V = this.v, top = V[0], k = K_.pop(), v = V.pop(), n = K_.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1; if (c >= n) break;
        if (c + 1 < n && K_[c + 1] < K_[c]) c++;
        if (K_[c] >= k) break; K_[i] = K_[c]; V[i] = V[c]; i = c;
      }
      K_[i] = k; V[i] = v;
    }
    return top;
  }
  peekKey() { return this.k[0]; }
}
const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, -1, Math.SQRT2]];
// Dijkstra over the coarse grid. cost(from, to, len) -> metres-equivalent or Infinity.
function dijk(src, cost, want) {
  const dist = new Float64Array(M * M).fill(Infinity), prev = new Int32Array(M * M).fill(-1), hp = new Heap();
  for (const s of src) { dist[s] = 0; hp.push(0, s); }
  while (hp.size) {
    const d = hp.peekKey(), c = hp.pop(); if (d > dist[c]) continue;
    if (want && want(c, d)) break;
    const ci = c % M, cj = (c / M) | 0;
    for (const [di, dj, l] of NB) {
      const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= M || nj >= M) continue;
      const n = nj * M + ni, w = cost(c, n, l * CC); if (!(w < Infinity)) continue;
      const nd = d + w; if (nd < dist[n]) { dist[n] = nd; prev[n] = c; hp.push(nd, n); }
    }
  }
  return { dist, prev };
}
function chaikin(p, it = 2) {
  for (let k = 0; k < it; k++) {
    const q = [p[0]];
    for (let i = 0; i + 1 < p.length; i++) {
      const a = p[i], b = p[i + 1];
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    q.push(p[p.length - 1]); p = q;
  }
  return p;
}
function resample(p, step = CELL) {
  const out = [p[0][0], p[0][1]]; let need = step;
  for (let i = 0; i + 1 < p.length; i++) {
    let ax = p[i][0], az = p[i][1]; const bx = p[i + 1][0], bz = p[i + 1][1];
    let L = Math.hypot(bx - ax, bz - az);
    while (L >= need) { const t = need / L; ax += (bx - ax) * t; az += (bz - az) * t; out.push(ax, az); L -= need; need = step; }
    need -= L;
  }
  return Float32Array.from(out);
}
const plen = pts => (pts.length / 2 - 1) * CELL;

// ---------------------------------------------------------------- terrain raster
const TCACHE = new Map();
export function terrain(name, seed) {
  const key = name + ':' + seed; if (TCACHE.has(key)) return TCACHE.get(key);
  const T = TERRAINS[name](seed), H0 = new Float32Array(M * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) H0[j * M + i] = T.h0((i + 0.5) * CC, (j + 0.5) * CC);
  // fine water: 0 land, 1 sea, 2 river
  const water = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (T.h0((i + 0.5) * CELL, (j + 0.5) * CELL) < 0) water[j * N + i] = 1;
  for (const r of T.rivers) {
    const n = r.pts.length;
    for (let s = 0; s + 1 < n; s++) {
      const [ax, az] = r.pts[s], [bx, bz] = r.pts[s + 1], hw = (r.w0 + (r.w1 - r.w0) * (s / n)) / 2;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - hw) / CELL)), i1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx) + hw) / CELL));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - hw) / CELL)), j1 = Math.min(N - 1, Math.ceil((Math.max(az, bz) + hw) / CELL));
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL, t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1);
        if (Math.hypot(x - ax - dx * t, z - az - dz * t) < hw && !water[j * N + i]) water[j * N + i] = 2;
      }
    }
  }
  const wC = new Uint8Array(M * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    let sea = 0, riv = 0;
    for (let b = 0; b < K; b++) for (let a = 0; a < K; a++) { const w = water[(j * K + b) * N + i * K + a]; if (w === 1) sea++; else if (w === 2) riv++; }
    wC[j * M + i] = sea + riv >= 4 ? (sea >= riv ? 1 : 2) : 0;
  }
  // distance to water (m), coarse, exact enough: Dijkstra from water cells
  const src = []; for (let c = 0; c < M * M; c++) if (wC[c]) src.push(c);
  const dW = src.length ? dijk(src, (a, b, l) => l).dist : new Float64Array(M * M).fill(1e6);
  const dSea = (() => { const s = []; for (let c = 0; c < M * M; c++) if (wC[c] === 1) s.push(c); return s.length ? dijk(s, (a, b, l) => l).dist : new Float64Array(M * M).fill(1e6); })();
  const out = { name, seed, title: T.title, H0, water, wC, dW, dSea, hasWater: src.length > 0 };
  TCACHE.set(key, out); return out;
}
export function bil(F, x, z) {
  const fx = clamp(x / CC - 0.5, 0, M - 1.001), fz = clamp(z / CC - 0.5, 0, M - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, c = j * M + i;
  return F[c] * (1 - u) * (1 - v) + F[c + 1] * u * (1 - v) + F[c + M] * (1 - u) * v + F[c + M + 1] * u * v;
}
function slopeOf(H) {
  const S = new Float32Array(M * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const a = H[j * M + Math.max(0, i - 1)], b = H[j * M + Math.min(M - 1, i + 1)], c = H[Math.max(0, j - 1) * M + i], d = H[Math.min(M - 1, j + 1) * M + i];
    S[j * M + i] = Math.hypot(b - a, d - c) / (2 * CC);
  }
  return S;
}
const cOf = (x, z) => clamp((z / CC) | 0, 0, M - 1) * M + clamp((x / CC) | 0, 0, M - 1);
const fOf = (x, z) => clamp((z / CELL) | 0, 0, N - 1) * N + clamp((x / CELL) | 0, 0, N - 1);

// ---------------------------------------------------------------- state
export function init(name, seed) {
  const T = terrain(name, seed);
  return { name, seed, epoch: -1, T, H: T.H0.slice(), urban: new Uint8Array(M * M), rural: new Uint8Array(M * M),
    streets: [], rail: null, station: null, centre: null, peaks: [], parcel: new Int32Array(N * N), pinfo: [],
    bh: new Uint8Array(N * N), be: new Uint8Array(N * N), log: [] };
}
function clone(s) {
  return { ...s, H: s.H.slice(), urban: s.urban.slice(), rural: s.rural.slice(), streets: s.streets.map(o => ({ ...o })),
    peaks: s.peaks.map(o => ({ ...o })), parcel: s.parcel.slice(), pinfo: s.pinfo.map(o => ({ ...o })), bh: s.bh.slice(), be: s.be.slice(),
    log: [] };
}

// coarse road flags from the street list: fast[c] = 1 where a through road runs, any[c] where any street runs
function roadsCoarse(S) {
  const fast = new Uint8Array(M * M), any = new Uint8Array(M * M);
  for (const st of S.streets) for (let i = 0; i < st.pts.length; i += 2) {
    const c = cOf(st.pts[i], st.pts[i + 1]); any[c] = 1; if (st.cls >= CLS.main) fast[c] = 1;
  }
  const rail = new Uint8Array(M * M);
  if (S.rail) for (const r of S.rail) for (let i = 0; i < r.length; i += 2) rail[cOf(r[i], r[i + 1])] = 1;
  return { fast, any, rail };
}
// travel cost of the time: roads are faster than open ground, slopes slow, water only over a bridge
function travel(S, e, R) {
  const P = EPOCHS[e], H = S.H, wC = S.T.wC;
  return (a, b, l) => {
    if (wC[b] && !R.any[b]) return Infinity;
    const g = Math.abs(H[b] - H[a]) / l;
    const f = R.fast[b] ? P.speed : R.any[b] ? Math.min(1, P.speed * 1.8) : 1;
    // what a slope costs depends on the time: carts avoid it, cable cars and trams of the planned-grid epoch do not care
    const gs = GS[e];
    return l * f * (1 + (g / gs) * (g / gs)) * (R.rail[b] && !R.any[b] ? 6 : 1);
  };
}

// ---------------------------------------------------------------- epoch 0: site and roads out
function found(S) {
  const T = S.T, Sl = slopeOf(S.H); let best = -1, bs = -1e9;
  for (let j = 24; j < M - 24; j++) for (let i = 24; i < M - 24; i++) {
    const c = j * M + i; if (T.wC[c] || Sl[c] > 0.06) continue;
    let rough = 0; for (let b = -6; b <= 6; b += 3) for (let a = -6; a <= 6; a += 3) rough += Sl[c + b * M + a] + (T.wC[c + b * M + a] ? 0.02 : 0);
    const x = (i + 0.5) * CC, z = (j + 0.5) * CC, dw = T.dW[c];
    let sc = -rough / 25 * 6 - Math.hypot(x - W / 2, z - W / 2) / 1400;
    if (T.hasWater) sc += -Math.abs(dw - 70) / 260 + (T.dSea[c] < 320 ? 0.35 : 0) + (dw < 200 && T.dSea[c] > dw + 1 ? 0.3 : 0);
    if (sc > bs) { bs = sc; best = c; }
  }
  S.centre = { x: (best % M + 0.5) * CC, z: (((best / M) | 0) + 0.5) * CC };
  S.peaks.push({ x: S.centre.x, z: S.centre.z, w: 1, kind: 'market', e: 0 });
  // roads to the neighbours: one exit per land side of the patch, least-cost over slope with dear bridges
  const exits = [];
  for (let side = 0; side < 4; side++) {
    const land = [];
    for (let t = 28; t < M - 28; t++) {
      const c = side === 0 ? t : side === 1 ? t * M + M - 1 : side === 2 ? (M - 1) * M + t : t * M;
      if (!T.wC[c] && Sl[c] < 0.3) land.push(c);
    }
    if (land.length > 30) {
      // the flattest stretch of the side, by a hashed start, so the exit is a pass and not a peak
      let pick = land[(hash(S.seed, 11, side) * land.length) | 0], ph = 1e9;
      for (let k = 0; k < 9; k++) { const c = land[(hash(S.seed, 12, side, k) * land.length) | 0]; if (S.H[c] < ph) { ph = S.H[c]; pick = c; } }
      exits.push(pick);
    }
  }
  const taken = new Uint8Array(M * M); taken[best] = 1;
  const H = S.H, wC = T.wC;
  const { dist, prev } = dijk([best], (a, b, l) => {
    if (wC[b] === 1) return Infinity;
    const g = Math.abs(H[b] - H[a]) / l;
    return l * (1 + (g / 0.05) * (g / 0.05)) * (wC[b] === 2 ? 14 : 1);
  });
  exits.sort((a, b) => dist[a] - dist[b]);
  let n = 0;
  for (const ex of exits) {
    if (!(dist[ex] < Infinity)) continue;
    const path = []; let c = ex;
    while (c >= 0) { path.push(c); if (taken[c]) break; c = prev[c]; }
    if (path.length < 8) continue;
    for (const q of path) taken[q] = 1;
    const pl = path.filter((_, k) => k % 3 === 0 || k === path.length - 1).map(q => [(q % M + 0.5) * CC, (((q / M) | 0) + 0.5) * CC]);
    S.streets.push({ pts: resample(chaikin(pl, 3)), cls: CLS.art, w: 8, e: 0, fam: 2, id: S.streets.length });
    n++;
  }
  S.log.push(`founded at ${S.centre.x | 0},${S.centre.z | 0}; ${n} roads out`);
}

// ---------------------------------------------------------------- growth: who gets built this epoch
function grow(S, e) {
  const P = EPOCHS[e], T = S.T, R = roadsCoarse(S), Sl = slopeOf(S.H), src = [];
  for (let c = 0; c < M * M; c++) if (S.urban[c]) src.push(c);
  if (!src.length) src.push(cOf(S.centre.x, S.centre.z));
  let have = src.length; const target = P.area * 1e4 / (CC * CC);
  const ok = c => !T.wC[c] && !S.urban[c] && Sl[c] <= P.slope && !R.rail[c] && (c % M) > 1 && (c % M) < M - 2 && c > 2 * M && c < M * M - 2 * M;
  const tc = travel(S, e, R), picked = [];
  let edge = 0;
    // amenity pulls growth: the waterside always, and from the tram epoch on high ground with a view
  let hs = 0, hn = 0; for (const c of src) { hs += S.H[c]; hn++; } const hm = hs / hn;
  const view = c => e >= 3 ? 0.5 * clamp((S.H[c] - hm) / 60, 0, 1) : 0;
  const { dist } = dijk(src, (a, b, l) => tc(a, b, l) * (1.12 - 0.3 * Math.exp(-T.dW[b] / 220) - view(b)), (c, d) => {
    if (have >= target) { edge = d; return true; }
    if (ok(c)) { picked.push(c); have++; }
    return false;
  });
  const mark = e + 1, U = S.urban;
  for (const c of picked) U[c] = mark;
  // tidy the edge: fill pockets, drop specks (order-free: reads the old mask, writes a new one)
  for (let pass = 0; pass < 2; pass++) {
    const old = U.slice();
    for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) {
      const c = j * M + i; let n = 0;
      for (const [di, dj] of NB) if (old[c + dj * M + di]) n++;
      if (!old[c] && n >= 6 && ok(c)) U[c] = mark; else if (old[c] === mark && n <= 2) U[c] = 0;
    }
  }
  // between the rays: fields, and in the car age summer plots
  S.rural.fill(0);
  for (let c = 0; c < M * M; c++) {
    if (U[c] || T.wC[c] || Sl[c] > 0.1 || !(dist[c] < Infinity)) continue;
    if (dist[c] < edge * 1.9 + 150) S.rural[c] = e >= 4 && dist[c] < edge * 1.25 + 60 && hash(S.seed, 31, (c % M) >> 3, (c / M) >> 3) < 0.45 ? 2 : 1;
  }
  S.log.push(`grew to ${(have * CC * CC / 1e4).toFixed(0)} ha`);
  return { R, Sl };
}

// builders of the time cut and fill the new ground by at most P.level metres towards a smooth platform
function level(S, e) {
  const L = EPOCHS[e].level; if (!L) return;
  const H = S.H, src = H.slice(), r = 5, mark = e + 1;
  for (let j = r; j < M - r; j++) for (let i = r; i < M - r; i++) {
    const c = j * M + i; if (S.urban[c] !== mark) continue;
    let s = 0, n = 0;
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const q = c + b * M + a; if (!S.T.wC[q]) { s += src[q]; n++; } }
    H[c] = src[c] + clamp(s / n - src[c], -L, L);
  }
}

// ---------------------------------------------------------------- infrastructure that makes value peaks
function harbour(S) {
  const T = S.T; let best = -1, bd = 1e9;
  for (let c = 0; c < M * M; c++) {
    if (T.wC[c] || T.dSea[c] > 30 || !S.urban[c]) continue;
    const d = Math.hypot((c % M + 0.5) * CC - S.centre.x, (((c / M) | 0) + 0.5) * CC - S.centre.z);
    if (d < bd) { bd = d; best = c; }
  }
  if (best < 0 || bd < 90 || bd > 800) return null;
  const p = { x: (best % M + 0.5) * CC, z: (((best / M) | 0) + 0.5) * CC, w: 0.6, kind: 'harbour', e: 1 };
  S.peaks.push(p); return p;
}
function station(S) {
  // on the edge of the town as it stands, on flat ground, on the land side; the line runs along the edge
  const T = S.T, Sl = slopeOf(S.H), U = S.urban; let best = -1, bs = -1e9;
  for (let j = 12; j < M - 12; j++) for (let i = 12; i < M - 12; i++) {
    const c = j * M + i; if (U[c] || T.wC[c]) continue;
    let near = 0, rough = 0, wet = 0;
    for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const q = c + b * M + a; if (U[q]) near++; rough = Math.max(rough, Sl[q]); if (T.wC[q]) wet++; }
    if (!near || near > 12 || wet || rough > 0.07) continue;
    const d = Math.hypot((i + 0.5) * CC - S.centre.x, (j + 0.5) * CC - S.centre.z);
    const sc = -d / 500 + Math.min(T.dW[c], 400) / 350 - rough * 8;
    if (sc > bs) { bs = sc; best = c; }
  }
  if (best < 0) return null;
  const sx = (best % M + 0.5) * CC, sz = (((best / M) | 0) + 0.5) * CC;
  const ux = -(sz - S.centre.z), uz = sx - S.centre.x, H = S.H, wC = T.wC;
  const { dist, prev } = dijk([best], (a, b, l) => {
    if (wC[b] === 1) return Infinity;
    const g = Math.abs(H[b] - H[a]) / l;
    return l * (1 + (g / 0.012) * (g / 0.012)) * (U[b] ? 25 : 1) * (wC[b] === 2 ? 10 : 1) * (T.dW[b] < 120 ? 2.5 : 1);
  });
  const ends = [-1, -1], ec = [Infinity, Infinity];
  for (let t = 0; t < M; t++) for (const c of [t, t * M + M - 1, (M - 1) * M + t, t * M]) {
    if (!(dist[c] < Infinity)) continue;
    const half = ((c % M + 0.5) * CC - sx) * ux + ((((c / M) | 0) + 0.5) * CC - sz) * uz > 0 ? 0 : 1;
    if (dist[c] < ec[half]) { ec[half] = dist[c]; ends[half] = c; }
  }
  const lines = [], lo = Math.min(ec[0], ec[1]);
  for (let h = 0; h < 2; h++) {
    if (ends[h] < 0 || ec[h] > lo * 5) continue; // a line that would cost five times the other is not built: a terminus
    const path = []; let c = ends[h]; while (c >= 0) { path.push(c); c = prev[c]; }
    path.reverse();
    lines.push(resample(chaikin(path.filter((_, k) => k % 4 === 0 || k === path.length - 1).map(q => [(q % M + 0.5) * CC, (((q / M) | 0) + 0.5) * CC]), 3)));
  }
  S.rail = lines; S.station = { x: sx, z: sz, e: 2 };
  const p = { x: sx, z: sz, w: 0.85, kind: 'station', e: 2 }; S.peaks.push(p);
  S.log.push(`station on the edge, ${lines.length === 1 ? 'terminus' : 'through line'}`);
  return p;
}
// an avenue is the axis between two value peaks: straight where the ground and the water let it
function avenue(S, e, a, b, w, cls) {
  const L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 120) return;
  const n = Math.ceil(L / CELL), pts = []; let ok = true, wet = 0;
  for (let i = 0; i <= n; i++) {
    const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; pts.push([x, z]);
    const wv = S.T.water[fOf(x, z)]; if (wv === 1) ok = false; if (wv === 2) wet++;
    if (i >= 8 && Math.abs(bil(S.H, x, z) - bil(S.H, pts[i - 8][0], pts[i - 8][1])) / (8 * CELL) > 0.1) ok = false;
  }
  if (wet * CELL > 160) ok = false;
  let pl = pts;
  if (!ok) {
    const R = roadsCoarse(S), H = S.H, wC = S.T.wC, to = cOf(b.x, b.z);
    const { prev, dist } = dijk([cOf(a.x, a.z)], (p, q, l) => {
      if (wC[q] === 1) return Infinity; const g = Math.abs(H[q] - H[p]) / l;
      return l * (1 + (g / 0.06) * (g / 0.06)) * (wC[q] === 2 && !R.any[q] ? 12 : 1);
    }, c => c === to);
    if (!(dist[to] < Infinity)) return;
    const path = []; let c = to; while (c >= 0) { path.push(c); c = prev[c]; } path.reverse();
    pl = chaikin(path.filter((_, k) => k % 3 === 0 || k === path.length - 1).map(q => [(q % M + 0.5) * CC, (((q / M) | 0) + 0.5) * CC]), 3);
  }
  S.streets.push({ pts: resample(pl), cls, w, e, fam: 2, id: S.streets.length, axis: 1 });
  S.log.push(`avenue ${a.kind} - ${b.kind}, ${ok ? 'straight' : 'around the obstacle'}, ${L | 0} m`);
}

// ---------------------------------------------------------------- tensor field and streets (Chen et al. 2008)
function nearestRoad(S) {
  const rd = new Float64Array(M * M).fill(Infinity), ra = new Float32Array(M * M), ri = new Int32Array(M * M).fill(-1), hp = new Heap();
  for (const st of S.streets) {
    if (st.cls < CLS.art) continue;
    for (let i = 0; i + 2 < st.pts.length; i += 2) {
      const c = cOf(st.pts[i], st.pts[i + 1]); if (rd[c] === 0) continue;
      const j = Math.min(st.pts.length - 2, i + 8), k = Math.max(0, i - 8);
      rd[c] = 0; ra[c] = Math.atan2(st.pts[j + 1] - st.pts[k + 1], st.pts[j] - st.pts[k]); ri[c] = st.id; hp.push(0, c);
    }
  }
  while (hp.size) {
    const d = hp.peekKey(), c = hp.pop(); if (d > rd[c]) continue;
    const ci = c % M, cj = (c / M) | 0;
    for (const [di, dj, l] of NB) {
      const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= M || nj >= M) continue;
      const n = nj * M + ni, nd = d + l * CC; if (nd < rd[n]) { rd[n] = nd; ra[n] = ra[c]; ri[n] = ri[c]; hp.push(nd, n); }
    }
  }
  return { rd, ra, ri };
}
function districts(S, e, NR) {
  // planned epochs: the new ground is cut into districts by the nearest through road, each takes one grid angle from it
  const mark = e + 1, did = new Int32Array(M * M).fill(-1), list = [], planned = e === 2 || e === 3;
  for (let c0 = 0; c0 < M * M; c0++) {
    if (S.urban[c0] !== mark || did[c0] >= 0) continue;
    const id = list.length, key = planned ? NR.ri[c0] : -2, cells = [c0]; did[c0] = id;
    let a4 = 0, b4 = 0, anchor = c0;
    for (let q = 0; q < cells.length; q++) {
      const c = cells[q], w = Math.exp(-NR.rd[c] / 150);
      a4 += w * Math.cos(4 * NR.ra[c]); b4 += w * Math.sin(4 * NR.ra[c]);
      if (NR.rd[c] < NR.rd[anchor] || (NR.rd[c] === NR.rd[anchor] && c < anchor)) anchor = c;
      for (let k = 0; k < 4; k++) {
        const n = c + (k === 0 ? 1 : k === 1 ? -1 : k === 2 ? M : -M);
        if (n < 0 || n >= M * M || did[n] >= 0 || S.urban[n] !== mark) continue;
        if (planned && NR.ri[n] !== key) continue;
        did[n] = id; cells.push(n);
      }
    }
    list.push({ id, cells, ang: Math.atan2(b4, a4) / 4, ax: (anchor % M + 0.5) * CC, az: (((anchor / M) | 0) + 0.5) * CC });
  }
  return { did, list };
}
function field(S, e, NR, d, x, z) {
  const F = EPOCHS[e].f; let a = 0, b = 0;
  const add = (w, th) => { a += w * Math.cos(2 * th); b += w * Math.sin(2 * th); };
  if (F.terr) {
    const gx = (bil(S.H, x + CC, z) - bil(S.H, x - CC, z)) / (2 * CC), gz = (bil(S.H, x, z + CC) - bil(S.H, x, z - CC)) / (2 * CC), m = Math.hypot(gx, gz);
    if (m > 1e-4) add(F.terr * Math.min(1, m / 0.1), Math.atan2(gx, -gz));
  }
  if (F.shore && S.T.hasWater) {
    const dw = bil(S.T.dW, x, z);
    if (dw < 700) {
      const gx = bil(S.T.dW, x + 2 * CC, z) - bil(S.T.dW, x - 2 * CC, z), gz = bil(S.T.dW, x, z + 2 * CC) - bil(S.T.dW, x, z - 2 * CC);
      if (Math.hypot(gx, gz) > 1e-3) add(F.shore * Math.exp(-dw / 200), Math.atan2(gx, -gz));
    }
  }
  if (F.rad) { const dx = x - S.centre.x, dz = z - S.centre.z; add(F.rad * Math.exp(-(dx * dx + dz * dz) / (350 * 350)), Math.atan2(dz, dx) + Math.PI / 2); }
  const c = cOf(x, z);
  if (F.road && NR.rd[c] < 500) add(F.road * Math.exp(-NR.rd[c] / 110), NR.ra[c]);
  add(F.grid, d.ang);
  let th = 0.5 * Math.atan2(b, a);
  if (F.wig) th += (fbm(S.seed + 77 + e, x / 330, z / 330, 2) - 0.5) * 2 * F.wig;
  return th;
}

function layStreets(S, e, G) {
  const P = EPOCHS[e], NR = nearestRoad(S), D = districts(S, e, NR), water = S.T.water;
  // occupancy: sample points of every street with their heading, for the "no two parallel streets too close" rule
  const BS = 48, BN = Math.ceil(W / BS), bk = Array.from({ length: BN * BN }, () => []);
  const reg = st => { for (let i = 0; i + 2 < st.pts.length; i += 4) { const x = st.pts[i], z = st.pts[i + 1]; bk[clamp((z / BS) | 0, 0, BN - 1) * BN + clamp((x / BS) | 0, 0, BN - 1)].push(x, z, Math.atan2(st.pts[i + 3] - z, st.pts[i + 2] - x), st.id); } };
  const cid = new Int32Array(N * N);
  const draw = st => { for (let i = 0; i < st.pts.length; i += 2) { const f = fOf(st.pts[i], st.pts[i + 1]); if (!cid[f]) cid[f] = st.id + 1; } };
  for (const st of S.streets) { reg(st); draw(st); }
  const railF = new Uint8Array(N * N);
  if (S.rail) for (const r of S.rail) for (let i = 0; i < r.length; i += 2) {
    const fi = (r[i] / CELL) | 0, fj = (r[i + 1] / CELL) | 0;
    for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const x = fi + a, z = fj + b; if (x >= 0 && z >= 0 && x < N && z < N) railF[z * N + x] = 1; }
  }
  const close = (x, z, ang, dt, own) => {
    const r = Math.ceil(dt / BS), bi = (x / BS) | 0, bj = (z / BS) | 0, sx = Math.cos(ang), sz = Math.sin(ang);
    for (let j = Math.max(0, bj - r); j <= Math.min(BN - 1, bj + r); j++) for (let i = Math.max(0, bi - r); i <= Math.min(BN - 1, bi + r); i++) {
      const B = bk[j * BN + i];
      for (let k = 0; k < B.length; k += 4) {
        if (B[k + 3] === own) continue;
        const dx = B[k] - x, dz = B[k + 1] - z; if (dx * dx + dz * dz > dt * dt) continue;
        if (Math.abs(sx * Math.sin(B[k + 2]) - sz * Math.cos(B[k + 2])) < 0.5) return true;
      }
    }
    return false;
  };
  const hit = (x, z, own) => {
    const fi = (x / CELL) | 0, fj = (z / CELL) | 0; if (fi < 1 || fj < 1 || fi >= N - 1 || fj >= N - 1) return false;
    const f = fj * N + fi;
    for (const o of [0, 1, -1, N, -N]) { const v = cid[f + o]; if (v && v !== own + 1) return true; }
    return false;
  };
  const bridges = [];
  const reach = P.sep[1] * 1.15;
  const march = (d, fam, x, z, vx, vz, id, own, maxLen, tight = 0.55) => {
    const pts = [], sep = P.sep[fam], dt = sep * tight; let out = false, outN = 0, cut = 0, wetN = 0, snap = false;
    for (let n = 0; n < maxLen / CELL; n++) {
      if (!out && !wetN) {
        const a = field(S, e, NR, d, x, z) + fam * Math.PI / 2; let ax = Math.cos(a), az = Math.sin(a);
        if (ax * vx + az * vz < 0) { ax = -ax; az = -az; }
        if (ax * vx + az * vz < 0.5) break; // a singularity of the field: the street ends
        vx = ax; vz = az;
      }
      const nx = x + vx * CELL, nz = z + vz * CELL;
      if (nx < 6 || nz < 6 || nx > W - 6 || nz > W - 6) break;
      const f = fOf(nx, nz);
      if (railF[f]) break;
      if (water[f]) {
        if (wetN) { if (++wetN > 40) { pts.length = cut; break; } x = nx; z = nz; pts.push(x, z); continue; }
        // later epochs bridge a river where the far bank is near and no bridge stands close by
        if (e < 2 || water[f] !== 2) break;
        let far = 0; for (let k = 1; k <= 36; k++) { const q = fOf(nx + vx * CELL * k, nz + vz * CELL * k); if (!water[q]) { far = k; break; } }
        if (!far || bridges.some(b => Math.hypot(b[0] - nx, b[1] - nz) < 300) || S.streets.some(st => st.cls >= CLS.art && nearPts(st.pts, nx, nz, 220))) break;
        bridges.push([nx, nz]); wetN = 1; cut = pts.length; x = nx; z = nz; pts.push(x, z); continue;
      }
      if (wetN) wetN = 0;
      if (!out) {
        if (D.did[cOf(nx, nz)] !== d.id) { out = true; cut = pts.length; }
        else {
          if (pts.length >= 8 && Math.abs(bil(S.H, nx, nz) - bil(S.H, pts[pts.length - 8], pts[pts.length - 7])) / (4 * CELL) > P.grade) break;
          if (close(nx, nz, Math.atan2(vz, vx), dt, id)) { snap = true; break; }
          let self = false;
          // a ring closes on itself: its own older points, and the far part of its other half
          for (let k = 0; k < pts.length - 40; k += 4) if (Math.abs(pts[k] - nx) < 7 && Math.abs(pts[k + 1] - nz) < 7) { self = true; break; }
          for (let k = 60; k < own.length && !self; k += 4) if (Math.abs(own[k] - nx) < 7 && Math.abs(own[k + 1] - nz) < 7) self = true;
          if (self) { pts.push(nx, nz); break; }
        }
      }
      x = nx; z = nz; pts.push(x, z);
      if (out) {
        if (hit(x, z, id)) return pts; // joined an older street
        if (++outN * CELL > reach) { pts.length = cut; break; }
      }
    }
    if (out) pts.length = cut;
    if (snap && e !== 4) {
      // stopped beside a parallel street: bend to it, so the end is a junction and not a stub
      for (const turn of [0.6, -0.6, 1.1, -1.1, 0]) {
        const cs = Math.cos(turn), sn = Math.sin(turn), ux = vx * cs - vz * sn, uz = vx * sn + vz * cs, add = [];
        let px = x, pz = z, ok = false;
        for (let k = 0; k < sep * 0.9 / CELL; k++) { px += ux * CELL; pz += uz * CELL; if (px < 6 || pz < 6 || px > W - 6 || pz > W - 6 || water[fOf(px, pz)] || railF[fOf(px, pz)]) break; add.push(px, pz); if (hit(px, pz, id)) { ok = true; break; } }
        if (ok) { for (const v of add) pts.push(v); break; }
      }
    }
    return pts;
  };
  let made = 0;
  const lay = (d, fam, x, z, seedTight, tight, k) => {
    const sep = P.sep[fam], a = field(S, e, NR, d, x, z) + fam * Math.PI / 2;
    if (close(x, z, a, sep * seedTight, -1)) return false;
    const id = S.streets.length, ml = e === 4 ? P.maxLen * (0.5 + hash(S.seed, 41, id)) : P.maxLen;
    const A = march(d, fam, x, z, Math.cos(a), Math.sin(a), id, [], ml / 2, tight), B = march(d, fam, x, z, -Math.cos(a), -Math.sin(a), id, A, ml / 2, tight);
    const pts = new Float32Array(A.length + B.length + 2);
    for (let i = 0; i < B.length; i += 2) { pts[B.length - 2 - i] = B[i]; pts[B.length - 1 - i] = B[i + 1]; }
    pts[B.length] = x; pts[B.length + 1] = z; pts.set(A, B.length + 2);
    if (plen(pts) < sep * 0.6) return false;
    const st = { pts, cls: e < 2 && fam === 1 ? CLS.lane : CLS.street, w: e < 2 && fam === 1 ? P.w - 1 : P.w, e, fam, id, d: d.id };
    // every fourth line of a planned grid is laid out wider
    if (e === 3 && k % 4 === 0) { st.w = P.w + 6; st.wide = 1; }
    S.streets.push(st); reg(st); draw(st); made++; return true;
  };
  for (const d of D.list) {
    if (d.cells.length < 6) continue;
    const seedAng = field(S, e, NR, d, d.ax, d.az), tx = Math.cos(seedAng), tz = Math.sin(seedAng), nx = -tz, nz = tx;
    let ext = 0; for (const c of d.cells) ext = Math.max(ext, Math.hypot((c % M + 0.5) * CC - d.ax, (((c / M) | 0) + 0.5) * CC - d.az));
    for (let fam = 0; fam < 2; fam++) {
      const sep = P.sep[fam], kMax = Math.ceil(ext / sep) + 1, jMax = Math.ceil(ext / 36) + 1;
      // family 0 runs along the road at offsets k*sep across it; family 1 runs across at offsets along it
      const ox = fam ? tx : nx, oz = fam ? tz : nz, lx = fam ? nx : tx, lz = fam ? nz : tz;
      for (let kk = 0; kk <= 2 * kMax; kk++) {
        const k = (kk & 1 ? 1 : -1) * ((kk + 1) >> 1);
        for (let jj = 0; jj <= 2 * jMax; jj++) {
          const j = (jj & 1 ? 1 : -1) * ((jj + 1) >> 1);
          const x = d.ax + ox * k * sep + lx * j * 36, z = d.az + oz * k * sep + lz * j * 36;
          if (x < 6 || z < 6 || x > W - 6 || z > W - 6 || D.did[cOf(x, z)] !== d.id || water[fOf(x, z)]) continue;
          lay(d, fam, x, z, 0.6, 0.55, k);
        }
      }
    }
  }
  // fill: ground of the epoch still far from any street gets one, deepest pockets first (Jobard-Lefer gap filling)
  for (let round = 0; round < 3; round++) {
    const src = []; for (const st of S.streets) for (let i = 0; i < st.pts.length; i += 2) src.push(cOf(st.pts[i], st.pts[i + 1]));
    const far = dijk(src, (a, b, l) => l, (c, dd) => dd > 260).dist, cand = [];
    for (let c = 0; c < M * M; c++) if (D.did[c] >= 0 && far[c] > P.lot[1] * 1.45 && far[c] < Infinity) cand.push(c);
    cand.sort((a, b) => far[b] - far[a] || a - b);
    const picks = [];
    for (const c of cand) {
      const x = (c % M + 0.5) * CC, z = (((c / M) | 0) + 0.5) * CC;
      if (picks.some(p => Math.hypot(p[0] - x, p[1] - z) < P.sep[0] * 0.9)) continue;
      picks.push([x, z]); const d = D.list[D.did[c]];
      if (!lay(d, round & 1, x, z, 0.3, 0.33, 1)) lay(d, 1 - (round & 1), x, z, 0.3, 0.33, 1);
    }
    if (!picks.length) break;
  }
  S.log.push(`${D.list.length} districts, ${made} new streets, ${bridges.length} new bridges`);
}
function nearPts(pts, x, z, r) { for (let i = 0; i < pts.length; i += 8) if (Math.abs(pts[i] - x) < r && Math.abs(pts[i + 1] - z) < r && Math.hypot(pts[i] - x, pts[i + 1] - z) < r) return true; return false; }

// ---------------------------------------------------------------- street graph: nodes, segments, integration, metrics
export function graph(S) {
  const cid = new Int32Array(N * N), cpt = new Int32Array(N * N), sts = S.streets;
  for (const st of sts) for (let i = 0; i < st.pts.length; i += 2) { const f = fOf(st.pts[i], st.pts[i + 1]); if (!cid[f]) { cid[f] = st.id + 1; cpt[f] = i >> 1; } }
  const nodes = [], ng = new Map(), cross = sts.map(() => []);
  const node = (x, z) => {
    const gi = Math.floor(x / 12), gj = Math.floor(z / 12);
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const l = ng.get((gj + b) * 4096 + gi + a); if (l) for (const n of l) if (Math.hypot(nodes[n].x - x, nodes[n].z - z) < 10) return n;
    }
    const n = nodes.length; nodes.push({ x, z, deg: 0 }); const k = gj * 4096 + gi; if (!ng.has(k)) ng.set(k, []); ng.get(k).push(n); return n;
  };
  const link = (A, iA, B, iB) => {
    const n = node(sts[B].pts[2 * iB], sts[B].pts[2 * iB + 1]);
    cross[A].push([iA, n]); cross[B].push([iB, n]);
  };
  for (const st of sts) {
    const np = st.pts.length >> 1, last = new Map();
    for (let i = 0; i < np; i++) {
      const fi = (st.pts[2 * i] / CELL) | 0, fj = (st.pts[2 * i + 1] / CELL) | 0; if (fi < 1 || fj < 1 || fi >= N - 1 || fj >= N - 1) continue;
      const f = fj * N + fi, end = i === 0 || i === np - 1;
      // the ends look a little further, so a street that stops a step short of another still joins it
      const R = end ? 3 : 1;
      for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) {
        if (!end && a && b) continue;
        const x = fi + a, z = fj + b; if (x < 0 || z < 0 || x >= N || z >= N) continue;
        const o = cid[z * N + x] - 1; if (o < 0 || o === st.id) continue;
        if (last.has(o) && i - last.get(o) < 7) { last.set(o, i); continue; }
        last.set(o, i); link(o, cpt[z * N + x], st.id, i);
      }
    }
  }
  const segs = [], adj = sts.map(() => new Set()), byNode = new Map();
  for (const st of sts) {
    const cr = cross[st.id].sort((a, b) => a[0] - b[0]), np = st.pts.length >> 1, seq = [];
    for (const c of cr) { if (seq.length && seq[seq.length - 1][1] === c[1]) continue; seq.push(c); }
    for (const [, n] of seq) { if (!byNode.has(n)) byNode.set(n, new Set()); byNode.get(n).add(st.id); }
    st.cross = seq.length; st.head = seq.length ? seq[0][0] : np; st.tail = seq.length ? np - 1 - seq[seq.length - 1][0] : np;
    if (!seq.length) continue;
    if (seq[0][0] > 3) seq.unshift([0, node(st.pts[0] + 0.01, st.pts[1] + 5000)]); // a dead end gets a node of its own
    if (np - 1 - seq[seq.length - 1][0] > 3) seq.push([np - 1, node(st.pts[2 * np - 2] + 0.01, st.pts[2 * np - 1] + 9000)]);
    for (let k = 0; k + 1 < seq.length; k++) {
      const [i0, n0] = seq[k], [i1, n1] = seq[k + 1]; if (n0 === n1) continue;
      nodes[n0].deg++; nodes[n1].deg++;
      segs.push({ st: st.id, i0, i1, n0, n1, len: (i1 - i0) * CELL, sl: Math.hypot(st.pts[2 * i1] - st.pts[2 * i0], st.pts[2 * i1 + 1] - st.pts[2 * i0 + 1]) });
    }
  }
  for (const set of byNode.values()) for (const a of set) for (const b of set) if (a !== b) adj[a].add(b);
  return { nodes, segs, adj, cross };
}
// space syntax: integration = closeness of a street (one axial line) in the graph "streets that meet"
export function integration(S, G) {
  const n = S.streets.length, out = new Float32Array(n), depth = new Int32Array(n);
  for (let s = 0; s < n; s++) {
    depth.fill(-1); depth[s] = 0; let q = [s], sum = 0, cnt = 0;
    while (q.length) { const nq = []; for (const a of q) for (const b of G.adj[a]) if (depth[b] < 0) { depth[b] = depth[a] + 1; sum += depth[b]; cnt++; nq.push(b); } q = nq; }
    out[s] = cnt ? cnt / sum * (cnt / (n - 1)) : 0;
  }
  return out;
}
export function metrics(S, G) {
  const U = S.urban; let n = 0, k = 0, de = 0, w4 = 0, w3 = 0;
  const inU = (x, z) => U[cOf(x, z)] > 0;
  const live = G.nodes.map(() => false), lens = [], bins = new Float64Array(36); let Ln = 0, Ls = 0;
  for (const sg of G.segs) {
    const p = S.streets[sg.st].pts, m = (sg.i0 + sg.i1) & ~1; if (!inU(p[m], p[m + 1])) continue;
    live[sg.n0] = live[sg.n1] = true; lens.push(sg.len); Ln += sg.len; Ls += Math.max(sg.sl, 1);
    const a = Math.atan2(p[2 * sg.i1 + 1] - p[2 * sg.i0 + 1], p[2 * sg.i1] - p[2 * sg.i0]);
    for (const t of [a, a + Math.PI]) bins[((((t / (2 * Math.PI)) % 1 + 1) % 1 * 36 + 0.5) | 0) % 36]++;
  }
  G.nodes.forEach((nd, i) => { if (!live[i] || nd.deg === 2 || !nd.deg) return; n++; k += nd.deg; if (nd.deg === 1) de++; else if (nd.deg === 3) w3++; else w4++; });
  let Hh = 0; const tot = bins.reduce((a, b) => a + b, 0);
  for (const b of bins) if (b) Hh -= b / tot * Math.log(b / tot);
  lens.sort((a, b) => a - b);
  let ua = 0; for (let c = 0; c < M * M; c++) if (U[c]) ua++;
  const km2 = ua * CC * CC / 1e6, Hg = 1.386, Hm = 3.584;
  return { ha: km2 * 100, nodes: n, k: k / n, pde: de / n, p4: w4 / n, p3: w3 / n, med: lens[lens.length >> 1] || 0, circ: Ln / Ls,
    Ho: Hh, phi: 1 - ((Hh - Hg) / (Hm - Hg)) ** 2, xkm2: (n - de) / km2, kmkm2: Ln / 1000 / km2, streets: S.streets.length };
}

// ---------------------------------------------------------------- land value (UrbanSim / Vanegas 2009 in spirit)
function landValue(S, e, G) {
  const T = S.T, R = roadsCoarse(S), tc = travel(S, e, R), V = new Float32Array(M * M), Vh = new Float32Array(M * M), inv = new Float32Array(M * M).fill(1), invH = new Float32Array(M * M).fill(1);
  const tau = 230 + 45 * e;
  const walk = (a, b, l) => T.wC[b] && !R.any[b] ? Infinity : l, tauH = 90 + 20 * e;
  // value spreads along roads, but less than building does: a tram ride is still a cost to the buyer
  const tv = (a, b, l) => T.wC[b] && !R.any[b] ? Infinity : l * (R.fast[b] ? Math.max(0.5, EPOCHS[e].speed * 1.6) : 1);
  for (const p of S.peaks) {
    const { dist } = dijk([cOf(p.x, p.z)], tv), dh = dijk([cOf(p.x, p.z)], walk).dist;
    for (let c = 0; c < M * M; c++) { inv[c] *= 1 - p.w * Math.exp(-dist[c] / tau); invH[c] *= 1 - p.w * Math.exp(-dh[c] / tauH); }
  }
  // access: distance to the integrated streets
  const src = []; for (const st of S.streets) if (st.cls >= CLS.main && st.cls <= CLS.ave) for (let i = 0; i < st.pts.length; i += 8) src.push(cOf(st.pts[i], st.pts[i + 1]));
  const dM = src.length ? dijk(src, (a, b, l) => l, (c, d) => d > 400).dist : null;
  const rs = []; for (let c = 0; c < M * M; c++) if (R.rail[c]) rs.push(c);
  const dR = rs.length ? dijk(rs, (a, b, l) => l, (c, d) => d > 500).dist : null;
  let hs = 0, hn = 0; for (let c = 0; c < M * M; c++) if (S.urban[c]) { hs += S.H[c]; hn++; }
  const hm = hn ? hs / hn : 0;
  for (let c = 0; c < M * M; c++) {
    if (T.wC[c]) continue;
    let v = (1 - inv[c]) * 0.82 + (e >= 1 ? 0.2 : 0.08) * Math.exp(-T.dW[c] / 200);
    if (dM && dM[c] < 400) v += 0.12 * Math.exp(-dM[c] / 60);
    if (dR && dR[c] < 500) v -= 0.22 * Math.exp(-dR[c] / 110);
    if (e >= 3) v += 0.13 * clamp((S.H[c] - hm) / 60, 0, 1); // the view: hills are dear once trams climb them
    V[c] = clamp(v, 0, 1);
    // heights fall off on a shorter length than growth does (Clark's density gradient), else the skyline is flat
    Vh[c] = clamp(v - (1 - inv[c]) * 0.82 + (1 - invH[c]) * 0.9, 0, 1);
  }
  return { V, Vh, dR, dM };
}

// ---------------------------------------------------------------- raster of streets, blocks, parcels (Vanegas et al. 2012)
function rasterStreets(S) {
  const sc = new Uint8Array(N * N), sid = new Int32Array(N * N);
  const order = S.streets.slice().sort((a, b) => a.cls - b.cls || a.id - b.id);
  for (const st of order) {
    const r = Math.max(0.5, st.w / CELL / 2), ri = Math.ceil(r);
    for (let i = 0; i < st.pts.length; i += 2) {
      const cx = st.pts[i] / CELL, cz = st.pts[i + 1] / CELL, fi = cx | 0, fj = cz | 0;
      for (let b = -ri; b <= ri; b++) for (let a = -ri; a <= ri; a++) {
        const x = fi + a, z = fj + b; if (x < 0 || z < 0 || x >= N || z >= N) continue;
        if ((x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2 <= r * r + 0.3) { sc[z * N + x] = st.cls; sid[z * N + x] = st.id + 1; }
      }
    }
  }
  const sq = S.centre, r = 9;
  for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (a * a + b * b <= r * r) { const f = fOf(sq.x + a * CELL, sq.z + b * CELL); if (!sc[f]) sc[f] = CLS.sq; }
  if (S.rail) for (const rl of S.rail) for (let i = 0; i < rl.length; i += 2) {
    const fi = (rl[i] / CELL) | 0, fj = (rl[i + 1] / CELL) | 0;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const x = fi + a, z = fj + b; if (x >= 0 && z >= 0 && x < N && z < N && !sc[z * N + x]) sc[z * N + x] = CLS.rail; }
  }
  // distance to the nearest street (cells) and which street it is
  const sd = new Uint16Array(N * N).fill(65535), near = new Int32Array(N * N); let q = [];
  for (let f = 0; f < N * N; f++) if (sc[f] && sc[f] !== CLS.rail) { sd[f] = 0; near[f] = sid[f]; q.push(f); }
  while (q.length) {
    const nq = [];
    for (const f of q) { const fi = f % N, d = sd[f] + 1; if (d > 40) continue;
      if (fi > 0 && sd[f - 1] > d) { sd[f - 1] = d; near[f - 1] = near[f]; nq.push(f - 1); }
      if (fi < N - 1 && sd[f + 1] > d) { sd[f + 1] = d; near[f + 1] = near[f]; nq.push(f + 1); }
      if (f >= N && sd[f - N] > d) { sd[f - N] = d; near[f - N] = near[f]; nq.push(f - N); }
      if (f < N * N - N && sd[f + N] > d) { sd[f + N] = d; near[f + N] = near[f]; nq.push(f + N); } }
    q = nq;
  }
  return { sc, sid, sd, near };
}
function parcels(S, e, RS) {
  const P = EPOCHS[e], mark = e + 1, water = S.T.water, par = S.parcel, [lw, ld] = P.lot, minA = lw * ld / 2;
  // an avenue or a new road cut through old lots takes its ground
  for (let f = 0; f < N * N; f++) if (RS.sc[f] && par[f]) { par[f] = 0; S.bh[f] = 0; }
  const seen = new Uint8Array(N * N), free = f => !seen[f] && !RS.sc[f] && !water[f] && !par[f] && S.urban[(((f / N) | 0) / K | 0) * M + ((f % N) / K | 0)] === mark;
  let lots = 0, yards = 0;
  const emit = cells => {
    let front = 0, fs = 0, sx = 0, sz = 0;
    for (const f of cells) { if (RS.sd[f] <= 2 && !front) { front = 1; } if (RS.sd[f] <= 3 && !fs) fs = RS.near[f]; sx += f % N; sz += (f / N) | 0; }
    const area = cells.length * CELL * CELL, yard = !front || area < minA;
    const id = S.pinfo.length + 1;
    S.pinfo.push({ e, built: e, area, x: (sx / cells.length + 0.5) * CELL, z: (sz / cells.length + 0.5) * CELL, use: yard ? USE.yard : USE.res, floors: 0, st: fs - 1 });
    for (const f of cells) par[f] = id;
    if (yard) yards++; else lots++;
  };
  const sub = (cells, depth) => {
    // principal axes of the piece (its oriented box)
    let mx = 0, mz = 0; for (const f of cells) { mx += f % N; mz += (f / N) | 0; } mx /= cells.length; mz /= cells.length;
    let xx = 0, xz = 0, zz = 0; for (const f of cells) { const a = f % N - mx, b = ((f / N) | 0) - mz; xx += a * a; xz += a * b; zz += b * b; }
    const th = 0.5 * Math.atan2(2 * xz, xx - zz), ux = Math.cos(th), uz = Math.sin(th);
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    const pa = new Float32Array(cells.length), pb = new Float32Array(cells.length);
    for (let k = 0; k < cells.length; k++) { const f = cells[k], a = (f % N - mx) * ux + (((f / N) | 0) - mz) * uz, b = -(f % N - mx) * uz + (((f / N) | 0) - mz) * ux; pa[k] = a; pb[k] = b; if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b; }
    const Lm = (a1 - a0 + 1) * CELL, Sm = (b1 - b0 + 1) * CELL;
    if (depth < 12 && Sm > 2.5 * ld) { // too deep for two rows of lots: halve across the long side
      const mid = (a0 + a1) / 2, A = [], B = []; for (let k = 0; k < cells.length; k++) (pa[k] < mid ? A : B).push(cells[k]);
      if (A.length && B.length) { sub(A, depth + 1); sub(B, depth + 1); return; }
    }
    // two rows back to back along the spine, then slices of one lot width across it
    const rows = Sm > 1.3 * ld ? 2 : 1, n = Math.max(1, Math.round(Lm / lw)), bm = (b0 + b1) / 2, groups = new Map();
    for (let k = 0; k < cells.length; k++) {
      const key = (rows === 2 && pb[k] >= bm ? n : 0) + Math.min(n - 1, ((pa[k] - a0) / (a1 - a0 + 1e-6) * n) | 0);
      let g = groups.get(key); if (!g) groups.set(key, g = []); g.push(cells[k]);
    }
    // a slice under the minimum lot joins its neighbour in the row instead of becoming a sliver
    const keys = [...groups.keys()].sort((a, b) => a - b), outG = [];
    for (const key of keys) {
      const g = groups.get(key), last = outG[outG.length - 1];
      if (last && last.row === (key >= n) && (last.cells.length * CELL * CELL < minA || g.length * CELL * CELL < minA)) { for (const f of g) last.cells.push(f); } else outG.push({ row: key >= n, cells: g });
    }
    for (const g of outG) emit(g.cells);
  };
  for (let f0 = 0; f0 < N * N; f0++) {
    if (!free(f0)) continue;
    const cells = [f0]; seen[f0] = 1;
    for (let q = 0; q < cells.length; q++) {
      const f = cells[q], fi = f % N;
      if (fi > 0 && free(f - 1)) { seen[f - 1] = 1; cells.push(f - 1); }
      if (fi < N - 1 && free(f + 1)) { seen[f + 1] = 1; cells.push(f + 1); }
      if (f >= N && free(f - N)) { seen[f - N] = 1; cells.push(f - N); }
      if (f < N * N - N && free(f + N)) { seen[f + N] = 1; cells.push(f + N); }
    }
    if (cells.length * CELL * CELL < minA) continue;
    sub(cells, 0);
  }
  S.log.push(`${lots} lots, ${yards} yards (no frontage or under ${minA | 0} m2)`);
}
function build(S, e, RS, LV, integ) {
  const P = EPOCHS[e], par = S.parcel, V = LV.V;
  // distance to the lot line (cells), order-free: two chamfer passes over the label grid
  const pd = new Uint8Array(N * N).fill(60);
  const diff = (f, g) => par[g] !== par[f] && !RS.sc[g];
  for (let f = 0; f < N * N; f++) { if (!par[f]) { pd[f] = 0; continue; } const fi = f % N; if ((fi > 0 && diff(f, f - 1)) || (fi < N - 1 && diff(f, f + 1)) || (f >= N && diff(f, f - N)) || (f < N * N - N && diff(f, f + N))) pd[f] = 0; }
  for (let f = 0; f < N * N; f++) { if (f % N) pd[f] = Math.min(pd[f], pd[f - 1] + 1); if (f >= N) pd[f] = Math.min(pd[f], pd[f - N] + 1); }
  for (let f = N * N - 1; f >= 0; f--) { if (f % N < N - 1) pd[f] = Math.min(pd[f], pd[f + 1] + 1); if (f < N * N - N) pd[f] = Math.min(pd[f], pd[f + N] + 1); }
  const top = S.streets.map(st => st.cls >= CLS.main);
  let redo = 0, fresh = 0, old = 0; const todo = new Uint8Array(S.pinfo.length + 1), cand = [];
  S.pinfo.forEach((p, k) => {
    if (p.use === USE.yard) return;
    if (p.e < e) old++;
    const c = cOf(p.x, p.z), v = V[c], id = k + 1;
    const want = clamp(Math.round(1 + (P.cap - 1) * Math.pow(LV.Vh[c], 1.6 + 0.5 * e) + (hash(S.seed, 51, id, e) - 0.5) * 1.2), 1, P.cap);
    if (p.e === e) {
      const ind = e >= 1 && ((LV.dR && LV.dR[c] < 170) || (e <= 2 && S.peaks.some(q => q.kind === 'harbour' && Math.hypot(q.x - p.x, q.z - p.z) < 150))) && hash(S.seed, 52, id) < 0.75;
      p.use = ind ? USE.ind : p.st >= 0 && top[p.st] && v > 0.42 ? USE.com : USE.res;
      p.floors = ind ? 1 + (hash(S.seed, 53, id) < 0.3 ? 1 : 0) : want; p.built = e; p.v = v; todo[id] = 1; fresh++;
    } else if (p.use !== USE.ind || v > 0.5) {
      // redevelopment: value outgrew the building; the old core round the market is kept
      const core = p.e === 0 && Math.hypot(p.x - S.centre.x, p.z - S.centre.z) < 110;
      if (!core && want >= 2 * p.floors + 2) cand.push([want / p.floors, id, want]);
    }
  });
  // only the lots where the gain is largest are rebuilt in one epoch: a third of the old stock at most
  cand.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, id, want] of cand.slice(0, Math.ceil(old * 0.33))) {
    const p = S.pinfo[id - 1]; p.floors = want; p.built = e;
    if (p.use === USE.ind || (p.st >= 0 && top[p.st] && V[cOf(p.x, p.z)] > 0.42)) p.use = USE.com;
    todo[id] = 1; redo++;
  }
  for (let f = 0; f < N * N; f++) {
    const id = par[f]; if (!id || !todo[id]) continue;
    const p = S.pinfo[id - 1], Pb = EPOCHS[p.built], fl = p.floors;
    const depth = p.use === USE.ind || fl > 16 ? 30 : Math.min(8, 4 + (fl >> 2));
    const sd = RS.sd[f], frontC = fl > 3 && Pb.front > 1 ? 1 : Pb.front, side = fl > 3 ? 0 : Pb.side;
    const inB = sd > frontC && sd <= frontC + depth && pd[f] >= side;
    S.bh[f] = inB ? fl : 0; S.be[f] = inB ? p.built + 1 : 0;
  }
  // civic landmarks: the church by the market from the start, the station hall
  S.log.push(`${fresh} new buildings, ${redo} rebuilt taller`);
  return { redo, fresh };
}

// ---------------------------------------------------------------- one epoch
export function step(prev) {
  const e = prev.epoch + 1, S = clone(prev); S.epoch = e;
  if (e === 0) found(S);
  let newPeak = null;
  if (e === 2) newPeak = station(S);
  grow(S, e); level(S, e);
  if (e === 1) newPeak = harbour(S);
  const market = S.peaks[0];
  if (newPeak) avenue(S, e, market, newPeak, e === 1 ? 10 : 24, e === 1 ? CLS.art : CLS.ave);
  if (e === 3) {
    // a new centre rises where the planned districts have their weight; the avenue runs to it from the station (or the market)
    let sx = 0, sz = 0, n = 0; for (let c = 0; c < M * M; c++) if (S.urban[c] === 4) { sx += c % M; sz += (c / M) | 0; n++; }
    if (n) {
      let best = -1, bd = 1e9;
      for (let c = 0; c < M * M; c++) if (S.urban[c] === 4) { const d = Math.hypot(c % M - sx / n, ((c / M) | 0) - sz / n); if (d < bd) { bd = d; best = c; } }
      const up = { x: (best % M + 0.5) * CC, z: (((best / M) | 0) + 0.5) * CC, w: 0.6, kind: 'uptown', e: 3 };
      S.peaks.push(up); avenue(S, e, S.peaks.find(p => p.kind === 'station') || market, up, 24, CLS.ave);
    }
  }
  layStreets(S, e);
  // prune: streets that met nobody go; in planned epochs short dangling ends are not built
  let G = graph(S);
  { const n0 = S.streets.length; S.streets = S.streets.filter(st => st.cls >= CLS.art || st.e < e || st.cross > 0); if (process.env.DBG) console.log('dropped', n0 - S.streets.length); }
  if (e === 2 || e === 3) for (const st of S.streets) {
    if (st.e !== e || st.cls >= CLS.art) continue;
    const np = st.pts.length >> 1, h = st.head > 3 && st.head * CELL < 66 ? st.head : 0, t = st.tail > 3 && st.tail * CELL < 66 ? st.tail : 0;
    if (h || t) st.pts = st.pts.slice(2 * h, Math.max(2 * h, 2 * (np - t)));
  }
  S.streets = S.streets.filter(st => st.pts.length >= 16);
  S.streets.forEach((st, i) => { st.id = i; });
  G = graph(S);
  { // one net: a street (or a knot of them) that reaches nobody else is not built
    const seen = new Uint8Array(S.streets.length), q = [0]; seen[0] = 1;
    while (q.length) { const a = q.pop(); for (const b of G.adj[a]) if (!seen[b]) { seen[b] = 1; q.push(b); } }
    if (S.streets.some((st, i) => !seen[i] && st.cls < CLS.art)) {
      S.streets = S.streets.filter((st, i) => seen[i] || st.cls >= CLS.art); S.streets.forEach((st, i) => { st.id = i; }); G = graph(S);
    }
  }
  const integ = integration(S, G);
  // the best integrated tenth of the streets become main streets (shops front them)
  const rank = Array.from(integ).map((v, i) => [v, i]).filter(([, i]) => S.streets[i].cls <= CLS.main).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  rank.forEach(([, i], k) => { const st = S.streets[i]; st.integ = integ[i]; if (k < rank.length * 0.1 && st.cls < CLS.main) { st.cls = CLS.main; st.w += 3; } });
  S.streets.forEach((st, i) => { st.integ = integ[i]; });
  const RS = rasterStreets(S);
  const LV = landValue(S, e, G);
  parcels(S, e, RS);
  const B = build(S, e, RS, LV, integ);
  S.V = LV.V; S.RS = RS; S.G = G; S.m = metrics(S, G); S.redo = B.redo;
  return S;
}
// a place of central-place order `ord` lives through ord+1 epochs
export function town(name, seed, ord = 4) { const out = []; let s = init(name, seed); for (let e = 0; e <= ord; e++) { s = step(s); out.push(s); } return out; }

// ---------- the navigator: marks on the map and the way to the chosen one along the roads ----------
// Up to NAVI_MAX marks, each with a sign of its own (w.marks = [{ x, z, ic }], kept in the save); one of them may be the current one
// (w.mark, its number), and w.way is that mark's place, so everything that shows "the point" (the minimap arrow, the distance) goes on working.
// The way always leads to w.way (a point set some other way has a way too, it just has no mark).
// The way is found on the graph of the road network (Roads.arcs): from the player to the nearest road, along the roads from node to node
// (A*, a few milliseconds per frame, so a far mark never stalls the game), and from the nearest road to the mark. Where there are no roads
// (a world made before the network, the open country) the way is the straight line.
const NAVI_MAX = 10, NAVI_IC = ['📍', '🚩', '⭐', '❤️', '🏕️', '⛏️', '🎣', '🌳', '⛰️', '🏖️', '🛒', '💎', '⚠️', '🔺', '🔵', '❓'];
const Navi = {
  rt: null, job: null, sig: '', t: 0, ic: 0,
  marks(w) { if (!w.marks) { w.marks = w.way ? [{ x: w.way.x, z: w.way.z, ic: 0 }] : []; w.mark = w.way ? 0 : -1; } return w.marks; },
  cur(w) { const M = this.marks(w); return M[w.mark] || null; },
  // choose the current mark (i < 0: none)
  pick(w, i) { const M = this.marks(w); w.mark = i >= 0 && i < M.length ? i : -1; const m = M[w.mark]; w.way = m ? { x: m.x, z: m.z } : null; this.rt = null; this.job = null; this.sig = ''; Minimap.lx = NaN; },
  add(w, x, z, ic) { const M = this.marks(w); if (M.length >= NAVI_MAX) return -1; M.push({ x: Math.round(x), z: Math.round(z), ic: ic == null ? this.ic : ic | 0 }); this.pick(w, M.length - 1); return M.length - 1; },
  sign(w, i, ic) { const m = this.marks(w)[i]; if (m) m.ic = this.ic = ic; },
  del(w, i) { const M = this.marks(w), c = w.mark; if (i < 0 || i >= M.length) return; M.splice(i, 1); this.pick(w, c === i ? -1 : c > i ? c - 1 : c); },
  // the mark is reached (called by the minimap): it stays on the map, the way is taken off
  arrive(w) { this.pick(w, -1); },
  // every frame: keep the way to the current mark fresh. Returns { pts: [[x, z], …], len, road } or null.
  tick(w, p) {
    const m = w.way; if (!m || !w.T || !w.inf) { this.rt = null; this.job = null; this.sig = ''; return null; }
    const t = now(), sig = m.x + ':' + m.z;
    if (sig !== this.sig) { this.sig = sig; this.rt = null; this.job = null; this.t = 0; }
    if (this.job) { if (this.step(w, this.job, 4)) { this.rt = this.job.out; this.job = null; this.at = [p.x, p.z]; this.t = t; Minimap.rtD = true; Minimap.lx = NaN; if (BigMap.on) BigMap.rdD = true; } }
    else if (!this.rt || t - this.t > 1500 && Math.hypot(p.x - this.at[0], p.z - this.at[1]) > 40) this.job = this.start(w, p, m);
    return this.rt;
  },
  start(w, p, m) {
    const T = w.T, J = { a: [p.x, p.z], b: [m.x, m.z], out: null, open: null };
    const A = Roads.snap(T, p.x, p.z, 900), B = A && Roads.snap(T, m.x, m.z, 900), direct = Math.hypot(m.x - p.x, m.z - p.z);
    if (!A || !B || direct < A.d + B.d + 60) { J.out = { pts: [J.a, J.b], len: direct, road: 0 }; return J; }
    J.A = A; J.B = B;
    if (A.r === B.r) { J.out = this.build(T, J, null); return J; }
    // A*: start from both ends of the road the player is at, finish at either end of the road the mark is at
    J.open = []; J.best = new Map(); J.goal = new Map([[B.r.na, B.i * RD_STEP], [B.r.nb, B.r.len - B.i * RD_STEP]]); J.n = 0; J.done = null;
    const push = (id, g, prev, arc) => { const o = J.best.get(id); if (o && o.g <= g) return; const xy = Roads.node(T, id); if (!xy) return; const n = { id, g, f: g + Math.hypot(xy[0] - m.x, xy[1] - m.z) * .8, prev, arc }; J.best.set(id, n); J.open.push(n); };
    J.push = push; push(A.r.na, A.d + A.i * RD_STEP, null, null); push(A.r.nb, A.d + A.r.len - A.i * RD_STEP, null, null);
    return J;
  },
  // a slice of the search; true when the way is ready
  step(w, J, ms) {
    if (J.out) return true; const T = w.T, t = now(), O = J.open;
    while (O.length && J.n < 600) {
      let bi = 0; for (let i = 1; i < O.length; i++) if (O[i].f < O[bi].f) bi = i; const n = O[bi]; O[bi] = O[O.length - 1]; O.pop();
      if (J.best.get(n.id) !== n) continue;
      if (J.done && n.f >= J.done.g) break;
      const ge = J.goal.get(n.id); if (ge != null) { const g = n.g + ge + J.B.d; if (!J.done || g < J.done.g) J.done = { g, n }; }
      J.n++; for (const a of Roads.arcs(T, n.id)) J.push(a.to, n.g + a.len, n, a);
      if (now() - t > ms) return false;
    }
    J.out = J.done ? this.build(T, J, J.done.n) : { pts: [J.a, J.b], len: Math.hypot(J.b[0] - J.a[0], J.b[1] - J.a[1]), road: 0 };
    return true;
  },
  // the way as a line: to the road, along it to its end, node by node, along the last road to the point nearest to the mark, to the mark
  build(T, J, last) {
    const pts = [J.a], A = J.A, B = J.B, part = (r, i0, i1) => { const a = Math.min(i0, i1), b = Math.max(i0, i1), seg = []; const ln = Math.min(NAVI_LANE, RD_CLS[r.cls] ? RD_CLS[r.cls].w * .45 : NAVI_LANE); for (let i = Math.ceil(a); i <= Math.floor(b); i++) seg.push([r.px[i], r.pz[i], ln]); if (i0 > i1) seg.reverse(); for (const q of seg) pts.push(q); };
    pts.push([A.x, A.z]);
    if (!last) part(A.r, A.i, B.i);
    else {
      const chain = []; for (let n = last; n; n = n.prev) chain.push(n); chain.reverse();
      part(A.r, A.i, chain[0].id === A.r.na ? 0 : A.r.n - 1);
      for (let i = 0; i < chain.length; i++) { const n = chain[i], xy = Roads.node(T, n.id); if (n.arc) { const r = Roads.line(T, n.arc); part(r, n.arc.rev ? r.n - 1 : 0, n.arc.rev ? 0 : r.n - 1); } if (n.id[0] === 's') pts.push(xy); }
      part(B.r, last.id === B.r.na ? 0 : B.r.n - 1, B.i);
    }
    pts.push([B.x, B.z], J.b);
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return { pts, len, road: 1 };
  },

  // ---- ways for the cars of the services: the police (79_law.js) and the fire brigade (74_town.js) ----
  // Navi.way(w, [ax, az], [bx, bz], cb): the same search as the player's way (along the roads, A* in slices of a few milliseconds), then
  // through the towns at both ends along their streets (the plan of a settlement, a search on its street mask), then moved to the right lane.
  // cb gets a line { pts, cum, L } (Navi.at reads it). Jobs of an old world are dropped.
  jobs: [],
  way(w, a, b, cb) { const J = this.start(w, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }); J.cb = cb; J.w = w; this.jobs.push(J); return J; },
  work(w) {
    const t = now();
    while (this.jobs.length && now() - t < 5) { const J = this.jobs[0]; if (J.w !== w) { this.jobs.shift(); continue; } if (!this.step(w, J, 3)) break; this.jobs.shift(); const raw = this.ends(w, this.towns(w, J.out.pts)); J.cb(this.line(this.lane(raw)), raw); }
  },
  line(pts) { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, cum, L: cum[cum.length - 1] }; },
  // the point at s along a line: { x, z, yaw (the direction of the line there), i (its piece) }
  at(l, s) {
    const P = l.pts, C = l.cum, n = P.length; if (n < 2) return { x: P[0][0], z: P[0][1], yaw: 0, i: 0 };
    s = clamp(s, 0, l.L); let lo = 0, hi = n - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (C[m] <= s) lo = m; else hi = m - 1; }
    const a = P[lo], b = P[lo + 1], d = C[lo + 1] - C[lo], f = d > 0 ? (s - C[lo]) / d : 0;
    return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), i: lo };
  },
  // a line driven the other way
  back(l) { return this.line(l.pts.slice().reverse()); },
  // keep right: every point but the two ends moves to the right of the way by its third number (the lane of its road or street; none: not
  // on a road). A car that goes +x keeps to −z, as on the home street
  lane(P) {
    if (P.length < 3) return P; const out = [P[0]];
    for (let i = 1; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i - 1][0], dz = P[i + 1][1] - P[i - 1][1], d = Math.hypot(dx, dz) || 1, o = P[i][2] || 0; out.push([P[i][0] + dz / d * o, P[i][1] - dx / d * o]); }
    out.push(P[P.length - 1]); return out;
  },
  // the network ends at the edge of a settlement (or runs straight to its middle): where an end of the way lies in a town, that part goes along its streets
  towns(w, pts) {
    const T = w.T, a = pts[0], b = pts[pts.length - 1], tw = q => { const s = Settle.on && Settle.at(T, q[0], q[1]); return s && s.kind != null && Math.hypot(q[0] - s.x, q[1] - s.z) < s.R - 10 ? s : null; };
    const sa = tw(a), sb = tw(b), inS = (s, q) => Math.hypot(q[0] - s.x, q[1] - s.z) < s.R + 2;
    if (sa && sa === sb) return this.streets(w, sa, a, b) || pts;
    let out = pts;
    if (sb) { let i = 0; while (i < out.length - 1 && !inS(sb, out[i])) i++; const m = this.streets(w, sb, out[i], b); if (m) out = out.slice(0, i).concat(m); }
    if (sa) { let j = out.length - 1; while (j > 0 && !inS(sa, out[j])) j--; const m = this.streets(w, sa, a, out[j]); if (m) out = m.concat(out.slice(j + 1)); }
    return out;
  },
  // the pieces of the way off the roads (from the start to the first road, from the last road to the end, or all of it where there are no
  // roads) go around what a car cannot drive through (Navi.off)
  ends(w, P) {
    const T = w.T, tw = q => { const s = Settle.on && Settle.at(T, q[0], q[1]); return s && s.kind != null && Math.hypot(q[0] - s.x, q[1] - s.z) < s.R - 10; }, n = P.length;
    if (n === 2) return this.off(w, P[0], P[1]) || P;
    let out = P;
    if (!tw(P[n - 1]) && Math.hypot(P[n - 1][0] - P[n - 2][0], P[n - 1][1] - P[n - 2][1]) > 8) { const m = this.off(w, P[n - 2], P[n - 1]); if (m) out = out.slice(0, n - 2).concat(m); }
    if (!tw(P[0]) && Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) > 8) { const m = this.off(w, P[0], P[1]); if (m) out = m.concat(out.slice(2)); }
    return out;
  },
  // a car across the country from a to b: A* on a grid of every second cell around the two points. A cell is closed when something stands up
  // within the half width of a car (a house, a fence, a tree, a rock: any solid block from 2 to 8 cells over the ground, where the world is
  // built; tree trunks from the terrain where it is not) or when the water there is deeper than NAVI_WET cells (a ford is fine). An end in a
  // closed cell moves to the nearest open one. Returns the points (the corners cut where the straight line stays open) or null.
  // wet: the other way round, for a boat: only water at least NAVI_KEEL deep with nothing standing in it (piles, jetties, rocks)
  off(w, a, b, wet) {
    const T = w.T, G = 2, M = 40, x0 = Math.floor(Math.min(a[0], b[0]) - M), z0 = Math.floor(Math.min(a[1], b[1]) - M), nx = Math.ceil((Math.max(a[0], b[0]) + M - x0) / G) + 1, nz = Math.ceil((Math.max(a[1], b[1]) + M - z0) / G) + 1, N = nx * nz;
    if (N > 160000) return null;
    const raw = new Int8Array(N).fill(-1), fr = new Int8Array(N).fill(-1);
    if (!wet) for (const t of T.smalls(x0, z0, x0 + nx * G, z0 + nz * G, [])) { const ci = Math.round((t.x - x0) / G), cj = Math.round((t.z - z0) / G); for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) if (i >= 0 && j >= 0 && i < nx && j < nz) raw[j * nx + i] = 1; }
    const solid = k => { let v = raw[k]; if (v >= 0) return v; const x = x0 + (k % nx) * G, z = z0 + ((k / nx) | 0) * G, h = T.at(x, z), wl = WL; v = wet ? (wl - h < NAVI_KEEL ? 1 : 0) : wl - h > NAVI_WET ? 1 : 0;
      if (!v && Town.loaded(x, z)) { const g = Math.floor(Math.max(h, wl)); for (let y = wet ? g - 1 : g + 2; y <= g + (wet ? 4 : 8) && !v; y++) { const id = w.get(x, y, z); if (id && w.transp[id] !== 2) v = 1; } }
      return raw[k] = v; };
    const open = k => { let v = fr[k]; if (v >= 0) return v; const i = k % nx, j = (k / nx) | 0; v = 1; for (let dj = -2; dj <= 2 && v; dj++) for (let di = -2; di <= 2; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz || solid(jj * nx + ii)) { v = 0; break; } } return fr[k] = v; };
    const near = q => { const i0 = Math.round((q[0] - x0) / G), j0 = Math.round((q[1] - z0) / G); for (let r = 0; r <= 14; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = i0 + di, j = j0 + dj; if (i >= 0 && j >= 0 && i < nx && j < nz && open(j * nx + i)) return j * nx + i; } return -1; };
    const s = near(a); let e = near(b); if (s < 0) return null;
    const xy = k => [x0 + (k % nx) * G, z0 + ((k / nx) | 0) * G], ei = e >= 0 ? e % nx : (b[0] - x0) / G, ej = e >= 0 ? (e / nx) | 0 : (b[1] - z0) / G, hh = k => Math.hypot(k % nx - ei, ((k / nx) | 0) - ej);
    // A* with a binary heap on (f, cell)
    const g = new Float32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), H = [], push = (f, k) => { H.push([f, k]); let i = H.length - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, pop = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < H.length && H[a][0] < H[m][0]) m = a; if (b < H.length && H[b][0] < H[m][0]) m = b; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m; } } return t; };
    g[s] = 0; prev[s] = s; push(hh(s), s); let n = 0, best = s;   // best: the open cell nearest to the end, where a car stops that cannot get there
    while (H.length && n < 30000) { const [f, k] = pop(); if (k === e) break; if (f > g[k] + hh(k) + 1e-3) continue; n++; if (hh(k) < hh(best)) best = k; const i = k % nx, j = (k / nx) | 0;
      for (let d = 0; d < 8; d++) { const ii = i + NAVI_D8[d * 2], jj = j + NAVI_D8[d * 2 + 1]; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue; const q = jj * nx + ii, c = g[k] + (d < 4 ? 1 : 1.4142); if (c >= g[q] || !open(q)) continue; g[q] = c; prev[q] = k; push(c + hh(q), q); } }
    if (e < 0 || prev[e] < 0) e = best;
    const chain = []; for (let k = e; ; k = prev[k]) { chain.push(k); if (k === s) break; } chain.reverse();
    const see = (p, q) => { const pi = p % nx, pj = (p / nx) | 0, qi = q % nx, qj = (q / nx) | 0, m = Math.max(Math.abs(qi - pi), Math.abs(qj - pj)) * 2; for (let k = 1; k < m; k++) if (!open(Math.round(pj + (qj - pj) * k / m) * nx + Math.round(pi + (qi - pi) * k / m))) return false; return true; };
    const out = [a, xy(chain[0])];
    for (let i = 0; i < chain.length - 1;) { let j = Math.min(chain.length - 1, i + 120); while (j > i + 1 && !see(chain[i], chain[j])) j--; out.push(xy(chain[j])); i = j; }
    if (e === Math.round((b[1] - z0) / G) * nx + Math.round((b[0] - x0) / G)) out.push(b);   // the end itself is open: right up to it
    return out;
  },
  // the water joined to a (a swimmer or a boat), searched outwards up to NAVI_SEA cells on a grid of 4 (cells with open water round them):
  // where a police boat sets out (of the cells at least rmin away the one nearest to `to`, the station; the farthest one if none is that far)
  // and its way from there to a, the corners cut. null: a is not on open water, or the water is a pond less than 40 cells across
  sea(w, a, to, rmin) {
    const T = w.T, G = 4, R = NAVI_SEA, n = 2 * R / G + 1, x0 = a[0] - R, z0 = a[1] - R, N = n * n, ok = new Int8Array(N).fill(-1);
    const wet = k => { let v = ok[k]; if (v >= 0) return v; const x = x0 + (k % n) * G, z = z0 + ((k / n) | 0) * G, h = T.at(x, z), wl = WL; v = wl - h >= NAVI_KEEL ? 1 : 0;
      if (v && Town.loaded(x, z)) { const g = Math.floor(wl); for (let y = g - 1; y <= g + 4 && v; y++) { const id = w.get(x, y, z); if (id && w.transp[id] !== 2) v = 0; } }
      return ok[k] = v; };
    const open = k => { const i = k % n, j = (k / n) | 0; if (i < 1 || j < 1 || i > n - 2 || j > n - 2) return 0; for (let d = 0; d < 8; d++) if (!wet((j + NAVI_D8[d * 2 + 1]) * n + i + NAVI_D8[d * 2])) return 0; return wet(k); };
    const c = (n * n - 1) / 2; let s = -1; for (let r = 0; r <= 3 && s < 0; r++) for (let dj = -r; dj <= r && s < 0; dj++) for (let di = -r; di <= r; di++) if (Math.max(Math.abs(di), Math.abs(dj)) === r && open(c + dj * n + di)) { s = c + dj * n + di; break; }
    if (s < 0) return null;
    const prev = new Int32Array(N).fill(-1), Q = new Int32Array(N); let h = 0, t = 0; Q[t++] = s; prev[s] = s;
    const ax = a[0], az = a[1], xy = k => [x0 + (k % n) * G, z0 + ((k / n) | 0) * G];
    let best = -1, bs = 1e9, far = s, fd = 0;
    while (h < t) { const k = Q[h++], i = k % n, j = (k / n) | 0, [x, z] = xy(k), d = Math.hypot(x - ax, z - az);
      if (d > fd) { fd = d; far = k; } if (d >= rmin) { const e = to ? Math.hypot(x - to[0], z - to[1]) : -d; if (e < bs) { bs = e; best = k; } }
      for (let q = 0; q < 8; q++) { const di = NAVI_D8[q * 2], dj = NAVI_D8[q * 2 + 1], m = (j + dj) * n + i + di; if (i + di < 0 || j + dj < 0 || i + di >= n || j + dj >= n || prev[m] >= 0 || !open(m) || di && dj && !(open(j * n + i + di) && open((j + dj) * n + i))) continue; prev[m] = k; Q[t++] = m; } }
    if (best < 0) { if (fd < 40) return null; best = far; }
    const chain = []; for (let k = best; ; k = prev[k]) { chain.push(k); if (k === s) break; }
    const see = (p, q) => { const pi = p % n, pj = (p / n) | 0, qi = q % n, qj = (q / n) | 0, m = Math.max(Math.abs(qi - pi), Math.abs(qj - pj)) * 2; for (let k = 1; k < m; k++) if (!open(Math.round(pj + (qj - pj) * k / m) * n + Math.round(pi + (qi - pi) * k / m))) return false; return true; };
    const out = [xy(chain[0])];
    for (let i = 0; i < chain.length - 1;) { let j = Math.min(chain.length - 1, i + 60); while (j > i + 1 && !see(chain[i], chain[j])) j--; out.push(xy(chain[j])); i = j; }
    out.push([ax, az]); return out;
  },
  // from p to q on the streets of the settlement s: a breadth-first search on its plan (every second cell), then the corners are cut where the
  // straight line keeps off the kerbs, and every corner is moved to the middle of its street (up the clearance: how far the nearest cell that
  // is not a street is). The lane of a point is what the width of its street allows. null when one of the two is far from any street or they
  // are not joined.
  streets(w, s, p, q) {
    const P = Settle.plan(w, s); if (!P || !P.m) return null;
    const G = 2, S = P.S, N = Math.ceil(S / G); let ok = P._drv;
    if (!ok) { ok = P._drv = new Uint8Array(N * N); const m = P.m; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * G, z = j * G; if (x >= S || z >= S) continue; const v = m[z * S + x]; ok[j * N + i] = v === SM.ROAD || v === SM.LINE || v === SM.PLAZA || v === SM.PATH || v === SM.LOT ? 1 : 0; } }
    let cl = P._clr;
    if (!cl) { cl = P._clr = new Uint8Array(N * N); const Q0 = new Int32Array(N * N); let h0 = 0, t0 = 0; for (let c = 0; c < N * N; c++) if (ok[c]) cl[c] = 255; else Q0[t0++] = c;
      while (h0 < t0) { const c = Q0[h0++], i = c % N, j = (c / N) | 0, v = cl[c] + 1; if (v > 15) continue; for (let k = 0; k < 8; k++) { const ii = i + NAVI_D8[k * 2], jj = j + NAVI_D8[k * 2 + 1]; if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue; const n = jj * N + ii; if (cl[n] > v) { cl[n] = v; Q0[t0++] = n; } } }
      for (let c = 0; c < N * N; c++) if (cl[c] === 255) cl[c] = 16; }
    const cell = (x, z) => { const i0 = Math.round((x - P.ox) / G), j0 = Math.round((z - P.oz) / G); for (let r = 0; r <= 24; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = i0 + di, j = j0 + dj; if (i >= 0 && j >= 0 && i < N && j < N && ok[j * N + i]) return j * N + i; } return -1; };
    const c0 = cell(p[0], p[1]), c1 = cell(q[0], q[1]); if (c0 < 0 || c1 < 0) return null;
    const prev = new Int32Array(N * N).fill(-1), Q = new Int32Array(N * N); let h = 0, t = 0; Q[t++] = c1; prev[c1] = c1;
    while (h < t && prev[c0] < 0) { const c = Q[h++], i = c % N, j = (c / N) | 0;
      for (let k = 0; k < 8; k++) { const di = NAVI_D8[k * 2], dj = NAVI_D8[k * 2 + 1], ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue; const n = jj * N + ii; if (prev[n] >= 0 || !ok[n] || di && dj && !(ok[j * N + ii] && ok[jj * N + i])) continue; prev[n] = c; Q[t++] = n; } }
    if (prev[c0] < 0) return null;
    const chain = []; for (let c = c0; ; c = prev[c]) { chain.push(c); if (c === c1) break; }
    const xy = c => [P.ox + (c % N) * G, P.oz + ((c / N) | 0) * G, clamp(cl[c] * G - 5, 0, NAVI_LANE)];
    const see = (a, b, m) => { const ai = a % N, aj = (a / N) | 0, bi = b % N, bj = (b / N) | 0, n = Math.max(Math.abs(bi - ai), Math.abs(bj - aj)) * 2; for (let k = 1; k < n; k++) { const i = Math.round(ai + (bi - ai) * k / n), j = Math.round(aj + (bj - aj) * k / n); if (cl[j * N + i] < m) return false; } return true; };
    const mid = c => { for (let k = 0; k < 8; k++) { const i = c % N, j = (c / N) | 0; let b = c; for (let d = 0; d < 8; d++) { const ii = i + NAVI_D8[d * 2], jj = j + NAVI_D8[d * 2 + 1]; if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue; const n = jj * N + ii; if (cl[n] > cl[b]) b = n; } if (b === c) break; c = b; } return c; };
    const V = [chain[0]];
    for (let i = 0; i < chain.length - 1;) { const m = Math.min(2, cl[chain[i]]); let j = Math.min(chain.length - 1, i + 80); while (j > i + 1 && !see(chain[i], chain[j], Math.min(m, cl[chain[j]]))) j--; V.push(chain[j]); i = j; }
    // the corners to the middle of the street, where the straight pieces next to them still keep off the kerbs
    for (let i = 1; i < V.length - 1; i++) { const c = mid(V[i]); if (c !== V[i] && see(V[i - 1], c, 1) && see(c, V[i + 1], 1)) V[i] = c; }
    const out = [p]; for (const c of V) out.push(xy(c)); out.push(q); return out;
  },
};
const NAVI_WET = 3, NAVI_KEEL = 2, NAVI_SEA = 480, NAVI_LANE = 5, NAVI_D8 = [1, 0, -1, 0, 0, 1, 0, -1, 1, 1, 1, -1, -1, 1, -1, -1];

// ---------- the railways: loops of track past the towns, with stations and level crossings (worlds since GENV.gw 23) ----------
// Like the roads (35_roads.js) everything is a pure function of the seed, computed where it is asked for, nothing stored.
// THE HIERARCHY:
//  1. Regions of RL_G × RL_G cells (4 × 4 settlement cells, the same grid as the airports). The towns and cities of a region, the
//     biggest six, are the stations of its line.
//  2. The line is a closed loop: the towns in their order around the middle of the region, the track passing each of them on the
//     side that faces the middle, RL_OFF cells beyond its edge (beyond the ring road of a city). There the control polygon has a
//     straight piece across the town's direction, so the rounded line (a quadratic B-spline: Chaikin) runs through its middle
//     along it: the platform. Two towns make an oval. The home and the road to town are gone round.
//  3. Between the stations the line is bent at its midpoints towards the cheaper ground (Roads.cost) and rounded far more than a road.
//  4. The height: a gentle grade (RD_CLS[7].sl), cuttings and embankments, bridges over water and gorges (Span), the platforms held
//     at the level of their town, and a held height at every junction with a road (Xing → Rail.junc):
//     a level crossing (barriers and lights, 79_train.js) for tracks and roads with a lane each way; motorways, ring roads, other
//     railways and anything over water or far above or below the track cross it on a bridge.
//  5. The timetable (Rail.tt / Rail.at): trains of a loco and carriages run round the loop one way, stopping at every station; where
//     each one is follows from the world clock (Wx.clock) alone, so does the state of every level crossing.
// The track is a road object of class 7 (r.rail): Terr.at levels the land to it and flags T.rd = 7 (Span.apply / lay), Land.gen
// draws the ballast, the sleepers, the rails and the platforms (Rail.surf / Rail.draw), the bridges come from Span like any road's.
const RL_GW = 23, RL_G = ST_G * 4, RL_W = 8, RL_RAIL = 3.5, RL_PW = [9, 21], RL_PH = 5, RL_PL = 14, RL_OFF = 84, RL_ST = 260;
// RL_W: half width of the bed · RL_RAIL: the rails off the axis (a gauge of 7 cells, 1.4 m) · RL_PW: the platform from/to across ·
// RL_PH: its height over the bed · RL_PL: half its length (points of RD_STEP) · RL_ST: half the straight piece of the control polygon at a station
const RL_SM = 10, RL_TUN = 24, RL_BORE = 21;   // the smoothing window of the grade line (points), the depth under the land where a cutting becomes a tunnel
const RL_V = 60, RL_A = 5, RL_DW = 30, RL_CL = 15;   // top speed (cells/s), acceleration and braking, the stop at a station (s), lights before the train (s)
RD_CLS[7] = { w: RL_W, sk: 46, sl: 1 / 22, ln: 0, md: 0, vl: 0, rail: 1 };
SP_WIN[7] = 10;
// a train: the loco and RL_CARS coaches, each RL_U cells (20 m) long with RL_GAP between them (79_train.js); RL_NOX: the points either side of a
// station with no level crossing (from the train of build 319, 6 units of 62 cells: the worlds keep their crossings)
const RL_CARS = 3, RL_U = 100, RL_GAP = 1.5, RL_LEN = (RL_CARS + 1) * RL_U + RL_CARS * RL_GAP, RL_NOX = 379.5 / 2 / RD_STEP + 6;
const Rail = {
  on: true,
  ok(T) { return this.on && T.gw >= RL_GW && Roads.ok(T); },
  init(T) { return T._rl || (T._rl = { loops: new Map(), xs: new Map() }); },
  // ---- level 1 and 2: the loop of a region ----
  loop(T, rx, rz) {
    const M = this.init(T).loops, k = Roads.key(rx, rz); if (M.has(k)) return M.get(k);
    const q0 = T.q, w0 = WL; T.q = 0; const r = this.make(T, rx, rz); T.q = q0; WL = w0; M.set(k, r); return r;
  },
  make(T, rx, rz) {
    const N = T._rn || Roads.init(T); let S = [];
    for (let gz = rz * 4; gz < rz * 4 + 4; gz++) for (let gx = rx * 4; gx < rx * 4 + 4; gx++) {
      if (Settle.kmax(T, gx, gz) < 1) continue; const s = Settle.cell(T, gx, gz).s; if (s && s.kind >= 1) S.push(s);
    }
    if (!S.length) return this.why = 'towns', null;
    S.sort((a, b) => b.R - a.R || a.gx - b.gx || a.gz - b.gz); if (S.length > 6) S.length = 6;
    const hz = N.hz, k = T.link, O = [[hz[0] - 120, hz[1] - 120, hz[2] + 120, hz[3] + 120]]; if (k) O.push([k.x - 90, k.z1 - 60, k.x + 90, k.z0 + 20]);
    if (Air.ok(T)) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const A = Air.site(T, rx + dx, rz + dz); if (A) O.push([A.x0 + AIR_SK - 80, A.z0 + AIR_SK - 80, A.x1 - AIR_SK + 80, A.z1 - AIR_SK + 80]); }   // the airports (38_air.js)
    const inO = (x, z, m) => O.some(o => x > o[0] - m && x < o[2] + m && z > o[1] - m && z < o[3] + m);
    // the passing points: each town on the side facing the middle; a town that would put it into another town, into the home or
    // too near the middle (the loop would pass through it) drops out, the smallest first
    let W;
    for (;;) {
      if (S.length < 2) break;
      let cx = 0, cz = 0; for (const s of S) { cx += s.x; cz += s.z; } cx /= S.length; cz /= S.length;
      W = S.map(s => { let dx = cx - s.x, dz = cz - s.z, d = Math.hypot(dx, dz); if (d < 1) { dx = 1; dz = 0; d = 1; } const o = s.R + (s.kind === 2 ? RD_RING : 0) + RL_OFF; return { s, x: s.x + dx / d * o, z: s.z + dz / d * o, ux: dx / d, uz: dz / d, d, o, a: Math.atan2(s.z - cz, s.x - cx) }; });
      let bad = -1;
      for (let i = W.length - 1; i >= 0 && bad < 0; i--) { const w = W[i]; if (inO(w.x, w.z, RL_ST) || S.length > 2 && w.d < w.o + 320 || S.some(o => o !== w.s && Math.hypot(w.x - o.x, w.z - o.z) < o.R + RL_OFF) || S.length > 2 && W.some((v, j) => j < i && Math.hypot(v.x - w.x, v.z - w.z) < 2 * RL_ST + 360)) bad = i; }   // (the smaller of two towns whose platforms would overlap drops out)
      if (bad < 0) break; S = S.filter((s, i) => i !== bad);
    }
    if (S.length === 2) {   // two towns so close that their platforms would overlap: the line serves the bigger one
      const [A, B] = S, d = Math.hypot(B.x - A.x, B.z - A.z); if (d < A.R + B.R + 2 * RL_OFF + 2 * RL_ST + 360) S = [A];
    }
    if (S.length === 1) {   // one town: the line passes it and turns back far round that side, the side the land allows
      const s0 = S[0], o = s0.R + (s0.kind === 2 ? RD_RING : 0) + RL_OFF; let w = null;
      for (let q = 0; q < 4 && !w; q++) { const a = (hash2(rx, rz, 518) + q / 4) * 2 * Math.PI, nx = Math.cos(a), nz = Math.sin(a), A = { s: s0, x: s0.x + nx * o, z: s0.z + nz * o, ux: -nx, uz: -nz, o }; if (!inO(A.x, A.z, RL_ST)) w = [A, nx, nz]; }
      if (!w) return this.why = 'one', null;
      const [A, nx, nz] = w, ex = -nz, ez = nx, K = 1100;
      W = [A, { x: A.x + ex * 700 + nx * K * .7, z: A.z + ez * 700 + nz * K * .7 }, { x: A.x + nx * K, z: A.z + nz * K }, { x: A.x - ex * 700 + nx * K * .7, z: A.z - ez * 700 + nz * K * .7 }];
    }
    else W.sort((a, b) => a.a - b.a);
    if (W.length === 2) {   // two towns: both passed on the same side, the line turns back far round that side
      const [A, B] = W, L = Math.hypot(B.s.x - A.s.x, B.s.z - A.s.z), ex = (B.s.x - A.s.x) / L, ez = (B.s.z - A.s.z) / L; let nx = -ez, nz = ex;
      if (hash2(rx, rz, 517) < .5) { nx = -nx; nz = -nz; }
      const pa = (w, sg) => { const o = w.o; w.x = w.s.x + nx * o; w.z = w.s.z + nz * o; w.ux = -nx; w.uz = -nz; }; pa(A); pa(B);
      if (inO(A.x, A.z, RL_ST) || inO(B.x, B.z, RL_ST)) { nx = -nx; nz = -nz; pa(A); pa(B); }
      const K = Math.max(700, L * .45);
      W = [A, B, { x: B.x + ex * 600 + nx * K * .7, z: B.z + ez * 600 + nz * K * .7 }, { x: (A.x + B.x) / 2 + nx * K, z: (A.z + B.z) / 2 + nz * K }, { x: A.x - ex * 600 + nx * K * .7, z: A.z - ez * 600 + nz * K * .7 }];
    }
    // the control polygon: at each town a straight piece across its direction (the platform), then round the home and the road to town
    const P = [], st = [];
    for (let i = 0; i < W.length; i++) {
      const w = W[i]; if (!w.s) { P.push([w.x, w.z]); continue; }
      const pv = W[(i + W.length - 1) % W.length], nx = W[(i + 1) % W.length]; let tx = -w.uz, tz = w.ux; if (tx * (nx.x - pv.x) + tz * (nx.z - pv.z) < 0) { tx = -tx; tz = -tz; }
      if (Math.hypot(nx.x - w.x, nx.z - w.z) < 2 * RL_ST + 360 || Math.hypot(pv.x - w.x, pv.z - w.z) < 2 * RL_ST + 360) return this.why = 'overlap', null;   // two platforms would overlap
      P.push([w.x - tx * RL_ST, w.z - tz * RL_ST], [w.x + tx * RL_ST, w.z + tz * RL_ST]); st.push({ s: w.s, x: w.x, z: w.z, tx, tz });
    }
    for (const o of O) for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length]; if (!Roads.hits(a[0], a[1], b[0], b[1], o)) continue;
      const m = 260, C = [[o[0] - m, o[1] - m], [o[2] + m, o[1] - m], [o[2] + m, o[3] + m], [o[0] - m, o[3] + m]], ok = (p, q) => !Roads.hits(p[0], p[1], q[0], q[1], o);
      let best = null, bl = 1e18;
      for (let c = 0; c < 4; c++) { const p = C[c]; if (ok(a, p) && ok(p, b)) { const l = Math.hypot(p[0] - a[0], p[1] - a[1]) + Math.hypot(b[0] - p[0], b[1] - p[1]); if (l < bl) { bl = l; best = [p]; } } }
      if (!best) for (let c = 0; c < 4; c++) for (const e of [1, 3]) { const p = C[c], q = C[(c + e) % 4]; if (ok(a, p) && ok(p, q) && ok(q, b)) { const l = Math.hypot(p[0] - a[0], p[1] - a[1]) + Math.hypot(q[0] - p[0], q[1] - p[1]) + Math.hypot(b[0] - q[0], b[1] - q[1]); if (l < bl) { bl = l; best = [p, q]; } } }
      if (!best) return this.why = 'detour', null; P.splice(i + 1, 0, ...best); i += best.length;
    }
    // the line: bent towards the cheaper ground between the corners, around the airports, rounded hard
    let V = [];
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; V.push(a[0], a[1]); this.bend(T, N, a[0], a[1], b[0], b[1], 0, V); }
    V.push(P[0][0], P[0][1]); V = Air.dodge(T, V, null);
    V = this.round(V, 5); V.push(V[0], V[1]);
    const r = Roads.mk('rl' + Roads.key(rx, rz), 7, V, null, null, true); if (r.len < 3000) return this.why = 'short', null;
    { const n = r.n, ex = r.px[n - 1] - r.px[0], ez = r.pz[n - 1] - r.pz[0], d = Math.hypot(ex, ez);   // closed: the last point is the first
      if (d > .01) { const k = d < 6 ? n : n + 1, X = new Float32Array(k), Z = new Float32Array(k); X.set(r.px.subarray(0, k - 1)); Z.set(r.pz.subarray(0, k - 1)); X[k - 1] = r.px[0]; Z[k - 1] = r.pz[0]; r.px = X; r.pz = Z; r.n = k; r.len = (k - 1) * RD_STEP; } } r.rail = 1; r.rx = rx; r.rz = rz; r.x0 -= 16; r.z0 -= 16; r.x1 += 16; r.z1 += 16;   // the bbox covers the platforms
    // the stations: the point of the line nearest to each passing point, the platform on the town's side
    r.st = []; r.wd = new Float32Array(r.n).fill(RL_W);
    for (const q of st) {
      let bi = 0, bd = 1e18; for (let i = 0; i < r.n - 1; i++) { const d = (r.px[i] - q.x) ** 2 + (r.pz[i] - q.z) ** 2; if (d < bd) { bd = d; bi = i; } }
      const i1 = Math.min(r.n - 1, bi + 1), side = (r.px[i1] - r.px[bi]) * (q.s.z - r.pz[bi]) - (r.pz[i1] - r.pz[bi]) * (q.s.x - r.px[bi]) < 0 ? -1 : 1;
      r.st.push({ i: bi, s: q.s, side, y: q.s.y, name: q.s.name });
      for (let d = -RL_PL - 1; d <= RL_PL + 1; d++) r.wd[this.wrap(r, bi + d)] = RL_PW[1] + 1;
    }
    r.st.sort((a, b) => a.i - b.i);
    return r;
  },
  // the midpoint bending of a road (Roads.bend), gentler: rails do not wind
  bend(T, N, px, pz, qx, qz, dep, out) {
    const L = Math.hypot(qx - px, qz - pz); if (L < 700 || dep > 3) return;
    const mx = (px + qx) / 2, mz = (pz + qz) / 2, nx = -(qz - pz) / L, nz = (qx - px) / L;
    let bx = mx, bz = mz, bc = 1e18;
    for (const f of [0, .08, -.08, .16, -.16, .24, -.24]) { const x = mx + nx * f * L, z = mz + nz * f * L, c = (this.cost(T, N, px, pz, x, z) + this.cost(T, N, x, z, qx, qz)) * (1 + Math.abs(f) * .4); if (c < bc) { bc = c; bx = x; bz = z; } }
    this.bend(T, N, px, pz, bx, bz, dep + 1, out); out.push(bx, bz); this.bend(T, N, bx, bz, qx, qz, dep + 1, out);
  },
  // Chaikin on a closed polygon (the last point repeats the first): the quadratic B-spline, through the middle of every edge
  round(V, it) {
    let P = V.slice(0, V.length - 2);
    for (let k = 0; k < it; k++) { const n = P.length >> 1, Q = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = P[i * 2], az = P[i * 2 + 1], bx = P[j * 2], bz = P[j * 2 + 1]; Q.push(ax * .75 + bx * .25, az * .75 + bz * .25, ax * .25 + bx * .75, az * .25 + bz * .75); } P = Q; }
    return P;
  },
  wrap(r, i) { const P = r.n - 1; return ((Math.round(i) % P) + P) % P; },
  // every loop whose line may pass the rectangle
  cand(T, x0, z0, x1, z1, out) {
    if (!this.ok(T)) return out;
    for (let rz = Math.floor(z0 / RL_G) - 1; rz <= Math.floor(z1 / RL_G) + 1; rz++) for (let rx = Math.floor(x0 / RL_G) - 1; rx <= Math.floor(x1 / RL_G) + 1; rx++) {
      const r = this.loop(T, rx, rz); if (r && r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) out.push(r);
    }
    return out;
  },
  // the loops around a rectangle with their heights (the maps, the trains)
  list(T, x0, z0, x1, z1, hy) {
    const L = this.cand(T, x0, z0, x1, z1, []); if (hy && L.length) { const N = T._rn || Roads.init(T), q0 = T.q, w0 = WL; T.q = 0; for (const r of L) this.prof(T, N, r); T.q = q0; WL = w0; }
    return L;
  },
  // the grade line of a loop before the junctions: the land smoothed and within the grade, held at the platforms and at the settlements
  // it passes through. It depends on the loop alone, so every junction on the loop takes its height from it (Rail.junc): the roads come to
  // the track, and the junctions never ask the track for steps it cannot climb.
  pre0(T, r) {
    if (r.p0) return r.p0;
    const q0 = T.q, w0 = WL; T.q = 0;
    const n = r.n, m = n - 1, s = RD_CLS[7].sl * RD_STEP, px = r.px, pz = r.pz, g = new Float32Array(n), gn = new Float32Array(n), wl = new Float32Array(n), wet = new Uint8Array(n), hy = new Float32Array(n);
    for (let i = 0; i < m; i++) { const h = T.nat(px[i], pz[i]); gn[i] = h; wl[i] = WL; g[i] = Math.max(WL + 3, h); wet[i] = h < WL - 1 ? 1 : 0; }
    const at = i => (i % m + m) % m;
    for (let i = 0; i < m; i++) hy[i] = g[i];
    for (let it = 0; it < 3; it++) { const c = hy.slice(0, m), W = RL_SM; let acc = 0; for (let j = -W; j <= W; j++) acc += c[at(j)]; for (let i = 0; i < m; i++) { hy[i] = acc / (2 * W + 1); acc += c[at(i + W + 1)] - c[at(i - W)]; } }
    for (let i = 0; i < m; i++) if (wet[i]) hy[i] = Math.max(hy[i], wl[i] + 7);
    // within the grade: the higher points come down and the lower go up in turn, twice round both ways
    for (let rep = 0; rep < 2; rep++) {
      for (let k = 0; k < 2 * m; k++) { const i = at(k), j = at(k - 1); if (hy[i] > hy[j] + s) hy[i] = hy[j] + s; }
      for (let k = 2 * m; k > 0; k--) { const i = at(k), j = at(k + 1); if (hy[i] > hy[j] + s) hy[i] = hy[j] + s; }
      for (let i = 0; i < m; i++) if (wet[i]) hy[i] = Math.max(hy[i], wl[i] + 7);
      for (let k = 0; k < 2 * m; k++) { const i = at(k), j = at(k - 1); if (hy[i] < hy[j] - s) hy[i] = hy[j] - s; }
      for (let k = 2 * m; k > 0; k--) { const i = at(k), j = at(k + 1); if (hy[i] < hy[j] - s) hy[i] = hy[j] - s; }
    }
    hy[m] = hy[0]; gn[m] = gn[0]; g[m] = g[0]; wl[m] = wl[0]; wet[m] = wet[0];
    // held: the platforms at the level of their towns; a settlement the line passes through (a village, a town of the next region) level with it
    const H = [];
    for (const q of r.st) H.push({ c: q.i, y: q.y, k: RL_PL + 2, kb: 0, j: { up: -1 } });
    for (let i = 0; i < m; i++) {
      const o = Settle.at(T, px[i], pz[i]); if (!o || Math.hypot(px[i] - o.x, pz[i] - o.z) > o.R + 40) continue;
      let j = i; while (j + 1 < m && Settle.at(T, px[j + 1], pz[j + 1]) === o && Math.hypot(px[j + 1] - o.x, pz[j + 1] - o.z) <= o.R + 40) j++;
      H.push({ c: (i + j) / 2, y: o.y, k: (j - i) / 2 + 2, kb: 0, j: { up: -1 } }); i = j;
    }
    Span.hold({ n, hy, closed: true }, H, s); hy[m] = hy[0];
    T.q = q0; WL = w0;
    r.p0 = hy; r.H0 = H; r.gn = gn; r.wl = wl; r.g0 = g; r.wet = wet;
    return hy;
  },
  // ... and where another loop crosses it, one of the two goes over the other (Rail.junc decides from both grade lines above)
  pre(T, r) {
    if (r.pre) return r.pre;
    const p0 = this.pre0(T, r), N = T._rn || Roads.init(T), H = r.H0.slice(); let any = 0;
    for (const o of this.cand(T, r.x0, r.z0, r.x1, r.z1, [])) if (o !== r) for (const j of Xing.pair(T, N, r, o)) { const me = j.A === r, c = me ? j.iA : j.iB, y = me ? j.yA : j.yB; if (Math.abs(y - this.yat(T, r, c, 1)) > .05) { H.push({ c, y, k: 2, kb: 0, j: { up: -1 } }); any = 1; } }
    if (!any) return r.pre = p0;
    const hy = p0.slice(); Span.hold({ n: r.n, hy, closed: true }, H, RD_CLS[7].sl * RD_STEP); hy[r.n - 1] = hy[0];
    return r.pre = hy;
  },
  // ---- level 4: the heights of a loop ----
  // The grade line is the land smoothed over a long window (about 170 cells each way), within the grade of the class: the track does
  // not climb every hill nor dive into every dip. Where it runs far above the land it is a bridge (a viaduct), where far below a tunnel
  // (RL_TUN), less is an embankment or a cutting. Then the holds: platforms at their town's level, junctions at theirs.
  prof(T, N, r) {
    if (r.hy) return r;
    const pre = this.pre(T, r), n = r.n, m = n - 1, s = RD_CLS[7].sl * RD_STEP, g = r.g0, wet = r.wet, br = new Uint8Array(n), tn = new Uint8Array(n), hy = pre.slice();
    r.hy = hy; r.br = br; r.rtun = tn;
    const H = r.H0.slice();
    const XH = Xing.holds(T, N, r); for (const h of XH) H.push(h);
    // a junction that takes the track at its grade line holds it there without a flat piece (the road is the one that levels out)
    Span.hold(r, H.map(h => Math.abs(h.y - this.yat(T, r, h.c)) < .05 ? Object.assign({}, h, { k: 0 }) : h), s); hy[m] = hy[0];
    const near = i => { for (const q of r.st) { let d = Math.abs(i - q.i); d = Math.min(d, m - d); if (d <= RL_PL + 2) return true; } for (const h of XH) { let d = Math.abs(i - h.c); d = Math.min(d, m - d); if (d <= h.k + 2) return true; } return false; };
    for (let i = 0; i < m; i++) { if (near(i)) continue; if (wet[i] || hy[i] - g[i] > SP_BRH && !Span.emb(H, i, n, true)) br[i] = 1; else if (g[i] - hy[i] > RL_TUN) tn[i] = 1; }
    for (let i = 0; i < m; i++) if (tn[i]) { let j = i; while (j + 1 < m && tn[j + 1]) j++; if (j - i < 3) for (let q = i; q <= j; q++) tn[q] = 0; i = j; }   // a short tunnel is a cutting
    br[m] = br[0]; tn[m] = tn[0];
    Span.force(r, H); Span.runs(T, r);
    // the level crossings of the loop
    r.xs = []; for (const h of XH) { const j = h.j; if (j.lc) r.xs.push(j); }
    return r;
  },
  // the price of a straight piece for a railway: like a road's (Roads.cost), but every climb costs three times as much
  cost(T, N, px, pz, qx, qz) {
    const L = Math.hypot(qx - px, qz - pz), n = Math.max(2, Math.ceil(L / 150)), o = N.o; let c = Roads.cost(T, N, px, pz, qx, qz, null, null), h0 = 0;
    for (let i = 0; i <= n; i++) { Roads.lat(T, N, px + (qx - px) * i / n, pz + (qz - pz) * i / n, o); if (i) c += Math.abs(o[0] - h0) * 32 + o[2] * 30 * L / (n + 1); h0 = o[0]; }
    return c;
  },
  // ---- Xing.make for a pair with a railway: a level crossing or a bridge ----
  // The track keeps its grade line (Rail.pre) and the road comes to it: level with it, over it or under it. Only a road held at a
  // town's level moves the track (as little as it can).
  // how far the grade line of loop R may move at point i: the grade from its platforms and settlements
  slack(T, R, i) { this.pre0(T, R); const s = RD_CLS[7].sl * RD_STEP, P = R.n - 1; let m = 1e3; for (const h of R.H0) { let d = Math.abs(i - h.c); d = Math.min(d, P - d); m = Math.min(m, Math.max(0, d - h.k) * s); } return m; },
  yat(T, R, i, z) { const p = z ? this.pre0(T, R) : this.pre(T, R), a = Math.floor(i), f = i - a; return p[this.wrap(R, a)] * (1 - f) + p[this.wrap(R, a + 1)] * f; },
  junc(X, T, A, B, iA, iB, x, z) {
    const ta = X.tan(A, iA), tb = X.tan(B, iB), sn = Math.abs(ta[0] * tb[1] - ta[1] * tb[0]), y0n = T.nat(x, z), gr = T.gw >= GRADE_GW, yp = gr ? Span.gnd(T, x, z) : y0n, low = y => gr ? y - yp <= 8 : Math.abs(y - y0n) <= 8, wet = y0n < WL - 1, yg = wet ? WL + 7 : Math.max(WL + 3, y0n), lo = wet ? WL + 7 : WL + 3;
    const rA = !!A.rail, R = rA ? A : B, O = rA ? B : A, iR = rA ? iA : iB, iO = rA ? iB : iA;
    const pO = O.rail ? null : X.pin(O, iO), nO = pO == null && !O.rail ? X.npin(O, iO) : null, yR = this.yat(T, R, iR, O.rail), fO = O.rail ? this.yat(T, O, iO, 1) : pO != null ? pO : X.free(T, O, iO);
    const nJ = O.rail ? null : X.jpin(T, O, iO, (RD_CLS[O.cls].w + RL_W + 12) / Math.max(.42, sn) / RD_STEP);   // an interchange on the road close by holds it at its level
    const rch = (n, y) => n ? clamp(y, n.y - n.d * n.s, n.y + n.d * n.s) : y, rO = y => rch(nJ, rch(nO, y));
    const j = { x, z, A, B, iA, iB, ta, tb, sn, ty: XG.CROSS, st: '', up: -1, yA: 0, yB: 0, rr: 0, isl: [], rmp: null, key: A.key + '|' + B.key + '@' + Math.round(x) + ',' + Math.round(z), lc: 0 };
    const set = (yr, yo) => { if (rA) { j.yA = yr; j.yB = yo; } else { j.yA = yo; j.yB = yr; } };
    // no level crossing where a train stands at a platform: there the road goes over the track
    const P = R.n - 1, atSt = R.st && R.st.some(q => { const d = Math.abs(iR - q.i); return Math.min(d, P - d) <= RL_NOX; });
    const big = O.rail || O.ring || O.cls >= 3 || wet || sn < .3 || atSt;
    if (!big && Math.abs(yR - fO) <= 14 && Math.abs(pO != null ? pO - yR : rO(yR) - yR) <= 2) {   // a level crossing: the track and the road at one height
      const y = pO != null ? pO : yR; set(y, y); j.lc = 1;
      return j;
    }
    // a bridge: the road over the track (motorways, rings, a road high above, a track on the ground), or the track over the road
    let yr = yR, yo, up;   // up: the track is the upper one
    if (O.rail) {   // two loops: the same one goes over at every crossing of the pair, the one that runs higher there on the whole
      const o = [], A0 = R.key < O.key ? R : O, B0 = A0 === R ? O : R; let d = 0; Roads.cross(A0, B0, o);
      for (let q = 0; q < o.length; q += 3) d += this.yat(T, R, X.near(R, o[q + 1], o[q + 2]), 1) - this.yat(T, O, X.near(O, o[q + 1], o[q + 2]), 1);
      up = d > 0 || d === 0 && R.key > O.key; const D = Math.max(0, up ? fO + XG_CLR - yR : yR + XG_CLR - fO), sR = this.slack(T, R, iR), sO = this.slack(T, O, iO), a = D * sR / (sR + sO + 1e-6);   // shared by the free room of each
      yr = yR + (up ? a : -a); yo = fO + (up ? a - D : D - a); }
    else if (pO != null) { if (Math.abs(pO + XG_CLR - yR) < Math.abs(pO - XG_CLR - yR) || pO - XG_CLR < lo) { up = 1; yr = Math.max(yR, pO + XG_CLR); } else { up = 0; yr = Math.min(yR, pO - XG_CLR); } yo = pO;
      if (Math.abs(yr - yR) > this.slack(T, R, iR) + 2 && Math.abs(pO - yR) <= 2 && !wet && low(yR)) { set(pO, pO); j.lc = 1; return j; } }   // (the track cannot leave its platform: the road crosses it level)
    else {
      up = !big && fO < yR - XG_CLR / 2 && yR - XG_CLR >= lo ? 1 : 0;
      yo = up ? yR - XG_CLR : yR + XG_CLR;
      if (nO || nJ) {   // a road held close by (a settlement, an interchange): the side it can reach, and if it reaches neither, the track
        // moves to it (within the slack its platforms leave), as it does for a road held at a town's level
        const opt = u => { const o = rO(u ? yR - XG_CLR : yR + XG_CLR), t = u ? Math.max(yR, o + XG_CLR) : Math.min(yR, o - XG_CLR); return { u, o, t, c: Math.abs(t - yR) + ((u ? o : t) < lo ? 1e9 : 0) }; };
        const a = opt(1), b = opt(0), m = (up ? a : b).c <= 1 ? (up ? a : b) : a.c < b.c ? a : b;
        if (m.c < 1e9 && m.c <= Math.max(1, this.slack(T, R, iR))) { up = m.u; yo = m.o; yr = m.t; }
        else if (Math.abs(rO(yR) - yR) <= 2 && !O.ring && !wet && low(yR)) { set(yR, yR); j.lc = 1; return j; }   // neither: a road held at the track's own level (it leaves a town beside its station) crosses it level, never a cliff (on the ground: not where both would be bridges. Since GRADE_GW the ground of a town is its pad, and in a cutting, with the land above both, they cross level too: before, the road went over the track there and left a cliff to the junction it is held at)
        else if (m.c < 1e9) { up = m.u; yo = up ? yR - XG_CLR : yR + XG_CLR; }
      }
    }
    j.ty = XG.FLY; set(yr, yo); j.up = up ? (rA ? 0 : 1) : (rA ? 1 : 0);
    if (Math.max(yr, yo) <= yg + 4) j.ty = XG.UNDER;
    return j;
  },
  // a height y the track can have at point i: within its grade of the platforms of its stations
  reach(R, i, y) {
    if (!R.rail || !R.st) return y; const s = RD_CLS[7].sl * RD_STEP, P = R.n - 1;
    for (const q of R.st) { let d = Math.abs(i - q.i); d = Math.min(d, P - d); d -= RL_PL + 2; if (d <= 0) return q.y; y = clamp(y, q.y - d * s, q.y + d * s); }
    return y;
  },
  // ---- Land.gen: what a cell of the track is made of ----
  // the station of loop r at point t (cells along), or null; l: across (signed), on the platform side?
  station(r, t) { if (!r || !r.st) return null; const P = (r.n - 1) * RD_STEP; for (const q of r.st) { let d = Math.abs(t - q.i * RD_STEP); d = Math.min(d, P - d); if (d <= RL_PL * RD_STEP) return q; } return null; },
  // 0 ballast · 1 a sleeper · 2 the platform · 3 its edge · 4 bare gravel beside the bed
  surf(r, l, t, x, z) {
    const a = Math.abs(l), q = this.station(r, t);
    if (q && l * q.side > 0 && a >= RL_PW[0] && a <= RL_PW[1]) return a < RL_PW[0] + 1 ? 3 : 2;
    if (a <= RL_RAIL + 1.6 && ((t % 3) + 3) % 3 < 1.2) return 1;
    return a <= RL_W - 1 ? 0 : 4;
  },
  pal(L) {
    if (L._rlP) return L._rlP; const b = (m, c) => L.bid(m, c);
    return L._rlP = { bal: b(MAT.stone, '#7d776f'), bal2: b(MAT.stone, '#948d84'), slp: b(MAT.wood, '#5b4433'), rail: b(MAT.metal, '#c3c7cd'), plat: b(MAT.concrete, '#bdb9b0'), edge: b(MAT.plain, '#e8d24a'),
      roof: b(MAT.roof, '#5c6670'), tun: b(MAT.concrete, '#8c8a85'), port: b(MAT.stone, '#7a6f62'), post: b(MAT.metal, '#3e4650'), bench: b(MAT.wood, '#8a5a36'), sign: b(MAT.plain, '#2f5fa8'), glow: L.B.glow };
  },
  // the cells of the track: the rails one cell over the bed, the platform, its roof, lamps and a bench (the "made" phase of Land.gen)
  // C(k, i) gives the cell's [class, l, t, road object, height, on the ground]; rl(k, i): the rails under a road (a level crossing)
  draw(L, X0, Z0, put, C) {
    const P = this.pal(L);
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
      const c = C(k, i); if (!c) continue; const [l, t, r, h, tun] = c, x = X0 + i, z = Z0 + k, a = Math.abs(l);
      if (tun) {   // a tunnel: the bore through the rock, lined with concrete, a lamp now and then; a stone portal at each end
        const top = h + RL_BORE, j = Math.floor(t / RD_STEP), m = r.n - 1, end = !r.rtun[this.wrap(r, j - 1)] || !r.rtun[this.wrap(r, j + 2)];
        put(x, h - 1, z, a <= RL_RAIL + 1.6 && ((t % 3) + 3) % 3 < 1.2 ? P.slp : P.bal);
        if (a <= RL_W) for (let y = h; y < top; y++) put(x, y, z, 0);
        if (a > RL_W) for (let y = h - 1; y <= top; y++) put(x, y, z, end ? P.port : P.tun); else put(x, top, z, end ? P.port : P.tun);
        if (end) for (let y = top + 1; y < top + 4; y++) put(x, y, z, P.port);
        if (a > RL_W - 1 && a <= RL_W && ((t % 48) + 48) % 48 < 1) put(x, h + 12, z, P.glow);
        if (Math.abs(a - RL_RAIL) < .5) put(x, h, z, P.rail);
        void m; continue;
      }
      if (Math.abs(a - RL_RAIL) < .5) put(x, h, z, P.rail);
      const q = this.station(r, t); if (!q || l * q.side <= 0 || a < RL_PW[0] || a > RL_PW[1]) continue;
      const P0 = (r.n - 1) * RD_STEP; let u = t - q.i * RD_STEP; if (u > P0 / 2) u -= P0; if (u < -P0 / 2) u += P0;   // along the platform from its middle
      for (let y = h; y < h + RL_PH - 1; y++) put(x, y, z, P.plat);
      put(x, h + RL_PH - 1, z, a < RL_PW[0] + 1 ? P.edge : P.plat);
      const y0 = h + RL_PH, ru = Math.abs(u) < 150;   // the roof over the middle of the platform
      if (ru && Math.abs(a - 17) < .5 && ((u % 24) + 24) % 24 < 1) for (let y = y0; y < y0 + 17; y++) put(x, y, z, P.post);
      if (ru && a >= RL_PW[0] + 2) { put(x, y0 + 17, z, P.roof); if (a > RL_PW[1] - 1) put(x, y0 + 16, z, P.roof); }
      if (ru && Math.abs(a - 19) < .5 && ((u % 24) + 24) % 24 >= 8 && ((u % 24) + 24) % 24 < 16) { put(x, y0, z, P.bench); put(x, y0 + 1, z, P.bench); }
      if (Math.abs(a - 15) < .5 && Math.abs(Math.abs(u) - 190) < .5) { for (let y = y0; y < y0 + 15; y++) put(x, y, z, P.post); put(x, y0 + 15, z, P.glow); }   // a lamp at each end
      if (Math.abs(u) < 7 && Math.abs(a - 17) < .5) for (let y = y0 + 11; y < y0 + 15; y++) put(x, y, z, P.sign);   // the name board
    }
  },
  // ---- the timetable ----
  // Trains run round the loop the way its points go. A train stops with its middle at the middle of each platform for RL_DW seconds.
  // tt.seg: the runs between the stops: s0 (where the head stands), D (cells), t0 (when it leaves), tr (the run takes); tt.P the period
  tt(r) {
    if (r.tt) return r.tt; const L = (r.n - 1) * RD_STEP, seg = [], ns = r.st.length; let t = 0;
    for (let k = 0; k < ns; k++) {
      const s0 = (r.st[k].i * RD_STEP + RL_LEN / 2) % L, s1 = (r.st[(k + 1) % ns].i * RD_STEP + RL_LEN / 2) % L, D = ((s1 - s0) % L + L) % L || L;
      t += RL_DW; seg.push({ s0, D, t0: t, tr: this.runT(D), k }); t += seg[k].tr;
    }
    const m = clamp(Math.round(L / 9000), 1, 4);
    return r.tt = { L, seg, P: t, m, ph: hash2(r.rx, r.rz, 515) * t };
  },
  runT(D) { const sa = RL_V * RL_V / (2 * RL_A); return D >= 2 * sa ? D / RL_V + RL_V / RL_A : 2 * Math.sqrt(D / RL_A); },
  // how far a run of D cells has come after tau seconds, and the speed
  runS(D, tau) {
    const sa = RL_V * RL_V / (2 * RL_A);
    if (D < 2 * sa) { const tm = Math.sqrt(D / RL_A), vm = RL_A * tm; return tau < tm ? [RL_A * tau * tau / 2, RL_A * tau] : (u => [D - RL_A * u * u / 2, RL_A * u])(Math.max(0, 2 * tm - tau)); }
    const ta = RL_V / RL_A, tc = (D - 2 * sa) / RL_V;
    if (tau < ta) return [RL_A * tau * tau / 2, RL_A * tau];
    if (tau < ta + tc) return [sa + (tau - ta) * RL_V, RL_V];
    const u = Math.max(0, 2 * ta + tc - tau); return [D - RL_A * u * u / 2, RL_A * u];
  },
  // the inverse: when a run reaches s (0..D)
  runTo(D, s) {
    const sa = RL_V * RL_V / (2 * RL_A);
    if (D < 2 * sa) { const tm = Math.sqrt(D / RL_A); return s <= D / 2 ? Math.sqrt(2 * s / RL_A) : 2 * tm - Math.sqrt(2 * Math.max(0, D - s) / RL_A); }
    const ta = RL_V / RL_A, tc = (D - 2 * sa) / RL_V;
    if (s <= sa) return Math.sqrt(2 * s / RL_A); if (s <= D - sa) return ta + (s - sa) / RL_V; return 2 * ta + tc - Math.sqrt(2 * Math.max(0, D - s) / RL_A);
  },
  // train j of loop r at world clock S: { s (the head along the loop, cells), v, k (the station it stands at, or -1), left (s to departure) }
  at(r, j, S) {
    const tt = this.tt(r); if (!tt.seg.length) return null; let t = ((S + tt.ph + j * tt.P / tt.m) % tt.P + tt.P) % tt.P;
    for (const g of tt.seg) {
      if (t < g.t0) return { s: g.s0, v: 0, k: g.k, left: g.t0 - t };
      if (t < g.t0 + g.tr) { const [d, v] = this.runS(g.D, t - g.t0); return { s: (g.s0 + d) % tt.L, v, k: -1, left: 0 }; }
    }
    const g = tt.seg[0]; return { s: g.s0, v: 0, k: 0, left: tt.P - t + g.t0 };
  },
  // the time within the period when the head of train 0 reaches s (cells along the loop)
  when(r, s) {
    const tt = this.tt(r), L = tt.L; s = (s % L + L) % L;
    for (const g of tt.seg) { const d = ((s - g.s0) % L + L) % L; if (d <= g.D) return g.t0 + this.runTo(g.D, d); }
    return 0;
  },
  // the state of a level crossing at point s of the loop at clock S: { on (the lights flash), k (0 up … 1 the barriers down), t (s until the next train is there) }
  xstate(r, s, S) {
    const tt = this.tt(r), ta = this.when(r, s), tb = this.when(r, s + RL_LEN + 6); let on = false, k = 0, nx = 1e9;
    for (let j = 0; j < tt.m; j++) {
      const t = ((S + tt.ph + j * tt.P / tt.m) % tt.P + tt.P) % tt.P, mod = v => (v % tt.P + tt.P) % tt.P, d1 = mod(ta - t), occ = mod(t - ta) <= mod(tb - ta), d2 = mod(t - tb);
      if (!occ) nx = Math.min(nx, d1);
      if (occ) { on = true; k = 1; }
      else if (d1 < RL_CL) { on = true; k = Math.max(k, clamp((RL_CL - d1 - 4) / 4, 0, 1)); }
      else if (d2 < 4) k = Math.max(k, 1 - d2 / 4);
    }
    return { on, k, t: nx };
  },
};

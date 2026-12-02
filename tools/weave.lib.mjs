// Measures of a town's street network (Boeing, Urban Spatial Order, Applied Network Science 2019; Hillier & Hanson 1984 for T vs X
// junctions), used by tools/weave.test.mjs and tools/weave.mjs. A network is a list of streets, each a polyline [x0, z0, x1, z1, …]
// in cells, with its half width w (asphalt and sidewalk).
//   phi   orientation order: 1 one perfect grid … 0 every bearing alike (from the entropy H of 36 bins of 10°, both directions, by length)
//   bent  the share of the length of streets that bend (the heading along the street leaves its mean by more than 8°, or the street
//         is 3 % longer than its chord)
//   T, X, dead  junctions where a street ends on another, where two cross, and ends that lead nowhere (not at the town's edge)
//   round how much of the disc round the town it fills: 1 a disc, a town stretched along its roads or cut by the land much less
// The order a network of n streets shows when their bearings are drawn at random: the entropy of n samples in 18 bins (36, both ways)
// falls short of the full one by (18 − 1) / 2n (Miller 1955), so few streets always look ordered: 20 random straight streets give
// φ ≈ 0.35-0.40, 35 give 0.21-0.24, Boeing's cities of thousands 0. A town is as disordered as its size lets it be seen at φ ≈ phiFloor(n).
export const phiFloor = n => { const Hmax = Math.log(36), Hg = Math.log(4); return Math.max(0, 1 - ((Hmax - 17 / (2 * Math.max(1, n)) - Hg) / (Hmax - Hg)) ** 2); };
export function stats(st, o = {}) {
  const B = new Float64Array(36); let Lt = 0, Lb = 0;
  for (const q of st) {
    const p = q.p; let L = 0, sx = 0, sz = 0;
    for (let k = 2; k < p.length; k += 2) {
      const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1], l = Math.hypot(dx, dz); if (l < 1e-6) continue;
      let b = Math.atan2(dz, dx); if (b < 0) b += 2 * Math.PI; const i = Math.floor(b / (2 * Math.PI) * 36) % 36; B[i] += l / 2; B[(i + 18) % 36] += l / 2; L += l;
      const b2 = Math.atan2(dz, dx) * 2; sx += Math.cos(b2) * l; sz += Math.sin(b2) * l;   // the mean undirected heading
    }
    if (!L) continue; Lt += L;
    const m = Math.atan2(sz, sx) / 2; let dev = 0;
    for (let k = 2; k < p.length; k += 2) { const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1]; if (Math.hypot(dx, dz) < 1e-6) continue; let d = Math.abs(((Math.atan2(dz, dx) - m) % Math.PI + 1.5 * Math.PI) % Math.PI - .5 * Math.PI); dev = Math.max(dev, d); }
    const chord = Math.hypot(p[p.length - 2] - p[0], p[p.length - 1] - p[1]);
    if (dev > 8 * Math.PI / 180 || L > chord * 1.03) Lb += L;
  }
  let H = 0; for (let k = 0; k < 36; k++) if (B[k] > 0) { const pp = B[k] / Lt; H -= pp * Math.log(pp); }
  const Hmax = Math.log(36), Hg = Math.log(4), phi = Math.max(0, Math.min(1, 1 - ((H - Hg) / (Hmax - Hg)) ** 2));
  // junctions
  let T = 0, X = 0, dead = 0;
  const segs = []; st.forEach((q, i) => { for (let k = 2; k < q.p.length; k += 2) segs.push([q.p[k - 2], q.p[k - 1], q.p[k], q.p[k + 1], i]); });
  const dseg = (x, z, s) => { const dx = s[2] - s[0], dz = s[3] - s[1], ll = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / ll)); return Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t); };
  const cross = (a, b) => { const d = (a[2] - a[0]) * (b[3] - b[1]) - (a[3] - a[1]) * (b[2] - b[0]); if (Math.abs(d) < 1e-9) return false; const t = ((b[0] - a[0]) * (b[3] - b[1]) - (b[1] - a[1]) * (b[2] - b[0])) / d, u = ((b[0] - a[0]) * (a[3] - a[1]) - (b[1] - a[1]) * (a[2] - a[0])) / d; return t > .02 && t < .98 && u > .02 && u < .98; };
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) if (segs[i][4] !== segs[j][4] && cross(segs[i], segs[j])) X++;
  st.forEach((q, i) => {
    for (const e of [0, q.p.length - 2]) {
      const x = q.p[e], z = q.p[e + 1]; let hit = false;
      for (const s of segs) if (s[4] !== i && dseg(x, z, s) < (q.w || 10) + 6) { hit = true; break; }
      if (hit) T++; else if (!o.edge || !o.edge(x, z)) dead++;
    }
  });
  const J = T + X + dead || 1;
  return { phi, H, bent: Lt ? Lb / Lt : 0, T: T / J, X: X / J, dead: dead / J, n: st.length, L: Lt };
}
// how round the levelled ground is: its area over the disc of the 95th percentile of its distances from the centre
export function roundness(inside, cx, cz, R, step = 8) {
  const ds = []; for (let z = -R; z <= R; z += step) for (let x = -R; x <= R; x += step) if (inside(cx + x, cz + z)) ds.push(Math.hypot(x, z));
  if (!ds.length) return 0; ds.sort((a, b) => a - b); const r = ds[Math.floor(ds.length * .95)] || 1;
  return ds.length * step * step / (Math.PI * r * r);
}
// streets of an old plan (Settle.plan's P.sg pieces [ax, az, bx, bz, w, sw, len, pf]): pieces joined end to start into polylines
export function fromSegs(sg) {
  const used = new Uint8Array(sg.length), key = (x, z) => Math.round(x * 8) + ',' + Math.round(z * 8), from = new Map();
  sg.forEach((g, i) => { const k = key(g[0], g[1]); if (!from.has(k)) from.set(k, []); from.get(k).push(i); });
  const out = [];
  for (let i = 0; i < sg.length; i++) {
    if (used[i]) continue; used[i] = 1; const g = sg[i], p = [g[0], g[1], g[2], g[3]]; let cur = g;
    for (;;) { const nx = (from.get(key(cur[2], cur[3])) || []).find(j => !used[j] && sg[j][4] === g[4] && (sg[j][7] || 0) === (g[7] || 0)); if (nx == null) break; used[nx] = 1; cur = sg[nx]; p.push(cur[2], cur[3]); }
    out.push({ p, w: g[4] + (g[5] || 0) });
  }
  return out;
}
// The street network as a graph, measured as Boeing measured 100 real cities from OpenStreetMap (Urban Spatial Order, 2019, Table 1;
// tools/weave.real.mjs): nodes where streets cross, where one ends on another and where one ends nowhere; nodes closer than `tol` cells are
// one intersection; nodes where only two edges meet (a street that goes on as another) are dissolved, as in a simplified OSMnx graph.
//   k     average node degree (streets per node)            de, w4  the share of dead ends and of four-way intersections
//   l     median length of an edge, metres (1 cell = 0.2 m) circ   circuity: the length of the edges over the straight lines between their nodes
//   H, phi orientation entropy (36 bins, nats) and order, of the edges' straight bearings weighted by length (as `stats`)
// o.edge(x, z): an end of a street there is where the town ends (a way out), not a node
export function graph(st, o = {}) {
  const tol = o.tol || 8, M = .2;
  const ev = st.map(() => []);   // per street: [arc length, x, z]
  const arc = st.map(q => { const a = [0]; for (let k = 2; k < q.p.length; k += 2) a.push(a[a.length - 1] + Math.hypot(q.p[k] - q.p[k - 2], q.p[k + 1] - q.p[k - 1])); return a; });
  const segs = []; st.forEach((q, i) => { for (let k = 2; k < q.p.length; k += 2) segs.push([q.p[k - 2], q.p[k - 1], q.p[k], q.p[k + 1], i, k / 2 - 1]); });
  const G = new Map(), gk = (x, z) => Math.floor(x / 64) * 100003 + Math.floor(z / 64); for (const s of segs) for (const key of new Set([gk(s[0], s[1]), gk(s[2], s[3]), gk((s[0] + s[2]) / 2, (s[1] + s[3]) / 2)])) { let a = G.get(key); if (!a) G.set(key, a = []); a.push(s); }
  const around = (x, z) => { const out = new Set(); for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const s of G.get(gk(x + dx * 64, z + dz * 64)) || []) out.add(s); return out; };
  // crossings
  for (let a = 0; a < segs.length; a++) for (const b of around((segs[a][0] + segs[a][2]) / 2, (segs[a][1] + segs[a][3]) / 2)) {
    const A = segs[a]; if (b[4] <= A[4]) continue;
    const d = (A[2] - A[0]) * (b[3] - b[1]) - (A[3] - A[1]) * (b[2] - b[0]); if (Math.abs(d) < 1e-9) continue;
    const t = ((b[0] - A[0]) * (b[3] - b[1]) - (b[1] - A[1]) * (b[2] - b[0])) / d, u = ((b[0] - A[0]) * (A[3] - A[1]) - (b[1] - A[1]) * (A[2] - A[0])) / d;
    if (t < 0 || t > 1 || u < 0 || u > 1) continue;
    const x = A[0] + (A[2] - A[0]) * t, z = A[1] + (A[3] - A[1]) * t;
    ev[A[4]].push([arc[A[4]][A[5]] + t * Math.hypot(A[2] - A[0], A[3] - A[1]), x, z]); ev[b[4]].push([arc[b[4]][b[5]] + u * Math.hypot(b[2] - b[0], b[3] - b[1]), x, z]);
  }
  // ends: on another street (a T: a node on it too), at the town's edge (a way out), or nowhere (a dead end)
  const out = new Set();
  st.forEach((q, i) => { for (const e of [0, 1]) {
    const k = e ? q.p.length - 2 : 0, x = q.p[k], z = q.p[k + 1], L = e ? arc[i][arc[i].length - 1] : 0; let best = null, bd = (q.w || 10) + 6;
    for (const s of around(x, z)) { if (s[4] === i) continue; const dx = s[2] - s[0], dz = s[3] - s[1], ll = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / ll)), d = Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t); if (d < bd) { bd = d; best = [s, t]; } }
    if (best) { const [s, t] = best, px = s[0] + (s[2] - s[0]) * t, pz = s[1] + (s[3] - s[1]) * t; ev[s[4]].push([arc[s[4]][s[5]] + t * Math.hypot(s[2] - s[0], s[3] - s[1]), px, pz]); ev[i].push([L, px, pz]); }
    else { ev[i].push([L, x, z]); if (o.edge && o.edge(x, z)) out.add(Math.round(x) + ',' + Math.round(z)); }
  } });
  // nodes: event points within tol are one intersection (union-find on a grid)
  const pts = []; ev.forEach(a => a.forEach(e => pts.push(e)));
  const par = pts.map((_, i) => i), f = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, PG = new Map(), pk = (x, z) => Math.floor(x / tol) * 100003 + Math.floor(z / tol);
  pts.forEach((e, i) => { const key = pk(e[1], e[2]); let a = PG.get(key); if (!a) PG.set(key, a = []); a.push(i); });
  pts.forEach((e, i) => { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const j of PG.get(pk(e[1] + dx * tol, e[2] + dz * tol)) || []) if (j !== i && Math.hypot(pts[j][1] - e[1], pts[j][2] - e[2]) < tol) par[f(i)] = f(j); });
  const node = new Map(); pts.forEach((e, i) => { const r = f(i); let n = node.get(r); if (!n) node.set(r, n = { x: 0, z: 0, c: 0, E: [], out: 0 }); n.x += e[1]; n.z += e[2]; n.c++; e.n = n; });
  for (const n of node.values()) { n.x /= n.c; n.z /= n.c; }
  for (const e of pts) if (out.has(Math.round(e[1]) + ',' + Math.round(e[2]))) e.n.out = 1;
  // edges: between the nodes along every street, in order
  let E = [];
  ev.forEach((a, i) => { a.sort((u, v) => u[0] - v[0]); for (let k = 1; k < a.length; k++) { const A = a[k - 1].n, B = a[k].n, L = a[k][0] - a[k - 1][0]; if (A === B || L < 1e-6) continue; const e = { A, B, L, i }; E.push(e); A.E.push(e); B.E.push(e); } });
  // dissolve nodes of degree 2 (a street going on as another, or a bend): their two edges become one
  for (const n of node.values()) {
    if (n.E.length !== 2 || n.out) continue; const [e1, e2] = n.E; if (e1 === e2) continue;
    const a = e1.A === n ? e1.B : e1.A, b = e2.A === n ? e2.B : e2.A; if (a === n || b === n) continue;
    const e = { A: a, B: b, L: e1.L + e2.L, i: e1.i }; a.E[a.E.indexOf(e1)] = e; b.E[b.E.indexOf(e2)] = e; n.E = []; e1.dead = e2.dead = 1; E.push(e);
  }
  E = E.filter(e => !e.dead);
  const N = [...node.values()].filter(n => n.E.length && !n.out), deg = N.map(n => n.E.length);
  const k = deg.reduce((s, v) => s + v, 0) / (N.length || 1), de = deg.filter(v => v === 1).length / (N.length || 1), w4 = deg.filter(v => v === 4).length / (N.length || 1);
  const Ls = E.map(e => e.L).sort((a, b) => a - b), l = (Ls[Ls.length >> 1] || 0) * M;
  let sl = 0, sc = 0; const B = new Float64Array(36), Lt = E.reduce((s, e) => s + e.L, 0);
  for (const e of E) { const c = Math.hypot(e.B.x - e.A.x, e.B.z - e.A.z); if (c < 1) continue; sl += e.L; sc += c; let b = Math.atan2(e.B.z - e.A.z, e.B.x - e.A.x); if (b < 0) b += 2 * Math.PI; const j = Math.floor(((b + Math.PI / 36) % (2 * Math.PI)) / (2 * Math.PI) * 36) % 36; B[j] += e.L / 2; B[(j + 18) % 36] += e.L / 2; }
  let H = 0; for (let j = 0; j < 36; j++) if (B[j] > 0) { const pp = B[j] / Lt; H -= pp * Math.log(pp); }
  const Hmax = Math.log(36), Hg = 1.386, phi = Math.max(0, Math.min(1, 1 - ((H - Hg) / (Hmax - Hg)) ** 2));
  return { k, de, w4, l, circ: sc ? sl / sc : 1, H, phi, nodes: N.length, edges: E.length };
}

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
    const pts = [J.a], A = J.A, B = J.B, part = (r, i0, i1) => { const a = Math.min(i0, i1), b = Math.max(i0, i1), seg = []; for (let i = Math.ceil(a); i <= Math.floor(b); i++) seg.push([r.px[i], r.pz[i]]); if (i0 > i1) seg.reverse(); for (const q of seg) pts.push(q); };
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
};

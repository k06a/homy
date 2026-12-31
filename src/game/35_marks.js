// ---------- the markings of the roads where they meet ----------
// A road by itself is marked by Roads.surf: a function of its class, of how far off its axis a cell lies and how far along. Where two roads
// meet that is not enough: the nearest road painted its cell alone, so the lines of both ran into each other in the middle of a crossing, a
// track ate the shoulder of the road it came to, an edge line broke off at every ramp, and nothing told who gives way.
// Mark.at is one law for every road, ramp, ring, track and railway, whatever kind of junction made them meet. It asks no junction what it is:
// it looks at which roads lie over the cell on one level (cover) and which of them is the greater (rank).
//   1. A road keeps its whole carriageway where a lesser one comes to it: its lane, centre and edge lines go on, the lesser one's stop.
//      Greater: the lane round an island, then the ring of a city, then the higher class (a ramp is less than any road, dirt less than
//      any asphalt), then the lower key (as Span.sib has it, so the road that holds the height is the road that holds the lines).
//   2. The edge line of a road is dashed across the mouth of another paved one, for whoever leaves it, and is a double row of dashes, the
//      give-way line, on the half where the other one comes in. Along a merging or a parting lane it is dashed all the way.
//      A dirt track has no lines and breaks none.
//   3. Before a give-way line (and before the rails) the centre and lane lines are solid for MARK.near cells and end MARK.clear short of
//      it, a median too; a triangle on the lane says it once more. Before the rails there is a stop line.
//   4. The median of the greater road is open where another road crosses it.
//   5. An island has an edge line round it.
//   6. Where a road ends at a settlement its edge lines close in to the width of a street, and the round end behind them has none.
// Built on: MUTCD 3B.06 and 3B.08 (edge lines are not carried through a junction, dotted extensions may be, a minor driveway breaks
// none), 3B.16 (yield lines), GOST R 52289 (1.1 before a crossing, 1.12, 1.13, 1.20).
// Read by Land.gen (the road on the land) and Span.cell (the deck of a bridge). Every number is in cells (20 cm).
const RD_MARK_GW = 154;   // worlds whose roads are marked where they meet
const MARK = {
  near: 60,    // the centre line is solid this far before a junction
  clear: 5,    // and ends this many rows short of the edge line of the greater road
  level: 2.5,  // two roads meet when their heights differ by less
  merge: .8,   // the cosine from which a road runs into the other alongside, as a lane, and does not give way at a line
  tri: [12, 28],   // the triangle before a give-way line: from, to
  stop: [9, 11],   // the stop line before the bed of a railway
  fun: 2,      // cells along the road for a cell of it closed in
  end: 16,     // half the width a road closes in to where it becomes a street
};
const _mkC = [], _mkO = [], _mkW = [0, null, 0, null];
const Mark = {
  on(T) { return T.gw >= RD_MARK_GW; },
  // who keeps its lines: the greater number, then the lower key
  rank(r) { return r.rail ? 20 : r.rnd ? 10 : r.ring ? 5 : r.cls === 6 ? 1.5 : r.cls === 5 ? 0 : r.cls; },
  over(a, b) { const x = this.rank(a), y = this.rank(b); return x > y || x === y && a.key < b.key; },
  paved(r) { return !r.rail && r.cls !== 1 && r.cls !== 5; },
  wide(r, i) { return r.rail ? r.wd ? r.wd[i] : r.w : RD_CLS[r.cls].w; },
  hy(r, i, t) { return r.hy[i] + (r.hy[i + 1] - r.hy[i]) * t; },
  // the nearest piece of every road round the point, at most `far` cells off its edge, on the level y (null: any): records { r, i, t, d, l, w }
  round(T, x, z, y, far, out) {
    const bk = Roads.near(T, x, z); let n = 0; if (!bk) return 0;
    for (let q = 0; q < bk.length; q += 2) {
      const r = bk[q], i = bk[q + 1]; if (r.cls === 5 || !r.hy) continue;
      if (r.rnd) { if (!out.slice(0, n).some(o => o.r.key === r.key) && this.ring(r, x, z, far, out[n] || (out[n] = {}))) n++; continue; }
      const ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.sqrt(ex * ex + ez * ez); let o = null;
      for (let k = 0; k < n; k++) if (out[k].r.key === r.key) { o = out[k]; break; }
      if (o && o.d <= d) continue;
      if (!o) { if (d > this.wide(r, i) + far) continue; o = out[n] || (out[n] = {}); n++; }
      o.r = r; o.i = i; o.t = t; o.d = d; o.l = dx * ez - dz * ex < 0 ? -d : d; o.w = this.wide(r, i);
    }
    // (a road in its bore meets nothing on the land over it)
    let m = 0; for (let k = 0; k < n; k++) { const o = out[k]; if (o.r.tn && (o.r.tn[o.i] || o.r.tn[o.i + 1]) || y !== null && Math.abs(this.hy(o.r, o.i, o.t) - y) > MARK.level) continue; if (k !== m) { out[k] = out[m]; out[m] = o; } m++; }
    return m;
  },
  // the record of the lane round an island, by its circle: its list of points stops a step short of the first one, and a chord is not an arc
  ring(r, x, z, far, o) {
    const c = r.j.isl.find(q => Math.abs(Math.hypot(r.px[0] - q.x, r.pz[0] - q.z) - q.rr) < 1); if (!c) return false;
    const ex = x - c.x, ez = z - c.z, D = Math.sqrt(ex * ex + ez * ez) || 1, d = Math.abs(D - c.rr), w = RD_CLS[r.cls].w; if (d > w + far) return false;
    const a = Math.atan2(ez, ex) - Math.atan2(r.pz[0] - c.z, r.px[0] - c.x), s = (a < 0 ? a + TAU : a) * c.rr / RD_STEP; o.r = r; o.i = Math.min(r.n - 2, Math.floor(s)); o.t = s - o.i; o.d = d; o.l = c.rr - D; o.w = w; o.c = Math.max(Math.abs(ex), Math.abs(ez)) / D; return true;
  },
  // which greater road (or railway) lies over point i of the axis of road r, and how deep: [road, depth, its record's cosine with r] or null.
  // A road that ends beside the greater one meets it too, though its axis stops at the edge line or a little short of it (a ramp does).
  // Kept on the road (RD_STAY: never part of a packed cell)
  cov(T, r, i) {
    const M = r._mk || (r._mk = new Map()); let c = M.get(i); if (c !== undefined) return c;
    c = null; const n = this.round(T, r.px[i], r.pz[i], r.hy[i], !r.closed && (i === 0 || i === r.n - 1) ? this.wide(r, Math.min(i, r.n - 2)) + 1.5 : 0, _mkC); let b = null;
    for (let k = 0; k < n; k++) { const o = _mkC[k]; if (o.r.key !== r.key && (o.r.rail || this.over(o.r, r) && this.paved(o.r)) && (!b || this.over(o.r, b.r))) b = o; }
    if (b) c = [b.r, b.w - b.d];
    M.set(i, c); return c;
  },
  // is there no junction, gate or island near piece i of road r: then its own lines (Roads.surf) are all there is, and nothing more is asked
  plain(T, r, i) {
    const M = r._mk || (r._mk = new Map()), k = -1 - i; let v = M.get(k); if (v !== undefined) return v; const P = r.n - 1, D = Math.ceil(Math.max(MARK.near, (this.wide(r, i) - MARK.end) * MARK.fun) / RD_STEP) + 1; v = !r.rnd;
    for (let j = i - D; v && j <= i + 1 + D; j++) { if (!r.closed && (j < 0 || j > P)) { if (this.gate(r, j < 0 ? 0 : 1)) v = false; continue; } if (this.cov(T, r, r.closed ? (j % P + P) % P : j)) v = false; }
    M.set(k, v); return v;
  },
  // the way of point (i, t) of road r to the junction before it and behind it: out = [cells back, the road there, cells on, the road there]; 1e9 for none within `far`
  way(T, r, s, far, out) {
    out[0] = out[2] = 1e9; out[1] = out[3] = null; const P = r.n - 1, ix = i => r.closed ? (i % P + P) % P : i;
    for (const sg of [-1, 1]) for (let i = sg < 0 ? Math.floor(s) : Math.ceil(s), k = 0; k <= far / RD_STEP + 1; i += sg, k++) {
      if (!r.closed && (i < 0 || i > P)) break; const c = this.cov(T, r, ix(i)); if (!c) continue;
      // the edge of the greater road lies between this point and the one before it on the way: where its depth passes zero
      let g = 1; const j = ix(i - sg); if (r.closed || i - sg >= 0 && i - sg <= P) { const e = this.depth(T, c[0], r.px[j], r.pz[j]); if (e < 0) g = c[1] / (c[1] - e); }
      const D = (Math.abs(i - s) - g) * RD_STEP; out[sg < 0 ? 0 : 2] = Math.max(0, D); out[sg < 0 ? 1 : 3] = c[0]; break;
    }
    return out;
  },
  depth(T, o, x, z) { const n = this.round(T, x, z, null, RD_CLS[o.cls].sk, _mkC); for (let k = 0; k < n; k++) if (_mkC[k].r.key === o.key) return _mkC[k].w - _mkC[k].d; return -RD_CLS[o.cls].sk; },
  // which way a ramp is driven: 1 along its points, −1 against them, 0 not known. A ramp beside a road lies on the right of the traffic there,
  // so the lane of the road next to it goes the way that has the ramp on its right, and the ramp goes with that lane
  dir(T, r) {
    if (r._md !== undefined) return r._md; let v = 0; const P = r.n - 1;
    // (the roads of the junction are asked of the land at the ramp's ends: in a cell made by another thread r.j names them and no more, Roads.pack)
    for (const [i, j] of [[0, Math.min(3, P)], [P, Math.max(0, P - 3)]]) for (let k = 0, n = this.round(T, r.px[i], r.pz[i], null, RD_CLS[6].w + 8, _mkC); k < n; k++) {
      const o = _mkC[k], R = o.r; if (!r.j || R.key !== r.j.A.key && R.key !== r.j.B.key) continue;
      const tx = R.px[o.i + 1] - R.px[o.i], tz = R.pz[o.i + 1] - R.pz[o.i], a = Math.min(i, j), b = Math.max(i, j), dx = r.px[b] - r.px[a], dz = r.pz[b] - r.pz[a], c = (dx * tx + dz * tz) / (Math.hypot(dx, dz) * Math.hypot(tx, tz) || 1);
      if (Math.abs(c) > MARK.merge) v += c * o.l > 0 ? 1 : -1;
    }
    return r._md = Math.sign(v);
  },
  // the settlement a road ends in at its end e (0, 1), where its streets take over (Roads.into)
  gate(r, e) { if (r.closed || r.ramp || r.cls < 2 || r.cls > 4 || r.fk && r.fk[e]) return false; const s = e ? r.b : r.a; return !!s && s.kind !== undefined && s.R > 0; },
  // the band of the edge line in rows across (Roads.surf), and what is inside it: 1 the line, 2 inside, 0 the shoulder
  // (dE: how much the half width changes over one cell along: the line of a road that closes in has no gaps where it steps by more than a row)
  edge(u, E, dE) { const a = E - 1 - dE / 2, b = E + dE / 2; return u >= a && u < b || u >= -b && u < -a ? 1 : u < a && u >= -a ? 2 : 0; },
  // ---- the surface of a cell on road r (Roads.surf: 0 asphalt, 1 a line, 2 the median, 3 bare earth, 4 grass): s the point along it with its fraction, l off the axis, y its height ----
  at(T, x, z, r, s, l, y) {
    const t = s * RD_STEP, px = Roads.px(r, t); if (r.cls === 5) return Roads.surf(5, l, t, x, z, px);
    const n = this.round(T, x, z, y, RD_CLS[7].sk, _mkO), cell = T._rn.lc; let a = null, in1 = null, rail = null;
    if (n === 1 && _mkO[0].r.key === r.key && this.paved(r) && this.plain(T, r, _mkO[0].i)) return Roads.surf(r.cls, l, t, x, z, px);
    for (let k = 0; k < n; k++) {
      const o = _mkO[k], q = o.r; if (q.rail) { if (!rail || o.d - o.w < rail.d - rail.w) rail = o; continue; }
      o.m = q.rnd ? o.c : Roads.px(q, (o.i + o.t) * RD_STEP); o.u = o.l / o.m; o.E = this.half(q, o, 0) / o.m; o.k = o.d <= o.w ? this.edge(o.u, o.E, o.f && o.E > 0 ? Math.abs(this.half(q, o, 1) / o.m - o.E) : 0) : -1;
      if (o.k < 0 || !this.paved(q)) continue;
      if (!a || this.over(q, a.r)) a = o;
      if (o.k === 2 && (!in1 || this.over(q, in1.r))) in1 = o;
    }
    if (!a) return Roads.surf(r.cls, l, t, x, z, px);   // dirt alone
    // the island of a roundabout
    if (cell && cell.isl) for (const o of cell.isl) { const dx = x - o.x, dz = z - o.z, d = Math.sqrt(dx * dx + dz * dz); if (d > o.ri + 3 || o.y && Math.abs(o.y - y) > MARK.level) continue; const u = (d - o.ri) * (d || 1) / Math.max(Math.abs(dx), Math.abs(dz), 1); if (u >= .5 && u < 1.5) return 1; }
    // the edge lines, of every road over the cell: the line of the lesser one ends at the greater's carriageway, the greater's is broken at its mouth
    let mouth = null;
    for (let k = 0; k < n; k++) {
      const o = _mkO[k]; if (o.r.rail || o.k !== 1 || !this.paved(o.r)) continue; let hid = 0;
      for (let j = 0; j < n; j++) { const q = _mkO[j]; if (q === o || q.r.rail || q.k !== 2 || !this.paved(q.r)) continue; if (this.over(q.r, o.r)) { hid = 1; break; } hid = 2; if (!mouth || this.over(q.r, mouth.r)) mouth = q; }
      if (!hid) return 1; if (hid === 2) return this.dash(T, o, mouth, 0);
    }
    if (!in1) return 0;
    // inside one road or several: the greatest one's lines
    let give = null;   // the greater road whose edge line is near: a give-way line of this road
    for (let k = 0; k < n; k++) { const o = _mkO[k]; if (o !== in1 && !o.r.rail && this.paved(o.r) && this.over(o.r, in1.r) && (!give || Math.abs(o.u) - o.E < Math.abs(give.u) - give.E)) give = o; }
    if (give) { const u = Math.abs(give.u) - give.E; if (u < 3 && u >= 1 && u < 2 && this.dash(T, give, in1, 1)) return 1; }
    return this.inner(T, in1, give, rail, n);
  },
  // half the width between the edge lines of road r at the record o: the carriageway less its shoulders, closing in to a street before a settlement
  // (ds: asked so many cells further along; o.f: the record lies where it closes in; past the end there is no line: less than nothing)
  half(r, o, ds) {
    const W = o.w; let h = W; if (!ds) o.f = 0;
    if (r.cls >= 2 && r.cls <= 4 && W > MARK.end) for (let e = 0; e < 2; e++) {
      const s = (o.i + o.t) * RD_STEP + ds, d = e ? (r.n - 1) * RD_STEP - s : s, F = (W - MARK.end) * MARK.fun; if (d >= F || !this.gate(r, e)) continue;
      h = Math.min(h, d <= 0 ? ds ? MARK.end : -9 : MARK.end + (W - MARK.end) * sstep(0, F, d)); if (!ds) o.f = 1;
    }
    return h - 1.2;
  },
  // is there paint at the edge line of road o where road q comes to it: row 0 the line itself, 1 the second row of a give-way line
  dash(T, o, q, row) {
    const t = (o.i + o.t) * RD_STEP, r = q.r, cs = this.cos(o, q);
    if (Math.abs(cs) > MARK.merge) return row ? 0 : t % 6 < 3 ? 1 : 0;
    const sd = this.comes(T, q, o); if (sd) return t % 5 < 3 ? 1 : 0;
    return row ? 0 : t % 5 < 2 ? 1 : 0;
  },
  cos(o, q) { const a = o.r, b = q.r, ax = a.px[o.i + 1] - a.px[o.i], az = a.pz[o.i + 1] - a.pz[o.i], bx = b.px[q.i + 1] - b.px[q.i], bz = b.pz[q.i + 1] - b.pz[q.i]; return (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1); },
  // does the traffic of road q at its record come towards road o there (the right-hand half, or the whole of a ramp that is driven this way)
  comes(T, q, o) {
    const w = this.way(T, q.r, q.i + q.t, MARK.near, _mkW), sg = this.side(q, o, w); if (!sg) return false;
    if (q.r.rnd) return false; if (q.r.ramp) { const v = this.dir(T, q.r); return v ? v === sg : q.l * sg > 0; } return q.l * sg > 0;
  },
  // which way along q the road o lies: +1 on, −1 back. By the junctions on its axis, the nearer of the two; a road that ends in o has one only
  side(q, o, w) {
    const is = v => v && v.key === o.r.key, b = is(w[1]) ? w[0] : 1e9, f = is(w[3]) ? w[2] : 1e9; if (b === 1e9 && f === 1e9) return 0;
    const r = q.r, P = r.n - 1, s = q.i + q.t; if (!r.closed && (s < .5 || s > P - .5)) return s < .5 ? -1 : 1;   // the end of the road
    if (b === 1e9 || f === 1e9 || Math.abs(b - f) > 1e-6) return b < f ? -1 : 1;
    // one point is the nearest both ways: a crossing passed just there, the side of it tells
    const dx = r.px[q.i + 1] - r.px[q.i], dz = r.pz[q.i + 1] - r.pz[q.i], a = o.r, ax = a.px[o.i + 1] - a.px[o.i], az = a.pz[o.i + 1] - a.pz[o.i];
    return (dx * az - dz * ax) * o.l < 0 ? -1 : 1;
  },
  // the lines inside a road: its own (Roads.surf), solid before a junction, none in it
  inner(T, o, give, rail, n) {
    const r = o.r, C = RD_CLS[r.cls], s = o.i + o.t, t = s * RD_STEP, u = o.u, m = o.m; if (r.rnd) return 0;
    const w = this.way(T, r, s, MARK.near, _mkW), sg = w[0] < w[2] ? -1 : 1, D = Math.min(w[0], w[2]), g = sg < 0 ? w[1] : w[3];
    const gap = give ? Math.abs(give.u) - give.E : 1e9, rl = rail ? rail.d - rail.w : 1e9;
    if (gap < MARK.clear || g && !g.rail && D <= 0) return 0;
    const on = r.ramp ? (this.dir(T, r) || sg) === sg : o.l * sg > 0;   // on the lane that comes to the junction
    if (g && g.rail && rl < 1e9) { if (rl < MARK.stop[0]) return 0; if (rl < MARK.stop[1]) return on ? 1 : 0; }
    let h = o.f;   // closing in to a street: one line down the middle
    if (!h && g && !g.rail && give && give.r.key === g.key && on && gap >= MARK.tri[0] && gap <= MARK.tri[1] && Math.abs(this.cos(give, o)) <= MARK.merge && this.tri(C, u, m, gap)) return 1;
    if (C.ramp) return 0;
    const solid = D < MARK.near || h;
    if (h && C.md) return Math.abs(u) >= 1 && Math.abs(u) < 2 ? 1 : 0;
    if (h) return u >= -1 && u < 1 ? 1 : 0;
    if (C.md) for (let k = 0; k < n; k++) { const q = _mkO[k]; if (q !== o && !q.r.rail && q.d < q.w && Math.abs(u) < C.md / m + 2) return 0; }   // the median is open to a road that crosses
    return Roads.surf(r.cls, o.l, solid ? 0 : t, 0, 0, m);
  },
  // the triangle on every lane that comes in, its point towards the driver
  tri(C, u, m, gap) {
    const N = Math.max(1, C.ln), a0 = C.md ? C.md + 1.4 : 0, L = C.ramp ? 0 : (C.w - 2.6 - a0) / N, k = L ? clamp(Math.floor((Math.abs(u * m) - a0) / L), 0, N - 1) : 0;
    const v = Math.abs(Math.abs(u) - (L ? (a0 + (k + .5) * L) / m : 0)), f = (MARK.tri[1] - gap) / (MARK.tri[1] - MARK.tri[0]), hw = f * 4;
    return v <= hw && (v > hw - 1.2 || f > .9);
  },
};

// ---- the streets of a town where they meet (Settle.plan, after Street.paint) ----
// The streets of a plan are painted on its mask, each by itself (Street.paint), and a cell two of them share stays clean. Here the junctions
// are found on that mask, and every arm that has not the way gives way at a line, as a road does (Mark). Read by nobody but the plan.
const ST_NEAR = 40;   // how far before the line where a street gives way its centre line is solid
const ST_JOIN = 24;   // junctions with less of a street between them are one junction: no car stands there
const Joints = {
  // Where streets with marked lanes meet (the law of Mark, on the mask of a plan). The street that goes through has the right
  // of way (`through`), every other arm gives way: a double row of dashes across the half that comes in, at the last place where that half is
  // still the street's own from the middle to the kerb (so it clears the corner whatever the angle), behind a zebra if there is one. The centre
  // line is solid for ST_NEAR cells before it and does not go past it. o: paint's and zeb: P.zeb, ox, oz. Returns the lines [{ x, z, ux, uz, p }]
  meet(o) {
    const { m, S, own, ROAD, LINE, zeb, ox, oz } = o, out = [];
    const at = (x, z) => { x = Math.round(x); z = Math.round(z); return x < 0 || z < 0 || x >= S || z >= S ? -1 : z * S + x; }, road = q => q >= 0 && (m[q] === ROAD || m[q] === LINE);
    const zebra = c => zeb && zeb.some(q => { const x = c.x - q[0] + ox, z = c.z - q[1] + oz; return Math.abs(x * q[2] + z * q[3]) < 6 && Math.abs(x * q[3] - z * q[2]) < q[4]; });
    for (const J of this.find(o, at, road)) {
      const keep = this.through(J);
      for (const a of J) {
        const { r, i, sg } = a, e0 = r.at(i), p = e0.p; if (keep.includes(a) || !(p.mk > 1) || p.ow && sg < 0) continue;
        const go = k => r.at(i - k * sg), hw = e0.w - p.pk, d0 = p.ow ? 1 - hw : p.n > 1 ? p.cl : 0;
        const cell = (c, d) => at(c.x - c.uz * sg * d, c.z + c.ux * sg * d), mine = q => road(q) && own[q] === p.id;
        const free = c => { if (zebra(c)) return false; for (let d = d0; d < hw; d++) if (!mine(cell(c, d))) return false; return true; };
        let k = 0, c; while ((c = go(k)) && k < a.len && !free(c)) k++; for (let b = k; b < k + 14; b++) if (go(b) && zebra(go(b))) k = b + 1; c = go(k); if (!c || k + 6 > a.len) continue;
        for (let b = -2; b < k; b++) { const e = go(b); if (e && !zebra(e)) for (let d = d0 - 1.5; d < hw - 1; d += .5) { const q = cell(e, d); if (mine(q)) m[q] = ROAD; } }
        const put = (e, d) => { const q = cell(e, d); if (mine(q)) m[q] = LINE; };
        for (const b of [0, 2]) for (let d = d0 + 1; d < hw - 1; d += .5) if (go(k + b) && (d - d0 - 1) % 5 < 3) put(go(k + b), d);
        if (!p.ow && p.n === 1 && p.lw >= 9) for (let b = 4, e; b < ST_NEAR && k + b < a.len && (e = go(k + b)) && !zebra(e); b++) put(e, 0);
        out.push({ x: c.x, z: c.z, ux: c.ux * sg, uz: c.uz * sg, p });
      }
    }
    return out;
  },
  // the two arms of a junction (find) that are one way through it: the arms of one street, else those that go straight on, then the greater
  // class, then the straighter. Two arms are a bend and not a junction: nobody gives way
  through(J) {
    if (J.length < 3) return J; let best = null, bc = null;
    for (const a of J) for (const b of J) if (a !== b) {
      const A = a.r.at(a.i), B = b.r.at(b.i), cos = (A.ux * B.ux + A.uz * B.uz) * a.sg * b.sg, c = [A.p.id === B.p.id || cos < -.5 ? 0 : 1, A.p.c + B.p.c, A.p.id === B.p.id ? 0 : 1, cos], k = bc ? c.findIndex((v, n) => v !== bc[n]) : 0;
      if (!bc || k >= 0 && c[k] < bc[k]) { bc = c; best = [a, b]; }
    }
    return best;
  },
  // the pieces of every street put end to end: [{ P: [{ x, z, ux, uz, p, w }] a cell apart, ring, at(i) }]
  runs(segs) {
    const by = new Map(), key = (g, k) => g[7].id + ':' + Math.round(g[k] * 4) + ':' + Math.round(g[k + 1] * 4), ends = new Set(), out = [], used = new Set();
    for (const g of segs) if (g[7] && g[6] > .01) { const k = key(g, 0); by.has(k) ? by.get(k).push(g) : by.set(k, [g]); ends.add(key(g, 2)); }
    for (const first of [true, false]) for (const s of segs) {
      if (!s[7] || !(s[6] > .01) || used.has(s) || first && ends.has(key(s, 0))) continue; const P = []; let g = s;
      while (g) { used.add(g); const n = Math.max(1, Math.round(g[6])), ux = (g[2] - g[0]) / g[6], uz = (g[3] - g[1]) / g[6]; for (let i = P.length ? 1 : 0; i <= n; i++) P.push({ x: lerp(g[0], g[2], i / n), z: lerp(g[1], g[3], i / n), ux, uz, p: g[7], w: g[4] }); const e = key(g, 2); if (e === key(s, 0)) break; g = (by.get(e) || []).find(q => !used.has(q)); }
      const N = P.length, ring = N > 8 && Math.hypot(P[0].x - P[N - 1].x, P[0].z - P[N - 1].z) < 1; if (ring) P.pop();
      out.push({ P, ring, at: i => ring ? P[(i % P.length + P.length) % P.length] : P[i] });
    }
    return out;
  },
  // the junctions of a plan: the cells two streets share (own 65535) in connected parts; parts with less than ST_JOIN cells of a street between them
  // are one junction. Each is the list of its arms { r: run, i: the last point of the street's own, sg: the way to the junction, len: how far back it goes }
  find(o, at, road) {
    const { S, own, segs } = o, mark = new Map(), up = [], top = a => { while (up[a] !== a) a = up[a]; return a; }, arms = [];
    const part = q => { if (mark.has(q)) return mark.get(q); const id = up.length, L = [q]; up.push(id); mark.set(q, id); while (L.length) { const c = L.pop(); for (const d of [1, -1, S, -S]) { const e = c + d; if (own[e] === 65535 && road(e) && !mark.has(e)) { mark.set(e, id); L.push(e); } } } return id; };
    for (const r of this.runs(segs)) {
      const N = r.P.length, st = r.P.map(c => { const q = at(c.x, c.z); return !road(q) ? 0 : own[q] === c.p.id ? 1 : own[q] === 65535 ? 2 : 0; }); let own1 = [], i0 = 0;
      if (r.ring) { i0 = st.findIndex(v => v !== 1); if (i0 < 0) continue; }
      for (let i = 0, a = -1; i <= N; i++) { const v = i < N ? st[(i + i0) % N] : -1; if (v === 1) { if (a < 0) a = i; } else if (a >= 0) { own1.push([a + i0, i - 1 + i0]); a = -1; } }
      const side = i => { const c = r.at(i); return c && st[r.ring ? (i % N + N) % N : i] === 2 ? part(at(c.x, c.z)) : -1; };
      for (const [a, b] of own1) { const s = side(a - 1), e = side(b + 1), len = b - a + 1; if (len < ST_JOIN) { if (s >= 0 && e >= 0) up[top(s)] = top(e); continue; } if (s >= 0) arms.push({ r, i: a, sg: -1, len, j: s }); if (e >= 0) arms.push({ r, i: b, sg: 1, len, j: e }); }
    }
    const J = new Map(), inner = a => a.len < 2 * ST_JOIN && arms.some(b => b !== a && b.r === a.r && b.len === a.len && Math.abs((a.i - b.i) * a.sg) === a.len - 1 && top(b.j) === top(a.j));   // (a short piece from the junction to itself)
    for (const a of arms) { if (inner(a)) continue; const k = top(a.j); J.has(k) ? J.get(k).push(a) : J.set(k, [a]); }
    return [...J.values()];
  },
};

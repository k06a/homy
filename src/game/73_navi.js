// ---------- the navigator: marks on the map and the way to the chosen one along the roads and streets ----------
// Up to NAVI_MAX marks, each with a sign of its own (w.marks = [{ x, z, ic }], kept in the save); one of them may be the current one
// (w.mark, its number), and w.way is that mark's place, so everything that shows "the point" (the minimap arrow, the distance) goes on working.
// The way always leads to w.way (a point set some other way has a way too, it just has no mark).
// The way is found on two levels, both deterministic and cheap:
//  1. between the settlements: A* over the graph of the road network (Roads.arcs; a settlement is one node there), a few milliseconds per
//     frame so a far mark never stalls the game. A walker's graph has the footpaths too (and a motorway is no faster for him), a driver's not.
//  2. inside every settlement the way passes or ends in: Dijkstra over the town's own streets (the street pieces of its plan cut where they
//     meet, Navi.tg), from where the road comes in to where the next one leaves (or to the point itself).
// Only the first and the last stretch leave the network: from the point to the nearest road, footpath or street. The corners are rounded.
// Where there are no roads (a world made before the network, the open country) a walker's way is the straight line.
// A car's way has no straight line through what it cannot drive: every stretch the roads do not give (a town whose streets do not join, a
// banned place no road goes round, an end off the roads, no road at all) is a gap, found over the land by Navi.off with the limits of the
// vehicle's class (the slope it climbs, the water it fords): roads where they go its way, open ground between them (docs/ARCHITECTURE.md).
// The method: a road graph for the long way and a terrain search for the stretches off it, as the planners for off-road vehicles join them
// (MathWorks "Create Onramp and Terrain-Aware Global Planners for Offroad Navigation"); the search is a weighted A* (Pohl 1970) with the
// corners cut afterwards where the line stays open (the any-angle idea of Theta*, Nash et al. 2007); slope and ford as go / no-go limits of
// a class, as mobility models rate vehicles (NATO Reference Mobility Model).
const NAVI_MAX = 10, NAVI_IC = ['📍', '🚩', '⭐', '❤️', '🏕️', '⛏️', '🎣', '🌳', '⛰️', '🏖️', '🛒', '💎', '⚠️', '🔺', '🔵', '❓'];
const NAVI_SURE = 30;   // cells: a way made sure of (Navi.sure) is the old one for at least this far ahead of the car
const NAVI_BODY = 5.75, NAVI_SLIT = 7;   // cells from the middle of a car to its side: how much road a way needs on both sides (Navi.carWay; a road is taken 1.2 narrower than it is) · the widest gap between two roads that is no gap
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
  // the player drives (a car, a bike, a boat…) or walks: the two take different graphs
  car() { const u = typeof Walk !== 'undefined' && Walk.ride; return !!u && !NAVI_LIGHT.has(u.kind); },   // on a bicycle, a kick scooter or a horse the footpaths are open
  // every frame: keep the way to the current mark fresh. Returns { pts: [[x, z], …], len, road } or null.
  // Uses HNav worker dispatch (0 ms main-thread search) when workers run, or < 1.5 ms time-sliced steps without workers.
  tick(w, p) {
    const m = w.way; if (!m || !w.T || !w.inf) { this.rt = null; this.job = null; this.pend = 0; this.sig = ''; return null; }
    const t = now(), car = this.car(), sig = m.x + ':' + m.z + ':' + car;
    if (sig !== this.sig) { this.sig = sig; this.job = null; this.pend = 0; this.t = 0; }
    if (!IN_WORKER && typeof HNav !== 'undefined' && HNav.canWorker(w)) {
      if (!this.pend && (!this.rt || !this.t || t - this.t > 1500 && Math.hypot(p.x - this.atP[0], p.z - this.atP[1]) > 40)) {
        const reqSig = sig, px = p.x, pz = p.z; this.pend = 1;
        HNav.ask(w, px, pz, m.x, m.z, car ? HNAV_MODE.WHEELS : HNAV_MODE.FOOT).then(r => {
          if (this.sig !== reqSig) return;
          this.pend = 0;
          if (r && r.ok) {
            this.rt = { pts: this.round(r.pts), len: r.len, road: 1, car };
            this.atP = [px, pz]; this.t = now(); Minimap.rtD = true; Minimap.lx = NaN; if (BigMap.on) BigMap.rdD = true;
          }
        });
      }
      return this.rt;
    }
    if (this.job) {
      if (this.step(w, this.job, 0.38)) {
        this.rt = this.job.out; this.rt.car = car; this.job = null; this.atP = [p.x, p.z]; this.t = t;
        Minimap.rtD = true; Minimap.lx = NaN; if (BigMap.on) BigMap.rdD = true;
      }
    } else if (!this.rt || !this.t || t - this.t > 1500 && Math.hypot(p.x - this.atP[0], p.z - this.atP[1]) > 40) {
      const t0 = now();
      this.job = this.start(w, p, m, car, null, true);
      const rem = 0.38 - (now() - t0);
      if (rem > 0.1 && this.step(w, this.job, rem)) {
        this.rt = this.job.out; this.rt.car = car; this.job = null; this.atP = [p.x, p.z]; this.t = t;
        Minimap.rtD = true; Minimap.lx = NaN; if (BigMap.on) BigMap.rdD = true;
      }
    }
    return this.rt;
  },
  // Synchronous and job-starting convenience wrappers keeping 100% API compatibility
  plan(w, a, b, car, o) {
    const pa = Array.isArray(a) ? { x: a[0], z: a[1] } : a, pb = Array.isArray(b) ? { x: b[0], z: b[1] } : b;
    return this.start(w, pa, pb, car, o);
  },
  route(w, a, b, car, o) {
    const J = this.plan(w, a, b, car, o);
    while (!this.step(w, J, 1e9));
    return J.out;
  },
  // where an end of the way meets the network: the settlement it stands in ({ s, id }), else the nearest road or footpath (Roads.snap), up to NAVI_REACH away
  // (o: the other end: in the wilds with no road within NAVI_REACH the road is looked for on the way towards it, and the end is that far off)
  anchor(T, x, z, car, o, fast) {
    const S = Settle.on ? Settle.over(T, x - 1, z - 1, x + 1, z + 1, []) : [];
    for (const s of S) if (s.kind != null && Math.hypot(x - s.x, z - s.z) < s.R - 6) return { s, id: 's' + Roads.key(s.gx, s.gz), d: 0 };
    if (fast && Roads.ok(T)) {
      const N = T._rn || Roads.init(T), loc = Roads.local(T, N);
      let best = null, bd = 40;
      for (const r of loc) for (let i = 0; i + 1 < r.n; i++) {
        const ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az;
        const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d < bd) { bd = d; best = { r, i: i + t, x: ax + dx * t, z: az + dz * t, d }; }
      }
      if (best) return best;
    }
    const r = Roads.snap(T, x, z, 900, !car) || Roads.snap(T, x, z, NAVI_REACH, !car); if (r || !o) return r;   // a mark in the open far from any road: the nearest road all the same (a car has no footpaths to snap to)
    const L = Math.hypot(o[0] - x, o[1] - z);
    for (let t = NAVI_REACH * .75; t < L; t += NAVI_REACH * .75) { const q = Roads.snap(T, x + (o[0] - x) * t / L, z + (o[1] - z) * t / L, NAVI_REACH, !car); if (q) { q.d = Math.hypot(q.x - x, q.z - z); return q; } }
    return null;
  },
  start(w, p, m, car, o, lazy) {
    const T = w.T, J = o || { a: [p.x, p.z], b: [m.x, m.z], car: !!car, out: null, open: null, legs: null, k: 0 };
    if (lazy) { J.init = 1; J.wm = null; return J; }
    return this._initJob(w, J);
  },
  _initJob(w, J) {
    const T = w.T, px = J.a[0], pz = J.a[1], mx = J.b[0], mz = J.b[1], car = J.car, direct = Math.hypot(mx - px, mz - pz);
    const A = J._A !== undefined ? J._A : this.anchor(T, px, pz, car, [mx, mz]);
    const B = J._B !== undefined ? J._B : this.anchor(T, mx, mz, car, [px, pz]);
    const line = () => { if (car && direct >= 60) { J.legs = [{ gap: 1, a: J.a, b: J.b }]; J.bare = 1; return J; } J.out = { pts: [J.a, J.b], len: direct, road: 0 }; return J; };
    if (A && B && A.s && A.s === B.s) { J.legs = [{ s: A.s, a: J.a, b: J.b }]; return J; }
    const da = A ? A.d || 0 : 0, db = B ? B.d || 0 : 0;
    if (!A || !B || !Roads.ok(T) || direct < 60 || da + db + 60 > direct && !(car && Math.min(da, db) <= NAVI_ONRD)) return line();
    J.A = A; J.B = B; J.oa = A.d || 0; J.ob = B.d || 0;
    if (A.r && A.r === B.r) { J.legs = this.build(T, J, null); return J; }
    J.open = []; J.best = new Map(); J.goal = B.s ? new Map([[B.id, 0]]) : new Map([[B.r.na, B.i * RD_STEP], [B.r.nb, B.r.len - B.i * RD_STEP]]); J.n = 0; J.done = null;
    const push = (id, g, prev, arc) => { const o = J.best.get(id); if (o && o.g <= g) return; const xy = Roads.node(T, id); if (!xy) return; const n = { id, g, f: g + Math.hypot(xy[0] - mx, xy[1] - mz) * .8, prev, arc }; J.best.set(id, n); J.open.push(n); };
    J.push = push;
    if (A.s) push(A.id, 0, null, null); else { push(A.r.na, A.d + A.i * RD_STEP, null, null); push(A.r.nb, A.d + A.r.len - A.i * RD_STEP, null, null); }
    return J;
  },
  // Incremental road/settlement warmup so cold anchor() never exceeds a 1.5 ms frame slice
  _warmAnchor(T, J, t0, ms) {
    if (!Roads.ok(T)) return true;
    const N = T._rn || Roads.init(T);
    if (!J.wm) {
      const cells = [], seen = new Set(), boxes = [];
      for (const [x, z] of [J.a, J.b]) {
        const hitS = Settle.on && Settle.over(T, x - 1, z - 1, x + 1, z + 1, []).some(s => s.kind != null && Math.hypot(x - s.x, z - s.z) < s.R - 6);
        if (hitS) continue;
        boxes.push([x - 900, z - 900, x + 900, z + 900]);
        const g0x = Math.floor((x - 900) / ST_G), g1x = Math.floor((x + 900) / ST_G);
        const g0z = Math.floor((z - 900) / ST_G), g1z = Math.floor((z + 900) / ST_G);
        for (let gz = g0z - 3; gz <= g1z + 3; gz++) for (let gx = g0x - 3; gx <= g1x + 3; gx++) {
          const k = gx + ',' + gz; if (!seen.has(k)) { seen.add(k); cells.push([gx, gz]); }
        }
      }
      J.wm = { cells, boxes, ci: 0, edges: [], ei: 0, feet: [], fi: 0 };
    }
    const W = J.wm, q0 = T.q, w0 = WL, holdR = typeof Rail !== 'undefined'; T.q = 0;
    if (holdR) Rail.mk = (Rail.mk || 0) + 1;
    try {
      while (W.ci < W.cells.length) {
        const [gx, gz] = W.cells[W.ci++];
        Settle.cell(T, gx, gz);
        for (const e of Roads.own(T, N, gx, gz)) {
          if (e.r) continue;
          const a = e.a, b = e.b, m = (e.via ? e.dv : e.d) * 0.47 + 90;
          let ax = Math.min(a.x, b.x), bx = Math.max(a.x, b.x), az = Math.min(a.z, b.z), bz = Math.max(a.z, b.z);
          if (e.via) for (const c of e.via) { ax = Math.min(ax, c[0]); bx = Math.max(bx, c[0]); az = Math.min(az, c[1]); bz = Math.max(bz, c[1]); }
          if (W.boxes.some(B => !(ax - m > B[2] || bx + m < B[0] || az - m > B[3] || bz + m < B[1]))) W.edges.push(e);
        }
        if (!J.car) for (const f of Roads.foot(T, N, gx, gz)) {
          if (f.r || f.no) continue;
          const m = 120, ax = Math.min(f.a.x, f.ox ?? f.b.x) - m, bx = Math.max(f.a.x, f.ox ?? f.b.x) + m;
          const az = Math.min(f.a.z, f.oz ?? f.b.z) - m, bz = Math.max(f.a.z, f.oz ?? f.b.z) + m;
          if (W.boxes.some(B => !(ax > B[2] || bx < B[0] || az > B[3] || bz < B[1]))) W.feet.push(f);
        }
        if (now() - t0 > ms) return false;
      }
      while (W.ei < W.edges.length) {
        Roads.edge(T, N, W.edges[W.ei++]);
        if (now() - t0 > ms) return false;
      }
      while (W.fi < W.feet.length) {
        const f = W.feet[W.fi++]; if (!f.r && !f.no) { f.r = Roads.walk(T, N, f); if (!f.r) f.no = 1; }
        if (now() - t0 > ms) return false;
      }
    } finally { if (holdR) Rail.mk--; T.q = q0; WL = w0; }
    return true;
  },
  // Pre-warms Roads.ends & Roads.foot one cell at a time so Roads.arcs(T, id, foot) runs in < 0.2 ms
  _warmNode(T, id, foot, J, t0, ms) {
    if (!Roads.ok(T)) return true;
    const N = T._rn || Roads.init(T), q0 = T.q, w0 = WL; T.q = 0;
    try {
      if (!N.loc) {
        if (!J._wLoc) {
          const cs = []; for (let gz = -2; gz <= 1; gz++) for (let gx = -3; gx <= 3; gx++) cs.push([gx, gz]);
          const ls = []; for (let iz = -28; iz <= 28; iz++) for (let ix = -38; ix <= 38; ix++) ls.push([ix, iz]);
          J._wLoc = { cs, i: 0, ls, li: 0 };
        }
        while (J._wLoc.i < J._wLoc.cs.length) {
          const [gx, gz] = J._wLoc.cs[J._wLoc.i++]; Settle.cell(T, gx, gz);
          if (now() - t0 > ms) return false;
        }
        while (J._wLoc.li < J._wLoc.ls.length) {
          const [ix, iz] = J._wLoc.ls[J._wLoc.li++]; Roads.latN(T, N, ix, iz);
          if (now() - t0 > ms) return false;
        }
        if (!J._wLocDone) { J._wLocDone = 1; if (now() - t0 > 0.05) return false; }
        const airOn = typeof Air !== 'undefined' && Air.on; if (airOn) Air.on = false;
        try { Roads.local(T, N); } finally { if (airOn) Air.on = true; }
        if (now() - t0 > ms) return false;
      }
      if (id[0] !== 's') return true;
      const k = +id.slice(1), sgx = Math.floor(k / 65536) - 32768, sgz = k % 65536 - 32768;
      const s = Settle.cell(T, sgx, sgz).s; if (!s) return true;
      const M = N.ends || (N.ends = new Map());
      if (!M.has(k)) {
        let st = J._wEnd;
        if (!st || st.k !== k) {
          const pairs = [];
          for (let gz = sgz - 3; gz <= sgz + 3; gz++) for (let gx = sgx - 3; gx <= sgx + 3; gx++) {
            if (gx === sgx && gz === sgz) pairs.push([gx, gz, 1]);
            else if (!(gz > sgz || gz === sgz && gx > sgx)) pairs.push([gx, gz, 0]);
          }
          st = J._wEnd = { k, s, pairs, i: 0, out: [] };
        }
        while (st.i < st.pairs.length) {
          const [gx, gz, own] = st.pairs[st.i++];
          if (own) { for (const e of Roads.own(T, N, gx, gz)) st.out.push(e); }
          else { const e = Roads.pair(T, N, gx, gz, sgx - gx, sgz - gz); if (e && e.b === s) st.out.push(e); }
          if (now() - t0 > ms) return false;
        }
        M.set(k, st.out); J._wEnd = null;
      }
      if (foot) {
        let fst = J._wFt;
        if (!fst || fst.k !== k) {
          const fc = []; for (let cz = sgz - 1; cz <= sgz; cz++) for (let cx = sgx - 1; cx <= sgx + 1; cx++) fc.push([cx, cz]);
          fst = J._wFt = { k, fc, i: 0 };
        }
        while (fst.i < fst.fc.length) {
          const [cx, cz] = fst.fc[fst.i++]; Roads.foot(T, N, cx, cz);
          if (now() - t0 > ms) return false;
        }
        J._wFt = null;
      }
    } finally { T.q = q0; WL = w0; }
    return true;
  },
  // a slice of the search; true when the way is ready
  step(w, J, ms) {
    if (J.out) return true; const T = w.T, t = now(), sliced = ms < 1e6;
    if (J.init) {
      if (sliced && !(T._rn && T._rn.loc) && !this._warmNode(T, 'h', false, J, t, ms)) return false;
      if (J._A === undefined) J._A = this.anchor(T, J.a[0], J.a[1], J.car, J.b, true);
      if (J._B === undefined && Settle.on) {
        for (const s of Settle.over(T, J.b[0] - 1, J.b[1] - 1, J.b[0] + 1, J.b[1] + 1, []))
          if (s.kind != null && Math.hypot(J.b[0] - s.x, J.b[1] - s.z) < s.R - 6) { J._B = { s, id: 's' + Roads.key(s.gx, s.gz), d: 0 }; break; }
      }
      if ((J._A == null || J._B === undefined) && sliced && !this._warmAnchor(T, J, t, ms)) return false;
      const holdR = sliced && typeof Rail !== 'undefined';
      if (holdR) Rail.mk = (Rail.mk || 0) + 1;
      try {
        if (J._A == null) { J._A = this.anchor(T, J.a[0], J.a[1], J.car, J.b); if (now() - t > ms) return false; }
        if (J._B === undefined) { J._B = this.anchor(T, J.b[0], J.b[1], J.car, J.a); if (now() - t > ms) return false; }
      } finally { if (holdR) Rail.mk--; }
      J.init = 0; this._initJob(w, J);
      if (J.out) return true;
      if (now() - t > ms) return false;
    }
    const O = J.open;
    if (O) {
      while ((J._curN || O.length) && J.n < 600) {
        let n = J._curN;
        if (!n) {
          let bi = 0; for (let i = 1; i < O.length; i++) if (O[i].f < O[bi].f) bi = i;
          n = O[bi]; O[bi] = O[O.length - 1]; O.pop();
          if (J.best.get(n.id) !== n) continue;
          if (J.done && n.f >= J.done.g) break;
          const ge = J.goal.get(n.id); if (ge != null) { const g = n.g + ge + (J.B.d || 0); if (!J.done || g < J.done.g) J.done = { g, n }; }
          J._curN = n;
        }
        if (sliced && !this._warmNode(T, n.id, false, J, t, ms)) return false;
        J._curN = null; J.n++;
        const arcs = Roads.arcs(T, n.id, !J.car);
        for (let ai = 0; ai < arcs.length; ai++) {
          const a = arcs[ai];
          if (sliced && a.f && !a.f.r) continue;
          if (!J.ban || J.lax || !this.banned(T, a, J.ban)) J.push(a.to, n.g + a.len, n, a);
        }
        if (now() - t > ms) return false;
      }
      J.open = null;
      if (!J.done && J.ban && !J.lax) { J.lax = 1; J._A = undefined; J._B = undefined; this.start(w, { x: J.a[0], z: J.a[1] }, { x: J.b[0], z: J.b[1] }, J.car, J, sliced); return J.out ? true : false; }
      if (!J.done) { if (J.car) { J.legs = [{ gap: 1, a: J.a, b: J.b }]; J.bare = 1; } else { J.out = { pts: [J.a, J.b], len: Math.hypot(J.b[0] - J.a[0], J.b[1] - J.a[1]), road: 0 }; return true; } }
      else if (sliced) {
        const ch = []; for (let n = J.done.n; n; n = n.prev) if (n.arc) ch.push(n.arc);
        J._wArcs = ch; J._wAi = 0;
      } else J.legs = this.build(T, J, J.done.n);
      if (now() - t > ms) return false;
    }
    if (J._wArcs) {
      const holdR = typeof Rail !== 'undefined'; if (holdR) Rail.mk = (Rail.mk || 0) + 1;
      try {
        while (J._wAi < J._wArcs.length) {
          if (now() - t > 0.05) return false;
          const arc = J._wArcs[J._wAi++];
          if (!arc.r && arc.e && !arc.e.r) {
            const N = T._rn || Roads.init(T), V = Roads.line0(T, N, arc.e);
            arc.r = V ? Roads.mk(arc.e.key, arc.e.cls, Roads.clip(Roads.clip(V, arc.e.a, 0), arc.e.b, 1), arc.e.a, arc.e.b) : Roads.line(T, arc);
          } else Roads.line(T, arc);
          if (now() - t > ms) return false;
        }
        J.legs = this.build(T, J, J.done.n, true); J._wArcs = null;
      } finally { if (holdR) Rail.mk--; }
      if (now() - t > ms) return false;
    }
    const L = J.legs;
    while (J.k < L.length) {
      const g = L[J.k];
      if (g.s && !g.pts && !g.gap) {
        const q = this.town(w, g.s, g.a, g.b, J, ms, t);
        if (q === undefined) return false;
        g.pts = q; if (!g.pts) g.gap = 1;
      }
      if (g.gap && !g.pts) { if (!this.gap(w, J, g, Math.max(0.2, ms - (now() - t)))) return false; }
      J.k++; if (now() - t > ms) return false;
    }
    if (!J.fin) { J.fin = this.join(L, J.bare ? 0 : 1); J.fx = J.ban && J.car ? this.cut(J, J.fin) : null; J.fk = 0; }
    if (J.fx) {
      for (; J.fk < J.fx.length; J.fk++) { const g = J.fx[J.fk]; if (g.gap && !g.pts && !this.gap(w, J, g, Math.max(0.2, ms - (now() - t)))) return false; }
      const P = []; for (const g of J.fx) for (const q of g.pts) { const e = P[P.length - 1]; if (!e || Math.hypot(q[0] - e[0], q[1] - e[1]) > .5) P.push(q); }
      let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); J.fin = { pts: P, len, road: J.fin.road }; J.fx = null;
    }
    J.out = J.fin; J.out.off = [J.oa || 0, J.ob || 0]; J.out.gaps = J.gaps || 0; J.out.miss = J.miss || 0; J.out.gs = J.gs || null; return true;
  },
  // a stretch of a car's way no road or street joins (g: { a, b }): over the land round what the vehicle cannot take (Navi.off, with the
  // limits of its class, J.lim), the roads it meets there taken along. J.miss counts the stretches the search could not reach the end of.
  // true when it is over
  gapM: new Map(),
  gap(w, J, g, ms) {
    // (the same stretch asked again within NAVI_KEEP ms, as the navigator of a player on the move asks for the end of its way every second
    // or two, is not searched again)
    const lim = J.lim || NAVI_LIM, key = g.key || (g.key = [w.seed, g.a[0], g.a[1], g.b[0], g.b[1], lim.g, lim.f, J.ban ? J.ban.join(';') : ''].join('|')), M = this.gapM, c = M.get(key);
    if (g.job === undefined) { J.gaps = (J.gaps || 0) + 1; g.job = c && c.w === w && now() - c.t < NAVI_KEEP ? null : this.offStart(w, g.a, g.b, false, J.ban, lim) || 0; }
    if (g.job && !this.offRun(g.job, ms)) return false;
    const S = g.job === null ? c.S : g.job; g.job = 0; if (S !== (c && c.S)) { if (M.size > 40) M.clear(); M.set(key, { S: S ? { hit: S.hit, out: S.out } : 0, w, t: now() }); }
    const P = S && S.hit ? S.out.slice() : null;
    // not reached. A town that cannot be crossed: through its middle, as it was. The last stretch of the way (to a point no vehicle of
    // this class gets to): as near to it as the search came, where the car stops. Any other: the straight piece
    if (!P) { g.pts = g.s ? [g.a, [g.s.x, g.s.z], g.b] : S && g.b === J.b && S.out.length > 2 ? S.out : [g.a, g.b]; J.miss = (J.miss || 0) + 1; return true; }
    if (P[P.length - 1] !== g.b) P.push(g.b); g.pts = this.onRoad(w.T, P, J.ban);   // (what it runs along a road is the road's, with its lane)
    let n = 0; for (let i = 1, Q = g.pts; i < Q.length; i++) n += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]);
    if (g.a === J.a && !g.s) J.oa = J.bare ? 0 : n; if (g.b === J.b && !g.s) J.ob = J.bare ? 0 : n;   // how far the ends are off the roads, along the way taken
    return true;
  },
  // the lane of a road for a point of a way on its axis: the kerb lane, as Town.rdPath drives it
  // (a road without marked lanes, a dirt track, has one lane: its middle, as the traffic drives it, Town.rdPath)
  rln(r) { const C = RD_CLS[r.cls]; return !C ? NAVI_LANE : C.md ? C.md + 1.4 + (C.w - 4 - C.md) / C.ln * (C.ln - .5) : C.ln ? C.w * .5 : 0; },
  // A stretch off the roads that runs along a road hands that run back to the road. The search over the land (off*) takes the paved cells
  // of a road where they go its way, on whichever side of it they lie, and its points carry no lane: the last stretch of a way to a place
  // on open land ran on along a two-way road for 76 cells, drifting over the oncoming lane to the far edge, before it left
  // (tools/keepright.test.mjs, seed 20261140 at 2711,106). Here every run of the line P that follows one road of the network for two of
  // its points or more (the land names the road under a point and the place along it: T.rdr, T.rdt) is replaced by the points of that
  // road with its lane, as build lays the legs along the network, so Navi.lane puts the car on its right-hand side; where the line comes
  // onto the road and where it leaves it stay its own points. A line that only crosses a road is returned as it is. (tools/onroad.test.mjs)
  // Where the axis of the road runs through a banned circle (ban: [x, z, R]) the line stays its own: the search went round the place on
  // the edge of the road, and the points of the road would lead back through it (tools/offroad.test.mjs, a place banned half way).
  onRoad(T, P, ban) {
    const n = P.length; if (n < 2 || !Roads.ok(T)) return P;
    const S = [];
    for (let i = 0; i + 1 < n; i++) {
      const a = P[i], b = P[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(d / 4));
      for (let k = i ? 1 : 0; k <= m; k++) {
        const x = a[0] + (b[0] - a[0]) * k / m, z = a[1] + (b[1] - a[1]) * k / m; T.at(x, z);
        const r = T.rd && T.rd !== 5 && T.rdr && !T.rdr.rail && !(ban && this.shut(T.rdr, T.rdt / RD_STEP, ban)) ? T.rdr : null; S.push({ x, z, i, k: k === m ? 2 : k ? 1 : 0, r, f: r ? T.rdt / RD_STEP : 0 });
      }
    }
    let out = null, from = 0;   // (from: the first point of P not written yet)
    for (let a = 0; a < S.length;) {
      const r = S[a].r; let b = a; while (b + 1 < S.length && S[b + 1].r === r) b++;
      const A = S[a], B = S[b], df = B.f - A.f, up = df > 0; let len = 0, bk = 0; for (let q = a + 1; q <= b; q++) { len += Math.hypot(S[q].x - S[q - 1].x, S[q].z - S[q - 1].z); const d = (S[q].f - S[q - 1].f) * (up ? 1 : -1); if (d < 0) bk -= d; }   // (bk: how far it goes back along the road on the way, in points: a turn of a few cells where it joins is no way back)
      const i0 = up ? Math.ceil(A.f + .3) : Math.floor(A.f - .3), i1 = up ? Math.floor(B.f - .3) : Math.ceil(B.f + .3);
      if (r && bk <= .5 && Math.abs(df) >= 2 && len <= Math.abs(df) * RD_STEP * 1.6 && (up ? i0 <= i1 : i0 >= i1)) {
        if (!out) out = []; const l = this.rln(r);
        // the points of P before the run, the point where the line comes onto the road, the road, the point where it leaves
        const ja = A.k === 2 ? A.i + 1 : A.i, jb = B.k === 0 ? B.i : B.k === 2 ? B.i + 1 : -1;   // (the points of P the two samples stand on; -1: inside a piece)
        for (let q = from; q <= ja; q++) out.push(P[q]); if (A.k === 1) out.push([A.x, A.z]);
        for (let i = i0; up ? i <= i1 : i >= i1; i += up ? 1 : -1) out.push([r.px[i], r.pz[i], l]);
        if (jb < 0) { out.push([B.x, B.z]); from = B.i + 1; } else from = jb;
      }
      a = b + 1;
    }
    if (!out) return P; for (let q = from; q < n; q++) out.push(P[q]);
    return out;
  },
  // does the axis of road r at its point f (a fraction between two points of it) lie in a banned circle or half a step from it
  shut(r, f, ban) {
    const i = clamp(Math.floor(f), 0, r.n - 2), u = clamp(f - i, 0, 1), x = r.px[i] + (r.px[i + 1] - r.px[i]) * u, z = r.pz[i] + (r.pz[i + 1] - r.pz[i]) * u;
    for (const [bx, bz, R] of ban) if (Math.hypot(x - bx, z - bz) < R + RD_STEP / 2) return true; return false;
  },
  // A car's way (g.pts: the whole line) through a banned circle: the way was found as if the places were open (J.lax: no road goes round), or
  // the search never asked (both ends on one road, the piece that joins two legs). Its points inside a circle and a margin either side are
  // left out, a gap takes their place and goes round the circle off the road. Returns the pieces, null when the way keeps away from them all
  cut(J, g) {
    const P = g.pts, B = J.ban; if (!P || P.length < 2 || !B) return null;
    const far = q => { for (const [x, z, R] of B) if (Math.hypot(q[0] - x, q[1] - z) < R + NAVI_BANM) return false; return true; };
    // (points every few cells, so a long straight piece through a circle is seen)
    const D = [P[0]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 8); for (let k = 1; k < n; k++) D.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, a[2]]); D.push(b); }
    const out = []; let cur = [], i = 0, any = false;
    while (i < D.length) {
      if (far(D[i])) { cur.push(D[i++]); continue; }
      let j = i; while (j < D.length && !far(D[j])) j++;
      const a = cur.length ? cur[cur.length - 1] : D[i], b = j < D.length ? D[j] : D[D.length - 1]; any = true;
      if (cur.length > 1) out.push({ pts: cur }); out.push({ gap: 1, a, b }); cur = j < D.length ? [D[j]] : []; i = j + 1;
    }
    if (!any) return null; if (cur.length > 1) out.push({ pts: cur });
    return out;
  },
  // the way as legs: fixed lines along the roads ({ pts }) and the settlements in between ({ s, a, b }: from where the way comes in to where it leaves)
  build(T, J, last, fastIsl) {
    const L = [], A = J.A, B = J.B; let cur = [], open = null;
    const flush = () => { if (cur.length) L.push({ pts: cur }); cur = []; };
    const ln = r => this.rln(r);
    const fork = (r, i, out) => { const e = i < .5 ? 0 : i > r.n - 1.5 ? 1 : -1; let f = e >= 0 && r.fk && r.fk[e]; if (!f) return null; const seg = [];
      for (let n = 0; f && n < 8; n++) { const G = f.r, g = f.st ? G.n - 1 : 0, l = ln(G); for (let k = f.k; k !== g; k += g > f.k ? 1 : -1) seg.push([G.px[k], G.pz[k], l]); seg.push([G.px[g], G.pz[g], l]); isl(G); f = G.fk && G.fk[g ? 1 : 0]; }
      if (!out) seg.reverse(); return seg; };
    const part = (r, i0, i1) => { const a = Math.min(i0, i1), b = Math.max(i0, i1), l = ln(r); let seg = []; for (let i = Math.ceil(a); i <= Math.floor(b); i++) seg.push([r.px[i], r.pz[i], l]); if (i0 > i1) seg.reverse(); isl(r);
      const pre = fork(r, i0, 0), post = fork(r, i1, 1); if (pre) seg = pre.concat(seg); if (post) seg = seg.concat(post); for (const q of seg) put(q); };
    const put = q => { if (open) { open.b = q; L.push(open); open = null; } cur.push(q); };
    const IS = L.isl = [], isl = r => { const list = fastIsl ? (r.isl || []) : Xing.isls(T, T._rn || Roads.init(T), r); for (const s of list) if (IS.indexOf(s) < 0) IS.push(s); };
    const town = (id, a) => { const k = +id.slice(1), s = Settle.cell(T, Math.floor(k / 65536) - 32768, k % 65536 - 32768).s; if (s) { flush(); open = { s, a, b: null }; } };
    const stub = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (J.car && d > 8 && d <= NAVI_STUB) { flush(); L.push({ gap: 1, a, b }); return 1; } return 0; };   // a car from a point to its road and from its road to a point: off the roads (Navi.gap)
    if (A.s) town(A.id, J.a); else { if (!stub(J.a, [A.x, A.z])) put(J.a); put([A.x, A.z]); }
    if (!last) part(A.r, A.i, B.i);
    else {
      const chain = []; for (let n = last; n; n = n.prev) chain.push(n); chain.reverse();
      if (!A.s) part(A.r, A.i, chain[0].id === A.r.na ? 0 : A.r.n - 1);
      for (let i = 0; i < chain.length; i++) {
        const n = chain[i];
        if (n.arc) { const r = Roads.line(T, n.arc); if (r) part(r, n.arc.rev ? r.n - 1 : 0, n.arc.rev ? 0 : r.n - 1); else put(Roads.node(T, n.id)); }
        if (n.id[0] === 's' && !(i === 0 && A.s)) town(n.id, cur.length ? cur[cur.length - 1] : J.a);
      }
      if (!B.s) part(B.r, last.id === B.r.na ? 0 : B.r.n - 1, B.i);
    }
    if (B.s) { if (open) { open.b = J.b; L.push(open); open = null; } else { const p = cur.length ? cur[cur.length - 1] : J.a; flush(); L.push({ s: B.s, a: p, b: J.b }); } }
    else { put([B.x, B.z]); if (!stub([B.x, B.z], J.b)) cur.push(J.b); }
    flush(); return L;
  },
  // the way round the island of a roundabout on the right-hand side (as Town.rdPath drives it), not across it: the points of
  // the road's axis inside the ring become an arc from where the way comes in to where it leaves, a point every 5 cells
  // (re: the way comes onto the ring and leaves it by a bend of that radius, tangent to both, as the entry and the exit of a real roundabout
  // are drawn (NCHRP Report 672, 6.4.5 and 6.4.6): radial and then along the ring is a corner no car follows)
  // Islands that run into each other are one island (seed 20261140 at 619,-1630: two rings 22 cells apart, and the way round the second went back
  // over the first): the way goes along the outside of them all, by the angle round their middle
  isle(I, seg, l, re) {
    for (const s of this.isles(I)) {
      const R = NAVI_RING, inn = p => s.D.some(d => Math.hypot(p[0] - d.x, p[1] - d.z) < d.ri + R); let i0 = -1, i1 = -1; for (let i = 0; i < seg.length; i++) if (inn(seg[i])) { if (i0 < 0) i0 = i; i1 = i; }
      if (i0 < 0) continue;
      const p = seg[Math.max(0, i0 - 1)], q = seg[Math.min(seg.length - 1, i1 + 1)], dx = q[0] - p[0], dz = q[1] - p[1], dl = Math.hypot(dx, dz) || 1;
      const a0 = Math.atan2(p[1] - s.z, p[0] - s.x), a1 = Math.atan2(q[1] - s.z, q[0] - s.x), am = Math.atan2(dx / dl, -dz / dl);   // am: the right-hand side, the way rdPath offsets a lane
      const ccw = (((am - a0) % TAU) + TAU) % TAU <= (((a1 - a0) % TAU) + TAU) % TAU, sw = ccw ? (((a1 - a0) % TAU) + TAU) % TAU : -((((a0 - a1) % TAU) + TAU) % TAU);
      // the outside of the islands from angle a on, w round their middle, the ring at r from each island: points about 5 cells apart
      const arc = (a, w, r, ln) => { const n = Math.max(2, Math.ceil(Math.abs(w) * s.r / 5)), A = []; for (let k = 1; k < n; k++) { const u = Math.cos(a + w * k / n), v = Math.sin(a + w * k / n), e = this.rim(s, u, v, r); A.push(ln == null ? [s.x + u * e, s.z + v * e] : [s.x + u * e, s.z + v * e, ln]); } return A; };
      if (re && !ccw) {   // (a side too short for a bend, the road ends at the ring: straight onto it)
        const A = this.bend(s, R, re, seg.slice(0, i0), 1) || { pts: seg.slice(0, i0), a: a0 }, B = this.bend(s, R, re, seg.slice(i1 + 1).reverse(), -1) || { pts: seg.slice(i1 + 1).reverse(), a: a1 };
        const w = (((A.a - B.a) % TAU) + TAU) % TAU;
        if (w <= -sw) { seg = A.pts.concat(arc(A.a, -w, R), B.pts.reverse()); continue; }
      }
      const ra = l == null && p[2] ? Math.min(R, NAVI_AXIS) : R;   // (a way of the navigator on a road with lanes: the axis of the ring, and the lane as the way beside it)
      seg = seg.slice(0, i0).concat(arc(a0, sw, ra, l == null ? R - ra : l), seg.slice(i1 + 1));
    }
    return seg;
  },
  // the islands I as groups of those that run into each other: { x, z (their middle), r (the reach of the ring from there), D }
  isles(I) {
    const G = []; for (const s of I) { let g = [s]; for (let i = G.length; i--;) if (G[i].some(d => Math.hypot(d.x - s.x, d.z - s.z) < d.ri + s.ri)) g = G.splice(i, 1)[0].concat(g); G.unshift(g); }
    return G.reverse().map(D => { const x = D.reduce((a, d) => a + d.x, 0) / D.length, z = D.reduce((a, d) => a + d.z, 0) / D.length; return { x, z, D, r: Math.max(...D.map(d => Math.hypot(d.x - x, d.z - z) + d.ri + NAVI_RING)) }; });
  },
  // how far the outside of a group of islands with a ring r wide is from its middle in the direction (u, v)
  rim(s, u, v, r) {
    let e = 0; for (const d of s.D) { const x = d.x - s.x, z = d.z - s.z, b = x * u + z * v, q = b * b - x * x - z * z + (d.ri + r) ** 2; if (q >= 0) e = Math.max(e, b + Math.sqrt(q)); }
    return e;
  },
  // the line P up to the ring (r from the islands of the group s), its end cut back to where a bend of radius re to the right (sd -1: P is the
  // way out, seen backwards) leaves it and touches the ring from outside: { pts (with the bend), a (the angle of the touch round the middle of
  // the group) }, null where P is too short
  bend(s, r, re, P, sd) {
    for (let i = P.length - 1; i > 0; i--) {
      const a = P[i], b = P[i - 1], dx = a[0] - b[0], dz = a[1] - b[1], m = Math.hypot(dx, dz); if (m < 1e-6) continue; const nx = -dz / m * sd, nz = dx / m * sd;
      for (let e = 0; e < m; e++) {
        const x = a[0] - dx / m * e, z = a[1] - dz / m * e, cx = x + nx * re, cz = z + nz * re; let D = null, far = 1e9; for (const d of s.D) { const f = Math.hypot(cx - d.x, cz - d.z) - d.ri - r - re; if (f < far) { far = f; D = d; } } if (far < 0) continue;
        const f0 = Math.atan2(-nz, -nx), f = _wrap(Math.atan2(D.z - cz, D.x - cx) - f0), n = Math.max(1, Math.ceil(Math.abs(f) * re / 5)), pts = P.slice(0, i);
        for (let k = 0; k <= n; k++) pts.push([cx + Math.cos(f0 + f * k / n) * re, cz + Math.sin(f0 + f * k / n) * re]);
        const t = pts[pts.length - 1]; return { pts, a: Math.atan2(t[1] - s.z, t[0] - s.x) };
      }
    }
    return null;
  },
  // the legs as one line: points that sit on top of each other dropped, the corners rounded
  join(L, road) {
    let P = []; for (const g of L) for (const q of g.pts || []) { const e = P[P.length - 1]; if (!e || Math.hypot(q[0] - e[0], q[1] - e[1]) > .5) P.push(q); }
    if (L.isl && L.isl.length && P.length > 2) P = this.isle(L.isl, P);
    if (P.length < 2) P = [L[0].a || L[0].pts[0], L[L.length - 1].b || L[L.length - 1].pts.slice(-1)[0]];
    P = this.round(P); let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    return { pts: P, len, road };
  },
  // rounded corners: every turn sharper than about 8° becomes a curve of up to NAVI_RND cells either side (a quadratic Bézier, 6 pieces)
  round(P) {
    if (P.length < 3) return P; const out = [P[0]];
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], p = P[i], b = P[i + 1], l0 = Math.hypot(p[0] - a[0], p[1] - a[1]), l1 = Math.hypot(b[0] - p[0], b[1] - p[1]);
      const ux = (p[0] - a[0]) / (l0 || 1), uz = (p[1] - a[1]) / (l0 || 1), vx = (b[0] - p[0]) / (l1 || 1), vz = (b[1] - p[1]) / (l1 || 1);
      if (l0 < 1 || l1 < 1 || ux * vx + uz * vz > .99) { out.push(p); continue; }
      const r = Math.min(NAVI_RND, l0 * .45, l1 * .45), sx = p[0] - ux * r, sz = p[1] - uz * r, ex = p[0] + vx * r, ez = p[1] + vz * r, ln = p[2];
      for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; out.push([u * u * sx + 2 * u * t * p[0] + t * t * ex, u * u * sz + 2 * u * t * p[1] + t * t * ez, ln]); }
    }
    out.push(P[P.length - 1]); return out;
  },

  // ---- level 2: the streets of a settlement ----
  // what a car may drive on in a plan: the one rule of the plan itself (Settle.drv)
  drv(v, vil, ped) { return Settle.drv(v, vil, ped); },
  // The street pieces of its plan (P.sg, the avenue and the roundabout of the town on the home street) checked against the mask (a piece a car park
  // or a building was put over later is cut there) and cut where they meet (Urban.graph): { N, E, H: hash of the edges by 32-cell bucket }.
  // A walker may also cross the middle square: the streets that end at it are joined to its middle. Made once per plan.
  // A car keeps to what a car can take (Navi.drv): a street of a half width of NAVI_CARW and more, on asphalt or, in a village, on its dirt
  // (the paths of a park and the sidewalks are the walker's: cc = Infinity there).
  tg(P, kind) {
    if (P._tg !== undefined) return P._tg;
    if (!P.sg || !P.sg.length || typeof Urban === 'undefined') return P._tg = null;
    if (typeof HNav !== 'undefined' && HNav.blockData) {
      const hd = HNav.blockData(P.L, P.s || { kind }, P);
      return P._tg = hd ? hd.tg : null;
    }
    const m = P.m, S = P.S, ok = v => v === SM.ROAD || v === SM.LINE || v === SM.PATH || v === SM.PLAZA, at = (x, z) => { const i = Math.round(x - P.ox), j = Math.round(z - P.oz); return i < 0 || j < 0 || i >= S || j >= S ? 0 : m[j * S + i]; };
    const rd = P.sg.map(g => [g[0] + P.ox, g[1] + P.oz, g[2] + P.ox, g[3] + P.oz, g[4], g[7]]);   // g[7]: the profile of a street with lanes (Street)
    // The lanes of an estate laid as paths (a dacha partnership, allotments, a kampong: Estate paints them, they are no street pieces of
    // the plan) are ways of the settlement like its streets. Without them a place deep in a large estate had no way: further than the
    // search of Navi.near from any street, the way crossed the settlement through its middle, over the plots and the fence (seed
    // 20261139, village Akurnes, from 1143,-960), and a way to a plot was searched on the mask from the street on (seed 123456, Kai Kai)
    for (const e of P.est || []) for (const l of e.lanes) if (l[2]) rd.push([l[0][0], l[0][1], l[1][0], l[1][1], l[2], undefined]);
    // and so is a footpath of the network the town brought in to a street (P.fp, 34_weave.js): a path the plan painted
    for (const g of P.fp || []) rd.push([g[0], g[1], g[2], g[3], g[4], undefined]);
    const G = Urban.keep(P, Urban.ave(P, rd), ok);
    if (!G.length) return P._tg = null;
    const { N, E } = Urban.graph(G), cx = P.ox + (S >> 1), cz = P.oz + (S >> 1);
    const vil = kind === 0, sb = Urban.stands ? Urban.stands(P) : null, lost = [];
    const onSq = (ax, az, bx, bz) => { const d = Math.hypot(bx - ax, bz - az); let n = 0, k = 0; for (let t = 0; t < d + 1; t += 1.5) { const u = Math.min(t, d); k++; if (at(ax + (bx - ax) * u / (d || 1), az + (bz - az) * u / (d || 1)) === SM.PLAZA) n++; } return 1 + 1.5 * n / (k || 1); };
    const e2c = (w, p) => w < NAVI_CARW ? Infinity : p ? Street.cost(p) : w >= 7 ? 1 : w >= 5 ? 1.35 : w >= 4 ? 2 : 3;
    const free = (ax, az, bx, bz, sq, car) => { const d = Math.hypot(bx - ax, bz - az); let st = 1; for (let t = car ? 0 : 1; t < d + (car ? 1 : 0); t += 1.5) { const u = Math.min(t, d), x = ax + (bx - ax) * u / (d || 1), z = az + (bz - az) * u / (d || 1), v = at(x, z); if (car ? !(this.drv(v, vil, P.sqp) && Settle.offSq(P, x, z)) : !(ok(v) || sq && (v === SM.PARK || v === SM.WALK))) return 0; if (car && sb && v === SM.PLAZA && sb[Math.round(z - P.oz) * S + Math.round(x - P.ox)]) st = 2; } return st; };
    for (const e of E) { const A = N[e.a], B = N[e.b], f = free(A.x, A.z, B.x, B.z, false, true); e.fc = e.len; e.cc = f === 1 ? e.len * e2c(e.w, e.p) * onSq(A.x, A.z, B.x, B.z) : Infinity; if (f === 2) lost.push([A.x, A.z, B.x, B.z]); }
    const link = (i, j, w, d, sq) => { N[i].e.push(E.length); N[j].e.push(E.length); const A = N[i], B = N[j]; E.push({ a: i, b: j, w, len: d, fc: d, cc: free(A.x, A.z, B.x, B.z, false, true) === 1 ? d * (sq ? 2.5 : e2c(w) * onSq(A.x, A.z, B.x, B.z)) : Infinity }); };
    // loose ends: a street that stops short of the one it was meant to join (the two come within a few cells, the mask between is street)
    const n0 = N.length;
    for (let i = 0; i < n0; i++) {
      const q = N[i]; if (q.e.length !== 1) continue; let best = null, bd = 1e9; const w0 = E[q.e[0]].w;
      for (let k = 0; k < E.length; k++) { const e = E[k]; if (e.a === i || e.b === i) continue; const A = N[e.a], B = N[e.b], hx = B.x - A.x, hz = B.z - A.z, t = clamp(((q.x - A.x) * hx + (q.z - A.z) * hz) / (hx * hx + hz * hz || 1), 0, 1), d = Math.hypot(A.x + hx * t - q.x, A.z + hz * t - q.z); if (d < bd && d <= Math.max(4, e.w) + 8) { bd = d; best = [k, t]; } }
      if (!best) continue; const ei = best[0], e = E[ei], A = N[e.a], B = N[e.b], t = best[1], x = A.x + (B.x - A.x) * t, z = A.z + (B.z - A.z) * t;
      // (a walker's path that ends at the sidewalk of a street is joined to the street across the sidewalk: the footpath a town brought in,
      // P.fp, ended two cells of sidewalk short of the avenue of Königsstadt, seed 20261129 ['town'] at -1003,571, and every way on foot
      // through its gate crossed the town straight through its middle)
      if (!free(q.x, q.z, x, z, w0 < NAVI_CARW)) continue;
      let j; if (t * e.len < 4) j = e.a; else if ((1 - t) * e.len < 4) j = e.b; else {   // the edge is split at the foot of the weld
        j = N.length; N.push({ x, z, e: [], g: -1 }); const ob = e.b, l0 = t * e.len, l1 = e.len - l0;
        N[ob].e[N[ob].e.indexOf(ei)] = E.length; N[j].e.push(ei, E.length); const k = e.len ? e.cc / e.len : e2c(e.w, e.p); E.push({ a: j, b: ob, w: e.w, p: e.p, len: l1, fc: l1, cc: l1 * k }); e.b = j; e.len = l0; e.fc = l0; e.cc = l0 * k; }
      link(i, j, Math.min(w0, e.w), Math.max(.5, Math.hypot(N[j].x - q.x, N[j].z - q.z)), false);
    }
    const part = k => { for (const q of N) q[k] = -1; let nc = 0; for (let i = 0; i < N.length; i++) { if (N[i][k] >= 0) continue; const st = [i]; N[i][k] = nc; while (st.length) { const j = st.pop(); for (const ei of N[j].e) { const e = E[ei], o = e.a === j ? e.b : e.a; if (N[o][k] < 0 && !(k === 'g' && e.cc === Infinity)) { N[o][k] = nc; st.push(o); } } } nc++; } };
    // the middle square: the streets that reach it are joined across it for a walker (a car too where the plan has no street round the
    // square: it pays more there and does not cross a park)
    const sq = at(cx, cz); if (sq === SM.PLAZA || sq === SM.PARK || sq === SM.PATH) {
      const k = N.length; N.push({ x: cx, z: cz, e: [], g: -1 });
      for (let i = 0; i < k; i++) { const q = N[i], d = Math.hypot(q.x - cx, q.z - cz); if (d > 48 || !free(q.x, q.z, cx, cz, true)) continue; link(i, k, 4, Math.max(.5, d), true); }
    }
    // streets that met only on a square whose furniture closes it to a car (a one-way lane that went on across it too): joined round
    // it over its roadway (Urban.bypass); a walker crosses the square and has no business there
    for (const q of Urban.bypass(P, N, lost, k => { const o = []; for (const i of N[k].e) if (Street.go(E[i], k)) o.push(E[i].a === k ? E[i].b : E[i].a); return o; })) {
      let pr = q.a; const put = k => { const A = N[pr], B = N[k], d = Math.max(.5, Math.hypot(B.x - A.x, B.z - A.z)); A.e.push(E.length); B.e.push(E.length); E.push({ a: pr, b: k, w: q.w, len: d, fc: d * 3, cc: d * 3 }); pr = k; };   // (the last resort, as a narrow lane is: where lanes lead there, a car keeps to them and their way)
      for (const p of q.pts) { N.push({ x: p[0], z: p[1], e: [], g: -1 }); put(N.length - 1); } put(q.b);
    }
    part('g');
    part('gf');   // the parts that hang together: g for a car, gf for a walker (with the square)
    // A walker's path brought in (P.fp) or estate lane whose kerb junction has >=2 path edges (so it was skipped as a loose end)
    // still joins its street across the sidewalk when a street of another walker component lies within sidewalk reach.
    for (;;) {
      let welded = false;
      const szf = new Map(); for (const q of N) szf.set(q.gf, (szf.get(q.gf) || 0) + 1);
      let mf = -1, bf = 0; for (const [k, v] of szf) if (v > bf) { bf = v; mf = k; }
      if (szf.size <= 1) break;
      let bi = -1, bei = -1, bt = 0, bd = 1e9, bw = 1.5;
      for (let i = 0; i < N.length; i++) {
        const q = N[i]; if (q.gf === mf || !q.e.length) continue;
        let w0 = 1e9; for (const ei of q.e) w0 = Math.min(w0, E[ei].w);
        for (let k = 0; k < E.length; k++) {
          const e = E[k], A = N[e.a], B = N[e.b]; if (A.gf === q.gf) continue;
          const hx = B.x - A.x, hz = B.z - A.z, t = clamp(((q.x - A.x) * hx + (q.z - A.z) * hz) / (hx * hx + hz * hz || 1), 0, 1);
          const x = A.x + hx * t, z = A.z + hz * t, d = Math.hypot(x - q.x, z - q.z);
          if (d < bd && d <= Math.max(4, e.w) + 14 && free(q.x, q.z, x, z, true)) { bd = d; bi = i; bei = k; bt = t; bw = Math.min(w0, e.w); }
        }
      }
      if (bi >= 0) {
        const e = E[bei], A = N[e.a], B = N[e.b], x = A.x + (B.x - A.x) * bt, z = A.z + (B.z - A.z) * bt, q = N[bi];
        let j;
        if (bt * e.len < 4) j = e.a;
        else if ((1 - bt) * e.len < 4) j = e.b;
        else {
          j = N.length; N.push({ x, z, e: [], g: -1, gf: A.gf }); const ob = e.b, l0 = bt * e.len, l1 = e.len - l0;
          N[ob].e[N[ob].e.indexOf(bei)] = E.length; N[j].e.push(bei, E.length);
          const k = e.len ? e.cc / e.len : e2c(e.w, e.p);
          E.push({ a: j, b: ob, w: e.w, p: e.p, len: l1, fc: l1, cc: l1 * k }); e.b = j; e.len = l0; e.fc = l0; e.cc = l0 * k;
        }
        link(bi, j, bw, Math.max(.5, Math.hypot(N[j].x - q.x, N[j].z - q.z)), false);
        part('g'); part('gf'); welded = true;
      }
      if (!welded) break;
    }
    { const sz = new Map(); for (const q of N) sz.set(q.g, (sz.get(q.g) || 0) + 1); let main = -1, bs = 0; for (const [k, v] of sz) if (v > bs) { bs = v; main = k; } Street.fix(N, E, main); }   // a car can come back from every street (Street.fix)
    const H = new Map(); E.forEach((e, i) => { const a = N[e.a], b = N[e.b]; for (let bz = Math.floor(Math.min(a.z, b.z) / 32); bz <= Math.floor(Math.max(a.z, b.z) / 32); bz++) for (let bx = Math.floor(Math.min(a.x, b.x) / 32); bx <= Math.floor(Math.max(a.x, b.x) / 32); bx++) { const k = bx * 65536 + bz; let l = H.get(k); if (!l) H.set(k, l = []); l.push(i); } });
    return P._tg = { N, E, H };
  },
  // the nearest points of the streets to (x, z), one for every part of the net: Map(part → { e, t, x, z, d })
  near(G, x, z, car) {
    const out = new Map(), N = G.N, E = G.E, seen = new Set();
    const bx0 = Math.floor(x / 32), bz0 = Math.floor(z / 32);
    for (let r = 0; r <= 8; r++) {
      for (let bz = bz0 - r; bz <= bz0 + r; bz++) for (let bx = bx0 - r; bx <= bx0 + r; bx++) { if (Math.max(Math.abs(bx - bx0), Math.abs(bz - bz0)) !== r) continue; const l = G.H.get(bx * 65536 + bz); if (l) for (const i of l) { if (seen.has(i)) continue; seen.add(i); const e = E[i]; if (car && e.cc === Infinity) continue; const a = N[e.a], b = N[e.b], hx = b.x - a.x, hz = b.z - a.z, t = clamp(((x - a.x) * hx + (z - a.z) * hz) / (hx * hx + hz * hz || 1), 0, 1), px = a.x + hx * t, pz = a.z + hz * t, d = Math.hypot(px - x, pz - z), g = car ? a.g : a.gf, o = out.get(g); if (!o || d < o.d) out.set(g, { e: i, t, x: px, z: pz, d }); } }
      if (r >= 2 && out.size) { let far = 0; for (const o of out.values()) far = Math.max(far, o.d); if (far < (r - 1) * 32 && r >= 4) break; }   // every part found so far is nearer than what is left
    }
    return out;
  },
  // from a to b through the settlement s along its streets: [[x, z, lane], …] (a and b are the ends, off the streets). A plan that is not made
  // yet is made for a settlement the way starts or ends in and for one near the player; one the way only passes far away is crossed through
  // its middle (the roads run on as streets to the square there) until the player comes nearer and the way is found again
  town(w, s, a, b, J, ms = 1e9, t0 = 0) {
    const q = this.town0(w, s, a, b, J, ms, t0);
    if (q === undefined) return undefined;
    if (!q) return null;   // a car's way the streets do not join: across the plan off the streets (Navi.gap)
    const n = q.length, d = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]);
    if (n > 2) { if (a === J.a) J.oa = d(a, q[1]); if (b === J.b) J.ob = d(b, q[n - 1] === b ? q[n - 2] : q[n - 1]); }   // how far the ends are off the streets (the way of a car to a square ends at its kerb, town0)
    return q;
  },
  town0(w, s, a, b, J, ms = 1e9, t0 = 0) {
    const end = a === J.a || b === J.b;
    if (!s.plan && !this.full && !J.full && (ms < 1e6 || !end && Math.hypot(s.x - J.a[0], s.z - J.a[1]) > s.R + 1500)) { const gs = J.gs || (J.gs = []); if (!gs.includes(s)) gs.push(s); return end ? [a, b] : [a, [s.x, s.z], b]; }   // (a guess, told to who asked: Navi.sure)
    if (!s.plan && ms < 1e6) {
      Settle.step(w, s, Math.max(0.2, ms - (now() - t0)));
      if (!s.plan || now() - t0 > ms) return undefined;
    }
    const P = Settle.plan(w, s); if (!P) return [a, b];
    if (P._tg === undefined && ms < 1e6 && typeof HNav !== 'undefined' && HNav.blockDataG) {
      const bg = P._hnavG || (P._hnavG = HNav.blockDataG(w, s, P));
      while (now() - t0 <= ms) { const r = bg.next(); if (r.done) { P._hnavG = null; break; } }
      if (P._hnavG) return undefined;
    }
    const G = this.tg(P, s.kind), car = J.car;
    if (!G) { const q = this.streets(w, s, a, b, car); return q || (car ? null : [a, [s.x, s.z], b]); }   // a town of an old world: its street mask
    const NA = this.near(G, a[0], a[1], car), NB = this.near(G, b[0], b[1], car); let sa = null, sb = null, bd = 1e9;
    for (const [g, o] of NA) { const q = NB.get(g); if (q && o.d + q.d < bd) { bd = o.d + q.d; sa = o; sb = q; } }
    // no part of the net has both ends near it (a house was put over a junction): the street mask decides, else the nearest part all the same
    // (an end the net does not reach, where the plan built a street piece otherwise than it was drawn and the net left it out: only the
    // stretch from that end to the net is found on the mask; the rest of the town keeps to the net, its lanes and its one-way pieces. The
    // whole crossing on the mask lay left of the middle of the streets it took: seed 20261140, the town at -2120,-565)
    // (the way of a car to a place on the square the plan gave a street round ends on the street, at the kerb: the rest is walked)
    let pre = null, post = null; const kerb = car && b === J.b && Settle.inSq(P, b[0], b[1], 5);
    if (!sa) { const q = this.streets(w, s, a, b, car); return q || (car ? null : [a, [s.x, s.z], b]); }
    if (bd > 24) {
      if (sa.d > 12) pre = this.streets(w, s, a, [sa.x, sa.z], car); if (sb.d > 12 && !kerb) post = this.streets(w, s, [sb.x, sb.z], b, car);
      if (sa.d > 12 && !pre || sb.d > 12 && !kerb && !post) { const q = this.streets(w, s, a, b, car); if (q) return q; pre = post = null; }
    }
    // a car keeps to the kerb lane of a street with lanes (e.p) and drives a one-way piece only from its a to its b
    const N = G.N, E = G.E, ea = E[sa.e], eb = E[sb.e], cost = e => car ? e.cc : e.fc, lane = e => !car || (e && (e.cls === 4 || e.cls === 5 || e.cls === 'track' || (e.w && e.w <= 12))) ? 0 : e.p ? Street.lane(e.p, 0) : Math.max(0, Math.min(e.w / 2, e.w - 4.4, NAVI_LANE));
    const owA = car && ea.p && ea.p.ow, owB = car && eb.p && eb.p.ow;
    const out = pre ? pre.slice(0, -1) : [a]; out.push([sa.x, sa.z, lane(ea)]);
    const fin = () => { out.push([sb.x, sb.z, lane(eb)]); if (post) for (let i = 1; i < post.length; i++) out.push(post[i]); else if (!kerb) out.push(b); return out; };
    if (sa.e === sb.e && (!owA || sb.t >= sa.t)) return fin();
    // Dijkstra from the two ends of the first street piece to either end of the last (a binary heap on [cost, node])
    const n = N.length, d = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), via = new Int32Array(n).fill(-1), H = [];
    const push = (c, k) => { H.push([c, k]); let i = H.length - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } };
    const pop = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { const x = 2 * i + 1, y = x + 1; let m = i; if (x < H.length && H[x][0] < H[m][0]) m = x; if (y < H.length && H[y][0] < H[m][0]) m = y; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m; } } return t; };
    const seed = (k, c) => { if (c < d[k]) { d[k] = c; from[k] = -1; via[k] = sa.e; push(c, k); } };
    if (!owA) seed(ea.a, sa.t * cost(ea)); seed(ea.b, (1 - sa.t) * cost(ea));
    let end2 = -1, best = Infinity;
    while (H.length) {
      const [c, k] = pop(); if (c > d[k]) continue; if (c >= best) break;
      if (k === eb.a || k === eb.b && !owB) { const f = c + (k === eb.a ? sb.t : 1 - sb.t) * cost(eb); if (f < best) { best = f; end2 = k; } }
      for (const ei of N[k].e) { const e = E[ei]; if (car && e.p && !Street.go(e, k) || J.ban && !J.lax && this.near2(N[e.a], N[e.b], J.ban)) continue; const o = e.a === k ? e.b : e.a, f = c + cost(e); if (f < d[o]) { d[o] = f; from[o] = k; via[o] = ei; push(f, o); } }
    }
    if (end2 < 0) return this.streets(w, s, a, b, car) || (car ? null : [a, [s.x, s.z], b]);
    const seq = []; for (let k = end2; k >= 0; k = from[k]) seq.push(k); seq.reverse();
    for (let i = 0; i < seq.length; i++) { const q = N[seq[i]], e = i + 1 < seq.length ? E[via[seq[i + 1]]] : eb; out.push([q.x, q.z, lane(e)]); }
    return fin();
  },

  // ---- ways for the cars of the services: the police (79_law.js) and the fire brigade (74_town.js) ----
  // Navi.way(w, [ax, az], [bx, bz], cb): the same search as the player's way in a car (along the roads, A* in slices of a few milliseconds,
  // through the settlements along their streets), the ends off the roads around what stands in the way (Navi.ends), then moved to the right lane.
  // cb gets a line { pts, cum, L } (Navi.at reads it). Jobs of an old world are dropped.
  jobs: [],
  // A driver's way crosses a settlement whose plan is not made yet by a guess, straight through its middle (town0), and the plan is there by
  // the time the car is: the ride went on by the guess, over the grass and along the wall of a house. So whoever drives a long way keeps
  // what was guessed on it (L.gs: J.out.gs) and asks here now and then: once a plan is known, the same way is searched again from the same
  // start (L.o to L.to, around L.ban), so all of it before that settlement is the same line, and the driver goes on where he is on the new
  // one (one that is on the guessed stretch already keeps it: the lines are not one there). shape: what the driver makes of a line (Taxi.stop); done: called after the change
  sure(w, L, lim, shape, done) {
    if (!L.gs || !L.l || !L.gs.some(s => s.plan)) return false;
    const l0 = L.l; L.gs = null;
    this.way(w, L.o, L.to, (l, raw, out) => {
      if (L.l !== l0) return; const n = shape ? shape(l, raw) : l; L.gs = out.gs || null;
      const s = this.same(l0, n, L.s, NAVI_SURE); if (s >= 0) { L.l = n; L.s = s; if (done) done(); }
    }, L.ban, lim);
    return true;
  },
  // the place on line m where line l is at s, when the two are one from there on for n cells; -1: nowhere
  same(l, m, s, n) {
    const p = this.at(l, s), P = m.pts, one = t => { for (let k = 0; k <= n; k += 6) { const a = this.at(l, Math.min(l.L, s + k)), b = this.at(m, Math.min(m.L, t + k)); if (Math.hypot(a.x - b.x, a.z - b.z) > 1.5) return false; } return true; };
    for (let i = 1; i < P.length; i++) {
      const [x, z] = P[i - 1], hx = P[i][0] - x, hz = P[i][1] - z, f = clamp(((p.x - x) * hx + (p.z - z) * hz) / (hx * hx + hz * hz || 1), 0, 1); if (Math.hypot(x + hx * f - p.x, z + hz * f - p.z) > 1.5) continue;
      const t = m.cum[i - 1] + (m.cum[i] - m.cum[i - 1]) * f; if (one(t)) return t;
    }
    return -1;
  },
  // ban: places the way must keep away from ([x, z, r] circles: a street blocked for good, Taxi.reroute): the roads and the street pieces
  // that pass through them are left out of both searches, and the ends off the roads go round them
  // full: nothing is guessed: the plan of every settlement on the way is made first (in slices), so the way is the same for whoever asks, wherever they stand
  way(w, a, b, cb, ban, lim, full) { const J = this.start(w, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, true); J.cb = cb; J.w = w; J.ban = ban && ban.length ? ban : null; J.lim = lim || null; J.full = full ? 1 : 0; this.jobs.push(J); return J; },
  // does a road (an arc of the graph) or a street piece (from node p to node q) pass through one of the circles
  banned(T, a, ban) { const r = Roads.line(T, a); if (!r) return false; for (let i = 0; i < r.n; i++) for (const [x, z, R] of ban) if (Math.hypot(r.px[i] - x, r.pz[i] - z) < R) return true; return false; },
  near2(p, q, ban) { const dx = q.x - p.x, dz = q.z - p.z, L2 = dx * dx + dz * dz || 1; for (const [x, z, R] of ban) { const f = clamp(((x - p.x) * dx + (z - p.z) * dz) / L2, 0, 1); if (Math.hypot(p.x + dx * f - x, p.z + dz * f - z) < R) return true; } return false; },
  work(w) {
    const t = now();
    while (this.jobs.length && now() - t < 1.4) { const J = this.jobs[0]; if (J.w !== w) { this.jobs.shift(); continue; } if (!this.step(w, J, Math.max(0.2, 1.4 - (now() - t)))) break; this.jobs.shift(); const raw = J.out.pts; J.cb(this.carWay(raw), raw, J.out); }
  },
  // a way for a car: to the right lane, the corners rounded to a turn a car can drive (Kin.round, 73_kin.js)
  // (what is still too tight for a car is taken in a swing where the road is wide enough for one: Kin.sweep)
  carWay(raw, R) {
    const r = R || KIN_R, t = Math.min(r, KIN_TURN), P = Kin.ease(Kin.round(Kin.unjog(this.lane(raw), r), r), t), T = typeof Walk !== 'undefined' && Walk.w ? Walk.w.T : null; if (!T) return this.line(P);
    const h = NAVI_BODY; return this.line(Kin.sweep(P, t, (x, z, dx, dz, off) => { const l = Math.hypot(dx, dz) || 1, nx = -dz / l * h, nz = dx / l * h, free = (x, z) => off([x, z]) <= h + 2 || this.drives(T, x, z); return free(x + nx, z + nz) && free(x - nx, z - nz); }));
  },
  // may a car be at (x, z): a carriageway, or a street of a settlement whose plan is made (a way through one that is not is only a guess, Navi.sure)
  drives(T, x, z) {
    const k = this.onTar(T, x, z); if (k === 1) return true; const s = k < 0 ? Settle.at(T, x, z) : null, P = s && Settle.ready(s); if (P && P.m && Settle.way(P, s.kind === 0, Math.round(x), Math.round(z))) return true;
    // (a sliver between two roads that meet, narrower than NAVI_SLIT, with asphalt on both sides of it, is no edge; a median is one)
    if (k === 0 && RD_CLS[T.rd].md && Math.abs(T.rdl) < RD_CLS[T.rd].md + .7) return false; const h = NAVI_SLIT / 2, on = (a, b) => this.onTar(T, x + a, z + b) === 1;
    return on(h, 0) && on(-h, 0) || on(0, h) && on(0, -h);
  },
  // is (x, z) on the carriageway of a road of the network: 1 yes, 0 beside one (a verge, a median, a sidewalk), -1 no road there. By the road
  // itself, not by the blocks: a way is laid far beyond the land that is made
  onTar(T, x, z) {
    const q0 = T.q, w0 = WL; T.q = 0; T.at(x, z); const C = T.rd ? RD_CLS[T.rd] : null, d = Math.abs(T.rdl || 0); T.q = q0; WL = w0; return C ? (d <= C.w - 1.2 && !(C.md && d < C.md + .7) ? 1 : 0) : -1;
  },
  line(pts) { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, cum, L: cum[cum.length - 1] }; },
  // the point at s along a line: { x, z, yaw (the direction of the line there), i (its piece) }
  at(l, s) {
    const P = l.pts, C = l.cum, n = P.length; if (n < 2) return { x: P[0][0], z: P[0][1], yaw: 0, i: 0 };
    s = clamp(s, 0, l.L); let lo = 0, hi = n - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (C[m] <= s) lo = m; else hi = m - 1; }
    const a = P[lo], b = P[lo + 1], d = C[lo + 1] - C[lo], f = d > 0 ? (s - C[lo]) / d : 0;
    return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), i: lo };
  },
  // The way of a car that stands on the road, in the middle of it, eases into its lane. The lane begins across the road from the place
  // (its first point is the place itself, the next lies in the lane beside it), and a car that stands along the road cannot drive
  // straight across: a fire engine 42 cells long swung over the kerb and stood there for the whole call. The step aside is spread over
  // len cells of the lane as half a wave of a cosine, the usual path of a lane change: it leaves and arrives along the lane, so the nose
  // of a long body does not swing past the lane (a straight slant threw it 5 cells over the kerb). Measured across the lane, so it
  // follows every bend of it. Only for a step across no wider than NAVI_SLANT. len: twice the length of the body and more
  slant(l, len = 48) {
    const P = l.pts, a = P[0]; let j = 1; if (l.L < 48) return l;
    const y0 = this.at(l, 28).yaw; while (j < P.length - 2 && l.cum[j] < 28 && Math.abs(_wrap(Math.atan2(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]) - y0)) > .2) j++;   // the lane begins at j: before it the step across, its corners rounded
    const b = P[j], n = P[j + 1], tx = n[0] - b[0], tz = n[1] - b[1], tl = Math.hypot(tx, tz) || 1, dx = a[0] - b[0], dz = a[1] - b[1];
    const along = (dx * tx + dz * tz) / tl, side = (dz * tx - dx * tz) / tl; len = Math.min(len, (l.L - l.cum[j]) * .66);
    if (len < 24 || Math.abs(side) > NAVI_SLANT || Math.abs(side) < 1 || Math.abs(along) > NAVI_SLANT) return l;
    const Q = [a], end = along + len; let s = 0, k = j;   // s: along the lane from b
    for (; k < P.length - 1 && s < end; k++) {
      const u = P[k], v = P[k + 1], m = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, ex = (v[0] - u[0]) / m, ez = (v[1] - u[1]) / m;
      for (let e = 0; e < m && s + e < end; e += 6) if (s + e > along + 4) { const o = side * (1 + Math.cos(Math.PI * (s + e - along) / len)) / 2, q = u.slice(); q[0] = u[0] + ex * e - ez * o; q[1] = u[1] + ez * e + ex * o; Q.push(q); }
      if (s + m >= end) { const e = end - s, q = u.slice(); q[0] = u[0] + ex * e; q[1] = u[1] + ez * e; Q.push(q); }
      s += m;
    }
    return this.line(Q.concat(P.slice(k)));
  },
  // a line driven the other way
  back(l) { return this.line(l.pts.slice().reverse()); },
  // keep right: every point but the two ends moves to the right of the way by its third number (the lane of its road or street; none: not
  // on a road). A car that goes +x keeps to +z, as on the home street (its +x lane is the one nearer the houses) and on the roads (Town.rdPath)
  // Which way is "the right" at a point: across the direction of the road there, taken between the points of the road about NAVI_DIR cells
  // before it and after it. Never from a neighbour that is off the roads (the place of the person at the end of the way: with the
  // direction taken to it, the last point of the road moved along the street instead of across it), and not from a neighbour a cell away
  // (the short pieces of street at a junction: each sent its point to its own side). Both made a hook at the end of the way of a car, a
  // lane's width across: a taxi called to a street drove on past the person, round the hook, and stood before a kerb for good
  lane(P) {
    if (P.length < 3) return P; const out = [P[0]], n = P.length, on = i => i > 0 && i < n - 1 && P[i][2] != null, far = (i, j) => Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]) >= NAVI_DIR;
    for (let i = 1; i < n - 1; i++) { const o = P[i][2] || 0; if (!o) { out.push([P[i][0], P[i][1]]); continue; }
      let a = i, b = i; while (on(a - 1) && !far(i, a)) a--; while (on(b + 1) && !far(i, b)) b++;
      if (a === b) { a = i - 1; b = i + 1; }   // (a point of the roads with none beside it: as it was)
      const dx = P[b][0] - P[a][0], dz = P[b][1] - P[a][1], d = Math.hypot(dx, dz) || 1; out.push([P[i][0] - dz / d * o, P[i][1] + dx / d * o]); }
    // A point of the lane is as far from the whole way as its lane is from the middle of the road (the test of a true offset line). On
    // the inside of a corner tighter than that (a street corner 3 cells in radius, the lane 7 out) the moved points pass each other
    // and come nearer to the other arm of the corner: they are not points of the lane, and with them the line made a hook there, back
    // along the street and round. They are left out: the lane goes straight from its last true point before the corner to its first
    // after it, and Kin.round rounds that. (Looked for along the way within NAVI_NEAR lanes of the point, not in another pass of it;
    // against a piece with a narrower lane, by that lane: the wide lane of a road comes near the ring of its roundabout; not against
    // the two pieces the point itself ends: at a sharp corner of the way it stands between them.)
    const cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const sd = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); };
    for (let i = n - 2; i >= 1; i--) { const o = P[i][2] || 0, q = out[i]; if (!o) continue; let bad = false;
      for (let j = i + 1; !bad && j + 1 < n - 1 && cum[j] - cum[i] < o * NAVI_NEAR; j++) bad = sd(q[0], q[1], P[j], P[j + 1]) < Math.min(o, P[j][2] || o, P[j + 1][2] || o) * .85;
      for (let j = i - 2; !bad && j >= 1 && cum[i] - cum[j + 1] < o * NAVI_NEAR; j--) bad = sd(q[0], q[1], P[j], P[j + 1]) < Math.min(o, P[j][2] || o, P[j + 1][2] || o) * .85;
      if (bad) out.splice(i, 1); }
    out.push(P[n - 1]); return out;
  },
  // (For a line that did not come from Navi.way, whose ways have their stretches off the roads already, Navi.gap.)
  // the pieces of the way off the roads (from the start to the first road, from the last road to the end, or all of it where there are no
  // roads) go around what a car cannot drive through (Navi.off)
  ends(w, P, av) {
    const T = w.T, tw = q => { const s = Settle.on && Settle.at(T, q[0], q[1]); return s && s.kind != null && Math.hypot(q[0] - s.x, q[1] - s.z) < s.R - 10; }, n = P.length;
    if (n === 2) return this.off(w, P[0], P[1], false, av) || P;
    let out = P;
    if (!tw(P[n - 1]) && Math.hypot(P[n - 1][0] - P[n - 2][0], P[n - 1][1] - P[n - 2][1]) > 8) { const m = this.off(w, P[n - 2], P[n - 1], false, av); if (m) out = out.slice(0, n - 2).concat(m); }
    if (!tw(P[0]) && Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) > 8) { const m = this.off(w, P[0], P[1], false, av); if (m) out = m.concat(out.slice(2)); }
    return out;
  },
  // A vehicle across the country from a to b: one search for every stretch a way has off the roads (the ends of a way, a detour round a wall,
  // a gap in the network, a town whose streets do not join). A weighted A* (Pohl) on a grid over the land as the seed gives it: every second
  // cell, every fourth or eighth when the two points are far apart. A cell is
  //   paved   — a road of the network, the home street, the road to town, the asphalt of a town plan: cost 1 a cell, no limit of slope
  //             (the road has its own grade, its bridge and its tunnel);
  //   open    — any other ground with nothing standing within the half width of a car: cost NAVI_OFF a cell and more with the slope,
  //             so a way keeps to a road wherever one goes its way and leaves it only for what no road joins;
  //   closed  — water deeper than the vehicle fords (lim.f), a house, a yard or the water of a town plan, a tree or a rock (the terrain),
  //             and, where the world is built, any solid block from 2 to 8 cells over the ground (a fence, a wall, what a player built).
  // A step between two cells is taken only when the land rises or falls no more than the vehicle climbs (lim.g, rise over run): the
  // go / no-go slope of its class (Vcls.lim; NAVI_LIM when the caller names none).
  // An end in a closed cell moves to the nearest open one. Returns the points (the corners cut where the straight line stays open and
  // no steeper) or null.  wet: the other way round, for a boat: only water at least NAVI_KEEL deep with nothing standing in it.
  // Navi.offStart makes the search, Navi.offRun(S, ms) runs a slice of it (true when it is over: S.out, S.hit — it reached the end);
  // Navi.off is the whole of it at once, for a short hop.
  off(w, a, b, wet, av, lim) { const S = this.offStart(w, a, b, wet, av, lim); if (!S) return null; this.offRun(S, 1e9); return S.out; },
  offStart(w, a, b, wet, av, lim) {
    const T = w.T, d = Math.hypot(b[0] - a[0], b[1] - a[1]), M = clamp(Math.round(d * .3), 40, 240); let G = 2, x0, z0, nx, nz, N;
    for (; ; G *= 2) { x0 = Math.floor(Math.min(a[0], b[0]) - M); z0 = Math.floor(Math.min(a[1], b[1]) - M); nx = Math.ceil((Math.max(a[0], b[0]) + M - x0) / G) + 1; nz = Math.ceil((Math.max(a[1], b[1]) + M - z0) / G) + 1; N = nx * nz; if (N <= 160000 || wet || G >= 8) break; }
    if (N > 160000) return null;
    const S = { w, T, a, b, wet: !!wet, lim: lim || NAVI_LIM, G, x0, z0, nx, nz, N, raw: new Int8Array(N).fill(-1), fr: new Int8Array(N).fill(-1), hy: new Float32Array(N), tl: new Float32Array(N).fill(-1), rm: new Uint8Array(N), cl: new Uint8Array(N), P: [], n: 0, out: null, hit: false, done: false };
    if (Settle.on) for (const s of Settle.over(T, x0, z0, x0 + nx * G, z0 + nz * G, [])) if (s.plan && s.plan.m) S.P.push(s);   // the plans that are made: their houses and yards are closed, their asphalt is paved
    if (av) for (const [ax, az, r] of av) for (let z = az - r; z <= az + r; z += G) for (let x = ax - r; x <= ax + r; x += G) { const i = Math.round((x - x0) / G), j = Math.round((z - z0) / G); if (i >= 0 && j >= 0 && i < nx && j < nz && Math.hypot(x - ax, z - az) <= r) S.raw[j * nx + i] = 1; }   // av: [x, z, r] circles to keep out of (a car standing in the way, a place a way is banned from)
    const q0 = T.q, w0 = WL; T.q = 0;
    const s = this.offNear(S, a); let e = this.offNear(S, b); T.q = q0; WL = w0; if (s < 0) return null;
    S.s = s; S.e = e; S.ei = e >= 0 ? e % nx : (b[0] - x0) / G; S.ej = e >= 0 ? (e / nx) | 0 : (b[1] - z0) / G; { const vx = S.ei - s % nx, vz = S.ej - ((s / nx) | 0), vl = Math.hypot(vx, vz) || 1; S.vx = vx / vl; S.vz = vz / vl; }
    S.g = new Float32Array(N).fill(1e9); S.prev = new Int32Array(N).fill(-1); S.H = []; S.g[s] = 0; S.prev[s] = s; S.best = s; this.offPush(S.H, this.offH(S, s) * NAVI_EPS, s);
    return S;
  },
  // what a cell of the search is: 0 open ground, 1 closed, 2 paved (its height in S.hy; NaN on the asphalt of a plan, where no slope is asked)
  offKind(S, k) {
    let v = S.raw[k]; if (v >= 0) return v;
    const T = S.T, w = S.w, G = S.G, x = S.x0 + (k % S.nx) * G, z = S.z0 + ((k / S.nx) | 0) * G, wet = S.wet;
    if (!wet) for (const s of S.P) { if (Math.hypot(x - s.x, z - s.z) > s.R) continue; const P = s.plan, i = Math.round(x - P.ox), j = Math.round(z - P.oz); if (i < 0 || j < 0 || i >= P.S || j >= P.S) continue; const m = P.m[j * P.S + i];
      if (m === SM.BLD || m === SM.YARD || m === SM.WATER) return S.raw[k] = 1; if (this.drv(m, s.kind === 0)) { S.hy[k] = NaN; return S.raw[k] = 2; } break; }
    const h = T.at(x, z), wl = Math.max(T.pool, WL), pv = !wet && (T.rd && T.rd !== 5 || T.lk || T.tn || T.road(Math.floor(x), Math.floor(z))) ? 1 : 0; S.hy[k] = pv && (T.tn || h < wl) ? NaN : h;   // (a tunnel and a bridge: the road is not where the land is)
    v = wet ? (wl - h < NAVI_KEEL ? 1 : 0) : pv ? 2 : wl - h > S.lim.f ? 1 : 0;
    if (v !== 1 && !wet && !pv) { const bx = Math.floor(x / 64), bz = Math.floor(z / 64), bk = bx * 65536 + bz; let L = S.tb && S.tb.get(bk); if (!L) { (S.tb || (S.tb = new Map())).set(bk, L = T.smalls(bx * 64 - 8, bz * 64 - 8, bx * 64 + 72, bz * 64 + 72, [])); }   // the trees and the rocks of the terrain, a block of 64 cells at a time
      for (const t of L) if (Math.abs(t.x - x) <= G && Math.abs(t.z - z) <= G) { v = 1; break; } }
    if (v !== 1 && !(pv && h < wl) && Town.loaded(x, z)) { const g = Math.floor(Math.max(h, wl)); for (let y = wet ? g - 1 : g + 2; y <= g + (wet ? 4 : 8); y++) { const id = w.get(x, y, z); if (id && w.transp[id] !== 2) { v = 1; break; } } }
    return S.raw[k] = v;
  },
  // may a vehicle stand in the cell: a paved one as it is (a road is built clear), any other with nothing closed within its half width
  offOpen(S, k) {
    let v = S.fr[k]; if (v >= 0) return v; const c = this.offKind(S, k); if (c) return S.fr[k] = c === 2 ? 1 : 0;
    const nx = S.nx, nz = S.nz, i = k % nx, j = (k / nx) | 0, r = S.G === 2 ? 2 : 1; v = 1;
    for (let dj = -r; dj <= r && v; dj++) for (let di = -r; di <= r; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz || this.offKind(S, jj * nx + ii) === 1) { v = 0; break; } }
    return S.fr[k] = v;
  },
  // how steep the land is at a cell: the greatest rise or fall to one of its four neighbours, over the run (a vehicle that goes along a
  // slope leans as much as one that goes up it climbs, so the slope counts whichever way it is crossed)
  offTilt(S, k) {
    let v = S.tl[k]; if (v >= 0) return v; const nx = S.nx, i = k % nx, j = (k / nx) | 0, h = S.hy[k]; v = 0;
    if (h === h) for (let d = 0; d < 4; d++) { const ii = i + NAVI_D8[d * 2], jj = j + NAVI_D8[d * 2 + 1]; if (ii < 0 || jj < 0 || ii >= nx || jj >= S.nz) continue; const q = jj * nx + ii; if (this.offKind(S, q) === 2) continue; const hq = S.hy[q]; if (hq === hq) v = Math.max(v, Math.abs(hq - h) / S.G); }   // (next to a road the land is cut or filled to it: the road's own bank, not a slope to cross)
    return S.tl[k] = v;
  },
  // the step from cell k to its neighbour q (run cells apart): how much dearer than a paved cell it is, 0 — not taken (closed, or steeper than the vehicle climbs)
  offStep(S, k, q, run) {
    if (!this.offOpen(S, q)) return 0; if (S.wet) return 1; const pk = S.raw[k] === 2, pq = S.raw[q] === 2, hk = S.hy[k], hq = S.hy[q];
    if (pk && pq) return this.offRim(S, q) ? NAVI_RIM : 1; const gr = Math.max(hk === hk && hq === hq ? Math.abs(hq - hk) / run : 0, pq ? 0 : this.offTilt(S, q)); if (gr > S.lim.g) return 0;
    return (pq ? 1 : NAVI_OFF) * (1 + gr / S.lim.g);
  },
  // a paved cell at the edge of its road (a neighbour is not paved): a little dearer, so a way along a road keeps a cell off its kerb
  offRim(S, q) { let v = S.rm[q]; if (v) return v - 1; const nx = S.nx, i = q % nx, j = (q / nx) | 0; v = 1; for (let d = 0; d < 4; d++) { const ii = i + NAVI_D8[d * 2], jj = j + NAVI_D8[d * 2 + 1]; if (ii < 0 || jj < 0 || ii >= nx || jj >= S.nz || this.offKind(S, jj * nx + ii) !== 2) { v = 2; break; } } S.rm[q] = v; return v - 1; },
  offNear(S, q) { const nx = S.nx, nz = S.nz, i0 = Math.round((q[0] - S.x0) / S.G), j0 = Math.round((q[1] - S.z0) / S.G); for (let r = 0; r <= 14; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = i0 + di, j = j0 + dj; if (i >= 0 && j >= 0 && i < nx && j < nz && this.offOpen(S, j * nx + i)) return j * nx + i; } return -1; },
  // the distance on the grid (straight and diagonal steps), and a hair more away from the straight line between the two ends: of the many
  // ways of the same length on a grid the one along that line is opened first (the tie-break of Amit Patel's notes on heuristics)
  offH(S, k) { const dx = k % S.nx - S.ei, dz = ((k / S.nx) | 0) - S.ej, a = Math.abs(dx), b = Math.abs(dz); return (a > b ? a + b * .4142 : b + a * .4142) + Math.abs(dx * S.vz - dz * S.vx) * .001; },
  offPush(H, f, k) { H.push([f, k]); let i = H.length - 1; while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } },
  offPop(H) { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < H.length && H[a][0] < H[m][0]) m = a; if (b < H.length && H[b][0] < H[m][0]) m = b; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m; } } return t; },
  offRun(S, ms) {
    if (S.done) return true; const T = S.T, q0 = T.q, w0 = WL, t0 = now(), nx = S.nx, nz = S.nz, G = S.G, H = S.H, g = S.g, prev = S.prev, e = S.e; T.q = 0; let end = false;
    // the heap holds (g + NAVI_EPS·h, cell): the search leans towards the end, the way found is at most NAVI_EPS times the cheapest;
    // a cell is opened once (S.cl), which keeps that bound and the count
    while (H.length && S.n < NAVI_OFFN) { const [f, k] = this.offPop(H); if (k === e) { end = true; break; } const hk = this.offH(S, k); if (S.cl[k] || f > g[k] + hk * NAVI_EPS + 1e-3) continue; S.cl[k] = 1; S.n++; if (hk < this.offH(S, S.best)) S.best = k; const i = k % nx, j = (k / nx) | 0;
      for (let d = 0; d < 8; d++) { const ii = i + NAVI_D8[d * 2], jj = j + NAVI_D8[d * 2 + 1]; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue; const q = jj * nx + ii, l = d < 4 ? 1 : 1.4142; if (S.cl[q] || g[k] + l >= g[q]) continue; const m = this.offStep(S, k, q, l * G); if (!m) continue; const c = g[k] + l * m; if (c >= g[q]) continue; g[q] = c; prev[q] = k; this.offPush(H, c + this.offH(S, q) * NAVI_EPS, q); }
      if (!(S.n & 63) && now() - t0 > ms) { T.q = q0; WL = w0; return false; } }
    let z = e; S.hit = e >= 0 && prev[e] >= 0; if (!S.hit) z = S.best;   // not there: as near to the end as an open cell is, where a car stops that cannot get there
    const chain = []; for (let k = z; ; k = prev[k]) { chain.push(k); if (k === S.s) break; } chain.reverse();
    // the corners cut: straight from one cell to a later one where every cell under the line is open, no step of it is too steep and it
    // does not leave a road the cells between keep to
    const see = (p, q, pv) => { const pi = p % nx, pj = (p / nx) | 0, qi = q % nx, qj = (q / nx) | 0, m = Math.max(Math.abs(qi - pi), Math.abs(qj - pj)) * 2; let o = p; for (let k = 1; k <= m; k++) { const c = Math.round(pj + (qj - pj) * k / m) * nx + Math.round(pi + (qi - pi) * k / m); if (c === o) continue; if (!this.offStep(S, o, c, G * Math.hypot(c % nx - o % nx, ((c / nx) | 0) - ((o / nx) | 0))) || pv && S.raw[c] !== 2) return false; o = c; } return true; };
    // (C: the places in the chain that stay; cut again over what stayed until nothing more goes, so a long straight way is one piece)
    const pvd = new Int32Array(chain.length + 1); for (let k = 0; k < chain.length; k++) pvd[k + 1] = pvd[k] + (S.raw[chain[k]] === 2 ? 1 : 0);
    let C = []; for (let k = 0; k < chain.length; k++) C.push(k);
    for (let pass = 0; pass < 4; pass++) { const D = [C[0]];
      for (let i = 0; i < C.length - 1;) { let j = Math.min(C.length - 1, i + 120); while (j > i + 1 && !see(chain[C[i]], chain[C[j]], pvd[C[j]] - pvd[C[i] + 1] > 0)) j--; D.push(C[j]); i = j; }
      if (D.length === C.length) break; C = D; }
    const xy = k => [S.x0 + (k % nx) * G, S.z0 + ((k / nx) | 0) * G], out = [S.a]; for (const k of C) out.push(xy(chain[k]));
    if (z === Math.round((S.b[1] - S.z0) / G) * nx + Math.round((S.b[0] - S.x0) / G)) out.push(S.b);   // the end itself is open: right up to it
    T.q = q0; WL = w0; S.out = out; S.done = true; return true;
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
  streets(w, s, p, q, car) {
    const P = Settle.plan(w, s); if (!P || !P.m) return null;
    const G = 2, S = P.S, N = Math.ceil(S / G), K = car ? '_drv' : '_wlk', vil = s.kind === 0, sb = car && Urban.stands ? Urban.stands(P) : null; let ok = P[K];
    if (!ok) { ok = P[K] = new Uint8Array(N * N); const m = P.m; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * G, z = j * G; if (x >= S || z >= S) continue; const v = m[z * S + x]; ok[j * N + i] = (car ? this.drv(v, vil, P.sqp) && !(sb && v === SM.PLAZA && sb[z * S + x]) : v === SM.ROAD || v === SM.LINE || v === SM.PLAZA || v === SM.PATH || v === SM.LOT) ? 1 : 0; } }
    let cl = P[K + 'c'];
    if (!cl) { cl = P[K + 'c'] = new Uint8Array(N * N); const Q0 = new Int32Array(N * N); let h0 = 0, t0 = 0; for (let c = 0; c < N * N; c++) if (ok[c]) cl[c] = 255; else Q0[t0++] = c;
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
const NAVI_LIGHT = new Set(['bicycle', 'bike', 'kick_scooter', 'escooter', 'skateboard', 'longboard', 'roller_skates', 'horse', 'unicorn', 'camel', 'rider', 'dragon']);   // what is ridden where a walker goes (the dragon flies)
const NAVI_REACH = 2400;   // how far from an end of the way a road is still looked for (cells, 480 m); beyond, the way is a straight line
const NAVI_ONRD = 40;   // an end of a car's way this near a road (cells) is on it: the way keeps to the roads
const NAVI_SLANT = 14;   // the widest step from the middle of a road into its lane that is spread along it (cells; a lane lies 12 off at most), Navi.slant
// (NAVI_CARW = 3 is declared in 00_util.js so town street planning in workers shares the exact threshold)
const NAVI_LIM = { g: .35, f: 3 };   // what a vehicle takes off the roads when its class is not named: the slope it climbs (rise over run), the water it fords (cells)
const NAVI_KEEP = 20000;   // a stretch off the roads that was found is good for this long (ms): blocks set meanwhile are the driver's to see
const NAVI_STUB = 600;   // an end of a way this far from its road at most is driven to over the land (cells, 120 m); a farther one is a straight line: the car stops at the road (Taxi.stop)
const NAVI_BANM = 16;   // how far before and after a banned circle a way leaves the road to go round it (cells)
const NAVI_RIM = 1.6;   // the cell at the edge of a road is this many times dearer than one inside it
const NAVI_OFF = 4, NAVI_EPS = 3, NAVI_OFFN = 60000;   // open ground is this many times dearer than a road · the weight of the heuristic of the search off the roads · the cells it opens at most
const NAVI_AXIS = 8;   // the axis of a ring, from its island (Xing: rr - ri)
const NAVI_RING = 10;   // the way round an island: the middle of the ring's asphalt, that is one lane from the island to 20 cells out (Xing: its axis at ri + 8, 12 to a side), so no body hangs over the island (4.5 did)
const NAVI_WET = 3, NAVI_KEEL = 2, NAVI_SEA = 480, NAVI_LANE = 5, NAVI_DIR = 6, NAVI_NEAR = 4, NAVI_RND = 10, NAVI_D8 = [1, 0, -1, 0, 0, 1, 0, -1, 1, 1, 1, -1, -1, 1, -1, -1];

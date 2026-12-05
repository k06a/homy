// ---------- ways shut for a while, and the keeper of a bascule span ----------
// Shut: every place where the traffic of the roads must wait for something that crosses it on a timetable: the level crossings of the
// railways (79_train.js) and the bascule spans over the sea lanes (below). One list, filled every frame by those who keep such places,
// and one rule for every driver (Town.stepRoute): once the lights are on and the car can still stop, or the arms move, it goes no
// further than the gate. A shut place is a strip across the road: the line through (x, z) along tR, hw to either side of it.
const Shut = {
  L: [],
  // is (x, z) in a strip that is closed now (nobody is put there: the cars of the stream of a road come when it is open, Town.rdTraffic)
  at(x, z) { for (const G of this.L) { if (!G.on) continue; const dx = x - G.x, dz = z - G.z; if (dx * dx + dz * dz <= G.rr && Math.abs(dx * G.tR[1] - dz * G.tR[0]) <= G.hw) return true; } return false; },
  // how far a car on path P with its front at s may go
  stop(c, P, front) {
    let lim = 1e9; if (!this.L.length) return lim; const s0 = Math.min(P.n - 1, front | 0);
    for (const G of this.L) {
      if (!G.on || Math.abs(G.x - c.x) > G.R || Math.abs(G.z - c.z) > G.R) continue;
      for (let d = 0; d < 90; d++) {
        const i = Math.min(P.n - 1, s0 + d), dx = P.x[i] - G.x, dz = P.z[i] - G.z; if (dx * dx + dz * dz > G.rr) continue;
        if (Math.abs(dx * G.tR[1] - dz * G.tR[0]) > G.hw) continue;   // not in the strip yet
        if (d > 1 && (G.k > 0 || d > c.v * c.v / 50 + 2)) lim = Math.min(lim, Math.max(0, d - 2));
        break;
      }
    }
    return lim;
  },
};
// Bascule: the keeper of the bascule spans near the player (38_seaway.js: a road over a sea lane whose two leaves rise for every ship).
// Everything follows from the world clock: Seaway.open gives the lights, the gates and the leaves for any moment, so nothing is kept
// and every player sees the same bridge. As at a real movable bridge (MUTCD 2009, chapter 4J) the order is fixed: the lights flash and
// the bell rings, the gates come down across both ends, the leaves rise only behind closed gates, the ship passes, and back in the
// reverse order. The gates are the gates of a level crossing (the item rail_gate), the cars wait at them by the rule of Shut.
// The leaves are blocks of the world like the rest of the bridge: the generator draws them in the pose of the hour a column is made for
// (Span.basc, Seaway.pose), and the keeper has the columns under the leaves made again whenever the pose has moved on (Land.regen, as
// the fields of a farm follow their seasons); a column the player has built on is left as it is.
const BASCULE = { R: 700, scan: 3, regen: 2 };   // how far a span is kept (cells), seconds between looks for spans, columns made again a frame
const Bascule = {
  w: null, m: new Map(), list: [], near: [], scanT: 0, chkT: 0, q: [], qs: new Set(), bellT: 0,
  reset(w) { this.w = w; this.m = new Map(); this.list = []; this.near = []; this.scanT = 0; this.chkT = 0; this.q = []; this.qs = new Set(); },
  // the middle of the span of crossing X, the way of the road there and the half width of its deck
  frame(X) {
    if (X.fr) return X.fr; const r = X.r, sp = X.sp, c = (sp.i0 + sp.i1) / 2, i = Math.min(r.n - 2, Math.floor(c)), f = c - i, dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], l = Math.hypot(dx, dz) || 1;
    return X.fr = { x: r.px[i] + dx * f, z: r.pz[i] + dz * f, tx: dx / l, tz: dz / l, y: r.hy[Math.round(c)], w: r.ring ? RD_CLS[3].w : RD_CLS[r.cls].w, L: sp.L };
  },
  // the columns under the two leaves (keys of Land.cols)
  cols(X) {
    if (X.ck) return X.ck; const F = this.frame(X), S = new Set(), hl = F.L / 2 - SEAWAY.tw + 2, hw = F.w + 4;
    for (let a = -hl; a <= hl; a += 4) for (let b = -hw; b <= hw; b += 4) S.add(ckey(Math.floor(F.x + F.tx * a - F.tz * b) >> 4, Math.floor(F.z + F.tz * a + F.tx * b) >> 4));
    return X.ck = [...S];
  },
  // a gate at each end, on the right of the traffic that comes to it: three looks of one model (lights off, left, right)
  gates(X) {
    const it = Town.it('rail_gate'); if (!it) return null; const F = this.frame(X), g = [];
    for (const sg of [1, -1]) {
      const tx = F.tx * sg, tz = F.tz * sg, nx = -tz, nz = tx, x = F.x - tx * (F.L / 2 + 4) + nx * (F.w + 1.5), z = F.z - tz * (F.L / 2 + 4) + nz * (F.w + 1.5), yaw = Math.atan2(-nx, -nz);
      const st = [0, 1, 2].map(q => { const sl = defSlots(it); sl[2][0] = q === 1 ? '#ff3a2a' : '#4a1512'; sl[3][0] = q === 2 ? '#ff3a2a' : '#4a1512'; const o = Town.make(it, sl, x, 0, z, yaw); o.rad = 10; return o; });
      g.push({ x, z, y: null, st, cur: null });
    }
    return g;
  },
  update(dt, p) {
    const w = this.w, T = w && w.inf ? w.T : null; this.list.length = 0; if (!T || !Seaway.ok(T) || !Town.ready()) return;
    const e = Sim.eye(p);
    // (from the first frame in a world: a span that is open when the player comes must hold the traffic before the first car of the
    // stream of its road is put there, Town.rdTraffic; found in the game: cars were put on the open leaves and drove on over the sea bed)
    if ((this.scanT -= dt) <= 0) {
      const R = BASCULE.R, asyncW = !!(w.inf && w.pid && typeof LodPool !== 'undefined' && LodPool.ok);
      if (asyncW) {
        const out = [];
        const rds = Roads.listAvail(w, e.x - R, e.z - R, e.x + R, e.z + R, 1).concat(Rail.ok(T) ? Rail.listAvail(w, e.x - R, e.z - R, e.x + R, e.z + R, 1) : []);
        for (const r of rds) if (r.nv) for (const X of r.nv) if (X.form === 'open' && X.sp && Math.abs(X.x - e.x) < R && Math.abs(X.z - e.z) < R) out.push(X);
        this.near = out;
        this.scanT = Roads.cellsReady(w, e.x - R, e.z - R, e.x + R, e.z + R) ? BASCULE.scan : .5;
      } else {
        this.scanT = BASCULE.scan;
        this.near = Seaway.spans(T, e.x, e.z, R);
      }
      const keep = new Set(this.near); for (const X of this.m.keys()) if (!keep.has(X)) this.m.delete(X);
    }
    const S = Wx.clock(), chk = (this.chkT -= dt) <= 0; if (chk) this.chkT = .25; let ring = null;
    for (const X of this.near) {
      const F = this.frame(X), st = Seaway.open(X, S, 1); let G = this.m.get(X);
      if (!G) { G = { X, x: F.x, z: F.z, tR: [-F.tz, F.tx], hw: F.L / 2 + 6, R: F.L / 2 + 123, rr: (F.L / 2 + 33) ** 2, g: X.r.rail ? null : this.gates(X), on: false, k: 0, a: 0 }; this.m.set(X, G); }   // (a railway span has no gates: no train is due while it is open, Seaway.tune)
      G.on = st.on; G.k = st.k; G.a = st.a; this.list.push(G); if (!X.r.rail) Shut.L.push(G);
      if (G.g) { const look = st.on ? 1 + (Math.floor(Render.time * 1.7) & 1) : 0; for (const g of G.g) { if (g.y == null) g.y = Train.gy(g.x, g.z, F.y + 8); for (const i of g.st) i.inst.open = st.k; g.cur = g.y == null ? null : g.st[look]; } }
      if (st.on && st.a < 1 && Math.hypot(F.x - p.x, F.z - p.z) < 260 && !ring) ring = G;
      // the leaves: a column drawn for another pose than the one of this hour is made again
      if (chk && X.G.every(g => g.sail !== undefined)) { const q = Seaway.poseAt(X, Life.T);   // (once it is known which of its voyages sail: Seaway.open asks in slices above)
        for (const k of this.cols(X)) { const c = w.cols.get(k); if (!c || !c.ready || c.mod || this.qs.has(k)) continue; if (Seaway.poseAt(X, c.fT != null ? c.fT : Life.T) !== q) { this.qs.add(k); this.q.push(k); } } }
    }
    for (let i = 0; i < BASCULE.regen && this.q.length; i++) { const k = this.q.shift(); this.qs.delete(k); const c = w.cols.get(k); if (c) w.regen(c.cx, c.cz); }
    if (ring && (this.bellT -= dt) <= 0) { this.bellT = .55; Sfx.play('xbell', ring.g && ring.g[0] || ring); }
  },
  // drawn with the street (Town.draw)
  each(one) { for (const G of this.list) if (G.g) for (const g of G.g) if (g.cur) { g.cur.y = g.y; one(g.cur); } },
};

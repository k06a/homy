// ---------- the ice-cream van ----------
// A town of streets has a van that tours it on some afternoons, a little tune going, and stops at the kerb by the square, the parks and
// the houses; the kids of the streets around run out to it and come back with a cone. Like the rest of town life (79_fest.js) the tour is
// a pure function of the town and the day: its stops and their order (IceVan.plan), the days and hours of the tour and the minute it is at
// each stop (IceVan.day). The residents plan their run to the van from that timetable (the row 'van' of FOLK_DO), so a kid is at the kerb
// when the van is. Near the player the van is a vehicle of the town like the buses (Town.addRoute): its driver works the same pedals and
// wheel with the same physics (73_pilot.js), keeps its distance, waits at a stop until the timetable says go on. It is scenery, like the
// traffic of the roads (rdn): every device makes its own from the same timetable.
const ICEVAN = { stop: .3, v: 15, vl: 20, kids: 140, near: 200, tune: 46, gap: 70 };
// the jingle: a music box tune (78_jam.js steps of a major key, '-' longer)
const ICEVAN_TUNE = '4-4-5-4-2-0-1-2-4---3-3-4-3-1-6-0-1-2---';
(() => {
  const A = (id, e, n, o) => FOLK_DO[id] = Object.assign({ id, e, n, who: 'ako', per: 3, h: [9, 19], d: [.3, .5], pri: 3 }, o);
  A('van', '🍦', tr('бежит к фургону с мороженым', 'is running to the ice-cream van'), { at: 'van', who: 'ka', per: 1.5, h: [12.5, 19], d: [.08, .16], kid: 3, pri: 5, run: 1.7 });
})();

const IceVan = {
  car: null, s: null, tq: 0,
  reset() { this.car = null; this.s = null; },
  // where a street of the main net passes nearest to a point (not a lane narrower than a car)
  gate(net, x, z, R0) {
    const N = net.N, E = net.E; let b = null, bd = R0;
    for (let i = 0; i < E.length; i++) {
      const e = E[i], A = N[e.a], B = N[e.b]; if (A.g !== net.main || e.w < 3.5 || e.p && e.p.ow) continue;
      // the kerb stop keeps 6 cells off a junction; a node where a street only goes on (a cut of the net: a car park entrance, a crossing
      // of a footway) is no junction, so a street cut into short pieces still has its stops (the lanes of a town of WVS_GW are such streets)
      const lo = A.e.length > 2 ? 6 / e.len : 0, hi = B.e.length > 2 ? 1 - 6 / e.len : 1; if (lo > hi || e.len < 4) continue;
      const hx = B.x - A.x, hz = B.z - A.z, t = clamp(((x - A.x) * hx + (z - A.z) * hz) / (hx * hx + hz * hz || 1), lo, hi), px = A.x + hx * t, pz = A.z + hz * t, d = Math.hypot(px - x, pz - z);
      if (d < bd) { bd = d; b = { e: i, t, x: px, z: pz }; }
    }
    return b;
  },
  // ---- the tour of a town: { p: the lane driven ([x, z, …], a closed loop and its first stretch again), L: the length at each point, len: of one
  // round, S: the stops [{ i: point, L, x, z: the kerb where the kids wait, yaw: the van's heading there, nm }] } or null (no streets) ----
  plan(P) {
    if (P.iv !== undefined) return P.iv; P.iv = null;
    const s = P.s; if (!s || !s.kind || typeof Urban === 'undefined' || !P.rd || !P.rd.length || !P.parking) return null;
    const net = Urban.net(P); if (!net || !net.E.length) return null;
    const fs = typeof Fest !== 'undefined' ? Fest.site(P) : null, want = [];
    if (fs) want.push([fs.cx, fs.cz, '⛲']);
    for (const k of P.parks || []) want.push([k.x, k.z, '🌳']);
    // the streets of houses: the homes furthest from the stops taken so far, in turn
    const H = P.homes.slice(); for (let n = 0; n < 8 && H.length; n++) { let b = null, bd = -1; for (const h of H) { let d = 1e9; for (const w of want) d = Math.min(d, Math.hypot(w[0] - h.x, w[1] - h.z)); d += hash2(h.x, h.z, s.seed & 0xffff) * 20; if (d > bd) { bd = d; b = h; } } if (bd < ICEVAN.gap) break; want.push([b.x, b.z, '🏡']); }
    const G = [];
    for (const w of want) { if (G.length >= [0, 5, 7][s.kind]) break; const g = this.gate(net, w[0], w[1], 70); if (g && G.every(q => Math.hypot(q.x - g.x, q.z - g.z) > ICEVAN.gap)) { g.nm = w[2]; G.push(g); } }
    if (G.length < 2) return this.no = 'stops ' + G.length, null;
    // round the town: the stops in the order of their angle around the middle
    G.sort((a, b) => Math.atan2(a.z - s.z, a.x - s.x) - Math.atan2(b.z - s.z, b.x - s.x));
    const pts = [], at = [];
    for (let i = 0; i < G.length; i++) {
      const w = Urban.way(P, G[i], G[(i + 1) % G.length]); if (!w) return this.no = 'way ' + i, null;
      at.push(pts.length); for (const q of i ? w.slice(1) : w) pts.push(q);
    }
    const r = Urban.lane(pts, null, null, P); if (!r) return this.no = 'lane', null;
    // the points of the lane where it passes the stops (the lane keeps the order of the middle line); the kerb on the right-hand side
    // the lane a point per cell (the lane is its corners and the curves of its bends)
    const p = [], Ld = []; { const q = r.p; let acc = 0; p.push(q[0], q[1]); Ld.push(0); for (let j = 2; j < q.length; j += 2) { const dx = q[j] - q[j - 2], dz = q[j + 1] - q[j - 1], l = Math.hypot(dx, dz), k = Math.max(1, Math.round(l)); for (let i = 1; i <= k; i++) { p.push(q[j - 2] + dx * i / k, q[j - 1] + dz * i / k); Ld.push(acc + l * i / k); } acc += l; } }
    const m = p.length >> 1, S = [], m0 = P.m, SS = P.S, mk = (x, z) => { const i = Math.floor(x - P.ox), j = Math.floor(z - P.oz); return i < 0 || j < 0 || i >= SS || j >= SS ? -1 : m0[j * SS + i]; };
    let j0 = 0, np = 0;
    for (const g of G) {
      // the first pass of the lane by the stop: the lane keeps to its own side of the street, as far from the middle line as the street is
      // wide (a kerb lane of a wide avenue), so the pass is measured from the nearest the lane comes, not from a fixed distance
      let dm = 1e9; for (let j = j0; j < m; j++) dm = Math.min(dm, Math.hypot(p[2 * j] - g.x, p[2 * j + 1] - g.z)); if (dm > 60) continue;
      let b = -1, bd = dm + 8; for (let j = j0; j < m; j++) { const d = Math.hypot(p[2 * j] - g.x, p[2 * j + 1] - g.z); if (d < bd) { bd = d; b = j; } else if (b >= 0 && d > dm + 8) break; }
      if (b < 0) continue; j0 = b + 1; np++;
      // the kerb by the lane point i, or null. A stop is never in a junction: where the asphalt of crossing streets runs on past the
      // search, the van pulls over a little before or after it (the nearest point of the lane, up to 48 cells along, with a kerb)
      const kerb = b => {
        const a = Math.max(0, b - 2), c = Math.min(m - 1, b + 2), dx = p[2 * c] - p[2 * a], dz = p[2 * c + 1] - p[2 * a + 1], l = Math.hypot(dx, dz) || 1, sd = Math.sign((p[2 * b] - g.x) * -dz + (p[2 * b + 1] - g.z) * dx) || 1, rx = -dz / l * sd, rz = dx / l * sd;   // the kerb: on the side the lane keeps to
        // the kerb: the first ground past the asphalt on that side. A sidewalk, a square, a path or a lawn: the kids wait on it. A street
        // with no sidewalk (yards and car parks right by the road, as in many small towns): they wait at the edge of the road itself
        let kx = 0, kz = 0, ok = false;
        for (let o = 3; o <= 60; o++) {
          const v = mk(p[2 * b] + rx * o, p[2 * b + 1] + rz * o); if (v === SM.ROAD || v === SM.LINE) continue;
          const on = v === SM.WALK || v === SM.PLAZA || v === SM.PATH || v === SM.PARK, edge = v === SM.YARD || v === SM.LOT || v === SM.FIELD || v === SM.FIELD2 || v === 0 || v === 13;
          if (edge) { let sl = false; for (let u = .5; u <= 4; u += .5) { const w = mk(p[2 * b] + rx * (o + u), p[2 * b + 1] + rz * (o + u)); if (w === SM.ROAD || w === SM.LINE) sl = true; } if (sl) continue; }   // a sliver between two roads (in half cells: a diagonal sliver rounds to road between whole steps)
          if (on) { kx = p[2 * b] + rx * (o + .5); kz = p[2 * b + 1] + rz * (o + .5); ok = mk(kx, kz) === v; }
          else if (edge) for (let k = o - 2.5; k > 2 && !ok; k -= .5) { kx = p[2 * b] + rx * k; kz = p[2 * b + 1] + rz * k; ok = mk(kx, kz) === SM.ROAD; }   // on the asphalt, a step from its edge
          break;
        }
        return ok ? { i: b, L: Ld[b], x: kx, z: kz, yaw: Math.atan2(dx, dz), rx, rz, nm: g.nm } : null;
      };
      let K = null; for (let d = 0; d <= 48 && !K; d += 4) for (const e of d ? [b - d, b + d] : [b]) if (!K && e >= 0 && e < m) K = kerb(e);
      if (K) S.push(K);
    }
    if (S.length < 2) return this.no = 'kerbs ' + S.length + '/' + np + '/' + G.length, null;
    // one more stretch of the first part of the round after its end: a vehicle on a closed path wraps round a little before the end (Town.stepRoute)
    const len = Ld[m - 1], q = p.slice(); for (let j = 1; j < m && Ld[j] < 60; j++) q.push(p[2 * j], p[2 * j + 1]);
    return P.iv = { p: q, n: m, len, S, Ld };
  },
  // ---- the timetable of day D: null (no tour today) or { V: [{ k: stop, a: arrives, d: leaves (game hours), L: the length along the
  // loop driven so far at the stop }], h0, h1 } ----
  day(P, D) {
    const iv = this.plan(P); if (!iv) return null; const key = D; if (iv.dd && iv.dd.D === key) return iv.dd.r;
    const s = P.s, wd = ((D % 7) + 7) % 7, H = k => hash2(s.seed & 0xffff, D * 7 + k, 4111);
    let r = null;
    if (H(0) < (wd > 4 ? .85 : .42)) {
      const h0 = 13 + H(1) * 1.2, h1 = 18.4 + H(2) * .6, drive = (a, b) => (b - a) / ICEVAN.v / HOUR_S, V = []; let t = h0, Ld = 0, pr = iv.S[0].L;
      for (let round = 0; t < h1 && round < 6; round++) for (let k = 0; k < iv.S.length; k++) {
        const q = iv.S[k], dl = k ? q.L - pr : round ? iv.len - pr + q.L : 0; t += drive(0, dl); Ld += dl; pr = q.L; if (t > h1) break;
        V.push({ k, a: t, d: t + ICEVAN.stop, L: Ld }); t += ICEVAN.stop;
      }
      if (V.length) r = { V, h0, h1: V[V.length - 1].d };
    }
    iv.dd = { D: key, r }; return r;
  },
  // where along the loop (length from the first stop of the first round) the van is at hour h; null — not on its tour
  pos(P, D, h) {
    const r = this.day(P, D); if (!r || h < r.h0 || h > r.h1) return null; const V = r.V;
    for (let i = 0; i < V.length; i++) { const v = V[i]; if (h < v.a) { const pv = i ? V[i - 1] : { d: r.h0, L: 0 }; return { L: pv.L + (v.L - pv.L) * clamp((h - pv.d) / Math.max(1e-6, v.a - pv.d), 0, 1), at: -1, i }; } if (h <= v.d) return { L: v.L, at: v.k, i, v }; }
    return null;
  },
  // ---- the residents: the kerb at the stop nearest to the house, while the van is there ----
  spot(P, ag, D) {
    const r = this.day(P, D); if (!r) return null; const iv = P.iv, h = ag.hh.home;
    let b = -1, bd = ICEVAN.kids; iv.S.forEach((q, k) => { const d = Math.hypot(q.x - h.x, q.z - h.z); if (d < bd) { bd = d; b = k; } }); if (b < 0) return null;
    const L = r.V.filter(v => v.k === b); if (!L.length) return null; const v = L[Math.floor(hash2(ag.i, D, 4127) * L.length) % L.length], q = iv.S[b];
    // along the side of the van, a little apart from each other
    const o = (hash2(ag.i, D, 4129) - .5) * 9, f = hash2(ag.i, D, 4133) * 2.5;
    return { x: q.x + Math.sin(q.yaw) * o + q.rx * f, z: q.z + Math.cos(q.yaw) * o + q.rz * f, nm: '🍦 ' + tr('фургон с мороженым', 'the ice-cream van'), hr: [v.a - .02, v.d + .06], fy: Math.atan2(-q.rx, -q.rz), van: q };
  },
  // ---- the moment: the van as a vehicle of the town near the player ----
  tick(dt, p, P, D, h) {
    if (typeof Town === 'undefined' || !Town.addRoute) return;
    let c = this.car; if (c && Town.cars.indexOf(c) < 0) c = this.car = null;
    if (P.s !== this.s) { if (c) c.gone = 1; c = this.car = null; this.s = P.s; }
    if (P.iv === undefined && typeof Urban !== 'undefined' && Urban.wait(P)) return;   // (the net of the town is still being made: Urban.soon)
    const iv = this.plan(P), at = iv && this.pos(P, D, h);
    if (!c) {
      if (!at) return;
      const path = iv.path || (iv.path = this.path(iv)), s = this.sAt(iv, (at.L + iv.S[0].L) % iv.len), i = Math.min(path.n - 2, s), x = path.x[i], z = path.z[i];
      if (Math.hypot(x - p.x, z - p.z) > ICEVAN.near + 120) return;
      const cam = Walk.cam; const d = Math.hypot(x - p.x, z - p.z); if (d < 40 || d < 150 && cam && cam.boxVisible && cam.boxVisible(x - 6, P.s.y, z - 6, x + 6, P.s.y + 16, z + 6)) return;   // it comes into the world where nobody looks (or far off)
      c = Town.addRoute('car_icecream', path, s, iv.S.map((q, k) => ({ s: q.s, t: 9, pause: 1, ice: k })), { solo: true, seed: (P.s.seed ^ 0x1ce) >>> 0, col: '#f7c6d9' });
      if (!c) return; this.car = c; c.rdn = 1; c.ice = 1; if (at.at >= 0) { c.v = 0; }
      c.route.i = iv.S.findIndex(q => q.s >= s - 1); if (c.route.i < 0) c.route.i = 0;
    }
    // the timetable holds it at a stop: it goes on when the stop is over (sooner if it is late, never before a short halt)
    const R = c.route, st = R.stops[R.i];
    if (st && R.at) { const v = at && at.v && at.v.k === st.ice ? at.v : null; st.t = R.wait + (v ? Math.max(0, (v.d - h) * HOUR_S) : !at ? 0 : 4); }
    if (!at && !c.gone) c.gone = 1;   // the tour is over: it drives on out of sight
    this.tune(c, dt, p);
  },
  // the loop as a path of the town's vehicles (74_town.js): a point every cell, its speed limits, the wrap
  // pathOf rounds the corners and spaces its points a cell apart again, so its numbers drift from the lengths along the lane: every point
  // of the lane is matched to the nearest path point going forward (ix), and the stops, the wrap of the loop and the timetable go through it
  path(iv) {
    const P = Town.pathOf(iv.p), m = iv.n, ix = iv.ix = new Int32Array(m); P.rd = { town: 1 }; P.vl = ICEVAN.vl;
    for (let j = 0, k = 0; j < m; j++) { const x = iv.p[2 * j], z = iv.p[2 * j + 1]; let b = k, bd = 1e9; for (let i = k; i < Math.min(P.n, k + 40); i++) { const d = (P.x[i] - x) ** 2 + (P.z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } ix[j] = k = b; }
    P.loop = ix[m - 1]; for (const q of iv.S) q.s = ix[q.i]; return P;
  },
  // the path point at a length L along the lane
  sAt(iv, L) { const A = iv.Ld; let a = 0, b = iv.n - 1; while (b - a > 1) { const c = (a + b) >> 1; if (A[c] <= L) a = c; else b = c; } return iv.ix[a]; },
  // the jingle while it drives and when it pulls up, from the van (every device plays the bar of the world clock)
  tune(c, dt, p) {
    const g = typeof Jam !== 'undefined' && Jam.ready && Jam.ready(); if (!g || Math.hypot(c.x - p.x, c.z - p.z) > ICEVAN.tune * 3) return;
    const N = this.N || (this.N = Fest.notes(ICEVAN_TUNE)), beat = .2, len = N.reduce((a, n) => a + n[1], 0), per = len + 24, ctx = g.c, T = Life.T * HOUR_S, now = ctx.currentTime;
    if (this.tq < T - 2 || this.tq > T + 2) this.tq = T;
    while (this.tq < T + .3) {
      const b = Math.floor(this.tq / beat), m = ((b % per) + per) % per; let acc = 0, hit = null;
      for (const n of N) { if (acc === m) { hit = n; break; } acc += n[1]; if (acc > m) break; }
      if (hit) { const d = hit[0], midi = 79 + 12 * Math.floor(d / 7) + JAM_DEG[d % 7], t = now + Math.max(0, b * beat - T), out = Sfx.spot([c.x, c.y + 8, c.z], ICEVAN.tune); if (out) { const sub = Object.create(g); sub.out = out; Jam.note(sub, 'harp', midi, t, .5).stop(t + hit[1] * beat); } }
      this.tq = (b + 1) * beat;
    }
  },
};

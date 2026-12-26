// ---------- the water the ships use, as the ways read it: where a sea lane passes a way, and how the way lets the ships through ----------
// THE HIERARCHY. A sea lane is worked out from the landscape without the ways (Port.h): the ways read the lanes, a lane never reads a
// way, so there is one direction and no loop. Where a lane passes a way over water (a crossing: the points of the way inside the strip
// the hulls sweep), the way must let the tallest ship of that lane through, and it has two forms to do it:
//   high   the deck is held over the water by the air draught of the tallest ship plus a safety margin (SEAWAY.clr), and the span over
//          the lane stands on no pier inside it;
//   open   a bascule span: two leaves that lie level in the road and rise for every ship (unlimited height while open), on the world
//          clock, so every device sees the same leaves at the same angle and no state is kept.
// Which of the two is decided where the profile of the road is made (Span.prof): a fixed high bridge needs long climbs (the slope of the
// class from every height the road is held at), a movable one needs a level deck and a lane no wider than two leaves bridge; where both
// fit, the seed and the building tradition of the place choose. A way that can take neither form (a railway, a footpath, a ring road,
// a lane too wide and a climb too long) stays as it is, and then the voyage does not sail (Seaway.sails): no ship ever passes a span
// that is too low and closed.
// What real practice this follows:
//   - the vertical clearance of a fixed bridge is the air draught of the design vessel ("the distance from the top of a vessel's highest
//     point to its waterline", US Coast Guard Safety Alert 09-14) plus a margin; the Coast Guard's guide clearances set it per waterway;
//   - a movable span is built where "a fixed bridge with sufficient vertical clearance … is not practical or cost effective" and needs a
//     level or near level grade (Coates & Bluni, "Movable bridge design", Structure magazine, Oct 2004; Interstate Bridge Replacement,
//     "Movable span options", 2022); a bascule gives unlimited clearance while open;
//   - the traffic at a movable bridge (MUTCD 2009, chapter 4J): signals and warning gates before the span, interlocked with it: the lights
//     first, then the gates come down, the span moves only behind closed gates, and in the reverse order when it closes.
// clr: the margin over the air draught (cells, 2 m); side: water kept beside a hull (4 m); bias: added to the share of road crossings that
// open rather than climb (Span.navHolds; a test moves it to see both forms); tw: the pier of a leaf along the road; ang: how
// far a leaf rises; steps: the poses a leaf is drawn in between level and open; wmax: the widest lane two leaves bridge (cells along the
// road); top: the highest a deck is held (cells over the water: 46 m); the seconds of an opening: lights before the gates (warn), the
// gates coming down (gate), the span cleared (clear), the leaves rising (rise), open before the bow is there (lead) and after the
// stern has left (tail); gap: air kept between a hull and a deck beside it (2 m); hop: how far a hull moves between two poses it is checked at
const SEAWAY = { clr: 10, side: 20, bias: 0, tw: 12, ang: 78 * Math.PI / 180, steps: 4, wmax: 480, top: 235, R: 3, warn: 5, gate: 4, clear: 10, rise: 16, lead: 8, tail: 4, gap: 10, hop: 6 };
const Seaway = {
  ok(T) { return Port.ok(T) && Roads.ok(T) && typeof Ships !== 'undefined' && typeof SHIP !== 'undefined' && !!T.seaE; },
  // ---- the strips the hulls of a voyage sweep: [{ xs, zs (a line), hw (half the width), x0, z0, x1, z1 }] ----
  // a sail leg: the lane, with the ships keeping to the right of each other (keep); a run in a harbour: the beam; a move sideways off a
  // berth and a turn on the spot: the whole length of the hull round its middle
  strips(G) {
    if (G.cor) return G.cor; const C = G.cor = [], len = G.q.L * 5, beam = G.q.B * 5, S = SEAWAY.side;
    const add = (xs, zs, hw) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < xs.length; i++) { x0 = Math.min(x0, xs[i]); x1 = Math.max(x1, xs[i]); z0 = Math.min(z0, zs[i]); z1 = Math.max(z1, zs[i]); } C.push({ xs, zs, hw, x0: x0 - hw, z0: z0 - hw, x1: x1 + hw, z1: z1 + hw }); };
    for (const g of G.legs) {
      if (g.k === 'sail' || g.k === 'run') {
        // (the ships of a line keep to the right of each other only out at sea: the shift is eased in from the ends, Ships.pose, so the
        // strip is as wide as the shift makes it there, a few points of the lane at a time)
        const P = g.P, D = P.len, kp = g.keep || 0, m = P.xs.length;
        for (let i = 0; i + 1 < m; i += 6) { const j = Math.min(m - 1, i + 6), f = kp ? kp * sstep(0, Math.max(500, kp * 10), Math.min(Math.max(P.ds[i], P.ds[j]), D - Math.min(P.ds[i], P.ds[j]))) : 0; add(P.xs.slice(i, j + 1), P.zs.slice(i, j + 1), f + beam / 2 + S); }
      }
      else if (g.k === 'side') add([g.x0, g.x1], [g.z0, g.z1], len / 2 + S);
      else if (g.k === 'turn') add([g.x, g.x], [g.z, g.z], len * .6 + 10);
    }
    G.air = (G.q.H - G.q.T) * 5;   // cells from the waterline to the top of the masts
    return C;
  },
  // how far (x, z) is from the line of a strip
  dist(c, x, z) {
    let b = 1e18; const xs = c.xs, zs = c.zs;
    for (let i = 0; i + 1 < xs.length; i++) { const ax = xs[i], az = zs[i], dx = xs[i + 1] - ax, dz = zs[i + 1] - az, l = dx * dx + dz * dz, t = l ? clamp(((x - ax) * dx + (z - az) * dz) / l, 0, 1) : 0, ex = ax + dx * t - x, ez = az + dz * t - z, d = ex * ex + ez * ez; if (d < b) b = d; }
    return Math.sqrt(b);
  },
  // the voyages of the ports around a rectangle: the ports of the settlement cells within SEAWAY.R of it (a lane reaches two cells from
  // its port: a line joins ports at most four cells apart, a home voyage turns 3 500 cells out)
  near(T, x0, z0, x1, z1) {
    const out = new Set(), R = SEAWAY.R, M = T._swv || (T._swv = new Map());
    for (let gz = Math.floor(z0 / ST_G) - R; gz <= Math.floor(z1 / ST_G) + R; gz++) for (let gx = Math.floor(x0 / ST_G) - R; gx <= Math.floor(x1 / ST_G) + R; gx++) {
      const k = Port.key(gx, gz); let L = M.get(k);
      if (L === undefined) { if (T._pf) { this.blind = (this.blind || 0) + 1; continue; } const P = Port.site(T, gx, gz); L = P ? Ships.all(T, P) : null; M.set(k, L); }   // (blind: a way asked for the lanes while a harbour was worked out; the test holds it at 0)
      if (L) for (const G of L) out.add(G);
    }
    return [...out];
  },
  // ---- the crossings of a way: the runs of its points over water inside the strip of a lane ----
  // r: any line of points (px, pz, n); wet(i): is point i over water; wl(i): the level of that water. Returns
  // [{ i0, i1 (the points inside), c (the middle), air (the tallest ship, cells over the water), wl, G (the voyages), x, z, nx, nz
  //    (the middle and the way's normal there: the way the ships go) }]
  cross(T, r, wet, wl) {
    if (!this.ok(T)) return []; const n = r.n, px = r.px, pz = r.pz; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, any = false;
    for (let i = 0; i < n; i += 4) { const x = px[i], z = pz[i]; if (T.seaE(x, z) >= 0) continue; any = true; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    if (!any) return [];
    const V = this.near(T, x0, z0, x1, z1); if (!V.length) return [];
    const air = new Float32Array(n), who = new Array(n);
    for (const G of V) for (const c of this.strips(G)) {
      if (c.x1 < r.x0 || c.x0 > r.x1 || c.z1 < r.z0 || c.z0 > r.z1) continue;
      for (let i = 0; i < n; i++) { const x = px[i], z = pz[i]; if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1 || this.dist(c, x, z) > c.hw || !wet(i)) continue; if (G.air > air[i]) air[i] = G.air; (who[i] || (who[i] = new Set())).add(G); }
    }
    const out = [];
    for (let i = 0; i < n; i++) if (air[i]) {
      let j = i, e = i; while (j + 1 < n && j + 1 - e <= 8) { j++; if (air[j]) e = j; }   // (two runs a few points apart are one lane: there and back)
      const X = { r, T, i0: i, i1: e, c: (i + e) / 2, air: 0, wl: -1e9, G: new Set(), form: '', j0: i, j1: e };
      for (let q = i; q <= e; q++) { if (air[q] > X.air) X.air = air[q]; if (who[q]) for (const G of who[q]) X.G.add(G); X.wl = Math.max(X.wl, wl(q)); }
      X.G = [...X.G]; const m = Math.min(n - 2, Math.floor(X.c)), f = X.c - m, dx = px[m + 1] - px[m], dz = pz[m + 1] - pz[m], l = Math.hypot(dx, dz) || 1;
      X.x = px[m] + dx * f; X.z = pz[m] + dz * f; X.tx = dx / l; X.tz = dz / l; X.nx = -dz / l; X.nz = dx / l; out.push(X); i = e;
    }
    return out;
  },
  // a railway has one form, the high one: where a lane passes its line, the grade line (hy, before the junctions) is held at the height
  // the tallest ship needs, and the grade of the class brings the line up to it and down again. H: the holds of the line (Span.hold)
  lift(T, r, hy, wet, wl, H, closed) {
    const s = RD_CLS[7].sl * RD_STEP, m = r.n - 1, up = [];
    for (const X of this.cross(T, this.box(r), i => !!wet[i], i => wl[i])) {
      const need = X.wl + X.air + SEAWAY.clr, hk = (X.i1 - X.i0) / 2 + 1; let cur = 1e9; for (let i = X.i0; i <= X.i1; i++) cur = Math.min(cur, hy[i]);
      if (cur >= need) continue; if (X.air > SEAWAY.top || need > LSY - 40) return;
      // (a line climbs to its bridge only where what already holds it lets it: a station stands at the height of its town. All its
      // crossings or none: a line that climbs to one bridge past another lane leaves that lane under its ramp, neither high nor level;
      // left level, it opens for the ships of both, Seaway.rail)
      for (const q of H) { let d = Math.abs(q.c - X.c); if (closed) d = Math.min(d, m - d); if (Math.abs(need - q.y) > Math.max(0, d - hk - q.k) * s) return; }
      up.push({ c: X.c, y: need, k: hk, kb: 0, j: { up: -1 } });
    }
    for (const h of up) H.push(h);
  },
  // The crossings of a railway on its finished grade line (Rail.prof, before its bridges are cut into spans): high where the line came
  // out high enough (Seaway.lift), else a bascule span where the deck lies level over the water and no station or junction is in the
  // way (near): a railway that cannot climb to a high bridge beside its station opens for the ships, as the railways of harbours do
  // (the trains keep their timetable: the ships are timed between them, Seaway.free). Sets r.nv; the spans come from Span.runs
  rail(T, r, near) {
    const NX = this.cross(T, this.box(r), i => !!r.wet[i], i => r.wl[i]); if (!NX.length) return;
    const hy = r.hy, n = r.n, N = SEAWAY, cs = Math.cos(N.ang);
    for (const X of NX) {
      let lo = 1e9; for (let i = X.i0; i <= X.i1; i++) lo = Math.min(lo, hy[i]);
      X.form = ''; X.j0 = Math.max(0, X.i0 - 1); X.j1 = Math.min(n - 1, X.i1 + 1); X.need = X.wl + X.air + N.clr;
      if (lo >= X.need - .5) X.form = 'high';
      else {
        const wc = (X.i1 - X.i0 + 1) * RD_STEP, hp = Math.ceil((wc / 2 / (1 - cs) + N.tw + 8) / RD_STEP), b0 = Math.floor(X.c - hp + .5), b1 = b0 + 2 * hp - 1;
        let ok = wc <= N.wmax && b0 >= 2 && b1 <= n - 3, a = 1e9, b = -1e9;
        for (let i = b0; i <= b1 && ok; i++) { a = Math.min(a, hy[i]); b = Math.max(b, hy[i]); if (near(i)) ok = false; }
        if (ok && b - a <= 1 && a >= X.wl + 4) { X.form = 'open'; X.j0 = b0; X.j1 = b1; }
      }
      if (X.form) for (let i = X.j0; i <= X.j1; i++) r.br[i] = 1;
    }
    r.nv = NX;
  },
  // The ships are timed between the trains. A railway span that opens (RX: such spans of one line on the lanes of a voyage) must be
  // level whenever a train is due, and the trains run by their own timetable, the same every P / m seconds at any point of the line
  // (Rail.tt). So the trains are one more bound of the periodic timetable of the harbour (Ships.slot, made again once the ways are
  // known, Ships.final): the round of every voyage through such a span is a whole number of those headways (beat: its ships lie a
  // little longer at the berth; for every ship of the voyage, T / n apart, the trains then stand the same at every round), and its
  // start is one at which no train is at a span or due there from the first light of the signals to the last move of the leaves
  // (free). Real bridges are worked the same way: openings are fitted between the trains.
  // the headway of the line of spans RX; 0: spans of more than one line (such a voyage is not timed, and stays in port)
  beat(RX) { const r = RX[0].r; if (RX.some(X => X.r !== r)) return 0; const tt = Rail.tt(r), Hd = tt.P / tt.m; return Hd > 0 ? Hd : 0; },
  // are the trains clear of the spans RX whenever a ship of voyage G passes them, its period and its start as they stand
  free(G, RX) {
    const r = RX[0].r, N = SEAWAY, pre = N.warn + N.gate + N.clear + N.rise + N.lead, post = N.tail + N.rise + N.gate;
    for (const X of RX) {
      const sp = X.sp, s0 = (sp ? sp.i0 : X.j0) * RD_STEP, s1 = (sp ? sp.i1 : X.j1) * RD_STEP;
      for (const [ta, tb] of this.wins(X, G)) for (let t = ta - pre - 2; t <= tb + post + 2; t += 1.5) for (const s of [s0, (s0 + s1) / 2, s1]) { const q = Rail.xstate(r, s, t - G.ph); if (q.on || q.t < 6) return false; }
    }
    return true;
  },
  // the bounds of a line of points (a road keeps its own)
  box(r) { if (r.x0 === undefined) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < r.n; i++) { x0 = Math.min(x0, r.px[i]); x1 = Math.max(x1, r.px[i]); z0 = Math.min(z0, r.pz[i]); z1 = Math.max(z1, r.pz[i]); } r.x0 = x0; r.z0 = z0; r.x1 = x1; r.z1 = z1; } return r; },
  // the crossings of any way as it stands, its heights made (a road, a footpath, a railway): each with st, what it is to a ship:
  // 'high' (the deck clears the tallest ship), 'open' (a bascule span) or 'low'
  state(T, r) {
    if (r.sw) return r.sw; const q0 = T.q, w0 = WL; T.q = 0; let L;
    try {
      const wm = new Map(), look = i => { let v = wm.get(i); if (!v) { const h = Span.gnd(T, r.px[i], r.pz[i]); wm.set(i, v = [h < WL - 1, WL]); } return v; };
      L = this.cross(T, this.box(r), i => look(i)[0], i => look(i)[1]);
      for (const X of L) {
        let lo = 1e9; for (let i = X.i0; i <= X.i1; i++) lo = Math.min(lo, r.hy[i]);
        const sp = r.spi && r.sp ? r.sp[r.spi[Math.round(X.c)]] : null;
        let deck = !!r.br; if (deck) for (let i = X.i0; i <= X.i1; i++) if (!r.br[i]) { deck = false; break; }   // (a bank or a station in the water of a lane is no bridge)
        X.st = deck && lo - X.wl >= X.air + SEAWAY.clr - 1 ? 'high' : sp && sp.nav && sp.ty === BRT.BASC ? 'open' : 'low'; if (sp && sp.nav) X.nav = sp.nav;
      }
    } finally { T.q = q0; WL = w0; }
    return r.sw = L;
  },
  // do the ways let voyage G through: true when no way crosses its lanes too low. ms: the time to spend on it now (the ways along a long lane are many:
  // the page asks in slices, null: not known yet); without ms the whole answer at once
  ways(T, G, ms) {
    if (G.way !== undefined) return G.way; if (!this.ok(T)) return G.way = true;
    const J = G.sj || (G.sj = { tiles: this.tiles(G), i: 0, low: null }), t0 = ms == null ? 0 : now();
    while (J.i < J.tiles.length) {
      const [x0, z0, x1, z1] = J.tiles[J.i++];
      const W = Roads.list(T, x0, z0, x1, z1, 1).concat(Roads.paths(T, x0, z0, x1, z1), Rail.ok(T) ? Rail.list(T, x0, z0, x1, z1, 1) : []);
      for (const r of W) { if (r.cls === 5 && !r.hy) Span.fprof(T, r); if (!r.hy) continue; (J.near || (J.near = new Set())).add(r); for (const X of this.state(T, r)) if (X.G.includes(G)) { if (X.st === 'low') J.low = X; else if (X.st === 'open' && r.rail && X.nav) (J.rx || (J.rx = [])).push(X.nav); } }
      if (J.low) break; if (ms != null && now() - t0 > ms) return null;
    }
    // ... and no way left a bank, a pad or a station in the water the hull sweeps: the whole voyage once more on the finished land (the
    // lanes were laid on the land without ways; Ships.sound walked it there)
    if (!J.low) {
      if (!J.ts) { J.ts = []; J.k = 0; let t0 = 0; for (const g of G.legs) { const D = g.k === 'side' ? Math.hypot(g.x1 - g.x0, g.z1 - g.z0) * 1.5 : g.k === 'run' || g.k === 'sail' ? g.P.len + 2 * g.acc : 0, m = Math.max(1, Math.ceil(D / 24)); for (let i = 0; i < m; i++) J.ts.push(t0 + g.T * i / m + 1e-3); t0 += g.T; } }
      const len = G.q.L * 5, hw = G.q.B * 2, la = len * .46, o = [0, 0, 0, 0, 0, 0], q0 = T.q, w0 = WL; T.q = 0;
      while (J.k < J.ts.length && !J.dry) {
        Ships.pose(G, 0, J.ts[J.k++] - G.ph, o); const sn = Math.sin(o[2]), cs = Math.cos(o[2]);
        for (const [a, b] of [[la, 0], [-la, 0], [len * .2, hw], [len * .2, -hw], [-len * .3, hw], [-len * .3, -hw]]) { const x = o[0] + sn * a + cs * b, z = o[1] + cs * a - sn * b; if (!(T.at(x, z) < T.wl - 1)) { J.dry = { x, z, r: { cls: 0 } }; break; } }
        if (ms != null && (J.k & 7) === 0 && now() - t0 > ms) { T.q = q0; WL = w0; return null; }
      }
      T.q = q0; WL = w0; if (J.dry) J.low = J.dry;
    }
    // ... nor a deck in the way of the hull that is no crossing of its lanes: beside a turn of the lane, over a turning basin
    if (!J.low) { const hit = this.struck(T, G, J, ms == null ? null : ms - now() + t0); if (hit === null) return null; if (hit) J.low = hit; }
    G.low = J.low; G.rx = J.low ? null : J.rx || null; G.sj = null; return G.way = !J.low;   // (rx: the railway spans that open for it)
  },
  // the low deck the hull of voyage G touches on its way, or false (null: not known within ms). A hull is a long rigid body: its middle
  // follows the lane, but in a turn the bow and the stern swing out beyond the strip that the ways were asked about (a 64 m ship on a
  // turn of 14 m: 24 m further out). So the hull is laid as a rectangle at every pose of its timetable, no part of it moving more than
  // SEAWAY.hop from one pose to the next, and the decks around (J.near) keep SEAWAY.gap from it. A deck passes over its masts or is the
  // span that opens for it
  struck(T, G, J, ms) {
    const N = SEAWAY, hl = G.q.L * 2.5, hb = G.q.B * 2.5, air = (G.q.H - G.q.T) * 5, o = [0, 0, 0, 0, 0, 0], t0 = ms == null ? 0 : now();
    if (!J.dks) {
      J.dks = []; J.t = 0; const C = this.strips(G);
      for (const r of J.near || []) if (r.br) {
        const free = new Uint8Array(r.n); for (const X of r.nv || []) if (X.form === 'open' && X.sp && X.G.includes(G)) free.fill(1, X.sp.i0, X.sp.i1 + 1);
        for (let i = 0; i + 1 < r.n; i++) if (r.br[i] + r.br[i + 1] && !(free[i] || free[i + 1])) for (let u = 0; u < 1; u += .25) {
          const y = lerp(r.hy[i], r.hy[i + 1], u); if (lerp(r.br[i], r.br[i + 1], u) < .5 || y - 3 - WL0 - air >= 2) continue;
          const x = lerp(r.px[i], r.px[i + 1], u), z = lerp(r.pz[i], r.pz[i + 1], u), w = Span.half(r, i, u) + N.gap, R = Math.hypot(hl, hb) + w;
          if (C.some(c => x > c.x0 - R && x < c.x1 + R && z > c.z0 - R && z < c.z1 + R && this.dist(c, x, z) < R)) J.dks.push({ x, z, w, R, r });
        }
      }
    }
    if (!J.dks.length) return false;
    for (let px = 0, pz = 0, py = 0, dt = .5, k = 0, on = false; J.t < G.T; k++) {
      Ships.pose(G, 0, J.t - G.ph, o);
      if (on) { const mv = Math.hypot(o[0] - px, o[1] - pz) + Math.abs(Math.atan2(Math.sin(o[2] - py), Math.cos(o[2] - py))) * hl; if (mv > N.hop && dt > .02) { J.t -= dt / 2; dt /= 2; continue; } if (mv < N.hop / 3) dt = Math.min(2, dt * 2); }
      on = true; px = o[0]; pz = o[1]; py = o[2]; const sn = Math.sin(py), cs = Math.cos(py);
      for (const d of J.dks) {
        const x = d.x - px, z = d.z - pz; if (x * x + z * z > d.R * d.R) continue;
        if (Math.hypot(Math.max(0, Math.abs(x * sn + z * cs) - hl), Math.max(0, Math.abs(x * cs - z * sn) - hb)) < d.w) return { x: d.x, z: d.z, r: d.r, st: 'low' };
      }
      J.t += dt; if (ms != null && (k & 31) === 0 && now() - t0 > ms) return null;
    }
    return false;
  },
  // does voyage G sail: every way over its lanes lets it through (ways), and the timetable of its harbour, made again with the trains
  // of the railway spans that open for its ships, has a place for it (Ships.final). ms as above
  sails(T, G, ms) {
    if (G.sail !== undefined) return G.sail; if (!this.ok(T)) return G.sail = true;
    const f = Ships.final(T, G, ms); return f == null ? null : G.sail = f;
  },
  // the land along the strips of a voyage in squares of 640 cells (each asked for its ways once)
  tiles(G) {
    const S = 640, seen = new Set(), out = [];
    for (const c of this.strips(G)) for (let i = 0, w = c.hw + G.q.L * 2.5; i < c.xs.length; i++) {   // (w: the ends of a hull swing out of the strip in a turn)
      const a = i + 1 < c.xs.length ? i + 1 : i, L = Math.hypot(c.xs[a] - c.xs[i], c.zs[a] - c.zs[i]), m = Math.max(1, Math.ceil(L / 200));
      for (let q = 0; q <= m; q++) { const x = lerp(c.xs[i], c.xs[a], q / m), z = lerp(c.zs[i], c.zs[a], q / m); for (const [ox, oz] of [[-w, -w], [w, -w], [-w, w], [w, w]]) { const tx = Math.floor((x + ox) / S), tz = Math.floor((z + oz) / S), k = tx + ':' + tz; if (!seen.has(k)) { seen.add(k); out.push([tx * S, tz * S, tx * S + S, tz * S + S]); } } }
    }
    return out;
  },
  // ---- the timetable of a bascule span ----
  // when a ship of voyage G is at crossing X: the stretches [from, to] of the voyage's own time (0 … G.T) while the middle of a hull is
  // within half its length and the half length of the span (X.hl) of the middle of the span, and a little more
  win(X, G) { const M = X.wn || (X.wn = new Map()); let W = M.get(G); if (!W) M.set(G, W = this.wins(X, G)); return W; },
  wins(X, G) {
    const W = [], D = G.q.L * 2.5 + (X.hl || 60) + 30, o = [0, 0, 0, 0, 0, 0]; let a = -1;
    for (let t = 0; t <= G.T; t++) { Ships.pose(G, 0, t - G.ph, o); const inn = t < G.T && Math.hypot(o[0] - X.x, o[1] - X.z) < D; if (inn && a < 0) a = t; else if (!inn && a >= 0) { W.push([a, t]); a = -1; } }
    if (a >= 0) W.push([a, G.T]);   // (still there when the round ends: the window goes on into the next round, open() joins the two)
    return W;
  },
  // the span at clock S (Wx.clock): { on (the lights), k (the gates: 0 up … 1 down), a (the leaves: 0 level … 1 open) }. Every ship
  // of every voyage through it opens it: the lights SEAWAY.warn before the gates move, the leaves up SEAWAY.lead before the hull is there
  open(X, S, ms) {
    const N = SEAWAY, pre = N.warn + N.gate + N.clear + N.rise + N.lead; let on = false, k = 0, a = 0;
    for (const G of X.G) {
      if (X.T && !this.sails(X.T, G, ms)) continue;   // (the ships of a voyage that stays in port open nothing; ms: the page asks in slices, not known yet = not yet)
      const W = this.win(X, G);
      for (let i = 0; i < G.n; i++) {
        const tau = ((S + G.ph + i * G.T / 2) % G.T + G.T) % G.T;
        for (const [ta, tb] of W) for (let o = -1; o <= 1; o++) {
          const x = tau + o * G.T - ta, e = tb - ta + N.tail; if (x < -pre || x > e + N.rise + N.gate) continue;
          on = true; k = Math.max(k, Math.min(clamp((x + pre - N.warn) / N.gate, 0, 1), clamp((e + N.rise + N.gate - x) / N.gate, 0, 1)));
          a = Math.max(a, Math.min(clamp((x + N.rise + N.lead) / N.rise, 0, 1), clamp((e + N.rise - x) / N.rise, 0, 1)));
        }
      }
    }
    return { on, k, a };
  },
  // does the deck e (an entry of Terr.dk) let a hull through at this moment whatever its height: a bascule span with its leaves up
  // (clock: the clock of the ships; a test that sails a voyage on its own clock puts its own here)
  clock() { return Wx.clock(); },
  lets(T, e) {
    const r = e.r, sp = r.sp && r.spi ? r.sp[r.spi[e.i] >= 0 ? r.spi[e.i] : r.spi[Math.min(r.n - 1, e.i + 1)]] : null;
    return !!(sp && sp.nav && sp.ty === BRT.BASC) && this.open(sp.nav, this.clock()).a >= 1;
  },
  // the pose the leaves are drawn in at world hour lt (Life.T): 0 level … SEAWAY.steps open. The generator draws a column for the hour it
  // is told (Farm.T), the keeper of the bridge (79_bascule.js) has the columns of the leaves made again when the pose has moved on
  poseAt(X, lt) { return Math.round(this.open(X, Wx.clockAt(lt || 0)).a * SEAWAY.steps); },
  pose(X, lt) { if (X.pt === lt) return X.pq; X.pt = lt; return X.pq = this.poseAt(X, lt); },   // (every column of a chunk asks for the same hour)
  // every bascule span near (x, z): [X] with X.sp (its span), for the keeper, the tests and the screenshots
  spans(T, x, z, R) {
    const out = []; for (const r of Roads.list(T, x - R, z - R, x + R, z + R, 1).concat(Rail.ok(T) ? Rail.list(T, x - R, z - R, x + R, z + R, 1) : [])) if (r.nv) for (const X of r.nv) if (X.form === 'open' && X.sp && Math.abs(X.x - x) < R && Math.abs(X.z - z) < R) out.push(X);
    return out;
  },
};

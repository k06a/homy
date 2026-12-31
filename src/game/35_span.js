// ---------- bridges and interchanges of the road network ----------
// Everything here is a pure function of the road lines (35_roads.js), so it is computed where it is asked for, like the roads themselves.
// THE BRIDGES (Span). A road's profile is laid as before with three changes:
//  · a gorge is closed over: the land under the line is "closed" (dilated, then eroded) with a window as wide as the longest bridge of the
//    road's class, so a canyon, a rift or a narrow valley is crossed at the level of its rims instead of being dived into;
//  · where the road stands more than SP_BRH cells over the land, or over water, it is a bridge, not an embankment;
//  · where it meets another road the junction (Xing below) holds it at an exact height.
// Each run of bridge points is a span. Its kind follows from the span (length, depth, water under it), the road (class) and the
// culture of the settlement at its nearer end, with a hash for variety: 12 kinds, each drawn cell by cell from (along, across, height).
// THE INTERCHANGES (Xing). Where the lines of two roads cross, the junction kind follows from the two classes, the crossing angle, the
// relief (how far apart the two roads would be without the junction) and the room around: 10 kinds, from a plain crossroads to a
// four-level stack. Grade-separated kinds hold the lower road at its level and lift the upper one by XG_CLR (or cut the lower one into
// a ridge); their ramps are short roads of class 6 made from the two road lines, with heights from the two profiles.
// The traffic, the navigator and the police keep using the main roads only: the junctions change heights, never the graph.
const BRT = { BEAM: 0, ARCH: 1, VIA: 2, TRUSS: 3, TIED: 4, SUSP: 5, STAY: 6, COVER: 7, ROPE: 8, BASC: 9, PONT: 10, DECK: 11 };
const BRT_OVER = [0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0];   // the kinds with members over the deck: truss, tied arch, suspension, cable-stayed, covered, rope (Span.span)
const BRT_NAME = ['beam', 'stone arch', 'viaduct', 'steel truss', 'tied arch', 'suspension', 'cable-stayed', 'covered wooden', 'rope', 'bascule', 'pontoon', 'deck arch'];
const _apN = [], _spH = new Float32Array(39);
const SPB_M = 8, _bA = [0, 0], _bB = [0, 0];   // the height along a road is continuous across its bends (Span.along);
// two roads side by side take one profile while the gap between their asphalts is under SPB_M cells (Span.sib), not only where they overlap
const FP_CLR = 16, FP_RAMP = 8;
const XS_RAIL = 64;   // a road and a railway that cross again XS_RAIL cells on have two crossings, each decided (Xplan.xs)
const SP_WAY = 18, SP_WALK = 10;   // the clear way over a road (a bus is 13 cells) and over a footpath (a walker is 9)
const SP_TOL = .5;   // Span.hold: how far two bands of holds may miss each other and still meet in the middle (cells)
const SP_RAIL = 5, SP_FOOT = 5.5;   // the parapet with its rail over a deck (cells: 1.0 m), the half width of a footbridge deck (2.2 m across)
const SP_CLIMB = .22;   // the steepest any road climbs, whatever its junctions ask for (Span.ease): a car takes 1 in 4 (tools/drive.test.mjs), a road stays below
const SP_VR = 400;   // cells: the least radius of the vertical curve at a crest or a dip of a road (80 m) (Span.vc)
// since SP_EVEN_GW two held heights that the slope of the class cannot join are joined by one even grade from the flat of the one to the
// flat of the other (Span.hold, a road's own profile): the nearer hold won every point, a cliff half way that Span.ease then climbed at
// SP_EASE beside one of the two (a motorway 1 in 10 for 150 cells out of its tunnel where 1 in 14 over the 270 between joins them)
const SP_EVEN_GW = 141;
const SP_EASE = .1;   // the steepest a road may climb between two held heights that its class slope cannot join (a car climbs 1 in 4)
const SP_BRH = 9, SP_GORGE = 8, SP_WIN = [0, 8, 14, 24, 28, 5, 4], SP_M = 5;   // bridge height, the least gorge depth, half closing window per class (points), structure margin beside the deck
const Span = {
  // ---- the profile of a road (Roads.prof) ----
  // the land a road is laid on, along its line: g (the ground, never under the shore), gn (the ground as it is), wl, wet (water under it)
  // nat: the natural land, without the pads of the settlements (Span.base)
  land(T, r, nat) {
    const n = r.n, g = new Float32Array(n), gn = new Float32Array(n), wl = new Float32Array(n), wet = new Uint8Array(n), px = r.px, pz = r.pz;
    for (let i = 0; i < n; i += 2) { const h = nat ? T.nat(px[i], pz[i]) : this.gnd(T, px[i], pz[i]); gn[i] = h; wl[i] = WL; g[i] = Math.max(WL + 3, h); wet[i] = h < WL - 1 ? 1 : 0; }
    for (let i = 1; i < n; i += 2) { const j = i + 1 < n ? i + 1 : i - 1; g[i] = (g[i - 1] + g[j]) / 2; gn[i] = (gn[i - 1] + gn[j]) / 2; wl[i] = Math.max(wl[i - 1], wl[j]); wet[i] = wet[i - 1] & wet[j]; }
    return { g, gn, wl, wet, pin: null, hy: null, op: null, hard: null };
  },
  // the free profile of a road, what Span.prof starts from before the junctions hold it: the land along the line, bridged over the water
  // and the gorges and tunnelled under the ridges, the heights of its two places, cut and filled within the slope of its class.
  // B: its land (Span.land); B.hy, B.pin, B.op, B.hard are filled in. rb: how far out of the ring of a city the road is held at the
  // city's height (Roads.short asks with the flat of the roundabout it meets the ring at; the profile itself holds 34 cells, as before)
  free(T, r, B, rb) {
    const n = r.n, C = RD_CLS[r.cls], s = C.sl * RD_STEP, { g, wl, wet } = B, pin = B.pin = new Float32Array(n).fill(NaN), hy = B.hy = new Float32Array(n), px = r.px, pz = r.pz;
    // held heights: inside the skirts of the two settlements, at the home street, where the road to town crosses (as before)
    for (const [st, e] of [[r.a, 0], [r.b, 1]]) {
      if (!st) { for (let i = 0; i < 5 && i < n; i++) pin[e ? n - 1 - i : i] = LG; continue; }
      const R = st.R + (st.kind === 2 ? RD_RING + (rb || 34) : 30); for (let i = 0; i < n; i++) { const j = e ? n - 1 - i : i; if (Math.hypot(px[j] - st.x, pz[j] - st.z) > R) break; pin[j] = st.y; }
    }
    const k = T.link; if (k) for (let i = 0; i + 1 < n; i++) if ((px[i] - k.x) * (px[i + 1] - k.x) <= 0 && pz[i] < k.z0 && pz[i] > k.z1) pin[i] = pin[i + 1] = T.linkH(pz[i]);
    // the road of an airport lies at the height of the field wherever the pad of the field reaches it (Air.pad levels the land there)
    let ah = null; if (r.air && r.air.hr) for (let i = 0; i < n; i++) if (Air.held(r.air, px[i], pz[i])) { pin[i] = r.air.y; (ah || (ah = new Uint8Array(n)))[i] = 1; }
    // the ridges a tunnel may pass under are taken off the land the road follows (between places a road can stand on, Tunnel.open, feet)
    const op = Tunnel.open(g, r, true);
    for (let i = 0; i < n; i++) hy[i] = isNaN(pin[i]) ? (op ? op[i] : g[i]) : pin[i];
    // the gorges are those of the land the road follows, op
    const lo = op ? op : g, clo = this.close(lo, SP_WIN[r.cls] | 0), gorge = i => clo[i] - lo[i] > SP_GORGE && !(op && op[i] < g[i] - 1);
    // (and a gorge is at the height of its bridge before the cuttings are made: they were cut from its floor, so a road came down
    // towards every deep gorge at the slope of its class and climbed back to the bridge, a sag before each abutment, 40 cells
    // under a plateau beside a rift 75 deep, where the depth made it "a tunnel": seed 20261129 at -1150,3000)
    for (let i = 0; i < n; i++) if (isNaN(pin[i]) && gorge(i)) hy[i] = Math.max(hy[i], clo[i]);   // (the water at the foot of a rift too: its banks lift it to their bridge anyway)
    // cuttings within the slope limit, then up to what the held points, the water and the gorges need
    for (let i = 1; i < n; i++) hy[i] = Math.min(hy[i], hy[i - 1] + s);
    for (let i = n - 2; i >= 0; i--) hy[i] = Math.min(hy[i], hy[i + 1] + s);
    // the points that end up exactly at their pin (the ends, the streets of the settlements) cap the road around them within the slope
    const hr = st => st.R + (rb && st.kind === 2 ? RD_RING + rb : 8), hard = i => !isNaN(pin[i]) && (i < 3 || i > n - 4 || ah && ah[i] || (r.a && Math.hypot(px[i] - r.a.x, pz[i] - r.a.z) < hr(r.a)) || (r.b && Math.hypot(px[i] - r.b.x, pz[i] - r.b.z) < hr(r.b)));
    const cap = new Float32Array(n).fill(1e9); for (let i = 0; i < n; i++) if (hard(i)) cap[i] = pin[i];
    for (let i = 1; i < n; i++) cap[i] = Math.min(cap[i], cap[i - 1] + s); for (let i = n - 2; i >= 0; i--) cap[i] = Math.min(cap[i], cap[i + 1] + s);
    for (let i = 0; i < n; i++) { if (!isNaN(pin[i])) hy[i] = Math.max(hy[i], pin[i]); else if (wet[i]) hy[i] = Math.max(hy[i], wl[i] + 7); else if (gorge(i)) hy[i] = Math.max(hy[i], clo[i]); }
    for (let i = 1; i < n; i++) hy[i] = Math.max(hy[i], hy[i - 1] - s);
    for (let i = n - 2; i >= 0; i--) hy[i] = Math.max(hy[i], hy[i + 1] - s);
    for (let i = 0; i < n; i++) if (hy[i] > cap[i]) hy[i] = cap[i];
    for (let it = 0; it < 2; it++) { let a = hy[0], b = hy[0]; for (let i = 0; i < n; i++) { const c = hy[i], d = hy[Math.min(n - 1, i + 1)], e = hy[Math.min(n - 1, i + 2)]; hy[i] = (a + b + c + d + e) / 5; a = b; b = c; } }
    for (let i = 0; i < n; i++) if (hard(i)) hy[i] = pin[i]; else if (hy[i] > cap[i]) hy[i] = cap[i];
    B.op = op; B.hard = hard; return B;
  },
  // both, of a road that has only its line yet: the free profile needs no junction, so the network may ask
  // where a greater road lies on the ground and how high while it still draws the lines of the lesser ones (Roads.fork). Over the
  // natural land: the pad of a settlement is laid by its plan, and a plan asks for the lines of the roads (kept in r._f)
  base(T, r) {
    if (r._f) return r._f;
    const nf0 = T._nf, q0 = T.q, w0 = WL; T._nf = 1; T.q = 0; const B = r._f = this.land(T, r, 1), n = r.n;
    // (the ground of its two towns is known without their plans as well as it needs to be here: level out to where the ground of a grown
    // town ends, R - 12, and back to the land over the skirt. On the bare natural land a town that stands 18 cells over the hollow
    // beside it was no rim, the road from it looked like a road on the ground, and a track left it on the deck it crosses the hollow
    // on, seed 20261129 at -110,2553. Then the crests and dips rounded, as Span.prof rounds them)
    for (const st of [r.a, r.b]) if (st && st.kind > 0) for (let i = 0; i < n; i++) { const d = Math.hypot(r.px[i] - st.x, r.pz[i] - st.z) - (st.R - 12); if (d >= VIL_SK || B.wet[i] && d > 0) continue;
      const w = d <= 0 ? 1 : 1 - sstep(0, VIL_SK, d); B.g[i] += (Math.max(B.wl[i] + 3, st.y) - B.g[i]) * w; B.gn[i] += (st.y - B.gn[i]) * w; if (d <= 0) B.wet[i] = 0; }
    this.free(T, r, B);
    { const f = new Uint8Array(n); for (let i = 0; i < n; i++) if (B.wet[i] || B.hard(i)) f[i] = 1; this.vc({ n, hy: B.hy, cls: r.cls }, f, RD_CLS[r.cls].vl, 1); }
    T._nf = nf0; T.q = q0; WL = w0; return B;
  },
  prof(T, N, r) {
    if (r.hy) return r;
    const n = r.n, C = RD_CLS[r.cls], s = C.sl * RD_STEP, B = this.land(T, r), { g, gn, wl, wet } = B, hy = r.hy = new Float32Array(n), br = r.br = new Uint8Array(n), px = r.px, pz = r.pz;
    r.gn = gn; r.wl = wl;
    const isl0 = r.isl, H = Xing.holds(T, N, r), h = hash2(Math.round(px[0]), Math.round(pz[0]), 1415);
    r.mt = Xing.meets(T, N, r);
    if (r.ring) {
      hy.fill(r.ring.y); this.hold(r, H, s, SP_TOL); this.ease(r, H, null); for (let i = 0; i < n; i++) if (wet[i] && hy[i] > wl[i] + 4 || hy[i] - g[i] > SP_BRH && !this.emb(H, i, n, true)) br[i] = 1; this.force(r, H);
      // (the ring of a city is level: over a sea lane it has the one form a level road has, the bascule span)
      { const NX = Seaway.cross(T, r, i => !!wet[i], i => wl[i]); if (NX.length) { this.navHolds(r, NX, H, null, null, s, h); this.navCheck(r, NX); } }
      this.runs(T, r); return r;
    }
    this.free(T, r, B); hy.set(B.hy); const pin = B.pin, op = B.op, hard = B.hard;
    // the sea lanes over the road (38_seaway.js): where one passes, the road is a high bridge or a bascule span
    const NX = r.nx || (r.nx = Seaway.cross(T, r, i => !!wet[i], i => wl[i])), NV = NX.length ? this.navHolds(r, NX, H, pin, hard, s, h) : [], HN = NV.length ? H.concat(NV) : H;
    const sb = this.sib(T, N, r, H); if (sb) for (let i = 0; i < n; i++) if (hard(i)) sb.c[i] = 0;   // (the streets of a settlement keep its level: a road alongside another one copied heights from beyond that one's skirt into its own, a zigzag of 26 cells)
    if (sb) for (let i = 0; i < n; i++) if (sb.c[i]) hy[i] = sb.y[i];
    this.hold(r, HN, s, SP_TOL, T.gw >= SP_EVEN_GW); if (sb) for (let i = 0; i < n; i++) if (sb.c[i]) hy[i] = sb.y[i];
    // between held heights a road climbs as its class does where that is steeper than SP_EASE
    const fx = this.ease(r, HN, sb ? i => hard(i) || sb.c[i] : hard, Math.max(SP_EASE, C.sl));
    { const f = fx ? fx.slice() : new Uint8Array(n); for (let i = 0; i < n; i++) if (wet[i]) f[i] = 1; this.vc(r, f, C.vl, true); }   // (over water the deck keeps its height)
    // (a deck stands over its water: where the heights held at the ends leave the road under the level, it is no bridge but a way
    // between banks, see lay)
    for (let i = 0; i < n; i++) if (wet[i] && hy[i] > wl[i] + 1 || hy[i] - g[i] > SP_BRH && !this.emb(H, i, n, false, true) && isNaN(pin[i])) br[i] = 1;
    this.force(r, H, true); if (sb) for (let i = 0; i < n; i++) if (sb.c[i]) { br[i] = sb.b[i]; if (r.mt && br[i]) r.mt.push(i); }   // (alongside the greater road on its bridge: one deck)
    for (const e of [0, n - 1]) if (br[e] && !isNaN(pin[e]) && !(r.fo && r.fo[e]) && !(sb && sb.c[e])) br[e] = 0;   // (a deck forced by a junction or copied from the road alongside stays)
    if (NX.length && this.navCheck(r, NX)) { r.hy = null; r.isl = isl0; return this.prof(T, N, r); }
    this.runs(T, r);
    if (op) Tunnel.mark(r, gn, pin, H, T.gw >= TN_COVER_GW);   // where the land stays far over the road: a tunnel (never where a bridge is)
    return r;
  },
  // two roads of one settlement that leave it the same way (a road and a track to places in one direction, a road that runs on along the
  // ring of its city) lie side by side, their asphalts overlapping, for hundreds of cells: each with its own profile one ran over the other,
  // a lane over a lane, a step or a wall between them. Where they overlap or a verge of under SPB_M cells parts them the lesser one takes the
  // heights (and the bridges) of the greater (the ring, then the higher class, then the lower key); they part at 1 in 10.
  // { c (1 alongside), y, b } per point, or null
  sib(T, N, r, H) {
    if (r.ring || r.rail || r.cls > 4) return null; const n = r.n, wr = RD_CLS[r.cls].w; let c = null, y = null, b = null;
    const own = new Uint8Array(n), mark = C => { own.fill(0); for (const h of H) { if (C && h.j && (h.j.A === C || h.j.B === C)) continue; for (let i = Math.max(0, Math.floor(h.c - h.k)); i <= Math.min(n - 1, Math.ceil(h.c + h.k)); i++) own[i] = 1; } };   // (its own junctions keep their heights)
    mark(null);
    for (const C of Roads.cand(T, N, r.x0, r.z0, r.x1, r.z1, [])) {
      if (C === r || C.rail || C.cls > 4 || !(C.ring || C.cls > r.cls || C.cls === r.cls && C.key < r.key)) continue;
      mark(C);
      if (C.x0 > r.x1 || r.x0 > C.x1 || C.z0 > r.z1 || r.z0 > C.z1) continue;
      if (!(r.a && (r.a === C.a || r.a === C.b) || r.b && (r.b === C.a || r.b === C.b))) continue;   // (of one settlement: a road crossing another at a shallow angle keeps its junction)
      const wc = RD_CLS[C.ring ? 3 : C.cls].w, on = new Uint8Array(n), oy = new Float32Array(n), ob = new Uint8Array(n); let any = 0;
      for (let i = 0; i < n; i++) {
        if (own[i]) continue; const f = Xing.near(C, r.px[i], r.pz[i]), [x, z] = Xing.pt(C, f); if (Math.hypot(x - r.px[i], z - r.pz[i]) >= wr + wc + SPB_M) continue;
        const [ax, az] = Xing.tan(C, f), [bx, bz] = Xing.tan(r, i); if (Math.abs(ax * bx + az * bz) < .9 && !(r.fk && (r.fk[0] && r.fk[0].r === C && i < 12 || r.fk[1] && r.fk[1].r === C && i > n - 13))) continue;   // (out of a fork: wherever its asphalt is still on the greater's)
        if (!any) { this.prof(T, N, C); any = 1; }
        const fi = Xing.fi(C, f), k = Math.min(C.n - 2, Math.floor(fi)), yc = Xing.hy(C, f);
        on[i] = 1; oy[i] = yc; ob[i] = C.br[k] | C.br[k + 1];
      }
      if (!any) continue;
      for (let i = 0; i < n; i++) if (on[i]) { let j = i; while (j + 1 < n && on[j + 1]) j++; if (j - i >= 2) for (let q = i; q <= j; q++) if (!c || !c[q]) { if (!c) { c = new Uint8Array(n); y = new Float32Array(n); b = new Uint8Array(n); } c[q] = 1; y[q] = oy[q]; b[q] = ob[q]; } i = j; }   // (a stretch of three points at least)
    }
    return c ? { c, y, b } : null;
  },
  // the ground a road crosses: the natural land, levelled where a town or village stands on its pad (a town on the shore is land, not water)
  gnd(T, x, z) { const h = T.nat(x, z); return Settle.pad(T, x, z, h) ? T.h : h; },
  // does the run cross the water (a river, a lake, a bay: water on both sides of the road at its middle), not just run along a shore
  cross(T, r, i0, i1) {
    const m = (i0 + i1) >> 1, j = Math.min(r.n - 2, m), dx = r.px[j + 1] - r.px[j], dz = r.pz[j + 1] - r.pz[j], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, x = r.px[m], z = r.pz[m];
    for (const d of [24, -24, 48, -48]) if (this.gnd(T, x + nx * d, z + nz * d) >= WL - 1) return false;
    return true;
  },
  // the land closed over with a flat window of 2W + 1 points: valleys narrower than the window are filled to their lower rim
  close(g, W) {
    const n = g.length; if (!W) return g; const d = new Float32Array(n), e = new Float32Array(n);
    for (let i = 0; i < n; i++) { let m = -1e9; for (let j = Math.max(0, i - W); j <= Math.min(n - 1, i + W); j++) if (g[j] > m) m = g[j]; d[i] = m; }
    for (let i = 0; i < n; i++) { let m = 1e9; for (let j = Math.max(0, i - W); j <= Math.min(n - 1, i + W); j++) if (d[j] < m) m = d[j]; e[i] = m; }
    return e;
  },
  // the junction holds: exact height across the other road, then back to the free profile within the slope limit
  // (all holds at once: where two of them cannot both be met, the nearer one wins). tol: two bands that miss each other by no more than
  // tol cells meet in the middle (SP_TOL).
  hold(r, H, s, tol = 0, even = false) {
    if (!H.length) return; const n = r.n, hy = r.hy, cl = r.closed, P = n - 1;
    for (let i = 0; i < n; i++) {
      let lo = -1e9, hi = 1e9, bm = 1e9, by = 0, ly = 0, lm = 0, uy = 0, um = 0;
      for (const h of H) { if (h.free) continue; let d = Math.abs(i - h.c); if (cl) d = Math.min(d, P - d); const m = Math.max(0, d - h.k) * s; if (h.y - m > lo) { lo = h.y - m; ly = h.y; lm = m; } if (h.y + m < hi) { hi = h.y + m; uy = h.y; um = m; } if (m < bm) { bm = m; by = h.y; } }   // (free: two roads that pass far apart, Xplan.base: neither is held)
      // (even: the two holds that miss each other are joined by one grade between their flats, SP_EVEN_GW)
      hy[i] = lo <= hi ? clamp(hy[i], lo, hi) : lo - hi <= tol ? (lo + hi) / 2 : even && lm + um > 0 ? (ly * um + uy * lm) / (lm + um) : by;
    }
  },
  // two held heights too close for the slope of the class (a junction by the skirt of a town, two junctions a few points apart) left a cliff
  // in the profile: the points between the cores of the holds (the deck over the lower road, the road under it, the crossing) and the
  // streets of the settlements now climb from one to the other at no more than a car can (SP_EASE: 1 in 10), never a step
  // The climb is never steeper than a car takes (SP_CLIMB, 1 in 4.5), whatever is held: the held points are taken in
  // the order of what they hold (the streets of the settlements and a road alongside, then the junctions of roads, then the crossings of
  // railways), and a held point the ones before it leave no way to reach at that climb is let go and ramped like the rest. Before, two
  // holds a few points apart at heights a car cannot climb between (a crossing over a railway by the roundabout of a ring, a junction by
  // the end of a road) left a cliff of up to 40 cells in 16 that the voxels made a stair, and a car drove into it
  ease(r, H, hard, se) {
    const n = r.n, hy = r.hy, cl = r.closed, P = n - 1, S = (se || SP_EASE) * RD_STEP, fx = new Uint8Array(n), SM = SP_CLIMB * RD_STEP;
    for (const h of H) { if (h.free) continue; const c = h.kb || h.k, q = h.j && (h.j.A.rail || h.j.B.rail) ? 1 : 2; for (let i = 0; i < n; i++) { let d = Math.abs(i - h.c); if (cl) d = Math.min(d, P - d); if (d <= c) fx[i] = Math.max(fx[i], q); } }
    if (hard) for (let i = 0; i < n; i++) if (hard(i)) fx[i] = 3;
    const upM = new Float32Array(n).fill(1e9), loM = new Float32Array(n).fill(-1e9);
    {
      const ord = []; for (let i = 0; i < n; i++) if (fx[i]) ord.push(i); ord.sort((a, b) => fx[b] - fx[a] || a - b);
      for (const i of ord) {
        if (hy[i] > upM[i] + 1e-3 || hy[i] < loM[i] - 1e-3) { fx[i] = 0; continue; }
        for (let q = 0; q < n; q++) { let d = Math.abs(q - i); if (cl) d = Math.min(d, P - d); const m = d * SM; if (hy[i] + m < upM[q]) upM[q] = hy[i] + m; if (hy[i] - m > loM[q]) loM[q] = hy[i] - m; }
      }
    }
    let steep = false; for (let i = 1; i < n && !steep; i++) if (Math.abs(hy[i] - hy[i - 1]) > S) steep = true; if (!steep) return fx;
    const up = new Float32Array(n).fill(1e9), lo = new Float32Array(n).fill(-1e9), L = cl ? 2 : 1;
    for (let pass = 0; pass < L; pass++) {   // (a closed road: twice round, so the envelope wraps)
      for (let q = 0; q < n; q++) { const i = q, j = q ? q - 1 : (cl ? P - 1 : -1); if (fx[i]) { up[i] = Math.min(up[i], hy[i]); lo[i] = Math.max(lo[i], hy[i]); } if (j >= 0) { up[i] = Math.min(up[i], up[j] + S); lo[i] = Math.max(lo[i], lo[j] - S); } }
      for (let q = n - 1; q >= 0; q--) { const i = q, j = q < P ? q + 1 : (cl ? 1 : -1); if (j >= 0) { up[i] = Math.min(up[i], up[j] + S); lo[i] = Math.max(lo[i], lo[j] - S); } }
    }
    for (let i = 0; i < n; i++) if (!fx[i]) hy[i] = lo[i] <= up[i] ? clamp(hy[i], lo[i], up[i]) : clamp(hy[i], loM[i], upM[i]);
    // then between neighbours: peaks cut, dips filled (within the envelope, so the held points stay reachable)
    for (let i = 1; i < n; i++) if (!fx[i]) hy[i] = Math.max(lo[i], Math.min(hy[i], hy[i - 1] + S));
    for (let i = n - 2; i >= 0; i--) if (!fx[i]) hy[i] = Math.max(lo[i], Math.min(hy[i], hy[i + 1] + S));
    for (let i = 1; i < n; i++) if (!fx[i]) hy[i] = Math.min(up[i], Math.max(hy[i], hy[i - 1] - S));
    for (let i = n - 2; i >= 0; i--) if (!fx[i]) hy[i] = Math.min(up[i], Math.max(hy[i], hy[i + 1] - S));
    {   // what the gentle climb could not join, the steepest a car takes joins (the held points left are within it of each other)
      for (let i = 0; i < n; i++) if (!fx[i]) hy[i] = clamp(hy[i], loM[i], upM[i]);
      for (let i = 1; i < n; i++) if (!fx[i]) hy[i] = clamp(hy[i], Math.max(loM[i], hy[i - 1] - SM), Math.min(upM[i], hy[i - 1] + SM));
      for (let i = n - 2; i >= 0; i--) if (!fx[i]) hy[i] = clamp(hy[i], Math.max(loM[i], hy[i + 1] - SM), Math.min(upM[i], hy[i + 1] + SM));
    }
    if (cl) hy[P] = hy[0];
    return fx;
  },
  // the crests and the dips of a road are rounded: laid over the land within its slope the road rose to each hilltop and
  // fell off it at once, a hump the length of a car that kicks it into the air at the speed of the road (the voxels made it a stair).
  // Now its profile bends no sharper than a vertical curve of radius R = max(SP_VR, 4·v²/g), v the speed of the class: at that speed a
  // car keeps its wheels on the road over a crest (the lift is a quarter of its weight). The bend between two steps of the profile is
  // the difference of their grades: |hy[i-1] − 2·hy[i] + hy[i+1]| ≤ RD_STEP² / R. The road is pulled to it by the least change of its
  // heights (a hilltop is cut, a hollow filled: the land follows the road, Span.lay), the held points (junctions, the streets of the
  // settlements: fx) stay, and no step gets steeper than it was or than its class allows
  vc(r, fx, v, keep) {
    const n = r.n, hy = r.hy; if (n < 3) return;
    const R = Math.max(SP_VR, 4 * v * v / 62), K = RD_STEP * RD_STEP / R, sl = new Float32Array(n), s0 = RD_CLS[r.cls].sl * RD_STEP;
    for (let i = 0; i + 1 < n; i++) sl[i] = Math.max(s0, Math.min(SP_CLIMB * RD_STEP, Math.abs(hy[i + 1] - hy[i])));
    const fr = i => fx && fx[i] ? 0 : 1;
    for (let it = 0; it < 400; it++) {
      let worst = 0;
      for (let q = 1; q + 1 < n; q++) {
        const i = it & 1 ? n - 1 - q : q, a = i - 1, c = i + 1, d2 = hy[a] - 2 * hy[i] + hy[c], e = d2 > K ? d2 - K : d2 < -K ? d2 + K : 0; if (!e) continue;
        const fa = fr(a), fb = fr(i), fc = fr(c), w = fa + 4 * fb + fc; if (!w) continue; worst = Math.max(worst, Math.abs(e));
        hy[a] -= e * fa / w; hy[i] += 2 * e * fb / w; hy[c] -= e * fc / w;
      }
      for (let i = 0; i + 1 < n; i++) {   // (the steps stay within their slope)
        const d = hy[i + 1] - hy[i], m = sl[i], e = d > m ? d - m : d < -m ? d + m : 0; if (!e) continue;
        const fa = fr(i), fb = fr(i + 1); if (!fa && !fb) continue; hy[i] += e * fa / (fa + fb); hy[i + 1] -= e * fb / (fa + fb);
      }
      if (worst < .02) break;
    }
    // (keep: "no step steeper than it was" is kept to the end)
    if (keep) for (let it = 0; it < 60; it++) { let w = 0;
      for (let q = 0; q + 1 < n; q++) { const i = it & 1 ? n - 2 - q : q, d = hy[i + 1] - hy[i], m = sl[i], e = d > m ? d - m : d < -m ? d + m : 0; if (!e) continue;
        const fa = fr(i), fb = fr(i + 1); if (!fa && !fb) continue; w = Math.max(w, Math.abs(e)); hy[i] += e * fa / (fa + fb); hy[i + 1] -= e * fb / (fa + fb); }
      if (w < .01) break; }
    // and never a step steeper than a car climbs: within the reach of the held points, then between neighbours
    const SM = SP_CLIMB * RD_STEP, up = new Float32Array(n).fill(1e9), lo = new Float32Array(n).fill(-1e9);
    for (let i = 0; i < n; i++) { if (!fr(i)) { up[i] = lo[i] = hy[i]; } if (i) { up[i] = Math.min(up[i], up[i - 1] + SM); lo[i] = Math.max(lo[i], lo[i - 1] - SM); } }
    for (let i = n - 2; i >= 0; i--) { up[i] = Math.min(up[i], up[i + 1] + SM); lo[i] = Math.max(lo[i], lo[i + 1] - SM); }
    for (let i = 0; i < n; i++) if (fr(i) && lo[i] <= up[i]) hy[i] = clamp(hy[i], lo[i], up[i]);
    for (let i = 1; i < n; i++) if (fr(i)) hy[i] = clamp(hy[i], Math.max(lo[i], hy[i - 1] - SM), Math.min(up[i], hy[i - 1] + SM));
    for (let i = n - 2; i >= 0; i--) if (fr(i)) hy[i] = clamp(hy[i], Math.max(lo[i], hy[i + 1] - SM), Math.min(up[i], hy[i + 1] + SM));
  },
  // The form of every crossing of a sea lane (38_seaway.js) and what it holds the road at: [{ c, y, k, kb }] for Span.hold.
  //   high: the deck over the lane at the water level + the air draught of the tallest ship + SEAWAY.clr. It fits where every height the
  //     road is held at (the streets of its settlements, its ends, its junctions) is within the slope of the class of it;
  //   open: a bascule span, level, at the height the road has there (never lower than a deck stands over its water): the lane and
  //     the piers of the two leaves (X.j0 … X.j1), no wider than SEAWAY.wmax.
  // Where both fit, the seed chooses with the taste of the place (the old towns of brick and stone keep their bascules, as Amsterdam,
  // the bridges of the Neva and of Chicago do; a long climb is dearer than a keeper); a road already high enough holds nothing.
  navHolds(r, NX, H, pin, hard, s, h) {
    const n = r.n, hy = r.hy, out = [], N = SEAWAY;
    for (const X of NX) {
      const need = X.wl + X.air + N.clr; let cur = 1e9; for (let i = X.i0; i <= X.i1; i++) cur = Math.min(cur, hy[i]);
      X.form = ''; X.j0 = Math.max(0, X.i0 - 1); X.j1 = Math.min(n - 1, X.i1 + 1); X.need = need;
      if (cur >= need) { X.form = 'high'; continue; }
      // a bascule: its leaves, risen to SEAWAY.ang, leave the whole lane open between them
      const wc = (X.i1 - X.i0 + 1) * RD_STEP, cs = Math.cos(N.ang), hp = Math.ceil((wc / 2 / (1 - cs) + N.tw + 8) / RD_STEP), b0 = Math.floor(X.c - hp + .5), b1 = b0 + 2 * hp - 1;
      X.mv = !r.rail && r.cls !== 5 && !r.ramp && wc <= N.wmax && b0 >= 2 && b1 <= n - 3;
      let can = !!hard && !X.no && X.air <= N.top && need <= LSY - 40;
      if (can) for (let i = 0; i < n && can; i++) if (hard(i) && Math.abs(need - pin[i]) > Math.max(0, i < X.i0 ? X.i0 - i : i - X.i1) * s) can = false;
      if (can) for (const q of H) { const d = Math.max(0, Math.abs(q.c - X.c) - (X.i1 - X.i0) / 2 - q.k); if (Math.abs(need - q.y) > d * s) { can = false; break; } }
      const st = this.style(r, X.c), old = st === 'euro' || st === 'brick' || st === 'rustic' || st === 'nordic', t = (old ? .6 : st === 'modern' || st === 'tropic' ? .25 : .4) + (need - cur > 150 ? .25 : need - cur < 40 ? -.25 : 0);
      const open = X.mv && (!can || hash2(Math.round(X.x), Math.round(X.z), 1416 + Math.floor(h * 97)) < t + N.bias);
      if (open) { X.form = 'open'; X.j0 = b0; X.j1 = b1; out.push({ c: (b0 + b1) / 2, y: Math.max(X.wl + 7, hy[Math.round(X.c)]), k: (b1 - b0) / 2 + .5, kb: 0 }); }
      else if (can) { X.form = 'high'; out.push({ c: X.c, y: need, k: (X.i1 - X.i0) / 2 + 1, kb: 0 }); }
    }
    return out;
  },
  // What was asked of the profile is checked on the profile made: a high deck that another hold kept down becomes a bascule span (true:
  // the road is profiled once more), a span that came out neither high nor level stays an ordinary bridge (and no ship sails under
  // it, Seaway.sails). The whole span is a deck: its piers stand beside the lane
  navCheck(r, NX) {
    const hy = r.hy; let again = false;
    for (const X of NX) {
      if (X.form === 'high') { let lo = 1e9; for (let i = X.i0; i <= X.i1; i++) lo = Math.min(lo, hy[i]); if (lo - X.wl < X.air + SEAWAY.clr - .5) { if (X.mv && !X.no) { X.no = 1; again = true; } else X.form = ''; } }
      else if (X.form === 'open') { let lo = 1e9, hi = -1e9; for (let i = X.j0; i <= X.j1; i++) { lo = Math.min(lo, hy[i]); hi = Math.max(hi, hy[i]); } if (hi - lo > 1 || lo < X.wl + 4) X.form = ''; }
    }
    if (again) return true;
    for (const X of NX) if (X.form) for (let i = X.j0; i <= X.j1; i++) r.br[i] = 1;
    r.nv = NX; return false;
  },
  // inside the ramp of a grade separation (and where lc meets a track on the level) the road is an embankment, not a viaduct
  emb(H, i, n, cl, lc) {
    for (const h of H) { const l = lc && h.j.lc; if (!l && (h.j.up < 0 || h.j.far)) continue; let d = Math.abs(i - h.c); if (cl) d = Math.min(d, n - 1 - d); if (d <= h.k + (l ? 1 : XG_CLR * 14 / RD_STEP)) return true; }   // (far: no ramp, each road at its own height)
    return false;
  },
  // the upper road of a grade separation is a bridge over the lower one
  force(r, H, held) { const n = r.n, P = n - 1; for (const h of H) if (h.kb) for (let i = 0; i < n; i++) { let d = Math.abs(i - h.c); if (r.closed) d = Math.min(d, P - d); if (d <= h.kb) { r.br[i] = 1; (r.fo || (r.fo = new Uint8Array(n)))[i] = 1; } }
    // the points a junction holds at its height are marked (r.hd), for whoever shapes the road after its heights are settled
    if (held) for (const h of H) for (let i = Math.max(0, Math.floor(h.c - h.k)); i <= Math.min(n - 1, Math.ceil(h.c + h.k)); i++) (r.hd || (r.hd = new Uint8Array(n)))[i] = 1; },
  // the runs of bridge points become spans
  runs(T, r) {
    const n = r.n, br = r.br;
    for (let i = 1; i < n - 1; i++) if (!br[i] && br[i - 1]) { let j = i; while (j < n && !br[j] && j - i < 3) j++; if (j < n && br[j] && j - i <= 2) for (let q = i; q < j; q++) br[q] = 1; }
    r.sp = []; const spi = r.spi = new Int16Array(n).fill(-1);
    const add = (a, b, X) => { const sp = this.span(T, r, a, b, X); for (let q = a; q <= b; q++) spi[q] = r.sp.length; r.sp.push(sp); };
    for (let i = 0; i < n; i++) if (br[i]) {
      let j = i, a = i; while (j + 1 < n && br[j + 1]) j++;
      // the span over a sea lane is a span of its own (38_seaway.js): the bridge to either side of it is what it would be anyway
      if (r.nv) for (const X of r.nv) if (X.form && X.j0 >= a && X.j1 <= j) { if (X.j0 > a) add(a, X.j0 - 1); add(X.j0, X.j1, X); a = X.j1 + 1; }
      if (a <= j) add(a, j); i = j;
    }
  },
  // the style of the land the road passes: the culture of the settlement at the nearer end
  style(r, i) { if (r.ring) return r.ring.style; const a = r.a, b = r.b, s = !a ? b : !b ? a : i < r.n / 2 ? a : b; return s ? s.style : r.ramp ? 'modern' : ''; },
  span(T, r, i0, i1, X) {
    const hy = r.hy, gn = r.gn, wl = r.wl, n = r.n; let dep = 0, wet = 0, y0 = 1e9, y1 = -1e9, ys = 0;
    for (let i = i0; i <= i1; i++) { const b = Math.max(gn[i], 0); if (hy[i] - b > dep) dep = hy[i] - b; if (gn[i] < wl[i] - 1) wet++; if (hy[i] < y0) y0 = hy[i]; if (hy[i] > y1) y1 = hy[i]; ys += hy[i]; }
    const L = (i1 - i0 + 1) * RD_STEP, wf = wet / (i1 - i0 + 1), st = this.style(r, (i0 + i1) / 2), h = hash2(Math.round(r.px[i0]), Math.round(r.pz[i0]), 1414);
    const sp = { i0, i1, L, dep, wf, st, y0, y1, yd: ys / (i1 - i0 + 1), ty: 0, cr: wf >= .6 && L > 64 && this.cross(T, r, i0, i1) };
    let near = false; for (const s of [r.a, r.b, r.ring]) if (s && Math.hypot(r.px[(i0 + i1) >> 1] - s.x, r.pz[(i0 + i1) >> 1] - s.z) < s.R + 700) near = true;
    const lowB = hy[Math.max(0, i0 - 1)] < wl[i0] + 10 && hy[Math.min(n - 1, i1 + 1)] < wl[i1] + 10;
    // over a sea lane: two leaves, or one span from pier to pier with nothing under the deck (a girder, a steel truss, a bowstring arch)
    if (X) { sp.nav = X; X.sp = sp; X.hl = L / 2; }
    let held = false; if (r.hd) for (let i = i0; i <= i1 && !held; i++) held = !!r.hd[i];
    let ty = X ? (X.form === 'open' ? BRT.BASC : L <= 112 ? (h < .5 ? BRT.BEAM : BRT.TIED) : L <= 176 && h < .5 ? BRT.TRUSS : BRT.TIED) : this.pick(r, L, dep, wf, st, near, lowB, r.fo && r.fo[(i0 + i1) >> 1], h, sp.cr, held);
    // (a span that another road joins at its level is a plain one, a timber or concrete slab on piers, a viaduct when long)
    if (!X && r.mt && (BRT_OVER[ty] || ty === BRT.PONT) && r.mt.some(c => c >= i0 - 1 && c <= i1 + 1)) ty = r.cls === 1 || L <= 200 ? BRT.BEAM : BRT.VIA;
    // (the members beside a track stand in two straight planes: a span whose track bends more than the edge of the deck has room for (SP_M) is one with
    // nothing beside the train but its parapet, which follows the curve)
    if (r.sx && BRT_OVER[ty]) { let m = 0; for (let i = i0; i <= i1; i++) m = Math.max(m, Rail.dw(r, i, 0)); if (m <= SP_M - .5 || X) sp.sx = Math.min(m, SP_M - .5); else ty = L <= 200 ? BRT.BEAM : BRT.VIA; }
    sp.ty = ty;
    // the shape of each kind
    if (ty === BRT.ARCH) sp.P = wf > .3 ? (L > 300 ? 40 : 32) : clamp(Math.round(dep * .9 / 8) * 8, 24, 48);
    else if (ty === BRT.VIA) sp.P = dep > 60 ? 64 : 48;
    else if (ty === BRT.TRUSS) { sp.ns = X ? 1 : Math.max(1, Math.ceil(L / 176)); sp.H = (r.rail ? 25 : 17) + (L / sp.ns > 120 ? 6 : 0); }   // (the roof of a train passes 22.5 cells over the bed, RL_CLR)
    else if (ty === BRT.TIED) { sp.ns = X ? 1 : Math.max(1, Math.ceil(L / 240)); sp.R = Math.min(L / sp.ns * .22, X ? 90 : 52); }
    else if (ty === BRT.SUSP) { const f = L > 600 ? .2 : .25; sp.a0 = L * f; sp.a1 = L * (1 - f); sp.yt = Math.min(LSY - 8, y1 + Math.max(28, (sp.a1 - sp.a0) * .11 + 14)); }
    else if (ty === BRT.STAY) { sp.py = L < 420 ? [L / 2] : [L * .28, L * .72]; sp.fan = L < 420 ? L / 2 - 6 : L * .22; sp.yt = Math.min(LSY - 8, y1 + Math.max(24, sp.fan * .3 + 10)); }
    else if (ty === BRT.DECK) { const a = i0 + Math.round((i1 - i0) * .1), b = i1 - Math.round((i1 - i0) * .1); sp.ys = clamp(Math.max(gn[a], gn[b]) - 2, sp.yd - dep * .9, sp.yd - 14); sp.cap = 1; }
    else if (ty === BRT.BASC) sp.Lm = X ? L - 2 * SEAWAY.tw : Math.min(64, Math.round(L * .4));
    else if (ty === BRT.PONT) {   // the deck comes down to float on the water: the banks are low, the road leans down onto it within its slope limit
      const s = RD_CLS[r.cls].sl * RD_STEP, ya = hy[Math.max(0, i0 - 1)], yb = hy[Math.min(n - 1, i1 + 1)];
      let wv = 0; for (let i = i0; i <= i1; i++) wv = Math.max(wv, wl[i]);   // one water level for the whole pontoon (a dry point inside, a rift, has none)
      // (no lower than either bank lets it come down at its slope; before, the lower of the two ramps was taken, and next to
      // the higher bank the deck dropped to the water at once)
      for (let i = i0; i <= i1; i++) hy[i] = Math.min(hy[i], Math.max(wv + 2, ya - s * (i - i0 + 1), yb - s * (i1 - i + 1)));
      sp.y0 = 1e9; for (let i = i0; i <= i1; i++) sp.y0 = Math.min(sp.y0, hy[i]);
    }
    return sp;
  },
  // the kind of a span: c the class, L its length, dep the depth under it, wf the part over water, st the style, h the hash
  // (held: a junction holds a point of the span at its height, r.hd: no pontoon, whose deck comes down to the water. A dirt road and a loop
  // crossed on the level 7 cells over a river, the pontoon took the road down to the water through the bed of the track, and the track
  // lay 14 cells under water there, seed 2096413595 river + mountain at -2795,3031)
  // the kind by what the span crosses: the big kinds (truss, tied arch, cable-stayed, suspension, bascule) only over wide water the road
  // really crosses or over a deep gorge; over shallow ground, along a shore and over another road a plain beam, viaduct or small arch
  pick(r, L, dep, wf, st, near, lowB, forced, h, cr, held) {
    const c = r.cls, old = st === 'euro' || st === 'medit' || st === 'asian' || st === 'adobe', rust = st === 'rustic' || st === 'nordic', ind = st === 'brick', mod = st === 'modern' || st === 'tropic' || !st;
    if (c === 5) return L >= 24 ? BRT.ROPE : BRT.BEAM;
    if (r.rail) return forced || L < 64 ? BRT.BEAM : wf < .3 ? (dep > 40 ? BRT.VIA : old && L < 400 && h < .6 ? BRT.ARCH : BRT.VIA) : L > 160 && h < .7 ? BRT.TRUSS : BRT.BEAM;   // a railway: beams, viaducts, stone arches, steel trusses
    if (r.ramp || forced) return BRT.BEAM;   // over another road: a slab, the road under it keeps its width and a bus's height (a masonry arch would not)
    if (wf < .3 || !cr && L > 64) {   // a gorge, a canyon, a rift, a dry valley; or water the road only runs along (a shore, a marsh)
      if (wf >= .3 && c <= 2 && L >= 160 && L <= 900 && lowB && h < .4 && !held) return BRT.PONT;
      if (wf >= .3) return L <= 64 && old && h < .6 ? BRT.ARCH : L > 200 ? BRT.VIA : BRT.BEAM;   // along a shore: a causeway on piers
      if (dep < 16) return L <= 48 && old && h < .6 ? BRT.ARCH : BRT.BEAM;   // a low deck over the land: a slab on posts
      if (L <= 48) return rust && c <= 2 && h < .5 ? BRT.COVER : old && h < .6 ? BRT.ARCH : BRT.BEAM;
      if (dep > 60 && L > 360 && c >= 2 && h < .45) return h < .25 ? BRT.SUSP : BRT.STAY;   // a wide deep gorge
      if (dep > 34 && L <= 400 && h < .62) return BRT.DECK;
      if ((old || rust) && dep < 80 && L < 800 && h < .6) return BRT.ARCH;
      return BRT.VIA;
    }
    // over water
    if (c <= 2 && L >= 160 && L <= 900 && lowB && h < .4 && !held) return BRT.PONT;
    if (L <= 64) return rust && c <= 2 && h < .55 ? BRT.COVER : old && h < .6 ? BRT.ARCH : BRT.BEAM;
    if (near && L <= 220 && (ind || rust || st === 'euro') && h < .45) return BRT.BASC;
    if (L <= 150) return old && h < .45 ? BRT.ARCH : ind || rust ? BRT.TRUSS : h < .5 ? BRT.TIED : BRT.BEAM;
    if (L <= 360) return ind || rust || st === 'euro' && h < .6 ? BRT.TRUSS : mod || st === 'asian' ? (h < .5 ? BRT.TIED : BRT.STAY) : h < .5 ? BRT.TRUSS : BRT.TIED;
    if (L <= 760) return c >= 3 || mod ? (h < .65 ? BRT.STAY : BRT.SUSP) : h < .6 ? BRT.SUSP : BRT.STAY;
    return BRT.SUSP;
  },
  // footpaths: the land as it is, a plank or rope bridge over water and over the gorges they cannot go round
  fprof(T, r) {
    if (r.hy) return r; const n = r.n, hy = r.hy = new Float32Array(n), br = r.br = new Uint8Array(n), gn = r.gn = new Float32Array(n), wl = r.wl = new Float32Array(n);
    for (let i = 0; i < n; i++) { const h = this.gnd(T, r.px[i], r.pz[i]); gn[i] = h; wl[i] = WL; if (h < WL - 1) { br[i] = 1; hy[i] = WL + 4; } else hy[i] = h; }
    const clo = this.close(hy, SP_WIN[5]); for (let i = 0; i < n; i++) if (clo[i] - hy[i] > 12) { br[i] = 1; hy[i] = clo[i]; }
    for (let i = 0; i < n; i++) if (br[i] === 1) { if (i > 0 && !br[i - 1]) br[i - 1] = 2; if (i + 1 < n && !br[i + 1]) br[i + 1] = 2; }
    for (let i = 0; i < n; i++) if (br[i]) br[i] = 1;
    if (T._rn) this.fx(T, r);
    this.runs(T, r);
    for (const sp of r.sp) if (sp.ty === BRT.ROPE) {   // the rope bridge sags between its two ends
      const a = Math.max(0, sp.i0), b = Math.min(n - 1, sp.i1), ya = hy[a], yb = hy[b], m = b - a, sag = Math.min(10, sp.L / 16);
      for (let i = a + 1; i < b; i++) { if (r.fh && r.fh[i]) continue; const f = (i - a) / m; hy[i] = Math.max(ya + (yb - ya) * f - sag * 4 * f * (1 - f), wl[i] + 3); }
    }
    return r;
  },
  // where footpath r crosses a road or a railway with less than FP_CLR between their heights, it crosses on it: held
  // at its height across its width and ramped back to the land within FP_RAMP. A footpath that passes over or under with room keeps its
  // own height; room is a deck over a line or a tunnel under one, never two lines on the ground
  // is line r on a deck / in a tunnel at its point f (a fraction of points)?
  over(r, f) { const i = Math.min(Math.floor(f), r.n - 2), t = f - i; return !!r.br && r.br[i] + (r.br[i + 1] - r.br[i]) * t >= .5; },
  bore(r, f) { const i = Math.min(Math.floor(f), r.n - 2), t = f - i; return r.tn ? r.tn[i] + (r.tn[i + 1] - r.tn[i]) * t >= .5 : !!(r.rtun && r.rtun[i] && r.rtun[i + 1]); },
  fx(T, r) {
    const N = T._rn, n = r.n, hy = r.hy, set = new Float32Array(n).fill(NaN);
    for (const o of Rail.cand(T, r.x0, r.z0, r.x1, r.z1, Roads.cand(T, N, r.x0, r.z0, r.x1, r.z1, []))) {
      if (o.cls === 5) continue; const c = []; Roads.cross(r, o, c); if (!c.length) continue;
      if (o.rail) Rail.prof(T, N, o); else this.prof(T, N, o);
      for (let q = 0; q < c.length; q += 3) {
        const fi = Xing.near(r, c[q + 1], c[q + 2]), i0 = Math.round(fi), fo = Xing.near(o, c[q + 1], c[q + 2]), yo = Xing.hy(o, fo);
        const lift = o.rail && Rail.fits(T) && hy[i0] - yo >= FP_CLR && hy[i0] - yo < Rail.gap(T) && this.over(r, fi) && !this.bore(o, fo) ? Rail.gap(T) : 0;   // (a footbridge a little low over a track is raised over the trains)
        if (!lift && Math.abs(hy[i0] - yo) >= FP_CLR && (yo > hy[i0] ? this.over(o, fo) || this.bore(r, fi) : this.over(r, fi) || this.bore(o, fo))) continue;
        const ta = Xing.tan(r, fi), tb = Xing.tan(o, Xing.near(o, c[q + 1], c[q + 2])), sn = Math.max(.3, Math.abs(ta[0] * tb[1] - ta[1] * tb[0])), k = Math.ceil(((o.rail ? RL_W : RD_CLS[o.ring ? 3 : o.cls].w) + 4) / sn / RD_STEP);
        const ia = Math.floor(fi), ib = Math.ceil(fi);
        for (let i = Math.max(0, ia - k); i <= Math.min(n - 1, ib + k); i++) set[i] = Xing.hy(o, Xing.near(o, r.px[i], r.pz[i])) + lift;
      }
    }
    for (let i = 0; i < n; i++) if (!isNaN(set[i])) { hy[i] = set[i]; (r.fh || (r.fh = new Uint8Array(n)))[i] = 1; }   // (fh: held, a rope bridge does not sag there)
    for (let i = 0; i < n; i++) if (isNaN(set[i])) {   // back to the footpath's own height, FP_RAMP a point
      let y = hy[i]; for (let j = Math.max(0, i - 8); j <= Math.min(n - 1, i + 8); j++) if (!isNaN(set[j])) { const m = Math.abs(i - j) * FP_RAMP; y = clamp(y, set[j] - m, set[j] + m); }
      hy[i] = y;
    }
  },
  // half the width of the deck of way r at point i + t
  half(r, i, t) { return r.sx ? r.w + Rail.dw(r, i, t) : r.w; },
  // ---- Terr.at: the land levelled to the nearest roads; the decks over the point listed in T.dk (Roads.apply) ----
  apply(T, x, z, bk, h) {
    // every road within reach is laid, the farthest first, so the nearest wins (at an interchange three or four roads meet: the main roads
    // and their ramps; laying only the nearest two left the third one's embankment or cutting out)
    const P = _apN; let m = 0, dk = null;
    for (let q = 0; q < bk.length; q += 2) {
      const r = bk[q], i = bk[q + 1], ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az, t0 = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), t = clamp(t0, 0, 1), ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.sqrt(ex * ex + ez * ez), s = d - Rail.sAt(r, i, x, z, T.gw);   // (a station hall: the widened bed is laid over the skirts of the roads beside it)
      let o = null; for (let k = 0; k < m; k++) if (P[k].r === r) { o = P[k]; break; }
      if (!o) { o = P[m] || (P[m] = {}); m++; o.r = r; o.s = o.a = 1e9; } if (d < o.a) o.a = d; if (s < o.s) { o.i = i; o.t = t; o.d = d; o.s = s; o.c = t0 < 0 && i === 0 || t0 > 1 && i === r.n - 2; }   // (c: beyond an end of the road, in its round end)
      // (more than half a step beyond an end of its segment a point is on the deck only where the deck goes on past that end: no ring of rails
      // round the first point of a span, no notch at a bend; never more than a step past it: no slab of deck on the road beyond the end of a span)
      if (s <= SP_M && r.br[i] + r.br[i + 1] && (r.br[i] + (r.br[i + 1] - r.br[i]) * t) >= .5 && r.sp && (t0 > -.5 || t0 > -1 && i > 0 && r.br[i - 1]) && (t0 < 1.5 || t0 < 2 && i + 2 < r.n && r.br[i + 2])) {   // over a bridge deck (or beside it, where its towers and cables stand)
        if (!dk) dk = []; let o = null; for (const e of dk) if (e.r === r) { o = e; break; }
        if (!o || d < o.d) { const l = d * (dx * (z - az) - dz * (x - ax) < 0 ? -1 : 1), y = r.hy[i] + (r.hy[i + 1] - r.hy[i]) * t; if (o) { o.y = y; o.i = i; o.t = t; o.l = l; o.d = d; } else dk.push({ r, i, t, l, d, y }); }
      }
    }
    if (dk) for (let q = dk.length - 1; q >= 0; q--) { const e = dk[q]; for (let k = 0; k < m; k++) if (P[k].r === e.r) { if (e.d > P[k].d + 1) dk.splice(q, 1); break; } }   // a deck only where it is the nearest part of its road: past the end of a span the land road is nearer (no seam a step higher)
    for (let a = 1; a < m; a++) { const e = P[a]; let b = a; while (b > 0 && P[b - 1].s < e.s) { P[b] = P[b - 1]; b--; } P[b] = e; }   // the farthest first
    // the bed of a railway keeps its cells under the round end of a road that ends at its kerb
    if (m > 1) for (let b = 0; b < m; b++) { const e = P[b]; if (!e.r.rail || e.d > (e.r.wd ? (e.r.ws ? Rail.wAt(e.r, e.i, x, z) : e.r.wd[e.i]) : e.r.w)) continue; for (let k = b + 1; k < m; k++) { const c = P[k]; if (!c.c || c.r.rail) continue; for (let j = k; j > b; j--) P[j] = P[j - 1]; P[b++] = c; } }
    // the bed of a road on the land keeps its cells under a footpath: the footpaths are laid first there
    if (m > 1) { let bed = false; for (let k = 0; k < m && !bed; k++) { const e = P[k], r = e.r; bed = r.cls !== 5 && !r.rail && e.d <= r.w && r.br[e.i] + (r.br[e.i + 1] - r.br[e.i]) * e.t < .5; }
      if (bed) for (let k = 1, b = 0; k < m; k++) { const c = P[k]; if (c.r.cls !== 5) continue; for (let j = k; j > b; j--) P[j] = P[j - 1]; P[b++] = c; } }
    for (let k = 0; k < m; k++) {
      const e = P[k]; let i = e.i, t = e.t;
      const br = e.r.br; if (!(br && (br[i] || br[i + 1] || i > 0 && br[i - 1] || i + 2 < e.r.n && br[i + 2]))) { const g = this.along(e.r, i, x, z); i = Math.min(Math.floor(g), e.r.n - 2); t = g - i; }   // (the height along the road: continuous across a bend; not next to a bridge, whose deck and its ends keep the nearest segment's)
      h = this.lay(T, x, z, e.r, i, t, e.d, h, e.i, e.r.sx ? e.a : e.d); e.r = null;   // (the width is that of the segment the distance was measured to)
    }
    if (T.tn && dk) { for (let q = dk.length - 1; q >= 0; q--) if (dk[q].r === T.tnr && Math.abs(dk[q].y - T.tn) < TN_SLAB) dk.splice(q, 1); if (!dk.length) dk = null; }
    if (T.tn && dk) { let lo = h + TN_SLAB; for (const e of dk) if (e.y < lo) lo = e.y; const room = Math.floor(lo - TN_SLAB - T.tn) - 2; if (room < TN_HS) T.tn = 0; else T.tnc = room; }   // a deck over a tunnel: both where the bore has room under the deck and the land (35_tunnel.js), else the deck
    const c = T._rn.lc; if (c && c.isl && (T.rd || dk || T.vg)) for (const s of c.isl) if ((x - s.x) * (x - s.x) + (z - s.z) * (z - s.z) < s.ri * s.ri) { T.rd = 0; T.rdg = 0; dk = null; if (T.gw >= VERGE_ISL_GW) T.vg = 0; break; }   // the island of a roundabout (no road and no deck across it, nor the verge of one)
    if (dk) for (let q = dk.length - 1; q >= 0; q--) { const e = dk[q]; if (e.r.cls === 5 && (T.rd && T.rd !== 5 && e.y - h < FP_CLR || dk.some(f => f !== e && f.r.cls !== 5 && f.d <= f.r.w + 1 && Math.abs(f.y - e.y) < FP_CLR))) dk.splice(q, 1); }   // a footpath that crosses on a road (Span.fx): the road carries it there, no planks over the asphalt
    if (dk) {
      const hw = e => this.half(e.r, e.i, e.t);   // (half the width of a deck: Span.cell)
      for (let q = dk.length - 1; q >= 0; q--) { const e = dk[q], w = hw(e); if (Math.floor(e.y) <= Math.floor(h) + 1) { if (e.d <= w + 2 && e.y > h) h = e.y; if (!T.rdg && e.d <= w) { T.rd = e.r.cls; T.rdl = e.l; T.rdt = (e.i + e.t) * RD_STEP; T.rdr = e.r; T.rdg = 1; } dk.splice(q, 1); } }   // the deck lies on the land here: an ordinary road, at the height of the deck (the land under a deck rises only half way)
      if (dk.length) {
        dk.sort((a, b) => a.y - b.y); T.dk = dk;
        for (const e of dk) { const w = hw(e); if (e.d <= w + 1) { T.rdb = Math.max(T.rdb, e.y); if (!T.rd && e.d <= w) { T.rd = e.r.cls; T.rdl = e.l; T.rdt = (e.i + e.t) * RD_STEP; T.rdr = e.r; } } }
      }
    }
    return h;
  },
  // Where along road r a point (x, z) by its segment i lies, as a point index with a fraction. The nearest point of the line
  // jumps from one segment to the next across the bisector on the inner side of a bend, and the height of a wide road that climbs jumps
  // with it, up to a cell and more: a step across the lanes no ramp can take. Instead each segment owns the strip between the bisectors
  // of its two ends (the joint at a bend, the normal at the ends of the road), and the fraction is where the point lies between them:
  // the line through the point that turns from the one bisector to the other, A + tD + s(nA + t(nB − nA)); t = 1 on a bisector is t = 0
  // of the next segment, so the height runs on without a jump.
  along(r, i, x, z) {
    const px = r.px, pz = r.pz, n = r.n, nrm = (k, o) => {   // the bisector at point k: the sum of the unit normals of the segments meeting there
      let ax = 0, az = 0; for (const j of [k - 1, k]) { if (j < 0 || j > n - 2) continue; const dx = px[j + 1] - px[j], dz = pz[j + 1] - pz[j], l = Math.hypot(dx, dz) || 1; ax -= dz / l; az += dx / l; }
      const l = Math.hypot(ax, az) || 1; o[0] = ax / l; o[1] = az / l; return o; };
    for (let it = 0; it < 3; it++) {
      const A = nrm(i, _bA), B = nrm(i + 1, _bB), dx = px[i + 1] - px[i], dz = pz[i + 1] - pz[i], qx = x - px[i], qz = z - pz[i], ex = B[0] - A[0], ez = B[1] - A[1];
      // cross(q − tD, nA + t·e) = 0:  a t² + b t + c = 0
      const a = -(dx * ez - dz * ex), b = (qx * ez - qz * ex) - (dx * A[1] - dz * A[0]), c = qx * A[1] - qz * A[0];
      let t;
      if (Math.abs(a) < 1e-9) t = Math.abs(b) < 1e-12 ? .5 : -c / b;
      else { const D = b * b - 4 * a * c; if (D < 0) t = ((qx * dx + qz * dz) / (dx * dx + dz * dz)); else { const s = Math.sqrt(D), t1 = (-b + s) / (2 * a), t2 = (-b - s) / (2 * a); t = Math.abs(t1 - .5) < Math.abs(t2 - .5) ? t1 : t2; } }
      if (t < 0 && i > 0 && it < 2) { i--; continue; } if (t > 1 && i < n - 2 && it < 2) { i++; continue; }
      return i + clamp(t, 0, 1);
    }
    return i + .5;
  },
  // iw: the segment distance d was measured to (Span.apply): the bed is as wide as that segment makes it, while the height runs
  // along the line by Span.along (i, t). dl: how far off the axis the point is, what the rails, the platform and the bore are drawn by: the
  // piece whose bed a point lies deepest in need not be the nearest one where the bed changes width (Rail.sAt), so the two are two numbers.
  lay(T, x, z, r, i, t, d, h, iw = i, dl = d) {
    const C = RD_CLS[r.cls], W = r.wd ? (r.ws ? Rail.wAt(r, iw, x, z) : r.wd[iw]) : C.w, w = 1 - sstep(W + 2, W + 2 + C.sk, d); if (w <= 0) return h;   // wd: a railway is wider at its platforms
    const hr = r.hy[i] + (r.hy[i + 1] - r.hy[i]) * t, bf = r.br[i] + (r.br[i + 1] - r.br[i]) * t;
    if (r.tn && r.tn[i] + (r.tn[i + 1] - r.tn[i]) * t >= .5) {   // a tunnel: the mountain stays as it is, the bore is carved by Land.gen (35_tunnel.js)
      if (d <= Math.max(C.w + TN_M, (T.q || 0) >= 16 ? T.q * .6 : 0)) { T.tn = hr; T.tnl = d * ((r.px[i + 1] - r.px[i]) * (z - r.pz[i]) - (r.pz[i + 1] - r.pz[i]) * (x - r.px[i]) < 0 ? -1 : 1); T.tnt = (i + t) * RD_STEP; T.tnr = r; }
      return h;
    }
    if (r.rtun && r.rtun[i] && r.rtun[i + 1]) {   // a railway tunnel: the land stays, Land.gen bores it (35_track.js)
      const rw = Math.max((r.ln ? Rail.lmax(r, (i + t) * RD_STEP) : 0) + RL_W + Rail.sw(r, i, t) + 1.5, (T.q || 0) >= 16 ? T.q * .6 : 0);
      if (d <= rw) { T.rtn = hr; T.rtl = dl * ((r.px[i + 1] - r.px[i]) * (z - r.pz[i]) - (r.pz[i + 1] - r.pz[i]) * (x - r.px[i]) < 0 ? -1 : 1); T.rtt = (i + t) * RD_STEP; T.rtr = r; }
      return h;
    }
    if (r.rail && d <= (r.ln ? Rail.lmax(r, (i + t) * RD_STEP) : 0) + RL_W && bf < .5) { T.rrl = dl * ((r.px[i + 1] - r.px[i]) * (z - r.pz[i]) - (r.pz[i + 1] - r.pz[i]) * (x - r.px[i]) < 0 ? -1 : 1); T.rrr = r; }   // the rails, also where a road crosses them (Land.gen)
    if (bf >= .5) {   // a bridge: the land under it stays (it rises to the road at the two ends; a bump that would reach the deck is cut under it)
      // (the first half of the step from the land onto the deck is road on the land, the abutment: no strip without road or deck between them)
      if (hr > h) return bf < 1 ? h + (hr - h) * w * (1 - bf) : h;
      if (C.foot && T.rdg && T.rd !== 5 && T.rdr !== r) return h;   // the deck of a footbridge never cuts a way that lies on the ground
      if (T.rdg && T.rdr !== r && h - hr < 2.5) return h;   // another road on the ground at the deck's level: the deck lies on it, no step cut under it
      if (T.lk && Math.abs(h - hr) < 2.5) return h;
      return d <= (r.sx ? Math.max(W, r.w + Rail.dw(r, i, t)) : C.w) + 2 && h > hr - 3 ? hr - 3 : h;
    }
    if (C.foot) { if (d <= C.w && !(T.rd && T.rd !== 5)) { T.rd = 5; T.rdl = d; T.rdt = (i + t) * RD_STEP; T.rdr = r; T.rdg = 1; T.rk = 0; } return h; }
    h = Eco.on(T) ? Eco.face(T, x, z, h, hr, w) : h + (hr - h) * w;
    // a way never stands in water: the inner half of its skirt is a bank at least a cell over the water of its place
    if (w > .5 && d > W && h < T.wl + 1) h = T.wl + 1;
    if (w > .4) T.rdo = 1;
    if (d > W && w >= .999) T.vg = r.cls;   // the verge: the level strip beside the bed (Eco.work)
    if (w > .5) { T.pool = 0; T.rk = 0; T.sand = 0; if (w > T.flat) T.flat = Math.min(w, .99); T.lf = 0; T.lq = 0; T.cl = 0; }
    if (d <= W) { T.rd = r.cls; T.rdl = dl * ((r.px[i + 1] - r.px[i]) * (z - r.pz[i]) - (r.pz[i + 1] - r.pz[i]) * (x - r.px[i]) < 0 ? -1 : 1); T.rdt = (i + t) * RD_STEP; T.rdr = r; T.rdg = 1; }
    return h;
  },
  // ---- the blocks ----
  pal(L) {
    if (L._spP) return L._spP; const b = (m, c) => L.bid(m, c), B = L.B;
    const stone = { euro: '#9c968c', medit: '#cdb48c', asian: '#8d918a', adobe: '#c49a6c', rustic: '#8a8378', nordic: '#7e7a74', brick: '#9a5a3e', modern: '#b5b2aa', tropic: '#a89a84' };
    const P = L._spP = { L, conc: b(MAT.concrete, '#b9b6ae'), conc2: b(MAT.concrete, '#a19e96'), dark: b(MAT.concrete, '#6d6b66'), wood: b(MAT.wood, '#a47b52'), wood2: b(MAT.wood, '#6e4a2e'),
      rope: b(MAT.fabric, '#c8a670'), float: b(MAT.metal, '#4c5560'), cable: b(MAT.metal, '#d6d8dc'), cwall: b(MAT.wood, '#8e3b2e'), croof: b(MAT.roof, '#4a3a30'), win: b(MAT.glass, '#9fc7dc'),
      white: b(MAT.plain, '#ecebe6'), rail: b(MAT.metal, '#9aa0a8'), roofB: b(MAT.roof, '#3f5a6a'), glow: B.glow, metal: B.metal, asph: B.asph, line: B.line, curb: B.curb, dirt: B.dirt, stone: {}, steel: {}, tower: {} };
    for (const k in stone) P.stone[k] = b(MAT.stone, stone[k]);
    const steel = { euro: '#4f6f52', nordic: '#4f6f52', brick: '#a8432f', rustic: '#3b3f44', modern: '#e6e4de', asian: '#c0392b', medit: '#d8d2c4', adobe: '#8a5a3c', tropic: '#2f6f8a' };
    for (const k in steel) P.steel[k] = b(MAT.metal, steel[k]);
    const tower = { euro: '#8d8a84', nordic: '#6f6b66', brick: '#a8432f', rustic: '#7a7570', modern: '#d2cfc8', asian: '#c0392b', medit: '#d6cdb8', adobe: '#b88a5c', tropic: '#e6e2d8' };
    for (const k in tower) P.tower[k] = b(MAT.concrete, tower[k]);
    return P;
  },
  // every deck over the cells of a column (Land.gen, the "made" phase)
  draw(L, X0, Z0, put) {
    const P = this.pal(L);
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
      const q = (k + 1) * 18 + i + 1, D = _dk[q]; if (!D) continue;
      const rg = _rg[q] ? _rd[q] || 1 : 0;   // (the class of the road on the ground: the height of its clear way, Span.way)
      for (const e of D) { const c = !e.r.rail ? this.ramp(q, e) : -1; this.cell(P, put, X0 + i, Z0 + k, _hs[q], _wl[q], e, rg, D, c, !e.r.rail && Eco.snowy(L.T, X0 + i, Z0 + k, _bi[q])); }
    }
  },
  // the deck of a road is a ramp of shaped blocks as the road on the land is: the corners of the cell are the heights of the
  // same deck in this cell and the next ones along x, z and both (as Land.gen takes them for a road on the ground). Where the next cell has
  // no part of this deck (its edge, the end of the bridge) the plane through the three others gives it; a corner more than half a cell off
  // is another level and is held level. Returns the code of the shaped block (0: a whole cell) and leaves its cell in Shape.y
  ramp(q, e) {
    const h = _spH, y0 = e.y, at = j => { const N = _dk[q + j]; if (N) for (const o of N) if (o.r === e.r && Math.abs(o.y - y0) <= .5) return o.y; return null; };
    let a = at(1), b = at(18), c = at(19);
    if (a === null) a = b !== null && c !== null ? c - b + y0 : y0;
    if (b === null) b = c !== null ? c - a + y0 : y0;
    if (c === null) c = a + b - y0;
    if (Math.abs(c - y0) > .5) c = y0;
    h[19] = y0; h[20] = a; h[37] = b; h[38] = c;
    return Shape.fit(h, 19);
  },
  // rg: another road lies on the ground of this column: nothing that stands on the ground (a pier, a tower, a post) blocks it, a bus passes
  // under (a tall pier keeps its part high over the road, a short one is left out); D: every deck over the column: where another deck or a
  // road on the land is at this deck's level (two roads meet), there is no rail, kerb beam or lamp across it
  // the clear ways of the other ways in the column of deck e: the heights [from, to) in pairs, or null. Over the carriageway
  // of every other deck, and of the road on the ground (rg: its class), the room a vehicle of that way takes: SP_WAY over a road, the
  // bore of a tunnel over a railway, SP_WALK over a footpath
  way(T, e, D, rg, g) {
    let B = null;
    if (D && D.length > 1) for (const o of D) { const r = o.r; if (o === e || r === e.r) continue; const w = r.cls === 5 ? RD_CLS[5].fb || SP_FOOT : r.rail ? r.w + Rail.dw(r, o.i, o.t) : RD_CLS[r.cls].w; if (o.d > w) continue; const y = Math.floor(o.y); (B || (B = [])).push(y, y + (r.rail ? Rail.clr(T) : r.cls === 5 ? SP_WALK : SP_WAY)); }
    if (rg) (B || (B = [])).push(g, g + (rg === 7 ? Rail.clr(T) : rg === 5 ? SP_WALK : SP_WAY));
    return B;
  },
  // sn: the column is in a land of snow. The snow of a road is the road's, whoever laid it (docs/ARCHITECTURE.md
  // "The cover of a way is the way's"): the surface of the deck lies under the cell of snow the road on the land lies under (Land.gen),
  // a whole cell on a level deck, and on a deck that climbs a shaped block of snow over a whole cell of the surface, as on a ramp of the
  // land (nothing shaped on a shaped block). Not under the roof of a covered bridge: snow falls from the sky
  cell(P, put, x, z, g, wl, e, rg, D, sc = -1, sn = false) {
    const r = e.r, si = r.spi[e.i] >= 0 ? r.spi[e.i] : r.spi[Math.min(r.n - 1, e.i + 1)], sp = r.sp[si]; if (!sp) return;
    const cls = r.cls, C = RD_CLS[cls], w = cls === 5 ? C.fb || SP_FOOT : r.rail ? r.w + (sp.sx || Rail.dw(r, e.i, e.t)) : C.w, al = Math.abs(e.l), y = sc >= 0 ? Shape.y : Math.floor(e.y), t = (e.i + e.t) * RD_STEP, a = t - (sp.i0 - .5) * RD_STEP, Ls = sp.L, fb = Math.max(1, g - 2), st = sp.st || 'modern';
    if (y <= g) return;
    if (rg || D && D.length > 1) {   // nothing of this bridge in the clear way of another way of the column: its own slab alone stays
      const B = this.way(P.L.T, e, D, rg, g); if (B) { const p0 = put, y0 = y - 4, y1 = y + (sc > 0 ? 1 : 0) + (sn && al <= w && sp.ty !== BRT.COVER ? 1 : 0); put = (X, Y, Z, id) => { if (Y < y0 || Y >= y1) for (let q = 0; q < B.length; q += 2) if (Y >= B[q] && Y < B[q + 1]) return; p0(X, Y, Z, id); }; }
    }
    // the deck of another road under this one counts as a road on the ground does, at its own height
    let gl = g, low = rg; if (D && D.length > 1) for (const o of D) if (o.r !== r && o.y < e.y - 6 && o.d <= o.r.w + 2 && o.y > gl) { gl = Math.floor(o.y); low = o.r.rail ? 7 : 1; }
    const col = (y0, y1, id) => { if (low && y0 <= gl + 1) { if (y1 - gl < 40) return; y0 = gl + (low === 7 && Rail.fits(P.L.T) ? RL_CLR : SP_WAY); } for (let Y = Math.max(1, y0); Y < Math.min(LSY, y1); Y++) put(x, Y, z, id); };
    const meet = rg && g >= y - 4 || D && D.some(o => o !== e && o.d <= o.r.w && Math.abs(o.y - e.y) < 4);
    const wood = cls === 1 || cls === 5, ty = sp.ty, deckIn = al <= w, edge = al > w && al <= w + 1 && !meet, put0 = put;
    const snow = sn && deckIn && ty !== BRT.COVER;
    if ((sc > 0 || snow) && deckIn) { const p0 = put, S = P.L.B.snow; let f = 1; put = (X, Y, Z, id) => { p0(X, Y, Z, id); if (f && Y === y - 1) { f = 0; if (!snow) p0(X, y, Z, Shape.id(P.L, id, sc)); else if (sc > 0) { p0(X, y, Z, id); p0(X, y + 1, Z, Shape.id(P.L, S, sc)); } else p0(X, y, Z, S); } }; }   // the deck's own top, sloped, on its surface (Span.ramp), and its snow
    const mark = cls !== 5 && !r.rail && typeof Mark !== 'undefined' && Mark.on(P.L.T);
    const surf = r.rail ? () => { const k = Rail.surf(r, e.l, t, x, z), Q = Rail.pal(P.L); return k === 1 ? Q.slp : k === 4 ? Q.bal2 : Q.bal; } : () => { const k = mark ? Mark.at(P.L.T, x, z, r, e.i + e.t, e.l, e.y) : Roads.surf(cls, e.l, t, x, z, sc >= 0 && cls !== 5 ? Roads.px(r, t) : 0); return k === 0 ? P.asph : k === 1 ? P.line : k === 2 ? P.curb : wood ? P.wood : P.dirt; };
    if (r.rail && deckIn && (r.ln ? Rail.onRail(r, e.l, t) : Math.abs(al - RL_RAIL) < .5) && !(sp.nav && sp.ty === BRT.BASC && a >= SEAWAY.tw && a <= Ls - SEAWAY.tw && Seaway.pose(sp.nav, typeof Farm !== 'undefined' ? Farm.T : 0))) put(x, y, z, Rail.pal(P.L).rail);   // the rails on a railway bridge (not in the air over a leaf that is up)
    const lamp = () => { if (cls >= 2 && edge && ((t + 24) % 64) < 1 && (e.l > 0) === ((Math.floor(t / 64) & 1) === 1)) { col(y, y + 10, P.metal); put(x, y + 10, z, P.glow); } };
    const rail = id => { if (edge) { put(x, y - 1, z, id); put(x, y - 2, z, id); for (let k = 0; k < SP_RAIL - 2; k++) put(x, y + k, z, id); if (((t % 4) + 4) % 4 < 1) put(x, y + SP_RAIL - 2, z, P.rail); put(x, y + SP_RAIL - 1, z, P.rail); } };   // a parapet, posts and a top rail
    switch (ty) {
      case BRT.BEAM: case BRT.PONT: case BRT.BASC: {
        const gm = wood ? P.wood2 : P.conc;
        if (ty === BRT.BASC && sp.nav) { this.basc(P, put, put0, col, x, y, z, a, al, w, Ls, sp, st, fb, surf, edge, deckIn, rail); return; }
        if (ty === BRT.PONT) {   // floats on the water, a trestle where the deck is still high near the banks
          if (deckIn) { put(x, y - 1, z, cls === 1 ? P.wood : surf()); put(x, y - 2, z, P.wood2); if (y - 2 <= wl + 3) { if (a % 14 < 10) col(wl - 2, y - 2, P.float); } else if (a % 16 < 2 && (al < 1 || al > w - 2)) col(fb, y - 2, P.wood2); }
          else if (edge) { put(x, y - 1, z, P.wood2); if (a % 4 < 1) col(y, y + SP_RAIL - 1, P.metal); put(x, y + SP_RAIL - 1, z, P.rail); }
          return;
        }
        if (deckIn) { put(x, y - 1, z, surf()); put(x, y - 2, z, gm); if (!wood && al <= w - 1) put(x, y - 3, z, gm); }
        else if (edge) { if (wood) { put(x, y - 1, z, P.wood2); put(x, y - 2, z, P.wood2); if (a % 4 < 1) col(y, y + SP_RAIL - 1, P.wood2); put(x, y + SP_RAIL - 1, z, P.wood2); } else rail(P.conc); }
        if (ty === BRT.BASC) {   // two leaves over the middle, a tower house at each pivot with a gate across the road
          const m0 = Ls / 2 - sp.Lm / 2, m1 = Ls / 2 + sp.Lm / 2, tw = (a >= m0 - 10 && a < m0) || (a > m1 && a <= m1 + 10), ac = a < Ls / 2 ? m0 - 5 : m1 + 5;
          if (deckIn && Math.abs(a - Ls / 2) < .6) put(x, y - 1, z, P.metal);
          if (edge && a >= m0 && a <= m1) { put(x, y, z, P.steel[st] || P.metal); put(x, y + 1, z, P.steel[st] || P.metal); }
          if (tw) {
            const ts = P.stone[st] || P.conc2;
            if (al > w + 1 && al <= w + 8) { col(fb, y + 24, ts); if (Math.abs(a - ac) < 2 && al > w + 7) for (const yy of [y + 7, y + 8, y + 15, y + 16]) put(x, yy, z, P.win); const hr = Math.min(5.5 - Math.abs(a - ac), 4 - Math.abs(al - (w + 4.5))); if (hr > 0) col(y + 24, y + 24 + Math.round(hr * 1.6) + 1, P.roofB); }
            if (al <= w + 1 && Math.abs(a - ac) < 3) col(y + 19, y + 24, ts);   // the gate over the road
            if (al <= w) col(fb, y - 3, P.conc2);   // the counterweight pit
          } else if (a > 8 && a < Ls - 8 && (a + 16) % 32 < 3 && al <= w - 2) col(fb, y - 3, P.conc2);
          lamp(); return;
        }
        // piers: posts under a wooden deck, a wall under a road, columns under a motorway
        const Pp = wood ? 16 : cls >= 3 ? 64 : 48;
        if (sp.nav ? a < 4 || a > Ls - 4 : a > 6 && a < Ls - 6 && (a + Pp / 2) % Pp < (wood ? 2 : 4) && !(r.fo && r.fo[e.i] && Ls < 160)) {   // (over a sea lane: a pier at each end, none in the water the ships use)
          if (wood) { if (al < 1 || (al > w - 2 && al <= w)) col(fb, y - 2, P.wood2); }
          else if (cls <= 2 || r.ramp) { if (al <= w - 2) col(fb, y - 3, P.conc2); }
          else { if (al <= w - 1 && al % 12 < 3) col(fb, y - 4, P.conc2); if (al <= w) put(x, y - 4, z, P.conc); }
        }
        lamp(); return;
      }
      case BRT.ARCH: {   // masonry arches in tiers, narrower and lower the deeper they go
        const sm = P.stone[st] || P.stone.euro; if (al > w + 1) return;
        if (deckIn) put(x, y - 1, z, surf()); else { put(x, y - 1, z, sm); put(x, y, z, sm); if (Math.floor(a) % 4 < 2) put(x, y + 1, z, sm); }
        const Pa = sp.P, pl = Math.max(4, Math.round(Pa * .2)), f = (((a % Pa) + Pa) % Pa) - Pa / 2, ho = (Pa - pl) / 2, Ht = Math.max(ho * 2.4, 18);
        for (let Y = fb; Y <= y - 2; Y++) {
          if (low && Y < gl + 18 && y - 2 - gl >= 12) continue;   // (a road under the arches passes through the masonry, a gate a bus fits)
          const dd = y - 2 - Y, tier = Math.floor(dd / Ht), yy = dd - tier * Ht, hoT = ho - tier * 1.5;
          const open = hoT > 2 && Math.abs(f) < hoT && yy > 2 && (yy - 2) > hoT * (1 - Math.sqrt(Math.max(0, 1 - (f / hoT) * (f / hoT))));
          if (!open) put(x, Y, z, sm);
        }
        return;
      }
      case BRT.VIA: {   // slender piers that widen to the ground, a haunched box girder, a hammerhead on each pier
        const Pp = sp.P, f = (((a % Pp) + Pp) % Pp) - Pp / 2;
        if (deckIn) { put(x, y - 1, z, surf()); put(x, y - 2, z, P.conc); if (al <= w - 2) { const gd = 2 + Math.floor(5 * Math.pow(Math.max(0, 1 - Math.abs(f) / (Pp * .35)), 2)); col(y - 2 - gd, y - 2, P.conc); } }
        else rail(P.conc);
        if (Math.abs(f) < 3.5 && a > 6 && a < Ls - 6) { if (al <= w - 1) col(y - 6, y - 3, P.conc2); if (!(low && y - gl < 40)) for (let Y = low ? gl + 18 : fb; Y < y - 5; Y++) if (al <= w * .32 + (y - Y) * .05) put(x, Y, z, P.conc2); }   // (as col does, a road passes under)
        lamp(); return;
      }
      case BRT.DECK: {   // one arch from wall to wall of the gorge, posts from the arch to the deck
        const ya0 = sp.ys + (sp.yd - 6 - sp.ys) * (1 - Math.pow(2 * a / Ls - 1, 2)), ya = sp.cap ? Math.min(ya0, y - 7) : ya0, rib = al >= w - 5 && al <= w - 1;
        if (deckIn) { put(x, y - 1, z, surf()); put(x, y - 2, z, P.conc); put(x, y - 3, z, P.conc); } else rail(P.conc);
        if (al <= w - 1) {
          if (rib || a % 24 < 2) col(Math.floor(ya) - (rib ? 4 : 2), Math.floor(ya) + 1, P.conc);
          if (rib && a % 16 < 2) col(Math.floor(ya) + 1, y - 3, P.conc2);
          if (Math.floor(ya) - 4 <= g + 2) col(fb, Math.floor(ya) - 3, P.conc2);   // the feet on the rock
        }
        lamp(); return;
      }
      case BRT.TRUSS: {   // through trusses (Warren, the longer ones with a curved top chord), stone piers between them
        const ns = sp.ns, Lq = Ls / ns, f = a - Math.floor(a / Lq) * Lq, H = Math.round(sp.H + (sp.H > 20 ? 6 * Math.sin(Math.PI * f / Lq) : 0)), Pn = 12, sm = P.steel[st] || P.steel.rustic;
        if (deckIn) { put(x, y - 1, z, surf()); put(x, y - 2, z, P.conc); if (al % 4 < 1) put(x, y - 3, z, sm); }
        if (al > w && al <= w + 1.5) {
          col(y - 2, y + 1, sm); col(y + H - 1, y + H + 1, sm);
          if (f % Pn < 1.2 || f < 2 || f > Lq - 2) col(y, y + H, sm);
          const p = Math.floor(f / Pn), ff = f - p * Pn, yd = y + H * (p % 2 ? ff / Pn : 1 - ff / Pn); col(Math.floor(yd - .8), Math.floor(yd + 1.2), sm);
        }
        if (al <= w && f % (2 * Pn) < 1.5) put(x, y + H, z, sm);
        if ((f < 3 || f > Lq - 3) && (sp.nav || a > 3 && a < Ls - 3) && al <= w + 2) col(fb, y - 2, P.stone[st] || P.conc2);
        return;
      }
      case BRT.TIED: {   // a bowstring arch over each part, hangers down to the tie under the deck edge
        const ns = sp.ns, Lq = Ls / ns, f = a - Math.floor(a / Lq) * Lq, R = sp.R, ya = u => y + R * (1 - Math.pow(2 * u / Lq - 1, 2)), sm = P.steel[st] || P.white;
        if (deckIn) { put(x, y - 1, z, surf()); put(x, y - 2, z, P.conc); }
        if (al > w && al <= w + 2) {
          col(y - 2, y + 1, sm); const p = ya(f - .5), q = ya(f + .5); col(Math.floor(Math.min(p, q)) - 1, Math.floor(Math.max(p, q)) + 1, sm);
          if (f % 6 < 1 && al <= w + 1) col(y, Math.floor(ya(f)), P.cable);
        }
        if (al <= w && f % 24 < 2 && ya(f) > y + 20) col(Math.floor(ya(f)) - 1, Math.floor(ya(f)) + 1, sm);
        if ((f < 3 || f > Lq - 3) && (sp.nav || a > 3 && a < Ls - 3) && al <= w + 2) col(fb, y - 2, P.conc2);
        lamp(); return;
      }
      case BRT.SUSP: {   // two towers, the main cables in parabolas over the main span and down to the anchorages, hangers every 4 cells
        const a0 = sp.a0, a1 = sp.a1, Yt = sp.yt, tw = P.tower[st] || P.tower.modern, cy = u => u < a0 ? y + 3 + (Yt - y - 3) * Math.pow(Math.max(0, u) / a0, 1.4) : u > a1 ? y + 3 + (Yt - y - 3) * Math.pow(Math.max(0, Ls - u) / (Ls - a1), 1.4) : y + 4 + (Yt - y - 4) * Math.pow(2 * (u - a0) / (a1 - a0) - 1, 2);
        if (deckIn) { put(x, y - 1, z, surf()); put(x, y - 2, z, P.conc); if (al >= w - 1) col(y - 4, y - 2, P.dark); } else if (edge) rail(P.dark);
        const twr = Math.abs(a - a0) < 3 || Math.abs(a - a1) < 3;
        if (twr && al > w + 1 && al <= w + 4) col(fb, Yt + 2, tw);
        if (twr && al <= w + 4) { col(y - 6, y - 2, tw); col(Yt - 3, Yt + 1, tw); if (Yt - y > 46) col(Math.floor(y + (Yt - y) * .55), Math.floor(y + (Yt - y) * .55) + 3, tw); }
        if (al > w + 1.5 && al <= w + 2.5 && !twr) { const p = cy(a - .5), q = cy(a + .5); col(Math.floor(Math.min(p, q)), Math.floor(Math.max(p, q)) + 1, P.cable); if (a % 4 < 1) col(y, Math.floor(cy(a)), P.cable); }
        if ((a < 6 || a > Ls - 6) && al > w + 1 && al <= w + 4) col(fb, y + 5, P.conc2);   // the anchorages
        lamp(); return;
      }
      case BRT.STAY: {   // one or two pylons, the stays fanning down to the deck edges every 8 cells
        const Yt = sp.yt, tw = P.tower[st] || P.tower.modern;
        if (deckIn) { put(x, y - 1, z, surf()); put(x, y - 2, z, P.conc); put(x, y - 3, z, P.conc); } else if (edge) rail(P.conc);
        for (const ap of sp.py) {
          const af = Math.abs(a - ap);
          if (af < 2.5) { if (al > w + 1 && al <= w + 4) col(fb, Yt + 1, tw); if (al <= w + 4) { col(y - 6, y - 2, tw); col(Yt - 3, Yt + 1, tw); } continue; }
          if (al > w + 1.5 && al <= w + 2.5) {
            const K = Math.floor(sp.fan / 8), dy = (Yt - 4 - (y + 22)) / Math.max(1, K);
            for (let k = 1; k <= K; k++) { const dk = 8 * k + 2; if (af > dk) continue; const Yk = Yt - 4 - (k - 1) * dy, c = u => y + (Yk - y) * (1 - u / dk), p = c(af - .5), q = c(af + .5); col(Math.floor(Math.min(p, q)), Math.floor(Math.max(p, q)) + 1, P.cable); }
          }
        }
        lamp(); return;
      }
      case BRT.COVER: {   // a timber deck under walls with windows and a gabled roof
        if (deckIn) { put(x, y - 1, z, P.wood); put(x, y - 2, z, P.wood2); }
        if (edge) { put(x, y - 1, z, P.wood2); for (let Y = y; Y < y + 18; Y++) if (!(a % 10 >= 3 && a % 10 < 7 && Y >= y + 5 && Y < y + 10)) put(x, Y, z, P.cwall); }   // a bus (3.2 m) passes under the roof
        if (al <= w + 2) { const yr = y + 18 + Math.floor((w + 2 - al) * .55); put(x, yr, z, P.croof); if (a < 1 || a > Ls - 1) col(y + 18, yr, P.cwall); }
        if (a > 4 && a < Ls - 4 && a % 32 < 2 && al <= w) col(fb, y - 2, P.stone[st] || P.conc2);
        return;
      }
      case BRT.ROPE: {   // planks with gaps, rope hand lines, posts at the ends
        if (deckIn) { if (hash2(x, z, 515) > .1) put(x, y - 1, z, P.wood); }
        else if (al <= w + 1.5) { put(x, y + SP_RAIL - 1, z, P.rope); if (a % 3 < 1) col(y - 1, y + SP_RAIL - 1, P.rope); if (a < 2 || a > Ls - 2) col(fb, y + 4, P.wood2); }
        return;
      }
    }
  },
  // A bascule span over a sea lane (38_seaway.js), one column of it. A pier at each end, SEAWAY.tw along the road and solid down to the
  // bed, with a keeper's tower house beside the road on either side and a gate over it; between the piers two leaves of steel, each
  // turning on the edge of its pier. Level, they are the road (its asphalt, its lines, a rail along each edge). Risen (pose q of
  // SEAWAY.steps, the same for every column of the span: Seaway.pose from the hour the column is made for), a leaf is the line from its
  // pivot at the angle of the pose, drawn column by column: over the cell u cells from the pivot it stands u·tan high and 1 / cos thick,
  // the road side up; beyond its tip the water is open from the bed to the sky
  basc(P, put, put0, col, x, y, z, a, al, w, Ls, sp, st, fb, surf, edge, deckIn, rail) {
    const N = SEAWAY, tw = N.tw, sm = P.steel[st] || P.metal, ts = P.stone[st] || P.conc2;
    if (a < tw || a > Ls - tw) {
      const ac = a < tw ? tw / 2 : Ls - tw / 2;
      if (deckIn) { for (let Y = Math.max(1, fb); Y < y - 1; Y++) put0(x, Y, z, P.conc2); put(x, y - 1, z, surf()); }
      else if (al <= w + 1) { for (let Y = Math.max(1, fb); Y < y + SP_RAIL; Y++) put0(x, Y, z, ts); }
      else if (al <= w + 8) {
        col(fb, y + 24, ts); if (Math.abs(a - ac) < 2 && al > w + 7) for (const yy of [y + 7, y + 8, y + 15, y + 16]) put0(x, yy, z, P.win);
        const hr = Math.min(tw / 2 - .5 - Math.abs(a - ac), 4 - Math.abs(al - (w + 4.5))); if (hr > 0) col(y + 24, y + 24 + Math.round(hr * 1.6) + 1, P.roofB);
      }
      if (al <= w + 1 && Math.abs(a - ac) < 2) col(y + 19, y + 24, ts);   // the gate over the road (a bus is 13 cells)
      return;
    }
    if (al > w + 1) return;
    const q = Seaway.pose(sp.nav, typeof Farm !== 'undefined' ? Farm.T : 0);
    if (!q) {
      if (deckIn) { put(x, y - 1, z, Math.abs(a - Ls / 2) < .6 ? P.metal : surf()); put0(x, y - 2, z, sm); if (al <= w - 1) put0(x, y - 3, z, sm); }
      else if (edge) rail(sm);
      return;
    }
    const th = N.ang * q / N.steps, cs = Math.cos(th), tn = Math.tan(th), Lm = Ls / 2 - tw, u = a < Ls / 2 ? a - tw : Ls - tw - a;
    if (u > Lm * cs) return;
    const yb = Math.floor(y - 3 + u * tn), ht = Math.ceil((deckIn ? 3 : 5) / cs + tn);
    for (let Y = Math.max(1, yb); Y < Math.min(LSY, yb + ht); Y++) put0(x, Y, z, deckIn && Y >= yb + ht - Math.ceil(1 / cs) ? P.asph : sm);
  },
  // the decks near (x, z) in a radius: [{ r, sp, x, z, y }] for the tests and the screenshots
  find(T, x, z, R, ty) {
    const out = []; for (const r of Roads.list(T, x - R, z - R, x + R, z + R, 1).concat(Roads.paths(T, x - R, z - R, x + R, z + R))) { if (r.cls === 5) this.fprof(T, r); if (!r.sp) continue; for (const sp of r.sp) { if (ty != null && sp.ty !== ty) continue; const m = (sp.i0 + sp.i1) >> 1; if (Math.abs(r.px[m] - x) < R && Math.abs(r.pz[m] - z) < R) out.push({ r, sp, x: r.px[m], z: r.pz[m], y: r.hy[m], ty: sp.ty, name: BRT_NAME[sp.ty] }); } }
    return out;
  },
};

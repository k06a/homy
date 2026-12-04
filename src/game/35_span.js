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
const SPD_GW = 77;   // worlds since this GENV.gw: the deck of a bridge is a ramp of shaped blocks, no steps (Span.ramp), its markings pixel lines
const DKSNOW_GW = 112;   // worlds since this GENV.gw: in a land of snow the deck of a bridge lies under the same cell of snow as the road on the land (Span.cell); before it every deck was bare
const SPW_GW = 81;   // worlds since this GENV.gw: a road is as wide as the segment a point is nearest to makes it, whichever segment gives it its height (Span.lay iw)
const SPB_GW = 77, SPB_M = 8, _bA = [0, 0], _bB = [0, 0];   // worlds since this GENV.gw: the height along a road is continuous across its bends (Span.along);
// two roads side by side take one profile while the gap between their asphalts is under SPB_M cells (Span.sib), not only where they overlap
// FP_X_GW: worlds since it give a footpath that meets a road or a railway at nearly its height a crossing on it (Span.fx): FP_CLR the room
// a walker needs under a deck (cells, with the deck), FP_RAMP how much a footpath climbs per point (16 cells) back to its own height
const FP_X_GW = 71, FP_CLR = 16, FP_RAMP = 8;
// FP_BED_GW: the bed of a road keeps its cells under a footpath. Span.apply lays the ways at a point the farthest first, by how deep
// the point lies inside each bed, so on the outer 6 cells of a carriageway a footpath that runs along there was the last to lay:
// its planks over a gorge, 8 cells under the embankment of the road that crossed the same gorge beside it, cut the side of the
// carriageway away for 30 cells (seed 1622755537 at 539,1253: the reach critic's way.edge, a side of the car 9 cells in the air).
// Where the point lies in the bed of a road that is on the land there, the footpaths are laid before the roads
const FP_BED_GW = 109;
// TN_GORGE_GW: a gorge is closed over only in the land a road follows. Span.free bridges a gorge at the height of its rims (Span.close),
// and it looked for gorges in the bare land even where a tunnel had taken the ridge off: a notch between two summits, 200 cells
// over the tunnel, held the road up at the summits' height, and the slope of the class spread that into a tent over the whole
// line: a highway climbed at its limit from one city to a viaduct 120 cells over a valley and came down at its limit, too late for
// the next city (seed 880612074: 22 grade faults of one road, 1 in 4.5 at its end; the land along it lies at 88 to 126).
//   · the gorges are those of the land the road follows (Tunnel.open), and under a ridge that is taken off nothing is a gorge;
//   · a ridge stands between places a road can stand on (Tunnel.open, feet): beyond its two ends the land of a road is the land
//     at its ends, and a rift a single sample wide is spanned by a deck, it is no valley to come out of a tunnel into;
//   · a gorge is at the height of its bridge before the cuttings are made, so no road sags towards the floor of a gorge it bridges
//   · a road in its tunnel passes under another with no junction as soon as a storey lies between their free profiles (Xplan.base)
// tools/tnridge.test.mjs
const TN_GORGE_GW = 109;
// XS_REACH_GW: a crossing is held where its two roads can be. The levels of a crossing came from the land at it and from a held
// point of a road within the reach of one storey (Xing.npin: 17 points for a track). A village 92 cells over the valley whose track
// meets a motorway 25 points on is beyond that reach: the track was planned under the motorway on the valley floor, could come
// down a third of the way only, and came out of its village 42 cells under it (Santa Sole, seed 3477181103). Since this version
// the heights a road can have at a crossing are those within its slope of the grounds of its two places (Xing.cone), and a
// crossing decided outside them is decided again inside (Xplan.reach): level where both roads can be at one height, else apart,
// by the arrangement that moves the two roads least from what the land asked: there the track goes over the motorway
const XS_REACH_GW = 115;
const XS_RAIL_GW = 109, XS_RAIL = 64;   // since XS_RAIL_GW a road and a railway that cross again XS_RAIL cells on have two crossings, each decided (Xplan.xs)
// FP_MADE_GW: worlds since it give a footpath the heights of the ground as the settlements made it (Span.gnd, as every road has them),
// and the deck of a footbridge cuts no way that lies on the ground (tools/footmade.test.mjs: seed 1034294781, a town had filled a strait,
// the path into it kept its plank bridge at the water's level 14 cells under the town, and the land "under the deck" was cut through the
// bed of the road beside it and the street of the town: road and street under water)
const FP_MADE_GW = 110;
// A bridge keeps the clear way of every other road (worlds since SP_WAY_GW, Span.way and Span.span). Each bridge was drawn alone: across
// another road at its level only its parapet, kerb beam and lamps were left out (Span.cell, meet), and what a kind of bridge has over its
// deck (the hangers and towers of a suspension bridge, the stays and pylons of a cable-stayed one, the chords of a truss, the walls of
// a covered bridge) stood in the other carriageway: a track left the home road on its bridge over a lake, each on a great bridge of its
// own, and the hangers of one stood in a lane of the other, 17 of 24 places cut off (seed 1532667026 forest at 2352,-505). Two laws:
// no block of a bridge lies in the clear way of another way in its column (SP_WAY cells over a road, the bore of a railway over a track;
// the slab of the bridge itself stays, the room between two levels is the planner's), and a span that another road joins at its level
// is a plain one, as the span over another road is (Span.pick, forced): a slab on piers, nothing but a parapet over it
const SP_WAY_GW = 116, SP_WAY = 18, SP_WALK = 10;   // the clear way over a road (a bus is 13 cells) and over a footpath (a walker is 9)
// FP_ROOM_GW: worlds since it let a footpath keep its own height at a road or a railway only where there is room in fact: the upper of
// the two on a deck there, or the lower one in a tunnel. FP_CLR between two lines on the ground is no room: a plank bridge ran 19 cells
// under a railway that crosses the shallows on an embankment, and each cut the other (the bridge through the embankment, the track
// without its bed for 16 cells; tools/seam.test.mjs, seed 31337 at -2826,1600). There the footpath crosses on the line, as a nearer one
const FP_ROOM_GW = 89;
const AIR_RD_GW = 89;   // since AIR_RD_GW the road of an airport is held at the height of the field as far as the pad of the field reaches (Span.prof)
// since XN_PIN_GW a junction whose two roads both lie in the streets of a settlement (Xing.pin) keeps the height the settlement gives it:
// the window of Xplan.fit (what the other junctions of the node leave the roads) brought the junction of a road with the ring of its
// city 4 cells under the city, the ring dipped to it on a deck and the road's earthwork cut a wall at the edge of the city's paving
// (seed 20261129 at 3412,1424; tools/gatelevel.test.mjs). The check stood after the clamp and spoke only when the window was empty
const XN_PIN_GW = 98;
const XN_HELD_GW = 93;   // since XN_HELD_GW a lesser crossing of a node is decided inside the heights its two roads can have there, held by the crossings of the node decided before it (Xplan.plan, Xplan.held)
const XB_GW = 90;   // = GENV.gw of the first worlds where a railway asks the whole band of a road before it decides their crossing (Xing.band, Rail.junc)
// ABUT_GW: a bridge lands on an abutment. The end point of a road that is held at the level of what it joins (the home street, the
// streets of a settlement, the pad of an airfield) stands on the ground of that place, and a deck begins only after it. Where the land
// under the made ground of the home street is wet, the road that runs on from the end of the street was a bridge from its very first
// point, and the land under a deck is cut 3 cells below it within the width of the road (Span.lay): round the first point that cut
// reached 26 cells back into the street, where no deck is. A trench 15 cells long and 3 deep across the street stopped every car there:
// 15 of the 21 destinations round the home of seed 20261129 (tools/homeend.test.mjs; 3 of 18 open ends of home streets in 10 worlds)
const ABUT_GW = 96;
// since this world version a span with a point a junction holds keeps its heights: no pontoon there (Span.force r.hd, Span.pick)
const SP_HELD_GW = 108;
const SP_TOL_GW = 71, SP_TOL = .5;   // Span.hold: how far two bands of holds may miss each other and still meet in the middle (cells)
const SP_RAIL = 5, SP_FOOT = 5.5;   // the parapet with its rail over a deck (cells: 1.0 m), the half width of a footbridge deck (2.2 m across)
const SP_CLIMB = .22;   // the steepest any road climbs, whatever its junctions ask for (Span.ease): a car takes 1 in 4 (tools/drive.test.mjs), a road stays below
const SP_VR = 400;   // cells: the least radius of the vertical curve at a crest or a dip of a road (80 m) (Span.vc)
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
    // (worlds since AIR_RD_GW) the road of an airport lies at the height of the field wherever the pad of the field reaches it (Air.pad
    // levels the land there after the roads are laid): held only round its end, it came along the skirt 11 cells over the field, the pad
    // took its surface down under its own profile, and the deck before it ended in a step of 6 (tools/seam.test.mjs, seed 20261129 at
    // -1600,4107). A place that levels the land holds the road that enters it for as far as it levels
    let ah = null; if (r.air && r.air.hr) for (let i = 0; i < n; i++) if (Air.held(r.air, px[i], pz[i])) { pin[i] = r.air.y; (ah || (ah = new Uint8Array(n)))[i] = 1; }
    // the ridges a tunnel may pass under are taken off the land the road follows (worlds since TN_GORGE_GW: between places a road
    // can stand on, Tunnel.open, feet)
    const tg = T.gw >= TN_GORGE_GW, op = Tunnel.open(g, r, tg);
    for (let i = 0; i < n; i++) hy[i] = isNaN(pin[i]) ? (op ? op[i] : g[i]) : pin[i];
    // (worlds since TN_GORGE_GW) the gorges are those of the land the road follows, op: a notch in a ridge far above the tunnel
    // that takes the ridge off is none, a saddle between two tunnels is no deeper than the land at their mouths, and under the
    // ridge itself (op under g) the floor of the tunnel is no gorge between the lands at its two ends
    const lo = tg && op ? op : g, clo = this.close(lo, SP_WIN[r.cls] | 0), gorge = i => clo[i] - lo[i] > SP_GORGE && !(tg && op && op[i] < g[i] - 1);
    // (and a gorge is at the height of its bridge before the cuttings are made: they were cut from its floor, so a road came down
    // towards every deep gorge at the slope of its class and climbed back to the bridge, a sag before each abutment, 40 cells
    // under a plateau beside a rift 75 deep, where the depth made it "a tunnel": seed 20261129 at -1150,3000)
    if (tg) for (let i = 0; i < n; i++) if (isNaN(pin[i]) && gorge(i)) hy[i] = Math.max(hy[i], clo[i]);   // (the water at the foot of a rift too: its banks lift it to their bridge anyway)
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
  // both, of a road that has only its line yet (worlds since RD_FIT_GW): the free profile needs no junction, so the network may ask
  // where a greater road lies on the ground and how high while it still draws the lines of the lesser ones (Roads.fork). Over the
  // natural land: the pad of a settlement is laid by its plan, and a plan asks for the lines of the roads (kept in r._f)
  base(T, r) {
    if (r._f) return r._f;
    const q0 = T.q, w0 = WL; T.q = 0; const B = r._f = this.land(T, r, 1), n = r.n;
    // (the ground of its two towns is known without their plans as well as it needs to be here: level out to where the ground of a grown
    // town ends, R - 12, and back to the land over the skirt. On the bare natural land a town that stands 18 cells over the hollow
    // beside it was no rim, the road from it looked like a road on the ground, and a track left it on the deck it crosses the hollow
    // on, seed 20261129 at -110,2553. Then the crests and dips rounded, as Span.prof rounds them)
    for (const st of [r.a, r.b]) if (st && st.kind > 0) for (let i = 0; i < n; i++) { const d = Math.hypot(r.px[i] - st.x, r.pz[i] - st.z) - (st.R - 12); if (d >= VIL_SK || B.wet[i] && d > 0) continue;
      const w = d <= 0 ? 1 : 1 - sstep(0, VIL_SK, d); B.g[i] += (Math.max(B.wl[i] + 3, st.y) - B.g[i]) * w; B.gn[i] += (st.y - B.gn[i]) * w; if (d <= 0) B.wet[i] = 0; }
    this.free(T, r, B);
    { const f = new Uint8Array(n); for (let i = 0; i < n; i++) if (B.wet[i] || B.hard(i)) f[i] = 1; this.vc({ n, hy: B.hy, cls: r.cls }, f, RD_CLS[r.cls].vl, 1); }
    T.q = q0; WL = w0; return B;
  },
  prof(T, N, r) {
    if (r.hy) return r;
    const n = r.n, C = RD_CLS[r.cls], s = C.sl * RD_STEP, B = this.land(T, r), { g, gn, wl, wet } = B, hy = r.hy = new Float32Array(n), br = r.br = new Uint8Array(n), px = r.px, pz = r.pz;
    r.gn = gn; r.wl = wl;
    const isl0 = r.isl, H = Xing.holds(T, N, r), h = hash2(Math.round(px[0]), Math.round(pz[0]), 1415);
    if (T.gw >= SP_WAY_GW) r.mt = Xing.meets(T, N, r);
    if (r.ring) {
      hy.fill(r.ring.y); this.hold(r, H, s, T.gw >= SP_TOL_GW ? SP_TOL : 0); this.ease(r, H, null); for (let i = 0; i < n; i++) if (wet[i] && hy[i] > wl[i] + 4 || hy[i] - g[i] > SP_BRH && !this.emb(H, i, n, true)) br[i] = 1; this.force(r, H);
      // (the ring of a city is level: over a sea lane it has the one form a level road has, the bascule span)
      if (T.gw >= SEAWAY_GW) { const NX = Seaway.cross(T, r, i => !!wet[i], i => wl[i]); if (NX.length) { this.navHolds(r, NX, H, null, null, s, h); this.navCheck(r, NX); } }
      this.runs(T, r); return r;
    }
    this.free(T, r, B); hy.set(B.hy); const pin = B.pin, op = B.op, hard = B.hard;
    // the sea lanes over the road (38_seaway.js): where one passes, the road is a high bridge or a bascule span
    const NX = T.gw >= SEAWAY_GW ? r.nx || (r.nx = Seaway.cross(T, r, i => !!wet[i], i => wl[i])) : [], NV = NX.length ? this.navHolds(r, NX, H, pin, hard, s, h) : [], HN = NV.length ? H.concat(NV) : H;
    const sb = this.sib(T, N, r, H); if (sb) for (let i = 0; i < n; i++) if (hard(i)) sb.c[i] = 0;   // (the streets of a settlement keep its level: a road alongside another one copied heights from beyond that one's skirt into its own, a zigzag of 26 cells)
    if (sb) for (let i = 0; i < n; i++) if (sb.c[i]) hy[i] = sb.y[i];
    this.hold(r, HN, s, T.gw >= SP_TOL_GW ? SP_TOL : 0); if (sb) for (let i = 0; i < n; i++) if (sb.c[i]) hy[i] = sb.y[i];
    // (worlds since RD_FIT_GW: between held heights a road climbs as its class does where that is steeper than SP_EASE. A track
    // climbs 1 in 6 by its class, and one that came down a mountain at that slope to a bridge over a railway was "eased" to 1 in 10
    // from the bridge all the way back, 23 points, and made the rest of the height at the top in 8 points at 1 in 4.5: every held
    // point on a long slope made such a ramp, most of the grade faults of the roads critic, seed 1548020161 at 4105,4410)
    const fx = this.ease(r, HN, sb ? i => hard(i) || sb.c[i] : hard, T.gw >= RD_FIT_GW ? Math.max(SP_EASE, C.sl) : SP_EASE);
    { const f = fx ? fx.slice() : new Uint8Array(n); for (let i = 0; i < n; i++) if (wet[i]) f[i] = 1; this.vc(r, f, C.vl, T.gw >= RD_FIT_GW); }   // (over water the deck keeps its height)
    // (a deck stands over its water: where the heights held at the ends leave the road under the level, it is no bridge but a way
    // between banks, see lay)
    for (let i = 0; i < n; i++) if (wet[i] && (hy[i] > wl[i] + 1 || T.gw < CUT_DRY_GW) || hy[i] - g[i] > SP_BRH && !this.emb(H, i, n, false, T.gw >= SP_HELD_GW) && isNaN(pin[i])) br[i] = 1;
    this.force(r, H, T.gw >= SP_HELD_GW); if (sb) for (let i = 0; i < n; i++) if (sb.c[i]) { br[i] = sb.b[i]; if (r.mt && br[i]) r.mt.push(i); }   // (alongside the greater road on its bridge: one deck, SP_WAY_GW)
    if (T.gw >= ABUT_GW) for (const e of [0, n - 1]) if (br[e] && !isNaN(pin[e]) && !(r.fo && r.fo[e]) && !(sb && sb.c[e])) br[e] = 0;   // (a deck forced by a junction or copied from the road alongside stays)
    if (NX.length && this.navCheck(r, NX)) { r.hy = null; r.isl = isl0; return this.prof(T, N, r); }
    this.runs(T, r);
    if (op) Tunnel.mark(r, gn, pin, T.gw >= TN_JUNC_GW ? H : null);   // where the land stays far over the road: a tunnel (never where a bridge is)
    return r;
  },
  // two roads of one settlement that leave it the same way (a road and a track to places in one direction, a road that runs on along the
  // ring of its city) lie side by side, their asphalts overlapping, for hundreds of cells: each with its own profile one ran over the other,
  // a lane over a lane, a step or a wall between them. Where they overlap the lesser one takes the heights (and the bridges) of the greater
  // (the ring, then the higher class, then the lower key: the greater never asks the lesser, so there is no loop); they part at 1 in 10.
  // (since SPB_GW also where the asphalts only touch or a verge of under SPB_M cells parts them: edge to edge, each on its own profile, they
  // met in a step of up to four cells, a cliff across the asphalt where a track leaves a road)
  // { c (1 alongside), y, b } per point, or null
  sib(T, N, r, H) {
    if (r.ring || r.rail || r.cls > 4) return null; const n = r.n, wr = RD_CLS[r.cls].w; let c = null, y = null, b = null;
    const own = new Uint8Array(n), mark = C => { own.fill(0); for (const h of H) { if (C && h.j && (h.j.A === C || h.j.B === C)) continue; for (let i = Math.max(0, Math.floor(h.c - h.k)); i <= Math.min(n - 1, Math.ceil(h.c + h.k)); i++) own[i] = 1; } };   // (its own junctions keep their heights)
    // (since SPB_GW but the junction with the greater road itself: at a shallow fork that hold is one flat height for as long as the lesser
    // lies across the greater, while the greater climbs on under it; the lesser takes the greater's heights there, the way its asphalt runs)
    mark(null); const sp = T.gw >= SPB_GW;
    for (const C of Roads.cand(T, N, r.x0, r.z0, r.x1, r.z1, [])) {
      if (C === r || C.rail || C.cls > 4 || !(C.ring || C.cls > r.cls || C.cls === r.cls && C.key < r.key)) continue;
      if (sp) mark(C);
      if (C.x0 > r.x1 || r.x0 > C.x1 || C.z0 > r.z1 || r.z0 > C.z1) continue;
      if (!(r.a && (r.a === C.a || r.a === C.b) || r.b && (r.b === C.a || r.b === C.b))) continue;   // (of one settlement: a road crossing another at a shallow angle keeps its junction)
      const wc = RD_CLS[C.ring ? 3 : C.cls].w, on = new Uint8Array(n), oy = new Float32Array(n), ob = new Uint8Array(n); let any = 0;
      for (let i = 0; i < n; i++) {
        if (own[i]) continue; const f = Xing.near(C, r.px[i], r.pz[i]), [x, z] = Xing.pt(C, f); if (Math.hypot(x - r.px[i], z - r.pz[i]) >= wr + wc + (T.gw >= SPB_GW ? SPB_M : -2)) continue;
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
  // tol cells meet in the middle (worlds since SP_TOL_GW: SP_TOL). Two holds on a grade line that falls at the full grade between them
  // touch, and a hundredth of a cell of rounding gave the stretch between to the nearer one: a step of 22 cells in a railway
  // between a bridge and a level crossing 31 points apart, both at the line's height (rail.mjs test, seed 123456)
  hold(r, H, s, tol = 0) {
    if (!H.length) return; const n = r.n, hy = r.hy, cl = r.closed, P = n - 1;
    for (let i = 0; i < n; i++) {
      let lo = -1e9, hi = 1e9, bm = 1e9, by = 0;
      for (const h of H) { if (h.free) continue; let d = Math.abs(i - h.c); if (cl) d = Math.min(d, P - d); const m = Math.max(0, d - h.k) * s; if (h.y - m > lo) lo = h.y - m; if (h.y + m < hi) hi = h.y + m; if (m < bm) { bm = m; by = h.y; } }   // (free: two roads that pass far apart, Xplan.base: neither is held)
      hy[i] = lo <= hi ? clamp(hy[i], lo, hi) : lo - hi <= tol ? (lo + hi) / 2 : by;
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
    // (worlds since RD_FIT_GW, keep: "no step steeper than it was" is kept to the end. The two passes above take turns, and where
    // they cannot both be met, a dip at the foot of a slope at the limit of its class whose lowest point is held over water, the
    // rounding had the last word: the track fell into the dip at 1 in 4.5, seed 5150 at 6350,-2066. The slope has it now)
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
  // Saint Petersburg and Chicago do; a long climb is dearer than a keeper); a road already high enough holds nothing.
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
  // inside the ramp of a grade separation the road is an embankment, not a viaduct (unless the land falls away far below)
  // (worlds since SP_HELD_GW, lc) and where it meets a track on the level: the two share one bank there. A road 9.6 cells over a hollow was a
  // bridge at its level crossing, and under its deck the land was cleared across the whole road, the bank of the track with it: a notch 6
  // cells deep in the track 57 cells from the crossing, under the edge of a motorway's deck (seed 15 at -982,-3097)
  emb(H, i, n, cl, lc) {
    for (const h of H) { const l = lc && h.j.lc; if (!l && (h.j.up < 0 || h.j.far)) continue; let d = Math.abs(i - h.c); if (cl) d = Math.min(d, n - 1 - d); if (d <= h.k + (l ? 1 : XG_CLR * 14 / RD_STEP)) return true; }   // (far: no ramp, each road at its own height)
    return false;
  },
  // the upper road of a grade separation is a bridge over the lower one
  force(r, H, held) { const n = r.n, P = n - 1; for (const h of H) if (h.kb) for (let i = 0; i < n; i++) { let d = Math.abs(i - h.c); if (r.closed) d = Math.min(d, P - d); if (d <= h.kb) { r.br[i] = 1; (r.fo || (r.fo = new Uint8Array(n)))[i] = 1; } }
    // (worlds since SP_HELD_GW) the points a junction holds at its height are marked (r.hd), for whoever shapes the road after its heights are
    // settled: a span with such a point keeps the height it has (Span.span)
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
    // (worlds since SP_WAY_GW: a span that another road joins at its level is a plain one, a timber or concrete slab on piers, a viaduct when
    // long: nothing of it but a parapet stands over the deck the two roads share. A bridge that opens for ships and a span over a sea lane stay as they are. No pontoon
    // either: it comes down to the water, off the height the two roads meet at (a track lay 4 cells under the home road it leaves, seed
    // 1051566186 town + lake at -2217,1824)
    if (!X && r.mt && (BRT_OVER[ty] || ty === BRT.PONT) && r.mt.some(c => c >= i0 - 1 && c <= i1 + 1)) ty = r.cls === 1 || L <= 200 ? BRT.BEAM : BRT.VIA;
    sp.ty = ty;
    // the shape of each kind
    if (ty === BRT.ARCH) sp.P = wf > .3 ? (L > 300 ? 40 : 32) : clamp(Math.round(dep * .9 / 8) * 8, 24, 48);
    else if (ty === BRT.VIA) sp.P = dep > 60 ? 64 : 48;
    else if (ty === BRT.TRUSS) { sp.ns = X ? 1 : Math.max(1, Math.ceil(L / 176)); sp.H = (r.rail ? 25 : 17) + (L / sp.ns > 120 ? 6 : 0); }   // a train is 19 cells tall
    else if (ty === BRT.TIED) { sp.ns = X ? 1 : Math.max(1, Math.ceil(L / 240)); sp.R = Math.min(L / sp.ns * .22, X ? 90 : 52); }
    else if (ty === BRT.SUSP) { const f = L > 600 ? .2 : .25; sp.a0 = L * f; sp.a1 = L * (1 - f); sp.yt = Math.min(LSY - 8, y1 + Math.max(28, (sp.a1 - sp.a0) * .11 + 14)); }
    else if (ty === BRT.STAY) { sp.py = L < 420 ? [L / 2] : [L * .28, L * .72]; sp.fan = L < 420 ? L / 2 - 6 : L * .22; sp.yt = Math.min(LSY - 8, y1 + Math.max(24, sp.fan * .3 + 10)); }
    // (worlds since RD_FIT_GW: the arch stays under its deck, sp.cap. Its crown was set 6 under the mean height of the deck, so where the
    // deck dips or slopes more than that the ribs and the cross beams of the arch stood up through the carriageway: a wall of concrete
    // 2 cells high across a track's viaduct, seed 1548020161 at -4446,-13 and -3044,-1898, three villages cut off)
    else if (ty === BRT.DECK) { const a = i0 + Math.round((i1 - i0) * .1), b = i1 - Math.round((i1 - i0) * .1); sp.ys = clamp(Math.max(gn[a], gn[b]) - 2, sp.yd - dep * .9, sp.yd - 14); if (T.gw >= RD_FIT_GW) sp.cap = 1; }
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
    const made = T.gw >= FP_MADE_GW;   // (the ground as the settlements made it, like every road: a path into a town that filled a strait kept a plank bridge under the town's ground)
    for (let i = 0; i < n; i++) { const h = made ? this.gnd(T, r.px[i], r.pz[i]) : T.nat(r.px[i], r.pz[i]); gn[i] = h; wl[i] = WL; if (h < WL - 1) { br[i] = 1; hy[i] = WL + 4; } else hy[i] = h; }
    const clo = this.close(hy, SP_WIN[5]); for (let i = 0; i < n; i++) if (clo[i] - hy[i] > 12) { br[i] = 1; hy[i] = clo[i]; }
    for (let i = 0; i < n; i++) if (br[i] === 1) { if (i > 0 && !br[i - 1]) br[i - 1] = 2; if (i + 1 < n && !br[i + 1]) br[i + 1] = 2; }
    for (let i = 0; i < n; i++) if (br[i]) br[i] = 1;
    if (T.gw >= FP_X_GW && T._rn) this.fx(T, r);
    this.runs(T, r);
    for (const sp of r.sp) if (sp.ty === BRT.ROPE) {   // the rope bridge sags between its two ends
      const a = Math.max(0, sp.i0), b = Math.min(n - 1, sp.i1), ya = hy[a], yb = hy[b], m = b - a, sag = Math.min(10, sp.L / 16);
      for (let i = a + 1; i < b; i++) { if (r.fh && r.fh[i]) continue; const f = (i - a) / m; hy[i] = Math.max(ya + (yb - ya) * f - sag * 4 * f * (1 - f), wl[i] + 3); }
    }
    return r;
  },
  // (worlds since FP_X_GW) where footpath r crosses a road or a railway with less than FP_CLR between their heights, it crosses on it: held
  // at its height across its width and ramped back to the land within FP_RAMP. Footpaths have no junctions (Xing): a plank bridge over a
  // river ran 5.6 cells under the deck of a road bridge, no room to walk under it, and the car on the deck was "on a footpath" (navi.test,
  // seed 20261129 at 2330,-325). A footpath that passes over or under with room keeps its own height; room is a deck over a line or a
  // tunnel under one (FP_ROOM_GW), never two lines on the ground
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
        if (Math.abs(hy[i0] - yo) >= FP_CLR && (T.gw < FP_ROOM_GW || (yo > hy[i0] ? this.over(o, fo) || this.bore(r, fi) : this.over(r, fi) || this.bore(o, fo)))) continue;
        const ta = Xing.tan(r, fi), tb = Xing.tan(o, Xing.near(o, c[q + 1], c[q + 2])), sn = Math.max(.3, Math.abs(ta[0] * tb[1] - ta[1] * tb[0])), k = Math.ceil(((o.rail ? RL_W : RD_CLS[o.ring ? 3 : o.cls].w) + 4) / sn / RD_STEP);
        // (held from the point before the crossing to the point after it, each way k more: counted from the nearest point alone, the ramp
        // began up to half a step early, inside the bed of the line, and took two cells of it down, FP_ROOM_GW)
        const ia = T.gw >= FP_ROOM_GW ? Math.floor(fi) : i0, ib = T.gw >= FP_ROOM_GW ? Math.ceil(fi) : i0;
        for (let i = Math.max(0, ia - k); i <= Math.min(n - 1, ib + k); i++) set[i] = Xing.hy(o, Xing.near(o, r.px[i], r.pz[i]));
      }
    }
    for (let i = 0; i < n; i++) if (!isNaN(set[i])) { hy[i] = set[i]; (r.fh || (r.fh = new Uint8Array(n)))[i] = 1; }   // (fh: held, a rope bridge does not sag there)
    for (let i = 0; i < n; i++) if (isNaN(set[i])) {   // back to the footpath's own height, FP_RAMP a point
      let y = hy[i]; for (let j = Math.max(0, i - 8); j <= Math.min(n - 1, i + 8); j++) if (!isNaN(set[j])) { const m = Math.abs(i - j) * FP_RAMP; y = clamp(y, set[j] - m, set[j] + m); }
      hy[i] = y;
    }
  },
  // ---- Terr.at: the land levelled to the nearest roads; the decks over the point listed in T.dk (Roads.apply) ----
  apply(T, x, z, bk, h) {
    // every road within reach is laid, the farthest first, so the nearest wins (at an interchange three or four roads meet: the main roads
    // and their ramps; laying only the nearest two left the third one's embankment or cutting out)
    const P = _apN; let m = 0, dk = null;
    for (let q = 0; q < bk.length; q += 2) {
      const r = bk[q], i = bk[q + 1], ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az, t0 = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), t = clamp(t0, 0, 1), ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.sqrt(ex * ex + ez * ez), s = d - (r.ws && r.ws[i] ? Rail.wAt(r, i, x, z) : r.w);   // (a station hall: the widened bed is laid over the skirts of the roads beside it)
      let o = null; for (let k = 0; k < m; k++) if (P[k].r === r) { o = P[k]; break; }
      if (!o) { o = P[m] || (P[m] = {}); m++; o.r = r; o.s = 1e9; } if (s < o.s) { o.i = i; o.t = t; o.d = d; o.s = s; o.c = t0 < 0 && i === 0 || t0 > 1 && i === r.n - 2; }   // (c: beyond an end of the road, in its round end)
      // (more than half a step beyond an end of its segment a point is on the deck only where the deck goes on past that end: no ring of rails
      // round the first point of a span, no notch at a bend; never more than a step past it: no slab of deck on the road beyond the end of a span)
      if (s <= SP_M && r.br[i] + r.br[i + 1] && (r.br[i] + (r.br[i + 1] - r.br[i]) * t) >= .5 && r.sp && (t0 > -.5 || t0 > -1 && i > 0 && r.br[i - 1]) && (t0 < 1.5 || t0 < 2 && i + 2 < r.n && r.br[i + 2])) {   // over a bridge deck (or beside it, where its towers and cables stand)
        if (!dk) dk = []; let o = null; for (const e of dk) if (e.r === r) { o = e; break; }
        if (!o || d < o.d) { const l = d * (dx * (z - az) - dz * (x - ax) < 0 ? -1 : 1), y = r.hy[i] + (r.hy[i + 1] - r.hy[i]) * t; if (o) { o.y = y; o.i = i; o.t = t; o.l = l; o.d = d; } else dk.push({ r, i, t, l, d, y }); }
      }
    }
    if (dk) for (let q = dk.length - 1; q >= 0; q--) { const e = dk[q]; for (let k = 0; k < m; k++) if (P[k].r === e.r) { if (e.d > P[k].d + 1) dk.splice(q, 1); break; } }   // a deck only where it is the nearest part of its road: past the end of a span the land road is nearer (no seam a step higher)
    for (let a = 1; a < m; a++) { const e = P[a]; let b = a; while (b > 0 && P[b - 1].s < e.s) { P[b] = P[b - 1]; b--; } P[b] = e; }   // the farthest first
    // (worlds since RL_RD_GW) the bed of a railway keeps its cells under the round end of a road that ends at its kerb: the end of the road
    // to a station reached half the road's width over the forecourt and into the hall (tools/hall.test.mjs: hall cells that were a road's).
    // The round end of every road that would be laid after the bed is laid before it instead; nothing else changes its turn
    if (m > 1 && T.gw >= RL_RD_GW) for (let b = 0; b < m; b++) { const e = P[b]; if (!e.r.rail || e.d > (e.r.wd ? (e.r.ws ? Rail.wAt(e.r, e.i, x, z) : e.r.wd[e.i]) : e.r.w)) continue; for (let k = b + 1; k < m; k++) { const c = P[k]; if (!c.c || c.r.rail) continue; for (let j = k; j > b; j--) P[j] = P[j - 1]; P[b++] = c; } }
    // (worlds since FP_BED_GW) the bed of a road on the land keeps its cells under a footpath: the footpaths are laid first there
    if (m > 1 && T.gw >= FP_BED_GW) { let bed = false; for (let k = 0; k < m && !bed; k++) { const e = P[k], r = e.r; bed = r.cls !== 5 && !r.rail && e.d <= r.w && r.br[e.i] + (r.br[e.i + 1] - r.br[e.i]) * e.t < .5; }
      if (bed) for (let k = 1, b = 0; k < m; k++) { const c = P[k]; if (c.r.cls !== 5) continue; for (let j = k; j > b; j--) P[j] = P[j - 1]; P[b++] = c; } }
    for (let k = 0; k < m; k++) {
      const e = P[k]; let i = e.i, t = e.t;
      const br = e.r.br; if (T.gw >= SPB_GW && !(br && (br[i] || br[i + 1] || i > 0 && br[i - 1] || i + 2 < e.r.n && br[i + 2]))) { const g = this.along(e.r, i, x, z); i = Math.min(Math.floor(g), e.r.n - 2); t = g - i; }   // (the height along the road: continuous across a bend; not next to a bridge, whose deck and its ends keep the nearest segment's)
      h = this.lay(T, x, z, e.r, i, t, e.d, h, T.gw >= SPW_GW ? e.i : i); e.r = null;   // (the width is that of the segment the distance was measured to, SPW_GW)
    }
    // (worlds since TN_UNDER_GW: a road is one thing in a column, its tunnel up to the middle of a step and its deck from there. The deck of
    // the road's own next step was listed over the tunnel's half of the step too, took the column from the tunnel and was not built where
    // the side of the mountain stood over it: half a step that was neither's, a lump of rock across the mouth, seed 2224388239 at 2247,3022.
    // A list the nearer land road emptied took the column too)
    if (T.tn && dk && T.gw >= TN_UNDER_GW) { for (let q = dk.length - 1; q >= 0; q--) if (dk[q].r === T.tnr && Math.abs(dk[q].y - T.tn) < TN_SLAB) dk.splice(q, 1); if (!dk.length) dk = null; }
    if (T.tn && dk) { let lo = h + TN_SLAB; if (T.gw >= TN_UNDER_GW) for (const e of dk) if (e.y < lo) lo = e.y; const room = T.gw >= TN_UNDER_GW ? Math.floor(lo - TN_SLAB - T.tn) - 2 : 0; if (room < TN_HS) T.tn = 0; else T.tnc = room; }   // a deck over a tunnel: both where the bore has room under the deck and the land (TN_UNDER_GW, 35_tunnel.js), else the deck
    const c = T._rn.lc; if (c && c.isl && (T.rd || dk)) for (const s of c.isl) if ((x - s.x) * (x - s.x) + (z - s.z) * (z - s.z) < s.ri * s.ri) { T.rd = 0; T.rdg = 0; dk = null; break; }   // the island of a roundabout (no road and no deck across it)
    if (dk && T.gw >= FP_X_GW) for (let q = dk.length - 1; q >= 0; q--) { const e = dk[q]; if (e.r.cls === 5 && (T.rd && T.rd !== 5 && e.y - h < FP_CLR || dk.some(f => f !== e && f.r.cls !== 5 && f.d <= f.r.w + 1 && Math.abs(f.y - e.y) < FP_CLR))) dk.splice(q, 1); }   // a footpath that crosses on a road (Span.fx): the road carries it there, no planks over the asphalt
    if (dk) {
      for (let q = dk.length - 1; q >= 0; q--) { const e = dk[q]; if (Math.floor(e.y) <= Math.floor(h) + 1) { if (e.d <= e.r.w + 2 && e.y > h) h = e.y; if (!T.rdg && e.d <= e.r.w) { T.rd = e.r.cls; T.rdl = e.l; T.rdt = (e.i + e.t) * RD_STEP; T.rdr = e.r; T.rdg = 1; } dk.splice(q, 1); } }   // the deck lies on the land here: an ordinary road, at the height of the deck (the land under a deck rises only half way)
      if (dk.length) {
        dk.sort((a, b) => a.y - b.y); T.dk = dk;
        for (const e of dk) if (e.d <= e.r.w + 1) { T.rdb = Math.max(T.rdb, e.y); if (!T.rd && e.d <= e.r.w) { T.rd = e.r.cls; T.rdl = e.l; T.rdt = (e.i + e.t) * RD_STEP; T.rdr = e.r; } }
      }
    }
    return h;
  },
  // Where along road r a point (x, z) by its segment i lies, as a point index with a fraction (since SPB_GW). The nearest point of the line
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
  // iw: the segment distance d was measured to (Span.apply). Since SPW_GW the bed is as wide as that segment makes it, while the height runs
  // along the line by Span.along (i, t). With the width taken at i too, a point in the wide bed of a station hall that Span.along gave to the
  // next segment (a platform, 22 cells wide) was 55 cells from a bed of 22: left as the hill was, a wall of land 10 m high across the
  // platform beside the hall (found by tools/seam.test.mjs on the border x = -3200 of seed 5, town + lake).
  lay(T, x, z, r, i, t, d, h, iw = i) {
    const C = RD_CLS[r.cls], W = r.wd ? (r.ws ? Rail.wAt(r, iw, x, z) : r.wd[iw]) : C.w, w = 1 - sstep(W + 2, W + 2 + C.sk, d); if (w <= 0) return h;   // wd: a railway is wider at its platforms
    const hr = r.hy[i] + (r.hy[i + 1] - r.hy[i]) * t, bf = r.br[i] + (r.br[i + 1] - r.br[i]) * t;
    if (r.tn && r.tn[i] + (r.tn[i + 1] - r.tn[i]) * t >= .5) {   // a tunnel: the mountain stays as it is, the bore is carved by Land.gen (35_tunnel.js)
      if (d <= C.w + TN_M) { T.tn = hr; T.tnl = d * ((r.px[i + 1] - r.px[i]) * (z - r.pz[i]) - (r.pz[i + 1] - r.pz[i]) * (x - r.px[i]) < 0 ? -1 : 1); T.tnt = (i + t) * RD_STEP; T.tnr = r; }
      return h;
    }
    if (r.rtun && r.rtun[i] && r.rtun[i + 1]) { if (d <= (r.ln ? Rail.lmax(r, (i + t) * RD_STEP) : 0) + RL_W + 1.5) { T.rtn = hr; T.rtl = d * ((r.px[i + 1] - r.px[i]) * (z - r.pz[i]) - (r.pz[i + 1] - r.pz[i]) * (x - r.px[i]) < 0 ? -1 : 1); T.rtt = (i + t) * RD_STEP; T.rtr = r; } return h; }   // a railway tunnel: the land stays, Land.gen bores it (35_track.js)
    if (r.rail && d <= (r.ln ? Rail.lmax(r, (i + t) * RD_STEP) : 0) + RL_W && bf < .5) { T.rrl = d * ((r.px[i + 1] - r.px[i]) * (z - r.pz[i]) - (r.pz[i + 1] - r.pz[i]) * (x - r.px[i]) < 0 ? -1 : 1); T.rrr = r; }   // the rails, also where a road crosses them (Land.gen)
    if (bf >= .5) {   // a bridge: the land under it stays (it rises to the road at the two ends; a bump that would reach the deck is cut under it)
      // (the first half of the step from the land onto the deck is road on the land, the abutment: no strip without road or deck between them)
      if (hr > h) return bf < 1 ? h + (hr - h) * w * (1 - bf) : h;
      if (C.foot && T.rdg && T.rd !== 5 && T.rdr !== r && T.gw >= FP_MADE_GW) return h;   // the deck of a footbridge never cuts a way that lies on the ground (it cut a trench through the bed of a road it ended beside; the planks are not laid there, FP_X_GW)
      if (T.rdg && T.rdr !== r && h - hr < 2.5) return h;   // another road on the ground at the deck's level (two roads of a corridor, one a bridge a little longer): the deck lies on it, no step cut under it
      // (worlds since RD_FIT_GW: and the road to town, a road of the land, T.lk. The ring of a city crossed it on a viaduct at the level
      // of the two: the land of the road was cut 3 cells under the deck and the parapets of the viaduct stood across it, seed 1548020161
      // at 2210,-1838, six places cut off)
      if (T.lk && T.gw >= RD_FIT_GW && Math.abs(h - hr) < 2.5) return h;
      return d <= C.w + 2 && h > hr - 3 ? hr - 3 : h;
    }
    if (C.foot) { if (d <= C.w && !(T.rd && T.rd !== 5)) { T.rd = 5; T.rdl = d; T.rdt = (i + t) * RD_STEP; T.rdr = r; T.rdg = 1; T.rk = 0; } return h; }
    h += (hr - h) * w;
    // a way never stands in water: the inner half of its skirt is a bank at least a cell over the water of its place (a causeway keeps its
    // shoulders dry, a way that runs under the level of a lake beside it runs between banks; Terr.at drains the way itself)
    if (w > .5 && d > W && T.gw >= CUT_DRY_GW && h < T.wl + 1) h = T.wl + 1;
    if (w > .5) { T.pool = 0; T.rk = 0; T.sand = 0; if (w > T.flat) T.flat = Math.min(w, .99); T.lf = 0; T.lq = 0; T.cl = 0; }
    if (d <= W) { T.rd = r.cls; T.rdl = d * ((r.px[i + 1] - r.px[i]) * (z - r.pz[i]) - (r.pz[i + 1] - r.pz[i]) * (x - r.px[i]) < 0 ? -1 : 1); T.rdt = (i + t) * RD_STEP; T.rdr = r; T.rdg = 1; }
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
    const P = this.pal(L), sh = L.T.gw >= SPD_GW, way = L.T.gw >= SP_WAY_GW, sn = L.T.gw >= DKSNOW_GW;
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
      const q = (k + 1) * 18 + i + 1, D = _dk[q]; if (!D) continue;
      const rg = _rg[q] ? way && _rd[q] || 1 : 0;   // (the class of the road on the ground: the height of its clear way, Span.way)
      for (const e of D) { const c = sh && !e.r.rail ? this.ramp(q, e) : -1; this.cell(P, put, X0 + i, Z0 + k, _hs[q], _wl[q], e, rg, D, c, sn && _bi[q] === 1 && !e.r.rail); }
    }
  },
  // the deck of a road is a ramp of shaped blocks as the road on the land is (since SPD_GW): the corners of the cell are the heights of the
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
  // the clear ways of the other ways in the column of deck e (SP_WAY_GW): the heights [from, to) in pairs, or null. Over the carriageway
  // of every other deck, and of the road on the ground (rg: its class), the room a vehicle of that way takes: SP_WAY over a road, the
  // bore of a tunnel over a railway, SP_WALK over a footpath
  way(e, D, rg, g) {
    let B = null;
    if (D && D.length > 1) for (const o of D) { const r = o.r; if (o === e || r === e.r) continue; const w = r.cls === 5 ? RD_CLS[5].fb || SP_FOOT : r.ln ? r.w : RD_CLS[r.cls].w; if (o.d > w) continue; const y = Math.floor(o.y); (B || (B = [])).push(y, y + (r.rail ? RL_BORE : r.cls === 5 ? SP_WALK : SP_WAY)); }
    if (rg) (B || (B = [])).push(g, g + (rg === 7 ? RL_BORE : rg === 5 ? SP_WALK : SP_WAY));
    return B;
  },
  // sn: the column is in a land of snow (worlds since DKSNOW_GW). The snow of a road is the road's, whoever laid it (docs/ARCHITECTURE.md
  // "The cover of a way is the way's"): the surface of the deck lies under the cell of snow the road on the land lies under (Land.gen),
  // a whole cell on a level deck, and on a deck that climbs a shaped block of snow over a whole cell of the surface, as on a ramp of the
  // land (nothing shaped on a shaped block). Not under the roof of a covered bridge: snow falls from the sky
  cell(P, put, x, z, g, wl, e, rg, D, sc = -1, sn = false) {
    const r = e.r, si = r.spi[e.i] >= 0 ? r.spi[e.i] : r.spi[Math.min(r.n - 1, e.i + 1)], sp = r.sp[si]; if (!sp) return;
    const cls = r.cls, C = RD_CLS[cls], w = cls === 5 ? C.fb || SP_FOOT : r.ln ? r.w : C.w, al = Math.abs(e.l), y = sc >= 0 ? Shape.y : Math.floor(e.y), t = (e.i + e.t) * RD_STEP, a = t - (sp.i0 - .5) * RD_STEP, Ls = sp.L, fb = Math.max(1, g - 2), st = sp.st || 'modern';
    if (y <= g) return;
    if (P.L.T.gw >= SP_WAY_GW && (rg || D && D.length > 1)) {   // nothing of this bridge in the clear way of another way of the column: its own slab alone stays
      const B = this.way(e, D, rg, g); if (B) { const p0 = put, y0 = y - 4, y1 = y + (sc > 0 ? 1 : 0) + (sn && al <= w && sp.ty !== BRT.COVER ? 1 : 0); put = (X, Y, Z, id) => { if (Y < y0 || Y >= y1) for (let q = 0; q < B.length; q += 2) if (Y >= B[q] && Y < B[q + 1]) return; p0(X, Y, Z, id); }; }
    }
    // (worlds since RD_FIT_GW: the deck of another road under this one counts as a road on the ground does, at its own height. A track
    // passed under the viaduct of a highway on a low deck of its own, and a pier of the viaduct stood on it, a wall of stone 24 cells high
    // across the track, seed 567378838 at 1631,1569)
    const pg = P.L.T.gw >= RD_FIT_GW; let gl = g, low = rg; if (D && D.length > 1 && pg) for (const o of D) if (o.r !== r && o.y < e.y - 6 && o.d <= o.r.w + 2 && o.y > gl) { gl = Math.floor(o.y); low = 1; }
    const col = (y0, y1, id) => { if (low && y0 <= gl + 1) { if (y1 - gl < 40) return; y0 = gl + 18; } for (let Y = Math.max(1, y0); Y < Math.min(LSY, y1); Y++) put(x, Y, z, id); };
    const meet = rg && g >= y - 4 || D && D.some(o => o !== e && o.d <= o.r.w && Math.abs(o.y - e.y) < 4);
    const wood = cls === 1 || cls === 5, ty = sp.ty, deckIn = al <= w, edge = al > w && al <= w + 1 && !meet, put0 = put;
    const snow = sn && deckIn && ty !== BRT.COVER;
    if ((sc > 0 || snow) && deckIn) { const p0 = put, S = P.L.B.snow; let f = 1; put = (X, Y, Z, id) => { p0(X, Y, Z, id); if (f && Y === y - 1) { f = 0; if (!snow) p0(X, y, Z, Shape.id(P.L, id, sc)); else if (sc > 0) { p0(X, y, Z, id); p0(X, y + 1, Z, Shape.id(P.L, S, sc)); } else p0(X, y, Z, S); } }; }   // the deck's own top, sloped, on its surface (Span.ramp), and its snow
    const surf = r.rail ? () => { const k = Rail.surf(r, e.l, t, x, z), Q = Rail.pal(P.L); return k === 1 ? Q.slp : k === 4 ? Q.bal2 : Q.bal; } : () => { const k = Roads.surf(cls, e.l, t, x, z, sc >= 0 && cls !== 5 ? Roads.px(r, t) : 0); return k === 0 ? P.asph : k === 1 ? P.line : k === 2 ? P.curb : wood ? P.wood : P.dirt; };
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
          if (pg && low && Y < gl + 18 && y - 2 - gl >= 12) continue;   // (RD_FIT_GW: a road under the arches passes through the masonry, a gate a bus fits)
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
        if (Math.abs(f) < 3.5 && a > 6 && a < Ls - 6) { if (al <= w - 1) col(y - 6, y - 3, P.conc2); const lo = pg && low; if (!(lo && y - gl < 40)) for (let Y = lo ? gl + 18 : fb; Y < y - 5; Y++) if (al <= w * .32 + (y - Y) * .05) put(x, Y, z, P.conc2); }   // (RD_FIT_GW: as col does, a road passes under)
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

// ---- the interchanges ----
const XG = { CROSS: 0, ROUND: 1, FLY: 2, UNDER: 3, DIAM: 4, DUMB: 5, PARCLO: 6, TRUMP: 7, CLOVER: 8, STACK: 9 };
const XG_NAME = ['crossroads', 'roundabout', 'flyover', 'underpass', 'diamond', 'dumbbell', 'partial cloverleaf', 'trumpet', 'cloverleaf', 'stack'];
const XG_CLR = 24, XG_RL = 72, XG_RO = 13;   // the height between the two levels (a bus is 13 cells), the radius of a loop ramp, a ramp beside its road: its middle this far out of the road's edge (the two asphalts touch, never overlap)
const Xing = {
  bendMax: .6,   // the most a road may turn over the reach of loops and long ramps (radians, over 12 and 24 points each way)
  // the junctions of two roads (the same objects whichever of the two asks)
  pair(T, N, A, B) {
    if (A === B || A.ring && B.ring || A.cls > 4 && !A.rail || B.cls > 4 && !B.rail) return [];   // railways too (35_track.js)
    if (A.key > B.key) { const t = A; A = B; B = t; }
    const M = N.xp || (N.xp = new Map()), k = A.key + '|' + B.key; let L = M.get(k); if (L) return L;
    L = Xplan.xs(T, N, A, B).map(c => Xplan.junc(T, N, c)); if (L.includes(undefined)) return L.filter(j => j);   // (asked while planned, Xplan.junc: none yet, and the list is not kept)
    if (T.gw >= XB_GW && L.length > 1 && !A.rail !== !B.rail) Rail.chain(this, T, L);
    M.set(k, L); return L;   // planned by nodes (Xplan below)
  },
  // the (fractional) index of the point of road R nearest to (x, z)
  near(R, x, z) {
    let bd = 1e18, bi = 0;
    for (let i = 0; i + 1 < R.n; i++) { const ax = R.px[i], az = R.pz[i], dx = R.px[i + 1] - ax, dz = R.pz[i + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2; if (d < bd) { bd = d; bi = i + t; } }
    return bi;
  },
  fi(R, f) { const P = R.n - 1; return R.closed ? ((f % P) + P) % P : clamp(f, 0, P); },
  pt(R, f) { f = this.fi(R, f); const i = Math.min(R.n - 2, Math.floor(f)), t = f - i; return [R.px[i] + (R.px[i + 1] - R.px[i]) * t, R.pz[i] + (R.pz[i + 1] - R.pz[i]) * t]; },
  tan(R, f) { f = this.fi(R, f); const i = Math.min(R.n - 2, Math.floor(f)), dx = R.px[i + 1] - R.px[i], dz = R.pz[i + 1] - R.pz[i], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; },
  hy(R, f) { f = this.fi(R, f); const i = Math.min(R.n - 2, Math.floor(f)), t = f - i; return R.hy[i] + (R.hy[i + 1] - R.hy[i]) * t; },
  // a height the road is held at near index i: the ring, the settlement it enters, the home street
  pin(R, i) {
    if (R.ring) return R.ring.y; const [x, z] = this.pt(R, i);
    for (const s of [R.a, R.b]) if (s && Math.hypot(x - s.x, z - s.z) <= s.R + (s.kind === 2 ? RD_RING + 34 : 30)) return s.y;
    if (R.air && Air.held(R.air, x, z)) return R.air.y;   // the road of an airport inside the pad of its field
    if (R.home && (i < 5 || !R.a && i < 5)) return LG;
    return null;
  },
  // the nearest held point of road R within the reach of a grade separation from index i: { y, d (points), s (slope per point) }
  npin(R, i) {
    if (R.ring) return null; const s = RD_CLS[R.cls].sl * RD_STEP, M = Math.ceil(XG_CLR / s) + 8;
    for (let d = 1; d <= M; d++) for (const e of [i - d, i + d]) { if (e < 0 || e > R.n - 1) continue; const y = this.pin(R, e); if (y != null) return { y, d, s }; }
    return null;
  },
  // the heights road R can have at index i from the points it is held at before any junction is asked (Xing.pin: the streets of
  // its settlements at either end, however far, the home street, the pad of an airfield): within its slope of each, past the flat
  // of the crossing itself (k0 points). The part of Xing.band the roads can ask of each other while their crossings are decided.
  // { lo, hi }, or null: a ring, a ramp, nothing holds it, or what holds it cannot all be met (a road too short for the climb
  // between its two places, Roads.short: there is nothing to keep to)
  cone(R, i, k0) {
    if (R.rail || R.ring || R.ramp) return null; const s = RD_CLS[R.cls].sl * RD_STEP, P = R.n - 1; let lo = -1e9, hi = 1e9;
    const take = (y, d) => { const m = Math.max(0, d - k0) * s; if (y - m > lo) lo = y - m; if (y + m < hi) hi = y + m; };
    for (let e = Math.floor(i); e >= 0; e--) { const y = this.pin(R, e); if (y != null) { take(y, i - e); break; } }
    for (let e = Math.ceil(i); e <= P; e++) { const y = this.pin(R, e); if (y != null) { take(y, e - i); break; } }
    return lo < -1e8 && hi > 1e8 || lo > hi ? null : { lo, hi };
  },
  // the heights road R can have at index i (worlds since XB_GW): within its slope of every point of it that is held before a railway
  // is asked: the streets of its settlements at either end, however far (npin looked no farther than a grade separation climbs, but a
  // track a storey over the town's level asks for more), the stretches where it takes the heights of a greater road alongside
  // (Span.sib), its junctions with other roads. k0: the points its own flat takes at i. { lo, hi } or null (nothing holds it).
  // A crossing decided at a height outside this band is one the road never reaches: Span.ease lets a railway's hold go last
  // (np: without the heights of a greater road of its corridor, which need that road's profile and so the crossings of that road with
  // the railways: asked while a track's line is made, Rail.ctl. Such a road crosses the track as the greater one does, Rail.junc)
  band(T, R, i, k0, np) {
    if (R.rail || R.ring) return null; const N = T._rn, s = RD_CLS[R.cls].sl * RD_STEP, P = R.n - 1; let lo = -1e9, hi = 1e9;
    let bm = 1e9, by = 0; const take = (y, d) => { const m = Math.max(0, d - k0) * s; if (y - m > lo) lo = y - m; if (y + m < hi) hi = y + m; if (m < bm) { bm = m; by = y; } };
    for (let e = Math.floor(i); e >= 0; e--) { const y = this.pin(R, e); if (y != null) { take(y, i - e); break; } }
    for (let e = Math.ceil(i); e <= P; e++) { const y = this.pin(R, e); if (y != null) { take(y, e - i); break; } }
    const sb = np ? null : R.sb0 !== undefined ? R.sb0 : (R.sb0 = Span.sib(T, N, R, []));
    if (sb) { for (let e = Math.floor(i); e >= 0; e--) if (sb.c[e]) { take(sb.y[e], i - e); break; } for (let e = Math.ceil(i); e <= P; e++) if (sb.c[e]) { take(sb.y[e], e - i); break; } }
    for (const C of Roads.cand(T, N, R.x0, R.z0, R.x1, R.z1, [])) if (C !== R && !C.rail) for (const j of this.pair(T, N, R, C)) {
      if (j.sg) { if (j.sg === R || np) continue; Span.prof(T, N, j.sg); take(this.hy(j.sg, j.sg === j.A ? j.iA : j.iB), Math.abs(i - (j.sg === j.A ? j.iB : j.iA)) - 2); continue; }   // (as Xing.holds takes it: at the greater road's own height)
      const h = this.hk(R, j); take(h.y, Math.abs(i - h.c) - h.k);
    }
    if (lo < -1e8 && hi > 1e8) return null;
    // (what holds it cannot all be met, a road too short for the climb between its two towns: the nearest of them wins, as it does
    // when the road is laid, Span.hold)
    if (lo > hi + SP_TOL) return { lo: by - bm, hi: by + bm }; if (lo > hi) lo = hi = (lo + hi) / 2;
    return { lo, hi };
  },
  // the height the road would have here without the junction: the mean land along it
  free(T, R, c) { let s = 0, n = 0; for (let d = -8; d <= 8; d += 2) { const [x, z] = this.pt(R, c + d), h = T.nat(x, z); s += Math.max(WL + 3, h); n++; } return s / n; },
  make(T, A, B, iA, iB, x, z) {
    if (A.rail || B.rail) return Rail.junc(this, T, A, B, iA, iB, x, z);   // a level crossing or a bridge (35_track.js)
    const ta = this.tan(A, iA), tb = this.tan(B, iB), sn = Math.abs(ta[0] * tb[1] - ta[1] * tb[0]), y0n = T.nat(x, z), wet = y0n < WL - 1, wlx = WL, yg = wet ? wlx + 7 : Math.max(wlx + 3, y0n);
    const pA = this.pin(A, iA), pB = this.pin(B, iB), fA = pA != null ? pA : this.free(T, A, iA), fB = pB != null ? pB : this.free(T, B, iB);
    const nA = pA == null ? this.npin(A, iA) : null, nB = pB == null ? this.npin(B, iB) : null, rch = (n, y) => n ? clamp(y, n.y - n.d * n.s, n.y + n.d * n.s) : y;   // a held point of a road close by: its level here stays within reach of it
    const cA = A.ring ? 3 : A.cls, cB = B.ring ? 3 : B.cls, lo = Math.min(cA, cB), hi = Math.max(cA, cB), h = hash2(Math.round(x), Math.round(z), 7717), rel = Math.abs(fA - fB), ringJ = A.ring || B.ring;
    let near = 1e9, st = ''; for (const s of [A.a, A.b, B.a, B.b, A.ring, B.ring]) if (s) { const d = Math.hypot(x - s.x, z - s.z) - s.R; if (d < near) { near = d; st = s.style; } }
    let town = 1e9; for (const s of [A.a, A.b, B.a, B.b]) if (s) { const d = Math.hypot(x - s.x, z - s.z) - s.R; if (d < town) town = d; }
    // the room along the arms: at a ring only the outer arm of the other road counts (the ramps stay outside the ring)
    const arm = (R, i, rg) => { if (R.closed) return 1e9; if (rg) { const [tx, tz] = this.tan(R, i), out = tx * (x - rg.x) + tz * (z - rg.z) > 0; return (out ? R.n - 1 - i : i) * RD_STEP; } return Math.min(i, R.n - 1 - i) * RD_STEP; };
    const room = Math.min(arm(A, iA, B.ring), arm(B, iB, A.ring));
    let ty;
    if ((pA != null || nA) && (pB != null || nB) && !ringJ) ty = (pA != null && pB != null) || hi < 2 ? XG.CROSS : XG.ROUND;   // both inside (or close to) the skirt of a settlement: a street crossing or a roundabout
    else if (ringJ) {   // a road meets the ring of a city: the ring goes over it, ramps on the outer side only (a roundabout on the ring for a small road now and then)
      const o = A.ring ? B : A, eu = st === 'euro' || st === 'nordic' || st === 'brick' || st === 'medit';
      ty = o.cls <= 1 ? (h < .4 ? XG.FLY : h < .8 ? XG.UNDER : XG.ROUND) : o.cls === 2 ? (h < .3 ? XG.DIAM : h < .5 ? (eu ? XG.DUMB : XG.DIAM) : h < .7 ? XG.TRUMP : h < .85 ? XG.ROUND : XG.PARCLO) : (rel > 10 || h < .25 ? XG.STACK : h < .65 ? XG.PARCLO : XG.TRUMP);
    }
    else if (sn < .64) ty = hi >= 3 || rel > 12 ? XG.FLY : XG.CROSS;   // a shallow angle (under 40°) leaves no room for ramps: they would cross each other and the roads
    else if (hi <= 1) ty = rel > 14 ? XG.FLY : XG.CROSS;
    else if (lo === 1) ty = hi === 2 && rel <= 12 ? XG.CROSS : XG.FLY;
    else if (hi === 2) ty = rel > 12 ? XG.FLY : h < .72 ? XG.ROUND : XG.CROSS;
    else if (lo === 2) ty = rel > 18 ? (h < .5 ? XG.PARCLO : XG.TRUMP) : h < .3 ? XG.DIAM : h < .5 ? (st === 'euro' || st === 'medit' || st === 'nordic' || st === 'brick' ? XG.DUMB : XG.DIAM) : h < .65 ? XG.PARCLO : h < .82 ? XG.CLOVER : XG.TRUMP;
    else ty = rel > 10 || h < .35 ? XG.STACK : XG.CLOVER;
    // another crossing on either road within the reach of a level change: no room to climb, both stay at grade
    if (!ringJ && ty !== XG.CROSS && ty !== XG.ROUND) {
      let crowd = false; const q = [];
      for (const R of [A, B]) { const D = (XG_CLR / (RD_CLS[R.cls].sl * RD_STEP) + 10) * RD_STEP; q.length = 0; for (const C of Roads.cand(T, T._rn, x - D, z - D, x + D, z + D, [])) if (C !== R && C.cls <= 4) Roads.cross(R, C, q); for (let i = 0; i < q.length && !crowd; i += 3) { const d = Math.hypot(q[i + 1] - x, q[i + 2] - z); if (d > 2 && d < D) crowd = true; } }
      if (crowd) ty = hi >= 2 ? XG.ROUND : XG.CROSS;
    }
    // loops and long ramps follow the two roads for hundreds of cells: on a road that bends there (the ring round a city always does, a winding road)
    // they would cut across it or hang off it, so a bend over the reach of the ramps leaves a diamond (short ramps) or a plain flyover
    if (ty === XG.PARCLO || ty === XG.TRUMP || ty === XG.CLOVER || ty === XG.STACK) {
      const ch = (R, a, b) => { const [ax, az] = this.pt(R, a), [bx, bz] = this.pt(R, b), l = Math.hypot(bx - ax, bz - az) || 1; return [(bx - ax) / l, (bz - az) / l]; };   // chords: the turn over the reach, not the wiggle of the line
      const bend = (R, c) => { let m = 0; for (const d of [12, 24]) { if (!R.closed && (c - d < 0 || c + d > R.n - 1)) continue; const [ax, az] = ch(R, c - d, c), [bx, bz] = ch(R, c, c + d); m = Math.max(m, Math.acos(clamp(ax * bx + az * bz, -1, 1))); } return m; };
      if (ringJ || bend(A, iA) > Xing.bendMax || bend(B, iB) > Xing.bendMax) ty = hi >= 2 && ty !== XG.STACK ? XG.DIAM : hi >= 3 || rel > 12 ? XG.FLY : XG.DIAM;
    }
    // the ramps need room along both roads and away from the settlements
    const need = [0, 70, 0, 0, 300, 320, 420, 420, 420, 520][ty], ty0 = ty;
    if (need && (room < need + 48 || !ringJ && town < need * .8)) ty = ty === XG.ROUND ? XG.CROSS : hi >= 3 || rel > 12 ? XG.FLY : XG.CROSS;
    // two roads meet the ring close together: one level for the ring there (over both), or its holds would fight
    if (ringJ && (ty === XG.ROUND || ty === XG.CROSS || ty === XG.UNDER)) {
      const Rg = A.ring ? A : B, o = A.ring ? B : A, D = (XG_CLR / (RD_CLS[3].sl * RD_STEP) + 12) * RD_STEP, q = [];
      for (const C of Roads.cand(T, T._rn, x - D, z - D, x + D, z + D, [])) if (C !== o && !C.ring && C.cls <= 4) Roads.cross(Rg, C, q);
      for (let i = 0; i < q.length; i += 3) if (Math.hypot(q[i + 1] - x, q[i + 2] - z) < D) { ty = XG.FLY; break; }
    }
    if (Xing.dbg) Xing.dbg.push({ ty0, ty, room, town, sn, rel, cA, cB, ringJ: !!ringJ });
    const j = { x, z, A, B, iA, iB, ta, tb, sn, ty, st, up: -1, yA: 0, yB: 0, rr: 0, isl: [], rmp: null, key: A.key + '|' + B.key + '@' + Math.round(x) + ',' + Math.round(z) };
    if (ty === XG.CROSS || ty === XG.ROUND) {
      const y = pA != null ? pA : pB != null ? pB : rch(nB, rch(nA, yg)); j.yA = j.yB = y;
      if (ty === XG.ROUND) { j.rr = Math.max(RD_CLS[cA].w, RD_CLS[cB].w) + 18; j.isl.push({ x, z, ri: j.rr - 8, rr: j.rr, y }); }
      return j;
    }
    // grade separated: the ring and the road with the higher land around go over; the lower road keeps its level (or is cut into a ridge)
    let up = A.ring ? 0 : B.ring ? 1 : pA != null || nA && !nB ? 1 : pB != null || nB && !nA ? 0 : rel > 4 ? (fA > fB ? 0 : 1) : cA !== cB ? (cA > cB ? 0 : 1) : 0;
    if (ringJ && ty === XG.UNDER && (up ? pA : pB) - XG_CLR < (wet ? wlx + 7 : wlx + 3)) ty = j.ty = XG.FLY;   // no room under the ring: it goes over
    if (ringJ && ty === XG.UNDER) up = 1 - up;   // the ring dives under the road that comes into the city
    const fLo = up ? fA : fB, pLo = up ? pA : pB, pUp = up ? pB : pA, wmin = wet ? wlx + 7 : wlx + 3;
    let yLo = pLo != null ? pLo : Math.max(wmin, rch(up ? nA : nB, clamp(fLo, yg - XG_CLR, yg))), yUp = pUp != null && !(up ? B : A).ring ? Math.max(pUp, yLo + XG_CLR) : yLo + XG_CLR;
    if (ringJ && ty === XG.UNDER) { yUp = pUp; yLo = Math.max(wmin, pUp - XG_CLR); }
    j.up = up; if (up) { j.yB = yUp; j.yA = yLo; } else { j.yA = yUp; j.yB = yLo; }
    if (ty === XG.FLY && yUp <= yg + 4 && !ringJ) ty = j.ty = XG.UNDER;
    // the lower road runs deep in the mountain there (a bold road in its tunnel, 35_tunnel.js): no ramps can reach it, the upper road just passes over
    if (ty >= XG.DIAM && (up ? A : B).bold && y0n - yLo > TN_DEEP) ty = j.ty = XG.FLY;
   // the upper road stays on the ground and the lower one dives under it
    if (ty === XG.DUMB) {   // the two roundabouts on the minor road, one on each side of the major (their height comes with the ramps)
      const ax = A.cls >= B.cls, Y = ax ? B : A, cy = ax ? iB : iA, tY = ax ? tb : ta, tX = ax ? ta : tb, wX = RD_CLS[ax ? cA : cB].w, wY = RD_CLS[Y.cls].w, rr = wY + 14, dm = wX / Math.max(.42, sn) + 44;
      for (const sb of [1, -1]) { const c = this.arm(Y, cy, sb, dm + rr, [tX[0], tX[1]], 0); j.isl.push({ x: c.x, z: c.z, ri: rr - 8, rr, y: 0, sb }); }
    }
    return j;
  },
  // the holds of every junction on road r: { c (index), y, k (exact half width, points), kb (bridge half width), j }
  holds(T, N, r) {
    const H = [];
    for (const o of Rail.cand(T, r.x0, r.z0, r.x1, r.z1, Roads.cand(T, N, r.x0, r.z0, r.x1, r.z1, []))) for (const j of this.pair(T, N, r, o)) {
      // (a crossing of a track that a road makes as the greater road of its corridor does, Rail.junc j.sg, holds the track at its own height
      // since RL_TWIN_GW: taken for two roads of one corridor, it held the track at the greater road's height at the track's index, 5 cells
      // over the line 4 points from a level crossing, seed 4242)
      if (j.sg && !(T.gw >= RL_TWIN_GW && (j.A.rail || j.B.rail))) {   // two roads of one corridor (Xplan): the greater keeps its own profile, the lesser meets it at the height the greater has there
        if (j.sg === r) continue; Span.prof(T, N, j.sg); const f = j.sg === j.A ? j.iA : j.iB, y = this.hy(j.sg, f); H.push({ c: j.sg === j.A ? j.iB : j.iA, y, k: 2, kb: 0, j }); continue;
      }
      H.push(this.hk(r, j)); if (j.isl.length) r.isl = (r.isl || []).concat(j.isl);   // the lanes of the traffic go round the islands (74_town.js rdPath)
    }
    return H;
  },
  // the islands of the roundabouts on road r: the list holds() leaves in r.isl when the road is profiled, here on demand. A route laid over a
  // road not profiled yet found no r.isl and ran straight across the island (navi.test, seed 20261140 at 1467,-612): what a road is
  // must not depend on what was asked of it before
  isls(T, N, r) { return r.hy ? r.isl || [] : r.isl0 || (r.isl0 = this.isl1(T, N, r)); },
  // …worked out from the junctions of the road (their plans: 2 to 3 ms a road, 60 ms where an interchange is planned). A worker that
  // works out the heights of a far road sends this list with them (LodPool 'rdh', 74_town_far.js), so the page plans no junction
  // of a road it only shows cars on
  isl1(T, N, r) {
    const I = [];
    for (const o of Rail.cand(T, r.x0, r.z0, r.x1, r.z1, Roads.cand(T, N, r.x0, r.z0, r.x1, r.z1, []))) for (const j of this.pair(T, N, r, o)) if (!j.sg && j.isl.length) for (const s of j.isl) I.push(s);
    return I;
  },
  // the points of road r where another road is on its surface at its level (SP_WAY_GW, Span.span): a level junction, and the two roads
  // of a corridor whichever of them asks (the greater has no hold there: holds)
  meets(T, N, r) {
    const M = [];
    for (const o of Rail.cand(T, r.x0, r.z0, r.x1, r.z1, Roads.cand(T, N, r.x0, r.z0, r.x1, r.z1, []))) for (const j of this.pair(T, N, r, o)) if (!j.far && (j.sg || j.up < 0)) M.push(j.A === r ? j.iA : j.iB);
    return M;
  },
  // the hold of junction j on road r (geometry only, no profiles: the junctions of the railways ask for it, see jpin)
  hk(r, j) {
    // (wo: the half width of the other road; of a railway the bed it has at the crossing, worlds since RD_FIT_GW, Rail.bedW: the deck of
    // a road over a double line by the yard of a terminus was made for one track, 8 cells to either side, the bed is 34: the far
    // tracks cut the embankment of the road and it had no surface for 15 cells, seed 987654321 at 6283,4752)
    const me = j.A === r ? 0 : 1, c = me ? j.iB : j.iA, y = me ? j.yB : j.yA, oth = me ? j.A : j.B, wo = oth.rail && j.wb ? j.wb : RD_CLS[oth.ring ? 3 : oth.cls].w, sn = Math.max(.42, j.sn);
    // (an oblique crossing: the other road lies under the edges of this one over (wo + wu · cos) / sin of its length, which on the wide roads
    // is far more than wo / sin: a deck of wo / sin left the corners of the lower road under the embankment of the upper one)
    const wc = RD_CLS[r.ring ? 3 : r.cls].w * Math.sqrt(Math.max(0, 1 - j.sn * j.sn));
    let k, kb = 0;
    if (j.ty === XG.ROUND) k = (j.rr + 26) / RD_STEP;
    else if (j.up < 0) k = (wo + wc + 6) / sn / RD_STEP;
    else if (j.up === me) {   // the deck spans the lower road and its shoulders
      kb = j.far === 2 ? 0 : Math.max((wo + wc + 14) / sn / RD_STEP, this.reach(r, c, oth, me ? j.iA : j.iB, wo)); k = kb + 8 / sn / RD_STEP;   // (far 2: the lower road is in its tunnel, Xplan.base)
    }
    else k = (RD_CLS[r.cls].w + wo + 12) / sn / RD_STEP;
    return j.far ? { c, y, k, kb, j, free: 1 } : { c, y, k, kb, j };
  },
  // the nearest hold of a junction with another road (not a railway) on road R near index i, k0: the half width of the hold about to be
  // made there: { y, d (points between the two holds), s }. A railway crossing a few steps from an interchange (the ring over the road) took
  // its own height and left the road two levels it could not climb between: now the railway goes over or under the road at the level the
  // interchange holds it at. (Road junctions never ask about the railways, so there is no loop.)
  jpin(T, R, i, k0) {
    if (R.rail) return null; const s = RD_CLS[R.cls].sl * RD_STEP, M = Math.ceil(XG_CLR / s) + 8 + k0, D = M * RD_STEP + 120, [x, z] = this.pt(R, i), P = R.n - 1;
    let b = null;
    for (const C of Roads.cand(T, T._rn, x - D, z - D, x + D, z + D, [])) if (C !== R && !C.rail) for (const j of this.pair(T, T._rn, R, C)) {
      const h = this.hk(R, j); let d = Math.abs(i - h.c); if (R.closed) d = Math.min(d, P - d); d = Math.max(0, d - h.k - k0);
      if (d <= M && (!b || d < b.d)) b = { y: h.y, d, s };
    }
    return b;
  },
  // how far along road U (points from c) the lower road O (near its index co, half width wo) still passes under the cross-section of U, measured:
  // the formula of a straight crossing misses a lower road that bends towards the upper one (a railway curving under a motorway), and
  // there the lower road cut a slot through the embankment of the upper one
  reach(U, c, O, co, wo) {
    const wu = RD_CLS[U.ring ? 3 : U.cls].w + 3, lim = wo + 4, F = 40;
    const under = f => {
      const [px, pz] = this.pt(U, f), [tx, tz] = this.tan(U, f), ax = px + tz * wu, az = pz - tx * wu, bx = px - tz * wu, bz = pz + tx * wu, dx = bx - ax, dz = bz - az, ll = dx * dx + dz * dz;
      for (let g = Math.max(O.closed ? -1e9 : 0, co - F); g <= Math.min(O.closed ? 1e9 : O.n - 1, co + F); g += .25) {
        const [x, z] = this.pt(O, g), t = clamp(((x - ax) * dx + (z - az) * dz) / ll, 0, 1); if ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2 < lim * lim) return true;
      }
      return false;
    };
    let m = 0; for (let d = .5; d <= 24; d += .5) { const a = U.closed || c - d >= 0 ? under(c - d) : false, b = U.closed || c + d <= U.n - 1 ? under(c + d) : false; if (a || b) m = d; else if (d - m > 2) break; }
    return m + .6;   // (the deck begins half a step before its first point)
  },
  // the junctions whose middle is within the rectangle (and m around it)
  near4(T, N, x0, z0, x1, z1) {
    const m = 560, L = Roads.cand(T, N, x0 - m, z0 - m, x1 + m, z1 + m, []), out = [];
    for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) {
      const A = L[a], B = L[b]; if (A.x0 > B.x1 || B.x0 > A.x1 || A.z0 > B.z1 || B.z0 > A.z1) continue;
      for (const j of this.pair(T, N, A, B)) if (j.x > x0 - m && j.x < x1 + m && j.z > z0 - m && j.z < z1 + m && !out.includes(j)) out.push(j);
    }
    return out;
  },
  // ---- the ramps: roads of class 6 made from the two lines and their heights ----
  // a point on the arm of road R (index c, way sg) at distance d from the middle, moved by o cells towards the vector q;
  // dx, dz: the way along the arm away from the middle
  arm(R, c, sg, d, q, o) {
    const f = c + sg * d / RD_STEP, [x, z] = this.pt(R, f), [tx, tz] = this.tan(R, f), nx = -tz, nz = tx, k = nx * q[0] + nz * q[1] < 0 ? -1 : 1;
    return { x: x + nx * k * o, z: z + nz * k * o, dx: tx * sg, dz: tz * sg, y: R.hy ? this.hy(R, f) : 0, f };
  },
  // a cubic from p0 leaving along d0 to p3 arriving along d3
  bez(V, p0, d0, p3, d3, k0, k3) {
    const ax = p0.x + d0[0] * k0, az = p0.z + d0[1] * k0, bx = p3.x - d3[0] * k3, bz = p3.z - d3[1] * k3, L = Math.hypot(p3.x - p0.x, p3.z - p0.z) + k0 + k3, n = Math.max(4, Math.ceil(L / 6));
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; V.push(u * u * u * p0.x + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * p3.x, u * u * u * p0.z + 3 * u * u * t * az + 3 * u * t * t * bz + t * t * t * p3.z); }
  },
  ramps(T, N, j) {
    if (j.rmp) return j.rmp; const out = j.rmp = [];
    if (j.ty === XG.CROSS || j.ty === XG.FLY || j.ty === XG.UNDER) return out;
    const A = j.A, B = j.B; Span.prof(T, N, A); Span.prof(T, N, B);
    if (j.ty === XG.ROUND) { out.push(this.circle(T, j, 0, j.x, j.z, j.rr, j.yA)); return out; }
    if (j.lay) {   // a planned layout (Xplan): its lines, heights from the profiles of the roads they leave and join
      let n = 0; const Y = j.lay.Y;
      for (const s of j.isl) { const f = this.near(Y, s.x, s.z); s.y = this.hy(Y, f); out.push(this.circle(T, j, 10 + n++, s.x, s.z, s.rr, s.y)); }
      for (const q of j.lay.R) { const V = q.V, ys = this.hy(q.a, this.near(q.a, V[0], V[1])), ye = this.hy(q.b, this.near(q.b, V[V.length - 2], V[V.length - 1]));
        const r = this.ramp(T, j, n++, V, ys, ye, q.fly ? Math.max(j.yA, j.yB) + XG_CLR * q.fly : 0, q.fly); if (r) out.push(r); }
      return out;
    }
    // the major road (the ring, or the higher class) is X, the minor Y
    const ax = A.ring || !B.ring && A.cls >= B.cls, X = ax ? A : B, Y = ax ? B : A, cx = ax ? j.iA : j.iB, cy = ax ? j.iB : j.iA, tX = ax ? j.ta : j.tb, tY = ax ? j.tb : j.ta;
    const wX = RD_CLS[X.ring ? 3 : X.cls].w, wY = RD_CLS[Y.cls].w, sn = Math.max(.42, j.sn), ty = j.ty, h = hash2(Math.round(j.x), Math.round(j.z), 7718);
    const city = X.ring || Y.ring, out1 = sb => !city || ((tY[0] * sb) * (j.x - city.x) + (tY[1] * sb) * (j.z - city.z)) > 0;   // at a ring only the outer side has room
    let sbF = h < .5 ? 1 : -1; if (city) sbF = out1(1) ? 1 : -1;
    const Do = 2 * XG_RL + Math.max(wX, wY) / sn + 200, Dd = 250, dm = wX / sn + 44;
    let n = 0; const add = (V, ys, ye, fly, lev) => { const r = this.ramp(T, j, n++, V, ys, ye, fly, lev); if (r) out.push(r); return r; };
    const Q = []; for (const sa of [1, -1]) for (const sb of [1, -1]) Q.push([sa, sb]);
    const flys = [];
    for (const [sa, sb] of Q) {
      const u = [tX[0] * sa, tX[1] * sa], v = [tY[0] * sb, tY[1] * sb], mu = [-u[0], -u[1]], mv = [-v[0], -v[1]];
      let kinds;
      if (ty === XG.DIAM) kinds = city && !out1(sb) ? [] : ['diag'];
      else if (ty === XG.DUMB) kinds = ['dumb'];
      else if (ty === XG.PARCLO) kinds = sb === sbF ? ['loop', 'outer'] : city ? [] : ['diag'];
      else if (ty === XG.TRUMP) kinds = sb !== sbF ? [] : sa === 1 ? ['loop', 'outer'] : ['outer'];
      else if (ty === XG.CLOVER) kinds = ['loop', 'outer'];
      else kinds = ['outer', 'fly'];
      for (const k of kinds) {
        if (k === 'outer') { const p0 = this.arm(X, cx, sa, Do, v, wX + XG_RO), p3 = this.arm(Y, cy, sb, Do, u, wY + XG_RO), V = [p0.x, p0.z]; this.bez(V, p0, [-p0.dx, -p0.dz], p3, [p3.dx, p3.dz], Do * .2, Do * .2); add(V, p0.y, p3.y); }
        else if (k === 'diag' || k === 'dumb') {
          const p0 = this.arm(X, cx, sa, Dd + wY / sn, v, wX + XG_RO), V = [p0.x, p0.z], rr = wY + 14;
          let p3; if (k === 'dumb') { const c = this.arm(Y, cy, sb, dm + rr, u, 0); p3 = { x: c.x + u[0] * (rr - 2), z: c.z + u[1] * (rr - 2), y: c.y }; } else p3 = this.arm(Y, cy, sb, dm, u, wY + 2);
          this.bez(V, p0, [-p0.dx, -p0.dz], p3, mu, (Dd - dm) * .4, (Dd - dm) * .3); add(V, p0.y, p3.y);   // it leaves along the road where it leaves (a ring bends away from the crossing's tangent)
        }
        else if (k === 'loop') {
          const R = XG_RL, p0 = this.arm(X, cx, sa, R + wY / sn + XG_RO, v, wX + XG_RO), nx = -p0.dz, nz = p0.dx, kk = nx * v[0] + nz * v[1] < 0 ? -1 : 1, qx = p0.x + nx * kk * R, qz = p0.z + nz * kk * R, V = [p0.x, p0.z];
          const a0 = Math.atan2(p0.z - qz, p0.x - qx), sw = -p0.dx * (p0.z - qz) + p0.dz * (p0.x - qx) > 0 ? 1 : -1;   // the way round that leaves along the arm
          for (let s = 1; s <= 36; s++) { const a = a0 + sw * s / 36 * Math.PI * 1.5; V.push(qx + Math.cos(a) * R, qz + Math.sin(a) * R); }
          const p3 = this.arm(Y, cy, sb, R + wX / sn + XG_RO, u, wY + XG_RO), e = { x: V[V.length - 2], z: V[V.length - 1] }, ed = Math.hypot(p3.x - e.x, p3.z - e.z);
          if (ed > 4) this.bez(V, e, mv, p3, mv, ed * .35, ed * .35);
          add(V, p0.y, p3.y);
        }
        else if (k === 'fly') {   // a left turn over the middle, one level above the upper road, two where it crosses another one
          const D = 460, p0 = this.arm(X, cx, sa, D, mv, wX + XG_RO), p3 = this.arm(Y, cy, sb, D, mu, wY + XG_RO), V = [p0.x, p0.z]; this.bez(V, p0, [-p0.dx, -p0.dz], p3, [p3.dx, p3.dz], D * .62, D * .62);
          let lev = 1; for (const f of flys) if (f.lev === lev && this.hits(V, f.V)) lev++; for (const f of flys) if (f.lev === lev && this.hits(V, f.V)) lev++;
          flys.push({ V, lev }); add(V, p0.y, p3.y, Math.max(j.yA, j.yB) + XG_CLR * lev, lev);
        }
      }
      if (ty === XG.DUMB && sa === 1) { const c = this.arm(Y, cy, sb, dm + wY + 14, u, 0), s = j.isl.find(o => o.sb === sb); s.y = c.y; out.push(this.circle(T, j, 10 + (sb > 0 ? 0 : 1), s.x, s.z, s.rr, c.y)); }
    }
    return out;
  },
  // do two polylines cross
  hits(V, W) {
    for (let i = 0; i + 3 < V.length; i += 2) for (let k = 0; k + 3 < W.length; k += 2) {
      const x1 = V[i], z1 = V[i + 1], x2 = V[i + 2], z2 = V[i + 3], x3 = W[k], z3 = W[k + 1], x4 = W[k + 2], z4 = W[k + 3], den = (x2 - x1) * (z4 - z3) - (z2 - z1) * (x4 - x3); if (!den) continue;
      const t = ((x3 - x1) * (z4 - z3) - (z3 - z1) * (x4 - x3)) / den, u = ((x3 - x1) * (z2 - z1) - (z3 - z1) * (x2 - x1)) / den; if (t > 0 && t < 1 && u > 0 && u < 1) return true;
    }
    return false;
  },
  // a ramp from its line: heights from ys to ye (held at both ends while it runs beside the main road), a hump to peak for a fly
  ramp(T, j, k, V, ys, ye, peak, lev) {
    const r = Roads.mk('x' + j.key + ':' + k, 6, V, null, null), n = r.n; if (n < 3) return null;
    const C = RD_CLS[6], hy = r.hy = new Float32Array(n), br = r.br = new Uint8Array(n), gn = r.gn = new Float32Array(n), wl = r.wl = new Float32Array(n), s = (peak ? 1 / 7 : C.sl) * RD_STEP, ho = 3;
    for (let i = 0; i < n; i++) {
      const f = clamp((i - ho) / Math.max(1, n - 1 - 2 * ho), 0, 1), b = ys + (ye - ys) * (.4 * f + .6 * f * f * (3 - 2 * f));
      hy[i] = peak ? Math.max(b, Math.min(peak, ys + s * Math.max(0, i - ho), ye + s * Math.max(0, n - 1 - ho - i))) : b;
      gn[i] = T.nat(r.px[i], r.pz[i]); wl[i] = WL;
    }
    // where it runs beside a main road (side by side, the two asphalts touching) the ramp is at that road's height: it leaves and joins it
    // as a lane does, never a step or a lane over a lane; between those stretches it climbs within its slope
    // (only the stretches at its two ends, where it leaves or joins: further on it may run beside a road it has already left, at its own height)
    const fx = [], bes = new Float32Array(n).fill(NaN), ovl = new Uint8Array(n), bro = new Uint8Array(n);
    for (const R of [j.A, j.B]) { const wM = RD_CLS[R.ring ? 3 : R.cls].w; for (let i = 0; i < n; i++) {
      const f = this.near(R, r.px[i], r.pz[i]), [x, z] = this.pt(R, f), d = Math.hypot(x - r.px[i], z - r.pz[i]) - wM - C.w, [ax, az] = this.tan(R, f), [bx, bz] = this.tan(r, i);
      if (d < 5 && Math.abs(ax * bx + az * bz) > .85) { bes[i] = this.hy(R, f); ovl[i] = d < 0 ? 1 : 0; bro[i] = R === j.A ? 1 : 2; }
    } }
    // the taper where it leaves: ho + 1 points, and on as long as the two asphalts still overlap (a ramp that curves away slowly ran a step
    // or two below the edge of its road, and the road's edge stood up as a kerb across the ramp)
    // (beside two different roads: only as far as the rest of the ramp can still climb between the two)
    let a0 = 0, b0 = n - 1, a1 = 0, b1 = n - 1;
    while (a0 < n && !isNaN(bes[a0]) && a0 <= ho) a0++; a1 = a0; while (a1 < n && !isNaN(bes[a1]) && ovl[a1]) a1++;
    while (b0 > 0 && !isNaN(bes[b0]) && b0 >= n - 1 - ho) b0--; b1 = b0; while (b1 > 0 && !isNaN(bes[b1]) && ovl[b1]) b1--;
    while (a1 > 0 && b1 < n - 1 && (a1 > a0 || b1 < b0) && bro[a1 - 1] !== bro[b1 + 1] && (b1 - a1) * s < Math.abs(bes[a1 - 1] - bes[b1 + 1]) + 2) { if (a1 - a0 >= b0 - b1 && a1 > a0) a1--; else b1++; }
    for (let i = 0; i < a1; i++) fx.push(i, bes[i]);
    for (let i = n - 1; i > b1; i--) fx.push(i, bes[i]);
    if (fx.length) for (let i = 0; i < n; i++) {
      let lo = -1e9, hi = 1e9, bm = 1e9, by = hy[i];
      for (let q = 0; q < fx.length; q += 2) { const m = Math.abs(i - fx[q]) * s, y = fx[q + 1]; if (y - m > lo) lo = y - m; if (y + m < hi) hi = y + m; if (m < bm) { bm = m; by = y; } }
      hy[i] = lo <= hi ? clamp(hy[i], lo, hi) : by;
    }
    for (let i = 0; i < n; i++) {
      const g = gn[i];
      if (hy[i] - Math.max(g, WL + 3) > (peak ? SP_BRH : 30) || g < WL - 1) br[i] = 1;   // ramps stand on embankments unless the land falls away
    }
    // over the main roads: a bridge where it passes higher than a vehicle
    // (and over any other road or track it crosses: a lane of a village, a railway under the loop of a cloverleaf; without a deck the ramp
    // had a hole down to that road there)
    const q = [], over = [j.A, j.B];
    for (const C of Rail.cand(T, r.x0, r.z0, r.x1, r.z1, Roads.cand(T, T._rn, r.x0, r.z0, r.x1, r.z1, []))) if (C !== j.A && C !== j.B && (C.rail || C.cls <= 4)) { q.length = 0; Roads.cross(r, C, q); if (q.length) { if (C.rail) Rail.prof(T, T._rn, C); else Span.prof(T, T._rn, C); over.push(C); } }
    for (const R of over) { const w = RD_CLS[R.ring ? 3 : R.cls].w + 6; for (let i = 0; i < n; i++) { const f = this.near(R, r.px[i], r.pz[i]), [x, z] = this.pt(R, f); if (Math.hypot(x - r.px[i], z - r.pz[i]) < w && hy[i] > this.hy(R, f) + 10) { br[i] = 1; if (i) br[i - 1] = 1; if (i + 1 < n) br[i + 1] = 1; } } }
    r.ramp = 1; r.j = j; r.lev = lev | 0; Span.runs(T, r); return r;
  },
  // a roundabout ring (closed, at the height y)
  circle(T, j, k, x, z, R, y) {
    const n = Math.max(24, Math.round(TAU * R / 10)), V = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU; V.push(x + Math.cos(a) * R, z + Math.sin(a) * R); }
    const r = Roads.mk('x' + j.key + ':o' + k, 6, V, null, null, true); r.hy = new Float32Array(r.n).fill(y); r.br = new Uint8Array(r.n); r.gn = new Float32Array(r.n).fill(y); r.wl = new Float32Array(r.n).fill(WL); r.ramp = 1; r.j = j; r.rnd = 1; Span.runs(T, r); return r;
  },
  // the junctions in a radius (tests, screenshots)
  find(T, x, z, R, ty) {
    if (!Roads.ok(T)) return []; const N = T._rn || Roads.init(T), q0 = T.q, w0 = WL; T.q = 0;
    const out = this.near4(T, N, x - R, z - R, x + R, z + R).filter(j => (ty == null || j.ty === ty) && Math.abs(j.x - x) < R && Math.abs(j.z - z) < R).map(j => ({ j, x: j.x, z: j.z, y: Math.max(j.yA, j.yB), ty: j.ty, name: XG_NAME[j.ty] }));
    T.q = q0; WL = w0; return out;
  },
};

// ---- the interchange planner ----
// Before, every pair of crossing roads chose its junction alone and drew its ramps blind: two roads leaving a city side by side met its ring
// forty cells apart and got two interchanges on top of each other, ramps ran over other roads and railways a storey too low, loops were
// tighter than the roads they joined. Now a junction is planned the way a road engineer lays one out:
//  1. NODE. Every crossing of the main roads within XP_LINK of another one belongs to the same node, planned as a whole: the most
//     important crossing (the classes of its two roads) gets the interchange, the others are plain grade separations or level crossings
//     at heights that agree with it; a road running alongside the primary one (two roads of one town leaving it the same way) passes
//     under the same deck.
//  2. CANDIDATES by the functions of the two roads: two motorways a system interchange (cloverleaf, stack, partial cloverleaf), a motorway
//     and a road a service one (diamond, dumbbell, partial cloverleaf, a trumpet where the road ends there), a track meets nothing (it
//     goes over or under), two small roads at grade (crossroads, roundabout); very skewed crossings get no ramps.
//  3. GEOMETRY by design rules: ramps leave and join along their roads (tapers), curves no tighter than XP_RMIN (loops) or XP_RDIAG,
//     climbs within the ramp grade with the levels apart by XG_CLR, all in a few sizes per kind.
//  4. CRITIC: each layout is laid on approximate heights and checked point by point: a ramp that would cross another road or ramp at less
//     than XP_CLR, run into a settlement, the home or off its grade is dropped (its movements are lost); the rest is priced (length,
//     bridges, walls between roads at different heights, earthwork, lost movements) and the cheapest layout wins, a hash keeping some
//     variety among near equals.
// Everything is a pure function of the road lines and the natural land, the same whichever road asks first.
const XP_LINK = 240, XP_CLR = 20, XP_RMIN = 104, XP_RDIAG = 56;
const Xplan = {
  // the crossings of a pair (in the order of their keys), each once: { A, B, x, z, iA, iB, key }
  xs(T, N, A, B) {
    if (A.key > B.key) { const t = A; A = B; B = t; }
    const M = N.xs || (N.xs = new Map()), k = A.key + '|' + B.key; let L = M.get(k); if (L) return L;
    L = []; M.set(k, L); const o = []; Roads.cross(A, B, o);
    // (two roads that cross twice within 160 cells make one junction of it. A road and a railway do not, worlds since XS_RAIL_GW: a
    // crossing of theirs takes a road's width of the track, and a track that turned back in a hairpin crossed its road again 73
    // cells past their level crossing with nothing decided there, the road 4 cells over the rails: seed 987654321 at 3968,2913)
    const D = T.gw >= XS_RAIL_GW && !A.rail !== !B.rail ? XS_RAIL : 160;
    for (let q = 0; q < o.length; q += 3) { const x = o[q + 1], z = o[q + 2]; if (L.some(c => Math.hypot(c.x - x, c.z - z) < D)) continue; L.push({ A, B, x, z, iA: Xing.near(A, x, z), iB: Xing.near(B, x, z), key: k + '@' + Math.round(x) + ',' + Math.round(z) }); }
    return L;
  },
  main(r) { return !r.rail && !r.ramp && r.cls <= 4; },
  // the crossings of road R with the other main roads: [{ f (fractional index on R), c (the crossing) }]
  xr(T, N, R) {
    const M = N.xrm || (N.xrm = new Map()); let L = M.get(R.key); if (L) return L; L = [];
    for (const O of new Set(Roads.cand(T, N, R.x0, R.z0, R.x1, R.z1, []))) { if (O === R || !this.main(O) || R.ring && O.ring) continue; for (const c of this.xs(T, N, R, O)) L.push({ f: c.A === R ? c.iA : c.iB, c }); }
    L.sort((a, b) => a.f - b.f); M.set(R.key, L); return L;
  },
  // the rank of a crossing among its neighbours: the classes of its roads (a corridor of two roads of one town ranks last), then its key
  rank(c) { const a = c.A.ring ? 3 : c.A.cls, b = c.B.ring ? 3 : c.B.cls, sib = !c.A.ring && !c.B.ring && [c.A.a, c.A.b].some(s => s && (s === c.B.a || s === c.B.b)); return Math.max(a, b) * 10 + Math.min(a, b) + (c.A.ring || c.B.ring ? 0 : .5) - (sib ? 30 : 0); },
  above(c, o) { const a = this.rank(c), b = this.rank(o); return a > b || a === b && c.key < o.key; },
  // the room along road R from the crossing c0 (index c) on way sg (cells): up to the next junction on that road, less what it takes:
  // a junction that ranks above takes what its ramps need there, one below is left room for a plain bridge (so of two interchanges
  // close together the greater is laid out in full and the lesser takes the rest, never two halves that both fail)
  room(T, N, R, c, sg, nd, c0) {
    const P = R.n - 1; let m = R.closed ? 1e9 : (sg > 0 ? P - c : c) * RD_STEP;
    for (const { f, c: o } of this.xr(T, N, R)) {
      if (nd.cs.includes(o)) continue; let d = (f - c) * sg; if (R.closed) d = ((d % P) + P) % P; else if (d <= 0) continue; d *= RD_STEP; if (d >= m + 600) continue;
      let take = 90;
      if (this.above(o, c0)) { const on = this.node(T, N, o), oj = on.J.get(o.key), e = oj && oj.lay && oj.lay.ext && oj.lay.ext.get(R.key + (sg > 0 ? '-' : '+')); take = Math.max(90, (e || 0) + 30); }
      m = Math.min(m, d - take);
    }
    return m;
  },
  // the junction of a crossing (a railway: Rail.junc as before)
  // (A JUNCTION ASKED WHILE IT IS PLANNED. The heights of a junction wait for the railways beside it (Rail.meet), a railway for the sea
  // lanes over its line (Seaway.lift), a lane for its harbour, and a harbour reads the footpaths round it (Port.plans), whose lines go
  // round the islands of the junctions (Roads.walk): of this very junction when it lies near that harbour. Its node is in the map before
  // its plan is made, so the footpath was handed a junction that was not there and Xing.near4 threw on every read of the place (seed
  // 4242 at -7822,12246; seed 7084201 desert, build 609). When the harbour is asked first the same junction is planned inside the
  // harbour's work, without the lanes of that harbour (38_seaway.js: blind), and that is the world such a place has. So a junction asked
  // by a harbour being worked out (T._pf) while its node is busy is planned then and there in a node of its own, which takes the place
  // of the busy one for good: the plan that was under way is dropped when it ends (Xplan.node), and the world is one world whichever
  // was asked first. Anything else that asks a busy node for a junction not made yet is counted (Xplan.void, tools/xreenter.test.mjs
  // holds it at 0) and is given none: Xing.pair leaves it out)
  junc(T, N, c) {
    if (c.A.rail || c.B.rail) return Rail.junc(Xing, T, c.A, c.B, c.iA, c.iB, c.x, c.z);
    let nd = this.node(T, N, c);
    if (nd.busy && !nd.sea && T._pf) { const b = { cs: nd.cs, J: new Map(), busy: 1, sea: 1 }; for (const o of b.cs) N.xn.set(o.key, b); this.plan(T, N, b); b.busy = 0; nd = b; }
    const j = nd.J.get(c.key); if (!j) this.void = (this.void || 0) + 1;
    return j;
  },
  // the node of crossing c0: every crossing of main roads linked to it by steps under XP_LINK
  node(T, N, c0) {
    const M = N.xn || (N.xn = new Map()); let nd = M.get(c0.key); if (nd) return nd;
    const cs = [c0], seen = new Set([c0.key]), D = XP_LINK;
    for (let q = 0; q < cs.length && cs.length < 12; q++) {
      const c = cs[q], L = [...new Set(Roads.cand(T, N, c.x - D, c.z - D, c.x + D, c.z + D, []))].filter(r => this.main(r));
      for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) {
        const A = L[a], B = L[b]; if (A.ring && B.ring || A.x0 > B.x1 || B.x0 > A.x1 || A.z0 > B.z1 || B.z0 > A.z1) continue;
        for (const e of this.xs(T, N, A, B)) if (!seen.has(e.key) && Math.hypot(e.x - c.x, e.z - c.z) < D) { seen.add(e.key); cs.push(e); }
      }
    }
    cs.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
    nd = { cs, J: new Map(), busy: 1 }; for (const c of cs) M.set(c.key, nd);
    this.plan(T, N, nd); nd.busy = 0; return M.get(c0.key);   // (the node that stands: Xplan.junc)
  },
  // what a crossing is: classes, held and free heights, angle, room (old make, before the choice of the kind)
  base(T, N, c) {
    const A = c.A, B = c.B, iA = c.iA, iB = c.iB, x = c.x, z = c.z, X = Xing;
    const ta = X.tan(A, iA), tb = X.tan(B, iB), sn = Math.abs(ta[0] * tb[1] - ta[1] * tb[0]), y0n = T.nat(x, z), wet = y0n < WL - 1, yg = wet ? WL + 7 : Math.max(WL + 3, y0n);
    const pA = X.pin(A, iA), pB = X.pin(B, iB), fA = pA != null ? pA : X.free(T, A, iA), fB = pB != null ? pB : X.free(T, B, iB);
    const nA = pA == null ? X.npin(A, iA) : null, nB = pB == null ? X.npin(B, iB) : null;
    const cA = A.ring ? 3 : A.cls, cB = B.ring ? 3 : B.cls, lo = Math.min(cA, cB), hi = Math.max(cA, cB), h = hash2(Math.round(x), Math.round(z), 7717), rel = Math.abs(fA - fB), ringJ = A.ring || B.ring;
    let near = 1e9, st = ''; for (const s of [A.a, A.b, B.a, B.b, A.ring, B.ring]) if (s) { const d = Math.hypot(x - s.x, z - s.z) - s.R; if (d < near) { near = d; st = s.style; } }
    // the legs: a road that ends close by (a road into a town ends at its edge) has one arm there, not two
    const leg = (R, i) => R.closed ? 2 : (i * RD_STEP > 140 ? 1 : 0) + ((R.n - 1 - i) * RD_STEP > 140 ? 1 : 0);
    // two roads of one settlement that leave it the same way cross each other at a shallow angle, again and again: they are one
    // corridor (Span.sib lays the lesser at the heights of the greater), so they meet level, never one over the other
    // (and two such roads that run side by side up to the crossing and only part there: the crossing is where the corridor forks)
    const same = !ringJ && [A.a, A.b].some(s => s && (s === B.a || s === B.b)), wAB = RD_CLS[A.cls].w + RD_CLS[B.cls].w;
    const fork = same && [-1, 1].some(g => [3, 6, 9].some(d => { const f = iA + g * d; if (f < 0 || f > A.n - 1) return false; const [px, pz] = X.pt(A, f), [qx, qz] = X.pt(B, X.near(B, px, pz)); return Math.hypot(px - qx, pz - qz) < wAB; }));
    // (worlds since RD_FIT_GW) and two lesser roads that leave one greater road at the same place (Roads.fork), one to each side: their
    // ends cross on the greater road, and that crossing is part of their junction with it, at its height. Planned as a crossing of its
    // own it was held at the level of the land while the greater passed on a bank 9 cells over it: one of the two met the greater, the
    // other ran under its deck (seed 20261129 at -116,2551)
    // (worlds since RD_FIT_GW) two roads far apart in height where their lines cross, each by its free profile (Span.base): one on its
    // viaduct over a valley or on the land over the other's tunnel. They pass each other there, each at its own height, and no junction
    // is planned: a junction holds its two roads a storey apart (or level, in a corridor), which took a viaduct 115 cells down to
    // the road in the valley under it, or a road of the valley up onto the viaduct (seed 987654321 at 963,3109).
    // { up (0 A, 1 B), yA, yB, tn: the lower one is in its tunnel there, no deck is needed over it }
    let far = null;
    if (T.gw >= RD_FIT_GW && !ringJ && pA == null && pB == null) {
      const bA = Span.base(T, A), bB = Span.base(T, B), at = (h, i) => { const a = Math.max(0, Math.min(h.length - 2, Math.floor(i))), f = i - a; return h[a] * (1 - f) + h[a + 1] * f; }, hA = at(bA.hy, iA), hB = at(bB.hy, iB);
      // (worlds since TN_GORGE_GW: and a road in its tunnel under the other as soon as a storey lies between them. No ramp reaches a
      // tunnel, and the levels of a junction are those of the land over it: a motorway 68 cells under a mountain and a track on top
      // of it, 36 apart by their free profiles, were "near", and the motorway was planned over the track, 92 cells up out of its
      // tunnel onto the summit, seed 4242 at 4424,-128)
      const lo = hA > hB ? bB : bA, il = hA > hB ? iB : iA, tn = at(lo.gn, il) - Math.min(hA, hB) > TN_DEEP, d = Math.abs(hA - hB);
      if (d > XG_CLR + XP_FAR || T.gw >= TN_GORGE_GW && tn && d >= XG_CLR) far = { up: hA > hB ? 0 : 1, yA: hA, yB: hB, tn };
    }
    const tri = T.gw >= RD_FIT_GW && same && !!A.fk && !!B.fk && [0, 1].some(e => A.fk[e] && (e ? iA > A.n - 4 : iA < 3) && [0, 1].some(q => B.fk[q] && B.fk[q].r === A.fk[e].r && (q ? iB > B.n - 4 : iB < 3)));
    const sib = !far && (same && (sn < .6 || fork) || tri);
    // (worlds since XS_REACH_GW) what each road can reach here from the grounds of its two places (Xing.cone), for Xplan.reach
    let kA = null, kB = null; if (T.gw >= XS_REACH_GW && !far && !sib) { const sm = Math.max(.42, sn), cs = Math.sqrt(Math.max(0, 1 - sn * sn)), wA = RD_CLS[cA].w, wB = RD_CLS[cB].w; kA = X.cone(A, iA, (wB + wA * cs + 6) / sm / RD_STEP); kB = X.cone(B, iB, (wA + wB * cs + 6) / sm / RD_STEP); }
    return { far, c, A, B, iA, iB, x, z, ta, tb, sn, y0n, wet, yg, pA, pB, fA, fB, nA, nB, kA, kB, cA, cB, lo, hi, h, rel, ringJ, st, sib, lgA: leg(A, iA), lgB: leg(B, iB), imp: hi * 10 + lo + (ringJ ? 0 : .5) - (sib ? 30 : 0) };
  },
  // the kinds worth trying at a crossing, the first the usual one
  cands(b) {
    const { pA, pB, nA, nB, ringJ, sn, hi, lo, rel, h, st, lgA, lgB, A, B } = b, eu = st === 'euro' || st === 'nordic' || st === 'brick' || st === 'medit';
    if (b.far) return [XG.FLY];
    if (b.sib) return [XG.CROSS];
    if ((pA != null || nA) && (pB != null || nB) && !ringJ) return hi < 2 ? [XG.CROSS] : [XG.ROUND, XG.CROSS];   // inside the skirts of settlements: a street crossing
    // a road into the city of the ring is held at the city's level where it crosses the ring, and so is the ring: neither can get a
    // storey away from the other within the few steps to the city's edge and to the next road on the ring, so they meet level, on a
    // roundabout (the ring collects what arrives); a road that only passes the city keeps its interchange
    if (ringJ) { const po = A.ring ? pB : pA, rg = (A.ring || B.ring); if (po != null && Math.abs(po - rg.y) < 2) return [XG.ROUND]; }
    if (ringJ) { const o = A.ring ? B : A; return o.cls <= 1 ? [XG.FLY] : o.cls === 2 ? [XG.DIAM, XG.PARCLO].concat(eu ? [XG.DUMB] : []) : [XG.PARCLO, XG.DIAM, XG.CLOVER]; }
    if (sn < .5) return hi >= 3 || rel > 12 ? [XG.FLY] : [XG.CROSS];   // too skewed for ramps: they would cut across each other and the roads
    if (hi <= 1) return rel > 14 ? [XG.FLY] : [XG.CROSS];
    if (lo === 1) return hi === 2 && rel <= 12 ? [XG.CROSS] : [XG.FLY];   // a track: level with a road, over or under a motorway (no access)
    if (hi === 2) return rel > 12 ? [XG.FLY] : h < .72 ? [XG.ROUND] : [XG.CROSS];
    const three = Math.min(lgA, lgB) < 2;   // one road ends here: a three-legged junction
    if (lo === 2) return three ? [XG.TRUMP, XG.DIAM] : [XG.DIAM, XG.PARCLO].concat(eu ? [XG.DUMB] : []);
    return three ? [XG.TRUMP, XG.PARCLO] : [XG.CLOVER, XG.PARCLO, XG.STACK];
  },
  // the levels of a junction of kind ty (old make, after the choice of the kind); up: force which road goes over (0 A, 1 B), yU: and its level
  lev(T, b, ty, up, yU) { const j = this.lev0(T, b, ty, up, yU); return (b.kA || b.kB) && yU == null ? this.reach(T, b, j, up) : j; },
  // (worlds since XS_REACH_GW) junction j of crossing b brought inside what its two roads can reach from the grounds of their places
  // (b.kA, b.kB: Xing.cone). Level: at a height both can have; where there is none they pass apart. Apart: each of the two
  // arrangements (as decided, and the other road over unless up is asked) is brought inside with a storey between the roads, and
  // the one that moves the two roads least from what the land asked is taken, the decided one first
  reach(T, b, j, up) {
    const a = b.kA || { lo: -1e9, hi: 1e9 }, c = b.kB || { lo: -1e9, hi: 1e9 }, wmin = b.wet ? WL + 7 : WL + 3;
    if (j.up < 0) { const lo = Math.max(a.lo, c.lo, wmin), hi = Math.min(a.hi, c.hi); if (j.yA >= lo - SP_TOL && j.yA <= hi + SP_TOL) return j;
      if (lo <= hi) { const y = clamp(j.yA, lo, hi), o = this.lev0(T, b, j.ty, null, y); return o; }
      j = this.lev0(T, b, XG.FLY, up); }
    const tryUp = (n) => { const u = n.up, U = u ? c : a, D = u ? a : c, y0U = u ? n.yB : n.yA, y0D = u ? n.yA : n.yB; let yD = clamp(y0D, Math.max(D.lo, Math.min(wmin, D.hi)), D.hi), yU = clamp(y0U, U.lo, U.hi);
      if (yU - yD < XG_CLR) { yD = Math.max(D.lo, Math.min(yD, yU - XG_CLR)); if (yU - yD < XG_CLR) yU = Math.min(U.hi, yD + XG_CLR); }
      return { n, yU, yD, ok: yU - yD >= XG_CLR - SP_TOL, sc: Math.abs(yU - y0U) + Math.abs(yD - y0D) }; };
    const p = tryUp(j); if (p.ok && p.sc < .01) return j;
    const q = up == null && !b.ringJ ? tryUp(this.lev0(T, b, j.ty === XG.UNDER ? XG.FLY : j.ty, j.up ? 0 : 1)) : null, w = q && q.ok && (!p.ok || q.sc + 2 < p.sc) ? q : p; if (!w.ok) return j;
    const n = w.n, o = Object.assign({}, n, { ty: n.ty === XG.FLY || n.ty === XG.UNDER ? (w.yU <= b.yg + 4 && !b.ringJ ? XG.UNDER : XG.FLY) : n.ty }); if (n.up) { o.yB = w.yU; o.yA = w.yD; } else { o.yA = w.yU; o.yB = w.yD; }
    return o;
  },
  lev0(T, b, ty, up, yU) {
    const { c, A, B, iA, iB, x, z, ta, tb, sn, wet, yg, pA, pB, fA, fB, nA, nB, cA, cB, rel, ringJ, st, y0n } = b, wlx = WL;
    const rch = (n, y) => n ? clamp(y, n.y - n.d * n.s, n.y + n.d * n.s) : y;
    const j = { x, z, A, B, iA, iB, ta, tb, sn, ty, st, up: -1, yA: 0, yB: 0, rr: 0, isl: [], rmp: null, key: c.key, lay: null };
    if (b.far) { j.ty = XG.FLY; j.up = b.far.up; j.yA = b.far.yA; j.yB = b.far.yB; j.far = b.far.tn ? 2 : 1; return j; }
    if (ty === XG.CROSS || ty === XG.ROUND) {
      const y = yU != null ? yU : pA != null ? pA : pB != null ? pB : rch(nB, rch(nA, yg)); j.yA = j.yB = y;
      if (ty === XG.ROUND) { j.rr = Math.max(RD_CLS[cA].w, RD_CLS[cB].w) + 18; j.isl.push({ x, z, ri: j.rr - 8, rr: j.rr, y }); }
      return j;
    }
    if (up == null) up = this.side(T, b);
    if (up == null) up = A.ring ? 0 : B.ring ? 1 : pA != null || nA && !nB ? 1 : pB != null || nB && !nA ? 0 : rel > 4 ? (fA > fB ? 0 : 1) : cA !== cB ? (cA > cB ? 0 : 1) : 0;
    const fLo = up ? fA : fB, pLo = up ? pA : pB, pUp = up ? pB : pA, wmin = wet ? wlx + 7 : wlx + 3;
    let yLo = pLo != null ? pLo : Math.max(wmin, rch(up ? nA : nB, clamp(fLo, yg - XG_CLR, yg))), yUp = pUp != null && !(up ? B : A).ring ? Math.max(pUp, yLo + XG_CLR) : yLo + XG_CLR;
    // (worlds since RD_FIT_GW) a railway that crosses the lower road under the deck or a few points beyond it: the lower road is held at
    // this level over the whole of its hold, 10 points either side under a motorway at a shallow angle, so it takes the level it can
    // meet the track from (Rail.meet: the track's own grade line, which no junction moves), and the upper road passes over both.
    // Decided from the land alone, a dirt road lay on the ground under a motorway and a track crossed it 4 points on, on a bank 6
    // cells high: the crossing was decided 24 over the track, the road never left the ground, and the bank of the track stood
    // across it, a wall of stone 24 high on the way to three villages (seed 567378838 at 1631,1569)
    if (T.gw >= RD_FIT_GW && pLo == null && yU == null && !ringJ) {
      const y = Rail.meet(Xing, T, up ? A : B, up ? iA : iB, (RD_CLS[up ? cA : cB].w + RD_CLS[up ? cB : cA].w + 12) / Math.max(.42, sn) / RD_STEP, yLo);
      if (y !== yLo) { yLo = Math.max(wmin, rch(up ? nA : nB, y)); yUp = pUp != null ? Math.max(pUp, yLo + XG_CLR) : yLo + XG_CLR; }
    }
    if (yU != null) { yUp = yU; if (pLo == null) yLo = Math.min(yLo, yUp - XG_CLR); }
    j.up = up; if (up) { j.yB = yUp; j.yA = yLo; } else { j.yA = yUp; j.yB = yLo; }
    if (ty === XG.FLY && yUp <= yg + 4 && !ringJ) j.ty = XG.UNDER;
    if (j.ty >= XG.DIAM && (up ? A : B).bold && y0n - yLo > TN_DEEP) j.ty = XG.FLY;   // the lower road deep in its tunnel: no ramps reach it
    return j;
  },
  // which road goes over (0 A, 1 B) when a railway close by decides it: a road that passes under (over) a ring and a few steps on has
  // to cross a track over (under) it would need a climb its slope cannot make there; of the two ways the one whose road reaches the
  // heights the tracks leave it (a track itself moves only within the slack its platforms give it). null: no railway decides
  side(T, b) {
    const { A, B, iA, iB } = b, c = [0, 0];
    for (const up of [0, 1]) {
      const j = this.lev(T, b, XG.FLY, up);
      for (const [R, i, y] of [[A, iA, j.yA], [B, iB, j.yB]]) {
        if (R.ring) continue; const s = RD_CLS[R.cls].sl * RD_STEP, D = Math.ceil(2 * XG_CLR / s) + 4, E = D * RD_STEP, [x, z] = Xing.pt(R, i);
        for (const L of Rail.cand(T, x - E, z - E, x + E, z + E, [])) {
          const o = []; Roads.cross(R, L, o);
          for (let q = 0; q < o.length; q += 3) { const d = Math.abs(Xing.near(R, o[q + 1], o[q + 2]) - i); if (d > D) continue; const iL = Xing.near(L, o[q + 1], o[q + 2]), yr = Rail.yat(T, L, iL, 1);
            // (worlds since RD_FIT_GW: a small road may also cross the track on the level, Rail.level: priced as two storeys only, the
            // dirt road went over the motorway to clear a track it could have met on the ground)
            const ov = Math.abs(yr + XG_CLR - y), un = Math.abs(yr - XG_CLR - y), lv = T.gw >= RD_FIT_GW && Rail.level(Xing, T, L, iL, R, Xing.near(R, o[q + 1], o[q + 2])) ? Math.abs(yr - y) : 1e9, m = Math.min(ov, un, lv);
            c[up] += Math.max(0, m - Math.max(0, d - 3) * s - Rail.slack(T, L, iL, m === lv ? y - yr : ov < un ? y - XG_CLR - yr : y + XG_CLR - yr)); }
        }
      }
    }
    return c[0] === c[1] ? null : c[0] < c[1] ? 0 : 1;
  },
  // ---- the plan of a node ----
  // of two roads of one corridor the one whose heights the other takes (as Span.sib: the ring, the higher class, the lower key)
  great(A, B) { return A.ring ? A : B.ring ? B : A.cls !== B.cls ? (A.cls > B.cls ? A : B) : A.key < B.key ? A : B; },
  plan(T, N, nd) {
    const L = nd.cs.map(c => this.base(T, N, c)); L.sort((a, b) => b.imp - a.imp || (a.c.key < b.c.key ? -1 : 1));
    const P = L[0], X = Xing;
    // the primary crossing: every kind it may have, each in its sizes, laid out and judged
    let best = null;
    for (const ty of this.cands(P)) {
      const j = this.lev(T, P, ty); if (j.ty < XG.DIAM) { const sc = (ty === this.cands(P)[0] ? 0 : 50) + (j.ty === XG.FLY || j.ty === XG.UNDER ? this.lost(P, null) : 0); if (!best || sc < best.sc) best = { j, sc }; continue; }
      for (const prm of this.sizes(j.ty)) { const lay = this.lay(T, N, nd, P, j, prm), sc = this.judge(T, N, nd, P, j, lay); if (this.dbg) this.dbg.push([P.c.key, XG_NAME[j.ty], prm, lay.R.length, Math.round(sc), lay.why]); if (!best || sc < best.sc) best = { j: Object.assign({}, j, { lay, isl: lay.isl }), sc }; }
    }
    // no ramp left: a plain grade separation
    if (best.j.lay && !best.j.lay.R.length) best.j = Object.assign(this.lev(T, P, XG.FLY), { lay: null });
    if (P.sib) best.j.sg = this.great(P.A, P.B);
    nd.J.set(P.c.key, best.j); nd.P = best.j;
    // the other crossings of the node: no ramps; one alongside the primary road passes under (over) the same structure
    // (worlds since XN_HELD_GW) the corridors first, the greater ones before the lesser: what they are does not depend on the other
    // crossings, and the others ask what they hold. A corridor is level only where the lesser road can be at the height of the greater:
    // a short road that leaves one town along one road and enters the next along another is held by both, and where it cannot get
    // from the one height to the other it is no part of the second corridor: it crosses that road like any other
    const XH = T.gw >= XN_HELD_GW, tol = SP_TOL;
    if (XH) for (let q = 1; q < L.length; q++) if (L[q].sib) { const b = L[q], g = this.great(b.A, b.B), l = g === b.A ? b.B : b.A;
      const hg = this.held(T, nd, g, g === b.A ? b.iA : b.iB, 2, 1), hl = this.held(T, nd, l, l === b.A ? b.iA : b.iB, 2);
      if (hg && hl && (hg.lo > hl.hi + tol || hl.lo > hg.hi + tol)) continue;
      const j = this.lev(T, b, XG.CROSS); j.sg = g; nd.J.set(b.c.key, j); }
    for (let q = 1; q < L.length; q++) {
      const b = L[q], pj = best.j; let j = null; if (XH && (b.sib ? nd.J.has(b.c.key) : false)) continue;
      const sh = b.A === pj.A || b.A === pj.B ? b.A : b.B === pj.A || b.B === pj.B ? b.B : null;   // the road shared with the primary crossing
      if (b.sib && !XH) { j = this.lev(T, b, XG.CROSS); j.sg = this.great(b.A, b.B); }   // a corridor of two roads: the lesser meets the greater at the greater's height (Xing.holds)
      else if (sh && pj.up >= 0) {
        const o = sh === b.A ? b.B : b.A, po = sh === pj.A ? pj.B : pj.A, [ox, oz] = X.tan(o, sh === b.A ? b.iB : b.iA), [px, pz] = X.tan(po, sh === pj.A ? pj.iB : pj.iA);
        const shUp = (sh === pj.A) === (pj.up === 0), ySh = sh === pj.A ? pj.yA : pj.yB;
        if (Math.abs(ox * px + oz * pz) > .85 || Math.hypot(b.x - pj.x, b.z - pj.z) < 120) j = this.lev(T, b, XG.FLY, shUp ? (sh === b.A ? 0 : 1) : (sh === b.A ? 1 : 0), shUp ? ySh : null);   // alongside: the same deck
      }
      if (!j) { const cd = this.cands(b), t = cd[0] === XG.CROSS || cd[0] === XG.ROUND ? cd[0] : XG.FLY; j = this.lev(T, b, t); if (XH) j = this.fit(T, nd, b, j); }
      nd.J.set(b.c.key, j);
    }
  },
  // The heights road R can have at index i from the crossings of the node decided so far (nd.J): within its slope of each hold, past the
  // flat of that hold and its own (k0 points). In a corridor the lesser road has the heights of the greater there. { lo, hi } or null.
  // A crossing decided outside them is one its road never reaches: the road came to it as steep as it could and passed 11 cells under
  // the deck of the road it joins 9 points on (xing.test, seed 4242 at -3550,-2275)
  held(T, nd, R, i, k0, deep) {
    if (R.ring) return null; const s = RD_CLS[R.cls].sl * RD_STEP; let lo = -1e9, hi = 1e9;
    for (const j of nd.J.values()) {
      if (j.A !== R && j.B !== R) continue; const c = j.A === R ? j.iA : j.iB; if (Math.abs(c - i) < .01) continue;
      if (j.sg) { if (j.sg === R || deep) continue; const g = this.held(T, nd, j.sg, j.sg === j.A ? j.iA : j.iB, 2, 1); if (!g) continue;
        const m = Math.max(0, Math.abs(i - c) - 2 - k0) * s; lo = Math.max(lo, g.lo - m); hi = Math.min(hi, g.hi + m); continue; }
      const h = Xing.hk(R, j), m = Math.max(0, Math.abs(i - h.c) - h.k - k0) * s; lo = Math.max(lo, h.y - m); hi = Math.min(hi, h.y + m);
    }
    return lo < -1e8 && hi > 1e8 ? null : { lo, hi };
  },
  // junction j of crossing b as decided alone, brought inside what holds its two roads in the node: level where both can be at one
  // height, else one over the other with the full room, each as near to its decided height as its holds let it be
  fit(T, nd, b, j) {
    const { A, B, iA, iB, sn, wet } = b, sm = Math.max(.42, sn), cs = Math.sqrt(Math.max(0, 1 - sn * sn)), wA = RD_CLS[b.cA].w, wB = RD_CLS[b.cB].w;
    const hA = this.held(T, nd, A, iA, (wB + wA * cs + 6) / sm / RD_STEP), hB = this.held(T, nd, B, iB, (wA + wB * cs + 6) / sm / RD_STEP); if (!hA && !hB) return j;
    const a = hA || { lo: -1e9, hi: 1e9 }, c = hB || { lo: -1e9, hi: 1e9 }, wmin = wet ? WL + 7 : WL + 3;
    if (j.up < 0) {   // level: where both reach
      if (T.gw >= XN_PIN_GW && b.pA != null && b.pB != null) return j;   // (both in the streets of a settlement: its own ground decides, before any window)
      const lo = Math.max(a.lo, c.lo, wmin), hi = Math.min(a.hi, c.hi); if (lo <= hi + SP_TOL) { const y = clamp(j.yA, lo, Math.max(lo, hi)); if (y === j.yA) return j; return this.lev(T, b, j.ty, null, y); }
      if (b.pA != null && b.pB != null) return j;   // (both in the streets of a settlement: its own ground decides)
    }
    // apart: the road that is held higher goes over
    const up = j.up >= 0 && a.lo <= a.hi && c.lo <= c.hi && Math.max(a.lo, c.lo) <= Math.min(a.hi, c.hi) ? j.up : (a.lo + a.hi > c.lo + c.hi ? 0 : 1), U = up ? c : a, D = up ? a : c;
    const n = j.up >= 0 ? j : this.lev(T, b, XG.FLY, up); let yU = clamp(up ? n.yB : n.yA, U.lo, Math.max(U.lo, U.hi)), yD = clamp(up ? n.yA : n.yB, Math.max(D.lo, Math.min(wmin, D.hi)), Math.max(D.lo, D.hi));
    if (yU - yD < XG_CLR) { yD = Math.max(D.lo, Math.min(yD, yU - XG_CLR)); if (yU - yD < XG_CLR) yU = Math.min(Math.max(U.lo, U.hi), yD + XG_CLR); }
    if (yU - yD < XG_CLR - SP_TOL && j.up < 0) return j;   // (no room either way: as it was decided)
    const o = Object.assign({}, n, { ty: n.ty === XG.FLY || n.ty === XG.UNDER ? (yU <= b.yg + 4 && !b.ringJ ? XG.UNDER : XG.FLY) : n.ty, up }); if (up) { o.yB = yU; o.yA = yD; } else { o.yA = yU; o.yB = yD; }
    return o;
  },
  // the movements a junction does not serve (b: the crossing, lay: its ramps), priced
  lost(b, lay) {
    if (b.lo < 2) return 0; const k = b.lo >= 3 ? 520 : 380; if (!lay) return 8 * k;
    const q = new Map(); for (const r of lay.R) q.set(r.q, (q.get(r.q) || 0) + r.mv);
    let m = 0; for (const [sa, sb] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) m += Math.max(0, 2 - (q.get(sa + ',' + sb) || 0));
    if (b.lgA + b.lgB === 3) m = Math.max(0, m - 2);   // a three-legged junction has two movements fewer to serve
    return m * k;
  },
  // the sizes each kind is tried in
  sizes(ty) {
    if (ty === XG.DIAM || ty === XG.DUMB) return [{ Dd: 210 }, { Dd: 250 }, { Dd: 290 }, { Dd: 350 }, { Dd: 420 }];
    if (ty === XG.STACK) return [{ D: 470 }, { D: 560 }];
    const L = [{ R: XP_RMIN, Dd: 320 }, { R: XP_RMIN + 24, Dd: 360 }, { R: XP_RMIN + 52, Dd: 420 }];
    // the partial cloverleaf and the trumpet have a side: their loops go on one side of the minor road (the trumpet's on one side of the
    // major one), both are tried, so a railway or a road beside one of them leaves the other free
    return ty === XG.PARCLO || ty === XG.TRUMP ? L.flatMap(p => [Object.assign({ sF: 1 }, p), Object.assign({ sF: -1 }, p)]) : L;
  },
  // a point on the line of road R, d cells from index c along way sg, moved o cells to the side of vector q (no heights: profiles may not exist yet)
  arm(R, c, sg, d, q, o) {
    const f = Xing.fi(R, c + sg * d / RD_STEP), [x, z] = Xing.pt(R, f), [tx, tz] = Xing.tan(R, f), nx = -tz, nz = tx, k = nx * q[0] + nz * q[1] < 0 ? -1 : 1;
    return { x: x + nx * k * o, z: z + nz * k * o, dx: tx * sg, dz: tz * sg, f };
  },
  // the ramps of a layout: [{ V (line), a, b (the roads it leaves and joins), q (its quadrant), mv (movements served), fly (level over the middle) }], isl
  lay(T, N, nd, b, j, prm) {
    const norm = w => { const l = Math.hypot(w[0], w[1]) || 1; return [w[0] / l, w[1] / l]; }, perp = (w, o) => { const n = [-w[1], w[0]]; return n[0] * o[0] + n[1] * o[1] < 0 ? [-n[0], -n[1]] : n; };   // the normal of w on the side of o
    const A = j.A, B = j.B, ax = A.ring || !B.ring && A.cls >= B.cls, Xr = ax ? A : B, Y = ax ? B : A, cx = ax ? j.iA : j.iB, cy = ax ? j.iB : j.iA, tX = ax ? j.ta : j.tb, tY = ax ? j.tb : j.ta;
    const wX = RD_CLS[Xr.ring ? 3 : Xr.cls].w, wY = RD_CLS[Y.cls].w, wR = RD_CLS[6].w, sn = Math.max(.5, j.sn), ty = j.ty, h = hash2(Math.round(j.x), Math.round(j.z), 7718), out = { ty, R: [], isl: [], X: Xr, Y, prm };
    const oX = wX + wR + 1, oY = wY + wR + 1;   // a ramp beside its road: the two asphalts touch
    const yLong = (Y.closed ? 1e9 : Math.min(cy, Y.n - 1 - cy) * RD_STEP), sbF = prm.sF || (h < .5 ? 1 : -1);
    const Q = []; for (const sa of [1, -1]) for (const sb of [1, -1]) Q.push([sa, sb]);
    const add = (V, a, bb, sa, sb, mv, fly) => out.R.push({ V, a, b: bb, q: sa + ',' + sb, sa, sb, mv, fly: fly | 0 });
    for (const [sa, sb] of Q) {
      const u = [tX[0] * sa, tX[1] * sa], v = [tY[0] * sb, tY[1] * sb], mu = [-u[0], -u[1]], mv = [-v[0], -v[1]];
      // (the arm of Y that is missing at a three-legged junction: the trumpet's loop and the ramps go to the other side)
      const yArm = sb > 0 ? (Y.closed ? 1e9 : (Y.n - 1 - cy) * RD_STEP) : (Y.closed ? 1e9 : cy * RD_STEP);
      let kinds;
      if (ty === XG.DIAM) kinds = ['diag'];
      else if (ty === XG.DUMB) kinds = ['dumb'];
      else if (ty === XG.PARCLO) kinds = sb === sbF ? ['loop', 'outer'] : ['diag'];
      else if (ty === XG.TRUMP) { const sY = (Y.closed ? 1e9 : (Y.n - 1 - cy) * RD_STEP) > (Y.closed ? 1e9 : cy * RD_STEP) ? 1 : -1; kinds = sb !== sY ? [] : sa === (sbF > 0 ? 1 : -1) ? ['loop', 'outer'] : ['outer']; }
      else if (ty === XG.CLOVER) kinds = ['loop', 'outer'];
      else kinds = ['outer', 'fly'];
      if (yArm < 140 && ty !== XG.TRUMP) kinds = [];
      for (const k of kinds) {
        if (k === 'diag' || k === 'dumb') {
          const Dd = prm.Dd, dm = wX / sn + wR + 64, rr = wY + 14;   // the terminal far enough out that the ramp leaves X before X climbs
          const p0 = this.arm(Xr, cx, sa, Dd + wY / sn, v, oX), V = [p0.x, p0.z];
          let p3; if (k === 'dumb') { const cc = this.arm(Y, cy, sb, dm + rr, u, 0); p3 = { x: cc.x + u[0] * (rr - 2), z: cc.z + u[1] * (rr - 2) }; if (sa === 1) out.isl.push({ x: cc.x, z: cc.z, ri: rr - 8, rr, y: 0, sb }); }
          else p3 = this.arm(Y, cy, sb, dm, u, wY + 2);
          // a taper along X, then the turn down to Y, square to it at the terminal
          const t0 = this.arm(Xr, cx, sa, Dd + wY / sn - 70, v, oX); V.push(t0.x, t0.z);
          Xing.bez(V, t0, [-t0.dx, -t0.dz], p3, mu, (Dd - dm) * .3, (Dd - dm) * .3);
          add(V, Xr, Y, sa, sb, 2);
        }
        else if (k === 'loop' || k === 'outer') {
          // in the oblique frame of the crossing (O, u along X, v along Y): the loop is the circle of radius R touching the two lines a ramp
          // runs along beside X and beside Y; it leaves X going away from the crossing and turns three quarters round onto Y towards it.
          // The outer ramp goes round the outside of that circle: from X far out, through the point M beyond the loop on its diagonal, to Y.
          const R = prm.R, nu = perp(u, v), nv = perp(v, u), sv = Math.max(.5, Math.abs(u[0] * nv[0] + u[1] * nv[1]));
          const ca = (oY + R) / sv, cb = (oX + R) / sv, C = { x: j.x + u[0] * ca + v[0] * cb, z: j.z + u[1] * ca + v[1] * cb };
          if (k === 'loop') {
            const T1 = { x: C.x - nu[0] * R, z: C.z - nu[1] * R }, T2 = { x: C.x - nv[0] * R, z: C.z - nv[1] * R }, a1 = Math.atan2(T1.z - C.z, T1.x - C.x), a2 = Math.atan2(T2.z - C.z, T2.x - C.x);
            const dir = (T1.x - C.x) * u[1] - (T1.z - C.z) * u[0] > 0 ? 1 : -1;; let sw = ((a2 - a1) * dir) % TAU; if (sw < 0) sw += TAU;   // (round the way that leaves along +u)
            const p0 = this.arm(Xr, cx, sa, Math.max(0, (T1.x - j.x) * u[0] + (T1.z - j.z) * u[1] - 90), v, oX), V = [p0.x, p0.z, T1.x, T1.z], ns = Math.max(24, Math.round(R * sw / 12));
            for (let q = 1; q <= ns; q++) { const a = a1 + dir * sw * q / ns; V.push(C.x + Math.cos(a) * R, C.z + Math.sin(a) * R); }
            const p3 = this.arm(Y, cy, sb, Math.max(0, (T2.x - j.x) * v[0] + (T2.z - j.z) * v[1] - 90), u, oY); V.push(p3.x, p3.z);
            add(V, Xr, Y, sa, sb, 1);
          } else {
            const ox = C.x - j.x, oz = C.z - j.z, ol = Math.hypot(ox, oz), g = R + 2 * wR + 12, M = { x: C.x + ox / ol * g, z: C.z + oz / ol * g }, tm = norm([v[0] - u[0], v[1] - u[1]]);
            const dX = (M.x - j.x) * nu[0] + (M.z - j.z) * nu[1] - oX, dY = (M.x - j.x) * nv[0] + (M.z - j.z) * nv[1] - oY;
            const aG = (M.x - j.x) * u[0] + (M.z - j.z) * u[1] + 2.1 * dX, aH = (M.x - j.x) * v[0] + (M.z - j.z) * v[1] + 2.1 * dY;
            const G = this.arm(Xr, cx, sa, aG, v, oX), H = this.arm(Y, cy, sb, aH, u, oY), G0 = this.arm(Xr, cx, sa, aG + 80, v, oX), H0 = this.arm(Y, cy, sb, aH + 80, u, oY), V = [G0.x, G0.z, G.x, G.z];
            const lg = Math.hypot(M.x - G.x, M.z - G.z), lh = Math.hypot(H.x - M.x, H.z - M.z);
            Xing.bez(V, G, [-G.dx, -G.dz], M, tm, lg * .45, lg * .4); Xing.bez(V, M, tm, H, [H.dx, H.dz], lh * .4, lh * .45); V.push(H0.x, H0.z);
            add(V, Xr, Y, sa, sb, 1);
          }
        }
        else if (k === 'fly') {
          const D = prm.D, p0 = this.arm(Xr, cx, sa, D, mv, oX), p3 = this.arm(Y, cy, sb, D, mu, oY), t0 = this.arm(Xr, cx, sa, D + 70, mv, oX), t3 = this.arm(Y, cy, sb, D + 70, mu, oY), V = [t0.x, t0.z, p0.x, p0.z];
          Xing.bez(V, p0, [-p0.dx, -p0.dz], p3, [p3.dx, p3.dz], D * .62, D * .62); V.push(t3.x, t3.z);
          let lev = 1; for (const f of out.R) if (f.fly === lev && Xing.hits(V, f.V)) lev++; for (const f of out.R) if (f.fly === lev && Xing.hits(V, f.V)) lev++;
          add(V, Xr, Y, sa, sb, 1, lev);
        }
      }
    }
    return out;
  },
  // the height a main road will have near the junction: its hold, then back to its pin or the land within its slope
  ah(T, R, f, j) {
    const me = R === j.A ? 0 : R === j.B ? 1 : -1, s = RD_CLS[R.ring ? 3 : R.cls].sl * RD_STEP, p = Xing.pin(R, f), [x, z] = Xing.pt(R, f), base = p != null ? p : Math.max(WL + 3, T.nat(x, z));
    if (me < 0) return base; const c = me ? j.iB : j.iA, y = me ? j.yB : j.yA; let d = Math.abs(f - c); if (R.closed) d = Math.min(d, R.n - 1 - d); d = Math.max(0, d - 5);
    return clamp(base, y - s * d, y + s * d);
  },
  // the nearest point of road R to (x, z) within window W points of index c: [f, distance]
  nw(R, x, z, c, W) {
    let bd = 1e18, bi = 0; const P = R.n - 1, a = R.closed ? c - W : Math.max(0, c - W), b = R.closed ? c + W : Math.min(P - 1, c + W);
    for (let k = Math.floor(a); k <= b; k++) { const i = R.closed ? ((k % P) + P) % P : k; if (i >= P) continue; const ax = R.px[i], az = R.pz[i], dx = R.px[i + 1] - ax, dz = R.pz[i + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2; if (d < bd) { bd = d; bi = i + t; } }
    return [bi, Math.sqrt(bd)];
  },
  // ---- the critic: drops the ramps that cannot be built, prices the rest ----
  judge(T, N, nd, b, j, lay) {
    const X = Xing, wR = RD_CLS[6].w, s = RD_CLS[6].sl, top = Math.max(j.yA, j.yB);
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const r of lay.R) for (let i = 0; i < r.V.length; i += 2) { x0 = Math.min(x0, r.V[i]); x1 = Math.max(x1, r.V[i]); z0 = Math.min(z0, r.V[i + 1]); z1 = Math.max(z1, r.V[i + 1]); }
    const others = x0 > x1 ? [] : [...new Set(Rail.cand(T, x0 - 80, z0 - 80, x1 + 80, z1 + 80, Roads.cand(T, N, x0 - 80, z0 - 80, x1 + 80, z1 + 80, [])))].filter(r => r.rail || this.main(r));
    const sts = []; for (const r of others) for (const st of [r.a, r.b, r.ring]) if (st && !sts.includes(st)) sts.push(st);
    const hz = N.hz;
    // each ramp: points every 8 cells; where it runs alongside the road it leaves (joins) it is held at that road's height, between the two
    // held stretches it climbs evenly (as Xing.ramp lays it), a fly over the middle up to its level
    const pts = lay.R.map(r => {
      const V = r.V, P = []; let L = 0; for (let i = 2; i < V.length; i += 2) L += Math.hypot(V[i] - V[i - 2], V[i + 1] - V[i - 1]);
      let acc = 0, need = 0;
      for (let i = 0; i + 2 < V.length; i += 2) { const sl = Math.hypot(V[i + 2] - V[i], V[i + 3] - V[i + 1]); while (need <= acc + sl) { const t = sl ? (need - acc) / sl : 0; P.push(V[i] + (V[i + 2] - V[i]) * t, V[i + 1] + (V[i + 3] - V[i + 1]) * t, 0, L ? need / L : 0, 0); need += 8; } acc += sl; }
      const n = P.length / 5, side = (R, q) => { const x = P[q * 5], z = P[q * 5 + 1], [f, d] = this.nw(R, x, z, X.near(R, x, z), 2), [ox, oz] = X.tan(R, f), k = Math.min(n - 1, q + 1), m = Math.max(0, q - 1), tx = P[k * 5] - P[m * 5], tz = P[k * 5 + 1] - P[m * 5 + 1]; return d < RD_CLS[R.ring ? 3 : R.cls].w + wR + 3 && Math.abs(ox * tx + oz * tz) > .8 * Math.hypot(tx, tz) ? f : -1; };
      let a = 0, e = n - 1; const ya = [], yb = [];
      while (a < n - 1) { const f = side(r.a, a); if (f < 0) break; ya.push(this.ah(T, r.a, f, j)); a++; }
      while (e > a) { const f = side(r.b, e); if (f < 0) break; yb.push(this.ah(T, r.b, f, j)); e--; }
      const ys = ya.length ? ya[ya.length - 1] : this.ah(T, r.a, X.near(r.a, V[0], V[1]), j), ye = yb.length ? yb[yb.length - 1] : this.ah(T, r.b, X.near(r.b, V[V.length - 2], V[V.length - 1]), j), pk = r.fly ? top + XG_CLR * r.fly : null;
      for (let q = 0; q < n; q++) {
        let y; if (q < a) { y = ya[q]; P[q * 5 + 4] = 1; } else if (q > e) { y = yb[n - 1 - q]; P[q * 5 + 4] = 2; }
        else { const f = e > a ? (q - a) / (e - a) : 0; y = ys + (ye - ys) * f; if (pk) y = Math.max(y, Math.min(pk, ys + s * 8 * (q - a), ye + s * 8 * (e - q))); }
        P[q * 5 + 2] = y;
      }
      if (this.dbg && this.dbgR) this.dbg.push(["ramp", r.q, n, a, e, L | 0, ys | 0, ye | 0]);
      return { r, P, L, ys, ye, free: Math.max(0, e - a) * 8 };
    });
    let cost = 0; const keep = [];
    for (const R of pts) {
      const r = R.r, P = R.P, cn = new Map(); let bad = false, len = R.L, brg = 0, wall = 0, earth = 0;
      // the climb: the two ends apart by more than the ramp can climb (less its two tapers)
      if (!r.fly && Math.abs(R.ye - R.ys) > (R.free - 40) * s) bad = 'climb ' + R.ys.toFixed(0) + '>' + R.ye.toFixed(0) + ' in ' + R.free;
      // the curves: none tighter than a loop's radius (a diamond's turn at its terminal, slower, a bit tighter)
      const Rm = r.mv === 1 && !r.fly ? XP_RMIN * .92 : XP_RDIAG, V = r.V;
      for (let i = 2; i + 2 < V.length && !bad; i += 2) { const ax = V[i - 2], az = V[i - 1], bx = V[i], bz = V[i + 1], cx = V[i + 2], cz = V[i + 3], ab = Math.hypot(bx - ax, bz - az), bc = Math.hypot(cx - bx, cz - bz), ac = Math.hypot(cx - ax, cz - az), cr = Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax)); if (ab < 3 || bc < 3) continue; const rad = ab * bc * ac / (2 * cr + 1e-9); if (rad < Rm) bad = 'curve ' + Math.round(rad) + ' at ' + (i >> 1) + '/' + (V.length >> 1); }
      // the room along the two roads: no ramp reaches past half the way to the next crossing on either (a junction there needs the rest)
      for (const [M, cM, sg] of [[lay.X, lay.X === j.A ? j.iA : j.iB, r.sa], [lay.Y, lay.Y === j.A ? j.iA : j.iB, r.sb]]) {
        const wM = RD_CLS[M.ring ? 3 : M.cls].w; let ext = 0;
        for (let q = 0; q < P.length; q += 5) { const [f, d] = this.nw(M, P[q], P[q + 1], cM, 60); if (d < wM + wR + 60) { let e = (f - cM) * sg; if (M.closed) { const PP = M.n - 1; e = ((e % PP) + PP) % PP; if (e > PP / 2) e = 0; } ext = Math.max(ext, e * RD_STEP); } }
        const rm = this.room(T, N, M, cM, sg, nd, b.c); if (ext > rm) { bad = 'room ' + (M === lay.X ? 'X' : 'Y') + ' ' + (ext | 0) + '/' + (rm | 0); break; }
        R.ext = R.ext || []; R.ext.push([M.key + (sg > 0 ? '+' : '-'), ext]);
      }
      for (let q = 0; q < P.length && !bad; q += 5) {
        const x = P[q], z = P[q + 1], y = P[q + 2], f = P[q + 3], g = T.nat(x, z);
        // settlements, the home
        for (const st of sts) if (Math.hypot(x - st.x, z - st.z) < st.R + (st.kind === 2 ? RD_RING - RD_CLS[3].w - wR - 4 : 8)) { bad = 'town'; break; }
        if (x > hz[0] && x < hz[2] && z > hz[1] && z < hz[3]) bad = 'home';
        if (g < WL - 1 || y - g > SP_BRH * 2) brg += 8; else earth += Math.abs(y - Math.max(g, WL + 3));
        // the other roads and railways: a ramp meets its own two roads only alongside them at their height, anything else it crosses
        // over or under at a full storey, at a fair angle; close beside a road at another height: a wall
        const [tx, tz] = q + 5 < P.length ? [P[q + 5] - x, P[q + 6] - z] : [x - P[q - 5], z - P[q - 4]], tl = Math.hypot(tx, tz) || 1;
        for (const O of others) {
          if (O.x0 > x + 20 || O.x1 < x - 20 || O.z0 > z + 20 || O.z1 < z - 20) continue;
          let c0 = cn.get(O); if (c0 === undefined) { c0 = X.near(O, P[(P.length / 10 | 0) * 5], P[(P.length / 10 | 0) * 5 + 1]); cn.set(O, c0); }
          const wO = O.rail ? RL_W + 2 : RD_CLS[O.ring ? 3 : O.cls].w, [fo, d] = this.nw(O, x, z, c0, 40);
          if (d > wO + wR + 14) continue;
          const yo = this.ah(T, O, fo, j), dy = Math.abs(y - yo), [ox, oz] = X.tan(O, fo), cs = Math.abs(ox * tx + oz * tz) / tl, par = O === r.a || O === r.b;
          if (d < wO + wR + 2) {
            if (P[q + 4] && (O === r.a) === (P[q + 4] === 1)) continue;   // alongside the road it leaves or joins, at its height
            if (par && cs > .8 && dy < 3) continue;
            if (par && dy < 3 && (O === r.b ? q / 5 >= P.length / 5 - 4 : q / 5 <= 3)) continue;   // its terminal: it meets the road there at grade
            if (dy >= (O.cls === 1 ? XP_CLR - 4 : XP_CLR) && cs < .85) { brg += 8; continue; }   // over (under) it (a track: a car and a half under the deck is enough)
            bad = 'road ' + (O.rail ? 'rail' : O.ring ? 'ring' : O.cls) + (par ? 'p' : '') + ' dy' + dy.toFixed(0) + ' cs' + cs.toFixed(2) + ' f' + f.toFixed(2); break;
          }
          if (dy > 4 && !P[q + 4]) wall += 8 * Math.min(1, dy / 20);
        }
      }
      // the other ramps of the layout: crossed at a full storey (the flyovers), never touched otherwise
      if (!bad) for (const R2 of pts) { if (R2 === R || !keep.includes(R2) && pts.indexOf(R2) > pts.indexOf(R)) continue; const P2 = R2.P;
        for (let q = 0; q < P.length && !bad; q += 5) for (let k = 0; k < P2.length; k += 5) { const d = Math.hypot(P[q] - P2[k], P[q + 1] - P2[k + 1]); if (d >= 2 * wR + 2) continue; const dy = Math.abs(P[q + 2] - P2[k + 2]), ends = P[q + 4] && P2[k + 4] && dy < 4; if (!ends && dy < XP_CLR) { bad = 'ramp'; break; } } }
      if (bad) { (lay.why || (lay.why = [])).push(r.q + ':' + bad); continue; }
      keep.push(R); cost += len + brg * 5 + wall * 3 + earth * .15;
    }
    lay.R = keep.map(R => R.r); lay.ext = new Map(); for (const R of keep) for (const [k, e] of R.ext || []) lay.ext.set(k, Math.max(lay.ext.get(k) || 0, e));
    const isl = lay.isl.filter(s => lay.R.some(r => Math.abs(Math.hypot(r.V[r.V.length - 2] - s.x, r.V[r.V.length - 1] - s.z) - s.rr) < 6)); lay.isl = isl;
    const pref = { [XG.DIAM]: 1, [XG.DUMB]: 1.05, [XG.PARCLO]: 1.1, [XG.TRUMP]: 1, [XG.CLOVER]: 1.05, [XG.STACK]: 1.25 }[j.ty] || 1;
    // the seed's taste varies only what the layout costs to build, never the price of a movement it leaves out (or a layout that lost
    // its ramps would beat one that kept them)
    return cost * pref * (.9 + .2 * hash2(Math.round(j.x), Math.round(j.z), 7719 + j.ty)) + this.lost(b, lay);
  },
};

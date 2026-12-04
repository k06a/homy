// ---------- the railways: loops of track past the towns, with stations and level crossings  ----------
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
const RL_SLIDE = 480, RL_SLACK = 100;   // the farthest a station slides along its platform line off a road that would cross it, and how far past the stopping train that road must stay (the track there has room to climb or dip to it; Rail.slide)
const RL_G = ST_G * 4, RL_W = 8, RL_RAIL = 3.5, RL_PW = [9, 21], RL_PH = 5, RL_PL = 14, RL_OFF = 84, RL_ST = 260;
// RL_W: half width of the bed · RL_RAIL: the rails off the axis (a gauge of 7 cells, 1.4 m) · RL_PW: the platform from/to across ·
// RL_PH: its height over the bed · RL_PL: half its length (points of RD_STEP) · RL_ST: half the straight piece of the control polygon at a station
const RL_SM = 10, RL_TUN = 24, RL_BORE = 21;   // the smoothing window of the grade line (points), the depth under the land where a cutting becomes a tunnel
const RL_V = 60, RL_A = 5, RL_DW = 30, RL_CL = 15;   // top speed (cells/s), acceleration and braking, the stop at a station (s), lights before the train (s)
RD_CLS[7] = { w: RL_W, sk: 46, sl: 1 / 22, ln: 0, md: 0, vl: 0, rail: 1 };
SP_WIN[7] = 10;
// a train: the loco and RL_CARS coaches, each RL_U cells (22 m) long with RL_GAP between them (79_train.js); RL_NOX: the points either side of a
// station with no level crossing (from the train of build 319, 6 units of 62 cells: the worlds keep their crossings)
const RL_CARS = 3, RL_U = 110, RL_GAP = 1.5, RL_LEN = (RL_CARS + 1) * RL_U + RL_CARS * RL_GAP, RL_NOX = 379.5 / 2 / RD_STEP + 6;
// the station hall: behind the platform on the town's side, its floor level with the platform, doors onto the
// platform and towards the town, steps down to the forecourt. RL_HL: half its length · RL_HD: its depth · RL_HT: the height of its walls ·
// RL_HW: the half width of the bed there on the hall's side (the platform, the hall, the steps and a forecourt)
// RL_REACH (worlds since RL_REACH_GW): the farthest a loop runs beyond the towns of its region, each ±R (cells; the most of 1296
// loops measured was 2734). A loop that would leave that box is not built, so Rail.cand skips a region whose box misses the query and a
// loop asks for the airports only of the regions its box meets: what one look reads of the railways is bounded (docs/WORLDGEN.md phase 5b)
const RL_REACH = 3000, RL_REACH_GW = 61;
// RL_BAND_GW: worlds since it move a grade line at a junction only within the band its holds leave it (Rail.slack)
const RL_BAND_GW = 71;
// RL_TWIN_GW: worlds since it give a road that crosses a loop twice close by one kind of crossing at both (Rail.twin)
const RL_TWIN_GW = 71, RL_XR = 64;
// RL_PASS_GW: worlds since it stand a station along its platform line where its platform can reach the levels of the settlements and
// platforms its line comes to next within the grade (Rail.reachW)
const RL_PASS_GW = 71;
// RL_OVER_GW: worlds since it find a station's place along its platform line by both rules at once: where its platform reaches the levels
// it comes to next (Rail.reachW) and off the roads that would cross under the standing train (Rail.slide). The two were applied in
// turn, the second from the place of the first "on that way" up to RL_SLIDE: the band a road keeps clear is 2 L = 772 cells wide, wider
// than the slide, so a station sent 480 cells along by its grade into the band of a highway could not leave it and stayed 79 cells from
// the road. There a road may only go over the track, the track is level, and the highway was held by its roundabout 3 points on: a deck
// 3 cells over the rails (xing.test, seed 1 of the layout of ranked settlements; 6 of 60 stations built round 26 homes stood on a road).
// Now the slide goes on over one road (up to RL_SLIDE + L) as far as the grade still holds and the station stays within RL_EDGE of its
// town's edge, and where no place is clear the station stands where the fewest roads cross under its train, the nearest of them as far
// as can be. And a highway its own town holds at its level keeps the station the run of a track's climb away (Rail.slide: LH); a town
// with no such place on its line is left out of the loop (Rail.heldW), as one whose platform cannot reach the next levels is (Rail.reachW).
// The land is the third rule of the same search (Rail.slide: bad), and the loop turns back on a side clear of the cities it has no
// station at and goes round their rings (Rail.plan: CT). In that sample: 21 of 22 cities keep a station, cuttings deeper than 24 cells at
// a platform 12 → 9, level crossings of a ring road by a loop passing a city 4 → 0, steps in the rails 12 → 7
const RL_OVER_GW = 97, RL_EDGE = 380, RL_FILL = 40;
// RL_MEET_GW: worlds since it lay no loop through a settlement whose level the track cannot meet. The grade line is held level at every
// platform and through every settlement the line passes (Rail.passes); two such holds nearer to each other than the grade needs for
// their difference left a step in the rails, 7 cells in one point, since each hold alone was right (the critic of the railways: a loop
// turning back through a village 4 points beyond the platform of a city 7 cells higher, seed 20261202; through a village and on past
// the skirt of a town 7 cells higher 7 points on, seed 20261129). Rail.reachW asks this of a platform and the first holds beside it on
// a forecast of the line; here the laid line is asked, every pair of holds next to each other (Rail.unmet), and the settlement that has
// no station on the loop is passed round, as a city the loop has no station at is (RL_OVER_GW), then the line is laid again
const RL_MEET_GW = 108;
// (worlds since RL_TURN_GW) a railway turns no tighter than a train takes. The rounding of its polygon lays a parabola at every corner, from
// the middle of one edge to the middle of the next, and the tightest place of that parabola follows from the two half edges and the turn
// alone (Rail.rmin). Every part that makes the polygon is held to that one measure: a bend towards cheaper ground pays for a corner it
// would sharpen under RL_RMIN (Rail.tight), and a corner between a short edge and a long one gets a point on the long edge that makes
// its legs equal (Rail.ease). The critic of the railways found bends of radius 12 and 24 on a line and 9 on a loop (2026-12-03).
const RL_TURN_GW = 108, RL_RMIN = 60, RL_AIR = 60;   // RL_AIR: a railway goes round an airfield this much farther out than a road does (half the widest road, the bed of a double line, a verge of 6): the road round the field takes the nearer border, and the two lay on one line for 274 cells (seed 12 at 3157,3762)
// (worlds since RL_SIDE_GW) a track may cross a road but does not run along it. A railway between two towns is planned over the same land
// by the same prices as the road between them, so the two chose the same ground: the track lay in the bed of the road for 544 and 608
// cells (seed 987654321 at 2467,2820, seed 55 at 2453,2668), crossing it again and again at angles no crossing can be built at. A piece
// of a track inside the two beds of a road and within RL_SIDE_A of its direction costs RL_SIDE a cell (the land itself: 10, at most 50).
const RL_SIDE_GW = 108, RL_SIDE = 200, RL_SIDE_A = Math.cos(17 * Math.PI / 180), RL_SIDE_G = 128, RL_XA = Math.cos(Math.PI / 6), RL_XT = Math.PI / 4.5, RL_XL = 150;   // (a crossing: no sharper than 30°, drawn anew at 40°)
// RL_RD_GW: worlds since it give every station a road (Rail.sroad): from the streets of its town to the forecourt before its hall, so a
// taxi, a bus or a fire engine gets to the trains. A station used to stand 80 to 350 cells outside its town with no road to it at all
// (the critics of reach, tools/critics/reach.mjs: 0 of 20 stations reached in 4 worlds)
const RL_RD_GW = 100, RL_RD_IN = 72;   // RL_RD_IN: the last stretch of the road runs square to the track for this far
const RL_HRC = 64, RL_HL = 56, RL_HD = 30, RL_HT = 22, RL_HA = RL_PW[1] + 1, RL_HB = RL_HA + RL_HD - 1, RL_HW = RL_HB + 7;
const Rail = {
  on: true,
  ok(T) { return this.on && Roads.ok(T); },
  init(T) { return T._rl || (T._rl = { loops: new Map(), xs: new Map() }); },
  // ---- level 1 and 2: the loop of a region ----
  // The railways of the regions are made each alone, in no order, so none of them can ask another how it runs: that one might be asking back.
  // (worlds since LN_XR_GW, 35_track_net.js) What a region's railway is with nobody asked is its draft (Rail.draft), and a draft asks no one,
  // so anybody may ask for it. A loop is its own draft. A line whose yards no loop of a neighbour crosses without room to pass (Rail.xbad)
  // is its draft too; one that has such a yard is laid again with the loops asked (ask: Rail.xcount counts them as it counts the roads)
  loop(T, rx, rz) {
    const M = this.init(T).loops, k = Roads.key(rx, rz); if (M.has(k)) return M.get(k);
    let r = T.gw >= LN_XR_GW ? this.draft(T, rx, rz) : this.railOf(T, rx, rz, 0);
    if (r && r.ln && T.gw >= LN_XR_GW && this.xbad(T, r)) r = this.railOf(T, rx, rz, 1);
    M.set(k, r); return r;
  },
  draft(T, rx, rz) { const I = this.init(T), M = I.drafts || (I.drafts = new Map()), k = Roads.key(rx, rz); if (M.has(k)) return M.get(k); const r = this.railOf(T, rx, rz, 0); M.set(k, r); return r; },
  railOf(T, rx, rz, ask) {
    const k = Roads.key(rx, rz), q0 = T.q, w0 = WL, a0 = this.ask; T.q = 0; this.ask = ask; this.mk = (this.mk || 0) + 1; let r;   // (mk: a railway is being made, Rail.roads; Rail.make holds it too, for whoever asks it alone)
    try {
    r = this.make(T, rx, rz);
    if (r && T.gw >= TR_GW && this.trClash(T, r)) {   // a trunk line passes here (35_track_trunk.js): the towns it passes have it, the others keep a railway of their own if one fits clear of it
      const TW = this.towns(T, rx, rz), S = TW.S.filter(s => !this.trBy(T, s)); r = S.length && S.length < TW.S.length ? this.make(T, rx, rz, { S, box: TW.box }) : null;
      if (r && this.trClash(T, r)) r = null;
      if (!r) { this.why = 'trunk'; (this.init(T).trx || (this.init(T).trx = new Set())).add(k); }
    }
    } finally { this.mk--; this.ask = a0; }
    T.q = q0; WL = w0;
    if (r && T.gw >= LN_GW) r.sg = 1; return r;   // (sg: block signals, 35_track_net.js)
  },
  // the towns of region rx, rz and the box its loop stays in (towns ±R ± RL_REACH; null: no towns), kept per region
  towns(T, rx, rz) {
    const M = this.init(T).towns || (this.init(T).towns = new Map()), k = Roads.key(rx, rz); if (M.has(k)) return M.get(k);
    const S = []; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let gz = rz * 4; gz < rz * 4 + 4; gz++) for (let gx = rx * 4; gx < rx * 4 + 4; gx++) {
      if (Settle.kmax(T, gx, gz) < 1) continue; const s = Settle.cell(T, gx, gz).s;
      if (s && s.kind >= 1) { S.push(s); x0 = Math.min(x0, s.x - s.R); z0 = Math.min(z0, s.z - s.R); x1 = Math.max(x1, s.x + s.R); z1 = Math.max(z1, s.z + s.R); }
    }
    const R = S.length ? { S, box: [x0 - RL_REACH, z0 - RL_REACH, x1 + RL_REACH, z1 + RL_REACH] } : null; M.set(k, R); return R;
  },
  // (worlds since RL_OVER_GW: first the plan that turns back on a side clear of the cities it has no station at; where that plan fails, the plan by the old sides)
  // (mk: a railway is being made, Rail.roads; whoever asks Rail.make alone holds it too)
  make(T, rx, rz, TW0) { this.mk = (this.mk || 0) + 1; try { return T.gw >= RL_OVER_GW && this.plan(T, rx, rz, TW0, 1) || this.plan(T, rx, rz, TW0, 0); } finally { this.mk--; } },   // (TW0: the towns to join, where not all of the region's: Rail.loop beside a trunk line)
  plan(T, rx, rz, TW0, pick) {
    const N = T._rn || Roads.init(T), rc = RL_HRC, TW = TW0 || this.towns(T, rx, rz), cone = T.gw >= RL_REACH_GW;   // rc: a city's station stands farther out, its hall between the ring road and the track
    if (!TW) return this.why = 'towns', null;
    if (T.gw >= LN_GW) { const r = this.mkLine(T, rx, rz, TW); if (r) return r; }   // a line from town to town (35_track_net.js); where none fits (towns too near each other, no room for a yard) the loop
    const B = TW.box, out = new Set(); let W, side = 0, lone = 0;   // side: the first side a loop round one town may try (lone: the next one)
    const hz = N.hz, k = T.link, O = [[hz[0] - 120, hz[1] - 120, hz[2] + 120, hz[3] + 120]]; if (k) O.push([k.x - 90, k.z1 - 60, k.x + 90, k.z0 + 20]);
    if (Air.ok(T)) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (cone && ((rx + dx) * AIR_G > B[2] || (rx + dx + 1) * AIR_G < B[0] || (rz + dz) * AIR_G > B[3] || (rz + dz + 1) * AIR_G < B[1])) continue; const A = Air.site(T, rx + dx, rz + dz); if (A) O.push([A.x0 + AIR_SK - 80, A.z0 + AIR_SK - 80, A.x1 - AIR_SK + 80, A.z1 - AIR_SK + 80]); }   // the airports (38_air.js)
    const inO = (x, z, m) => O.some(o => x > o[0] - m && x < o[2] + m && z > o[1] - m && z < o[3] + m);
    // (worlds since RL_OVER_GW) a city the loop has no station at (left out of it, or of a region next to it) is passed outside its ring
    // road, as an airport is. A loop of two towns turned back "far round" through the middle of the city it had just left out: it crossed
    // the ring on the level, twice, held at the level of the city there, and a few points on it was a storey over the city's highway, a
    // step of 12 cells in the rails (seed 1, Neuberg). CT: the cities around, inC: a point within the ring of one the towns S do not hold
    const CT = []; if (T.gw >= RL_OVER_GW) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const Q = dx || dz ? this.towns(T, rx + dx, rz + dz) : TW; if (Q) for (const c of Q.S) if (c.kind === 2) CT.push(c); }
    const inC = (x, z, S, m) => CT.some(c => !S.includes(c) && Math.abs(x - c.x) < c.R + RD_RING + m && Math.abs(z - c.z) < c.R + RD_RING + m);
    // (worlds since RL_PASS_GW) a town whose platform no place along its platform line brings within the grade of the next platform's level
    // is left out, the smaller of the two (Rail.reachW): the line could only join them with a cliff (Chiang Nan 76 and Montejo 177, seed 4242)
    // Every plan costs the loop a town or a side of its last town, so the planning ends: a town alone turns its loop to the next side, and
    // with every town left out there is no line (the old plan was asked again for ever: seed 5150 by the sea, tools/rail.mjs test)
    for (;;) {   // (planned again on the next side where the laid line cannot meet its holds: Rail.unmet below)
    for (;;) {
      let S = TW.S.filter(s => !out.has(s)); if (!S.length) return this.why = 'grade', null;
      S.sort((a, b) => b.R - a.R || a.gx - b.gx || a.gz - b.gz); if (S.length > 6) S.length = 6;
      // the passing points: each town on the side facing the middle; a town that would put it into another town, into the home or
      // too near the middle (the loop would pass through it) drops out, the smallest first
      for (;;) {
        if (S.length < 2) break;
        let cx = 0, cz = 0; for (const s of S) { cx += s.x; cz += s.z; } cx /= S.length; cz /= S.length;
        W = S.map(s => { let dx = cx - s.x, dz = cz - s.z, d = Math.hypot(dx, dz); if (d < 1) { dx = 1; dz = 0; d = 1; } const o = s.R + (s.kind === 2 ? RD_RING + rc : 0) + RL_OFF; return { s, x: s.x + dx / d * o, z: s.z + dz / d * o, ux: dx / d, uz: dz / d, d, o, a: Math.atan2(s.z - cz, s.x - cx) }; });
        let bad = -1;
        for (let i = W.length - 1; i >= 0 && bad < 0; i--) { const w = W[i]; if (inO(w.x, w.z, RL_ST) || S.length > 2 && w.d < w.o + 320 || S.some(o => o !== w.s && Math.hypot(w.x - o.x, w.z - o.z) < o.R + RL_OFF) || S.length > 2 && W.some((v, j) => j < i && Math.hypot(v.x - w.x, v.z - w.z) < 2 * RL_ST + 360)) bad = i; }   // (the smaller of two towns whose platforms would overlap drops out)
        if (bad < 0) break; S = S.filter((s, i) => i !== bad);
      }
      if (S.length === 2) {   // two towns so close that their platforms would overlap: the line serves the bigger one
        const [A, B] = S, d = Math.hypot(B.x - A.x, B.z - A.z); if (d < A.R + B.R + 2 * RL_OFF + 2 * RL_ST + 360) S = [A];
      }
      if (S.length === 1) {   // one town: the line passes it and turns back far round that side, the side the land allows
        const s0 = S[0], o = s0.R + (s0.kind === 2 ? RD_RING + rc : 0) + RL_OFF; let w = null;
        const far1 = (A, nx, nz) => [[A.x - nz * 700 + nx * 770, A.z + nx * 700 + nz * 770], [A.x + nx * 1100, A.z + nz * 1100], [A.x + nz * 700 + nx * 770, A.z - nx * 700 + nz * 770]].some(p => inC(p[0], p[1], S, 300));
        for (const strict of pick && CT.length ? [1, 0] : [0]) if (!w) for (lone = side; lone < 4 && !w; lone++) { const q = lone, a = (hash2(rx, rz, 518) + q / 4) * 2 * Math.PI, nx = Math.cos(a), nz = Math.sin(a), A = { s: s0, x: s0.x + nx * o, z: s0.z + nz * o, ux: -nx, uz: -nz, o }; if (!inO(A.x, A.z, RL_ST) && !(strict && far1(A, nx, nz))) w = [A, nx, nz]; }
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
        const K = Math.max(700, L * .45), far2 = () => [[B.x + ex * 600 + nx * K * .7, B.z + ez * 600 + nz * K * .7], [(A.x + B.x) / 2 + nx * K, (A.z + B.z) / 2 + nz * K], [A.x - ex * 600 + nx * K * .7, A.z - ez * 600 + nz * K * .7]].some(p => inC(p[0], p[1], S, 300));
        if (pick && CT.length && far2()) { nx = -nx; nz = -nz; pa(A); pa(B); if (inO(A.x, A.z, RL_ST) || inO(B.x, B.z, RL_ST) || far2()) { nx = -nx; nz = -nz; pa(A); pa(B); } }
        W = [A, B, { x: B.x + ex * 600 + nx * K * .7, z: B.z + ez * 600 + nz * K * .7 }, { x: (A.x + B.x) / 2 + nx * K, z: (A.z + B.z) / 2 + nz * K }, { x: A.x - ex * 600 + nx * K * .7, z: A.z - ez * 600 + nz * K * .7 }];
      }
      // the control polygon: at each town a straight piece across its direction (the platform), then round the home and the road to town
      // (worlds since RL_PASS_GW) a station stands far enough along its platform line from the settlements and platforms its line comes to
      // next that the grade joins their levels (Rail.reachW: w.bi)
      // (worlds since RL_OVER_GW) and a town at whose platform line every place for the station is within the run of a highway the town
      // holds at its level (Rail.slide, Rail.heldW) is left out the same way: the loop would cross that highway where neither the road
      // nor the track can give way a storey
      // (worlds since RD_FIT_GW: and a town whose station would stand with any road under its train, this.su)
      let drop = T.gw >= RL_PASS_GW ? this.reachW(T, N, W) : null; if (!drop && T.gw >= RL_OVER_GW) drop = this.heldW(T, N, W); if (!drop) break;
      if (S.length === 1 && lone < 4) side = lone; else { out.add(drop); side = 0; }
    }
    const W0 = W.map(w => [w.x, w.z]);
    const lay = AV => {   // the line through W, round the settlements AV (Rail.unmet)
    W.forEach((w, i) => { w.x = W0[i][0]; w.z = W0[i][1]; });
    const P = [], st = [];
    for (let i = 0; i < W.length; i++) {
      const w = W[i]; if (!w.s) { P.push([w.x, w.z]); continue; }
      const pv = W[(i + W.length - 1) % W.length], nx = W[(i + 1) % W.length]; let tx = -w.uz, tz = w.ux; if (tx * (nx.x - pv.x) + tz * (nx.z - pv.z) < 0) { tx = -tx; tz = -tz; }
      if (Math.hypot(nx.x - w.x, nx.z - w.z) < 2 * RL_ST + 360 || Math.hypot(pv.x - w.x, pv.z - w.z) < 2 * RL_ST + 360) return this.why = 'overlap', null;   // two platforms would overlap
      { const u = w.bi ? this.slide(T, N, w, tx, tz, w.bi[0], w.bi[1], w.bi[2]) : this.slide(T, N, w, tx, tz); if (u) { w.x += tx * u; w.z += tz * u; } }
      P.push([w.x - tx * RL_ST, w.z - tz * RL_ST], [w.x + tx * RL_ST, w.z + tz * RL_ST]); st.push({ s: w.s, x: w.x, z: w.z, tx, tz, w });
    }
    // (and a piece of the plan that still runs through such a city goes round its ring by the corners, where a way round is found)
    const OC = [], got = W.map(w => w.s); for (const c of CT) if (!got.includes(c)) { const h = c.R + RD_RING + 40, o = [c.x - h, c.z - h, c.x + h, c.z + h]; o.c = c; o.h = h; OC.push(o); }
    for (const c of AV) { const h = c.R + 40 + 2 * RD_STEP, o = [c.x - h, c.z - h, c.x + h, c.z + h]; o.c = c; o.h = h; OC.push(o); }   // (and round a settlement whose level the track cannot meet)
    for (const o of O.concat(OC)) for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], soft = !!o.c; if (!Roads.hits(a[0], a[1], b[0], b[1], o)) continue;
      if (soft) { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((o.c.x - a[0]) * dx + (o.c.z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(a[0] + dx * t - o.c.x, a[1] + dz * t - o.c.z) >= o.h) continue; }   // (the ring is a circle: a piece across a corner of its square is clear of it)
      const m = 260, C = [[o[0] - m, o[1] - m], [o[2] + m, o[1] - m], [o[2] + m, o[3] + m], [o[0] - m, o[3] + m]], SIMPLE = T.gw >= RL_MEET_GW, ok = (p, q) => !Roads.hits(p[0], p[1], q[0], q[1], o) && !(SIMPLE && this.cuts(P, p, q, i));   // (and the plan stays a simple polygon, Rail.cuts)
      let best = null, bl = 1e18;
      for (let c = 0; c < 4; c++) { const p = C[c]; if (ok(a, p) && ok(p, b)) { const l = Math.hypot(p[0] - a[0], p[1] - a[1]) + Math.hypot(b[0] - p[0], b[1] - p[1]); if (l < bl) { bl = l; best = [p]; } } }
      if (!best) for (let c = 0; c < 4; c++) for (const e of [1, 3]) { const p = C[c], q = C[(c + e) % 4]; if (ok(a, p) && ok(p, q) && ok(q, b)) { const l = Math.hypot(p[0] - a[0], p[1] - a[1]) + Math.hypot(q[0] - p[0], q[1] - p[1]) + Math.hypot(b[0] - q[0], b[1] - q[1]); if (l < bl) { bl = l; best = [p, q]; } } }
      if (!best) { if (soft) continue; return this.why = 'detour', null; } P.splice(i + 1, 0, ...best); i += best.length;
    }
    // the line: bent towards the cheaper ground between the corners, around the airports, rounded hard
    let V = []; this.av = AV.length ? AV : null;
    const TURN = T.gw >= RL_TURN_GW, np = P.length;
    if (T.gw >= RL_SIDE_GW) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } this.rdn = this.roadsBy(T, N, x0 - 800, z0 - 800, x1 + 800, z1 + 800); }
    const I = this.rdn; try { for (let i = 0; i < np; i++) {
      const a = P[i], b = P[(i + 1) % np], c = P[(i + 2) % np], l = V.length; V.push(a[0], a[1]);
      // (the point before a: the last one laid, for the first piece the corner before it; the point after b: the next corner, for the last piece the first one laid)
      this.bend(T, N, a[0], a[1], b[0], b[1], 0, V, TURN ? [l ? V[l - 2] : P[np - 1][0], l ? V[l - 1] : P[np - 1][1], i === np - 1 ? V[2] : c[0], i === np - 1 ? V[3] : c[1]] : undefined);
    } } finally { this.av = null; this.rdn = null; }
    V.push(P[0][0], P[0][1]); V = TURN ? this.around(T, V) : Air.dodge(T, V, null); 
    if (TURN) { const fix = new Set(st.flatMap(q => [(q.x - q.tx * RL_ST) + ',' + (q.z - q.tz * RL_ST), (q.x + q.tx * RL_ST) + ',' + (q.z + q.tz * RL_ST)])), keep = (a, b) => this.kept(AV.map(v => ({ x: v.x, z: v.z, R: v.R + 40 + 2 * RD_STEP })).concat(this.airs(T, a)), a, b);
      if (I) V = this.square(V, I, fix, keep); V = this.ease(V, 1, fix, keep); }
    V = this.round(V, 5); V.push(V[0], V[1]);
    const r = Roads.mk('rl' + Roads.key(rx, rz), 7, V, null, null, true); if (r.len < 3000) return this.why = 'short', null;
    { const n = r.n, ex = r.px[n - 1] - r.px[0], ez = r.pz[n - 1] - r.pz[0], d = Math.hypot(ex, ez);   // closed: the last point is the first
      if (d > .01) { const k = d < 6 ? n : n + 1, X = new Float32Array(k), Z = new Float32Array(k); X.set(r.px.subarray(0, k - 1)); Z.set(r.pz.subarray(0, k - 1)); X[k - 1] = r.px[0]; Z[k - 1] = r.pz[0]; r.px = X; r.pz = Z; r.n = k; r.len = (k - 1) * RD_STEP; } } r.rail = 1; r.rx = rx; r.rz = rz; r.x0 -= 16; r.z0 -= 16; r.x1 += 16; r.z1 += 16;   // the bbox covers the platforms
    if (cone && (r.x0 < B[0] || r.z0 < B[1] || r.x1 > B[2] || r.z1 > B[3])) return this.why = 'reach', null;   // beyond its box (RL_REACH)
    // the stations: the point of the line nearest to each passing point, the platform on the town's side
    r.st = []; r.wd = new Float32Array(r.n).fill(RL_W);
    for (const q of st) {
      let bi = 0, bd = 1e18; for (let i = 0; i < r.n - 1; i++) { const d = (r.px[i] - q.x) ** 2 + (r.pz[i] - q.z) ** 2; if (d < bd) { bd = d; bi = i; } }
      const i1 = Math.min(r.n - 1, bi + 1), side = (r.px[i1] - r.px[bi]) * (q.s.z - r.pz[bi]) - (r.pz[i1] - r.pz[bi]) * (q.s.x - r.px[bi]) < 0 ? -1 : 1;
      r.st.push({ i: bi, s: q.s, side, y: q.s.y, name: q.s.name });
      for (let d = -RL_PL - 1; d <= RL_PL + 1; d++) r.wd[this.wrap(r, bi + d)] = RL_PW[1] + 1;
    }
    r.st.sort((a, b) => a.i - b.i);
    {   // the halls: the bed widens on the platform side only (r.ws: that side, see Rail.wAt)
      r.ws = new Int8Array(r.n);
      for (const q of r.st) {
        const sp = this.hspot(T, N, r, q); if (!sp) continue; q.hall = 1; q.hu = sp[0]; q.hl = sp[1]; const c = q.i + Math.round(q.hu / RD_STEP), k = Math.ceil((q.hl + 14) / RD_STEP);
        for (let d = -k; d <= k; d++) { const j = this.wrap(r, c + d); r.wd[j] = RL_HW; r.ws[j] = q.side; }
      }
      r.wd[r.n - 1] = r.wd[0]; r.ws[r.n - 1] = r.ws[0];
    }
    return r;
    };
    // (worlds since RL_MEET_GW) the laid line is asked whether it meets its holds (Rail.unmet). Where it does not, it is laid again round
    // the settlement that cannot be met; where that does not help, a loop round one town turns back on its next side
    let r = lay([]); if (!r || T.gw < RL_MEET_GW) return r;
    // (a loop runs through the settlements of its own region only, at their level: a settlement of another region it goes round. The loop
    // of that region may run through it too, each held at its level there, and where the two crossed inside it one had to be a storey
    // over the other: a step of 24 cells, seed 13 at -658,-1177. Whose region a settlement lies in both loops know without asking each other)
    let AV = [];
    for (let k = 0; k < 3; k++) { const F = this.passes(T, r).map(h => h.o).filter(o => o && !AV.includes(o) && !r.st.some(q => q.s === o) && (Math.floor(o.gx / 4) !== rx || Math.floor(o.gz / 4) !== rz)); if (!F.length) break; const r1 = lay(AV.concat(F)); if (!r1) break; AV = AV.concat(F); r = r1; }
    // (worlds since RL_PAIR_GW, 35_track_route.js: and where no settlement can be gone round, a loop of several towns leaves one out, Rail.lack)
    const PAIR = T.gw >= RL_PAIR_GW && W.filter(w => w.s).length > 1, cut = q => { const d = PAIR ? this.lack(T, q) : null; if (d) { out.add(d); side = 0; } return d; };
    const um = this.unmet(T, r); if (!um) { if (cut(r)) continue; return r; }
    const why = this.why, r2 = lay(AV.concat([um])); if (r2 && !this.unmet(T, r2)) { if (cut(r2)) continue; return r2; } this.why = why;
    if (W.filter(w => w.s).length !== 1 || lone >= 4) { const q = r2 && Math.abs(r2.len - r.len) < 1 ? r2 : r; if (cut(q)) continue; return q; }   // (no other plan: the line as it was)
    side = lone;
    }
  },
  // the settlement of loop r that the line is to go round: of two holds of its grade line next to each other (Rail.passes: platforms, joints, the
  // settlements passed) that lie nearer than the grade needs for the difference of their levels, the one that is a settlement without a
  // station on the loop; of two such the one the line is in for the shorter way (its skirt, not a village it runs through the middle of).
  // Null: every pair is met, or neither of a pair can give way
  unmet(T, r) {
    const H = this.passes(T, r).sort((a, b) => a.c - b.c), s = RD_CLS[7].sl * RD_STEP, m = r.n - 1; let best = null, lack = 0;
    for (let i = 0; i < H.length; i++) {
      const a = H[i], b = H[(i + 1) % H.length]; if (i + 1 === H.length && (r.ln || H.length < 2)) break;
      const gap = b.c - b.k - a.c - a.k + (i + 1 === H.length ? m : 0), d = Math.abs(a.y - b.y) - Math.max(0, gap) * s; if (d <= SP_TOL) continue;
      const C = [a, b].filter(h => h.o && !r.st.some(q => q.s === h.o)).sort((u, v) => u.k - v.k); if (C.length && d > lack) { lack = d; best = C[0].o; }
    }
    return best;
  },
  // the held heights of loop r before the junctions: its platforms at the levels of their towns, and every settlement the line passes
  // through (a village, a town of the next region) at its level, from its skirt (R + 40) in: { c (index), y, k (half width, points) }
  passes(T, r) {
    const H = [], px = r.px, pz = r.pz, m = r.n - 1;   // (the terminus of a line, 35_track_net.js: its yard level all along, coaches left standing must not roll)
    for (const q of r.st) { const U = q.term ? r.yd[q.e] / RD_STEP : 0; H.push(q.term ? { c: q.e ? m - U / 2 : U / 2, y: q.y, k: U / 2 + 2, kb: 0, j: { up: -1 }, q } : { c: q.i, y: q.y, k: RL_PL + 2, kb: 0, j: { up: -1 }, q }); }
    if (r.jn) for (const e of [0, 1]) if (r.jn[e]) { const k = TR_E / RD_STEP / 2; H.push({ c: e ? m - k : k, y: r.jy[e], k: k + 2, kb: 0, j: { up: -1 } }); }   // (the joint of a trunk line, 35_track_trunk.js: level, at the height both pieces agree on)
    for (let i = 0; i < m; i++) {
      const o = Settle.at(T, px[i], pz[i]); if (!o || Math.hypot(px[i] - o.x, pz[i] - o.z) > o.R + 40) continue;
      let j = i; while (j + 1 < m && Settle.at(T, px[j + 1], pz[j + 1]) === o && Math.hypot(px[j + 1] - o.x, pz[j + 1] - o.z) <= o.R + 40) j++;
      H.push({ c: (i + j) / 2, y: o.y, k: (j - i) / 2 + 2, kb: 0, j: { up: -1 }, o }); i = j;
    }
    return H;
  },
  // where each station of a loop to be built is to stand along its platform line (w.bi = [slide, way] for Rail.slide), decided in one pass
  // before the line is laid, from the control polygon W: each station first where it stands anyway (off the roads), then from each end of
  // its platform the line is forecast as Rail.make lays it (the polygon bent by Rail.bend and rounded by Rail.round) up to the next station.
  // Every settlement it comes to (its skirt, o.R + 40: Rail.passes holds the line at its level from 2 points before) and the next platform
  // must lie |dy| / grade away, along the forecast and in a straight line (no line is shorter); if not,
  // the station moves to the nearest place that meets every hold on both sides (none: where the worst lacks least), at most RL_SLIDE.
  // Returns a town to leave out of the loop when even there the forecast line cannot reach a hold (of two platforms the smaller town).
  // Both holds could not be met before and the nearer won: the platform of East Plaza ran 0.7 cells down towards a town 9 cells below it
  // whose skirt began 4 points past its end (rail.mjs test, seed 99)
  reachW(T, N, W) {
    const n = W.length, sl = RD_CLS[7].sl, K = (RL_PL + 2) * RD_STEP;
    // each station first where it stands anyway (Rail.slide off the roads, no bias: w.u0, w.bx, w.bz); the forecast below sees its neighbours there
    for (const w of W) { w.bi = null; if (w.s) { const i = W.indexOf(w), pv = W[(i + n - 1) % n], nx = W[(i + 1) % n]; let tx = -w.uz, tz = w.ux; if (tx * (nx.x - pv.x) + tz * (nx.z - pv.z) < 0) { tx = -tx; tz = -tz; } w.tx = tx; w.tz = tz; w.u0 = this.slide(T, N, w, tx, tz); w.bx = w.x + tx * w.u0; w.bz = w.z + tz * w.u0; } }
    // the control polygon as Rail.make lays it with no station moved (P0; P0w: the station a piece end belongs to) and its bends, kept per edge
    const P0 = [], P0w = []; for (const w of W) { if (!w.s) { P0.push([w.x, w.z]); P0w.push(null); continue; } w.j0 = P0.length; P0.push([w.bx - w.tx * RL_ST, w.bz - w.tz * RL_ST], [w.bx + w.tx * RL_ST, w.bz + w.tz * RL_ST]); P0w.push(w, w); }
    // the line as Rail.make lays it: the polygon bent (Rail.bend) and rounded (Rail.round); each station at its point nearest to its passing point
    const m0 = P0.length, V = []; for (let j = 0; j < m0; j++) { const a = P0[j], b = P0[(j + 1) % m0]; V.push(a[0], a[1]); if (P0w[j] !== P0w[(j + 1) % m0] || !P0w[j]) this.bend(T, N, a[0], a[1], b[0], b[1], 0, V); }
    V.push(P0[0][0], P0[0][1]); const Rv = this.round(V, 5), nr = Rv.length >> 1, at = new Map();
    for (const w of W) if (w.s) { let bi = 0, bd = 1e18; for (let q = 0; q < nr; q++) { const d = (Rv[q * 2] - w.bx) ** 2 + (Rv[q * 2 + 1] - w.bz) ** 2; if (d < bd) { bd = d; bi = q; } } at.set(bi, w); w.ri = bi; }
    const sets = new Map(), near = (x, z) => { const gx = Math.floor(x / ST_G), gz = Math.floor(z / ST_G), out = []; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const k = (gx + dx) * 65536 + gz + dz; if (!sets.has(k)) sets.set(k, Settle.cell(T, gx + dx, gz + dz).s); const o = sets.get(k); if (o) out.push(o); } return out; };
    for (let i = 0; i < n; i++) {
      const w = W[i]; if (!w.s) continue; const C = [];   // the holds ahead on both sides: [sg, u (along the line from the platform's end), x, z, r, D, the station]
      for (const sg of [1, -1]) {
        // along the forecast line from the station, every RD_STEP past its platform's end, up to the next station
        let L = 0, q = w.ri, hold = null; const seen = new Set();
        for (let c = 0; c < nr; c++) {
          const q1 = (q + sg + nr) % nr, ax = Rv[q * 2], az = Rv[q * 2 + 1], bx = Rv[q1 * 2], bz = Rv[q1 * 2 + 1], d = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.ceil(d / RD_STEP));
          for (let k = 1; k <= m; k++) { const u = L + d * k / m - K; if (u < 0) continue; const x = ax + (bx - ax) * k / m, z = az + (bz - az) * k / m;
            for (const o of near(x, z)) if (o !== w.s && o.y !== w.s.y && !seen.has(o) && Math.hypot(x - o.x, z - o.z) <= o.R + 40) { seen.add(o); C.push([sg, u, o.x, o.z, o.R + 40, Math.abs(o.y - w.s.y) / sl + 2 * RD_STEP]); } }   // (Rail.passes: its hold begins 2 points before the skirt)
          L += d; q = q1; const v = at.get(q); if (v) { if (v !== w) hold = v; break; }
        }
        if (hold && hold.s.y !== w.s.y) C.push([sg, L - 2 * K, hold.bx, hold.bz, K, Math.abs(hold.s.y - w.s.y) / sl, hold]);   // the next platform: its hold begins K before its station
      }
      // the lack of a hold with the station moved by s along (tx, tz): the way along the polygon and the straight line from the passing point
      // (the rounded line cuts the corners, it is never shorter than that) must both give the grade its D cells
      const lack = s => { let e = 0; for (const [sg, u, ox, oz, r, D] of C) e = Math.max(e, D - (u - sg * s), D - (Math.hypot(w.bx + w.tx * s - ox, w.bz + w.tz * s - oz) - r - K)); return e; };
      if (!C.length || lack(0) <= 0) continue;
      // the nearest place where every hold on both sides is met; none: where the worst one lacks least
      let bs = 0, be = lack(0);
      for (let d = 16; d <= 2 * RL_SLIDE && be > 0; d += 16) for (const s of [d, -d]) { if (Math.abs(w.u0 + s) > RL_SLIDE) continue; const e = lack(s); if (e < be - .01) { be = e; bs = s; if (e <= 0) break; } }
      if (bs) { let e = bs; const g = Math.sign(bs);   // from there on that way (Rail.slide), since RL_OVER_GW as far as the holds are still met (w.bi[2])
        if (T.gw >= RL_OVER_GW && be <= 0) for (let q = bs + g * 16; Math.abs(w.u0 + q) <= RL_SLIDE + RL_NOX * RD_STEP + RL_SLACK && lack(q) <= 0; q += g * 16) e = q;
        w.bi = [w.u0 + bs, g, w.u0 + e]; }
      // a hold the line as forecast still cannot reach within the grade: the town is left out (Rail.make), of two platforms the smaller one
      for (const [sg, u, , , , D, v] of C) if (D - (u - sg * bs) > 2 * RD_STEP) return v && (v.s.R < w.s.R || v.s.R === w.s.R && v.s.y > w.s.y) ? v.s : w.s;
    }
    return null;
  },
  // the town of the plan W whose station finds no place clear of a highway its town holds (Rail.slide: this.sh), the smallest of them; null: none
  // (worlds since RD_FIT_GW: or no place clear of every road, this.su. The fallback of the slide, "where the fewest roads cross under the
  // standing train", stood a station on a road: the loop of Saint-roche, seed 6, which an airfield no longer keeps from being built,
  // is held 128 cells one way by its grade and has a class 2 road 248 that way; beyond the road the line runs into a hill)
  heldW(T, N, W) {
    let drop = null;
    for (let i = 0; i < W.length; i++) {
      const w = W[i]; if (!w.s) continue;
      const pv = W[(i + W.length - 1) % W.length], nx = W[(i + 1) % W.length]; let tx = -w.uz, tz = w.ux; if (tx * (nx.x - pv.x) + tz * (nx.z - pv.z) < 0) { tx = -tx; tz = -tz; }
      if (w.bi) this.slide(T, N, w, tx, tz, w.bi[0], w.bi[1], w.bi[2]); else this.slide(T, N, w, tx, tz);
      if ((this.sh || T.gw >= RD_FIT_GW && this.su) && (!drop || w.s.R < drop.R || w.s.R === drop.R && (w.s.gx - drop.gx || w.s.gz - drop.gz) < 0)) drop = w.s;
    }
    return drop;
  },
  // how far to slide a station's passing point w along its platform (tx, tz) so that no road crosses the track where a train
  // stands. There a road may only go over the track (no level crossing at a platform) and the track cannot move to make room; a road out of
  // a city meets the ring on a roundabout close by (35_roads.js radial), and from that level it could not climb a storey in time (the
  // interchange planner found a road on a deck a few cells over the platform). The smallest slide, either way, up to RL_SLIDE cells.
  slide(T, N, w, tx, tz, bias, dir, end) {
    // (worlds since RL_OVER_GW) a highway of the station's own town that crosses the line where the town still holds it at its level (its
    // streets, the roundabout on the ring, and from there the run its slope needs to climb a storey) has one way past the track: the
    // track a storey over or under it, for a highway crosses no track on the level. The station stands at the level of the same town, so
    // from such a crossing it keeps the run the track needs to come a storey down to its platform (LH: the half platform, XG_CLR at the
    // grade of a track, the deck). Nearer, neither could give way: the road was decided a storey under the track and built 8 cells
    // under it, in a dip it left at 1 in 4.5 (tools/railx.test.mjs, seed 1 at 274,3418, the station of Neuberg 26 points away)
    const over = T.gw >= RL_OVER_GW, L = RL_NOX * RD_STEP + RL_SLACK, LH = (RL_PL + XG_CLR / (RD_CLS[7].sl * RD_STEP)) * RD_STEP + 48, S2 = over ? RL_SLIDE + L : RL_SLIDE, E = RL_ST + S2 + (over ? Math.max(L, LH) : L), nx = -tz, nz = tx, U = [], UL = [], a = [w.x - tx * E, w.z - tz * E], b = [w.x + tx * E, w.z + tz * E];
    const held = (o, x, z) => over && o.cls >= 3 && w.s && (o.a === w.s || o.b === w.s) && Math.hypot(x - w.s.x, z - w.s.z) < w.s.R + (w.s.kind === 2 ? RD_RING + 112 : 30) + XG_CLR / RD_CLS[o.cls].sl + 48;
    for (const o of Roads.cand(T, N, Math.min(a[0], b[0]) - 40, Math.min(a[1], b[1]) - 40, Math.max(a[0], b[0]) + 40, Math.max(a[1], b[1]) + 40, [])) {
      if (o.rail || o.ring || o.ramp || o.cls === 5) continue;
      for (let i = 0; i + 1 < o.n; i++) {
        const sa = (o.px[i] - w.x) * nx + (o.pz[i] - w.z) * nz, sb = (o.px[i + 1] - w.x) * nx + (o.pz[i + 1] - w.z) * nz; if ((sa > 0) === (sb > 0)) continue;
        const f = sa / (sa - sb), x = o.px[i] + (o.px[i + 1] - o.px[i]) * f, z = o.pz[i] + (o.pz[i + 1] - o.pz[i]) * f, u = (x - w.x) * tx + (z - w.z) * tz; if (Math.abs(u) < E) { U.push(u); UL.push(held(o, x, z) ? LH : L); }
      }
    }
    // bias (worlds since RL_PASS_GW): the station is to stand at least |bias| cells that way (Rail.reachW moves a station whose platform cannot
    // reach the level of a settlement or another platform close by along the line within its grade): the first place from there on
    // (worlds since RL_OVER_GW) no clear place within RL_SLIDE: over one road, up to S2 (with a bias: while the holds are still met, end);
    // none there either: where the fewest roads cross under the standing train, the nearest of them as far as can be
    // (worlds since RL_OVER_GW) and the land: a station stands at the level of its town, so along its platform the land (the coarse relief
    // the lines are laid on) is to be no more than a tunnel's depth over that level and no more than RL_FILL under it. A place off the roads
    // with such land comes first; where the line has none, the land is to be no worse than where the station stood unmoved: a slide over
    // a road took a station 540 cells along into a hill, in a cutting 155 cells deep (seed 4, El Luz)
    const LB = [0, 0, 0], BM = new Map(), bad = u0 => { if (!over || !w.s) return 0; let e = BM.get(u0); if (e == null) { e = 0; for (let k = -2; k <= 2; k++) { Roads.lat(T, N, w.x + tx * (u0 + k * RL_PL * 8), w.z + tz * (u0 + k * RL_PL * 8), LB); e = Math.max(e, LB[0] - w.s.y - RL_TUN, w.s.y - LB[0] - RL_FILL); } BM.set(u0, e); } return e; };
    const b0 = bad(dir ? bias : 0), lims = b0 > 0 ? [0, b0] : [0];
    const near = u0 => Math.abs(u0) <= RL_SLIDE || !w.s || Math.hypot(w.x + tx * u0 - w.s.x, w.z + tz * u0 - w.s.z) - w.s.R <= RL_EDGE, free = u0 => near(u0) && U.every((u, i) => Math.abs(u - u0) > UL[i]);
    const cost = u0 => { let n = 0, h = 0, m = 1e9; for (let i = 0; i < U.length; i++) { const d = Math.abs(U[i] - u0); if (d <= RL_NOX * RD_STEP) n++; else if (d <= UL[i] && UL[i] > L) h++; if (d < m) m = d; } return n * 1e6 + h * 1e4 + Math.min(99, bad(u0)) * 100 - m; };   // (h: a held highway nearer than the track's run)
    const hn = u0 => { let h = 0; for (let i = 0; i < U.length; i++) if (UL[i] > L && Math.abs(U[i] - u0) <= UL[i]) h++; return h; }, ret = u0 => { this.sh = hn(u0); this.su = 0; for (const u of U) if (Math.abs(u - u0) <= RL_NOX * RD_STEP) this.su++; return u0; };   // (su: the roads under the standing train there)
    if (dir) {
      const lim = end == null ? bias : end;
      for (const lm of lims) { const ok = u0 => free(u0) && bad(u0) <= lm;
        for (let u0 = bias; Math.abs(u0) <= RL_SLIDE; u0 += dir * 16) if (ok(u0)) return ret(u0);
        if (over) for (let u0 = bias; Math.abs(u0) <= S2 && dir * u0 <= dir * lim; u0 += dir * 16) if (ok(u0)) return ret(u0); }
      if (!over) return ret(bias);
      let bu = bias, bc = cost(bias);
      for (let u0 = bias; Math.abs(u0) <= RL_SLIDE && dir * u0 <= dir * lim; u0 += dir * 16) { const c = cost(u0); if (c < bc - .01) { bc = c; bu = u0; } }
      return ret(bu);
    }
    if (!U.length && b0 <= 0) return ret(0);
    for (const lm of lims) for (let d = 0; d <= S2; d += 16) for (const u0 of d ? [d, -d] : [0]) if (free(u0) && bad(u0) <= lm) return ret(u0);
    if (!over) return ret(0);
    let bu = 0, bc = cost(0); for (let d = 16; d <= RL_SLIDE; d += 16) for (const u0 of [d, -d]) { const c = cost(u0); if (c < bc - .01) { bc = c; bu = u0; } }
    return ret(bu);
  },
  // the midpoint bending of a road (Roads.bend), gentler: rails do not wind
  // K (worlds since RL_TURN_GW): the point before p and the point after q, [x, z, x, z] (NaN where there is none): a bend that would
  // sharpen the corner at p, at q or its own under RL_RMIN pays for it
  bend(T, N, px, pz, qx, qz, dep, out, K) {
    const L = Math.hypot(qx - px, qz - pz); if (L < 700 || dep > 3) return;
    if (K) {
      const mx = (px + qx) / 2, mz = (pz + qz) / 2, nx = -(qz - pz) / L, nz = (qx - px) / L; let bx = mx, bz = mz, bc = 1e18;
      for (const f of [0, .08, -.08, .16, -.16, .24, -.24]) {
        const x = mx + nx * f * L, z = mz + nz * f * L, c = (this.cost(T, N, px, pz, x, z) + this.cost(T, N, x, z, qx, qz)) * (1 + Math.abs(f) * .4) + this.tight(K[0], K[1], px, pz, x, z) + this.tight(px, pz, x, z, qx, qz) + this.tight(x, z, qx, qz, K[2], K[3]);
        if (c < bc) { bc = c; bx = x; bz = z; }
      }
      const n0 = out.length; this.bend(T, N, px, pz, bx, bz, dep + 1, out, [K[0], K[1], qx, qz]);
      const lx = out.length > n0 ? out[out.length - 2] : px, lz = out.length > n0 ? out[out.length - 1] : pz; out.push(bx, bz); this.bend(T, N, bx, bz, qx, qz, dep + 1, out, [lx, lz, K[2], K[3]]);
      return;
    }
    const mx = (px + qx) / 2, mz = (pz + qz) / 2, nx = -(qz - pz) / L, nz = (qx - px) / L;
    let bx = mx, bz = mz, bc = 1e18;
    for (const f of [0, .08, -.08, .16, -.16, .24, -.24]) { const x = mx + nx * f * L, z = mz + nz * f * L, c = (this.cost(T, N, px, pz, x, z) + this.cost(T, N, x, z, qx, qz)) * (1 + Math.abs(f) * .4); if (c < bc) { bc = c; bx = x; bz = z; } }
    this.bend(T, N, px, pz, bx, bz, dep + 1, out); out.push(bx, bz); this.bend(T, N, bx, bz, qx, qz, dep + 1, out);
  },
  // (Rail.roadsBy, Rail.beside, Rail.rmin, Rail.rcorner, Rail.tight, Rail.kept, Rail.ease: the measures of the route, 35_track_route.js)
  // Chaikin on a closed polygon (the last point repeats the first): the quadratic B-spline, through the middle of every edge
  round(V, it) {
    let P = V.slice(0, V.length - 2);
    for (let k = 0; k < it; k++) { const n = P.length >> 1, Q = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = P[i * 2], az = P[i * 2 + 1], bx = P[j * 2], bz = P[j * 2 + 1]; Q.push(ax * .75 + bx * .25, az * .75 + bz * .25, ax * .25 + bx * .75, az * .25 + bz * .75); } P = Q; }
    return P;
  },
  // where along its platform station q gets its hall and how long it is: [cells from the middle of the platform, half length], or null.
  // The first place, the longest hall first, whose widened bed keeps clear of every road around (their pavement and kerbs: a road out of
  // town passes beside the hall, not through it)
  hspot(T, N, r, q) {
    for (const hl of [RL_HL, 44, 32]) { const hu = this.hfree(T, N, r, q, hl); if (hu != null) return [hu, hl]; }
    return null;
  },
  hfree(T, N, r, q, HL) {
    const pt = (u, a) => this.spt(r, q, u, a);
    const lim = RL_PL * RD_STEP - HL - 20;
    for (let n = 0; n <= 20; n++) {
      const hu = (n + 1 >> 1) * (n & 1 ? 16 : -16); if (Math.abs(hu) > lim) continue; const S = []; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
      for (let u = hu - HL - 14; u <= hu + HL + 14; u += 7) for (let a = RL_PW[0]; a <= RL_HW + 4; a += 7) { const p = pt(u, a); S.push(p); x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]); x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]); }
      let ok = true; const RS = Roads.cand(T, N, x0 - 240, z0 - 240, x1 + 240, z1 + 240, []).filter(o => !o.rail && o.cls !== 5);
      // nor near where two roads cross: an interchange there may lay its ramps round the crossing (35_span.js)
      const J = []; for (let a = 0; a < RS.length; a++) { const o = RS[a]; if (!o.ring) J.push(0, o.px[0], o.pz[0], 0, o.px[o.n - 1], o.pz[o.n - 1]); for (let b = a + 1; b < RS.length; b++) Roads.cross(o, RS[b], J); }   // (an end of a road meets another one there)
      for (let k = 0; k < J.length && ok; k += 3) for (const p of S) if (Math.hypot(p[0] - J[k + 1], p[1] - J[k + 2]) < 170) { ok = false; break; }
      for (const o of RS) {
        if (!ok) continue; const m = RD_CLS[o.cls].w + (o.ring ? 34 : 4);   // (a ring may have the ramps of an interchange running beside it)
        for (let i = 0; i + 1 < o.n && ok; i++) { const ax = o.px[i], az = o.pz[i], dx = o.px[i + 1] - ax, dz = o.pz[i + 1] - az, ll = dx * dx + dz * dz || 1;
          if (Math.min(ax, ax + dx) > x1 + m || Math.max(ax, ax + dx) < x0 - m || Math.min(az, az + dz) > z1 + m || Math.max(az, az + dz) < z0 - m) continue;
          for (const p of S) { const t = clamp(((p[0] - ax) * dx + (p[1] - az) * dz) / ll, 0, 1); if (Math.hypot(p[0] - ax - dx * t, p[1] - az - dz * t) < m) { ok = false; break; } } }
      }
      if (ok) return hu;
    }
    return null;
  },
  // a point of station q of line r: u cells along the track from the middle of its platform, a cells across from the outer track there,
  // on the side of the town
  spt(r, q, u, a) {
    const ss = q.i * RD_STEP, P0 = (r.n - 1) * RD_STEP, t = r.ln ? clamp(ss + u, 0, P0) : ((ss + u) % P0 + P0) % P0; a += q.off || 0;
    const f = t / RD_STEP, i = Math.min(r.n - 2, Math.floor(f)), k = f - i, dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], d = Math.hypot(dx, dz) || 1;
    return [r.px[i] + dx * k - dz / d * a * q.side, r.pz[i] + dz * k + dx / d * a * q.side];
  },
  // ---- the road to a station (worlds since RL_RD_GW) ----
  // Every station has a road: from the forecourt before its hall (before the platform where it has no hall) to its town, the first
  // RL_RD_IN cells square to the track, held at the height of the station at its end. A halt in the country has no town: its road
  // runs on to the nearest settlement. It is a road like
  // the road to an airport (Air.road): Roads.cand lists it, Roads.into hands its end to the town, which runs a street to it, and
  // every junction, crossing and vehicle treats it as any road. The line needs only where the station stands, never a height that
  // is made later, and no railway is asked for it while a railway is being made (Rail.mk): what a railway reads of the roads is the
  // net without the station roads, whatever was asked before.
  // the forecourt of a station: [u along the platform from its middle, a across it from the outer track] of the point where the axis
  // of its road ends, at the kerb of the bed before the hall (beside the platform where there is no hall). The round end of the road
  // reaches half its width on over the bed: there the bed keeps its cells (Span.apply), the forecourt is the station's
  fore(q) { const a = (q.hall ? RL_HW : RL_PW[1] + 1) + 2; return [q.hall ? q.hu : 0, q.fo < 0 ? -a : a]; },   // (fo -1: the far side of the tracks, Rail.sroad)
  // where a road vehicle serves station q: the kerb of its forecourt where it has a road (Rail.sroad), else the middle of its platform
  door(T, r, q) { const o = T.gw >= RL_RD_GW ? this.sroad(T, r, q) : null, i = this.wrap(r, q.i); return o ? [o.px[o.n - 1], o.pz[o.n - 1]] : [r.px[i], r.pz[i]]; },
  scls(q) { return q.s && q.s.kind && !q.s.stub ? 2 : 1; },   // (the class of the road: a street of the town, a track from a halt in the country)
  sroad(T, r, q) {
    if (q.rd !== undefined) return q.rd; let s = q.s; if (!s) return q.rd = null;
    if (s.stub) {   // a halt in the country (35_track_trunk.js) has no town: its road runs to the nearest settlement, from its side of the tracks
      const M = this.spt(r, q, 0, 0), M1 = this.spt(r, q, 0, 1); let best = null, bd = 1e9;
      for (let gz = s.gz - 2; gz <= s.gz + 2; gz++) for (let gx = s.gx - 2; gx <= s.gx + 2; gx++) { const t = Settle.cell(T, gx, gz).s; if (!t) continue; const d = Math.hypot(t.x - M[0], t.z - M[1]) - t.kind * 250; if (d < bd) { bd = d; best = t; } }
      if (!best) return q.rd = null;
      q.fo = (best.x - M[0]) * (M1[0] - M[0]) + (best.z - M[1]) * (M1[1] - M[1]) < 0 ? -1 : 1; s = best;   // (a halt has a platform on either side of its two tracks: the road that began on the far side came round and over the platform)
    }
    const [u, a] = this.fore(q), sg = a < 0 ? -1 : 1, E = this.spt(r, q, u, a), P = this.spt(r, q, u, a + 20 * sg), Q = this.spt(r, q, u, a + RL_RD_IN * sg);
    let V = [E[0], E[1], P[0], P[1], Q[0], Q[1]];
    if (q.s.stub) {   // laid over the land as the home street's roads are (Roads.spurs), over the net without the station roads, as a railway is
      const q0 = T.q, w0 = WL, N = T._rn || Roads.init(T); T.q = 0; this.mk = (this.mk || 0) + 1; try { Roads.bend(T, N, Q[0], Q[1], s.x, s.z, null, s, 1, V); } finally { this.mk--; }
      V = Air.dodge(T, V.concat([s.x, s.z]), null); T.q = q0; WL = w0;
    } else V.push(s.x, s.z);
    // (the line was drawn from the station; the road runs from its settlement to the kerb, as the road to an airport does: the first
    // end of a road is a real settlement, which is how the navigator and the towns read every road, Roads.snap)
    const R = []; for (let k = V.length - 2; k >= 0; k -= 2) R.push(V[k], V[k + 1]);
    const W = Roads.clip(Roads.smooth(R), s, 0), e = { x: E[0], z: E[1], R: 14, y: q.y, kind: 1, gx: s.gx, gz: s.gz, b: s.b, name: q.name || s.name, stn: q };
    const o = Roads.mk('st' + r.key + ':' + r.st.indexOf(q), this.scls(q), W, s, e); if (o.n < 3) return q.rd = null;
    o.stn = q; return q.rd = o;
  },
  // the station roads whose line may pass the rectangle (none while a railway is being made: see sroad)
  roads(T, x0, z0, x1, z1, out) {
    if (!this.ok(T) || T.gw < RL_RD_GW || this.mk) return out; const M = 3600;   // (the road of a halt runs up to two settlement cells)
    for (const r of this.cand(T, x0 - M, z0 - M, x1 + M, z1 + M, [])) for (const q of r.st) { const o = this.sroad(T, r, q); if (o && o.x0 <= x1 && o.x1 >= x0 && o.z0 <= z1 && o.z1 >= z0) out.push(o); }
    return out;
  },
  // the half width of the bed of loop r at its segment i on the side of point (x, z): a station hall widens only its own side
  wAt(r, i, x, z) {
    const w = r.wd[i]; if (!r.ws || !r.ws[i]) return w;
    return ((r.px[i + 1] - r.px[i]) * (z - r.pz[i]) - (r.pz[i + 1] - r.pz[i]) * (x - r.px[i]) < 0 ? -1 : 1) === r.ws[i] ? w : r.wb ? r.wb[i] : RL_PW[1] + 1;
  },
  wrap(r, i) { if (r.ln) return clamp(Math.round(i), 0, r.n - 1); const P = r.n - 1; return ((Math.round(i) % P) + P) % P; },
  // every loop whose line may pass the rectangle
  // the railways of the regions around a rectangle (of: Rail.loop, or Rail.draft for whoever asks while a railway is being made)
  regs(T, x0, z0, x1, z1, out, of) {
    if (!this.ok(T)) return out;
    for (let rz = Math.floor(z0 / RL_G) - 1; rz <= Math.floor(z1 / RL_G) + 1; rz++) for (let rx = Math.floor(x0 / RL_G) - 1; rx <= Math.floor(x1 / RL_G) + 1; rx++) {
      if (T.gw >= RL_REACH_GW) { const W = this.towns(T, rx, rz); if (!W || W.box[0] > x1 || W.box[2] < x0 || W.box[1] > z1 || W.box[3] < z0) continue; }
      const r = of.call(this, T, rx, rz); if (r && r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) out.push(r);
    }
    return out;
  },
  drafts(T, x0, z0, x1, z1, out) { return this.regs(T, x0, z0, x1, z1, out, this.draft); },
  cand(T, x0, z0, x1, z1, out) {
    this.regs(T, x0, z0, x1, z1, out, this.loop);
    if (T.gw >= TR_GW) this.trCand(T, x0, z0, x1, z1, out);   // the pieces of the trunk lines (35_track_trunk.js)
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
    if (r.p0) return r.p0; if (r.ln) return this.pre0L(T, r);   // an open line (35_track_net.js)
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
    const H = this.passes(T, r);
    Seaway.lift(T, r, hy, wet, wl, H, true);   // over a sea lane the line is held high enough for its ships (38_seaway.js)
    // (a harbour asked for the lanes may have asked a junction beside this line, which made the line without the lanes of that harbour
    // (Xplan.junc): the line made inside stands, as it does when the harbour is asked first, so the junction and the line agree)
    T.q = q0; WL = w0; if (r.p0) return r.p0;
    Span.hold({ n, hy, closed: true }, H, s, T.gw >= SP_TOL_GW ? SP_TOL : 0); hy[m] = hy[0];
    r.p0 = hy; r.H0 = H; r.gn = gn; r.wl = wl; r.g0 = g; r.wet = wet;
    return hy;
  },
  // ... and where another loop crosses it, one of the two goes over the other (Rail.junc decides from both grade lines above)
  pre(T, r) {
    if (r.pre) return r.pre; if (r._c) { this._re = (this._re || 0) + 1; return r._c; }   // (asked again while its control points are found: the line so far)
    const p0 = this.pre0(T, r), N = T._rn || Roads.init(T), H = r.H0.slice();
    for (const o of this.cand(T, r.x0, r.z0, r.x1, r.z1, [])) if (o !== r) for (const j of Xing.pair(T, N, r, o)) { const me = j.A === r, c = me ? j.iA : j.iB, y = me ? j.yA : j.yB; if (Math.abs(y - this.yat(T, r, c, 1)) > .05) H.push({ c, y, k: 2, kb: 0, j: { up: -1 } }); }
    const line = E => { const A = E ? H.concat(E) : H; if (A.length === r.H0.length) return p0; const hy = p0.slice(); Span.hold({ n: r.n, hy, closed: !r.ln }, A, RD_CLS[7].sl * RD_STEP, T.gw >= SP_TOL_GW ? SP_TOL : 0); if (!r.ln) hy[r.n - 1] = hy[0]; return hy; };
    r.HP = H.slice(r.H0.length);   // (the holds two tracks left each other: Rail.slack counts them for a road, RL_MEET_GW)
    if (T.gw >= RL_CTL_GW) { r._c = line(); try { for (const h of this.ctl(T, N, r, line, r.HP)) H.push(h); } finally { r._c = null; } r.HP = H.slice(r.H0.length); }   // (and the roads that cannot come to it, 35_track_route.js)
    return r.pre = line();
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
    Span.hold(r, H.map(h => Math.abs(h.y - this.yat(T, r, h.c)) < .05 ? Object.assign({}, h, { k: 0 }) : h), s, T.gw >= SP_TOL_GW ? SP_TOL : 0); if (!r.ln) hy[m] = hy[0];
    const near = i => { if (r.ln && this.yard(r, i * RD_STEP) >= 0) return true; for (const q of r.st) if (this.dI(r, i, q.i) <= RL_PL + 2) return true; for (const h of XH) if (this.dI(r, i, h.c) <= h.k + 2) return true; return false; };
    for (let i = 0; i < m; i++) { if (near(i)) continue; if (wet[i] || hy[i] - g[i] > SP_BRH && !Span.emb(H, i, n, true)) br[i] = 1; else if (g[i] - hy[i] > RL_TUN) tn[i] = 1; }
    for (let i = 0; i < m; i++) if (tn[i]) { let j = i; while (j + 1 < m && tn[j + 1]) j++; if (j - i < 3) for (let q = i; q <= j; q++) tn[q] = 0; i = j; }   // a short tunnel is a cutting
    if (!r.ln) { br[m] = br[0]; tn[m] = tn[0]; }
    Seaway.rail(T, r, near);   // over a sea lane: a high bridge with no pier in the lane, or a span that opens (38_seaway.js)
    Span.force(r, H); Span.runs(T, r);
    // a hall stands on the ground: a station whose widened stretch is on a bridge or in a tunnel keeps its bare platform
    if (r.ws) for (const q of r.st) if (q.hall) {
      const c = q.i + Math.round(q.hu / RD_STEP), k = Math.ceil((q.hl + 14) / RD_STEP); let bad = false; for (let d = -k - 1; d <= k + 1 && !bad; d++) { const j = this.wrap(r, c + d); if (br[j] || tn[j]) bad = true; }
      if (bad) { q.hall = 0; for (let d = -k; d <= k; d++) { const j = this.wrap(r, c + d); r.wd[j] = r.wb ? r.wb[j] : RL_PW[1] + 1; r.ws[j] = 0; } if (!r.ln) { r.wd[m] = r.wd[0]; r.ws[m] = r.ws[0]; } }
    }
    // the level crossings of the loop
    r.xs = []; for (const h of XH) { const j = h.j; if (j.lc) r.xs.push(j); }
    return r;
  },
  // the price of a straight piece for a railway: like a road's (Roads.cost), but every climb costs three times as much
  cost(T, N, px, pz, qx, qz) {
    const L = Math.hypot(qx - px, qz - pz), n = Math.max(2, Math.ceil(L / 150)), o = N.o; let c = Roads.cost(T, N, px, pz, qx, qz, null, null), h0 = 0;
    for (let i = 0; i <= n; i++) { Roads.lat(T, N, px + (qx - px) * i / n, pz + (qz - pz) * i / n, o); if (i) c += Math.abs(o[0] - h0) * 32 + o[2] * 30 * L / (n + 1); h0 = o[0]; }
    if (this.rdn) c += this.beside(this.rdn, px, pz, qx, qz);
    if (this.av) { const m = Math.max(n, Math.ceil(L / 40)); for (let i = 0; i <= m; i++) { const x = px + (qx - px) * i / m, z = pz + (qz - pz) * i / m; for (const v of this.av) if (Math.hypot(x - v.x, z - v.z) < v.R + 40 + 2 * RD_STEP) c += 1e7; } }   // (a settlement the line goes round, Rail.unmet: no piece through its skirt)
    return c;
  },
  // ---- Xing.make for a pair with a railway: a level crossing or a bridge ----
  // The track keeps its grade line (Rail.pre) and the road comes to it: level with it, over it or under it. Only a road held at a
  // town's level moves the track (as little as it can).
  // how far the grade line of loop R may move at point i, up (dir > 0) or down (dir < 0): to the edge of the band its platforms and
  // settlements leave it there (each hold h allows h.y ± its grade over the distance), measured from where the line is. The room was the
  // grade from the nearest hold alone, from the hold's height, not from the line's: a line already falling at its grade off a village got
  // "8.7 cells of room" for a junction 12 points away, the junction moved it 6 cells and the village's hold lost to it (Span.hold: the
  // nearer wins), so the track ran through the village a storey below it (rail.mjs test, seed 99)
  // (worlds since RL_TWIN_GW) every other crossing of the loop within RL_XR points is a hold at the line's height too, and each of two may
  // take only half of the grade between them: a bridge that lifted the track 11 cells left it 43 points on no way down to the next crossing,
  // held at the line, and the track had a cliff there (rail.mjs steep steps, seed 4242)
  // (worlds since RL_MEET_GW, post) for a road the room is measured from the line the tracks have settled between themselves (Rail.pre), and where
  // two tracks cross is a hold of it as a platform is: asked from the line before, a track that had gone 18 cells down under another loop had "room"
  // counted from where it no longer was, a dirt road two points on took it back up to the land for a level crossing, and the track stood at
  // two heights two points apart (seed 4, loop rl2147516415 at 1648,-2286: a step of 18.9)
  slack(T, R, i, dir, post) {
    this.pre0(T, R); const Z = post && T.gw >= RL_MEET_GW ? 0 : 1, s = RD_CLS[7].sl * RD_STEP, P = R.n - 1, y = this.yat(T, R, i, Z); let lo = -1e9, hi = 1e9;
    if (T.gw < RL_BAND_GW) { let m = 1e3; for (const h of R.H0) { const d = this.dI(R, i, h.c); m = Math.min(m, Math.max(0, d - h.k) * s); } return m; }
    for (const h of Z ? R.H0 : R.H0.concat(R.HP)) { const d = this.dI(R, i, h.c); const m = Math.max(0, d - h.k) * s; lo = Math.max(lo, h.y - m); hi = Math.min(hi, h.y + m); }
    if (T.gw >= RL_TWIN_GW) {   // the other crossings of the loop close by keep the track at its line: each of two may take half the grade between them
      const N = T._rn, ii = this.wrap(R, Math.round(i)), x = R.px[ii], z = R.pz[ii], E = RL_XR * RD_STEP;
      for (const o of Roads.cand(T, N, x - E, z - E, x + E, z + E, [])) if (!o.rail) for (const c of Xplan.xs(T, N, R, o)) {
        const ir = c.A === R ? c.iA : c.iB; const d = this.dI(R, i, ir); if (d < .5 || d > RL_XR) continue;
        const m = Math.max(0, d - 8) * s / 2, yo = this.yat(T, R, ir, Z); lo = Math.max(lo, yo - m); hi = Math.min(hi, yo + m);
      }
    }
    // (since RL_MEET_GW) a line that is itself outside what a crossing close by leaves it (on a grade, within the flat of that crossing) has no room
    // at all: the room was counted towards that crossing's height, the track was lifted 1.7 cells to a road with a flat piece of its own, and a point
    // on stood the next crossing at the line's height, 2 cells up (seed 101)
    if (T.gw >= RL_MEET_GW && (y < lo - .05 || y > hi + .05)) return 0;
    return Math.max(0, Math.min(1e3, dir > 0 ? hi - y : y - lo));
  },
  // the heights a hold with a flat piece of k points each way may take at point i of R, between what cannot move (its platforms, its joints, the
  // settlements it passes; the crossings close by follow a track and do not count): [lo, hi], asked at both ends of the flat. A line that
  // comes down to its station at the full grade has no room for a flat piece at the height it has there, only lower
  room(T, R, i, k) {
    this.pre0(T, R); const s = RD_CLS[7].sl * RD_STEP; let lo = -1e9, hi = 1e9;
    for (const e of [i - k, i + k]) for (const h of R.H0) { const m = Math.max(0, this.dI(R, R.ln ? clamp(e, 0, R.n - 1) : e, h.c) - h.k) * s; lo = Math.max(lo, h.y - m); hi = Math.min(hi, h.y + m); }
    return [lo, hi];
  },
  // the half width of the bed of track R under road O that crosses it at iR: the widest of the pieces the road lies over. The bed as the
  // line was laid (a double line, the fan of a yard, the platforms: r.wb), not the halls: a hall is taken away again when the track
  // is profiled (Rail.prof), after its junctions are known
  bedW(R, iR, O, sn) {
    const e = RD_CLS[O.ring ? 3 : O.cls].w / Math.max(.42, sn) / RD_STEP; let w = RL_W;
    for (let i = Math.floor(iR - e); i <= Math.floor(iR + e); i++) { const j = this.wrap(R, i); if (R.wb) w = Math.max(w, R.wb[j]); else if (R.st && R.st.some(q => this.dI(R, j, q.i) <= RL_PL + 1)) w = Math.max(w, RL_PW[1] + 1); }
    return w;
  },
  yat(T, R, i, z) { const p = z ? this.pre0(T, R) : this.pre(T, R), a = Math.floor(i), f = i - a; return p[this.wrap(R, a)] * (1 - f) + p[this.wrap(R, a + 1)] * f; },   // (an open line: wrap clamps)
  junc(X, T, A, B, iA, iB, x, z) {
    const ta = X.tan(A, iA), tb = X.tan(B, iB), sn = Math.abs(ta[0] * tb[1] - ta[1] * tb[0]), y0n = T.nat(x, z), yp = Span.gnd(T, x, z), low = y => y - yp <= 8, wet = y0n < WL - 1, yg = wet ? WL + 7 : Math.max(WL + 3, y0n), lo = wet ? WL + 7 : WL + 3;
    const rA = !!A.rail, R = rA ? A : B, O = rA ? B : A, iR = rA ? iA : iB, iO = rA ? iB : iA;
    // (worlds since XB_GW: what holds the road is asked whole, Xing.band: its towns at any distance, a greater road alongside, its
    // junctions. A road 27 points from its town was asked to pass 36 cells over the town's level, a storey above a track on an
    // embankment; a dirt road was given a level crossing 18 cells above the greater road it joins five points on: neither got there)
    const XB = T.gw >= XB_GW, k0 = O.rail ? 0 : (RD_CLS[O.ring ? 3 : O.cls].w + RL_W + 12) / Math.max(.42, sn) / RD_STEP;
    const pO = O.rail ? null : X.pin(O, iO), nO = pO == null && !O.rail && !XB ? X.npin(O, iO) : null, yR = this.yat(T, R, iR, O.rail), fO = O.rail ? this.yat(T, O, iO, 1) : pO != null ? pO : X.free(T, O, iO);
    const nJ = O.rail ? null : XB ? (pO == null ? X.band(T, O, iO, k0) : null) : X.jpin(T, O, iO, k0);   // an interchange on the road close by holds it at its level
    const rch = (n, y) => !n ? y : n.lo != null ? clamp(y, n.lo, n.hi) : clamp(y, n.y - n.d * n.s, n.y + n.d * n.s), rO = y => rch(nJ, rch(nO, y));
    // (level with the track the road lies flat over the bed only, Xing.hk: a shorter flat than under or on a deck, so it comes nearer. Asked with the
    // flat of a bridge, a dirt road two points out of the corridor it shares with a greater road had no height but that one's, 3.6 cells over the track)
    const nL = XB && nJ ? X.band(T, O, iO, (RD_CLS[7].w + RD_CLS[O.cls].w * Math.sqrt(Math.max(0, 1 - sn * sn)) + 6) / Math.max(.42, sn) / RD_STEP) : null, rL = XB ? y => rch(nL, y) : rO;
    const j = { x, z, A, B, iA, iB, ta, tb, sn, ty: XG.CROSS, st: '', up: -1, yA: 0, yB: 0, rr: 0, isl: [], rmp: null, key: A.key + '|' + B.key + '@' + Math.round(x) + ',' + Math.round(z), lc: 0 };
    if (T.gw >= RD_FIT_GW && !O.rail) j.wb = this.bedW(R, iR, O, sn);
    const set = (yr, yo) => { if (rA) { j.yA = yr; j.yB = yo; } else { j.yA = yo; j.yB = yr; } };
    // a road that runs in one corridor with a greater road of its settlement (Span.sib) crosses the track as that
    // one does, at its heights: decided one by one, the two of a corridor went one over the track and one under it, a storey apart side by side
    if (!O.rail && !O.ring && O.cls <= 4) {
      const N = T._rn, [ox, oz] = X.tan(O, iO), w = RD_CLS[O.cls].w;
      for (const C of Roads.cand(T, N, x - 120, z - 120, x + 120, z + 120, [])) {
        if (C === O || C.rail || C.cls > 4 || !(C.ring || C.cls > O.cls || C.cls === O.cls && C.key < O.key) || !(O.a && (O.a === C.a || O.a === C.b) || O.b && (O.b === C.a || O.b === C.b))) continue;
        const f = X.near(C, x, z), [cx, cz] = X.pt(C, f), [tx, tz] = X.tan(C, f); if (Math.hypot(cx - x, cz - z) >= w + RD_CLS[C.ring ? 3 : C.cls].w + 6 || Math.abs(ox * tx + oz * tz) < .9) continue;
        for (const g of X.pair(T, N, C, R)) if (Math.hypot(g.x - x, g.z - z) < 160 && g.ty !== XG.CROSS) {
          // (since RL_MEET_GW the road takes the greater road's height and its side, the track keeps its own line where that leaves the room: a line on a grade had 2 cells more three points on, was held there at the height it has at the greater road's bridge, and a step of 14 cells was left to its next crossing, seed 17)
          const gy = g.A === C ? g.yA : g.yB, gr0 = g.A === C ? g.yB : g.yA, gr = T.gw < RL_MEET_GW ? gr0 : gr0 > gy ? Math.max(yR, gy + XG_CLR) : Math.min(yR, gy - XG_CLR); set(gr, gy); j.ty = g.ty; j.up = g.up < 0 ? -1 : (g.A === C) === (g.up === 0) ? (rA ? 1 : 0) : (rA ? 0 : 1); j.sg = C; return j; }
      }
    }
    // no level crossing where a train stands at a platform: there the road goes over the track
    const inY = this.yard(R, iR * RD_STEP) >= 0, atSt = R.st && R.st.some(q => this.dI(R, iR, q.i) <= RL_NOX) || inY;   // (nor in the yard of a terminus, ever)
    const big0 = O.rail || O.ring || O.cls >= 3 || wet || sn < .3 || atSt || R.tk === 2, big = big0 || this.twin(X, T, R, O, iR, iO, sn); if (big && !big0) j.tw = 1;   // (a double line crosses no road on the level. j.tw: a bridge for its neighbour's sake alone, Rail.chain)
    // (since RL_MEET_GW) to a road that cannot move the track comes by its slack only; what is left, a cell at most, is the road's kerb. A track on its
    // full grade, lifted .7 to a ring road with a flat piece, had no way down under a motorway 19 points on: a step of 14.6 (seed 99 river at 4136,123)
    const pin = () => { if (T.gw < RL_MEET_GW) return pO; const q = this.slack(T, R, iR, pO - yR, 1), y = yR + clamp(pO - yR, -q, q); return Math.abs(pO - y) <= 1 ? y : pO; };
    if (!big && Math.abs(yR - fO) <= 14 && Math.abs(pO != null ? pO - yR : rL(yR) - yR) <= 2) {   // a level crossing: the track and the road at one height
      const d = rL(yR) - yR, sl = XB && pO == null ? this.slack(T, R, iR, d, 1) : 0, y = pO != null ? pin() : yR + clamp(d, -sl, sl); set(y, pO != null ? pO : y); j.lc = 1;   // (towards the height the road reaches, as far as the track's slack lets it come)
      return j;
    }
    // a bridge: the road over the track (motorways, rings, a road high above, a track on the ground), or the track over the road
    let yr = yR, yo, up;   // up: the track is the upper one
    if (O.rail) {   // two loops: the same one goes over at every crossing of the pair, the one that runs higher there on the whole
      const o = [], A0 = R.key < O.key ? R : O, B0 = A0 === R ? O : R; let d = 0; Roads.cross(A0, B0, o);
      for (let q = 0; q < o.length; q += 3) d += this.yat(T, R, X.near(R, o[q + 1], o[q + 2]), 1) - this.yat(T, O, X.near(O, o[q + 1], o[q + 2]), 1);
      up = d > 0 || d === 0 && R.key > O.key; const D = Math.max(0, up ? fO + XG_CLR - yR : yR + XG_CLR - fO), sR = this.slack(T, R, iR, up ? 1 : -1), sO = this.slack(T, O, iO, up ? -1 : 1), a0 = D * sR / (sR + sO + 1e-6);   // shared by the free room of each
      yr = yR + (up ? a0 : -a0); yo = fO + (up ? a0 - D : D - a0);
      // (since RL_MEET_GW) where the two have less room together than a storey, the roads close by (they follow a track) no longer count, only what
      // cannot move (Rail.room): each track is first where its own holds let a flat piece be, and the rest of the storey is shared by the room left.
      // With no room on either side the whole storey went to the second of the pair, 18 cells down six points before its own station (seed 4)
      if (T.gw >= RL_MEET_GW && sR + sO < D) {
        const [l1, h1] = this.room(T, R, iR, 2), [l2, h2] = this.room(T, O, iO, 2), bR = l1 <= h1 ? clamp(yR, l1, h1) : yR, bO = l2 <= h2 ? clamp(fO, l2, h2) : fO;
        const D2 = Math.max(0, up ? bO + XG_CLR - bR : bR + XG_CLR - bO), qR = Math.max(0, up ? h1 - bR : bR - l1), qO = Math.max(0, up ? bO - l2 : h2 - bO), a = qR + qO > 1e-3 ? D2 * qR / (qR + qO) : D2 / 2;
        yr = bR + (up ? a : -a); yo = bO + (up ? a - D2 : D2 - a);
      } }
    else if (pO != null) { if (Math.abs(pO + XG_CLR - yR) < Math.abs(pO - XG_CLR - yR) || pO - XG_CLR < lo) { up = 1; yr = Math.max(yR, pO + XG_CLR); } else { up = 0; yr = Math.min(yR, pO - XG_CLR); } yo = pO;
      // (the track cannot leave its band: the road crosses it level. Since RL_BAND_GW also over water and off the ground, where the road
      // held at its town's level comes out on a causeway: the track went 24 cells up over it beside a level crossing of the town's ring
      // road two points on, and the station of Österdal 25 points on was not level, seed 99)
      // (since RL_MEET_GW: whenever the level is nearer than the storey. A double line three cells over the road of an airfield, level all its
      // length, took the whole storey without the room for it, 21 cells up beside a bridge it passes under: steps of 18.7, 5.9 and 4, seed 12 at 3181,3495)
      if (Math.abs(yr - yR) > this.slack(T, R, iR, yr - yR, 1) + 2 && Math.abs(pO - yR) <= (T.gw >= RL_MEET_GW ? Math.max(2, Math.abs(yr - yR) - .01) : 2) && (T.gw >= RL_BAND_GW || !wet && low(yR)) && !inY) { set(pin(), pO); j.lc = 1; return j; } }
    else {
      up = !big && fO < yR - XG_CLR / 2 && yR - XG_CLR >= lo ? 1 : 0;
      yo = up ? yR - XG_CLR : yR + XG_CLR;
      if (nO || nJ) {   // a road held close by (a settlement, an interchange): the side it can reach, and if it reaches neither, the track
        // moves to it (within the slack its platforms leave), as it does for a road held at a town's level
        const opt = u => { let o = rO(u ? yR - XG_CLR : yR + XG_CLR); if (XB && u && o < lo && rO(lo) >= lo - 1e-6) o = lo;   // (a road that would pass under the track below the water's edge passes at the edge, and the track lifts by the rest)
          const t = u ? Math.max(yR, o + XG_CLR) : Math.min(yR, o - XG_CLR); return { u, o, t, c: Math.abs(t - yR) + ((u ? o < Math.min(lo, rO(lo)) : t < lo) ? 1e9 : 0) }; };   // (a road held below lo by its interchange close by is no reason to put it over the track: it is that low there anyway)
        const a = opt(1), b = opt(0), m = (up ? a : b).c <= 1 ? (up ? a : b) : a.c < b.c ? a : b;
        // (since RL_MEET_GW by its true slack and not a cell more here too: a track coming down at its full grade was lifted .6 of a cell to a road held
        // 23.4 under it, "a cell is always there", got a flat piece of five points for it, and its next crossing 62 points on at the line's height could
        // no longer be met: a step of 45.6 cells between the two, seed 37 loop rl2147516415 at 4815,28. The road takes the last cell on its approach)
        if (m.c < 1e9 && m.c <= Math.max(T.gw >= RL_MEET_GW ? .05 : 1, this.slack(T, R, iR, m.t - yR, 1))) { up = m.u; yo = m.o; yr = m.t; }
        // (since XB_GW the track comes to the road as far as its slack lets it, on the ground, off it or over water, where the two share a causeway:
        // the road has no other height to be at. The track moves by its true slack and not a cell more, the road takes the last cell or two on a
        // steeper approach: a track with another crossing eight points on has none, and lifted by .8 there it got a flat piece and a step of 5 cells
        // to the next one. Never under the land deeper than a cutting goes: two tunnels do not meet on the level)
        else if (XB && !O.ring && !inY && R.tk !== 2 && yp - yR <= RL_TUN && Math.abs(rL(yR) - yR) <= this.slack(T, R, iR, rL(yR) - yR, 1) + 1.75) { const d = rL(yR) - yR, sl = this.slack(T, R, iR, d, 1), y = yR + clamp(d, -sl, sl); set(y, y); j.lc = 1; return j; }
        else if (!XB && Math.abs(rO(yR) - yR) <= 2 && !O.ring && !wet && low(yR) && !inY) { set(yR, yR); j.lc = 1; return j; }   // neither: a road held at the track's own level (it leaves a town beside its station) crosses it level, never a cliff (on the ground: not where both would be bridges. The ground of a town is its pad, and in a cutting, with the land above both, they cross level too: else the road went over the track there and left a cliff to the junction it is held at)
        else if (m.c < 1e9) { up = m.u; if (XB && up && yR - XG_CLR < lo) up = 0; yo = up ? yR - XG_CLR : yR + XG_CLR; }   // (neither side reached and no level crossing: never an underpass below the water's edge, a road 15 cells under a lake)
      }
    }
    j.ty = XG.FLY; set(yr, yo); j.up = up ? (rA ? 0 : 1) : (rA ? 1 : 0);
    if (Math.max(yr, yo) <= yg + 4) j.ty = XG.UNDER;
    return j;
  },
  // (worlds since RD_FIT_GW) whether road O (index io) and loop R (index ir) would cross on the level if their heights agreed, as Rail.junc
  // decides it: a small road, an angle over 17°, a single line, no platform or yard, dry land, the track's own grade line (Rail.pre0, which
  // no junction moves) within 14 cells of the road's land
  level(X, T, R, ir, O, io) {
    if (O.rail || O.ring || O.cls >= 3 || R.tk === 2) return false;
    const ta = X.tan(O, io), tb = X.tan(R, ir), sn = Math.abs(ta[0] * tb[1] - ta[1] * tb[0]); if (sn < .3) return false;
    if (R.st && R.st.some(q => this.dI(R, ir, q.i) <= RL_NOX) || this.yard(R, ir * RD_STEP) >= 0) return false;
    const w0 = WL, [x, z] = X.pt(O, io), wet = T.nat(x, z) < WL - 1; WL = w0;
    return !wet && Math.abs(this.yat(T, R, ir, 1) - X.free(T, O, io)) <= 14;
  },
  // (worlds since RD_FIT_GW) the level nearest to y from which road O, held level k points either side of its index iO by a junction with
  // another road (the lower road of a grade separation, Xplan.lev), still comes to the tracks that cross it close by on the level
  // (Rail.level): within its slope over the points left between that hold and the flat of the crossing. No such level (two tracks a
  // storey apart): y
  meet(X, T, O, iO, k, y) {
    if (O.rail || O.ring || O.cls >= 3 || !this.ok(T)) return y;
    const N = T._rn, s = RD_CLS[O.cls].sl * RD_STEP, [x, z] = X.pt(O, iO), E = (k + 14 / s + 6) * RD_STEP; let lo = -1e9, hi = 1e9;
    for (const R of this.cand(T, x - E, z - E, x + E, z + E, [])) for (const c of Xplan.xs(T, N, O, R)) {
      const io = c.A === O ? c.iA : c.iB, ir = c.A === O ? c.iB : c.iA; if (!this.level(X, T, R, ir, O, io)) continue;
      const ta = X.tan(O, io), tb = X.tan(R, ir), sn = Math.abs(ta[0] * tb[1] - ta[1] * tb[0]);
      const yR = this.yat(T, R, ir, 1), kl = (RD_CLS[7].w + RD_CLS[O.cls].w * Math.sqrt(Math.max(0, 1 - sn * sn)) + 6) / Math.max(.42, sn) / RD_STEP, m = Math.max(0, Math.abs(io - iO) - k - kl) * s;
      if (Math.abs(yR - y) <= m + 1.75) continue;   // (it comes to the track from y: Rail.junc lets the road take the last cell or two)
      lo = Math.max(lo, yR - m); hi = Math.min(hi, yR + m);
    }
    return lo > hi ? y : clamp(y, lo, hi);
  },
  // (worlds since XB_GW) the crossings of one road with one railway, taken together once each is decided (Xing.pair). A road that
  // runs along a line crosses it again and again, and each crossing alone was right: a bridge here, a level crossing 14 points on by
  // the road's town. But the road must get from one to the next within its grade, between the flats each one takes of it (a deck
  // over an oblique crossing is 25 points long), and it could not: it stayed a storey over the level crossing and came into its
  // town 37 cells over the streets (towns by rank, seed 123456). Two crossings next to each other along the road that it cannot
  // join: the bridge of the two becomes a level crossing where one may be (not over water, in a tunnel, in a yard, at a platform, on a double
  // line, of a main road or a ring, and where the road can come to the track at all, Xing.band); two level crossings a track on a
  // grade keeps apart come towards each other as far as the track's slack lets them
  chain(X, T, L) {
    const rA = !!L[0].A.rail, R = rA ? L[0].A : L[0].B, O = rA ? L[0].B : L[0].A; if (O.rail || O.ring) return;
    const s = RD_CLS[O.cls].sl * RD_STEP, io = j => rA ? j.iB : j.iA, ir = j => rA ? j.iA : j.iB, yo = j => rA ? j.yB : j.yA, yr = j => rA ? j.yA : j.yB, set = (j, a, b) => { if (rA) { j.yA = a; j.yB = b; } else { j.yA = b; j.yB = a; } };
    const S = L.filter(j => !j.sg).sort((a, b) => io(a) - io(b)); if (S.length < 2) return;
    const Z = T.gw >= RL_MEET_GW ? 0 : 1;   // (the line a crossing with a road is decided on: the one the tracks have settled, as Rail.junc reads it. Made level at the line before, see Rail.slack)
    const gap = (a, b) => Math.abs(yo(a) - yo(b)) - Math.max(0, io(b) - io(a) - X.hk(O, a).k - X.hk(O, b).k) * s;   // over 0: what the road lacks between the two
    const may = j => {
      const i = ir(j), y = this.yat(T, R, i, Z); if (j.lc || R.tk === 2 || O.cls >= 3 || T.nat(j.x, j.z) < WL - 1 || Span.gnd(T, j.x, j.z) - y > RL_TUN || this.yard(R, i * RD_STEP) >= 0 || R.st && R.st.some(q => this.dI(R, i, q.i) <= RL_NOX)) return false;
      if (T.gw >= RL_MEET_GW && Math.abs(X.free(T, O, io(j)) - y) > 14) return false;   // (as Rail.junc asks of a level crossing: a track 23 cells down in a cutting, the road stayed on its bridge, seed 37 at 4838,258)
      const B = X.band(T, O, io(j), (RD_CLS[O.cls].w + RL_W + 12) / Math.max(.42, j.sn) / RD_STEP); return !B || y >= B.lo - 2 && y <= B.hi + 2;
    };
    const level = j => { const y = this.yat(T, R, ir(j), Z); j.lc = 1; j.ty = XG.CROSS; j.up = -1; j.rmp = null; j.isl = []; set(j, y, y); };
    for (let it = 0; it < 3 * S.length; it++) {
      let ch = 0;
      for (let q = 0; q + 1 < S.length; q++) {
        const a = S[q], b = S[q + 1]; if (gap(a, b) <= SP_TOL) continue;
        const ca = may(a), cb = may(b);
        if (ca && (a.lc || !cb || b.lc || Math.abs(yo(a) - this.yat(T, R, ir(a), Z)) >= Math.abs(yo(b) - this.yat(T, R, ir(b), Z)))) { level(a); ch = 1; }
        else if (cb) { level(b); ch = 1; }
        else if (a.lc && b.lc) {   // both level: the higher comes down, the lower up, each within the slack of the track there
          const g = gap(a, b), hi = yo(a) > yo(b) ? a : b, lw = hi === a ? b : a, dh = Math.min(g, this.slack(T, R, ir(hi), -1, 1)), dl = Math.min(g - dh, this.slack(T, R, ir(lw), 1, 1));
          if (dh + dl > .01 && !hi.mv && !lw.mv) { set(hi, yo(hi) - dh, yo(hi) - dh); set(lw, yo(lw) + dl, yo(lw) + dl); hi.mv = lw.mv = 1; ch = 1; }
        }
      }
      // (since RL_MEET_GW) a crossing that is a bridge only because the next one along the road was (Rail.twin) is asked again once that one has been
      // made level: its reason is gone, and the road, level with the track 29 points back and passing under another loop two points on, was still
      // asked to be a storey over this track between the two (seed 4 at 1454,-2329: the road lay on the track, a crossing nobody guards)
      if (!ch && !Z) for (const j of S) {
        if (!j.tw || j.lc) continue; const y = this.yat(T, R, ir(j), 0), k = (RL_W + RD_CLS[O.cls].w + 6) / Math.max(.42, j.sn) / RD_STEP;
        if (L.some(c => c !== j && !c.lc && Math.abs(io(c) - io(j)) < X.hk(O, c).k + k + Math.abs(yo(c) - y) / s + 2) || Math.abs(X.free(T, O, io(j)) - y) > 14 || !may(j)) continue;
        level(j); j.tw = 0; ch = 1;
      }
      if (!ch) break;
    }
  },
  // (worlds since RL_TWIN_GW) whether another crossing of the same road with the same loop, close along the road, is a grade separation the
  // road could not come down from (or up from) to a level crossing here within its grade: then this one is a bridge as well, on the same side.
  // Decided one by one, a road that crossed a loop twice, obliquely on a bridge 21 cells over the track and 28 points on level with it,
  // was held at both and the nearer won: the level crossing was left a storey under the road (rail.mjs test, seed 4242)
  twin(X, T, R, O, iR, iO, sn) {
    if (T.gw < RL_TWIN_GW || O.rail || this._tw) return false;
    const s = RD_CLS[O.cls].sl * RD_STEP, yR = this.yat(T, R, iR), k = (RL_W + RD_CLS[O.cls].w + 6) / Math.max(.42, sn) / RD_STEP;
    for (const c of Xplan.xs(T, T._rn, R, O)) {
      const io = c.A === O ? c.iA : c.iB; if (Math.abs(io - iO) < .5) continue;
      this._tw = 1; let j; try { j = this.junc(X, T, c.A, c.B, c.iA, c.iB, c.x, c.z); } finally { this._tw = 0; }
      if (j.lc) continue;
      const yo = j.A === O ? j.yA : j.yB;
      if (Math.abs(io - iO) < X.hk(O, j).k + k + Math.abs(yo - yR) / s + 2) return true;
    }
    return false;
  },
  // a height y the track can have at point i: within its grade of the platforms of its stations
  reach(R, i, y) {
    if (!R.rail || !R.st) return y; const s = RD_CLS[7].sl * RD_STEP;
    for (const q of R.st) { let d = this.dI(R, i, q.i); d -= RL_PL + 2; if (d <= 0) return q.y; y = clamp(y, q.y - d * s, q.y + d * s); }
    return y;
  },
  // ---- Land.gen: what a cell of the track is made of ----
  // the station of loop r at point t (cells along), or null; l: across (signed), on the platform side?
  station(r, t) { if (!r || !r.st) return null; const P = (r.n - 1) * RD_STEP; for (const q of r.st) { let d = Math.abs(t - q.i * RD_STEP); if (!r.ln) d = Math.min(d, P - d); if (d <= RL_PL * RD_STEP) return q; } return null; },
  // 0 ballast · 1 a sleeper · 2 the platform · 3 its edge · 4 bare gravel beside the bed
  surf(r, l, t, x, z) {
    if (r.ln) return this.surfL(r, l, t);   // a line: its tracks, both platforms of a double line (35_track_net.js)
    const a = Math.abs(l), q = this.station(r, t);
    if (q && l * q.side > 0 && a >= RL_PW[0] && a <= RL_PW[1]) return a < RL_PW[0] + 1 ? 3 : 2;
    if (q && q.hall && l * q.side > RL_PW[1]) return 2;   // the hall and its forecourt
    if (a <= RL_RAIL + 1.6 && ((t % 3) + 3) % 3 < 1.2) return 1;
    return a <= RL_W - 1 ? 0 : 4;
  },
  pal(L) {
    if (L._rlP) return L._rlP; const b = (m, c) => L.bid(m, c), cv = Cover.tag(COVER.rail);   // cv: laid under the crown of a tunnel (35_tunnel.js Cover)
    return L._rlP = { bal: b(MAT.stone, '#7d776f'), bal2: b(MAT.stone, '#948d84'), slp: b(MAT.wood, '#5b4433'), rail: b(MAT.metal, '#c3c7cd'), plat: b(MAT.concrete, '#bdb9b0'), edge: b(MAT.plain, '#e8d24a'),
      buf: b(MAT.metal, '#c8281e'), bufw: b(MAT.plain, '#f4f1ea'), roof: b(MAT.roof, '#5c6670'), tun: b(MAT.concrete, '#8c8a85' + cv), tbal: b(MAT.stone, '#7d776f' + cv), tslp: b(MAT.wood, '#5b4433' + cv), port: b(MAT.stone, '#7a6f62'), post: b(MAT.metal, '#3e4650'), bench: b(MAT.wood, '#8a5a36'), sign: b(MAT.plain, '#2f5fa8'), glow: L.B.glow, tglow: b(MAT.glow, L.pal[L.B.glow][1] + cv) };
  },
  // the bore over the sample T.at was just asked for, as a far level draws it (Cover.at, 35_tunnel.js): the same box as the tunnel of draw
  bore(L, T, x, z, step) {
    const r = T.rtr, t = T.rtt, W = r.ln ? this.lmax(r, t) + RL_W : RL_W; if (Math.abs(T.rtl) > W) return null;
    const P = this.pal(L); return [Math.floor(T.rtn), RL_BORE, P.tbal, P.tun, 0];
  },
  // keep the railway corridor free of town buildings, shops, and parking aprons
  keep(T, m, S, ox, oz, v) {
    if (!this.ok(T)) return;
    const G = 4 * (typeof ST_G !== 'undefined' ? ST_G : 160);
    const r0x = Math.floor(ox / G) - 1, r1x = Math.floor((ox + S) / G) + 1;
    const r0z = Math.floor(oz / G) - 1, r1z = Math.floor((oz + S) / G) + 1;
    const loops = new Set();
    for (let rz = r0z; rz <= r1z; rz++) for (let rx = r0x; rx <= r1x; rx++) {
      const r = this.loop(T, rx, rz);
      if (r && r.px && r.pz && !loops.has(r)) loops.add(r);
    }
    const x0 = ox, z0 = oz, x1 = ox + S, z1 = oz + S;
    for (const r of loops) {
      const px = r.px, pz = r.pz, n = r.n - 1;
      const kw = (typeof RL_W !== 'undefined' ? RL_W : 6) + 8;
      for (let i = 0; i < n; i++) {
        const ax = px[i], az = pz[i], bx = px[i + 1], bz = pz[i + 1];
        const minX = Math.min(ax, bx) - kw, maxX = Math.max(ax, bx) + kw;
        const minZ = Math.min(az, bz) - kw, maxZ = Math.max(az, bz) + kw;
        if (maxX < x0 || minX > x1 || maxZ < z0 || minZ > z1) continue;
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        const cx0 = Math.max(0, Math.floor(minX - ox)), cx1 = Math.min(S - 1, Math.ceil(maxX - ox));
        const cz0 = Math.max(0, Math.floor(minZ - oz)), cz1 = Math.min(S - 1, Math.ceil(maxZ - oz));
        for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) {
          const wx = ox + cx, wz = oz + cz;
          const u = clamp(((wx - ax) * dx + (wz - az) * dz) / L2, 0, 1);
          const nx = ax + u * dx, nz = az + u * dz;
          if (Math.hypot(wx - nx, wz - nz) <= kw) {
            const idx = cz * S + cx;
            if (m[idx] !== 1 && m[idx] !== 2) m[idx] = v;
          }
        }
      }
    }
  },
  // the cells of the track: the rails one cell over the bed, the platform, its roof, lamps and a bench (the "made" phase of Land.gen)
  // C(k, i) gives the cell's [class, l, t, road object, height, on the ground]; rl(k, i): the rails under a road (a level crossing)
  draw(L, X0, Z0, put, C) {
    const P = this.pal(L);
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
      const c = C(k, i); if (!c) continue; const [l, t, r, h, tun] = c, x = X0 + i, z = Z0 + k, a = Math.abs(l);
      if (tun) {   // a tunnel: the bore through the rock, lined with concrete, a lamp now and then; a stone portal at each end
        const top = h + RL_BORE, j = Math.floor(t / RD_STEP), m = r.n - 1, end = !r.rtun[this.wrap(r, j - 1)] || !r.rtun[this.wrap(r, j + 2)], W = r.ln ? this.lmax(r, t) + RL_W : RL_W, sl = r.ln ? this.onTie(r, l, t) : a <= RL_RAIL + 1.6 && ((t % 3) + 3) % 3 < 1.2;
        put(x, h - 1, z, sl ? P.tslp : P.tbal);   // (the bed under the crown is the tunnel's own block: it carries the light of the crown, Cover)
        if (a <= W) for (let y = h; y < top; y++) put(x, y, z, 0);
        if (a > W) for (let y = h - 1; y <= top; y++) put(x, y, z, end ? P.port : P.tun); else put(x, top, z, end ? P.port : P.tun);
        if (end) for (let y = top + 1; y < top + 4; y++) put(x, y, z, P.port);
        if (a > W - 1 && a <= W && ((t % 48) + 48) % 48 < 1) put(x, h + 12, z, P.tglow);
        if (r.ln ? this.onRail(r, l, t) : Math.abs(a - RL_RAIL) < .5) put(x, h, z, P.rail);
        void m; continue;
      }
      if (r.ln) { this.drawL(L, P, r, l, t, x, z, h, put); continue; }   // a line (35_track_net.js)
      if (Math.abs(a - RL_RAIL) < .5) put(x, h, z, P.rail);
      const q = this.station(r, t); if (!q || l * q.side <= 0 || a < RL_PW[0]) continue;
      const P0 = (r.n - 1) * RD_STEP; let u = t - q.i * RD_STEP; if (u > P0 / 2) u -= P0; if (u < -P0 / 2) u += P0;   // along the platform from its middle
      if (a > RL_PW[1]) { if (q.hall) this.hall(L, P, x, z, h, u - q.hu, a, q, put); continue; }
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
  // a cell of a station hall: u along the platform from its middle, a across from the axis of the track (on the hall's side), h the bed.
  // The floor is level with the platform (h + RL_PH); the walls are a little over one cell thick, so a hall on a diagonal stretch has no gaps.
  hall(L, P, x, z, h, u, a, q, put) {
    const H = this.hpal(L, q.s), y0 = h + RL_PH, au = Math.abs(u), WT = 1.25, A = RL_HA, B = RL_HB, HL = q.hl, top = y0 + RL_HT, sd = Math.min(32, HL - 12);
    if (au >= HL || a >= B + WT) {   // the forecourt; the steps up to the town door
      if (au < 15 && a >= B + WT && a < B + WT + 4) { const st = y0 - 1 - Math.ceil(a - B - WT + .01); for (let y = h; y <= st; y++) put(x, y, z, P.plat); }
      return;
    }
    for (let y = h; y < y0 - 1; y++) put(x, y, z, P.plat);
    put(x, y0 - 1, z, H.floor);
    const sideA = a < A + WT, sideB = a >= B, end = au >= HL - WT, wall = sideA || sideB || end;
    if (wall) {
      const door = sideA ? (au < 3.5 || Math.abs(au - sd) < 3.5) : sideB ? au < 4.5 : false, pan = ((u + HL) % 12 + 12) % 12, win = !door && (end ? Math.abs(a - (A + B) / 2) < 8 && ((a - A) % 8 + 8) % 8 >= 2 : pan >= 3 && pan < 9 && !(sideA && Math.abs(au - sd) < 6) && !(sideB && au < 7));
      for (let y = y0; y < top; y++) {
        const k = y - y0; let b = H.wall;
        if (door && k < 14) b = 0; else if (door && k === 14) b = H.trim;
        else if (win && k >= 5 && k < 15) b = H.glass; else if (win && (k === 4 || k === 15)) b = H.trim;
        else if (k >= RL_HT - 2) b = H.trim;
        put(x, y, z, b);
      }
      put(x, top, z, H.roof); put(x, top + 1, z, H.trim);   // the parapet
      if (sideB && au < 4.5 && a >= B + 1) for (let y = y0 + 15; y < y0 + 21; y++) put(x, y, z, au < 3.5 && y > y0 + 15 && y < y0 + 20 ? (au < .6 && y >= y0 + 17 || Math.abs(au - 1) < .6 && y === y0 + 17 ? H.dark : H.white) : H.trim);   // the clock over the town door
      return;
    }
    for (let y = y0; y < top; y++) put(x, y, z, 0);
    put(x, top, z, H.roof);
    const mid = (A + B) / 2;
    if (Math.abs(a - mid) < 6 && ((u % 16) + 16) % 16 < 1.2) put(x, top - 1, z, P.glow);   // lamps along the ceiling
    if (Math.abs(a - mid) < 3 && au >= 9 && au < HL - 13) {   // two rows of benches back to back along the hall
      const d = a - mid; if (Math.abs(d) < 1) { put(x, y0, z, H.wood); put(x, y0 + 1, z, H.wood); put(x, y0 + 2, z, H.wood); } else put(x, y0, z, H.wood);
    }
    if (u <= -(HL - 13) && u > -(HL - 14.3) && Math.abs(a - mid) < 9) {   // the ticket office across one end: a counter, glass over it
      for (let y = y0; y < y0 + 4; y++) put(x, y, z, H.wood); for (let y = y0 + 4; y < y0 + 11; y++) put(x, y, z, Math.abs(a - mid) < 7 && ((a - mid + 9) % 6) > 1 ? H.glass : H.wall);
      for (let y = y0 + 11; y < top; y++) put(x, y, z, H.wall);
    }
    if (a >= A + WT && a < A + WT + 1.2 && au >= 5 && au < 12) for (let y = y0 + 15; y < y0 + 19; y++) put(x, y, z, H.board);   // the departure board over the middle door
  },
  // the materials of a hall: the walls follow the building style of its town
  hpal(L, s) {
    const k = s && s.style || 'euro', C = L._rlH || (L._rlH = {}); if (C[k]) return C[k]; const b = (m, c) => L.bid(m, c);
    const W = { brick: [MAT.brick, '#a8573c'], euro: [MAT.plain, '#e6d6b4'], nordic: [MAT.wood, '#8e3b2e'], rustic: [MAT.stone, '#9a8f80'], medit: [MAT.plain, '#efe4cc'], adobe: [MAT.plain, '#d2a878'], asian: [MAT.wood, '#b0412f'], modern: [MAT.concrete, '#d2cfc8'], tropic: [MAT.plain, '#f0ead8'] }[k] || [MAT.plain, '#e6d6b4'];
    return C[k] = { wall: b(W[0], W[1]), trim: b(MAT.plain, '#f4f1ea'), roof: b(MAT.roof, '#5c6670'), floor: b(MAT.tile, '#c9bfae'), glass: b(MAT.glass, '#bfe3f2'), wood: b(MAT.wood, '#8a5a36'),
      white: b(MAT.plain, '#fbfaf6'), dark: b(MAT.plain, '#26262c'), board: b(MAT.glow, '#ffb347') };
  },
  // ---- the timetable ----
  // Trains run round the loop the way its points go. A train stops with its middle at the middle of each platform for RL_DW seconds.
  // tt.seg: the runs between the stops: s0 (where the head stands), D (cells), t0 (when it leaves), tr (the run takes); tt.P the period
  tt(r) {
    if (r.tt) return r.tt; if (r.ln) return this.lnTT(r);   // a line: shuttles (35_track_net.js)
    const L = (r.n - 1) * RD_STEP, seg = [], ns = r.st.length; let t = 0;
    for (let k = 0; k < ns; k++) {
      const s0 = (r.st[k].i * RD_STEP + RL_LEN / 2) % L, s1 = (r.st[(k + 1) % ns].i * RD_STEP + RL_LEN / 2) % L, D = ((s1 - s0) % L + L) % L || L;
      t += RL_DW; seg.push({ s0, D, t0: t, tr: this.runT(D), k }); t += seg[k].tr;
    }
    const m = clamp(Math.round(L / 9000), 1, 4);
    return r.tt = { L, seg, P: t, m, ph: hash2(r.rx, r.rz, 515) * t };
  },
  runT(D, V = RL_V, A = RL_A) { const sa = V * V / (2 * A); return D >= 2 * sa ? D / V + V / A : 2 * Math.sqrt(D / A); },
  // how far a run of D cells has come after tau seconds, and the speed (V: top speed, A: acceleration and braking; the loops: RL_V, RL_A)
  runS(D, tau, V = RL_V, A = RL_A) {
    const sa = V * V / (2 * A);
    if (D < 2 * sa) { const tm = Math.sqrt(D / A); return tau < tm ? [A * tau * tau / 2, A * tau] : (u => [D - A * u * u / 2, A * u])(Math.max(0, 2 * tm - tau)); }
    const ta = V / A, tc = (D - 2 * sa) / V;
    if (tau < ta) return [A * tau * tau / 2, A * tau];
    if (tau < ta + tc) return [sa + (tau - ta) * V, V];
    const u = Math.max(0, 2 * ta + tc - tau); return [D - A * u * u / 2, A * u];
  },
  // the acceleration of a run of D cells after tau seconds (A speeding up, 0 at the top speed, -A braking): what a driver aims at
  runA(D, tau, V = RL_V, A = RL_A) {
    const sa = V * V / (2 * A);
    if (D < 2 * sa) { const tm = Math.sqrt(D / A); return tau < tm ? A : tau < 2 * tm ? -A : 0; }
    const ta = V / A, tc = (D - 2 * sa) / V; return tau < ta ? A : tau < ta + tc ? 0 : tau < 2 * ta + tc ? -A : 0;
  },
  // the inverse: when a run reaches s (0..D)
  runTo(D, s, V = RL_V, A = RL_A) {
    const sa = V * V / (2 * A);
    if (D < 2 * sa) { const tm = Math.sqrt(D / A); return s <= D / 2 ? Math.sqrt(2 * s / A) : 2 * tm - Math.sqrt(2 * Math.max(0, D - s) / A); }
    const ta = V / A, tc = (D - 2 * sa) / V;
    if (s <= sa) return Math.sqrt(2 * s / A); if (s <= D - sa) return ta + (s - sa) / V; return 2 * ta + tc - Math.sqrt(2 * Math.max(0, D - s) / A);
  },
  // train j of loop r at world clock S: { s (the head along the loop, cells), v, a (its acceleration), k (the station it stands at, or -1), left (s to departure) }
  at(r, j, S) {
    if (r.ln) return this.lnAt(r, j, S); const tt = this.tt(r); if (!tt.seg.length) return null; let t = ((S + tt.ph + j * tt.P / tt.m) % tt.P + tt.P) % tt.P;
    for (const g of tt.seg) {
      if (t < g.t0) return { s: g.s0, v: 0, a: 0, k: g.k, left: g.t0 - t };
      if (t < g.t0 + g.tr) { const [d, v] = this.runS(g.D, t - g.t0); return { s: (g.s0 + d) % tt.L, v, a: this.runA(g.D, t - g.t0), k: -1, left: 0 }; }
    }
    const g = tt.seg[0]; return { s: g.s0, v: 0, a: 0, k: 0, left: tt.P - t + g.t0 };
  },
  // the time within the period when the head of train 0 reaches s (cells along the loop)
  when(r, s) {
    const tt = this.tt(r), L = tt.L; s = (s % L + L) % L;
    for (const g of tt.seg) { const d = ((s - g.s0) % L + L) % L; if (d <= g.D) return g.t0 + this.runTo(g.D, d); }
    return 0;
  },
  // the state of a level crossing at point s of the loop at clock S: { on (the lights flash), k (0 up … 1 the barriers down), t (s until the next train is there) }
  xstate(r, s, S) {
    if (r.ln) return this.lnXstate(r, s, S); const tt = this.tt(r), ta = this.when(r, s), tb = this.when(r, s + RL_LEN + 6); let on = false, k = 0, nx = 1e9;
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

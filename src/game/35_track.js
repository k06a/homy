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
// RL_SIDE_GW: a point belongs to the piece of a railway whose bed it lies deepest in (Rail.sAt)
const RL_SIDE_GW = 142;
// RL_LANE_GW: every way a settlement laid (a lane of a village and the marks of a street too, not only a street of a town) crosses the bed of a railway as it is (Rail.keep)
const RL_LANE_GW = 143;
// RL_WHOLE_GW: a way round never breaks a platform (the town whose platform is in the way leaves the loop, Rail.make), and a station found just clear of a road stands
// at the point of the line on the far side of that place (Rail.slide, aw), not at the nearest one, which was up to half a point back; and no two loops cross beside a platform (Rail.xhold)
const RL_WHOLE_GW = 146;
// (GENV.gw) the road of a halt that starts on the far side of its tracks starts at the kerb of the bed there: `Rail.spt` counts from the
// outer track of the platform, and beside a terminus the bed reaches as far past the axis of the line on the other side, so the way there
// is longer by twice the offset of that track. Before it the road began on the bed itself, 12 cells inside the kerb.
const RL_KERB_GW = 149;
const RL_BACK_GW = 151;   // a line does not go back to a bend the way round a town has left behind (Rail.skirt)
// RL_FIT_GW: a train fits under what is over its track. A coach is 21.5 cells tall on the rails and the rails lie a cell over the bed, so its roof
// passes 22.5 cells over the bed (build/items/96_train.mjs; the coaches grew once, the room over the tracks did not). RL_CLR is the clear height
// over the bed, 5 m: the roof, what the middle of a coach rises over a dip of the line (1.8 cells at the grade of the tracks) and a hand of air. It is one number for all: the bore of a tunnel (Rail.clr),
// the clear way under a bridge (Span.way), and with the slab of the deck the storey between a track and whatever passes over it (Rail.gap),
// measured where the track lies highest under the deck (Rail.rise). Before it the bore was 21 and the storey that of a road (XG_CLR, 20 clear)
const RL_FIT_GW = 150, RL_CLR = 25, RL_BG = .36, RL_SW = 1.7;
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
const RL_REACH = 3000;
const RL_TR = ST_G / 2, RL_SRD = 700;   // a town lies in its cell, so no larger than this from its middle; the road of a station lies no farther than this beyond the edge of its town (the farthest of 100 regions: 370; one that would is not built, Rail.sroad)
const RL_XR = 64;
const RL_EDGE = 380, RL_FILL = 40;
const RL_RMIN = 60, RL_AIR = 60;   // RL_AIR: a railway goes round an airfield this much farther out than a road does
const RL_SIDE = 200, RL_SIDE_A = Math.cos(17 * Math.PI / 180), RL_SIDE_G = 128, RL_XA = Math.cos(Math.PI / 6), RL_XT = Math.PI / 4.5, RL_XL = 150;   // (a crossing: no sharper than 30°, drawn anew at 40°)
const RL_RD_IN = 72;   // RL_RD_IN: the last stretch of the road runs square to the track for this far
const RL_HRC = 64, RL_HL = 56, RL_HD = 30, RL_HT = 22, RL_HA = RL_PW[1] + 1, RL_HB = RL_HA + RL_HD - 1, RL_HW = RL_HB + 7;
const Rail = {
  on: true,
  ok(T) { return this.on && !(T && (T.hole || T._fastHz)) && Roads.ok(T); },
  init(T) { return T._rl || (T._rl = { loops: new Map(), xs: new Map() }); },
  // the clear height over the bed, the storey from a track up to a deck over it (rise: Rail.rise), the depth under the land where a cutting becomes a tunnel
  fits(T) { return T.gw >= RL_FIT_GW; },
  clr(T) { return this.fits(T) ? RL_CLR : RL_BORE; },
  gap(T, rise = 0) { return this.fits(T) ? RL_CLR + TN_SLAB + rise : XG_CLR; },
  tun(T) { return this.clr(T) + RL_TUN - RL_BORE; },
  // how much higher than at point i track R lies somewhere under the deck of a way w cells to either side that crosses it there at the sine sn (z: Rail.yat)
  rise(T, R, i, w, sn, z) { if (!this.fits(T)) return 0; const e = (w + 2) / Math.max(.3, sn) / RD_STEP, c = R.ln ? j => clamp(j, 0, R.n - 1.001) : j => j; return Math.max(0, this.yat(T, R, c(i - e), z) - this.yat(T, R, i, z), this.yat(T, R, c(i + e), z) - this.yat(T, R, i, z)); },
  // THE SWING. A vehicle of a train is a rigid chord RL_U long between bogies that stand RL_BG of its length off its middle: on a curve its middle
  // cuts inside and its ends swing outside, by up to half a coach's width and more on the tight curves here. What stands beside a track keeps that
  // much farther off (the widening of the structure gauge on curves, EN 15273-3): r.sx, per point, over RL_W, with RL_SW, what the side of a coach
  // (8.25 cells off the middle) needs on the straight so that no cell of a wall reaches into it. The bed (r.wd), the bore of a tunnel and the deck of a bridge are that wide
  swing(r) {
    const n = r.n, sx = new Float32Array(n).fill(RL_SW), L = (n - 1) * RD_STEP, in_ = t => r.ln ? clamp(t, 0, L - .001) : (t % L + L) % L;
    const at = (t, l) => { t = in_(t); const i = Math.min(n - 2, Math.floor(t / RD_STEP)), k = t / RD_STEP - i, dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], d = Math.hypot(dx, dz) || 1; return [r.px[i] + dx * k - dz / d * l, r.pz[i] + dz * k + dx / d * l]; };
    // (a line: every track of its yards and every way through their points, Rail.lane; a loop has the one)
    const ways = r.ln ? (r.tk === 2 ? ['P', 'Q', 'X'] : ['P', 'Q']).flatMap(y => [{ d: 1, y: [y, y] }, { d: -1, y: [y, y] }]) : [null];
    for (const q of ways) for (let s = 0; s < L; s += RD_STEP / 2) {
      const lane = t => q ? this.lane(r, q, in_(t)) : 0, sa = s - RL_U * RL_BG, sb = s + RL_U * RL_BG, a = at(sa, lane(sa)), b = at(sb, lane(sb)), dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1;
      for (let o = -RL_U / 2; o <= RL_U / 2; o += RL_U / 8) {   // (how far the axis lies off the chord there, over the outermost track, and where along the line that is)
        const t = in_(s + o), [x, z] = at(t, 0), e = RL_SW + Math.abs((x - a[0]) * dz - (z - a[1]) * dx) / d - (q ? this.lmax(r, t) : 0), f = Math.min(n - 1, t / RD_STEP);
        for (const j of [Math.floor(f), Math.min(n - 1, Math.ceil(f))]) if (e > sx[j]) sx[j] = e;
      }
    }
    if (!r.ln) sx[0] = sx[n - 1] = Math.max(sx[0], sx[n - 1]);
    return r.sx = sx;
  },
  // the room beside a track over RL_W at point i, t between it and the next
  sw(r, i, t) { return r.sx ? r.sx[i] + (r.sx[Math.min(r.n - 1, i + 1)] - r.sx[i]) * t : 0; },
  // how much wider than r.w a deck under it is there: the tracks of a yard that run out over a bridge, and the swing
  dw(r, i, t) { return r.sx ? Math.max(r.w, (r.ln ? this.lmax(r, (i + t) * RD_STEP) : 0) + RL_W) - r.w + this.sw(r, i, t) : 0; },
  // the level of the bed of the railway (x, z) lies on, with pad cells to spare, or null: none, or in its tunnel. What a town puts on its ground
  // asks (Settle.plan, Settle.clear): its streets cross a track, its shelters, benches and trees do not stand on one
  by(T, x, z, pad = 0) {
    if (!this.fits(T) || !Roads.ok(T)) return null; const q0 = T.q; T.q = 0; const bk = Roads.near(T, x, z); T.q = q0; if (!bk) return null;
    for (let q = 0; q < bk.length; q += 2) {
      const r = bk[q], i = bk[q + 1]; if (!r.rail) continue; const ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) > (r.wd ? this.wAt(r, i, x, z) : r.w) + pad) continue; if (!r.hy) Roads.prof(T, T._rn, r); if (!Span.bore(r, i + t)) return r.hy[i] + (r.hy[i + 1] - r.hy[i]) * t;
    }
    return null;
  },
  // where the platform at t cells along begins, off the axis of its track: its edge keeps clear of the swing of the coaches
  edge(r, t) { if (!r.sx) return RL_PW[0]; const f = r.ln ? clamp(t / RD_STEP, 0, r.n - 1.001) : (t / RD_STEP % (r.n - 1) + r.n - 1) % (r.n - 1), i = Math.floor(f); return Math.min(RL_PW[1] - 4, RL_W + this.sw(r, i, f - i)); },
  // ---- level 1 and 2: the loop of a region ----
  // The railways of the regions are made each alone, in no order, so none of them can ask another how it runs: that one might be asking back.
  // What a region's railway is with nobody asked is its draft (Rail.draft), and a draft asks no one,
  // so anybody may ask for it. A line whose yards no loop of a neighbour crosses without room to pass (Rail.xbad) is its draft; one that has
  // such a yard is laid again with the drafts asked (ask 1: Rail.xcount counts them as it counts the roads): so far Rail.first, which asks
  // drafts alone. A loop that crosses the railway of a neighbour's town beside its platform, with no room for a storey between the two
  // (Rail.xhold), is laid again wide round that town (ask 2). It asks the first railways of its neighbours, never their last, so no
  // two wait for each other
  loop(T, rx, rz) {
    const M = this.init(T).loops, k = Roads.key(rx, rz); if (M.has(k)) return M.get(k);
    let r = this.first(T, rx, rz);
    if (r && !r.ln && T.gw >= RL_WHOLE_GW && this.xhold(T, r)) r = this.railOf(T, rx, rz, 2) || r;
    M.set(k, r); return r;
  },
  first(T, rx, rz) {
    const I = this.init(T), M = I.firsts || (I.firsts = new Map()), k = Roads.key(rx, rz); if (M.has(k)) return M.get(k);
    let r = this.draft(T, rx, rz); if (r && r.ln && this.xbad(T, r)) r = this.railOf(T, rx, rz, 1);
    M.set(k, r); return r;
  },
  draft(T, rx, rz) { const I = this.init(T), M = I.drafts || (I.drafts = new Map()), k = Roads.key(rx, rz); if (M.has(k)) return M.get(k); const r = this.railOf(T, rx, rz, 0); M.set(k, r); return r; },
  railOf(T, rx, rz, ask) {
    const k = Roads.key(rx, rz), q0 = T.q, w0 = WL, a0 = this.ask; T.q = 0; this.ask = ask; this.mk = (this.mk || 0) + 1; let r;   // (mk: a railway is being made, Rail.roads; Rail.make holds it too, for whoever asks it alone)
    try {
    r = this.make(T, rx, rz);
    if (r && this.trClash(T, r)) {   // a trunk line passes here (35_track_trunk.js): the towns it passes have it, the others keep a railway of their own if one fits clear of it
      const TW = this.towns(T, rx, rz), S = TW.S.filter(s => !this.trBy(T, s)); r = S.length && S.length < TW.S.length ? this.make(T, rx, rz, { S, box: TW.box }) : null;
      if (r && this.trClash(T, r)) r = null;
      if (!r) { this.why = 'trunk'; (this.init(T).trx || (this.init(T).trx = new Set())).add(k); }
    }
    } finally { this.mk--; this.ask = a0; }
    T.q = q0; WL = w0;
    if (r) r.sg = 1; return r;   // (sg: block signals, 35_track_net.js)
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
  // (mk: a railway is being made, Rail.roads; whoever asks Rail.make alone holds it too)
  make(T, rx, rz, TW0) { this.mk = (this.mk || 0) + 1; try { return this.plan(T, rx, rz, TW0, 1) || this.plan(T, rx, rz, TW0, 0); } finally { this.mk--; } },   // (TW0: the towns to join, where not all of the region's: Rail.loop beside a trunk line)
  plan(T, rx, rz, TW0, pick) {
    const N = T._rn || Roads.init(T), rc = RL_HRC, TW = TW0 || this.towns(T, rx, rz);   // rc: a city's station stands farther out, its hall between the ring road and the track
    if (!TW) return this.why = 'towns', null;
    { const r = this.mkLine(T, rx, rz, TW); if (r) return r; }   // a line from town to town (35_track_net.js); where none fits (towns too near each other, no room for a yard) the loop
    const B = TW.box, out = new Set(); let W, side = 0, lone = 0;   // side: the first side a loop round one town may try (lone: the next one)
    const hz = N.hz, k = T.link, O = [[hz[0] - 120, hz[1] - 120, hz[2] + 120, hz[3] + 120]]; if (k) O.push([k.x - 90, k.z1 - 60, k.x + 90, k.z0 + 20]);
    if (Air.ok(T)) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if ((rx + dx) * AIR_G > B[2] || (rx + dx + 1) * AIR_G < B[0] || (rz + dz) * AIR_G > B[3] || (rz + dz + 1) * AIR_G < B[1]) continue; const A = Air.site(T, rx + dx, rz + dz); if (A) O.push([A.x0 + AIR_SK - 80, A.z0 + AIR_SK - 80, A.x1 - AIR_SK + 80, A.z1 - AIR_SK + 80]); }   // the airports (38_air.js)
    const inO = (x, z, m) => O.some(o => x > o[0] - m && x < o[2] + m && z > o[1] - m && z < o[3] + m);
    // a city the loop has no station at (left out of it, or of a region next to it) is passed outside its ring road, as an airport is
    const CT = []; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const Q = dx || dz ? this.towns(T, rx + dx, rz + dz) : TW; if (Q) for (const c of Q.S) if (c.kind === 2) CT.push(c); }
    const inC = (x, z, S, m) => CT.some(c => !S.includes(c) && Math.abs(x - c.x) < c.R + RD_RING + m && Math.abs(z - c.z) < c.R + RD_RING + m);
    // a town whose platform no place along its platform line brings within the grade of the next platform's level is left out (Rail.reachW)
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
      let drop = this.reachW(T, N, W); if (!drop) drop = this.heldW(T, N, W); if (!drop) break;
      if (S.length === 1 && lone < 4) side = lone; else { out.add(drop); side = 0; }
    }
    const W0 = W.map(w => [w.x, w.z]);
    const WH = T.gw >= RL_WHOLE_GW; let brk = null; const wide = new Set();   // (brk: the town whose platform is in the way of the last way round; wide: the towns to go round clear of their platforms too)
    const lay = AV => {   // the line through W, round the settlements AV (Rail.unmet)
    brk = null; const PF = new Map();   // (PF: the first corner of each platform)
    W.forEach((w, i) => { w.x = W0[i][0]; w.z = W0[i][1]; });
    const P = [], st = [];
    for (let i = 0; i < W.length; i++) {
      const w = W[i]; if (!w.s) { if (![...wide].some(c => Math.max(Math.abs(w.x - c.x), Math.abs(w.z - c.z)) < this.wideR(T, c))) P.push([w.x, w.z]); continue; }   // (a corner that only shapes the line gives way to a town it goes wide round)
      const pv = W[(i + W.length - 1) % W.length], nx = W[(i + 1) % W.length]; let tx = -w.uz, tz = w.ux; if (tx * (nx.x - pv.x) + tz * (nx.z - pv.z) < 0) { tx = -tx; tz = -tz; }
      if (Math.hypot(nx.x - w.x, nx.z - w.z) < 2 * RL_ST + 360 || Math.hypot(pv.x - w.x, pv.z - w.z) < 2 * RL_ST + 360) return this.why = 'overlap', null;   // two platforms would overlap
      { const u = w.bi ? this.slide(T, N, w, tx, tz, w.bi[0], w.bi[1], w.bi[2]) : this.slide(T, N, w, tx, tz); w.aw = WH ? this.aw : 0; if (u) { w.x += tx * u; w.z += tz * u; } }
      P.push([w.x - tx * RL_ST, w.z - tz * RL_ST], [w.x + tx * RL_ST, w.z + tz * RL_ST]); if (WH) PF.set(P[P.length - 2], w.s); st.push({ s: w.s, x: w.x, z: w.z, tx, tz, w });
    }
    // (and a piece of the plan that still runs through such a city goes round its ring by the corners, where a way round is found)
    const OC = [], got = W.map(w => w.s); for (const c of CT) if (!got.includes(c)) { const h = c.R + RD_RING + 40, o = [c.x - h, c.z - h, c.x + h, c.z + h]; o.c = c; o.h = h; OC.push(o); }
    for (const c of AV) { const h = wide.has(c) ? this.wideR(T, c) : c.R + 40 + 2 * RD_STEP, o = [c.x - h, c.z - h, c.x + h, c.z + h]; o.c = c; o.h = h; OC.push(o); }   // (and round a settlement whose level the track cannot meet)
    for (const o of O.concat(OC)) for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], soft = !!o.c; if (!Roads.hits(a[0], a[1], b[0], b[1], o)) continue;
      if (soft) { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((o.c.x - a[0]) * dx + (o.c.z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(a[0] + dx * t - o.c.x, a[1] + dz * t - o.c.z) >= o.h) continue; }   // (the ring is a circle: a piece across a corner of its square is clear of it)
      if (PF.has(a)) { brk = PF.get(a); return this.why = 'platform', null; }
      const m = 260, C = [[o[0] - m, o[1] - m], [o[2] + m, o[1] - m], [o[2] + m, o[3] + m], [o[0] - m, o[3] + m]], ok = (p, q) => !Roads.hits(p[0], p[1], q[0], q[1], o) && !this.cuts(P, p, q, i);   // (and the plan stays a simple polygon, Rail.cuts)
      let best = null, bl = 1e18;
      for (let c = 0; c < 4; c++) { const p = C[c]; if (ok(a, p) && ok(p, b)) { const l = Math.hypot(p[0] - a[0], p[1] - a[1]) + Math.hypot(b[0] - p[0], b[1] - p[1]); if (l < bl) { bl = l; best = [p]; } } }
      if (!best) for (let c = 0; c < 4; c++) for (const e of [1, 3]) { const p = C[c], q = C[(c + e) % 4]; if (ok(a, p) && ok(p, q) && ok(q, b)) { const l = Math.hypot(p[0] - a[0], p[1] - a[1]) + Math.hypot(q[0] - p[0], q[1] - p[1]) + Math.hypot(b[0] - q[0], b[1] - q[1]); if (l < bl) { bl = l; best = [p, q]; } } }
      if (!best) { if (soft) continue; return this.why = 'detour', null; } P.splice(i + 1, 0, ...best); i += best.length;
    }
    // the line: bent towards the cheaper ground between the corners, around the airports, rounded hard
    let V = []; this.av = AV.length ? AV : null;
    const np = P.length;
    { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } this.rdn = this.roadsBy(T, N, x0 - 800, z0 - 800, x1 + 800, z1 + 800); }
    const I = this.rdn; try { for (let i = 0; i < np; i++) {
      const a = P[i], b = P[(i + 1) % np], c = P[(i + 2) % np], l = V.length; V.push(a[0], a[1]);
      // (the point before a: the last one laid, for the first piece the corner before it; the point after b: the next corner, for the last piece the first one laid)
      this.bend(T, N, a[0], a[1], b[0], b[1], 0, V, [l ? V[l - 2] : P[np - 1][0], l ? V[l - 1] : P[np - 1][1], i === np - 1 ? V[2] : c[0], i === np - 1 ? V[3] : c[1]]);
    } } finally { this.av = null; this.rdn = null; }
    V.push(P[0][0], P[0][1]); V = this.around(T, V);
    { const fix = new Set(st.flatMap(q => [(q.x - q.tx * RL_ST) + ',' + (q.z - q.tz * RL_ST), (q.x + q.tx * RL_ST) + ',' + (q.z + q.tz * RL_ST)])), keep = (a, b) => this.kept(AV.map(v => ({ x: v.x, z: v.z, R: wide.has(v) ? this.wideR(T, v) : v.R + 40 + 2 * RD_STEP })).concat(this.airs(T, a)), a, b);
      if (I) V = this.square(V, I, fix, keep, this.fits(T)); V = this.ease(V, 1, fix, keep); }
    V = this.round(V, 5); V.push(V[0], V[1]);
    const r = Roads.mk('rl' + Roads.key(rx, rz), 7, V, null, null, true); if (r.len < 3000) return this.why = 'short', null;
    { const n = r.n, ex = r.px[n - 1] - r.px[0], ez = r.pz[n - 1] - r.pz[0], d = Math.hypot(ex, ez);   // closed: the last point is the first
      if (d > .01) { const k = d < 6 ? n : n + 1, X = new Float32Array(k), Z = new Float32Array(k); X.set(r.px.subarray(0, k - 1)); Z.set(r.pz.subarray(0, k - 1)); X[k - 1] = r.px[0]; Z[k - 1] = r.pz[0]; r.px = X; r.pz = Z; r.n = k; r.len = (k - 1) * RD_STEP; } } r.rail = 1; r.rx = rx; r.rz = rz; r.x0 -= 16; r.z0 -= 16; r.x1 += 16; r.z1 += 16;   // the bbox covers the platforms
    if (r.x0 < B[0] || r.z0 < B[1] || r.x1 > B[2] || r.z1 > B[3]) return this.why = 'reach', null;   // beyond its box (RL_REACH)
    // the stations: the point of the line nearest to each passing point, the platform on the town's side
    r.st = []; r.wd = new Float32Array(r.n).fill(RL_W); if (this.fits(T)) { this.swing(r); for (let i = 0; i < r.n; i++) r.wd[i] += r.sx[i]; }
    for (const q of st) {
      let bi = 0, bd = 1e18; for (let i = 0; i < r.n - 1; i++) { const d = (r.px[i] - q.x) ** 2 + (r.pz[i] - q.z) ** 2; if (d < bd) { bd = d; bi = i; } }
      if (q.w.aw) { const f = i => ((r.px[i] - q.x) * q.tx + (r.pz[i] - q.z) * q.tz) * q.w.aw; if (f(bi) < 0) bi = [this.wrap(r, bi + 1), this.wrap(r, bi - 1)].find(i => f(i) >= 0) ?? bi; }   // (of the two points beside it the one off the road)
      const i1 = Math.min(r.n - 1, bi + 1), side = (r.px[i1] - r.px[bi]) * (q.s.z - r.pz[bi]) - (r.pz[i1] - r.pz[bi]) * (q.s.x - r.px[bi]) < 0 ? -1 : 1;
      r.st.push({ i: bi, s: q.s, side, y: q.s.y, name: q.s.name });
      for (let d = -RL_PL - 1; d <= RL_PL + 1; d++) { const j = this.wrap(r, bi + d); r.wd[j] = Math.max(r.wd[j], RL_PW[1] + 1); }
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
    // the laid line is asked whether it meets its holds (Rail.unmet). Where it does not, it is laid again round the settlement that cannot be met
    const off = () => { if (brk) { if (W.filter(w => w.s).length === 1 && lone < 4) side = lone; else { out.add(brk); side = 0; } } return brk; };   // (a loop of one town turns to its next side first)
    let r = lay([]); if (!r) { if (off()) continue; return r; }
    let AV = [];
    for (let k = 0; k < 3; k++) { const F = this.passes(T, r).map(h => h.o).filter(o => o && !AV.includes(o) && !r.st.some(q => q.s === o) && (Math.floor(o.gx / 4) !== rx || Math.floor(o.gz / 4) !== rz)); if (!F.length) break; const r1 = lay(AV.concat(F)); if (!r1) break; AV = AV.concat(F); r = r1; }
    if (WH && this.ask === 2) for (let k = 0; k < 3; k++) { const s = this.xhold(T, r); if (!s || wide.has(s)) break; wide.add(s); if (!AV.includes(s)) AV = AV.concat([s]); const r1 = lay(AV); if (!r1) break; r = r1; }
    const TS = W.filter(w => w.s).map(w => w.s).sort((u, v) => u.R - v.R || u.gx - v.gx || u.gz - v.gz), PAIR = TS.length > 1;   // (its towns, the smallest first)
    const cut = q => { const d = PAIR ? this.lack(T, q) || (T.gw >= RL_PLAN_GW && this.crossed(q) ? TS[0] : null) : null; if (d) { out.add(d); side = 0; } return d; };
    const um = this.unmet(T, r); if (!um) { if (cut(r)) continue; return r; }
    const why = this.why, r2 = lay(AV.concat([um])); if (off()) continue; if (r2 && !this.unmet(T, r2)) { if (cut(r2)) continue; return r2; } this.why = why;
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
      if (bs) { let e = bs; const g = Math.sign(bs);   // from there on that way (Rail.slide), as far as the holds are still met (w.bi[2])
        if (be <= 0) for (let q = bs + g * 16; Math.abs(w.u0 + q) <= RL_SLIDE + RL_NOX * RD_STEP + RL_SLACK && lack(q) <= 0; q += g * 16) e = q;
        w.bi = [w.u0 + bs, g, w.u0 + e]; }
      // a hold the line as forecast still cannot reach within the grade: the town is left out (Rail.make), of two platforms the smaller one
      for (const [sg, u, , , , D, v] of C) if (D - (u - sg * bs) > 2 * RD_STEP) return v && (v.s.R < w.s.R || v.s.R === w.s.R && v.s.y > w.s.y) ? v.s : w.s;
    }
    return null;
  },
  // the town of the plan W whose station finds no place clear of every road (Rail.slide: this.sh, this.su), the smallest of them; null: none
  heldW(T, N, W) {
    let drop = null;
    for (let i = 0; i < W.length; i++) {
      const w = W[i]; if (!w.s) continue;
      const pv = W[(i + W.length - 1) % W.length], nx = W[(i + 1) % W.length]; let tx = -w.uz, tz = w.ux; if (tx * (nx.x - pv.x) + tz * (nx.z - pv.z) < 0) { tx = -tx; tz = -tz; }
      if (w.bi) this.slide(T, N, w, tx, tz, w.bi[0], w.bi[1], w.bi[2]); else this.slide(T, N, w, tx, tz);
      if ((this.sh || this.su) && (!drop || w.s.R < drop.R || w.s.R === drop.R && (w.s.gx - drop.gx || w.s.gz - drop.gz) < 0)) drop = w.s;
    }
    return drop;
  },
  // how far to slide a station's passing point w along its platform (tx, tz) so that no road crosses the track where a train
  // stands. There a road may only go over the track (no level crossing at a platform) and the track cannot move to make room; a road out of
  // a city meets the ring on a roundabout close by (35_roads.js radial), and from that level it could not climb a storey in time (the
  // interchange planner found a road on a deck a few cells over the platform). The smallest slide, either way, up to RL_SLIDE cells.
  slide(T, N, w, tx, tz, bias, dir, end) {
    const over = true, L = RL_NOX * RD_STEP + RL_SLACK, LH = (RL_PL + this.gap(T) / (RD_CLS[7].sl * RD_STEP)) * RD_STEP + 48, S2 = RL_SLIDE + L, E = RL_ST + S2 + Math.max(L, LH), nx = -tz, nz = tx, U = [], UL = [], a = [w.x - tx * E, w.z - tz * E], b = [w.x + tx * E, w.z + tz * E];
    const held = (o, x, z) => o.cls >= 3 && w.s && (o.a === w.s || o.b === w.s) && Math.hypot(x - w.s.x, z - w.s.z) < w.s.R + (w.s.kind === 2 ? RD_RING + 112 : 30) + this.gap(T) / RD_CLS[o.cls].sl + 48;
    // (the roads that may cross this line are those of the cells it runs through, not of the box about it: a slanting platform had the roads of
    // two places it never comes near drawn as well)
    const R = new Set(), K = Math.ceil(2 * E / (ST_G / 4)); for (let k = 0; k < K; k++) { const u = k / K, v = (k + 1) / K, x0 = a[0] + (b[0] - a[0]) * u, z0 = a[1] + (b[1] - a[1]) * u, x1 = a[0] + (b[0] - a[0]) * v, z1 = a[1] + (b[1] - a[1]) * v; for (const o of Roads.cand(T, N, Math.min(x0, x1) - 1, Math.min(z0, z1) - 1, Math.max(x0, x1) + 1, Math.max(z0, z1) + 1, [])) R.add(o); }
    for (const o of R) {
      if (o.rail || o.ring || o.ramp || o.cls === 5) continue;
      for (let i = 0; i + 1 < o.n; i++) {
        const sa = (o.px[i] - w.x) * nx + (o.pz[i] - w.z) * nz, sb = (o.px[i + 1] - w.x) * nx + (o.pz[i + 1] - w.z) * nz; if ((sa > 0) === (sb > 0)) continue;
        const f = sa / (sa - sb), x = o.px[i] + (o.px[i + 1] - o.px[i]) * f, z = o.pz[i] + (o.pz[i + 1] - o.pz[i]) * f, u = (x - w.x) * tx + (z - w.z) * tz; if (Math.abs(u) < E) { U.push(u); UL.push(held(o, x, z) ? LH : L); }
      }
    }
    const LB = [0, 0, 0], BM = new Map(), bad = u0 => { if (!w.s) return 0; let e = BM.get(u0); if (e == null) { e = 0; for (let k = -2; k <= 2; k++) { Roads.lat(T, N, w.x + tx * (u0 + k * RL_PL * 8), w.z + tz * (u0 + k * RL_PL * 8), LB); e = Math.max(e, LB[0] - w.s.y - this.tun(T), w.s.y - LB[0] - RL_FILL); } BM.set(u0, e); } return e; };
    const b0 = bad(dir ? bias : 0), lims = b0 > 0 ? [0, b0] : [0];
    const near = u0 => Math.abs(u0) <= RL_SLIDE || !w.s || Math.hypot(w.x + tx * u0 - w.s.x, w.z + tz * u0 - w.s.z) - w.s.R <= RL_EDGE, free = u0 => near(u0) && U.every((u, i) => Math.abs(u - u0) > UL[i]);
    const cost = u0 => { let n = 0, h = 0, m = 1e9; for (let i = 0; i < U.length; i++) { const d = Math.abs(U[i] - u0); if (d <= RL_NOX * RD_STEP) n++; else if (d <= UL[i] && UL[i] > L) h++; if (d < m) m = d; } return n * 1e6 + h * 1e4 + Math.min(99, bad(u0)) * 100 - m; };   // (h: a held highway nearer than the track's run)
    const hn = u0 => { let h = 0; for (let i = 0; i < U.length; i++) if (UL[i] > L && Math.abs(U[i] - u0) <= UL[i]) h++; return h; };
    const ret = u0 => { this.sh = hn(u0); this.su = this.aw = 0; let m = (RL_NOX + 1) * RD_STEP; for (const u of U) { const d = Math.abs(u - u0); if (d <= RL_NOX * RD_STEP) this.su++; if (d < m) { m = d; this.aw = Math.sign(u0 - u); } } return u0; };   // (su: the roads under the standing train there; aw: the way off a road that is just clear of it)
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
  // K: the point before p and the point after q, [x, z, x, z] (NaN where there is none): a bend that would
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
  // ---- the road to a station ----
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
  fore(q) { const a = (q.hall ? RL_HW : RL_PW[1] + 1) + 2; return [q.hall ? q.hu : 0, q.fo < 0 ? -a - (q.fk || 0) : a]; },   // (fo -1: the far side of the tracks, fk: the bed is wider there by so much, Rail.sroad)
  // where a road vehicle serves station q: the kerb of its forecourt where it has a road (Rail.sroad), else the middle of its platform
  door(T, r, q) { const o = this.sroad(T, r, q), i = this.wrap(r, q.i); return o ? [o.px[o.n - 1], o.pz[o.n - 1]] : [r.px[i], r.pz[i]]; },
  scls(q) { return q.s && q.s.kind && !q.s.stub ? 2 : 1; },   // (the class of the road: a street of the town, a track from a halt in the country)
  sroad(T, r, q) {
    if (q.rd !== undefined) return q.rd; let s = q.s; if (!s) return q.rd = null;
    if (s.stub) {   // a halt in the country (35_track_trunk.js) has no town: its road runs to the nearest settlement, from its side of the tracks
      const M = this.spt(r, q, 0, 0), M1 = this.spt(r, q, 0, 1); let best = null, bd = 1e9;
      for (let gz = s.gz - 2; gz <= s.gz + 2; gz++) for (let gx = s.gx - 2; gx <= s.gx + 2; gx++) { const t = Settle.cell(T, gx, gz).s; if (!t) continue; const d = Math.hypot(t.x - M[0], t.z - M[1]) - t.kind * 250; if (d < bd) { bd = d; best = t; } }
      if (!best) return q.rd = null;
      q.fo = (best.x - M[0]) * (M1[0] - M[0]) + (best.z - M[1]) * (M1[1] - M[1]) < 0 ? -1 : 1; q.fk = q.fo < 0 && T.gw >= RL_KERB_GW ? 2 * (q.off || 0) : 0; s = best;   // (a halt has a platform on either side of its two tracks: the road that began on the far side came round and over the platform)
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
    if (!q.s.stub) for (let i = 0; i < o.n; i++) if (Math.hypot(o.px[i] - s.x, o.pz[i] - s.z) > s.R + this.srd) return q.rd = null;   // (Rail.roads looks no farther round a town)
    o.stn = q; return q.rd = o;
  },
  srd: RL_SRD,
  // the station roads whose line may pass the rectangle (none while a railway is being made: see sroad)
  roads(T, x0, z0, x1, z1, out) {
    if (!this.ok(T) || this.mk) return out;
    const M0 = 1600, M1 = 3600, lines = [];
    // (a railway is long to make and drags its neighbours in: only those with a town whose station road can come here are asked for)
    const D = this.srd, D1 = D + RL_TR; for (let rz = Math.floor((z0 - D1) / RL_G); rz <= Math.floor((z1 + D1) / RL_G); rz++) for (let rx = Math.floor((x0 - D1) / RL_G); rx <= Math.floor((x1 + D1) / RL_G); rx++) {
      const W = this.towns(T, rx, rz); if (!W || !W.S.some(s => s.x + s.R + D >= x0 && s.x - s.R - D <= x1 && s.z + s.R + D >= z0 && s.z - s.R - D <= z1)) continue;
      const r = this.loop(T, rx, rz); if (r) lines.push(r);
    }
    this.trCand(T, x0 - M1, z0 - M1, x1 + M1, z1 + M1, lines);
    for (const r of lines) for (const q of r.st) {
      const m = q.s && q.s.stub ? M1 : M0, k = this.wrap(r, q.i), qx = r.px[k], qz = r.pz[k];
      if (qx < x0 - m || qx > x1 + m || qz < z0 - m || qz > z1 + m) continue;
      const o = this.sroad(T, r, q); if (o && o.x0 <= x1 && o.x1 >= x0 && o.z0 <= z1 && o.z1 >= z0) out.push(o);
    }
    return out;
  },
  // the half width of the bed of loop r at its segment i on the side of point (x, z): a station hall widens only its own side
  // what is taken off the distance of a point to segment i of r where the pieces of a line are compared for the nearest (Span.apply,
  // Edge.ports): for a railway the half width of its bed there, on that side (Rail.wAt), so a point belongs to the piece whose bed it
  // lies deepest in and the bed of the line is the union of the beds of its pieces. (Before RL_SIDE_GW the plain pieces took the half
  // width of the track, 8, and a piece with a hall its bed on both sides: where the bed changes width the nearest piece by that count
  // was often not the one whose bed the point lies on. Past the end of a hall, on the side away from it, a point 31 cells from the
  // hall's first piece was given to it, off its bed, though it lies on the bed of the piece 17 cells away; beside a yard 34 cells wide
  // a point was given to a narrow piece before it. The land there was not levelled: a notch in the bed, the rails beside a step.)
  sAt(r, i, x, z, gw) { return r.wd && gw >= RL_SIDE_GW ? this.wAt(r, i, x, z) : r.ws && r.ws[i] ? this.wAt(r, i, x, z) : r.w; },
  wAt(r, i, x, z) {
    const w = r.wd[i]; if (!r.ws || !r.ws[i]) return w;
    return ((r.px[i + 1] - r.px[i]) * (z - r.pz[i]) - (r.pz[i + 1] - r.pz[i]) * (x - r.px[i]) < 0 ? -1 : 1) === r.ws[i] ? w : r.wb ? r.wb[i] : RL_PW[1] + 1;
  },
  wrap(r, i) { if (r.ln) return clamp(Math.round(i), 0, r.n - 1); const P = r.n - 1; return ((Math.round(i) % P) + P) % P; },
  // every loop whose line may pass the rectangle
  // the railways of the regions around a rectangle (of: Rail.loop, or Rail.draft for whoever asks while a railway is being made)
  regs(T, x0, z0, x1, z1, out, of) {
    if (!this.ok(T)) return out;
    const D = RL_REACH + RL_TR; for (let rz = Math.floor((z0 - D) / RL_G); rz <= Math.floor((z1 + D) / RL_G); rz++) for (let rx = Math.floor((x0 - D) / RL_G); rx <= Math.floor((x1 + D) / RL_G); rx++) {
      const W = this.towns(T, rx, rz); if (!W || W.box[0] > x1 || W.box[2] < x0 || W.box[1] > z1 || W.box[3] < z0) continue;
      const r = of.call(this, T, rx, rz); if (r && r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) out.push(r);
    }
    return out;
  },
  drafts(T, x0, z0, x1, z1, out) { return this.regs(T, x0, z0, x1, z1, out, this.draft); },
  candCell(T, gx, gz) {
    const I = this.init(T), M = I._cc || (I._cc = new Map()), k = Roads.key(gx, gz);
    let L = M.get(k);
    if (L) return L;
    L = [];
    const x0 = gx * ST_G, z0 = gz * ST_G, x1 = x0 + ST_G, z1 = z0 + ST_G;
    this.regs(T, x0, z0, x1, z1, L, this.loop);
    this.trCand(T, x0, z0, x1, z1, L);
    M.set(k, L);
    return L;
  },
  cand(T, x0, z0, x1, z1, out) {
    const g0x = Math.floor(x0 / ST_G), g1x = Math.floor(x1 / ST_G), g0z = Math.floor(z0 / ST_G), g1z = Math.floor(z1 / ST_G);
    if (g0x === g1x && g0z === g1z) {
      const L = this.candCell(T, g0x, g0z);
      for (let i = 0; i < L.length; i++) {
        const r = L[i];
        if (r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) out.push(r);
      }
      return out;
    }
    const C = []; for (let gz = g0z; gz <= g1z; gz++) for (let gx = g0x; gx <= g1x; gx++) C.push(this.candCell(T, gx, gz));   // (first the cells, then the marks: Roads.cand)
    const I = this.init(T), st = (I._cst = ((I._cst || 0) + 1) | 0);
    for (const L of C) {
      for (let i = 0; i < L.length; i++) {
        const r = L[i];
        if (r._rcs !== st && r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) { r._rcs = st; out.push(r); }
      }
    }
    return out;
  },
  listAvail(L, x0, z0, x1, z1, hy) {
    const T = L.T; if (!this.ok(T)) return [];
    if (!L.inf || !L.pid || typeof LodPool === 'undefined' || !LodPool.ok) return this.list(T, x0, z0, x1, z1, hy);
    if (L._deferPool) return [];
    const N = T._rn; if (!N || !N.cells.size) return [];
    const out = [], seen = new Set();
    for (let gz = Math.floor(z0 / ST_G); gz <= Math.floor(z1 / ST_G); gz++) {
      for (let gx = Math.floor(x0 / ST_G); gx <= Math.floor(x1 / ST_G); gx++) {
        const c = N.cells.get(Roads.key(gx, gz)); if (!c) continue;
        for (const r of c.roads) {
          if (!r || !r.rail || r.stub || seen.has(r.key)) continue;
          if (r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) { seen.add(r.key); out.push(r); }
        }
      }
    }
    if (hy && out.length) { const q0 = T.q, w0 = WL; T.q = 0; for (const r of out) if (!r.hy) this.prof(T, N, r); T.q = q0; WL = w0; }
    return out;
  },
  // the loops around a rectangle with their heights (the maps, the trains)
  list(T, x0, z0, x1, z1, hy) {
    if (!this.ok(T)) return [];
    const N = T._rn;
    if (N && Roads.hasCells(T, N, x0, z0, x1, z1)) {
      const out = [], seen = new Set();
      for (let gz = Math.floor(z0 / ST_G); gz <= Math.floor(z1 / ST_G); gz++) {
        for (let gx = Math.floor(x0 / ST_G); gx <= Math.floor(x1 / ST_G); gx++) {
          const c = N.cells.get(Roads.key(gx, gz)); if (!c) continue;
          for (const r of c.roads) {
            if (!r || !r.rail || r.stub || seen.has(r.key)) continue;
            if (r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) { seen.add(r.key); out.push(r); }
          }
        }
      }
      if (hy && out.length) { const q0 = T.q, w0 = WL; T.q = 0; for (const r of out) if (!r.hy) this.prof(T, N, r); T.q = q0; WL = w0; }
      return out;
    }
    const L = this.cand(T, x0, z0, x1, z1, []); if (hy && L.length) { const N0 = T._rn || Roads.init(T), q0 = T.q, w0 = WL; T.q = 0; for (const r of L) this.prof(T, N0, r); T.q = q0; WL = w0; }
    return L;
  },
};

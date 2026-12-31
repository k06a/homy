// ---------- the railway network: lines from town to town with termini, double track ----------
// The rule (2026-12-02): railways join towns, and a line need not be a loop: trains shuttle back and forth, busy lines have two tracks,
// a terminus has a loop where the loco runs round its train to couple at the other end, and trunk lines may run through the towns to
// the horizon. The loops of 35_track.js stay where a region keeps one; everything else here builds on them (one road object of
// class 7, its grade line, bridges, junctions, platforms and halls), only the line is open and may carry two tracks and a yard at each end.
//
// THE PRACTICE IT FOLLOWS (sources in docs/ARCHITECTURE.md, "Railway network"):
//  - A terminus for loco-hauled trains has a run-round loop and a headshunt (Wikipedia "Headshunt", "Run-round loop"): the train stands
//    in the loop beside the platform; the loco uncouples, moves forward into the headshunt, the points are switched, it runs back along the
//    other track of the loop past its train, out beyond the points at the throat, the points are switched again and it runs forward onto
//    the platform track and couples at the far end: the same train goes back with the loco at its new head. The loop is longer than the
//    train (the train must stand clear of the fouling points at both ends).
//  - Turnouts: the branch is a curve and a reverse curve of radius LN_R (a 1:7 turnout of the yards, 80 m); the lateral shift y over the
//    run x is the pair of circular arcs y = x²/2R … the shape of a crossover between two parallel tracks D apart is 2·√(D·R) long. A
//    single line splits into the two tracks of the loop with a symmetrical (Y) turnout, each branch shifting D/2.
//  - Single line: one train working (one engine in steam): one train shuttles, so no passing loop and no token are needed.
//    Double line: each direction keeps its own track (right- or left-hand running per line), several trains on the fixed-block
//    principle: a train enters a section only when the one ahead has left it; the timetable spaces them so (Rail.lnTT).
//  - Double track where the traffic warrants it: a gravity model of the demand between the towns of the line (population product over
//    distance squared) against a threshold; both ends cities always.
// THE GEOMETRY: a line is open (r.ln): s runs from the buffer stops of terminus A (s = 0) to those of terminus B (s = L). Every track is
// parallel to the line's axis at a lateral offset ("lane", the l of Train.pt): the main tracks (0 on a single line, ±LN_D/2 on a double
// one), the loop tracks P (platform, the inbound track) and Q of a yard, the turnouts between them. A route (Rail.lane) says which way a
// train takes through the points of each yard; so a train, its loco and its coaches are each placed by s and a route alone.
const LN_OUT = [0, 120, 240], LN_FAR = 390;   // how much farther out from its town a terminus yard may stand, and how far from the town's edge the middle of its platform at most (cells)
const LN_LEAD = 80;   // half the straight a line keeps past the throat of a yard: the curve begins at its middle, and LN_LEAD is the radius it turns a right angle by
const LN_XBAD = 1000;   // Rail.xcount: what a road or railway that cannot pass a yard counts for
const LN_D = 24, LN_R = 400, LN_Y = 2 * Math.sqrt(LN_D / 2 * LN_R), LN_X = 2 * Math.sqrt(LN_D * LN_R);   // track centres (4.8 m), the turnout radius, a Y turnout's length, a crossover's
const LN_UB = 4, LN_UC = 528, LN_LL = 476, LN_SH = 130, LN_CL = 10;   // the buffer stops from the end, the middle of the platform from the end, the loop, room for the loco beyond the throat, a clearance
const LN_UT2 = LN_UC - LN_LL / 2 - LN_Y, LN_UL0 = LN_UT2 + LN_Y, LN_UL1 = LN_UL0 + LN_LL, LN_UT1 = LN_UL1 + LN_Y, LN_UX1 = LN_UL1 + LN_X;   // along the yard from the end: far toe, the loop, near toe (single) / crossover end (double)
const LN_VS = 15, LN_AS = 1.5, LN_PT = 6, LN_CPL = 12, LN_DA = 20;   // shunting speed (11 km/h) and acceleration, setting the points (s), coupling and the brake test (s), the passengers getting out at a terminus (s)
const LN_LC = RL_CARS * RL_U + (RL_CARS - 1) * RL_GAP;   // the coaches of a train, end to end
const LN_LOOP = .3, LN_G2 = 600;   // the share of regions with 3+ towns that keep a loop; the traffic (gravity model) over which a line is doubled
const RL_PLAN_GW = 155;   // the plan of a line asks for no sea lane (Rail.room)
const RL_SHUT_GW = 151;   // (Rail.shut)
const LN_ST = 300;   // half the straight piece of a station on a line
const LN_BL = 1500, LN_SGO = 15;   // the longest block between two signals (300 m), how long before its departure a train gets the road (s)
const TR_E = 500;   // a trunk line (35_track_trunk.js) runs straight and level this far on either side of a joint: a train (RL_LEN) is over the joint on a straight
Object.assign(Rail, {
  // ---- lanes: where each track lies across the line ----
  turn(f) { f = clamp(f, 0, 1); return f < .5 ? 2 * f * f : 1 - 2 * (1 - f) * (1 - f); },   // the two arcs of a turnout, 0..1
  // the yard ends of line r: [U at s = 0, U at s = L] (0: none), the far reach of each yard from its end
  yU(r) { return r.tk === 2 ? LN_UX1 + LN_SH : LN_UT1 + LN_SH; },
  // the main track of a train going dir (+1: towards s = L): the right- or left-hand track of a double line, the one track of a single
  main(r, d) { return r.tk === 2 ? -d * r.h * LN_D / 2 : 0; },
  // the P (platform) and Q tracks of the yard at end e (0: s = 0, 1: s = L): P is the inbound track of a double line
  yP(r, e) { return r.sP[e] * LN_D / 2; },
  // the lane at s of a route R = { d: the direction its main part runs, y: [the way through yard 0, through yard 1] ('P' | 'Q' | 'X') }
  lane(r, R, s) {
    if (!r.ln) return 0; const L = (r.n - 1) * RD_STEP;
    for (let e = 0; e < 2; e++) { if (!r.yd[e]) continue; const u = e ? L - s : s; if (u < r.yd[e]) return this.ylane(r, e, R.y[e] || 'P', u); }
    return this.main(r, R.d);
  },
  ylane(r, e, k, u) {
    const P = this.yP(r, e), Q = -P, a = k === 'Q' ? Q : P;
    if (u <= LN_UT2) return 0;   // the headshunt
    if (u < LN_UL0) return a * this.turn((u - LN_UT2) / LN_Y);   // the far Y turnout
    if (u <= LN_UL1) return a;   // the loop
    if (r.tk !== 2) return u < LN_UT1 ? a * (1 - this.turn((u - LN_UL1) / LN_Y)) : 0;   // the near Y turnout onto the single line
    if (k === 'X') return u < LN_UX1 ? P + (Q - P) * this.turn((u - LN_UL1) / LN_X) : Q;   // the crossover from P onto the outbound track
    return a;
  },
  // every track at s (the lanes to draw): [lateral offset, …]
  lanes(r, s) {
    if (!r.ln) return LN_L0; const L = (r.n - 1) * RD_STEP;
    for (let e = 0; e < 2; e++) {
      if (!r.yd[e]) continue; const u = e ? L - s : s; if (u >= r.yd[e]) continue;
      const P = this.ylane(r, e, 'P', u), Q = this.ylane(r, e, 'Q', u), o = [P]; if (Math.abs(Q - P) > .01) o.push(Q);
      if (r.tk === 2 && u > LN_UL1 && u < LN_UX1) o.push(this.ylane(r, e, 'X', u));
      return o;
    }
    return r.tk === 2 ? [-LN_D / 2, LN_D / 2] : LN_L0;
  },
  // the outermost track at s on either side (the bed's half width is this + RL_W)
  lmax(r, s) { let m = 0; for (const l of this.lanes(r, s)) m = Math.max(m, Math.abs(l)); return m; },
  // distance in points along r between points a and b (round a loop the short way)
  dI(r, a, b) { const d = Math.abs(a - b); if (r.ln) return d; const P = r.n - 1; return Math.min(d, P - d); },
  // the yard u (cells from its end) of s on line r, or -1 when s is not in a yard
  yard(r, s) { if (!r.ln) return -1; const L = (r.n - 1) * RD_STEP; for (let e = 0; e < 2; e++) if (r.yd[e]) { const u = e ? L - s : s; if (u < r.yd[e] + LN_CL) return u; } return -1; },

  // ---- level 2 for a region that gets a line ----
  // The towns of the region (the biggest six) become a line instead of a loop unless the region keeps its loop (LN_LOOP of those with
  // three or more towns; one town keeps its out-and-back loop). The two towns farthest apart are the termini; the towns between them
  // along the way, near enough to it, are passed on the side that faces the line (a station each).
  // Returns the line, null (no line: why in Rail.why) or undefined (a loop instead).
  mkLine(T, rx, rz, TW) {
    const N = T._rn || Roads.init(T), B = TW.box; let S = TW.S.slice();
    S.sort((a, b) => b.R - a.R || a.gx - b.gx || a.gz - b.gz); if (S.length > 6) S.length = 6;
    if (S.length < 2 || S.length >= 3 && hash2(rx, rz, 530) < LN_LOOP) return undefined;
    const O = this.obst(T, rx, rz, B), inO = (x, z, m) => O.some(o => x > o[0] - m && x < o[2] + m && z > o[1] - m && z < o[3] + m);
    const ring = s => s.R + (s.kind === 2 ? RD_RING + RL_HRC : 0) + RL_OFF;
    // the ends: the two towns farthest apart (whose yards fit), the rest by where they fall along the way
    let ends = null, bd = -1;
    for (let a = 0; a < S.length; a++) for (let b = a + 1; b < S.length; b++) { const d = Math.hypot(S[b].x - S[a].x, S[b].z - S[a].z); if (d > bd) { bd = d; ends = [S[a], S[b]]; } }
    let [A, Z] = ends; if (A.gx * 1000 + A.gz > Z.gx * 1000 + Z.gz) [A, Z] = [Z, A];   // (the same order whichever was first)
    const Lz = Math.hypot(Z.x - A.x, Z.z - A.z); if (Lz < ring(A) + ring(Z) + 2 * LN_UC + 600) return this.why = 'ln-short', null;
    const ex = (Z.x - A.x) / Lz, ez = (Z.z - A.z) / Lz;
    const mid = S.filter(s => s !== A && s !== Z).map(s => ({ s, f: ((s.x - A.x) * ex + (s.z - A.z) * ez) / Lz, l: (s.z - A.z) * ex - (s.x - A.x) * ez }))
      .filter(o => o.f > .15 && o.f < .85 && Math.abs(o.l) < .3 * Lz).sort((a, b) => a.f - b.f);
    this.unwind(A, mid, Z);
    // double track: the traffic between the towns of the line (a gravity model: the people of two towns over their distance squared;
    // a city stands for the market it serves: four times the people with every order above the second)
    const pop = s => (s.kind === 2 ? 4 ** Math.max(1, (s.ord | 0) - 1) : 1) * s.R * s.R / 1e4, stns = [A, ...mid.map(o => o.s), Z];
    let g = 0; for (let a = 0; a < stns.length; a++) for (let b = a + 1; b < stns.length; b++) { const d = Math.hypot(stns[b].x - stns[a].x, stns[b].z - stns[a].z) / 1000; g += pop(stns[a]) * pop(stns[b]) / Math.max(1, d * d); }
    const tk = A.kind === 2 && Z.kind === 2 || g > LN_G2 ? 2 : 1;
    const l = this.mkTk(T, N, { rx, rz, tk, g, A, Z, ex, ez, mid, O, ring, B });
    return l && tk === 2 && this.shut(T, N, l) ? this.mkTk(T, N, { rx, rz, tk: 1, g, A, Z, ex, ez, mid: mid.map(({ s, f, l }) => ({ s, f, l })), O, ring, B }) : l;
  },
  // the line of mkLine with tk tracks, or null
  mkTk(T, N, { rx, rz, tk, g, A, Z, ex, ez, mid, O, ring, B }) {
    // the termini: the yard runs along the flank of its town, straight, its buffer stops past the town's middle, its throat towards the
    // line; the platform (track P) faces the town. On a double line P is the inbound track, so the side of running decides the flank.
    // the direction of +s at each end: at A from the buffers to the line (A → Z), at Z from the line to the buffers (still A → Z)
    const tries = []; for (const h of tk === 2 ? [1, -1] : [1]) for (const fa of tk === 2 ? [1] : [1, -1]) for (const fz of tk === 2 ? [1] : [1, -1]) tries.push([h, fa, fz]);
    if (hash2(rx, rz, 531) < .5) tries.reverse();
    // each flank (and side of running) and a slide of the yard along its axis: the fewest roads across the yard (each must bridge it,
    // no level crossing in a yard), then the smallest slide
    let yA = null, yZ = null, h = 1, best = 1e18;
    for (const [hh, fa, fz] of tries) {
      // P side at end 0: lane +h (inbound runs -s); at end 1: lane -h. A single line picks its flanks (fa, fz)
      const sA = tk === 2 ? hh : fa, sZ = tk === 2 ? -hh : fz;
      const a = this.yfit(T, N, this.yterm(A, ex, ez, sA, hh, tk, ring), tk, O, ring, this.ask), z0 = this.yterm(Z, -ex, -ez, -sZ, hh, tk, ring); z0.sP = sZ; const z = this.yfit(T, N, z0, tk, O, ring, this.ask);
      if (a && z && a[1] + z[1] < best) { best = a[1] + z[1]; yA = a[0]; yZ = z[0]; h = hh; }
    }
    if (!yA) return this.why = 'ln-yard', null;
    return this.lay(T, N, 'ln' + Roads.key(rx, rz), { rx, rz, tk, h, g, ends: [{ q: yA }, { q: yZ }], mid, O, ring, B, own: [A, Z] });
  },
  // (worlds since RL_SHUT_GW) whether a road of a town the double line l calls at can cross it neither over nor under: the road leaves the
  // ground of its town at the town's level (Settle.grd) and the track its platform at the same one, and by the crossing the two are less than
  // a storey apart at the best. A double line crosses no road on the level, so the bridge was drawn at a height the road never came to and the
  // road went through the bank 7 cells under the rails (seed 101 at 3190,2799). Such a line is laid single: it has level crossings, and a
  // road there is worth more than the second track. (a yard asks for more than this: Rail.xcount)
  shut(T, N, l) {
    if (!(T.gw >= RL_SHUT_GW)) return false; const s7 = RD_CLS[7].sl, up = Math.min(XG_CLR, this.gap(T));
    for (const q of l.st) {
      if (q.term || !q.s || q.s.stub) continue; const s = q.s, M = s.R + RD_RING + 1200;
      for (const o of Roads.cand(T, N, s.x - M, s.z - M, s.x + M, s.z + M, [])) {
        if (o.rail || o.ring || o.cls > 2 || o.a !== s && o.b !== s) continue; const X = []; Roads.cross(l, o, X);
        for (let k = 0; k < X.length; k += 3) {
          const on = Math.hypot(X[k + 1] - s.x, X[k + 2] - s.z) - s.R - Settle.grd(s.kind) - RL_W - LN_D / 2 - RD_CLS[o.cls].w, by = (Math.abs(X[k] - q.i) - RL_PL / 2 - 2) * RD_STEP;
          if (Math.max(0, on) * RD_CLS[o.cls].sl + Math.max(0, by) * s7 < up) return true;
        }
      }
    }
    return false;
  },
  // a line does not wind from town to town: of the towns between A and Z (mid: [{ s }] in their order along the way) the one that makes
  // the sharpest turn drops out until no turn is over 55° (three at most)
  unwind(A, mid, Z) {
    for (;;) {
      const W = [A, ...mid.map(o => o.s), Z]; let wi = -1, wa = 0;
      for (let k = 1; k + 1 < W.length; k++) { const a1 = Math.atan2(W[k].z - W[k - 1].z, W[k].x - W[k - 1].x), a2 = Math.atan2(W[k + 1].z - W[k].z, W[k + 1].x - W[k].x); let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2 * Math.PI - d; if (d > wa) { wa = d; wi = k - 1; } }
      if (wi >= 0 && (mid.length > 3 || wa > .96)) mid.splice(wi, 1); else break;
    }
    return mid;
  },
  // a terminus of town E whose line leaves towards (nx, nz): the town lies on the P side of the track: seen along the yard's direction
  // (from its buffers to its throat), its left (−dz, dx) times sP points to the town. c: the middle of the platform
  yterm(E, nx, nz, sP, h, tk, ring) { const lx = -nz, lz = nx, o = ring(E) + (tk === 2 ? LN_D / 2 : 0); return { E, c: [E.x - lx * sP * o, E.z - lz * sP * o], ux: nx, uz: nz, sP, h }; },
  // the yard q slid along its axis to where it stands clear (of the boxes O and of other settlements) and the fewest roads cross it:
  // [the yard, its score] or null. A yard may also stand farther out from its town (LN_OUT: there a road out of the town has room to
  // dive under it), the middle of its platform within a walk of the town's edge (LN_FAR). No place where every road across can pass
  // (Rail.xcount): no yard on this flank
  yfit(T, N, q0, tk, O, ring, ask) {
    const mo = 12;
    const Uy = this.yU({ tk }), inO = (x, z, m) => O.some(o => x > o[0] - m && x < o[2] + m && z > o[1] - m && z < o[3] + m);
    const ok = q => { for (let k = 0, n = Math.ceil((Uy + 80) / 60); k <= n; k++) { const u = -LN_UC + (Uy + 80) * k / n, x = q.c[0] + q.ux * u, zz = q.c[1] + q.uz * u; if (inO(x, zz, 40)) return false; const o = this.townAt(T, x, zz, ring, mo); if (o && o !== q.E) return false; } return true; };
    let b = null, bs = LN_XBAD * 1000; const ox = q0.c[0] - q0.E.x, oz = q0.c[1] - q0.E.z, od = Math.hypot(ox, oz) || 1;
    for (const out of LN_OUT) for (let k = 0; k <= 12; k++) {
      const dl = (k + 1 >> 1) * (k & 1 ? 80 : -80), q = Object.assign({}, q0, { c: [q0.c[0] + q0.ux * dl + ox / od * out, q0.c[1] + q0.uz * dl + oz / od * out] });
      if (Math.hypot(q.c[0] - q0.E.x, q.c[1] - q0.E.z) - q0.E.R > LN_FAR || !ok(q)) continue;
      let sc = this.xcount(T, N, q, Uy, ask) * 1000 + Math.abs(dl) + 2 * out; if (sc >= LN_XBAD * 1000) continue;
      if (sc + LN_XBAD * 500 < bs && !this.yroom(T, q, Uy, ring)) sc += LN_XBAD * 500;
      if (sc < bs) { bs = sc; b = q; }
    }
    return b ? [b, bs] : null;
  },
  // A yard's throat has room to leave: the line leaves the straight of a yard at u = Uy by a curve to one side, and what it may not enter
  // is given before it is laid: the discs of the settlements (Rail.sdiscs, as the way round them sees them, the yard's own town among them).
  // One of the two circles of LN_LEAD cells that touch the straight there lies clear of every disc. (A throat that faced a village 416
  // cells ahead with its own town at its side had no way out but back past its own lead: turns of 141° and 175°, seed 1171619097 at -364,1755)
  yroom(T, q, Uy, ring) {
    const u = Uy - LN_UC, x = q.c[0] + q.ux * u, z = q.c[1] + q.uz * u, D = this.sdiscs(T, ring, [q.E], x, z, x, z);
    return [-1, 1].some(sd => { const cx = x - q.uz * sd * LN_LEAD, cz = z + q.ux * sd * LN_LEAD; return D.every(e => Math.hypot(cx - e.x, cz - e.z) >= e.R + LN_LEAD); });
  },
  // The line of a plan o: its two ends (each a yard { q } of a terminus, or a joint { j: { x, z, y } } of a trunk line (35_track_trunk.js):
  // the track runs on beyond it, so it comes to the joint straight and level, heading +x), the towns between (o.mid: { s }), round the
  // boxes o.O and the settlements. Returns the road object with its stations, or null (why in Rail.why).
  lay(T, N, key, o) {
    const { tk, h, ends, mid, O, ring } = o, inO = (x, z, m) => O.some(b => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m);
    // the control polygon: end 0 (a yard: buffers → throat, straight), the stations between, end 1 (throat → buffers)
    const U = this.yU({ tk }), Ue = ends.map(e => e.q ? U : 0), Ee = ends.map(e => e.q ? U : TR_E), P = [], strt = new Set();
    const yard = (q, rev) => { const p = u => [q.c[0] + q.ux * (u - LN_UC), q.c[1] + q.uz * (u - LN_UC)], pts = [p(0), p(U - 80), p(U + 80)]; if (rev) pts.reverse(); for (const x of pts) P.push(x); strt.add(P.length - 3); strt.add(P.length - 2); };
    // (yard Z: the u axis runs from its buffers towards the line, i.e. against A → Z)
    // a joint: three points in a row, so the curve that follows leaves the line only past TR_E (the rounding cuts a corner from the
    // middle of the piece before it)
    const joint = (e, k) => { const j = e.j, d = k ? -1 : 1, pts = [[j.x, j.z], [j.x + d * (TR_E - 100), j.z], [j.x + d * (TR_E + 100), j.z]]; if (k) pts.reverse(); const n0 = P.length; for (const x of pts) P.push(x); strt.add(n0); strt.add(n0 + 1); };
    if (ends[0].q) yard(ends[0].q, false); else joint(ends[0], 0);
    // a town between: passed on the side that faces the way from the stop before to the stop after, the platform along that way
    const zq = ends[1].q, zj = ends[1].j, zt = zq ? [zq.c[0] + zq.ux * (U - LN_UC), zq.c[1] + zq.uz * (U - LN_UC)] : [zj.x - (TR_E + 100), zj.z];
    for (let k = 0; k < mid.length; k++) {
      const m = mid[k], s = m.s, pv = P[P.length - 1], nx0 = k + 1 < mid.length ? mid[k + 1].s : { x: zt[0], z: zt[1] };
      let dx = nx0.x - pv[0], dz = nx0.z - pv[1]; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      const sd = (s.x - pv[0]) * -dz + (s.z - pv[1]) * dx > 0 ? -1 : 1, nx = -dz * sd, nz = dx * sd;   // from the town towards the way
      const o = ring(s) + (tk === 2 ? LN_D / 2 : 0), w = { s, x: s.x + nx * o, z: s.z + nz * o };
      const u = this.slide(T, N, w, dx, dz); if (u) { w.x += dx * u; w.z += dz * u; }
      if (inO(w.x, w.z, LN_ST)) continue; let bad = false; for (let q = -LN_ST - 60; q <= LN_ST + 60 && !bad; q += 40) { const o = this.townAt(T, w.x + dx * q, w.z + dz * q, ring); bad = o && o !== s; } if (bad) continue;   // (its straight clear of other towns)
      if (Math.hypot(w.x - pv[0], w.z - pv[1]) < LN_ST + 360 || Math.hypot(w.x - zt[0], w.z - zt[1]) < LN_ST + 440) continue;
      P.push([w.x - dx * LN_ST, w.z - dz * LN_ST], [w.x + dx * LN_ST, w.z + dz * LN_ST]); strt.add(P.length - 2); m.w = w;
    }
    if (zq) yard(zq, true); else joint(ends[1], 1);
    // around the home, the road to town and the airports; bent towards the cheaper ground between the corners; rounded hard
    const P2 = this.detour(P, O, strt); if (!P2) return this.why = 'ln-detour', null;
    let V = [];
    { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of P2) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } this.rdn = this.roadsBy(T, N, x0 - 800, z0 - 800, x1 + 800, z1 + 800); }
    const I = this.rdn; try { for (let i = 0; i < P2.length; i++) { const a = P2[i], l = V.length; V.push(a[0], a[1]); if (i + 1 < P2.length && !a.st) { const b = P2[i + 1], c = P2[i + 2]; this.bend(T, N, a[0], a[1], b[0], b[1], 0, V, [l ? V[l - 2] : NaN, l ? V[l - 1] : NaN, c ? c[0] : NaN, c ? c[1] : NaN]); } } } finally { this.rdn = null; }
    V = this.around(T, V); const fix = new Set(); P2.forEach((a, i) => { if (a.st || i && P2[i - 1].st) fix.add(a[0] + ',' + a[1]); });
    const own = (o.own || []).concat(mid.filter(m => m.w).map(m => m.s));
    V = this.skirt(T, V, ring, fix, own); if (!V) return this.why = 'ln-skirt', null;
    { const box = a => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < a.length; i += 2) { x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); z0 = Math.min(z0, a[i + 1]); z1 = Math.max(z1, a[i + 1]); } return [x0, z0, x1, z1]; };
      const D = this.sdiscs(T, ring, own, ...box(V)).filter(d => !own.includes(d.o)), W = [RL_AIR, 0].map(far => this.around(T, V, far)).find(U => this.kept(D, V, U)); if (W) V = W;
      const keep = (a, b) => this.kept(this.sdiscs(T, ring, own, ...box(a)).filter(d => !own.includes(d.o)).concat(this.airs(T, a)), a, b); if (I) V = this.square(V, I, fix, keep, this.fits(T));
      V = this.ease(V, 0, fix, keep); }   // (what the way round the settlements and the airfields went round stays gone round)
    V = this.roundO(V, 5);
    const r = Roads.mk(key, 7, V, null, null, false); if (r.len < Ue[0] + Ue[1] + 400) return this.why = 'ln-short2', null;
    if (ends[0].j || ends[1].j) this.even(r, V);
    r.rail = 1; r.ln = 1; r.tk = tk; r.h = h; r.sP = [ends[0].q ? ends[0].q.sP : h, ends[1].q ? ends[1].q.sP : -h]; r.yd = Ue; r.yq = ends.map(e => e.q || null); r.rx = o.rx; r.rz = o.rz; r.g = o.g;
    if (ends[0].j || ends[1].j) { r.jn = ends.map(e => e.j ? 1 : 0); r.jy = ends.map(e => e.j ? e.j.y : 0); }   // (jn: the trains run on over this end)
    const m2 = tk === 2 ? LN_D / 2 : 0, B = o.B; r.w = RL_W + m2; r.x0 -= 16 + m2; r.z0 -= 16 + m2; r.x1 += 16 + m2; r.z1 += 16 + m2;
    if (B && (r.x0 < B[0] || r.z0 < B[1] || r.x1 > B[2] || r.z1 > B[3])) return this.why = 'reach', null;
    // the stations: the termini at the middle of their platforms, the towns between at the point nearest their passing point
    const n = r.n, L = (n - 1) * RD_STEP; r.st = [];
    const tm = e => { const q = ends[e].q, E = q.E; return { i: (e ? L - LN_UC : LN_UC) / RD_STEP, s: E, side: q.sP, off: LN_D / 2, term: 1, e, y: E.y, name: E.name }; };
    if (ends[0].q) r.st.push(tm(0));
    for (const m of mid) {
      if (!m.w) continue; let bi = 0, bq = 1e18; for (let i = 0; i < n; i++) { const d = (r.px[i] - m.w.x) ** 2 + (r.pz[i] - m.w.z) ** 2; if (d < bq) { bq = d; bi = i; } }
      const i1 = Math.min(n - 1, bi + 1), side = (r.px[i1] - r.px[bi]) * (m.s.z - r.pz[bi]) - (r.pz[i1] - r.pz[bi]) * (m.s.x - r.px[bi]) < 0 ? -1 : 1;
      if (bi * RD_STEP < Ee[0] + RL_PL * RD_STEP + 200 || L - bi * RD_STEP < Ee[1] + RL_PL * RD_STEP + 200) continue;   // too near a yard
      r.st.push({ i: bi, s: m.s, side, off: m2, two: tk === 2 ? 1 : 0, y: m.s.y, name: m.s.name });
    }
    if (ends[1].q) r.st.push(tm(1));
    r.st.sort((a, b) => a.i - b.i);
    for (let k = 1; k < r.st.length; k++) if ((r.st[k].i - r.st[k - 1].i) * RD_STEP < 2 * RL_PL * RD_STEP + 300 && !r.st[k].term) r.st.splice(k--, 1);
    // each platform within the grade of the line from the one before and from the far end (a level yard at each end, the platforms
    // level, a joint level at its height): a town between that is too high or too low for the line keeps no station; ends out of each
    // other's reach: no line
    { const sl = RD_CLS[7].sl * .8, ed = q => q.jn ? (q.e ? [L - TR_E, L] : [0, TR_E]) : q.term ? (q.e ? [L - U, L] : [0, U]) : [(q.i - RL_PL / 2 - 2) * RD_STEP, (q.i + RL_PL / 2 + 2) * RD_STEP];
      const reach = (a, b) => { const A0 = ed(a), B0 = ed(b), d = B0[0] - A0[1]; return Math.abs(a.y - b.y) <= sl * Math.max(0, d); };
      const H = [ends[0].q ? r.st[0] : { jn: 1, e: 0, y: ends[0].j.y }, ...r.st.filter(q => !q.term), ends[1].q ? r.st[r.st.length - 1] : { jn: 1, e: 1, y: ends[1].j.y }], Zs = H[H.length - 1];
      for (let k = 1; k + 1 < H.length; k++) if (!reach(H[k - 1], H[k]) || !reach(H[k], Zs)) { r.st.splice(r.st.indexOf(H[k]), 1); H.splice(k--, 1); }
      if (!reach(H[H.length - 2], Zs)) return this.why = 'ln-grade', null; }
    // the bed: the tracks, the platforms (both sides of a double line's station, P's side in a yard)
    r.wb = new Float32Array(n); r.wd = new Float32Array(n);
    if (this.fits(T)) this.swing(r);
    for (let i = 0; i < n; i++) r.wb[i] = r.wd[i] = this.lmax(r, i * RD_STEP) + RL_W + (r.sx ? r.sx[i] : 0);
    for (const q of r.st) for (let d = -RL_PL - 1; d <= RL_PL + 1; d++) { const j = this.wrap(r, q.i + d); r.wb[j] = r.wd[j] = Math.max(r.wd[j], q.off + RL_PW[1] + 1); }
    for (const e of [0, 1]) for (let i = 0; i < n; i++) { const u = e ? L - i * RD_STEP : i * RD_STEP; if (u < Ue[e]) r.wb[i] = r.wd[i] = Math.max(r.wd[i], LN_D / 2 + RL_W); }
    {   // the halls, on the town's side
      r.ws = new Int8Array(n);
      for (const q of r.st) {
        if (q.s.stub) continue;   // (a halt of a trunk line: no town to build a hall for)
        const sp = this.hspot(T, N, r, q); if (!sp) continue; q.hall = 1; q.hu = sp[0]; q.hl = sp[1]; const c = q.i + Math.round(q.hu / RD_STEP), k = Math.ceil((q.hl + 14) / RD_STEP);
        for (let d = -k; d <= k; d++) { const j = this.wrap(r, c + d); r.wd[j] = Math.max(r.wd[j], q.off + RL_HW); r.ws[j] = q.side; }
      }
    }
    return r;
  },
  // the points of r spread evenly along its line V (a trunk: the last point is the joint, a whole step from the one before, so the
  // units of a train over a joint keep their distances)
  even(r, V) {
    const m = V.length >> 1, cum = [0]; for (let i = 1; i < m; i++) cum.push(cum[i - 1] + Math.hypot(V[i * 2] - V[i * 2 - 2], V[i * 2 + 1] - V[i * 2 - 1]));
    const Lt = cum[m - 1], N = Math.max(1, Math.round(Lt / RD_STEP)), px = new Float32Array(N + 1), pz = new Float32Array(N + 1); let j = 1;
    for (let k = 0; k <= N; k++) { const d = Lt * k / N; while (j < m - 1 && cum[j] < d) j++; const f = cum[j] > cum[j - 1] ? (d - cum[j - 1]) / (cum[j] - cum[j - 1]) : 0; px[k] = V[j * 2 - 2] + (V[j * 2] - V[j * 2 - 2]) * f; pz[k] = V[j * 2 - 1] + (V[j * 2 + 1] - V[j * 2 - 1]) * f; }
    px[N] = V[m * 2 - 2]; pz[N] = V[m * 2 - 1]; r.px = px; r.pz = pz; r.n = N + 1; r.len = N * RD_STEP;
  },
  // a line passes no town: every settlement near the line is a disc (a town with its ring road and the room for a station, 60 more for
  // the rounding that follows; its own termini without that, the line leaves along their flank). A corner inside a disc is moved out
  // the nearest clear way; a piece that runs into discs is replaced by the shortest way round them: the visibility graph of the discs
  // drawn as polygons just outside them (the tangent graph of circular obstacles, Red Blob Games "Circular obstacle pathfinding"),
  // searched by Dijkstra. The corners of a station or a yard never move, their straights are never split. null: no way between.
  // the discs of the settlements that may touch the box: [{ o, x, z, R }] (ring: the radius a town with a station takes; own: the termini and
  // the towns the line calls at, without the room for the rounding)
  sdiscs(T, ring, own, x0, z0, x1, z1) {
    const mg = o => own && own.includes(o) ? 0 : 60, rad = o => (o.kind >= 1 ? ring(o) : o.R + 60) - 30 + mg(o);
    const D = [], g0 = Math.floor((Math.min(x0, x1) - 2000) / ST_G), g1 = Math.floor((Math.max(x0, x1) + 2000) / ST_G), h0 = Math.floor((Math.min(z0, z1) - 2000) / ST_G), h1 = Math.floor((Math.max(z0, z1) + 2000) / ST_G);
    for (let gz = h0; gz <= h1; gz++) for (let gx = g0; gx <= g1; gx++) { if (Settle.kmax(T, gx, gz) < 0) continue; const o = Settle.cell(T, gx, gz).s; if (o) D.push({ o, x: o.x, z: o.z, R: rad(o) }); }
    return D;
  },
  skirt(T, V, ring, fix, own) {
    const fx = i => fix && fix.has(V[i] + ',' + V[i + 1]), discs = (x0, z0, x1, z1) => this.sdiscs(T, ring, own, x0, z0, x1, z1);
    const dseg = (ax, az, bx, bz, x, z) => { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0; return Math.hypot(ax + dx * t - x, az + dz * t - z); };
    const clear = (ax, az, bx, bz, D) => D.every(d => dseg(ax, az, bx, bz, d.x, d.z) >= d.R - 1e-6);
    V = V.slice(); const open = new Set();
    // 1. corners out of the discs
    for (let j = 0; j < V.length; j += 2) {
      if (fx(j)) continue; const D = discs(V[j], V[j + 1], V[j], V[j + 1]), d = D.find(d => Math.hypot(V[j] - d.x, V[j + 1] - d.z) < d.R); if (!d) continue;
      if (j > 0 && j + 2 < V.length) { open.add(V[j - 2] + ',' + V[j - 1]); V.splice(j, 2); j -= 2; continue; }
      const a0 = Math.atan2(V[j + 1] - d.z, V[j] - d.x); let ok = false;
      for (const da of [0, .3, -.3, .6, -.6, .9, -.9, 1.2, -1.2, 1.6, -1.6, 2, -2, 2.5, -2.5, Math.PI]) { const x = d.x + Math.cos(a0 + da) * (d.R + 40), z = d.z + Math.sin(a0 + da) * (d.R + 40); if (D.every(e => Math.hypot(x - e.x, z - e.z) >= e.R)) { V[j] = x; V[j + 1] = z; ok = true; break; } }
      if (!ok) return null;
    }
    // 2. each piece the shortest way round
    // (worlds since RL_BACK_GW) a corner that may move was put there for the ground on the way as it was drawn. Where the way round comes to it
    // and turns back on itself (the gap between two towns was closed, so the line went round one of them and back to a bend in the gap), it is no
    // place of the line any more: it goes, and the way is looked for again without it (a taut string holds no point it turns back at)
    // (only beside a way round made here: a corner drawn by an airfield, off the end of a platform, is one the next hand needs)
    for (;;) {
      const out = [V[0], V[1]], at = [0]; let back = -1;
      for (let i = 0; i + 3 < V.length; i += 2) {
        const ax = V[i], az = V[i + 1], bx = V[i + 2], bz = V[i + 3];
        if (!(fx(i) && fx(i + 2)) || open.has(ax + ',' + az)) {
          const D = discs(ax, az, bx, bz);
          for (const d of D) { const e = Math.min(Math.hypot(ax - d.x, az - d.z), Math.hypot(bx - d.x, bz - d.z)) - 1; if (e < d.R) { if (e < d.R - 60) return null; d.R = e; } }   // (a fixed corner near a disc: the disc shrinks to it, never past the town)
          if (!clear(ax, az, bx, bz, D)) {
            const N = [[ax, az], [bx, bz]], K = 12, c = 1 / Math.cos(Math.PI / K);
            for (const d of D) for (let k = 0; k < K; k++) { const x = d.x + Math.cos(2 * Math.PI * k / K) * (d.R + 20) * c, z = d.z + Math.sin(2 * Math.PI * k / K) * (d.R + 20) * c; if (D.every(e => Math.hypot(x - e.x, z - e.z) > e.R + 5)) N.push([x, z]); }
            for (const d of D) { const ro = (d.R + 20) * c, g = Math.acos(d.R / ro) * .98;
              for (const p of [N[0], N[1]]) { const f = Math.atan2(p[1] - d.z, p[0] - d.x), al = Math.acos(Math.min(1, d.R / Math.hypot(p[0] - d.x, p[1] - d.z))) + g;
                for (const sg of [-1, 1]) { const x = d.x + Math.cos(f + sg * al) * ro, z = d.z + Math.sin(f + sg * al) * ro; if (D.every(e => Math.hypot(x - e.x, z - e.z) > e.R + 5)) N.push([x, z]); } } }
            const dist = N.map(() => 1e18), prev = N.map(() => -1), done = N.map(() => false); dist[0] = 0;
            for (;;) {
              let u = -1; for (let k = 0; k < N.length; k++) if (!done[k] && dist[k] < 1e17 && (u < 0 || dist[k] < dist[u])) u = k;
              if (u < 0 || u === 1) break; done[u] = true;
              for (let k = 0; k < N.length; k++) { if (done[k]) continue; const w = dist[u] + Math.hypot(N[k][0] - N[u][0], N[k][1] - N[u][1]); if (w < dist[k] && clear(N[u][0], N[u][1], N[k][0], N[k][1], D)) { dist[k] = w; prev[k] = u; } }
            }
            if (prev[1] < 0) return null;
            const W = []; for (let k = prev[1]; k > 0; k = prev[k]) W.unshift(N[k]); for (const p of W) out.push(p[0], p[1]);
          }
        }
        out.push(bx, bz); at.push(out.length - 2);
      }
      if (T.gw >= RL_BACK_GW) for (let j = 2; j + 3 < V.length && back < 0; j += 2) { const k = at[j >> 1]; if (!fx(j) && at[(j >> 1) + 1] - at[(j >> 1) - 1] > 4 && (out[k] - out[k - 2]) * (out[k + 2] - out[k]) + (out[k + 1] - out[k - 1]) * (out[k + 3] - out[k + 1]) < 0) back = j; }
      if (back < 0) return out; open.add(V[back - 2] + ',' + V[back - 1]); V.splice(back, 2);
    }
  },
  // the settlement whose ground (a town: with its ring and the room for a station) holds point x, z, or null
  townAt(T, x, z, ring, m = 0) {
    const gx = Math.floor(x / ST_G), gz = Math.floor(z / ST_G);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (Settle.kmax(T, gx + dx, gz + dz) < 0) continue; const o = Settle.cell(T, gx + dx, gz + dz).s; if (!o) continue;
      if (Math.hypot(x - o.x, z - o.z) < (o.kind >= 1 ? ring(o) : o.R + 60) - 30 + (typeof m === 'function' ? m(o) : m)) return o;
    }
    return null;
  },
  // how many roads cross the yard q (from its buffers to its throat, U long)
  xcount(T, N, q, U, ask) {
    const ax = q.c[0] - q.ux * (LN_UC + 40), az = q.c[1] - q.uz * (LN_UC + 40), bx = q.c[0] + q.ux * (U - LN_UC), bz = q.c[1] + q.uz * (U - LN_UC); let n = 0;
    const R = Roads.cand(T, N, Math.min(ax, bx) - 400, Math.min(az, bz) - 400, Math.max(ax, bx) + 400, Math.max(az, bz) + 400, []);
    for (const o of R) {
      if (o.rail) continue;
      for (let i = 0; i + 1 < o.n; i++) { const cx = o.px[i], cz = o.pz[i], dx = o.px[i + 1] - cx, dz = o.pz[i + 1] - cz, ex = bx - ax, ez = bz - az, den = ex * dz - ez * dx; if (!den) continue;
        const t = ((cx - ax) * dz - (cz - az) * dx) / den, u = ((cx - ax) * ez - (cz - az) * ex) / den; if (!(t >= -.02 && t <= 1.02 && u >= 0 && u <= 1)) continue;
        if (o.cls === 5) { n += .3; continue; }
        if (Math.abs(t * Math.hypot(ex, ez) - LN_UC - 40) <= RL_NOX * RD_STEP + RD_CLS[o.cls].w / 2) { n += LN_XBAD; continue; }   // (under the standing train: no way past, over or under)
        // the yard is level at its town's height and never moves, and nothing crosses it on the level: the road must pass a storey over or
        // under it (Rail.gap over it, XG_CLR under it), flat over the width of the yard. A road held close by (its town's pad, a ring) cannot get there within its
        // grade: it dived as far as it could and came up through the tracks (seed 7: a road out of the town 2 cells under the yard).
        // Nor can one that meets another road within that reach: the junction holds it at a level of its own (the planner of the road
        // junctions asks about the railways, Xplan, so the railway cannot ask it here: any road that close counts)
        const c = i + u, y = q.E.y, pin = Xing.pin(o, c), sl = RD_CLS[o.cls].sl * RD_STEP, kf = (LN_D + RL_W + RD_CLS[o.cls].w + 14) / RD_STEP + 1, up = this.gap(T), M = Math.ceil(up / sl + kf), h = pin != null ? { y: pin, d: 0, s: 1 } : Xing.npin(o, c);
        let bad = !!h && Math.min(Math.abs(y - XG_CLR - h.y), Math.abs(y + up - h.y)) > Math.max(0, h.d - kf) * h.s;
        if (!bad) { const i0 = Math.max(0, Math.floor(c - M)), i1 = Math.min(o.n - 1, Math.ceil(c + M));
          for (const C of R) { if (C === o || C.rail || C.cls === 5) continue; const m = RD_CLS[o.cls].w + RD_CLS[C.ring ? 3 : C.cls].w + 20;
            for (let a = i0; a <= i1 && !bad; a++) { if (o.px[a] < C.x0 - m || o.px[a] > C.x1 + m || o.pz[a] < C.z0 - m || o.pz[a] > C.z1 + m) continue; for (let b = 0; b < C.n; b++) if (Math.abs(C.px[b] - o.px[a]) < m && Math.abs(C.pz[b] - o.pz[a]) < m) { bad = true; break; } }
            if (bad) break; } }
        n += bad ? LN_XBAD : 1; }
    }
    if (ask) n += this.xrail(T, ax, az, bx, bz, q.E.y);
    return n;
  },
  // the same for the railways: a loop that crosses the yard or lies in its bed (from the buffers a to the throat b, the yard level at y)
  // passes a storey over or under it, flat for as long as it is in the bed, and it can if what holds its own height leaves it that room
  // (Rail.room: its platforms, the settlements it passes): one that can counts as a road that can, one that cannot as a road that cannot.
  // The loops are laid before the lines and know nothing of them, so the yard is what gives way
  xrail(T, ax, az, bx, bz, y) {
    const ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1, W = LN_D + 2 * RL_W + 14, up = this.gap(T); let n = 0;
    for (const o of this.drafts(T, Math.min(ax, bx) - W, Math.min(az, bz) - W, Math.max(ax, bx) + W, Math.max(az, bz) + W, [])) {
        if (o.ln) continue;   // (a line of a neighbour: its own yards are asked this, its route is not known to be its last)
      for (let i = 0, i0 = -1; i <= o.n; i++) {
        let inb = false; if (i < o.n) { const t = clamp(((o.px[i] - ax) * ex + (o.pz[i] - az) * ez) / L2, 0, 1); inb = Math.hypot(o.px[i] - ax - ex * t, o.pz[i] - az - ez * t) < W; }
        if (inb) { if (i0 < 0) i0 = i; continue; } if (i0 < 0) continue;
        const c = (i0 + i - 1) / 2, [lo, hi] = this.room(T, o, c, (i - i0) / 2 + 1, 1); i0 = -1;
        n += (y - up >= lo && y - up <= hi) || (y + up >= lo && y + up <= hi) ? 1 : LN_XBAD;
      }
    }
    return n;
  },
  // a yard of the line r is crossed by a loop that cannot pass it (r.yq: the yards of its two ends as Rail.yfit left them)
  xbad(T, r) { const U = this.yU(r); return (r.yq || []).some(q => q && this.xrail(T, q.c[0] - q.ux * (LN_UC + 40), q.c[1] - q.uz * (LN_UC + 40), q.c[0] + q.ux * (U - LN_UC), q.c[1] + q.uz * (U - LN_UC), q.E.y) >= LN_XBAD); },
  // the town of another region whose own loop (Rail.first) crosses the loop r within reach of its platform where neither can leave the height
  // it is held at by a storey (Rail.room). The town keeps its station; the loop that only passes by goes round it so wide (Rail.wideR) that
  // the two meet where both have run far enough from their holds. Null: none
  xhold(T, r) {
    const m = r.n - 1, up = this.gap(T), D = RL_PL + 2 + Math.ceil(up / (RD_CLS[7].sl * RD_STEP));
    for (let gz = Math.floor((r.z0 - RL_ST) / ST_G); gz <= Math.floor((r.z1 + RL_ST) / ST_G); gz++) for (let gx = Math.floor((r.x0 - RL_ST) / ST_G); gx <= Math.floor((r.x1 + RL_ST) / ST_G); gx++) {
      const rx = Math.floor(gx / 4), rz = Math.floor(gz / 4); if (rx === r.rx && rz === r.rz || Settle.kmax(T, gx, gz) < 1) continue;
      const s = Settle.cell(T, gx, gz).s; if (!s || !(s.kind >= 1)) continue;
      const F = s.R + RL_OFF + D * RD_STEP; let near = false; for (let i = 0; i < m && !near; i++) near = Math.hypot(r.px[i] - s.x, r.pz[i] - s.z) < F; if (!near) continue;
      const o = this.first(T, rx, rz), q = o && !o.ln && o.st.find(v => v.s === s); if (!q) continue;
      for (let e = -D; e < D; e++) {
        const a = this.wrap(o, q.i + e), ax = o.px[a], az = o.pz[a], bx = o.px[a + 1], bz = o.pz[a + 1];
        for (let i = 0; i < m; i++) {
          if (Math.abs(r.px[i] - ax) > 2 * RD_STEP || Math.abs(r.pz[i] - az) > 2 * RD_STEP) continue;
          const cx = r.px[i], cz = r.pz[i], dx = r.px[i + 1] - cx, dz = r.pz[i + 1] - cz, den = (bx - ax) * dz - (bz - az) * dx; if (Math.abs(den) < 1e-6) continue;
          const t = ((cx - ax) * dz - (cz - az) * dx) / den, u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / den; if (!(t >= 0 && t <= 1 && u >= 0 && u <= 1)) continue;
          const k = Math.min(8, 2 * RL_W / Math.max(.05, Math.abs(den) / (Math.hypot(bx - ax, bz - az) * Math.hypot(dx, dz))) / RD_STEP) + 1, A = this.room(T, o, a + t, k, 1), B = this.room(T, r, i + u, k, 1);
          if (A[1] - B[0] < up && B[1] - A[0] < up) return s;
        }
      }
    }
    return null;
  },
  // half the box a loop goes round town s by, clear of the platform of the town's own loop: past it by the way a storey takes
  wideR(T, s) { return Math.max(s.R + RL_OFF + 200, RL_ST + this.gap(T) / RD_CLS[7].sl); },
  // the boxes a railway keeps out of: the home and the road to town, the airports of the regions around (whose box meets B)
  obst(T, rx, rz, B) {
    const N = T._rn || Roads.init(T), hz = N.hz, k = T.link, O = [[hz[0] - 120, hz[1] - 120, hz[2] + 120, hz[3] + 120]]; if (k) O.push([k.x - 90, k.z1 - 60, k.x + 90, k.z0 + 20]);
    if (Air.ok(T)) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (B && ((rx + dx) * AIR_G > B[2] || (rx + dx + 1) * AIR_G < B[0] || (rz + dz) * AIR_G > B[3] || (rz + dz + 1) * AIR_G < B[1])) continue; const A = Air.site(T, rx + dx, rz + dz); if (A) O.push([A.x0 + AIR_SK - 80, A.z0 + AIR_SK - 80, A.x1 - AIR_SK + 80, A.z1 - AIR_SK + 80]); }
    return O;
  },
  // an open control polygon P around the boxes O (the shorter way round each); straight pieces (indices in strt: P[i] → P[i+1]) keep
  // their flag (.st) so they are not bent. null: no way round
  detour(P, O, strt) {
    const Q = P.map((p, i) => { const q = [p[0], p[1]]; if (strt.has(i)) q.st = 1; return q; });
    for (const o of O) for (let i = 0; i + 1 < Q.length; i++) {
      const a = Q[i], b = Q[i + 1]; if (!Roads.hits(a[0], a[1], b[0], b[1], o)) continue; if (a.st) return null;   // (a yard or a platform through it)
      const m = 260, C = [[o[0] - m, o[1] - m], [o[2] + m, o[1] - m], [o[2] + m, o[3] + m], [o[0] - m, o[3] + m]], ok = (p, q) => !Roads.hits(p[0], p[1], q[0], q[1], o);
      let best = null, bl = 1e18;
      for (let c = 0; c < 4; c++) { const p = C[c]; if (ok(a, p) && ok(p, b)) { const l = Math.hypot(p[0] - a[0], p[1] - a[1]) + Math.hypot(b[0] - p[0], b[1] - p[1]); if (l < bl) { bl = l; best = [p]; } } }
      if (!best) for (let c = 0; c < 4; c++) for (const e of [1, 3]) { const p = C[c], q = C[(c + e) % 4]; if (ok(a, p) && ok(p, q) && ok(q, b)) { const l = Math.hypot(p[0] - a[0], p[1] - a[1]) + Math.hypot(q[0] - p[0], q[1] - p[1]) + Math.hypot(b[0] - q[0], b[1] - q[1]); if (l < bl) { bl = l; best = [p, q]; } } }
      if (!best) return null; Q.splice(i + 1, 0, ...best.map(p => [p[0], p[1]])); i += best.length;
    }
    return Q;
  },
  // Chaikin on an open polyline, the two ends kept (the curve leaves each end along its first piece)
  roundO(V, it) {
    let P = V;
    for (let k = 0; k < it; k++) {
      const n = P.length >> 1, Q = [P[0], P[1]];
      for (let i = 0; i + 1 < n; i++) { const ax = P[i * 2], az = P[i * 2 + 1], bx = P[i * 2 + 2], bz = P[i * 2 + 3]; if (i > 0) Q.push(ax * .75 + bx * .25, az * .75 + bz * .25); if (i + 2 < n) Q.push(ax * .25 + bx * .75, az * .25 + bz * .75); }
      Q.push(P[P.length - 2], P[P.length - 1]); P = Q;
    }
    return P;
  },

  // ---- the timetable of a line: shuttles with the run round at each terminus ----
  // The plan of train 0 over one period, as phases { t0, t1, mv: 'T' (the train moves) | 'L' (the loco alone) | null (standing), d (+1
  // towards s = L), ls0 → ls1 (the loco's end at +s), V, A, cp (coupled), le (the loco at the +s end: 1, at the −s end: −1), cm (the
  // −s end of the coaches), k (the station whose platform the coaches stand at, doors open; −1), R (the route of the loco), RC (of the
  // coaches) }. The period starts with the train ready at terminus A, its loco towards B.
  // Trains j = 0 … m−1 run the same plan P/m apart; a single line has one (one train working), a double line as many as its termini
  // allow: the next train may arrive only after the last has left (the section is clear: fixed block).
  lnTT(r) {
    if (r.tt) return r.tt; if (r.jn && (r.jn[0] || r.jn[1])) return r.tt = this.trTT(r);   // a piece of a trunk line: trains run through (35_track_trunk.js)
    const L = (r.n - 1) * RD_STEP, ns = r.st.length, tk2 = r.tk === 2, U = RL_U, G = RL_GAP, LEN = RL_LEN, LC = LN_LC;
    const sA = r.st[0].i * RD_STEP, sZ = r.st[ns - 1].i * RD_STEP, dep = tk2 ? 'X' : 'P';
    const cA = sA - LC / 2, cZ = sZ - LC / 2;   // the coaches at each terminus: on the middle of the platform
    const B = this.lnB(r, cA + LC + G + U, 1, { d: 1, y: [dep, 'P'] });
    // the run from one end to the other, stopping at every station between
    const run = (d) => {
      const S = d > 0 ? r.st.slice(1, -1) : r.st.slice(1, -1).reverse(), RR = { d, y: d > 0 ? [dep, 'P'] : ['P', dep] };
      for (const q of S) { const kk = r.st.indexOf(q), s = q.i * RD_STEP; B.move('T', d > 0 ? s + LEN / 2 : s + U - LEN / 2, RL_V, RL_A, RR, -1); B.stand(RL_DW, kk); }
      const cZ0 = d > 0 ? cZ : cA; B.move('T', d > 0 ? cZ0 + LC + G + U : cZ0 - G, RL_V, RL_A, RR, -1);
    };
    B.stand(RL_DW, 0);
    run(1); B.runRound(1, ns - 1);
    run(-1); B.runRound(0, 0);
    // (the last stand of the run round at A is the first of the next period: drop it, the period starts with the train ready)
    const ev = B.ev; ev.pop(); const t = ev[ev.length - 1].t1;
    const Tt = ev.filter(g => g.k === ns - 1).reduce((a, g) => a + g.t1 - g.t0, 0);   // how long a terminus is taken
    const m = tk2 ? clamp(Math.floor(t / (Tt + 60)), 1, 3) : 1;
    return r.tt = { ln: 1, L, ev, P: t, m, ph: hash2(r.rx, r.rz, 515) * t, seg: ev.filter(g => g.mv === 'T'), Tt };
  },
  // the builder of a plan: the state of train 0 (ls: the loco's end at +s, le: the end its loco is at, cm: the −s end of its coaches, cp:
  // coupled, R: its route) and the phases it appends to ev
  lnB(r, ls, le, R) {
    const L = (r.n - 1) * RD_STEP, tk2 = r.tk === 2, U = RL_U, G = RL_GAP, LC = LN_LC, far = tk2 ? LN_UX1 : LN_UT1, dep = tk2 ? 'X' : 'P', me = this;
    const B = { ev: [], t: 0, ls, le, cp: 1, cm: 0, R, ps: 0, dep,
      cmOf() { return B.le > 0 ? B.ls - U - G - LC : B.ls + G; },
      stand(dur, kk, RC) { B.ev.push({ t0: B.t, t1: B.t + dur, mv: null, d: B.R.d, ls0: B.ls, ls1: B.ls, cp: B.cp, le: B.le, cm: B.cm, k: kk, R: B.R, RC: RC || B.R, ps: B.ps }); B.t += dur; },
      move(mv, to, V, A, RR, kk, RC) {
        const D = Math.abs(to - B.ls), d = to >= B.ls ? 1 : -1, tr = me.runT(D, V, A); RC = mv === 'T' ? RR : RC || RR;
        B.ev.push({ t0: B.t, t1: B.t + tr, mv, d, ls0: B.ls, ls1: to, D, V, A, cp: mv === 'T' ? 1 : 0, le: B.le, cm: B.cm, k: kk, R: RR, RC, ps: B.ps }); B.t += tr; B.ls = to; B.R = RR; if (mv === 'T') B.cm = B.cmOf();
      },
      // a stretch at a steady acceleration ac from the speed v0, dist cells on the way RR goes (the runs of a trunk line, 35_track_trunk.js:
      // its trains pass a joint at speed, so their runs are not from standstill to standstill). x: it comes in (1) or goes out (2) over a joint
      uni(dist, v0, ac, RR, x) {
        const d = RR.d, dur = ac ? (Math.sqrt(Math.max(0, v0 * v0 + 2 * ac * dist)) - v0) / ac : dist / v0, to = B.ls + d * dist;
        B.ev.push({ t0: B.t, t1: B.t + dur, mv: 'T', u: 1, d, ls0: B.ls, ls1: to, v0, ac, x: x || 0, cp: 1, le: B.le, cm: B.cm, k: -1, R: RR, RC: RR, ps: B.ps }); B.t += dur; B.ls = to; B.R = RR; B.cm = B.cmOf();
      },
      // nowhere: between two trains of a trunk line this one is on another piece
      gap(dur) { B.ev.push({ t0: B.t, t1: B.t + dur, mv: null, off: 1, d: B.R.d, ls0: B.ls, ls1: B.ls, cp: 1, le: B.le, cm: B.cm, k: -1, R: B.R, RC: B.R, ps: B.ps }); B.t += dur; },
      // a terminus: the passengers get out, the loco runs round (forward into the headshunt, back along Q past its train beyond the
      // throat, forward along P (a double line: through the crossover) onto the tail of its train), couples; the passengers get in
      runRound(e, kk) {
        const R0 = B.R, RC = { d: R0.d, y: e ? [R0.y[0], 'P'] : ['P', R0.y[1]] }, at = (y) => ({ d: e ? -1 : 1, y: e ? [B.R.y[0], y] : [y, B.R.y[1]] });
        B.stand(LN_DA, kk, RC); B.cp = 0;
        const s1 = e ? L - LN_UB - 4 : LN_UB + 4 + U, s2 = e ? L - far - LN_CL : far + LN_CL + U, s3 = e ? B.cm - G : B.cm + LC + G + U;
        B.move('L', s1, LN_VS, LN_AS, at('P'), kk, RC); B.stand(LN_PT, kk, RC);
        B.move('L', s2, LN_VS, LN_AS, at('Q'), kk, RC); B.stand(LN_PT, kk, RC);
        B.move('L', s3, LN_VS, LN_AS, at(dep), kk, RC);
        B.cp = 1; B.le = -B.le; B.stand(LN_CPL, kk); B.stand(RL_DW, kk);
      } };
    B.cm = B.cmOf(); return B;
  },
  // train j of line r at world clock S: { s (the loco's end at +s), v, a (signed: + towards s = L), d, k, left (s until it moves on), mv,
  // cp, le, cm (the coaches' −s end), R, RC, g (the phase) }
  // the plan of train j of line r at clock S: [the time within its period, its phases, the period, which round it is on]. The trains of
  // a line share one plan, P / m apart; each train of a trunk line has its own (tt.tr: one a way, 35_track_trunk.js)
  lt(r, j, S) { const tt = this.tt(r), o = tt.tr ? tt.tr[j] : null, P = o ? o.P : tt.P, u = S + (o ? o.ph : tt.ph + j * tt.P / tt.m); return [(u % P + P) % P, o ? o.ev : tt.ev, P, Math.floor(u / P)]; },
  lnAt(r, j, S) {
    const [t, E, P] = this.lt(r, j, S);
    let lo = 0, hi = E.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (E[m].t0 <= t) lo = m; else hi = m - 1; }
    const g = E[lo]; let s = g.ls0, v = 0, a = 0;
    if (g.u) { const u = t - g.t0; s = g.ls0 + g.d * (g.v0 * u + g.ac * u * u / 2); v = g.d * (g.v0 + g.ac * u); a = g.d * g.ac; }
    else if (g.mv) { const u = t - g.t0, [x, w] = this.runS(g.D, u, g.V, g.A); s = g.ls0 + g.d * x; v = g.d * w; a = g.d * this.runA(g.D, u, g.V, g.A); }
    const cm = g.cp && g.mv === 'T' ? (g.le > 0 ? s - RL_U - RL_GAP - LN_LC : s + RL_GAP) : g.cm;
    let left = 0; if (!g.mv) for (let i = lo, n = 0; n < E.length && E[i].mv !== 'T'; i = (i + 1) % E.length, n++) left = E[i].t1 - t + (i < lo ? P : 0);
    return { s, v, a, d: g.d, k: g.k, left, mv: g.mv, cp: g.cp, le: g.le, cm, R: g.R, RC: g.RC, g, t, off: g.off };   // (off: this train of a trunk line is on another piece now)
  },
  // the stretch [lo, hi] a train covers (the loco and the coaches, wherever each is)
  span(q) { const lo = Math.min(q.s - RL_U, q.cm), hi = Math.max(q.s, q.cm + LN_LC); return [lo, hi]; },
  // when a train with the plan E (of train 0 when none is given) covers point s of line r within its period: [[from, to], …] (the level crossings)
  lnOcc(r, s, E) {
    const tt = this.lnTT(r); E = E || tt.ev; const C = E.occ || (E.occ = new Map()), key = Math.round(s); if (C.has(key)) return C.get(key);
    const out = [], M = 6;
    for (const g of E) {
      if (g.off) continue;
      if (g.mv !== 'T') { const lo = Math.min(g.ls0 - RL_U, g.cm), hi = Math.max(g.ls0, g.cm + LN_LC); if (s >= lo - M && s <= hi + M) out.push([g.t0, g.t1]); continue; }
      // the loco's end is at [a, b] while the train covers s. A run over a joint (g.x): the plan holds the train only while that end
      // is on this piece, but its loco is in before it (going −s) and its tail is still here after it (the steady speed it passes at)
      const oh = g.le > 0 ? 0 : RL_LEN - RL_U, a = s - M - oh, b = s + M - oh + RL_LEN, xi = g.x & 1 ? RL_U + 2 * M : 0, xo = g.x & 2 ? RL_LEN + 2 * M : 0;
      const x0 = Math.min(g.ls0, g.ls1) - (g.d < 0 ? xo : xi), x1 = Math.max(g.ls0, g.ls1) + (g.d > 0 ? xo : xi), lo = Math.max(a, x0), hi = Math.min(b, x1); if (lo > hi) continue;
      const when = x => {
        const u = g.d * (x - g.ls0), D = Math.abs(g.ls1 - g.ls0);
        if (!g.u) return g.t0 + this.runTo(g.D, clamp(u, 0, g.D), g.V, g.A);
        if (u < 0) return g.t0 + u / g.v0; if (u > D) return g.t1 + (u - D) / (g.v0 + g.ac * (g.t1 - g.t0));
        return g.t0 + (g.ac ? (Math.sqrt(Math.max(0, g.v0 * g.v0 + 2 * g.ac * u)) - g.v0) / g.ac : u / g.v0);
      }, tA = when(lo), tB = when(hi);
      out.push([Math.min(tA, tB), Math.max(tA, tB)]);
    }
    out.sort((a, b) => a[0] - b[0]); const J = []; for (const w of out) { const l = J[J.length - 1]; if (l && w[0] <= l[1] + .01) l[1] = Math.max(l[1], w[1]); else J.push(w.slice()); }
    C.set(key, J); return J;
  },
  lnXstate(r, s, S) {
    const tt = this.lnTT(r); let on = false, k = 0, nx = 1e9;
    for (let j = 0; j < tt.m; j++) {
      const [t, E, P] = this.lt(r, j, S), mod = v => (v % P + P) % P;
      for (const [ta, tb] of this.lnOcc(r, s, E)) {
        const d1 = mod(ta - t), occ = mod(t - ta) <= tb - ta, d2 = mod(t - tb);
        if (!occ) nx = Math.min(nx, d1);
        if (occ) { on = true; k = 1; }
        else if (d1 < RL_CL) { on = true; k = Math.max(k, clamp((RL_CL - d1 - 4) / 4, 0, 1)); }
        else if (d2 < 4) k = Math.max(k, 1 - d2 / 4);
      }
    }
    return { on, k, t: nx };
  },
  // the side of the platform a train going d finds at station q (+: the +l side of the line)
  pside(r, q, d) { return q.two ? (this.main(r, d) > 0 ? 1 : -1) : q.side; },
  // the stops of train j within its period: [{ k, ta (it stands there from), td (it leaves at), d (the way it goes on), to (the next
  // stop; -1: on another piece of a trunk line) }]
  stops(r, j = 0) {
    const tt = r.ln ? this.lnTT(r) : this.tt(r), E = tt.tr ? tt.tr[j].ev : tt.ev, C = E || tt; if (C.stops) return C.stops; const S = [];
    if (r.ln) {
      const P = tt.tr ? tt.tr[j].P : tt.P; let cur = null;
      for (const g of E) { if (g.k < 0) { cur = null; continue; } if (cur && cur.k === g.k) { cur.td = g.t1; continue; } cur = { k: g.k, ta: g.t0, td: g.t1 }; S.push(cur); }
      if (S.length > 1 && S[0].k === S[S.length - 1].k && S[0].ta < .01) { const z = S.pop(); S[0].ta = z.ta - P; }   // (the stop at A runs over the end of the period)
      for (let i = 0; i < S.length; i++) { S[i].to = tt.tr && i + 1 === S.length ? -1 : S[(i + 1) % S.length].k; const td = ((S[i].td % P) + P) % P, g = E.find(g => g.mv === 'T' && g.t0 >= td - .01) || E.find(g => g.mv === 'T'); S[i].d = g ? g.d : 1; }
    } else {
      const ns = r.st.length; for (const g of tt.seg) S.push({ k: g.k, ta: g.t0 - RL_DW, td: g.t0, d: 1, to: (g.k + 1) % ns });
    }
    return C.stops = S;
  },
});
// ---- block signals (loops and lines alike) ----
// The fixed-block principle (Wikipedia "Signalling block system", "Automatic block signaling"): the way is cut into blocks, a signal at
// the entrance of each; a three-aspect signal shows red when its block is occupied, yellow when the block after it is, green otherwise.
// A starting signal (at a terminus throat or at the far end of a platform) stays red until the train standing behind it is due to
// leave (LN_SGO s), so a train never runs past a red one: the timetable spaces the trains (Rail.lnTT), the signals only show it.
Object.assign(Rail, {
  // the signals of r: [{ s, d (the way it faces the trains: +1 towards s = L), a, b (its block), n (the next signal's index or -1),
  // st (a starting signal), l (lateral offset: beside the track the trains of d run on, on their running side) }]
  sigs(r) {
    if (r.sig) return r.sig; const out = r.sig = []; if (!r.sg) return out;
    const L = (r.n - 1) * RD_STEP, h = r.h || 1, PL = RL_LEN / 2 + 24;   // (a train stands with its head RL_LEN / 2 past the middle of the platform)
    for (const d of r.ln ? [1, -1] : [1]) {
      const B = [], o = -d * h * (Math.abs(this.main(r, d)) + RL_W + 3);
      if (r.ln) { const y = r.yd[d > 0 ? 0 : 1] ? 1 : 0; B.push({ s: d > 0 ? r.yd[0] : L - r.yd[1], st: y, y }); }   // (the throat of a yard: a starting signal; the joint of a trunk line: a block signal)
      for (const q of r.st) if (!q.term) B.push({ s: r.ln ? q.i * RD_STEP + d * PL : ((q.i * RD_STEP + PL) % L + L) % L, st: 1 });
      B.sort((x, y) => d * (x.s - y.s)); const end = r.ln ? (d > 0 ? L - r.yd[1] : r.yd[0]) : null, F = [];
      for (let k = 0; k < B.length; k++) {
        const a = B[k].s, b = k + 1 < B.length ? B[k + 1].s : r.ln ? end : B[0].s + L, D = Math.abs(b - a), n = Math.max(1, Math.round(D / LN_BL)); F.push(B[k]);
        for (let i = 1; i < n; i++) F.push({ s: r.ln ? a + (b - a) * i / n : (a + (b - a) * i / n) % L, st: 0 });
      }
      const i0 = out.length;   // (a loop's block over s = 0 runs on past L)
      F.forEach((g, k) => { let nx = k + 1 < F.length ? F[k + 1].s : r.ln ? end : F[0].s; if (!r.ln && nx <= g.s) nx += L; out.push({ s: g.s, d, a: g.s, b: nx, n: k + 1 < F.length ? i0 + k + 1 : r.ln ? -1 : i0, st: g.st, y: g.y || 0, l: r.ln ? o : -h * (RL_W + 3) }); });
    }
    return out;
  },
  // does a train of r run on the stretch from a to b going d (a line's double track: on the track of d) at clock S
  occ(r, a, b, d, S) {
    const tt = this.tt(r), L = tt.L, lo = Math.min(a, b), hi = Math.max(a, b);
    for (let j = 0; j < tt.m; j++) {
      const q = this.at(r, j, S); if (!q || q.off) continue;
      if (r.ln) { if (r.tk === 2 && q.R.d !== d && q.RC.d !== d) continue; const [x, y] = this.span(q); if (y >= lo && x <= hi) return true; continue; }
      const x = q.s - RL_LEN, y = q.s; for (const k of [-L, 0, L]) if (y + k >= lo && x + k <= hi) return true;
    }
    return false;
  },
  // the aspect of signal g at clock S: 0 red, 1 yellow, 2 green
  aspect(r, g, S) {
    if (this.occ(r, g.a, g.b, g.d, S)) return 0;
    if (g.st) {   // a train standing behind a starting signal: red until it is due to leave
      const tt = this.tt(r), L = tt.L;
      for (let j = 0; j < tt.m; j++) {
        const q = this.at(r, j, S); if (!q || q.off || (r.ln ? q.mv === 'T' : q.k < 0) || q.left <= LN_SGO) continue;
        if (r.ln && r.tk === 2 && !g.y && q.R.d !== g.d) continue;   // (the other track of a double line; a yard has one train)
        let u; if (r.ln) { const [x, y] = this.span(q); u = g.d > 0 ? g.s - y : x - g.s; } else u = ((g.s - q.s) % L + L) % L;
        if (u >= -2 && u < 400) return 0;
      }
    }
    const G = this.sigs(r)[g.n]; return G && this.occ(r, G.a, G.b, G.d, S) ? 1 : 2;
  },
});
const LN_L0 = [0];
Object.assign(Rail, {
  // ---- the grade line of an open line (Rail.pre0 for loops): the land smoothed, within the grade, the yards and platforms held level ----
  pre0L(T, r) {
    const q0 = T.q, w0 = WL; T.q = 0;
    const n = r.n, m = n - 1, s = RD_CLS[7].sl * RD_STEP, px = r.px, pz = r.pz, g = new Float32Array(n), gn = new Float32Array(n), wl = new Float32Array(n), wet = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const h = T.nat(px[i], pz[i]); gn[i] = h; wl[i] = WL; g[i] = Math.max(WL + 3, h); wet[i] = h < WL - 1 ? 1 : 0; }
    const at = i => clamp(i, 0, m); let hy = g.slice();
    for (let it = 0; it < 3; it++) { const c = hy.slice(), W = RL_SM; let acc = 0; for (let j = -W; j <= W; j++) acc += c[at(j)]; for (let i = 0; i < n; i++) { hy[i] = acc / (2 * W + 1); acc += c[at(i + W + 1)] - c[at(i - W)]; } }
    for (let i = 0; i < n; i++) if (wet[i]) hy[i] = Math.max(hy[i], wl[i] + 7);
    for (let rep = 0; rep < 2; rep++) {
      for (let i = 1; i < n; i++) if (hy[i] > hy[i - 1] + s) hy[i] = hy[i - 1] + s;
      for (let i = m - 1; i >= 0; i--) if (hy[i] > hy[i + 1] + s) hy[i] = hy[i + 1] + s;
      for (let i = 0; i < n; i++) if (wet[i]) hy[i] = Math.max(hy[i], wl[i] + 7);
      for (let i = 1; i < n; i++) if (hy[i] < hy[i - 1] - s) hy[i] = hy[i - 1] - s;
      for (let i = m - 1; i >= 0; i--) if (hy[i] < hy[i + 1] - s) hy[i] = hy[i + 1] - s;
    }
    // held (Rail.passes): a yard level all along at its town's height, the platforms between at theirs, the settlements the line passes
    // through level with it
    const H = this.passes(T, r);
    Seaway.lift(T, r, hy, wet, wl, H);   // over a sea lane the line is held high enough for its ships (38_seaway.js)
    T.q = q0; WL = w0; if (r.p0) return r.p0;   // (made meanwhile by a harbour that asked the lanes of this line: that line stands, Rail.pre0)
    Span.hold({ n, hy, closed: false }, H, s, SP_TOL);
    r.p0 = hy; r.H0 = H; r.gn = gn; r.wl = wl; r.g0 = g; r.wet = wet;
    return hy;
  },
  // ---- what a cell of a line is made of (Rail.surf for loops) ----
  onTie(r, l, t) { if (((t % 3) + 3) % 3 >= 1.2) return false; for (const c of this.lanes(r, t)) if (Math.abs(l - c) <= RL_RAIL + 1.6) return true; return false; },
  onRail(r, l, t) { for (const c of this.lanes(r, t)) if (Math.abs(Math.abs(l - c) - RL_RAIL) < .5) return true; return false; },
  // across from the outer track of station q on the side of l, if that side has a platform: else -1
  pAcross(q, l) { const sd = l > 0 ? 1 : -1; return sd === q.side || q.two ? Math.abs(l) - q.off : -1; },
  surfL(r, l, t) {
    const q = this.station(r, t);
    if (q) { const a = this.pAcross(q, l); const e = this.edge(r, t); if (a >= e && a <= RL_PW[1]) return a < e + 1 ? 3 : 2; if (q.hall && (l > 0 ? 1 : -1) === q.side && a > RL_PW[1]) return 2; }
    if (this.onTie(r, l, t)) return 1;
    return Math.abs(l) <= this.lmax(r, t) + RL_W - 1 ? 0 : 4;
  },
  // the cells over the bed of a line: the rails of every track (the points too), the buffer stops, the platforms with their roofs
  drawL(L, P, r, l, t, x, z, h, put) {
    if (this.onRail(r, l, t)) put(x, h, z, P.rail);
    const Lr = (r.n - 1) * RD_STEP, ue = Math.min(t, Lr - t);
    if (ue <= LN_UB && ue >= LN_UB - 3 && Math.abs(l) <= RL_RAIL + 2.5 && r.yd[t < Lr / 2 ? 0 : 1]) { for (let y = h; y < h + 5; y++) put(x, y, z, y === h + 3 ? P.bufw : P.buf); return; }   // the buffer stop
    const q = this.station(r, t); if (!q) return; const a = this.pAcross(q, l), e0 = this.edge(r, t); if (a < e0) return;
    const u = t - q.i * RD_STEP;
    if (a > RL_PW[1]) { if (q.hall && (l > 0 ? 1 : -1) === q.side) this.hall(L, P, x, z, h, u - q.hu, a, q, put); return; }
    for (let y = h; y < h + RL_PH - 1; y++) put(x, y, z, P.plat);
    put(x, h + RL_PH - 1, z, a < e0 + 1 ? P.edge : P.plat);
    const y0 = h + RL_PH, ru = Math.abs(u) < 150;
    if (ru && Math.abs(a - 17) < .5 && ((u % 24) + 24) % 24 < 1) for (let y = y0; y < y0 + 17; y++) put(x, y, z, P.post);
    if (ru && a >= e0 + 2) { put(x, y0 + 17, z, P.roof); if (a > RL_PW[1] - 1) put(x, y0 + 16, z, P.roof); }
    if (ru && Math.abs(a - 19) < .5 && ((u % 24) + 24) % 24 >= 8 && ((u % 24) + 24) % 24 < 16) { put(x, y0, z, P.bench); put(x, y0 + 1, z, P.bench); }
    if (Math.abs(a - 15) < .5 && Math.abs(Math.abs(u) - 190) < .5) { for (let y = y0; y < y0 + 15; y++) put(x, y, z, P.post); put(x, y0 + 15, z, P.glow); }
    if (Math.abs(u) < 7 && Math.abs(a - 17) < .5) for (let y = y0 + 11; y < y0 + 15; y++) put(x, y, z, P.sign);
  },
});

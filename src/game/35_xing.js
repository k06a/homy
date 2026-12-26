// ---------- interchanges, junctions and ramp plans of the road network ----------
// Pure functions of the road and railway lines (35_roads.js, 35_track.js): Xing resolves crossing
// heights, islands and grade-separated ramps; Xplan scores and lays out interchange geometries.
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
    if (L.length > 1 && !A.rail !== !B.rail) Rail.chain(this, T, L);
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
  // the heights road R can have at index i: within its slope of every point of it that is held before a railway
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
      // (a crossing of a track that a road makes as the greater road of its corridor does, Rail.junc j.sg, holds the track at its own height)
      if (j.sg && !(j.A.rail || j.B.rail)) {   // two roads of one corridor (Xplan): the greater keeps its own profile, the lesser meets it at the height the greater has there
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
  // the points of road r where another road is on its surface at its level (Span.span): a level junction, and the two roads
  // of a corridor whichever of them asks (the greater has no hold there: holds)
  meets(T, N, r) {
    const M = [];
    for (const o of Rail.cand(T, r.x0, r.z0, r.x1, r.z1, Roads.cand(T, N, r.x0, r.z0, r.x1, r.z1, []))) for (const j of this.pair(T, N, r, o)) if (!j.far && (j.sg || j.up < 0)) M.push(j.A === r ? j.iA : j.iB);
    return M;
  },
  // the hold of junction j on road r (geometry only, no profiles: the junctions of the railways ask for it, see jpin)
  hk(r, j) {
    // (wo: the half width of the other road; of a railway the bed it has at the crossing, Rail.bedW)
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
// (GENV.gw) a level junction of two roads close to tracks lies where the road that crosses them still comes to them: on the level (Rail.meet)
// or a storey over or under them (Rail.past), as the lower road of a grade separation does. Before it the junction lay as the land lies
const XP_PAST_GW = 149;
const XP_LINK = 240, XP_CLR = 20, XP_RMIN = 104, XP_RDIAG = 56;
const Xplan = {
  // the crossings of a pair (in the order of their keys), each once: { A, B, x, z, iA, iB, key }
  xs(T, N, A, B) {
    if (A.key > B.key) { const t = A; A = B; B = t; }
    const M = N.xs || (N.xs = new Map()), k = A.key + '|' + B.key; let L = M.get(k); if (L) return L;
    L = []; M.set(k, L); const o = []; Roads.cross(A, B, o);
    // (two roads that cross twice within 160 cells make one junction of it; a road and a railway use XS_RAIL)
    const D = !A.rail !== !B.rail ? XS_RAIL : 160;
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
    // two roads far apart in height where their lines cross, each by its free profile (Span.base), pass each other with no junction
    // { up (0 A, 1 B), yA, yB, tn: the lower one is in its tunnel there, no deck is needed over it }
    let far = null;
    if (!ringJ && pA == null && pB == null) {
      const bA = Span.base(T, A), bB = Span.base(T, B), at = (h, i) => { const a = Math.max(0, Math.min(h.length - 2, Math.floor(i))), f = i - a; return h[a] * (1 - f) + h[a + 1] * f; }, hA = at(bA.hy, iA), hB = at(bB.hy, iB);
      const lo = hA > hB ? bB : bA, il = hA > hB ? iB : iA, tn = at(lo.gn, il) - Math.min(hA, hB) > TN_DEEP, d = Math.abs(hA - hB);
      if (d > XG_CLR + XP_FAR || tn && d >= XG_CLR) far = { up: hA > hB ? 0 : 1, yA: hA, yB: hB, tn };
    }
    const tri = same && !!A.fk && !!B.fk && [0, 1].some(e => A.fk[e] && (e ? iA > A.n - 4 : iA < 3) && [0, 1].some(q => B.fk[q] && B.fk[q].r === A.fk[e].r && (q ? iB > B.n - 4 : iB < 3)));
    const sib = !far && (same && (sn < .6 || fork) || tri);
    // what each road can reach here from the grounds of its two places (Xing.cone), for Xplan.reach
    let kA = null, kB = null; if (!far && !sib) { const sm = Math.max(.42, sn), cs = Math.sqrt(Math.max(0, 1 - sn * sn)), wA = RD_CLS[cA].w, wB = RD_CLS[cB].w; kA = X.cone(A, iA, (wB + wA * cs + 6) / sm / RD_STEP); kB = X.cone(B, iB, (wA + wB * cs + 6) / sm / RD_STEP); }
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
  // junction j of crossing b brought inside what its two roads can reach from the grounds of their places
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
      let y = yU != null ? yU : pA != null ? pA : pB != null ? pB : rch(nB, rch(nA, yg));
      if (T.gw >= XP_PAST_GW && yU == null && pA == null && pB == null && !ringJ) {   // tracks close by that one of the two crosses (XP_PAST_GW)
        const k = (R, w) => ty === XG.ROUND ? (Math.max(RD_CLS[cA].w, RD_CLS[cB].w) + 44) / RD_STEP : (w + RD_CLS[R.cls].w * Math.sqrt(Math.max(0, 1 - sn * sn)) + 6) / Math.max(.42, sn) / RD_STEP;
        const ka = k(A, RD_CLS[cB].w), kb = k(B, RD_CLS[cA].w), [al, ah] = Rail.meet(Xing, T, A, iA, ka, y, 1), [bl, bh] = Rail.meet(Xing, T, B, iB, kb, y, 1);
        const lo = Math.max(al, bl), hi = Math.min(ah, bh), off = (l, h) => y < l - 1.75 || y > h + 1.75;   // (a cell or two the road takes by itself, Rail.junc)
        // both cross a track that climbs between them: the junction lies midway, a cell off each at most
        const y1 = lo > hi + 2 || !off(al, ah) && !off(bl, bh) ? y : lo > hi ? (lo + hi) / 2 : clamp(y, lo, hi);
        const u = Rail.past(Xing, T, A, iA, ka, y1), v = Rail.past(Xing, T, B, iB, kb, u);
        // (rl: who of the two asked for it, 1 A, 2 B. In a corridor the junction holds both when the lesser asked: the greater road's own profile
        // knows nothing of the tracks of the lesser. When the greater asked, its own profile comes to its tracks already)
        j.rl = v === y ? 0 : (off(al, ah) || u !== y1 ? 1 : 0) | (off(bl, bh) || v !== u ? 2 : 0); if (j.rl) y = Math.max(wet ? wlx + 7 : wlx + 3, rch(nB, rch(nA, v)));
      }
      j.yA = j.yB = y;
      if (ty === XG.ROUND) { j.rr = Math.max(RD_CLS[cA].w, RD_CLS[cB].w) + 18; j.isl.push({ x, z, ri: j.rr - 8, rr: j.rr, y }); }
      return j;
    }
    if (up == null) up = this.side(T, b);
    if (up == null) up = A.ring ? 0 : B.ring ? 1 : pA != null || nA && !nB ? 1 : pB != null || nB && !nA ? 0 : rel > 4 ? (fA > fB ? 0 : 1) : cA !== cB ? (cA > cB ? 0 : 1) : 0;
    const fLo = up ? fA : fB, pLo = up ? pA : pB, pUp = up ? pB : pA, wmin = wet ? wlx + 7 : wlx + 3;
    let yLo = pLo != null ? pLo : Math.max(wmin, rch(up ? nA : nB, clamp(fLo, yg - XG_CLR, yg))), yUp = pUp != null && !(up ? B : A).ring ? Math.max(pUp, yLo + XG_CLR) : yLo + XG_CLR;
    // a railway that crosses the lower road under the deck or a few points beyond it: the lower road takes the level it can meet the track from
    if (pLo == null && yU == null && !ringJ) {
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
            const gu = Rail.gap(T), ov = Math.abs(yr + gu - y), un = Math.abs(yr - XG_CLR - y), lv = Rail.level(Xing, T, L, iL, R, Xing.near(R, o[q + 1], o[q + 2])) ? Math.abs(yr - y) : 1e9, m = Math.min(ov, un, lv);
            c[up] += Math.max(0, m - Math.max(0, d - 3) * s - Rail.slack(T, L, iL, m === lv ? y - yr : ov < un ? y - gu - yr : y + XG_CLR - yr)); }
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
    if (P.sib) { const g = this.great(P.A, P.B); if (!(best.j.rl & (g === P.A ? 2 : 1))) best.j.sg = g; }
    nd.J.set(P.c.key, best.j); nd.P = best.j;
    // the other crossings of the node: no ramps; one alongside the primary road passes under (over) the same structure
    // the corridors first, the greater ones before the lesser: what they are does not depend on the other crossings, and the others ask what they hold
    const tol = SP_TOL;
    for (let q = 1; q < L.length; q++) if (L[q].sib) { const b = L[q], g = this.great(b.A, b.B), l = g === b.A ? b.B : b.A;
      const hg = this.held(T, nd, g, g === b.A ? b.iA : b.iB, 2, 1), hl = this.held(T, nd, l, l === b.A ? b.iA : b.iB, 2);
      if (hg && hl && (hg.lo > hl.hi + tol || hl.lo > hg.hi + tol)) continue;
      const j = this.lev(T, b, XG.CROSS); if (!(j.rl & (g === b.A ? 2 : 1))) j.sg = g; nd.J.set(b.c.key, j); }
    for (let q = 1; q < L.length; q++) {
      const b = L[q], pj = best.j; let j = null; if (b.sib && nd.J.has(b.c.key)) continue;
      const sh = b.A === pj.A || b.A === pj.B ? b.A : b.B === pj.A || b.B === pj.B ? b.B : null;   // the road shared with the primary crossing
      if (sh && pj.up >= 0) {
        const o = sh === b.A ? b.B : b.A, po = sh === pj.A ? pj.B : pj.A, [ox, oz] = X.tan(o, sh === b.A ? b.iB : b.iA), [px, pz] = X.tan(po, sh === pj.A ? pj.iB : pj.iA);
        const shUp = (sh === pj.A) === (pj.up === 0), ySh = sh === pj.A ? pj.yA : pj.yB;
        if (Math.abs(ox * px + oz * pz) > .85 || Math.hypot(b.x - pj.x, b.z - pj.z) < 120) j = this.lev(T, b, XG.FLY, shUp ? (sh === b.A ? 0 : 1) : (sh === b.A ? 1 : 0), shUp ? ySh : null);   // alongside: the same deck
      }
      if (!j) { const cd = this.cands(b), t = cd[0] === XG.CROSS || cd[0] === XG.ROUND ? cd[0] : XG.FLY; j = this.fit(T, nd, b, this.lev(T, b, t)); }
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
      if (b.pA != null && b.pB != null) return j;   // (both in the streets of a settlement: its own ground decides, before any window)
      const lo = Math.max(a.lo, c.lo, wmin), hi = Math.min(a.hi, c.hi); if (lo <= hi + SP_TOL) { const y = clamp(j.yA, lo, Math.max(lo, hi)); if (y === j.yA) return j; return this.lev(T, b, j.ty, null, y); }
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
      for (let i = 2; i + 2 < V.length && !bad; i += 2) {
        const ax = V[i - 2], az = V[i - 1], bx = V[i], bz = V[i + 1], cx = V[i + 2], cz = V[i + 3];
        const ab = Math.hypot(bx - ax, bz - az), bc = Math.hypot(cx - bx, cz - bz), ac = Math.hypot(cx - ax, cz - az);
        const cr = Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax));
        if (ab < 3 || bc < 3) continue;
        const rad = ab * bc * ac / (2 * cr + 1e-9);
        if (rad < Rm) bad = 'curve ' + Math.round(rad) + ' at ' + (i >> 1) + '/' + (V.length >> 1);
      }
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
            if (dy >= (O.cls === 1 ? XP_CLR - 4 : O.rail && y > yo ? Math.max(XP_CLR, Rail.gap(T) - 1) : XP_CLR) && cs < .85) { brg += 8; continue; }   // over (under) it (a track: a car and a half under the deck is enough)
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

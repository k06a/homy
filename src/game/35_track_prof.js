// ---------- railway grade profiles, junctions, track voxel drawing and timetables ----------
// Extends Rail (35_track.js) with grade-line smoothing, level crossings and bridges, voxel
// ballast/sleeper/station-hall rasterisation, and periodic train movement timetables.
const TrackProf = {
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
    Span.hold({ n, hy, closed: true }, H, s, SP_TOL); hy[m] = hy[0];
    r.p0 = hy; r.H0 = H; r.gn = gn; r.wl = wl; r.g0 = g; r.wet = wet;
    return hy;
  },
  // ... and where another loop crosses it, one of the two goes over the other (Rail.junc decides from both grade lines above)
  pre(T, r) {
    if (r.pre) return r.pre; if (r._c) { this._re = (this._re || 0) + 1; return r._c; }   // (asked again while its control points are found: the line so far)
    const p0 = this.pre0(T, r), N = T._rn || Roads.init(T), H = r.H0.slice();
    for (const o of this.cand(T, r.x0, r.z0, r.x1, r.z1, [])) if (o !== r) for (const j of Xing.pair(T, N, r, o)) { const me = j.A === r, c = me ? j.iA : j.iB, y = me ? j.yA : j.yB; if (Math.abs(y - this.yat(T, r, c, 1)) > .05) H.push({ c, y, k: 2, kb: 0, j: { up: -1 } }); }
    const line = E => { const A = E ? H.concat(E) : H; if (A.length === r.H0.length) return p0; const hy = p0.slice(); Span.hold({ n: r.n, hy, closed: !r.ln }, A, RD_CLS[7].sl * RD_STEP, SP_TOL); if (!r.ln) hy[r.n - 1] = hy[0]; return hy; };
    r.HP = H.slice(r.H0.length);   // (the holds two tracks left each other: Rail.slack counts them for a road)
    { r._c = line(); try { for (const h of this.ctl(T, N, r, line, r.HP)) H.push(h); } finally { r._c = null; } r.HP = H.slice(r.H0.length); }   // (and the roads that cannot come to it, 35_track_route.js)
    return r.pre = line();
  },
  // ---- level 4: the heights of a loop ----
  // The grade line is the land smoothed over a long window (about 170 cells each way), within the grade of the class: the track does
  // not climb every hill nor dive into every dip. Where it runs far above the land it is a bridge (a viaduct), where far below a tunnel
  // (Rail.tun), less is an embankment or a cutting. Then the holds: platforms at their town's level, junctions at theirs.
  prof(T, N, r) {
    if (r.hy) return r;
    const pre = this.pre(T, r), n = r.n, m = n - 1, s = RD_CLS[7].sl * RD_STEP, g = r.g0, wet = r.wet, br = new Uint8Array(n), tn = new Uint8Array(n), hy = pre.slice();
    r.hy = hy; r.br = br; r.rtun = tn;
    const H = r.H0.slice();
    const XH = Xing.holds(T, N, r); for (const h of XH) H.push(h);
    // a junction that takes the track at its grade line holds it there without a flat piece (the road is the one that levels out)
    Span.hold(r, H.map(h => Math.abs(h.y - this.yat(T, r, h.c)) < .05 ? Object.assign({}, h, { k: 0 }) : h), s, SP_TOL); if (!r.ln) hy[m] = hy[0];
    const near = i => { if (r.ln && this.yard(r, i * RD_STEP) >= 0) return true; for (const q of r.st) if (this.dI(r, i, q.i) <= RL_PL + 2) return true; for (const h of XH) if (this.dI(r, i, h.c) <= h.k + 2) return true; return false; };
    for (let i = 0; i < m; i++) { if (near(i)) continue; if (wet[i] || hy[i] - g[i] > SP_BRH && !Span.emb(H, i, n, true)) br[i] = 1; else if (g[i] - hy[i] > this.tun(T)) tn[i] = 1; }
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
  // every other crossing of the loop within RL_XR points is a hold at the line's height too, and each of two may take only half of the grade between them;
  // for a road (post) the room is measured from the line the tracks have settled between themselves (Rail.pre)
  slack(T, R, i, dir, post) {
    this.pre0(T, R); const Z = post ? 0 : 1, s = RD_CLS[7].sl * RD_STEP, y = this.yat(T, R, i, Z); let lo = -1e9, hi = 1e9;
    for (const h of Z ? R.H0 : R.H0.concat(R.HP)) { const d = this.dI(R, i, h.c); const m = Math.max(0, d - h.k) * s; lo = Math.max(lo, h.y - m); hi = Math.min(hi, h.y + m); }
    {   // the other crossings of the loop close by keep the track at its line: each of two may take half the grade between them
      const N = T._rn, ii = this.wrap(R, Math.round(i)), x = R.px[ii], z = R.pz[ii], E = RL_XR * RD_STEP;
      for (const o of Roads.cand(T, N, x - E, z - E, x + E, z + E, [])) if (!o.rail) for (const c of Xplan.xs(T, N, R, o)) {
        const ir = c.A === R ? c.iA : c.iB; const d = this.dI(R, i, ir); if (d < .5 || d > RL_XR) continue;
        const m = Math.max(0, d - 8) * s / 2, yo = this.yat(T, R, ir, Z); lo = Math.max(lo, yo - m); hi = Math.min(hi, yo + m);
      }
    }
    if (y < lo - .05 || y > hi + .05) return 0;
    return Math.max(0, Math.min(1e3, dir > 0 ? hi - y : y - lo));
  },
  // the heights a hold with a flat piece of k points each way may take at point i of R, between what cannot move (its platforms, its joints, the
  // settlements it passes; the crossings close by follow a track and do not count): [lo, hi], asked at both ends of the flat. A line that
  // comes down to its station at the full grade has no room for a flat piece at the height it has there, only lower
  // plan: 1 — asked while a line is still being laid (Rail.xhold, xcount, xrail): the holds of the land and the towns alone. The sea lanes
  // hold a line too, but a lane is known only once its harbour is, and a harbour asks for the plans of the ways around it (Port.planned):
  // a plan that asked for the lanes would close the circle and read a harbour half made (docs/ARCHITECTURE.md, the layers)
  room(T, R, i, k, plan) {
    let H; if (plan && !R.ln && T.gw >= RL_PLAN_GW) { H = R.Hp; if (!H) { const q0 = T.q, w0 = WL; T.q = 0; H = R.Hp = this.passes(T, R); T.q = q0; WL = w0; } } else { this.pre0(T, R); H = R.H0; }
    const s = RD_CLS[7].sl * RD_STEP; let lo = -1e9, hi = 1e9;
    for (const e of [i - k, i + k]) for (const h of H) { const m = Math.max(0, this.dI(R, R.ln ? clamp(e, 0, R.n - 1) : e, h.c) - h.k) * s; lo = Math.max(lo, h.y - m); hi = Math.min(hi, h.y + m); }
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
    const ta = X.tan(A, iA), tb = X.tan(B, iB), sn = Math.abs(ta[0] * tb[1] - ta[1] * tb[0]), y0n = T.nat(x, z), yp = Span.gnd(T, x, z), wet = y0n < WL - 1, yg = wet ? WL + 7 : Math.max(WL + 3, y0n), lo = wet ? WL + 7 : WL + 3;
    const rA = !!A.rail, R = rA ? A : B, O = rA ? B : A, iR = rA ? iA : iB, iO = rA ? iB : iA;
    // what holds the road is asked whole, Xing.band: its towns at any distance, a greater road alongside, its junctions
    const k0 = O.rail ? 0 : (RD_CLS[O.ring ? 3 : O.cls].w + RL_W + 12) / Math.max(.42, sn) / RD_STEP;
    const pO = O.rail ? null : X.pin(O, iO), yR = this.yat(T, R, iR, O.rail), fO = O.rail ? this.yat(T, O, iO, 1) : pO != null ? pO : X.free(T, O, iO);
    const nJ = O.rail ? null : pO == null ? X.band(T, O, iO, k0) : null;   // an interchange on the road close by holds it at its level
    const rch = (n, y) => !n ? y : n.lo != null ? clamp(y, n.lo, n.hi) : clamp(y, n.y - n.d * n.s, n.y + n.d * n.s), rO = y => rch(nJ, y);
    // (level with the track the road lies flat over the bed only, Xing.hk: a shorter flat than under or on a deck, so it comes nearer)
    const nL = nJ ? X.band(T, O, iO, (RD_CLS[7].w + RD_CLS[O.cls].w * Math.sqrt(Math.max(0, 1 - sn * sn)) + 6) / Math.max(.42, sn) / RD_STEP) : null, rL = y => rch(nL, y);
    const j = { x, z, A, B, iA, iB, ta, tb, sn, ty: XG.CROSS, st: '', up: -1, yA: 0, yB: 0, rr: 0, isl: [], rmp: null, key: A.key + '|' + B.key + '@' + Math.round(x) + ',' + Math.round(z), lc: 0 };
    if (!O.rail) j.wb = this.bedW(R, iR, O, sn);
    const RS = O.rail ? 0 : this.gap(T, this.rise(T, R, iR, RD_CLS[O.ring ? 3 : O.cls].w, sn));   // (from the track up to a road over it)
    const set = (yr, yo) => { if (rA) { j.yA = yr; j.yB = yo; } else { j.yA = yo; j.yB = yr; } };
    // a road that runs in one corridor with a greater road of its settlement (Span.sib) crosses the track as that
    // one does, at its heights: decided one by one, the two of a corridor went one over the track and one under it, a storey apart side by side
    if (!O.rail && !O.ring && O.cls <= 4) {
      const N = T._rn, [ox, oz] = X.tan(O, iO), w = RD_CLS[O.cls].w;
      for (const C of Roads.cand(T, N, x - 120, z - 120, x + 120, z + 120, [])) {
        if (C === O || C.rail || C.cls > 4 || !(C.ring || C.cls > O.cls || C.cls === O.cls && C.key < O.key) || !(O.a && (O.a === C.a || O.a === C.b) || O.b && (O.b === C.a || O.b === C.b))) continue;
        const f = X.near(C, x, z), [cx, cz] = X.pt(C, f), [tx, tz] = X.tan(C, f); if (Math.hypot(cx - x, cz - z) >= w + RD_CLS[C.ring ? 3 : C.cls].w + 6 || Math.abs(ox * tx + oz * tz) < .9) continue;
        for (const g of X.pair(T, N, C, R)) if (Math.hypot(g.x - x, g.z - z) < 160 && g.ty !== XG.CROSS) {
          // the road takes the greater road's height and its side, the track keeps its own line where that leaves the room
          const gy = g.A === C ? g.yA : g.yB, gr0 = g.A === C ? g.yB : g.yA, gr = gr0 > gy ? Math.max(yR, gy + XG_CLR) : Math.min(yR, gy - RS); set(gr, gy); j.ty = g.ty; j.up = g.up < 0 ? -1 : (g.A === C) === (g.up === 0) ? (rA ? 1 : 0) : (rA ? 0 : 1); j.sg = C; return j; }
      }
    }
    // no level crossing where a train stands at a platform: there the road goes over the track
    const inY = this.yard(R, iR * RD_STEP) >= 0, atSt = R.st && R.st.some(q => this.dI(R, iR, q.i) <= RL_NOX) || inY;   // (nor in the yard of a terminus, ever)
    const big0 = O.rail || O.ring || O.cls >= 3 || wet || sn < .3 || atSt || R.tk === 2, big = big0 || this.twin(X, T, R, O, iR, iO, sn); if (big && !big0) j.tw = 1;   // (a double line crosses no road on the level. j.tw: a bridge for its neighbour's sake alone, Rail.chain)
    // to a road that cannot move the track comes by its slack only; what is left, a cell at most, is the road's kerb
    const pin = () => { const q = this.slack(T, R, iR, pO - yR, 1), y = yR + clamp(pO - yR, -q, q); return Math.abs(pO - y) <= 1 ? y : pO; };
    if (!big && Math.abs(yR - fO) <= 14 && Math.abs(pO != null ? pO - yR : rL(yR) - yR) <= 2) {   // a level crossing: the track and the road at one height
      const d = rL(yR) - yR, sl = pO == null ? this.slack(T, R, iR, d, 1) : 0, y = pO != null ? pin() : yR + clamp(d, -sl, sl); set(y, pO != null ? pO : y); j.lc = 1;   // (towards the height the road reaches, as far as the track's slack lets it come)
      return j;
    }
    // a bridge: the road over the track (motorways, rings, a road high above, a track on the ground), or the track over the road
    let yr = yR, yo, up;   // up: the track is the upper one
    if (O.rail) {   // two loops: the same one goes over at every crossing of the pair, the one that runs higher there on the whole
      const o = [], A0 = R.key < O.key ? R : O, B0 = A0 === R ? O : R; let d = 0; Roads.cross(A0, B0, o);
      for (let q = 0; q < o.length; q += 3) d += this.yat(T, R, X.near(R, o[q + 1], o[q + 2]), 1) - this.yat(T, O, X.near(O, o[q + 1], o[q + 2]), 1);
      up = d > 0 || d === 0 && R.key > O.key; const RT = this.gap(T, up ? this.rise(T, O, iO, RL_W, sn, 1) : this.rise(T, R, iR, RL_W, sn, 1)), D = Math.max(0, up ? fO + RT - yR : yR + RT - fO), sR = this.slack(T, R, iR, up ? 1 : -1), sO = this.slack(T, O, iO, up ? -1 : 1), a0 = D * sR / (sR + sO + 1e-6);   // shared by the free room of each
      yr = yR + (up ? a0 : -a0); yo = fO + (up ? a0 - D : D - a0);
      // where the two have less room together than a storey, the roads close by (they follow a track) no longer count, only what cannot move (Rail.room)
      if (sR + sO < D) {
        const [l1, h1] = this.room(T, R, iR, 2), [l2, h2] = this.room(T, O, iO, 2), bR = l1 <= h1 ? clamp(yR, l1, h1) : yR, bO = l2 <= h2 ? clamp(fO, l2, h2) : fO;
        const D2 = Math.max(0, up ? bO + RT - bR : bR + RT - bO), qR = Math.max(0, up ? h1 - bR : bR - l1), qO = Math.max(0, up ? bO - l2 : h2 - bO), a = qR + qO > 1e-3 ? D2 * qR / (qR + qO) : D2 / 2;
        yr = bR + (up ? a : -a); yo = bO + (up ? a - D2 : D2 - a);
      } }
    else if (pO != null) { if (Math.abs(pO + XG_CLR - yR) < Math.abs(pO - RS - yR) || pO - RS < lo) { up = 1; yr = Math.max(yR, pO + XG_CLR); } else { up = 0; yr = Math.min(yR, pO - RS); } yo = pO;
      // the track cannot leave its band: the road crosses it level whenever the level is nearer than the storey
      if (Math.abs(yr - yR) > this.slack(T, R, iR, yr - yR, 1) + 2 && Math.abs(pO - yR) <= Math.max(2, Math.abs(yr - yR) - .01) && !inY) { set(pin(), pO); j.lc = 1; return j; } }
    else {
      up = !big && fO < yR - XG_CLR / 2 && yR - XG_CLR >= lo ? 1 : 0;
      yo = up ? yR - XG_CLR : yR + RS;
      if (nJ) {   // a road held close by (a settlement, an interchange): the side it can reach, and if it reaches neither, the track moves to it
        const opt = u => { let o = rO(u ? yR - XG_CLR : yR + RS); if (u && o < lo && rO(lo) >= lo - 1e-6) o = lo;   // (a road that would pass under the track below the water's edge passes at the edge, and the track lifts by the rest)
          const t = u ? Math.max(yR, o + XG_CLR) : Math.min(yR, o - RS); return { u, o, t, c: Math.abs(t - yR) + ((u ? o < Math.min(lo, rO(lo)) : t < lo) ? 1e9 : 0) }; };   // (a road held below lo by its interchange close by is no reason to put it over the track: it is that low there anyway)
        const a = opt(1), b = opt(0), m = (up ? a : b).c <= 1 ? (up ? a : b) : a.c < b.c ? a : b;
        if (m.c < 1e9 && m.c <= Math.max(.05, this.slack(T, R, iR, m.t - yR, 1))) { up = m.u; yo = m.o; yr = m.t; }
        // the track comes to the road as far as its slack lets it, on the ground, off it or over water, where the two share a causeway
        else if (!O.ring && !inY && R.tk !== 2 && yp - yR <= this.tun(T) && Math.abs(rL(yR) - yR) <= this.slack(T, R, iR, rL(yR) - yR, 1) + 1.75) { const d = rL(yR) - yR, sl = this.slack(T, R, iR, d, 1), y = yR + clamp(d, -sl, sl); set(y, y); j.lc = 1; return j; }
        else if (m.c < 1e9) { up = m.u; if (up && yR - XG_CLR < lo) up = 0; yo = up ? yR - XG_CLR : yR + RS; }   // (neither side reached and no level crossing: never an underpass below the water's edge, a road 15 cells under a lake)
      }
    }
    j.ty = XG.FLY; set(yr, yo); j.up = up ? (rA ? 0 : 1) : (rA ? 1 : 0);
    if (Math.max(yr, yo) <= yg + 4) j.ty = XG.UNDER;
    return j;
  },
  // whether road O (index io) and loop R (index ir) would cross on the level if their heights agreed, as Rail.junc decides it
  level(X, T, R, ir, O, io) {
    if (O.rail || O.ring || O.cls >= 3 || R.tk === 2) return false;
    const ta = X.tan(O, io), tb = X.tan(R, ir), sn = Math.abs(ta[0] * tb[1] - ta[1] * tb[0]); if (sn < .3) return false;
    if (R.st && R.st.some(q => this.dI(R, ir, q.i) <= RL_NOX) || this.yard(R, ir * RD_STEP) >= 0) return false;
    const w0 = WL, [x, z] = X.pt(O, io), wet = T.nat(x, z) < WL - 1; WL = w0;
    return !wet && Math.abs(this.yat(T, R, ir, 1) - X.free(T, O, io)) <= 14;
  },
  // the level nearest to y from which road O, held level k points either side of its index iO by a junction with another road,
  // still comes to the tracks that cross it close by on the level (Rail.level)
  // (all: the whole band [lo, hi] such a level may have, for a level junction, Xplan.lev: it asks for both its roads)
  meet(X, T, O, iO, k, y, all) {
    if (O.rail || O.ring || O.cls >= 3 || !this.ok(T)) return all ? [-1e9, 1e9] : y;
    const N = T._rn, s = RD_CLS[O.cls].sl * RD_STEP, [x, z] = X.pt(O, iO), E = (k + 14 / s + 6) * RD_STEP; let lo = -1e9, hi = 1e9;
    for (const R of this.cand(T, x - E, z - E, x + E, z + E, [])) for (const c of Xplan.xs(T, N, O, R)) {
      const io = c.A === O ? c.iA : c.iB, ir = c.A === O ? c.iB : c.iA; if (!this.level(X, T, R, ir, O, io)) continue;
      const ta = X.tan(O, io), tb = X.tan(R, ir), sn = Math.abs(ta[0] * tb[1] - ta[1] * tb[0]);
      const yR = this.yat(T, R, ir, 1), kl = (RD_CLS[7].w + RD_CLS[O.cls].w * Math.sqrt(Math.max(0, 1 - sn * sn)) + 6) / Math.max(.42, sn) / RD_STEP, m = Math.max(0, Math.abs(io - iO) - k - kl) * s;
      if (!all && Math.abs(yR - y) <= m + 1.75) continue;   // (it comes to the track from y: Rail.junc lets the road take the last cell or two)
      lo = Math.max(lo, yR - m); hi = Math.min(hi, yR + m);
    }
    return all ? [lo, hi] : lo > hi ? y : clamp(y, lo, hi);
  },
  // the level nearest to y from which road O, held level k points either side of its index iO by a level junction, still gets over or
  // under the tracks it crosses close by with a storey between them, where it does not cross them on the level (a double line, a wide road,
  // a platform: Rail.junc). A junction that lay as the land lies, six points from a double line, left the ramp of the bridge 4 cells short
  past(X, T, O, iO, k, y) {
    if (O.rail || O.ring || !this.ok(T)) return y;
    const N = T._rn, s = RD_CLS[O.cls].sl * RD_STEP, [x, z] = X.pt(O, iO), E = (k + this.gap(T) / s + 6) * RD_STEP;
    for (const R of this.cand(T, x - E, z - E, x + E, z + E, [])) for (const c of Xplan.xs(T, N, O, R)) {
      const io = c.A === O ? c.iA : c.iB, ir = c.A === O ? c.iB : c.iA; if (Math.abs(io - iO) * RD_STEP > E || this.level(X, T, R, ir, O, io)) continue;
      const ta = X.tan(O, io), tb = X.tan(R, ir), sn = Math.abs(ta[0] * tb[1] - ta[1] * tb[0]), yR = this.yat(T, R, ir, 1);
      const kd = (this.bedW(R, ir, O, sn) + RD_CLS[O.cls].w * Math.sqrt(Math.max(0, 1 - sn * sn)) + 22) / Math.max(.42, sn) / RD_STEP, m = Math.max(0, Math.abs(io - iO) - k - kd) * s;   // (kd: the flat of its deck, Xing.hk)
      const ov = yR + this.gap(T, this.rise(T, R, ir, RD_CLS[O.cls].w, sn, 1)) - m, un = yR - XG_CLR + m; if (y >= ov - 1 || y <= un + 1) continue;
      y = ov - y <= y - un || un < WL + 3 ? ov : un;
    }
    return y;
  },
  // the crossings of one road with one railway, taken together once each is decided (Xing.pair)
  chain(X, T, L) {
    const rA = !!L[0].A.rail, R = rA ? L[0].A : L[0].B, O = rA ? L[0].B : L[0].A; if (O.rail || O.ring) return;
    const s = RD_CLS[O.cls].sl * RD_STEP, io = j => rA ? j.iB : j.iA, ir = j => rA ? j.iA : j.iB, yo = j => rA ? j.yB : j.yA, yr = j => rA ? j.yA : j.yB, set = (j, a, b) => { if (rA) { j.yA = a; j.yB = b; } else { j.yA = b; j.yB = a; } };
    const S = L.filter(j => !j.sg).sort((a, b) => io(a) - io(b)); if (S.length < 2) return;
    const Z = 0;   // (the line a crossing with a road is decided on: the one the tracks have settled, as Rail.junc reads it)
    const gap = (a, b) => Math.abs(yo(a) - yo(b)) - Math.max(0, io(b) - io(a) - X.hk(O, a).k - X.hk(O, b).k) * s;   // over 0: what the road lacks between the two
    const may = j => {
      const i = ir(j), y = this.yat(T, R, i, Z); if (j.lc || R.tk === 2 || O.cls >= 3 || T.nat(j.x, j.z) < WL - 1 || Span.gnd(T, j.x, j.z) - y > this.tun(T) || this.yard(R, i * RD_STEP) >= 0 || R.st && R.st.some(q => this.dI(R, i, q.i) <= RL_NOX)) return false;
      if (Math.abs(X.free(T, O, io(j)) - y) > 14) return false;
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
      // a crossing that is a bridge only because the next one along the road was (Rail.twin) is asked again once that one has been made level
      if (!ch && !Z) for (const j of S) {
        if (!j.tw || j.lc) continue; const y = this.yat(T, R, ir(j), 0), k = (RL_W + RD_CLS[O.cls].w + 6) / Math.max(.42, j.sn) / RD_STEP;
        if (L.some(c => c !== j && !c.lc && Math.abs(io(c) - io(j)) < X.hk(O, c).k + k + Math.abs(yo(c) - y) / s + 2) || Math.abs(X.free(T, O, io(j)) - y) > 14 || !may(j)) continue;
        level(j); j.tw = 0; ch = 1;
      }
      if (!ch) break;
    }
  },
  // whether another crossing of the same road with the same loop, close along the road, is a grade separation the
  // road could not come down from (or up from) to a level crossing here within its grade: then this one is a bridge as well, on the same side
  twin(X, T, R, O, iR, iO, sn) {
    if (O.rail || this._tw) return false;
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
    if (q && l * q.side > 0 && a <= RL_PW[1]) { const e = this.edge(r, t); if (a >= e) return a < e + 1 ? 3 : 2; }
    if (q && q.hall && l * q.side > RL_PW[1]) return 2;   // the hall and its forecourt
    if (a <= RL_RAIL + 1.6 && ((t % 3) + 3) % 3 < 1.2) return 1;
    return a <= RL_W - 1 ? 0 : 4;
  },
  pal(L) {
    if (L._rlP) return L._rlP; const b = (m, c) => L.bid(m, c), cv = Cover.tag(COVER.rail);   // cv: laid under the crown of a tunnel (35_tunnel.js Cover)
    return L._rlP = { bal: b(MAT.stone, '#7d776f'), bal2: b(MAT.stone, '#948d84'), slp: b(MAT.wood, '#5b4433'), rail: b(MAT.metal, '#c3c7cd'), plat: b(MAT.concrete, '#bdb9b0'), edge: b(MAT.plain, '#e8d24a'),
      buf: b(MAT.metal, '#c8281e'), bufw: b(MAT.plain, '#f4f1ea'), roof: b(MAT.roof, '#5c6670'), tun: b(MAT.concrete, '#8c8a85' + cv), tbal: b(MAT.stone, '#7d776f' + cv), tslp: b(MAT.wood, '#5b4433' + cv), port: b(MAT.stone, '#7a6f62'), post: b(MAT.metal, '#3e4650'), bench: b(MAT.wood, '#8a5a36'), sign: b(MAT.plain, '#2f5fa8'), glow: L.B.glow, tglow: b(MAT.glow, L.pal[L.B.glow][1] + cv) };
  },
  // half the width of the bore at t cells along
  halfW(r, t) { const f = clamp(t / RD_STEP, 0, r.n - 1.001), i = Math.floor(f); return (r.ln ? this.lmax(r, t) : 0) + RL_W + this.sw(r, i, f - i); },
  // the bore over the sample T.at was just asked for, as a far level draws it (Cover.at, 35_tunnel.js): the same box as the tunnel of draw
  bore(L, T, x, z, step) {
    const r = T.rtr, t = T.rtt, W = this.halfW(r, t); if (Math.abs(T.rtl) > Math.max(W, step >= 16 ? step * .6 : 0)) return null;
    const P = this.pal(L); return [Math.floor(T.rtn), this.clr(T), P.tbal, P.tun, 0];
  },
  // keep the railway corridor free of town buildings, shops, and parking aprons; the ways of the plan cross it: they were laid over the
  // line, so a way cut at the bed would leave the settlement in two pieces (before RL_LANE_GW the lanes of a village were cut)
  keep(T, m, S, ox, oz, v) {
    if (!this.ok(T)) return;
    const way = [0, 1, 1]; if (T.gw >= RL_LANE_GW) way[SM.LINE] = way[SM.PATH] = 1;
    const kw = (typeof RL_W !== 'undefined' ? RL_W : 6) + 8;
    const x0 = ox, z0 = oz, x1 = ox + S, z1 = oz + S;
    for (const r of this.list(T, x0 - kw, z0 - kw, x1 + kw, z1 + kw, 0)) {
      if (!r || !r.px || !r.pz) continue;
      const px = r.px, pz = r.pz, n = r.n - 1;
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
            if (!way[m[idx]]) m[idx] = v;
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
        const top = h + this.clr(L.T), j = Math.floor(t / RD_STEP), m = r.n - 1, end = !r.rtun[this.wrap(r, j - 1)] || !r.rtun[this.wrap(r, j + 2)], W = this.halfW(r, t), sl = r.ln ? this.onTie(r, l, t) : a <= RL_RAIL + 1.6 && ((t % 3) + 3) % 3 < 1.2;
        put(x, h - 1, z, sl ? P.tslp : P.tbal);   // (the bed under the crown is the tunnel's own block: it carries the light of the crown, Cover)
        if (a <= W) for (let y = h; y < top; y++) put(x, y, z, 0);
        if (a > W) for (let y = h - 1; y <= top; y++) put(x, y, z, end ? P.port : P.tun); else put(x, top, z, end ? P.port : P.tun);
        if (end) for (let y = top + 1; y < top + 4; y++) put(x, y, z, P.port);
        if ((r.sx ? a > W && a <= W + 1 : a > W - 1 && a <= W) && ((t % 48) + 48) % 48 < 1) put(x, h + 12, z, P.tglow);
        if (r.ln ? this.onRail(r, l, t) : Math.abs(a - RL_RAIL) < .5) put(x, h, z, P.rail);
        void m; continue;
      }
      if (r.ln) { this.drawL(L, P, r, l, t, x, z, h, put); continue; }   // a line (35_track_net.js)
      if (Math.abs(a - RL_RAIL) < .5) put(x, h, z, P.rail);
      const q = this.station(r, t), e0 = q ? this.edge(r, t) : 0; if (!q || l * q.side <= 0 || a < e0) continue;
      const P0 = (r.n - 1) * RD_STEP; let u = t - q.i * RD_STEP; if (u > P0 / 2) u -= P0; if (u < -P0 / 2) u += P0;   // along the platform from its middle
      if (a > RL_PW[1]) { if (q.hall) this.hall(L, P, x, z, h, u - q.hu, a, q, put); continue; }
      for (let y = h; y < h + RL_PH - 1; y++) put(x, y, z, P.plat);
      put(x, h + RL_PH - 1, z, a < e0 + 1 ? P.edge : P.plat);
      const y0 = h + RL_PH, ru = Math.abs(u) < 150;   // the roof over the middle of the platform
      if (ru && Math.abs(a - 17) < .5 && ((u % 24) + 24) % 24 < 1) for (let y = y0; y < y0 + 17; y++) put(x, y, z, P.post);
      if (ru && a >= e0 + 2) { put(x, y0 + 17, z, P.roof); if (a > RL_PW[1] - 1) put(x, y0 + 16, z, P.roof); }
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
Object.assign(Rail, TrackProf);

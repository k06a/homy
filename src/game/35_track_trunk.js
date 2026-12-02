// ---------- trunk lines: railways that run on through the towns to the horizon (worlds since GENV.gw TR_GW) ----------
// The rule (2026-12-02): besides the lines of a region (35_track_net.js) there are trunk lines that never end: they pass town after
// town and go on beyond the horizon, and their trains run through. A line ends only where the land does (the sea, a place no line
// gets through), with a terminus yard there.
//
// HOW AN ENDLESS LINE IS MADE OF FINITE PIECES (a world is generated in any order, a piece at a time):
//  - A corridor runs west to east in every band of TR_K rows of regions. It is cut at joints, one near every border of two columns
//    of regions: joint (b, i) is a point that depends on the seed, the band and its number alone (a place, a height), so the two
//    pieces that meet there agree on it without asking each other (the layers of LayerProcGen, Rune Skovbo Johansen: a chunk reads
//    what lies around it from a level below that asks for nothing back; Boris the Brave, "Infinite Modifying in Blocks").
//  - A joint lies on land clear of settlements, airports and the home (the first clear place of a few steps north and south); a
//    joint with no such place is dead: no line passes there. Its height is the land's, kept within the grade of the next joints: the
//    mean of the upper and the lower envelope of the land of the joints around (two functions that cannot change faster than the
//    grade allows, so their mean cannot either).
//  - A piece is an open line (Rail.lay) from one joint to the next, straight and level for TR_E cells at each joint: a train is on
//    both pieces at once there, and each piece draws it on its own straight continued. The towns near the way get a station.
//  - A piece exists when both its joints are alive and its line can be laid; whether the pieces before and after exist is asked of
//    them the same way (one step, no further), and where one does not, this piece ends there with a terminus yard on the straight
//    of the joint (the same line, so the answer the neighbours got stays true).
// THE TIMETABLE (Wikipedia "Clock-face scheduling", "Symmetry minute"): a train every TR_H seconds each way, the same minute at
// every station. The trains going east pass the joint at x when the world clock is φ⁺ + x / TR_VR (mod TR_H), those going west at
// φ⁻ − x / TR_VR: two waves along the corridor, so every piece knows when a train comes in over each joint and when it must hand it
// on, from its own two joints alone. Between them the run is fitted to that time: the speed it cruises at, then the stop at the
// station. All trains pass a joint at TR_VJ. At the end of a line the train runs round (Rail.lnB) and takes a slot of the other wave.
const TR_GW = 79;   // = GENV.gw of the first worlds with trunk lines (75_seed.js)
const TR_K = 3;   // rows of regions per corridor (3.8 km)
const TR_JX = .2, TR_ZC = .2, TR_ZA = 2500, TR_ZN = 4, TR_ZS = [0, 500, -500, 1000, -1000, 1500, -1500];   // a joint: within ±TR_JX / 2 of a region from the border of two columns; the corridor's middle line within ±TR_ZC / 2 of its band off the band's, winding ±TR_ZA with a knot every TR_ZN joints; the steps aside it tries for clear land
const TR_M = 2600, TR_ML = 2000, TR_W = 8;   // how far aside of its joints a piece may go, how far aside a town may lie to get a station; the joints each way whose land the height of a joint follows
const TR_VR = 30, TR_H = 300, TR_VJ = 40, TR_VLO = 24, TR_VMIN = 8, TR_YC = 60;   // the wave of the timetable (cells a second along x), its headway (s), the speed over a joint, the slowest a train cruises before it waits longer at its station instead, the slowest at all; the time a terminus stays clear between two trains (s)
const TR_NEAR = 150;   // a region's own railway that comes this near a trunk line is not built: the trunk line serves its towns
const TR_RING = s => s.R + (s.kind === 2 ? RD_RING + RL_HRC : 0) + RL_OFF;   // (Rail.mkLine: a town with its ring road and the room for a station)
Object.assign(Rail, {
  // ---- the joints ----
  // joint i of band b: { x, z, live, g (the land there) }, the same whoever asks
  trJ(T, b, i) {
    const I = this.init(T), M = I.tj || (I.tj = new Map()), key = b + ':' + i; let J = M.get(key); if (J) return J;
    const band = TR_K * RL_G, zc = (b + .5 + (hash2(b, 7, T.s + 541) - .5) * TR_ZC) * band;
    const kn = k => (hash2(b, k, T.s + 542) - .5) * 2 * TR_ZA, f = i / TR_ZN, k0 = Math.floor(f), u = f - k0, sm = u * u * (3 - 2 * u);
    const x = Math.round((i + (hash2(b, i, T.s + 543) - .5) * TR_JX) * RL_G), z0 = Math.round(zc + kn(k0) * (1 - sm) + kn(k0 + 1) * sm);
    const q0 = T.q, w0 = WL; T.q = 0;
    const O = this.obst(T, Math.floor(x / RL_G), Math.floor(z0 / RL_G), null);
    J = { b, i, x, z: z0, live: 0, g: 0, y: null };
    for (const dz of TR_ZS) {
      const z = z0 + dz; let ok = true, sum = 0, n = 0;
      for (let sx = x - TR_E - 150; sx <= x + TR_E + 150 && ok; sx += 100) {
        const h = T.nat(sx, z); sum += h; n++;
        if (h < WL + 2 || O.some(o => sx > o[0] - 60 && sx < o[2] + 60 && z > o[1] - 60 && z < o[3] + 60) || this.townAt(T, sx, z, TR_RING, 80)) ok = false;
      }
      if (ok) { J.z = z; J.live = 1; J.g = Math.max(sum / n, WL + 4); break; }
    }
    if (!J.live) J.g = Math.max(T.nat(x, z0), WL + 4);
    T.q = q0; WL = w0; M.set(key, J); return J;
  },
  // the height of joint J: between the upper and the lower envelope of the land of the joints around, each of which keeps within the
  // grade a piece can climb between two joints (their straights left out)
  trJy(T, J) {
    if (J.y != null) return J.y; const s = RD_CLS[7].sl * .8 * (RL_G * (1 - TR_JX) - 2 * TR_E) * .9; let up = -1e9, dn = 1e9;
    for (let k = -TR_W; k <= TR_W; k++) { const g = this.trJ(T, J.b, J.i + k).g; up = Math.max(up, g - s * Math.abs(k)); dn = Math.min(dn, g + s * Math.abs(k)); }
    return J.y = Math.round((up + dn) / 2);
  },
  // ---- the pieces ----
  // piece i of band b laid from joint i to joint i + 1 (dead: [the line ends at joint i, at joint i + 1]; tm: the towns it is to
  // serve, else it picks them), or null
  trLay(T, b, i, dead, tm) {
    const N = T._rn || Roads.init(T), A = this.trJ(T, b, i), Z = this.trJ(T, b, i + 1);
    const B = [A.x - 40, Math.min(A.z, Z.z) - TR_M, Z.x + 40, Math.max(A.z, Z.z) + TR_M], O = this.obst(T, Math.floor((A.x + Z.x) / 2 / RL_G), Math.floor((A.z + Z.z) / 2 / RL_G), B);
    const h = hash2(b, 3, T.s + 544) < .5 ? 1 : -1, ja = { x: A.x, z: A.z, y: this.trJy(T, A) }, jz = { x: Z.x, z: Z.z, y: this.trJy(T, Z) }, fixed = !!tm;
    if (!tm) {
      // the towns near the way: the biggest three whose stations make no sharp turn, in the order they are given up when the line
      // cannot be laid or run in its time with all of them
      const ax = A.x + TR_E + 100, zx = Z.x - TR_E - 100, Lz = Math.hypot(zx - ax, Z.z - A.z), ex = (zx - ax) / Lz, ez = (Z.z - A.z) / Lz, S = [];
      for (let rz = Math.floor(B[1] / RL_G); rz <= Math.floor(B[3] / RL_G); rz++) for (let rx = Math.floor(B[0] / RL_G); rx <= Math.floor(B[2] / RL_G); rx++) { const TW = this.towns(T, rx, rz); if (TW) for (const s of TW.S) S.push(s); }
      const pri = (p, q) => q.s.kind - p.s.kind || q.s.R - p.s.R || p.s.gx - q.s.gx || p.s.gz - q.s.gz;
      let mid = S.map(s => ({ s, f: ((s.x - ax) * ex + (s.z - A.z) * ez) / Lz, l: (s.z - A.z) * ex - (s.x - ax) * ez })).filter(o => o.f > .1 && o.f < .9 && Math.abs(o.l) < TR_ML).sort(pri);
      if (mid.length > 3) mid.length = 3;
      mid.sort((p, q) => p.f - q.f); this.unwind({ x: ax, z: A.z }, mid, { x: zx, z: Z.z }); tm = mid.sort(pri);
    }
    const halt = e => this.trHalt(T, b, i + e, e ? jz : ja, e, tm), ends = [dead[0] ? { j: ja, dead: 1, s: halt(0) } : { j: ja }, dead[1] ? { j: jz, dead: 1, s: halt(1) } : { j: jz }];
    for (let n = tm.length; n >= 0; n--) {
      const use = tm.slice(0, n), r = this.lay(T, N, 'tr' + b + '_' + i, { rx: i, rz: b, tk: 2, h, g: 0, ends, mid: use.slice().sort((p, q) => p.f - q.f).map(o => ({ s: o.s })), O, ring: TR_RING, B, own: [] });
      if (r) {
        Object.assign(r, { trb: b, tri: i, jx: [A.x, Z.x], sg: 1, tm: use, lk: hash2(b, 5, T.s + 548), wv: [hash2(b, 1, T.s + 547) * TR_H, hash2(b, 2, T.s + 547) * TR_H] });
        if (dead[0] || dead[1] || this.trThruPlan(r, 1) && this.trThruPlan(r, -1)) return r;
        this.why = 'tr-slow';   // (the way is too long for the time between its joints: one station less)
      }
      if (fixed) break;
    }
    return null;
  },
  // the halt where a trunk line ends at joint k of band b (end e of its last piece): no town of its own, a name of the country around
  trHalt(T, b, k, j, e, tm) {
    const s0 = tm.length ? tm[0].s : null, st = ST_STYLES[s0 ? s0.style : Object.keys(ST_STYLES)[0]], N = s0 && s0.cu && CULT_BY[s0.cu].names || st.names;
    let a = Math.floor(hash2(b, k, T.s + 545) * N[0].length), c = Math.floor(hash2(b, k, T.s + 546) * N[1].length), name = N[0][a] + N[1][c];
    while (tm.some(o => o.s.name === name)) { c = (c + 1) % N[1].length; name = N[0][a] + N[1][c]; }
    return { stub: 1, kind: 0, R: 0, x: j.x + (e ? -LN_UC : LN_UC), z: j.z, y: j.y, name };
  },
  // could piece i of band b be laid with a line on beyond both its joints? (what its neighbours ask: the piece or null)
  trThru(T, b, i) {
    const I = this.init(T), M = I.tp || (I.tp = new Map()), key = b + ':' + i; if (M.has(key)) return M.get(key);
    let r = null; if (this.trJ(T, b, i).live && this.trJ(T, b, i + 1).live) { const q0 = T.q, w0 = WL; T.q = 0; r = this.trLay(T, b, i, [0, 0], null); T.q = q0; WL = w0; }
    M.set(key, r); return r;
  },
  // piece i of band b as it is built: where the piece before or after it is missing, the line ends at that joint with a yard
  trPiece(T, b, i) {
    const I = this.init(T), M = I.tq || (I.tq = new Map()), key = b + ':' + i; if (M.has(key)) return M.get(key);
    let r = this.trThru(T, b, i);
    if (r) { const dead = [this.trThru(T, b, i - 1) ? 0 : 1, this.trThru(T, b, i + 1) ? 0 : 1]; if (dead[0] || dead[1]) { const q0 = T.q, w0 = WL; T.q = 0; r = this.trLay(T, b, i, dead, r.tm); T.q = q0; WL = w0; } }
    M.set(key, r); return r;
  },
  // the piece on beyond end e of piece r, or null
  trNb(T, r, e) { return r.jn && r.jn[e] ? this.trPiece(T, r.trb, r.tri + (e ? 1 : -1)) : null; },
  // every piece whose line may pass the rectangle (Rail.cand)
  trCand(T, x0, z0, x1, z1, out) {
    const band = TR_K * RL_G, m = TR_JX / 2 * RL_G + 40;
    for (let b = Math.floor(z0 / band); b <= Math.floor(z1 / band); b++) for (let i = Math.floor((x0 - m) / RL_G) - 1; i <= Math.floor((x1 + m) / RL_G); i++) {
      const A = this.trJ(T, b, i), Z = this.trJ(T, b, i + 1); if (!A.live || !Z.live || A.x - 40 > x1 || Z.x + 40 < x0 || Math.min(A.z, Z.z) - TR_M > z1 || Math.max(A.z, Z.z) + TR_M < z0) continue;
      const r = this.trPiece(T, b, i); if (r && r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) out.push(r);
    }
    return out;
  },
  // does the railway r of a region come near a trunk line?
  trClash(T, r) {
    const D = TR_NEAR;
    for (const p of this.trCand(T, r.x0 - D, r.z0 - D, r.x1 + D, r.z1 + D, [])) for (let i = 0; i < r.n; i++) {
      const x = r.px[i], z = r.pz[i]; if (x < p.x0 - D || x > p.x1 + D || z < p.z0 - D || z > p.z1 + D) continue;
      for (let j = 0; j < p.n; j += 2) if (Math.abs(p.px[j] - x) < D && Math.abs(p.pz[j] - z) < D) return true;
    }
    return false;
  },
  // the next station a train going d (+1: east) comes to after it has left piece r: its name, or '' (none within n pieces)
  trAhead(T, r, d, n = 6) {
    for (let p = this.trNb(T, r, d > 0 ? 1 : 0); p && n > 0; p = this.trNb(T, p, d > 0 ? 1 : 0), n--) if (p.st.length) return p.st[d > 0 ? 0 : p.st.length - 1].name;
    return '';
  },

  // ---- the timetable of a piece ----
  // a leg of D cells from the speed v0 to the speed v1 that cruises at Vc (or as near it as D lets it come): { P: [[cells, the
  // speed it starts at, its acceleration], …], t: its time }
  trLeg(D, v0, v1, Vc, A = RL_A) {
    let V = Vc; const hi = Math.max(v0, v1), lo = Math.min(v0, v1), q = (v0 * v0 + v1 * v1) / 2;
    if (V > hi) V = Math.max(hi, Math.min(V, Math.sqrt(A * D + q))); else if (V < lo) V = Math.min(lo, Math.max(V, Math.sqrt(Math.max(0, q - A * D))));
    const d1 = Math.abs(V * V - v0 * v0) / (2 * A), d3 = Math.abs(V * V - v1 * v1) / (2 * A), d2 = Math.max(0, D - d1 - d3), P = [];
    if (d1 > 1e-9) P.push([d1, v0, V > v0 ? A : -A]); if (d2 > 1e-9) P.push([d2, V, 0]); if (d3 > 1e-9) P.push([d3, V, v1 > V ? A : -A]);
    return { P, t: Math.abs(V - v0) / A + Math.abs(V - v1) / A + (V > 0 ? d2 / V : 0) };
  },
  // the legs of a run appended to the plan B: to each mark { s (where the loco's +s end stops), k (the station it stands W seconds
  // at; -1: it only stops) }, then on to sEnd at the speed vEnd (null: the run ends at its last mark). xin, xout: it comes in, goes
  // out over a joint
  trGo(B, marks, sEnd, vEnd, v0, Vc, W, RR, xin, xout) {
    let v = v0, first = xin ? 1 : 0;
    const leg = (to, v1, out) => { const P = this.trLeg(Math.abs(to - B.ls), v, v1, Vc).P; P.forEach((p, n) => { B.uni(p[0], p[1], p[2], RR, first | (out && n === P.length - 1 ? 2 : 0)); first = 0; }); B.ls = to; B.cm = B.cmOf(); v = v1; };
    for (const m of marks) { leg(m.s, 0, 0); if (m.k >= 0) B.stand(W, m.k); }
    if (sEnd != null) leg(sEnd, vEnd, xout);
  },
  // where the loco's +s end stands when a train going d stops at the stations of r between its ends, in the order it comes to them
  trMarks(r, d) { const S = r.st.filter(q => !q.term); if (d < 0) S.reverse(); return S.map(q => ({ s: q.i * RD_STEP + (d > 0 ? RL_LEN / 2 : RL_U - RL_LEN / 2), k: r.st.indexOf(q) })); },
  // the clock (mod TR_H) at which a train going d passes end e of piece r
  trWave(r, d, e) { return d > 0 ? r.wv[0] + r.jx[e] / TR_VR : r.wv[1] - r.jx[e] / TR_VR; },
  // the plan of the trains going d over a piece with a line on beyond both ends: in over one joint, out over the other exactly when
  // the wave says, one train every TR_H seconds: { ev, P, ph } or null (the way is too long for that time even at full speed)
  trThruPlan(r, d) {
    const L = (r.n - 1) * RD_STEP, tau = (r.jx[1] - r.jx[0]) / TR_VR, marks = this.trMarks(r, d), s0 = d > 0 ? 0 : L, s1 = L - s0, n = marks.length;
    const time = (Vc, W) => { let t = 0, s = s0, v = TR_VJ; for (const m of marks) { t += this.trLeg(Math.abs(m.s - s), v, 0, Vc).t + W; s = m.s; v = 0; } return t + this.trLeg(Math.abs(s1 - s), v, TR_VJ, Vc).t; };
    if (time(RL_V, n ? RL_DW : 0) > tau || tau > TR_H - 10) return null;
    let Vc = TR_VLO, W = RL_DW;
    if (n && time(TR_VLO, RL_DW) <= tau) W += (tau - time(TR_VLO, RL_DW)) / n;   // (slow enough: the rest of the time it stands at its stations)
    else { let lo = n ? TR_VLO : TR_VMIN, hi = RL_V; for (let it = 0; it < 60; it++) { const m = (lo + hi) / 2; if (time(m, W) > tau) lo = m; else hi = m; } Vc = hi; }
    const B = this.lnB(r, s0, d, { d, y: ['P', 'P'] }); this.trGo(B, marks, s1, TR_VJ, TR_VJ, Vc, W, B.R, 1, 1);
    B.gap(TR_H - B.t); return { ev: B.ev, P: TR_H, ph: -this.trWave(r, d, d > 0 ? 0 : 1), Vc, W };
  },
  // the plans of the trains of a piece whose line ends at its end e: in over the other joint, to the terminus, the loco runs round,
  // out over the same joint with the other wave. The time between the two is what the waves leave: the terminus keeps the train as
  // long as it may (the next one needs the platform TR_YC seconds after), the rest it runs slower both ways. [{ ev, P, ph }, …]: as
  // many trains as are on the piece at once, TR_H apart
  trDeadPlan(r, e) {
    const L = (r.n - 1) * RD_STEP, d0 = e ? 1 : -1, sJ = e ? 0 : L, ns = r.st.length, kT = e ? ns - 1 : 0, c = r.st[kT].i * RD_STEP - LN_LC / 2, mT = e ? c + LN_LC + RL_GAP + RL_U : c - RL_GAP;
    const build = (Vc, ex) => {
      const B = this.lnB(r, sJ, d0, { d: d0, y: ['P', 'P'] }); this.trGo(B, [...this.trMarks(r, d0), { s: mT, k: -1 }], null, 0, TR_VJ, Vc, RL_DW, B.R, 1, 0);
      const ta = B.t; B.runRound(e, kT); if (ex > 0) B.stand(ex, kT); const td = B.t;
      this.trGo(B, this.trMarks(r, -d0), sJ, TR_VJ, 0, Vc, RL_DW, B.R, 0, 1); return { B, ta, td };
    };
    const o0 = build(RL_V, 0), D0 = o0.B.t, je = e ? 0 : 1, X = (((this.trWave(r, -d0, je) - this.trWave(r, d0, je) - D0) % TR_H) + TR_H) % TR_H;
    let ex = Math.min(X, Math.max(0, TR_H - TR_YC - (o0.td - o0.ta))), Vc = RL_V; const want = D0 + X;
    if (X - ex > 1e-6) { let lo = TR_VMIN, hi = RL_V; for (let it = 0; it < 50; it++) { const m = (lo + hi) / 2; if (build(m, ex).B.t > want) lo = m; else hi = m; } Vc = hi; }
    ex += want - build(Vc, ex).B.t;   // (what the search left, and what even the slowest run does not take up)
    const o = build(Vc, ex), B = o.B, D = B.t, m = Math.max(1, Math.ceil(D / TR_H - 1e-9)), P = m * TR_H; if (P - D > 1e-9) B.gap(P - D);
    const ph = -this.trWave(r, d0, je), tr = []; for (let j = 0; j < m; j++) tr.push({ ev: B.ev, P, ph: ph + j * TR_H, Vc, Tt: o.td - o.ta });
    return tr;
  },
  trTT(r) {
    const L = (r.n - 1) * RD_STEP, tr = r.jn[0] && r.jn[1] ? [this.trThruPlan(r, 1), this.trThruPlan(r, -1)] : this.trDeadPlan(r, r.jn[0] ? 1 : 0);
    return { ln: 1, L, tr, m: tr.length, P: tr[0].P, ph: 0, ev: tr[0].ev, seg: [] };
  },
});

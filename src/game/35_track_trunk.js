// ---------- trunk lines: railways that run on through the towns to the horizon ----------
// The rule (2026-12-02): besides the lines of a region (35_track_net.js) there are trunk lines that never end: they pass town after
// town and go on beyond the horizon, and their trains run through. A line ends only where the land does (the sea, a place no line
// gets through), at the last town before it, with a terminus like any other (no town on the last piece: a halt in the country).
//
// HOW AN ENDLESS LINE IS MADE OF FINITE PIECES (a world is generated in any order, a piece at a time):
//  - A corridor runs west to east in every band of TR_K rows of regions. It is cut at joints, one near every border of two columns
//    of regions: joint (b, i) is a place and a height that depend on the seed, the band and its number alone, so the two pieces that
//    meet there agree on it without asking each other (the layers of LayerProcGen, Rune Skovbo Johansen: a chunk reads what lies
//    around it from a level below that asks for nothing back; Boris the Brave, "Infinite Modifying in Blocks").
//  - A joint lies where a straight of TR_E cells each way is on land and clear of every settlement, the airports and the home: the
//    nearest such place to where the corridor's middle line crosses the border. No such place (the sea): the joint is dead. Its
//    height is the land's, kept within the grade of the next joints: the mean of the upper and the lower envelope of the land of the
//    joints around (two functions that cannot change faster than the grade allows, so their mean cannot either).
//  - A piece is an open line (Rail.lay) from one joint to the next, straight and level for TR_E cells at each joint: a train is on
//    both pieces at once there, and each piece draws it on its own straight continued. The towns near the way get a station.
//  - Which pieces are built is settled along the corridor (Rail.trPiece): a line is a chain of pieces that run through, from a
//    piece that starts at a terminus to one that ends at one. A piece that cannot end a line where it must is not built and the
//    piece before it ends the line instead: the question passes along one way only, as far as pieces fail, so every piece gets the
//    same answer in whatever order the world is made.
// THE TIMETABLE (Wikipedia "Clock-face scheduling", "Symmetry minute"): a train every TR_H seconds each way, the same minute at
// every station. The trains going east pass the joint at x when the world clock is φ⁺ + x / TR_VR (mod TR_H), those going west at
// φ⁻ − x / TR_VR: two waves along the corridor, so every piece knows when a train comes in over each joint and when it must hand it
// on, from its own two joints alone. Between them the run is fitted to that time: the speed it cruises at, then the stop at the
// station. All trains pass a joint at TR_VJ. At the end of a line the train runs round (Rail.lnB) and takes a slot of the other wave.
const TR_K = 3;   // rows of regions per corridor (3.8 km)
const TR_JX = .1, TR_JD = [0, -320, 320, -640, 640], TR_ZC = .1, TR_ZA = 2000, TR_ZN = 4, TR_ZR = 2000;   // a joint: its x within ±TR_JX / 2 of a region from the border of two columns, moved by one of TR_JD; the corridor's middle line within ±TR_ZC / 2 of its band off the band's, winding ±TR_ZA with a knot every TR_ZN joints; how far north or south of it a joint may lie
const TR_M = 3400, TR_ML = 2400, TR_W = 8;   // how far aside of its joints a piece may go, how far aside a town may lie to get a station; the joints each way whose land the height of a joint follows
const TR_DX = RL_G * (1 - TR_JX) - 1280;   // two joints are at least this far apart along x
const TR_VR = 30, TR_H = 300, TR_VJ = 40, TR_VLO = 24, TR_VMIN = 8, TR_VY = 40, TR_YC = 20;   // the wave of the timetable (cells a second along x), its headway (s), the speed over a joint, the slowest a train cruises before it waits longer at its station instead, the slowest at all; the time a terminus stays clear between two trains (s)
const TR_NEAR = 150, TR_BY = 500;   // a region's own railway that comes this near a trunk line is not built: the trunk line serves its towns
const TR_RING = s => s.R + (s.kind === 2 ? RD_RING + RL_HRC : 0) + RL_OFF;   // (Rail.mkLine: a town with its ring road and the room for a station)
Object.assign(Rail, {
  // ---- the joints ----
  // where the middle line of corridor b crosses border i: [x, z]
  trJ0(T, b, i) {
    const band = TR_K * RL_G, zc = (b + .5 + (hash2(b, 7, T.s + 541) - .5) * TR_ZC) * band, kn = k => (hash2(b, k, T.s + 542) - .5) * 2 * TR_ZA, f = i / TR_ZN, k0 = Math.floor(f), u = f - k0, sm = u * u * (3 - 2 * u);
    return [Math.round((i + (hash2(b, i, T.s + 543) - .5) * TR_JX) * RL_G), Math.round(zc + kn(k0) * (1 - sm) + kn(k0 + 1) * sm)];
  },
  // joint i of band b: { x, z, live }, the same whoever asks
  trJ(T, b, i) {
    const I = this.init(T), M = I.tj || (I.tj = new Map()), key = b + ':' + i; let J = M.get(key); if (J) return J;
    const [x0, z0] = this.trJ0(T, b, i), E = TR_E + 150;
    const q0 = T.q, w0 = WL; T.q = 0;
    // what the straight keeps clear of: the settlements as discs (Rail.skirt), the boxes of the home and the airports
    const D = [], O = this.obst(T, Math.floor(x0 / RL_G), Math.floor(z0 / RL_G), [x0 - 640 - E - 60, z0 - TR_ZR - 60, x0 + 640 + E + 60, z0 + TR_ZR + 60]);
    for (let gz = Math.floor((z0 - TR_ZR - 900) / ST_G); gz <= Math.floor((z0 + TR_ZR + 900) / ST_G); gz++) for (let gx = Math.floor((x0 - 640 - E - 900) / ST_G); gx <= Math.floor((x0 + 640 + E + 900) / ST_G); gx++) {
      if (Settle.kmax(T, gx, gz) < 0) continue; const o = Settle.cell(T, gx, gz).s; if (o) D.push([o.x, o.z, (o.kind >= 1 ? TR_RING(o) : o.R + 60) + 60]);
    }
    J = { b, i, x: x0, z: z0, live: 0, y: null };
    find: for (let k = 0; k <= 2 * TR_ZR / 100; k++) {
      const z = z0 + (k + 1 >> 1) * (k & 1 ? 100 : -100);
      for (const dx of TR_JD) {
        const x = x0 + dx;
        if (D.some(d => { const dz = Math.abs(z - d[1]); if (dz >= d[2]) return false; const w = Math.sqrt(d[2] * d[2] - dz * dz); return x - E < d[0] + w && x + E > d[0] - w; }) || O.some(o => x + E > o[0] - 60 && x - E < o[2] + 60 && z > o[1] - 60 && z < o[3] + 60)) continue;
        let ok = true; for (let sx = x - E; sx <= x + E && ok; sx += 100) if (T.natC(sx, z) < WL + 2) ok = false;
        if (ok) { J.x = x; J.z = z; J.live = 1; break find; }
      }
    }
    T.q = q0; WL = w0; M.set(key, J); return J;
  },
  // the height of joint J: between the upper and the lower envelope of the land along the corridor's middle line at the borders
  // around, each of which keeps within the grade a piece can climb between two joints (their straights left out). (The land where
  // the middle line crosses a border, not where the joint was found: asking the joints around for theirs would search all of them)
  trJy(T, J) {
    if (J.y != null) return J.y; const s = RD_CLS[7].sl * .8 * (TR_DX - 2 * TR_E) * .9, q0 = T.q, w0 = WL; let up = -1e9, dn = 1e9; T.q = 0;
    for (let k = -TR_W; k <= TR_W; k++) { const [x, z] = this.trJ0(T, J.b, J.i + k), g = Math.max(T.natC(x, z), WL + 4); up = Math.max(up, g - s * Math.abs(k)); dn = Math.min(dn, g + s * Math.abs(k)); }
    T.q = q0; WL = w0; return J.y = Math.round((up + dn) / 2);
  },
  // ---- the pieces ----
  // piece i of band b laid as variant v: 0 from joint i to joint i + 1; 1 from joint i to a terminus at its last town before joint
  // i + 1; 2 from a terminus at its first town to joint i + 1. The line or null, kept
  trVar(T, b, i, v) {
    const I = this.init(T), M = I.tp || (I.tp = new Map()), key = b + ':' + i + ':' + v; if (M.has(key)) return M.get(key);
    let r = null; if ((v === 2 || this.trJ(T, b, i).live) && (v === 1 || this.trJ(T, b, i + 1).live)) { const q0 = T.q, w0 = WL; T.q = 0; this.mk = (this.mk || 0) + 1; try { r = this.trLay(T, b, i, v); } finally { this.mk--; } T.q = q0; WL = w0; }   // (mk: a railway is being made, Rail.roads)
    M.set(key, r); return r;
  },
  trLay(T, b, i, v) {
    const N = T._rn || Roads.init(T), A = this.trJ(T, b, i), Z = this.trJ(T, b, i + 1), ring = TR_RING;
    const B = [A.x - 86, Math.min(A.z, Z.z) - TR_M, Z.x + 86, Math.max(A.z, Z.z) + TR_M], O = this.obst(T, Math.floor((A.x + Z.x) / 2 / RL_G), Math.floor((A.z + Z.z) / 2 / RL_G), B);
    const h = hash2(b, 3, T.s + 544) < .5 ? 1 : -1, ja = v === 2 ? null : { x: A.x, z: A.z, y: this.trJy(T, A) }, jz = v === 1 ? null : { x: Z.x, z: Z.z, y: this.trJy(T, Z) };
    // the towns near the way from joint to joint, by how far along it they lie (f) and how far aside (l)
    const ax = A.x + (ja ? TR_E + 100 : 0), zx = Z.x - (jz ? TR_E + 100 : 0), Lz = Math.hypot(zx - ax, Z.z - A.z), ex = (zx - ax) / Lz, ez = (Z.z - A.z) / Lz, S = [];
    for (let rz = Math.floor(B[1] / RL_G); rz <= Math.floor(B[3] / RL_G); rz++) for (let rx = Math.floor(B[0] / RL_G); rx <= Math.floor(B[2] / RL_G); rx++) { const TW = this.towns(T, rx, rz); if (TW) for (const s of TW.S) S.push(s); }
    const pri = (p, q) => q.s.kind - p.s.kind || q.s.R - p.s.R || p.s.gx - q.s.gx || p.s.gz - q.s.gz, along = (p, q) => p.f - q.f;
    const C = S.map(s => ({ s, f: ((s.x - ax) * ex + (s.z - A.z) * ez) / Lz, l: (s.z - A.z) * ex - (s.x - ax) * ez })).filter(o => o.f > .08 && o.f < .92 && Math.abs(o.l) < TR_ML && o.s.x > A.x + 200 && o.s.x < Z.x - 200);
    // the line with the stations of tm (in the order they are given up when it cannot be laid, or run in its time, with all of them)
    const lay = (tm, ends, own, W0, W1) => {
      tm = this.unwind(W0, tm.sort(pri).slice(0, v ? 2 : 3).sort(along), W1).sort(pri);
      for (let n = tm.length; n >= 0; n--) {
        const r = this.lay(T, N, 'tr' + b + '_' + i, { rx: i, rz: b, tk: 2, h, g: 0, ends, mid: tm.slice(0, n).sort(along).map(o => ({ s: o.s })), O, ring, B, own });
        if (!r) continue;
        Object.assign(r, { trb: b, tri: i, trv: v, jx: [A.x, Z.x], sg: 1, lk: hash2(b, 5, T.s + 548), wv: [hash2(b, 1, T.s + 547) * TR_H, hash2(b, 2, T.s + 547) * TR_H] });
        if (v ? this.trDeadPlan(r, v === 1 ? 1 : 0) : this.trThruPlan(r, 1) && this.trThruPlan(r, -1)) return r;
        this.why = 'tr-slow';   // (the way is too long for the time between its joints: one station less)
      }
      return null;
    };
    if (!v) return lay(C, [{ j: ja }, { j: jz }], [], { x: ax, z: A.z }, { x: zx, z: Z.z });
    // a terminus: the town nearest the end the line stops short of whose yard fits (Rail.yfit), the towns before it on the way.
    // No town has room for one: a halt in the country, a yard on land along the way
    // (within the grade from the joint it starts at: a town too high or too low for that is passed over, a halt is level with the
    // land where it stands, 30 cells of a bank or a cutting at most)
    const Jo = v === 1 ? ja : jz, room = (x, z) => RD_CLS[7].sl * .8 * (Math.hypot(x - Jo.x, z - Jo.z) - this.yU({ tk: 2 }) - TR_E - 150);
    const cand = C.filter(o => (v === 1 ? o.f > .3 : o.f < .7) && Math.abs(o.s.y - Jo.y) <= room(o.s.x, o.s.z)).sort((p, q) => v === 1 ? q.f - p.f : p.f - q.f).slice(0, 3), nt = cand.length;
    halts: for (const f of [.5, .4, .6, .3, .7]) for (const l of [0, 400, -400, 800, -800, 1200, -1200]) {
      const g = v === 1 ? f : 1 - f, x = Math.round(ax + (zx - ax) * g - ez * l), z = Math.round(A.z + (Z.z - A.z) * g + ex * l); let ok = true, sum = 0, n = 0, lo = 1e9, hi = -1e9;
      for (let u = -1050; u <= 1050 && ok; u += 150) { const y = T.natC(x + ex * u, z + ez * u); sum += Math.max(y, WL + 4); n++; lo = Math.min(lo, y); hi = Math.max(hi, y); if (y < WL - 3) ok = false; }   // (dry land or shallows: there the yard stands on a bank)
      if (!ok || hi - lo > 90) continue;   // (and no hillside)
      const gy = sum / n, rm = room(x, z), y = Math.round(clamp(gy, Jo.y - rm, Jo.y + rm)); if (rm < 0 || Math.abs(y - gy) > 30) continue;
      cand.push({ f: g, s: { stub: 1, kind: 0, R: 0, x, z, y, gx: Math.floor(x / ST_G), gz: Math.floor(z / ST_G), name: this.trHalt(T, b, i, v, C) } });
      if (cand.length >= nt + 4) break halts;
    }
    for (const c of cand) {
      const E = c.s, J = v === 1 ? ja : jz, dx = (v === 1 ? E.x - J.x : J.x - E.x), dz = (v === 1 ? E.z - J.z : J.z - E.z), dl = Math.hypot(dx, dz) || 1, q0 = v === 1 ? this.yterm(E, -dx / dl, -dz / dl, h, h, 2, ring) : this.yterm(E, dx / dl, dz / dl, h, h, 2, ring);
      if (v === 1) q0.sP = -h; const y = this.yfit(T, N, q0, 2, O, ring); if (!y) { this.why = 'tr-yard'; continue; }
      const tm = C.filter(o => v === 1 ? o.f < c.f - .12 : o.f > c.f + .12), r = v === 1 ? lay(tm, [{ j: ja }, { q: y[0] }], [E], { x: ax, z: A.z }, E) : lay(tm, [{ q: y[0] }, { j: jz }], [E], E, { x: zx, z: Z.z });
      if (r) return r;
    }
    return null;
  },
  // the name of a halt where a trunk line ends in the country: one of the country around (the nearest town's kind of names)
  trHalt(T, b, i, v, C) {
    const s0 = C.length ? C[0].s : null, st = ST_STYLES[s0 ? s0.style : Object.keys(ST_STYLES)[0]], N = s0 && s0.cu && CULT_BY[s0.cu].names || st.names;
    const a = Math.floor(hash2(b * 3 + v, i, T.s + 545) * N[0].length); let c = Math.floor(hash2(b * 3 + v, i, T.s + 546) * N[1].length), name = N[0][a] + N[1][c];
    for (let n = 0; n < N[1].length && C.some(o => o.s.name === name); n++) { c = (c + 1) % N[1].length; name = N[0][a] + N[1][c]; }
    return name;
  },
  // WHICH PIECES ARE BUILT. A piece can run through (P: variant 0 can be laid), end at a terminus (variant 1: its west joint open) or
  // start at one (variant 2). A line is a chain: a piece that starts at a terminus, pieces that run through, a piece that ends at one.
  // Joint k is fed from the west when the piece before it starts a line there or passes one on that is fed from the west itself; and
  // from the east likewise. A piece runs through where both its joints are fed and it can; where only one is (or it cannot run
  // through) it ends the line at its terminus if it has one, and where it has none the line ends a piece earlier: the piece before
  // it sees that this one feeds nothing. So the question goes along the corridor only as far as pieces fail to end a line, one way
  // at a time (never back), and every piece gets the same answer whoever asks first.
  trP(T, b, k) { return !!this.trVar(T, b, k, 0); },
  // can piece k end a line (v = 1) or start one (v = 2)? Only a piece that could also run through, or whose other joint is dead: both
  // its neighbours may count on a piece with two live joints, and it cannot be the end of both their lines
  trEnd(T, b, k, v) { return (!this.trJ(T, b, v === 1 ? k + 1 : k).live || this.trP(T, b, k)) && !!this.trVar(T, b, k, v); },
  // is joint k fed from the west (w = 1: by piece k − 1), joint k + 1 from the east (w = 0: by piece k + 1)?
  trFed(T, b, k, w) {
    const I = this.init(T), M = I.tf || (I.tf = new Map()), key = b + ':' + k + ':' + w; let o = M.get(key); if (o != null) return !!o;
    const n = w ? k - 1 : k + 1; o = this.trJ(T, b, w ? k : k + 1).live && (this.trEnd(T, b, n, w ? 2 : 1) || this.trP(T, b, n) && this.trFed(T, b, n, w)) ? 1 : 0;
    M.set(key, o); return !!o;
  },
  // piece i of band b as it is built (or null)
  trPiece(T, b, i) {
    const I = this.init(T), M = I.tq || (I.tq = new Map()), key = b + ':' + i; if (M.has(key)) return M.get(key);
    const A = this.trJ(T, b, i).live, Z = this.trJ(T, b, i + 1).live; let r = null;
    if (A && Z) {
      if (this.trP(T, b, i)) {
        const w = this.trFed(T, b, i, 1), e = this.trFed(T, b, i, 0);
        r = w && e ? this.trVar(T, b, i, 0) : w && this.trEnd(T, b, i, 1) ? this.trVar(T, b, i, 1) : e && this.trEnd(T, b, i, 2) ? this.trVar(T, b, i, 2) : null;
      }
    } else if (A) {
      if (this.trEnd(T, b, i, 1) && this.trFed(T, b, i, 1)) r = this.trVar(T, b, i, 1);
    } else if (Z) {
      if (this.trEnd(T, b, i, 2) && this.trFed(T, b, i, 0)) r = this.trVar(T, b, i, 2);
    }
    M.set(key, r);
    if (r) for (const e of [0, 1]) if (r.jn[e]) { const o = M.get(b + ':' + (i + (e ? 1 : -1))); if (o) { (r.nb || (r.nb = [null, null]))[e] = o; (o.nb || (o.nb = [null, null]))[1 - e] = r; } }
    return r;
  },
  // the piece on beyond end e of piece r, or null
  trNb(T, r, e) { return r.jn && r.jn[e] ? this.trPiece(T, r.trb, r.tri + (e ? 1 : -1)) : null; },
  // every piece whose line may pass the rectangle (Rail.cand)
  trCand(T, x0, z0, x1, z1, out) {
    const band = TR_K * RL_G, m = TR_JX / 2 * RL_G + 740, zm = TR_ZR + TR_M;
    for (let b = Math.floor((z0 - zm) / band); b <= Math.floor((z1 + zm) / band); b++) for (let i = Math.floor((x0 - m) / RL_G); i <= Math.floor((x1 + m) / RL_G); i++) {
      const A0 = this.trJ0(T, b, i), Z0 = this.trJ0(T, b, i + 1);
      if (A0[0] - 740 > x1 || Z0[0] + 740 < x0 || Math.min(A0[1], Z0[1]) - zm > z1 || Math.max(A0[1], Z0[1]) + zm < z0) continue;
      const A = this.trJ(T, b, i), Z = this.trJ(T, b, i + 1); if (!A.live && !Z.live || A.x - 100 > x1 || Z.x + 100 < x0 || Math.min(A.z, Z.z) - TR_M > z1 || Math.max(A.z, Z.z) + TR_M < z0) continue;
      const r = this.trPiece(T, b, i); if (r && r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) out.push(r);
    }
    return out;
  },
  // does the railway r of a region come near a trunk line?
  // does a trunk line pass town s: a station of it there, or its track within TR_BY cells of the town's edge
  trBy(T, s) {
    const D = TR_RING(s) + TR_BY;
    for (const p of this.trCand(T, s.x - D, s.z - D, s.x + D, s.z + D, [])) { if (p.st.some(q => q.s === s)) return true; for (let j = 0; j < p.n; j += 2) if (Math.hypot(p.px[j] - s.x, p.pz[j] - s.z) < D) return true; }
    return false;
  },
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
  // out over a joint. A mark with v is passed at that speed, not stopped at (the limit of a yard: c, c1 are the cruise of the leg to
  // it and of the leg after it where that is not the line's; pre(t), at(t) are told the clock the leg to it begins, ends)
  trGo(B, marks, sEnd, vEnd, v0, Vc, W, RR, xin, xout) {
    let v = v0, first = xin ? 1 : 0;
    const leg = (to, v1, out, Vl = Vc) => { const P = this.trLeg(Math.abs(to - B.ls), v, v1, Vl).P; P.forEach((p, n) => { B.uni(p[0], p[1], p[2], RR, first | (out && n === P.length - 1 ? 2 : 0)); first = 0; }); B.ls = to; B.cm = B.cmOf(); v = v1; };
    let Vz = Vc;   // (the cruise of the next leg: a mark may set another one for the leg after it, m.c1, or for the leg to it, m.c)
    for (const m of marks) {
      if (m.pre) m.pre(B.t); leg(m.s, m.v || 0, 0, m.c || Vz); Vz = m.c1 || Vc; if (m.at) m.at(B.t);
      if (m.v == null && m.k >= 0) B.stand(W, m.k);
    }
    if (sEnd != null) leg(sEnd, vEnd, xout, Vz);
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
  // out over the same joint with the other wave. The time between the two is what the waves leave, and a terminus takes one train
  // every TR_H seconds, so its yard must be clear of one train TR_YC seconds before the next comes to it. The yard has a limit
  // of its own (TR_VY, the speed of its turnouts) from the moment the head of a train comes to it until its tail has left, whatever
  // the line runs at: so the time a train holds the yard does not depend on how the spare time is spent. The spare time goes, in
  // this order: to standing at the terminus as long as the yard allows; to a slower run on the open line (not under TR_VLO where
  // the piece has stations between); to standing at those stations; with no station, to a still slower run (TR_VMIN).
  // [{ ev, P, ph, Vc, W, Tt: the time a train holds the yard }, …]: as many trains as are on the piece at once, TR_H apart; null: no
  // plan fits (before, the spare time was run off at one slow speed all the way into the yard: at 19 cells a second a train held
  // the yard 306 seconds of every 300, and the next one met its tail on the crossover, seed 20261129)
  trDeadPlan(r, e) {
    const L = (r.n - 1) * RD_STEP, d0 = e ? 1 : -1, sJ = e ? 0 : L, ns = r.st.length, kT = e ? ns - 1 : 0, c = r.st[kT].i * RD_STEP - LN_LC / 2, mT = e ? c + LN_LC + RL_GAP + RL_U : c - RL_GAP;
    // where the loco's +s end is when the head comes to the yard's limit on the way in, when the tail leaves it on the way out
    const yd = r.yd[e], zi = e ? L - yd : yd + RL_U, zo = e ? L - yd - RL_LEN + RL_U : yd + RL_LEN, mi = this.trMarks(r, d0), mo = this.trMarks(r, -d0), n = mi.length;
    const li = n ? mi[n - 1].s : sJ, lo_ = n ? mo[0].s : sJ, zin = (zi - li) * d0 > 60 && (mT - zi) * d0 > 60, zout = (zo - lo_) * d0 > 60;
    const build = (Vc, ex, W) => {
      let ti = 0, to = 0; const B = this.lnB(r, sJ, d0, { d: d0, y: ['P', 'P'] }), M = mi.slice();
      if (zin) M.push({ s: zi, v: TR_VY, c1: TR_VY, at: t => ti = t }, { s: mT, k: -1 }); else M.push({ s: mT, k: -1, pre: t => ti = t });   // (a station right before the yard: the yard is held from the moment the train leaves it)
      this.trGo(B, M, null, 0, TR_VJ, Vc, W, B.R, 1, 0);
      const ta = B.t; B.runRound(e, kT); if (ex > 0) B.stand(ex, kT); const td = B.t, O = mo.slice();
      if (zout) O.unshift({ s: zo, v: TR_VY, c: TR_VY, at: t => to = t });
      this.trGo(B, O, sJ, TR_VJ, 0, Vc, W, B.R, 0, 1); if (!zout) to = B.t;
      return { B, ta, td, occ: to - ti };
    };
    const o0 = build(RL_V, 0, RL_DW), D0 = o0.B.t, je = e ? 0 : 1, X = (((this.trWave(r, -d0, je) - this.trWave(r, d0, je) - D0) % TR_H) + TR_H) % TR_H, want = D0 + X;
    if (o0.occ > TR_H - TR_YC) return null;
    let ex = Math.min(X, TR_H - TR_YC - o0.occ), Vc = RL_V, W = RL_DW; const time = (v, w) => build(v, ex, w).B.t, lo0 = n ? TR_VLO : TR_VMIN;
    if (X - ex > 1e-6) {
      if (time(lo0, W) <= want) { Vc = lo0; if (!n && want - time(lo0, W) > 1e-6) return null; if (n) W += (want - time(lo0, W)) / (2 * n); }
      else { let lo = lo0, hi = RL_V; for (let it = 0; it < 50; it++) { const m = (lo + hi) / 2; if (time(m, W) > want) lo = m; else hi = m; } Vc = hi; }
    }
    ex += want - time(Vc, W);   // (what the search left: a rounding)
    const o = build(Vc, ex, W), B = o.B, D = B.t, m = Math.max(1, Math.ceil(D / TR_H - 1e-9)), P = m * TR_H; if (P - D > 1e-9) B.gap(P - D);
    const ph = -this.trWave(r, d0, je), tr = []; for (let j = 0; j < m; j++) tr.push({ ev: B.ev, P, ph: ph + j * TR_H, Vc, W, Tt: o.occ });
    return tr;
  },
  trTT(r) {
    const L = (r.n - 1) * RD_STEP, tr = r.jn[0] && r.jn[1] ? [this.trThruPlan(r, 1), this.trThruPlan(r, -1)] : this.trDeadPlan(r, r.jn[0] ? 1 : 0);   // (a terminus at end 1 when the joint is at end 0)
    return { ln: 1, L, tr, m: tr.length, P: tr[0].P, ph: 0, ev: tr[0].ev, seg: [] };
  },
});

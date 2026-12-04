// ---------- the town underground ----------
// Every town and city has a second level under its streets, a pure function of its plan (34_settle.js) like everything else there:
//  · the street net of the plan (Urban.graph of P.sg, cut where a building was put over a street) is the net of the tunnels: a brick
//    collector with a water channel and two walkways under the broad streets, a concrete service tunnel with pipes and cables under
//    the narrow ones. Both run under the middle of their street, UG.F cells (5.2 m) under it, and stay inside the level disc of the town;
//  · where three or more streets meet the tunnels meet in a chamber; some chambers are utility rooms (pumps, switchgear, valves, stores);
//  · manholes: a cast iron cover in the carriageway over every chamber, over each dead end and along every long tunnel, with a lined
//    shaft and rungs down to the walkway. The cover is the only way between the street and the tunnel for whoever is not inside a house:
//    a contextual action (the green button, E, a double pinch in VR) climbs down or up (Under.cl);
//  · every town building with stairs (49_dwell.js) has a basement: the stairwell goes down one more storey, and a passage from the
//    basement's front wall runs under the pavement and down a steep stair into the tunnel of its street.
// lay(P) plans it once per plan (P.ugL, never stored); draw() writes the blocks of one column from Settle.draw before the buildings,
// so the ground floor of a building and its stairs (Dwell.draw) are drawn over it. The far tiles and the maps never show it.
// The police (79_law.js) follow the player under the ground only if an officer saw them go in; hidden there (or anywhere out of sight)
// the hunt forgets one unit a minute (Law.forget).
const UG_LADDER_GW = 66;   // the rungs of a shaft hang on a stile from the floor (before: in mid-air where the shaft opens into a tunnel or a room)
const UG_PROP_GW = 90;   // the pipe of a pump rises from the floor to the ceiling (before: an elbow of it three cells over the pump, on nothing)
// F: the walkway under the street (cells down from the street level); SI / SI0: the inner half width of a service tunnel (narrow streets
// get the smaller one, so that it stays under the carriageway); CI: of a collector, under streets of a half width of CW and more;
// SH: the clear height of a service tunnel; CH + CA: the walls of a collector and the rise of its vault; CC: the half width of its channel;
// WB: the lining round a tunnel; MH: a manhole every MH cells of a tunnel, never closer than MHD to another; PAS: how far a passage
// looks for the tunnel of its street; RIM: how far inside the town's radius the tunnels end
// D: how far under the level of the town the ground begins for somebody (the old rule, kept as the first, cheap half of the new one);
// SKY: how far the light of the sky floods through the air from an open column; SKH: a column with nothing over a cell for so many cells is
// open to the sky there (a viaduct higher than that is no roof); SKQ, SKT: the answer is kept per cube of SKQ cells for SKT frames; SKN: a dark
// answer holds for the cells its flood went through that are no further than this from where it began (the reach left is SKY − SKN)
const UG = { F: 26, SI: 4, SI0: 3, CI: 7, CW: 18, SH: 12, CH: 11, CA: 3, CC: 2.5, WB: 1.5, MH: 80, MHD: 16, PAS: 40, RIM: 24, D: 6, SKY: 56, SKH: 64, SKQ: 4, SKT: 20, SKN: 8 };
const UG_ROOMS = ['pump', 'power', 'valve', 'store'];
const Under = {
  // ---- the plan ----
  // does the town of plan P build the whole rectangle? (Settle.draw builds a column only for the town that owns its settlement cell,
  // and the plan of a big town reaches over into the cells of its neighbours, where none of it is built)
  own(P, x0, z0, x1, z1) { const T = P.L && P.L.T; if (!T) return true; for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const s = Settle.at(T, x, z); if (!s || s.plan !== P) return false; } return true; },
  key(gx, gz) { return (gx + 32768) * 65536 + gz + 32768; },
  lay(P) {
    if (P.ugL !== undefined) return P.ugL;
    P.ugL = null; if (!P.ug || !P.sg || !P.sg.length || typeof Urban === 'undefined') return null;
    const m = P.m, S = P.S, R = S >> 1, cx = P.ox + R, cz = P.oz + R, Rc = R - UG.RIM, gy = P.y, F = gy - UG.F;
    const mk = (x, z) => { const i = Math.round(x - P.ox), j = Math.round(z - P.oz); return i < 0 || j < 0 || i >= S || j >= S ? 0 : m[j * S + i]; };
    const street = v => v === SM.ROAD || v === SM.LINE || v === SM.PLAZA;
    const G = Urban.keep(P, P.sg.map(g => [g[0] + P.ox, g[1] + P.oz, g[2] + P.ox, g[3] + P.oz, g[4], g[7]]), street);
    if (!G.length) return null;
    const g = Urban.graph(G, null, 1), U = { F, gy, E: [], N: [], C: [], M: [], B: [], Q: [], idx: new Map(), seed: P.L && P.L.seed | 0, lad: P.ug >= UG_LADDER_GW ? 1 : 0 };
    // the tunnels: every edge of the street net clipped to the disc of radius Rc
    const nid = new Map(), node = (k, x, z) => { if (k >= 0 && nid.has(k)) return nid.get(k); const i = U.N.length; U.N.push({ x, z, e: [] }); if (k >= 0) nid.set(k, i); return i; };
    for (const e of g.E) {
      if (e.w < 3) continue; const A = g.N[e.a], B = g.N[e.b];
      let ax = A.x, az = A.z, bx = B.x, bz = B.z; const dx = bx - ax, dz = bz - az, qa = dx * dx + dz * dz; if (qa < 4) continue;
      const fx = ax - cx, fz = az - cz, qb = 2 * (fx * dx + fz * dz), qc = fx * fx + fz * fz - Rc * Rc, D = qb * qb - 4 * qa * qc; if (D <= 0) continue;
      const t0 = Math.max(0, (-qb - Math.sqrt(D)) / (2 * qa)), t1 = Math.min(1, (-qb + Math.sqrt(D)) / (2 * qa)); if (t1 - t0 < .02 || (t1 - t0) * Math.sqrt(qa) < 6) continue;
      const ca = t0 > 0, cb = t1 < 1; bx = ax + dx * t1; bz = az + dz * t1; ax += dx * t0; az += dz * t0;
      const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, k = e.w >= UG.CW ? 1 : 0, hin = k ? UG.CI : clamp(Math.floor(e.w) - 1, UG.SI0, UG.SI);
      const a = node(ca ? -1 : e.a, ax, az), b = node(cb ? -1 : e.b, bx, bz), i = U.E.length;
      U.E.push({ t: 0, ax, az, bx, bz, ux, uz, nx: -uz, nz: ux, len, k, hin, w: e.w, a, b }); U.N[a].e.push(i); U.N[b].e.push(i);
    }
    if (!U.E.length) return null;
    const H = (x, z, s) => hash2(Math.round(x), Math.round(z), (U.seed ^ s) | 0);
    // the chambers where three or more tunnels meet: the bigger the tunnels, the bigger the chamber; some are utility rooms
    for (const q of U.N) {
      if (q.e.length < 3) continue; let hm = 0, wm = 99, cm = 0;
      for (const i of q.e) { const e = U.E[i]; hm = Math.max(hm, e.hin); wm = Math.min(wm, e.w); cm = Math.max(cm, e.k ? UG.CH + UG.CA : UG.SH); }
      const hs = Math.min(hm + 4, Math.max(hm + 1, Math.floor(wm) + 2)), r = H(q.x, q.z, 0x5ab), kind = r < .16 ? UG_ROOMS[(r / .16 * 4) | 0] : '';
      const c = { t: 1, x: q.x, z: q.z, hs, kind, ceil: F + (kind ? 16 : cm + 1), col: !kind && hs >= 9, fix: P.ug >= UG_PROP_GW ? 1 : 0 };
      q.c = c; U.C.push(c);
    }
    // manholes: a 4 × 4 shaft whose cover lies in the carriageway (every cell of it on the street), rungs on its outer side
    const mh = (x, z, sx, sz, how) => {
      const x0 = Math.round(x - 2), z0 = Math.round(z - 2);
      for (const o of U.M) if (Math.hypot(o.x0 - x0, o.z0 - z0) < UG.MHD) return;
      for (let j = -1; j <= 4; j++) for (let i = -1; i <= 4; i++) { const v = mk(x0 + i, z0 + j); if (v !== SM.ROAD && v !== SM.LINE) return false; }   // (a square has its fountains and benches)
      if (!this.own(P, x0 - 1, z0 - 1, x0 + 4, z0 + 4)) return false;
      U.M.push({ t: 2, x0, z0, x: x0 + 2, z: z0 + 2, sx, sz, how, i: U.M.length }); return true;
    };
    const ax2 = (vx, vz) => Math.abs(vx) >= Math.abs(vz) ? [Math.sign(vx) || 1, 0] : [0, Math.sign(vz) || 1];
    for (const c of U.C) { const sx = H(c.x, c.z, 0x31) < .5 ? -1 : 1, sz = H(c.x, c.z, 0x32) < .5 ? -1 : 1, o = c.hs - 3; if (mh(c.x + sx * o, c.z + sz * o, sx, 0, 'room')) c.mq = [sx, sz]; }   // mq: the corner of the shaft, kept free
    for (const q of U.N) if (q.e.length === 1) { const e = U.E[q.e[0]], at = e.a === U.N.indexOf(q) ? 3 : e.len - 3, sd = H(q.x, q.z, 0x33) < .5 ? -1 : 1, l = sd * (e.hin - 2); mh(e.ax + e.ux * at + e.nx * l, e.az + e.uz * at + e.nz * l, ...ax2(e.nx * sd, e.nz * sd), 'end'); }
    for (const e of U.E) {
      const n = Math.floor(e.len / UG.MH);
      for (let k = 1; k <= n; k++) { const at = k * e.len / (n + 1), sd = H(e.ax + at, e.az, 0x34 + k) < .5 ? -1 : 1, l = sd * (e.hin - 2); mh(e.ax + e.ux * at + e.nx * l, e.az + e.uz * at + e.nz * l, ...ax2(e.nx * sd, e.nz * sd), e.k ? 'col' : 'svc'); }
    }
    // the basements: every building whose stairs go down (Dwell.lay sets bm), and its passage to the tunnel under its street
    // is a cell in a tunnel or a chamber: only the pieces whose reach touches its 32-cell bucket are asked (this used to build the list of
    // every tunnel and chamber of the town for every cell asked and look through all of it: a second of a city's first column)
    const TI = new Map(); for (const o of U.E.concat(U.C)) {
      const r = (o.t ? o.hs : o.hin) + 1, x0 = o.t ? o.x - r : Math.min(o.ax, o.bx) - r, z0 = o.t ? o.z - r : Math.min(o.az, o.bz) - r, x1 = o.t ? o.x + r : Math.max(o.ax, o.bx) + r, z1 = o.t ? o.z + r : Math.max(o.az, o.bz) + r;
      for (let gz = Math.floor(z0 / 32); gz <= Math.floor(z1 / 32); gz++) for (let gx = Math.floor(x0 / 32); gx <= Math.floor(x1 / 32); gx++) { const k = this.key(gx, gz); let a = TI.get(k); if (!a) TI.set(k, a = []); a.push(o); }
    }
    const inT = (x, z) => { const a = TI.get(this.key(Math.floor(x / 32), Math.floor(z / 32))); return !!a && !!this.inside({ t: a }, x, z); };
    for (const b of P.bld) {
      const d = typeof Dwell !== 'undefined' && Dwell.lay(P, b); if (!d || !d.bm) continue;
      const v = d.base, Bs = gy + v.y0 - d.fh, st = d.st, B = { t: 3, b, d, x0: v.x0, z0: v.z0, x1: v.x1, z1: v.z1, Bs, yb: gy + v.y0 };
      const fr = st.pt, foot = fr(Math.max(1, st.u0 - 2), st.e - (st.SW >> 1)); B.foot = foot; B.door = d.pt(d.mid, -3);
      B.keep = st.rect(st.u0 - 6, st.e - 2 * st.SW - 1, st.uE + 1, st.e + 1);
      U.B.push(B);
      // K: the first cell of the tunnel in front of the door; the ns steps of the stair end just before it, on the level of the walkway
      let K = 0; for (let s = 2; s <= UG.PAS && !K; s++) {
        const [x, z] = d.pt(d.mid, -s), [x1, z1] = d.pt(d.mid - 1, -s); if (inT(x, z) || inT(x1, z1)) { K = s; break; }
        if ([-3, 0, 2].some(u => { const v = mk(...d.pt(d.mid + u, -s)); return v === SM.BLD || v === SM.WATER; })) break;   // never under another building or a canal
      }
      const ns = Math.ceil((Bs - F) / 2); if (Bs < F || K < ns + 1) continue;
      const Q = { t: 4, B, d, K, Bs, ns, x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9 };
      for (let s = 0; s <= K; s++) for (let u = d.mid - 3; u <= d.mid + 2; u++) { const [x, z] = d.pt(u, -s); Q.x0 = Math.min(Q.x0, x); Q.z0 = Math.min(Q.z0, z); Q.x1 = Math.max(Q.x1, x); Q.z1 = Math.max(Q.z1, z); }
      if (!this.own(P, Q.x0, Q.z0, Q.x1, Q.z1)) continue;
      const [ex, ez] = d.pt(d.mid, -K); Q.ex = ex; Q.ez = ez; B.q = Q; U.Q.push(Q);
    }
    // the index: every piece by the 32-cell buckets its reach touches
    const add = (o, x0, z0, x1, z1) => { for (let gz = Math.floor(z0 / 32); gz <= Math.floor(z1 / 32); gz++) for (let gx = Math.floor(x0 / 32); gx <= Math.floor(x1 / 32); gx++) { const k = this.key(gx, gz); let a = U.idx.get(k); if (!a) U.idx.set(k, a = { t: [], m: [], b: [], q: [] }); a[o.t === 2 ? 'm' : o.t === 3 ? 'b' : o.t === 4 ? 'q' : 't'].push(o); } };
    for (const e of U.E) { const r = e.hin + UG.WB + 1; add(e, Math.min(e.ax, e.bx) - r, Math.min(e.az, e.bz) - r, Math.max(e.ax, e.bx) + r, Math.max(e.az, e.bz) + r); }
    for (const c of U.C) { const r = c.hs + UG.WB + 1; add(c, c.x - r, c.z - r, c.x + r, c.z + r); }
    for (const o of U.M) add(o, o.x0 - 1, o.z0 - 1, o.x0 + 4, o.z0 + 4);
    for (const B of U.B) add(B, B.x0, B.z0, B.x1, B.z1);
    for (const Q of U.Q) add(Q, Q.x0, Q.z0, Q.x1, Q.z1);
    return P.ugL = U;
  },
  pal(L) {
    if (L._ugP) return L._ugP; const b = (m, c) => L.bid(m, c), B = L.B;
    return L._ugP = { lin: b(MAT.concrete, '#a9a59c'), lin2: b(MAT.concrete, '#8d8a83'), brick: b(MAT.brick, '#8a5a44'), brick2: b(MAT.brick, '#74493a'), walk: b(MAT.concrete, '#9a968e'), bed: b(MAT.stone, '#5a5650'),
      water: B.swater || B.water, glow: b(MAT.glow, '#ffe2a8'), green: b(MAT.glow, '#7fe08a'), red: b(MAT.glow, '#ff6a50'), rung: b(MAT.metal, '#8a8c90'),
      cover: b(MAT.metal, '#6e7178'), cover2: b(MAT.metal, '#5c5f66'), frame: b(MAT.metal, '#9a9ea6'), pipeW: b(MAT.metal, '#3f6f9f'), pipeG: b(MAT.metal, '#d8b040'), cable: b(MAT.plain, '#2a2a2e'),
      pump: b(MAT.metal, '#3b78b8'), cab: b(MAT.metal, '#8a9096'), wheel: b(MAT.metal, '#b8372c'), crate: b(MAT.wood, '#8a6a44'), crate2: b(MAT.wood, '#a07a4c'), boiler: b(MAT.metal, '#c4c2bc'),
      bfloor: b(MAT.concrete, '#b4b0a6'), bwall: b(MAT.concrete, '#c8c2b4'), shelf: b(MAT.wood, '#6e5238') };
  },
  // ---- the blocks of a column (Settle.draw, before the buildings) ----
  draw(L, P, X0, Z0, put) {
    const U = this.lay(P); if (!U) return;
    const A = U.idx.get(this.key(X0 >> 5, Z0 >> 5)); if (!A) return;
    const C = this.pal(L), F = U.F, gy = U.gy, ln = (x, z, y0, y1, id) => { for (let y = y0; y <= y1; y++) put(x, y, z, id); };
    // 1. tunnels and chambers, 4. the shafts over them (per cell, they need to know the tunnel under them)
    for (let z = Z0; z < Z0 + 16; z++) for (let x = X0; x < X0 + 16; x++) {
      let ci = -1, wt = -1, ch = 0, gut = 0, pipe = 0, deep = 0, lamp = 0, brick = 0, room = null, pil = 0;
      for (const o of A.t) {
        if (o.t === 0) {
          const px = x + .5 - o.ax, pz = z + .5 - o.az, t = px * o.ux + pz * o.uz; if (t < -o.hin - 3 || t > o.len + o.hin + 3) continue;
          const l = px * o.nx + pz * o.nz, d = t < 0 ? Math.hypot(t, l) : t > o.len ? Math.hypot(t - o.len, l) : Math.abs(l);
          if (d < o.hin) {
            const c = o.k ? F + UG.CH + Math.round(UG.CA * Math.sqrt(Math.max(0, 1 - (d / o.hin) * (d / o.hin)))) : F + UG.SH; if (c > ci) ci = c;
            if (d < o.hin - 1) deep = 1; if (o.k) { brick = 1; if (d < UG.CC) ch = 1; } else if (Math.abs(l) < .5 && t >= 0 && t <= o.len) gut = 1;
            if (d < .8 && ((t % (o.k ? 16 : 12)) + 16) % (o.k ? 16 : 12) < 1) lamp = 1;
            if (!o.k && t >= 0 && t <= o.len && Math.abs(l) >= o.hin - 1) pipe = l > 0 ? 1 : 2;
          } else if (d < o.hin + UG.WB) { const c = (o.k ? F + UG.CH : F + UG.SH) + 2; if (c > wt) wt = c; if (o.k) brick = 1; }
        } else {
          const dx = x + .5 - o.x, dz = z + .5 - o.z, ad = Math.max(Math.abs(dx), Math.abs(dz));
          if (ad < o.hs) { if (o.ceil > ci) ci = o.ceil; room = o; if (Math.abs(dx) < 1 && Math.abs(dz) < 1) lamp = 1; if (o.col && Math.abs(Math.abs(dx) - o.hs / 2) < 1 && Math.abs(Math.abs(dz) - o.hs / 2) < 1 && !(o.mq && dx * o.mq[0] > 0 && dz * o.mq[1] > 0)) pil = 1; }
          else if (ad < o.hs + UG.WB) { if (o.ceil + 2 > wt) wt = o.ceil + 2; }
        }
      }
      const lin = brick ? ((x + z) & 3 ? C.brick : C.brick2) : C.lin;
      if (ci >= 0) {
        put(x, F - 4, z, C.lin2);
        if (ch && !pil) { put(x, F - 3, z, C.bed); put(x, F - 2, z, C.water); put(x, F - 1, z, 0); }
        else { put(x, F - 3, z, C.lin2); if (gut) { put(x, F - 2, z, C.bed); put(x, F - 1, z, 0); } else { put(x, F - 2, z, C.lin2); put(x, F - 1, z, room ? C.lin : C.walk); } }
        for (let y = F; y < ci; y++) put(x, y, z, pil ? lin : 0);
        put(x, ci, z, lamp ? C.glow : lin); put(x, ci + 1, z, C.lin2);
        if (pipe && !deep && !room) { if (pipe === 1) { put(x, F + 8, z, C.pipeW); put(x, F + 6, z, C.pipeG); } else { put(x, F + 9, z, C.cable); put(x, F + 10, z, C.cable); } }
        if (room && room.kind && !deep && !ch) this.prop(room, x, z, F, put, C);
      } else if (wt >= 0) ln(x, z, F - 4, wt, lin);
      // the shafts: the cover in the street, the lined shaft, rungs on its outer side down to the walkway (a ladder down to the floor of a room)
      for (const M of A.m) {
        const i = x - M.x0, j = z - M.z0; if (i < -1 || i > 4 || j < -1 || j > 4) continue;
        const inner = i >= 0 && i <= 3 && j >= 0 && j <= 3, bot = ci >= 0 ? ci : F;
        if (!inner) { ln(x, z, ci >= 0 ? ci : F - 2, gy - 2, C.lin); continue; }
        if (ci < 0) { put(x, F - 2, z, C.lin2); put(x, F - 1, z, C.walk); }
        for (let y = Math.min(bot, F); y <= gy - 2; y++) if (y >= F) put(x, y, z, 0);
        const cor = (i === 0 || i === 3) && (j === 0 || j === 3); put(x, gy - 1, z, cor ? C.frame : (i + j) & 1 ? C.cover : C.cover2);
        const out = M.sx > 0 ? i === 3 : M.sx < 0 ? i === 0 : M.sz > 0 ? j === 3 : j === 0, mid = M.sx ? j === 1 || j === 2 : i === 1 || i === 2;
        if (out && mid) { const stile = U.lad && (M.sx ? j === 1 : i === 1); for (let y = stile ? F : F + 2; y <= gy - 3; y += stile ? 1 : 3) put(x, y, z, C.rung); }   // a steel ladder: a stile from the floor up holds every rung, also where the shaft opens into a tunnel or a utility room 16 cells high (no rung in mid-air)
      }
    }
    // 2. the basements: the stairwell of the house goes down into them (Dwell.draw); lamps under the ground floor, shelves, a boiler
    for (const B of A.b) {
      const xa = Math.max(X0, B.x0), xb = Math.min(X0 + 15, B.x1), za = Math.max(Z0, B.z0), zb = Math.min(Z0 + 15, B.z1); if (xa > xb || za > zb) continue;
      const d = B.d, Bs = B.Bs, yb = B.yb, k = B.keep;
      for (let z = za; z <= zb; z++) for (let x = xa; x <= xb; x++) {
        if (x === B.x0 || x === B.x1 || z === B.z0 || z === B.z1) { ln(x, z, Bs - 2, yb - 2, C.bwall); continue; }
        put(x, Bs - 2, z, C.lin2); put(x, Bs - 1, z, C.bfloor); for (let y = Bs; y <= yb - 2; y++) put(x, y, z, 0);
        const [u, w] = this.loc(d, x, z), kept = x >= k[0] - 1 && x <= k[2] + 1 && z >= k[1] - 1 && z <= k[3] + 1;
        if (u % 8 === 4 && w % 8 === 4 && !kept) put(x, yb - 2, z, C.glow);
        if (kept || Math.abs(u - d.mid) <= 3 && w <= 8) continue;   // the stairs and the way to the passage stay free
        if ((u === 1 || u === d.len - 2) && w >= 2 && w <= d.e - 1 && w % 6 < 3) ln(x, z, Bs, Bs + 6, w % 6 === 1 ? C.crate : C.shelf);
        else if (u >= 2 && u <= 4 && w >= d.e - 3 && w <= d.e - 1) ln(x, z, Bs, Bs + (u === 3 && w === d.e - 2 ? 13 : 8), C.boiler);
      }
    }
    // 3. the passages: from the basement's front wall under the pavement, then a stair of 2-cell steps down to the walkway of the tunnel
    for (const Q of A.q) {
      if (Q.x1 < X0 || Q.x0 > X0 + 15 || Q.z1 < Z0 || Q.z0 > Z0 + 15) continue;
      const d = Q.d, K = Q.K, Bs = Q.Bs, top = Bs + 11;
      for (let s = 0; s <= K; s++) for (let u = d.mid - 3; u <= d.mid + 2; u++) {
        const [x, z] = d.pt(u, -s); if (x < X0 || x > X0 + 15 || z < Z0 || z > Z0 + 15) continue;
        if (this.inside(A, x, z)) continue;   // the tunnel itself
        const side = u === d.mid - 3 || u === d.mid + 2, sy = s < K - Q.ns ? Bs : Math.max(F, Bs - 2 * (s - (K - Q.ns) + 1));
        if (side) { ln(x, z, Math.min(sy, Bs) - 2, top, C.lin); continue; }
        put(x, sy - 2, z, C.lin2); put(x, sy - 1, z, C.walk); for (let y = sy; y < top; y++) put(x, y, z, 0);
        put(x, top, z, s === (K >> 1) && (u === d.mid || u === d.mid - 1) ? C.glow : C.lin);
      }
    }
  },
  // the room things of a utility chamber, in its corners (never on a way through it)
  prop(c, x, z, F, put, C) {
    const dx = x + .5 - c.x, dz = z + .5 - c.z, ax = Math.abs(dx), az = Math.abs(dz), e = c.hs - 3.5; if (ax < 3 || az < 3 || ax > c.hs - 1 || az > c.hs - 1 || c.mq && dx * c.mq[0] > 0 && dz * c.mq[1] > 0) return;   // (not under the shaft)
    const r = Math.hypot(ax - e, az - e);
    if (c.kind === 'pump') { if (r < 1.9) for (let y = F; y < F + 7; y++) put(x, y, z, y === F + 6 ? C.lin : C.pump); else if (r < 2.6 && ax > e && az > e) for (let y = c.fix ? F : F + 9; y < (c.fix ? c.ceil : F + 10); y++) put(x, y, z, C.pipeW); }   // its riser, floor to ceiling
    else if (c.kind === 'power') { if (ax > c.hs - 2 || az > c.hs - 2) { if ((ax > c.hs - 2 ? az : ax) % 4 < 3) for (let y = F; y < F + 9; y++) put(x, y, z, y === F + 6 && ((x + z) & 1) ? C.green : y === F + 7 && !((x + z) % 3) ? C.red : C.cab); } }
    else if (c.kind === 'valve') { if (c.fix && e < 3.5) return; if (r < 1) for (let y = F; y < c.ceil; y++) put(x, y, z, C.pipeW); else if (c.fix ? r < 2.6 : Math.abs(r - 2) < .6) put(x, F + 5, z, C.wheel); }   // (the hand wheel sits on its pipe: a rim alone hung beside it, and in a small room with no pipe at all)
    else if (c.kind === 'store') { if (ax > e - 1.5 && az > e - 1.5 && r < 2.6) { const h = 2 + (hash2(x >> 1, z >> 1, 7) * 3 | 0) * 2; for (let y = F; y < F + h; y++) put(x, y, z, (x >> 1) + (z >> 1) + (y >> 1) & 1 ? C.crate : C.crate2); } }
  },
  // the building's own frame (u along the front, w inward) of a world cell: the inverse of Dwell's pt
  loc(d, x, z) {
    const v = d.base, dir = d.dir; let u, w;
    if (dir === 0) { u = x - v.x0; w = z - v.z0; } else if (dir === 1) { u = z - v.z0; w = v.x1 - x; } else if (dir === 2) { u = x - v.x0; w = v.z1 - z; } else { u = z - v.z0; w = x - v.x0; }
    return [d.mr ? d.len - 1 - u : u, w];
  },
  // is (x, z) inside a tunnel or a chamber of the bucket A (a chamber first: the tunnels run into it)
  inside(A, x, z) {
    for (const o of A.t) if (o.t === 1 && Math.max(Math.abs(x + .5 - o.x), Math.abs(z + .5 - o.z)) < o.hs) return o;
    for (const o of A.t) {
      if (o.t === 0) { const px = x + .5 - o.ax, pz = z + .5 - o.az, t = px * o.ux + pz * o.uz, l = px * o.nx + pz * o.nz, d = t < 0 ? Math.hypot(t, l) : t > o.len ? Math.hypot(t - o.len, l) : Math.abs(l); if (d < o.hin) return o; }
      else if (Math.max(Math.abs(x + .5 - o.x), Math.abs(z + .5 - o.z)) < o.hs) return o;
    }
    return null;
  },
  // the underground of the town at (x, z), or null (a village, the open land)
  at(T, x, z) {
    const s = T && Settle.at(T, x, z); if (!s || !s.plan || s.kind < 1) return null;
    const dx = x - s.x, dz = z - s.z; return dx * dx + dz * dz < s.R * s.R ? this.lay(s.plan) : null;
  },
  // what is at (x, z) at the walkway level: a tunnel or a chamber, a basement or a passage (for the place name and the hunt)
  what(U, x, z) {
    const A = U.idx.get(this.key(Math.floor(x) >> 5, Math.floor(z) >> 5)); if (!A) return null;
    const X = Math.floor(x), Z = Math.floor(z), o = this.inside(A, X, Z); if (o) return o;
    for (const B of A.b) if (X >= B.x0 && X <= B.x1 && Z >= B.z0 && Z <= B.z1) return B;
    for (const Q of A.q) if (X >= Q.x0 && X <= Q.x1 && Z >= Q.z0 && Z <= Q.z1) return Q;
    return null;
  },

  // ---- the player: down a manhole and up again ----
  // lab: what the green button offers ('down' standing on a cover, 'up' at the foot of a shaft); cl: the climb under way; inn: the player
  // is under the ground of a town; ent: where they went in ({ x, z }: the cover or the house door the police come to, foot: where one
  // arrives down there, M: the manhole); known: an officer saw them go in (79_law.js follows only then)
  lab: '', cl: null, inn: 0, ent: null, known: 0, fT: 0,
  reset() { this.lab = ''; this.cl = null; this.inn = 0; this.ent = null; this.known = 0; this.fT = 0; this.skM = this.skD = null; },
  U(o) { return this.at(Walk.w && Walk.w.T, o.x, o.z); },
  // is somebody (the player, an officer) under the ground of a town
  // (under the level of its streets AND shut off from the sky: the bed of a river under a bridge, a frozen pond, a pit, a quay are all lower
  // than the streets and are the open air)
  under(o) { const U = this.U(o); return !!U && o.y < U.gy - UG.D && !this.lit(Walk.w, o.x, o.y + 1, o.z); },
  // ---- under the ground or under the sky ----
  // Is the air of cell (x, y, z) joined to the open sky? The sky light of a voxel world (a column is lit from the top down to its first
  // block, and the light floods on through the air, a cell a step: 0fps.net "Voxel lighting", the flood fill of Seed of Andromeda,
  // Minecraft's sky light), asked for one cell: a breadth-first flood through the cells sight passes (air and water: what a ray of
  // Land.raycast passes), UG.SKY steps at most, that ends at the first cell with nothing over it for UG.SKH cells. So a roof is whatever shuts
  // the air in on every side (the ground over a tunnel, the floors over a basement) and nothing that merely stands overhead (a bridge deck,
  // a viaduct, a crown, a balcony, an awning: the flood goes out from under it). A column that is not loaded passes no light (the
  // answer of a read there would be made up). w: get(x, y, z), transp[id], has(x, z).
  sky(w, x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    const R = UG.SKY, N = 2 * R + 1, top = y + UG.SKH, lo = y - R, tr = w.transp, NO = 32767;
    const fl = this.skF || (this.skF = new Int16Array(N * N)), seen = this.skV || (this.skV = new Uint8Array(N * N * N)), Q = this.skQ || (this.skQ = new Int32Array(N * N * N));
    const air = (X, Y, Z) => { const id = w.get(X, Y, Z); return !id || tr[id] === 2; };
    // the lowest cell of a column with the sky over it (NO: none in reach, or the column is not there)
    const floor = (X, Z) => { const i = (Z - z + R) * N + X - x + R; let f = fl[i]; if (f === -NO) { f = NO; if (w.has(X, Z)) { let Y = top; while (Y >= lo && air(X, Y, Z)) Y--; if (Y < top) f = Y + 1; } fl[i] = f; } return f; };
    this.skD = null; fl.fill(-NO); if (y >= floor(x, z)) return true;
    seen.fill(0); let h = 0, t = 0, end = 1; Q[t++] = (R * N + R) * N + R; seen[Q[0]] = 2;
    for (let d = 0; d < R && h < t; d++, end = t) for (; h < end; h++) {
      const i = Q[h], dx = i % N, dz = (i - dx) / N % N, dy = (i - dx - dz * N) / (N * N);
      for (let k = 0; k < 6; k++) {
        const a = dx + (k === 0) - (k === 1), b = dy + (k === 2) - (k === 3), c = dz + (k === 4) - (k === 5), j = (b * N + c) * N + a; if (seen[j]) continue; seen[j] = 1;
        const X = x + a - R, Y = y + b - R, Z = z + c - R; if (Y < 0 || !w.has(X, Z) || !air(X, Y, Z)) continue;
        if (Y >= floor(X, Z)) return true; seen[j] = 2; Q[t++] = j;
      }
    }
    return false;
  },
  // the same, kept: one flood per cube of UG.SKQ cells per UG.SKT frames (a walker changes cell seven times a second), and a dark answer
  // for every cell its flood passed near its start (the player, the eye and the officers behind them in a tunnel share one flood)
  lit(w, x, y, z) {
    const D = this.skD, R = UG.SKY, N = 2 * R + 1;
    if (D && D.w === w && this.skT - D.t < UG.SKT) { const a = Math.floor(x) - D.x, b = Math.floor(y) - D.y, c = Math.floor(z) - D.z; if (Math.abs(a) + Math.abs(b) + Math.abs(c) <= UG.SKN && this.skV[((b + R) * N + c + R) * N + a + R] === 2) return false; }
    const q = UG.SKQ, k = Math.floor(x / q) + ',' + Math.floor(y / q) + ',' + Math.floor(z / q), M = this.skM || (this.skM = new Map()), e = M.get(k);
    if (e && e.w === w && this.skT - e.t < UG.SKT) return e.v;
    if (M.size > 256) M.clear(); const v = this.sky(w, x, y, z); M.set(k, { v, t: this.skT, w }); if (!v) this.skD = { w, x: Math.floor(x), y: Math.floor(y), z: Math.floor(z), t: this.skT }; return v;
  },
  skT: 0,
  // the manhole the player stands on (dir −1: down it) or at the foot of (dir 1: up it)
  find(p) {
    const U = this.U(p); if (!U) return null;
    const A = U.idx.get(this.key(Math.floor(p.x) >> 5, Math.floor(p.z) >> 5)); if (!A) return null;
    for (const M of A.m) {
      if (Math.max(Math.abs(p.x - M.x), Math.abs(p.z - M.z)) > 2.6) continue;
      if (Math.abs(p.y - U.gy) < 1.6) return { M, U, dir: -1 };
      if (p.y > U.F - 2.5 && p.y < U.F + 3) return { M, U, dir: 1 };
    }
    return null;
  },
  can() { const p = Walk.p; return !!p && !Walk.ride && !Sit.on && !p.fly && !Plane.go && !Law.frozen() && !this.cl; },
  btn() { return this.lab === 'down' ? `<button class="btn go" data-act="hatch">${tr('⬇️ В люк', '⬇️ Down the manhole')}</button>` : this.lab === 'up' ? `<button class="btn go" data-act="hatch">${tr('⬆️ Наверх', '⬆️ Climb out')}</button>` : ''; },
  emo() { return this.lab === 'down' ? '⬇️' : this.lab === 'up' ? '⬆️' : ''; },
  toggle() { const p = Walk.p, f = this.can() && this.find(p); if (f) this.climb(p, f); },
  climb(p, f) {
    const { M, U, dir } = f; this.cl = { M, dir, t: 0, T: dir < 0 ? 1.7 : 1.9, x0: p.x, z0: p.z, y0: p.y, y1: dir < 0 ? U.F : U.gy };
    p.vy = 0; Sfx.play('door', [M.x, U.gy, M.z]); this.lab = ''; Walk.refreshActs();
    if (dir < 0) this.went(p, M, U);
  },
  // going under the ground (down a manhole, or down the stairs into a basement): does the police see it?
  went(p, M, U) {
    let x = p.x, z = p.z, foot = [p.x, p.y, p.z];
    if (M) foot = [M.x, U.F, M.z];
    else { const o = this.what(U, p.x, p.z), B = o && (o.t === 3 ? o : o.t === 4 ? o.B : null); if (B) { x = B.door[0]; z = B.door[1]; foot = [B.foot[0], B.Bs, B.foot[1]]; } }
    const seen = Law.st !== 1 ? 0 : M ? this.spot(p) : Law.cops.some(o => !o.back && Math.hypot(o.x - p.x, o.z - p.z) < LAW.see * .5) ? 1 : 0;
    this.ent = { x, z, M, foot }; this.known = seen;
    if (Law.st === 1) toast(seen ? tr('🚨 Полиция видела, как вы ушли под землю: за вами идут', '🚨 The police saw you go underground: they are coming after you') : tr('🤫 Никто из полиции не видел, куда вы делись', '🤫 None of the police saw where you went'), 3200);
  },
  // an officer, a patrol car or a helicopter sees the player right now (nothing solid between them)
  spot(p) {
    const w = Walk.w, ex = p.x, ey = p.y + EYE, ez = p.z;
    const los = (x, y, z, r) => { const dx = ex - x, dy = ey - y, dz = ez - z, d = Math.hypot(dx, dy, dz); return d < r && (d < 2 || !w.raycast(x, y, z, dx / d, dy / d, dz / d, d - 1.5, 0)); };
    for (const o of Law.cops) if (!o.back && los(o.x, o.y + 8, o.z, LAW.see)) return 1;
    for (const c of Law.cars) if (!c.hid && c.units && c.units[0] && c.units[0].crew.some(o => o.cop) && los(c.x, c.y + 6, c.z, LAW.see2 * .6)) return 1;   // (a car whose crew is out sees nothing)
    for (const h of Law.H ? [Law.H, ...Law.air] : Law.air) if (h.k !== 'leave' && los(h.x, h.y, h.z, LAW.see2)) return 1;
    return 0;
  },
  // every frame (Walk.update): the climb, the green button, under the ground or not, the officers on the rungs
  tick(dt, p) {
    const c = this.cl; this.skT++;
    if (c) {
      c.t += dt; const k = Math.min(1, c.t / c.T), e = k * k * (3 - 2 * k), h = Math.min(1, c.t / .3);
      p.x = c.x0 + (c.M.x - c.x0) * h; p.z = c.z0 + (c.M.z - c.z0) * h; p.y = c.y0 + (c.y1 - c.y0) * e; p.vy = 0;
      if ((c.st = (c.st || 0) + dt) > .42) { c.st = 0; Sfx.play('step', [p.x, p.y, p.z]); }
      if (k >= 1) { this.cl = null; p.ground = true; if (c.dir > 0) Sfx.play('door', [p.x, p.y, p.z]); }
    }
    if ((this.fT -= dt) <= 0) { this.fT = .2; const f = this.can() && this.find(p), lab = f ? (f.dir < 0 ? 'down' : 'up') : ''; if (lab !== this.lab) { this.lab = lab; Walk.refreshActs(); } }
    const inn = this.under(p) ? 1 : 0;
    if (inn !== this.inn) { this.inn = inn; if (inn && !this.ent) this.went(p, null, this.U(p)); if (!inn) { this.ent = null; this.known = 0; } }
    for (const o of Law.cops) if (o.ugc) this.rung(o, dt);
  },
  // ---- the police (Law.hunt asks) ----
  // can officer o not see the player because the ground is between them (one is under it, the other not); a vehicle never sees under the ground
  blind(o) { return o ? this.inn !== (this.under(o) ? 1 : 0) : !!this.inn; },
  // the place in the street the hunt goes to while the player is under it: where they went in (null: the player is not under the ground)
  spotted() { return this.inn && this.ent ? [this.ent.x, this.ent.z] : null; },
  // where officer c runs: undefined — straight at the player as always; null — busy on the rungs; else [x, z]
  aim(c, p) {
    if (c.ugc) return null;
    const cu = this.under(c), E = this.ent;
    if (!this.inn && !cu) return undefined;
    if (this.inn && !cu) {
      if (!E) return undefined;
      if (!this.known) { const a = (c.ph || 0) + Law.t * .15; return [E.x + Math.sin(a) * 9, E.z + Math.cos(a) * 9]; }   // nobody saw: they look round the place where the player was lost
      if (Math.hypot(c.x - E.x, c.z - E.z) < (E.M ? 2.6 : 4)) { this.go(c, E.foot, E.M, -1); return null; }
      return [E.x, E.z];
    }
    const U = this.U(c); if (!U) return undefined;
    if (!this.inn) {   // the player is up again: the officer climbs out of the shaft nearest to them
      let M = null, bd = 1e9; for (const q of U.M) { const d = Math.hypot(q.x - p.x, q.z - p.z) + .3 * Math.hypot(q.x - c.x, q.z - c.z); if (d < bd) { bd = d; M = q; } }
      if (!M) return undefined;
      if (Math.hypot(c.x - M.x, c.z - M.z) < 2.6) { this.go(c, [M.x, U.gy, M.z], M, 1); return null; }
      return this.via(U, c, M.x, M.z);
    }
    return this.via(U, c, p.x, p.z);
  },
  // an officer climbs a shaft (M) down (dir −1) or up, or goes in through a house door to the foot of its basement stairs (no M)
  go(o, to, M, dir) { o.ugc = { t: 0, T: M ? 1.9 : 2.5, x0: o.x, z0: o.z, y0: o.y, to, M, dir }; o.cl = 1; o.gait = 0; if (M) Sfx.play('door', [M.x, o.y, M.z]); },
  rung(o, dt) {
    const c = o.ugc; c.t += dt; const k = Math.min(1, c.t / c.T);
    if (c.M) { const h = Math.min(1, c.t / .3), e = k * k * (3 - 2 * k); o.x = c.x0 + (c.M.x - c.x0) * h; o.z = c.z0 + (c.M.z - c.z0) * h; o.y = c.y0 + (c.to[1] - c.y0) * e; }
    o.gait = 0; if (o.inst) o.inst.arms = 5;
    if (k >= 1) { o.x = c.to[0]; o.y = c.to[1]; o.z = c.to[2]; o.ugc = null; o.cl = null; o.nv = null; o.blk = 0; if (o.inst) o.inst.arms = 0; }
  },
  // the next point on the way along the tunnels from officer c to (tx, tz): straight when near, else the next junction of the shortest way
  via(U, c, tx, tz) {
    if (Math.hypot(tx - c.x, tz - c.z) < 36) return [tx, tz];
    const t = now(); if (c.ugw && t - c.ugw[2] < 800 && Math.hypot(c.ugw[3] - tx, c.ugw[4] - tz) < 20) return c.ugw;
    const a = this.edge(U, c.x, c.z), b = this.edge(U, tx, tz); if (!a || !b || a.e === b.e) return [tx, tz];
    const n = U.N.length, D = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    D[a.e.a] = a.t; D[a.e.b] = Math.min(D[a.e.b], a.e.len - a.t);
    for (;;) {
      let k = -1, best = Infinity; for (let i = 0; i < n; i++) if (!done[i] && D[i] < best) { best = D[i]; k = i; }
      if (k < 0) break; done[k] = 1;
      for (const ei of U.N[k].e) { const e = U.E[ei], o = e.a === k ? e.b : e.a, nd = D[k] + e.len; if (nd < D[o]) { D[o] = nd; from[o] = k; } }
    }
    const ea = D[b.e.a] + b.t, eb = D[b.e.b] + b.e.len - b.t; let k = ea <= eb ? b.e.a : b.e.b; if (!isFinite(D[k])) return [tx, tz];
    const path = []; for (; k >= 0; k = from[k]) path.unshift(k);
    let q = U.N[path[0]]; for (const i of path) { q = U.N[i]; if (Math.hypot(q.x - c.x, q.z - c.z) > 3) break; }
    return c.ugw = [q.x, q.z, t, tx, tz];
  },
  // the tunnel nearest to (x, z) and how far along it the point lies
  edge(U, x, z) {
    let best = null, bd = 1e9;
    for (const e of U.E) { const px = x - e.ax, pz = z - e.az, t = clamp(px * e.ux + pz * e.uz, 0, e.len), d = Math.hypot(px - e.ux * t, pz - e.uz * t); if (d < bd) { bd = d; best = { e, t }; } }
    return best;
  },
  // caught under the ground: the officers bring the player up the nearest shaft into the street, where the car comes
  taken(cop) {
    if (!this.inn) return; const p = Walk.p, U = this.U(p); if (!U) return;
    let M = null, bd = 1e9; for (const q of U.M) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; M = q; } }
    if (!M) return;
    Law.fadeTo(() => { p.x = M.x; p.z = M.z; p.y = U.gy; p.vy = 0; if (cop) { cop.x = M.x + 2.6; cop.z = M.z; cop.y = U.gy; cop.ugc = null; cop.cl = null; } this.inn = 0; this.ent = null; this.known = 0; });
  },
  // the place name under the ground (Walk.roomHint)
  hint(p) {
    if (!this.inn) return ''; const U = this.U(p), o = U && this.what(U, p.x, p.z); if (!o) return tr('🕳️ Под землёй', '🕳️ Underground');
    if (o.t === 1) return o.kind === 'pump' ? tr('⚙️ Насосная', '⚙️ Pump room') : o.kind === 'power' ? tr('⚡ Электрощитовая', '⚡ Switch room') : o.kind === 'valve' ? tr('🔧 Камера задвижек', '🔧 Valve chamber') : o.kind === 'store' ? tr('📦 Склад', '📦 Store room') : tr('🕳️ Подземный узел', '🕳️ Tunnel junction');
    if (o.t === 0) return o.k ? tr('🕳️ Коллектор', '🕳️ Sewer') : tr('🔧 Технический тоннель', '🔧 Service tunnel');
    return o.t === 3 ? tr('📦 Подвал', '📦 Basement') : tr('🚪 Ход из подвала', '🚪 Basement passage');
  },
};

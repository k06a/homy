// ---------- seaplane docks: the islands and the shore towns joined by seaplanes, a pure function of the seed ----------
// The docks are the airports of the water and work like them (38_air.js), so the timetable, the flights, the board and the tickets are the
// same code:
//  1. A region of AIR_G cells has at most one dock, at a settlement on the water: an island town or village first, else a port town, the
//     bigger first. It lies on the shore just outside the settlement, away from the harbour of the ships (Port, 38_port.js) and wholly
//     inside its region, where the water in front of it is deep enough for the floats all along its lane.
//  2. The dock is a rectangle in its own frame, as an airport: u along the water lane, v towards the shore. The lane (v = 0, as long as a
//     runway), the taxi line (v = AIR_TW + DOCK_TS), the four moorings (u = AIR_ST, the plane's middle at v = DOCK_SV, its nose to the shore) with a
//     finger pier on the door side of each, the boardwalk along the shore (v = DOCK_SH) with the ticket kiosk in its middle, buoys at the
//     ends of the lane, lamps and a windsock.
//  3. The routes: a dock is joined to the next dock east, south, west and north of it, up to AIR_HOP regions away (Air.nb, Air.route).
//     Mooring k serves the route in direction k. Two seaplanes fly every route.
//  4. A flight is laid out by Air.fly like any other: pushed off the pier, a taxi along the taxi line to the end of the lane, the take-off
//     run on the water, the flight, the landing on the lane of the other dock and the taxi to its mooring. On the water the plane rides the
//     waves (Plane.step).
const DOCK_K = 4294967296, DOCK_SV = AIR_K.sea.sv, DOCK_SH = 292, DOCK_UL = AIR_RL + 40, DOCK_V0 = -80, DOCK_V1 = DOCK_SH + 30;   // the key offset of a dock (an airport's key + DOCK_K); the mooring (v); the boardwalk (v); the rectangle
// the door of a moored seaplane (v), its sill and the top of its floats over the water (AIRC.sea: DOCK_SV + (door middle − D / 2) / 4, floor / 4,
// floats[2] / 4; checked by tools/air.mjs test); the deck over the water
const DOCK_DOOR = DOCK_SV + 15.25, DOCK_FL = 15.5, DOCK_FT = 6.5, DOCK_DY = 3;
const DOCK_TS = 8;   // the taxi line lies this much further from the lane (the wings of a seaplane are 21.6 m)
Object.assign(Air, {
  dok(T) { return this.ok(T); },
  // ---- level 1: the dock of a region (cached; always computed at full detail) ----
  dsite(T, rx, rz) {
    const M = T._dock || (T._dock = new Map()), k = this.key(rx, rz) + DOCK_K; let D = M.get(k);
    if (D !== undefined) return D;
    const q0 = T.q, w0 = WL; T.q = 0; D = this.dok(T) ? this.dfind(T, rx, rz) : null; T.q = q0; WL = w0; M.set(k, D); return D;
  },
  dfind(T, rx, rz) {
    const C = [];
    for (let gz = rz * 4; gz < rz * 4 + 4; gz++) for (let gx = rx * 4; gx < rx * 4 + 4; gx++) {
      if (Settle.kmax(T, gx, gz) < 0) continue; const c = Settle.cell(T, gx, gz).s; if (c && (c.isl || c.sea)) C.push(c);
    }
    C.sort((a, b) => (b.isl ? 1 : 0) - (a.isl ? 1 : 0) || b.kind - a.kind || b.R - a.R);
    for (const s of C) { const D = this.dplace(T, s, rx, rz); if (D) return D; }
    return null;
  },
  // The place of the dock of settlement s: around it, the first deep water out from it. The lane, the moorings and the boardwalk stand in
  // deep water (turned a little to follow the shore, or a little further out), and a pier joins the boardwalk to the shore.
  dplace(T, s, rx, rz) {
    const X0 = rx * AIR_G, Z0 = rz * AIR_G, a0 = hash2(s.x, s.z, T.s + 961) * TAU, deep = (x, z) => T.natC(x, z) < WL0 - 3 && !T.pool;
    // Evaluate Port.site lazily only after deep-water & region-bounds checks pass (saves ~95% of Port.site sea-lane probes)
    let P = null, PH = null, pGot = 0;
    const ensurePort = () => {
      if (!pGot) {
        pGot = 1;
        P = typeof Port !== 'undefined' && Port.site ? Port.site(T, s.gx, s.gz) : null;
        PH = P ? [P.x + P.nx * P.PL, P.z + P.nz * P.PL] : null;
      }
      return P;
    };
    // the water samples, the corners first (most tries fail there)
    // (the boardwalk may stand in the shallows: only where the seaplanes go must be deep, the ways they taxi every 8 cells)
    const VW = DOCK_SV + 50, S = [[-DOCK_UL + 20, DOCK_V0 + 10], [DOCK_UL - 20, DOCK_V0 + 10], [-DOCK_UL + 20, VW], [DOCK_UL - 20, VW]];
    for (let v = DOCK_V0 + 10; v <= VW; v += 30) for (let u = -DOCK_UL + 20; u <= DOCK_UL - 20; u += 40) S.push([u, v]);
    const TL = AIR_TW + DOCK_TS;   // the taxi line: the wings of one on it clear of the wings of one on the lane
    for (let u = -AIR_RL; u <= AIR_RL; u += 8) S.push([u, -14], [u, 0], [u, 14], [u, TL]);
    for (let v = 0; v <= VW; v += 8) { for (const u of [-AIR_TX, AIR_TX]) S.push([u, v]); for (const u of AIR_ST) S.push([u - 18, v], [u, v], [u + 17, v]); }
    // deep water under all of them? The dry one is looked for where it is likeliest: the sample that turned the last try down goes first (the next
    // try is the same dock turned a little or further out), and the rest are asked far apart (steps of the golden ratio), not along a line
    const n = S.length, m = n - 4, Q = new Int32Array(n), gcd = (a, b) => b ? gcd(b, a % b) : a; let q = Math.round(m * .618); while (gcd(q, m) > 1) q++;
    for (let i = 0; i < n; i++) Q[i] = i < 4 ? i : 4 + (i - 4) * q % m;
    const wet = xz => { for (let i = 0; i < n; i++) { const k = Q[i], [qx, qz] = xz(S[k][0], S[k][1]); if (deep(qx, qz)) continue; for (; i > 0; i--) Q[i] = Q[i - 1]; Q[0] = k; return false; } return true; };
    // the harbour of the town and its lanes: a dock keeps off them (once the harbour is known this is asked before the water, which costs a thousand columns)
    const byPort = xz => { const [mx, mz] = xz(0, DOCK_SV / 2); return Math.hypot(mx - P.x, mz - P.z) < DOCK_UL + 420 || Math.hypot(mx - PH[0], mz - PH[1]) < DOCK_UL + 420; };
    for (let j = 0; j < 24; j++) {
      const a = a0 + j * TAU / 24, ox = Math.cos(a), oz = Math.sin(a); let sx = 0, sz = 0, r = s.R * .5;
      for (; r < s.R + 600; r += 8) { sx = s.x + ox * r; sz = s.z + oz * r; if (deep(sx, sz)) break; }
      if (r >= s.R + 600) continue;
      for (const out of [0, 80, 180, 300]) for (const tw of [0, .4, -.4, .8, -.8]) {
        const b = a + tw, nx = -Math.cos(b), nz = -Math.sin(b), dx = -nz, dz = nx, x = Math.round(sx + ox * out - nx * (DOCK_SH + 20)), z = Math.round(sz + oz * out - nz * (DOCK_SH + 20)), xz = (u, v) => [x + u * dx + v * nx, z + u * dz + v * nz];   // n: back towards the town
        const cs = [xz(-DOCK_UL, DOCK_V0), xz(DOCK_UL, DOCK_V0), xz(-DOCK_UL, DOCK_V1), xz(DOCK_UL, DOCK_V1)], x0 = Math.min(...cs.map(c => c[0])), x1 = Math.max(...cs.map(c => c[0])), z0 = Math.min(...cs.map(c => c[1])), z1 = Math.max(...cs.map(c => c[1]));
        if (x0 < X0 || z0 < Z0 || x1 >= X0 + AIR_G || z1 >= Z0 + AIR_G) continue;   // wholly inside the region
        if (PH && byPort(xz) || !wet(xz)) continue;   // deep water under the lane and the moorings
        let vs = 0; for (let v = DOCK_SH + 12; v <= DOCK_SH + 420; v += 4) { const [qx, qz] = xz(0, v); if (T.natC(qx, qz) >= WL0 + .5) { vs = v; break; } }   // the shore the pier reaches
        if (!vs) continue;
        ensurePort();
        if (PH && byPort(xz)) continue;   // the other side of the town from the harbour and its lanes
        // not in a settlement (its own included: the dock is just off it), not in a harbour, not at an airport
        let ok = true;
        for (const q of Settle.over(T, x0 - 300, z0 - 300, x1 + 300, z1 + 300, [])) {
          const [u, v] = this.duv0(x, z, dx, dz, nx, nz, q.x, q.z), du = Math.max(0, Math.abs(u) - DOCK_UL), dv = Math.max(0, DOCK_V0 - v, v - (DOCK_SH + 22));
          if (Math.hypot(du, dv) < q.R + 8) { ok = false; break; }
        }
        if (!ok) continue;
        for (const [qx, qz] of cs.concat([xz(0, DOCK_SH), xz(0, 0), xz(0, vs)])) if (P && Port.at(T, qx, qz) || this.at(T, qx, qz)) { ok = false; break; }
        if (!ok) continue;
        const [ex, ez] = xz(0, vs + 6), bx0 = Math.min(x0, Math.floor(ex) - 6), bx1 = Math.max(x1, Math.ceil(ex) + 6), bz0 = Math.min(z0, Math.floor(ez) - 6), bz1 = Math.max(z1, Math.ceil(ez) + 6);   // with the pier to the shore
        if (bx0 < X0 || bz0 < Z0 || bx1 >= X0 + AIR_G || bz1 >= Z0 + AIR_G) continue;
        return { dock: 1, key: this.key(rx, rz) + DOCK_K, rx, rz, s, name: s.name, x, z, y: WL0, nx, nz, dx, dz, vs, ky: DOCK_DY - 1, x0: bx0, z0: bz0, x1: bx1, z1: bz1, rv: 0, tw: TL, rt: [], I: null, cb: null, lb: null };
      }
    }
    return null;
  },
  duv0(x, z, dx, dz, nx, nz, px, pz) { const ex = px - x, ez = pz - z; return [ex * dx + ez * dz, ex * nx + ez * nz]; },
  // the dock whose rectangle holds (x, z), or null
  dat(T, x, z) {
    if (!this.dok(T)) return null; const rx = Math.floor(x / AIR_G), rz = Math.floor(z / AIR_G), M = T._dock; let c = T._drl;
    if (!c || c.rx !== rx || c.rz !== rz) { if (!(M && M.has(this.key(rx, rz) + DOCK_K)) && this.askRegion && this.askRegion(T, rx, rz)) return null; c = T._drl = { rx, rz, D: this.dsite(T, rx, rz) }; }
    const D = c.D; return D && x >= D.x0 && x <= D.x1 && z >= D.z0 && z <= D.z1 ? D : null;
  },
  dlabel(T, x, z) { const D = this.dat(T, x, z); if (!D) return ''; const [u, v] = this.uv(D, x, z); return Math.abs(u) <= DOCK_UL && v >= DOCK_V0 && v <= DOCK_V1 ? '🛩️ ' + tr('Гидропорт {0}', 'Seaplane dock {0}', D.name) : ''; },
  // ---- level 2: what the dock is made of ----
  dpal(L, D) {
    if (D.I) return D.I; const b = (m, c) => L.bid(m, c);
    return D.I = { deck: b(MAT.wood, '#a07a52'), post: b(MAT.wood, '#5c4630'), rail: b(MAT.plain, '#ece6d8'), wall: b(MAT.plain, '#f2efe6'), roof: b(MAT.metal, '#2f6f8f'), glass: b(MAT.glass, '#8fc4dc'),
      desk: b(MAT.wood, '#c9a77a'), sign: b(MAT.glow, '#3a7bd5'), lamp: b(MAT.glow, '#fff2c0'), steel: b(MAT.metal, '#7c828a'), orange: b(MAT.fabric, '#ff7a1a'), white: b(MAT.plain, '#f4f4f4'),
      gr: b(MAT.glow, '#ff3a2a'), gg: b(MAT.glow, '#3cff6a'), buoy: b(MAT.plain, '#f2c230'), tyre: b(MAT.plain, '#2a2a30') };
  },
  // the boxes in the frame: [u0, u1, v0, v1, y0, y1, id] (inclusive, y over the water); lod: the volumes only
  dparts(D, I, lod) {
    const P = [], bx = (u0, u1, v0, v1, y0, y1, id) => { if (u0 <= u1 && v0 <= v1 && y0 <= y1) P.push(u0, u1, v0, v1, y0, y1, id); }, H = DOCK_SH, y = DOCK_DY - 1, U = AIR_ST[3] + 40, ky = D.ky;
    if (lod) { bx(-12, 12, H + 8, H + 22, ky, ky + 14, I.wall); bx(-U, U, H, H + 7, y, y, I.deck); for (const s of AIR_ST) bx(s + 20, s + 27, DOCK_SV - 30, H - 1, y, y, I.deck); return P; }
    // the boardwalk along the shore and the finger piers, on posts; a rail on the water side but where a pier leaves it
    bx(-U, U, H, H + 7, y, y, I.deck);
    for (let u = -U; u <= U; u += 10) for (const v of [H, H + 7]) bx(u, u, v, v, -8, y - 1, I.post);
    for (let u = -U; u <= U; u += 5) if (!AIR_ST.some(s => u >= s + 18 && u <= s + 29) && Math.abs(u) > 1) bx(u, u, H, H, y + 1, y + 3, I.rail);
    for (const s of AIR_ST) if (true) { let u = -U, e = s + 19; }
    { let u0 = -U; for (const s of AIR_ST.concat([U + 30])) { bx(u0, Math.min(U, s + 18), H, H, y + 4, y + 4, I.rail); u0 = s + 29; } }
    for (const s of AIR_ST) {
      bx(s + 20, s + 27, DOCK_SV - 30, H - 1, y, y, I.deck);
      for (let v = DOCK_SV - 30; v < H; v += 10) for (const u of [s + 20, s + 27]) bx(u, u, v, v, -8, y - 1, I.post);
      for (let v = DOCK_SV - 24; v < H; v += 16) bx(s + 19, s + 19, v, v + 2, y - 2, y - 1, I.tyre);   // fenders on the mooring side
      for (const v of [DOCK_SV - 26, DOCK_SV + 34]) bx(s + 21, s + 21, v, v, y + 1, y + 1, I.steel);   // the cleats of the mooring lines
      bx(s + 27, s + 27, DOCK_SV - 30, H - 1, y + 1, y + 2, I.rail); bx(s + 28, s + 28, DOCK_SV - 30, DOCK_SV - 30, y + 1, y + 7, I.steel); bx(s + 28, s + 28, DOCK_SV - 30, DOCK_SV - 30, y + 8, y + 8, I.lamp);   // the rail on the far side, a lamp at the head
    }
    // the ticket kiosk: a window with a counter on the boardwalk side, a lit sign over it, a roof with eaves
    bx(-12, 12, H + 8, H + 8, ky + 1, ky + 11, I.wall); bx(-6, 6, H + 8, H + 8, ky + 4, ky + 8, I.glass); bx(-12, 12, H + 22, H + 22, ky + 1, ky + 11, I.wall);
    for (const u of [-12, 12]) bx(u, u, H + 9, H + 21, ky + 1, ky + 11, I.wall);
    bx(-11, 11, H + 9, H + 21, ky, ky, I.deck); bx(-7, 7, H + 6, H + 7, ky + 1, ky + 3, I.desk); bx(-7, 7, H + 6, H + 7, ky + 4, ky + 4, I.white);
    bx(-14, 14, H + 5, H + 24, ky + 12, ky + 12, I.roof); bx(-15, 15, H + 4, H + 4, ky + 11, ky + 12, I.roof); bx(-9, 9, H + 7, H + 7, ky + 9, ky + 10, I.sign);
    if (D.vs > H + 22) { bx(-4, 4, H + 23, D.vs + 4, y, y, I.deck); for (let v = H + 26; v <= D.vs; v += 10) for (const u of [-4, 4]) bx(u, u, v, v, -8, y - 1, I.post); }   // the shore is further: a pier to it
    // lamps along the boardwalk, the windsock, the buoys at the ends of the lane (red on the left of one landing towards +u, green on its right)
    for (let u = -U + 20; u <= U - 20; u += 60) if (!AIR_ST.some(s => Math.abs(u - s - 23) < 12) && Math.abs(u) > 16) { bx(u, u, H + 7, H + 7, y + 1, y + 8, I.steel); bx(u, u, H + 6, H + 7, y + 9, y + 9, I.lamp); }
    bx(U - 6, U - 6, H + 4, H + 4, y + 1, y + 16, I.steel); for (let i = 0; i < 6; i++) bx(U - 5 + i, U - 5 + i, H + 4, H + 4, y + 15, y + 16, i & 1 ? I.white : I.orange);
    for (const sg of [-1, 1]) for (const v of [-46, 46]) { const u = sg * (AIR_RL + 16), id = v * sg > 0 ? I.gr : I.gg; bx(u - 1, u + 1, v - 1, v + 1, -1, 0, I.buoy); bx(u, u, v, v, 1, 1, id); }
    return P;
  },
  // the boxes of a dock bucketed by the 16 × 16 columns their world bounds touch (made once per world): [x0, z0, x1, z1, box index]
  dcols(L, D) {
    if (D.cb) return D.cb; const P = D.pc = this.dparts(D, this.dpal(L, D), 0), M = D.cb = new Map();
    for (let i = 0; i < P.length; i += 7) {
      const C = [this.xz(D, P[i], P[i + 2]), this.xz(D, P[i + 1] + 1, P[i + 2]), this.xz(D, P[i], P[i + 3] + 1), this.xz(D, P[i + 1] + 1, P[i + 3] + 1)];
      const b = [Math.floor(Math.min(...C.map(c => c[0]))), Math.floor(Math.min(...C.map(c => c[1]))), Math.ceil(Math.max(...C.map(c => c[0]))), Math.ceil(Math.max(...C.map(c => c[1]))), i];
      for (let cz = b[1] >> 4; cz <= b[3] >> 4; cz++) for (let cx = b[0] >> 4; cx <= b[2] >> 4; cx++) { const k = ckey(cx, cz); let q = M.get(k); if (!q) M.set(k, q = []); q.push(b); }
    }
    return M;
  },
  // Land.gen hook: the cells of this column inside a box of the dock (the frame may lie at an angle: a cell is in when its middle is)
  ddraw(L, X0, Z0, put) {
    if (!this.dok(L.T)) return; const D = this.dsite(L.T, Math.floor(X0 / AIR_G), Math.floor(Z0 / AIR_G)); if (!D || X0 + 15 < D.x0 || X0 > D.x1 || Z0 + 15 < D.z0 || Z0 > D.z1) return;
    const q = this.dcols(L, D).get(ckey(X0 >> 4, Z0 >> 4)); if (!q) return; const P = D.pc;
    for (const b of q) {
      const i = b[4];
      for (let z = Math.max(Z0, b[1]); z <= Math.min(Z0 + 15, b[3]); z++) for (let x = Math.max(X0, b[0]); x <= Math.min(X0 + 15, b[2]); x++) {
        const [u, v] = this.uv(D, x + .5, z + .5); if (u < P[i] || u >= P[i + 1] + 1 || v < P[i + 2] || v >= P[i + 3] + 1) continue;
        for (let yy = P[i + 4]; yy <= P[i + 5]; yy++) put(x, D.y + yy, z, P[i + 6]);
      }
    }
  },
  // the far boxes in world cells [x0, x1, z0, z1, y0, y1, id]: a frame at an angle cuts a long box into pieces of 8 cells, each in its own
  // world bounds (one bound around a long box at an angle would cover the water beside it)
  dlod(D, P) {
    const out = [];
    for (let i = 0; i < P.length; i += 7) {
      const nu = Math.max(1, Math.ceil((P[i + 1] + 1 - P[i]) / 8)), nv = Math.max(1, Math.ceil((P[i + 3] + 1 - P[i + 2]) / 8)), du = (P[i + 1] + 1 - P[i]) / nu, dv = (P[i + 3] + 1 - P[i + 2]) / nv;
      for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
        const u0 = P[i] + a * du, v0 = P[i + 2] + b * dv, C = [this.xz(D, u0, v0), this.xz(D, u0 + du, v0), this.xz(D, u0, v0 + dv), this.xz(D, u0 + du, v0 + dv)];
        out.push(Math.round(Math.min(...C.map(c => c[0]))), Math.round(Math.max(...C.map(c => c[0]))), Math.round(Math.min(...C.map(c => c[1]))), Math.round(Math.max(...C.map(c => c[1]))), P[i + 4], P[i + 5], P[i + 6]);
      }
    }
    return out;
  },
  // Land.buildLod hook: the dock as a few boxes
  dlodBox(L, X0, Z0, size, big, box, qb) {
    if (!this.dok(L.T) || big === 2) return;
    const done = new Set();
    for (const [x, z] of [[X0, Z0], [X0 + size - 1, Z0], [X0, Z0 + size - 1], [X0 + size - 1, Z0 + size - 1]]) {
      const D = this.dsite(L.T, Math.floor(x / AIR_G), Math.floor(z / AIR_G)); if (!D || done.has(D) || D.x1 < X0 || D.x0 >= X0 + size || D.z1 < Z0 || D.z0 >= Z0 + size) continue; done.add(D);
      const P = D.lb || (D.lb = this.dlod(D, this.dparts(D, this.dpal(L, D), 1)));
      for (let i = 0; i < P.length; i += 7) {
        const x0 = clamp(P[i] - X0, 0, size), x1 = clamp(P[i + 1] - X0, 0, size), z0 = clamp(P[i + 2] - Z0, 0, size), z1 = clamp(P[i + 3] - Z0, 0, size);
        if (x1 > x0 && z1 > z0) box(qb, x0, D.y + P[i + 4], z0, x1, D.y + P[i + 5] + 1, z1, P[i + 6]);
      }
    }
  },
});

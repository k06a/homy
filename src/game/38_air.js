// ---------- airports and the air routes between them (worlds since GENV.gw 7), a pure function of the seed ----------
// THE HIERARCHY (each level reads only the levels above it; nothing is stored, everything is computed where it is asked for):
//  1. Regions of AIR_G = 4 × 4 settlement cells. A region has at most one airport, next to its biggest city (or town when there is no
//     city), on the side where the ground is dry, low and even and no other settlement is near. The airport lies wholly inside its region,
//     so a point only ever asks the airport of its own region.
//  2. The airport is a rectangle in its own frame, axis-aligned in the world: u runs along the runway (d), v across it towards the town (n).
//     From the far side: the runway (v = 0), the taxiway (v = 100) with connectors, the apron with four stands (v = 160), the terminal with
//     the check-in desks, the control tower and the hangar, the forecourt with a car park; a road of the network (35_roads.js) joins the
//     forecourt to the town, and every other road goes around the rectangle (dodge).
//  3. Routes: two airports of neighbouring regions (east, south, west, north) are joined by a route. Stand k of an airport serves the route
//     in direction k, so a stand is only ever used by one route. Two planes fly every route, half a round trip apart.
//  4. The flight of a route in one direction is a path with times: pushback, taxi, take-off roll, climb, a smooth curve to the final
//     approach of the other runway, landing, taxi to the stand. It is laid out once (fly) and then sampled every 1/4 s; where a plane is
//     follows from the world clock alone (when), so it needs no saving and every player sees the same plane at the same place.
// Terr.at levels the land (pad), Land.gen paints and builds the voxels (keep, draw), the far tiles take boxes (lodSurf, lodBox).
const AIR_G = ST_G * 4, AIR_UL = 340, AIR_V0 = -60, AIR_V1 = 316, AIR_SK = 64;
const AIR_ST = [-120, -40, 40, 120], AIR_SV = 160, AIR_PU = -229, AIR_TX = 310, AIR_GATE = 80;   // stands (u), the plane's middle at a stand (v), the pilot's plane (u), the end connectors (u), the time at the gate (s)
const AIR_DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const AIR_H = .25;   // seconds between the samples of a flight
const Air = {
  on: true,
  ok(T) { return this.on && T.gw >= 7 && Roads.ok(T); },
  key(rx, rz) { return (rx + 32768) * 65536 + (rz + 32768); },
  // ---- level 1: the airport of a region (cached; always computed at full detail) ----
  site(T, rx, rz) {
    const M = T._air || (T._air = new Map()), k = this.key(rx, rz); let A = M.get(k);
    if (A !== undefined) return A;
    const q0 = T.q, w0 = WL; T.q = 0; A = this.ok(T) ? this.find(T, rx, rz) : null; T.q = q0; WL = w0; M.set(k, A); return A;
  },
  find(T, rx, rz) {
    let s = null;
    for (let gz = rz * 4; gz < rz * 4 + 4; gz++) for (let gx = rx * 4; gx < rx * 4 + 4; gx++) {
      if (Settle.kmax(T, gx, gz) < 1) continue; const c = Settle.cell(T, gx, gz).s;
      if (c && c.kind >= 1 && (!s || c.kind > s.kind || c.kind === s.kind && c.R > s.R)) s = c;
    }
    if (!s) return null;
    const hz = (T._rn || Roads.init(T)).hz, k0 = Math.floor(hash2(rx, rz, T.s + 911) * 4), X0 = rx * AIR_G, Z0 = rz * AIR_G, E = AIR_SK + 8;
    for (let j = 0; j < 4; j++) for (const lat of [0, 180, -180]) {
      const o = AIR_DIR[(k0 + j) % 4], nx = -o[0], nz = -o[1], dx = -nz, dz = nx, F = s.R + (s.kind === 2 ? RD_RING : 0) + 110;   // o: out of the town; n: back towards it
      const fx = Math.round(s.x + o[0] * F + dx * lat), fz = Math.round(s.z + o[1] * F + dz * lat), x = fx - nx * AIR_V1, z = fz - nz * AIR_V1;
      const ax = x + (-AIR_UL - E) * dx + (AIR_V0 - E) * nx, az = z + (-AIR_UL - E) * dz + (AIR_V0 - E) * nz, bx = x + (AIR_UL + E) * dx + (AIR_V1 + E) * nx, bz = z + (AIR_UL + E) * dz + (AIR_V1 + E) * nz;
      const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
      if (x0 < X0 || z0 < Z0 || x1 >= X0 + AIR_G || z1 >= Z0 + AIR_G) continue;   // wholly inside the region
      if (x1 > hz[0] - 200 && x0 < hz[2] + 200 && z1 > hz[1] - 200 && z0 < hz[3] + 200) continue;   // away from the home and its street
      let ok = true;
      for (const q of Settle.over(T, x0 - 300, z0 - 300, x1 + 300, z1 + 300, [])) {   // no settlement under it; its own town only at the forecourt
        const d = Math.hypot(Math.max(x0 - q.x, 0, q.x - x1), Math.max(z0 - q.z, 0, q.z - z1));
        if (d < q.R + (q === s ? (q.kind === 2 ? RD_RING + 30 : 24) : ST_SK + 40)) { ok = false; break; }
      }
      if (!ok) continue;
      // the ground: dry, not in the mountains, not too uneven
      let lo = 1e9, hi = -1e9, sum = 0, n = 0, wet = 0;
      for (let v = AIR_V0; v <= AIR_V1 && ok; v += 47) for (let u = -AIR_UL; u <= AIR_UL; u += 68) {
        const h = T.nat(x + u * dx + v * nx, z + u * dz + v * nz); if (T.m > .25) { ok = false; break; }
        if (h < WL + 1) { wet++; continue; } if (h < lo) lo = h; if (h > hi) hi = h; sum += h; n++;
      }
      if (!ok || !n || wet > 12 || hi - lo > 48) continue;
      const y = Math.max(WL0 + 4, clamp(Math.round(sum / n), s.y - 14, s.y + 14));
      return { key: this.key(rx, rz), rx, rz, s, name: s.name, x, z, y, nx, nz, dx, dz, fx, fz, x0, z0, x1, z1, rd: null, I: null, cb: null, rt: [] };
    }
    return null;
  },
  // the airport whose rectangle (with its skirt) holds (x, z), or null
  at(T, x, z) {
    const rx = Math.floor(x / AIR_G), rz = Math.floor(z / AIR_G); let c = T._arl;
    if (!c || c.rx !== rx || c.rz !== rz) c = T._arl = { rx, rz, A: this.site(T, rx, rz) };
    const A = c.A; return A && x >= A.x0 && x <= A.x1 && z >= A.z0 && z <= A.z1 ? A : null;
  },
  // the frame of an airport: world ↔ (u along the runway, v towards the town)
  uv(A, x, z) { const ex = x - A.x, ez = z - A.z; return [ex * A.dx + ez * A.dz, ex * A.nx + ez * A.nz]; },
  xz(A, u, v) { return [A.x + u * A.dx + v * A.nx, A.z + u * A.dz + v * A.nz]; },
  yaw(A, du, dv) { return Math.atan2(du * A.dx + dv * A.nx, du * A.dz + dv * A.nz); },   // the heading of a direction given in the frame
  inside(A, x, z, m) { const [u, v] = this.uv(A, x, z); return Math.abs(u) <= AIR_UL + m && v >= AIR_V0 - m && v <= AIR_V1 + m; },
  // Terr.at, last thing: level the land at the airport (a smooth skirt around it); no road, path or water inside
  pad(T, A, x, z, h) {
    const [u, v] = this.uv(A, x, z), du = Math.max(0, Math.abs(u) - AIR_UL), dv = Math.max(0, AIR_V0 - v, v - AIR_V1), d = Math.hypot(du, dv);
    if (d >= AIR_SK) return h;
    const w = 1 - sstep(0, AIR_SK, d); h += (A.y - h) * w;
    if (w > .5) { T.pool = 0; T.rk = 0; T.sand = 0; T.lf = 0; T.lq = 0; T.cl = 0; T.flat = Math.max(T.flat, w >= 1 ? 1 : Math.min(w, .99)); }
    if (!d) { T.rd = 0; T.rdb = 0; T.lk = 0; }
    return h;
  },
  label(T, x, z) { if (!this.ok(T)) return ''; const A = this.at(T, x, z); return A && this.inside(A, x, z, 0) ? '✈️ ' + tr('Аэропорт {0}', 'Airport {0}', A.name) : ''; },

  // ---- level 2: what the airport is made of ----
  // the paint of the ground at (u, v): a block id, or 0 for the land as it is. fine: the markings too (close up)
  surf(I, u, v, fine) {
    const a = Math.abs(u), b = Math.abs(v);
    if (b <= 30 && a <= 320) {   // the runway: edge lines, the dashed centre line, the threshold "piano keys", the aiming points
      if (!fine) return I.rwy;
      if (b >= 27 && b <= 28) return I.line;
      if (a >= 300 && a <= 316 && b >= 2 && b <= 24 && Math.floor(b / 3) % 2 === 0) return I.line;
      if (a >= 220 && a <= 250 && b >= 8 && b <= 14) return I.line;
      if ((v === 0 || v === -1) && a < 285 && ((u + 990) % 30) < 16) return I.line;
      return I.rwy;
    }
    if (v > 30 && v < 92) for (const c of [-AIR_TX, -120, 120, AIR_TX]) if (Math.abs(u - c) <= 8) return !fine ? I.taxi : u === c || v === 44 || v === 45 ? I.yel : I.taxi;
    if (v >= 92 && v <= 108 && a <= AIR_TX + 8) return fine && v === 100 && a <= AIR_TX ? I.yel : I.taxi;
    if (v > 108 && v < 202 && u >= -272 && u <= 200) {   // the apron: lead-in lines and stop bars of the stands, the pilot's spot by the hangar
      if (fine) { for (const s of AIR_ST) { if (u === s && v < 183) return I.yel; if (v === 184 && Math.abs(u - s) <= 4) return I.yel; } if (u === AIR_PU && v < 196) return I.yel; }
      return I.conc;
    }
    if (v >= 202 && v <= 250 && a <= 150) return I.floor;
    if (u >= -268 && u <= -190 && v >= 202 && v <= 256 || u >= 166 && u <= 183 && v >= 202 && v <= 219) return I.conc;
    if (a <= 152) {
      if (v >= 251 && v <= 255) return I.walk;
      if (v === 256) return I.curb;
      if (v >= 257 && v <= AIR_V1) return fine && a >= 20 && (v === 283 || v === 311 || v > 283 && v < 311 && u % 12 === 0) ? I.line : I.taxi;
    }
    return 0;
  },
  // the palette of the airport in a world (ids are per world; a worker has its own)
  pal(L, A) {
    if (A.I) return A.I; const b = (m, c) => L.bid(m, c), B = L.B;
    return A.I = { rwy: b(MAT.concrete, '#3c3e44'), taxi: B.asph, conc: b(MAT.concrete, '#a9a69e'), line: B.line, yel: b(MAT.plain, '#f2c230'), floor: b(MAT.tile, '#ddd8cc'), walk: B.walk, curb: B.curb,
      glass: b(MAT.glass, '#8fc4dc'), frame: b(MAT.metal, '#e8eaee'), roof: b(MAT.concrete, '#cfd1d4'), steel: b(MAT.metal, '#7c828a'), dark: b(MAT.plain, '#2a2c30'), white: b(MAT.plain, '#f4f4f4'),
      gw: b(MAT.glow, '#fff2c0'), gr: b(MAT.glow, '#ff3a2a'), gg: b(MAT.glow, '#3cff6a'), gb: b(MAT.glow, '#6fb8ff'), amber: b(MAT.glow, '#ffb43a'), sign: b(MAT.glow, '#3a7bd5'),
      desk: b(MAT.wood, '#c9a77a'), top: b(MAT.plain, '#f0eee8'), seat: b(MAT.fabric, '#3a5fa8'), orange: b(MAT.fabric, '#ff7a1a'), wall: b(MAT.plain, '#eef0f2'), tower: b(MAT.concrete, '#c8c4bc'),
      hang: b(MAT.metal, '#b8bcc2'), red: b(MAT.plain, '#d8443c'), stair: b(MAT.metal, '#d8dade'), rail: b(MAT.metal, '#9aa0a8'), board: b(MAT.plain, '#15171b'), lodGlass: b(MAT.glass, '#6f9fbf') };
  },
  // the buildings and the things on the field as boxes in the frame: [u0, u1, v0, v1, y0, y1, id] (inclusive, y above the field)
  parts(I, lod) {
    const P = [], bx = (u0, u1, v0, v1, y0, y1, id) => { if (u0 <= u1 && v0 <= v1 && y0 <= y1) P.push(u0, u1, v0, v1, y0, y1, id); };
    if (lod) {   // a far tile: the volumes only
      bx(-150, 150, 202, 250, 0, 27, I.lodGlass); bx(-152, 152, 200, 252, 28, 29, I.roof);
      bx(170, 179, 206, 215, 0, 65, I.tower); bx(166, 183, 202, 219, 66, 75, I.lodGlass); bx(165, 184, 201, 220, 76, 77, I.roof);
      bx(-268, -190, 204, 256, 0, 8, I.hang); bx(-262, -196, 204, 256, 9, 20, I.hang); bx(-250, -208, 204, 256, 21, 29, I.hang);
      return P;
    }
    // the terminal: glass walls on frames, doors to the stands and to the town, a flat roof with a canopy over the kerb
    const wallU = (v, gaps) => { let u = -150; for (const g of gaps.concat([[999, 999]])) { bx(u, Math.min(150, g[0] - 1), v, v, 0, 27, I.glass); if (g[0] < 999) { bx(g[0], g[1], v, v, 12, 27, I.glass); bx(g[0], g[1], v, v, 11, 11, I.frame); } u = g[1] + 1; }
      for (let q = -150; q <= 150; q += 10) if (!gaps.some(g => q >= g[0] && q <= g[1])) bx(q, q, v, v, 0, 27, I.frame); bx(-150, 150, v, v, 27, 27, I.frame); };
    wallU(202, AIR_ST.map(s => [s + 8, s + 13])); wallU(250, [[-63, -57], [-3, 3], [57, 63]]);
    for (const u of [-150, 150]) { bx(u, u, 203, 249, 0, 27, I.glass); for (let v = 202; v <= 250; v += 8) bx(u, u, v, v, 0, 27, I.frame); }
    bx(-152, 152, 200, 252, 28, 29, I.roof); bx(-153, 153, 199, 199, 27, 29, I.frame); bx(-153, 153, 253, 253, 27, 29, I.frame);
    bx(-90, 90, 254, 265, 20, 20, I.roof); for (const u of [-90, -30, 30, 89]) bx(u, u + 1, 263, 264, 0, 19, I.steel);
    bx(-50, 50, 250, 251, 30, 36, I.sign); bx(-44, 44, 252, 252, 32, 34, I.gw);   // the lit sign over the entrance
    // inside: two rows of check-in desks with the passage between them, a wall with a band of light behind them, the departures board over the passage
    for (const sg of [-1, 1]) {
      for (let u = 10; u + 5 <= 66; u += 8) { const a = sg > 0 ? u : -u - 5; bx(a, a + 5, 230, 232, 0, 3, I.desk); bx(a, a + 5, 230, 232, 4, 4, I.top); }
      const a0 = sg > 0 ? 8 : -70, a1 = sg > 0 ? 70 : -8; bx(a0, a1, 222, 222, 0, 14, I.wall); bx(a0, a1, 223, 223, 10, 11, I.sign); bx(a0, a1, 226, 227, 0, 1, I.dark);
    }
    bx(-26, 26, 222, 222, 15, 22, I.board); for (const y of [16, 18, 20]) for (let u = -24; u <= 23; u += 3) if (hash2(u, y, 77) < .72) bx(u, u + 1, 223, 223, y, y, I.amber);
    for (const s of AIR_ST) { bx(s - 20, s - 2, 211, 212, 0, 1, I.seat); bx(s - 20, s - 2, 213, 213, 0, 4, I.seat); }   // benches in the departures hall
    for (let u = -140; u <= 140; u += 20) for (const v of [210, 226, 242]) bx(u, u + 1, v, v + 1, 27, 27, I.gw);
    // the control tower
    bx(170, 179, 206, 215, 0, 65, I.tower); bx(166, 183, 202, 219, 66, 66, I.frame);
    bx(166, 183, 202, 202, 67, 75, I.glass); bx(166, 183, 219, 219, 67, 75, I.glass); bx(166, 166, 203, 218, 67, 75, I.glass); bx(183, 183, 203, 218, 67, 75, I.glass);
    for (const [u, v] of [[166, 202], [183, 202], [166, 219], [183, 219]]) bx(u, u, v, v, 67, 75, I.frame);
    bx(168, 181, 204, 205, 67, 69, I.dark); bx(165, 184, 201, 220, 76, 77, I.roof); bx(174, 175, 210, 211, 78, 90, I.steel); bx(174, 175, 210, 211, 91, 91, I.gr);
    // the hangar: an arch of sheet metal open towards the apron, with a red edge
    for (let u = -268; u <= -190; u++) {
      const t = (u + 229) / 39, h = 8 + Math.round(22 * Math.sqrt(Math.max(0, 1 - t * t)));
      bx(u, u, 204, 256, h - 1, h, I.hang); bx(u, u, 204, 204, h - 2, h, I.red); bx(u, u, 256, 256, 0, h - 2, I.hang);
      if (Math.abs(t) > .96) bx(u, u, 205, 255, 0, h - 2, I.hang);
    }
    // mobile stairs at every stand, by the front door of the plane (on its left, +u)
    for (const s of AIR_ST) {
      bx(s + 9, s + 11, 176, 181, 0, 5, I.stair); for (let i = 0; i < 5; i++) bx(s + 12 + 2 * i, s + 13 + 2 * i, 176, 181, 0, 4 - i, I.stair);
      for (const v of [175, 182]) { bx(s + 9, s + 11, v, v, 6, 9, I.rail); for (let i = 0; i < 5; i++) bx(s + 12 + 2 * i, s + 13 + 2 * i, v, v, 5 - i, 8 - i, I.rail); }
    }
    // lights: floodlight masts on the apron, runway edge lights, threshold lights, approach lights, blue taxiway edge lights; the windsock
    for (const u of [-210, -80, 0, 80, 190]) { bx(u, u, 200, 200, 0, 30, I.steel); bx(u - 2, u + 2, 198, 200, 31, 31, I.gw); }
    for (let u = -320; u <= 320; u += 40) for (const v of [-32, 32]) bx(u, u, v, v, 0, 0, I.gw);
    for (let v = -30; v <= 30; v += 6) { bx(-323, -322, v, v, 0, 0, I.gg); bx(322, 323, v, v, 0, 0, I.gg); }
    for (const sg of [-1, 1]) { for (let a = 328; a <= 343; a += 5) { const u = sg * a; bx(u, u, -1, 0, 0, 1, I.steel); bx(u, u, -1, 0, 2, 2, I.gw); } bx(sg * 333, sg * 333, -8, 7, 2, 2, I.gw); }
    for (let u = -300; u <= 300; u += 30) if (![-AIR_TX, -120, 120, AIR_TX].some(c => Math.abs(u - c) < 12)) bx(u, u, 90, 90, 0, 0, I.gb);
    bx(60, 60, -46, -46, 0, 11, I.white); for (let i = 0; i < 6; i++) bx(61 + i, 61 + i, -46, -46, 10, 11, i & 1 ? I.white : I.orange);
    return P;
  },
  // the boxes of an airport in world cells, bucketed by the 16 × 16 columns they touch (made once per world)
  cols(L, A) {
    if (A.cb) return A.cb; const P = this.parts(this.pal(L, A), 0), M = A.cb = new Map();
    for (let i = 0; i < P.length; i += 7) {
      const [ax, az] = this.xz(A, P[i], P[i + 2]), [bx, bz] = this.xz(A, P[i + 1], P[i + 3]), b = [Math.min(ax, bx), A.y + P[i + 4], Math.min(az, bz), Math.max(ax, bx), A.y + P[i + 5], Math.max(az, bz), P[i + 6]];
      for (let cz = b[2] >> 4; cz <= b[5] >> 4; cz++) for (let cx = b[0] >> 4; cx <= b[3] >> 4; cx++) { const k = ckey(cx, cz); let q = M.get(k); if (!q) M.set(k, q = []); q.push(b); }
    }
    return M;
  },
  // the airport a column of the world touches (the core rectangle)
  col(T, X0, Z0) {
    if (!this.ok(T)) return null; const A = this.site(T, Math.floor(X0 / AIR_G), Math.floor(Z0 / AIR_G)); if (!A) return null;
    const m = AIR_SK; return X0 + 15 < A.x0 + m - 8 || X0 > A.x1 - m + 8 || Z0 + 15 < A.z0 + m - 8 || Z0 > A.z1 - m + 8 ? null : A;
  },
  // Land.gen hook: nothing wild grows on the field
  keep(L, X0, Z0, kp) {
    const A = this.col(L.T, X0, Z0); if (!A) return;
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) if (this.inside(A, X0 + i, Z0 + k, 4)) kp[k << 4 | i] = LSY;
  },
  // Land.gen hook: the paint of the field and everything built on it
  draw(L, X0, Z0, put) {
    const A = this.col(L.T, X0, Z0); if (!A) return; const I = this.pal(L, A), y = A.y;
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) { const [u, v] = this.uv(A, X0 + i, Z0 + k); if (Math.abs(u) > AIR_UL || v < AIR_V0 || v > AIR_V1) continue; const id = this.surf(I, u, v, 1); if (id) put(X0 + i, y - 1, Z0 + k, id); }
    const q = this.cols(L, A).get(ckey(X0 >> 4, Z0 >> 4)); if (!q) return;
    for (const b of q) for (let z = Math.max(Z0, b[2]); z <= Math.min(Z0 + 15, b[5]); z++) for (let x = Math.max(X0, b[0]); x <= Math.min(X0 + 15, b[3]); x++) for (let yy = b[1]; yy <= b[4]; yy++) put(x, yy, z, b[6]);
  },
  // Land.buildLod hooks: the paint of the field on the samples of a far tile, and the buildings as a few boxes
  lodSurf(L, X0, Z0, step, N, sf) {
    if (!this.ok(L.T)) return;
    const x1 = X0 + N * step, z1 = Z0 + N * step, done = new Set();
    for (const [x, z] of [[X0 - step, Z0 - step], [x1, Z0 - step], [X0 - step, z1], [x1, z1]]) {
      const A = this.site(L.T, Math.floor(x / AIR_G), Math.floor(z / AIR_G)); if (!A || done.has(A) || A.x1 < X0 - step || A.x0 > x1 || A.z1 < Z0 - step || A.z0 > z1) continue; done.add(A);
      const I = this.pal(L, A), fine = step <= 2;
      for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
        const [u, v] = this.uv(A, Math.floor(X0 + (i - 1) * step + step / 2), Math.floor(Z0 + (k - 1) * step + step / 2)); if (Math.abs(u) > AIR_UL || v < AIR_V0 || v > AIR_V1) continue;
        const id = this.surf(I, u, v, fine); if (id) sf[k * N + i] = id;
      }
    }
  },
  lodBox(L, X0, Z0, size, big, box, qb) {
    if (!this.ok(L.T)) return;
    const done = new Set();
    for (const [x, z] of [[X0, Z0], [X0 + size - 1, Z0], [X0, Z0 + size - 1], [X0 + size - 1, Z0 + size - 1]]) {
      const A = this.site(L.T, Math.floor(x / AIR_G), Math.floor(z / AIR_G)); if (!A || done.has(A) || A.x1 < X0 || A.x0 >= X0 + size || A.z1 < Z0 || A.z0 >= Z0 + size) continue; done.add(A);
      const P = A.lb || (A.lb = this.parts(this.pal(L, A), 1));
      for (let i = 0; i < P.length; i += 7) {
        if (big === 2 && i >= 35) break;   // the far levels: the terminal and the tower
        const [ax, az] = this.xz(A, P[i], P[i + 2]), [bx, bz] = this.xz(A, P[i + 1], P[i + 3]);
        const x0 = clamp(Math.min(ax, bx) - X0, 0, size), x1 = clamp(Math.max(ax, bx) + 1 - X0, 0, size), z0 = clamp(Math.min(az, bz) - Z0, 0, size), z1 = clamp(Math.max(az, bz) + 1 - Z0, 0, size);
        if (x1 > x0 && z1 > z0) box(qb, x0, A.y + P[i + 4], z0, x1, A.y + P[i + 5] + 1, z1, P[i + 6]);
      }
    }
  },

  // ---- the road to the airport, and the other roads going around it (35_roads.js) ----
  // the road from the town to the forecourt: a 1 + 1 lane road that ends at the kerb, held at the height of the field there
  road(T, A) {
    if (A.rd) return A.rd; const s = A.s, px = A.fx + A.nx * 70, pz = A.fz + A.nz * 70;
    const W = Roads.clip(Roads.smooth([s.x, s.z, px, pz, A.fx + A.nx * 20, A.fz + A.nz * 20, A.fx, A.fz]), s, 0);
    const e = { x: A.fx, z: A.fz, R: 14, y: A.y, kind: 1, gx: s.gx, gz: s.gz, b: s.b, name: s.name, air: A };
    const r = A.rd = Roads.mk('a' + A.key, 2, W, s, e); r.air = A; return r;
  },
  // the airport roads whose line may pass the rectangle
  roads(T, x0, z0, x1, z1, out) {
    if (!this.ok(T)) return out;
    for (let rz = Math.floor((z0 - 1100) / AIR_G); rz <= Math.floor((z1 + 1100) / AIR_G); rz++) for (let rx = Math.floor((x0 - 1100) / AIR_G); rx <= Math.floor((x1 + 1100) / AIR_G); rx++) {
      const A = this.site(T, rx, rz); if (!A) continue; const r = this.road(T, A); if (r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) out.push(r);
    }
    return out;
  },
  // the corner points of a road line (before it is rounded) with a way around every airport in its path: along the rectangle grown by
  // a margin, the shorter side, with a point every 40 cells so that the rounding stays outside. skip — the airport the road leads to
  dodge(T, V, skip) {
    if (!this.ok(T) || V.length < 4) return V;
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < V.length; i += 2) { x0 = Math.min(x0, V[i]); x1 = Math.max(x1, V[i]); z0 = Math.min(z0, V[i + 1]); z1 = Math.max(z1, V[i + 1]); }
    for (let rz = Math.floor((z0 - 600) / AIR_G); rz <= Math.floor((z1 + 600) / AIR_G); rz++) for (let rx = Math.floor((x0 - 600) / AIR_G); rx <= Math.floor((x1 + 600) / AIR_G); rx++) {
      const A = this.site(T, rx, rz); if (!A || A === skip) continue;
      const m = 70, R = [A.x0 + AIR_SK - 8 - m, A.z0 + AIR_SK - 8 - m, A.x1 - AIR_SK + 8 + m, A.z1 - AIR_SK + 8 + m];
      let i0 = -1, i1 = -1; for (let i = 0; i + 3 < V.length; i += 2) if (Roads.hits(V[i], V[i + 1], V[i + 2], V[i + 3], R)) { if (i0 < 0) i0 = i; i1 = i; }
      if (i0 < 0) continue;
      // where the line enters and leaves the grown rectangle (just outside its border)
      const ins = (x, z) => x > R[0] && x < R[2] && z > R[1] && z < R[3];
      const cut = (ax, az, bx, bz, first) => {
        const f = t => ins(ax + (bx - ax) * t, az + (bz - az) * t), N = 64; let lo, hi;
        if (first) { let k = 0; while (k < N && !f(k / N)) k++; if (!k) return [ax, az]; lo = (k - 1) / N; hi = k / N; }
        else { let k = N; while (k > 0 && !f(k / N)) k--; if (k === N) return [bx, bz]; hi = k / N; lo = (k + 1) / N; }
        for (let j = 0; j < 30; j++) { const m = (lo + hi) / 2; if (f(m)) hi = m; else lo = m; }
        return [ax + (bx - ax) * lo, az + (bz - az) * lo];
      };
      const P = cut(V[i0], V[i0 + 1], V[i0 + 2], V[i0 + 3], true), Q = cut(V[i1], V[i1 + 1], V[i1 + 2], V[i1 + 3], false);
      // around the border, the shorter way: a loop parameter 0..1 along z = R[1], 1..2 along x = R[2], 2..3 along z = R[3], 3..4 along x = R[0]
      const W = R[2] - R[0], H = R[3] - R[1], per = (x, z) => { const e = [Math.abs(z - R[1]), Math.abs(x - R[2]), Math.abs(z - R[3]), Math.abs(x - R[0])], k = e.indexOf(Math.min(...e)); return k === 0 ? clamp((x - R[0]) / W, 0, 1) : k === 1 ? 1 + clamp((z - R[1]) / H, 0, 1) : k === 2 ? 2 + clamp((R[2] - x) / W, 0, 1) : 3 + clamp((R[3] - z) / H, 0, 1); };
      const pt = t => { t = ((t % 4) + 4) % 4; const k = Math.floor(t), f = t - k; return k === 0 ? [R[0] + W * f, R[1]] : k === 1 ? [R[2], R[1] + H * f] : k === 2 ? [R[2] - W * f, R[3]] : [R[0], R[3] - H * f]; };
      const ta = per(P[0], P[1]), tb = per(Q[0], Q[1]); let d = ((tb - ta) % 4 + 4) % 4; const dir = d <= 2 ? 1 : -1; if (dir < 0) d = 4 - d;
      const ts = [ta]; if (dir > 0) for (let c = Math.floor(ta) + 1; c < ta + d - 1e-6; c++) ts.push(c); else for (let c = Math.ceil(ta) - 1; c > ta - d + 1e-6; c--) ts.push(c);
      ts.push(ta + dir * d);
      const out = V.slice(0, i0 + 2).concat(P);
      for (let j = 1; j < ts.length; j++) { const a = pt(ts[j - 1]), b = pt(ts[j]), n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 40)); for (let q = 1; q <= n; q++) { const c = pt(ts[j - 1] + (ts[j] - ts[j - 1]) * q / n); out.push(c[0], c[1]); } }
      V = out.concat(Q, V.slice(i1 + 2));
    }
    return V;
  },

  // ---- level 3: the routes ----
  // the airport of the neighbouring region in direction k (0 +x, 1 +z, 2 −x, 3 −z)
  nb(T, A, k) { return this.site(T, A.rx + AIR_DIR[k][0], A.rz + AIR_DIR[k][1]); },
  // the route that leaves A in direction k (null: no airport there). One object for both ends: the airport to the west or north owns it.
  route(T, A, k) {
    if (k >= 2) { const B = this.nb(T, A, k); return B ? this.route(T, B, k - 2) : null; }
    if (A.rt[k] !== undefined) return A.rt[k];
    const B = this.nb(T, A, k); if (!B) return A.rt[k] = null;
    const q0 = T.q, w0 = WL; T.q = 0;
    const ab = this.fly(T, A, B, k, k + 2), ba = this.fly(T, B, A, k + 2, k), P = ab.dur + ba.dur + 2 * AIR_GATE;
    T.q = q0; WL = w0;
    return A.rt[k] = { A, B, k, ab, ba, P, ph: hash2(A.rx * 2 + k, A.rz, T.s + 931) * P, id: A.key * 2 + k };
  },
  // where plane i (0, 1) of a route is at clock second S: on a path (p, t), or at a gate (gate: the airport, left: seconds until it leaves)
  when(R, i, S) {
    let t = ((S - R.ph - i * R.P / 2) % R.P + R.P) % R.P;
    if (t < R.ab.dur) return { p: R.ab, t, from: R.A, to: R.B, gate: null, left: 0 };
    t -= R.ab.dur; if (t < AIR_GATE) return { p: R.ab, t: R.ab.dur, from: R.B, to: R.A, gate: R.B, left: AIR_GATE - t };
    t -= AIR_GATE; if (t < R.ba.dur) return { p: R.ba, t, from: R.B, to: R.A, gate: null, left: 0 };
    t -= R.ba.dur; return { p: R.ba, t: R.ba.dur, from: R.A, to: R.B, gate: R.A, left: AIR_GATE - t };
  },
  // seconds from S until plane i of the route opens its boarding at airport A (0 — boarding now)
  next(R, i, S, A) {
    const q = this.when(R, i, S); if (q.gate === A) return 0;
    const t = ((S - R.ph - i * R.P / 2) % R.P + R.P) % R.P, g = A === R.B ? R.ab.dur : R.ab.dur + AIR_GATE + R.ba.dur;
    return ((g - t) % R.P + R.P) % R.P;
  },
  // the pose of a path at time t: [x, y, z, yaw, pitch, bank, v]
  pose(p, t, o) {
    const f = clamp(t / AIR_H, 0, p.n - 1), i = Math.min(p.n - 2, Math.floor(f)), a = f - i;
    o[0] = lerp(p.x[i], p.x[i + 1], a); o[1] = lerp(p.y[i], p.y[i + 1], a); o[2] = lerp(p.z[i], p.z[i + 1], a); o[3] = lerp(p.yaw[i], p.yaw[i + 1], a);
    o[4] = lerp(p.pit[i], p.pit[i + 1], a); o[5] = lerp(p.bnk[i], p.bnk[i + 1], a); o[6] = lerp(p.v[i], p.v[i + 1], a); return o;
  },

  // The shortest way from a point and heading to another point and heading with turns of radius r (a Dubins path of the kind
  // turn, straight, turn; enough when the ends are far apart compared with r): points every `st` cells, the start left out.
  // Headings as everywhere here: the direction (sin h, cos h); a turn s = 1 goes counterclockwise in the (x, z) plane.
  dubins(x0, z0, h0, x1, z1, h1, r, st) {
    const a0 = Math.PI / 2 - h0, a1 = Math.PI / 2 - h1, n = a => [-Math.sin(a), Math.cos(a)], md = a => ((a % TAU) + TAU) % TAU; let best = null;
    for (const s1 of [1, -1]) for (const s2 of [1, -1]) {
      const c1 = [x0 + r * s1 * n(a0)[0], z0 + r * s1 * n(a0)[1]], c2 = [x1 + r * s2 * n(a1)[0], z1 + r * s2 * n(a1)[1]], Dx = c2[0] - c1[0], Dz = c2[1] - c1[1], d = Math.hypot(Dx, Dz), ph = Math.atan2(Dz, Dx);
      let at, L; if (s1 === s2) { at = ph; L = d; } else { if (d < 2 * r) continue; L = Math.sqrt(d * d - 4 * r * r); at = ph + Math.atan2(2 * r * s1, L); }
      const d1 = md(s1 * (at - a0)), d2 = md(s2 * (a1 - at)), len = r * (d1 + d2) + L;
      if (!best || len < best.len) best = { len, s1, s2, c1, c2, at, d1, d2, L };
    }
    const out = [], B = best, arc = (c, s, a, d) => { const k = Math.max(1, Math.ceil(r * d / st)); for (let j = 1; j <= k; j++) { const q = a + s * d * j / k, m = n(q); out.push([c[0] - r * s * m[0], c[1] - r * s * m[1]]); } };
    arc(B.c1, B.s1, a0, B.d1); const p = out.length ? out[out.length - 1] : [x0, z0], m2 = n(B.at), t2 = [B.c2[0] - r * B.s2 * m2[0], B.c2[1] - r * B.s2 * m2[1]];
    const k = Math.max(1, Math.ceil(B.L / st)); for (let j = 1; j <= k; j++) out.push([p[0] + (t2[0] - p[0]) * j / k, p[1] + (t2[1] - p[1]) * j / k]);
    arc(B.c2, B.s2, B.at, B.d2); return out;
  },
  // ---- level 4: one flight, A (stand sa) → B (stand sb) ----
  // The way is laid out as points with a top speed and the pull and brakes allowed there; a pass forward and one back give the speed
  // at every point (it stops where it must: the end of the pushback, the line-up, the stand), and the times follow from the speeds.
  fly(T, A, B, sa, sb) {
    sa %= 4; sb %= 4;
    const X = [], Z = [], Y = [], VM = [], AC = [], DC = [], RV = [], HD = [];
    const add = (Q, u, v, y, vm, ac, dc, rv) => { const p = this.xz(Q, u, v); X.push(p[0]); Z.push(p[1]); Y.push(y); VM.push(vm); AC.push(ac); DC.push(dc); RV.push(rv); HD.push(-1); };
    const hold = s => { HD[HD.length - 1] = s; };
    // a line through corner points (in the frame of Q) with rounded corners of radius r (a quadratic curve through each corner)
    const line = (Q, C, r, y, vm, ac, dc, first) => {
      let px = C[0][0], pv = C[0][1]; if (first) add(Q, px, pv, y, vm[0], ac, dc, 0);
      const seg = (u, v, vmax) => { const L = Math.hypot(u - px, v - pv), n = Math.max(1, Math.ceil(L / 3)); for (let j = 1; j <= n; j++) add(Q, px + (u - px) * j / n, pv + (v - pv) * j / n, y, vmax, ac, dc, 0); px = u; pv = v; };
      for (let i = 1; i < C.length; i++) {
        const c = C[i], vmax = vm[Math.min(i - 1, vm.length - 1)];
        if (i === C.length - 1) { seg(c[0], c[1], vmax); break; }
        const n = C[i + 1], a = [c[0] - px, c[1] - pv], b = [n[0] - c[0], n[1] - c[1]], la = Math.hypot(...a), lb = Math.hypot(...b), cosT = (a[0] * b[0] + a[1] * b[1]) / (la * lb), th = Math.acos(clamp(cosT, -1, 1));
        const t = Math.min(r * Math.tan(th / 2), la * .45, lb * .45), s0 = [c[0] - a[0] / la * t, c[1] - a[1] / la * t], s1 = [c[0] + b[0] / lb * t, c[1] + b[1] / lb * t];
        seg(s0[0], s0[1], vmax); const m = Math.max(2, Math.ceil(t * th / 2)), vt = Math.min(vmax, vm[Math.min(i, vm.length - 1)], 14);
        for (let j = 1; j <= m; j++) { const q = j / m, w0 = (1 - q) * (1 - q), w1 = 2 * q * (1 - q), w2 = q * q; add(Q, w0 * s0[0] + w1 * c[0] + w2 * s1[0], w0 * s0[1] + w1 * c[1] + w2 * s1[1], y, vt, ac, dc, 0); }
        px = s1[0]; pv = s1[1];
      }
    };
    const ua = AIR_ST[sa], ub = AIR_ST[sb], sg = Math.sign((B.x - A.x) * A.dx + (B.z - A.z) * A.dz) || 1, sgB = Math.sign((B.x - A.x) * B.dx + (B.z - A.z) * B.dz) || 1;
    // at the stand, then pushed back by the tug: straight back and a quarter turn, tail first, to face along the taxiway
    add(A, ua, AIR_SV, A.y, 0, 1, 1, 1); hold(0);
    for (let v = AIR_SV - 2; v >= 136; v -= 2) add(A, ua, v, A.y, 3, 1, 1.2, 1);
    for (let j = 1; j <= 28; j++) { const f = j / 28 * Math.PI / 2; add(A, ua + 36 * sg - 36 * sg * Math.cos(f), 136 - 36 * Math.sin(f), A.y, 3, 1, 1.2, 1); }
    hold(3);
    // taxi to the far end of the runway and line up
    line(A, [[ua + 36 * sg, 100], [-AIR_TX * sg, 100], [-AIR_TX * sg, 0], [-270 * sg, 0]], 18, A.y, [22], 4, 5, 0); hold(3);
    const t0 = X.length;
    // the take-off roll (it lifts off at about 125 cells a second, some 325 cells down the runway)
    for (let u = -266; u <= 55; u += 4) add(A, u * sg, 0, A.y, 400, 24, 20, 0);
    const lift = X.length - 1;
    // in the air: straight on for a while, a smooth curve to the final approach of the other runway, the final approach
    // in the air: straight on for a while, then a turn of radius 900 or more towards a point on the extended centre line of the other
    // runway, then along that line (steering back onto it) down to the touchdown point
    const p0 = this.xz(A, 55 * sg, 0), p1 = this.xz(A, 555 * sg, 0), td = this.xz(B, -250 * sgB, 0), Lx = B.dx * sgB, Lz = B.dz * sgB, I = [td[0] - Lx * 2200, td[1] - Lz * 2200];
    const air = [[p0[0], p0[1]]]; for (let j = 1; j <= 62; j++) air.push([p0[0] + (p1[0] - p0[0]) * j / 62, p0[1] + (p1[1] - p0[1]) * j / 62]);
    for (const q of this.dubins(p1[0], p1[1], Math.atan2(A.dx * sg, A.dz * sg), I[0], I[1], Math.atan2(Lx, Lz), 900, 8)) air.push(q);
    for (let j = 1; j <= 275; j++) air.push([I[0] + (td[0] - I[0]) * j / 275, I[1] + (td[1] - I[1]) * j / 275]);
    const S = [0]; for (let j = 1; j < air.length; j++) S.push(S[j - 1] + Math.hypot(air[j][0] - air[j - 1][0], air[j][1] - air[j - 1][1]));
    const SL = S[S.length - 1], Hc = Math.max(Math.max(A.y, B.y) + 300, 430), des = d => d <= 1100 ? B.y + d / 16 : B.y + 1100 / 16 + (d - 1100) * .12;
    // the height: the climb, the cruise and the glide, but clear of the ground (the natural terrain with its woods and houses, more of a margin
    // away from the runways): every 4th point is measured, the highest of the neighbours counts, then the climbs before and the descents after a
    // raised point are kept gentle
    const na = air.length, H = new Float64Array(na), Gr = new Float64Array(na).fill(-1e9);
    for (let j = 0; j < na; j += 4) { const d = Math.min(S[j], SL - S[j]), g = T.nat(air[j][0], air[j][1]) + 110 * clamp((d - 300) / 1200, 0, 1); for (let k = Math.max(0, j - 6); k <= Math.min(na - 1, j + 6); k++) Gr[k] = Math.max(Gr[k], g); }
    for (let j = 0; j < na; j++) H[j] = Math.max(Math.min(A.y + S[j] * .18, Hc, des(SL - S[j])), j && j < na - 1 ? Gr[j] : -1e9);
    for (let j = na - 3; j > 0; j--) H[j] = Math.max(H[j], H[j + 1] - .18 * (S[j + 1] - S[j]));
    for (let j = 2; j < na - 1; j++) H[j] = Math.max(H[j], H[j - 1] - .12 * (S[j] - S[j - 1]));
    for (let j = 1; j < na; j++) { const d = SL - S[j]; X.push(air[j][0]); Z.push(air[j][1]); Y.push(H[j]); VM.push(d <= 1100 ? 135 : 250); AC.push(18); DC.push(12); RV.push(0); HD.push(-1); }
    const down = X.length - 1;
    // the landing roll, off the runway at the far connector and along the taxiway to the stand
    line(B, [[-250 * sgB, 0], [AIR_TX * sgB, 0], [AIR_TX * sgB, 100], [ub, 100], [ub, AIR_SV]], 18, B.y, [135, 22, 22, 10], 4, 20, 0);
    hold(0);
    // the speeds: forward (pull) and backward (brakes) over the distances, zero where it stops
    const n = X.length, V = new Float64Array(n), ds = i => Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1], Y[i] - Y[i - 1]);
    for (let i = 0; i < n; i++) V[i] = HD[i] >= 0 || RV[i] !== RV[Math.min(n - 1, i + 1)] ? 0 : VM[i];
    V[0] = 0; for (let i = 1; i < n; i++) V[i] = Math.min(V[i], Math.sqrt(V[i - 1] * V[i - 1] + 2 * AC[i] * ds(i)));
    for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] * V[i + 1] + 2 * DC[i] * ds(i + 1)));
    // the times: arrival at every point, the holds added; then samples every AIR_H seconds
    const TA = new Float64Array(n), TD = new Float64Array(n); TA[0] = 0; TD[0] = Math.max(0, HD[0]);
    for (let i = 1; i < n; i++) { TA[i] = TD[i - 1] + ds(i) / Math.max(.4, (V[i] + V[i - 1]) / 2); TD[i] = TA[i] + Math.max(0, HD[i]); }
    // the heading at every point: along the way (tail first while pushed back), kept through a stop; unwrapped so it can be interpolated
    const HG = new Float64Array(n);
    for (let i = 0; i < n; i++) { const a = i > 0 && RV[i - 1] === RV[i] ? i - 1 : i, b = i < n - 1 && RV[i + 1] === RV[i] ? i + 1 : i, dx = X[b] - X[a], dz = Z[b] - Z[a]; HG[i] = dx || dz ? Math.atan2(dx, dz) + (RV[i] ? Math.PI : 0) : NaN; }
    for (let i = 0; i < n; i++) if (isNaN(HG[i])) HG[i] = i ? HG[i - 1] : this.yaw(A, 0, 1);
    HG[0] = this.yaw(A, 0, 1); for (let i = 1; i < n; i++) HG[i] = HG[i - 1] + _awrap(HG[i] - HG[i - 1]);
    const dur = TD[n - 1], m = Math.ceil(dur / AIR_H) + 1, px = new Float32Array(m), py = new Float32Array(m), pz = new Float32Array(m), yaw = new Float32Array(m), pit = new Float32Array(m), bnk = new Float32Array(m), pv = new Float32Array(m), gnd = new Uint8Array(m);
    for (let k = 0, i = 0; k < m; k++) {
      const t = Math.min(dur, k * AIR_H); while (i < n - 1 && TA[i + 1] <= t) i++;
      let a = 0; if (t > TD[i] && i < n - 1) a = (t - TD[i]) / Math.max(1e-6, TA[i + 1] - TD[i]); const j = Math.min(n - 1, i + 1);
      px[k] = lerp(X[i], X[j], a); py[k] = lerp(Y[i], Y[j], a); pz[k] = lerp(Z[i], Z[j], a); yaw[k] = lerp(HG[i], HG[j], a); pv[k] = t > TD[i] ? lerp(V[i], V[j], a) : V[i]; gnd[k] = i < lift || i >= down ? 1 : 0;
    }
    // the attitude: the nose follows the climb or descent (a little up in the air), the wings bank in turns; both smoothed both ways
    for (let k = 0; k < m; k++) { const a = Math.max(0, k - 2), b = Math.min(m - 1, k + 2), h = Math.hypot(px[b] - px[a], pz[b] - pz[a]); pit[k] = gnd[k] ? 0 : Math.atan2(py[b] - py[a], Math.max(h, 1)) + .05; const w = (yaw[b] - yaw[a]) / Math.max(AIR_H, (b - a) * AIR_H); bnk[k] = gnd[k] ? 0 : clamp(Math.atan(pv[k] * w / 49), -.5, .5); }
    const smooth = (q, tc) => { const e = 1 - Math.exp(-AIR_H / tc); for (let k = 1; k < m; k++) q[k] = q[k - 1] + (q[k] - q[k - 1]) * e; for (let k = m - 2; k >= 0; k--) q[k] = q[k + 1] + (q[k] - q[k + 1]) * e; };
    smooth(pit, .7); smooth(bnk, 1);
    let tl = 0, tt = 0; for (let k = 0; k < m; k++) { if (!tl && !gnd[k]) tl = k * AIR_H; if (tl && !tt && gnd[k] && k * AIR_H > tl) tt = k * AIR_H; }
    return { n: m, dur, x: px, y: py, z: pz, yaw, pit, bnk, v: pv, gnd, tOff: tl, tTd: tt, tRoll: TA[t0], A, B, sa, sb };
  },
};
const _awrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };

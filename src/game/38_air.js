// ---------- airports and the air routes between them, a pure function of the seed ----------
// THE HIERARCHY (each level reads only the levels above it; nothing is stored, everything is computed where it is asked for):
//  1. Regions of AIR_G = 4 × 4 settlement cells. A region has at most one airport, next to its biggest city (or town when there is no
//     city), on the side where the ground is dry, low and even and no other settlement is near. The airport lies wholly inside its region,
//     so a point only ever asks the airport of its own region.
//  2. The airport is a rectangle in its own frame, axis-aligned in the world: u runs along the runway (d), v across it towards the town (n).
//     From the far side: the runway (v = 0, 16 m wide, 168 m long), the taxiway (v = 110) with connectors, the apron with four stands
//     (the plane's middle at v = 260: a real-size regional jet of 30 m with 28 m of wing, 32 m between the stands), the terminal with the
//     check-in desks, the control tower and the hangar, the forecourt with a car park; a road of the network (35_roads.js) joins the
//     forecourt to the town, and every other road goes around the rectangle (dodge).
//  3. Routes: an airport is joined to the next airport east, south, west and north of it along its row or column of regions, up to AIR_HOP
//     regions away (the regions between have none). Stand k of an airport serves the route in direction k, so a stand is only ever used
//     by one route. Two planes fly every route, half a round trip apart: jets between cities, turboprops to the smaller towns (AIR_K).
//  4. The flight of a route in one direction is a path with times: pushback, taxi, take-off roll, climb, a smooth curve to the final
//     approach of the other runway, landing, taxi to the stand. It is laid out once (fly) and then sampled every 1/4 s; where a plane is
//     follows from the world clock alone (when), so it needs no saving and every player sees the same plane at the same place.
// Terr.at levels the land (pad), Land.gen paints and builds the voxels (keep, draw), the far tiles take boxes (lodSurf, lodBox).
// A field stands at the height of its town.
const AIR_DY = 14;
const AIR_REACH = 64;   // m: how far beyond its box a reader of the generator looks for trees (Land.readyAt → Air.olTold)
const AIR_G = ST_G * 4, AIR_UL = 480, AIR_V0 = -70, AIR_V1 = 459, AIR_SK = 64, AIR_OFF = 16;
const AIR_ST = [-240, -80, 80, 240], AIR_SV = 260, AIR_PU = -400, AIR_TX = 400, AIR_GATE = 120;   // stands (u), the plane's middle at a stand (v), the pilot's plane (u), the end connectors (u), how long before it leaves a plane boards (s)
const AIR_RW = 40, AIR_RL = 420, AIR_TW = 110, AIR_TV = 345, AIR_TU = 310;   // the runway: half its width and length; the taxiway (v); the terminal: its front wall (v), half its length (u)
const AIR_CN = [-AIR_TX, -200, 200, AIR_TX];   // the connectors between the runway and the taxiway
const AIR_PV = AIR_SV + 8;   // the pilot's plane (v): its nose AIR_GAP and more clear of the wing of a jet on the taxiway (38_airslot.js)
const AIR_DOOR = AIR_SV + 52.5, AIR_FL = 10;   // the front door of a plane at a stand (v) and its sill over the field: PLANE.door and PLANE.floor (build/items/96_town.mjs) in cells
// The runway lies AIR_RS further from the taxiway (A.rv: its centre line in the frame), and the field is that much deeper on the far side
// (A.v0): 30 m between runway and taxiway, wing tips 2 m apart (ICAO Annex 14, table 3-1).
const AIR_RS = 40;
const AIR_DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], AIR_HOP = 3;   // the four ways out of an airport; how many regions a route may span
const AIR_LINES = [['#3a5fa8', '#d8443c'], ['#c8202a', '#1d2a55'], ['#1f8a5b', '#f2c230'], ['#f28c28', '#3a3a40'], ['#5b3fa8', '#36c2d8'], ['#0f6e8c', '#e8e2d2'], ['#b8202a', '#f4f1ea'], ['#1d2a55', '#f2c230'], ['#2a8f4a', '#f4f1ea'], ['#d84a8c', '#3a2a5a'], ['#e8b020', '#1a1a1a'], ['#4a90d0', '#ffffff']];   // airline colours: the tail, the stripe
const AIR_H = .25, AIR_PB = 6;   // seconds between the samples of a flight; the speed of a pushback (a tug: about 1.2 m/s)
// THE AIR OVER A RUNWAY IS KEPT: the obstacle limitation surfaces of an aerodrome, ICAO Annex 14 vol. I ch. 4, for
// the runway the fields have (168 m: code number 1, non-instrument; tables 4-1 and 4-2). In cells of 20 cm, heights over the field:
//   · the strip: 30 m to either side of the centre line and 30 m beyond each threshold, at the height of the field;
//   · the approach surface and the take-off climb surface of each end (for code 1 they are one and the same trapezoid): the inner edge
//     60 m wide at the end of the strip, widening by 10% to each side, rising 1 in 20 (5%) for 1600 m;
//   · the transitional surface: from the sides of the strip and of the trapezoid outwards and up 1 in 5 (20%), to 45 m (where the inner
//     horizontal surface would begin: it and the conical surface bind nothing here, the routes fly straight in and out).
// Nothing the seed makes reaches over them: Air.over is the height a surface allows over the field at a point of the frame, Air.ceil the
// lowest of all fields at a point of the world (the fields within two regions: a trapezoid runs 1.7 km and the world is 77 m high, so
// the surface binds for at most (LSY − y) / 5% cells). Who asks: the trees (Terr.small, Terr.giant1: lower under the surface, none
// where they would not fit) and everything wild that Land.gen writes (Air.keep: nothing over a surface, so nothing in the strip).
// Not yet held to them: the land itself and the houses of settlements (the site of a field is chosen before it knows its surfaces);
// the critic of the air counts both (tools/critics/air.mjs: air.land, air.thing).
const AIR_OL = { in: 150, d0: 150, div: .1, sl: .05, len: 8000, tr: .2, top: 225 };
// The aircraft of the routes (77_plane.js draws them, build/items: PLANE and AIRC): how fast it climbs, cruises and comes in, how far down the
// runway it lifts off (u from the middle), how high it cruises, and where its middle stands at a stand: the stairs of a stand reach the front
// door at AIR_DOOR, so a plane whose door is nearer its middle stands further in (sv = AIR_DOOR − (door middle − D/2) / 4, checked by tools/air.mjs).
// Which type flies a route depends on the towns at its ends (Air.type): two cities are joined by jets, small towns by turboprops.
// box: the outline of the machine on the ground (30_outline.js: [a0, a1, hw] in cells from its middle, + towards the nose): the fuselage,
// the tailplane and the wings in steps; every column of the model lies inside (tools/airground.test.mjs)
const AIR_K = {
  jet: { vc: 250, va: 135, climb: .18, lift: -45, hc: 300, sv: AIR_SV, emo: '✈️', box: [[-74, 75, 9], [-71, -56, 27], [-13, 5, 70], [5, 16, 53], [16, 30, 29]] },
  prop: { vc: 190, va: 110, climb: .14, lift: -170, hc: 240, sv: 272.5, emo: '🛩️', box: [[-62.5, 62.5, 9.5], [-59.5, -49.5, 23.5], [-8.5, 2.5, 44.5], [2.5, 20.5, 67.5], [20.5, 37.5, 29.5]] },
  sea: { vc: 150, va: 95, climb: .12, lift: -150, hc: 180, sv: 230, emo: '🛩️', box: [[-42.5, 42.5, 7], [-40.5, 33.5, 21], [4.5, 16.5, 54]] },   // the seaplanes between the docks (38_dock.js): the field is the water
};
const Air = {
  on: true,
  ok(T) { return this.on && !(T && (T.hole || T._fastHz)) && Roads.ok(T); },
  key(rx, rz) { return (rx + 32768) * 65536 + (rz + 32768); },
  // ---- level 1: the airport of a region (cached; always computed at full detail) ----
  regCand(T, rx, rz) {
    const A = this.site(T, rx, rz); if (!A) return null;
    const hw = Math.abs(A.x1 - A.x0) * 0.5, hh = Math.abs(A.z1 - A.z0) * 0.5;
    return { type: 1, ix: rx, iz: rz, x: A.x, z: A.z, y: A.y, r: Math.max(hw, hh), kind: A.s ? A.s.kind : 1, style: 0, cu: 0, pri: lvHash(T.s, 2, rx, rz, 1, 0), tier: 2, flags: 0 };
  },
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
    for (let j = 0; j < 4; j++) for (const lat of [0, 180, -180, 360, -360]) {
      const rv = -AIR_RS, V0 = AIR_V0 + rv, o = AIR_DIR[(k0 + j) % 4], nx = -o[0], nz = -o[1], dx = -nz, dz = nx, F = s.R + (s.kind === 2 ? RD_RING : 0) + 110;   // o: out of the town; n: back towards it
      const fx = Math.round(s.x + o[0] * F + dx * lat), fz = Math.round(s.z + o[1] * F + dz * lat), x = fx - nx * AIR_V1, z = fz - nz * AIR_V1;
      const ax = x + (-AIR_UL - E) * dx + (V0 - E) * nx, az = z + (-AIR_UL - E) * dz + (V0 - E) * nz, bx = x + (AIR_UL + E) * dx + (AIR_V1 + E) * nx, bz = z + (AIR_UL + E) * dz + (AIR_V1 + E) * nz;
      const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
      if (x0 < X0 || z0 < Z0 || x1 >= X0 + AIR_G || z1 >= Z0 + AIR_G) continue;   // wholly inside the region
      if (x1 > hz[0] - 200 && x0 < hz[2] + 200 && z1 > hz[1] - 200 && z0 < hz[3] + 200) continue;   // away from the home and its street
      // and off the road from the home street to its town (T.link, a road of the land, not of the network)
      if (T.link) { const k = T.link, m = AIR_SK + RD_CLS[2].w + 30; if (x1 > k.x - m && x0 < k.x + m && z1 > Math.min(k.z0, k.z1) - m && z0 < Math.max(k.z0, k.z1) + m) continue; }
      let ok = true;
      for (const q of Settle.over(T, x0 - 300, z0 - 300, x1 + 300, z1 + 300, [])) {   // no settlement under it; its own town only at the forecourt
        const d = Math.hypot(Math.max(x0 - q.x, 0, q.x - x1), Math.max(z0 - q.z, 0, q.z - z1));
        if (d < q.R + (q === s ? (q.kind === 2 ? RD_RING + 30 : 24) : ST_SK + 40)) { ok = false; break; }
      }
      if (!ok) continue;
      // the ground: dry, not in the mountains, not too uneven
      // (about 180 samples: a few at the foot of a hill or in a pond are levelled or filled by the pad)
      let lo = 1e9, hi = -1e9, sum = 0, n = 0, wet = 0, mt = 0;
      for (let v = V0; v <= AIR_V1 && ok; v += 47) for (let u = -AIR_UL; u <= AIR_UL; u += 68) {
        const h = T.natC(x + u * dx + v * nx, z + u * dz + v * nz); if (T.m > .25 && (T.m > .4 || ++mt > 4)) { ok = false; break; }
        if (h < WL + 1) { if (++wet > 20) { ok = false; break; } continue; } if (h < lo) lo = h; if (h > hi) hi = h; sum += h; n++;
        if (hi - lo > 48) { ok = false; break; }   // (no use to ask on: these two only grow)
      }
      if (!ok || !n) continue;
      // and at the height of its town: land that lies a storey or more under or over that level is no place for it
      if (Math.abs(sum / n - s.y) > AIR_OFF) continue;
      const y = Math.max(WL0 + 4, s.y);
      return { key: this.key(rx, rz), rx, rz, s, name: s.name, x, z, y, nx, nz, dx, dz, fx, fz, x0, z0, x1, z1, rv, v0: V0, tw: AIR_TW, rd: null, I: null, cb: null, rt: [], hr: AIR_SK + RD_CLS[2].w + 2 };
    }
    return null;
  },
  // the airport whose rectangle (with its skirt) holds (x, z), or null
  at(T, x, z) {
    if (!this.ok(T)) return null; const rx = Math.floor(x / AIR_G), rz = Math.floor(z / AIR_G), M = T._air; let c = T._arl;
    if (!c || c.rx !== rx || c.rz !== rz) { if (!(M && M.has(this.key(rx, rz))) && this.askRegion && this.askRegion(T, rx, rz)) return null; c = T._arl = { rx, rz, A: this.site(T, rx, rz) }; }
    const A = c.A; return A && x >= A.x0 && x <= A.x1 && z >= A.z0 && z <= A.z1 ? A : null;
  },
  // the frame of an airport: world ↔ (u along the runway, v towards the town)
  uv(A, x, z) { const ex = x - A.x, ez = z - A.z; return [ex * A.dx + ez * A.dz, ex * A.nx + ez * A.nz]; },
  xz(A, u, v) { return [A.x + u * A.dx + v * A.nx, A.z + u * A.dz + v * A.nz]; },
  yaw(A, du, dv) { return Math.atan2(du * A.dx + dv * A.nx, du * A.dz + dv * A.nz); },   // the heading of a direction given in the frame
  inside(A, x, z, m) { const [u, v] = this.uv(A, x, z); return Math.abs(u) <= AIR_UL + m && v >= A.v0 - m && v <= AIR_V1 + m; },
  // ---- the obstacle limitation surfaces (see AIR_OL) ----
  // the height over the field that the surfaces of one runway allow at (u, v) of its frame, r cells around it (Infinity: free)
  over(u, v, r) {
    const O = AIR_OL, d = Math.max(0, Math.abs(u) - (r || 0) - AIR_RL - O.d0); if (d > O.len) return Infinity;
    const e = Math.abs(v) - (r || 0) - O.in - O.div * d; if (e <= 0) return O.sl * d;
    const h = O.sl * d + O.tr * e; return h < O.top ? h : Infinity;
  },
  // the box of the world in which the surfaces of field A may bind anything (below the top of the world)
  obox(A) {
    if (A.ob) return A.ob; const O = AIR_OL, L = Math.min(O.len, (LSY - A.y) / O.sl), U = AIR_RL + O.d0 + L, V = O.in + Math.abs(A.rv || 0) + O.div * L + O.top / O.tr;
    const ax = Math.abs(A.dx) * U + Math.abs(A.nx) * V, az = Math.abs(A.dz) * U + Math.abs(A.nz) * V; return A.ob = [A.x - ax, A.z - az, A.x + ax, A.z + az];
  },
  // the fields (airports and seaplane docks) whose surfaces may reach into region (rx, rz): those of the regions up to two away
  // Plain serializable field descriptor for worker->main Facts ('cprep') so main thread never runs Air.site / Air.dsite / Air.olNear
  plainField(A) {
    if (!A) return null;
    return {
      dock: A.dock ? 1 : 0, key: A.key, rx: A.rx, rz: A.rz, name: A.name,
      sgx: A.s ? A.s.gx : A.sgx, sgz: A.s ? A.s.gz : A.sgz, sk: A.s ? A.s.kind : A.sk,
      x: A.x, z: A.z, y: A.y, nx: A.nx, nz: A.nz, dx: A.dx, dz: A.dz,
      fx: A.fx, fz: A.fz, vs: A.vs, ky: A.ky,
      x0: A.x0, z0: A.z0, x1: A.x1, z1: A.z1,
      rv: A.rv, v0: A.v0, tw: A.tw, hr: A.hr, ob: this.obox(A),
    };
  },
  fromPlain(p) {
    return p ? Object.assign({ s: null, rd: null, I: null, cb: null, lb: null, rt: [] }, p) : null;
  },
  // NO LAND IS MADE IN A FRAME: on the page of a streamed world the fields round a region are told by a worker (Facts 'aol': the list
  // olNear makes, as plain descriptors). Finding them is finding the field and the dock of 25 regions, each with the roads and the
  // railways of its land: up to seconds. olTold(): are the fields that may reach into the box known here? Land.readyAt asks it, so
  // whoever reads the generator on the page (the trees a nest or a lair looks for ask ceil) waits and comes again.
  olTold(T, x0, z0, x1, z1) {
    if (!this.ok(T)) return true; const M = T._aol; let all = true;
    for (let rz = Math.floor(z0 / AIR_G); rz <= Math.floor(z1 / AIR_G); rz++) for (let rx = Math.floor(x0 / AIR_G); rx <= Math.floor(x1 / AIR_G); rx++) {
      if (M && M.has(this.key(rx, rz))) continue;
      if (Facts.get('aol', rx, rz) === undefined || !(T._aol && T._aol.has(this.key(rx, rz)))) all = false;
    }
    return all;
  },
  olPlain(T, rx, rz) { return this.ok(T) ? this.olNear(T, rx, rz).map(A => this.plainField(A)) : []; },
  olTake(T, rx, rz, r) { const M = T._aol || (T._aol = new Map()), k = this.key(rx, rz); if (!M.has(k)) M.set(k, (r || []).map(p => this.fromPlain(p))); },
  olNear(T, rx, rz) {
    const M = T._aol || (T._aol = new Map()), k = this.key(rx, rz); let N = M.get(k); if (N) return N; N = [];
    const X0 = rx * AIR_G, Z0 = rz * AIR_G, q0 = T.q, w0 = WL;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) for (const A of [this.site(T, rx + i, rz + j), this.dok && this.dok(T) ? this.dsite(T, rx + i, rz + j) : null]) {
      if (!A) continue; const b = this.obox(A); if (b[2] >= X0 && b[0] < X0 + AIR_G && b[3] >= Z0 && b[1] < Z0 + AIR_G) N.push(A);
    }
    T.q = q0; WL = w0; M.set(k, N); return N;
  },
  // what a field has built itself stands by its own plan (the terminal, the tower, the lamps; the piers of a dock)
  own(A, x, z) { return A.dock ? x >= A.x0 && x <= A.x1 && z >= A.z0 && z <= A.z1 : this.inside(A, x, z, 0); },
  // the height (y of the world) under which a thing at (x, z) reaching r cells around must stay: the lowest surface of the fields
  // around (Infinity: none)
  ceil(T, x, z, r) {
    if (!this.ok(T) || x >= -80 && x <= T.lx + 80 && z >= -40 && z <= T.lz + 80) return Infinity;
    let c = T._acl; const rx = Math.floor(x / AIR_G), rz = Math.floor(z / AIR_G);
    if (!c || c.rx !== rx || c.rz !== rz) c = T._acl = { rx, rz, N: this.olNear(T, rx, rz) };
    let y = Infinity;
    for (const A of c.N) { const b = A.ob; if (x < b[0] || x > b[2] || z < b[1] || z > b[3] || this.own(A, x, z)) continue; const ex = x - A.x, ez = z - A.z, h = A.y + this.over(ex * A.dx + ez * A.dz, ex * A.nx + ez * A.nz - (A.rv || 0), r); if (h < y) y = h; }
    return y;
  },
  // is (x, z) of the airport's own road where the pad of the field levels the land (with the width of the road)? There the road is held
  // at the height of the field (Span.prof, Xing.pin: A.hr)
  held(A, x, z) { if (!A.hr) return false; const uv = this.uv(A, x, z); return Math.hypot(Math.max(0, Math.abs(uv[0]) - AIR_UL), Math.max(0, A.v0 - uv[1], uv[1] - AIR_V1)) < A.hr; },
  // Terr.at, last thing: level the land at the airport (a smooth skirt around it); no road, path or water inside
  pad(T, A, x, z, h) {
    const [u, v] = this.uv(A, x, z), du = Math.max(0, Math.abs(u) - AIR_UL), dv = Math.max(0, A.v0 - v, v - AIR_V1), d = Math.hypot(du, dv);
    if (d >= AIR_SK) return h;
    const w = 1 - sstep(0, AIR_SK, d); h = Eco.on(T) ? Eco.face(T, x, z, h, A.y, w) : h + (A.y - h) * w;
    if (w > .5) { T.pool = 0; T.rk = 0; T.sand = 0; T.lf = 0; T.lq = 0; T.cl = 0; T.flat = Math.max(T.flat, w >= 1 ? 1 : Math.min(w, .99)); }
    if (!d) { T.rd = 0; T.rdb = 0; T.lk = 0; }
    return h;
  },
  label(T, x, z) { if (!this.ok(T)) return ''; const A = this.at(T, x, z); return A && this.inside(A, x, z, 0) ? '✈️ ' + tr('Аэропорт {0}', 'Airport {0}', A.name) : this.dlabel(T, x, z); },

  // ---- level 2: what the airport is made of ----
  // the paint of the ground at (u, v): a block id, or 0 for the land as it is. fine: the markings too (close up)
  // (rv: the centre line of the runway, A.rv)
  surf(I, u, v, fine, rv) {
    rv = rv || 0; const a = Math.abs(u), b = Math.abs(v - rv), TV = AIR_TV;
    if (b <= AIR_RW && a <= AIR_RL) {   // the runway: edge lines, the dashed centre line, the threshold "piano keys", the aiming points
      if (!fine) return I.rwy;
      if (b >= AIR_RW - 3 && b <= AIR_RW - 2) return I.line;
      if (a >= AIR_RL - 20 && a <= AIR_RL - 4 && b >= 3 && b <= AIR_RW - 6 && Math.floor(b / 4) % 2 === 0) return I.line;
      if (a >= AIR_RL - 150 && a <= AIR_RL - 110 && b >= 10 && b <= 18) return I.line;
      if ((v === rv || v === rv - 1) && a < AIR_RL - 40 && ((u + 990) % 40) < 22) return I.line;
      return I.rwy;
    }
    if (v > rv + AIR_RW && v < AIR_TW - 14) for (const c of AIR_CN) if (Math.abs(u - c) <= 14) return !fine ? I.taxi : u === c || v === rv + AIR_RW + 12 || v === rv + AIR_RW + 13 ? I.yel : I.taxi;
    if (v >= AIR_TW - 14 && v <= AIR_TW + 14 && a <= AIR_TX + 14) return fine && v === AIR_TW && a <= AIR_TX ? I.yel : I.taxi;
    if (v > AIR_TW + 14 && v < TV && u >= AIR_PU - 76 && u <= AIR_TU + 30) {   // the apron: lead-in lines and stop bars of the stands, the pilot's spot by the hangar
      if (fine) { for (const s of AIR_ST) { if (u === s && v < AIR_SV + 61) return I.yel; if (v === AIR_SV + 62 && Math.abs(u - s) <= 6) return I.yel; } if (u === AIR_PU && v < AIR_SV + 40) return I.yel; }
      return I.conc;
    }
    if (v >= TV && v <= TV + 48 && a <= AIR_TU) return I.floor;
    if (u >= AIR_PU - 80 && u <= -AIR_TU - 12 && v >= TV && v <= TV + 110 || u >= AIR_TU + 8 && u <= AIR_TU + 25 && v >= TV && v <= TV + 17) return I.conc;
    if (a <= AIR_TU + 2) {
      if (v >= TV + 49 && v <= TV + 53) return I.walk;
      if (v === TV + 54) return I.curb;
      if (v >= TV + 55 && v <= AIR_V1) return fine && a >= 20 && (v === TV + 81 || v === TV + 109 || v > TV + 81 && v < TV + 109 && u % 12 === 0) ? I.line : I.taxi;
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
  // The lights of the field as the eye sees them (Flare, 57_flare.js; drawn by Plane.lights): [x, y, z, kind, du, a, b, 0] per lamp in world
  // cells, du = ±1 the way along the runway it faces (0 — all round), made once per airport. Kinds: 0 runway edge (white), 1 centreline (its
  // colour by how much runway is left ahead of the one it faces: white, then red and white, then red), 2 threshold (green to the approach)
  // and runway end (red to the runway) in one fixture, 3 approach light (a = the flasher's turn from the far end, b = how many), 4 PAPI
  // (a = its angle: white seen from above it, red from below), 5 taxiway edge (blue), 6 apron floodlight, 7 the beacon on the tower.
  // The glide path of the game is 1:16 (fly(): 3.58°), so the PAPI angles straddle that: on the path two white and two red.
  lamps(A) {
    if (A.lp) return A.lp; const L = [], RL = AIR_RL, RW = AIR_RW, rv = A.rv;
    const at = (u, v, h, k, du, a, b) => { const [x, z] = this.xz(A, u, k < 5 ? v + rv : v); L.push(x, A.y + h, z, k, du || 0, a || 0, b || 0, 0); };
    for (let u = -RL; u <= RL; u += 20) for (const v of [-RW - 2, RW + 2]) at(u + .5, v + .5, 1.05, 0);
    for (let u = -RL + 10; u <= RL - 10; u += 10) for (const du of [-1, 1]) at(u + .5, .5, .08, 1, du, (RL - du * u) / (2 * RL), (u / 10) & 1);
    for (const sg of [-1, 1]) for (let v = -RW; v <= RW; v += 4) at(sg * (RL + 2.5), v + .5, 1.05, 2, sg);
    for (const sg of [-1, 1]) {
      const n = 6; for (let k = 0; k < n; k++) { const a = RL + 48 - 8 * k; at(sg * a + .5, .5, 3.05, 3, sg, k, n); }
      for (let v = -10; v <= 9; v += 3) if (Math.abs(v + .5) > 2) at(sg * (RL + 32) + .5, v + .5, 3.05, 3, sg, -1, n);
      for (let i = 0; i < 4; i++) at(sg * (RL - 70) + .5, -RW - 8 - 3 * i + .5, 1.05, 4, sg, (Math.atan2(1, 16) + (1.5 - i) * .0058));   // the unit by the runway first
    }
    for (let u = -AIR_TX + 20; u <= AIR_TX - 20; u += 20) if (!AIR_CN.some(c => Math.abs(u - c) < 16)) for (const v of [AIR_TW - 18, AIR_TW + 18]) if (v !== AIR_TW + 18 || u < AIR_PU - 76 || u > AIR_TU + 30) at(u + .5, v + .5, 1.05, 5);
    for (const u of [-160, 0, 160]) at(u + .5, AIR_TV - 2.5, 30.9, 6);
    at(AIR_TU + 16.5, AIR_TV + 8.5, 79.1, 7);
    return A.lp = new Float32Array(L);
  },
  parts(I, lod) {
    const P = [], bx = (u0, u1, v0, v1, y0, y1, id) => { if (u0 <= u1 && v0 <= v1 && y0 <= y1) P.push(u0, u1, v0, v1, y0, y1, id); }, TV = AIR_TV, TU = AIR_TU, G = TU + 8, H = AIR_PU;   // G: the tower (u), H: the middle of the hangar
    if (lod) {   // a far tile: the volumes only (the terminal and the tower first: the farthest levels take only those)
      bx(-TU, TU, TV, TV + 48, 0, 27, I.lodGlass); bx(-TU - 2, TU + 2, TV - 2, TV + 50, 28, 29, I.roof);
      bx(G + 4, G + 13, TV + 4, TV + 13, 0, 65, I.tower); bx(G, G + 17, TV, TV + 17, 66, 75, I.lodGlass); bx(G - 1, G + 18, TV - 1, TV + 18, 76, 77, I.roof);
      bx(H - 78, H + 66, TV + 2, TV + 110, 0, 16, I.hang); bx(H - 64, H + 52, TV + 2, TV + 110, 17, 40, I.hang); bx(H - 40, H + 28, TV + 2, TV + 110, 41, 58, I.hang);
      return P;
    }
    // the terminal: glass walls on frames, doors to the stands and to the town, a flat roof with a canopy over the kerb
    const wallU = (v, gaps) => { let u = -TU; for (const g of gaps.concat([[9999, 9999]])) { bx(u, Math.min(TU, g[0] - 1), v, v, 0, 27, I.glass); if (g[0] < 9999) { bx(g[0], g[1], v, v, 12, 27, I.glass); bx(g[0], g[1], v, v, 11, 11, I.frame); } u = g[1] + 1; }
      for (let q = -TU; q <= TU; q += 10) if (!gaps.some(g => q >= g[0] && q <= g[1])) bx(q, q, v, v, 0, 27, I.frame); bx(-TU, TU, v, v, 27, 27, I.frame); };
    wallU(TV, AIR_ST.map(s => [s + 20, s + 26])); wallU(TV + 48, [[-63, -57], [-3, 3], [57, 63]]);
    for (const u of [-TU, TU]) { bx(u, u, TV + 1, TV + 47, 0, 27, I.glass); for (let v = TV; v <= TV + 48; v += 8) bx(u, u, v, v, 0, 27, I.frame); }
    bx(-TU - 2, TU + 2, TV - 2, TV + 50, 28, 29, I.roof); bx(-TU - 3, TU + 3, TV - 3, TV - 3, 27, 29, I.frame); bx(-TU - 3, TU + 3, TV + 51, TV + 51, 27, 29, I.frame);
    bx(-90, 90, TV + 52, TV + 63, 20, 20, I.roof); for (const u of [-90, -30, 30, 89]) bx(u, u + 1, TV + 61, TV + 62, 0, 19, I.steel);
    bx(-50, 50, TV + 48, TV + 49, 30, 36, I.sign); bx(-44, 44, TV + 50, TV + 50, 32, 34, I.gw);   // the lit sign over the entrance
    // inside: two rows of check-in desks with the passage between them, a wall with a band of light behind them, the departures board over the passage
    for (const sg of [-1, 1]) {
      for (let u = 10; u + 5 <= 66; u += 8) { const a = sg > 0 ? u : -u - 5; bx(a, a + 5, TV + 28, TV + 30, 0, 3, I.desk); bx(a, a + 5, TV + 28, TV + 30, 4, 4, I.top); }
      const a0 = sg > 0 ? 8 : -70, a1 = sg > 0 ? 70 : -8; bx(a0, a1, TV + 20, TV + 20, 0, 14, I.wall); bx(a0, a1, TV + 21, TV + 21, 10, 11, I.sign); bx(a0, a1, TV + 24, TV + 25, 0, 1, I.dark);
    }
    bx(-26, 26, TV + 20, TV + 20, 15, 22, I.board); for (const y of [16, 18, 20]) for (let u = -24; u <= 23; u += 3) if (hash2(u, y, 77) < .72) bx(u, u + 1, TV + 21, TV + 21, y, y, I.amber);
    for (const s of AIR_ST) { bx(s - 20, s - 2, TV + 9, TV + 10, 0, 1, I.seat); bx(s - 20, s - 2, TV + 11, TV + 11, 0, 4, I.seat); }   // benches in the departures hall
    for (let u = TU - 20; u >= -TU + 20; u -= 20) for (const v of [TV + 8, TV + 24, TV + 40]) bx(u, u + 1, v, v + 1, 27, 27, I.gw);
    // the control tower
    bx(G + 4, G + 13, TV + 4, TV + 13, 0, 65, I.tower); bx(G, G + 17, TV, TV + 17, 66, 66, I.frame);
    bx(G, G + 17, TV, TV, 67, 75, I.glass); bx(G, G + 17, TV + 17, TV + 17, 67, 75, I.glass); bx(G, G, TV + 1, TV + 16, 67, 75, I.glass); bx(G + 17, G + 17, TV + 1, TV + 16, 67, 75, I.glass);
    for (const [u, v] of [[G, TV], [G + 17, TV], [G, TV + 17], [G + 17, TV + 17]]) bx(u, u, v, v, 67, 75, I.frame);
    bx(G + 2, G + 15, TV + 2, TV + 3, 67, 69, I.dark); bx(G - 1, G + 18, TV - 1, TV + 18, 76, 77, I.roof); bx(G + 8, G + 9, TV + 8, TV + 9, 78, 90, I.steel); bx(G + 8, G + 9, TV + 8, TV + 9, 91, 91, I.gr);
    // the hangar: an arch of sheet metal open towards the apron, with a red edge, tall and wide enough for the plane of the pilot
    for (let u = H - 80; u <= -TU - 12; u++) {
      const t = (u - H + 6) / 74, h = 12 + Math.round(48 * Math.sqrt(Math.max(0, 1 - t * t)));
      bx(u, u, TV + 2, TV + 110, h - 1, h, I.hang); bx(u, u, TV + 2, TV + 2, h - 2, h, I.red); bx(u, u, TV + 110, TV + 110, 0, h - 2, I.hang);
      if (Math.abs(t) > .98) bx(u, u, TV + 3, TV + 109, 0, h - 2, I.hang);
    }
    // mobile stairs at every stand, up to the front door of the plane (on its side towards +u): a landing at the sill and ten steps down
    const d0 = Math.floor(AIR_DOOR) - 2, d1 = d0 + 5, n = Math.round(AIR_FL);
    for (const s of AIR_ST) {
      bx(s + 10, s + 12, d0, d1, 0, n - 1, I.stair); for (let i = 0; i < n; i++) bx(s + 13 + 2 * i, s + 14 + 2 * i, d0, d1, 0, n - 2 - i, I.stair);
      for (const v of [d0 - 1, d1 + 1]) { bx(s + 10, s + 12, v, v, n, n + 3, I.rail); for (let i = 0; i < n; i++) bx(s + 13 + 2 * i, s + 14 + 2 * i, v, v, n - 1 - i, n + 2 - i, I.rail); }
    }
    // lights: floodlight masts on the apron, runway edge lights, threshold lights, approach lights, blue taxiway edge lights; the windsock
    for (const u of [-160, 0, 160]) { bx(u, u, TV - 2, TV - 2, 0, 30, I.steel); bx(u - 2, u + 2, TV - 4, TV - 2, 31, 31, I.gw); }
    for (let u = -AIR_RL; u <= AIR_RL; u += 40) for (const v of [-AIR_RW - 2, AIR_RW + 2]) bx(u, u, v, v, 0, 0, I.gw);
    for (let v = -AIR_RW; v <= AIR_RW; v += 6) { bx(-AIR_RL - 3, -AIR_RL - 2, v, v, 0, 0, I.gg); bx(AIR_RL + 2, AIR_RL + 3, v, v, 0, 0, I.gg); }
    for (const sg of [-1, 1]) { for (let a = AIR_RL + 8; a <= AIR_RL + 48; a += 8) { const u = sg * a; bx(u, u, -1, 0, 0, 1, I.steel); bx(u, u, -1, 0, 2, 2, I.gw); } bx(sg * (AIR_RL + 32), sg * (AIR_RL + 32), -10, 9, 2, 2, I.gw); }
    for (let u = -AIR_TX + 20; u <= AIR_TX - 20; u += 20) if (!AIR_CN.some(c => Math.abs(u - c) < 16)) for (const v of [AIR_TW - 18, AIR_TW + 18]) if (v !== AIR_TW + 18 || u < AIR_PU - 76 || u > AIR_TU + 30) bx(u, u, v, v, 0, 0, I.gb);
    for (const sg of [-1, 1]) for (let i = 0; i < 4; i++) { const u = sg * (AIR_RL - 70), v = -AIR_RW - 8 - 3 * i; bx(u, u, v, v, 0, 0, I.dark); }   // the PAPI boxes (their light: Air.lamps)
    bx(AIR_TU + 16, AIR_TU + 16, AIR_TV + 8, AIR_TV + 8, 78, 78, I.steel);   // the beacon on the tower roof
    bx(60, 60, -AIR_RW - 18, -AIR_RW - 18, 0, 11, I.white); for (let i = 0; i < 6; i++) bx(61 + i, 61 + i, -AIR_RW - 18, -AIR_RW - 18, 10, 11, i & 1 ? I.white : I.orange);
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
  keep(L, X0, Z0, kp, cl) {
    if (cl) { cl.fill(LSY); if (this.ceil(L.T, X0 + 8, Z0 + 8, 12) < LSY) for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) cl[k << 4 | i] = Math.min(LSY, Math.floor(this.ceil(L.T, X0 + i + .5, Z0 + k + .5, 0))); }   // nor over the surfaces of a runway (AIR_OL)
    const A = this.col(L.T, X0, Z0); if (!A) return;
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) if (this.inside(A, X0 + i, Z0 + k, 4)) kp[k << 4 | i] = LSY;
  },
  // Land.gen hook: the paint of the field and everything built on it
  draw(L, X0, Z0, put) {
    const A = this.col(L.T, X0, Z0); if (!A) return; const I = this.pal(L, A), y = A.y;
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) { const [u, v] = this.uv(A, X0 + i, Z0 + k); if (Math.abs(u) > AIR_UL || v < A.v0 || v > AIR_V1) continue; const id = this.surf(I, u, v, 1, A.rv); if (id) put(X0 + i, y - 1, Z0 + k, id); }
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
        const [u, v] = this.uv(A, Math.floor(X0 + (i - 1) * step + step / 2), Math.floor(Z0 + (k - 1) * step + step / 2)); if (Math.abs(u) > AIR_UL || v < A.v0 || v > AIR_V1) continue;
        const id = this.surf(I, u, v, fine, A.rv); if (id) sf[k * N + i] = id;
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
    if (A.rd) return A.rd;
    const s = A.s || (A.sgx != null ? (A.s = Settle.cell(T, A.sgx, A.sgz).s) : null);
    if (!s) return A.rd = null;
    const px = A.fx + A.nx * 70, pz = A.fz + A.nz * 70;
    const W = Roads.clip(Roads.smooth([s.x, s.z, px, pz, A.fx + A.nx * 20, A.fz + A.nz * 20, A.fx, A.fz], T), s, 0);
    const e = { x: A.fx, z: A.fz, R: 14, y: A.y, kind: 1, gx: s.gx, gz: s.gz, b: s.b, name: s.name, air: A };
    const r = A.rd = Roads.mk('a' + A.key, 2, W, s, e); r.air = A; return r;
  },
  // the airport roads whose line may pass the rectangle
  roads(T, x0, z0, x1, z1, out) {
    if (!this.ok(T)) return out;
    for (let rz = Math.floor((z0 - 1100) / AIR_G); rz <= Math.floor((z1 + 1100) / AIR_G); rz++) for (let rx = Math.floor((x0 - 1100) / AIR_G); rx <= Math.floor((x1 + 1100) / AIR_G); rx++) {
      const A = this.site(T, rx, rz); if (!A) continue; const r = this.road(T, A); if (r && r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) out.push(r);
    }
    return out;
  },
  // the corner points of a road line (before it is rounded) with a way around every airport in its path: along the rectangle grown by
  // a margin, the shorter side, with a point every 40 cells so that the rounding stays outside. skip — the airport the road leads to; far — farther out
  // by this much (a railway, outside the road that goes round the field: RL_AIR)
  // taut — the way round is drawn tight: from the last corner before the field straight to the first border point it sees, and so on out
  // (a road ran past the corner of the field and turned back); 10 farther out, for the arc of Roads.turn cuts the corner by .41 of its radius
  dodge(T, V, skip, far, taut) {
    if (!this.ok(T) || V.length < 4) return V;
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < V.length; i += 2) { x0 = Math.min(x0, V[i]); x1 = Math.max(x1, V[i]); z0 = Math.min(z0, V[i + 1]); z1 = Math.max(z1, V[i + 1]); }
    for (let rz = Math.floor((z0 - 600) / AIR_G); rz <= Math.floor((z1 + 600) / AIR_G); rz++) for (let rx = Math.floor((x0 - 600) / AIR_G); rx <= Math.floor((x1 + 600) / AIR_G); rx++) {
      const A = this.site(T, rx, rz); if (!A || A === skip) continue;
      const m = 70 + (far || 0) + (taut ? 10 : 0), R = [A.x0 + AIR_SK - 8 - m, A.z0 + AIR_SK - 8 - m, A.x1 - AIR_SK + 8 + m, A.z1 - AIR_SK + 8 + m];
      // (a piece that passes through the rectangle, not one that ends on its border)
      const ins = (x, z) => x > R[0] && x < R[2] && z > R[1] && z < R[3], thru = i => { for (let k = 0; k <= 64; k++) if (ins(V[i] + (V[i + 2] - V[i]) * k / 64, V[i + 1] + (V[i + 3] - V[i + 1]) * k / 64)) return true; return false; };
      let i0 = -1, i1 = -1; for (let i = 0; i + 3 < V.length; i += 2) if (Roads.hits(V[i], V[i + 1], V[i + 2], V[i + 3], R) && thru(i)) { if (i0 < 0) i0 = i; i1 = i; }
      if (i0 < 0) continue;
      // where the line enters and leaves the grown rectangle (just outside its border)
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
        if (taut) {
          const L = [[V[i0], V[i0 + 1]], P, ...ts.slice(1, -1).map(pt), Q, [V[i1 + 2], V[i1 + 3]]], free = (a, b) => { for (let k = 0; k <= 128; k++) if (ins(a[0] + (b[0] - a[0]) * k / 128, a[1] + (b[1] - a[1]) * k / 128)) return false; return true; };
          for (let j = 1; j + 1 < L.length;) if (free(L[j - 1], L[j + 1])) { L.splice(j, 1); if (j > 1) j--; } else j++;
          const O = [L[0]], n = L.length - 1; for (let j = 1; j <= n; j++) {   // (a point 40 before and after every border corner: the rounding of the long legs stays by it)
            const a = L[j - 1], b = L[j], d = Math.hypot(b[0] - a[0], b[1] - a[1]), at = k => O.push([a[0] + (b[0] - a[0]) * k / d, a[1] + (b[1] - a[1]) * k / d]);
            if (d > 100 && j > 1) at(40); if (d > 100 && j < n) at(d - 40); O.push(b); }
          V = V.slice(0, i0).concat(...O, V.slice(i1 + 4)); continue;
        }
      const out = V.slice(0, i0 + 2).concat(P);
      for (let j = 1; j < ts.length; j++) { const a = pt(ts[j - 1]), b = pt(ts[j]), n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 40)); for (let q = 1; q <= n; q++) { const c = pt(ts[j - 1] + (ts[j] - ts[j - 1]) * q / n); out.push(c[0], c[1]); } }
      V = out.concat(Q, V.slice(i1 + 2));
    }
    return V;
  },

  // ---- level 3: the routes ----
  // the next airport in direction k (0 +x, 1 +z, 2 −x, 3 −z) along the row or the column of regions, up to AIR_HOP regions away: the regions
  // between are empty, so seen from it this airport is the next one the other way, and every airport flies at most one route each way
  // (a seaplane dock asks the docks the same way: 38_dock.js)
  nb(T, A, k) { const S = A.dock ? this.dsite : this.site; for (let j = 1; j <= AIR_HOP; j++) { const B = S.call(this, T, A.rx + AIR_DIR[k][0] * j, A.rz + AIR_DIR[k][1] * j); if (B) return B; } return null; },
  // the route that leaves A in direction k (null: no airport there). One object for both ends: the airport to the west or north owns it.
  // Its place in the timetable of its two airports (ph) is given by Air.slot (38_airslot.js): the routes that share an airport are
  // put in one after another, so a route asks first for those of its two airports that go in before it (Air.before).
  route(T, A, k) {
    if (k >= 2) { const B = this.nb(T, A, k); return B ? this.route(T, B, k - 2) : null; }
    if (A.rt[k] !== undefined) return A.rt[k];
    const R = this.raw(T, A, k); if (!R) return A.rt[k] = null;
    const F = this.given(T, A, k); if (F) { R.out = F[0]; R.ph = F[1]; R.g = F[2]; return A.rt[k] = R.out ? null : R; }   // its place came from a worker (38_airslot.js)
    const put = []; for (const Q of this.before(T, R)) { const D = this.route(T, Q.A, Q.k); if (D) put.push(D); }
    this.slot(T, R, put); return A.rt[k] = R.out ? null : R;   // a route with no place in the timetable is not flown
  },
  // the route before it has a place in the timetable: its two flights, its aircraft and its airline, and the round trip: every route
  // of the world goes round in a whole number of AIR_P0 and lies at its two gates for what the flights leave of it (G, AIR_GMIN at the
  // least), so the traffic of an airport repeats and what is checked over one period holds for ever
  raw(T, A, k) {
    const W = A.rw || (A.rw = []); if (W[k] !== undefined) return W[k];
    const B = this.nb(T, A, k); if (!B) return W[k] = null;
    const q0 = T.q, w0 = WL; T.q = 0; const ty = A.dock ? 'sea' : this.type(T, A, B, k);
    const ab = this.fly(T, A, B, k, k + 2, ty), ba = this.fly(T, B, A, k + 2, k, ty), fl = ab.dur + ba.dur, P = AIR_P0 * Math.ceil((fl + 2 * AIR_GMIN) / AIR_P0), id = A.key * 2 + k;
    T.q = q0; WL = w0;
    return W[k] = { A, B, k, ab, ba, P, G: (P - fl) / 2, g: 0, ph: 0, id, ty, al: this.line(T, id), mv: [null, null], out: 0 };
  },
  // the aircraft of a route: jets between two cities (mostly), turboprops where a town is small
  type(T, A, B, k) { const sk = X => (X.s ? X.s.kind : X.sk) === 2, n = sk(A) + sk(B), h = hash2(A.rx * 5 + k, A.rz * 3 - k, T.s + 947); return h < [.2, .5, .85][n] ? 'jet' : 'prop'; },
  // the airline of a route: its two letters (the flight numbers) and its colours (the tail and the stripe)
  line(T, id) {
    const h = k => hash2(id, k, T.s + 4471), L = AIR_LINES[Math.floor(h(1) * AIR_LINES.length)], a = 'ABCDEFGHJKLMNOPRSTUVWXYZ';
    return { code: a[Math.floor(h(2) * a.length)] + a[Math.floor(h(3) * a.length)], tail: L[0], band: L[1], no: 100 + Math.floor(h(4) * 800) & ~1 };
  },
  // the flight number of plane i of route R on its way from A
  fno(R, i, A) { return R.al.code + ' ' + (R.al.no + i * 2 + (A === R.A ? 0 : 1)); },
  // where plane i (0, 1) of a route is at clock second S: on a path (p, t), or at a gate (gate: the airport, left: seconds until it leaves)
  when(R, i, S) {
    let t = ((S - R.ph - i * R.P / 2) % R.P + R.P) % R.P;
    if (t < R.ab.dur) return { p: R.ab, t, from: R.A, to: R.B, gate: null, left: 0 };
    const gb = R.G + R.g, ga = R.G - R.g;   // the stay at the gate of B and of A (stay: the whole of it, left: what is left)
    t -= R.ab.dur; if (t < gb) return { p: R.ab, t: R.ab.dur, from: R.B, to: R.A, gate: R.B, left: gb - t, stay: gb };
    t -= gb; if (t < R.ba.dur) return { p: R.ba, t, from: R.B, to: R.A, gate: null, left: 0 };
    t -= R.ba.dur; return { p: R.ba, t: R.ba.dur, from: R.A, to: R.B, gate: R.A, left: ga - t, stay: ga };
  },
  // whether route(T, A, k) is already worked out (or known not to exist): then asking it costs nothing
  known(T, A, k) {
    const M = A.dock ? T._dock : T._air; if (!M) return false;
    for (let j = 1; j <= AIR_HOP; j++) { const B = M.get(this.key(A.rx + AIR_DIR[k][0] * j, A.rz + AIR_DIR[k][1] * j) + (A.dock ? DOCK_K : 0)); if (B === undefined) return false; if (B) return k < 2 ? A.rt[k] !== undefined : B.rt[k - 2] !== undefined; }
    return true;
  },
  // the clock second at or after S when plane i of route R closes its doors at airport X and leaves (it boards for AIR_GATE seconds before)
  dep(R, i, X, S) { const t = ((S - R.ph - i * R.P / 2) % R.P + R.P) % R.P, g = X === R.A ? 0 : R.ab.dur + R.G + R.g; return S + ((g - t) % R.P + R.P) % R.P; },
  // seconds from S until plane i of the route opens its boarding at airport A (0 — boarding now)
  next(R, i, S, A) {
    const q = this.when(R, i, S); if (q.gate === A) return 0;
    const t = ((S - R.ph - i * R.P / 2) % R.P + R.P) % R.P, g = A === R.B ? R.ab.dur : R.ab.dur + R.G + R.g + R.ba.dur;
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
  // The runway in use: every aircraft of an airport takes off and lands the same way along it (+1: towards +u), as on a real field,
  // where the wind names the runway. So the ground is one circuit, never two aircraft nose to nose: from the stands along the taxiway
  // to the end of the runway, down the runway, off it at the far end and back along the taxiway to the stands. A flight turns towards
  // the other town once it is in the air (flights used to take off towards the other airport and land coming from theirs: two of them
  // met head on on the one taxiway and on the runway, and no timetable had room for all the routes of a busy field).
  way(T, A) { return hash2(A.rx * 2 + (A.dock ? 1 : 0), A.rz, T.s + 977) < .5 ? 1 : -1; },
  // The way is laid out as points with a top speed and the pull and brakes allowed there; a pass forward and one back give the speed
  // at every point (it stops where it must: the end of the pushback, the line-up, the stand), and the times follow from the speeds.
  fly(T, A, B, sa, sb, ty) {
    sa %= 4; sb %= 4; const K = AIR_K[ty || 'jet'];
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
    const ua = AIR_ST[sa], ub = AIR_ST[sb], sg = this.way(T, A), sgB = this.way(T, B);
    // at the stand, then pushed back by the tug: straight back and a quarter turn, tail first, to face along the taxiway
    const pr = 48, pb = A.tw + pr, ra = A.rv || 0, rb = B.rv || 0;   // (ra, rb: the centre lines of the two runways)   // the pushback: straight back to pb, then a quarter turn of radius pr onto the taxiway
    add(A, ua, K.sv, A.y, 0, 1, 1, 1); hold(0);
    for (let v = K.sv - 2; v >= pb; v -= 2) add(A, ua, v, A.y, AIR_PB, 1, 1.2, 1);
    for (let j = 1; j <= 36; j++) { const f = j / 36 * Math.PI / 2; add(A, ua + pr * sg - pr * sg * Math.cos(f), pb - pr * Math.sin(f), A.y, AIR_PB, 1, 1.2, 1); }
    hold(3);
    // taxi to the far end of the runway and line up
    line(A, [[ua + pr * sg, A.tw], [-AIR_TX * sg, A.tw], [-AIR_TX * sg, ra], [-370 * sg, ra]], 24, A.y, [22], 4, 5, 0); hold(3);
    const t0 = X.length;
    // the take-off roll (a jet lifts off at about 125 cells a second, some 325 cells down the runway; a turboprop at about 100, sooner)
    for (let u = -366; u <= K.lift; u += 4) add(A, u * sg, ra, A.y, 400, 24, 20, 0);
    const lift = X.length - 1;
    // in the air: straight on for a while, a smooth curve to the final approach of the other runway, the final approach
    // in the air: straight on for a while, then a turn of radius 900 or more towards a point on the extended centre line of the other
    // runway, then along that line (steering back onto it) down to the touchdown point
    const p0 = this.xz(A, K.lift * sg, ra), p1 = this.xz(A, 455 * sg, ra), td = this.xz(B, -350 * sgB, rb), Lx = B.dx * sgB, Lz = B.dz * sgB, I = [td[0] - Lx * 2200, td[1] - Lz * 2200];
    const air = [[p0[0], p0[1]]], nst = Math.round((455 - K.lift) / 8); for (let j = 1; j <= nst; j++) air.push([p0[0] + (p1[0] - p0[0]) * j / nst, p0[1] + (p1[1] - p0[1]) * j / nst]);
    for (const q of this.dubins(p1[0], p1[1], Math.atan2(A.dx * sg, A.dz * sg), I[0], I[1], Math.atan2(Lx, Lz), 900, 8)) air.push(q);
    for (let j = 1; j <= 275; j++) air.push([I[0] + (td[0] - I[0]) * j / 275, I[1] + (td[1] - I[1]) * j / 275]);
    const S = [0]; for (let j = 1; j < air.length; j++) S.push(S[j - 1] + Math.hypot(air[j][0] - air[j - 1][0], air[j][1] - air[j - 1][1]));
    const SL = S[S.length - 1], Hc = Math.max(Math.max(A.y, B.y) + K.hc, K.hc + 130), des = d => d <= 1100 ? B.y + d / 16 : B.y + 1100 / 16 + (d - 1100) * .12;
    // the height: the climb, the cruise and the glide, but clear of the ground (the natural terrain with its woods and houses, more of a margin
    // away from the runways): every 4th point is measured, the highest of the neighbours counts, then the climbs before and the descents after a
    // raised point are kept gentle
    const na = air.length, H = new Float64Array(na), Gr = new Float64Array(na).fill(-1e9);
    for (let j = 0; j < na; j += 4) { const d = Math.min(S[j], SL - S[j]), g = T.nat(air[j][0], air[j][1]) + 110 * clamp((d - 300) / 1200, 0, 1); for (let k = Math.max(0, j - 6); k <= Math.min(na - 1, j + 6); k++) Gr[k] = Math.max(Gr[k], g); }
    for (let j = 0; j < na; j++) H[j] = Math.max(Math.min(A.y + S[j] * K.climb, Hc, des(SL - S[j])), j && j < na - 1 ? Gr[j] : -1e9);
    for (let j = na - 3; j > 0; j--) H[j] = Math.max(H[j], H[j + 1] - K.climb * (S[j + 1] - S[j]));
    for (let j = 2; j < na - 1; j++) H[j] = Math.max(H[j], H[j - 1] - .12 * (S[j] - S[j - 1]));
    for (let j = 1; j < na; j++) { const d = SL - S[j]; X.push(air[j][0]); Z.push(air[j][1]); Y.push(H[j]); VM.push(d <= 1100 ? K.va : K.vc); AC.push(18); DC.push(12); RV.push(0); HD.push(-1); }
    const down = X.length - 1;
    // the landing roll, off the runway at the first connector it has slowed down for that lies beyond its stand (the taxiway is one
    // way, back towards the stands), and along the taxiway to the stand
    const xe = AIR_CN.map(c => c * sgB).sort((a, b) => (a - b) * sgB).find(c => (c + 350 * sgB) * sgB >= K.va * K.va / 40 + 40 && (c - ub) * sgB >= 60) || AIR_TX * sgB;
    line(B, [[-350 * sgB, rb], [xe, rb], [xe, B.tw], [ub, B.tw], [ub, K.sv]], 24, B.y, [K.va, 22, 22, 10], 4, 20, 0);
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
    return { n: m, dur, x: px, y: py, z: pz, yaw, pit, bnk, v: pv, gnd, tOff: tl, tTd: tt, tRoll: TA[t0], A, B, sa, sb, ty: ty || 'jet' };
  },
};
const _awrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };

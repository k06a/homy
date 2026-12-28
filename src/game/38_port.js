// ---------- sea ports and the sea lanes between them, a pure function of the seed ----------
// THE HIERARCHY (each level reads only the levels above it; nothing is stored, everything is computed where it is asked for):
//  1. A town or a city on the sea shore (Settle: s.sea, or s.geo 'coast') has a port: a pier of concrete on piles that goes straight out
//     from the shore into the sea, from the point of the shore nearest the town, and a basin dredged around it (Terr.at: pad). A pier is
//     PW cells wide and as long as the biggest ship it serves needs: 76 m at a village, 176 m at a town, 228 m at a city.
//  2. A pier has two berths, one along each side: the right one (+u) for the line to another port, the left one (−u) for the port's own
//     ship that goes out to sea and comes back (fishing, towing, research, a cruise round the bay). The ship lies alongside, bow to the sea.
//  3. Lines: two ports are joined when each is the nearest port the other reaches over open water (a straight run, or one bend round a
//     headland or an island); two ships sail every line, half a round trip apart, keeping to the right of each other.
//  4. What sails a line follows from the two ports (a city and a city: cargo and cruise ships; towns: ferries, steamers, hovercraft),
//     what stays at home from the port itself; the look of a ship from the line. Where a ship is follows from the world clock alone
//     (77_ship.js), so it needs no saving and every player sees the same ship at the same place.
// The sea is read through one field, Terr.seaE (x, z) of the continents and islands (31_terrgeo.js): below 0 is open sea, more negative
// is deeper. Roads never cross wide sea (RD_SEA), so the towns of an island or across a strait are reached by these ships.
const PORT_UKC = 1.1;   // a voyage is sailed by a ship the water of its whole track carries: the depth is at least PORT_UKC draughts of the hull (the
// depth to draught ratio of a sheltered channel at concept design, PIANC report 121 "Harbour approach channels: design guidelines", 2014)
const PORT_SW = 2, PORT_LW = 90;   // cells of water a lane and a turning basin keep under a hull at least; half the width of a lane
const PORT_NONE = [], PORT_OFF = 110, PORT_PW = 36, PORT_DECK = 7, PORT_DEEP = 40, PORT_BW = 280, PORT_PL = [380, 880, 1140];
const PORT_MIN = 70;   // a sea lane keeps this far (cells) from any shore
const PORT_ROUND = 260;   // the radius of the turn of a home voyage round its ground (cells)
// A port stands where nothing is built over its pier and over the berths along both its sides, and only where a ship can leave it
// (Port.leaves): the smallest ship of its own list has room at its berth and in a turning basin off its pier (PORT_SM: its length and beam
// in cells, tools/idle.test.mjs holds it to the catalog), and a tour of its home ship has water (Port.tour).
// PORT_BM, PORT_LM: the beam of the widest and the length of the longest ship a pier of each kind serves (cells; tools/voyage.test.mjs).
// PORT_TOUR: what a tour of the home ship is tried with, the longest first: [the share of the length drawn for it, the radius of its turn].
// PORT_OWN_GW: the tour of a port keeps clear of the lanes of the other harbours (Port.others), by PORT_OWN cells and the water either hull sweeps.
const PORT_OWN_GW = 152, PORT_OWN = 60;
const PORT_SM = [[100, 27], [100, 27], [170, 58]], PORT_TOUR = [[1, 260], [.7, 260], [.5, 260], [.5, 180], [.35, 180], [.25, 130]];
const PORT_ALONG = [0, 360, -360, 720, -720, 1080, -1080], PORT_BM = [90, 140, 180], PORT_LM = [340, 800, 995], PORT_STEP = 12;   // (STEP: no bridge is narrower than what a grid of 12 cells finds: a footbridge with its margin is 21 across)
// the ships of each kind of place (ids of SHIP in build/items/72_ships.mjs): [what sails a line, what stays at home]
const PORT_LINE = [['hover', 'catferry', 'paddle'], ['ferry', 'catferry', 'river', 'paddle', 'hover', 'ferry'], ['container', 'tanker', 'bulk', 'lng', 'carrier', 'cruise', 'cruise', 'ferry', 'container']];
const PORT_HOME = [['trawler', 'yacht', 'trawler', 'hover', 'yacht', 'tug'], ['trawler', 'tug', 'research', 'superyacht', 'tallship', 'barge', 'yacht', 'icebreaker'], ['tug', 'research', 'destroyer', 'icebreaker', 'superyacht', 'tallship', 'barge', 'trawler']];
const Port = {
  on: true,
  ok(T) { return this.on && !(T && (T.hole || T._fastHz)); },
  key(gx, gz) { return (gx + 32768) * 65536 + (gz + 32768); },
  // how far (x, z) is from the nearest shore along the field, in cells (negative on land)
  sea(T, x, z) { const e = T.seaE(x, z), g = Math.hypot(T.seaE(x + 16, z) - e, T.seaE(x, z + 16) - e) / 16; return g < 1e-12 ? (e < 0 ? 1e9 : -1e9) : -e / g; },
  // ---- level 1: the port of a settlement cell (cached; always computed at full detail) ----
  regCand(T, gx, gz, s) {
    if (!this.ok(T) || !s || !(s.sea || s.geo === 'coast' || s.geo === 'mouth' || s.geo === 'bay')) return null;
    const sh = this.shore(T, s.x, s.z); if (!sh || Math.hypot(sh.x - s.x, sh.z - s.z) > s.R + 500) return null;
    const kd = Math.max(0, Math.min(2, s.kind)), PL = PORT_PL[kd];
    if (T.natC(sh.x + sh.nx * (PL * 0.6), sh.z + sh.nz * (PL * 0.6)) >= WL0 - 0.5) return null;
    return { type: 2, ix: gx, iz: gz, x: Math.round(sh.x), z: Math.round(sh.z), y: WL0 + PORT_DECK, r: PL * 0.5 + 80, kind: kd, style: 0, cu: 0, pri: lvHash(T.s, 2, gx, gz, 2, 0), tier: 3, flags: 0 };
  },
  site(T, gx, gz) {
    const M = T._port || (T._port = new Map()), k = this.key(gx, gz); let P = M.get(k);
    if (P !== undefined) return P;
    M.set(k, null); T._pf = (T._pf || 0) + 1; const q0 = T.q, w0 = WL; T.q = 0; try { P = this.ok(T) ? this.find(T, gx, gz) : null; } finally { T._pf--; } T.q = q0; WL = w0; M.set(k, P); return P;   // (null while it is worked out: the ground it asks for is the ground without it)
  },
  // the ground a port and its lanes are worked out from: the land without the ways (38_seaway.js). The ways read the
  // lanes (a road that crosses one is a high bridge or a bascule there), so a lane may not read the ways: one direction, no loop
  h(T, x, z) { T._nr = (T._nr || 0) + 1; try { return T.at(x, z); } finally { T._nr--; } },
  // ---- the water of ships: one question for every level (where a port stands, a turning basin, a lane, the voyage of a ship) ----
  // Is (x, z) water a ship may lie on or pass over: at least PORT_SW cells deep, and nothing built in it or over it: the deck of a road,
  // a railway or a footpath on a bridge with its piers, towers and cables (Terr.dk, the decks of 35_span.js with their margin), a pier
  // of a port. A chart shows a ship both, the depth and the bridges, and the plan of a passage is checked against both (IMO resolution
  // MSC.232(82) on ECDIS: a route is checked for the safety contour and for the dangers it crosses; the air draft against the clearance
  // of a bridge, the USCG safety alert on air draft). No deck in the world is as high over the sea as a ship is tall, so every deck counts.
  // (sw: the cells of water asked for: PORT_SW where a lane or a basin is laid out, one under a hull itself, as Hull.wet asks)
  // While a port is being worked out (Port.find) the ground is the ground without any port; the place it tries is asked as it will be
  // with that port and the ports that come before it (T._pw, Port.leaves): their basins dredged (Port.pad), their piers in the water,
  // the water of their berths kept (Port.moor).
  // the cells of water the hull of look q needs under its waterline (a hovercraft draws nothing: the water of a lane, PORT_SW)
  keel(q) { return Math.max(PORT_SW, Math.ceil(q.T * 5 * PORT_UKC)); },
  open(T, x, z, sw) {
    // (the water of ships is laid out on the land without ways, Port.h: the ways come after and let the ships through,
    // 38_seaway.js; what a way still bars is found on the finished way, Seaway.sails)
    const q0 = T.q, w0 = WL; T.q = 0; let h = this.h(T, x, z); const dk = T.dk; T.q = q0; WL = w0; if (dk) return false;
    if (T._pf) { for (const P of T._pw || []) if (x >= P.x0 && x <= P.x1 && z >= P.z0 && z <= P.z1) { if (this.onPier(P, x, z)) return false; h = this.pad(T, P, x, z, h); } }
    else for (const P of this.over(T, x, z)) if (this.onPier(P, x, z)) return false;
    return h < WL0 - (sw || PORT_SW);
  },
  onPier(P, x, z) { const [u, v] = this.uv(P, x, z); return Math.abs(u) <= PORT_PW / 2 + 2 && v >= -8 && v <= P.PL + 2; },
  // Is (x, z) water a ship lies on at a berth: beside a pier, on either side, as wide and as far in from its end as the biggest ship of
  // its kind of port lies (PORT_BM, PORT_LM: the water kept open for it, Port.spot). A ship at its berth cannot give way, so nobody's
  // way leads over that water: no lane (Port.clear), no hull under way at sea or swinging round in its basin (Ships.sound); a ship
  // comes onto its own berth sideways and leaves it so (the legs beside its own berth are that water's own traffic)
  moor(T, x, z) {
    if (T._pf) { for (const P of T._pw || []) if (x >= P.x0 && x <= P.x1 && z >= P.z0 && z <= P.z1 && this.atBerth(P, x, z)) return true; return false; }   // (a port being worked out: Port.leaves)
    for (const P of this.over(T, x, z)) if (this.atBerth(P, x, z)) return true;
    return false;
  },
  atBerth(P, x, z) { const [u, v] = this.uv(P, x, z), a = Math.abs(u); return a > PORT_PW / 2 && a <= PORT_PW / 2 + 3 + PORT_BM[P.kind] && v >= P.PL - PORT_LM[P.kind] - 14 && v <= P.PL - 14 + PORT_STEP; },
  find(T, gx, gz) {
    if (Settle.kmax(T, gx, gz) < 0) return null;
    const s = Settle.cell(T, gx, gz).s; if (!s || !(s.sea || s.geo === 'coast')) return null;
    const sh = this.shore(T, s.x, s.z); if (!sh) return null;
    // the place nearest the town where nothing is built over the port and a ship can leave it (Port.leaves): along the shore, to either side in turn
    const E = this.elders(T, gx, gz, s);
    // (a port is placed before the ways have their heights, so "a ship can leave it" is asked of their plans: the tour of
    // its home ship crosses the line of no railway and no footpath. A road over a lane becomes a bridge that lets the ship through; a
    // railway held by its stations or a footbridge often cannot, and a port whose only way out led under one would lie idle for ever)
    for (const k of PORT_ALONG) { const c = k ? this.shore(T, sh.x - sh.nz * k, sh.z + sh.nx * k) : sh, P = c && this.spot(T, gx, gz, s, c, true); if (P && !E.some(Q => P.x0 <= Q.x1 && P.x1 >= Q.x0 && P.z0 <= Q.z1 && P.z1 >= Q.z0) && this.leaves(T, P, E, 1)) return P; }   // (and its basin is its own: the harbours of two towns whose basins overlap would need one timetable, Ships.slot)
    return null;
  },
  // The ports that come before the port of a cell: those of the cells within two of it whose place is larger (a city before a town
  // before a village), and among equals the one a dice of the cell favours. A port is placed in the water of those before it and
  // never asks about those after it, so the ports of a coast are the same in whatever order they are found; the dice (not the
  // number of the cell) keeps the chains of "before" short along a long coast.
  rank(T, gx, gz, s) { return Math.max(0, s.kind) + hash2(gx, gz, T.s + 4723) * .999; },
  elders(T, gx, gz, s) {
    const r = this.rank(T, gx, gz, s), out = [];
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      if (!dx && !dz || Settle.kmax(T, gx + dx, gz + dz) < 0) continue; const q = Settle.cell(T, gx + dx, gz + dz).s; if (!q || !(q.sea || q.geo === 'coast') || !(this.rank(T, gx + dx, gz + dz, q) > r)) continue;
      const Q = this.site(T, gx + dx, gz + dz); if (Q) out.push(Q);
    }
    return out;
  },
  // Can a ship leave the port a place would give: the question its voyages ask later (Ships.fit), asked of the place before the pier is
  // built: the smallest ship of its list lies at its berth, moves off it sideways and swings round in a basin off the pier (Port.room),
  // and a tour of the home ship has water (Port.tour). Asked of the ground with this port and the ports before it (E: Port.elders;
  // T._pw, Port.open), so a village does not take a place whose only way out leads over the berths of the city beside it, and the
  // answer is the same on every thread. The place of a thing is tried with the question its use asks: a port placed by one rule
  // (open water beside the pier) and sailed by another (a basin, a lane, a hull all the way) stood where nothing could sail.
  leaves(T, P, E, free) {
    const w0 = T._pw; T._pw = [P, ...E];
    try { const [len, beam] = PORT_SM[P.kind]; return this.room(T, P, this.berth(P, -1, len, beam, T), len, beam) && !!this.tour(T, P, free); }
    finally { T._pw = w0; P._sw = null; }   // (the basins found for the question are not kept: the voyages ask again, with every port in the water)
  },
  // the shore by (x, z): Newton steps along the slope of the field of the coasts to a point just off it; { x, z, nx, nz (out to sea) } or null
  shore(T, x, z) {
    let gxv = 0, gzv = 0;
    for (let it = 0; it < 7; it++) {
      const e = T.seaE(x, z); gxv = (T.seaE(x + 16, z) - e) / 16; gzv = (T.seaE(x, z + 16) - e) / 16; const g = Math.hypot(gxv, gzv); if (g < 1e-12) return null;
      const d = e / g; x -= gxv / g * (d + 20); z -= gzv / g * (d + 20); if (Math.abs(d + 20) < 6) break;
    }
    const g = Math.hypot(gxv, gzv); return { x, z, nx: -gxv / g, nz: -gzv / g };
  },
  // Does the plan of a way (the line of a road, a city ring or a railway, before any heights) cross the pier that would stand at (rx, rz)
  // out along (nx, nz), or the berths along both its sides (U to either side, from vb out to the end at PL)? The lines of the ways come
  // from the land and the towns alone, so a port can ask for them before the ways ask for its lanes (38_seaway.js); a footpath is no
  // obstacle (it comes down to the quay)
  planned(T, rx, rz, nx, nz, U, vb, PL) {
    const ux = -nz, uz = nx, R = Math.hypot(U + 80, PL + 80), W = Roads.list(T, rx - R, rz - R, rx + R, rz + R, 0).concat(typeof Rail !== 'undefined' && Rail.ok(T) ? Rail.list(T, rx - R, rz - R, rx + R, rz + R, 0) : []);
    for (const r of W) {
      if (r.cls === 5) continue; const m = (r.ring ? 48 : r.rail ? (r.w || RL_W) : RD_CLS[r.cls].w) + 16, px = r.px, pz = r.pz;
      for (let i = 0; i + 1 < r.n; i++) for (const t of [0, .5]) {
        const ex = px[i] + (px[i + 1] - px[i]) * t - rx, ez = pz[i] + (pz[i + 1] - pz[i]) * t - rz, u = Math.abs(ex * ux + ez * uz), v = ex * nx + ez * nz;
        if (v > -12 - m && v < PL + 24 + m && (u < PORT_PW / 2 + PORT_STEP + m || v > vb - m && u < U + m)) return true;
      }
    }
    return false;
  },
  // the port of settlement s with its pier at the point sh of the shore, or null where it cannot stand (open: nothing built over it either)
  spot(T, gx, gz, s, sh, open) {
    const x = sh.x, z = sh.z, nx = sh.nx, nz = sh.nz, ux = -nz, uz = nx;
    if (Math.hypot(x - s.x, z - s.z) > s.R + 500) return null;
    // where the water really begins along that line (headlands and hills bend the shore of the field)
    let vw = null; for (let v = -160; v <= 320; v += 4) if (this.h(T, x + nx * v, z + nz * v) < WL0 - 1) { vw = v; break; }
    if (vw == null) return null;
    const rx = Math.round(x + nx * (vw - 24)), rz = Math.round(z + nz * (vw - 24)), PL = PORT_PL[Math.max(0, Math.min(2, s.kind))];
    // open water along the pier and both berths, and room to swing out beyond its end
    for (let v = 120; v <= PL + 200; v += 40) for (const u of [0, PORT_PW / 2 + 90, -PORT_PW / 2 - 90]) if (this.h(T, rx + nx * v + ux * u, rz + nz * v + uz * u) >= WL0 - .5) return null;
    if (this.sea(T, rx + nx * (PL + 300), rz + nz * (PL + 300)) < PORT_MIN) return null;
    // nothing built over the pier (from its root on the land) and over the berths along both its sides, as wide as its widest ship and
    // as far in from its end as its longest one lies
    // (a port is placed before any way has its heights, and stands clear of the ways by their plans: Port.planned)
    if (open) {
      const kd = Math.max(0, Math.min(2, s.kind)), U = PORT_PW / 2 + 3 + PORT_BM[kd], vb = PL - PORT_LM[kd] - 14 - PORT_STEP;
      if (this.planned(T, rx, rz, nx, nz, U, vb, PL)) return null;
    }
    const P = { key: this.key(gx, gz), gx, gz, s, name: s.name, kind: Math.max(0, s.kind), x: rx, z: rz, nx, nz, ux, uz, PL, vw: 24, y: WL0 + PORT_DECK, I: null, ln: undefined };
    const b0 = [[0, -12], [PORT_PW / 2 + PORT_BW, -12], [PORT_PW / 2 + PORT_BW, PL + 160], [0, PL + 160]], xs = [], zs = [];
    for (const [u, v] of b0) for (const su of [-1, 1]) { const [a, b] = this.xz(P, u * su, v); xs.push(a); zs.push(b); }
    P.x0 = Math.floor(Math.min(...xs)); P.x1 = Math.ceil(Math.max(...xs)); P.z0 = Math.floor(Math.min(...zs)); P.z1 = Math.ceil(Math.max(...zs));
    // the ship that stays at home, from the port alone
    const h = hash2(gx * 7 + 3, gz * 13 + 5, T.s + 4711), H = PORT_HOME[P.kind]; P.home = { id: H[Math.floor(h * H.length)], n: Math.floor(hash2(gx, gz, T.s + 4712) * 16) };
    return P;
  },
  // ---- a port as plain data: what one thread worked out and another takes (77_ship.js: a worker works out the ports far from the player) ----
  plain(P) { return P ? { key: P.key, gx: P.gx, gz: P.gz, name: P.name, kind: P.kind, x: P.x, z: P.z, nx: P.nx, nz: P.nz, ux: P.ux, uz: P.uz, PL: P.PL, vw: P.vw, y: P.y, x0: P.x0, x1: P.x1, z0: P.z0, z1: P.z1, home: P.home } : null; },
  // the port of a cell as another thread found it (null: none there) becomes this thread's own answer where it has none yet: the same
  // function of the seed on every thread, so Terr.at never has to find that port inside a frame. → the port this thread keeps for the cell
  take(T, gx, gz, p) {
    const M = T._port || (T._port = new Map()), k = this.key(gx, gz); let P = M.get(k); if (P !== undefined) return P;
    if (p) {
      P = Object.assign({ _s: undefined, I: null, ln: undefined }, p);
      Object.defineProperty(P, 's', {
        get() { return this._s !== undefined ? this._s : (this._s = Settle.cell(T, gx, gz).s); },
        set(v) { this._s = v; },
        enumerable: true, configurable: true,
      });
    } else P = null;
    M.set(k, P); return P;
  },
  // the frame of a pier: u across it (+u its right side looking out to sea), v out to sea from its root on the shore
  uv(P, x, z) { const ex = x - P.x, ez = z - P.z; return [ex * P.ux + ez * P.uz, ex * P.nx + ez * P.nz]; },
  xz(P, u, v) { return [P.x + u * P.ux + v * P.nx, P.z + u * P.uz + v * P.nz]; },
  yaw(P, du, dv) { return Math.atan2(du * P.ux + dv * P.nx, du * P.uz + dv * P.nz); },
  // every port whose basin holds (x, z): the towns of one bay may stand so near each other that their basins overlap, and the pier and the
  // berths of each are in the way of the other's ships
  over(T, x, z) {
    const P = this.at(T, x, z); if (!P) return PORT_NONE;
    const L = T._prl.L; if (L.length < 2) return L; return L.filter(Q => x >= Q.x0 && x <= Q.x1 && z >= Q.z0 && z <= Q.z1);
  },
  // the ports whose basin (with the pier) may hold a point of settlement cell (gx, gz): the ports of the cells around it
  near(T, gx, gz) {
    const M = T._prn || (T._prn = new Map()), k = this.key(gx, gz); let L = M.get(k); if (L) return L; L = [];   // (not kept while a port is being worked out: it is missing from the list)
    const x0 = gx * ST_G, z0 = gz * ST_G, x1 = x0 + ST_G, z1 = z0 + ST_G;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const P = this.site(T, gx + dx, gz + dz); if (P && P.x1 >= x0 && P.x0 < x1 && P.z1 >= z0 && P.z0 < z1) L.push(P); }
    M.set(k, L); return L;
  },
  // the port whose basin holds (x, z), or null (a hot path: Terr.at asks it for every point)
  at(T, x, z) {
    const gx = Math.floor(x / ST_G), gz = Math.floor(z / ST_G); let c = T._prl;
    if (T._pf) return null;   // a port being worked out sees the ground without any port
    if (!c || c.gx !== gx || c.gz !== gz) c = T._prl = { gx, gz, L: this.near(T, gx, gz) };
    for (const P of c.L) if (x >= P.x0 && x <= P.x1 && z >= P.z0 && z <= P.z1) return P;
    return null;
  },
  // Terr.at, last thing: the basin round the pier is dredged deep enough for the ships (only where there is water)
  pad(T, P, x, z, h) {
    if (h >= WL0) return h;
    const [u, v] = this.uv(P, x, z), au = Math.abs(u), k = sstep(PORT_PW / 2 + PORT_BW, PORT_PW / 2 + PORT_BW - 80, au) * sstep(P.vw, P.vw + 70, v) * sstep(P.PL + 160, P.PL + 60, v);
    return k > 0 ? Math.min(h, lerp(h, WL0 - PORT_DEEP, k)) : h;
  },
  // ---- Land.gen hooks: the pier (deck, piles, a kerb, bollards, lamps, a shelter for passengers at its root) ----
  pal(L, P) {
    if (P.I) return P.I; const b = (m, c) => L.bid(m, c);
    return P.I = { deck: b(MAT.concrete, '#a9a69e'), beam: b(MAT.concrete, '#7c7a74'), pile: b(MAT.concrete, '#6a6862'), kerb: b(MAT.plain, '#f2c230'), dark: b(MAT.plain, '#2a2c30'), post: b(MAT.metal, '#7c828a'),
      lamp: b(MAT.glow, '#fff2c0'), roof: b(MAT.metal, '#3a5fa8'), glass: b(MAT.glass, '#8fc4dc'), sign: b(MAT.glow, '#3a7bd5'), wood: b(MAT.wood, '#9a6a3a') };
  },
  // what stands on the pier at (u, v) above the deck: [from, to (cells over the deck, inclusive), id] or null
  thing(I, P, u, v) {
    const au = Math.abs(u), hw = PORT_PW / 2;
    if (au > hw - 1) return v % 3 === 0 ? [0, 0, I.kerb] : null;   // the yellow kerb along the edge
    if (au > hw - 3.5 && au <= hw - 1.5 && (v + 20) % 40 < 2) return [0, 1, I.dark];   // bollards
    if (au < 1 && v > 60 && (v % 120) < 1) return [0, 22, I.post];   // lamp posts down the middle
    if (au < 2 && v > 60 && (v % 120) < 1.5) return [22, 23, I.lamp];
    // the shelter: four posts, a blue roof and a lit sign with the timetable, near the root of the pier
    if (v >= 34 && v <= 64 && au <= 12) { if ((au > 10.5) && (v < 36 || v > 62)) return [0, 13, I.post]; if (au <= 12) { if (v >= 46 && v <= 50 && au < 1) return [0, 12, I.sign]; return [14, 14, I.roof]; } }
    return null;
  },
  draw(L, X0, Z0, put) {
    const T = L.T; if (!this.ok(T)) return;
    for (const P of this.near(T, Math.floor(X0 / ST_G), Math.floor(Z0 / ST_G))) {
      if (X0 + 15 < P.x0 || X0 > P.x1 || Z0 + 15 < P.z0 || Z0 > P.z1) continue;
      const I = this.pal(L, P), y = P.y;
      for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
        const x = X0 + i, z = Z0 + k, [u, v] = this.uv(P, x + .5, z + .5); if (Math.abs(u) > PORT_PW / 2 || v < 0 || v > P.PL) continue;
        put(x, y - 1, z, I.deck); put(x, y - 2, z, I.beam);
        // piles: every 24 cells along, at both edges and in the middle, down to the bed
        if (((v % 24) + 24) % 24 < 2 && (Math.abs(u) > PORT_PW / 2 - 2 || Math.abs(u) < 1)) { const g = Math.floor(T.at(x, z)); for (let yy = Math.max(g, y - 60); yy < y - 2; yy++) put(x, yy, z, I.pile); }
        const t = this.thing(I, P, u, v); if (t) for (let yy = t[0]; yy <= t[1]; yy++) put(x, y + yy, z, t[2]);
      }
    }
  },
  keep(L, X0, Z0, kp) {
    const T = L.T; if (!this.ok(T)) return;
    for (const P of this.near(T, Math.floor(X0 / ST_G), Math.floor(Z0 / ST_G))) {
      if (X0 + 15 < P.x0 || X0 > P.x1 || Z0 + 15 < P.z0 || Z0 > P.z1) continue;
      for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) { const [u, v] = this.uv(P, X0 + i + .5, Z0 + k + .5); if (Math.abs(u) <= PORT_PW / 2 + 4 && v >= -8 && v <= P.PL) kp[k << 4 | i] = LSY; }
    }
  },
  // Land.buildLod: the pier as a row of boxes on the far tiles
  lodBox(L, X0, Z0, size, big, box, qb) {
    const T = L.T; if (!this.ok(T) || big === 2) return; const done = new Set(), id = L.bid(MAT.concrete, '#a9a69e');
    for (const [x, z] of [[X0, Z0], [X0 + size - 1, Z0], [X0, Z0 + size - 1], [X0 + size - 1, Z0 + size - 1]]) for (const P of this.near(T, Math.floor(x / ST_G), Math.floor(z / ST_G))) {
      if (done.has(P) || P.x1 < X0 || P.x0 >= X0 + size || P.z1 < Z0 || P.z0 >= Z0 + size) continue; done.add(P);
      const st = Math.max(8, size / 16);
      for (let v = 0; v <= P.PL; v += st) for (let u = -PORT_PW / 2 + st / 2; u <= PORT_PW / 2; u += st) { const [x, z] = this.xz(P, u, v), lx = x - X0, lz = z - Z0; if (lx < 0 || lz < 0 || lx >= size || lz >= size) continue; box(qb, lx - st / 2, P.y - 2, lz - st / 2, lx + st / 2, P.y, lz + st / 2, id); }
    }
  },

  // ---- level 2: berths (filled in by the ship of the runtime: its own length and beam) ----
  // the middle of a ship lying at berth side sd (+1 the right side, −1 the left) of pier P, and where it swings out to
  // the berth of a ship len × beam on side sd of the pier, bow out to sea: { x, z, yaw, ox, oz (beside it, as far out as the thrusters take
  // it sideways), sx, sz (the turning basin: where it swings round to and from its lane), sd, v }. A ship turns on the spot only where the
  // circle its ends sweep is water for the whole hull (PIANC, "Harbour approach channels — design guidelines", 2014: a turning basin of at
  // least 1.5 to 2 ship lengths across): straight out along the pier from the berth until such a circle is found (Port.swing)
  berth(P, sd, len, beam, T) {
    const v = P.PL - len / 2 - 14, u = sd * (PORT_PW / 2 + 3 + beam / 2), uo = sd * (PORT_PW / 2 + 3 + beam * 1.5 + 50), [x, z] = this.xz(P, u, v), [ox, oz] = this.xz(P, uo, v);
    const vs = T ? this.swing(T, P, uo, len, beam) : P.PL + 170, ok = vs === vs, [sx, sz] = this.xz(P, uo, ok ? vs : P.PL + 170);
    return { x, z, yaw: this.yaw(P, 0, 1), ox, oz, sx, sz, sd, v, vs, ok };   // (ok: a ship of this length has a turning basin off this pier; no voyage from a berth where it has none: Port.room, Ships.sound)
  },
  // how far out (v) along the line u of the pier frame the first turning circle for a ship of length len lies: the whole rim of the circle
  // .6 len round the middle is open water (Port.open: deep, and nothing built: a bridge, a pier, a breakwater comes into a circle only
  // across its rim, so the rim is asked a step apart), and so is the ring half way in (an islet). NaN where there is none within 6 lengths.
  // Pure: the landscape, the dredged basin and what is built (Terr.at) alone
  swing(T, P, u, len, beam) {
    const r = len * .6 + 10, M = P._sw || (P._sw = new Map()), key = u + ':' + len; if (M.has(key)) return M.get(key);
    let found = NaN; const n = Math.max(32, Math.ceil(TAU * r / PORT_STEP));
    for (let v = P.PL + 170; v <= P.PL + 170 + 6 * len; v += 20) {
      let ok = true;
      for (let i = 0; i < n && ok; i++) { const a = i / n * TAU, [x, z] = this.xz(P, u + Math.cos(a) * r, v + Math.sin(a) * r); ok = this.open(T, x, z); }
      for (let i = 0; i < 32 && ok; i++) { const a = i / 32 * TAU, [x, z] = this.xz(P, u + Math.cos(a) * r * .5, v + Math.sin(a) * r * .5); ok = this.open(T, x, z); }
      if (ok) { found = v; break; }
    }
    M.set(key, found); return found;
  },
  // has a hull len × beam open water (Port.open: deep, nothing built over it, no pier in it) under all of it on the way a berth gives it
  // (b: Port.berth): lying alongside, moved sideways off the pier, run ahead to the turning basin, swung round there. The pier of a
  // village is short and its shore may come round beside it, so not every ship of a list fits every berth (found 2026-12-03: a 57 m
  // catamaran with its stern over the beach at a 76 m pier, aground on its way out; the same day a trawler at a berth the bridge of the
  // road out of its town ran over): the ship of a voyage is one that has room at every berth it uses (Ships.fit). Asked a step apart
  // (PORT_STEP), the rim of the circle too. Pure: Terr.at alone
  room(T, P, b, len, beam) {
    if (!b.ok) return false;
    const deep = (u, v) => { const [x, z] = this.xz(P, u, v); return this.open(T, x, z); }, hw = beam / 2, hl = len / 2;
    const [ub, vb] = this.uv(P, b.x, b.z), [uo] = this.uv(P, b.ox, b.oz), ua = Math.min(ub, uo) - hw, uc = Math.max(ub, uo) + hw;
    const box = (u0, u1, v0, v1) => { const nu = Math.max(1, Math.ceil((u1 - u0) / PORT_STEP)), nv = Math.max(1, Math.ceil((v1 - v0) / PORT_STEP)); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) if (!deep(u0 + (u1 - u0) * i / nu, v0 + (v1 - v0) * j / nv)) return false; return true; };
    if (!box(ua, uc, vb - hl, vb + hl) || !box(uo - hw, uo + hw, vb - hl, b.vs)) return false;
    const r = len * .6 + 10, n = Math.max(32, Math.ceil(TAU * r / PORT_STEP)); for (let i = 0; i < n; i++) { const a = i / n * TAU; for (const k of [1, .5]) if (!deep(uo + Math.cos(a) * r * k, b.vs + Math.sin(a) * r * k)) return false; }
    return true;
  },
  // ---- level 3: the sea lanes ----
  // the ports of the cells around (gx, gz) within r cells
  around(T, gx, gz, r) { const out = []; for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const P = this.site(T, gx + dx, gz + dz); if (P) out.push(P); } return out; },
  // the swing point off the end of a pier: where every voyage from and to it begins and ends
  off(P) { return this.xz(P, 0, P.PL + 170); },
  // is the straight run between two points over open water: PORT_MIN from any shore by the field of the coasts (except near the ends of
  // a lane), and the landscape itself (islets, rocks, a headland the field rounds off) water at least PORT_SW deep with nothing built
  // over it (Port.open: no lane goes under a bridge) all along a strip PORT_LW to either side, the ends included: a ship's hull goes
  // there (77_hull.js keeps it off land and out from under a deck)
  clear(T, ax, az, bx, bz, e0, e1) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(L / 60));
    for (let i = 0; i <= n; i++) { const t = i / n, d = t * L; if (d < e0 || L - d < e1) continue; if (this.sea(T, ax + (bx - ax) * t, az + (bz - az) * t) < PORT_MIN) return false; }
    const m = Math.max(2, Math.ceil(L / PORT_STEP)), px = L ? -(bz - az) / L : 0, pz = L ? (bx - ax) / L : 0;
    for (let i = 0; i <= m; i++) { const t = i / m, x = ax + (bx - ax) * t, z = az + (bz - az) * t; for (const k of [0, PORT_LW, -PORT_LW]) if (!this.open(T, x + px * k, z + pz * k) || this.moor(T, x + px * k, z + pz * k)) return false; }
    return true;
  },
  // a lane between two swing points: straight, or with one bend to the side (round a headland, an island); [x, z, …] or null
  lane(T, ax, az, bx, bz) {
    if (this.clear(T, ax, az, bx, bz, 120, 120)) return [ax, az, bx, bz];
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az), px = -(bz - az) / L, pz = (bx - ax) / L;
    for (const k of [.25, -.25, .5, -.5, .8, -.8]) { const wx = mx + px * L * k, wz = mz + pz * L * k; if (this.sea(T, wx, wz) >= PORT_MIN * 2 && this.clear(T, ax, az, wx, wz, 120, 0) && this.clear(T, wx, wz, bx, bz, 0, 120)) return [ax, az, wx, wz, bx, bz]; }
    return null;
  },
  // the nearest port P reaches over water (among the ports within 4 settlement cells), with the lane; cached
  nearest(T, P) {
    if (P.nr !== undefined) return P.nr; P.nr = null; const [ax, az] = this.off(P);
    const C = this.around(T, P.gx, P.gz, 4).filter(Q => Q !== P).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
    for (const Q of C.slice(0, 6)) {
      const [bx, bz] = this.off(Q), V = this.lane(T, ax, az, bx, bz); if (!V) continue;
      P.nr = { Q, V }; break;
    }
    return P.nr;
  },
  // what sails the line between two ports, from the two ports alone: { id (a kind of SHIP), n (its look) }
  ship(T, P, Q) {
    const A = P.key < Q.key ? P : Q, B = A === P ? Q : P, L = PORT_LINE[Math.min(A.kind, B.kind)], h = hash2(A.gx * 31 + B.gx, A.gz * 17 + B.gz, T.s + 4713);
    return { id: L[Math.floor(h * L.length)], n: Math.floor(hash2(A.gx + B.gz, A.gz + B.gx, T.s + 4714) * 16) };
  },
  // the line of port P: { A, B (the two ports, A the one with the smaller key), V (the lane from A's swing point to B's), id, look } or null
  line(T, P) {
    if (P.ln !== undefined) return P.ln; P.ln = null;
    const a = this.nearest(T, P); if (!a) return null; const b = this.nearest(T, a.Q); if (!b || b.Q !== P) return null;
    const A = P.key < a.Q.key ? P : a.Q, B = A === P ? a.Q : P, V = A === P ? a.V : b.V;
    const ln = { A, B, V, id: A.key * 7 + B.key, ship: this.ship(T, A, B) };
    A.ln = B.ln = ln; return ln;
  },
  // the voyage of the home ship: out to a fishing ground (or round the bay) and back: the lane [off, ground, off] or null
  loop(T, P) { if (P.lp === undefined) { P.lp = null; P.lp = this.tour(T, P); } return P.lp; },
  // The tour is as long as its water: out from the swing point in one of six directions (the first drawn from the port, the others
  // fanned to either side of it), round the ground in half a circle, and home. It is tried at the length drawn for it first, then
  // turning to the other side, then shorter and with a tighter turn (PORT_TOUR), so the trawler of a small bay goes round its bay
  // and the one of an open coast as far out as it always did. (Before, a tour was 1400 to 3000 cells out or none at all: in 40 worlds
  // 6 ports of 109 had water for a ship and no voyage.) Pure: the field of the coasts and Port.clear. → the lane or null
  // The timetables of one harbour are made as one (Ships.slot), and those of two harbours know nothing of each other: the tours of two ports of
  // one coast crossed, and a destroyer went through a ferry (seed 8, tools/harbour.test.mjs). So the lanes are parted, as the routeing of
  // ships parts them at sea (COLREG rule 10): a port keeps its tour clear of the lines of the other harbours round it and of the tours of the ports
  // that come before it (Port.rank: nobody waits for anybody in a ring). How far (r.M) goes by the longest ships of the two: half the beam, and in a
  // bend the bow and the stern stand out from the track by the sagitta, L² / 8R. One that finds no such water keeps clear by half as much,
  // and at the worst sails where there is water, as before.
  others(T, P) {
    if (T.gw < PORT_OWN_GW) return null; const k = q => this.rank(T, q.gx, q.gz, q), me = k(P), W = [], sweep = q => PORT_BM[q.kind] / 2 + PORT_LM[q.kind] * PORT_LM[q.kind] / 8 / PORT_ROUND, add = (V, Q) => W.push({ M: PORT_OWN + sweep(P) + sweep(Q), n: V.length / 2, px: V.filter((v, i) => !(i & 1)), pz: V.filter((v, i) => i & 1) });
    for (const Q of this.around(T, P.gx, P.gz, 4)) {
      if (Q.key === P.key) continue; const l = this.line(T, Q); if (l && l.A.key === Q.key && l.B.key !== P.key) add(l.V, l.A.kind > l.B.kind ? l.A : l.B);
      if (k(Q) > me) { const V = this.loop(T, Q); if (V) add(V, Q); }
    }
    return W.length ? W : null;
  },
  tour(T, P, only, off) {
    const [ax, az] = this.off(P), h = hash2(P.gx, P.gz, T.s + 4715), out = new Map();
    // (the tours are tried against the plans of the ways: a road over the tour becomes a bridge that lets the ship
    // through, high or opening (38_seaway.js); a railway or a footpath often cannot, so first the tours that cross the plan of neither,
    // then any. only 1: just the first kind (where a port may stand, Port.leaves); only 2: just the tours that cross the plan of no
    // way at all (the other way round the bay of a ship whose bridge cannot let it through, Ships.final). off: how far it keeps from them, PORT_OFF)
    const Wo = only === 1 ? null : this.others(T, P);   // (where a port may stand is asked before its neighbours are known)
    const Wa = this.plans(T, ax, az, 3000 * PORT_TOUR[0][0] + 600), Wb = Wa && only !== 2 ? Wa.filter(r => r.rail || r.cls === 5) : Wa;
    for (const f of Wo ? [1, .5, 0] : [0]) for (const W of !Wa ? [null] : only ? [Wb] : [Wb, null]) for (let n = 0; n < PORT_TOUR.length; n++) for (const sd of [1, -1]) for (let j = 0; j < 6; j++) {
      const kD = PORT_TOUR[n][0], r = PORT_TOUR[n][1];
      const a = (h - .5) * 1.6 + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * .45, D = (1400 + hash2(P.gx, P.gz, T.s + 4716 + j) * 1600) * kD, c = Math.cos(a), s = Math.sin(a);
      const dx = P.nx * c - P.ux * s, dz = P.nz * c - P.uz * s, fx = ax + dx * D, fz = az + dz * D, key = j + ':' + kD;
      let ok = out.get(key); if (ok === undefined) { ok = this.sea(T, fx, fz) >= PORT_MIN * 3 && this.clear(T, ax, az, fx, fz, 120, 0); out.set(key, ok); }   // (the way out is the same to either side)
      if (!ok) continue;
      // round the ground: a wide turn (half a circle of r cells to the side, so it comes about heading home: a whole circle ended
      // heading out again and turned on the spot there), then home
      const px = dz * sd, pz = -dx * sd, cx = fx + px * r, cz = fz + pz * r, V = [ax, az];
      for (let i = 0; i <= 8; i++) { const t = i * Math.PI / 8; V.push(cx - px * r * Math.cos(t) + dx * r * Math.sin(t), cz - pz * r * Math.cos(t) + dz * r * Math.sin(t)); }
      V.push(ax, az);
      ok = true; for (let i = 2; i + 3 < V.length && ok; i += 2) ok = this.clear(T, V[i], V[i + 1], V[i + 2], V[i + 3], 0, i + 4 >= V.length ? 120 : 0);   // the turn round the ground and the way home too
      if (ok && !(W && W.length && this.crossed(W, V, off)) && !(f && Wo.some(r => this.crossed([r], V, r.M * f)))) return V;
    }
    return null;
  },
  // the plans of the ways round a point (the lines of roads, city rings, railways and footpaths before any heights: they come from the
  // land and the towns alone), and does the lane V cross one of them
  // (a footpath is taken as its plan, Roads.trails: where from and where to)
  plans(T, x, z, R) {
    return Roads.list(T, x - R, z - R, x + R, z + R, 0).filter(r => r.cls !== 5).concat(Roads.trails(T, x - R, z - R, x + R, z + R), typeof Rail !== 'undefined' && Rail.ok(T) ? Rail.list(T, x - R, z - R, x + R, z + R, 0) : []);
  },
  crossed(W, V, M = PORT_OFF) {
    // (PORT_OFF to either side: a hull is wide, keeps to the right of its lane and rounds its bends, and a way has its width)
    const S = []; for (let i = 0; i + 3 < V.length; i += 2) { const L = Math.hypot(V[i + 2] - V[i], V[i + 3] - V[i + 1]), n = Math.max(1, Math.ceil(L / 32)); for (let k = i ? 1 : 0; k <= n; k++) S.push(V[i] + (V[i + 2] - V[i]) * k / n, V[i + 1] + (V[i + 3] - V[i + 1]) * k / n); }
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < S.length; i += 2) { x0 = Math.min(x0, S[i]); x1 = Math.max(x1, S[i]); z0 = Math.min(z0, S[i + 1]); z1 = Math.max(z1, S[i + 1]); }
    x0 -= M; z0 -= M; x1 += M; z1 += M;
    for (const r of W) { const px = r.px, pz = r.pz;
      for (let k = 0; k + 1 < r.n; k++) {
        const cx = px[k], cz = pz[k], ex = px[k + 1] - cx, ez = pz[k + 1] - cz, l2 = ex * ex + ez * ez || 1; if (Math.max(cx, cx + ex) < x0 || Math.min(cx, cx + ex) > x1 || Math.max(cz, cz + ez) < z0 || Math.min(cz, cz + ez) > z1) continue;
        for (let i = 0; i < S.length; i += 2) { const t = clamp(((S[i] - cx) * ex + (S[i + 1] - cz) * ez) / l2, 0, 1); if (Math.hypot(S[i] - cx - ex * t, S[i + 1] - cz - ez * t) < M) return true; }
      }
    }
    return false;
  },

};

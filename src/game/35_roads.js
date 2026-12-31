// ---------- the road network: a hierarchy of roads between the settlements, a pure function of the seed ----------
// Nothing is stored and nothing is searched globally: every piece is computed where it is asked for.
// THE HIERARCHY (each level is a rule of its own and only reads the level above it):
//  1. Nodes: the settlements (34_settle.js), one per ST_G cell at most: villages, towns, cities.
//  2. Edges: two settlements are joined when no settlement at least as important as the lesser of the two lies "between" them
//     (nearer to both than they are to each other). So the cities alone form a net of motorways, the towns and cities a net of
//     roads, and every village hangs on a track; each of the three nets stays connected and almost never crosses itself.
//     The class of a road is the rank of its lesser end: 1 a dirt track, 2 a road with a lane each way, 3 a motorway with two lanes each
//     way and a median, 4 the same with three lanes (between two big cities).
//  3. The line of a road: the straight line between its ends is bent, coarse to fine, at its midpoints towards the cheaper ground
//     (dry, low, not steep, clear of other settlements and of the home) and then rounded. The coarse levels of the map draw the
//     straight edge, the finer ones this line: the same road at every scale.
//  4. The height: the line follows the land with a slope limit of its class, cuts through bumps, and crosses water on a bridge.
//     Where two roads cross they meet at one height (a level junction).
//  5. Around a city a ring road collects everything that arrives; into every settlement each road continues as a street
//     (Settle.plan); the home street is a finite piece whose open ends run on as roads to the nearest settlements.
// Terr.at levels the land to the road (near / apply), Land.gen paints the surface and builds the bridges (surf / deck), the far
// tiles and the maps read the same flags: T.rd the class under the point, T.rdl the signed distance from the axis, T.rdt the distance along,
// T.rdb the deck height on a bridge.
// half width, skirt (the land blends back over it), slope per cell, lanes each way, median half width
const RD_CLS = [null, { w: 15, sk: 26, sl: 1 / 6, ln: 0, md: 0, vl: 24 }, { w: 24, sk: 44, sl: 1 / 9, ln: 1, md: 0, vl: 46 }, { w: 48, sk: 50, sl: 1 / 13, ln: 2, md: 4, vl: 64 }, { w: 68, sk: 54, sl: 1 / 15, ln: 3, md: 4, vl: 80 }, { w: 6, sk: 6, sl: 1, ln: 0, md: 0, foot: 1, vl: 6, fb: 8.25 }, { w: 12, sk: 26, sl: 1 / 10, ln: 1, md: 0, vl: 40, ramp: 1 }];   // 6: a ramp of an interchange or a roundabout (35_span.js); 5: a footpath; vl — the speed limit of the class (cells/s, 74_town.js: a dirt track, 1+1, 2+2, 3+3)
// The roads are built for the grown cars (10.5 cells, 11.5 with the mirrors): a lane is 20 cells (4 m, 1.9 cars; build/scale.mjs road.lane)
// between the edge lines, with a shoulder. A dirt track is 6 m (30 cells), a footpath 2.4 m, the deck of a footbridge (planks, rope) 3.3 m
// (Anton: tracks and paths 1.5 times wider); fb: the half width of a footbridge deck (35_span.js). Ramps keep theirs (35_span.js).
const RD_PG = 40;   // the grid footpaths are searched on (cells)
const RD_BOLD = [0, .15, .4, .6, .6];   // the share of the roads of each class that go through the mountains (tunnels, 35_tunnel.js)
const RD_VIAL_GW = 151, RD_VIAT = 1.3, RD_VIA = 1.6;   // the way between two cities over the roads of the towns is a highway only while it is at most this × the straight line
const RD_WAY = 1.52;   // how long a bent line is at most: bend moves the middle by .26 of a leg, then four times by .2 (2 √(¼ + f²) each)
const RD_SEA = 700;   // the longest stretch of open sea a road crosses on a bridge (140 m)
const _pxA = [0, 0], _pxB = [0, 0];   // (Roads.px)
const RD_KEEP = { part: .06, low: .7 };   // the buckets of the road cells a thread keeps: this part of what it may hold for the land (Mem.share), and how far down a trim takes them (Roads.fit)
const RD_WARM = 2, RD_WARM_O = (() => { const a = []; for (let dz = -RD_WARM; dz <= RD_WARM; dz++) for (let dx = -RD_WARM; dx <= RD_WARM; dx++) a.push([dx, dz]); return a.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1])); })();   // the cells of the road net this far around the player's cell are asked of a worker ahead (Roads.warm), the nearest first
const RD_TURN_GW = 145, RD_TURN = 40;   // worlds whose roads turn no tighter than a bus does: every corner of a line is an arc of this radius where its legs leave room
const RD_STEP = 16, RD_BK = 64, RD_NB = ST_G / RD_BK, RD_LAT = 320, RD_RING = 66, RD_RAD = 160, RD_FAR = 6, RD_FORK = Math.cos(.7), RD_PART = Math.cos(.5), RD_AV = 96;   // a fork: roads that leave within 40° of each other; they part where the way of the greater turns 29° off the lesser's goal
// The lines and the junctions of the network fit what is already known of the roads they meet:
//   · a lesser road leaves a greater one (Roads.fork) only where the greater lies on the ground, with room to run beside it, and from
//     where its own slope still brings it to the height of the place it goes to (RD_FK_RUN of the run is counted);
//   · no settlement is left without a road by the home zone (Roads.lone, RD_HZ_M);
//   · a road is as long as its climb (Roads.climb).
const RD_FK_CUT = 16, RD_FK_RUN = .8, XP_FAR = 16;
const RD_HZ_M = 160;
const RD_CG = [0, 40, 40, 96, 96], RD_CL_TOL = 2, RD_CL_C = .15, RD_CL_F = .4, RD_CL_LO = 40, RD_CL_HI = 60, RD_CL_MAX = 25e5, RD_CL_SL = .85, RD_CL_RB = 100;
const RD_STAY = ['_f', 'tp', '_mk', '_md'];   // what a thread keeps on a road for its own work: never part of a packed cell (Roads.pack)
const Roads = {
  ok(T) { return this.on && Settle.on; },
  init(T) {
    if (T.link === undefined) T.mkLink();
    // the home and its street: the roads between the settlements keep away from it
    const no = T.rdx0 > T.rdx1, m = 240, hz = no ? [-600, -500, T.lx + 600, T.lz + 500] : [T.rdx0 - m, -340, T.rdx1 + m, Math.max(T.lz, SLOT) + 320];
    return T._rn = { own: new Map(), roads: new Map(), cells: new Map(), lat: new Map(), lc: null, spur: undefined, inc: new Map(), pn: new Map(), hz, o: [0, 0, 0] };
  },
  cls(c) { return RD_CLS[c]; },
  key(gx, gz) { return (gx + 32768) * 65536 + (gz + 32768); },
  // ---- level 2: the edges a cell owns (to the settlements of the cells after it in reading order) ----
  own(T, N, gx, gz) {
    const k = this.key(gx, gz); let L = N.own.get(k); if (L) return L;
    L = []; N.own.set(k, L);
    if (Settle.kmax(T, gx, gz) < 0 || !Settle.cell(T, gx, gz).s) return L;
    for (let dz = 0; dz <= 3; dz++) for (let dx = dz ? -3 : 1; dx <= 3; dx++) { const e = this.pair(T, N, gx, gz, dx, dz); if (e) L.push(e); }
    return L;
  },
  // the edge from the settlement of cell (gx, gz) to the one of cell (gx + dx, gz + dz), a later cell in reading order, or null. One object
  // per pair, whoever asks first (own, or ends for one settlement): it reads only the two cells and the cells between them (the free test)
  pair(T, N, gx, gz, dx, dz) {
    const E = this.base(T, N, gx, gz, dx, dz); if (!E || E.cls) return E;
    // the class: what the two places are to each other, or greater when the road lies on the way between two cities (Roads.trunk)
    E.cls = Math.max(E.c0, this.trunk(T, N, E));
    // tn: a bold road that takes the mountains on, through tunnels and over bridges, where an ordinary one goes round them (more of the big roads)
    E.tn = hash2(gx * 7 + dx, gz * 7 + dz, T.s + 1717) < RD_BOLD[E.cls] ? 1 : 0; return E;
  },
  // the edge of pair() before its class is known (c0: the class by its two ends alone)
  ekey(gx, gz, dx, dz) { return this.key(gx, gz) * 32 + (dz * 7 + dx + 3); },
  base(T, N, gx, gz, dx, dz) {
    const nk = this.ekey(gx, gz, dx, dz), M = N.pr || (N.pr = new Map()); let E = M.get(nk); if (E !== undefined) return E;
    E = this.cand0(T, N, gx, gz, dx, dz);
    // an edge the home zone took stays only for a settlement that has no other
    if (E && (E.hz || E.zb) && this.lone(T, N, gx, gz) !== E.key && this.lone(T, N, gx + dx, gz + dz) !== E.key) E = null;
    if (M.size > 16000) M.clear();
    M.set(nk, E); return E;
  },
  // the edge of base() by its two places and those between them alone. hz: the home zone lies across its straight line; zb: a place
  // lies between the two, beyond the home zone from one of them. Both are edges only for a settlement with no other (lone)
  cand0(T, N, gx, gz, dx, dz) {
    const k = this.key(gx, gz), nk = k * 32 + (dz * 7 + dx + 3), M = N.p0 || (N.p0 = new Map()); let E = M.get(nk); if (E !== undefined) return E;
    if (M.size > 16000) M.clear();
    E = null; M.set(nk, null);
    if (Settle.kmax(T, gx, gz) < 0) return E; const a = Settle.cell(T, gx, gz).s; if (!a) return E;
    const km = Settle.kmax(T, gx + dx, gz + dz); if (km < 0 || (dz === 3 || dx === 3 || dx === -3) && (a.kind < 2 || km < 2)) return E;   // three cells away only two cities are joined
    const b = Settle.cell(T, gx + dx, gz + dz).s; if (!b) return E;
    const lv = Math.min(a.kind, b.kind), cd = Math.max(Math.abs(dx), dz), d = Math.hypot(b.x - a.x, b.z - a.z); if (cd > (lv === 2 ? 3 : 2) || d > ST_G * 3.2) return E;
    // a strait is bridged, the open sea is not (ships and planes go there); and a settlement over the open sea is no way
    //   round, so it does not take the place of a road between two on the same land
    if (this.sea(T, a.x, a.z, b.x, b.z) > RD_SEA) return E;
    let free = true, zb = 0; const hz0 = N.hz;
    for (let cz = gz - 1; cz <= gz + dz + 1 && free; cz++) for (let cx = gx + Math.min(0, dx) - 1; cx <= gx + Math.max(0, dx) + 1; cx++) {
      if (Settle.kmax(T, cx, cz) < lv) continue; const c = Settle.cell(T, cx, cz).s; if (!c || c === a || c === b || c.kind < lv) continue;
      if (Math.max(Math.hypot(c.x - a.x, c.z - a.z), Math.hypot(c.x - b.x, c.z - b.z)) < d && !(this.sea(T, a.x, a.z, c.x, c.z) > RD_SEA || this.sea(T, c.x, c.z, b.x, b.z) > RD_SEA)) {
        if (this.hits(a.x, a.z, c.x, c.z, hz0) || this.hits(c.x, c.z, b.x, b.z, hz0)) zb = 1; else { free = false; break; } }   // (zb: the place between lies beyond the home zone from one of the two)
    }
    let hz = 0; if (free && this.hits(a.x, a.z, b.x, b.z, hz0)) { if (!zb) hz = 1; else free = false; }   // the home and its street lie between the two: no road across the neighbours' gardens
    if (!free) return E;
    const key = 'e' + k + ':' + this.key(gx + dx, gz + dz);
    E = { a, b, d, c0: lv === 2 ? (a.R >= 465 && b.R >= 465 ? 4 : 3) : lv + 1, cls: 0, key, r: null, tn: 0 }; if (hz) E.hz = 1; if (zb) E.zb = 1; M.set(nk, E); return E;
  },
  // the key of the one edge a settlement with no road gets, or null: it has a road (an edge, the road from the home street to its
  // town, a spur of that street), or there is none to give. First the nearest neighbour on its own side of the home zone that only
  // a place beyond the zone lay "between" (zb: a place it has no road to is no way round, as one over the sea is none); with no
  // such neighbour, the edge across the zone with the shortest way round it (hz)
  lone(T, N, gx, gz) {
    const k = this.key(gx, gz), M = N.ln || (N.ln = new Map()); let v = M.get(k); if (v !== undefined) return v;
    v = null; M.set(k, v); if (Settle.kmax(T, gx, gz) < 0) return v; const s = Settle.cell(T, gx, gz).s; if (!s || T.link && T.link.s === s) return v; let bd = 1e9, w = null, wd = 1e9;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { if (!dx && !dz) continue;
      const E = dz > 0 || !dz && dx > 0 ? this.cand0(T, N, gx, gz, dx, dz) : this.cand0(T, N, gx + dx, gz + dz, -dx, -dz); if (!E) continue;
      if (E.zb) { if (E.d < bd) { bd = E.d; v = E.key; } } else if (!E.hz) { M.set(k, null); return null; } else if (this.round(E, N.hz) && E.dv < wd) { wd = E.dv; w = E.key; } }
    if (!v) v = w;
    if (v && s.gz >= -2 && s.gz <= 1 && Math.abs(s.gx - Math.floor(T.lx / 2 / ST_G)) <= 3) {
      for (const r of this.spurs(T, N)) if (r.b === s) v = null;
    }
    M.set(k, v); return v;
  },
  // the way of edge E round the rectangle r: one or two of its corners, RD_HZ_M outside, the shortest that keeps out of it (E.via, its
  // length E.dv); null: none. The corners stay within two cells of the cell that owns the edge, where cand() looks for its road
  round(E, r) {
    if (E.via !== undefined) return E.via;
    const m = RD_HZ_M, C = [[r[0] - m, r[1] - m], [r[2] + m, r[1] - m], [r[2] + m, r[3] + m], [r[0] - m, r[3] + m]], a = E.a, b = E.b; let best = null, bl = 1e9;
    const x0 = (a.gx - 2) * ST_G + RD_LAT, x1 = (a.gx + 3) * ST_G - RD_LAT, z0 = (a.gz - 2) * ST_G + RD_LAT, z1 = (a.gz + 3) * ST_G - RD_LAT;
    const len = P => { let l = 0; for (let i = 0; i + 1 < P.length; i++) { const p = P[i], q = P[i + 1]; if (i && (p[0] < x0 || p[0] > x1 || p[1] < z0 || p[1] > z1) || this.hits(p[0], p[1], q[0], q[1], r)) return 1e9; l += Math.hypot(q[0] - p[0], q[1] - p[1]); } return l; };
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; for (const Q of [[C[i]], [C[i], C[j]], [C[j], C[i]]]) { const l = len([[a.x, a.z], ...Q, [b.x, b.z]]); if (l < bl) { bl = l; best = Q; } } }
    E.via = best; E.dv = bl; return best;
  },
  // bend() from p to q through the corners an edge goes round by (e.via); the corners themselves are put in too. A leg whose bends
  // would take it into the home zone stays straight
  legs(T, N, e, px, pz, qx, qz, V) {
    const a = e.a, b = e.b; if (!e.via) { this.bend(T, N, px, pz, qx, qz, a, b, 0, V, e.tn); return; }
    const leg = (qx, qz) => { const L = []; this.bend(T, N, px, pz, qx, qz, a, b, 1, L, e.tn); let ux = px, uz = pz, ok = true;
      for (let i = 0; i <= L.length && ok; i += 2) { const vx = i < L.length ? L[i] : qx, vz = i < L.length ? L[i + 1] : qz; if (this.hits(ux, uz, vx, vz, N.hz)) ok = false; ux = vx; uz = vz; }
      if (ok) for (const v of L) V.push(v); px = qx; pz = qz; };
    for (const c of e.via) { leg(c[0], c[1]); V.push(c[0], c[1]); } leg(qx, qz);
  },
  // ---- the trunk roads (34_settle.js). The cities are the centres of blocks of 4 × 4 cells and more, so the next
  // city is 4-6 cells away and no road of three cells reaches it: 45 highways of a test land became 4. A highway is not a new line across
  // the land: by the transport rule of the central places (Christaller 1933, K = 4) a lesser centre lies on the way between two greater
  // ones, and a road grows where the traffic between the cities already goes. Two cities up to RD_FAR cells apart with no city nearer to
  // both (the same rule that joins neighbours) send their traffic along the shortest way over the roads between the towns; every road
  // on that way is a highway (class 3; two cities next to each other keep theirs, 3 or 4). The net stays the plane net of the neighbours' roads: a long straight
  // highway crossed the lesser roads at shallow angles, and two of them ran into a city side by side. ----
  // the cities (kind 2) of the cells x0..x1, z0..z1
  cities(T, x0, z0, x1, z1) { const out = []; for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) { if (Settle.kmax(T, cx, cz) < 2) continue; const s = Settle.cell(T, cx, cz).s; if (s && s.kind === 2) out.push(s); } return out; },
  // the way of the traffic between the cities p and q (p before q in reading order): the keys of its roads and its class, or null
  via(T, N, p, q) {
    const key = this.key(p.gx, p.gz) + ':' + this.key(q.gx, q.gz), M = N.via || (N.via = new Map()); let V = M.get(key); if (V !== undefined) return V;
    V = null; M.set(key, null);
    const F = RD_FAR, d = Math.hypot(q.x - p.x, q.z - p.z); if (Math.max(Math.abs(q.gx - p.gx), Math.abs(q.gz - p.gz)) > F || d > ST_G * (F + .2)) return V;
    const x0 = Math.min(p.gx, q.gx) - 1, x1 = Math.max(p.gx, q.gx) + 1, z0 = Math.min(p.gz, q.gz) - 1, z1 = Math.max(p.gz, q.gz) + 1;
    // a city nearer to both than they are to each other: the traffic goes by it (the lens of the two reaches F cells to either side of their line)
    for (const c of this.cities(T, x0 - F, z0 - F, x1 + F, z1 + F)) if (c !== p && c !== q && Math.max(Math.hypot(c.x - p.x, c.z - p.z), Math.hypot(c.x - q.x, c.z - q.z)) < d) return V;
    // the places of the box and the roads between them, by the ends alone (Roads.base); the shortest way (Dijkstra, ≤ 64 nodes), a track
    // between two villages counted RD_VIAT times its length: the traffic keeps to the towns where it can
    const S = [], id = new Map(), adj = [], maxD = d * RD_VIA;
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      if (Settle.kmax(T, cx, cz) < 0) continue;
      const s = Settle.cell(T, cx, cz).s;
      if (s && (s === p || s === q || Math.hypot(s.x - p.x, s.z - p.z) + Math.hypot(q.x - s.x, q.z - s.z) <= maxD)) { id.set(s, S.length); S.push(s); adj.push([]); }
    }
    if (!id.has(p) || !id.has(q)) return V;
    for (const s of S) for (let dz = 0; dz <= 3; dz++) for (let dx = dz ? -3 : 1; dx <= 3; dx++) {
      const e = this.base(T, N, s.gx, s.gz, dx, dz); if (!e || !id.has(e.b)) continue;
      const i = id.get(e.a), j = id.get(e.b); adj[i].push([j, e]); adj[j].push([i, e]);
    }
    const n = S.length, D = new Float64Array(n).fill(1e18), by = new Array(n).fill(null), done = new Uint8Array(n), a = id.get(p), b = id.get(q); D[a] = 0;
    for (;;) { let u = -1; for (let i = 0; i < n; i++) if (!done[i] && D[i] < 1e18 && (u < 0 || D[i] < D[u])) u = i; if (u < 0 || u === b) break; done[u] = 1; for (const [v, e] of adj[u]) { const w = D[u] + e.d * (e.c0 > 1 ? 1 : RD_VIAT); if (w < D[v]) { D[v] = w; by[v] = [u, e]; } } }
    const far = T.gw >= RD_VIAL_GW; if (D[b] >= 1e18 || !far && D[b] > d * RD_VIA) return V;   // no way over land, or one so far round that nobody takes it
    V = { cls: 3, keys: new Set(), d: 0 }; for (let u = b; by[u]; u = by[u][0]) { V.keys.add(by[u][1].key); V.d += by[u][1].d; }   // d: its length along the straight lines of its roads
      if (far && V.d > d * RD_VIA) return null;   // (the length counts, not the price: a track is dearer so that a road is taken where there is one, it is not longer)
    M.set(key, V); return V;
  },
  // the class the traffic between cities gives the road E (0: none goes along it)
  trunk(T, N, E) {
    const F = RD_FAR + 1, x0 = Math.max(E.a.gx, E.b.gx) - F, x1 = Math.min(E.a.gx, E.b.gx) + F, z0 = Math.max(E.a.gz, E.b.gz) - F, z1 = Math.min(E.a.gz, E.b.gz) + F, C = this.cities(T, x0, z0, x1, z1); let cls = 0;
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const p = C[i], q = C[j];
      if (Math.min(E.a.gx, E.b.gx) < Math.min(p.gx, q.gx) - 1 || Math.max(E.a.gx, E.b.gx) > Math.max(p.gx, q.gx) + 1 || Math.min(E.a.gz, E.b.gz) < Math.min(p.gz, q.gz) - 1 || Math.max(E.a.gz, E.b.gz) > Math.max(p.gz, q.gz) + 1) continue;
      const d = Math.hypot(q.x - p.x, q.z - p.z), d1 = Math.hypot(E.a.x - p.x, E.a.z - p.z) + Math.hypot(q.x - E.b.x, q.z - E.b.z), d2 = Math.hypot(E.b.x - p.x, E.b.z - p.z) + Math.hypot(q.x - E.a.x, q.z - E.a.z);
      if (Math.min(d1, d2) + E.d > d * RD_VIA) continue;
      const V = this.via(T, N, p, q); if (V && V.keys.has(E.key) && V.cls > cls) cls = V.cls;
    }
    return cls;
  },
  // the edges with an end in the settlement s, in the order a scan of own() over the 7×7 cells around it meets them: the edges s owns, and
  // the one edge each earlier cell owns to s. It reads the cells between s and its partners only, not the windows of every cell around
  // (docs/WORLDGEN.md rule 1: a scan of own() made the cone of a fork or of a town's roads 13×13 cells around each end)
  ends(T, N, s) {
    const k = this.key(s.gx, s.gz), M = N.ends || (N.ends = new Map()); let L = M.get(k); if (L) return L;
    L = []; M.set(k, L);
    for (let gz = s.gz - 3; gz <= s.gz + 3; gz++) for (let gx = s.gx - 3; gx <= s.gx + 3; gx++) {
      if (gx === s.gx && gz === s.gz) { for (const e of this.own(T, N, gx, gz)) L.push(e); continue; }
      if (gz > s.gz || gz === s.gz && gx > s.gx) continue;   // a later cell owns nothing that ends in s
      const e = this.pair(T, N, gx, gz, s.gx - gx, s.gz - gz); if (e && e.b === s) L.push(e);
    }
    return L;
  },
  // the longest stretch of open sea (cells) on the straight piece a → b
  sea(T, ax, az, bx, bz) {
    const q0 = T.q; T.q = 0; const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 64); let run = 0, best = 0;
    for (let i = 0; i <= n; i++) { if (T.seaE(ax + (bx - ax) * i / n, az + (bz - az) * i / n) < -.004) { run += L / n; if (run > best) best = run; } else run = 0; }
    T.q = q0; return best;
  },
  // does the straight piece a → b pass the rectangle r = [x0, z0, x1, z1]
  hits(ax, az, bx, bz, r) {
    let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az, P = [-dx, dx, -dz, dz], Q = [ax - r[0], r[2] - ax, az - r[1], r[3] - az];
    for (let i = 0; i < 4; i++) { if (P[i] === 0) { if (Q[i] < 0) return false; } else { const t = Q[i] / P[i]; if (P[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } } }
    return true;
  },
  // ---- the coarse relief the lines are laid on: the land sampled every RD_LAT cells, shared by all the roads around ----
  // Zero-allocation 64x64 toroidal Float64Array lattice cache (0 heap arrays, bit-exact IEEE-754)
  latSlot(T, N, ix, iz) {
    let K = N._latK, V = N._latV;
    if (!K) { K = N._latK = new Float64Array(4096).fill(-1); V = N._latV = new Float64Array(4096 * 3); }
    const idx = ((ix & 63) << 6) | (iz & 63), k = this.key(ix, iz), o = idx * 3;
    if (K[idx] !== k) {
      const h = T.natC(ix * RD_LAT, iz * RD_LAT);
      K[idx] = k; V[o] = h; V[o + 1] = h - WL; V[o + 2] = T.m;
    }
    return o;
  },
  latN(T, N, ix, iz) {
    const o = this.latSlot(T, N, ix, iz), V = N._latV, r = this._ln || (this._ln = [0, 0, 0]);
    r[0] = V[o]; r[1] = V[o + 1]; r[2] = V[o + 2]; return r;
  },
  lat(T, N, x, z, o) {
    const fx = x / RD_LAT, fz = z / RD_LAT, ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
    const a = this.latSlot(T, N, ix, iz), b = this.latSlot(T, N, ix + 1, iz), c = this.latSlot(T, N, ix, iz + 1), d = this.latSlot(T, N, ix + 1, iz + 1);
    const V = N._latV, u0 = 1 - u, v0 = 1 - v;
    for (let i = 0; i < 3; i++) o[i] = (V[a + i] * u0 + V[b + i] * u) * v0 + (V[c + i] * u0 + V[d + i] * u) * v;
  },
  // the price of a straight piece: its length, more over water, in the mountains, up and down, near a settlement it does not go to, near the home
  // tn: a bold road (see own): a mountain costs it a tunnel, not a climb (3 instead of 14, and its ups and downs count for a quarter there)
  cost(T, N, px, pz, qx, qz, A, B, tn) {
    const L = Math.hypot(qx - px, qz - pz), n = Math.max(2, Math.ceil(L / 150)), o = N.o, hz = N.hz, k = T.link; let c = 0, h0 = 0;
    for (let i = 0; i <= n; i++) {
      const x = px + (qx - px) * i / n, z = pz + (qz - pz) * i / n; this.lat(T, N, x, z, o);
      let w = 1 + (o[1] < 1 ? (o[1] < -6 ? 9 : 4) : 0) + o[2] * (tn ? 3 : 14);   // the open sea is dearer than a river or a lake
      const s = Settle.at(T, x, z); if (s && s !== A && s !== B && Math.hypot(x - s.x, z - s.z) < s.R + 210) w += 12;
      if (x > hz[0] && x < hz[2] && z > hz[1] && z < hz[3]) w += 14;
      if (k && Math.abs(x - k.x) < 80 && z < k.z0 && z > k.z1 - 60) w += 4;
      if (N.av && N.av.has(Math.floor(x / RD_AV) * 100003 + Math.floor(z / RD_AV))) w += 6;
      c += w * L / (n + 1); if (i) c += Math.abs(o[0] - h0) * (tn ? 16 - 12 * o[2] : 16); h0 = o[0];
    }
    return c;
  },
  // level 3: the line from p to q as corner points, bent at the midpoints coarse to fine
  bend(T, N, px, pz, qx, qz, A, B, dep, out, tn) {
    const L = Math.hypot(qx - px, qz - pz); if (L < 300 || dep > 4) return;
    const mx = (px + qx) / 2, mz = (pz + qz) / 2, nx = -(qz - pz) / L, nz = (qx - px) / L, F = dep ? [0, .1, -.1, .2, -.2] : [0, .13, -.13, .26, -.26];
    let bx = mx, bz = mz, bc = 1e18;
    for (const f of F) { const x = mx + nx * f * L, z = mz + nz * f * L, c = (this.cost(T, N, px, pz, x, z, A, B, tn) + this.cost(T, N, x, z, qx, qz, A, B, tn)) * (1 + Math.abs(f) * .25); if (c < bc) { bc = c; bx = x; bz = z; } }
    this.bend(T, N, px, pz, bx, bz, A, B, dep + 1, out, tn); out.push(bx, bz); this.bend(T, N, bx, bz, qx, qz, A, B, dep + 1, out, tn);
  },
  // the corners of a line ([x, z, …]) the rounding of smooth would leave tighter than RD_TURN are laid as an arc, tangent to both legs (the
  // simple curve of a road, AASHTO Green Book ch. 3); points on a straight leg are no corners; two arcs share a leg by halves
  turn(V) {
    const K = [V[0], V[1]], n = V.length, bent = (i, j, k) => { const ux = V[j] - V[i], uz = V[j + 1] - V[i + 1], vx = V[k] - V[j], vz = V[k + 1] - V[j + 1]; return Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)); };
    const C = [0]; for (let i = 2; i < n - 2; i += 2) if (bent(i - 2, i, i + 2) > .02) C.push(i); C.push(n - 2);   // the true corners
    const leg = (i, j) => Math.hypot(V[j] - V[i], V[j + 1] - V[i + 1]);
    let from = 0; for (let c = 1; c < C.length; c++) {
      const p = C[c - 1], j = C[c], q = C[c + 1], th = q == null ? 0 : bent(j - 2, j, j + 2), a = leg(p, j), b = q == null ? 0 : leg(j, q);
      const h = Math.min(leg(j - 2, j), q == null ? 1e9 : leg(j, j + 2)) / 2, ok = q == null || th < 1.4 && h * Math.cos(th / 2) ** 2 >= RD_TURN * Math.sin(th / 2), t = ok ? 0 : Math.min(RD_TURN * Math.tan(th / 2), a * (p ? .5 : .9), b * (C[c + 2] != null ? .5 : .9));
      for (let i = p + 2; i < j; i += 2) if (leg(p, i) > from + 4 && leg(i, j) > t + 4) K.push(V[i], V[i + 1]);
      from = t; if (q == null || !t) { K.push(V[j], V[j + 1]); continue; }
      const ux = (V[p] - V[j]) / a, uz = (V[p + 1] - V[j + 1]) / a, vx = (V[q] - V[j]) / b, vz = (V[q + 1] - V[j + 1]) / b, r = t / Math.tan(th / 2), s = 1 / Math.hypot(ux + vx, uz + vz), d = r / Math.cos(th / 2);
      const ox = V[j] + (ux + vx) * s * d, oz = V[j + 1] + (uz + vz) * s * d, a0 = Math.atan2(V[j + 1] + uz * t - oz, V[j] + ux * t - ox), a1 = Math.atan2(V[j + 1] + vz * t - oz, V[j] + vx * t - ox), da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), m = Math.max(2, Math.ceil(Math.abs(da) / .3));
      for (let k = 0; k <= m; k++) K.push(ox + r * Math.cos(a0 + da * k / m), oz + r * Math.sin(a0 + da * k / m));
    }
    return K;
  },
  // corner points → a rounded line with a point every RD_STEP cells
  smooth(V, T) {
    if (T && T.gw >= RD_TURN_GW) V = this.turn(V);
    for (let it = 0; it < 2; it++) { const W = [V[0], V[1]]; for (let i = 0; i + 3 < V.length; i += 2) W.push(V[i] * .75 + V[i + 2] * .25, V[i + 1] * .75 + V[i + 3] * .25, V[i] * .25 + V[i + 2] * .75, V[i + 1] * .25 + V[i + 3] * .75); W.push(V[V.length - 2], V[V.length - 1]); V = W; }
    return V;
  },
  resample(V, closed) {
    const px = [V[0]], pz = [V[1]]; let need = RD_STEP;
    for (let i = 2; i < V.length; i += 2) { let ax = V[i - 2], az = V[i - 1], d = Math.hypot(V[i] - ax, V[i + 1] - az); while (d >= need) { const t = need / d; ax += (V[i] - ax) * t; az += (V[i + 1] - az) * t; px.push(ax); pz.push(az); d -= need; need = RD_STEP; } need -= d; }
    if (!closed && need < RD_STEP - 4) { px.push(V[V.length - 2]); pz.push(V[V.length - 1]); } else if (!closed) { px[px.length - 1] = V[V.length - 2]; pz[pz.length - 1] = V[V.length - 1]; }
    return [Float32Array.from(px), Float32Array.from(pz)];
  },
  // a road object from its line. ends: [settlement or null, settlement or null]; pins: heights the ends are held at
  mk(key, cls, V, A, B, closed) {
    const [px, pz] = this.resample(V, closed), n = px.length, C = RD_CLS[cls], e = C.w + C.sk + 3; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (let i = 0; i < n; i++) { if (px[i] < x0) x0 = px[i]; if (px[i] > x1) x1 = px[i]; if (pz[i] < z0) z0 = pz[i]; if (pz[i] > z1) z1 = pz[i]; }
    return { key, cls, w: C.w, px, pz, n, hy: null, br: null, a: A, b: B, closed: !!closed, x0: x0 - e, z0: z0 - e, x1: x1 + e, z1: z1 + e, len: (n - 1) * RD_STEP };
  },
  // the line of an edge (no heights yet): centre to centre, then cut where it enters the two settlements
  edge(T, N, e) {
    if (e.r) return e.r;
    const a = e.a, b = e.b, W0 = this.line0(T, N, e), fk = W0 ? [this.fork(T, N, e, a, W0), this.fork(T, N, e, b, W0)] : null, p = fk && fk[0] || a, q = fk && fk[1] || b;
    // (out of a fork the lesser runs on beside the greater, as an exit leaves a motorway, then bends its own way)
    const P = fk && fk[0] ? this.away(fk[0], e.cls, q) : p, Q = fk && fk[1] ? this.away(fk[1], e.cls, p) : q;
    // (and its line keeps off the greater roads of its two ends: a lesser road does not run alongside a greater one, Galin et al. 2011)
    const av = W0 ? this.greater(T, N, e) : null; N.av = av;
    let V = [p.x, p.z]; if (P !== p) V.push(P.x, P.z); this.legs(T, N, e, P.x, P.z, Q.x, Q.z, V); N.av = null; if (Q !== q) V.push(Q.x, Q.z); V.push(q.x, q.z);
    const fin = V => { V = Air.dodge(T, V, null, 0, T.gw >= RD_TURN_GW);   // around the airports (38_air.js)
      if (a.kind === 2 && !fk[0]) V = this.radial(V, a, 0); if (b.kind === 2 && !fk[1]) V = this.radial(V, b, 1);
      let W = this.smooth(V, T); W = fk && fk[0] ? this.stub(W, fk[0], 0) : this.clip(W, a, 0); W = fk && fk[1] ? this.stub(W, fk[1], 1) : this.clip(W, b, 1);
      return this.mk(e.key, e.cls, W, a, b); };
    let r = fin(V);
    // a road too short for its climb is led over the land itself
    { const d = this.short(T, r); if (d > RD_CL_TOL) { N.av = av; const U = this.climb(T, N, e, p, P, Q, q); N.av = null; if (U) { const u = fin(U), du = this.short(T, u); if (du < d * .5 || du <= RD_CL_TOL) { r = u; r.climb = 1; } } } }
    e.r = r; r.bold = e.tn; if (fk && (fk[0] || fk[1])) r.fk = fk; N.roads.set(e.key, r); return r;
  },
  // by how much a step of the free profile of a line breaks the slope of its class (cells): over 0 the line is too short for its
  // climb. The natural land (a settlement's own ground asks for its roads) and no junction: the network asks while it draws lines.
  // At a city the road is held as far out as the roundabout it meets the ring at lies flat (RD_CL_RB)
  short(T, r) {
    const nf = T._nf, q0 = T.q, w0 = WL; T._nf = 1; T.q = 0; const B = Span.free(T, r, Span.land(T, r, true), RD_CL_RB); T._nf = nf; T.q = q0; WL = w0;
    const s = RD_CLS[r.cls].sl * RD_STEP, hy = B.hy; let d = 0; for (let i = 1; i < r.n; i++) d = Math.max(d, Math.abs(hy[i] - hy[i - 1]) - s); return d;
  },
  // the line of a road that climbs, as corner points from p to q (P, Q: where it leaves a fork, else p, q), or null: the cheapest
  // way over the land for a road that keeps the slope of its class. A place of the search is a point of a grid of RD_CG cells (of its class), one
  // of 8 headings and a height of the road (steps of dl: half of what one step of the grid may climb). A step keeps its heading or
  // turns it 45° (so the rounded line bends no tighter than RD_CG allows) and climbs two steps of height at most (so the road keeps
  // its slope whatever the land does). The price of a step is its length, times: 1 on the land; more by RD_CL_C a cell of cutting
  // and by RD_CL_F a cell of fill beyond 2 (Span.free cuts through what is too steep and fills only towards a held height, so a
  // fill is the dearer; a deck at 8 at most); 5 over water, its deck 7 over the level; 40 in the home zone, an airfield, a
  // settlement it does not go to; a turn costs a third of a step. In the grounds of its two places the road lies at their heights,
  // as Span.free holds it: the way is as long as its climb, on the land where the land lets it and over it where not
  climb(T, N, e, p, P, Q, q) {
    const G = RD_CG[e.cls], a = e.a, b = e.b, sl = RD_CLS[e.cls].sl * RD_CL_SL, hz = N.hz, av = N.av, lk = T.link, dy = b.y - a.y, d0 = sl * G / 2, dl = Math.abs(dy) >= d0 ? Math.abs(dy) / Math.ceil(Math.abs(dy) / d0) : d0;
    const ka = Math.ceil((Math.max(0, -dy) + RD_CL_LO) / dl), Y0 = a.y - ka * dl, K = ka + Math.ceil((Math.max(0, dy) + RD_CL_HI) / dl) + 1, kb = Math.round((b.y - Y0) / dl);
    let m = clamp(Math.hypot(Q.x - P.x, Q.z - P.z) * .5, 320, 800), X0, Z0, W, H, n;
    for (;; m -= 80) { X0 = Math.floor((Math.min(P.x, Q.x) - m) / G); Z0 = Math.floor((Math.min(P.z, Q.z) - m) / G); W = Math.ceil((Math.max(P.x, Q.x) + m) / G) - X0 + 1; H = Math.ceil((Math.max(P.z, Q.z) + m) / G) - Z0 + 1; n = W * H; if (n * 5 * K <= RD_CL_MAX) break; if (m <= 240) return null; }
    const Ra = a.R + (a.kind === 2 ? RD_RING + RD_CL_RB : 30), Rb = b.R + (b.kind === 2 ? RD_RING + RD_CL_RB : 30), ap = Air.ok(T), hh = new Float32Array(n).fill(NaN), kd = new Uint8Array(n), nf = T._nf, q0 = T.q, w0 = WL; T._nf = 1; T.q = 0;
    // the land of a point: its height (the deck over water, the height of a place in its grounds) and its kind: 1 water, 2 no way, 4 dearer (beside a greater road, the road to town), 8 and 16 the grounds of a and b
    const ht = o => { let v = hh[o]; if (v === v) return v; const x = (X0 + o % W) * G, z = (Z0 + (o / W | 0)) * G;
      if (Math.hypot(x - a.x, z - a.z) < Ra) { kd[o] = 8; return hh[o] = a.y; } if (Math.hypot(x - b.x, z - b.z) < Rb) { kd[o] = 16; return hh[o] = b.y; }
      v = T.nat(x, z); if (v < WL - 1) { kd[o] = 1; v = WL + 7; }
      const s = Settle.at(T, x, z), A = ap && Air.at(T, x, z);
      if (x > hz[0] && x < hz[2] && z > hz[1] && z < hz[3] || A && Air.inside(A, x, z, 40) || s && s !== a && s !== b && Math.hypot(x - s.x, z - s.z) < s.R + 60) kd[o] |= 2;
      else if (lk && Math.abs(x - lk.x) < 80 && z < lk.z0 && z > lk.z1 - 60 || av && av.has(Math.floor(x / RD_AV) * 100003 + Math.floor(z / RD_AV))) kd[o] |= 4;
      return hh[o] = v; };
    const D = [1, 0, 1, 1, 0, 1, -1, 1, -1, 0, -1, -1, 0, -1, 1, -1], dir = (x, z) => Math.round(Math.atan2(z, x) / (Math.PI / 4)) & 7, near = (d, to) => to < 0 || !((d - to + 1) & 6), dr = dir(Q.x - P.x, Q.z - P.z);
    // (a road comes into a city with a ring along a radius, Roads.radial: where the radius begins the way heads for the middle
    // of the city, and nearer it keeps within 45° of that, so the line bends into its radius and not round a corner)
    const Ca = a.kind === 2 ? a.R + RD_RING + RD_RAD : 0, Cb = b.kind === 2 ? b.R + RD_RING + RD_RAD : 0;
    const rad = (o, dd) => { const x = (X0 + o % W) * G, z = (Z0 + (o / W | 0)) * G; let r;
      if (Ca && (r = Math.hypot(x - a.x, z - a.z)) < Ca + 2 * G && r > 1) { const t = (dd - dir(x - a.x, z - a.z)) & 7; if (t && (r > Ca - G || t !== 1 && t !== 7)) return false; }
      if (Cb && (r = Math.hypot(x - b.x, z - b.z)) < Cb + 2 * G && r > 1) { const t = (dd - dir(b.x - x, b.z - z)) & 7; if (t && (r > Cb - G || t !== 1 && t !== 7)) return false; }
      return true; };
    const s = Math.round(P.z / G - Z0) * W + Math.round(P.x / G - X0), en = Math.round(Q.z / G - Z0) * W + Math.round(Q.x / G - X0), ex = en % W, ez = en / W | 0, he = ht(en), ke = kd[en] & 16 ? kb : Math.round((he - Y0) / dl), ye = Y0 + ke * dl;
    const S = n * 5 * K, g = new Float32Array(S).fill(1e30), from = new Int32Array(S).fill(-1), shut = new Uint8Array(S), hp = [], hk = [];
    const push = (q, k) => { let i = hp.length; hp.push(q); hk.push(k); while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hp[i] = hp[p]; hk[i] = hk[p]; i = p; } hp[i] = q; hk[i] = k; };
    const pop = () => { const q = hp[0], lq = hp.pop(), lk = hk.pop(); if (hp.length) { let i = 0; const L = hp.length; for (;;) { let c = 2 * i + 1; if (c >= L) break; if (c + 1 < L && hk[c + 1] < hk[c]) c++; if (hk[c] >= lk) break; hp[i] = hp[c]; hk[i] = hk[c]; i = c; } hp[i] = lq; hk[i] = lk; } return q; };
    // (what is left at least: the straight line, and the length the height still to make takes at the slope of the class)
    const est = (o, k) => Math.max(Math.hypot(o % W - ex, (o / W | 0) - ez) * G, Math.abs(Y0 + k * dl - ye) / sl), d0s = P !== p ? dir(P.x - p.x, P.z - p.z) : -1, d1 = Q !== q ? dir(q.x - Q.x, q.z - Q.z) : -1;
    { ht(s); const ks = kd[s] & 8 ? ka : clamp(Math.round((hh[s] - Y0) / dl), 0, K - 1), fk = d0s >= 0 && ((d0s - dr + 2) & 7) < 5; for (let i = 0; i < 5; i++) if (!fk || ((dr + i - 2) & 7) === d0s) { const c = (s * 5 + i) * K + ks; g[c] = 0; push(c, est(s, ks)); } }
    let it = 0, end = -1;
    while (hp.length && it++ < RD_CL_MAX) {
      const c = pop(); if (shut[c]) continue; shut[c] = 1; const k = c % K, od = (c - k) / K, o = od / 5 | 0, hi = od - o * 5; if (o === en && near((dr + hi - 2) & 7, d1) && Math.abs(k - ke) <= (kd[en] & 16 ? 0 : 1)) { end = c; break; }
      const ox = o % W, oz = o / W | 0;
      for (let t = -1; t <= 1; t++) {
        const h1i = hi + t; if (h1i < 0 || h1i > 4) continue; const dd = (dr + h1i - 2) & 7, x = ox + D[dd * 2], z = oz + D[dd * 2 + 1]; if (x < 0 || z < 0 || x >= W || z >= H) continue; const o1 = z * W + x; if ((Ca || Cb) && !rad(o1, dd)) continue; const h1 = ht(o1), k1 = kd[o1], L = (dd & 1 ? Math.SQRT2 : 1) * G, b1 = (o1 * 5 + h1i) * K;
        for (let j = -2; j <= 2; j++) {
          const kk = k + j; if (kk < 0 || kk >= K || shut[b1 + kk] || k1 & 8 && kk !== ka || k1 & 16 && kk !== kb) continue; const f = Y0 + kk * dl - h1;
          if (k1 & 1 && f < -dl / 2) continue;   // (no deck under the water)
          let w = k1 & 2 ? 40 : k1 & 1 ? 5 : k1 & 24 ? 1 : 1 + (f > 2 ? Math.min((f - 2) * RD_CL_F, 8) : f < -2 ? Math.min((-f - 2) * RD_CL_C, 12) : 0); if (k1 & 4) w += 6;
          const v = g[c] + (w + .05 * Math.abs(j)) * L + (t ? G / 3 : 0); if (v < g[b1 + kk]) { g[b1 + kk] = v; from[b1 + kk] = c; push(b1 + kk, v + est(o1, kk)); }
        }
      }
    }
    T._nf = nf; T.q = q0; WL = w0; if (end < 0) return null;
    const pa = []; for (let c = end; c >= 0; c = from[c]) pa.push(Math.floor(c / K / 5)); pa.reverse();
    const V = [p.x, p.z]; if (P !== p) V.push(P.x, P.z); for (let i = 1; i + 1 < pa.length; i++) V.push((X0 + pa[i] % W) * G, (Z0 + (pa[i] / W | 0)) * G); if (Q !== q) V.push(Q.x, Q.z); V.push(q.x, q.z); return V;
  },
  // two roads that leave a settlement the same way are one road there. Close parallel roads merge and part at a junction
  // (as in Galin et al., Authoring hierarchical road networks, 2011): the lesser of the two leaves the greater at a fork where the greater
  // stops heading its way, out beyond the approach to the settlement (a city's radius through its ring stays one road).
  // The fork of edge e at its end in s: { r (the greater road), k (its point), x, z, st (the end of r at s) } or null
  // (W0: the line e would have with no fork, smoothed: a greater road whose far end lies off e's way still takes e in if e's line runs on
  // top of it out of s)
  fork(T, N, e, s, W0) {
    const o = s === e.a ? e.b : e.a, ux = o.x - s.x, uz = o.z - s.z, ul = Math.hypot(ux, uz) || 1; let G = null;
    for (const f of this.ends(T, N, s)) {
      if (f === e || !(f.cls > e.cls || f.cls === e.cls && f.key < e.key)) continue;
      const p = f.a === s ? f.b : f.a, vx = p.x - s.x, vz = p.z - s.z, cs = (ux * vx + uz * vz) / (ul * (Math.hypot(vx, vz) || 1));
      // (a road of its own class too, when the lesser's own line runs beside it)
      if (cs < RD_FORK && !(cs > .2 && this.along(W0, this.edge(T, N, f), s, RD_CLS[e.cls].w + RD_CLS[f.cls].w + 8))) continue;
      if (!G || f.cls > G.cls || f.cls === G.cls && f.key < G.key) G = f;
    }
    if (!G) return null;
    const r = this.edge(T, N, G), st = G.a === s ? 0 : 1, n = r.n, at = i => st ? n - 1 - i : i, R0 = s.R + (s.kind === 2 ? RD_RING + RD_RAD + 60 : 140);
    // the place of the fork is one where a junction can be built and the lesser road can go on from (Span.base: free profile, no junction yet)
    const B = Span.base(T, r), ga = st ? -1 : 1, sl = RD_CLS[e.cls].sl, oR = o.R + (o.kind === 2 ? RD_RING + 34 : 30);
    const fits = (c, x, z) => {
      for (let j = Math.max(0, Math.min(c, c + ga * 5) - 2), j1 = Math.min(n - 1, Math.max(c, c + ga * 5) + 2); j <= j1; j++) if (B.wet[j] || B.hy[j] - B.g[j] > SP_BRH || B.gn[j] - B.hy[j] > RD_FK_CUT) return false;
      return Math.abs(B.hy[c] - o.y) <= sl * (Math.hypot(o.x - x, o.z - z) - oR - 5 * RD_STEP) * RD_FK_RUN;
    };
    //   · past what the greater crosses: where the greater goes over water, a gorge or through a hill while it still heads the lesser's
    //     way, the lesser crosses it with the greater and leaves it at the first place beyond that fits, even where the greater has
    //     turned off its way by then. It left before the bridge and ran along the same line on a deck of its own, 2 cells under the
    //     greater's deck for 429 cells (seed 4 at -1644,-2579: an island and the two roads to it)
    const off = c => B.wet[c] || B.hy[c] - B.g[c] > SP_BRH || B.gn[c] - B.hy[c] > RD_FK_CUT;
    // (and from a place where the greater has turned off, the straight way to the lesser's goal does not cross the greater again further
    // on: beyond a hairpin of the greater the lesser left it on the inside and crossed it 80 cells later)
    const clear = i => { const ax = r.px[at(i)], az = r.pz[at(i)], ex = o.x - ax, ez = o.z - az;
      for (let j = i + 1; j + 1 < n; j++) { const px = r.px[at(j)], pz = r.pz[at(j)], qx = r.px[at(j + 1)], qz = r.pz[at(j + 1)], d = ex * (qz - pz) - ez * (qx - px); if (Math.abs(d) < 1e-9) continue;
        const t = ((px - ax) * (qz - pz) - (pz - az) * (qx - px)) / d, u = ((px - ax) * ez - (pz - az) * ex) / d; if (t > 0 && t < 1 && u >= 0 && u <= 1) return false; }
      return true; };
    // (the greater still goes the lesser's way where it heads for the lesser's goal, or where the lesser's own line runs beside it)
    const wb = RD_CLS[e.cls].w + RD_CLS[G.cls].w + 8, beside = (x, z) => { for (let j = 0, m = (W0.length >> 1) - 1; j < m; j++) { const ax = W0[j * 2], az = W0[j * 2 + 1], ex = W0[j * 2 + 2] - ax, ez = W0[j * 2 + 3] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1); if (Math.hypot(x - ax - ex * t, z - az - ez * t) < wb) return true; } return false; };
    let k = -1, skip = false, pend = false, k0 = -1;
    for (let i = 1; i < n * .6; i++) {
      const c = at(i), x = r.px[c], z = r.pz[c]; if (Math.hypot(x - s.x, z - s.z) < R0) continue;
      const tx = r.px[c] - r.px[at(i - 1)], tz = r.pz[c] - r.pz[at(i - 1)], dx = o.x - x, dz = o.z - z, on = (tx * dx + tz * dz) / ((Math.hypot(tx, tz) || 1) * (Math.hypot(dx, dz) || 1)) >= RD_PART || B && beside(x, z);
      if (B && on && (off(c) || T.natC(x, z) < WL + 2)) { if (k >= 0) k0 = k; k = -1; pend = true; continue; }
      if (T.natC(x, z) < WL + 2) continue;   // (never on a bridge)
      if (B && !fits(c, x, z)) { skip = true; continue; }
      if ((k >= 0 || skip || pend) && !on) { if (pend && k < 0) { if (!clear(i)) continue; k = c; } break; }   // (skip: beyond a stretch that does not fit only a place that still heads the lesser's way)
      k = c;
    }
    if (k < 0 && k0 >= 0) k = k0;   // (nowhere beyond: where it left before)
    return k < 0 ? null : { r, k, x: r.px[k], z: r.pz[k], st };
  },
  // the greater roads of the two ends of edge e (of a higher class: made before it), as the set of cells of RD_AV within a cell of them, or null
  greater(T, N, e) {
    const L = [];
    for (const s of [e.a, e.b]) for (const f of this.ends(T, N, s))
      if (f !== e && f.cls > e.cls) { const r = this.edge(T, N, f); if (!L.includes(r)) L.push(r); }
    // the cells of RD_AV near them, for the price of a line (Roads.cost)
    if (!L.length) return null; const M = new Set();
    for (const r of L) for (let j = 0; j < r.n; j += 2) { const gx = Math.floor(r.px[j] / RD_AV), gz = Math.floor(r.pz[j] / RD_AV); for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) M.add((gx + dx) * 100003 + gz + dz); }
    return M;
  },
  // the line of edge e with no fork, smoothed (corner points)
  line0(T, N, e) { const a = e.a, b = e.b; let V = [a.x, a.z]; this.legs(T, N, e, a.x, a.z, b.x, b.z, V); V.push(b.x, b.z); V = Air.dodge(T, V, null, 0, T.gw >= RD_TURN_GW); if (a.kind === 2) V = this.radial(V, a, 0); if (b.kind === 2) V = this.radial(V, b, 1); return this.smooth(V, T); },
  // does line W (corner points) run within w of road r somewhere between the edge of s and 800 cells beyond it
  along(W, r, s, w) {
    const n = W.length >> 1; let hit = 0;
    for (let i = 0; i + 1 < n && hit < 2; i++) { const ax = W[i * 2], az = W[i * 2 + 1], bx = W[i * 2 + 2], bz = W[i * 2 + 3], L = Math.hypot(bx - ax, bz - az), m = Math.ceil(L / 24);
      for (let k = 0; k < m && hit < 2; k++) { const x = ax + (bx - ax) * k / m, z = az + (bz - az) * k / m, d = Math.hypot(x - s.x, z - s.z); if (d < s.R + 20 || d > s.R + 800) continue;
        let best = 1e9; for (let j = 0; j < r.n; j++) { const q = (r.px[j] - x) ** 2 + (r.pz[j] - z) ** 2; if (q < best) best = q; } if (Math.sqrt(best) < w) hit++; } }
    return hit >= 2;
  },
  // the point a road of class cls that leaves at fork f towards o first runs to: along the greater road, beside it
  away(f, cls, o) {
    const r = f.r, g = f.st ? -1 : 1, k = Math.max(0, Math.min(r.n - 1, f.k + g * 5)), tx = r.px[k] - r.px[f.k], tz = r.pz[k] - r.pz[f.k], l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l, sd = (o.x - r.px[k]) * nx + (o.z - r.pz[k]) * nz < 0 ? -1 : 1, w = RD_CLS[r.cls].w + RD_CLS[cls].w + 12;
    return { x: r.px[k] + nx * sd * w, z: r.pz[k] + nz * sd * w };
  },
  // the end of a line that leaves road f.r at a fork (end 0: its start, 1: its end) reaches a little across the axis of f.r, so the two cross there
  stub(W, f, end) {
    const n = W.length >> 1, i = end ? n - 1 : 0, j = end ? n - 2 : 1, dx = W[i * 2] - W[j * 2], dz = W[i * 2 + 1] - W[j * 2 + 1], l = Math.hypot(dx, dz) || 1, x = f.x + dx / l * 6, z = f.z + dz / l * 6;
    return end ? W.concat([x, z]) : [x, z].concat(W);
  },
  // a road into a city with a ring (35_span.js) comes in along a radius for its last RD_RAD cells before the ring:
  // a line bent towards cheaper ground could graze the ring and run along it, on top of it, before it crossed (no junction can be
  // planned there); a radius crosses the ring square, with room on both sides of the crossing for the ramps of an interchange
  radial(V, s, end) {
    const n = V.length >> 1, at = i => end ? n - 1 - i : i, Rr = s.R + RD_RING + RD_RAD, d = i => Math.hypot(V[at(i) * 2] - s.x, V[at(i) * 2 + 1] - s.z);
    let i = 0; while (i < n - 1 && d(i) < Rr) i++; if (i >= n - 1 || i === 0) return V;   // (i: the last corner outside the circle, counted from the city)
    const p = at(i), q = at(i - 1), ax = V[p * 2], az = V[p * 2 + 1], bx = V[q * 2], bz = V[q * 2 + 1], da = d(i), db = d(i - 1), t = clamp((da - Rr) / (da - db || 1), 0, 1);
    const cx = ax + (bx - ax) * t, cz = az + (bz - az) * t, ux = (s.x - cx) / Rr, uz = (s.z - cz) / Rr, k = RD_RAD + RD_RING + 40;   // the radius stays straight from the circle to inside the ring
    const tail = [cx, cz, cx + ux * k, cz + uz * k, s.x, s.z];
    if (!end) { const W = []; for (let q = tail.length - 2; q >= 0; q -= 2) W.push(tail[q], tail[q + 1]); return W.concat(V.slice(p * 2)); }
    return V.slice(0, p * 2 + 2).concat(tail);
  },
  // cut the part of the line inside the settlement s (end 0: the start, 1: the end)
  clip(V, s, end) {
    const R = s.R - 14, n = V.length >> 1, at = i => end ? n - 1 - i : i; let i = 0;
    while (i < n - 2 && Math.hypot(V[at(i + 1) * 2] - s.x, V[at(i + 1) * 2 + 1] - s.z) < R) i++;
    const p = at(i), q = at(i + 1), ax = V[p * 2], az = V[p * 2 + 1], bx = V[q * 2], bz = V[q * 2 + 1], da = Math.hypot(ax - s.x, az - s.z), db = Math.hypot(bx - s.x, bz - s.z), t = db > da ? clamp((R - da) / (db - da), 0, 1) : 0;
    const cx = ax + (bx - ax) * t, cz = az + (bz - az) * t;
    return end ? V.slice(0, q * 2 + 2).concat([cx, cz]) : [cx, cz].concat(V.slice(q * 2));
  },
  // the ring road of a city
  ring(T, N, s) {
    const key = 'o' + this.key(s.gx, s.gz); let r = N.roads.get(key); if (r) return r;
    const R = s.R + RD_RING, n = Math.round(TAU * R / RD_STEP), V = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU; V.push(s.x + Math.cos(a) * R, s.z + Math.sin(a) * R); }
    r = this.mk(key, 3, V, s, s, true); r.ring = s; N.roads.set(key, r); return r;
  },
  // level 5: the open ends of the home street run on as roads to the nearest settlements on their sides
  spurs(T, N) {
    if (N.spur !== undefined) return N.spur;
    N.spur = []; const z = (ROAD.z0 + ROAD.z1) / 2, g0x = Math.floor(T.lx / 2 / ST_G), fast = !!(T.hole || T._fastHz);
    for (const sd of [-1, 1]) {
      if (!(sd < 0 ? T.se0 : T.se1)) continue;
      const ex = sd < 0 ? T.rdx0 : T.rdx1;
      if (fast && Math.abs(ex - T.lx / 2) > 460) continue;
      let best = null, bd = 1e9;
      const rx = fast ? 1 : 3, rz0 = fast ? -1 : -2;
      for (let gz = rz0; gz <= 1; gz++) for (let gx = g0x - rx; gx <= g0x + rx; gx++) {
        const s = Settle.cell(T, gx, gz).s; if (!s || (T.link && T.link.s === s) || (s.x - ex) * sd < 320) continue;
        const d = Math.hypot(s.x - ex, s.z - z) + Math.abs(s.z - z) * .6 - s.kind * 250; if (d < bd) { bd = d; best = s; }
      }
      if (!best) continue;
      const fx = ex + sd * 200; let V = [ex, z, fx, z, fx + sd * 60, z]; this.bend(T, N, fx + sd * 60, z, best.x, best.z, null, best, 1, V); V.push(best.x, best.z); V = Air.dodge(T, V, null, 0, T.gw >= RD_TURN_GW);
      const W = this.clip(this.smooth(V, T), best, 1); W[0] = ex; W[1] = z;
      const r = this.mk('h' + sd, T.trk(ex) ? 1 : T.hw ? 3 : 2, W, null, best); r.home = sd; this.nodes(r); N.roads.set(r.key, r); N.spur.push(r);
    }
    return N.spur;
  },
  // Per-cell (ST_G × ST_G) memoized road candidate index: mathematically identical to raw scan, 0 duplicate Rail/Air/own scans across 3,700+ queries!
  candCell(T, N, gx, gz, noRail) {
    const fastHome = !!(T.hole || T._fastHz);
    const M = fastHome ? (N._cch || (N._cch = new Map())) : noRail ? (N._cc0 || (N._cc0 = new Map())) : (N._cc1 || (N._cc1 = new Map()));
    const k = this.key(gx, gz);
    let L = M.get(k);
    if (L) return L;
    L = [];
    const x0 = gx * ST_G, z0 = gz * ST_G, x1 = x0 + ST_G, z1 = z0 + ST_G;
    if (fastHome) {
      for (const r of this.spurs(T, N)) if (r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) L.push(r);
      M.set(k, L);
      return L;
    }
    for (let cz = gz - 3; cz <= gz + 3; cz++) for (let cx = gx - 3; cx <= gx + 3; cx++) {
      if ((cz < gz - 2 || cz > gz + 2 || cx < gx - 2 || cx > gx + 2) && Settle.kmax(T, cx, cz) < 2) continue;
      for (const e of this.own(T, N, cx, cz)) {
        // Can the line come here? It keeps within .47 of the way from the straight one (measured from that line, not from the box about it: a
        // slanting road was made for cells it never comes near), and it is at most RD_WAY as long, so a place it passes is no further from its two
        // ends together (an ellipse). Asked of a road that is made already too, or the answer would hang on what was asked before (candcell.test)
        const m = (e.via ? e.dv : e.d) * .47 + 90; let p = e.a.x, q = e.a.z, far = true, D = 0;
        for (const c of e.via || []) { if (far && this.segBox(p, q, c[0], c[1], x0, z0, x1, z1) <= m) far = false; D += Math.hypot(c[0] - p, c[1] - q); p = c[0]; q = c[1]; }
        if (far && this.segBox(p, q, e.b.x, e.b.z, x0, z0, x1, z1) > m) continue;
        D += Math.hypot(e.b.x - p, e.b.z - q); if (this.segBox(e.a.x, e.a.z, e.a.x, e.a.z, x0, z0, x1, z1) + this.segBox(e.b.x, e.b.z, e.b.x, e.b.z, x0, z0, x1, z1) > D * RD_WAY + 180) continue;
        const r = this.edge(T, N, e); if (r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) L.push(r);
      }
    }
    for (let cz = gz - 1; cz <= gz + 1; cz++) for (let cx = gx - 1; cx <= gx + 1; cx++) {
      if (Settle.kmax(T, cx, cz) < 2) continue;
      const s = Settle.cell(T, cx, cz).s;
      if (s && s.kind === 2) { const e = s.R + RD_RING + RD_CLS[3].w + RD_CLS[3].sk + 4; if (s.x - e > x1 || s.x + e < x0 || s.z - e > z1 || s.z + e < z0) continue; const r = this.ring(T, N, s); if (r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) L.push(r); }
    }
    for (const r of this.spurs(T, N)) if (r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) L.push(r);
    Air.roads(T, x0, z0, x1, z1, L);
    if (!noRail) Rail.roads(T, x0, z0, x1, z1, L);
    M.set(k, L);
    return L;
  },
  segBox,   // (00_util.js)
  // every road whose line may pass the rectangle (lines only; heights are made when a cell needs them)
  cand(T, N, x0, z0, x1, z1, out) {
    const g0x = Math.floor(x0 / ST_G), g1x = Math.floor(x1 / ST_G), g0z = Math.floor(z0 / ST_G), g1z = Math.floor(z1 / ST_G);
    const noRail = !!(typeof Rail !== 'undefined' && Rail.mk);
    if (g0x === g1x && g0z === g1z) {
      const L = this.candCell(T, N, g0x, g0z, noRail);
      for (let i = 0; i < L.length; i++) {
        const r = L[i];
        if (r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) out.push(r);
      }
      return out;
    }
    // (the cells first, the marks after: a cell that is made here asks for the roads of other places, which mark them as theirs, and a
    // road marked before that was given a second time)
    const C = []; for (let gz = g0z; gz <= g1z; gz++) for (let gx = g0x; gx <= g1x; gx++) C.push(this.candCell(T, N, gx, gz, noRail));
    const st = (N._cst = ((N._cst || 0) + 1) | 0);
    for (const L of C) {
      for (let i = 0; i < L.length; i++) {
        const r = L[i];
        if (r._cs !== st && r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) { r._cs = st; out.push(r); }
      }
    }
    return out;
  },
  // level 4: the heights of a road along its line
  prof(T, N, r) {
    if (r.hy) return r;
    if (r.rail) return Rail.prof(T, N, r);   // a railway (35_track.js)
    return Span.prof(T, N, r);   // bridges over gorges, junctions at their own heights (35_span.js)
  },
  // where the lines of two roads cross: [point number on r, x, z] (the same point for both, so both hold the same height there)
  cross(r, o, out) {
    if (o.x0 > r.x1 || o.x1 < r.x0 || o.z0 > r.z1 || o.z1 < r.z0) return;
    const D = 4, ax = r.px, az = r.pz, bx = o.px, bz = o.pz;
    for (let i = 0; i + 1 < r.n; i += D) {
      const i1 = Math.min(r.n - 1, i + D), x1 = ax[i], z1 = az[i], x2 = ax[i1], z2 = az[i1];
      for (let j = 0; j + 1 < o.n; j += D) {
        const j1 = Math.min(o.n - 1, j + D), x3 = bx[j], z3 = bz[j], x4 = bx[j1], z4 = bz[j1];
        if (Math.max(x1, x2) < Math.min(x3, x4) || Math.max(x3, x4) < Math.min(x1, x2) || Math.max(z1, z2) < Math.min(z3, z4) || Math.max(z3, z4) < Math.min(z1, z2)) continue;
        const den = (x2 - x1) * (z4 - z3) - (z2 - z1) * (x4 - x3); if (Math.abs(den) < 1e-6) continue;
        const t = ((x3 - x1) * (z4 - z3) - (z3 - z1) * (x4 - x3)) / den, u = ((x3 - x1) * (z2 - z1) - (z3 - z1) * (x2 - x1)) / den; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        // the crossing as a point both roads compute alike: rounded to whole cells
        out.push(Math.round(i + t * (i1 - i)), Math.round(x1 + (x2 - x1) * t), Math.round(z1 + (z2 - z1) * t));
      }
    }
  },
  // every line of the network that touches a rectangle, with its heights: roads, footpaths, railways (35_track.js), the ramps and
  // roundabouts of the junctions around (35_span.js) and the islands of the roundabouts. One list for whoever asks: a cell of the world
  // (cell) and a border between two cells (39_edge.js), so a line a cell draws is a line its border names. Called with T.q = 0.
  all(T, N, x0, z0, x1, z1) {
    const roads = this.cand(T, N, x0, z0, x1, z1, []), nc = roads.length, isl = [];
    if (!(T.hole || T._fastHz)) {
      this.feet(T, N, x0, z0, x1, z1, roads);
      Rail.cand(T, x0, z0, x1, z1, roads);
      for (const j of Xing.near4(T, N, x0, z0, x1, z1)) {
        for (const r of Xing.ramps(T, N, j)) if (r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) roads.push(r);
        for (const s of j.isl) isl.push(s);
      }
    }
    for (const r of roads) if (r.cls === 5) this.fprof(T, r); else this.prof(T, N, r);
    return { roads, isl, nc };
  },
  page() { return !IN_WORKER && typeof Guard !== 'undefined' && Guard.armed.length > 0; },   // the page of a running game (Roads.cell)
  // ---- a cell of the world: its roads with heights, and which pieces of them pass every RD_BK × RD_BK bucket ----
  cell(T, N, gx, gz) {
    const k = this.key(gx, gz); let c = N.cells.get(k); if (c) { c.t = N.ct = (N.ct || 0) + 1; return c; }
    if (this.hold === T) { const W = this.WAIT; W.gx = gx; W.gz = gz; throw W; }
    if (typeof Land !== 'undefined' && Land.fr) this.late++;   // (made inside a frame: no worker had sent it, warm)
    const q0 = T.q, w0 = WL; T.q = 0;
    // (A CELL THAT CANNOT BE MADE FAILS ONCE. A cell whose roads threw was not kept, so every read of its land made it again and threw
    // again: in the frame of the page that is an error a frame (1331 in 70 s, build 609), with the picture standing behind it. On the
    // page of a running game the error is told once (Guard.fail, the card with the report) and the cell is kept with no roads: the
    // land there is the land without them until the next start. Everywhere else (the workers, which answer for each job, and the tests)
    // the throw goes on as it did)
    let A = null, nb = 16 + 8 * RD_NB * RD_NB; const X0 = gx * ST_G, Z0 = gz * ST_G, bk = new Array(RD_NB * RD_NB);
    try { A = this.all(T, N, X0, Z0, X0 + ST_G, Z0 + ST_G); } catch (e) { T.q = q0; WL = w0; if (!this.page()) throw e; Guard.fail('Roads.cell', e); A = { roads: [], isl: [], nc: 0 }; }
    const { roads, isl, nc } = A;
    for (const r of roads) {
      const e0 = (r.rail ? RL_PW[1] + 1 : RD_CLS[r.cls].w) + RD_CLS[r.cls].sk + 3;
      for (let i = 0; i + 1 < r.n; i++) {
        const e = r.ws && r.ws[i] ? Math.max(e0, r.wd[i] + RD_CLS[r.cls].sk + 3) : e0;   // (a station hall widens the bed)
        const bx0 = Math.max(0, Math.floor((Math.min(r.px[i], r.px[i + 1]) - e - X0) / RD_BK)), bx1 = Math.min(RD_NB - 1, Math.floor((Math.max(r.px[i], r.px[i + 1]) + e - X0) / RD_BK)), bz0 = Math.max(0, Math.floor((Math.min(r.pz[i], r.pz[i + 1]) - e - Z0) / RD_BK)), bz1 = Math.min(RD_NB - 1, Math.floor((Math.max(r.pz[i], r.pz[i + 1]) + e - Z0) / RD_BK));
        for (let bz = bz0; bz <= bz1; bz++) for (let bx = bx0; bx <= bx1; bx++) { const o = bz * RD_NB + bx; (bk[o] || (nb += 32, bk[o] = [])).push(r, i); nb += 16; }
      }
    }
    T.q = q0; WL = w0; c = { gx, gz, bk, roads, isl, nc, nb, t: N.ct = (N.ct || 0) + 1 }; N.cb = (N.cb || 0) + nb; N.cells.set(k, c); T._std = 1;
    if (T._rdOut && T._rdOut.length < 24) { try { T._rdOut.push([gx, gz, this.pack(T, c)]); } catch (e) {} }
    return c;
  },
  // The buckets of a cell are an index over the roads the net keeps anyway (N.roads): 30 to 70 KB a cell, made again in a moment. A
  // thread that makes far tiles all over a long view had one for every cell of the view (a phone at quality 13.5: 629 cells, 21 MB).
  // Over `cap` bytes of them the cells looked up longest ago go, down to RD_KEEP.low of it; the roads and their heights stay.
  fit(T, cap) {
    const N = T && T._rn; if (!N || (N.cb || 0) <= cap) return 0; let cut = 0;
    for (const c of [...N.cells.values()].sort((a, b) => a.t - b.t)) { if (N.cb <= cap * RD_KEEP.low) break; N.cells.delete(this.key(c.gx, c.gz)); N.cb -= c.nb; cut++; }
    N.lc = null; return cut;
  },
  // ---- a cell made by a worker (Facts 'rdc', 32_land.js) ----
  // A cell is 0.5 to 1.9 s of work where nothing of its net is known: the lines of its roads, railways and footpaths, their heights,
  // their junctions. The first Terr.at in a new cell did all of it in whatever frame it fell (Town.update → Terr.at → Roads.near: the
  // longest frames of a walk into a town). A cell is a function of the seed, so a worker makes the cells around the player ahead (warm)
  // and the page keeps a copy (take). The copy is what Terr.at lays the land by and nothing else: the lines the navigator and the
  // traffic ask for are made by the page as before (list, paths, arcs), and one road is one key in both (same).
  // pack: the cell as plain data. A road is a graph: its ends are settlements, its junctions name the roads they join, a cache holds
  // functions. The settlements go as their cells ($s) and are the page's own there, the roads of other cells as their keys ($k: one
  // key is one object on the page, filled in when its own cell comes), the functions and the caches (_f) stay behind.
  // WHAT A THREAD KEEPS ON A ROAD TO WORK WITH IT STAYS WITH THAT THREAD (RD_STAY: the lane paths of the traffic with the set of the cars
  // made on each, Town.rdPath). A pack says what a road is, the same whatever its thread has done with it since. And nothing goes as
  // an empty shell of itself: a Set or a Map copied key by key is `{}`, so one is left out (a page that let a cell go and asked a
  // worker for it got back the copy it had shared, lane paths and all, with `made: {}`: the traffic threw on it. rdcache.test)
  pack(T, c) {
    if (typeof Rail !== 'undefined' && Rail.tt) {
      for (const r of c.roads) if (r && r.rail && !r.tt) try { Rail.tt(r); } catch (e) {}
    }
    const own = new Set(c.roads), M = new Map(), ix = new Map(c.roads.map((r, i) => [r, i]));
    const enc = v => {
      if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
      if (ArrayBuffer.isView(v)) return v;
      { const g = Object.prototype.toString.call(v); if (g === '[object Set]' || g === '[object Map]') return undefined; }
      let o = M.get(v); if (o) return o;
      if (typeof v.key === 'string' && v.px && !own.has(v)) o = { $k: v.key };
      else if (v.gx !== undefined && v.kind !== undefined && Settle.cell(T, v.gx, v.gz).s === v) o = { $s: [v.gx, v.gz] };
      if (o) { M.set(v, o); return o; }
      if (Array.isArray(v)) { o = []; M.set(v, o); for (let i = 0; i < v.length; i++) o.push(enc(v[i])); return o; }
      o = {}; M.set(v, o); for (const k in v) { if (RD_STAY.includes(k)) continue; const e = enc(v[k]); if (e !== undefined) o[k] = e; } return o;
    };
    const bk = new Array(c.bk.length); for (let o = 0; o < bk.length; o++) { const b = c.bk[o]; if (b) { const a = bk[o] = new Int32Array(b.length); for (let q = 0; q < b.length; q += 2) { a[q] = ix.get(b[q]); a[q + 1] = b[q + 1]; } } }
    return { roads: c.roads.map(enc), isl: c.isl.map(enc), bk, nc: c.nc != null ? c.nc : c.roads.length };
  },
  // take: a packed cell becomes the cell of the page, unless the page made it meanwhile. N.sh: every road that came, by its key (a
  // road crosses many cells and comes with each: the first copy is the road, the later ones are let go)
  take(T, gx, gz, m) {
    const N = T._rn || this.init(T), k = this.key(gx, gz);
    if (!m) return null;
    if (N.cells.has(k)) {
      if (m.prep && typeof cprepTake === 'function') cprepTake(T, gx, gz, m.prep);
      return null;
    }
    const S = N.sh || (N.sh = new Map()), C = new Map(), fresh = [], seen = new Set();
    for (const a of m.roads) { const h = S.get(a.key); if (!h) { S.set(a.key, a); C.set(a, a); fresh.push(a); } else if (h.stub) { Object.assign(h, a); delete h.stub; C.set(a, h); fresh.push(h); } else C.set(a, h); }
    const dec = v => {
      if (v === null || typeof v !== 'object' || ArrayBuffer.isView(v)) return v;
      const c = C.get(v); if (c) return c;
      if (v.$k !== undefined) { let r = S.get(v.$k); if (!r) S.set(v.$k, r = { key: v.$k, stub: 1 }); return r; }
      if (v.$s) return Settle.cell(T, v.$s[0], v.$s[1]).s;
      if (!seen.has(v)) { seen.add(v); if (Array.isArray(v)) for (let i = 0; i < v.length; i++) v[i] = dec(v[i]); else for (const q in v) v[q] = dec(v[q]); }
      return v;
    };
    for (const r of fresh) { seen.add(r); for (const q in r) r[q] = dec(r[q]); }
    const roads = m.roads.map(a => C.get(a)), bk = new Array(m.bk.length); let nb = 16 + 8 * RD_NB * RD_NB;
    for (let o = 0; o < bk.length; o++) { const a = m.bk[o]; if (a) { nb += 32 + 8 * a.length; const b = bk[o] = new Array(a.length); for (let q = 0; q < a.length; q += 2) { b[q] = roads[a[q]]; b[q + 1] = a[q + 1]; } } }
    const c = { gx, gz, bk, roads, isl: dec(m.isl), nc: m.nc != null ? m.nc : roads.length, sh: 1, nb, t: N.ct = (N.ct || 0) + 1 }; N.cb = (N.cb || 0) + nb; N.cells.set(k, c);
    if (m.prep && typeof cprepTake === 'function') cprepTake(T, gx, gz, m.prep);
    return c;
  },
  hasCells(T, N, x0, z0, x1, z1) {
    for (let gz = Math.floor(z0 / ST_G); gz <= Math.floor(z1 / ST_G); gz++) {
      for (let gx = Math.floor(x0 / ST_G); gx <= Math.floor(x1 / ST_G); gx++) {
        if (!N.cells.has(this.key(gx, gz))) return false;
      }
    }
    return true;
  },
  cellsReady(L, x0, z0, x1, z1) {
    if (!L || !L.inf || !L.pid || typeof LodPool === 'undefined' || !LodPool.ok) return true;
    if (L._deferPool) return false;
    if (!this.ok(L.T)) return true;
    const N = L.T._rn; if (!N) return false;
    return this.hasCells(L.T, N, x0, z0, x1, z1);
  },
  // Progressive non-blocking list from already-warmed N.cells when workers are active (falls back to synchronous list in single-thread/tests)
  // A ROAD KNOWN ONLY BY ITS NAME IS NOT A ROAD YET (docs/ARCHITECTURE.md): take() puts a stand-in { key, stub } where a record names a
  // road whose own cell has not come from the workers. The lists leave stand-ins out; who reaches a road through another record
  // (the two ways of a crossing) asks here first and comes again.
  whole(r) { return !!r && !r.stub; },
  listAvail(L, x0, z0, x1, z1, hy) {
    const T = L.T; if (!this.ok(T)) return [];
    if (!L.inf || !L.pid || typeof LodPool === 'undefined' || !LodPool.ok) return this.list(T, x0, z0, x1, z1, hy);
    if (L._deferPool) return [];
    const N = T._rn; if (!N || !N.cells.size) return [];
    // (ONE ROAD IS ONE OBJECT FOR WHOEVER ASKS. A cell the page made holds the page's roads, a cell that came from a worker holds the
    // copies that came (same()): a road through both was one object or the other by the cell the asked rectangle met first. Whoever
    // hangs its state on the road (the lanes of the stream of cars r.tp, the heights of its far look r.fy) had two of it: a car of the
    // stream came alive on a lane its far look knew nothing of. N.one: the object that was given first is the road from then on)
    const out = [], seen = new Set(), O = N.one || (N.one = new Map());
    for (let gz = Math.floor(z0 / ST_G); gz <= Math.floor(z1 / ST_G); gz++) {
      for (let gx = Math.floor(x0 / ST_G); gx <= Math.floor(x1 / ST_G); gx++) {
        const c = N.cells.get(this.key(gx, gz)); if (!c) continue;
        const lim = c.nc != null ? c.nc : c.roads.length;
        for (let i = 0; i < lim; i++) {
          const r = c.roads[i];
          if (!r || r.rail || r.cls === 5 || r.stub || seen.has(r.key)) continue;
          if (r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) { seen.add(r.key); let o = O.get(r.key); if (!o) O.set(r.key, o = r); out.push(o); }
        }
      }
    }
    if (hy) { const q0 = T.q, w0 = WL; T.q = 0; for (const r of out) if (!r.hy) this.prof(T, N, r); T.q = q0; WL = w0; }
    return out;
  },
  // is it one road? (a road of a cell that came from a worker and the page's own line of it are two objects with one key)
  same(a, b) { return a === b || !!a && !!b && a.key === b.key; },
  // every frame of the game's land: the cells within RD_WARM of the player's that the page has not are asked of a worker, the nearest first
  late: 0,
  // hold, WAIT: while a land tries a column of its own (Land.tryCol) a road cell that is not there is not made: the try is given up
  // lacks: is a cell still on its way from a worker (asked as due at once: a column waits for it); false once it is here or failed
  hold: null, WAIT: { wait: 1, gx: 0, gz: 0 },
  lacks(L, gx, gz) { const N = L.T._rn || this.init(L.T); return !N.cells.has(this.key(gx, gz)) && Facts.get('rdc', gx, gz, L, LODW.due) === undefined; },
  warm(L, px, pz) {
    if (L.opt.hole) return;
    const T = L.T; if (!this.ok(T)) return; const N = T._rn || this.init(T), cx = Math.floor(px / ST_G), cz = Math.floor(pz / ST_G);
    let n = 0;
    for (const o of RD_WARM_O) {
      const gx = cx + o[0], gz = cz + o[1];
      if (!N.cells.has(this.key(gx, gz)) && !Facts.has('rdc', gx, gz, L)) {
        const b0 = Facts.ask.size;
        Facts.get('rdc', gx, gz, L);
        if (Facts.ask.size > b0 && ++n >= 3) break;
      }
    }
  },
  // Terr.at, first thing: the pieces of road around (x, z), or undefined. (Looking a cell up for the first time samples other points.)
  near(T, x, z) {
    const N = T._rn || this.init(T), gx = Math.floor(x / ST_G), gz = Math.floor(z / ST_G); let c = N.lc;
    if (!c || c.gx !== gx || c.gz !== gz) c = N.lc = this.cell(T, N, gx, gz);
    return c.bk[Math.floor((z - gz * ST_G) / RD_BK) * RD_NB + Math.floor((x - gx * ST_G) / RD_BK)];
  },
  // is (x, z) on the carriageway of a road of the world (not a footpath), with pad cells to spare? A town paints its sidewalks before the
  // corridors of the roads through it are kept (Settle.plan, keep), so a sidewalk cell can lie under a road: street lamps and trees ask here
  // foot: footpaths count too (a tree does not grow on one either, Terr.clear)
  on(T, x, z, pad = 0, foot) {
    if (!this.ok(T)) return false; const q0 = T.q; T.q = 0; const bk = this.near(T, x, z); T.q = q0; if (!bk) return false;
    for (let q = 0; q < bk.length; q += 2) {
      const r = bk[q], i = bk[q + 1]; if (r.cls === 5 && !foot) continue;
      const ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) <= (r.wd ? (r.ws ? Rail.wAt(r, i, x, z) : r.wd[i]) : RD_CLS[r.cls].w) + pad) return true;
    }
    return false;
  },
  // the ways a crown of reach R round (x, z) would hang over (carriageways, footpaths, railway beds): the level below which they keep the
  // air for those who go along them (the surface and KEEP, a walker's 14 cells over a footpath: what Land.gen keeps clear in _kp), or -1:
  // none. this.gap: the cells from (x, z) to the nearest of their edges. Asked by a tree that meets a way (33_meet.js, Meet.road); the
  // buckets of the point's own cell of the net are read, so no cell is made for the question
  gap: Infinity,
  over(T, x, z, R) {
    this.gap = Infinity; if (!this.ok(T)) return -1; const q0 = T.q, w0 = WL; T.q = 0;
    const X0 = Math.floor(x / ST_G) * ST_G, Z0 = Math.floor(z / ST_G) * ST_G; let lv = -1, b0 = null;
    for (let c = 0; c < 9; c++) {
      const bk = this.near(T, clamp(x + (c % 3 - 1) * R, X0, X0 + ST_G - 1), clamp(z + ((c / 3 | 0) - 1) * R, Z0, Z0 + ST_G - 1)); if (!bk || bk === b0) continue; if (!b0) b0 = bk;
      for (let q = 0; q < bk.length; q += 2) {
        const r = bk[q], i = bk[q + 1], ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        const g = Math.hypot(x - ax - dx * t, z - az - dz * t) - (r.wd ? (r.ws ? Rail.wAt(r, i, x, z) : r.wd[i]) : RD_CLS[r.cls].w); if (g < this.gap) this.gap = g; if (g >= R) continue;
        if (!r.hy) this.prof(T, T._rn, r); if (Span.bore(r, i + t)) continue;   // (a way in a tunnel keeps no air over the hill)
        const y = Math.max(r.hy[i], r.hy[i + 1]) + (r.cls === 5 ? MEET.walk : KEEP) + 1; if (y > lv) lv = y;
      }
    }
    T.q = q0; WL = w0; return lv;
  },
  // is (x, z) where the earthwork of a way takes the land for its own (the way and the inner half of its skirt, where Span.lay leaves no
  // pool), with m cells to spare? Not under a deck: there the land stays as it is. The stream of a waterfall asks (Terr.stream)
  reach(T, x, z, m) {
    if (!this.ok(T)) return false; const q0 = T.q; T.q = 0; const bk = this.near(T, x, z); T.q = q0; if (!bk) return false;
    for (let q = 0; q < bk.length; q += 2) {
      const r = bk[q], i = bk[q + 1], C = RD_CLS[r.cls]; if (C.foot) continue;
      const ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) > (r.wd ? (r.ws ? Rail.wAt(r, i, x, z) : r.wd[i]) : C.w) + 2 + C.sk / 2 + m) continue;
      if (!r.hy) this.prof(T, T._rn, r); if (r.br && r.br[i] && r.br[i + 1]) continue;
      return true;
    }
    return false;
  },
  // Terr.at, last thing: level the land h to the nearest roads of the list. Sets T.rd, T.rdl, T.rdt, T.rdb.
  apply(T, x, z, bk, h) { return Span.apply(T, x, z, bk, h); },
  // The cells across a road per cell along it, at the point t (cells) of road r: max(|tx|, |tz|) of its direction, 1 along an axis, 0.71
  // on the diagonal. Going across the road one row (or column) of cells at a time the lateral offset grows by this much (Roads.surf, m).
  // (the direction turns smoothly from one segment to the next over the segment, so neighbouring rows never take two different steps)
  px(r, t) {
    const g = t / RD_STEP, i = Math.max(0, Math.min(r.n - 2, Math.floor(g))), f = Math.min(1, Math.max(0, g - i)) - .5, j = f < 0 ? i - 1 : i + 1, d = (k, o) => { const dx = r.px[k + 1] - r.px[k], dz = r.pz[k + 1] - r.pz[k], l = Math.hypot(dx, dz) || 1; o[0] = dx / l; o[1] = dz / l; return o; };
    const a = d(i, _pxA); let x = a[0], z = a[1]; if (j >= 0 && j <= r.n - 2) { const b = d(j, _pxB), w = Math.abs(f); x = x * (1 - w) + b[0] * w; z = z * (1 - w) + b[1] * w; }
    return Math.max(Math.abs(x), Math.abs(z)) / (Math.hypot(x, z) || 1);
  },
  // ---- the surface of a road cell: 0 asphalt, 1 a line, 2 the median, 3 bare earth, 4 grass between the ruts (Land.gen, after T.at) ----
  // m (Roads.px): the markings are drawn as lines of pixels. Measured across the road in rows of cells (u = l / m, one row
  // of cells is one unit of u whatever the direction), each line is a half-open band of a whole number of rows, so every row along the road
  // holds the same number of line cells: a line on a bend steps evenly, one cell wide, where bands of cells by the true distance were one
  // cell in some rows and two in others, and the median 9 cells in one row and 11 in the next (a ragged edge, 2026-12-02)
  surf(cls, l, t, x, z, m) {
    const C = RD_CLS[cls], a = Math.abs(l);
    if (m && cls !== 5 && cls !== 1) {
      const u = l / m, W = C.w, E = (W - 1.2) / m, ed = u >= E - 1 && u < E || u >= -E && u < 1 - E;
      if (ed) return 1;                                                    // the edge lines: one row each
      if (C.ramp) return 0;
      if (C.md) {
        const M = Math.max(1, Math.round(2 * C.md / m)) / 2; if (u >= -M && u < M) return 2;   // the median: the same whole number of rows all along
        if (u >= M && u < M + 1 || u >= -M - 1 && u < -M) return 1;                           // the lines along it
        const ln = (W - 2.6 - C.md - 1.4) / C.ln; for (let k = 1; k < C.ln; k++) { const p = (C.md + 1.4 + k * ln) / m; if ((u >= p - .5 && u < p + .5 || u >= -p - .5 && u < .5 - p) && t % 20 < 9) return 1; }   // the lane lines, dashed
        return 0;
      }
      return u >= -1 && u < 1 && t % 20 < 10 ? 1 : 0;                       // the dashed centre line: two rows
    }
    if (cls === 5) return a < (C.w >= 6 ? 2 : 1.3) || hash2(x, z, 6) < .45 ? 3 : 4;   // (a wider worn strip down the middle, ruts under the wheels of the grown cars)
    if (cls === 1) return (C.w >= 15 ? a > 2.6 && a < 5.4 : a > 1 && a < 3.4) || hash2(x, z, 5) < .35 ? 3 : 4;
    if (a > C.w - 2.6 && a <= C.w - 1.2) return 1;                         // the edge lines
    if (C.ramp) return 0;                                                  // a ramp: one lane, no centre line
    if (C.md) { if (a < C.md) return 2; if (a < C.md + 1.4) return 1;      // the median and the lines along it
      const ln = (C.w - 2.6 - C.md - 1.4) / C.ln, f = (a - C.md - 1.4) / ln, k = Math.round(f); return k > 0 && k < C.ln && Math.abs(f - k) * ln < .75 && t % 20 < 9 ? 1 : 0; }
    return a < .9 && t % 20 < 10 ? 1 : 0;                                  // the dashed centre line
  },
  // ---- footpaths: the ways people walk where no road takes them, between neighbouring settlements, up to a hill top
  // and down to the water near a settlement. Each is the cheapest way for a walker on a grid of RD_PG cells, priced by Tobler's
  // hiking function (time grows as e^(3.5 · slope)), so it winds around the steep parts, wades no water and otherwise goes
  // nearly straight; a deterministic grain on the grid makes it meander a little, the way trodden paths do. ----
  foot(T, N, gx, gz) {
    const M = N.ft || (N.ft = new Map()), k = this.key(gx, gz); let L = M.get(k); if (L) return L;
    L = []; M.set(k, L);
    if (Settle.kmax(T, gx, gz) < 0) return L; const a = Settle.cell(T, gx, gz).s; if (!a) return L;
    const near = new Set(); for (const e of this.own(T, N, gx, gz)) near.add(e.b);
    const add = (key, x, z, b, why) => { const m = Math.max(160, Math.hypot(x - a.x, z - a.z) * .3) + 20; L.push({ key, a, b, x, z, why, r: null, x0: Math.min(a.x, x) - m, x1: Math.max(a.x, x) + m, z0: Math.min(a.z, z) - m, z1: Math.max(a.z, z) + m }); };
    // to the neighbours in the next cells that no road joins
    for (let dz = 0; dz <= 1; dz++) for (let dx = dz ? -1 : 1; dx <= 1; dx++) {
      if (Settle.kmax(T, gx + dx, gz + dz) < 0) continue; const b = Settle.cell(T, gx + dx, gz + dz).s;
      if (!b || near.has(b) || Math.hypot(b.x - a.x, b.z - a.z) > ST_G * 1.7 || this.hits(a.x, a.z, b.x, b.z, N.hz)) continue;
      add('f' + k + ':' + this.key(gx + dx, gz + dz), b.x, b.z, b, 0);
    }
    // the hill top and the water within about 200 m (the coarse relief)
    const ix = Math.round(a.x / RD_LAT), iz = Math.round(a.z / RD_LAT); let th = a.y + 26, tx = 0, tz = 0, wd = 1e9, wx = 0, wz = 0;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const q = dx * dx + dz * dz; if (q < 2 || q > 10) continue; const v = this.latN(T, N, ix + dx, iz + dz), x = (ix + dx) * RD_LAT, z = (iz + dz) * RD_LAT;
      if (x > N.hz[0] - 60 && x < N.hz[2] + 60 && z > N.hz[1] - 60 && z < N.hz[3] + 60) continue;
      if (v[1] < -2) { if (q < wd) { wd = q; wx = x; wz = z; } } else if (v[0] > th && v[2] < .6) { th = v[0]; tx = x; tz = z; }
    }
    if (tx || tz) {   // the very top: the highest point around the lattice node
      let bh = -1e9, bx = tx, bz = tz; for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const x = tx + dx * 48, z = tz + dz * 48, h = T.natC(x, z); if (h > bh && h > WL + 2) { bh = h; bx = x; bz = z; } }
      if (!Settle.at(T, bx, bz)) add('v' + k, bx, bz, null, 1);
    }
    if (wd < 1e9) {   // the shore: walk from the water towards the settlement to the first dry ground
      const d = Math.hypot(a.x - wx, a.z - wz); let x = wx, z = wz;
      for (let t = 0; t < d - a.R; t += 16) { x = wx + (a.x - wx) * t / d; z = wz + (a.z - wz) * t / d; if (T.natC(x, z) > WL + 1) break; }
      if (Math.hypot(x - a.x, z - a.z) > a.R + 40 && !Settle.at(T, x, z)) add('w' + k, x, z, null, 2);
    }
    return L;
  },
  // the footpaths whose line may pass the rectangle, made when first needed
  feet(T, N, x0, z0, x1, z1, out) {
    const g0x = Math.floor(x0 / ST_G) - 2, g1x = Math.floor(x1 / ST_G) + 1, g0z = Math.floor(z0 / ST_G) - 2, g1z = Math.floor(z1 / ST_G) + 1;
    for (let gz = g0z; gz <= g1z; gz++) for (let gx = g0x; gx <= g1x; gx++) for (const f of this.foot(T, N, gx, gz)) {
      if (f.x0 > x1 || f.x1 < x0 || f.z0 > z1 || f.z1 < z0) continue;
      const r = f.r || (f.r = this.walk(T, N, f)); if (r && r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) out.push(r);
    }
    return out;
  },
  // the line of a footpath: A* over the grid (16 neighbours), then rounded and given a slight sway
  walk(T, N, f) {
    const G = RD_PG, a = f.a, ax = a.x, az = a.z, bx = f.x, bz = f.z, m = Math.max(160, Math.hypot(bx - ax, bz - az) * .3), hz = N.hz;
    const X0 = Math.floor((Math.min(ax, bx) - m) / G), Z0 = Math.floor((Math.min(az, bz) - m) / G), W = Math.ceil((Math.max(ax, bx) + m) / G) - X0 + 1, H = Math.ceil((Math.max(az, bz) + m) / G) - Z0 + 1, n = W * H;
    const ap = Air.ok(T); let A = null; const hh = new Float32Array(n).fill(NaN), g = new Float32Array(n).fill(1e30), from = new Int32Array(n).fill(-1), shut = new Uint8Array(n);
    const oth = (x, z) => { const o = Settle.at(T, x, z); return !!o && o !== a && o !== f.b && Math.hypot(x - o.x, z - o.z) < o.R + 30; };   // round the settlements it does not go to
    // and round the islands of the roundabouts: a footpath across one was cut by it (Span.apply: no way over an island)
    const IL = []; for (const j of Xing.near4(T, N, Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m)) for (const s of j.isl) IL.push(s);
    const isl = (x, z) => { for (const s of IL) if (Math.hypot(x - s.x, z - s.z) < s.rr + G / 2) return true; return false; };
    const ht = q => { let v = hh[q]; if (v !== v) { const x = (X0 + q % W) * G, z = (Z0 + (q / W | 0)) * G, h = T.natC(x, z); v = hh[q] = h < WL - 1 ? -1e4 : x > hz[0] && x < hz[2] && z > hz[1] && z < hz[3] || ap && (A = Air.at(T, x, z)) && Air.inside(A, x, z, 8) || oth(x, z) || IL.length && isl(x, z) ? -2e4 : h; } return v; };
    const gr = q => .82 + .36 * hash2(X0 + q % W, Z0 + (q / W | 0), 77);   // the grain: some ground is easier to walk
    const s = Math.round(az / G - Z0) * W + Math.round(ax / G - X0), e = Math.round(bz / G - Z0) * W + Math.round(bx / G - X0), ex = e % W, ez = e / W | 0;
    const D = [1, 0, -1, 0, 0, 1, 0, -1, 1, 1, 1, -1, -1, 1, -1, -1, 2, 1, 2, -1, -2, 1, -2, -1, 1, 2, 1, -2, -1, 2, -1, -2];
    const hp = [], hk = [], push = (q, k) => { let i = hp.length; hp.push(q); hk.push(k); while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hp[i] = hp[p]; hk[i] = hk[p]; i = p; } hp[i] = q; hk[i] = k; };
    const pop = () => { const q = hp[0], lq = hp.pop(), lk = hk.pop(); if (hp.length) { let i = 0; const L = hp.length; for (;;) { let c = 2 * i + 1; if (c >= L) break; if (c + 1 < L && hk[c + 1] < hk[c]) c++; if (hk[c] >= lk) break; hp[i] = hp[c]; hk[i] = hk[c]; i = c; } hp[i] = lq; hk[i] = lk; } return q; };
    const est = q => Math.hypot(q % W - ex, (q / W | 0) - ez) * G * .82;
    g[s] = 0; push(s, est(s)); let it = 0;
    while (hp.length && it++ < 20000) {
      const q = pop(); if (shut[q]) continue; shut[q] = 1; if (q === e) break;
      const qx = q % W, qz = q / W | 0, h0 = ht(q), r0 = gr(q);
      for (let j = 0; j < 32; j += 2) {
        const x = qx + D[j], z = qz + D[j + 1]; if (x < 0 || z < 0 || x >= W || z >= H) continue; const o = z * W + x; if (shut[o]) continue;
        const h1 = ht(o), L = Math.hypot(D[j], D[j + 1]) * G;
        let c = L * (r0 + gr(o)) / 2;
        if (h1 < -1.5e4 || h0 < -1.5e4) c *= 40; else if (h1 < -5e3 || h0 < -5e3) c *= 25; else c *= Math.exp(3.5 * Math.abs(h1 - h0) / L);
        if (g[q] + c < g[o]) { g[o] = g[q] + c; from[o] = q; push(o, g[o] + est(o)); }
      }
    }
    if (from[e] < 0) return null;
    const P = []; for (let q = e; q >= 0; q = from[q]) P.push(q); P.reverse();
    let V = [ax, az]; for (let i = 1; i + 1 < P.length; i++) V.push((X0 + P[i] % W) * G, (Z0 + (P[i] / W | 0)) * G); V.push(bx, bz);
    V = this.smooth(V); V = this.clip(V, a, 0); if (f.b) V = this.clip(V, f.b, 1);
    const r = this.mk(f.key, 5, V, a, f.b), px = r.px, pz = r.pz, nn = r.n;
    for (let i = 1; i + 1 < nn; i++) {   // the sway: up to 3 cells to the side, fading at the ends
      const dx = px[i + 1] - px[i - 1], dz = pz[i + 1] - pz[i - 1], l = Math.hypot(dx, dz) || 1, w = 3 * Math.min(1, i / 5, (nn - 1 - i) / 5) * (vnoise(i * RD_STEP / 70, f.why * 31 + a.gx, 91 + a.gz) * 2 - 1);
      px[i] += -dz / l * w; pz[i] += dx / l * w;
    }
    r.foot = f.why; return r;
  },
  // footpaths keep the land: heights only where they cross water (a plank bridge)
  fprof(T, r) { return Span.fprof(T, r); },
  // ---- questions from outside ----
  // the roads that end in the settlement s: [{ r, end (0: the road starts here, 1: it ends here), x, z (where it meets the edge), cls }]
  into(T, s) {
    if (!this.ok(T)) return [];
    const N = T._rn || this.init(T), k = this.key(s.gx, s.gz); let L = N.inc.get(k); if (L) return L;
    const q0 = T.q, w0 = WL; T.q = 0; L = [];
    if (!(T.hole || T._fastHz)) {
      for (const e of this.ends(T, N, s)) { const r = this.edge(T, N, e), end = e.a === s ? 0 : 1, j = end ? r.n - 1 : 0; if (r.fk && r.fk[end]) continue; L.push({ r, end, x: r.px[j], z: r.pz[j], cls: r.cls }); }
    }
    for (const r of this.spurs(T, N)) if (r.b === s) L.push({ r, end: 1, x: r.px[r.n - 1], z: r.pz[r.n - 1], cls: r.cls });
    if (!(T.hole || T._fastHz)) {
      { const m = s.R + 40; for (const r of Air.roads(T, s.x - m, s.z - m, s.x + m, s.z + m, [])) if (r.a === s) L.push({ r, end: 0, x: r.px[0], z: r.pz[0], cls: r.cls }); }
      for (const r of Rail.roads(T, s.x - s.R - 40, s.z - s.R - 40, s.x + s.R + 40, s.z + s.R + 40, [])) if (r.a === s) L.push({ r, end: 0, x: r.px[0], z: r.pz[0], cls: r.cls });
    }
    T.q = q0; WL = w0; if (Rail.mk || T.hole || T._fastHz) return L;
    N.inc.set(k, L); return L;
  },
  // the footpaths that end in the settlement s: [{ r, x, z }] (where the line stops inside it; Settle.plan runs it on to a street)
  feetInto(T, s) {
    if (!this.ok(T) || T.hole || T._fastHz) return [];
    const N = T._rn || this.init(T), k = this.key(s.gx, s.gz);
    if (N.ftInto && N.ftInto.has(k)) return N.ftInto.get(k);
    const q0 = T.q, w0 = WL, L = []; T.q = 0;
    for (let gz = s.gz - 1; gz <= s.gz; gz++) for (let gx = s.gx - 1; gx <= s.gx + 1; gx++) for (const f of this.foot(T, N, gx, gz)) {
      if (f.a !== s && f.b !== s || f.no) continue; const r = f.r || (f.r = this.walk(T, N, f)); if (!r) { f.no = 1; continue; }
      const j = f.a === s ? 0 : r.n - 1; L.push({ r, x: r.px[j], z: r.pz[j] });
    }
    T.q = q0; WL = w0;
    (N.ftInto || (N.ftInto = new Map())).set(k, L);
    return L;
  },
  // the corridors of the network across a town's plan square (S × S cells from ox, oz): every cell within reach of a road, a ramp
  // or a footpath that Terr.at would flag (T.rd) is set to v where the plan left it empty, so no lot is put over a road.
  // (a generator: a step of the plan ends after every settlement cell the square touches and every 32 pieces of road, with the scale of
  // the terrain and the water level put back for whoever runs between the steps, Settle.step)
  *keepG(T, m, S, ox, oz, v) {
    const N = T._rn || this.init(T), seen = new Map(); let q0 = T.q, w0 = WL, ns = 0; T.q = 0;
    // one piece of a road (a plain function: a loop in the body of a generator is not compiled as well)
    const seg = (r, i) => {
      const w = (r.wd ? r.wd[i] : RD_CLS[r.cls].w) + (r.cls === 5 ? 1.5 : 3), ax = r.px[i] - ox, az = r.pz[i] - oz, dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], ll = dx * dx + dz * dz || 1;
      const x0 = Math.max(0, Math.floor(Math.min(ax, ax + dx) - w)), x1 = Math.min(S - 1, Math.ceil(Math.max(ax, ax + dx) + w)), z0 = Math.max(0, Math.floor(Math.min(az, az + dz) - w)), z1 = Math.min(S - 1, Math.ceil(Math.max(az, az + dz) + w));
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const k = z * S + x; if (m[k]) continue; const t = clamp(((x - ax) * dx + (z - az) * dz) / ll, 0, 1);
        if (Math.hypot(x - ax - dx * t, z - az - dz * t) <= (r.ws && r.ws[i] ? Rail.wAt(r, i, x + ox, z + oz) + 3 : w)) m[k] = v;   // (a station hall: its own side only)
      }
    };
    for (let gz = Math.floor(oz / ST_G); gz <= Math.floor((oz + S - 1) / ST_G); gz++) for (let gx = Math.floor(ox / ST_G); gx <= Math.floor((ox + S - 1) / ST_G); gx++) {
      const c = this.cell(T, N, gx, gz), X0 = gx * ST_G, Z0 = gz * ST_G;
      for (let b = 0; b < c.bk.length; b++) {
        const bk = c.bk[b]; if (!bk) continue; const bx = X0 + (b % RD_NB) * RD_BK, bz = Z0 + Math.floor(b / RD_NB) * RD_BK;
        if (bx > ox + S || bx + RD_BK < ox || bz > oz + S || bz + RD_BK < oz) continue;
        for (let q = 0; q < bk.length; q += 2) {
          const r = bk[q], i = bk[q + 1]; let u = seen.get(r); if (!u) seen.set(r, u = new Uint8Array(r.n)); if (u[i]) continue; u[i] = 1;
          seg(r, i);
          if ((++ns & 31) === 0) { T.q = q0; WL = w0; yield 'roads kept'; q0 = T.q; w0 = WL; T.q = 0; }
        }
      }
      T.q = q0; WL = w0; yield 'roads kept'; q0 = T.q; w0 = WL; T.q = 0;
    }
    T.q = q0; WL = w0;
  },
  // ---- the network as a graph, for the navigator (73_navi.js) ----
  // Nodes: 's' + cell key: a settlement (everything that ends there meets in its middle) · 'h-1', 'h1': the two ends of the home street ·
  // 'hk': its junction with the road to town · 'p' + key: the far end of a footpath to a hill top or the water (walkers only).
  // An arc is { to, len, e (an edge of own(), its line is made when it is drawn), f (a footpath between two settlements), r (a road with a line), rev }.
  // foot: the graph of a walker: footpaths too, and the big roads are no faster than the small ones.
  node(T, id) { if (id[0] === 'p') { const r = T._rn && T._rn.pn.get(id); return r ? [r.px[r.n - 1], r.pz[r.n - 1]] : null; } if (id[0] === 's') { const k = +id.slice(1), s = Settle.cell(T, Math.floor(k / 65536) - 32768, k % 65536 - 32768).s; return s ? [s.x, s.z] : null; } const z = (ROAD.z0 + ROAD.z1) / 2; return id === 'hk' ? [T.link.x, z] : [id === 'h1' ? T.rdx1 : T.rdx0, z]; },
  // the home street and the road to town as roads of the graph (lines without heights)
  local(T, N) {
    if (N.loc) return N.loc; const L = N.loc = [], z = (ROAD.z0 + ROAD.z1) / 2, k = T.link; if (T.rdx0 > T.rdx1 || T.rdx0 < -1e8 || T.rdx1 > 1e8) return L;
    const mk = (key, V, na, nb, cls) => { const r = this.mk(key, cls, V, null, null); r.na = na; r.nb = nb; r.loc = 1; L.push(r); };
    const kx = k && k.x > T.rdx0 + 20 && k.x < T.rdx1 - 20 ? k.x : null, cls = T.trk(T.lx / 2) ? 1 : T.hw ? 3 : 2;
    if (kx != null) { mk('hsa', [T.rdx0, z, kx, z], 'h-1', 'hk', cls); mk('hsb', [kx, z, T.rdx1, z], 'hk', 'h1', cls); mk('hl', this.clip([kx, z, kx, k.z1 + 16, k.s.x, k.s.z], k.s, 1), 'hk', 's' + this.key(k.s.gx, k.s.gz), 2); }   // ends at the edge of the town: its streets go on (73_navi.js)
    else mk('hs', [T.rdx0, z, T.rdx1, z], 'h-1', 'h1', cls);
    this.spurs(T, N);
    return L;
  },
  arcs(T, id, foot) {
    const N = T._rn || this.init(T), q0 = T.q, w0 = WL, out = []; T.q = 0;
    const W = foot ? [1, 1, 1.15, 1.3, .95] : [1.25, 1, .85, .8], loc = this.local(T, N).concat(this.spurs(T, N));
    for (const r of loc) { if (r.na === id) out.push({ to: r.nb, len: r.len * W[r.cls - 1], r, rev: 0 }); else if (r.nb === id) out.push({ to: r.na, len: r.len * W[r.cls - 1], r, rev: 1 }); }
    if (id[0] === 'p') { const r = N.pn.get(id); if (r) out.push({ to: r.na, len: r.len * W[4], r, rev: 1 }); }
    if (id[0] === 's') { const k = +id.slice(1), gx = Math.floor(k / 65536) - 32768, gz = k % 65536 - 32768, s = Settle.cell(T, gx, gz).s;
      if (s) for (const e of this.ends(T, N, s)) { const o = e.a === s ? e.b : e.a; out.push({ to: 's' + this.key(o.gx, o.gz), len: (e.r ? e.r.len + e.a.R + e.b.R : (e.dv || e.d) * 1.08) * W[e.cls - 1], e, rev: e.a === s ? 0 : 1 }); }
      // a walker also takes the footpaths to the neighbours no road joins (they belong to the cell of their first end, the second is in the next row or to the right)
      if (s && foot) for (let cz = gz - 1; cz <= gz; cz++) for (let cx = gx - 1; cx <= gx + 1; cx++) for (const f of this.foot(T, N, cx, cz)) if (f.b && (f.a === s || f.b === s) && !f.no) { const o = f.a === s ? f.b : f.a; out.push({ to: 's' + this.key(o.gx, o.gz), len: (f.r ? f.r.len + o.R + s.R : Math.hypot(o.x - s.x, o.z - s.z) * 1.12) * W[4], f, rev: f.a === s ? 0 : 1 }); }
      // a footpath to a hill top or the water that was snapped to: its far end
      if (s && foot) for (const r of N.pn.values()) if (r.na === id) out.push({ to: r.nb, len: r.len * W[4], r, rev: 0 }); }
    T.q = q0; WL = w0; return out;
  },
  // What a road is in the graph is part of the road: its two nodes (na, nb) follow from what it is made of, by this one rule, and a road
  // made with no settlement at its first end is named where it is made (spurs, local). A copy of a road (a cell from a worker, take)
  // then carries the same nodes or gets them here by the same rule; nobody writes them onto "the" object of a road from outside: there
  // may be two objects of one key (same). False: the road is no arc of the graph (a ramp of a junction, a plan of a footpath).
  nodes(r) {
    if (r.na) return true;
    if (r.home) r.na = 'h' + r.home; else if (r.a && r.a.gx !== undefined) r.na = 's' + this.key(r.a.gx, r.a.gz); else return false;
    r.nb = r.b ? 's' + this.key(r.b.gx, r.b.gz) : 'p' + r.key; return true;
  },
  // the point of a road nearest to (x, z) within reach: { r, i (the point number, fractional), x, z, d } or null. The roads get their graph ends (na, nb).
  snap(T, x, z, reach, foot) {
    if (!this.ok(T)) return null; const N = T._rn || this.init(T); let best = null, bd = reach;
    const L = this.list(T, x - reach, z - reach, x + reach, z + reach, 0).concat(this.local(T, N)); if (foot) for (const r of this.paths(T, x - reach, z - reach, x + reach, z + reach)) L.push(r);
    for (const r of L) {
      if (r.ring || !this.nodes(r)) continue;
      if (x < r.x0 - bd || x > r.x1 + bd || z < r.z0 - bd || z > r.z1 + bd) continue;
      for (let i = 0; i + 1 < r.n; i++) { const ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < bd) { bd = d; best = { r, i: i + t, x: ax + dx * t, z: az + dz * t, d }; } }
    }
    if (best && best.r.nb[0] === 'p') N.pn.set(best.r.nb, best.r);   // a dead end of the graph from now on
    return best;
  },
  // the line of an arc (made now if it was only an edge so far)
  line(T, arc) { if (arc.r) return arc.r; const N = T._rn, q0 = T.q, w0 = WL; T.q = 0; const f = arc.f, r = f ? f.r || (f.no ? null : (f.r = this.walk(T, N, f)) || (f.no = 1, null)) : this.edge(T, N, arc.e); T.q = q0; WL = w0; return r; },
  // every road that touches the rectangle, with heights when hy is asked (the maps, the navigator, the traffic)
  // the plans of the footpaths that may pass the rectangle: where each goes from and to, as a way of one straight piece (cls 5). What
  // a layer before the ways may ask (a port, 38_port.js): no line is laid for it, so nothing of the junctions or the heights is read
  trails(T, x0, z0, x1, z1) {
    if (!this.ok(T)) return []; const N = T._rn || this.init(T), out = [];
    const g0x = Math.floor(x0 / ST_G) - 2, g1x = Math.floor(x1 / ST_G) + 1, g0z = Math.floor(z0 / ST_G) - 2, g1z = Math.floor(z1 / ST_G) + 1;
    for (let gz = g0z; gz <= g1z; gz++) for (let gx = g0x; gx <= g1x; gx++) for (const f of this.foot(T, N, gx, gz)) {
      if (f.x0 > x1 || f.x1 < x0 || f.z0 > z1 || f.z1 < z0) continue;
      out.push(f.tr || (f.tr = { cls: 5, n: 2, px: [f.a.x, f.x], pz: [f.a.z, f.z], key: f.key }));
    }
    return out;
  },
  // the footpaths that touch the rectangle (the big map)
  paths(T, x0, z0, x1, z1) {
    if (!this.ok(T)) return [];
    const N = T._rn || this.init(T);
    if (this.hasCells(T, N, x0, z0, x1, z1)) {
      const out = [], seen = new Set();
      for (let gz = Math.floor(z0 / ST_G); gz <= Math.floor(z1 / ST_G); gz++) {
        for (let gx = Math.floor(x0 / ST_G); gx <= Math.floor(x1 / ST_G); gx++) {
          const c = N.cells.get(this.key(gx, gz)); if (!c) continue;
          for (const r of c.roads) if (r && r.cls === 5 && !r.stub && !seen.has(r.key) && r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) { seen.add(r.key); out.push(r); }
        }
      }
      return out;
    }
    const q0 = T.q, w0 = WL; T.q = 0; const L = this.feet(T, N, x0, z0, x1, z1, []); T.q = q0; WL = w0; return L;
  },
  // the heights of one road (its profile is the dear part of a road: some 10 to 20 ms; the cars far away ask a worker for it, 74_town_far.js)
  hy(T, r) { if (r.hy) return r.hy; const N = T._rn || this.init(T), q0 = T.q, w0 = WL; T.q = 0; this.prof(T, N, r); T.q = q0; WL = w0; return r.hy; },
  list(T, x0, z0, x1, z1, hy) {
    if (!this.ok(T)) return [];
    const N = T._rn || this.init(T);
    if (this.hasCells(T, N, x0, z0, x1, z1)) {
      const out = [], seen = new Set();
      for (let gz = Math.floor(z0 / ST_G); gz <= Math.floor(z1 / ST_G); gz++) {
        for (let gx = Math.floor(x0 / ST_G); gx <= Math.floor(x1 / ST_G); gx++) {
          const c = N.cells.get(this.key(gx, gz)); if (!c) continue;
          const lim = c.nc != null ? c.nc : c.roads.length;
          for (let i = 0; i < lim; i++) {
            const r = c.roads[i];
            if (!r || r.rail || r.cls === 5 || r.stub || seen.has(r.key)) continue;
            if (r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) { seen.add(r.key); out.push(r); }
          }
        }
      }
      if (hy) { const q0 = T.q, w0 = WL; T.q = 0; for (const r of out) if (!r.hy) this.prof(T, N, r); T.q = q0; WL = w0; }
      return out;
    }
    const q0 = T.q, w0 = WL; T.q = 0;
    const L = this.cand(T, N, x0, z0, x1, z1, []); if (hy) for (const r of L) this.prof(T, N, r);
    T.q = q0; WL = w0; return L;
  },
  // Level D ('dist', 1.28 km): H_D (10 m lattice) + district road/rail polylines, profiles, Span bridges, Xing junctions, tunnels & lava beds
  mkDist(T, dx, dz, x0, z0, s) {
    Lv.get(T, 'macro', Lv.idx('macro', x0), Lv.idx('macro', z0));
    Lv.get(T, 'region', Lv.idx('region', x0), Lv.idx('region', z0));
    const G = 50, N0 = (s / G) | 0, W = N0 + 1, hd = new Float32Array(W * W);
    let maxM = 0, maxDs = 0;
    T.withProbe(G, 1, () => {
      for (let v = 0; v < W; v++) {
        const pz = z0 + v * G;
        for (let u = 0; u < W; u++) {
          hd[v * W + u] = T.natC(x0 + u * G, pz);
          if (T.m > maxM) maxM = T.m; if (T.ds > maxDs) maxDs = T.ds;
        }
      }
    });
    const epsD = Math.ceil(10 + 8 * maxDs + 65 * Math.pow(maxM, 1.2) + 24);
    const lMeta = [], pts = [], spans = [], xings = [], tuns = [], pad = 320;
    if (this.ok(T)) T.withProbe(0, 0, () => {
      const N = T._rn || this.init(T), roads = this.cand(T, N, x0, z0, x0 + s, z0 + s, []);
      if (typeof Rail !== 'undefined' && Rail.ok(T)) Rail.cand(T, x0, z0, x0 + s, z0 + s, roads);
      const juncs = Xing.near4(T, N, x0, z0, x0 + s, z0 + s);
      for (const j of juncs) for (const r of Xing.ramps(T, N, j)) {
        if (r.x0 <= x0 + s && r.x1 >= x0 && r.z0 <= z0 + s && r.z1 >= z0) roads.push(r);
      }
      for (const r of roads) this.prof(T, N, r);
      for (const r of roads) {
        const kind = r.rail ? 1 : r.cls === 5 ? 2 : r.cls === 6 ? 3 : 0;
        const pOff = (pts.length / 5) | 0; let pCnt = 0;
        for (let i = 0; i < r.n; i++) {
          const px = r.px[i], pz = r.pz[i];
          if (px < x0 - pad || px > x0 + s + pad || pz < z0 - pad || pz > z0 + s + pad) continue;
          const hy = r.hy ? r.hy[i] : 0, wd = r.wd ? r.wd[i] : r.w;
          const fl = (r.br && r.br[i] ? 1 : 0) | ((r.tn && r.tn[i]) || (r.rtun && r.rtun[i]) ? 2 : 0);
          pts.push(px, hy, pz, wd, fl); pCnt++;
        }
        if (pCnt) lMeta.push(kind, r.cls, pOff, pCnt, r.closed ? 1 : 0);
        if (r.sp) for (const sp of r.sp) {
          const mx = r.px[(sp.i0 + sp.i1) >> 1], mz = r.pz[(sp.i0 + sp.i1) >> 1];
          if (mx >= x0 && mx < x0 + s && mz >= z0 && mz < z0 + s) {
            spans.push(sp.ty | 0, r.cls, r.px[sp.i0], r.pz[sp.i0], r.px[sp.i1], r.pz[sp.i1], r.hy[sp.i0], r.hy[sp.i1]);
          }
        }
        const tnA = r.tn || r.rtun;
        if (tnA) for (let i = 0; i < r.n;) {
          if (!tnA[i]) { i++; continue; }
          const i0 = i; while (i + 1 < r.n && tnA[i + 1]) i++;
          const mx = r.px[(i0 + i) >> 1], mz = r.pz[(i0 + i) >> 1];
          if (mx >= x0 && mx < x0 + s && mz >= z0 && mz < z0 + s) {
            tuns.push(r.cls, r.px[i0], r.pz[i0], r.px[i], r.pz[i], r.hy ? r.hy[i0] : 0, r.hy ? r.hy[i] : 0);
          }
          i++;
        }
      }
      for (const j of juncs) {
        if (j.x >= x0 && j.x < x0 + s && j.z >= z0 && j.z < z0 + s) {
          xings.push(j.ty | 0, j.x, j.z, j.y || 0, j.A ? j.A.cls : 0, j.B ? j.B.cls : 0);
        }
      }
    });
    const lava = T.lavaDist ? T.lavaDist(x0, z0, x0 + s, z0 + s) : new Float32Array(0);
    const lineMeta = new Int32Array(lMeta), ptArr = new Float32Array(pts), spArr = new Float32Array(spans);
    const xgArr = new Float32Array(xings), tnArr = new Float32Array(tuns);
    const meta = Float32Array.from([dx, dz, x0, z0, s, epsD, (lineMeta.length / 5) | 0, 0]);
    return { dx, dz, x0, z0, s, epsD, meta, hd, lineMeta, pts: ptArr, spans: spArr, xings: xgArr, tuns: tnArr, lava };
  },
  packDist(r) { return Lv.pack(1, [r.meta, r.hd, r.lineMeta, r.pts, r.spans, r.xings, r.tuns, r.lava]); },
  unpackDist(buf) {
    const u = Lv.unpack(buf); if (!u || u.secs.length < 8) return null;
    const [meta, hd, lineMeta, pts, spans, xings, tuns, lava] = u.secs;
    return { dx: meta[0] | 0, dz: meta[1] | 0, x0: meta[2], z0: meta[3], s: meta[4], epsD: meta[5], meta, hd, lineMeta, pts, spans, xings, tuns, lava };
  },
};
Object.assign(Terr.prototype, {
  distChunk(x, z) { return Lv.get(this, 'dist', Lv.idx('dist', x), Lv.idx('dist', z)); },
  hD(x, z) {
    const D = this.distChunk(x, z), G = 50, W = ((D.s / G) | 0) + 1;
    const fx = clamp((x - D.x0) / G, 0, W - 1.0001), fz = clamp((z - D.z0) / G, 0, W - 1.0001);
    const u = fx | 0, v = fz | 0, tx = fx - u, tz = fz - v, k = v * W + u, hd = D.hd;
    return (hd[k] * (1 - tx) + hd[k + 1] * tx) * (1 - tz) + (hd[k + W] * (1 - tx) + hd[k + W + 1] * tx) * tz;
  },
  epsD(x, z) { return this.distChunk(x, z).epsD; },
});
Lv.def('dist', {
  lv: 'D',
  reads: { region: 4 * LV_G, macro: 0 },
  pack: r => Roads.packDist(r),
  unpack: b => Roads.unpackDist(b),
  make: (T, i, j, x0, z0, s) => Roads.mkDist(T, i, j, x0, z0, s),
});

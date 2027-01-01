// ---------- HNav: unified 3-tier multi-modal portal navigation graph & off-frame worker router ----------
// Replaces disconnected road/street/footpath/lot pathfinders with one compact TypedArray CSR portal graph derived from Lv records:
//  - Tier 0 (MACRO, from Lv R/D): inter-city roads, junctions, rail lines, sea lanes, airways, and transfer hubs;
//  - Tier 1 (BLOCK, from Lv B + Lv.edge): street lanes, sidewalks, crosswalks, bikeways, plazas, parking & border ports;
//  - Tier 2 (MICRO, from Lv L + VoxTree): doors, interior rooms, yard gates, and brick-version-invalidated local clearance edges.
// Executes A* queries inside LodPool workers (0 ms main-thread stall) and synchronously in workers / deterministic schedule plans.
const HNAV_MODE = { FOOT: 1, BIKE: 2, WHEELS: 4, BUS: 8, RAIL: 16, HULL: 32, WING: 64, ALL: 127 };
const HNAV_TIER = { MACRO: 0, BLOCK: 1, MICRO: 2 };
const HNAV_FLAG = { PORTAL: 1, TRANSFER: 2, BRIDGE: 4, TUNNEL: 8, CROSSWALK: 16, DYNAMIC: 32 };

const HNav = {
  _seq: 1,
  _wait: new Map(), // reqId -> resolve
  _cache: new WeakMap(), // Terr -> HNavGraph

  // Mutable builder that compiles nodes and directed/bidirectional edges into a flat TypedArray CSR graph
  builder(capN = 256, capE = 1024) {
    let nN = 0, nE = 0;
    let nx = new Float32Array(capN), ny = new Float32Array(capN), nz = new Float32Array(capN);
    let nMode = new Uint8Array(capN), nTier = new Uint8Array(capN), head = new Int32Array(capN).fill(-1);
    let eFrom = new Int32Array(capE), eTo = new Int32Array(capE), eNext = new Int32Array(capE).fill(-1);
    let eCost = new Float32Array(capE), eMode = new Uint8Array(capE), eFlag = new Uint8Array(capE);
    const keyMap = new Map();

    const growN = () => {
      capN <<= 1;
      const gx = new Float32Array(capN); gx.set(nx); nx = gx;
      const gy = new Float32Array(capN); gy.set(ny); ny = gy;
      const gz = new Float32Array(capN); gz.set(nz); nz = gz;
      const gm = new Uint8Array(capN); gm.set(nMode); nMode = gm;
      const gt = new Uint8Array(capN); gt.set(nTier); nTier = gt;
      const gh = new Int32Array(capN).fill(-1); gh.set(head); head = gh;
    };
    const growE = () => {
      capE <<= 1;
      const gf = new Int32Array(capE); gf.set(eFrom); eFrom = gf;
      const gt = new Int32Array(capE); gt.set(eTo); eTo = gt;
      const gn = new Int32Array(capE).fill(-1); gn.set(eNext); eNext = gn;
      const gc = new Float32Array(capE); gc.set(eCost); eCost = gc;
      const gm = new Uint8Array(capE); gm.set(eMode); eMode = gm;
      const gfl = new Uint8Array(capE); gfl.set(eFlag); eFlag = gfl;
    };

    return {
      get nodeCount() { return nN; },
      get edgeCount() { return nE; },
      nodeAt(weldKey) { const v = keyMap.get(weldKey); return v === undefined ? -1 : v; },
      addNode(x, y, z, mode = HNAV_MODE.ALL, tier = HNAV_TIER.BLOCK, weldKey = null) {
        if (weldKey != null) {
          const ex = keyMap.get(weldKey);
          if (ex !== undefined) { nMode[ex] |= mode; if (tier < nTier[ex]) nTier[ex] = tier; return ex; }
        }
        if (nN >= capN) growN();
        const id = nN++;
        nx[id] = x; ny[id] = y; nz[id] = z; nMode[id] = mode; nTier[id] = tier; head[id] = -1;
        if (weldKey != null) keyMap.set(weldKey, id);
        return id;
      },
      addEdge(u, v, cost, mode = HNAV_MODE.ALL, flags = 0, bidir = false) {
        if (u === v || u < 0 || v < 0) return -1;
        if (nE >= capE) growE();
        const e = nE++;
        eFrom[e] = u; eTo[e] = v; eNext[e] = head[u]; head[u] = e;
        eCost[e] = cost > 0 ? cost : Math.max(0.2, Math.hypot(nx[v] - nx[u], nz[v] - nz[u]));
        eMode[e] = mode; eFlag[e] = flags;
        nMode[u] |= mode; nMode[v] |= mode;
        if (bidir) {
          if (nE >= capE) growE();
          const e2 = nE++;
          eFrom[e2] = v; eTo[e2] = u; eNext[e2] = head[v]; head[v] = e2;
          eCost[e2] = eCost[e]; eMode[e2] = mode; eFlag[e2] = flags;
        }
        return e;
      },
      finish() {
        return {
          nN, nE,
          nx: nx.subarray(0, nN), ny: ny.subarray(0, nN), nz: nz.subarray(0, nN),
          nMode: nMode.subarray(0, nN), nTier: nTier.subarray(0, nN), head: head.subarray(0, nN),
          eFrom: eFrom.subarray(0, nE), eTo: eTo.subarray(0, nE), eNext: eNext.subarray(0, nE),
          eCost: eCost.subarray(0, nE), eMode: eMode.subarray(0, nE), eFlag: eFlag.subarray(0, nE),
          blocked: new Uint32Array((nE + 31) >>> 5),
        };
      },
    };
  },

  // Packs an HNavGraph into an immutable Lv ArrayBuffer (preserving dynamic blocked bitmask)
  packGraph(G) {
    return Lv.pack(1, [G.nx, G.ny, G.nz, G.nMode, G.nTier, G.head, G.eFrom, G.eTo, G.eNext, G.eCost, G.eMode, G.eFlag, G.blocked]);
  },

  unpackGraph(buf) {
    const r = Lv.unpack(buf); if (!r || r.secs.length < 12) return null;
    const s = r.secs, nN = s[0].length, nE = s[6].length, blk = new Uint32Array((nE + 31) >>> 5);
    if (s[12]) blk.set(s[12].subarray(0, blk.length));
    return {
      nN, nE, nx: s[0], ny: s[1], nz: s[2], nMode: s[3], nTier: s[4], head: s[5],
      eFrom: s[6], eTo: s[7], eNext: s[8], eCost: s[9], eMode: s[10], eFlag: s[11], blocked: blk,
    };
  },

  // Nearest node matching modeMask within maxDist
  nearest(G, x, z, modeMask = HNAV_MODE.ALL, maxDist = 1e9) {
    if (!G || !G.nN) return -1;
    let best = -1, bd2 = maxDist * maxDist;
    const nx = G.nx, nz = G.nz, nm = G.nMode;
    for (let i = 0; i < G.nN; i++) {
      if (!(nm[i] & modeMask)) continue;
      const dx = nx[i] - x, dz = nz[i] - z, d2 = dx * dx + dz * dz;
      if (d2 < bd2) { bd2 = d2; best = i; }
    }
    return best;
  },

  // Exact 2D segment vs AABB [x0, z0, x1, z1] overlap test (Liang-Barsky)
  segBox(ax, az, bx, bz, x0, z0, x1, z1) {
    let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
    const clip = (p, q) => {
      if (Math.abs(p) < 1e-9) return q >= 0;
      const r = q / p;
      if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
      else { if (r < t0) return false; if (r < t1) t1 = r; }
      return true;
    };
    return clip(-dx, ax - x0) && clip(dx, x1 - ax) && clip(-dz, az - z0) && clip(dz, z1 - az);
  },

  // Marks or clears dynamic blocked state on edges intersecting an edited box [x0, z0, x1, z1]
  invalidateBox(G, x0, z0, x1, z1, isBlockedFn = true) {
    if (!G || !G.nE) return 0;
    const lx0 = Math.min(x0, x1), lx1 = Math.max(x0, x1), lz0 = Math.min(z0, z1), lz1 = Math.max(z0, z1);
    let changed = 0;
    for (let e = 0; e < G.nE; e++) {
      const u = G.eFrom[e], v = G.eTo[e];
      const ax = Math.min(G.nx[u], G.nx[v]), bx = Math.max(G.nx[u], G.nx[v]);
      const az = Math.min(G.nz[u], G.nz[v]), bz = Math.max(G.nz[u], G.nz[v]);
      if (bx < lx0 || ax > lx1 || bz < lz0 || az > lz1) continue;
      if (!this.segBox(G.nx[u], G.nz[u], G.nx[v], G.nz[v], lx0, lz0, lx1, lz1)) continue;
      const blk = typeof isBlockedFn === 'function'
        ? !!isBlockedFn(G.nx[u], G.ny[u], G.nz[u], G.nx[v], G.ny[v], G.nz[v], G.eMode[e])
        : !!isBlockedFn;
      const w = e >>> 5, bit = 1 << (e & 31), was = (G.blocked[w] & bit) !== 0;
      if (blk !== was) { if (blk) G.blocked[w] |= bit; else G.blocked[w] &= ~bit; changed++; }
    }
    return changed;
  },

  // Relative travel-time impedance per cell by mode bit (0..6) when multi-modal routing is active
  modeWeight(mBit, multi) {
    if (!multi) return 1;
    return [1, 0.52, 0.28, 0.34, 0.14, 0.36, 0.07][mBit] || 1;
  },

  // Zero-GC binary min-heap A* multi-modal pathfinder over HNavGraph (exact mode-product state when multi-modal)
  solve(G, src, dst, modeMask = HNAV_MODE.WHEELS, maxVis = 65536, transferPenalty = 25) {
    if (!G || src < 0 || dst < 0 || src >= G.nN || dst >= G.nN) return null;
    if (src === dst) return { nodes: [src], pts: new Float32Array([G.nx[src], G.ny[src], G.nz[src]]), cost: 0, modes: [modeMask] };
    const multi = (modeMask & (modeMask - 1)) !== 0, slots = multi ? 8 : 1, N = G.nN * slots;
    if (!this._gScore || this._gScore.length < N) {
      const cap = Math.max(N, 8192);
      this._gScore = new Float32Array(cap); this._parent = new Int32Array(cap);
      this._pEdge = new Int32Array(cap); this._seen = new Uint32Array(cap);
      this._heapN = new Int32Array(cap * 2); this._heapF = new Float32Array(cap * 2);
    }
    const gScore = this._gScore, parent = this._parent, pEdge = this._pEdge, seen = this._seen;
    const heapN = this._heapN, heapF = this._heapF;
    const stamp = (this._stamp = ((this._stamp || 0) + 1) >>> 0) || 1;

    let minW = 1;
    if (multi) for (let b = 0; b < 7; b++) if (modeMask & (1 << b)) minW = Math.min(minW, this.modeWeight(b, true));
    const tx = G.nx[dst], tz = G.nz[dst], hScale = minW * 0.8;
    let hLen = 0;
    const push = (st, f) => {
      let i = hLen++;
      while (i > 0) { const p = (i - 1) >> 1; if (heapF[p] <= f) break; heapN[i] = heapN[p]; heapF[i] = heapF[p]; i = p; }
      heapN[i] = st; heapF[i] = f;
    };
    const pop = () => {
      const top = heapN[0], n = --hLen;
      if (n > 0) {
        const u = heapN[n], f = heapF[n]; let i = 0;
        while ((i << 1) + 1 < n) {
          let c = (i << 1) + 1; if (c + 1 < n && heapF[c + 1] < heapF[c]) c++;
          if (f <= heapF[c]) break;
          heapN[i] = heapN[c]; heapF[i] = heapF[c]; i = c;
        }
        heapN[i] = u; heapF[i] = f;
      }
      return top;
    };

    const s0 = multi ? src * 8 + 7 : src;
    seen[s0] = stamp; gScore[s0] = 0; parent[s0] = -1; pEdge[s0] = -1;
    push(s0, Math.hypot(tx - G.nx[src], tz - G.nz[src]) * hScale);

    let vis = 0, endSt = -1;
    while (hLen > 0 && vis < maxVis) {
      const fTop = heapF[0], st = pop(), u = multi ? (st >>> 3) : st, pm = multi ? (st & 7) : 0;
      if (fTop > gScore[st] + Math.hypot(tx - G.nx[u], tz - G.nz[u]) * hScale + 1e-3) continue;
      if (u === dst) { endSt = st; break; }
      vis++;
      const gu = gScore[st];
      for (let e = G.head[u]; e >= 0; e = G.eNext[e]) {
        const em = G.eMode[e] & modeMask;
        if (!em || (G.blocked[e >>> 5] & (1 << (e & 31)))) continue;
        const v = G.eTo[e], h = Math.hypot(tx - G.nx[v], tz - G.nz[v]) * hScale;
        if (!multi) {
          const ng = gu + G.eCost[e];
          if (seen[v] !== stamp || ng < gScore[v]) {
            seen[v] = stamp; gScore[v] = ng; parent[v] = u; pEdge[v] = e; push(v, ng + h);
          }
          continue;
        }
        for (let b = 0; b < 7; b++) {
          if (!(em & (1 << b))) continue;
          const xfer = (pm !== 7 && pm !== b && b !== 0) ? transferPenalty : ((G.eFlag[e] & HNAV_FLAG.TRANSFER) && pm === 7 && b !== 0 ? transferPenalty : 0);
          const ns = v * 8 + b, ng = gu + G.eCost[e] * this.modeWeight(b, true) + xfer;
          if (seen[ns] !== stamp || ng < gScore[ns]) {
            seen[ns] = stamp; gScore[ns] = ng; parent[ns] = st; pEdge[ns] = e; push(ns, ng + h);
          }
        }
      }
    }
    if (endSt < 0) return null;

    const nodes = [], modes = [];
    for (let cur = endSt; cur >= 0; cur = parent[cur]) {
      nodes.push(multi ? (cur >>> 3) : cur);
      modes.push(multi ? ((cur & 7) < 7 ? (1 << (cur & 7)) : modeMask) : (pEdge[cur] >= 0 ? (G.eMode[pEdge[cur]] & modeMask) : modeMask));
    }
    nodes.reverse(); modes.reverse();
    if (modes.length > 1 && modes[0] === modeMask) modes[0] = modes[1];
    const pts = new Float32Array(nodes.length * 3);
    for (let i = 0; i < nodes.length; i++) {
      const id = nodes[i]; pts[i * 3] = G.nx[id]; pts[i * 3 + 1] = G.ny[id]; pts[i * 3 + 2] = G.nz[id];
    }
    return { nodes, pts, modes, cost: gScore[endSt] };
  },

  // Welds Lv.edge border ports between neighbouring chunks by canonical quantized world coordinate key
  portKey(ax, x, z, mode) {
    return ax + ':' + Math.round(x * 0.5) + ':' + Math.round(z * 0.5) + ':' + mode;
  },

  // Tier 0 (MACRO): inter-city roads, footpaths, rail loops & stations, sea ports & lanes, airports & airways
  buildMacro(T, x0, z0, x1, z1, B, blockedSettle = null, modeMask = HNAV_MODE.ALL) {
    const own = !B; if (own) B = this.builder(1024, 4096);
    if (!T || typeof Roads === 'undefined' || !Roads.ok(T)) return own ? B.finish() : B;
    const bx0 = Math.min(x0, x1), bx1 = Math.max(x0, x1), bz0 = Math.min(z0, z1), bz1 = Math.max(z0, z1);
    const N = T._rn || Roads.init(T), q0 = T.q, w0 = WL; T.q = 0;
    const holdRail = !(modeMask & HNAV_MODE.RAIL) && typeof Rail !== 'undefined';
    if (holdRail) Rail.mk = (Rail.mk || 0) + 1;
    try {
      this._macroRoads(T, N, bx0, bz0, bx1, bz1, B, blockedSettle);
    } finally { if (holdRail) Rail.mk--; }
    try {
      if (modeMask & HNAV_MODE.RAIL) this._macroRail(T, N, bx0, bz0, bx1, bz1, B);
      if (modeMask & HNAV_MODE.HULL) this._macroPorts(T, bx0, bz0, bx1, bz1, B);
      if (modeMask & HNAV_MODE.WING) this._macroAir(T, bx0, bz0, bx1, bz1, B);
    } finally { T.q = q0; WL = w0; }
    return own ? B.finish() : B;
  },

  // Macro roads (Roads.list + Roads.local + forks + crossings) and footpaths (Roads.paths) welded to settlement border ports
  _macroRoads(T, N, x0, z0, x1, z1, B, blockedSettle) {
    const M_CAR = HNAV_MODE.WHEELS | HNAV_MODE.BUS | HNAV_MODE.BIKE | HNAV_MODE.FOOT;
    const M_FOOT = HNAV_MODE.FOOT | HNAV_MODE.BIKE;
    const clsW = [1.2, 1.0, 0.9, 0.85, 1.0, 0.95];
    const rList = Roads.list(T, x0, z0, x1, z1, 0).concat(Roads.local(T, N));
    const seenR = new Set(); const roads = [];
    const addR = r => {
      if (!r || seenR.has(r.key)) return; seenR.add(r.key); roads.push(r);
      if (r.fk) for (const f of r.fk) if (f && f.r) addR(f.r);
    };
    for (const r of rList) addR(r);
    const fpaths = Roads.paths(T, x0, z0, x1, z1);
    const gateMap = new Map(); // r.key + ':' + idx -> weldKey
    if (typeof Settle !== 'undefined' && Settle.on) {
      const sSet = new Map();
      const gx0 = Math.floor(x0 / ST_G), gx1 = Math.floor(x1 / ST_G);
      const gz0 = Math.floor(z0 / ST_G), gz1 = Math.floor(z1 / ST_G);
      for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
        const s = Settle.cell(T, gx, gz).s; if (s) sSet.set(gx + ',' + gz, s);
      }
      for (const [sk, s] of sSet) {
        const hasBlk = blockedSettle && blockedSettle.has(sk);
        const hub = hasBlk ? -1 : B.addNode(s.x, s.y || 0, s.z, M_CAR, HNAV_TIER.MACRO, 'sh:' + sk);
        for (const e of Roads.into(T, s)) {
          addR(e.r); const j = e.end ? e.r.n - 1 : 0, wk = this.portKey('g', e.x, e.z, HNAV_MODE.WHEELS);
          gateMap.set(e.r.key + ':' + j, wk);
          const ug = B.addNode(e.x, s.y || 0, e.z, M_CAR, HNAV_TIER.MACRO, wk);
          if (hub >= 0) B.addEdge(ug, hub, Math.hypot(e.x - s.x, e.z - s.z) * 1.1, M_CAR, HNAV_FLAG.PORTAL, true);
        }
        for (const f of Roads.feetInto(T, s)) {
          const j = Math.hypot(f.r.px[0] - f.x, f.r.pz[0] - f.z) < 2 ? 0 : f.r.n - 1;
          const wk = this.portKey('g', f.x, f.z, HNAV_MODE.FOOT);
          gateMap.set(f.r.key + ':' + j, wk);
          const uf = B.addNode(f.x, s.y || 0, f.z, M_FOOT, HNAV_TIER.MACRO, wk);
          if (hub >= 0) B.addEdge(uf, hub, Math.hypot(f.x - s.x, f.z - s.z) * 1.05, M_FOOT, HNAV_FLAG.PORTAL, true);
        }
        if (T.link && T.link.s === s) {
          const hl = roads.find(r => r.key === 'hl');
          if (hl) {
            const j = hl.n - 1, wk = this.portKey('g', hl.px[j], hl.pz[j], HNAV_MODE.WHEELS);
            gateMap.set('hl:' + j, wk);
            const ug = B.addNode(hl.px[j], s.y || 0, hl.pz[j], M_CAR, HNAV_TIER.MACRO, wk);
            if (hub >= 0) B.addEdge(ug, hub, Math.hypot(hl.px[j] - s.x, hl.pz[j] - s.z) * 1.1, M_CAR, HNAV_FLAG.PORTAL, true);
          }
        }
      }
      const linkOuter = (r, s, j, mode) => {
        if (!s || s.gx == null || s.stn || s.air) return;
        const sk = s.gx + ',' + s.gz; if (sSet.has(sk)) return;
        const hub = B.addNode(s.x, s.y || 0, s.z, M_CAR, HNAV_TIER.MACRO, 'sh:' + sk);
        const wk = this.portKey('g', r.px[j], r.pz[j], mode === M_FOOT ? HNAV_MODE.FOOT : HNAV_MODE.WHEELS);
        gateMap.set(r.key + ':' + j, wk);
        const ug = B.addNode(r.px[j], s.y || 0, r.pz[j], mode, HNAV_TIER.MACRO, wk);
        B.addEdge(ug, hub, Math.hypot(r.px[j] - s.x, r.pz[j] - s.z) * 1.1, mode, HNAV_FLAG.PORTAL, true);
      };
      for (const r of roads) if (!r.ring && !r.loc) { linkOuter(r, r.a, 0, M_CAR); linkOuter(r, r.b, r.n - 1, M_CAR); }
      for (const r of fpaths) { linkOuter(r, r.a, 0, M_FOOT); linkOuter(r, r.b, r.n - 1, M_FOOT); }
    }
    const emitLine = (r, mode, wMul) => {
      if (!r || r.n < 2) return;
      const step = r.n > 24 && !r.loc && !r.ring ? 2 : 1;
      let prev = -1, pi = 0;
      for (let i = 0; i < r.n; i++) {
        const must = i === 0 || i === r.n - 1 || (i % step === 0) || gateMap.has(r.key + ':' + i);
        if (!must) continue;
        const wk = gateMap.get(r.key + ':' + i) || (r.loc ? 'rl:' + (i === 0 ? r.na : i === r.n - 1 ? r.nb : r.key + ':' + i) : 'rp:' + r.key + ':' + i);
        const y = r.hy ? r.hy[i] : 0;
        const u = B.addNode(r.px[i], y, r.pz[i], mode, HNAV_TIER.MACRO, wk);
        if (prev >= 0) {
          let d = 0, fl = 0;
          for (let k = pi; k < i; k++) {
            d += Math.hypot(r.px[k + 1] - r.px[k], r.pz[k + 1] - r.pz[k]);
            if (typeof Span !== 'undefined') { if (Span.over(r, k + 0.5)) fl |= HNAV_FLAG.BRIDGE; if (Span.bore(r, k + 0.5)) fl |= HNAV_FLAG.TUNNEL; }
            else if (T.natC && T.natC(r.px[k], r.pz[k]) < WL - 0.5) fl |= HNAV_FLAG.BRIDGE;
          }
          B.addEdge(prev, u, Math.max(0.5, d * wMul), mode, fl, true);
        }
        prev = u; pi = i;
      }
    };
    for (const r of roads) emitLine(r, r.cls === 5 ? M_FOOT : M_CAR, clsW[(r.cls || 2) - 1] || 1);
    for (const r of fpaths) if (!seenR.has(r.key)) { seenR.add(r.key); emitLine(r, M_FOOT, 1); }
    // Connect forked road ends onto their parent road polyline
    for (const r of roads) if (r.fk) for (let end = 0; end < 2; end++) {
      const f = r.fk[end]; if (!f || !f.r) continue;
      const j = end ? r.n - 1 : 0, k = clamp(Math.round(f.k), 0, f.r.n - 1);
      const u = B.addNode(r.px[j], 0, r.pz[j], M_CAR, HNAV_TIER.MACRO, gateMap.get(r.key + ':' + j) || ('rp:' + r.key + ':' + j));
      const pStep = f.r.n > 24 && !f.r.loc && !f.r.ring ? 2 : 1, pk = Math.min(f.r.n - 1, Math.round(k / pStep) * pStep);
      const v = B.addNode(f.r.px[pk], 0, f.r.pz[pk], M_CAR, HNAV_TIER.MACRO, gateMap.get(f.r.key + ':' + pk) || ('rp:' + f.r.key + ':' + pk));
      B.addEdge(u, v, Math.max(1, Math.hypot(f.r.px[pk] - r.px[j], f.r.pz[pk] - r.pz[j])), M_CAR, HNAV_FLAG.PORTAL, true);
    }
    // Connect spurs to home street
    const hsList = roads.filter(r => r.loc && (r.key === 'hs' || r.key === 'hsa' || r.key === 'hsb'));
    for (const r of roads) if (r.home != null && hsList.length) {
      const u = B.addNode(r.px[0], 0, r.pz[0], M_CAR, HNAV_TIER.MACRO, gateMap.get(r.key + ':0') || ('rp:' + r.key + ':0'));
      const v = B.nodeAt('rl:h' + r.home);
      if (v >= 0 && v !== u) B.addEdge(u, v, 0, M_CAR, HNAV_FLAG.PORTAL, true);
      else {
        let best = -1, bd = 1e9;
        for (const h of hsList) for (const idx of [0, h.n - 1]) {
          const w = B.nodeAt('rl:' + (idx === 0 ? h.na : h.nb)); if (w < 0) continue;
          const d = Math.hypot(h.px[idx] - r.px[0], h.pz[idx] - r.pz[0]); if (d < bd) { bd = d; best = w; }
        }
        if (best >= 0 && best !== u) B.addEdge(u, best, Math.max(1, bd), M_CAR, HNAV_FLAG.PORTAL, true);
      }
    }
    // Connect intersecting roads at level crossings / roundabouts
    for (let i = 0; i < roads.length; i++) {
      const a = roads[i]; if (a.cls === 5) continue;
      for (let j = i + 1; j < roads.length; j++) {
        const b = roads[j]; if (b.cls === 5) continue;
        if (a.x1 < b.x0 || a.x0 > b.x1 || a.z1 < b.z0 || a.z0 > b.z1) continue;
        const xs = []; Roads.cross(a, b, xs);
        for (let q = 0; q < xs.length; q += 3) {
          const cx = xs[q + 1], cz = xs[q + 2];
          const sA = a.n > 24 && !a.loc && !a.ring ? 2 : 1, iA = Math.min(a.n - 1, Math.round(xs[q] / sA) * sA);
          let iB = 0, dB = 1e9;
          const sB = b.n > 24 && !b.loc && !b.ring ? 2 : 1;
          for (let k = 0; k < b.n; k += sB) { const d = (b.px[k] - cx) ** 2 + (b.pz[k] - cz) ** 2; if (d < dB) { dB = d; iB = k; } }
          const u = B.nodeAt(gateMap.get(a.key + ':' + iA) || (a.loc ? 'rl:' + (iA ? a.nb : a.na) : 'rp:' + a.key + ':' + iA));
          const v = B.nodeAt(gateMap.get(b.key + ':' + iB) || (b.loc ? 'rl:' + (iB ? b.nb : b.na) : 'rp:' + b.key + ':' + iB));
          if (u >= 0 && v >= 0 && u !== v) B.addEdge(u, v, Math.max(2, Math.sqrt(dB) + 4), M_CAR, 0, true);
        }
      }
    }
  },

  // Macro rail loops/lines with station HNAV_FLAG.TRANSFER portals to FOOT/WHEELS
  _macroRail(T, N, x0, z0, x1, z1, B) {
    if (typeof Rail === 'undefined' || !Rail.ok(T)) return;
    const loops = Rail.list(T, x0, z0, x1, z1, 0);
    const M_ACCESS = HNAV_MODE.FOOT | HNAV_MODE.BIKE | HNAV_MODE.WHEELS | HNAV_MODE.BUS;
    for (const r of loops) {
      if (!r || r.n < 3) continue;
      const stIdx = new Map();
      for (const q of r.st || []) stIdx.set(Rail.wrap(r, q.i), q);
      let first = -1, prev = -1, pi = 0;
      for (let i = 0; i < r.n; i++) {
        if (i > 0 && i < r.n - 1 && (i & 3) && !stIdx.has(i)) continue;
        const y = r.hy ? r.hy[i] : 0;
        const u = B.addNode(r.px[i], y, r.pz[i], HNAV_MODE.RAIL, HNAV_TIER.MACRO, 'rl_tk:' + r.key + ':' + i);
        if (first < 0) first = u;
        if (prev >= 0) {
          let d = 0, fl = 0;
          for (let k = pi; k < i; k++) {
            d += Math.hypot(r.px[k + 1] - r.px[k], r.pz[k + 1] - r.pz[k]);
            if (typeof Span !== 'undefined') { if (Span.over(r, k + 0.5)) fl |= HNAV_FLAG.BRIDGE; if (Span.bore(r, k + 0.5)) fl |= HNAV_FLAG.TUNNEL; }
          }
          B.addEdge(prev, u, Math.max(1, d), HNAV_MODE.RAIL, fl, true);
        }
        prev = u; pi = i;
        const q = stIdx.get(i);
        if (q) {
          const dr = Rail.door(T, r, q), sr = Rail.sroad(T, r, q);
          const wk = sr ? ('rp:' + sr.key + ':' + (sr.n - 1)) : ('rl_fc:' + r.key + ':' + i);
          const uf = B.addNode(dr[0], q.y || y, dr[1], M_ACCESS, HNAV_TIER.MACRO, wk);
          const td = Math.max(4, Math.hypot(dr[0] - r.px[i], dr[1] - r.pz[i]));
          B.addEdge(uf, u, td, HNAV_MODE.FOOT | HNAV_MODE.BIKE, HNAV_FLAG.PORTAL | HNAV_FLAG.TRANSFER, true);
          if (!sr && q.s) {
            const sh = B.nodeAt('sh:' + q.s.gx + ',' + q.s.gz);
            if (sh >= 0) B.addEdge(uf, sh, Math.hypot(dr[0] - q.s.x, dr[1] - q.s.z), M_ACCESS, HNAV_FLAG.PORTAL, true);
          }
        }
      }
      if (!r.ln && first >= 0 && prev >= 0 && first !== prev) {
        B.addEdge(prev, first, Math.max(1, Math.hypot(r.px[0] - r.px[pi], r.pz[0] - r.pz[pi])), HNAV_MODE.RAIL, 0, true);
      }
    }
  },

  // Macro sea ports & ferry/shipping lanes with pier HNAV_FLAG.TRANSFER portals
  _macroPorts(T, x0, z0, x1, z1, B) {
    if (typeof Port === 'undefined' || !Port.ok(T)) return;
    const gx0 = Math.floor(x0 / ST_G) - 2, gx1 = Math.floor(x1 / ST_G) + 2;
    const gz0 = Math.floor(z0 / ST_G) - 2, gz1 = Math.floor(z1 / ST_G) + 2;
    const ports = [], seenL = new Set();
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      const P = Port.site(T, gx, gz); if (!P) continue;
      ports.push(P);
      const uShore = B.addNode(P.x, P.y || WL, P.z, HNAV_MODE.FOOT | HNAV_MODE.BIKE | HNAV_MODE.WHEELS, HNAV_TIER.MACRO, 'pt_sh:' + P.key);
      const berth = Port.xz(P, 0, P.PL * 0.75), off = Port.off(P);
      const uPier = B.addNode(berth[0], P.y || WL, berth[1], HNAV_MODE.FOOT | HNAV_MODE.BIKE, HNAV_TIER.MACRO, 'pt_pr:' + P.key);
      const uWater = B.addNode(berth[0], WL, berth[1], HNAV_MODE.HULL, HNAV_TIER.MACRO, 'pt_wt:' + P.key);
      const uOff = B.addNode(off[0], WL, off[1], HNAV_MODE.HULL, HNAV_TIER.MACRO, 'pt_of:' + P.key);
      B.addEdge(uShore, uPier, Math.max(4, P.PL * 0.75), HNAV_MODE.FOOT | HNAV_MODE.BIKE, HNAV_FLAG.BRIDGE, true);
      B.addEdge(uPier, uWater, 6, HNAV_MODE.FOOT | HNAV_MODE.BIKE, HNAV_FLAG.PORTAL | HNAV_FLAG.TRANSFER, true);
      B.addEdge(uWater, uOff, Math.max(10, Math.hypot(off[0] - berth[0], off[1] - berth[1])), HNAV_MODE.HULL, 0, true);
      if (P.s) {
        const sh = B.nodeAt('sh:' + P.s.gx + ',' + P.s.gz);
        if (sh >= 0) B.addEdge(uShore, sh, Math.hypot(P.x - P.s.x, P.z - P.s.z), HNAV_MODE.FOOT | HNAV_MODE.BIKE | HNAV_MODE.WHEELS, HNAV_FLAG.PORTAL, true);
      }
    }
    const addSeaLane = (A, Q, V) => {
      const lk = Math.min(A.key, Q.key) + ':' + Math.max(A.key, Q.key);
      if (!V || V.length < 4 || seenL.has(lk)) return; seenL.add(lk);
      const uA = B.addNode(V[0], WL, V[1], HNAV_MODE.HULL, HNAV_TIER.MACRO, 'pt_of:' + A.key);
      const uB = B.addNode(V[V.length - 2], WL, V[V.length - 1], HNAV_MODE.HULL, HNAV_TIER.MACRO, 'pt_of:' + Q.key);
      let prev = uA;
      for (let i = 2; i < V.length - 2; i += 2) {
        const mid = B.addNode(V[i], WL, V[i + 1], HNAV_MODE.HULL, HNAV_TIER.MACRO, 'pt_ln:' + lk + ':' + i);
        B.addEdge(prev, mid, 0, HNAV_MODE.HULL, 0, true); prev = mid;
      }
      B.addEdge(prev, uB, 0, HNAV_MODE.HULL, 0, true);
    };
    for (const P of ports) {
      const ln = Port.line(T, P); if (ln && ln.V) addSeaLane(ln.A, ln.B, ln.V);
      const nr = Port.nearest(T, P); if (nr && nr.Q && nr.V) addSeaLane(P, nr.Q, nr.V);
    }
  },

  // Macro airports & air routes with terminal HNAV_FLAG.TRANSFER portals
  _macroAir(T, x0, z0, x1, z1, B) {
    if (typeof Air === 'undefined' || !Air.ok(T)) return;
    const AG = ST_G * 4, rx0 = Math.floor(x0 / AG) - 1, rx1 = Math.floor(x1 / AG) + 1;
    const rz0 = Math.floor(z0 / AG) - 1, rz1 = Math.floor(z1 / AG) + 1;
    const airs = [];
    for (let rz = rz0; rz <= rz1; rz++) for (let rx = rx0; rx <= rx1; rx++) {
      const A = Air.site(T, rx, rz); if (!A) continue;
      airs.push(A);
      const rd = Air.road(T, A), wk = rd ? ('rp:' + rd.key + ':' + (rd.n - 1)) : ('air_fc:' + A.key);
      const uFc = B.addNode(A.fx, A.y || 0, A.fz, HNAV_MODE.FOOT | HNAV_MODE.BIKE | HNAV_MODE.WHEELS | HNAV_MODE.BUS, HNAV_TIER.MACRO, wk);
      const uGate = B.addNode(A.x, A.y || 0, A.z, HNAV_MODE.WING, HNAV_TIER.MACRO, 'air_gt:' + A.key);
      B.addEdge(uFc, uGate, Math.max(12, Math.hypot(A.x - A.fx, A.z - A.fz)), HNAV_MODE.FOOT, HNAV_FLAG.PORTAL | HNAV_FLAG.TRANSFER, true);
    }
    for (const A of airs) for (let k = 0; k < 2; k++) {
      const Q = Air.nb(T, A, k); if (!Q) continue;
      const uA = B.addNode(A.x, A.y || 0, A.z, HNAV_MODE.WING, HNAV_TIER.MACRO, 'air_gt:' + A.key);
      const uB = B.addNode(Q.x, Q.y || 0, Q.z, HNAV_MODE.WING, HNAV_TIER.MACRO, 'air_gt:' + Q.key);
      B.addEdge(uA, uB, Math.hypot(Q.x - A.x, Q.z - A.z), HNAV_MODE.WING, 0, true);
    }
  },

  // Tier 1 (BLOCK): unified settlement street, sidewalk, crosswalk, plaza, footpath & border-port graph cached on P._hnav
  blockData(L, s, P) {
    P = P || (s && s.plan) || (L && s && typeof Settle !== 'undefined' ? Settle.plan(L, s) : null);
    if (!P) return null;
    const sbCur = typeof Urban !== 'undefined' && Urban.stands ? Urban.stands(P) : null;
    if (P._hnav && P._hnav.sb === sbCur && (typeof Urban === 'undefined' || P._hnav.byFn === Urban.bypass)) return P._hnav;
    const g = this.blockDataG(L, s, P); let r; while (!(r = g.next()).done);
    return r.value;
  },

  *blockDataG(L, s, P) {
    P = P || (s && s.plan) || (L && s && typeof Settle !== 'undefined' ? Settle.plan(L, s) : null);
    if (!P || !P.m || typeof Urban === 'undefined') return null;
    const T = L && L.T ? L.T : (P.L && P.L.T ? P.L.T : L);
    const kind = s && s.kind != null ? s.kind : (P.s && P.s.kind != null ? P.s.kind : (P.zones ? 1 : 0));
    const m = P.m, S = P.S, vil = kind === 0, sb = Urban.stands ? Urban.stands(P) : null;
    const at = (x, z) => { const i = Math.round(x - P.ox), j = Math.round(z - P.oz); return i < 0 || j < 0 || i >= S || j >= S ? 0 : m[j * S + i]; };
    const ok = v => v === SM.ROAD || v === SM.LINE || v === SM.PATH || v === SM.PLAZA;
    // 1. Car net (Urban.rd) for Urban.net
    let car = null;
    if (Urban.rd(P).length) {
      const lostC = [], okC = (x, z) => {
        const i = Math.round(x - P.ox), j = Math.round(z - P.oz);
        return i >= 0 && j >= 0 && i < S && j < S && Urban.drv(m[j * S + i], P.sqp, vil) && Settle.offSq(P, x, z) ? 1 + (sb ? sb[j * S + i] : 0) : 0;
      };
      const GC = Urban.keep(P, Urban.rd(P), v => Urban.drv(v, P.sqp, vil)); yield 'hnav';
      const gg = Urban.graphG(GC, (ax, az, bx, bz) => {
        const n = Math.ceil(Math.hypot(bx - ax, bz - az)); let st = 0;
        for (let k = 0; k <= n; k++) { const r = okC(ax + (bx - ax) * k / (n || 1), az + (bz - az) * k / (n || 1)); if (!r) return false; if (r === 2) st = 1; }
        if (st) lostC.push([ax, az, bx, bz]); return !st;
      });
      let gr; while (!(gr = gg.next()).done) yield 'hnav';
      const { N: NC, E: EC } = gr.value;
      for (const q of Urban.bypass(P, NC, lostC, k => {
        const o = []; for (const i of NC[k].e) { const e = EC[i]; if (!e.p || !e.p.ow || e.a === k) o.push(e.a === k ? e.b : e.a); } return o;
      })) {
        let pr = q.a;
        const put = k => { const A = NC[pr], B2 = NC[k], len = Math.hypot(B2.x - A.x, B2.z - A.z); A.e.push(EC.length); B2.e.push(EC.length); EC.push({ a: pr, b: k, w: q.w, len, c: len * 3 }); pr = k; };
        for (const p of q.pts) { NC.push({ x: p[0], z: p[1], e: [], g: -1 }); put(NC.length - 1); } put(q.b);
      }
      const main = lostC.length ? Urban.parts(NC, EC) : gr.value.main;
      Street.fix(NC, EC, main);
      car = { N: NC, E: EC, main };
    }
    yield 'hnav';
    // 2. Unified street + sidewalk + estate + incoming footpath topology
    let tg = null;
    if (P.sg && P.sg.length) {
      const rd = P.sg.map(g => [g[0] + P.ox, g[1] + P.oz, g[2] + P.ox, g[3] + P.oz, g[4], g[7]]);
      for (const e of P.est || []) for (const l of e.lanes) if (l[2]) rd.push([l[0][0], l[0][1], l[1][0], l[1][1], l[2], undefined]);
      for (const g of P.fp || []) rd.push([g[0], g[1], g[2], g[3], g[4], undefined]);
      const GT = Urban.keep(P, Urban.ave(P, rd), ok);
      if (GT.length) {
        const gg2 = Urban.graphG(GT); let gr2; while (!(gr2 = gg2.next()).done) yield 'hnav';
        const { N, E } = gr2.value, cx = P.ox + (S >> 1), cz = P.oz + (S >> 1), lost = [];
        const onSq = (ax, az, bx, bz) => { const d = Math.hypot(bx - ax, bz - az); let n = 0, k = 0; for (let t = 0; t < d + 1; t += 1.5) { const u = Math.min(t, d); k++; if (at(ax + (bx - ax) * u / (d || 1), az + (bz - az) * u / (d || 1)) === SM.PLAZA) n++; } return 1 + 1.5 * n / (k || 1); };
        const e2c = (w, p) => w < NAVI_CARW ? Infinity : p ? Street.cost(p) : w >= 7 ? 1 : w >= 5 ? 1.35 : w >= 4 ? 2 : 3;
        const free = (ax, az, bx, bz, sq, isCar) => {
          const d = Math.hypot(bx - ax, bz - az); let st = 1;
          for (let t = isCar ? 0 : 1; t < d + (isCar ? 1 : 0); t += 1.5) {
            const u = Math.min(t, d), x = ax + (bx - ax) * u / (d || 1), z = az + (bz - az) * u / (d || 1), v = at(x, z);
            if (isCar ? !(Settle.drv(v, vil, P.sqp) && Settle.offSq(P, x, z)) : !(ok(v) || sq && (v === SM.PARK || v === SM.WALK))) return 0;
            if (isCar && sb && v === SM.PLAZA && sb[Math.round(z - P.oz) * S + Math.round(x - P.ox)]) st = 2;
          }
          return st;
        };
        for (const e of E) { const A = N[e.a], B2 = N[e.b], f = free(A.x, A.z, B2.x, B2.z, false, true); e.fc = e.len; e.cc = f === 1 ? e.len * e2c(e.w, e.p) * onSq(A.x, A.z, B2.x, B2.z) : Infinity; if (f === 2) lost.push([A.x, A.z, B2.x, B2.z]); }
        const link = (i, j, w, d, sq) => { N[i].e.push(E.length); N[j].e.push(E.length); const A = N[i], B2 = N[j]; E.push({ a: i, b: j, w, len: d, fc: d, cc: free(A.x, A.z, B2.x, B2.z, false, true) === 1 ? d * (sq ? 2.5 : e2c(w) * onSq(A.x, A.z, B2.x, B2.z)) : Infinity }); };
        const n0 = N.length;
        for (let i = 0; i < n0; i++) {
          const q = N[i]; if (q.e.length !== 1) continue; let best = null, bd = 1e9; const w0 = E[q.e[0]].w;
          for (let k = 0; k < E.length; k++) { const e = E[k]; if (e.a === i || e.b === i) continue; const A = N[e.a], B2 = N[e.b], hx = B2.x - A.x, hz = B2.z - A.z, t = clamp(((q.x - A.x) * hx + (q.z - A.z) * hz) / (hx * hx + hz * hz || 1), 0, 1), d = Math.hypot(A.x + hx * t - q.x, A.z + hz * t - q.z); if (d < bd && d <= Math.max(4, e.w) + 8) { bd = d; best = [k, t]; } }
          if (!best) continue; const ei = best[0], e = E[ei], A = N[e.a], B2 = N[e.b], t = best[1], x = A.x + (B2.x - A.x) * t, z = A.z + (B2.z - A.z) * t;
          if (!free(q.x, q.z, x, z, w0 < NAVI_CARW)) continue;
          let j; if (t * e.len < 4) j = e.a; else if ((1 - t) * e.len < 4) j = e.b; else {
            j = N.length; N.push({ x, z, e: [], g: -1 }); const ob = e.b, l0 = t * e.len, l1 = e.len - l0;
            N[ob].e[N[ob].e.indexOf(ei)] = E.length; N[j].e.push(ei, E.length); const k = e.len ? e.cc / e.len : e2c(e.w, e.p); E.push({ a: j, b: ob, w: e.w, p: e.p, len: l1, fc: l1, cc: l1 * k }); e.b = j; e.len = l0; e.fc = l0; e.cc = l0 * k;
          }
          link(i, j, Math.min(w0, e.w), Math.max(0.5, Math.hypot(N[j].x - q.x, N[j].z - q.z)), false);
        }
        const part = k => { for (const q of N) q[k] = -1; let nc = 0; for (let i = 0; i < N.length; i++) { if (N[i][k] >= 0) continue; const st = [i]; N[i][k] = nc; while (st.length) { const j = st.pop(); for (const ei of N[j].e) { const e = E[ei], o = e.a === j ? e.b : e.a; if (N[o][k] < 0 && !(k === 'g' && e.cc === Infinity)) { N[o][k] = nc; st.push(o); } } } nc++; } };
        const sq = at(cx, cz);
        if (sq === SM.PLAZA || sq === SM.PARK || sq === SM.PATH) {
          const k = N.length; N.push({ x: cx, z: cz, e: [], g: -1 });
          for (let i = 0; i < k; i++) { const q = N[i], d = Math.hypot(q.x - cx, q.z - cz); if (d <= 48 && free(q.x, q.z, cx, cz, true)) link(i, k, 4, Math.max(0.5, d), true); }
        }
        for (const q of Urban.bypass(P, N, lost, k => { const o = []; for (const i of N[k].e) if (Street.go(E[i], k)) o.push(E[i].a === k ? E[i].b : E[i].a); return o; })) {
          let pr = q.a; const put = k => { const A = N[pr], B2 = N[k], d = Math.max(0.5, Math.hypot(B2.x - A.x, B2.z - A.z)); A.e.push(E.length); B2.e.push(E.length); E.push({ a: pr, b: k, w: q.w, len: d, fc: d * 3, cc: d * 3 }); pr = k; };
          for (const p of q.pts) { N.push({ x: p[0], z: p[1], e: [], g: -1 }); put(N.length - 1); } put(q.b);
        }
        part('g'); part('gf');
        for (;;) {
          const szf = new Map(); for (const q of N) szf.set(q.gf, (szf.get(q.gf) || 0) + 1);
          let mf = -1, bf = 0; for (const [k, v] of szf) if (v > bf) { bf = v; mf = k; }
          if (szf.size <= 1) break;
          let bi = -1, bei = -1, bt = 0, bd = 1e9, bw = 1.5;
          for (let i = 0; i < N.length; i++) {
            const q = N[i]; if (q.gf === mf || !q.e.length) continue;
            let w0 = 1e9; for (const ei of q.e) w0 = Math.min(w0, E[ei].w);
            for (let k = 0; k < E.length; k++) {
              const e = E[k], A = N[e.a], B2 = N[e.b]; if (A.gf === q.gf) continue;
              const hx = B2.x - A.x, hz = B2.z - A.z, t = clamp(((q.x - A.x) * hx + (q.z - A.z) * hz) / (hx * hx + hz * hz || 1), 0, 1);
              const x = A.x + hx * t, z = A.z + hz * t, d = Math.hypot(x - q.x, z - q.z);
              if (d < bd && d <= Math.max(4, e.w) + 14 && free(q.x, q.z, x, z, true)) { bd = d; bi = i; bei = k; bt = t; bw = Math.min(w0, e.w); }
            }
          }
          if (bi < 0) break;
          const e = E[bei], A = N[e.a], B2 = N[e.b], x = A.x + (B2.x - A.x) * bt, z = A.z + (B2.z - A.z) * bt, q = N[bi];
          let j;
          if (bt * e.len < 4) j = e.a; else if ((1 - bt) * e.len < 4) j = e.b;
          else {
            j = N.length; N.push({ x, z, e: [], g: -1, gf: A.gf }); const ob = e.b, l0 = bt * e.len, l1 = e.len - l0;
            N[ob].e[N[ob].e.indexOf(bei)] = E.length; N[j].e.push(bei, E.length);
            const k = e.len ? e.cc / e.len : e2c(e.w, e.p);
            E.push({ a: j, b: ob, w: e.w, p: e.p, len: l1, fc: l1, cc: l1 * k }); e.b = j; e.len = l0; e.fc = l0; e.cc = l0 * k;
          }
          link(bi, j, bw, Math.max(0.5, Math.hypot(N[j].x - q.x, N[j].z - q.z)), false);
          part('g'); part('gf');
        }
        { const sz = new Map(); for (const q of N) sz.set(q.g, (sz.get(q.g) || 0) + 1); let main = -1, bs = 0; for (const [k, v] of sz) if (v > bs) { bs = v; main = k; } Street.fix(N, E, main); }
        const H = new Map();
        E.forEach((e, i) => {
          const a = N[e.a], b = N[e.b];
          for (let bz = Math.floor(Math.min(a.z, b.z) / 32); bz <= Math.floor(Math.max(a.z, b.z) / 32); bz++)
            for (let bx = Math.floor(Math.min(a.x, b.x) / 32); bx <= Math.floor(Math.max(a.x, b.x) / 32); bx++) {
              const k = bx * 65536 + bz; let l = H.get(k); if (!l) H.set(k, l = []); l.push(i);
            }
        });
        tg = { N, E, H };
      }
    }
    yield 'hnav';
    // 3. Compile CSR HNavGraph G for this settlement with deterministic border port welding
    const B = this.builder(tg ? tg.N.length + 64 : 64, tg ? tg.E.length * 4 + 128 : 128);
    this._emitBlockCSR(T, s, P, tg, B);
    const G = B.finish();
    P._hnav = { G, tg, car, walk: P.nav || null, sb, byFn: Urban.bypass };
    P._tg = tg;
    return P._hnav;
  },

  // Emits settlement street, sidewalk, crosswalk, bus-stop and border-gate portals into HNav builder B
  _emitBlockCSR(T, s, P, tg, B) {
    const sy = (s && s.y) || (P && P.s && P.s.y) || 0, sk = s && s.gx != null ? (s.gx + ',' + s.gz) : (P.ox + ',' + P.oz);
    const M_CAR = HNAV_MODE.WHEELS | HNAV_MODE.BUS | HNAV_MODE.BIKE, M_FOOT = HNAV_MODE.FOOT | HNAV_MODE.BIKE;
    const idMap = [];
    let carMain = -1, footMain = -1;
    if (tg) {
      const szC = new Map(), szF = new Map();
      for (const q of tg.N) {
        if (q.g >= 0 && q.e.some(ei => tg.E[ei].cc < Infinity)) szC.set(q.g, (szC.get(q.g) || 0) + 1);
        if (q.gf >= 0) szF.set(q.gf, (szF.get(q.gf) || 0) + 1);
      }
      let bc = 0, bf = 0;
      for (const [k, v] of szC) if (v > bc) { bc = v; carMain = k; }
      for (const [k, v] of szF) if (v > bf) { bf = v; footMain = k; }
      for (let i = 0; i < tg.N.length; i++) {
        const q = tg.N[i], okF = footMain < 0 || q.gf === footMain;
        idMap.push(B.addNode(q.x, sy, q.z, okF ? M_FOOT : 0, HNAV_TIER.BLOCK, 'bn:' + sk + ':' + i));
      }
      for (const e of tg.E) {
        const qa = tg.N[e.a], ua = idMap[e.a], ub = idMap[e.b];
        if (footMain < 0 || qa.gf === footMain) B.addEdge(ua, ub, Math.max(0.5, e.fc), M_FOOT, 0, true);
        if (e.cc < Infinity && (carMain < 0 || qa.g === carMain)) {
          const ow = !!(e.p && e.p.ow);
          B.addEdge(ua, ub, Math.max(0.5, e.cc), M_CAR, 0, !ow);
        }
      }
    }
    // Crosswalks (P.zeb) & bus stops (P.stops)
    for (let i = 0; i < (P.zeb ? P.zeb.length : 0); i++) {
      const zb = P.zeb[i], u = B.addNode(zb[0], sy, zb[1], M_FOOT, HNAV_TIER.BLOCK, 'bz:' + sk + ':' + i);
      const near = this._nearId(tg, zb[0], zb[1], false, footMain);
      if (near >= 0) B.addEdge(u, idMap[near], Math.max(1, Math.hypot(tg.N[near].x - zb[0], tg.N[near].z - zb[1])), M_FOOT, HNAV_FLAG.CROSSWALK, true);
    }
    for (let i = 0; i < (P.stops ? P.stops.length : 0); i++) {
      const st = P.stops[i], u = B.addNode(st.x, sy, st.z, HNAV_MODE.FOOT | HNAV_MODE.BUS, HNAV_TIER.BLOCK, 'bs:' + sk + ':' + i);
      const near = this._nearId(tg, st.x, st.z, true, carMain);
      if (near >= 0) B.addEdge(u, idMap[near], Math.max(2, Math.hypot(tg.N[near].x - st.x, tg.N[near].z - st.z)), M_FOOT, HNAV_FLAG.PORTAL | HNAV_FLAG.TRANSFER, true);
    }
    // Weld incoming road & footpath border gates via HNav.portKey (zero seam gaps)
    if (T && s && s.gx != null && typeof Roads !== 'undefined' && Roads.ok(T)) {
      const weldGate = (gx, gz, isCar) => {
        const mode = isCar ? (M_CAR | M_FOOT) : M_FOOT, wk = this.portKey('g', gx, gz, isCar ? HNAV_MODE.WHEELS : HNAV_MODE.FOOT);
        const ug = B.addNode(gx, sy, gz, mode, HNAV_TIER.MACRO, wk);
        const nf = this._nearId(tg, gx, gz, false, footMain);
        if (nf >= 0) B.addEdge(ug, idMap[nf], Math.max(0.5, Math.hypot(tg.N[nf].x - gx, tg.N[nf].z - gz)), M_FOOT, HNAV_FLAG.PORTAL, true);
        if (isCar) {
          const nc = this._nearId(tg, gx, gz, true, carMain);
          if (nc >= 0) B.addEdge(ug, idMap[nc], Math.max(0.5, Math.hypot(tg.N[nc].x - gx, tg.N[nc].z - gz)), M_CAR, HNAV_FLAG.PORTAL, true);
        }
      };
      for (const e of Roads.into(T, s)) weldGate(e.x, e.z, true);
      for (const f of Roads.feetInto(T, s)) weldGate(f.x, f.z, false);
      if (T.link && T.link.s === s) {
        const N = T._rn || Roads.init(T), hl = Roads.local(T, N).find(r => r.key === 'hl');
        if (hl) weldGate(hl.px[hl.n - 1], hl.pz[hl.n - 1], true);
      }
      if (typeof Edge !== 'undefined' && Edge.ends) {
        for (const g of Edge.ends(T, s)) weldGate(g.x, g.z, g.k === 'road');
      }
    }
  },

  _nearId(tg, x, z, isCar, mainComp = -1) {
    if (!tg || !tg.N.length) return -1;
    let best = -1, bd = 1e9;
    for (let i = 0; i < tg.N.length; i++) {
      const q = tg.N[i];
      if (isCar) {
        if (mainComp >= 0 ? q.g !== mainComp : !q.e.some(ei => tg.E[ei].cc < Infinity)) continue;
      } else if (mainComp >= 0 && q.gf !== mainComp) continue;
      const d = (q.x - x) ** 2 + (q.z - z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  },

  buildBlock(L, s, P, B) {
    const hd = this.blockData(L, s, P);
    if (!hd) return B ? B : this.builder(4, 4).finish();
    if (!B) return hd.G;
    const T = L && L.T ? L.T : (P && P.L && P.L.T ? P.L.T : L);
    this._emitBlockCSR(T, s || (P && P.s), P || (s && s.plan), hd.tg, B);
    return B;
  },

  // Shared 2x2 pedestrian cost field generator cached on P._hnav.walk (used by FOLK_WAYS)
  *walkG(P) {
    if (P._hnav && P._hnav.walk) { P.nav = P._hnav.walk; return P.nav; }
    const S = P.S, W = (S + 1) >> 1, m = P.m, c = new Uint8Array(W * W), ob = new Uint8Array(W * W), rd = P.sw ? 90 : 12;
    const CO = [24, rd, 10, 10, rd, 10, 40, 40, 13, 0, 22, 0, 13];
    const block = (x, z) => { x -= P.ox; z -= P.oz; if (x >= 0 && z >= 0 && x < S && z < S) ob[(z >> 1) * W + (x >> 1)] = 1; };
    for (const b of P.boxes) if (b[4] >= 1 && b[1] <= 7 && b[3] - b[0] < 40 && b[5] - b[2] < 40) for (let z = b[2]; z <= b[5]; z++) for (let x = b[0]; x <= b[3]; x++) block(x, z);
    for (const t of P.trees) block(t.x, t.z);
    for (const u of P.und || []) if (u.kind === 'bush' || u.kind === 'sap') block(u.x, u.z);   // a bush of the land on the ground of the place (33_meet.js)
    yield 'ways';
    const inb = new Uint8Array(S * S);
    for (const b of P.bld) for (const v of b.vols) {
      if (v.y0 >= 9 || v.lo || (v.F && v.F.pr)) continue;
      for (let z = Math.max(0, v.z0 + 1 - P.oz); z < Math.min(S, v.z1 - P.oz); z++)
        inb.fill(1, z * S + Math.max(0, v.x0 + 1 - P.ox), z * S + Math.max(0, Math.min(S, v.x1 - P.ox)));
    }
    yield 'ways';
    for (let z = 0; z < W; z++) {
      if (!(z & 63)) yield 'ways';
      for (let x = 0; x < W; x++) {
        const q = z * W + x; if (ob[q]) continue; let v = 255, free = 0;
        for (let k = 0; k < 4; k++) {
          const i = Math.min(S - 1, 2 * z + (k >> 1)) * S + Math.min(S - 1, 2 * x + (k & 1)), t = inb[i] ? 0 : CO[m[i]] || 0;
          if (t) { free++; if (t < v) v = t; }
        }
        c[q] = free > 1 ? v : 0;
      }
    }
    const near = new Uint8Array(W * W);
    for (let z = 0; z < W; z++) {
      if (!(z & 31)) yield 'ways';
      for (let x = 0; x < W; x++) if (!c[z * W + x]) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= W || Z >= W) continue;
        const k = Math.max(Math.abs(dx), Math.abs(dz)), q = Z * W + X;
        if (c[q] && (!near[q] || k < near[q])) near[q] = k;
      }
    }
    for (let q = 0; q < W * W; q++) if (near[q] && c[q] < 90) c[q] = Math.min(89, c[q] + (near[q] === 1 ? 12 : 4));
    for (const zb of P.zeb || []) for (let d = -zb[4]; d <= zb[4]; d++) for (let a = -2; a <= 2; a++) {
      const x = Math.round(zb[0] + zb[2] * a - zb[3] * d - P.ox) >> 1, z = Math.round(zb[1] + zb[3] * a + zb[2] * d - P.oz) >> 1, q = z * W + x;
      if (x >= 0 && z >= 0 && x < W && z < W && c[q] === 90) c[q] = 11;
    }
    if (typeof Folk !== 'undefined' && Folk.stands) Folk.stands(P, c, W);   // where a car stands (77_folk_ways.js)
    const open = (x, z) => { const q = (Math.floor(z - P.oz) >> 1) * W + (Math.floor(x - P.ox) >> 1); if (q >= 0 && q < c.length && !c[q] && m[Math.floor(z - P.oz) * S + Math.floor(x - P.ox)] !== SM.BLD) c[q] = 22; };
    for (const h of P.homes) open(h.x, h.z); for (const sh of P.shops) open(sh.x, sh.z);
    for (const v of P.venues || []) open(v.x, v.z); for (const cv of P.civic || []) open(cv.x, cv.z);
    if (!IN_WORKER && typeof Fest !== 'undefined') yield* Fest.onNavG(P, { W, c });
    const dr = new Uint8Array(W * W), atD = (x, z) => { const q = (Math.floor(z - P.oz) >> 1) * W + (Math.floor(x - P.ox) >> 1); if (q >= 0 && q < dr.length) dr[q] = 1; };
    for (const h of P.homes) atD(h.x, h.z); for (const sh of P.shops) atD(sh.x, sh.z);
    const seen = new Uint8Array(W * W), st = [], cells = []; let nq = 0;
    for (let q0 = 0; q0 < W * W; q0++) {
      if (!(q0 & 32767)) yield 'ways';
      if (!c[q0] || seen[q0]) continue; seen[q0] = 1; st.push(q0); cells.length = 0; let door = 0;
      while (st.length) {
        const q = st.pop(); if (!(++nq & 8191)) yield 'ways'; if (cells.length < 9) cells.push(q); door |= dr[q];
        const x = q % W, z = (q / W) | 0;
        for (let k = 0; k < 4; k++) {
          const X = x + (k === 0) - (k === 1), Z = z + (k === 2) - (k === 3);
          if (X < 0 || Z < 0 || X >= W || Z >= W) continue;
          const r = Z * W + X; if (c[r] && !seen[r]) { seen[r] = 1; st.push(r); }
        }
      }
      if (!door && cells.length < 9) for (const q of cells) c[q] = 0;
    }
    const wk = { W, c }; P.nav = wk; if (P._hnav) P._hnav.walk = wk;
    return wk;
  },
  // Column lookup key helper compatible with both full Land and standalone VM tests
  _ckey(cx, cz) { return typeof ckey !== 'undefined' ? ckey(cx, cz) : (cx + 32768) * 65536 + (cz + 32768); },

  // Local clearance check along a micro/dynamic segment using Nav.feet (main thread) or Vox column bricks
  _edgeBlocked(L, x0, y0, z0, x1, y1, z1) {
    if (!L || !L.cols) return false;
    const useNav = !IN_WORKER && typeof Nav !== 'undefined' && Nav.w === L;
    const d = Math.hypot(x1 - x0, z1 - z0), steps = Math.max(1, Math.ceil(d * 2));
    let curY = Math.round(y0);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, X = Math.floor(x0 + (x1 - x0) * t), Z = Math.floor(z0 + (z1 - z0) * t);
      const col = L.cols.get(this._ckey(X >> 4, Z >> 4));
      if (!col) continue;
      if (useNav && col.ready) {
        const fy = Nav.feet(X, Z, i === 0 ? curY : curY, Nav.MAN, 1);
        if (fy < 0) return true;
        curY = fy; continue;
      }
      const o = ((Z & 15) << 4) | (X & 15), baseY = Math.round(y0 + (y1 - y0) * t);
      for (let dy = 1; dy <= 6; dy++) {
        const bid = L.cell ? L.cell(col, o, baseY + dy) : (L.get ? L.get(X, baseY + dy, Z) : (typeof Vox !== 'undefined' ? Vox.at(col, o, baseY + dy) : 0));
        if (bid) return true;
      }
    }
    return false;
  },

  // Tier 2 (MICRO): building doors, Vplan venue spots/aisles, Dwell storeys/stairs + local Nav.feet clearance
  buildMicro(L, b, vplan, B) {
    const own = !B; if (own) B = this.builder(32, 96);
    if (!b) return own ? B.finish() : -1;
    const P = b.P || (vplan && vplan.P) || null;
    const gy = b.gy != null ? b.gy : (b.y != null ? b.y : (P && P.s && P.s.y != null ? P.s.y : 0));
    const dw = b.dw || (P && typeof Dwell !== 'undefined' && b.vols ? Dwell.lay(P, b) : null);
    let dx = 0, dy = gy, dz = 0, ox = 0, oz = 0;
    if (dw && dw.door) {
      dx = dw.door[0] + 0.5; dz = dw.door[1] + 0.5; dy = gy + (dw.base ? dw.base.y0 : 0);
      const dir = dw.dir | 0; ox = dx + (dir === 1 ? 2 : dir === 3 ? -2 : 0); oz = dz + (dir === 2 ? 2 : dir === 0 ? -2 : -2);
    } else if (b.door) {
      dx = Array.isArray(b.door) ? b.door[0] : b.door.x;
      dy = Array.isArray(b.door) && b.door.length > 2 ? b.door[1] : (b.door.y != null ? b.door.y : gy);
      dz = Array.isArray(b.door) ? b.door[b.door.length - 1] : b.door.z;
      ox = b.outDoor ? b.outDoor[0] : dx; oz = b.outDoor ? b.outDoor[1] : dz - 2;
    } else if (b.shop) {
      dx = b.shop.x; dz = b.shop.z; ox = dx; oz = dz - 2;
    } else if (b.vols && b.vols.length) {
      const v = b.vols[0]; dx = (v.x0 + v.x1) * 0.5; dz = v.z0; dy = gy + (v.y0 || 0); ox = dx; oz = dz - 2;
    } else {
      dx = ((b.x0 || 0) + (b.x1 || 0)) * 0.5; dz = b.z0 || 0; ox = dx; oz = dz - 2;
    }
    const uOut = B.addNode(ox, dy, oz, HNAV_MODE.FOOT | HNAV_MODE.BIKE, HNAV_TIER.BLOCK, this.portKey('d', ox, oz, HNAV_MODE.FOOT));
    const uDoor = B.addNode(dx, dy, dz, HNAV_MODE.FOOT, HNAV_TIER.MICRO, 'md:' + Math.round(dx * 2) + ':' + Math.round(dz * 2));
    B.addEdge(uOut, uDoor, Math.max(1, Math.hypot(dx - ox, dz - oz)), HNAV_MODE.FOOT, HNAV_FLAG.PORTAL | HNAV_FLAG.DYNAMIC, true);
    // Venue interior spots & routed aisles (Vplan)
    if (vplan && vplan.spots) {
      for (const k of Object.keys(vplan.spots)) {
        if (k === 'out' || k === 'cell') continue;
        for (const sp of vplan.spots[k] || []) {
          let prev = uDoor; const sy = sp.y != null ? sp.y : dy;
          if (sp.via) for (let i = 0; i < sp.via.length; i++) {
            const q = sp.via[i], u = B.addNode(q[0], sy, q[1], HNAV_MODE.FOOT, HNAV_TIER.MICRO);
            B.addEdge(prev, u, 0, HNAV_MODE.FOOT, HNAV_FLAG.DYNAMIC, true); prev = u;
          }
          const uSp = B.addNode(sp.x, sy, sp.z, HNAV_MODE.FOOT, HNAV_TIER.MICRO);
          B.addEdge(prev, uSp, 0, HNAV_MODE.FOOT, HNAV_FLAG.DYNAMIC, true);
        }
      }
    }
    if (vplan && Array.isArray(vplan.rooms)) {
      for (const r of vplan.rooms) {
        const rx = r.x != null ? r.x : ((r.x0 + r.x1) * 0.5 || dx), rz = r.z != null ? r.z : ((r.z0 + r.z1) * 0.5 || dz);
        const uR = B.addNode(rx, r.y != null ? r.y : dy, rz, HNAV_MODE.FOOT, HNAV_TIER.MICRO);
        B.addEdge(uDoor, uR, 0, HNAV_MODE.FOOT, HNAV_FLAG.DYNAMIC, true);
      }
    }
    // Dwelling multi-storey rooms & stairwells (Dwell)
    if (dw && dw.rooms) {
      const stNodes = [];
      for (let i = 0; i < dw.rooms.length; i++) {
        const rm = dw.rooms[i], ry = gy + (rm.y || 0);
        let hub = uDoor;
        if (dw.st && dw.st.rect) {
          const sr = dw.st.rect(dw.st.u0, dw.st.wr, dw.st.uE, dw.st.e);
          hub = B.addNode((sr[0] + sr[2]) * 0.5, ry, (sr[1] + sr[3]) * 0.5, HNAV_MODE.FOOT, HNAV_TIER.MICRO);
          stNodes.push(hub);
          if (i === 0) B.addEdge(uDoor, hub, 0, HNAV_MODE.FOOT, HNAV_FLAG.DYNAMIC, true);
          else B.addEdge(stNodes[i - 1], hub, Math.max(4, (dw.fh || 12) * 1.5), HNAV_MODE.FOOT, HNAV_FLAG.DYNAMIC, true);
        }
        let prevR = -1;
        for (const q of rm.rs || []) {
          const r = q.r; if (!r) continue;
          const uR = B.addNode((r[0] + r[2]) * 0.5, ry, (r[1] + r[3]) * 0.5, HNAV_MODE.FOOT, HNAV_TIER.MICRO);
          B.addEdge(hub, uR, 0, HNAV_MODE.FOOT, HNAV_FLAG.DYNAMIC, true);
          if (prevR >= 0) B.addEdge(prevR, uR, 0, HNAV_MODE.FOOT, HNAV_FLAG.DYNAMIC, true);
          prevR = uR;
        }
      }
    } else if (Array.isArray(b.rooms)) {
      let prevR = uDoor;
      for (const r of b.rooms) {
        const rx = Array.isArray(r) ? (r[0] + r[2]) * 0.5 : r.x, rz = Array.isArray(r) ? (r[1] + r[3]) * 0.5 : r.z;
        const ry = !Array.isArray(r) && r.y != null ? r.y : dy;
        const uR = B.addNode(rx, ry, rz, HNAV_MODE.FOOT, HNAV_TIER.MICRO);
        B.addEdge(r.fromDoor ? uDoor : prevR, uR, 0, HNAV_MODE.FOOT, HNAV_FLAG.DYNAMIC, true);
        prevR = uR;
      }
    }
    if (!own) return uDoor;
    const G = B.finish();
    this.initVer(G, L);
    return G;
  },

  // Snapshots column brick versions (col.ver) and validates initial clearance on dynamic edges
  initVer(G, L) {
    if (!G || !L || !L.cols) return;
    const vm = G._colVer = new Map();
    for (const [k, col] of L.cols) if (col && col.ver) vm.set(k, new Uint32Array(col.ver));
    for (let e = 0; e < G.nE; e++) {
      if (!(G.eFlag[e] & HNAV_FLAG.DYNAMIC)) continue;
      const u = G.eFrom[e], v = G.eTo[e];
      if (this._edgeBlocked(L, G.nx[u], G.ny[u], G.nz[u], G.nx[v], G.ny[v], G.nz[v])) G.blocked[e >>> 5] |= (1 << (e & 31));
    }
  },

  // Incrementally re-validates ONLY edges touching columns & vertical bricks whose col.ver changed
  syncEdits(G, L, x0, z0, x1, z1) {
    if (!G || !G.nE || !L || !L.cols) { if (G) G._lastChecked = 0; return 0; }
    const lx0 = Math.min(x0, x1), lx1 = Math.max(x0, x1), lz0 = Math.min(z0, z1), lz1 = Math.max(z0, z1);
    const cx0 = Math.floor(lx0) >> 4, cx1 = Math.floor(lx1) >> 4, cz0 = Math.floor(lz0) >> 4, cz1 = Math.floor(lz1) >> 4;
    const vm = G._colVer || (G._colVer = new Map()), dirty = new Map();
    for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) {
      const ck = this._ckey(cx, cz), col = L.cols.get(ck); if (!col) continue;
      const ver = col.ver, prev = vm.get(ck);
      let mask = 0;
      for (let cy = 0; cy < 24; cy++) {
        const cv = ver ? ver[cy] : 0, pv = prev ? prev[cy] : 0;
        if (cv !== pv) mask |= (1 << cy);
      }
      if (mask) {
        dirty.set(ck, mask);
        vm.set(ck, ver ? new Uint32Array(ver) : new Uint32Array(24));
      } else if (!prev && ver) vm.set(ck, new Uint32Array(ver));
    }
    G._lastChecked = 0;
    if (!dirty.size) return 0;
    let changed = 0;
    for (let e = 0; e < G.nE; e++) {
      const u = G.eFrom[e], v = G.eTo[e];
      const ax = Math.min(G.nx[u], G.nx[v]), bx = Math.max(G.nx[u], G.nx[v]);
      const az = Math.min(G.nz[u], G.nz[v]), bz = Math.max(G.nz[u], G.nz[v]);
      if (bx < lx0 || ax > lx1 || bz < lz0 || az > lz1) continue;
      const yLo = Math.max(0, (Math.floor(Math.min(G.ny[u], G.ny[v])) - 2) >> 4);
      const yHi = Math.min(23, (Math.ceil(Math.max(G.ny[u], G.ny[v])) + 8) >> 4);
      let yMask = 0; for (let cy = yLo; cy <= yHi; cy++) yMask |= (1 << cy);
      let hitDirty = false;
      for (let cz = (Math.floor(az) >> 4); cz <= (Math.floor(bz) >> 4) && !hitDirty; cz++)
        for (let cx = (Math.floor(ax) >> 4); cx <= (Math.floor(bx) >> 4); cx++) {
          const dm = dirty.get(this._ckey(cx, cz));
          if (dm && (dm & yMask)) { hitDirty = true; break; }
        }
      if (!hitDirty) continue;
      G._lastChecked++;
      const blk = this._edgeBlocked(L, G.nx[u], G.ny[u], G.nz[u], G.nx[v], G.ny[v], G.nz[v]);
      const w = e >>> 5, bit = 1 << (e & 31), was = (G.blocked[w] & bit) !== 0;
      if (blk !== was) { if (blk) G.blocked[w] |= bit; else G.blocked[w] &= ~bit; changed++; }
    }
    return changed;
  },

  // Assembles & caches a multi-tier HNavGraph for a world corridor [x0, z0] -> [x1, z1]
  graphFor(L, x0, z0, x1, z1, modeMask = HNAV_MODE.WHEELS, opts = null) {
    const T = L && L.T ? L.T : L; if (!T) return null;
    const pad = (opts && opts.pad) || Math.max(3600, Math.min(6400, Math.hypot(x1 - x0, z1 - z0) * 0.6 + 3200));
    const q = ST_G;
    const bx0 = Math.floor((Math.min(x0, x1) - pad) / q) * q, bx1 = Math.ceil((Math.max(x0, x1) + pad) / q) * q;
    const bz0 = Math.floor((Math.min(z0, z1) - pad) / q) * q, bz1 = Math.ceil((Math.max(z0, z1) + pad) / q) * q;
    const useBlocks = !opts || opts.blocks !== false;
    let map = this._cache.get(T); if (!map) this._cache.set(T, map = new Map());
    const ck = bx0 + ',' + bz0 + ',' + bx1 + ',' + bz1 + ':' + (useBlocks ? 1 : 0) + ':' + (modeMask & (HNAV_MODE.RAIL | HNAV_MODE.HULL | HNAV_MODE.WING));
    let G = map.get(ck); if (G) return G;
    const B = this.builder(2048, 8192), blkSet = new Set();
    if (useBlocks && typeof Settle !== 'undefined' && Settle.on && L && L.T) {
      const settles = Settle.over(T, Math.min(x0, x1) - 600, Math.min(z0, z1) - 600, Math.max(x0, x1) + 600, Math.max(z0, z1) + 600, []);
      for (const s of settles) {
        const nearEnd = Math.hypot(x0 - s.x, z0 - s.z) < s.R + 400 || Math.hypot(x1 - s.x, z1 - s.z) < s.R + 400;
        if (!nearEnd && !s.plan && !(opts && opts.full)) continue;
        const P = Settle.plan(L, s), hd = P ? this.blockData(L, s, P) : null;
        if (hd && hd.tg && hd.tg.N.length) { blkSet.add(s.gx + ',' + s.gz); this.buildBlock(L, s, P, B); }
      }
    }
    this.buildMacro(T, bx0, bz0, bx1, bz1, B, blkSet, modeMask);
    G = B.finish();
    if (map.size > 12) map.delete(map.keys().next().value);
    map.set(ck, G);
    return G;
  },

  // Unified multi-modal router: returns { ok, pts, legs: [{ mode, pts, len }], len, cost }
  route(L, x0, z0, x1, z1, opts = null) {
    const o = typeof opts === 'number' ? { mode: opts } : (opts || {});
    const modeMask = o.mode || o.modeMask || HNAV_MODE.WHEELS;
    const xfer = o.transferPenalty != null ? o.transferPenalty : 25;
    const maxVis = o.maxVis || 65536, maxSnap = o.maxSnap || 3200;
    const G = o.graph || this.graphFor(L, x0, z0, x1, z1, modeMask, o);
    if (!G || !G.nN) return { ok: false, pts: [], legs: [], len: 0, cost: Infinity };
    const snapM = (modeMask & HNAV_MODE.FOOT) ? HNAV_MODE.FOOT : modeMask;
    let s = this.nearest(G, x0, z0, snapM, maxSnap); if (s < 0 && snapM !== modeMask) s = this.nearest(G, x0, z0, modeMask, maxSnap);
    let d = this.nearest(G, x1, z1, snapM, maxSnap); if (d < 0 && snapM !== modeMask) d = this.nearest(G, x1, z1, modeMask, maxSnap);
    if (s < 0 || d < 0) return { ok: false, pts: [], legs: [], len: 0, cost: Infinity };
    const R = this.solve(G, s, d, modeMask, maxVis, xfer);
    if (!R) return { ok: false, pts: [], legs: [], len: 0, cost: Infinity };
    const nodes = R.nodes, modes = R.modes, pts = [], legs = [];
    const pushPt = (arr, px, pz) => {
      const last = arr[arr.length - 1];
      if (!last || Math.hypot(px - last[0], pz - last[1]) > 0.05) arr.push([px, pz]);
    };
    pushPt(pts, x0, z0);
    let curM = modes[0] || (modeMask & -modeMask), curPts = [[x0, z0]];
    for (let i = 0; i < nodes.length; i++) {
      const id = nodes[i], px = G.nx[id], pz = G.nz[id], em = modes[i] || curM;
      const mBit = em & -em;
      if (i > 0 && mBit !== curM) {
        let lLen = 0; for (let k = 1; k < curPts.length; k++) lLen += Math.hypot(curPts[k][0] - curPts[k - 1][0], curPts[k][1] - curPts[k - 1][1]);
        if (curPts.length > 1) legs.push({ mode: curM, pts: curPts, len: lLen });
        curPts = [curPts[curPts.length - 1].slice()]; curM = mBit;
      }
      pushPt(pts, px, pz); pushPt(curPts, px, pz);
    }
    pushPt(pts, x1, z1); pushPt(curPts, x1, z1);
    let lastLen = 0; for (let k = 1; k < curPts.length; k++) lastLen += Math.hypot(curPts[k][0] - curPts[k - 1][0], curPts[k][1] - curPts[k - 1][1]);
    if (curPts.length > 1 || !legs.length) legs.push({ mode: curM, pts: curPts, len: lastLen });
    let totalLen = 0; for (let k = 1; k < pts.length; k++) totalLen += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    const accCost = Math.hypot(G.nx[s] - x0, G.nz[s] - z0) + Math.hypot(x1 - G.nx[d], z1 - G.nz[d]);
    return { ok: true, pts, legs, len: totalLen, cost: R.cost + accCost };
  },

  // Worker-executable job handler (supports structured route/pack messages and Facts 'hnav' transport)
  workerJob(T, msg) {
    const L = T && T.T ? T : (typeof LodPool !== 'undefined' && LodPool.lands ? [...LodPool.lands.values()].find(w => w.T === T) || { T } : { T });
    if (typeof msg === 'string') {
      const p = msg.split(',').map(Number);
      return this.route(L, p[0], p[1], p[2], p[3], { mode: p[4] || HNAV_MODE.WHEELS, transferPenalty: p[5] != null && !isNaN(p[5]) ? p[5] : 25, full: !!p[6] });
    }
    if (!msg) return null;
    if (msg.cmd === 'pack') {
      const G = this.graphFor(L, msg.x0, msg.z0, msg.x1, msg.z1, msg.mode || HNAV_MODE.ALL, msg);
      return G ? { buf: this.packGraph(G), nN: G.nN, nE: G.nE } : null;
    }
    return this.route(L, msg.x0, msg.z0, msg.x1, msg.z1, msg);
  },

  canWorker(L) {
    if (!L || IN_WORKER || typeof LodPool === 'undefined') return false;
    if (LodPool.ok && LodPool.askNav) return true;
    return typeof Facts !== 'undefined' && !!Facts.kinds.hnav && !!L.inf && !!LodPool.use(L);
  },

  _onFact(T, req, mode, r) {
    const cb = this._wait.get(req);
    if (cb) { this._wait.delete(req); cb(r); }
  },

  ask(L, x0, z0, x1, z1, modeMask = HNAV_MODE.WHEELS, opts = null) {
    if (L && !IN_WORKER && typeof LodPool !== 'undefined' && LodPool.ok && LodPool.askNav) {
      return LodPool.askNav(L, x0, z0, x1, z1, modeMask, opts);
    }
    if (this.canWorker(L)) {
      const xf = opts && opts.transferPenalty != null ? opts.transferPenalty : 25;
      const req = [Math.round(x0), Math.round(z0), Math.round(x1), Math.round(z1), modeMask, xf, opts && opts.full ? 1 : 0].join(',');
      const got = Facts.get('hnav', req, 0, L, -1e6);
      if (got !== undefined) return Promise.resolve(got);
      return new Promise(res => { this._wait.set(req, res); });
    }
    return Promise.resolve(this.route(L, x0, z0, x1, z1, Object.assign({ mode: modeMask }, opts)));
  },
};
if (typeof Facts !== 'undefined' && Facts.kind) {
  Facts.kind('hnav', (T, req) => HNav.workerJob(T, req), (T, req, m, r) => HNav._onFact(T, req, m, r), null, () => -1e6);
}

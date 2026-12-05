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

  //Packs an HNavGraph into an immutable Lv ArrayBuffer
  packGraph(G) {
    return Lv.pack(1, [G.nx, G.ny, G.nz, G.nMode, G.nTier, G.head, G.eFrom, G.eTo, G.eNext, G.eCost, G.eMode, G.eFlag]);
  },

  unpackGraph(buf) {
    const r = Lv.unpack(buf); if (!r || r.secs.length < 12) return null;
    const s = r.secs, nN = s[0].length, nE = s[6].length;
    return {
      nN, nE, nx: s[0], ny: s[1], nz: s[2], nMode: s[3], nTier: s[4], head: s[5],
      eFrom: s[6], eTo: s[7], eNext: s[8], eCost: s[9], eMode: s[10], eFlag: s[11],
      blocked: new Uint32Array((nE + 31) >>> 5),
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

  // Marks or clears dynamic blocked state on edges touching an edited voxel box
  invalidateBox(G, x0, z0, x1, z1, isBlockedFn) {
    if (!G || !G.nE) return 0;
    let changed = 0;
    for (let e = 0; e < G.nE; e++) {
      const u = G.eFrom[e], v = G.eTo[e];
      const ax = Math.min(G.nx[u], G.nx[v]), bx = Math.max(G.nx[u], G.nx[v]);
      const az = Math.min(G.nz[u], G.nz[v]), bz = Math.max(G.nz[u], G.nz[v]);
      if (bx < x0 || ax > x1 || bz < z0 || az > z1) continue;
      const blk = isBlockedFn ? !!isBlockedFn(G.nx[u], G.ny[u], G.nz[u], G.nx[v], G.ny[v], G.nz[v], G.eMode[e]) : false;
      const w = e >>> 5, bit = 1 << (e & 31), was = (G.blocked[w] & bit) !== 0;
      if (blk !== was) { if (blk) G.blocked[w] |= bit; else G.blocked[w] &= ~bit; changed++; }
    }
    return changed;
  },

  // Zero-GC binary min-heap A* multi-modal pathfinder over HNavGraph
  solve(G, src, dst, modeMask = HNAV_MODE.WHEELS, maxVis = 32768, transferPenalty = 25) {
    if (!G || src < 0 || dst < 0 || src >= G.nN || dst >= G.nN) return null;
    if (src === dst) return { nodes: [src], pts: [G.nx[src], G.ny[src], G.nz[src]], cost: 0, modes: [modeMask] };
    const N = G.nN;
    if (!this._gScore || this._gScore.length < N) {
      const cap = Math.max(N, 4096);
      this._gScore = new Float32Array(cap);
      this._parent = new Int32Array(cap);
      this._pEdge = new Int32Array(cap);
      this._seen = new Uint32Array(cap);
      this._heapN = new Int32Array(cap * 2);
      this._heapF = new Float32Array(cap * 2);
    }
    const gScore = this._gScore, parent = this._parent, pEdge = this._pEdge, seen = this._seen;
    const heapN = this._heapN, heapF = this._heapF;
    const stamp = (this._stamp = ((this._stamp || 0) + 1) >>> 0) || 1;

    const tx = G.nx[dst], tz = G.nz[dst], hScale = (modeMask & (HNAV_MODE.WING | HNAV_MODE.RAIL)) ? 0.35 : 0.85;
    let hLen = 0;
    const push = (u, f) => {
      let i = hLen++;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapF[p] <= f) break;
        heapN[i] = heapN[p]; heapF[i] = heapF[p]; i = p;
      }
      heapN[i] = u; heapF[i] = f;
    };
    const pop = () => {
      const top = heapN[0], n = --hLen;
      if (n > 0) {
        const u = heapN[n], f = heapF[n]; let i = 0;
        while ((i << 1) + 1 < n) {
          let c = (i << 1) + 1;
          if (c + 1 < n && heapF[c + 1] < heapF[c]) c++;
          if (f <= heapF[c]) break;
          heapN[i] = heapN[c]; heapF[i] = heapF[c]; i = c;
        }
        heapN[i] = u; heapF[i] = f;
      }
      return top;
    };

    seen[src] = stamp; gScore[src] = 0; parent[src] = -1; pEdge[src] = -1;
    push(src, Math.hypot(tx - G.nx[src], tz - G.nz[src]) * hScale);

    let vis = 0, found = false;
    while (hLen > 0 && vis < maxVis) {
      const u = pop();
      if (u === dst) { found = true; break; }
      vis++;
      const gu = gScore[u], prevE = pEdge[u], prevMode = prevE >= 0 ? G.eMode[prevE] : modeMask;
      for (let e = G.head[u]; e >= 0; e = G.eNext[e]) {
        const em = G.eMode[e] & modeMask;
        if (!em) continue;
        if (G.blocked[e >>> 5] & (1 << (e & 31))) continue;
        const v = G.eTo[e];
        const xfer = (prevMode & em) ? 0 : transferPenalty;
        const ng = gu + G.eCost[e] + xfer;
        if (seen[v] !== stamp || ng < gScore[v]) {
          seen[v] = stamp; gScore[v] = ng; parent[v] = u; pEdge[v] = e;
          push(v, ng + Math.hypot(tx - G.nx[v], tz - G.nz[v]) * hScale);
        }
      }
    }
    if (!found) return null;

    const nodes = [], modes = [];
    for (let cur = dst; cur >= 0; cur = parent[cur]) {
      nodes.push(cur);
      modes.push(pEdge[cur] >= 0 ? (G.eMode[pEdge[cur]] & modeMask) : modeMask);
    }
    nodes.reverse(); modes.reverse();
    const pts = new Float32Array(nodes.length * 3);
    for (let i = 0; i < nodes.length; i++) {
      const id = nodes[i];
      pts[i * 3] = G.nx[id]; pts[i * 3 + 1] = G.ny[id]; pts[i * 3 + 2] = G.nz[id];
    }
    return { nodes, pts, modes, cost: gScore[dst] };
  },

  // Welds Lv.edge border ports between neighbouring chunks by canonical quantized world coordinate key
  portKey(ax, x, z, mode) {
    return ax + ':' + Math.round(x * 0.5) + ':' + Math.round(z * 0.5) + ':' + mode;
  },

  // Asynchronous route request: executes in LodPool worker when available (0 ms frame time), falls back cleanly in Node/tests
  ask(L, x0, z0, x1, z1, modeMask = HNAV_MODE.WHEELS) {
    if (L && !IN_WORKER && typeof LodPool !== 'undefined' && LodPool.ok && LodPool.askNav) {
      return LodPool.askNav(L, x0, z0, x1, z1, modeMask);
    }
    const T = L && L.T ? L.T : L;
    const G = this.graphFor ? this.graphFor(T, x0, z0, x1, z1, modeMask) : null;
    if (!G) return Promise.resolve(null);
    const s = this.nearest(G, x0, z0, modeMask), d = this.nearest(G, x1, z1, modeMask);
    return Promise.resolve(this.solve(G, s, d, modeMask));
  },
};

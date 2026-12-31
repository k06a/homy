// ---------- what a border carries: the ports of the network and the water along it (Lv.edge, docs/WORLDGEN.md rule 9) ----------
// Two pieces of the world that are made apart (two cells of the settlement lattice, a town and the road that reaches it) meet along a
// border. Whatever crosses it is named once, in the record of the border, from what the level above already decided (the lines of the
// network with their heights, the natural land with its water); each side builds up to that record and nothing else crosses.
//  · Edge 'cross' of level B: the border between two settlement cells (320 m).
//      ports: [{ k: 'road' | 'rail' | 'foot', c: class, id: the line, f: 0 on the ground | 1 a deck | 2 a tunnel,
//                t0, t1: the cells of the border under the carriageway (from the border's start),
//                y: the height of the line at t0, t0 + EDGE_YS, …, t1 }]   (Edge.y(port, t) reads it)
//      wet:   [{ t0, t1, y }]  the natural water along the border and its level
//  · Edge.gates(T, s): the same for the border of a settlement: where each road and path of the network hands over to a street.
// Plain data throughout (numbers and strings): a record can go to a worker or to the disk as it is.
// The seam test (tools/seam.test.mjs) walks the borders of many worlds: a port is built on both sides at one height, a built road at a
// border is a port, water stands at one level on both sides and where the record says.
const EDGE_YS = 8;   // the step the height of a port is sampled at (cells)
const Edge = {
  // the height of a port at the cell t of its border
  y(p, t) { const q = clamp((t - p.t0) / EDGE_YS, 0, p.y.length - 1), i = Math.min(p.y.length - 2, Math.floor(q)); if (i < 0) return p.y[0]; const e = i === p.y.length - 2 ? (p.t1 - p.t0 - i * EDGE_YS) / EDGE_YS : 1; return p.y[i] + (p.y[i + 1] - p.y[i]) * Math.min(1, (q - i) / (e || 1)); },
  // the spans of the segment (ax 0: x = L, z in [u0, u1); ax 1: z = L, x in [u0, u1)) that lie under the lines of the list.
  // The border runs between the columns L − 1 and L, so it is measured at L − ½. A point is under a line by the rule the land is laid by
  // (Span.apply): the piece of the line nearest to it beyond its width decides, with that piece's width (a railway is wider at its
  // platforms and on the side of its hall), and never inside the island of a roundabout (isl). inn: cells taken off the half width
  // (inn 2 gives the core of each port: the cells whose two columns both lie well inside the carriageway).
  ports(roads, ax, L, u0, u1, inn = 0, isl = null, gw = GENV.gw) {
    const P = [], lx = L - .5;
    for (const r of roads) {
      if (ax ? r.z0 > L || r.z1 < L - 1 || r.x0 >= u1 || r.x1 < u0 : r.x0 > L || r.x1 < L - 1 || r.z0 >= u1 || r.z1 < u0) continue;
      const C = RD_CLS[r.cls], pa = ax ? r.pz : r.px, pu = ax ? r.px : r.pz, hit = new Map();   // across the border, along it
      for (let i = 0; i + 1 < r.n; i++) {
        const Wm = r.wd ? Math.max(r.wd[i], r.w) : r.w, a0 = pa[i], a1 = pa[i + 1]; if (Math.min(a0, a1) - Wm > lx || Math.max(a0, a1) + Wm < lx) continue;
        const b0 = pu[i], b1 = pu[i + 1], da = a1 - a0, db = b1 - b0, dd = da * da + db * db || 1;
        for (let u = Math.max(u0, Math.floor(Math.min(b0, b1) - Wm)), ue = Math.min(u1 - 1, Math.ceil(Math.max(b0, b1) + Wm)); u <= ue; u++) {
          const t = clamp(((lx - a0) * da + (u - b0) * db) / dd, 0, 1), d = Math.hypot(lx - a0 - da * t, u - b0 - db * t), x = ax ? u : lx, z = ax ? lx : u;
          const sd = d - Rail.sAt(r, i, x, z, gw), o = hit.get(u); if (o && o.s <= sd) continue;
          hit.set(u, { s: sd, d, i, t, W: r.wd ? (r.ws ? Rail.wAt(r, i, x, z) : r.wd[i]) : C.w });
        }
      }
      const U = [];
      for (const [u, o] of hit) {
        if (o.d > o.W - inn) continue;
        if (isl) { const x = ax ? u : lx, z = ax ? lx : u; if (isl.some(q => (x - q.x) * (x - q.x) + (z - q.z) * (z - q.z) < (q.ri + inn) * (q.ri + inn))) continue; }
        const i = o.i, t = o.t, tn = r.tn ? r.tn[i] + (r.tn[i + 1] - r.tn[i]) * t >= .5 : r.rtun ? !!(r.rtun[i] && r.rtun[i + 1]) : false;
        o.y = r.hy[i] + (r.hy[i + 1] - r.hy[i]) * t; o.f = tn ? 2 : r.br[i] + (r.br[i + 1] - r.br[i]) * t >= .5 ? 1 : 0; U.push(u);
      }
      if (!U.length) continue;
      U.sort((a, b) => a - b); const k = r.rail ? 'rail' : C.foot ? 'foot' : 'road';
      for (let q = 0; q < U.length;) {
        let e = q; while (e + 1 < U.length && U[e + 1] === U[e] + 1 && hit.get(U[e + 1]).f === hit.get(U[q]).f) e++;
        const y = []; for (let v = q; v < e; v += EDGE_YS) y.push(Math.round(hit.get(U[v]).y * 100) / 100); y.push(Math.round(hit.get(U[e]).y * 100) / 100);
        P.push({ k, c: r.cls, id: String(r.key), f: hit.get(U[q]).f, t0: U[q] - u0, t1: U[e] - u0, y });
        q = e + 1;
      }
    }
    return P.sort((a, b) => a.t0 - b.t0 || a.t1 - b.t1 || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) || a.f - b.f);
  },
  // the natural water along the segment: the land before anything is built on it (Terr.natC), so no cutting, pad or embankment
  // decides where water stands. Read on the two columns of the border (L − 1 and L); a span ends where the level changes.
  // (The brooks below the waterfalls are not in it yet: Terr.at lays them, and they are checked for one level on both sides only.)
  wet(T, ax, L, u0, u1) {
    const q0 = T.q, w0 = WL, S = []; T.q = 0; let cur = null;
    for (let u = u0; u < u1; u++) {
      let y = -1; for (const a of [L - 1, L]) { const h = ax ? T.natC(u, a) : T.natC(a, u), v = T.cl ? T.cl : Math.floor(h) < T.wl ? T.wl : -1; if (v > y) y = v; }
      if (y < 0) { cur = null; continue; }
      if (cur && cur.y === y) cur.t1 = u - u0; else S.push(cur = { t0: u - u0, t1: u - u0, y });
    }
    T.q = q0; WL = w0; return S;
  },
  // the record of the border between two settlement cells
  cross(T, ax, i, j) {
    const bx0 = i * ST_G, bz0 = j * ST_G;
    Lv.get(T, 'dist', Lv.idx('dist', bx0), Lv.idx('dist', bz0));
    Lv.get(T, 'region', Lv.idx('region', bx0), Lv.idx('region', bz0));
    const L = (ax ? j : i) * ST_G, u0 = (ax ? i : j) * ST_G, u1 = u0 + ST_G; let A = null;
    if (Roads.ok(T)) { const N = T._rn || Roads.init(T), q0 = T.q, w0 = WL; T.q = 0; A = ax ? Roads.all(T, N, u0, L - 1, u1 - 1, L) : Roads.all(T, N, L - 1, u0, L, u1 - 1); T.q = q0; WL = w0; }
    return { ax, x0: i * ST_G, z0: j * ST_G, s: ST_G, ports: A ? this.ports(A.roads, ax, L, u0, u1, 0, A.isl, T.gw) : [], wet: this.wet(T, ax, L, u0, u1) };
  },
  pack(e) {
    const meta = Int32Array.from([e.ax, e.x0, e.z0, e.s]);
    const nP = e.ports.length, pMeta = new Int32Array(nP * 6), pYs = [], idLens = new Uint16Array(nP), idChars = [];
    for (let i = 0; i < nP; i++) {
      const p = e.ports[i], o = i * 6, kc = p.k === 'rail' ? 1 : p.k === 'foot' ? 2 : 0;
      pMeta[o] = kc; pMeta[o + 1] = p.c; pMeta[o + 2] = p.f; pMeta[o + 3] = p.t0; pMeta[o + 4] = p.t1; pMeta[o + 5] = p.y.length;
      for (let k = 0; k < p.y.length; k++) pYs.push(p.y[k]);
      idLens[i] = p.id.length;
      for (let k = 0; k < p.id.length; k++) idChars.push(p.id.charCodeAt(k) & 255);
    }
    const nW = e.wet.length, wet = new Float64Array(nW * 3);
    for (let i = 0; i < nW; i++) { const w = e.wet[i]; wet[i * 3] = w.t0; wet[i * 3 + 1] = w.t1; wet[i * 3 + 2] = w.y; }
    return Lv.pack(1, [meta, pMeta, new Float64Array(pYs), idLens, new Uint8Array(idChars), wet]);
  },
  unpack(buf) {
    const u = Lv.unpack(buf); if (!u || u.secs.length < 6) return null;
    const [meta, pMeta, pY, idLens, idBytes, wetA] = u.secs;
    const nP = idLens.length, ports = new Array(nP);
    let yOff = 0, cOff = 0;
    for (let i = 0; i < nP; i++) {
      const o = i * 6, k = pMeta[o] === 1 ? 'rail' : pMeta[o] === 2 ? 'foot' : 'road', yl = pMeta[o + 5], il = idLens[i];
      const y = new Array(yl); for (let q = 0; q < yl; q++) y[q] = pY[yOff++];
      let id = ''; for (let q = 0; q < il; q++) id += String.fromCharCode(idBytes[cOff++]);
      ports[i] = { k, c: pMeta[o + 1], id, f: pMeta[o + 2], t0: pMeta[o + 3], t1: pMeta[o + 4], y };
    }
    const nW = (wetA.length / 3) | 0, wet = new Array(nW);
    for (let i = 0; i < nW; i++) wet[i] = { t0: wetA[i * 3], t1: wetA[i * 3 + 1], y: wetA[i * 3 + 2] };
    return { ax: meta[0], x0: meta[1], z0: meta[2], s: meta[3], ports, wet };
  },
  // where the lines of the network end at the border of a settlement, in the plan: [{ k, r, x, z, j: the end of the line, o: the point before it }]. Who asks
  // only where (the net of the streets, HNav) asks here: the height of a line is made by its profile, all of its length with every line it
  // crosses, and a town with thirty footpaths paid half a second for heights nobody read
  ends(T, s) {
    if (!Roads.ok(T)) return []; const q0 = T.q, w0 = WL, G = []; T.q = 0; if (!T._rn) Roads.init(T);
    const add = (r, end, k) => { const j = end ? r.n - 1 : 0; G.push({ k, r, j, o: end ? r.n - 2 : 1, x: Math.round(r.px[j] * 100) / 100, z: Math.round(r.pz[j] * 100) / 100 }); };
    for (const e of Roads.into(T, s)) add(e.r, e.end, 'road');
    for (const f of Roads.feetInto(T, s)) add(f.r, f.r.px[0] === f.x && f.r.pz[0] === f.z ? 0 : 1, 'foot');
    T.q = q0; WL = w0; return G;
  },
  // the gates of a settlement: where a road, a railway or a footpath of the network ends at its border and its streets take over.
  // [{ k, c, id, x, z, y: the height the line arrives at, a: its heading into the settlement }]
  gates(T, s) {
    const N = Roads.ok(T) && (T._rn || Roads.init(T)), q0 = T.q, w0 = WL; T.q = 0;
    const G = this.ends(T, s).map(({ k, r, j, o, x, z }) => { if (r.cls === 5) Roads.fprof(T, r); else Roads.prof(T, N, r);
      return { k, c: r.cls, id: String(r.key), x, z, y: Math.round(r.hy[j] * 100) / 100, a: Math.round(Math.atan2(r.pz[j] - r.pz[o], r.px[j] - r.px[o]) * 1e4) / 1e4 }; });
    T.q = q0; WL = w0; return G;
  },
};
Lv.edge('cross', {
  lv: 'B',
  reads: { dist: LV_G, region: 4 * LV_G },
  pack: e => Edge.pack(e),
  unpack: b => Edge.unpack(b),
  make: (T, ax, i, j) => Edge.cross(T, ax, i, j),
});
const BlockRec = {
  // Level B ('block', 320 m): owns settlement plan, Epoch summary, keep-out mask, border portals & binary farRec
  mkBlock(T, gx, gz, x0, z0, s) {
    const sides = [0, 1, 2, 3].map(d => Lv.side(T, 'cross', gx, gz, d));
    const dists = [Lv.get(T, 'dist', Lv.idx('dist', x0), Lv.idx('dist', z0))];
    Lv.get(T, 'region', Lv.idx('region', x0), Lv.idx('region', z0));
    const KN = 40, KS = (s / KN) | 0, keep = new Uint8Array(KN * KN);
    const no = T.rdx0 > T.rdx1, hx0 = no ? -60 : T.rdx0 - 40, hx1 = no ? T.lx + 60 : T.rdx1 + 40;
    for (let j = 0; j < KN; j++) for (let i = 0; i < KN; i++) {
      const px = x0 + (i + 0.5) * KS, pz = z0 + (j + 0.5) * KS;
      if (px >= hx0 && px <= hx1 && pz >= ROAD.side0 - 20 && pz <= Math.max(T.lz + 40, SLOT + 20)) keep[j * KN + i] = 5;
    }
    for (const d of dists) if (d && d.pts && d.pts.length) {
      const pts = d.pts;
      for (let p = 0; p < pts.length; p += 5) {
        const px = pts[p], pz = pts[p + 2], w = pts[p + 3] + 24;
        if (px + w < x0 || px - w > x0 + s || pz + w < z0 || pz - w > z0 + s) continue;
        const i0 = Math.max(0, Math.floor((px - w - x0) / KS)), i1 = Math.min(KN - 1, Math.floor((px + w - x0) / KS));
        const j0 = Math.max(0, Math.floor((pz - w - z0) / KS)), j1 = Math.min(KN - 1, Math.floor((pz + w - z0) / KS));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!keep[j * KN + i]) keep[j * KN + i] = 4;
      }
    }
    const portals = [];
    for (let d = 0; d < 4; d++) {
      const e = sides[d]; if (!e) continue;
      for (const p of e.ports) {
        const t = (p.t0 + p.t1) * 0.5, px = e.ax ? e.x0 + t : e.x0, pz = e.ax ? e.z0 : e.z0 + t;
        portals.push(px, Edge.y(p, t), pz, d, p.c);
      }
    }
    const st = this.cell(T, gx, gz).s;
    let far = null, epoch = new Int32Array(9);
    if (st) {
      const L = T._L || this.planLand(T), P = this.plan(L, st);
      far = (T._fr && T._fr.get(this.fkey(st))) || this.farRec(L, st, P);
      (T._fr || (T._fr = new Map())).set(this.fkey(st), far);
      const stIdx = Math.max(0, Object.keys(ST_STYLES).indexOf(st.style));
      epoch = Int32Array.from([1, st.kind, stIdx, st.R, st.y, P.bld.length, P.homes.length, P.shops.length, P.ep ? P.ep.n || 1 : 1]);
      for (let j = 0; j < KN; j++) for (let i = 0; i < KN; i++) {
        if (keep[j * KN + i] >= 4) continue;
        const lx = Math.floor(x0 + (i + 0.5) * KS) - P.ox, lz = Math.floor(z0 + (j + 0.5) * KS) - P.oz;
        if (lx >= 0 && lz >= 0 && lx < P.S && lz < P.S) {
          const mv = P.m[lz * P.S + lx];
          if (mv === SM.BLD) keep[j * KN + i] = 3;
          else if (mv) keep[j * KN + i] = 2;
        }
      }
    }
    const meta = Int32Array.from([gx, gz, x0, z0, s, st ? 1 : 0]);
    const portArr = new Float32Array(portals);
    return { gx, gz, x0, z0, s, hasSettle: !!st, keep, epoch, portals: portArr, far, meta };
  },
  packBlock(r) {
    const fSecs = r.far ? this.farSecs(r.far) : [];
    return Lv.pack(1, [r.meta, r.keep, r.epoch, r.portals, ...fSecs]);
  },
  unpackBlock(buf) {
    const u = Lv.unpack(buf); if (!u || u.secs.length < 4) return null;
    const [meta, keep, epoch, portals] = u.secs;
    const far = meta[5] && u.secs.length >= 14 ? this.farFromSecs(u.secs.slice(4)) : null;
    return { gx: meta[0], gz: meta[1], x0: meta[2], z0: meta[3], s: meta[4], hasSettle: !!meta[5], keep, epoch, portals, far, meta };
  },
};
Object.assign(Settle, BlockRec);
Lv.def('block', {
  lv: 'B',
  reads: { cross: 0, dist: LV_G, region: LV_S.R },
  pack: r => Settle.packBlock(r),
  unpack: b => Settle.unpackBlock(b),
  make: (T, i, j, x0, z0, s) => Settle.mkBlock(T, i, j, x0, z0, s),
});

// ---------- karst: deep cave systems inside mountains and table lands ----------
// A cave of 31_terrforms.js is one tunnel behind a mouth. A karst system is a network: water that sank into the high ground found its
// way down through the rock to a spring at the foot of the hill, and the caves are the ways it took. The method is that of Paris et al.,
// "Synthesizing Geologically Coherent Cave Networks" (Computer Graphics Forum 2021), cut down to what a voxel world needs:
//   · the rock is sampled at nodes (a jittered grid, KARST_S apart) on a few inception horizons: beds a cave likes to follow, one above
//     another, all dipping the same gentle way;
//   · every node takes one horizon (the highest its rock allows, held down in places, never more than one above a neighbour), so the
//     network is one sheet climbing inwards in terraces; a node joins its neighbours: a gallery on the same horizon, a stair to the
//     next one (every link can be walked, the only shaft is the pit); the cost of a link is its length times the tightness of the rock there (a hash) and less along the
//     fractures of the massif than across them (anisotropy), so galleries run in families of one heading as in a real cave survey;
//   · the spring is where the lowest horizon comes out on the hillside; the sinks are a pit open to the sky on the highest ground and a
//     few chambers deep inside; the network is the union of the cheapest ways from each of them to the spring (one Dijkstra from the
//     spring), so passages merge on the way down like the branches of a river.
// The result has the form of every other cave ({ n: [x, y, z, r, …] spheres, the box, the mouth }), so Land.gen carves it with the same
// code; `b` holds a basin per sphere: 0 dry, else the share of the radius that is a pool below the floor (a chamber lake, the stream of
// the lowest gallery, the plunge pool under the pit).
// A system belongs to one cell of the KARST_G grid and never leaves it, so a column asks its own cell only. It is a pure function of the
// seed and the cell; the land above it is not changed (heights, roads and towns are the same with and without it).
const KARST_G = 832, KARST_R = 300, KARST_S = 44;
const KARST_KEEP = { part: .1, low: .7 };   // what the cave cells of a thread may hold: this part of its share for the land (Mem.share), and how far down a trim takes them
Object.assign(Terr.prototype, {
  // the system whose box touches the rectangle, pushed to out (Terr.caves)
  karsts(x0, z0, x1, z1, out) {
    if (this.hole) return out;
    const G = KARST_G, M = this.gw >= DEEP_GW ? DEEP_M : 0;   // (the passages of the deep reach over the border of their cell by a radius)
    for (let gz = Math.floor((z0 - M) / G); gz <= Math.floor((z1 + M) / G); gz++) for (let gx = Math.floor((x0 - M) / G); gx <= Math.floor((x1 + M) / G); gx++) {
      const c = this.karst(gx, gz); if (c && c.x1 >= x0 && c.x0 <= x1 && c.z1 >= z0 && c.z0 <= z1) out.push(c);
    }
    return out;
  },
  karst(gx, gz) {
    const kc = this.kc || (this.kc = new Map()), key = (gx + 32768) * 65536 + (gz + 32768); let c = kc.get(key);
    if (c === undefined) { const q = this.q; this.q = 0; c = this.gw >= DEEP_GW ? this.deepMake(gx, gz) : this.karstMake(gx, gz); this.q = q; if (kc.size > 400) { kc.clear(); this.kb = 0; }
      if (c) this.kb = (this.kb || 0) + (c.nb = 8 * (c.n.length + c.b.length * 3 + c.f.length) + 300 * (c.ways ? c.ways.length : 0)); kc.set(key, c); }
    if (c) c.t = this.kt = (this.kt || 0) + 1;
    return c;
  },
  // A cell of the endless caves is 60 to 170 KB, and a thread that makes far tiles all over a long view met four hundred of them (47 MB of a
  // phone's 65). Like the buckets of the road cells (Roads.fit): over `cap` bytes the cells looked up longest ago go, down to KARST_KEEP.low
  // of it. A cell is a function of the seed and its place, so one that is asked again is made again, the same
  karstFit(cap) {
    const kc = this.kc; if (!kc || !(this.kb > cap)) return 0; let cut = 0;
    for (const [k, c] of [...kc].filter(e => e[1]).sort((a, b) => a[1].t - b[1].t)) { if (this.kb <= cap * KARST_KEEP.low) break; kc.delete(k); this.kb -= c.nb; cut++; }
    return cut;
  },
  karstMake(gx, gz) {
    const G = KARST_G, S = KARST_S, s = this.s, H = k => hash2(gx, gz, s + 700 + k);
    if (H(0) > .6) return null;
    const cx = Math.round((gx + .5 + (H(1) - .5) * .2) * G), cz = Math.round((gz + .5 + (H(2) - .5) * .2) * G), hx = this.lx / 2, hz = this.lz / 2;
    if (Math.hypot(cx - hx, cz - hz) < (this.hcv ? 420 : 1000) + KARST_R) return null;
    // a cheap look first: is there high ground here at all (five points of the land as the coarse levels see it)
    { let hi = 0; for (let i = 0; i < 9; i++) hi = Math.max(hi, this.natC(cx + (i % 3 - 1) * 170, cz + ((i / 3 | 0) - 1) * 170)); if (hi < WL0 + 70) return null; }
    // ---- the nodes: a jittered grid over the disc, the surface above each ----
    const N = Math.floor(KARST_R / S), W = 2 * N + 1, nn = W * W, px = new Float32Array(nn), pz = new Float32Array(nn), hs = new Float32Array(nn);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const o = j * W + i, x = cx + (i - N) * S + Math.round((hash2(gx * 131 + i, gz * 131 + j, s + 711) - .5) * S * .6), z = cz + (j - N) * S + Math.round((hash2(gx * 131 + i, gz * 131 + j, s + 712) - .5) * S * .6);
      px[o] = x; pz[o] = z; hs[o] = -1;
      if (Math.hypot(x - cx, z - cz) > KARST_R - 14 || Math.hypot(x - hx, z - hz) < 300) continue;
      const h = this.at(x, z); if (this.flat > 0 || this.pool || this.lf === 4 || this.cl || this.tn || this.rtn || this.vo || h < this.wl + 3) continue;
      hs[o] = h;
    }
    // ---- the horizons: level y0 + k·dy, dipping by (tx, tz) ----
    const y0 = WL0 + 9 + H(3) * 6, dy = 25 + H(4) * 8, ta = H(5) * TAU, tk = .012 + H(6) * .02, tx = Math.cos(ta) * tk, tz = Math.sin(ta) * tk, K = 6;
    const fa = H(7) * Math.PI, fx = Math.cos(fa), fz = Math.sin(fa);   // the fractures of the massif: galleries are cheaper along them
    const ly = (o, k) => y0 + k * dy + (px[o] - cx) * tx + (pz[o] - cz) * tz;
    const ok = (o, k) => hs[o] >= 0 && ly(o, k) + 17 < hs[o] && ly(o, k) + 12 < LSY - 8;   // a roof of rock over the gallery
    let deep = 0; for (let o = 0; o < nn; o++) if (ok(o, 1)) deep++;
    if (deep < 6) return null;
    // ---- the spring: a node of the lowest horizon next to ground that lies below the gallery (the hillside), the one a hash picks ----
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
    let sp = -1, so = -1, sb = 2;
    for (let j = 1; j < W - 1; j++) for (let i = 1; i < W - 1; i++) {
      const o = j * W + i; if (!ok(o, 0)) continue;
      for (let d = 0; d < 4; d++) { const p = o + nb[d][0] + nb[d][1] * W; if (hs[p] < 0 || hs[p] > ly(o, 0) - 2 || hs[p] < WL0 + 4) continue; const r = hash2(o, d, s + 720 + gx * 7 + gz * 13); if (r < sb) { sb = r; sp = o; so = p; } }
    }
    if (sp < 0) return null;
    // ---- one horizon per node: the highest its rock allows, held down in places by a slow noise (a deep basin under high ground), and
    // never more than one above a neighbour. The network is then one sheet that climbs inwards in terraces: no passage lies over
    // another, so every floor is whole and every link can be walked ----
    const lev = new Int8Array(nn).fill(-1);
    for (let o = 0; o < nn; o++) { if (!ok(o, 0)) continue; let k = 0; while (k + 1 < K && ok(o, k + 1)) k++; lev[o] = Math.min(k, Math.floor(vnoise(px[o] / 150, pz[o] / 150, s + 735) * 1.7 * K)); }
    lev[sp] = 0;
    for (let ch = true; ch;) { ch = false; for (let o = 0; o < nn; o++) { if (lev[o] < 1) continue; const i = o % W, j = (o / W) | 0; let m = 99;
      for (let d = 0; d < 8; d++) { const ni = i + nb[d][0], nj = j + nb[d][1]; if (ni < 0 || nj < 0 || ni >= W || nj >= W) continue; const l = lev[nj * W + ni]; if (l >= 0 && l < m) m = l; }
      if (m < 99 && lev[o] > m + 1) { lev[o] = m + 1; ch = true; } } }
    const ny = o => ly(o, lev[o]);
    // ---- the cheapest ways to the spring (Dijkstra over the nodes). Of the two diagonals of a square of nodes only one is a link (a hash
    // picks it), so two links never cross ----
    const D = new Float32Array(nn).fill(1e9), P = new Int32Array(nn).fill(-1), done = new Uint8Array(nn), tight = (a, b) => .55 + 1.5 * hash2(Math.min(a, b), Math.max(a, b), s + 730);
    D[sp] = 0;
    for (;;) {
      let v = -1, bd = 1e9; for (let o = 0; o < nn; o++) if (!done[o] && D[o] < bd) { bd = D[o]; v = o; }
      if (v < 0) break; done[v] = 1; const i = v % W, j = (v / W) | 0;
      for (let d = 0; d < 8; d++) {
        const ni = i + nb[d][0], nj = j + nb[d][1]; if (ni < 0 || nj < 0 || ni >= W || nj >= W) continue;
        const p = nj * W + ni; if (lev[p] < 0 || done[p]) continue;
        if (d > 3) { const qi = Math.min(i, ni), qj = Math.min(j, nj), main = (ni - i) * (nj - j) > 0; if ((hash2(qi + gx * 131, qj + gz * 131, s + 731) < .5) !== main) continue; }
        const ex = px[p] - px[v], ez = pz[p] - pz[v], len = Math.hypot(ex, ez), al = Math.abs(ex * fx + ez * fz) / len;
        if (lev[p] !== lev[v] && len < dy * 1.35) continue;   // a passage to another horizon is no steeper than a stair (3 up in 4 along)
        const dd = bd + len * tight(v, p) * (1.45 - .9 * al) * (lev[p] !== lev[v] ? 2.1 : 1); if (dd < D[p]) { D[p] = dd; P[p] = v; }
      }
    }
    // ---- the sinks: the pit (the highest horizon reached, far from the spring) and the chambers ----
    let pit = -1, pb = -1; const halls = [];
    for (let o = 0; o < nn; o++) { if (!done[o] || lev[o] < 1) continue; const sc = lev[o] * 2 + hash2(o, 1, s + 740) + Math.min(2, D[o] / 500); if (sc > pb) { pb = sc; pit = o; } }
    if (pit < 0) return null;
    for (let t = 0, n = 3 + Math.floor(H(8) * 4); t < 40 && halls.length < n; t++) {
      const o = Math.floor(hash2(t, 1, s + 750 + gx * 31 + gz * 17) * nn);
      if (done[o] && o !== pit && o !== sp && hs[o] > ny(o) + 34 && !halls.includes(o)) halls.push(o);
    }
    // ---- the skeleton: the ways of the pit and the chambers to the spring, each link once ----
    const used = new Set(), links = [];
    for (const v0 of [pit, ...halls]) for (let v = v0; P[v] >= 0 && !used.has(v); v = P[v]) { used.add(v); links.push(v, P[v]); }
    const c = { n: [], b: [], f: [], x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9, wet: false, hot: false, karst: 1, sd: (H(9) * 1e6) | 0, ex: 0, ey: 0, ez: 0, pit: null, halls: [], ramps: [], way: [], links: links.length / 2, lv: 0 };
    const add = (x, y, z, r, b) => {
      y = Math.max(y, 6 + r);
      c.n.push(x, y, z, r); c.b.push(b);
      if (x - r < c.x0) c.x0 = x - r; if (x + r > c.x1) c.x1 = x + r; if (z - r < c.z0) c.z0 = z - r; if (z + r > c.z1) c.z1 = z + r;
    };
    const R0 = 7 + H(10) * 1.4, lvs = new Set();
    for (let v = pit; v >= 0; v = P[v]) c.way.push(px[v], ny(v) - R0 * .55, pz[v]);   // the way of the pit's water to the spring, node by node: [x, floor, z]
    // a gallery keeps its floor (y − .55 r) on the line between its ends whatever its width; rr — the radius at the middle of the link
    for (let e = 0; e < links.length; e += 2) {
      const a = links[e], b = links[e + 1], oa = a, ob = b, ka = lev[a], kb = lev[b]; lvs.add(ka); lvs.add(kb);
      const ax = px[oa], az = pz[oa], bx = px[ob], bz = pz[ob], ay = ny(oa), by = ny(ob), hr = hash2(Math.min(a, b), Math.max(a, b), s + 760);
      // a passage between horizons climbs no more than a cell a sphere, so its floor is a stair a walker takes (STEP of 70_walk.js)
      const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, rr = R0 * (1 + .4 * hr), bend = (hr - .5) * 16, st = Math.min(4.6, len / (Math.abs(by - ay) + 1)), wetg = ka === 0 && kb === 0 && hash2(e, gx + gz * 7, s + 763) < .8;
      // A sphere keeps a level floor as wide as .835 r, so on a slope the floor at a point is that of the sphere that far down the
      // passage. The spheres of a sloping passage therefore carry the height of the point that far up it, and go on that far past the
      // lower end: the floor comes out as the stair that was meant, with no drop where it leaves the upper gallery.
      const lag = ka === kb ? 0 : R0 * .835 + 1, up = ay >= by, yt = up ? ay : by, yb = up ? by : ay;
      // ... and where it passes over another passage (the gallery of the horizon below often runs under it) the stair stands as a
      // bridge of rock: treads [x, floor, z] that Land.gen fills in after the carving
      if (lag) { c.ramps.push([ax, ay, az, bx, by, bz]); for (let t = -3; t <= len + 3; t += 1) { const q0 = t / len, q = up ? q0 : 1 - q0, off = bend * Math.sin(clamp(q0, 0, 1) * Math.PI); c.f.push(ax + (bx - ax) * q - uz * off, yt + (yb - yt) * clamp(q0, 0, 1) - R0 * .55, az + (bz - az) * q + ux * off); } }
      for (let t = 0; t < len + lag; t += st) {
        const q0 = t / len, q = up ? q0 : 1 - q0, w = Math.sin(clamp(q0, 0, 1) * Math.PI), r = R0 + (lag ? 0 : (rr - R0) * w) + hash2(e, t | 0, s + 764) * .9,   // never under 7: a person (9 cells) walks upright under 1.55 r
          off = bend * w, y = yt + (yb - yt) * clamp((t - lag) / len, 0, 1);
        add(ax + (bx - ax) * q - uz * off, y + (r - R0) * .55, az + (bz - az) * q + ux * off, r, wetg ? .34 : 0);
      }
    }
    // a pool only where no way leaves the node downwards (a passage going down would cut the basin open and the water would hang)
    const low = new Set(); for (let e = 0; e < links.length; e += 2) { const a = links[e], b = links[e + 1]; if (lev[a] > lev[b]) low.add(a); else if (lev[b] > lev[a]) low.add(b); }
    // the chambers: a high hall where a way begins, some with a lake
    for (const v of halls) { const o = v, r = Math.min(21, (dy - 7) / 1.55) * (.72 + .28 * hash2(v, 1, s + 770)), lake = !low.has(v) && hash2(v, 2, s + 771) < .75 ? .72 : 0, y = ny(o) + (r - R0) * .55;
      if (y + r + 6 > hs[o]) continue;
      add(px[o], y, pz[o], r, lake); add(px[o] + (hash2(v, 3, s + 772) - .5) * r, y - (r * .25) * .55, pz[o] + (hash2(v, 4, s + 773) - .5) * r, r * .75, lake ? .6 : 0);
      c.halls.push({ x: px[o], y: Math.round(y - r * .55), z: pz[o], r, lake: lake > 0 }); }
    // the pit: a shaft from the sky down to the highest gallery, a plunge pool under it
    { const o = pit, yb = ny(o), r = 5.5 + H(11) * 2;
      for (let y = hs[o] + r * .4; y > yb + r * .5; y -= r * .8) add(px[o] + (hash2(y | 0, 3, s + 780) - .5) * 2.5, y, pz[o] + (hash2(y | 0, 4, s + 781) - .5) * 2.5, r, 0);
      add(px[o], yb + (r + 3 - R0) * .55, pz[o], r + 3, low.has(pit) ? 0 : .6);
      c.pit = { x: px[o], z: pz[o], top: Math.round(hs[o]), y: Math.round(yb - R0 * .55), r }; }
    // the spring: the lowest gallery comes out on the hillside (the last spheres are dry: its water sinks into the scree before the mouth)
    { const ax = px[sp], az = pz[sp], ay = ly(sp, 0), bx = px[so], bz = pz[so], len = Math.hypot(bx - ax, bz - az), n = c.n.length;
      let x = ax, z = az;
      for (let t = 0; t <= len + 12; t += 4.6) { x = ax + (bx - ax) * t / len; z = az + (bz - az) * t / len; add(x, ay, z, R0, 0); if (this.at(x, z) < ay - R0 * .3) break; }
      for (let i = 0; i < c.b.length; i++) if (c.b[i] === .34 && Math.hypot(c.n[i * 4] - ax, c.n[i * 4 + 2] - az) < 26) c.b[i] = 0;
      c.ex = Math.round(x); c.ez = Math.round(z); c.ey = Math.round(ay - R0 * .55); c.mouth = (c.n.length - n) / 4; }
    c.lv = lvs.size;
    return c;
  },
});

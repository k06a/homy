// ---------- the deep: one endless network of caves under the whole land ----------
// Until DEEP_GW a cave system was an island: a disc inside a cell of the KARST_G grid (31_terrkarst.js), and whoever walked it came to its
// end. The deep has no end. It is the same method (Paris et al., "Synthesizing Geologically Coherent Cave Networks", Computer Graphics Forum
// 2021: nodes on inception horizons, a cost with the fractures of the massif, the network as cheapest ways), with two laws added:
//   · THE BORDER IS A RECORD. A border between two cells holds one or two gates, places a passage goes through. A gate is worked out from
//     the seed and the border alone, so both cells know the same gates without asking each other (as Edge.gates hands over the streets of
//     two neighbouring towns). Every cell ties all its gates into one network, so a walk goes on from cell to cell for as long as there is
//     land. Under a deep sea the rock is too thin for a passage: there a border has no gate.
//   · ONE SHEET. The lowest horizon lies at the same height everywhere (Terr.deepY, a slow noise of the place), low enough to pass under the
//     beds of rivers and the sewers of towns; the horizons over it stand DEEP_DY apart. A node takes one horizon, the highest its rock allows,
//     held down in places, never more than one above a neighbour: under a plain the sheet has two levels, inside a mountain it climbs in
//     terraces to the summit. No passage lies over another, so every floor is whole and every link can be walked.
// What a cell ties together: its gates; its mouths (a gallery that comes out on a hillside, or a stair down from a meadow); a pit open to the
// sky in high ground; the far ends of the old hillside caves of the cell; its halls. A few links more close loops, so there is a way round.
// SURPRISES. A quarter of a cell (DEEP_Q) holds at most one great hall, a cavity as large as its rock bears, and each hall is of a kind
// (DEEP_KIND): the four quarters of a 2 × 2 square draw from four sets with nothing in common, so two halls next to each other (also across
// a corner, also across a border) are never of one kind: whoever walks on sees something else. What stands in a hall is drawn by
// Land._genHall (32_land_hall.js), who lives in it is told by 72_cavern.js.
// The result is a cave like all others ({ n: spheres, b: basins, w: their depths, l: the levels of their water, f: treads }), carved by Land.gen; `deep: 1` says that its passages lie under
// the level of the sea and are dry. It is a pure function of the seed and the cell and changes no height.
const DEEP_GW = 157, DEEP_W = 18, DEEP_S = KARST_G / DEEP_W, DEEP_DY = 26, DEEP_K = 12, DEEP_Y = 17, DEEP_M = 26, DEEP_Q = KARST_G / 2, DEEP_HOME = 300;
// the kinds of halls, a set for each quarter of a square; the first of a set needs a place of its own (see fit in deepMake), the others stand anywhere
const DEEP_KIND = [['garden', 'crystal', 'bones'], ['abyss', 'shroom', 'ice'], ['tiers', 'lake', 'paint'], ['mine', 'falls', 'stars']];
Object.assign(Terr.prototype, {
  // the middle of a gallery of the lowest horizon at a place
  deepY(x, z) { return DEEP_Y + 6 * vnoise(x / 230, z / 230, this.s + 790); },
  // the radius of a gallery: one number for a world, so the floors of two cells meet at a gate
  deepR() { return 7 + hash2(3, 5, this.s + 791) * .8; },
  // the bare land over a place as the seed made it, or −1 where nothing may be dug: at the home, in a volcano, under water that is too deep
  deepH(x, z) {
    if (Math.hypot(x - this.lx / 2, z - this.lz / 2) < DEEP_HOME) return -1;
    const h = this.natC(x, z); return this.vo || this.cl || this.lf === 4 ? -1 : this.so ? this.sb : h;
  },
  // the height of the land over a passage; under a slab of tilted rock (31_terrcrag.js) it is the ground, for there is a room between the two
  deepAt(x, z) { const h = this.at(x, z); return this.so ? this.sb : h; },
  // the gorges that reach into a rectangle, and a place in the frame of one (Terr.form, f.t 2): u along the crack, v across it
  deepRifts(x0, z0, x1, z1) {
    const out = [], G = FORM_G; for (let j = Math.floor(z0 / G); j <= Math.floor(z1 / G); j++) for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i++) for (const f of this.forms(i, j)) if (f.t === 2 && !out.includes(f)) out.push(f);
    return out.filter(f => f.x + f.L > x0 && f.x - f.L < x1 && f.z + f.L > z0 && f.z - f.L < z1);
  },
  deepRift(f, x, z) { const dx = x - f.x, dz = z - f.z, u = dx * f.ax + dz * f.az; return { u, v: dz * f.ax - dx * f.az - (vnoise(u / 170, 3.3, f.sd) - .5) * 90 }; },
  // the gates of a border: ax 0 — between the cells (gx − 1, gz) and (gx, gz); ax 1 — between (gx, gz − 1) and (gx, gz)
  deepGates(ax, gx, gz) {
    const G = KARST_G, H = k => hash2(gx * 2 + ax, gz, this.s + 800 + k), out = [], n = H(0) < .35 ? 2 : 1;
    for (let i = 0; i < 6 && out.length < n; i++) {
      const u = (.12 + .76 * H(1 + i)) * G, x = Math.round(gx * G + (ax ? u : 0)), z = Math.round(gz * G + (ax ? 0 : u)); let ok = !out.some(g => Math.abs(g.x - x) + Math.abs(g.z - z) < G * .25);
      for (let d = -2; ok && d <= 2; d++) { const px = x + (ax ? 0 : d * 22), pz = z + (ax ? d * 22 : 0); if (this.deepH(px, pz) < this.deepY(px, pz) + 20) ok = false; }
      if (ok) out.push({ x, z });
    }
    return out;
  },
  // the kind of the hall of a quarter: [the kind drawn, the one that stands there when the place does not suit it]
  deepKind(qx, qz) {
    const s = this.s, set = DEEP_KIND[((qx & 1) + (qz & 1) * 2 + Math.floor(hash2(1, 1, s + 795) * 4)) & 3], k = Math.floor(hash2(qx, qz, s + 796) * 3);
    return [set[k], set[k || 1 + Math.floor(hash2(qx, qz, s + 797) * 2)]];
  },
  deepMake(gx, gz) {
    const G = KARST_G, S = DEEP_S, W = DEEP_W, nn = W * W, s = this.s, H = k => hash2(gx, gz, s + 820 + k), h2 = (a, b, k) => hash2(a + gx * 577, b + gz * 577, s + k), R0 = this.deepR(), FL = R0 * .55;
    // ---- the caves of the older kind that reach into the cell: their water (a grotto open to the sea, the pool of a hall) is kept clear of, the dry tunnels lead on ----
    const old = [], wet = []; { const C = CAVE_G, m = CAVE_R + 30; for (let z = Math.floor((gz * G - m) / C); z <= Math.floor(((gz + 1) * G + m) / C); z++) for (let x = Math.floor((gx * G - m) / C); x <= Math.floor(((gx + 1) * G + m) / C); x++) {
      const kk = (x + 32768) * 65536 + (z + 32768); let l = this.cvc.get(kk); if (l === undefined) this.cvc.set(kk, l = this.cave(x, z));
      for (const k of l) { for (let i = 0; i < k.n.length; i += 4) if (k.wet || k.b && k.b[i >> 2] || k.n[i + 1] - k.n[i + 3] * .55 < WL0 + 1) wet.push(k.n[i], k.n[i + 2], k.n[i + 3]); if (!k.wet && !k.hot && !k.grotto) old.push(k); } } }
    const soaked = (ax, az, bx, bz, m) => { const ux = bx - ax, uz = bz - az, l2 = ux * ux + uz * uz || 1; for (let i = 0; i < wet.length; i += 3) { const t = clamp(((wet[i] - ax) * ux + (wet[i + 1] - az) * uz) / l2, 0, 1); if (Math.hypot(ax + ux * t - wet[i], az + uz * t - wet[i + 1]) < wet[i + 2] + m) return true; } return false; };
    // a gorge with lava on its bed goes as deep as the lowest horizon: a passage leads round its end, never through; a dry one is
    // crossed on a causeway from wall to wall (dig): its bed lies some steps under the floor or over it. No hall near either (Terr.deepRift)
    const rifts = this.deepRifts(gx * G - 60, gz * G - 60, (gx + 1) * G + 60, (gz + 1) * G + 60), rift = (ax, az, bx, bz) => { for (const f of rifts) if (f.hot) { const a = this.deepRift(f, ax, az), b = this.deepRift(f, bx, bz); if (a.v < 0 !== b.v < 0 && Math.min(Math.abs(a.u), Math.abs(b.u)) < f.L) return true; } return false; };
    // ---- the nodes: a jittered grid over the cell, the land over each (−1: no rock to dig in) ----
    const px = new Float32Array(nn), pz = new Float32Array(nn), hs = new Float32Array(nn), y0 = new Float32Array(nn), lev = new Int8Array(nn).fill(-1); let any = 0, top = 0;
    for (let o = 0; o < nn; o++) {
      const i = o % W, j = (o / W) | 0, x = px[o] = Math.round(gx * G + (i + .5 + (h2(o, 1, 830) - .5) * .5) * S), z = pz[o] = Math.round(gz * G + (j + .5 + (h2(o, 2, 830) - .5) * .5) * S);
      hs[o] = this.deepH(x, z); y0[o] = this.deepY(x, z); if (hs[o] < y0[o] + 20) continue;
      any++; let k = 0; while (k + 1 < DEEP_K && y0[o] + (k + 1) * DEEP_DY + 18 < hs[o] && y0[o] + (k + 1) * DEEP_DY + 14 < LSY - 8) k++;
      lev[o] = Math.min(k, Math.max(0, Math.round((vnoise(x / 150, z / 150, s + 735) - .22) * 2.1 * k)));
      // near the ground the land as it is decides: under a town, a road, a pool or at a tunnel the sheet stays on its lowest horizon
      if (lev[o]) { const h = this.deepAt(x, z); if (this.flat > 0 || this.rd || this.pool || this.tn || this.rtn || soaked(x, z, x, z, S * .8)) lev[o] = 0; else { hs[o] = h; while (lev[o] && y0[o] + lev[o] * DEEP_DY + 17 > h) lev[o]--; } }
      if (hs[o] > top) top = hs[o];
    }
    if (any < 12) return null;
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
    const to = (o, d) => { const i = o % W + nb[d][0], j = ((o / W) | 0) + nb[d][1]; return i < 0 || j < 0 || i >= W || j >= W ? -1 : j * W + i; };
    // ---- the gates of the four borders: each hangs on the node next to it, which lies on the lowest horizon ----
    const gates = [];
    for (const [ax, x, z] of [[0, gx, gz], [0, gx + 1, gz], [1, gx, gz], [1, gx, gz + 1]]) for (const g of this.deepGates(ax, x, z)) {
      let b = -1, bd = 1e9; for (let o = 0; o < nn; o++) { if (lev[o] < 0 || rift(px[o], pz[o], g.x, g.z)) continue; const d = Math.hypot(px[o] - g.x, pz[o] - g.z); if (d < bd) { bd = d; b = o; } }
      if (b >= 0 && bd < S * 1.3) { lev[b] = 0; gates.push({ x: g.x, y: this.deepY(g.x, g.z), z: g.z, o: b, ax }); }
    }
    // ---- the great halls: one for a quarter, on a node whose neighbours all have rock; the floor round it is made level ----
    const halls = [];
    for (let q = 0; q < 4; q++) {
      const qx = gx * 2 + (q & 1), qz = gz * 2 + (q >> 1); if (hash2(qx, qz, s + 798) > .92) continue;
      const [want, plain] = this.deepKind(qx, qz), i0 = q & 1 ? W / 2 : 2, j0 = q >> 1 ? W / 2 : 2, list = [];
      for (let j = j0; j < j0 + W / 2 - 2; j++) for (let i = i0; i < i0 + W / 2 - 2; i++) {
        const o = j * W + i; let L = lev[o], low = 1e9; if (L < 0 || gates.some(g => g.o === o) || rifts.some(f => { const a = this.deepRift(f, px[o], pz[o]); return Math.abs(a.v) < 64 && Math.abs(a.u) < f.L + 40; })) continue;
        for (let d = 0; d < 8 && L >= 0; d++) { const p = to(o, d); L = Math.min(L, lev[p]); low = Math.min(low, hs[p]); }
        if (L >= 0 && !halls.some(h => Math.abs(h.o % W - i) < 3 && Math.abs(((h.o / W) | 0) - j) < 3)) list.push([o, L, Math.min(low, hs[o]), h2(o, 3, 831)]);
      }
      if (!list.length) continue;
      // a garden needs open land over it, not too far up; an abyss needs a horizon under it; terraces need height; a mine is dug into a hill
      const fit = { garden: (o, L, low) => low - y0[o] - L * DEEP_DY < 62 && this.deepOpen(px[o], pz[o], 20), abyss: (o, L) => L > 0, tiers: (o, L, low) => low - y0[o] - L * DEEP_DY > 40, mine: (o, L, low) => low > WL0 + 12 }[want];
      list.sort((a, b) => a[3] - b[3]); let e = null, kind = want; if (fit) { e = list.slice(0, 12).find(e => fit(...e)) || null; if (!e) kind = plain; } e = e || list[0];
      // a town has rooms of its own under the streets (Under, UG.F deep): the vault of a hall stays under their floors
      let [o, L, low] = e; for (let d = -1; d < 8; d++) { const h = this.deepAt(px[o] + (d < 0 ? 0 : nb[d][0] * 32), pz[o] + (d < 0 ? 0 : nb[d][1] * 32)); if (this.flat > 0 || this.tn || this.rtn) low = Math.min(low, h - UG.F - 5); }
      lev[o] = L; for (let d = 0; d < 8; d++) lev[to(o, d)] = L; halls.push({ o, kind, low, qx, qz });
    }
    // never more than one horizon above a neighbour, and the ground of a hall level: both only lower a node, so this comes to an end
    for (let ch = true; ch;) {
      ch = false;
      for (let o = 0; o < nn; o++) { if (lev[o] < 1) continue; let m = 99; for (let d = 0; d < 8; d++) { const p = to(o, d); if (p >= 0 && lev[p] >= 0 && lev[p] < m) m = lev[p]; } if (m < 99 && lev[o] > m + 1) { lev[o] = m + 1; ch = true; } }
      for (const h of halls) { let L = lev[h.o]; for (let d = 0; d < 8; d++) L = Math.min(L, lev[to(h.o, d)]); for (let d = -1; d < 8; d++) { const p = d < 0 ? h.o : to(h.o, d); if (lev[p] > L) { lev[p] = L; ch = true; } } }
    }
    const ny = o => y0[o] + lev[o] * DEEP_DY;
    // ---- the cheapest ways from the root (a gate, else a hall, else any node). Of the two diagonals of a square only one is a link ----
    let root = gates.length ? gates[0].o : halls.length ? halls[0].o : -1; if (root < 0) return null;
    const fa = H(7) * Math.PI, fx = Math.cos(fa), fz = Math.sin(fa), D = new Float32Array(nn).fill(1e9), P = new Int32Array(nn).fill(-1), done = new Uint8Array(nn), pair = (a, b, k) => h2(Math.min(a, b), Math.max(a, b), k);
    const free = (v, d) => { const p = to(v, d); if (p < 0 || lev[p] < 0) return -1; if (d > 3) { const qi = Math.min(v % W, p % W), qj = Math.min((v / W) | 0, (p / W) | 0), main = nb[d][0] * nb[d][1] > 0; if ((h2(qi, qj, 832) < .5) !== main) return -1; }
      return rifts.length && rift(px[v], pz[v], px[p], pz[p]) || lev[p] !== lev[v] && Math.hypot(px[p] - px[v], pz[p] - pz[v]) < (Math.abs(ny(p) - ny(v))) * 1.35 ? -1 : p; };   // a passage to another horizon is no steeper than a stair (3 up in 4 along)
    D[root] = 0;
    for (;;) {
      let v = -1, bd = 1e9; for (let o = 0; o < nn; o++) if (!done[o] && D[o] < bd) { bd = D[o]; v = o; }
      if (v < 0) break; done[v] = 1;
      for (let d = 0; d < 8; d++) { const p = free(v, d); if (p < 0 || done[p]) continue; const ex = px[p] - px[v], ez = pz[p] - pz[v], len = Math.hypot(ex, ez), al = Math.abs(ex * fx + ez * fz) / len, dd = bd + len * (.55 + 1.5 * pair(v, p, 833)) * (1.45 - .9 * al) * (lev[p] !== lev[v] ? 1.7 : 1); if (dd < D[p]) { D[p] = dd; P[p] = v; } }
    }
    // ---- the skeleton: the ways of all ends to the root, each link once ----
    const c = { n: [], b: [], w: [], l: [], f: [], x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9, wet: false, hot: false, karst: 1, deep: 1, sd: (H(9) * 1e6) | 0, ex: 0, ey: 0, ez: 0, pit: null, halls: [], mouths: [], gates: [], ends: [], ramps: [], ways: [], links: 0, lv: 0 };
    const used = new Uint8Array(nn), links = [], way = v => { for (; v >= 0 && !used[v]; v = P[v]) { used[v] = 1; if (P[v] >= 0) links.push(v, P[v]); } };
    for (const g of gates) if (done[g.o]) way(g.o);
    const live = halls.filter(h => done[h.o]); for (const h of live) way(h.o);
    const spurs = [];   // passages that end outside the nodes: [node, x, y, z of the far end (the middle of the gallery), what it is]
    // the segment from (ax, ay, az) to (bx, by, bz) keeps clear of every passage made so far that is not at its end (floors over floors fall in)
    const clash = (ax, ay, az, bx, by, bz, own) => {
      if (rift(ax, az, bx, bz)) return true;
      // from one node: a stair and another passage part at a wide angle, or the one cuts the floor of the other
      const narrow = o => { const ux = px[o] - ax, uz = pz[o] - az, l = Math.hypot(ux, uz), m = Math.hypot(bx - ax, bz - az); return Math.abs((ny(o) - ay) / l - (by - ay) / m) > .12 && ux * (bx - ax) + uz * (bz - az) > .64 * l * m; };
      if (!used[own] && P[own] >= 0 && narrow(P[own])) return true;   // (the way of the node to the others, laid once something is tied to it)
      for (let e = 0; e < links.length; e += 2) { const a = links[e], b = links[e + 1];
        if (a === own || b === own) { if (narrow(a === own ? b : a)) return true; continue; }
        for (let t = 0; t <= 4; t++) { const x = lerp(px[a], px[b], t / 4), z = lerp(pz[a], pz[b], t / 4), y = lerp(ny(a), ny(b), t / 4); if (near(x, y, z, 17)) return true; } }
      for (const [o, x, y, z] of spurs) for (let t = o === own ? 2 : 0; t <= 4; t++) if (near(lerp(px[o], x, t / 4), lerp(ny(o), y, t / 4), lerp(pz[o], z, t / 4), 17)) return true;
      for (const h of live) if (h.o !== own && near(px[h.o], ny(h.o), pz[h.o], 52)) return true;
      function near(x, y, z, r) { const ux = bx - ax, uz = bz - az, l2 = ux * ux + uz * uz || 1, t = clamp(((x - ax) * ux + (z - az) * uz) / l2, 0, 1); return Math.hypot(ax + ux * t - x, az + uz * t - z) < r && Math.abs(lerp(ay, by, t) - y) < 24; }
      return false;
    };
    // ---- the mouths: a gallery that comes out on a hillside, or a stair down from open land; at most one for a quarter of the cell ----
    { const cand = [], quarter = new Set(), want = 1 + Math.floor(H(12) * 3), quart = o => (o % W < W / 2 ? 0 : 1) + (o < nn / 2 ? 0 : 2);
      // level out of a hillside: along one of eight headings until the land drops under the gallery
      for (let o = 0; o < nn; o++) if (done[o] && lev[o] && hs[o] > ny(o) + 17) for (let d = 0; d < 8; d++) for (let t = 36, y = ny(o), l = Math.hypot(...nb[d]); t < 150; t += 12) {
        const x = Math.round(px[o] + nb[d][0] / l * t), z = Math.round(pz[o] + nb[d][1] / l * t); if (x < gx * G || z < gz * G || x >= (gx + 1) * G || z >= (gz + 1) * G) break;
        const h = this.deepH(x, z); if (h < WL0 + 4) break; if (h < y - FL - 1.5) { cand.push([h2(o, d, 834), o, x, y, z, 'side', h]); break; } }
      // a stair down from open land
      for (let o = 0; o < nn; o++) if (done[o]) for (let d = 0; d < 8; d++) { const p = to(o, d); if (p < 0 || hs[p] < 0) continue; const up = hs[p] - ny(o) + FL; if (up >= 12 && up * 1.3 <= Math.hypot(px[p] - px[o], pz[p] - pz[o])) cand.push([1 + h2(o, d, 834), o, px[p], hs[p] + FL, pz[p], 'stair', hs[p]]); }
      cand.sort((a, b) => a[0] - b[0]);
      for (const [, o, x, y, z, k, hn] of cand) {
        if (spurs.length >= want) break; if (quarter.has(quart(o))) continue;
        const h = this.at(x, z); if (h < this.wl + 3 || this.flat > 0 || this.rd || this.pool || this.tn || this.rtn || Math.abs(h - hn) > 3 || (k === 'stair' ? !this.deepOpen(x, z, 9) : this.held(x, z, 9)) || soaked(px[o], pz[o], x, z, 17) || clash(px[o], ny(o), pz[o], x, y, z, o) || this.deepRoof(x, y, z, px[o], ny(o), pz[o], R0, k === 'side' ? 0 : 1)) continue;
        quarter.add(quart(o)); spurs.push([o, x, y, z, k]);
      } }
    // ---- the hillside caves of the cell lead on: the end of the tunnel is tied to the nearest node a stair can reach ----
    // does the stair from the end of a cave down to a node go under the cave itself (its floor would fall in)
    const under = (n, o, ex, ey, ez, len) => { const ux = (px[o] - ex) / len, uz = (pz[o] - ez) / len; for (let i = 0; i < n.length; i += 4) { const dx = n[i] - ex, dz = n[i + 2] - ez, t = dx * ux + dz * uz; if (t > 14 && t < len && Math.abs(dx * uz - dz * ux) < n[i + 3] + 9 && Math.abs(n[i + 1] - lerp(ey, ny(o), t / len)) < n[i + 3] + 14) return true; } return false; };
    for (const k of old) {
      let j = 0, bd = 0; for (let i = 0; i < k.n.length; i += 4) { const d = Math.hypot(k.n[i] - k.ex, k.n[i + 2] - k.ez); if (d > bd) { bd = d; j = i; } }
      const ex = k.n[j], ez = k.n[j + 2], ey = k.n[j + 1] - k.n[j + 3] * .55 + FL; let b = -1, bs = 130; if (bd < 40 || ex < gx * G + 8 || ez < gz * G + 8 || ex > (gx + 1) * G - 8 || ez > (gz + 1) * G - 8) continue;
      for (let o = 0; o < nn; o++) { if (!done[o]) continue; const d = Math.hypot(px[o] - ex, pz[o] - ez); if (d < bs && d > 24 && Math.abs(ny(o) - ey) * 1.35 < d && !under(k.n, o, ex, ey, ez, d) && !soaked(px[o], pz[o], ex, ez, 17) && !clash(px[o], ny(o), pz[o], ex, ey, ez, o) && !this.deepRoof(ex, ey, ez, px[o], ny(o), pz[o], R0, 1)) { bs = d; b = o; } }
      if (b >= 0) spurs.push([b, ex, ey, ez, 'cave']);
    }
    for (const e of spurs) way(e[0]);
    // ---- the pit: a shaft from the sky down to the highest gallery inside a mountain ----
    let pit = -1; { let pb = 0; for (let o = 0; o < nn; o++) { if (!done[o] || lev[o] < 2 || live.some(h => h.o === o)) continue; const sc = lev[o] + h2(o, 4, 835); if (sc > pb) { pb = sc; pit = o; } } if (pit >= 0 && this.deepOpen(px[pit], pz[pit], 9)) way(pit); else pit = -1; }
    // ---- loops: a neighbour already in the network is joined now and then ----
    { const has = new Set(); for (let e = 0; e < links.length; e += 2) has.add(Math.min(links[e], links[e + 1]) * nn + Math.max(links[e], links[e + 1]));
      for (let o = 0; o < nn; o++) if (used[o]) for (let d = 0; d < 8; d++) { const p = free(o, d); if (p > o && used[p] && lev[p] === lev[o] && !has.has(o * nn + p) && pair(o, p, 836) < .2) links.push(o, p); } }
    c.links = links.length / 2;
    return this.deepShape({ nn, H, h2, R0, FL, px, pz, hs, lev, ny, to, pair, done, links, spurs, gates, live, pit, c, rifts });
  },
  // the shape of a cell: the passages, the ways out, the halls and the pit as spheres. D: what deepMake settled (the nodes, their levels, the links between them)
  deepShape(D) {
    const { nn, H, h2, R0, FL, px, pz, hs, lev, ny, to, pair, done, links, spurs, gates, live, pit, c, rifts } = D;
    const add = (x, y, z, r, b, w, l) => { y = Math.max(y, 3 + r * .55); c.n.push(x, y, z, r); c.b.push(b || 0); c.w.push(w || 0); c.l.push(l || 0); if (x - r < c.x0) c.x0 = x - r; if (x + r > c.x1) c.x1 = x + r; if (z - r < c.z0) c.z0 = z - r; if (z + r > c.z1) c.z1 = z + r; };
    const lvs = new Set(), busy = new Uint8Array(nn); for (const h of live) for (let d = -1; d < 8; d++) busy[d < 0 ? h.o : to(h.o, d)] = 1;
    // A gallery from A to B. A sphere keeps a level floor .835 r wide, so on a slope the floor at a point is that of the sphere that far down
    // the passage: the spheres of a stair carry the height of the point that far up it and go on that far past the lower end (31_terrkarst.js)
    const dig = (ax, ay, az, bx, by, bz, hr, id, brook, roof) => {
      const stream = brook && Math.abs(by - ay) < .8;   // (its water is level, so its banks grow with the slope of the floor: a brook runs where the floor is level too, a bank is two cells)
      const wl = Math.ceil(Math.min(ay, by) - FL) - 1, len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, slope = Math.abs(by - ay) > 9, bend = (hr - .5) * 16 * Math.min(1, len / 40), st = Math.min(4.6, len / (Math.abs(by - ay) + 1)), lag = slope ? R0 * .835 + 1 : 0;
      const up = ay >= by, yt = up ? ay : by, yb = up ? by : ay, form = slope || stream ? 0 : Math.floor(h2(id, 5, 837) * 4), rr = R0 * (1 + .45 * hr);   // form: 1 a high narrow canyon, 2 a wide low room, 0 and 3 a round gallery
      if (lag) { c.ramps.push([ax, ay, az, bx, by, bz]); for (let t = -3; t <= len + 3; t++) { const q0 = t / len, q = up ? q0 : 1 - q0, off = bend * Math.sin(clamp(q0, 0, 1) * Math.PI); c.f.push(ax + (bx - ax) * q - uz * off, yt + (yb - yt) * clamp(q0, 0, 1) - FL, az + (bz - az) * q + ux * off); } }
      else for (const f of rifts) for (let t = 0; t <= len; t++) { const w = bend * Math.sin(t / len * Math.PI), x = ax + ux * t - uz * w, z = az + uz * t + ux * w, a = this.deepRift(f, x, z); if (Math.abs(a.v) < 30 && Math.abs(a.u) < f.L) c.f.push(x, lerp(ay, by, t / len) - FL, z); }
      // the middle of the floor, for whoever walks there (72_cavern.js)
      { const m = Math.max(2, Math.round(len / 5)), W = []; for (let i = 0; i <= m; i++) { const q0 = i / m, q = up ? q0 : 1 - q0, off = bend * Math.sin(q0 * Math.PI); W.push(Math.round(ax + (bx - ax) * q - uz * off), Math.round(yt + (yb - yt) * q0 - FL), Math.round(az + (bz - az) * q + ux * off)); } c.ways.push(W); }
      for (let t = 0; t < len + lag; t += st) {
        const q0 = t / len, q = up ? q0 : 1 - q0, w = Math.sin(clamp(q0, 0, 1) * Math.PI), r = R0 + (lag ? 0 : (rr - R0) * w) + h2(id, t | 0, 838) * .9, off = bend * w, y = yt + (yb - yt) * clamp((t - lag) / len, 0, 1), x = ax + (bx - ax) * q - uz * off, z = az + (bz - az) * q + ux * off;
        add(x, y + (r - R0) * .55, z, r, stream && w > .5 ? .34 : 0, 1, wl);   // (a brook is one cell deep: whoever wades it steps out anywhere)
        if (form === 1 && w > .35 && y + r + 15 < roof) add(x, y + r * .9, z, r * .8);
        else if (form === 2 && w > .35) { const sd = h2(id, 6, 837) < .5 ? -1 : 1, r2 = r * .85; add(x - uz * sd * r * .8, y + (r2 - R0) * .55, z + ux * sd * r * .8, r2); }
      }
    };
    for (let e = 0; e < links.length; e += 2) { const a = links[e], b = links[e + 1]; lvs.add(lev[a]); lvs.add(lev[b]);
      dig(px[a], ny(a), pz[a], px[b], ny(b), pz[b], pair(a, b, 839), Math.min(a, b) * nn + Math.max(a, b), !lev[a] && !lev[b] && !busy[a] && !busy[b] && pair(a, b, 840) < .4, Math.min(hs[a], hs[b])); }
    for (const g of gates) { if (!done[g.o]) continue; dig(px[g.o], ny(g.o), pz[g.o], g.x, g.y, g.z, .5, 9e5 + g.o, false, 0); add(g.x, g.y, g.z, R0, 0); c.gates.push({ x: g.x, y: Math.round(g.y - FL), z: g.z, ax: g.ax }); }
    for (const [o, x, y, z, k] of spurs) {
      const a = ny(o), len = Math.hypot(x - px[o], z - pz[o]), m = { x, z, y: Math.round(y - FL), k };
      if (k === 'side') { let X = px[o], Z = pz[o]; for (let t = 0; t <= len + 12; t += 4.6) { X = px[o] + (x - px[o]) * t / len; Z = pz[o] + (z - pz[o]) * t / len; add(X, a, Z, R0, 0); if (this.at(X, Z) < a - R0 * .3) break; } m.x = Math.round(X); m.z = Math.round(Z); m.y = Math.round(a - FL); }
      else dig(px[o], a, pz[o], x, y, z, .5, 8e5 + o, false, 0);
      (k === 'cave' ? c.ends : c.mouths).push(m);
    }
    for (const h of live) {
      const ways = [], to1 = (x, z) => { const dx = x - px[h.o], dz = z - pz[h.o], l = Math.hypot(dx, dz); ways.push([dx / l, dz / l]); };   // the headings of the passages that leave the hall
      for (let e = 0; e < links.length; e += 2) if (links[e] === h.o) to1(px[links[e + 1]], pz[links[e + 1]]); else if (links[e + 1] === h.o) to1(px[links[e]], pz[links[e]]);
      for (const e of spurs) if (e[0] === h.o) to1(e[1], e[3]);
      // every passage that comes by, also one that only crosses the edge of the hall: the segments [ax, az, bx, bz] a body keeps clear of
      const paths = [], by = (ax, az, bx, bz) => { const ux = bx - ax, uz = bz - az, t = clamp(((px[h.o] - ax) * ux + (pz[h.o] - az) * uz) / (ux * ux + uz * uz), 0, 1); if (Math.hypot(ax + ux * t - px[h.o], az + uz * t - pz[h.o]) < 58) paths.push([ax, az, bx, bz]); };
      for (let e = 0; e < links.length; e += 2) by(px[links[e]], pz[links[e]], px[links[e + 1]], pz[links[e + 1]]); for (const e of spurs) by(px[e[0]], pz[e[0]], e[1], e[3]);
      c.halls.push(this.deepHall(h, { x: px[h.o], y: ny(h.o) - FL, z: pz[h.o] }, ways, paths, add, c));
    }
    if (pit >= 0) { const o = pit, yb = ny(o), r = 5.5 + H(11) * 2, x = px[o], z = pz[o]; for (let y = hs[o] + r * .4; y > yb + r * .5; y -= r * .8) add(x + (h2(y | 0, 3, 780) - .5) * 2.5, y, z + (h2(y | 0, 4, 781) - .5) * 2.5, r, 0); add(x, yb + (r + 3 - R0) * .55, z, r + 3, 0); c.pit = { x, z, top: Math.round(hs[o]), y: Math.round(yb - FL), r }; }
    const m0 = c.mouths[0] || c.gates[0]; if (m0) { c.ex = m0.x; c.ey = m0.y; c.ez = m0.z; }
    c.lv = lvs.size; return c.n.length ? c : null;
  },
  // open wild land within m cells: no town, road, pool or water, and nearly level, and nobody's (held; the small trees keep off an open cave themselves, Terr.cavOpen)
  deepOpen(x, z, m) {
    let lo = 1e9, hi = -1e9; for (let i = -1; i < 8; i++) { const h = this.at(x + (i < 0 ? 0 : Math.cos(i * .785) * m), z + (i < 0 ? 0 : Math.sin(i * .785) * m)); if (this.flat > 0 || this.rd || this.pool || this.lf || this.tn || this.rtn || h < this.wl + 3) return false; lo = Math.min(lo, h); hi = Math.max(hi, h); }
    return hi - lo <= m * 1.2 && !this.held(x, z, m);
  },
  // does a passage that goes down from its way out (x, y, z) to (nx, ny, nz) come out under ground that is somebody's, before it has rock over it;
  // dry: nor does it hang in the air over a hollow of the land
  deepRoof(x, y, z, nx, ny, nz, r, dry) {
    const n = Math.ceil(Math.hypot(nx - x, nz - z) / 7);
    for (let i = 1; i < n; i++) { const q = i / n, X = x + (nx - x) * q, Z = z + (nz - z) * q, Y = y + (ny - y) * q, h = this.deepAt(X, Z); if (Y + r * 1.3 > h - 3 && (dry && h < Y - r * .55 || this.held(X, Z, r + 3))) return true; }
    return false;
  },
  // is the ground within m cells of (x, z) somebody's: a road or a trail, a field, a pen with the way of its flock, a mill's yard, a ski lift, a boat
  // rental, the roots of a giant tree, a slab of rock that hangs over it. No cave opens to the sky there. None of these may ask the deep caves back (a giant asks the wild ones only)
  held(x, z, m) {
    const x0 = x - m, z0 = z - m, x1 = x + m, z1 = z + m; if (this.over(x, z, m + 3) || !this.clear(x, z, m + 2) || this.onField(x, z, m) || this.penNear(x, z, m + 4)) return true;
    for (const g of this.giants(x0, z0, x1, z1, [])) if (Math.hypot(g.x - x, g.z - z) < g.r + m + 6) return true;
    for (const s of this.mills(x0 - 30, z0 - 30, x1 + 30, z1 + 30, [])) { const K = MILL_KIND[s.kind], r = Math.max(MillGen.yard(K), K.r0 + 4) + m; for (const q of s.ms) if (Math.hypot(q.x - x, q.z - z) < r) return true; }
    return this.lifts(x0, z0, x1, z1, []).length > 0 || this.rents(x0, z0, x1, z1, []).length > 0;
  },
  // the cavity of a hall: a cluster of spheres on one floor, as wide and high as the rock over it bears
  deepHall(h, p, ways, paths, add, c) {
    const sd = (hash2(h.qx, h.qz, this.s + 799) * 1e6) | 0, R = k => hash2(sd, k, 41), room = h.low - p.y - 9, big = clamp(room / 1.6, 13, h.kind === 'tiers' ? 44 : 34) * (.88 + .12 * R(1)), arm = clamp(big * .8, 14, 24), n = 6;
    const a = { kind: h.kind, x: p.x, z: p.z, y: Math.ceil(p.y), R: 0, H: Math.round(1.55 * big), sd, r: big, lake: 0, top: 0, ways, paths }, y = p.y + big * .55, lake = h.kind === 'lake' ? .8 : 0, wl = Math.floor(p.y) - 1;   // wl: the water of a lake stands a cell under the lowest floor round it
    // round the middle a ring of lower vaults: the outline of a hall is a clover, never a ball
    add(p.x, y, p.z, big, lake, 7, wl); a.R = big;
    for (let i = 0; i < n; i++) { const t = (i + R(10 + i) * .5) * TAU / n, r = Math.min(big, 13 + 7 * R(20 + i)), d = clamp(big * .55 + r * .5, 12, 45 - r + 6); add(p.x + Math.cos(t) * d, p.y + r * .55, p.z + Math.sin(t) * d, r, lake ? .72 : 0, 5, wl); a.R = Math.max(a.R, d + r); }
    if (lake) a.lake = 1;
    // over the water of a lake and over the drop of an abyss every way across is a bridge of rock
    if (lake || h.kind === 'abyss') for (const [ax, az, bx, bz] of paths) for (let t = 0, l = Math.hypot(bx - ax, bz - az); t <= l; t++) { const x = lerp(ax, bx, t / l), z = lerp(az, bz, t / l); if (Math.hypot(x - p.x, z - p.z) < big + 8) c.f.push(x, p.y, z); }
    // a garden: the vault has fallen in, the day comes down
    if (h.kind === 'garden') { const r = clamp(big * .62, 9, 15); a.top = Math.round(h.low); a.r2 = r; for (let Y = p.y + big; Y < h.low + 24; Y += r * .55) add(p.x + (hash2(sd, Y | 0, 42) - .5) * 3, Y, p.z + (hash2(sd, Y | 0, 43) - .5) * 3, r, 0); }
    // a fall: the water comes out of the ceiling beside the ways and drops into a basin
    if (h.kind === 'falls') {
      let b = null;
      for (let i = 0; i < 48; i++) {
        const t = i * TAU / 16 + R(30) * .3, d = a.R * [.46, .58, .7][Math.floor(i / 16)], x = p.x + Math.cos(t) * d, z = p.z + Math.sin(t) * d; let m = d;
        for (const [ax, az, bx, bz] of paths) { const ux = bx - ax, uz = bz - az, u = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz), 0, 1); m = Math.min(m, Math.hypot(ax + ux * u - x, az + uz * u - z)); }
        if (!b || m > b.m) b = { x, z, m, r: 6 };
      }
      a.fall = b.m > 8 ? b : null; if (a.fall) add(b.x, p.y + 11 * .55, b.z, 11, .5, 5, wl);
    }
    // an abyss: the floor is gone, dark water lies below
    if (h.kind === 'abyss') {
      const dp = Math.min(p.y - 5, 26); a.dp = Math.round(dp); a.r2 = big * .8;
      for (let Y = p.y - dp + 5; Y < p.y - 4; Y += 5) add(p.x, Y + big * .44, p.z, big * .8, 0);
      add(p.x, p.y - dp + big * .44, p.z, big * .8, .9, 4);
    }
    return a;
  },
  // a cell of the caves for the page, told by a worker (Facts 'deep', 32_land.js; 72_cavern.js): the halls, the middles of the passages, the ways out
  deepLife(gx, gz) {
    const c = this.karst(gx, gz); if (!c || !c.deep) return null;
    return { h: c.halls.map(h => ({ k: h.kind, x: h.x, y: h.y, z: h.z, r: h.r, R: h.R, H: h.H, sd: h.sd, a: h.ways.map(w => Math.atan2(w[1], w[0])) })), w: c.ways, m: c.mouths.map(m => [m.x, m.y, m.z]).concat(c.pit ? [[c.pit.x, c.pit.top, c.pit.z], [c.pit.x, c.pit.y, c.pit.z]] : []) };
  },
});

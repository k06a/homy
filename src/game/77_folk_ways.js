// ---------- the ways of the residents on foot: the net of a settlement and the searches on it ----------
// The contract: Folk.nav(P) is the walking net of a plan (a node is 2×2 cells with the cost of stepping on it, 0: no way); Folk.route(P,
// A, B) is the way from place A to place B over it: { p: [x, z, …], L: the length walked at every point, len }, the same for the same
// two places wherever it is asked (kept in Folk.rc). Both are work (a net: 100 ms in a city; a way round a big school: up to 100 ms),
// so both are made in steps (navG, routeG): a frame of the game makes a few ms of them (Folk.warm, Folk.update of 77_folk.js) and a
// search not done by the end of the frame's time goes on in the next; whoever asks outside a frame gets the answer at once.
// Folk.along(r, d, o) is the point of a way after d cells of it. Folk.walk(P, A, B, max) is how long the way is, for whoever needs the
// number and not the way (is this stall near that door on foot: Folk.walkOk): a few ms at most, at once.
const FOLK_WAYS = 8;      // searches of ways that may begin in a frame (they end by the hour Folk.due)
const FOLK_STAND = { w: 5, l: 11, c: 120 };   // the place a standing car takes: half its width and length with room for a body, the cost of a node there
Object.assign(Folk, {
  rq: null, due: Infinity,   // the search that is not done yet { key, g }; the hour (ms of now()) the searches of this frame end at
  // The walking grid of a settlement: one node is 2×2 cells. cost × 10 of stepping on it (0 — no way): sidewalks, squares and paths 10, a zebra crossing 11,
  // grass 13, a yard 22, a road 90 where there are sidewalks. Anything that stands on the ground (benches, lamps, fences, fountains, trees) is a wall.
  // the working memory of a search (cost so far, where from, the stamp of the search that wrote the cell): one for every town, as large
  // as the largest grid searched. It was 12 bytes a cell kept with every plan (7-9 MB on the page after a flight over a few towns),
  // though one search runs at a time and a stamp tells its cells from the ones left by any other
  sc: { n: 0, g: null, from: null, st: null, stamp: 0 },
  scr(n) { const s = this.sc; if (n > s.n) { s.n = n; s.g = new Float32Array(n); s.from = new Int32Array(n); s.st = new Uint32Array(n); s.stamp = 0; } s.stamp++; return s; },
  // (made in steps, as the census is: navG; nav makes what is left of them at once)
  nav(P) { if (!P.nav) { const g = P.ng || (P.ng = this.navG(P)); while (!g.next().done); P.ng = null; } return P.nav; },
  *navG(P) {
    if (typeof HNav !== 'undefined' && HNav.walkG) {
      if (!P._hnav && HNav.blockDataG) { const bg = HNav.blockDataG(P.L, P.s, P); while (!bg.next().done) yield 'ways'; }
      yield* HNav.walkG(P);
      return;
    }
    const S = P.S, W = (S + 1) >> 1, m = P.m, c = new Uint8Array(W * W), ob = new Uint8Array(W * W), rd = P.sw ? 90 : 12, CO = [24, rd, 10, 10, rd, 10, 40, 40, 13, 0, 22, 0, 13];
    const block = (x, z) => { x -= P.ox; z -= P.oz; if (x >= 0 && z >= 0 && x < S && z < S) ob[(z >> 1) * W + (x >> 1)] = 1; };
    for (const b of P.boxes) if (b[4] >= 1 && b[1] <= 7 && b[3] - b[0] < 40 && b[5] - b[2] < 40) for (let z = b[2]; z <= b[5]; z++) for (let x = b[0]; x <= b[3]; x++) block(x, z);
    for (const t of P.trees) block(t.x, t.z);
    for (const u of P.und || []) if (u.kind === 'bush' || u.kind === 'sap') block(u.x, u.z);   // a bush of the land on the ground of the place (33_meet.js)
    yield 'ways';
    // the inside of every building that stands on the ground is a wall, whatever its lot is painted (a gas station stands on asphalt);
    // open volumes on posts (arcades, porches) and the far block of a car park are walked through
    const inb = new Uint8Array(S * S);
    for (const b of P.bld) for (const v of b.vols) { if (v.y0 >= 9 || v.lo || (v.F && v.F.pr)) continue; for (let z = Math.max(0, v.z0 + 1 - P.oz); z < Math.min(S, v.z1 - P.oz); z++) inb.fill(1, z * S + Math.max(0, v.x0 + 1 - P.ox), z * S + Math.max(0, Math.min(S, v.x1 - P.ox))); }
    yield 'ways';
    for (let z = 0; z < W; z++) { if (!(z & 63)) yield 'ways'; for (let x = 0; x < W; x++) {
      const q = z * W + x; if (ob[q]) continue; let v = 255, free = 0;
      for (let k = 0; k < 4; k++) { const i = Math.min(S - 1, 2 * z + (k >> 1)) * S + Math.min(S - 1, 2 * x + (k & 1)), t = inb[i] ? 0 : CO[m[i]] || 0; if (t) { free++; if (t < v) v = t; } }
      c[q] = free > 1 ? v : 0;
    } }
    { // room to pass: a node next to a wall, a fence, a bench or a tree costs more, and one two nodes away a little more, so the ways keep
      // a step or two off them instead of scraping along (where there is no other room, a sidewalk along a house, they still go there)
      const near = new Uint8Array(W * W);
      for (let z = 0; z < W; z++) { if (!(z & 31)) yield 'ways'; for (let x = 0; x < W; x++) if (!c[z * W + x]) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= W || Z >= W) continue; const k = Math.max(Math.abs(dx), Math.abs(dz)), q = Z * W + X; if (c[q] && (!near[q] || k < near[q])) near[q] = k;
      } }
      for (let q = 0; q < W * W; q++) if (near[q] && c[q] < 90) c[q] = Math.min(89, c[q] + (near[q] === 1 ? 12 : 4));
    }
    for (const zb of P.zeb || []) for (let d = -zb[4]; d <= zb[4]; d++) for (let a = -2; a <= 2; a++) { const x = Math.round(zb[0] + zb[2] * a - zb[3] * d - P.ox) >> 1, z = Math.round(zb[1] + zb[3] * a + zb[2] * d - P.oz) >> 1, q = z * W + x; if (x >= 0 && z >= 0 && x < W && z < W && c[q] === 90) c[q] = 11; }
    this.stands(P, c, W);
    const open = (x, z) => { const q = (Math.floor(z - P.oz) >> 1) * W + (Math.floor(x - P.ox) >> 1); if (q >= 0 && q < c.length && !c[q] && m[Math.floor(z - P.oz) * S + Math.floor(x - P.ox)] !== SM.BLD) c[q] = 22; };
    for (const h of P.homes) open(h.x, h.z); for (const sh of P.shops) open(sh.x, sh.z); for (const v of P.venues || []) open(v.x, v.z); for (const c of P.civic || []) open(c.x, c.z);
    if (typeof Fest !== 'undefined') yield* Fest.onNavG(P, { W, c });   // street-food carts are walls from the first route on (79_fest.js)
    { // a pocket of a few cells shut in by things (the inside of a well's rim) is no place to walk to: the nearest node of a walk must not land there
      const dr = new Uint8Array(W * W), at = (x, z) => { const q = (Math.floor(z - P.oz) >> 1) * W + (Math.floor(x - P.ox) >> 1); if (q >= 0 && q < dr.length) dr[q] = 1; };
      for (const h of P.homes) at(h.x, h.z); for (const sh of P.shops) at(sh.x, sh.z);
      const seen = new Uint8Array(W * W), st = [], cells = []; let nq = 0;
      for (let q0 = 0; q0 < W * W; q0++) {
        if (!(q0 & 32767)) yield 'ways';
        if (!c[q0] || seen[q0]) continue; seen[q0] = 1; st.push(q0); cells.length = 0; let door = 0;
        while (st.length) { const q = st.pop(); if (!(++nq & 8191)) yield 'ways'; if (cells.length < 9) cells.push(q); door |= dr[q]; const x = q % W, z = (q / W) | 0;
          for (let k = 0; k < 4; k++) { const X = x + (k === 0) - (k === 1), Z = z + (k === 2) - (k === 3); if (X < 0 || Z < 0 || X >= W || Z >= W) continue; const r = Z * W + X; if (c[r] && !seen[r]) { seen[r] = 1; st.push(r); } } }
        if (!door && cells.length < 9) for (const q of cells) c[q] = 0;
      }
    }
    P.nav = { W, c };
  },
  // Where a car stands is no way for a walker: the stalls of the car parks and the kerb bays cost more than a carriageway, so a way goes
  // round them, between two cars or along the walk, and only who gets in or out steps there. The body near the eye follows its way
  // (Sim.walk with no search of its own), and a row of stalls used to be crossed as if it were an empty yard, through the parked cars.
  // Not a wall: an old plan may shut a door behind its stalls, and a worse way is better than none
  stands(P, c, W) {
    const put = (x, z, yaw) => {
      const fx = Math.sin(yaw), fz = Math.cos(yaw), R = FOLK_STAND.l + 1, x0 = Math.floor(x - R - P.ox) >> 1, x1 = Math.floor(x + R - P.ox) >> 1, z0 = Math.floor(z - R - P.oz) >> 1, z1 = Math.floor(z + R - P.oz) >> 1;
      for (let Z = Math.max(0, z0); Z <= Math.min(W - 1, z1); Z++) for (let X = Math.max(0, x0); X <= Math.min(W - 1, x1); X++) {
        const dx = 2 * X + 1 + P.ox - x, dz = 2 * Z + 1 + P.oz - z, q = Z * W + X;
        if (c[q] && Math.abs(dx * fx + dz * fz) <= FOLK_STAND.l && Math.abs(dx * fz - dz * fx) <= FOLK_STAND.w) c[q] = FOLK_STAND.c;
      }
    };
    for (const lot of P.parking || []) for (const q of lot.stalls) put(q.x + .5, q.z + .5, lot.dir & 1 ? Math.PI / 2 : 0);
    for (const b of P.kerb || []) put(b.x, b.z, b.yaw);
  },
  // the walkable node nearest to a point (a point of a walk may fall deep inside a big building, a hall or a barn: the ring grows
  // up to 48 cells, so the way ends at its wall instead of running straight through it)
  snap(P, nv, x, z) {
    const W = nv.W, c = nv.c, cx = Math.floor(x - P.ox) >> 1, cz = Math.floor(z - P.oz) >> 1; let best = -1, bd = 1e9;
    for (let r = 0; r <= 24 && best < 0; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;   // the ring only: the inner ones were looked at already
      const ix = cx + dx, iz = cz + dz; if (ix < 0 || iz < 0 || ix >= W || iz >= W || !c[iz * W + ix]) continue;
      const d = (ix * 2 + 1 + P.ox - x) ** 2 + (iz * 2 + 1 + P.oz - z) ** 2; if (d < bd) { bd = d; best = iz * W + ix; }
    }
    return best;
  },
  // the point of a node to walk through: the middle of its cheapest cells (so a narrow sidewalk is walked along its own middle, not along the kerb)
  rep(P, nv, n) {
    const W = nv.W, S = P.S, m = P.m, x = n % W, z = (n / W) | 0, rd = P.sw ? 90 : 12, CO = [24, rd, 10, 10, rd, 10, 40, 40, 13, 0, 22, 0, 13]; let sx = 0, sz = 0, k = 0, v = 255;
    for (let i = 0; i < 4; i++) { const X = Math.min(S - 1, 2 * x + (i & 1)), Z = Math.min(S - 1, 2 * z + (i >> 1)), t = CO[m[Z * S + X]] || 0; if (!t || t > v) continue; if (t < v) { v = t; sx = sz = k = 0; } sx += X + .5; sz += Z + .5; k++; }
    return k ? [sx / k + P.ox, sz / k + P.oz] : [2 * x + 1 + P.ox, 2 * z + 1 + P.oz];
  },
  // the way from place A to place B: { p: [x, z, …], L: the length walked at every point, len } (null — no way, undefined — not computed yet: a few are found per frame)
  // A search is work too (a way round a big school in a city: up to 100 ms), so it is made in steps (routeG). In a frame of the game
  // the searches end at an hour (Folk.update: this.due); one that is not done by then goes on in the next frame, before any other
  // begins (they share the scratch). Whoever asks outside a frame (a card, a tool) gets the answer at once
  route(P, A, B) {
    const key = A.x + ',' + A.z + ',' + B.x + ',' + B.z, r = this.rc.get(key); if (r !== undefined) return r;
    let q = this.rq; if (q && q.key !== key) { if (!this.search(q)) return undefined; q = null; }
    if (!q) { if (this.budget <= 0) return undefined; this.budget--; q = this.rq = { key, g: this.routeG(P, A, B) }; }
    return this.search(q) ? this.rc.get(key) : undefined;
  },
  search(q) { while (now() < this.due) { const r = q.g.next(); if (!r.done) continue; this.rq = null; if (this.rc.size > 600) this.rc.delete(this.rc.keys().next().value); this.rc.set(q.key, r.value); return true; } return false; },
  *routeG(P, A, B) {
    let r;
    const nv = this.nav(P), W = nv.W, c = nv.c, sc = this.scr(W * W), g = sc.g, from = sc.from, st = sc.st, a = this.snap(P, nv, A.x, A.z), b = this.snap(P, nv, B.x, B.z), stamp = sc.stamp;
    r = null;
    if (a >= 0 && b >= 0) {
      const bx = b % W, bz = (b / W) | 0, heap = [a], hk = [0]; g[a] = 0; from[a] = -1; st[a] = stamp;
      const push = (n, k) => { let i = heap.length; heap.push(n); hk.push(k); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = n; hk[i] = k; };
      const pop = () => { const top = heap[0], n = heap.pop(), k = hk.pop(), len = heap.length; if (len) { let i = 0; for (;;) { let q = 2 * i + 1; if (q >= len) break; if (q + 1 < len && hk[q + 1] < hk[q]) q++; if (hk[q] >= k) break; heap[i] = heap[q]; hk[i] = hk[q]; i = q; } heap[i] = n; hk[i] = k; } return top; };
      let found = false;
      for (let it = 0; heap.length && it < 250000; it++) {   // a big school or a station is a wall: the way round it may search most of a city
        if (!(it & 1023) && it) yield;
        const n = pop(); if (n === b) { found = true; break; }
        const nx = n % W, nz = (n / W) | 0, gn = g[n];
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue; const x = nx + dx, z = nz + dz; if (x < 0 || z < 0 || x >= W || z >= W) continue;
          const q = z * W + x, cq = c[q]; if (!cq || (dx && dz && (!c[nz * W + x] || !c[z * W + nx]))) continue;   // no cutting of corners
          const ng = Math.fround(gn + cq * (dx && dz ? 1.414 : 1));
          if (st[q] === stamp && g[q] <= ng) continue; st[q] = stamp; g[q] = ng; from[q] = n;
          const hx = Math.abs(x - bx), hz = Math.abs(z - bz); push(q, ng + 13 * (Math.max(hx, hz) + .414 * Math.min(hx, hz)));   // a greedy estimate: the way may be a little longer, the search is much shorter
        }
      }
      if (found) {
        const N = []; for (let n = b; n >= 0; n = from[n]) N.push(n); N.reverse();
        // straighten: a point is dropped while the straight line past it stays on ground that is no worse than the way itself
        const pts = N.map(n => this.rep(P, nv, n)), los = (i, j) => {
          const p = pts[i], q = pts[j], lim = Math.max(c[N[i]], c[N[j]], 13), k = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]));
          for (let t = 1; t < k; t++) { const v = c[(Math.floor(p[1] + (q[1] - p[1]) * t / k - P.oz) >> 1) * W + (Math.floor(p[0] + (q[0] - p[0]) * t / k - P.ox) >> 1)]; if (!v || v > lim) return false; }
          return true;
        };
        const o = A.snap ? [pts[0][0], pts[0][1]] : [A.x, A.z]; for (let i = 0; i < N.length - 1;) { let j = i + 1; while (j + 1 < N.length && j - i < 40 && los(i, j + 1)) j++; o.push(pts[j][0], pts[j][1]); i = j; }
        if (!B.snap) o.push(B.x, B.z); else if (o.length < 4) o.push(pts[N.length - 1][0], pts[N.length - 1][1]);
        const L = new Float32Array(o.length >> 1); for (let i = 2; i < o.length; i += 2) L[i >> 1] = L[(i >> 1) - 1] + Math.hypot(o[i] - o[i - 2], o[i + 1] - o[i - 1]);
        r = { p: o, L, len: L[L.length - 1] };
      }
    }
    if (!r) {   // no way found: straight there, between the same end points a found way would have (a place that snaps to the grid is left from where the way to it ended)
      const pa = A.snap && a >= 0 ? this.rep(P, nv, a) : [A.x, A.z], pb = B.snap && b >= 0 ? this.rep(P, nv, b) : [B.x, B.z], len = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
      r = { p: [pa[0], pa[1], pb[0], pb[1]], L: new Float32Array([0, len]), len, bad: 1 };
    }
    return r;
  },
  // How long the way between two places is, cells (Infinity: none of `max` cells or less): the search of routeG in small, with the same
  // costs and the same estimate, so the answer is the way a walker takes (before it is straightened: a little more). It runs in a
  // window of its own round the two (a way of max cells does not leave it) and touches no search that is under way (Folk.sc)
  walk(P, A, B, max) {
    const nv = this.nav(P), W = nv.W, c = nv.c, a = this.snap(P, nv, A.x, A.z), b = this.snap(P, nv, B.x, B.z); if (a < 0 || b < 0) return Infinity; if (a === b) return 0;
    const ax = a % W, az = (a / W) | 0, bx = b % W, bz = (b / W) | 0, R = Math.ceil(max / 4) + 12, x0 = ((ax + bx) >> 1) - R, z0 = ((az + bz) >> 1) - R, side = 2 * R + 1, N = side * side;
    if (Math.max(Math.abs(ax - bx), Math.abs(az - bz)) > 2 * R - 2) return Infinity;
    let sc = this.ws; if (!sc || sc.g.length < N) sc = this.ws = { g: new Float32Array(N), l: new Uint16Array(N) }; const g = sc.g, l = sc.l; g.fill(Infinity, 0, N);
    const lb = (bz - z0) * side + bx - x0, la = (az - z0) * side + ax - x0, heap = [la], hk = [0]; g[la] = 0; l[la] = 0;
    const push = (n, k) => { let i = heap.length; heap.push(n); hk.push(k); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = n; hk[i] = k; };
    const pop = () => { const top = heap[0], n = heap.pop(), k = hk.pop(), len = heap.length; if (len) { let i = 0; for (;;) { let q = 2 * i + 1; if (q >= len) break; if (q + 1 < len && hk[q + 1] < hk[q]) q++; if (hk[q] >= k) break; heap[i] = heap[q]; hk[i] = hk[q]; i = q; } heap[i] = n; hk[i] = k; } return top; };
    while (heap.length) {
      const n = pop(); if (n === lb) return l[n] * .4;   // (a step of the net is 2 cells: 5 units of 0.4 straight, 7 across)
      const nx = n % side, nz = (n / side) | 0, gn = g[n], gx = x0 + nx, gz = z0 + nz;
      if (l[n] * .4 + 2 * Math.hypot(gx - bx, gz - bz) > max) continue;   // (too long by now, whatever comes: not this way)
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue; const x = nx + dx, z = nz + dz, X = gx + dx, Z = gz + dz; if (x < 0 || z < 0 || x >= side || z >= side || X < 0 || Z < 0 || X >= W || Z >= W) continue;
        const cq = c[Z * W + X]; if (!cq || (dx && dz && (!c[gz * W + X] || !c[Z * W + gx]))) continue;   // no cutting of corners
        const ng = Math.fround(gn + cq * (dx && dz ? 1.414 : 1)), t = z * side + x; if (g[t] <= ng) continue; g[t] = ng; l[t] = l[n] + (dx && dz ? 7 : 5);
        const hx = Math.abs(X - bx), hz = Math.abs(Z - bz); push(t, ng + 13 * (Math.max(hx, hz) + .414 * Math.min(hx, hz)));
      }
    }
    return Infinity;
  },
  // Multi-modal inter-settlement citizen journey via HNav (walk -> bus/rail/ferry -> walk)
  multiRoute(L, A, B, mode) {
    if (typeof HNav === 'undefined') return null;
    return HNav.route(L, A.x, A.z, B.x, B.z, { mode: mode || (HNAV_MODE.FOOT | HNAV_MODE.BUS | HNAV_MODE.RAIL | HNAV_MODE.HULL) });
  },
  // the point of a way after d cells of it
  along(r, d, o, ox, oz) {
    const L = r.L, p = r.p; let lo = 1, hi = L.length - 1; d = clamp(d, 0, r.len);
    while (lo < hi) { const m = (lo + hi) >> 1; if (L[m] < d) lo = m + 1; else hi = m; }
    const a = lo - 1, f = (d - L[a]) / Math.max(1e-6, L[lo] - L[a]), e = Math.min(1, d / 3, (r.len - d) / 3);   // the personal side step fades out at both ends
    o.x = p[a * 2] + (p[lo * 2] - p[a * 2]) * f + ox * e; o.z = p[a * 2 + 1] + (p[lo * 2 + 1] - p[a * 2 + 1]) * f + oz * e; o.yaw = Math.atan2(p[lo * 2] - p[a * 2], p[lo * 2 + 1] - p[a * 2 + 1]);
  },
});

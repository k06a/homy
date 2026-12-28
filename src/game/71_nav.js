// ---------- finding the way: nobody walks through walls, fences or each other ----------
// Three cheap layers, used by everything that walks (animals, dogs, neighbours, the residents of settlements):
//   1. the far plan is not here: streets, gates and doors come from the generators (Life.route, Folk.route);
//   2. Nav.go — one step towards a point over the real voxels: straight while the way is free, and when something is in the way
//      (a wall, a fence, a pond, furniture, whatever the player has built) an A* search over a small window of cells around the body
//      finds the way round. The floor is looked up lazily, only in the cells the search touches, so a search costs a fraction of
//      a millisecond and at most NAV_PER of them run per frame;
//      People (Nav.MAN) may also climb and jump where walking is over: a ledge of 2 cells, a jump onto 3, a drop of 4. Those are edges
//      of the same search with a price, so a gate or a way round that is near still wins and a jump is what is left for the thicket;
//   3. Nav.crowd — bodies are discs that do not overlap: every frame the overlapping pairs are moved apart (those who stand, sit or
//      are the player stay, those who walk give way and keep to the right), which makes walkers flow around each other.
// Nothing is stored: a way is recomputed from the world whenever it is needed, the world itself stays the only source of truth.
const NAV_PIT = { min: 3, max: 16, out: 6 };   // cells: the ledge a body scrambles onto out of a pit it fell into is no lower and no higher than these; `out` cells off its rim the pit is behind it (Nav.pit)
const NAV_N = 96, NAV_PER = 8, NAV_MAX = 2600;   // window side in cells, searches per frame, nodes a search may open
// whoever has walked NAV_LOST cells and is still within NAV_SPOT of one place makes no headway (Nav.go)
const NAV_LOST = 3, NAV_SPOT = .75;
const NAV_RX = [-1, 0, 1, 1, 1, 0, -1, -1], NAV_RZ = [-1, -1, -1, 0, 1, 1, 1, 0];   // the ring round a cell, in turn
const Nav = {
  w: null, left: NAV_PER, n: 0, ms: 0, stamp: 0, bodies: [], bn: 0, t: 0, fms: 0,   // fms — milliseconds the searches of this frame took (no new search after 3)
  H: new Int16Array(NAV_N * NAV_N), ok: new Uint8Array(NAV_N * NAV_N), st: new Uint16Array(NAV_N * NAV_N), cl: new Uint16Array(NAV_N * NAV_N),
  g: new Float32Array(NAV_N * NAV_N), from: new Int16Array(NAV_N * NAV_N), op: new Uint16Array(NAV_N * NAV_N), ld: new Uint8Array(64),
  reset(w) { this.w = w; this.bodies = []; this.bn = 0; this.left = NAV_PER; this.kn = 0; if (w) w.ed = []; },
  // what a body needs: up/dn — the step it takes up and down, hh — its height, r — free cells it needs around itself, l — how far ahead of itself it looks,
  // ju/jd — how high it climbs or jumps and how deep it jumps down when walking does not get it there (only along a way that was searched for)
  // wade — how deep the water it walks through (cells; 1 when not said)
  MAN: { up: 1, dn: 2, ju: 3, jd: 4, hh: 8, r: 1, l: .7 }, DOG: { up: 1, dn: 3, hh: 3, r: 0, l: .8 },
  LOT: { up: 3, dn: 4, hh: 8 },   // the floors of a home lot round the level of its door: a porch, a terrace, a sunken garden (Life.buildGrid)
  loaded(X, Z) { const c = this.w.cols.get(ckey(X >> 4, Z >> 4)); return !!c && c.ready; },
  // The step of everybody on foot: the floor of column (X, Z) for a body of profile o that comes from height y — the feet level, or -1
  // (a wall, a drop, no headroom, water deeper than it wades). One question for the search of a way, the residents' lots, animals, pets,
  // herds and the birds of a square: who asks says what its body can do, as data
  feet(X, Z, y, o, j) {
    const w = this.w, Y = Ground.cell(w, X, Z, y + (j && o.ju || o.up), y - (j && o.jd || o.dn)); if (Y < 0 || !Ground.room(w, X, Y, Z, o.hh)) return -1;
    const id = w.get(X, Y + (o.wade != null ? o.wade : 1), Z); return id && w.transp[id] === 2 ? -1 : Y;
  },
  // where the feet of walker c land when it steps onto (x, z) from where it stands: the height, or null (the same reasons, or a column
  // that is not loaded). Its profile is its own (c.no of a creature), a dog's or a person's.
  // A floor that fell away under it (a crater, a hole dug or blown under its feet) is gone down to, to the bottom of the pit; from there
  // it scrambles out over ledges higher than a step (c.ldg: a wall of solid cells, not a shelf over its head) until the pit is behind it
  foot(c, x, z) {
    const w = this.w, X = Math.floor(x), Z = Math.floor(z), Y = Math.floor(c.y + .01), o = c.no || (c.dog ? this.DOG : this.MAN); if (!this.loaded(X, Z)) return null;
    if (c.ldg && Math.hypot(c.x - c.lx, c.z - c.lz) > c.ld + NAV_PIT.out) c.ldg = c.ld = 0;   // out of the pit: steps as usual again
    let y = this.feet(X, Z, Y, o);
    if (y !== Y + 1 && c.ldg && w.solid(X, Y, Z)) { const t = Ground.rim(w, X, Z, Y, c.ldg), u = t < 0 ? -1 : this.feet(X, Z, t, { up: 0, dn: 0, hh: o.hh, wade: o.wade }); if (u >= 0) y = u; }
    if (y < 0 && !w.solid(X, Y, Z) && !w.solid(X, Y - o.dn - 2, Z)) {
      const g = Ground.at(x, z, Y), G = g == null ? -1 : Math.floor(g), id = g == null ? 0 : w.get(X, G + 1, Z); if (g == null || g >= Y - o.dn - 1 || !Ground.room(w, X, G, Z, o.hh) || id && w.transp[id] === 2) return null;
      this.pit(c, Y - g); return g;
    }
    return y < 0 ? null : y;
  },
  // Nothing at all under the feet of c (the floor went and foot() knows no way down: the bottom is water, or too low for it): the height
  // it comes down to (Drop.under: whatever is first below, the water too). A drop of a cell or more leaves the mark of a pit. null: it
  // stands on something
  sink(c) {
    if (!this.loaded(Math.floor(c.x), Math.floor(c.z))) return null;
    const g = Drop.under(c.x, c.z, c.y); if (g == null) return null;
    const d = Math.floor(c.y + .01) - g; if (d >= 1) this.pit(c, d); return g;
  },
  // c went down into a pit d cells deep: until it is out again (NAV_PIT.out cells off the rim: d cells from where it fell) it scrambles
  // up ledges higher than a step, as high as the rim of a round crater that deep is steep (a ball of reach R is a wall √2R high in its
  // last cell). The mark is c.ldg (with c.ld, c.lx, c.lz) and this module alone writes it. (Not c.pit: that one is the pitch of the
  // body in the picture, and a 3 written there drew every animal that fell into a crater on its back for good.)
  pit(c, d) { c.ldg = Math.max(c.ldg || 0, Math.min(NAV_PIT.max, Math.max(NAV_PIT.min, Math.ceil(Math.sqrt(2 * d)) + 2))); c.lx = c.x; c.lz = c.z; c.ld = Math.max(d, c.ld || 0); },
  // may a body stand at this point of the world (coming from height y)?
  free(x, z, y, o, j) { const X = Math.floor(x), Z = Math.floor(z); return !this.loaded(X, Z) || this.feet(X, Z, Math.floor(y + .01), o, j) >= 0; },
  // ---- the search window: cell q = (iz * N + ix), heights and clearance are computed once per search ----
  hq(q, y) {
    if (this.st[q] !== this.stamp) {
      this.st[q] = this.stamp; this.ok[q] = 0;
      const X = this.ox + q % NAV_N, Z = this.oz + ((q / NAV_N) | 0), k = ((Z >> 4) - (this.oz >> 4)) * 8 + (X >> 4) - (this.ox >> 4); let l = this.ld[k];
      if (!l) l = this.ld[k] = this.loaded(X, Z) ? 1 : 2;
      this.H[q] = l === 1 ? this.feet(X, Z, y, this.o, 1) : -1;
    }
    return this.H[q];
  },
  // the height of cell q for a body that comes from height y, -1 — it cannot stand there
  node(q, y) {
    const o = this.o, h = this.hq(q, y); if (h < 0 || h > y + (o.ju || o.up) || h < y - (o.jd || o.dn)) return -1;
    if (o.r) {
      let k = this.ok[q];
      if (!k) {
        k = 1; const ix = q % NAV_N, iz = (q / NAV_N) | 0, r = o.r;
        for (let b = -r; b <= r && k === 1; b++) for (let a = -r; a <= r; a++) { const x = ix + a, z = iz + b; if (x < 0 || z < 0 || x >= NAV_N || z >= NAV_N) continue; const n = this.hq(z * NAV_N + x, h); if (n < 0 || (o.ju ? n > h + o.ju : Math.abs(n - h) > 1)) { k = 2; break; } }
        this.ok[q] = k;
      }
      if (k === 2) return -1;
    }
    return h;
  },
  // is the e-th cell of the ring round the cell (x, z) of the window shut for a body on the floor h?
  shut(x, z, e, h) { const n = this.hq((z + NAV_RZ[e]) * NAV_N + x + NAV_RX[e], h); return n < 0 || Math.abs(n - h) > (this.o.ju || 1); },
  // a straight walk (no jumps) from (x0, z0) at height y to (x1, z1), in window coordinates?
  // (a diagonal step needs one of the two cells beside it: no slipping between two blocks that meet at a corner)
  line(x0, z0, y, x1, z1) {
    const o = this.o, n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 3); let px = Math.floor(x0), pz = Math.floor(z0);
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = Math.floor(x0 + (x1 - x0) * t), z = Math.floor(z0 + (z1 - z0) * t); if (x < 0 || z < 0 || x >= NAV_N || z >= NAV_N) return false;
      if (x === px && z === pz) continue;
      if (x !== px && z !== pz && this.node(pz * NAV_N + x, y) < 0 && this.node(z * NAV_N + px, y) < 0) return false;
      const h = this.node(z * NAV_N + x, y); if (h < 0 || h > y + o.up || h < y - o.dn) return false; y = h; px = x; pz = z;
    }
    return true;
  },
  // The way from (x0, y0, z0) to (x1, z1) for a body o: a list of [x, z] points to walk through (the first is not the start).
  // list.part — the goal itself cannot be reached, the way ends as near to it as one can get. null — no way at all,
  // undefined — not now (the searches of this frame are used up, ask again)
  find(x0, y0, z0, x1, z1, o) {
    if (this.left <= 0 || this.fms > 3) return undefined; this.left--;
    const t0 = now(), N = NAV_N, half = N / 2 - 6; let far = false;
    { const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz); if (d > half * 1.6) { x1 = x0 + dx / d * half * 1.6; z1 = z0 + dz / d * half * 1.6; far = true; } }   // too far for one window: as far as it reaches
    this.ox = Math.floor((x0 + x1) / 2) - N / 2; this.oz = Math.floor((z0 + z1) / 2) - N / 2; this.o = o; this.ld.fill(0);
    if (++this.stamp > 65000) { this.stamp = 1; this.st.fill(0); this.cl.fill(0); this.op.fill(0); }
    const stamp = this.stamp, cl = this.cl, op = this.op, g = this.g, from = this.from, H = this.H;
    const sx = Math.floor(x0) - this.ox, sz = Math.floor(z0) - this.oz, bx = clamp(Math.floor(x1) - this.ox, 0, N - 1), bz = clamp(Math.floor(z1) - this.oz, 0, N - 1), a = sz * N + sx, b = bz * N + bx;
    // the start cell is taken as it is: the body stands there whatever is around
    const ys = this.hq(a, Math.floor(y0 + .01)); if (ys < 0) { H[a] = Math.floor(y0 + .01); } this.ok[a] = 1;
    // …and where it has no room for its shoulders on every side (beside a wall, in the corner of two), so are the cells beside it: there was
    // no way out of any corner. Such a way leads first of all to the nearest cell with room, before its string is pulled
    let nook = false;
    if (o.r) { for (let k = -o.r; k <= o.r && !nook; k++) for (let i = -o.r; i <= o.r; i++) { const x = sx + i, z = sz + k; if (x < 0 || z < 0 || x >= N || z >= N) continue; const h = this.hq(z * N + x, H[a]); if (h < 0 || Math.abs(h - H[a]) > (o.ju || 1)) { nook = true; break; } } }
    if (nook) for (let k = -1; k <= 1; k++) for (let i = -1; i <= 1; i++) {
      const x = sx + i, z = sz + k; if (!(i || k) || x < 1 || z < 1 || x >= N - 1 || z >= N - 1) continue;
      const q = z * N + x, h = this.hq(q, H[a]); if (h < 0 || Math.abs(h - H[a]) > 1 || this.node(q, H[a]) >= 0) continue;
      // (walls on one side of it only: where the ring round the cell is shut in two places it is a gap narrower than the shoulders)
      let n = 0; for (let e = 0, was = this.shut(x, z, 7, h); e < 8; e++) { const on = this.shut(x, z, e, h); if (on && !was) n++; was = on; }
      if (n < 2) this.ok[q] = 3;
    }
    let out = null;
    if (this.line(x0 - this.ox, z0 - this.oz, H[a], x1 - this.ox, z1 - this.oz)) { out = [[x1, z1]]; if (far) out.part = true; }
    else {
      const heap = [a], hk = [0]; g[a] = 0; from[a] = -1; op[a] = stamp;
      const push = (n, k) => { let i = heap.length; heap.push(n); hk.push(k); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = n; hk[i] = k; };
      const pop = () => { const top = heap[0], n = heap.pop(), k = hk.pop(), len = heap.length; if (len) { let i = 0; for (;;) { let q = 2 * i + 1; if (q >= len) break; if (q + 1 < len && hk[q + 1] < hk[q]) q++; if (hk[q] >= k) break; heap[i] = heap[q]; hk[i] = hk[q]; i = q; } heap[i] = n; hk[i] = k; } return top; };
      const est = (x, z) => { const hx = Math.abs(x - bx), hz = Math.abs(z - bz); return 1.15 * (Math.max(hx, hz) + .414 * Math.min(hx, hz)); };
      let best = a, be = est(sx, sz), found = false;
      for (let it = 0; heap.length && it < NAV_MAX; it++) {
        const n = pop(); if (cl[n] === stamp) continue; cl[n] = stamp;
        if (n === b) { found = true; best = n; break; }
        const nx = n % N, nz = (n / N) | 0, gn = g[n], hn = H[n];
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue; const x = nx + dx, z = nz + dz; if (x < 0 || z < 0 || x >= N || z >= N) continue;
          const q = z * N + x; if (cl[q] === stamp) continue; const hq = this.node(q, hn); if (hq < 0) continue;
          const dh = hq - hn, jump = dh > o.up ? (dh > 2 ? 6 + dh : 2.5) : -dh > o.dn ? Math.max(3, -dh - 1) : 0;   // a climb, a jump or a drop: a way on foot that is a little longer is better (a ladder costs its height: a builder went over the roof of a house, 35 up and 35 down, for a block that lay on the lawn behind him)
          if (dx && dz && (jump || this.node(nz * N + x, hn) < 0 || this.node(z * N + nx, hn) < 0)) continue;   // no cutting of corners
          const ng = Math.fround(gn + (dx && dz ? 1.414 : 1) + jump);
          if (op[q] === stamp && g[q] <= ng) continue;
          op[q] = stamp; g[q] = ng; from[q] = n; const e = est(x, z); if (e < be) { be = e; best = q; } push(q, ng + e);
        }
      }
      if (best !== a) {
        const C = []; for (let n = best; n !== a && n >= 0; n = from[n]) C.push(n); C.push(a); C.reverse();
        // pull the string: a point is dropped while the straight walk past it is free
        out = []; let i = 0;
        if (nook) { let j = 1; while (j < C.length && this.ok[C[j]] === 3) j++; if (j < C.length - 1) { out.push([C[j] % N + .5 + this.ox, ((C[j] / N) | 0) + .5 + this.oz]); i = j; } }
        while (i < C.length - 1) { let j = Math.min(C.length - 1, i + 48); const px = C[i] % N + .5, pz = ((C[i] / N) | 0) + .5; while (j > i + 1 && !this.line(px, pz, H[C[i]], C[j] % N + .5, ((C[j] / N) | 0) + .5)) j--; out.push([C[j] % N + .5 + this.ox, ((C[j] / N) | 0) + .5 + this.oz]); i = j; }
        if (found && !far) out[out.length - 1] = [x1, z1]; else out.part = true;
      }
    }
    { const dt = now() - t0; this.n++; this.ms += dt; this.fms += dt; }
    return out;
  },

  // ---- one step of a body b = { x, y, z } towards (tx, tz), k cells long ----
  // 1 — moved (b.x, b.z changed; the caller takes care of the height and of the turn towards b.nx, b.nz), 0 — stands: the way is being
  // looked for, -1 — there is no way. The way found is kept on the body (b.nv) until the goal moves.
  // A step made is not headway: the feet look .7 of a cell ahead and the walls keep the shoulders .9 off (rad), so whoever came to a flat
  // wall or into the corner of two stepped forth and was put back every frame, for good, and was told that he moved. Whoever has walked
  // NAV_LOST cells and is still on the same spot (b.hx, b.hz) is lost: the point of the way beside him counts as reached, else the way
  // round is looked for from where he stands, and where that is the same step again there is no way for a while (v.lost)
  go(b, tx, tz, k, o) {
    let v = b.nv;
    if (v && (Math.abs(v.gx - tx) > 2.5 || Math.abs(v.gz - tz) > 2.5)) v = b.nv = null;
    if (v && v.lost) { if (v.t > this.t) return -1; v.lost = false; b.hs = 0; }
    if (b.hx == null || Math.hypot(b.x - b.hx, b.z - b.hz) > NAV_SPOT) { b.hx = b.x; b.hz = b.z; b.hs = 0; }
    let wx = tx, wz = tz, lost = b.hs > NAV_LOST;
    if (lost && v && v.p && v.i < v.p.length - 1 && Math.hypot(v.p[v.i][0] - b.x, v.p[v.i][1] - b.z) < 1.5) { v.i++; b.hs = 0; lost = false; }
    if (v && v.p) {
      for (;;) { const q = v.p[v.i]; if (!q) break; if (Math.hypot(q[0] - b.x, q[1] - b.z) < .5 || b.jam > .6 && Math.hypot(q[0] - b.x, q[1] - b.z) < 2.4) { v.i++; continue; } wx = q[0]; wz = q[1]; break; }
      if (v.i >= v.p.length) { const part = v.p.part; b.nv = v = null; if (part) return -1; }
    }
    const dx = wx - b.x, dz = wz - b.z, d = Math.hypot(dx, dz); if (d < 1e-4) return 1;
    const s = Math.min(d, k), lead = Math.min(d, s + (o.l || .45));
    let ux = dx / d, uz = dz / d;
    if (typeof Occ !== 'undefined' && Occ.avoid && k > 0.02) {
      const av = Occ.avoid(b, b.x, b.z, ux * 6, uz * 6, 1 / 30), sp = Math.hypot(av.vx, av.vz);
      if (av.who && av.who.units && sp > 0.5) { ux = av.vx / sp; uz = av.vz / sp; }
    }
    const nx = b.x + ux * s, nz = b.z + uz * s;
    b.nx = ux; b.nz = uz;
    // straight ahead only on foot; along a way that was searched for also over what has to be climbed or jumped
    const j = v && v.p ? 1 : 0, y = Math.floor(b.y + .01), lx = Math.floor(b.x + dx / d * lead), lz = Math.floor(b.z + dz / d * lead), fa = this.loaded(lx, lz) ? this.feet(lx, lz, y, o, j) : y;
    const cx = Math.floor(b.x), cz = Math.floor(b.z), ex = Math.floor(nx), ez = Math.floor(nz), cut = cx !== ex && cz !== ez && !this.free(nx, b.z, b.y, o, j) && !this.free(b.x, nz, b.y, o, j);   // between two blocks that meet at a corner
    b.hs += b.jam > .3 ? s / 4 : s;   // (people in the way go away again)
    if (!lost && fa >= 0 && !cut && this.free(nx, nz, b.y, o, j)) { b.x = nx; b.z = nz; b.ny = fa > y + 1 ? fa : -1; if (v) v.bad = 0; return 1; }
    // on a way that was searched for: its legs run between the middles of cells, so for a body that stands off the middle of its cell
    // the first leg may be cut by a corner the search went round. It steps to the middle of its cell first (once per leg)
    if (!lost && v && v.p && v.ci !== v.i) {
      const mx = cx + .5 - b.x, mz = cz + .5 - b.z, md = Math.hypot(mx, mz); if (md <= k) v.ci = v.i;
      if (md > .05) { const q = Math.min(md, k); b.x += mx / md * q; b.z += mz / md * q; b.nx = mx / md; b.nz = mz / md; return 1; }
    }
    // something is in the way: look for the way round (not more often than once in a while for one body)
    if (!lost && v && v.t > this.t) return v.p && v.bad < 5 ? 0 : -1;
    const p = this.find(b.x, b.y, b.z, tx, tz, o); if (p === undefined) return 0;
    const bad = (v ? v.bad | 0 : 0) + 1;
    if (lost) {
      b.hs = 0; while (p && p.length > 1 && Math.hypot(p[0][0] - b.x, p[0][1] - b.z) < NAV_SPOT) p.shift();   // (he stands beside it already)
      if (!p || Math.hypot(p[0][0] - wx, p[0][1] - wz) < 1 || Math.hypot(p[0][0] - b.x, p[0][1] - b.z) < NAV_SPOT) { b.nv = { gx: tx, gz: tz, p: null, i: 0, t: this.t + 1.5, bad, lost: true }; return -1; }
    }
    b.nv = { gx: tx, gz: tz, p: p && (p.length > 1 || !p.part || Math.hypot(p[0][0] - b.x, p[0][1] - b.z) > 1.5) ? p : null, i: 0, t: this.t + (p ? .4 : 1.5) * bad, bad };
    return b.nv.p ? 0 : -1;
  },

  // the height of a body follows the floor g under its feet. A ledge ahead that is higher than a stair (b.ny, see go) is taken with
  // a jump: the body rises before it gets there, b.jy is the arc on top of b.y
  lift(b, g, dt) {
    const j = b.ny > g; if (j) g = b.ny; b.ny = -1;
    const d = g - b.y; if (j && d > 1.5 && !(b.hop > 0)) b.hop = .42;
    Drop.feet(b, g, dt, b.hop > 0 ? DROP.hop : 0);   // up a step or in the jump, down by the law of falling (71_drop.js)
    if (b.hop > 0) { b.hop -= dt; b.jy = b.hop > 0 ? Math.sin((1 - b.hop / .42) * Math.PI) * .9 : 0; }
  },

  // ---- bodies do not overlap & doorway/chokepoint etiquette ----
  // Priority at doorways & narrow passages: exiting out of a building clears first (+40), then elders ('o', +25) > adults ('a', +15) > children ('k', +5).
  pri(o) {
    if (!o) return 0;
    if (typeof Walk !== 'undefined' && o === Walk.p) return 100;
    const roleP = o.role === 'o' ? 25 : o.role === 'a' ? 15 : o.role === 'k' ? 5 : 2;
    const exitP = o._exitDoor ? 40 : 0;
    const tie = ((o.ag ? o.ag.i : (o.ph ? (o.ph * 97) | 0 : 0)) & 7) * .1;
    return exitP + roleP + tie;
  },
  isNarrow(x, y, z) {
    const w = this.w; if (!w) return false;
    const X = Math.floor(x), Z = Math.floor(z), Y = Math.round(y);
    if (!this.loaded(X, Z)) return false;
    const wL = !Ground.clear(w, X - 2, Z, Y + 2, Y + 7) || !Ground.clear(w, X - 3, Z, Y + 2, Y + 7);
    const wR = !Ground.clear(w, X + 2, Z, Y + 2, Y + 7) || !Ground.clear(w, X + 3, Z, Y + 2, Y + 7);
    if (wL && wR) return true;
    const wN = !Ground.clear(w, X, Z - 2, Y + 2, Y + 7) || !Ground.clear(w, X, Z - 3, Y + 2, Y + 7);
    const wS = !Ground.clear(w, X, Z + 2, Y + 2, Y + 7) || !Ground.clear(w, X, Z + 3, Y + 2, Y + 7);
    return wN && wS;
  },
  // add(o, r, fix, mv): o — anything with x, y, z; r — its radius in cells; fix — it does not give way; mv(o, dx, dz) moves it if it may go there
  add(o, r, fix, mv) { const B = this.bodies, e = B[this.bn] || (B[this.bn] = {}); this.bn++; e.o = o; e.x = o.x; e.z = o.z; e.y = o.y; e.r = r; e.fix = fix; e.mv = mv; e.car = 0; e.th = 0; },
  crowd(dt) {
    const B = this.bodies; B.length = this.bn; this.bn = 0; this.left = NAV_PER; this.fms = 0; if (!(dt > 0)) return; this.t += dt;
    for (const e of B) {
      const o = e.o;
      if (o._lx != null) { o.vx = (e.x - o._lx) / dt; o.vz = (e.z - o._lz) / dt; if (Math.abs(o.vx) > 40 || Math.abs(o.vz) > 40) o.vx = o.vz = 0; }
      o._lx = e.x; o._lz = e.z;
      if (!e.fix) o.jam = Math.max(0, (o.jam || 0) - dt * .5);
      if (o._yieldT > 0) o._yieldT = Math.max(0, o._yieldT - dt);
    }
    B.sort((a, b) => a.x - b.x);
    for (let i = 0; i < B.length; i++) {
      const a = B[i];
      for (let j = i + 1; j < B.length; j++) {
        const b = B[j], R = a.r + b.r, Rchoke = R + 2.6;
        if (b.x - a.x > Rchoke) { if (b.x - a.x > 8) break; continue; }
        if (Math.abs(a.y - b.y) > 5 || a.o.owner === b.o || b.o.owner === a.o) continue;
        let dx = b.x - a.x, dz = b.z - a.z; const d2 = dx * dx + dz * dz;
        if (d2 >= Rchoke * Rchoke) continue;
        let d = Math.sqrt(d2); if (d < .01) { dx = Math.cos(i * 2.4); dz = Math.sin(i * 2.4); d = 1; }
        const ux = dx / d, uz = dz / d;

        // Doorway & narrow-passage etiquette: lower-priority walker steps aside & yields to elders ('o') / adults ('a') / exiting walkers
        if (!a.car && !b.car && (a.mv || b.mv) && d < Rchoke) {
          const vDot = (a.o.vx || 0) * (b.o.vx || 0) + (a.o.vz || 0) * (b.o.vz || 0);
          const narrow = (d < R + 1.8 || vDot < -.1) && this.isNarrow((a.x + b.x) * .5, (a.y + b.y) * .5, (a.z + b.z) * .5);
          if (narrow) {
            const pa = this.pri(a.o), pb = this.pri(b.o);
            const aLow = pa < pb;
            const low = aLow ? a : b, sgn = aLow ? -1 : 1;
            if (low.mv && !low.fix) {
              // Step politely to the right-hand side of the passage and yield for 0.45 s so elder / exiting walker passes cleanly
              const sideX = -uz * sgn, sideZ = ux * sgn, backX = ux * sgn, backZ = uz * sgn;
              const step = Math.min(1.6, 8 * dt);
              low.mv(low.o, (sideX * .85 + backX * .45) * step, (sideZ * .85 + backZ * .45) * step);
              low.o._yieldT = Math.max(low.o._yieldT || 0, .45);
              low.o._crowd = true;
            }
            if (d >= R) continue;
          } else if (d >= R) continue;
        } else if (d >= R) continue;

        const af = a.fix && !(b.car && a.mv), bf = b.fix && !(a.car && b.mv);
        let ka = af ? 0 : bf ? 1 : .5, kb = bf ? 0 : af ? 1 : .5;
        if (!af && !bf && !a.car && !b.car) {
          // Elders & exiting walkers yield less (0.2) while younger/entering walkers give way (0.8)
          const pa = this.pri(a.o), pb = this.pri(b.o);
          if (Math.abs(pa - pb) >= 5) { ka = pa < pb ? .82 : .18; kb = 1 - ka; }
        }
        if (af && bf) {
          if (a.mv && b.mv) { ka = kb = 0.5; }
          else if (a.mv) { ka = 1; kb = 0; }
          else if (b.mv) { kb = 1; ka = 0; }
          else continue;
        }
        const push = a.car || b.car ? R - d : Math.min(R - d, 9 * dt);
        const sx = -uz * .6, sz = ux * .6;
        if (ka) { a.mv(a.o, -(ux + sx) * push * ka, -(uz + sz) * push * ka); a.o.jam = Math.min(3, (a.o.jam || 0) + dt * 1.5); a.o._crowd = true; b.o._crowd = true; }
        if (kb) { b.mv(b.o, (ux + sx) * push * kb, (uz + sz) * push * kb); b.o.jam = Math.min(3, (b.o.jam || 0) + dt * 1.5); }
      }
    }
  },

  // ---- nobody is ever inside a wall ----
  // The last word on every body that stands on its feet, whoever moved it this frame (a way of Nav.go, the walking grid of a lot,
  // the clock of a resident, a reaction to an event, a reload): Nav.mind(o, pf, fol) puts it on the list of the frame, Nav.keep runs
  // after all of them and checks the move since the last frame against the real voxels:
  //   · the first time a body is seen (born, restored from a save, out of a car, back in the loaded part of the world) it must stand
  //     on a free floor, otherwise it is put on the nearest one (Nav.out): nobody appears inside a wall;
  //   · a move is walked cell by cell (Nav.pass): a cell with no floor within reach, or with no room for the body, is a wall. Whoever
  //     moves on their own (fol 0) slides along it or stays; whoever only follows a plan (fol 1, the residents whose day is a function
  //     of the clock) leaves the plan and goes after its point along a way round (Nav.go), and takes it up again once they meet;
  //   · a block that appears inside a body (built, fallen, thrown by a blast) lifts it on top or moves it to the nearest free floor;
  //   · a body keeps its width off the walls: a wall within its radius pushes it away (Nav.wall), so shoulders do not sink into walls.
  // Edits of the world (World.set → w.ed) refresh the walking grids of the lots right away (Life.touch). The cost is a few dozen voxel
  // lookups per body per frame; nothing is stored but the last good place of a body (o._k).
  kn: 0, kl: [], fr: 0, bad: 0, fix: 0,
  // a body of profile pf, fol — it follows a plan (its place is given anew every frame)
  mind(o, pf, fol) { const L = this.kl, e = L[this.kn] || (L[this.kn] = {}); this.kn++; e.o = o; e.pf = pf; e.fol = fol ? 1 : 0; },
  // the room a body needs: its height in cells less a little (a head may brush a lintel), at least 2
  kh(pf) { return pf.hh > 4 ? pf.hh - 2 : Math.max(2, pf.hh | 0); },
  // how high a body gets in one go: what it climbs or jumps
  kup(pf) { return pf.ju || pf.up + 1; },
  // the floor a body of profile pf can stand on in column (X, Z), coming from floor height y: up to `up` cells higher, down to 8 lower,
  // with room above it; -1 — none (a wall)
  stand(X, Z, y, pf, up) {
    const w = this.w, Y = Ground.cell(w, X, Z, y + up, y - 8); return Y < 0 || !Ground.room(w, X, Y, Z, this.kh(pf)) ? -1 : Y;
  },
  // is a body inside the blocks? (any solid cell from a cell above its feet up to its head: a foot that is sinking into a step it is
  // about to climb is not counted)
  inside(o, pf) { const w = this.w, X = Math.floor(o.x), Z = Math.floor(o.z), Y = Math.floor(o.y + .01), hh = this.kh(pf); return !Ground.room(w, X, Y, Z, hh); },
  // a walk from (x0, z0), floor y, to (x1, z1): the floor height where it ends, -1 — a wall on the way. A diagonal step between two
  // cells needs one of the two cells beside it open too (no squeezing through the corner where two blocks meet)
  pass(x0, z0, y, x1, z1, pf) {
    const up = this.kup(pf); let pX = Math.floor(x0), pZ = Math.floor(z0);
    { const f = this.stand(pX, pZ, y, pf, up); if (f < 0) return -1; y = f; }
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 3);
    for (let i = 1; i <= n; i++) {
      const t = i / n, X = Math.floor(x0 + (x1 - x0) * t), Z = Math.floor(z0 + (z1 - z0) * t); if (X === pX && Z === pZ) continue;
      if (X !== pX && Z !== pZ && this.stand(X, pZ, y, pf, up) < 0 && this.stand(pX, Z, y, pf, up) < 0) return -1;
      const f = this.stand(X, Z, y, pf, up); if (f < 0) return -1; y = f; pX = X; pZ = Z;
    }
    return y;
  },
  // the nearest free floor around a body that is inside the blocks: the same column when its floor only rose by a cell (one block put
  // under somebody's feet: they stand on it), then rings around it that it can walk to, then the top of whatever was put there, then
  // the nearest floor at all (tools/navkeep.test.mjs). false — nothing within 9 cells
  out(o, pf) {
    const X = Math.floor(o.x), Z = Math.floor(o.z), y = Math.round(o.y), up = this.kup(pf);
    { const f = this.stand(X, Z, y, pf, 1); if (f >= 0) { o.y = f; return true; } }
    // the nearest floor that can be walked to from here (over the top of what was put inside the body), so the push never crosses a
    // wall; only when there is none within 9 cells, the nearest floor at all
    let fx = 0, fz = 0, ff = -1;
    for (let r = 1; r <= 9; r++) {
      let bx = 0, bz = 0, bf = -1, bd = 1e9, ax = 0, az = 0, af = -1, ad = 1e9;
      for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const f = this.stand(X + a, Z + b, y, pf, up); if (f < 0) continue;
        const d = a * a + b * b + Math.abs(f - y) * .5;
        if (d < ad) { ad = d; ax = a; az = b; af = f; }
        if (d < bd && this.pass(o.x, o.z, y, X + a + .5, Z + b + .5, pf) >= 0) { bd = d; bx = a; bz = b; bf = f; }
      }
      if (ff < 0 && af >= 0) { fx = ax; fz = az; ff = af; }
      if (bf >= 0) { o.x = X + bx + .5; o.z = Z + bz + .5; o.y = bf; o.nv = null; return true; }
    }
    // none to walk to: on top of what was put inside, in the same column; only a body buried deeper than that is put on the nearest
    // floor at all (a jump across a gap or a wall: the last resort, build 443: a resident on a pillar was put on a roof across the air)
    { const f = this.stand(X, Z, y, pf, 24); if (f >= 0) { o.y = f; return true; } }
    if (ff >= 0) { o.x = X + fx + .5; o.z = Z + fz + .5; o.y = ff; o.nv = null; return true; }
    return false;
  },
  // a wall within radius r of a body pushes it away (the walls are the columns that rise above its knees). The walls round a body are
  // one shape, not eight cells: a face pushes straight off itself, and a cell that touches the body's cell by a corner pushes only
  // where it is the corner of the shape (both cells beside it open). Up to build 523 every cell pushed off its own nearest point, so
  // the cells of a flat wall beside the nearest one shoved a body along the wall, to one side more than to the other: whoever walked
  // along a wall went a third of a cell forth and back every frame, and such a shove and a step together crossed the corner of a
  // column with no room (tools/navkeep.test.mjs, scenes 5 and 6)
  wall(o, pf, r, y) {
    const w = this.w, X = Math.floor(o.x), Z = Math.floor(o.z), hh = this.kh(pf), k0 = Math.min(2, hh - 1); let px = 0, pz = 0, m9 = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if ((a || b) && !Ground.clear(w, X + a, Z + b, y + k0, y + hh)) m9 |= 1 << ((b + 1) * 3 + a + 1); }
    if (!m9) return;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (!(m9 >> ((b + 1) * 3 + a + 1) & 1) || a && b && (m9 >> (3 + a + 1) & 1 || m9 >> ((b + 1) * 3 + 1) & 1)) continue;
      const qx = clamp(o.x, X + a, X + a + 1), qz = clamp(o.z, Z + b, Z + b + 1), dx = o.x - qx, dz = o.z - qz, d = Math.hypot(dx, dz);
      if (d < r && d > 1e-4) { px += dx / d * (r - d); pz += dz / d * (r - d); }
    }
    if (!px && !pz) return;
    const m = Math.hypot(px, pz); if (m > r) { px *= r / m; pz *= r / m; }
    // only a push along the same floor (a stair at most): a column whose floor is a jump higher (blocks up to the knees) would put the
    // body inside them, since a push lifts it no more than that
    const f = this.pass(o.x, o.z, y, o.x + px, o.z + pz, pf); if (f < 0 || f > y + 1) return;
      // (y is a height rounded: up the stair the body goes with its feet, as with a step of its own (one, above); and what it is pushed under
      // has to be over its head where the body is now, in the air or sinking, not over the floor below it)
      const x0 = o.x, y0 = o.y, z0 = o.z; o.x += px; o.z += pz; if (o.y < f - .9) o.y = f; if (this.inside(o, pf)) { o.x = x0; o.y = y0; o.z = z0; }
  },
  // the radius a body keeps off the walls
  rad(o, pf) { return pf.kr || (o.cr ? Math.min(o.cr * .7, 1.4) : pf === this.DOG ? .55 : .9); },
  keep(dt) {
    const L = this.kl, n = this.kn, fr = ++this.fr; this.kn = 0; if (!this.w) return;
    this.edits();
    for (let i = 0; i < n; i++) { const e = L[i], o = e.o; e.o = null; if (o) this.one(o, e.pf, e.fol, dt, fr); }
  },
  one(o, pf, fol, dt, fr) {
    if (!this.loaded(Math.floor(o.x), Math.floor(o.z))) { o._k = null; o._d = 0; return; }
    let K = o._k; if (K && K.f !== fr - 1) K = null;   // not looked after in the last frame: as if seen for the first time
    if (K) this.fall(K, dt);   // the floor under the last good place is gone (dug out, blown up, a block taken away): down to the floor below
    const tx = o.x, tz = o.z, ty = o.y;
    if (!K) { K = o._k || (o._k = { x: 0, y: 0, z: 0, f: 0 }); o._d = 0; }
    else if (o._d) { o.x = K.x; o.z = K.z; o.y = K.y; }
    else if (!o._d && Math.hypot(tx - K.x, tz - K.z) <= 8) {
      // an ordinary step: walked over the voxels from the last good place
      let y = this.pass(K.x, K.z, Math.round(K.y), tx, tz, pf);
      if (y < 0) {
        this.bad++;
        if (fol) { o._d = 1; o.x = K.x; o.z = K.z; o.y = K.y; }   // leaves its plan: goes round (below)
        else {   // slides along the wall, or stays
          const ry = Math.round(K.y); let a = this.pass(K.x, K.z, ry, tx, K.z, pf);
          if (a >= 0) { o.x = tx; o.z = K.z; y = a; } else if ((a = this.pass(K.x, K.z, ry, K.x, tz, pf)) >= 0) { o.x = K.x; o.z = tz; y = a; } else { o.x = K.x; o.z = K.z; y = this.stand(Math.floor(K.x), Math.floor(K.z), ry, pf, this.kup(pf)); }
          o.nv = null; if (y >= 0 && o.y < y) o.y = y;
        }
      } else if (o.y < y - .9) o.y = y;   // a floor that rose under the feet (the plan of a town knows no steps): on top of it
    }
    if (o._d) this.chase(o, pf, tx, tz, ty, dt);
    if (this.inside(o, pf)) { this.fix++; if (!this.out(o, pf)) { K.f = fr; return; } }   // born in a wall, or a block appeared inside: out to the nearest free floor
    this.wall(o, pf, this.rad(o, pf), Math.round(o.y));
    // what hangs on a resident (the shopping bag, the bicycle under a rider) goes along with them
    const mx = o.x - tx, mz = o.z - tz, my = o.y - ty;
    if (fol && (mx || mz || my)) for (const q of [o.bag, o.bike]) if (q && q.on && Math.abs(q.x - tx) < 2 && Math.abs(q.z - tz) < 2) { q.x += mx; q.z += mz; q.y += my; }
    // (the speed of a fall belongs to the fall: a place that was given anew has none. It used to be kept from frame to frame while the
    // plan put the body back up, so after a second in the air a kept place came down a cell and a half in one frame)
    K.x = o.x; K.y = o.y; K.z = o.z; K.f = fr; if (!o._d) K.vy = 0;
  },
  // nothing under the feet of a kept place K (a resident, a townsperson looked after by Nav.keep): it falls there by the law of
  // every body (Drop), to whatever is first below
  fall(K, dt) { const g = Drop.under(K.x, K.z, K.y); if (g != null) Drop.to(K, g, dt); else K.vy = 0; },
  // a resident off its plan goes after the place the plan gives (tx, tz) on foot, round whatever is in the way; when it is near and the
  // way to it is free, the plan has it again
  chase(o, pf, tx, tz, ty, dt) {
    const d = Math.hypot(tx - o.x, tz - o.z), k = (pf.sp || 7.5) * dt;
    if (d < k * 1.5 || d < .3) {
      const y = this.pass(o.x, o.z, Math.round(o.y), tx, tz, pf);
      if (y >= 0) {
        // Who hands a body over hands it only where the other will keep it. The plan has it again when, from the height the plan
        // gives, the floor there is within reach: the very question the next frame asks before it takes the body off the plan (one).
        // Else the plan's height is the air (the level of a town over a pit deeper than a body goes down): it stands under its place
        // on the real floor and stays here. Up to build 614 it was given back at the plan's height whenever the walk passed, lost
        // again a frame later and let fall: up and down every frame (tools/feet.test.mjs)
        o.x = tx; o.z = tz;
        if (this.stand(Math.floor(tx), Math.floor(tz), Math.round(Math.max(ty, y)), pf, this.kup(pf)) >= 0) { o._d = 0; o.y = Math.max(ty, y); } else { o.y = y; if (o.gait != null) o.gait = 0; }
        return;
      }
    }
    if (d > 90 && this.unseen(o)) { const q = { x: tx, z: tz, y: ty }; if (!this.inside(q, pf) || this.out(q, pf)) { o._d = 0; o.x = q.x; o.z = q.z; o.y = q.y; o.nv = null; return; } }   // the plan has gone far away (a drive): it is picked up there, never before the player's eyes (walled in near them it waits)
    const x0 = o.x, z0 = o.z, r = this.go(o, tx, tz, k, pf);
    if (r > 0) { const y = this.pass(x0, z0, Math.round(o.y), o.x, o.z, pf); if (y >= 0) o.y = y; else { o.x = x0; o.z = z0; o.nv = null; } }   // the step is walked over the voxels too
    const m = Math.hypot(o.x - x0, o.z - z0);
    if (m > 1e-3) o.yaw = Math.atan2(o.x - x0, o.z - z0);
    if (o.gait != null) o.gait = m > 1e-3 ? 1 : 0;
  },
  // far enough from the player not to be seen jumping
  unseen(o) { const p = typeof Walk !== 'undefined' && Walk.p; return !p || Math.hypot(o.x - p.x, o.z - p.z) > 48; },
  // the world was edited: the walking grids of the lots learn it at once
  edits() {
    const w = this.w, E = w.ed; if (!E || !E.length) return;
    const S = this._es || (this._es = new Set()); S.clear();
    for (let i = 0; i < E.length; i += 2) { const k = ckey(E[i], E[i + 1]); if (S.has(k)) continue; S.add(k); if (typeof Life !== 'undefined' && Life.touch) Life.touch(E[i], E[i + 1]); }
    E.length = 0;
  },
};

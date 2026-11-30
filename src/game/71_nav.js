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
const NAV_N = 96, NAV_PER = 2, NAV_MAX = 2600;   // window side in cells, searches per frame, nodes a search may open
const Nav = {
  w: null, left: NAV_PER, n: 0, ms: 0, stamp: 0, bodies: [], bn: 0, t: 0, fms: 0,   // fms — milliseconds the searches of this frame took (no new search after 3)
  H: new Int16Array(NAV_N * NAV_N), ok: new Uint8Array(NAV_N * NAV_N), st: new Uint16Array(NAV_N * NAV_N), cl: new Uint16Array(NAV_N * NAV_N),
  g: new Float32Array(NAV_N * NAV_N), from: new Int16Array(NAV_N * NAV_N), op: new Uint16Array(NAV_N * NAV_N), ld: new Uint8Array(64),
  reset(w) { this.w = w; this.bodies = []; this.bn = 0; this.left = NAV_PER; },
  // what a body needs: up/dn — the step it takes up and down, hh — its height, r — free cells it needs around itself, l — how far ahead of itself it looks,
  // ju/jd — how high it climbs or jumps and how deep it jumps down when walking does not get it there (only along a way that was searched for)
  MAN: { up: 1, dn: 2, ju: 3, jd: 4, hh: 8, r: 1, l: .7 }, DOG: { up: 1, dn: 3, hh: 3, r: 0, l: .8 },
  loaded(X, Z) { const c = this.w.cols.get(ckey(X >> 4, Z >> 4)); return !!c && c.ready; },
  // the floor of a column around height y: the feet level, or -1 (a wall, a drop, no headroom, water deeper than one cell)
  feet(X, Z, y, o, j) {
    const w = this.w, D = j && o.jd || o.dn;
    for (let Y = y + (j && o.ju || o.up); Y >= y - D; Y--) if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z)) {
      for (let k = 1; k < o.hh; k++) if (w.solid(X, Y + k, Z)) return -1;
      const id = w.get(X, Y + 1, Z); return id && w.transp[id] === 2 ? -1 : Y;
    }
    return -1;
  },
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
  // a straight walk (no jumps) from (x0, z0) at height y to (x1, z1), in window coordinates?
  line(x0, z0, y, x1, z1) {
    const o = this.o, n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 2); let pq = -1;
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = Math.floor(x0 + (x1 - x0) * t), z = Math.floor(z0 + (z1 - z0) * t); if (x < 0 || z < 0 || x >= NAV_N || z >= NAV_N) return false;
      const q = z * NAV_N + x; if (q === pq) continue; pq = q; const h = this.node(q, y); if (h < 0 || h > y + o.up || h < y - o.dn) return false; y = h;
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
          const dh = hq - hn, jump = dh > o.up ? (dh > 2 ? 9 : 2.5) : -dh > o.dn ? 3 : 0;   // a climb, a jump or a drop: a way on foot that is a little longer is better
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
  go(b, tx, tz, k, o) {
    let v = b.nv;
    if (v && (Math.abs(v.gx - tx) > 2.5 || Math.abs(v.gz - tz) > 2.5)) v = b.nv = null;
    let wx = tx, wz = tz;
    if (v && v.p) {
      for (;;) { const q = v.p[v.i]; if (!q) break; if (Math.hypot(q[0] - b.x, q[1] - b.z) < .5 || b.jam > .6 && Math.hypot(q[0] - b.x, q[1] - b.z) < 2.4) { v.i++; continue; } wx = q[0]; wz = q[1]; break; }
      if (v.i >= v.p.length) { const part = v.p.part; b.nv = v = null; if (part) return -1; }
    }
    const dx = wx - b.x, dz = wz - b.z, d = Math.hypot(dx, dz); if (d < 1e-4) return 1;
    const s = Math.min(d, k), nx = b.x + dx / d * s, nz = b.z + dz / d * s, lead = Math.min(d, s + (o.l || .45));
    b.nx = dx / d; b.nz = dz / d;
    // straight ahead only on foot; along a way that was searched for also over what has to be climbed or jumped
    const j = v && v.p ? 1 : 0, y = Math.floor(b.y + .01), lx = Math.floor(b.x + dx / d * lead), lz = Math.floor(b.z + dz / d * lead), fa = this.loaded(lx, lz) ? this.feet(lx, lz, y, o, j) : y;
    if (fa >= 0 && this.free(nx, nz, b.y, o, j)) { b.x = nx; b.z = nz; b.ny = fa > y + 1 ? fa : -1; if (v) v.bad = 0; return 1; }
    // something is in the way: look for the way round (not more often than once in a while for one body)
    if (v && v.t > this.t) return v.p && v.bad < 5 ? 0 : -1;
    const p = this.find(b.x, b.y, b.z, tx, tz, o); if (p === undefined) return 0;
    const bad = (v ? v.bad | 0 : 0) + 1;
    b.nv = { gx: tx, gz: tz, p: p && (p.length > 1 || !p.part || Math.hypot(p[0][0] - b.x, p[0][1] - b.z) > 1.5) ? p : null, i: 0, t: this.t + (p ? .4 : 1.5) * bad, bad };
    return b.nv.p ? 0 : -1;
  },

  // the height of a body follows the floor g under its feet. A ledge ahead that is higher than a stair (b.ny, see go) is taken with
  // a jump: the body rises before it gets there, b.jy is the arc on top of b.y
  lift(b, g, dt) {
    const j = b.ny > g; if (j) g = b.ny; b.ny = -1;
    const d = g - b.y; if (j && d > 1.5 && !(b.hop > 0)) b.hop = .42;
    b.y = d > 0 ? Math.min(g, b.y + dt * (b.hop > 0 ? 18 : 10)) : Math.max(g, b.y - dt * 16);
    if (b.hop > 0) { b.hop -= dt; b.jy = b.hop > 0 ? Math.sin((1 - b.hop / .42) * Math.PI) * .9 : 0; }
  },

  // ---- bodies do not overlap ----
  // add(o, r, fix, mv): o — anything with x, y, z; r — its radius in cells; fix — it does not give way; mv(o, dx, dz) moves it if it may go there
  add(o, r, fix, mv) { const B = this.bodies, e = B[this.bn] || (B[this.bn] = {}); this.bn++; e.o = o; e.x = o.x; e.z = o.z; e.y = o.y; e.r = r; e.fix = fix; e.mv = mv; e.car = 0; },
  crowd(dt) {
    const B = this.bodies; B.length = this.bn; this.bn = 0; this.left = NAV_PER; this.fms = 0; if (!(dt > 0)) return; this.t += dt;
    for (const e of B) { const o = e.o; if (!e.fix) { if (o._lx != null) { o.vx = (e.x - o._lx) / dt; o.vz = (e.z - o._lz) / dt; if (Math.abs(o.vx) > 40 || Math.abs(o.vz) > 40) o.vx = o.vz = 0; } o._lx = e.x; o._lz = e.z; o.jam = Math.max(0, (o.jam || 0) - dt * .5); } }
    B.sort((a, b) => a.x - b.x);
    for (let i = 0; i < B.length; i++) {
      const a = B[i];
      for (let j = i + 1; j < B.length; j++) {
        const b = B[j], R = a.r + b.r; if (b.x - a.x > R) { if (b.x - a.x > 6) break; continue; }
        if (Math.abs(a.y - b.y) > 5 || a.o.owner === b.o || b.o.owner === a.o) continue;
        const af = a.fix && !(b.car && a.mv), bf = b.fix && !(a.car && b.mv); if (af && bf) continue;   // a vehicle moves over even somebody who stands (not the player)
        let dx = b.x - a.x, dz = b.z - a.z; const d2 = dx * dx + dz * dz; if (d2 >= R * R) continue;
        let d = Math.sqrt(d2); if (d < .01) { dx = Math.cos(i * 2.4); dz = Math.sin(i * 2.4); d = 1; }
        const ux = dx / d, uz = dz / d, push = a.car || b.car ? R - d : Math.min(R - d, 9 * dt), ka = af ? 0 : bf ? 1 : .5, kb = bf ? 0 : af ? 1 : .5;
        // keep to the right: a little of the push goes sideways, so two who meet head-on do not stand nose to nose
        const sx = -uz * .5, sz = ux * .5;
        if (ka) { a.mv(a.o, -(ux + sx) * push * ka, -(uz + sz) * push * ka); a.o.jam = Math.min(3, (a.o.jam || 0) + dt * 1.5); }
        if (kb) { b.mv(b.o, (ux + sx) * push * kb, (uz + sz) * push * kb); b.o.jam = Math.min(3, (b.o.jam || 0) + dt * 1.5); }
      }
    }
  },
};

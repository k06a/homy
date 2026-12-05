// ---------- procedural trees: space colonization + pipe-model radii + surface roots ----------
// Branches grow with the space colonization algorithm (Runions, Lane, Prusinkiewicz, "Modeling Trees with a Space Colonization
// Algorithm", 2007): the crown volume is filled with attraction points, every point pulls its nearest node (within the influence
// distance di), each pulled node grows one step D towards the mean direction of its points, and points closer than the kill
// distance dk to a node are removed. The result is a tree graph whose branches compete for space, so the crown gets natural gaps.
// Thickness follows the pipe model / da Vinci rule: r(parent)^n = Σ r(child)^n with n ≈ 2.5 (Shinozaki 1964, MacDonald 1983),
// so the trunk splits into ever thinner limbs. Roots are a few tapering curves that leave the trunk as buttresses and snake
// along the ground, dipping in and out of the soil.
// Everything is a pure function of the tree's seed and the landscape, so every device grows the same tree.
const Flora = {
  cache: new Map(), bytes: 0, wids: new WeakMap(), nw: 0,
  // the number of a world (its terrain, which the roots follow): a key of the memo below names it, so that a tree of one world is never
  // taken for the tree of another one with the same seed (a house of the start screen, the next world of the session, a golden world)
  wid(T) { if (!T) return 0; let n = this.wids.get(T); if (!n) this.wids.set(T, n = ++this.nw); return n; },
  // a tree, memoised by key (columns of the same tree ask for it many times); the key holds everything the tree is made of: the world
  // (wid), the seed, the kind, the size and the place, so what comes out never depends on what was grown before
  get(key, make) {
    let t = this.cache.get(key);
    if (t) { this.cache.delete(key); this.cache.set(key, t); return t; }
    t = make(); this.cache.set(key, t); this.bytes += t.seg.length * 4 + t.leaf.length * 4;
    // old trees give way to new ones by count and by size (tighter cap in workers)
    const cap = IN_WORKER ? 2.5e6 : (Mem.small() ? 2e6 : 5e6);
    while (this.cache.size > (IN_WORKER ? 260 : 500) || (this.bytes > cap && this.cache.size > 24)) { const k = this.cache.keys().next().value, o = this.cache.get(k); this.bytes -= o.seg.length * 4 + o.leaf.length * 4; this.cache.delete(k); }
    return t;
  },
  // o: { x, y, z — base (cell coords, the trunk axis goes through x, z), seed, top — height of the trunk before it starts branching,
  //      env — crown volume: [[cx, cy, cz, rx, ry], ...] ellipsoids, n — attraction points, D, di, dk, r0 — trunk radius,
  //      lean, tropism — [x, y, z] added to every growth direction, leaf — radius of a leaf clump, roots, rootL, rootR, ground(x, z) }
  // returns { seg: [ax, ay, az, bx, by, bz, ra, rb, ...], leaf: [x, y, z, r, ...], box: [x0, y0, z0, x1, y1, z1] }
  grow(o) {
    const R = RNG(o.seed), D = o.D, di2 = o.di * o.di, dk2 = o.dk * o.dk;
    // --- attraction points inside the union of the ellipsoids (weighted by volume) ---
    const env = o.env, vol = env.map(e => e[3] * e[3] * e[4]), vs = vol.reduce((a, b) => a + b, 0);
    const N = o.n, ax = new Float32Array(N), ay = new Float32Array(N), az = new Float32Array(N), near = new Int32Array(N), nd = new Float32Array(N).fill(1e9);
    for (let i = 0; i < N; i++) {
      let k = 0, u = R() * vs; while (u > vol[k] && k < env.length - 1) u -= vol[k++];
      const e = env[k]; let px, py, pz; do { px = R() * 2 - 1; py = R() * 2 - 1; pz = R() * 2 - 1; } while (px * px + py * py + pz * pz > 1);
      ax[i] = e[0] + px * e[3]; ay[i] = e[1] + py * e[4]; az[i] = e[2] + pz * e[3];
    }
    // --- nodes: the trunk first (a slightly leaning, wobbling column) ---
    const nx = [], ny = [], nz = [], par = [];
    const add = (x, y, z, p) => { nx.push(x); ny.push(y); nz.push(z); par.push(p); return nx.length - 1; };
    const la = R() * TAU, lean = o.lean || 0;
    let cx = o.x + .5, cy = o.y - 1, cz = o.z + .5, last = add(cx, cy, cz, -1);
    for (let y = D; y <= o.top; y += D) {
      const k = y / o.top; cx = o.x + .5 + Math.cos(la) * lean * k * k * o.top + (R() - .5) * .6; cz = o.z + .5 + Math.sin(la) * lean * k * k * o.top + (R() - .5) * .6;
      last = add(cx, o.y - 1 + y, cz, last);
    }
    let fresh = 0;   // nodes from this index on have not been compared with the points yet
    const alive = new Uint8Array(N).fill(1); let left = N;
    const tr = o.tropism || [0, 0, 0];
    const sx = new Float32Array(4096), sy = new Float32Array(4096), sz = new Float32Array(4096), sc = new Uint16Array(4096);
    for (let it = 0; it < 160 && left > 0; it++) {
      // nearest node of every living point: only the new nodes need checking
      const n0 = fresh, n1 = nx.length; fresh = n1;
      for (let i = 0; i < N; i++) {
        if (!alive[i]) continue;
        for (let j = n0; j < n1; j++) { const dx = nx[j] - ax[i], dy = ny[j] - ay[i], dz = nz[j] - az[i], d = dx * dx + dy * dy + dz * dz; if (d < nd[i]) { nd[i] = d; near[i] = j; } }
        if (nd[i] < dk2) { alive[i] = 0; left--; }
      }
      // every pulled node grows one step towards the mean of its points
      const base = n1, cnt = n1 - 0; if (cnt > 4096) break;
      sx.fill(0, 0, cnt); sy.fill(0, 0, cnt); sz.fill(0, 0, cnt); sc.fill(0, 0, cnt);
      let pulled = 0;
      for (let i = 0; i < N; i++) {
        if (!alive[i] || nd[i] > di2) continue;
        const j = near[i], dx = ax[i] - nx[j], dy = ay[i] - ny[j], dz = az[i] - nz[j], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        sx[j] += dx / l; sy[j] += dy / l; sz[j] += dz / l; sc[j]++; pulled++;
      }
      if (!pulled) {   // the crown is still out of reach: the trunk keeps growing towards it
        const e = env[0], dx = e[0] - nx[last], dy = e[1] - ny[last], dz = e[2] - nz[last], l = Math.hypot(dx, dy, dz) || 1;
        if (l < D) break;
        last = add(nx[last] + dx / l * D, ny[last] + Math.max(.3, dy / l) * D, nz[last] + dz / l * D, last); continue;
      }
      for (let j = 0; j < base; j++) {
        if (!sc[j]) continue;
        let dx = sx[j] / sc[j] + tr[0] + (R() - .5) * .25, dy = sy[j] / sc[j] + tr[1] + (R() - .5) * .25, dz = sz[j] / sc[j] + tr[2] + (R() - .5) * .25;
        const l = Math.hypot(dx, dy, dz); if (l < 1e-3) continue;
        add(nx[j] + dx / l * D, ny[j] + dy / l * D, nz[j] + dz / l * D, j);
      }
    }
    // --- radii: pipe model from the tips down ---
    const M = nx.length, kids = new Uint16Array(M), r = new Float32Array(M), PE = 2.5;
    for (let i = 1; i < M; i++) kids[par[i]]++;
    let tips = 0; for (let i = 0; i < M; i++) if (!kids[i]) tips++;
    const rt = Math.max(.42, o.r0 / Math.pow(Math.max(1, tips), 1 / PE));
    for (let i = M - 1; i >= 0; i--) { if (!kids[i]) r[i] = Math.pow(rt, PE); if (i > 0) r[par[i]] += r[i]; }
    for (let i = 0; i < M; i++) r[i] = Math.max(.45, Math.pow(r[i], 1 / PE));
    // smoothing: every node with a single child moves a little towards the midpoint of its neighbours (less zigzag)
    for (let pass = 0; pass < 2; pass++) for (let i = M - 1; i > 0; i--) {
      const p = par[i]; if (p <= 0 || kids[p] !== 1) continue;
      const g = par[p]; if (g < 0) continue;
      nx[p] = nx[p] * .5 + (nx[g] + nx[i]) * .25; ny[p] = ny[p] * .5 + (ny[g] + ny[i]) * .25; nz[p] = nz[p] * .5 + (nz[g] + nz[i]) * .25;
    }
    const seg = [], leaf = [], box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    const grow = (x, y, z, q) => { if (x - q < box[0]) box[0] = x - q; if (y - q < box[1]) box[1] = y - q; if (z - q < box[2]) box[2] = z - q; if (x + q > box[3]) box[3] = x + q; if (y + q > box[4]) box[4] = y + q; if (z + q > box[5]) box[5] = z + q; };
    for (let i = 1; i < M; i++) {
      const p = par[i], rb = r[i], ra = kids[p] === 1 ? r[p] : Math.min(r[p], r[i] * 1.15);
      seg.push(nx[p], ny[p], nz[p], nx[i], ny[i], nz[i], ra, rb); grow(nx[p], ny[p], nz[p], ra); grow(nx[i], ny[i], nz[i], rb);
    }
    // --- leaf clumps: on every twig tip and, a little smaller, one step below it ---
    const L = o.leaf; let low = 1e9; for (const e of env) low = Math.min(low, e[1] - e[4]);
    for (let i = 1; i < M; i++) {
      if (kids[i] || ny[i] < low - L * .5) continue;   // bare stubs below the crown stay bare
      const q = L * (.75 + R() * .5); leaf.push(nx[i], ny[i] + q * .25, nz[i], q); grow(nx[i], ny[i], nz[i], q);
      const p = par[i]; if (p > 0 && R() < .6) { const q2 = L * (.55 + R() * .35); leaf.push(nx[p], ny[p], nz[p], q2); }
    }
    // --- roots ---
    const nr = o.roots || 0;
    for (let k = 0; k < nr; k++) {
      let a = (k + R() * .6) / nr * TAU, px = o.x + .5 + Math.cos(a) * o.r0 * .5, pz = o.z + .5 + Math.sin(a) * o.r0 * .5;
      const Lr = o.rootL * (.6 + R() * .6), r1 = o.rootR * (.7 + R() * .5), st = Math.max(1, D * .75), ph = R() * TAU, wav = .1 + R() * .15;
      const walk = (px, pz, a, Lr, r1, s0, depth) => {
        let lx = px, lz = pz, ly = o.ground(px, pz) + r1 * 1.1;
        for (let s = st; s <= Lr; s += st) {
          a += (R() - .5) * .5; px += Math.cos(a) * st; pz += Math.sin(a) * st;
          const f = s / Lr, rr = Math.max(.45, r1 * Math.pow(1 - f, .85)), g = o.ground(px, pz);
          const butt = o.r0 * 1.3 * Math.exp(-(s + s0) / (o.r0 * 1.1));             // buttress: high next to the trunk
          const py = g + rr * .15 + butt + Math.sin((s + s0) * wav + ph) * rr * .9 - .5;   // snakes in and out of the ground
          seg.push(lx, ly, lz, px, py, pz, s === st ? rr * 1.1 : rr, rr); grow(px, py, pz, rr);
          lx = px; ly = py; lz = pz;
          if (depth < 1 && R() < .09 && f > .2 && f < .7) walk(px, pz, a + (R() < .5 ? -1 : 1) * (.6 + R() * .6), (Lr - s) * .7, rr * .7, s + s0, depth + 1);
        }
      };
      walk(px, pz, a, Lr, r1, 0, 0);
    }
    return { seg: new Float32Array(seg), leaf: new Float32Array(leaf), box };
  },
  // rasterise a tree into a column: X0..X1 × Z0..Z1 (inclusive), put(x, y, z, id, soft)
  // bark — wood id or bark(x, y, z) → id; lf(x, y, z) → leaf id (or 0 to leave a hole); mac — size of the leaf "macro blocks" (1 or 2)
  // tie: nothing hangs in the air. A twig thinner than a cell can pass between the cell
  // centres and break apart, so the cells its axis runs through are filled too; a leaf cell stays only if the cells on its way to the
  // middle of the clump stay as well (the clump is star-shaped around its middle), so the ragged rim of a clump leaves no loose leaves.
  draw(t, X0, Z0, X1, Z1, put, bark, lf, mac, tie) {
    const b = t.box; if (b[3] < X0 || b[0] > X1 + 1 || b[5] < Z0 || b[2] > Z1 + 1) return;
    const S = t.seg, bf = typeof bark === 'function';
    for (let i = 0; i < S.length; i += 8) {
      const ax = S[i], ay = S[i + 1], az = S[i + 2], bx = S[i + 3], by = S[i + 4], bz = S[i + 5], ra = S[i + 6], rb = S[i + 7], rm = Math.max(ra, rb);
      const x0 = Math.max(X0, Math.floor(Math.min(ax, bx) - rm)), x1 = Math.min(X1, Math.floor(Math.max(ax, bx) + rm));
      const z0 = Math.max(Z0, Math.floor(Math.min(az, bz) - rm)), z1 = Math.min(Z1, Math.floor(Math.max(az, bz) + rm));
      if (x0 > x1 || z0 > z1) continue;
      const y0 = Math.floor(Math.min(ay, by) - rm), y1 = Math.floor(Math.max(ay, by) + rm);
      const dx = bx - ax, dy = by - ay, dz = bz - az, ll = dx * dx + dy * dy + dz * dz || 1, up = dy * dy / ll;
      for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const px = x + .5 - ax, py = y + .5 - ay, pz = z + .5 - az, u = clamp((px * dx + py * dy + pz * dz) / ll, 0, 1);
        const qx = px - dx * u, qy = py - dy * u, qz = pz - dz * u, rr = ra + (rb - ra) * u;
        if (qx * qx + qy * qy + qz * qz <= rr * rr) put(x, y, z, bf ? bark(x, y, z, qx, qz, up) : bark);
      }
      if (tie && Math.min(ra, rb) < .87) {
        const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) * 2) || 1;
        for (let k = 0; k <= n; k++) { const x = Math.floor(ax + dx * k / n), y = Math.floor(ay + dy * k / n), z = Math.floor(az + dz * k / n); if (x >= X0 && x <= X1 && z >= Z0 && z <= Z1) put(x, y, z, bf ? bark(x, y, z) : bark); }
      }
    }
    const F = t.leaf, m = mac || 1;
    const mxA = Math.floor(X0 / m), mxB = Math.floor(X1 / m), mzA = Math.floor(Z0 / m), mzB = Math.floor(Z1 / m);
    for (let i = 0; i < F.length; i += 4) {
      const cx = F[i], cz = F[i + 2], r = F[i + 3];
      const x0 = Math.max(mxA, Math.floor((cx - r) / m)), x1 = Math.min(mxB, Math.floor((cx + r) / m));
      const z0 = Math.max(mzA, Math.floor((cz - r) / m)), z1 = Math.min(mzB, Math.floor((cz + r) / m));
      if (x0 > x1 || z0 > z1) continue;
      // Memoize accepted star-connected macro cells per clump on skeleton t across adjacent columns & LOD passes
      const clKey = (i >> 2) * 8 + (m === 2 ? 4 : 0) + (tie ? 2 : 0) + (lf.length === 0 ? 1 : 0);
      let pts = t._cl && t._cl.get(clKey);
      if (!pts) {
        const bx = Math.floor((cx - r) / m), bx1 = Math.floor((cx + r) / m);
        const bz = Math.floor((cz - r) / m), bz1 = Math.floor((cz + r) / m);
        const { y0, y1, out, keep } = this.clump(F, i, lf, m, tie);
        const tmp = [];
        for (let my = y0; my <= y1; my++) for (let mz = bz; mz <= bz1; mz++) for (let mx = bx; mx <= bx1; mx++) {
          if (out(mx, my, mz) || !lf(mx, my, mz) || (keep && !keep(mx, my, mz))) continue;
          tmp.push(mx, my, mz);
        }
        pts = new Int16Array(tmp);
        (t._cl || (t._cl = new Map())).set(clKey, pts);
      }
      if (m === 1) {
        for (let q = 0; q < pts.length; q += 3) {
          const x = pts[q], z = pts[q + 2];
          if (x >= X0 && x <= X1 && z >= Z0 && z <= Z1) { const id = lf(x, pts[q + 1], z); if (id) put(x, pts[q + 1], z, id, true); }
        }
      } else {
        for (let q = 0; q < pts.length; q += 3) {
          const mx = pts[q], mz = pts[q + 2];
          if (mx < x0 || mx > x1 || mz < z0 || mz > z1) continue;
          const my = pts[q + 1], id = lf(mx, my, mz); if (!id) continue;
          for (let y = my * m; y < my * m + m; y++) for (let z = mz * m; z < mz * m + m; z++) for (let x = mx * m; x < mx * m + m; x++) {
            if (x >= X0 && x <= X1 && z >= Z0 && z <= Z1) put(x, y, z, id, true);
          }
        }
      }
    }
  },
  // the leaf clump i of a skeleton in macro cells of m: its rows y0..y1, out(mx, my, mz) — outside its ragged rim, keep(mx, my, mz) — with tie,
  // whether the cell hangs together with the middle (null without tie)
  clump(F, i, lf, m, tie) {
    const cx = F[i], cy = F[i + 1], cz = F[i + 2], r = F[i + 3];
    const y0 = Math.floor((cy - r * .75) / m), y1 = Math.floor((cy + r * .75) / m);
    const out = (mx, my, mz) => { const ex = (mx * m + m / 2 - cx) / r, ey = (my * m + m / 2 - cy) / (r * .75), ez = (mz * m + m / 2 - cz) / r; return ex * ex + ey * ey + ez * ez > 1 - hash2(mx * 13 + my, mz * 7 - my, i) * .35; };
    let keep = null;
    if (tie) {   // memo over the whole clump (not only the asked columns, so every column agrees): 0 — not known yet, 1 — stays, 2 — goes
      const bx = Math.floor((cx - r) / m), bz = Math.floor((cz - r) / m), nx = Math.floor((cx + r) / m) - bx + 1, nz = Math.floor((cz + r) / m) - bz + 1, ny = y1 - y0 + 1;
      const Cx = Math.floor(cx / m), Cy = Math.floor(cy / m), Cz = Math.floor(cz / m), mem = new Uint8Array(nx * ny * nz), path = [];
      keep = (x, y, z) => {
        let v = 0; path.length = 0;
        for (;;) {
          if (x === Cx && y === Cy && z === Cz) { v = 1; break; }
          const q = ((y - y0) * nz + z - bz) * nx + x - bx; if (mem[q]) { v = mem[q]; break; }
          path.push(q); if (out(x, y, z) || !lf(x, y, z)) { v = 2; break; }
          x += Math.sign(Cx - x); y += Math.sign(Cy - y); z += Math.sign(Cz - z);
        }
        for (const q of path) mem[q] = v; return v === 1;
      };
    }
    return { y0, y1, out, keep };
  },
  // the lowest cell y of clump i that gets a leaf in the column x, z (as draw puts it), or null when the column has none
  bottom(t, i, x, z, lf, mac, tie) {
    const F = t.leaf, m = mac || 1, { y0, y1, out, keep } = this.clump(F, i, lf, m, tie), mx = Math.floor(x / m), mz = Math.floor(z / m);
    for (let my = y0; my <= y1; my++) if (!out(mx, my, mz) && lf(mx, my, mz) && (!keep || keep(mx, my, mz))) return my * m;
    return null;
  },
  // Deterministic lot-level (Lv 'lot', 64 m) tree & prop placement keyed strictly from lvHash inside unreserved nature cells (priMask === 1)
  lotNature(T, li, lj, x0, z0, s, priMask, PN) {
    const trees = [], props = [], PS = (s / PN) | 0;
    const priAt = (x, z) => {
      const i = clamp(Math.floor((x - x0) / PS), 0, PN - 1), j = clamp(Math.floor((z - z0) / PS), 0, PN - 1);
      return priMask[j * PN + i];
    };
    const NT = 10, TS = (s / NT) | 0;
    for (let tj = 0; tj < NT; tj++) for (let ti = 0; ti < NT; ti++) {
      const idx = tj * NT + ti;
      if (lvRnd(T.s, 5, li, lj, 2, idx) > 0.42) continue;
      const px = x0 + Math.floor((ti + 0.15 + lvRnd(T.s, 5, li, lj, 3, idx) * 0.7) * TS);
      const pz = z0 + Math.floor((tj + 0.15 + lvRnd(T.s, 5, li, lj, 4, idx) * 0.7) * TS);
      if (priAt(px, pz) !== 1) continue;
      const H = 10 + (lvHash(T.s, 5, li, lj, 5, idx) % 28);
      const sp = lvHash(T.s, 5, li, lj, 6, idx) & 7;
      trees.push(px, pz, H, sp, lvHash(T.s, 5, li, lj, 7, idx));
    }
    const NP = 12, GS = s / NP;
    for (let pj = 0; pj < NP; pj++) for (let pi = 0; pi < NP; pi++) {
      const idx = pj * NP + pi;
      if (lvRnd(T.s, 5, li, lj, 8, idx) > 0.35) continue;
      const px = x0 + Math.floor((pi + 0.2 + lvRnd(T.s, 5, li, lj, 9, idx) * 0.6) * GS);
      const pz = z0 + Math.floor((pj + 0.2 + lvRnd(T.s, 5, li, lj, 10, idx) * 0.6) * GS);
      if (priAt(px, pz) !== 1) continue;
      props.push(px, pz, lvHash(T.s, 5, li, lj, 11, idx) & 7, lvHash(T.s, 5, li, lj, 12, idx));
    }
    return { trees: new Float32Array(trees), props: new Float32Array(props) };
  },
};

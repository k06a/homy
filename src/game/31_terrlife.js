// ---------- living cover of the endless landscape: trees, undergrowth, wild homes, props and fields ----------
// Extends Terr (31_terrain.js) with the deterministic grids of what grows and lives on the land:
//   giants / smalls / unders — veteran trees, stands and lone trees (Wood, Sp), and forest-floor bushes, ferns, saplings and fallen logs;
//   lairs / rares — burrows, dens, caves, nests and fairy-tale lairs (RARE_LAIR), kept off roads, fields, pens and windmills;
//   props — boulders, driftwood, berry patches, lanterns and surf rocks across column borders;
//   crop / tillable / onField — farmland districts and plot slope/water checks independent of caller scale.
const LAIR_B = 4;   // the cells of the homes a side of a block a worker tells at once (Terr.lairBlock: 256 m)
const NEST_G = 44;   // m: the cell of the nests (72_nest.js)
Object.assign(Terr.prototype, {
  // THE NEST OF A CELL (72_nest.js) is a fact of the seed, worked out by a worker (Facts kind 'nest', 32_land.js): the question asks
  // the generator for the trees of the cell, and a tree asks what an airfield lets grow under its approach (Air.ceil): the fields
  // of 25 regions, each found with the roads and railways of its land. On a page that was up to seconds in one frame.
  // → { k: 'song' | 'duck', x, z, y0, ground } or null: a songbird's nest on a tree of the cell, else a duck's in the grass at still water
  nest(gx, gz) {
    const G = NEST_G, s = this.s + 5400, H = k => hash2(gx, gz, s + k), X0 = gx * G, Z0 = gz * G; let c = null;
    if (!(H(0) < .7)) return null;
    const q = this.q, wl0 = WL, home = (x, z) => x > -10 && z > -10 && x < this.lx + 10 && z < this.lz + 10; this.q = 0;
    const tr = this.smalls(X0, Z0, X0 + G - 1, Z0 + G - 1, []).filter(t => t.H >= 9 && t.H <= 40 && !t.palm && t.x >= X0 && t.x < X0 + G && t.z >= Z0 && t.z < Z0 + G && !home(t.x, t.z));
    if (tr.length) { const t = tr[Math.floor(H(1) * tr.length)]; c = { k: 'song', x: t.x + .5, z: t.z + .5, y0: t.y + t.H, ground: 0 }; }
    else if (H(2) < .75) for (let i = 0; i < 4 && !c; i++) {   // no tree: a duck's nest in the grass right at still water, found by walking a line to the shore
      let x = (gx + .1 + .8 * H(10 + i)) * G, z = (gz + .1 + .8 * H(30 + i)) * G, prev = null, px = 0, pz = 0, po = null; const a = H(50 + i) * TAU, dx = Math.cos(a) * 2, dz = Math.sin(a) * 2;
      for (let j = 0; j < 16 && !c; j++, x += dx, z += dz) {
        const X = Math.floor(x), Z = Math.floor(z), h = this.at(X, Z), o = { h, wl: this.wl, rk: this.rk, pool: this.pool, b: this.b, flat: this.flat }, wet = o.h < o.wl - .5;
        if (prev !== null && prev !== wet) {
          const [lx, lz, l] = wet ? [px, pz, po] : [X, Z, o];
          if (lx >= X0 && lx < X0 + G && lz >= Z0 && lz < Z0 + G && l.h >= l.wl && l.h < l.wl + 2 && !l.rk && !l.pool && l.b !== 1 && l.b !== 2 && !home(lx, lz) && l.flat <= 0) c = { k: 'duck', x: lx + .5, z: lz + .5, y0: l.h, ground: 1 };
        }
        prev = wet; px = X; pz = Z; po = o;
      }
    }
    this.q = q; WL = wl0; return c;
  },
  // giant trees (giant mushrooms in the mushroom forest) around a column: a 56×56 grid, at most one per cell
  giants(x0, z0, x1, z1, out) {
    const G = 56, R = 110;
    for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {
      let g;
      {   // the giant of a cell is remembered (the trees under its crown ask for it again and again)
        const key = (gx + 32768) * 65536 + (gz + 32768); g = this.gc.get(key);
        if (g === undefined) { const q0 = this.q, w0 = WL; this.q = 0; g = this.giant1(gx, gz); this.q = q0; WL = w0; if (this.gc.size > 20000) this.gc.clear(); this.gc.set(key, g); }
      }
      if (g && !(g.x + g.H * .5 < x0 || g.x - g.H * .5 > x1 || g.z + g.H * .5 < z0 || g.z - g.H * .5 > z1)) out.push(g);
    }
    return out;
  },
  giant1(gx, gz) {
    const G = 56, s = this.s, r = hash2(gx, gz, s + 101), x = Math.floor((gx + .15 + hash2(gx, gz, s + 102) * .7) * G), z = Math.floor((gz + .15 + hash2(gx, gz, s + 103) * .7) * G);
    const h = this.at(x, z), b = this.b, f0 = this.f, m0 = this.m, own = Meet.on(this);   // (the point's own wood and moisture: the checks below ask other points)
    if (this.flat > 0 || h < WL + 3 || this.m > .45 || this.pool || this.sand || this.rk || this.lf > 1 || this.over(x, z, 16) || !this.clear(x, z, 18)) return null;   // (its roots reach 16 cells)
    if (this.ed > 0 && dRect(x, z, 0, 0, this.lx, this.lz) < 44) return null;   // the crown of a giant would hang over the house
    if (this.cragBy(x, z, CRAG.WOOD)) return null;   // nor over a crag: it is seen from far
    if (b === 8 ? r > .3 : (b === 1 || b === 2 || b === 6 || b === 7 || r > (own ? f0 : this.f) * .92)) return null;
    if (this.cavOpen(x, z, h, 8, 1)) return null;   // (the ways out of the deep keep off a giant themselves; the trunk is up to 7.5 cells; asked last: it asks other points)
    // in a wood the giants are its few veterans that stand over the roof: three cells in ten, none in a gap; the stand is the wood
    if (b === 0 || WOOD_LO[b]) { const c = Wood.stand(this, x, z, b, own ? f0 : this.f, own ? m0 : this.m); if (Wood.w > 0 && (c <= .5 || hash2(gx, gz, s + 107) >= .3)) return null; }
    const H = (b === 8 ? 60 : 110) + Math.floor(hash2(gx, gz, s + 104) * (b === 8 ? 70 : 95));
    if (Math.floor(h) + H * 1.05 > Air.ceil(this, x, z, H * .45)) return null;
    return { x, z, y: Math.floor(h), H, r: 4 + hash2(gx, gz, s + 105) * 3.5, seed: (gx * 73856093) ^ (gz * 19349663) ^ s, kind: hash2(gx, gz, s + 106) < .3 ? 1 : 0, b };
  },
  // cloud-like crowns of a giant tree: [cx, cy, cz, rx, ry] (ellipsoids, rz = rx)
  clumps(t) {
    const R = RNG(t.seed), n = 6 + R.int(0, 3), out = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + R() * .8, rho = i === 0 ? 0 : t.H * (.07 + R() * .12), rx = t.H * (.13 + R() * .07);
      out.push([t.x + Math.cos(a) * rho, t.y + t.H * (.72 + (i === 0 ? .14 : R() * .2 - .06)), t.z + Math.sin(a) * rho, rx, rx * (.62 + R() * .2)]);
    }
    // spreading lower limbs (not for the slim birch-like giants): a few flatter lobes further out
    if (!(t.b === 0 && t.kind)) for (let i = 0, m = 3 + R.int(0, 2), a0 = R() * TAU; i < m; i++) {
      const a = a0 + i / m * TAU + R() * .5, rho = t.H * (.22 + R() * .1), rx = t.H * (.1 + R() * .05);
      out.push([t.x + Math.cos(a) * rho, t.y + t.H * (.48 + R() * .14), t.z + Math.sin(a) * rho, rx, rx * (.5 + R() * .2)]);
    }
    return out;
  },
  // the branching skeleton of a giant tree (memoised): the crown volume is the union of its clumps
  giant(t) {
    return Flora.get('g' + Flora.wid(this) + ':' + t.seed + ':' + t.H + ':' + t.b + ':' + (t.kind || 0) + ':' + t.r + ':' + t.x + ',' + t.y + ',' + t.z, () => {
      const H = t.H, sak = t.b === 5, aut = t.b === 4, slim = t.b === 0 && t.kind;
      const env = this.clumps(t).map(c => [c[0], c[1], c[2], c[3] * (sak ? 1.25 : slim ? .95 : 1.08), c[4] * (sak ? .8 : 1.05)]);
      return Flora.grow({ x: t.x, y: t.y, z: t.z, seed: t.seed, top: H * (sak ? .28 : slim ? .46 : .33), env, n: this.hole ? 220 : 720, D: 4, di: H * .2, dk: 7, r0: t.r,
        lean: .05, tropism: [0, sak ? -.08 : aut ? .05 : .12, 0], leaf: sak ? 7 : 6.2, roots: 7 + (t.seed >>> 5) % 4, rootL: H * .3, rootR: t.r * .55, ground: (x, z) => Math.floor(this.at(x, z)) });
    });
  },
  // the skeleton of an ordinary broadleaf tree (oak, maple, birch, sakura, acacia, jungle and swamp trees), memoised
  tree(t, kind) {
    return Flora.get('t' + Flora.wid(this) + ':' + t.seed + kind + ':' + t.H + ':' + t.x + ',' + t.y + ',' + t.z, () => {
      const H = t.H, x = t.x + .5, z = t.z + .5, y = t.y, R = RNG(t.seed + 5);
      const r0 = H > 26 ? 1.25 : H > 17 ? .9 : .6;
      let env, top = H * .38, tropism = [0, .1, 0], leaf = 2.6 + H * .05, n = this.hole ? 32 + H : 70 + H * 3;
      if (kind === 'acacia') { const hh = 6 + (H >> 1), rx = Math.max(6, H * .42); env = [[x, y + hh + 1, z, rx, 2.6], [x + (R() - .5) * rx * .7, y + hh, z + (R() - .5) * rx * .7, rx * .6, 2.2]]; top = hh * .55; tropism = [0, -.05, 0]; leaf = 2.3; }
      else if (kind === 'jungle') { env = [[x, y + H * .82, z, Math.max(4, H * .27), Math.max(3, H * .2)]]; top = H * .6; }
      else if (kind === 'birch') { env = [[x, y + H * .64, z, Math.max(3.5, H * .19), H * .34]]; top = H * .36; tropism = [0, .25, 0]; leaf = 2.2; }
      else if (kind === 'swamp') { const rx = Math.max(4, H * .3); env = [[x, y + H * .66, z, rx, rx * .65]]; top = H * .42; tropism = [0, -.06, 0]; }
      else { const rx = Math.max(4, H * .32), cy = y + H * .7; env = [[x, cy, z, rx, rx * .78]]; if (H > 20) env.push([x + (R() - .5) * rx, cy + (R() - .3) * rx * .4, z + (R() - .5) * rx, rx * .7, rx * .6]); }
      return Flora.grow({ x: t.x, y, z: t.z, seed: t.seed, top, env, n, D: 2, di: Math.max(7, H * .32), dk: 2.4, r0, lean: .06, tropism, leaf,
        roots: H > 15 ? 3 + (t.seed >>> 7) % 3 : 0, rootL: H * .24, rootR: r0 * .8, ground: (x, z) => Math.floor(this.at(x, z)) });
    });
  },
  // homes of wild animals: burrows, dens, caves, nests, hives, sheds... A 64×64 grid, at most one per cell, the kind depends on the habitat.
  // { key, x, z, y, kind, sp — species id, n — residents, d — entrance direction 0..3 (+x, +z, −x, −z), top — height of a nest, wx, wz — water for swimmers, seed }
  lairs(x0, z0, x1, z1, out) { return this.rares(x0, z0, x1, z1, this.lairs0(x0, z0, x1, z1, out)); },
  // NO LAND IS MADE IN A FRAME: the homes of a block of LAIR_B × LAIR_B cells are a fact of the seed. A home asks for the trees of
  // its cell, a tree asks which caves open under it, and a cave or a karst system asks the land at its own place: measured, up to
  // 790 m outside the box of whoever listed the homes, where a settlement not grown yet is grown for the question. No box a reader
  // asks Land.readyAt for bounds that. lairBlock(): what a worker works out (Facts 'lairs'), one entry a cell; lairTake(): the same
  // put here (a home already known stays the object its readers hold); lairsTold(): are the blocks of the box known here? Who lists
  // the homes in a frame (Fauna.update, Bloom.update) asks it first and comes again. page: for a test, the page of a streamed world.
  lairBlock(bx, bz) {
    const o = [];
    for (let dz = 0; dz < LAIR_B; dz++) for (let dx = 0; dx < LAIR_B; dx++) {
      const gx = bx * LAIR_B + dx, gz = bz * LAIR_B + dz, key = (gx + 32768) * 65536 + (gz + 32768); let l = this.lc.get(key);
      if (l === undefined) { l = this.lair(gx, gz, key); this.lc.set(key, l); }
      o.push(l || null);
    }
    return o;
  },
  lairHas(bx, bz) { for (let dz = 0; dz < LAIR_B; dz++) for (let dx = 0; dx < LAIR_B; dx++) if (!this.lc.has((bx * LAIR_B + dx + 32768) * 65536 + (bz * LAIR_B + dz + 32768))) return false; return true; },
  lairTake(bx, bz, r) {
    if (!r) return;
    for (let dz = 0; dz < LAIR_B; dz++) for (let dx = 0; dx < LAIR_B; dx++) { const key = (bx * LAIR_B + dx + 32768) * 65536 + (bz * LAIR_B + dz + 32768); if (!this.lc.has(key)) this.lc.set(key, r[dz * LAIR_B + dx] || null); }
  },
  lairsTold(x0, z0, x1, z1, page) {
    if (!page && !(!IN_WORKER && typeof Facts !== 'undefined' && Facts.w && Facts.w.T === this && Facts.w.pid && typeof LodPool !== 'undefined' && LodPool.ok)) return true;
    const G = 64 * LAIR_B, R = 14; let all = true;
    for (let bz = Math.floor((z0 - R) / G); bz <= Math.floor((z1 + R) / G); bz++) for (let bx = Math.floor((x0 - R) / G); bx <= Math.floor((x1 + R) / G); bx++) {
      if (this.lairHas(bx, bz)) continue;
      const r = Facts.get('lairs', bx, bz); if (r === undefined) all = false; else this.lairTake(bx, bz, r);   // (the list is emptied when it grows long: what was told is put again)
    }
    return all;
  },
  // the ordinary homes only (the odds of the land keep off them; the rare homes in turn keep off the odds, see rare)
  lairs0(x0, z0, x1, z1, out) {
    const G = 64, R = 14, s = this.s;
    for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {
      const key = (gx + 32768) * 65536 + (gz + 32768); let l = this.lc.get(key);
      if (l === undefined) { l = this.lair(gx, gz, key); if (this.lc.size > 4000) this.lc.clear(); this.lc.set(key, l); }
      if (l && l.x + R >= x0 && l.x - R <= x1 && l.z + R >= z0 && l.z - R <= z1) out.push(l);
    }
    return out;
  },
  // the homes of the creatures of fairy tales: a coarse grid per kind (RARE_LAIR), keys after every key of the 64-cell grid
  rares(x0, z0, x1, z1, out) {
    const R = 24, asyncPage = !IN_WORKER && typeof Facts !== 'undefined' && Facts.kinds.rlair && Facts.w && Facts.w.T === this && Facts.w.pid && typeof LodPool !== 'undefined' && LodPool.ok;
    for (let j = 0; j < RARE_LAIR.length; j++) {
      const q = RARE_LAIR[j], G2 = q.G;
      for (let gz = Math.floor((z0 - R) / G2); gz <= Math.floor((z1 + R) / G2); gz++) for (let gx = Math.floor((x0 - R) / G2); gx <= Math.floor((x1 + R) / G2); gx++) {
        const key = (RARE_GX + j * 900 + gx + 32768) * 65536 + (gz + 32768), M = this.rc || (this.rc = new Map()); let l = M.get(key);
        if (l === undefined) {
          if (asyncPage) {
            l = Facts.get('rlair', j * 1024 + gx, gz);
            if (l === undefined) continue;
          } else {
            const q0 = this.q; this.q = 0; l = this.rare(j, gx, gz, key); this.q = q0;
          }
          if (M.size > 2000) M.clear(); M.set(key, l);
        }
        if (l && l.x + R >= x0 && l.x - R <= x1 && l.z + R >= z0 && l.z - R <= z1) out.push(l);
      }
    }
    return out;
  },
  // a town or a village within m cells of its edge at (x, z)
  nearTown(x, z, m) {
    if (typeof Settle === 'undefined' || !Settle.on) return false;
    const cx = Math.floor(x / ST_G), cz = Math.floor(z / ST_G);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const s = Settle.cell(this, cx + a, cz + b).s; if (s && Math.hypot(s.x - x, s.z - z) < s.R + m) return true; }
    return false;
  },
  // a rare home in cell (gx, gz) of the grid of RARE_LAIR[j]: one roll of the dice for the cell, then a few spots in it for land that fits
  rare(j, gx, gz, key) {
    const q = RARE_LAIR[j], G = q.G, s = this.s, H = k => hash2(gx, gz, s + 900 + j * 37 + k);
    if (H(0) > q.p) return null;
    const odds = typeof Odds !== 'undefined';   // worlds with the odds and ends of the land (33_odds.js)
    for (let t = 0; t < 6; t++) {
      let x = Math.floor((gx + .1 + H(1 + t * 2) * .8) * G), z = Math.floor((gz + .1 + H(2 + t * 2) * .8) * G), ring = null;
      if (q.odd && odds) {   // fairies live over a fairy ring of the odds near the spot (the ring is drawn there)
        ring = Odds.over(this, x - 120, z - 120, x + 120, z + 120, []).filter(o => o.kind === q.odd).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
        if (!ring || Math.floor(ring.x / G) !== gx || Math.floor(ring.z / G) !== gz) continue; x = ring.x; z = ring.z;   // (a ring of this cell only)
      }
      if (x > -300 && z > ROAD.side0 - 300 && x < this.lx + 300 && z < this.lz + 300) continue;             // never by the home: a find is far away
      if (z > ROAD.side0 - 60 && z < SLOT + 60) continue;                                                  // nor by the street
      if (this.nearTown(x, z, 250)) continue;                                                                // nor in or by a town or a village
      const h = this.at(x, z); if (this.flat > 0 || this.pool || this.lf > 1 || h < WL + 3 || this.over(x, z, 16)) continue;
      if (ring) { this.at(x, z); return this.rareAt(j, q, key, gx, gz, x, z, ring.y, H); }   // (the odds chose its land)
      if (!q.ok(this)) continue;
      if (odds && Odds.over(this, x - q.r, z - q.r, x + q.r, z + q.r, []).length) continue;               // no well or ruin inside a den
      let lo = 1e9, hi = -1e9; for (let i = 0; i < 8; i++) { const v = this.at(x + Math.cos(i * .785) * q.r * .7, z + Math.sin(i * .785) * q.r * .7); lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (hi - lo > q.st) continue;                                                                        // a ledge or a level spot, not a cliff face
      let shade = false; for (const g of this.giants(x - q.r, z - q.r, x + q.r, z + q.r, [])) if (Math.hypot(g.x - x, g.z - z) < g.r + q.r) shade = true; if (shade) continue;
      if (this.millNear && this.millNear(x, z, q.r + 4)) continue;   // nor in the yard of a windmill or at the foot of a turbine (35_mill.js)
      if (q.kind === 'hoard' && this.trunks(x, z, q.r + 2)) continue;   // nor where the hollow of the dragon's cave would cut a tree off its trunk
      this.at(x, z); return this.rareAt(j, q, key, gx, gz, x, z, Math.floor(h), H);
    }
    return null;
  },
  rareAt(j, q, key, gx, gz, x, z, y, H) {
    return { key, x, z, y, kind: q.kind, sp: q.sp, n: q.n, d: Math.floor(H(30) * 4), top: y, wx: 0, wz: 0, seed: (gx * 73856093) ^ (gz * 19349663) ^ this.s ^ (j + 1) * 83492791, b: this.b, rare: 1, r: q.r };
  },
  // the trunk of an ordinary tree stands within r of (x, z): a hollow dug there would cut it through
  trunks(x, z, r) { const q0 = this.q, w0 = WL; let hit = false; for (const t of this.smalls(x - r, z - r, x + r, z + r, [])) if (Math.hypot(t.x - x, t.z - z) < r) { hit = true; break; } this.q = q0; WL = w0; return hit; },
  // a cave opens to the sky within m cells of (x, z), whose ground is h: the sphere of a passage comes within three
  // cells of the surface there (Land.gen cuts a sphere out to r × 1.14, the jitter of its rim). Asks other points: the state at(x, z) set is gone
  cavOpen(x, z, h, m, wild) {
    const q0 = this.q, w0 = WL; let hit = false;
    for (const c of this.caves(x - m, z - m, x + m, z + m, [], wild)) { const n = c.n; for (let j = 0; j < n.length && !hit; j += 4) { const r = n[j + 3] * 1.14; if (n[j + 1] + r >= h - 3 && Math.hypot(n[j] - x - .5, n[j + 2] - z - .5) < r + m) hit = true; } if (hit) break; }
    this.q = q0; WL = w0; return hit;
  },
  lair(gx, gz, key) {
    const G = 64, s = this.s, H = k => hash2(gx, gz, s + 300 + k);
    if (H(0) > .62) return null;
    let x = Math.floor((gx + .2 + H(1) * .6) * G), z = Math.floor((gz + .2 + H(2) * .6) * G);
    if (x > -40 && z > ROAD.side0 - 30 && x < this.lx + 40 && z < this.lz + 40) return null;             // not next to the home lot
    if (z > ROAD.side0 - 24 && z < SLOT + 24 && (this.built(Math.floor(x / SLOT)) || z < 24)) return null;   // not on the street or on a neighbour's lot
    for (const t of this.giants(x - 14, z - 14, x + 14, z + 14, [])) if (Math.hypot(t.x - x, t.z - z) < t.r + 13) return null;   // not under a giant tree
    if (this.penNear(x, z, 18)) return null;   // nor in a pen or on its pasture (79_pen.js)
    if (this.karsts && this.gw >= DEEP_GW && this.cavOpen(x, z, this.at(x, z), 8)) return null;   // nor over the way into a cave (31_terrkarst_deep.js)
    if (this.millNear && this.millNear(x, z, 12)) return null;   // nor in the yard of a windmill (35_mill.js)
    let h = this.at(x, z); if (this.flat > 0 || this.pool || this.lf > 1 || this.over(x, z, 14)) return null;
    let wx = 0, wz = 0, shore = false;
    if (h < WL + 3) {   // near the water: look for the shoreline (dry land next to water)
      let found = false;
      for (let t = 0; t < 12 && !found; t++) { const a = H(20 + t) * TAU, r = 3 + t * 2.2, px = Math.floor(x + Math.cos(a) * r), pz = Math.floor(z + Math.sin(a) * r), ph = this.at(px, pz);
        if (ph >= WL && ph < WL + 2.5 && !this.flat && !this.pool) for (let q = 0; q < 8; q++) { const b = q / 8 * TAU, qx = px + Math.cos(b) * 9, qz = pz + Math.sin(b) * 9; if (this.at(qx, qz) < WL - 1.5) { x = px; z = pz; wx = qx; wz = qz; found = true; break; } } }
      if (!found) return null;
      h = this.at(x, z); shore = true;
    }
    const b = this.b, m = this.m, f = this.f, sea = this.sea, y = Math.floor(h), r = H(3), r2 = H(4);
    const pick = list => { let t = 0; for (const e of list) t += e[3]; let u = r * t; for (const e of list) { u -= e[3]; if (u <= 0) return e; } return list[0]; };
    let e;
    if (shore) e = b === 1 ? null : sea ? pick([['rocknest', 'seagull', 2, 3], ['crabs', 'crab', 3, 3], ['sandnest', 'turtle', 1, 2]]) : pick([['reednest', 'duck', 3, 4], ['reednest', 'swan', 2, 2], ['reeds', 'frog', 2, 3], ['sandnest', 'turtle', 1, 1]]);
    else if (m > .3) e = pick([['eyrie', 'eagle', 1, 3], ['cave', 'wolf', 2, 2], ['cave', 'bear', 1, 2], ['bed', 'goat', 2, 2], ['bed', 'sheep', 3, 1]]);
    else if (b === 2 || b === 6) {   // the dry lands: camels live there, by an oasis in the desert and on a bed of dry grass in the savanna
      if (r > (b === 2 ? .55 : .3)) return null;
      if (b === 2) { let lo = 1e9, hi = -1e9; for (let i = 0; i < 8; i++) { const q = this.at(x + Math.cos(i * .785) * 8, z + Math.sin(i * .785) * 8); lo = Math.min(lo, q); hi = Math.max(hi, q); } this.at(x, z); if (hi - lo > 5) return null; }   // an oasis wants a hollow, not the crest of a dune
      e = b === 2 ? ['oasis', 'camel', 3, 1] : ['bed', 'camel', 2, 1];
    }
    else if (b === 1) e = pick([['cave', 'wolf', 2, 2], ['rookery', 'penguin', 5, 3]]);
    else if (f > .45 || b === 3 || b === 4 || b === 7 || b === 8) e = pick([['den', 'fox', 2, 3], ['cave', 'bear', 1, 2], ['cave', 'wolf', 2, 1.5], ['hollow', 'squirrel', 2, 3], ['leafpile', 'hedgehog', 1, 2], ['burrow', 'rabbit', 2, 2], ['snag', 'sparrow', 3, 2], ['hive', 'bee', 3, 2], ['bed', 'deer', 2, 2]]);
    else e = pick([['burrow', 'rabbit', 3, 4], ['hive', 'bee', 3, 2], ['leafpile', 'hedgehog', 1, 1.5], ['shed', 'cow', 2, 1.5], ['shed', 'sheep', 3, 1.5], ['shed', 'horse', 2, 1.5], ['shed', 'goat', 2, 1], ['shed', 'pig', 2, 1], ['coop', 'chicken', 3, 2], ['den', 'fox', 1, 1.5], ['snag', 'sparrow', 3, 2], ['bed', 'deer', 2, 1.5]]);
    if (!e) return null;
    if ((e[0] === 'cave' || e[0] === 'den' || e[0] === 'burrow') && this.trunks(x, z, 16)) return null;   // its hollow would cut a tree off its trunk
    if (this.onField(x, z, 12)) return null;   // (not on a field: its machines work all of it, 79_farm.js — a den or a leaf pile in the wheat would stop a combine)
    const kind = e[0], hh = kind === 'snag' ? 9 + Math.floor(r2 * 7) : kind === 'eyrie' ? 13 + Math.floor(r2 * 6) : kind === 'rocknest' ? 3 : 0;
    return { key, x, z, y, kind, sp: e[1], n: Math.max(1, e[2] - (r2 < .35 ? 1 : 0)), d: Math.floor(H(5) * 4), top: y + hh, wx, wz, seed: (gx * 73856093) ^ (gz * 19349663) ^ s, b };
  },
  // landscape props that span several cells (so they are not cut at column borders): fallen logs, stumps, berry bushes, boulders,
  // flower patches, termite mounds, ice spikes, pumpkins, stone lanterns, driftwood, rocks in the surf. A 26×26 grid, at most one per cell.
  props(x0, z0, x1, z1, out) {
    const G = 26, R = 8, s = this.s;
    for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {
      const key = (gx + 32768) * 65536 + (gz + 32768); let p = this.pc.get(key);
      if (p === undefined) { p = this.prop(gx, gz); if (this.pc.size > 20000) this.pc.clear(); this.pc.set(key, p); }
      if (p && p.x + R >= x0 && p.x - R <= x1 && p.z + R >= z0 && p.z - R <= z1) out.push(p);
    }
    return out;
  },
  // is a field plot (crop) within r cells of (x, z)? The plots are kept free of rocks and trees: the machines of the
  // farming year drive every cell of them (79_farm.js). Moves the probe (this.at): ask before at() of the spot itself
  onField(x, z, r) { for (const [dx, dz] of [[0, 0], [-r, -r], [r, -r], [-r, r], [r, r]]) { this.at(x + dx, z + dz); if (!this.flat && this.crop(x + dx, z + dz, this.b, this.m, this.f)) return true; } return false; },
  prop(gx, gz) {
    const G = 26, s = this.s, H = k => hash2(gx, gz, s + 400 + k);
    if (H(0) > .6) return null;
    const x = Math.floor((gx + .15 + H(1) * .7) * G), z = Math.floor((gz + .15 + H(2) * .7) * G);
    if (x > -12 && z > ROAD.side0 - 8 && x < this.lx + 12 && z < this.lz + 12) return null;
    if (this.over(x, z, 8)) return null;
    if (this.penNear(x, z, 10)) return null;   // pens and pastures stay clear (79_pen.js)
    if (this.millNear && this.millNear(x, z, 8)) return null;   // the yard of a windmill too (35_mill.js)
    const F = this.fer; if (F && Math.abs(z - F.z) < 26 && (x - F.xi) * F.e > -10 && (x - F.xm) * F.e < 10) return null;
    { const q = this.berth(); if (q && x >= q.box[0] - 3 && x <= q.box[2] + 3 && z >= q.box[1] - 3 && z <= q.box[3] + 3) return null; }   // the berth of the boathouse stays clear   // the fairway of the ferry stays clear
    if (this.onField(x, z, 8)) return null;
    const h = this.at(x, z); if (this.flat > 0 || this.pool || this.lf > 1) return null;
    const b = h < WL ? this.b : Eco.of(this, x, z), m = this.m, f = this.f, r = H(3), y = Math.floor(h);
    const pick = list => list[Math.floor(r * list.length) % list.length];
    let kind;
    if (h < WL) { if (h < WL - 7 || b === 7 || b === 1) return null; kind = 'searock'; }
    else if (this.sand) kind = b === 2 ? 'spire' : pick(['driftwood', 'boulder', 'driftwood']);
    else if (h < WL + 2) return null;
    else if (m > .3) kind = 'boulder';
    else if (b === 1) kind = pick(['boulder', 'ice', 'drift', 'drift']);
    else if (b === 2) kind = pick(['spire', 'boulder', 'bones']);
    else if (b === 3) kind = pick(['bush', 'patch', 'boulder', 'log']);
    else if (b === 4) kind = pick(['log', 'pumpkin', 'stump', 'bush', 'pumpkin']);
    else if (b === 5) kind = pick(['lantern', 'boulder', 'patch', 'bush']);
    else if (b === 6) kind = pick(['spire', 'spire', 'boulder']);
    else if (b === 7) kind = pick(['log', 'stump', 'driftwood']);
    else if (b === 8) kind = pick(['shrooms', 'shrooms', 'boulder', 'log']);
    else if (f > .45) kind = pick(['log', 'stump', 'bush', 'boulder', 'log']);
    else kind = pick(['bush', 'patch', 'patch', 'boulder']);
    return { x, z, y, kind, b, d: Math.floor(H(4) * 4), seed: (gx * 83492791) ^ (gz * 19349663) ^ s, r: H(5) };
  },
  // The tree of a cell of the 30×30 grid (memoised), or null. The rules, in order:
  //   where — as before: dry level ground off the roads; how dense — the biome, thinned and thickened by a noise (glades and
  //     dense woods), and every cell is taken in a thicket (th: a slow noise over wooded land);
  //   who — the species that rules the stand (a slow noise walks through the list of the biome), others mix in; willows at the
  //     water, the mountain species higher up, the dark one in a thicket; palms, cacti and mushrooms stay as they were (no sp);
  //   how tall — the age of the stand (a slow noise), older in a thicket, plus the tree's own luck; one in eight is a youngster;
  //     under the crown of a giant and beside the lot a tree stays low.
  // where the tree of a cell of the lattice would stand (before the land is asked: Meet.grow sorts the cells of a plan by it)
  smallAt(gx, gz) { const s = this.s; return [Math.floor((gx + .1 + hash2(gx, gz, s + 112) * .8) * 30), Math.floor((gz + .1 + hash2(gx, gz, s + 113) * .8) * 30)]; },
  // does the land take the trunk of a tree of the open land at (x, z), as small() asks of its own point: its ground, or -1. R: the reach
  // of the tree (no crown over a field), st: a tree of a stand. A tree a meeting moves aside on its patch asks (Meet.road)
  takes(x, z, R, st) {
    if (this.onField(x, z, Math.max(5, R)) || this.penNear(x, z, 20)) return -1;
    const q0 = this.q, w0 = WL; this.q = 0; const h = this.at(x, z), b = this.b;
    let bad = this.flat > 0 || h < WL + 2 || this.m > .5 || this.pool || this.rk || this.sand || this.lf > 1 || this.ed > 0 || dRect(x, z, 0, 0, this.lx, this.lz) < 70;
    bad = bad || this.over(x, z, 3) || !this.clear(x, z, 4) || this.cavOpen(x, z, h, 2);
    if (!bad && b !== 1 && b !== 7) for (const g of this.giants(x, z, x, z, [])) if (Math.hypot(g.x - x, g.z - z) < g.r + 5 + (st ? WOOD.D : 0)) { bad = true; break; }
    this.q = q0; WL = w0; return bad ? -1 : Math.floor(h);
  },
  // town: the tree the land has for the levelled ground of a place (33_meet.js): the same lattice, species and sizes as beside the
  // place, an open-grown one here and there (MEET.dens); null wherever the land is not levelled, there the tree is the land's own
  small(gx, gz, town) {
    const key = (gx + 32768) * 65536 + (gz + 32768); let t = town ? undefined : this.smc.get(key); if (t !== undefined) return t;
    const G = 30, s = this.s, q0 = this.q, w0 = WL, U = k => hash2(gx, gz, s + k); this.q = 0; t = null;
    const r = U(111), x = Math.floor((gx + .1 + U(112) * .8) * G), z = Math.floor((gz + .1 + U(113) * .8) * G);
    const fld = this.onField(x, z, 5);
    const pn = this.penNear(x, z, 20);   // no tree in a pen, on the pasture of a fold or on the way between them, nor a crown over the fence (79_pen.js)
    const h = this.at(x, z), b = Eco.of(this, x, z), f = this.f, m = this.m, ed = this.ed, sand = this.sand, wl = WL, bare = this.bare, beach = sand && (b === 0 || b === 2 || b === 3 || b === 6);
    if (!(fld || pn || (town ? !(this.flat > 0) || this.lk : this.flat > 0) || h < wl + 2 || m > .5 || this.pool || this.rk || this.lf > 1 || this.over(x, z, 3) || !this.clear(x, z, 4) || this.cavOpen(x, z, h, 2))) {
      const g2 = this.gw >= FLORA_GW, BS = (g2 ? SP_BIOME2 : SP_BIOME)[b], wood = !BS || b === 6 ? 0 : b ? 1 : sstep(.3, .5, f); let th = wood * sstep(.6, .72, vnoise(x / 230, z / 230, s + 131));
      let dens = sand ? (beach ? .16 : 0) : Math.max(!BS ? TREE_DENS[b] : b ? TREE_DENS[b] * (.45 + 1.5 * vnoise(x / 90, z / 90, s + 134)) : .08 + f * .7, ed * .6, th);
      // a wood is a stand: every cell of it holds a tree but the thinned ones, a gap none, open land one here and there (Wood)
      const wc = BS && !sand && (b === 0 || WOOD_LO[b]) ? Wood.stand(this, x, z, b, f, m) : -1, ww = wc < 0 ? 0 : Wood.w;
      if (wc >= 0) { th = ww * sstep(.6, .72, vnoise(x / 230, z / 230, s + 131)); dens = Math.max(ww > 0 ? wc : WOOD.lone, ed * .6); }
      if (town) dens = Math.min(dens, MEET.dens);
      dens *= 1 - bare;   // (the wood stops short of a crag, 31_terrcrag.js)
      if (r <= dens && (wc < 0 || Wood.keep(this, gx, gz))) {
        const k = Math.floor(U(115) * 5), palm = beach || (b === 2 && h < wl + 5) ? 1 : 0, y = Math.floor(h), seed = (gx * 83492791) ^ (gz * 19349663) ^ s;
        let sp = null, H = 12 + Math.floor(U(114) * 26), R = 17, st = 0, air = Infinity;
        if (BS && !palm && !sand && !(b === 3 && k < 1)) {
          const L = BS.t, n = L.length, r2 = U(116);
          sp = BS.w && h < wl + 4 && r2 < .7 ? BS.w : BS.a && m > .3 && r2 < .75 ? BS.a : BS.d && th > .5 && r2 < .6 ? BS.d : r2 < (wc > .5 ? .82 : .62) ? L[Math.floor(vnoise(x / 190, z / 190, s + 132) * 4.3 * n) % n] : L[Math.floor(U(117) * n)];
          // (FLORA_GW) the lists of the water, the heights and the thicket hold several species; of the trees that mix into a stand some are the small ones (s): two in five under a roof, two in three in open land
          if (g2) { const pk = A => A[Math.floor(U(117) * A.length)]; sp = Array.isArray(sp) ? pk(sp) : r2 >= (wc > .5 ? .82 : .62) && BS.s && U(120) < (wc > .5 ? .4 : .65) ? pk(BS.s) : sp; }
          const S = SP[sp]; let cap = LSY - y - 28, a = clamp(vnoise(x / 260, z / 260, s + 133) * 1.7 - .35 + th * .35 + (U(114) - .5) * .6, 0, 1);
          st = wc > .5 && S.f !== 'g' && !S.dead && U(118) >= .04 && !(g2 && (S.f === 'r' || S.H[1] < 60)) ? 1 : 0;   // (a small tree never carries the roof)   // a tree of the stand (one in 25 is a young one under the roof)
          if (st) a = clamp(.5 + .5 * vnoise(x / 260, z / 260, s + 133) + (U(114) - .5) * .24, 0, 1);
          else if (wc >= 0 ? ww < .5 : wood < .5) a = a * .55 + .15;   // open land: a middling tree with room around it
          if (!st && U(118) < .13) a *= .15;
          const dl = dRect(x, z, 0, 0, this.lx, this.lz); if (ed > 0 || dl < 70) cap = Math.min(cap, 14 + dl * 2.2);
          if (b !== 1 && b !== 7) for (const g of this.giants(x, z, x, z, [])) { const d = Math.hypot(g.x - x, g.z - z); if (d < g.r + 5) cap = 0; else if (st) { if (d < g.r + 5 + WOOD.D) cap = 0; } else if (d < g.H * .36) cap = Math.min(cap, g.H * .3); }   // (a tree of a stand keeps a walker's way off a giant and grows on beside it)
          H = Math.round(Math.min(cap, st ? S.H[1] * (.88 + .46 * a) : S.H[0] + (S.H[1] - S.H[0]) * Math.pow(a, 1.25)));
          if (st && H < S.H[1] * .8) { st = 0; H = Math.min(H, S.H[1]); }
          if (H >= 6) { air = Air.ceil(this, x, z, 0); const tip = Eco.on(this) ? 7 : 0;   // (the topmost leaves stand up to so many cells over the height of a tree)
            if (air < LSY) { H = Math.min(H, Math.floor(air - y) - tip); if (H >= 6) H = Math.min(H, Math.floor(Air.ceil(this, x, z, Math.ceil(Sp.reach(sp, H, st ? Sp.he(sp, H, seed) : 0))) - y) - tip); } }   // (kept low by the lot or a giant: the tree of the open land)
          if (H < 6) sp = null; else R = Math.ceil(Sp.reach(sp, H, st ? Sp.he(sp, H, seed) : 0));
        }
        if (sp || !BS || palm || sand || (b === 3 && k < 1)) t = { x, z, y, H: sp ? H : 12 + Math.floor(U(114) * 26), k: !sp && b === 3 ? 0 : k, seed, b, palm, sp, th, R };
        if (t && !sp && y + Math.max(t.H, 14 + (t.H >> 1)) + 3 > Air.ceil(this, x, z, 9)) t = null;
        if (t && st && sp) t.st = 1;
        if (t && sp && R > 5 && this.onField(x, z, R)) t = null;   // (nor a crown over a field: the header of a combine turning on the headland would run into it)
        if (t && this.millYard && this.millYard(t)) t = null;   // nor in the yard of a windmill, nor a top in the sweep of a turbine (35_mill.js)
        if (t && !town && Meet.five(this)) t = Meet.road(this, t);   // the tree and the way its crown would hang over (33_meet.js)
      }
    }
    this.q = q0; WL = w0; if (town) return t; if (this.smc.size > 30000) this.smc.clear(); this.smc.set(key, t); return t;
  },
  // The undergrowth: a 10×10 grid, at most one thing per cell (memoised). In a wood: ferns, bushes,
  // young trees of the stand, stumps and fallen trunks, all of it denser in a thicket; in open land a few bushes and tussocks.
  unders(x0, z0, x1, z1, out) {
    for (let gz = Math.floor((z0 - 24) / 10); gz <= Math.floor((z1 + 24) / 10); gz++) for (let gx = Math.floor((x0 - 24) / 10); gx <= Math.floor((x1 + 24) / 10); gx++) {
      const p = this.under(gx, gz); if (p && p.x + p.R >= x0 && p.x - p.R <= x1 && p.z + p.R >= z0 && p.z - p.R <= z1) out.push(p);
    }
    return out;
  },
  underAt(gx, gz) { const s = this.s; return hash2(gx, gz, s + 500) < .66 ? [Math.floor((gx + .1 + hash2(gx, gz, s + 501) * .8) * 10), Math.floor((gz + .1 + hash2(gx, gz, s + 502) * .8) * 10)] : null; },
  // town: the undergrowth the land has for the levelled ground of a place, as Terr.small(gx, gz, 1)
  under(gx, gz, town) {
    const key = (gx + 32768) * 65536 + (gz + 32768); let p = town ? undefined : this.uc.get(key); if (p !== undefined) return p;
    const s = this.s, U = k => hash2(gx, gz, s + 500 + k), r = U(0); p = null;
    const x = Math.floor((gx + .1 + U(1) * .8) * 10), z = Math.floor((gz + .1 + U(2) * .8) * 10);
    if (r < .66 && !(x > -8 && z > ROAD.side0 - 8 && x < this.lx + 8 && z < this.lz + 8)) {
      const q0 = this.q, w0 = WL; this.q = 0;
      const pn = this.penNear(x, z, 6) || this.millNear && this.millNear(x, z, 3);   // the inside of a pen and the pasture of a fold stay clear (79_pen.js)
      const h = this.at(x, z), b0 = this.b, b = Eco.of(this, x, z), f = this.f, m = this.m, g2 = this.gw >= FLORA_GW, BS = (g2 ? SP_BIOME2 : SP_BIOME)[b], bank = town ? 0 : Eco.bank(this);
      if (BS && !(pn || (town ? !(this.flat > .999) || this.lk : this.flat > 0 && !bank) || h < WL + 2 || m > .5 && !bank || this.pool || this.rk || this.sand || this.lf > 1 || this.over(x, z, 5) || this.crop(x, z, b0, m, f) || !this.clear(x, z, bank ? ECO.bush : 3) || this.onField(x, z, 4) || this.cavOpen(x, z, h, 1))) {
        const wood = b === 6 ? 0 : b ? TREE_DENS[b] * (.45 + 1.5 * vnoise(x / 90, z / 90, s + 134))  > .2 ? 1 : .4 : sstep(.3, .5, f); let th = (b === 6 ? 0 : b ? 1 : wood) * sstep(.6, .72, vnoise(x / 230, z / 230, s + 131));
        // (Wood) zone: 0 open land — a bush or a tussock here and there, 1 a gap or the edge of a wood — fallen trunks,
        // young trees, ferns and bushes, thick; 2 under the closed roof — ferns and a stump now and then: the floor stays clear to walk
        let zone = -1;
        if (b === 0 || WOOD_LO[b]) { const c = Wood.stand(this, x, z, b, f, m), w = Wood.w; zone = w <= 0 ? 0 : c > .5 ? 2 : 1; th = w * sstep(.6, .72, vnoise(x / 230, z / 230, s + 131)); }
        if (bank) zone = 0;   // the bank of a way or a place: bushes, ferns and tussocks, no trunk (Eco.bank)
        if (r < (bank ? bank : zone < 0 ? wood > .3 ? .2 * wood + th * .46 : .045 : zone === 2 ? .1 + th * .08 : zone ? .42 : .045)) {
          const v = U(3), y = Math.floor(h), seed = (gx * 2654435761) ^ (gz * 40503) ^ s, o = { x, z, y, b, th, seed, v: U(4), a: U(5) * TAU, R: 6, kind: 'bush' }; if (g2) o.g2 = 1;
          if (bank) { if (v > .75 && b !== 1) { o.kind = 'tuss'; o.R = 4; } else if (v > .5) { o.kind = 'fern'; o.R = 8; } }
          else if (zone < 0 ? wood <= .3 : !zone) { if (v > .7 && b !== 1) { o.kind = 'tuss'; o.R = 4; } }
          else if (zone === 2) { if (v < .05) { o.kind = 'stump'; o.R = 4; } else { o.kind = 'fern'; o.R = 8; } }
          else if (v < .07 + th * .07) {
            o.kind = 'log'; o.len = 5 + U(6) * 8 + th * 5; o.rad = 1 + U(7) * (1 + th); o.R = Math.ceil(o.len + o.rad * 3 + 3);
            o.y0 = Math.floor(this.at(x - Math.cos(o.a) * o.len, z - Math.sin(o.a) * o.len)); o.y1 = Math.floor(this.at(x + Math.cos(o.a) * o.len, z + Math.sin(o.a) * o.len));
            if (Math.abs(o.y0 - o.y1) > o.len || Math.min(o.y0, o.y1) < WL + 1) o.kind = 'fern';   // too steep for a trunk to lie, or it would lie in the water
            else if (!this.clear(x - Math.cos(o.a) * o.len, z - Math.sin(o.a) * o.len, o.rad + 2) || !this.clear(x + Math.cos(o.a) * o.len, z + Math.sin(o.a) * o.len, o.rad + 2) || !this.clear(x, z, o.rad + 2)) o.kind = 'fern';   // nor across a road or a path
          }
          else if (v < .12 + th * .08) { o.kind = 'stump'; o.R = 4; }
          else if (v < .26 + th * .1) { const L = BS.t, n = L.length; o.kind = 'sap'; o.sp = L[Math.floor(vnoise(x / 190, z / 190, s + 132) * 4.3 * n) % n]; o.H = Math.round(Math.max(6, Math.min(18, SP[o.sp].H[0] * (.35 + U(6) * .5)))); o.R = Math.ceil(Sp.reach(o.sp, o.H)); o.lot = 1; }
          else if (v < .66) { o.kind = 'fern'; o.R = 8; }
          p = o.R > 6 && this.penNear(x, z, o.R) ? null : o;   // nothing reaches the fence of a pen or the drove way of a fold: a trunk lay across it (79_pen.js)
        }
      }
      this.q = q0; WL = w0;
    }
    if (town) return p; if (this.uc.size > 60000) this.uc.clear(); this.uc.set(key, p); return p;
  },
  // Crops: farmland comes in districts on open level land of the mild biomes, cut into plots laid like
  // bricks with a balk between them. 0 — no field, 1 wheat, 2 green rye, 3 sunflowers, 4 lavender, 5 a ploughed field, 6 a hay meadow
  // (since FIELD_GW the fields are blocks of one crop, round the settlements too: 19_field.js)
  crop(x, z, b, m, f) {
    if (this.gw >= FIELD_GW) return b !== 0 && b !== 4 && b !== 5 || this.blind && !Field.told(this.blind, x, z) ? 0 : Field.kindAt(this, x, z);   // (blind: the land of one who looks and may make nothing, Minimap.sampleCoarse)
    if ((b !== 0 && b !== 4 && b !== 5) || f > .2 || m > .08) return 0;
    const s = this.s; if (vnoise(x / 420, z / 420, s + 140) < .56) return 0;
    const gz = Math.floor(z / 112), xo = x + (gz & 1) * 32, gx = Math.floor(xo / 64); if (xo - gx * 64 < 2 || z - gz * 112 < 2) return 0;
    if (!this.tillable(gx, gz)) return 0;
    return 1 + Math.floor(hash2(gx, gz, s + 141) * 6);
  },
  // can plot (gx, gz) of the fields be worked: its machines are vehicles with the physics of all of them, so no part of a
  // field slopes more than 3 in 10 (the land on a 6-cell grid from edge to edge: a tenth of the plots of a hilly land is steeper) and none of it is under water; such a plot stays a meadow. Once per plot; the sample this land was
  // asked for before is left as it was, and so is the scale of whoever asks (T.q)
  tillable(gx, gz) {
    const M = this._till || (this._till = new Map()), key = gx * 100003 + gz; let v = M.get(key); if (v !== undefined) return v;
    const sv = [this.crk, this.ed, this.f, this.lf, this.lq, this.m, this.sand, this.sea, this.wl, this.b], wl0 = WL, q0 = this.q, H = _tillH, n = 11, x0 = gx * 64 + 2 - (gz & 1) * 32, z0 = gz * 112 + 2;
    this.q = 0;   // (kept for the plot, so worked out at full detail whoever asks first: a far tile of a coarse level asks the land at its own scale)
    v = true;   // (and dry all over: a plot that runs down into a lake or the sea is no field — a machine would drive into the water)
    for (let k = 0; k < 19; k++) for (let i = 0; i < n; i++) { const h = H[k * n + i] = this.natC(x0 + Math.round(i * 6.1), z0 + Math.round(k * 109 / 18)); if (h < this.wl + 1) v = false; }
    for (let k = 0; k < 19 && v; k++) for (let i = 0; i < n; i++) { const h = H[k * n + i]; if (i && Math.abs(h - H[k * n + i - 1]) > 1.8 || k && Math.abs(h - H[(k - 1) * n + i]) > 1.8) { v = false; break; } }
    [this.crk, this.ed, this.f, this.lf, this.lq, this.m, this.sand, this.sea, this.wl, this.b] = sv; WL = wl0; this.q = q0;
    if (M.size > 8192) M.clear(); M.set(key, v); return v;
  },
  // ordinary trees, cacti, palms, mushrooms: a 30×30 grid. b — biome, palm — a palm on the beach
  smalls(x0, z0, x1, z1, out) {
    // species with sizes of their own: a tree knows how far it reaches (t.R)
    for (let gz = Math.floor((z0 - 64) / 30); gz <= Math.floor((z1 + 64) / 30); gz++) for (let gx = Math.floor((x0 - 64) / 30); gx <= Math.floor((x1 + 64) / 30); gx++) {
      const t = this.small(gx, gz); if (t && t.x + t.R >= x0 && t.x - t.R <= x1 && t.z + t.R >= z0 && t.z - t.R <= z1) out.push(t);
    }
    return out;
  },
});

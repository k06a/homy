// ---------- squares and parks: designs made of independent parts ----------
// Every town square and every park is put together from separate choices, each one a small rule with its own dice:
//   square: the flavour (piazza, market, zen, medina, green, civic, harbour, plain — by the style of the town, or st.A.sq of 36_arch.js),
//           the paving pattern (rings, rays, compass rose, waves, cobbles, checker, slabs, diamonds, star tiles, raked gravel), the centrepiece
//           (a fountain of one to three bowls, a pool of dancing jets, an eight-point star fountain, a statue in one of three poses, a rider,
//           a column, an obelisk, a bandstand, an old tree with a round bench, a finger post, a clock post, a lantern garden, an anchor,
//           an armillary sphere, a well), and the rings around it (benches facing the centre, flower beds, lamps, trees of a species that
//           suits the style, planters, flags, bollards, market stalls). 8 flavours × 10 patterns × 16 centrepieces × the rings.
//   park:   the flavour (formal, english, zen, oasis, tropic, wood — by style or st.A.park) lays out the paths and the water; the parts
//           (rose arches, a pergola under vines, a rotunda, a gazebo, a tea house, a pond with a bridge and stepping stones, parterres in
//           clipped hedges, topiary, urns, lanterns, rocks in raked gravel, water rills, flower beds, groves, picnic tables, a playground)
//           come with their own dice, so no two parks of a town are the same.
// All of it is boxes, mask cells and trees of the plan (34_settle.js): it costs nothing per frame and is the same on every device.
// What lives on it is listed in the plan and run by 79_plaza_life.js and Folk: P.jets (fountain water), P.flocks and P.perch (pigeons),
// P.loops (closed walks people stroll round), seats with sq = 1 (benches of squares and parks, where people sit and feed the birds).
const PLZ = {
  SQ: { euro: ['piazza', 'market', 'plain'], medit: ['piazza', 'medina'], nordic: ['harbour', 'market'], asian: ['zen', 'market'], adobe: ['medina'], modern: ['civic', 'green'], brick: ['civic', 'market'], rustic: ['market', 'green'], tropic: ['green', 'harbour'] },
  PK: { euro: ['formal', 'english'], medit: ['formal', 'oasis'], nordic: ['wood', 'english'], asian: ['zen'], adobe: ['oasis'], modern: ['english', 'formal'], brick: ['english', 'formal'], rustic: ['wood', 'english'], tropic: ['tropic', 'english'] },
  // colours per style: stone (dark paving, plinths), accent (light paving, tiles), metal of the statues, roofs of pavilions
  PAL: { euro: ['#7f776c', '#cbb995', '#56705f', '#a8452f'], medit: ['#b85a34', '#f4efe4', '#c9a443', '#c8693e'], nordic: ['#66625e', '#b4b0a6', '#3d4a52', '#3a3d44'],
    asian: ['#77746c', '#dcd8cc', '#3a3a40', '#31506a'], adobe: ['#2f6fb0', '#e6d4a8', '#c9a443', '#3a9a8a'], modern: ['#62666c', '#e7e8ea', '#b8bcc4', '#3d4450'],
    brick: ['#9a4a36', '#d8cfc0', '#56705f', '#4a4f5c'], rustic: ['#746e62', '#ab9f8a', '#5a4a3a', '#8a6a3a'], tropic: ['#c9a27a', '#f2e4c8', '#c9a443', '#9c9a52'] },
  PAVE: { piazza: ['rays', 'compass', 'rings', 'wave'], market: ['cobble', 'checker', 'grid', 'diag'], zen: ['zen'], medina: ['star', 'diag', 'checker'], green: ['rings', 'grid'], civic: ['grid', 'checker', 'rings', 'rays'], harbour: ['cobble', 'wave', 'diag'], plain: ['rings', 'cobble', 'checker', 'grid'] },
  MID: { piazza: [['fount', 4], ['statue', 2], ['rider', 1], ['column', 1], ['obelisk', 1], ['armil', 1]], market: [['fount', 2], ['well', 1], ['post', 1], ['clock', 1]], zen: [['zen', 3], ['gate', 1]],
    medina: [['star', 4], ['fount', 1]], green: [['band', 2], ['oak', 2], ['fount', 1]], civic: [['jets', 3], ['statue', 2], ['obelisk', 1], ['column', 1]], harbour: [['anchor', 2], ['fount', 1], ['clock', 1]], plain: [['fount', 3], ['statue', 1], ['oak', 1]] },
  // trees of squares and parks per style ('palm' — the old palm)
  TREE: { euro: ['linden', 'maple', 'oak'], medit: ['cypress', 'palm', 'linden'], nordic: ['birch', 'linden', 'spruce'], asian: ['sakura', 'bpine', 'jmaple', 'ginkgo'], adobe: ['palm', 'fig'], modern: ['ginkgo', 'linden', 'maple'], brick: ['maple', 'oak', 'linden'], rustic: ['oak', 'birch', 'apple'], tropic: ['palm', 'jtree', 'fig'] },
  FUR_OK: ['iron', 'stone', 'wood', 'modern', 'rustic'], PK_OK: ['formal', 'english', 'zen', 'oasis', 'tropic', 'wood'],   // hints of st.A that this file knows; any other value falls back to the style
  FUR: { euro: 'iron', medit: 'stone', nordic: 'wood', asian: 'wood', adobe: 'stone', modern: 'modern', brick: 'iron', rustic: 'rustic', tropic: 'wood' },
};

const Plaza = {
  // ---- the toolkit of one plan: ids, boxes, the mask, cells taken by the parts ----
  kit(X) {
    const P = X.P; if (P._pk) return P._pk;
    const { s, L, A, I } = X, S = P.S, m = P.m, ox = P.ox, oz = P.oz, GA = (X.st && X.st.A) || {}, pl = PLZ.PAL[s.style] || PLZ.PAL.euro, gp = GA.pal || {}, B = L.B;
    const cache = new Map(), id = (mt, h) => { const k = mt + h; let v = cache.get(k); if (v === undefined) cache.set(k, v = L.bid(mt, h)); return v; };
    const used = new Uint8Array(S * S), R = RNG((s.seed ^ 0x5a1a2e) >>> 0);
    // a part of a square or a park (a lamp, a bench, a bed) keeps off a road or a railway of the world that runs through the town
    //   (the plan paints its squares before the corridors of those roads are kept, see Roads.on)
    const RDW = typeof Roads !== 'undefined' && Roads.on && L.T;
    P.jets = []; P.flocks = []; P.perch = []; P.loops = []; P.pv = [];
    const K = P._pk = {
      P, s, L, A, I, R, S, ox, oz, style: s.style, kind: s.kind, snow: s.b === 1, dry: s.b === 2 || s.b === 6, fur: PLZ.FUR_OK.includes(GA.fur) ? GA.fur : PLZ.FUR[s.style] || 'iron',
      stone: id(MAT.stone, gp.stone || pl[0]), acc: id(MAT.tile, gp.accent || pl[1]), metal: id(MAT.metal, pl[2]), roof: id(MAT.roof, pl[3]), water: gp.water ? id(MAT.water, gp.water) : I.water,
      marble: id(MAT.marble, '#eeebe4'), copper: id(MAT.metal, '#5f9a8a'), wood: I.floor, dark: I.dark, gold: I.gold, white: I.white, glow: I.lit, red: id(MAT.plain, '#c03a2c'), hay: I.hay,
      hedge: id(MAT.leaves, '#2f6b3a'), hedge2: id(MAT.leaves, '#3f7f3c'), vine: id(MAT.leaves, '#4f9a3c'), soil: I.soil, bark: B.bark, fl: B.flower, rose: [id(MAT.petal, '#e43b5a'), id(MAT.petal, '#f7a8c8'), id(MAT.petal, '#ffffff')],
      gravel: id(MAT.sand, '#dcd5c2'), gravel2: id(MAT.sand, '#c4bca6'), sand: id(MAT.sand, '#e6d6a8'), dirt: I.path, plaza: I.plaza, rock: id(MAT.stone, '#8a8680'), rock2: id(MAT.stone, '#6f6c68'),
      id,
      mi(x, z) { x = Math.round(x) - ox; z = Math.round(z) - oz; return x < 0 || z < 0 || x >= S || z >= S ? -1 : z * S + x; },
      mv(x, z) { const q = this.mi(x, z); return q < 0 ? -1 : m[q]; },
      // every cell within r of (x, z) is one of the surfaces vs and is not taken by another part
      ok(x, z, r, vs) { if (RDW && Roads.on(L.T, x + .5, z + .5, r + 1)) return false; const n = Math.ceil(r); for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) { if (dx * dx + dz * dz > r * r + .5) continue; const q = this.mi(x + dx, z + dz); if (q < 0 || used[q] || !vs.includes(m[q])) return false; } return true; },
      take(x, z, r) { const n = Math.ceil(r); for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) { if (dx * dx + dz * dz > r * r + .5) continue; const q = this.mi(x + dx, z + dz); if (q >= 0) used[q] = 1; } },
      paint(x, z, r, v, only) { const n = Math.ceil(r); for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) { if (dx * dx + dz * dz > r * r + .3) continue; const q = this.mi(x + dx, z + dz); if (q >= 0 && (!only || only.includes(m[q]))) m[q] = v; } },
      seg(ax, az, bx, bz, r, v, only) { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / .7)); for (let i = 0; i <= n; i++) this.paint(ax + (bx - ax) * i / n, az + (bz - az) * i / n, r, v, only); },
      box(x0, y0, z0, x1, y1, z1, b, lod) { A.box(Math.round(x0), y0, Math.round(z0), Math.round(x1), y1, Math.round(z1), b, lod); },
      // a filled disc of boxes (one per row), or a ring between radii r2 and r
      disc(x, z, r, y0, y1, b, lod) { x = Math.round(x); z = Math.round(z); for (let dz = -Math.floor(r); dz <= r; dz++) { const h = Math.floor(Math.sqrt(Math.max(0, r * r - dz * dz))); this.box(x - h, y0, z + dz, x + h, y1, z + dz, b, lod); } },
      ring(x, z, r, r2, y0, y1, b, lod) {
        x = Math.round(x); z = Math.round(z);
        for (let dz = -Math.floor(r); dz <= r; dz++) { const h = Math.floor(Math.sqrt(Math.max(0, r * r - dz * dz))), q = r2 * r2 - dz * dz, hi = q >= 0 ? Math.floor(Math.sqrt(q)) : -1; if (hi < 0) { this.box(x - h, y0, z + dz, x + h, y1, z + dz, b, lod); continue; } if (h > hi) { this.box(x - h, y0, z + dz, x - hi - 1, y1, z + dz, b, lod); this.box(x + hi + 1, y0, z + dz, x + h, y1, z + dz, b, lod); } }
      },
      // a tree of the town's kind (a species of 33_species.js, or the old palm); snow and dry land swap the species for their own
      tree(x, z, sp, H) {
        if (this.snow) sp = sp === 'birch' || sp === 'spruce' ? sp : R() < .5 ? 'spruce' : 'birch'; else if (this.dry && sp !== 'palm' && sp !== 'cypress') sp = R() < .5 ? 'acacia' : 'palm';
        x = Math.round(x); z = Math.round(z);
        const S0 = typeof SP !== 'undefined' && SP[sp], t = { x, z, y: s.y, H: S0 ? clamp(H, S0.H[0], Math.min(S0.H[1], 64)) : clamp(H, 14, 34), k: 0, seed: (s.seed ^ Math.imul(x + 7, 83492791) ^ Math.imul(z + 3, 19349663)) | 0, b: s.b, palm: sp === 'palm' ? 1 : 0 };
        if (S0) { t.sp = sp; t.lot = 1; t.rr = Math.ceil(Sp.reach(sp, t.H)); }
        P.trees.push(t); this.take(x, z, 1.5); return t;
      },
      tsp() { return R.pick(PLZ.TREE[s.style] || PLZ.TREE.euro); },
      // a bench whose two places count as a square's or a park's (people come there to sit, chat and feed the birds)
      bench(x, z, hz, sg) { x = Math.round(x); z = Math.round(z); A.bench(x, z, hz, sg); const n = P.seats.length; if (n >= 2) P.seats[n - 1].sq = P.seats[n - 2].sq = 1; this.take(x, z, 3); P.perch.push([x + (hz ? 2 : sg), 4, z + (hz ? sg : 2)]); },
      lamp(x, z) { x = Math.round(x); z = Math.round(z); A.lamp(x, z); this.take(x, z, 1); const h = s.style === 'asian' ? 8 : s.style === 'modern' || s.style === 'brick' ? 24 : 19; P.perch.push([x, h, z]); },
      // a round flower bed: rows of one colour each (a striped bed costs one box per row)
      bed(x, z, r, k) { x = Math.round(x); z = Math.round(z); this.disc(x, z, r, 0, 0, this.soil); for (let dz = -Math.floor(r - .5); dz <= r - .5; dz++) { const h = Math.floor(Math.sqrt(Math.max(0, (r - .5) * (r - .5) - dz * dz))); this.box(x - h, 1, z + dz, x + h, 1, z + dz, this.fl[(k + Math.abs(dz)) % this.fl.length]); } this.box(x, 1, z, x, 2, z, this.hedge2); this.take(x, z, r + .5); },
      // a closed walk: points (x, z) every few cells, with the distance along it
      loop(pts, sq) { const n = pts.length >> 1, p = new Float32Array(n * 2 + 2), Ls = new Float32Array(n + 1); p.set(pts); p[n * 2] = pts[0]; p[n * 2 + 1] = pts[1]; for (let i = 1; i <= n; i++) Ls[i] = Ls[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]); const lp = { p, L: Ls, len: Ls[n], sq: sq ? 1 : 0 }; P.loops.push(lp); return lp; },
      circle(x, z, r, sq) { const n = Math.max(12, Math.round(TAU * r / 3)), a = []; for (let i = 0; i < n; i++) a.push(x + Math.cos(i / n * TAU) * r, z + Math.sin(i / n * TAU) * r); return this.loop(a, sq); },
      jet(o) { P.jets.push(o); },
    };
    return K;
  },

  // ---- the paving of squares and of tiled or gravel walks: a pattern is a pure function of the cell (Settle.draw asks for each surface cell) ----
  pave(P, x, z, v) {
    for (const g of P.pv) {
      if (x < g.x0 || x > g.x1 || z < g.z0 || z > g.z1 || !(g.on >> v & 1)) continue;
      const dx = x - g.x + .5, dz = z - g.z + .5, d = Math.hypot(dx, dz), sc = g.sc, md = (a, b) => ((a % b) + b) % b;
      switch (g.pat) {
        case 'flat': return g.b;
        case 'rings': return md(d, sc) < 1 ? g.d : ((d / sc) | 0) & 1 ? g.a : g.b;
        case 'rays': { if (d < g.r0) return md(d, 3) < 1 ? g.d : g.a; if (d < g.r0 + 1) return g.d; const k = Math.floor((Math.atan2(dz, dx) + Math.PI) / TAU * g.n + .5); return k & 1 ? g.a : g.b; }
        case 'compass': {
          const th = Math.atan2(dz, dx), R0 = g.r0, rr = R0 * Math.max(.22 + .78 * Math.pow(Math.abs(Math.cos(2 * th)), 9), .22 + .5 * Math.pow(Math.abs(Math.sin(2 * th)), 9));
          if (d <= rr) return Math.floor(th * 8 / Math.PI + 16) & 1 ? g.a : g.d;
          if (Math.abs(d - R0 - 1.5) < .7) return g.d; return md(d, sc) < 1 && d > R0 + 3 ? g.a : g.b;
        }
        case 'wave': return Math.floor((dz + 2.6 * Math.sin(dx / 3.6)) / sc) & 1 ? g.d : g.b;
        case 'cobble': { const h = hash2(x, z, 77); return h < .14 ? g.d : h < .42 ? g.a : g.b; }
        case 'checker': return (Math.floor(dx / sc) + Math.floor(dz / sc)) & 1 ? g.a : g.b;
        case 'grid': { if (md(dx, sc) < 1 || md(dz, sc) < 1) return g.d; return (Math.floor(dx / sc) * 7 + Math.floor(dz / sc) * 3) % 5 === 0 ? g.a : g.b; }
        case 'diag': return (Math.floor((dx + dz) / sc) + Math.floor((dx - dz) / sc)) & 1 ? g.a : g.b;
        case 'star': { const u = Math.abs(md(dx, sc) - sc / 2), w = Math.abs(md(dz, sc) - sc / 2), q = sc * .27; if (Math.max(u, w) <= q || u + w <= q * 1.42) return g.a; return Math.abs(u + w - sc * .5) < .6 ? g.d : g.b; }
        case 'zen': {   // raked gravel: rings round the rocks, straight furrows elsewhere
          let dd = 1e9; for (const r of g.st) dd = Math.min(dd, Math.hypot(x + .5 - r[0], z + .5 - r[1]) - r[2]);
          if (dd < 7) return md(dd, 2) < 1 ? g.a : g.b; return md(dz, 2) < 1 ? g.a : g.b;
        }
      }
    }
    return 0;
  },
  // the surface pattern of a region (world bounds), on the mask values in `on`
  region(K, o) { K.P.pv.push(Object.assign({ sc: 4, n: 16, r0: 6, b: K.plaza, a: K.acc, d: K.stone, st: [] }, o)); },

  // ---- the main square ----
  square(X, pl, kind) {
    const K = this.kit(X), P = K.P, R = K.R, s = K.s, GA = (X.st && X.st.A) || {}, PLA = SM.PLAZA;
    let x = P.ox + pl[0], z = P.oz + pl[1];
    if (kind) [x, z] = this.heart(K, x, z, PLA);
    // how much square there is: the largest disc, and the rectangle along the axes (a grid town gives a whole block)
    const all = (r) => { for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; if (K.mv(x + Math.cos(a) * r, z + Math.sin(a) * r) !== (kind ? PLA : SM.PATH)) return false; } return true; };
    let rp = 4; while (rp < 70 && all(rp + 1)) rp++;
    const ext = (dx, dz) => { let k = 0; while (k < 90 && K.mv(x + dx * (k + 1), z + dz * (k + 1)) === (kind ? PLA : SM.PATH)) k++; return k; };
    const hx = Math.min(ext(1, 0), ext(-1, 0)), hz = Math.min(ext(0, 1), ext(0, -1)), rect = Math.min(hx, hz) > rp + 6;
    if (kind === 0) {   // P.mid: where the centrepiece stands (none where the streets leave it no room: the court at the gate of an estate stays clear)
      if (K.L.T) { const q = this.aside(K, x, z); if (!q) return; [x, z] = q; }
      P.mid = [x, z]; return this.village(K, x, z, rp);
    }
    if (K.mv(x, z) === SM.PARK) {   // the middle block of a grid town left as a lawn: it becomes a park of the town's kind
      const e = (dx, dz) => { let k = 0; while (k < 90 && K.mv(x + dx * (k + 1), z + dz * (k + 1)) === SM.PARK) k++; return k; }, a = e(-1, 0), b = e(1, 0), c = e(0, -1), d = e(0, 1);
      if (a + b > 30 && c + d > 30) return this.park(X, x - a - P.ox, z - c - P.oz, a + b + 1, c + d + 1, 1);
    }
    let fl;
    if (PLZ.PAVE[GA.sq]) fl = GA.sq;
    else if (K.L && K.L.T && (K.L.T.gw | 0) >= 123) {
      let wetEdge = !!(s.wv && s.wv.shore);
      if (!wetEdge) {
        const T0 = K.L.T, probeR = s.R + 36;
        for (let i = 0; i < 8 && !wetEdge; i++) {
          const a = i * TAU / 8;
          if (T0.nat(s.x + Math.cos(a) * probeR, s.z + Math.sin(a) * probeR) < WL - .5) wetEdge = true;
        }
      }
      const base = (PLZ.SQ[s.style] || ['plain']).filter(q => wetEdge || q !== 'harbour');
      if (!base.length) base.push('market');
      if (wetEdge && !base.includes('harbour') && s.style !== 'asian' && s.style !== 'adobe') base.unshift('harbour');
      if (s.y > WL + 95 && base.length > 1 && base.includes('market')) fl = R() < .65 ? 'market' : R.pick(base);
      else fl = R.pick(base);
    } else fl = R.pick(PLZ.SQ[s.style] || ['plain']);
    P.sqf = fl;
    // the paving
    const pat = R.pick(PLZ.PAVE[fl] || PLZ.PAVE.plain), ex = Math.max(hx, hz, rp) + 3, zen = pat === 'zen';
    this.region(K, { x, z, x0: x - ex, x1: x + ex, z0: z - ex, z1: z + ex, on: 1 << PLA, pat, sc: pat === 'star' ? R.int(6, 8) : pat === 'rings' ? R.int(3, 5) : pat === 'grid' ? R.int(4, 6) : R.int(3, 4), n: R.pick([8, 12, 16, 24]), r0: R.int(5, 8),
      b: zen ? K.gravel : K.plaza, a: zen ? K.gravel2 : K.acc, d: K.stone, st: zen ? [[x, z, 6]] : [] });
    // the centrepiece and the ring of air around it, where people walk round
    let mid = 'fount'; { const L = PLZ.MID[fl] || PLZ.MID.plain; let t = R() * L.reduce((a, b) => a + b[1], 0); for (const q of L) { t -= q[1]; if (t < 0) { mid = q[0]; break; } } }
    if (mid === 'gate' && s.style !== 'asian') mid = 'zen';
    const r0 = this.mid(K, x, z, mid, Math.min(rp, 30));
    K.take(x, z, r0 + 5);
    const rl = r0 + 3; if (rp > rl + 2) K.circle(x, z, rl, 1);
    // benches facing the centre: four, or four pairs
    const rb = Math.min(r0 + 8, rp - 3), pairs = rp > rb + 10 && R() < .6;   // a small square brings them in closer
    if (rb >= r0 + 4) for (let i = 0; i < 4; i++) {
      const hzb = !(i & 1), sg = i < 2 ? -1 : 1, bx = x + (hzb ? 0 : sg * rb), bz = z + (hzb ? sg * rb : 0);
      for (const o of pairs ? [-3.5, 3.5] : [0]) { const qx = bx + (hzb ? o : 0), qz = bz + (hzb ? 0 : o); if (K.ok(qx, qz, 2.5, [PLA])) K.bench(qx, qz, hzb, sg); }
    }
    // beds and lamps on the diagonals, trees (or planters, or stalls) further out
    const ring = R.pick(fl === 'zen' ? ['lantern'] : fl === 'market' ? ['stall', 'stall', 'tree'] : fl === 'civic' ? ['tree', 'planter', 'flag'] : fl === 'harbour' ? ['bollard', 'tree'] : fl === 'medina' ? ['palm', 'planter'] : ['tree', 'tree', 'bed']);
    const dg = rb * .72;
    for (let i = 0; i < 4; i++) {
      const a = (i + .5) * Math.PI / 2, qx = x + Math.cos(a) * dg, qz = z + Math.sin(a) * dg;
      if (fl === 'zen') { if (K.ok(qx, qz, 2, [PLA])) this.lantern(K, qx, qz); continue; }
      if (!K.snow && R() < .8 && K.ok(qx, qz, 3.5, [PLA])) K.bed(qx, qz, R.pick([2.5, 3, 3.5]), i + R.int(0, 5));
      const lx = x + Math.cos(a) * (dg + 5.5), lz = z + Math.sin(a) * (dg + 5.5); if (K.ok(lx, lz, 1, [PLA])) K.lamp(lx, lz);
    }
    const rt = rb + 8, sp = K.tsp(), nT = rt > 26 ? 12 : 8;
    if (rp >= rt + 3) for (let i = 0; i < nT; i++) {
      const a = (i + (nT === 8 ? .25 : .5)) / nT * TAU, qx = x + Math.cos(a) * rt, qz = z + Math.sin(a) * rt;
      if (ring === 'tree' || ring === 'palm') { if (K.ok(qx, qz, 2, [PLA])) { const t = K.tree(qx, qz, ring === 'palm' ? 'palm' : sp, R.int(32, 46)); K.box(t.x - 1, -1, t.z - 1, t.x + 1, -1, t.z + 1, K.dark); } }
      else if (ring === 'planter' && i % 2 === 0) { if (K.ok(qx, qz, 2, [PLA])) this.planter(K, qx, qz); }
      else if (ring === 'flag' && i < 3) { const b = -Math.PI / 2 + (i - 1) * .32, fx = x + Math.cos(b) * rt, fz = z + Math.sin(b) * rt; if (K.ok(fx, fz, 1, [PLA])) this.flag(K, fx, fz, i); }
      else if (ring === 'bollard') { for (let k = 0; k < 3; k++) { const c = a + (k - 1) * .12, bx = x + Math.cos(c) * (rp - 2), bz = z + Math.sin(c) * (rp - 2); if (K.ok(bx, bz, .5, [PLA])) { K.box(bx, 0, bz, bx, 1, bz, K.dark); K.take(bx, bz, 1); } } }
      else if (ring === 'stall' && i % 2 === 0) { if (K.ok(qx, qz, 4.5, [PLA])) this.stall(K, qx, qz); }
      else if (ring === 'lantern' && i % 2 === 0) { if (K.ok(qx, qz, 2, [PLA])) this.lantern(K, qx, qz); }
    }
    // a whole block of square: trees and benches in its corners too
    if (rect) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const qx = x + sx * (hx - 7), qz = z + sz * (hz - 7); if (Math.hypot(qx - x, qz - z) < rt + 6) continue;
      if (K.ok(qx, qz, 2, [PLA])) { const t = K.tree(qx, qz, sp, R.int(34, 48)); K.box(t.x - 1, -1, t.z - 1, t.x + 1, -1, t.z + 1, K.dark); }
      const bx = qx - sx * 5, bz = qz; if (K.ok(bx, bz, 2.5, [PLA])) K.bench(bx, bz, false, sx);
    }
    P.flocks.push({ x, z, r: Math.min(rp - 2, rb + 3), n: kind === 2 ? 14 : 9, sq: 1 });
  },
  // the heart of the square: the paved cell farthest from anything else within 60 cells of the point the town gave (a street may cross
  // the square, or the point may be a crossing); the point itself while it is nearly as roomy. Chamfer distance, two passes.
  heart(K, x0, z0, v) {
    const N = 121, H = 60, D = new Float32Array(N * N);
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) D[k * N + i] = K.mv(x0 - H + i, z0 - H + k) === v ? 1e9 : 0;
    const f = (q, o, w) => { if (D[o] + w < D[q]) D[q] = D[o] + w; };
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const q = k * N + i; if (!D[q]) continue; if (i) f(q, q - 1, 1); if (k) { f(q, q - N, 1); if (i) f(q, q - N - 1, 1.41); if (i < N - 1) f(q, q - N + 1, 1.41); } }
    for (let k = N - 1; k >= 0; k--) for (let i = N - 1; i >= 0; i--) { const q = k * N + i; if (!D[q]) continue; if (i < N - 1) f(q, q + 1, 1); if (k < N - 1) { f(q, q + N, 1); if (i < N - 1) f(q, q + N + 1, 1.41); if (i) f(q, q + N - 1, 1.41); } }
    let b = H * N + H, bv = -1;
    for (let q = 0; q < N * N; q++) { const i = q % N, k = (q / N) | 0, sc = Math.min(D[q], 40) - Math.hypot(i - H, k - H) * .08; if (sc > bv) { bv = sc; b = q; } }
    return D[H * N + H] >= Math.min(D[b], 40) * .8 ? [x0, z0] : [x0 - H + b % N, z0 - H + ((b / N) | 0)];
  },
  // (34_vill.js) where the centrepiece of a village stands: the free spot nearest the middle (x, z) that lies
  // VIL_OFF cells and more from the middle line of every street a car takes, on the ground of the village (a path or bare ground: the
  // corner of the crossing); the ground round it becomes a path. null when there is no such spot within 150 cells
  aside(K, x, z) {
    const P = K.P, PA = SM.PATH, V = typeof Vill !== 'undefined' && K.s.vg, sg = (P.sg || []).map(g => [g[0] + P.ox, g[1] + P.oz, g[2] + P.ox, g[3] + P.oz, g[4]]);
    const G = (typeof Urban !== 'undefined' ? Urban.ave(P, sg) : sg).filter(g => g[4] >= NAVI_CARW);   // the pieces the car net is made of (Navi.tg): the streets, the avenue from home and its roundabout
    const off = (px, pz) => { let d = 1e9; for (const g of G) { const ax = g[0], az = g[1], ux = g[2] - g[0], uz = g[3] - g[1], t = clamp(((px - ax) * ux + (pz - az) * uz) / (ux * ux + uz * uz || 1), 0, 1); d = Math.min(d, Math.hypot(px - ax - ux * t, pz - az - uz * t) - Math.max(0, g[4] - 14)); } return d; };   // (a street broader than a village lane: as far from its edge)
    const by = (px, pz) => { for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; if (K.mv(px + Math.cos(a) * 11, pz + Math.sin(a) * 11) === PA) return true; } return false; };   // beside a way: its ground joins a street or a path (never a patch shut inside the village)
    const a0 = K.R() * TAU;
    for (let r = 0; r <= 150; r += 6) for (let i = 0, n = r ? Math.max(8, Math.round(TAU * r / 12)) : 1; i < n; i++) {
      const px = Math.round(x + Math.cos(a0 + i / n * TAU) * r), pz = Math.round(z + Math.sin(a0 + i / n * TAU) * r);
      if (off(px, pz) < VIL_OFF || !K.ok(px, pz, 12, [PA, 0]) || V && Vill.d(V, px, pz) > -12 || !by(px, pz)) continue;
      K.paint(px, pz, 12, PA, [0]); return [px, pz];
    }
    return null;
  },
  village(K, x, z, rp) {
    const R = K.R, PA = SM.PATH, vm = K.s.ve && VERN_BY[K.s.ve].mid, what = R.pick(vm || ['well', 'oak', 'post', 'well']);
    const r0 = this.mid(K, x, z, what, rp); K.take(x, z, r0 + 3);
    for (let i = 0; i < 4; i++) { const a = (i + .5) * Math.PI / 2, qx = x + Math.cos(a) * (r0 + 6), qz = z + Math.sin(a) * (r0 + 6); if (!K.snow && K.ok(qx, qz, 2.5, [PA])) K.bed(qx, qz, 2, i * 2); }
    for (let i = 0; i < 2; i++) { const sg = i ? 1 : -1, bz = z + sg * (r0 + 5); if (K.ok(x, bz, 2.5, [PA])) K.bench(x, bz, true, sg); }
  },

  // ---- centrepieces: each returns the radius it stands on ----
  mid(K, x, z, what, rp) {
    const R = K.R; x = Math.round(x); z = Math.round(z); if (Vern.MID[what]) return Vern.MID[what](K, x, z);
    switch (what) {
      case 'fount': { const r = clamp(rp >> 2, 5, 8); return this.fountain(K, x, z, r, r >= 7 ? R.int(2, 3) : R.int(1, 2)); }
      case 'star': return this.star(K, x, z, clamp(rp >> 2, 6, 8));
      case 'jets': return this.jets(K, x, z, clamp(Math.round(rp * .35), 7, 12));
      case 'statue': return this.statue(K, x, z, R.int(0, 3), R.int(0, 1));
      case 'rider': return this.rider(K, x, z, R.int(0, 3));
      case 'column': return this.column(K, x, z);
      case 'obelisk': return this.obelisk(K, x, z);
      case 'armil': return this.armil(K, x, z);
      case 'band': return this.rotunda(K, x, z, clamp(rp >> 2, 6, 8), 'band');
      case 'oak': { const t = K.tree(x, z, K.snow ? 'spruce' : K.style === 'asian' ? 'ginkgo' : K.style === 'tropic' || K.dry ? 'fig' : 'oak', R.int(44, 60)); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, bx = Math.round(x + Math.cos(a) * 4), bz = Math.round(z + Math.sin(a) * 4); K.box(bx, 0, bz, bx, 1, bz, K.wood); K.P.seats.push({ x: x + Math.cos(a) * 4.6 + .5, z: z + Math.sin(a) * 4.6 + .5, yaw: Math.atan2(Math.cos(a), Math.sin(a)), sq: 1 }); } K.ring(x, z, 5, 3, 1, 1, K.wood); K.P.perch.push([x + 5, 2, z]); return 6; }
      case 'well': { const st = K.stone; K.ring(x, z, 3, 1.5, 0, 2, st); K.disc(x, z, 1.5, 0, 0, K.water); K.box(x - 3, 3, z, x - 3, 8, z, K.wood); K.box(x + 3, 3, z, x + 3, 8, z, K.wood); K.box(x - 4, 9, z - 2, x + 4, 9, z + 2, K.roof); K.box(x - 3, 10, z - 1, x + 3, 10, z + 1, K.roof); K.box(x - 2, 7, z, x + 2, 7, z, K.wood); K.P.perch.push([x, 11, z]); return 4; }
      // a finger post: the way to the four sides of the land
      case 'post': { K.box(x - 3, 0, z - 3, x + 3, 0, z + 3, K.stone, 1); K.box(x - 2, 1, z - 2, x + 2, 1, z + 2, K.stone, 1); K.box(x, 2, z, x, 15, z, K.wood, 1);
        K.box(x - 5, 13, z, x - 1, 14, z, K.white); K.box(x + 1, 11, z, x + 6, 12, z, K.white); K.box(x, 9, z + 1, x, 10, z + 5, K.white); K.box(x, 7, z - 4, x, 8, z - 1, K.white); K.P.perch.push([x, 16, z]); return 4; } 
      case 'clock': { K.box(x - 1, 0, z - 1, x + 1, 1, z + 1, K.stone, 1); K.box(x, 2, z, x, 15, z, K.dark, 1); K.box(x - 1, 16, z - 1, x + 1, 18, z + 1, K.white, 1); K.box(x - 1, 17, z - 2, x + 1, 17, z + 2, K.dark); K.box(x - 2, 17, z - 1, x + 2, 17, z + 1, K.dark); K.box(x - 2, 19, z - 2, x + 2, 19, z + 2, K.dark); K.box(x, 20, z, x, 21, z, K.gold); K.P.perch.push([x, 20, z]); return 3; }
      case 'zen': return this.zenGarden(K, x, z, Math.min(rp - 4, 12));
      case 'gate': { for (const d of [-7, 7]) for (const e of [-1, 2]) K.box(x + d, 0, z + e, x + d, 14, z + e, K.wood, 1); K.box(x - 9, 14, z, x + 9, 15, z + 1, K.wood, 1);
        for (let i = 0; i < 4; i++) K.box(x - 11 + (i > 2 ? 1 : 0), 16 + i, z - 3 + i, x + 11 - (i > 2 ? 1 : 0), 16 + i, z + 4 - i, K.dark); K.P.perch.push([x - 10, 20, z], [x + 10, 20, z]); return 3; }   // a gate under a roof of its own
      case 'anchor': return this.anchor(K, x, z);
    }
    return this.fountain(K, x, z, 5, 1);
  },
  // a fountain: a round basin and 1–3 bowls on a pedestal; water rises from the top, spills from the bowls into the basin
  fountain(K, x, z, r, tiers) {
    const st = K.R() < .5 ? K.stone : K.marble, P = K.P;
    K.ring(x, z, r, r - 1.2, 0, 2, st, 1); K.disc(x, z, r - 1.2, 0, 1, K.water);
    let y = 2, rb = Math.max(2.2, r * .5);
    for (let k = 0; k < tiers; k++) {
      const h = k ? 3 : 4; K.box(x - 1, y - 1, z - 1, x + 1, y + h - 1, z + 1, st); y += h;   // the pedestal
      K.disc(x, z, rb, y, y, st); K.ring(x, z, rb, rb - 1, y + 1, y + 1, st); K.disc(x, z, rb - 1, y + 1, y + 1, K.water);
      K.jet({ k: 'rim', x: x + .5, y: y + 1.6, z: z + .5, r: rb + .4, yw: 1.8, n: 10 + rb * 4 });
      y += 2; rb = Math.max(1.5, rb * .58);
    }
    K.box(x, y - 1, z, x, y, z, st); K.jet({ k: 'up', x: x + .5, y: y + 1, z: z + .5, h: 3 + tiers * 1.5 + (r > 6 ? 2 : 0), yw: tiers ? y - .3 : 1.8, sp: .9, n: 28 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; P.perch.push([x + Math.cos(a) * (r - .4), 3, z + Math.sin(a) * (r - .4)]); }
    return r;
  },
  // an eight-point star basin with blue and white tiles and four spouts arching out of a middle bowl
  star(K, x, z, r) {
    const P = K.P, tile = K.id(MAT.tile, '#2f6fb0'), tile2 = K.id(MAT.tile, '#f2efe6');
    const inn = (dx, dz, q) => { const a = Math.abs(dx), b = Math.abs(dz); return Math.max(a, b) <= q || a + b <= q * 1.42; };
    for (let dz = -r - 1; dz <= r + 1; dz++) {   // row by row, in runs: the water inside, the tiled rim round it
      let run = -1, k0 = 0; const cls = dx => dx > r + 1 ? -1 : inn(dx, dz, r - 1.3) ? 2 : inn(dx, dz, r) ? 1 : 0;
      for (let dx = -r - 1; dx <= r + 2; dx++) { const c = cls(dx); if (c !== run) { if (run === 2) K.box(x + k0, 0, z + dz, x + dx - 1, 1, z + dz, K.water); else if (run === 1) { K.box(x + k0, 0, z + dz, x + dx - 1, 1, z + dz, tile); K.box(x + k0, 2, z + dz, x + dx - 1, 2, z + dz, tile2); } run = c; k0 = dx; } }
    }
    K.box(x - 1, 2, z - 1, x + 1, 4, z + 1, tile2); K.disc(x, z, 2.2, 5, 5, tile); K.box(x - 1, 6, z - 1, x + 1, 6, z + 1, K.water);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; K.jet({ k: 'arc', x: x + .5 + Math.cos(a) * .8, y: 6.5, z: z + .5 + Math.sin(a) * .8, ux: Math.cos(a), uz: Math.sin(a), v: 3.2 + r * .3, vy: 7, yw: 1.8, n: 16 }); }
    K.jet({ k: 'up', x: x + .5, y: 7, z: z + .5, h: 4, yw: 6.8, sp: .5, n: 14 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; P.perch.push([x + Math.round(Math.cos(a) * (r - .4)), 3, z + Math.round(Math.sin(a) * (r - .4))]); }
    return r + 1;
  },
  // a long low pool with rows of jets that rise and fall in turn
  jets(K, x, z, r) {
    const hx = r, hz = Math.max(4, r >> 1), st = K.stone;
    K.box(x - hx, 0, z - hz, x + hx, 0, z + hz, st, 1); K.box(x - hx + 1, 0, z - hz + 1, x + hx - 1, 0, z + hz - 1, K.water);
    let i = 0; for (let dx = -hx + 3; dx <= hx - 3; dx += 3) for (const dz of hz > 5 ? [-2, 2] : [0]) K.jet({ k: 'up', x: x + dx + .5, y: .8, z: z + dz + .5, h: 5, yw: .6, sp: .25, n: 9, ph: (i++) * .7, dance: 1 });
    for (const d of [-hx, hx]) K.P.perch.push([x + d, 1, z]);
    return Math.max(hx, hz) + 1;
  },
  // a plinth with a cornice, and on it a figure (heroic size), facing dir: 0 +z, 1 +x, 2 −z, 3 −x
  plinth(K, x, z, hw, hd, h, dir) { const st = K.stone, w = dir & 1 ? hd : hw, d = dir & 1 ? hw : hd; K.box(x - w - 1, 0, z - d - 1, x + w + 1, 0, z + d + 1, st, 1); K.box(x - w, 1, z - d, x + w, h - 1, z + d, K.R() < .5 ? K.marble : st, 1); K.box(x - w - 1, h, z - d - 1, x + w + 1, h, z + d + 1, st, 1); },
  fig(K, x, z, dir) { return (u0, y0, v0, u1, y1, v1, b) => { const T = (u, v) => dir === 0 ? [x + v, z + u] : dir === 1 ? [x + u, z - v] : dir === 2 ? [x - v, z - u] : [x - u, z + v]; const a = T(u0, v0), c = T(u1, v1); K.box(a[0], y0, a[1], c[0], y1, c[1], b, 1); }; },
  statue(K, x, z, dir, pose) {
    const mt = K.R() < .4 ? K.marble : K.metal, y = 6; this.plinth(K, x, z, 2, 2, y - 1, dir); const f = this.fig(K, x, z, dir);
    f(0, y, -2, 1, y + 5, -1, mt); f(0, y, 1, 1, y + 5, 2, mt);                // legs
    f(-1, y + 6, -2, 1, y + 10, 2, mt); f(-1, y + 11, -1, 1, y + 13, 1, mt);  // body, head
    if (pose === 0) { f(0, y + 9, 3, 0, y + 16, 3, mt); f(0, y + 6, -3, 0, y + 10, -3, mt); }                                       // the right hand raised high
    else { f(0, y + 6, 3, 0, y + 10, 3, mt); f(1, y + 0, 3, 1, y + 15, 3, K.dark); f(1, y + 9, -3, 3, y + 9, -3, mt); f(3, y + 9, -3, 3, y + 11, -2, K.gold); }   // a staff, and a book held out
    K.P.perch.push([x, y + 14, z]); return 4;
  },
  rider(K, x, z, dir) {
    const mt = K.metal, y = 5; this.plinth(K, x, z, 3, 6, y - 1, dir); const f = this.fig(K, x, z, dir);
    for (const u of [-4, 3]) for (const v of [-1, 1]) f(u, y, v, u, y + 4, v, mt);   // the horse: legs, body, neck, head, tail
    f(-5, y + 5, -1, 4, y + 8, 1, mt); f(4, y + 8, -1, 5, y + 11, 1, mt); f(5, y + 10, -1, 7, y + 12, 1, mt); f(-6, y + 4, 0, -6, y + 7, 0, mt);
    f(-1, y + 7, -2, 0, y + 10, -2, mt); f(-1, y + 7, 2, 0, y + 10, 2, mt);             // the rider: legs down the sides, body, head, a raised sword
    f(-1, y + 9, -1, 0, y + 13, 1, mt); f(-1, y + 14, -1, 0, y + 15, 0, mt); f(0, y + 12, 2, 0, y + 19, 2, K.metal);
    K.P.perch.push([x, y + 16, z]); return 7;
  },
  column(K, x, z) {
    const st = K.R() < .5 ? K.marble : K.stone, H = K.R.int(26, 34);
    K.box(x - 4, 0, z - 4, x + 4, 0, z + 4, K.stone, 1); K.box(x - 3, 1, z - 3, x + 3, 1, z + 3, K.stone, 1); K.box(x - 2, 2, z - 2, x + 2, 4, z + 2, st, 1);
    K.box(x - 1, 5, z, x + 1, H, z, st, 1); K.box(x, 5, z - 1, x, H, z + 1, st, 1);   // a fluted shaft
    K.box(x - 2, H + 1, z - 2, x + 2, H + 1, z + 2, st, 1); K.box(x - 1, H + 2, z - 1, x + 1, H + 2, z + 1, st, 1);
    if (K.R() < .5) { K.box(x - 1, H + 3, z - 1, x + 1, H + 5, z + 1, K.gold, 1); K.box(x, H + 6, z, x, H + 7, z, K.gold); } else { K.box(x - 1, H + 3, z, x + 1, H + 6, z, K.metal, 1); K.box(x, H + 7, z, x, H + 8, z, K.metal); K.box(x + 2, H + 6, z, x + 2, H + 9, z, K.metal); K.box(x + 2, H + 10, z, x + 2, H + 10, z, K.gold); }   // a gilt ball, or one who holds up a light
    K.P.perch.push([x + 2, H + 2, z], [x - 2, H + 2, z]); return 5;
  },
  obelisk(K, x, z) {
    const st = K.R() < .5 ? K.stone : K.id(MAT.stone, '#c8b48a'), H = K.R.int(22, 30);
    K.box(x - 4, 0, z - 4, x + 4, 1, z + 4, K.stone, 1); K.box(x - 3, 2, z - 3, x + 3, 4, z + 3, st, 1);
    K.box(x - 1, 5, z - 1, x + 1, H, z + 1, st, 1); K.box(x, H + 1, z, x, H + 3, z, K.gold, 1);
    K.P.perch.push([x + 3, 5, z], [x - 3, 5, z]); return 5;
  },
  armil(K, x, z) {   // an armillary sphere: two rings of gilt metal on a pedestal
    const g = K.gold; K.disc(x, z, 3, 0, 0, K.stone, 1); K.box(x - 1, 1, z - 1, x + 1, 5, z + 1, K.stone, 1);
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, c = Math.round(Math.cos(a) * 4), sy = Math.round(11 + Math.sin(a) * 4); K.box(x + c, sy, z, x + c, sy, z, g); K.box(x, sy, z + c, x, sy, z + c, g); }
    K.box(x, 6, z, x, 16, z, K.dark); K.P.perch.push([x, 16, z]); return 5;
  },
  anchor(K, x, z) {
    const mt = K.dark; K.box(x - 3, 0, z - 2, x + 3, 2, z + 2, K.stone, 1);
    K.box(x, 3, z, x, 14, z, mt, 1); K.box(x - 3, 13, z, x + 3, 13, z, mt); K.box(x - 1, 15, z, x + 1, 15, z, mt); K.box(x - 1, 16, z, x - 1, 16, z, mt); K.box(x + 1, 16, z, x + 1, 16, z, mt);
    for (const sg of [-1, 1]) { K.box(x + sg, 3, z, x + sg * 2, 3, z, mt); K.box(x + sg * 3, 4, z, x + sg * 3, 4, z, mt); K.box(x + sg * 4, 5, z, x + sg * 4, 6, z, mt); K.box(x + sg * 5, 7, z, x + sg * 5, 7, z, mt); }
    K.P.perch.push([x, 17, z]); return 4;
  },
  // a round pavilion: platform, columns, a beam and a roof — 'band' bandstand, 'rot' rotunda with a dome, 'gaz' wooden gazebo, 'thatch', 'tea' (hip roof)
  rotunda(K, x, z, r, kind) {
    const wood = kind === 'gaz' || kind === 'thatch' || kind === 'tea', col = kind === 'rot' ? K.marble : wood ? K.wood : K.white, roof = kind === 'thatch' ? K.hay : kind === 'rot' ? K.copper : kind === 'band' ? (K.R() < .5 ? K.copper : K.roof) : K.roof;
    K.disc(x, z, r, 0, 0, kind === 'rot' || kind === 'band' ? K.stone : K.wood, 1);
    const n = r >= 6 ? 8 : 6; for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, cx = Math.round(x + Math.cos(a) * (r - 1)), cz = Math.round(z + Math.sin(a) * (r - 1)); K.box(cx, 1, cz, cx, 7, cz, col, 1); }
    K.ring(x, z, r, r - 1, 8, 8, col, 1);
    if (kind === 'rot') { for (let k = 0; k <= r; k++) K.disc(x, z, Math.sqrt(Math.max(0, (r + .3) * (r + .3) - k * k)), 9 + k, 9 + k, roof, 1); K.box(x, 10 + r, z, x, 11 + r, z, K.gold); }
    else if (kind === 'tea') { for (let k = 0; k < 3; k++) K.box(x - r - 1 + k, 9 + k, z - r - 1 + k, x + r + 1 - k, 9 + k, z + r + 1 - k, roof, 1); K.box(x - 1, 12, z, x + 1, 12, z, roof); }
    // every ring of the roof fills the step up to it, so the tip never floats over a gap
    else { const steep = kind === 'thatch' ? 1 : .7; for (let k = 0, y0 = 9; k <= r + 1; k++) { const y = 9 + Math.floor(k / steep * .8); K.disc(x, z, r + 1 - k, y0, y, roof, 1); y0 = y + 1; } K.box(x, 10 + Math.floor((r + 1) / steep * .8), z, x, 11 + Math.floor((r + 1) / steep * .8), z, kind === 'band' ? K.gold : K.dark); }
    K.take(x, z, r + 1); K.P.perch.push([x, 11 + r, z]); return r;
  },
  // a stone lantern of a Japanese garden, a glowing window under its roof
  lantern(K, x, z) { x = Math.round(x); z = Math.round(z); const st = K.rock; K.box(x - 1, 0, z - 1, x + 1, 0, z + 1, st); K.box(x, 1, z, x, 3, z, st); K.box(x - 1, 4, z - 1, x + 1, 5, z + 1, st); K.box(x, 4, z, x, 5, z, K.glow); K.box(x - 2, 6, z - 2, x + 2, 6, z + 2, st); K.box(x - 1, 7, z - 1, x + 1, 7, z + 1, st); K.box(x, 8, z, x, 8, z, st); K.take(x, z, 2); K.P.perch.push([x, 9, z]); },
  rock(K, x, z, r) { x = Math.round(x); z = Math.round(z); const R = K.R; K.disc(x, z, r, 0, Math.max(1, Math.round(r * .7)), K.rock); K.disc(x + R.int(-1, 1), z + R.int(-1, 1), Math.max(1, r * .6), Math.round(r * .7) + 1, Math.round(r * 1.1) + 1, K.rock2); K.take(x, z, r + 1); },
  planter(K, x, z) { x = Math.round(x); z = Math.round(z); K.box(x - 2, 0, z - 2, x + 2, 1, z + 2, K.stone); K.box(x - 1, 2, z - 1, x + 1, 3, z + 1, K.hedge2); K.box(x, 4, z, x, 4, z, K.fl[(x + z) & 3]); K.take(x, z, 3); },
  flag(K, x, z, i) { x = Math.round(x); z = Math.round(z); const c = [K.red, K.white, K.id(MAT.fabric, '#2f5fb0'), K.id(MAT.fabric, '#f2c14e')]; K.box(x, 0, z, x, 24, z, K.white, 1); K.box(x + 1, 19, z, x + 6, 23, z, c[(K.s.seed + i) & 3]); K.box(x + 1, 21, z, x + 6, 21, z, c[(K.s.seed + i + 1) & 3]); K.take(x, z, 1); K.P.perch.push([x, 25, z]); },
  stall(K, x, z) { x = Math.round(x); z = Math.round(z); const I = K.I, R = K.R; for (const [dx, dz] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) K.box(x + dx, 0, z + dz, x + dx, 7, z + dz, I.w2); K.box(x - 4, 8, z - 3, x + 4, 8, z + 3, R.pick(I.awn)); K.box(x - 3, 0, z - 1, x + 3, 3, z + 1, I.floor); for (let k = -2; k <= 2; k += 2) K.box(x + k, 4, z, x + k, 4, z, K.fl[(k + 2 + x) % K.fl.length]); K.take(x, z, 4.5); },

  // ---- parts of parks ----
  // a rose arch over a walk; along — the walk runs along x
  arch(K, x, z, along) {
    x = Math.round(x); z = Math.round(z); const R = K.R, b = (u0, y0, v0, u1, y1, v1, id) => along ? K.box(x + u0, y0, z + v0, x + u1, y1, z + v1, id) : K.box(x + v0, y0, z + u0, x + v1, y1, z + u1, id);
    b(0, 0, -3, 0, 6, -3, K.vine); b(0, 0, 3, 0, 6, 3, K.vine); b(0, 7, -3, 0, 7, 3, K.vine); b(0, 8, -2, 0, 8, 2, K.vine);
    const rose = R.pick(K.rose); for (const [y, v] of [[2, -3], [5, -3], [3, 3], [6, 3], [7, -2], [8, 0], [7, 2]]) b(R() < .5 ? -1 : 1, y, v, R() < .5 ? -1 : 1, y, v, rose);
    K.P.perch.push([along ? x : x, 9, along ? z : z]);
  },
  // a pergola along a walk from a to b (along x or along z): posts, beams, slats, and vines with flowers over it
  pergola(K, a, b, c, alongX) {
    const R = K.R, lo = Math.min(a, b), hi = Math.max(a, b), B = (u0, y0, v0, u1, y1, v1, id) => alongX ? K.box(u0, y0, c + v0, u1, y1, c + v1, id) : K.box(c + v0, y0, u0, c + v1, y1, u1, id);
    const up = 3;   // the beams clear a head: 2 m under them
    for (let u = lo; u <= hi; u += 4) { B(u, 0, -3, u, 6 + up, -3, K.wood); B(u, 0, 3, u, 6 + up, 3, K.wood); if (R() < .5) B(u, 1, R() < .5 ? -3 : 3, u, R.int(3, 6), R() < .5 ? -3 : 3, K.vine); }
    B(lo, 7 + up, -3, hi, 7 + up, -3, K.wood); B(lo, 7 + up, 3, hi, 7 + up, 3, K.wood);
    for (let u = lo; u <= hi; u += 2) B(u, 8 + up, -4, u, 8 + up, 4, K.wood);
    for (let u = lo; u <= hi;) { const n = R.int(2, 6); B(u, 9 + up, R.int(-4, -1), Math.min(hi, u + n), 9 + up, R.int(1, 4), K.vine); if (R() < .6) B(u + 1, 9 + up, R.int(-3, 3), u + 1, 9 + up, R.int(-3, 3), R.pick(K.rose)); u += n + R.int(0, 2); }
    K.P.perch.push(alongX ? [lo, 10 + up, c] : [c, 10 + up, lo]);
  },
  // a pond of an irregular outline (a sum of a few waves round its centre); returns its centre and mean radius
  pond(K, x, z, r) {
    const R = K.R, a1 = R() * TAU, a2 = R() * TAU, k1 = R.range(.1, .22), k2 = R.range(.05, .14), PK = SM.PARK, f = a => r * (1 + k1 * Math.sin(2 * a + a1) + k2 * Math.sin(3 * a + a2));
    for (let dz = -Math.ceil(r * 1.4); dz <= r * 1.4; dz++) for (let dx = -Math.ceil(r * 1.4); dx <= r * 1.4; dx++) { if (Math.hypot(dx, dz) <= f(Math.atan2(dz, dx))) { const q = K.mi(x + dx, z + dz); if (q >= 0 && K.P.m[q] === PK) K.P.m[q] = SM.WATER; } }
    K.take(x, z, r * 1.3 + 1); return { x, z, r, f };
  },
  // a closed winding walk inside the rectangle (inset from its edges), painted as surface v; returns the loop
  wind(K, cx, cz, ax, az, v, w) {
    const R = K.R, p1 = R() * TAU, p2 = R() * TAU, k1 = R.range(.05, .12), k2 = R.range(.03, .08), n = Math.max(24, Math.round((ax + az) * 1.2)), pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU, f = 1 - k1 - k2 + k1 * Math.sin(2 * a + p1) + k2 * Math.sin(3 * a + p2); pts.push(cx + Math.cos(a) * ax * f, cz + Math.sin(a) * az * f); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; K.seg(pts[i * 2], pts[i * 2 + 1], pts[j * 2], pts[j * 2 + 1], w, v, [SM.PARK]); }
    return K.loop(pts, 0);
  },
  // a straight walk from the edge of the park into it until it meets the walk v (or goes len cells)
  spur(K, x, z, dx, dz, v, w, len) { let k = 0; while (k < len && (k < 3 || K.mv(x + dx * k, z + dz * k) !== v)) k++; K.seg(x - dx * 2, z - dz * 2, x + dx * k, z + dz * k, w, v, [SM.PARK, SM.WALK, 0]); return k; },
  // benches by a loop, a few cells out of the walk, facing it
  loopBenches(K, lp, n, out, vs) {
    const R = K.R, cx = lp.cx, cz = lp.cz;
    for (let i = 0, got = 0; i < n * 3 && got < n; i++) {
      const d = (i / (n * 3) + R() * .05) * lp.len, o = {}; this.lpt(lp, d, o); const tx = Math.sin(o.yaw), tz = Math.cos(o.yaw), hz = Math.abs(tx) >= Math.abs(tz);
      let nx = hz ? 0 : 1, nz = hz ? 1 : 0; if ((o.x - cx) * nx + (o.z - cz) * nz < 0) { nx = -nx; nz = -nz; } if (!out) { nx = -nx; nz = -nz; }
      const bx = Math.round(o.x + nx * 4), bz = Math.round(o.z + nz * 4); if (!K.ok(bx, bz, 2.5, vs)) continue;
      K.bench(bx, bz, hz, hz ? nz : nx); got++;
    }
  },
  // a point of a loop after d cells (round and round)
  lpt(lp, d, o) {
    const L = lp.L, p = lp.p; d = ((d % lp.len) + lp.len) % lp.len; let lo = 1, hi = L.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (L[m] < d) lo = m + 1; else hi = m; }
    const a = lo - 1, f = (d - L[a]) / Math.max(1e-6, L[lo] - L[a]); o.x = p[a * 2] + (p[lo * 2] - p[a * 2]) * f; o.z = p[a * 2 + 1] + (p[lo * 2 + 1] - p[a * 2 + 1]) * f; o.yaw = Math.atan2(p[lo * 2] - p[a * 2], p[lo * 2 + 1] - p[a * 2 + 1]);
  },
  // groves of a few trees on free grass
  groves(K, x0, z0, x1, z1, n, per, near) {
    const R = K.R;
    for (let i = 0, got = 0; i < n * 8 && got < n; i++) {
      const gx = R.range(x0 + 4, x1 - 4), gz = R.range(z0 + 4, z1 - 4); if (!K.ok(gx, gz, 3, [SM.PARK])) continue; got++;
      const sp = near && Math.hypot(gx - near.x, gz - near.z) < near.r * 1.3 + 8 && !K.dry ? 'willow' : K.tsp();
      for (let k = 0, m = R.int(1, per); k < m; k++) { const tx = gx + (k ? R.range(-7, 7) : 0), tz = gz + (k ? R.range(-7, 7) : 0); if (K.ok(tx, tz, 2, [SM.PARK])) K.tree(tx, tz, sp, R.int(30, 50)); }
    }
  },
  flowerBeds(K, x0, z0, x1, z1, n) { const R = K.R; if (K.snow) return; for (let i = 0, got = 0; i < n * 6 && got < n; i++) { const fx = R.range(x0 + 4, x1 - 4), fz = R.range(z0 + 4, z1 - 4), r = R.pick([2, 2.5, 3]); if (K.ok(fx, fz, r + 1, [SM.PARK])) { K.bed(fx, fz, r, R.int(0, 5)); got++; } } },
  topiary(K, x, z) { x = Math.round(x); z = Math.round(z); const ball = K.R() < .4; if (ball) { K.box(x, 0, z, x, 2, z, K.bark); K.disc(x, z, 1.5, 3, 5, K.hedge); K.box(x, 6, z, x, 6, z, K.hedge); } else { K.disc(x, z, 2, 0, 1, K.hedge); K.disc(x, z, 1.5, 2, 3, K.hedge); K.box(x, 4, z, x, 6, z, K.hedge); } K.take(x, z, 2.5); },
  urn(K, x, z) { x = Math.round(x); z = Math.round(z); K.box(x - 1, 0, z - 1, x + 1, 2, z + 1, K.stone); K.box(x, 3, z, x, 3, z, K.stone); K.disc(x, z, 1.2, 4, 4, K.marble); K.box(x, 5, z, x, 5, z, K.R.pick(K.rose)); K.take(x, z, 2); K.P.perch.push([x, 5, z]); },
  bridge(K, x0, x1, z) {   // a red arched footbridge across the pond (along x)
    const n = x1 - x0; if (n < 4) return;
    for (let i = 0; i <= n; i++) { const y = Math.round(Math.sin(i / n * Math.PI) * 2.4) - 1; K.box(x0 + i, y, z - 1, x0 + i, y, z + 1, K.wood); if (i % 2 === 0) { K.box(x0 + i, y + 1, z - 2, x0 + i, y + 2, z - 2, K.red); K.box(x0 + i, y + 1, z + 2, x0 + i, y + 2, z + 2, K.red); } }
    K.box(x0, 2, z - 2, x1, 2, z - 2, K.red); K.box(x0, 2, z + 2, x1, 2, z + 2, K.red);
  },
  stones(K, x, z, ux, uz, n) { for (let i = 0; i < n; i++) { const sx = Math.round(x + ux * i * 2.2), sz = Math.round(z + uz * i * 2.2); if (K.mv(sx, sz) === SM.WATER) K.box(sx, -1, sz, sx + (i & 1), -1, sz, K.rock); } },
  picnic(K, x, z) { x = Math.round(x); z = Math.round(z); K.box(x - 3, 3, z - 1, x + 3, 3, z + 1, K.wood); K.box(x - 2, 0, z, x - 2, 2, z, K.wood); K.box(x + 2, 0, z, x + 2, 2, z, K.wood); for (const d of [-3, 3]) { K.box(x - 3, 1, z + d, x + 3, 1, z + d, K.wood); } K.take(x, z, 4); },
  bush(K, x, z, r) { x = Math.round(x); z = Math.round(z); const R = K.R; K.disc(x, z, r, 0, 1, K.hedge2); K.disc(x, z, r - .8, 2, 2, K.hedge2); const c = R.pick(K.fl); for (let i = 0; i < 4; i++) { const a = R() * TAU; K.box(Math.round(x + Math.cos(a) * (r - .5)), R.int(1, 2), Math.round(z + Math.sin(a) * (r - .5)), Math.round(x + Math.cos(a) * (r - .5)), R.int(1, 2), Math.round(z + Math.sin(a) * (r - .5)), c); } K.take(x, z, r + .5); },

  // ---- a park on the rectangle x0..x0+w−1, z0..z0+d−1 (local cells of the plan); n — how many parks the town has already ----
  park(X, x0, z0, w, d, n) {
    const K = this.kit(X), P = K.P, R = K.R, s = K.s, GA = (X.st && X.st.A) || {}, PK = SM.PARK, X0 = P.ox + x0, Z0 = P.oz + z0, X1 = X0 + w - 1, Z1 = Z0 + d - 1, cx = Math.round((X0 + X1) / 2), cz = Math.round((Z0 + Z1) / 2);
    for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) { const q = K.mi(x, z); if (q >= 0 && P.m[q] === 0) P.m[q] = PK; }
    let fl = PLZ.PK_OK.includes(GA.park) ? GA.park : R.pick(PLZ.PK[s.style] || ['english']); if (K.snow && (fl === 'oasis' || fl === 'tropic')) fl = 'wood'; if (K.dry && fl === 'english') fl = R() < .5 ? 'oasis' : 'formal';
    const pk = { x: cx, z: cz, w, d, fl }; P.parks.push(pk);
    const lp = this[fl] ? this[fl](K, X0, Z0, X1, Z1, cx, cz, n) : this.english(K, X0, Z0, X1, Z1, cx, cz, n);
    if (lp) { lp.cx = cx; lp.cz = cz; pk.lp = lp; }
    if (n & 1 && (fl === 'english' || fl === 'wood' || fl === 'tropic')) for (let k = 0, got = 0; k < 20 && got < 3; k++) { const qx = Math.round(R.range(X0 + 6, X1 - 6)), qz = Math.round(R.range(Z0 + 6, Z1 - 6)); if (K.ok(qx, qz, 5, [PK])) { K.A.play(qx, qz, got, true); K.take(qx, qz, 6); got++; } }   // a playground in every other park
  },
  formal(K, X0, Z0, X1, Z1, cx, cz) {
    const R = K.R, P = K.P, PK = SM.PARK, PA = SM.PATH, w = X1 - X0 + 1, d = Z1 - Z0 + 1, rc = clamp(Math.min(w, d) / 2 - 14, 7, 12);
    this.region(K, { x: cx, z: cz, x0: X0, x1: X1, z0: Z0, z1: Z1, on: 1 << PA, pat: 'flat', b: K.gravel });
    for (const [ax, az, bx, bz] of [[X0 + 3, Z0 + 3, X1 - 3, Z0 + 3], [X0 + 3, Z1 - 3, X1 - 3, Z1 - 3], [X0 + 3, Z0 + 3, X0 + 3, Z1 - 3], [X1 - 3, Z0 + 3, X1 - 3, Z1 - 3], [cx, Z0, cx, Z1], [X0, cz, X1, cz]]) K.seg(ax, az, bx, bz, 1, PA, [PK]);
    K.paint(cx, cz, rc, SM.PLAZA, [PK, PA]); this.region(K, { x: cx, z: cz, x0: cx - rc, x1: cx + rc, z0: cz - rc, z1: cz + rc, on: 1 << SM.PLAZA, pat: R.pick(['rings', 'rays', 'compass']), sc: 3, n: 12, r0: 4 });
    const r0 = R() < .75 ? this.fountain(K, cx, cz, R.int(4, 5), R.int(1, 2)) : this.statue(K, cx, cz, R.int(0, 3), R.int(0, 1)); K.take(cx, cz, r0 + 3);
    const lp0 = rc - r0 > 4 ? K.circle(cx, cz, r0 + 2.5, 0) : null;
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const bx = cx + sx * 5, bz = cz + sz * (rc - 2); if (K.ok(bx, bz, 2.5, [SM.PLAZA])) K.bench(bx, bz, true, sz); }
    // four parterres: a clipped hedge round stripes of flowers, a topiary in the middle; trees along the axes between them
    const o = Math.ceil((rc + 2) / 1.35);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const ax = cx + sx * o, bx = sx > 0 ? X1 - 6 : X0 + 6, az = cz + sz * o, bz = sz > 0 ? Z1 - 6 : Z0 + 6, qx0 = Math.min(ax, bx), qx1 = Math.max(ax, bx), qz0 = Math.min(az, bz), qz1 = Math.max(az, bz);
      if (qx1 - qx0 < 6 || qz1 - qz0 < 6) continue;
      const hg = K.hedge; K.box(qx0, 0, qz0, qx1, 1, qz0, hg); K.box(qx0, 0, qz1, qx1, 1, qz1, hg); K.box(qx0, 0, qz0 + 1, qx0, 1, qz1 - 1, hg); K.box(qx1, 0, qz0 + 1, qx1, 1, qz1 - 1, hg);
      const along = qx1 - qx0 >= qz1 - qz0, c0 = R.int(0, 5), c1 = R.int(0, 5);
      if (!K.snow) for (let k = 2; along ? k < qz1 - qz0 - 1 : k < qx1 - qx0 - 1; k += 2) { const id = K.fl[(k >> 1) & 1 ? c0 : c1]; if (along) K.box(qx0 + 2, 0, qz0 + k, qx1 - 2, 0, qz0 + k, id); else K.box(qx0 + k, 0, qz0 + 2, qx0 + k, 0, qz1 - 2, id); }
      this.topiary(K, (qx0 + qx1) >> 1, (qz0 + qz1) >> 1);
      for (let y = qz0; y <= qz1; y++) for (let x = qx0; x <= qx1; x++) { const q = K.mi(x, y); if (q >= 0) K.take(x, y, 0); }
      this.urn(K, sx > 0 ? qx1 + 2 : qx0 - 2, sz > 0 ? qz1 + 2 : qz0 - 2);
    }
    // clipped cones along the axes, big trees in the four corners of the park
    for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const len = ux ? (X1 - X0) / 2 : (Z1 - Z0) / 2; for (let t = rc + 4; t < len - 6; t += 7) for (const sd of [-1, 1]) { const tx = cx + ux * t + uz * sd * 3, tz = cz + uz * t + ux * sd * 3; if (K.ok(tx, tz, 2, [PK])) this.topiary(K, tx, tz); } }
    const sp = K.tsp(); for (const [tx, tz] of [[X0 + 7, Z0 + 7], [X1 - 7, Z0 + 7], [X0 + 7, Z1 - 7], [X1 - 7, Z1 - 7]]) if (K.ok(tx, tz, 2, [PK])) K.tree(tx, tz, sp, R.int(32, 44));
    for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const len = ux ? (X1 - X0) / 2 : (Z1 - Z0) / 2, t = Math.round((rc + len - 3) / 2); this.arch(K, cx + ux * t, cz + uz * t, !!ux); }
    for (const [lx, lz] of [[X0 + 5, cz + 3], [X1 - 5, cz - 3], [cx + 3, Z0 + 5], [cx - 3, Z1 - 5]]) if (K.ok(lx, lz, 1, [PK])) K.lamp(lx, lz);
    P.flocks.push({ x: cx, z: cz, r: Math.max(5, rc - 3), n: 6 });
    return K.loop([X0 + 3, Z0 + 3, X1 - 3, Z0 + 3, X1 - 3, Z1 - 3, X0 + 3, Z1 - 3], 0) || lp0;
  },
  english(K, X0, Z0, X1, Z1, cx, cz) {
    const R = K.R, P = K.P, PK = SM.PARK, PA = SM.PATH, w = X1 - X0 + 1, d = Z1 - Z0 + 1, ax = w / 2 - 6, az = d / 2 - 6;
    this.region(K, { x: cx, z: cz, x0: X0, x1: X1, z0: Z0, z1: Z1, on: 1 << PA, pat: 'flat', b: K.gravel });
    const lp = this.wind(K, cx, cz, ax, az, PA, 1);
    const pr = Math.min(ax, az) * R.range(.36, .5), pd = !K.snow && R() < .85 ? this.pond(K, cx + R.range(-.12, .12) * w, cz + R.range(-.12, .12) * d, pr) : null;
    const sides = R.shuffle([[cx, Z0, 0, 1], [cx, Z1, 0, -1], [X0, cz, 1, 0], [X1, cz, -1, 0]]).slice(0, R.int(2, 4));
    let pg = 0; for (const [sx, sz, ux, uz] of sides) {
      const k = this.spur(K, sx, sz, ux, uz, PA, 1, 30);
      if (!pg && k >= 10 && R() < .55) { pg = 1; if (ux) this.pergola(K, sx + ux * 2, sx + ux * (k - 2), sz, true); else this.pergola(K, sz + uz * 2, sz + uz * (k - 2), sx, false); }
      else if (R() < .6) this.arch(K, sx + ux * 3, sz + uz * 3, !!ux);
    }
    // a rotunda or a gazebo on the grass between the walk and the pond
    for (let i = 0; i < 16; i++) { const a = R() * TAU, rr = pd ? pd.r * 1.35 + 6 : R.range(4, 10), gx = cx + Math.cos(a) * rr, gz = cz + Math.sin(a) * rr; if (K.ok(gx, gz, 6, [PK])) { this.rotunda(K, gx, gz, R.int(4, 5), R.pick(['rot', 'gaz', 'gaz'])); break; } }
    this.loopBenches(K, Object.assign(lp, { cx, cz }), R.int(4, 6), 0, [PK]);
    this.groves(K, X0, Z0, X1, Z1, R.int(4, 7), 3, pd); this.flowerBeds(K, X0, Z0, X1, Z1, R.int(3, 5));
    for (let i = 0; i < 4; i++) { const o = {}; this.lpt(lp, (i + .3) / 4 * lp.len, o); const lx = o.x + Math.cos(o.yaw) * 3, lz = o.z - Math.sin(o.yaw) * 3; if (K.ok(lx, lz, 1, [PK])) K.lamp(lx, lz); }
    { const o = {}; this.lpt(lp, R() * lp.len, o); P.flocks.push({ x: o.x, z: o.z, r: 6, n: 5 }); }
    return lp;
  },
  zen(K, X0, Z0, X1, Z1, cx, cz) {
    const R = K.R, P = K.P, PK = SM.PARK, PA = SM.PATH, w = X1 - X0 + 1, d = Z1 - Z0 + 1, ax = w / 2 - 6, az = d / 2 - 6;
    this.region(K, { x: cx, z: cz, x0: X0, x1: X1, z0: Z0, z1: Z1, on: 1 << PA, pat: 'flat', b: K.gravel });
    const lp = this.wind(K, cx, cz, ax, az, PA, 1);
    const pd = this.pond(K, cx + R.range(-.1, .1) * w, cz + R.range(-.1, .1) * d, Math.min(ax, az) * R.range(.42, .55));
    { const half = Math.round(pd.f(0) * .9), half2 = Math.round(pd.f(Math.PI) * .9); this.bridge(K, Math.round(pd.x) - half2, Math.round(pd.x) + half, Math.round(pd.z)); }
    this.stones(K, pd.x, pd.z + pd.r * .4, .5, .6, 5);
    // a raked gravel garden with rocks in one corner of the park
    for (let i = 0; i < 10; i++) {
      const gx = R.pick([X0 + 12, X1 - 12]), gz = R.pick([Z0 + 12, Z1 - 12]); if (!K.ok(gx, gz, 6, [PK])) continue;
      K.paint(gx, gz, 6, PA, [PK]); const st = []; for (let k = 0; k < 3; k++) { const qx = Math.round(gx + R.range(-3, 3)), qz = Math.round(gz + R.range(-3, 3)), rr = R.pick([1, 1.5, 2]); this.rock(K, qx, qz, rr); st.push([qx + .5, qz + .5, rr + .5]); }
      this.region(K, { x: gx, z: gz, x0: gx - 7, x1: gx + 7, z0: gz - 7, z1: gz + 7, on: 1 << PA, pat: 'zen', b: K.gravel, a: K.gravel2, st }); P.pv.unshift(P.pv.pop()); K.take(gx, gz, 7); break;
    }
    for (let i = 0, got = 0; i < 24 && got < 4; i++) { const a = R() * TAU, lx = pd.x + Math.cos(a) * (pd.r * 1.3 + 2), lz = pd.z + Math.sin(a) * (pd.r * 1.3 + 2); if (K.ok(lx, lz, 1.5, [PK])) { this.lantern(K, lx, lz); got++; } }
    for (let i = 0; i < 16; i++) { const a = R() * TAU, rr = pd.r * 1.3 + 7, gx = cx + Math.cos(a) * rr, gz = cz + Math.sin(a) * rr; if (K.ok(gx, gz, 5, [PK])) { this.rotunda(K, gx, gz, 4, 'tea'); break; } }
    for (let i = 0, got = 0; i < 40 && got < 9; i++) { const tx = R.range(X0 + 4, X1 - 4), tz = R.range(Z0 + 4, Z1 - 4); if (K.ok(tx, tz, 2.5, [PK])) { const sp = R.pick(['bpine', 'jmaple', 'sakura', 'sakura', 'bpine']); K.tree(tx, tz, sp, R.int(sp === 'jmaple' ? 12 : 20, sp === 'jmaple' ? 24 : 40)); got++; } }
    { const bx = R.pick([X0 + 5, X1 - 5]), bz = R.pick([Z0 + 5, Z1 - 5]); if (K.ok(bx, bz, 3, [PK])) K.tree(bx, bz, 'bamboo', R.int(26, 40)); }
    this.loopBenches(K, Object.assign(lp, { cx, cz }), R.int(3, 5), 0, [PK]);
    { const o = {}; this.lpt(lp, R() * lp.len, o); P.flocks.push({ x: o.x, z: o.z, r: 5, n: 4 }); }
    return lp;
  },
  // the dry garden of a square: raked gravel round a group of rocks, lanterns at the edge
  zenGarden(K, x, z, r) {
    const R = K.R, st = []; r = Math.max(5, r);
    for (let i = 0; i < 3; i++) { const a = R() * TAU, d = i ? R.range(3, r * .6) : 0, rr = i ? R.pick([1, 1.5]) : 2; const qx = Math.round(x + Math.cos(a) * d), qz = Math.round(z + Math.sin(a) * d); this.rock(K, qx, qz, rr); st.push([qx + .5, qz + .5, rr + .5]); }
    const g = K.P.pv[K.P.pv.length - 1]; if (g && g.pat === 'zen') g.st = g.st.concat(st);
    for (let i = 0; i < 2; i++) { const a = R() * TAU; const qx = x + Math.cos(a) * (r + 1), qz = z + Math.sin(a) * (r + 1); if (K.ok(qx, qz, 1.5, [SM.PLAZA])) this.lantern(K, qx, qz); }
    return r;
  },
  oasis(K, X0, Z0, X1, Z1, cx, cz) {   // a Persian garden: four quarters between water rills, a star pool in the middle
    const R = K.R, P = K.P, PK = SM.PARK, WK = SM.WALK, WA = SM.WATER, w = X1 - X0 + 1, d = Z1 - Z0 + 1;
    this.region(K, { x: cx, z: cz, x0: X0, x1: X1, z0: Z0, z1: Z1, on: 1 << WK | 1 << SM.PLAZA, pat: R.pick(['star', 'checker', 'diag']), sc: R.int(4, 6), b: K.acc, a: K.id(MAT.tile, '#2f6fb0'), d: K.stone });
    for (const [ax, az, bx, bz] of [[X0 + 3, Z0 + 3, X1 - 3, Z0 + 3], [X0 + 3, Z1 - 3, X1 - 3, Z1 - 3], [X0 + 3, Z0 + 3, X0 + 3, Z1 - 3], [X1 - 3, Z0 + 3, X1 - 3, Z1 - 3]]) K.seg(ax, az, bx, bz, 1, WK, [PK]);
    K.seg(cx, Z0 + 4, cx, Z1 - 4, 3, WK, [PK]); K.seg(X0 + 4, cz, X1 - 4, cz, 3, WK, [PK]);
    K.paint(cx, cz, 10, SM.PLAZA, [PK, WK]);
    for (let t = 9; t < Math.max(w, d) / 2 - 4; t++) for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = cx + ux * t, z = cz + uz * t; for (const q of [K.mi(x, z), K.mi(x + uz, z + ux)]) if (q >= 0 && P.m[q] === WK) P.m[q] = WA; }   // a rill two cells wide down the middle of each walk
    const r0 = this.star(K, cx, cz, 6); K.take(cx, cz, r0 + 2);
    const lp0 = K.circle(cx, cz, r0 + 2.5, 0);
    const sp = R.pick(['cypress', 'palm', 'fig']);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      for (let a = 9; a < w / 2 - 6; a += 9) for (let b = 9; b < d / 2 - 6; b += 9) { const tx = cx + sx * a, tz = cz + sz * b; if (K.ok(tx, tz, 2, [PK])) K.tree(tx, tz, (a + b) % 18 ? sp : 'apple', R.int(16, 36)); }
      const bx = cx + sx * 7, bz = cz + sz * 13; if (K.ok(bx, bz, 2.5, [PK, WK])) K.bench(bx, bz, false, sx);
    }
    this.flowerBeds(K, X0, Z0, X1, Z1, R.int(2, 4));
    if (w > 50) this.pergola(K, X0 + 6, X1 - 6, Z0 + 3, true);
    for (const [lx, lz] of [[X0 + 3, Z0 + 3], [X1 - 3, Z0 + 3], [X0 + 3, Z1 - 3], [X1 - 3, Z1 - 3]]) this.lantern(K, lx, lz);
    P.flocks.push({ x: cx, z: cz, r: 9, n: 6 });
    return K.loop([X0 + 3, Z0 + 3, X1 - 3, Z0 + 3, X1 - 3, Z1 - 3, X0 + 3, Z1 - 3], 0) || lp0;
  },
  tropic(K, X0, Z0, X1, Z1, cx, cz) {
    const R = K.R, P = K.P, PK = SM.PARK, PA = SM.PATH, w = X1 - X0 + 1, d = Z1 - Z0 + 1, ax = w / 2 - 6, az = d / 2 - 6;
    this.region(K, { x: cx, z: cz, x0: X0, x1: X1, z0: Z0, z1: Z1, on: 1 << PA, pat: 'flat', b: K.sand });
    const lp = this.wind(K, cx, cz, ax, az, PA, 1);
    const pd = this.pond(K, cx, cz, Math.min(ax, az) * R.range(.45, .6));
    for (const [sx, sz, ux, uz] of R.shuffle([[cx, Z0, 0, 1], [cx, Z1, 0, -1], [X0, cz, 1, 0], [X1, cz, -1, 0]]).slice(0, 3)) this.spur(K, sx, sz, ux, uz, PA, 1, 30);
    for (let i = 0; i < 16; i++) { const a = R() * TAU, rr = pd.r * 1.35 + 6, gx = cx + Math.cos(a) * rr, gz = cz + Math.sin(a) * rr; if (K.ok(gx, gz, 6, [PK])) { this.rotunda(K, gx, gz, 4, 'thatch'); break; } }
    for (let i = 0, got = 0; i < 60 && got < 12; i++) { const tx = R.range(X0 + 3, X1 - 3), tz = R.range(Z0 + 3, Z1 - 3); if (K.ok(tx, tz, 2, [PK])) { K.tree(tx, tz, R() < .7 ? 'palm' : R.pick(['jtree', 'fig']), R.int(20, 34)); got++; } }
    for (let i = 0, got = 0; i < 40 && got < 8; i++) { const bx = R.range(X0 + 3, X1 - 3), bz = R.range(Z0 + 3, Z1 - 3); if (K.ok(bx, bz, 3.5, [PK])) { this.bush(K, bx, bz, R.pick([2, 2.5, 3])); got++; } }
    this.loopBenches(K, Object.assign(lp, { cx, cz }), R.int(3, 5), 0, [PK]);
    { const o = {}; this.lpt(lp, R() * lp.len, o); P.flocks.push({ x: o.x, z: o.z, r: 5, n: 4 }); }
    return lp;
  },
  wood(K, X0, Z0, X1, Z1, cx, cz) {
    const R = K.R, P = K.P, PK = SM.PARK, PA = SM.PATH, w = X1 - X0 + 1, d = Z1 - Z0 + 1, ax = w / 2 - 6, az = d / 2 - 6;
    const lp = this.wind(K, cx, cz, ax, az, PA, 1);
    for (const [sx, sz, ux, uz] of R.shuffle([[cx, Z0, 0, 1], [cx, Z1, 0, -1], [X0, cz, 1, 0], [X1, cz, -1, 0]]).slice(0, R.int(2, 3))) this.spur(K, sx, sz, ux, uz, PA, 1, 30);
    const pd = !K.snow && R() < .4 ? this.pond(K, cx, cz, Math.min(ax, az) * .35) : null;
    for (let i = 0, got = 0; i < 4; i++) { const qx = R.range(cx - ax * .5, cx + ax * .5), qz = R.range(cz - az * .5, cz + az * .5); if (K.ok(qx, qz, 4.5, [PK])) { this.picnic(K, qx, qz); if (++got >= 2) break; } }
    const L = K.snow ? ['spruce', 'birch', 'fir'] : K.dry ? ['acacia', 'palm'] : K.style === 'tropic' ? ['jtree', 'fig', 'palm'] : ['oak', 'pine', 'birch', 'maple', 'spruce', 'linden'];
    for (let i = 0, got = 0; i < 90 && got < 22; i++) { const tx = R.range(X0 + 3, X1 - 3), tz = R.range(Z0 + 3, Z1 - 3); if (K.ok(tx, tz, 2.5, [PK])) { K.tree(tx, tz, R.pick(L), R.int(30, 60)); got++; } }
    this.loopBenches(K, Object.assign(lp, { cx, cz }), R.int(3, 4), 1, [PK]);
    return lp;
  },
};

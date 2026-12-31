// ---------- odds and ends of the land : ten kinds of things a walker stumbles on ----------
// Fairy rings, anthills, cairns, stone circles, old wells, ruined cottages, old campfires, hot springs, shipwrecks and moon gates.
// One level of the generator: an 80×80 grid, at most one thing per cell, a pure function of the seed and the cell (Odds.cell), so any
// part of the world makes the same things in the same places, and nothing is stored. Where and what: the habitat at the centre of the
// cell (biome, forest, mountains, beach) picks the kind by weight; a thing that needs level ground or a clear glade only takes a place
// that is level and clear, and none stands on a road, in a settlement, at an airport, by the home lot, on a field or under a giant tree.
// The land draws them with the wild things (32_land.js, after the animal homes) and keeps their cells from plants (kp).
const ODD = { G: 80, R: 18, B: 4 };   // B: the cells a side of a block a worker tells at once (Odds.block)   // R: the farthest a thing reaches from its centre (the grid looks that far around a column)
// kind → [emoji, name, how far it reaches]
const ODD_KIND = {
  fairy: ['🍄', tr('Ведьмин круг', 'Fairy ring'), 9],
  ants: ['🐜', tr('Муравейник', 'Anthill'), 6],
  cairn: ['🪨', tr('Каменная пирамидка', 'Cairn'), 4],
  henge: ['🗿', tr('Каменный круг', 'Stone circle'), 17],
  well: ['🪣', tr('Старый колодец', 'Old well'), 6],
  ruin: ['🏚️', tr('Развалины дома', 'Ruined cottage'), 17],
  camp: ['🔥', tr('Старое кострище', 'Old campfire'), 8],
  spring: ['♨️', tr('Горячий источник', 'Hot spring'), 10],
  wreck: ['⚓', tr('Остов лодки', 'Shipwreck'), 17],
  moongate: ['🌕', tr('Лунные ворота', 'Moon gate'), 10],
};
const Odds = {
  // things whose reach touches the rectangle (cells x0..x1, z0..z1)
  over(T, x0, z0, x1, z1, out) {
    const G = ODD.G, R = ODD.R;
    for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {
      const o = this.cell(T, gx, gz); if (o && o.x + o.r >= x0 && o.x - o.r <= x1 && o.z + o.r >= z0 && o.z - o.r <= z1) out.push(o);
    }
    return out;
  },
  // the thing of a grid cell or null (memoised per land; always worked out at full detail, whatever scale asked first)
  cell(T, gx, gz) {
    const M = T._odc || (T._odc = new Map()), key = (gx + 32768) * 65536 + (gz + 32768); let o = M.get(key); if (o !== undefined) return o;
    const q = T.q; T.q = 0; o = this.make(T, gx, gz); T.q = q;
    if (M.size > 20000) M.clear(); M.set(key, o); return o;
  },
  make(T, gx, gz) {
    const G = ODD.G, s = T.s, H = k => hash2(gx, gz, s + 900 + k);
    if (H(0) > .34) return null;
    const x = Math.floor((gx + .2 + H(1) * .6) * G), z = Math.floor((gz + .2 + H(2) * .6) * G);
    if (x > -70 && z > ROAD.side0 - 60 && x < T.lx + 70 && z < T.lz + 70) return null;                   // not by the home lot
    if (z > ROAD.side0 - 40 && z < SLOT + 40) return null;                                               // nor on the home street and its row of lots
    const h = T.at(x, z); if (T.flat > 0 || T.pool || T.lf > 1 || T.rk || T.rd || T.over(x, z, 20)) return null;
    const b = T.b, m = T.m, f = T.f, sand = T.sand, y = Math.floor(h), r = H(3);
    if (h < WL + (sand ? .5 : 2)) return null;
    if (T.penNear(x, z, 24)) return null;                                             // nor in a pen or on its pasture (79_pen.js)
    // what may stand here, by weight
    const sem = (T.gw | 0) >= 123;
    let vistaDir = -1, prom = 0, waterVista = 0;
    if (sem && !sand) {
      let minV = y;
      const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      for (let di = 0; di < 4; di++) {
        const vh = T.nat(x + dirs[di][0] * 52, z + dirs[di][1] * 52);
        if (vh < WL) { waterVista = 1; if (vh < minV) { minV = vh; vistaDir = di; } }
        else if (vh < minV) { minV = vh; vistaDir = di; }
      }
      prom = y - Math.floor(minV);
      T.at(x, z);
    }
    const L = [], add = (k, w) => { if (w > 0) L.push([k, w]); };
    const mild = b === 0 || b === 4 || b === 5, wood = f > .45;
    const scenic = sem && (prom >= 10 || waterVista) ? 2.2 : 1;
    if (sand) { add('wreck', 3); add('camp', b === 1 ? 0 : 1); }
    else if (m > .32) { if (r > .45) return null; add('cairn', 2 * scenic); add('spring', b === 1 ? 2 : 1); add('henge', .6 * scenic); if (sem && b === 5 && prom >= 10) add('moongate', 2.5); }
    else {
      add('fairy', b === 8 ? 5 : mild && f > .2 ? 2.2 : 0);
      add('ants', (b === 0 || b === 4 || b === 1) && wood ? 3 : 0);
      add('cairn', (b === 1 || b === 2 || b === 6 ? 1.2 : sem && prom >= 12 ? 1.5 : 0) * scenic);
      add('henge', (b === 0 || b === 1 || b === 4 || b === 5 || b === 6) && !wood ? 1.2 * scenic : 0);
      add('well', (b === 0 || b === 4 || b === 6 || b === 2 || b === 5) && !wood && (!sem || prom < 12) ? 1.6 : 0);
      add('ruin', b !== 3 && b !== 7 && b !== 8 && (!sem || prom < 14) ? 1 : 0);
      add('camp', b !== 2 && b !== 7 && f > .25 ? 1.8 * (waterVista ? 1.4 : 1) : 0);
      add('spring', b === 1 ? 2 : 0);
      add('moongate', (b === 5 ? 4 : sem && waterVista && (b === 0 || b === 4) && !wood ? 1.4 : 0) * scenic);
    }
    if (!L.length) return null;
    let t = 0; for (const e of L) t += e[1]; let u = r * t, kind = L[0][0]; for (const e of L) { u -= e[1]; if (u <= 0) { kind = e[0]; break; } }
    const R0 = ODD_KIND[kind][2];
    const d = sem && vistaDir >= 0 && (kind === 'moongate' || kind === 'henge' || kind === 'cairn' || kind === 'camp') ? vistaDir : Math.floor(H(4) * 4);
    // the ground under it: things that hold water or stand on posts need it level; nothing on a field, a road, in a town, at an airport
    const flatN = kind === 'fairy' || kind === 'ants' || kind === 'cairn' ? 4 : kind === 'wreck' ? 3 : 2;
    let lo = y, hi = y;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, rr = i & 1 ? R0 * .55 : R0, px = Math.round(x + Math.cos(a) * rr), pz = Math.round(z + Math.sin(a) * rr), ph = Math.floor(T.at(px, pz));
      if (T.flat > 0 || T.pool || T.rd || T.lf > 1 || T.crop(px, pz, T.b, T.m, T.f)) return null;   // all of it off roads and fields
      if (ph < WL + 1) { if (kind === 'wreck' && T.sea) continue; return null; }   // a wreck lies at the edge of the sea, the rest on dry land
      if (ph < lo) lo = ph; if (ph > hi) hi = ph;
    }
    if (hi - lo > flatN) return null;
    if (T.crop(x, z, b, m, f)) return null;
    if (typeof Roads !== 'undefined' && Roads.on && Roads.on(T, x + .5, z + .5, R0 + 4)) return null;
    if (typeof Settle !== 'undefined' && Settle.on) { const st = Settle.at(T, x, z); if (st && Math.hypot(x - st.x, z - st.z) < st.R + R0 + 30) return null; }
    if (typeof Air !== 'undefined' && (Air.at(T, x - R0, z - R0) || Air.at(T, x + R0, z + R0))) return null;
    if (T.millNear && T.millNear(x, z, R0 + 6)) return null;   // not in the yard of a windmill (35_mill.js)
    for (const l of T.lairs0(x - R0, z - R0, x + R0, z + R0, [])) if (Math.hypot(l.x - x, l.z - z) < R0 + 14) return null;   // not on an animal's home
    for (const g of T.giants(x - R0, z - R0, x + R0, z + R0, [])) if (Math.hypot(g.x - x, g.z - z) < (g.r || 20) + R0) return null;
    if (T.karsts && T.gw >= DEEP_GW && T.cavOpen(x, z, y, R0 + 2)) return null;   // nor over the way into a cave
    if (kind !== 'fairy' && kind !== 'ants') {   // trunks of ordinary trees keep out of what is built (a glade)
      for (let tz = Math.floor((z - R0 - 3) / 30); tz <= Math.floor((z + R0 + 3) / 30); tz++) for (let tx = Math.floor((x - R0 - 3) / 30); tx <= Math.floor((x + R0 + 3) / 30); tx++) {
        const e = T.small(tx, tz); if (e && Math.hypot(e.x - x, e.z - z) < R0 + 3 + (e.R || 0) * .5) return null;   // nor under a big crown
      }
    }
    if (kind === 'wreck') {   // a wreck lies on a sea beach: the sea is near
      let sea = false; for (let i = 0; i < 16 && !sea; i++) { const a = i / 16 * TAU; T.at(x + Math.cos(a) * 34, z + Math.sin(a) * 34); if (T.sea) sea = true; }
      if (!sea) return null;
    }
    const o = { kind, x, z, y: kind === 'spring' || kind === 'well' ? lo : y, r: R0, d, b, belv: sem && kind === 'moongate' && (prom >= 10 || waterVista) ? 1 : 0, seed: (gx * 2654435761) ^ (gz * 40503) ^ s, v: H(5), parts: null };
    this.shape(o, H);
    return o;
  },
  // the parts of a thing, laid out once (positions relative to the centre, in the frame turned by d)
  shape(o, H) {
    const k = o.kind, v = o.v, P = o.parts = [];
    if (k === 'fairy') { const rr = 4.5 + v * 2.5, n = 11 + Math.floor(H(6) * 5); o.rr = rr; for (let i = 0; i < n; i++) { const a = (i + H(10 + i) * .45) / n * TAU, q = rr + (H(30 + i) - .5) * .9; P.push([Math.round(Math.cos(a) * q), Math.round(Math.sin(a) * q), 1 + (H(50 + i) < .3 ? 1 : 0), H(70 + i) < .75 ? 0 : 1]); } }
    else if (k === 'henge') { const rr = 10 + v * 4, n = 10 + Math.floor(H(6) * 4); o.rr = rr;
      for (let i = 0; i < n; i++) { const a = i / n * TAU + H(7) * TAU, hh = 9 + Math.floor(H(10 + i) * 4), down = H(30 + i) < .18; P.push([Math.round(Math.cos(a) * rr), Math.round(Math.sin(a) * rr), down ? 0 : hh, a, down ? 1 : 0]); }
      o.lint = []; for (let i = 0; i + 1 < n; i += 3) { const A = P[i], B = P[i + 1]; if (A[4] || B[4]) continue; const hh = Math.min(A[2], B[2]); A[2] = B[2] = hh; o.lint.push([A[0], A[1], B[0], B[1], hh]); } }
    else if (k === 'ruin') { o.w = 10 + Math.floor(v * 4); o.l = 7 + Math.floor(H(6) * 3); o.gap = H(7) < .5 ? 1 : -1; }
    else if (k === 'camp') { for (let i = 0; i < 3; i++) { const a = (i / 3 + H(10 + i) * .15) * TAU + H(6) * TAU; P.push([Math.cos(a) * 5.5, Math.sin(a) * 5.5, a + Math.PI / 2]); } }
    else if (k === 'spring') o.rr = 3.6 + v * 2;
    else if (k === 'wreck') { o.len = 12 + Math.floor(v * 4); o.wd = 4.5 + H(6) * 1.2; o.tilt = H(7) < .5 ? 1 : -1; }
    else if (k === 'cairn') o.n = 7 + Math.floor(v * 4);
  },
  // block ids of the odds (asked for lazily: the order of the palette is part of the saves)
  pal(L) {
    if (L._odp) return L._odp; const b = (m, c) => L.bid(m, c);
    return L._odp = { ring: b(MAT.grass, '#3f8a34'), stem: b(MAT.plain, '#efe6d0'), capR: b(MAT.plain, '#d8352f'), capB: b(MAT.plain, '#b07a45'),
      ant: b(MAT.dirt, '#8a5a2e'), ant2: b(MAT.dirt, '#6b4424'), antD: b(MAT.plain, '#1a120c'),
      st: [b(MAT.stone, '#8e8a82'), b(MAT.stone, '#a19c92'), b(MAT.stone, '#77736c')], cs: [b(MAT.stone, '#c2baa8'), b(MAT.stone, '#d8d0bf'), b(MAT.stone, '#a9a090')], lich: b(MAT.stone, '#8a9a6e'), moss: b(MAT.grass, '#4f7d38'),
      wood: b(MAT.wood, '#6e4a2e'), roof: b(MAT.wood, '#5a3b24'), rope: b(MAT.plain, '#c9b07a'), buck: b(MAT.metal, '#6a6a70'), well: b(MAT.water, '#3a7fa8'),
      wall: [b(MAT.stone, '#948d80'), b(MAT.stone, '#a8a194'), b(MAT.stone, '#7f786c')], beam: b(MAT.wood, '#4a3a2c'),
      ash: b(MAT.sand, '#5d5754'), coal: b(MAT.wood, '#2a211c'), ember: b(MAT.flame, '#ff6a1e'), log: b(MAT.wood, '#6b4a30'), cut: b(MAT.wood, '#c9a46a'),
      hot: b(MAT.water, '#5ccfc2'), crust: b(MAT.stone, '#d6a04a'), crust2: b(MAT.stone, '#e8dcb8'), wet: b(MAT.stone, '#4e5a50'),
      hull: b(MAT.wood, '#c2b49a'), hull2: b(MAT.wood, '#a08f74'), weed: b(MAT.leaves, '#3d6b44'),
      red: b(MAT.plain, '#c8281e'), blk: b(MAT.plain, '#1f1b1b'), slab: b(MAT.stone, '#b8b2a6'), lamp: b(MAT.glow, '#ffd88a') };
  },
  // draw a thing into a column (X0..X1, Z0..Z1): put(x, y, z, id, soft), gh(x, z) — the first free cell over the ground, kp(x, z, y) — keep the cell up to y
  draw(L, o, X0, Z0, X1, Z1, put, gh, kp) {
    const P = this.pal(L), k = o.kind, R = o.r, dc = [1, 0, -1, 0][o.d], ds = [0, 1, 0, -1][o.d], y0 = o.y, sd = o.seed;
    const kept = [], keep = (x, z, y) => { if (kp) kept.push(x, z, y); };   // applied when it is all drawn: a kept cell refuses wild blocks, its own too
    const clr = k === 'fairy' ? 0 : k === 'ants' || k === 'cairn' ? 2 : R - 2;   // the ground cleared of bushes and flowers around it
    for (let z = Math.max(Z0, o.z - R); z <= Math.min(Z1, o.z + R); z++) for (let x = Math.max(X0, o.x - R); x <= Math.min(X1, o.x + R); x++) {
      const dx = x - o.x, dz = z - o.z, u = dx * dc + dz * ds, v = dz * dc - dx * ds, d = Math.hypot(dx, dz), g = gh(x, z), n = hash2(x, z, sd);
      const fill = (a, b, id) => { for (let Y = a; Y < b; Y++) put(x, Y, z, id); };
      if (k === 'fairy') {
        if (Math.abs(d - o.rr) < .8 && n < .8) put(x, g - 1, z, P.ring);
        for (const m of o.parts) if (m[0] === dx && m[1] === dz) { fill(g, g + m[2], P.stem); put(x, g + m[2], z, m[3] ? P.capB : P.capR); }
      }
      else if (k === 'ants') {
        const q = 1 - d / 4.6; if (q <= 0) continue; const t = y0 + Math.round(5.2 * Math.pow(q, .9));
        for (let Y = Math.min(g, y0); Y < t; Y++) put(x, Y, z, hash2(x + Y * 31, z, sd) < .22 ? P.ant2 : P.ant);
        if (n < .12) put(x, t, z, P.antD, true); keep(x, z, t + 2);
      }
      else if (k === 'cairn') {
        for (let i = 0; i < o.n; i++) {   // flat stones piled up, each a little smaller and a little off the one under it
          const rr = i < 2 ? 2.8 - i * .3 : Math.max(.7, 2.5 - i * .22), ox = Math.round((hash2(i, 1, sd) - .5) * 1.2 * Math.min(i, 2) / 2), oz = Math.round((hash2(i, 2, sd) - .5) * 1.2 * Math.min(i, 2) / 2);
          if (Math.hypot(dx - ox, dz - oz) < rr) { const Y = y0 + i; if (i === 0) fill(Math.min(g, y0), y0 + 1, P.cs[0]); else put(x, Y, z, P.cs[(i + (n < .5 ? 1 : 0)) % 3]); }
        }
        if (d < 3) keep(x, z, y0 + o.n + 1);
      }
      else if (k === 'henge') {
        for (const s of o.parts) {
          if (!s[4]) {   // a standing stone: 2 × 3 cells across the ring, tapering at the top
            const ca = Math.cos(s[3]), sa = Math.sin(s[3]), a = Math.round((dx - s[0]) * ca + (dz - s[1]) * sa), t = Math.round(-(dx - s[0]) * sa + (dz - s[1]) * ca);
            if (a >= 0 && a <= 1 && t >= -1 && t <= 1) { const top = y0 + s[2] - (Math.abs(t) === 1 && n < .6 ? 1 : 0); fill(Math.min(g, y0) - 1, top, P.st[(s[2] + a) % 3]); if (n < .35) put(x, top - 1, z, P.lich); keep(x, z, top + 2); }
          } else {         // a fallen one lies along the ring
            const ca = Math.cos(s[3] + Math.PI / 2), sa = Math.sin(s[3] + Math.PI / 2), a = (dx - s[0]) * ca + (dz - s[1]) * sa, t = -(dx - s[0]) * sa + (dz - s[1]) * ca;
            if (a >= -1 && a <= 9 && Math.abs(t) <= 1.2) { fill(Math.min(g, y0), y0 + 2, P.st[1]); if (n < .4) put(x, y0 + 2, z, P.moss, true); keep(x, z, y0 + 3); }
          }
        }
        for (const l of o.lint) {   // lintels lie across the tops of two standing stones
          const ex = l[2] - l[0], ez = l[3] - l[1], L2 = ex * ex + ez * ez, w = Math.max(0, Math.min(1, ((dx - l[0]) * ex + (dz - l[1]) * ez) / L2)), px = l[0] + ex * w, pz = l[1] + ez * w;
          if (Math.hypot(dx - px, dz - pz) < 1.3) { fill(y0 + l[4], y0 + l[4] + 2, P.st[2]); keep(x, z, y0 + l[4] + 3); }
        }
        if (Math.abs(u) <= 2 && Math.abs(v) <= 1) { fill(Math.min(g, y0), y0 + 2, P.slab); keep(x, z, y0 + 3); }   // the stone in the middle
      }
      else if (k === 'well') {
        if (d < 1.7) { fill(y0 - 9, y0 - 2, P.well); fill(y0 - 2, Math.max(g, y0 + 3), 0); put(x, y0 - 10, z, P.st[2]); }
        else if (d < 3) { fill(Math.min(g, y0) - 9, y0 + 3, P.st[(n * 3) | 0]); if (n < .2) put(x, y0 + 3, z, P.moss); }
        if (Math.abs(u) === 3 && v === 0) fill(Math.min(g, y0), y0 + 10, P.wood);         // two posts on the rim
        if (Math.abs(u) <= 3 && v === 0) put(x, y0 + 8, z, P.wood);                       // the windlass
        if (Math.abs(u) <= 4 && Math.abs(v) <= 2) fill(y0 + 10, y0 + 11 + (2 - Math.abs(v)), P.roof);   // a little gable roof
        if (u === 0 && v === 0) { fill(y0 + 5, y0 + 8, P.rope); put(x, y0 + 4, z, P.buck); }        // the rope and the bucket
        if (d < 4) keep(x, z, y0 + 13);
      }
      else if (k === 'ruin') {
        const W = o.w, D = o.l, au = Math.abs(u), av = Math.abs(v);
        if (au > W || av > D) continue;
        const edge = au >= W - 1 || av >= D - 1;
        if (edge) {
          const p = av >= D - 1 ? u + W * (v > 0 ? 3 : 1) : v + D * (u > 0 ? 2 : 4);   // a place along the walls
          let hh = Math.round(2 + 11 * vnoise(p / 6, 3.3, sd & 0xffff) * vnoise(p / 17, 1.7, (sd >> 8) & 0xffff) * 1.6);
          if (u * o.gap >= W - 1 && av < D - 1) hh = Math.max(hh, 9 + Math.round((D - av) * .9));   // the gable end stands highest
          if (v === -(D - 1) || v === -D) { if (au <= 2) hh = 0; }                         // the doorway
          if (hh > 0) {
            let top = y0 + hh; fill(Math.min(g, y0) - 1, top, P.wall[(n * 3) | 0]);
            for (let Y = y0 + 4; Y < y0 + 7 && Y < top - 1; Y++) if (av >= D - 1 && (au % 6 === 3 || au % 6 === 4) && au < W - 2) put(x, Y, z, 0);   // windows
            if (n < .52) put(x, top, z, P.moss);
            // Climbing ivy & wild vines reclaiming the ruined cottage walls
            if (o.b !== 1 && o.b !== 2 && n > .62) {
              const vh = Math.min(hh, 2 + ((n * 29) % 8 | 0));
              for (let Y = y0; Y < y0 + vh; Y++) if (hash2(x + Y * 7, z, sd + 3) < .65) put(x, Y, z, P.weed);
            }
            keep(x, z, top + 2);
          }
        } else {
          // A gnarled tree growing right out of the reclaimed ruined cottage interior!
          const tx = Math.round(o.gap * (W - 4)), tz = Math.round(D - 4), td = Math.hypot(u - tx, v - tz);
          if (u * o.gap <= -(W - 4) && av <= 1) { fill(Math.min(g, y0), y0 + 13, P.wall[2]); if (n < .5) put(x, y0 + 13, z, P.moss); keep(x, z, y0 + 15); }   // the chimney stack of the hearth
          else if (o.b !== 1 && o.b !== 2 && td < 4.2) {
            // 6-connected gnarled trunk + supporting boughs + soft leafy crown so zero solid voxels ever float!
            if (Math.abs(u - tx) <= 1 && Math.abs(v - tz) <= 1 && Math.abs(u - tx) + Math.abs(v - tz) <= 1) {
              fill(Math.min(g, y0), y0 + 11, P.wood);
            } else if ((u === tx && Math.abs(v - tz) <= 2) || (v === tz && Math.abs(u - tx) <= 2)) {
              put(x, y0 + 9, z, P.wood);
            }
            const ch = Math.max(1, Math.round(3.6 * Math.sqrt(Math.max(0, 1 - (td / 4.2) ** 2))));
            for (let Y = y0 + 9; Y < y0 + 10 + ch; Y++) put(x, Y, z, P.weed, true);
            keep(x, z, y0 + 11 + ch);
          }
          else if (n < .1) put(x, g, z, P.wall[((n * 40) | 0) % 3], true);                  // rubble
          else if (n > .88 && o.b !== 1 && o.b !== 2) put(x, g, z, P.moss, true);           // mossy floor
          else if (v === 1 && au < W - 4 && u * o.gap > -2) put(x, g, z, P.beam, true);  // a fallen beam
        }
      }
      else if (k === 'camp') {
        if (d < 1.6) { put(x, g - 1, z, P.ash); if (d < 1) put(x, g, z, P.ember); else if ((dx + dz) & 1) put(x, g, z, P.coal); keep(x, z, g + 3); }
        else if (d < 2.7) { if (n < .75) put(x, g, z, P.st[(n * 4 | 0) % 3]); keep(x, z, g + 2); }
        for (const s of o.parts) {   // logs to sit on around the fire
          const ca = Math.cos(s[2]), sa = Math.sin(s[2]), a = (dx - s[0]) * ca + (dz - s[1]) * sa, t = -(dx - s[0]) * sa + (dz - s[1]) * ca;
          if (Math.abs(a) <= 2.5 && Math.abs(t) <= .9) { fill(Math.min(g, y0), y0 + 2, Math.abs(a) > 2 ? P.cut : P.log); keep(x, z, y0 + 3); }
        }
      }
      else if (k === 'spring') {
        const rr = o.rr;
        if (d < rr) { put(x, y0 - 4, z, P.crust); fill(y0 - 3, y0, P.hot); fill(y0, Math.max(g, y0 + 1), 0); keep(x, z, y0 + 3); }
        else if (d < rr + 1.4) { fill(Math.min(g, y0) - 4, y0, n < .5 ? P.crust : P.crust2); if (n < .45) put(x, y0, z, P.st[(n * 6 | 0) % 3]); else if (g > y0) fill(y0, g, 0); keep(x, z, y0 + 2); }
        else if (d < rr + 3.5) { put(x, g - 1, z, n < .5 ? P.wet : P.crust2); if (n < .1) put(x, g, z, P.st[0], true); }
      }
      else if (k === 'wreck') {   // a wooden boat half sunk in the sand, heeled over: shell planks with gaps, ribs, the stem post, a broken mast
        const Lh = o.len, Wd = o.wd, au = Math.abs(u), av = Math.abs(v), t = o.tilt;
        if (au > Lh + 2 || av > Wd + 1) {
          if (u === 2 && v * t > Wd + 2 && v * t <= Wd + 12) { put(x, g, z, P.hull2); keep(x, z, g + 2); }   // the rest of the mast lies on the sand
          continue;
        }
        const e = au / (Lh + .5), half = Wd * Math.sqrt(Math.max(0, 1 - Math.pow(e, u > 0 ? 2 : 4)));
        const gun = y0 + 5 + Math.round(2.5 * e * e) + Math.round(t * v / Wd * 1.5);   // the gunwale: higher at both ends (sheer), lower on the side it heels to
        if (u >= Lh && u <= Lh + 1 && v === 0) { fill(Math.min(g, y0) - 2, gun + 3 - (u - Lh), P.hull2); keep(x, z, gun + 5); continue; }   // the stem post
        if (av > half + .5) continue;
        const bot = y0 - 2 + Math.round(av * av / (Wd * Wd) * 3), rib = (u & 3) === 0 && au < Lh - 1;
        if (av >= half - .8) {   // the shell
          const gone = !rib && n < .28 && au < Lh - 2, top = rib ? gun + 1 : gone ? Math.max(bot + 1, y0 + Math.round(n * 8)) : gun;
          for (let Y = bot; Y < top; Y++) put(x, Y, z, Y <= y0 && hash2(x, Y, sd) < .25 ? P.weed : (Y + (rib ? 1 : 0)) & 1 ? P.hull : P.hull2);
          keep(x, z, top + 2);
        } else {
          put(x, Math.max(bot, y0 - 2), z, P.hull2);                                        // the bottom boards
          if (g < y0 - 1) fill(g, y0 - 1, L.B.sand);                                      // sand drifted in
          if (rib) put(x, gun - 1, z, P.hull2);                                            // a thwart across
          if (u === 0 && v === 0) fill(y0 - 1, y0 + 7, P.hull2);                           // the stump of the mast
          keep(x, z, gun + 2);
        }
      }
      else if (k === 'moongate') {   // a round opening in a slab of wall that frames the view (the moon gates of Chinese gardens)
        const au = Math.abs(u), av = Math.abs(v), hole = y => u * u + (y - y0 - 5) * (y - y0 - 5) <= 29;   // 11 cells across, its foot at the ground
        if (au <= 7 && av === 0) {
          for (let y = Math.min(g, y0) - 1; y <= y0 + 12; y++) { const r = Math.hypot(u, y - y0 - 5); if (y < y0 || !hole(y) && (y <= y0 + 5 || r <= 8.3)) put(x, y, z, y >= y0 && r <= 6.4 ? P.slab : P.wall[1]); }   // the frame of the ring is dressed stone
        }
        if (au <= 1 && av <= 9) put(x, g - 1, z, P.slab);   // the stone path through the gate
        if (o.belv && v >= 5 && v <= 8 && au <= 4) put(x, g - 1, z, P.slab);   // flush stone viewing terrace facing the vista
        if (au === 4 && av === 6) { fill(Math.min(g, y0), y0 + 3, P.slab); put(x, y0 + 3, z, P.lamp); put(x, y0 + 4, z, P.slab); }   // a pair of stone lanterns
        if (au <= 8 && av <= 9) keep(x, z, au <= 7 && av <= 1 ? y0 + 16 : g + 2);
      }
    }
    for (let i = 0; i < kept.length; i += 3) kp(kept[i], kept[i + 1], kept[i + 2]);
    if (kp && clr) for (let z = Math.max(Z0, o.z - clr - 4); z <= Math.min(Z1, o.z + clr + 4); z++) for (let x = Math.max(X0, o.x - clr - 4); x <= Math.min(X1, o.x + clr + 4); x++) { const e = Math.hypot(x - o.x, z - o.z); if (e <= clr + 4) kp(x, z, gh(x, z) + (e <= clr + 1 ? 14 : 1)); }   // no bushes in it, no flowers around it (after it is drawn: kept cells refuse wild blocks)
  },
  // NO LAND IS MADE IN A FRAME: the things of a block of ODD.B × ODD.B cells are a fact of the seed (Facts 'odds'). Finding the thing
  // of a cell reads the land, the ways, the settlement, the homes of the animals and the trees round its place (make), and each of
  // those looks further than the cell. block(): what a worker works out, one entry a cell; take(): the same put here; told(): are
  // the blocks of the box known here? Who names the thing by the walker in a frame (label) asks first and says nothing meanwhile.
  block(T, bx, bz) { const B = ODD.B, o = []; for (let dz = 0; dz < B; dz++) for (let dx = 0; dx < B; dx++) o.push(this.cell(T, bx * B + dx, bz * B + dz) || null); return o; },
  has(T, bx, bz) { const B = ODD.B, M = T._odc; if (!M) return false; for (let dz = 0; dz < B; dz++) for (let dx = 0; dx < B; dx++) if (!M.has((bx * B + dx + 32768) * 65536 + (bz * B + dz + 32768))) return false; return true; },
  take(T, bx, bz, r) {
    if (!r) return; const B = ODD.B, M = T._odc || (T._odc = new Map());
    for (let dz = 0; dz < B; dz++) for (let dx = 0; dx < B; dx++) { const key = (bx * B + dx + 32768) * 65536 + (bz * B + dz + 32768); if (!M.has(key)) M.set(key, r[dz * B + dx] || null); }
  },
  told(T, x0, z0, x1, z1, page) {
    if (!page && !(!IN_WORKER && typeof Facts !== 'undefined' && Facts.w && Facts.w.T === T && Facts.w.pid && typeof LodPool !== 'undefined' && LodPool.ok)) return true;
    const G = ODD.G * ODD.B; let all = true;
    for (let bz = Math.floor(z0 / G); bz <= Math.floor(z1 / G); bz++) for (let bx = Math.floor(x0 / G); bx <= Math.floor(x1 / G); bx++) {
      if (this.has(T, bx, bz)) continue;
      const r = Facts.get('odds', bx, bz); if (r === undefined) all = false; else this.take(T, bx, bz, r);
    }
    return all;
  },
  // the name of the thing the walker is near (within about 3 m of its edge), or ''
  label(T, x, z) {
    const G = ODD.G, cx = Math.floor(x / G), cz = Math.floor(z / G);
    if (!this.told(T, (cx - 1) * G, (cz - 1) * G, (cx + 2) * G - 1, (cz + 2) * G - 1)) return '';
    for (let gz = cz - 1; gz <= cz + 1; gz++) for (let gx = cx - 1; gx <= cx + 1; gx++) {
      const o = this.cell(T, gx, gz); if (o && Math.hypot(x - o.x, z - o.z) <= o.r + 16) { const K = ODD_KIND[o.kind]; return K[0] + ' ' + K[1]; }
    }
    return '';
  },
  // the nearest thing of a kind (and ok(o) if given) — tests and screenshots: walks the grid in rings, not used by the game
  near(T, kind, x, z, R = 3000, ok = null) {
    const G = ODD.G, cx = Math.floor(x / G), cz = Math.floor(z / G), n = Math.ceil(R / G);
    let best = null, bd = 1e9;
    for (let ring = 0; ring <= n; ring++) {
      for (let gz = cz - ring; gz <= cz + ring; gz++) for (let gx = cx - ring; gx <= cx + ring; gx++) {
        if (Math.max(Math.abs(gx - cx), Math.abs(gz - cz)) !== ring) continue;
        const o = this.cell(T, gx, gz); if (!o || (kind && o.kind !== kind) || (ok && !ok(o))) continue; const dd = Math.hypot(o.x - x, o.z - z); if (dd < bd) { bd = dd; best = o; }
      }
      if (best && bd < (ring - 1) * G) break;
    }
    return best;
  },
};

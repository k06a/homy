// ---------- multistorey car parks of planned towns ----------
// A car park of three to six storeys stands in the centre and the business quarter of a city, and in some towns: decks with a ramp lane along one
// side, entered from the street it faces. Everything is boxes of the plan (34_settle.js), so it is plain voxels to walk and drive on.
//
// The plan of one garage, a — cells along the street front, b — cells into the lot from the front, n stalls in each row:
//
//      a: 0 | 1 … 12    | 13   | 14 … 35 | 36 … 47 | 48 … 69 | 70          (a narrow garage has one row: 14 … 25 the aisle, 26 … 47 the row, 48 the wall)
//         wall  ramp lane  core   row A     aisle     row B     wall
//      b: 0 the front wall (open at the street level) · 1 … 12 the front cross aisle · 13 … 12 + 12n the stalls · 12 cells of the back cross aisle · the back wall
// The ramp lane is one straight ramp per storey, all of them stacked: ramp k climbs from deck k at the front to deck k + 1 at the back. A car comes in
// at the front, takes the ramp, turns into the back aisle of the next deck, drives down the middle aisle to the front and takes the next ramp; the
// last ramp ends on the roof, which is parked on too. A stair tower with a big P stands at the front corner.
// Stalls are filled with standing cars as the garage comes into view (Town.garages): which and how many follows from the hour and the day.
const GAR_H = 14;   // cells from deck to deck: a van is 11 tall with its roof box, the ramp of 1 cell above it leaves 13
const GAR_ACC = ['#f2c14e', '#2f6fd8', '#e8604c', '#3aa0a0', '#63c74d', '#e8862a'];   // the stripe along the parapets
const GAR_ASK = 6;   // the models of so many of its cars are asked of the workers at once
const GAR_MS = 4;   // ms of filling car parks with cars per frame (see cars)
// the letter P, 5 × 7, top row first
const GAR_P = ['11110', '10001', '10001', '11110', '10000', '10000', '10000'];

const Garage = {
  pend: null,   // [plan, settlement, hour, day, bucket] while a car park is still being filled (see cars)
  // the layout of a garage with one or two rows of n stalls
  // the measures of a layout: RL the last cell of the ramp lane (the core wall is at RL + 1), RW the depth of a row of stalls, AI the aisle
  // between the rows, PIT the width of a stall, FA / BA the front and the back cross aisles. On the
  // scale of the 2.1 m car and the 3.2 m bus (build/scale.mjs): stalls 2.8 m wide and 5.2 m deep, a 4.4 m aisle, a 3.2 m ramp lane
  dims(two, n) {
    const q = { RL: 16, RW: 26, AI: 22, PIT: 14, FA: 20, BA: 20 };
    const CO = q.RL + 1, D = q.FA + q.PIT * n + q.BA + 2;
    return Object.assign(q, two ? { two, n, CO, W: CO + 2 * q.RW + q.AI + 2, D, A: [CO + 1, CO + q.RW], I: [CO + q.RW + 1, CO + q.RW + q.AI], B: [CO + q.RW + q.AI + 1, CO + 2 * q.RW + q.AI] }
      : { two, n, CO, W: CO + q.AI + q.RW + 2, D, A: null, I: [CO + 1, CO + q.AI], B: [CO + q.AI + 1, CO + q.AI + q.RW] });
  },
  // which quarters get one and where: beside a street a car can drive, the front towards it. o: { place, A, m, S, segs, resat, clear } of Settle.plan
  // (a generator: a step of the plan ends after the fronts of a quarter are listed and after every few places tried, Settle.step)
  *planG(P, s, o) {
    P.garages = [];
    const R = RNG((s.seed ^ 0x6a7a9e) >>> 0), city = s.kind === 2, old = P.urb.old, m = o.m, S = o.S, LIM = LSY - 12 - s.y;
    const kmax = Math.floor((LIM - 20) / GAR_H); if (kmax < 2 || !city && (s.style === 'rustic' || s.style === 'tropic')) return;   // no garage in a farm village or a stilt town
    let left = city ? 3 : 1;
    const shapes = []; for (const two of [1, 0]) for (let n = 6; n >= 4; n--) shapes.push(this.dims(two, n));
    const tried = new Set();
    for (const zn of P.zones.concat(city ? P.zones : [])) {   // a city that found no room where it wanted one takes the first quarter that has it
      if (!left || tried.has(zn) && P.garages.length) break;
      const p = tried.has(zn) ? 1 : zn.role === 'core' ? (city ? 1 : old ? .35 : .8) : zn.role === 'work' ? (city ? 1 : .5) : zn.role === 'fun' ? .5 : 0;
      if (R() >= p) { tried.add(zn); continue; }
      if (tried.has(zn) && zn.role !== 'res') continue; tried.add(zn);
      const C = [];
      for (const [ax, az, bx, bz, w, sw, len] of o.segs) {
        if (w < 4) continue; const ux = (bx - ax) / len, uz = (bz - az) / len;
        for (let t = Math.min(10, len / 2); t < len; t += 12) for (const sd of [1, -1]) {
          const off0 = w + sw + 4, px = Math.round(ax + ux * t - uz * off0 * sd), pz = Math.round(az + uz * t + ux * off0 * sd);
          if (px < 8 || pz < 8 || px >= S - 8 || pz >= S - 8 || P.zoneAt(px, pz) !== zn) continue;
          C.push([Math.hypot(px - zn.lx, pz - zn.lz) + R() * 60 + (w < 5 ? 40 : 0), ax + ux * t, az + uz * t, -uz * sd, ux * sd, w + sw + 4]);
        }
      }
      C.sort((a, b) => a[0] - b[0]); yield 'garages';
      fit: for (const sh of shapes) for (let i = 0; i < C.length && i < 90; i++) {
        if ((i & 15) === 15) yield 'garages';
        const q = C[i], off = q[5] + (sh.D >> 1), px = Math.round(q[1] + q[3] * off), pz = Math.round(q[2] + q[4] * off);
        if (px < 8 || pz < 8 || px >= S - 8 || pz >= S - 8 || m[pz * S + px]) continue;
        const r = o.place(px, pz, sh.W, sh.D, 3, 1); if (!r || !this.reach(P, r, sh.I[1], sh.RL)) continue;
        this.build(P, s, o, r, sh, R.int(city ? (zn.role === 'core' ? 4 : 3) : 2, city ? 5 : 3), zn, R, kmax); left--; C.done = 1; break fit;
      }
      // winding streets seldom leave a straight front: any free place of the quarter that sees a street will do
      yield 'garages';
      if (!C.done) fit2: for (let i = 0; i < 160; i++) {
        if ((i & 15) === 15) yield 'garages';
        const a = R() * TAU, rr = R() * 150, px = Math.round(zn.lx + Math.cos(a) * rr), pz = Math.round(zn.lz + Math.sin(a) * rr);
        if (px < 8 || pz < 8 || px >= S - 8 || pz >= S - 8 || m[pz * S + px] || P.zoneAt(px, pz) !== zn) continue;
        for (const sh of shapes) { const r = o.place(px, pz, sh.W, sh.D, 3, 1); if (r && this.reach(P, r, sh.I[1], sh.RL)) { this.build(P, s, o, r, sh, R.int(city ? (zn.role === 'core' ? 4 : 3) : 2, city ? 5 : 3), zn, R, kmax); left--; break fit2; } }
      }
    }
    o.resat(1);
  },

  // how far the street is from the front of lot r (local cells) straight out of both ways in (the ramp lane at a = 6 and the aisle ending at a = i1):
  // the cells to pave, 0 — no street there (a lot may face a park too), or something built stands in the way
  reach(P, r, i1, rl = 12) {
    const m = P.m, S = P.S, FX = [0, 1, 0, -1], FZ = [-1, 0, 1, 0]; let d = 0;
    for (const a of [rl >> 1, i1 - 5]) {
      const [x0, z0] = r.dir === 0 ? [r.x0 + a, r.z0] : r.dir === 1 ? [r.x1, r.z0 + a] : r.dir === 2 ? [r.x0 + a, r.z1] : [r.x0, r.z0 + a]; let k = 1;
      for (; k <= 14; k++) { const x = x0 + FX[r.dir] * k, z = z0 + FZ[r.dir] * k; if (x < 0 || z < 0 || x >= S || z >= S) return 0; const v = m[z * S + x]; if (v === SM.ROAD || v === SM.LINE) break; if (v === SM.BLD || v === SM.WATER || v === SM.PARK || v === SM.FIELD || v === SM.FIELD2) return 0; }
      if (k > 14) return 0; d = Math.max(d, k - 1);
    }
    return d;
  },
  // the garage of layout g on lot r0 (local cells, r0.dir — the side towards the street), K decks above the street level
  build(P, s, o, r0, g, K, zn, R, kmax) {
    K = Math.min(K, kmax);
    const A = o.A, G = A.gar, L = P.L, I = P.I, H = GAR_H, r = G.W(r0), dir = r.dir, n = g.n, Wa = g.W, Db = g.D, we = Wa - 1, m = P.m, S = P.S, { RL, CO, PIT, FA, BA } = g, bs = FA + 1 + PIT * n, lb = j => FA + 1 + PIT * j, cb = j => lb(j) + (PIT >> 1);   // lb: the line before stall j, cb: its middle
    const [i0, i1] = g.I, [b0, b1] = g.B, ta = Wa - 13, mid = (i0 + i1) >> 1;
    const F = (a, b) => G.front(r, dir, a, -b), Fl = (a, b) => G.front(r0, dir, a, -b);
    const bx = (a0, c0, y0, a1, c1, y1, id, lod) => { const p = F(a0, c0), q = F(a1, c1); A.box(p[0], y0, p[1], q[0], y1, q[1], id, lod); };
    const deck = L.bid(MAT.concrete, '#9c9a94'), wall = L.bid(MAT.concrete, '#c4c1b9'), acc = L.bid(MAT.plain, R.pick(GAR_ACC)), line = I.line, lit = I.lit, dark = I.dark;
    const blue = L.bid(MAT.plain, '#2f6fd8'), white = I.white, yel = L.bid(MAT.plain, '#f2c14e');
    const rise = b => b <= FA ? 0 : b >= bs ? H : Math.round(H * (b - FA) / (PIT * n + 1));
    // the ground: asphalt inside, a strip of yard around, a drive across the sidewalk to the street
    for (let b = -1; b <= Db; b++) for (let a = -1; a <= Wa; a++) { const p = Fl(a, b); if (p[0] < 0 || p[1] < 0 || p[0] >= S || p[1] >= S) continue; const q = p[1] * S + p[0]; if (a >= 0 && b >= 0 && a < Wa && b < Db) m[q] = SM.LOT; else if (!m[q]) m[q] = SM.YARD; }
    const dk = this.reach(P, r0, i1, RL);
    for (let k = 1; k <= dk; k++) for (let a = 1; a <= i1; a++) { const p = Fl(a, -k); if (p[0] < 0 || p[1] < 0 || p[0] >= S || p[1] >= S) continue; const q = p[1] * S + p[0]; if (m[q] !== SM.ROAD && m[q] !== SM.LINE) m[q] = SM.LOT; }
    if (dk) { const p = Fl(0, -dk), q = Fl(i1 + 1, -1); o.clear(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])); }
    // decks, the stall lines on them and the lamps under them
    const stalls = [], yawA = dir & 1 ? 0 : Math.PI / 2, rows = g.A ? [g.A, g.B] : [g.B];
    for (let k = 0; k <= K; k++) {
      const y = k * H - 1;
      if (k) { bx(1, 1, y, ta - 1, FA, y, deck, 1); bx(ta, 12, y, we - 1, FA, y, deck, 1); bx(CO, FA + 1, y, we - 1, bs - 1, y, deck, 1); bx(1, bs, y, we - 1, Db - 2, y, deck, 1); }
      for (let j = 0; j <= n; j++) { const b = lb(j); if (g.A) bx(g.A[0], b, y, g.A[1] - 1, b, y, line); bx(b0 + 1, b, y, b1, b, y, line); }
      for (let j = 0; j < n; j++) for (const w of rows) { const c = F((w[0] + w[1]) >> 1, cb(j)); stalls.push({ x: c[0] + .5, z: c[1] + .5, y: k * H, k, yaw: yawA }); }
      if (k < K) {
        const yl = (k + 1) * H - 2;
        for (let j = 0; j < n; j++) bx(mid, cb(j), yl, mid, cb(j), yl, lit);
        bx(mid, FA >> 1, yl, mid, FA >> 1, yl, lit); bx(mid, bs + (BA >> 1), yl, mid, bs + (BA >> 1), yl, lit); bx(RL >> 1, bs + (BA >> 1), yl, RL >> 1, bs + (BA >> 1), yl, lit);
        // columns at the ends of the rows, every other stall line
        for (let j = 0; j <= n; j += 2) for (const a of g.A ? [i0 - 1, i1 + 1] : [i1 + 1]) bx(a, lb(j), k * H, a, lb(j), yl, wall);
      }
    }
    // the ramps: ramp k climbs from deck k at the front to deck k + 1 at the back; runs of one height are one box
    for (let k = 0; k < K; k++) for (let b = FA + 1; b < bs;) {
      const h = rise(b); let e = b; while (e + 1 < bs && rise(e + 1) === h) e++;
      const y = k * H - 1 + h; if (y >= 0) bx(1, b, k ? y : 0, RL, e, y, deck, 1);
      bx(0, b, k ? y : 0, 0, e, y + 4, wall, 1); bx(0, b, y + 5, 0, e, y + 5, acc, 1);   // the sloped parapet, the stripe on it
      b = e + 1;
    }
    // the wall between the ramp lane and the stalls, with a lamp every two stalls
    bx(CO, FA + 1, 0, CO, bs - 1, K * H + 3, wall, 1);
    for (let k = 0; k < K; k++) for (let j = 1; j < n; j += 2) bx(CO, lb(j), k * H + 9, CO, lb(j), k * H + 9, lit);
    // parapets with the stripe: every deck, all round (the street level is open at the front)
    for (let k = 0; k <= K; k++) {
      const y0 = k ? k * H : 0, y1 = k * H + 4, yc = k * H + 5;
      const run = (a0, c0, a1, c1) => { bx(a0, c0, y0, a1, c1, y1, wall, 1); bx(a0, c0, yc, a1, c1, yc, acc, 1); };
      run(0, Db - 1, we, Db - 1); run(we, 12, we, Db - 1); run(0, 0, 0, FA); run(0, bs, 0, Db - 1);
      if (k) run(1, 0, ta - 1, 0); else { if (g.A) bx(g.A[0], 0, 0, g.A[1], 0, 2, wall, 1); bx(i1 + 1, 0, 0, ta - 1, 0, 2, wall, 1); }
    }
    bx(1, FA, K * H, RL, FA, K * H + 3, wall, 1);   // on the roof: a railing where the last ramp comes up
    // columns all the way up at the corners and along the sides
    const top = K * H + 5;
    for (const a of g.A ? [0, CO, i0 - 1, i1 + 1] : [0, CO, i1 + 1]) bx(a, 0, 0, a, 0, top, wall, 1);
    for (const a of [0, CO, i1 + 1, we]) bx(a, Db - 1, 0, a, Db - 1, top, wall, 1);
    for (let j = 0; j <= n; j += 2) { bx(we, lb(j), 0, we, lb(j), top, wall, 1); bx(0, lb(j), 0, 0, lb(j), top, wall, 1); }
    bx(0, bs, 0, 0, bs, top, wall, 1);
    // the height bar over the way in (yellow and black) and lamp posts on the roof
    for (let a = 1; a <= i1; a += 2) bx(a, 0, H - 3, Math.min(i1, a + 1), 0, H - 3, (a >> 1) & 1 ? dark : yel);
    for (let j = 1; j < n; j += 2) for (const a of [i0 - 1, i1 + 1]) if (a > CO) { bx(a, lb(j), K * H, a, lb(j), K * H + 9, dark, 1); bx(a, lb(j), K * H + 10, a, lb(j), K * H + 10, lit); }
    // the stair tower at the front corner, with the P on its front
    const t0 = F(ta, 0), t1 = F(we, 11), th = K * H + 14;
    const tv = G.vol(Math.min(t0[0], t1[0]), Math.min(t0[1], t1[1]), Math.max(t0[0], t1[0]), Math.max(t0[1], t1[1]), 0, th, { wl: R.pick(I.walls), fh: H, wp: 5, ww: 2, ws: 4, wh: 8, rt: 'flat', rid: I.slab, k: 1, o: 0, door: dir, dw: 2, acc: 2, par: 1, fl: I.floor, nd: 1 });   // nd: no rooms inside (49_dwell.js)
    G.build([tv]);
    const mir = dir === 0 || dir === 1, py = th - 3;   // a sign is read from the street: seen from outside, a runs to the left for fronts 0 and 1
    bx(ta + 1, -1, py - 16, we - 1, -1, py, blue, 1);
    for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) if (GAR_P[i][j] === '1') { const a = mir ? we - 3 - 2 * j - 1 : ta + 2 + 2 * j; bx(a, -1, py - 2 - 2 * i - 1, a + 1, -1, py - 2 - 2 * i, white, 1); }
    // far away it is one block (the near tiles draw the boxes above)
    const ga = F(0, 0), gb = F(we, Db - 1), lv = G.vol(Math.min(ga[0], gb[0]), Math.min(ga[1], gb[1]), Math.max(ga[0], gb[0]), Math.max(ga[1], gb[1]), 0, K * H + 5, { wl: wall, rt: 'flat', rid: deck, sl: deck, acc: 2, lo: 1 });
    G.build([lv]);
    const c = F(Wa >> 1, Db >> 1);
    P.garages.push({ x: c[0], z: c[1], x0: lv.x0, z0: lv.z0, x1: lv.x1, z1: lv.z1, r, dir, n, W: Wa, D: Db, two: g.two, K, zn: zn.i, stalls, dk, door: F(6, -2) });
  },
  // standing cars on the decks of the garages near p (Town.lots): how full follows from the hour and the quarter, which car from the stall and the day,
  // the same on every device. The upper decks are emptier, the roof the emptiest. h — the hour, D — the day, hb — the 4-hour bucket of the day
  // A car park comes within reach (on foot, or several at once after a fast jump) and is filled a few cars per frame (GAR_MS of work):
  // a car of a look not seen yet draws its model, and forty of them in one frame stalled the game for a second
  cars(P, s, p, h, D, hb) {
    const t0 = now(); this.pend = null;
    for (const g of P.garages) {
      const near = Math.hypot(g.x - p.x, g.z - p.z) < 230;
      if (near && !g.seen) {
        const role = P.zones[g.zn].role, day = h > 7.5 && h < 20.5, f0 = role === 'res' ? (day ? .45 : .8) : day ? (h > 9 && h < 18 ? .9 : .6) : .15;
        let n = g.fn || 0, i = g.fi || 0, from = -1, fn = 0, ask = 0; const L = g.ord || (g.ord = g.stalls.map((q, i) => [hash2(q.x * 3 + q.k, q.z, 57), i]).sort((a, b) => a[0] - b[0]).map(e => g.stalls[e[1]]));   // a fixed shuffle: the limit leaves gaps on every deck, not empty upper ones
        for (; i < L.length && n + ask < 40; i++) {
          if (now() - t0 > GAR_MS) break;
          const q = L[i], sd = (hash2(q.x + q.k * 131, q.z, 79 + D) * 4294967296) >>> 0, o = Town.owed; if (hash2(q.x * 3 + q.k, q.z, 913 + hb) >= f0 * (1 - .5 * q.k / (g.K + 1))) continue;
          if (Town.still(sd, q.x, q.z, s.y + q.y, q.yaw) || Town.cars.some(k => k.seed === sd)) n++;
          else if (Town.owed > o) { if (from < 0) { from = i; fn = n; } if (++ask >= GAR_ASK) break; }   // (its model is asked of a worker, and those of the next few: from here again in the next frames)
        }
        if (from >= 0 || i < L.length && n + ask < 40) { g.fi = from >= 0 ? from : i; g.fn = from >= 0 ? fn : n; this.pend = [P, s, h, D, hb]; continue; }   // the rest in the next frames (Town.update calls again while pend)
      }
      g.fi = g.fn = 0; g.seen = near;
    }
  },
  // a point of garage g in its own cells (a along the front, b into it, see the plan above) → world cell [x, z]
  pt(g, a, b) { return [g.dir === 3 ? g.r.x0 + b : g.dir === 1 ? g.r.x1 - b : g.r.x0 + a, g.dir === 0 ? g.r.z0 + b : g.dir === 2 ? g.r.z1 - b : g.r.z0 + a]; },
  // the garage at a world cell (null: none)
  at(P, x, z) { if (P.garages) for (const g of P.garages) if (x >= g.x0 && x <= g.x1 && z >= g.z0 && z <= g.z1) return g; return null; },
};

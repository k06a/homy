// ---------- the cars of the roads beyond the circle of the living ones ----------
// A living car (Town.cars: physics, a crew, a model of its own) is kept only within some 90 m of the player, and was drawn only within
// some 65 m. The roads are seen for a kilometre and more, so the world showed far more road than cars. The traffic of a road is a stream
// of the world clock (Town.rdTraffic): where car j of a lane is now follows from the seed and the clock alone (Town.rdAt). So the cars far
// away need no physics, no memory and nothing over the net: every frame their places are worked out anew and each is drawn as a few boxes
// (the body, the cabin with its glass, the wheels; after dark its lamps), all of them in one draw (Motes).
//  · The same car all the way. The boxes are laid out from the description the real car is built from (CAR.make of the same look: its
//    length, width, belt line, roof, where the screens stand, the axles) and in the same paint (Town.paintOf). Where a car comes into the
//    circle, rdTraffic makes the living one at that very place and the boxes go; where a living car leaves the circle, the boxes go on.
//  · Detail by what the eye can still see (cells per pixel at the car's distance, from the projection): wheels, glass and two lamps a side
//    while a wheel is a pixel and a half; the body and the cabin while the cabin is a pixel; one box while the car is a pixel; after dark
//    its lamps stay as far as the road is drawn (a lamp never gets smaller than a pixel: far head lights are seen in life too).
//  · Light on the frame. The dear thing would be to work every car of every lane out again each frame, so a frame does only what can be
//    seen to change: (1) a car beyond the reach is left alone until it can have come within it (the furthest a car and the player may
//    have moved since: one comparison a frame); (2) a car's place in its lane's table of times is found from where it stood the frame
//    before, not searched for anew (Town.rdGo); (3) the cars are kept in four sets by distance, filled anew every frame, every 2nd,
//    4th and 8th: a set is filled that seldom only where the way a car goes meanwhile stays under RDFAR.lag of a pixel (from the
//    projection and the frame time), so the nearer cars move every frame and a car at the horizon eight times less often, with
//    nothing to see of it; the handover with the living cars is always in the set of every frame. The lanes around are listed every
//    two seconds, a lane's cars every second and a half. The height of a far road (its profile: 10 to 20 ms a road) comes from a
//    worker (LodPool.roadH), and with it the islands of its roundabouts, which the lanes go round (both follow from the plans of its
//    junctions: 2 to 3 ms a road, 60 ms at an interchange); a road with no heights yet has no cars yet. A device with no workers takes one road every few seconds.
const RDFAR = {
  small: 2600, big: 9000,   // how far out the cars are drawn at most: a device with little memory, the others (cells; and never beyond the far plane)
  scan: 2, re: 1.5,         // the roads around are listed, a lane's cars are listed: every so many seconds
  adopt: 1,                 // lanes taken in per frame (their paths are laid then: 0.4 ms a lane, a long one up to 6 ms)
  bud: 1.2,                 // …and the time a frame may give to lanes and cars new to it (ms; only that work is timed): no lane is taken in after it, no table of a car made
  near: 2, mid: 3.5, end: 18,   // cells per pixel up to which a car has its wheels · its cabin · is drawn at all by day
  hys: 40,                  // a car of the stream that could not be made stays this far into the circle before it goes
  due: 8,                   // …or this many seconds while its living car is being made (its model comes from a worker)
  dy: -.5,                  // the wheels stand this far from the height of the road's profile (the living cars stand on whole cells, the profile runs half a cell above them on the mean)
  own: 3,                   // with no worker: a road's heights are worked out here once in so many seconds
  wait: 20,                 // a worker's answer is given up after so many seconds
  per: [1, 2, 4, 8], ph: [0, 1, 2, 5],   // the four sets by distance: filled anew every so many frames, each on frames of its own
  lag: .75, vref: 45,       // …a set is that slow only where a car (vref cells a second) moves less than lag pixels meanwhile
  cap: [2000, 1200, 1200, 1600],   // boxes a set holds (half of it on a device with little memory)
  vk: 1.3,                  // the fastest a car of a lane goes, as a share of the lane's pace (the brisk driver on an open stretch: Town.rdTab)
};
const RdFar = {
  on: true, w: null, sets: null, nb: [0, 0, 0, 0], L: [], lt: 0, lx: 1e9, lz: 1e9, fid: 0, live: new Set(), pend: new Map(), sh: new Map(), n: 0, lanes: 0, R: 0, hyT: 0,
  fr: 0, all: true, late: false, ep: 0, aT: 0, aM: 0, tl: 0, px: 1e9, pz: 1e9, Rd0: 0, dts: 1 / 60, E: [0, 0, 0, 0],
  keep: false, cars: [],   // tests: the cars that are shown, [lane, j, x, y, z, yaw, kind, seed, tier, the clock it was placed at, its set]
  reset(w) { this.w = w; this.L = []; this.lt = 0; this.lx = this.lz = 1e9; this.pend.clear(); this.clear(); },
  // nothing is shown (a new world, the game is not on): the sets are empty and every car is looked at anew
  clear() { if (!this.sets) this.sets = RDFAR.cap.map(n => Motes(2, Mem.small() ? n >> 1 : n)); for (const S of this.sets) S.cut(0); this.nb.fill(0); this.n = 0; this.all = true; this.ep++; this.cars.length = 0; },
  reach() { const cam = Walk.cam; return Math.min((cam && cam.far || 3000) * .96, Mem.small() ? RDFAR.small : RDFAR.big); },
  // the roads that come within R of the player, the nearest first (their heights are asked for in that order)
  scan(T, p, R) {
    this.lx = p.x; this.lz = p.z; const L = this.L = [];
    const w = this.w, x0 = p.x - R, z0 = p.z - R, x1 = p.x + R, z1 = p.z + R;
    const asyncW = !!(w && w.inf && w.pid && typeof LodPool !== 'undefined' && LodPool.ok);
    const rds = asyncW ? Roads.listAvail(w, x0, z0, x1, z1, 0) : Roads.list(T, x0, z0, x1, z1, 0);
    for (const r of rds) if (!r.ring && !r.rail && RD_CLS[r.cls]) { r._fd = Math.max(0, r.x0 - p.x, p.x - r.x1, r.z0 - p.z, p.z - r.z1); L.push(r); }
    this.lt = asyncW && !Roads.cellsReady(w, p.x - ST_G, p.z - ST_G, p.x + ST_G, p.z + ST_G) ? .6 : RDFAR.scan;
    L.sort((a, b) => a._fd - b._fd);
    const t = now(); for (const [k, q] of this.pend) if (t - q.t > RDFAR.wait * 1000) this.pend.delete(k);
  },
  // the heights of a road along its points, or null while they are not known: its own profile where somebody has made it (the roads
  // near the player), otherwise a worker's (r.fy), asked for a few at a time
  hy(w, r) {
    if (r.hy) return r.hy; if (r.fy) return r.fy; if (r.fno || this.pend.has(r.key)) return null;
    if (LodPool.ok && w.pid) { if (this.pend.size < 4) { const j = LodPool.roadH(w, r); if (j) this.pend.set(r.key, { r, t: now() }); } return null; }
    if (now() - this.hyT < RDFAR.own * 1000) return null;
    this.hyT = now(); return Roads.hy(w.T, r);
  },
  got(m) { const q = this.pend.get(m.key); if (!q) return; this.pend.delete(m.key); if (m.gone) return; const r = q.r; if (m.hy && m.hy.length === r.n) { r.fy = m.hy; if (m.isl && !r.hy && !r.isl0) r.isl0 = m.isl; } else r.fno = 1; },
  // The boxes of a vehicle by its kind and look, in cells: [x, y, z of the middle of the bottom from the middle of the vehicle on the
  // ground (x to its right, z ahead), width, height, length, colour (0 the paint, 1 the glass, 2 the tyres, 3 a rider's jacket, 4 skin)]
  // in three sets: b2 with wheels, b1 the body and the cabin, b0 one box; lx, ly: where the lamps are (half the gap between them, the height)
  shape(J) {
    const vn = CARS_N[J.kind], n = vn ? (Math.imul(J.seed, 2654435761) >>> 9) % vn : -1, key = J.kind + '~' + n; let A = this.sh.get(key); if (A) return A;
    const b2 = [], b1 = [], b0 = [], v = .25, box = (L, x0, x1, y0, y1, z0, z1, ci) => { if (x1 > x0 && y1 > y0 && z1 > z0) L.push((x0 + x1) / 2 * v, y0 * v, (z0 + z1) / 2 * v, (x1 - x0) * v, (y1 - y0) * v, (z1 - z0) * v, ci); };
    const both = f => { f(b2); f(b1); };
    let W = 40, H = 30, Lz = 80, lx = 0, ly = 3, one = 0;   // (model voxels: z from the tail to the nose, kept here from the middle of the length)
    if (vn) {
      const mk = CAR.make(CAR.look(J.kind, n)), S = mk.S; W = mk.size[0]; H = mk.size[1]; Lz = mk.size[2]; const h = Lz / 2, w2 = W / 2;
      if (typeof S.tri === 'string') {   // a tuk-tuk, a cargo trike: a low body, the cab or the canopy over it, two wheels behind and one in front
        const top = S.top, bl = S.hip + 6, wr = S.wr;
        both(L => {
          box(L, -w2 + 1, w2 - 1, 4, bl, -h, h, 0);
          if (S.tri === 'tuk') { box(L, -w2 + 2, w2 - 2, bl, top - 2, -h + 2, h - 10, 1); box(L, -w2 + 1, w2 - 1, top - 2, top, -h + 1, h - 8, 0); }
          else { box(L, -w2 + 3, w2 - 3, bl, top - 2, h - 26, h - 8, 1); box(L, -w2 + 2, w2 - 2, top - 2, top, h - 27, h - 7, 0); if (S.tri === 'box') box(L, -w2 + 1, w2 - 1, bl, top, -h, h - 28, 0); }
        });
        for (const sg of [-1, 1]) box(b2, sg > 0 ? w2 - 4 : -w2, sg > 0 ? w2 : -w2 + 4, 0, wr * 2, S.za - wr - h, S.za + wr - h, 2);
        box(b2, -2, 2, 0, wr * 2, S.zb - wr - h, S.zb + wr - h, 2);
        box(b0, -w2 + 1, w2 - 1, 3, (bl + top) / 2, -h, h, 0); lx = 0; ly = bl - 3; one = 1;
      } else {
        const mt = S.mt, up = mt ? mt.lift : 0, bw2 = (S.bw || W - 4) / 2, R = mt ? mt.R : S.wr, tw = mt ? mt.tw : 4, belt = S.belt + up, top = S.top + up, H0 = S.H0 + up;
        both(L => {
          box(L, -bw2, bw2, H0, belt, -h, h, 0);
          if (S.open) { box(L, -bw2 + 1, bw2 - 1, belt, belt + 5, S.zf - 3 - h, S.zf - 1 - h, 1); return; }   // an open car: only its screen
          const z0 = S.zr + 1 - h, z1 = S.zf - 1 - h, zb = S.blind ? Math.min(z1 - 8, Math.max(z0, S.blind - h)) : z0;   // (a panel van: no glass behind the cab)
          box(L, -bw2 + 1, bw2 - 1, belt, top, z0, zb, 0); box(L, -bw2 + 1, bw2 - 1, belt, top - 2, zb, z1, 1); box(L, -bw2 + 1, bw2 - 1, top - 2, top, zb + (zb > z0 ? 0 : 2), z1 - 4, 0);
        });
        for (const [za, single] of [[S.za, S.mono === 2], [S.zb, S.mono === 1]]) {
          if (single) box(b2, -tw / 2, tw / 2, 0, R * 2, za - R - h, za + R - h, 2);
          else for (const sg of [-1, 1]) box(b2, sg > 0 ? w2 - tw : -w2, sg > 0 ? w2 : -w2 + tw, 0, R * 2, za - R - h, za + R - h, 2);
        }
        box(b0, -bw2, bw2, H0 - 1, S.open ? belt + 1 : (belt + top) / 2, -h, h, 0); lx = bw2 - 5; ly = belt - 5;
      }
    } else {
      const id = TOWN_MAIN[J.kind] || J.kind, V = TOWN_VEH[id] || {}, it = Lib.byId[id], sz = it && (it.def && it.def.meta && it.def.meta.size || it.model && it.model.size); if (sz) { W = sz[0]; H = sz[1]; Lz = sz[2]; } const h = Lz / 2, w2 = W / 2;
      if (V.ride) {   // ridden in the open (a motorcycle, a quad: Town.aboard draws the rider on it): the machine and its rider; two tracks of wheels if it is wide
        const q = W > 20, wr = Math.round((V.wr || 6) * 2) / 2, bx = q ? 8 : 3;
        both(L => { box(L, -bx, bx, 5, 17, -h + 7, h - 7, 0); box(L, -5, 5, 15, 36, -9, 1, 3); });
        box(b2, -3, 3, 36, 44, -6, 0, 4);
        for (const z of [-h + wr + 1, h - wr - 1]) { if (q) for (const sg of [-1, 1]) box(b2, sg > 0 ? w2 - 6 : -w2, sg > 0 ? w2 : -w2 + 6, 0, wr * 2, z - wr, z + wr, 2); else box(b2, -1.5, 1.5, 0, wr * 2, z - wr, z + wr, 2); }
        box(b0, -Math.max(4, bx), Math.max(4, bx), 4, 38, -h + 5, h - 5, 3); lx = q ? 6 : 0; ly = 14; one = !q;
      } else if (id === 'tractor') {   // the bonnet, the cab on the big rear wheels
        both(L => { box(L, -9, 9, 14, 33, -6, h - 4, 0); box(L, -13, 13, 24, 54, -h + 6, -4, 1); box(L, -14, 14, 54, 58, -h + 5, -3, 0); });
        for (const sg of [-1, 1]) { box(b2, sg > 0 ? w2 - 9 : -w2, sg > 0 ? w2 : -w2 + 9, 0, 27, -h + 2, -h + 29, 2); box(b2, sg > 0 ? w2 - 9 : -w2 + 4, sg > 0 ? w2 - 4 : -w2 + 9, 0, 16, h - 22, h - 6, 2); }
        box(b0, -14, 14, 6, 46, -h + 4, h - 4, 0); lx = 8; ly = 26;
      } else { both(L => box(L, -w2 + 2, w2 - 2, 3, H, -h, h, 0)); box(b0, -w2 + 2, w2 - 2, 3, H, -h, h, 0); lx = w2 - 5; ly = H * .4; }
    }
    A = { b2: Float32Array.from(b2), b1: Float32Array.from(b1), b0: Float32Array.from(b0), len: Lz * v, wid: W * v, ht: H * v, lx: lx * v, ly: ly * v, one };
    if (this.sh.size > 400) this.sh.clear(); this.sh.set(key, A); return A;
  },
  // the colours of one car: its paint (as the real one wears it), its glass as it looks from outside, the tyres, the rider's jacket and skin
  paint(J) {
    const c = new Uint8Array(15), put = (i, q, k) => { c[i * 3] = q[0] * k; c[i * 3 + 1] = q[1] * k; c[i * 3 + 2] = q[2] * k; }, h = Math.imul(J.seed ^ 0x9e3779b9, 2246822519) >>> 0;
    put(0, hex2rgb(Town.paintOf(J.kind, J.seed)), 1); put(1, hex2rgb(CARS_N[J.kind] && (h >>> 20) % 6 === 0 ? '#5f7486' : '#9fc7dc'), .6); put(2, [28, 28, 32], 1);
    put(3, hex2rgb(TOWN_COL.top[h % TOWN_COL.top.length]), 1); put(4, hex2rgb(RNG(J.seed).pick(TOWN_COL.skin)), 1); return c;
  },
  // a lane's cars: the window of its stream that can be on it now (a car is listed once and stays the same thing until it is past the end)
  list(P, Q, F, t) {
    F.at = t + RDFAR.re; const old = F.es, es = F.es = [], gone = F.ej, j0 = Math.floor((t - Q.tmax) / Q.D); let k = 0;
    for (const j of gone) if (j < j0) gone.delete(j);
    for (let j = j0, j1 = Math.floor((t + RDFAR.re) / Q.D); j <= j1; j++) {
      while (k < old.length && old[k].j < j) k++;
      if (k < old.length && old[k].j === j) { const e = old[k]; if (e.end) gone.add(j); else es.push(e); continue; }   // (one that drove off the lane is not looked at again)
      if (gone.has(j) || !Town.rdOn(Q, j, t)) continue;
      const J = Town.rdCar(Q, j); es.push({ j, J, t0: j * Q.D, T: null, lo: 0, sh: null, c: null, end: 0, b: -1, w: 0, wk: 0, ep: -1, row: null });
    }
  },
  frame(p, dt) {
    const w = Walk.w, T = w && w.T; this.fr++; this.lanes = 0;
    if (!this.on || !T || !w.inf || Town.w !== w || !Roads.ok(T)) { if (!this.all) this.clear(); return; }
    if (this.w !== w) this.reset(w);
    const SS = this.sets, nb = this.nb, R = this.R = this.reach(), t = Wx.clock(), E = Sim.E, c0 = Sim.eye(p), Rin = E ? E.r : Sim.visR(10, 44);
    if ((this.lt -= dt) <= 0 || Math.hypot(p.x - this.lx, p.z - this.lz) > 300) this.scan(T, p, R);
    // the living cars of the stream: their numbers in it are theirs
    const live = this.live; live.clear(); for (const c of Town.cars) if (c.rj != null && c.rk && c.rk.fw) live.add(c.rk.fw.id * 4194304 + (c.rj & 4194303));
    const cam = Walk.cam, ppr = Render.rt.h / (2 * Math.tan((cam && cam.fov || 1.2) / 2)), dark = Lamps.dark, Rd = dark ? R : Math.min(R, RDFAR.end * ppr); let adopt = RDFAR.adopt, wake = false;   // (by day a car is gone where it is under a pixel)
    // how far anything can have come nearer since a car was last looked at: the clock that has run (× the pace of its lane) and the way
    // the player went; after a jump of the player or of the clock, or when the reach grows (night falls), everybody is looked at again
    const mv = Math.hypot(p.x - this.px, p.z - this.pz), dc = t - this.tl; this.px = p.x; this.pz = p.z; this.tl = t;
    if (mv > 300 || dc < 0 || dc > 30 || Rd > this.Rd0 * 1.02 || this.all) this.ep++; else { this.aT += dc; this.aM += mv; }
    this.Rd0 = Rd; const ep = this.ep;
    // the sets of this frame, and where each begins: a car of set b is placed every per[b] frames, so it is at most that many frames of
    // its way from where it is shown; that way must stay under RDFAR.lag pixels (the circle of the living cars and a margin round it are
    // always in the set of every frame: the handover; the frame time is followed at once where the frames get longer, slowly where shorter)
    const dtc = clamp(dt || 1 / 60, 1 / 120, 1 / 15), dts = this.dts += (dtc - this.dts) * (dtc > this.dts ? .5 : .1), G = this.E, lc = RDFAR.vref * dts / RDFAR.lag * ppr; let due = 0;
    for (let b = 0; b < 4; b++) {
      G[b] = b ? Math.max(RDFAR.per[b] * lc, (Rin + 60) / .94, G[b - 1]) : 0;   // (…a margin that the 6 % a car stays in its set, below, leaves outside the circle at any size of it: a fixed 120 cells did not beyond 2000, and a car handed over was shown one frame more)
      if (this.all || (this.fr + RDFAR.ph[b]) % RDFAR.per[b] === 0) { due |= 1 << b; SS[b].begin(p.x, p.y, p.z); nb[b] = 0; }
    }
    this.all = false;
    // what a lane new to the list asks for (its path: 0.4 ms; the tables of its cars: 50 µs each, some 60 a lane) is done only while
    // the frame has time for it: the cars of such a lane come a few frames later, the nearest roads first
    let spent = 0, late = false; const kept = !!Town.kq;
    for (const r of this.L) {
      const hy = this.hy(w, r); if (!hy) continue;
      const C = RD_CLS[r.cls], rn = r.n;
      for (let dir = 0; dir < 2; dir++) for (let lane = 0, ln = Math.max(1, C.ln); lane < ln; lane++) {
        let P = r.tp && r.tp[dir * 4 + lane]; if (!P) { if (adopt-- <= 0 || this.late || late) continue; const t0 = now(); P = Town.rdPath(r, dir, lane); late = (spent += now() - t0) > RDFAR.bud; }
        const Q = Town.rdQ(P, r, dir, lane), F = P.fw || (P.fw = { id: ++this.fid, at: -1e9, es: [], ej: new Set() }), n1 = P.n - 1; this.lanes++;
        if (t < F.at - RDFAR.re * 2) { F.es = []; F.ej.clear(); }   // the clock went back (the hour was set): who is past the end of the lane is not so any more
        if (t >= F.at || !F.es.length && t < F.at - RDFAR.re * 2) { const t0 = F.at < -1e8 ? now() : 0; this.list(P, Q, F, t); if (t0) late = (spent += now() - t0) > RDFAR.bud; }   // (its first list: every car that is on it)
        const Fa = this.aT * Q.v * RDFAR.vk + this.aM;
        for (const e of F.es) {
          if (e.end || t < e.t0) continue;
          let b = e.b;
          if (b >= 0) { if (!(due & (1 << b | 1 << e.w))) continue; }   // shown: looked at when its set, or the one it is to move to, is filled anew
          else if (e.ep === ep && Fa < e.wk || !(due >> e.w & 1)) continue;   // out of reach: not before it can have come within it; or it waits for the turn of its set
          if (!e.T) { if (late) continue; const t0 = now(); e.T = Town.rdTab(P, e.J); late = (spent += now() - t0) > RDFAR.bud; }   // (a car never looked at: its table may have to be made, 50 µs; no more of them this frame than the time allows)
          const s = Town.rdGo(P, e.T, t - e.t0, e);
          if (s > P.n - 80) { e.end = 1; e.b = -1; e.row = null; continue; }   // (the last cells of a lane are the town's: rdTraffic)
          const i = s | 0, f = s - i, x = P.x[i] + (P.x[i + 1] - P.x[i]) * f, z = P.z[i] + (P.z[i + 1] - P.z[i]) * f, d = Math.hypot(x - p.x, z - p.z);
          const bd = b >= 0 && due >> b & 1;   // its set is filled anew now: it is in it again only if it is put there
          if (d > Rd || kept && Town.keptAt(x, z, Math.atan2(P.x[i + 1] - P.x[i], P.z[i + 1] - P.z[i]))) { if (bd) { b = e.b = -1; e.row = null; } if (b < 0) { e.ep = ep; e.wk = Fa + Math.max(0, d - Rd); e.w = 0; } continue; }
          let wb = d < G[1] ? 0 : d < G[2] ? 1 : d < G[3] ? 2 : 3; if (b >= 0 && wb !== b && d >= G[b] * .94 && (b > 2 || d < G[b + 1] * 1.06)) wb = b;   // (a car at the border of two sets stays in the one it is in)
          e.w = wb; e.ep = -1;
          const dcc = E ? Math.hypot(x - c0.x, z - c0.z) : d; let hid = live.has(F.id * 4194304 + (e.j & 4194303));   // its living car is there (maybe held up far behind this place)
          // in the circle: its living car is due now (or cannot be made: it goes). While the living car is being made (its model is asked
          // of a worker, which takes longer than the car takes to cross the margin) the far look stays, for RDFAR.due seconds at most (then neither of them is there: rdTraffic gives the car up):
          // it went out RDFAR.hys cells inside and the car came a second later, out of nowhere
          if (!hid && dcc < Rin) { if (!P.made || !P.made.has(e.j)) wake = true; const t0 = P.due && P.due.get(e.j); hid = dcc < Rin - RDFAR.hys && !(t0 != null && t >= t0 && t - t0 < RDFAR.due); }   // (t < t0: the clock was set back)
          if (hid) { if (bd) { e.b = -1; e.row = null; } continue; }
          const tb = due >> wb & 1 ? wb : bd ? b : -1; if (tb < 0) continue;
          const u = (dir ? n1 - s : s) / n1 * (rn - 1), a = clamp(u | 0, 0, rn - 2), y = hy[a] + (hy[a + 1] - hy[a]) * (u - a) + RDFAR.dy;
          const i0 = Math.max(0, i - 3), i1 = Math.min(n1, i + 4), dx = P.x[i1] - P.x[i0], dz = P.z[i1] - P.z[i0], l = Math.hypot(dx, dz) || 1;
          if (!e.sh) { e.sh = this.shape(e.J); e.c = this.paint(e.J); }
          this.put(SS[tb], e, x, y, z, dz / l, dx / l, d / ppr, dark); nb[tb]++; e.b = tb;
          if (this.keep) e.row = [F.id, e.j, x, y, z, Math.atan2(dx, dz), e.J.kind, e.J.seed, d / ppr <= RDFAR.near ? 2 : d / ppr <= RDFAR.mid ? 1 : 0, t, tb];
        }
      }
    }
    this.late = late; this.n = nb[0] + nb[1] + nb[2] + nb[3];
    if (this.keep) { const L = this.cars; L.length = 0; for (const r of this.L) if (r.hy || r.fy) for (const P of r.tp || []) if (P && P.fw) for (const e of P.fw.es) if (e.b >= 0 && e.row) L.push(e.row); }
    if (wake && Town.rdN < 2) Town.rdN = Math.min(Town.rdN, .1);   // a far car is at the edge of the circle: the living one is made now, not at rdTraffic's next turn
  },
  // the boxes of one car at (x, y, z) heading (cs, sn), cpp cells to a pixel there
  put(S, e, x, y, z, cs, sn, cpp, dark) {
    if (cpp > RDFAR.end && !dark) return;
    const A = e.sh, c = e.c, near = cpp <= RDFAR.near;
    if (cpp <= RDFAR.end) {
      const B = near ? A.b2 : cpp <= RDFAR.mid ? A.b1 : A.b0;
      for (let i = 0; i < B.length; i += 7) { const lx = B[i], lz = B[i + 2], k = B[i + 6] * 3; S.obox(x + lx * cs + lz * sn, y + B[i + 1], z - lx * sn + lz * cs, B[i + 3], B[i + 4], B[i + 5], cs, sn, c[k], c[k + 1], c[k + 2], 0); }
    }
    if (dark) {   // head lamps ahead, tail lamps behind: two a side while they can be told apart, then one; never smaller than a pixel
      const s = Math.max(.75, cpp * 1.3), zf = A.len / 2, two = near && !A.one && A.lx > 0;
      for (const sg of two ? [-1, 1] : [0]) {
        const lx = sg * A.lx, w = two ? s : Math.max(s, Math.min(A.wid * .7, A.one ? s : 99));
        S.obox(x + lx * cs + zf * sn, y + A.ly, z - lx * sn + zf * cs, w, s, s * .5, cs, sn, 255, 242, 192, 15);
        S.obox(x + lx * cs - zf * sn, y + A.ly, z - lx * sn - zf * cs, w, s, s * .5, cs, sn, 255, 58, 42, 15);
      }
    }
  },
  boxes() { let n = 0; for (const S of this.sets || []) n += S.n; return n; },
  full() { return (this.sets || []).some(S => S.n >= S.max); },
  // with the other moving things of a view
  draw(cam) { if (this.sets) for (const S of this.sets) S.draw(cam); },
};

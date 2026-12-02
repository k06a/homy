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
//  · Light on the frame: the lanes around are listed every two seconds, a lane's cars every second and a half (its window of the stream
//    moves slowly), and a frame only finds each car's place (a search in the lane's table of times) and writes its boxes. The height of a
//    far road is the dear part (its profile: 10 to 20 ms a road): a worker works it out (LodPool.roadH), and a road with no heights yet
//    has no cars yet. A device with no workers takes one road every few seconds itself.
const RDFAR = {
  small: 2600, big: 9000,   // how far out the cars are drawn at most: a device with little memory, the others (cells; and never beyond the far plane)
  scan: 2, re: 1.5,         // the roads around are listed, a lane's cars are listed: every so many seconds
  adopt: 2,                 // lanes taken in per frame (their paths are laid then)
  near: 2, mid: 3.5, end: 18,   // cells per pixel up to which a car has its wheels · its cabin · is drawn at all by day
  hys: 40,                  // a car of the stream that could not be made stays this far into the circle before it goes
  dy: -.5,                  // the wheels stand this far from the height of the road's profile (the living cars stand on whole cells, the profile runs half a cell above them on the mean)
  own: 3,                   // with no worker: a road's heights are worked out here once in so many seconds
  wait: 20,                 // a worker's answer is given up after so many seconds
};
const RdFar = {
  on: true, w: null, set: Motes(2, 3600), L: [], lt: 0, lx: 1e9, lz: 1e9, fid: 0, live: new Set(), pend: new Map(), sh: new Map(), n: 0, lanes: 0, R: 0, hyT: 0,
  keep: false, cars: [],   // tests: the cars of the last frame, [lane, j, x, y, z, yaw, kind, seed, tier]
  reset(w) { this.w = w; this.L = []; this.lt = 0; this.lx = this.lz = 1e9; this.pend.clear(); this.n = 0; this.set.n = 0; },
  reach() { const cam = Walk.cam; return Math.min((cam && cam.far || 3000) * .96, Mem.small() ? RDFAR.small : RDFAR.big); },
  // the roads that come within R of the player, the nearest first (their heights are asked for in that order)
  scan(T, p, R) {
    this.lt = RDFAR.scan; this.lx = p.x; this.lz = p.z; const L = this.L = [];
    for (const r of Roads.list(T, p.x - R, p.z - R, p.x + R, p.z + R, 0)) if (!r.ring && !r.rail && RD_CLS[r.cls]) { r._fd = Math.max(0, r.x0 - p.x, p.x - r.x1, r.z0 - p.z, p.z - r.z1); L.push(r); }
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
  got(m) { const q = this.pend.get(m.key); if (!q) return; this.pend.delete(m.key); if (m.hy && m.hy.length === q.r.n) q.r.fy = m.hy; else q.r.fno = 1; },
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
    F.at = t + RDFAR.re; const old = F.es, es = F.es = []; let k = 0;
    for (let j = Math.floor((t - Q.tmax) / Q.D), j1 = Math.floor((t + RDFAR.re) / Q.D); j <= j1; j++) {
      while (k < old.length && old[k].j < j) k++;
      if (k < old.length && old[k].j === j) { es.push(old[k]); continue; }
      if (!Town.rdOn(Q, j, t)) continue;
      const J = Town.rdCar(Q, j); es.push({ j, J, sh: this.shape(J), c: this.paint(J), end: 0 });
    }
  },
  // one frame, after the living cars have moved (Town.update): the boxes of every far car
  frame(p, dt) {
    const S = this.set, w = Walk.w, T = w && w.T; S.begin(p.x, p.y, p.z); this.n = this.lanes = 0; if (this.keep) this.cars.length = 0;
    if (!this.on || !T || !w.inf || Town.w !== w || !Roads.ok(T)) return;
    if (this.w !== w) this.reset(w);
    const R = this.R = this.reach(), t = Wx.clock(), E = Sim.E, c0 = Sim.eye(p), Rin = E ? E.r : Sim.r(440);
    if ((this.lt -= dt) <= 0 || Math.hypot(p.x - this.lx, p.z - this.lz) > 300) this.scan(T, p, R);
    // the living cars of the stream: their numbers in it are theirs
    const live = this.live; live.clear(); for (const c of Town.cars) if (c.rj != null && c.rk && c.rk.fw) live.add(c.rk.fw.id * 4194304 + (c.rj & 4194303));
    const cam = Walk.cam, ppr = Render.rt.h / (2 * Math.tan((cam && cam.fov || 1.2) / 2)), dark = Lamps.dark, Rd = dark ? R : Math.min(R, RDFAR.end * ppr); let adopt = RDFAR.adopt, wake = false;   // (by day a car is gone where it is under a pixel)
    for (const r of this.L) {
      const hy = this.hy(w, r); if (!hy) continue;
      const C = RD_CLS[r.cls], rn = r.n;
      for (let dir = 0; dir < 2; dir++) for (let lane = 0, ln = Math.max(1, C.ln); lane < ln; lane++) {
        let P = r.tp && r.tp[dir * 4 + lane]; if (!P) { if (adopt-- <= 0) continue; P = Town.rdPath(r, dir, lane); }
        const Q = Town.rdQ(P, r, dir, lane), F = P.fw || (P.fw = { id: ++this.fid, at: -1e9, es: [] }), n1 = P.n - 1; this.lanes++;
        if (t < F.at - RDFAR.re * 2) F.es = [];   // the clock went back (the hour was set): who is past the end of the lane is not so any more
        if (t >= F.at || !F.es.length && t < F.at - RDFAR.re * 2) this.list(P, Q, F, t);
        for (const e of F.es) {
          if (e.end) continue; const s = Town.rdAt(P, e.J, t - e.j * Q.D); if (s < 0) continue; if (s > P.n - 80) { e.end = 1; continue; }   // (the last cells of a lane are the town's: rdTraffic)
          const i = s | 0, f = s - i, x = P.x[i] + (P.x[i + 1] - P.x[i]) * f, z = P.z[i] + (P.z[i + 1] - P.z[i]) * f, d = Math.hypot(x - p.x, z - p.z); if (d > Rd) continue;
          const dc = E ? Math.hypot(x - c0.x, z - c0.z) : d;
          if (live.has(F.id * 4194304 + (e.j & 4194303))) continue;   // its living car is there (maybe held up far behind this place)
          if (dc < Rin) { if (!P.made || !P.made.has(e.j)) wake = true; if (dc < Rin - RDFAR.hys) continue; }   // in the circle: its living car is due now (or cannot be made: it goes)
          const u = (dir ? n1 - s : s) / n1 * (rn - 1), a = clamp(u | 0, 0, rn - 2), y = hy[a] + (hy[a + 1] - hy[a]) * (u - a) + RDFAR.dy;
          const i0 = Math.max(0, i - 3), i1 = Math.min(n1, i + 4), dx = P.x[i1] - P.x[i0], dz = P.z[i1] - P.z[i0], l = Math.hypot(dx, dz) || 1;
          this.put(S, e, x, y, z, dz / l, dx / l, d / ppr, dark);
          if (this.keep) this.cars.push([F.id, e.j, x, y, z, Math.atan2(dx, dz), e.J.kind, e.J.seed, d / ppr <= RDFAR.near ? 2 : d / ppr <= RDFAR.mid ? 1 : 0]);
        }
      }
    }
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
    this.n++;
  },
  // with the other moving things of a view
  draw(cam) { this.set.draw(cam); },
};

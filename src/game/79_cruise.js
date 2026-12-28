// ---------- the cruise: an endless ride with a driver, for the view ----------
// One of the drivers of the game takes the player through the world with no end to the trip (the page opened with ?drive, or Cruise.start()):
// from settlement to settlement along the roads, while 79_cine.js holds the camera. Nothing here moves a car. The ride is a ride of the
// taxi (79_taxi.js: Navi.way, Town.ahead, Pilot.drive, the one physics of every vehicle) in a car of the town and at an easy pace (L.top);
// what is added is that the way never ends: long before its end the way to the next place is found from there and joined on.
//   Where next (Cruise.pick, a pure function): the settlements round the end of the way, each with a score of its own: a middling distance,
//   on ahead and not back, not visited lately, chance from the seed of the world. The same world gives the same journey.
//   The joint (Cruise.join, pure): the new way must leave the old one going the same way (a road that turns back is refused and the next best
//   place is tried: Cruise.follow; a way that turns back further on, at a sharp fork, is taken up to there: Cruise.fold, Cruise.whole); what lies far behind the car is cut off the line, so a line is never longer than a few kilometres however long the ride.
// The lane before the car is kept free by a rule of the traffic (Town.keep, 74_town_kept.js).
const CRUISE = { V: 46, top: 74, ahead: 8000, back: [900, 2300, 4000, 6500, 0], turn: 300, work: 3, lead: 220, cell: 20, fold: 2.3, sec: [34, 17], near: 900, far: 9000, mid: 3200, keep: 220, first: 40, bend: 1.9, last: 7, tries: 6, dead: 12, kinds: ['car_mini', 'car', 'car_van', 'car_tri'] };
const Cruise = {
  // far: how many seconds from the start of the ride the end of the car's line is; k: of the usual pace; bad: no way on from the end of this line; lost: not on the way worked out from the start any more
  on: 0, c: null, been: [], job: 0, bad: 0, lost: 0, sd: 1, legs: 0, stops: 0, far: 0, m: 0, w: 0, dead: 0, k: 1,
  // the places to go on to from (x, z) heading yaw, best first. S: [{ x, z, k }], been: the keys of the last ones, sd: the seed of the choice
  pick(S, x, z, yaw, been, sd) {
    const out = [], C = CRUISE;
    for (const s of S) {
      const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz); if (d < C.near || d > C.far) continue;
      const on = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d, i = been.lastIndexOf(this.key(s));
      const v = 1.2 * on - Math.abs(Math.log(d / C.mid)) + (s.k || 0) * .25 + .8 * hash2(Math.round(s.x), Math.round(s.z), sd) - (i < 0 ? 0 : 3 + (i + 1) / been.length * 3);
      out.push([v, s]);
    }
    return out.sort((a, b) => b[0] - a[0] || a[1].x - b[1].x || a[1].z - b[1].z).map(q => q[1]);
  },
  key(s) { return Math.round(s.x) + ',' + Math.round(s.z); },
  // does way l turn back on the spot: heading round by more than CRUISE.fold within 30 cells, tighter than any road bends and any car can drive.
  // The place on it, or -1. (A car sent along one swings out over the edge of the road)
  fold(l) { for (let s = 15; s < l.L - 15; s += 4) if (Math.abs(_wrap(Navi.at(l, s + 15).yaw - Navi.at(l, s - 15).yaw)) > CRUISE.fold) return s; return -1; },
  // way l as far as the ride can take it: up to a little before the place it turns back at (from there it goes on elsewhere), or null when that is near its start
  whole(l) { const f = this.fold(l); if (f < 0) return l; if (f < CRUISE.near) return null; const a = Navi.at(l, f - 60); return Navi.line([...l.pts.slice(0, a.i + 1), [a.x, a.z]]); },
  // the points of way m joined on to those of way l: { pts, cut } (cut: how much of the start of l is left out, a car at s keeps `keep`
  // cells behind it), or null when m does not go on the way l ends
  join(l, m, s, keep = CRUISE.keep) {
    if (!m || m.L < 40) return null;
    const h = (w, a, b) => { const p = Navi.at(w, a), q = Navi.at(w, b); return Math.atan2(q.x - p.x, q.z - p.z); }, e = l.pts[l.pts.length - 1];
    if (Math.abs(_wrap(h(m, 0, 24) - h(l, Math.max(0, l.L - 24), l.L))) > CRUISE.bend || Math.hypot(m.pts[0][0] - e[0], m.pts[0][1] - e[1]) > 6) return null;
    if (this.fold(m) >= 0) return null;
    const end = Math.max(0, l.L - 60), A = Navi.at(l, end), B = Navi.at(m, Math.min(60, m.L)); if (this.fold(this.line([[A.x, A.z], ...l.pts.slice(A.i + 1), ...m.pts.slice(1, B.i + 1), [B.x, B.z]])) >= 0) return null;   // (and not at the joint, as it is driven)
    let i = 0; while (i < l.pts.length - 2 && l.cum[i + 1] < s - keep) i++;
    const out = l.pts.slice(i); for (const p of m.pts) { const q = out[out.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > .2) out.push(p); }
    return { pts: out, cut: l.cum[i] };
  },
  places(x, z) {
    const T = Walk.w.T, gx = Math.floor(x / ST_G), gz = Math.floor(z / ST_G), out = [], n = Math.ceil(CRUISE.far / ST_G);
    for (let j = gz - n; j <= gz + n; j++) for (let i = gx - n; i <= gx + n; i++) { const s = Settle.cell(T, i, j).s; if (s && s.kind) out.push({ x: s.x, z: s.z, k: s.kind }); }
    return out;
  },
  car() { return this.on ? Taxi.car : null; },
  // a line as the car will have it (Taxi.told: its points on the grid of the world)
  line(pts) { return Navi.line(Taxi.told(Navi.line(pts))[0]); },
  // the seconds a driver takes along line l as far as s: slower through a settlement than on the road between them (CRUISE.sec), kept on the line
  // (l.ct: every CRUISE.cell cells). It is what the timetable of a ride is made of (79_tour.js); reach is the way back
  secs(l, s) { const C = CRUISE.cell, t = this.times(l), k = clamp(s / C, 0, t.length - 1.001), i = Math.floor(k); return t[i] + (t[i + 1] - t[i]) * (k - i); },
  reach(l, t) { const T = this.times(l); let a = 0, b = T.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= t) a = m; else b = m; } return Math.min(l.L, (a + clamp((t - T[a]) / (T[b] - T[a]), 0, 1)) * CRUISE.cell); },
  times(l) {
    if (l.ct) return l.ct; const C = CRUISE.cell, n = Math.max(1, Math.ceil(l.L / C)), t = l.ct = new Float64Array(n + 1), T = Walk.w && Walk.w.T;
    for (let i = 0; i < n; i++) { const a = Navi.at(l, Math.min(l.L, (i + .5) * C)), s = T && Settle.at(T, a.x, a.z), town = s && s.kind && Math.hypot(s.x - a.x, s.z - a.z) < s.R; t[i + 1] = t[i] + Math.min(C, l.L - i * C) / CRUISE.sec[town ? 1 : 0]; }
    return t;
  },
  // a ride is { l: the line, t0: how many seconds of the way were cut off behind it, m, been, legs, sd }. It begins on the way from `at` to the first place,
  // heading along it: so the way is found first and the car stands on it then (put on the street beforehand it had to turn round in the
  // traffic when the way led back). cb(ride), or cb(null): no way from there
  begin(at, sd, cb) {
    const S = this.pick(this.places(at[0], at[1]), at[0], at[1], Math.PI / 2, [], sd), go = i => {
      const s = S[i]; if (!s || i > 7) return cb(null);
      Navi.way(Walk.w, at, [s.x, s.z], (l, raw) => {
        const f = l && raw ? raw.findIndex(q => q[2] != null) : -1; if (f < 0) return go(i + 1);
        // (from the first point on a road: what lies before it is a walk over the grass)
        const m = Taxi.stop(l, raw, s.x, s.z); let k = 0, d = 1e9; for (let j = 0; j < m.pts.length; j++) { const e = Math.hypot(m.pts[j][0] - raw[f][0], m.pts[j][1] - raw[f][1]); if (e < d - .01) { d = e; k = j; } }
        let q = m.pts.length - k > 1 ? this.line(m.pts.slice(k)) : null; q = q && this.whole(q); if (!q || q.L < CRUISE.near / 2) return go(i + 1);
        cb({ l: q, t0: 0, m: q.L - CRUISE.turn, w: q.L, dead: 0, been: [this.key(s)], legs: 1, sd });
      }, null, Vcls.lim('car'), 1);
    };
    go(0);
  },
  // the way on for ride r: cb({ l: the line as far as the way on leaves it, m: the way, s: the place }), or cb(null): none. It is looked for from
  // CRUISE.back cells before the end, that is from the road before the settlement the ride is going to: so it leads through that place by its
  // streets (from the kerb in its middle it was as often as not the way back the car had come). A
  // place at the end of a road has no way through: then from further back, so that the ride turns off at a junction before it and never goes there;
  // not from before the last way joined on (r.m: its length), which the car may have passed
  follow(r, cb) {
    const T = [], ask = (b, n) => { const a = Navi.at(r.l, r.l.L - b); for (const s of this.pick(this.places(a.x, a.z), a.x, a.z, a.yaw, r.been, r.sd + r.legs).slice(0, n)) T.push([b, a, s]); };
    for (const b of CRUISE.back) if (b < r.m) ask(b, b ? CRUISE.tries : 1);
    // (a dead end: from further back, before the last piece. Not for ever: a way that comes to the same dead ends again is given up)
    let old = r.dead < CRUISE.dead ? CRUISE.back.filter(b => b >= r.m && b < r.w - CRUISE.turn) : [];
    const go = i => {
      if (i >= T.length && old.length) { r.dead++; for (const b of old) ask(b, CRUISE.tries); old = []; } if (i >= T.length) return cb(null); const [b, a, s] = T[i], l = b ? Navi.line([...r.l.pts.slice(0, a.i + 1), [a.x, a.z]]) : r.l;
      Navi.way(Walk.w, [a.x, a.z], [s.x, s.z], (m, raw) => { let n = m && raw && raw.some(q => q[2] != null) && Taxi.stop(m, raw, s.x, s.z); n = n && this.whole(n); if (n && this.join(l, n, l.L)) cb({ l, m: n, s }); else go(i + 1); }, null, Vcls.lim('car'), 1);
    };
    go(0);
  },
  // the way on (q, of follow) joined on to ride r, whose car is at s1 of its line
  add(r, q, s1) { const J = this.join(q.l, q.m, s1), w0 = r.l.L; r.t0 += this.secs(q.l, J.cut); r.l = this.line(J.pts); r.m = q.m.L - CRUISE.turn; r.w += q.l.L - w0 + q.m.L; r.been.push(this.key(q.s)); if (r.been.length > CRUISE.last) r.been.shift(); r.legs++; return J; },
  // ride r worked out as far as t seconds from its start, for one who is `at` seconds from it (the way before that is cut off): cb(ride, 1 when its way
  // ends before t). And CRUISE.lead seconds further, as far as a car on its way has it: a dead end is met from before the car, never when the place
  // to turn off is behind it
  wind(r, t, cb, at = t) {
    const T = r.t0 + this.secs(r.l, r.l.L); if (T >= t + CRUISE.lead) return cb(r, 0);
    this.follow(r, q => { if (!q) return cb(r, T < t ? 1 : 0); this.add(r, q, clamp(this.reach(r.l, at - r.t0), 0, Math.max(0, q.l.L + Math.min(0, q.m.L - CRUISE.ahead)))); this.wind(r, t, cb, at); });
  },
  // from where the player is
  start(o = {}) {
    const w = Walk.w, p = Walk.p; if (!w || !w.inf || !p || !Town.ready()) return false;
    this.off(); this.on = this.job = 1;
    this.begin([p.x, TOWN_LANE[1]], (hash2(w.seed | 0, 4711, 1) * 4294967296) >>> 0, r => { if (!this.on || Walk.w !== w || this.c) return; if (r) this.board(r, o); else this.stop(); });
    return true;
  },
  // a car on the line of ride r with the player in it (o: { s: where on it, v: how fast, kind })
  board(r, o) {
    const l = r.l, s = o.s == null ? CRUISE.first : o.s, p = Walk.p, a = Navi.at(l, s); let c = null, n = -1;
    this.off(); this.on = 1; Object.assign(this, { sd: r.sd, been: r.been, legs: r.legs, far: r.t0 + this.secs(l, l.L), m: r.m, w: r.w, dead: r.dead }); if (p.fly) p.fly = false;
    // (a car of the town may have people in all its seats: then the next one)
    for (let i = 0; i < 24 && n < 0; i++) {
      const seed = (this.sd + i * 7919) >>> 0; c = Town.build(o.kind || CRUISE.kinds[seed % CRUISE.kinds.length], a.x, a.z, a.yaw, { R: RNG(seed), seed, solo: true }); n = c ? Taxi.seat(c.units[0], p) : -1;
    }
    if (n < 0) return this.stop();
    Object.assign(c, { mode: 'taxi', ghost: false, v: 0, edge: false, dir: 1, empty: false, hid: 0 });
    if (!Spawn.on(c, l, s, 'must')) return this.stop();
    Drive.enter({ u: c.units[0], n, now: 1 }); this.c = Taxi.car = c; Taxi.st = 3; Taxi.t = 0; Taxi.dd = Taxi.dt3 = 0; this.job = 0; c.v = o.v || 0;
    const e = l.pts[l.pts.length - 1]; Taxi.x = e[0]; Taxi.z = e[1]; c.gen = (c.gen || 0) + 1; c.rnd = null; c.stk = c.wt = 0; c.pl = null; c.stl = 0;
    const L = c.lg = { k: 'go', l, s, V: 0, o: [l.pts[0][0], l.pts[0][1]], to: e.slice(0, 2), gs: null }; c.ps = s; this.pace(L); Taxi.share(c, L);
  },
  stop() { this.on = 0; this.c = null; Town.kq = null; },
  // the seconds of the timetable gone since the start of the ride, by what is left: a driver who goes round something draws the way anew from where the car is,
  // so only the end of the line stays what it was
  gone(L) { return this.far - (this.secs(L.l, L.l.L) - this.secs(L.l, L.s)); },
  // out of the car, wherever it is
  off() { if (Walk.ride) Drive.exit(true); if (Taxi.car) Taxi.drop(); this.stop(); this.bad = this.lost = this.job = 0; },
  // the easy pace of the ride; k: a little quicker or slower than that (the timetable, 79_tour.js)
  pace(L) { L.V = CRUISE.V * this.k; L.top = CRUISE.top * this.k; },
  went(s) { this.been.push(this.key(s)); if (this.been.length > CRUISE.last) this.been.shift(); this.legs++; },
  // a way from where the car stands (the first one, and when no way could be joined on: then the driver turns round as a taxi does)
  next(x, z, yaw) {
    const s = this.pick(this.places(x, z), x, z, yaw, this.been, this.sd + this.legs)[0]; if (!s) return false;
    this.went(s); Taxi.x = s.x; Taxi.z = s.z; Taxi.st = 3; Taxi.ride(); this.pace(Taxi.car.lg); return true;
  },
  // the way on from the end of this one, found while the car is still far from it
  extend(c, L) {
    const l = L.l, r = { l, t0: this.far - this.secs(l, l.L), m: this.m, w: this.w, dead: this.dead, been: this.been, legs: this.legs, sd: this.sd }; this.job = 1;
    this.follow(r, q => {
      if (!this.on || Taxi.car !== c) return; this.job = 0; if (c.lg !== L || L.l !== l) return; if (!q || L.s > q.l.L - CRUISE.first) { this.bad = 1; return; }
      const s = q.s, J = this.add(r, q, L.s); L.l = r.l; L.s -= J.cut; this.far = r.t0 + this.secs(r.l, r.l.L); this.legs = r.legs; this.m = r.m; this.w = r.w; this.dead = r.dead; L.o = [r.l.pts[0][0], r.l.pts[0][1]]; L.to = [s.x, s.z]; Taxi.x = s.x; Taxi.z = s.z;
      L.gs = null; c.ps = L.s; c.pl = null; c.rnd = null; Taxi.share(c, L);
    });
  },
  tick(dt, p) {
    if (!this.on || !this.c) return; const c = Taxi.car, L = c && c.lg; if (c !== this.c || Walk.ride !== c.units[0]) return this.stop();
    if (!L) return; this.pace(L);
    if (Taxi.st === 4 || L.done) { this.stops++; this.bad = 0; this.lost = 1; this.next(c.x, c.z, c.yaw); return; }
    if (L.l) Town.keep(c, L.l, L.s);
    // (the towns on the way on are planned first, seconds of work: at the pace of a walker's search it was not done when the way ended)
    if (this.job) for (const t = now(); this.job && Navi.jobs.length && now() - t < CRUISE.work;) Navi.work(Walk.w);
    if (L.l && !L.rq && !this.job && !this.bad && !c.tm && !c.tj && l_left(L) < CRUISE.ahead) this.extend(c, L);
  },
};
const l_left = L => L.l.L - L.s;

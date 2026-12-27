// ---------- the cruise: an endless ride with a driver, for the view ----------
// One of the drivers of the game takes the player through the world with no end to the trip (the page opened with ?drive, or Cruise.start()):
// from settlement to settlement along the roads, while 79_cine.js holds the camera. Nothing here moves a car. The ride is a ride of the
// taxi (79_taxi.js: Navi.way, Town.ahead, Pilot.drive, the one physics of every vehicle) in a car of the town and at an easy pace (L.top);
// what is added is that the way never ends: long before its end the way to the next place is found from there and joined on.
//   Where next (Cruise.pick, a pure function): the settlements round the end of the way, each with a score of its own: a middling distance,
//   on ahead and not back, not visited lately, chance from the seed of the world. The same world gives the same journey.
//   The joint (Cruise.join, pure): the new way must leave the old one going the same way (a road that turns back is refused and the next best
//   place is tried); what lies far behind the car is cut off the line, so a line is never longer than a few kilometres however long the ride.
// The lane before the car is kept free by a rule of the traffic (Town.keep, 74_town_kept.js).
const CRUISE = { V: 46, top: 74, ahead: 1500, near: 900, far: 9000, mid: 3200, keep: 220, first: 40, bend: 1.1, last: 7, tries: 5, kinds: ['car_mini', 'car', 'car_van', 'car_tri'] };
const Cruise = {
  on: 0, c: null, been: [], job: 0, bad: null, sd: 1, legs: 0, stops: 0,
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
  // the points of way m joined on to those of way l: { pts, cut } (cut: how much of the start of l is left out, a car at s keeps `keep`
  // cells behind it), or null when m does not go on the way l ends
  join(l, m, s, keep = CRUISE.keep) {
    if (!m || m.L < 40) return null;
    const h = (w, a, b) => { const p = Navi.at(w, a), q = Navi.at(w, b); return Math.atan2(q.x - p.x, q.z - p.z); }, e = l.pts[l.pts.length - 1];
    if (Math.abs(_wrap(h(m, 0, 24) - h(l, Math.max(0, l.L - 24), l.L))) > CRUISE.bend || Math.hypot(m.pts[0][0] - e[0], m.pts[0][1] - e[1]) > 6) return null;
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
  // the ride begins on the way to the first place, a little way from the player, heading along it: so the way is found first and the car stands
  // on it then (put on the street beforehand it had to turn round in the traffic when the way led back)
  start(o = {}) {
    const w = Walk.w, p = Walk.p; if (!w || !w.inf || !p || !Town.ready()) return false;
    this.sd = (hash2(w.seed | 0, 4711, 1) * 4294967296) >>> 0; this.on = 1; this.been = []; this.bad = null; this.legs = 0; this.job = 1; this.c = null;
    const S = this.pick(this.places(p.x, p.z), p.x, p.z, Math.PI / 2, [], this.sd);
    const go = i => { const s = S[i]; if (!s || i > 7) return this.stop(); Navi.way(w, [p.x, TOWN_LANE[1]], [s.x, s.z], l => { if (!this.on || Walk.w !== w || this.c) return; if (l && l.L > CRUISE.near / 2) this.board(l, o); else go(i + 1); }); };
    go(0); return true;
  },
  // a car on line l with the player in it
  board(l, o) {
    const p = Walk.p, a = Navi.at(l, CRUISE.first); let c = null, n = -1;
    if (Walk.ride) Drive.exit(true); if (p.fly) p.fly = false; if (Taxi.car) Taxi.drop();
    // (a car of the town may have people in all its seats: then the next one)
    for (let i = 0; i < 24 && n < 0; i++) {
      const seed = (this.sd + i * 7919) >>> 0; c = Town.build(o.kind || CRUISE.kinds[seed % CRUISE.kinds.length], a.x, a.z, a.yaw, { R: RNG(seed), seed, solo: true }); n = c ? Taxi.seat(c.units[0], p) : -1;
    }
    if (n < 0) return this.stop();
    Object.assign(c, { mode: 'taxi', ghost: false, v: 0, edge: false, dir: 1, empty: false, hid: 0 });
    if (!Spawn.on(c, l, CRUISE.first, 'must')) return this.stop();
    Drive.enter({ u: c.units[0], n, now: 1 }); this.c = Taxi.car = c; Taxi.st = 3; Taxi.t = 0; Taxi.dd = Taxi.dt3 = 0; this.job = 0; this.next(c.x, c.z, c.yaw);
  },
  stop() { this.on = 0; this.c = null; Town.kq = null; },
  pace(L) { L.V = CRUISE.V; L.top = CRUISE.top; },
  went(s) { this.been.push(this.key(s)); if (this.been.length > CRUISE.last) this.been.shift(); this.legs++; },
  // a way from where the car stands (the first one, and when no way could be joined on: then the driver turns round as a taxi does)
  next(x, z, yaw) {
    const s = this.pick(this.places(x, z), x, z, yaw, this.been, this.sd + this.legs)[0]; if (!s) return false;
    this.went(s); Taxi.x = s.x; Taxi.z = s.z; Taxi.st = 3; Taxi.ride(); this.pace(Taxi.car.lg); return true;
  },
  // the way on from the end of this one, found while the car is still far from it
  extend(c, L) {
    const l = L.l, e = Navi.at(l, l.L), S = this.pick(this.places(e.x, e.z), e.x, e.z, e.yaw, this.been, this.sd + this.legs).filter(s => !this.bad || !this.bad.has(this.key(s)));
    const s = S[0]; if (!s || this.bad && this.bad.size >= CRUISE.tries) return;
    this.job = 1;
    Navi.way(Walk.w, [e.x, e.z], [s.x, s.z], (m, raw, out) => {
      this.job = 0; if (!this.on || Taxi.car !== c || c.lg !== L || L.l !== l) return;
      const n = Taxi.stop(m, raw, s.x, s.z), J = this.join(l, n, L.s); if (!J) { (this.bad || (this.bad = new Set())).add(this.key(s)); return; }
      this.bad = null; this.went(s); L.l = Navi.line(J.pts); L.s -= J.cut; L.o = [l.pts[0][0], l.pts[0][1]]; L.to = [s.x, s.z]; Taxi.x = s.x; Taxi.z = s.z;
      L.gs = null; c.ps = L.s; c.pl = null; c.rnd = null; Taxi.share(c, L);
    }, null, Vcls.lim(c));
  },
  tick(dt, p) {
    if (!this.on || !this.c) return; const c = Taxi.car, L = c && c.lg; if (c !== this.c || Walk.ride !== c.units[0]) return this.stop();
    if (!L) return; if (L.V !== CRUISE.V) this.pace(L);
    if (Taxi.st === 4 || L.done) { this.stops++; this.bad = null; this.next(c.x, c.z, c.yaw); return; }
    if (L.l) Town.keep(c, L.l, L.s);
    if (L.l && !L.rq && !this.job && !c.tm && !c.tj && l_left(L) < CRUISE.ahead) this.extend(c, L);
  },
};
const l_left = L => L.l.L - L.s;

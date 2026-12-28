// ---------- the timetable of the ride: everybody who watches is in the same car at the same moment ----------
// Contract. The film page (98_film.js) shows one ride to all: whoever opens it, wherever and whenever, sits in the same car at the same place of
// the same way, under the same sky, and so does a broadcast of the page. No server says where the car is. It follows from the time alone, as the
// place of a train follows from its timetable: the world and its ways come from a number (Cruise.begin, follow: the same places in the same order), every
// piece of a way has its seconds (Cruise.secs), and the driver keeps to that: a little quicker when late, slower when early (Tour.pace).
//   Tour.at(t): the ride n of the week (a new one with another car in another country every TOUR.len seconds) and the seconds t into it.
//   Tour.pace(late): what the usual speeds of the ride are multiplied by; it settles, never hunts: a plain share of the lateness, within TOUR.k.
//   Tour.off(late): too far off for that (a page that slept, a street closed for good, a car that stands for TOUR.still seconds): the viewer is seated anew, behind the curtain of the page.
//   Tour.now(): seconds of the week by the clock the players share (Radio.now, 78_radio.js), or from a moment of one's own on (?drive&t=<seconds>).
// Here are the numbers and the seating; the way itself is of 79_cruise.js, the hours and the weather of 98_film.js. Tests: tools/tour.test.mjs.
const TOUR = { len: 1200, least: 200, spare: 25, slice: 40, week: 604800, span: 40000, k: [.35, 1.35], mid: .85, gain: 35, lost: 80, still: 30, wait: 25, up: 160, look: 600, clear: [30, 110] };
const Tour = {
  hold: 0, t0: null, n: -1, seat: null, late: 0, st: 0,
  now() { return ((((this.t0 || 0) + Radio.now()) % TOUR.week) + TOUR.week) % TOUR.week; },
  from(t) { this.t0 = t - Radio.now(); },
  at(t) { const n = Math.floor(t / TOUR.len); return { n, t: 2 + t - n * TOUR.len }; },
  pace(late) { return clamp(TOUR.mid + late / TOUR.gain, TOUR.k[0], TOUR.k[1]); },
  off(late) { return Math.abs(late) > TOUR.lost; },
  // where on line l to join a ride that is at s now: the place nearest to that, ahead or behind, where the road runs straight, TOUR.clear cells behind
  // and ahead (a car put into a bend at full speed meets its wall). Not only ahead: in the streets of a town that is far off, and a car that is early
  // there cannot wait it off, the streets are no quicker than the timetable. The car is joined at the pace the timetable has there (speed), and
  // the slower that is the less room it takes: among the streets of a town no road is as straight as one is joined on at the pace of a road
  speed(l, s) { const T = Cruise.times(l), i = clamp(Math.floor(s / CRUISE.cell), 0, Math.max(0, T.length - 3)); return Math.round(CRUISE.cell / (T[i + 1] - T[i])); },   // (cells a second; the last piece of a way is a short one)
  straight(l, s) {
    const ok = q => { if (q < 0) return false; const k = this.speed(l, q) / CRUISE.sec[0], b = TOUR.clear[0] * k, f = TOUR.clear[1] * k ** 1.5; if (q + f >= l.L) return false; const y = Navi.at(l, q).yaw; for (let d = -b; d <= f; d += 5) if (q + d > 0 && Math.abs(_wrap(Navi.at(l, q + d).yaw - y)) >= .1) return false; return true; };
    for (let d = 0; d <= TOUR.look; d += 10) { if (ok(s + d)) return s + d; if (ok(s - d)) return s - d; } return s;
  },
  // where try k to begin ride n is: a point of the world, far from the last ones
  place(sd, n, k) { return [Math.round((hash2(n, k, sd) * 2 - 1) * TOUR.span), Math.round((hash2(n, k, sd ^ 77) * 2 - 1) * TOUR.span)]; },
  // take a seat in the ride as it is now: the way is worked out up to here, the land made, and the car joined at full speed
  take() {
    const w = Walk.w, a = this.at(this.now()), sd = (hash2(w.seed | 0, 4711, a.n + 1) * 4294967296) >>> 0; this.n = a.n; this.late = this.st = 0; this.seat = { n: a.n }; const me = this.seat;
    Cruise.off(); Cruise.k = 1;
    const go = (k, gone) => {
      if (this.seat !== me) return; if (k > 12) { me.bad = 1; return; }
      const P = Cruise.places(...this.place(sd, a.n, k)), at = P.length ? P[Math.floor(hash2(k, a.n, sd ^ 5) * P.length)] : null; if (!at) return go(k + 1, gone);
      Cruise.begin([at.x, at.z], (sd + k) >>> 0, r => {
        if (!r) return go(k + 1, gone);
        // (a way with no way on ends there, and the ride begins anew elsewhere: the same for everybody)
        // (one that ends within TOUR.least, on an island, is none at all)
        Cruise.wind(r, Math.max(a.t - gone + TOUR.spare, TOUR.least), (r, end) => { const L = r.t0 + Cruise.secs(r.l, r.l.L); if (end && (L < TOUR.least || L < a.t - gone + TOUR.spare)) return go(k + 1, L < TOUR.least ? gone : gone + L); me.r = r; me.gone = gone; me.t = 0; }, a.t - gone);
      });
    };
    go(0, 0);
  },
  // the player waits over the place while the land comes; then into the car, by the time it is then
  sit(dt, p) {
    const q = this.seat, w = Walk.w; if (!q.r) { const t = now(); while (now() - t < TOUR.slice && !q.r && !q.bad) { const n = Navi.jobs.length; Navi.work(w); if (!n) break; } return; }
    const s = this.straight(q.r.l, Math.min(Cruise.reach(q.r.l, this.at(this.now()).t - q.gone - q.r.t0), q.r.l.L - 60)), a = Navi.at(q.r.l, s); p.fly = true; p.x = a.x; p.z = a.z; p.y = TOUR.up; p.vx = p.vy = p.vz = 0; q.t += dt;
    const here = () => { for (let d = 0; d <= 120; d += 12) { const b = Navi.at(q.r.l, s + d); if (!w.cols.has(ckey(Math.floor(b.x) >> 4, Math.floor(b.z) >> 4))) return false; } return true; };
    if (q.t < TOUR.wait && !(q.t > .5 && here())) return;
    this.seat = null; this.gone = q.gone; Cruise.board(q.r, { s, v: this.speed(q.r.l, s) });
  },
  tick(dt, p) {
    if (this.hold) { Cruise.k = 1; return; } if (this.n < 0) return; if (this.seat) return this.sit(dt, p);
    const c = Cruise.c, L = c && c.lg; if (!L || !L.l) return;
    this.late = this.at(this.now()).t - this.gone - Cruise.gone(L); Cruise.k = this.pace(this.late); this.st = Math.abs(c.v) < 1 ? this.st + dt : 0;
  },
  // has this viewer to be seated anew
  over() { return !this.hold && this.n >= 0 && !this.seat && (!Cruise.on || !Cruise.c || Cruise.lost || this.at(this.now()).n !== this.n || this.off(this.late) || this.st > TOUR.still); },
};

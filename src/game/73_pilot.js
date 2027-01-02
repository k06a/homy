// ---------- the driver: how everybody but the player drives a vehicle ----------
// One physics for every vehicle on wheels (Drive.phys, 78_drive.js): the pedals and the brakes of its class, the front wheels and the turn
// about the rear axle (Kin.drive), the body against the blocks and the other vehicles, the wheels on the ground. The player works it with the
// joystick; a driver of the game (the traffic, the buses, the fire engine, the taxi, the police) works the very same pedals and wheel, and
// nothing else: Pilot turns a way to follow and a speed to keep into the two inputs, and the physics moves the car.
//  - the wheel: pure pursuit. The rear axle rolls only where the car points, so the arc through a point of the way a little ahead of it
//    (further at speed) gives the curvature, and the wheelbase the angle of the front wheels for it: tan δ = 2·wb·sin α / look. Backing up
//    the rear axle leads and the same arc is driven backwards;
//  - the pedals: the speed the driver wants (the road, the bends, the stops, whatever is ahead: the caller works that out) against the speed
//    it has: the throttle as far as it takes, the brake as hard as it takes, up to what the class can.
// Near the player (PILOT_R, where the world is loaded) a car is driven so. Further away nobody sees it and the world is not there to drive
// on: the car goes along the way kinematically (Kin.track: front axle on the way, the rear one trailing) at the speed the same pedals give,
// so a car that comes into sight carries on from where it is, and one that leaves it is put back on its way without a jump.
// API: Pilot.drive(c, W, s, vt, dt, o) — one step; W a way (Pilot.arr for the paths of the traffic, Pilot.navi for Navi lines, Pilot.ray for
// a straight lane), s — where the middle of the car is along it, vt — the speed the driver wants (below 0: backing up). Returns the new s when
// the physics drove the car (it is in place, its height and tilt done), or null when the car is far: then the caller moves s by c.v·dt
// (Pilot.speed gives c.v by the same pedals) and places the car as before. o.thr — how hard the driver presses (traffic .5, in a hurry 1).
const PILOT_LET = 3;   // seconds: one that does not move is let go first for so long, then it is a thing in the way (Pilot.waits)
const PILOT_STILL = 1.5;   // cells: a vehicle that stays within them stands (Pilot.still)
const PILOT_CRAWL = 5, PILOT_R = 200;   // cells/s crawl pace against a wall; fallback cap when Vis is absent
const PILOT_MS = 3;   // milliseconds a frame the drivers may spend thinking, all of them together: a manoeuvre worked out (Pilot.job), the streets ahead laid (Town.rdTold)
const RD_LATE = 44;   // so near the end of its road he looks for his way in whether the town is ready or not (the work is done there and then)
const RD_TOLD = 600;   // cells before the end of its road a driver has the town there made ready (Town.rdTold)
const MAN_NO = { push: 2, wait: 12, off: 6 };   // seconds a manoeuvre gets no further, pushing against something or waiting for somebody, and cells the car has slid off its way, before it is given up (Pilot.man)
const PILOT_TR = { thr: .5 }, PILOT_GO = { thr: 1 };   // a driver of the traffic pulls away gently; one in a hurry (a siren) presses all the way
const PILOT_BEND = [6, 14, 26, 44, 70, 110, 170, 260, 400];   // how far ahead the bends are looked at (Pilot.bend): the first four always, the rest within the stopping distance
// the weights of the wheel (see steer): the winner of the cone course
const PILOT_CTL = { pp: 1.37, a: 2.49, b: .257, lo: 4.94, w: .293, ff: 0, fj: 15.3, fo: 0, st: 0, k: 3.64, ks: .815, hr: 1.16, m1: .11, m2: .67, mla: 1 };   // the winner of the race of 2026-12-02 (pursuit, 458.1 over 4 starts × 8 generations)
const PILOT_CUT = [[1, 0], [1.5, 0], [1, 1], [1, -1], [1.5, 1], [1.5, -1], [2, 0], [1.5, 2], [1.5, -2], [2, 1], [2, -1], [2, 2], [2, -2], [2, 3], [2, -3], [1, 3], [1, -3], [1, 4], [1, -4], [.6, 0]];   // where the wheel aims (Pilot.wall): × the look, cells to the side of the way; the first is the way itself, the others are for where the body would touch a wall, the least change first
// the numbers of the pace and the caution of a driver, bred in the arena with the weights of the wheel (tools/arena.mjs train; the genes and
// their bounds: tools/arena.genes.mjs). One set for every driver of every kind of vehicle: the traits (below) move a driver about it.
//   ba, ag — the sideways pull taken in a bend: the caller's A × ba × (.8 + aggr · ag); bb — the share of the brakes braked with for a bend
//   lk — the share of the lock a bend may need at speed; lb — the share of the brakes for it (Pilot.lock)
//   pg — the pedals: 1 / seconds to reach the speed asked for
//   wr, wb, wm, wg — a wall ahead (Pilot.wall): seconds of reaction, share of the brakes, cells looked past the stop, cells kept before it
//   eb — the share of the brakes down to the end of the way
//   lf, la, lt, lg, lw — people and animals (Pilot.life): share of the brakes, cells looked past the stop, seconds kept after the tail is
//     past, cells stopped short of one, cells kept beside one
//   cl — cells looked past the stopping distance for a thing standing on the way (Pilot.clear)
//   ch, cf, cg, ca, cw, ct — the other vehicles (Pilot.cars): seconds of headway behind one going the same way, share of the brakes, cells
//     stopped short of one, cells looked past the stop, cells kept beside one, seconds kept between two over one place; cm — cells more kept
//     beside the place one on the move will be over than beside one that is there now (so one that stopped to wait is not in the way);
//     cs — the share of the two half widths kept free of one that stands (one parked at the kerb is passed close, the corridor of
//     Town.ahead: asking for more, the driver stood behind it for ever while nobody above it saw a thing to go round)
//   kl, km — the look for a wall to steer past (Pilot.wall): body lengths further than the stop, cells kept beside it, body lengths past the thing the line touches
const PILOT_PACE = { ba: 1, ag: .4, bb: .6, lk: .95, lb: .25, pg: 5, wr: .3, wb: .6, wm: 4, wg: 2, eb: .45, lf: .55, la: 14, lt: .6, lg: 2.5, lw: .8, cl: 2, ch: .6, cf: .55, cg: 3, ca: 14, cw: .3, ct: .5, cm: 2, cs: .85, kl: 1.3, km: 1, kb: 1 };
// the tiers of a manoeuvre (see plan): arc — cells a move of the search, lock — share of full lock, margin — room kept (cells: 1.45 a whole
// cell, .85 / .5 none past the body), sp — outline points every sp cells, cell / nh — the grid of poses, max — poses looked at
// shuffle: the K-turn (Plan.shuffle) and a short search on from its end (PILOT_LINK)
const PILOT_TIERS = [
  { k: 'coarse', arc: 5, lock: .9, margin: 1.45, sp: 1.2, cell: 2.5, max: 5000 },
  { k: 'shuffle' },
  { k: 'fine', arc: 2, lock: 1, margin: .85, sp: .6, cell: 1, max: 12000 },
  { k: 'inch', arc: .75, lock: 1, margin: .5, sp: .5, cell: .5, nh: 144, max: 12000 },
];
const PILOT_WIDE = 90;   // cells round a car and its goal that are looked through for a place to turn round in
const PILOT_EASE = 2.5;   // cells round the body that make a place wide enough for that
const PILOT_LINK = { arc: 4.5, lock: .9, margin: 1, sp: .8, cell: 2, max: 3000 };
// The street traffic of Town: as PILOT_TR, and it has judged the other vehicles itself (Town.round spaces its cars and sends them round each
// other; two sets of rules holding one car do not agree on who waits, so until Town.round is folded into Pilot.cars the traffic keeps to its own)
const ROAD_UP = .3, LV_R = 176, LV_ST = 8;   // the steepest a way climbs, and a little; how far a driver looks for others on it, and the stride of that look (Pilot.level)
const TOWN_TR = { thr: PILOT_TR.thr, cars: false, shoo: false };
const PILOT_TRAIT = { skill: 1, aggr: .5, care: .5, patience: .5, back: .5, courtesy: .5 };
// the drivers by trade: a taxi driver backs up and squeezes through like nobody else; the police press on and wait for nobody; a bus driver
// is calm and gives way; a fire engine is in a hurry but careful (a resident's own car takes the character of its owner, see trait)
const PILOT_KIND = {
  taxi: { skill: .95, aggr: .6, care: .55, patience: .35, back: .9, courtesy: .6 },
  cop: { skill: 1, aggr: .85, care: .45, patience: .15, back: .85, courtesy: .4 },
  call: { skill: .95, aggr: .75, care: .7, patience: .2, back: .6, courtesy: .7 },
  bus: { skill: .9, aggr: .25, care: .8, patience: .75, back: .3, courtesy: .85 },
};
const Pilot = {
  _R: null, rays: new Map(), ctl: PILOT_CTL, pace: PILOT_PACE, cuts: PILOT_CUT, algo: null,   // algo: other tiers for the manoeuvres of unbox (the benchmark, tools/escape.mjs)
  get R() { return this._R != null ? this._R : typeof Vis !== 'undefined' && Vis.far ? Math.min(PILOT_R, Vis.far(1)) : PILOT_R; },
  set R(v) { this._R = v; },
  // ways: L, at(s) → [x, z, yaw]; beyond the ends a way goes straight on
  arr(P) { return P.pw || (P.pw = { L: P.n - 1, at(s) { const i = clamp(s | 0, 0, P.n - 2), t = s - i, dx = P.x[i + 1] - P.x[i], dz = P.z[i + 1] - P.z[i]; return [P.x[i] + dx * t, P.z[i] + dz * t, Math.atan2(dx, dz)]; } }); },
  // the leading end of the car along a move of a manoeuvre, as a way for Pilot.life (which takes the body to lie along its way): m.R is the
  // way of the rear axle, and in a tight turn the nose (backing up, the tail) is well off it. The point at s + hl + e (s − hl − e backing)
  // is where that end is when the rear axle is e on along m.R
  lead(c, m) {
    const g = Kin.geo(c), hl = c.len / 2, X = this.ext(m.R), f = m.dir > 0, k = f ? hl - g.ar : -(hl + g.ar), j = f ? g.ar - hl : hl + g.ar;
    return { L: m.R.L, at(u) { const a = X.at(u + j); return [a[0] + Math.sin(a[2]) * k, a[1] + Math.cos(a[2]) * k, a[2]]; } };
  },
  // a way that goes on straight past its ends (a move of a manoeuvre: what is ahead of the front where the rear axle stops)
  ext(W) { return { L: W.L, at(s) { const o = s < 0 ? s : s > W.L ? s - W.L : 0, a = W.at(s - o); return o ? [a[0] + Math.sin(a[2]) * o, a[1] + Math.cos(a[2]) * o, a[2]] : a; } }; },
  navi(l) { return l.pw || (l.pw = { L: l.L, at(s) { const a = Navi.at(l, s), o = s < 0 ? s : s > l.L ? s - l.L : 0; return [a.x + Math.sin(a.yaw) * o, a.z + Math.cos(a.yaw) * o, a.yaw]; } }); },
  ray(z, dir) { const k = z * 4 + dir; let r = this.rays.get(k); if (!r) { const y = dir * Math.PI / 2; r = { L: 1e9, at: s => [s * dir, z, y] }; this.rays.set(k, r); } return r; },
  // the s of the point of the way nearest to (x, z), looked for from s0 - lo to s0 + hi
  proj(W, x, z, s0, lo, hi) {
    let bs = s0, bd = 1e18;
    for (let s = s0 - lo; s <= s0 + hi; s++) { const q = W.at(s), d = (q[0] - x) * (q[0] - x) + (q[1] - z) * (q[1] - z); if (d < bd) { bd = d; bs = s; } }
    let r = bs; bd = 1e18;
    for (const s of [bs - 1, bs]) {
      const a = W.at(s), b = W.at(s + 1), dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), ex = a[0] + dx * t - x, ez = a[1] + dz * t - z, d = ex * ex + ez * ez;
      if (d < bd) { bd = d; r = s + t; }
    }
    return r;
  },
  // the wheel: one rule with a few weights (PILOT_CTL, raced and bred on the cone course, tools/cones.mjs), the sum of three classical terms:
  //  - pursuit (pp): the arc of the rear axle through the point `look` ahead on the way (behind, backing up): tan δ = 2·wb·sin α / look,
  //    look = a + b·v (at least lo) + w·wheelbase;
  //  - the bend ahead fed forward (ff): δ = atan(wb·κ), κ — how fast the way turns a little ahead;
  //  - Stanley (st): the leading axle (the front one, the rear one backing up) onto its nearest point of the way: δ = heading error +
  //    atan(k·e / (ks + v)).
  // Where the body would touch a wall so, the driver aims elsewhere: further along the way and to a side of it (c.cut, PILOT_CUT, wall).
  // A driver's traits (c.drv, Pilot.trait) make the same rule sloppier: less skill looks further and reacts later.
  steer(c, W, s, rev, Cx) {
    const C = Cx || this.ctl, T = this.trait(c), g = Kin.geo(c), K = Vcls.get(c), v = Math.abs(c.v), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), sg = rev ? -1 : 1;
    let wa = 0;
    const loose = 1 + (1 - T.skill) * .8;
    if (C.pp) {
      const rx = c.x + fx * g.ar, rz = c.z + fz * g.ar, [lk, sd] = this.cuts[rev || Cx ? 0 : c.cut | 0], look = (Math.min(26, Math.max(C.lo, C.a + v * C.b)) + g.wb * C.w) * loose * lk, q = W.at(s + g.ar + sg * look);
      const dx = q[0] + Math.cos(q[2]) * sd - rx, dz = q[1] - Math.sin(q[2]) * sd - rz, D = Math.max(1, Math.hypot(dx, dz)), al = _wrap(Math.atan2(dx, dz) - c.yaw - (rev ? Math.PI : 0));
      wa += C.pp * Math.atan(2 * g.wb * Math.sin(al) / D) * sg;
    }
    if (C.ff) { const j = Math.max(2, C.fj + v * .2), k = _wrap(W.at(s + sg * (j + C.fo))[2] - W.at(s + sg * C.fo)[2]) / j; wa += C.ff * Math.atan(g.wb * k); }
    if (C.st && !g.rs) {   // (rear-wheel steering: the axle that steers trails, Stanley there would push it off; pursuit from the front one holds the line)
      const ax = rev ? g.ar : g.af, px = c.x + fx * ax, pz = c.z + fz * ax, sa = this.proj(W, px, pz, s + ax, 3, 3), q = W.at(sa);
      const e = (q[0] - px) * fz - (q[1] - pz) * fx, psi = _wrap(q[2] - c.yaw), ct = Math.atan(C.k * e / ((C.ks + v) * loose));
      wa += C.st * (rev ? -psi * C.hr + ct : psi + ct);
    }
    return clamp(-wa * (1 + Math.max(0, v - 12) / 22) / K.sa, -1, 1);   // the stick for that angle (Kin.drive turns the wheels less at speed)
  },
  // the traits of a driver (0 … 1): skill (how true the wheel and the pedals are), aggr (pace, taking bends hard), care (room kept),
  // patience (waiting before going round), back (ease backing up: the pace of a manoeuvre), courtesy (room given to people and animals).
  // One rule for everybody, only these numbers differ: c.drv sets them outright (any missing ones are those of a good, calm driver); else
  // the trade (PILOT_KIND: taxi, police, fire engine, bus); else the owner of the car (a resident: the character of Mind, 79_mind.js, and
  // how they feel now — angry presses on, frightened keeps more room, tired is sloppier); else the temperament of a driver of the traffic
  // (c.dv). Worked out once every two seconds of the world clock.
  trait(c) {
    const d = c.drv; if (d) return d.T || (d.T = Object.assign({}, PILOT_TRAIT, d));
    const k = c.mode === 'taxi' ? 'taxi' : c.mode === 'cop' ? 'cop' : c.mode === 'call' ? 'call' : c.kind === 'car_bus' ? 'bus' : null; if (k) return PILOT_KIND[k];
    const t = typeof Life !== 'undefined' && Life.T || 0; if (c._tr && Math.abs(t - c._trT) < 2 / 3600) return c._tr;
    const T = c._tr || (c._tr = {}); c._trT = t; Object.assign(T, PILOT_TRAIT);
    if (c.res && typeof Mind !== 'undefined') {
      const b = { ag: c.res }, m = Mind.of(b), n = Mind.now(b), i = m.i / 4, w = m.w / 4;   // the two axes, 0 … 1: "I" (strength, achievement) and "We" (order, warmth)
      T.skill = clamp(.6 + .35 * Math.max(i, w) - (1 - n.r) * .25, .3, 1); T.aggr = clamp(.35 + .5 * (i - w) + n.a * .6, 0, 1); T.care = clamp(.35 + .4 * w + n.f * .5, 0, 1);
      T.patience = clamp(.25 + .5 * w - n.a * .6, 0, 1); T.courtesy = clamp(.2 + .6 * w, 0, 1); T.back = clamp(T.skill - .2, 0, 1);
    } else if (c.dv != null) { T.aggr = clamp(c.dv, 0, 1); T.patience = clamp(1 - c.dv, .1, .9); T.courtesy = clamp(.8 - c.dv * .5, 0, 1); }
    return T;
  },
  // the pedals for the speed vt: the acceleration it takes to get there in about a fifth of a second, as far as the class allows
  pedals(c, vt, hard) {
    const K = Vcls.get(c), v = c.v, f = 1 - .5 * Math.min(1, Math.abs(v) / K.top) ** 2, a = (vt - v) * this.pace.pg;
    if (Math.abs(vt - v) < .08 && Math.abs(vt) < .3) return 0;   // standing: nothing pressed
    let thr;
    if (a >= 0) thr = v < -.05 ? Math.min(1, a / K.brk) : Math.min(hard, a / (K.acc * f));
    else thr = v > .05 ? Math.max(-1, a / K.brk) : Math.max(-hard, a / (K.acc * .6 * f));
    return Math.abs(thr) < .06 ? Math.sign(thr) * .06 : thr;   // (a touch of the pedal: let go it would roll on the drag)
  },
  // drive() for a caller that has no placing of its own: a step the physics does not take (just put somewhere, too far, no land ahead) is
  // rolled along the way with the same pedals, easing onto it. Without it the vehicle stood there with the speed it had, for everybody to wait for
  roll(c, W, s, vt, dt, o) {
    const ns = this.drive(c, W, s, vt, dt, o); if (ns != null || !(dt > 0)) return ns;
    this.speed(c, vt, dt, o); const q = s + c.v * dt, a = W.at(s), b = W.at(q), k = Math.max(0, 1 - dt * 4);
    c.x = b[0] + (c.x - a[0]) * k; c.z = b[1] + (c.z - a[1]) * k; c.yaw += Math.atan2(Math.sin(b[2] - c.yaw), Math.cos(b[2] - c.yaw)) * (1 - k); c.dist = (c.dist || 0) + c.v * dt; return q;
  },
  // the speed of a car that is too far to be driven through the physics: the same pedals, nothing else
  speed(c, vt, dt, o) { Drive.pedal(c, Vcls.get(c), this.pedals(c, vt, o && o.thr || .5), dt); },
  // for how long (seconds) a vehicle asked to go has not got out of a circle of a few cells. Speed does not tell it: a car that pushes at a
  // corner shakes at 5 cells a second and stays where it is, and one that rolls back and forth covers a way with no headway at all
  // (a driver that lets another vehicle go first, c.cwt, is held by nothing: its seconds do not count)
  still(c, dt, go) {
    const q = c.sa, w = this.waits(c, dt); if (!q || Math.hypot(c.x - q[0], c.z - q[1]) > PILOT_STILL) { c.sa = [c.x, c.z]; return c.stl = 0; }
    return c.stl = (c.stl || 0) + (go && !w ? dt : 0);
  },
  // does the driver wait for a vehicle it lets go first (cars, below)? Yes while that one gets on, told by its place too: one that shakes at a
  // corner does not. The seconds others stood before it are one count (PILOT_LET) from where the driver itself stands, whoever they were and
  // however often it lost them from sight: a count of each look anew never ended (30 s before a caravan at the kerb). Asked once a frame
  waits(c, dt) {
    const q = c.cwt; let w = c.wt1; if (!w || Math.hypot(c.x - w.cx, c.z - w.cz) > PILOT_STILL) w = c.wt1 = { cx: c.x, cz: c.z, q: null, x: 0, z: 0, n: 0, t: 0 };
    if (!q) return false;
    if (w.q !== q) { w.q = q; w.x = q.x; w.z = q.z; w.n = 0; } else if (Math.hypot(q.x - w.x, q.z - w.z) > PILOT_STILL) { w.x = q.x; w.z = q.z; w.t -= w.n; w.n = 0; }   // (n: of the count, what this one stood: it got on after all)
    w.n += dt; return (w.t += dt) < PILOT_LET;
  },
  // is the car driven through the physics this frame: near the player, on loaded land ahead of it and under it
  near(c) {
    const p = Walk.p, w = Walk.w; if (!p || !w || !w.inf || c.ghost) return false;
    if (c.pk > 0) return false;   // just put somewhere else (see drive)
    const r = c.phy ? this.R + 30 : this.R, dx = c.x - p.x, dz = c.z - p.z; if (dx * dx + dz * dz > r * r) return false;
    const a = c.len / 2 + 6 + Math.abs(c.v) * .6;
    return Town.loaded(c.x, c.z) && Town.loaded(c.x + Math.sin(c.yaw) * a, c.z + Math.cos(c.yaw) * a);
  },
  // the car leaves the physics: its axles where it stands, for the kinematic placing (Kin.track eases it onto its way)
  off(c) { if (c.phy) { c.phy = 0; Kin.sync(c, c.v < -.1); } },
  // one step of the driver (see the top of the file)
  drive(c, W, s, vt, dt, o) {
    c.lw = W; c.ls = s;   // the way ahead: where the turn signals look (79_lamps.js)
    if (c.pk > 0) c.pk -= dt;
    const want = vt > 1 || c.lk1;   // (it means to go on; or the caller has looked for animals itself and stops for one)
    if (!dt || !this.near(c)) { this.off(c); return null; }
    // the way was moved under the car (playing together, the owner's version of where it is): the old placing eases it over for a moment
    if (c.phy && Math.abs(s - c.ps) > 3) { this.off(c); c.pk = 1; return null; }
    c.phy = 1;
    const rev = o && o.dir ? o.dir < 0 : c.v < -.1 || vt < 0 && c.v < .3;
    let st = this.steer(c, W, s, rev, o && o.ctl);
    c.yw = null;   // who the step below slows down for: Town.heldBy sends an animal off the road for it
    if (!rev && vt > 1) { const u = Occ.beside(c, vt, W, s); if (Occ.bw) { vt = u; c.yw = Occ.bw; } }
    // the other vehicles: never faster than it still stops short of one in its way, there now or by the time it gets there (cars, below)
    if (!rev && !(o && (o.ctl || o.cars === false))) { const u = this.cars(c, W, s); if (vt > 0) vt = Math.min(vt, u); } else c.cwt = null;
    // people and animals: the same for whoever called (life, below). A caller that has looked this step itself (with its own skip: a taxi
    // and its fare) is not asked twice: life leaves a mark (c.lk1) that this step takes off
    if (c.lk1) c.lk1 = 0; else if (Math.abs(vt) > .3 && !(o && o.life === false)) { const lv = this.life(c, W, s, rev); c.lk1 = 0; if (lv < Math.abs(vt)) vt = rev ? -lv : lv; }
    let thr = this.pedals(c, vt, o && o.thr || .5);
    // the edge and the water: as far on as it takes to stop, rolling with the wheel as it is now, would a wheel be in the water or over an
    // edge (and is not now)? Then the brake, and c.edgeT counts how long it is held there (the caller looks for another way: a manoeuvre)
    const sg = Math.abs(c.v) > .3 ? Math.sign(c.v) : Math.sign(vt);
    if (sg && this.edge(c, sg)) { thr = Math.abs(c.v) > .3 ? -sg : 0; c.edgeT = (c.edgeT || 0) + dt; } else c.edgeT = 0;
    // a wall: no driver rolls its body into one faster than a crawl (wall, below): never faster than it can brake down to PILOT_CRAWL in
    // the room its body has ahead. (The brake by the room itself, (v² − crawl²) / 2·room: the pedals for a speed come a moment late, and
    // that moment was the wall. At a crawl it is as before: squeezing through, pulling up a cell from a wall, the physics slides it.)
    // (a driver moving its line sideways, o.ctl: the line it has now is not the line it will have further on, and rolled forward on it
    // the car ran into the side of the lane it was coming back to; that move is judged by who planned it, Town.pass / Town.round)
    const room = sg && !(o && o.ctl) ? this.wall(c, W, s, sg, null, vt) - this.pace.wg : 1e9;
    if (room < 1e8) {
      const v = Math.abs(c.v), r = Math.max(.3, room), k2 = PILOT_CRAWL * PILOT_CRAWL, need = (v * v - k2) / (2 * r), B = Vcls.get(c).brk;
      if (need > B * .15) thr = -sg * Math.min(1, need / B * 1.3); else if (v >= PILOT_CRAWL && thr * sg > 0 && v * v > k2 + B * .2 * r) thr = 0;
    }
    Drive.phys(c, thr, st, dt); c.jy = 0; Town.place(c, dt);
    if (!(o && o.shoo === false)) { const a = !rev && want && Math.abs(c.v) < .5 && Town.heldBy(c); Town.shoo(c, dt, Walk.p, a && a.no ? a : null); }   // an animal in the way: every driver sends it off
    return (c.ps = this.proj(W, c.x, c.z, s + c.v * dt, 4, 4));
  },
  // a manoeuvre (Plan, 73_plan.js): the moves forward and back to (gx, gz, gyaw); null when there is no way there. The search goes through
  // the tiers of PILOT_TIERS, coarse to fine: long arcs a little short of full lock with a cell of room kept first (quick, and the way a
  // good driver takes), then shorter arcs at full lock on a finer grid with the outline checked every half cell, then a bit at a time
  // ("по чуть-чуть", three quarters of a cell a move); and when none of them finds a way in its budget, the K-turn (Plan.shuffle) for the
  // heading alone. o.tiers / o.shuffle: other ones (the benchmark, tools/escape.mjs)
  plan(c, gx, gz, gyaw, o) { const G = this.planG(c, gx, gz, gyaw, o); let r; do r = G.next(); while (!r.done); return r.value; },
  *planG(c, gx, gz, gyaw, o = {}) {
    const g = Kin.geo(c), r0x = c.x + Math.sin(c.yaw) * g.ar, r0z = c.z + Math.cos(c.yaw) * g.ar, rgx = gx + Math.sin(gyaw) * g.ar, rgz = gz + Math.cos(gyaw) * g.ar;
    const room = o.room || Plan.box(c, r0x, r0z, rgx, rgz, o), t0 = now(); let n = 0;
    // a move that ran into something the plan had thought clear (Pilot.man, c.mno) is not planned again from the same spot: a driver who cannot
    // go on backing goes forward first (the recovery behaviour of a mobile robot: the way it came by is open). The search saw the car
    // touch, let it slide along at the least margin, and gave the same move into the same stalk again and again. Held the other way as well,
    // it tries that way back with another turn of the wheel: what was held at this spot stays ruled out (a tabu list, Glover 1989)
    const hb = c.mno, not = hb && Math.hypot(c.x - hb.x, c.z - hb.z) < 1.5 ? hb : null; if (!not) c.mno = null;
    let K = null;
    // no room to turn at all (a bus nose first in a blind alley a little wider than it is): back out the way it came first, as a driver does,
    // then (a short search from there) on to the goal; without that second part the way back alone, and the next plan starts where it ends.
    // (Before the tiers: in such an alley their searches only spend their whole budget, half a minute of a bus driver thinking)
    if (o.shuffle !== false && !o.tiers && !not) { const B = Plan.back(c, room);
      if (B) { const e = B.P[B.P.length - 1], S = yield* Plan.gen(c, gx, gz, gyaw, Object.assign({}, o, PILOT_LINK, { room, from: e })); n += Plan.last.n;
        return this.mk(c, Plan.moves(c, S ? { P: B.P.concat(S.P.slice(1)), g: B.g } : B), n, o, S ? 'back+link' : 'back', t0, room); } }
    for (const t of o.tiers || PILOT_TIERS) {
      if (t.k === 'shuffle') { if (o.shuffle === false || K) continue;
        // the K-turn for the heading, then (a short search from where it ends) on to the goal itself; without the second part the K-turn
        // alone is kept for the end, when nothing finer finds a way either (the driver steers on from there)
        K = Plan.shuffle(c, gyaw, { room, cones: o.cones }); if (!K || not && K.P[1] && K.P[1].dir === not.d) { K = null; continue; }
        const e = K.P[K.P.length - 1], S = yield* Plan.gen(c, gx, gz, gyaw, Object.assign({}, o, PILOT_LINK, { room, from: e })); n += Plan.last.n;
        if (S) return this.mk(c, Plan.moves(c, { P: K.P.concat(S.P.slice(1)), g: K.g }), n, o, 'shuffle+link', t0, room);
        continue;
      }
      const S = yield* Plan.gen(c, gx, gz, gyaw, Object.assign({}, o, t, { room, not })); n += Plan.last.n; if (S) return this.mk(c, Plan.moves(c, S), n, o, t.k || 'plan', t0, room);
      // it has to turn round and there is no room for that where it stands (a track on a bank, a lane between walls): the finer tiers would spend
      // their budget on the spot. A driver goes on to the next wide place, a yard or a crossing, and turns there: the same search in a wider room
      if (t.k === 'coarse' && !o.room && Math.abs(_wrap(c.yaw - gyaw)) > Plan.askew(c)) {
        const far = Plan.box(c, r0x, r0z, rgx, rgz, Object.assign({}, o, { R: PILOT_WIDE })), d = Plan.toTurn(c, far, gyaw, PILOT_EASE); if (d < c.len / 2 || d === Infinity) continue;
        const S = yield* Plan.gen(c, gx, gz, gyaw, Object.assign({}, o, t, { room: far, not, max: 3 * t.max, turn: PILOT_EASE })); n += Plan.last.n; if (S) return this.mk(c, Plan.moves(c, S), n, o, 'wide', t0, far);
      }
    }
    if (o.shuffle !== false && !K && !not) K = Plan.shuffle(c, gyaw, { room, cones: o.cones });
    if (K) return this.mk(c, Plan.moves(c, K), n, o, 'shuffle', t0, room);
    c.mno = null; this.shooOff(c, room); return null;   // (nothing the other way either: the next look is free again)
  },
  // no way for a manoeuvre: the animals that stand in its room are sent off, whoever drives and whatever for (a turn at the end of a road, a way
  // out of a corner, a stall), and the next look finds them gone. The look ahead of a driver (Town.shoo) names only who is on its way, and here
  // there is none: a cat behind a pickup held it for two minutes. room: of Plan.room; one that is on the run already is let be
  shooOff(c, room) {
    let n = 0; for (const e of Nav.bodies) { const q = e.o; if (e.car || e.th || !q.no || q.hide || q.go && q.run >= 1.8 || Math.abs(q.y - c.y) > 6) continue;
      if (q.x < room.x0 || q.z < room.z0 || q.x > room.x0 + room.nx || q.z > room.z0 + room.nz) continue; Fauna.shoo(q, c.x, c.z, c.yaw); n++; }
    if (n) { if (Veh.drawn(c)) Sfx.animal('horse', c); else Horn.toot(c); }
    return n;
  },
  mk(c, moves, n, o, how, t0, room) { return { moves, i: 0, s: null, hold: 0, n, how, ms: now() - t0, v: (o && o.v || 8) * (.7 + this.trait(c).back * .6), room, dk: Plan.discs(c, .5, .4, PLAN_INF) }; },   // (room, dk: the blocks as the plan saw them, the body a little bigger than it is: see manIn)
  // a manoeuvre worked out over a few frames: J.step(ms) works on it for at most ms milliseconds and returns undefined while it is not done,
  // then the manoeuvre (or null: no way)
  job(c, gx, gz, gyaw, o) {
    const G = this.planG(c, gx, gz, gyaw, o); let done = false, val;
    return { step: ms => done ? val : this.spend(l => { const t = now() + Math.min(ms, l); for (;;) { const r = G.next(); if (r.done) { done = true; return (val = r.value); } if (now() > t) return undefined; } }) };
  },
  // one purse a frame for the thinking of all the drivers (Town.update fills it with PILOT_MS and shuts it again: who thinks outside of a frame, a test
  // or a tool, is not held). The first who ask have it all and are through soonest; who finds it empty asks again in the next frame. Each had a
  // purse of his own before, and four drivers turning round at once took twelve milliseconds of a frame
  purse: Infinity,
  spend(f) { const l = this.purse; if (!(l > 0)) return undefined; const t = now(); try { return f(l); } finally { this.purse -= now() - t; } },
  // a push that got nowhere is remembered with the spot it was tried on (c.mno: the direction, the side the wheels were turned to): the next
  // plan made within a cell and a half of it begins with another move (planG, Plan.gen `not`)
  heldOn(c, d) {
    let B = c.mno; if (!B || Math.hypot(c.x - B.x, c.z - B.z) >= 1.5) B = c.mno = { x: c.x, z: c.z, d, tab: [] };
    B.d = d; B.tab.push([d, Math.abs(c.steer || 0) < .2 ? 0 : -Math.sign(c.steer)]);   // (the stick and the angle of the wheels have opposite signs, track)
  },
  // one step of a manoeuvre: each move at a walking pace, braking to a stop at its end; standing, the wheels are turned for the next move
  // before the car rolls (as a driver turns the wheel at the cusp). Returns true once the last move is done
  // The moves are tracked on the rear axle (which rolls only where the car points): the angle the search drove each piece with, fed forward,
  // plus a correction for how far the axle is off the arc (e) and how far the heading is off it (ψ) — the kinematic law κ = κ_plan − sg·m2·ψ
  // − m1·e, stable both ways (backing up the heading term changes sign). Far from the player (nothing to drive on) the middle of the car
  // follows W as any way.
  man(c, M, dt) {
    const m = M.moves[M.i], K = Vcls.get(c);
    if (!m) { if (this.near(c)) { Drive.phys(c, this.pedals(c, 0, .5), 0, dt); Town.place(c, dt); } else this.speed(c, 0, dt); return true; }
    const L = m.R ? m.R.L : m.W.L;
    if (M.s == null) { M.s = m.dir > 0 ? 0 : L; c.ps = M.s; M.hold = M.i ? .45 : .25; }
    const rem = m.dir > 0 ? L - M.s : M.s;
    // no way on along the move: something the plan did not know of holds the car (a rail, a kerb post, a car that came since), or somebody
    // stands on it for good. The manoeuvre is given up (M.no) for the caller to look again from where the car stands
    if (M.at == null || Math.abs(M.s - M.at) > .3 || M.on !== M.i || rem < .3) { M.at = M.s; M.on = M.i; M.idle = 0; } else if (!(M.hold > 0) && (M.idle += dt) > (M.go ? MAN_NO.push : MAN_NO.wait)) { M.no = 1; if (M.go) this.heldOn(c, m.dir); return true; }
    if (M.hold > 0) M.hold -= dt;
    let vt = M.hold > 0 || rem < .3 ? 0 : m.dir * Math.min(M.v, Math.sqrt(2 * K.brk * .3 * Math.max(0, rem - .2)) + .6);
    // somebody steps into the move, or a vehicle on the move will be in its way: wait for them (the move goes on where it was), for one that
    // only shakes where it is no longer than for one that stands (waits)
    if (vt && m.R) { const cv = m.dir > 0 ? this.cars(c, m.R, M.s - Kin.geo(c).ar, true) : 1e9, lv = Math.min(this.life(c, m.R, M.s - Kin.geo(c).ar, m.dir < 0, M.skip, true), cv > 1e8 || this.waits(c, dt) ? cv : 1e9); if (lv < Math.abs(vt)) vt = m.dir * (lv < .5 ? 0 : lv); }
    if (!vt === !!M.go) { M.go = vt ? 1 : 0; M.idle = 0; }
    if (m.R && dt && this.near(c)) {
      c.phy = 1; const g = Kin.geo(c);
      Drive.phys(c, this.pedals(c, vt, .5), this.track(c, m, M.s), dt); c.jy = 0; Town.place(c, dt);
      M.s = this.proj(m.R, c.x + Math.sin(c.yaw) * g.ar, c.z + Math.cos(c.yaw) * g.ar, M.s + c.v * dt, 3, 3); c.ps = M.s;
        const q = m.R.at(M.s); if (Math.hypot(c.x + Math.sin(c.yaw) * g.ar - q[0], c.z + Math.cos(c.yaw) * g.ar - q[1]) > MAN_NO.off) { M.no = 1; return true; }   // (slid along a wall, say: from here the plan leads nowhere)
    } else {
      const o = M.o || (M.o = { thr: .5, dir: 1 }); o.dir = m.dir;
      const ns = this.drive(c, m.W, M.s, vt, dt, o); if (ns != null) M.s = ns; else { this.speed(c, vt, dt); M.s = clamp(M.s + c.v * dt, 0, L); if (m.R) { const g = Kin.geo(c), q = m.R.at(M.s); c.yaw = q[2]; c.x = q[0] - Math.sin(q[2]) * g.ar; c.z = q[1] - Math.cos(q[2]) * g.ar; c.kt = null; Town.place(c, dt); } }   // (far: along the plan as everything far goes, nothing to drive on there)
    }
    if (rem < .3 && Math.abs(c.v) < .3) { M.i++; M.s = null; }
    return false;
  },
  // the same driving of a manoeuvre for a caller that runs the physics itself (Drive.step, the traffic back to its lane): the pedals and the
  // wheel [thr, st] for this frame, or null when the last move is done. Where the car got to is read at the start of the next call
  manIn(c, M, dt) {
    const g = Kin.geo(c), K = Vcls.get(c);
    for (;;) {
      const m = M.moves[M.i]; if (!m) return null;
      const L = m.R.L, rx = c.x + Math.sin(c.yaw) * g.ar, rz = c.z + Math.cos(c.yaw) * g.ar;
      if (M.s == null) { M.s = m.dir > 0 ? 0 : L; M.hold = M.i ? .45 : .25; } else M.s = clamp(this.proj(m.R, rx, rz, M.s, 3, 3), 0, L);
      const rem = m.dir > 0 ? L - M.s : M.s;
      if (rem < .3 && Math.abs(c.v) < .3) { M.i++; M.s = null; continue; }
      if (M.hold > 0) M.hold -= dt;
      let vt = M.hold > 0 || rem < .3 ? 0 : m.dir * Math.min(M.v, Math.sqrt(2 * K.brk * .3 * Math.max(0, rem - .2)) + .6);
      if (vt) { const lv = this.life(c, m.X || (m.X = this.lead(c, m)), M.s - g.ar, m.dir < 0, M.skip, true); if (lv < Math.abs(vt)) vt = m.dir * (lv < .5 ? 0 : lv); }   // (m.X: where the front, or the back, of the car goes along the move)
      // as far on as the car takes to stop, rolling as it does now: would it touch anything there (a post the follower swings the corner into, a car that
      // moved)? Then it stops short, and if it still would after a moment the manoeuvre is given up for a new one from where it stands
      const st = this.track(c, m, M.s);
      if (vt || Math.abs(c.v) > .1) {   // (rolling on to the end of a move too: the brakes may take longer than the profile thinks)
        const d = (Math.abs(c.v) > .1 ? Math.sign(c.v) : m.dir) * (Math.abs(c.v) * .3 + c.v * c.v / K.brk + .2);
        const e0 = this.touch(c, c.x, c.z, c.yaw, 0);
        const blk = this.sweep(c, d, (px, pz, y1) => { const qx = px + Math.sin(y1) * g.ar, qz = pz + Math.cos(y1) * g.ar; return M.room && !Plan.free(M.room, M.dk, qx, qz, y1) && Plan.hits(M.room, M.dk, qx, qz, y1) > Plan.hits(M.room, M.dk, rx, rz, c.yaw) || this.touch(c, px, pz, y1, 0) > e0 || !Drive.free(c, px, pz, y1); }) || this.edge(c, Math.sign(d));   // (the body's own outline never deeper into the blocks either: the follower strays from the plan by a little)   // (the blocks: the body as the plan drew it, a little bigger than it is; closer to them than that, never closer still)
        if (blk) { if (Math.abs(c.v) > .1) { c.phy = 1; return [-Math.sign(c.v), st]; } vt = 0; if ((M.bump = (M.bump || 0) + dt) > .6 && Math.abs(c.v) < .3) { if (rem > 2.5 || !M.moves[M.i + 1]) return false; M.i++; M.s = null; M.bump = 0; continue; } } else M.bump = 0;   // (near the end of a move: the next one, the other way, takes it from there)
      }
      c.phy = 1; return [this.pedals(c, vt, .5), st];
    }
  },
  // a driver with no manoeuvre to follow (it steers at its lane or path, or backs up a moment when stuck) still feels its way: the pedals
  // [thr, st] it would give, unless the car, rolling on as far as it takes to stop that way with that wheel, would touch a block (the body a little
  // bigger than it is, at body height over its ground: a step of one is the slope) or anything else (Drive.free); then the brake
  safe(c, thr, st) {
    const sg = Math.abs(c.v) > .3 ? Math.sign(c.v) : Math.sign(thr); if (!sg) return [thr, st];
    // (never deeper: more points of the outline a little bigger than the body in the blocks, or more of the body's own outline. The count of
    // the bigger one alone stays the same while a car that already brushes a wall slides along it and turns its corner into it)
    const d = sg * (Math.abs(c.v) * .3 + c.v * c.v / Vcls.get(c).brk + .2), n0 = this.touch(c, c.x, c.z, c.yaw), e0 = n0 && this.touch(c, c.x, c.z, c.yaw, 0);
    // (rolling with the wheel as it is now, and as it is being turned to: the rear of a car pulling out swings the way the wheel goes)
    const hit = (px, pz, y1) => { const n1 = this.touch(c, px, pz, y1); return n1 && (n1 > n0 || this.touch(c, px, pz, y1, 0) > e0) || !Drive.free(c, px, pz, y1); };
    if (this.sweep(c, d, hit) || st && this.sweep(c, d, hit, clamp(-st, -1, 1) * Vcls.get(c).sa) || this.edge(c, sg)) return [Math.abs(c.v) > .3 ? -sg : 0, st];
    const y = c.yaw, sy = Math.sin(y), cy = Math.cos(y), W = this._sw || (this._sw = { L: 1e9, x: 0, z: 0, sy: 0, cy: 0, y: 0, at(s) { return [this.x + this.sy * s, this.z + this.cy * s, this.y]; } });
    Object.assign(W, { x: c.x, z: c.z, sy, cy, y });   // (people and animals: as along a way straight on, Pilot.life)
    if (this.life(c, W, 0, sg < 0) < Math.abs(c.v) + .5) return [Math.abs(c.v) > .3 ? -sg : 0, st];
    return [thr, st];
  },
  // would the car, rolling on (sg: forward 1, back -1) as far as it takes to stop with its wheel as it is, come to the water or an edge
  // (Drive.brink) where it is not at one now: at most eight poses along the way, the end always among them
  edge(c, sg) {
    if (!Drive.wheels(c) || Drive.brink(c, c.x, c.z, c.yaw)) return false;
    const v = Math.abs(c.v), d = sg * (v * .3 + v * v / Vcls.get(c).brk + 1.5), P = this.arc(c, d, null, 2, 8);
    for (let i = 0; i < P.length; i += 3) if (Drive.brink(c, P[i], P[i + 1], P[i + 2])) return true;
    return false;
  },
  // No driver rolls its body into a wall faster than a crawl, whoever it is and whatever way it was given (a way that runs too near a
  // house, a bend the nose swings wide of, a thing put on the road). The driver rolls its own car forward in its head: the bicycle of the
  // game (Kin.drive: the wheels follow the hands with a lag and turn less at speed) under its own wheel rule (steer) along its way, pulling
  // away as it means to, two cells a step, a little further than it takes to stop, the body half a cell bigger than it is. wall() is how
  // far it gets before the body stands in a wall (into) where it does not now; 1e9: free. Pilot.drive then keeps the speed to what the
  // brakes take off in that room: the assured clear distance ahead of the traffic law, so in a tight place a driver slows by itself, and a
  // wall across its way it meets at a crawl (PILOT_CRAWL), where the blow breaks nothing. Looked at every fourth frame (the answer is
  // kept, less the way rolled since): a look costs about a thousand cells. As far as the way goes: where it ends the driver stops by itself.
  // Forward the look goes a body's length further and keeps a cell of room (PILOT_PACE.kl, km), and a wall there is steered past: the same
  // wheel rule with its aim further along the way and up to 4 cells to a side of it, the one it has or the first of PILOT_CUT that
  // rolls free with that room, else the one that gets furthest (c.cut, as long as it takes). A line that rolls free with half a cell is kept:
  // between two kerbs close by, asking for more there made the driver weave and brush them. The middle of a car can be on its line to a tenth of a cell
  // while the outer corner of its nose sweeps half its length wide of it in a tight bend: a taxi caught a lamp post at every ride there and
  // pressed on against it. (Sampling a few ways of driving on, throwing out those that touch, the least change first: the lattice of
  // Werling et al. 2010, the dynamic window of Fox et al. 1997.)
  wall(c, W, s, sg, ctl, vt) {
    if ((c.wfn = (c.wfn || 0) + 1) & 3 && c.wfs === sg) return (c.wf -= Math.abs(c.v) / 60);
    c.wfs = sg; if (!c.cut && Math.abs(c.v) < PILOT_CRAWL && Math.abs(vt || 0) < PILOT_CRAWL) return (c.wf = 1e9); if (!Walk.w || !Drive.wheels(c) || c.air > .05 || c.rl) return (c.wf = 1e9);
    const K = Vcls.get(c), v0 = Math.max(2, Math.abs(c.v)), N = this.pace, D = v0 * N.wr + v0 * v0 / (2 * K.brk * N.wb) + N.wm, was = c.cut | 0, aim = sg > 0 && !ctl;
    let far = D + c.len * (was ? N.kl + N.kb / 2 : N.kl); const look = (k, inf) => { c.cut = k; return this.reach(c, W, s, sg, null, vt, far, inf); }, ks = [was, ...this.cuts.keys()].filter((k, i) => k && (!i || k !== was)), free = inf => ks.find(k => look(k, inf) > 1e8);
    // already in one: no room, so it goes on at a crawl, as the physics lets it, and no faster (with "free" it pulled away along the wall and
    // broke its next block), and aims where its body, a little slimmer, comes off it
    if (this.into(c, c.x, c.z, c.yaw, c.y, 0)) { if (aim) { const k = look(0, -.6) > 1e8 ? 0 : free(-.6) || 0; c.cut = k; } return (c.wf = N.wg); }
    if (aim) {
      let cut = 0, best = look(0, was ? N.km : .5); if (best > 1e8) return (c.wf = 1e9);   // free along the way as it is, and a body's length further: free (back to it only with the room to spare)
      far = Math.max(far, best + c.len * N.kb);   // past it with the whole body: an aim that has only the nose past it when the look ends is no way round (it went for the wrong side of a trunk)
      // (none free: the one that gets furthest, but not an aim far aside: before a wall right across the way that only drove the car deeper into its corner)
      cut = free(N.km) || free(.5) || free(.1) || 0; if (!cut) for (const k of ks) { if (Math.abs(this.cuts[k][1]) > 2 * this.cuts[k][0]) continue; const r = look(k, .5); if (r > best + 1) { best = r; cut = k; } }
      c.cut = cut;
    }
    return (c.wf = this.reach(c, W, s, sg, ctl, vt, D, .5));
  },
  // how far (cells, up to D) the car gets, rolled forward so, before its body, inf bigger all round, stands in a wall; 1e9: free
  reach(c, W, s, sg, ctl, vt, D, inf) {
    const K = Vcls.get(c), g = Kin.geo(c), v0 = Math.max(2, Math.abs(c.v)), q = Object.create(c), ds = 2, rev = sg < 0; let v = v0;
    q.x = c.x; q.z = c.z; q.yaw = c.yaw; q.v = v * sg; q.wa = c.wa || 0;
    let y = c.y, sq = s;
    const end = (rev ? s : W.L - s) + .5;
    for (let e = ds; e <= D && e <= end; e += ds) {
      v = Math.max(v, Math.min(Math.abs(vt || 0), Math.sqrt(v * v + K.acc * ds))); q.v = v * sg;   // (pulling away out of a bend the wheels turn less and less: the nose runs wider than at the pace it has now)
      const t = -this.steer(q, W, sq, rev, ctl) * K.sa / (1 + Math.max(0, v - 12) / 22); q.wa += (t - q.wa) * (1 - Math.exp(-8 * ds / v));
      const tn = Math.tan(q.wa), b = Math.atan(-g.ar * tn / g.wb); q.yaw += sg * ds * Math.cos(b) * tn / g.wb; q.x += Math.sin(q.yaw + b) * ds * sg; q.z += Math.cos(q.yaw + b) * ds * sg;
      sq = this.proj(W, q.x, q.z, sq + ds * sg, 3, 3); y = this.under(q.x, q.z, y);
      if (this.into(c, q.x, q.z, q.yaw, y, inf, sg)) return e - ds;
    }
    return 1e9;
  },
  // How far (cells, up to D) the body gets past whatever stands beside its way: the roll of wall() with the best of the aims it may take there
  // (PILOT_CUT, the one it has first), pulling away at the pace vt; 1e9: past all of it. For a look that knows the line only (Town.ahead):
  // a trunk half a block too near the line is no wall to a driver who steers past it. Looked at by every fourth call, as wall() is
  past(c, W, s, D, vt) {
    if (!Drive.wheels(c) || !c.phy || c.air > .05 || c.rl) return 0; if ((c.prn = (c.prn || 0) + 1) & 3 && c.prs <= s && c.prs > s - 4) return c.pr - (s - c.prs);
    const was = c.cut | 0; let r = 0;
    for (const k of [was, ...this.cuts.keys()]) { if (r && k === was) continue; c.cut = k; r = Math.max(r, this.reach(c, W, s, 1, null, vt, D, .1)); if (r > 1e8) break; }
    c.cut = was; c.prs = s; return (c.pr = r);
  },
  // would the body at a pose (the ground about y there) stand in a wall: along its outline, pushed out a little, a column that rises more
  // than a step of the wheels (DRIVE_STEP) over the line from the ground under its tail to the ground under its nose. So a hill, a ramp, a
  // hump and a kerb are ground; a post, a house and a bank too steep to climb are walls. Rolled along (sg: which way) by two cells a step the end
  // that leads is looked at in three rows, so close that no block fits between the points (a trunk of one block slipped between two steps into the
  // body, and was there at one look and gone at the next), and the end that follows not at all: it comes where the body has been
  under(x, z, y) { const Y = Math.floor(y), t = Ground.cell(Walk.w, Math.floor(x), Math.floor(z), Y + DRIVE_STEP + 1, Y - DRIVE_STEP - 4); return t >= 0 ? t : y; },   // the ground near y under a point of a body rolled forward (whole cells: the kernel of 71_ground.js)
  into(c, x, z, yaw, y, inf = PLAN_INF, sg = 0) {
    const w = Walk.w, s = Math.sin(yaw), cs = Math.cos(yaw), hl = c.len / 2 + inf, hw = (c.wid || 6) / 2 + inf;
    const yr = this.under(x - s * (hl - 2), z - cs * (hl - 2), y), yf = this.under(x + s * (hl - 2), z + cs * (hl - 2), y);
    const at = (a, b) => { const X = Math.floor(x + s * a + cs * b), Z = Math.floor(z + cs * a - s * b), Y = Math.round(yr + (yf - yr) * (a + hl) / (2 * hl)) + DRIVE_STEP; return w.solid(X, Y, Z) || w.solid(X, Y + 1, Z); };
    for (let i = 0, n = Math.ceil(2 * hl); i <= n; i++) { const a = -hl + 2 * hl * i / n; if (at(a, -hw) || at(a, hw)) return true; }
    if (!sg) { for (let j = 1, n = Math.ceil(2 * hw); j < n; j++) { const b = -hw + 2 * hw * j / n; if (at(hl, b) || at(-hl, b)) return true; } return false; }
    for (let r = 0, n = Math.ceil(2 * hw / .75); r < 3; r++) for (let j = 0; j < n; j++) if (at(sg * (hl - r * 2 / 3), -hw + 2 * hw * (j + (r & 1 ? .25 : .75)) / n)) return true;
    return false;
  },
  // the poses along the arc the car rolls with its wheel as it is, every cell and a half up to d (signed) on: does hit(x, z, yaw) say yes at any?
  // (the end alone misses a corner it brushes on the way, or a car it rolls past)
  sweep(c, d, hit, wa) {
    const P = this.arc(c, d, wa, 1.5);
    for (let i = 0; i < P.length; i += 3) if (hit(P[i], P[i + 1], P[i + 2])) return true;
    return false;
  },
  // the poses of the middle of the car [x, z, yaw, …] every `step` cells of the way d (− back) with the wheels at wa (now: c.wa). The rear axle
  // rolls where the car points (Kin); the middle is ar ahead of it, so with the wheels turned it swings out to the side of the heading: a
  // car backing with the wheel turned moves its middle sideways, not straight back (the straight line missed a wall beside a reversing car)
  arc(c, d, wa, step, max) {
    const g = Kin.geo(c), k = Math.tan(wa == null ? c.wa || 0 : wa) / g.wb, n = Math.min(max || 1e9, Math.max(1, Math.ceil(Math.abs(d) / step))), rx = c.x + Math.sin(c.yaw) * g.ar, rz = c.z + Math.cos(c.yaw) * g.ar, P = [];
    for (let i = 1; i <= n; i++) { const e = d * i / n, y1 = c.yaw + e * k, ym = (c.yaw + y1) / 2, qx = rx + Math.sin(ym) * e, qz = rz + Math.cos(ym) * e; P.push(qx - Math.sin(y1) * g.ar, qz - Math.cos(y1) * g.ar, y1); }
    return P;
  },
  // how many points of the outline of the body at (x, z, yaw), pushed out a little, stand in a block at body height (0: none). A car already
  // touching may move, but never deeper in (more points in), as the follower guard (Plan.hits)
  touch(c, x, z, yaw, inf = PLAN_INF) {
    const w = Walk.w; if (!w) return false;
    const s = Math.sin(yaw), cs = Math.cos(yaw), hl = c.len / 2 + inf, hw = (c.wid || 6) / 2 + inf, y = Math.round(c.y), na = Math.ceil(2 * hl / .5), nb = Math.ceil(2 * hw / .5);
    const at = (a, b) => { const X = Math.floor(x + s * a + cs * b), Z = Math.floor(z + cs * a - s * b); for (let Y = y + 1; Y <= y + 4; Y++) if (w.solid(X, Y, Z) && (Y > y + 1 || w.solid(X, Y + 1, Z))) return true; return false; };
    let n = 0;
    for (let i = 0; i <= na; i++) { const a = -hl + 2 * hl * i / na; n += at(a, -hw) + at(a, hw); }
    for (let j = 1; j < nb; j++) { const b = -hw + 2 * hw * j / nb; n += at(-hl, b) + at(hl, b); }
    return n;
  },
  // the way out for a driver of the traffic who left its lane or route (Drive.pilot): when `need` (stuck, or facing away from where it has to
  // go) a manoeuvre to the pose G() → [x, z, yaw] is worked out over a few frames (standing on the brake meanwhile) and driven. Returns the
  // pedals and the wheel [thr, st] while it plans or drives one, null when the driver just steers (nothing planned, or no way: then it tries
  // again in two seconds, c.uf counts the failures). Only near the player: further away nothing is there to drive on
  unbox(c, dt, G, need) {
    if (c.um) { const r = this.manIn(c, c.um, dt); if (r) return r; c.um = null; c.stuck = 0; c.rev = 0; if (r === false) { c.ub = (c.ub || 0) + 1; c.uw = 0; c.ur = c.ub < 6; } else { c.ub = 0; return null; } }   // (given up short of a touch: a new one from here at once, a few times)
    if (c.uj) { const t0 = now(), M = c.uj.step(PILOT_MS); c.ucpu = (c.ucpu || 0) + now() - t0; if (M === undefined) return [this.pedals(c, 0, .5), 0]; c.uj = null; if (M) { c.um = M; c.uf = 0; c.uh = M.how; return this.unbox(c, dt, G, false) || [0, 0]; } c.uf = (c.uf || 0) + 1; c.uw = Math.min(30, 2 ** c.uf); return null; }   // (no way: again in 2, 4, 8 … s; something may move meanwhile)
    if (c.uw > 0) c.uw -= dt;
    if ((need || c.ur) && G && !(c.uw > 0) && this.near(c)) { const q = G(); if (q) { c.uj = this.job(c, q[0], q[1], q[2], Object.assign({ R: 30 }, c.ur && c.ub > 1 && !(this.algo && this.algo.tiers) ? { tiers: PILOT_TIERS.slice(2) } : null, this.algo)); c.ur = false; return [this.pedals(c, 0, .5), 0]; } }   // (given up more than once: the finer tiers only, whose body is drawn to the half cell)
    return null;
  },
  // where to get back to on a way: the first pose along it from s0 on (every few cells, from a turn's length out) where the car stands free
  // of blocks and of the others. W: a Pilot way; null: nothing free within reach. k: so many of them are passed over (a driver who found no
  // way to the first one tries the next)
  goal(c, W, s0, k = 0) {
    const r = Kin.rmin(c), h = c.len / 2, Y = [c.y], H = e => { for (let i = Y.length; i <= Math.ceil(Math.max(e, 0) / 2); i++) { const q = W.at(s0 + i * 2); Y.push(this.under(q[0], q[1], Y[i - 1])); } return Y[Math.ceil(Math.max(e, 0) / 2)]; }, F = [];
    for (const d of [1.5, 2.2, 3, 1, 4, 5.5]) { const e = r * d + h, y = H(e), q = W.at(s0 + e); if (!this.stands(c, q[0], q[1], q[2], y, Math.atan((H(e - h) - H(e + h)) / c.len))) continue; if (F.length === k) return q; F.push(e); }
    return F.length ? W.at(s0 + F[k % F.length]) : null;
  },
  // would the car stand free at a pose, on the ground that is there: y the height near it, tilt the slope. (Looked at from the height the car
  // has now, every place up a slope was under the ground and every place down it an edge, and a driver at the end of a track on a hill
  // found no place to turn to)
  stands(c, x, z, yaw, y, tilt) {
    const y0 = c.y, t0 = c.tilt, b0 = c.bank, al = (x - c.x) * Math.sin(c.yaw) + (z - c.z) * Math.cos(c.yaw);
    try {
      c.tilt = tilt; c.bank = 0; c.y = y + Math.tan(tilt) * al; const p = Drive.poise(c, x, z, yaw), on = Math.abs(p[0] - y) < DRIVE_STEP + 2; c.y = on ? p[0] : y; if (on) { c.tilt = p[1]; c.bank = p[2]; }
      return !Drive.buried(c, x, z, yaw, 1) && !Drive.brink(c, x, z, yaw) && !Occ.carAt(c, x, z, yaw) && !Occ.footAt(c, x, z, yaw, -.6);
    } finally { c.y = y0; c.tilt = t0; c.bank = b0; }
  },
  // the wheel on a move of a plan (see man): the stick for the angle of the front wheels
  track(c, m, s) {
    const C = this.ctl, T = this.trait(c), g = Kin.geo(c), K = Vcls.get(c), R = m.R, sg = m.dir, q = R.at(s), rx = c.x + Math.sin(c.yaw) * g.ar, rz = c.z + Math.cos(c.yaw) * g.ar;
    const psi = _wrap(c.yaw - q[2]), e = (rx - q[0]) * Math.cos(q[2]) - (rz - q[1]) * Math.sin(q[2]), loose = 1 + (1 - T.skill) * .8;
    const d = m.ff[R.seg(clamp(s + sg * C.mla, 0, R.L))], kap = Math.tan(d) / g.wb - (sg * C.m2 * psi + C.m1 * e) / loose;
    const wa = Math.atan(g.wb * kap), v = Math.abs(c.v);
    return clamp(-wa * (1 + Math.max(0, v - 12) / 22) / K.sa, -1, 1);
  },
  // a way with getting out of trouble. G: { W, s, v, o } (a Pilot way, where along it, the pace, the pedal options). The car follows W; when
  // something stands in the way (Pilot.clear) or the car pushes and does not move for longer than the driver's patience, the driver works
  // out a manoeuvre (Plan) to the first free pose of the way beyond the obstacle, forward and back as it takes, and drives it; then it goes on
  // along W. Nothing found: it waits and looks again in a moment. Nothing is ever passed through. Returns true at the end of W
  go(c, G, dt) {
    if (G.M) { if (this.man(c, G.M, dt)) { G.M = null; G.s = this.proj(G.W, c.x, c.z, G.s + G.j, G.j + 4, 8); c.ps = G.s; G.wait = 0; } return false; }
    const K = Vcls.get(c), T = this.trait(c), rest = G.W.L - G.s, free = this.clear(c, G.W, G.s);
    let vt = rest < .3 ? 0 : Math.min(G.v, this.bend(c, G.W, G.s, 34), Math.sqrt(2 * K.brk * this.pace.eb * Math.max(0, rest)) + .3);
    const lv = free ? this.life(c, G.W, G.s) : 0, q = c.wq, still = lv < .5 && this.stays(c, q, dt);   // (one that stands on the way: round it after a while)
    vt = Math.min(vt, lv);
    const ns = this.drive(c, G.W, G.s, vt, dt, G.o || PILOT_TR);
    if (ns != null) G.s = ns; else { this.speed(c, vt, dt, G.o); G.s += c.v * dt; }
    const held = this.still(c, dt, vt > 1) > 1, yld = this.waits(c, 0) && Math.abs(c.cwt.v || 0) > .3, stall = vt > 1 && (Math.abs(c.v) < .4 || held) && !yld;   // pressing on and not moving: against something (not: waiting for a vehicle on the move to pass), though it shakes there at 3 cells a second
    G.wait = (!free || stall || still) && !yld && (Math.abs(c.v) < .6 || held) && rest > 1 ? (G.wait || 0) + dt : 0;
    if (G.wait > 1.5 + T.patience * 5 && (G.retry = (G.retry || 0) - dt) <= 0) {
      G.retry = 2;
      const room = Plan.around(c, G.W, G.s, 90), dk = Plan.discs(c), g = Kin.geo(c);
      for (let j = c.len + 8; j < 90 && G.s + j < G.W.L + 4; j += 3) {
        const q = G.W.at(G.s + j), rx = q[0] + Math.sin(q[2]) * g.ar, rz = q[1] + Math.cos(q[2]) * g.ar;
        if (!Plan.free(room, dk, rx, rz, q[2])) continue;
        const M = this.plan(c, q[0], q[1], q[2], { room, max: 40000 }); if (M) { G.M = M; G.j = j; }
        break;
      }
    }
    return rest < 2 && Math.abs(c.v) < .3;
  },
  // The other vehicles (every kind: whatever is in Town.cars), with how they move. A driver looks along its own way as far as it takes to
  // stop and asks of every place on it: will the body of another be there while mine passes? Mine: from the moment my front can get there
  // at the soonest (pulling away as hard as the car can) to the moment my tail has left at the pace I have now. The other's: it is rolled
  // on along ITS way (the one its driver follows, c.lw / c.ls; one with no way: straight on as it goes) at the speed it has, and every
  // place of that way has the time its body comes over it and the time it has left. The two times overlap (ct seconds to spare): a conflict.
  //  - one going my way (a leader) is followed at the safe speed of Krauss (1998; the car-following model of SUMO): the speed from which I
  //    still stop behind it if it brakes as hard as it can, v = −b·τ + √(b²·τ² + v_l² + 2·b·gap), τ the headway ch;
  //  - one that stands in my way, or comes the other way in it, I stop short of (cg cells);
  //  - one behind me whose way comes over my body first follows me: it stops for me, I never for it;
  //  - one whose way crosses mine: the one on the right goes first (the rule of the road: SUMO's right-before-left junction), so of the
  //    two one goes and one waits, and which is which does not change while they brake (a rule by who is there first does: each slows
  //    for the other, then both go). One from my left is waited for all the same when it is in the place already, or comes too fast to
  //    stop short of it. The one that waits takes a gap as the gap-acceptance models do: it goes when it is through before the other comes.
  // Returns the speed that still stops in time (1e9: nobody); c.cwt — who it waits for. No look when nobody is near: one pass over Town.cars.
  // (mov: only those on the move: the plan of a manoeuvre already keeps clear of whoever stands)
  cars(c, W, s, mov) {
    const N = this.pace, K = Vcls.get(c), brk = K.brk * N.cf, v = Math.abs(c.v), hl = c.len / 2, hw = (c.wid || 6) / 2 + N.cw, look = v * N.ch + v * v / (2 * brk) + N.ca;
    c.cwt = null; const near = this._nearC || (this._nearC = []); near.length = 0;
    for (const q of Town.cars) { if (q === c || !q || q.hid || q.alt > 0 || mov && Math.abs(q.v || 0) < .3 || Occ.linked(c, q)) continue; const dx = q.x - c.x, dz = q.z - c.z, R = look + hl + (q.len || 10) + Math.abs(q.v || 0) * 4 + 8; if (dx * dx + dz * dz < R * R && this.level(c, q, 6)) near.push(q); }
    if (!near.length) return 1e9;
    const vs = Math.max(v, 3), TH = (look + c.len) / vs + N.ct, B = this._cs || (this._cs = new Float64Array(5 * 96)), mx = Math.sin(c.yaw || 0), mz = Math.cos(c.yaw || 0); let lim = 1e9;
    for (const q of near) {
      // the places its body is over from now on: [x, z, from, till, cells its front has to go to it] every body's half width of its way, as far as it gets while I pass
      const qv = q.v || 0, av = Math.abs(qv), mv = av >= .3, sg = qv < 0 ? -1 : 1, ql = (q.len || 10) / 2, qr = (q.wid || 6) / 2, rs = mv ? hw + qr : (hw - N.cw + qr) * N.cs, R2 = rs * rs, R2m = (hw + qr + N.cm) * (hw + qr + N.cm);
      const qw = q.lw && q.phy ? q.lw : null, sy = Math.sin(q.yaw || 0), cy = Math.cos(q.yaw || 0), QK = Vcls.get(q), qa = Math.max(1, QK.acc);   // (it comes over a place at the soonest pulling away as hard as it can, and has left at the latest at the pace it has now)
      const qe = Math.max(0, ql - qr), end = qe + (mv ? Math.min(av * TH, 260) : 0), st = Math.max(2, qr, (end + qe) / 95); let n = 0;   // (discs of its half width: the first and the last a half width inside its ends)
      for (let o = -qe; n < 96; o += st) { const g = Math.min(o, end), a = qw ? qw.at(q.ls + sg * g) : null; B[n * 5] = a ? a[0] : q.x + sy * sg * g; B[n * 5 + 1] = a ? a[1] : q.z + cy * sg * g; B[n * 5 + 2] = mv && g > qe ? (-av + Math.sqrt(av * av + 2 * qa * (g - qe))) / qa : 0; B[n * 5 + 3] = mv ? (g + qe) / av : 1e9; B[n * 5 + 4] = g - qe; n++; if (o >= end) break; }
      // does its way come over my body first, going my way there? Then it follows me and stops behind me (fo: how far it has to go to my body);
      // what its way does further on, round a bend that my front is at already, is no crossing: compared by the heading alone, it was one
      let fo = 1e9; if (mv && qv >= 0) for (let k = 0; k < n; k++) { const g = B[k * 5 + 4]; if (g <= 0) continue; const ex = B[k * 5] - c.x, ez = B[k * 5 + 1] - c.z; if (Math.abs(ex * mz - ez * mx) > hw + qr || Math.abs(ex * mx + ez * mz) > hl) continue;
        const yw = qw ? qw.at(q.ls + g + qe)[2] : q.yaw || 0; if (Math.sin(yw) * mx + Math.cos(yw) * mz > .5) { fo = g; break; } }
      const stop = av * av / (QK.brk * 1.6) + av * .3 + 1;   // cells from a place within which it can no longer stop short of it
      for (let e = 0; e <= look; e += 2) {
        const a = W.at(s + hl + e), ta = (-v + Math.sqrt(v * v + 2 * K.acc * e)) / K.acc - N.ct, tb = (e + c.len) / vs + N.ct;
        let now = false, t1 = 1e9, d1 = 0; for (let k = 0; k < n; k++) { const ex = B[k * 5] - a[0], ez = B[k * 5 + 1] - a[1], d2 = ex * ex + ez * ez; if (d2 >= R2m) continue; const ti = B[k * 5 + 2]; if (ti <= 0) { if (d2 >= R2) continue; now = true; break; } if (ti <= tb && B[k * 5 + 3] >= ta && ti < t1) { t1 = ti; d1 = B[k * 5 + 4]; } }
        if (!now && (t1 > 1e8 || d1 > fo)) continue;
        const hd = sy * Math.sin(a[2]) + cy * Math.cos(a[2]), hr = sy * Math.cos(a[2]) - cy * Math.sin(a[2]); let u;
        if (hd > .5 && qv >= 0) { if (!now) continue; const g = Math.max(0, e - N.cg), bt = brk * N.ch; u = Math.max(0, -bt + Math.sqrt(bt * bt + qv * qv + 2 * brk * g)); }   // a leader: where it is now
        else { if (!now && hr > .2 && d1 > stop) continue; u = Math.sqrt(2 * brk * Math.max(0, e - N.cg)); }   // (from my left and not there yet: it is the one to wait)
        if (u < lim) { lim = u; c.cwt = q; } break;
      }
    }
    return lim;
  },
  // Is q on the level of the driver c: at the height of c, or at the height the way of c has over there. A way climbs: fifty cells up a
  // steep track the one it leads to is nine cells higher, and two that met there forgot one another over and over (Town.pass), while a car
  // that stood on the way up was seen from 35 cells. (tol: cells up or down; far: how far off the asker cares; the way is asked only for one that a road of ROAD_UP could reach)
  // Every driver asks this of everybody near in every frame: the way is walked in strides of LV_ST samples,
  // nothing is made on the way, and a height once asked is kept with the way for a while (P.lv; the ground there may still be loading)
  level(c, q, tol, far = LV_R) {
    const d = Math.abs((q.y || 0) - c.y); if (d <= tol) return true;
    const R = c.route, P = R && R.path; if (!P || !P.rd) return false;
    const h2 = (q.x - c.x) * (q.x - c.x) + (q.z - c.z) * (q.z - c.z), up = (d - tol) / ROAD_UP; if (h2 > far * far || h2 < up * up) return false;
    const X = P.x, Z = P.z, a = clamp(Math.round(R.s) - far, 0, P.n - 1), b = clamp(Math.round(R.s) + far, 0, P.n - 1); let j = a, m = 1e18;
    for (let i = a; i <= b; i += LV_ST) { const dx = X[i] - q.x, dz = Z[i] - q.z, e = dx * dx + dz * dz; if (e < m) { m = e; j = i; } }
    const t = Walk.w ? Walk.w.tick | 0 : 0, L = P.lv && t - P.lv.t < 300 && t >= P.lv.t ? P.lv : (P.lv = { t, y: new Map() }), k = Math.round(j / LV_ST); let y = L.y.get(k);
    if (y === undefined) { const i = Math.min(P.n - 1, k * LV_ST); L.y.set(k, y = Town.hAt(X[i], Z[i], P)); }
    return Math.abs((q.y || 0) - y) <= tol;
  },
  // people and animals near the way (Nav.bodies, with how they move): the driver lets them go and passes only behind one that crosses,
  // never in front of it. Whoever is in the corridor of the car, or will be before its tail is past that point (and a moment more, the
  // more courteous the driver the longer), makes it stop short of them; one walking away from the way frees it as soon as it is out.
  // Returns the speed that still stops in time (1e9: nobody), c.wq — who it waits for (not c.lq: the taxi keeps its pose of the frame there, 79_taxi.js); skip: one not to wait for (the fare of a taxi)
  // (mov: only those on the move: the plan of a manoeuvre already keeps clear of whoever stands)
  life(c, W, s, rev, skip, mov) {
    const K = Vcls.get(c), T = this.trait(c), N = this.pace, brk = K.brk * N.lf, v = Math.abs(c.v), hl = c.len / 2, hw = (c.wid || 6) / 2 + N.lw + T.courtesy, sg = rev ? -1 : 1, look = v * v / (2 * brk) + N.la;
    c.wq = null; c.lk1 = 1; let lim = 1e9; const near = this._near || (this._near = []); near.length = 0;
    for (const e of Nav.bodies) { const q = e.o; if (e.car || q === skip || mov && Math.hypot(q.vx || 0, q.vz || 0) < .3) continue; const dx = q.x - c.x, dz = q.z - c.z; if (dx * dx + dz * dz < (look + hl + 16) ** 2 && this.level(c, q, 6)) near.push(q); }
    if (!near.length) { c.hb = 0; return lim; }
    const vs = Math.max(v, 3), t2 = (c.len + 3) / vs + N.lt + T.courtesy;
    for (let e = 0; e <= look; e += 2) {
      const a = W.at(s + sg * (hl + e)), t1 = e / vs + t2;
      for (const q of near) {
        const vx = q.vx || 0, vz = q.vz || 0, ax = q.x - a[0], az = q.z - a[1], L2 = vx * vx + vz * vz, t = L2 > .01 ? clamp(-(ax * vx + az * vz) / L2, 0, t1) : 0, ex = ax + vx * t, ez = az + vz * t;
        if (ex * ex + ez * ez < hw * hw) { const u = Math.sqrt(2 * brk * Math.max(0, e - N.lg)); if (u < lim) { lim = u; c.wq = q; } }
      }
      if (lim < 1e8) break;
    }
    this.honk(c, T, lim);
    return lim;
  },
  // somebody stands on the way and does not go: after a moment the driver honks, sooner and more often the less patient, twice if bold
  // (the horn is heard by those in front: 79_mind.js makes each step aside in their own manner). c.hb — since when it waits (seconds)
  // does the one it waits for (c.wq) stay where it is: it stands, or it moves about on one spot (an animal grazing, somebody pacing: they
  // have a speed and go nowhere) for two seconds. c.wo: where it was. dt: a frame of the driver (null: only ask)
  stays(c, q, dt) {
    if (!q) { c.wo = null; return false; }
    if (Math.hypot(q.vx || 0, q.vz || 0) < .3) return true;
    const o = c.wo; if (!dt) return !!o && o.q === q && o.t > 2;
    if (!o || o.q !== q || Math.hypot(q.x - o.x, q.z - o.z) > 2) { c.wo = { q, x: q.x, z: q.z, t: 0 }; return false; }
    return (o.t += dt) > 2;
  },
  honk(c, T, lim) {
    const q = c.wq, t = now() / 1000, still = q && lim < 1 && Math.abs(c.v) < 1 && this.stays(c, q) && c.mode !== 'you';
    if (!still) { c.hb = 0; return; } if (!c.hb) c.hb = t;
    if (t - c.hb > .8 + T.patience * 3 && t > (c.hn || 0)) { c.hn = t + 5 + T.patience * 8; if (typeof Horn !== 'undefined') Horn.toot(c, T.aggr > .6 ? 2 : 1); }
  },
  // the speed a bend ahead allows (A: how hard the tyres may be pushed sideways, cells/s²), braking for it in time with the brakes of the class;
  // never faster than the wheels can still turn for it (lock)
  bend(c, W, s, A) {
    const K = Vcls.get(c), T = Kin.tip(c), y0 = W.at(s)[2], N = this.pace, a = Math.min((A || 30) * N.ba, T ? T.A * .7 : 1e9) * (.8 + this.trait(c).aggr * N.ag); let v = 1e9;   // (a bold driver takes the bend harder; nobody takes it near tipping over: Kin.tip)
    const far = (c.v || 0) ** 2 / (2 * K.brk * N.bb) + 10;   // a fast one (a police car on a chase) looks as far as it takes to brake down: the bends further on too
    for (const j of PILOT_BEND) { if (j > 44 && j > far) break; const dy = Math.abs(_wrap(W.at(s + j)[2] - y0)); if (dy < .02) continue; v = Math.min(v, Math.sqrt(a * j / dy + K.brk * N.bb * j)); }
    return Math.min(v, this.lock(c, W, s));
  },
  // The wheels turn less at speed (Kin.drive: full lock / (1 + (v - 12) / 22) past 12 cells/s), so a bend tighter than that lock allows is
  // taken slower: at most 12 + 22·(lock / δ − 1), δ = atan(wb·κ) the angle the bend needs (a twentieth of the lock kept for corrections), braking
  // for it in time. How tight a bend is, is the way's own business; how fast this car may take it, the car's: a bus in a turning place it
  // can just keep to drives it at a crawl, not at the 30 cells/s the street allows a car there (it ran wide over the quay)
  // A bend a little tighter than the lock, and a short one, is missed by less than a hand at any walking pace: what counts is how far the heading falls
  // behind the way in it (lag: the turn the wheels cannot give, piece by piece, made up where the way is straighter), and with the lag by the way of
  // the bend how far the car runs wide. Up to KIN_LAG it is driven with the wheels hard over at the pace that lets them go that far; only behind
  // that the driver walks. So does one whose body cuts the bend by more than KIN_SWING (a bus, a fire engine: half a lane and more, wheelbase² / 2 radius):
  // who comes the other way has to see it and stop, and at a pace it was in his lane before he could (6 of 20 meetings of the arena touched, 2 now). (Any excess at all was a walk: 4 cells/s instead of 12 for a bend of 20 cells where 21 would have done, in two of three
  // legs through a town, and the crossing before it passed a third of the cars)
  lock(c, W, s) {
    const K = Vcls.get(c), g = Kin.geo(c), N = this.pace, top = K.sa * N.lk, kt = Math.tan(top) / g.wb; let v = 1e9, j0 = 0, y0 = W.at(s)[2], lag = 0, sg = 0;
    // (bend by bend: over the whole look an S would cancel out; in steps short enough that the tightest part of a bend is seen from as
    // far as it takes to brake for it: averaged over a long step far ahead it looked gentle, and a car changing lanes at 30 cells/s
    // braked only when it was in it, ran its nose wide and clipped a cone)
    for (let j = 3; j <= 45; j += 3) {
      const y1 = W.at(s + j)[2], t = _wrap(y1 - y0), dy = Math.abs(t) / (j - j0); y0 = y1;
      lag = Math.max(0, (Math.sign(t) === sg ? lag : 0) + (dy - kt) * (j - j0)); sg = Math.sign(t);
      if (dy > .002) { const d = Math.atan(g.wb * dy), vs = d > top ? lag > KIN_LAG || g.wb * g.wb * dy > 2 * KIN_SWING ? 4 : 12 : 12 + 22 * (top / d - 1); v = Math.min(v, Math.sqrt(vs * vs + K.brk * N.lb * j0)); }   // (braking gently for it: the pedals follow a falling speed a little late, Pilot.pedals)
      j0 = j;
    }
    return v;
  },
  // nothing in the way a stopping distance ahead along the way (behind, backing up): blocks at body height over the ground the car is on
  // (a wall, a fence, a row of cones: whatever a good driver would not drive into, a stick it could crush too) across the width of the car,
  // and vehicles, people and animals at the pose there (Drive.free). The ground may rise as the wheels climb it (Drive.phys): a step of one
  // cell with room for the body over it and ground going on behind it is the slope of the road, not a wall, and the look goes on from there
  // the ground under the end of car c that leads (sg 1: its front, -1: its back) at (x, z): on a slope or a flight of steps the body is
  // tilted (c.tilt, Susp), so that end stands higher or lower than its middle (c.y), a step for each 4 cells of a stair of 1 in 4. A look
  // ahead that started from the middle's height took the steps before the bumper for a wall (Pilot.clear, Town.ahead, Town.wallAhead).
  // The top of the column near there with air over it; none (a wall right at the bumper, or no blocks made there): the middle's
  foot(c, x, z, sg) {
    const w = Walk.w, y = Math.round(c.y - Math.tan(c.tilt || 0) * (c.len || 8) / 2 * sg), X = Math.floor(x), Z = Math.floor(z);
    const t = w ? Ground.cell(w, X, Z, y + DRIVE_STEP, y - DRIVE_STEP - 2) : -1;
    return t >= 0 ? t : Math.round(c.y);
  },
  clear(c, W, s, rev) {
    const K = Vcls.get(c), w = Walk.w, look = c.v * c.v / (2 * K.brk) + this.pace.cl + this.trait(c).care * 2, hl = c.len / 2, hw = (c.wid || 6) / 2 + .4, sg = rev ? -1 : 1;
    if (W.rough && w) return this.rough(c, W, s, sg, look, hl, hw);
    if (!rev && c.cut && c.wf > 1e8) return true;   // it steers past what stands on the way (wall): its body rolls free there
    let y0 = null; const fw = rev ? s : W.L - s;   // (as far as the way goes: the car never stands beyond its end, whatever is there)
    if (w) for (let e = 0; e <= Math.min(look, fw); e += 1) {
      const q = W.at(s + sg * (hl + e)), nx = Math.cos(q[2]), nz = -Math.sin(q[2]), fx = Math.sin(q[2]) * sg, fz = Math.cos(q[2]) * sg; let up = 0;
      if (y0 == null) y0 = this.foot(c, q[0], q[1], sg);   // (from the ground under the end that leads: on a slope or a flight of steps it is not that under the middle)
      for (let k = -hw; k <= hw + .01; k += 2 * hw / Math.ceil(2 * hw / .7)) {
        const px = q[0] + nx * k, pz = q[1] + nz * k, X = Math.floor(px), Z = Math.floor(pz);
        for (let Y = y0 + 1; Y <= y0 + 4; Y++) if (w.solid(X, Y, Z)) {
          if (Y > y0 + 1 || w.solid(X, Y + 1, Z) || w.solid(X, Y + 2, Z) || w.solid(X, Y + 3, Z) || !w.solid(Math.floor(px + fx), Y, Math.floor(pz + fz))) return false;   // (a lone block a cell high: a kerb stone, a cone)
          up = 1; break;
        }
      }
      y0 += up;
      // and down a step (a flight of steps, a kerb, the end of a deck): the look goes on from the ground it drops to under the middle
      if (!up) { const X = Math.floor(q[0]), Z = Math.floor(q[1]); if (!w.solid(X, y0 - 1, Z)) { const t = Ground.cell(w, X, Z, y0 - 1, y0 - 7); if (t >= 0) y0 = t; } }
    }
    const q = W.at(s + sg * Math.min(look, fw)); return Drive.free(c, q[0], q[1], q[2]);   // (the body moved on by the look: s is its middle. It was put back by half its length too, behind where it stands for a car longer than the look: a bus at the start of a way waited for the ground behind it)
  },
  // clear() for a way over open land (W.rough: a field, a meadow): across a wide machine the ground is not one height, so each lane of
  // the width follows its own ground, from under the middle of the vehicle (nothing stands there: it is there) to the end of the look. The
  // ground of the next cell may be up to a step the wheels climb (DRIVE_STEP) higher or anything lower; a block over it at the height of
  // the body (a wall, a rock, a bale, a branch) is in the way, as the physics has it (Drive.buried: leaves and cloth do not count)
  rough(c, W, s, sg, look, hl, hw) {
    const w = Walk.w, n = Math.ceil(2 * hw / .7), Y = Math.round(c.y), fw = sg < 0 ? s : W.L - s, ys = this._ys || (this._ys = []); ys.length = 0;
    const hard = (X, y, Z) => w.solid(X, y, Z) && !CRASH_DUST[w.pm[w.get(X, y, Z)]];
    for (let e = -hl; e <= hl + Math.min(look, fw); e += 1) {
      const q = W.at(s + sg * e), nx = Math.cos(q[2]), nz = -Math.sin(q[2]);
      for (let i = 0; i <= n; i++) {
        const k = -hw + 2 * hw * i / n, X = Math.floor(q[0] + nx * k), Z = Math.floor(q[1] + nz * k);
        let y0 = ys[i]; if (y0 == null) { const f = Ground.cell(w, X, Z, Y + 9, Y - 11, 2); y0 = f < 0 ? Y - 12 : f - 1; }
        let g = Ground.roof(w, X, Z, y0 + DRIVE_STEP, y0 - 8) - 1;
        if (g < -1) g = y0 - 8;   // a pit: Drive.free below looks at the edges
        else if (w.solid(X, g + 1, Z) || w.solid(X, g + 2, Z)) return false;
        for (let y = g + 3; y <= g + 5; y++) if (hard(X, y, Z)) return false;
        ys[i] = g;
      }
    }
    const q = W.at(s + sg * Math.min(look, fw)); return Drive.free(c, q[0], q[1], q[2]);   // (the body moved on by the look: s is its middle, Pilot.drive)
  },
};

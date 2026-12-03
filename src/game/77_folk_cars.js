// ---------- townsfolk with cars: who owns one, where it sleeps, which legs of a day are driven (planned towns, 37_urban.js) ----------
// Like the rest of a resident's life nothing here is stored or stepped: a car is where the clock says it is.
//   1. the census (Folk.carPop)  — households get cars as long as the car parks around their homes have room: those with the longest way
//                                  to work first. A car has one driver, its own stall by the home and, if the car park at work has room,
//                                  a staff stall there. The other stalls of a car park are a pool for whoever comes, a few are left to
//                                  strangers (the standing cars of Town.lots).
//   2. the day (Folk.carDay)     — goes through the visits of the driver's day in order and keeps track of where the car stands. A leg is
//                                  driven when the car is at hand and the place is far; once the car is out, the way home is always driven,
//                                  from wherever it was left. So the car is never in two places and always comes back for the night.
//   3. the stalls (Folk.pool)    — once a day all drives of the town to pool stalls are laid out in the order of their hours: every car gets
//                                  a stall nobody else has at that time.
//   4. a driven leg (Folk.carTrip) — on foot to the car, the drive (Urban.drive), on foot from the stall: three ways with their durations.
//   5. the car (Folk.carAt)      — in the stall of the last finished drive, or on the way of the current one.
// Only cars near the player get a body (an ordinary vehicle of 74_town.js: solid, it can be tapped; standing in its stall it can be taken).
// A car that meets the player, somebody on foot or a car ahead waits: the clock of its driver falls behind by a few seconds (ag.lag) and
// catches up afterwards, so the plan stays a pure function of the time and the delay never has to be stored or sent.
const FOLK_CARS = ['car', 'car', 'car', 'car', 'car_mini', 'car_mini', 'car_van', 'car_pickup', 'car_xl', 'car_xl', 'car_tri'];
const FOLK_BRD = 1.5;   // seconds to get in or out of the car: the still seconds at each end of a drive (Urban.at2 holds the car 1.5 s)
const LOT_YAW = [0, -Math.PI / 2, Math.PI, Math.PI / 2];   // a car in a stall stands nose in
const CAR_TOL = .25;     // hours a driven leg may come in after its hour: a driver who cannot leave any earlier is a quarter of an hour late at most
const CAR_HOME = 1.2;     // the last way home by car may take this much longer than on foot (the car has to come home), and so may the way to one's own stall at work
const CAR_NIGHT = 23.4;   // and is over by this hour: every car sleeps in its own stall
const CAR_REACH = 150;    // cells from a place to the car park one leaves the car in for it (Folk.lotOf, Folk.pool)
const POOL_SPARE = .4;    // hours a pool stall is kept after its car was to leave (a driver who runs late)
Object.assign(Folk, {
  cb: new Map(), h0: null,
  // ---- 1. who has a car ----
  carPop(P, s, A, HH) {
    Urban.net(P);
    // the bays along the kerbs are the residents' too (most of a town's cars sleep there, build 443); a few are left to strangers
    const LOTS = P.lots = P.parking.concat(Urban.kerbs(P));
    for (const lot of LOTS) { lot.nOwn = lot.nJob = lot.nUse = 0; for (const q of lot.stalls) { q.own = q.job = null; q.vis = !q.g || lot.ave || hash2(q.x, q.z, 71) < (lot.kerb ? .22 : lot.shop ? .34 : .16) ? 1 : 0; if (!q.vis) lot.nUse++; } }
    const free = (lot, x, z) => { let b = null, bd = 1e9; for (const q of lot.stalls) if (!q.vis && !q.own && !q.job) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; b = q; } } return b; };
    const L = [];
    for (const hh of HH) {
      let far = 0, drv = null; for (const m of hh.mem) if (m.role === 'a') { const sh = m.job.sh, d = sh ? Math.hypot(sh.x - hh.home.x, sh.z - hh.home.z) : 0; if (!drv || d > far) { far = d; drv = m; } }
      if (!drv) continue; const q = hash2(hh.i, 7, s.seed & 4095); if (far < 110 && q > .65) continue;   // no need of one: the job is round the corner (some have a car all the same)
      L.push([far + q * 60, hh, drv, far]);
    }
    L.sort((a, b) => b[0] - a[0] || a[1].i - b[1].i);
    const own = [];
    for (const [, hh, drv, far] of L) {
      // the stall by the home: the nearest car park that is not a shop's and has room (the business quarter and the centre keep half for those who come)
      let best = null, bd = 220; for (const lot of LOTS) { if (!lot.ok || lot.ave || lot.shop) continue; const cap = lot.kerb ? lot.nUse : P.zones[lot.zn].role === 'res' ? lot.nUse - 1 : lot.nUse >> 1; if (lot.nOwn >= cap) continue; const d = Math.hypot(lot.x - hh.home.x, lot.z - hh.home.z); if (d < bd) { bd = d; best = lot; } }
      const st = best && free(best, hh.home.x, hh.home.z); if (!st) continue;
      st.own = hh; best.nOwn++; hh.car = { st, drv, seed: (hh.seed ^ 0x0ca75eed) >>> 0, kind: FOLK_CARS[(hh.seed >>> 5) % FOLK_CARS.length] }; own.push(drv);
      // a stall at work
      const J = drv.job; if (J.k !== 'staff' || far <= 110) continue;
      let b2 = null, d2 = 170; for (const lot of LOTS) { if (!lot.ok || lot.ave || lot.nUse - lot.nOwn - lot.nJob <= (lot.shop ? 2 : 1)) continue; const d = Math.hypot(lot.x - J.sh.x, lot.z - J.sh.z); if (d < d2) { d2 = d; b2 = lot; } }
      const q = b2 && free(b2, J.sh.x, J.sh.z); if (q) { q.job = drv; b2.nJob++; J.st = q; }
    }
    for (const lot of LOTS) lot.pool = lot.ok && !lot.ave ? lot.stalls.filter(q => !q.vis && !q.own && !q.job) : [];
    P.pools = LOTS.filter(l => l.pool.length); P.own = own; P.poolD = null; P.pm = null;
  },
  // the car park for somebody who drives to a place (null — none near)
  lotOf(P, pl) {
    if (pl._lot !== undefined) return pl._lot; let b = null, bd = CAR_REACH;
    for (const lot of P.pools) { const d = Math.hypot(lot.x - pl.x, lot.z - pl.z); if (d < bd) { bd = d; b = lot; } }
    return pl._lot = b;
  },
  // where one stands to get into the car of a stall: between it and the next one
  stallPl(q) { if (q.pl) return q.pl; /* (a kerb bay has its own: Urban.kerbs) */ const hz = q.lot.dir & 1 ? 0 : 1; return q.pl = { x: q.x + .5 + (hz ? 5.5 : 0), z: q.z + .5 + (hz ? 0 : 5.5), snap: 1, nm: '🅿️' }; },

  // ---- 2. which legs of the day are driven ----
  // The day was laid out on foot (Folk.day: every visit has the walk to it in its hours), so on foot it always works. The car may only make
  // it quicker: a leg is driven when it fits the hours the plan gave it (Folk.carLate), and a round that could not bring the car home in
  // time is not begun (undo: its legs are walked, as planned). Up to build 523 the way home and the way to one's own stall at work were
  // driven whatever they took: somebody whose car stood 750 cells behind walked back for it and came home three hours late, the stall
  // was held past its hours and the next car found it taken.
  carDay(P, ag, V, tt) {
    const hh = ag.hh, hs = hh.car.st, J = ag.job, home = hh.pl, trip = []; let cl = hs, pv = null;   // cl: the stall (or the car park) the car stands in; pv: the visit it was driven to
    const undo = () => { for (let i = 0; i < trip.length; i += 2) { trip[i].car = trip[i].cr = null; trip[i].dep = trip[i + 1]; } trip.length = 0; cl = hs; pv = null; };
    for (let k = 0; k < V.length; k++) {
      const v = V[k], A = k ? V[k - 1].p : home, B = v.p; if (A === B || v.w) continue;   // a walk with the dog, a run, a family walk: on foot
      const out = cl !== hs, dAB = Math.hypot(A.x - B.x, A.z - B.z);
      // (a place round the corner from home: the car goes into its own stall, and the round is over)
      const tg = B === home || out && Math.hypot(hs.x - B.x, hs.z - B.z) < CAR_REACH ? hs : J.st && B.sh === J.sh ? J.st : null, lot = tg ? tg.lot : this.lotOf(P, B);
      if (!out && (A !== home || !lot || lot === hs.lot || dAB < 130)) continue;                    // the car is at home and so is the driver, and the place is not round the corner
      if (out && tg !== hs && (!lot || lot === (cl.lot || cl) || Math.hypot(cl.x - B.x, cl.z - B.z) < 90)) continue;   // the car is out and near enough to the next place: on foot (the way home is always driven)
      const est = this.carEst(P, ag, A, cl, tg || lot, B);
      if (this.carLate(v, est, tt(A, B)) > (tg === J.st ? CAR_HOME : CAR_TOL)) { if (B === home) undo(); continue; }          // it does not fit: on foot; and the way home that does not fit means the car should not have gone
      if (!out) trip.length = 0; trip.push(v, v.dep);
      v.cr = v.car = { a: pv ? null : hs, pv, b: tg, lot, d0: v.dep, d1: 0, est };   // (d0: when one would leave on foot, d1: by car; v.cr: the leg as planned here, Folk.pool starts from it)
      if (v.s != null && !v.hm) v.dep = Math.max(v.e0, v.s - est * 1.1 - .03);   // leave in time for the drive: later than on foot when the car is quicker, earlier when the way to it and from it takes longer
      v.car.d1 = v.dep;
      if (tg === hs) { cl = hs; pv = null; } else { cl = tg || lot; pv = v; }
    }
    if (cl !== hs) undo();   // the day ends away from home without a way to drive back (the last way is a walk with the dog): the car stays at home
  },
  // how much later than the plan allows a leg comes in when it takes `est` hours (game hours; walk: what the plan counted for it on foot).
  // A visit begins at its hour, or when the walk of the plan would have got there (an early shift far away is late on foot too). At home in
  // the middle of the day one has to be back in time to leave again; at night CAR_HOME later than on foot, and before CAR_NIGHT.
  carLate(v, est, walk) {
    if (!v.hm) return Math.max(v.e0, v.s - est * 1.1 - .03) + est - Math.max(v.s, v.dep + walk);   // (one may leave earlier for the car, as early as the visit before ends)
    return v.dep + est - (v.t < 90 ? Math.max(v.s, v.t - .08) : Math.min(CAR_NIGHT, Math.max(v.s, v.dep + walk) + CAR_HOME));
  },
  // how long a driven leg takes, roughly (game hours): for planning. a, b: a stall, or a car park (one of its stalls will do)
  carEst(P, ag, A, a, b, B) {
    const qa = a.stalls ? a.pool[0] : a, qb = b.stalls ? b.pool[0] : b, r = qa !== qb && Urban.drive(P, qa, qb);
    return (Math.hypot(A.x - a.x, A.z - a.z) + Math.hypot(B.x - b.x, B.z - b.z)) * 1.35 / ag.sp + (r ? r.dur : (Math.abs(a.x - b.x) + Math.abs(a.z - b.z)) * 1.6 / URB_V[1] + 20) / HOUR_S + .02;
  },
  // and at the very most (for Folk.left: is there any need to look at the real ways?)
  carMax(ag, v, A) { const c = v.car, a = c.a || c.pv.car.b || c.pv.car.lot, b = c.b || c.lot; return ((Math.hypot(A.x - a.x, A.z - a.z) + Math.hypot(v.p.x - b.x, v.p.z - b.z)) * 2.6 + 30) / ag.sp + ((Math.abs(a.x - b.x) + Math.abs(a.z - b.z)) * 2.2 / URB_V[2] + 40) / HOUR_S; },

  // ---- 3. the pool stalls of the day ----
  // Every stay has its hours: from the leg that brings the car to the leg that takes it away (and POOL_SPARE more). A stall holds one car
  // at a time. When the car park of the place is full the next one within reach of the place will do; when all of them are full the
  // round is not driven (P.over counts them): its legs are walked as planned, and the stalls it took before are free again. Up to build
  // 523 such a car went to any car park of the town, however far, and when the town was full two cars stood in one stall.
  pool(P, D) {
    P.poolD = D; P.over = 0; P._pg = 1; const tours = [];
    // (always from the rounds as Folk.carDay made them, also for a day that was given its stalls before: the answer is the same every time)
    for (const ag of P.own) { let T = null; for (const v of this.day(P, ag, D).V) if (v.cr) { v.car = v.cr; v.dep = v.cr.d1; if (v.car.a || !T) tours.push(T = { ag, L: [], dead: 0 }); T.L.push(v); } }
    P._pg = 0;
    for (;;) {
      const stays = [], busy = new Map(); let bad = null;
      for (const T of tours) if (!T.dead) { let last = null; for (const v of T.L) { if (last) last.end = v.dep + POOL_SPARE; last = null; if (!v.car.b || v.car.pool) { v.car.pool = 1; v.car.b = null; stays.push(last = { v, ag: T.ag, s: v.dep, end: 99, T }); } } }
      stays.sort((a, b) => a.s - b.s || a.ag.i - b.ag.i);
      const take = (lot, st) => { for (const q of lot.pool) { const L = busy.get(q.id); if (!L || !L.some(x => x.s < st.end && x.end > st.s)) return q; } return null; };
      for (const st of stays) {
        const c = st.v.car, B = st.v.p; let q = take(c.lot, st);
        if (!q) { let bd = CAR_REACH; for (const lot of P.pools) { const d = Math.hypot(lot.x - B.x, lot.z - B.z); if (lot !== c.lot && d < bd) { const f = take(lot, st); if (f) { bd = d; q = f; } } } }
        if (!q) { bad = st.T; break; }
        let L = busy.get(q.id); if (!L) busy.set(q.id, L = []); L.push(st); c.b = q;
      }
      if (!bad) break;
      bad.dead = 1; P.over++; for (const v of bad.L) { v.dep = v.car.d0; v.car = null; }   // no stall for it: the round is walked, and the stalls are given out again without it
    }
    // (kept for the day: a driver whose day is made anew, after somebody asked about another day, gets the same stalls back without
    // the whole town being gone through again, Folk.pooled)
    const M = new Map(), PM = P.pm || (P.pm = new Map()); for (const ag of P.own) M.set(ag.i, ag.day.V.map(v => v.cr ? (v.car ? v.car.b : 0) : null));
    PM.set(D, M); if (PM.size > 8) PM.delete(PM.keys().next().value);   // (a week and a day: whoever goes through a week asks no day twice)
  },
  // the stalls of a driver's day, as the town gave them out for day D: kept (see above), or given out now
  pooled(P, ag, D) {
    if (P._pg) return; const M = P.pm && P.pm.get(D), r = M && M.get(ag.i); if (!r) return this.pool(P, D);
    const V = ag.day.V; for (let k = 0; k < V.length; k++) { const v = V[k]; if (!v.cr) continue; if (r[k] === 0) { v.dep = v.cr.d0; v.car = null; } else { if (!v.car.b) v.car.pool = 1; v.car.b = r[k]; } }
  },

  // ---- 4. a driven leg ----
  carTrip(P, ag, day, k) {
    const V = day.V, v = V[k], c = v.car, A = k ? V[k - 1].p : ag.hh.pl;
    const a = c.a || c.pv.car.b, b = c.b, pa = this.stallPl(a), pb = this.stallPl(b);
    const r1 = c.r1 || (c.r1 = this.route(P, A, pa)); if (!r1) return undefined;
    const r3 = c.r3 || (c.r3 = this.route(P, pb, v.p)); if (!r3) return undefined;
    let r2 = Urban.drive(P, a, b);
    if (!r2) { const len = Math.hypot(b.x - a.x, b.z - a.z) || 1; r2 = { p: [a.x + .5, a.z + .5, b.x + .5, b.z + .5], L: new Float32Array([0, len]), T: new Float32Array([0, len / URB_V[2]]), len, dur: len / URB_V[2] + 3, rev: 0, revT: 0 }; }   // no way for a car (should not happen): straight there
    const t1 = r1.len / ag.sp + .01, t2 = r2.dur / HOUR_S, t3 = r3.len / ag.sp;
    return v.tp = { car: 1, a, b, r1, r2, r3, r: r3, t1, t2, t3, sp: ag.sp, lag: 0, dur: t1 + t2 + t3 };
  },
  // what the driver is doing on a driven leg, in words (null — already there, or not known yet)
  carSay(ag, v, h) {
    const tp = v.tp, nm = this.plName(v.p), to = v.hm ? '' : ' · ' + tr('к {0}', 'by {0}', this.hm(v.s));
    if (!tp) return h < (v.s || 99) - .02 ? (v.hm ? '🚗 ' + tr('едет домой', 'is driving home') : '🚗 ' + tr('едет: ', 'is driving: ') + (nm || v.tx) + to) : null;
    const t = h - (v.ed != null ? v.ed : v.dep);
    if (t < tp.t1) return '🚶 ' + tr('идёт к машине', 'is walking to the car') + to;
    if (t < tp.t1 + tp.t2) return v.hm ? '🚗 ' + tr('едет домой', 'is driving home') : '🚗 ' + tr('едет: ', 'is driving: ') + (nm || v.tx) + to;
    if (t < tp.dur) return v.hm ? '🅿️ ' + tr('идёт со стоянки домой', 'is walking home from the car park') : '🅿️ ' + tr('идёт со стоянки: ', 'is walking from the car park: ') + (nm || v.tx) + to;
    return null;
  },

  // ---- 5. where the car is at hour h ----
  // o.x, o.z, o.yaw, o.mv — it drives, o.rev — backwards; null — far from the point `p`; undefined — a way is not computed yet
  carAt(P, ag, D, h, p, o) {
    const hs = ag.hh.car.st, day = this.day(P, ag, D), V = day.V;
    const park = q => { o.x = q.x + .5; o.z = q.z + .5; o.yaw = q.kerb ? q.yaw : LOT_YAW[q.lot.dir & 3]; o.mv = 0; o.rev = false; return o; };
    for (let j = V.length - 1; j >= 0; j--) {   // the last driven leg that has begun (a driver who runs late has not left yet: look at the leg before)
      const c = V[j].car; if (!c || V[j].dep > h) continue;
      const a = c.a || c.pv.car.b, b = c.b;
      if (p && (Math.min(a.x, b.x) - this.cR > p.x || Math.max(a.x, b.x) + this.cR < p.x || Math.min(a.z, b.z) - this.cR > p.z || Math.max(a.z, b.z) + this.cR < p.z)) return null;
      const ed = this.left(P, ag, day, j); if (ed === undefined) return undefined;
      if (h < ed) continue;
      const tp = this.trip(P, ag, day, j); if (!tp) return undefined;
      const t = h - ed; if (t < tp.t1) return park(a); if (t >= tp.t1 + tp.t2) return park(b);
      Urban.at2(tp.r2, (t - tp.t1) * HOUR_S, o); o.mv = 1; return o;
    }
    return park(hs);
  },
  // the body of a car: one of the looks of its class, by the seed of the household
  carBody(ag, st, y) {
    const C = ag.hh.car, R = RNG(C.seed), c = Town.build(C.kind, st.x, st.z, st.yaw, { R, seed: C.seed, solo: true }); if (!c) return null;
    for (const u of c.units) { u.crew = []; u.occ = []; }   // nobody rides along: its driver is a resident with a life of their own
    c.edge = false; c.mode = 'park'; c.dir = 1; c.v = 0; c.empty = true; c.still = 1; c.res = ag; c.steer = 0; return Spawn.place(c, 'skip', y);   // its place taken (a block, a car, somebody there): it is not there now
  },
  // every frame: bodies for the cars near the player, each put where it is now
  carsTick(dt, p, P, D, h, y, pl) {   // p: where the bodies are made (the player or the eye of the map), pl: the player
    this.cR = Sim.r(340); const cb = this.cb, dh = this.h0 == null ? 0 : Math.min(.03, Math.max(0, (h - this.h0 + 24) % 24)), o = this._c || (this._c = {}); this.h0 = h; let made = 0;
    for (const ag of P.own) {
      let c = cb.get(ag.i);
      if (c && (c.mode !== 'park' || !c.empty || Town.cars.indexOf(c) < 0)) { if (c.mode !== 'park' || !c.empty) { c.still = 0; c.res = null; ag.noCar = D; } cb.delete(ag.i); c = null; }   // the player took it: it is the player's now, the owner does without one today
      if (ag.noCar === D) continue;
      const st = this.carAt(P, ag, D, h - (ag.lag || 0), p, o); if (st === undefined) continue;
      if (!st || Math.hypot(st.x - p.x, st.z - p.z) > Sim.r(FOLK_CAR_R[c ? 1 : 0])) { if (c) { const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); cb.delete(ag.i); } ag.lag = 0; continue; }
      if (!c) { if (made >= (Sim.E ? 6 : 2)) continue; made++; c = this.carBody(ag, st, y); if (!c) continue; cb.set(ag.i, c); }
      c.resMv = st.mv;
      if (st.mv) {
        // somebody in the way: the player, a walker, a car ahead that goes the same way
        const sg = st.rev ? -1 : 1, fx = Math.sin(c.yaw) * sg, fz = Math.cos(c.yaw) * sg, hl = c.len / 2;
        const hit = (x, z, far, wide) => { const dx = x - c.x, dz = z - c.z, ah = dx * fx + dz * fz - hl; return ah > -1 && ah < far && Math.abs(dx * fz - dz * fx) < wide; };
        let block = !Walk.ride && Math.abs(pl.y - y) < 10 && hit(pl.x, pl.z, 9, 5.5);
        if (!block) for (const b of this.act.values()) if (!b.hide && b.ag !== ag && hit(b.x, b.z, 7, 5)) { block = true; break; }
        if (!block) for (const k of Town.cars) if (k !== c && (k.res ? k.resMv : k.mode === 'you' || Math.abs(k.v) > .5) && (k.mode === 'you' || Math.sin(k.yaw) * fx + Math.cos(k.yaw) * fz > .2) && hit(k.x, k.z, 9 + k.len / 2, 5.5)) { block = true; break; }
        if ((ag.push = Math.max(0, (ag.push || 0) - dt)) > 0) block = false; else if (block && (ag.lag || 0) > .2) { block = false; ag.push = 4; }   // waited long enough: squeeze through
        if (block) ag.lag = (ag.lag || 0) + dh; else if (ag.lag) ag.lag = Math.max(0, ag.lag - dh * .35);
        const step = Math.hypot(st.x - c.x, st.z - c.z), y0 = c.yaw; c.dist += step * sg; c.yaw = step > 30 ? st.yaw : _turn(c.yaw, st.yaw, dt * 8); c.v = step / Math.max(dt, .001) * sg;
        let dy = (c.yaw - y0) % TAU; if (dy > Math.PI) dy -= TAU; else if (dy < -Math.PI) dy += TAU;
        c.steer = clamp(c.steer + (clamp(dy / Math.max(dt, .001) * .7 * sg, -1, 1) - c.steer) * Math.min(1, dt * 6), -1, 1); c.x = st.x; c.z = st.z;
      } else { if (ag.lag) ag.lag = Math.max(0, ag.lag - dh * .35); c.x = st.x; c.z = st.z; c.yaw = Math.abs(c.v) > 0 ? _turn(c.yaw, st.yaw, dt * 8) : st.yaw; if (Math.abs(_turn(c.yaw, st.yaw, 9) - c.yaw) < .01) c.v = 0; c.steer *= Math.max(0, 1 - dt * 6); }
      c.y = Boom.sink(c, c.x, c.z, y, dt); Town.place(c, dt);
    }
  },
  // the driver sits at the wheel (the same seat arithmetic as the crews of the traffic, Town.seat). In the still seconds at both ends of the
  // drive (Urban.at2: "the door, the belt, the key") they get in and out by the driver's door: the one way of everybody (Drive.board)
  seatIn(c, st, y, dt) {
    const u = this.cb.get(c.ag.i); c.mob = 0; c.px = c.pz = 0; c.say = st.v.tx; for (const o of [c.bag, c.bike, c.pet]) if (o) o.on = 0;
    if (!u) { c.hide = 1; c.x = st.x; c.z = st.z; return; }
    const S = u.veh.seats && u.veh.seats[0]; c.inst.legs = 1; c.inst.arms = 4; c.gait = 0;
    const sx = S ? S[0] / 4 : 0, sz = S ? (S[1] - u.it.model.size[2] / 2) / 4 : 0, sy = S ? (u.veh.hip - c.inst.hip + (c.inst.hip < 8 ? 2 : 0)) / 4 : 0, q = Drive.body(u, sz, sx, sy);
    c.x = q[0]; c.y = q[1]; c.z = q[2]; c.yaw = u.yaw;
    const e = st.bt, B = FOLK_BRD, k = !S || e == null ? 1 : e < B ? e / B : st.bd - e < B ? 1 - (st.bd - e) / B : 1;
    if (k < 1) {
      const [x, z] = Drive.beside(u, 0, 1.4), out = e >= B, b = Drive.board(u, 0, out ? 'out' : 'in', [x, u.y, z], q);
      b.T = B; Drive.through(b, k * B, c); const m = b.m; c.inst.legs = (out ? 1 - m : m) > .5 ? 1 : 0; c.inst.arms = c.inst.legs ? 4 : 0;
    }
  },
  carsOff() { for (const c of this.cb.values()) { const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); } this.cb = new Map(); this.h0 = null; },
  // a tap on a resident's car: whose it is (the card of its driver)
  tapCar(c) { const ag = c.res; if (c.resMv) Sfx.play('honk'); toast('🚗 ' + tr('Чья машина: {0}', 'Whose car: {0}', ag.hh.sur), 1800); if (typeof Who !== 'undefined') Who.open(this.P, ag); },
});

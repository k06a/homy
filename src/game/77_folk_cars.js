// ---------- townsfolk with cars: who owns one, where it sleeps, which legs of a day are driven (planned towns, 37_urban.js) ----------
// Like the rest of a resident's life nothing here is stored or stepped: a car is where the clock says it is.
//   1. the census (Folk.carPop)  — households get cars as long as the car parks around their homes have room: those with the longest way
//                                  to work first, and some a second one (hh.cars; ag.car: the car somebody drives). A car has one driver, its own stall by the home and, if the car park at work has room,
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
// the places in a car of a class, the driver's among them: the least of all its looks (build/items/71_cars.mjs CAR.body: every class has a
// two-seater, a cargo three-wheeler has one saddle), for the plan counts with the class and the look is only drawn (tools/cede.test.mjs)
const FOLK_SEATS = { car: 2, car_mini: 2, car_van: 2, car_pickup: 2, car_xl: 6, car_tri: 1, car_police: 2, car_ambulance: 3 };
const FOLK_BRD = 1.5;   // seconds to get in or out of the car: the still seconds at each end of a drive (Urban.at2 holds the car 1.5 s)
const LOT_YAW = [0, -Math.PI / 2, Math.PI, Math.PI / 2];   // a car in a stall stands nose in
const CAR_TOL = .25;     // hours a driven leg may come in after its hour: a driver who cannot leave any earlier is a quarter of an hour late at most
const CAR_HOME = 1.2;     // the last way home by car may take this much longer than on foot (the car has to come home), and so may the way to one's own stall at work
const CAR_NIGHT = 23.4;   // and is over by this hour: every car sleeps in its own stall
const CAR_LEAST = 90;    // cells: nobody takes a car to a car park nearer than this (the one across the street: out of one stall and into the other there is no way to drive)
const CAR_REACH = 150;    // cells from a place to the car park one leaves the car in for it (Folk.lotOf, Folk.pool)
const CAR_WALKX = 2.6;   // the walk of a driven leg as the plan counts it: so many times the straight line and a little (Folk.carMax, Folk.walkOk)
const CAR_TRY = 3, CAR_SAME = 40;   // a car park that is far on foot tells the same of the ones within CAR_SAME cells; after CAR_TRY such places no more are asked (Folk.nearLot)
const FOLK_HELD = .2;     // hours of the clock a car waits before blocks built across its way (Occ.keep holds its body); then its owner leaves it there for the day
const FOLK_CAR2 = .5;     // the share of the households that would take a second car when another grown-up of theirs works far from home
const CAR_WITH = .1;      // hours a driver with somebody along may leave before the hour they would leave on foot
const POOL_SPARE = .4;    // hours a pool stall is kept after its car was to leave (a driver who runs late)
// A garage (37_estate.js) holds a car that leaves GAR_GAP cells of its room free. FOLK_LEN: the longest look of a class, cells
// (build/scale_items.mjs: its metres × 5; tools/garage.test.mjs holds the two together). The door of a garage (the item door_garage, a
// thing of the residents and not of the walls) rolls up GAR_AHEAD (hours of the clock: 3 s) before the car of the house moves within GAR_R cells of the opening
// and comes down GAR_AHEAD after, and for a player within GAR_NEAR: nobody goes through a shut door
const FOLK_LEN = { car: 24, car_mini: 20, car_van: 27, car_pickup: 30, car_xl: 27, car_tri: 18 };
const GAR_GAP = 3, GAR_AHEAD = 3 / HOUR_S, GAR_R = 14, GAR_NEAR = 16, GAR_SEE = 170, GAR_T = 1.6;
const GAR_ZONE = 16, GAR_BODY = 12;   // the manoeuvre of a garage: while the middle of the car is within GAR_ZONE cells of the door; the width of a body, cells
const GAR_WALK = 170, GAR_WANT = 60;   // a household without a drive keeps its car in a garage of the row of its quarter: how far it walks for one, and how much nearer than an open stall it counts
// The car of a post (Folk.duty): a venue whose posts go out in a car keeps one for every shift that has the two of its crew, in a stall
// by the venue. w: the mark of the posts of the crew (FOLK_POST), drv: which of the two drives, n: how many stops a round has, d: the
// hours of a stop, home: the stops are doors of homes and the car comes back to the venue after each (a call), else places of the town in one round;
// pt: a call takes somebody of the home along to the venue, who stays there for these hours (Folk.calls)
const FOLK_DUTY = {
  hospital: { car: 'car_ambulance', w: 'c', drv: 1, n: [1, 2], d: [.2, .35], home: 1, e: '🚑', tx: tr('на вызове', 'is on a call'), pt: [.5, .9], ptx: tr('в приёмном покое после вызова скорой', 'is at the hospital after a call') },
  police: { car: 'car_police', w: 'r', drv: 0, n: [2, 3], d: [.12, .25], e: '🚓', tx: tr('обходит улицы', 'is on patrol') },
};
const DUTY_BACK = .4, DUTY_NEAR = 90, DUTY_FAR = 450;    // hours before the end of the shift the car of a post is back in its stall; a stop of a round has its car park within DUTY_NEAR cells of its door and is no further than DUTY_FAR from the venue (a drive of about an hour of the clock)
Object.assign(Folk, {
  cb: new Map(), h0: null,
  // ---- 1. who has a car ----
  *carPop(P, s, A, HH) {
    Urban.net(P);
    // the bays along the kerbs are the residents' too (most of a town's cars sleep there, build 443); a few are left to strangers
    // (and the stalls of the houses come last in the list, Folk.homeLots: the numbers of the others stay what they are without them)
    const HL = this.homeLots(P), LOTS = P.lots = P.parking.concat(Urban.kerbs(P), HL), net = Urban.net(P);
    const stallSmooth = q => {
      if (!q.g || q.kerb || q.lot.home || q.lot.row) return true;
      const e = net.E[q.g.e]; if (!e) return false;
      const at = [q.g.x, q.g.z, e.w, e.p], o = {}, p = {};
      for (const nd of [e.a, e.b]) {
        const N = net.N[nd]; if (Math.hypot(N.x - q.g.x, N.z - q.g.z) < 2 || e.p && !Street.go(e, nd === e.a ? e.b : e.a)) continue;
        const r = Urban.lane([at, [N.x, N.z, e.w, e.p]], q, null, P); if (!r || !(r.revT > 0)) continue;
        Urban.at2(r, 0, o);
        for (let t = .05; t <= r.revT + .1; t += .05) {
          Urban.at2(r, t, p);
          if (Math.abs(Math.atan2(Math.sin(p.yaw - o.yaw), Math.cos(p.yaw - o.yaw))) > .18 || Math.hypot(p.x - o.x, p.z - o.z) > 28 * .05 + .25) return false;
          o.x = p.x; o.z = p.z; o.yaw = p.yaw;
        }
      }
      return true;
    };
    for (const lot of LOTS) { lot.nOwn = lot.nJob = lot.nUse = 0; for (const q of lot.stalls) { q.own = q.job = null; q.vis = lot.home ? 0 : lot.row ? (q.g ? 0 : 1) : !q.g || lot.ave || hash2(q.x, q.z, 71) < (lot.kerb ? .22 : lot.shop ? .34 : .16) || !stallSmooth(q) ? 1 : 0; if (!q.vis) lot.nUse++; } }
    const free = (lot, x, z, kind) => { let b = null, bd = 1e9; for (const q of lot.stalls) if (!q.vis && !q.own && !q.job && (!lot.row || this.garFit(P, q, kind))) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; b = q; } } return b; };
    for (const hh of HH) { hh.car = null; hh.cars = []; for (const m of hh.mem) { m.car = null; if (m.job) m.job.cd = null; } }
    // the cars of the posts first (FOLK_DUTY): one for every shift of a venue that has both of its crew, in the stall nearest to the
    // venue whose walk to the door is what the plan counts. Its driver has no car of their own: a driver has one car
    const own = [];
    for (const sh of P.shops) {
      const T = FOLK_DUTY[sh.kind]; if (!T || !sh.crew) continue;
      for (let q = 0; q < sh.crew.length; q++) {
        const L = sh.crew[q].filter(a => a.job.w === T.w); if (L.length < 2) continue;
        const C2 = []; for (const lot of LOTS) { if (!lot.ok || lot.ave || lot.home || lot.row) continue; const d = Math.hypot(lot.x - sh.x, lot.z - sh.z); if (d < 170) C2.push([d, lot]); }
        const st = yield* this.nearLotG(P, C2, this.shopPl(sh), lot => free(lot, sh.x, sh.z)); yield 'cars'; if (!st) continue;
        const drv = L[T.drv], mate = L[1 - T.drv]; st.own = sh; st.lot.nOwn++;
        drv.car = { st, drv, hh: drv.hh, seed: (sh.v.seed ^ 0x0d07ca75 ^ Math.imul(q + 1, 0x51ed27)) >>> 0, kind: T.car, duty: sh, mate }; mate.job.cd = drv; own.push(drv);
      }
    }
    const way = (hh, m) => { const sh = m.job.sh; return sh ? Math.hypot(sh.x - hh.home.x, sh.z - hh.home.z) : 0; };
    // who would have a car: of every household the grown-up with the longest way to work (some do without: the job is round the corner),
    // and of FOLK_CAR2 of the households another grown-up who works far from home. The cars go to the longest ways first, one list for
    // all: a second car for a long way comes before the first car of a household whose way is short
    const L = [];
    for (const hh of HH) {
      let far = 0, drv = null; for (const m of hh.mem) if (m.role === 'a' && !m.car) { const d = way(hh, m); if (!drv || d > far) { far = d; drv = m; } }
      if (!drv) continue; const q = hash2(hh.i, 7, s.seed & 4095);
      if (far >= 110 || q <= .65) L.push([far + q * 60, hh, drv, far]);   // no need of one: the job is round the corner (some have a car all the same)
      if (hash2(hh.i, 11, s.seed & 4095) >= FOLK_CAR2) continue;
      let f2 = 110, d2 = null; for (const m of hh.mem) if (m.role === 'a' && m !== drv && !m.car) { const d = way(hh, m); if (d > f2) { f2 = d; d2 = m; } }
      if (d2) L.push([f2 - 60 + q * 60, hh, d2, f2]);
    }
    L.sort((a, b) => b[0] - a[0] || a[1].i - b[1].i || a[2].i - b[2].i);
    // a car: the stall by the home (the nearest car park that is not a shop's and has room: the business quarter and the centre keep half
    // for those who come), its driver, and a stall at work where the car park there has room
    // (a small town where no home has such a car park in reach, only those of the shops: by night the customers are at home, so its
    // residents keep their cars in half of the stalls there, shared parking as towns have it; else nobody in it had a car)
    let shared = false;
    const give = function* (hh, drv, far) {
      // (the drive of the household's own plot first: nobody else parks there, and no walk from a car park)
      // (the first car of a household with two or more small children has three rows of seats: they all fit when one of the family takes them)
      const n = hh.cars.length, small = n ? 0 : hh.mem.filter(m => m.role === 'k' && m.age < FOLK_ESC).length, kind = small > 1 ? 'car_xl' : FOLK_CARS[((hh.seed >>> 5) + n * 5) % FOLK_CARS.length];
      let own1 = null; for (const lot of HL) if (lot.home && lot.ok && !lot.stalls[0].own && this.onPlot(lot.home, hh.home) && this.garTake(P, lot, kind)) { own1 = lot; break; }
      // (then a garage of the row of the quarter: one within GAR_WALK cells that holds the car counts GAR_WANT cells nearer than it is;
      // and any of them only when the walk from it to the door is what the plan counts for it, Folk.walkOk)
      const C = [], hx = hh.home.x, hz = hh.home.z;
      if (!own1) for (const lot of LOTS) {
        if (!lot.ok || lot.ave || lot.shop && !shared || lot.home) continue; const cap = lot.shop ? lot.nUse >> 1 : lot.row || lot.kerb ? lot.nUse : P.zones[lot.zn].role === 'res' ? lot.nUse - 1 : lot.nUse >> 1; if (lot.nOwn >= cap) continue;
        let d = Math.hypot(lot.x - hx, lot.z - hz); if (lot.row) { if (d > GAR_WALK) continue; d -= GAR_WANT; } if (d < 220) C.push([d, lot]);
      }
      const st = own1 ? free(own1, hx, hz, kind) : yield* this.nearLotG(P, C, hh.pl, lot => free(lot, hx, hz, kind)); if (!st) return; const best = st.lot;
      const car = { st, drv, hh, seed: (hh.seed ^ 0x0ca75eed ^ Math.imul(n, 0x51ed27)) >>> 0, kind };
      st.own = hh; best.nOwn++; hh.cars.push(car); if (!n) hh.car = car; drv.car = car; own.push(drv);
      const J = drv.job; if (J.k !== 'staff' || far <= 110) return; yield 'cars';
      const C2 = []; for (const lot of LOTS) { if (!lot.ok || lot.ave || lot.home || lot.row || lot.nUse - lot.nOwn - lot.nJob <= (lot.shop ? 2 : 1)) continue; const d = Math.hypot(lot.x - J.sh.x, lot.z - J.sh.z); if (d < 170) C2.push([d, lot]); }
      const q = yield* this.nearLotG(P, C2, this.shopPl(J.sh), lot => free(lot, J.sh.x, J.sh.z)); if (q) { q.job = drv; q.lot.nJob++; J.st = q; }
    }.bind(this);
    for (const [, hh, drv, far] of L) { yield* give(hh, drv, far); yield 'cars'; }   // (a walk a step: the way from a stall to its door is a search)
    if (!HH.some(hh => hh.car)) { shared = true; for (const [, hh, drv, far] of L) { yield* give(hh, drv, far); yield 'cars'; } }
    for (const lot of LOTS) lot.pool = lot.ok && !lot.ave && !lot.home && !lot.row ? lot.stalls.filter(q => !q.vis && !q.own && !q.job) : [];
    P.pools = LOTS.filter(l => l.pool.length); P.own = own; P.poolD = null; P.pm = null;
  },
  // The stalls of the houses: a plot of an estate with a drive (the pad of a row unit, the drive before a garage: plots[].pk of
  // 37_estate.js) is a car park of one stall for the household that lives on it, entered from its street like any other (Urban.gate).
  // A plot whose lane is no street of the cars (a path of a garden colony) has none
  // A stall inside a garage (pk[3] of a plot, a stall of a row of garages) knows its room and its opening (q.gar)
  homeLots(P) {
    if (P.hl) return P.hl; const out = P.hl = [], net = Urban.net(P), FX = [0, 1, 0, -1], FZ = [-1, 0, 1, 0]; let id = 0;
    // (the way out of a garage: straight to the kerb where the record tells how far the carriageway is, G.far of a row, so the car turns
    // in the street and not over the ground beside the forecourt; through a door tight round a car, straight until the nose of the
    // longest car the room holds is out of it, its front axle on the line of the room till then, Urban.at2)
    // (the street of a garage is the one its door opens to: looked for from the door, not from the stall deep in the room, which may
    // lie nearer to the street round the corner)
    const door = (G, dir) => Urban.gate(P, net, (G.x0 + G.x1 + 1) / 2 + FX[dir], (G.z0 + G.z1 + 1) / 2 + FZ[dir], FX[dir], FZ[dir]);
    const room = (q, G, dir) => {
      q.gar = G; const dc = Math.abs(((G.x0 + G.x1) / 2 - q.x) * FX[dir] + ((G.z0 + G.z1) / 2 - q.z) * FZ[dir]), wd = G.x1 - G.x0 + G.z1 - G.z0 + 1;
      if (G.far != null) q.out = Math.max(URB_OUT, dc + G.far - 2); else if (wd < GAR_BODY + 6) q.out = Math.max(URB_OUT, dc + (G.L - GAR_GAP) / 2 - URB_AX + 1); };
    for (const lot of P.parking) id += lot.stalls.length; id += P.kerb ? P.kerb.length : 0;
    for (const E of P.est || []) for (const pt of E.plots) for (const [x, z, dir, G] of pt.pk || []) {
      const q = { x, z, id: id++, g: G ? door(G, dir) : Urban.gate(P, net, x + .5, z + .5, FX[dir], FZ[dir]) }, lot = { home: pt, stalls: [q], x, z, ok: q.g ? 1 : 0, dir, pool: [] }; q.lot = lot; if (G) room(q, G, dir); out.push(lot);
    }
    // (and the rows of garages of the quarters, P.grow: a lot of garages, nobody's plot)
    for (const r of P.grow || []) { const lot = { row: 1, home: null, stalls: [], x: r.x, z: r.z, ok: 0, dir: r.dir, pool: [] }; for (const g of r.stalls) { const q = { x: g.x, z: g.z, id: id++, g: door(g.gar, r.dir), lot }; room(q, g.gar, r.dir); if (q.g) lot.ok = 1; lot.stalls.push(q); } out.push(lot); }
    return out;
  },
  onPlot(pt, home) { return home.x >= pt.x0 - 2 && home.x <= pt.x1 + 2 && home.z >= pt.z0 - 2 && home.z <= pt.z1 + 2; },
  // the car park for somebody who drives to a place (null — none near)
  lotOf(P, pl) {
    if (pl._lot !== undefined) return pl._lot; const C = [];
    for (const lot of P.pools) { const d = Math.hypot(lot.x - pl.x, lot.z - pl.z); if (d < CAR_REACH) C.push([d, lot]); }
    const q = this.nearLot(P, C, pl, lot => lot.pool[0]); return pl._lot = q ? q.lot : null;
  },
  // How far it is on foot from a stall to the place one leaves the car there for is asked of the net of the walkers, never of a ruler.
  // The plan counts the walk of a driven leg as CAR_WALKX times the straight line and a little (Folk.carMax): a stall is the stall of
  // a place (of a home, of a job, of a visit) only when the way a walker takes is no longer than that. (A restaurant 96 cells from a
  // car park with the wall of the town between the two: 783 cells on foot, and the leg came in 50 minutes after its hour.)
  walkOk(P, q, pl) {
    const M = pl._wk || (pl._wk = new Map()); let r = M.get(q.id); if (r !== undefined) return r;
    const max = Math.hypot(q.x - pl.x, q.z - pl.z) * CAR_WALKX + 30; r = this.walk(P, this.stallPl(q), pl, max) <= max; M.set(q.id, r); return r;
  },
  // Of the car parks C ([how far, car park], in any order) the stall of the nearest one that has a stall (stall(lot)) and is near the
  // place on foot too. One that is not tells the same of the ones around it (the bays along one kerb); after CAR_TRY such places
  // there is none: a place shut off from that many sides has no car park. The search of a walk is work (a few ms where a wall is in
  // the way), so the census asks in steps (nearLotG: a walk a step); a day that is being laid out asks at once
  nearLot(P, C, pl, stall) { const g = this.nearLotG(P, C, pl, stall); for (;;) { const r = g.next(); if (r.done) return r.value; } },
  *nearLotG(P, C, pl, stall) {
    C.sort((a, b) => a[0] - b[0]); const no = [];
    for (const [, lot] of C) {
      if (no.some(o => Math.abs(o.x - lot.x) + Math.abs(o.z - lot.z) < CAR_SAME)) continue; const q = stall(lot); if (!q) continue;
      if (this.walkOk(P, q, pl)) return q; if (no.push(lot) >= CAR_TRY) break; yield 'walks';
    }
    return null;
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
    // (the car of a post, Folk.duty: its rounds begin and end at the venue, and only the legs of a round are its legs, v.du)
    const hh = ag.hh, hs = ag.car.st, J = ag.job, duty = ag.car.duty, home = hh.pl, base = duty ? this.shopPl(duty) : home, trip = [], seats = FOLK_SEATS[ag.car.kind] || 1; let cl = hs, pv = null;   // cl: the stall (or the car park) the car stands in; pv: the visit it was driven to
    const undo = () => { for (let i = 0; i < trip.length; i += 2) { trip[i].car = trip[i].cr = null; trip[i].dep = trip[i + 1]; } trip.length = 0; cl = hs; pv = null; };
    for (let k = 0; k < V.length; k++) {
      // (a walk with the dog, a run, a family walk: on foot. What the driver does with others of the household who can ride along — a
      // small child taken to the nursery, the groceries for two (v.cg: how many ride), and the way home from it — may be driven)
      const v = V[k], A = k ? V[k - 1].p : home, B = v.p, cg = v.cg || (v.hm && k && V[k - 1].cg && V[k - 1].car ? V[k - 1].cg : 0); if (A === B || v.w && !cg || duty && !v.du) continue;
      if (cg >= seats) continue;   // they do not all fit: everybody walks
      const out = cl !== hs, dAB = Math.hypot(A.x - B.x, A.z - B.z);
      // (a place round the corner from home: the car goes into its own stall, and the round is over)
      const tg = B === base || out && Math.hypot(hs.x - B.x, hs.z - B.z) < CAR_REACH && this.walkOk(P, hs, B) ? hs : J.st && B.sh === J.sh ? J.st : null, lot = tg ? tg.lot : this.lotOf(P, B);
      if (!out && (A !== base || !lot || lot === hs.lot || dAB < 130 || Math.hypot(hs.x - (tg || lot).x, hs.z - (tg || lot).z) < CAR_LEAST)) continue;                    // the car is at home and so is the driver, and the place is not round the corner
      if (out && tg !== hs && (!lot || lot === (cl.lot || cl) || Math.hypot(cl.x - B.x, cl.z - B.z) < CAR_LEAST)) continue;   // the car is out and near enough to the next place: on foot (the way home is always driven)
      const est = this.carEst(P, ag, A, cl, tg || lot, B, v.w && v.w.sp);
      // with somebody along nobody is made to leave much earlier for the car than they would on foot (CAR_WITH: they are at home that long
      // before by the rule that brought them together); the first way of a morning with a child follows the rule of every driven leg
      // (the big shopping of the week is by car for what it carries, not for the time: the two kept the hours of the drive free, v.lead)
      if (cg && !v.hm && !(v.esc && k === 0) && v.s - est * 1.1 - .03 < Math.min(v.dep, v.s - (v.lead || 0)) - CAR_WITH) continue;
      if (this.carLate(v, est, tt(A, B)) > (tg === J.st ? CAR_HOME : CAR_TOL)) { if (B === base) undo(); continue; }          // it does not fit: on foot; and the way home that does not fit means the car should not have gone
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
  carEst(P, ag, A, a, b, B, sp) {
    const qa = a.stalls ? a.pool[0] : a, qb = b.stalls ? b.pool[0] : b, r = qa !== qb && Urban.drive(P, qa, qb);
    return (Math.hypot(A.x - a.x, A.z - a.z) + Math.hypot(B.x - b.x, B.z - b.z)) * 1.35 / (sp || ag.sp) + (r ? r.dur : (Math.abs(a.x - b.x) + Math.abs(a.z - b.z)) * 1.6 / URB_V[1] + 20) / HOUR_S + .02;
  },
  // and at the very most (for Folk.left: is there any need to look at the real ways?)
  carMax(ag, v, A) { const c = v.car, a = c.a || c.pv.car.b || c.pv.car.lot, b = c.b || c.lot; return ((Math.hypot(A.x - a.x, A.z - a.z) + Math.hypot(v.p.x - b.x, v.p.z - b.z)) * CAR_WALKX + 30) / ag.sp + ((Math.abs(a.x - b.x) + Math.abs(a.z - b.z)) * 2.2 / URB_V[2] + 40) / HOUR_S; },

  // ---- 3. the pool stalls of the day ----
  // Every stay has its hours: from the leg that brings the car to the leg that takes it away (and POOL_SPARE more). A stall holds one car
  // at a time. When the car park of the place is full the next one within reach of the place will do; when all of them are full the
  // round is not driven (P.over counts them): its legs are walked as planned, and the stalls it took before are free again. Up to build
  // 523 such a car went to any car park of the town, however far, and when the town was full two cars stood in one stall.
  // The stalls of a day are given out in steps (poolG): the day of every driver first, a driver a step, then the stalls. Whoever needs
  // them at once makes all the steps (pool); a frame of the game makes them a few ms at a time, before the first resident of the day
  // gets a body (Folk.warm). The steps keep the days they made: a day somebody made anew meanwhile gets its stalls from the record
  pool(P, D) { const r = P.plg && P.plg.D === D ? P.plg : (P.plg = { D, g: this.poolG(P, D) }); while (!r.g.next().done); if (P.plg === r) P.plg = null; },
  *poolG(P, D, ahead) {
    const tours = [], days = []; let over = 0;
    // (always from the rounds as Folk.carDay made them, also for a day that was given its stalls before: the answer is the same every time)
    for (const ag of P.own) {
      P._pg = 1; let d; try { d = this.day(P, ag, D); } finally { P._pg = 0; } days.push(d);
      let T = null; d.V.forEach((v, k) => { if (!v.cr) return; v.car = v.cr; v.dep = v.cr.d1; v.cr.A = k ? d.V[k - 1].p : ag.hh.pl; if (v.car.a || !T) tours.push(T = { ag, L: [], dead: 0, sp: d.sp }); T.L.push(v); });
      yield 'days';
    }
    for (;;) {
      const stays = [], busy = new Map(); let bad = null;
      for (const T of tours) if (!T.dead) { let last = null; T.L.forEach((v, i) => { if (last) last.end = v.dep + POOL_SPARE; last = null; if (!v.car.b || v.car.pool) { v.car.pool = 1; v.car.b = null; stays.push(last = { v, ag: T.ag, s: v.dep, end: 99, T, nx: T.L[i + 1] }); } }); }
      stays.sort((a, b) => (b.ag.car.duty ? 1 : 0) - (a.ag.car.duty ? 1 : 0) || a.s - b.s || a.ag.i - b.ag.i);   // (a car on duty first: nobody's shopping keeps an ambulance from its call)
      // (a stall of another car park than the one the plan counted with: the leg to it and the leg on from it still fit their hours
      // there, by the rule that let them be driven, Folk.carLate with the hour the car leaves at, or it is no stall for this car. Build 600:
      // a car sent to the next car park came to its next place 26 minutes over what a leg may be late)
      const late = (sp, v, est) => { const c = v.car, w = Math.hypot(c.A.x - v.p.x, c.A.z - v.p.z) * 1.4 / sp + .04; return c.d1 + est - (v.hm ? (v.t < 90 ? Math.max(v.s, v.t - .08) : Math.min(CAR_NIGHT, Math.max(v.s, c.d0 + w) + CAR_HOME)) : Math.max(v.s, c.d0 + w)); };
      const fits = (st, q) => { const v = st.v, c = v.car, ag = st.ag, n = st.nx;
        if (late(st.T.sp, v, this.carEst(P, ag, c.A, c.a || c.pv.car.b, q, v.p, v.w && v.w.sp)) > CAR_TOL) return false;
        return !n || late(st.T.sp, n, this.carEst(P, ag, v.p, q, n.car.b || n.car.lot, n.p, n.w && n.w.sp)) <= (n.car.b && n.car.b === ag.job.st ? CAR_HOME : CAR_TOL); };
      const take = (lot, st) => { for (const q of lot.pool) { const L = busy.get(q.id); if (!L || !L.some(x => x.s < st.end && x.end > st.s)) return q; } return null; };
      for (const st of stays) {
        const c = st.v.car, B = st.v.p; let q = take(c.lot, st);
        if (!q) { const C = []; for (const lot of P.pools) { const d = Math.hypot(lot.x - B.x, lot.z - B.z); if (lot !== c.lot && d < CAR_REACH) C.push([d, lot]); } q = this.nearLot(P, C, B, lot => { const q = take(lot, st); return q && fits(st, q) ? q : null; }); }
        if (!q) { bad = st.T; break; }
        let L = busy.get(q.id); if (!L) busy.set(q.id, L = []); L.push(st); c.b = q;
      }
      if (!bad) break;
      bad.dead = 1; over++; for (const v of bad.L) { v.dep = v.car.d0; v.car = null; }   // no stall for it: the round is walked, and the stalls are given out again without it
      yield 'stalls';
    }
    // (kept for the day: a driver whose day is made anew, after somebody asked about another day, gets the same stalls back without
    // the whole town being gone through again, Folk.pooled)
    const M = new Map(), PM = P.pm || (P.pm = new Map()); P.own.forEach((ag, i) => M.set(ag.i, days[i].V.map(v => v.cr ? (v.car ? v.car.b : 0) : null)));
    P.poolD = D; P.over = over; PM.set(D, M); if (PM.size > 8) PM.delete(PM.keys().next().value);   // (a week and a day: whoever goes through a week asks no day twice)
    const keep = ahead ? new Map() : null;
    P.own.forEach((ag, i) => { if (ag.day === days[i]) return; if (ag.day && ag.day.D === D) this.stalled(ag.day, M.get(ag.i)); else if (keep) keep.set(ag.i, days[i]); });
    if (keep) P.pd = { D, m: keep };
  },
  // the stalls of a driver's day, as the town gave them out for day D: kept (see above), or given out now
  pooled(P, ag, D) {
    if (P._pg) return; let M = P.pm && P.pm.get(D); if (!M) { this.pool(P, D); M = P.pm.get(D); }
    this.stalled(ag.day, M.get(ag.i));
  },
  stalled(day, r) { const V = day.V; for (let k = 0; k < V.length; k++) { const v = V[k]; if (!v.cr) continue; if (r[k] === 0) { v.dep = v.cr.d0; v.car = null; } else if (v.car) { if (!v.car.b) v.car.pool = 1; v.car.b = r[k]; } } },

  // ---- 3a. the car of a post ----
  // The round of the crew of a post's car on day D: what the two of them do between the hours at their post, the same for both (kept on
  // the car). A stop is a place with a car park of its own within reach, far enough from the venue to be driven to: a door of a home for a
  // call, a venue that is open for a patrol. The hours are the hours of the drive (Folk.carEst, as Folk.carDay will count it): a round is
  // driven for what it is, not for the time it saves, so whoever lays it out keeps its hours free (lead), and the car is back DUTY_BACK
  // before the shift ends. [{ p, s, e, lead }, …; base: 1 — back at the venue]
  dutyRound(P, drv, D, wd, pl) {
    const C = drv.car, sh = C.duty, J = drv.job, T = FOLK_DUTY[sh.kind], R = this.R(C.seed, 54, D), hs = C.st, sp = Math.min(drv.sp, C.mate.sp), S = [], out = [], n = R.int(T.n[0], T.n[1]), key = C.seed & 4095;
    const pick = (L, of) => { let tries = 0;
      for (const [, q] of L.map((q, j) => [hash2(j, key, D), q]).sort((a, b) => a[0] - b[0])) {
        const p = of(q); if (!p || Math.hypot(p.x - pl.x, p.z - pl.z) < 130 || Math.hypot(p.x - pl.x, p.z - pl.z) > DUTY_FAR || Math.hypot(p.x - hs.x, p.z - hs.z) < CAR_REACH) continue;
        // (by the ruler first: the walk is asked only of a place that may pass. Asked of every place, whether somebody has asked for its car
        // park before or not: the tries are counted after it, and a round is the same whoever lays it out and whenever)
        if (!P.pools.some(l => Math.hypot(l.x - p.x, l.z - p.z) <= DUTY_NEAR)) continue;
        if (++tries > n + 3) break; const lot = this.lotOf(P, p); if (!lot || lot === hs.lot || Math.hypot(lot.x - p.x, lot.z - p.z) > DUTY_NEAR) continue; S.push({ p, lot }); if (S.length >= n) break;
      } };
    if (T.home) pick(P.hh, hh => hh !== drv.hh && hh !== C.mate.hh ? hh.pl : null);
    else { pick(P.shops, q => !q.v.y0 && q !== sh && this.openOn(q, wd) ? this.shopPl(q) : null); S.sort((a, b) => Math.atan2(a.p.z - pl.z, a.p.x - pl.x) - Math.atan2(b.p.z - pl.z, b.p.x - pl.x)); }
    const lead = (A, a, b, B) => this.carEst(P, drv, A, a, b, B, sp) * 1.1 + .05; let t = J.s + R.range(.8, 1.6), A = pl, cl = hs;
    for (const q of S) {
      if (cl !== hs && (q.lot === cl || Math.hypot(cl.x - q.p.x, cl.z - q.p.z) < 90)) continue;   // (next door to where the car stands: Folk.carDay would walk it)
      const l1 = lead(A, cl, q.lot, q.p), d = R.range(T.d[0], T.d[1]), l2 = lead(q.p, q.lot, hs, pl); if (t + l1 + d + l2 > J.e - DUTY_BACK) continue;
      const st = { p: q.p, s: t + l1, e: t + l1 + d, lead: l1 }; out.push(st); t += l1 + d; A = q.p; cl = q.lot;
      if (T.home) { const bk = { p: pl, s: t + l2, lead: l2, base: 1 }; out.push(bk); if (T.pt) this.callPt(P, q.p.home, D, key, T, st, bk, pl); t += l2 + R.range(.5, 1.2); A = pl; cl = hs; }
    }
    if (cl !== hs) out.push({ p: pl, s: t + lead(A, cl, hs, pl), lead: lead(A, cl, hs, pl), base: 1 });
    return out;
  },
  // Whom a call takes to the venue: one of the home who is free from the minutes before the crew is at the door until back home on foot,
  // by what more people decided for the day (Folk.hard). Not a small child, and nobody of the crew of a post's car (their day asks for a
  // round, and a round asks for days: no day waits for itself). Kept on the stop and on the way back (pt, stay)
  callPt(P, hh, D, key, T, st, bk, pl) {
    const stay = T.pt[0] + (T.pt[1] - T.pt[0]) * hash2(hh.i, key, D + 7), s0 = st.s - .25;
    const m = hh.mem.map(m => [hash2(m.i, key, D), m]).sort((a, b) => a[0] - b[0]).map(q => q[1]).find(m => !(m.role === 'k' && m.age < 12) && !m.job.cd && !(m.car && m.car.duty)
      && this.fits(this.hard(P, m, D).F, { s: s0, d: bk.s + stay + Math.hypot(pl.x - hh.pl.x, pl.z - hh.pl.z) * 1.4 / m.sp + .15 - s0 }, this.eve(m.role))
      && this.hard(P, m, D).F.every(f => f.s > s0 || f.s + f.d + Math.hypot(f.p.x - hh.pl.x, f.p.z - hh.pl.z) * 1.4 / ((f.w2 || f.w || 0).sp || m.sp) * 1.1 + .1 <= st.s));   // (and home from what was before)
    if (m) { st.pt = bk.pt = m; bk.stay = stay; }
  },
  // the round of the car of driver drv on day D (kept on the car), null: one of the two has the day off
  round(P, drv, D, wd) { const C = drv.car; if (!this.works(drv, wd) || !this.works(C.mate, wd)) return null; return (C.rd && C.rd.D === D ? C.rd : (C.rd = { D, L: this.dutyRound(P, drv, D, wd, this.shopPl(C.duty)) })).L; },
  // The calls of day D that take somebody along: person → the wish of that person, a fixed thing at the venue from the minute the car is
  // back (kept on the plan by the day, as the blankets of the picnics are). It is decided by three, so it comes before the friends
  // (Folk.firm). The first car that calls somebody takes them: a second call to the same person that day comes home to nobody (pt is taken off)
  calls(P, D) {
    if (P.cl && P.cl.D === D) return P.cl.M; const M = new Map(), wd = ((D % 7) + 7) % 7; P.cl = { D, M };
    for (const drv of P.own || []) { const C = drv.car, T = C.duty && FOLK_DUTY[C.duty.kind]; if (!T || !T.pt) continue; const L = this.round(P, drv, D, wd); if (!L) continue;
      for (const q of L) { if (!q.base || !q.pt) continue; if (M.has(q.pt)) { const i = L.indexOf(q); L[i - 1].pt = q.pt = null; continue; }
        M.set(q.pt, { fx: 1, p: q.p, s: q.s, d: q.stay, e: T.e, tx: T.e + ' ' + T.ptx, sit: 1, hb: 1, cg: 0, w: { sp: Math.min(drv.sp, C.mate.sp), lag: 7.2 }, lead: q.s - L[L.indexOf(q) - 1].s + .35, amb: drv }); } }   // (lead: at home from a quarter of an hour before the crew is at the door)
    return M;
  },
  // the working day of one of the crew: [[place, from, to, what], …] for Folk.work, null — no round today (one of the two has the day
  // off, no place to drive to). o: what Folk.work says of the hours at the post. The driver takes the other one along (cg), who follows (Folk.rides)
  duty(P, ag, D, wd, pl, o) {
    const drv = ag.job.cd || ag, C = drv.car, mate = C.mate, L = this.round(P, drv, D, wd); if (!L || !L.length) return null;
    const T = FOLK_DUTY[C.duty.kind], J = ag.job, m = { w: { sp: Math.min(drv.sp, mate.sp), lag: ag === drv ? 0 : 3.6 }, cg: ag === drv ? 1 : 0, du: 1, nh: 1 }, out = [[pl, J.s, L[0].s - L[0].lead, o]];
    L.forEach((q, i) => out.push(q.base ? [pl, q.s, i + 1 < L.length ? L[i + 1].s - L[i + 1].lead : J.e, Object.assign({}, o, m, { lead: q.lead, bk: q })] : [q.p, q.s, q.e, Object.assign({ e: T.e, tx: T.e + ' ' + T.tx, pose: 0, lead: q.lead }, m)]));
    return out;
  },

  // ---- 4. a driven leg ----
  carTrip(P, ag, day, k) {
    const V = day.V, v = V[k], c = v.car, A = k ? V[k - 1].p : ag.hh.pl;
    const a = c.a || c.pv.car.b, b = c.b, pa = this.stallPl(a), pb = this.stallPl(b);
    const r1 = c.r1 || (c.r1 = this.route(P, A, pa)); if (!r1) return undefined;
    const r3 = c.r3 || (c.r3 = this.route(P, pb, v.p)); if (!r3) return undefined;
    let r2 = Urban.drive(P, a, b);
    if (!r2) { const len = Math.hypot(b.x - a.x, b.z - a.z) || 1; r2 = { p: [a.x + .5, a.z + .5, b.x + .5, b.z + .5], L: new Float32Array([0, len]), T: new Float32Array([0, len / URB_V[2]]), len, dur: len / URB_V[2] + 3, rev: 0, revT: 0 }; }   // no way for a car (should not happen): straight there
    const sp = (v.w && v.w.sp) || ag.sp, t1 = r1.len / sp + .01, t2 = r2.dur / HOUR_S, t3 = r3.len / sp;   // (with somebody along: at their pace)
    return v.tp = { car: 1, a, b, r1, r2, r3, r: r3, t1, t2, t3, sp, lag: 0, ps: 0, dur: t1 + t2 + t3 };
  },
  // ---- 4a. who rides along ----
  // Whoever of the household goes the same way at the same minute as its driver rides in the car: the small child somebody takes to
  // the nursery or fetches (Folk.escorts), the other one of the two who go for the groceries (Folk.pair). The driver decides (carDay:
  // a leg with v.cg), the others follow: v.ride = { ag: the driver, k: the leg of the driver's day, seat }, and the leg is the
  // driver's leg (rideTrip): on foot to the car a step behind, the drive on a seat of their own, on foot from the stall.
  // (Who leads never asks who follows, so no day waits for itself: a child asks whoever takes it, the second of a pair asks the one
  // who has the car, or the first of them when both have one.)
  // how many small children somebody takes (key 'am') or fetches ('pm') at the hours of job J: the seats the leg needs beside the driver's
  escN(hh, wd, key, c, J) { let n = 0; for (const [k, E] of this.escorts(hh, wd)) if (E[key] === c && k.job.s === J.s && k.job.e === J.e) n++; return n; },
  priv(ag) { return ag.car && !ag.car.duty ? ag.car : null; },   // the car of one's own (not the car of one's post)
  pairDrv(pr) { return this.priv(pr.a) ? pr.a : this.priv(pr.b) ? pr.b : null; },
  rides(P, ag, day) {
    const hh = ag.hh, V = day.V, D = day.D, wd = day.wd, L = [], cars = hh.cars && hh.cars.length, E = cars && ag.role === 'k' ? this.escorts(hh, wd).get(ag) : null;
    if (ag.job.cd) L.push([ag.job.cd, 1]);   // the crew of the car of a post: beside its driver
    // whom a call takes to the hospital: on the couch in the box, on the leg of the car back to its venue (the hour is the car's, not the walker's)
    { const k = V.findIndex(v => v.amb), v = V[k]; if (v && !v.ride && (k ? V[k - 1].p : hh.pl) === hh.pl) { const c = v.amb, U = this.day(P, c, D).V, j = U.findIndex(u => u.bk && u.bk.pt === ag); if (j > 0 && U[j].car && U[j].dep >= v.e0 - 1e-6) { v.ride = { ag: c, k: j, seat: 2 }; v.dep = U[j].dep; (U[j].rd || (U[j].rd = [])).push(ag); } } }
    if (E) for (const key of ['am', 'pm']) { const c = E[key]; if (c && c.car && c !== ag) { const sib = hh.mem.filter(m => { const e = this.escorts(hh, wd).get(m); return e && e[key] === c && m.job.s === ag.job.s && m.job.e === ag.job.e; }); L.push([c, 1 + Math.max(0, sib.indexOf(ag))]); } }
    const pr = cars && !E && this.pair(P, hh, D, wd), pd = pr && (pr.a === ag || pr.b === ag) ? this.pairDrv(pr) : null; if (pd && pd !== ag) L.push([pd, 1]);
    for (const [c, seat] of L) {
      const U = this.day(P, c, D).V;
      for (let k = 0; k < V.length; k++) {
        const v = V[k], A = k ? V[k - 1].p : hh.pl; if (v.ride || !v.w || A === v.p) continue;
        for (let j = 0; j < U.length; j++) {
          const u = U[j], c0 = u.car, uA = j ? U[j - 1].p : c.hh.pl; if (!c0 || !(u.cg || u.hm && j && U[j - 1].cg) || Math.abs(c0.d0 - v.dep) > .04) continue;
          if (Math.abs(u.p.x - v.p.x) + Math.abs(u.p.z - v.p.z) > 1 || Math.abs(uA.x - A.x) + Math.abs(uA.z - A.z) > 1 || u.dep < v.e0 - 1e-6) continue;   // (not at home yet when the car leaves: on foot)
          v.ride = { ag: c, k: j, seat }; v.dep = u.dep; (u.rd || (u.rd = [])).push(ag); break;
        }
      }
    }
  },
  rideTrip(P, ag, day, k) {
    const v = day.V[k], c = v.ride.ag, T = this.trip(P, c, this.day(P, c, day.D), v.ride.k); if (!T) return undefined;
    if (!T.car) { v.ride = null; return this.trip(P, ag, day, k); }
    return v.tp = { car: 1, a: T.a, b: T.b, r1: T.r1, r2: T.r2, r3: T.r3, r: T.r3, t1: T.t1, t2: T.t2, t3: T.t3, sp: T.sp, lag: 3.6 * v.ride.seat, ps: v.ride.seat, of: c, dur: T.dur };   // (on foot each a step behind the one before: by the seat)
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
    const hs = ag.car.st, day = this.day(P, ag, D), V = day.V;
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
    const C = ag.car, c = Bake.soft(() => Town.build(C.kind, st.x, st.z, st.yaw, { R: RNG(C.seed), seed: C.seed, solo: true }), 'res ' + C.seed); if (!c) return null;   // (carsTick comes again: its model is asked of a worker)
    for (const u of c.units) { u.crew = []; u.occ = []; }   // nobody rides along: its driver is a resident with a life of their own
    c.edge = false; c.mode = 'park'; c.dir = 1; c.v = 0; c.empty = true; c.still = 1; c.res = ag; c.steer = 0; return Spawn.place(c, 'skip', y);   // its place taken (a block, a car, somebody there): it is not there now
  },
  // Pilot way wrapper over an Urban.drive route r2 so folk_cars use Pilot + Drive.phys in SIM.EXACT
  carWay(r2) {
    if (r2._pw) return r2._pw;
    const p = r2.p, L = r2.L, n = L.length - 1;
    return r2._pw = {
      L: r2.len,
      at(s) {
        const c = clamp(s, 0, r2.len); let lo = 0, hi = n;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= c) lo = m; else hi = m; }
        const span = Math.max(1e-5, L[hi] - L[lo]), f = (c - L[lo]) / span;
        const ax = p[lo * 2], az = p[lo * 2 + 1], bx = p[hi * 2], bz = p[hi * 2 + 1];
        return [ax + (bx - ax) * f, az + (bz - az) * f, Math.atan2(bx - ax, bz - az)];
      },
    };
  },
  // every frame: bodies for the cars near the player, stepped through Sim.step (PLAN/COARSE analytical, EXACT Pilot + Drive.phys)
  carsTick(dt, p, P, D, h, y, pl) {   // p: where the bodies are made (the player or the eye of the map), pl: the player
    const exR = typeof PILOT_R !== 'undefined' ? PILOT_R : Sim.R, coR = Sim.visR ? Sim.visR(22, 1.8) : 300;
    FOLK_CAR_R[0] = exR; FOLK_CAR_R[1] = coR;
    this.cR = Sim.r(Sim.visR ? Sim.visR(22, 2) : 340);
    const cb = this.cb, dh = this.h0 == null ? 0 : Math.min(.03, Math.max(0, (h - this.h0 + 24) % 24)), o = this._c || (this._c = {}); this.h0 = h; let made = 0;
    for (const ag of P.own) {
      let c = cb.get(ag.i);
      if (c && (c.mode !== 'park' || !c.empty || Town.cars.indexOf(c) < 0)) { if (c.mode !== 'park' || !c.empty) { c.still = 0; c.res = null; ag.noCar = D; } cb.delete(ag.i); c = null; }
      if (ag.noCar === D) continue;
      const st = this.carAt(P, ag, D, h - (ag.lag || 0), p, o); if (st === undefined) continue;
      if (!st || Sim.level(st.x, st.z, FOLK_CAR_R, c ? (c.lv || SIM.COARSE) : 0) === SIM.PLAN) { if (c) { Sim.mend(c.id); const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); cb.delete(ag.i); } ag.lag = 0; continue; }
      if (!c) { if (Town.hold || made >= (Sim.E ? 6 : 2)) continue; c = this.carBody(ag, st, y); if (c || !Bake.lacked) made++; if (!c) continue; c.id = 'fcar:' + ag.i; cb.set(ag.i, c); }
      c.resMv = st.mv;
      if (st.mv) {
        const sg = st.rev ? -1 : 1, fx = Math.sin(c.yaw) * sg, fz = Math.cos(c.yaw) * sg, hl = c.len / 2;
        const hit = (x, z, far, wide) => { const dx = x - c.x, dz = z - c.z, ah = dx * fx + dz * fz - hl; return ah > -1 && ah < far && Math.abs(dx * fz - dz * fx) < wide; };
        let block = !Walk.ride && Math.abs(pl.y - y) < 10 && hit(pl.x, pl.z, 9, 5.5);
        if (!block) for (const b of this.act.values()) if (!b.hide && b.ag !== ag && hit(b.x, b.z, 7, 5)) { block = true; break; }
        if (!block) for (const k of Town.cars) if (k !== c && (k.res ? k.resMv : k.mode === 'you' || Math.abs(k.v) > .5) && (k.mode === 'you' || Math.sin(k.yaw) * fx + Math.cos(k.yaw) * fz > .2) && hit(k.x, k.z, 9 + k.len / 2, 5.5)) { block = true; break; }
        if ((ag.push = Math.max(0, (ag.push || 0) - dt)) > 0) block = false; else if (block && (ag.lag || 0) > .2) { block = false; ag.push = 4; }
        if (c.hit) { c.hit = 0; block = true; if ((ag.held = (ag.held || 0) + dh) > FOLK_HELD) { c.still = 0; c.res = null; ag.noCar = D; ag.held = ag.lag = 0; cb.delete(ag.i); continue; } } else if (ag.held) ag.held = Math.max(0, ag.held - dh);
        if (block) ag.lag = (ag.lag || 0) + dh; else if (ag.lag) ag.lag = Math.max(0, ag.lag - dh * .35);
      } else if (ag.lag) ag.lag = Math.max(0, ag.lag - dh * .35);
      const stNow = ag.lag ? this.carAt(P, ag, D, h - ag.lag, null, o) || st : st;
      const canPhys = stNow.mv && !stNow.rev && typeof Pilot !== 'undefined' && typeof Drive !== 'undefined' && Drive.phys && Town.loaded && Town.loaded(c.x, c.z);
      const kit = {
        plan: car => {
          const sg = stNow.rev ? -1 : 1, step = Math.hypot(stNow.x - car.x, stNow.z - car.z), y0 = car.yaw;
          if (stNow.mv) {
            car.dist += step * sg; car.yaw = step > 3 + 60 * dt ? stNow.yaw : _turn(car.yaw, stNow.yaw, dt * 8); car.v = Sim.pace(step, dt, car.vmax || 24, car.v) * sg;
            let dy = (car.yaw - y0) % TAU; if (dy > Math.PI) dy -= TAU; else if (dy < -Math.PI) dy += TAU;
            car.steer = clamp(car.steer + (clamp(dy / Math.max(dt, .001) * .7 * sg, -1, 1) - car.steer) * Math.min(1, dt * 6), -1, 1);
            car.x = stNow.x; car.z = stNow.z;
          } else {
            car.x = stNow.x; car.z = stNow.z; car.yaw = Math.abs(car.v) > 0 ? _turn(car.yaw, stNow.yaw, dt * 8) : stNow.yaw;
            if (Math.abs(_turn(car.yaw, stNow.yaw, 9) - car.yaw) < .01) car.v = 0;
            car.steer *= Math.max(0, 1 - dt * 6);
          }
        },
        exact: (car, _t, sdt) => {
          if (!canPhys) return kit.plan(car);
          const day = ag.day, vLeg = day && day.V[day.k], tp = vLeg && vLeg.tp;
          if (!tp || !tp.r2 || Math.hypot(stNow.x - car.x, stNow.z - car.z) > 18) return kit.plan(car);
          const W = this.carWay(tp.r2), sProj = Pilot.proj(W, car.x, car.z, stNow.d || 0, 14, 18);
          const errS = (stNow.d || 0) - sProj, vt = clamp(16 + errS * 2.2, 0, car.vmax || 24);
          Pilot.roll(car, W, sProj, vt, sdt);
        },
      };
      Sim.step(c, FOLK_CAR_R, kit, h, dt);
      if (typeof Drop !== 'undefined' && Drop.stand) c.y = Drop.stand(c, c.x, c.z, y, dt);
      Town.place(c, dt);
    }
  },
  // the driver sits at the wheel, whoever rides along on a seat of their own (st.ps) (the same seat arithmetic as the crews of the traffic, Town.seat). In the still seconds at both ends of the
  // drive (Urban.at2: "the door, the belt, the key") they get in and out by the driver's door: the one way of everybody (Drive.board)
  seatIn(c, st, y, dt) {
    const si = st.ps | 0, u = this.cb.get((si ? st.v.ride.ag : c.ag).i); c.mob = 0; c.px = c.pz = 0; c.say = st.v.tx; for (const o of [c.bag, c.bike, c.pet]) if (o) o.on = 0;
    if (!u) { c.hide = 1; c.x = st.x; c.z = st.z; return; }
    const S = u.veh.seats && u.veh.seats[si]; c.inst.legs = 1; c.inst.arms = si ? 2 : 4; c.gait = 0;
    const sx = S ? S[0] / 4 : 0, sz = S ? (S[1] - u.it.model.size[2] / 2) / 4 : 0, sy = S ? (u.veh.hip - c.inst.hip + (c.inst.hip < 8 ? 2 : 0)) / 4 : 0, q = Drive.body(u, sz, sx, sy);
    c.x = q[0]; c.y = q[1]; c.z = q[2]; c.yaw = u.yaw;
    const e = st.bt, B = FOLK_BRD, k = !S || e == null ? 1 : e < B ? e / B : st.bd - e < B ? 1 - (st.bd - e) / B : 1;
    if (k < 1) {
      const [x, z] = Drive.beside(u, si, 1.4), out = e >= B, b = Drive.board(u, si, out ? 'out' : 'in', [x, u.y, z], q);
      b.T = B; Drive.through(b, k * B, c); const m = b.m; c.inst.legs = (out ? 1 - m : m) > .5 ? 1 : 0; c.inst.arms = c.inst.legs ? (si ? 2 : 4) : 0;
    }
  },
  // ---- 6. the garage of a house ----
  // May a car of this class take the stall of the plot? A garage too short for it: the car stands on the drive before it (the stall of
  // the lot moves there for good and the door stays down), and with no drive the household parks like one without a plot
  // does a car of this class go into the garage of stall q: the room is long enough for it, and the plan can drive it out of the
  // door and in again (Folk.garWay). A place on the ground is asked of the plan: nobody is given a garage their car would strike.
  garFit(P, q, kind) { const G = q.gar, len = FOLK_LEN[kind] || 99; return !G || len + GAR_GAP <= G.L && this.garWay(P, q, len); },
  // The ways the plan drives a car out of the door of stall q and into it, to and from either end of its street (Urban.lane), with a
  // body len cells long and GAR_BODY wide on them (Urban.at2): while its middle is within GAR_ZONE cells of the door, is nothing built
  // under any of it (Urban.obst: walls, yards, parks, water, what stands on a street)? Asked once a length (q.fit).
  garWay(P, q, len) {
    const F = q.fit || (q.fit = {}); if (F[len] !== undefined) return F[len];
    const net = Urban.net(P), g = q.g, e = g && net.E[g.e]; if (!e) return F[len] = false;
    const ob = Urban.obst(P), S = P.S, o = {}, G = q.gar, gx = (G.x0 + G.x1 + 1) / 2, gz = (G.z0 + G.z1 + 1) / 2, at = [g.x, g.z, e.w, e.p]; let n = 0;
    for (const nd of [e.a, e.b]) for (const out of [1, 0]) {
      const N = net.N[nd], end = [N.x, N.z, e.w, e.p]; if (Math.hypot(N.x - g.x, N.z - g.z) < 2 || e.p && !Street.go(e, out ? (nd === e.a ? e.b : e.a) : nd)) continue;
      const r = out ? Urban.lane([at, end], q, null, P) : Urban.lane([end, at], null, q, P); if (!r) continue; n++;
      for (let t = 0; t <= r.dur; t += .1) {
        Urban.at2(r, t, o); if (Math.hypot(o.x - gx, o.z - gz) > GAR_ZONE) continue; const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw);
        for (let u = -len / 2 + .5; u <= len / 2 - .5; u++) for (let w = -GAR_BODY / 2 + .5; w <= GAR_BODY / 2 - .5; w++) { const i = Math.floor(o.x + sn * u + cs * w) - P.ox, j = Math.floor(o.z + cs * u - sn * w) - P.oz; if (i >= 0 && j >= 0 && i < S && j < S && ob[j * S + i]) return F[len] = false; }
      }
    }
    return F[len] = n > 0;
  },
  garTake(P, lot, kind) {
    const q = lot.stalls[0], G = q.gar; if (this.garFit(P, q, kind)) return true; if (G.ax == null) return false;
    q.x = lot.x = G.ax; q.z = lot.z = G.az; q.gar = q.pl = null; q.out = 0; return true;
  },
  // the doors of the garages of a plan: { G, x, z: the middle of the opening, dir: the side of its way, q: the stall inside }
  // (made with the stalls, before anybody has a car: a stall that moved out onto the drive, Folk.garTake, leaves its door down for good)
  gars(P) {
    if (P.gars) return P.gars; const out = P.gars = [];
    for (const lot of this.homeLots(P)) for (const q of lot.stalls) if (q.gar) { const G = q.gar; out.push({ G, x: (G.x0 + G.x1 + 1) / 2, z: (G.z0 + G.z1 + 1) / 2, dir: lot.dir, q, inst: null, t: 0 }); }
    return out;
  },
  // is the door d up at hour h of day D by the plan of its household: the car inside is on the move near the opening now, was a
  // moment ago or will be in a moment (GAR_AHEAD: the door is up before the car moves; four times that: its driver walks in and out
  // under it). A pure function of the hour: the same on every device, nothing stored or sent
  garOpen(P, d, D, h) {
    const q = d.q, hh = q.gar === d.G && q.own, car = hh && hh.cars.find(c => c.st === q); if (!car) return false;
    const o = this._g || (this._g = {}), R = GAR_R + d.G.L / 2 + (FOLK_LEN[car.kind] || 30) / 2;
    for (const k of [0, -1, 1, -4, 4]) { const st = this.carAt(P, car.drv, D, h + k * GAR_AHEAD, null, o); if (st && st.mv && Math.hypot(st.x - d.x, st.z - d.z) < R) return true; }
    return false;
  },
  // every frame: the doors near the eye are things (door_garage, as wide as the opening in the walls of the world), up or down by the
  // plan and for whoever stands before them. A door is made where the walls have its opening (an old world, a wall built over: none)
  garTick(dt, p, P, D, h, y, pl) {
    const L = this.gars(P), it = L.length && Town.it('door_garage'), w = Walk.w, gl = this.gl || (this.gl = []); gl.length = 0; if (!it || !w) return;
    for (const d of L) {
      if (Math.hypot(d.x - p.x, d.z - p.z) > GAR_SEE) { d.inst = null; continue; }
      if (!d.inst) {
        if ((d.t -= dt) > 0) continue; d.t = 1;
        const cx = Math.floor(d.x - (d.G.x0 === d.G.x1 ? .5 : 0)), cz = Math.floor(d.z - (d.G.z0 === d.G.z1 ? .5 : 0)), free = yy => { for (let k = 0; k < EST_GDH; k++) if (w.get(cx, yy + k, cz)) return false; return true; };
        let gy = null; for (let yy = y - 12; yy <= y + 12; yy++) if (w.get(cx, yy - 1, cz) && w.get(cx, yy + EST_GDH, cz) && free(yy)) { gy = yy; break; }
        if (gy == null) continue;
        const wd = (d.G.x0 === d.G.x1 ? d.G.z1 - d.G.z0 : d.G.x1 - d.G.x0) + 1; d.inst = makeInst(Lib.sized(it, [wd * 4, EST_GDH * 4, it.meta.size[2]]), d.G.x0, gy, d.G.z0, d.dir & 3); d.inst.use = 0;
      }
      const near = Math.hypot(pl.x - d.x, pl.z - d.z) < GAR_NEAR, to = near || this.garOpen(P, d, D, h) ? 1 : 0, i = d.inst, u = i.use || 0, s = dt / GAR_T;
      i.on = to; i.use = Math.abs(to - u) <= s ? to : u + Math.sign(to - u) * s; gl.push(i);
    }
  },
  carsOff() { for (const c of this.cb.values()) { const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); } this.cb = new Map(); this.h0 = null; if (this.gl) this.gl.length = 0; if (this.P && this.P.gars) for (const d of this.P.gars) d.inst = null; },
  // a tap on a resident's car: whose it is (the card of its driver)
  tapCar(c) { const ag = c.res; if (c.resMv) Sfx.play('honk'); toast((ag.car.duty ? FOLK_DUTY[ag.car.duty.kind].e : '🚗') + ' ' + tr('Чья машина: {0}', 'Whose car: {0}', ag.car.duty ? this.plName(this.shopPl(ag.car.duty)) : ag.hh.sur), 1800); if (typeof Who !== 'undefined') Who.open(this.P, ag); },
});

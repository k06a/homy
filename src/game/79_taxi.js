// ---------- taxi: a car comes and takes the player to a mark of the big map ----------
// The picker of a mark (73_minimap_big.js) has 🚕. A taxi sets out from the nearest town and drives along the roads (Navi.way, the same
// ways as the navigator, the police and the builders) to the kerb nearest to the player, or right up to them when there is no road near.
// It waits there: 🚕 Get in puts the player on a back seat (never at the wheel: the driver drives). Then it drives to the kerb nearest to the
// mark (a mark on the water: to the nearest shore) and lets the player out. The first person view rides with the car (Drive.tick, Drive.up).
// The taxi is a car like any other (the same model generator, physics, dents, shoves and driver, Pilot.drive: the pedals and the wheel),
// the one difference is that the player never takes its wheel. The whole way is driven, never skipped: faster on long straight roads, slower in bends and towns, and slower still where the land ahead
// is not made yet (the car never outruns the world). 🚪 Get out on the way: the taxi pulls up and lets them out there.
// Only the player rides: in multiplayer the others see them in a car (Net.rideNow). A reload or a game update does not end the trip (Ent 'taxi'):
// the car comes back where it was, the player on the same back seat, and drives on to the same place. No taxi while the police are after the player or holding them, nor on a flight of the timetable.
//   st: 0 none, 1 on the way to the player, 2 waiting for them, 3 the ride, 4 there (the doors open), 5 driving away
// Played together, every player sees the same taxi (71_lock.js): the caller's device drives the car (Taxi.drive: other cars, walls, the land,
// detours: what only it knows) and every device steps a Lock rider 'taxi' along the same way at the same pace. The caller sends the way when
// it changes ('way'), the stage ('ph') and an 'at' only when its real car parts from the rule (Lock.reckon); the others draw a car of the same
// seed on the rider (Taxi.view, Taxi.follow). With somebody inside, the car is that player's vehicle, which Net already shows (Net.rideNow):
// the rider is drawn on the way there, while waiting and driving away.
const TAXI = { rr: 5, far2: [1.5, 2, 3, 5, 1e9], avg: 58, push: 5, gap: 9, V: 70, come: 22, seen: 420, wait: 150, far: 90, curb: 46, near: 30, top: 135, look: 150, acc: 14, brk: 30, gone: 700, shore: 640, step: 8, R: 24, pass: 60, tail: 24, bend: .9, slow: 12 };   // (tail, bend: Taxi.stop)
// the side shifts tried to go round something in the lane, smallest first: lanes are about 4 m (20 cells), so up to a whole lane over
const TAXI_DRV = { thr: .7 }, TAXI_OWN = { thr: .7, cars: false };   // how the taxi driver works the pedals (Pilot.pedals): a little brisker than the traffic
const TAXI_OFF = [4, -4, 7, -7, 10, -10, 14, -14, 20, -20];   // (cells to the left: round a thing through the other lane first, the kerb side second: one side of the road, 74_town_round.js)
const Taxi = {
  moodKind(c) {
    const seed = c && c.seed ? c.seed : 12345;
    const m = hash2(seed, 91, 13);
    return m < 0.35 ? 0 : m < 0.75 ? 1 : 2; // 0: patient, 1: normal, 2: hurried
  },
  moodWait(c) {
    const k = this.moodKind(c);
    return k === 0 ? 210 : k === 1 ? 120 : 60; // 3.5 min, 2 min, or 1 min
  },
  st: 0, car: null, x: 0, z: 0, t: 0, el: null, n: 0, hold: 0, lid: null, lst: -1,
  busy() { return this.st > 0; },
  // why there is no taxi now ('' — there is)
  why() {
    if (Law.st === 1) return tr('🚨 Полиция ищет: такси не приедет', '🚨 The police are after you: no taxi will come');
    if (Law.st === 4) return tr('🔒 Из камеры такси не вызвать: сначала отсидите срок', '🔒 No taxi from a cell: serve your time first');
    if (Law.st >= 2 && Law.st <= 5) return tr('🚔 Вас и так везут: такси не нужно', '🚔 You already have a ride: no taxi needed');
    if (Plane.go || Plane.fl) return tr('✈️ Сначала долетим: двери откроются у выхода', '✈️ Finish the flight first: the doors open at the gate');
    return '';
  },
  // a taxi to (x, z) in cells; false when none comes. Called again while one is on its way or the ride goes on: the new place is where it goes
  call(x, z) {
    const w = Walk.w, p = Walk.p; if (!w || !w.inf || !p) return false;
    const no = this.why(); if (no) { Sfx.play('err'); toast(no, 2600); return false; }
    if (!Town.it('car_taxi')) { Sfx.play('err'); toast(tr('🚕 Такси ещё не готово, попробуйте через минуту', '🚕 The taxi is not ready yet, try again in a minute'), 2600); return false; }
    const s = this.shore(w.T, Math.round(x), Math.round(z)); if (!s) { Sfx.play('err'); toast(tr('🌊 Там только море: такси туда не довезёт', '🌊 Only the sea there: a taxi cannot get you there'), 2600); return false; }
    const S = Law.station(s[0], s[1]); if (S && Math.hypot(S.sh.x - s[0], S.sh.z - s[1]) < 14) { Sfx.play('err'); toast(tr('🚔 В тюрьму на такси не возят: туда только по приглашению полиции 😉', '🚔 Taxis do not go to jail: that ride is by police invitation only 😉'), 3000); return false; }
    if (s[2]) toast(tr('🌊 Там вода: такси довезёт до ближайшего берега', '🌊 Water there: the taxi takes you to the nearest shore'), 2600);
    const v = Walk.ride && Walk.ride.car, here = v && v === this.car ? v : p;
    if (Math.hypot(s[0] - here.x, s[1] - here.z) < TAXI.near) { Sfx.play('err'); toast(tr('🚶 Это совсем рядом: дойдёте пешком', '🚶 That is right here: walk there'), 2200); return false; }
    this.x = s[0]; this.z = s[1]; this.n++;
    if (typeof BigMap !== 'undefined' && BigMap.on) BigMap.close();
    Sfx.play('ui');
    if (this.st === 3 || this.st === 4) { this.st = 3; this.ride(); toast(tr('🚕 Едем по новому адресу', '🚕 Off to the new place'), 2200); return true; }
    if (this.st === 1 || this.st === 2) { toast(tr('🚕 Адрес поменяли: такси уже едет к вам', '🚕 The place is changed: the taxi is already coming'), 2200); return true; }
    if (this.car) this.drop();
    this.send(); this.ui(); return true;
  },
  // the call is off: the taxi drives away (a player inside gets out first)
  cancel() {
    if (!this.st) return;
    if (this.st === 3 && Walk.ride === this.unit()) { Drive.exit(); return; }
    toast(tr('🚕 Такси отменено', '🚕 The taxi is cancelled'), 1800); this.leave();
  },
  unit() { return this.car && this.car.units[0]; },
  // ---- the land: dry ground for the mark (the landscape function, so it is known before the land there is made) ----
  // [ground, water level] at (x, z) at full detail; the generator leaves its numbers in T and WL, they are put back
  lvl(T, x, z) { const q0 = T.q, w0 = WL; T.q = 0; const h = T.at(x, z), r = [h, Math.max(T.pool, WL), !!(T.rd || T.lk)]; T.q = q0; WL = w0; return r; },
  dry(T, x, z) { const l = this.lvl(T, x, z); return l[0] >= l[1] || l[2]; },
  // the mark itself when there is dry land within a few steps of it, else the nearest dry point in rings around it: [x, z, moved] or null
  shore(T, x, z) {
    for (let r = 0; r <= TAXI.shore; r += TAXI.step) {
      const n = r ? Math.max(8, Math.round(2 * Math.PI * r / TAXI.step)) : 1;
      for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, px = Math.round(x + Math.cos(a) * r), pz = Math.round(z + Math.sin(a) * r); if (this.dry(T, px, pz)) return r <= TAXI.R ? [x, z, 0] : [px, pz, 1]; }
    }
    return null;
  },
  // ---- the ways ----
  // where the car stops for a person at (x, z): the point of the way along the roads nearest to them, however far (the kerb of the right
  // lane: the line already keeps right; a taxi never drives into yards or houses, the person walks the rest). Only a way with no road on it
  // at all goes off the roads (Navi.off, around houses and trees) and stops a few steps short of them.
  // l, raw — the line and the points of Navi.way (a point on a road or a street has its lane as the third number)
  stop(l, raw, x, z) {
    const P = l.pts; let e = -1; for (let i = raw.length - 1; i > 0; i--) if (raw[i][2] != null) { e = i; break; }
    // the line has its own points (lanes, rounded corners): the end of the part along the roads is its point nearest to the last road point
    let pe = -1; if (e >= 0) { let m = 1e9; for (let i = 0; i < P.length; i++) { const d = Math.hypot(P[i][0] - raw[e][0], P[i][1] - raw[e][1]); if (d <= m + .01) { m = d; pe = i; } } }
    // where along the roads the way is nearest to the person (the last of the nearest: a way that passes by twice stops on the second
    // pass). The last piece of the line, from the road to the person's own place, is the walk and never part of it: the person may stand
    // nearer to the middle of the street than the lane of the car runs, and the car used to drive that piece across the street
    let bi = -1, bf = 0, bd = 1e9; const hop = e >= 0 && e < raw.length - 1 ? 2 : 1;
    for (let i = 0; i < Math.min(pe, P.length - hop); i++) {
      const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, f = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0, 1), d = Math.hypot(a[0] + dx * f - x, a[1] + dz * f - z);
      if (d < bd - .01 || d < bd + 2 && i > bi) { bd = d; bi = i; bf = f; }
    }
    // where a way turns off on its last cells it ends before that turn (more than TAXI.bend within TAXI.tail cells): the person walks a few
    // steps more, TAXI.tail at most. One that doubles back there (the lanes of two short pieces of street, two streets that meet at a sharp
    // angle) is a bend no car takes in one go: it ran on past it and stood before a kerb or the water for good. One that turns into the end
    // of a side street shorter than the car leaves it standing across the street, its nose in whatever is there (the trees of a square),
    // with no way on
    // (the direction of the line is taken over steps of 3 cells: its rounded corners are made of pieces far shorter than a cell)
    if (bi >= 0) {
      let sE = l.cum[bi] + (l.cum[bi + 1] - l.cum[bi]) * bf, cut = false; const at = s => Navi.at(l, s), hd = s => { const a = at(s), b = at(Math.min(sE, s + 3)); return Math.atan2(b.x - a.x, b.z - a.z); };
      for (let k = 0; k < 4; k++) {   // (what is left may end in a turn again)
        const s0 = Math.max(0, sE - TAXI.tail); if (sE - s0 <= 6) break; const h0 = hd(s0); let sk = -1, mx = 0;
        for (let q = s0 + 3; q < sE - 1; q += 3) { const dv = Math.abs(_wrap(hd(q) - h0)); if (dv > .35 && sk < 0) sk = q; mx = Math.max(mx, dv); }
        if (mx <= TAXI.bend || sk <= 0) break; sE = sk; cut = true;
      }
      if (cut) { const a = at(sE); return Navi.line([...P.slice(0, a.i + 1), [a.x, a.z]]); }
    }
    // on the street: never into the yards and the houses (the person walks the rest)
    if (bi >= 0) { const a = P[bi], b = P[bi + 1]; return Navi.line([...P.slice(0, bi + 1), [a[0] + (b[0] - a[0]) * bf, a[1] + (b[1] - a[1]) * bf]]); }
    if (l.L < 8) return l;
    const s = Navi.at(l, l.L - 6); return Navi.line([...P.slice(0, s.i + 1), [s.x, s.z]]);
  },
  // the drive along a way to (x, z) for a person there: searched first (a few frames; meanwhile the car waits, or is nowhere yet: c.hid)
  // k: 'come' to the player, 'go' with them, 'leave' away; seen — a car that is nowhere yet appears this far before the end
  // o — after a reload (Taxi.restore): the same way again (from the same start, so the same line) and how far along it the car was
  road(k, x, z, seen, o) {
    if (k !== 'leave') this.blocked = ''; const c = this.car, L = { k, l: null, s: 0, V: TAXI.V, o: o ? [o.ox, o.oz] : [c.x, c.z], to: [x, z], ban: o && o.bn ? String(o.bn).split(';').map(q => q.split(',').map(Number)) : undefined }, g = c.gen = (c.gen || 0) + 1; c.lg = L; c.rnd = null; c.stk = c.wt = 0; c.pl = null; c.stl = 0; if (k === 'come') this.q = [x, z];
    Navi.way(Walk.w, L.o, [x, z], (l, raw, out) => {
      if (c.gen !== g || c !== this.car) return; L.gs = out.gs;
      L.l = k === 'leave' ? l : this.stop(l, raw, x, z); L.on = raw.filter(q => q[2] != null).length + '/' + raw.length;
      if (seen) { L.s = Math.max(0, L.l.L - seen); L.V = clamp((L.l.L - L.s) / TAXI.come, 40, TAXI.V * 1.3); }
      if (o) { const a = Navi.at(L.l, Math.min(o.ps, L.l.L)); if (Math.hypot(a.x - c.x, a.z - c.z) > 12) return this.road(k, x, z); L.s = Math.min(o.ps, L.l.L); L.V = o.V || L.V; c.v = o.v || 0; c.lo = o.off || 0; }   // (a way that came out otherwise: a new one from here)
      this.share(c, L);
      if (c.hid) { c.hid = 0; c.v = L.V; Spawn.on(c, L.l, L.s, 'must'); }   // it comes into the world on its way (71_spawn.js)
      if (k === 'come') { const sec = Math.round((L.l.L - L.s) / L.V) + 2; toast(tr('🚕 Такси едет к вам: будет через {0} с', '🚕 A taxi is on its way: here in {0} s', sec), 3000); }
    }, L.ban, Vcls.lim(c));   // (a ride that took another way before a reload: the same places kept away from)
  },
  // a taxi from the nearest town that is not right here (so that it comes along the streets), else from somewhere along the roads
  send() {
    const w = Walk.w, T = w.T, p = Walk.p, cx = Math.floor(p.x / ST_G), cz = Math.floor(p.z / ST_G), all = [];
    if (Settle.on) for (let gz = cz - 3; gz <= cz + 3; gz++) for (let gx = cx - 3; gx <= cx + 3; gx++) { const s = Settle.cell(T, gx, gz).s; if (s && s.kind) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d > 300) all.push([d, s]); } }
    all.sort((a, b) => a[0] - b[0]);
    const s = all[0] && all[0][1], B = !s && Roads.snap(T, p.x, p.z, 900), a = Math.atan2(B ? B.x - p.x : 1, B ? B.z - p.z : 0), ax = s ? s.x : p.x + Math.sin(a) * 700, az = s ? s.z : p.z + Math.cos(a) * 700;
    const seed = (hash2(this.n, Math.floor(p.x) ^ Math.floor(p.z) * 31, (w.seed | 0) + 7177) * 4294967296) >>> 0;
    const c = Town.build('car_taxi', ax, az, 0, { R: RNG(seed), seed, solo: true, col: '#f2c230' }); if (!c) return;
    Object.assign(c, { mode: 'taxi', ghost: false, v: 0, edge: false, dir: 1, empty: false, hid: 1 });
    this.car = c; this.st = 1; this.t = 0; this.road('come', p.x, p.z, TAXI.seen);
  },
  // the ride: from where the car is to the kerb nearest to the place
  ride() { this.road('go', this.x, this.z); this.t = 0; this.dd = this.dt3 = 0; },
  // the car goes its way and is forgotten far from the player
  leave() {
    const c = this.car, p = Walk.p; this.st = c ? 5 : 0; this.t = 0; if (!c) return this.ui();
    if (c.hid) return this.drop();
    const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz) || 1, yx = Math.sin(c.yaw), yz = Math.cos(c.yaw), ux = d > 2 ? dx / d : yx, uz = d > 2 ? dz / d : yz;
    this.road('leave', c.x + (ux + yx) * TAXI.gone, c.z + (uz + yz) * TAXI.gone);
    this.ui();
  },
  drop() {
    const c = this.car; this.car = null; this.st = 0; if (this.lid) { Lock.end(this.lid); this.lid = null; } if (c) { c.gen = (c.gen || 0) + 1; const i = Town.cars.indexOf(c); if (i >= 0 && !(Walk.ride && Walk.ride.car === c)) Town.cars.splice(i, 1); }
    this.ui();
  },
  // ---- every frame ----
  // the car on its way (Town.update): along the line, slower before a bend and before the end, to a stop when the player asks to get out
  drive(c, dt) {
    if (c.tlk) return this.follow(c, dt);   // another player's taxi, drawn on its Lock rider
    c.tg = 0; this.drive0(c, dt);
    const L = c.lg, ag = c === this.car && this.ag(); if (ag && ag.s && L && L.r && ag.s.r === L.r) { const h = c.tm || c.tj || c.tg <= 0 && Math.abs(c.v || 0) < .05 || L.rq || L.done ? 1 : 0;
      Lock.reckon(ag, L.s, c.tm ? 0 : c.v || 0, 1.5, 3, h ? { o: this.aside(c, L, ag.s.o), h, hx: TAXI_Q(c.x), hz: TAXI_Q(c.z), hy: TAXI_Q(c.yaw) } : { o: this.aside(c, L, ag.s.o), h }); }   // (the rule rides on by itself; the real car tells everybody when it parts from it. Held, standing or turning round, the car is where the physics put it, not on the way: its pose goes too)
  },
  // how far aside of its way the front axle really is, for the copies (Taxi.follow puts theirs there): the car is steered by the physics and
  // cuts a tight corner by a car's width, which the way knows nothing of. Told anew only when it is a cell from what was told (o)
  aside(c, L, o) {
    if (!c.phy || c.hid || !L.l) return TAXI_Q(c.lo || 0);
    const g = Kin.geo(c), rv = c.v < 0, f = L.s + (rv ? g.ar : g.af), A = Navi.at(L.l, clamp(f, 0, L.l.L)), k = rv ? g.ar : g.af, x = c.x + Math.sin(c.yaw) * k - A.x, z = c.z + Math.cos(c.yaw) * k - A.z;
    const r = clamp(x * Math.cos(A.yaw) - z * Math.sin(A.yaw), -12, 12); return Math.abs(r - (o || 0)) < 1 ? o || 0 : TAXI_Q(r);
  },
  // a car that does not give way (it stands, or waits nose to nose): after a while (c.pt, 3 s) the taxi nudges it aside at a crawl, as a player
  // can (Drive.shove in drive0: it moves over and drives back to its lane by itself). Once that one drives on and there is room between them,
  // there is nothing to nudge: the taxi crept on behind a motorcycle at the pace of a nudge for a whole street
  patience(c, blk, be, dt) {
    if (blk === 'car' && be > TAXI.gap || blk !== 'car' && blk !== 'land') c.pt = 0; else if (blk === 'car' && c.v < 2) c.pt = (c.pt || 0) + dt;
  },
  drive0(c, dt) {
    if (this.hold) return Town.place(c, 0);   // frozen for a picture (tools/shots/269.mjs)
    const L = c.lg; if (c !== this.car || !L || !L.l) { c.v = Math.max(0, (c.v || 0) - TAXI.brk * dt); return Town.place(c, dt); }
    if (L.tq > 0) L.tq -= dt;
    if (L.gs && !L.rq) Navi.sure(Walk.w, L, Vcls.lim(c), (l, raw) => Navi.line(this.told(L.k === 'leave' ? l : this.stop(l, raw, L.to[0], L.to[1]))[0]), () => { if (c.lg === L && c === this.car) this.share(c, L); });   // the streets of a village its way went through by guess
    if (c.tm || c.tj || this.facing(c, L)) return this.turn(c, L, dt);   // the way on starts the other way round: turn round first
    const l = L.l, ah = Navi.at(l, L.s + 14); let db = ah.yaw - c.yaw; db = Math.atan2(Math.sin(db), Math.cos(db));
    const rest = l.L - L.s, out = Drive.halt && Walk.ride === this.unit();
    // the ride: up to TAXI.top where the road ahead runs straight (TAXI.look cells), the town pace in bends
    let V = L.V; if (L.k === 'go') { let bm = 0; for (const d of [40, 80, 120, TAXI.look]) { const b = Navi.at(l, L.s + d).yaw - c.yaw; bm = Math.max(bm, Math.abs(Math.atan2(Math.sin(b), Math.cos(b)))); } V += ((L.top || TAXI.top) - V) * clamp(1 - bm / .35, 0, 1); }
    // what is ahead (Town.ahead): cars and the player on the way, walls, and with the player inside the land not made yet; the taxi brakes in
    // time and waits (5 cells short of whatever stands), honking at a car or a person in the way
    const B = TAXI.brk * .7, land = L.k === 'go' && TAXI.land !== 0, nome = L.k === 'come' && rest < 40, A = o => Town.ahead(c, l, L.s, { brk: B, land, nome, gap: 5, ...o });
    // with the player inside the land is made ahead along the way (data, as far as the car needs to stop from its top speed, plus the
    // way it covers meanwhile): it is there before the car is, so the ride never waits for it (RIDE in 32_land.js)
    if (land && Walk.w) Walk.w.road = { l, s: L.s, D: TAXI.top * TAXI.top / (2 * B) + AHEAD.min + (c.len || 8) + TAXI.top * LEAD.t, v: c.v || 0, t: now() };
    if (c.lp) c.lp = [c.x, c.z];   // (a manoeuvre, a stop, a shove between two frames: from where it stands now)
    c.lq = [c.x, c.z, c.yaw, c.kt && { ...c.kt }, L.s, c.y, c.tilt || 0];   // the pose at the start of the frame (the guard against houses below)
    if (L.rq) { c.v = Math.max(0, (c.v || 0) - TAXI.brk * dt); return Town.place(c, dt); }   // looking for another way (Taxi.reroute): it waits
    let R = c.rnd, lim = A({ off: c.lo || 0 }), blk = c.blk, be = c.be;
    if (c.hit) { lim = 0; blk = c.blk = 'wall'; be = c.be = 0; }
    else if (c.hme) { lim = 0; blk = c.blk = 'me'; be = c.be = 0; }   // its body would have gone over the player last frame (below): it waits for them, honking
    c.hT = c.hit ? (c.hT || 0) + dt : 0; if (R && c.hT > 2) c.rnd = R = null;   // going round does not get it free (the body touches at every step): give it up, the stuck steps below take over   // the body itself touched a house last frame (the guard below): that is a wall too
    if ((blk === 'car' || blk === 'me') && c.v < 1) { if ((c.hk = (c.hk || 0) + dt) > 1.2 && !c.honk) { c.honk = 1; Sfx.play('honk', c); } } else { c.hk = 0; c.honk = 0; }
    this.patience(c, blk, be, dt);
    if (c.pt > 3) { lim = Math.min(TAXI.push, A({ off: c.lo || 0, cars: false })); blk = c.blk; be = c.be; }
    if (c.pt > 9 && c.bo) { const q = c.bo; c.wbk = [Math.floor(q.x), 0, Math.floor(q.z)]; blk = 'wall'; }   // it would not move even when nudged (a bus, a lorry): as a wall
    // a wall on the way (a fence, a parked trailer, something built on the street): round it on the other side if that is free, decided while
    // still rolling up to it as a driver does; stopped too close: a few cells back first. A wall on the side it goes round: back to the way
    if (!R && blk === 'wall' && be < 45 && (c.wt = (c.wt || 0) + dt) > 1.2) {
      for (const o of TAXI_OFF) if (this.paved(c, l, L.s, o, be) && this.clear(c, l, be < 14 ? Math.max(0, L.s - 16 + be) : L.s, o, be + c.len + 16 + (be < 14 ? 16 - be : 0), c.lo || 0) && A({ off: o }) > 12 && this.gapOk(c, l, L.s, be + c.len + 16, o)) { R = c.rnd = { o, s: L.s + c.len + be + 16, bk: be < 14 }; break; }   // the smallest shift that leaves the body free
      c.wt = 0; A({ off: c.lo || 0 });
    } else if (blk !== 'wall') c.wt = 0;
    // a slow one ahead going the same way (a cyclist, a tractor, a car crawling along): passed on the other side as a driver does, once
    // that side is clear as far as the taxi needs to stop from a good pace (oncoming cars there count as standing), the same shift as
    // round a wall; back in lane only when it is behind the taxi's tail. Something coming the other way before the taxi is level: back in behind
    const ahd = q => { const a = Navi.at(l, L.s); return (q.x - c.x) * Math.sin(a.yaw) + (q.z - c.z) * Math.cos(a.yaw); };   // how far ahead of the taxi's middle, along the way
    if (!R && blk === 'car' && c.bo && L.k === 'go' && be < 30 && rest > 160 && (c.bo.v || 0) < V * .5 && (c.ot = (c.ot || 0) + dt) > 1.5) {
      const q = c.bo, d = be + c.len + (q.len || 8) + 24;
      for (const o of TAXI_OFF) if (this.paved(c, l, L.s, o, d) && this.clear(c, l, L.s, o, d, c.lo || 0) && A({ off: o }) >= Math.min(V, TAXI.pass) && this.gapOk(c, l, L.s, d, o)) { R = c.rnd = { o, s: L.s + d, ov: q }; break; }
      c.ot = 0; A({ off: c.lo || 0 });
    } else if (blk !== 'car') c.ot = 0;
    if (R) {
      const r2 = A({ off: R.o, cars: c.pt <= 3 });   // the way it goes now: the other side
      if (c.blk === 'wall' && c.be < 12 && !R.bk) c.rnd = R = null; else lim = r2;
      if (R && R.ov && c.blk === 'car' && c.bo !== R.ov && c.be < 40 && ahd(R.ov) > 0) c.rnd = R = null;   // met on the other side before drawing level: back in behind
      if (R && R.bk && blk && be < 16) lim = -5; else if (R) R.bk = false;
      if (R && L.s > R.s) { const q = R.ov, by = !q || q.hid || ahd(q) < -(c.len + (q.len || 6)) / 2 - 6; if (by && A({ off: 0 }) > 12) c.rnd = R = null; else R.s = L.s + 6; }
    }
    const tgo = R ? R.o : 0;
    // stuck for good (nothing to go round on either side): near the end it stops right there, further on the player is let out here
    // (no headway for a while: going round and backing up count as nothing; waiting for the land does not count)
if (c.pl !== l || L.s > (c.pg || 0) + 8) { c.pl = l; c.pg = L.s; c.stk = 0; L.bk0 = 0; } else if ((blk && blk !== 'land' && blk !== 'car' && !c.hme) || c.stl > .5) c.stk = (c.stk || 0) + dt;
    // a wall for good: the ride is never given up on the way. First round it off the road (Taxi.detour: over open ground, never through a
    // house), then another way along the roads that keeps away from the place (Taxi.reroute: half as long again as what is left at first,
    // then longer and longer), and only when no way at all is left the player gets out
    if (L.bk != null && (L.s <= L.bk + .3 || c.stk > 9)) L.bk = null;
    if (blk === 'wall' && !R && c.stk > 2.5 && rest >= 80 && L.k !== 'leave' && L.bk == null) {
      const bw = c.wbk || [c.x, 0, c.z], key = Math.round(bw[0] / 16) + ',' + Math.round(bw[2] / 16), tried = L.tried || (L.tried = {});
      // driven by the physics, first what any driver of the game does when the way is shut close ahead (a car caught crossways on the verge,
      // its nose in a bush): a manoeuvre forward and back to a free place on the way past it (Pilot.goal, Pilot.job: the same as turning
      // round, see turn). Once per spot; a plan that finds no way falls through to the steps below
      if (c.phy && !tried['m' + key]) { tried['m' + key] = 1; const q = Pilot.goal(c, Pilot.navi(l), L.s); if (q) { c.tj = Pilot.job(c, q[0], q[1], q[2], { R: 30 }); c.rnd = null; c.stk = 0; return Town.place(c, dt); } }
      if (be < 5 && !L.bk0 && L.s > 10) { L.bk0 = 1; L.bk = L.s - 8; }   // nose to the wall: back up a little first, for room to turn
      if (L.bk != null) { /* backing up first */ } else if (!tried[key]) { tried[key] = 1; if (this.detour(c, L, be)) return Town.place(c, dt); }
      if (L.bk == null && (L.rr || 0) < TAXI.rr && !L.rq && c.stk > 5) { this.reroute(c, L, bw); return Town.place(c, dt); }
    }
    if (c.stk > (rest < 80 ? 8 : (L.rr || 0) < TAXI.rr && blk === 'wall' ? 1e9 : 30) && !L.done) { L.done = 1; c.v = 0; this.blocked = rest >= 80 ? blk : ''; if (L.k === 'go' && rest >= 80) toast(tr('🚕 Дальше не проехать: выходите здесь', '🚕 The way is blocked: please get out here'), 3000); return this.arrived(L.k); }
    const sh = Math.abs(tgo - (c.lo || 0)) > .2;
    let tv = out ? 0 : Math.min(V * Math.max(.35, 1 - Math.abs(db) * .55), Math.sqrt(2 * B * Math.max(0, rest)) + 1, lim, sh ? 18 : 1e9);
    // never faster than the wheels keep to the way in the bends ahead, slowing down before them, as every driver does
    // (TAXI.slow: up to that speed the wheels turn as far as they can, Kin.drive; slower than that buys no tighter bend, only a crawl)
    if (tv > 0) tv = Math.min(tv, Math.max(TAXI.slow, Pilot.bend(c, Pilot.navi(l), L.s, 34)));
    if (lim < 0) tv = lim;
    if (L.bk != null) tv = -5;   // backing up before going round
    if (rest <= .05) tv = 0;
    // never over the player on foot either: Town.ahead looks along the way from the front of the car on, so somebody beside a car that turns
    // onto its way (a rider just let out by the door, while the taxi pulls away into the lane they stand in) is swept by the body itself.
    // Rolling on as far as it takes to stop, would the body take the place where they stand (and does not now)? Then it waits for them
    c.hme = 0;
    if (dt && !c.hid && tv && !this.me(c, c.x, c.z, c.yaw)) { const v = Math.abs(c.v), d = Math.sign(tv) * (v * .3 + v * v / Vcls.get(c).brk + 1);
      if (Pilot.sweep(c, d, (x, z, y) => this.me(c, x, z, y))) { tv = 0; c.hme = 1; } }
    c.tg = tv;
    // the shift to the side while going round something grows only as the car rolls (a steer, not a slide)
    const o0 = c.lo || 0; c.lo = o0 + clamp(tgo - o0, -Math.abs(c.v) * .45 * dt, Math.abs(c.v) * .45 * dt);
    // driven as any car of the game: the pedals and the wheel through the one physics (Pilot.drive, Drive.phys) along the way, shifted by c.lo.
    // Walls, kerbs, the water and other cars are what the physics says they are; what it touches it shoves as the player's car does
    const N = Pilot.navi(l), lo = c.lo, W = Math.abs(lo) > .01 ? { L: N.L, at: t => { const q = N.at(t); return [q[0] + Math.cos(q[2]) * lo, q[1] - Math.sin(q[2]) * lo, q[2]]; } } : N;
    // Going round something on a shifted line, or nudging aside one that does not give way, the taxi has judged the vehicles itself (Town.ahead
    // above): the driver is told so, as the traffic tells it on a line shifted by Town.round. On its own way the driver looks itself (Pilot.cars)
    const own = sh || Math.abs(lo) > .01 || c.pt > 3;
    const ns = dt && !c.hid ? Pilot.drive(c, W, L.s, tv, dt, own ? TAXI_OWN : TAXI_DRV) : null; if (ns == null) c.hit = 0;
    if (ns != null) L.s = clamp(ns, 0, l.L);
    else {   // far from the player (nothing to drive on there) or not shown yet: along the way, as everything far goes
      c.v = (c.v || 0) < tv ? Math.min(tv, (c.v || 0) + TAXI.acc * dt) : Math.max(tv, (c.v || 0) - TAXI.brk * dt);
      L.s = clamp(L.s + c.v * dt, 0, l.L);
      { const g = Kin.geo(c), rv = c.v < 0, f = L.s + (rv ? g.ar : g.af), A = Navi.at(l, clamp(f, 0, l.L)), ex = rv ? 0 : Math.max(0, f - l.L), sy = Math.sin(A.yaw), cy = Math.cos(A.yaw);
        Kin.track(c, A.x + sy * ex + cy * c.lo, A.z + cy * ex - sy * c.lo, A.yaw, rv, dt * clamp(Math.abs(c.v) / 8, .001, 1)); }
      // never a jump: the car moves no further in a frame than its speed takes it (a new way from where it stands, a lane offset: it steers
      // over in a moment instead); Kin keeps its axles moved by the same amount
      if (dt && c.lp && !c.hid) { const dx = c.x - c.lp[0], dz = c.z - c.lp[1], d = Math.hypot(dx, dz), mx = Math.abs(c.v) * dt * 1.3 + .25 * Math.min(1, Math.abs(c.v) / 2);
        if (d > mx) { const k = c.kt, ox = dx * (mx / d - 1), oz = dz * (mx / d - 1); c.x += ox; c.z += oz; if (k) { k.fx += ox; k.rx += ox; k.fz += oz; k.rz += oz; } } }
      this.lay(c, dt); c.ps = L.s;   // (back near, the physics takes over from here: no ease for a jump that was not one)
      // never into a house here either, where the blocks are made but the physics does not drive yet (the land ahead is still coming): a
      // pose where the body is in the blocks while the last one was free is not taken. Straight on (or back) from where it was is, if free
      // (a corner touching a wall backs away from it); else the car stays, stopped, and the next frame sees a wall
      // (the body as the physics sees it, Drive.buried, the same that keeps every car out of the blocks: not a slimmer core)
      if (dt && !c.hid && c.lq && Town.loaded(c.x, c.z) && this.body(c, c.x, c.z, c.yaw, c.y, c.tilt) && !this.body(c, ...c.lq.slice(0, 3), c.lq[5], c.lq[6])) {
        const q = c.lq, d = c.v * dt, sx = Math.sin(q[2]) * d, sz = Math.cos(q[2]) * d;
        if (Math.abs(d) > 1e-4 && !this.body(c, q[0] + sx, q[1] + sz, q[2], q[5], q[6])) { const k = q[3] && { ...q[3] }; if (k) { k.fx += sx; k.rx += sx; k.fz += sz; k.rz += sz; } c.x = q[0] + sx; c.z = q[1] + sz; c.yaw = q[2]; c.kt = k; c.y = q[5]; c.tilt = q[6]; }
        else { c.x = q[0]; c.z = q[1]; c.yaw = q[2]; c.kt = q[3]; L.s = q[4]; c.y = q[5]; c.tilt = q[6]; c.v = 0; c.hit = 1; c.wbk = [Math.floor(c.x + Math.sin(c.yaw) * c.len / 2), 0, Math.floor(c.z + Math.cos(c.yaw) * c.len / 2)]; }
      }
    }
    // a pose that is not a number (seen on the phones: then every look at the land under it failed, every frame) is never kept: back to the
    // last good one, standing, and the log gets one line about how it came (🧾)
    if (!Number.isFinite(c.x + c.y + c.z + c.yaw + c.v + L.s + (c.lo || 0))) { const q = c.lq; if (!this.nan) { this.nan = 1; Log.add('err', 'taxi pose NaN · ' + JSON.stringify({ x: c.x, z: c.z, yaw: c.yaw, v: c.v, s: L.s, L: l.L, lo: c.lo, tv, kt: c.kt, q, rnd: c.rnd, k: L.k })); }
      c.x = q[0]; c.z = q[1]; c.yaw = q[2]; c.kt = null; L.s = Number.isFinite(q[4]) ? q[4] : 0; c.y = q[5]; c.tilt = q[6]; c.v = 0; c.lo = 0; c.rnd = null; if (!Number.isFinite(c.x + c.z + c.yaw)) { const a = Navi.at(l, L.s); c.x = a.x; c.z = a.z; c.yaw = a.yaw; } }
    // pressing against the blocks (the physics holds it there: a wall, a fence, a house): a wall on the way for the steps above (round it on
    // the other side, off the road, another way)
    if (ns != null) c.hit = 0;
    if (ns != null && c.edgeT > 1.5) { c.edgeT = 0; c.hit = 1; c.wbk = [Math.floor(c.x + Math.sin(c.yaw) * c.len / 2), 0, Math.floor(c.z + Math.cos(c.yaw) * c.len / 2)]; }   // the water or an edge on the way (Pilot.edge): a wall
    // asked to go and not moving, with nothing seen ahead (c.stl, seconds): held before an edge between two looks at it, hung on a kerb,
    // held by the guard of all bodies. That is no headway too (the stuck steps above count it), and after a while a wall at its nose
    if (ns != null) { const go = Math.abs(tv) > 2, st = Pilot.still(c, dt, go); if (go && st > .5) { if (st > 2 && !c.hit) { c.hit = 1; c.wbk = [Math.floor(c.x + Math.sin(c.yaw) * Math.sign(tv) * c.len / 2), 0, Math.floor(c.z + Math.cos(c.yaw) * Math.sign(tv) * c.len / 2)]; } } }
    if (ns != null && Math.abs(tv) > 2 && Math.abs(c.v) < .5) { const sg = Math.sign(tv), fx = Math.sin(c.yaw) * sg, fz = Math.cos(c.yaw) * sg;
      if (this.core(c, c.x + fx * 1.5, c.z + fz * 1.5, c.yaw, c.y, c.tilt)) { c.hit = 1; c.wbk = [Math.floor(c.x + fx * c.len / 2), 0, Math.floor(c.z + fz * c.len / 2)]; } }
    c.lp = [c.x, c.z];
    if (ns == null) Town.place(c, dt);
    // there: within a cell of the end, standing (the physics stops it where its brakes do; nothing ahead, no speed asked)
    if (l.L - L.s < 1.5 && Math.abs(c.v) < .3 && !L.done) { L.done = 1; this.arrived(L.k); }
  },
  // a new way (another way after a wall, a way round, the way back) that starts the other way round from where the car faces: asked once a way
  // Looked at once when a way starts, and all the way while the physics drives: a way that doubles back further on (a hairpin where it
  // leaves a kerb, a dead end) is no bend a car takes at full lock (a circle 40 cells across, over whatever is there): the driver stops
  // and turns round. Not again for 3 s after a turn, for 1 s after one that found no way on the physics (L.tq)
  facing(c, L) {
    if (L.tc === L.l && !(c.phy && !(L.tq > 0))) return false; L.tc = L.l;
    const a = Navi.at(L.l, Math.min(L.l.L, L.s + 6));
    return Math.abs(_wrap(a.yaw - c.yaw)) > 1.75 && L.l.L - L.s > 40 && !c.hid && Town.loaded(c.x, c.z);
  },
  // turning round: a manoeuvre forward and back as it takes (Pilot.job plans it a few milliseconds a frame while the taxi stands, hybrid A*
  // with Reeds–Shepp, a bit at a time where the street is narrow, a K-turn when nothing else fits) to a free place on the way ahead, driven
  // through the one physics of every vehicle (Pilot.man) as the player would drive it: no ghosting through anything while it turns. Then
  // the way is taken up again where the car got to. Other players see it wait at the start of the way meanwhile (Lock holds it)
  turn(c, L, dt) {
    c.tg = 0;
    const end = () => { L.tq = 3; c.tm = null; c.tj = null; Kin.sync(c, false); c.lp = [c.x, c.z]; c.lo = 0; c.rnd = null; L.s = clamp(Pilot.proj(Pilot.navi(L.l), c.x, c.z, L.s, 4, 120), 0, L.l.L); c.stk = 0; c.pl = null; this.share(c, L); };
    if (c.tj) { const M = c.tj.step(PILOT_MS); if (M === undefined) { c.v = Math.max(0, (c.v || 0) - TAXI.brk * dt); return Town.place(c, dt); } c.tj = null; if (!M) { L.tq = c.phy ? 1 : 0; return this.drive0(c, dt); } c.tm = M; }
    if (!c.tm) { const q = Pilot.goal(c, Pilot.navi(L.l), L.s); if (!q) { L.tq = c.phy ? 1 : 0; return this.drive0(c, dt); } c.tj = Pilot.job(c, q[0], q[1], q[2], { R: 30 }); c.v = Math.max(0, (c.v || 0) - TAXI.brk * dt); return Town.place(c, dt); }
    if (Pilot.man(c, c.tm, dt)) end();
  },
  // the height and the tilt of the car on the ground under its axles
  lay(c, dt) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), hl = c.len * .35, e = dt ? Math.min(1, dt * 10) : 1;
    c.dist = (c.dist || 0) + Math.abs(c.v) * dt;
    const gf = Ground.road(c.x + fx * hl, c.z + fz * hl, c.y, 1), gr = Ground.road(c.x - fx * hl, c.z - fz * hl, c.y, 1); c.y += ((gf + gr) / 2 - c.y) * e; c.tilt = (c.tilt || 0) + (clamp(Math.atan2(gr - gf, hl * 2), -.45, .45) - (c.tilt || 0)) * e;
  },
  // is the body in the blocks at a pose: Drive.buried (the test of the player's car) over the inner part of its width, so that a railing, a
  // kerb post or a lamp at the very edge of a narrow street is brushed past while a wall, a house or a fence across the way stops it
  // the body in the blocks at a pose (its own height and tilt): the same test as for every vehicle (Occ.solid, the coarse one of
  // Drive.buried: the whole outline, a cell apart, up to 8 cells high; rubble does not count). Once it was only the middle 70 % of the
  // width: the sides of the car went into the girders of a truss bridge while it moved over to go round something (Anton, build 466)
  core(c, x, z, yaw, y, tilt) {
    const y0 = c.y, t0 = c.tilt; c.y = y; c.tilt = tilt || 0;
    try { return !!Occ.solid(c, x, z, yaw, { soft: 1 }); } finally { c.y = y0; c.tilt = t0; }
  },
  // the player on foot (not riding, about level with the car) where the body would be at a pose, with a little room around them
  me(c, x, z, yaw) {
    const p = Walk.p; if (!p || Walk.ride || Math.abs(p.y - c.y) > 6) return false; const s = Math.sin(yaw), cs = Math.cos(yaw);
    for (const u of c.units) if (Drive.inside(u, x + s * u.off, z + cs * u.off, yaw, p.x, p.z, PW + .3)) return true;
    return false;
  },
  // was the body free at the last pose (its own height and tilt)
  // the body free all along a shifted way (the same test as the guard below: a post or a fence the look ahead misses counts too)
  // (from s on, over d cells: the shift grows from o0 to o as the car rolls, as in drive; from where it backs up to first when it is close)
  clear(c, l, s, o, d, o0) {
    for (let e = 0; e <= d; e += 3) { const a = Navi.at(l, s + e), k = o0 + clamp(o - o0, -.45 * e, .45 * e), x = a.x + Math.cos(a.yaw) * k, z = a.z - Math.sin(a.yaw) * k; if (this.core(c, x, z, a.yaw, Ground.road(x, z, c.y), 0)) return false; }
    return true;
  },
  // the body of the car in the blocks at a pose, as the physics of every vehicle sees it (Drive.buried, soft blocks do not count)
  body(c, x, z, yaw, y, tilt) { const y0 = c.y, t0 = c.tilt; c.y = y; c.tilt = tilt; try { return Drive.buried(c, x, z, yaw, 1); } finally { c.y = y0; c.tilt = t0; } },
  // the other lane is taken only when it is free for the whole move: the gap rule of every driver (Town.avClear, 74_town_round.js), along
  // the taxi's own way; o: cells to the left (the kerb side has nobody coming)
  gapOk(c, l, s, d, o) {
    if (o <= 0) return true;
    const W = l.avW || (l.avW = { L: l.L, at: u => { const a = Navi.at(l, u); return [a.x, a.z, a.yaw]; } });
    return Town.avClear(c, W, s, s + d, -o);
  },
  // a side shift that keeps the car on the carriageway: where the way runs along a road of the network, the whole width of the car at offset o
  // stays on its lanes (never onto the verge or the median of a divided road; the other lane of a two-way road is fine); on the home street
  // the same with its asphalt and markings (never onto the curb or the sidewalk with its lamps and posts: T.road 1 and 4, 5 a track);
  // in town streets and off the roads there is no such limit (the walls decide)
  paved(c, l, s, o, be) {
    const T = Walk.w.T, hw = (c.wid || 6) / 2 * .9, on = (x, z) => { const q0 = T.q, w0 = WL; T.q = 0; T.at(x, z); const k = T.rd, d = Math.abs(T.rdl || 0); T.q = q0; WL = w0;
      if (!k) { const r = T.road(Math.floor(x), Math.floor(z)); return r ? (r === 1 || r === 4 || r === 5 ? 1 : 0) : -1; }
      const C = RD_CLS[k]; return d <= C.w - 1.2 && !(C.md && d < C.md + .7) ? 1 : 0; };
    for (let e = 0; e <= be + c.len + 16; e += 6) {
      const a = Navi.at(l, s + c.len / 2 + e), nx = Math.cos(a.yaw), nz = -Math.sin(a.yaw);
      if (on(a.x, a.z) !== 1) continue;
      for (const k of [-hw, hw]) if (on(a.x + nx * (o + k), a.z + nz * (o + k)) !== 1) return false;
    }
    return true;
  },
  // round a wall off the road: over open ground (Navi.off: no house, fence, tree or deep water within the half width of a car) from where the
  // car is to the way some way past the wall, then the way as it was. Not when that is more than about twice as long as the way it skips
  detour(c, L, be) {
    const l = L.l, s2 = Math.min(l.L, L.s + c.len / 2 + be + 30), b = Navi.at(l, s2), P = Navi.off(Walk.w, [c.x, c.z], [b.x, b.z], false, null, Vcls.lim(c));
    if (!P || P.length < 2) return false; const e = P[P.length - 1]; if (Math.hypot(e[0] - b.x, e[1] - b.z) > 3) return false;
    let n = 0; for (let i = 1; i < P.length; i++) n += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (n > (s2 - L.s) * 2.5 + 30) return false;
    const nl = Navi.line([...Kin.round(P, 10), ...l.pts.slice(b.i + 1)]); L.l = nl; L.s = 0; c.rnd = null; c.stk = 0; c.pl = null; c.lo = 0; L.dt = (L.dt || 0) + 1;
    this.share(c, L); return true;
  },
  // another way to the same place that keeps away from where it is stuck (and from the places it was stuck before on this ride); taken when it
  // is at most half as long again as what is left (plus a little), else the player gets out here
  reroute(c, L, bw) {
    const rest = L.l.L - L.s, k = L.k, to = k === 'go' ? [this.x, this.z] : this.q, g = c.gen, o0 = [c.x, c.z]; if (!to) return;
    L.rq = 1; L.rr = (L.rr || 0) + 1; (L.ban || (L.ban = [])).push([bw[0], bw[2], 12]);
    Navi.way(Walk.w, [c.x, c.z], to, (l, raw, out) => {
      if (c.gen !== g || c !== this.car || c.lg !== L) return; L.rq = 0;
      const nl = this.stop(l, raw, to[0], to[1]);
      if (nl.L > rest * TAXI.far2[Math.min(L.rr, TAXI.far2.length) - 1] + 60 || nl.L < 20) { c.stk = 5.01; return; }   // too far round for now: the next try allows more (the stuck test fires it)
      L.l = nl; L.o = o0; L.to = to; L.gs = out.gs; L.s = 0; c.rnd = null; c.stk = 0; c.pl = null; c.lo = 0; L.tried = {}; this.share(c, L);
      if (k === 'go') toast(tr('🚕 Тут не проехать: едем в объезд', '🚕 No way through here: taking a detour'), 2400);
    }, L.ban, Vcls.lim(c));
  },
  arrived(k) {
    const c = this.car;
    if (k === 'come') { this.st = 2; this.t = 0; Horn.toot(c); toast(tr('🚕 Такси приехало: садитесь назад', '🚕 Your taxi is here: get in the back'), 3000); }
    else if (k === 'go') { this.st = 4; this.t = 0; Sfx.play('ok'); toast(tr('🚕 Приехали!', '🚕 Here we are!'), 2200); }
    else if (k === 'leave') this.drop();
    this.ui();
  },
  // a back seat for a player by the car: the free one nearest to them, so the door that opens is the one on their side and they get in
  // through it (Anton: the door the player climbs in by is the one that opens; Drive.doorP); never the wheel
  seat(u, p) {
    const [pa, pb] = Drive.local(u, p.x, p.z), S = u.veh.seats; let n = -1, bd = 1e9;
    for (let j = 2; j < S.length; j++) { if (u.occ[j]) continue; const [a, b] = Drive.seatAB(u, j), d = Math.hypot(pa - a, pb - b); if (d < bd) { bd = d; n = j; } }
    return n >= 0 ? n : u.occ[1] ? -1 : 1;
  },
  tick(dt, p) {
    if (this.pend && !this.restore(p)) return;   // after a reload: the car and the seat come back once the town there is made
    if (this.car && this.st !== this.lst) { this.lst = this.st; this.lev('ph', { ph: this.st }); }   // the stage, for everybody (Lock)
    if (!this.st || this.hold) return;
    const w = Walk.w, c = this.car, u = this.unit(); if (!w || !w.inf || !c) return this.drop();
    this.t += dt;
    const inside = Walk.ride === u;
    if (this.st <= 2 && Law.st >= 1 && Law.st <= 5) { toast(tr('🚕 Таксист увидел полицию и уехал', '🚕 The driver saw the police and drove off'), 2600); return this.leave(); }
    if (this.st === 1 || this.st === 2) {
      if (inside && !Drive.tr) { this.st = 3; this.ride(); toast(tr('🚕 Поехали! Ехать {0}', '🚕 Off we go! {0} to go', BigMap.dist(Math.hypot(this.x - c.x, this.z - c.z) / 5)), 2600); this.ui(); return; }
      // the player went away from where the taxi was called to: it follows them (a place it cannot reach: it waits as near as it gets)
      const q = Walk.ride ? Walk.ride : p;
      if (!c.hid && c.lg && c.lg.l && this.q && Math.hypot(q.x - this.q[0], q.z - this.q[1]) > TAXI.far && this.t > 2) { this.st = 1; this.t = 0; this.road('come', q.x, q.z); }
      const maxWait = this.waitLimit || TAXI.wait;
      if (this.st === 2 && this.t > maxWait) { toast(tr('🚕 Такси не дождалось и уехало', '🚕 The taxi waited and drove off'), 2600); this.leave(); }
    } else if (this.st === 3 || this.st === 4) {
      if (this.st === 3 && !c.hid) { this.dd = (this.dd || 0) + Math.max(0, c.v || 0) * dt; this.dt3 = (this.dt3 || 0) + dt; }   // the pace of this ride (ui: the time left)
      if (!inside && !Drive.tr) {
        if (this.st === 3) {
          // Early exit mid-ride: taxi parks by the curb and waits based on driver mood!
          this.st = 2;
          this.t = 0; this.q = [p.x, p.z];   // (it waits for the player here, not where it was called to)
          this.waitLimit = this.moodWait(c);
          c.v = 0;
          const mins = Math.max(1, Math.round(this.waitLimit / 60));
          const mood = this.moodKind(c);
          const ru = typeof I18N !== 'undefined' && I18N.lang === 'ru';
          if (mood === 0) toast(ru ? `🚕 Водитель в хорошем настроении: подождёт вас ${mins} мин!` : `🚕 The driver is in a good mood: will wait ${mins} min for you!`, 3200);
          else if (mood === 1) toast(ru ? `🚕 Такси подождёт вас около ${mins} мин у обочины` : `🚕 The taxi will wait ~${mins} min by the roadside`, 3000);
          else toast(ru ? `🚕 Водитель торопится: ждёт только ${Math.round(this.waitLimit)} с!` : `🚕 The driver is in a hurry: waiting only ${Math.round(this.waitLimit)} s!`, 3000);
          this.ui();
          return;
        }
        return this.leave();
      }
      if (this.st === 4 && this.t > .6 && inside && !Drive.tr && (this.ready(w, c) || this.t > 10)) Drive.exit(this.t > 15);   // (a door that finds no room to step out: out all the same after a while)   // the doors open: out onto the pavement (once the blocks there are made)
    } else if (this.st === 5) {
      if (!c.hid && Math.hypot(c.x - p.x, c.z - p.z) > TAXI.gone || this.t > 90) this.drop();
    }
    if ((this.uiT = (this.uiT || 0) - dt) <= 0) { this.uiT = .25; this.ui(); }
  },
  // the columns of blocks around the car are made (the pavement the player steps out onto)
  ready(w, c) {
    const cx = Math.floor(c.x) >> 4, cz = Math.floor(c.z) >> 4;
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) { const k = w.cols.get(ckey(x, z)); if (!k || !k.ready) return false; }
    return true;
  },
  reset() { this.st = 0; this.car = null; this.t = 0; this.pend = null; this.lid = null; this.lst = -1; this.ui(); },
  // ---- the same taxi on every screen (71_lock.js) ----
  ag() { const a = this.lid && Lock.A.get(this.lid); return a && !a.gone ? a : null; },
  // the rider of this car (made when the car first tells something)
  lock() {
    const c = this.car; if (!c) return null; const a = this.ag(); if (a) return a;
    this.lid = Lock.add('taxi', { seed: c.seed >>> 0, ph: this.st }, 'taxi.' + Lock.me() + '.' + this.n + '.' + Lock.n); this.lst = this.st; return Lock.A.get(this.lid);
  },
  // an event of the rider: at the next tick (the others step back to it), never before the rider is made
  lev(k, d, at) { const a = this.lock(); if (a) Lock.ev(a.id, k, d, at != null ? at : this.at1(a)); },
  at1(a) { return Math.max(Lock.n + 1, a.t0 || 0); },
  // a line as it is told to the others: the points on a straight run left out, the rest rounded as Lock.way rounds them. [points, the row]
  told(l) {
    const P = l.pts, q = P.length ? [P[0]] : [];
    for (let i = 1; i < P.length - 1; i++) { const a = q[q.length - 1], b = P[i], e = P[i + 1], dx = e[0] - a[0], dz = e[1] - a[1], d = Math.hypot(dx, dz) || 1; if (Math.abs((b[0] - a[0]) * dz - (b[1] - a[1]) * dx) / d > .04) q.push(b); }
    if (P.length > 1) q.push(P[P.length - 1]);
    const r = Lock.way(q), pts = []; for (let i = 0; i < r.length; i += 2) pts.push([r[i], r[i + 1]]);
    return [pts, r];
  },
  // a new way: its points on the 1/8 grid with the straight runs merged (Lock.way), the car drives that very line, everybody gets it
  share(c, L) {
    const [pts, r] = this.told(L.l);
    if (pts.length < 2) return; L.l = Navi.line(pts); L.r = r; L.s = Math.min(L.s, L.l.L);
    const v = c.hid ? L.V : c.v || 0, ag = this.lock(), at = ag ? this.at1(ag) : Lock.n + 1;   // (a car that is nowhere yet appears at full pace)
    this.lev('way', { r, s: TAXI_Q(Math.min(L.l.L, L.s + Math.max(0, v) * Math.max(0, at - Lock.n - Lock.f) * Lock.DT)), v: TAXI_Q(v), V: TAXI_Q(L.V), o: TAXI_Q(c.lo || 0) }, at);
  },
  // another player's taxi: a car of the same seed on the rider, while nobody rides in it (then Net shows it as that player's vehicle)
  view(a, f) {
    if (Lock.mine(a)) return;
    const s = a.s, show = s && s.r && (s.ph === 1 || s.ph === 2 || s.ph === 5) && Town.it('car_taxi'); let c = a.v;
    if (!show) { if (c) this.unview(a); return; }
    const l = Lock.line(s.r); if (!l) return; const sd = Lock.drawn(a, f);
    if (!c) {
      const P = Lock.pt(l, sd); c = Town.build('car_taxi', P.x, P.z, Math.atan2(P.dx, P.dz), { R: RNG(s.seed), seed: s.seed, solo: true, col: '#f2c230' }); if (!c) return;
      Object.assign(c, { mode: 'taxi', ghost: true, v: s.v, edge: false, dir: 1, empty: false, tlk: a.id }); a.v = c;
    }
    Spawn.way(c, 'must');   // on its way, never into a wall or another car (71_spawn.js)
    c.ll = l; c.ls = sd; c.lv = s.v; c.lo = s.o || 0; c.lh = s.h && s.hx != null ? [s.hx, s.hz, s.hy] : null;
  },
  unview(a) { const c = a.v; if (c) { const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); } a.v = null; },
  // the copy on its rider: the front axle on the way as the caller's car has it (73_kin.js turns the body as a car turns)
  follow(c, dt) {
    const l = c.ll; if (!l) return Town.place(c, dt);
    // held (standing, turning round): the pose the caller's car has, eased to in a moment (the car stands off the way at a kerb, or noses
    // against it while it turns round)
    if (c.lh) { const [x, z, y] = c.lh, e = dt ? 1 - Math.exp(-dt * 6) : 1; c.x += (x - c.x) * e; c.z += (z - c.z) * e; c.yaw += _wrap(y - c.yaw) * e; c.v = 0; Kin.sync(c, false); this.lay(c, dt); return Town.place(c, dt); }
    const g = Kin.geo(c), rv = c.lv < 0, f = c.ls + (rv ? g.ar : g.af), P = Lock.pt(l, f), ex = rv ? 0 : Math.max(0, f - l.L), yaw = Math.atan2(P.dx, P.dz), sy = Math.sin(yaw), cy = Math.cos(yaw);
    Kin.track(c, P.x + sy * ex + cy * c.lo, P.z + cy * ex - sy * c.lo, yaw, rv, dt * clamp(Math.abs(c.lv) / 8, .001, 1)); c.v = c.lv;   // (as Taxi.drive: the gap to the way closes as the car rolls)
    this.lay(c, dt); Town.place(c, dt);
  },
  // ---- after a reload (Ent 'taxi'): the trip as it was, once the town around the car is there ----
  // a car on its way or waiting comes back where it was (one that was nowhere yet is sent again); a ride comes back with the player on the
  // same back seat and drives on along a way found anew from there. A taxi that was there or driving away is not brought back.
  restore(p) {
    const r = this.pend, w = Walk.w, has = r.cx != null; if (!w || !w.inf || !Town.it('car_taxi') || !Town.loaded(p.x, p.z)) return false;   // (the car of a ride or a wait is by the player; one on its way may be far)
    this.pend = null; this.x = r.x; this.z = r.z; this.n = r.n || 0; this.t = r.t || 0; this.dd = this.dt3 = 0;
    if (r.s === 1 && !has) { this.send(); this.ui(); return true; }
    const seed = r.seed >>> 0, c = Town.build('car_taxi', r.cx, r.cz, r.yaw || 0, { R: RNG(seed), seed, solo: true, col: '#f2c230' }); if (!c) { this.ui(); return true; }
    Object.assign(c, { mode: 'taxi', ghost: false, v: 0, edge: false, dir: 1, empty: false, hid: 0 }); Spawn.way(c, 'must', { y: r.cy }); this.car = c;
    const o = r.ox != null ? r : null;
    if (r.s === 3) {
      const u = c.units[0], n = r.seat >= 2 && r.seat < u.veh.seats.length ? r.seat : this.seat(u, p), yaw = p.yaw, pitch = p.pitch;
      if (Walk.ride) Drive.exit(true);
      if (n >= 0) { Drive.enter({ u, n, now: 1 }); p.yaw = yaw; p.pitch = pitch; }
      this.st = 3; this.road('go', this.x, this.z, 0, o);
    } else { this.st = r.s; if (r.s === 1) this.road('come', r.qx != null ? r.qx : p.x, r.qx != null ? r.qz : p.z, 0, o); else { this.q = [r.qx != null ? r.qx : p.x, r.qx != null ? r.qz : p.z]; c.lg = { k: 'come', l: null, s: 0, V: 0, done: 1 }; } }
    this.ui(); return true;
  },
  // how long a taxi takes to (x, z) from here: the wait for the car and the ride along the way the navigator finds, at the pace a taxi keeps
  // on average (town streets and straight roads); cb(seconds of real time, the hour of the game clock on arrival)
  eta(x, z, cb) {
    const w = Walk.w, p = Walk.p; if (!w || !p) return;
    Navi.way(w, [p.x, p.z], [x, z], l => { const s = TAXI.come + 4 + (l ? l.L : Math.hypot(x - p.x, z - p.z)) / TAXI.avg; cb(s, Life.hourOf(((Walk.dayT || 0) + s * (Walk.tk || 1)) % CYC_S)); });
  },
  // ---- on screen: a line at the top with ✕ (cancel) ----
  ui() {
    const hud = Walk.hud; if (!hud) return;
    let b = this.el; if (!b || !b.isConnected) { b = this.el = el(`<div id="taxb" class="hidden"><span></span><button class="xb btn" data-act="taxi-x"><i class="xx"></i></button></div>`); hud.appendChild(b); }
    const s = this.st, c = this.car, L = c && c.lg, km = d => BigMap.dist(d / 5);
    // how long is left: the way left at the pace of this trip so far, which starts from the average pace of a taxi (TAXI.avg) and moves to
    // what the car really makes (towns, bends, waits for the land) as the seconds go by
    const left = L && L.l ? Math.max(0, L.l.L - L.s) : c ? Math.hypot(this.x - c.x, this.z - c.z) : 0, pace = ((this.dd || 0) + TAXI.avg * 10) / ((this.dt3 || 0) + 10), sec = Math.round(left / Math.max(pace, 4)), mmss = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    const wLeft = Math.max(0, Math.round((this.waitLimit || TAXI.wait) - this.t)), wStr = Math.floor(wLeft / 60) + ':' + String(wLeft % 60).padStart(2, '0');
    const txt = s === 1 ? (c && !c.hid && L && L.l ? tr('🚕 Такси едет к вам · ⏱{0} · {1}', '🚕 The taxi is coming · ⏱{0} · {1}', Math.floor(Math.round(left / L.V) / 60) + ':' + String(Math.round(left / L.V) % 60).padStart(2, '0'), km(left)) : tr('🚕 Ищем машину…', '🚕 Finding a car…'))
      : s === 2 ? tr('🚕 Такси ждёт вас: садитесь назад', '🚕 The taxi is waiting: get in the back') + ' (' + wStr + ')'
      : s === 3 ? tr('🚕 Едем · ⏱{0} · {1}', '🚕 On the way · ⏱{0} · {1}', mmss, km(left)) : s === 4 ? tr('🚕 Приехали', '🚕 Here we are') : '';
    const sp = b.firstChild; if (sp._t !== String(txt)) { sp._t = String(txt); sp.textContent = txt; }
    b.classList.toggle('hidden', !s || s >= 4);
  },
};
// between sessions (and over a game update): the call and the ride go on. s — the stage (1 on the way, 2 waiting, 3 the ride; a taxi that is
// there or driving away is not kept), x z — the place, cx cz cy yaw — where the car is (cy: its height, a deck over the ground below; older rows have none) (none while it is nowhere yet), seat — the player's seat,
// ox oz ps — where its way started and how far along it the car is (the same way is found again), V v off — its pace, speed and side shift,
// qx qz — where the player called it to
// the rider of a taxi (71_lock.js): the way, how far along it, the speed, the side shift and a stop the caller's car decided, the stage
const TAXI_Q = x => Math.round(x * 64) / 64;
Lock.reg('taxi', {
  make: d => ({ ph: d.ph | 0, seed: d.seed >>> 0, r: 0, s: 0, v: 0, V: 0, o: 0, h: 0, ac: TAXI.acc, br: TAXI.brk }),
  on(s, e) {
    const d = e.d; if (!d) return;
    if (e.k === 'way') { if (Array.isArray(d.r) && d.r.length >= 4 && d.r.every(Number.isFinite)) { s.r = d.r; s.s = +d.s || 0; s.v = +d.v || 0; s.V = +d.V || 0; s.o = +d.o || 0; s.h = 0; } }
    else if (e.k === 'ph') s.ph = d.ph | 0;
    else Lock.onAt(s, e);
  },
  step(s) { if (s.r) Lock.ride(s, Lock.DT); },
  hash: s => [s.ph, s.s, s.v, s.o, s.h, s.r ? s.r.length : 0],
  view: (a, f) => Taxi.view(a, f),
  gone: a => Taxi.unview(a),
});
Ent.reg('taxi', { v: 1, own: 1, q: { cx: 8, cz: 8, cy: 8, yaw: 40, t: 4, ox: 8, oz: 8, ps: 8, V: 4, v: 4, off: 8, qx: 8, qz: 8 },
  save() {
    const T = Taxi; if (T.pend) return [T.pend]; const c = T.car; if (!c || T.st < 1 || T.st > 3) return [];
    const r = { s: T.st, x: Math.round(T.x), z: Math.round(T.z), n: T.n, seed: c.seed >>> 0, t: T.st === 2 ? T.t : 0 };
    if (!c.hid) Object.assign(r, { cx: c.x, cz: c.z, cy: c.y, yaw: _ang(c.yaw), seat: T.st === 3 && Walk.ride === T.unit() ? Walk.seat : 0 });
    const L = c.lg; if (!c.hid && L && L.l && L.o && (T.st === 1 || T.st === 3)) Object.assign(r, { ox: L.o[0], oz: L.o[1], ps: L.s, V: L.V, v: Math.max(0, c.v || 0), off: c.lo || 0 }); if (L && L.ban && r.ox != null) r.bn = L.ban.map(q => q.map(Math.round).join(',')).join(';');
    if (T.q) { r.qx = T.q[0]; r.qz = T.q[1]; }
    return [r];
  },
  load(rows) { const r = rows[0]; Taxi.pend = r && r.s >= 1 && r.s <= 3 ? r : null; },
});

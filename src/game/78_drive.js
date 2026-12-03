// ---------- getting into vehicles and driving them ----------
// The 🚗 button appears next to anything with seats: the traffic on the street (74_town.js) and the cars and bicycles standing
// around as furniture (the car in the garage). The seat follows from the door the player walks up to: the driver's door → the wheel,
// any other → a passenger. Whoever sits there moves over to the nearest free seat (no free seat → no way in) and takes their place back
// when the player gets out; a displaced driver then drives back to the lane and carries on. A cyclist or a horse rider always moves back.
// Driving is forgiving: the vehicle brakes by itself in front of walls, steep ground, water, other vehicles, people and animals,
// and never rolls over. The people inside still let you know what they think about sharp turns, hard braking and bumps.
// Getting in and out takes a moment and nothing around is touched: the door swings open, the player climbs from where they stand to the seat
// (the view glides along, Drive.sit goes 0 → 1), whoever sat there slides over, the door shuts; the vehicle waits meanwhile. Drive.tr — that move.
// Contract with the third-person camera: Walk.ride — the unit the player sits in (x, y, z, yaw, len, ht), Walk.seat — the seat number.
// what can be driven, and its top speed as a catalog item (a car of the traffic has the top of its own body: Vcls.get, 73_vcls.js)
const DRIVE_TOP = {}; for (const id of ['car', 'car_mini', 'car_van', 'car_fire', 'car_crane', 'car_pickup', 'car_xl', 'car_tri', 'car_monster', 'car_bus', 'tractor', 'tractor_plow', 'tractor_mower', 'combine', 'truck_dump', 'truck_plow', 'horse', 'unicorn', 'camel', 'cart_hay', 'bicycle', 'dragon', 'motorcycle', 'quad', 'golf_cart', 'kick_scooter', 'skateboard', 'longboard', 'roller_skates', 'escooter', 'scooter', 'car_tow', ...Object.keys(CAR.cat)]) DRIVE_TOP[id] = VCLS[Vcls.name({ id })].top;
for (const id in CAR.cat) { const k = CAR.cat[id][0]; if (!TOWN_EMO[id]) TOWN_EMO[id] = TOWN_EMO[k] || '🚗'; }
const DRIVE_SAY = [tr('😱 Ой-ой, потише!', '😱 Whoa, slow down!'), tr('🙀 Мы так не договаривались!', '🙀 This is not what we agreed on!'), tr('😵 Меня укачивает!', '😵 I am getting carsick!'),
  tr('🫣 Держитесь!', '🫣 Hold on!'), tr('😆 Ещё, ещё!', '😆 Again, again!'), tr('😬 Осторожнее на поворотах!', '😬 Easy on the turns!')];
const DRIVE_STEP = 2;   // cells: a step the wheels climb (a kerb, a terrace of a hill); anything higher is hit (78_crash.js)
const HORSE_STEP = 4, HORSE_JUMP = 6.2, HORSE_DRAFT = 6, HORSE_SWIM = 13;   // cells: a ledge the horse steps over, how high its jump lifts it, how deep it sits in the water when it swims; and its speed there
const CAMEL_JUMP = 3.4, CAMEL_KNEEL = 4.8, CAMEL_T = 2.6;   // cells: a camel only hops over a low wall; how far its body sinks when it kneels (the belly on the ground); seconds to kneel, take the rider on or off and rise
const _wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const Drive = {
  dr: { tame: 0, t: 0 }, in: [0, 0], near: null, nearT: 0, label: '', wild: 0, cool: 0, fast: 0, scared: [], who: null, yaw0: null, tr: null, sit: 0, slid: [], halt: 0, back: null, aim: { on: 0, rev: 0, R: 0, py: 0, H: 0 }, tank: 0,
  reset() { Horn.reset(); this.back = null; this.in = [0, 0]; this.aim.on = this.aim.rev = 0; this.near = null; this.nearT = 0; this.wild = 0; this.cool = 0; this.fast = 0; this.scared = []; this.yaw0 = null; this.tr = null; this.sit = 0; this.slid = []; this.halt = 0; Walk.ride = null; Walk.seat = 0; this.label = ''; },
  // a world point in the frame of a unit: [along from its middle (+ ahead), sideways (the same side as the seats' x)]
  local(u, x, z) { const s = Math.sin(u.yaw), c = Math.cos(u.yaw), dx = x - u.x, dz = z - u.z; return [dx * s + dz * c, dx * c - dz * s]; },
  world(u, a, b) { const s = Math.sin(u.yaw), c = Math.cos(u.yaw); return [u.x + s * a + c * b, u.z + c * a - s * b]; },
  seatAB(u, n) { const st = u.veh.seats[n]; return [(st[1] - u.it.model.size[2] / 2) / 4, st[0] / 4]; },
  steed(u) { return Veh.has(u.id, 'steed') && u.car.units.length === 1; },   // a horse, a unicorn or a camel under a rider, not in front of a wagon
  // a vehicle on wheels under water: the water stands at the height of its seats. Nobody stays inside (Drive.tick throws the player
  // out to swim) and nobody gets in (find). A horse or a camel swims, a boat floats, a dragon or a plane flies: they never sink
  sunk(u) { if (Veh.has(u, 'dry') || this.steed(u)) return false; return this.wet(u.x, u.y + (u.veh.hip || 8) / 4 + 1, u.z); },
  solo(u) { return Veh.has(u.id, 'solo') || !!(u.veh && u.veh.glide); },
  // ---- which seat is within reach ----
  find(p) {
    let best = null, bd = 4;
    for (const c of Town.cars) {
      if (c.mode === 'cop' || !c.units.some(u => Math.abs(u.x - p.x) < u.len / 2 + 20 && Math.abs(u.z - p.z) < u.len / 2 + 20)) continue;   // a patrol car (79_law.js) takes nobody on its own; a long train is asked unit by unit
      if (c.mode === 'taxi') {   // a called taxi (79_taxi.js): only while it waits, from any side, into a back seat (never at the wheel)
        const u = c.units[0]; if (c !== Taxi.car || Taxi.st !== 2 || Math.abs(p.y - u.y) > 7) continue;
        const [pa, pb] = this.local(u, p.x, p.z), d = Math.hypot(Math.max(0, Math.abs(pa) - u.len / 2), Math.max(0, Math.abs(pb) - u.wid / 2)) * .8, n = Taxi.seat(u, p);
        if (n >= 0 && d < 3) return { u, n }; continue;   // the car the player called comes first, whatever passes by
      }
      for (const u of c.units) {
        const S = u.veh.seats; if (!S || Math.abs(p.y - u.y) > 7 || (u !== c && u.id === 'horse') || this.sunk(u)) continue;   // the horse of a wagon is not for riding; nobody gets into a vehicle under water
        const [pa, pb] = this.local(u, p.x, p.z), hw = (u.veh.hw || u.wid / 2) + .8;
        // a train (79_train.js): a carriage, only while it stands at a platform, from anywhere along it into the nearest free seat; never the cab
        if (c.kind === 'lift') { if (!Lift.open(u)) continue; let fj = -1, fd = 1e9; for (let j = 0; j < S.length; j++) if (!u.occ[j]) { const d = Math.abs(this.seatAB(u, j)[1] - pb); if (d < fd) { fd = d; fj = j; } } const d = Math.hypot(pa, pb) * .3; if (fj >= 0 && d < bd) { bd = d; best = { u, n: fj }; } continue; }   // a chairlift (77_lift.js): a chair coming round the bull wheel at the bottom, the seat on the side one stands
        if (c.kind === 'coaster') { if (!Coaster.open(c) || Math.abs(pa) > u.len / 2 + 2 || Math.abs(pb) > hw + 4) continue; let fj = -1, fd = 1e9; for (let j = 0; j < S.length; j++) if (!u.occ[j]) { const d = Math.abs(this.seatAB(u, j)[0] - pa); if (d < fd) { fd = d; fj = j; } } const d = Math.max(0, Math.abs(pb) - hw) * .5 + fd * .1; if (fj >= 0 && d < bd) { bd = d; best = { u, n: fj }; } continue; }   // a roller coaster (79_coaster.js): only while it waits at the station, any free seat
        if (c.kind === 'train') { if (!u.coach || !Train.open(c) || bd <= 1 || Math.abs(pa) > u.len / 2 + 1 || Math.abs(pb) > hw + 5) continue; let fj = -1, fd = 1e9; for (let j = 0; j < S.length; j++) if (!u.occ[j]) { const d = Math.abs(this.seatAB(u, j)[0] - pa); if (d < fd) { fd = d; fj = j; } } if (fj >= 0) { bd = 1; best = { u, n: fj }; } continue; }
        // a plane: the ones of the timetable are boarded at the check-in desk (77_plane.js); one's own from beside its front door, into the captain's seat
        if (c.kind === 'plane') { if (u.id !== 'plane' || c.mode === 'air' || c.air) continue; const d = Math.hypot(pa - (PLANE.door[0] + PLANE.door[1] - PLANE.D) / 8, pb + hw) * .6; if (d < bd) { bd = d; best = { u, n: 0 }; } continue; }
        // a bus is boarded from anywhere along its side (the nearest free seat); its front door leads to the driver's seat
        if (u.id === 'car_bus' && bd > 1 && pa < u.len / 2 - 7 && pa > -u.len / 2 - 1 && Math.abs(pb) < hw + 5) { let fj = -1, fd = 1e9; for (let j = 1; j < S.length; j++) if (!u.occ[j]) { const d = Math.abs(this.seatAB(u, j)[0] - pa); if (d < fd) { fd = d; fj = j; } } if (fj > 0) { bd = 1; best = { u, n: fj }; } }
        // a dragon is mounted from anywhere beside its body
        if (u.id === 'dragon') { const d = Math.hypot(Math.max(0, Math.abs(pa) - u.len * .35), Math.max(0, Math.abs(pb) - hw)) + .5; if (d < bd) { bd = d; best = { u, n: 0 }; } continue; }
        for (let n = 0; n < S.length; n++) {
          const [a, b] = this.seatAB(u, n), both = !S[n][0] || (n === 0 && u.id === 'car_bus');   // a bus is entered through the front door
          for (const sb of both ? [hw, -hw] : [Math.sign(b) * hw]) { const d = Math.hypot(pa - a, pb - sb); if (d < bd) { bd = d; best = { u, n: this.solo(u) ? 0 : n }; } }
        }
      }
    }
    // the vehicle of another player (81_net.js): any free seat from its door, the second place of a bicycle, a horse or a boat too; the wheel
    // when nobody holds it (the vehicle then comes over to this device, see Net.give); a plane only while it stands
    if (Net.role) for (const pl of Net.players.values()) {
      const U = pl.vn ? pl.vu : null; if (!U) continue;
      for (const u of U) {
        const S = u.veh.seats; if (!S || this.sunk(u) || Math.abs(p.y - u.y) > 7 || Math.abs(u.x - p.x) > 60 || Math.abs(u.z - p.z) > 60 || u.id === 'plane' && u.car.spd > 1) continue;
        const [pa, pb] = this.local(u, p.x, p.z), hw = (u.veh.hw || u.wid / 2) + .8;
        for (let n = 0; n < S.length; n++) {
          if (!Net.seatFree(pl, u.ui, n)) continue; const [a, b] = this.seatAB(u, n);
          for (const sb of !S[n][0] ? [hw, -hw] : [Math.sign(b) * hw]) { const d = Math.hypot(pa - a, pb - sb); if (d < bd) { bd = d; best = { u, n, pl }; } }
        }
      }
    }
    if (best) return best;
    // any dragon around, wild or settled from the catalog: it is mounted from the ground under it or from the air next to it (see saddle)
    for (const c of Fauna.list) {
      if (c.it.id !== 'dragon' || Math.abs(c.x - p.x) > 40 || Math.abs(c.z - p.z) > 40) continue;
      const dy = c.y - p.y, d = Math.hypot(Math.max(0, Math.hypot(c.x - p.x, c.z - p.z) - 8) * .5, dy > 0 ? dy * .2 : dy * .5) + .5; if (d < bd) { bd = d; best = { beast: c, n: 0 }; }
    }
    // a horse, a unicorn or a camel that lives here (wild, from an animal home or settled from the catalog) is mounted from anywhere beside it
    for (const b of Fauna.list) {
      const id = b.it.id; if ((id !== 'unicorn' && id !== 'horse' && id !== 'camel') || b.alt > 0 || b.hide || b.in || Math.abs(b.y - p.y) > 6) continue;
      const d = Math.max(0, Math.hypot(b.x - p.x, b.z - p.z) - 3) + .5; if (d < bd) { bd = d; best = { beast: b, n: 0 }; }
    }
    if (best) return best;
    // furniture: the car in the garage, a bicycle by the fence
    for (const i of Walk.w.insts) {
      if (!i || !TOWN_VEH[i.id] || !DRIVE_TOP[i.id] || Veh.has(i.id, 'steed') || Veh.has(i.id, 'towed')) continue;
      const d = i.d, dx = i.x + d[0] / 2 - p.x, dz = i.z + d[2] / 2 - p.z; if (Math.abs(i.y - p.y) > 6) continue;
      const r = Math.hypot(dx, dz) - Math.min(d[0], d[2]) / 2; if (r < bd && Math.hypot(dx, dz) < Math.max(d[0], d[2]) / 2 + 3 && !this.wet(i.x + d[0] / 2, i.y + 3, i.z + d[2] / 2)) { bd = r; best = { inst: i, n: 0 }; }   // (a car left on the bottom of a lake is not driven again; the water is looked at for the one within reach only)
    }
    return best;
  },
  // the button for the action column (see Walk.refreshActs)
  btn() {
    if (Walk.ride && Law.held()) return '';
    if (Walk.ride) return `<button class="btn go" data-act="ride">${tr('🚪 Выйти', '🚪 Get out')}</button>`;
    const n = this.near; if (!n) return '';
    const id = n.inst ? n.inst.id : n.beast ? n.beast.it.id : n.u.id, e = TOWN_EMO[id] || '🚗';
    if (n.pl) return `<button class="btn go" data-act="ride">${n.n ? e + tr(' Сесть пассажиром', ' Ride as a passenger') : e + tr(' За руль', ' Drive')}</button>`;
    if (n.u && n.u.car.mode === 'taxi') return `<button class="btn go" data-act="ride">${tr('🚕 Сесть в такси', '🚕 Get in the taxi')}</button>`;
    return `<button class="btn go" data-act="ride">${id === 'bicycle' ? tr('🚲 Прокатиться', '🚲 Ride') : id === 'horse' ? tr('🐎 В седло', '🐎 Mount') : id === 'unicorn' ? tr('🦄 В седло', '🦄 Mount') : id === 'camel' ? tr('🐪 В седло', '🐪 Mount') : id === 'dragon' ? tr('🐉 Верхом', '🐉 Mount') : id === 'plane' ? tr('✈️ За штурвал', '✈️ Take the controls') : id === 'rowboat' ? (n.n ? tr('🚣 Сесть в лодку', '🚣 Get in the boat') : tr('🚣 На вёсла', '🚣 Take the oars')) : id === 'kayak' ? tr('🛶 Сесть в каяк', '🛶 Get in the kayak') : id === 'skateboard' ? tr('🛹 Встать на скейт', '🛹 Get on the skateboard') : id === 'longboard' ? tr('🛹 Встать на лонгборд', '🛹 Get on the longboard') : id === 'roller_skates' ? tr('🛼 Надеть ролики', '🛼 Put on the roller skates') : n.n === 0 && (n.inst || n.u === n.u.car) ? e + tr(' За руль', ' Drive') : e + tr(' Сесть', ' Get in')}</button>`;
  },
  // the door of a seat: 0 the driver's, 1 next to it, 2 and 3 behind them; -1 — nothing to open (a bus, a bicycle, a horse)
  door(u, seat) {
    const it = u.it; if (it.doors == null) { it.doors = 0; for (const q of it.model.parts) if (q.a && q.a.d != null) it.doors |= 1 << q.a.d; }
    if (!it.doors) return -1;
    const [a, b] = this.seatAB(u, seat); let ma = -1e9; for (let j = 0; j < u.veh.seats.length; j++) ma = Math.max(ma, this.seatAB(u, j)[0]);
    let d = (b > 0 ? 0 : 1) + (a < ma - 1 ? 2 : 0); if (!(it.doors >> d & 1)) d &= 1;
    return it.doors >> d & 1 ? d : -1;
  },
  // somebody inside moves to another seat: they slide there instead of jumping
  // (up: to standing place n instead)
  move(u, o, n, up) { const x = o.sx, y = o.sy, z = o.sz; if (up) Town.stand(u, o, n); else Town.seat(u, o, n); if (x != null) { o.sl = [x - o.sx, y - o.sy, z - o.sz, 1]; if (this.slid.indexOf(o) < 0) this.slid.push(o); } },
  // where the eyes are in a seat (as the player's feet position)
  // ---- one way into and out of a vehicle, for anybody (Anton, 2026-12-02: the door that opens is the one they get in by): the player
  // (Drive.tr in tick), police officers (79_law.js), builders (79_fix.js), residents at their cars (77_folk_cars.js). From where they stand
  // (at) to the opening of the door of the seat (doorP), that door opens, then into the seat (q: the seat point of that body; the player's:
  // seatP); out the same steps backwards. B = Drive.board(...), then Drive.through(B, dt, o) each step: true when it is over ----
  board(u, seat, k, at, q) { const d = this.door(u, seat); return { k, u, seat, at, q, t: 0, T: u.veh.sway ? CAMEL_T : d < 0 ? .6 : .95, d, m: 0 }; },
  through(B, dt, o) {
    const sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, u = B.u, k = Math.min(1, (B.t += dt) / B.T), m = B.m = u.veh.sway ? sm((k - .33) / .34) : sm((k - .22) / .5), s = B.k === 'in' ? m : 1 - m, q = B.q || this.seatP(u, B.seat), at = B.at;
    if (B.d >= 0) {   // to the opening beside the seat on the level of the ground, then in (the door opens in the first third and shuts in the last)
      (u.inst.dr || (u.inst.dr = [0, 0, 0, 0]))[B.d] = sm(Math.min(k / .3, (1 - k) / .3));
      const e = this.doorP(u, B.seat), f = s < .5 ? s * 2 : s * 2 - 1, A = s < .5 ? at : [e[0], at[1], e[1]], C = s < .5 ? [e[0], at[1], e[1]] : q;
      o.x = A[0] + (C[0] - A[0]) * f; o.y = at[1] + (q[1] - at[1]) * Math.max(0, s * 2 - 1); o.z = A[2] + (C[2] - A[2]) * f;
    } else { o.x = at[0] + (q[0] - at[0]) * s; o.y = at[1] + (q[1] - at[1]) * s; o.z = at[2] + (q[2] - at[2]) * s; }   // no door (a bus, a bicycle, a horse): straight
    return k >= 1;
  },
  // where somebody stands beside the door of a seat: on the side of the seat, d cells out from the body (doorP: the opening itself)
  beside(u, seat, d) { const [a, b] = this.seatAB(u, seat); return this.world(u, a, (b >= 0 ? 1 : -1) * (u.wid / 2 + d)); },
  doorP(u, seat) { return this.beside(u, seat, 1); },
  seatP(u, seat) { if (u.kind === 'plane') return Plane.eye(u, seat); const [a, b] = this.seatAB(u, seat), q = this.body(u, a, b, (u.veh.hip + 18) / 4); q[1] -= EYE; return q; },
  // a point of the body of a vehicle (a: cells ahead of its middle, b: to the right, h: up from where the wheels touch) in the world, as the
  // body stands on its springs: pitched by u.tilt and, on wheels, rolled by u.bank about the line under its middle (Town.draw turns the model
  // the same way). A camel's roll is its own (Drive.stride, hold)
  body(u, a, b, h, o) {
    const t = u.tilt || 0, r = u.veh.sway ? 0 : u.bank || 0, sn = Math.sin(u.yaw), cs = Math.cos(u.yaw), ts = Math.sin(t), tc = Math.cos(t), bs = Math.sin(r), bc = Math.cos(r);
    const px = (u.bx || 0) / 4, xb = px + (b - px) * bc - h * bs, yh = h * bc + (b - px) * bs;   // rolled about the line px to the side (the outer wheels when it tips, Drive.tip): the side and the height
    o = o || [0, 0, 0]; o[0] = u.x + cs * xb + sn * (tc * a + ts * yh); o[1] = u.y + (u.jy || 0) + tc * yh - ts * a; o[2] = u.z - sn * xb + cs * (tc * a + ts * yh); return o;
  },
  // The first person view rides along with what carries the player: the nose going up or down pitches it, a banking dragon rolls it.
  // Looking sideways swaps the two. While the gaze itself commands the climb (c.lk) the pitch is already in the look and is not added twice.
  up(yaw) {   // the "up" of the body (its pitch and bank) along the look and to the right of it
    const u = Walk.ride, V = this.V || (this.V = [0, 0]); V[0] = V[1] = 0; if (!u || !this.sit) return V;
    const c = u.car, t = (u.tilt || 0) * (1 - (c.lk || 0)), b = (u !== c && u.bank != null ? u.bank : c.bank) || 0, sn = Math.sin(u.yaw), cs = Math.cos(u.yaw), ts = Math.sin(t), bc = Math.cos(b), bs = Math.sin(b);
    const ux = sn * ts * bc - cs * bs, uz = cs * ts * bc + sn * bs, sy = Math.sin(yaw), cy = Math.cos(yaw);
    V[0] = (ux * sy + uz * cy) * this.sit; V[1] = (uz * sy - ux * cy) * this.sit; return V;
  },
  lean(yaw) { return -this.up(yaw)[0]; },
  roll(yaw) { return -this.up(yaw)[1] * .8; },
  // finishes the move at once
  end() {
    const T = this.tr; if (!T) return; this.tr = null; if (T.u.inst.dr) T.u.inst.dr.fill(0);
    if (T.k === 'in') { this.sit = 1; const p = Walk.p; p.yaw += T.dy * (1 - T.s); p.pitch += T.dp * (1 - T.s); } else this.leave(T.u, T.seat, T.at);
  },
  // seated: the eyes in the seat, and the view turns with the vehicle
  hold(u, p) {
    const [a, b] = this.seatAB(u, Walk.seat), q = this.body(u, a, b, (u.veh.hip + 18) / 4);   // the eyes ride with the body on its springs
    p.x = q[0]; p.z = q[2]; p.y = q[1] - EYE; if (u.kind === 'plane') { const q = Plane.eye(u, Walk.seat); p.x = q[0]; p.y = q[1]; p.z = q[2]; } p.vy = 0;
    if (u.veh.sway && u.bank) { const r = Math.sin(u.bank) * 18 / 4; p.x -= Math.cos(u.yaw) * r; p.z += Math.sin(u.yaw) * r; }   // on a camel the head swings with the roll about the saddle (Drive.stride)
    p.ground = true; p.yaw += u.yaw - this.yaw0; this.yaw0 = u.yaw;
  },
  toggle() { if (this.tr || this.halt) return; if (Walk.ride) this.exit(); else { const n = this.find(Walk.p); if (n) this.enter(n); } },
  // A passenger may slide over to the wheel when nobody holds it: in a vehicle of this device that one may drive (not a taxi, a train, a
  // plane, a dragon), or in another player's vehicle that can come over to this device (Net.handy: the vehicle lives where its driver is)
  wheelFree() {
    const u = Walk.ride, c = u && u.car; if (!c || !Walk.seat || this.tr || this.halt || u !== c.units[0] || !c.veh.seats) return false;
    if (c.net != null) { const pl = Net.players.get(c.net); return !!pl && Net.seatFree(pl, 0, 0); }
    return !u.occ[0] && (c.mode === 'park' || c.mode === 'back') && (!Veh.has(c, 'apart') || c.kind === 'boat') && !c.veh.pax;
  },
  wheel() {
    const u = Walk.ride, c = u && u.car, p = Walk.p; if (!this.wheelFree()) return;
    u.occ[Walk.seat] = null; u.occ[0] = 'you'; Walk.seat = 0; this.wf = 1;
    this.tr = { k: 'in', u, seat: 0, t: 0, T: .6, d: -1, at: [p.x, p.y, p.z], dy: 0, dp: 0, s: 0 }; this.sit = 0;   // (the slide: from the eyes where they are to the wheel)
    if (c.net != null) Net.paxT = now();   // the claim travels in the pose; the driver's device gives the vehicle over (Net.crewIn)
    else { c.mode = 'you'; c.stuck = 0; c.rev = 0; toast(tr('🕹️ Тяни джойстик, куда ехать: чем дальше, тем быстрее. Назад на ходу — тормоз, с места — задний ход', '🕹️ Pull the joystick where to drive: the farther, the faster. Pulled back while rolling it brakes, from a standstill it reverses'), 3200); }
    this.label = ''; this.nearT = 0; Walk.refreshActs();
  },
  // ---- getting in ----
  enter(n) {
    const p = Walk.p; let u = n.u, mine = 0; if (n.inst) { u = this.adopt(n.inst); if (!u) return; } if (n.beast) { mine = n.beast.it.id === 'dragon' && !this.dr.tame; u = this.mount(n.beast); if (!u) return; mine = mine && !u.fa; }
    const c = u.car, seat = n.n;
    if (!this.cede(u, seat, 1)) return;
    if (n.pl) Net.paxT = now();   // riding along with another player (81_net.js): their device keeps the seat
    c.empty = false; u.occ[seat] = 'you'; Walk.ride = u; Walk.seat = seat; this.yaw0 = u.yaw; this.in = [0, 0]; this.aim.on = this.aim.rev = 0; this.wild = 0; this.fast = 0; Walk.refreshActs();
    if (p.fly) { p.fly = false; Walk.syncButtons(); }
    // the climb in: from where the player stands to the seat, turning to look ahead on the way (n.now: at once, after a reload)
    this.tr = { k: 'in', u, seat, t: 0, T: c.kind === 'dragon' ? clamp(.6 + Math.hypot(u.x - p.x, u.y - p.y, u.z - p.z) * .04, .6, 1.5) : u.veh.sway ? CAMEL_T : this.door(u, seat) < 0 ? .6 : .95, d: this.door(u, seat), at: [p.x, p.y, p.z], dy: _wrap(u.yaw - p.yaw), dp: Math.max(p.pitch, -.3) - p.pitch, s: 0, kn: n.beast && n.beast.kn ? n.beast.kn * n.beast.kn * (3 - 2 * n.beast.kn) : 0 };
    this.sit = 0; Sfx.play('door', c); if (n.now) this.end();
    if (n.pl) toast((TOWN_EMO[u.id] || '🚗') + tr(' Едем вместе с игроком {0}', ' Riding along with {0}', Net.label(n.pl, 1)), 2600);
    else if (c.kind === 'dragon') { c.mode = 'you'; c.met = 1; Walk.refreshActs(); Sfx.animal('dragon', c); toast(mine ? tr('🐉 Дракон теперь твой и будет прилетать в гости! Вперёд, и он летит туда, куда ты смотришь. 🔼 🔽 тоже меняют высоту', '🐉 The dragon is yours now and will come to visit! Push forward and it flies where you look. 🔼 🔽 change the height too') : tr('🐉 Вперёд, и дракон летит туда, куда ты смотришь. Джойстик в стороны поворачивает, 🔼 🔽 меняют высоту', '🐉 Push forward and the dragon flies where you look. The joystick sideways turns it, 🔼 🔽 change the height'), mine ? 6000 : 4200); }
    else if (c.kind === 'plane' && seat === 0 && c.mode !== 'air') { c.mode = 'you'; c.empty = false; toast(tr('✈️ Джойстик вперёд — полная тяга, назад — сбросить тягу и тормозить, в стороны — руль. На скорости 🔼 поднимает нос, а в небе самолёт летит туда, куда ты смотришь', '✈️ Joystick forward: full power, back: cut the power and brake, sideways: steer. Fast enough, 🔼 lifts the nose, and in the sky the plane flies where you look'), 6000); }
    else if (c.kind === 'lift') toast(tr('🚠 Кресло подхватило тебя, рама опустилась. Наверху оно само высадит на площадку', '🚠 The chair scooped you up and the bar came down. At the top it sets you down on the platform by itself'), 3600);
    else if (c.kind === 'coaster') toast(tr('🎢 Рама опустилась, держись крепче! Поезд сам поедет на подъём', '🎢 The lap bar is down, hold on tight! The train sets off up the lift by itself'), 3600);
    else if (seat === 0 && u === c && u.id === 'kayak') { c.mode = 'you'; toast(tr('🛶 Тяни джойстик, куда грести. Река сама несёт каяк по течению: против течения грести тяжелее', '🛶 Pull the joystick where to paddle. A river carries the kayak downstream by itself: against the current paddling is harder'), 4200); }
    else if (seat === 0 && u === c && c.veh.glide) { c.mode = 'you'; c.air = false; c.gr = null; c.vy = 0; c.gy = null; toast(c.id === 'ski_pair' ? tr('🎿 На снегу лыжи скользят сами, склон разгоняет. Тяни джойстик, куда ехать: резкая дуга гасит скорость, на ходу назад — плуг. ⤴️ прыжок', '🎿 On snow the skis glide by themselves and the slope speeds you up. Pull the joystick where to go: a sharp turn sheds speed, pulled back while moving it is the snowplough. ⤴️ jumps') : c.id === 'snowboard' ? tr('🏂 На снегу доска скользит сама, склон разгоняет. Тяни джойстик, куда ехать: дуга на канте, резкая гасит скорость, на ходу назад — тормоз. ⤴️ прыжок', '🏂 On snow the board glides by itself and the slope speeds you up. Pull the joystick where to go: carve on the edge, a sharp turn sheds speed, pulled back while moving it brakes. ⤴️ jumps') : c.id === 'longboard' ? tr('🛹 Держи джойстик вперёд: нога толкает раз за разом, отпусти и катись. В гору толчков не хватит. На ходу назад — тормоз', '🛹 Hold the joystick forward: the leg pushes again and again; let go and coast. Pushes will not take you up a steep hill. Pulled back while rolling, it brakes') : c.id === 'skateboard' ? tr('🛹 Тяни джойстик, куда ехать, на ходу назад — тормоз. ⤴️ олли: прыгни на перила или край бордюра, и скейт поедет по нему', '🛹 Pull the joystick where to ride; pulled back while rolling, it brakes. ⤴️ is an ollie: jump onto a rail or a ledge and the board grinds along it') : tr('🛼 Тяни джойстик, куда катиться, на ходу назад — тормоз. ⤴️ прыжок: на перилах ролики скользят', '🛼 Pull the joystick where to skate; pulled back while rolling, it brakes. ⤴️ jumps: on a rail the skates grind'), 4200); }
    else if (seat === 0 && u === c && c.kind === 'camel') { c.mode = 'you'; c.stuck = 0; c.vy = 0; toast(tr('🐪 Верблюд опустился на колени, чтобы ты сел. Джойстик правит, ⤴️ прыжок через низкую стенку. Разгоняется не спеша и идёт иноходью, покачиваясь', '🐪 The camel knelt for you to get on. The joystick steers, ⤴️ hops a low wall. It is slow to get going and paces with a sway'), 4200); }
    else if (seat === 0 && u === c && this.steed(c)) { c.mode = 'you'; c.stuck = 0; c.vy = 0; toast(tr('🐎 Джойстик правит, ⤴️ прыжок. Конь перешагнёт уступ и пройдёт там, где нет дороги', '🐎 The joystick steers, ⤴️ jumps. The horse steps over ledges and goes where there is no road'), 3600); }
    else if (seat === 0 && u === c) { c.mode = 'you'; c.stuck = 0; toast(tr('🕹️ Тяни джойстик, куда ехать: чем дальше, тем быстрее. Назад на ходу — тормоз, с места — задний ход', '🕹️ Pull the joystick where to drive: the farther, the faster. Pulled back while rolling it brakes, from a standstill it reverses'), 3200); }
    else toast((TOWN_EMO[u.id] || '🚗') + tr(' Едем пассажиром', ' Riding as a passenger'), 1800);
    this.label = ''; this.nearT = 0;
  },
  // whoever sits in this seat gives it up: they move over to the nearest free seat, stand up in a bus or step back on the deck of a scooter, or (a full vehicle) get out and wait
  // beside it until the player leaves (see leave). False: nobody can make room (a seat kept for somebody, a crew that is not here)
  // where somebody who gave their seat up waits: a step behind the door on their side, else on the other side, else on the road behind the
  // vehicle (where it has just been, so there is ground). Never nowhere: a driver with no place to stand was drawn nowhere and was gone
  // for the player (a car of the road at the edge of a bridge, build 452)
  aside(u, a, b) {
    const hw = (u.veh.hw || u.wid / 2) + 1.6, sd = b < 0 ? -1 : 1, at = (x, z, y) => [x, y, z, Math.atan2(u.x - x, u.z - z)];
    for (const [da, side] of [[-3.4, sd], [0, sd], [-3.4, -sd], [0, -sd]]) { const [x, z] = this.world(u, a + da, side * hw), y = Ground.at(x, z, u.y + 1); if (y != null && Math.abs(y - u.y) < 5) return at(x, z, y); }
    const t = u.car && u.car.units ? u.car.units[u.car.units.length - 1] : u, [x, z] = this.world(t, -(t.len / 2 + 2.5), 0); return at(x, z, t.y);   // (behind what it tows, if anything)
  },
  cede(u, seat, say) {
    const o = u.occ[seat];
    if (o) {   // somebody sits here: they move over to the nearest free seat
      if (typeof o === 'string') { if (say) { Sfx.play('err'); toast(tr('🙅 Здесь занято, а пересесть некуда', '🙅 This seat is taken and there is nowhere to move over'), 2200); } return false; }
      const [a, b] = this.seatAB(u, seat); let free = -1, fd = 1e9;
      for (let j = 0; j < u.veh.seats.length; j++) { if (j === seat || u.occ[j]) continue; const q = this.seatAB(u, j), d = Math.hypot(q[0] - a, q[1] - b); if (d < fd) { fd = d; free = j; } }
      const up = free < 0 ? Town.room(u, o.sx, o.sz) : -1;
      // a full bus: they stand up next to the seat; a scooter: its rider steps back on the deck and rides along behind the player
      if (up >= 0) { if (o.back == null) o.back = seat; this.move(u, o, up, 1); if (say) toast(u.veh.floor == null ? (TOWN_EMO[u.id] || '🛴') + tr(' Самокатчик встал сзади и едет с тобой, пока ты не сойдёшь', ' The rider stepped back on the deck and rides along until you get off') : tr('🙋 Вам уступили место', '🙋 Somebody gave you the seat'), 2600); }
      else if (free < 0) {   // a full vehicle: whoever sits here gets out and gives the seat up until the player leaves (see exit)
        const i = u.crew.indexOf(o); if (i < 0) { if (say) { Sfx.play('err'); toast(tr('🙅 Здесь занято, а пересесть некуда', '🙅 This seat is taken and there is nowhere to move over'), 2200); } return false; }
        u.crew.splice(i, 1); (u.out = u.out || []).push(o); if (o.back == null) o.back = seat; u.occ[seat] = null; o.seat = null;
        // they wait next to the vehicle, a step behind the door
        o.wp = this.aside(u, a, b);
        if (say) toast(seat === 0 ? tr('🙋 Водитель уступил вам руль и подождёт', '🙋 The driver lets you take the wheel and will wait') : tr('🙋 Вам уступили место', '🙋 Somebody gave you the seat'), 2200);
      } else { if (o.back == null) o.back = seat; this.move(u, o, free); if (seat === 0) o.inst.arms = 0; }
    }
    return true;
  },
  // ---- getting out ----
  exit(force) {
    const u = Walk.ride; if (!u) return; const c = u.car, seat = Walk.seat, p = Walk.p;
    if (!force && Law.held() && !Law.let) return Law.deny();   // under arrest: the doors are locked (79_law.js)
    if (c.net != null && c.spd > 3) force = true;   // another player's vehicle on the move: out at once, it does not wait (81_net.js)
    if (this.tr) { if (!force) return; this.end(); if (!Walk.ride) return; }
    if (!force && c.kind === 'plane' && Plane.exit()) return;   // a plane of the timetable: only at the gate
    if (c.kind === 'plane' && c.air) { this.halt = 0; this.in = [0, 0]; return this.leave(u, seat, null); }   // out of one's own plane in the air: the player flies on
    if (!force && c.kind === 'lift' && !Lift.open(Walk.ride)) { Sfx.play('err'); return toast(tr('🚠 Сиди! Кресло само высадит тебя на верхней станции', '🚠 Stay seated! The chair sets you down at the top station by itself'), 2400); }
    if (!force && c.kind === 'coaster' && !Coaster.open(c)) { Sfx.play('err'); return toast(tr('🎢 Держись! Выйти можно на станции, когда поднимется рама', '🎢 Hold on! You can get off at the station once the lap bar goes up'), 2400); }
    if (!force && c.kind === 'train' && !Train.open(c)) { Sfx.play('err'); return toast(tr('🚃 Двери откроются на станции', '🚃 The doors open at the next station'), 2200); }
    if (!force && (c.mode === 'you' || c.mode === 'taxi') && c.kind !== 'dragon' && Math.abs(c.v) > 1.5) { this.halt = 1; return; }   // still rolling: it brakes first, then the door opens (see step and tick; a taxi pulls up, 79_taxi.js)
    this.halt = 0;
    if (c.own && c.units.length < 2 && !force && !Net.heir(c) && !this.park(c, true)) { Sfx.play('err'); return toast(tr('🅿️ Здесь не припарковаться, отъезжай чуть дальше', '🅿️ No room to park here, move on a little'), 2200); }
    // a free spot next to the door, the other side, ahead or behind; the roof as the last resort
    const [a, b] = this.seatAB(u, seat), hw = (u.veh.hw || u.wid / 2) + 1.2, s = Train.open(c) ? -Train.sd(u, Train.side(c, c.tr.r.st[c.tr.k])) : b < 0 ? -1 : 1; let done = false;   // out of a train onto its platform
    for (const [qa, qb] of [[a, s * hw], [a, -s * hw], [a + 3, s * hw], [a - 3, s * hw], [a - 3, -s * hw], [u.len / 2 + 1.5, 0], [-u.len / 2 - 1.5, 0]]) {
      const [x, z] = this.world(u, qa, qb), y = Ground.at(x, z, u.y + 1);
      if (y != null && Math.abs(y - u.y) < 5 && !Walk.hitTest(x, y, z) && !Occ.onCar(x, y, z)) { done = [x, y, z]; break; }   // (no other vehicle there either: 71_occ.js)
    }
    // the climb out: the door opens and the player steps to that spot; the rest happens when they stand there (see leave)
    this.in = [0, 0];
    if (done && !force) { this.tr = { k: 'out', u, seat, t: 0, T: u.veh.sway ? CAMEL_T : this.door(u, seat) < 0 ? .6 : .95, d: this.door(u, seat), at: done, dy: 0, dp: 0, s: 0 }; Sfx.play('door', Walk.p); return; }
    this.leave(u, seat, done || null);
  },
  // the water came up to the seats: the player is out at once, above the roof, and swims up (the vehicle goes on sinking to the bottom)
  drown(u) {
    this.halt = 0; this.in = [0, 0]; Sfx.play('door', Walk.p);
    toast(tr('🌊 Машина уходит под воду: выбирайся! Прыжок — всплыть', '🌊 The vehicle is going under: get out! Jump to swim up'), 4200);
    this.leave(u, Walk.seat, null, 1); Walk.p.vy = 6;
  },
  leave(u, seat, at, wet) {
    const c = u.car, p = Walk.p, [a, b] = this.seatAB(u, seat);
    Walk.ride = null; u.occ[seat] = null; this.yaw0 = null; this.in = [0, 0]; this.sit = 0; c.nos = false; Walk.refreshActs();
    if (c.arm) Arm.stow(c);   // the arm folds and lets go of what it holds (79_arm.js)
    const gave = !wet && Net.give(c);   // other players still aboard: the vehicle goes on living on the device of one of them (81_net.js)
    if (c.own && !wet && !gave && c.units.length < 2) this.park(c);   // (with something on its hitch it stays a vehicle: 78_hitch.js)
    if (at && !Occ.onCar(at[0], at[1], at[2]) && !Walk.hitTest(at[0], at[1], at[2])) { p.x = at[0]; p.y = at[1]; p.z = at[2]; }   // (a vehicle that came by while the door opened: the nearest free floor instead)
    else {
      const [x, z] = this.world(u, a, b); p.x = x; p.z = z; p.y = u.y + u.ht + .5;
      if (Veh.has(c, 'fly')) p.fly = true;   // off a dragon in the air: the player flies on
      else { const q = Occ.stand(x, u.y + 1, z, 12, p); if (q) { p.x = q[0]; p.y = q[1]; p.z = q[2]; } }   // onto the nearest free floor beside the door: never into a wall, another car or the vehicle itself (71_occ.js); none near (a boat in the middle of a lake): into the water beside it
    }
    if (c.kind === 'dragon') { c.mode = 'pet'; c.pet = 'come'; c.petT = 50; c.spot = null; c.bank = 0; Walk.syncButtons(); }
    if (c.fa) {   // somebody else's dragon: back to its own life right here; a settled one now lives around this place
      const f = c.fa, i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1);
      f.x = c.x; f.y = c.y; f.z = c.z; f.yaw = c.yaw; f.go = false; f.wait = 2; f.tx = c.x; f.ty = c.y; f.tz = c.z; if (f.own) { f.hx = c.x; f.hy = Ground.under(c.x, c.z, c.y); f.hz = c.z; }
      if (Fauna.list.indexOf(f) < 0) Fauna.list.push(f); Save.touch();
    }
    p.vy = 0; if (!at) Sfx.play('door', Walk.p); if (Walk.me) Walk.me.inst.legs = 0;
    if (gave) { this.label = ''; this.nearT = 0; return; }   // (its people are theirs now)
    // everybody takes their own seat again; the driver drives back to the lane and goes on
    if (u.out) { for (const o of u.out) { u.crew.push(o); o.wp = null; } u.out = null; }
    for (const o of u.crew) if (o.back != null && !u.occ[o.back]) { this.move(u, o, o.back); o.back = null; if (o.seat === 0) o.inst.arms = 4; }
    if (c.mode === 'you') { c.mode = c.fk && c.units[0].occ[0] ? 'farm' : c.units[0].occ[0] ? 'back' : 'park'; c.stuck = 0; c.rev = 0; if (c.fg) c.fg.re = 1; }   // a machine of the farming year: its driver takes it back to its field (79_farm.js)
    this.label = ''; this.nearT = 0;
  },
  // a vehicle standing as furniture becomes a vehicle of the street while the player drives it…
  adopt(i) {
    const d = i.d, yaw = -(i.r * 2 + (i.h ? 1 : 0)) * Math.PI / 4, u = this.own(i.id, i.slots, i.x + d[0] / 2, i.y + (i.vo || 0) / 4, i.z + d[2] / 2, yaw, i.vo || 0); if (!u) return null;
    if (i.on) u.inst.on = u.inst.use = i.on;   // its state goes along (a boat trailer whose boat is on the water: 79_slip.js)
    Walk.w.removeInst(i); Save.touch(); return u;
  },
  // (also the way such a vehicle comes back after a reload in the middle of a drive, see Town.revive)
  own(id, slots, x, y, z, yaw, vo) {
    const u = Town.unit(id, slots, x, z, yaw); if (!u) return null;
    Object.assign(u, { y, units: [u], car: u, kind: id, edge: false, vmax: 30, v: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, mode: 'park', own: { vo }, tilt: 0 });
    return Spawn.place(u, 'must');   // one's own vehicle never vanishes: in a wall after a reload it stands at the nearest free place (71_occ.js)
  },
  // an animal the player gets on: while ridden it is a vehicle of the street (the same model and colours), and the animal itself waits aside…
  mount(b) {
    if (b.it.id === 'dragon') return this.saddle(b);   // a dragon is a vehicle of its own kind (see fly)
    const u = this.own(b.it.id, b.inst.slots, b.x, b.y, b.z, b.yaw, b.own ? 1 : 0); if (!u) return null;
    u.beast = b; const i = Fauna.list.indexOf(b); if (i >= 0) Fauna.list.splice(i, 1); Sfx.animal(b.it.id, b); return u;
  },
  // …and goes on with its life where the player leaves it (after a reload in the saddle the animal is made anew; own.vo keeps "from the catalog")
  release(c) {
    const y = Spawn.life(c.it, c.x, c.z, { y: c.y, body: 0 }), b = c.beast || Fauna.make(c.it, c.x, c.y, c.z, c.yaw, c.inst.slots, c.own.vo);   // (the floor under the saddle; the place is its own already: 71_spawn.js)
    Object.assign(b, { x: c.x, y: y == null ? c.y : y, z: c.z, yaw: c.yaw, go: false, wait: 2.5, stuck: 0 }); b.tx = b.x; b.ty = b.y; b.tz = b.z;
    if (b.own) { b.hx = b.x; b.hy = b.y; b.hz = b.z; }   // a settled one now lives around the new spot
    if (Fauna.list.indexOf(b) < 0) Fauna.list.push(b);
    Town.cars.splice(Town.cars.indexOf(c), 1); Save.touch();
  },
  // …and furniture again where it is left (turned to the nearest 45°)
  park(c, dry) {
    if (c.beast || this.steed(c)) { if (!dry) this.release(c); return true; }
    if (Dent.dented(c)) { c.mode = 'park'; c.v = 0; return true; }   // a dented one stays a vehicle where it is left (furniture has no dents) until a repair shop beats them out
    const w = Walk.w, it = c.it, n = ((Math.round(-c.yaw / (Math.PI / 4)) % 8) + 8) % 8, r = n >> 1, h = n & 1, d = instDims(it, r, h);
    for (const dy of [0, 1, 2]) for (const [ox, oz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = Math.round(c.x - d[0] / 2) + ox, y = Math.round(c.y) + dy, z = Math.round(c.z - d[2] / 2) + oz;
      if (w.canPlace(it, x, y, z, r, 0, h)) { if (dry) return true; const ni = makeInst(it, x, y, z, r, c.inst.slots, c.own.vo, h); if (c.inst.on) ni.on = ni.use = c.inst.on; w.addInst(ni); Town.cars.splice(Town.cars.indexOf(c), 1); Save.touch(); return true; }
    }
    return false;
  },
  // the height, the tilt and the roll of the body of c at another pose (x, z, yaw) as its wheels would hold it there: the ground under each
  // wheel (Susp.wheel, from the plane of the body now carried on), the middle of each axle for the height and the tilt, the fall across the
  // axles for the roll. A look ahead with the body as it stands now (its height, its tilt) took the ground a bus is about to drive onto for
  // a wall or a drop wherever the slope changes under it: at the foot and at the top of a flight of steps or of a ramp the nose of a long
  // body ran into the ground or stood over air. Across as well: on a field that twists, the ground under the sides of a wide machine is a
  // cell or two higher or lower a few cells on, and with the roll of now one end of a header was in the ground there (a combine stopped
  // before nothing on its own field and went round it). [y, tilt, bank] (one array, for the caller to read at once); as now where a wheel
  // finds no ground
  poise(c, x, z, yaw) {
    const o = this._po || (this._po = [0, 0, 0]), g = this._pg || (this._pg = [0, 0, 0, 0]); o[0] = c.y; o[1] = c.tilt || 0; o[2] = c.bank || 0;
    if (typeof Susp === 'undefined' || !c.it || !c.it.model) return o;
    const S = Susp.geo(c), af = S.A[0], ar = S.A[2]; if (af - ar < .5) return o;
    const t = Math.tan(o[1]), r = S.lean ? 0 : Math.tan(clamp(o[2], -1.2, 1.2)), fx = Math.sin(yaw), fz = Math.cos(yaw), al = (x - c.x) * Math.sin(c.yaw) + (z - c.z) * Math.cos(c.yaw);
    for (let i = 0; i < 4; i++) {
      const a = S.A[i], b = S.B[i]; if (S.lean && (i & 1)) { g[i] = g[i - 1]; continue; }
      const h = Susp.wheel(x + fx * a + fz * b, z + fz * a - fx * b, fx, fz, c.y - t * (a + al) + r * b + 1, S.fp); if (h == null) return o;
      g[i] = h;
    }
    const yf = (g[0] + g[1]) / 2, yr = (g[2] + g[3]) / 2, bw = (S.B[1] - S.B[0] + S.B[3] - S.B[2]) / 2;
    o[0] = yr + (yf - yr) * -ar / (af - ar); o[1] = Math.atan((yr - yf) / (af - ar));
    if (!S.lean && !(c.tp > 0) && bw > .5) o[2] = Math.atan((g[1] - g[0] + g[3] - g[2]) / 2 / bw);
    return o;
  },
  // f() with the body of c put at a pose as its wheels would hold it there (poise)
  poised(c, x, z, yaw, f) { const y0 = c.y, t0 = c.tilt, b0 = c.bank, q = this.poise(c, x, z, yaw); c.y = q[0]; c.tilt = q[1]; c.bank = q[2]; try { return f(); } finally { c.y = y0; c.tilt = t0; c.bank = b0; } },
  // ---- is there room for the vehicle at this pose ----
  // World: under a grid of points of every unit the ground is near the wheels and the space above it is empty. Other vehicles: rectangles.
  // Living things: nobody gets run over. Whatever already overlaps at the current pose does not count, so nothing ever gets stuck for good.
  // dn: how far the ground may fall away below the body (default tol; a vehicle at speed goes over an edge and flies: glide)
  worldFree(c, x, z, yaw, tol, dn) {
    const w = Walk.w, s = Math.sin(yaw), cs = Math.cos(yaw), slope = Math.tan(c.tilt || 0);
    for (const u of c.units) {
      // points one cell apart along the outline (a thin post must not slip between them) and a sparse row down the middle
      const [ux, uz, uy, us, uc, sl] = this.upose(c, u, x, z, yaw), [hl, hw, sh, T] = this.shape(c, u), na = Math.max(1, Math.ceil(hl)), nb = Math.max(1, Math.ceil(hw)), top = Math.min(8, Math.ceil(u.ht)), rb = this.rollK(c, u);
      if (T && this.tool(u, T, ux, uz, uy, us, uc, sl, rb, 0) < 0) return false;
      for (let i = -na; i <= na; i++) for (let j = -nb; j <= nb; j++) {
        if (i > -na && i < na && j > -nb && j < nb && (j || i % 3)) continue;
        const a = sh + hl * i / na, b = hw * j / nb, px = ux + us * a + uc * b, pz = uz + uc * a - us * b, gy = uy - sl * a + rb * b, g = Ground.at(px, pz, gy);
        // a kerb is fine, a fence or a wall is not; on a slope the ground is expected to follow the tilt of the vehicle
        const e = g == null ? 0 : g - gy; if (g == null || e > tol || -e > (dn == null ? tol : dn)) return false;
        const X = Math.floor(px), Z = Math.floor(pz), id = w.get(X, g, Z); if (id && w.transp[id] === 2) return false;   // water
        // the ground found far below is a drop only if nothing stands between it and the body (Ground.at looks down from a little over
        // the wheels: the face of a step a cell too high for them reads as a pit under it)
        if (-e > tol && !Ground.clear(w, X, Z, g, Math.floor(gy) + DRIVE_STEP + 1)) return false;
        for (let k = 2; k < top; k += 2) if (w.solid(X, g + k, Z)) return false;
      }
    }
    return true;
  },
  // the brink: would a vehicle on wheels at (x, z, yaw) stand with a wheel in the water or over an edge (the ground fallen away more than a
  // metre under a corner or an end of its body)? Only where the land is made (elsewhere nothing is known). The drivers of the game never
  // roll into either (Pilot.drive, Pilot.safe, Pilot.manIn feel along the way they take to stop)
  brink(c, x, z, yaw) {
    const w = Walk.w; if (!w || !this.wheels(c)) return false;
    for (const u of c.units) {
      const [ux, uz, uy, us, uc, sl] = this.upose(c, u, x, z, yaw), hl = Math.max(.3, u.len / 2 - .5), hw = Math.max(.2, u.wid / 2 - .5);
      for (const [a, b] of [[hl, -hw], [hl, hw], [-hl, -hw], [-hl, hw], [hl, 0], [-hl, 0]]) {
        const px = ux + us * a + uc * b, pz = uz + uc * a - us * b; if (!Town.loaded(px, pz)) continue;
        const gy = uy - sl * a, X = Math.floor(px), Z = Math.floor(pz);
        if (w.solid(X, Math.floor(gy) + 2, Z)) continue;   // a wall there (or a bank higher than a kerb): the physics' business, not a drop
        const g = Ground.cell(w, X, Z, Math.floor(gy) + 3, Math.floor(gy) - 4);
        if (g < 0) return true;
        const id = w.get(X, g, Z); if (id && w.transp[id] === 2) return true;
      }
    }
    return false;
  },
  // a vehicle that rolls on wheels (not a boat, a ship, a flier, a train on its rails or an animal that swims)
  wheels(c) { const b = Veh.body(c) || Veh.body(c.units[0]); return !(c.boat || this.steed(c)) && (b == null || b === 'wheels' || b === 'board'); },
  // where unit u of vehicle c would be with c at (x, z, yaw): along the line of the vehicle; one on a hitch (78_hitch.js) moved with it as it
  // hangs now. [x, z, the height of its middle, sin and cos of its heading, the slope along it]
  // how much higher the body is a cell to the right: the roll of a vehicle on its springs on a side slope (Susp, u.bank; a two-wheeler's
  // lean is no roll of its outline). A wide machine across a hillside follows the hill under each side, as its wheels do
  // the body of unit u as worldFree and buried look at it: [half its length, half its width, how far its middle is behind the middle of the
  // unit, the tool]. A machine with a tool at its front or back (veh.tl: [the length of the tool, the width of the body beside it, how high
  // its far edge may be lifted, the pin it is lifted about in cells from the middle, -1 for a tool at the back]: the header of a combine,
  // the plough or the mower behind a tractor) has a body that ends where the tool begins: the tool is looked at by tool()
  _sh: [0, 0, 0, null],
  shape(c, u) {
    const T = u === c && u.veh && u.veh.tl, o = this._sh;
    if (T) { o[0] = (u.len - T[0]) / 2 - .3; o[1] = Math.max(.2, Math.min(u.wid, T[1]) / 2 - .3); o[2] = -T[0] / 2 * (T[4] || 1); o[3] = T; }
    else { o[0] = u.len / 2 - .3; o[1] = Math.max(.2, u.wid / 2 - .3); o[2] = 0; o[3] = null; }
    return o;
  },
  // the tool in front floats over the soil on its lift, as the header of a combine follows the field: a hump under it lifts it about its pin
  // (as far as T[2] cells at its front edge, less nearer the pin); a hump higher than that, a wall, a fence, a trunk or water stops the
  // machine as its body would. Points along its outline and across its middle; returns how far it is lifted (the rise per cell ahead of the
  // pin) or -1 where it cannot be. soft: leaves, glass and cloth do not count (as in buried)
  tool(u, T, ux, uz, uy, us, uc, sl, rb, soft) {
    const w = Walk.w, a0 = u.len / 2 - T[0], a1 = u.len / 2 - .3, hw = u.wid / 2 - .3, na = Math.max(2, Math.ceil(a1 - a0)), nb = Math.max(1, Math.ceil(hw)), kx = T[2] / (a1 - T[3]), sg = T[4] || 1;
    let k = 0;
    for (let i = 0; i <= na; i++) for (let j = -nb; j <= nb; j++) {
      if (i && i < na && i !== na >> 1 && j > -nb && j < nb) continue;
      const pa = a0 + (a1 - a0) * i / na, a = sg * pa, b = hw * j / nb, X = Math.floor(ux + us * a + uc * b), Z = Math.floor(uz + uc * a - us * b), gy = uy - sl * a + rb * b, y0 = Math.floor(gy), d = pa - T[3], ym = Math.floor(gy + 1 + kx * d);
      // the top of the soil under it, as high as it may be lifted there (it may also hang over a ditch)
      let h = y0 - 6;
      for (let Y = ym + 1; Y >= y0 - 6; Y--) { const id = w.get(X, Y, Z); if (id && w.transp[id] === 2) return -1; if (w.solid(X, Y, Z)) { h = Y + 1; break; } }
      if (h > ym + 1) return -1;
      const y1 = Math.max(h, y0); if (!Ground.clear(w, X, Z, y1, y1 + 5, soft ? 2 : 0)) return -1;
      if (h - 1 > gy) k = Math.max(k, (h - 1 - gy) / d);
    }
    return Math.min(k, kx);
  },
  // the tool in front of a machine follows the field under it (inst.hd: the angle it is lifted by about its pin, the header of a combine and
  // its reel, build/items/96_town.mjs); up: carried high (a machine going from field to field)
  lift(c, dt, up) {
    const T = c.veh && c.veh.tl; if (!T || T[4] || !c.inst || !Walk.w) return;   // (a tool at the back rides on its hitch: 79_till.js)
    const [ux, uz, uy, us, uc, sl] = this.upose(c, c, c.x, c.z, c.yaw), kx = T[2] / (c.len / 2 - .3 - T[3]);
    let k = up ? kx : this.tool(c, T, ux, uz, uy, us, uc, sl, this.rollK(c, c), 1); if (k < 0) k = kx;
    const t = Math.atan(k), h = c.inst.hd || 0; c.inst.hd = dt ? h + (t - h) * Math.min(1, dt * (t > h ? 12 : 4)) : t;   // up fast over a hump, down gently
  },
  rollK(c, u) { return u === c && !(c.veh && c.veh.lean) ? Math.tan(clamp(c.bank || 0, -1.2, 1.2)) : 0; },
  upose(c, u, x, z, yaw) {
    if (u.hk) return [u.x + x - c.x, u.z + z - c.z, u.y, Math.sin(u.yaw), Math.cos(u.yaw), Math.tan(u.tilt || 0)];
    const s = Math.sin(yaw), cs = Math.cos(yaw), sl = Math.tan(c.tilt || 0); return [x + s * u.off, z + cs * u.off, c.y - sl * u.off, s, cs, sl];
  },
  inside(u, ux, uz, yaw, x, z, pad) { const s = Math.sin(yaw), c = Math.cos(yaw), dx = x - ux, dz = z - uz; return Math.abs(dx * s + dz * c) < u.len / 2 + pad && Math.abs(dx * c - dz * s) < u.wid / 2 + pad; },
  // do two units overlap: the outline points of each inside the rectangle of the other. Asked for every pair of bodies along every line a
  // driver looks down, so it makes nothing (no array, no closure) and takes the sine of each body once ("A pair is culled before it is measured")
  rects(u, ux, uz, yaw, o) {
    const s = Math.sin(yaw), c = Math.cos(yaw), os = Math.sin(o.yaw), oc = Math.cos(o.yaw), hl = u.len / 2, hw = u.wid / 2, ol = o.len / 2, ow = o.wid / 2;
    const na = Math.max(1, Math.ceil(hl / 1.5)), nb = Math.max(1, Math.ceil(o.len / 3));
    for (let i = -na; i <= na; i++) for (let j = -1; j <= 1; j += 2) { const a = hl * i / na, b = hw * j, dx = ux + s * a + c * b - o.x, dz = uz + c * a - s * b - o.z; if (Math.abs(dx * os + dz * oc) < ol && Math.abs(dx * oc - dz * os) < ow) return true; }
    for (let i = -nb; i <= nb; i++) for (let j = -1; j <= 1; j += 2) { const a = ol * i / nb, b = ow * j, dx = o.x + os * a + oc * b - ux, dz = o.z + oc * a - os * b - uz; if (Math.abs(dx * s + dz * c) < hl && Math.abs(dx * c - dz * s) < hw) return true; }
    return false;
  },
  free(c, x, z, yaw) {
    this.who = null;
    const tol = 1.4 + Math.hypot(x - c.x, z - c.z) * .2;   // looking further ahead, the ground may rise or fall more
    if ((!c.ghost || Occ.ready(c)) && !this.poised(c, x, z, yaw, () => this.worldFree(c, x, z, yaw, tol)) && this.worldFree(c, c.x, c.z, c.yaw, 1.4)) return false;   // (a ghost too where its land is loaded: no driver passes through blocks, Occ.keep)
    const s = Math.sin(yaw), cs = Math.cos(yaw), s0 = Math.sin(c.yaw), c0 = Math.cos(c.yaw);
    for (const u of c.units) {
      const h = u.hk, ux = h ? u.x + x - c.x : x + s * u.off, uz = h ? u.z + z - c.z : z + cs * u.off, vx = h ? u.x : c.x + s0 * u.off, vz = h ? u.z : c.z + c0 * u.off, uy = h ? u.yaw : yaw, vy = h ? u.yaw : c.yaw;
      for (const k of Town.cars) if (k !== c) for (const o of k.units) {
        if (Math.hypot(o.x - ux, o.z - uz) > (o.len + u.len) / 2 + 1 || Math.abs(o.y - c.y) > 8) continue;
        if (this.rects(u, ux, uz, uy, o) && (!this.rects(u, vx, vz, vy, o) || Math.hypot(o.x - ux, o.z - uz) < Math.hypot(o.x - vx, o.z - vz) - .02)) return false;   // (touching already: only away from it, never deeper in)
      }
      for (const list of [Town.ppl, Life.dogs, Fauna.list, Folk.list]) for (const q of list) {
        if (q.hide || q.alt > 0 || Math.abs(q.y - c.y) > 6 || Math.abs(q.x - ux) > u.len || Math.abs(q.z - uz) > u.len) continue;
        if (this.inside(u, ux, uz, uy, q.x, q.z, 1.1) && !this.inside(u, vx, vz, vy, q.x, q.z, 1.1)) { this.who = q; return false; }
      }
    }
    return true;
  },
  // is the body of the vehicle at a pose in the blocks: anything solid more than a cell above the step its wheels may climb (a rounding of
  // the height and the tilt is not a reason), along its outline and down its middle
  // soft: leaves, glass and cloth do not count (a crown over the roof of a bus is no reason to lift it out)
  buried(c, x, z, yaw, soft) { return !!Occ.solid(c, x, z, yaw, { soft, slack: DRIVE_STEP + 1 }); },   // (one test for every body: 71_occ.js)
  // a vehicle in the blocks on uneven ground (put down level on a hillside, a long one with its nose in the slope): first onto its four
  // wheels as the ground under them lies, pitched and rolled with it; true if that pose is out of the blocks
  settle(c) {
    if (c.ghost || !c.it || !Walk.w) return false;
    const S = Susp.geo(c), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), h = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) { const a = S.A[i], b = S.B[i], g = Ground.drop(c.x + fx * a + fz * b, c.z + fz * a - fx * b, c.y + 4, 72); if (g == null || g < c.y - 12) return false; h[i] = g; }
    const t = S.A[0] - S.A[2] > .5 ? ((h[2] + h[3]) - (h[0] + h[1])) / 2 / (S.A[0] - S.A[2]) : 0, r = S.lean || S.B[1] - S.B[0] < .5 ? 0 : ((h[1] + h[3]) - (h[0] + h[2])) / 2 / ((S.B[1] - S.B[0] + S.B[3] - S.B[2]) / 2);
    let y = 0; for (let i = 0; i < 4; i++) y += h[i] + t * S.A[i] - r * S.B[i]; y /= 4;
    const o = [c.y, c.tilt, c.bank]; c.y = y; c.tilt = clamp(Math.atan(t), -.6, .6); if (!S.lean) c.bank = clamp(Math.atan(r), -.6, .6);
    if (!this.buried(c, c.x, c.z, c.yaw, 1)) { c.vy = 0; c.tw = c.bw = 0; c.sg = null; c.air = 0; return true; }
    c.y = o[0]; c.tilt = o[1]; c.bank = o[2]; return false;
  },
  // out of the blocks: straight up to the first height where the body is free (onto the hill it got into), at most to the top of the world
  unstick(c) {
    if (this.settle(c)) return true;
    const y0 = c.y; c.tilt = 0; if (!c.veh.lean) c.bank = 0; c.tw = c.bw = 0; c.sg = null;
    for (let k = 1; y0 + k < LSY; k++) { c.y = Math.floor(y0) + k; if (!this.buried(c, c.x, c.z, c.yaw, 1)) { c.vy = 0; return true; } }
    c.y = y0; return false;
  },
  // ---- forgiving driving (the player at the wheel) ----
  // Nothing stops the player's vehicle dead. Against houses, fences and trees it slides (or, at speed, breaks through: Crash.hit): it keeps the part of its motion that runs along
  // the obstacle and turns its nose that way. Vehicles, people and animals do not block it at all: they are shoved aside (shove).
  glide(c, ny, d, dt, b) {
    // never inside the blocks: a body that is in them (a block put there, a step it was eased onto) is lifted out first. A vehicle that does
    // not stand well (uneven ground, an edge) may still move, but only to where its body is not in the blocks either: a wall or a hill is
    // never passed through, it is hit (Crash.hit) and broken or not by the energy of the blow
    // (the driver of the traffic looks a few times a second: a block put on a car that drives on is rare, and the look is not cheap)
    if (!c.ghost && (c.mode === 'you' || (c.buT = (c.buT || 0) - dt) <= 0) && this.buried(c, c.x, c.z, c.yaw, 1)) this.unstick(c); if (c.buT <= 0) c.buT = .25;
    // stuck: the body does not stand well where it is already (worked out only when the way ahead is not free). (worldFree looks at the
    // space above the ground under each point; the body of a vehicle half way up a kerb stands higher than that ground, so a lintel or an
    // eave just above it is checked on the body itself: buried)
    // in the air only the body counts (it flies over whatever is under it, into whatever is in front of it); on the ground an edge is no
    // wall either, at any speed: the wheels roll off it, the springs let the nose drop and the vehicle falls (Susp). (The drivers of the
    // game look ahead and brake for an edge themselves: Drive.free)
    const tol = DRIVE_STEP + .6, air = c.air > .05, dn = 80; let stuck = null;
    const ok = (x, z, yaw) => c.ghost && !Occ.ready(c) || (air || this.worldFree(c, x, z, yaw, tol, dn)) && !this.buried(c, x, z, yaw, 1) || !air && (stuck == null ? (stuck = !this.worldFree(c, c.x, c.z, c.yaw, tol)) : stuck) && !this.buried(c, x, z, yaw);
    const fx = Math.sin(ny + (b || 0)), fz = Math.cos(ny + (b || 0));   // b: the middle of a car in a turn moves a little off its heading (Kin.drive)
    if (d && !c.ghost) Crash.crush(c, c.x + fx * d, c.z + fz * d, ny, d < 0 ? -1 : 1);   // a stick or a stump at the bumper: the wheels crush it (78_crash.js)
    if (ok(c.x + fx * d, c.z + fz * d, ny)) { c.yaw = ny; c.x += fx * d; c.z += fz * d; c.scrape = 0; return; }
    if (!d) return;
    // in blocks where it stands: the blocks came to it (an undo put the ground back, something was built round it) between two looks of
    // its driver. It is put out of them; it does not break its way out (a crash nobody drove into)
    if (!c.ghost && c.mode !== 'you' && this.buried(c, c.x, c.z, c.yaw, 1)) { this.unstick(c); c.buT = .25; return; }
    // fast and heavy enough: straight through it (78_crash.js)
    const h = c.ghost ? 0 : Crash.hit(c, c.x + fx * d, c.z + fz * d, ny);
    if (h === 1 && ok(c.x + fx * d, c.z + fz * d, ny)) { c.yaw = ny; c.x += fx * d; c.z += fz * d; c.scrape = 0; return; }
    if (h === 2) return;   // a dent: it bounced back off the wall
    // along the wall: first the same heading with one axis taken away, then a little turned away from the obstacle
    const sg = d < 0 ? Math.PI : 0, tries = [[fx * d, 0], [0, fz * d]]; for (const a of [.25, -.25, .6, -.6, 1, -1]) tries.push([Math.sin(ny + a) * d * Math.cos(a), Math.cos(ny + a) * d * Math.cos(a)]);
    tries.sort((p, q) => (q[0] * fx + q[1] * fz) * Math.sign(d) - (p[0] * fx + p[1] * fz) * Math.sign(d));   // the one that keeps most of the way first
    const ad = Math.max(Math.abs(d), 3 * dt); tries.push([fz * ad, -fx * ad], [-fz * ad, fx * ad]);   // a post right in front: step around it sideways
    for (const [ex, ez] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if ((ex * fx + ez * fz) * Math.sign(d) > -.8) tries.push([ex * ad, ez * ad, 1]);   // wedged between two things: any way out but straight back
    for (const [mx, mz, esc] of tries) {
      if (Math.hypot(mx, mz) < Math.abs(d) * .08) continue;
      const side = esc || Math.abs(mx * fx + mz * fz) < 1e-6;
      // a sidestep only gets around something narrow (a post, a corner): along a wall there is nothing to gain, so the vehicle just stops
      if (side) { const l = Math.hypot(mx, mz), ux = mx / l, uz = mz / l, g = Math.sign(d) * 2.5; if (![1.5, 3, 5].some(k => ok(c.x + ux * k + fx * g, c.z + uz * k + fz * g, c.yaw))) continue; }
      const want = side ? c.yaw : Math.atan2(mx, mz) + sg, yaw = c.yaw + clamp(_wrap(want - c.yaw), -2.4 * dt, 2.4 * dt);
      if (ok(c.x + mx, c.z + mz, yaw)) { c.x += mx; c.z += mz; c.yaw = yaw; }
      else if (ok(c.x + mx, c.z + mz, c.yaw)) { c.x += mx; c.z += mz; }
      else continue;
      c.v *= 1 - Math.min(.9, dt * (side || (mx * fx + mz * fz) / d < .3 ? 5 : .8));   // scraping costs a little speed, squeezing sideways a lot if ((c.scrape = (c.scrape || 0) + dt) > .5 && Math.abs(c.v) > 8) { c.scrape = 0; Sfx.play('step', c); }
      return;
    }
    if (ok(c.x, c.z, ny)) c.yaw = ny;   // head-on: it can still turn on the spot and back away
    c.v *= 1 - Math.min(1, dt * 6);
  },
  // everything the vehicle touches moves out of its way, sideways from its path and a little along with it. Traffic that was pushed off
  // its lane or route drives back by itself (pilot); people and animals jump aside and say what they think of it. Between two vehicles the
  // masses of their classes (Vcls) share the push: a 5 t monster truck moves a car aside almost twice as far and hardly slows down, a
  // car against a bus barely moves it and stops itself instead
  shove(c, dt, v0, ai) {
    const sp = Math.abs(c.v), s = Math.sin(c.yaw), cs = Math.cos(c.yaw), lat0 = Math.max(6, sp * .8) * dt, fwd0 = c.v * dt * .7, done = new Set(), mc = Vcls.get(c).m;
    for (const u of c.units) {
      for (const k of Town.cars) if (k !== c && !done.has(k) && k.mode !== 'call' && k.kind !== 'dragon') for (const o of k.units) {
        if (Math.hypot(o.x - u.x, o.z - u.z) > (o.len + u.len) / 2 + 1 || Math.abs(o.y - c.y) > 8 || !this.rects(u, u.x, u.z, u.yaw, o)) continue;
        if (!c.ghost && !k.ghost) Dent.meet(c, u, k, o);   // a blow: both bodies take a dent where they met (78_dent.js)
        const mk = Vcls.get(k).m, sh = Math.min(1.8, Math.max(.1, 2 * mc / (mc + mk))), lat = lat0 * sh, fwd = fwd0 * sh;   // equal masses: as before
        const side = (o.x - u.x) * cs - (o.z - u.z) * s >= 0 ? 1 : -1, dx = cs * side * lat + s * fwd, dz = -s * side * lat + cs * fwd;
        if (k.ghost || this.worldFree(k, k.x + dx, k.z + dz, k.yaw, 1.6) || !this.worldFree(k, k.x, k.z, k.yaw, 1.4)) { k.x += dx; k.z += dz; }   // (nothing is pushed into a wall)
        if (k.mode === 'lane' || k.mode === 'route') { k.mode = 'back'; k.stuck = 0; k.rev = 0; k.lost = 0; Net.touch(k); if (sp > 6 && !ai && this.cool <= 0) { this.cool = 2.5; Horn.toot(k); toast((TOWN_EMO[k.id] || '🚗') + tr(' Эй, полегче!', ' Hey, easy there!'), 1500); } }
        k.v *= 1 - Math.min(1, dt * 4); c.v *= 1 - Math.min(1, dt * 2 * mk / (mc + mk)); Town.place(k, 0); if (k.mineT) Net.touch(k); done.add(k); break;
      }
      for (const list of [Town.ppl, Life.dogs, Fauna.list, Folk.list]) for (const q of list) {
        if (q.hide || q.alt > 0 || Math.abs(q.y - c.y) > 6 || Math.abs(q.x - u.x) > u.len || Math.abs(q.z - u.z) > u.len || !this.inside(u, u.x, u.z, u.yaw, q.x, q.z, 1.2)) continue;
        const side = (q.x - u.x) * cs - (q.z - u.z) * s >= 0 ? 1 : -1; q.x += cs * side * lat0 * 1.4 + s * fwd0; q.z += -s * side * lat0 * 1.4 + cs * fwd0;
        if (Math.abs(v0) > 6 && !ai) this.startle(q);
      }
    }
  },
  // ---- the controls of the driver's seat (from Walk.update): mx, mz are the keys and the stick together, as on foot ----
  // The keys are the pedals and the wheel. The stick (Walk.joy) is a direction: the vehicle goes where it is pulled (73_aim.js). Not for
  // what flies (a dragon, a plane: they follow the gaze), and not with Drive.tank set (tests and scripts that drive by pedal numbers)
  input(mx, mz, dt) {
    const u = Walk.ride, c = u && (u.car || u), J = Walk.joy, jx = J[0], jy = -J[1], m = Math.hypot(jx, jy), A = this.aim;
    if (!c || this.tank || Walk.seat !== 0 || Veh.has(c, 'fly') || !(m >= AIM.dead)) { A.on = A.rev = 0; this.in[0] = mx; this.in[1] = mz; return; }
    const top = BigMap.scr();   // from above, north up: up on the stick is up on the screen (the yaw of π, see BigMap.steer)
    if (!A.on) { A.on = 1; A.R = Walk.p.yaw; A.py = c.yaw; }   // the 3D views: the frame of the camera as it looked now, kept in the world while held
    const H = A.H = Aim.head(top ? Math.PI : A.R, jx, jy), rate = dt > 0 ? _wrap(c.yaw - A.py) / dt : 0; A.py = c.yaw;
    const r = Aim.pedals(_wrap(H - c.yaw), m, c.v || 0, c.kind === 'boat' ? c.vmax || 12 : Vcls.get(c).top, rate, this.spins(c), A);
    this.in[0] = r[0]; this.in[1] = r[1];
  },
  // turns where it stands (a horse, a unicorn, a camel, a boat, a board or skates) rather than only while it rolls (everything on wheels)
  spins(c) { const u = c.units[0]; return c.kind === 'boat' || !!c.veh.glide || !!(u && this.steed(u) && !c.veh.off); },
  // ---- one step of a vehicle that is not just following its lane: driven by the player, driving back, or parked ----
  step(c, dt, p) {
    if (c.kind === 'dragon') return this.fly(c, dt, p);
    if (c.kind === 'plane') return Plane.fly(c, dt, p);   // one's own plane (77_plane.js)
    if (c.kind === 'boat') return Boat.step(c, dt, p);   // the rowing boat (77_ferry.js)
    if (c.veh.glide) return Glide.step(c, dt);   // a skateboard, roller skates (78_glide.js)
    if ((this.steed(c) || c.veh.off && c.units.length === 1) && (c.mode === 'you' || c.hq)) return this.horse(c, dt);   // (a quad bike goes the same way: veh.off)   // ridden by the player (or still in the air after them)
    let thr = 0, st = 0;
    if (c.mode === 'you') { st = this.in[0]; thr = this.in[1]; if (this.halt || c.arm && Arm.busy(c)) { if (!this.halt && (thr || st)) Arm.warn(); st = 0; thr = Math.abs(c.v) < .4 ? 0 : c.v > 0 ? -1 : 1; } }   // (the arm out: it stands, 79_arm.js)
    else if (c.mode === 'back') {
      [thr, st] = this.pilot(c, dt);
      // the driver brakes for what is ahead: as far as it takes to stop (the brakes of the class)
      // (pulling away too: a driver does not drive into a wall at a crawl either; boxed in, pilot backs up after a while)
      const sg = Math.abs(c.v) > .3 ? Math.sign(c.v) : Math.sign(thr), look = c.v * c.v / (2 * Vcls.get(c).brk) + 2, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      if (sg && !c.ghost && !c.um && !this.free(c, c.x + fx * sg * look, c.z + fz * sg * look, c.yaw)) thr = Math.abs(c.v) > .3 ? -sg : 0;   // (a manoeuvre keeps its own room: Pilot.manIn)
    }
    const top = Vcls.get(c).top, v0 = c.v, you = c.mode === 'you', rate = this.phys(c, thr, st, dt);
    // what the people inside think of it
    if (you) {
      const lat = Math.abs(rate * c.v), dv = Math.abs(c.v - v0) / Math.max(dt, .001);
      this.wild = Math.max(0, this.wild - .5 * dt) + dt * (Math.max(0, lat - 16) / 8 + (dv > 50 && Math.abs(v0) > 16 ? 2.5 : 0) + (c.bump > .45 && Math.abs(c.v) > 10 ? 3 : 0));
      this.fast = Math.abs(c.v) > top * .9 ? this.fast + dt : 0;
      if (dv > 50 && Math.abs(v0) > 20 && this.cool <= 0) Sfx.play('brake', c);
      if ((this.wild > 1 || this.fast > 4) && this.cool <= 0) this.scream(c);
      c.shake = Math.max(0, (c.shake || 0) - dt * 2.5);
      c.jy = c.shake > 0 ? Math.sin(Anim.t * 46) * .07 * c.shake : 0;
    } else c.jy = 0;
    Town.place(c, dt);
  },
  // ---- the physics of a vehicle on wheels: the same for the player and for every driver of the game (Pilot, 73_pilot.js) ----
  // In: the pedals (thr: -1 … 1, the brake and backing up below 0) and the steering (st: -1 … 1). The pedals of the class (pedal), the front
  // wheels and the turn about the rear axle (Kin.drive), the body against the blocks (glide: it slides along a wall or breaks through it by
  // ½·m·v², Crash.hit), against vehicles, people and animals (shove: they are pushed aside), and the wheels on the ground (both axles; off
  // an edge it falls). Returns the yaw rate; c.bump — how much the ground jolted it. The caller puts the units in place (Town.place).
  // The vehicle the player is in (at the wheel, or carried: a taxi, a bus) is the player's own body: its physics makes the land it runs
  // onto, as the player's feet do (Land.look, 32_land.js); every other vehicle finds a loaded column or nothing
  phys(c, thr, st, dt) {
    const w = Walk.w; if (!w || !(c.mode === 'you' || Walk.ride && Walk.ride.car === c)) return this.physIn(c, thr, st, dt);
    const sg = w.sg; w.sg = 1; try { return this.physIn(c, thr, st, dt); } finally { w.sg = sg; }
  },
  physIn(c, thr, st, dt) {
    const K = Vcls.get(c), v0 = c.v, you = c.mode === 'you', air = c.air > .05, sub = !c.ghost && this.wet(c.x, c.y + 1.5, c.z);
    // under water above the hubs the wheels grip nothing: the pedals and the wheel do nothing, the water holds it back
    if (sub) { thr = 0; st = 0; c.v *= Math.exp(-2.5 * dt); c.nq = 0; }
    // over on its side or its roof the wheels push on nothing: the body tumbles and slides as it will, the pedals and the wheel do nothing
    // (78_roll.js); in the air the wheels push on nothing either: no pull, no brakes, no turning (the front wheels still turn in the hands)
    if (c.rl) { thr = 0; st = 0; } else if (!air) this.pedal(c, K, thr, dt); else c.v -= c.v * Math.min(1, dt * .05);
    // a bicycle (73_kin.js): the steering turns the front wheels, the car turns about its rear axle by v·tan(δ)/wb, its middle drifts inwards by β
    let rate = c.rl ? 0 : Kin.drive(c, st, dt); if (air) rate = 0; const b = air ? 0 : c.kb, d = c.v * dt;
    this.turn(c, st, rate, dt); if (!c.rl && (!air || c.tp > 0)) this.tip(c, rate, dt);
    const n = c.rl ? 0 : Math.max(1, Math.ceil(Math.abs(d) / .8)); for (let i = 0; i < n; i++) this.glide(c, c.yaw + rate * dt / n, c.v * dt / n, dt / n, b);   // in steps shorter than a cell: a long frame does not jump a thin fence (tumbling, the body moves itself: Roll.step)
    if (you || Math.abs(c.v) > 1) this.shove(c, dt, v0, !you);
    c.dist += c.v * dt;
    if (!(c.rl && Roll.step(c, dt))) this.ride(c, rate, v0, dt);
    Ice.load(c, dt);   // the ice of a lake under the wheels takes the weight of the class, or gives way (79_ice.js)
    return rate;
  },
  // ---- the body on its wheels (78_susp.js): the springs follow the ground under the four wheels, the pedals and the turns tilt the body,
  // over a crest at speed it flies and lands on its springs; with nothing under any wheel (off a cliff, a broken floor, into the water) it
  // falls and lands on the first solid thing under it. c.bump — how hard the ground jolted it this frame (for the people inside) ----
  ride(c, rate, v0, dt) {
    if (!dt) return;
    c.bump = 0;
    const S = Susp.geo(c), G = c.sgN || (c.sgN = [0, 0, 0, 0]), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    // a vehicle at rest sleeps on its springs and looks at the ground under it a few times a second (a block taken from under it wakes it)
    const still = Math.abs(c.v) < .05 && !c.air && Math.abs(c.vy || 0) + Math.abs(c.tw || 0) + Math.abs(c.bw || 0) < .03 && c.sg;
    c.rest = still ? (c.rest || 0) + dt : 0;
    if (c.rest > .6) { if ((c.slT = (c.slT || 0) - dt) > 0) return; c.slT = .3; }
    // moved further than it drives in a frame (put somewhere else): the ground under it gives it no speed
    if (c.sg && (c.sgx == null || Math.hypot(c.x - c.sgx, c.z - c.sgz) > Math.abs(c.v) * dt * 2 + 1.5)) c.sg = null;
    c.sgx = c.x; c.sgz = c.z;
    if (!Susp.sample(c, S, G)) {
      // nothing under any wheel: it falls with gravity, slowly in water, and lands on the first solid thing under it
      c.sg = null; c.air = (c.air || 0) + dt; if (c.ghost) return;
      c.vy = Drop.v(c.vy, dt);
      if (this.wet(c.x, c.y + .5, c.z)) {   // in water it sinks slowly, nose first (the engine is the heavy end), and the air comes out of it in bubbles
        c.vy = Math.max(c.vy, -2.5); c.tilt = (c.tilt || 0) + (.32 - (c.tilt || 0)) * Math.min(1, dt * 1.2); c.tw = 0;
        if (Math.random() < dt * 10) { const top = this.horseSurf(c.x, c.z, c.y); if (top != null) Splash.bubbles(c.x, c.y + 2, c.z, top, 2, 1.5); }
      }
      const y1 = c.y + c.vy * dt, hl = c.len * .35; let g = null;
      for (let k = -1; k <= 1; k++) { const q = Ground.drop(c.x + fx * hl * k, c.z + fz * hl * k, c.y + 1, 72); if (q != null && q <= c.y + 1 && (g == null || q > g)) g = q; }
      if (g != null && g >= y1) { if (c.vy < -25) { c.shake = 1; Sfx.play('step', c); } c.y = g; c.vy = 0; c.air = 0; } else c.y = y1;
      return;
    }
    const y0 = c.y, t0 = c.tilt || 0, b0 = c.bank || 0, vy0 = c.vy || 0, air0 = c.air || 0, ax = clamp((c.v - v0) / dt, -120, 120);
    const hit = Susp.step(c, S, G, c.air > .05 ? 0 : ax, rate * c.v, dt);
    // landing: the springs take it (the harder, the louder), the people inside feel it
    if (air0 > .15 && !c.air) { const k = -vy0; if (k > 10) { c.shake = Math.min(1, k / 45); Sfx.play('step', c); } c.bump = Math.max(c.bump, k / 30); }
    c.bump = Math.max(c.bump, hit / 25);
    // a wheel on a kerb under a lintel, a nose dipping at a low wall, a jump under a bridge: the body does not move into them
    if (!c.ghost && (Math.abs(c.y - y0) > 1e-4 || Math.abs(c.tilt - t0) > 1e-5 || Math.abs((c.bank || 0) - b0) > 1e-5) && this.buried(c, c.x, c.z, c.yaw, 1)) {
      const y1 = c.y, t1 = c.tilt, b1 = c.bank; c.y = y0; c.tilt = t0; if (!S.lean) c.bank = b0;
      if (this.buried(c, c.x, c.z, c.yaw, 1)) { c.y = y1; c.tilt = t1; if (!S.lean) c.bank = b1; } else { c.vy = Math.min(0, c.vy); c.tw = 0; c.bw = 0; }
    }
    if (c.veh.tl) this.lift(c, dt, c.mode === 'farm' && !c.fon);
  },
  // the pedals: the pull of the class fades towards its top speed (as if through the gears), the brakes of the class, a slow roll when let go
  // Nitro (K.nos, the fast classes): while 🔥 is held with the throttle down, more pull and a higher top, and flames from the exhaust; the charge
  // (c.nq, 0..1) burns down in K.nos[2] seconds and comes back in K.nos[3]. Let go, the car rolls back down to its own top on the drag
  pedal(c, K, thr, dt) {
    c.ped = thr;   // (the brake lights and the reversing lamps, 79_lamps.js)
    const N = K.nos, k = Walk.keys, on = !!(N && c.mode === 'you' && Walk.ride && Walk.ride.car === c && Walk.seat === 0 && (k.nitro || k.Space) && thr > .05 && c.v > 1 && c.nq > .02);
    if (N) { c.nq = c.nq == null ? 1 : clamp(c.nq + (on ? -dt / N[2] : dt / N[3]), 0, 1); if (on && !c.nos) Sfx.play('swish', c); c.nos = on; this.nosBar(c); }
    const top = K.top * (on ? N[1] : 1), f = 1 - .5 * Math.min(1, Math.abs(c.v) / top) ** 2, acc = K.acc * (on ? 1 + N[0] : 1);
    // a kick scooter is pushed with a foot, push after push (Kick, 78_glide.js): the leg adds kd in this step, the wheels lose a little all the time
    const kp = KICK_VEH[c.id], kd = kp ? Kick.step(c.kk || (c.kk = Kick.make()), kp, c.v, Math.max(0, thr), dt) : 0; if (kp) c.kq = 1;
    if (c.v > top) c.v = Math.max(top, c.v - (thr < -.05 ? K.brk : 14) * dt);   // above the top (after the nitro): the drag takes it back gently
    else {   // the brake pedal pressed as far as the stick is pulled (a key: all the way); it stops the car, it does not pull it the other way in the same moment
      if (thr > .05) c.v = c.v < 0 ? Math.min(0, c.v + K.brk * Math.min(1, thr) * dt) : kp ? Math.max(0, c.v + kd - 1.2 * dt) : c.v + acc * f * thr * dt;
      else if (thr < -.05) c.v = c.v > 0 ? Math.max(0, c.v - K.brk * Math.min(1, -thr) * dt) : c.v - K.acc * .6 * f * -thr * dt;
      else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 9 * dt);
      c.v = clamp(c.v, -K.top * .3, top);
    }
    if (on) this.flames(c);
  },
  // the charge on the 🔥 button (the jump button turns into it in a car with nitro: 70_walk.js refreshActs)
  nosBar(c) {
    const a = Walk.hud && $('#acts', Walk.hud), b = a && a._n && a._n[3]; if (!b || b.dataset.hold !== 'nitro') return;
    const q = Math.round(c.nq * 20) * 5; if (b._q === q) return; b._q = q;
    b.style.background = `linear-gradient(to top, rgba(255,120,30,.75) ${q}%, rgba(40,40,46,.85) ${q}%)`; b.classList.toggle('off', q < 5);
  },
  flames(c) {
    const w = Walk.w, ids = this._fl || (this._fl = [w.bid(MAT.flame, '#ffd23e'), w.bid(MAT.flame, '#ff8a2a'), w.bid(MAT.glow, '#6fc3ff')]), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), r = () => Math.random() - .5;
    for (const sd of c.veh.lean ? [0] : [-.25, .25]) {
      const x = c.x - fx * (c.len / 2 + .3) + fz * c.wid * sd, z = c.z - fz * (c.len / 2 + .3) - fx * c.wid * sd, v = c.v * .55;
      for (let i = 0; i < 3; i++) Crash.dust(x - .5 + r() * .4, c.y + 1.2 + r() * .3, z - .5 + r() * .4, ids[(Math.random() * 3) | 0], fx * v - fx * 14 + r() * 3, r() * 2 + 1, fz * v - fz * 14 + r() * 3, .16 + Math.random() * .14, .8, -2);
    }
  },
  // ---- tipping in a turn (Kin.tip: from the geometry of the vehicle, the same rule for all of them) ----
  // The roll about the outer contact line: the turn pushes the weight out at its height, gravity pulls it back at its distance inside the
  // line, φ'' = (a·(h·cosφ + d·sinφ) − g·(d·cosφ − h·sinφ)) / (k² + d² + h²). Below the limit nothing happens; above it the inner wheels lift
  // (a tuk-tuk on two wheels), easing off the wheel brings it back down with a thump; past the balance point (the weight over the line)
  // it goes over and tumbles as a free body until it rests (Roll, 78_roll.js; c.tpd: the time since it went over).
  // c.tp — the roll, c.tpw — its rate, c.ts — the side that lifts (+1: the model's +x side); drawn as c.bank about the line (c.bx).
  tip(c, rate, dt) {
    const T = Kin.tip(c); if (!T) return;
    let ph = c.tp || 0, om = c.tpw || 0;
    const a = c.v * rate + KIN_G * Math.sin(c.gsl || 0);   // > 0: the turn goes towards +x, the weight is pushed to −x, the +x wheels lift; across a slope (c.gsl: + the right side up, Susp) gravity pushes it the same way
    if (ph <= 0) c.ts = a >= 0 ? 1 : -1;
    const al = a * c.ts, cs = Math.cos(ph), sn = Math.sin(ph), acc = (al * (T.h * cs + T.d * sn) - KIN_G * Math.cos(c.gsl || 0) * (T.d * cs - T.h * sn)) / (T.k2 + T.d * T.d + T.h * T.h);   // (on a side slope gravity holds it down by its part across the ground)
    if (ph > 0 || acc > 0) { om += acc * dt; ph += om * dt; }
    if (ph <= 0) { if (om < -1.2) { Sfx.play('step', c); c.shake = Math.max(c.shake || 0, .4); } ph = 0; om = 0; }   // back on all its wheels
    // the weight past the line of the outer wheels and still going: over it goes, a free body from here on (78_roll.js)
    // (and on two wheels with the body near upright on its side, or with no wheel on the ground: the springs no longer carry it)
    if (ph > 0 && (ph > Math.atan2(T.d, T.h) + .03 && om > 0 || Math.abs((c.gsl || 0) + ph * c.ts) > 1.1 || c.air > .05)) return Roll.start(c, T, ph, om);
    // up on two wheels the roll is the tip's, about the outer wheels; on all four it is the springs' (Drive.ride), about the middle
    if (ph || c.tp) { c.bank = (c.gsl || 0) + ph * (c.ts || 1); c.bx = ph ? -(c.ts || 1) * T.w * 4 : 0; c.bp = 0; c.bw = 0; }
    c.tp = ph; c.tpw = om;
  },
  // the steering wheel or the handlebars follow the hands; a two-wheeler leans into the turn, and the view of its rider with it (see up)
  turn(c, st, rate, dt) {
    c.steer = (c.steer || 0) + (clamp(st, -1, 1) - (c.steer || 0)) * Math.min(1, dt * 7);
    if (c.veh.lean) c.bank = (c.bank || 0) + (clamp(Math.atan(rate * c.v / 62), -.6, .6) - (c.bank || 0)) * Math.min(1, dt * 5);
  },
  // ---- the camel: its pace, its sway and its kneeling ----
  // Every animal ridden runs its legs on this clock (veh.per: the seconds of its stride at a walk; a horse, a unicorn, a camel), and its
  // rider sits to the same clock (Legs.seat). A camel paces: the two legs of one side step together (the model, build/items/95_animals.mjs), so the body rolls towards the side it
  // stands on, once each way per stride, and bobs twice; the rider rolls and bobs with it (the view in hold, the body in Town.draw). Its legs,
  // the nod of its neck and the roll run on one clock of its own (u.sc) that goes faster with the speed, and the steps grow longer (gait > 1),
  // so at a run the feet do not skid. Returns the bob (cells, to add to jy).
  stride(u, v, dt) {
    const a = Math.abs(v), mv = a > .5;
    u.gait += ((mv ? Math.min(2, 1 + a / 30) : 0) - u.gait) * Math.min(1, dt * 6);
    u.sc = (u.sc == null ? Anim.t : u.sc) + dt * (mv ? clamp(.8 + a / 12, 1, 3) : 1);
    const ph = TAU * (u.sc + u.ph) / (u.veh.per || 1.2), g = Math.min(1, u.gait), sb = Math.sin(ph);
    if (!u.veh.sway) return -.15 * g * (1 - sb * sb);   // a horse trots on diagonal pairs: no roll, the back rises and falls twice a stride
    u.bank = (.085 - .03 * Math.min(1, a / 33)) * g * sb;   // the roll: wide at a walk, a little tighter at a run
    return -.3 * g * (1 - sb * sb);   // down as the legs pass under the body, up at the end of each step
  },
  // the same for a camel of another player (81_net.js): its speed is how fast it is drawn moving here (the poses come in bursts, the legs
  // follow what is seen), and a body lower than the ground under it while it stands is kneeling
  paced(u, dt) {
    const v = dt > 0 && u.px != null ? Math.hypot(u.x - u.px, u.z - u.pz) / dt : 0; u.px = u.x; u.pz = u.z; u.dv = (u.dv || 0) + (Math.min(v, 60) - (u.dv || 0)) * Math.min(1, dt * 5);
    this.stride(u, u.dv, dt);
    if (!u.veh.sway) return;
    const g = Ground.at(u.x, u.z, u.y + CAMEL_KNEEL + 1); u.inst.act = g == null || u.dv > 2 ? 0 : clamp((g - u.y - 2) / (CAMEL_KNEEL - 2), 0, 1);   // (up to 2 under: its legs on lower ground, see horse)
  },
  // kneeling, kn 0…1: the legs fold under the body and it sinks to the ground; going down the front goes first, getting up the hind legs
  // do (both tip the nose down on the way)
  kneel(u, kn, down) { u.inst.act = kn; u.jy = (u.hv || 0) - kn * CAMEL_KNEEL; u.tilt = Math.sin(kn * Math.PI) * (down ? .25 : .2); u.bank = 0; u.gait = 0; },
  // ---- the horse under the player: a rider goes where a car cannot ----
  // It has the physics of a walker, not of a vehicle: a body of a few squares along its length that fits or does not fit among the cells,
  // gravity, and three ways up. A ledge up to HORSE_STEP cells is simply stepped over at a walk or a gallop (the high ones cost some speed:
  // that is the scramble up a steep slope, ledge after ledge); a jump (the same button and keys as on foot) lifts it HORSE_JUMP cells,
  // enough to clear 5 to 6; and in the air two more cells are scrambled onto with the front legs. In water deeper than HORSE_DRAFT it swims: it floats with its back and its rider above the surface, rides the sea waves, goes slower and climbs out onto a bank.
  // The cells give whole heights; c.hv is how far the drawn horse is from them (it eases, so neither the horse nor the view on its back jerks).
  horseFits(c, x, z, yaw, y) {
    const w = Walk.w, fx = Math.sin(yaw), fz = Math.cos(yaw), hl = c.len / 2 - 1.5, y0 = Math.floor(y + 1e-6), y1 = Math.floor(y + 8 - 1e-6);
    for (let i = -2; i <= 2; i++) {
      const px = x + fx * hl * i / 2, pz = z + fz * hl * i / 2, x0 = Math.floor(px - 1.1), x1 = Math.floor(px + 1.1 - 1e-6), z0 = Math.floor(pz - 1.1), z1 = Math.floor(pz + 1.1 - 1e-6);
      for (let Y = y0; Y <= y1; Y++) for (let Z = z0; Z <= z1; Z++) for (let X = x0; X <= x1; X++) if (w.solid(X, Y, Z)) return false;
    }
    return true;
  },
  // the water surface over the feet at (x, z): the top of the highest water cell within the height of the body and a little above, or null
  horseSurf(x, z, y) { const w = Walk.w, X = Math.floor(x), Z = Math.floor(z); for (let Y = Math.floor(y) + 12; Y >= Math.floor(y); Y--) { const id = w.get(X, Y, Z); if (id && w.transp[id] === 2) { const h = Sea.h(x, z); return Y + 1 + (h > 0 ? h : 0); } } return null; },
  horse(c, dt) {
    const w = Walk.w, you = c.mode === 'you', O = c.veh.off, v0 = c.v; let st = 0, thr = 0;   // O: a quad bike: lower ledges, no jump, and deep water stops it
    if (you) { st = this.in[0]; thr = this.in[1]; if (this.halt) { st = 0; thr = Math.abs(c.v) < .4 ? 0 : c.v > 0 ? -1 : 1; } }
    this.pedal(c, Vcls.get(c), thr, dt);
    if (!this.horseFits(c, c.x, c.z, c.yaw, c.y)) { for (let i = 1; i < 40; i++) if (this.horseFits(c, c.x, c.z, c.yaw, Math.floor(c.y) + i)) { c.y = Math.floor(c.y) + i; break; } }   // inside something (a block put there): up and out
    // swimming: deep water carries the horse (it starts a little deeper than it ends, so the state does not flicker at the shore)
    const surf = this.horseSurf(c.x, c.z, c.y), swim = !O && surf != null && surf - c.y > HORSE_DRAFT - (c.swim ? 1 : 0);
    if (swim && !c.swim && Math.abs(c.v) + Math.abs(c.vy || 0) > 6) Splash.at(c.x, surf, c.z, .35 + (Math.abs(c.v) + Math.abs(c.vy || 0)) / 45); c.swim = swim;   // a horse runs or jumps into deep water
    if (swim) { c.v = clamp(c.v, -5, HORSE_SWIM); c.gnd = false; }
    this.jq = Math.max(0, (this.jq || 0) - dt);
    if (you && !O && this.jq > 0 && c.gnd && !this.halt) { c.vy = Math.sqrt(2 * GRAV * (c.veh.sway ? CAMEL_JUMP : HORSE_JUMP)); c.gnd = false; this.jq = 0; Sfx.play('step', c); }
    if (swim) c.vy = (c.vy || 0) + (clamp((surf - HORSE_DRAFT - c.y) * 7, -12, 12) - (c.vy || 0)) * Math.min(1, dt * 5); else c.vy = Drop.v(c.vy, dt);
    c.hv = c.hv || 0;
    // unlike a car it turns on the spot: the steering does not wait for speed (and is not mirrored when it backs up)
    const rate = O ? Kin.drive(c, st, dt) * (c.gnd ? 1 : .5) : -st * 2.3 / (1 + Math.abs(c.v) / 45) * (c.gnd || swim ? 1 : .5), ny = c.yaw + rate * dt;   // a quad bike steers its front wheels (73_kin.js)
    this.turn(c, st, rate, dt);
    if (this.horseFits(c, c.x, c.z, ny, c.y)) c.yaw = ny;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), n = Math.max(1, Math.ceil(Math.max(Math.abs(c.v), Math.abs(c.vy)) * dt / .4)), h = dt / n, hl = c.len / 2 - 1.5, sg = c.v < 0 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const d = c.v * h, nx = c.x + fx * d, nz = c.z + fz * d;
      if (d) {
        let ok = false;
        const s2 = O ? this.horseSurf(nx + fx * sg * hl, nz + fz * sg * hl, c.y) : null;
        if (s2 != null && s2 - c.y > O.wade) { c.v *= 1 - Math.min(1, h * 8); ok = true; }   // water too deep for the wheels ahead: it stops at the edge
        else if (this.horseFits(c, nx, nz, c.yaw, c.y)) { c.x = nx; c.z = nz; ok = true; }
        else for (let s = 1, lim = swim ? HORSE_DRAFT + 2 : c.gnd ? (O ? O.step : HORSE_STEP) : 2; s <= lim && !ok; s++) {
          if (!this.horseFits(c, c.x, c.z, c.yaw, c.y + s)) break;   // no headroom
          if (this.horseFits(c, nx, nz, c.yaw, c.y + s)) { c.x = nx; c.z = nz; c.y = Math.floor(c.y + 1e-6) + s; c.hv -= s; c.vy = clamp(c.vy, 0, 10); if (s > 2 && !swim) c.v *= .8; ok = true; }
        }
        if (!ok) c.v *= 1 - Math.min(1, h * (c.gnd ? 8 : 2));
      }
      const yy = c.y + c.vy * h;
      if (this.horseFits(c, c.x, c.z, c.yaw, yy)) { c.y = yy; if (c.vy < 0) c.gnd = false; }
      else { if (c.vy < 0) { c.y = Math.ceil(yy - 1e-9); if (!c.gnd && c.vy < -12) Sfx.play('step', c); c.gnd = true; } c.vy = 0; }
    }
    c.dist += c.v * dt; if (you) this.shove(c, dt, v0);
    // drawing: on the ground the body lies on what is under the front and the hind legs; in the air it follows the arc of the jump
    const gf = Ground.at(c.x + fx * hl, c.z + fz * hl, c.y + 1), gr = Ground.at(c.x - fx * hl, c.z - fz * hl, c.y + 1);
    let vo = 0, tilt = -Math.atan2(c.vy, Math.max(20, Math.abs(c.v))) * .8;
    if (swim) tilt = -.1 + Math.sin(Anim.t * 3) * .04;
    else if (c.gnd) { const a = gf == null ? c.y - 4 : Math.min(gf, c.y), b = gr == null ? c.y - 4 : Math.min(gr, c.y); vo = clamp((a + b) / 2 - c.y, -2, 0); tilt = Math.atan2(b - a, hl * 2); }
    c.hv += (vo - c.hv) * Math.min(1, dt * 9); c.tilt = (c.tilt || 0) + (clamp(tilt, -.6, .6) - (c.tilt || 0)) * Math.min(1, dt * 7);
    c.jy = c.hv; c.hq = !c.gnd || you ? 1 : 0; if (!c.hq) { c.jy = 0; c.hv = 0; }
    Town.place(c, dt); if (c.gnd) Ice.load(c, dt);
    if (Math.abs(rate) > .3 && Math.abs(c.v) <= .5) c.gait += (.7 - c.gait) * Math.min(1, dt * 12);   // turning on the spot: the legs step
  },
  // everybody inside throws their hands up and says something; horses and dogs join in
  scream(c) {
    this.wild = 0; this.fast = 0; this.cool = 3.5; c.shake = 1; let n = 0, beast = null;
    for (const u of c.units) for (const o of u.crew) { if (o.inst.hip) { n++; this.scared.push({ o, t: 1.7, arms: o.inst.arms }); o.inst.arms = 5; } else beast = o; }
    if (n) { Sfx.play('eek', c); toast(DRIVE_SAY[Math.floor(Math.random() * DRIVE_SAY.length)], 1900); } else if (beast) Sfx.animal(beast.it.id, c);
  },
  // somebody outside who nearly got in the way
  startle(q) {
    if (this.cool > 0) return; this.cool = 2.5;
    if (q.inst && q.inst.hip) { this.scared.push({ o: q, t: 1.4, arms: q.inst.arms }); q.inst.arms = 5; if (q.pause != null) q.pause = Math.max(q.pause, 1.4); Sfx.play('eek', q); toast(tr('😠 Эй! Смотри, куда едешь!', '😠 Hey! Watch where you are going!'), 1900); }
    else if (q.it) Sfx.animal(q.it.id, q);
  },
  // the driver alone again: steer back to the lane, back up if stuck, and merge into the traffic
  pilot(c, dt) {
    if (c.route) return this.pilotRoute(c, dt);
    const lz = (c.edge ? TOWN_EDGE : TOWN_LANE)[c.dir], y0 = c.dir * Math.PI / 2;
    if (!c.um && Math.abs(lz - c.z) < .3 && Math.abs(_wrap(y0 - c.yaw)) < .08) { c.z = lz; c.yaw = y0; c.y = LG; c.tilt = 0; c.mode = 'lane'; c.ghost = false; c.lost = 0; c.uf = 0; c.v = Math.max(0, c.v); return [0, 0]; }
    // stuck, or facing away from the lane it has to take (turning round at the end of the street, giving up on a wall): a manoeuvre
    // forward and back as it takes, to a free place in the lane (Pilot.unbox: hybrid A* with Reeds–Shepp, a bit at a time where it is tight)
    const u = Pilot.unbox(c, dt, () => Pilot.goal(c, Pilot.ray(lz, c.dir), c.x * c.dir), c.stuck > 1 || c.rev > 0 || Math.abs(_wrap(y0 - c.yaw)) > 1.75 && !(c.uf > 0));
    if (u) { c.lost = 0; c.stuck = 0; c.rev = 0; return u; }
    // boxed in for a long time far from the player (nothing to drive on there): the way out is found off-screen, so to speak. Near the
    // player it never goes through anything: it waits and tries again
    if (c.stuck > 0 || c.rev > 0) { c.lost = (c.lost || 0) + dt; if (c.lost > 9 && !Pilot.near(c)) c.ghost = true; }
    const off = lz - c.z, d = _wrap(Math.atan2(c.dir * (8 + Math.min(30, Math.abs(off))), off) - c.yaw), st = clamp(-d * 2.5, -1, 1);
    if (c.rev > 0) { c.rev -= dt; return Pilot.safe(c, -.8, -st); }
    c.stuck = Math.abs(c.v) < .4 ? (c.stuck || 0) + dt : 0; if (c.stuck > 2) { c.stuck = 0; c.rev = 1.3; }
    return Pilot.safe(c, c.v < (Math.abs(d) > .6 ? 7 : 14) ? .7 : 0, st);
  },
  // the same for a vehicle with a route (a bus, a car on a trip): back to the nearest point of its path that leads the way it faces
  pilotRoute(c, dt) {
    const R = c.route, P = R.path; let bi = 0, bd = 1e9;
    if (c.um) { const u = Pilot.unbox(c, dt, null, false); if (u) return u; }   // a manoeuvre under way: its end is where the path is looked for again
    const scan = (i0, i1, st) => { for (let i = Math.max(0, i0); i < Math.min(P.n - 1, i1); i += st) { const d = Math.hypot(P.x[i] - c.x, P.z[i] - c.z) + (Math.abs(_wrap(Math.atan2(P.x[i + 1] - P.x[i], P.z[i + 1] - P.z[i]) - c.yaw)) > 1.6 ? 30 : 0); if (d < bd) { bd = d; bi = i; } } };
    scan((R.s | 0) - 60, (R.s | 0) + 300, 2); if (bd > 40) { scan(0, P.n, 8); scan(bi - 8, bi + 8, 1); }
    R.s = bi;
    const j = Math.min(P.n - 2, bi + 12), py = Math.atan2(P.x[bi + 1] - P.x[bi], P.z[bi + 1] - P.z[bi]);
    if (bd < 1.2 && Math.abs(_wrap(py - c.yaw)) < .22 && !c.eg) { c.mode = 'route'; c.ghost = false; c.lost = 0; c.uf = 0; c.v = Math.max(0, c.v); R.i = 0; R.at = 0; return [0, 0]; }
    // stuck, or the path it has to take runs the other way (a cul-de-sac): a manoeuvre to a free point of the path ahead (see pilot)
    // (c.eg: its own path led it to the water or an edge, Pilot.edge: a bend too tight for it. A manoeuvre to a point of the path further on)
    const u = Pilot.unbox(c, dt, () => Pilot.goal(c, Pilot.arr(P), bi), c.eg || c.stuck > 1 || c.rev > 0 || Math.abs(_wrap(py - c.yaw)) > 1.75 && !(c.uf > 0));
    if (u) { c.lost = 0; c.stuck = 0; c.rev = 0; if (c.um) c.eg = 0; return u; }
    if (c.stuck > 0 || c.rev > 0) { c.lost = (c.lost || 0) + dt; if (c.lost > 9 && !Pilot.near(c)) c.ghost = true; }
    const d = _wrap(Math.atan2(P.x[j] - c.x, P.z[j] - c.z) - c.yaw), st = clamp(-d * 2.5, -1, 1);
    if (c.rev > 0) { c.rev -= dt; return Pilot.safe(c, -.8, -st); }
    c.stuck = Math.abs(c.v) < .4 ? (c.stuck || 0) + dt : 0; if (c.stuck > 2) { c.stuck = 0; c.rev = 1.3; }
    return Pilot.safe(c, c.v < (Math.abs(d) > .6 ? 7 : 14) ? .7 : 0, st);
  },
  // ---- every frame, after the vehicles have moved ----
  // ---- the tamed dragon ----
  // The first wild dragon the player touches becomes theirs for good (Fauna.tap → tame). From then on it is a vehicle of its own kind: every
  // few minutes it flies in for a visit, lands next to the player, can be mounted like a horse and flown (the joystick and the up and down
  // buttons), and leaves again after a while. dr: { tame, t — seconds until the next visit, sl — its colours, row — where the save left it }.
  tame(c) {
    this.dr = { tame: 1, t: 0, sl: c.inst.slots ? JSON.stringify(c.inst.slots) : '' };
    const i = Fauna.list.indexOf(c); if (i >= 0) Fauna.list.splice(i, 1); Fauna.leave(c);   // a dragon from its hoard leaves it with the player
    const d = this.dragon(c.x, c.y, c.z, c.yaw); if (d) d.met = 1;
    Sfx.animal('dragon', c); Save.touch();
    toast(tr('🐉 Дракон: «Р-р-рау! Ты коснулся меня и приручил. Теперь я твой: буду прилетать в гости. Садись верхом, полетаем!» 🔥', '🐉 Dragon: “Rooaar! You touched me, so you tamed me. I am yours now: I will come to visit. Climb on my back and we will fly!” 🔥'), 6500);
  },
  // a dragon of the fauna under the player: the first wild one becomes theirs for good (as with a touch), any other one (when the player
  // already has a dragon, or it was settled from the catalog) carries them and goes back to its own life when they get off (u.fa, see leave)
  saddle(c) {
    const i = Fauna.list.indexOf(c), sl = c.inst.slots || null; let u;
    if (!c.own && !this.dr.tame) { this.dr = { tame: 1, t: 0, sl: sl ? JSON.stringify(sl) : '' }; u = this.dragon(c.x, c.y, c.z, c.yaw); if (!u) { this.dr = { tame: 0, t: 0 }; return null; } Fauna.leave(c); }
    else { u = this.dragon(c.x, c.y, c.z, c.yaw, sl || 1); if (!u) return null; u.fa = c; }
    if (i >= 0) Fauna.list.splice(i, 1); u.v = 0; Save.touch(); return u;
  },
  dragon(x, y, z, yaw, sl) {
    const u = Town.unit('dragon', sl ? sl === 1 ? null : sl : this.dr.sl ? JSON.parse(this.dr.sl) : null, x, z, yaw); if (!u) return null; u.bp = 20; u.bank = 0;
    Object.assign(u, { y, units: [u], car: u, kind: 'dragon', edge: false, vmax: 40, v: 0, vy: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, mode: 'pet', pet: 'come', petT: 80 + Math.random() * 50, tilt: 0, gait: 1, dir: 1, seed: 1 });
    return Spawn.track(u);
  },
  wet(x, y, z) { const w = Walk.w, id = w.get(Math.floor(x), Math.floor(y), Math.floor(z)); return !!id && w.transp[id] === 2; },
  // an open spot near the player, level with them: [x, y, z]
  landing(p) {
    const w = Walk.w;
    for (let n = 0; n < 14; n++) {
      const a = p.yaw + (Math.random() - .5) * (n < 6 ? 1.6 : 6.3), r = 9 + Math.random() * (n < 6 ? 11 : 17), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, g = Ground.at(x, z, p.y);
      if (g == null || Math.abs(g - p.y) > 4 || [0, 3, -3].some(o => { const k = w.T.road(x + o, z + o); return k === 1 || k === 4; })) continue;   // not on the roadway
      let ok = true; for (const [ox, oz] of [[0, 0], [3, 0], [-3, 0], [0, 4], [0, -4]]) { const X = Math.floor(x + ox), Z = Math.floor(z + oz), id = w.get(X, g - 1, Z); if (!id || w.transp[id] === 2) ok = false; if (ok && !Ground.clear(w, X, Z, g, g + 8)) ok = false; }
      if (ok) return [x, g, z];
    }
    return null;
  },
  // the dragon on its own: [throttle, steering, up or down]
  petAI(c, dt, p) {
    const dp = Math.hypot(p.x - c.x, p.z - c.z);
    const go = (tx, ty, tz, vmax) => { const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), a = _wrap(Math.atan2(dx, dz) - c.yaw), want = d < 1.5 ? 0 : Math.min(vmax, 3 + d * .9) * (Math.abs(a) > 1 ? .3 : 1); return [c.v < want ? 1 : c.v > want + 2 ? -1 : 0, d < 1.5 ? 0 : clamp(-a * 2.2, -1, 1), clamp((ty - c.y) * .3, -1, 1)]; };
    if (c.pet === 'leave') {
      if (dp > 300) { Town.cars.splice(Town.cars.indexOf(c), 1); this.dr.t = 100 + Math.random() * 140; return [0, 0, 0]; }
      const a = Math.atan2(c.x - p.x, c.z - p.z); return go(c.x + Math.sin(a) * 90, Math.min(LG + 220, c.y + 40), c.z + Math.cos(a) * 90, 44);
    }
    if (c.pet === 'visit') {   // sits and watches the player; follows if they walk away; leaves when the visit is over
      c.petT -= dt; if (dp > 55 || Math.abs(p.y - c.y) > 14) { c.pet = 'come'; c.spot = null; } else if (c.petT <= 0 && dp > 7) { c.pet = 'leave'; Sfx.animal('dragon', c); toast(tr('🐉 Дракон улетел по своим делам. Он ещё вернётся', '🐉 The dragon is off on its own business. It will be back'), 2400); }
      const a = _wrap(Math.atan2(p.x - c.x, p.z - c.z) - c.yaw); return [c.v > 0 ? -1 : 0, Math.abs(a) > .3 ? clamp(-a * 2, -1, 1) : 0, -1];
    }
    // on the way: high at first, down at the end; with nowhere to land (indoors, a forest, the player is flying) it stays in the air nearby
    c.petT -= dt * .5; if (c.petT <= 0) { c.pet = 'leave'; return [0, 0, 0]; }
    if ((c.spotT = (c.spotT || 0) - dt) <= 0) { c.spotT = 1.5; if (!c.spot || Math.hypot(c.spot[0] - p.x, c.spot[2] - p.z) > 34 || Math.abs(c.spot[1] - p.y) > 6) c.spot = p.fly ? null : this.landing(p); }
    const s = c.spot;
    if (!s) return p.fly ? go(p.x + Math.cos(p.yaw) * 13, p.y - 3, p.z - Math.sin(p.yaw) * 13, 60) : go(p.x, p.y + 26, p.z, 46);
    const d = Math.hypot(s[0] - c.x, s[2] - c.z);
    if (d < 2 && c.y - s[1] < .6) { c.pet = 'visit'; if (!c.met) { c.met = 1; Sfx.animal('dragon', c); toast(tr('🐉 Твой дракон прилетел в гости. Подойди и садись верхом!', '🐉 Your dragon has come to visit. Walk up and climb on!'), 3200); } }
    return go(s[0], s[1] + clamp((d - 5) * .5, 0, 70), s[2], 48);
  },
  // one step of the dragon: in the air it flies where it is steered, on the ground it walks and follows the land
  fly(c, dt, p) {
    const you = c.mode === 'you', w = Walk.w; let thr = 0, st = 0, up = 0;
    let lk = 0, look = 0;
    if (you) { const k = Walk.keys; st = this.in[0]; thr = this.in[1]; up = (k.hold_up || k.Space ? 1 : 0) - (k.hold_down || k.ShiftLeft ? 1 : 0); c.ghost = false; }
    else { [thr, st, up] = this.petAI(c, dt, p); c.ghost = true; if (Town.cars.indexOf(c) < 0) return; }   // on its own it never gets stuck in the scenery
    const g = Ground.under(c.x, c.z, c.y), air = c.y > g + .3, top = air ? DRIVE_TOP.dragon : 12;
    // Pushed forward, it flies where the rider looks (a finger, the mouse or the head in a headset): it turns to the gaze and climbs or
    // sinks along it. The view itself is not carried by that turn (yaw0), so the gaze stays where the rider put it and the dragon lines up
    // with it. A few degrees around the horizon fly level; on the ground it takes a clear look up to take off.
    if (you && thr > .2 && !this.tr) {
      const a = _wrap(p.yaw - c.yaw), q = Math.abs(p.pitch) - (air ? .12 : .3); look = clamp(a * 2.6, -1.7, 1.7);
      if (q > 0 && !up) { lk = Math.min(1, q / .5); up = Math.sign(p.pitch) * lk * thr; }
    }
    c.lk = (c.lk || 0) + (lk - (c.lk || 0)) * Math.min(1, dt * 4);
    if (thr > .05) c.v += 26 * thr * dt; else if (thr < -.05) c.v -= (c.v > 0 ? 50 : 10) * dt; else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), (air ? 6 : 20) * dt);
    c.v = clamp(c.v, -6, top);
    { const yr = -st * (air ? 1.5 : 2.2) + look; c.yaw += yr * dt; if (you && this.yaw0 != null) this.yaw0 += look * dt;
      // in a turn in the air it banks into it, the more the faster it flies
      c.bank = (c.bank || 0) + ((air ? clamp(yr * (.25 + Math.abs(c.v) / 90), -.45, .45) : 0) - (c.bank || 0)) * Math.min(1, dt * 3); }
    c.vy += (up * 24 - c.vy) * Math.min(1, dt * 4);
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), hl = c.len * .42, sg = c.v < 0 ? -1 : 1;
    let nx = c.x + fx * c.v * dt, nz = c.z + fz * c.v * dt, ny = Math.min(LG + 260, c.y + c.vy * dt);
    if (!c.ghost) {   // a wall in front of the nose, a ceiling over the back
      const hx = Math.floor(nx + fx * hl * sg), hz = Math.floor(nz + fz * hl * sg);
      if (Math.abs(c.v) > .5 && (w.solid(hx, Math.floor(c.y + 3), hz) || w.solid(hx, Math.floor(c.y + 5), hz))) { nx = c.x; nz = c.z; c.v = 0; }
      if (c.vy > 0 && w.solid(Math.floor(nx), Math.floor(ny + c.ht + 2), Math.floor(nz))) { ny = c.y; c.vy = 0; }
    }
    const g2 = Ground.under(nx, nz, Math.max(ny, c.y)); if (ny <= g2) { ny = Math.min(g2, c.y + 30 * dt); c.vy = Math.max(0, c.vy); }
    c.x = nx; c.y = ny; c.z = nz; c.dist += c.v * dt;
    const up2 = c.y > g2 + .3;
    c.gait += ((up2 ? 1 : Math.abs(c.v) > 1 ? .6 : 0) - c.gait) * Math.min(1, dt * 5);
    c.tilt += ((up2 ? -Math.atan2(c.vy, Math.max(16, Math.abs(c.v))) * .7 : 0) - c.tilt) * Math.min(1, dt * 4);
    c.jy = up2 ? Math.sin(Anim.t * 4.5) * .22 : 0; c.dir = fx < 0 ? -1 : 1;
  },
  // every frame: the dragon of the last session comes back where it was; an absent one comes for a visit when its time is up
  dragonTick(dt, p) {
    const D = this.dr; if (!D.tame || !Town.ready()) return;
    if (D.row) { const r = D.row; D.row = null; const c = this.dragon(r.x, r.y, r.z, r.yaw); if (c) { c.met = 1; c.pet = r.st === 2 ? 'visit' : 'come'; if (r.st === 3) { const yaw = p.yaw, pitch = p.pitch; this.enter({ u: c, n: 0, now: 1 }); p.yaw = yaw; p.pitch = pitch; } } return; }
    if (Town.cars.some(c => c.kind === 'dragon' && !c.fa)) return;
    if ((D.t -= dt) > 0) return;
    const a = Math.random() * TAU, x = p.x + Math.cos(a) * 230, z = p.z + Math.sin(a) * 230, c = this.dragon(x, Math.max(Ground.under(x, z, p.y + 40), p.y) + 70, z, Math.atan2(p.x - x, p.z - z));
    if (c) c.v = 30; else D.t = 5;
  },
  tick(dt, p) {
    this.cool -= dt; this.dragonTick(dt, p); Horn.frame();
    if (this.back) { const c = this.back; this.back = null; if (!Walk.ride && Fauna.list.indexOf(c) >= 0) { const yaw = p.yaw, pitch = p.pitch; this.enter({ beast: c, n: 0, now: 1 }); p.yaw = yaw; p.pitch = pitch; } }   // the dragon the player was riding when the world was saved
    for (let i = this.scared.length - 1; i >= 0; i--) { const s = this.scared[i]; if ((s.t -= dt) <= 0) { if (s.o.inst.arms === 5) s.o.inst.arms = s.arms; this.scared.splice(i, 1); } }
    for (let i = this.slid.length - 1; i >= 0; i--) { const o = this.slid[i]; if ((o.sl[3] -= dt * 2.2) <= 0) { o.sl = null; this.slid.splice(i, 1); } }
    if (this.halt && Walk.ride && !this.tr) this.exit();
    if (Walk.ride && !this.tr && Walk.ride.car.net == null && this.sunk(Walk.ride)) this.drown(Walk.ride);
    const u = Walk.ride, T = this.tr;
    if (u && u.car.net == null && Town.cars.indexOf(u.car) < 0) { Walk.ride = null; this.tr = null; this.sit = 0; this.label = ''; return; }
    if (T) {
      // the door opens (the first third), the player moves between the ground and the seat, the door shuts (the last third)
      // a camel kneels first (the first third), the rider climbs on or off in the middle, and it rises again (see kneel)
      const sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, sw = u.veh.sway, k = Math.min(1, (T.t + dt) / T.T);
      if (sw) this.kneel(u, Math.max(sm(k / .3), T.k === 'in' ? T.kn || 0 : 0) * sm((1 - k) / .3), k < .5);   // (a camel that rested kneeling stays down)
      const done = this.through(T, dt, p), m = T.m, s = T.k === 'in' ? m : 1 - m;   // the one way in and out (board / through)
      p.vy = 0; p.ground = true;
      p.yaw += T.dy * (m - T.s); p.pitch += T.dp * (m - T.s); T.s = m; this.sit = s; this.yaw0 = u.yaw;
      if (done) this.end();
    } else if (u) this.hold(u, p);
    if ((this.nearT -= dt) <= 0) {
      const wf = Walk.ride && this.wheelFree(); if (!Walk.ride) this.wf = 0; else if (wf && !this.wf) { this.wf = 1; toast(tr('🔑 Руль свободен: кнопка {0} пересаживает за руль', '🔑 The wheel is free: the {0} button moves you over to it', TOWN_EMO[Walk.ride.id] || '🚗'), 3600); }
      this.nearT = .2; const n = this.near = Walk.ride ? null : this.find(p), lab = Walk.ride ? 'out' + (wf ? 'w' : '') : n ? (n.inst ? n.inst.id : n.beast ? n.beast.it.id : n.u.id) + n.n : '';
      if (lab !== this.label) { this.label = lab; Walk.refreshActs(); }
    }
  },
};

// 'dragon': the tamed dragon of this world (one row, none before the taming). t — seconds until its next visit, sl — its colours,
// st — 0 away, 1 on the way to the player, 2 sitting next to them, 3 the player rides it; then where it is.
Ent.reg('dragon', { v: 1, q: { x: 8, y: 8, z: 8, yaw: 40 },
  save() {
    const D = Drive.dr; if (!D.tame) return []; if (D.row) return [D.row];
    const c = Town.cars.find(k => k.kind === 'dragon' && !k.fa), r = { t: Math.round(Math.max(0, D.t || 0)), sl: D.sl || '', st: 0 };
    if (c && c.pet !== 'leave') Object.assign(r, { st: Walk.ride === c ? (Net.pk ? 0 : 3) : c.pet === 'visit' ? 2 : 1, x: c.x, y: c.y, z: c.z, yaw: _ang(c.yaw) });
    return [r];
  },
  load(rows) { const r = rows[0]; Drive.dr = r ? { tame: 1, t: r.t || 0, sl: r.sl || '', row: r.st ? r : null } : { tame: 0, t: 0 }; },
});

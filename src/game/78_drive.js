// ---------- getting into vehicles and driving them ----------
// The 🚗 button appears next to anything with seats: the traffic on the street (74_town.js) and the cars and bicycles standing
// around as furniture (the car in the garage). The seat follows from the door the player walks up to: the driver's door → the wheel,
// any other → a passenger. Whoever sits there moves over to the nearest free seat (no free seat → no way in) and takes their place back
// when the player gets out; a displaced driver then drives back to the lane and carries on. A cyclist or a horse rider always moves back.
// Driving is forgiving: the vehicle brakes by itself in front of walls, steep ground, water, other vehicles, people and animals,
// and never rolls over. The people inside still let you know what they think about sharp turns, hard braking and bumps.
// Contract with the third-person camera: Walk.ride — the unit the player sits in (x, y, z, yaw, len, ht), Walk.seat — the seat number.
const DRIVE_TOP = { car: 52, car_mini: 46, car_van: 46, car_pickup: 50, car_bus: 38, tractor: 22, horse: 34, cart_hay: 20, bicycle: 26 };
const DRIVE_SAY = [tr('😱 Ой-ой, потише!', '😱 Whoa, slow down!'), tr('🙀 Мы так не договаривались!', '🙀 This is not what we agreed on!'), tr('😵 Меня укачивает!', '😵 I am getting carsick!'),
  tr('🫣 Держитесь!', '🫣 Hold on!'), tr('😆 Ещё, ещё!', '😆 Again, again!'), tr('😬 Осторожнее на поворотах!', '😬 Easy on the turns!')];
const _wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const Drive = {
  in: [0, 0], near: null, nearT: 0, label: '', wild: 0, cool: 0, fast: 0, scared: [], who: null, yaw0: null,
  reset() { this.in = [0, 0]; this.near = null; this.nearT = 0; this.wild = 0; this.cool = 0; this.fast = 0; this.scared = []; this.yaw0 = null; Walk.ride = null; Walk.seat = 0; this.label = ''; },
  // a world point in the frame of a unit: [along from its middle (+ ahead), sideways (the same side as the seats' x)]
  local(u, x, z) { const s = Math.sin(u.yaw), c = Math.cos(u.yaw), dx = x - u.x, dz = z - u.z; return [dx * s + dz * c, dx * c - dz * s]; },
  world(u, a, b) { const s = Math.sin(u.yaw), c = Math.cos(u.yaw); return [u.x + s * a + c * b, u.z + c * a - s * b]; },
  seatAB(u, n) { const st = u.veh.seats[n]; return [(st[1] - u.it.model.size[2] / 2) / 4, st[0] / 4]; },
  solo(u) { return u.id === 'bicycle' || u.id === 'horse'; },
  // ---- which seat is within reach ----
  find(p) {
    let best = null, bd = 4;
    for (const c of Town.cars) {
      if (Math.abs(c.x - p.x) > 60 || Math.abs(c.z - p.z) > 60) continue;
      for (const u of c.units) {
        const S = u.veh.seats; if (!S || Math.abs(p.y - u.y) > 7 || (u !== c && u.id === 'horse')) continue;   // the horse of a wagon is not for riding
        const [pa, pb] = this.local(u, p.x, p.z), hw = u.wid / 2 + .8;
        // a bus is boarded from anywhere along its side (the nearest free seat); its front door leads to the driver's seat
        if (u.id === 'car_bus' && bd > 1 && pa < u.len / 2 - 7 && pa > -u.len / 2 - 1 && Math.abs(pb) < hw + 5) { let fj = -1, fd = 1e9; for (let j = 1; j < S.length; j++) if (!u.occ[j]) { const d = Math.abs(this.seatAB(u, j)[0] - pa); if (d < fd) { fd = d; fj = j; } } if (fj > 0) { bd = 1; best = { u, n: fj }; } }
        for (let n = 0; n < S.length; n++) {
          const [a, b] = this.seatAB(u, n), both = !S[n][0] || (n === 0 && u.id === 'car_bus');   // a bus is entered through the front door
          for (const sb of both ? [hw, -hw] : [Math.sign(b) * hw]) { const d = Math.hypot(pa - a, pb - sb); if (d < bd) { bd = d; best = { u, n: this.solo(u) ? 0 : n }; } }
        }
      }
    }
    if (best) return best;
    // furniture: the car in the garage, a bicycle by the fence
    for (const i of Walk.w.insts) {
      if (!i || !TOWN_VEH[i.id] || !DRIVE_TOP[i.id] || i.id === 'cart_hay' || i.id === 'horse') continue;
      const d = i.d, dx = i.x + d[0] / 2 - p.x, dz = i.z + d[2] / 2 - p.z; if (Math.abs(i.y - p.y) > 6) continue;
      const r = Math.hypot(dx, dz) - Math.min(d[0], d[2]) / 2; if (r < bd && Math.hypot(dx, dz) < Math.max(d[0], d[2]) / 2 + 3) { bd = r; best = { inst: i, n: 0 }; }
    }
    return best;
  },
  // the button for the action column (see Walk.refreshActs)
  btn() {
    if (Walk.ride) return `<button class="btn go" data-act="ride">${tr('🚪 Выйти', '🚪 Get out')}</button>`;
    const n = this.near; if (!n) return '';
    const id = n.inst ? n.inst.id : n.u.id, e = TOWN_EMO[id] || '🚗';
    return `<button class="btn go" data-act="ride">${id === 'bicycle' ? tr('🚲 Прокатиться', '🚲 Ride') : id === 'horse' ? tr('🐎 В седло', '🐎 Mount') : n.n === 0 && (n.inst || n.u === n.u.car) ? e + tr(' За руль', ' Drive') : e + tr(' Сесть', ' Get in')}</button>`;
  },
  toggle() { if (Walk.ride) this.exit(); else { const n = this.find(Walk.p); if (n) this.enter(n); } },
  // ---- getting in ----
  enter(n) {
    const p = Walk.p; let u = n.u; if (n.inst) { u = this.adopt(n.inst); if (!u) return; }
    const c = u.car, seat = n.n, o = u.occ[seat];
    if (o) {   // somebody sits here: they move over to the nearest free seat
      const [a, b] = this.seatAB(u, seat); let free = -1, fd = 1e9;
      for (let j = 0; j < u.veh.seats.length; j++) { if (j === seat || u.occ[j]) continue; const q = this.seatAB(u, j), d = Math.hypot(q[0] - a, q[1] - b); if (d < fd) { fd = d; free = j; } }
      if (free < 0) { Sfx.play('err'); return toast(tr('🙅 Здесь занято, а пересесть некуда', '🙅 This seat is taken and there is nowhere to move over'), 2200); }
      if (o.back == null) o.back = seat; Town.seat(u, o, free); if (seat === 0) o.inst.arms = 0;
    }
    c.empty = false; u.occ[seat] = 'you'; Walk.ride = u; Walk.seat = seat; this.yaw0 = u.yaw; this.in = [0, 0]; this.wild = 0; this.fast = 0;
    if (p.fly) { p.fly = false; Walk.syncButtons(); }
    p.yaw = u.yaw; p.pitch = Math.max(p.pitch, -.3); Sfx.play('door');
    if (seat === 0 && u === c) { c.mode = 'you'; c.stuck = 0; toast(tr('🕹️ Джойстик: вперёд и назад — газ и тормоз, в стороны — руль', '🕹️ Joystick: forward and back to go and brake, sideways to steer'), 3200); }
    else toast((TOWN_EMO[u.id] || '🚗') + tr(' Едем пассажиром', ' Riding as a passenger'), 1800);
    this.label = ''; this.nearT = 0;
  },
  // ---- getting out ----
  exit(force) {
    const u = Walk.ride; if (!u) return; const c = u.car, seat = Walk.seat, p = Walk.p;
    if (c.own && !this.park(c) && !force) { Sfx.play('err'); return toast(tr('🅿️ Здесь не припарковаться, отъезжай чуть дальше', '🅿️ No room to park here, move on a little'), 2200); }
    Walk.ride = null; u.occ[seat] = null; this.yaw0 = null; this.in = [0, 0];
    // a free spot next to the door, the other side, ahead or behind; the roof as the last resort
    const [a, b] = this.seatAB(u, seat), hw = u.wid / 2 + 1.2, s = b < 0 ? -1 : 1; let done = false;
    for (const [qa, qb] of [[a, s * hw], [a, -s * hw], [a + 3, s * hw], [a - 3, s * hw], [a - 3, -s * hw], [u.len / 2 + 1.5, 0], [-u.len / 2 - 1.5, 0]]) {
      const [x, z] = this.world(u, qa, qb), y = Town.ground(x, z, u.y + 1);
      if (y != null && Math.abs(y - u.y) < 5 && !Walk.hitTest(x, y, z)) { p.x = x; p.y = y; p.z = z; done = true; break; }
    }
    if (!done) { const [x, z] = this.world(u, a, b); p.x = x; p.z = z; p.y = u.y + u.ht + .5; }
    p.vy = 0; Sfx.play('door'); if (Walk.me) Walk.me.inst.legs = 0;
    // everybody takes their own seat again; the driver drives back to the lane and goes on
    for (const o of u.crew) if (o.back != null && !u.occ[o.back]) { Town.seat(u, o, o.back); o.back = null; if (o.seat === 0) o.inst.arms = 4; }
    if (c.mode === 'you') { c.mode = c.units[0].occ[0] ? 'back' : 'park'; c.stuck = 0; c.rev = 0; }
    this.label = ''; this.nearT = 0;
  },
  // a vehicle standing as furniture becomes a vehicle of the street while the player drives it…
  adopt(i) {
    const d = i.d, yaw = -(i.r * 2 + (i.h ? 1 : 0)) * Math.PI / 4, u = this.own(i.id, i.slots, i.x + d[0] / 2, i.y + (i.vo || 0) / 4, i.z + d[2] / 2, yaw, i.vo || 0); if (!u) return null;
    Walk.w.removeInst(i); Save.touch(); return u;
  },
  // (also the way such a vehicle comes back after a reload in the middle of a drive, see Town.revive)
  own(id, slots, x, y, z, yaw, vo) {
    const u = Town.unit(id, slots, x, z, yaw); if (!u) return null;
    Object.assign(u, { y, units: [u], car: u, kind: id, edge: false, vmax: 30, v: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, mode: 'park', own: { vo }, tilt: 0 });
    Town.cars.push(u); return u;
  },
  // …and furniture again where it is left (turned to the nearest 45°)
  park(c) {
    const w = Walk.w, it = c.it, n = ((Math.round(-c.yaw / (Math.PI / 4)) % 8) + 8) % 8, r = n >> 1, h = n & 1, d = instDims(it, r, h);
    for (const dy of [0, 1, 2]) for (const [ox, oz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = Math.round(c.x - d[0] / 2) + ox, y = Math.round(c.y) + dy, z = Math.round(c.z - d[2] / 2) + oz;
      if (w.canPlace(it, x, y, z, r, 0, h)) { w.addInst(makeInst(it, x, y, z, r, c.inst.slots, c.own.vo, h)); Town.cars.splice(Town.cars.indexOf(c), 1); Save.touch(); return true; }
    }
    return false;
  },
  // ---- is there room for the vehicle at this pose ----
  // World: under a grid of points of every unit the ground is near the wheels and the space above it is empty. Other vehicles: rectangles.
  // Living things: nobody gets run over. Whatever already overlaps at the current pose does not count, so nothing ever gets stuck for good.
  worldFree(c, x, z, yaw, tol) {
    const w = Walk.w, s = Math.sin(yaw), cs = Math.cos(yaw), slope = Math.tan(c.tilt || 0);
    for (const u of c.units) {
      // points one cell apart along the outline (a thin post must not slip between them) and a sparse row down the middle
      const ux = x + s * u.off, uz = z + cs * u.off, hl = u.len / 2 - .3, hw = Math.max(.2, u.wid / 2 - .3), na = Math.max(1, Math.ceil(hl)), nb = Math.max(1, Math.ceil(hw)), top = Math.min(8, Math.ceil(u.ht));
      for (let i = -na; i <= na; i++) for (let j = -nb; j <= nb; j++) {
        if (i > -na && i < na && j > -nb && j < nb && (j || i % 3)) continue;
        const a = hl * i / na, b = hw * j / nb, px = ux + s * a + cs * b, pz = uz + cs * a - s * b, g = Town.ground(px, pz, c.y - slope * (u.off + a));
        // a kerb is fine, a fence or a wall is not; on a slope the ground is expected to follow the tilt of the vehicle
        if (g == null || Math.abs(g - c.y + slope * (u.off + a)) > tol) return false;
        const X = Math.floor(px), Z = Math.floor(pz), id = w.get(X, g, Z); if (id && w.transp[id] === 2) return false;   // water
        for (let k = 2; k < top; k += 2) if (w.solid(X, g + k, Z)) return false;
      }
    }
    return true;
  },
  inside(u, ux, uz, yaw, x, z, pad) { const s = Math.sin(yaw), c = Math.cos(yaw), dx = x - ux, dz = z - uz; return Math.abs(dx * s + dz * c) < u.len / 2 + pad && Math.abs(dx * c - dz * s) < u.wid / 2 + pad; },
  // do two units overlap: the outline points of each inside the rectangle of the other
  rects(u, ux, uz, yaw, o) {
    const s = Math.sin(yaw), c = Math.cos(yaw), hl = u.len / 2, hw = u.wid / 2, na = Math.max(1, Math.ceil(hl / 1.5));
    for (let i = -na; i <= na; i++) for (const j of [-1, 1]) { const a = hl * i / na, b = hw * j; if (this.inside(o, o.x, o.z, o.yaw, ux + s * a + c * b, uz + c * a - s * b, 0)) return true; }
    const os = Math.sin(o.yaw), oc = Math.cos(o.yaw), nb = Math.max(1, Math.ceil(o.len / 3));
    for (let i = -nb; i <= nb; i++) for (const j of [-1, 1]) { const a = o.len / 2 * i / nb, b = o.wid / 2 * j; if (this.inside(u, ux, uz, yaw, o.x + os * a + oc * b, o.z + oc * a - os * b, 0)) return true; }
    return false;
  },
  free(c, x, z, yaw) {
    this.who = null;
    const tol = 1.4 + Math.hypot(x - c.x, z - c.z) * .2;   // looking further ahead, the ground may rise or fall more
    if (!c.ghost && !this.worldFree(c, x, z, yaw, tol) && this.worldFree(c, c.x, c.z, c.yaw, 1.4)) return false;
    const s = Math.sin(yaw), cs = Math.cos(yaw), s0 = Math.sin(c.yaw), c0 = Math.cos(c.yaw);
    for (const u of c.units) {
      const ux = x + s * u.off, uz = z + cs * u.off, vx = c.x + s0 * u.off, vz = c.z + c0 * u.off;
      for (const k of Town.cars) if (k !== c) for (const o of k.units) {
        if (Math.hypot(o.x - ux, o.z - uz) > (o.len + u.len) / 2 + 1 || Math.abs(o.y - c.y) > 8) continue;
        if (this.rects(u, ux, uz, yaw, o) && !this.rects(u, vx, vz, c.yaw, o)) return false;
      }
      for (const list of [Town.ppl, Life.dogs, Fauna.list]) for (const q of list) {
        if (q.hide || q.alt > 0 || Math.abs(q.y - c.y) > 6 || Math.abs(q.x - ux) > u.len || Math.abs(q.z - uz) > u.len) continue;
        if (this.inside(u, ux, uz, yaw, q.x, q.z, 1.1) && !this.inside(u, vx, vz, c.yaw, q.x, q.z, 1.1)) { this.who = q; return false; }
      }
    }
    return true;
  },
  // ---- one step of a vehicle that is not just following its lane: driven by the player, driving back, or parked ----
  step(c, dt, p) {
    let thr = 0, st = 0;
    if (c.mode === 'you') { st = this.in[0]; thr = this.in[1]; } else if (c.mode === 'back') [thr, st] = this.pilot(c, dt);
    const top = DRIVE_TOP[c.id] || 40, v0 = c.v, you = c.mode === 'you';
    if (thr > .05) c.v += (c.v < 0 ? 70 : 22 * thr) * dt; else if (thr < -.05) c.v -= (c.v > 0 ? 70 : 14 * -thr) * dt; else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 9 * dt);
    c.v = clamp(c.v, -top * .3, top);
    let fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    // the automatic brake: look as far ahead as it takes to stop
    const sg = c.v < 0 ? -1 : 1, look = c.v * c.v / 120 + 1.5;
    if (Math.abs(c.v) > 1 && !this.free(c, c.x + fx * sg * look, c.z + fz * sg * look, c.yaw)) { c.v -= sg * Math.min(Math.abs(c.v), 60 * dt); if (this.who && you && Math.abs(v0) > 6) this.startle(this.who); }
    const rate = -st * 1.9 * clamp(c.v / 10, -1, 1) / (1 + Math.abs(c.v) / 45), ny = c.yaw + rate * dt, d = c.v * dt;
    if (d || rate) {
      if (this.free(c, c.x + Math.sin(ny) * d, c.z + Math.cos(ny) * d, ny)) { c.yaw = ny; fx = Math.sin(ny); fz = Math.cos(ny); c.x += fx * d; c.z += fz * d; }
      else if (d && this.free(c, c.x + fx * d, c.z + fz * d, c.yaw)) { c.x += fx * d; c.z += fz * d; }
      else { if (this.who && you && Math.abs(v0) > 6) this.startle(this.who); c.v = 0; }
    }
    c.dist += c.v * dt;
    // the wheels follow the ground: height from under both axles, the nose goes up and down with the slope
    const hl = c.len * .35, gf = Town.ground(c.x + fx * hl, c.z + fz * hl, c.y + 1), gr = Town.ground(c.x - fx * hl, c.z - fz * hl, c.y + 1);
    let bump = 0;
    if (gf != null && gr != null) { const gy = (gf + gr) / 2; bump = Math.abs(gy - c.y); c.y += (gy - c.y) * Math.min(1, dt * 10); c.tilt = (c.tilt || 0) + (Math.atan2(gr - gf, hl * 2) - (c.tilt || 0)) * Math.min(1, dt * 6); }
    // what the people inside think of it
    if (you) {
      const lat = Math.abs(rate * c.v), dv = Math.abs(c.v - v0) / Math.max(dt, .001);
      this.wild = Math.max(0, this.wild - .5 * dt) + dt * (Math.max(0, lat - 16) / 8 + (dv > 50 && Math.abs(v0) > 16 ? 2.5 : 0) + (bump > .45 && Math.abs(c.v) > 10 ? 3 : 0));
      this.fast = Math.abs(c.v) > top * .9 ? this.fast + dt : 0;
      if (dv > 50 && Math.abs(v0) > 20 && this.cool <= 0) Sfx.play('brake');
      if ((this.wild > 1 || this.fast > 4) && this.cool <= 0) this.scream(c);
      c.shake = Math.max(0, (c.shake || 0) - dt * 2.5);
      c.jy = c.shake > 0 ? Math.sin(Anim.t * 46) * .07 * c.shake : 0;
    } else c.jy = 0;
    Town.place(c, dt);
  },
  // everybody inside throws their hands up and says something; horses and dogs join in
  scream(c) {
    this.wild = 0; this.fast = 0; this.cool = 3.5; c.shake = 1; let n = 0, beast = null;
    for (const u of c.units) for (const o of u.crew) { if (o.inst.hip) { n++; this.scared.push({ o, t: 1.7, arms: o.inst.arms }); o.inst.arms = 5; } else beast = o; }
    if (n) { Sfx.play('eek'); toast(DRIVE_SAY[Math.floor(Math.random() * DRIVE_SAY.length)], 1900); } else if (beast) Sfx.animal(beast.it.id);
  },
  // somebody outside who nearly got in the way
  startle(q) {
    if (this.cool > 0) return; this.cool = 2.5;
    if (q.inst && q.inst.hip) { this.scared.push({ o: q, t: 1.4, arms: q.inst.arms }); q.inst.arms = 5; if (q.pause != null) q.pause = Math.max(q.pause, 1.4); Sfx.play('eek'); toast(tr('😠 Эй! Смотри, куда едешь!', '😠 Hey! Watch where you are going!'), 1900); }
    else if (q.it) Sfx.animal(q.it.id);
  },
  // the driver alone again: steer back to the lane, back up if stuck, and merge into the traffic
  pilot(c, dt) {
    if (c.route) return this.pilotRoute(c, dt);
    const lz = (c.edge ? TOWN_EDGE : TOWN_LANE)[c.dir], y0 = c.dir * Math.PI / 2;
    if (Math.abs(lz - c.z) < .3 && Math.abs(_wrap(y0 - c.yaw)) < .08) { c.z = lz; c.yaw = y0; c.y = LG; c.tilt = 0; c.mode = 'lane'; c.ghost = false; c.lost = 0; c.v = Math.max(0, c.v); return [0, 0]; }
    // boxed in for a long time (a yard behind a fence): the way out is found off-screen, so to speak
    if (c.stuck > 0 || c.rev > 0) { c.lost = (c.lost || 0) + dt; if (c.lost > 9) c.ghost = true; }
    const off = lz - c.z, d = _wrap(Math.atan2(c.dir * (8 + Math.min(30, Math.abs(off))), off) - c.yaw), st = clamp(-d * 2.5, -1, 1);
    if (c.rev > 0) { c.rev -= dt; return [-.8, -st]; }
    c.stuck = Math.abs(c.v) < .4 ? (c.stuck || 0) + dt : 0; if (c.stuck > 2) { c.stuck = 0; c.rev = 1.3; }
    return [c.v < (Math.abs(d) > .6 ? 7 : 14) ? .7 : 0, st];
  },
  // the same for a vehicle with a route (a bus, a car on a trip): back to the nearest point of its path that leads the way it faces
  pilotRoute(c, dt) {
    const R = c.route, P = R.path; let bi = 0, bd = 1e9;
    const scan = (i0, i1, st) => { for (let i = Math.max(0, i0); i < Math.min(P.n - 1, i1); i += st) { const d = Math.hypot(P.x[i] - c.x, P.z[i] - c.z) + (Math.abs(_wrap(Math.atan2(P.x[i + 1] - P.x[i], P.z[i + 1] - P.z[i]) - c.yaw)) > 1.6 ? 30 : 0); if (d < bd) { bd = d; bi = i; } } };
    scan((R.s | 0) - 60, (R.s | 0) + 300, 2); if (bd > 40) { scan(0, P.n, 8); scan(bi - 8, bi + 8, 1); }
    R.s = bi;
    const j = Math.min(P.n - 2, bi + 12);
    if (bd < 1.2 && Math.abs(_wrap(Math.atan2(P.x[bi + 1] - P.x[bi], P.z[bi + 1] - P.z[bi]) - c.yaw)) < .22) { c.mode = 'route'; c.ghost = false; c.lost = 0; c.v = Math.max(0, c.v); R.i = 0; R.at = 0; return [0, 0]; }
    if (c.stuck > 0 || c.rev > 0) { c.lost = (c.lost || 0) + dt; if (c.lost > 9) c.ghost = true; }
    const d = _wrap(Math.atan2(P.x[j] - c.x, P.z[j] - c.z) - c.yaw), st = clamp(-d * 2.5, -1, 1);
    if (c.rev > 0) { c.rev -= dt; return [-.8, -st]; }
    c.stuck = Math.abs(c.v) < .4 ? (c.stuck || 0) + dt : 0; if (c.stuck > 2) { c.stuck = 0; c.rev = 1.3; }
    return [c.v < (Math.abs(d) > .6 ? 7 : 14) ? .7 : 0, st];
  },
  // ---- every frame, after the vehicles have moved ----
  tick(dt, p) {
    this.cool -= dt;
    for (let i = this.scared.length - 1; i >= 0; i--) { const s = this.scared[i]; if ((s.t -= dt) <= 0) { if (s.o.inst.arms === 5) s.o.inst.arms = s.arms; this.scared.splice(i, 1); } }
    const u = Walk.ride;
    if (u) {
      if (Town.cars.indexOf(u.car) < 0) { Walk.ride = null; this.label = ''; return; }
      const [a, b] = this.seatAB(u, Walk.seat), [x, z] = this.world(u, a, b);
      p.x = x; p.z = z; p.y = u.y + (u.jy || 0) + (u.veh.hip + 17) / 4 - EYE; p.vy = 0; p.ground = true; p.yaw += u.yaw - this.yaw0; this.yaw0 = u.yaw;
    }
    if ((this.nearT -= dt) <= 0) {
      this.nearT = .2; const n = this.near = u ? null : this.find(p), lab = u ? 'out' : n ? (n.inst ? n.inst.id : n.u.id) + n.n : '';
      if (lab !== this.label) { this.label = lab; Walk.refreshActs(); }
    }
  },
};

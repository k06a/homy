// ---------- vehicle physics, seat law and body geometry (boarding, AI recovery & tamed dragon in 78_drive_board.js) ----------
// CONTRACT. Shared vehicle physics for both the player and Pilot (73_pilot.js):
//   - Seat & door law (Drive.board, Drive.through, Drive.doorP, Drive.cede): one way in and out of every vehicle, nobody thrown out;
//   - Body clearance (Occ.solid / Occ.carAt / Occ.footAt + Drive.poised / Drive.brink): zero duplicate collision tables;
//   - Wheel, suspension, tipping, mount & steed physics (Drive.phys, Drive.ride, Drive.pedal, Drive.tip, Drive.horse).
if (typeof _wrap === 'undefined' || !(_wrap(4) < -2)) globalThis._wrap = a => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };
const DRIVE_TOP = {};
for (const id of ['car', 'car_mini', 'car_van', 'car_fire', 'car_crane', 'car_pickup', 'car_xl', 'car_tri', 'car_monster', 'car_bus', 'tractor', 'tractor_plow', 'tractor_mower', 'combine', 'truck_dump', 'truck_plow', 'horse', 'unicorn', 'camel', 'cart_hay', 'bicycle', 'dragon', 'motorcycle', 'quad', 'golf_cart', 'kick_scooter', 'skateboard', 'longboard', 'roller_skates', 'escooter', 'scooter', 'car_tow', ...Object.keys(CAR.cat)]) {
  DRIVE_TOP[id] = VCLS[Vcls.name({ id })].top;
}
for (const id in CAR.cat) { const k = CAR.cat[id][0]; if (!TOWN_EMO[id]) TOWN_EMO[id] = TOWN_EMO[k] || '🚗'; }
const DRIVE_SAY = [
  tr('😱 Ой-ой, потише!', '😱 Whoa, slow down!'), tr('🙀 Мы так не договаривались!', '🙀 This is not what we agreed on!'),
  tr('😵 Меня укачивает!', '😵 I am getting carsick!'), tr('🫣 Держитесь!', '🫣 Hold on!'),
  tr('😆 Ещё, ещё!', '😆 Again, again!'), tr('😬 Осторожнее на поворотах!', '😬 Easy on the turns!'),
];
const SEAT_ROW = 2;
const DRIVE_STEP = 2;
const DRIVE_OUT = 4, DRIVE_SLIP = 12;   // how far up (cells) a body in blocks is simply lifted out of them; how fast one that is hung up slides off (cells a second)
const HORSE_STEP = 4, HORSE_JUMP = 6.2, HORSE_DRAFT = 6, HORSE_SWIM = 13;
const CAMEL_JUMP = 3.4, CAMEL_KNEEL = 4.8, CAMEL_T = 2.6;

const Drive = {
  dr: { tame: 0, t: 0 }, in: [0, 0], near: null, nearT: 0, label: '', wild: 0, cool: 0, fast: 0, scared: [],
  who: null, yaw0: null, tr: null, sit: 0, slid: [], halt: 0, back: null, aim: { on: 0, rev: 0, R: 0, py: 0, H: 0 }, tank: 0, _sq: 0,
  rnd(id, st = 0) {
    const sd = typeof Walk !== 'undefined' && Walk.w ? Walk.w.seed : 1;
    const tk = typeof Life !== 'undefined' ? Math.floor((Life.T || 0) * 60) : 0;
    return Sim.rnd(sd, id, tk, st + (this._sq = (this._sq + 1) & 1023));
  },
  reset() {
    Horn.reset(); this.back = null; this.in = [0, 0]; this.aim.on = this.aim.rev = 0; this.near = null; this.nearT = 0;
    this.wild = 0; this.cool = 0; this.fast = 0; this.scared = []; this.yaw0 = null; this.tr = null; this.sit = 0;
    this.slid = []; this.halt = 0; Walk.ride = null; Walk.seat = 0; this.label = ''; this._sq = 0;
  },
  local(u, x, z) { const s = Math.sin(u.yaw), c = Math.cos(u.yaw), dx = x - u.x, dz = z - u.z; return [dx * s + dz * c, dx * c - dz * s]; },
  world(u, a, b) { const s = Math.sin(u.yaw), c = Math.cos(u.yaw); return [u.x + s * a + c * b, u.z + c * a - s * b]; },
  seatAB(u, n) { const st = u.veh.seats[n]; return [(st[1] - u.it.model.size[2] / 2) / 4, st[0] / 4]; },
  steed(u) { return Veh.has(u.id, 'steed') && u.car.units.length === 1; },
  sunk(u) { if (Veh.has(u, 'dry') || this.steed(u)) return false; return this.wet(u.x, u.y + (u.veh.hip || 8) / 4 + 1, u.z); },
  solo(u) { return Veh.has(u.id, 'solo') || !!(u.veh && u.veh.glide); },
  hullBoat(c) { return !!(c && (c.boat || Veh.body(c) === 'hull' && c.mode !== 'ferry' && c.mode !== 'sea' && c.mode !== 'cop')); },
  wet(x, y, z) { const w = Walk.w, id = w.get(Math.floor(x), Math.floor(y), Math.floor(z)); return !!id && w.transp[id] === 2; },

  // ---- the one way into and out of a vehicle, and the one law of the seats ----
  door(u, seat) {
    const it = u.it; if (it.doors == null) { it.doors = 0; for (const q of it.model.parts) if (q.a && q.a.d != null) it.doors |= 1 << q.a.d; }
    if (!it.doors) return -1;
    const [a, b] = this.seatAB(u, seat); let ma = -1e9; for (let j = 0; j < u.veh.seats.length; j++) ma = Math.max(ma, this.seatAB(u, j)[0]);
    let d = (b > 0 ? 0 : 1) + (a < ma - 1 ? 2 : 0); if (!(it.doors >> d & 1)) d &= 1;
    return it.doors >> d & 1 ? d : -1;
  },
  move(u, o, n, up) {
    const x = o.sx, y = o.sy, z = o.sz;
    if (up) Town.stand(u, o, n); else Town.seat(u, o, n);
    if (x != null) { o.sl = [x - o.sx, y - o.sy, z - o.sz, 1]; if (this.slid.indexOf(o) < 0) this.slid.push(o); }
  },
  board(u, seat, k, at, q) { const d = this.door(u, seat); return { k, u, seat, at, q, t: 0, T: u.veh.sway ? CAMEL_T : d < 0 ? .6 : .95, d, m: 0 }; },
  through(B, dt, o) {
    const sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    const u = B.u, k = Math.min(1, (B.t += dt) / B.T), m = B.m = u.veh.sway ? sm((k - .33) / .34) : sm((k - .22) / .5);
    const s = B.k === 'in' ? m : 1 - m, q = B.q || this.seatP(u, B.seat), at = B.at;
    if (B.d >= 0) {
      (u.inst.dr || (u.inst.dr = [0, 0, 0, 0]))[B.d] = sm(Math.min(k / .3, (1 - k) / .3));
      const e = this.doorP(u, B.seat), f = s < .5 ? s * 2 : s * 2 - 1, A = s < .5 ? at : [e[0], at[1], e[1]], C = s < .5 ? [e[0], at[1], e[1]] : q;
      o.x = A[0] + (C[0] - A[0]) * f; o.y = at[1] + (q[1] - at[1]) * Math.max(0, s * 2 - 1); o.z = A[2] + (C[2] - A[2]) * f;
    } else { o.x = at[0] + (q[0] - at[0]) * s; o.y = at[1] + (q[1] - at[1]) * s; o.z = at[2] + (q[2] - at[2]) * s; }
    return k >= 1;
  },
  beside(u, seat, d) { const [a, b] = this.seatAB(u, seat); return this.world(u, a, (b >= 0 ? 1 : -1) * (u.wid / 2 + d)); },
  doorP(u, seat) { return this.beside(u, seat, 1); },
  seatP(u, seat) { if (Veh.plane(u)) return Plane.eye(u, seat); const [a, b] = this.seatAB(u, seat), q = this.body(u, a, b, (u.veh.hip + 18) / 4); q[1] -= EYE; return q; },
  body(u, a, b, h, o) {
    const t = u.tilt || 0, r = u.veh.sway ? 0 : u.bank || 0, sn = Math.sin(u.yaw), cs = Math.cos(u.yaw), ts = Math.sin(t), tc = Math.cos(t), bs = Math.sin(r), bc = Math.cos(r);
    const px = (u.bx || 0) / 4, xb = px + (b - px) * bc - h * bs, yh = h * bc + (b - px) * bs;
    o = o || [0, 0, 0]; o[0] = u.x + cs * xb + sn * (tc * a + ts * yh); o[1] = u.y + (u.jy || 0) + tc * yh - ts * a; o[2] = u.z - sn * xb + cs * (tc * a + ts * yh); return o;
  },
  cede(u, seat, say) {
    const o = u.occ[seat];
    if (o) {
      const no = () => { if (say) { Sfx.play('err'); toast(tr('🙅 Здесь занято, а пересесть некуда', '🙅 This seat is taken and there is nowhere to move over'), 2200); } return false; };
      if (typeof o === 'string') return no();
      const [a, b] = this.seatAB(u, seat); let free = -1, fd = 1e9;
      for (let j = 0; j < u.veh.seats.length; j++) { if (j === seat || u.occ[j]) continue; const q = this.seatAB(u, j), d = Math.hypot((q[0] - a) * SEAT_ROW, q[1] - b); if (d < fd) { fd = d; free = j; } }
      const up = free < 0 ? Town.room(u, o.sx, o.sz) : -1;
      if (up >= 0) {
        if (o.back == null) o.back = seat;
        this.move(u, o, up, 1);
        if (say) toast(u.veh.floor == null ? (TOWN_EMO[u.id] || '🛴') + tr(' Самокатчик встал сзади и едет с тобой, пока ты не сойдёшь', ' The rider stepped back on the deck and rides along until you get off') : tr('🙋 Вам уступили место', '🙋 Somebody gave you the seat'), 2600);
      } else if (free < 0) return no();
      else { if (o.back == null) o.back = seat; this.move(u, o, free); if (seat === 0) o.inst.arms = 0; }
    }
    return true;
  },
  // ---- getting out ----
  adopt(i) {
    /* (it is the same thing where it stands, not an arrival: the thing goes first, or the vehicle would find its own matter in its place, and it
       keeps the pose it stood at, whatever stands beside it: a trailer at the ball of a car, a car by its caravan) */
    const d = i.d, yaw = -(i.r * 2 + (i.h === 1 ? 1 : 0)) * Math.PI / 4; Walk.w.removeInst(i);
    const u = this.own(i.id, i.slots, i.x + d[0] / 2, i.y + (i.vo || 0) / 4, i.z + d[2] / 2, yaw, i.vo || 0, 1); if (!u) { Walk.w.addInst(i); return null; }
    if (Occ.hull(u)) { const y = Spawn.level(u, u.x, u.z); if (y != null) { u.y = y; Town.place(u, 1); } }
    if (i.on) u.inst.on = u.inst.use = i.on;
    Save.touch(); return u;
  },
  own(id, slots, x, y, z, yaw, vo, track) {
    const u = Town.unit(id, slots, x, z, yaw); if (!u) return null;
    Object.assign(u, { y, units: [u], car: u, kind: id, edge: false, vmax: 30, v: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, mode: 'park', own: { vo }, tilt: 0 });
    return track ? (Town.place(u, 1), Spawn.track(u)) : Spawn.place(u, 'must');
  },
  release(c) {
    const y = Spawn.life(c.it, c.x, c.z, { y: c.y, body: 0 }), b = c.beast || Fauna.make(c.it, c.x, c.y, c.z, c.yaw, c.inst.slots, c.own.vo);
    Object.assign(b, { x: c.x, y: y == null ? c.y : y, z: c.z, yaw: c.yaw, go: false, wait: 2.5, stuck: 0 }); b.tx = b.x; b.ty = b.y; b.tz = b.z;
    if (b.own) { b.hx = b.x; b.hy = b.y; b.hz = b.z; }
    if (Fauna.list.indexOf(b) < 0) Fauna.list.push(b);
    Town.cars.splice(Town.cars.indexOf(c), 1); Save.touch();
  },

  // ---- poise, brink and body clearance via shared Occ (71_occ.js) ----
  poise(c, x, z, yaw) {
    const o = this._po || (this._po = [0, 0, 0]), g = this._pg || (this._pg = [0, 0, 0, 0]); o[0] = c.y; o[1] = c.tilt || 0; o[2] = c.bank || 0;
    if (typeof Susp === 'undefined' || !c.it || !c.it.model) return o;
    const S = Susp.geo(c), af = S.A[0], ar = S.A[2]; if (af - ar < .5) return o;
    const t = Math.tan(o[1]), r = S.lean ? 0 : Math.tan(clamp(o[2], -1.2, 1.2)), fx = Math.sin(yaw), fz = Math.cos(yaw), al = (x - c.x) * Math.sin(c.yaw) + (z - c.z) * Math.cos(c.yaw);
    for (let i = 0; i < 4; i++) {
      const a = S.A[i], b = S.B[i]; if (S.lean && (i & 1)) { g[i] = g[i - 1]; continue; }
      const hy = c.y - t * (a + al) + r * b, h = Susp.wheel(x + fx * a + fz * b, z + fz * a - fx * b, fx, fz, hy + 1, S.fp); if (h == null) return o;
      // (a wheel over a drop hangs on its spring, it does not reach down to the ground far below: the body is not tipped over the edge
      // into the cliff it drives off, and no edge holds a vehicle back. The fall itself is the springs' and gravity's: Susp.step)
      g[i] = Math.max(h, hy - DRIVE_STEP - .5);
    }
    const yf = (g[0] + g[1]) / 2, yr = (g[2] + g[3]) / 2, bw = (S.B[1] - S.B[0] + S.B[3] - S.B[2]) / 2;
    o[0] = yr + (yf - yr) * -ar / (af - ar); o[1] = Math.atan((yr - yf) / (af - ar));
    if (!S.lean && !(c.tp > 0) && bw > .5) o[2] = Math.atan((g[1] - g[0] + g[3] - g[2]) / 2 / bw);
    return o;
  },
  poised(c, x, z, yaw, f) { const y0 = c.y, t0 = c.tilt, b0 = c.bank, q = this.poise(c, x, z, yaw); c.y = q[0]; c.tilt = q[1]; c.bank = q[2]; try { return f(); } finally { c.y = y0; c.tilt = t0; c.bank = b0; } },
  brink(c, x, z, yaw) {
    const w = Walk.w; if (!w || !this.wheels(c)) return false;
    for (const u of c.units) {
      const [ux, uz, uy, us, uc, sl] = this.upose(c, u, x, z, yaw), hl = Math.max(.3, u.len / 2 - .5), hw = Math.max(.2, u.wid / 2 - .5);
      const hk = u.hk && u.hk.dy > 0 ? u.hk : null, la = hk ? (hk.rv ? -hk.ta : hk.ta) : 0, lk = hk ? hk.dy / ((hk.rv ? -hk.hb : hk.hb) - la) : 0;
      for (const [a, b] of [[hl, -hw], [hl, hw], [-hl, -hw], [-hl, hw], [hl, 0], [-hl, 0]]) {
        const px = ux + us * a + uc * b, pz = uz + uc * a - us * b; if (!Town.loaded(px, pz)) continue;
        const gy = uy - sl * a - lk * (a - la), X = Math.floor(px), Z = Math.floor(pz);
        if (w.solid(X, Math.floor(gy) + 2, Z)) continue;
        const g = Ground.cell(w, X, Z, Math.floor(gy) + 3, Math.floor(gy) - 4);
        if (g < 0) return true;
        const id = w.get(X, g, Z); if (id && w.transp[id] === 2) return true;
      }
    }
    return false;
  },
  wheels(c) { const b = Veh.body(c) || Veh.body(c.units[0]); return !(c.boat || this.steed(c)) && (b == null || b === 'wheels' || b === 'board'); },
  _sh: [0, 0, 0, null],
  shape(c, u) {
    const T = u === c && u.veh && u.veh.tl, o = this._sh;
    if (T) { o[0] = (u.len - T[0]) / 2 - .3; o[1] = Math.max(.2, Math.min(u.wid, T[1]) / 2 - .3); o[2] = -T[0] / 2 * (T[4] || 1); o[3] = T; }
    else { o[0] = u.len / 2 - .3; o[1] = Math.max(.2, (Occ.hull(u) ? Math.max(-Occ.box(u)[2], Occ.box(u)[3]) : u.wid / 2) - .3); o[2] = 0; o[3] = null; }   // (afloat there are no wheels: the body is the hull, Occ.box, without the paddle or the oars. Measured with its paddle no kayak had room at its own jetty: it was put aside, and the last of them lay before the slipway)
    return o;
  },
  tool(u, T, ux, uz, uy, us, uc, sl, rb, soft) {
    const w = Walk.w, a0 = u.len / 2 - T[0], a1 = u.len / 2 - .3, hw = u.wid / 2 - .3, na = Math.max(2, Math.ceil(a1 - a0)), nb = Math.max(1, Math.ceil(hw)), kx = T[2] / (a1 - T[3]), sg = T[4] || 1;
    let k = 0;
    for (let i = 0; i <= na; i++) for (let j = -nb; j <= nb; j++) {
      if (i && i < na && i !== na >> 1 && j > -nb && j < nb) continue;
      const pa = a0 + (a1 - a0) * i / na, a = sg * pa, b = hw * j / nb, X = Math.floor(ux + us * a + uc * b), Z = Math.floor(uz + uc * a - us * b), gy = uy - sl * a + rb * b, y0 = Math.floor(gy), d = pa - T[3], ym = Math.floor(gy + 1 + kx * d);
      let h = y0 - 6;
      for (let Y = ym + 1; Y >= y0 - 6; Y--) { const id = w.get(X, Y, Z); if (id && w.transp[id] === 2) return -1; if (w.solid(X, Y, Z)) { h = Y + 1; break; } }
      if (h > ym + 1) return -1;
      const y1 = Math.max(h, y0); if (!Ground.clear(w, X, Z, y1, y1 + 5, soft ? 2 : 0)) return -1;
      if (h - 1 > gy) k = Math.max(k, (h - 1 - gy) / d);
    }
    return Math.min(k, kx);
  },
  lift(c, dt, up) {
    const T = c.veh && c.veh.tl; if (!T || T[4] || !c.inst || !Walk.w) return;
    const [ux, uz, uy, us, uc, sl] = this.upose(c, c, c.x, c.z, c.yaw), kx = T[2] / (c.len / 2 - .3 - T[3]);
    let k = up ? kx : this.tool(c, T, ux, uz, uy, us, uc, sl, this.rollK(c, c), 1); if (k < 0) k = kx;
    const t = Math.atan(k), h = c.inst.hd || 0; c.inst.hd = dt ? h + (t - h) * Math.min(1, dt * (t > h ? 12 : 4)) : t;
  },
  rollK(c, u) { return u === c && !(c.veh && c.veh.lean) ? Math.tan(clamp(c.bank || 0, -1.2, 1.2)) : 0; },
  upose(c, u, x, z, yaw) {
    if (u.hk) return [u.x + x - c.x, u.z + z - c.z, u.y, Math.sin(u.yaw), Math.cos(u.yaw), Math.tan(u.tilt || 0)];
    const s = Math.sin(yaw), cs = Math.cos(yaw), sl = Math.tan(c.tilt || 0); return [x + s * u.off, z + cs * u.off, c.y - sl * u.off, s, cs, sl];
  },
  inside(u, ux, uz, yaw, x, z, pad) { const s = Math.sin(yaw), c = Math.cos(yaw), dx = x - ux, dz = z - uz; return Math.abs(dx * s + dz * c) < u.len / 2 + pad && Math.abs(dx * c - dz * s) < u.wid / 2 + pad; },
  rects(u, ux, uz, yaw, o) {
    const s = Math.sin(yaw), c = Math.cos(yaw), os = Math.sin(o.yaw), oc = Math.cos(o.yaw), hl = u.len / 2, hw = u.wid / 2, ol = o.len / 2, ow = o.wid / 2;
    const na = Math.max(1, Math.ceil(hl / 1.5)), nb = Math.max(1, Math.ceil(o.len / 3));
    for (let i = -na; i <= na; i++) for (let j = -1; j <= 1; j += 2) { const a = hl * i / na, b = hw * j, dx = ux + s * a + c * b - o.x, dz = uz + c * a - s * b - o.z; if (Math.abs(dx * os + dz * oc) < ol && Math.abs(dx * oc - dz * os) < ow) return true; }
    for (let i = -nb; i <= nb; i++) for (let j = -1; j <= 1; j += 2) { const a = ol * i / nb, b = ow * j, dx = o.x + os * a + oc * b - ux, dz = o.z + oc * a - os * b - uz; if (Math.abs(dx * s + dz * c) < hl && Math.abs(dx * c - dz * s) < hw) return true; }
    return false;
  },
  // blocks have come over it: deeper in the body than a touch, which it drives off by itself (OCC_TOUCH, Occ.leaves asked of the pose it stands in)
  caught(c) { return this.buried(c, c.x, c.z, c.yaw, 1, 1); },
  buried(c, x, z, yaw, soft, leave) { return !!Occ.solid(c, x, z, yaw, { soft, slack: DRIVE_STEP + 1, leave }); },   // (leave: on the way to that pose from where it stands, Occ.leaves)
  // folded into Occ (71_occ.js): arrow properties keep Pilot callers working with zero duplicate body/world scans
  _occOk: (c, x, z, yaw, air) => !Occ.solid(c, x, z, yaw, { soft: 1, slack: DRIVE_STEP + 1 }) && (air || !Drive.brink(c, x, z, yaw)),
  free: (c, x, z, yaw) => {
    Drive.who = null;
    if ((!c.ghost || Occ.ready(c)) && !Drive.poised(c, x, z, yaw, () => Drive._occOk(c, x, z, yaw, false)) && Drive.poised(c, c.x, c.z, c.yaw, () => Drive._occOk(c, c.x, c.z, c.yaw, false))) return false;
    const k = Occ.carAt(c, x, z, yaw);
    if (k && (!Occ.carAt(c, c.x, c.z, c.yaw) || Math.hypot(k.x - x, k.z - z) < Math.hypot(k.x - c.x, k.z - c.z) - .02)) return false;
    const q = Occ.footAt(c, x, z, yaw, -.6);
    if (q && !Occ.footAt(c, c.x, c.z, c.yaw, -.6)) { Drive.who = q; return false; }
    return true;
  },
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
  // out of the blocks it is in, by the shortest way: onto its wheels where it stands; up a step or two (blocks that came under it); to the
  // nearest free pose beside it; only then up to wherever it is free (ground that came back over it). Straight up alone put a car that
  // was caught in the foot of a monument onto a ledge 13 cells over the street
  unstick(c) {
    if (this.settle(c)) return true;
    const p0 = [c.y, c.tilt, c.bank];
    c.tilt = 0; if (!c.veh.lean) c.bank = 0;
    for (let k = 1; k <= DRIVE_OUT; k++) { c.y = Math.floor(p0[0]) + k; if (!this.buried(c, c.x, c.z, c.yaw, 1)) { c.vy = c.tw = c.bw = 0; c.sg = null; return true; } }
    [c.y, c.tilt, c.bank] = p0;
    if (Occ.fit(c, { R: 12, turn: 0 })) { if (!c.veh.lean) c.bank = 0; c.vy = c.tw = c.bw = 0; c.sg = null; c.air = 0; return true; }
    const y0 = c.y; c.tilt = 0; if (!c.veh.lean) c.bank = 0; c.tw = c.bw = 0; c.sg = null;
    for (let k = 1; y0 + k < LSY; k++) { c.y = Math.floor(y0) + k; if (!this.buried(c, c.x, c.z, c.yaw, 1)) { c.vy = 0; return true; } }
    c.y = y0; return false;
  },

  // hung up: the body lies on something (a ledge, a crown, a rail) and no wheel reaches the ground. Nothing holds it there but that one
  // edge, so it slides off to the side where it can go down soonest (c.hu: that side, looked for twice a second), and falls on
  slip(c, dt) {
    // (one that still makes its way is not hung up: its driver takes it off the edge)
    const P = c.huP; if (!P || Math.hypot(c.x - P[0], c.z - P[1]) > .4) { c.huP = [c.x, c.z]; c.huW = 0; return; }
    if ((c.huW += dt) < .6) return;
    if (!c.hu || (c.hu[2] -= dt) <= 0) {
      c.hu = [0, 0, .5]; const n = 16;
      find: for (let r = 1; r <= 16; r++) for (let k = 0; k < n; k++) {
        const a = c.yaw + Math.PI / 2 * (k & 1 ? -1 : 1) + (k >> 1) * TAU / n, ux = Math.sin(a), uz = Math.cos(a), y = c.y; c.y = y - 1; const free = !this.buried(c, c.x + ux * r, c.z + uz * r, c.yaw, 1); c.y = y;
        if (free) { c.hu = [ux, uz, .5]; break find; }
      }
    }
    const [ux, uz] = c.hu, d = DRIVE_SLIP * dt;
    if (ux || uz) { if (!this.buried(c, c.x + ux * d, c.z + uz * d, c.yaw, 1)) { P[0] = c.x += ux * d; P[1] = c.z += uz * d; return; } c.hu[2] = 0; }
    if ((c.huT = (c.huT || 0) + dt) > 2) { c.huT = 0; if (Occ.fit(c, { R: 24, dy: LSY, turn: 0 })) c.sg = null; }   // no side to slide off to: the nearest free place on the ground
  },

  // ---- forgiving driving and shared wheel physics ----
  // The bumper. A body is checked from DRIVE_STEP + 1 cells over its floor (Occ.slack: the belly clears a crest), so a fence or a wall of
  // exactly that height went under the nose until the wheels met it, 0.8 m further and faster. At the leading end (sg: 1 ahead, -1 astern)
  // the cell right over a step the wheels climb is a wall as well; leaves and cloth are not (soft)
  bump(c, x, z, yaw, sg) {
    const w = Walk.w, [ux, uz, uy, us, uc, sl] = this.upose(c, c, x, z, yaw), [hl, hw, sh] = this.shape(c, c), a = sh + sg * hl, nb = Math.max(1, Math.ceil(hw)), by = Math.round(uy - sl * a) + DRIVE_STEP;
    for (let j = -nb; j <= nb; j++) { const b = hw * j / nb; if (Ground.hit(w, Math.floor(ux + us * a + uc * b), Math.floor(uz + uc * a - us * b), by, by + 1, 2) >= 0) return true; }
    return false;
  },
  glide(c, ny, d, dt, b) {
    if (!c.ghost && (c.mode === 'you' || (c.buT = (c.buT || 0) - dt) <= 0) && this.caught(c)) this.unstick(c); if (c.buT <= 0) c.buT = .25;
    const air = c.air > .05; let stuck = null;
    const groundOk = (x, z, yaw) => !Susp.wall(c, x, z, yaw) && this.poised(c, x, z, yaw, () => !Occ.solid(c, x, z, yaw, { soft: 1, slack: DRIVE_STEP + 1, leave: 1 }) && !(d && this.bump(c, x, z, yaw, d < 0 ? -1 : 1)));
    const ok = (x, z, yaw) => c.ghost && !Occ.ready(c) || (air || groundOk(x, z, yaw)) && !this.buried(c, x, z, yaw, 1, 1) || !air && (stuck == null ? (stuck = !groundOk(c.x, c.z, c.yaw)) : stuck) && !this.buried(c, x, z, yaw, 0, 1);
    const fx = Math.sin(ny + (b || 0)), fz = Math.cos(ny + (b || 0));
    if (d && !c.ghost) Crash.crush(c, c.x + fx * d, c.z + fz * d, ny, d < 0 ? -1 : 1);
    if (ok(c.x + fx * d, c.z + fz * d, ny)) { c.yaw = ny; c.x += fx * d; c.z += fz * d; c.scrape = 0; return; }
    if (!d) return;
    if (!c.ghost && c.mode !== 'you' && this.caught(c)) { this.unstick(c); c.buT = .25; return; }
    const h = c.ghost ? 0 : Crash.hit(c, c.x + fx * d, c.z + fz * d, ny);
    if (h === 1 && ok(c.x + fx * d, c.z + fz * d, ny)) { c.yaw = ny; c.x += fx * d; c.z += fz * d; c.scrape = 0; return; }
    if (h === 2) return;
    const sg = d < 0 ? Math.PI : 0, tries = [[fx * d, 0], [0, fz * d]];
    for (const a of [.25, -.25, .6, -.6, 1, -1]) tries.push([Math.sin(ny + a) * d * Math.cos(a), Math.cos(ny + a) * d * Math.cos(a)]);
    tries.sort((p, q) => (q[0] * fx + q[1] * fz) * Math.sign(d) - (p[0] * fx + p[1] * fz) * Math.sign(d));
    const ad = Math.max(Math.abs(d), 3 * dt); tries.push([fz * ad, -fx * ad], [-fz * ad, fx * ad]);
    for (const [ex, ez] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if ((ex * fx + ez * fz) * Math.sign(d) > -.8) tries.push([ex * ad, ez * ad, 1]);
    for (const [mx, mz, esc] of tries) {
      if (Math.hypot(mx, mz) < Math.abs(d) * .08) continue;
      const side = esc || Math.abs(mx * fx + mz * fz) < 1e-6;
      if (side) { const l = Math.hypot(mx, mz), ux = mx / l, uz = mz / l, g = Math.sign(d) * 2.5; if (![1.5, 3, 5].some(k => ok(c.x + ux * k + fx * g, c.z + uz * k + fz * g, c.yaw))) continue; }
      const want = side ? c.yaw : Math.atan2(mx, mz) + sg, yaw = c.yaw + clamp(_wrap(want - c.yaw), -2.4 * dt, 2.4 * dt);
      if (ok(c.x + mx, c.z + mz, yaw)) { c.x += mx; c.z += mz; c.yaw = yaw; }
      else if (ok(c.x + mx, c.z + mz, c.yaw)) { c.x += mx; c.z += mz; }
      else continue;
      c.v *= 1 - Math.min(.9, dt * (side || (mx * fx + mz * fz) / d < .3 ? 5 : .8));
      return;
    }
    if (ok(c.x, c.z, ny)) c.yaw = ny;
    c.v *= 1 - Math.min(1, dt * 6);
  },
  shove(c, dt, v0, ai) {
    const sp = Math.abs(c.v), s = Math.sin(c.yaw), cs = Math.cos(c.yaw), lat0 = Math.max(6, sp * .8) * dt, fwd0 = c.v * dt * .7, done = new Set(), mc = Vcls.get(c).m;
    for (const u of c.units) {
      for (const k of Town.cars) if (k !== c && !done.has(k) && k.mode !== 'call' && !Veh.dragon(k)) for (const o of k.units) {
        if (Math.hypot(o.x - u.x, o.z - u.z) > (o.len + u.len) / 2 + 1 || Math.abs(o.y - c.y) > 8 || !this.rects(u, u.x, u.z, u.yaw, o)) continue;
        if (!c.ghost && !k.ghost) Dent.meet(c, u, k, o);
        const mk = Vcls.get(k).m, sh = Math.min(1.8, Math.max(.1, 2 * mc / (mc + mk))), lat = lat0 * sh, fwd = fwd0 * sh;
        const side = (o.x - u.x) * cs - (o.z - u.z) * s >= 0 ? 1 : -1, dx = cs * side * lat + s * fwd, dz = -s * side * lat + cs * fwd;
        if (k.ghost || !this.buried(k, k.x + dx, k.z + dz, k.yaw, 1) || this.buried(k, k.x, k.z, k.yaw, 1)) { k.x += dx; k.z += dz; }
        if ((k.mode === 'lane' || k.mode === 'route' && !Town.onWay(k))) { k.mode = 'back'; k.stuck = 0; k.rev = 0; k.lost = 0; Net.touch(k); if (sp > 6 && !ai && this.cool <= 0) { this.cool = 2.5; Horn.toot(k); toast((TOWN_EMO[k.id] || '🚗') + tr(' Эй, полегче!', ' Hey, easy there!'), 1500); } }
        k.v *= 1 - Math.min(1, dt * 4); c.v *= 1 - Math.min(1, dt * 2 * mk / (mc + mk)); Town.place(k, 0); if (k.mineT) Net.touch(k); done.add(k); break;
      }
      for (const list of [Town.ppl, Life.dogs, Fauna.list, Folk.list]) for (const q of list) {
        if (q.hide || q.alt > 0 || Math.abs(q.y - c.y) > 6 || Math.abs(q.x - u.x) > u.len || Math.abs(q.z - u.z) > u.len || !this.inside(u, u.x, u.z, u.yaw, q.x, q.z, 1.2)) continue;
        const side = (q.x - u.x) * cs - (q.z - u.z) * s >= 0 ? 1 : -1; q.x += cs * side * lat0 * 1.4 + s * fwd0; q.z += -s * side * lat0 * 1.4 + cs * fwd0;
        if (Math.abs(v0) > 6 && !ai) this.startle(q);
      }
    }
  },
  input(mx, mz, dt) {
    const u = Walk.ride, c = u && (u.car || u), J = Walk.joy, jx = J[0], jy = -J[1], m = Math.hypot(jx, jy), A = this.aim;
    if (!c || this.tank || Walk.seat !== 0 || Veh.has(c, 'fly') || !(m >= AIM.dead)) { A.on = A.rev = 0; this.in[0] = mx; this.in[1] = mz; return; }
    const top = BigMap.scr();
    if (!A.on) { A.on = 1; A.R = Walk.p.yaw; A.py = c.yaw; }
    const H = A.H = Aim.head(top ? Math.PI : A.R, jx, jy), rate = dt > 0 ? _wrap(c.yaw - A.py) / dt : 0; A.py = c.yaw;
    const r = Aim.pedals(_wrap(H - c.yaw), m, c.v || 0, this.hullBoat(c) ? c.vmax || 12 : Vcls.get(c).top, rate, this.spins(c), A);
    this.in[0] = r[0]; this.in[1] = r[1];
  },
  spins(c) { const u = c.units[0]; return this.hullBoat(c) || !!c.veh.glide || !!(u && this.steed(u) && !c.veh.off); },
  step(c, dt, p) {
    if (Veh.dragon(c)) return this.fly(c, dt, p);
    if (Veh.plane(c)) return Plane.fly(c, dt, p);
    if (this.hullBoat(c)) return Boat.step(c, dt, p);
    if (c.veh.glide) return Glide.step(c, dt);
    if ((this.steed(c) || c.veh.off && c.units.length === 1) && (c.mode === 'you' || c.hq)) return this.horse(c, dt);
    let thr = 0, st = 0;
    if (c.mode === 'you') { st = this.in[0]; thr = this.in[1]; if (this.halt || c.arm && Arm.busy(c)) { if (!this.halt && (thr || st)) Arm.warn(); st = 0; thr = Math.abs(c.v) < .4 ? 0 : c.v > 0 ? -1 : 1; } }
    else if (c.mode === 'back') {
      [thr, st] = this.pilot(c, dt);
      const sg = Math.abs(c.v) > .3 ? Math.sign(c.v) : Math.sign(thr), look = c.v * c.v / (2 * Vcls.get(c).brk) + 2, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      if (sg && !c.ghost && !c.um && !this.free(c, c.x + fx * sg * look, c.z + fz * sg * look, c.yaw)) thr = Math.abs(c.v) > .3 ? -sg : 0;
    }
    const top = Vcls.get(c).top, v0 = c.v, you = c.mode === 'you', rate = this.phys(c, thr, st, dt);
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
  phys(c, thr, st, dt) {
    const w = Walk.w; if (!w || !(c.mode === 'you' || Walk.ride && Walk.ride.car === c)) return this.physIn(c, thr, st, dt);
    const sg = w.sg; w.sg = 1; try { return this.physIn(c, thr, st, dt); } finally { w.sg = sg; }
  },
  physIn(c, thr, st, dt) {
    const K = Vcls.get(c), v0 = c.v, you = c.mode === 'you', air = c.air > .05, sub = !c.ghost && this.wet(c.x, c.y + 1.5, c.z);
    if (sub) { thr = 0; st = 0; c.v *= Math.exp(-2.5 * dt); c.nq = 0; }
    if (c.rl) { thr = 0; st = 0; } else if (!air) this.pedal(c, K, thr, dt); else c.v -= c.v * Math.min(1, dt * .05);
    let rate = c.rl ? 0 : Kin.drive(c, st, dt); if (air) rate = 0; const b = air ? 0 : c.kb, d = c.v * dt;
    this.turn(c, st, rate, dt); if (!c.rl && (!air || c.tp > 0)) this.tip(c, rate, dt);
    const n = c.rl ? 0 : Math.max(1, Math.ceil(Math.abs(d) / .8));
    for (let i = 0; i < n; i++) this.glide(c, c.yaw + rate * dt / n, c.v * dt / n, dt / n, b);
    if (you || Math.abs(c.v) > 1) this.shove(c, dt, v0, !you);
    c.dist += c.v * dt;
    if (!(c.rl && Roll.step(c, dt))) this.ride(c, rate, v0, dt);
    Ice.load(c, dt);
    return rate;
  },
  ride(c, rate, v0, dt) {
    if (!dt) return;
    c.bump = 0;
    const S = Susp.geo(c), G = c.sgN || (c.sgN = [0, 0, 0, 0]), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    const still = Math.abs(c.v) < .05 && !c.air && Math.abs(c.vy || 0) + Math.abs(c.tw || 0) + Math.abs(c.bw || 0) < .03 && c.sg;
    c.rest = still ? (c.rest || 0) + dt : 0;
    if (c.rest > .6) { if ((c.slT = (c.slT || 0) - dt) > 0) return; c.slT = .3; }
    if (c.sg && (c.sgx == null || Math.hypot(c.x - c.sgx, c.z - c.sgz) > Math.abs(c.v) * dt * 2 + 1.5)) c.sg = null;
    c.sgx = c.x; c.sgz = c.z;
    if (!Susp.sample(c, S, G)) {
      c.sg = null; c.air = (c.air || 0) + dt; if (c.ghost) return;
      c.vy = Drop.v(c.vy, dt);
      if (this.wet(c.x, c.y + .5, c.z)) {
        c.vy = Math.max(c.vy, -2.5); c.tilt = (c.tilt || 0) + (.32 - (c.tilt || 0)) * Math.min(1, dt * 1.2); c.tw = 0;
        if (this.rnd('sub:' + (c.seed | 0), 1) < dt * 10) { const top = this.horseSurf(c.x, c.z, c.y); if (top != null) Splash.bubbles(c.x, c.y + 2, c.z, top, 2, 1.5); }
      }
      const y1 = c.y + c.vy * dt, hl = c.len * .35; let g = null;
      for (let k = -1; k <= 1; k++) { const q = Ground.drop(c.x + fx * hl * k, c.z + fz * hl * k, c.y + 1, 72); if (q != null && q <= c.y + 1 && (g == null || q > g)) g = q; }
      if (g != null && g >= y1) { if (c.vy < -25) { c.shake = 1; Sfx.play('step', c); } c.y = g; c.vy = 0; c.air = 0; } else c.y = y1;
      return;
    }
    const y0 = c.y, t0 = c.tilt || 0, b0 = c.bank || 0, vy0 = c.vy || 0, air0 = c.air || 0, ax = clamp((c.v - v0) / dt, -120, 120);
    const hit = Susp.step(c, S, G, c.air > .05 ? 0 : ax, rate * c.v, dt);
    if (air0 > .15 && !c.air) { const k = -vy0; if (k > 10) { c.shake = Math.min(1, k / 45); Sfx.play('step', c); } c.bump = Math.max(c.bump, k / 30); }
    c.bump = Math.max(c.bump, hit / 25);
    if (!c.ghost && (Math.abs(c.y - y0) > 1e-4 || Math.abs(c.tilt - t0) > 1e-5 || Math.abs((c.bank || 0) - b0) > 1e-5) && this.buried(c, c.x, c.z, c.yaw, 1)) {
      // (what touched it before holds nobody up, but the springs press nobody who only touches into the blocks: on a steep bank a car sank through its side)
      const y1 = c.y, t1 = c.tilt, b1 = c.bank, in1 = this.caught(c); c.y = y0; c.tilt = t0; if (!S.lean) c.bank = b0;
      if (this.caught(c) || !in1 && this.buried(c, c.x, c.z, c.yaw, 1)) { c.y = y1; c.tilt = t1; if (!S.lean) c.bank = b1; } else { const hung = c.air > .5; c.vy = hung ? 0 : Math.min(0, c.vy); c.tw = 0; c.bw = 0; if (hung) this.slip(c, dt); }
    }
    if (c.veh.tl) this.lift(c, dt, c.mode === 'farm' && !c.fon);
  },
  pedal(c, K, thr, dt) {
    c.ped = thr;
    const N = K.nos, k = Walk.keys, on = !!(N && c.mode === 'you' && Walk.ride && Walk.ride.car === c && Walk.seat === 0 && (k.nitro || k.Space) && thr > .05 && c.v > 1 && c.nq > .02);
    if (N) { c.nq = c.nq == null ? 1 : clamp(c.nq + (on ? -dt / N[2] : dt / N[3]), 0, 1); if (on && !c.nos) Sfx.play('swish', c); c.nos = on; this.nosBar(c); }
    const top = K.top * (on ? N[1] : 1), f = 1 - .5 * Math.min(1, Math.abs(c.v) / top) ** 2, acc = K.acc * (on ? 1 + N[0] : 1);
    const kp = KICK_VEH[c.id], kd = kp ? Kick.step(c.kk || (c.kk = Kick.make()), kp, c.v, Math.max(0, thr), dt) : 0; if (kp) c.kq = 1;
    if (c.v > top) c.v = Math.max(top, c.v - (thr < -.05 ? K.brk : 14) * dt);
    else {
      if (thr > .05) c.v = c.v < 0 ? Math.min(0, c.v + K.brk * Math.min(1, thr) * dt) : kp ? Math.max(0, c.v + kd - 1.2 * dt) : c.v + acc * f * thr * dt;
      else if (thr < -.05) c.v = c.v > 0 ? Math.max(0, c.v - K.brk * Math.min(1, -thr) * dt) : c.v - K.acc * .6 * f * -thr * dt;
      else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 9 * dt);
      c.v = clamp(c.v, -K.top * .3, top);
    }
    if (on) this.flames(c);
  },
  nosBar(c) {
    const a = Walk.hud && $('#acts', Walk.hud), b = a && a._n && a._n[3]; if (!b || b.dataset.hold !== 'nitro') return;
    const q = Math.round(c.nq * 20) * 5; if (b._q === q) return; b._q = q;
    b.style.background = `linear-gradient(to top, rgba(255,120,30,.75) ${q}%, rgba(40,40,46,.85) ${q}%)`; b.classList.toggle('off', q < 5);
  },
  flames(c) {
    const w = Walk.w, ids = this._fl || (this._fl = [w.bid(MAT.flame, '#ffd23e'), w.bid(MAT.flame, '#ff8a2a'), w.bid(MAT.glow, '#6fc3ff')]);
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), fk = 'nos:' + (c.seed | 0), r = s => this.rnd(fk, s) - .5;
    for (const sd of c.veh.lean ? [0] : [-.25, .25]) {
      const x = c.x - fx * (c.len / 2 + .3) + fz * c.wid * sd, z = c.z - fz * (c.len / 2 + .3) - fx * c.wid * sd, v = c.v * .55;
      for (let i = 0; i < 3; i++) {
        Crash.dust(x - .5 + r(i * 6) * .4, c.y + 1.2 + r(i * 6 + 1) * .3, z - .5 + r(i * 6 + 2) * .4, ids[(this.rnd(fk, i * 6 + 3) * 3) | 0], fx * v - fx * 14 + r(i * 6 + 4) * 3, r(i * 6 + 5) * 2 + 1, fz * v - fz * 14 + r(i * 6 + 4) * 3, .16 + this.rnd(fk, 20 + i) * .14, .8, -2);
      }
    }
  },
  tip(c, rate, dt) {
    const T = Kin.tip(c); if (!T) return;
    let ph = c.tp || 0, om = c.tpw || 0;
    const a = c.v * rate + KIN_G * Math.sin(c.gsl || 0);
    if (ph <= 0) c.ts = a >= 0 ? 1 : -1;
    const al = a * c.ts, cs = Math.cos(ph), sn = Math.sin(ph), acc = (al * (T.h * cs + T.d * sn) - KIN_G * Math.cos(c.gsl || 0) * (T.d * cs - T.h * sn)) / (T.k2 + T.d * T.d + T.h * T.h);
    if (ph > 0 || acc > 0) { om += acc * dt; ph += om * dt; }
    if (ph <= 0) { if (om < -1.2) { Sfx.play('step', c); c.shake = Math.max(c.shake || 0, .4); } ph = 0; om = 0; }
    if (ph > 0 && (ph > Math.atan2(T.d, T.h) + .03 && om > 0 || Math.abs((c.gsl || 0) + ph * c.ts) > 1.1 || c.air > .05)) return Roll.start(c, T, ph, om);
    if (ph || c.tp) { c.bank = (c.gsl || 0) + ph * (c.ts || 1); c.bx = ph ? -(c.ts || 1) * T.w * 4 : 0; c.bp = 0; c.bw = 0; }
    c.tp = ph; c.tpw = om;
  },
  turn(c, st, rate, dt) {
    c.steer = (c.steer || 0) + (clamp(st, -1, 1) - (c.steer || 0)) * Math.min(1, dt * 7);
    if (c.veh.lean) c.bank = (c.bank || 0) + (clamp(Math.atan(rate * c.v / 62), -.6, .6) - (c.bank || 0)) * Math.min(1, dt * 5);
  },
  stride(u, v, dt) {
    const a = Math.abs(v), mv = a > .5;
    u.gait += ((mv ? Math.min(2, 1 + a / 30) : 0) - u.gait) * Math.min(1, dt * 6);
    u.sc = (u.sc == null ? Anim.t : u.sc) + dt * (mv ? clamp(.8 + a / 12, 1, 3) : 1);
    const ph = TAU * (u.sc + u.ph) / (u.veh.per || 1.2), g = Math.min(1, u.gait), sb = Math.sin(ph);
    if (!u.veh.sway) return -.15 * g * (1 - sb * sb);
    u.bank = (.085 - .03 * Math.min(1, a / 33)) * g * sb;
    return -.3 * g * (1 - sb * sb);
  },
  paced(u, dt) {
    const v = dt > 0 && u.px != null ? Math.hypot(u.x - u.px, u.z - u.pz) / dt : 0; u.px = u.x; u.pz = u.z; u.dv = (u.dv || 0) + (Math.min(v, 60) - (u.dv || 0)) * Math.min(1, dt * 5);
    this.stride(u, u.dv, dt);
    if (!u.veh.sway) return;
    const g = Ground.at(u.x, u.z, u.y + CAMEL_KNEEL + 1); u.inst.act = g == null || u.dv > 2 ? 0 : clamp((g - u.y - 2) / (CAMEL_KNEEL - 2), 0, 1);
  },
  kneel(u, kn, down) { u.inst.act = kn; u.jy = (u.hv || 0) - kn * CAMEL_KNEEL; u.tilt = Math.sin(kn * Math.PI) * (down ? .25 : .2); u.bank = 0; u.gait = 0; },
  horseFits(c, x, z, yaw, y) {
    const w = Walk.w, fx = Math.sin(yaw), fz = Math.cos(yaw), hl = c.len / 2 - 1.5, y0 = Math.floor(y + 1e-6), y1 = Math.floor(y + 8 - 1e-6);
    for (let i = -2; i <= 2; i++) {
      const px = x + fx * hl * i / 2, pz = z + fz * hl * i / 2, x0 = Math.floor(px - 1.1), x1 = Math.floor(px + 1.1 - 1e-6), z0 = Math.floor(pz - 1.1), z1 = Math.floor(pz + 1.1 - 1e-6);
      for (let Y = y0; Y <= y1; Y++) for (let Z = z0; Z <= z1; Z++) for (let X = x0; X <= x1; X++) if (w.solid(X, Y, Z)) return false;
    }
    return true;
  },
  horseSurf(x, z, y) {
    const w = Walk.w, X = Math.floor(x), Z = Math.floor(z);
    for (let Y = Math.floor(y) + 12; Y >= Math.floor(y); Y--) { const id = w.get(X, Y, Z); if (id && w.transp[id] === 2) { const h = Sea.h(x, z); return Y + 1 + (h > 0 ? h : 0); } }
    return null;
  },
  horse(c, dt) {
    const you = c.mode === 'you', O = c.veh.off, v0 = c.v; let st = 0, thr = 0;
    if (you) { st = this.in[0]; thr = this.in[1]; if (this.halt) { st = 0; thr = Math.abs(c.v) < .4 ? 0 : c.v > 0 ? -1 : 1; } }
    this.pedal(c, Vcls.get(c), thr, dt);
    if (!this.horseFits(c, c.x, c.z, c.yaw, c.y)) { for (let i = 1; i < 40; i++) if (this.horseFits(c, c.x, c.z, c.yaw, Math.floor(c.y) + i)) { c.y = Math.floor(c.y) + i; break; } }
    const surf = this.horseSurf(c.x, c.z, c.y), swim = !O && surf != null && surf - c.y > HORSE_DRAFT - (c.swim ? 1 : 0);
    if (swim && !c.swim && Math.abs(c.v) + Math.abs(c.vy || 0) > 6) Splash.at(c.x, surf, c.z, .35 + (Math.abs(c.v) + Math.abs(c.vy || 0)) / 45); c.swim = swim;
    if (swim) { c.v = clamp(c.v, -5, HORSE_SWIM); c.gnd = false; }
    this.jq = Math.max(0, (this.jq || 0) - dt);
    if (you && !O && this.jq > 0 && c.gnd && !this.halt) { c.vy = Math.sqrt(2 * GRAV * (c.veh.sway ? CAMEL_JUMP : HORSE_JUMP)); c.gnd = false; this.jq = 0; Sfx.play('step', c); }
    if (swim) c.vy = (c.vy || 0) + (clamp((surf - HORSE_DRAFT - c.y) * 7, -12, 12) - (c.vy || 0)) * Math.min(1, dt * 5); else c.vy = Drop.v(c.vy, dt);
    c.hv = c.hv || 0;
    const rate = O ? Kin.drive(c, st, dt) * (c.gnd ? 1 : .5) : -st * 2.3 / (1 + Math.abs(c.v) / 45) * (c.gnd || swim ? 1 : .5), ny = c.yaw + rate * dt;
    this.turn(c, st, rate, dt);
    if (this.horseFits(c, c.x, c.z, ny, c.y)) c.yaw = ny;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), n = Math.max(1, Math.ceil(Math.max(Math.abs(c.v), Math.abs(c.vy)) * dt / .4)), h = dt / n, hl = c.len / 2 - 1.5, sg = c.v < 0 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const d = c.v * h, nx = c.x + fx * d, nz = c.z + fz * d;
      if (d) {
        let ok = false;
        const s2 = O ? this.horseSurf(nx + fx * sg * hl, nz + fz * sg * hl, c.y) : null;
        if (s2 != null && s2 - c.y > O.wade) { c.v *= 1 - Math.min(1, h * 8); ok = true; }
        else if (this.horseFits(c, nx, nz, c.yaw, c.y)) { c.x = nx; c.z = nz; ok = true; }
        else for (let s = 1, lim = swim ? HORSE_DRAFT + 2 : c.gnd ? (O ? O.step : HORSE_STEP) : 2; s <= lim && !ok; s++) {
          if (!this.horseFits(c, c.x, c.z, c.yaw, c.y + s)) break;
          if (this.horseFits(c, nx, nz, c.yaw, c.y + s)) { c.x = nx; c.z = nz; c.y = Math.floor(c.y + 1e-6) + s; c.hv -= s; c.vy = clamp(c.vy, 0, 10); if (s > 2 && !swim) c.v *= .8; ok = true; }
        }
        if (!ok) c.v *= 1 - Math.min(1, h * (c.gnd ? 8 : 2));
      }
      const yy = c.y + c.vy * h;
      if (this.horseFits(c, c.x, c.z, c.yaw, yy)) { c.y = yy; if (c.vy < 0) c.gnd = false; }
      else { if (c.vy < 0) { c.y = Math.ceil(yy - 1e-9); if (!c.gnd && c.vy < -12) Sfx.play('step', c); c.gnd = true; } c.vy = 0; }
    }
    c.dist += c.v * dt; if (you) this.shove(c, dt, v0);
    const gf = Ground.at(c.x + fx * hl, c.z + fz * hl, c.y + 1), gr = Ground.at(c.x - fx * hl, c.z - fz * hl, c.y + 1);
    let vo = 0, tilt = -Math.atan2(c.vy, Math.max(20, Math.abs(c.v))) * .8;
    if (swim) tilt = -.1 + Math.sin(Anim.t * 3) * .04;
    else if (c.gnd) { const a = gf == null ? c.y - 4 : Math.min(gf, c.y), b = gr == null ? c.y - 4 : Math.min(gr, c.y); vo = clamp((a + b) / 2 - c.y, -2, 0); tilt = Math.atan2(b - a, hl * 2); }
    c.hv += (vo - c.hv) * Math.min(1, dt * 9); c.tilt = (c.tilt || 0) + (clamp(tilt, -.6, .6) - (c.tilt || 0)) * Math.min(1, dt * 7);
    c.jy = c.hv; c.hq = !c.gnd || you ? 1 : 0; if (!c.hq) { c.jy = 0; c.hv = 0; }
    Town.place(c, dt); if (c.gnd) Ice.load(c, dt);
    if (Math.abs(rate) > .3 && Math.abs(c.v) <= .5) c.gait += (.7 - c.gait) * Math.min(1, dt * 12);
  },
  dragon(x, y, z, yaw, sl) {
    const u = Town.unit('dragon', sl ? sl === 1 ? null : sl : this.dr.sl ? JSON.parse(this.dr.sl) : null, x, z, yaw); if (!u) return null; u.bp = 20; u.bank = 0;
    Object.assign(u, { y, units: [u], car: u, kind: 'dragon', edge: false, vmax: 40, v: 0, vy: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, mode: 'pet', pet: 'come', petT: 80 + this.rnd('drg', 1) * 50, tilt: 0, gait: 1, dir: 1, seed: 1 });
    return Spawn.track(u);
  },
};

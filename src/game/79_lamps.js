// ---------- the lamps of the vehicles and the head torches of the runners ----------
// Every vehicle with lamps (the cars of CAR, build/items/71_cars.mjs, and any hand-made vehicle with head lights or tail lights) works them
// the same way, whoever drives it, the player or a driver of the game (Pilot), and from the same inputs: the pedals (c.ped, Drive.pedal),
// the wheel (c.steer), the way the driver follows (c.lw, c.ls, Pilot.drive), the speed.
//  - head lights and the tail lights with them: on with the engine where it is dark (dusk, night, a thick rain) or under a roof (a tunnel,
//    a car park); in daylight the head lights burn as running lights only;
//  - brake lights: the brake pedal, or standing with the engine on (the foot on the brake); reversing lamps: the gear in reverse;
//  - turn signals: a driver of the game signals where its way turns ahead before a junction (slow enough), the player's car where the wheel
//    is turned well over; a car that waits for somebody (hailed by the player) flashes all four (hazard lights);
//  - beacons: the police, the fire engine and the works truck already swap two looks of themselves (instA / instB); the light they throw
//    on the world follows that swap.
// The state is seven bits (c.lt: 1 head, 2 brake, 4 reverse, 8 left, 16 right, 32 beacons, 64 the light inside). Another player's vehicle gets its bits with
// the poses (81_net.js). What it looks like: the lamp slots of the model are painted every frame they are drawn (paint); the light
// they throw on the road goes to Beam (57_beam.js): a beam from each head light (one pair: two pools on the road), a soft red glow along
// the row of tail lights after dark (brighter on the brake), a white beam behind a reversing car, the colour of the beacons all around, a
// warm light inside for a while after somebody got in or out.
// Head torches: a resident out for a run (Folk 'jog', a neighbour's jog in Life) wears one where it is dark: a bright dot on the forehead
// and a narrow beam onto the road ahead.
const LAMP = {
  dark: .55,            // the sky darker than this (Render.day): lamps on
  gloom: .55,           // … or the weather this gloomy (Wx.gloom)
  blink: .72,           // seconds of one flash of a turn signal (on and off)
  head: { pitch: .06, in: .8 },   // each head light throws its own beam (two pools), aimed down a little; in — cells from the side of the body to the lamp. Colour, reach and cone: per car (spec)
  // the tail lights glow red like the glowing plants of the forest: the lamps themselves bright (k: how much over their colour), and a soft
  // red light along the whole row of them on the road and on whatever is behind; braking makes both brighter and wider
  tail: { r: 24, I: 1.15, k: 1.9 }, brake: { r: 34, I: 2.3, k: 3 },   // the glow on the road (I times the red of the car's tail lights) and how bright the lamps
  rev: { r: 40, cone: .75, c: [.8, .8, .78] },   // the reversing lamps: a short white beam behind (it fell into the comment above in build 378: LAMP.rev was undefined)
  // the light inside: on while a door is open and for a while after somebody got in or out, then it fades (as in a real car)
  dome: { r: 14, c: [2.1, 1.8, 1.2], hold: 7, fade: 2, up: .78 },
  beacon: { r: 56, blue: [.2, .4, 2.2], red: [2, .15, .1], amber: [1.8, .9, .1], white: [1.2, 1.2, 1.3] },
  torch: { r: 75, cone: .3, pitch: .32, c: [1.05, 1.02, .92] },
  far: 520,             // cells from the eye beyond which no light of a vehicle is offered
};
const LAMP_AMBER = [1, .55, .08];
const Lamps = {
  t: 0, dark: false,
  // the lamp slots of an item: h — head lights [left, right], t — tail lights [left, right], r — the reversing lamps (or -1);
  // a hand-made vehicle has one slot for both sides; null when it has no lamps at all (a horse, a dragon, a bicycle)
  lp(it) {
    if (it._lp !== undefined) return it._lp;
    const S = it.meta && it.meta.slots || [], H = [], T = []; S.forEach((s, i) => { const n = I18N.en(s[4]); if (n === 'Headlights') H.push(i); else if (n === 'Tail lights') T.push(i); });   // (the name is a mark, never a text: I18N.en)
    const car = H.length >= 3 && T.length >= 2 && !S[H[1]][3];   // CAR: the left lamps are painted in the editor, the right ones and the reversing lamps are hidden
    return it._lp = !H.length && !T.length ? null : car ? { h: [H[0], H[1]], t: [T[0], T[1]], r: H[2] } : { h: H.length ? [H[0], H[0]] : null, t: T.length ? [T[0], T[0]] : null, r: -1 };
  },
  // the lights of a vehicle as numbers (CAR.lamp, build/items/71_cars.mjs: the kind of lamp, its colour temperature and tint, brightness,
  // cone, reach, the red of the tail lights): a street car has them in veh.lamp, a car of the catalog from its look; anything else
  // (a hand-made vehicle) takes a plain halogen look of its own id
  spec(c) {
    const v = c.veh && c.veh.lamp; if (v) return v; const it = c.it; if (it._lamp) return it._lamp;
    const q = CAR.cat && CAR.cat[it.id]; let h = 0; for (const ch of it.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    return it._lamp = CAR.lamp(q || ['car', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, h & 255]);
  },
  // ---- the state of every vehicle, every frame (Town.update) ----
  tick(dt) {
    this.t += dt; const w = Walk.w;
    this.dark = Render.day < LAMP.dark || !!(Wx.on && Wx.gloom > LAMP.gloom);
    for (const c of Town.cars) this.state(c, dt, w);
    if (Net.role) for (const pl of Net.players.values()) if (pl.vn && pl.vu[0]) this.dome(pl.vu[0], dt);   // another player's vehicle: the light inside fades here
  },
  // the engine runs: somebody drives it (a parked car, one its people left, a ferry or a train carry no lamps of their own)
  engine(c) { return c.mode !== 'park' && c.mode !== 'ferry' && c.mode !== 'rail' && c.mode !== 'air' && c.mode !== 'sea' && !(c.empty && c.still) && !Veh.has(c, 'unlit'); },
  // under a roof (a tunnel, a car park, a garage): solid blocks over the car, not leaves; looked at twice a second
  roof(c, w) {
    if ((c.rfT = (c.rfT || 0) - 1) > 0) return c.rf; c.rfT = 30;
    if (!w || !w.get || w.cols && !w.cols.has(ckey(Math.floor(c.x) >> 4, Math.floor(c.z) >> 4))) return c.rf = false;   // land not made there yet: never made just for this (a car far ahead)
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), y0 = Math.floor(c.y + (c.ht || 6) + 1); let n = 0;
    for (const k of [-.3, 0, .3]) { const X = Math.floor(c.x + fx * c.len * k), Z = Math.floor(c.z + fz * c.len * k); if (w.cols && !w.cols.has(ckey(X >> 4, Z >> 4))) continue; for (let Y = y0; Y < y0 + 36; Y++) { const id = w.get(X, Y, Z); if (id && !w.soft[id] && w.transp[id] !== 2) { n++; break; } } }
    return c.rf = n >= 2;
  },
  state(c, dt, w) {
    this.dome(c, dt);
    const L = this.lp(c.it); if (!L || c.mode === 'net') return;
    let b = 0;
    if (this.engine(c)) {
      if (this.dark || this.roof(c, w)) b |= 1;
      const v = c.v || 0, p = c.ped || 0, rev = v < -.3 || p < -.05 && v <= .05;
      if (rev) b |= 4;
      if (p < -.05 && v > .05 || p > .05 && v < -.05 || Math.abs(v) < .3 && !rev && p <= .05) b |= 2;
      b |= this.signal(c, dt);
    }
    // beacons: the two looks are being swapped (the police, a fire engine on a call, the works truck at work)
    if (c.instB) { if (c.inst !== c.bI) { c.bI = c.inst; c.bT = 0; } else c.bT = (c.bT || 0) + dt; if (c.bT < .7) b |= 32; }
    c.lt = b | (c.dmT > 0 ? 64 : 0);
  },
  // the light inside (bit 64 of c.lt): whoever gets in or out (the player, a passenger, a resident leaving a parked car, a crew) changes
  // who is aboard or opens a door; from then on it burns for dome.hold seconds and fades over dome.fade. Another player's vehicle has
  // the bit from its driver's device and fades here. c.dm: how bright now (0…1)
  dome(c, dt) {
    if (!this.cab(c.it)) { c.dm = 0; return; }
    const D = LAMP.dome;
    if (c.mode === 'net') { c.dmT = c.lt & 64 ? D.hold : Math.min(c.dmT || 0, 0); }
    else {
      const dr = c.inst && c.inst.dr, open = !!(dr && (dr[0] || dr[1] || dr[2] || dr[3])), rd = Walk.ride && Walk.ride.car === c;
      let n = (c.crew ? c.crew.length : 0) + (rd ? 64 : 0) + (c.mode === 'park' ? 1024 : 0); if (c.units) for (const u of c.units) if (u !== c && u.crew) n += u.crew.length;
      if (c.dmN !== undefined && n !== c.dmN || open) c.dmT = D.hold; c.dmN = n;
      c.dmT = (c.dmT || 0) - dt;
    }
    c.dm = c.dmT > 0 ? 1 : Math.max(0, 1 + c.dmT / D.fade);
  },
  // a vehicle one sits inside of (doors, or a bus): the light inside is worth having
  cab(it) { if (it._cab == null) { const P = it.model && it.model.parts || []; it._cab = P.some(q => q.a && q.a.d != null) || /bus|tram|van/.test(it.id) ? 1 : 0; } return it._cab; },
  // the turn signals: 8 left, 16 right, both — hazard lights. A turn of the heading by more than a third of a right angle within the
  // next stretch of the way, at the pace of a turn (not a bend of the highway), keeps the signal on for a while after (the wheel back)
  signal(c, dt) {
    if (c.hail > 0) return 24;
    let s = 0;
    if (c.mode === 'you') {
      const st = c.steer || 0, v = Math.abs(c.v || 0); if (Math.abs(st) > .35 && v > .5 && v < 45) s = st > 0 ? 16 : 8;
    } else if (c.lw && c.ls != null && (c.sgT = (c.sgT || 0) - dt) <= 0) {
      c.sgT = .2; const v = Math.abs(c.v || 0);
      if (v < 34 && c.v > -.3) { const W = c.lw, a = W.at(c.ls + 6)[2], b = W.at(c.ls + 22 + v * .4)[2], d = _wrap(b - c.yaw), d1 = _wrap(a - c.yaw); const k = Math.abs(d) > .55 ? d : Math.abs(d1) > .4 ? d1 : 0; if (k) { c.sgS = k > 0 ? 8 : 16; c.sgH = 1.2; } }
    }
    if (s) { c.sgS = s; c.sgH = .6; }
    if ((c.sgH = (c.sgH || 0) - dt) > 0) return c.sgS || 0;
    return 0;
  },
  // what the beacons of an item are: 1 blue and red (the police), 2 amber (the works truck), 0 red (a fire engine)
  bk(it) { if (it._bk == null) { const S = it.meta.slots; it._bk = Veh.has(it, 'amber') ? 2 : S.some(s => s[4] === 'Blue beacon') ? 1 : 0; } return it._bk; },
  // the blink of the turn signals and the hazard lights: one clock for everybody, so the cars of a queue blink in step as in life… nearly
  on() { return (this.t / LAMP.blink) % 1 < .55; },
  // ---- what it looks like: the lamp slots of a unit, just before it is drawn (Town.draw) ----
  paint(u) {
    const c = u.car || u, L = this.lp(u.it); if (!L) return;
    const inst = u.inst, b = c.lt || 0, run = c.mode === 'net' ? b !== 0 || c.spd > .5 : this.engine(c), bl = b & 24 && this.on(), C = inst.cols, M = inst.mats, sl = inst.slots;
    const set = (i, hex, k, glow, am) => { if (i == null || i < 0 || !sl[i]) return; const o = i * 3; if (am) { C[o] = LAMP_AMBER[0] * 1.3; C[o + 1] = LAMP_AMBER[1] * 1.3; C[o + 2] = LAMP_AMBER[2]; M[i] = MAT.glow; return; } const q = inst._lc || (inst._lc = {}), rgb = typeof hex !== 'string' ? hex : q[hex] || (q[hex] = hex2rgb(hex).map(v => v / 255)); C[o] = rgb[0] * k; C[o + 1] = rgb[1] * k; C[o + 2] = rgb[2] * k; M[i] = glow ? MAT.glow : MAT.plain; };
    const P = this.spec(c), hc = P._hc || (P._hc = P.c.map(v => v / Math.max(P.c[0], P.c[1], P.c[2])));   // the lamps of the head lights in the colour of their light
    const one = L.h && L.h[0] === L.h[1];   // a hand-made vehicle: one slot for both sides, only the hazard lights blink it
    if (L.h) for (let s = 0; s < 2; s++) { const i = L.h[s], am = bl && (one ? (b & 24) === 24 : b & (s ? 16 : 8)); set(i, run ? hc : sl[i] && sl[i][0], !run ? .55 : b & 1 ? 1.3 : .9, run, am); if (one) break; }
    const T = LAMP.tail, lit = this.dark || c.rf, tc = P.tail;   // after dark the tail lights glow a deep bright red (brighter on the brake); by day a braking car shows a plain red
    if (L.t) for (let s = 0; s < 2; s++) { const i = L.t[s], am = bl && (one ? (b & 24) === 24 : b & (s ? 16 : 8)); if (run && lit && b & 3) set(i, tc, (b & 2 ? LAMP.brake.k : T.k) * P.tk, true, am); else set(i, sl[i] && sl[i][0], b & 2 ? 1.5 : b & 1 ? .75 : run ? .5 : .4, run && (b & 3) !== 0, am); if (one) break; }
    if (L.r >= 0 && sl[L.r]) { const o = L.r * 3; if (b & 4) { C[o] = 1.15; C[o + 1] = 1.15; C[o + 2] = 1.1; M[L.r] = MAT.glow; } else set(L.r, sl[L.r][0], 1, false); }
  },
  // ---- the light they throw (a producer of Beam) ----
  emit(cam) {
    const e = cam.eye, F = LAMP.far, dk = this.dark, me = Walk.ride && Walk.ride.car;
    const each = c => {
      const b = (c.lt || 0) | (c.dm > 0 ? 64 : 0); if (!b || !c.units) return; const dx = c.x - e[0], dz = c.z - e[2]; if (dx * dx + dz * dz > F * F) return;
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), hl = (c.len || 4) / 2, s = c.it.model.size, y = c.y + (c.jy || 0), pri = c === me ? 2 : 0, sky = c.rf ? 0 : 1, tl = c.tilt || 0;
      const lit = dk || c.rf;
      const hw = Math.max(.4, s[0] / 8 - LAMP.head.in), sx = fz * hw, sz = -fx * hw;   // half the way from the left lamps to the right ones
      const P = this.spec(c);
      if (b & 1) { const H = LAMP.head, hy = y + Math.max(.9, s[1] / 4 * .32), cp = Math.cos(H.pitch + tl), sp = -Math.sin(H.pitch + tl); Beam.add(c.x + fx * (hl + .4), hy, c.z + fz * (hl + .4), fx * cp, sp, fz * cp, P.c[0], P.c[1], P.c[2], P.r, P.cone, pri, sky); Beam.shape(sx, 0, sz, 1); }
      const ty = y + Math.max(.9, s[1] / 4 * .34), tx = c.x - fx * (hl + .4), tz = c.z - fz * (hl + .4);
      if (lit && b & 4) { const R = LAMP.rev; Beam.add(tx, ty, tz, -fx * .97, -.24, -fz * .97, R.c[0], R.c[1], R.c[2], R.r, R.cone, pri, sky); Beam.shape(sx, 0, sz, 1); }
      else if (lit && b & 3) { const R = b & 2 ? LAMP.brake : LAMP.tail, k = R.I * P.tk, T = P.tail; Beam.add(tx, ty, tz, 0, 0, 0, T[0] * k, T[1] * k, T[2] * k, R.r, 0, pri - (b & 2 ? .5 : .8), sky); Beam.shape(sx, 0, sz, 2, true); }
      if (b & 64 && c.dm > 0 && lit) { const D = LAMP.dome, k = c.dm * c.dm; Beam.add(c.x, y + s[1] / 4 * D.up, c.z, 0, 0, 0, D.c[0] * k, D.c[1] * k, D.c[2] * k, D.r, 0, pri - .3, sky); Beam.shape(fx * hl * .35, 0, fz * hl * .35, 2, true); }
      if (b & 32 && Render.day < .8) {   // the beacons light everything around in their colours, by turns
        const B = LAMP.beacon, A = c.inst === c.instA, k = this.bk(c.it), col = k === 1 ? (A ? B.blue : B.red) : k === 2 ? (A ? B.amber : null) : (A ? B.red : B.white);
        if (col) Beam.add(c.x, y + s[1] / 4 + .6, c.z, 0, 0, 0, col[0], col[1], col[2], B.r, 0, pri, sky);
      }
    };
    for (const c of Town.cars) each(c);
    if (Net.role) for (const pl of Net.players.values()) if (pl.vn) each(pl.vu[0]);
    if (dk) this.torches(cam, (x, y, z, yaw) => { const T = LAMP.torch, cp = Math.cos(T.pitch), sp = -Math.sin(T.pitch), fx = Math.sin(yaw), fz = Math.cos(yaw); Beam.add(x + fx * .6, y, z + fz * .6, fx * cp, sp, fz * cp, T.c[0], T.c[1], T.c[2], T.r, T.cone, 0); });
  },
  // the runners of this frame who wear a head torch: fn(x, y of the forehead, z, yaw)
  torches(cam, fn) {
    const e = cam.eye, F = 300, go = c => { if (c.hide || c.ufo) return; const dx = c.x - e[0], dz = c.z - e[2]; if (dx * dx + dz * dz > F * F) return; fn(c.x, c.y + (c.ht || 8.6) * .84 + (c.jy || 0), c.z, c.yaw); };
    for (const c of Folk.list) if (c.aid === 'jog' || c.aid === 'jogN') go(c);
    for (const a of Town.ppl) if (a.jog) go(a);
  },
  // the dot of light on the forehead of each runner (drawn with the overlays of the walk, Walk.scene)
  draw(cam) {
    if (!this.dark) return; const c4 = this.c4 || (this.c4 = [1, .97, .82, 1]);
    this.torches(cam, (x, y, z, yaw) => { const fx = Math.sin(yaw), fz = Math.cos(yaw), d = .5; Render.box(cam, x + fx * .95 - d / 2, y - d / 2, z + fz * .95 - d / 2, d, d * .8, d, c4); });
    gl.useProgram(PM.p);
  },
};
Beam.on('lamps', cam => Lamps.emit(cam));

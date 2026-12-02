// ---------- the ferry of an island (Terr.fer) ----------
// On some islands a ferry sails instead of the bridge: between the quay of the island and the quay on the mainland, where the street ends
// in a turning place with the last bus stop. The ferry is a vehicle of the street (Town.cars, mode 'ferry'): it is solid, its deck lies
// level with the quays, so the player simply walks aboard and is carried across (see "solid vehicles" in 74_town.js).
// Everything follows from the game clock (Life.h), so nothing is saved and after a reload the ferry is where the timetable says:
//   6:00–21:00, a round trip takes an hour: 15 minutes at the mainland quay, 15 minutes across (about 20 s), 15 minutes at the island, 15 minutes back.
//   At night it is moored at the mainland quay.
// Two ferrymen work it in shifts (6:00–12:06 and 12:06–21:00, the change is at the mainland quay). They live in the house next to the
// quay (Terr.fer.slot): the one on duty stands at the wheel, the other is at home; before and after a shift each walks between the house
// and the ferry. Who they are follows from the world seed.
const FERRY_H = [6, 21], FERRY_CYC = 1, FERRY_LEN = 48, FERRY_SHIFT = 12.1, FERRY_HELM = [29, 94, 20];
const Ferry = {
  w: null, c: null, men: null, path: null, walk: [], st: '', zone: 0,
  reset(w) { this.w = w; this.c = null; this.men = null; this.path = null; this.walk = []; this.st = ''; this.zone = 0; Boat.reset(w); Rent.reset(w); },
  plan() { return this.w && this.w.inf && this.w.T.fer || null; },
  hour() { return Life.h == null ? 9 : Life.h; },
  // where the ferry is at hour h. k: 0 — at the mainland quay … 1 — at the island quay; st: 'off' | 'main' | 'to' | 'isle' | 'back'
  at(h) {
    if (h < FERRY_H[0] || h >= FERRY_H[1]) return { k: 0, st: 'off' };
    const f = ((h - FERRY_H[0]) / FERRY_CYC) % 1, ss = t => t * t * (3 - 2 * t);
    return f < .25 ? { k: 0, st: 'main' } : f < .5 ? { k: ss(f * 4 - 1), st: 'to' } : f < .75 ? { k: 1, st: 'isle' } : { k: 1 - ss(f * 4 - 3), st: 'back' };
  },
  // the departures from a shore (0 — the mainland, 1 — the island), and the next one after hour h (the first one of tomorrow when today's are over)
  times(side) { const out = []; for (let t = FERRY_H[0] + (side ? .75 : .25) * FERRY_CYC; t < FERRY_H[1]; t += FERRY_CYC) out.push(t); return out; },
  next(h, side) { const ts = this.times(side); return ts.find(t => t > h + .01) || ts[0]; },
  hhmm(h) { const m = Math.round((((h % 24) + 24) % 24) * 60); return (Math.floor(m / 60) % 24) + ':' + String(m % 60).padStart(2, '0'); },
  // the faces of the quays and the middle of the ferry at k
  faces(F) { return [F.xm + (F.e > 0 ? 0 : 1), F.xi + (F.e > 0 ? 1 : 0)]; },
  xAt(F, k) { const [fm, fi] = this.faces(F), a = fm - F.e * (FERRY_LEN / 2 + .05), b = fi + F.e * (FERRY_LEN / 2 + .05); return a + (b - a) * k; },
  make(F) {
    const u = Town.unit('ferry', null, this.xAt(F, this.at(this.hour()).k), F.z, F.e * Math.PI / 2); if (!u) return null;
    Object.assign(u, { units: [u], car: u, kind: 'ferry', edge: true, vmax: 14, v: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, mode: 'ferry', dir: F.e, tilt: 0, y: LG - 5, seed: 1, empty: false });
    Town.cars.push(u); return u;
  },
  // the two ferrymen and the way between the wheel (at the mainland quay) and the door of their house
  crew(F) {
    const w = this.w, R = RNG(((w.seed | 0) ^ 0x7e11a) >>> 0), out = [];
    for (let i = 0; i < 2; i++) {
      const sex = R.chance(.7) ? 'm' : 'f', role = sex === 'm' && R.chance(.35) ? 'o' : 'a', o = Life.person(R, role, sex, R.pick(TOWN_COL.skin), 0, 0); if (!o) return null;
      o.name = R.pick(TOWN_NAMES[role === 'o' ? 'o' : sex]); o.shift = i ? [FERRY_SHIFT, FERRY_H[1]] : [FERRY_H[0], FERRY_SHIFT]; o.sx = FERRY_HELM[0] / 4; o.sz = (FERRY_HELM[1] - 96) / 4; o.sy = FERRY_HELM[2] / 4;
      out.push(o);
    }
    const s = w.slot(F.slot), dx = s.door ? s.door.x : F.slot * SLOT + SLOT / 2, xc = this.xAt(F, 0), [fm] = this.faces(F), yaw = F.e * Math.PI / 2, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const pts = [[dx, s.door ? s.door.z - 1 : 20], [dx, TOWN_SW], [fm + F.e * 9, TOWN_SW], [fm + F.e * 3, F.z + 6], [xc + F.e * 6, F.z + 4], [xc + cs * out[0].sx + sn * out[0].sz, F.z - sn * out[0].sx + cs * out[0].sz]];
    let len = 0; const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    this.path = { pts, acc, len, d: len / 4.5 / HOUR_S };   // d — the walk in game hours (4.5 cells a second)
    return out;
  },
  // what a ferryman does at hour h: 1 — at the wheel, 0 — at home, otherwise { t } — walking, t along the path from the house (0) to the wheel (1)
  manAt(o, h) {
    const [s0, s1] = o.shift, d = this.path.d;
    return h >= s0 && h < s1 ? 1 : h >= s0 - d && h < s0 ? { t: (h - s0 + d) / d, dir: 1 } : h >= s1 && h < s1 + d ? { t: 1 - (h - s1) / d, dir: -1 } : 0;
  },
  onDuty() { const h = this.hour(); return this.men && this.men.find(o => h >= o.shift[0] && h < o.shift[1]) || null; },
  update(dt, p) {
    this.walk.length = 0; Boat.update(dt, p); Rent.update(dt, p); const F = this.plan(); if (!F || !Town.ready()) return;
    const h = this.hour(), q = this.at(h), x = this.xAt(F, q.k);
    if (this.c && Town.cars.indexOf(this.c) < 0) this.c = null;
    if (!this.c) { if (Math.hypot(p.x - x, p.z - F.z) > 520) return; this.c = this.make(F); if (!this.c) return; this.st = q.st; }
    if (!this.men && !(this.men = this.crew(F))) return;
    const c = this.c, P = this.path; c.crew.length = 0;
    for (const o of this.men) {
      const s = this.manAt(o, h);
      if (s === 1) { o.inst.legs = 0; o.gait = 0; c.crew.push(o); }
      else if (s) {   // on the way: a point of the path, the ground under the feet (the deck and the quay are level)
        const a = clamp(s.t, 0, 1) * P.len; let i = 1; while (i < P.pts.length - 1 && P.acc[i] < a) i++;
        const A = P.pts[i - 1], B = P.pts[i], t = (a - P.acc[i - 1]) / Math.max(1e-6, P.acc[i] - P.acc[i - 1]);
        o.x = lerp(A[0], B[0], t); o.z = lerp(A[1], B[1], t); const g = Town.ground(o.x, o.z, LG + 1); o.y = g == null ? LG : g;
        o.yaw = Math.atan2((B[0] - A[0]) * s.dir, (B[1] - A[1]) * s.dir); o.gait = 1; this.walk.push(o);
      }
    }
    // near a quay: when the ferry leaves from here
    const [fm, fi] = this.faces(F), zn = Walk.ride || Math.abs(p.z - F.z) > 26 || Town.ride === c ? 0 : Math.abs(p.x - fm) < 26 ? 1 : Math.abs(p.x - fi) < 26 ? 2 : 0;
    if (zn !== this.zone) { this.zone = zn; if (zn) toast(this.when(h, zn - 1), 3600); }
  },
  when(h, side) {
    const q = this.at(h), here = side ? 'isle' : 'main', t = this.hhmm(this.next(h, side));
    if (q.st === 'off') return tr('⛴️ Ночью паром не ходит. Первый рейс в {0}', '⛴️ No ferry at night. The first one leaves at {0}', t);
    return q.st === here ? tr('⛴️ Паром у причала, заходите на палубу. Отходим в {0}', '⛴️ The ferry is in, step aboard. We leave at {0}', t) : tr('⛴️ Паром на том берегу. Отсюда отходит в {0}', '⛴️ The ferry is across the water. It leaves from here at {0}', t);
  },
  // one step of the ferry itself (from Town.update, so that whoever stands on the deck is carried along)
  step(c, dt, p) {
    const F = this.plan(); if (!F) return; const h = this.hour(), q = this.at(h), x = this.xAt(F, q.k), dx = x - c.x;
    c.v = dt > 0 ? clamp(dx * F.e / dt, -30, 30) : 0; c.x = x; c.z = F.z; c.y = LG - 5; c.dist += Math.abs(dx);
    c.jy = q.st === 'to' || q.st === 'back' ? .05 * Math.sin(Render.time * 1.3) : 0;
    Town.place(c, dt);
    if (q.st !== this.st) {
      const was = this.st; this.st = q.st;
      if (was && Math.hypot(p.x - c.x, p.z - c.z) < 70) {
        const o = this.onDuty(), nm = o ? o.name + ': ' : '';
        if (q.st === 'to' || q.st === 'back') { Horn.toot(c, 1, null, 1.6); toast('⛴️ ' + nm + (q.st === 'to' ? tr('отходим, курс на остров!', 'casting off, heading for the island!') : tr('отходим, курс на берег!', 'casting off, heading for the shore!')), 2600); }
        else if (q.st === 'isle' || q.st === 'main') toast('⛴️ ' + nm + (q.st === 'isle' ? tr('остров, приехали. Обратно в {0}', 'the island, here we are. Back at {0}', this.hhmm(this.next(h, 1))) : tr('берег, приехали. На остров в {0}', 'the shore, here we are. To the island at {0}', this.hhmm(this.next(h, 0)))), 3200);
        else if (q.st === 'off') toast(tr('⛴️ Последний рейс, паром стоит до утра', '⛴️ That was the last trip, the ferry is moored until morning'), 3000);
      }
    }
  },
  tap(c) {
    if (c && c.kind === 'boat') return toast(tr('🚣 Лодка. Подойди к борту и садись на вёсла', '🚣 A rowing boat. Step up to its side and take the oars'), 2600);
    const o = this.onDuty(), f = s => this.times(s).map(t => this.hhmm(t)).join(', ');
    if (c) Horn.toot(c, 1, null, 1.2); else Sfx.play('honk');
    toast('⛴️ ' + (o ? tr('Паромщик {0}.', 'Ferryman {0}.', o.name) : tr('Паромщики дома, смена с 6:00.', 'The ferrymen are at home, the shift starts at 6:00.')) + ' ' + tr('С берега: {0}. С острова: {1}', 'From the shore: {0}. From the island: {1}', f(0), f(1)), 5200);
  },
};

// ---------- the rowing boat at the jetty ----------
// Where the boardwalk behind the garden ends in the water a rowing boat is moored. It is a vehicle of the street like the ferry (Town.cars,
// kind 'boat'), so the usual button puts the player at the oars (Drive.enter) and the joystick rows: forward and back, sideways to turn.
// The boat stays on the water: it stops at the shore, at piles and at other vessels. It remains where it is left; that place (and whether
// the player sits in it) is kept between sessions by the 'boat' kind of Ent.
TOWN_VEH.rowboat = { hip: 7, hw: 3.6, seats: [[0, 21], [0, 41]] }; TOWN_EMO.rowboat = '🚣';
const BOAT_ROW = [11, 1.3, .95, 4], BOAT_STILL = [0, 0];   // the oars: pull, drag, turn (rad/s), backing
const Boat = {
  w: null, c: null, pos: null, pend: 0,
  reset(w) { this.w = w; this.c = null; this.pos = null; this.pend = 0; },
  home() { const T = this.w.T, k = T.walk, b = T.berth(); return b ? [b.x, b.z, b.yaw] : k && !T.cliff ? [k.x - 9.5, k.z1 - 10, 0] : null; },   // in the berth of the boathouse
  // the water level at a point where a hull can float (0 — land or shallows, a rock, a pile or not loaded yet)
  wet(x, z) {
    const w = this.w; if (!Fauna.loaded(x, z)) return 0; const h = w.T.at(x, z), wl = w.T.wl, X = Math.floor(x), Z = Math.floor(z);
    return h < wl - 1 && !w.solid(X, wl - 1, Z) && !w.solid(X, wl, Z) && !w.solid(X, wl + 1, Z) ? wl : 0;   // reeds and water lilies do not stop a boat
  },
  cur(x, z) { return this.w.T.current(x, z, this._cur || (this._cur = [0, 0])); },   // the current of a river here (31_terrgeo.js)
  // may the hull lie at (x, z) heading yaw: water under the bow, the stern, the middle and both sides, and no other vessel in the way
  free(c, x, z, yaw) {
    const s = Math.sin(yaw), k = Math.cos(yaw), wl = this.wet(x, z), hw = c.veh && c.veh.hw ? c.veh.hw * .8 : 2.6; if (!wl) return 0;
    for (const [a, b] of [[c.len * .46, 0], [-c.len * .46, 0], [c.len * .2, hw], [c.len * .2, -hw], [-c.len * .3, hw], [-c.len * .3, -hw]]) {
      const px = x + s * a + k * b, pz = z + k * a - s * b; if (this.wet(px, pz) !== wl) return 0;
      for (const v of Town.cars) if (v !== c) for (const u of v.units) if (Town.hitU(u, px, wl - .45, pz)) return 0;
    }
    return wl;
  },
  update(dt, p) {
    const w = this.w; if (!w || !w.inf || !Town.ready()) return;
    if (this.c && Town.cars.indexOf(this.c) < 0) this.c = null;
    if (this.c) { const c = this.c; this.pos = [c.x, c.z, c.yaw]; return; }
    const P = this.pos || this.home(); if (!P || Math.hypot(p.x - P[0], p.z - P[1]) > 220) return;
    const wl = this.wet(P[0], P[1]); if (!wl) return;
    const u = Town.unit('rowboat', null, P[0], P[1], P[2]); if (!u) return;
    Object.assign(u, { units: [u], car: u, kind: 'boat', edge: true, vmax: 9, v: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, mode: 'park', dir: 1, tilt: 0, y: wl - .45, seed: 2, empty: false });
    Town.cars.push(u); this.c = u;
    if (this.pend) { this.pend = 0; Drive.enter({ u, n: 0 }); }   // the player was at the oars in the last session
  },
  // one step (from Drive.step): rowing while the player sits at the oars, otherwise the boat drifts to a stop
  step(c, dt, p) {
    const you = c.mode === 'you'; if (!you) c.mode = 'park';
    this.phys(c, you ? Drive.in[1] : 0, you ? Drive.in[0] : 0, dt, you || c.crew.length);
    if (you && Math.abs(Drive.in[0]) > .2) c.gait = Math.max(c.gait, .6);   // the oars work in a turn on the spot too
  },
  // the one physics of a small boat, whoever is at the oars or the helm (the player, a police helmsman: 79_law.js): thr the pull (−1 … 1),
  // st the helm (−1 … 1, + to the left). c.v is the speed through the water; a river adds its current (cur) to the way over the ground while
  // somebody sits in the boat (a boat nobody sits in is moored or pulled up where it was left). R: the pull of the oars, the paddle or the
  // engine, the drag of the water, how fast it turns, how fast it backs (veh.row; the rowing boat: BOAT_ROW). It never goes onto land or
  // through another vessel (Boat.free). Returns false when it could not move as it wanted
  phys(c, thr, st, dt, crew) {
    const R = c.veh.row || BOAT_ROW; let ok = true;
    c.v = clamp(c.v + (thr * R[0] - c.v * R[1]) * dt, -R[3], c.vmax); if (!thr && Math.abs(c.v) < .15) c.v = 0;
    const F = crew ? this.cur(c.x, c.z) : BOAT_STILL, fx = F[0] * dt, fz = F[1] * dt;
    const ny = c.yaw - st * R[2] * (c.v < -.3 ? -1 : 1) * dt, d = c.v * dt, nx = c.x + Math.sin(ny) * d + fx, nz = c.z + Math.cos(ny) * d + fz;
    let wl = (d || fx || fz || ny !== c.yaw) ? this.free(c, nx, nz, ny) : this.wet(c.x, c.z);
    if (wl) { c.x = nx; c.z = nz; c.yaw = ny; }
    else if ((d || fx || fz) && (wl = this.free(c, c.x + Math.sin(c.yaw) * d + fx, c.z + Math.cos(c.yaw) * d + fz, c.yaw))) { c.x += Math.sin(c.yaw) * d + fx; c.z += Math.cos(c.yaw) * d + fz; }
    else if (d && (wl = this.free(c, c.x + Math.sin(c.yaw) * d, c.z + Math.cos(c.yaw) * d, c.yaw))) { c.x += Math.sin(c.yaw) * d; c.z += Math.cos(c.yaw) * d; }   // the current pushes it onto the bank: it stays there, the paddle still moves it
    else { c.v *= -.2; wl = this.wet(c.x, c.z); ok = false; }
    c.drift = Math.hypot(F[0], F[1]);
    if (wl) {   // the floor planks lie just above the water; on a swell the hull rises with it and pitches along the slope under bow and stern
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), L = c.len * .4, hb = Sea.h(c.x + s * L, c.z + k * L), hs = Sea.h(c.x - s * L, c.z - k * L), e = dt ? Math.min(1, dt * 8) : 1;
      let top = Sea.lift(c.x, c.z); for (const [a, b] of [[L, 0], [-L, 0], [L * .5, 2], [L * .5, -2], [-L * .5, 2], [-L * .5, -2]]) top = Math.max(top, Sea.lift(c.x + s * a + k * b, c.z + k * a - s * b));   // no column of water stands higher than the floor planks
      c.y += (wl - .45 + top - c.y) * e; c.tilt = (c.tilt || 0) + (clamp(Math.atan2(hs - hb, L * 2), -.4, .4) - (c.tilt || 0) - (R[4] || 0) * Math.max(0, c.v) / c.vmax) * e;   // (a motor boat lifts its bow at speed: R[4])
    }
    c.dist += d; c.jy = .04 * Math.sin(Render.time * 1.7 + 1);
    Town.place(c, dt);
    return ok;
  },
};
Ent.reg('boat', { v: 1, q: { x: 8, z: 8, yaw: 40 },
  save() { const P = Boat.pos; if (Net.pk && Walk.ride && Boat.c && Walk.ride.car === Boat.c) return []; return P ? [{ x: P[0], z: P[1], yaw: _ang(P[2]), you: Walk.ride && Boat.c && Walk.ride.car === Boat.c ? 1 : 0 }] : []; },
  load(rows) { const r = rows[0]; if (r) { Boat.pos = [r.x, r.z, r.yaw]; Boat.pend = r.you ? 1 : 0; } },
});

// ---------- the boat trailer: its motorboat launched into the water and taken up again ----------
// The trailer of build/items/71_boat.mjs carries a motorboat (a part of its model, shown while inst.use < .5). It goes on the ball hitch of
// a car like a caravan (78_hitch.js). Backed down to the water (the slipway of a boat rental, 35_rent.js, or any bank the car can reach),
// the boat slides off astern: a 🚤 button in the car, or a tap in the 👆 mode on a trailer standing as furniture. Then the trailer is empty
// (inst.on = inst.use = 1, kept with it as furniture, on the hitch and in the save) and the boat floats: a vehicle of the water (kind 'boat'),
// driven like the rowing boat with the one water physics of Boat.step (77_ferry.js), only with an outboard motor (veh.row). Brought bow
// first to the stern of an empty trailer, the ⚓ button (from the boat or from the car) winches it up again.
// The boats on the water are kept here (Slip.boats) with where they were left, saved by the 'slip' kind of Ent, and put back on the water
// when the player comes near (a vehicle of the water far away is not kept in Town.cars).
TOWN_VEH.motorboat = { hip: 8, hw: 4.5, seats: [[8, 53], [-8, 53], [0, 18]], row: [24, 1, .9, 6] };   // row: thrust, drag, turn (rad/s), backing
const SLIP = { look: 4, bow: 6, ang: .7, sl: 5, ns: 6, vmax: 26, near: 220, far: 60 };
// look: cells astern searched for water deep enough for the hull; bow: how near the bow must come to the stern to be taken up, ang: how
// straight it must point; sl, ns: where the boat's colours sit in the trailer's slots, how many; vmax: cells/s; near: boats on the water are
// put back within this distance of the player; far: trailers this near the player are looked at
const Slip = {
  boats: [], of: null, ofT: 0, lab: '', hl: null,   // hl: the hull asked about before it is on the water (spot)
  reset() { this.boats = []; this.of = null; this.ofT = 0; this.lab = ''; this.hl = null; },
  is(i) { return !!i && i.id === 'trailer_boat'; },
  // the pose of a trailer, on the hitch (a unit) or standing as furniture: [x, z, yaw, length, its inst]
  pose(t) {
    if (!t.units) { const L = t.it.model.size[2] / 4; return [t.x + t.d[0] / 2, t.z + t.d[2] / 2, Camp.yaw(t), L, t]; }
    return [t.x, t.z, t.yaw, t.len, t.inst];
  },
  full(t) { return !this.pose(t)[4].on; },
  rear(P) { return [P[0] - Math.sin(P[2]) * P[3] / 2, P[1] - Math.cos(P[2]) * P[3] / 2]; },
  len() { const it = Lib.byId.motorboat; return it ? it.model.size[2] / 4 : 26; },
  // where the boat floats once it slides off astern: the first place behind the stern with water under the whole hull
  // (asked of the boat itself, not of a box of its length: the hull that is not on the water yet is the same body as the one that will
  // float, and the one test of every body (Hull.free, 71_occ.js) reads its columns)
  spot(t) {
    const P = this.pose(t), R = this.rear(P), s = Math.sin(P[2]), c = Math.cos(P[2]), bl = this.len(), b = this.hl || (this.hl = this.body(null, 0, 0, 0, 0)); if (!b) return null;
    for (let d = 0; d <= SLIP.look; d++) {
      const x = R[0] - s * (bl / 2 + d), z = R[1] - c * (bl / 2 + d), w0 = Boat.wet(x, z); if (!w0) continue;
      b.x = x; b.z = z; b.yaw = P[2]; b.y = w0 - .45; const wl = Boat.free(b, x, z, P[2]); if (wl) return [x, z, P[2], wl, d];
    }
    return null;
  },
  // the body of the boat: one unit that is its own vehicle, of kind 'boat' (Boat.step moves it)
  body(slots, x, z, yaw, wl) {
    const u = Town.unit('motorboat', slots, x, z, yaw); if (!u) return null;
    return Object.assign(u, { units: [u], car: u, kind: 'boat', edge: true, vmax: SLIP.vmax, v: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, mode: 'park', dir: 1, tilt: 0, y: wl - .45, seed: 3, empty: false, slip: 1 });
  },
  // a boat on the water: its body among the vehicles of the street
  make(slots, x, z, yaw, wl, you) {
    const u = this.body(slots, x, z, yaw, wl); if (!u) return null;
    Town.cars.push(u); if (you) Drive.enter({ u, n: 0, now: 1 }); return u;
  },
  // the boat slides off the trailer t into the water
  launch(t) {
    const P = this.pose(t), I = P[4]; if (I.on) return false; const S = this.spot(t);
    if (!S) { Sfx.play('err'); toast(tr('🚤 Воды за кормой мало: сдайте прицеп к самой воде', '🚤 Not enough water astern: back the trailer right down to the water'), 2600); return false; }
    const sl = I.slots.slice(SLIP.sl, SLIP.sl + SLIP.ns).map(q => Array.isArray(q) ? q.slice() : q), b = this.make(sl, S[0], S[1], S[2], S[3]); if (!b) return false;
    b.v = -1.5; this.boats.push({ b, x: b.x, z: b.z, yaw: b.yaw, sl });
    this.empty(t, 1); Splash.at(S[0] + Math.sin(S[2]) * this.len() / 2, S[3], S[1] + Math.cos(S[2]) * this.len() / 2, .6); Save.touch();
    toast(tr('🚤 Катер на воде. Подойдите к борту и садитесь за руль', '🚤 The boat is on the water. Step up to its side and take the wheel'), 2600); return true;
  },
  // the trailer with its boat (on 0) or without it (1)
  empty(t, on) {
    const I = this.pose(t)[4]; I.on = I.use = on; const k = Use.act.indexOf(I); if (k >= 0) Use.act.splice(k, 1); if (t.car) t.car.vc = null;   // the car pulls its new mass
    if (!t.units && Walk.w) Walk.w.markInst(I); Net.tint(I, 3);
  },
  // the empty trailers near the player: hitched (units of vehicles) and standing as furniture
  trailers(out) {
    const p = Walk.p, f = SLIP.far;
    for (const c of Town.cars) for (const u of c.units) if (this.is(u) && Math.abs(u.x - p.x) < f && Math.abs(u.z - p.z) < f) out.push(u);
    for (const i of Walk.w.insts) if (i && this.is(i) && Math.abs(i.x - p.x) < f && Math.abs(i.z - p.z) < f) out.push(i);
    return out;
  },
  // a boat whose bow is at the stern of an empty trailer, pointing up it
  berth(b, t) {
    const P = this.pose(t); if (!P[4].on) return false;
    const R = this.rear(P), bx = b.x + Math.sin(b.yaw) * b.len / 2, bz = b.z + Math.cos(b.yaw) * b.len / 2, da = Math.abs(((b.yaw - P[2] + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    return Math.hypot(bx - R[0], bz - R[1]) < SLIP.bow && da < SLIP.ang && Math.abs(b.v) < 4;
  },
  // the winch takes the boat b up onto the trailer t
  take(b, t) {
    const p = Walk.p; if (Walk.ride && Walk.ride.car === b) { Drive.exit(true); Drive.end(); }
    const i = Town.cars.indexOf(b); if (i >= 0) Town.cars.splice(i, 1); this.boats = this.boats.filter(r => r.b !== b);
    const P = this.pose(t), I = P[4];
    for (let k = 0; k < Math.min(SLIP.ns, b.inst.slots.length); k++) I.slots[SLIP.sl + k] = b.inst.slots[k];
    this.empty(t, 0); instColors(I); if (!t.units && Walk.w) Walk.w.markInst(I);
    if (!Walk.ride && Math.hypot(p.x - P[0], p.z - P[1]) < P[3]) {   // the player who drove it up steps ashore beside the trailer: the first dry place from its middle towards the drawbar
      const s = Math.sin(P[2]), c = Math.cos(P[2]), it = Lib.byId.trailer_boat, sw = (it ? it.model.size[0] / 8 : 5.5) + 2;   // clear of its side
      out: for (const k of [0, .25, .5, .7]) for (const sd of [1, -1]) {
        const x = P[0] + s * P[3] * k + c * sw * sd, z = P[1] + c * P[3] * k - s * sw * sd, y = Town.ground(x, z, (t.y || 0) + 3);
        if (y != null && !Boat.wet(x, z) && !Walk.hitTest(x, y, z)) { p.x = x; p.y = y; p.z = z; p.vy = 0; break out; }
      }
    }
    Sfx.play('swish', p); Save.touch(); toast(tr('⚓ Катер на прицепе', '⚓ The boat is on its trailer'), 2000); return true;
  },
  // what the button does now: launch the boat of the trailer on the hitch, or take a boat up (from the car or from the boat)
  offer() {
    const u = Walk.ride; if (!u || Walk.seat !== 0 || u.car.net != null) return null; const c = u.car;
    if (c.slip) { for (const t of this.trailers([])) if (this.berth(c, t)) return { k: 'take', b: c, t }; return null; }
    for (const t of c.units) if (this.is(t) && t.hk) {
      if (this.full(t)) return this.spot(t) ? { k: 'launch', t } : null;
      for (const r of this.boats) if (r.b && Town.cars.indexOf(r.b) >= 0 && this.berth(r.b, t)) return { k: 'take', b: r.b, t };
    }
    return null;
  },
  act() {
    const o = this.offer(); if (!o) { Sfx.play('err'); return; }
    if (o.k === 'launch') this.launch(o.t); else this.take(o.b, o.t);
    this.ofT = 0; Walk.refreshActs();
  },
  // a tap in the 👆 mode on a trailer standing as furniture (78_use.js)
  tap(i) {
    if (!i.on) { this.launch(i); return; }
    for (const r of this.boats) if (r.b && Town.cars.indexOf(r.b) >= 0 && this.berth(r.b, i)) return this.take(r.b, i);
    toast(tr('🚤 Катер на воде. Приведите его носом к корме прицепа', '🚤 The boat is on the water. Bring it bow first to the stern of the trailer'), 2400);
  },
  label(o) { return o.k === 'launch' ? tr('🚤 Спустить катер на воду', '🚤 Launch the boat') : tr('⚓ Поднять катер на прицеп', '⚓ Take the boat up onto the trailer'); },
  btn() { return this.of ? `<button class="btn big low" data-act="slip" title="${esc(loc(this.lab))}">${this.lab && loc(this.lab).split(' ')[0] || '🚤'}</button>` : ''; },
  // every frame (74_town.js): the button, where the boats are, boats put back on the water near the player
  tick(dt, p) {
    for (const r of this.boats) {
      if (r.b && Town.cars.indexOf(r.b) >= 0) { r.x = r.b.x; r.z = r.b.z; r.yaw = r.b.yaw; continue; }
      r.b = null; if (Math.hypot(r.x - p.x, r.z - p.z) > SLIP.near) continue;
      const wl = Boat.wet(r.x, r.z); if (wl) r.b = this.make(r.sl, r.x, r.z, r.yaw, wl, r.you), r.you = 0;
    }
    if ((this.ofT -= dt) > 0) return; this.ofT = .25;
    const o = this.offer(), k = o ? o.k : ''; if (k !== (this.of || '')) { this.of = k; this.lab = o ? this.label(o) : ''; Walk.refreshActs(); }
  },
};
Ent.reg('slip', { v: 1, q: { x: 8, z: 8, yaw: 40 },
  save() { return Slip.boats.map(r => ({ x: r.x, z: r.z, yaw: _ang(r.yaw), sl: JSON.stringify(r.sl), you: r.b && Walk.ride && Walk.ride.car === r.b ? 1 : 0 })); },
  load(rows) { Slip.boats = rows.map(r => { let sl = null; try { sl = JSON.parse(r.sl); } catch (e) {} return { b: null, x: r.x, z: r.z, yaw: r.yaw, sl, you: r.you ? 1 : 0 }; }); },
});

// ---------- kayaks for rent at the water ----------
// Here and there by a river or a lake a jetty runs out into the water from a little kiosk with a striped awning, and kayaks lie moored
// along it. Anyone may take one: the usual button puts the player in its seat (Drive.enter), the joystick paddles (the rowing of the boat,
// Boat.step in 77_ferry.js, with the pull and the turn of a kayak: TOWN_VEH.kayak.row) and a river carries it along its bed (Boat.cur):
// let go of the paddle in the middle of a river and the kayak drifts downstream; going upstream is slower than going down.
// The places are a pure function of the seed (35_rent.js: Terr.rents, RentGen.draw). The kayaks are vehicles of the street (Town.cars, kind 'boat') made
// when the player comes near and taken away again when the player is far; a kayak that was paddled away stays where it was left
// (the 'rent' kind of Ent keeps it), the others lie at their places on the jetty.
const RENT_N = 4, RENT_NEAR = 230, RENT_FAR = 300;
TOWN_VEH.kayak = { hip: 3, hw: 1.9, seats: [[0, 30]], row: [15, 1.25, 1.7, 5] }; TOWN_EMO.kayak = '🛶';

const Rent = {
  w: null, live: new Map(), moved: new Map(), pend: null, t: 0,
  reset(w) { this.w = w; this.live = new Map(); this.t = 0; this.moved = new Map(); this.pend = null; this.no = null; },
  // ---- the kayaks of a place: where each lies when nobody took it (along both sides of the jetty, bow out) ----
  slot(r, k) {
    const [u, v] = rentSlot(r.b, k);
    return [r.x + r.dx * u - r.dz * v + .5, r.z + r.dz * u + r.dx * v + .5, Math.atan2(r.dx, r.dz)];
  },
  id(key, k) { return key * 8 + k; },
  // every half second: the kayaks of the places near the player are made, those far away go (where they are stays known)
  update(dt, p) {
    const w = this.w; if (!w || !w.inf || !Town.ready()) return;
    for (const [id, c] of this.live) if (Town.cars.indexOf(c) < 0) this.live.delete(id);
    if ((this.t -= dt) > 0) return;
    if (w.readyAt && !w.readyAt(p.x - RENT_NEAR - 160, p.z - RENT_NEAR - 160, p.x + RENT_NEAR + 160, p.z + RENT_NEAR + 160)) { this.t = .25; return; }
    this.t = .5;
    const T = w.T, near = (x, z) => Math.hypot(x - p.x, z - p.z) < RENT_NEAR;
    for (const [id, c] of this.live) {   // far away and nobody in it: away it goes, its place is kept when it is not its own
      const me = Walk.ride && Walk.ride.car === c; this.note(c);
      if (!me && Math.hypot(c.x - p.x, c.z - p.z) > RENT_FAR) { const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); this.live.delete(id); }
    }
    for (const r of T.rents(p.x - RENT_NEAR, p.z - RENT_NEAR, p.x + RENT_NEAR, p.z + RENT_NEAR, [])) for (let k = 0; k < RENT_N; k++) {
      const id = this.id(r.key, k); if (this.live.has(id) || this.moved.has(id)) continue;
      const s = this.slot(r, k); if (near(s[0], s[1])) this.make(id, s, r.seed + k);
    }
    for (const [id, m] of this.moved) if (!this.live.has(id) && near(m[0], m[1])) this.make(id, m, (id * 2654435761) >>> 0);
    if (this.pend) { const c = this.live.get(this.pend); if (c) { this.pend = null; Drive.enter({ u: c, n: 0, now: 1 }); } }
  },
  // a kayak is made only afloat and in nothing (Occ.add: its place, or the nearest that is); a place that does not take it now is asked
  // again a few seconds later (the water around may still be loading), not every half second
  make(id, P, seed) {
    const no = this.no || (this.no = new Map()), t = Render.time || 0; if (no.get(id) > t) return null;
    const u = Town.unit('kayak', this.look(seed), P[0], P[1], P[2]); if (!u) return null;
    Object.assign(u, { units: [u], car: u, kind: 'boat', edge: true, vmax: 13, v: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, mode: 'park', dir: 1, tilt: 0, y: this.w.T.wl - .45, seed, empty: false, rent: id });
    if (!Spawn.place(u, 'fit')) { no.set(id, t + 6); return null; }
    this.live.set(id, u); return u;
  },
  // the colours of a kayak: a few cheerful hulls, the deck lighter
  look(seed) {
    const H = ['#e8862a', '#d8443c', '#3a9ad8', '#f2d24a', '#5ac85a', '#e86a9a'], D = ['#f2d24a', '#f4f1ea', '#f4f1ea', '#e8862a', '#f4f1ea', '#f4f1ea'], i = (seed >>> 0) % H.length;
    const it = Town.it('kayak'), sl = it ? defSlots(it) : null; if (!sl) return null; sl[0][0] = H[i]; sl[1][0] = D[i]; sl[4][0] = H[(i + 2) % H.length]; return sl;
  },
  // where a kayak is now, when it is not at its place
  note(c) {
    const id = c.rent; if (id == null) return; const k = id & 7, key = (id - k) / 8, r = this.spot(key), s = r && this.slot(r, k);
    if (s && Math.hypot(c.x - s[0], c.z - s[1]) < 2 && !(Walk.ride && Walk.ride.car === c)) this.moved.delete(id); else this.moved.set(id, [c.x, c.z, c.yaw]);
  },
  spot(key) { const T = this.w.T, gx = Math.floor(key / 65536) - 32768, gz = key % 65536 - 32768, x = (gx + .5) * RENT_G, z = (gz + .5) * RENT_G; return T.rents(x - 1, z - 1, x + 1, z + 1, []).find(r => r.key === key) || null; },
  // the places within reach, for the 🔍 list of the big map
  near(x, z, R) { const w = this.w; return w ? w.T.rents(x - R, z - R, x + R, z + R, []) : []; },
};
Ent.reg('rent', { v: 1, q: { x: 8, z: 8, yaw: 40 },
  save() {
    for (const c of Rent.live.values()) Rent.note(c);
    const out = [], mine = Walk.ride && Walk.ride.car && Walk.ride.car.rent;
    for (const [id, m] of Rent.moved) { if (Net.pk && id === mine) continue; out.push({ id, x: m[0], z: m[1], yaw: _ang(m[2]), you: id === mine ? 1 : 0 }); }
    return out;
  },
  load(rows) { Rent.moved = new Map(); Rent.pend = null; for (const r of rows) { Rent.moved.set(r.id, [r.x, r.z, r.yaw]); if (r.you) Rent.pend = r.id; } },
});

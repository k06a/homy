// ---------- the hull: one physics for everything that floats, and the helm that works it ----------
// Anton (2026-12-02): everything that moves obeys the shared rules of its body; a special job is only a task of the shared agent. Every
// vessel (the rowing boat and the kayaks the player paddles, the island ferry, the ships of the sea lines) moves by Hull.phys, and the
// same four controls work it: thr — the propeller or the oars (ahead / astern), rud — the rudder (it bites only with water flowing past
// it, so only under way), tw — the turning thrusters or the oars pulled one against the other (they turn a vessel on the spot), side —
// the bow and stern thrusters together (sideways, for coming alongside). The player gives them with the joystick (Boat.step); the helm
// (Helm.follow) gives them for a crew that keeps a timetable.
// The model is the textbook one of manoeuvring (Fossen, "Handbook of Marine Craft Hydrodynamics and Motion Control", 2nd ed. 2021, ch. 6-7:
// the 3 degrees of freedom of the surface vessel, surge, sway and yaw, decoupled at low speed):
//   surge  u' = A·thr − d1·u − d2·u|u|          (thrust against linear + quadratic drag; A astern is Ab)
//   sway   v' = S·side − ds·v                    (lateral drag is many times the drag ahead)
//   yaw    r' = (Rr·rud·min(1, u/vr) + Rt·tw − r) / T     (Nomoto's first-order steering model, K/T form)
// plus the current of a river (Terr.current), carried along with the water. The body lies on the water and rides the waves under it
// (Hull.float: heave, pitch and roll from Sea.h at the bow, the stern and both sides, less the bigger the vessel).
// The helm is a trajectory tracker (Fossen ch. 12; Breivik & Fossen 2004, line-of-sight guidance): the plan gives where the vessel should
// be now, with its heading and velocity; the error in the frame of the hull feeds the wanted surge, sway and turn, the plan's own speed is
// fed forward, and the model inverted gives the controls (the drag it has to overcome, plus what changes the speed). Under way the
// sideways error becomes a heading towards the line (LOS, lookahead Δ), as a helmsman steers back onto the leading line.
// Near the player (HULL_R) the physics moves the vessel; far away nobody sees it and the world is not there to float on, so it sits
// exactly on its plan (Helm.keep), and when it comes back near it carries on from the plan's pose and velocity without a jump.
const HULL_SUB = .05;   // the longest step of the integration, s
const HULL = { R: 600, UND: 2, AIR: 24 }; const HULL_R = HULL.R;     // cells from the player (beyond half the length) within which vessels move by the physics
const HELM = { kp: .6, ku: 1.6, kv: 1.2, ky: 1.4, kr: 1.2, los: 3, cap: .35 };   // the gains of the helm (see follow)
const Hull = {
  // the parameters of a hull: o { len, wid (cells), vmax (cells/s, the cruise the plan asks), acc (cells/s², what it may ask), row (the oars:
  // [pull, drag, turn, astern], BOAT_ROW), turn (rad/s on the thrusters), draft, fb (freeboard of the lowest floor: open boats keep it out
  // of the water sheet), side (cells/s² sideways), both (double-ended: as fast astern as ahead, the island ferry) }
  make(o) {
    const len = o.len || 18, wid = o.wid || 6, H = { len, wid, draft: o.draft != null ? o.draft : .45, fb: o.fb, m: len * wid * Math.max(.45, o.draft || .45) };
    if (o.row) {   // oars or a paddle: a pull against water drag, a turn on the spot by the blades alone
      const R = o.row; Object.assign(H, { A: R[0], Ab: R[0], d1: R[1], d2: 0, vf: o.vmax, vb: R[3], Rr: 0, vr: 1, Rt: R[2], T: .12, S: 0, ds: 2, stop: .15 });
    } else {
      // a motor vessel: the cruise vmax at about 2/3 throttle, a reserve to catch up with its timetable; the propeller's thrust A gives the
      // acceleration the plan asks with drag to spare; a rudder that turns it by Rr at full speed, thrusters by Rt standing
      const v = Math.max(1, o.vmax), a = Math.max(o.acc || 1, .5), d2 = 1.4 * a / (v * v), A = 2.4 * a + d2 * v * v;
      Object.assign(H, { A, Ab: o.both ? A : A * .6, d1: .05, d2, vf: v * 1.5, vb: o.both ? v * 1.5 : v * .6, Rr: o.rud || .14, vr: Math.max(2, v * .4), Rt: o.turn || .2, T: clamp(len / 120, .4, 5), S: o.side || 3, ds: .35, stop: 0 });
    }
    return H;
  },
  // ---- the water ----
  // the water level at a point where a hull can float (0: land, the shallows, a rock, a pile; with air — the height of the hull over the
  // water — a deck lower than that over the point too: the underside of a bridge is HULL.UND cells below its roadway). Where the world is
  // loaded the blocks count (round the water line, and with air whatever hangs over it up to HULL.AIR cells: a deck somebody built);
  // beyond it the landscape alone (a vessel far from the player on its plan still keeps off the land and out from under a bridge)
  wet(x, z, air) {
    const w = Boat.w; if (!w || !w.T) return 0; const T = w.T, h = T.at(x, z), wl = T.wl; if (!(h < wl - 1)) return 0;
    if (air && T.dk) for (const e of T.dk) if (e.y - HULL.UND < wl + air && !Seaway.lets(T, e)) return 0;   // (Terr.dk: the deck with the margin its piers, towers and cables stand in)
    if (!Fauna.loaded(x, z)) return wl;
    const X = Math.floor(x), Z = Math.floor(z);
    if (w.solid(X, wl - 1, Z) || w.solid(X, wl, Z) || w.solid(X, wl + 1, Z)) return 0;   // reeds and water lilies do not stop a boat
    return air > 2 && Ground.hit(w, X, Z, wl + 2, wl + Math.ceil(Math.min(air, HULL.AIR)), 1) >= 0 ? 0 : wl;   // (leaves over the water do not either)
  },
  // how high a hull stands over the water (cells): the height of its model less its draft
  air(c) { const H = c.H; return Math.max(1, (c.ht || 6) - (H ? H.draft : 0)); },
  // may the hull lie at (x, z) heading yaw: water under the bow, the stern, the middle and both sides and the air over them clear to the
  // height of the hull (nothing built over the water lower than the hull is tall: a ship does not go under a bridge its plan put in its
  // way, a kayak goes under any bridge it fits under), and no vessel as heavy as a quarter of it in the way (a lighter one is shoved
  // aside: Hull.shove)
  free(c, x, z, yaw) {
    const s = Math.sin(yaw), k = Math.cos(yaw), air = this.air(c), wl = this.wet(x, z, air), H = c.H, hw = c.veh && c.veh.hw ? c.veh.hw * .8 : 2.6; if (!wl) return 0;
    const m = H ? H.m : 0, R = c.len / 2 + 4;
    for (const [a, b] of [[c.len * .46, 0], [-c.len * .46, 0], [c.len * .2, hw], [c.len * .2, -hw], [-c.len * .3, hw], [-c.len * .3, -hw]]) {
      const px = x + s * a + k * b, pz = z + k * a - s * b; if (this.wet(px, pz, air) !== wl) return 0;
      for (const v of Town.cars) {
        if (v === c || v.H && v.H.m * 4 < m) continue; const rr = R + (v.len || 0) / 2 + 4; if ((v.x - x) * (v.x - x) + (v.z - z) * (v.z - z) > rr * rr) continue;
        for (const u of v.units) if (Town.hitU(u, px, wl - .45, pz)) return 0;
      }
    }
    // where the blocks are loaded, every column of the hull too: open water under it and no rock, pile or bank in it (the one test of
    // every body, 71_occ.js: nothing is inside anything)
    // (the boats the player paddles, which come up to the bank and the boardwalk; a ferry or a ship docks at its quay by its own plan)
    if (c.veh && c.veh.row && Fauna.loaded(x, z) && (!Occ.afloat(c, x, z, yaw) || Occ.solid(c, x, z, yaw))) return 0;
    return wl;
  },
  // a lighter vessel the hull ran into goes with it and out to the side (as a car shoves a lighter one): moved by the hull's own step
  shove(c, dx, dz, wl) {
    const m = c.H.m, R = c.len / 2 + 30;
    for (const v of Town.cars) {
      if (v === c || !v.H || v.H.m * 4 >= m || Math.abs(v.x - c.x) > R || Math.abs(v.z - c.z) > R) continue;
      let hit = false; for (const u of c.units) if (Town.hitU(u, v.x, wl - .45, v.z)) { hit = true; break; } if (!hit) continue;
      const lx = Math.cos(c.yaw), lz = -Math.sin(c.yaw), sd = (v.x - c.x) * lx + (v.z - c.z) * lz >= 0 ? 1 : -1;
      v.x += dx + lx * sd * .6; v.z += dz + lz * sd * .6; v.v *= .5; if (v.H) v.r = (v.r || 0) * .5; Town.place(v, 0);
    }
  },
  // ---- one step: c.v surge, c.vs sway (to the side l = (cos yaw, −sin yaw)), c.r yaw rate; I { thr, rud, tw, side }; F the current (or
  // null: moored, the lines hold it) ----
  phys(c, I, dt, F) {
    const H = c.H; if (!(dt > 0)) return;
    const n = Math.max(1, Math.ceil(dt / HULL_SUB)), h = dt / n, ex = 1 - Math.exp(-h / H.T);
    const thr = clamp(I.thr || 0, -1, 1), rud = clamp(I.rud || 0, -1, 1), tw = clamp(I.tw || 0, -1, 1), sd = clamp(I.side || 0, -1, 1);
    let wl = 0;
    for (let j = 0; j < n; j++) {
      let u = c.v || 0, v = c.vs || 0, r = c.r || 0;
      u += ((thr >= 0 ? H.A : H.Ab) * thr - H.d1 * u - H.d2 * u * Math.abs(u)) * h; if (!thr && Math.abs(u) < H.stop) u = 0; u = clamp(u, -H.vb, H.vf);
      v += (H.S * sd - H.ds * v) * h;
      r += (H.Rr * rud * clamp(u / H.vr, -1, 1) + H.Rt * tw - r) * ex;
      const fx = F ? F[0] * h : 0, fz = F ? F[1] * h : 0, ny = c.yaw + r * h, sy = Math.sin(ny), cy = Math.cos(ny);
      const dx = sy * u * h + cy * v * h + fx, dz = cy * u * h - sy * v * h + fz, moving = dx || dz || r;
      const ox = c.x, oz = c.z;
      wl = moving ? this.free(c, c.x + dx, c.z + dz, ny) : this.wet(c.x, c.z);
      if (wl) { if (moving) { c.x += dx; c.z += dz; c.yaw = ny; } }
      else if ((wl = this.free(c, c.x + dx, c.z + dz, c.yaw))) { c.x += dx; c.z += dz; r = 0; }   // the bow against something: it slides without turning
      else if (u * h && (wl = this.free(c, c.x + Math.sin(c.yaw) * u * h, c.z + Math.cos(c.yaw) * u * h, c.yaw))) { c.x += Math.sin(c.yaw) * u * h; c.z += Math.cos(c.yaw) * u * h; v = 0; r = 0; }   // the current pushes it onto the bank: it stays there, the paddle still moves it
      else { u *= -.2; v *= -.2; r = 0; wl = this.wet(c.x, c.z); }
      c.v = u; c.vs = v; c.r = r; c.dist = (c.dist || 0) + Math.hypot(c.x - ox, c.z - oz);
      if (wl && (c.x !== ox || c.z !== oz)) this.shove(c, c.x - ox, c.z - oz, wl);
    }
    c.wl = wl || c.wl || 0;
  },
  // ---- the water under it: heave, pitch, roll (near the player, where the waves are worked out), less the bigger the hull ----
  float(c, dt) {
    const H = c.H, wl = c.wl || WL0; let hv = 0, pt = 0, rl = 0;
    if (Sea.on && Math.hypot(c.x - Walk.p.x, c.z - Walk.p.z) < HULL_R + c.len / 2) {
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), a = c.len * .4, b = Math.max(1, c.wid * .4), k = 1 / (1 + c.len / 200);
      const P = [[c.x + fx * a, c.z + fz * a], [c.x - fx * a, c.z - fz * a], [c.x + fz * b, c.z - fx * b], [c.x - fz * b, c.z + fx * b]], h = P.map(q => Sea.h(q[0], q[1]));
      hv = (h[0] + h[1] + h[2] + h[3]) / 4 * k; pt = clamp(Math.atan2(h[1] - h[0], 2 * a) * .9, -.4, .4); rl = Math.atan2(h[2] - h[3], 2 * b) * .6 * k;
      if (H.fb != null) { let top = Sea.lift(c.x, c.z); for (const q of P) top = Math.max(top, Sea.lift(q[0], q[1])); hv = Math.max(hv, top - H.fb); }   // an open boat: no column of water stands higher than its floor
    }
    const f = dt > 0 ? Math.min(1, dt * clamp(400 / c.len, 1.5, 8)) : 1;
    c.hv = (c.hv || 0) + (hv - (c.hv || 0)) * f; c.tilt = (c.tilt || 0) + (pt - (c.tilt || 0)) * f; c.bank = (c.bank || 0) + (rl - (c.bank || 0)) * f;
    if (c.veh && c.veh.kind === 'hover') { c.hv = 1.2 + Math.sin(Render.time * 3) * .05; c.tilt *= .3; c.bank *= .3; }   // a hovercraft rides its skirt
    c.y = wl - H.draft + c.hv;
  },
  // is the hull near enough to the player to move by the physics (anybody aboard keeps it so)
  near(c, p) { return Town.ride === c || Walk.ride && Walk.ride.car === c || Math.hypot(c.x - p.x, c.z - p.z) < HULL_R + c.len / 2; },
};

// ---------- the helm: the agent of every hull that keeps a plan (a timetable, a voyage) ----------
// ref { x, z, yaw, vx, vz, r }: where the plan wants the vessel now, its velocity over the ground and its turn. Returns the controls.
const Helm = {
  I: { thr: 0, rud: 0, tw: 0, side: 0 },
  ref(P, t, o) {   // a reference from a plan P(t, out) → [x, z, yaw]: the pose now and the velocity by a central difference
    const a = P(t - .1, this._a || (this._a = [0, 0, 0])), ax = a[0], az = a[1], ay = a[2], b = P(t + .1, this._b || (this._b = [0, 0, 0])), q = P(t, this._c || (this._c = [0, 0, 0]));
    o.x = q[0]; o.z = q[1]; o.yaw = q[2]; o.vx = (b[0] - ax) / .2; o.vz = (b[1] - az) / .2; o.r = _wrap(b[2] - ay) / .2;
    o.ax = (b[0] - 2 * q[0] + ax) / .01; o.az = (b[1] - 2 * q[1] + az) / .01; return o;   // and its acceleration (fed forward too)
  },
  follow(c, ref, F, dt) {
    const H = c.H, G = HELM, I = this.I, s = Math.sin(c.yaw), k = Math.cos(c.yaw);
    const ex = ref.x - c.x, ez = ref.z - c.z, es = ex * s + ez * k, el = ex * k - ez * s;   // the error ahead and to the side (l = (cos, −sin))
    const fx = F ? F[0] : 0, fz = F ? F[1] : 0;
    let rvx = ref.vx, rvz = ref.vz;
    if (typeof Occ !== 'undefined' && Occ.avoid && Math.hypot(rvx, rvz) > 2) {
      const av = Occ.avoid(c, c.x, c.z, rvx, rvz, dt || 1 / 30);
      if (av.who) { rvx = av.vx; rvz = av.vz; }
    }
    const wx = rvx - fx, wz = rvz - fz;    // the plan's velocity through the water
    const ur = wx * s + wz * k, vr = wx * k - wz * s, cap = G.cap * H.vf + 4;
    const ud = ur + clamp(G.kp * es, -cap, cap), vd = vr + clamp(G.kp * el, -cap, cap);
    // the heading: the plan's, and under way the sideways error turned into a heading towards the line (LOS, lookahead los lengths)
    const los = Math.abs(ur) > H.vr * .5 ? Math.atan2(el * Math.sign(ur), Math.max(20, G.los * c.len)) : 0;
    const rd = ref.r + G.ky * _wrap(ref.yaw + los - c.yaw);
    // the model inverted: the thrust that holds the drag at the wanted speed and makes up the difference
    const u = c.v || 0, v = c.vs || 0, r = c.r || 0, fa = (ref.ax || 0) * s + (ref.az || 0) * k, fl = (ref.ax || 0) * k - (ref.az || 0) * s;
    const au = H.d1 * ud + H.d2 * ud * Math.abs(ud) + G.ku * (ud - u) + fa;
    I.thr = clamp(au / (au >= 0 ? H.A : H.Ab), -1, 1);
    I.side = H.S ? clamp((H.ds * vd + G.kv * (vd - v) + fl) / H.S, -1, 1) : 0;
    const rc = rd + H.T * G.kr * (rd - r), ru = H.Rr * clamp(u / H.vr, -1, 1);
    I.rud = Math.abs(ru) > .02 ? clamp(rc / ru, -1, 1) : 0; I.tw = clamp((rc - ru * I.rud) / H.Rt, -1, 1);
    return I;
  },
  // far away: exactly on the plan, the velocity of the plan kept for when it comes near
  keep(c, ref) {
    const s = Math.sin(ref.yaw), k = Math.cos(ref.yaw), d = Math.hypot(ref.x - c.x, ref.z - c.z);
    c.x = ref.x; c.z = ref.z; c.yaw = ref.yaw; c.v = ref.vx * s + ref.vz * k; c.vs = ref.vx * k - ref.vz * s; c.r = ref.r; c.dist = (c.dist || 0) + d;
  },
};

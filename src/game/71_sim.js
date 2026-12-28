// ---------- the simulation level: plan, coarse, exact (docs/ARCHITECTURE.md "One simulation level") ----------
// CONTRACT. Every mover of the world has a plan: where it is and what it does at time t, a pure function of the seed and the world
// clock. How much more than the plan is computed for it depends only on how near an eye is, by one law for all of them:
//   SIM.PLAN    nobody near: no body, nothing stored, the mover is wherever its plan says;
//   SIM.COARSE  seen from afar or under the big map: a body that sits on the plan (off it only while it is bent, see below);
//   SIM.EXACT   near the player: the shared physics moves the body and its agent steers it to the plan.
// Sim.level(x, z, R, was) is that law (R = [exact, coarse] radii in cells of the kind of mover; a level is left SIM.H further out
// than it is entered, so a mover on the edge does not flicker). Sim.step(o, R, kit, t, dt) is the law of the change: coming up from
// the plan a mover starts on the plan (pose and velocity, so nothing jumps), going down to the plan it is put back on it.
// What a player does to a mover (pushed, stopped, frightened, sent somewhere) is a DEVIATION and lives only in Sim.dev: bend / bent /
// mend. It is kept in memory alone (never saved, never sent), and it is forgotten once no eye is within SIM.KEEP cells of the place:
// the mover is on its plan again. So nothing a player does ends a mover for good: there is no death, and what was damaged stays
// damaged only until it is repaired (the builders, 79_fix.js; the edits of the land are the player's and are kept by Hist / DB).
// Chance in a rule is Sim.rnd(seed, id, t, stream): a function of its key, so two devices and two runs draw the same.
// Sim.live(x, z) and Sim.R are the older question (is the point near an eye); the modules that still keep radii and a law of their
// own are listed in tools/sim.test.mjs and move here one by one.
const SIM = { PLAN: 0, COARSE: 1, EXACT: 2, H: .12, KEEP: 400, SWEEP: 256 };
const SIM_RING = 6;   // cells between two rings of Sim.visR one unit of k apart, where the horizon of sight cuts them
const Sim = {
  R: 170,   // 34 m
  // The big map is a second pair of eyes: once it is close enough to make out a person (BigMap.eye), life is shown around its middle,
  // wherever it was dragged. E = { x, y, z, r } — the middle of the map and the radius to the corners of the screen, or null.
  // While it is set, whatever makes bodies near the player (townsfolk, their cars, parked and passing cars, animals of the lairs, water life,
  // planes) makes them around the eye instead: those are all functions of the seed and the clock, so they are where they would be anyway.
  E: null,
  // the point the bodies are made around: the eye of the map while it watches, else the player
  eye(p) { return this.E || p; },
  // a radius around the player stretched to the screen of the map (the margin above the screen keeps the step between making and dropping)
  r(R) { const E = this.E; return E ? Math.max(R, E.r + R * .25) : R; },
  // coarse body horizon from Vis.far(size), bounded by k * this.R so high-DPI screens stay within loaded simulation chunks.
  // k also orders the rings of one family of makers (seen < made < dropped): a ring of a greater k lies SIM_RING cells a unit of k
  // further out on every screen. (Cut at the horizon alone, all the rings of a family were one circle on every screen but a large one:
  // a car of a road's stream is made between two of them and none was, and what is made at a circle was dropped at the same circle)
  visR(s, k = 2) {
    const vf = typeof Vis !== 'undefined' && Vis.far ? Vis.far(s) : s * 420;
    return Math.min(vf + k * SIM_RING, this.R * k);
  },
  // the speed of a body that a plan places: the way of this step over its time. Further than it could have gone (top: its fastest), it was put
  // there (the clock moved, it was late), and that is no speed: it keeps the one it had
  pace(step, dt, top, was) { const u = step / Math.max(dt, .001); return u > top * 2 ? Math.min(Math.abs(was || 0), top) : u; },
  // shared standing height lookup routed through 71_ground.js
  floor(x, z, y, o) { return typeof Ground !== 'undefined' && Ground.at ? Ground.at(x, z, y, o) : null; },
  // shared leg physics for walkers (people, animals, legends) steered by their agent ('life' or 'etho')
  walk(o, tx, tz, sp, dt, prof) {
    if (!(dt > 0)) return 0;
    const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz), stop = prof && prof.stop || .35;
    const trn = (a, b, r) => { let u = (b - a) % (Math.PI * 2); if (u > Math.PI) u -= Math.PI * 2; else if (u < -Math.PI) u += Math.PI * 2; return a + Math.max(-r, Math.min(r, u)); };
    if (d <= stop) {
      o.vx = o.vz = o.v = 0; o.gait = (o.gait || 0) + (0 - (o.gait || 0)) * Math.min(1, dt * 9);
      return 0;
    }
    const step = Math.min(d, sp * dt), useNav = prof !== false && typeof Nav !== 'undefined' && Nav.go && typeof Town !== 'undefined' && Town.loaded && Town.loaded(o.x, o.z);
    if (useNav) {
      const p0x = o.x, p0z = o.z, r = Nav.go(o, tx, tz, step, prof || Nav.MAN);
      if (r > 0) {
        const ux = o.nx != null ? o.nx : dx / d, uz = o.nz != null ? o.nz : dz / d;
        o.yaw = trn(o.yaw || 0, Math.atan2(ux, uz), dt * 8.5);
        o.vx = (o.x - p0x) / dt; o.vz = (o.z - p0z) / dt; o.v = Math.hypot(o.vx, o.vz);
        if (typeof Drop !== 'undefined' && Drop.feet && Nav.foot) { const fy = Nav.foot(o, o.x, o.z); if (fy !== null) Drop.feet(o, fy, dt); }
        o.gait = (o.gait || 0) + (1 - (o.gait || 0)) * Math.min(1, dt * 9);
        return 1;
      }
      o.vx = o.vz = o.v = 0; o.gait = (o.gait || 0) + (0 - (o.gait || 0)) * Math.min(1, dt * 9);
      return r;
    }
    const ux = dx / d, uz = dz / d;
    o.x += ux * step; o.z += uz * step;
    o.yaw = trn(o.yaw || 0, Math.atan2(ux, uz), dt * 8.5);
    o.vx = ux * (step / dt); o.vz = uz * (step / dt); o.v = step / dt;
    o.gait = (o.gait || 0) + (1 - (o.gait || 0)) * Math.min(1, dt * 9);
    return 1;
  },
  // shared fin physics for aquatic creatures (water_life, swimming fauna & legends) steered by 'etho'
  swim(o, tx, ty, tz, sp, dt, okFn, turnRate = 6) {
    if (!(dt > 0)) return 0;
    const dx = tx - o.x, dz = tz - o.z, dy = (ty != null ? ty : o.y) - (o.y || 0), d = Math.hypot(dx, dz);
    const trn = (a, b, r) => { let u = (b - a) % (Math.PI * 2); if (u > Math.PI) u -= Math.PI * 2; else if (u < -Math.PI) u += Math.PI * 2; return a + Math.max(-r, Math.min(r, u)); };
    const step = d > 1e-4 ? Math.min(d, sp * dt) : 0;
    const nx = d > 1e-4 ? o.x + dx / d * step : o.x, nz = d > 1e-4 ? o.z + dz / d * step : o.z;
    const ny = (o.y || 0) + dy * Math.min(1, dt * 12);
    if (okFn && !okFn(nx, ny, nz)) { o.vx = o.vz = o.v = 0; return -1; }
    const vx = (nx - o.x) / dt, vz = (nz - o.z) / dt, vy = (ny - (o.y || 0)) / dt, v = Math.hypot(vx, vz);
    if (v > .25 && v < 80) o.yaw = trn(o.yaw || 0, Math.atan2(nx - o.x, nz - o.z), dt * turnRate);
    o.x = nx; o.z = nz; o.y = ny; o.vx = vx; o.vy = vy; o.vz = vz; o.v = v;
    o.gait = (o.gait || 0) + ((v > .25 ? 1 : 0) - (o.gait || 0)) * Math.min(1, dt * 8);
    return v > .25 ? 1 : 0;
  },
  // is the point within the simulation radius (+ pad cells) of the player, or under the map that watches?
  live(x, z, pad) {
    if (this.dev.size && ++this.n >= SIM.SWEEP) this.forget();
    const p = Walk.p, E = this.E; if (!p) return true; let dx = x - p.x, dz = z - p.z, r = this.R + (pad || 0); if (dx * dx + dz * dz < r * r) return true;
    if (!E) return false; dx = x - E.x; dz = z - E.z; r = E.r + (pad || 0); return dx * dx + dz * dz < r * r;
  },
  // the level of a mover at (x, z): R = [exact, coarse] radii in cells from the player, was = its level before (0 when it had none).
  // Under the big map that watches it is at least coarse: a body is shown, the physics is the player's surroundings alone.
  level(x, z, R, was) {
    if (this.dev.size && ++this.n >= SIM.SWEEP) this.forget();
    const p = typeof Walk !== 'undefined' && Walk.p, E = this.E, h = 1 + SIM.H; if (!p) return SIM.PLAN;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < R[0] * (was >= SIM.EXACT ? h : 1)) return SIM.EXACT;
    if (d < R[1] * (was >= SIM.COARSE ? h : 1)) return SIM.COARSE;
    if (E && Math.hypot(x - E.x, z - E.z) < E.r * (was >= SIM.COARSE ? h : 1)) return SIM.COARSE;
    return SIM.PLAN;
  },
  // one step of a mover o (o.id, o.x, o.z, o.lv) by the one law. kit = { plan(o, t), exact(o, t, dt), coarse?(o, t, dt) }:
  // plan puts o where its plan has it at t, with the plan's velocity; exact moves it by the shared physics towards the plan; coarse
  // moves a bent mover back to its plan cheaply (without it, or while o is not bent, a coarse mover sits on the plan). Returns the level.
  step(o, R, kit, t, dt) {
    const was = o.lv | 0, lv = this.level(o.x, o.z, R, was);
    if (lv !== was) { if (lv === SIM.PLAN) this.mend(o.id); if (lv === SIM.PLAN || was === SIM.PLAN) kit.plan(o, t); o.lv = lv; }
    if (lv === SIM.EXACT) kit.exact(o, t, dt);
    else if (lv === SIM.COARSE && kit.coarse && this.dev.has(o.id)) kit.coarse(o, t, dt);
    else kit.plan(o, t);
    return lv;
  },
  // ---- chance in the rules: a number in [0, 1) that is a function of its key, never of who asked first ----
  // seed = the world's, id = the mover (a number or a string), t = the tick or the step of the plan the draw belongs to, stream = which
  // question of that mover it answers (0, 1, 2…: two questions never share a draw). The same key gives the same number on every device,
  // in any order of calls and after a reload. Math.random is for what only the eye sees (sparks, a wobble of a leaf) and decides nothing.
  rnd(seed, id, t, stream) {
    let k = id | 0; if (typeof id === 'string') { k = 2166136261; for (let i = 0; i < id.length; i++) k = Math.imul(k ^ id.charCodeAt(i), 16777619); }
    let h = Math.imul(seed | 0, 374761393) ^ Math.imul(k, 668265263) ^ Math.imul(t | 0, 1274126177) ^ Math.imul((stream | 0) + 1, 2246822519);
    h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  },
  // ---- deviations: what a player did to a mover, kept only while an eye is near ----
  dev: new Map(), n: 0,
  // mover id is off its plan at (x, z); d = what its system needs to know about it (merged into what is there). Returns the record
  bend(id, x, z, d) {
    let r = this.dev.get(id); if (!r) this.dev.set(id, r = { x, z, d: {} }); r.x = x; r.z = z; if (d) Object.assign(r.d, d);
    if (++this.n >= SIM.SWEEP) this.forget(); return r;
  },
  // what is known of mover id's deviation (the d given to bend), or null when it is on its plan
  bent(id) { if (++this.n >= SIM.SWEEP) this.forget(); const r = this.dev.get(id); return r ? r.d : null; },
  // mover id is back on its plan
  mend(id) { this.dev.delete(id); },
  // drop every deviation no eye is within SIM.KEEP cells of (every question asked of Sim counts towards the next sweep, so it runs about once a frame)
  forget() {
    this.n = 0; const p = typeof Walk !== 'undefined' && Walk.p, E = this.E;
    for (const [id, r] of this.dev) {
      if (p && Math.hypot(r.x - p.x, r.z - p.z) < SIM.KEEP) continue;
      if (E && Math.hypot(r.x - E.x, r.z - E.z) < E.r + SIM.KEEP) continue;
      this.dev.delete(id);
    }
  },
};

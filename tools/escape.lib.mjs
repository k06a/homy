// The escape course in the page (tools/escape.mjs runs it headless; tools/shots/<build>.mjs pictures it): ESC.run(name, algo, o).
// A driver of the game is put where it cannot just drive on (a blind alley, a street too narrow to turn in, boxed in between parked cars, nose
// against a wall, a post at the corner it took too tight…) and has to get to a goal pose behind it, through the one physics of every vehicle
// (Drive.phys: throttle, brake, steering, the bicycle of Kin), with the logic of a driver of the traffic who left its way (Drive.pilot:
// Pilot.unbox plans a manoeuvre when it is stuck or faces away from where it has to go, else it steers at the goal line and backs up a
// little when stuck). The algorithms (algo):
//   old      — the driver before build 381: steer at the goal line, back up for 1.3 s with the wheel the other way when stuck (no ghosting here);
//   a347     — hybrid A* as in build 347 (no Reeds–Shepp, arcs of 3 cells at .9 lock, a cell of room then less), driven by Pilot.manIn;
//   rs       — the tiers of build 381 without the K-turn: hybrid A* with the Reeds–Shepp heuristic and shot, coarse → fine → "по чуть-чуть";
//   shuffle  — only the K-turn (full lock forward and back until the heading is right), then the old steering;
//   new      — the driver of build 381: the tiers, then the K-turn when they find nothing.
// Measured: out (the goal reached in time), t (seconds of the world), touch (times the car came within 0.3 cell of a wall, a post or a
// parked car: a scrape), hits (people passed closer than a cell), broke (blocks broken), moves, cpu (ms spent planning), why.
export function lib() {
  const W = G.Walk, w = W.w, sp = w.meta.spawn, P = G.Pilot, D = G.Drive;
  const OX = Math.floor(sp.x), OZ = Math.floor(sp.z), Y0 = Math.floor(sp.y) + 90, HX = 200, HZ = 200;   // the floor: ±HX × ±HZ cells around (OX, OZ) at Y0 - 1 (wide enough for the goal of a bus: deadend_car_bus ends 130 cells out and 30 more for its half length)
  const floor = w.bid(G.MAT.concrete, '#8c9096'), wall = w.bid(G.MAT.concrete, '#d9cdb8'), post = w.bid(G.MAT.wood, '#ff7a1a'), kerb = w.bid(G.MAT.concrete, '#b8b8b0'), crate = w.bid(G.MAT.wood, '#9a6a3a');
  const E = window.ESC = { made: false, cells: [], parked: [] };
  const clr = () => { for (let x = -HX; x <= HX; x++) for (let z = -HZ; z <= HZ; z++) { const X = OX + x, Z = OZ + z; if (w.get(X, Y0 - 1, Z) !== floor) w.set(X, Y0 - 1, Z, floor); for (let Y = Y0; Y < Y0 + 9; Y++) if (w.get(X, Y, Z)) w.set(X, Y, Z, 0); } };
  const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
  const RNG = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  // the builder a scenario lays its things with (local cells: x right, z ahead; yaw 0 faces +z)
  const B = {
    box(x0, x1, z0, z1, h, id, y0) { for (let x = Math.floor(Math.min(x0, x1)); x <= Math.floor(Math.max(x0, x1)); x++) for (let z = Math.floor(Math.min(z0, z1)); z <= Math.floor(Math.max(z0, z1)); z++) for (let y = y0 || 0; y < (y0 || 0) + (h || 5); y++) { w.set(OX + x, Y0 + y, OZ + z, id || wall); E.cells.push([OX + x, Y0 + y, OZ + z]); } },
    post(x, z, h) { this.box(x, x, z, z, h || 4, post); },
    kerb(x0, x1, z0, z1) { this.box(x0, x1, z0, z1, 1, kerb); },
    park(kind, x, z, yaw, seed) { const k = G.Town.build(kind, OX + x, OZ + z, yaw, { solo: 1, seed: seed || 3 }); if (!k) return null; k.y = Y0; k.mode = 'park'; k.v = 0; k.empty = true; G.Town.place(k, 0); k.y = Y0; for (const u of k.units) u.y = Y0; G.Town.cars.push(k); E.parked.push([k, k.x, k.z]); return k; },
    walker(o) { E.life.push({ o: { x: OX + o.x, z: OZ + o.z, y: Y0, vx: 0, vz: 0, yaw: 0 }, q: o, t: 0 }); },
  };
  // the scenarios: (car) → { start, goal, lay(B), T? }; L, Wd: length and width of the car, r: its smallest turning radius
  const BR = (L, Wd, r) => SC.bridge.f(L, Wd, r);
  const SC = E.sc = {
    // a blind alley a car and a half wide; out of it backwards into the street across its mouth, then away to the right
    deadend: { kind: 'car', f(L, Wd, r) { const aw = Wd / 2 + 2.5, al = Math.round(L * 2.2), sw = Math.round(L * 1.4), z0 = -L;
      return { start: [0, z0 + al - L / 2 - 2, 0], goal: [L * 2.2, z0 - sw / 2, Math.PI / 2], lay: B => { B.box(-aw - 2, -aw - 1, z0, z0 + al + 2); B.box(aw + 1, aw + 2, z0, z0 + al + 2); B.box(-aw - 2, aw + 2, z0 + al + 1, z0 + al + 2); B.box(-90, -aw - 1, z0 - 1, z0); B.box(aw + 1, 90, z0 - 1, z0); B.box(-90, 90, z0 - sw - 2, z0 - sw - 1); } }; } },
    // a street 1.25 car lengths between house walls: turn round in it
    narrow: { kind: 'car', f(L, Wd, r) { const h = Math.round(L * .625);
      return { start: [h / 2 - Wd / 2 - 2, 0, 0], goal: [-h / 2 + Wd / 2 + 2, -2, Math.PI], lay: B => { B.box(-h - 2, -h - 1, -150, 150); B.box(h + 1, h + 2, -150, 150); } }; } },
    // parked at the kerb with a car a third of a length in front and behind, a house wall beside: pull out into the street
    boxed: { kind: 'car', f(L, Wd, r) { const g = Math.round(L * .3), kx = Wd / 2 + 1.5;
      return { start: [0, 0, 0], goal: [-Wd - 4, L * 2.5, 0], lay: B => { B.box(kx + 3, kx + 4, -150, 150); B.kerb(kx, kx + 2, -150, 150); B.box(-Wd * 3 - 12, -Wd * 3 - 11, -150, 150); B.park('car', 0, L + g, 0, 5); B.park('car', 0, -L - g, 0, 9); } }; } },
    // the same, a sixth of a length to spare at either end (an inch at a time)
    boxed6: { kind: 'car', f(L, Wd, r) { const g = Math.round(L * .17), kx = Wd / 2 + 1.5;
      return { start: [0, 0, 0], goal: [-Wd - 4, L * 2.5, 0], lay: B => { B.box(kx + 3, kx + 4, -150, 150); B.kerb(kx, kx + 2, -150, 150); B.box(-Wd * 3 - 12, -Wd * 3 - 11, -150, 150); B.park('car_van', 0, L + g + 2, 0, 5); B.park('car', 0, -L - g, 0, 9); } }; } },
    // a street ends in a wall, the car's nose a cell from it: turn round. The street is as wide as the diagonal of the car and three cells
    // (60 cm): a car can turn across it at all only that way, an inch at a time
    wallnose: { kind: 'car', f(L, Wd, r) { const h = Math.ceil((Math.hypot(L, Wd) + 2) / 2), ze = 30;
      return { start: [h / 2 - Wd / 2 - 1.5, ze - L / 2 - 1.5, 0], goal: [-h / 2 + Wd / 2 + 2, ze - L * 3, Math.PI], lay: B => { B.box(-h - 2, -h - 1, -150, ze + 2); B.box(h + 1, h + 2, -150, ze + 2); B.box(-h - 2, h + 2, ze, ze + 2); } }; } },
    // into a side street on the right taken too tight: the front corner against a post at the inside corner of the turn
    bollard: { kind: 'car', f(L, Wd, r) { const sw = Wd + 6, hw = L * .8, zc = 20, y = .5, hl = L / 2, hc = Wd / 2, cx = hw - 3.4, cz = zc - 3.4;   // (the front right corner a cell from the post)
      return { start: [cx - Math.sin(y) * hl - Math.cos(y) * hc, cz - Math.cos(y) * hl + Math.sin(y) * hc, y], goal: [hw + L * 2.5, zc + sw / 2, Math.PI / 2], lay: B => { B.box(-hw - 2, -hw - 1, -150, 150); B.box(hw + 1, hw + 2, -150, zc - 1); B.box(hw + 1, 110, zc + sw + 1, zc + sw + 2); B.box(hw + 1, 110, zc - 2, zc - 1); B.post(hw - 2, zc - 2); B.box(-hw - 2, hw + 2, zc + L * 3, zc + L * 3 + 1); } }; } },
    // a road that bends to the right while it climbs an embankment (no rails on it) onto a bridge deck six blocks up over open ground (rails
    // on the deck): driven along at the pace of a town road, it must line up with the deck and never leave the road or fall off
    bridge: { kind: 'car', f(L, Wd, r) { const Rc = 45, H = 6, rw = 7, z0 = -40, pts = [], hs = [];
      for (let z = -170; z < z0; z++) { pts.push([0, z]); hs.push(0); }
      const n = Math.round(Rc * Math.PI / 2); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; pts.push([Rc - Rc * Math.cos(a), z0 + Rc * Math.sin(a)]); hs.push(Math.round(H * i / n)); }
      for (let x = Rc + 1; x <= Rc + 100; x++) { pts.push([x, z0 + Rc]); hs.push(H); }   // (the deck goes on 30 cells past the end of the way)
      return { start: [0, -165, 0], way: pts.slice(0, -30), v: 30, T: 60, H, rw, hs, lay: B => {
        const top = new Map(); pts.forEach((q, i) => { for (let a = -rw; a <= rw; a++) for (let b = -rw; b <= rw; b++) if (a * a + b * b <= rw * rw) { const k = Math.floor(q[0] + a) + ',' + Math.floor(q[1] + b); top.set(k, Math.max(top.get(k) || 0, hs[i] + (i >= pts.length - 101 ? 100 : 0))); } });
        for (const [k, h] of top) { const [x, z] = k.split(',').map(Number); if (h >= 100) B.box(x, x, z, z, 1, null, h - 100 - 1); else if (h > 0) B.box(x, x, z, z, h); }
        for (let x = Rc + 1; x <= Rc + 100; x++) for (const zz of [z0 + Rc - rw - 1, z0 + Rc + rw + 1]) B.box(x, x, zz, zz, 2, null, H);
      } }; } },
    // a road that climbs in whole blocks, a step of one block at a time (the decks of the old worlds, rough ground): up at 1 in 5 (about the
    // steepest road of any world, SP_CLIMB) with its crest and its dip rounded as the roads are (SP_VR; here half that radius: 200 cells, a
    // vehicle's nose and tail clear them), 14 blocks up onto a level stretch and down again the same way. Every wheeled vehicle drives it at
    // the pace of a road, and no driver takes the steps for a wall (Pilot.clear, Taxi.core, Town.ahead: c.blk 'wall', counted in res.wl
    // while the car is on them). step: one block up onto a long level stretch and one down (a kerb, the end of a wooden deck)
    stairs: { kind: 'car', f(L, Wd, r, sd, one) { const rw = 7, pts = [], hs = [], R = 200, g = .2, za = -120, c1 = R * g, s1 = 30, top = c1 * g / 2 * 2 + s1 * g, zp = za + 2 * c1 + s1, pl = 40;
      const up = d => d <= 0 ? 0 : d < c1 ? d * d / (2 * R) : d < c1 + s1 ? c1 * g / 2 + (d - c1) * g : d < 2 * c1 + s1 ? top - (2 * c1 + s1 - d) ** 2 / (2 * R) : top;
      const y = z => one ? (z >= -70 && z < 10 ? 1 : 0) : Math.min(up(z - za), up(zp + pl + 2 * c1 + s1 - z));
      for (let z = -170; z <= 170; z++) { pts.push([0, z]); hs.push(Math.floor(y(z) + 1e-6)); }
      return { start: [0, -165, 0], way: pts.slice(0, -30), v: 24, T: 60, H: Math.max(...hs), rw, hs, stairs: 1, lay: B => { pts.forEach((q, i) => { if (hs[i] > 0) B.box(-rw, rw, q[1], q[1], hs[i]); }); } }; } },
    // off the road beside the embankment of that bridge, facing away, between the road and a wall: back onto the road, facing along it
    offroad: { kind: 'car', f(L, Wd, r) { const g = BR(L, Wd, r);
      return { start: [-7 - Wd / 2 - 4, -100, Math.PI * .92], goal: [0, -70, 0], lay: B => { g.lay(B); B.box(-7 - Wd - 12, -7 - Wd - 11, -150, -30); B.box(-7 - Wd - 12, -8, -122, -121); } }; } },
    // the taxi at the end of the home street: two lanes of 4 m with kerbs and lamp posts, a wall across the end, its nose two cells from it
    taxiend: { kind: 'car_taxi', f(L, Wd, r) { const z1 = 14, z0 = -13, ze = 40;   // the carriageway x from z0 to z1 (27 cells), as ROAD
      return { start: [z1 - 7, ze - L / 2 - 2, 0], goal: [z0 + 7, ze - L * 3.5, Math.PI], lay: B => { B.kerb(z1 + 1, z1 + 6, -150, ze); B.kerb(z0 - 6, z0 - 1, -150, ze); for (let z = -140; z < ze; z += 12) { B.post(z1 + 2, z, 3); B.post(z0 - 2, z, 3); } B.box(z1 + 7, z1 + 8, -150, ze); B.box(z0 - 8, z0 - 7, -150, ze); B.box(z0 - 8, z1 + 8, ze, ze + 2); } }; } },
    // a bus at the end of a cul-de-sac whose turning head is too small for it
    busend: { kind: 'car_bus', f(L, Wd, r) { const h = Math.round(Wd / 2 + 8), b = Math.round(r * .9), ze = 60;
      return { start: [h / 2 - 3, ze - b - L * .1, 0], goal: [-h / 2 + 3, ze - b * 2 - L * 2, Math.PI], T: 180, lay: B => { B.box(-h - 2, -h - 1, -190, ze - b * 2); B.box(h + 1, h + 2, -190, ze - b * 2); B.box(-b - 2, -b - 1, ze - b * 2, ze); B.box(b + 1, b + 2, ze - b * 2, ze); B.box(-b - 2, -h - 1, ze - b * 2 - 1, ze - b * 2); B.box(h + 1, b + 2, ze - b * 2 - 1, ze - b * 2); B.box(-b - 2, b + 2, ze, ze + 2); } }; } },
    // a monster truck in a lane its width and four cells, closed at the end, with a driveway on the left (its width and ten cells, its length
    // and a half deep) to turn in
    monster: { kind: 'car_monster', f(L, Wd, r) { const h = Wd / 2 + 2, ze = 40, dz = ze - L * .4, dw = Wd + 10;
      return { start: [0, ze - L / 2 - 2, 0], goal: [0, ze - L * 4, Math.PI], lay: B => { B.box(h + 1, h + 2, -180, ze + 2); B.box(-h - 2, -h - 1, -180, dz - dw); B.box(-h - 2, -h - 1, dz, ze + 2); B.box(-h - L * 1.4, -h - 1, dz - dw - 2, dz - dw - 1); B.box(-h - L * 1.4, -h - 1, dz, dz + 1); B.box(-h - L * 1.4 - 2, -h - L * 1.4 - 1, dz - dw - 2, dz + 1); B.box(-h - 2, h + 2, ze, ze + 2); } }; } },
    // turn round in a street between rows of parked cars, people walking along it and across
    crowd: { kind: 'car', f(L, Wd, r) { const h = Math.round(L * .95);
      return { start: [Wd / 2 + 1, 0, 0], goal: [-Wd / 2 - 1, -L, Math.PI], lay: B => { B.box(-h - 2, -h - 1, -150, 150); B.box(h + 1, h + 2, -150, 150); for (let z = -120; z <= 120; z += Math.round(L * 1.3)) { if (Math.abs(z) > L * 1.6) { B.park('car', h - Wd / 2 - .5, z, 0, 11 + z); B.park('car', -h + Wd / 2 + .5, z, Math.PI, 31 + z); } }
        B.walker({ x: -h + 2, z: L * 1.2, vx: 2.5, vz: 0, at: 3 }); B.walker({ x: h - 2, z: -L * .8, vx: -2, vz: 0, at: 9 }); B.walker({ x: 0, z: -60, vx: 0, vz: 3, at: 0 }); } }; } },
    // a yard behind walls with crates and posts strewn about at random, one gate: get out of it (a seed of the clutter: clutter1 … clutter9)
    clutter: { kind: 'car', f(L, Wd, r, seed) { const R = RNG(seed * 7919 + 13), hx = Math.round(L * 1.5), hz = Math.round(L * 1.5), gw = Wd + 6, pts = [];
      const y0 = (R() - .5) * 2 * Math.PI, gx = (R() - .5) * (hx - gw);
      return { start: [0, 0, y0], goal: [gx, -hz - L * 2, Math.PI], lay: B => {
        B.box(-hx - 2, -hx - 1, -hz, hz); B.box(hx + 1, hx + 2, -hz, hz); B.box(-hx - 2, hx + 2, hz + 1, hz + 2); B.box(-hx - 2, gx - gw / 2 - 1, -hz - 2, -hz - 1); B.box(gx + gw / 2 + 1, hx + 2, -hz - 2, -hz - 1);
        B.box(-90, -40, -hz - L * 3.4, -hz - L * 3.4 + 1);
        for (let k = 0; k < 18; k++) { const x = (R() - .5) * 2 * (hx - 2), z = (R() - .5) * 2 * (hz - 2); if (Math.hypot(x, z) < L * .6 + 6 || Math.abs(x - gx) < gw && z < -hz + L * .7) continue; if (R() < .6) B.post(x, z, 3); else B.box(x, x + 1 + Math.floor(R() * 3), z, z + 1 + Math.floor(R() * 3), 3, crate); }
      } }; } },
  };
  // the sizes: the same narrow street and blind alley for a small car, a van, a bus and a monster truck
  for (const k of ['car_mini', 'car_van', 'car_xl', 'car_bus', 'car_monster']) { SC['narrow_' + k] = { kind: k, f: SC.narrow.f }; SC['deadend_' + k] = { kind: k, f: SC.deadend.f }; }
  SC.step = { kind: 'car', f: (L, Wd, r) => SC.stairs.f(L, Wd, r, 1, 1) };
  for (const k of ['car_van', 'car_bus', 'car_taxi', 'car_xl']) { SC['stairs_' + k] = { kind: k, f: SC.stairs.f }; SC['step_' + k] = { kind: k, f: SC.step.f }; }
  // the driver of the run: as Drive.pilot steers a car of the traffic back to its lane, with the goal line instead of the lane
  const drive = (c, g, algo, dt) => {
    const gx = OX + g[0], gz = OZ + g[1], gy = g[2], fx = Math.sin(gy), fz = Math.cos(gy), ax = (c.x - gx) * fx + (c.z - gz) * fz, lat = (c.x - gx) * fz - (c.z - gz) * fx;
    let u = null;
    if (algo !== 'old') u = P.unbox(c, dt, () => [gx, gz, gy], c.stuck > 1 || c.rev > 0 || Math.abs(wrap(gy - c.yaw)) > 1.75 && !(c.uf > 0));
    let thr, st;
    if (u) { [thr, st] = u; c.stuck = 0; c.rev = 0; }
    else {
      const off = Math.abs(lat), tx = gx + fx * (ax + 8 + Math.min(30, off)), tz = gz + fz * (ax + 8 + Math.min(30, off)), d = wrap(Math.atan2(tx - c.x, tz - c.z) - c.yaw); st = Math.max(-1, Math.min(1, -d * 2.5));
      if (c.rev > 0) { c.rev -= dt; thr = -.8; st = -st; }
      else { c.stuck = Math.abs(c.v) < .4 ? (c.stuck || 0) + dt : 0; if (c.stuck > 2) { c.stuck = 0; c.rev = 1.3; } thr = c.v < (Math.abs(d) > .6 ? 7 : 14) ? .7 : 0; }
      if (algo !== 'old') [thr, st] = P.safe(c, thr, st);   // (the new driver feels its way: Pilot.safe)
      else { const sg = Math.abs(c.v) > .3 ? Math.sign(c.v) : Math.sign(thr), look = c.v * c.v / (2 * G.Vcls.get(c).brk) + 2, hx = Math.sin(c.yaw), hz = Math.cos(c.yaw);
        if (sg && !G.Occ.free(c, c.x + hx * sg * look, c.z + hz * sg * look, c.yaw)) thr = Math.abs(c.v) > .3 ? -sg : 0; }
    }
    D.phys(c, thr, st, dt); c.jy = 0; G.Town.place(c, dt);
    return Math.abs(wrap(gy - c.yaw)) < .3 && Math.abs(lat) < 3 && ax > -3;
  };
  E.algos = {
    old: null,
    a347: { tiers: [{ k: 'a347', rs: false, arc: 3, lock: .9, margin: 1.45, sp: 1.2, max: 40000 }, { k: 'a347b', rs: false, arc: 3, lock: .9, margin: .85, sp: 1.2, max: 40000 }], shuffle: false },
    rs: { shuffle: false },
    shuffle: { tiers: [], shuffle: true },
    new: {},
  };
  // the touch test: the outline of the car (every half cell) in a solid cell at body height, or a parked car pushed
  // (the body as it is tilted on a slope or a flight of steps, c.tilt: its nose stands higher than its middle going up)
  const touching = c => { const tl = Math.tan(c.tilt || 0); for (const u of c.units) { const s = Math.sin(u.yaw), cs = Math.cos(u.yaw), hl = u.len / 2, hw = u.wid / 2, na = Math.ceil(u.len / .5), nb = Math.ceil(u.wid / .5);
    const at = (a, b) => { const X = Math.floor(u.x + s * a + cs * b), Z = Math.floor(u.z + cs * a - s * b), y = Math.round(c.y - tl * a); for (let Y = y + 1; Y <= y + 4; Y++) if (w.solid(X, Y, Z) && (Y > y + 1 || w.solid(X, Y + 1, Z))) return true; return false; };   // (a step of one up: the slope the wheels climb)
    for (let i = 0; i <= na; i++) { const a = -hl + u.len * i / na; if (at(a, -hw) || at(a, hw)) return true; } for (let j = 0; j <= nb; j++) { const b = -hw + u.wid * j / nb; if (at(-hl, b) || at(hl, b)) return true; } }
    for (const [k, x, z] of E.parked) if (Math.hypot(k.x - x, k.z - z) > .15) return true; return false; };
  E.ground = () => { clr(); E.made = true; };
  E.clean = () => { for (const [k] of E.parked) { const i = G.Town.cars.indexOf(k); if (i >= 0) G.Town.cars.splice(i, 1); } E.parked = []; for (const q of E.cells) w.set(q[0], q[1], q[2], 0); E.cells = []; clr(); G.Crash.list && (G.Crash.list.length = 0); };
  // a scenario laid out and its car at the start: { c, X (start, goal…), S, L, Wd }
  E.setup = name => {
    const m = /^(\D+?)(\d+)$/.exec(name), S = SC[m && SC[m[1]] && !SC[name] ? m[1] : name], seed = m && !SC[name] ? +m[2] : 1;
    const p = W.p; p.fly = true; p.x = OX; p.z = OZ; p.y = Y0 + 50; p.vy = 0;
    const c = G.Town.build(S.kind, OX, OZ, 0, { solo: 1, seed: 7 }); c.mode = 'drill'; c.drv = null; c.v = 0; c.phy = 0;
    const L = c.len, Wd = c.wid, r = G.Kin.rmin(c), X = S.f(L, Wd, r, seed); E.life = [];
    c.x = OX + X.start[0]; c.z = OZ + X.start[1]; c.yaw = X.start[2]; c.y = Y0; c.kt = null; G.Town.place(c, 0); c.y = Y0;
    X.lay(B); G.Crash.sync = 1; E.c = c; E.X = X;
    return { c, X, S, L, Wd };
  };
  // the tiers one by one on a scenario (debugging): what each found, how many poses, how long
  E.tiers = (name, tiers) => {
    if (!E.made) E.ground(); const { c, X } = E.setup(name), out = [], g = [OX + X.goal[0], OZ + X.goal[1], X.goal[2]];
    out.push({ L: c.len, W: c.wid, r: G.Kin.rmin(c), wb: G.Kin.geo(c).wb });
    for (const t of tiers || PT()) { const t0 = performance.now(), M = P.plan(c, g[0], g[1], g[2], { R: 30, tiers: [t], shuffle: false }); out.push({ k: t.k, ok: !!M, n: G.Plan.last.n, open: G.Plan.last.open, moves: M && M.moves.length, ms: Math.round(performance.now() - t0) }); }
    { const t0 = performance.now(), S = G.Plan.shuffle(c, g[2], {}); out.push({ k: 'shuffle', ok: !!S, moves: S && S.n, ms: Math.round(performance.now() - t0) }); }
    E.clean(); return out;
  };
  const PT = () => [{ k: 'coarse', arc: 3, lock: .9, margin: 1.45, sp: 1.2, max: 12000 }, { k: 'fine', arc: 1.5, lock: 1, margin: .85, sp: .6, cell: .5, nh: 96, max: 16000 }, { k: 'inch', arc: .75, lock: 1, margin: .5, sp: .5, cell: .5, nh: 144, max: 20000 }];
  // one run: the scenario `name` (clutter3 → clutter with seed 3), the algorithm; o: { rec (poses every 4th frame), stop (seconds: halt
  // there and leave everything standing, for a picture) }
  E.run = (name, algo, o = {}) => {
    const t00 = performance.now(); if (!E.made) E.ground();
    if (E.left) { const k = G.Town.cars.indexOf(E.left); if (k >= 0) G.Town.cars.splice(k, 1); E.left = null; E.clean(); }
    if (E.pair) { for (const c of E.pair) { const k = G.Town.cars.indexOf(c); if (k >= 0) G.Town.cars.splice(k, 1); } E.pair = null; E.clean(); }
    const { c, X, S, L, Wd } = E.setup(name);
    const NB = G.Nav.bodies; G.Nav.bodies = E.life.map(l => ({ o: l.o, car: 0 }));
    P.algo = E.algos[algo] || {}; const old = P.near; P.near = q => q === c || old.call(P, q);
    const dt = 1 / 60, T = X.T || 120, res = { name, algo, kind: S.kind, out: false, t: 0, touch: 0, hits: 0, broke: 0, moves: 0, plans: 0, cpu: 0, how: '' }, fr = [];
    let was = false;
    if (X.way) {   // a way to drive along (Pilot.go: the wheel, the pedals, a manoeuvre round whatever blocks it)
      const xs = Float32Array.from(X.way, q => OX + q[0]), zs = Float32Array.from(X.way, q => OZ + q[1]), Wy = G.Plan.way(xs, zs), Gw = { W: Wy, s: 0, v: X.v, o: { thr: 1 } }; res.off = 0; res.fell = 0;
      const nl = X.stairs && G.Navi.line(X.way.map(q => [OX + q[0], OZ + q[1]])); if (nl) { res.wl = 0; res.vmin = 1e9; }
      for (let f = 0; f < T * 60; f++) {
        const fin = P.go(c, Gw, dt); res.t += dt;
        if (nl && Gw.s > 30 && Gw.s < X.way.length - 40) {   // on the steps: what the drivers make of them (a wall is a wall for the taxi and the traffic alike)
          const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), cw = G.Taxi.core(c, c.x + fx * 1.5, c.z + fz * 1.5, c.yaw, c.y, c.tilt);
          G.Town.ahead(c, nl, Gw.s, { brk: 21, gap: 5 }); const tw = c.blk === 'wall' && [0, 10, 20, 30, 40, 50, 60, 70, 80].every(e => G.Town.loaded(c.x + fx * (c.len / 2 + e), c.z + fz * (c.len / 2 + e)));   // (Law.ground knows the blocks only where the land is made: here the course is laid by hand over land that mostly is not)
          if (cw || tw) { res.wl++; if (!res.wlw) res.wlw = (cw ? 'Taxi.core' : 'Town.ahead ' + JSON.stringify(c.wbk)) + ' at z ' + (c.z - OZ).toFixed(1) + ' y ' + (c.y - Y0).toFixed(1) + ' tilt ' + (c.tilt || 0).toFixed(2); }
          if (Gw.s > 60) res.vmin = Math.min(res.vmin, c.v); }
        const i = Math.max(0, Math.min(X.way.length - 1, Math.round(Gw.s))), q = Wy.at(Gw.s), d = Math.hypot(q[0] - c.x, q[1] - c.z), h = X.hs[i];
        if (d > X.rw - Wd / 2 + .5) res.off += dt; if (c.y < Y0 + h - 2.5 && !res.fell) { res.fell = 1; res.why = 'fell at ' + (c.x - OX).toFixed(0) + ',' + (c.z - OZ).toFixed(0) + ' y ' + (c.y - Y0).toFixed(1) + ' / ' + h; }
        const tc = touching(c); if (tc && !was) res.touch++; was = tc;
      if (o.rec && f % 4 === 0) fr.push([+(c.x - OX).toFixed(2), +(c.z - OZ).toFixed(2), +c.yaw.toFixed(3), +(c.wa || 0).toFixed(3), tc ? 1 : 0, [], +(c.y - Y0).toFixed(2), +c.v.toFixed(1), +(Gw.wait || 0).toFixed(1), !!Gw.M]);
        if (fin) { res.out = !res.fell; break; }
        if (o.stop && res.t >= o.stop) break;
      }
      res.off = +res.off.toFixed(1); X.goal = X.goal || [X.way[X.way.length - 1][0], X.way[X.way.length - 1][1], Math.PI / 2];
    } else
    for (let f = 0; f < T * 60; f++) {
      for (const l of E.life) { const q = l.q; l.t += dt; const on = l.t > (q.at || 0); l.o.vx = on ? q.vx : 0; l.o.vz = on ? q.vz : 0; l.o.x += l.o.vx * dt; l.o.z += l.o.vz * dt; if (on) l.o.yaw = Math.atan2(q.vx, q.vz);
        if (!l.hit && Math.abs(c.v) > .5 && c.units.some(u => D.inside(u, u.x, u.z, u.yaw, l.o.x, l.o.z, 1))) { l.hit = true; res.hits++; (res.hitAt = res.hitAt || []).push([+res.t.toFixed(1), c.um ? c.um.i : c.uj ? -2 : -1, +c.v.toFixed(1), +(l.o.x - c.x).toFixed(1), +(l.o.z - c.z).toFixed(1), +c.yaw.toFixed(2)]); } }
      const um = c.um; const done = drive(c, X.goal, algo, dt); res.t += dt;
      if (c.um && c.um !== um) { res.plans++; res.moves += c.um.moves.length; res.how = (res.how ? res.how + '+' : '') + c.um.how; }
      const tc = touching(c); if (tc && !was) res.touch++; was = tc;
      if (o.rec && f % 4 === 0) fr.push([+(c.x - OX).toFixed(2), +(c.z - OZ).toFixed(2), +c.yaw.toFixed(3), +(c.wa || 0).toFixed(3), tc ? 1 : 0, E.life.map(l => [+(l.o.x - OX).toFixed(1), +(l.o.z - OZ).toFixed(1)]), 0, c.um ? c.um.i : c.uj ? -2 : -1, +c.v.toFixed(2), c.dbg]);
      if (done) { res.out = true; break; }
      if (o.stop && res.t >= o.stop) break;
    }
    res.cpu = Math.round(c.ucpu || 0); res.fails = c.uf || 0;
    for (const q of E.cells) if (!w.solid(q[0], q[1], q[2])) { res.broke++; if (res.broke <= 6) (res.bk = res.bk || []).push([q[0] - OX, q[1] - Y0, q[2] - OZ]); }
    G.Nav.bodies = NB; P.near = old; P.algo = null;
    if (o.rec) res.rec = { fr, len: L, wid: Wd, cells: E.cells.map(q => [q[0] - OX, q[1] - Y0, q[2] - OZ]), parked: E.parked.map(([k]) => [+(k.x - OX).toFixed(1), +(k.z - OZ).toFixed(1), +k.yaw.toFixed(3), k.len, k.wid]), goal: X.goal, start: X.start };
    if (o.stop) { c.v = 0; c.mode = 'park'; if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); for (const u of c.units) G.Town.wear(u, G.Town.it(c.kind + '~' + u.it.vn)); E.left = c; E.it = c;   // (a car outside Town.cars is nobody's: the parked ones built after it may have taken the memory of its model)
      E.ox = OX; E.oz = OZ; E.y0 = Y0; return Object.assign(res, { t: +res.t.toFixed(1) }); }
    E.clean();
    res.t = +res.t.toFixed(1); res.wall = Math.round(performance.now() - t00); return res;
  };
  // Meeting on a dirt track (no lanes: both keep to the middle, Town.pass): two cars of the road traffic (Town.stepRoute, as on any road
  // between towns) drive towards each other along a straight track; each must move over to its right and get by, or, with too little room
  // for both, one backs up to where there is. meet: open ground both sides; meetwall: a wall along one side (the other car takes nearly
  // all of it); meetlane: a sunken lane a car's width and four cells across, 100 cells long, both cars in it at once; meetvan: a van and a
  // car. Result: { out (both got to the end), t, touch (blocks), bump (the two touched), broke, lo (the most either moved over), back
  // (cells backed up), stop (seconds standing) }
  const SCM = E.meets = {
    meet: { kinds: ['car', 'car'], lay: () => {} },
    meetwall: { kinds: ['car', 'car'], lay: (Wd) => B.box(Math.ceil(Wd / 2 + 2), Math.ceil(Wd / 2 + 3), -70, 70) },
    meetlane: { kinds: ['car', 'car'], lay: (Wd) => { const h = Math.ceil(Wd / 2 + 2); B.box(h, h + 1, -50, 50); B.box(-h - 1, -h, -50, 50); } },
    meetvan: { kinds: ['car', 'car_van'], lay: () => {} },
    // meetbay: walls both sides all along but for a bay 20 m long on one side (a passing place of a single-track road);
    // meetbus: a bus and a car in the lane
    meetbay: { kinds: ['car', 'car'], lay: (Wd) => { const h = Math.ceil(Wd / 2 + 2); B.box(h, h + 1, -150, 150); B.box(-h - 1, -h, -150, -50); B.box(-h - 1, -h, 50, 150); B.box(-h - 17, -h - 16, -50, 50); B.box(-h - 16, -h, -51, -50); B.box(-h - 16, -h, 50, 51); } },
    meetbus: { kinds: ['car', 'car_bus'], lay: (Wd) => { const h = Math.ceil(Wd / 2 + 2); B.box(h, h + 1, -50, 50); B.box(-h - 1, -h, -50, 50); } },
  };
  E.meet = (name, o = {}) => {
    const t00 = performance.now(); if (!E.made) E.ground();
    if (E.left) { const k = G.Town.cars.indexOf(E.left); if (k >= 0) G.Town.cars.splice(k, 1); E.left = null; E.clean(); }
    if (E.pair) { for (const c of E.pair) { const k = G.Town.cars.indexOf(c); if (k >= 0) G.Town.cars.splice(k, 1); } E.pair = null; E.clean(); }
    const S = SCM[name], p = W.p; p.fly = true; p.x = OX + 400; p.z = OZ; p.y = Y0 + 300; p.vy = 0;
    const mk = (sg, kind) => { const V = sg > 0 ? [OX, OZ - 160, OX, OZ + 160] : [OX, OZ + 160, OX, OZ - 160], P = G.Town.pathOf(V); P.rd = { cls: 1 }; P.one = true; P.vl = 24;
      const c = G.Town.addRoute(kind, P, 10, [], { solo: true, seed: sg > 0 ? 5 : 9 }); c.drill = 1; c.y = Y0; for (const u of c.units) u.y = Y0; c.x = P.x[10]; c.z = P.z[10]; c.yaw = sg > 0 ? 0 : Math.PI; c.kt = null; c.v = 0; G.Town.place(c, 0); c.y = Y0; return c; };
    const A = mk(1, S.kinds[0]), Bc = mk(-1, S.kinds[1]); S.lay(Math.max(A.wid, Bc.wid)); G.Crash.sync = 1;
    const cars = [A, Bc], done = [0, 0], res = { name, out: false, t: 0, touch: 0, bump: 0, broke: 0, lo: 0, back: 0, stop: 0 }, fr = [], dt = 1 / 60; let was = [0, 0], wb = 0;
    for (let f = 0; f < (o.T || 90) * 60; f++) {
      res.t += dt;
      cars.forEach((c, i) => { if (done[i]) return; if (!G.Town.stepRoute(c, dt, p)) { done[i] = 1; const k = G.Town.cars.indexOf(c); if (k >= 0) G.Town.cars.splice(k, 1); }
        if (c.v < 0) res.back += -c.v * dt; if (Math.abs(c.v) < .3) res.stop += dt / 2; res.lo = Math.max(res.lo, Math.abs(c.lo || 0));
        const tc = touching(c); if (tc && !was[i]) { res.touch++; if (o.log) (res.log = res.log || []).push([+res.t.toFixed(1), i, +(c.x - OX).toFixed(1), +(c.z - OZ).toFixed(1), +c.yaw.toFixed(2), +c.v.toFixed(1), +(c.lo || 0).toFixed(1), +(c.loA || 0).toFixed(1), c.pyb || 0, c.lroom == null ? null : +c.lroom.toFixed(1)]); } was[i] = tc; });
      const b = !done[0] && !done[1] && A.units.some(u => Bc.units.some(q => D.rects(u, u.x, u.z, u.yaw, q))); if (b && !wb) res.bump++; wb = b;
      if (o.at && f === Math.round(o.at * 60)) res.pk = cars.map(c => o.peek(c));
      if (o.trace && f % 30 === 0) (res.tr = res.tr || []).push([+res.t.toFixed(1)].concat(cars.map(c => o.tf ? o.tf(c) : [+(c.x - OX).toFixed(1), +(c.z - OZ).toFixed(1), +c.v.toFixed(1), +(c.lo || 0).toFixed(1), +(c.loA || 0).toFixed(1), c.lroom == null ? '-' : +c.lroom.toFixed(1), c.pyb || 0, c.phold > 1e8 ? '-' : +(c.phold || 0).toFixed(0)].join(' '))));
      if (o.rec && f % 4 === 0) fr.push(cars.map(c => [+(c.x - OX).toFixed(2), +(c.z - OZ).toFixed(2), +c.yaw.toFixed(3), c.len, c.wid, +(c.lo || 0).toFixed(2)]));
      if (done[0] && done[1]) { res.out = true; break; }
      if (o.stop && res.t >= o.stop) { for (const c of cars) { c.v = 0; c.mode = 'park'; } E.pair = cars; E.ox = OX; E.oz = OZ; E.y0 = Y0; return res; }   // (a picture: both left standing there with the walls)
    }
    for (const q of E.cells) if (!w.solid(q[0], q[1], q[2])) res.broke++;
    if (o.peek && !o.at) res.st = cars.map(c => o.peek(c));
    for (const c of cars) { const k = G.Town.cars.indexOf(c); if (k >= 0) G.Town.cars.splice(k, 1); }
    if (o.rec) res.rec = { fr, cells: E.cells.map(q => [q[0] - OX, q[1] - Y0, q[2] - OZ]) };
    E.clean(); for (const k of ['t', 'back', 'stop', 'lo']) res[k] = +res[k].toFixed(1); res.wall = Math.round(performance.now() - t00); return res;
  };
  { const nr = G.Pilot.near.bind(G.Pilot); G.Pilot.near = c => c.mode === 'drill' || c.drill || nr(c); }   // the course floor is laid here by hand: its car is driven by the physics whether or not the land around has loaded
  return Object.keys(SC);
}

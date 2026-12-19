// The driving arena in the page (tools/arena.mjs runs it headless): ARENA.run(stand, driver, o) → the measures of one run.
// A stand is a way over ground laid by hand (flat, sloped, humped) with kerbs and things in the way; a driver is anything that works the two
// inputs of the one physics (Drive.phys: the pedals and the wheel) from what the game lets a driver know: its own car, the way, the blocks.
// Nothing here moves a car by itself, so a driver that does well here drives the same way in the game.
//   ARENA.stands(c)             the stands, laid out from the size of the car (length, width, turning radius)
//   ARENA.drivers[name]         { cite, make(c, S) → state, step(c, S, state, dt) }; S: { W the way, s where on it, v its speed limit }
//   ARENA.act(c, S, thr, st)    one step of the physics with these inputs (what a driver calls)
//   ARENA.profile(c, W, vmax)   the speed along a way from its bends, the lock and the ground (see below)
export function lib() {
  const Wk = G.Walk, w = Wk.w, sp = w.meta.spawn, P = G.Pilot, D = G.Drive, Kn = G.Kin, V = G.Vcls || Vcls, PI = Math.PI;
  const OX = Math.floor(sp.x), OZ = Math.floor(sp.z), Y0 = Math.floor(sp.y) + 70, HX = 140, HZ = 200, dt = 1 / 60;   // the floor: ±HX × ±HZ cells around (OX, OZ) at Y0 - 1
  const floor = w.bid(G.MAT.concrete, '#8c9096'), post = w.bid(G.MAT.wood, '#ff7a1a'), HMAX = 12;
  const A = window.ARENA = { drivers: {}, made: false, dt };
  const wrap = a => { a = (a + PI) % (2 * PI); if (a < 0) a += 2 * PI; return a - PI; }, cl = (v, a, b) => v < a ? a : v > b ? b : v;
  A.ground = () => { for (let x = -HX; x <= HX; x++) for (let z = -HZ - 14; z <= HZ + 14; z++) { const X = OX + x, Z = OZ + z; w.set(X, Y0 - 1, Z, floor); for (let Y = Y0; Y < Y0 + HMAX + 8; Y++) if (w.get(X, Y, Z)) w.set(X, Y, Z, 0); } A.made = true; };
  A.car = (x, z, yaw, kind) => { const c = G.Town.build(kind || 'car', OX + x, OZ + z, yaw, { solo: 1, seed: 7 }); c.y = Y0; c.mode = 'drill'; c.v = 0; c.drv = null; c.phy = 0; c.ps = 0; G.Town.place(c, 0); c.y = Y0; return c; };
  if (!P._drill) { const nr = P.near.bind(P); P.near = c => c.mode === 'drill' || nr(c); P._drill = 1; }   // the floor is laid by hand: its car is driven by the physics whether or not the land around has loaded

  // ---- the stands ----
  // a way from straights ['s', cells] and arcs ['a', radius, angle] (+ turns towards +x of a car facing +z), a point a cell
  const path = (x, z, yaw, segs) => {
    const pts = [[x, z]];
    for (const [k, a, b] of segs) {
      if (k === 's') { for (let i = 1; i <= a; i++) pts.push([x + Math.sin(yaw) * i, z + Math.cos(yaw) * i]); }
      else { const n = Math.max(2, Math.round(a * Math.abs(b))), sg = Math.sign(b), cx = x + Math.cos(yaw) * a * sg, cz = z - Math.sin(yaw) * a * sg;
        for (let i = 1; i <= n; i++) { const y = yaw + b * i / n; pts.push([cx - Math.cos(y) * a * sg, cz + Math.sin(y) * a * sg]); } yaw += b; }
      [x, z] = pts[pts.length - 1];
    }
    return pts;
  };
  // kerb posts on both sides of a way, m cells clear of the body of a car that keeps its middle on the way: on a bend of radius R the rear
  // axle runs inside the way (Rr = √(R² − ar²)) and the front corner swings outside it (√((Rr + Wd/2)² + Lf²)), so a bend gets the room
  // a car of this size really sweeps and nothing more
  const kerbs = (c, pts, m, keep) => {
    const g = Kn.geo(c), Wd = c.wid, Lf = c.len / 2 - g.ar, n = pts.length, yaw = i => { const a = pts[cl(i, 0, n - 2)], b = pts[cl(i, 0, n - 2) + 1]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
    const kap = pts.map((_, i) => wrap(yaw(i + 3) - yaw(i - 3)) / 6), win = Math.ceil(c.len), out = [], seen = new Set();
    for (let i = 0; i < n; i++) {
      let k = 0; for (let j = Math.max(0, i - win); j <= Math.min(n - 1, i + win); j++) if (Math.abs(kap[j]) > Math.abs(k)) k = kap[j];
      const R = Math.abs(k) > 1e-3 ? 1 / Math.abs(k) : 0, Rr = R ? Math.sqrt(Math.max(1, R * R - g.ar * g.ar)) : 0, sg = Math.sign(k) || 1, y = yaw(i), nx = Math.cos(y) * sg, nz = -Math.sin(y) * sg;
      const inn = (R ? R - Rr : 0) + Wd / 2 + m, ou = (R ? Math.hypot(Rr + Wd / 2, Lf) - R : Wd / 2) + m;
      for (const [x, z] of [[pts[i][0] + nx * inn, pts[i][1] + nz * inn], [pts[i][0] - nx * ou, pts[i][1] - nz * ou]]) {
        const key = Math.floor(x) + ',' + Math.floor(z); if (seen.has(key) || keep && !keep(x, z)) continue; seen.add(key);
        let near = 1e9; for (const p of pts) near = Math.min(near, Math.hypot(p[0] - x, p[1] - z)); if (near >= Wd / 2 + m - .4) out.push([x, z]);   // (never in the lane of another leg of the way)
      }
    }
    return out;
  };
  // vr: a variant of the stands (0: as written here). The radii, the places, the paces and the timing of whoever moves are drawn from
  // the number, so a driver bred on some variants is tried on others it never saw (tools/arena.mjs train). A stand that
  // leaves the floor with this vehicle is left out (none).
  A.stands = (c, vr) => A.stands1(c, vr);
  // a way a lane to the side of another (+ to the right of its direction)
  const side = (pts, d) => pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], y = Math.atan2(b[0] - a[0], b[1] - a[1]); return [p[0] + Math.cos(y) * d, p[1] - Math.sin(y) * d]; });
  A.stands1 = (c, vr) => {
    const L = c.len, Wd = c.wid, r = Kn.rmin(c), E = {}, H = PI / 2;
    let sd = Math.imul(vr | 0, 2654435761) >>> 0; const rn = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
    const J = (a, lo, hi) => vr ? a * (lo + (hi - lo) * rn()) : a, U = (lo, hi, d) => vr ? lo + (hi - lo) * rn() : d, pick = a => a[vr ? Math.floor(rn() * a.length) : 0];
    // two hairpins back to back off a fast straight: braking in time, the lock, the nose swinging wide
    { const way = path(-50, -150, 0, [['s', 90], ['a', r * J(1.15, .93, 1.25), PI], ['s', 40], ['a', r * J(1.05, .97, 1.25), -PI], ['s', 120]]); E.hairpins = { way, v: J(44, .7, 1.1), posts: kerbs(c, way, 2) }; }
    // a narrow street with four square corners as tight as a real one
    { const R = r * J(1.1, .95, 1.3), way = path(-70, -150, 0, [['s', 60], ['a', R, H], ['s', 30], ['a', R, -H], ['s', 40], ['a', R, -H], ['s', 30], ['a', R, H], ['s', 60]]); E.street = { way, v: J(30, .7, 1.2), posts: kerbs(c, way, J(1.5, .8, 1.5)) }; }
    // fast sweeping bends one into the other: the wheel at speed (it turns less the faster the car goes)
    { const R = r * J(2.2, .8, 1.3), a = J(.5, .7, 1.2), way = path(-10, -160, 0, [['s', 20], ['a', R, a], ['a', R, -2 * a], ['a', R, 2 * a], ['a', R, -2 * a], ['a', R, a], ['s', 40]]); E.esses = { way, v: J(50, .7, 1.05), posts: kerbs(c, way, J(2, .8, 1.4)) }; }
    // up a hill of 1 in 5, over its crest, down again and a square corner right at the foot of it
    { const way = path(-40, -150, 0, [['s', 170], ['a', r * J(1.15, .93, 1.3), H], ['s', 50]]), h = (x, z) => x < -60 || x > -20 ? 0 : z < -45 ? cl((z + 110) / 5, 0, 10) : cl(10 - (z + 30) / 5, 0, 10);
      E.slope = { way, v: 44, h, hb: [-60, -20, -112, 22], posts: kerbs(c, way, 2, (x, z) => z > 24) }; }
    // what the springs meet: two speed humps, a kerb of two cells up and down again, a table ramp of 1 in 4 with a sharp crest
    { const way = path(30, -150, 0, [['s', 300]]), h = (x, z) => Math.abs(x - 30) > 14 ? 0 : (z >= -100 && z < -96) || (z >= -70 && z < -66) ? 1 : z >= -30 && z < 10 ? 2 : z >= 50 && z < 102 ? cl(Math.min((z - 50) / 4, (102 - z) / 4), 0, 5) : 0;
      E.humps = { way, v: 44, h, hb: [16, 44, -102, 104], posts: [] }; }
    // a street half shut from the right, then from the left, then from the right again: the way runs down the middle, through all three
    { const way = path(0, -150, 0, [['s', 300]]), hw = Wd / 2 + 10, posts = kerbs(c, way, 10 - .5);
      const bar = (z0, sg) => { for (let z = z0; z < z0 + 6; z++) for (let x = -1; x <= hw; x++) posts.push([x * sg, z]); }, fl = vr && rn() < .5 ? -1 : 1; bar(Math.round(U(-75, -50, -60)), fl); bar(Math.round(U(-8, 8, 0)), -fl); bar(Math.round(U(38, 60, 45)), fl);
      E.obstacle = { way, v: 30, posts }; }
    // a house whose corner stands two cells into the room the body needs on a straight way (a way laid too near a wall: a taxi once
    // went through such a corner at speed). Whatever the way says, no driver may touch it
    { const way = path(0, -150, 0, [['s', 300]]), posts = []; for (let x = Math.ceil(Wd / 2) - Math.round(U(1, 3, 2)); x < Wd / 2 + 14; x++) for (let z = 0; z < 16; z++) posts.push([x, z]); E.house = { way, v: J(36, .7, 1.2), posts, ph: 9 }; }
    // ---- the stands with others on the move: people on foot (life) and vehicles of every kind (cars), each of those driven along its own
    // way by the same driver of the game (Pilot.go). go(c): when one sets off (timed from the pace of the car, so that left alone they meet) ----
    // people: one crosses from the left at a walk, one runs across from the right, one stops in the middle of the road for a while, one
    // walks along the lane ahead of the car and then steps off it
    { const way = path(0, -150, 0, [['s', 300]]), v = J(30, .8, 1.2), zA = U(-95, -70, -80), vA = U(4, 8, 6), kA = U(.8, 1.2, 1), zB = U(-25, 5, -10), vB = U(9, 13, 11), kB = U(.8, 1.2, 1), zC = U(50, 75, 60), zD = U(108, 120, 112);
      E.walkers = { way, v, posts: [], life: [
        { x: -14, z: zA, vx: vA, vz: 0, go: z => z > zA - v * 11 / vA * kA },
        { x: 16, z: zB, vx: -vB, vz: 0, go: z => z > zB - v * 13 / vB * kB },
        { x: -12, z: zC, vx: 5, vz: 0, go: z => z > zC - 60, stop: [U(-1.5, 1.5, 0), U(3, 7, 5)] },
        { x: U(-1.5, 1.5, 1), z: zD, vx: 0, vz: U(4, 7, 5), go: z => z > zD - 70, turn: [U(3, 5, 4), 6, 0] }] }; }
    // a slow one ahead on the same way through an S: followed, not hit; it stops for a moment and goes on
    { const R = r * J(2.5, .9, 1.3), full = path(-30, -150, 0, [['s', 100], ['a', R, .6], ['a', R, -.6], ['s', 170]]), way = full.slice(0, full.length - 90);
      E.leader = { way, v: J(36, .8, 1.1), posts: [], cars: [{ kind: pick(['tractor', 'car_bus', 'car', 'car_fire']), way: full.slice(45), v: U(8, 14, 10), halt: [U(60, 110, 80), U(2, 5, 3)] }] }; }
    // two cross the way, one from each side, timed to be there together with the car: who is there first goes, the other waits
    { const way = path(0, -150, 0, [['s', 300]]), v = J(30, .8, 1.2), z1 = U(-45, -15, -30), v1 = U(16, 24, 20), k1 = U(.85, 1.15, 1), z2 = U(50, 80, 60), v2 = U(16, 24, 20), k2 = U(.85, 1.15, 1);
      E.cross = { way, v, posts: [], cars: [
        { kind: pick(['car_bus', 'car', 'tractor', 'car_fire']), way: path(-80, z1, H, [['s', 160]]), v: v1, go: z => z > z1 - v * 80 / v1 * k1 },
        { kind: pick(['car', 'car_fire', 'car_bus', 'car']), way: path(80, z2, -H, [['s', 160]]), v: v2, go: z => z > z2 - v * 80 / v2 * k2 }] }; }
    // a road of two lanes through bends with others coming the other way in theirs: each keeps to its lane, nobody cuts a bend
    { const R = r * J(2.6, .9, 1.25), a = J(.5, .7, 1.1), mid = path(-10, -160, 0, [['s', 20], ['a', R, a], ['a', R, -2 * a], ['a', R, 2 * a], ['a', R, -2 * a], ['a', R, a], ['s', 40]]), ln = Math.max(Wd, 14.5) / 2 + U(3, 5, 4), back = mid.slice().reverse();
      E.oncoming = { way: side(mid, ln), v: J(36, .75, 1.1), posts: [], cars: [
        { kind: pick(['car_fire', 'car_bus', 'car', 'tractor']), way: side(back, ln), v: U(18, 32, 26) },
        { kind: pick(['car', 'car', 'car_bus', 'car_fire']), way: side(back, ln), v: U(18, 32, 26), wait: U(3, 6, 4) }] }; }
    for (const k in E) for (const W of [E[k].way, ...(E[k].cars || []).map(q => q.way)]) for (const p of W) if (Math.abs(p[0]) > HX - 2 || Math.abs(p[1]) > HZ + 10) E[k].none = 1;   // (a stand too big for the floor with this vehicle is left out)
    return E;
  };
  A.moving = ['walkers', 'leader', 'cross', 'oncoming'];
  const hAt = (E, x, z) => E.h ? Math.round(E.h(Math.floor(x), Math.floor(z))) : 0;
  A.put = (E, on) => {
    if (E.hb) for (let x = E.hb[0]; x <= E.hb[1]; x++) for (let z = E.hb[2]; z <= E.hb[3]; z++) { const h = on ? hAt(E, x, z) : 0; for (let Y = Y0; Y < Y0 + HMAX; Y++) { const id = Y < Y0 + h ? floor : 0; if (w.get(OX + x, Y, OZ + z) !== id) w.set(OX + x, Y, OZ + z, id); } }
    for (const [x, z] of E.posts) { const X = OX + Math.floor(x), Z = OZ + Math.floor(z), y = Y0 + hAt(E, x, z); for (let Y = y; Y < y + (E.ph || 4); Y++) w.set(X, Y, Z, on ? post : 0); }
  };
  A.clean = E => {
    A.put(E, false);
    for (let x = -HX; x <= HX; x++) for (let z = -HZ; z <= HZ; z++) { const X = OX + x, Z = OZ + z; if (w.get(X, Y0 - 1, Z) !== floor) w.set(X, Y0 - 1, Z, floor); for (let Y = Y0; Y < Y0 + HMAX; Y++) if (w.get(X, Y, Z)) w.set(X, Y, Z, 0); }
    G.Crash.list && (G.Crash.list.length = 0);
  };

  // ---- what the drivers share ----
  A.act = (c, S, thr, st) => { c.lw = S.W; c.ls = S.s; c.phy = 1; D.phys(c, thr, st, dt); c.jy = 0; G.Town.place(c, dt); S.s = c.ps = P.proj(S.W, c.x, c.z, S.s + c.v * dt, 4, 4); };
  // The speed along a way, cell by cell (the two-pass profile of the racing-line literature: Kapania, Subosits & Gerdes 2016; Heilmeier et
  // al. 2019): first the most each cell allows by itself, then a pass back from the end so that every such speed is reached with the brakes
  // the car has. What a cell allows:
  //  - the sideways pull of its bend: v² · κ ≤ al (the same al the driver of the game takes, short of tipping: Kin.tip);
  //  - the lock: the wheels turn less at speed (Kin.drive), the bend needs atan(wb · κ);
  //  - a crest: over it the wheels stay down while v² · κv ≤ g (κv from the heights of the ground under the way, smoothed);
  //  - a jolt (a hump, a kerb: the ground a cell or more off the line through the ground 5 cells before and after): at a pace the springs take.
  // o.el: braking and turning share one grip (the friction ellipse): in a bend only what the turn leaves is braked with.
  A.profile = (c, W, vmax, o = {}) => {
    const K = V.get(c), g = Kn.geo(c), T = Kn.tip(c), n = Math.ceil(W.L) + 1, v = new Float32Array(n), kap = new Float32Array(n), h = new Float32Array(n), hs = new Float32Array(n);
    const al = Math.min(o.al || 34, T ? T.A * .7 : 1e9), B = K.brk * (o.b || .6), GR = G.GRAV || 62;
    let y = c.y; for (let i = 0; i < n; i++) { const q = W.at(i), t = G.Ground.at(q[0], q[1], y + 2); if (t != null) y = t; h[i] = y; kap[i] = Math.abs(wrap(W.at(i + 2)[2] - W.at(i - 2)[2])) / 4; }
    for (let i = 0; i < n; i++) { let a = 0, m = 0; for (let j = Math.max(0, i - 6); j <= Math.min(n - 1, i + 6); j++) { a += h[j]; m++; } hs[i] = a / m; }
    const at = (a, i) => a[cl(i, 0, n - 1)];
    for (let i = 0; i < n; i++) {
      let m = vmax; const k = Math.max(kap[i], at(kap, i + 1), at(kap, i + 2));
      if (k > 1e-4) { m = Math.min(m, Math.sqrt(al / k)); const d = Math.atan(g.wb * k); m = Math.min(m, d > K.sa * .95 ? 5 : 12 + 22 * (K.sa * .95 / d - 1)); }
      const kv = -(at(hs, i + 4) - 2 * hs[i] + at(hs, i - 4)) / 16; if (kv > .002) m = Math.min(m, Math.sqrt((o.cr || .5) * GR / kv));
      let jo = 0; for (let j = i - 2; j <= i + 2 + (g.af | 0); j++) jo = Math.max(jo, Math.abs(at(h, j) - (at(h, j - 5) + at(h, j + 5)) / 2)); if (jo > .75) m = Math.min(m, (o.jv || 12) / jo);
      v[i] = m;
    }
    v[n - 1] = Math.min(v[n - 1], .3);
    for (let i = n - 2; i >= 0; i--) { const ay = v[i + 1] * v[i + 1] * kap[i + 1], f = o.el ? Math.sqrt(Math.max(.15, 1 - (ay / al) ** 2)) : 1; v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * B * f)); }
    return { v, kap, h, at(s) { const i = cl(s, 0, n - 1) | 0, t = cl(s, 0, n - 1) - i; return v[i] + (at(v, i + 1) - v[i]) * t; } };
  };
  const follow = ctl => ({
    make(c, S) { return { pr: A.profile(c, S.W, S.v, { el: 1 }), ctl: ctl ? Object.assign({}, P.ctl, ctl) : null }; },
    step(c, S, st) {
      let vt = st.pr.at(S.s + Math.max(0, c.v) * .15 + 1); if (!P.clear(c, S.W, S.s)) vt = 0;   // (the pedals follow a falling speed a little late: it looks that much ahead)
      A.act(c, S, P.pedals(c, vt, 1), P.steer(c, S.W, S.s, false, st.ctl));
    },
  });
  // the driver of the game as it is: Pilot.go (pure pursuit with the bred weights, the speed by Pilot.bend, a manoeuvre round what blocks it)
  A.drivers.pilot = { cite: 'the game today: pure pursuit (Coulter 1992), bred weights; speed by the heading change ahead (Pilot.bend); Hybrid A* round a block',
    make(c, S) { S.o = { thr: 1 }; return null; }, step(c, S) { P.go(c, S, dt); } };
  // a way and a pace handed straight to Pilot.drive, with no look of the caller's own at what is ahead (as the taxi drives): what every
  // driver of the game does at the least, whoever calls it
  A.drivers.bare = { cite: 'Pilot.drive alone: what every caller gets without a look of its own',
    make() { return null; }, step(c, S) { const rest = S.W.L - S.s, ns = P.drive(c, S.W, S.s, rest < .3 ? 0 : Math.min(S.v, P.bend(c, S.W, S.s, 34), Math.sqrt(2 * V.get(c).brk * .45 * Math.max(0, rest)) + .3), dt, { thr: 1 }); if (ns != null) S.s = ns; } };
  // the same wheel, the speed from the two-pass profile
  A.drivers.profile = Object.assign(follow(null), { cite: 'pure pursuit + two-pass speed profile with the friction ellipse (Kapania et al. 2016; Heilmeier et al. 2019)' });
  // the Stanley wheel (the front axle onto its nearest point of the way), the same profile
  A.drivers.stanley = Object.assign(follow({ pp: 0, ff: 0, st: 1, k: 2, ks: 2, hr: 1 }), { cite: 'Stanley front-axle law (Hoffmann, Thrun et al. 2007) + the same profile' });

  // Model predictive control by sampling (the family of MPPI, Williams et al. 2017; here the best of a fixed pattern of candidates, so the
  // same run every time): 20 times a second the driver rolls its own car forward on the bicycle of the game (Kin.drive: the wheels follow
  // the hands with a lag and turn less at speed) for ten steps of at least a cell and a half under each candidate plan of the wheel (three
  // knots: now, a third and two thirds of the way on), and takes the plan whose roll stays nearest the way without the body touching a
  // block (Pilot.touch). So it knows the lag of its wheels, the room its nose needs in a bend, and that there is room beside a thing in the
  // way. The pedals: the profile, and the brakes when even the best plan meets a block.
  const touchAt = (c, x, z, yaw, y) => (A.work++, P.into(c, x, z, yaw, y, .3));   // the walls as every driver of the game feels them (Pilot.into)
  const MPC = { N: 14, we: 1, wy: 30, wu: 3, wd: 4, cap: 8 };
  const PAT = []; for (const d of [.12, .35, .8]) { for (const sg of [-1, 1]) { PAT.push([sg * d, sg * d, sg * d]); if (d < .8) for (let k = 0; k < 3; k++) { const p = [0, 0, 0]; p[k] = sg * d; PAT.push(p); } PAT.push([sg * d, 0, -sg * d]); } }
  A.drivers.mpc = { cite: 'sampling MPC on the kinematic bicycle of the game (MPPI family: Williams et al. 2017; bicycle MPC: Kong et al. 2015) + the same profile',
    make(c, S) { S.o = { thr: 1 }; return { pr: A.profile(c, S.W, S.v, { el: 1 }), u: [0, 0, 0], f: 0, vt: 0, st: 0, o: S.mpc || MPC, stuck: 0, go: 0 }; },
    step(c, S, st) {
      // boxed in (standing, every plan meets a wall): what any driver of the game does then, a manoeuvre forward and back (Pilot.go → Plan)
      if (st.go > 0) { st.go -= dt; P.go(c, S, dt); if (!S.M && st.go < 14.5 && Math.abs(c.v) > 3) st.go = 0; return; }
      if (st.f++ % 3 === 0) {
        const M = st.o, K = V.get(c), g = Kn.geo(c), W = S.W, N = M.N, pp = P.steer(c, W, S.s, false), u0 = st.u, base = [[u0[0], u0[1], u0[2]], [pp, pp, pp], [pp, u0[1], u0[2]]];
        let best = null, bc = 1e18, bhit = -1;
        const roll = (u, vs) => {
          let x = c.x, z = c.z, yaw = c.yaw, v = Math.max(c.v, 2), wa = c.wa || 0, s = S.s, cost = 0, hit = -1;
          for (let k = 0; k < N; k++) {
            const hh = Math.max(2.5, v * .12) / v, t = k * 3 / N, i = Math.min(2, t | 0), uk = cl(i < 2 ? u[i] + (u[i + 1] - u[i]) * (t - i) : u[2], -1, 1);
            wa += (-uk * K.sa / (1 + Math.max(0, v - 12) / 22) - wa) * (1 - Math.exp(-8 * hh));
            const tn = Math.tan(wa), b = Math.atan(-g.ar * tn / g.wb); yaw += v * Math.cos(b) * tn / g.wb * hh; x += Math.sin(yaw + b) * v * hh; z += Math.cos(yaw + b) * v * hh;
            s = P.proj(W, x, z, s + v * hh, 2, 2); const q = W.at(s), e = (q[0] - x) * Math.cos(q[2]) - (q[1] - z) * Math.sin(q[2]), psi = wrap(q[2] - yaw);
            cost += M.we * Math.min(Math.abs(e), M.cap) ** 2 + M.wy * psi * psi;
            const vt = st.pr.at(s + 1) * vs; v = cl(vt, Math.max(2, v - K.brk * .6 * hh), v + K.acc * .7 * hh);
            if (s < W.L - c.len && touchAt(c, x, z, yaw, st.pr.h[cl(Math.round(s), 0, st.pr.h.length - 1)])) { hit = k; cost += 4000 * (N - k) / N; break; }
          }
          return [cost + M.wu * ((u[1] - u[0]) ** 2 + (u[2] - u[1]) ** 2) * N + M.wd * (u[0] - st.st) ** 2 * N, hit];
        };
        let vs = 1; const tryU = u => { const [co, hit] = roll(u, vs); if (co < bc) { bc = co; best = u; bhit = hit; } };
        for (const b of base) tryU(b);
        for (let it = 0; it < 2; it++) { const cen = best; for (const p of PAT) tryU([cl(cen[0] + p[0], -1, 1), cl(cen[1] + p[1], -1, 1), cl(cen[2] + p[2], -1, 1)]); }
        // the best plan at the pace of the profile still meets a wall: the same search at half that pace (slower, the wheels turn further)
        if (bhit >= 0) { const b1 = best, h1 = bhit; vs = .5; bc = 1e18; best = null; tryU(b1); for (const b of base) tryU(b); for (let it = 0; it < 2; it++) { const cen = best; for (const p of PAT) tryU([cl(cen[0] + p[0], -1, 1), cl(cen[1] + p[1], -1, 1), cl(cen[2] + p[2], -1, 1)]); } if (bhit >= 0 && bhit <= h1) { vs = 0; } }
        const h3 = .05 * 3 / (N * Math.max(2.5, Math.max(c.v, 2) * .12) / Math.max(c.v, 2));   // the plan moved on by the three frames until the next look (knots are N/3 steps apart)
        st.st = best[0]; st.u = [best[0] + (best[1] - best[0]) * Math.min(1, h3), best[1] + (best[2] - best[1]) * Math.min(1, h3), best[2]];
        st.vt = st.pr.at(S.s + Math.max(0, c.v) * .15 + 1) * (vs || 1); if (bhit >= 0) st.vt = Math.min(st.vt, bhit < 2 ? 0 : 3 * bhit);
        st.stuck = Math.abs(c.v) < .4 && st.vt < 1 && W.L - S.s > 3 ? st.stuck + 3 * dt : 0; if (st.stuck > 1) { st.stuck = 0; st.go = 15; S.wait = 9; S.retry = 0; }
      }
      A.act(c, S, P.pedals(c, st.vt, 1), st.st);
    } };

  // ---- one run ----
  // Measured: done (stood still at the end of the way), t (seconds), hits (how many times it ran into a kerb or a thing in the way faster
  // than a crawl, or broke one), broke (posts knocked down: a kerb is a wall of posts a cell apart), brush (posts touched at a crawl), dev
  // (the furthest the middle of the car was from the way), off (seconds more than 2.5 cells from it), air (seconds with no wheel down), jolt
  // (how long and how far the body was thrown up or down harder than 2 g, in g · seconds; gz: the hardest, in g), plan (milliseconds the
  // manoeuvre planner took, plans: how many times it was asked; the clock of the machine, so reported and not scored), think (what the
  // driver's planning cost, in thousands of bodies set against the blocks: Plan.work of the searches and the rolls of a driver's own
  // planner; not a clock, the same on every machine, so it is scored: a second of the run for every 100 thousand). Score, less is better:
  //   1000 · not done + 1000 · ran + 300 · bump + 20 · close + 100 · hits + 20 · broke + 2 · brush + t + 5 · off + 20 · air + 10 · jolt + dev + think / 100
  // ran: people run over; bump: vehicles run into (either of the two moving); close: seconds a person was passed at speed within a cell and a half
  A.run = (stand, driver, o = {}) => {
    if (!A.made) A.ground();
    if (A.left) { A.clean(A.left); for (const k of [A.it, ...(A.oth || [])]) { const i = G.Town.cars.indexOf(k); if (i >= 0) G.Town.cars.splice(i, 1); } A.left = null; }   // (a run stopped for a picture left its stand and its car)
    const t00 = performance.now(), E = A.stands(A.car(0, 0, 0, o.kind), o.vr)[stand], drv = A.drivers[driver]; if (!E || E.none) throw new Error('no room for ' + stand);
    G.Crash.sync = 1; A.put(E, true);
    const Wy = G.Plan.way(Float32Array.from(E.way, q => OX + q[0]), Float32Array.from(E.way, q => OZ + q[1])), a = Wy.at(0), c = A.car(a[0] - OX, a[1] - OZ, a[2], o.kind);
    const S = { W: Wy, s: 0, v: E.v, mpc: o.mpc }, st = drv.make(c, S), res = { stand, driver, done: false, t: 0, hits: 0, dev: 0, off: 0, air: 0, jolt: 0, vmax: 0 }, hit = new Set(), fr = [], T = Wy.L / 5 + 30, GR = G.GRAV || 62; let vy0 = 0, last = -9, lastM = null; res.plans = 0; res.plan = 0; res.gz = 0; res.broke = 0; res.brush = 0; A.work = 0; const work0 = G.Plan.work;
    // the others: people (bodies every driver sees: Nav.bodies) and vehicles, each a real one of Town.cars on its own way under Pilot.go
    const NB = G.Nav.bodies, TC = G.Town.cars, life = (E.life || []).map(q => ({ o: { x: OX + q.x, z: OZ + q.z, y: Y0, vx: 0, vz: 0 }, q, on: false, t: 0 }));
    G.Nav.bodies = life.map(l => ({ o: l.o, x: l.o.x, y: Y0, z: l.o.z, r: .5, car: 0 }));
    const oth = (E.cars || []).map(q => { const Wo = G.Plan.way(Float32Array.from(q.way, p => OX + p[0]), Float32Array.from(q.way, p => OZ + p[1])), a0 = Wo.at(0), mk = () => A.car(a0[0] - OX, a0[1] - OZ, a0[2], q.kind); return { k: q.wait ? null : mk(), mk, q, S: { W: Wo, s: 0, v: q.v, o: { thr: 1 } }, on: false, t: 0, held: 0, last: -9 }; });
    res.ran = 0; res.bump = 0; res.close = 0; if (life.length || oth.length) { G.Town.cars = [c, ...oth.filter(x => x.k).map(x => x.k)]; }
    const zc = () => c.z - OZ, pace0 = P.pace, ctl0 = P.ctl; if (o.pace) P.pace = Object.assign({}, pace0, o.pace); if (o.ctl) P.ctl = Object.assign({}, ctl0, o.ctl);
    const end = () => { G.Nav.bodies = NB; G.Town.cars = TC; P.pace = pace0; P.ctl = ctl0; };
    for (let f = 0; f < T * 60; f++) {
      if (life.length || oth.length) G.Occ.rebuildGrid(true);
      drv.step(c, S, st, dt); res.t += dt;
      for (let i = 0; i < life.length; i++) {
        const l = life[i], q = l.q, b = G.Nav.bodies[i]; if (!l.on && (!q.go || q.go(zc()))) l.on = true;
        let vx = l.on ? q.vx : 0, vz = l.on ? q.vz : 0;
        if (l.on) { l.t += dt; if (q.turn && l.t > q.turn[0]) { vx = q.turn[1]; vz = q.turn[2]; } if (q.stop && Math.abs(l.o.x - OX - q.stop[0]) < 1 && (l.st = (l.st || 0) + dt) < q.stop[1]) vx = vz = 0; if (l.t > 40) vx = vz = 0; }
        if ((vx || vz) && [c, ...oth.map(x => x.k)].some(k => k && k.units.some(u => D.inside(u, u.x, u.z, u.yaw, l.o.x + vx * .25, l.o.z + vz * .25, .6) && !D.inside(u, u.x, u.z, u.yaw, l.o.x, l.o.z, .6)))) vx = vz = 0;   // (nobody walks into the side of a vehicle: they wait for it to pass)
        l.o.vx = vx; l.o.vz = vz; b.x = l.o.x += vx * dt; b.z = l.o.z += vz * dt;
        // run over (the body of the car over the place of one on foot), or passed at speed nearer than a cell and a half
        if (!l.hit && c.units.some(u => D.inside(u, u.x, u.z, u.yaw, l.o.x, l.o.z, .5))) { l.hit = true; res.ran++; (res.why = res.why || []).push(['ran', (l.o.x - OX).toFixed(0), (l.o.z - OZ).toFixed(0), 't', res.t.toFixed(1), 'v', c.v.toFixed(0)].join(' ')); }
        else if (!l.hit && Math.abs(c.v) > 3 && c.units.some(u => D.inside(u, u.x, u.z, u.yaw, l.o.x, l.o.z, 1.5))) res.close += dt;
      }
      for (const x of oth) {
        const q = x.q; if (!x.on && (!q.go || q.go(zc())) && res.t >= (q.wait || 0)) { x.on = true; if (!x.k) G.Town.cars.push(x.k = x.mk()); }   // (one that comes later is made when it comes: two made at one place push each other off it)
        const k = x.k; if (!k) continue;
        if (x.on) { x.S.v = q.halt && x.S.s > q.halt[0] && (x.held += dt) < q.halt[1] ? 0 : q.v; if (x.S.W.L - x.S.s > 1) P.go(k, x.S, dt); else k.v = 0; }
        if (G.Occ.carAt(c, c.x, c.z, c.yaw, -.4) === k) { if (Math.abs(c.v) > 2 || Math.abs(k.v) > 2) { if (res.t - x.last > 2) { res.bump++; (res.why = res.why || []).push(['bump', q.kind, (c.x - OX).toFixed(0), (c.z - OZ).toFixed(0), 't', res.t.toFixed(1), 'v', c.v.toFixed(0), 'its', k.v.toFixed(0)].join(' ')); } x.last = res.t; } else if (res.t - x.last > 2) res.brush++; }
      }
      if (S.M && S.M !== lastM) { lastM = S.M; res.plans++; res.plan += S.M.ms || 0; }   // (a manoeuvre worked out: what the search cost, ms of the machine)
      if (!S.M) { const q = Wy.at(S.s), d = Math.hypot(q[0] - c.x, q[1] - c.z); res.dev = Math.max(res.dev, d); if (d > 2.5) res.off += dt; }
      if (c.air > .05) res.air += dt; { const az = Math.abs((c.vy || 0) - vy0) / dt / GR; vy0 = c.vy || 0; if (!(c.air > 0)) { res.jolt += Math.max(0, az - 2) * dt; res.gz = Math.max(res.gz, az); } } res.vmax = Math.max(res.vmax, c.v);
      for (let i = 0; i < E.posts.length; i++) { if (hit.has(i)) continue; const [x, z] = E.posts[i], X = OX + Math.floor(x) + .5, Z = OZ + Math.floor(z) + .5;
        if (Math.abs(X - c.x) + Math.abs(Z - c.z) > c.len + 4) continue; const gone = !w.get(X - .5, Y0 + hAt(E, x, z) + 1, Z - .5);
        if (gone || c.units.some(u => D.inside(u, u.x, u.z, u.yaw, X, Z, .5))) { hit.add(i); const fast = Math.abs(c.v) > 6; if (gone) res.broke++; if (fast || gone) { if (res.t - last > .5) res.hits++; last = res.t; } else res.brush++; if (fast || gone) (res.why = res.why || []).push([x.toFixed(0), z.toFixed(0), 't', res.t.toFixed(1), 'v', c.v.toFixed(0), gone ? 'broke' : ''].join(' ')); } }
      if (o.rec && f % 4 === 0) fr.push([+(c.x - OX).toFixed(2), +(c.z - OZ).toFixed(2), +c.yaw.toFixed(3), +c.v.toFixed(1), hit.size, life.map(l => [+(l.o.x - OX).toFixed(1), +(l.o.z - OZ).toFixed(1)]), oth.filter(x => x.k).map(x => [+(x.k.x - OX).toFixed(1), +(x.k.z - OZ).toFixed(1), +x.k.yaw.toFixed(2)])]);
      if (Wy.L - S.s < 2.5 && Math.abs(c.v) < .3) { res.done = true; break; }
      if (o.stop && res.t >= o.stop) { c.v = 0; c.mode = 'park'; end(); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); for (const x of oth) if (x.k) { x.k.v = 0; x.k.mode = 'park'; G.Town.cars.push(x.k); } A.oth = oth.filter(x => x.k).map(x => x.k); A.it = c; A.at = [OX, Y0, OZ]; A.left = E; return res; }   // (for a picture: everything stays)
    }
    end();
    res.think = (G.Plan.work - work0 + A.work) / 1000;
    res.score = (res.done ? 0 : 1000) + 1000 * res.ran + 300 * res.bump + 20 * res.close + 100 * res.hits + 20 * res.broke + 2 * res.brush + res.t + 5 * res.off + 20 * res.air + 10 * res.jolt + res.dev + res.think / 100;
    for (const k of ['t', 'dev', 'off', 'air', 'jolt', 'gz', 'vmax', 'score', 'plan', 'think', 'close']) res[k] = +res[k].toFixed(2);
    if (o.rec) res.rec = { fr, posts: E.posts, way: E.way, len: c.len, wid: c.wid };
    A.clean(E); res.wall = Math.round(performance.now() - t00); return res;
  };
  // many runs of the driver of the game with one set of numbers (tools/arena.mjs train): jobs [stand, kind, variant] → [score, done, hits,
  // ran, bump, t] each (null: the stand has no room on the floor for that kind)
  A.fit = (g, jobs, drv) => jobs.map(([st, kind, vr]) => { try { const r = A.run(st, drv || 'pilot', { kind, vr, pace: g && g.pace, ctl: g && g.ctl }); return [Math.min(r.score, 3000), r.done ? 1 : 0, r.hits + r.broke, r.ran, r.bump, r.t]; } catch (e) { if (A.left) A.left = null; return null; } });
  return 1;
}

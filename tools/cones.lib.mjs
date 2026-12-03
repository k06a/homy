// The cone course in the page (tools/cones.mjs runs it headless; tools/shots/<build>.mjs pictures it): CONES.run(name, ctl, drv, rec, stop).
// stop: seconds; the run halts there and leaves the car and the cones standing (for a picture), CONES.it is the car.
export function lib() {
  const W = G.Walk, w = W.w, sp = w.meta.spawn, P = G.Pilot;
  const OX = Math.floor(sp.x), OZ = Math.floor(sp.z), Y0 = Math.floor(sp.y) + 70, HX = 90, HZ = 170;   // the floor: ±HX × ±HZ cells around (OX, OZ) at Y0 - 1
  const floor = w.bid(G.MAT.concrete, '#8c9096'), cone = w.bid(G.MAT.wood, '#ff7a1a'), line = w.bid(G.MAT.concrete, '#e8e4d8');
  const C = window.CONES = { ex: {}, plans: {}, made: false };
  // (the floor goes on a car's length past ±HZ: a way of an exercise ends near there, and the car that stops at its end has its nose beyond it)
  C.ground = () => { for (let x = -HX; x <= HX; x++) for (let z = -HZ - 14; z <= HZ + 14; z++) { const X = OX + x, Z = OZ + z; w.set(X, Y0 - 1, Z, floor); for (let Y = Y0; Y < Y0 + 8; Y++) if (w.get(X, Y, Z)) w.set(X, Y, Z, 0); } C.made = true; };
  // the exercises in local cells (x right, z ahead; yaw 0 faces +z), from the size of the car
  C.layout = c => {
    const L = c.len, Wd = c.wid, r = G.Kin.rmin(c), E = {}, P2 = Math.PI / 2;
    { const A = Wd / 2 + 3.5, D = Math.ceil(Math.PI * Math.sqrt(A * 1.5 * r)), n = 5, z0 = -HZ + 40, pts = [], cones = [];
      for (let i = 0; i < n; i++) cones.push([0, z0 + i * D]);
      for (let z = -HZ + 20; z <= z0 + n * D + 20; z += 1) { const t = (z - z0) / D; pts.push([t < -1 ? -A : t > n ? A * Math.cos(Math.PI * n) : A * Math.cos(Math.PI * t), z]); }
      E.slalom = { cones, way: pts, v: 20 }; }
    { const S = Wd + 5, Lc = Math.ceil(Math.PI * Math.sqrt(S / 2 * 1.5 * r)), z0 = -HZ + 70, pts = [], cones = [], h = Wd / 2 + 3;
      for (let z = -HZ + 20; z <= z0 + Lc + 50; z += 1) { const t = clamp01((z - z0) / Lc); pts.push([S / 2 * (1 - Math.cos(Math.PI * t)), z]); }
      for (let z = -HZ + 34; z <= z0 - 4; z += 6) cones.push([-h, z], [h, z]);
      // (the second corridor begins a car's length after the change, where the body is straight again: the rear axle of a car whose front
      // has left the bend is still in it, so 6 cells after the change the body stood .26 askew and its nose corner passed the first cone
      // 0.1 of a cell away, or 0.01 inside it, as the frames fell: no driver that follows the way can do better there)
      for (let z = z0 + Lc + Math.ceil(L); z <= z0 + Lc + 46; z += 6) cones.push([S - h, z], [S + h, z]);
      E.lane = { cones, way: pts, v: 30 }; }
    { const R = Math.ceil(r * 1.25), zt = 10, pts = [], cones = [], ar = -G.Kin.geo(c).ar, Rr = Math.sqrt(Math.max(1, R * R - ar * ar)), ro = Math.hypot(Rr + Wd / 2, L / 2 + ar) + 3, ri = Rr - Wd / 2 - 6;   // (the car turns about its rear axle: the front corner swings out wide)
      for (let z = -HZ + 20; z <= zt; z++) pts.push([-R, z]);
      for (let a = 1; a <= 60; a++) { const t = Math.PI - a / 60 * Math.PI; pts.push([R * Math.cos(t), zt + R * Math.sin(t)]); }
      for (let z = zt - 1; z >= -HZ + 20; z--) pts.push([R, z]);
      for (let z = -HZ + 16; z <= zt; z += 6) cones.push([0, z]);
      for (let a = 0; a <= 12; a++) { const t = Math.PI - a / 12 * Math.PI; cones.push([ro * Math.cos(t), zt + ro * Math.sin(t)]); if (ri > 2) cones.push([ri * Math.cos(t), zt + ri * Math.sin(t)]); }
      E.uturn = { cones, way: pts, v: 12 }; }
    { const Wl = Math.round(L * 1.5), cones = [];
      for (let x = -60; x <= 60; x += 4) cones.push([x, -Wl / 2], [x, Wl / 2]);
      E.threept = { cones, start: [0, 0, P2], goal: [0, 0, -P2], R: 4 }; }
    { const gap = Math.round(L * 1.5), K = 20, cones = [], box = (x0, x1, z0, z1) => { for (let x = x0; x <= x1; x += 3) cones.push([x, z0], [x, z1]); for (let z = z0 + 3; z < z1; z += 4) cones.push([x0, z], [x1, z]); };
      for (let z = -HZ + 6; z <= HZ - 6; z += 5) cones.push([K + 1, z]);
      box(K - Wd, K - 1, -gap / 2 - L, -gap / 2); box(K - Wd, K - 1, gap / 2, gap / 2 + L);
      E.parallel = { cones, start: [K - Wd - 8 - Wd / 2, gap / 2 + L * .5, 0], goal: [K - 1.5 - Wd / 2, 0, 0], R: 30 }; }
    { const bw = Wd + 6, bd = L + 4, cones = [];
      for (let x = 0; x <= bd; x += 3) cones.push([x, -bw / 2], [x, bw / 2]);
      for (let z = -bw / 2; z <= bw / 2; z += 3) cones.push([bd + 1, z]);
      E.garage = { cones, start: [-Wd - 10, -50, 0], goal: [bd / 2 + 1, 0, -P2], R: 30 }; }
    { const aw = Wd / 2 + 4, al = Math.round(L * 2.2), cones = [];
      for (let x = 0; x <= al; x += 3) cones.push([x, -aw], [x, aw]);
      for (let z = -aw; z <= aw; z += 3) cones.push([al + 1, z]);
      E.deadend = { cones, start: [al - L / 2 - 3, 0, P2], goal: [-L * 1.2, 0, -P2], R: 34 }; }
    { const h = Wd / 2 + 5, zb = 10, cones = [], pts = [];
      for (let z = -HZ + 6; z <= HZ - 6; z += 4) { cones.push([h, z]); if (z < zb - 10 - L * 1.5 || z > zb + L * 2) cones.push([-h, z]); }
      for (let x = -h; x <= h; x += 2) cones.push([x, zb]);
      for (let z = -HZ + 20; z <= HZ - 20; z++) pts.push([0, z]);
      E.blocked = { cones, way: pts, v: 20 }; }
    { const K = 20, g = Math.round(L * .35), cones = [], box = (x0, x1, z0, z1) => { for (let x = x0; x <= x1; x += 3) cones.push([x, z0], [x, z1]); for (let z = z0 + 3; z < z1; z += 4) cones.push([x0, z], [x1, z]); };
      for (let z = -HZ + 6; z <= HZ - 6; z += 5) cones.push([K + 1, z]);
      box(K - Wd, K - 1, L / 2 + g, L / 2 + g + L); box(K - Wd, K - 1, -L / 2 - g - L, -L / 2 - g);
      E.boxed = { cones, start: [K - 1.5 - Wd / 2, 0, 0], goal: [K - Wd * 2 - 6, L / 2 + g + L * 1.8, 0], R: 30 }; }
    { const pts = [], zc = 20; for (let z = -HZ + 20; z <= HZ - 20; z++) pts.push([0, z]);
      // a sheep crosses the road from the left as the car comes; then a dog stops on the road for a while and walks on
      E.crossing = { cones: [], way: pts, v: 24, life: [{ x: -30, z: zc, vx: 6, vz: 0, go: c => c.z - OZ > zc - 70 }, { x: -14, z: zc + 90, vx: 5, vz: 0, go: c => c.z - OZ > zc + 10, stop: [-1, 6] }] }; }
    { const pts = []; for (let z = -HZ + 20; z <= HZ - 20; z++) pts.push([0, z]);
      // a cow stands on the road and does not move: wait, then go round it
      E.cow = { cones: [], way: pts, v: 20, life: [{ x: 1, z: 30, vx: 0, vz: 0 }] }; }
    return E;
  };
  const clamp01 = t => Math.max(0, Math.min(1, t));
  C.put = (E, on) => { const cells = []; for (const [x, z] of E.cones) { const X = OX + Math.floor(x), Z = OZ + Math.floor(z); for (let Y = Y0; Y < Y0 + 2; Y++) { w.set(X, Y, Z, on ? cone : 0); cells.push([X, Y, Z]); } } return cells; };
  C.car = (x, z, yaw, drv) => { const c = G.Town.build('car', OX + x, OZ + z, yaw, { solo: 1, seed: 7 }); c.y = Y0; c.mode = 'drill'; c.v = 0; c.drv = drv || null; c.phy = 0; c.ps = 0; G.Town.place(c, 0); c.y = Y0; return c; };
  // one exercise with the weights ctl (and traits drv): the measures, and the poses (every 4th frame) when rec
  C.run = (name, ctl, drv, rec, stop) => {
    const t00 = performance.now();
    if (!C.made) C.ground();
    if (C.left) { const k = G.Town.cars.indexOf(C.it); if (k >= 0) G.Town.cars.splice(k, 1); C.clean(C.left); C.left = null; }   // a run stopped for a picture left its car and cones: off the floor first
    const p = W.p; p.fly = true; p.x = OX; p.z = OZ; p.y = Y0 + 40; p.vy = 0;
    const probe = C.car(0, 0, 0, null), E = C.layout(probe)[name], dt = 1 / 60;
    const old = P.ctl; P.ctl = Object.assign({}, G.Pilot.ctl0 || old, ctl || {});
    G.Crash.sync = 1; const cells = C.put(E, true);
    const fr = [], res = { name, hits: 0, dev: 0, off: 0, t: 0, err: 0, done: false };
    let c, M = null, Wy = null, s = 0, end;
    if (E.way) {
      const xs = Float32Array.from(E.way, q => OX + q[0]), zs = Float32Array.from(E.way, q => OZ + q[1]); Wy = G.Plan.way(xs, zs);
      const a = Wy.at(0); c = C.car(a[0] - OX, a[1] - OZ, a[2], drv); s = 0; c.ps = 0;
      end = Wy.at(Wy.L); var Gw = { W: Wy, s: 0, v: E.v, o: { thr: 1 } };
    } else {
      c = C.car(E.start[0], E.start[1], E.start[2], drv);
      const key = name + ':' + c.len.toFixed(1); M = C.plans[key];
      if (M === undefined) { const t0 = performance.now(); M = C.plans[key] = P.plan(c, OX + E.goal[0], OZ + E.goal[1], E.goal[2], { R: E.R }); if (M) M.ms = performance.now() - t0; }
      if (M) { M = Object.assign({}, M, { i: 0, s: null, hold: 0, o: null, v: 8 * (.7 + P.trait(c).back * .6) }); res.moves = M.moves.length; res.n = M.n; res.ms = Math.round(M.ms); }
      end = [OX + E.goal[0], OZ + E.goal[1], E.goal[2]];
    }
    const hit = new Set(), D = G.Drive, T = (Wy ? Wy.L / E.v + 40 : 120);
    // the people and animals of the exercise: bodies the driver sees (Nav.bodies) moved here; too close to one (under 1.5 cells from the
    // body of the car) counts as a hit, as does passing in front of one that crosses (it is still to come across the way when the car is by)
    const NB = G.Nav.bodies, life = (E.life || []).map(q => ({ o: { x: OX + q.x, z: OZ + q.z, y: Y0, vx: 0, vz: 0 }, q, on: false, t: 0, hit: false }));
    G.Nav.bodies = life.map(l => ({ o: l.o, car: 0 }));
    for (let f = 0; f < T * 60; f++) {
      let fin = false;
      if (Wy) {
        fin = P.go(c, Gw, dt);
        if (!Gw.M) { const q = Wy.at(Gw.s), d = Math.hypot(q[0] - c.x, q[1] - c.z); res.dev = Math.max(res.dev, d); if (d > 2) res.off += dt; } else res.moves = Gw.M.moves.length;
      } else if (M) {
        fin = P.man(c, M, dt);
        const m = M.moves[Math.min(M.i, M.moves.length - 1)]; if (m && M.s != null) { const g = G.Kin.geo(c), q = m.R ? m.R.at(M.s) : m.W.at(M.s), x = m.R ? c.x + Math.sin(c.yaw) * g.ar : c.x, z = m.R ? c.z + Math.cos(c.yaw) * g.ar : c.z, d = Math.hypot(q[0] - x, q[1] - z); res.dev = Math.max(res.dev, d); if (d > 2) res.off += dt; }
      } else break;
      res.t += dt;
      for (const l of life) {
        const q = l.q; if (!l.on && (!q.go || q.go(c))) l.on = true;
        let vx = l.on ? q.vx : 0, vz = l.on ? q.vz : 0; if (l.on) { l.t += dt; if (q.stop && Math.abs(l.o.x - OX - q.stop[0]) < 1 && l.t < 20 && (l.st = (l.st || 0) + dt) < q.stop[1]) vx = vz = 0; }
        l.o.vx = vx; l.o.vz = vz; l.o.x += vx * dt; l.o.z += vz * dt; if (vx || vz) l.o.yaw = Math.atan2(vx, vz); else if (l.o.yaw == null && (q.vx || q.vz)) l.o.yaw = Math.atan2(q.vx, q.vz);   // (an animal faces where it goes)
        if (!l.hit && c.units.some(u => D.inside(u, u.x, u.z, u.yaw, l.o.x, l.o.z, 1.5))) { l.hit = true; res.hits++; (res.why = res.why || []).push('near ' + (l.o.x - OX).toFixed(1) + ' ' + (l.o.z - OZ).toFixed(1) + ' t ' + res.t.toFixed(1) + ' car ' + (c.x - OX).toFixed(1) + ' ' + (c.z - OZ).toFixed(1) + ' v ' + c.v.toFixed(1)); }
        if (!l.hit && !l.fr && l.on && vx > 0 && Math.abs(c.z - l.o.z) < c.len / 2 && l.o.x < c.x - c.wid / 2) { l.fr = true; res.hits++; res.front = (res.front || 0) + 1; (res.why = res.why || []).push('front ' + (l.o.x - OX).toFixed(1) + ' ' + (l.o.z - OZ).toFixed(1) + ' t ' + res.t.toFixed(1) + ' car ' + (c.x - OX).toFixed(1) + ' ' + (c.z - OZ).toFixed(1)); }   // across in front of it
      }
      for (let i = 0; i < E.cones.length; i++) { if (hit.has(i)) continue; const [x, z] = E.cones[i], X = OX + Math.floor(x) + .5, Z = OZ + Math.floor(z) + .5;
        const gone = !w.get(X - .5, Y0 + 1, Z - .5); if (gone || c.units.some(u => D.inside(u, u.x, u.z, u.yaw, X, Z, .5))) { hit.add(i); (res.why = res.why || []).push([gone ? 'gone' : 'touch', x, z, +res.t.toFixed(1), +(c.x - OX).toFixed(1), +(c.z - OZ).toFixed(1), +c.yaw.toFixed(2)].join(' ')); } }
      if (rec && f % 4 === 0) fr.push([+(c.x - OX).toFixed(2), +(c.z - OZ).toFixed(2), +c.yaw.toFixed(3), +(c.wa || 0).toFixed(3), hit.size, life.map(l => [+(l.o.x - OX).toFixed(1), +(l.o.z - OZ).toFixed(1)])]);
      if (fin) { res.done = true; break; }
      if (stop && res.t >= stop) { c.v = 0; c.mode = 'park'; c.wa = c.wa || 0; if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); G.Nav.bodies = NB; P.ctl = old; C.it = c; C.ox = OX; C.oz = OZ; C.y0 = Y0; C.left = cells; return res; }   // (for a picture: everything stays)
    }
    res.hits += hit.size; G.Nav.bodies = NB; res.err = +(Math.hypot(c.x - end[0], c.z - end[1]) + Math.abs(wrapA(c.yaw - end[2])) * c.len / 2).toFixed(2);
    res.score = (res.done ? 0 : 1000) + 100 * res.hits + 10 * res.off + 2 * res.dev + res.t + 10 * res.err;
    for (const k of ['dev', 'off', 't', 'score']) res[k] = +res[k].toFixed(2);
    if (rec) res.rec = { fr, cones: E.cones, way: E.way || (M ? M.moves.map(m => ({ dir: m.dir, p: Array.from(m.W.x, (x, i) => [+(x - OX).toFixed(1), +(m.W.z[i] - OZ).toFixed(1)]) })) : []), len: c.len, wid: c.wid, goal: E.goal };
    C.clean(cells);
    P.ctl = old; res.wall = Math.round(performance.now() - t00); return res;
  };
  // clean up: the cones and what is left of them, the floor under the car
  C.clean = cells => {
    for (const q of cells) w.set(q[0], q[1], q[2], 0);
    for (let x = -HX; x <= HX; x++) for (let z = -HZ; z <= HZ; z++) { const X = OX + x, Z = OZ + z; if (w.get(X, Y0 - 1, Z) !== floor) w.set(X, Y0 - 1, Z, floor); for (let Y = Y0; Y < Y0 + 4; Y++) if (w.get(X, Y, Z)) w.set(X, Y, Z, 0); }
    G.Crash.list && (G.Crash.list.length = 0);
  };
  const wrapA = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
  { const nr = G.Pilot.near.bind(G.Pilot); G.Pilot.near = c => c.mode === 'drill' || nr(c); }   // the course floor is laid here by hand: its car is driven by the physics whether or not the land around has loaded
  window.PILOT_GO_ = { thr: 1 }; G.Pilot.ctl0 = Object.assign({}, G.Pilot.ctl);
  return 1;
}

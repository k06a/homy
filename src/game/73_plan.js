// ---------- the driver's manoeuvres: a way there forward and back (hybrid A*) ----------
// Where a way along the road is not enough (turn round in a narrow lane, back into a box, park between two cars, get out of a dead end) the
// driver works out the manoeuvre as a real one does: a few moves forward and back, each on an arc the front wheels can make, the car never
// touching anything. Pilot (73_pilot.js) then drives the moves one after another through the same physics as everything else.
//  - the search: hybrid A* over (x, z, heading) of the rear axle. From a pose the car can roll ARC cells forward or back with the front wheels
//    at full lock left, half, straight, half or full right (the arc of the bicycle: the heading turns by len·tan δ / wb). Poses are kept on a
//    grid of a cell and PLAN_H headings; a reverse move costs more than a forward one and a change of gear costs a fixed price (drivers avoid
//    shunting), so the cheapest way is the one a good driver takes;
//  - the room: the blocks at body height over the ground the car stands on (a wall, a fence, a cone), the other vehicles, people and
//    animals, on a grid around the start and the goal, and the distance from every cell to the nearest of them (a two-pass chamfer
//    transform). A pose is free when every point of the outline of the car is further than a margin from them: one lookup a point;
//  - the goal: within PLAN_TOL cells and PLAN_YT of heading; Reeds–Shepp is not needed at the scale of a car park, the last cell is closed
//    by the follower.
// API: Pilot.plan(c, gx, gz, gyaw, o) → { moves: [{ dir: 1 | -1, W, R, ff }], n } or null; W is a way of the middle of the car (Pilot ways:
// L, at(s) → [x, z, yaw]) laid in the direction the car faces, so backing up the car goes from its end to its start; R the same for the
// rear axle (with the headings of the search), ff the angle of the front wheels the search drove each piece of R with. o: { R: extra room
// around (cells), cones: [[x, z]] seen without blocks, max: expansions, margin }.
const PLAN_H = 72, PLAN_ARC = 3, PLAN_TOL = 1.2, PLAN_YT = .12, PLAN_HW = 3, PLAN_LOCK = .9, PLAN_GAP = 1.45, PLAN_AHEAD = 10;   // GAP: the distance field counts whole cells, so over 1.41 keeps a cell clear (20 cm) between the car and anything
const PLAN_COST = { back: 1.6, gear: 14, steer: .15, turn: .05 };
const Plan = {
  // the room around: a grid of distances (cells) from the nearest solid at body height. y0: the ground the car stands on
  room(x0, z0, x1, z1, y0, cones, self) {
    const w = Walk.w, nx = x1 - x0 + 1, nz = z1 - z0 + 1, D = new Float32Array(nx * nz), BIG = 1e6;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const X = x0 + i, Z = z0 + j; let solid = false;
      if (w) for (let Y = y0 + 1; Y <= y0 + 4 && !solid; Y++) if (w.solid(X, Y, Z)) solid = true;   // body height: a kerb of one is climbed (DRIVE_STEP)
      if (w && !solid && !w.solid(X, y0 - 1, Z) && !w.solid(X, y0 - 2, Z) && !w.solid(X, y0, Z)) solid = true;   // no ground: a drop is no room either
      D[i * nz + j] = solid ? 0 : BIG;
    }
    // the others: vehicles (their bodies), people and animals (a cell round each), as they stand now
    const mark = (x, z) => { const i = Math.floor(x) - x0, j = Math.floor(z) - z0; if (i >= 0 && j >= 0 && i < nx && j < nz) D[i * nz + j] = 0; };
    if (self) {
      for (const k of Town.cars) if (k !== self && !k.hid && Math.abs(k.y - y0) < 8 && k.x > x0 - 20 && k.x < x1 + 20 && k.z > z0 - 20 && k.z < z1 + 20) for (const u of k.units) {
        const s = Math.sin(u.yaw), cs = Math.cos(u.yaw); for (let a = -u.len / 2; a <= u.len / 2; a += .7) for (let b = -u.wid / 2; b <= u.wid / 2; b += .7) mark(u.x + s * a + cs * b, u.z + cs * a - s * b);
      }
      // a person or an animal, and the strip ahead of where it goes (or faces, standing): the way round passes behind it, never in front
      for (const e of Nav.bodies) { const q = e.o; if (e.car || q.hide || Math.abs(q.y - y0) > 6) continue;
        for (let a = -1.5; a <= 1.5; a += 1) for (let b = -1.5; b <= 1.5; b += 1) mark(q.x + a, q.z + b);
        const sp = Math.hypot(q.vx || 0, q.vz || 0), hx = sp > .3 ? q.vx / sp : q.yaw != null ? Math.sin(q.yaw) : 0, hz = sp > .3 ? q.vz / sp : q.yaw != null ? Math.cos(q.yaw) : 0;
        if (hx || hz) for (let d = 1; d <= PLAN_AHEAD; d += .7) for (const b of [-1, 0, 1]) mark(q.x + hx * d - hz * b, q.z + hz * d + hx * b); }
    }
    if (cones) for (const [cx, cz] of cones) { const i = Math.floor(cx) - x0, j = Math.floor(cz) - z0; if (i >= 0 && j >= 0 && i < nx && j < nz) D[i * nz + j] = 0; }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (i === 0 || j === 0 || i === nx - 1 || j === nz - 1) D[i * nz + j] = 0; }   // the edge of the grid is a wall
    const a = 1, b = 1.4142;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { let d = D[i * nz + j]; if (!d) continue;
      if (i) { d = Math.min(d, D[(i - 1) * nz + j] + a); if (j) d = Math.min(d, D[(i - 1) * nz + j - 1] + b); if (j < nz - 1) d = Math.min(d, D[(i - 1) * nz + j + 1] + b); }
      if (j) d = Math.min(d, D[i * nz + j - 1] + a); D[i * nz + j] = d; }
    for (let i = nx; i--;) for (let j = nz; j--;) { let d = D[i * nz + j]; if (!d) continue;
      if (i < nx - 1) { d = Math.min(d, D[(i + 1) * nz + j] + a); if (j < nz - 1) d = Math.min(d, D[(i + 1) * nz + j + 1] + b); if (j) d = Math.min(d, D[(i + 1) * nz + j - 1] + b); }
      if (j < nz - 1) d = Math.min(d, D[i * nz + j + 1] + a); D[i * nz + j] = d; }
    return { x0, z0, nx, nz, D, at(x, z) { const i = Math.floor(x) - x0, j = Math.floor(z) - z0; return i < 0 || j < 0 || i >= nx || j >= nz ? 0 : D[i * nz + j]; } };
  },
  // the room around a car and its way up to `ahead` cells on: the blocks, and the other vehicles, people and animals where they are now
  around(c, W, s, ahead) {
    let x0 = c.x, x1 = c.x, z0 = c.z, z1 = c.z; for (let j = 0; j <= ahead; j += 6) { const q = W.at(s + j); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    const R = 24 + c.len; return this.room(Math.floor(x0 - R), Math.floor(z0 - R), Math.ceil(x1 + R), Math.ceil(z1 + R), Math.round(c.y), null, c);
  },
  // the car as points on its outline (every cell or so, from the rear axle): a pose is free when every point is further than `margin` from
  // the nearest solid cell (the distance field answers each in one lookup; a cone between two points is still nearer than the margin)
  discs(c, margin) {
    const g = Kin.geo(c), hl = c.len / 2, hw = (c.wid || 6) / 2, pts = [], na = Math.max(2, Math.ceil(c.len / 1.2)), nb = Math.max(2, Math.ceil(c.wid / 1.2));
    for (let i = 0; i <= na; i++) { const a = -hl + c.len * i / na - g.ar; pts.push([a, -hw], [a, hw]); }
    for (let j = 1; j < nb; j++) { const b = -hw + c.wid * j / nb; pts.push([-hl - g.ar, b], [hl - g.ar, b]); }
    return { r: margin == null ? PLAN_GAP : margin, pts };
  },
  free(room, dk, rx, rz, yaw) { const s = Math.sin(yaw), cs = Math.cos(yaw), r = dk.r; for (const p of dk.pts) if (room.at(rx + s * p[0] + cs * p[1], rz + cs * p[0] - s * p[1]) <= r) return false; return true; },
  // the length of the way from every cell of the room to (gx, gz) for a point that keeps `clear` cells from everything (8 neighbours)
  hol(room, gx, gz, clear) {
    const nx = room.nx, nz = room.nz, D = room.D, out = new Float64Array(nx * nz).fill(1e6), gi = Math.floor(gx) - room.x0, gj = Math.floor(gz) - room.z0;
    if (gi < 0 || gj < 0 || gi >= nx || gj >= nz) return out;
    const q = [gi * nz + gj], dq = [0]; out[q[0]] = 0;
    const push = (k, d) => { q.push(k); dq.push(d); let i = q.length - 1; while (i) { const p = (i - 1) >> 1; if (dq[p] <= d) break; q[i] = q[p]; dq[i] = dq[p]; i = p; } q[i] = k; dq[i] = d; };
    const pop = () => { const k = q[0], lk = q.pop(), ld = dq.pop(); if (q.length) { let i = 0; for (;;) { let m = 2 * i + 1; if (m >= q.length) break; if (m + 1 < q.length && dq[m + 1] < dq[m]) m++; if (dq[m] >= ld) break; q[i] = q[m]; dq[i] = dq[m]; i = m; } q[i] = lk; dq[i] = ld; } return k; };
    while (q.length) {
      const d0 = dq[0], k = pop(); if (d0 > out[k]) continue;
      const i = (k / nz) | 0, j = k - i * nz;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const K = I * nz + J; if (D[K] <= clear) continue; const d = d0 + (a && b ? 1.4142 : 1); if (d < out[K]) { out[K] = d; push(K, d); } }
    }
    return out;
  },
  search(c, gx, gz, gyaw, o = {}) {
    const g = Kin.geo(c), wb = g.wb, tm = Math.tan(Vcls.get(c).sa * PLAN_LOCK), dk = this.discs(c, o.margin);
    const r0x = c.x + Math.sin(c.yaw) * g.ar, r0z = c.z + Math.cos(c.yaw) * g.ar, rgx = gx + Math.sin(gyaw) * g.ar, rgz = gz + Math.cos(gyaw) * g.ar;
    const R = (o.R || 30) + c.len, x0 = Math.floor(Math.min(r0x, rgx) - R), x1 = Math.ceil(Math.max(r0x, rgx) + R), z0 = Math.floor(Math.min(r0z, rgz) - R), z1 = Math.ceil(Math.max(r0z, rgz) + R);
    const room = o.room || this.room(x0, z0, x1, z1, Math.round(c.y), o.cones, c);
    const sa = Vcls.get(c).sa * PLAN_LOCK, steers = [-1, -.5, 0, .5, 1].map(k => k * sa), nz = room.nz, nx = room.nx;   // (angles of the wheels; a little short of full lock: the follower keeps some wheel to correct with)
    const key = (x, z, y) => ((Math.floor(x) - room.x0) * nz + (Math.floor(z) - room.z0)) * PLAN_H + ((Math.round(y / (2 * Math.PI) * PLAN_H) % PLAN_H + PLAN_H) % PLAN_H);
    // the heuristic: the longer of the way round the obstacles for a point as wide as the car (Dijkstra over the room from the goal) and the
    // turn still to make (an arc of the smallest radius); near the goal the heading weighs more
    const hol = this.hol(room, rgx, rgz, (c.wid || 6) * .45);
    const H = (x, z, y) => { const i = Math.floor(x) - room.x0, j = Math.floor(z) - room.z0, d = Math.max(Math.hypot(x - rgx, z - rgz), hol[i * nz + j]), dy = Math.abs(_wrap(y - gyaw)); return Math.max(d, dy * Math.min(wb / tm, 24) * .8) + (d < 8 ? dy * 4 : 0); };
    // nodes in flat arrays, an open heap by cost + heuristic
    const N = [], best = new Map(), heap = [];
    const push = (i) => { const f = N[i].f; heap.push(i); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (N[heap[p]].f <= f) break; heap[k] = heap[p]; k = p; } heap[k] = i; };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let k = 0; const f = N[last].f; for (;;) { let m = 2 * k + 1; if (m >= heap.length) break; if (m + 1 < heap.length && N[heap[m + 1]].f < N[heap[m]].f) m++; if (N[heap[m]].f >= f) break; heap[k] = heap[m]; k = m; } heap[k] = last; } return top; };
    if (!this.free(room, dk, r0x, r0z, c.yaw)) dk.r = .3;   // squeezed in already: the least margin
    N.push({ x: r0x, z: r0z, y: c.yaw, g: 0, f: H(r0x, r0z, c.yaw), p: -1, dir: 0, st: 0 }); push(0);
    const max = o.max || 60000; let n = 0, end = -1;
    while (heap.length && n < max) {
      const i = pop(), a = N[i]; n++;
      const k0 = key(a.x, a.z, a.y); if (best.get(k0) < a.g - 1e-6) continue;
      if (Math.hypot(a.x - rgx, a.z - rgz) < (o.tol || PLAN_TOL) && Math.abs(_wrap(a.y - gyaw)) < (o.yt || PLAN_YT)) { end = i; break; }
      for (const dir of [1, -1]) for (const d of steers) {
        // the arc: ARC cells along it in 4 steps, each pose checked
        let x = a.x, z = a.z, y = a.y, ok = true; const st = (o.arc || PLAN_ARC) / 4;
        for (let q = 0; q < 4 && ok; q++) { y += dir * st * Math.tan(d) / wb; x += dir * st * Math.sin(y); z += dir * st * Math.cos(y); if (!this.free(room, dk, x, z, y)) ok = false; }
        if (!ok) continue;
        const cost = PLAN_ARC * (dir < 0 ? PLAN_COST.back : 1) + (a.dir && dir !== a.dir ? PLAN_COST.gear : 0) + Math.abs(d - a.st) / sa * PLAN_COST.steer * PLAN_ARC + Math.abs(d) / sa * PLAN_COST.turn * PLAN_ARC;
        const gg = a.g + cost, k = key(x, z, y), was = best.get(k); if (was != null && was <= gg) continue;
        best.set(k, gg); N.push({ x, z, y, g: gg, f: gg + H(x, z, y) * (o.hw || PLAN_HW), p: i, dir, st: d }); push(N.length - 1);
      }
    }
    this.last = { n, open: heap.length, best: best.size };
    if (end < 0) return null;
    const P = []; for (let i = end; i >= 0; i = N[i].p) P.push(N[i]); P.reverse();
    return { P, n, g, room };
  },
  // the moves: the poses of the rear axle cut where the gear changes, turned into ways of the middle of the car
  moves(c, S) {
    const g = S.g, P = S.P, out = []; let cur = null;
    for (let i = 1; i < P.length; i++) {
      const a = P[i]; if (!cur || cur.dir !== a.dir) { cur = { dir: a.dir, q: [P[i - 1]] }; out.push(cur); }
      cur.q.push(a);
    }
    return out.map(m => {
      const q = m.dir > 0 ? m.q : m.q.slice().reverse(), n = q.length, x = new Float32Array(n), z = new Float32Array(n);
      const rx = new Float32Array(n), rz = new Float32Array(n), ry = new Float32Array(n), ff = new Float32Array(n);
      for (let i = 0; i < n; i++) { rx[i] = q[i].x; rz[i] = q[i].z; ry[i] = q[i].y; x[i] = q[i].x - Math.sin(q[i].y) * g.ar; z[i] = q[i].z - Math.cos(q[i].y) * g.ar; }
      // the angle of the front wheels the search drove each piece with (from point i to i + 1 in the order the car faces): forward it is the
      // steer that reached i + 1, backing up the one that reached i (the car went from i + 1 to i)
      for (let i = 0; i < n - 1; i++) ff[i] = m.dir > 0 ? q[i + 1].st : q[i].st;
      ff[n - 1] = ff[Math.max(0, n - 2)];
      return { dir: m.dir, W: this.way(x, z), R: this.way(rx, rz, ry), ff };
    });
  },
  // a polyline as a Pilot way with s in cells
  // (y: the heading at each point, for the arcs of a plan: between two points it turns evenly instead of jumping at them)
  way(x, z, y) {
    const n = x.length, S = new Float32Array(n); for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]);
    const L = S[n - 1];
    const seg = s => { if (s >= L) return Math.max(0, n - 2); if (s <= 0) return 0; let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; } return lo; };
    return { L, x, z, seg, at(s) {
      if (n < 2) return [x[0], z[0], y ? y[0] : 0];
      const i = seg(s), dx = x[i + 1] - x[i], dz = z[i + 1] - z[i], l = S[i + 1] - S[i] || 1, t = (s - S[i]) / l;
      const yaw = y ? (s <= 0 ? y[0] : s >= L ? y[n - 1] : y[i] + _wrap(y[i + 1] - y[i]) * t) : Math.atan2(dx, dz);
      if (y && (s < 0 || s > L)) { const e = s < 0 ? s : s - L, b = s < 0 ? 0 : n - 1; return [x[b] + Math.sin(yaw) * e, z[b] + Math.cos(yaw) * e, yaw]; }
      return [x[i] + dx * t, z[i] + dz * t, yaw];   // (beyond the ends: straight on)
    } };
  },
};

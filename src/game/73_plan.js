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
const PLAN_H = 72, PLAN_WB = 14.25, PLAN_ARC = 3, PLAN_TOL = 1.2, PLAN_YT = .12, PLAN_HW = 3, PLAN_HWR = 1.6, PLAN_LOCK = .9, PLAN_GAP = 1.45, PLAN_AHEAD = 10;   // GAP: the distance field counts whole cells, so over 1.41 keeps a cell clear (20 cm) between the car and anything
const PLAN_INF = .15;   // cells the outline of the body is pushed out when poses are looked at: the follower (Pilot.manIn) keeps to the same body
const PLAN_SLICE = 500;   // bodies set against the room in one slice of a search: about half a millisecond
const PLAN_COST = { back: 1.6, gear: 14, steer: .15, turn: .05 };
const Plan = {
  work: 0,   // what the searches cost since the start: bodies set against a room (free). Not a clock: the same on every machine, so a ratchet can hold it (tools/plancost.test.mjs, the driving arena)
  // the ground under car c, near height y. (Not y itself: driven by its route a car is a cell or two over the road for a moment, on a bank
  // where it moved aside for another one. The room was grown from up there, the ground all round was a drop, and there was no way anywhere)
  level(w, c, y) { const t = Ground.cell(w, Math.floor(c.x), Math.floor(c.z), y + 1, y - DRIVE_STEP - 2); return t >= 0 ? t : y; },
  // the room around: a grid of distances (cells) from the nearest solid at body height. y0: the ground the car stands on. The ground is
  // followed from under the car, column to column, as the wheels would (Drive.phys): up or down a cell at a time is the slope of a road or a
  // kerb, so a ramp or a hill is room at its own height all the way; more than that, nothing to stand on, or a block at body height over
  // the ground there, is a wall. A deck over the road and the road under it are each room at their own height: whichever the car reaches
  // first, and never both with a way between them (tools/planlevel.test.mjs)
  room(x0, z0, x1, z1, y0, cones, self) {
    const w = Walk.w, nx = x1 - x0 + 1, nz = z1 - z0 + 1, N = nx * nz, D = new Float32Array(N), BIG = 1e6;
    if (w && self) y0 = this.level(w, self, y0);
    if (!w) D.fill(BIG);
    else {
      const lv = new Int16Array(N), tr = new Int16Array(N).fill(-32768), q = new Int32Array(N); let qh = 0, qt = 0;   // (lv: the height of the car on that column; tr: the height it was last tried from)
      const body = (X, Z, L) => Ground.room(w, X, L, Z, 5);   // (the cell at L itself: a kerb of one, climbed)
      const sx = (self ? Math.floor(self.x) : (x0 + x1) >> 1) - x0, sz = (self ? Math.floor(self.z) : (z0 + z1) >> 1) - z0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const i = sx + a, j = sz + b; if (i < 0 || j < 0 || i >= nx || j >= nz) continue; const k = i * nz + j; lv[k] = y0; tr[k] = y0; q[qt++] = k; if (body(x0 + i, z0 + j, y0)) D[k] = BIG; }   // (under the car: room, whatever it stands in now)
      while (qh < qt) {
        const k = q[qh++], h = lv[k], i = (k / nz) | 0, j = k - i * nz;
        for (let d = 0; d < 4; d++) {
          const a = d === 0 ? i - 1 : d === 1 ? i + 1 : i, b = d === 2 ? j - 1 : d === 3 ? j + 1 : j; if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
          const m = a * nz + b; if (D[m] || tr[m] === h) continue; tr[m] = h;
          const X = x0 + a, Z = z0 + b, L = Ground.roof(w, X, Z, h, h - 2);   // the top of the ground: a cell up, level or a cell down
          if (L < 0 || L > h && w.solid(X, L, Z) || !body(X, Z, L)) continue;   // (nothing under it, two up, or no room for the body)
          lv[m] = L; D[m] = BIG; q[qt++] = m;
        }
      }
      // one floor: two columns side by side got to at heights a wheel does not climb (round by a ramp, under a deck) are no way from one to the
      // other. The one got to later is a wall for this car: the rail of a bank with the air under the deck in it, the ground at the foot of it
      const od = new Int32Array(N); for (let i = 0; i < qt; i++) od[q[i]] = i; const cut = [];
      for (let e = 0; e < qt; e++) { const k = q[e], h = lv[k], j = k % nz;
        for (const m of [k - nz, k + nz, j ? k - 1 : -1, j < nz - 1 ? k + 1 : -1]) if (m >= 0 && m < N && D[m] && od[m] > e && Math.abs(lv[m] - h) > DRIVE_STEP) cut.push(m); }
      for (const m of cut) D[m] = 0;
    }
    // the others: vehicles (their bodies), people and animals (a cell round each), as they stand now
    const mark = (x, z) => { const i = Math.floor(x) - x0, j = Math.floor(z) - z0; if (i >= 0 && j >= 0 && i < nx && j < nz) D[i * nz + j] = 0; };
    if (self) {
      const box = u => { const s = Math.sin(u.yaw || 0), cs = Math.cos(u.yaw || 0); for (let a = -u.len / 2; a <= u.len / 2; a += .7) for (let b = -u.wid / 2; b <= u.wid / 2; b += .7) mark(u.x + s * a + cs * b, u.z + cs * a - s * b); };
      for (const k of Town.cars) if (k !== self && !k.hid && Math.abs(k.y - y0) < 8 && k.x > x0 - 20 && k.x < x1 + 20 && k.z > z0 - 20 && k.z < z1 + 20) for (const u of k.units) box(u);
      // a person or an animal, and the strip ahead of where it goes (or faces, standing): the way round passes behind it, never in front
      // (a thing is its body, a box like a vehicle: it does not walk off the way it faces. The strip before a post box lay across a taxi that
      // stood beside it, and the driver found no way out of the open square)
      for (const e of Nav.bodies) { const q = e.o; if (e.car || q.hide || Math.abs(q.y - y0) > 6) continue; if (e.th && q.len && q.wid) { box(q); continue; }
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
  // the car as points on its outline (every `sp` cells or less, 1.2 by default, from the rear axle): a pose is free when every point is
  // further than `margin` from the nearest solid cell (the distance field answers each in one lookup). Points closer than a cell apart
  // (sp ≤ .7) never let a post one cell thin slip between two of them: the fine tiers of the search use those
  discs(c, margin, sp, inf) {
    const g = Kin.geo(c), e = inf || 0, hl = c.len / 2 + e, hw = (c.wid || 6) / 2 + e, pts = [], s = sp || 1.2, na = Math.max(2, Math.ceil(2 * hl / s)), nb = Math.max(2, Math.ceil(2 * hw / s));   // (inf: the outline pushed out by that much)
    for (let i = 0; i <= na; i++) { const a = -hl + 2 * hl * i / na - g.ar; pts.push([a, -hw], [a, hw]); }
    for (let j = 1; j < nb; j++) { const b = -hw + 2 * hw * j / nb; pts.push([-hl - g.ar, b], [hl - g.ar, b]); }
    const n = Math.max(1, Math.ceil(c.len / c.wid)), ax = []; for (let i = 0; i < n; i++) ax.push(-hl + 2 * hl * (i + .5) / n - g.ar);
    return { r: margin == null ? PLAN_GAP : margin, pts, xy: Float64Array.from(pts.flat()), ax: Float64Array.from(ax), ar: Math.hypot(hw, hl / n) };
  },
  // first a few discs down the middle of the car: when the distance field says even the farthest point of each disc is clear by the margin
  // (less what a cell of the field may be off by) the pose is free at once, which is most poses out in the open; else the outline decides
  // (the innermost step of every search, a hundred thousand a manoeuvre: the outline is one flat row of numbers and the field is read in place.
  // As pairs in arrays and a call a point it was three quarters of what a search cost)
  free(room, dk, rx, rz, yaw) {
    const s = Math.sin(yaw), cs = Math.cos(yaw), r = dk.r, D = room.D, nx = room.nx, nz = room.nz, x0 = room.x0, z0 = room.z0, ax = dk.ax, q = dk.xy; this.work++;
    const m = (dk.ar + r) * 1.08 + 1.6; let k = 0;
    for (; k < ax.length; k++) { const i = Math.floor(rx + s * ax[k]) - x0, j = Math.floor(rz + cs * ax[k]) - z0; if ((i < 0 || j < 0 || i >= nx || j >= nz ? 0 : D[i * nz + j]) < m) break; }
    if (k === ax.length) return true;
    for (let e = 0; e < q.length; e += 2) { const a = q[e], b = q[e + 1], i = Math.floor(rx + s * a + cs * b) - x0, j = Math.floor(rz + cs * a - s * b) - z0; if (i < 0 || j < 0 || i >= nx || j >= nz || D[i * nz + j] <= r) return false; }
    return true;
  },
  // how many points of the outline stand in the margin (Pilot.manIn: a move may slide along a wall, never press into it)
  hits(room, dk, rx, rz, yaw) { const s = Math.sin(yaw), cs = Math.cos(yaw), q = dk.xy; let n = 0; for (let e = 0; e < q.length; e += 2) if (room.at(rx + s * q[e] + cs * q[e + 1], rz + cs * q[e] - s * q[e + 1]) <= dk.r) n++; return n; },
  // the length of the way from every cell of the room to (gx, gz) for a point that keeps `clear` cells from everything (8 neighbours)
  hol(room, gx, gz, clear) {
    const k0 = Math.floor(gx) + ',' + Math.floor(gz) + ',' + clear, ch = room.hc || (room.hc = new Map()); if (ch.has(k0)) return ch.get(k0);
    const nx = room.nx, nz = room.nz, gi = Math.floor(gx) - room.x0, gj = Math.floor(gz) - room.z0, out = this.flood(room, gi < 0 || gj < 0 || gi >= nx || gj >= nz ? [] : [gi * nz + gj], [0], clear);
    ch.set(k0, out); return out;
  },
  // the same from many cells at once: Q the cells, V how far each of them is already
  flood(room, Q, V, clear) {
    const nx = room.nx, nz = room.nz, D = room.D, out = new Float64Array(nx * nz).fill(1e6), q = [], dq = [];
    const push = (k, d) => { q.push(k); dq.push(d); let i = q.length - 1; while (i) { const p = (i - 1) >> 1; if (dq[p] <= d) break; q[i] = q[p]; dq[i] = dq[p]; i = p; } q[i] = k; dq[i] = d; };
    const pop = () => { const k = q[0], lk = q.pop(), ld = dq.pop(); if (q.length) { let i = 0; for (;;) { let m = 2 * i + 1; if (m >= q.length) break; if (m + 1 < q.length && dq[m + 1] < dq[m]) m++; if (dq[m] >= ld) break; q[i] = q[m]; dq[i] = dq[m]; i = m; } q[i] = lk; dq[i] = ld; } return k; };
    for (let i = 0; i < Q.length; i++) { out[Q[i]] = V[i]; push(Q[i], V[i]); }
    while (q.length) {
      const d0 = dq[0], k = pop(); if (d0 > out[k]) continue;
      const i = (k / nz) | 0, j = k - i * nz;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const K = I * nz + J; if (D[K] <= clear) continue; const d = d0 + (a && b ? 1.4142 : 1); if (d < out[K]) { out[K] = d; push(K, d); } }
    }
    return out;
  },
  // the way of a car that has to turn round to get to a goal: whatever it does, somewhere on it the car stands askew by `a` to the heading of
  // the goal, so from every cell the way there leads by a place where the body fits so. (a: the angle at which a body is widest across a lane
  // that goes the way of the goal, corner to corner: Plan.askew.) How long that is for a point (as hol, whose field for the goal is h), or
  // null: there is no such place in this room, and no way. dk: the outline of the car
  askew: c => Math.PI / 2 - Math.atan2(c.wid || 6, c.len),
  turn(room, h, yaw, a, dk, clear) { const Q = this.wide(room, yaw, a, dk, clear, h); return Q.length ? this.flood(room, Q, Q.map(k => h[k]), clear) : null; },
  // the cells of a room where the body stands free turned by `a` either way from yaw (h: only those a field of ways gets to)
  wide(room, yaw, a, dk, clear, h) {
    const N = room.nx * room.nz, nz = room.nz, D = room.D, Q = [];
    for (let k = 0; k < N; k++) { if (D[k] <= clear || h && h[k] >= 1e6) continue; const x = room.x0 + ((k / nz) | 0) + .5, z = room.z0 + k % nz + .5; if (this.free(room, dk, x, z, yaw + a) || this.free(room, dk, x, z, yaw - a)) Q.push(k); }
    return Q;
  },
  // how far from where the car stands is the nearest place wide enough to turn round to the heading gyaw with ease, a gap of m cells all round
  // the body (cells of way; Infinity: none in the room)
  toTurn(c, room, gyaw, m) {
    const g = Kin.geo(c), clr = (c.wid || 6) * .45, Q = this.wide(room, gyaw, this.askew(c), this.discs(c, m, .6, 0), clr); if (!Q.length) return Infinity;
    const d = this.flood(room, Q, Q.map(() => 0), clr), i = Math.floor(c.x + Math.sin(c.yaw) * g.ar) - room.x0, j = Math.floor(c.z + Math.cos(c.yaw) * g.ar) - room.z0, v = d[i * room.nz + j]; return v < 1e6 ? v : Infinity;
  },
  // the room for a search between two poses of the rear axle (R cells round both)
  box(c, r0x, r0z, rgx, rgz, o) {
    const R = (o.R || 30) + c.len;
    return this.room(Math.floor(Math.min(r0x, rgx) - R), Math.floor(Math.min(r0z, rgz) - R), Math.ceil(Math.max(r0x, rgx) + R), Math.ceil(Math.max(r0z, rgz) + R), Math.round(c.y), o.cones, c);
  },
  // the whole search at once (see gen)
  search(c, gx, gz, gyaw, o = {}) { const G = this.gen(c, gx, gz, gyaw, o); let r; do r = G.next(); while (!r.done); return r.value; },
  // the search, a slice at a time: a generator that yields every PLAN_SLICE bodies set against the room (Pilot.job spreads it over frames, so a driver thinking
  // never stalls the game) and returns { P, n, g, room } or null. o: arc (cells a move), lock (share of full lock), cell / nh (the grid of
  // poses: cells, headings a turn), sp (outline points), margin, max (poses looked at), hw (weight of the heuristic), rs (false: the old
  // heuristic, no Reeds–Shepp: as in build 347), room, R, cones, tol, yt, turn (see Plan.turn), not (what Pilot.man was held on here, c.mno: the first move is none of those)
  *gen(c, gx, gz, gyaw, o = {}) {
    const g = Kin.geo(c), wb = g.wb, sa = Vcls.get(c).sa * (o.lock || PLAN_LOCK), tm = Math.tan(sa), rmin = wb / tm, dk = this.discs(c, o.margin, Math.min(o.sp || 1.2, .6), PLAN_INF);   // (the outline never sparser than .6 and a little out: no corner of a wall slips in between)
    const ks = o.rs === false ? 1 : Math.max(1, wb / PLAN_WB), ARC = (o.arc || PLAN_ARC) * ks, CELL = (o.cell || 1) * ks, NH = o.nh || PLAN_H, NS = Math.max(2, Math.ceil(ARC / .8)), rs = o.rs !== false;   // (ks: a bus gets longer arcs on a coarser grid, as a car's to its size)
    const F = o.from, y0 = F ? F.y : c.yaw, r0x = F ? F.x : c.x + Math.sin(c.yaw) * g.ar, r0z = F ? F.z : c.z + Math.cos(c.yaw) * g.ar, rgx = gx + Math.sin(gyaw) * g.ar, rgz = gz + Math.cos(gyaw) * g.ar;   // (from: another start, a pose of the rear axle)
    const room = o.room || this.box(c, r0x, r0z, rgx, rgz, o);
    const steers = (o.ns === 7 ? [-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1] : [-1, -.5, 0, .5, 1]).map(k => k * sa), nz = room.nz, nzc = Math.ceil(room.nz / CELL) + 1;   // (angles of the wheels; a little short of full lock in the first tier: the follower keeps some wheel to correct with)
    const key = (x, z, y) => (Math.floor((x - room.x0) / CELL) * nzc + Math.floor((z - room.z0) / CELL)) * NH + ((Math.round(y / (2 * Math.PI) * NH) % NH + NH) % NH);
    // the heuristic: the longer of the way round the obstacles for a point as wide as the car (Dijkstra over the room from the goal) and the
    // shortest manoeuvre with nothing in the way (Reeds–Shepp at the radius of the search: it knows that turning round costs a circle)
    // (turn: the car has to go somewhere else to turn round, to a place with that gap all round the body: Plan.turn)
    const clr = (c.wid || 6) * .45, hol = this.hol(room, rgx, rgz, clr), ask = this.askew(c), off = y => Math.abs(_wrap(y - gyaw)) > ask;
    const hot = o.turn && off(y0) && this.turn(room, hol, gyaw, ask, this.discs(c, o.turn, .6, 0), clr) || hol;
    const H = rs ? (x, z, y) => { const i = Math.floor(x) - room.x0, j = Math.floor(z) - room.z0, d = Math.max(RS_HYP(x - rgx, z - rgz), (off(y) ? hot : hol)[i * nz + j]); return Math.max(d, RS.hq(x, z, y, rgx, rgz, gyaw, rmin) * rmin); }
      : (x, z, y) => { const i = Math.floor(x) - room.x0, j = Math.floor(z) - room.z0, d = Math.max(RS_HYP(x - rgx, z - rgz), hol[i * nz + j]), dy = Math.abs(_wrap(y - gyaw)); return Math.max(d, dy * Math.min(wb / tm, 24) * .8) + (d < 8 ? dy * 4 : 0); };
    const HW = o.hw || (rs ? PLAN_HWR : PLAN_HW);
    // the analytic expansion: the Reeds–Shepp words from a pose straight to the goal, the cheapest three by the costs of the search (backing
    // up, gear changes), each driven in steps of half a cell against the room; the first that keeps clear ends the search there
    // (the words are costed and driven as flat numbers, RS.fill / RS.walk: a shot that fits nothing, which is most of them, makes no object)
    const fits = (x, z, y) => this.free(room, dk, x, z, y), SC = new Float64Array(48); let shots = 0, walked = 0;
    const shot = a => {
      const nw = RS.fillAt(a.x, a.z, a.y, rgx, rgz, gyaw, rmin), L = RS.L; shots++;
      for (let i = 0; i < nw; i++) { let s = 0, d = a.dir; for (let e = i * 5, e1 = e + RS.K[i]; e < e1; e++) { const l = L[e]; if (Math.abs(l) < 1e-9) continue; const dd = l < 0 ? -1 : 1; s += Math.abs(l) * rmin * (dd < 0 ? PLAN_COST.back : 1) + (d && dd !== d ? PLAN_COST.gear : 0); d = dd; } SC[i] = s; }
      for (let k = 0; k < Math.min(3, nw); k++) {
        let j = 0; for (let i = 1; i < nw; i++) if (SC[i] < SC[j]) j = i;   // (the cheapest left; of two as cheap the first)
        if (RS.lenAt(j) * rmin > 6 * rmin + 60) break;
        SC[j] = Infinity; walked++; if (RS.walk(RS.S[j], L, j * 5, RS.K[j], a.x, a.z, a.y, rmin, .5, fits, 6) && RS.walk(RS.S[j], L, j * 5, RS.K[j], a.x, a.z, a.y, rmin, .5, fits)) return RS.sample(RS.word(j), a.x, a.z, a.y, rmin, .5);
      }
      return null;
    };
    const N = [], best = new Map(), heap = [];
    const push = (i) => { const f = N[i].f; heap.push(i); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (N[heap[p]].f <= f) break; heap[k] = heap[p]; k = p; } heap[k] = i; };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let k = 0; const f = N[last].f; for (;;) { let m = 2 * k + 1; if (m >= heap.length) break; if (m + 1 < heap.length && N[heap[m + 1]].f < N[heap[m]].f) m++; if (N[heap[m]].f >= f) break; heap[k] = heap[m]; k = m; } heap[k] = last; } return top; };
    let h0 = 0; if (!this.free(room, dk, r0x, r0z, y0)) { dk.r = Math.min(dk.r, .3); h0 = this.hits(room, dk, r0x, r0z, y0); }   // squeezed in already: the least margin
    // and touching already (h: the points of the outline in something): the way out may slide along it, pressing into it no deeper at any
    // step (as the follower does, Pilot.manIn), till the car is clear; from there on every pose is free. Without it a driver nose to
    // bumper with a parked car had no way at all, for his own first pose was no pose
    N.push({ x: r0x, z: r0z, y: y0, h: h0, g: 0, f: H(r0x, r0z, y0), p: -1, dir: F ? F.dir || 0 : 0, st: 0 }); push(0);
    const max = o.max || 60000, tol = o.tol || PLAN_TOL, yt = o.yt || PLAN_YT; let n = 0, end = -1, tail = null;
    const tans = steers.map(d => Math.tan(d)), st = ARC / NS;
    // (the loop is a function of its own, the generator only hands out its slices: a loop inside a generator is run unoptimised, every
    // number of it an object made, which was most of what a search cost)
    // (a slice is measured by the bodies set against the room, not by the poses: a pose among walls with its shots at the goal costs a hundred
    // times one in the open, and 256 of them were 10 to 60 ms of a frame in which the driver had 3)
    const run = () => { const w1 = this.work + PLAN_SLICE; while (heap.length && n < max) {
      if (this.work >= w1) return false;
      const i = pop(), a = N[i]; n++;
      const k0 = key(a.x, a.z, a.y); if (best.get(k0) < a.g - 1e-6) continue;
      if (RS_HYP(a.x - rgx, a.z - rgz) < tol && Math.abs(_wrap(a.y - gyaw)) < yt) { end = i; break; }
      if (rs && !(o.not && a.p < 0) && (n % 6 === 1 || RS_HYP(a.x - rgx, a.z - rgz) < 2 * rmin + c.len)) { const S = shot(a); if (S) { end = i; tail = S; break; } }
      for (let dir = 1; dir >= -1; dir -= 2) for (let e = 0; e < steers.length; e++) {
        if (a.p < 0 && o.not && (dir === o.not.d || o.not.tab.some(q => q[0] === dir && q[1] === Math.sign(steers[e])))) continue;
        // the arc: ARC cells along it in NS steps, each pose checked
        let x = a.x, z = a.z, y = a.y, h = a.h, ok = true; const d = steers[e], td = tans[e];
        for (let q = 0; q < NS && ok; q++) { y += dir * st * td / wb; x += dir * st * Math.sin(y); z += dir * st * Math.cos(y); if (this.free(room, dk, x, z, y)) h = 0; else { const t = h && this.hits(room, dk, x, z, y); if (!t || t > h) ok = false; else h = t; } }
        if (!ok) continue;
        const cost = ARC * (dir < 0 ? PLAN_COST.back : 1) + (a.dir && dir !== a.dir ? PLAN_COST.gear : 0) + Math.abs(d - a.st) / sa * PLAN_COST.steer * ARC + Math.abs(d) / sa * PLAN_COST.turn * ARC;
        const gg = a.g + cost, k = key(x, z, y), was = best.get(k); if (was != null && was <= gg) continue;
        best.set(k, gg); N.push({ x, z, y, h, g: gg, f: gg + H(x, z, y) * HW, p: i, dir, st: d }); push(N.length - 1);
      }
    } return true; };
    while (!run()) yield n;
    this.last = { n, open: heap.length, best: best.size, shots, walked };   // (what the search cost: poses looked at, shots at the goal, words driven against the room)
    if (end < 0) return null;
    const P = []; for (let i = end; i >= 0; i = N[i].p) P.push(N[i]); P.reverse();
    if (tail) for (const q of tail) P.push({ x: q.x, z: q.z, y: q.y, dir: q.dir, st: q.k * sa });
    return { P, n, g, room };
  },
  // the cheap way out, when the search finds nothing in its budget (or as a driver without a plan would do it): the K-turn. Full lock one
  // way and forward until the car is about to touch something (or the heading is right), full lock the other way and back the same, and so
  // on, a little at a time where there is little room. Only the heading gyaw is aimed at: the way on from there is the driver's usual
  // business. Both ways round are tried (the shorter first); the one with fewer moves wins. Returns { P, n } as search does, or null
  // the way out of a blind alley too narrow to turn in: straight back the way the car came until it is out where it could turn (the car turned
  // a third of a right angle either way about its rear axle is free there), with the margin of the fine tier. Returns { P, g } as search does
  // (rear axle poses), or null: no such place within three lengths behind it, or the way back blocked before
  back(c, room, o = {}) {
    const g = Kin.geo(c), dk = this.discs(c, o.margin == null ? .85 : o.margin, .6, PLAN_INF), y0 = c.yaw, x0 = c.x + Math.sin(y0) * g.ar, z0 = c.z + Math.cos(y0) * g.ar, sa = Vcls.get(c).sa;
    if (this.free(room, dk, x0, z0, y0 + .52) || this.free(room, dk, x0, z0, y0 - .52)) return null;   // it can turn where it is: no blind alley
    // straight back, or with the wheel turned a touch (a car that stands a little askew in the alley straightens as it backs)
    for (const k of [0, .04, -.04, .08, -.08, .14, -.14]) {
      const st = k * sa, P = [{ x: x0, z: z0, y: y0, dir: 0, st: 0 }]; let x = x0, z = z0, y = y0;
      for (let d = 1; d <= 3 * c.len; d++) { y -= Math.tan(st) / g.wb; x -= Math.sin(y); z -= Math.cos(y); if (!this.free(room, dk, x, z, y)) break; P.push({ x, z, y, dir: -1, st });
        if (d >= c.len / 2 && this.free(room, dk, x, z, y + .52) && this.free(room, dk, x, z, y - .52)) return { P, g: P.length }; }
    }
    return null;
  },
  shuffle(c, gyaw, o = {}) {
    const g = Kin.geo(c), wb = g.wb, yt = o.yt || .15, ST = .25; let sa, tm;
    const r0x = c.x + Math.sin(c.yaw) * g.ar, r0z = c.z + Math.cos(c.yaw) * g.ar;
    const room = o.room || this.room(Math.floor(r0x - c.len - 14), Math.floor(r0z - c.len - 14), Math.ceil(r0x + c.len + 14), Math.ceil(r0z + c.len + 14), Math.round(c.y), o.cones, c);
    let best = null; const e0 = _wrap(gyaw - c.yaw);
    // a cell of room and some wheel kept back first (the driver corrects with it), then to the last inch at full lock
    for (const [m, lk] of [[1.45, .92], [.85, .96], [.5, 1]]) {
      sa = Vcls.get(c).sa * lk; tm = Math.tan(sa);
      const dk = this.discs(c, m, .5, PLAN_INF); if (!this.free(room, dk, r0x, r0z, c.yaw)) dk.r = .3;
      for (const s of [Math.sign(e0) || 1, -(Math.sign(e0) || 1)]) {
        let x = r0x, z = r0z, y = c.yaw, rem = s * e0; if (rem < 0) rem += 2 * Math.PI;
        const P = [{ x, z, y, dir: 0, st: 0 }]; let dir = 0, fails = 0, moves = 0;
        // which way first: forward when the nose has room for a move
        const roll = (dir, upto) => { let X = x, Z = z, Y = y, l = 0, t = 0; const d = s * dir * sa, out = [];
          while (l < upto && t < rem) { const k = Math.min(ST, (rem - t) / (tm / wb) + 1e-6), y1 = Y + dir * k * Math.tan(d) / wb, x1 = X + dir * k * Math.sin(y1), z1 = Z + dir * k * Math.cos(y1); if (!this.free(room, dk, x1, z1, y1)) break; X = x1; Z = z1; Y = y1; l += k; t += k * tm / wb; if (out.length === 0 || l - out[out.length - 1].l >= 1 || t >= rem) out.push({ x: X, z: Z, y: Y, dir, st: d, l }); }
          return { l, t, out }; };
        dir = roll(1, 2).l >= 1 ? 1 : -1;
        while (moves < (o.moves || (m < .6 ? 32 : 16)) && rem > yt) {
          const r = roll(dir, o.maxL || c.len * 1.6);
          if (r.l < .5) { if (++fails >= 2) break; dir = -dir; continue; }
          fails = 0; moves++; for (const q of r.out) P.push(q); const q = r.out[r.out.length - 1]; x = q.x; z = q.z; y = q.y; rem -= r.t; dir = -dir;
        }
        if (rem <= yt && (!best || moves < best.n)) best = { P, n: moves, g, room };
      }
      if (best) return best;
    }
    return null;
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

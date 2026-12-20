// ---------- one side of the road, and round what stands in the lane through the other one ----------
// The world drives on the right (docs/ARCHITECTURE.md, "One side of the road"): every way a driver follows lies on the right-hand side of
// its carriageway (the lanes of the home street, Town.rdPath, Urban.lane, Navi.lane), and tools/keepright.test.mjs measures every moving
// vehicle against the land. A driver leaves its side for one thing only: to go round something that stands in its lane for good, a wall
// built across it, a parked or broken-down car, a bus at its stop, a car that waits for its passenger. Then it does what a driver does on
// a real road: it looks whether the other lane is free for as long as the whole move takes, pulls out, drives past and comes back.
//
// The move is the one the tracks without lanes already have (Town.pass): the way of the car is its lane moved sideways by an S-curve
// (c.lo, c.loS, c.loE, c.loL; Town.loAt), followed with the same wheel and pedals (Pilot.drive). What is new here is the decision:
//  - what counts as standing for good (Town.stood); a car that only waits in a queue is waited for, and so is a person;
//  - which side: the other lane first (the left of a world that keeps right), the kerb side only when the left has no room;
//  - is it free (Town.avClear): the gap rule of a passing manoeuvre on a two-lane road, as in the AASHTO passing sight distance
//    (d2 the way in the other lane + d3 the clearance + d4 the way the oncoming car covers meanwhile) and in SUMO's opposite-direction
//    driving: nobody may be coming within the way of the move plus what they cover in its time, with half as much again to spare;
//    nobody may be passing from behind on that side; the body must stay on the asphalt and off everything solid all the way;
//  - too close to turn out: a little back first, as far as whoever is behind lets it;
//  - seen while still pulling out that somebody comes after all: back in behind (the critical position of Glennon's passing model: until
//    level with what is passed, giving up is the safe choice);
//  - nothing free on either side: it waits and honks as before, and at a wall right across the road an angry driver still rams it.
// The same for every car of the street and of the routes (the stream of the home street, buses, trips, the traffic of the roads, residents);
// the taxi goes round by the same rule of its own (79_taxi.js) until it drives on these ways too.
// c.avo: the move { o — how far over (cells to the right of the lane, negative: the other lane), s0k / sE — where what is passed begins and
// ends along the way, s1 — where the tail is clear of it, bk — backing up to here first, k — the car passed (null: a wall), t }.
// c.gb: what stood in the way at the last look of stepCar / stepRoute { d — cells from the front, k — the car, wall }.
const ROUND = {
  wait: 3,        // seconds behind a car whose driver is at the wheel (the player's) before the look for a way round
  gap: 3.5,       // cells between the two bodies as they pass (70 cm)
  vp: 22,         // the pace of the move (cells/s) the gap is reckoned with; the car drives it no faster than this either
  clr: 16,        // d3: cells to spare between the end of the move and whoever comes
  k: 1.15,        // the way the oncoming car covers in the time of the move, times this
  lat: 12,        // cells/s² sideways on the turn out and back (2.4 m/s²)
  rear: 3,        // seconds: nobody behind on that side nearer than this
  back: 30,       // cells it backs up at most for room to turn out
  T: 40,          // seconds after which a move that got nowhere is given up
  wall: [5, 8, 11, 14, 18],   // a wall has no known width: how far over is tried, the other lane first
};
// does car k stand for good (not in a queue, not for a light or for somebody crossing): parked, left by its people, the player's own standing
// there, at a stop of its route, waiting for a passenger, on a hook
Town.stood = function (k) {
  if (Math.abs(k.v || 0) > .5) return false;
  if (k.mode === 'park' || k.mode === 'tow' || k.mode === 'hook' || k.empty || k.still) return true;
  if (k.mode === 'you') return true;   // (the player's, standing in the lane: nobody waits for it for ever)
  if (k.route && k.route.at) return true;
  if (k.mode === 'taxi') return Taxi.st === 2;   // (waiting for its passenger)
  return k.hail > 0;
};
// is (x, z) on a carriageway: 1 yes, 0 beside one (a verge, a median, a sidewalk), -1 where no carriageway is laid out (a street of a town,
// open land: the walls decide there). The lanes of a road of the network, the asphalt of the home street (T.road 1, its markings 4, a track 5)
Town.onRoad = function (x, z) {
  const T = Walk.w.T, q0 = T.q, w0 = WL; T.q = 0; T.at(x, z); const k = T.rd, d = Math.abs(T.rdl || 0); T.q = q0; WL = w0;
  if (!k) { const r = T.road(Math.floor(x), Math.floor(z)); return r ? (r === 1 || r === 4 || r === 5 ? 1 : 0) : -1; }
  const C = RD_CLS[k]; return d <= C.w - 1.2 && !(C.md && d < C.md + .7) ? 1 : 0;
};
// the way of a car that is over to the side of its base way B (a path, the ray of a lane): B moved by the S-curve of c.lo (see Town.loWay)
Town.avWay = function (c, B) {
  return c.avW && c.avW.B === B ? c.avW : (c.avW = { B, L: B.L, at(s) { const q = B.at(s), o = Town.loOf(c, s), sl = c.loS == null ? 0 : Town.loSl(c.loE, c.lo || 0, s - c.loS, c.loL || c.len * 2); return [q[0] - Math.cos(q[2]) * o, q[1] + Math.sin(q[2]) * o, q[2] - Math.atan(sl)]; } });
};
// where a point is against a way: [s — along it, y — cells to the right of it, off — true when it is not beside the stretch looked at]
Town.avAt = function (B, x, z, s0, lo, hi) {
  const s = Pilot.proj(B, x, z, s0, lo, hi), q = B.at(s), dx = x - q[0], dz = z - q[1], y = -dx * Math.cos(q[2]) + dz * Math.sin(q[2]);
  return [s, y, Math.abs(dx * Math.sin(q[2]) + dz * Math.cos(q[2])) > 2.5];
};
// how far a body reaches along and across a way that runs at heading yaw: [half along, half across]
Town.avExt = function (k, yaw) {
  let a = 0, b = 0; for (const u of k.units || [k]) { const d = u.yaw - yaw, cs = Math.abs(Math.cos(d)), sn = Math.abs(Math.sin(d)), o = Math.abs(u.off || 0); a = Math.max(a, o + u.len / 2 * cs + u.wid / 2 * sn); b = Math.max(b, u.wid / 2 * cs + u.len / 2 * sn + o * sn); }
  return [a, b];
};
// is the body free on the line B moved over from e0 to o (an S of L cells from sa on, then straight to sb): the ground and everything
// built (Drive.worldFree), the asphalt where the lane is on a carriageway, and every vehicle that stands
Town.avFits = function (c, B, sa, sb, e0, o, L) {
  const base = this.onRoad(...B.at(sa).slice(0, 2));
  for (const m of c.units) {   // (a trailer comes along the same line, behind)
    const me = { len: m.len + 1, wid: m.wid + .6 }, hw = m.wid / 2 * .9, mo = m.off || 0;
    for (let s = sa; s <= sb + 1e-6; s += 1.5) {
      const q = B.at(s + mo), e = this.loAt(e0, o, s + mo - sa, L), yaw = q[2] - Math.atan(this.loSl(e0, o, s + mo - sa, L)), nx = -Math.cos(q[2]), nz = Math.sin(q[2]), x = q[0] + nx * e, z = q[1] + nz * e;
      if (m === c && !Drive.poised(c, x, z, yaw, () => Drive._occOk(c, x, z, yaw, false))) return false;   // (every unit of it, in a line behind)
      if (base === 1) for (const k of [-hw, hw]) if (this.onRoad(q[0] + nx * (e + k), q[1] + nz * (e + k)) === 0) return false;
      for (const k of this.cars) if (k !== c && !k.hid && Math.abs(k.v || 0) < .5 && Math.abs(k.x - x) < 40 && Math.abs(k.z - z) < 40 && Math.abs(k.y - c.y) < 8) for (const u of k.units) if (Drive.rects(me, x, z, yaw, u)) return false;
    }
  }
  return true;
};
// how far along its line W (from s) the body of c rolls before it touches vehicle k as that stands now; null: it goes clear of it.
// Asked by one driver about every vehicle of the street, so a pair is culled before it is measured (docs/ARCHITECTURE.md, same name):
// the line is walked once for the driver and kept (Town.avS, with the box around it), a vehicle whose units lie outside that box is
// answered at once, and the exact check (Drive.rects) is asked only where the circles round the two bodies meet. Nothing is made here.
// The kept line is that of one look: who asks again after the driver or its line moved says so first (Town.avS.c = null, Town.stepCar).
Town.avS = { c: null, W: null, s: 0, me: { len: 0, wid: 0 }, r: 0, q: new Float64Array(105), x0: 0, x1: 0, z0: 0, z1: 0 };
Town.avHit = function (c, W, s, k) {
  const S = this.avS, q = S.q, me = S.me;
  if (S.c !== c || S.W !== W || S.s !== s) {
    const hd = c.head || 0, tl = c.tail || 0, mo = (hd - tl) / 2; me.len = c.len + hd + tl; me.wid = c.wid + 1;   // (all of it, a horse in front and a trailer behind, as one long body)
    S.c = c; S.W = W; S.s = s; S.r = Math.hypot(me.len, me.wid) / 2; S.x0 = S.z0 = 1e9; S.x1 = S.z1 = -1e9;
    for (let i = 0; i < 35; i++) { const p = W.at(s + i * 2 + mo), x = q[i * 3] = p[0], z = q[i * 3 + 1] = p[1]; q[i * 3 + 2] = p[2]; if (x < S.x0) S.x0 = x; if (x > S.x1) S.x1 = x; if (z < S.z0) S.z0 = z; if (z > S.z1) S.z1 = z; }
  }
  const U = k.units, n = U.length; let near = false;
  for (let j = 0; j < n; j++) { const u = U[j], r = S.r + Math.sqrt(u.len * u.len + u.wid * u.wid) / 2 + .01; if (u.x > S.x0 - r && u.x < S.x1 + r && u.z > S.z0 - r && u.z < S.z1 + r) { near = true; break; } }
  if (!near) return null;
  for (let i = 0; i < 35; i++) {
    const x = q[i * 3], z = q[i * 3 + 1]; if (!(Math.abs(x - k.x) < 80 && Math.abs(z - k.z) < 80)) continue;
    for (let j = 0; j < n; j++) { const u = U[j], r = S.r + Math.sqrt(u.len * u.len + u.wid * u.wid) / 2 + .01, dx = u.x - x, dz = u.z - z; if (dx * dx + dz * dz <= r * r && Drive.rects(me, x, z, q[i * 3 + 2], u)) return i * 2; }
  }
  return null;
};
// the line a car that is out of its lane still takes, from its nose to where it is back in its own: whoever comes the other way keeps
// off all of it (it stops short of the stretch, not nose to nose in the middle of it). Points [x, z] every 4 cells; null: it is in its lane
Town.avClaim = function (k) {
  if (k.loS == null) return null;
  const R = k.mode === 'route' ? k.route : null, B = R ? (R.path.one ? null : Pilot.arr(R.path)) : k.mode === 'lane' ? Pilot.ray(Town.lz(k), k.dir) : null; if (!B) return null;
  const s = R ? R.s : k.x * k.dir, G = k.avo, e = Math.min(B.L, G && !G.back ? G.s1 + this.loLen(k, G.o, true) + 4 : k.loS + (k.loL || 0) + 4), W = this.avWay(k, B), P = [];
  for (let a = s + k.len / 2; a < e; a += 4) P.push(W.at(a));
  return P;
};
// is the side free for the whole move: from s to s1 along B, over between the lane and o. Nobody coming within the way of the move, the
// way they cover in its time (times ROUND.k) and the clearance; nobody passing from behind on that side; nobody crossing it; no player on foot
Town.avClear = function (c, B, s, s1, o, go) {
  const D = Math.max(4, s1 - s), T = D / (ROUND.vp * .8), kk = ROUND.k, clr = ROUND.clr, side = Math.sign(o), lo = Math.min(side * (c.wid / 2 + 1), o + side * c.wid / 2) - (side < 0 ? ROUND.gap : 0), hi = Math.max(side * (c.wid / 2 + 1), o + side * c.wid / 2) + (side > 0 ? ROUND.gap : 0), yaw = B.at(s)[2];
  const p = Walk.p; if (p && !Walk.ride && Math.abs(p.y - c.y) < 8) { const [a, y, off] = this.avAt(B, p.x, p.z, s + D / 2, D / 2 + 4, D / 2 + 4); if (!off && a > s - 2 && y > lo - 1 && y < hi + 1) return false; }
  for (const k of this.cars) {
    if (k === c || k.hid || Math.abs(k.y - c.y) > 8) continue;
    const reach = Math.abs(k.v) * T * kk + clr + k.len; if (Math.abs(k.x - c.x) > D + reach + 40 || Math.abs(k.z - c.z) > D + reach + 40) continue;
    const [a, y, off] = this.avAt(B, k.x, k.z, s + D / 2, D / 2 + Math.abs(k.v) * ROUND.rear + 14, D / 2 + reach), [, kb] = this.avExt(k, B.at(a)[2]);
    if (off || y + kb < lo || y - kb > hi) continue;   // not beside this stretch, or not on the side the move takes
    const still = Math.abs(k.v || 0) < .5, d = a - s;
    if (still) { if (Math.cos(k.yaw - B.at(a)[2]) < -.3 && !this.stood(k) && d > -k.len && d < D + clr + k.len) return false; continue; }   // (it stands there facing this way: a driver who waits, and will come)
    const way = Math.cos(k.yaw - B.at(a)[2]) * Math.sign(k.v);
    if (way < -.3) { if (d > -k.len && (!go || d - D < k.v * k.v / 40 + 8)) return false; }   // coming: anywhere within the reach looked at (go: only one that can no longer stop short of the stretch; the rest see the car out there and wait, Town.avClaim)
    else if (way > .3) { if (d < 0 ? -d < Math.abs(k.v) * ROUND.rear + 10 : d < D + k.len) return false; }   // the same way on that side: passing from behind, or slower ahead
    else if (d > -k.len && d < D + k.len) return false;                           // crossing it
  }
  return true;
};
// the move round what stands in the way (g: c.gb): the other lane first, then the kerb side; null when neither is free
Town.avPlan = function (c, B, s, g) {
  const fr = s + c.len / 2 + (c.head || 0), e0 = c.loA || 0, k = g.k || null; let s0k, sE, cand;
  if (k) {
    const [sk, yk] = this.avAt(B, k.x, k.z, fr + g.d + k.len / 2, 30, 60), [ka, kb] = this.avExt(k, B.at(sk)[2]), need = kb + c.wid / 2 + ROUND.gap;
    s0k = sk - ka; sE = sk + ka; cand = [yk - need, yk + need];
  } else { s0k = fr + g.d; sE = s0k + 2; cand = ROUND.wall.map(o => -o).concat(ROUND.wall.slice(0, 3)); }
  const rm = Kin.rmin(c);
  for (const o of cand) {
    if (Math.abs(o - e0) < .5 || Math.abs(o) > c.wid * 2.4 + 8) continue;
    // the S out must be done a little before the front is level with it; too close: back first, as far as the one behind lets it
    const room = s0k - fr - 1, Ls = [this.loLen(c, o - e0), Math.max(c.len * .8, 2 * Math.sqrt(rm * Math.abs(o - e0)))]; let L = 0, bk = null;
    for (const l of Ls) { const lack = l - c.len * .5 - room; if (lack <= 0) { L = l; break; } if (!c.units.some(u => u.off < 0) && lack <= Math.min(ROUND.back, this.behind(c) - 2, s - 2)) { L = l; bk = s - lack; break; } }   // (nobody backs a trailer up for this)
    if (!L) continue;
    const sa = bk == null ? s : bk, s1 = sE + c.len / 2 + (c.tail || 0) + 2, Lb = this.loLen(c, o, true);
    if (!this.avFits(c, B, sa, s1, e0, o, L) || !this.avClear(c, B, sa, s1 + Lb * .5, o)) continue;
    return { o, L, s0k, sE, s1, bk, k, t: 0, ck: 0 };
  }
  return null;
};
// how far short of something that stands in its lane a driver stops: the room its turn out to the other lane takes (0: it does not go round)
Town.roundGap = function (c) { return this.loLen(c, c.wid + 7) - c.len / 2 + 2; };
// One step of the decision, for a car at s along its base way B. Sets the line (c.lo and its S), c.pvm (the pace while over), c.pyb (1:
// backing up for room). off: not here (in a car park, a vehicle with a trailer, a cyclist at the edge)
Town.round = function (c, B, s, dt, off) {
  const g = c.gb; c.gb = null; c.pvm = 0; c.pyb = 0;
  if (off || c.ram || !Pilot.near(c)) { if (c.avo || c.loS != null) { c.avo = null; c.loS = null; c.lo = 0; } c.avT = 0; return; }
  const q0 = B.at(s); c.loA = -(c.x - q0[0]) * Math.cos(q0[2]) + (c.z - q0[1]) * Math.sin(q0[2]);   // how far over it is now
  let G = c.avo, tgt = 0;
  if (!G) {
    // it looks while it still rolls up to the thing: with the other lane free it never stops, else it waits a turn-out short of it (Town.roundGap)
    const k = g && g.k, held = !!g && g.d < 70 && (g.wall || k && this.stood(k)), manned = k && k.mode === 'you' && Walk.ride && Walk.ride.car === k;
    c.avT = held && Math.abs(c.v) < .5 ? (c.avT || 0) + dt : 0;
    if (held && (!manned || c.avT > ROUND.wait) && g.d - 1 <= this.roundGap(c) + 8 + Math.max(0, c.v) * .5 && (c.avK = (c.avK || 0) - dt) <= 0) { c.avK = .4; G = c.avo = this.avPlan(c, B, s, g); }
  } else if (g && g.d < 30 && Math.abs(c.v) < .5 && (g.wall || g.k && g.k !== G.k && this.stood(g.k)) && (c.avK = (c.avK || 0) - dt) <= 0) {
    c.avK = .5; const N = this.avPlan(c, B, s, g); if (N) G = c.avo = N;   // out already, and the next thing stands further over: round that as well
  }
  if (G) {
    G.t += dt;
    if (G.k && this.cars.includes(G.k)) { const [sk] = this.avAt(B, G.k.x, G.k.z, G.sE, 40, 80), [ka] = this.avExt(G.k, B.at(sk)[2]); G.s0k = sk - ka; G.sE = sk + ka; G.s1 = G.sE + c.len / 2 + (c.tail || 0) + 2; }   // (it may have moved on)
    const fr = s + c.len / 2 + (c.head || 0), level = fr >= G.s0k - 1, Lb = this.loLen(c, G.o, true);
    if (G.bk != null) { if (s > G.bk + .3 && this.behind(c) > 1.5) { c.pyb = 1; return; } G.bk = null; }
    tgt = G.o;
    // hardly out yet, and somebody would be met after all: back in behind it (further out it is seen, and whoever comes slows down for it)
    if (!level && Math.abs(c.loA) < 2.5 && (G.ck -= dt) <= 0) { G.ck = .3; if (!this.avClear(c, B, s, G.s1 + Lb * .5, G.o, 1)) { G = c.avo = null; tgt = 0; c.avT = 0; c.avK = 1.5; } }
    if (G && s >= G.s1) {   // past it: back to the lane as soon as the way back is free
      if ((G.ck -= dt) <= 0) { G.ck = .3; G.in = this.avFits(c, B, s, s + Lb + 2, c.loA, 0, Lb); }
      if (G.in || G.back) { tgt = 0; G.back = 1; if (Math.abs(c.loA) < .6 && s > (c.loS || 0) + (c.loL || 0) * .8) { G = c.avo = null; } }
    }
    // it stands, not level with the thing yet (somebody came after all and waits in front of it): back in behind
    if (G && !level) { G.st = Math.abs(c.v) < .5 ? (G.st || 0) + dt : 0; if (G.st > 4) { G = c.avo = null; tgt = 0; c.avT = 0; c.avK = 3; } }
    if (G && G.t > ROUND.T) { G = c.avo = null; tgt = 0; c.avK = 4; }
    c.pvm = ROUND.vp;
  } else if (c.loS != null && Math.abs(c.loA) < .6 && s > c.loS + (c.loL || 0) * .8) { c.loS = null; c.lo = 0; return; }   // back in its lane: the plain way again
  if (!G && c.loS == null) return;
  const re = c.loS == null || Math.abs(c.loA - this.loOf(c, s)) > 4;   // (far off the line: pushed, or a new way)
  if (re || Math.abs(tgt - (c.lo || 0)) > .05) { c.loE = re ? c.loA : this.loOf(c, s); c.loS = s; c.lo = tgt; c.loL = tgt && G ? Math.max(c.len * .8, Math.min(G.L, this.loLen(c, tgt - c.loE))) : this.loLen(c, tgt - c.loE, true); }
  // on the turn over, no faster than a gentle sway takes it (as Town.pass)
  const kq = 6 * Math.abs((c.lo || 0) - (c.loE || 0)) / ((c.loL || 1) * (c.loL || 1)); if (kq > 1e-4 && s < c.loS + c.loL) { const vm = Math.max(5, Math.sqrt(ROUND.lat / kq)); c.pvm = c.pvm ? Math.min(c.pvm, vm) : vm; }
};

// ---------- one lane, the middle ----------
// The line a car of the street follows (z; the street runs along x). On asphalt: its lane, or the edge for a cyclist. Where the street is a
// dirt track there are no lanes: the middle (ROAD.c), and c.lzo of the way to the side the lane would be on (0 the middle … 1 the side).
Town.lz = function (c) { const z = (c.edge ? TOWN_EDGE : TOWN_LANE)[c.dir]; return c.lzo == null ? z : c.edge ? ROAD.c + Math.sign(z - ROAD.c) * TOWN_ONE.pedal : ROAD.c + (z - ROAD.c) * c.lzo; };
// c.lzo of the frame: on the track 1 while somebody comes the other way within reach ahead (both see each other at the same distance, so
// both move over), 0 otherwise; off the track the lane again. It moves as the car rolls, so the line never jumps under it.
Town.oneLane = function (c, dt) {
  const T = this.w && this.w.T, O = TOWN_ONE, on = !!(T && T.trk && T.trk(c.x)); if (!on && c.lzo == null) return;
  let want = on ? 0 : 1; const v = Math.abs(c.v || 0);
  if (on && !c.edge) for (const q of this.cars) { if (q === c || !q || q.hid || q.alt > 0 || Math.abs(q.z - ROAD.c) > O.wide) continue; const d = (q.x - c.x) * c.dir;
    if (d > -(q.len || 10) && d < O.meet + (v + Math.abs(q.v || 0)) * O.mt && Math.sin(q.yaw || 0) * c.dir < .3) { want = 1; break; } }   // (facing me, or across the track)
  const o = c.lzo == null ? (on ? (Math.abs(c.z - ROAD.c) < 3 ? 0 : 1) : 1) : c.lzo, r = dt * Math.max(O.rate, v * O.roll);
  c.lzo = o + clamp(want - o, -r, r); if (!on && c.lzo >= 1) c.lzo = null;
};

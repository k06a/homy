// ---------- balls: round things that roll, bounce, fly and float ----------
// One physics for every ball of the world, whoever kicks it: the player, a townsperson in a game (79_sport.js), a car that runs into it.
//   · the ball is a sphere of its kind (BALL: radius, mass, bounce, air drag, rolling loss) in the voxel world: gravity, drag that grows
//     with the square of the speed (a shuttlecock falls slowly and steeply, a football keeps going), a bounce off every face it meets with
//     the restitution of its material (a lawn swallows a bounce, asphalt gives it back), rolling friction on the ground (sand and grass
//     stop it sooner), floating on water;
//   · anything that moves pushes it: the player and the townsfolk are upright cylinders, a vehicle is its own footprint. The push is a
//     collision against a much heavier body: the ball takes the body's velocity along the contact normal plus a part of the closing
//     speed back, so running into a ball sends it ahead of you (dribbling) and a car sends it flying;
//   · a kick is a velocity given on purpose (Ball.kick): the player's jump button near a ball, a townsperson's decision in a game.
//     Ball.aim finds the velocity that lands the ball on a point with a chosen top of its arc, so people pass and shoot by the same law.
// A ball at rest sleeps (no work) until something touches it or the ground under it goes.
const BALL = {
  // r — radius (cells of 20 cm), e — bounce on hard ground, k — air drag (1/cell: a = −k·|v|·v), roll — rolling loss (cells/s²) on hard
  // ground, fl — floats (share of its volume above water), it — the look (catalog item), hit — the highest a player reaches it (cells
  // above the feet: a foot for a football, hands for a volleyball), lift — the least launch angle of a player's kick (radians)
  foot: { r: .55, e: .62, k: .0024, roll: 2.2, fl: .5, it: 'toy_ball', hit: 3.2, lift: .16, m: .43 },
  volley: { r: .52, e: .66, k: .0077, roll: 3, fl: .6, it: 'prop_volleyball', hit: 9.5, lift: .75, m: .27 },
  basket: { r: .6, e: .78, k: .003, roll: 1.8, fl: .5, it: 'prop_basketball', hit: 9.5, lift: .6, m: .6 },
  tennis: { r: .17, e: .72, k: .004, roll: 2.6, fl: .5, it: 'prop_tennisball', hit: 9, lift: .2, m: .06 },
  pong: { r: .1, e: .85, k: .03, roll: 4, fl: .9, it: 'prop_pongball', hit: 7, lift: .3, m: .003 },
  shuttle: { r: .25, e: .08, k: .054, roll: 12, fl: .9, it: 'prop_shuttle', hit: 9.5, lift: .85, m: .005 },
  rugby: { r: .5, e: .4, k: .003, roll: 4.5, fl: .5, it: 'prop_rugbyball', hit: 9, lift: .45, m: .44 },
  disc: { r: .55, e: .15, k: .006, roll: 9, fl: .9, it: 'prop_frisbee', hit: 9, lift: .1, m: .18, glide: .9 },
  hball: { r: .3, e: .55, k: .004, roll: 2.4, fl: .5, it: 'prop_hockeyball', hit: 2, lift: .05, m: .07 },
  base: { r: .2, e: .5, k: .004, roll: 3, fl: .3, it: 'prop_baseball', hit: 7, lift: .3, m: .15 },
  boule: { r: .2, e: .12, k: .002, roll: 5, fl: 0, it: 'prop_boule', hit: 6, lift: .5, m: .7 },
  bowl: { r: .4, e: .2, k: .002, roll: 1.2, fl: .3, it: 'prop_bowlball', hit: 3, lift: 0, m: 1.5 },
  bag: { r: .3, e: 0, k: .005, roll: 30, fl: .2, it: 'prop_beanbag', hit: 7, lift: .6, m: .4 },
  sack: { r: .15, e: .2, k: .01, roll: 10, fl: .5, it: 'prop_footbag', hit: 4, lift: .8, m: .05 },
};
const BALL_G = GRAV;   // the gravity of the world (00_util.js)
// bounce and rolling loss by the material under the ball: [restitution factor, rolling factor]
const BALL_MAT = { [MAT.grass]: [.82, 1.7], [MAT.dirt]: [.75, 1.5], [MAT.sand]: [.2, 5], [MAT.leaves]: [.5, 3], [MAT.petal]: [.5, 3], [MAT.fabric]: [.45, 2.5],
  [MAT.wood]: [1, 1], [MAT.concrete]: [1.05, .8], [MAT.stone]: [1.05, .9], [MAT.tile]: [1.05, .8], [MAT.marble]: [1.05, .8], [MAT.metal]: [1.1, .8], [MAT.brick]: [1, .9], [MAT.plain]: [1, .9] };

const Ball = {
  // vel: the measured velocity of every body met, by the body itself. A WeakMap: the record goes with its body (a Map kept every
  // townsman, animal and vehicle unit that ever came near a ball for as long as the world lasted: tools/leak.test.mjs part `lists`)
  list: [], units: [], vel: new WeakMap(), kq: false, kT: 0,
  reset() { this.list = []; this.units = []; this.vel = new WeakMap(); },
  // a new ball of kind k resting at x, y (its centre), z; o: { own } — what it belongs to (a ground, a game)
  make(k, x, y, z, o) {
    const K = BALL[k] || BALL.foot, b = Object.assign({ k, K, x, y, z, vx: 0, vy: 0, vz: 0, sl: 0, gr: 0, spin: 0, hd: 0, u: null, by: null, t: 0, aw: 0 }, o);
    this.list.push(b); return b;
  },
  drop(b) { const i = this.list.indexOf(b); if (i >= 0) this.list.splice(i, 1); },
  // ---- the world as the ball sees it ----
  solid(w, X, Y, Z) { return w.solid(X, Y, Z); },
  // does a box of half size h round (x, y, z) touch a solid cell?
  hit(w, x, y, z, h) {
    const x0 = Math.floor(x - h), x1 = Math.floor(x + h), y0 = Math.floor(y - h), y1 = Math.floor(y + h), z0 = Math.floor(z - h), z1 = Math.floor(z + h);
    for (let Y = y0; Y <= y1; Y++) for (let Z = z0; Z <= z1; Z++) for (let X = x0; X <= x1; X++) if (w.solid(X, Y, Z)) return true;
    return false;
  },
  matUnder(w, b) { const id = w.get(Math.floor(b.x), Math.floor(b.y - b.K.r - .3), Math.floor(b.z)); return id ? BALL_MAT[w.pm[id]] || BALL_MAT[MAT.plain] : BALL_MAT[MAT.plain]; },
  wet(w, x, y, z) { const id = w.get(Math.floor(x), Math.floor(y), Math.floor(z)); return !!id && w.transp[id] === 2; },
  // ---- one step of a ball in world w ----
  step(w, b, dt) {
    const K = b.K, r = K.r, h = r * .92; b.aw += dt;
    if (b.sl) { if ((b.t += dt) > .5) { b.t = 0; if (!this.hit(w, b.x, b.y - .12, b.z, h)) b.sl = 0; } if (b.sl) return; }
    const sp = Math.hypot(b.vx, b.vy, b.vz), n = Math.min(16, Math.max(1, Math.ceil(sp * dt / (r * .8)))), q = dt / n;
    let landed = false;
    for (let i = 0; i < n; i++) {
      b.vy -= BALL_G * q;
      if (K.fl && this.wet(w, b.x, b.y + r * (K.fl * 2 - 1), b.z)) { b.vy += BALL_G * 1.9 * q; const d = Math.exp(-2.5 * q); b.vx *= d; b.vz *= d; b.vy *= Math.exp(-4 * q); }   // floats: the water holds it with a share of it above the surface
      const s = Math.hypot(b.vx, b.vy, b.vz); if (s > 0) { const f = Math.max(0, 1 - K.k * s * q); b.vx *= f; b.vy *= f; b.vz *= f; }
      if (K.glide) { const hs = Math.hypot(b.vx, b.vz); b.vy += Math.min(BALL_G * .92, K.glide * .022 * hs * hs) * q * (b.vy < 0 ? 1 : .4); }   // a disc planes on the air while it is fast
      const e = K.e * this.matUnder(w, b)[0];
      let nx = b.x + b.vx * q; if (this.hit(w, nx, b.y, b.z, h)) { b.vx = -b.vx * Math.max(.3, e); this.bonk(b, Math.abs(b.vx)); } else b.x = nx;
      let nz = b.z + b.vz * q; if (this.hit(w, b.x, b.y, nz, h)) { b.vz = -b.vz * Math.max(.3, e); this.bonk(b, Math.abs(b.vz)); } else b.z = nz;
      let ny = b.y + b.vy * q;
      if (this.hit(w, b.x, ny, b.z, h)) {
        if (b.vy < 0) { b.y = Math.floor(ny - h) + 1 + h + 1e-3; landed = true; if (-b.vy > 4) { this.bonk(b, -b.vy); b.vy = -b.vy * e; const f = 1 - .12 * (1 - e); b.vx *= f; b.vz *= f; } else b.vy = 0; }
        else { b.vy = -b.vy * .4; }
      } else b.y = ny;
    }
    // on the ground: rolling loss (a soft surface takes more), and a ball that has stopped goes to sleep
    const ground = landed || this.hit(w, b.x, b.y - .1, b.z, h); b.gr = ground ? 1 : 0;
    if (ground && Math.abs(b.vy) < 4) {
      const hs = Math.hypot(b.vx, b.vz), m = this.matUnder(w, b)[1], d = Math.min(hs, K.roll * m * dt);
      if (hs > 0) { b.vx -= b.vx / hs * d; b.vz -= b.vz / hs * d; }
      if (hs - d < .15 && Math.abs(b.vy) < .5) { b.vx = b.vz = b.vy = 0; b.sl = 1; b.t = 0; }
    }
    // the look: it turns the way it goes, and rolls (or spins in the air)
    const hs = Math.hypot(b.vx, b.vz); if (hs > .3) b.hd = Math.atan2(b.vx, b.vz);
    b.spin += hs * dt / r * (ground ? 1 : .35);
  },
  bonk(b, v) { if (v > 9 && b.aw > .08) { b.aw = 0; Sfx.play(b.k === 'shuttle' || b.k === 'pong' ? 'pock' : 'thud', [b.x, b.y, b.z]); } },
  // ---- what moves and pushes ----
  // [x, y, z, radius, height, vx, vz] of every upright body near the balls: the player, the townsfolk, the neighbours, the other players
  bodies(p, out) {
    out.length = 0; const T = Anim.t || 0, V = this.vel;
    const add = (o, x, y, z, r, ht) => { let v = V.get(o); if (!v) { v = [x, z, T, 0, 0]; V.set(o, v); } const d = T - v[2]; if (d > 1e-3) { const k = Math.min(1, d * 12); v[3] += ((x - v[0]) / d - v[3]) * k; v[4] += ((z - v[1]) / d - v[4]) * k; v[0] = x; v[1] = z; v[2] = T; if (Math.hypot(v[3], v[4]) > 120) { v[3] = v[4] = 0; } } out.push([x, y, z, r, ht, v[3], v[4], o]); };
    if (p && !Walk.ride && !Sit.on && !p.fly) add(p, p.x, p.y, p.z, PW + .1, p.duck ? PHC : PH);
    const L = [Folk.list, Life.vis, Life.dogs, Folk.dogs, typeof Sport !== 'undefined' ? Sport.ppl : null]; for (const A of L) if (A) for (const c of A) if (c && c.inst && !c.hide && c.on !== 0) add(c, c.x, c.y, c.z, Math.min(1.1, (c.rad || 1) * .8), c.ht || 8);
    if (typeof Net !== 'undefined' && Net.role) for (const c of Net.bodies()) if (c.inst && c.inst.hip) add(c, c.x, c.y, c.z, 1, c.ht || 8);
    if (V.size > 400) for (const [o, v] of V) if (T - v[2] > 5) V.delete(o);
    return out;
  },
  _B: [],
  push(b, B) {
    const K = b.K, r = K.r;
    for (const q of B) {
      if (b.y + r < q[1] || b.y - r > q[1] + q[4]) continue;
      let dx = b.x - q[0], dz = b.z - q[2], d = Math.hypot(dx, dz); const R = q[3] + r; if (d >= R) continue;
      if (d < 1e-4) { dx = Math.sin(b.hd); dz = Math.cos(b.hd); d = 1; }
      const nx = dx / d, nz = dz / d; b.x = q[0] + nx * R; b.z = q[2] + nz * R;
      const vn = (b.vx - q[5]) * nx + (b.vz - q[6]) * nz;
      if (vn < 0) { const k = 1 + .35; b.vx -= k * vn * nx; b.vz -= k * vn * nz; const up = Math.min(6, -vn * .12); if (b.gr && up > 1) b.vy = Math.max(b.vy, up); b.sl = 0; b.by = q[7]; if (-vn > 6) this.bonk(b, -vn); }
    }
    // vehicles: the footprint of each unit (Town.hitU tests a person-sized box at the ball): out along the line from the vehicle's middle,
    // and the vehicle's own velocity and more
    if (typeof Town !== 'undefined') for (const c of Town.cars) for (const u of c.units) {
      if (Math.abs(u.x - b.x) > 30 || Math.abs(u.z - b.z) > 30 || !Town.hitU(u, b.x, b.y - r, b.z)) continue;
      let v = this.vel.get(u), T = Anim.t || 0; if (!v) { v = [u.x, u.z, T, 0, 0]; this.vel.set(u, v); }
      let dx = b.x - u.x, dz = b.z - u.z, d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
      for (let i = 0; i < 24 && Town.hitU(u, b.x, b.y - r, b.z); i++) { b.x += dx * .35; b.z += dz * .35; }
      const vn = (b.vx - v[3]) * dx + (b.vz - v[4]) * dz; if (vn < 2) { b.vx += (2 - vn) * 1.4 * dx + v[3] * .3; b.vz += (2 - vn) * 1.4 * dz + v[4] * .3; b.vy = Math.max(b.vy, Math.min(14, Math.hypot(v[3], v[4]) * .3)); b.sl = 0; this.bonk(b, 20); }
    }
  },
  // ---- kicks ----
  // give the ball a velocity (a kick, a throw, a hit with a racket): who — the body that did it
  kick(b, vx, vy, vz, who) { b.vx = vx; b.vy = vy; b.vz = vz; b.sl = 0; b.gr = 0; b.by = who || null; b.kt = Anim.t || 0; b.aw = 1; Sfx.play(b.k === 'shuttle' || b.k === 'pong' || b.k === 'tennis' ? 'pock' : 'kick', [b.x, b.y, b.z]); if (typeof Sport !== 'undefined') Sport.kicked(b, who); },
  // the velocity that takes a ball of kind K from (x0, y0, z0) to (x1, y1, z1) with the top of its arc ap cells above the higher end:
  // the arc without air first, then the horizontal speed corrected by flying it with the drag of the kind (a few coarse passes), so a
  // shuttlecock is hit as much harder as it needs and a football is not over-hit
  aim(K, x0, y0, z0, x1, y1, z1, ap) {
    const g = BALL_G, top = Math.max(y0, y1) + Math.max(.05, ap), up = Math.sqrt(2 * g * (top - y0)), dn = Math.sqrt(2 * g * (top - y1)), T = up / g + dn / g;
    const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz), vy = up * (1 + K.k * (top - y0) * .5);
    let vh = d / Math.max(.05, T);
    const fly = h => { let x = 0, y = y0, v = vy; const q = 1 / 40; for (let i = 0; i < 400; i++) { v -= g * q; const s = Math.hypot(h, v), f = Math.max(0, 1 - K.k * s * q); h *= f; v *= f; if (K.glide) v += Math.min(g * .92, K.glide * .022 * h * h) * q * (v < 0 ? 1 : .4); x += h * q; y += v * q; if (v < 0 && y <= y1) return x; } return x; };
    if (d > .5) for (let i = 0; i < 4; i++) { const L = fly(vh); if (L < .05) break; const k = d / L; vh *= Math.min(3, k); if (Math.abs(k - 1) < .02) break; }
    return [dx / Math.max(1e-6, d) * vh, vy, dz / Math.max(1e-6, d) * vh];
  },
  // a ground pass: the speed that rolls a ball d cells on a surface of rolling loss m (a little more, it is better to arrive)
  roll(K, d, m) { return Math.sqrt(2 * K.roll * (m || 1.7) * d) * 1.15 + 3; },
  // the ball nearest to (x, y, z) within R (a filter f)
  near(x, y, z, R, f) { let best = null, bd = R; for (const b of this.list) { if (f && !f(b)) continue; const d = Math.hypot(b.x - x, (b.y - y) * .5, b.z - z); if (d < bd) { bd = d; best = b; } } return best; },
  // ---- the player's kick: the jump button (Space, the button, a controller) with a ball at the feet or within reach of the hands.
  // Returns true while that press belongs to the ball (no jump then). The kick goes where the player looks: the look up lofts it;
  // running kicks harder; a goal or a hoop in front pulls the aim a little towards itself (79_sport.js: Sport.assist)
  kickIn(p, down, dt) {
    const was = this.kq; this.kq = !!down; this.kT = Math.max(0, this.kT - dt);
    if (!down) return false; if (was) return this.kT > 0;
    if (Walk.ride || Sit.on || p.fly || !this.list.length) return false;
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    let best = null, bv = 1e9;
    for (const b of this.list) {
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), dy = b.y - p.y; if (d > 3.2 || dy < -1.5 || dy > b.K.hit) continue;
      const fw = (dx * fx + dz * fz) / Math.max(.3, d); if (fw < -.35 && d > 1.2) continue;   // not one behind the back
      const v = d - fw; if (v < bv) { bv = v; best = b; }
    }
    if (!best) return false;
    const K = best.K, run = Walk.runK || 0, pt = clamp(p.pitch || 0, -.6, 1.2);
    let yaw = p.yaw; const as = typeof Sport !== 'undefined' ? Sport.assist(best, p) : null;
    if (as) { let d = as.yaw - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < .5) yaw += d * .6; }
    const sp = (K.hit > 5 ? 24 : 34) + 22 * run, lift = Math.max(K.lift, clamp(.18 + pt * .75, 0, 1.15));
    let v;
    if (as && as.y != null && Math.abs(Math.atan2(Math.sin(as.yaw - p.yaw), Math.cos(as.yaw - p.yaw))) < .5) v = this.aim(K, best.x, best.y, best.z, as.x, as.y, as.z, as.ap);   // a hoop: a shot that drops into it
    else v = [Math.sin(yaw) * sp * Math.cos(lift), sp * Math.sin(lift) + (K.hit > 5 ? 6 : 0), Math.cos(yaw) * sp * Math.cos(lift)];
    this.kick(best, v[0], v[1], v[2], p); this.kT = .4; Walk.me && (Walk.me.kick = Anim.t);
    return true;
  },
  // ---- every frame ----
  tick(dt, p) {
    const w = Walk.w; this.units.length = 0; if (!w || !this.list.length) return;
    dt = Math.min(dt, .05); const B = this.bodies(p, this._B);
    for (const b of this.list) {
      if (Math.abs(b.x - p.x) > 260 || Math.abs(b.z - p.z) > 260) continue;   // far away: it waits where it is
      this.push(b, B); this.step(w, b, dt);
      if (b.y < -40) { b.y = 200; b.sl = 1; }
      const u = b.u || (b.u = this.unit(b)); if (!u) continue;
      u.x = b.x; u.y = b.y - b.K.r; u.z = b.z; u.yaw = b.hd; u.tilt = b.k === 'disc' ? 0 : b.spin % TAU; u.on = 1; this.units.push(u);
    }
  },
  unit(b) { const it = typeof Town !== 'undefined' ? Town.it(b.K.it) : null; if (!it) return null; const sl = defSlots(it); if (b.col && sl[0]) sl[0][0] = b.col; const o = Town.make(it, sl, b.x, b.y, b.z, 0); o.ball = b; return o; },
};

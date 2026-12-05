// ---------- visitors from space: flying saucers that come by night and take residents for a ride ----------
// Aliens never walk the land and never show up by day: they only fly, and only at night. Like the legends (72_legend.js) the visits are
// a generator, not a population. The world is cut into big cells; for every night and every cell the seed decides whether a saucer
// comes, when (a moment of the six minutes of the night), and its round: three or four stops over a town, over the houses of the home
// street or over open country, a hover at each and the flights between them. So every player of the world sees the same saucer over
// the same roofs at the same hour, and nothing is simulated far away.
// What happens at a stop is the only state there is, and only near the player, where bodies exist:
//   1. a victim: whoever is out of doors under the stop (a late walker of a town, a neighbour in the yard, a cow, a fox), or, when the
//      streets are empty, somebody lured out by the lights: a resident steps out of the door and stops to look up;
//   2. the beam: a stepped cone of light straight down from the hatch, lighting the ground under it (FS_MAIN, uBm);
//   3. the lift: the victim floats up the beam with sparks rising around and disappears in the hatch;
//   4. the ride: the saucer flies to a random spot nearby (dry land, open sky, a walkable place for townsfolk) and lowers the victim there;
//   5. back to life: the victim looks round, dazed, and walks home (townsfolk along the ways of the town, neighbours by their own plan);
//      an animal settles where it was put down. The saucer's round waits while it is busy (lag) and goes on afterwards.
// The player who walks into a beam is taken too: up into the light, carried under the saucer over the roofs and put down somewhere near.
// Whoever sees a saucer low over the houses reacts through the event bus (79_evt.js): some run, some stare, somebody phones the police.
// The 👽 switch of the world (Fauna.on('alien')) turns the visits off; aliens and saucers placed from the catalog stay as they are.
//   G — cell size; P — chance of a visit per cell and night; ALT — the height of a hover over whatever is under it; V — cruising speed;
//   R — how far from a stop a victim is looked for; BR, BK — the radius of the beam at the hatch and how much it widens per cell down;
//   IN, OUT — seconds of the descent from the sky and of the climb back; NS — seconds of a game hour at night (360 s / 10 h)
//   NEAR — cells from the player within which a saucer flies by its physics (further out it sits on its round)
const UFO = { G: 1400, P: .25, ALT: 40, V: 30, R: 72, BR: 4, BK: .14, IN: 14, OUT: 12, NS: 36, MAX: 3, NEAR: 900 };
const UFO_BODY = Hover.make({ aH: 80, aV: 160, kd: .5, vV: 300 });   // the saucer's thrust and drag: 160 cells/s at most sideways

// the levels of a saucer (71_sim.js): exact (flown through the physics) within UFO.NEAR of the player, a body on its round at any distance
// it is kept at; and what each level does to it: plan = on the round with the round's velocity, exact = its pilot flies it there
const UFO_SIM = [UFO.NEAR, 1e9];
const UFO_KIT = {
  plan(s) { Hover.keep(s, UFO_BODY, this.x, this.y, this.z, this.r); },
  exact(s, t, dt) { this.U.fly(s, this.x, this.y, this.z, this.V, dt, this.r); },
};
const Ufo = {
  w: null, cache: new Map(), live: new Map(), calls: [], walk: [], all: 0, hold: 0, me: null, meT: 0, scanT: 0, evT: 0, gid: 0, _o: {}, _q: {}, bm: new Float32Array(4), bmC: new Float32Array(4),
  reset(w) {
    for (const s of this.live.values()) this.abort(s);
    this.w = w; this.cache = new Map(); this.live = new Map(); this.calls = []; this.walk = []; this.me = null; this.meT = 0; this.scanT = 0; this.gid = 0; Render.bm = null;
  },
  on() { const w = this.w; return !!(w && w.inf && Fauna.on('alien')); },
  // the night now: its number and the seconds since 21:00 (the night is 21:00 → 7:00, six minutes of the walk); null by day
  night() {
    const h = Life.h; if (!(h >= 21 || h < 7)) return null;
    const uh = (h - 21 + 24) % 24; return { nid: Math.floor((Life.T - uh) / 24 + 1e-6), us: uh * UFO.NS };
  },
  // ---- the generator: the visit of a cell on a night (or null) ----
  visit(gx, gz, nid) {
    const key = gx + ':' + gz + ':' + nid; let v = this.cache.get(key); if (v !== undefined) return v;
    const T = this.w.T, s0 = T.s + 8200, H = k => hash2(gx * 31 + Math.imul(nid, 7919), gz, s0 + k), G = UFO.G;
    v = null;
    if (this.all || H(1) < UFO.P) {
      // where it goes: a town in the cell, else the houses of the home street, else open country
      const n = 3 + (H(2) < .5 ? 1 : 0), st = [], x0 = gx * G, z0 = gz * G; let s = null;
      for (let i = 0; i < 5 && !s; i++) { const x = x0 + (i ? H(10 + i) : .5) * G, z = z0 + (i ? H(20 + i) : .5) * G, t = Settle.at(T, x, z); if (t && Math.hypot(x - t.x, z - t.z) < t.R) s = t; }
      const street = !s && z0 < 60 && z0 + G > ROAD.side0;
      for (let i = 0; i < n; i++) {
        const a = H(30 + i), b = H(40 + i);
        if (s) { const r = Math.sqrt(a) * s.R * .55, q = b * TAU; st.push({ x: s.x + Math.cos(q) * r, z: s.z + Math.sin(q) * r }); }
        else if (street) {
          let x = x0 + a * G; const c = Math.floor(x / SLOT); for (let k = 0; k < 4; k++) if (T.built(c + k) || T.built(c - k)) { x = ((T.built(c + k) ? c + k : c - k) + .5) * SLOT + (a - .5) * 60; break; }
          st.push({ x, z: -12 + b * 70 });
        } else st.push({ x: x0 + (.1 + .8 * a) * G, z: z0 + (.1 + .8 * b) * G });
      }
      const hv = st.map((p, i) => 26 + 14 * H(50 + i)), mv = st.slice(1).map((p, i) => Math.max(4, Math.hypot(p.x - st[i].x, p.z - st[i].z) / UFO.V));
      const L = UFO.IN + hv.reduce((a, b) => a + b, 0) + mv.reduce((a, b) => a + b, 0) + UFO.OUT, ai = H(60) * TAU, ao = H(61) * TAU;
      v = { id: key, st, hv, mv, L, u0: 8 + H(3) * Math.max(0, 10 * UFO.NS - L - 16), ix: Math.cos(ai), iz: Math.sin(ai), ox: Math.cos(ao), oz: Math.sin(ao), ph: H(62) * TAU, hs: Math.floor(H(63) * 1e6), nid };
    }
    if (this.cache.size > 600) this.cache.clear(); this.cache.set(key, v); return v;
  },
  // where the round puts the saucer t seconds after it came: o.k — 'in' (down from the sky), 'hover' (at stop o.i, o.u seconds in, o.left to go),
  // 'go' (between stops), 'out' (up and away); o.up — how high over the height of a hover
  at(v, t, o) {
    const S = v.st, n = S.length, F = 900;
    if (t < UFO.IN) { const k = 1 - sstep(0, 1, t / UFO.IN); o.k = 'in'; o.i = 0; o.x = S[0].x + v.ix * k * F; o.z = S[0].z + v.iz * k * F; o.up = k * k * 520; return o; }
    let u = t - UFO.IN;
    for (let i = 0; i < n; i++) {
      const hv = v.hv[i];
      if (u < hv) { const a = u * .3 + v.ph + i, r = 6 * Math.min(1, u / 4, (hv - u) / 4); o.k = 'hover'; o.i = i; o.u = u; o.left = hv - u; o.x = S[i].x + Math.cos(a) * r; o.z = S[i].z + Math.sin(a) * r; o.up = 0; return o; }
      u -= hv;
      if (i + 1 < n) { const mv = v.mv[i]; if (u < mv) { const k = sstep(0, 1, u / mv); o.k = 'go'; o.i = i; o.x = lerp(S[i].x, S[i + 1].x, k); o.z = lerp(S[i].z, S[i + 1].z, k); o.up = Math.sin(k * Math.PI) * 14; return o; } u -= mv; }
    }
    const k = sstep(0, 1, u / UFO.OUT); o.k = 'out'; o.i = n - 1; o.x = S[n - 1].x + v.ox * k * F; o.z = S[n - 1].z + v.oz * k * F; o.up = k * k * 520; return o;
  },
  // seconds of its round so far (a visit called by hand starts when it was called)
  clock(v, n) { return v.T0 != null ? (Life.T - v.T0) * UFO.NS : n && n.nid === v.nid ? n.us - v.u0 : -1; },
  // ---- the land under it ----
  // the first surface going down from y0 at (x, z): the land, a roof, a crown, the water; where the world is not loaded yet, the landscape
  top(x, z, y0) {
    const w = this.w, T = w.T;
    if (Fauna.loaded(x, z)) { const g = Ground.at(x, z, y0, GROUND.hover); if (g != null) return g; }
    if (w.readyAt && !w.readyAt(x, z, x, z)) return Math.max(T.natC(x, z), WL);
    return Math.max(T.at(x, z), T.wl);
  },
  // the height of a hover over (x, z): clear of the roofs and crowns of the footprint
  hov(x, z) {
    const w = this.w, T = w.T;
    const base = w.readyAt && !w.readyAt(x, z, x, z) ? Math.max(T.natC(x, z), WL) : Math.max(T.at(x, z), T.wl);
    const y0 = base + 220; let m = 0;
    for (const [dx, dz] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) m = Math.max(m, this.top(x + dx, z + dz, y0));
    return m + UFO.ALT;
  },
  // nothing over the head: the beam can reach whatever stands here
  sky(x, y, z, top) { return Ground.clear(this.w, Math.floor(x), Math.floor(z), Math.floor(y) + 2, Math.min(top, y + 120)); },
  // ---- who is around the player ----
  wake(v, force) {
    const it = Lib.get('ufo'); if (!it || this.live.size >= UFO.MAX && !force) return;
    const s = { v, inst: makeInst(it, 0, 0, 0, 0, null), x: 0, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0, ax: 0, ay: 0, az: 0, lag: 0, ab: null, done: {}, bm: 0, gy: 0, hy: 0, hT: 0, at: 0, new: 1, ht: 4, rad: 5 };
    this.live.set(v.id, s);
  },
  sleep(s) { this.abort(s); this.live.delete(s.v.id); },
  scan(p, n) {
    const G = UFO.G;
    if (n) for (let gz = Math.floor(p.z / G) - 1; gz <= Math.floor(p.z / G) + 1; gz++) for (let gx = Math.floor(p.x / G) - 1; gx <= Math.floor(p.x / G) + 1; gx++) {
      const v = this.visit(gx, gz, n.nid); if (!v || this.live.has(v.id)) continue; const t = this.clock(v, n); if (t >= 0 && t < v.L) this.wake(v);
    }
    for (const v of this.calls) if (!this.live.has(v.id)) { const t = this.clock(v, n); if (t >= 0 && t < v.L) this.wake(v); }
  },
  update(dt, p) {
    if (!this.w) return;
    const n = this.night(), on = this.on() && Lib.done;
    this.meT -= dt;
    if (!on || !n) { if (this.live.size) for (const s of [...this.live.values()]) this.sleep(s); this.calls.length = 0; this.walkers(dt); Render.bm = null; return; }
    if (this.hold) { for (const s of this.live.values()) s.lag += dt; this.light(p); return; }   // a picture: everything stays as it is
    if ((this.scanT -= dt) <= 0) { this.scanT = 1; this.scan(p, n); }
    const ev = (this.evT -= dt) <= 0; if (ev) this.evT = .5;
    for (const s of [...this.live.values()]) {
      const t = this.clock(s.v, n) - s.lag;
      if (t >= s.v.L && !s.ab || t < 0 || Math.hypot(s.x - p.x, s.z - p.z) > UFO.G * 2.5 && !s.new) { this.sleep(s); this.calls = this.calls.filter(v => v !== s.v); continue; }
      this.step(s, dt, p, t);
      if (ev && s.y - s.hy < UFO.ALT + 40) this.folk(s);
    }
    this.walkers(dt); this.light(p);
  },
  // the beam that lights the land: the one nearest to the player (FS_MAIN uBm)
  light(p) {
    let best = null, bd = 1e9; for (const s of this.live.values()) if (s.bm > .02) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = s; } }
    if (best) { const b = this.bm, c = this.bmC, k = best.bm * (.92 + .08 * Math.sin(best.at * 23)); b[0] = best.x; b[1] = best.y + .3; b[2] = best.z; b[3] = UFO.BR; c[0] = .55 * k; c[1] = 1.15 * k; c[2] = .95 * k; c[3] = UFO.BK; Render.bm = b; Render.bmC = c; }
    else Render.bm = null;
  },
  // ---- one saucer, every frame ----
  step(s, dt, p, t) {
    const q = this.at(s.v, Math.min(t, s.v.L - .01), this._q); s.at += dt;
    if ((s.hT -= dt) <= 0 || s.new) { s.hT = .4; s.hy = this.hov(s.x || q.x, s.z || q.z); }
    let bm = 0;
    if (s.ab) { s.lag += dt; bm = this.abStep(s, dt, p); }
    else {
      // along the round, no faster than it can fly (back from a ride it catches up with its round)
      // the round is its plan: near the player the pilot flies it through the physics, far away it sits on it
      const ty = (q.k === 'in' || q.k === 'out' ? this.hov(q.x, q.z) : s.hy) + q.up, q2 = this.at(s.v, Math.min(t + .2, s.v.L - .01), this._q2 || (this._q2 = {})), r = this._r || (this._r = {});
      r.vx = (q2.x - q.x) / .2; r.vz = (q2.z - q.z) / .2; r.vy = (q2.up - q.up) / .2;
      if (s.new) { s.new = 0; s.hy = this.hov(q.x, q.z); }
      const K = UFO_KIT; K.U = this; K.x = q.x; K.y = ty; K.z = q.z; K.r = r; K.V = q.k === 'in' || q.k === 'out' ? 140 : UFO.V * 2.2;
      Sim.step(s, UFO_SIM, K, t, dt);   // the one law of the levels (71_sim.js)
      if (q.k === 'hover' && q.u > 3 && q.left > 2) bm = 1;   // scanning the ground
      if (q.k === 'hover' && !s.done[q.i] && q.u > 4 && q.left > 16) { s.done[q.i] = 1; if (Math.hypot(s.x - p.x, s.z - p.z) < 700 && Sim.live(s.x, s.z, UFO.R + 30)) this.hunt(s, q.i); }
      if (bm && !s.ab && this.meT <= 0 && this.inBeam(s, p)) this.take(s, { k: 'me' });   // the player walked into the light
    }
    s.bm += (bm - s.bm) * Math.min(1, dt * (bm ? 3 : 5));
    s.gy = this.top(s.x, s.z, s.y - 1);
    // sparks drawn up the beam (or down it, when somebody is put down)
    const ab = s.ab, sp = ab && (ab.ph === 'lift' || ab.ph === 'down') ? 26 : s.bm > .5 ? 5 : 0;
    if (sp && Math.hypot(s.x - p.x, s.z - p.z) < 260) {
      const w = this.w, ur = k => Sim.rnd(w ? w.seed | 0 : 1, s.id, this._rn = (this._rn | 0) + 1, k), id = this.gid || (this.gid = w.bid(MAT.glow, '#c8fff0')), n = Math.floor(sp * dt + ur(0)), up = !ab || ab.ph !== 'down';
      for (let i = 0; i < n; i++) { const y = lerp(s.gy, s.y, ur(1)), r = (UFO.BR + (s.y - y) * UFO.BK) * Math.sqrt(ur(2)) * .9, a = ur(3) * TAU; Crash.dust(s.x + Math.cos(a) * r - .25, y, s.z + Math.sin(a) * r - .25, id, 0, up ? 9 : -9, 0, .7 + ur(4) * .5, .45, 0); }
    }
  },
  // towards a point at a speed limit: the pilot of the saucer works its thrust (Hover.seek, 78_hover.js: the one physics of a hovering
  // body), the plan's own velocity r fed forward; the disc turns into its way
  fly(s, x, y, z, V, dt, r) {
    const d = Hover.seek(s, UFO_BODY, x, y, z, V, dt, r || null);
    if (Math.hypot(s.vx, s.vz) > 3) s.yaw = _turn(s.yaw, Math.atan2(s.vx, s.vz), dt * .8);
    return d;
  },
  // ---- the victims ----
  // a victim V: { k: 'folk' (a resident of a town, Folk), 'nb' (a neighbour of the home street, Life), 'fa' (an animal), 'me' (the player), c — the body }
  hunt(s, i) {
    const R = UFO.R, x = s.x, z = s.z, ty = s.y; let best = null, bd = R;
    const sky = c => this.sky(c.x, c.y + (c.ht || 8), c.z, ty);
    // 1. whoever is out of doors under the stop
    for (const c of Folk.list) if (c.ag && !c.ufo && !c.hide && Folk.act.get(c.ag.i) === c && !c.drv) { const d = Math.hypot(c.x - x, c.z - z); if (d < bd && sky(c)) { bd = d; best = { k: 'folk', c }; } }
    for (const f of Life.fams.values()) if (f.ready) for (const a of f.mem) if (!a.hide && !a.ufo && !a.ufoL && !a.seat && !Life.inHouse(f, a.x, a.z)) { const d = Math.hypot(a.x - x, a.z - z); if (d < bd && sky(a)) { bd = d; best = { k: 'nb', c: a }; } }
    if (!best) for (const c of Fauna.list) if (!c.own && !c.aq && !c.lg && !c.in && !c.ufo && !c.frozen && (c.mv === 'walk' || c.mv === 'hop') && c.ht > 2) { const d = Math.hypot(c.x - x, c.z - z); if (d < bd && sky(c)) { bd = d; best = { k: 'fa', c }; } }
    if (best) return this.take(s, best);
    // 2. nobody is out: the lights lure somebody out of the door
    const H = k => hash2(s.v.hs + i, Math.imul(s.v.nid, 977), 4400 + k);
    const P = Folk.P;
    if (P && P.s && Math.hypot(x - P.s.x, z - P.s.z) < P.s.R + 60) {
      const pop = Folk.pop(P, P.s), D = Folk.dayN(), h = Life.h, cand = [];
      for (const ag of pop) { if (ag.role === 'k' || Folk.act.has(ag.i)) continue; const pl = ag.hh.pl, d = Math.hypot(pl.x - x, pl.z - z); if (d < R && Folk.state(P, ag, D, h) === null) cand.push([d, ag]); }
      cand.sort((a, b) => a[0] - b[0]); if (cand.length > 6) cand.length = 6;
      if (cand.length) { const ag = cand[Math.floor(H(1) * cand.length)][1], c = Folk.body(ag, ag.hh.pl.x, ag.hh.pl.z, D); if (c) { c.ufo = 1; c.y = P.s.y; Folk.act.set(ag.i, c); const sp = this.spot(P, ag.hh.pl, x, z); return this.take(s, { k: 'folk', c, lure: { sp, r: undefined, d: 0, from: { x: ag.hh.pl.x, z: ag.hh.pl.z } } }); } }
    }
    // a neighbour of the nearest lots (one lot is wider than the stop: the saucer follows whoever comes out)
    const fams = []; for (const f of Life.fams.values()) if (f.ready && Math.abs(f.door.x - x) < R + 200 && Math.abs(f.door.z - z) < R + 60) fams.push(f);
    fams.sort((a, b) => Math.abs(a.door.x - x) - Math.abs(b.door.x - x) || a.i - b.i);
    const f0 = Math.floor(H(2) * Math.min(2, fams.length));
    for (let k = 0; k < fams.length; k++) {
      const f = fams[(k + f0) % fams.length], m = f.mem.filter(a => a.role !== 'k' && !a.ufo && !a.ufoL && !a.re && !Life.asleep(a)); if (!m.length) continue;
      const a = m[Math.floor(H(3) * m.length)];
      let c = null, cd = 1e9; for (let t = 0; t < 10; t++) { const q = Life.freeCell(f, f.gx + 3, 2, f.gx + f.gw - 3, f.gz + f.gd - 3, a.rng, false), d = q ? Math.hypot(q[0] - x, q[1] - z) : 1e9; if (d < cd && this.sky(q[0], a.y, q[1], ty)) { c = q; cd = d; } }   // the open spot of the yard nearest to the lights
      if (!c) continue;
      const s0 = a.steps[0]; if (s0 && s0.on) { if (s0.t === 'do') Life.end(a, s0); s0.on = false; s0.sub = null; }
      const look = '👀 ' + tr('смотрит на странные огни в небе', 'is looking at strange lights in the sky');
      a.steps.unshift({ t: 'go', L: f, x: c[0], z: c[1], say: look, ex: 1, ufo: 1 }, { t: 'wait', s: 40, say: look, ex: 1, ufo: 2 }); a.cur = null; a.pause = 0; a.ufoL = 1;
      return this.take(s, { k: 'nb', c: a, lure: { nb: 1 } });
    }
  },
  // a spot in front of a town door, towards the saucer, where a resident can stand under the open sky
  spot(P, pl, x, z) {
    const d = Math.hypot(x - pl.x, z - pl.z) || 1, ux = (x - pl.x) / d, uz = (z - pl.z) / d;
    for (const k of [10, 14, 18, 7, 24, 30]) { const X = pl.x + ux * Math.min(k, d), Z = pl.z + uz * Math.min(k, d); if (Folk.open(P, X, Z) && this.sky(X, P.s.y, Z, P.s.y + 200)) return { x: X, z: Z }; }
    return { x: pl.x + ux * 6, z: pl.z + uz * 6 };
  },
  // the player is in the light of the beam (and nothing is over the head)
  inBeam(s, p) {
    const W = Walk; if (W.ride || Sit.on || Plane.go || Law.frozen() || Taxi.busy() || Net.role === 'guest') return false;
    const dy = s.y - p.y; if (dy < 6 || dy > 160) return false;
    return Math.hypot(p.x - s.x, p.z - s.z) < UFO.BR + (dy - 4) * UFO.BK - .8 && this.sky(p.x, p.y + PH, p.z, s.y - 1);
  },
  take(s, V) { s.nab = (s.nab || 0) + 1; s.ab = Object.assign({ ph: V.lure ? 'lure' : 'aim', t: 0, D: null }, V); },
  // still the same body? (a town left behind, a family dropped, an animal gone)
  ok(V) {
    const c = V.c;
    return V.k === 'me' ? true : V.k === 'folk' ? Folk.act.get(c.ag.i) === c : V.k === 'nb' ? Life.fams.get(c.fam.i) === c.fam : Fauna.list.indexOf(c) >= 0;
  },
  grab(V) {
    const c = V.c;
    if (V.k === 'me') { this.me = V; toast('🛸 ' + tr('Тебя затягивает в летающую тарелку!', 'You are being pulled into a flying saucer!'), 3000); return; }
    if (V.k === 'nb') { const s0 = c.steps[0]; if (s0 && s0.on) { if (s0.t === 'do') Life.end(c, s0); s0.on = false; s0.sub = null; } c.steps = c.steps.filter(q => !q.ufo); c.cur = null; Life.drop(c); c.ufoL = 0; c.tilt = 0; c.jy = 0; c.jump = 0; }
    if (V.k === 'folk') { c.re = null; c.ev = null; c.on = null; }
    if (V.k === 'fa') { c.in0 = c.in; c.go = false; }
    c.ufo = 1; c.gait = 0; if (c.inst.hip) { c.inst.arms = 5; c.inst.legs = 0; } c.say = '🛸 ' + tr('в летающей тарелке', 'is aboard a flying saucer');
  },
  put(V, x, y, z, hide) {
    if (V.k === 'me') { const p = Walk.p; p.x = x; p.y = y; p.z = z; p.vy = 0; p.ground = false; return; }
    const c = V.c; c.x = x; c.y = y; c.z = z; if (V.k === 'fa') c.in = !!hide; else c.hide = !!hide;
  },
  // put down at the spot: back into its own life from there
  release(V) {
    const c = V.c, dazed = '😵 ' + tr('озирается: где это я?', 'is looking around: where am I?');
    if (V.k === 'me') { this.me = null; this.meT = 25; Walk.p.vy = 0; toast('🛸 ' + tr('Инопланетяне высадили тебя неподалёку', 'The aliens have dropped you off nearby'), 3200); return; }
    if (V.k === 'fa') { c.ufo = 0; c.in = false; if (!c.home) { c.hx = c.x; c.hy = c.y; c.hz = c.z; } c.go = false; c.wait = 2 + 3 * Sim.rnd(this.w ? this.w.seed | 0 : 1, c.nid || 1, this._rn = (this._rn | 0) + 1, 5); c.tx = c.x; c.ty = c.y; c.tz = c.z; c.stuck = 0; return; }
    c.hide = false; c.inst.arms = 0; c.inst.legs = 0; c.say = dazed;
    if (V.k === 'nb') {
      const f = c.fam; c.ufo = 0;
      c.steps.unshift({ t: 'wait', s: 3, say: dazed, ex: 1 }, { t: 'go', L: f, x: f.entry[0], z: f.entry[1], say: '🏠 ' + tr('идёт домой после встречи с инопланетянами', 'is walking home after meeting the aliens'), ex: 1 }); c.cur = null; c.pause = 0;
      return;
    }
    // a townsman walks home along the ways of the town (Folk.route); whatever the day has for them now takes over on the way
    c.ufo = 2; this.walk.push({ c, P: Folk.P, r: undefined, d: 0, wait: 3, from: { x: c.x, z: c.z } });
  },
  // townsfolk on their way home after a ride (or after the saucer left without them)
  walkers(dt) {
    for (let i = this.walk.length - 1; i >= 0; i--) {
      const W = this.walk[i], c = W.c, ag = c.ag, P = W.P;
      if (Folk.P !== P || Folk.act.get(ag.i) !== c) { this.walk.splice(i, 1); continue; }
      if (!Sim.live(c.x, c.z)) continue;
      const st = Folk.state(P, ag, Folk.D, Life.h - (ag.lag || 0));
      if (st) { c.ufo = 0; c.ev = { x: c.x, z: c.z }; this.walk.splice(i, 1); continue; }   // the day wants them somewhere: Evt.body walks them there
      if (W.wait > 0) { W.wait -= dt; c.gait *= .8; continue; }
      if (W.r === undefined) { W.r = Folk.route(P, W.from, ag.hh.pl); if (W.r === undefined) continue; c.say = '🏠 ' + tr('идёт домой после встречи с инопланетянами', 'is walking home after meeting the aliens'); }
      const o = this._o; W.d += 5.2 * dt; Folk.along(W.r, W.d, o, 0, 0); c.x = o.x; c.z = o.z; c.yaw = _turn(c.yaw, o.yaw, dt * 8); c.gait += (1 - c.gait) * Math.min(1, dt * 9);
      const g = Ground.at(c.x, c.z, c.y); if (g != null) c.y += (g - c.y) * Math.min(1, dt * 12);
      if (W.d >= W.r.len) { Folk.act.delete(ag.i); this.walk.splice(i, 1); }   // home: indoors for the night
    }
  },
  // the drop: a random spot nearby, on dry land under the open sky (in a town: where people walk, inside the town)
  drop(s, V) {
    const T = this.w.T, q = T.q, H = k => hash2(s.v.hs + (s.nab || 0) * 13, Math.imul(s.v.nid, 977), 4600 + k), P = V.k === 'folk' ? V.c && Folk.P : null; T.q = 0;
    let best = null;
    for (let t = 0; t < 12 && !best; t++) {
      const a = H(t) * TAU, r = 50 + 100 * H(20 + t), nb = V.k === 'nb', x = s.x + (nb ? (H(t) < .5 ? -1 : 1) * r : Math.cos(a) * r), z = nb ? (H(40 + t) < .5 ? TOWN_SW - 1 : ROAD.fw + 1) : s.z + Math.sin(a) * r;   // a neighbour: on a sidewalk up or down the street, so the way home is the street
      if (P && (x < P.ox + 8 || z < P.oz + 8 || x > P.ox + P.S - 8 || z > P.oz + P.S - 8 || !Folk.open(P, x, z))) continue;
      if (T.at(x, z) < T.wl + .5) continue;
      if (!Fauna.loaded(x, z)) { best = { x, z, y: P ? P.s.y : T.at(x, z) }; break; }   // not built yet: the landscape (or the town's level) will do
      const y = this.top(x, z, Math.max(T.at(x, z), T.wl) + 120); if (Math.abs(y - T.at(x, z)) > 4 && !P && !nb) continue;   // a roof or a crown: not there
      if (!this.sky(x, y, z, y + 100)) continue;
      best = { x, z, y };
    }
    T.q = q;
    return best || { x: s.x, z: s.z, y: s.gy };
  },
  // the abduction: lure → aim → beam → lift → carry → down → out
  abStep(s, dt, p) {
    const ab = s.ab, V = ab, c = V.c; ab.t += dt;
    if (V.k !== 'me' && !this.ok(V)) { if (V.k === 'nb') c.ufoL = 0; s.ab = null; return 0; }
    const ht = V.k === 'me' ? PH : c.ht || 8, me = V.k === 'me', pos = me ? Walk.p : c, next = ph => { ab.ph = ph; ab.t = 0; };
    switch (ab.ph) {
      case 'lure': {   // somebody comes out to look; the saucer waits over the spot
        const L = ab.lure;
        if (L.nb) { const s0 = c.steps[0]; if (s0 && s0.ufo === 2 && s0.on) { c.yaw = _turn(c.yaw, Math.atan2(s.x - c.x, s.z - c.z), dt * 6); this.fly(s, c.x, this.hov(c.x, c.z), c.z, 14, dt); if (ab.t > 2) next('aim'); } else this.fly(s, c.x, s.hy, c.z, 8, dt); }
        else {
          if (L.r === undefined) { L.r = Folk.route(Folk.P, L.from, L.sp); if (L.r === undefined) break; c.say = '👀 ' + tr('смотрит на странные огни в небе', 'is looking at strange lights in the sky'); }
          const o = this._o; L.d += 3.4 * dt; Folk.along(L.r, L.d, o, 0, 0); c.x = o.x; c.z = o.z; const done = L.d >= L.r.len;
          c.yaw = _turn(c.yaw, done ? Math.atan2(s.x - c.x, s.z - c.z) : o.yaw, dt * 8); c.gait += ((done ? 0 : 1) - c.gait) * Math.min(1, dt * 9);
          this.fly(s, L.sp.x, this.hov(L.sp.x, L.sp.z), L.sp.z, 12, dt); if (done && L.d > L.r.len + 6) next('aim');
        }
        if (ab.t > 40) { this.cancel(s); return 0; }
        return .35;   // a faint light: something is up there
      }
      case 'aim': {   // over the victim
        const d = this.fly(s, pos.x, this.hov(pos.x, pos.z), pos.z, 16, dt);
        if (d < 1.5 || ab.t > 7) { this.grab(V); ab.y0 = pos.y; ab.x0 = pos.x; ab.z0 = pos.z; next('beam'); Sfx.animal('ufo', [s.x, s.y, s.z]); Evt.emit({ k: 'ufo', x: s.x, z: s.z, src: s, ph: tr('Алло, полиция? Летающая тарелка похищает людей!', 'Hello, police? A flying saucer is abducting people!') }); }
        return 1;
      }
      case 'beam': this.put(V, ab.x0, ab.y0, ab.z0); if (!me) c.yaw = _turn(c.yaw, Math.atan2(s.x - c.x, s.z - c.z), dt * 6); if (ab.t > 1.3) next('lift'); return 1;
      case 'lift': {
        const k = sstep(0, 1, ab.t / 4.8), y1 = me ? s.y - 14 : s.y - ht * .55;
        this.put(V, lerp(ab.x0, s.x, k), lerp(ab.y0, y1, k), lerp(ab.z0, s.z, k)); if (!me) c.yaw += dt * (.6 + 2 * k);
        if (ab.t > 4.8) {
          if (!me) this.put(V, s.x, y1, s.z, 1);
          if (!me && Math.hypot(s.x - p.x, s.z - p.z) < 300) { const nm = V.k === 'fa' ? c.it.name : c.name; if (nm) toast('🛸 ' + tr('Инопланетяне похитили: {0}', 'Aliens have abducted {0}', nm), 3000); }
          ab.D = this.drop(s, V); next('carry');
        }
        return 1;
      }
      case 'carry': {   // to the spot; the player hangs in the light under the disc and sees the roofs go by
        const D = ab.D, d = this.fly(s, D.x, Math.max(D.y + UFO.ALT, this.hov(s.x, s.z)), D.z, 26, dt);
        if (me) this.put(V, s.x, s.y - 14, s.z); else this.put(V, s.x, s.y - ht * .55, s.z, 1);
        if (d < 1 || ab.t > 12) { ab.y1 = this.top(D.x, D.z, D.y + 40); next('down'); Sfx.animal('ufo', [s.x, s.y, s.z]); }
        return me ? 1 : ab.t < .8 ? 1 - ab.t / .8 : 0;
      }
      case 'down': {
        const k = sstep(0, 1, ab.t / 4), y0 = me ? s.y - 14 : s.y - ht * .55;
        this.fly(s, ab.D.x, s.y, ab.D.z, 6, dt); this.put(V, s.x, lerp(y0, ab.y1, k), s.z, 0); if (!me) c.yaw += dt * (2.2 - 1.8 * k);
        if (ab.t > 4) { next('out'); this.release(V); if (!me && Math.hypot(s.x - p.x, s.z - p.z) < 300) { const nm = V.k === 'fa' ? c.it.name : c.name; if (nm) toast('🛸 ' + tr('Летающая тарелка высадила: {0}', 'The flying saucer has dropped off {0}', nm), 2600); } }
        return 1;
      }
      case 'out': if (ab.t > 1.6) s.ab = null; return 0;
    }
    return 0;
  },
  // the lure came to nothing: the one who came out goes back in
  cancel(s) {
    const ab = s.ab; s.ab = null; if (!ab) return; const c = ab.c;
    if (ab.k === 'nb') { c.steps = c.steps.filter(q => !q.ufo); c.cur = null; c.ufoL = 0; }
    else if (ab.k === 'folk' && ab.lure && this.ok(ab)) { c.ufo = 2; this.walk.push({ c, P: Folk.P, r: undefined, d: 0, wait: 1, from: { x: c.x, z: c.z } }); }
  },
  // the night is over, the switch went off, the saucer is gone: whoever it holds is put down at once
  abort(s) {
    const ab = s.ab; if (!ab) return;
    if (ab.ph === 'lure' || ab.ph === 'aim') { this.cancel(s); return; }
    s.ab = null; if (ab.ph === 'out') return;
    if (ab.k !== 'me' && !this.ok(ab)) return;
    const D = ab.D || { x: ab.x0, z: ab.z0, y: ab.y0 }, y = ab.D ? this.top(D.x, D.z, D.y + 40) : ab.y0; this.put(ab, D.x, y, D.z, 0); this.release(ab);
  },
  // townsfolk and neighbours who see a saucer low over the roofs (79_evt.js decides what each of them does)
  folk(s) {
    const P = Folk.P, x = s.x, z = s.z, town = P && P.s && Math.hypot(x - P.s.x, z - P.s.z) < P.s.R * .9;
    if (town || Town.ppl.some(q => q.fam && Math.hypot(q.x - x, q.z - z) < 80)) Evt.emit({ k: 'ufo', x, z, src: s, ph: tr('Алло, полиция? Летающая тарелка похищает людей!', 'Hello, police? A flying saucer is abducting people!') });
  },
  // ---- drawing ----
  // the saucer at the size of the world's own cells (a voxel of the model is a cell of the world: 8 m across); pass 1 — the glass of the dome
  draw(cam, pass = 0) {
    if (!this.live.size) return;
    const t0 = Anim.t, e = cam.eye;
    for (const s of this.live.values()) {
      if (s.new) continue; if (s.ht == null) { s.rad = 22; s.ht = 18; }   // (the box it is culled by, below)
      const sh = Vis.see(s, Math.hypot(s.x - e[0], s.z - e[2]), cam, cam.far); if (!sh || !cam.boxVisible(s.x - 22, s.y - 2, s.z - 22, s.x + 22, s.y + 18, s.z + 22)) continue;
      const I = s.inst, M = I.M, sz = I.it.model.size, hx = sz[0] / 2, hz = sz[2] / 2;
      const tl = Hover.tilt(s), ax = clamp(tl[0], -.3, .3) + .025 * Math.sin(s.at * 1.3), az = clamp(tl[1], -.3, .3) + .025 * Math.cos(s.at * 1.1);   // leaning into its thrust
      const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(az), sb = Math.sin(az);
      const R = (x, y, z, o) => { const y1 = y * ca - z * sa, z1 = y * sa + z * ca; M[o] = x * cb - y1 * sb; M[o + 1] = x * sb + y1 * cb; M[o + 2] = z1; };   // tilt: around x, then around z
      R(cy, 0, -sy, 0); R(0, 1, 0, 4); R(sy, 0, cy, 8); M[3] = M[7] = M[11] = 0; M[15] = 1;
      M[12] = s.x - (M[0] * hx + M[8] * hz); M[13] = s.y - (M[1] * hx + M[9] * hz); M[14] = s.z - (M[2] * hx + M[10] * hz);
      Anim.t = s.at; I.gait = 1; if (!pass) Shade.rec(I); if (sh < 1) Vis.put(sh, pass); drawInst(I, pass); if (sh < 1) Vis.put(1);
    }
    Anim.t = t0;
  },
  // the beam: a cone of light in whole cells (a stack of slabs that widen by steps), added to whatever is behind it, with bands of light
  // running up it while it sucks somebody in (down while it puts them down); drawn after the glass
  beam(cam) {
    let any = false; for (const s of this.live.values()) if (s.bm > .02) any = true; if (!any) return;
    if (!this.vb) { this.va = gl.createVertexArray(); gl.bindVertexArray(this.va); this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, 4 * 3 * 4096, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); }
    const v = this.vf || (this.vf = new Float32Array(3 * 4096)), N = 12;
    gl.useProgram(PFLAT.p); const u = PFLAT.u; gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3f(u.uOff, 0, 0, 0); gl.uniform3f(u.uSize, 1, 1, 1); gl.bindVertexArray(this.va); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    gl.disable(gl.CULL_FACE); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    const P = (n, x, y, z) => { v[n * 3] = x; v[n * 3 + 1] = y; v[n * 3 + 2] = z; };
    const ring = (n, x, z, ya, yb, r) => { for (let i = 0; i < N; i++) { const a0 = i / N * TAU, a1 = (i + 1) / N * TAU, x0 = x + Math.cos(a0) * r, z0 = z + Math.sin(a0) * r, x1 = x + Math.cos(a1) * r, z1 = z + Math.sin(a1) * r; P(n, x0, ya, z0); P(n + 1, x1, ya, z1); P(n + 2, x1, yb, z1); P(n + 3, x0, ya, z0); P(n + 4, x1, yb, z1); P(n + 5, x0, yb, z0); n += 6; } return n; };
    for (const s of this.live.values()) {
      if (s.bm <= .02 || Math.hypot(s.x - cam.eye[0], s.z - cam.eye[2]) > cam.far) continue;
      const y0 = s.y + .2, y1 = s.gy, H = y0 - y1; if (H < 2) continue;
      const K = clamp(Math.ceil(H / 7), 2, 24), h = H / K, ab = s.ab, dn = ab && ab.ph === 'down';
      for (const [kr, al] of [[1, .07], [.5, .06]]) {   // the shell and the bright core
        let n = 0; for (let j = 0; j < K; j++) { const ya = y0 - j * h, yb = ya - h, r = Math.max(1, Math.round((UFO.BR + (y0 - (ya + yb) / 2) * UFO.BK) * kr)); n = ring(n, s.x, s.z, ya, yb, r); }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, v, 0, n * 3); gl.uniform4f(u.uColor, .62, 1, .88, al * s.bm); gl.drawArrays(gl.TRIANGLES, 0, n);
      }
      // bands of light running along it
      let n = 0; const sp = ab && (ab.ph === 'lift' || dn) ? 22 : 7;
      for (let j = 0; j < 3; j++) { const f = ((s.at * sp / H + j / 3) % 1), y = dn ? y0 - f * H : y1 + f * H, r = Math.round(UFO.BR + (y0 - y) * UFO.BK) + .3; n = ring(n, s.x, s.z, y + .5, y - .5, r); }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, v, 0, n * 3); gl.uniform4f(u.uColor, .75, 1, .92, .22 * s.bm); gl.drawArrays(gl.TRIANGLES, 0, n);
    }
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(null); gl.useProgram(PM.p);
  },
  // for pictures and tests: a visit right here, starting now (Ufo.call(x, z)); its stops ring the point
  call(x, z) {
    const n = this.night(); if (!n) return null;
    const st = [{ x, z }, { x: x + 60, z: z + 20 }, { x: x - 30, z: z + 60 }], hv = [40, 34, 34], mv = st.slice(1).map((p, i) => Math.max(4, Math.hypot(p.x - st[i].x, p.z - st[i].z) / UFO.V));
    const v = { id: 'call:' + Math.floor(x) + ':' + Math.floor(z) + ':' + this.calls.length, st, hv, mv, L: UFO.IN + 108 + mv[0] + mv[1] + UFO.OUT, T0: Life.T, ix: .8, iz: .6, ox: -.6, oz: .8, ph: 0, hs: Math.floor(hash2(x, z, 9) * 1e6), nid: n.nid };
    this.calls.push(v); this.wake(v, 1); return this.live.get(v.id) || null;
  },
};

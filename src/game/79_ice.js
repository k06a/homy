// ---------- lake ice: it holds what it can and gives way under what it cannot ----------
// The water of a snowy land is frozen over (Land.gen: one cell of ice on top of the water, B.ice). How much that ice holds is a
// function of the place and of the world clock, nothing random and nothing stored:
//   · the season: the air of the year swings around a cold mean (ICE.Tm ± ICE.A); a world starts early in the winter. Ice grows by
//     Stefan's law, h = a·√(degree-days of frost since the freeze-up), worked out in closed form for that swing, and thaws by the
//     degree-days above zero after it; the rotten ice of a thaw (ICE.min) still holds a person, not a car;
//   · the place: springs under the ice (weak spots of a noise field), the current of a river (narrow water) and the salt of the sea
//     make it thinner; snow on it a little thicker or thinner here and there;
//   · the weather and the hour: warm ice is weaker than cold ice (the air now, with the sun of the day and the clouds of Wx over it),
//     and a thaw leaves it rotten.
// What breaks it is the load (Gold's formula): P = ICE.K·q·h², kg for h in cm, q the quality from the temperature. The load is the
// mass of the vehicle class (73_vcls.js: a monster truck of five tonnes, a bus of twelve) or of a person on foot, from the one shared
// physics of every vehicle (Drive.phys, Drive.horse) and from the walk. Under a share r of what it holds the ice first cracks:
// radial cracks run out from under the load, a ring crack follows, and the plate inside the ring drops (the way a sheet of ice
// really fails). Under more than it holds that takes about a second, a little under it the ice creeps and gives way after tens of
// seconds of standing, under half of it nothing happens. Driving on fast spreads the load over fresh ice: a fast car may outrun
// the cracks, a slow one goes through.
// The cracks and the hole are blocks (cracked ice, then the water under it), so they are saved with the world and sent to the other
// players like any edit; whatever happens around a hole (the splash, the shards, the sound) follows from those blocks changing (on),
// so every player sees the same. The vehicle itself just falls into the water through the same physics as off any edge.
// A hole freezes over again by the same law from the moment it opened (young dark ice, thin and weak at first), and a crack heals
// in a few hours of frost. The holes and cracks are the only state (Ent kind 'ice'): the owner of the world freezes them.
const ICE = {
  Y: 48, s0: .74,              // game days in a year of the seasons; the point of the year a new world starts at (0 the coldest day): a few weeks after the freeze-up
  Tm: -10, A: 13, D: 4,         // °C: the mean air of a snowy land, the swing of the seasons, the swing of a clear day and night
  RY: 365,                      // the year stands for real days: the ice grows by real degree-days
  a: 1.7, a0: 2.1, melt: .75,   // Stefan: cm per √(°C·day) under snow and on a bare hole; cm the thaw takes per °C·day above zero
  min: 12, max: 110,            // cm: the rotten ice of a thaw (it holds a person), the most a winter grows
  K: 9,                         // kg per cm² of thickness squared that break it (Gold: P = K·q·h²)
  heal: 2, skin: 2, join: 30,   // game hours of frost that freeze a crack; cm of young ice that close a hole; cm of young ice that pass for the ice around
  man: 80,                      // kg: a person
  cr: 40,                       // cells of cracks drawn at most in a frame
};
const Ice = {
  w: null, f: null, B: null, hold: 0, holes: new Map(), site: new Map(), fx: [], nc: 0, t: 0, tipT: -1e9, sndT: 0, me: null,
  // a new world of the walk: the ids of its ice (flags per block id: 1 ice, 2 cracked, 3 young) and no holes yet (Ent loads them)
  reset(w) {
    this.holes.clear(); this.site.clear(); this.fx.length = 0; this.nc = 0; this.me = null; this.w = null; this.f = null;
    if (!w || !w.inf || !w.B || !w.B.ice) return;
    this.w = w; const B = this.B = { ice: w.B.ice, crack: w.bid(MAT.marble, '#6d8a9c'), young: w.bid(MAT.marble, '#3f6d8a') };
    const f = this.f = new Uint8Array(65536); f[B.ice] = 1; f[B.crack] = 2; f[B.young] = 3; w._icf = f;
  },
  key(x, y, z) { return (y * 65536 + z + 32768) * 65536 + x + 32768; },
  water(w, id) { return !!id && w.transp[id] === 2; },
  // ---- the season ----
  ph(d) { let p = (((d / ICE.Y + ICE.s0) % 1) + 1) % 1 * TAU; if (p > Math.PI) p -= TAU; return p; },   // the phase of the year, 0 the coldest day
  season(d) { return ICE.Tm - ICE.A * Math.cos(this.ph(d)); },   // °C of the season on day d
  // cm of ice the season has grown on open lake ice by day d: frost degree-days since the freeze-up (closed form for the swing),
  // then the thaw after it
  grown(d) {
    const p = this.ph(d), k = ICE.RY / TAU, A = ICE.A, T = ICE.Tm, f = Math.acos(clamp(T / A, -1, 1)), sf = Math.sin(f);
    if (Math.abs(p) < f) return clamp(ICE.a * Math.sqrt(Math.max(0, k * (A * (Math.sin(p) + sf) - T * (p + f)))), ICE.min, ICE.max);
    const top = Math.min(ICE.max, ICE.a * Math.sqrt(k * (2 * A * sf - 2 * T * f))), dp = p > 0 ? p - f : p + TAU - f;
    return clamp(top - ICE.melt * k * (T * dp - A * (Math.sin(f + dp) - sf)), ICE.min, ICE.max);
  },
  // °C of the air at (x, z) now: the season, the hour (warmest at 14, coldest at 5) and the clouds (a cloudy day is cooler, a cloudy night warmer)
  air(x, z) { const cl = typeof Wx !== 'undefined' ? Wx.at(x, z, 0) : 0; return this.season(Life.T / 24) + ICE.D * (1 - .7 * cl) * Math.cos((Life.h - 14) / 24 * TAU); },
  // ---- the place ----
  // the share of the season's ice this spot of a lake has: springs, the current of a river, the salt of the sea, the snow on top
  spot(w, x, y, z) {
    const k = this.key(x >> 1, y, z >> 1); let s = this.site.get(k); if (s != null) return s;
    const sd = w.seed | 0, n = vnoise(x / 21, z / 21, sd + 6113); s = (1 - .65 * sstep(.7, .84, n)) * (.88 + .24 * vnoise(x / 57, z / 57, sd + 6127));
    const b = w.get(x, y - 1, z); if (w.B.sea && w.B.sea.includes(b)) s *= .8;
    let nx = 0, nz = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let i = 1; for (; i < 12; i++) { const id = w.get(x + dx * i, y, z + dz * i); if (!this.f[id] && !this.water(w, id)) break; } if (dx) nx += i; else nz += i; }
    if (Math.min(nx, nz) < 16) s *= .55;   // narrow water: a river, its current keeps the ice thin
    if (this.site.size > 8192) this.site.clear(); this.site.set(k, s); return s;
  },
  // cm of ice in the cell (x, y, z) of the lake now (0: open water or no lake ice)
  thick(w, x, y, z) {
    const id = w.get(x, y, z), f = this.f[id]; if (!f || !this.water(w, w.get(x, y - 1, z))) return 0;
    let h = this.grown(Life.T / 24) * this.spot(w, x, y, z);
    if (f === 3) { const e = this.holes.get(this.key(x, y, z)); h = Math.min(h, e ? this.young(e) : 4); }
    return f === 2 ? h * .6 : h;
  },
  // young ice in a hole that opened at e.t: the same law from that moment, on bare ice (frost of the season now)
  young(e) { return ICE.a0 * Math.sqrt(Math.max(0, -this.season(Life.T / 24)) * Math.max(0, Life.T - e.t) / 24); },
  // kg the ice of (x, y, z) holds now: Gold's formula, weaker when warm, rotten in a thaw, soaked in rain
  cap(w, x, y, z) {
    const h = this.thick(w, x, y, z); if (!h) return 0;
    const T = this.air(x, z); let q = clamp(.6 + .04 * -T, .6, 1); if (this.season(Life.T / 24) > 0) q *= .55; if (T > -1 && typeof Wx !== 'undefined' && Wx.at(x, z, 1) > .3) q *= .85;
    return ICE.K * q * h * h;
  },
  // seconds a load of r times what the ice holds takes to break it (under .55: never)
  life(r) { return r < .55 ? Infinity : 1.2 / (r * r) + 40 * Math.pow(Math.max(0, (1 - r) / .45), 1.5); },
  // ---- loads ----
  // a vehicle on the ice (called by the shared physics for every vehicle that is stepped: the player's, every driver's near the player)
  load(c, dt) {
    const w = Walk.w; if (w !== this.w || !this.f || c.ghost || Net.ro || this.hold) return;   // hold: the damage stands still (for pictures)
    const Y = Math.round(c.y) - 1, X = Math.floor(c.x), Z = Math.floor(c.z); if (!this.f[w.get(X, Y, Z)]) { c.ice = null; return; }
    const u = c.units[0], hl = (u.len || 4) / 2, hw = (u.wid || 2) / 2, m = Vcls.get(c).m * 1000 + (Walk.ride && Walk.ride.car === c ? ICE.man : 0);
    this.step(c, c, X, Y, Z, m, hl, hw, c.yaw, dt, Walk.ride && Walk.ride.car === c);
  },
  // the player on foot
  foot(p, dt) {
    const w = Walk.w; if (w !== this.w || !this.f || Net.ro || this.hold) return;
    const X = Math.floor(p.x), Y = Math.round(p.y) - 1, Z = Math.floor(p.z); if (!this.f[w.get(X, Y, Z)]) { this.me = null; return; }
    const s = this.me || (this.me = { x: p.x, z: p.z, units: null });
    this.step(s, p, X, Y, Z, ICE.man, .6, .6, p.yaw, dt, true);
  },
  // the ice under a load: s keeps the damage (s.ice: D 0…1, the spot it is at, its crack pattern), o is what stands there
  step(s, o, X, Y, Z, m, hl, hw, yaw, dt, me) {
    const w = this.w; let S = s.ice;
    if (!S) { S = s.ice = { x: o.x, z: o.z, y: Y, D: 0, k: 0, P: null, hl, hw };
      if (me && now() - this.tipT > 45000) { this.tipT = now(); const cp = this.cap(w, X, Y, Z); toast(tr('🧊 Лёд около {0} см, выдержит примерно {1} т', '🧊 Ice about {0} cm thick: it holds about {1} t', Math.round(this.thick(w, X, Y, Z)), (cp / 1000).toFixed(1)), 3200); } }
    const mv = Math.hypot(o.x - S.x, o.z - S.z);
    if (mv > .3) { S.D = Math.max(0, S.D - mv / (hl * 2 + 2)); S.x = o.x; S.z = o.z; }   // fresh ice under a moving load: the damage stays behind
    if (S.P && Math.hypot(S.x - S.cx, S.z - S.cz) > 2.5) S.P = null;   // a new pattern of cracks where it is now
    const cp = this.cap(w, X, Y, Z), r = cp > 0 ? m / cp : 9, L = this.life(r); S.r = r;
    S.D = L === Infinity ? Math.max(0, S.D - dt * .3) : S.D + dt / L;
    if (S.D > .04) this.crack(S, Y, yaw);
    if (S.D >= 1) { s.ice = null; this.brk(s, o, S, Y, hl, hw, yaw, me); }
  },
  // the cracks of a spot: rays out from under the load, then the ring; each cell appears when the damage reaches its moment
  pattern(S, Y, yaw) {
    const cx = Math.floor(S.x), cz = Math.floor(S.z), sd = hash2(cx, cz, 977) * 1e4 | 0, R = S.hl + 5, Rr = S.hl + 2.5, P = [], seen = new Set();
    const add = (x, z, t) => { const k = (x & 65535) * 65536 + (z & 65535); if (seen.has(k)) return; seen.add(k); P.push(x, z, t); };
    const n = 5 + (hash2(cx, cz, 978) * 3 | 0);
    for (let i = 0; i < n; i++) { const a0 = (i + .7 * hash2(i, sd, 979)) / n * TAU + yaw, L = R * (.7 + .45 * hash2(i, sd, 980));
      for (let r = 1; r < L; r += .6) { const a = a0 + (vnoise(r / 3.5, i * 7.3, sd) - .5) * .9; add(Math.floor(S.x + Math.sin(a) * r), Math.floor(S.z + Math.cos(a) * r), .75 * r / R); } }
    const na = Math.ceil(TAU * Rr * 1.6), a1 = hash2(sd, 3, 981) * TAU;
    for (let j = 0; j < na; j++) { const a = a1 + j / na * TAU, rr = Rr + (vnoise(j / 5, 1.5, sd) - .5) * 1.4; add(Math.floor(S.x + Math.sin(a) * rr), Math.floor(S.z + Math.cos(a) * rr), .75 + .25 * j / na); }
    const o = []; for (let i = 0; i < P.length; i += 3) o.push(i); o.sort((a, b) => P[a + 2] - P[b + 2]);
    S.P = o.map(i => [P[i], P[i + 1], P[i + 2]]); S.k = 0; S.cx = S.x; S.cz = S.z; S.y = Y;
  },
  crack(S, Y, yaw) {
    if (!S.P) this.pattern(S, Y, yaw);
    const w = this.w, P = S.P; let n = 0;
    while (S.k < P.length && P[S.k][2] <= S.D && n < ICE.cr) { const [x, z] = P[S.k++]; if (this.f[w.get(x, S.y, z)] === 1 && this.water(w, w.get(x, S.y - 1, z))) { w.set(x, S.y, z, this.B.crack); n++; } }
  },
  // the plate inside the ring drops: under the load (the outline of every unit and a margin) all of it, between that and the ring
  // half of it, the other half stays as floes of cracked ice
  brk(s, o, S, Y, hl, hw, yaw, me) {
    const w = this.w, Rr = hl + 2.5, units = s.units && s.units.length ? s.units : [{ x: o.x, z: o.z, yaw, len: hl * 2, wid: hw * 2 }], cx = Math.floor(S.x), cz = Math.floor(S.z), R = Math.ceil(Rr + 2);
    const inU = (x, z) => units.some(u => { const sn = Math.sin(u.yaw), cs = Math.cos(u.yaw), dx = x + .5 - u.x, dz = z + .5 - u.z, a = (dx * sn + dz * cs) / ((u.len || 2) / 2 + 1.6), b = (dx * cs - dz * sn) / ((u.wid || 2) / 2 + 1.6); return Math.abs(a) <= 1 && Math.abs(b) <= 1; });   // the outline of the body and a margin: it goes down nose first without catching an edge
    for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) {
      const id = w.get(x, Y, z); if (!this.f[id]) continue; const bw = w.get(x, Y - 1, z); if (!this.water(w, bw)) continue;
      const d = Math.hypot(x + .5 - S.x, z + .5 - S.z), edge = Rr + (vnoise(x / 2.3, z / 2.3, cx * 31 + cz) - .5) * 1.6;
      if (inU(x, z)) w.set(x, Y, z, bw);
      else if (d <= edge) w.set(x, Y, z, hash2(x, z, 983) < .55 ? bw : this.B.crack);
    }
    if (s.units) { s.vy = Math.min(s.vy || 0, -1.5); s.v *= .35; }
    if (me) toast(s.units ? tr('🧊 Лёд проломился! Машина тонет', '🧊 The ice gave way! The vehicle is sinking') : tr('🧊 Лёд проломился!', '🧊 The ice gave way!'), 3000);
  },
  // ---- what changes on the ice, wherever the change comes from (this device, another player, the pickaxe, dynamite) ----
  // Land.set calls it when a cell turns from or into ice of the lake
  on(w, x, y, z, o, id) {
    if (w !== this.w) return; const f = this.f, k = this.key(x, y, z);
    if (f[id] === 1) { this.holes.delete(k); return; }   // frozen again
    if (f[id] === 2) { if (f[o] === 1) { this.holes.set(k, { x, y, z, t: Life.T, k: 1 }); this.fx.push(x, y, z, 1); } return; }   // a crack
    if (f[id] === 3) { if (!this.holes.has(k)) this.holes.set(k, { x, y, z, t: Life.T, k: 2 }); return; }   // young ice over a hole
    if (f[o] && (!id || this.water(w, id)) && this.water(w, w.get(x, y - 1, z))) { this.holes.set(k, { x, y, z, t: Life.T, k: 2 }); this.fx.push(x, y, z, 2); }   // open water
  },
  // ---- every frame of the walk ----
  tick(dt, p) {
    const w = Walk.w; if (w !== this.w || !this.f) return;
    if (this.fx.length) this.show(w, p);
    this.sndT -= dt;
    if ((this.t -= dt) > 0 || !this.holes.size || Net.role === 'guest') return; this.t = 1;
    // the owner of the world (or the player alone) freezes the holes and the cracks
    const T = this.season(Life.T / 24), B = this.B; let n = 0;
    for (const [k, e] of this.holes) {
      if (n > 400) break; const c = w.cols.get(ckey(e.x >> 4, e.z >> 4)); if (!c) continue;   // not loaded
      const id = w.get(e.x, e.y, e.z), fl = this.f[id];
      if (e.k === 1) { if (fl !== 2) this.holes.delete(k); else if (T < 0 && Life.T - e.t > ICE.heal) { n++; w.set(e.x, e.y, e.z, B.ice); } continue; }
      if (fl === 1) { this.holes.delete(k); continue; }
      if (fl === 2) { e.k = 1; continue; }
      if (T >= 0) continue;   // a thaw: the water stays open
      const h = this.young(e);
      if (fl === 3) { if (h >= Math.min(ICE.join, .9 * this.grown(Life.T / 24) * this.spot(w, e.x, e.y, e.z))) { n++; w.set(e.x, e.y, e.z, B.ice); } }
      else if ((!id || this.water(w, id)) && this.water(w, w.get(e.x, e.y - 1, e.z))) { if (h >= ICE.skin) { n++; w.set(e.x, e.y, e.z, B.young); } }
      else this.holes.delete(k);   // something was built there
    }
  },
  // the cells that changed this frame: a hole is a splash with shards of ice thrown up, cracks are the ringing of the sheet
  show(w, p) {
    const F = this.fx; let ox = 0, oy = 0, oz = 0, no = 0, cx = 0, cz = 0, nc = 0, y = 0;
    for (let i = 0; i < F.length; i += 4) { if (F[i + 3] === 2) { ox += F[i]; oy = F[i + 1]; oz += F[i + 2]; no++; } else { cx += F[i]; cz += F[i + 2]; y = F[i + 1]; nc++; } }
    if (no) {
      const x = ox / no + .5, z = oz / no + .5, k = clamp(Math.sqrt(no) / 8, .4, 1.6);
      Splash.at(x, oy + 1, z, k);
      for (let i = 0, m = Math.min(28, no); i < m; i++) { const rn = s => Sim.rnd(x | 0, z | 0, i + (this.nc | 0), s), j = (rn(1) * (F.length >> 2) | 0) * 4, a = rn(2) * TAU, v = 2 + rn(3) * 5; Crash.dust(F[j], F[j + 1], F[j + 2], this.B.ice, Math.cos(a) * v, 4 + rn(4) * 7, Math.sin(a) * v, .5 + rn(5) * .4, .5 + rn(6) * .4); }
      Sfx.ice(1, [x, oy + 1, z]); Sfx.play('crash', [x, oy + 1, z]);
    } else if (nc && this.sndT <= 0) { this.sndT = .18 + Sim.rnd(cx | 0, cz | 0, this.nc | 0, 7) * .35; Sfx.ice(Math.min(1, .3 + nc / 30), [cx / nc + .5, y + 1, cz / nc + .5]); if (this.nc++ % 6 === 0 && Math.hypot(cx / nc - p.x, cz / nc - p.z) < 40) toast(tr('🧊 Лёд трещит!', '🧊 The ice is cracking!'), 1400); }
    F.length = 0;
  },
};
// the holes and the cracks that are still freezing over: where, since when, which (1 a crack, 2 a hole)
Ent.reg('ice', { v: 1, q: { t: 100 },
  save() { const out = []; for (const e of Ice.holes.values()) out.push({ x: e.x, y: e.y, z: e.z, t: e.t, k: e.k }); return out; },
  load(rows) { for (const r of rows) if (r && r.x != null) Ice.holes.set(Ice.key(r.x, r.y, r.z), { x: r.x, y: r.y, z: r.z, t: +r.t || 0, k: r.k === 1 ? 1 : 2 }); },
});

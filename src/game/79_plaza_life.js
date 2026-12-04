// ---------- the life of squares and parks: running water and pigeons (what the plan lists, see 38_plaza.js) ----------
// Fountains: every jet of the plan near the player throws droplets (the flying cubes of 78_crash.js: ballistic, no collisions) —
// a column up from a spout, a veil falling from the rim of a bowl, arcs from spouts, jets of a pool that rise and fall in turn.
// Nothing is stored; further away a fountain is its still water, and a soft splashing is heard near it.
// Pigeons: each flock of the plan (a square, a park) is a few birds that walk and peck round its middle, sit on perches (lamps, bench
// backs, the rim of a fountain, the head of a statue), fly up when somebody walks through them (a neighbour on the way, the player,
// a car), circle and land again; and they fly in from all around to whoever sits on a bench feeding them (the 🐦 hobby of Folk):
// crumbs fly from the hand and the birds crowd and peck in front of the bench. Like the parked cars, pigeons are made by day near
// the player, never saved and never sent to the other players.
const PLZ_LIFE = { jetR: 75, room: 300, flockR: 120, walk: 1.4, fly: 10, shy: 4.5, shyRun: 9, feedR: 28, extra: 7, bird: { up: 0, dn: 0, hh: 2, wade: 0 } };   // bird: its body for the step of everybody on foot (Nav.feet): the floor of the square as it is, two cells of room, dry feet
const PlazaLife = {
  P: null, F: [], t: 0, chk: 0, thr: 0, fd: 0, snd: 0, px: 0, pz: 0, pv: 0,
  reset() { this.P = null; this.F = []; },
  night() { return typeof Life === 'undefined' || Life.h < 6.9 || Life.h > 20.4; },
  tick(dt, p) {
    const w = Walk.w; if (!w || !w.inf || !Settle.on) { if (this.F.length) this.F = []; return; }
    this.t += dt;
    if ((this.chk -= dt) <= 0) {   // the settlement round the player
      this.chk = 1; const s = Settle.at(w.T, p.x, p.z), P = s && s.plan && s.plan.jets && Math.hypot(p.x - s.x, p.z - s.z) < s.R + 90 ? s.plan : null;
      if (P !== this.P) { this.P = P; this.F = []; }
    }
    const P = this.P; if (!P) return;
    const sp = Math.hypot(p.x - this.px, p.z - this.pz) / Math.max(dt, 1e-3); this.pv += (Math.min(sp, 60) - this.pv) * Math.min(1, dt * 6); this.px = p.x; this.pz = p.z;
    this.water(dt, p, P, w);
    if (Fauna.on('wild')) this.birds(dt, p, P, w); else if (this.F.length) this.F = [];
  },

  // ---- water ----
  water(dt, p, P, w) {
    const ids = Splash.ids(w), gy = P.y, cap = CRASH.max - PLZ_LIFE.room; let near = null, nd = 32;
    for (const j of P.jets) {
      const d = Math.hypot(j.x - p.x, j.z - p.z); if (d > PLZ_LIFE.jetR) continue; if (d < nd) { nd = d; near = j; }
      j.acc = (j.acc || 0) + dt * j.n * (d > 40 ? .45 : 1);
      const h = j.dance ? j.h * (.25 + .75 * Math.max(0, Math.sin(this.t * .9 + j.ph))) : j.h;
      for (; j.acc >= 1; j.acc--) { if (Crash.list.length >= cap) { j.acc = 0; break; } this.drop(j, h, ids, gy); }
    }
    if (near && (this.snd -= dt) <= 0) { this.snd = .32; Sfx.from([near.x, gy + 2, near.z], 9, () => Sfx.noise(.42, .035, 2600)); }
  },
  // one droplet of a jet; it lives until it is back on the water (yw: the height of the water it falls into)
  drop(j, h, ids, gy) {
    const G = 20, r = Math.random, id = ids[(r() * 3) | 0]; let x = j.x, y = gy + j.y, z = j.z, vx, vy, vz;
    if (j.k === 'up') { if (h < .5) return; vy = Math.sqrt(4 * G * h) * (.9 + .1 * r()); const a = r() * TAU, v = j.sp * (.3 + r()); vx = Math.cos(a) * v; vz = Math.sin(a) * v; }
    else if (j.k === 'rim') { const a = r() * TAU, v = .5 + r() * .9; x += Math.cos(a) * j.r; z += Math.sin(a) * j.r; vx = Math.cos(a) * v; vz = Math.sin(a) * v; vy = r() * 1.2; }
    else { const v = j.v * (.88 + .24 * r()), s = (r() - .5) * .8; vx = j.ux * v - j.uz * s; vz = j.uz * v + j.ux * s; vy = j.vy * (.9 + .2 * r()); }
    const dy = y - (gy + j.yw), T = (vy + Math.sqrt(vy * vy + 4 * G * Math.max(0, dy))) / (2 * G);
    Crash.dust(x - .2, y, z - .2, id, vx, vy, vz, T, .3 + r() * .18, G);
  },

  // ---- pigeons ----
  birds(dt, p, P, w) {
    const gy = P.y, L = PLZ_LIFE, night = this.night();
    // flocks come and go with the player's distance and with the day
    for (const f of P.flocks) {
      const d = Math.hypot(f.x - p.x, f.z - p.z), on = this.F.includes(f.st);
      if (d < L.flockR && !night && !on) this.F.push(f.st = this.flock(f, P, w));
      else if ((d > L.flockR + 30 || night) && on) {   // far away: gone at once; at nightfall they fly off to roost first
        if (night) for (const b of f.st.b) if (!b.gone) this.leave(b, f.st);
        if (d > L.flockR + 30 || !f.st.b.length) { this.F.splice(this.F.indexOf(f.st), 1); f.st = null; }
      }
    }
    if (!this.F.length && !Folk.act.size) return;
    // who could frighten them: people on the way, the player when moving, cars
    const thr = (this.thr -= dt) <= 0; let M = null;
    if (thr) {
      this.thr = .15; M = [];
      for (const c of Folk.act.values()) if (c.mob && !c.hide) M.push(c.x, c.z, L.shy);
      if (this.pv > .6) M.push(p.x, p.z, this.pv > 7 ? L.shyRun : L.shy);
      for (const c of Town.cars) if (c.v > 1 && Math.abs(c.x - p.x) < 140 && Math.abs(c.z - p.z) < 140) M.push(c.x, c.z, L.shyRun);
    }
    // who feeds them: a person on a bench busy with 'birds' (Folk), crumbs every second or two
    if ((this.fd -= dt) <= 0) {
      this.fd = .5; const feed = []; for (const c of Folk.act.values()) if (c.act === 'birds' && (c.inst.legs === 1 || c.inst.legs === 6)) feed.push(c);
      // somebody feeding them on a bench away from the flocks of the plan: the birds of the street come to the bread all the same
      if (!this.night()) for (const c of feed) if (Math.hypot(c.x - p.x, c.z - p.z) < L.flockR && !this.F.some(F => Math.hypot(c.x - F.f.x, c.z - F.f.z) < F.f.r + L.feedR))
        this.F.push({ f: { x: c.x + Math.sin(c.yaw) * 3.4, z: c.z + Math.cos(c.yaw) * 3.4, r: 5, n: 0 }, b: [], per: [], feeder: null, fx: 0, fz: 0, fT: -99, toss: 0, adhoc: 1 });
      for (const F of this.F) { let best = null, bd = F.f.r + L.feedR; for (const c of feed) { const d = Math.hypot(c.x - F.f.x, c.z - F.f.z); if (d < bd) { bd = d; best = c; } } F.feeder = best; if (best) { F.fx = best.x + Math.sin(best.yaw) * 3.4; F.fz = best.z + Math.cos(best.yaw) * 3.4; F.fT = this.t; } }
    }
    for (const F of this.F) this.flockTick(F, dt, p, P, w, gy, M);
    for (let i = this.F.length - 1; i >= 0; i--) { const F = this.F[i]; if (F.adhoc && !F.b.length && this.t - F.fT > 3) this.F.splice(i, 1); }   // the bread is gone and so are they
  },
  flock(f, P, w) {
    const F = { f, b: [], per: P.perch.filter(q => Math.hypot(q[0] - f.x, q[2] - f.z) < f.r + 16), feeder: null, fx: 0, fz: 0, fT: -99, toss: 0 }, gy = P.y;
    for (let i = 0; i < f.n; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * f.r, x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; F.b.push(this.bird(x, gy, z, this.lands(x, gy, z) ? 0 : 2)); }
    for (const b of F.b) if (b.m === 2) { const q = F.per.length ? F.per[(Math.random() * F.per.length) | 0] : null; if (q) { b.x = q[0] + .5; b.y = gy + q[1]; b.z = q[2] + .5; b.t = 4 + Math.random() * 20; } else { b.m = 0; b.x = f.x; b.z = f.z; } }
    return F;
  },
  // may a bird stand at (x, z) on the floor y of the square (not in a bench, a kiosk, a tub of flowers or the water of the fountain)
  lands(x, y, z) { return Nav.feet(Math.floor(x), Math.floor(z), y, PLZ_LIFE.bird) >= 0; },
  bird(x, y, z, m) { return { x, y, z, yaw: Math.random() * TAU, m, t: Math.random() * 2, tx: x, tz: z, gait: 0, pk: 0, ph: Math.random() * 9, u: 0, T: 1, a: null, b: null, lnd: 0, gone: 0, ex: 0 }; },
  // a flight from where the bird is to (x, y, z): an arc over the way, the wings beating; land — what it does there (0 walk, 2 sit, 3 circle, 9 gone)
  flyTo(b, x, y, z, land, hi) {
    const d = Math.hypot(x - b.x, z - b.z); b.a = [b.x, b.y, b.z]; b.b = [x, y, z]; b.u = 0; b.T = .5 + d / PLZ_LIFE.fly + Math.abs(y - b.y) * .05; b.hi = hi != null ? hi : 1.5 + d * .18; b.m = 1; b.lnd = land;
    if (b.lnd !== 9 && this.t - (this.fsnd || 0) > .25) { this.fsnd = this.t; Sfx.from([b.x, b.y, b.z], 6, () => Sfx.noise(.16, .03, 1500)); }   // the clatter of wings
  },
  leave(b, F) { const a = Math.random() * TAU; b.gone = 1; this.flyTo(b, b.x + Math.cos(a) * 60, b.y + 30, b.z + Math.sin(a) * 60, 9, 8); },
  // up into the air, a round over the square, and down again somewhere else
  scare(b, F, gy, x, z) {
    if (b.m === 1 || b.gone) return; const a = Math.atan2(b.z - z, b.x - x) + (Math.random() - .5) * 1.2, r = F.f.r + 4 + Math.random() * 6;
    b.ca = Math.atan2(b.z - F.f.z, b.x - F.f.x); b.cr = r; b.ch = gy + 7 + Math.random() * 7; b.cd = Math.random() < .5 ? 1 : -1; b.ct = 2.5 + Math.random() * 3.5;
    this.flyTo(b, b.x + Math.cos(a) * 5, b.ch, b.z + Math.sin(a) * 5, 3, 2);
  },
  flockTick(F, dt, p, P, w, gy, M) {
    const L = PLZ_LIFE, f = F.f, food = F.feeder && this.t - F.fT < 2;
    // more of them come when somebody feeds them, the newcomers fly off a while after the bread is gone
    if (food && F.b.length < f.n + L.extra && Math.random() < dt * .8) { const a = Math.random() * TAU, b = this.bird(F.fx + Math.cos(a) * 55, gy + 22 + Math.random() * 10, F.fz + Math.sin(a) * 55, 1); b.ex = 1; F.b.push(b); this.flyTo(b, F.fx + (Math.random() - .5) * 4, gy, F.fz + (Math.random() - .5) * 4, 0, 4); }
    if (!food) for (const b of F.b) if (b.ex && !b.gone && b.m === 0 && Math.random() < dt * .03) this.leave(b, F);
    // the feeder tosses crumbs: an arm out, a few crumbs fly to the spot in front of the bench
    if (food && F.feeder) {
      const c = F.feeder; if ((F.toss -= dt) <= 0) { F.toss = 1.2 + Math.random() * 1.4; F.arm = .45; const ids = this.crumb(w), hx = c.x + Math.sin(c.yaw) * 1.2, hz = c.z + Math.cos(c.yaw) * 1.2, hy = c.y + 2.6; for (let i = 0; i < 4; i++) { const T = .45 + Math.random() * .2, tx = F.fx + (Math.random() - .5) * 3, tz = F.fz + (Math.random() - .5) * 3, G = 20, vy = (gy + .2 - hy + G * T * T) / T; Crash.dust(hx - .1, hy, hz - .1, ids, (tx - hx) / T, vy, (tz - hz) / T, T, .22, G); } }
      if (F.arm > 0) { F.arm -= dt; c.inst.arms = 3; }
    }
    for (let i = F.b.length - 1; i >= 0; i--) {
      const b = F.b[i];
      if (M && b.m !== 1) for (let k = 0; k < M.length; k += 3) { const d = Math.hypot(M[k] - b.x, M[k + 1] - b.z); if (d < M[k + 2] * (b.m === 2 ? .45 : 1) && (b.m !== 2 || Math.abs(b.y - gy) < 5)) { this.scare(b, F, gy, M[k], M[k + 1]); for (const o of F.b) if (o !== b && o.m === 0 && Math.hypot(o.x - b.x, o.z - b.z) < 4) this.scare(o, F, gy, M[k], M[k + 1]); break; } }
      if (b.m === 1) {   // flying
        b.u += dt / b.T; const u = Math.min(1, b.u), A = b.a, B = b.b, ox = b.x, oz = b.z;
        b.x = A[0] + (B[0] - A[0]) * u; b.z = A[2] + (B[2] - A[2]) * u; b.y = A[1] + (B[1] - A[1]) * u + Math.sin(Math.PI * u) * b.hi;
        if (Math.hypot(b.x - ox, b.z - oz) > 1e-3) b.yaw = Math.atan2(b.x - ox, b.z - oz); b.gait = u > .85 && b.lnd !== 3 && b.lnd !== 9 ? .5 : 1;
        if (b.u >= 1) { if (b.lnd === 9) { F.b.splice(i, 1); continue; } b.m = b.lnd; b.t = b.m === 2 ? 6 + Math.random() * 22 : .3 + Math.random(); b.gait = 0; }
        continue;
      }
      if (b.m === 3) {   // circling over the square
        b.ct -= dt; b.ca += b.cd * dt * PLZ_LIFE.fly / b.cr; const ox = b.x, oz = b.z; b.x = f.x + Math.cos(b.ca) * b.cr; b.z = f.z + Math.sin(b.ca) * b.cr; b.y += (b.ch - b.y) * Math.min(1, dt * 2); b.yaw = Math.atan2(b.x - ox, b.z - oz); b.gait = 1;
        if (b.ct <= 0) { const q = F.per.length && Math.random() < .35 ? F.per[(Math.random() * F.per.length) | 0] : null; if (q) this.flyTo(b, q[0] + .5, gy + q[1], q[2] + .5, 2, 2); else { const g = this.spot(F, w, gy, food); this.flyTo(b, g[0], gy, g[1], 0, 2); } }
        continue;
      }
      if (b.m === 2) {   // sitting on a perch
        b.gait = 0; if ((b.t -= dt) <= 0 || (food && Math.random() < dt * .5)) { const g = this.spot(F, w, gy, food); this.flyTo(b, g[0], gy, g[1], 0); }
        continue;
      }
      // walking and pecking
      const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz), v = food && Math.hypot(b.x - F.fx, b.z - F.fz) < 9 ? L.walk * 1.7 : L.walk;
      if (d > .15 && b.t <= 0) {
        const st = Math.min(d, v * dt), nx = b.x + dx / d * st, nz = b.z + dz / d * st;
        if (this.lands(nx, gy, nz)) { b.x = nx; b.z = nz; b.yaw = Math.atan2(dx, dz); b.gait = 1; b.pk = 0; } else { b.tx = b.x; b.tz = b.z; }
      } else {
        b.gait = b.pk ? 1 : 0;
        if ((b.t -= dt) <= 0) {
          if (food && Math.hypot(b.x - F.fx, b.z - F.fz) > 10) { this.flyTo(b, F.fx + (Math.random() - .5) * 4, gy, F.fz + (Math.random() - .5) * 4, 0, 2.5); continue; }
          if (!food && F.per.length && Math.random() < .06) { const q = F.per[(Math.random() * F.per.length) | 0]; this.flyTo(b, q[0] + .5, gy + q[1], q[2] + .5, 2, 2); continue; }
          const g = food ? [F.fx + (Math.random() - .5) * 4.5, F.fz + (Math.random() - .5) * 4.5] : Math.random() < .7 ? [b.x + (Math.random() - .5) * 7, b.z + (Math.random() - .5) * 7] : this.spot(F, w, gy, 0);
          if (Math.hypot(g[0] - f.x, g[1] - f.z) < f.r + 6 || food) { b.tx = g[0]; b.tz = g[1]; }
          b.t = d > .15 ? 0 : .4 + Math.random() * (food ? .8 : 2.4); b.pk = Math.random() < (food ? .9 : .6) ? 1 : 0;
        }
      }
      b.y = gy;
    }
  },
  // a free spot on the ground of the flock (by the food, when there is some)
  spot(F, w, gy, food) {
    const f = F.f; for (let k = 0; k < 8; k++) { const a = Math.random() * TAU, r = food ? Math.random() * 2.5 : Math.sqrt(Math.random()) * f.r, x = (food ? F.fx : f.x) + Math.cos(a) * r, z = (food ? F.fz : f.z) + Math.sin(a) * r; if (this.lands(x, gy, z)) return [x, z]; }
    return [f.x + (Math.random() - .5) * 2, f.z + (Math.random() - .5) * 2];
  },
  crumb(w) { return w._crumb || (w._crumb = w.bid(MAT.plain, '#e8d29a')); },

  // ---- drawing: the walking pigeon model, and the sparrow's flying one in pigeon colours ----
  draw(cam) {
    if (!this.F.length) return; const g = Town.it('pigeon'), s = Town.it('sparrow'); if (!g || !s) return;
    if (!this.gi) { this.gi = makeInst(g, 0, 0, 0, 0, null); const sl = defSlots(s); sl[0][0] = '#8f949c'; sl[1][0] = '#b4b0bc'; sl[2][0] = '#4a4a50'; this.si = makeInst(s, 0, 0, 0, 0, sl); }
    const t0 = Anim.t, e = cam.eye;
    for (const F of this.F) for (const b of F.b) {
      if (b.ht == null) { b.rad = .8; b.ht = 1; }   // a bird of a square is about 32 cm long
      const sh = Vis.see(b, Math.hypot(b.x - e[0], b.z - e[2]), cam, 95); if (!sh || !cam.boxVisible(b.x - 2, b.y - 1, b.z - 2, b.x + 2, b.y + 2, b.z + 2)) continue;   // the one law of sight (71_vis.js)
      const fly = b.m === 1 || b.m === 3, I = fly ? this.si : this.gi, sz = I.it.model.size, M = I.M, k = .16, cs = Math.cos(b.yaw) * k, sn = Math.sin(b.yaw) * k, hx = sz[0] / 2, hz = sz[2] / 2;   // k: a pigeon is about 32 cm long
      M[0] = cs; M[1] = 0; M[2] = -sn; M[3] = 0; M[4] = 0; M[5] = k; M[6] = 0; M[7] = 0; M[8] = sn; M[9] = 0; M[10] = cs; M[11] = 0;
      M[12] = b.x - (cs * hx + sn * hz); M[13] = b.y; M[14] = b.z - (-sn * hx + cs * hz); M[15] = 1;
      I.gait = b.gait; Anim.t = t0 + b.ph; Shade.rec(I, b); if (sh < 1) Vis.put(sh); drawInst(I, 0); if (sh < 1) Vis.put(1);   // (every bird is drawn with the one instance: its box is kept on the bird)
    }
    Anim.t = t0;
  },
};

// ---------- volcanoes that erupt ----------
// An awake volcano (see 31_terrforms.js) erupts once a day of the world clock, at an hour of its own. Nothing is stored and nothing is
// simulated: how far the lava has run down the flanks, how hard the crater throws fire and ash, whether the flows are cooling again are
// all read off one number, the hours since its eruption began. So an eruption survives a reload, looks the same to every player of a
// shared world, and a volcano nobody is looking at costs nothing. Land.gen asks Volc.reach while it draws a lava flow; when the reach
// changes, only the loaded columns that the flows cross are drawn again.
// Where a flow reaches water the land already carries the black stone it froze into (Terr.lavaPlan); steam rises there while lava arrives.
const VOLC = { dur: 2.2, cool: 5, see: 1800, base: .3 };   // hours an eruption lasts, hours the fresh lava takes to cool, how far it is seen and heard (cells), the reach of the lava while the volcano rests
const Volc = {
  w: null, cur: null, sp: [], shift: 0, tick: 0, acc: 0, snd: 0, q: [], rs: new Map(), told: -1, evt: 0, hot: 0,
  reset(w) { this.w = w; this.cur = null; this.q.length = 0; this.rs.clear(); this.told = -1; this.shift = 0; this.sp.length = 0; Lava.reset(); },
  // hours since the last eruption of v began
  age(v) { return (((Life.T + this.shift - v.h0) % 24) + 24) % 24; },
  // how far down their beds the lava flows run now (0..1 of their length); a sleeping volcano has none
  // (once the simulated flow is drawn (79_lava.js) the traced beds are only cold stone under it: the crater lake alone stays hot)
  reach(v) { if (!v.act) return 0; if (IN_WORKER) return VOLC.base; if (Lava.on(v)) return .002; const a = this.age(v); return VOLC.base + (1 - VOLC.base) * sstep(.1 * VOLC.dur, .75 * VOLC.dur, a) * (1 - sstep(VOLC.dur, VOLC.dur + VOLC.cool, a)); },
  // how hard the crater works right now: 0 at rest, 1 at the height of an eruption
  power(v) { if (!v.act) return 0; const a = this.age(v); return a < VOLC.dur ? sstep(0, .1 * VOLC.dur, a) * (1 - sstep(.8 * VOLC.dur, VOLC.dur, a)) : 0; },
  // the volcanoes within sight of a point, the nearest first
  around(T, x, z, r) {
    const out = [], g0x = Math.floor((x - r) / FORM_G), g1x = Math.floor((x + r) / FORM_G), g0z = Math.floor((z - r) / FORM_G), g1z = Math.floor((z + r) / FORM_G);
    for (let gz = g0z; gz <= g1z; gz++) for (let gx = g0x; gx <= g1x; gx++) for (const f of T.forms(gx, gz)) if (f.t === 0 && !out.some(o => o.sd === f.sd) && Math.hypot(f.x - x, f.z - z) < r) out.push(f);
    return out.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  },
  // for tests and pictures: the nearest awake volcano starts to erupt now (h — hours into the eruption)
  go(h) { const v = this.cur || this.around(this.w.T, Walk.p.x, Walk.p.z, 6000).find(v => v.act); if (!v) return null; this.shift += (h || 0) - this.age(v); this.tick = 0; return v; },
  // lava froze in water at these cells since the last picture of the flow ([x, y, z, amount, …], see LavaSim.pic): steam rises there.
  // Nearby cells join one plume (a plume per 8 cells), at most 24 plumes
  steamAt(a) {
    for (let i = 0; i < a.length; i += 4) {
      const x = a[i], y = a[i + 1], z = a[i + 2], n = a[i + 3], s = this.sp.find(s => Math.abs(s.x - x) < 8 && Math.abs(s.z - z) < 8);
      if (s) { s.a += n; s.t = 1.6; } else if (this.sp.length < 24) this.sp.push({ x, y, z, a: n, t: 1.6, acc: 0 });
    }
    for (const s of this.sp) s.a *= .5;
  },
  update(dt, p, w) {
    this.w = w; const T = w.T;
    if ((this.tick -= dt) <= 0) {
      this.tick = .7; this.cur = this.around(T, p.x, p.z, VOLC.see).find(v => v.act) || null;
      // the lava has moved: the columns its flows cross are drawn again, a couple per frame
      const v = this.cur;
      if (v) { const r = Math.round(this.reach(v) * 60) / 60, r0 = this.rs.get(v.sd);
        if (r0 == null) this.rs.set(v.sd, r);
        else if (r !== r0) { this.rs.set(v.sd, r); const lo = Math.min(r, r0) - .02, hi = Math.max(r, r0) + .02; for (const c of w.cols.values()) if (c.vq && c.vq.sd === v.sd && c.lq1 >= lo && c.lq0 <= hi && !this.q.includes(c.key)) this.q.push(c.key); } }
    }
    for (let i = 0; i < 2 && this.q.length; i++) { const k = this.q.shift(); w.regen(Math.floor(k / 65536) - 32768, k % 65536 - 32768); }
    Lava.update(dt, w, this.cur);
    const v = this.cur;
    if (v) {
      const pw = this.power(v), d = Math.hypot(v.x - p.x, v.z - p.z), R = w.rfx(), k = clamp(1.15 - d / VOLC.see, 0, 1), rn = Math.random;
      // the crater: a fountain of lava and a column of ash while it erupts, a thin smoke when it rests
      this.acc += dt * (pw > 0 ? 55 * pw : d < 1300 ? 4 : 0);
      for (; this.acc >= 1; this.acc--) {
        const a = rn() * TAU, r = rn() * v.rc * .55, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r, u = rn();
        if (pw <= 0) Crash.dust(x, v.lv + 2, z, R.ash, (rn() - .5) * 3 + 3, 10 + rn() * 6, (rn() - .5) * 3, 9, 5 + rn() * 5, -.5);
        else if (u < .68) Crash.dust(x, v.lv + 1, z, u < .2 ? R.crys[2] : R.lava, Math.cos(a) * (4 + rn() * 16), (48 + rn() * 62) * (.6 + .4 * pw), Math.sin(a) * (4 + rn() * 16), 2.6 + rn() * 2.4, 2 + rn() * 3, 13);
        else if (u < .95) Crash.dust(x, v.lv + 6, z, rn() < .5 ? R.ash : R.bas[1], (rn() - .5) * 8 + 5, 26 + rn() * 26, (rn() - .5) * 8, 8 + rn() * 4, 7 + rn() * 9, -1.2);
        else Crash.dust(x, v.lv + 2, z, R.cool, Math.cos(a) * (25 + rn() * 35), 60 + rn() * 40, Math.sin(a) * (25 + rn() * 35), 6, 3 + rn() * 2, 11);   // a bomb: a block of half-cooled lava thrown far out
      }
      // lava at the water: steam boils off the black stone it froze into, thick while the lava runs there, a wisp while it cools
      if (v.lp && d < 1500) { const ag = this.age(v), hot = this.reach(v) > .88 ? 1 : ag < VOLC.dur + VOLC.cool ? .2 : 0, st = hot ? w.steam() : 0;
        if (hot && !Lava.on(v)) for (const F of v.lp) if (F.dr) {
          this.stm = (this.stm || 0) + dt * 26 * hot;
          for (; this.stm >= 1; this.stm--) { const a = rn() * TAU, r = F.dr * (.55 + rn() * .6); Crash.dust(F.dx + Math.cos(a) * r, F.wl + rn() * 2, F.dz + Math.sin(a) * r, st, (rn() - .5) * 3, 5 + rn() * 7, (rn() - .5) * 3, 3 + rn() * 3.5, 1.5 + rn() * 2.5, -.8); }
          if (hot === 1 && (this.hiss = (this.hiss || 0) - dt) <= 0 && Sfx.on && Sfx.ctx && Sfx.ctx.state === 'running' && Math.hypot(F.dx - p.x, F.dz - p.z) < 260) { this.hiss = .5 + rn() * .7; Sfx.noise(.7, .12 * clamp(1.2 - Math.hypot(F.dx - p.x, F.dz - p.z) / 260, 0, 1), 2600 + rn() * 1800); }
        } }
      // steam where the simulated lava runs into water (steamAt): thick while it pours in, gone a few seconds after it stops
      if (this.sp.length) { const st = w.steam();
        for (let i = this.sp.length - 1; i >= 0; i--) { const s = this.sp[i]; if ((s.t -= dt) <= 0) { this.sp.splice(i, 1); continue; }
          s.acc += dt * Math.min(18, 3 + s.a / 40);
          for (; s.acc >= 1; s.acc--) Crash.dust(s.x + (rn() - .5) * 4, s.y + rn(), s.z + (rn() - .5) * 4, st, (rn() - .5) * 3, 5 + rn() * 7, (rn() - .5) * 3, 3 + rn() * 3.5, 1.5 + rn() * 2.5, -.8);
          if ((this.hiss = (this.hiss || 0) - dt / this.sp.length) <= 0 && Sfx.on && Sfx.ctx && Sfx.ctx.state === 'running' && Math.hypot(s.x - p.x, s.z - p.z) < 260) { this.hiss = .5 + rn() * .7; Sfx.noise(.7, .12 * clamp(1.2 - Math.hypot(s.x - p.x, s.z - p.z) / 260, 0, 1), 2600 + rn() * 1800); }
        } }
      if (pw > 0) {
        if ((this.snd -= dt) <= 0 && Sfx.on && Sfx.ctx && Sfx.ctx.state === 'running' && k > 0) { this.snd = .9 + rn() * 1.6; Sfx.from([v.x, v.lv, v.z], 260, () => { Sfx.noise(.9 + rn() * .6, .3 * pw, 120 + rn() * 80); Sfx.tone(62, 34, .9, 'sine', .22 * pw); }); }   // the rumble comes from the crater: a ridge in between dulls it
        if ((this.evt -= dt) <= 0) { this.evt = 8; Evt.emit({ k: 'erupt', x: v.x, y: v.y, z: v.z, r: 900, life: 12 }); }
        const day = Math.floor((Life.T + this.shift - v.h0) / 24);
        if (this.told !== day) { this.told = day; toast(tr('🌋 Вулкан проснулся: над кратером столб огня и пепла, по склонам пошла лава', '🌋 The volcano is awake: fire and ash rise over the crater, lava runs down its flanks'), 4200); }
      }
    }
    // lava underfoot: it throws you back up
    if (!p.fly && p.ground && (this.hot -= dt) < 0) {
      const id = w.get(Math.floor(p.x), Math.floor(p.y - .5), Math.floor(p.z));
      if (id && w.pm[id] === MAT.lava) { p.vy = 22; p.ground = false; p.air = 1; this.hot = .3; Sfx.play('break', p); for (let i = 0; i < 8; i++) Crash.dust(p.x - .5, p.y, p.z - .5, id, (Math.random() - .5) * 8, 6 + Math.random() * 6, (Math.random() - .5) * 8, .7, .5);
        if (!(this.warn > Life.T)) { this.warn = Life.T + .3; toast(tr('🔥 Горячо! По лаве не пройти', '🔥 Hot! Nobody walks on lava'), 2400); } }
    }
  },
};

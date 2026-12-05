// ---------- the night life of nature: fireflies, bats, owls ----------
// A generator, not a simulation (like the water life of 72_aqua.js): the land is cut into cells, a cell gives from the seed alone who
// lives there, and where everybody is at a moment is a function of the clock of the world (Wx.clock, real seconds) only. Nothing is
// saved and nobody is simulated out of sight. Hedgehogs, foxes, wolves and frogs keep their own nights in 72_fauna.js.
//   fireflies — patches over damp meadows, the edges of woods and the banks of still water in the warm biomes, on summer nights
//               from dusk to about two. They flash together: a wave of flashes runs across a meadow, then the whole patch rests
//   bats      — a colony per wide cell near water or wood; they come out at dusk, hunt over the water or a clearing all night in
//               loops with sudden swerves (catching moths), and are back before dawn
//   owls      — one per cell of old wood: by day asleep in a hollow, at night on the top of a tall tree; every slot of the clock it
//               glides to another tree of its round, now and then drops to the ground for a mouse and flies back up, and hoots
const NIGHT = { fG: 6, fR: 48, fMax: 320, bG: 112, bR: 190, oG: 84, oR: 170, oSlot: 40 };
const Night = {
  w: null, fc: new Map(), bc: new Map(), oc: new Map(), mem: new Map(), seen: new Set(), dark: 0, act: 0, t: 0, flyN: 0, hold: null,
  reset(w) { this.w = w; this.fc = new Map(); this.bc = new Map(); this.oc = new Map(); this.drop(); },
  drop() { if (this.mem.size) Fauna.list = Fauna.list.filter(c => c.ext !== this); this.mem.clear(); },
  // the clock: the weather's (real seconds, one pace by day and by night); hold — stopped, for pictures
  clock() { return this.hold != null ? this.hold : Wx.clock(); },
  // 0 by day … 1 at night: the light is gone half an hour after sunset (21:00) and comes back with the dawn
  nightOf(h) { return Math.max(sstep(20.3, 21.2, h), 1 - sstep(5.2, 6.2, h)); },
  // a warm place for insects: the biome (0 meadow, 3 tropic, 4 autumn, 5 sakura, 6 savanna, 7 swamp, 8 mushroom); snow and desert have none
  warm(b) { return [1, 0, 0, 1.2, .55, 1, .5, 1.3, .8][b] || 0; },
  // the land of a cell at full detail (cached values must not depend on the level of detail being drawn)
  probe(x, z) {
    if (this.w.readyAt && !this.w.readyAt(x, z, x, z)) { this._wait = 1; return { h: Math.floor(this.w.T.natC(x, z)), b: 1, f: 0, m: 1, wl: WL, rk: 1, flat: 0, pool: 0, rd: 0 }; }
    const T = this.w.T, q = T.q, wl0 = WL; T.q = 0; const h = T.at(x, z), o = { h, b: T.b, f: T.f, m: T.m, wl: T.wl, rk: T.rk, flat: T.flat, pool: T.pool, rd: T.rd }; T.q = q; WL = wl0; return o;
  },
  home(x, z) { const T = this.w.T; return x > -10 && z > -10 && x < T.lx + 10 && z < T.lz + 10; },   // the player's own lot
  // ---- fireflies ----
  flyCell(gx, gz) {
    const key = ckey(gx, gz); let c = this.fc.get(key); if (c !== undefined) return c;
    const G = NIGHT.fG, s = this.w.T.s + 5100, x = (gx + .5) * G, z = (gz + .5) * G;
    if (this.w.readyAt && !this.w.readyAt(x, z, x, z)) return undefined;
    const o = this.probe(x, z); c = null;
    if (!(o.h < o.wl || o.m > .3 || o.rk || o.pool || o.rd || o.flat > .5 || this.home(x, z))) {   // over grass: not over water, rock, a road, a street or a lot
      const k = this.warm(o.b) * (.15 + sstep(.45, .78, vnoise(x / 70, z / 70, s)) + (o.h < o.wl + 4 ? .7 : 0) + (o.f > .15 && o.f < .6 ? .35 : 0) - (o.flat > 0 ? .3 : 0));
      const n = Math.min(4, Math.floor(hash2(gx, gz, s + 1) * k * 3.4));
      if (n > 0) c = { x, z, h: o.h, n, y: null, hs: Math.floor(hash2(gx, gz, s + 2) * 1e6) };
    }
    if (this.fc.size > 20000) this.fc.clear(); this.fc.set(key, c); return c;
  },
  flies(p, t, k) {
    const G = NIGHT.fG, R = NIGHT.fR, w = this.w; let n = 0;
    for (let gz = Math.floor((p.z - R) / G); gz <= Math.floor((p.z + R) / G); gz++) for (let gx = Math.floor((p.x - R) / G); gx <= Math.floor((p.x + R) / G); gx++) {
      const c = this.flyCell(gx, gz); if (!c) continue; const dd = Math.hypot(c.x - p.x, c.z - p.z); if (dd > R) continue;
      if (c.y == null) { if (!Fauna.loaded(c.x, c.z)) continue; const y = Ground.drop(c.x, c.z, c.h + 10, 14); c.y = y == null ? c.h + 1 : y; if (w.get(Math.floor(c.x), c.y - 1, Math.floor(c.z)) && w.transp[w.get(Math.floor(c.x), c.y - 1, Math.floor(c.z))] === 2) c.y += .5; }
      for (let i = 0; i < c.n; i++) {
        const H = j => hash2(c.hs, i * 8 + j, 51); if (H(0) > k) continue;   // the first ones come out early, the last ones only deep in the night
        const ph = H(1) * TAU, sp = .5 + H(2) * .6, x = c.x + (H(3) - .5) * G + 1.7 * Math.sin(t * .23 * sp + ph), z = c.z + (H(4) - .5) * G + 1.7 * Math.sin(t * .19 * sp + ph * 1.7);
        // flashing together: a slow wave runs across the land, inside it a train of short flashes, everybody a little off the beat
        const wave = (t / 9 - (x + z * .6) * .0035) % 1, beat = (t / .9 - (x * .7 + z) * .011 + H(5) * .06) % 1;
        if (wave > .5 || beat > .3 || ++n > NIGHT.fMax) continue;
        const y = c.y + .6 + 1.6 * (.5 + .5 * Math.sin(t * .31 * sp + ph * 2.3)), f = 1 - beat / .3, e = .55 + .45 * f;
        Mote.dot(x, y, z, .16 + .06 * f, 180 * e + 40 | 0, 255 * e | 0, 70 * e + 20 | 0, MAT.glow);
      }
    }
    this.flyN = n;
  },
  // ---- members that are items (bats and owls): Fauna draws them, this module places them ----
  keep(key, id) {
    let c = this.mem.get(key); this.seen.add(key); if (c) return c;
    const it = Lib.byId[id]; if (!it || it.state !== 2) return null;
    c = Fauna.make(it, 0, 0, 0, 0, null, false); c.ext = this; c.new = 1; c.at = 0; this.mem.set(key, c); return c;
  },
  place(c, x, y, z, dt, air) {
    if (c.new) { c.x = x; c.y = y; c.z = z; c.new = 0; }
    const dx = x - c.x, dz = z - c.z, v = Math.hypot(dx, dz) / Math.max(dt, 1e-3);
    if (v > .3 && v < 90) c.yaw = _turn(c.yaw, Math.atan2(dx, dz), dt * 10);
    c.x = x; c.y = y; c.z = z; c.gait += ((air ? 1 : 0) - c.gait) * Math.min(1, dt * 6); c.in = false;
  },
  // ---- bats ----
  batCell(gx, gz) {
    const key = ckey(gx, gz); let c = this.bc.get(key); if (c !== undefined) return c;
    const G = NIGHT.bG, s = this.w.T.s + 5200; c = null;
    if (this.w.readyAt && !this.w.readyAt(gx * G, gz * G, gx * G + G, gz * G + G)) return undefined;
    if (hash2(gx, gz, s) < .55) {
      let best = null;
      for (let i = 0; i < 7; i++) {   // over the water if there is any, else over a clearing at the edge of a wood
        const x = (gx + .2 + .6 * hash2(gx, gz, s + 10 + i)) * G, z = (gz + .2 + .6 * hash2(gx, gz, s + 20 + i)) * G, o = this.probe(x, z); if (this.home(x, z) || o.b === 1 || o.m > .4) continue;
        const sc = (o.h < o.wl ? 2 : 0) + (o.f > .2 && o.f < .7 ? 1 : 0) + hash2(i, gx, gz) * .5; if (!best || sc > best.sc) best = { x, z, h: Math.max(o.h, o.wl), sc };
      }
      if (best && best.sc > .9) c = { x: best.x, z: best.z, h: best.h, n: 4 + Math.floor(hash2(gx, gz, s + 3) * 5), id: 'bat:' + gx + ':' + gz, hs: Math.floor(hash2(gx, gz, s + 4) * 1e6) };
    }
    if (this.bc.size > 3000) this.bc.clear(); this.bc.set(key, c); return c;
  },
  // out at dusk, the most of them in the first hours, all back before the light
  batsOut(h) { return h >= 19 ? sstep(20.2, 21, h) : h < 6 ? .65 * (1 - sstep(4.6, 5.6, h)) : 0; },
  // where a bat is: loops around the hunting ground at two speeds, swerves after moths, a little up and down
  batAt(c, i, t, o) {
    const H = j => hash2(c.hs, i * 8 + j, 52), r = 5 + 10 * H(0), q = 4 + 8 * H(1), a = .22 + .3 * H(2), b = .19 + .27 * H(3);
    o[0] = c.x + r * Math.sin(t * a + H(4) * TAU) + 1.4 * Math.sin(t * 4.1 + H(5) * 9) ; o[2] = c.z + q * Math.sin(t * b + H(6) * TAU) + 1.4 * Math.cos(t * 3.7 + H(7) * 9);
    o[1] = c.h + 4 + 5 * (.5 + .5 * Math.sin(t * .5 + i)) + .7 * Math.sin(t * 5.3 + i * 2);
    return o;
  },
  bats(p, t, dt, k) {
    const G = NIGHT.bG, R = NIGHT.bR, o = [0, 0, 0];
    for (let gz = Math.floor((p.z - R) / G); gz <= Math.floor((p.z + R) / G); gz++) for (let gx = Math.floor((p.x - R) / G); gx <= Math.floor((p.x + R) / G); gx++) {
      const c = this.batCell(gx, gz); if (!c || Math.hypot(c.x - p.x, c.z - p.z) > R) continue;
      for (let i = 0; i < c.n; i++) {
        if (hash2(c.hs, i, 53) > k) continue;
        const m = this.keep(c.id + ':' + i, 'bat'); if (!m) return;
        this.batAt(c, i, t, o); if (c.y == null && Fauna.loaded(c.x, c.z)) { const y = Ground.drop(c.x, c.z, c.h + 30, 14); c.y = y == null ? c.h : Math.max(c.h, y); }
        this.place(m, o[0], o[1] + ((c.y || c.h) - c.h), o[2], dt, 1); m.at = t + i * .37;
      }
    }
  },
  // ---- owls ----
  owlCell(gx, gz) {
    const key = ckey(gx, gz); let c = this.oc.get(key); if (c !== undefined) return c;
    const G = NIGHT.oG, s = this.w.T.s + 5300; c = null;
    if (this.w.readyAt && !this.w.readyAt(gx * G - 32, gz * G - 32, gx * G + G + 32, gz * G + G + 32)) return undefined;
    if (hash2(gx, gz, s) < .6) {
      const T = this.w.T, q = T.q, wl0 = WL; T.q = 0;
      const tr = T.smalls(gx * G, gz * G, gx * G + G - 1, gz * G + G - 1, []).filter(t => t.H >= 14 && !t.palm && t.x >= gx * G && t.x < gx * G + G && t.z >= gz * G && t.z < gz * G + G && !this.home(t.x, t.z));
      T.q = q; WL = wl0;
      if (tr.length >= 3) { tr.sort((a, b) => hash2(a.x, a.z, s + 1) - hash2(b.x, b.z, s + 1)); c = { tr: tr.slice(0, 5).map(t => ({ x: t.x + .5, z: t.z + .5, y: t.y + t.H + .2 })), id: 'owl:' + gx + ':' + gz, hs: Math.floor(hash2(gx, gz, s + 2) * 1e6) }; }
    }
    if (this.oc.size > 3000) this.oc.clear(); this.oc.set(key, c); return c;
  },
  // the round of an owl at moment t: the tree of each slot, the flight to it, a drop for a mouse now and then → o [x, y, z, flying, hoot]
  owlAt(c, t, o) {
    const S = NIGHT.oSlot, n = Math.floor(t / S), u = t - n * S, L = c.tr, a = L[Math.floor(hash2(n - 1, c.hs, 54) * L.length)], b = L[Math.floor(hash2(n, c.hs, 54) * L.length)];
    const fl = Math.max(4, Math.hypot(b.x - a.x, b.z - a.z) / 6);   // glides at about 6 cells a second
    if (u < fl) { const e = u / fl, s = e * e * (3 - 2 * e); o[0] = lerp(a.x, b.x, s); o[2] = lerp(a.z, b.z, s); o[1] = lerp(a.y, b.y, s) - Math.sin(Math.PI * e) * 3; o[3] = 1; o[4] = 0; return o; }
    o[0] = b.x; o[1] = b.y; o[2] = b.z; o[3] = 0; o[4] = (u - fl) % 13 < .1 ? 1 : 0;
    if (hash2(n, c.hs, 55) < .35 && u > fl + 8 && u < fl + 20) {   // a mouse in the grass below: down and back up
      const e = (u - fl - 8) / 12, an = hash2(n, c.hs, 56) * TAU, gx = b.x + Math.cos(an) * 7, gz = b.z + Math.sin(an) * 7, gy = this.probe(gx, gz).h + .3, d = Math.sin(Math.PI * e);
      o[0] = lerp(b.x, gx, d); o[2] = lerp(b.z, gz, d); o[1] = lerp(b.y, gy, Math.pow(d, .7)); o[3] = e < .35 || e > .62 ? 1 : 0; o[4] = 0;
    }
    return o;
  },
  owls(p, t, dt, k) {
    const G = NIGHT.oG, R = NIGHT.oR, o = [0, 0, 0, 0, 0];
    for (let gz = Math.floor((p.z - R) / G); gz <= Math.floor((p.z + R) / G); gz++) for (let gx = Math.floor((p.x - R) / G); gx <= Math.floor((p.x + R) / G); gx++) {
      const c = this.owlCell(gx, gz); if (!c || hash2(c.hs, 1, 57) > k * 1.2 || Math.hypot(c.tr[0].x - p.x, c.tr[0].z - p.z) > R) continue;
      const m = this.keep(c.id, 'owl'); if (!m) return;
      for (const r of c.tr) if (!r.ok && Fauna.loaded(r.x, r.z)) { const y = Nest.top(r.x, r.y, r.z); r.ok = 1; if (y != null) r.y = y + .05; }   // on the crown as it was drawn, not as it was planned
      this.owlAt(c, t, o); this.place(m, o[0], o[1], o[2], dt, o[3]); m.inst.act = m.gait; m.at = t;
      if (o[4] && !m.hoot && Math.hypot(m.x - p.x, m.z - p.z) < 90) Sfx.animal('owl', m); m.hoot = o[4];
    }
  },
  update(dt, p, on) {
    if (!this.w || !on) { this.drop(); return; }
    const h = Life.h, t = this.t = this.clock(), e = Sim.eye(p), rain = Wx.at(e.x, e.z, 1);
    this.dark = this.nightOf(h); this.seen.clear();
    // fireflies: warm dry nights until about two; most of them in the first hour
    const fk = (h >= 20 ? sstep(20.6, 21.4, h) : h < 4 ? 1 - sstep(1.2, 2.6, h) : 0) * (1 - sstep(.1, .3, rain));
    if (fk > 0) this.flies(e, t, fk); else this.flyN = 0;
    const bk = this.batsOut(h) * (1 - sstep(.3, .6, rain)); if (bk > 0) this.bats(e, t, dt, bk);
    if (this.dark > .5) this.owls(e, t, dt, 1);
    if (this.mem.size > this.seen.size) { for (const [k, c] of this.mem) if (!this.seen.has(k)) { this.mem.delete(k); const i = Fauna.list.indexOf(c); if (i >= 0) Fauna.list.splice(i, 1); } }
  },
};

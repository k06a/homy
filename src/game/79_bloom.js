// ---------- pollination: bees from the hives of the land carry the bloom; fields far from hives give less ----------
// A generator of the seed and the clock like the farming year (79_farm.js) it feeds:
//   yield(T, gx, gz) — how well a field plot is pollinated, 0 … 1: wild pollinators give a little everywhere, each wild hive
//     (Terr.lairs 'hive') within BLOOM.R adds the more the nearer it is. Sunflowers set seed only in the heads that were pollinated:
//     a ripe field far from hives stands with many pale empty heads (Farm.plant), and its card says how much it got.
//   The bees themselves (Fauna members of their own, like the night life): by day, out of rain, every hive near the player sends a few
//     bees out and back on rounds of BLOOM.P seconds, each round to a field in bloom in reach (sunflowers in flower, lavender, a hay
//     meadow) or to the wild flowers around; where a bee is is a function of the hive, the bee and the clock. Butterflies flutter over
//     the fields in bloom.
const BLOOM = { R: 400, wild: .35, P: 36, bees: 5, near: 120, reach: 180, flies: 4, fR: 90 };
const Bloom = {
  w: null, ys: new Map(), tg: new Map(), mem: new Map(), seen: new Set(), n: 0,
  reset(w) { this.w = w; this.ys = new Map(); this.tg = new Map(); this.drop(); },
  drop() { if (this.mem.size) Fauna.list = Fauna.list.filter(c => c.ext !== this); this.mem.clear(); },
  hives(T, x, z, R) { return T.lairs0(x - R, z - R, x + R, z + R, []).filter(l => l.kind === 'hive'); },
  // how well the plot (gx, gz) of the field grid is pollinated
  yield(T, gx, gz) {
    const key = ckey(gx, gz), c = this.ys.get(key); if (c !== undefined && this.yT === T) return c; if (this.yT !== T) { this.ys = new Map(); this.yT = T; }
    const R = BLOOM.R, x = gx * 64 + 33 - Field.sh(T, gz), z = gz * 112 + 57, q = T.q, wl0 = WL; T.q = 0;
    let s = 0; for (const l of this.hives(T, x, z, R)) s += Math.max(0, 1 - Math.hypot(l.x - x, l.z - z) / R);
    T.q = q; WL = wl0; const y = BLOOM.wild + (1 - BLOOM.wild) * Math.min(1, s);
    if (this.ys.size > 4000) this.ys.clear(); this.ys.set(key, y); return y;
  },
  // is the cell of a field in bloom now (bees come to it)
  blooms(T, x, z, t) { const o = Farm.at(T, x, z, t), k = o.k; return k === 3 ? o.st === 5 && o.g < .5 : k === 4 ? o.st === 0 || o.st === 4 && o.g > .4 : k === 6 ? o.st === 0 || o.st === 4 && o.g > .5 : false; },
  // where bee i of hive l goes on round r: a field cell in bloom in reach, else a spot of wild flowers near the hive
  target(l, i, r, T) {
    const w = this.w, s = w.T.s, H = k => hash2(l.seed & 0xffff, i * 977 + r, s + 960 + k), R = BLOOM.reach;
    for (let t = 0; t < 4; t++) {
      const a = H(t) * TAU, d = 30 + H(10 + t) * (R - 30), x = Math.floor(l.x + Math.cos(a) * d), z = Math.floor(l.z + Math.sin(a) * d);
      const o = Farm.plot(this.w.T, x, z, {}); if (Farm.field(o.gx, o.gz) && this.blooms(this.w.T, x, z, T)) return [x, z, 1];
    }
    const a = H(20) * TAU, d = 12 + H(21) * 50; return [l.x + Math.cos(a) * d, l.z + Math.sin(a) * d, 0];
  },
  // where bee i of hive l is at clock t (seconds): out of the hole, a while from flower to flower at its target, back
  beeAt(l, i, t, T, key) {
    const F = BLOOM, dc = [1, 0, -1, 0][l.d], ds = [0, 1, 0, -1][l.d], hx = l.x + dc * 1.6 + .5, hz = l.z + ds * 1.6 + .5, hy = l.y + 4.5;
    const u = (t + i * F.P / F.bees) / F.P, r = Math.floor(u), f = u - r; key = key || 'bee:' + l.key + ':' + i;
    let tk = this.tg.get(key);
    if (!tk || tk.r !== r) {
      Night._wait = 0; const g = this.target(l, i, r, T), pr = Night.probe(g[0], g[1]);
      tk = { r, x: g[0], z: g[1], y: Math.max(pr.h, pr.wl) + (g[2] ? 3.2 : 1.6), fl: g[2] };
      if (!Night._wait) { if (this.tg.size > 600) this.tg.clear(); this.tg.set(key, tk); }
    }
    if (f < .3 || f > .7) { const k = f < .3 ? f / .3 : (1 - f) / .3, e = k * k * (3 - 2 * k); return [hx + (tk.x - hx) * e, hy + (tk.y - hy) * e + Math.sin(Math.PI * e) * 6, hz + (tk.z - hz) * e]; }
    const q = (f - .3) / .4, a = q * 9 + i; return [tk.x + Math.cos(a) * 1.4 + Math.sin(a * 2.3) * .6, tk.y + .4 * Math.abs(Math.sin(a * 2)), tk.z + Math.sin(a * 1.3) * 1.4];
  },
  keep(key, id) { return Night.keep.call(this, key, id); },
  update(dt, p, on) {
    const w = this.w; this.seen.clear(); this.n = 0;
    if (!w || !on || Life.h < 8 || Life.h > 19.5 || Wx.r > .3 || Wx.snow > .5) { this.drop(); return; }
    if (w.readyAt && !w.readyAt(p.x - 300, p.z - 300, p.x + 300, p.z + 300)) return;
    if (!w.T.lairsTold(p.x - BLOOM.near, p.z - BLOOM.near, p.x + BLOOM.near, p.z + BLOOM.near)) return;   // (the hives are homes: a worker tells where they are)
    const t = Night.clock(), T = Life.T, s = w.T.s, F = BLOOM;
    // bees: out, a while at the flowers, back
    for (const l of this.hives(w.T, p.x, p.z, F.near)) {
      if (!Fauna.loaded(l.x, l.z)) continue;
      for (let i = 0; i < F.bees; i++) {
        const key = 'bee:' + l.key + ':' + i, o = this.beeAt(l, i, t, T, key), b = this.keep(key, 'bee'); if (!b) continue;
        Night.place(b, o[0], o[1], o[2], dt, true); b.at += dt; this.n++;
      }
    }
    // butterflies over the fields in bloom around
    {
      const R = F.fR;
      for (let gz = Math.floor((p.z - R) / 112); gz <= Math.floor((p.z + R) / 112); gz++) for (let gx = Math.floor((p.x - R + 32) / 64); gx <= Math.floor((p.x + R + 32) / 64); gx++) {
        const k = Farm.field(gx, gz); if (!k || k === 1 || k === 2 || k === 5) continue; const x0 = gx * 64 + 2 - Field.sh(w.T, gz), z0 = gz * 112 + 2;
        if (!this.blooms(w.T, x0 + 31, z0 + 55, T) || !Fauna.loaded(x0 + 31, z0 + 55)) continue;
        for (let i = 0; i < F.flies; i++) {
          const H = j => hash2(gx * 7 + i, gz, s + 970 + j), a = t * (.11 + .05 * H(0)) + H(1) * TAU, cx = x0 + 8 + H(2) * 46, cz = z0 + 10 + H(3) * 90;
          const x = cx + Math.cos(a) * 9 + Math.sin(a * 3.1) * 2, z = cz + Math.sin(a * 1.4) * 14, gy = Night.probe(x, z).h, y = gy + 3.5 + 1.5 * Math.sin(a * 5) + (k === 3 ? 4 : 0);
          if (Math.hypot(x - p.x, z - p.z) > R) continue; const b = this.keep('fly:' + gx + ':' + gz + ':' + i, 'butterfly'); if (!b) continue;
          Night.place(b, x, y, z, dt, true); b.at += dt; this.n++;
        }
      }
    }
    if (this.mem.size > this.seen.size) for (const [k, c] of this.mem) if (!this.seen.has(k)) { this.mem.delete(k); const i = Fauna.list.indexOf(c); if (i >= 0) Fauna.list.splice(i, 1); }
  },
};

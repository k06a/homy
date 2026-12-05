// ---------- nests: eggs that hatch by the clock of the world ----------
// A generator like the night life (72_night.js): a cell of the land gives from the seed whether a nest is there, where (on the top of a
// tree of the generator, or in the grass of a shore), whose it is and how many eggs it gets; what is in it at a moment is a function of
// the world clock (Life.T, hours) alone, so every device and every visit sees the same brood at the same hour. Nothing is saved.
// The year of a nest is NEST.C days: it is built, the eggs are laid one a morning-ish, a parent sits on them, they hatch one after
// another at hours known in advance (the last minutes before, an egg rocks), the chicks grow and beg whenever a parent comes back
// with food, then they leave one by one (songbirds fly off, ducklings walk down to the water) and the nest stands empty for a while.
// Songbird nests sit in the crowns of trees, duck nests in the grass at the edge of still water.
const NEST = { G: 44, R: 80, C: 6, build: .7, lay: .7, sit: 1.25, hatch: 3.8, step: .045, fledge: 5.35, gone: 5.7, trip: 70 };
const NEST_KIND = {
  song: { bird: 'sparrow', egg: [150, 205, 225], egg2: [100, 150, 175], chick: [205, 190, 150], gape: [250, 190, 40], twig: [110, 84, 56], n: [3, 5], R: .62 },
  duck: { bird: 'duck', egg: [228, 220, 190], egg2: [200, 190, 160], chick: [236, 206, 80], gape: [230, 140, 40], twig: [150, 130, 80], n: [5, 8], R: .9 },
};
const Nest = {
  w: null, cells: new Map(), mem: new Map(), seen: new Set(), said: new Map(), near: null, n: 0,
  reset(w) { this.w = w; this.cells = new Map(); this.said = new Map(); this.drop(); },
  drop() { if (this.mem.size) Fauna.list = Fauna.list.filter(c => c.ext !== this); this.mem.clear(); },
  cell(gx, gz) {
    const key = ckey(gx, gz); let c = this.cells.get(key); if (c !== undefined) return c;
    const G = NEST.G, T = this.w.T, s = T.s + 5400, H = k => hash2(gx, gz, s + k); c = null;
    if (H(0) < .7) {
      const q = T.q, wl0 = WL; T.q = 0;
      const tr = T.smalls(gx * G, gz * G, gx * G + G - 1, gz * G + G - 1, []).filter(t => t.H >= 9 && t.H <= 40 && !t.palm && t.x >= gx * G && t.x < gx * G + G && t.z >= gz * G && t.z < gz * G + G && !Night.home(t.x, t.z));
      if (tr.length) { const t = tr[Math.floor(H(1) * tr.length)]; c = { k: 'song', x: t.x + .5, z: t.z + .5, y0: t.y + t.H, ground: 0 }; }
      else if (H(2) < .75) for (let i = 0; i < 4 && !c; i++) {   // no tree: a duck's nest in the grass right at still water, found by walking a line to the shore
        let x = (gx + .1 + .8 * H(10 + i)) * G, z = (gz + .1 + .8 * H(30 + i)) * G, prev = null, px = 0, pz = 0, po = null; const a = H(50 + i) * TAU, dx = Math.cos(a) * 2, dz = Math.sin(a) * 2;
        for (let j = 0; j < 16 && !c; j++, x += dx, z += dz) {
          const X = Math.floor(x), Z = Math.floor(z), o = Night.probe(X, Z), wet = o.h < o.wl - .5;
          if (prev !== null && prev !== wet) {
            const [lx, lz, l] = wet ? [px, pz, po] : [X, Z, o];
            if (lx >= gx * G && lx < gx * G + G && lz >= gz * G && lz < gz * G + G && l.h >= l.wl && l.h < l.wl + 2 && !l.rk && !l.pool && l.b !== 1 && l.b !== 2 && !Night.home(lx, lz) && l.flat <= 0) c = { k: 'duck', x: lx + .5, z: lz + .5, y0: l.h, ground: 1 };
          }
          prev = wet; px = X; pz = Z; po = o;
        }
      }
      T.q = q; WL = wl0;
      if (c) { const K = NEST_KIND[c.k]; c.n = K.n[0] + Math.floor(H(3) * (K.n[1] - K.n[0] + 1)); c.off = H(4) * NEST.C; c.hs = Math.floor(H(5) * 1e6); c.id = 'nest:' + gx + ':' + gz; c.y = null; c.a = H(6) * TAU; }
    }
    if (this.cells.size > 4000) this.cells.clear(); this.cells.set(key, c); return c;
  },
  // the day of the nest's year at world time T (hours): 0 … NEST.C
  age(c, T) { const u = (T / 24 + c.off) % NEST.C; return u < 0 ? u + NEST.C : u; },
  // what is in the nest at age u: { built 0…1, eggs, rock (the egg that is about to hatch), chicks, size, left (gone), sit, gone }
  state(c, u) {
    const N = NEST, o = { built: Math.min(1, u / N.build), eggs: 0, rock: -1, chicks: 0, size: 0, left: 0, sit: 0, empty: u >= N.gone };
    if (u >= N.gone) { o.built = 1; return o; }
    const hatched = i => N.hatch + i * N.step;
    if (u >= N.lay) { const laid = Math.min(c.n, 1 + Math.floor((u - N.lay) / ((N.sit - N.lay) / c.n))); for (let i = 0; i < laid; i++) { if (u >= hatched(i)) o.chicks++; else { o.eggs++; if (u > hatched(i) - .03) o.rock = i; } } }
    o.sit = u >= N.sit && o.eggs ? 1 : 0;
    if (o.chicks) { o.size = sstep(N.hatch, N.fledge, u); if (u >= N.fledge) o.left = Math.min(o.chicks, Math.floor((u - N.fledge) / ((N.gone - N.fledge) / c.n)) + 1); }
    return o;
  },
  // the top of what stands at (x, z) near height y (a crown, the grass): the nest sits on it
  top(x, y, z) { return Ground.top(x, z, y + 10, 26); },
  // a parent away for food: out and back once a trip; → 0 at the nest … 1 the farthest
  away(c, t) { const P = NEST.trip, u = ((t + c.hs % 97) % P) / P; return u < .55 ? 0 : Math.sin(Math.PI * (u - .55) / .45); },
  draw(c, s, t, p) {
    const K = NEST_KIND[c.k], x = c.x, y = c.y, z = c.z, R = K.R, M = Mote;
    // the cup: twigs in a ring, more of them while it is being built
    const tw = K.twig, nt = Math.round(14 * s.built);
    for (let i = 0; i < nt; i++) { const a = c.a + i / 14 * TAU, sh = .8 + .3 * hash2(i, c.hs, 61); M.box(x + Math.cos(a) * R - .14, y, z + Math.sin(a) * R - .14, .28, .22 + .1 * (i & 1), .28, tw[0] * sh | 0, tw[1] * sh | 0, tw[2] * sh | 0, MAT.wood); }
    if (s.built >= 1) M.box(x - R * .7, y - .02, z - R * .7, R * 1.4, .1, R * 1.4, tw[0] * .7 | 0, tw[1] * .7 | 0, tw[2] * .7 | 0, MAT.wood);
    const slot = i => { const a = c.a + 1 + i * 2.4, r = R * (.15 + .32 * ((i * .37) % 1)); return [x + Math.cos(a) * r, z + Math.sin(a) * r]; };
    let k = 0;
    for (let i = 0; i < s.eggs + s.chicks; i++) {
      if (i < s.chicks) {   // the chicks, hatched first; the ones that left are gone
        if (i < s.left) continue; const [cx, cz] = slot(k++), sz = .2 + .16 * s.size, beg = c.feed > .9 ? Math.max(0, Math.sin(t * 9 + i)) : 0;
        M.box(cx - sz / 2, y + .08, cz - sz / 2, sz, sz * .9, sz, K.chick[0], K.chick[1], K.chick[2], MAT.fabric);
        M.box(cx - .05, y + .08 + sz * .9, cz - .05, .1, .06 + .12 * beg, .1, K.gape[0], K.gape[1], K.gape[2], MAT.plain);   // a gaping beak when a parent is back
      } else {
        const [ex, ez] = slot(k++), rock = s.rock === i ? .05 * Math.sin(t * 14) : 0, e = K.egg;
        M.box(ex - .11 + rock, y + .08, ez - .11, .22, .26, .22, e[0], e[1], e[2], MAT.plain); M.box(ex - .05 + rock, y + .2, ez - .11, .1, .06, .02, K.egg2[0], K.egg2[1], K.egg2[2], MAT.plain);
      }
    }
    // the chicks that left: songbirds flutter off over a few seconds, ducklings walk down to the water in a line
    if (s.left && s.left <= s.chicks) {
      const u = this.age(c, Life.T), per = (NEST.gone - NEST.fledge) / c.n, f = ((u - NEST.fledge) % per) / per;
      if (f < .5) { const e = f / .5, a = c.a + s.left * 1.3, d = e * (c.k === 'duck' ? 5 : 9), sz = .34;
        M.box(x + Math.cos(a) * d - sz / 2, y + (c.k === 'duck' ? 0 : 3 * Math.sin(Math.PI * e) + e * 2), z + Math.sin(a) * d - sz / 2, sz, sz * .9, sz, K.chick[0], K.chick[1], K.chick[2], MAT.fabric); }
    }
  },
  // a parent bird (an item, drawn by Fauna): on the eggs while it sits, out for food and back while there are chicks
  parent(c, s, t, dt) {
    if (!(s.sit || s.chicks > s.left) || s.empty) return;
    const m = Night.keep.call(this, c.id, NEST_KIND[c.k].bird); if (!m) return;
    const a = s.sit ? 0 : this.away(c, t), an = c.a + (c.hs % 628) / 100 + Math.floor(t / NEST.trip), D = c.k === 'duck' ? 6 : 14;
    c.feed = s.chicks > s.left && a < .05 && ((t + c.hs % 97) % NEST.trip) / NEST.trip < .2 ? 1 : 0;
    const x = c.x + Math.cos(an) * D * a, z = c.z + Math.sin(an) * D * a, y = c.y + .05 + (c.k === 'duck' ? 0 : 4 * a);
    Night.place.call(this, m, x, y, z, dt, a > .02 && c.k !== 'duck'); m.at = t; if (!(a > .02)) m.yaw = c.a + 1.2;
  },
  // a word to the player who comes up to a nest: what is in it and when the eggs will hatch (once per nest and stage)
  tell(c, s, u) {
    const key = c.id, st = s.empty ? 0 : s.eggs && !s.chicks ? 1 : s.eggs ? 2 : s.chicks > s.left ? 3 : 0; if (!st || this.said.get(key) === st) return; this.said.set(key, st);
    const hrs = Math.max(1, Math.round((NEST.hatch - u) * 24));
    if (st === 1) toast(tr('🪺 Гнездо, в нём {0## яйцо|# яйца|# яиц|# яйца}. Птенцы вылупятся примерно через {1## час|# часа|# часов|# часа}', '🪺 A nest with {0## egg|# eggs} in it. The chicks will hatch in about {1## hour|# hours}', s.eggs, hrs), 3500);
    else if (st === 2) toast(tr('🐣 Птенцы вылупляются прямо сейчас!', '🐣 The chicks are hatching right now!'), 3000);
    else toast(tr('🐥 В гнезде {0## птенец|# птенца|# птенцов|# птенца}: ждут, когда родитель принесёт корм', '🐥 {0## chick|# chicks} in the nest, waiting for a parent to bring food', s.chicks - s.left), 3200);
  },
  keep(key, id) { return Night.keep.call(this, key, id); },
  update(dt, p, on) {
    if (!this.w || !on) { this.drop(); return; }
    const G = NEST.G, R = NEST.R, e = Sim.eye(p), t = Night.clock(), T = Life.T, t0 = now(), bud = !IN_WORKER && typeof LodPool !== 'undefined' && LodPool.ok ? 2 : 1e9;
    this.seen.clear(); this.n = 0; this.near = null;
    if (this.w.readyAt && !this.w.readyAt(e.x - R, e.z - R, e.x + R, e.z + R)) return;
    let over = false;
    for (let gz = Math.floor((e.z - R) / G); gz <= Math.floor((e.z + R) / G); gz++) for (let gx = Math.floor((e.x - R) / G); gx <= Math.floor((e.x + R) / G); gx++) {
      const k0 = gx + ',' + gz;
      if (over && !this.mem.has(k0)) continue;
      const c = this.cell(gx, gz); if (!c) continue; const d = Math.hypot(c.x - e.x, c.z - e.z); if (d > R) continue;
      if (c.y == null) {
        if (over || !Fauna.loaded(c.x, c.z)) continue;
        const y = this.top(c.x, c.y0, c.z); if (y == null) continue; c.y = y;
        if (now() - t0 > bud) over = true;
      }
      const u = this.age(c, T), s = this.state(c, u); if (s.built <= 0) continue;
      this.n++; this.draw(c, s, t, p); this.parent(c, s, t, dt);
      if (Math.hypot(c.x - p.x, c.z - p.z) < 4.5 && Math.abs(c.y - p.y) < 9) { this.near = c; this.tell(c, s, u); }
      if (!over && now() - t0 > bud) over = true;
    }
    if (!over && this.mem.size > this.seen.size) { for (const [k, c] of this.mem) if (!this.seen.has(k)) { this.mem.delete(k); const i = Fauna.list.indexOf(c); if (i >= 0) Fauna.list.splice(i, 1); } }
  },
};

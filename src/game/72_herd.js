// ---------- wild herds: deer, horses, bison, antelope, zebras, reindeer that graze, move and flee as one ----------
// A generator plus the flock rules of 72_flock.js. The land is cut into big cells (HERD.G); a cell gives, from the seed alone, the herd that
// lives in it: the species that fits its biome, its size, and a round of grazing grounds (stops) with pauses. Where the herd's grounds are
// at a moment (its anchor) is a function of the world clock (Life.T) only, so nothing is saved and nobody is simulated out of sight.
// Around the player the members come to life as a flock (Flock.tick): they graze in small steps, keep together, follow the anchor,
// and run from players, from moving cars and from the alarms of other animals (Etho, when it is there) together, the alarm spreading
// from neighbour to neighbour. Afterwards they calm down and drift back to their grounds.
const HERD = { G: 512, R: 380, MAX: 64, v: 46, net: 500 };
// biome (BIOMES order) → the species that live there and how likely each is
const HERD_BIO = [
  [['horse', 1], ['deer', 1], ['bison', .6]],   // meadow
  [['reindeer', 1]],                           // snow
  [['antelope', .6]],                          // desert
  [['zebra', .5], ['deer', .4]],               // tropic
  [['deer', 1.2], ['bison', .5]],              // autumn
  [['deer', 1]],                               // sakura
  [['antelope', 1.2], ['zebra', 1]],           // savanna
  [['deer', .5]],                              // swamp
  [['deer', .4]],                              // mushroom
];
// how many in a herd and how big a share of the cells have one
const HERD_N = { horse: [5, 9], deer: [4, 8], bison: [8, 14], reindeer: [8, 14], antelope: [8, 14], zebra: [6, 11] };

const Herd = {
  w: null, cells: new Map(), live: new Map(), scanT: 0, n: 0, netT: 0, _o: [0, 0], left: -1,
  reset(w) { this.w = w; this.cells = new Map(); for (const g of this.live.values()) this.sleep(g); this.live = new Map(); this.scanT = .5; this.n = 0; this.left = -1; },
  on() { return !!this.w && this.w.inf && Fauna.on('wild'); },
  // ---- the generator ----
  // The herd of a cell is a fact of the seed (Facts, 32_land.js): a worker works it out, because the grounds of a herd are asked of the
  // generator far beyond the land the page holds, and one such question makes the roads and the villages of a region (0.2 s and more).
  // → the herd, null where there is none, undefined while the answer is on its way
  cell(gx, gz) {
    const key = ckey(gx, gz); let c = this.cells.get(key); if (c !== undefined) return c;
    const r = Facts.get('herd', gx, gz); if (r === undefined) return undefined;
    c = r && Lib.byId[r.sp] ? Object.assign({}, r, { it: Lib.byId[r.sp], mem: [], G: null }) : null;
    if (this.cells.size > 2000) this.cells.clear(); this.cells.set(key, c); return c;
  },
  // the record of the herd of a cell as plain data, from a generator alone (any thread: no model, no land, no plan of a settlement)
  spec(T, gx, gz) { const q = T.q, w0 = WL; T.q = 0; try { return this.make(gx, gz, T); } finally { T.q = q; WL = w0; } },   // always at full detail
  // dry open land a herd can stand on: not in a town, a lot, a pool, a pen; nothing under the sea level
  ground(x, z, T = this.w.T) {
    const h = T.at(x, z);
    if (h < T.wl + 1 || T.flat > 0 || T.pool || T.rk || T.lf > 1 || T.f > .75) return null;
    if (x > -40 && z > -40 && x < T.lx + 40 && z < T.lz + 40) return null;
    if (T.penNear && T.penNear(x, z, 12)) return null;
    return h;
  },
  // no ground of a herd lies on a way of vehicles or within the spread of the herd from one (Ground.drive; a herd crosses a road between
  // two grounds, it never grazes on one: docs/ARCHITECTURE.md, "A way of vehicles is crossed, never lived on")
  // (asked of the generator alone, so every thread and every device gets the same herd: a settlement counts by its disc, not its plan)
  way(x, z, T = this.w.T) {
    const st = typeof Settle !== 'undefined' && Settle.on && Settle.at(T, x, z); if (st && Math.hypot(st.x - x, st.z - z) < st.R + 14) return true;
    if (Ground.drive(x, z, T)) return true; for (let k = 0; k < 8; k++) if (Ground.drive(x + Math.cos(k * TAU / 8) * 14, z + Math.sin(k * TAU / 8) * 14, T)) return true; return false;
  },
  // (T0: a generator of another thread, Herd.spec: the record without the model, which only the page has)
  make(gx, gz, T0) {
    const G = HERD.G, T = T0 || this.w.T, s = T.s + 5300, H = k => hash2(gx, gz, s + k);
    if (H(0) > .45) return null;
    const pts = [], bc = new Array(BIOMES.length).fill(0);
    for (let i = 0; i < 10; i++) {
      const x = (gx + .15 + H(10 + i) * .7) * G, z = (gz + .15 + H(30 + i) * .7) * G, h = this.ground(x, z, T);
      if (h != null && !this.way(x, z, T)) { pts.push({ x, z, h }); bc[T.b]++; }
    }
    if (pts.length < 3) return null;
    let b = 0; for (let i = 1; i < bc.length; i++) if (bc[i] > bc[b]) b = i;
    const L = HERD_BIO[b] || HERD_BIO[0]; let tot = 0; for (const e of L) tot += e[1];
    let u = H(50) * tot, sp = L[L.length - 1][0]; for (const e of L) { u -= e[1]; if (u <= 0) { sp = e[0]; break; } }
    const it = T0 ? null : Lib.byId[sp]; if (!T0 && !it) return null;
    // the grounds in order around their middle; a way between two of them must stay on dry land
    let mx = 0, mz = 0; for (const p of pts) { mx += p.x / pts.length; mz += p.z / pts.length; }
    pts.sort((p, q) => Math.atan2(p.z - mz, p.x - mx) - Math.atan2(q.z - mz, q.x - mx));
    const dry = (p, q) => { const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 12); for (let i = 1; i < n; i++) if (this.ground(lerp(p.x, q.x, i / n), lerp(p.z, q.z, i / n), T) == null) return false; return true; };
    const st = Math.floor(H(60) * pts.length), P = [pts[st]];
    for (let i = 1; i < pts.length && P.length < 5; i++) { const p = pts[(st + i) % pts.length]; if (dry(P[P.length - 1], p)) P.push(p); }
    const seq = P.length > 2 && !dry(P[P.length - 1], P[0]) ? P.concat(P.slice(1, -1).reverse()) : P, m = seq.length;   // no way round: there and back
    const N = HERD_N[sp] || [5, 9], g = { id: gx + ':' + gz, gx, gz, it, sp, X: seq.map(p => p.x), Z: seq.map(p => p.z), seg: [], T: 0, mem: [], G: null,
      n: N[0] + Math.floor(H(70) * (N[1] - N[0] + 1)), hs: Math.floor(H(71) * 1e6) >>> 0, grp: -(1e6 + (Math.floor(H(72) * 1e6) | 0)), al: 0 };
    let t = 0; mx = 0; mz = 0;
    for (let i = 0; i < m; i++) {
      const p = seq[i], q = seq[(i + 1) % m], mv = m > 1 ? Math.max(.3, Math.hypot(q.x - p.x, q.z - p.z) / HERD.v) : 0;
      g.seg.push({ t0: t, gz: lerp(1, 3.5, H(80 + i)), mv }); t += g.seg[i].gz + mv; mx += p.x / m; mz += p.z / m;
    }
    g.T = t; g.ph = H(90) * t; g.cx = mx; g.cz = mz; g.R = 0; for (const p of seq) g.R = Math.max(g.R, Math.hypot(p.x - mx, p.z - mz));
    return g;
  },
  // the herd's grounds at the hour t (game hours) → out; returns 1 while it grazes at a stop
  at(g, t, out) {
    const m = g.X.length; if (m === 1) { out[0] = g.X[0]; out[1] = g.Z[0]; return 1; }
    let u = (t + g.ph) % g.T; if (u < 0) u += g.T;
    let i = 0; while (i < m - 1 && u >= g.seg[i + 1].t0) i++;
    const s = g.seg[i], j = (i + 1) % m, k = clamp((u - s.t0 - s.gz) / s.mv, 0, 1), e = k * k * (3 - 2 * k);
    out[0] = lerp(g.X[i], g.X[j], e); out[1] = lerp(g.Z[i], g.Z[j], e); return k <= 0 ? 1 : 0;
  },
  // ---- who is around the player ----
  scan(e) {
    const R = Sim.r(HERD.R), G = HERD.G, o = this._o;
    for (const g of [...this.live.values()]) { this.at(g, Life.T, o); if (Math.hypot(o[0] - e.x, o[1] - e.z) > R + 160 && Math.hypot(g.G.mx - e.x, g.G.mz - e.z) > R + 160) this.sleep(g); }
    const near = []; let left = 0; Facts.begin();
    for (let gz = Math.floor((e.z - R) / G) - 1; gz <= Math.floor((e.z + R) / G) + 1; gz++) for (let gx = Math.floor((e.x - R) / G) - 1; gx <= Math.floor((e.x + R) / G) + 1; gx++) {
      // (a cell not known yet is on its way from a worker, three asked at a time; where no worker works the page works out one a scan)
      const g = this.cell(gx, gz); if (g === undefined) { left++; continue; } if (!g || this.live.has(g.id)) continue;
      this.at(g, Life.T, o); g.dp = Math.hypot(o[0] - e.x, o[1] - e.z); if (g.dp < R && this.ready(o[0], o[1], Flock.sp(g.sp).r * (.6 + Math.sqrt(g.n) * 1.1) + 2)) near.push(g);
    }
    this.left = left; if (left) this.scanT = Math.min(this.scanT, .1);   // cells still on their way: the next look comes soon
    near.sort((a, b) => a.dp - b.dp); for (const g of near) if (this.n + g.n <= HERD.MAX && Lib.warm(g.it)) this.wake(g);   // (a worker draws the model: the scan comes again)
  },
  // are the cells of herds round the player all known (the last scan made the last of them)?
  whole() { return this.left === 0; },
  // the land is built all round the place where the herd comes to life (an animal put on a column that is not there yet would be lost)
  ready(x, z, r) { for (let i = 0; i < 9; i++) { const a = i * TAU / 8, d = i < 8 ? r : 0; if (!Fauna.loaded(x + Math.cos(a) * d, z + Math.sin(a) * d)) return false; } return true; },
  wake(g) {
    const it = g.it; if (it.state !== 2) return;
    const o = this._o; this.at(g, Life.T, o);
    const S = Flock.sp(g.sp), R = RNG((g.hs ^ Math.floor(Life.T) * 2654435761) >>> 0), a0 = R() * TAU;
    g.mem = [];
    for (let i = 0; i < g.n; i++) {
      const a = a0 + i * 2.4, r = S.r * (.6 + Math.sqrt(i) * 1.1), x = o[0] + Math.cos(a) * r, z = o[1] + Math.sin(a) * r;
      const y = Spawn.life(it, x, z); if (y == null) continue;   // on a dry floor of its own column, free for its body (71_spawn.js)
      const c = Fauna.make(it, x, y, z, R() * TAU, null, false); c.hd = g; c.nid = 0; c.grp = g.grp; c.lead = g.mem.length === 0 ? 1 : 0; c.pit = 0;
      Flock.join(c, i, g.hs); g.mem.push(c);
    }
    if (!g.mem.length) return;
    g.G = { m: g.mem, sp: S, t: 0, acc: 0, gx: o[0], gz: o[1], gr: S.r * (1.5 + Math.sqrt(g.mem.length)), thr: [], bolt: 1, mx: o[0], mz: o[1], pass: (c, x, z) => this.pass(c, x, z), keep: c => 1 - c.al };
    g.tap = (c, mode) => this.tap(g, c, mode);
    this.live.set(g.id, g); this.n += g.mem.length;
  },
  sleep(g) {
    if (g.mem.length) { const gone = new Set(g.mem); Fauna.list = Fauna.list.filter(c => !gone.has(c)); }
    this.n -= g.mem.length; g.mem = []; this.live.delete(g.id);
  },
  // where a hoof may go: the land, as for any animal, but not into the water
  pass(c, x, z) {
    const y0 = c.y; c.y = c.sy != null ? c.sy : c.y; const y = Nav.foot(c, x, z); c.y = y0;
    if (y == null || Fauna.water(x, y, z)) return null;
    return y;
  },
  update(dt, p) {
    const w = this.w; if (!w || w !== Walk.w) return;
    if (!this.on() || !(Lib.done && Lib.loaded >= Lib.total)) { if (this.live.size) for (const g of [...this.live.values()]) this.sleep(g); return; }
    const e = Sim.eye(p); if ((this.scanT -= dt) <= 0) { this.scanT = 1.1; this.scan(e); }
    if (!this.live.size) return;
    const th = this.threats(p), o = this._o;
    for (const g of this.live.values()) {
      const G = g.G; Flock.mid(g.mem, G._m || (G._m = {})); G.mx = G._m.x; G.mz = G._m.z;
      if (!Sim.live(G.mx, G.mz, 60)) continue;
      this.at(g, Life.T, o); G.gx = o[0]; G.gz = o[1];
      const S = G.sp; G.thr.length = 0;
      for (const h of th) { const d = Math.hypot(h.x - G.mx, h.z - G.mz); if (d < h.r + S.see * 2.5 + G.gr) G.thr.push({ x: h.x, z: h.z, r: h.r || S.see * (h.run ? 1.5 : 1), s: h.s }); }
      Flock.run(G, dt);
      for (const c of g.mem) { c.hop = 0; c.pit = 0; }
      let al = 0; for (const c of g.mem) al = Math.max(al, c.al);
      if (al > .6 && g.al <= .6 && Math.hypot(p.x - G.mx, p.z - G.mz) < 90) Sfx.animal && Sfx.animal(g.it.id, g.mem[0]);   // the leader's call as they bolt
      g.al = al;
    }
  },
  // what a herd runs from: players on foot (further when they run or drive), cars that move, the alarms of other animals
  threats(p) {
    const out = this._th || (this._th = []); out.length = 0;
    const T = this.w && this.w.T; if (!Flock.aloft(T, p)) out.push({ x: p.x, z: p.z, r: 0, s: 1, run: (Walk.runK || 0) > 1.2 || !!Walk.ride });
    for (const pl of Net.players.values()) if (pl.c && pl.e && !Flock.aloft(T, pl.c)) out.push({ x: pl.c.x, z: pl.c.z, r: 0, s: 1, run: 0 });
    for (const c of Town.cars) { const v = Math.abs(c.v || 0); if (v > 2 && !c.hide) out.push({ x: c.x, z: c.z, r: 26 + v * 2.2, s: 1 }); }
    if (typeof Etho !== 'undefined' && Array.isArray(Etho.al)) for (const a of Etho.al) if (a && Number.isFinite(a.x) && Number.isFinite(a.z)) out.push({ x: Number.isFinite(a.tx) ? a.tx : a.x, z: Number.isFinite(a.tz) ? a.tz : a.z, r: Math.max(20, a.r || 30), s: .8 });
    return out;
  },
  tap(g, c, mode) {
    const nm = (c.it.meta.emoji || '🐾') + ' ' + c.it.name, n = g.mem.length;
    if (mode === 'del') { for (const m of g.mem) m.al = 1; g.G.thr.push({ x: Walk.p.x, z: Walk.p.z, r: 40, s: 1 }); return toast(tr('{0} — кыш!', '{0} — shoo!', nm)); }
    Sfx.animal(c.it.id, c); toast(tr('{0}: стадо из {1}', '{0}: a herd of {1}', nm, n) + (c.al > .1 ? ' 💨' : ' 🌿'), 1600);
  },
  // ---- multiplayer: every device grows the same herds from the seed and the clock; the host sends where its members are, now and then ----
  netOut(t) {
    if (Net.role !== 'host' || !Net.players.size || t - this.netT < HERD.net) return; this.netT = t;
    const rows = [];
    for (const g of this.live.values()) {
      let near = false; for (const pl of Net.players.values()) if (pl.to && Math.abs(pl.to[1] - g.G.mx) < 300 && Math.abs(pl.to[3] - g.G.mz) < 300) { near = true; break; }
      if (!near) continue; const a = [g.gx, g.gz];
      for (const c of g.mem) a.push(Math.round(c.sx * 10), Math.round(c.sz * 10), Math.round(c.al * 9));
      rows.push(a);
    }
    if (rows.length) Net.cast({ t: 'hdr', r: rows });
  },
  netIn(o) {
    if (!this.w || !Array.isArray(o.r) || o.r.length > 64) return;
    for (const a of o.r) {
      if (!Array.isArray(a) || a.length < 2 || !a.every(Number.isFinite)) continue; const g = this.live.get((a[0] | 0) + ':' + (a[1] | 0)); if (!g) continue;
      for (let i = 0; i < g.mem.length && 2 + i * 3 + 2 < a.length; i++) {
        const c = g.mem[i], x = a[2 + i * 3] / 10, z = a[3 + i * 3] / 10, d = Math.hypot(x - c.sx, z - c.sz);
        const k = d > 8 ? 1 : .3; c.sx += (x - c.sx) * k; c.sz += (z - c.sz) * k; if (k === 1) { c.ox = c.x = c.sx; c.oz = c.z = c.sz; }
        c.al = Math.max(c.al, a[4 + i * 3] / 9);
      }
    }
  },
};
Facts.kind('herd', (T, gx, gz) => Herd.spec(T, gx, gz));

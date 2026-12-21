// ---------- water life: fish, sea animals, water birds ----------
// A generator, not a simulation. The water is cut into cells on two scales (the open sea on the coarse one); a cell gives, from the seed alone,
// the groups that live in it: the species that fits its water (still, running, sea; depth; climate), the stops of its route and the size of the group.
// Where every animal is at a moment is a function of the clock of the water (Aqua.t) only, so nothing but that clock is saved
// and nobody has to be simulated out of sight. The life of a species is put together from separate small rule sets (animal.aq, see build/items/95_aqua.mjs):
//   route     — a closed tour over the stops through water that is deep enough, with pauses at the stops
//   formation — every member is on the same route a little later and a little aside: a school, a pod, ducklings in a line behind the duck
//   layer     — on the surface (riding the real waves of the sea), in the water column, on the bottom, wading, in the air above the water
//   actions   — leaps, up-ending, dives, coming up for air, strikes: windows of the clock chosen by a hash
//   schedule  — hours of rest, on a stop of the route or ashore
//   reactions — the only state there is: fleeing from the player and from hunters, curiosity of dolphins, the alarm that sends resting seals into the water
const AQ_G = [48, 152], AQ_R = [125, 400], AQ_N = [12, 10], AQ_MAX = [120, 40];
// colours of individuals: one of the rows replaces the first slots
const AQ_PAL = {
  reef_fish: [['#f7d038', '#f4f4f0', '#1b1b1f'], ['#2a6ad8', '#f7d038', '#1b3a8a'], ['#f07a28', '#f4f4f0', '#1b1b1f'], ['#8a4ac8', '#f7d038', '#4a2a78'], ['#3ab8a8', '#f4f4f0', '#e84a6a']],
  carp: [['#a8823a', '#e6d39a', '#8a5a2a'], ['#a8823a', '#e6d39a', '#8a5a2a'], ['#f4f0e6', '#f4f0e6', '#e8502a'], ['#e8782a', '#f4e6c8', '#f4f0e6']],
  jellyfish: [['#e7a6d8', '#f4d6ee'], ['#9ad0f0', '#d8eefa'], ['#c8a8f0', '#e8dcfa']],
  starfish: [['#e8703a'], ['#d8443c'], ['#e8a83a'], ['#a858a8']],
};

const Aqua = {
  t: 0, w: null, cells: null, live: new Map(), kinds: null, scanT: 0, thr: [], n: [0, 0], dark: 0, _o: {}, _p: [0, 0], _q: [0, 0],
  reset(w) { this.w = w; this.t = 0; this.cells = [new Map(), new Map()]; this.live = new Map(); this.kinds = null; this.scanT = 1; this.thr = []; this.n = [0, 0]; },
  species() {
    if (!this.kinds) { this.kinds = [[], []]; for (const it of Lib.items) { const a = it.meta && it.meta.animal, q = a && a.aq; if (q && it.state === 2) this.kinds[q.g ? 1 : 0].push(it); } }
    return this.kinds;
  },
  // ---- the generator ----
  // the water at a point: o.d — depth (below 0 — dry land, -99 — not a place for wildlife), o.h — the bottom, o.wl — the water level,
  // o.w — 1 still fresh water, 2 the river, 4 the sea; o.c — 1 cold, 2 temperate, 4 warm
  probe(x, z, o) {
    if (this.w.readyAt && !this.w.readyAt(x, z, x, z)) { o.h = 0; o.wl = WL; o.d = -99; o.wait = 1; this._wait = 1; return o; }
    const T = this.w.T, h = T.at(x, z), wl = T.wl; o.h = h; o.wl = wl; o.wait = 0;
    if (T.pool || T.flat > 0 || (x > -8 && z > -8 && x < T.lx + 8 && z < T.lz + 8)) { o.d = -99; return o; }
    o.d = wl - h; if (o.d > 0) { const b = T.b; o.w = T.sea ? 4 : T.wR && Math.abs(T.rv ? x - T.rx(z) : z - T.river(x)) < 26 ? 2 : 1; o.c = b === 1 ? 1 : b === 2 || b === 3 || b === 6 ? 4 : 2; }
    return o;
  },
  fits(a, p) { return p.d >= a.d[0] && p.d <= a.d[1] && a.w.includes('frs'[p.w >> 1]) && (!a.c || a.c.includes('ctw'[p.c >> 1])); },
  cell(lv, gx, gz) {
    const M = this.cells[lv], key = ckey(gx, gz); let c = M.get(key); if (c !== undefined) return c;
    const G = AQ_G[lv], sp = lv ? 2.2 : 1, cx = (gx + .5) * G, cz = (gz + .5) * G, he = .5 * sp * G + 64;
    if (this.w.readyAt && !this.w.readyAt(cx - he, cz - he, cx + he, cz + he)) return undefined;
    this._wait = 0;
    const T = this.w.T, q = T.q; T.q = 0; c = this.make(lv, gx, gz); T.q = q;   // cached: always at full detail
    if (this._wait) return undefined;
    if (M.size > 3000) M.clear(); M.set(key, c); return c;
  },
  make(lv, gx, gz) {
    const G = AQ_G[lv], s = this.w.T.s + 4100 + lv * 500, H = k => hash2(gx, gz, s + k), sp = lv ? 2.2 : 1, pts = [], o = this._o;
    for (let i = 0; i < AQ_N[lv]; i++) { const x = (gx + .5 + (H(10 + i) - .5) * sp) * G, z = (gz + .5 + (H(30 + i) - .5) * sp) * G; this.probe(x, z, o); if (o.wait) { this._wait = 1; return null; } if (o.d > .3) pts.push({ x, z, d: o.d, w: o.w, c: o.c }); }
    if (!pts.length) return null;
    const out = [], list = this.species()[lv];
    for (let slot = 0; slot < (lv ? 1 : 2); slot++) {
      if (H(50 + slot) > (lv ? .5 : slot ? .4 : .75)) continue;
      // the species whose water this is: the more of the cell suits it, the likelier
      const fit = []; let tot = 0;
      for (const it of list) { if (out.some(g => g.it === it)) continue; const a = it.meta.animal.aq, nd = pts.filter(p => this.fits(a, p)); if (nd.length) { const k = (a.k || 1) * Math.min(1, .34 + nd.length / 3); fit.push([it, nd, k]); tot += k; } }
      if (!fit.length) continue;
      let u = H(60 + slot) * tot, pick = fit[fit.length - 1]; for (const f of fit) { u -= f[2]; if (u <= 0) { pick = f; break; } }
      const g = this.group(pick[0], pick[1], lv, slot, H); if (g) { g.id = lv + ':' + gx + ':' + gz + ':' + slot; out.push(g); }
    }
    return out.length ? out : null;
  },
  group(it, nd, lv, slot, H) {
    const a = it.meta.animal.aq, o = this._o, wade = a.y === 'wade', v = a.v || it.meta.animal.speed, K = 70 + slot * 40;
    const ok = (x, z) => { this.probe(x, z, o); return o.d >= a.d[0] * .8 && (!wade || o.d <= a.d[1] * 1.15); };
    const wet = (p, q) => { for (let i = 1; i < 6; i++) if (!ok(lerp(p.x, q.x, i / 6), lerp(p.z, q.z, i / 6))) return false; return true; };
    // the stops in order around their middle, from a hashed one on; kept are those that can be reached through the water
    let mx = 0, mz = 0; for (const p of nd) { mx += p.x; mz += p.z; } mx /= nd.length; mz /= nd.length;
    nd = nd.slice().sort((p, q) => Math.atan2(p.z - mz, p.x - mx) - Math.atan2(q.z - mz, q.x - mx));
    const st = Math.floor(H(K) * nd.length), P = [nd[st]];
    for (let i = 1; i < nd.length && P.length < 6; i++) { const p = nd[(st + i) % nd.length]; if (wet(P[P.length - 1], p)) P.push(p); }
    const seq = P.length > 2 && !wet(P[P.length - 1], P[0]) ? P.concat(P.slice(1, -1).reverse()) : P, m = seq.length;   // no way round: there and back
    const g = { it, a, lv, kid: a.kid ? Lib.get(a.kid) : null, X: seq.map(p => p.x), Z: seq.map(p => p.z), seg: [], T: 1, mem: [], hs: Math.floor(H(K + 1) * 1e6), rs: 0, sx: 0, sz: 0, sh: 0 };
    let t = 0, R = 0; mx = 0; mz = 0; for (const p of seq) { mx += p.x / m; mz += p.z / m; }
    for (let i = 0; i < m; i++) {
      const p = seq[i], q = seq[(i + 1) % m], mv = Math.max(.5, Math.hypot(q.x - p.x, q.z - p.z) / v), sg = { t0: t, mv, lin: 0 }; g.seg.push(sg);
      t += mv + (a.p ? lerp(a.p[0], a.p[1], H(K + 2 + i)) : 0); R = Math.max(R, Math.hypot(p.x - mx, p.z - mz));
    }
    g.T = t; g.cx = mx; g.cz = mz; g.R = R + (a.r || 0) + 8; g.ph = H(K + 12) * t; g.n = a.n[0] + Math.floor(H(K + 13) * (a.n[1] - a.n[0] + 1));
    // a segment keeps its curve only where the curve stays in the water
    if (m > 2) for (let i = 0; i < m; i++) { const sg = g.seg[i], u0 = sg.t0 - g.ph, q = this._q; for (const k of [.25, .5, .75]) { this.at(g, u0 + sg.mv * k + g.ph, q, 1); if (!ok(q[0], q[1])) { sg.lin = 1; break; } } }
    else for (const sg of g.seg) sg.lin = 1;
    // a place ashore to rest: dry ground right at the water, near one of the stops
    g.sx = seq[0].x; g.sz = seq[0].z;
    if (a.sh) find: for (let j = 0; j < m; j++) for (let r = 3; r < 22; r += 2.5) for (let k = 0; k < 8; k++) {
      const b = (k + H(K + 14)) / 8 * TAU, x = seq[j].x + Math.cos(b) * r, z = seq[j].z + Math.sin(b) * r; this.probe(x, z, o);
      if (o.d < -.4 && o.d > -2.4) { g.sx = x; g.sz = z; g.sh = 1; break find; }
    }
    return g;
  },
  // the middle of the group at the moment t of its route → out; returns 1 while it stands at a stop. raw — measure the curve before lin is known
  at(g, t, out, raw) {
    const m = g.X.length, X = g.X, Z = g.Z; if (m === 1) { out[0] = X[0]; out[1] = Z[0]; return 1; }
    let u = t % g.T; if (u < 0) u += g.T;
    let i = 0; while (i < m - 1 && u >= g.seg[i + 1].t0) i++;
    const s = g.seg[i], j = (i + 1) % m, k = Math.min(1, (u - s.t0) / s.mv), e = g.a.p ? k * k * (3 - 2 * k) : k;
    if (s.lin && !raw) { out[0] = lerp(X[i], X[j], e); out[1] = lerp(Z[i], Z[j], e); }
    else {   // Catmull-Rom through the stops
      const h = (i + m - 1) % m, l = (j + 1) % m, e2 = e * e, e3 = e2 * e, a = -e3 + 2 * e2 - e, b = 3 * e3 - 5 * e2 + 2, c = -3 * e3 + 4 * e2 + e, d = e3 - e2;
      out[0] = .5 * (a * X[h] + b * X[i] + c * X[j] + d * X[l]); out[1] = .5 * (a * Z[h] + b * Z[i] + c * Z[j] + d * Z[l]);
    }
    return k >= 1 ? 1 : 0;
  },
  // ---- who is around the player ----
  wake(g) {
    const pal = AQ_PAL[g.it.id];
    for (let i = 0; i < g.n; i++) {
      const it = i && g.kid ? g.kid : g.it, H = k => hash2(i * 16 + k, g.hs, 977), a = g.a; let sl = null;
      if (pal && it === g.it) { sl = defSlots(it); pal[Math.floor(H(1) * pal.length)].forEach((c, k) => sl[k][0] = c); }
      const c = Fauna.make(it, g.X[0], 0, g.Z[0], H(2) * TAU, sl, false);
      c.aq = g; c.ai = i; c.ex = 0; c.ez = 0; c.al = 0; c.pit = 0; c.new = 1; c.in = true; c.oa = H(3) * TAU; c.or = (a.r || 0) * (g.kid ? i ? .55 + .45 * H(4) : 0 : .35 + .65 * H(4)); c.df = H(5); c.hs = Math.floor(H(6) * 1e6);
      c.ow = (H(7) - .5) * (a.y === 'mid' ? .5 : a.y === 'air' ? 1.6 : a.y === 'top' ? .25 : 0); c.lag = i * (a.lag || 0) * (g.kid ? 1 : .6 + .8 * H(8)); c.ap = a.act && a.act[4] < 1 ? H(9) * a.act[1] : 0;
      c.at = 0; c.id = 'aq:' + g.id + ':' + i;
      g.mem.push(c);
    }
    this.live.set(g.id, g); this.n[g.lv] += g.n;
  },
  sleep(g) { if (g.mem.length) Fauna.list = Fauna.list.filter(c => c.aq !== g); this.n[g.lv] -= g.mem.length; g.mem = []; this.live.delete(g.id); },
  scan(p) {
    const t0 = now(), bud = !IN_WORKER && typeof LodPool !== 'undefined' && LodPool.ok ? 2 : 1e9;
    let miss = 0;
    for (const g of [...this.live.values()]) if (Math.hypot(g.cx - p.x, g.cz - p.z) > Sim.r(AQ_R[g.lv]) + g.R + 40) this.sleep(g);
    for (let lv = 0; lv < 2; lv++) {
      const G = AQ_G[lv], R = Sim.r(AQ_R[lv]), pad = lv ? G * .6 : 0, near = [], M = this.cells[lv];
      for (let gz = Math.floor((p.z - R - pad) / G); gz <= Math.floor((p.z + R + pad) / G); gz++) for (let gx = Math.floor((p.x - R - pad) / G); gx <= Math.floor((p.x + R + pad) / G); gx++) {
        const cached = M.has(ckey(gx, gz));
        if (!cached && now() - t0 > bud) { miss = 1; continue; }
        const c = this.cell(lv, gx, gz);
        if (c === undefined) { miss = 1; continue; }
        if (!c) continue;
        for (const g of c) if (!this.live.has(g.id)) { g.dp = Math.hypot(g.cx - p.x, g.cz - p.z); if (g.dp < R + g.R) near.push(g); }
      }
      // the nearest first, while there is room on this scale
      near.sort((a, b) => a.dp - b.dp); for (const g of near) if (this.n[lv] + g.n <= AQ_MAX[lv] && Lib.warm(g.it) & (!g.kid || Lib.warm(g.kid))) this.wake(g);   // (a worker draws the models: the scan comes again)
    }
    if (miss) this.scanT = .25;
  },
  // how much the species rests at this hour: 0 … 1, half an hour to settle and to get going
  rest(a) {
    if (!a.rest) return 0; let s = 0;
    for (const r of a.rest) { const len = (r[1] - r[0] + 24) % 24, u = (Life.h - r[0] + 24) % 24; s = Math.max(s, sstep(0, .5, u) * (1 - sstep(len - .5, len, u))); }
    return s;
  },
  update(dt, p, on) {
    if (!this.w) return;
    if (!on) { if (this.live.size) for (const g of [...this.live.values()]) this.sleep(g); return; }
    if (!this.hold) this.t += dt * (Walk.tk || 1);   // hold: the clock stands still (for pictures)
    this.e = Sim.eye(p); if ((this.scanT -= dt) <= 0) { this.scanT = .7; this.scan(this.e); }   // the groups around the player, or under the big map (Sim.E)
    this.dark = Math.max(sstep(19.5, 21, Life.h), 1 - sstep(5, 6.5, Life.h));
    // whom to run from: the player (r: 0 — everybody at its own distance) and the hunters that are out
    const th = this.thr; th.length = 0; if (!this.calm) th.push({ x: p.x, y: p.y, z: p.z, r: 0, g: null });   // calm: a switch for pictures
    for (const g of this.live.values()) { g.rs = this.rest(g.a); if (g.a.pred && g.rs < .5) for (const c of g.mem) if (!c.in) th.push({ x: c.x, y: c.y, z: c.z, r: g.a.pred, g }); }
    // is the player on the water? (dolphins come to look)
    const o = this._o; this.probe(p.x, p.z, o); this.afloat = o.d > 1.5 && p.y < o.wl + 5;
    for (const g of this.live.values()) { if (g.a.sch) { let al = 0; for (const c of g.mem) al = Math.max(al, c.al); g.al = al; } for (const c of g.mem) this.step(c, dt, p); }
  },
  // the place of a fish in its school (a.sch), as an offset from the route: a frame turned along the way it swims,
  // the members on an ellipse longer than wide that slowly breathes; at a stop the school mills round in a ring (all one way);
  // in fear it draws together into a tight ball that keeps milling (the bait ball of herrings and sardines)
  school(c, g, tm, x, z, stop, dt) {
    const q = this._sq || (this._sq = [0, 0]); this.at(g, tm + .6, q);
    let hx = q[0] - x, hz = q[1] - z, hl = Math.hypot(hx, hz);
    if (hl > .05) { c.shx = hx / hl; c.shz = hz / hl; } else if (c.shx == null) { c.shx = Math.sin(c.yaw); c.shz = Math.cos(c.yaw); }
    hx = c.shx; hz = c.shz;
    const al = g.al || 0, ml = Math.max(stop ? 1 : 0, sstep(.25, .7, al)); c.ml = c.ml == null ? ml : c.ml + (ml - c.ml) * Math.min(1, dt * .7);
    const br = 1 + .12 * Math.sin(tm * .9 + g.hs % 7), sq = 1 - .55 * sstep(.2, .8, al), R = c.or * sq;
    // travelling: an ellipse along the heading
    const fw = Math.cos(c.oa) * R * 1.55 * br, sd = Math.sin(c.oa) * R * .62 * br, tx = fw * hx + sd * hz, tz = fw * hz - sd * hx;
    // milling: one ring, the inner ones faster (the same speed along it)
    const rr = R * (.55 + .45 * c.df) + .4, an = c.oa + tm * c.sp * .55 / rr, mx = Math.cos(an) * rr, mz = Math.sin(an) * rr;
    const o = this._sf || (this._sf = [0, 0]); o[0] = lerp(tx, mx, c.ml); o[1] = lerp(tz, mz, c.ml); return o;
  },
  spook(g, p) { for (const c of g.mem) { const d = Math.hypot(c.x - p.x, c.z - p.z) || 1; c.al = 1; c.ex += (c.x - p.x) / d * 6; c.ez += (c.z - p.z) / d * 6; } },
  step(c, dt, p) {
    const g = c.aq, a = g.a, o = this._o, q = this._p, ly = a.y, ht = c.ht;
    const e = this.e || p, cVis = Sim.visR(Math.max(1, c.rad * 2), 1.6);
    if (Math.hypot(g.cx - e.x, g.cz - e.z) > Sim.r(cVis) + g.R + 30) { c.in = true; c.new = 1; c.lv = SIM.PLAN; return; }
    const tm = this.t + g.ph - c.lag, stop = this.at(g, tm, q);
    let x = q[0], z = q[1];
    // formation: its own place around the route
    const oa = c.oa + tm * c.ow; let fx = Math.cos(oa) * c.or, fz = Math.sin(oa) * c.or;
    if (a.sch) { const f = this.school(c, g, tm, x, z, stop, dt); fx = f[0]; fz = f[1]; }
    // reactions: the alarm, then running away or coming closer
    let thr = false; const fear = a.fear || 0;
    if (fear) for (const t of this.thr) {
      if (t.g === g) continue; const r = t.r || fear, dx = c.x - t.x, dz = c.z - t.z, d = Math.hypot(dx, dz);
      if (d < r && Math.abs(t.y - c.y) < 12) {
        thr = true; const k = c.sp * 2.4 * (1.15 - d / r) * dt / (d || 1); c.ex += dx * k; c.ez += dz * k;
        if (a.sch) {   // the fountain: a school parts round the hunter, each side its own way, and closes again behind it
          const ux = x - t.x, uz = z - t.z, ul = Math.hypot(ux, uz) || 1, sd = ux * dz - uz * dx < 0 ? 1 : -1; c.ex += -uz / ul * sd * k * d * 1.3; c.ez += ux / ul * sd * k * d * 1.3;
        }
      }
    }
    c.al = thr ? Math.min(1, c.al + dt * 2) : Math.max(0, c.al - dt / 14);
    if (a.cur && this.afloat && Math.hypot(p.x - x, p.z - z) < 90) {   // beside the player's boat, each at its own side
      const tx = p.x + Math.cos(c.oa) * (7 + c.or) - x, tz = p.z + Math.sin(c.oa) * (7 + c.or) - z, k = Math.min(1, dt * .6); c.ex += (tx - c.ex) * k; c.ez += (tz - c.ez) * k; fx = fz = 0;
    } else if (!thr) { const k = Math.exp(-dt * .3); c.ex *= k; c.ez *= k; }
    { const e = Math.hypot(c.ex, c.ez), mx = a.cur ? 95 : fear * 1.7; if (e > mx) { c.ex *= mx / e; c.ez *= mx / e; } }
    // rest: on the first stop or ashore, unless alarmed
    const s = clamp(g.rs * 1.5 - c.df * .5, 0, 1) * (1 - c.al), ashore = g.sh && s > 0;
    const need = a.d[0] * .6, wade = ly === 'wade', good = () => o.d >= need && (!wade || o.d <= a.d[1] * 1.3);
    let X = x + fx + c.ex, Z = z + fz + c.ez; this.probe(X, Z, o);
    if (!good()) { c.ex *= .8; c.ez *= .8; X = x + fx; Z = z + fz; this.probe(X, Z, o); if (!good()) { X = x; Z = z; this.probe(X, Z, o); } }
    if (s > 0) { const k = s * s * (3 - 2 * s), r = c.or * .6 + c.rad * (g.sh ? 1.6 : .5) * (c.ai ? 1 : 0); X = lerp(X, g.sx + Math.cos(c.oa) * r, k); Z = lerp(Z, g.sz + Math.sin(c.oa) * r, k); this.probe(X, Z, o); }
    const wl = o.wl, sea = o.w === 4 && o.d > 0, loaded = Fauna.loaded(X, Z), fh = Math.floor(o.h);
    const ground = () => { const y = loaded ? Ground.drop(X, Z, fh + 4, 14) : null; return y == null ? fh : y; };
    // the layer
    let y, pit = 0, idle = stop || s > .6;
    let sw = 0;   // the swell a deep body does not follow (it does when it comes up for air)
    if (ly === 'top') { const l = !sea ? 0 : a.o ? Sea.h(X, Z) : Sea.lift(X, Z); sw = a.o > 4 ? l * .8 : 0; y = wl - .12 - (a.o || 0) + l - sw; }   // floats on the drawn wave; a body under the surface follows the swell
    else if (ly === 'mid') { const f = a.jel ? lerp(.55, .1, this.dark) + .05 * Math.sin(tm * .2 + c.oa) : (a.lo ? .82 : .25 + .5 * c.df) + .1 * Math.sin(tm * .3 + c.oa) + .3 * c.al; y = clamp(wl - f * o.d, o.h + .3, Math.max(o.h + .1, wl - ht - .3)); if (sea) y += Sea.h(X, Z) * Sea.fade(wl - y); }   // the water column moves with the wave, less with depth
    else if (ly === 'air') y = lerp(wl + 1.6 + c.df * 2.6 + Math.sin(tm * 1.7 + c.oa) * .5, wl + .45 + c.df * .5, s);
    else y = ground() + (ly === 'bed' ? a.o || 0 : 0);
    if (ashore && o.d < (a.o || 0) + .5) y = Math.max(y, ground());   // coming out of the water
    // actions: a window of the clock, the same for the animal whenever one looks
    const A = a.act;
    if (A && s < .4) {
      const tt = tm + c.ap, n = Math.floor(tt / A[1]), u = (tt - n * A[1]) / A[2], on = hash2(n, c.hs, 7) < A[4], bell = sstep(0, .2, u) * (1 - sstep(.8, 1, u));
      if (A[0] === 'up') { const v = (tt + 3) % A[1], k = sstep(0, 3, v) * (1 - sstep(A[2], A[2] + 3, v)); y = A[3] ? y + (A[3] + sw) * k : lerp(y, wl - ht * .75, k); pit = .12 * (sstep(0, 3, v) - sstep(A[2], A[2] + 3, v)) * (v < 3 || v > A[2] ? 1 : 0); }
      else if (on && u < 1) {
        if (A[0] === 'leap') { if (!c.al) { y += A[3] * 4 * u * (1 - u); pit = (1 - 2 * u) * .9; if (u > .9 && c.lu <= .9 && c.lu > .5) Splash.at(X, wl + (sea ? Sea.h(X, Z) : 0), Z, .25 + A[3] * .06); c.lu = u; } }   // back into the water with a splash
        else if (A[0] === 'dab') { if (stop) { pit = -1.2 * bell; y -= .3 * bell; } }
        else if (A[0] === 'dive') { y = Math.max(o.h + .3, y - A[3] * bell); pit = .7 * (Math.sin(Math.PI * clamp((u - .8) / .2, 0, 1)) - Math.sin(Math.PI * clamp(u / .2, 0, 1))); }
        else if (A[0] === 'peck' && idle) pit = -.55 * Math.sin(Math.PI * u);
      }
      c.at = tt;
    } else c.at = tm;
    // heading and gait follow shared fin physics (Sim.swim) via Sim.step
    if (c.new) { c.x = X; c.z = Z; c.y = y; c.new = 0; this.at(g, tm + .3, q); if (Math.hypot(q[0] - x, q[1] - z) > .05) c.yaw = Math.atan2(q[0] - x, q[1] - z); }
    const turnR = ly === 'air' ? 12 : 6;
    const kit = {
      plan: m => {
        const dx = X - m.x, dz = Z - m.z, v = Math.hypot(dx, dz) / Math.max(dt, 1e-3), mv = v > .3 && v < 80;
        if (mv) m.yaw = _turn(m.yaw, Math.atan2(dx, dz), dt * turnR);
        m.x = X; m.z = Z; m.y += (y - m.y) * Math.min(1, dt * 12); m.v = mv ? v : 0;
        m.gait += ((mv || ly === 'air' ? 1 : 0) - m.gait) * Math.min(1, dt * 8);
      },
      exact: (m, _t, sdt) => {
        const d = Math.hypot(X - m.x, Z - m.z);
        if (d > 25 || !(sdt > 0)) return kit.plan(m);
        Sim.swim(m, X, y, Z, Math.max(c.sp * 2.5, d / sdt), sdt, null, turnR);
        if (ly === 'air') m.gait += (1 - m.gait) * Math.min(1, sdt * 8);
      },
    };
    Sim.step(c, [Sim.R, cVis], kit, tm, dt);
    c.pit += (pit - c.pit) * Math.min(1, dt * 10); c.hop = 0;
    c.in = loaded && o.d > .5 && (ly === 'top' || ly === 'mid') && !Fauna.water(X, wl - .6, Z);
  },
};

// 'aqua': the clock of the water life; where everybody is follows from it and from the seed
Ent.reg('aqua', { v: 1, q: { t: 20 }, save: () => [{ t: Aqua.t }], load(rows) { const r = rows[0]; if (r) Aqua.t = r.t; } });

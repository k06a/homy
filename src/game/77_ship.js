// ---------- ships at sea: the lines and home voyages of the sea ports (38_port.js), the models of SHIP (build/items/72_ships.mjs) ----------
// A ship is a vehicle of the street (Town.cars, kind 'ship', mode 'sea') that is wherever its timetable puts it: every frame it takes its
// place and heading from the world clock (Wx.clock), so nothing about it is saved and every player sees the same ship at the same place.
// A voyage is a list of legs: lying at the berth, moving sideways off it on the thrusters, turning on the spot, sailing the smoothed lane
// (speeding up and slowing down over SHIP_ACC cells, keeping to the right of a ship coming the other way), turning, moving in sideways.
// A line has two ships, half a round trip apart; a port's own ship goes out to sea and comes back. On the water a ship heaves, pitches
// and rolls with the waves under its bow, stern and sides (Sea.h), the less the bigger it is. Its decks are solid ground (the top of every
// cell column, veh.hc), so the player walks on them and is carried along (Town.rideOf). People stand about the open decks: the crew, and on
// the ships that take passengers the passengers. At a passenger ship lying at a pier the player boards with 🛳️ (led up the gangway to the
// deck) and goes ashore with 🚶 at the other end.
const SHIP_VIS = 3200, SHIP_KEEP = 5, SHIP_SIDE = 7, SHIP_TURN = .09, SHIP_ACC = 360, SHIP_WALK = 9;
const SHIP_DWELL = { line: 170, home: 260 };   // seconds at a berth
TOWN_EMO.ship = '🚢';
const Ships = {
  w: null, m: new Map(), vg: new Map(), live: new Map(), scanT: 0, list: [], go: null, near: null, nearT: 0, trip: null,
  reset(w) { this.w = w; this.vg = new Map(); this.live = new Map(); this.scanT = 0; this.list = []; this.go = null; this.near = null; this.trip = null; },
  T() { return this.w && this.w.inf ? this.w.T : null; },
  clock() { return Wx.clock(); },
  // the model of look n of kind id, or null while it is being made: a worker bakes and meshes it (LodPool.ship, seconds for the biggest on
  // a slow device) and the page only uploads it; without workers it is made here at once. The least used are dropped beyond SHIP_KEEP.
  it(id, n) {
    const key = id + '~' + n; let it = this.m.get(key);
    if (it) { if (it.j && !LodPool.ok) this.fill(it, this.bake(id, n)); if (!it.model) return null; this.m.delete(key); this.m.set(key, it); return it; }
    if (this.m.size >= SHIP_KEEP) this.gc();
    const q = SHIP.look(id, n), em = SHIP.K[q.i].e;
    it = { i: -1, id: 'ship', vn: n, name: '', cat: 'town', top: 'town', cul: '', emoji: em, def: null, state: 2, meta: null, model: null, thumb: null, veh: null, q, key, j: 0 };
    this.m.set(key, it); it.j = LodPool.ship(id, n);
    if (!it.j) this.fill(it, this.bake(id, n));
    return it.model ? it : null;
  },
  // bake and mesh a ship (in a worker, or here): { meta, veh, o (the fields of its ItemModel), buf, nq }
  bake(id, n) {
    const q = SHIP.look(id, n), mk = SHIP.make(q), b = bakeItem({ id: 'ship_' + id, meta: { name: 'Корабль', cat: 'town', emoji: SHIP.K[q.i].e, size: mk.size, slots: mk.slots }, fn: mk.draw }), t = {};
    decodeItem(t, b.meta, b.chunks, 1); const M = t.model, o = {};
    for (const k of ['parts', 'cw', 'ch', 'cd', 'mask', 'hmap', 'size', 'anim', 'use', 'animT', 'see', 'slotC']) o[k] = M[k];
    Mem.cpu -= M.bytes; return { meta: b.meta, veh: mk.veh, o, buf: M.buf, nq: M.nq };
  },
  // the answer of a worker to LodPool.ship: the buffers are moved, not copied
  serve(m) { const r = this.bake(m.id, m.n); return { j: m.j, ship: 1, r, tr: [r.buf, r.o.mask.buffer, r.o.hmap.buffer, r.veh.hc.buffer] }; },
  got(m) {
    let it = null; for (const v of this.m.values()) if (v.j === m.j) { it = v; break; }
    if (!it) return;   // dropped while it was being made
    if (m.err) { Log.add('worker', 'ship: ' + m.err); this.fill(it, this.bake(it.key.split('~')[0], it.vn)); return; }
    this.fill(it, m.r);
  },
  fill(it, r) {
    const o = r.o; o.i16 = new Int16Array(r.buf); o.u8 = new Uint8Array(r.buf);
    itemLabel(it, r.meta); it.meta = r.meta; it.model = new ItemModel(r.buf, r.nq, o); it.model.own(); it.model.vs = r.veh.vs; it.veh = r.veh; it.j = 0;
  },
  gc() {
    const used = new Set(); for (const c of Town.cars) if (c.kind === 'ship') used.add(c.it);
    for (const [key, it] of this.m) { if (this.m.size < SHIP_KEEP) break; if (!used.has(it) && !it.j) { it.model.free(); this.m.delete(key); } }
  },
  // ---- voyages (cached by id) ----
  // a path through points [x, z, …], rounded at the corners (Chaikin), sampled every 16 cells: { x, z (arrays), n, len }
  path(V) {
    let P = []; for (let i = 0; i < V.length; i += 2) P.push([V[i], V[i + 1]]);
    for (let it = 0; it < 4; it++) { const Q = [P[0]]; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; Q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } Q.push(P[P.length - 1]); P = Q; }
    const xs = [P[0][0]], zs = [P[0][1]], ds = [0]; let d = 0;
    for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (l < 1e-6) continue; d += l; xs.push(P[i][0]); zs.push(P[i][1]); ds.push(d); }
    return { xs, zs, ds, len: d };
  },
  // a point of a path at distance s along it: [x, z, heading]
  at(P, s, o) {
    s = clamp(s, 0, P.len); const ds = P.ds; let lo = 0, hi = ds.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ds[m] <= s) lo = m; else hi = m; }
    const t = ds[hi] > ds[lo] ? (s - ds[lo]) / (ds[hi] - ds[lo]) : 0; o[0] = lerp(P.xs[lo], P.xs[hi], t); o[1] = lerp(P.zs[lo], P.zs[hi], t);
    const a = this.pt(P, s - 40), b = this.pt(P, s + 40); o[2] = Math.atan2(b[0] - a[0], b[1] - a[1]); return o;
  },
  pt(P, s) { s = clamp(s, 0, P.len); const ds = P.ds; let lo = 0, hi = ds.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ds[m] <= s) lo = m; else hi = m; } const t = ds[hi] > ds[lo] ? (s - ds[lo]) / (ds[hi] - ds[lo]) : 0; return [lerp(P.xs[lo], P.xs[hi], t), lerp(P.zs[lo], P.zs[hi], t)]; },
  // the legs of one way: off berth a, along path P (reversed: rev), onto berth b. Returns [legs], each { k, T, … }
  way(a, b, P, rev, v, keep) {
    const L = [], h0 = rev ? this.at(P, P.len, [0, 0, 0])[2] + Math.PI : this.at(P, 0, [0, 0, 0])[2], h1 = rev ? this.at(P, 0, [0, 0, 0])[2] + Math.PI : this.at(P, P.len, [0, 0, 0])[2];
    const side = (A, x0, z0, x1, z1, yaw) => ({ k: 'side', T: Math.hypot(x1 - x0, z1 - z0) / SHIP_SIDE, x0, z0, x1, z1, yaw });
    const turn = (y0, y1, x, z) => { const d = _wrap(y1 - y0); return { k: 'turn', T: Math.abs(d) / SHIP_TURN + 2, y0, d, x, z }; };
    const [sx, sz] = rev ? this.pt(P, P.len) : this.pt(P, 0), [ex, ez] = rev ? this.pt(P, 0) : this.pt(P, P.len);
    L.push(side(a, a.x, a.z, sx, sz, a.yaw), turn(a.yaw, h0, sx, sz));
    const D = P.len, acc = Math.min(SHIP_ACC, D / 2); L.push({ k: 'sail', T: D / v + acc / v * 2, P, rev, v, acc, keep });
    L.push(turn(h1, b.yaw, ex, ez), side(b, ex, ez, b.x, b.z, b.yaw));
    return L;
  },
  // a voyage: { id, kind 'line' | 'home', q (the look of its ship), legs, T (the round trip), n (ships), names }
  voyage(T, id, mk) { let v = this.vg.get(id); if (v === undefined) { v = mk(); this.vg.set(id, v); } return v; },
  line(T, ln) {
    return this.voyage(T, 'l' + ln.id, () => {
      const q = SHIP.look(ln.ship.id, ln.ship.n), len = q.L * 5, beam = q.B * 5, A = Port.berth(ln.A, 1, len, beam), B = Port.berth(ln.B, 1, len, beam);
      const V = [A.ox, A.oz, ...ln.V, B.ox, B.oz], P = this.path(V), keep = beam * .7 + 40, dw = SHIP_DWELL.line;
      A.P = ln.A; B.P = ln.B;
      const legs = [{ k: 'dock', T: dw, b: A }, ...this.way(A, B, P, false, q.v * 5, keep), { k: 'dock', T: dw, b: B }, ...this.way(B, A, P, true, q.v * 5, keep)];
      return { id: 'l' + ln.id, kind: 'line', q, legs, T: legs.reduce((s, l) => s + l.T, 0), n: 2, ends: [A, B], ph: hash2(ln.A.gx, ln.B.gz, T.s + 4720) * 1e4 };
    });
  },
  home(T, P, sd, ship, V) {
    return this.voyage(T, 'h' + P.key + ':' + sd, () => {
      const q = SHIP.look(ship.id, ship.n), len = q.L * 5, beam = q.B * 5, A = Port.berth(P, sd, len, beam), Pt = this.path([A.ox, A.oz, ...V, A.ox, A.oz]); A.P = P;
      const legs = [{ k: 'dock', T: SHIP_DWELL.home, b: A }, ...this.way(A, A, Pt, false, q.v * 5 * .8, 0)];
      return { id: 'h' + P.key + ':' + sd, kind: 'home', q, legs, T: legs.reduce((s, l) => s + l.T, 0), n: 1, ends: [A], ph: hash2(P.gx, P.gz, T.s + 4721 + sd) * 1e4 };
    });
  },
  // where ship i of a voyage is at clock S: o = [x, z, yaw, v, leg index, t in the leg]
  pose(G, i, S, o) {
    let t = ((S + G.ph + i * G.T / 2) % G.T + G.T) % G.T, j = 0; const L = G.legs;
    while (j < L.length - 1 && t >= L[j].T) { t -= L[j].T; j++; }
    const g = L[j], k = clamp(t / g.T, 0, 1); o[4] = j; o[5] = t;
    if (g.k === 'dock') { o[0] = g.b.x; o[1] = g.b.z; o[2] = g.b.yaw; o[3] = 0; }
    else if (g.k === 'side') { const s = k * k * (3 - 2 * k); o[0] = lerp(g.x0, g.x1, s); o[1] = lerp(g.z0, g.z1, s); o[2] = g.yaw; o[3] = 0; }
    else if (g.k === 'turn') { const s = k * k * (3 - 2 * k); o[0] = g.x; o[1] = g.z; o[2] = g.y0 + g.d * s; o[3] = 0; }
    else {   // sailing: speed up over acc, cruise, slow down over acc
      const v = g.v, a = g.acc, ta = 2 * a / v, D = g.P.len; let s, sp;
      if (t < ta) { sp = v * t / ta; s = .5 * sp * t; } else if (t > g.T - ta) { const r = g.T - t; sp = v * r / ta; s = D - .5 * sp * r; } else { sp = v; s = a + (t - ta) * v; }
      const q = this.at(g.P, g.rev ? D - s : s, this._q || (this._q = [0, 0, 0])); let yaw = g.rev ? q[2] + Math.PI : q[2];
      // keep to the right of the ship coming the other way: away from the middle of the lane once out of the harbours
      const off = g.keep * sstep(0, 500, Math.min(s, D - s)); o[0] = q[0] - Math.cos(yaw) * off; o[1] = q[1] + Math.sin(yaw) * off; o[2] = yaw; o[3] = sp;
    }
    return o;
  },
  // ---- the ships around the player ----
  update(dt, p) {
    const T = this.T(); if (!T || !Port.ok(T) || !Town.ready() || typeof SHIP === 'undefined') return;
    const e = Sim.eye(p);
    if ((this.scanT -= dt) <= 0) { this.scanT = 1; this.scan(T, e); }
    const S = this.clock(), o = this._o || (this._o = [0, 0, 0, 0, 0, 0]);
    for (const G of this.list) for (let i = 0; i < G.n; i++) {
      const k = G.id + '#' + i; this.pose(G, i, S, o); const d = Math.hypot(o[0] - e.x, o[1] - e.z); let c = this.live.get(k);
      if (c && Town.cars.indexOf(c) < 0) { this.live.delete(k); c = null; }
      if (!c && d < SHIP_VIS) { c = this.make(G, i, o); if (c) this.live.set(k, c); }
      else if (c && d > SHIP_VIS + 300 && Town.ride !== c && !(this.trip && this.trip.c === c)) { Town.cars.splice(Town.cars.indexOf(c), 1); this.live.delete(k); }
    }
    if (this.go) this.walk(dt, p);
    if ((this.nearT -= dt) <= 0) { this.nearT = .25; const n = this.boardable(p); if (n !== this.near) { this.near = n; Walk.refreshActs(); } }
    this.tripTick(S, p);
  },
  // the voyages of the ports within 3 settlement cells (a port not worked out yet costs a few milliseconds: two new cells a scan at most)
  scan(T, e) {
    const gx = Math.floor(e.x / ST_G), gz = Math.floor(e.z / ST_G), M = T._port || (T._port = new Map()), out = new Set(); let budget = 2;
    for (let r = 0; r <= 3; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      if (!M.has(Port.key(gx + dx, gz + dz)) && budget-- <= 0) continue;
      const P = Port.site(T, gx + dx, gz + dz); if (!P) continue;
      const ln = P.ln !== undefined || budget-- > 0 ? Port.line(T, P) : null, V = Port.loop(T, P);
      if (ln) out.add(this.line(T, ln));
      if (V) { out.add(this.home(T, P, -1, P.home, V)); if (!ln && P.ln !== undefined) { const L = PORT_LINE[P.kind]; out.add(this.home(T, P, 1, { id: L[Math.floor(hash2(P.gx, P.gz, T.s + 4722) * L.length)], n: P.home.n + 1 }, V)); } }   // no line: a passenger ship takes people round the bay and back
    }
    this.list = [...out];
  },
  make(G, i, o) {
    const it = this.it(G.q.id, G.q.n); if (!it) return null; const m = it.model, s = m.size, vs = m.vs, v = it.veh;
    const u = Town.make(it, defSlots(it), o[0], WL0 - v.draft, o[1], o[2]);
    Object.assign(u, { id: 'ship', kind: 'ship', mode: 'sea', units: [u], car: u, dir: 1, len: s[2] * vs, wid: s[0] * vs, off: 0, roll: 0, crew: [], occ: [], sto: [], veh: v, hc: v.hc, cw: v.cw, cd: v.cd,
      edge: true, vmax: G.q.v * 5, v: 0, dist: 0, stopT: 0, honkT: 0, head: 0, tail: 0, tilt: 0, bank: 0, bp: v.draft / vs, seed: 7919 * i + G.legs.length, empty: false, G, i, far: SHIP_VIS + 600, hv: 0, hornT: 0, leg: -1 });
    this.people(u, RNG(((G.ph * 1000) | 0) ^ (i * 977)));
    Town.cars.push(u); this.step(u, 0); return u;
  },
  // the open decks: the flat cells (all eight around at the same height), by height; spots where people stand
  decks(u) {
    if (u.it.dk) return u.it.dk; const { hc, cw, cd } = u, by = new Map();
    for (let k = 2; k < cd - 2; k++) for (let i = 2; i < cw - 2; i++) {
      const h = hc[k * cw + i]; if (!h) continue; let flat = true;
      for (let dz = -2; dz <= 2 && flat; dz++) for (let dx = -2; dx <= 2; dx++) if (hc[(k + dz) * cw + i + dx] !== h) { flat = false; break; }
      if (flat) { let L = by.get(h); if (!L) by.set(h, L = []); L.push(k * cw + i); }
    }
    return u.it.dk = [...by.entries()].filter(e => e[1].length > 30).sort((a, b) => b[1].length - a[1].length);
  },
  people(u, R) {
    const D = this.decks(u); if (!D.length) return; const pax = u.veh.pax, n = pax ? Math.min(40, Math.round(u.len / 22)) : 2 + Math.floor(u.len / 300);
    for (let j = 0; j < n; j++) {
      const L = D[pax && D.length > 1 && j % 3 === 0 ? 1 : 0][1], q = L[Math.floor(R() * L.length)], i = q % u.cw, k = Math.floor(q / u.cw);
      const crew = !pax || j < 2, o = Life.person(R, crew ? 'a' : R.chance(.2) ? 'k' : R.chance(.2) ? 'o' : 'a', R.chance(.5) ? 'm' : 'f', R.pick(TOWN_COL.skin), u.x, u.z); if (!o) continue;
      o.inst.legs = 0; o.inst.arms = R.chance(.3) ? 4 : 0; o.sx = i + .5 - u.wid / 2; o.sz = k + .5 - u.len / 2; o.sy = u.hc[q]; o.ry = R() * TAU; u.crew.push(o);
    }
  },
  // one step of a ship (from Town.update): its place from the timetable, the waves under it
  step(c, dt) {
    const o = this.pose(c.G, c.i, this.clock(), this._s || (this._s = [0, 0, 0, 0, 0, 0])), v = c.veh;
    const dx = o[0] - c.x, dz = o[1] - c.z; c.x = o[0]; c.z = o[1]; c.yaw = o[2]; c.v = o[3]; c.dist += Math.hypot(dx, dz);
    // the sea under the bow, the stern and both sides (near the player, where the waves are worked out): heave, pitch and roll, damped
    let hv = 0, pt = 0, rl = 0;
    if (Sea.on && Math.hypot(c.x - Walk.p.x, c.z - Walk.p.z) < 600) {
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), a = c.len * .4, b = c.wid * .4, h = (x, z) => Sea.h(x, z);
      const hb = h(c.x + fx * a, c.z + fz * a), hs = h(c.x - fx * a, c.z - fz * a), hp = h(c.x + fz * b, c.z - fx * b), hq = h(c.x - fz * b, c.z + fx * b), k = 1 / (1 + c.len / 200);
      hv = (hb + hs + hp + hq) / 4 * k; pt = Math.atan2(hs - hb, 2 * a) * .8; rl = Math.atan2(hp - hq, 2 * b) * .6 * k;
    }
    const f = dt > 0 ? Math.min(1, dt * 1.5) : 1; c.hv += (hv - c.hv) * f; c.tilt += (pt - c.tilt) * f; c.bank += (rl - c.bank) * f;
    if (v.kind === 'hover') { c.hv = 1.2 + Math.sin(Render.time * 3) * .05; c.tilt *= .3; c.bank *= .3; }
    c.y = WL0 - v.draft + c.hv;
    Town.place(c, dt); c.roll = c.dist / 16;   // the paddle wheels turn with the way made
    // the horn when it casts off, the bow wave while it sails (near the player)
    if (o[4] !== c.leg) { const was = c.leg, g = c.G.legs[o[4]]; c.leg = o[4]; if (was >= 0 && g && g.k === 'side' && c.G.legs[was].k === 'dock' && Math.hypot(c.x - Walk.p.x, c.z - Walk.p.z) < 900) Horn.toot(c, 2, null, 2.2); }
    if (dt && c.v > 8 && (c.sprT = (c.sprT || 0) - dt) <= 0 && Math.hypot(c.x - Walk.p.x, c.z - Walk.p.z) < 220) { c.sprT = .35; const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), a = c.len / 2; Splash.at(c.x + fx * a + fz * (Math.random() - .5) * c.wid * .5, WL0 + .5, c.z + fz * a - fx * (Math.random() - .5) * c.wid * .5, .3 + c.v / 120); }
  },
  // the name of a kind of ship (marked strings: made when asked, in the language of the moment)
  kind(id) {
    switch (id) {
      case 'container': return tr('Контейнеровоз', 'Container ship'); case 'tanker': return tr('Танкер', 'Tanker'); case 'bulk': return tr('Балкер', 'Bulk carrier');
      case 'lng': return tr('Газовоз', 'Gas carrier'); case 'carrier': return tr('Ролкер', 'Car carrier'); case 'cruise': return tr('Круизный лайнер', 'Cruise liner');
      case 'ferry': return tr('Паром', 'Ferry'); case 'catferry': return tr('Скоростной катамаран', 'Fast catamaran'); case 'river': return tr('Речной теплоход', 'River cruiser');
      case 'paddle': return tr('Колёсный пароход', 'Paddle steamer'); case 'trawler': return tr('Траулер', 'Trawler'); case 'tug': return tr('Буксир', 'Tug');
      case 'icebreaker': return tr('Ледокол', 'Icebreaker'); case 'research': return tr('Научное судно', 'Research vessel'); case 'destroyer': return tr('Эсминец', 'Destroyer');
      case 'tallship': return tr('Парусник', 'Tall ship'); case 'yacht': return tr('Яхта', 'Yacht'); case 'superyacht': return tr('Мегаяхта', 'Superyacht');
      case 'hover': return tr('Судно на воздушной подушке', 'Hovercraft'); default: return tr('Баржа', 'Barge');
    }
  },
  // a tap on a ship: what it is and where it goes
  tap(c) {
    const G = c.G, em = SHIP.K[G.q.i].e, k = this.kind(G.q.id);
    if (G.kind === 'line') return toast(em + ' ' + k + ' · ' + tr('линия {0} — {1}', 'line {0} to {1}', G.ends[0].P.name, G.ends[1].P.name), 3000);
    toast(em + ' ' + k + ' · ' + (c.veh.pax ? tr('прогулки по заливу из {0}', 'cruises round the bay from {0}', G.ends[0].P.name) : tr('порт приписки {0}', 'home port {0}', G.ends[0].P.name)), 3000);
  },
  // ---- the passenger ----
  // the passenger ship lying at the pier the player stands on (or the one the player stands on, lying at a pier): { c, P, b, on }
  boardable(p) {
    if (Walk.ride || this.go) return null; const S = this.clock(), o = [0, 0, 0, 0, 0, 0];
    for (const c of Town.cars) {
      if (c.kind !== 'ship' || !c.veh.pax) continue; this.pose(c.G, c.i, S, o); const g = c.G.legs[o[4]]; if (g.k !== 'dock') continue;
      const P = g.b.P, on = Town.ride === c; if (!P) continue;
      if (on) return { c, P, b: g.b, on, left: g.T - o[5] };
      const [u, v] = Port.uv(P, p.x, p.z); if (Math.abs(u) <= PORT_PW / 2 && v > P.PL - c.len - 30 && v < P.PL && Math.abs(p.y - P.y) < 3 && g.T - o[5] > 12) return { c, P, b: g.b, on, left: g.T - o[5] };
    }
    return null;
  },
  btn() {
    const n = this.near; if (!n) return '';
    return n.on ? `<button class="btn go" data-act="ashore">${tr('🚶 На берег', '🚶 Go ashore')}</button>` : `<button class="btn go" data-act="sail">${tr('🛳️ На борт', '🛳️ Board')}</button>`;
  },
  // the gangway: from the pier edge by the ship onto the open deck nearest to it (the one nearest the height of the pier first), a few
  // steps in. The led walk passes through rails and bulwarks (Walk does not move the player meanwhile, nor do the bumpers push)
  board() {
    const n = this.near; if (!n || n.on) return; const c = n.c, p = Walk.p, P = n.P, sd = n.b.sd, D = this.decks(c);
    if (!D.length) return; const v = clamp(Port.uv(P, p.x, p.z)[1], P.PL - c.len * .8, P.PL - 20), [ex, ez] = Port.xz(P, sd * (PORT_PW / 2 - 2), v);
    let best = null, bd = 1e9;
    for (const [h, L] of D) for (const q of L) {
      const [x, z] = Drive.world(c, Math.floor(q / c.cw) + .5 - c.len / 2, q % c.cw + .5 - c.wid / 2), d = Math.hypot(x - ex, z - ez) + Math.abs(c.y + h - P.y) * 2;
      if (d < bd) { bd = d; best = [x, c.y + h, z]; }
    }
    const [bx, by, bz] = best, k = 2.5 / Math.max(1, Math.hypot(bx - ex, bz - ez)), [dx, dz] = [bx + (bx - ex) * k, bz + (bz - ez) * k];
    this.go = { P: [[p.x, p.y, p.z], [ex, P.y, ez], [bx, by, bz], [dx, by, dz]], i: 1, k: 'on', c };
    Sfx.play('ui'); toast(tr('🛳️ По трапу на борт. Отправление через {0} с', '🛳️ Up the gangway. We sail in {0} s', Math.round(n.left)), 3000);
  },
  ashore() {
    const n = this.near; if (!n || !n.on) return; const c = n.c, p = Walk.p, P = n.P, sd = n.b.sd, v = Port.uv(P, p.x, p.z)[1], vv = clamp(v, P.PL - c.len + 20, P.PL - 20);
    const [ex, ez] = Port.xz(P, sd * (PORT_PW / 2 - 2), vv), [fx, fz] = Port.xz(P, 0, vv - 30);
    this.go = { P: [[p.x, p.y, p.z], [ex, P.y, ez], [fx, P.y, fz]], i: 1, k: 'off', c, to: P };
    Sfx.play('ui');
  },
  // the led walk (Walk does not move the player meanwhile, see 70_walk.js)
  walk(dt, p) {
    const G = this.go; let d = SHIP_WALK * dt;
    while (d > 0 && G.i < G.P.length) {
      const B = G.P[G.i], dx = B[0] - p.x, dz = B[2] - p.z, L = Math.hypot(dx, dz);
      if (L <= d) { p.x = B[0]; p.z = B[2]; p.y = B[1]; G.i++; d -= L; continue; }
      const A = G.P[G.i - 1], f = d / L; p.x += dx * f; p.z += dz * f; const tot = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1; p.y = A[1] + (B[1] - A[1]) * clamp(1 - Math.hypot(B[0] - p.x, B[2] - p.z) / tot, 0, 1);
      p.yaw += _wrap(Math.atan2(dx, dz) - p.yaw) * Math.min(1, dt * 5); d = 0;
    }
    p.vy = 0; p.ground = true; if (Walk.me) Walk.me.gait = 1;
    if (G.i < G.P.length) return;
    this.go = null; p.y += .05;
    if (G.k === 'on') { const G2 = G.c.G, to = G2.kind === 'line' ? G2.ends.find(b => b.P !== this.boardable0(G.c)) : null; this.trip = { c: G.c, st: 'dock' }; toast(G2.kind === 'line' && to ? tr('🛳️ Добро пожаловать на борт! Курс на {0}', '🛳️ Welcome aboard! Bound for {0}', to.P.name) : tr('🛳️ Добро пожаловать на борт! Прогулка по заливу', '🛳️ Welcome aboard! A cruise round the bay'), 3600); }
    else { this.trip = null; toast(tr('⚓ Добро пожаловать в {0}!', '⚓ Welcome to {0}!', G.to.name), 3200); }
    Walk.refreshActs();
  },
  boardable0(c) { const o = this.pose(c.G, c.i, this.clock(), [0, 0, 0, 0, 0, 0]), g = c.G.legs[o[4]]; return g.k === 'dock' ? g.b.P : null; },
  // on board: the captain's words when it casts off and when it comes in
  tripTick(S, p) {
    const F = this.trip; if (!F) return; const c = F.c;
    if (Town.cars.indexOf(c) < 0 || Town.ride !== c && !this.go && Math.hypot(p.x - c.x, p.z - c.z) > c.len) { this.trip = null; return; }
    const o = this.pose(c.G, c.i, S, [0, 0, 0, 0, 0, 0]), g = c.G.legs[o[4]], st = g.k === 'dock' ? 'dock' : g.k === 'sail' ? 'sail' : 'move'; if (st === F.st) return;
    const was = F.st; F.st = st; const who = tr('Капитан', 'Captain') + ': ';
    if (st === 'move' && was === 'dock') toast('🛳️ ' + who + tr('отдать швартовы!', 'cast off!'), 2600);
    else if (st === 'sail') toast('🌊 ' + who + tr('полный вперёд, в пути {0} мин', 'full ahead, {0} minutes to go', Math.max(1, Math.round(g.T * 840 / DAY_S))), 3200);
    else if (st === 'dock' && g.b.P) toast('⚓ ' + who + tr('{0}, причаливаем. Сходите на берег', '{0}, we are alongside. You may go ashore', g.b.P.name), 3600);
  },
};

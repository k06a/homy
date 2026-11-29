// ---------- townsfolk: the people of cities, towns and villages (kit K2) ----------
// Nobody here is stored or stepped. Where a resident is and what they are doing is a pure function of the world seed, the settlement,
// their number and the world clock (Life.T, Life.h): the same people are in the same places after a reload, and those far from the player
// cost nothing. Only the ones near the player get a body (the same models as the neighbours of the home street).
// A resident lives in cycles: leaves the house, walks along the streets to a shop, a bench or a bus stop, spends some time there
// (looks at the shelves, queues at the till, sits at a table) and walks back. Shop staff stand at their places during opening hours.
const FOLK_R = 230;       // bodies appear within this many cells of the player
const FOLK_SP = 135;      // walking speed, cells per game hour (about 5 cells a second by day)
const FOLK_G = 4;         // cell of the routing grid
const FOLK_KID = { toys: 1, ice: 1, bakery: 1, pets: 1, market: 1, books: 1, pizza: 1 };
const FOLK_SIT = { cafe: 1, pizza: 1, ice: 1, tavern: 1, barber: 1, laundry: 1, bank: 1, bakery: .4 };
const FOLK_JOB = {
  market: ['Кассир', 'Cashier'], bakery: ['Пекарь', 'Baker'], butcher: ['Мясник', 'Butcher'], fish: ['Продавец рыбы', 'Fishmonger'], pharmacy: ['Аптекарь', 'Pharmacist'], cafe: ['Бариста', 'Barista'],
  pizza: ['Пиццайоло', 'Pizza chef'], tavern: ['Трактирщик', 'Innkeeper'], barber: ['Парикмахер', 'Barber'], bank: ['Кассир банка', 'Bank teller'], post: ['Почтальон', 'Postal clerk'], flowers: ['Флорист', 'Florist'],
};
const Folk = {
  list: [], act: new Map(), s: null, at: 0, budget: 0, shop: null,
  reset() { this.list = []; this.act = new Map(); this.s = null; this.at = 0; this.shop = null; },
  // ---- who lives here: follows from the seed of the settlement ----
  pop(P, s) {
    if (P.folk) return P.folk;
    const homes = P.homes, n = homes.length ? Math.min(homes.length * 2, [26, 110, 260][s.kind]) : 0, a = [];
    for (let i = 0; i < n; i++) {
      const seed = (s.seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0, R = RNG(seed), role = R.chance(.18) ? 'k' : R.chance(.22) ? 'o' : 'a';
      a.push({ i, seed, home: homes[R.int(0, homes.length - 1)], role, sex: R.chance(.5) ? 'f' : 'm', C: R.range(5, 8.5), phi: R() * 8, sp: FOLK_SP * (role === 'o' ? .7 : role === 'k' ? 1.15 : R.range(.9, 1.1)), ox: R.range(-1.3, 1.3), oz: R.range(-1.3, 1.3), trips: new Map(), ds: null });
    }
    return P.folk = a;
  },
  // where this resident may go: the shops, benches and bus stops around the house
  dests(P, ag) {
    if (ag.ds) return ag.ds; const o = [], hx = ag.home.x, hz = ag.home.z, kid = ag.role === 'k';
    for (const sh of P.shops) if (Math.hypot(sh.x - hx, sh.z - hz) < 190 && (!kid || FOLK_KID[sh.kind])) { o.push({ x: sh.x + .5, z: sh.z + .5, sh }); if (sh.kind === 'market' || kid) o.push(o[o.length - 1]); }
    const near = []; for (const q of P.seats) { const d = Math.hypot(q.x - hx, q.z - hz); if (d < 180 && d > 12) near.push(q); }
    for (let k = 0, R = RNG(ag.seed + 5); k < 3 && near.length; k++) { const q = R.pick(near); o.push({ x: q.x, z: q.z, seat: q }); }
    if (!kid) for (const q of P.stops) if (Math.hypot(q.x - hx, q.z - hz) < 180) o.push({ x: q.x + .5 + (q.hz ? 4 : -q.sg), z: q.z + .5 + (q.hz ? -q.sg : 4), stop: q });
    return ag.ds = o;
  },
  // ---- the way along the streets: A* over the plan mask (sidewalks, squares and paths are cheap, crossing a road costs more) ----
  route(P, x0, z0, x1, z1) {
    const S = P.S, G = FOLK_G, W = Math.ceil(S / G), m = P.m, N = W * W;
    let g = this._g, from = this._f, st = this._s; if (!g || g.length < N) { g = this._g = new Float32Array(N); from = this._f = new Int32Array(N); st = this._s = new Uint32Array(N); this.stamp = 0; }
    const stamp = ++this.stamp, road = P.sw ? 3 : 1.2, CO = [2.2, road, 1, 1, road, 1, 0, 0, 1.2, 0, 2, 0, 1.3];
    const cost = (ix, iz) => ix < 0 || iz < 0 || ix >= W || iz >= W ? 0 : CO[m[Math.min(S - 1, iz * G + 2) * S + Math.min(S - 1, ix * G + 2)]] || 0;
    const snap = (x, z) => { const cx = Math.floor((x - P.ox) / G), cz = Math.floor((z - P.oz) / G); let best = -1, bd = 1e9; for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { if (!cost(cx + dx, cz + dz)) continue; const d = Math.hypot((cx + dx + .5) * G + P.ox - x, (cz + dz + .5) * G + P.oz - z); if (d < bd) { bd = d; best = (cz + dz) * W + cx + dx; } } return best; };
    const a = snap(x0, z0), b = snap(x1, z1); if (a < 0 || b < 0) return null;
    const bx = b % W, bz = (b / W) | 0, heap = [a], hk = [0]; g[a] = 0; from[a] = -1; st[a] = stamp;
    const push = (n, k) => { let i = heap.length; heap.push(n); hk.push(k); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = n; hk[i] = k; };
    const pop = () => { const top = heap[0], n = heap.pop(), k = hk.pop(), len = heap.length; if (len) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= len) break; if (c + 1 < len && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; heap[i] = heap[c]; hk[i] = hk[c]; i = c; } heap[i] = n; hk[i] = k; } return top; };
    let found = false;
    for (let it = 0; heap.length && it < 5000; it++) {
      const n = pop(); if (n === b) { found = true; break; }
      const nx = n % W, nz = (n / W) | 0, gn = g[n];
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue; const c = cost(nx + dx, nz + dz); if (!c) continue;
        if (dx && dz && (!cost(nx + dx, nz) || !cost(nx, nz + dz))) continue;   // no cutting of corners
        const q = (nz + dz) * W + nx + dx, ng = Math.fround(gn + c * (dx && dz ? 1.414 : 1));
        if (st[q] === stamp && g[q] <= ng) continue; st[q] = stamp; g[q] = ng; from[q] = n;
        const hx = Math.abs(nx + dx - bx), hz = Math.abs(nz + dz - bz); push(q, ng + 1.4 * (Math.max(hx, hz) + .414 * Math.min(hx, hz)));   // a greedy estimate: the way may be a little longer, the search is much shorter
      }
    }
    if (!found) return null;
    const pts = []; for (let n = b; n >= 0; n = from[n]) pts.push([(n % W + .5) * G + P.ox, (((n / W) | 0) + .5) * G + P.oz]);
    pts.reverse(); const out = [[x0, z0]];
    for (let i = 1; i < pts.length - 1; i++) { const p = pts[i - 1], q = pts[i], r = pts[i + 1]; if ((q[0] - p[0]) * (r[1] - q[1]) !== (q[1] - p[1]) * (r[0] - q[0])) out.push(q); }   // keep the corners only
    out.push([x1, z1]); return out;
  },
  // ---- one outing: a list of points with arrival and departure times (hours from the start of the cycle) ----
  trip(P, ag, n, hs) {
    let t = ag.trips.get(n); if (t !== undefined) return t;
    if (this.budget <= 0) return undefined; this.budget--;
    if (ag.trips.size > 2) ag.trips.clear();
    const R = RNG((ag.seed ^ Math.imul(n + 7, 0x85ebca6b)) >>> 0); t = null;
    if (hs >= 6.7 && hs <= 21.5 && !R.chance(.18)) {
      const ok = this.dests(P, ag).filter(d => d.sh ? Venue.open(d.sh.kind, hs + .4) && Venue.open(d.sh.kind, Math.min(23.9, hs + 2.5)) : hs < 20);
      if (ok.length) t = this.build(P, ag, R.pick(ok), R);
    }
    ag.trips.set(n, t); return t;
  },
  build(P, ag, d, R) {
    const path = this.route(P, ag.home.x, ag.home.z, d.x, d.z); if (!path) return null;
    const N = [], add = (x, z, o) => N.push(Object.assign({ x, z, w: 0, yaw: 0, pose: 0, ph: 0 }, o));
    for (let i = 0; i < path.length; i++) { const e = i === 0 || i === path.length - 1; add(path[i][0] + (e ? 0 : ag.ox), path[i][1] + (e ? 0 : ag.oz), { ph: 0 }); }
    const sh = d.sh;
    if (sh && !sh.v.y0) {
      const inn = sh.inn || (sh.inn = Venue.inner(P, sh)), sp = inn.spots;
      const visit = (q, w, pose, ph) => { for (const c of q.via) add(c[0], c[1], { ph }); add(q.x, q.z, { w, yaw: q.yaw, pose, ph }); for (let i = q.via.length - 1; i >= 0; i--) add(q.via[i][0], q.via[i][1], { ph }); };
      add(inn.door[0], inn.door[1], { ph: 1 });
      const sit = sp.sit.length && R.chance(FOLK_SIT[sh.kind] || 0);
      if (sit) { if (sp.queue.length) visit(sp.queue[0], R.range(.15, .3), 0, 2); visit(R.pick(sp.sit), R.range(.9, 1.6), 2, 3); }
      else { for (let k = 0, n = sp.browse.length ? R.int(1, sh.kind === 'market' ? 3 : 2) : 0; k < n; k++) visit(R.pick(sp.browse), R.range(.3, .6), 1, 1); if (sp.queue.length) visit(sp.queue[R.int(0, Math.min(2, sp.queue.length - 1))], R.range(.2, .4), 0, 2); }
      add(inn.door[0], inn.door[1], { ph: 4 });
    } else if (sh) N[N.length - 1].w = R.range(.8, 1.6), N[N.length - 1].hide = 1;   // a house on stilts: gone inside
    else if (d.seat) { const e = N[N.length - 1]; e.w = R.range(.8, 1.8); e.yaw = d.seat.yaw; e.pose = 2; e.ph = 5; }
    else { const e = N[N.length - 1]; e.w = R.range(.5, 1.2); e.yaw = d.stop.hz ? (d.stop.sg > 0 ? Math.PI : 0) : -d.stop.sg * Math.PI / 2; e.ph = 6; }
    for (let i = path.length - 2; i >= 0; i--) { const e = i === 0; add(path[i][0] + (e ? 0 : ag.ox), path[i][1] + (e ? 0 : ag.oz), { ph: 4 }); }
    let tm = 0; for (let i = 0; i < N.length; i++) { const e = N[i]; if (i) tm += Math.hypot(e.x - N[i - 1].x, e.z - N[i - 1].z) / ag.sp; e.ta = tm; tm += e.w; e.td = tm; }
    return tm < ag.C - .05 ? { N, end: tm, d, k: 0 } : null;
  },
  // where the resident is now (null — at home, undefined — not known yet)
  state(P, ag, T, h) {
    const u = T + ag.phi, n = Math.floor(u / ag.C), tau = u - n * ag.C, t = this.trip(P, ag, n, ((h - tau) % 24 + 24) % 24);
    if (!t) return t; if (tau >= t.end) return null;
    const N = t.N; let k = t.k; if (k >= N.length || (k && tau < N[k - 1].td)) k = 0; while (k < N.length - 1 && tau > N[k].td) k++; t.k = k;
    const b = N[k], o = this._o || (this._o = {}); o.t = t; o.node = b;
    if (tau >= b.ta || !k) { if (b.hide) return null; o.x = b.x; o.z = b.z; o.yaw = b.yaw; o.pose = b.pose; o.move = 0; return o; }
    const a = N[k - 1], f = (tau - a.td) / Math.max(1e-6, b.ta - a.td); o.x = a.x + (b.x - a.x) * f; o.z = a.z + (b.z - a.z) * f; o.yaw = Math.atan2(b.x - a.x, b.z - a.z); o.pose = 0; o.move = 1; return o;
  },
  body(seed, role, sex, x, z) {
    const R = RNG(seed), c = Life.person(R, role, sex, R.pick(TOWN_COL.skin), x, z); if (!c) return null;
    c.folk = 1; c.name = R.pick(TOWN_NAMES[role === 'k' ? 'k' : role === 'o' && sex === 'm' ? 'o' : sex === 'f' ? 'f' : 'm']); if (role === 'o' && sex === 'f') c.name = R.pick(LIFE_GRAN); return c;
  },
  place(c, st, y, dt) {
    c.x = st.x; c.z = st.z; c.yaw = dt < 0 ? st.yaw : _turn(c.yaw, st.yaw, dt * 9); c.gait += ((st.move ? 1 : 0) - c.gait) * Math.min(1, dt < 0 ? 1 : dt * 9);
    c.inst.legs = st.pose === 2 ? 1 : 0; c.inst.arms = st.pose === 1 ? 3 : st.pose === 2 ? 2 : 0; c.y = y + (st.pose === 2 ? (8 - c.inst.hip) / 4 : 0);
  },
  // ---- every frame: give bodies to those near the player, move them, drop the far ones ----
  update(dt, p, w, on) {
    if (!on || !Town.ready()) { if (this.list.length) this.reset(); return; }
    const s = Settle.at(w.T, p.x, p.z), T = Life.T, h = Life.h;
    if (!s || Math.hypot(p.x - s.x, p.z - s.z) > s.R + FOLK_R) { if (this.list.length) this.reset(); return; }
    if (s !== this.s) { this.reset(); this.s = s; }
    const P = Settle.plan(w, s), pop = this.pop(P, s), act = this.act, y = s.y; this.budget = 2;
    // residents: a few are looked at each frame
    for (let k = 0, n = Math.min(pop.length, 24); k < n; k++) {
      const ag = pop[this.at = (this.at + 1) % pop.length]; if (act.has(ag.i) || Math.hypot(ag.home.x - p.x, ag.home.z - p.z) > FOLK_R + 320) continue;
      const st = this.state(P, ag, T, h); if (!st || Math.hypot(st.x - p.x, st.z - p.z) > FOLK_R) continue;
      const c = this.body(ag.seed, ag.role, ag.sex, st.x, st.z); if (!c) break; c.ag = ag; this.place(c, st, y, -1); act.set(ag.i, c);
    }
    // staff: at their places while the shop is open
    for (let j = 0; j < P.shops.length; j++) {
      const sh = P.shops[j], near = !sh.v.y0 && Math.hypot(sh.x - p.x, sh.z - p.z) < FOLK_R && Venue.open(sh.kind, h), key = 's' + j + '_0';
      if (!near) { if (act.has(key)) for (let k = 0; act.has('s' + j + '_' + k); k++) act.delete('s' + j + '_' + k); continue; }
      if (act.has(key)) continue;
      const sp = (sh.inn || (sh.inn = Venue.inner(P, sh))).spots.staff;
      for (let k = 0; k < sp.length; k++) { const R = RNG(sh.v.seed + k * 31 + 3), c = this.body((sh.v.seed + k * 977) >>> 0, 'a', R.chance(.5) ? 'f' : 'm', sp[k].x, sp[k].z); if (!c) break; c.staff = sh; c.spot = sp[k]; c.yaw = sp[k].yaw; c.y = y; act.set('s' + j + '_' + k, c); }
    }
    for (const [key, c] of act) {
      if (c.staff) { const q = c.spot, d = Math.hypot(p.x - c.x, p.z - c.z); c.yaw = _turn(c.yaw, d < 16 && this.shop === c.staff ? Math.atan2(p.x - c.x, p.z - c.z) : q.yaw, dt * 5); c.gait *= .8; c.inst.arms = c.staff.kind === 'market' ? 1 : 0; continue; }
      const st = this.state(P, c.ag, T, h); if (st === undefined) continue;
      if (!st || Math.hypot(st.x - p.x, st.z - p.z) > FOLK_R + 30) { act.delete(key); continue; }
      c.st = st.node.ph; c.to = st.t.d; this.place(c, st, y, dt);
    }
    this.list = [...act.values()];
    // the shopkeeper greets the player at the door
    const sh = Venue.at(P, p.x, p.z);
    if (sh !== this.shop) { this.shop = sh; if (sh) { const open = Venue.open(sh.kind, h), j = FOLK_JOB[sh.kind]; toast(open ? Venue.name(sh.kind) + ' · ' + (j ? tr(j[0], j[1]) : tr('Продавец', 'Shopkeeper')) + tr(': «Здравствуйте!»', ': “Hello!”') : Venue.name(sh.kind) + tr(' · 🔒 закрыто, часы работы ', ' · 🔒 closed, open ') + Venue.hours(sh.kind), 2600); if (open) Sfx.play('hi'); } }
  },
  tap(c) {
    Sfx.play('hi'); let say;
    if (c.staff) { const j = FOLK_JOB[c.staff.kind]; say = (j ? tr(j[0], j[1]) : tr('Продавец', 'Shopkeeper')) + ' · ' + Venue.name(c.staff.kind); }
    else { const d = c.to, v = d && d.sh ? Venue.name(d.sh.kind) : '';
      say = c.st === 0 ? (v ? tr('идёт сюда: ', 'is heading to: ') + v : d && d.seat ? tr('🌳 идёт посидеть на лавочке', '🌳 is going to sit on a bench') : tr('🚌 идёт на остановку', '🚌 is walking to the bus stop'))
        : c.st === 1 ? tr('🛍️ выбирает товары · ', '🛍️ is choosing goods · ') + v : c.st === 2 ? tr('🧾 стоит в очереди · ', '🧾 is queueing · ') + v : c.st === 3 ? tr('🪑 отдыхает · ', '🪑 is taking a seat · ') + v
        : c.st === 5 ? tr('🌳 отдыхает на лавочке', '🌳 is resting on a bench') : c.st === 6 ? tr('🚌 ждёт автобус', '🚌 is waiting for the bus') : v ? tr('🛍️ идёт домой с покупками', '🛍️ is walking home with the shopping') : tr('🏡 идёт домой', '🏡 is walking home'); }
    toast(`👋 ${c.name} · ${say} · 🕗 ${Life.time()}`, 3200);
  },
};

// ---------- street life: neighbours running errands and cars that wait until the road is clear ----------
// Neighbours come out of the front doors of the houses along the street and walk on the sidewalk to a shop, to another house
// (sometimes to yours) or for a stroll across the road; they cross only at zebra crossings and only when the cars can stop.
// Cars drive in two lanes (right-hand traffic) and brake for the car ahead, for people on the road and for the player.
// Nothing here is saved: the street comes alive again around the player.
const TOWN_PPL = ['npc_short', 'npc_long', 'npc_kid', 'npc_old'];
const TOWN_CARS = ['car', 'car', 'car_mini', 'car_mini', 'car_van'];
const TOWN_SW = -3.5, TOWN_FW = -39.5;          // walking lines on the near (house side) and the far sidewalk
const TOWN_LANE = { 1: -13.5, '-1': -27.5 };    // lane centre by driving direction: +x next to the houses, −x on the far side
const TOWN_COL = {
  car: ['#d8443c', '#3a5fa8', '#f4f1ea', '#2a2a30', '#3e8948', '#feae34', '#8a8f98', '#68386c', '#2ce8f5'],
  skin: ['#f6d5b4', '#f2c9a0', '#e0ac7e', '#c68a5c', '#9a6440', '#6e4630'],
  hair: ['#2a2018', '#5a3a22', '#8a5a36', '#d8a85a', '#f0d890', '#b8443c', '#1b1b1f', '#e6e2d6'],
  top: ['#e8604c', '#3a5fa8', '#3e8948', '#feae34', '#f77bba', '#68386c', '#2ce8f5', '#f4f1ea', '#e43b44', '#63c74d'],
  legs: ['#3a5fa8', '#2a2a30', '#4a4e58', '#8a6a48', '#68386c', '#3e8948', '#c9a273'],
};
const TOWN_NAMES = {
  m: [tr('Миша', 'Mike'), tr('Петя', 'Pete'), tr('Ваня', 'John'), tr('Саша', 'Alex'), tr('Дима', 'Dan'), tr('Костя', 'Ken'), tr('Гоша', 'George'), tr('Лёва', 'Leo')],
  f: [tr('Аня', 'Anna'), tr('Маша', 'Mary'), tr('Катя', 'Kate'), tr('Оля', 'Olivia'), tr('Лена', 'Helen'), tr('Соня', 'Sophie'), tr('Нина', 'Nina'), tr('Вера', 'Vera')],
  k: [tr('Тёма', 'Tommy'), tr('Лиза', 'Lizzy'), tr('Федя', 'Freddy'), tr('Ася', 'Amy'), tr('Гриша', 'Gus'), tr('Мила', 'Milly')],
  o: [tr('Дедушка Ваня', 'Grandpa Joe'), tr('Дедушка Коля', 'Grandpa Nick'), tr('Дедушка Петя', 'Grandpa Pete')],
};
const TOWN_SAY = {
  grocery: tr('🛒 Иду за продуктами!', '🛒 Off to buy some groceries!'), cafe: tr('☕ Иду в кафе на чашечку кофе', '☕ Going for a cup of coffee'),
  furniture: tr('🛋️ Хочу присмотреть новый диван', '🛋️ Looking for a new sofa'), books: tr('📚 Иду за новой книжкой', '📚 Going to get a new book'),
  flowers: tr('🌷 Иду за цветами', '🌷 Going to buy some flowers'), visit: tr('🏡 Иду в гости к соседям', '🏡 Visiting the neighbours'),
  you: tr('🏡 Иду к вам в гости!', '🏡 Coming to visit you!'), stroll: tr('🌳 Гуляю, погода чудесная!', '🌳 Just a walk, lovely weather!'),
  home: tr('🛍️ Несу покупки домой', '🛍️ Taking my shopping home'),
};

const Town = {
  w: null, ppl: [], cars: [], spT: 0, carT: 0,
  reset(w) { this.w = w; this.ppl = []; this.cars = []; this.spT = 1; this.carT = .5; },
  ready() { return Lib.done && Lib.loaded >= Lib.total; },
  it(id) { const it = Lib.byId[id]; return it && it.state === 2 ? it : null; },
  // a neighbour or a car: a model instance with random colours, drawn like the animals (see Fauna.draw)
  make(it, slots, x, y, z, yaw) {
    const s = it.model.size, inst = makeInst(it, 0, 0, 0, 0, slots);
    return { it, inst, x, y, z, yaw, rad: Math.max(s[0], s[2]) / 8, ht: s[1] / 4, ph: Math.random() * 9, gait: 0 };
  },
  // ---- doors along the street: the home's front door, house doors and shop entrances (only for lots that are already built) ----
  doors(x0, x1) {
    const w = this.w, out = [], T = w.T, m = w.meta, lot = w.lot;
    if (lot && lot.sx >= x0 && 0 <= x1) out.push({ x: m.spawn.x, z: m.oz - 1, home: true, shop: null });
    for (let i = Math.floor(x0 / SLOT); i <= Math.floor(x1 / SLOT); i++) if (T.built(i)) out.push(w.slot(i).door);
    return out;
  },
  // ground under a walker: the first free cell above something solid around the street level
  ground(x, z, y) { const w = this.w, X = Math.floor(x), Z = Math.floor(z); for (let Y = Math.floor(y) + 3; Y > y - 6; Y--) if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z)) return Y; return null; },
  loaded(x, z) { return Fauna.loaded(x, z); },
  // ---- neighbours ----
  spawnPerson(p, want) {   // want: 'stroll' | 'shop' | 'visit' | 'home' — for tests and screenshots, otherwise random
    const ds = this.doors(p.x - 190, p.x + 190).filter(d => Math.abs(d.x - p.x) > 12 || Math.abs(d.z - p.z) > 12);
    // neighbours live in the other houses: your home is only ever a destination (they come to visit)
    const houses = ds.filter(d => !d.shop), homes = houses.filter(d => !d.home), shops = ds.filter(d => d.shop);
    if (!homes.length) return;
    let from, to, say, path;
    const side = (a, b) => [[a.x, a.z], [a.x, TOWN_SW], [b.x, TOWN_SW], [b.x, b.z]];
    const r = { home: 0, shop: .4, visit: .65, stroll: .9 }[want] ?? Math.random();
    if (shops.length && r < .25) {   // coming out of a shop and going home
      from = shops[Math.floor(Math.random() * shops.length)]; to = homes[Math.floor(Math.random() * homes.length)]; say = TOWN_SAY.home; path = side(from, to);
    } else {
      from = homes[Math.floor(Math.random() * homes.length)];
      const others = houses.filter(d => d !== from);
      if (shops.length && r < .6) { to = shops.reduce((a, b) => Math.abs(a.x - from.x) < Math.abs(b.x - from.x) ? a : b); say = TOWN_SAY[to.shop] || TOWN_SAY.grocery; path = side(from, to); }
      else if (others.length && r < .75) { to = others[Math.floor(Math.random() * others.length)]; say = to.home ? TOWN_SAY.you : TOWN_SAY.visit; path = side(from, to); }
      else {   // a stroll across the road: to the nearest zebra crossing, along the far sidewalk to the next one, back and home
        const c1 = Math.round(from.x / SLOT) * SLOT + (Math.random() - .5) * 5, c2 = c1 + (Math.random() < .5 ? -SLOT : SLOT) + (Math.random() - .5) * 5;
        say = TOWN_SAY.stroll; to = from;
        path = [[from.x, from.z], [from.x, TOWN_SW], [c1, TOWN_SW, 1], [c1, TOWN_FW], [c2, TOWN_FW, 1], [c2, TOWN_SW], [from.x, TOWN_SW], [from.x, from.z]];
      }
    }
    if (!to || !this.loaded(from.x, from.z)) return;
    const id = TOWN_PPL[Math.floor(Math.random() * TOWN_PPL.length)], it = this.it(id); if (!it) return;
    const pick = a => a[Math.floor(Math.random() * a.length)], C = TOWN_COL, sl = defSlots(it);
    // recolour: skin, hair, top, bottom (the slot order of all neighbour models starts with these four)
    sl[0][0] = pick(C.skin); if (id !== 'npc_old') sl[1][0] = pick(C.hair); sl[2][0] = pick(C.top); sl[3][0] = pick(C.legs);
    if (sl[6]) sl[6][0] = pick(C.top);
    const y = this.ground(from.x, from.z, LG + 2); if (y == null) return;
    // a little sideways offset, so that people walking towards each other do not walk through each other
    const off = (Math.random() - .5) * 2.4;
    path = path.map(q => [q[0], q[1] === TOWN_SW || q[1] === TOWN_FW ? q[1] + off : q[1], q[2] || 0]);
    const c = this.make(it, sl, from.x, y, from.z, 0);
    c.path = path; c.i = 1; c.say = say; c.sp = id === 'npc_old' ? 3.2 : id === 'npc_kid' ? 6.5 : 4.6 + Math.random() * 1.2; c.wait = 0; c.cross = false;
    c.name = pick(id === 'npc_kid' ? TOWN_NAMES.k : id === 'npc_old' ? TOWN_NAMES.o : id === 'npc_long' ? TOWN_NAMES.f : TOWN_NAMES.m);
    this.ppl.push(c);
  },
  // may a walker start crossing at x? Only if every car coming towards the crossing can still stop in front of it
  safe(x) {
    for (const k of this.cars) {
      const d = (x - k.x) * k.dir - k.len / 2;   // distance from the car's front to the crossing
      if (d < -2 || d > 90) continue;
      if (d < 3 || d < k.v * k.v / (2 * 30) + 6) return false;
    }
    return true;
  },
  stepPerson(c, dt, p) {
    if (c.wait > 0) { c.wait -= dt; c.gait += (0 - c.gait) * Math.min(1, dt * 9); return true; }
    const q = c.path[c.i]; if (!q) return false;
    const dx = q[0] - c.x, dz = q[1] - c.z, d = Math.hypot(dx, dz);
    // waiting at the curb for a gap in the traffic
    if (q[2] && !c.cross && d < .6) { if (!this.safe(c.x)) { c.gait += (0 - c.gait) * Math.min(1, dt * 9); c.yaw = _turn(c.yaw, q[1] < c.z ? Math.PI : 0, dt * 6); return true; } c.cross = true; c.i++; return true; }
    if (d < .5) { c.i++; c.cross = false; if (c.i >= c.path.length) return false; return true; }
    if (!this.loaded(c.x, c.z)) return true;
    c.yaw = _turn(c.yaw, Math.atan2(dx, dz), dt * 8);
    const k = Math.min(d, c.sp * dt); c.x += dx / d * k; c.z += dz / d * k;
    const g = this.ground(c.x, c.z, c.y); if (g != null) c.y = g > c.y ? Math.min(g, c.y + dt * 10) : Math.max(g, c.y - dt * 16);
    c.gait += (1 - c.gait) * Math.min(1, dt * 9);
    return true;
  },
  // ---- cars ----
  spawnCar(p) {
    const dir = Math.random() < .5 ? 1 : -1, x = p.x + (Math.random() < .5 ? -1 : 1) * (260 + Math.random() * 60), z = TOWN_LANE[dir];
    for (const k of this.cars) if (k.dir === dir && Math.abs(k.x - x) < 40) return;
    const id = TOWN_CARS[Math.floor(Math.random() * TOWN_CARS.length)], it = this.it(id); if (!it) return;
    const sl = defSlots(it); sl[0][0] = TOWN_COL.car[Math.floor(Math.random() * TOWN_COL.car.length)];
    const c = this.make(it, sl, x, LG, z, dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    c.dir = dir; c.len = it.model.size[2] / 4; c.vmax = 26 + Math.random() * 14; c.v = c.vmax * .8; c.roll = 0; c.stopT = 0; c.honkT = 0; c.wr = (id === 'car_van' ? 7 : 6) / 4;
    this.cars.push(c);
  },
  stepCar(c, dt, p) {
    const front = c.x + c.dir * c.len / 2, lane = c.z;
    // the nearest obstacle ahead: r — distance from the front bumper, b — how far before it to stop
    let gap = 1e9, why = null;
    const obst = (r, b, w) => { if (r > -1.5 && r - b < gap) { gap = r - b; why = w; } };
    for (const k of this.cars) if (k !== c && k.dir === c.dir) obst(((k.x - k.dir * k.len / 2) - front) * c.dir, 5, null);
    // people on the road: everybody stops in front of a walker, in both lanes
    for (const n of this.ppl) if (n.z < ROAD.z1 + 1 && n.z > ROAD.z0 - 1) obst((n.x - front) * c.dir, 7, null);
    // the player on the road in this lane (on foot or flying low)
    if (p.z < ROAD.z1 + 2 && p.z > ROAD.z0 - 2 && Math.abs(p.z - lane) < 9 && p.y < LG + 10) obst((p.x - front) * c.dir, 6, 'you');
    const vt = gap <= 0 ? 0 : Math.min(c.vmax, Math.sqrt(2 * 30 * gap));
    c.v = c.v > vt ? Math.max(vt, c.v - 90 * dt) : Math.min(vt, c.v + 12 * dt);
    c.x += c.dir * c.v * dt; c.roll += c.v * dt / c.wr;
    // waiting for the player for a while → a friendly beep
    if (c.v < .5 && why === 'you') { c.stopT += dt; c.honkT -= dt; if (c.stopT > 2.5 && c.honkT <= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 90) { c.honkT = 5; Sfx.play('honk'); toast(tr('🚗 Бип-бип! Дайте проехать', '🚗 Beep beep! Let me through'), 1500); } }
    else c.stopT = 0;
    c.gait = c.v > .5 ? 1 : 0;
  },
  update(dt, p) {
    const w = this.w; if (!w || !w.inf || !this.ready()) return;
    const town = Math.abs(p.z + 20) < 320 && p.y < LG + 260;
    // neighbours: fewer at night; only where there are houses around
    for (let i = this.ppl.length - 1; i >= 0; i--) { const c = this.ppl[i]; if (Math.abs(c.x - p.x) > 260 || !this.stepPerson(c, dt, p)) this.ppl.splice(i, 1); }
    this.spT -= dt;
    if (this.spT <= 0) { this.spT = 1.2; if (town && lifeOn(w.opt, 'people') && this.ppl.length < Math.round((Walk.night ? 3 : 11) * (w.T.pop || 1))) this.spawnPerson(p); }
    for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i]; if (Math.abs(c.x - p.x) > 360) this.cars.splice(i, 1); }
    // cars move after the walkers, the car ahead first, so that the queue keeps its gaps
    this.cars.sort((a, b) => b.x * b.dir - a.x * a.dir);
    for (const c of this.cars) this.stepCar(c, dt, p);
    this.carT -= dt;
    if (this.carT <= 0) { this.carT = 1.6 + Math.random() * 2; if (town && this.cars.length < Math.round((Walk.night ? 4 : 9) * (w.T.pop || 1))) this.spawnCar(p); }
    for (const c of this.ppl) c.inst.gait = c.gait;
  },
  // a door opens when a neighbour walks through it
  near(x, z, y) { for (const c of this.ppl) if (Math.abs(c.x - x) < 6 && Math.abs(c.z - z) < 6 && Math.abs(c.y - y) < 6) return true; return false; },
  // ---- drawing ----
  draw(cam, pass) {
    const t0 = Anim.t, e = cam.eye;
    const one = c => {
      const r = Math.max(c.rad, c.ht) + 1, d = Math.hypot(c.x - e[0], c.z - e[2]);
      if (d > 120 + c.rad * 40 || !cam.boxVisible(c.x - r, c.y - 1, c.z - r, c.x + r, c.y + c.ht + 2, c.z + r)) return;
      const M = c.inst.M, s = c.it.model.size, cs = Math.cos(c.yaw) * .25, sn = Math.sin(c.yaw) * .25, hx = s[0] / 2, hz = s[2] / 2;
      M[0] = cs; M[1] = 0; M[2] = -sn; M[3] = 0; M[4] = 0; M[5] = .25; M[6] = 0; M[7] = 0; M[8] = sn; M[9] = 0; M[10] = cs; M[11] = 0;
      M[12] = c.x - (cs * hx + sn * hz); M[13] = c.y; M[14] = c.z - (-sn * hx + cs * hz); M[15] = 1;
      c.inst.gait = c.gait; c.inst.roll = c.roll || 0; Anim.t = t0 + c.ph; drawInst(c.inst, pass);
    };
    if (!pass) for (const c of this.ppl) one(c);
    for (const c of this.cars) one(c);
    Anim.t = t0;
  },
  // ---- tapping: a ray against the "balls" of walkers and cars ----
  pick(o, d, maxT) {
    let best = null, bt = maxT;
    for (const c of this.ppl.concat(this.cars)) {
      const r = Math.max(c.rad, c.ht / 2) * .9 + .5, cx = c.x - o[0], cy = c.y + c.ht / 2 - o[1], cz = c.z - o[2], tc = cx * d[0] + cy * d[1] + cz * d[2];
      if (tc < 0 || tc - r > bt) continue;
      const q = cx * cx + cy * cy + cz * cz - tc * tc; if (q > r * r) continue;
      const t = tc - Math.sqrt(r * r - q); if (t < bt) { bt = Math.max(0, t); best = c; }
    }
    return best ? { npc: best, t: bt } : null;
  },
  tap(c) {
    if (c.dir) { Sfx.play('honk'); toast(tr('🚗 Бип-бип!', '🚗 Beep beep!'), 1400); return; }
    Sfx.play('hi'); c.wait = 2; c.yaw = Math.atan2(Walk.p.x - c.x, Walk.p.z - c.z);
    toast(`👋 ${c.name}: ${c.say}`, 2600);
  },
};

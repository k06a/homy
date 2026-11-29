// ---------- street life: neighbours running errands and cars that wait until the road is clear ----------
// The neighbours themselves live in 76_life.js (families, daily routine); here are the street helpers they use, the cars,
// the drawing and the taps. Walkers cross only at zebra crossings and only when the cars can stop.
// Cars drive in two lanes (right-hand traffic) and brake for the car ahead, for people on the road and for the player.
// Everything that drives is solid: the player cannot walk through it, but can jump on top and ride along (see "solid vehicles" below).
// Between sessions the vehicles are kept by Ent (the 'cars' kind at the end of the file): every vehicle has its own seed that its looks and crew follow from,
// so a saved one is the seed plus where it is and how it moves.
// What drives along the street: [kind, weight, how much the weight follows the character of the street: −1 — a city thing, +1 — a country thing]
// (the character itself follows from the world seed, see Town.reset)
const TOWN_KINDS = [['car', 2.4, 0], ['car_mini', 2, -.3], ['car_van', 1.2, 0], ['car_pickup', 1.6, .5], ['car_bus', .9, -.6], ['tractor', .5, 1], ['rider', .6, 1], ['wagon', .45, 1], ['bike', 1.1, 0]];
// vehicle bodies, in model voxels: wr — wheel radius, hip — height of the hips of those sitting there,
// seats — [sideways from the middle, z] (the driver first; the passenger seats of the bus are generated below), sh — solid up to this height (cells)
const TOWN_VEH = {
  car: { wr: 6, hip: 5, seats: [[7, 44], [-7, 44], [7, 30], [-7, 30]] }, car_mini: { wr: 6, hip: 6.5, seats: [[6.5, 34], [-6.5, 34], [6.5, 22], [-6.5, 22]] },
  car_van: { wr: 7, hip: 15, seats: [[8, 54], [-8, 54], [8, 34], [-8, 34]] }, car_pickup: { wr: 6, hip: 6, seats: [[7, 53], [-7, 53]] },
  car_bus: { wr: 8, hip: 18, seats: [[10, 155]] }, tractor: { wr: 11, hip: 20, seats: [[0, 12], [-11, 13]] },
  trailer_horse: { wr: 5 }, cart_hay: { wr: 6, hip: 25, seats: [[-5, 40], [6, 45], [0, 34]] }, horse: { hip: 28, seats: [[0, 17], [0, 8]] }, bicycle: { hip: 16, seats: [[0, 11], [0, 4]], sh: 9 },
};
(() => { const s = TOWN_VEH.car_bus.seats; for (let z = 8; z < 140; z += 16) for (const x of [-14, -8, 8, 14]) if (!(x < 0 && z > 60 && z < 90)) s.push([x, z + 6]); })();
const TOWN_EMO = { car_pickup: '🛻', car_bus: '🚌', tractor: '🚜', car_van: '🚐', car_mini: '🚙', horse: '🐎', cart_hay: '🌾', trailer_horse: '🐴', bicycle: '🚲' };
const TOWN_BUS = ['#f4f1ea', '#feae34', '#d8443c', '#3a5fa8', '#3e8948', '#2ce8f5', '#f2c14e'];
const TOWN_HORSE = ['#8a5a36', '#5a3a22', '#2a2018', '#e8e2d5', '#c9a273', '#8a8f98', '#b5705a'];
const TOWN_SW = -3.5, TOWN_FW = -39.5;          // walking lines on the near (house side) and the far sidewalk
const TOWN_LANE = { 1: -13.5, '-1': -27.5 };    // lane centre by driving direction: +x next to the houses, −x on the far side
const TOWN_EDGE = { 1: -6.9, '-1': -33.1 };     // cyclists keep to the very edge of the road, the cars pass them
const TOWN_COL = {
  car: ['#d8443c', '#3a5fa8', '#f4f1ea', '#2a2a30', '#3e8948', '#feae34', '#8a8f98', '#68386c', '#2ce8f5'],
  skin: ['#f6d5b4', '#f2c9a0', '#e0ac7e', '#c68a5c', '#9a6440', '#6e4630'],
  hair: ['#2a2018', '#5a3a22', '#8a5a36', '#d8a85a', '#f0d890', '#b8443c', '#1b1b1f', '#e6e2d6'],
  top: ['#e8604c', '#3a5fa8', '#3e8948', '#feae34', '#f77bba', '#68386c', '#2ce8f5', '#f4f1ea', '#e43b44', '#63c74d', '#c9785a', '#8a5a7a', '#2a2a30', '#e2b84a', '#5a9aa8', '#b5705a', '#9fd0ff', '#6f9a7a'],
  legs: ['#3a5fa8', '#2a2a30', '#4a4e58', '#8a6a48', '#68386c', '#3e8948', '#c9a273', '#6e5a48', '#b8443c', '#34506b', '#e8e2d5'],
  shoes: ['#3a2a22', '#1b1b1f', '#f4f4f0', '#b8443c', '#8a5a36', '#3a5fa8'],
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
  w: null, ppl: [], cars: [], carT: 0,
  reset(w) { this.w = w; this.ppl = []; this.cars = []; this.carT = .5; this.R = RNG(((w.seed | 0) ^ 0x51ed27) >>> 0); this.ride = this.rideC = null; this.offT = 0; this.pend = null; Drive.reset();
    this.rural = hash2(17, 71, (w.seed | 0) + 4242);   // 0 — a city street (buses, small cars) … 1 — a country road (tractors, horses, pickups)
    Life.reset(w); Folk.reset();
  },
  ready() { return Lib.done && Lib.loaded >= Lib.total; },
  it(id) { const it = Lib.byId[id]; return it && it.state === 2 ? it : null; },
  // a neighbour or a car: a model instance with random colours, drawn like the animals (see Fauna.draw)
  make(it, slots, x, y, z, yaw) {
    const s = it.model.size, inst = makeInst(it, 0, 0, 0, 0, slots);
    return { it, inst, x, y, z, yaw, rad: Math.max(s[0], s[2]) / 8, ht: s[1] / 4, ph: Math.random() * 9, gait: 0 };
  },
  // ground under a walker: the first free cell above something solid around the street level
  ground(x, z, y) { const w = this.w, X = Math.floor(x), Z = Math.floor(z); for (let Y = Math.floor(y) + 3; Y > y - 6; Y--) if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z)) return Y; return null; },
  loaded(x, z) { return Fauna.loaded(x, z); },
  // may a walker start crossing at x? Only if every car coming towards the crossing can still stop in front of it
  safe(x) {
    for (const k of this.cars) {
      const d = (x - k.x) * k.dir - k.len / 2 - k.head;   // distance from the car's front to the crossing
      if (d < -2 || d > 90) continue;
      if (d < 3 || d < k.v * k.v / (2 * 30) + 6) return false;
    }
    return true;
  },
  // ---- vehicles ----
  // A vehicle is a chain of units along the lane: the car itself, then what it tows (a horse trailer, a hay cart) or what pulls it
  // (the horse of a wagon). Every unit is a model with its own crew: the driver and passengers (the same townsfolk as on the street:
  // different ages, looks and clothes), the horses in a trailer, a dog in the bed of a pickup. The stream of traffic follows from the world seed.
  // sv — a row of the 'cars' kind: the same vehicle again, put back where it was
  spawnCar(p, sv) {
    const seed = sv ? sv.seed : (this.R() * 4294967296) >>> 0, R = RNG(seed), dir = R.chance(.5) ? 1 : -1, x0 = p.x + (R.chance(.5) ? -1 : 1) * (260 + R() * 60), x = sv ? sv.x : x0, rr = this.rural * 2 - 1;
    let tot = 0; for (const k of TOWN_KINDS) tot += k[1] * (1 + k[2] * rr);
    let kind = 'car', t = R() * tot; for (const k of TOWN_KINDS) { t -= k[1] * (1 + k[2] * rr); if (t <= 0) { kind = k[0]; break; } }
    if (sv) kind = sv.kind || kind; else if (this.force) kind = this.force;   // for tests
    const edge = kind === 'bike', z = (edge ? TOWN_EDGE : TOWN_LANE)[dir], yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    if (!sv && (x < this.w.T.rdx0 + 30 || x > this.w.T.rdx1 - 30)) return;   // the street does not reach there (a dead end, see Terr.rdk)
    if (!sv) for (const k of this.cars) if (k.dir === dir && !k.edge === !edge && Math.abs(k.x - x) < 70) return;
    const skin = R.pick(TOWN_COL.skin), sex = () => R.chance(.5) ? 'm' : 'f';
    const unit = (id, col) => { const it = this.it(id); if (!it) return null; const sl = defSlots(it); if (col) sl[0][0] = col; return this.unit(id, sl, x, z, yaw); };
    // somebody (or some animal) riding in a unit: sx, sz — model voxels sideways from the middle and along, hy — where their feet would be
    const put = (u, o, sx, sz, hy) => { o.sx = sx / 4; o.sz = (sz - u.it.model.size[2] / 2) / 4; o.sy = hy / 4; u.crew.push(o); };
    const sit = (u, n, role, legs, arms) => { const o = Life.person(R, role, sex(), skin, x, z); if (!o) return; o.inst.legs = legs; o.inst.arms = arms; this.seat(u, o, n); u.crew.push(o); };
    const beast = (u, id, sx, sz, hy, col) => { const it = this.it(id); if (!it) return; const sl = defSlots(it); if (col) sl[0][0] = col; put(u, this.make(it, sl, x, LG, z, yaw), sx, sz, hy); };
    const grown = () => R.chance(.15) ? 'o' : 'a';
    const main = kind === 'rider' ? 'horse' : kind === 'wagon' ? 'cart_hay' : kind === 'bike' ? 'bicycle' : kind;
    const c = unit(main, kind === 'rider' ? R.pick(TOWN_HORSE) : main === 'cart_hay' ? null : R.pick(kind === 'car_bus' ? TOWN_BUS : TOWN_COL.car)); if (!c) return;
    c.units = [c]; c.kind = kind; c.edge = edge; c.vmax = 26 + R() * 14; c.mode = 'lane'; c.dir = dir;
    // behind: tucked a little under the bumper; in front: between the shafts
    const hook = (u, front, lap) => { if (!u) return null; u.off = (front ? 1 : -1) * (c.len / 2 + u.len / 2 - lap); c.units.push(u); return u; };
    const horsebox = () => {
      const t = hook(unit('trailer_horse', R.pick(['#e9ecef', '#c9ccd2', '#f4f1ea', '#8a8f98', '#e2b84a'])), false, .5); if (!t) return;
      if (R.chance(.4)) { beast(t, 'horse', -6.5, 28, 10, R.pick(TOWN_HORSE)); beast(t, 'horse', 6.5, 28, 10, R.pick(TOWN_HORSE)); } else beast(t, 'horse', R.chance(.5) ? 5 : -5, 28, 10, R.pick(TOWN_HORSE));
    };
    switch (kind) {
      case 'car_pickup': {
        sit(c, 0, grown(), 1, 4); if (R.chance(.5)) sit(c, 1, R.chance(.2) ? 'k' : grown(), 1, 0);
        const q = R(); if (q < .35) horsebox(); else if (q < .5) hook(unit('cart_hay'), false, .5); else if (q < .8) beast(c, 'pet_dog', R.chance(.5) ? 6 : -6, 30, 11);
        break;
      }
      case 'car_bus': {   // a driver and 3 to 14 passengers in random seats
        sit(c, 0, 'a', 1, 4); c.vmax = 22 + R() * 8;
        const free = c.veh.seats.map((s, i) => i).slice(1);
        for (let n = 3 + Math.floor(R() * 12); n > 0 && free.length; n--) sit(c, free.splice(Math.floor(R() * free.length), 1)[0], R.chance(.6) ? 'a' : R.chance(.5) ? 'o' : 'k', 1, 0);
        break;
      }
      case 'tractor': sit(c, 0, grown(), 1, 4); c.vmax = 13 + R() * 4; if (R.chance(.65)) hook(unit('cart_hay'), false, .5); break;
      case 'rider': sit(c, 0, R.chance(.25) ? 'k' : 'a', 0, 4); c.vmax = 14 + R() * 5; break;
      case 'wagon': { if (!hook(unit('horse', R.pick(TOWN_HORSE)), true, 3.5)) return; sit(c, 0, grown(), 1, 4); if (R.chance(.4)) sit(c, 1, 'k', 1, 0); c.vmax = 11 + R() * 4; break; }
      case 'bike': sit(c, 0, R.chance(.3) ? 'k' : 'a', 2, 4); c.vmax = 11 + R() * 6; break;
      default:   // a car: often a passenger next to the driver and kids or grandparents in the back
        sit(c, 0, grown(), 1, 4);
        if (R.chance(.55)) sit(c, 1, R.chance(.2) ? 'o' : R.chance(.15) ? 'k' : 'a', 1, 0);
        if (R.chance(.45)) { const n = R.chance(.5) ? 2 : 3; sit(c, n, R.chance(.7) ? 'k' : 'o', 1, 0); if (R.chance(.5)) sit(c, 5 - n, 'k', 1, 0); }
        if (kind === 'car_van' && R.chance(.15)) horsebox();
    }
    // how far the chain reaches beyond the main unit, ahead and behind
    c.head = 0; c.tail = 0; for (const u of c.units) { u.car = c; c.head = Math.max(c.head, u.off + u.len / 2 - c.len / 2); c.tail = Math.max(c.tail, -u.off + u.len / 2 - c.len / 2); }
    c.v = c.vmax * .8; c.dist = 0; c.stopT = 0; c.honkT = 0; c.seed = seed;
    if (sv) { c.z = sv.z; c.y = sv.y; c.yaw = sv.yaw; c.v = sv.v; c.stuck = 0; c.rev = 0; c.mode = TOWN_MODES[sv.mode] || 'lane'; if (c.mode === 'you') c.mode = c.occ[0] ? 'back' : 'park'; }
    this.place(c, 1); this.cars.push(c); return c;
  },
  // a vehicle of the last session: one from the traffic (from its seed), or the player's own one that was being driven; the player goes back to their seat
  revive(r, p) {
    const c = r.own ? Drive.own(r.kind, r.sl ? JSON.parse(r.sl) : null, r.x, r.y, r.z, r.yaw, r.vo) : this.spawnCar(p, r); if (!c) return;
    if (r.you) { const u = c.units[(r.you - 1) >> 6], n = (r.you - 1) & 63, yaw = p.yaw, pitch = p.pitch; if (u && u.veh.seats && u.veh.seats[n]) { Drive.enter({ u, n }); p.yaw = yaw; p.pitch = pitch; } }
    if (c.own && Walk.ride !== c) Drive.park(c);
  },
  // a unit of a vehicle: a model on the road with seats, a crew and a solid shape
  unit(id, slots, x, z, yaw) {
    const it = this.it(id); if (!it) return null;
    const u = this.make(it, slots || defSlots(it), x, LG, z, yaw), s = it.model.size;
    u.id = id; u.dir = Math.sin(yaw) < 0 ? -1 : 1; u.len = s[2] / 4; u.wid = s[0] / 4; u.off = 0; u.roll = 0; u.crew = []; u.occ = []; u.veh = TOWN_VEH[id] || {};
    // the solid shape: the top of every 20 cm column of the model (moving parts left out), in whole cells
    u.hc = it.model.hc || (it.model.hc = Uint8Array.from(it.model.hmap, v => v ? Math.max(1, Math.round(v / 4)) : 0));
    return u;
  },
  // a person takes seat n of the unit (and frees the one they had)
  seat(u, o, n) {
    const st = u.veh.seats[n]; if (o.seat != null && u.occ[o.seat] === o) u.occ[o.seat] = null;
    o.sx = st[0] / 4; o.sz = (st[1] - u.it.model.size[2] / 2) / 4; o.sy = (u.veh.hip - o.inst.hip + (o.inst.legs === 1 && o.inst.hip < 8 ? 2 : 0)) / 4; u.occ[n] = o; o.seat = n;
  },
  // the units follow the main one along its heading; wheels roll with the distance driven, hooves trot while moving
  place(c, dt) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    for (const u of c.units) {
      u.x = c.x + fx * u.off; u.z = c.z + fz * u.off; u.y = c.y; u.yaw = c.yaw; u.tilt = c.tilt || 0; u.jy = c.jy || 0;
      if (u.veh.wr) u.roll = c.dist / (u.veh.wr / 4); else u.gait += ((Math.abs(c.v) > .5 ? 1 : 0) - u.gait) * Math.min(1, dt * 6);
    }
  },
  stepCar(c, dt, p) {
    const front = c.x + c.dir * (c.len / 2 + c.head), lane = c.z;
    // the nearest obstacle ahead: r — distance from the front bumper, b — how far before it to stop
    let gap = 1e9, why = null;
    const obst = (r, b, w) => { if (r > -1.5 && r - b < gap) { gap = r - b; why = w; } };
    for (const k of this.cars) {
      if (k === c) continue;
      if (k.mode === 'lane') { if (k.dir === c.dir && !k.edge === !c.edge) obst(((k.x - k.dir * (k.len / 2 + k.tail)) - front) * c.dir, 5, null); }
      // a vehicle that left its lane (the player drives it, or its driver is on the way back) and stands across this one
      else for (const u of k.units) if (Math.abs(u.z - lane) < c.wid / 2 + u.wid / 2 + u.len / 2 * Math.abs(Math.cos(u.yaw)) + .5) obst((u.x - front) * c.dir - u.len / 2 * Math.abs(Math.sin(u.yaw)) - u.wid / 2 * Math.abs(Math.cos(u.yaw)), 4, k.mode === 'you' ? 'you' : null);
    }
    // people on the road: everybody stops in front of a walker, in both lanes
    for (const n of this.ppl) if (n.z < ROAD.z1 + 1 && n.z > ROAD.z0 - 1) obst((n.x - front) * c.dir, 7, null);
    // the player on the road in this lane (on foot or flying low); a player who rides on a roof is not in the way
    if (!this.ride && !Walk.ride && p.z < ROAD.z1 + 2 && p.z > ROAD.z0 - 2 && Math.abs(p.z - lane) < (c.edge ? 3 : 9) && p.y < LG + 10) obst((p.x - front) * c.dir, 6, 'you');
    const vt = gap <= 0 ? 0 : Math.min(c.vmax, Math.sqrt(2 * 30 * gap));
    c.v = c.v > vt ? Math.max(vt, c.v - 90 * dt) : Math.min(vt, c.v + 12 * dt);
    c.x += c.dir * c.v * dt; c.dist += c.v * dt; this.place(c, dt);
    // waiting for the player for a while → a friendly beep (a bell, a neigh)
    if (c.v < .5 && why === 'you') {
      c.stopT += dt; c.honkT -= dt;
      if (c.stopT > 2.5 && c.honkT <= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 90) {
        c.honkT = 5;
        if (c.kind === 'rider' || c.kind === 'wagon') { Sfx.animal('horse'); toast(tr('🐎 Тпру! Дайте проехать', '🐎 Whoa! Let us through'), 1500); }
        else if (c.edge) { Sfx.play('bell'); toast(tr('🚲 Дзынь-дзынь! Дайте проехать', '🚲 Ring ring! Let me through'), 1500); }
        else { Sfx.play('honk'); toast((TOWN_EMO[c.id] || '🚗') + tr(' Бип-бип! Дайте проехать', ' Beep beep! Let me through'), 1500); }
      }
    } else c.stopT = 0;
  },
  // ---- solid vehicles ----
  // Every unit is a height field in its own cells (vehicles only drive along x, so it stays axis-aligned): the player's box hits it like blocks,
  // lands on top exactly at a cell height, and is carried along while standing there (see update and Walk.mantle / Walk.shift).
  // the highest column of the unit under the player's footprint, in cells above its wheels (0 — the footprint misses it)
  topU(u, x, z) {
    const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), dx = x - u.x, dz = z - u.z, a = dx * fx + dz * fz + u.len / 2, b = dx * fz - dz * fx + u.wid / 2, m = u.it.model, e = 1e-6;
    const k0 = Math.max(0, Math.floor(a - PW + e)), k1 = Math.min(m.cd - 1, Math.floor(a + PW - e)), i0 = Math.max(0, Math.floor(b - PW + e)), i1 = Math.min(m.cw - 1, Math.floor(b + PW - e));
    let t = 0; for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const h = u.hc[k * m.cw + i]; if (h > t) t = h; }
    return t && u.veh.sh ? u.veh.sh : t;   // sh: a cyclist is solid together with the bicycle
  },
  hitU(u, x, y, z) { if (y + PH <= u.y || Math.abs(u.x - x) > u.len || Math.abs(u.z - z) > u.len) return false; const t = this.topU(u, x, z); return t > 0 && y < u.y + t - 1e-6; },
  // does the player's box at (x, y, z) run into a vehicle
  hit(x, y, z) { for (const c of this.cars) if (Math.abs(c.x - x) < 70 && Math.abs(c.z - z) < 70) for (const u of c.units) if (this.hitU(u, x, y, z)) return true; return false; },
  // the height of the vehicle surface under the footprint (null — nothing there)
  top(x, z) { let t = null; for (const c of this.cars) if (Math.abs(c.x - x) < 70 && Math.abs(c.z - z) < 70) for (const u of c.units) { const h = this.topU(u, x, z); if (h && (t == null || u.y + h > t)) t = u.y + h; } return t; },
  // the unit the player stands on
  rideOf(p) { for (const c of this.cars) if (Math.abs(c.x - p.x) < 70 && Math.abs(c.z - p.z) < 70) for (const u of c.units) { const h = this.topU(u, p.x, p.z); if (h && Math.abs(p.y - u.y - h) < .05) return u; } return null; },
  update(dt, p) {
    const w = this.w; if (!w || !w.inf || !this.ready()) return;
    const town = Math.abs(p.z + 20) < 320 && p.y < LG + 260;
    if (this.pend) { const rows = this.pend; this.pend = null; for (const r of rows) this.revive(r, p); }
    // neighbours live their own lives (see Life); here is the list of those who can be seen
    if (lifeOn(w.opt, 'people')) Life.update(dt, p); else if (Life.fams.size) Life.reset(w);   // the "people" switch of the world
    this.ppl = Life.vis;
    Folk.update(dt, p, w, lifeOn(w.opt, 'people'));   // the people of cities and villages (77_folk.js)
    for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i]; if ((Math.hypot(c.x - p.x, c.z - p.z) > 360 || c.mode === 'lane' && (c.x < w.T.rdx0 - 4 || c.x > w.T.rdx1 + 4)) && c.mode !== 'you' && !c.own && (!Walk.ride || Walk.ride.car !== c)) this.cars.splice(i, 1); }
    // cars move after the walkers, the car ahead first, so that the queue keeps its gaps
    this.cars.sort((a, b) => b.x * b.dir - a.x * a.dir);
    // whatever the player stands on carries them along; a bumper that reaches the player pushes them ahead
    const seated = !!Walk.ride, ride = this.ride = seated ? null : this.rideOf(p), ry = ride ? ride.yaw : 0, rl = ride ? Drive.local(ride, p.x, p.z) : null;
    for (const c of this.cars) if (c.mode === 'lane') this.stepCar(c, dt, p); else Drive.step(c, dt, p);
    if (ride) {
      const [nx, nz] = Drive.world(ride, rl[0], rl[1]), moved = Math.hypot(nx - p.x, nz - p.z);
      Walk.shift(nx - p.x, nz - p.z); p.yaw += ride.yaw - ry; this.offT = 0;
      if (this.rideC !== ride.car && moved > 5 * dt) { this.rideC = ride.car; toast((TOWN_EMO[ride.id] || '🚗') + tr(' Поехали! Держись крепче', ' Off we go! Hold on tight'), 1800); }
    } else if ((this.offT += dt) > 1.5) this.rideC = null;
    if (!seated) for (const c of this.cars) for (const u of c.units) if (this.hitU(u, p.x, p.y, p.z)) {
      const sg = c.v < 0 ? -1 : 1, fx = Math.sin(u.yaw) * sg, fz = Math.cos(u.yaw) * sg, need = (u.x - p.x) * fx + (u.z - p.z) * fz + u.len / 2 + PW + .02;
      if (need > 0 && need < 3) Walk.shift(fx * need, fz * need);
    }
    Drive.tick(dt, p);
    this.carT -= dt;
    if (this.carT <= 0) { this.carT = 1.6 + this.R() * 2; if (town && this.cars.length < Math.round((Walk.night ? 4 : 9) * (w.T.pop || 1))) this.spawnCar(p); }
  },
  // a door opens when a neighbour walks through it
  near(x, z, y) { for (const c of this.ppl) if (Math.abs(c.x - x) < 6 && Math.abs(c.z - z) < 6 && Math.abs(c.y - y) < 6) return true; return false; },
  // ---- drawing ----
  draw(cam, pass) {
    const t0 = Anim.t, e = cam.eye;
    const one = c => {
      const r = Math.max(c.rad, c.ht) + 1, d = Math.hypot(c.x - e[0], c.z - e[2]), y = c.y + (c.jy || 0);
      if (c === Feed.skip || d > 120 + c.rad * 40 || !cam.boxVisible(c.x - r, y - 3, c.z - r, c.x + r, y + c.ht + 2, c.z + r)) return;
      // model voxels → world: turned by the yaw around the vertical and, for those lying down, tilted back around the feet
      const M = c.inst.M, s = c.it.model.size, cs = Math.cos(c.yaw) * .25, sn = Math.sin(c.yaw) * .25, hx = s[0] / 2, hz = s[2] / 2, tc = c.tilt ? Math.cos(c.tilt) : 1, ts = c.tilt ? Math.sin(c.tilt) : 0;
      M[0] = cs; M[1] = 0; M[2] = -sn; M[3] = 0; M[4] = sn * ts; M[5] = .25 * tc; M[6] = cs * ts; M[7] = 0; M[8] = sn * tc; M[9] = -.25 * ts; M[10] = cs * tc; M[11] = 0;
      M[12] = c.x - (M[0] * hx + M[8] * hz); M[13] = y - M[9] * hz; M[14] = c.z - (M[2] * hx + M[10] * hz); M[15] = 1;
      c.inst.gait = c.gait; c.inst.roll = c.roll || 0; Anim.t = t0 + c.ph; drawInst(c.inst, pass);
    };
    if (!pass) { for (const c of this.ppl) one(c); for (const c of Life.dogs) one(c); for (const c of Folk.list) one(c); }
    // the player's own body: in the third person view and on the neighbours' screens (seated in a vehicle it is drawn with the crew)
    { const me = Walk.me; if (!pass && me && !Walk.ride && (Walk.body || cam === Feed.cam)) one(me); }
    for (const v of this.cars) for (const c of v.units) {
      one(c);
      // those inside sit in their seats and ride along (in a car only heads and shoulders show in the windows)
      if (!pass && c.crew.length && Math.hypot(c.x - e[0], c.z - e[2]) < 150) { const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw); for (const o of c.crew) { o.x = c.x + cs * o.sx + sn * o.sz; o.z = c.z - sn * o.sx + cs * o.sz; o.y = c.y + (c.jy || 0) + o.sy; o.yaw = c.yaw; one(o); } }
      // the player's own body in the seat, when the camera looks from outside (see the third-person view)
      if (!pass && Walk.ride === c && Walk.me && Walk.tpOn && Walk.tpOn()) { const o = Walk.me, q = Drive.seatAB(c, Walk.seat), xz = Drive.world(c, q[0], q[1]); o.x = xz[0]; o.z = xz[1]; o.y = c.y + (c.jy || 0) + (c.veh.hip - o.inst.hip) / 4; o.yaw = c.yaw; o.inst.legs = 1; o.gait = 0; one(o); }
    }
    Anim.t = t0;
    // the picnic blankets with what is on them
    for (const i of Life.props) if (Math.hypot(i.x - e[0], i.z - e[2]) < 160) drawInst(i, pass);
  },
  // leashes: a thin sagging line from the owner's hand to the dog's collar
  drawLines(cam) {
    let on = false; const e = cam.eye;
    for (const d of Life.dogs) {
      const o = d.owner; if (!o || !d.leash || o.hide || Math.hypot(d.x - e[0], d.z - e[2]) > 110) continue;
      if (!this.lvao) { this.lvao = gl.createVertexArray(); gl.bindVertexArray(this.lvao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0); }
      if (!on) { on = true; gl.useProgram(PFLAT.p); gl.uniformMatrix4fv(PFLAT.u.uVP, false, cam.vp); gl.uniform4f(PFLAT.u.uColor, .78, .16, .14, 1); gl.bindVertexArray(this.lvao); gl.depthMask(true); }
      const ax = o.x + Math.cos(o.yaw) * 1.3 + Math.sin(o.yaw) * .9, ay = o.y + o.ht * .47, az = o.z - Math.sin(o.yaw) * 1.3 + Math.cos(o.yaw) * .9;
      const bx = d.x + Math.sin(d.yaw) * 1.4, by = d.y + d.ht * .72, bz = d.z + Math.cos(d.yaw) * 1.4, mx = (ax + bx) / 2, my = Math.min(ay, by) + .25 - Math.min(.9, Math.hypot(ax - bx, az - bz) * .12), mz = (az + bz) / 2;
      gl.uniform3f(PFLAT.u.uOff, ax, ay, az); gl.uniform3f(PFLAT.u.uSize, mx - ax, my - ay, mz - az); gl.drawArrays(gl.LINES, 0, 2);
      gl.uniform3f(PFLAT.u.uOff, mx, my, mz); gl.uniform3f(PFLAT.u.uSize, bx - mx, by - my, bz - mz); gl.drawArrays(gl.LINES, 0, 2);
    }
    if (on) { gl.depthMask(false); gl.useProgram(PM.p); }
  },
  // ---- tapping: a ray against the "balls" of walkers and cars ----
  pick(o, d, maxT) {
    let best = null, bt = maxT;
    for (const c of this.ppl.concat(Life.dogs, Folk.list, ...this.cars.map(c => c.units))) {
      const r = Math.max(c.rad, c.ht / 2) * .9 + .5, cx = c.x - o[0], cy = c.y + c.ht / 2 - o[1], cz = c.z - o[2], tc = cx * d[0] + cy * d[1] + cz * d[2];
      if (tc < 0 || tc - r > bt) continue;
      const q = cx * cx + cy * cy + cz * cz - tc * tc; if (q > r * r) continue;
      const t = tc - Math.sqrt(r * r - q); if (t < bt) { bt = Math.max(0, t); best = c; }
    }
    return best ? { npc: best, t: bt } : null;
  },
  tap(c) {
    if (c.dir) {
      if (c.id === 'horse') { Sfx.animal('horse'); toast(tr('🐎 Иго-го!', '🐎 Neigh!'), 1400); }
      else if (c.id === 'bicycle') { Sfx.play('bell'); toast(tr('🚲 Дзынь-дзынь!', '🚲 Ring ring!'), 1400); }
      else { Sfx.play('honk'); toast((TOWN_EMO[c.car.id] || '🚗') + tr(' Бип-бип!', ' Beep beep!'), 1400); }
      return;
    }
    if (c.folk) return Folk.tap(c);
    Life.tap(c);
  },
};

// ---- between sessions (see Ent) ----
// 'cars': everything that drives. seed — what the vehicle and its crew follow from (kind is kept too, in case the mix of the traffic changes), then where it is
// and how it moves; mode — an index into TOWN_MODES; you — 0, or 1 + unit * 64 + seat if the player sits in it;
// own — a piece of furniture the player took for a drive (kind is its item id, sl its colours, vo its height offset).
// A new part of a vehicle's state (a route, a stop, a passenger…) is one more field of the row here.
const TOWN_MODES = ['lane', 'you', 'back', 'park'];
Ent.reg('cars', { v: 1, q: { x: 8, y: 8, z: 8, yaw: 40, v: 4 },
  save() {
    const out = (Town.pend || []).slice();
    for (const c of Town.cars) { const u = Walk.ride && Walk.ride.car === c ? Walk.ride : null; out.push({ seed: c.seed >>> 0, kind: c.kind, x: c.x, y: c.y, z: c.z, yaw: _ang(c.yaw), v: c.v, mode: Math.max(0, TOWN_MODES.indexOf(c.mode)),
      you: u ? 1 + c.units.indexOf(u) * 64 + Walk.seat : 0, own: c.own ? 1 : 0, vo: c.own ? c.own.vo : 0, sl: c.own ? JSON.stringify(c.inst.slots) : '' }); }
    return out;
  },
  load(rows) { Town.pend = rows.length ? rows : null; },
});

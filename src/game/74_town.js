// ---------- street life: traffic, vehicles, seats, collisions and frame update (routes/streams in 74_town_spawn.js, draw in 74_town_draw.js) ----------
// Walkers cross at zebra crossings when cars can stop. Cars drive in two lanes (right-hand traffic) and brake for obstacles ahead.
// Every vehicle has its own seed that its looks and crew follow from; solid heightfields let the player jump on top and ride along.
const TOWN_RAGE = [120, 60];
const RD_NEAR = 300;   // a car that sets off inside the circle is made no nearer to the player (cells)
const RD_ROW = 6, RD_GATE = { r: 420, n: 12 };   // …so many that stand in the lane whatever for, or so many (n) that stand within r of its end: a town that is full
const RD_STORE = { n: 18, s: 300 };   // a full lane still takes in who comes out of a town (Town.rdTakes): while fewer than n stand in it and nobody in its first s cells
const STRAY = { d: 14, t: 1, on: 5 };   // cells beside its way, seconds: a driver who has lost it (Town.astray); cells beside it that a touch may put him and he drives on (Town.onWay)
const RM_SWING = 4;   // cells a driver goes beside its lane to take a turn back in one go (Town.rmSharp)
const RD_WIDE = .5;   // the wheels' lock (Vcls, sa) up to which a vehicle is too wide in its turns for the street of a village (Town.rdCar)
const RD_VILLAGE = 450;   // vehicles an hour the street of a village lets through each way (Town.rdFlow)
const BACK_MS = 6, BACK_S = 8;   // the saved vehicles come back: ms a frame, and after so many seconds without waiting for their models (Town.back)
const RD_LAY = 4;   // ms a frame for the lanes of roads that have come within reach (Town.rdReady)
const RD_FULL = 2;   // so many cars waiting to turn round at the end of a lane: it sends no more (Town.rdFull)
const RD_HOURS = [.1, .06, .05, .05, .08, .18, .45, .85, 1, .8, .68, .7, .74, .74, .75, .82, .93, 1, .88, .66, .52, .42, .32, .2];
const TOWN_VL = 34;
const TOWN_KINDS = [['car', 2.4, 0], ['car_mini', 2, -.3], ['car_van', 1.2, 0], ['car_pickup', 1.6, .5], ['car_xl', .9, .2], ['car_tri', .35, -.4], ['car_monster', .03, .5], ['car_bus', .9, -.6], ['tractor', .5, 1], ['rider', .6, 1], ['wagon', .45, 1], ['bike', 1.1, 0], ['moto', .7, 0], ['moped', .6, -.2], ['scoot', .8, -.5], ['quad', .3, 1], ['golf', .15, 0], ['car_tow', .1, 0]];
const TOWN_VEH = {
  car_fire: { wr: 10, hip: 24, seats: [[11, 136], [-11, 136]] },
  car_crane: { wr: 12, hip: 23, seats: [[11, 182], [-11, 182]] },
  motorcycle: { wr: 6.4, hip: 16, seats: [[0, 17], [0, 7]], sh: 9, lean: 1, ride: 'moto' },
  quad: { wr: 5.4, hip: 16, seats: [[0, 18], [0, 11]], off: { step: 3, wade: 3 }, ride: 'moto' },
  golf_cart: { wr: 4.4, hip: 15, seats: [[6, 25], [-6, 25]] },
  kick_scooter: { wr: 2.4, st: 3, hip: 18, seats: [[0, 12]], stand: [[0, 5, 0]], sh: 9, lean: 1 },
  scooter: { wr: 3.6, hip: 16, seats: [[0, 13], [0, 4]], sh: 9, lean: 1, ride: 'moto' },
  escooter: { wr: 2.9, st: 5, hip: 20, seats: [[0, 15]], stand: [[0, 8, 0]], sh: 9, lean: 1 },
  car_bus: { wr: BUS.wr, hip: BUS.hip, floor: BUS.floor, seats: [[20, BUS.D - 18]], stand: [] },
  tractor: { wr: 13, hip: 24, seats: [[0, 17], [-18, 19]] },
  tractor_plow: { wr: 13, tl: [TRACTOR_TOOL.tractor_plow.dz / 4, 11, 3, 2.25, -1], hip: 24, seats: [[0, 17 + TRACTOR_TOOL.tractor_plow.dz], [-18, 19 + TRACTOR_TOOL.tractor_plow.dz]] },
  tractor_mower: { wr: 13, tl: [TRACTOR_TOOL.tractor_mower.dz / 4, 11, 3, 4, -1], hip: 24, seats: [[0, 17 + TRACTOR_TOOL.tractor_mower.dz], [-18, 19 + TRACTOR_TOOL.tractor_mower.dz]] },
  combine: { wr: 28, hip: 46, seats: [[4, 104], [-9, 104]], tk: [74, 68], tl: [8, 22, 5, 4], rs: 1 },
  truck_dump: { wr: TRUCK.wr, hip: TRUCK.hip, seats: TRUCK.seats },
  truck_plow: { wr: TRUCK.wr, hip: TRUCK.hip, seats: TRUCK.seats },
  trailer_horse: { wr: 5 }, caravan: { wr: 6, tr: 1 }, camper: { wr: 5, tr: 1 }, trailer_boat: { wr: 6, tr: 1 },
  cart_hay: { wr: 6, hip: 25, seats: [[6, 45], [-6, 45], [0, 35]] },
  horse: { hip: 28, seats: [[0, 17], [0, 8]], per: .8, ride: 'gait' },
  unicorn: { hip: 28, seats: [[0, 17]], per: .8, ride: 'gait' },
  camel: { hip: 37, seats: [[0, 16]], sway: 1, per: 1.2, ride: 'gait' },
  dragon: { hip: 16, hw: 1.7, seats: [[0, 40]], ride: 'fly' },
  bicycle: { wr: 5.5, gear: .55, hip: 17, seats: [[0, 11], [0, 4]], sh: 9, lean: 1, ride: 'bike' },
};
for (const id in CAR.cat) TOWN_VEH[id] = CAR.make(CAR.cat[id]).veh;
const TOWN_MAIN = { rider: 'horse', wagon: 'cart_hay', bike: 'bicycle', moto: 'motorcycle', golf: 'golf_cart', moped: 'scooter', circus: 'car_pickup', post: 'car_van' };
TOWN_VEH.car_tow = TOW.veh;
(() => {
  const v = TOWN_VEH.car_bus, B = BUS, door = z => B.doors.some(([z0, z1]) => z + 10 > z0 - 2 && z < z1 + 2);
  for (let z = B.z0; z <= B.zr; z += B.pitch) { if (!door(z)) v.seats.push([B.single, z + 6]); for (const x of B.pair) v.seats.push([x, z + 6]); }
  for (let z = 16, k = 0; z < B.zr + 4; z += 12, k++) v.stand.push([-6, z, [0, 1, 0, -1, 0, 0][k % 6]]);
  const [d0, d1] = B.doors[0]; for (let z = d0 + 5; z < d1 - 3; z += 12) v.stand.push([B.single, z, 1]);
})();
TOWN_VEH.boat_police = { hip: 10, hw: 4.5, seats: [[-8, 48], [8, 48], [0, 16]], hull: { vmax: 70, acc: 22, rud: 1.2, turn: .35 } };
TOWN_VEH.plane = { hip: PLANE.hip, floor: PLANE.floor, hw: PLANE.a / 4 + .5, seats: [[9, PLANE.pilots], [-9, PLANE.pilots]] };
for (const z of PLANE.rows) for (const k of [0, 3, 1, 2]) TOWN_VEH.plane.seats.push([PLANE.cols[k], z + 6]);
const TOWN_EMO = {
  tractor_plow: '🚜', tractor_mower: '🚜', truck_dump: '🚛', truck_plow: '🚜', circus: '🎪', post: '📮', car_tow: '🪝', caravan: '🚐',
  camper: '🛏️', trailer_boat: '🚤', motorboat: '🚤', car_monster: '🛻', car_xl: '🚙', car_tri: '🛺', car_tuktuk: '🛺', car_cargo3: '🛺',
  car_limo: '🚘', car_trike: '🏎️', ferry: '⛴️', boat_police: '🚤', car_pickup: '🛻', car_bus: '🚌', tractor: '🚜', car_van: '🚐',
  car_fire: '🚒', car_crane: '🏗️', car_police: '🚓', car_taxi: '🚕', car_mini: '🚙', horse: '🐎', unicorn: '🦄', camel: '🐪', dragon: '🐉',
  cart_hay: '🌾', trailer_horse: '🐴', bicycle: '🚲', motorcycle: '🏍️', quad: '🛞', golf_cart: '⛳', kick_scooter: '🛴', escooter: '🛴',
  scooter: '🛵', car_sport: '🏎️', car_cabrio: '🏎️', car_suv: '🚙',
};
const BUS_EVERY = 20, BUS_SEE = 220;
const TOWN_BUS = ['#f4f1ea', '#feae34', '#d8443c', '#3a5fa8', '#3e8948', '#2ce8f5', '#f2c14e'];
const TOWN_HORSE = ['#8a5a36', '#5a3a22', '#2a2018', '#e8e2d5', '#c9a273', '#8a8f98', '#b5705a'];
const TOWN_SW = -3.5;
const TOWN_LANE = ROAD.ln;
// One lane, the middle. Where the home street is a dirt track (Terr.trk: two ruts with grass between, no marked lanes) a driver keeps to its
// middle and moves over to its side only while one comes the other way (or stands ahead facing it), then comes back: meet — cells ahead from
// which one coming is given room, plus mt seconds of the speed the two close at; rate — the share of the way to the side a second, at the
// least, and per cell rolled (a steer, not a slide); pedal — cells from the middle a cyclist rides (the worn strip is 10 either side)
const TOWN_ONE = { meet: 110, mt: 4, rate: .12, roll: 1 / 70, pedal: 7.5, wide: 16 };
const TOWN_EDGE = ROAD.ed;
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

const CARS_N = { car: 96, car_mini: 36, car_van: 40, car_pickup: 36, car_xl: 40, car_tri: 40, car_monster: 12 }, CARS_KEEP = 8;
const CARS_PICK = [['car', 4], ['car_mini', 3], ['car_van', 1.3], ['car_pickup', 1.2], ['car_xl', 1.2], ['car_tri', .35], ['car_monster', .02]];
const carPick = R => { let t = 0; for (const k of CARS_PICK) t += k[1]; let x = R() * t; for (const k of CARS_PICK) if ((x -= k[1]) < 0) return k[0]; return 'car'; };
const CARS_COL = { rim: ['#c9ccd2', '#e9ecef', '#c9ccd2', '#8a8f98', '#2a2a30', '#d9b24a'], seat: ['#34343c', '#34343c', '#f4efe2', '#8a5a36', '#c9a273', '#7a2a2a', '#4a4e58', '#2a3a5a'], dash: ['#22242a', '#22242a', '#3a2a22', '#4a4e58'], two: ['#f4f1ea', '#1b1b1f', '#c9ccd2', '#f4f1ea', '#2a2a30', '#feae34'] };
const Cars = {
  m: new Map(),
  // NO MODEL IS DRAWN IN A FRAME THAT CAN WAIT FOR IT: for a maker that comes again (Bake.soft) a car that is not there is asked of a
  // worker and the pass ends (its seats follow from its model: no other car can stand in); it comes into m by itself.
  it(k, n) {
    const key = k + '~' + n; let it = this.m.get(key);
    if (it) { this.m.delete(key); this.m.set(key, it); return it; }
    if (Bake.on && this.ask(key, k, n)) Bake.lack();
    if (this.m.size >= CARS_KEEP) this.gc();
    const d = Bake.kinds.car(key), b = bakeItem(d.def);
    it = this.blank(k, n); decodeItem(it, b.meta, b.chunks); it.model.own();
    this.m.set(key, it); return it;
  },
  blank(k, n) { return { i: -1, id: k, vn: n, name: '', cat: 'cars', top: 'street', cul: '', emoji: TOWN_EMO[k] || '🚗', def: null, state: 2, meta: null, model: null, thumb: null, veh: CAR.make(CAR.look(k, n)).veh, nw: 0 }; },
  A: new Map(),
  ask(key, k, n) {
    const A = this.A; let a = A.get(key);
    if (a === undefined) { a = Bake.ask('car', key, r => { if (!r) return A.set(key, 0); A.delete(key); if (this.m.has(key)) return; const it = this.blank(k, n); it.meta = r.meta; it.model = Bake.model(k, r); it.model.own(); it.nw = now(); this.m.set(key, it); }) ? now() : 0; if (!a) return false; A.set(key, a); }
    else if (a && Bake.late(a)) A.set(key, a = 0);   // (the worker never answered: the car is drawn here)
    return a > 0;
  },
  gc() {
    const used = new Set(), use = u => used.add(u.it.dbase || u.it); for (const c of Town.cars) for (const u of c.units) use(u);
    for (const pl of Net.players.values()) if (pl.vu) for (const u of pl.vu) use(u);
    if (typeof Boom !== 'undefined') for (const c of Boom.gone) for (const u of c.units) use(u);
    if (typeof Vis !== 'undefined') Vis.held(c => { if (c.units) for (const u of c.units) use(u); else if (c.inst) use(c.inst); });
    for (const [key, it] of this.m) { if (this.m.size < CARS_KEEP) break; if (!used.has(it) && !(now() - it.nw < 5000)) { it.model.free(); this.m.delete(key); } }   // (a car a worker has just drawn waits for the maker that asked for it)
  },
  paint(id, n, h) { const q = n != null ? CAR.look(id, n) : null, K = q ? CAR.kit(q) : null, g = Math.imul(h ^ 0x5bd1e995, 0x27d4eb2d) >>> 0, P = CAR.pal[K && K.col] || CAR.pal.all; return P[(g >>> 4) % P.length]; },
  slots(it, h, col) {
    const sl = defSlots(it), C = CARS_COL, p = (a, k) => a[(h >>> k) % a.length], q = it.vn != null ? CAR.look(it.id, it.vn) : null, K = q ? CAR.kit(q) : null, g = Math.imul(h ^ 0x5bd1e995, 0x27d4eb2d) >>> 0;
    if (!col) col = this.paint(it.id, it.vn, h);
    sl[0][0] = col; sl[3][0] = p(C.rim, 3); sl[6][0] = p(C.seat, 7); sl[9][0] = p(C.dash, 12);
    if (K && K.c8) { const P = CAR.pal[K.c8]; let t = P[(g >>> 12) % P.length]; if (t === col) t = P[((g >>> 12) + 1) % P.length]; sl[8][0] = t; }
    else if (q && q[8] === 6) sl[8][0] = p(CAR.pal.wood, 16);
    else if (!it.veh.bed) { let t = p(C.two, 16); if (t === col) t = C.two[((h >>> 16) + 1) % C.two.length]; sl[8][0] = t; }
    if ((h >>> 20) % 6 === 0) sl[1][0] = '#5f7486';
    return sl;
  },
};

const POSE = ['x', 'y', 'z', 'yaw', 'tilt', 'bank', 'jy', 'v', 'vy', 'tw', 'bw'];
const TOWN_MODES = ['lane', 'you', 'back', 'park', 'route', 'tow'];
const NON_SOLID_PROP = new Set(['bag', 'rug', 'prop_jball', 'prop_hat', 'accordion', 'violin', 'prop_guitar']);
const Town = {
  w: null, ppl: [], cars: [], carT: 0, calls: new Map(), cross: [], road: [], mkN: 0,
  reset(w) {
    this.w = w; Nav.reset(w); Garage.pend = null; this.cross = []; this.road = []; this.ppl = []; this.cars = []; this.calls = new Map();
    this.carT = .5; this.carS = null; this.R = RNG(((w.seed | 0) ^ 0x51ed27) >>> 0); this.ride = this.rideC = null; this.offT = 0; this.pend = null; this.mkN = 0;
    this._net = undefined; this.sigT = 0; this.routeT = 2; this.met = 0; this.busAt = Math.floor(this.R() * BUS_EVERY);
    Drive.reset(); Hitch.reset(); Slip.reset(); Occ.reset(); RdFar.reset(w);
    this.rural = hash2(17, 71, (w.seed | 0) + 4242);
    Life.reset(w); Folk.reset(); Who.close(); Evt.reset(); Fire.reset(w); Grass.reset(w); Till.reset(); Volc.reset(w); Smoke.reset();
    Ferry.reset(w); Train.reset(w); Bascule.reset(w); Coaster.reset(w); Facts.reset(w); Lift.reset(w); Hoist.reset(w); Mill.reset(w); Plane.reset(w);
    Ships.reset(w); Crash.reset(); Dent.reset(); Jet.reset(); Arm.reset(); Boom.reset(); Law.reset(w); Fix.reset(w); Fest.reset();
    Sport.reset(); Ball.reset(); Art.reset(w); Pen.reset(w); Herd.reset(w);
  },
  ready() { return Lib.done && Lib.loaded >= Lib.total; },
  it(id) {
    const j = typeof id === 'string' ? id.indexOf('~') : -1;
    if (j > 0) { const k = id.slice(0, j), n = +id.slice(j + 1); return CARS_N[k] && n >= 0 && n < CARS_N[k] && n === (n | 0) ? Cars.it(k, n) : null; }
    const it = Lib.byId[id]; return it && it.state === 2 ? it : null;
  },
  make(it, slots, x, y, z, yaw) {
    if (Bake.on && it.def && !it._model && !Lib.warm(it)) Bake.lack();   // (a maker that comes again: a worker draws the model, the pass ends)
    const m = it.model, s = m.size, inst = makeInst(it, 0, 0, 0, 0, slots), vs = m.vs || .25;
    const ph = Sim.rnd(this.w ? this.w.seed | 0 : 1, (x * 16 | 0) ^ (z * 32 | 0), ++this.mkN, 7) * 9;
    const hc = m.hc || (m.hc = Uint8Array.from(m.hmap, v => v ? Math.max(1, Math.round(v * vs)) : 0));
    return {
      it, id: it.id, inst, x, y, z, yaw,
      len: s[2] * vs, wid: s[0] * vs, cw: m.cw, cd: m.cd, hc,
      veh: it.veh || TOWN_VEH[it.id] || {},
      rad: Math.max(s[0], s[2]) * vs / 2, ht: s[1] * vs, ph, gait: 0,
    };
  },
  loaded(x, z) { return Fauna.loaded(x, z); },
  recBody(c) { Shade.rec(c.inst); },
  safe(x) {
    for (const k of this.cars) {
      const d = (x - k.x) * k.dir - k.len / 2 - k.head;
      if (d < -2 || d > 90) continue;
      if (d < 1.5 || k.v > .5 && (d < 3 || d < k.v * k.v / (2 * 30) + 6)) return false;
    }
    return true;
  },
  spawnCar(p, sv, saved) {
    const seed = sv ? sv.seed : this.carS != null ? this.carS : Net.salt((this.R() * 4294967296) >>> 0), R = RNG(seed), dir = R.chance(.5) ? 1 : -1; if (!sv) this.carS = null;
    const x0 = p.x + (R.chance(.5) ? -1 : 1) * (Sim.visR(8, 32) + R() * 60), x = sv ? sv.x : clamp(x0, this.w.T.rdx0 + 30, this.w.T.rdx1 - 30), rr = this.rural * 2 - 1, N = this.net();
    let tot = 0; for (const k of TOWN_KINDS) if (!Veh.bus(k[0]) && k[0] !== 'car_bus') tot += k[1] * (1 + k[2] * rr);
    let kind = 'car', t = R() * tot; for (const k of TOWN_KINDS) { if (k[0] === 'car_bus') continue; t -= k[1] * (1 + k[2] * rr); if (t <= 0) { kind = k[0]; break; } }
    if (sv) kind = sv.kind || kind; else if (this.force) kind = this.force; else if (!N && this.busDue()) kind = 'car_bus';
    const edge = Veh.pedal(kind), z = (edge ? TOWN_EDGE : TOWN_LANE)[dir], yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    if (!sv && Math.abs(x - p.x) < Sim.r(RD_NEAR)) return;   // (a street that ends inside the circle sends its cars off at its end, never beside the player)
    if (!sv) {
      for (const k of this.cars) if (k.mode === 'route' ? Math.hypot(k.x - x, k.z - z) < 70 : k.dir === dir && !k.edge === !edge && Math.abs(k.x - x) < 70) return;
      if (N && Math.abs(x - N.kx) < 40) return;
    }
    // (traffic that comes by itself waits for its models: the same car is tried again soon; a saved car is made at once, Town.back sees to its models first)
    const c = sv ? this.build(kind, x, z, yaw, { R, seed, farm: sv.fk || null, noHk: saved }) : Bake.soft(() => this.build(kind, x, z, yaw, { R, seed }), 'lane ' + seed);
    if (!c) { if (!sv && Bake.lacked) { this.carS = seed; this.carT = .3; } return; }
    c.edge = edge; c.mode = 'lane'; c.dir = dir; if (sv && sv.fk) c.fk = sv.fk;
    if (sv) {
      c.z = sv.z; c.y = sv.y; c.yaw = sv.yaw; c.v = sv.v; c.stuck = 0; c.rev = 0; c.mode = TOWN_MODES[sv.mode] || 'lane';
      if (c.mode === 'you' || c.mode === 'route') c.mode = c.occ[0] ? 'back' : 'park';
      if (saved && sv.tw && sv.tk < 3) { c.empty = true; c.crew.length = 0; c.occ.length = 0; this.place(c, 1); return Spawn.track(c); }
    }
    return sv ? Spawn.place(c, 'fit') : Spawn.way(c, 'skip', { y: LG });
  },
  row(c) {
    const u = Walk.ride && Walk.ride.car === c ? Walk.ride : null;
    return {
      seed: c.seed >>> 0, kind: c.kind, x: c.x, y: c.y, z: c.z, yaw: _ang(c.yaw), v: c.v, mode: Math.max(0, TOWN_MODES.indexOf(c.mode)),
      you: u ? 1 + c.units.indexOf(u) * 64 + Walk.seat : 0, rs: c.route ? Math.round(c.route.s) + 1 : 0, rt: Town.rtOf(c),
      own: c.own ? 1 : 0, vo: c.own ? c.own.vo : 0, sl: c.own ? JSON.stringify(c.inst.slots) : '', dn: Dent.dented(c) ? JSON.stringify(Dent.row(c)) : '', fk: c.fk || '',
    };
  },
  // THE SAVED VEHICLES COME BACK WHEN THEIR MODELS ARE THERE (docs/ARCHITECTURE.md, "No model is drawn in a frame that can wait for it").
  // All of them in the first frame was a quarter of a second of drawing: now the workers are asked for the models of every row at once, and
  // each rig (a row with those towed by it, Hitch) comes back whole as soon as its models are there, BACK_MS of them a frame. What has not come
  // yet stays in pend, which is saved as it is. The rig the player sits in is made at once (who sits has to sit on something), and after
  // BACK_S seconds so are the rest. ms: what this frame gives
  back(p, ms) {
    const rows = this.pend; if (!rows) return; const t = now(), late = t - (this.pendT || (this.pendT = t)) > BACK_S * 1000, G = this.rigs(rows), left = []; let n = 0;
    try {
      while (n < G.length) {
        const g = G[n++];
        if (!late && (g.some(r => r.fk && !FarmFolk.readyKey(r.fk)) || !g.some(r => r.you) && (now() - t > ms || !g.map(r => this.rowReady(r)).every(Boolean)))) { left.push(g); continue; }
        const keep = new Set(g.map(r => r.tw).filter(Boolean)); Hitch.relink(g, g.map((r, i) => this.revive(r, p, r.tw || keep.has(i + 1), 1)));
      }
    } finally {   // (one that cannot be made is not tried for ever, and takes nobody with it)
      const L = []; for (const g of left.concat(G.slice(n))) { const k = L.length; for (const r of g) L.push(r.tw ? Object.assign({}, r, { tw: r.tw + k }) : r); }
      this.pend = L.length ? L : null; if (!this.pend) this.pendT = 0;
    }
  },
  // while the body waits for its ground (Walk.arriving) the workers are asked already
  ask(ms) { if (!this.pend || !this.ready()) return; const t = now(); for (const r of this.pend) { if (now() - t > ms) return; try { this.rowReady(r); } catch (e) { continue; } } },   // (one that cannot be made: back meets it and lets it go)
  // the rows by rigs: those that hang on one another together, each with the numbers of its own list (tw: 1 + the place of the one that tows)
  rigs(rows) {
    const top = i => { for (let n = 0, k; n < rows.length && (k = rows[i].tw) && rows[k - 1]; n++) i = k - 1; return i; }, M = new Map();
    rows.forEach((r, i) => { const k = top(i); if (!M.has(k)) M.set(k, []); M.get(k).push(i); });
    return [...M.values()].map(I => I.map(i => { const r = rows[i]; return r.tw ? Object.assign({}, r, { tw: I.indexOf(r.tw - 1) + 1 }) : r; }));
  },
  // are the models of a saved row there? What is not is asked of a worker (the vehicle is made for that and let go: Bake.soft)
  rowReady(r) {
    Bake.soft(() => {
      if (r.own) return this.unit(r.kind, null, r.x, r.z, r.yaw);
      const R = RNG(r.seed); if (!r.rs) { R.chance(.5); R.chance(.5); R(); R(); }   // (as spawnCar draws them)
      return this.build(r.kind, r.x, r.z, r.yaw, r.rs ? { seed: r.seed, solo: true, col: r.kind === 'car_bus' ? '#ffffff' : null } : { R, seed: r.seed, farm: r.fk || null, noHk: true });
    }, 'back ' + r.seed + r.kind + r.x);
    return !Bake.lacked;
  },
  revive(r, p, keep, saved) {
    const hk = !!(saved && r.tw && r.tk < 3);
    const c = r.own ? Drive.own(r.kind, r.sl ? JSON.parse(r.sl) : null, r.x, r.y, r.z, r.yaw, r.vo, hk) : r.rs ? this.reroute(r) : this.spawnCar(p, r, saved); if (!c) return null;
    if (r.you) { const u = c.units[(r.you - 1) >> 6], n = (r.you - 1) & 63, yaw = p.yaw, pitch = p.pitch; if (u && u.veh.seats && u.veh.seats[n]) { Drive.enter({ u, n }); p.yaw = yaw; p.pitch = pitch; } }
    if (r.dn) try { Dent.set(c, JSON.parse(r.dn)); } catch (e) {}
    if (r.on && c.inst) c.inst.on = c.inst.use = 1;
    if (c.own && Walk.ride !== c && !keep) Drive.park(c);
    return c;
  },
  sit(u, n, role, legs, arms, skin, R) {
    if (n >= 0 && !u.veh.seats[n]) return; R = R || this.R; const o = Life.person(R, role, R.chance(.5) ? 'm' : 'f', skin || R.pick(TOWN_COL.skin), u.x, u.z); if (!o) return;
    o.inst.legs = legs; o.inst.arms = arms; if (n < 0) this.stand(u, o, ~n); else this.seat(u, o, n); u.crew.push(o); return o;
  },
  settle(u) {
    for (const o of u.crew) if (o.st != null && o.back == null) {
      let b = -1, bd = 1e9;
      for (let j = 1; j < u.veh.seats.length; j++) if (!u.occ[j]) { const q = u.veh.seats[j], d = Math.hypot(q[0] / 4 - o.sx, (q[1] - u.it.model.size[2] / 2) / 4 - o.sz); if (d < bd) { bd = d; b = j; } }
      if (b < 0) break; Drive.move(u, o, b);
    }
  },
  room(u, x, z) { let b = -1, bd = 1e9; (u.veh.stand || []).forEach((q, k) => { if (!u.sto[k]) { const d = Math.hypot(q[0] / 4 - x, (q[1] - u.it.model.size[2] / 2) / 4 - z); if (d < bd) { bd = d; b = k; } } }); return b; },
  // opt.soft (with opt.seed, without opt.R): the caller comes again with the same seed, so nothing of the car is drawn in a frame: a pass
  // asks the workers for what is not there and gives null (Bake.soft)
  build(kind, x, z, yaw, opt) {
    if (opt && opt.soft) return Bake.soft(() => this.build(kind, x, z, yaw, Object.assign({}, opt, { soft: 0 })), 'car ' + opt.seed);
    const seed = opt && opt.seed != null ? opt.seed : Net.salt((this.R() * 4294967296) >>> 0), R = opt && opt.R || RNG(seed), skin = R.pick(TOWN_COL.skin), solo = opt && opt.solo;
    const unit = (id, col) => {
      const vn = CARS_N[id], it = vn ? Cars.it(id, (Math.imul(seed, 2654435761) >>> 9) % vn) : this.it(id); if (!it) return null;
      const sl = vn ? Cars.slots(it, Math.imul(seed ^ 0x9e3779b9, 2246822519) >>> 0, col) : defSlots(it); if (col && !vn) sl[0][0] = col; return this.unit(id, sl, x, z, yaw, it);
    };
    const put = (u, o, sx, sz, hy) => { o.sx = sx / 4; o.sz = (sz - u.it.model.size[2] / 2) / 4; o.sy = hy / 4; u.crew.push(o); };
    const sit = (u, n, role, legs, arms) => this.sit(u, n, role, legs, arms, skin, R);
    const beast = (u, id, sx, sz, hy, col) => { const it = this.it(id); if (!it) return; const sl = defSlots(it); if (col) sl[0][0] = col; put(u, this.make(it, sl, x, LG, z, yaw), sx, sz, hy); };
    const grown = () => R.chance(.15) ? 'o' : 'a';
    const main = kind === 'scoot' ? (R.chance(.5) ? 'escooter' : 'kick_scooter') : TOWN_MAIN[kind] || kind;
    const c = unit(main, opt && opt.col || (kind === 'rider' ? R.pick(TOWN_HORSE) : Veh.has(main, 'towed') || main === 'golf_cart' ? null : (k => CARS_N[main] ? null : k)(R.pick(kind === 'car_bus' ? TOWN_BUS : TOWN_COL.car)))); if (!c) return null;
    c.units = [c]; c.kind = kind; c.dv = R();
    const hook = (u, front, lap) => { if (!u) return null; u.off = (front ? 1 : -1) * (c.len / 2 + u.len / 2 - lap); c.units.push(u); return u; };
    const horsebox = () => {
      const t = hook(unit('trailer_horse', R.pick(['#e9ecef', '#c9ccd2', '#f4f1ea', '#8a8f98', '#e2b84a'])), false, .5); if (!t) return;
      if (R.chance(.4)) { beast(t, 'horse', -6.5, 28, 10, R.pick(TOWN_HORSE)); beast(t, 'horse', 6.5, 28, 10, R.pick(TOWN_HORSE)); } else beast(t, 'horse', R.chance(.5) ? 5 : -5, 28, 10, R.pick(TOWN_HORSE));
    };
    if (!c.veh.seats) {
      c.empty = true;
      if (c.veh.tr) { c.inst.slots[Veh.has(c, 'slip') ? SLIP.sl + 1 : 1][0] = opt && opt.col || TOWN_COL.car[(Math.imul(seed, 2654435761) >>> 9) % TOWN_COL.car.length]; instColors(c.inst); }
    } else if (opt && opt.farm) { const o = Farm.driver && Farm.driver(opt.farm, R); if (o) { o.inst.legs = 1; o.inst.arms = 4; this.seat(c, o, 0); c.crew.push(o); } else sit(c, 0, 'a', 1, 4); }
    else switch (kind) {
      case 'car_pickup': {
        sit(c, 0, grown(), 1, 4); if (R.chance(.5)) sit(c, 1, R.chance(.2) ? 'k' : grown(), 1, 0);
        const q = solo ? .5 + R() * .5 : R();
        if (q < .35) horsebox(); else if (q < .5) hook(unit('cart_hay'), false, .5);
        else if (q < .8) beast(c, 'pet_dog', R.chance(.5) ? 6 : -6, c.veh.bz || 30, c.veh.bed || 11);
        else { const col = R.pick(TOWN_COL.car), bz = c.veh.bz || 30, by = c.veh.bed || 11; beast(c, 'bag', -5, bz, by, col); beast(c, 'bag', 5, bz - 6, by, col); }
        break;
      }
      case 'car_bus': {
        sit(c, 0, 'a', 1, 4); c.dv = R();
        const free = c.veh.seats.map((s, i) => i).slice(1);
        for (let n = 3 + Math.floor(R() * 12); n > 0 && free.length; n--) sit(c, free.splice(Math.floor(R() * free.length), 1)[0], R.chance(.6) ? 'a' : R.chance(.5) ? 'o' : 'k', 1, 0);
        break;
      }
      case 'car_fire': sit(c, 0, 'a', 1, 4); sit(c, 1, 'a', 1, 0); break;
      case 'car_crane': sit(c, 0, 'a', 1, 4); break;
      case 'car_tow': {
        sit(c, 0, 'a', 1, 4); const q = R(), n = Math.floor(R() * CARS_N.car), rv = R() < .2, h = (R() * 4294967296) >>> 0;
        if (!solo && !(opt && opt.noHk) && q < .55) { const it = Cars.it('car', n), b = it && this.unit('car', Cars.slots(it, h), x, z, yaw, it); if (b) { b.units = [b]; b.kind = 'car'; b.seed = h; b.empty = true; Hitch.join(c, b, 'lift', rv, 1); } }
        break;
      }
      case 'car_police': case 'car_ambulance': case 'boat_police': case 'car_works': break;
      case 'car_taxi': sit(c, 0, grown(), 1, 4); break;
      case 'circus': sit(c, 0, 'a', 1, 4); if (!hook(unit('circus_wagon', opt && opt.wcol), false, .5)) return null; break;
      case 'post': sit(c, 0, 'a', 1, 4); break;
      case 'tractor': sit(c, 0, grown(), 1, 4); c.dv = R(); if (R.chance(.65) && !solo) hook(unit('cart_hay'), false, .5); break;
      case 'rider': sit(c, 0, R.chance(.25) ? 'k' : 'a', 0, 4); c.dv = R(); break;
      case 'wagon': { if (!hook(unit('horse', R.pick(TOWN_HORSE)), true, 3.5)) return null; sit(c, 0, grown(), 1, 4); if (R.chance(.4)) sit(c, 1, 'k', 1, 0); c.dv = R(); break; }
      case 'bike': sit(c, 0, R.chance(.3) ? 'k' : 'a', 2, 4); c.dv = R(); break;
      case 'moped': sit(c, 0, R.chance(.2) ? 'o' : 'a', 1, 4); if (R.chance(.3)) sit(c, 1, R.chance(.5) ? 'k' : 'a', 1, 0); c.dv = R(); break;
      case 'moto': sit(c, 0, 'a', 1, 4); if (R.chance(.3)) sit(c, 1, grown(), 1, 0); c.dv = R(); break;
      case 'scoot': sit(c, 0, R.chance(.45) ? 'k' : 'a', 0, 4); c.dv = R(); break;
      case 'quad': sit(c, 0, R.chance(.2) ? 'k' : 'a', 1, 4); if (R.chance(.25)) sit(c, 1, 'k', 1, 0); c.dv = R(); break;
      case 'golf': sit(c, 0, grown(), 1, 4); if (R.chance(.6)) sit(c, 1, grown(), 1, 0); c.dv = R(); c.inst.slots[8][0] = R.pick(TOWN_COL.car); instColors(c.inst); break;
      default: {
        const S = c.veh.seats.length; sit(c, 0, grown(), 1, 4);
        if (S > 1 && R.chance(.55)) sit(c, 1, R.chance(.2) ? 'o' : R.chance(.15) ? 'k' : 'a', 1, 0);
        if (S > 3 && R.chance(.45)) { const n = R.chance(.5) ? 2 : 3; sit(c, n, R.chance(.7) ? 'k' : 'o', 1, 0); if (R.chance(.5)) sit(c, 5 - n, 'k', 1, 0); }
        else if (S === 3 && R.chance(.4)) sit(c, 2, R.chance(.3) ? 'k' : 'a', 1, 0);
        if (S > 5 && R.chance(.5)) for (let n = 4; n < S; n++) if (R.chance(.6)) sit(c, n, R.chance(.7) ? 'k' : 'a', 1, 0);
        if ((kind === 'car_van' || kind === 'car_xl') && !solo && R.chance(.15)) horsebox();
        if (c.veh.bed && R.chance(.7)) { const col = R.pick(TOWN_COL.car), bz = c.veh.bz || 20, by = c.veh.bed; beast(c, 'bag', -4, bz + 4, by, col); beast(c, 'bag', 4, bz - 4, by, col); }
        if (S > 3 && R.chance(.22)) { let n = S - 1; while (n > 1 && c.occ[n]) n--; const st = n > 1 ? c.veh.seats[n] : null; if (st) beast(c, 'pet_dog', st[0], st[1], c.veh.hip - 2, R.pick(LIFE_FUR)[0]); }
      }
    }
    if (!solo && !(opt && opt.noHk) && c.units.length === 1 && /^car(_xl|_van|_pickup|_mini)?$/.test(kind)) {
      const q = R(), id = q < .032 && kind !== 'car_mini' ? 'caravan' : q < .05 ? 'camper' : q < .065 && /_xl|_pickup/.test(kind) ? 'trailer_boat' : null;
      if (id) { const t = this.build(id, x, z, yaw, { seed: (seed ^ 0x51ed) >>> 0, solo: true }); if (t) Hitch.join(c, t, 'ball', false, 1); }
    }
    c.head = 0; c.tail = 0; for (const u of c.units) { u.car = c; c.head = Math.max(c.head, u.off + u.len / 2 - c.len / 2); c.tail = Math.max(c.tail, -u.off + u.len / 2 - c.len / 2); }
    { const K = Vcls.get(c); c.vmax = K.top * (VCLS[K.cls].p || .85) * (.88 + c.dv * .24); }
    c.v = Math.min(c.vmax, TOWN_VL) * .8; c.dist = 0; c.stopT = 0; c.honkT = 0; c.seed = seed;
    return c;
  },
  unit(id, slots, x, z, yaw, it) {
    it = it || this.it(id); if (!it) return null;
    const u = this.make(it, slots || defSlots(it), x, LG, z, yaw), s = it.model.size;
    u.id = id; u.dir = Math.sin(yaw) < 0 ? -1 : 1; u.len = s[2] / 4; u.wid = s[0] / 4; u.off = 0; u.roll = 0; u.crew = []; u.occ = []; u.sto = []; u.veh = it.veh || TOWN_VEH[id] || {};
    if (u.veh.sway) u.bp = u.veh.hip;
    u.hc = it.model.hc || (it.model.hc = Uint8Array.from(it.model.hmap, v => v ? Math.max(1, Math.round(v / 4)) : 0));
    return u;
  },
  seat(u, o, n) {
    const st = u.veh.seats[n]; if (o.st != null) o.inst.legs = u.veh.st != null ? 0 : 1; this.vacate(u, o);
    if (o.inst.legs === 1 && u.veh.floor != null) o.inst.legs = 6;
    o.sx = st[0] / 4; o.sz = (st[1] - u.it.model.size[2] / 2) / 4;
    o.sy = u.veh.st != null ? u.veh.st / 4 : (u.veh.hip - o.inst.hip + ((o.inst.legs === 1 || o.inst.legs === 6) && o.inst.hip < 8 ? 2 : 0)) / 4;
    o.ry = 0; u.occ[n] = o; o.seat = n;
  },
  stand(u, o, k) {
    const st = u.veh.stand[k], deck = u.veh.floor == null; this.vacate(u, o); o.inst.legs = 0; o.inst.arms = deck ? 4 : 0;
    o.sx = st[0] / 4; o.sz = (st[1] - u.it.model.size[2] / 2) / 4; o.sy = (deck ? u.veh.st : u.veh.floor) / 4; o.ry = st[2] * Math.PI / 2; u.sto[k] = o; o.st = k;
  },
  sane(c) {
    const bad = POSE.filter(k => c[k] != null && c[k] - c[k] !== 0), f = (v, d) => v - v === 0 ? v : d;
    for (const k in c) if (c[k] !== c[k] && !bad.includes(k)) { bad.push(k); c[k] = 0; }
    Guard.fail('Town.place', new Error(`${c.id || c.kind} (${c.mode || '?'}): ${bad.map(k => k + ' ' + (POSE.includes(k) ? c[k] : NaN)).join(', ')} is not a number`));
    c.x = f(c.okx, f(c.x, 0)); c.y = f(c.oky, f(c.y, LG)); c.z = f(c.okz, f(c.z, 0)); c.yaw = f(c.oka, f(c.yaw, 0)); c.v = f(c.v, 0);
    c.tilt = 0; c.jy = 0; c.vy = 0; c.tw = 0; if (c.bank != null) c.bank = 0; if (c.bw != null) c.bw = 0; c.sg = null; c.air = 0;
    if (c.rl || c.tpd || c.tp) { c.rl = null; c.tpd = 0; c.tp = 0; c.tpw = 0; }
  },
  whole(c) { let s = 0; for (const k of POSE) { const v = c[k]; if (v != null) s += v; } if (s - s === 0) return true; this.sane(c); return false; },
  vacate(u, o) { if (o.seat != null && u.occ[o.seat] === o) u.occ[o.seat] = null; if (o.st != null && u.sto[o.st] === o) u.sto[o.st] = null; o.seat = o.st = null; },
  place(c, dt) {
    if (this.whole(c)) { c.okx = c.x; c.oky = c.y; c.okz = c.z; c.oka = c.yaw; }
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), wk = Kin.wheels(c, dt), hs = wk ? c.steer || 0 : Kin.geo(c).st ? Kin.hands(c) : c.steer || 0;
    for (const u of c.units) {
      u.x = c.x + fx * u.off; u.z = c.z + fz * u.off; u.y = c.y; u.yaw = c.yaw; u.tilt = c.tilt || 0; u.jy = c.jy || 0; u.inst.steer = u === c ? hs : 0; u.inst.wa = u === c ? c.wa || 0 : 0;
      if (u.veh.wr) Legs.roll(u, c.dist, c.v, dt); else if (u.veh.per) u.jy += Drive.stride(u, c.v, dt); else u.gait += ((Math.abs(c.v) > .5 ? 1 : 0) - u.gait) * Math.min(1, dt * 6);
      if (KICK_VEH[u.id]) { if (u.kq) u.kq = 0; else Kick.seen(u, c.v, dt); }
    }
    if (c.units.length > 1) Kin.tow(c, dt);
  },
  stepCar(c, dt, p) {
    if (!this.tip && !Walk.ride && Math.abs(c.x - p.x) < 60 && Math.abs(c.z - p.z) < 34 && p.y < LG + 12) {
      this.tip = 1; let seen = 0; try { seen = localStorage.getItem('hsh.tipHail'); localStorage.setItem('hsh.tipHail', '1'); } catch (e) {}
      if (!seen) toast(tr('🚗 Коснитесь проезжающей машины: она остановится, и можно сесть рядом с водителем или за руль', '🚗 Tap a passing vehicle: it stops, and you can sit next to the driver or take the wheel'), 5200);
    }
    const rc = this.w.T.rdc; if (rc && c.dir === rc.side && (c.x - rc.x) * rc.side > -10) { c.dir = -c.dir; c.mode = 'back'; c.stuck = 0; c.rev = 0; c.lost = 0; return; }
    const front = c.x + c.dir * (c.len / 2 + c.head), lane = c.z;
    this.oneLane(c, dt); const lz = this.lz(c), B = Pilot.ray(lz, c.dir); this.round(c, B, c.x * c.dir, dt);
    const sh = c.loS != null, W = sh ? this.avWay(c, B) : B;
    let gap = 1e9, why = null, gk = null, gd = 0; const rg = this.roundGap(c);
    const obst = (r, b, w, k) => { if (r > -1.5 && r - b < gap) { gap = r - b; why = w; gk = k || null; gd = r; } };
    this.avS.c = null;
    for (const k of this.cars) {
      if (k === c) continue;
      const Q = k.route && !sh ? this.backWay(k) : null; if (Q) for (const q of Q) if (Math.abs(q[1] - lane) < (k.wid + c.wid) / 2 + .3) obst((q[0] - front) * c.dir - k.wid / 2, 4 + c.v * .2, null, k);
      if (k.mode === 'lane') {
        if (k.dir === c.dir) { if (!k.edge === !c.edge || Math.abs(k.z - c.z) < (k.wid + c.wid) / 2 + .3) obst(((k.x - k.dir * (k.len / 2 + k.tail)) - front) * c.dir, 5 + Math.max(0, c.v - k.v) * .5 + c.v * .3, null, k); }
        else if (sh) { const d = this.avHit(c, W, c.x * c.dir, k); if (d != null) obst(d, 5 + Math.max(0, k.v) * c.v / 30 + c.v * .3, null); }
        else if (k.loS != null && Math.abs(k.z - c.z) < (k.wid + c.wid) / 2 + .5) obst((k.x - front) * c.dir - k.len / 2 - k.head, 5 + Math.max(0, k.v) * c.v / 30 + c.v * .3, null);
      } else if (sh) { if (Math.abs(k.y - c.y) < 8) { const d = this.avHit(c, W, c.x * c.dir, k); if (d != null) obst(d, 4, k.mode === 'you' ? 'you' : null, k); } }
      else for (const u of k.units) if (Math.abs(u.y - c.y) < 8 && Math.abs(u.z - lane) < c.wid / 2 + u.wid / 2 + u.len / 2 * Math.abs(Math.cos(u.yaw)) + .5) {
        obst((u.x - front) * c.dir - u.len / 2 * Math.abs(Math.sin(u.yaw)) - u.wid / 2 * Math.abs(Math.cos(u.yaw)), rg && this.stood(k) ? Math.max(4, rg) : 4, k.mode === 'you' ? 'you' : null, k);
      }
    }
    if (!sh) for (const k of this.cars) if (k !== c && k.loS != null && Math.cos(k.yaw - c.yaw) < 0 && Math.abs(k.y - c.y) < 8) {
      const C = this.avClaim(k); if (C) for (const q of C) if (Math.abs(q[1] - lane) < (k.wid + c.wid) / 2 + .5) { const r = (q[0] - front) * c.dir; if (r > -1.5) obst(r, 4 + c.v * .3, null); }
    }
    for (const n of this.road) if (Math.abs(n.y - c.y) < 6) obst((n.x - front) * c.dir, n.no ? 6 : 7, n.no ? n : null);
    { let y = null; for (const x of this.cross) { const d = (x - front) * c.dir; if (d > 1.5 && (c.yx === x || d - 7 > c.v * c.v / 60 || c.v < 1)) { obst(d, Math.min(7, d), null); y = x; } } c.yx = y; }
    if (!this.ride && !Walk.ride && p.z < ROAD.z1 + 2 && p.z > ROAD.z0 - 2 && Math.abs(p.z - lane) < (c.edge ? 3 : 9) && p.y < LG + 10) obst((p.x - front) * c.dir, 6, 'you');
    const N = this._net; if (N) { const d = (N.kx - c.dir * (N.k.w + 5.5) - front) * c.dir, g = this.sigState(0); if (d > -2 && d < 90 && (g === 0 || g === 1 && d > c.v * c.v / 50)) obst(Math.max(d, 0), .3, null); }
    const sf = c.x * c.dir + c.len / 2 + c.head, wd = this.wallAhead(c, dt, sh ? k => { const a = W.at(sf + k); return [a[0], a[1], 0, 1]; } : k => [front + c.dir * k, lane, 0, 1]);
    if (!c.ram && wd < 1e8) obst(wd, Math.max(3, rg), 'wall');
    c.gb = why === 'wall' ? { d: wd, wall: 1 } : gk ? { d: gd, k: gk } : null;
    let vt = gap <= 0 ? 0 : Math.min(this.lim(c, TOWN_VL * (this.w.T.hw && !c.edge ? 1.45 : 1)), Math.sqrt(2 * 30 * gap));
    if (c.ram) { Pilot.off(c); const r = this.ram(c, dt, wd, c.x + c.dir * Math.max(c.v, 0) * dt, c.z); if (r != null) { if (r) { c.x += c.dir * c.v * dt; c.dist += c.v * dt; } this.place(c, dt); return; } }
    if (this.hailed(c, dt, p)) vt = 0;
    if (rc && c.dir === rc.side) vt = Math.min(vt, 8 + Math.sqrt(60 * Math.max(0, -(c.x - rc.x) * rc.side - 10)));
    if (c.phy && vt > 0) { const lv = Pilot.life(c, W, c.x * c.dir); if (lv < vt) { vt = lv; why = this.heldBy(c, why); } }
    if (c.pvm) vt = Math.min(vt, c.pvm);
    if (c.pyb === 1) vt = -Math.min(5, Math.max(0, this.behind(c) - 1.5) * 2);
    if (Pilot.drive(c, W, c.x * c.dir, vt, dt, sh ? { thr: PILOT_TR.thr, ctl: Town.loCtl, shoo: false } : TOWN_TR) == null) {
      Pilot.speed(c, vt, dt, PILOT_TR); c.x += c.dir * c.v * dt; c.dist += c.v * dt;
      if (dt) { c.z += (lz - c.z) * Math.min(1, dt * 2); c.yaw = _turn(c.yaw, c.dir * Math.PI / 2, dt * 2); } this.place(c, dt);
    }
    this.beep(c, dt, p, c.v < .5 && (why === 'you' || why === 'wall'), why === 'wall'); why = this.heldBy(c, why); this.shoo(c, dt, p, c.v < .5 && why && why.no ? why : null);
  },
  looks(c, sl) { c.instA = c.inst; c.instB = makeInst(c.it, 0, 0, 0, 0, sl); return c; },
  wear(u, it) { u.it = it; if (u.inst) u.inst.it = it; if (u.instA) u.instA.it = it; if (u.instB) u.instB.it = it; },
  dispatch(q) {
    if (this.calls.has(q.id)) return true;
    if (q.kind !== 'fire' || !this.it('car_fire')) return false;
    const seed = (hash2(q.to.x | 0, q.to.z | 0, 71) * 4294967296) >>> 0, c = this.build('car_fire', q.from.x, q.from.z, 0, { R: RNG(seed), seed, solo: true, col: '#c8281e' }); if (!c) return false;
    const T = Life.T, sec = h => (h - T) * HOUR_S;
    Object.assign(c, { mode: 'call', call: q, ct: 0, cA: sec(q.tArrive), cD: sec(q.tDone) + 5, cq: 0, v: 0, edge: false, dir: 1 });
    const sl = defSlots(c.it); sl[9][0] = '#f4f6ff'; sl[4][0] = '#ffffff'; this.looks(c, sl);
    c.y = Spawn.level(c, c.x, c.z); this.stepCall(c, 0); Spawn.track(c); this.calls.set(q.id, c);
    Navi.way(this.w, [q.from.x, q.from.z], [q.curb.x, q.curb.z], (l, raw) => { if (this.calls.get(q.id) !== c) return; const n = Math.max(48, c.len * 2.3); c.cwy = Navi.slant(l, n); c.cwb = Navi.slant(Navi.carWay(raw.slice().reverse()), n); c.cwV = clamp(l.L / Math.max(1, c.cA - c.ct), 70, 140); }, null, Vcls.lim(c));
    return true;
  },
  stepCall(c, dt, p) {
    const q = c.call, k = q.curb, D = Math.hypot(q.from.x - k.x, q.from.z - k.z), K = Vcls.get(c); c.ct += dt;
    const back = c.ct > c.cD, l = c.cwy && (back ? c.cwb : c.cwy), L = l ? l.L : D, V = Math.min(c.cwy ? c.cwV : 70, K.top);
    if (!!c.cb !== back) { c.cb = back; c.cq = 0; c.cAt = 0; c.cgo = 0; c.cl = null; }
    const W = l ? Pilot.navi(l) : back ? (c.wB || (c.wB = { L: D, at: s => [k.x + k.ux * s, k.z + k.uz * s, Math.atan2(k.ux, k.uz)] })) : (c.wG || (c.wG = { L: D, at: s => [k.x + k.ux * (D - s), k.z + k.uz * (D - s), Math.atan2(-k.ux, -k.uz)] }));
    if (c.cl !== W) { if (c.cl) c.cq = Pilot.proj(W, c.x, c.z, c.cq * L / c.cl.L, 60, 60); c.cl = W; }
    if (!back && !c.cgo && (c.cA - c.ct) * V <= L - c.cq) c.cgo = 1;
    const rest = L - c.cq, go = (back || c.cgo) && rest > .3;
    let vt = go ? Math.min(V, Pilot.bend(c, W, c.cq, 34), Math.sqrt(2 * K.brk * .5 * rest) + .5) : 0;
    if (Arm.busy(c)) vt = 0;
    const ns = Pilot.drive(c, W, c.cq, vt && Pilot.clear(c, W, c.cq) ? vt : 0, dt, PILOT_GO), mv = go || Math.abs(c.v) > .3;
    if (ns != null) c.cq = ns;
    else {
      Pilot.speed(c, vt, dt, PILOT_GO); c.cq = clamp(c.cq + c.v * dt, 0, L);
      const s = c.cq, a = W.at(s); let x, z, yaw;
      if (l) { Kin.follow(c, l, s, mv ? dt : 0); x = c.x; z = c.z; yaw = c.yaw; }
      else { x = a[0]; z = a[1]; yaw = a[2]; }
      const fx = Math.sin(yaw), fz = Math.cos(yaw), hl = c.len * .35;
      const gy = (x, z) => Ground.road(x, z, c.y), gf = gy(x + fx * hl, z + fz * hl), gr = gy(x - fx * hl, z - fz * hl), y = (gf + gr) / 2, e = dt ? Math.min(1, dt * 10) : 1;
      c.x = x; c.z = z; c.yaw = yaw; c.dist += c.v * dt; c.y += (y - c.y) * e; c.tilt = (c.tilt || 0) + (clamp(Math.atan2(gr - gf, hl * 2), -.45, .45) - (c.tilt || 0)) * (dt ? Math.min(1, dt * 6) : 1);
    }
    if (!back && rest < 2 && Math.abs(c.v) < .5) c.cAt = 1;
    if (back && c.cq >= L - 1) { this.calls.delete(q.id); const i = this.cars.indexOf(c); if (i >= 0 && (!Walk.ride || Walk.ride.car !== c)) this.cars.splice(i, 1); else { c.mode = 'park'; c.ghost = false; } return; }
    c.inst = Math.floor(Anim.t * 5) % 2 ? c.instB : c.instA;
    if (mv && p && (c.sirT = (c.sirT || 0) - dt) <= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 700) { c.sirT = 1.3; Sfx.play('siren', c); }
    if (ns == null) this.place(c, dt);
  },
  hailed(c, dt, p) {
    if (!(c.hail > 0)) return false;
    if (Walk.ride && Walk.ride.car === c) { c.hail = 0; return false; }
    const near = Math.hypot(c.x - p.x, c.z - p.z) < 26; c.hail -= dt; c.hailT += dt; if (near && c.hail < 4 && c.hailT < 40) c.hail = 4;
    return c.hail > 0;
  },
  // who holds the car up when the look ahead names nobody: whoever one of the driver's other senses slows down for, those near the way
  // (Pilot.life, c.wq) or those beside the body (Occ.beside, c.yw). Every sense that can stop a car says who it was, or nobody sends them off
  heldBy(c, why) { return why ? why : c.wq && c.wq.no ? c.wq : c.yw && c.yw.no ? c.yw : why; },
  beep(c, dt, p, blocked, wall) {
    if (!blocked) { c.stopT = 0; if (!c.ram) c.wallT = 0; return; }
    c.stopT += dt; c.honkT -= dt;
    if (wall) {
      c.wallT = (c.wallT || 0) + dt;
      const fed = c.wallT > TOWN_RAGE[0] + hash2(c.seed | 0, 3, 77) * TOWN_RAGE[1] && !c.ram, weak = Veh.pedal(c) || Veh.drawn(c) || Vcls.get(c).m < .4;
      if (fed && weak) { c.wallT = 0; if (c.mode === 'lane') { c.dir = -c.dir; c.mode = 'back'; c.stuck = 0; c.rev = 0; c.lost = 0; } else c.gone = 1; return; }
      if (fed) { c.ramN = 0; this.ramFrom(c); if (Math.hypot(c.x - p.x, c.z - p.z) < 120) toast((TOWN_EMO[c.id] || '🚗') + tr(' 😡 Ну всё! Сейчас я это снесу!', ' 😡 That is it! I am going through!'), 2200); }
      if (c.stopT > 2.5 && c.honkT <= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 90) { c.honkT = 9 + hash2(c.seed | 0, c.wallT | 0, 5) * 8; Horn.toot(c, 3); if (c.wallT < 40) toast((TOWN_EMO[c.id] || '🚗') + tr(' Бип-бип! Кто загородил дорогу?', ' Beep beep! Who blocked the road?'), 1500); }
      return;
    }
    if (c.stopT > 2.5 && c.honkT <= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 90) {
      c.honkT = 5;
      if (Veh.drawn(c)) { Sfx.animal('horse', c); toast(tr('🐎 Тпру! Дайте проехать', '🐎 Whoa! Let us through'), 1500); }
      else if (c.edge) { Sfx.play('bell', c); toast(tr('🚲 Дзынь-дзынь! Дайте проехать', '🚲 Ring ring! Let me through'), 1500); }
      else { Horn.toot(c); toast((TOWN_EMO[c.id] || '🚗') + tr(' Бип-бип! Дайте проехать', ' Beep beep! Let me through'), 1500); }
    }
  },
  shoo(c, dt, p, a) {
    if (!a) { c.shooT = 0; return; }
    if ((c.shooT = (c.shooT || 0) + dt) < 1.6) return; c.shooT = 0;
    const u = c.units && c.units[0] || c, P = c.route && c.route.path, W = P ? Pilot.arr(P) : c.lw, q = W && W.at(Pilot.proj(W, a.x, a.z, (P ? c.route.s : c.ls) + 10, 10, 70));   // (off the way it drives: a street, or the line of a taxi, a patrol car)
    if (q) Fauna.shoo(a, q[0], q[1], q[2]); else Fauna.shoo(a, u.x, u.z, u.yaw);
    if (Veh.drawn(c)) Sfx.animal('horse', c); else Horn.toot(c);
  },
  gather(p) {
    const road = this.road; road.length = 0;
    const walk = (a, dx, dz) => { const x = a.x + dx, z = a.z + dz, L = Life.lotAt(x, z); if (L ? L.ok[Life.cell(L, x, z)] : Nav.free(x, z, a.y, Nav.MAN)) { a.x = x; a.z = z; } };
    const trot = (a, dx, dz) => { if (Nav.free(a.x + dx, a.z + dz, a.y, Nav.DOG)) { a.x += dx; a.z += dz; } };
    const hop = (a, dx, dz) => { if (Nav.foot(a, a.x + dx, a.z + dz) !== null) { a.x += dx; a.z += dz; } };
    const onRoad = q => { const z = q.z + (q.vz || 0) * .7; if (q.z < ROAD.z1 + 1 && q.z > ROAD.z0 - 1 || z < ROAD.z1 && z > ROAD.z0) road.push(q); };
    for (const a of this.ppl) { const s = a.steps[0]; Nav.add(a, 1.1, !(s && s.on && (s.t === 'go' || s.t === 'roam') && a.gait > .3), walk); onRoad(a); if (!a.hide && !a.seat && (!s || s.t !== 'do' && s.t !== 'hide') && !a.inst.legs && !Net.puppet(a)) Nav.mind(a, Nav.MAN, 0); }
    for (const d of Life.dogs) { Nav.add(d, .8, d.gait < .3, trot); onRoad(d); if (!d.hide) Nav.mind(d, Nav.DOG, 0); }
    for (const c of Folk.list) if (c.ag) { Nav.add(c, 1.1, !c.mob, Folk.aside); if (c.inst.legs !== 1 && !c.on && !c.hide) Nav.mind(c, Nav.MAN, 1); } else if (c.dog) { Nav.add(c, .8, true, null); Nav.mind(c, Nav.DOG, 1); }
    for (const c of Fauna.list) if (!c.in && !c.surfer && (c.mv === 'walk' || c.mv === 'hop')) { Nav.add(c, c.cr, !c.go || c.frozen, hop); onRoad(c); if (!c.frozen && !Net.led(c)) Nav.mind(c, c.no, 0); }
    Law.gather();
    if (!Walk.ride && !p.fly) Nav.add(p, 1.1, true, null);
    for (const b of Net.walkers()) { Nav.add(b, 1.1, true, null); onRoad(b); }
    for (const k of this.cars) if (k.mode !== 'call' && k.mode !== 'ferry' && !Veh.dragon(k) && Veh.body(k) !== 'hull' && Math.hypot(k.x - p.x, k.z - p.z) < Sim.R + 60) for (const u of k.units) {
      const n = Math.max(1, Math.round(u.len / u.wid)), fx = Math.sin(u.yaw), fz = Math.cos(u.yaw);
      for (let j = 0; j < n; j++) { const o = (j + .5) / n * u.len - u.len / 2, e = u.nb || (u.nb = []), b = e[j] || (e[j] = {}); b.x = u.x + fx * o; b.z = u.z + fz * o; b.y = u.y; Nav.add(b, u.wid * .62 + .3, true, null); Nav.bodies[Nav.bn - 1].car = 1; }
    }
    if (typeof Fest !== 'undefined' && Fest.units) for (const u of Fest.units) if (this.isSolidProp(u) && Math.hypot(u.x - p.x, u.z - p.z) < 90) {
      Nav.add(u, Math.max(u.len || 2, u.wid || 2) * .48 + .3, true, null); Nav.bodies[Nav.bn - 1].th = 1;   // (a thing: a cart, a post box)
    }
    if (typeof Fix !== 'undefined' && Fix.props) for (const u of Fix.props) if (this.isSolidProp(u) && Math.hypot(u.x - p.x, u.z - p.z) < 90) {
      Nav.add(u, Math.max(u.len || 2, u.wid || 2) * .48 + .3, true, null); Nav.bodies[Nav.bn - 1].th = 1;   // (a thing: a cart, a post box)
    }
  },
  owed: 0, hold: false,
  // null: it is there already, its place is taken, or its model is asked of a worker (owed: the caller looks at the stall again)
  still(seed, x, z, y, yaw, kerb) {
    if (this.cars.some(k => k.seed === seed)) return null;
    const c = Bake.soft(() => { const R = RNG(seed); return this.build(carPick(R), x, z, yaw + (R.chance(.2) && !kerb ? Math.PI : 0), { R, seed, solo: true }); }, 'still ' + seed); if (!c) { if (Bake.lacked) this.owed++; return null; }
    c.edge = false; c.mode = 'park'; c.dir = 1; c.v = 0; c.empty = true; c.still = 1; return Spawn.place(c, 'skip', y);
  },
  held(q) { return !!(q && q.vc && this.cars.includes(q.vc)); },
  lots(p) {
    const w0 = this.owed, w = this.w, h = Life.h, D = Folk.dayN(), day = h > 7.5 && h < 20.5, hb = D * 8 + (h / 4 | 0); let n = 0; for (const c of this.cars) if (c.still) n++;
    const s = Settle.at(w.T, p.x, p.z);
    const P = s && Math.hypot(p.x - s.x, p.z - s.z) < s.R + Sim.visR(8, 32) ? Settle.soon(w, s) : null, nr = Sim.visR(8, 37), cap = Sim.E ? 60 : 18, urb = P && P.zones && lifeOn(w.opt, 'people');
    if (P && !(urb && !P.own)) for (const lot of P.parking) {
      if (lot.ave) continue; const o = this.owed, near = Math.hypot(lot.x - p.x, lot.z - p.z) < nr;
      if (near && !lot.seen) {
        const fill = urb ? (day ? .8 : .3) : lot.shop ? (day ? .7 : .12) : day ? .6 : .4, yaw = [0, -Math.PI / 2, Math.PI, Math.PI / 2][lot.dir & 3];
        for (const q of lot.stalls) if (n + this.owed - w0 < cap && !(urb && !q.vis) && !this.held(q) && hash2(q.x, q.z, 911 + hb) < fill && this.still((hash2(q.x, q.z, 77 + D) * 4294967296) >>> 0, q.x + .5, q.z + .5, s.y, yaw)) n++;
      }
      lot.seen = near && this.owed === o;
    }
    if (P && P.garages) Garage.cars(P, s, p, h, D, hb);
    if (P && P.kerb) {
      const ks = P._ks || (P._ks = new Uint8Array(P.kerb.length)), kn = Sim.visR(8, 30), kc = cap + (Sim.E ? 40 : 14);
      P.kerb.forEach((b, i) => {
        if (b.st && !b.st.vis && urb && P.own || this.held(b.st)) return;
        const o = this.owed, near = Math.abs(b.x - p.x) < kn && Math.abs(b.z - p.z) < kn && Math.hypot(b.x - p.x, b.z - p.z) < kn;
        if (near && !ks[i] && n + this.owed - w0 < kc && hash2(Math.round(b.x), Math.round(b.z), 913 + hb) < (day ? .42 : .62) && this.still((hash2(Math.round(b.x), Math.round(b.z), 79 + D) * 4294967296) >>> 0, b.x, b.z, s.y, b.yaw, 1)) n++;
        ks[i] = near && this.owed === o ? 1 : 0;
      });
    }
    if (Math.abs(p.z) < Sim.visR(8, 41)) for (let i = Math.floor((p.x - nr) / SLOT); i <= Math.floor((p.x + nr) / SLOT); i++) {
      const L = this.shopLot(i); if (!L) continue; const o = this.owed, sl = L[0].sl, near = Math.abs(sl.x0 + 60 - p.x) < nr - 10;
      if (near && !sl.lotSeen) for (const sp of L) if (n + this.owed - w0 < cap && hash2(i, sp.j, 40 + hb) < (day ? .34 : .12) && this.free(sp) && this.still((hash2(i * 8 + sp.j, 5, 500 + D) * 4294967296) >>> 0, sp.x, sp.z, LG, 0)) n++;
      sl.lotSeen = near && this.owed === o;
    }
  },
  shopLot(i) {
    const w = this.w; if (!w.opt || w.T.noRoad || !w.T.built(i)) return null; const sl = w.slot(i); if (!sl.shop) return null;
    return sl.lot || (sl.lot = [14, 26, 38, 82, 94, 106].map((x, j) => ({ x: sl.x0 + x + .5, z: 14.5, i, j, sl, car: null, path: null })));
  },
  // a stall takes a car of this width beside whoever stands in the next ones (stepRoute asks for the same .3 beside the body)
  free(sp, wid = 8) { if (sp.car && this.cars.indexOf(sp.car) >= 0) return false; for (const k of this.cars) for (const u of k.units) if (Math.abs(u.x - sp.x) < Math.max(9, (u.wid + wid) / 2 + .5) && Math.abs(u.z - sp.z) < 16) return false; return true; },
  shopCars() {
    for (const c of this.cars) {
      if (c.mode !== 'lane' || c.dir !== 1 || c.edge || c.units.length > 1 || Veh.bus(c) || c.kind.slice(0, 3) !== 'car' || c.hail > 0 || c.own || Walk.ride && Walk.ride.car === c) continue;
      const i = Math.floor((c.x + 100) / SLOT); if (c.shopI === i) continue; const L = this.shopLot(i); if (!L || L[5].x - c.x < 50 || L[0].x - c.x > 110) continue;
      c.shopI = i; if (hash2(c.seed & 65535, i, 71) > (Walk.night ? .08 : .25)) continue;
      for (let k = 0, j0 = (c.seed >>> 3) % 6; k < 6; k++) { const sp = L[(j0 + k) % 6]; if (sp.x - c.x > 50 && this.free(sp, c.wid)) { this.shopTrip(c, sp, null); break; } }
    }
  },
  // the shop is left behind, or passed by: on along the lane
  shopOff(c) { const sp = c.route.trip; if (sp && sp.car === c) sp.car = null; c.mode = 'lane'; c.route = null; c.goal = null; c.z = TOWN_LANE[1]; c.yaw = Math.PI / 2; c.dir = 1; this.place(c, 1); },
  shopTrip(c, sp, s0) {
    const lz = TOWN_LANE[1], xa = sp.x - 260, P = sp.path || (sp.path = this.pathOf([xa, lz, sp.x - 27, lz, sp.x, lz, sp.x, sp.z + 9.5, sp.x, lz, sp.x - 27, lz, sp.x, lz, sp.x + 160, lz], [3, 5]));
    const R = RNG((c.seed ^ 0x51ed) >>> 0), t = 30 + R() * 90, s = s0 == null ? clamp(c.x - xa, 0, P.st - 8) : clamp(s0, 0, P.n - 40), at = Math.abs(s - P.st) < 2, sl = sp.sl;
    c.mode = 'route'; c.dir = 1; c.shopI = sp.i; sp.car = s < P.st + 2 ? c : null;
    c.route = { path: P, s, stops: [{ s: P.st, t, park: sp }, { s: P.rv[1], t: .7, pause: 1 }].filter(q => q.s > s - 2), i: 0, wait: at ? R() * t * .6 : 0, at: at ? 1 : 0, trip: sp, shop: 1 };
    if (at) { c.v = 0; c.empty = true; }
    const dx = sl.x0 + 60, pts = [[sp.x + 5.6, sp.z], [sp.x + 5.6, 27.5], [dx, 27.5], [dx, 30.5]], L = [0]; let len = 0;
    for (let k = 1; k < pts.length; k++) L.push(len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    c.goal = { pts, L, len, sh: sl, bag: SHOPS[sl.shop].acc };
    this.placeRoute(c, 0); return c;
  },
  rtOf(c) { const r = c.route; return c.rj != null && r ? (r.visit ? -2 - (r.vi | 0) : r.rm != null ? -2e6 - r.rm : r.back ? -1e6 : -1) : !r || !r.trip ? 0 : r.shop ? 3000 + (r.trip.i + 400) * 8 + r.trip.j : this._net.a.spots.indexOf(r.trip) + 1; },
  topU(u, x, z) {
    const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), dx = x - u.x, dz = z - u.z, a = dx * fx + dz * fz + u.len / 2, b = dx * fz - dz * fx + u.wid / 2, m = u.it.model, e = 1e-6, cw = u.cw || m.cw, cd = u.cd || m.cd;
    const k0 = Math.max(0, Math.floor(a - PW + e)), k1 = Math.min(cd - 1, Math.floor(a + PW - e)), i0 = Math.max(0, Math.floor(b - PW + e)), i1 = Math.min(cw - 1, Math.floor(b + PW - e));
    let t = 0; for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const h = u.hc[k * cw + i]; if (h > t) t = h; }
    if (t && Veh.ship(u)) t += Math.sin(u.bank) * (b - u.wid / 2) - Math.sin(u.tilt) * (a - u.len / 2);
    return t && u.veh.sh ? u.veh.sh : t;
  },
  nearU(u, x, z) { const r = Math.max(u.len, u.wid) / 2 + 2; return Math.abs(u.x - x) < r && Math.abs(u.z - z) < r; },
  hitU(u, x, y, z) { if (y + PH <= u.y || !this.nearU(u, x, z)) return false; const t = this.topU(u, x, z); return t > 0 && y < u.y + t - 1e-6; },
  isSolidProp(u) {
    if (!u || u.fheld || u.on === 0 || u.hide || u.dog || u.ball || u.gate) return false;
    if (u.inst && u.inst.hip) return false;
    const it = u.it; if (!it || !u.hc || NON_SOLID_PROP.has(it.id) || (it.meta && it.meta.walk)) return false;
    return true;
  },
  eachSolid(fn) {
    for (const c of this.cars) for (const u of c.units) if (fn(u)) return true;
    if (typeof Fest !== 'undefined' && Fest.units) for (const u of Fest.units) if (this.isSolidProp(u) && fn(u)) return true;
    if (typeof Sport !== 'undefined' && Sport.units) for (const u of Sport.units) if (this.isSolidProp(u) && fn(u)) return true;
    if (typeof Fire !== 'undefined' && Fire.units) for (const u of Fire.units) if (this.isSolidProp(u) && fn(u)) return true;
    if (typeof Fix !== 'undefined' && Fix.props) for (const u of Fix.props) if (this.isSolidProp(u) && fn(u)) return true;
    if (typeof Art !== 'undefined' && Art.units) for (const u of Art.units.values()) if (this.isSolidProp(u) && fn(u)) return true;
    if (typeof Mind !== 'undefined' && Mind.props) for (const u of Mind.props) if (this.isSolidProp(u) && (!u.of || u.of.gu !== u) && fn(u)) return true;
    if (typeof Ppl !== 'undefined' && Ppl.show) for (const u of Ppl.show) if (this.isSolidProp(u) && (!u.of || u.of.gu !== u) && fn(u)) return true;
    if (typeof Train !== 'undefined' && Train.each) { let hit = false; Train.each(u => { if (!hit && this.isSolidProp(u) && fn(u)) hit = true; }); if (hit) return true; }
    if (typeof Bascule !== 'undefined' && Bascule.each) { let hit = false; Bascule.each(u => { if (!hit && this.isSolidProp(u) && fn(u)) hit = true; }); if (hit) return true; }
    return false;
  },
  hit(x, y, z) {
    if (this.eachSolid(u => this.hitU(u, x, y, z))) return true;
    if (typeof Life !== 'undefined' && Life.props) {
      for (const i of Life.props) if (i && i.it && !(i.it.meta && i.it.meta.walk)) {
        const d = i.d || instDims(i.it, i.r || 0);
        if (y + PH > i.y && y < i.y + d[1] && x + PW > i.x && x - PW < i.x + d[0] && z + PW > i.z && z - PW < i.z + d[2]) return true;
      }
    }
    return false;
  },
  top(x, z) {
    let t = null;
    this.eachSolid(u => {
      if (!this.nearU(u, x, z)) return false;
      const h = this.topU(u, x, z);
      if (h && (t == null || u.y + h > t)) t = u.y + h;
      return false;
    });
    return t;
  },
  rideOf(p) {
    let hit = null;
    this.eachSolid(u => {
      if (!this.nearU(u, p.x, p.z)) return false;
      const h = this.topU(u, p.x, p.z);
      if (h && Math.abs(p.y - u.y - h) < .05) { hit = u; return true; }
      return false;
    });
    return hit;
  },
  update(dt, p) {
    const w = this.w; if (!w || !w.inf || !this.ready()) return;
    { const E = Sim.E, f = this.feE; if (!E) this.feE = null; else if (!f || Math.hypot(E.x - f.x, E.z - f.z) > E.r * .4 || E.r > f.r * 1.25) { this.feK++; this.feE = { x: E.x, z: E.z, r: E.r }; } }
    const e = Sim.eye(p), town = Math.abs(e.z + 20) < Sim.visR(10, 32) && e.y < LG + 260;
    if (this.pend) this.back(p, BACK_MS);
    const wait = this.hold = !!this.pend && this.pend.some(r => !r.fk);   // (nobody new takes the place of one that is on its way back)
    Occ.tick();
    this.cross.length = 0;
    if (lifeOn(w.opt, 'people')) Life.update(dt, p); else if (Life.fams.size) Life.reset(w);
    this.ppl = Life.vis;
    Evt.tick(dt, p);
    Folk.update(dt, p, w, lifeOn(w.opt, 'people'));
    Mind.update(dt, p);
    this.gather(p); Nav.crowd(dt);
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      if (c.mode === 'lane' && (c.dir < 0 ? c.x < w.T.rdx0 - 4 : c.x > w.T.rdx1 + 4) && this.rdOut(c)) continue;
      const dropR = Sim.visR(10, c.mode === 'route' ? 48 : c.mode === 'ferry' ? 56 : 36);
      if ((Math.hypot(c.x - e.x, c.z - e.z) > dropR || c.mode === 'lane' && (c.dir < 0 ? c.x < w.T.rdx0 - 4 : c.x > w.T.rdx1 + 4)) && c.mode !== 'you' && c.mode !== 'call' && c.mode !== 'cop' && c.mode !== 'fix' && c.mode !== 'farm' && c.mode !== 'taxi' && !c.own && !Veh.has(c, 'roam') && (!Walk.ride || Walk.ride.car !== c)) {
        this.rdGone(c); this.cars.splice(i, 1);
      }
    }
    this.cars.sort((a, b) => b.x * b.dir - a.x * a.dir);
    const seated = !!Walk.ride, ride = this.ride = seated || Ships.go ? null : this.rideOf(p), ry = ride ? ride.yaw : 0, rl = ride ? Drive.local(ride, p.x, p.z) : null, ry0 = ride ? ride.y + this.topU(ride, p.x, p.z) : 0;
    const N = this.net(); if (N) this.sigT += dt;
    Ferry.update(dt, p);
    Shut.L.length = 0;
    Train.update(dt, p); Coaster.update(dt, p); Lift.update(dt, p); Hoist.update(dt, p); Mill.update(dt, p); Plane.update(dt, p); Ships.update(dt, p); Bascule.update(dt, p);
    w.veh = 1; this.giveWay(dt); Pilot.purse = PILOT_MS;
    try {
      for (let i = this.cars.length - 1; i >= 0; i--) {
        const c = this.cars[i]; this.whole(c);
        if (c.mode !== 'ferry' && c.mode !== 'air' && c.mode !== 'rail' && c.mode !== 'coast' && c.mode !== 'lift' && c.mode !== 'mill' && c.mode !== 'sea' && Drive.tr && Drive.tr.u.car === c) { c.v = 0; continue; }
        if (c.mode === 'ferry') Ferry.step(c, dt, p);
        else if (c.mode === 'rail') Train.step(c, dt, p);
        else if (c.mode === 'coast') Coaster.step(c, dt, p);
        else if (c.mode === 'lift') Lift.step(c, dt, p);
        else if (c.mode === 'mill') Mill.step(c, dt);
        else if (c.mode === 'air') Plane.step(c, dt);
        else if (c.mode === 'sea') Ships.step(c, dt);
        else if (c.mode === 'lane') this.stepCar(c, dt, p);
        else if (c.mode === 'call') this.stepCall(c, dt, p);
        else if (c.mode === 'cop') Law.drive(c, dt, p);
        else if (c.mode === 'taxi') Taxi.drive(c, dt);
        else if (c.mode === 'fix') { /* Fix.update */ }
        else if (c.mode === 'farm') Farm.drive(c, dt, p);
        else if (c.mode === 'tow' && Hitch.held(c)) { /* Hitch.tick */ }
        else if (c.mode === 'hook') { /* Arm */ }
        else if (c.mode !== 'route') { if (!(c.still && c.empty)) Drive.step(c, dt, p); }
        else if (!this.stepRoute(c, dt, p) && (!Walk.ride || Walk.ride.car !== c)) {
          if (c.route.shop) this.shopOff(c);
          else if (!this.rdIn(c)) this.cars.splice(i, 1);
        }
      }
    } finally { w.veh = 0; Pilot.purse = Infinity; }
    Hitch.tick(dt); Slip.tick(dt, p);
    for (const c of this.cars) { Occ.keep(c, c.oq, dt); c.oq = Occ.pose(c); }
    if (ride) {
      const [nx, nz] = Drive.world(ride, rl[0], rl[1]), moved = Math.hypot(nx - p.x, nz - p.z);
      { const h = this.topU(ride, nx, nz); if (h) p.y += ride.y + h - ry0; }
      Walk.shift(nx - p.x, nz - p.z); p.yaw += ride.yaw - ry; this.offT = 0;
      if (this.rideC !== ride.car && moved > 5 * dt && !Veh.ship(ride.car)) { this.rideC = ride.car; toast((TOWN_EMO[ride.id] || '🚗') + tr(' Поехали! Держись крепче', ' Off we go! Hold on tight'), 1800); }
    } else if ((this.offT += dt) > 1.5) this.rideC = null;
    if (!seated && !Ships.go) for (const c of this.cars) for (const u of c.units) if (this.hitU(u, p.x, p.y, p.z)) {
      const sg = c.v < 0 ? -1 : 1, fx = Math.sin(u.yaw) * sg, fz = Math.cos(u.yaw) * sg, need = (u.x - p.x) * fx + (u.z - p.z) * fz + u.len / 2 + PW + .02;
      if (need > 0 && need < 3) Walk.shift(fx * need, fz * need);
    }
    Drive.tick(dt, p); this.meet(p); Lamps.tick(dt);
    this.carT -= dt; if (wait) return;
    if (N && (this.routeT -= dt) <= 0) { this.routeT = 1.5; this.spawnRoute(e); }
    if ((this.rdN -= dt) <= 0) { this.rdN = Sim.E ? .5 : 1.3; if (this.rdReady(e, RD_LAY)) this.rdTraffic(e); else this.rdN = 0; }
    if ((this.lotT = (this.lotT || 0) - dt) <= 0) { this.lotT = Sim.E ? .4 : 1.2; const o = this.owed; this.lots(e); this.shopCars(); if (this.owed > o) this.lotT = .3; }
    else if (Garage.pend) { const g = Garage.pend; Garage.cars(g[0], g[1], e, g[2], g[3], g[4]); }
    if (this.carT <= 0) { this.carT = 1.6 + this.R() * 2; if (town && (this.cars.length < Math.round((Walk.night ? 4 : 9) * (w.T.pop || 1)) || !N && this.busDue())) this.spawnCar(e); }   // (its bus comes when it is due, whatever the roads bring)
  },
  near(x, z, y) { for (const c of this.ppl) if (Math.abs(c.x - x) < 6 && Math.abs(c.z - z) < 6 && Math.abs(c.y - y) < 6) return true; return false; },
  path(N, bi, bo) {
    const { kx, sg, zo, zi, a } = N, V = [], L = a.lane, add = (x, z) => V.push(x, z), marks = [];
    const stall = (sd, z, dx, tr, up) => { const lx = kx + sd * L; add(lx, z + up * (tr + 11)); add(lx, z); marks.push(V.length >> 1); add(kx + sd * (dx + 9.5), z); add(lx, z); marks.push(V.length >> 1); add(lx, z + up * (tr + 11)); add(lx, z); };
    const arc = (px, pz, ax, az, bx, bz, r) => { for (let i = 0; i <= 8; i++) { const t = i / 8 * Math.PI / 2, sn = Math.sin(t) * r, cs = Math.cos(t) * r; add(px - ax * r + bx * r + ax * sn - bx * cs, pz - az * r + bz * r + az * sn - bz * cs); } };
    const rc = N.term, tl = [], bx = rc ? rc.bx || 42 : 0;
    if (rc && rc.D) {
      const Lr = rc.L, D = rc.D, zl = (zi - zo) * sg / (2 * Lr), T = 1.5 * Math.PI - Math.asin(zl), f0 = Math.asin(zl), dD = (D[0] - rc.x) * sg, Q = [[-(bx + 12), zi * (sg > 0) + zo * (sg < 0)]];
      for (let i = 0; i <= 24; i++) { const t = T * i / 24; Q.push([Lr * Math.sin(t), rc.z + Lr * Math.cos(t)]); }
      for (let i = 1; i <= 8; i++) { const f = f0 + (Math.PI / 2 - f0) * i / 8; Q.push([dD + Lr * Math.cos(f), D[1] + Lr * Math.sin(f)]); }
      Q.push([-(bx + 16), zo * (sg > 0) + zi * (sg < 0)]);
      if (sg < 0) Q.reverse();
      for (const [x, z] of Q) tl.push(rc.x + sg * x, z);
    } else if (rc) {
      const cx = rc.x, cz = rc.z, circ = (a0, b0) => { for (let i = 0; i <= 12; i++) { const t = a0 + (b0 - a0) * i / 12; tl.push(cx + 28 * Math.sin(t), cz + 28 * Math.cos(t)); } };
      const bend = () => { for (let i = 0; i <= 6; i++) { const t = i / 6 * Math.PI / 2; if (sg > 0) tl.push(cx - 42 + 14 * Math.cos(t), cz + 14 * Math.sin(t)); else tl.push(cx + 42 - 14 * Math.sin(t), cz + 14 * Math.cos(t)); } };
      if (sg > 0) { tl.push(cx - 40, zi); circ(0, 1.5 * Math.PI); bend(); } else { tl.push(cx + 56, zi); bend(); circ(.5 * Math.PI, TAU); }
      tl.push(cx - sg * 58, zo);
    }
    if (rc) add(rc.x - sg * (bx + 16), zo); else add(kx + sg * N.far, zo);
    arc(kx + L, zo, -sg, 0, 0, -1, sg > 0 ? 9 : 14);
    for (const [z, dx, h, tr, lot] of bi.slice().sort((p, q) => q[0] - p[0])) { if (lot) { stall(1, z, dx, tr, 1); continue; } add(kx + L, z + h + tr); add(kx + dx, z + h); add(kx + dx, z - h); add(kx + L, z - h - tr); }
    const rr = a.rr, t0 = Math.asin(Math.min(.8, (L + 10) / rr)); add(kx + L, N.cz + rr + 12);
    for (let i = 0; i <= 40; i++) { const t = t0 + (TAU - 2 * t0) * i / 40; add(kx + Math.sin(t) * rr, N.cz + Math.cos(t) * rr); }
    add(kx - L, N.cz + rr + 12);
    for (const [z, dx, h, tr, lot] of bo.slice().sort((p, q) => p[0] - q[0])) { if (lot) { stall(-1, z, dx, tr, -1); continue; } add(kx - L, z - h - tr); add(kx - dx, z - h); add(kx - dx, z + h); add(kx - L, z + h + tr); }
    arc(kx - L, zi, 0, 1, sg, 0, sg > 0 ? 14 : 9);
    if (rc) { for (let i = 0; i < tl.length; i += 2) add(tl[i], tl[i + 1]); add(rc.x - sg * (bx + 88), zo); } else add(kx + sg * N.far, zi);
    const P = this.pathOf(V, marks), n = P.n, px = P.x, pz = P.z; for (let i = 4; i < n - 4; i++) if (pz[i] < pz[P.mid]) P.mid = i;
    const mid = P.mid;
    if (rc) { let bd = 1e9; for (let i = n - 110; i < n - 40; i++) { const d = Math.hypot(px[i] - px[0], pz[i] - pz[0]); if (d < bd) { bd = d; P.loop = i; } } }
    for (let i = 0; i < mid; i++) if ((px[i] - kx) * sg <= N.k.w + 5.5) { P.lights.push({ s: i, g: 0 }); break; }
    for (let i = mid; i < n; i++) if (pz[i] >= ROAD.side0 - 22.5) { P.lights.push({ s: i, g: 1 }); break; }
    return P;
  },
};

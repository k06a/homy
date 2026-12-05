// ---------- street life: neighbours running errands and cars that wait until the road is clear ----------
// The neighbours themselves live in 76_life.js (families, daily routine); here are the street helpers they use, the cars,
// the drawing and the taps. Walkers cross only at zebra crossings and only when the cars can stop.
// Cars drive in two lanes (right-hand traffic) and brake for the car ahead, for people on the road and for the player.
// Everything that drives is solid: the player cannot walk through it, but can jump on top and ride along (see "solid vehicles" below).
// Between sessions the vehicles are kept by Ent (the 'cars' kind at the end of the file): every vehicle has its own seed that its looks and crew follow from,
// so a saved one is the seed plus where it is and how it moves.
// What drives along the street: [kind, weight, how much the weight follows the character of the street: −1 — a city thing, +1 — a country thing]
// (the character itself follows from the world seed, see Town.reset)
const TOWN_RAGE = [120, 60];   // seconds a driver waits in front of a wall across the road before ramming it: from, plus up to (by the driver)
// the share of the busiest hour's traffic at each hour of a weekday (0:00 … 23:00), the usual curve of road traffic counts (Town.rdShare)
const RD_HOURS = [.1, .06, .05, .05, .08, .18, .45, .85, 1, .8, .68, .7, .74, .74, .75, .82, .93, 1, .88, .66, .52, .42, .32, .2];
const TOWN_VL = 34;   // the speed limit in a town and on the home street (cells/s; a highway home street: × 1.45); the roads between towns: RD_CLS[].vl
const TOWN_KINDS = [['car', 2.4, 0], ['car_mini', 2, -.3], ['car_van', 1.2, 0], ['car_pickup', 1.6, .5], ['car_xl', .9, .2], ['car_tri', .35, -.4], ['car_monster', .03, .5], ['car_bus', .9, -.6], ['tractor', .5, 1], ['rider', .6, 1], ['wagon', .45, 1], ['bike', 1.1, 0], ['moto', .7, 0], ['moped', .6, -.2], ['scoot', .8, -.5], ['quad', .3, 1], ['golf', .15, 0], ['car_tow', .1, 0]];
// vehicle bodies, in model voxels: wr — wheel radius, hip — height of the hips of those sitting there,
// seats — [sideways from the middle, z] (the driver first; the places of the bus are generated below), sh — solid up to this height (cells),
// stand — places to stand: [sideways, z, facing: 0 ahead, ±1 to that side], floor — the height of the floor they stand on,
// st — the rider stands on a deck this high (its stand place: the rear of the deck, where a second rider holds on to the one in front), lean — it leans into turns, off — it goes where there is no road (see Drive.horse),
// sway — it rolls from side to side as it paces (a camel, see Drive.stride).
// The cars put together from parts bring their own (CAR.make in build/items/71_cars.mjs): the catalog ones here, the street ones in their items (Cars)
const TOWN_VEH = {
  car_fire: { wr: 10, hip: 24, seats: [[11, 136], [-11, 136]] },   // hip: on the bench (it was its foot, the crew sat inside it)
  car_crane: { wr: 12, hip: 23, seats: [[11, 182], [-11, 182]] },   // the truck crane (79_arm.js): the driver works the boom from the cab
  motorcycle: { wr: 6.4, hip: 16, seats: [[0, 17], [0, 7]], sh: 9, lean: 1, ride: 'moto' }, quad: { wr: 5.4, hip: 16, seats: [[0, 18], [0, 11]], off: { step: 3, wade: 3 }, ride: 'moto' }, golf_cart: { wr: 4.4, hip: 15, seats: [[6, 25], [-6, 25]] },
  kick_scooter: { wr: 2.4, st: 3, hip: 18, seats: [[0, 12]], stand: [[0, 5, 0]], sh: 9, lean: 1 }, scooter: { wr: 3.6, hip: 16, seats: [[0, 13], [0, 4]], sh: 9, lean: 1, ride: 'moto' }, escooter: { wr: 2.9, st: 5, hip: 20, seats: [[0, 15]], stand: [[0, 8, 0]], sh: 9, lean: 1 },
  car_bus: { wr: BUS.wr, hip: BUS.hip, floor: BUS.floor, seats: [[20, BUS.D - 18]], stand: [] }, tractor: { wr: 13, hip: 24, seats: [[0, 17], [-18, 19]] },
  // the work vehicles of 79_till.js (build/items/96_work.mjs): the tractor moved back for its implement, the trucks with a bench for two
  tractor_plow: { wr: 13, tl: [TRACTOR_TOOL.tractor_plow.dz / 4, 11, 3, 2.25, -1], hip: 24, seats: [[0, 17 + TRACTOR_TOOL.tractor_plow.dz], [-18, 19 + TRACTOR_TOOL.tractor_plow.dz]] }, tractor_mower: { wr: 13, tl: [TRACTOR_TOOL.tractor_mower.dz / 4, 11, 3, 4, -1], hip: 24, seats: [[0, 17 + TRACTOR_TOOL.tractor_mower.dz], [-18, 19 + TRACTOR_TOOL.tractor_mower.dz]] },
  // the combine harvester (build/items/96_town.mjs): the driver's seat in the cab over the feeder and a second one beside it (a real cab has
  // one for whoever learns: the farmer moves over when the player takes the wheel, Drive.cede); its rear wheels steer (Kin.geo), as they
  // do on a real one: it turns round on a headland
  combine: { wr: 28, hip: 46, seats: [[4, 104], [-9, 104]], tk: [74, 68], tl: [8, 22, 5, 4], rs: 1 },
  truck_dump: { wr: TRUCK.wr, hip: TRUCK.hip, seats: TRUCK.seats }, truck_plow: { wr: TRUCK.wr, hip: TRUCK.hip, seats: TRUCK.seats },
  trailer_horse: { wr: 5 }, caravan: { wr: 6, tr: 1 }, camper: { wr: 5, tr: 1 }, trailer_boat: { wr: 6, tr: 1 }, cart_hay: { wr: 6, hip: 25, seats: [[6, 45], [-6, 45], [0, 35]] }, horse: { hip: 28, seats: [[0, 17], [0, 8]], per: .8, ride: 'gait' }, unicorn: { hip: 28, seats: [[0, 17]], per: .8, ride: 'gait' }, camel: { hip: 37, seats: [[0, 16]], sway: 1, per: 1.2, ride: 'gait' }, dragon: { hip: 16, hw: 1.7, seats: [[0, 40]], ride: 'fly' },
  bicycle: { wr: 5.5, gear: .55, hip: 17, seats: [[0, 11], [0, 4]], sh: 9, lean: 1, ride: 'bike' },   // per: seconds per stride of an animal's legs (Drive.stride); gear: crank turns per wheel turn; ride: how its rider sits (63_legs.js)
};
for (const id in CAR.cat) TOWN_VEH[id] = CAR.make(CAR.cat[id]).veh;
// the item a kind of the street is built from, where it is not the kind itself (Town.build; the far look of the stream, RdFar)
const TOWN_MAIN = { rider: 'horse', wagon: 'cart_hay', bike: 'bicycle', moto: 'motorcycle', golf: 'golf_cart', moped: 'scooter', circus: 'car_pickup', post: 'car_van' };
TOWN_VEH.car_tow = TOW.veh;   // the tow truck (78_hitch.js)
// The places of the bus follow from its body (BUS in build/items/96_town.mjs) and from the size of a person (12 wide with the head, 10 deep).
// The driver first, then every row from the back: the single seat by the door side (x −20, none at the doors) and the pair by the driver's
// side (x 8 and 20). People stand 12 apart in the aisle (x −6, 16 wide) and in the bay of the middle door, facing the aisle. One person per
// place: Town.seat / Town.stand keep the books (u.occ, u.sto), Town.board finds a place for one more. tools/seats.test.mjs measures every vehicle.
(() => {
  const v = TOWN_VEH.car_bus, B = BUS, door = z => B.doors.some(([z0, z1]) => z + 10 > z0 - 2 && z < z1 + 2);
  for (let z = B.z0; z <= B.zr; z += B.pitch) { if (!door(z)) v.seats.push([B.single, z + 6]); for (const x of B.pair) v.seats.push([x, z + 6]); }
  for (let z = 16, k = 0; z < B.zr + 4; z += 12, k++) v.stand.push([-6, z, [0, 1, 0, -1, 0, 0][k % 6]]);
  const [d0, d1] = B.doors[0]; for (let z = d0 + 5; z < d1 - 3; z += 12) v.stand.push([B.single, z, 1]);
})();
// The airliner (build/items/96_town.mjs, PLANE): the captain (0) and the first officer (1) in the nose, then twenty rows of 2 + 2 seats,
// window seats first in every row (x ±24, then ±12); hw is half the fuselage, the side a door is looked for at
TOWN_VEH.boat_police = { hip: 10, hw: 4.5, seats: [[-8, 48], [8, 48], [0, 16]], hull: { vmax: 70, acc: 22, rud: 1.2, turn: .35 } };   // the police boat (79_law.js): two officers at the console, the bench at the stern; its hull for Hull.make (77_hull.js): cruise, pull, rudder, turn standing
TOWN_VEH.plane = { hip: PLANE.hip, floor: PLANE.floor, hw: PLANE.a / 4 + .5, seats: [[9, PLANE.pilots], [-9, PLANE.pilots]] };   // the captain on the left (the model's +x)
for (const z of PLANE.rows) for (const k of [0, 3, 1, 2]) TOWN_VEH.plane.seats.push([PLANE.cols[k], z + 6]);
const TOWN_EMO = { tractor_plow: '🚜', tractor_mower: '🚜', truck_dump: '🚛', truck_plow: '🚜', circus: '🎪', post: '📮', car_tow: '🪝', caravan: '🚐', camper: '🛏️', trailer_boat: '🚤', motorboat: '🚤', car_monster: '🛻', car_xl: '🚙', car_tri: '🛺', car_tuktuk: '🛺', car_cargo3: '🛺', car_limo: '🚘', car_trike: '🏎️', ferry: '⛴️', boat_police: '🚤', car_pickup: '🛻', car_bus: '🚌', tractor: '🚜', car_van: '🚐', car_fire: '🚒', car_crane: '🏗️', car_police: '🚓', car_taxi: '🚕', car_mini: '🚙', horse: '🐎', unicorn: '🦄', camel: '🐪', dragon: '🐉', cart_hay: '🌾', trailer_horse: '🐴', bicycle: '🚲', motorcycle: '🏍️', quad: '🛞', golf_cart: '⛳', kick_scooter: '🛴', escooter: '🛴', scooter: '🛵', car_sport: '🏎️', car_cabrio: '🏎️', car_suv: '🚙' };
// Buses are rare: one comes into view per BUS_EVERY cars that came into view (Anton: buses 20 times rarer than cars). The line keeps
// its stops and runs as before; the next bus only waits until that many cars have passed the player (Town.met, Town.busAt).
const BUS_EVERY = 20, BUS_SEE = 220;
const TOWN_BUS = ['#f4f1ea', '#feae34', '#d8443c', '#3a5fa8', '#3e8948', '#2ce8f5', '#f2c14e'];
const TOWN_HORSE = ['#8a5a36', '#5a3a22', '#2a2018', '#e8e2d5', '#c9a273', '#8a8f98', '#b5705a'];
const TOWN_SW = -3.5;                           // the walking line on the near (house side) sidewalk; the far one is ROAD.fw
const TOWN_LANE = ROAD.ln;                      // lane centre by driving direction: +x next to the houses, −x on the far side (per world, ROAD.use)
const TOWN_EDGE = ROAD.ed;                      // cyclists keep to the very edge of the road, the cars pass them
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

// ---- cars are put together from parts (CAR in build/items/71_cars.mjs), like the neighbours (Ppl) ----
// CARS_N looks of every class, a look follows from its number alone, so it is the same car in every world. Its model is drawn when a
// vehicle that wears it first appears (a few milliseconds) and dropped again when nothing drives in it: at most CARS_KEEP models
// stay in memory besides those on the road (a model is about 0.3 MB on the graphics card).
// (build 353: every body wears one of its kits and the parts of that kit, so the classes have many more looks: CAR.look)
const CARS_N = { car: 96, car_mini: 36, car_van: 40, car_pickup: 36, car_xl: 40, car_tri: 40, car_monster: 12 }, CARS_KEEP = 8;
// the passenger cars a driver of the town picks from: [class, weight] (trips, parking places, residents' cars)
const CARS_PICK = [['car', 4], ['car_mini', 3], ['car_van', 1.3], ['car_pickup', 1.2], ['car_xl', 1.2], ['car_tri', .35], ['car_monster', .02]];
const carPick = R => { let t = 0; for (const k of CARS_PICK) t += k[1]; let x = R() * t; for (const k of CARS_PICK) if ((x -= k[1]) < 0) return k[0]; return 'car'; };
const CARS_COL = { rim: ['#c9ccd2', '#e9ecef', '#c9ccd2', '#8a8f98', '#2a2a30', '#d9b24a'], seat: ['#34343c', '#34343c', '#f4efe2', '#8a5a36', '#c9a273', '#7a2a2a', '#4a4e58', '#2a3a5a'], dash: ['#22242a', '#22242a', '#3a2a22', '#4a4e58'], two: ['#f4f1ea', '#1b1b1f', '#c9ccd2', '#f4f1ea', '#2a2a30', '#feae34'] };
const Cars = {
  m: new Map(),
  it(k, n) {
    const key = k + '~' + n; let it = this.m.get(key);
    if (it) { this.m.delete(key); this.m.set(key, it); return it; }   // the map keeps them in the order of use
    if (this.m.size >= CARS_KEEP) this.gc();
    const mk = CAR.make(CAR.look(k, n)), em = TOWN_EMO[k] || '🚗', b = bakeItem({ id: k, meta: { name: 'Автомобиль', cat: 'cars', emoji: em, size: mk.size, slots: mk.slots }, fn: mk.draw });
    it = { i: -1, id: k, vn: n, name: '', cat: 'cars', top: 'street', cul: '', emoji: em, def: null, state: 2, meta: null, model: null, thumb: null, veh: mk.veh };
    decodeItem(it, b.meta, b.chunks); it.model.own();   // never placed as furniture: the copy of the mesh for baking into the world is not kept
    this.m.set(key, it); return it;
  },
  // the models nothing wears any more go, the longest unused first
  gc() {
    const used = new Set(), use = u => used.add(u.it.dbase || u.it); for (const c of Town.cars) for (const u of c.units) use(u);   // (a dented car wears a model of its own: 78_dent.js; its clean one stays)
    for (const pl of Net.players.values()) if (pl.vu) for (const u of pl.vu) use(u);
    if (typeof Boom !== 'undefined') for (const c of Boom.gone) for (const u of c.units) use(u);   // blown up, but one undo may bring it back
    if (typeof Vis !== 'undefined') Vis.held(c => { if (c.units) for (const u of c.units) use(u); else if (c.inst) use(c.inst); });
    for (const [key, it] of this.m) { if (this.m.size < CARS_KEEP) break; if (!used.has(it)) { it.model.free(); this.m.delete(key); } }
  },
  // the colours of one vehicle: the body as given (or from the palette of its kit: CAR.pal), the rest from the number h. The second colour
  // follows the paint: a cream lower body on a retro car, wood on a woody estate, the canvas of a tuk-tuk
  // the paint of look n of class id on the vehicle of number h (slots puts it on; the far look of a car is drawn in it, 74_town_far.js)
  paint(id, n, h) { const q = n != null ? CAR.look(id, n) : null, K = q ? CAR.kit(q) : null, g = Math.imul(h ^ 0x5bd1e995, 0x27d4eb2d) >>> 0, P = CAR.pal[K && K.col] || CAR.pal.all; return P[(g >>> 4) % P.length]; },
  slots(it, h, col) {
    const sl = defSlots(it), C = CARS_COL, p = (a, k) => a[(h >>> k) % a.length], q = it.vn != null ? CAR.look(it.id, it.vn) : null, K = q ? CAR.kit(q) : null, g = Math.imul(h ^ 0x5bd1e995, 0x27d4eb2d) >>> 0;
    if (!col) col = this.paint(it.id, it.vn, h);
    sl[0][0] = col; sl[3][0] = p(C.rim, 3); sl[6][0] = p(C.seat, 7); sl[9][0] = p(C.dash, 12);
    if (K && K.c8) { const P = CAR.pal[K.c8]; let t = P[(g >>> 12) % P.length]; if (t === col) t = P[((g >>> 12) + 1) % P.length]; sl[8][0] = t; }
    else if (q && q[8] === 6) sl[8][0] = p(CAR.pal.wood, 16);
    else if (!it.veh.bed) { let t = p(C.two, 16); if (t === col) t = C.two[((h >>> 16) + 1) % C.two.length]; sl[8][0] = t; }
    if ((h >>> 20) % 6 === 0) sl[1][0] = '#5f7486';   // tinted glass
    return sl;
  },
};

// the numbers of a vehicle that every reader of it trusts: its pose and how it moves (Town.whole, Town.sane)
const POSE = ['x', 'y', 'z', 'yaw', 'tilt', 'bank', 'jy', 'v', 'vy', 'tw', 'bw'];
const Town = {
  w: null, ppl: [], cars: [], carT: 0, calls: new Map(), cross: [], road: [],
  reset(w) { this.w = w; Nav.reset(w); Garage.pend = null; this.cross = []; this.road = []; this.ppl = []; this.cars = []; this.calls = new Map(); this.carT = .5; this.R = RNG(((w.seed | 0) ^ 0x51ed27) >>> 0); this.ride = this.rideC = null; this.offT = 0; this.pend = null; this._net = undefined; this.sigT = 0; this.routeT = 2; this.met = 0; this.busAt = Math.floor(this.R() * BUS_EVERY); Drive.reset(); Hitch.reset(); Slip.reset(); Occ.reset(); RdFar.reset(w);
    this.rural = hash2(17, 71, (w.seed | 0) + 4242);   // 0 — a city street (buses, small cars) … 1 — a country road (tractors, horses, pickups)
    Life.reset(w); Folk.reset(); Who.close(); Evt.reset(); Fire.reset(w); Grass.reset(w); Till.reset(); Volc.reset(w); Smoke.reset(); Ferry.reset(w); Train.reset(w); Bascule.reset(w); Coaster.reset(w); Facts.reset(w); Lift.reset(w); Mill.reset(w); Plane.reset(w); Ships.reset(w); Crash.reset(); Dent.reset(); Jet.reset(); Arm.reset(); Boom.reset(); Law.reset(w); Fix.reset(w); Fest.reset(); Sport.reset(); Ball.reset(); Art.reset(w); Pen.reset(w); Herd.reset(w);
  },
  ready() { return Lib.done && Lib.loaded >= Lib.total; },
  // a catalog item by its id; 'car~17' — look 17 of the cars put together from parts (the way another player's vehicle is named, see Net.rideNow)
  it(id) { const j = typeof id === 'string' ? id.indexOf('~') : -1; if (j > 0) { const k = id.slice(0, j), n = +id.slice(j + 1); return CARS_N[k] && n >= 0 && n < CARS_N[k] && n === (n | 0) ? Cars.it(k, n) : null; } const it = Lib.byId[id]; return it && it.state === 2 ? it : null; },
  // a neighbour or a car: a model instance with random colours, drawn like the animals (see Fauna.draw)
  make(it, slots, x, y, z, yaw) {
    const s = it.model.size, inst = makeInst(it, 0, 0, 0, 0, slots), vs = it.model.vs || .25;   // vs: cells per voxel (a big ship is drawn in coarser voxels, 72_ships.mjs)
    return { it, inst, x, y, z, yaw, rad: Math.max(s[0], s[2]) * vs / 2, ht: s[1] * vs, ph: Math.random() * 9, gait: 0 };
  },
  loaded(x, z) { return Fauna.loaded(x, z); },
  // may a walker start crossing at x? Only if every car coming towards the crossing can still stop in front of it
  safe(x) {
    for (const k of this.cars) {
      const d = (x - k.x) * k.dir - k.len / 2 - k.head;   // distance from the car's front to the crossing
      if (d < -2 || d > 90) continue;
      if (d < 1.5 || k.v > .5 && (d < 3 || d < k.v * k.v / (2 * 30) + 6)) return false;   // a vehicle that stands and waits is no danger
    }
    return true;
  },
  // ---- vehicles ----
  // A vehicle is a chain of units along the lane: the car itself, then what it tows (a horse trailer, a hay cart) or what pulls it
  // (the horse of a wagon). Every unit is a model with its own crew: the driver and passengers (the same townsfolk as on the street:
  // different ages, looks and clothes), the horses in a trailer, a dog in the bed of a pickup. The stream of traffic follows from the world seed.
  // sv — a row of the 'cars' kind: the same vehicle again, put back where it was
  spawnCar(p, sv) {
    const seed = sv ? sv.seed : Net.salt((this.R() * 4294967296) >>> 0), R = RNG(seed), dir = R.chance(.5) ? 1 : -1, x0 = p.x + (R.chance(.5) ? -1 : 1) * (Sim.r(260) + R() * 60), x = sv ? sv.x : x0, rr = this.rural * 2 - 1, N = this.net();
    // the stream of the street has no buses: a bus comes when its turn has come (busDue), and with a road to town it is a route bus (see spawnRoute)
    let tot = 0; for (const k of TOWN_KINDS) if (k[0] !== 'car_bus') tot += k[1] * (1 + k[2] * rr);
    let kind = 'car', t = R() * tot; for (const k of TOWN_KINDS) { if (k[0] === 'car_bus') continue; t -= k[1] * (1 + k[2] * rr); if (t <= 0) { kind = k[0]; break; } }
    if (sv) kind = sv.kind || kind; else if (this.force) kind = this.force; else if (!N && this.busDue()) kind = 'car_bus';   // force: for tests
    const edge = kind === 'bike' || kind === 'scoot', z = (edge ? TOWN_EDGE : TOWN_LANE)[dir], yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    if (!sv && (x < this.w.T.rdx0 + 30 || x > this.w.T.rdx1 - 30)) return;   // the street does not reach there (a dead end, see Terr.rdk)
    if (!sv) { for (const k of this.cars) if (k.mode === 'route' ? Math.hypot(k.x - x, k.z - z) < 70 : k.dir === dir && !k.edge === !edge && Math.abs(k.x - x) < 70) return; if (N && Math.abs(x - N.kx) < 40) return; }   // not on top of somebody, not in the middle of the junction
    const c = this.build(kind, x, z, yaw, { R, seed, farm: sv && sv.fk || null }); if (!c) return;
    c.edge = edge; c.mode = 'lane'; c.dir = dir; if (sv && sv.fk) c.fk = sv.fk;
    if (sv) { c.z = sv.z; c.y = sv.y; c.yaw = sv.yaw; c.v = sv.v; c.stuck = 0; c.rev = 0; c.mode = TOWN_MODES[sv.mode] || 'lane'; if (c.mode === 'you' || c.mode === 'route') c.mode = c.occ[0] ? 'back' : 'park'; }
    return sv ? Spawn.place(c, 'fit') : Spawn.way(c, 'skip', { y: LG });   // the one way into the world (71_spawn.js): a car of the stream on the street's own level, one of the last session where it was left; never into a rock, a wall or another car (71_occ.js): a car of the stream waits for its next turn, one of the last session takes the nearest free place
  },
  // a vehicle as a row: what brings it back after a reload (revive) or on the device of another player who takes it over (Net.give)
  row(c) {
    const u = Walk.ride && Walk.ride.car === c ? Walk.ride : null;
    return { seed: c.seed >>> 0, kind: c.kind, x: c.x, y: c.y, z: c.z, yaw: _ang(c.yaw), v: c.v, mode: Math.max(0, TOWN_MODES.indexOf(c.mode)),
      you: u ? 1 + c.units.indexOf(u) * 64 + Walk.seat : 0, rs: c.route ? Math.round(c.route.s) + 1 : 0, rt: Town.rtOf(c), own: c.own ? 1 : 0, vo: c.own ? c.own.vo : 0, sl: c.own ? JSON.stringify(c.inst.slots) : '', dn: Dent.dented(c) ? JSON.stringify(Dent.row(c)) : '', fk: c.fk || '' };
  },
  // a vehicle of the last session: one from the traffic (from its seed), on its route if it had one, or the player's own one that was being driven; the player goes back to their seat
  // keep: it is on a hitch or something is on its hitch (78_hitch.js): one of the player's own stays a vehicle. Returns it
  revive(r, p, keep) {
    const c = r.own ? Drive.own(r.kind, r.sl ? JSON.parse(r.sl) : null, r.x, r.y, r.z, r.yaw, r.vo) : r.rs ? this.reroute(r) : this.spawnCar(p, r); if (!c) return null;
    if (r.you) { const u = c.units[(r.you - 1) >> 6], n = (r.you - 1) & 63, yaw = p.yaw, pitch = p.pitch; if (u && u.veh.seats && u.veh.seats[n]) { Drive.enter({ u, n }); p.yaw = yaw; p.pitch = pitch; } }
    if (r.dn) try { Dent.set(c, JSON.parse(r.dn)); } catch (e) {}   // its dents (78_dent.js)
    if (r.on && c.inst) c.inst.on = c.inst.use = 1;   // a boat trailer whose boat is on the water (79_slip.js)
    if (c.own && Walk.ride !== c && !keep) Drive.park(c);
    return c;
  },
  // somebody new takes seat n of the unit
  sit(u, n, role, legs, arms, skin, R) {
    if (n >= 0 && !u.veh.seats[n]) return; R = R || this.R; const o = Life.person(R, role, R.chance(.5) ? 'm' : 'f', skin || R.pick(TOWN_COL.skin), u.x, u.z); if (!o) return;
    o.inst.legs = legs; o.inst.arms = arms; if (n < 0) this.stand(u, o, ~n); else this.seat(u, o, n); u.crew.push(o); return o;
  },
  // one more passenger gets on: a free seat, else a free place to stand; false — the bus is full and they stay at the stop
  board(u, R) {
    R = R || this.R; const S = u.veh.seats, free = [], role = () => R.chance(.6) ? 'a' : R.chance(.5) ? 'o' : 'k';
    for (let j = 1; j < S.length; j++) if (!u.occ[j]) free.push(j);
    if (free.length) return !!this.sit(u, R.pick(free), role(), 1, 0, null, R);
    (u.veh.stand || []).forEach((q, k) => { if (!u.sto[k]) free.push(k); });
    return free.length ? !!this.sit(u, ~R.pick(free), role(), 0, 0, null, R) : false;
  },
  // those who stand take the seats that got free, the nearest first (they slide there, see Drive.move)
  settle(u) {
    for (const o of u.crew) if (o.st != null && o.back == null) {
      let b = -1, bd = 1e9; for (let j = 1; j < u.veh.seats.length; j++) if (!u.occ[j]) { const q = u.veh.seats[j], d = Math.hypot(q[0] / 4 - o.sx, (q[1] - u.it.model.size[2] / 2) / 4 - o.sz); if (d < bd) { bd = d; b = j; } }
      if (b < 0) break; Drive.move(u, o, b);
    }
  },
  // a free place to stand, the nearest to a point of the cabin (-1: none)
  room(u, x, z) { let b = -1, bd = 1e9; (u.veh.stand || []).forEach((q, k) => { if (!u.sto[k]) { const d = Math.hypot(q[0] / 4 - x, (q[1] - u.it.model.size[2] / 2) / 4 - z); if (d < bd) { bd = d; b = k; } } }); return b; },
  // a vehicle of the given kind with its crew, not on the road yet: everything about it follows from its seed (opt.R — the stream of
  // that seed, already running); opt.solo — tows nothing, opt.col — the body colour
  build(kind, x, z, yaw, opt) {
    const seed = opt && opt.seed != null ? opt.seed : Net.salt((this.R() * 4294967296) >>> 0), R = opt && opt.R || RNG(seed), skin = R.pick(TOWN_COL.skin), solo = opt && opt.solo;
    // a car is one of the looks of its class (Cars): which one, and the colours of its seats, rims and roof, follow from the seed of the vehicle
    const unit = (id, col) => { const vn = CARS_N[id], it = vn ? Cars.it(id, (Math.imul(seed, 2654435761) >>> 9) % vn) : this.it(id); if (!it) return null;   // (a class of the generator needs no catalog item: car_tri has none)
    const sl = vn ? Cars.slots(it, Math.imul(seed ^ 0x9e3779b9, 2246822519) >>> 0, col) : defSlots(it); if (col && !vn) sl[0][0] = col; return this.unit(id, sl, x, z, yaw, it); };
    // somebody (or some animal) riding in a unit: sx, sz — model voxels sideways from the middle and along, hy — where their feet would be
    const put = (u, o, sx, sz, hy) => { o.sx = sx / 4; o.sz = (sz - u.it.model.size[2] / 2) / 4; o.sy = hy / 4; u.crew.push(o); };
    const sit = (u, n, role, legs, arms) => this.sit(u, n, role, legs, arms, skin, R);
    const beast = (u, id, sx, sz, hy, col) => { const it = this.it(id); if (!it) return; const sl = defSlots(it); if (col) sl[0][0] = col; put(u, this.make(it, sl, x, LG, z, yaw), sx, sz, hy); };
    const grown = () => R.chance(.15) ? 'o' : 'a';
    const main = kind === 'scoot' ? (R.chance(.5) ? 'escooter' : 'kick_scooter') : TOWN_MAIN[kind] || kind;
    // (a car of the generator takes its colour from the palette of its kit, Cars.slots: the draw stays so the rest of the stream is the same)
    const c = unit(main, opt && opt.col || (kind === 'rider' ? R.pick(TOWN_HORSE) : main === 'cart_hay' || main === 'golf_cart' ? null : (k => CARS_N[main] ? null : k)(R.pick(kind === 'car_bus' ? TOWN_BUS : TOWN_COL.car)))); if (!c) return null;
    c.units = [c]; c.kind = kind; c.dv = R();
    // behind: tucked a little under the bumper; in front: between the shafts
    const hook = (u, front, lap) => { if (!u) return null; u.off = (front ? 1 : -1) * (c.len / 2 + u.len / 2 - lap); c.units.push(u); return u; };
    const horsebox = () => {
      const t = hook(unit('trailer_horse', R.pick(['#e9ecef', '#c9ccd2', '#f4f1ea', '#8a8f98', '#e2b84a'])), false, .5); if (!t) return;
      if (R.chance(.4)) { beast(t, 'horse', -6.5, 28, 10, R.pick(TOWN_HORSE)); beast(t, 'horse', 6.5, 28, 10, R.pick(TOWN_HORSE)); } else beast(t, 'horse', R.chance(.5) ? 5 : -5, 28, 10, R.pick(TOWN_HORSE));
    };
    // a machine of the farming year (79_farm.js): only its driver, a farmer of the land (Folk) when one is known
    if (opt && opt.farm) { const o = Farm.driver && Farm.driver(opt.farm, R); if (o) { o.inst.legs = 1; o.inst.arms = 4; this.seat(c, o, 0); c.crew.push(o); } else sit(c, 0, 'a', 1, 4); }
    else switch (kind) {
      case 'car_pickup': {
        sit(c, 0, grown(), 1, 4); if (R.chance(.5)) sit(c, 1, R.chance(.2) ? 'k' : grown(), 1, 0);
        const q = solo ? .5 + R() * .5 : R(); if (q < .35) horsebox(); else if (q < .5) hook(unit('cart_hay'), false, .5); else if (q < .8) beast(c, 'pet_dog', R.chance(.5) ? 6 : -6, c.veh.bz || 30, c.veh.bed || 11); else { const col = R.pick(TOWN_COL.car), bz = c.veh.bz || 30, by = c.veh.bed || 11; beast(c, 'bag', -5, bz, by, col); beast(c, 'bag', 5, bz - 6, by, col); }   // or the shopping in the bed
        break;
      }
      case 'car_bus': {   // a driver and 3 to 14 passengers, each in a seat of their own
        sit(c, 0, 'a', 1, 4); c.dv = R();
        const free = c.veh.seats.map((s, i) => i).slice(1);
        for (let n = 3 + Math.floor(R() * 12); n > 0 && free.length; n--) sit(c, free.splice(Math.floor(R() * free.length), 1)[0], R.chance(.6) ? 'a' : R.chance(.5) ? 'o' : 'k', 1, 0);
        break;
      }
      case 'car_fire': sit(c, 0, 'a', 1, 4); sit(c, 1, 'a', 1, 0); break;
      case 'car_crane': sit(c, 0, 'a', 1, 4); break;
      case 'car_tow': {   // a tow truck, half the time with a car on its wheel-lift (one of the street's looks, now and then lifted by its rear)
        sit(c, 0, 'a', 1, 4); const q = R(), n = Math.floor(R() * CARS_N.car), rv = R() < .2, h = (R() * 4294967296) >>> 0;
        if (!solo && q < .55) { const it = Cars.it('car', n), b = it && this.unit('car', Cars.slots(it, h), x, z, yaw, it); if (b) { b.units = [b]; b.kind = 'car'; b.seed = h; b.empty = true; Hitch.join(c, b, 'lift', rv, 1); } }
        break;
      }
      case 'car_police': case 'car_ambulance': case 'boat_police': break;   // the officers are seated by Law.make (79_law.js), the crews of the posts are residents (Folk.duty)
      case 'car_works': break;    // the builders are seated by Fix (79_fix.js)
      case 'car_taxi': sit(c, 0, grown(), 1, 4); break;
      case 'circus': sit(c, 0, 'a', 1, 4); if (!hook(unit('circus_wagon', opt && opt.wcol), false, .5)) return null; break;   // a truck of the circus towing its wagon (79_caravan.js)   // only the driver: the back seats are for the player (79_taxi.js)
      case 'post': sit(c, 0, 'a', 1, 4); break;   // the post van (79_post.js)
      case 'tractor': sit(c, 0, grown(), 1, 4); c.dv = R(); if (R.chance(.65) && !solo) hook(unit('cart_hay'), false, .5); break;   // (solo: it tows nothing, as asked: one of the stream of a road has no way to turn round with a cart at the end of it)
      case 'rider': sit(c, 0, R.chance(.25) ? 'k' : 'a', 0, 4); c.dv = R(); break;
      case 'wagon': { if (!hook(unit('horse', R.pick(TOWN_HORSE)), true, 3.5)) return null; sit(c, 0, grown(), 1, 4); if (R.chance(.4)) sit(c, 1, 'k', 1, 0); c.dv = R(); break; }
      case 'bike': sit(c, 0, R.chance(.3) ? 'k' : 'a', 2, 4); c.dv = R(); break;
      case 'moped': sit(c, 0, R.chance(.2) ? 'o' : 'a', 1, 4); if (R.chance(.3)) sit(c, 1, R.chance(.5) ? 'k' : 'a', 1, 0); c.dv = R(); break;
      case 'moto': sit(c, 0, 'a', 1, 4); if (R.chance(.3)) sit(c, 1, grown(), 1, 0); c.dv = R(); break;
      case 'scoot': sit(c, 0, R.chance(.45) ? 'k' : 'a', 0, 4); c.dv = R(); break;   // the rider stands on the deck
      case 'quad': sit(c, 0, R.chance(.2) ? 'k' : 'a', 1, 4); if (R.chance(.25)) sit(c, 1, 'k', 1, 0); c.dv = R(); break;
      case 'golf': sit(c, 0, grown(), 1, 4); if (R.chance(.6)) sit(c, 1, grown(), 1, 0); c.dv = R(); c.inst.slots[8][0] = R.pick(TOWN_COL.car); instColors(c.inst); break;
      default: {   // a car: often a passenger next to the driver and kids or grandparents in the back (a third row: a big family)
        const S = c.veh.seats.length; sit(c, 0, grown(), 1, 4);
        if (S > 1 && R.chance(.55)) sit(c, 1, R.chance(.2) ? 'o' : R.chance(.15) ? 'k' : 'a', 1, 0);
        if (S > 3 && R.chance(.45)) { const n = R.chance(.5) ? 2 : 3; sit(c, n, R.chance(.7) ? 'k' : 'o', 1, 0); if (R.chance(.5)) sit(c, 5 - n, 'k', 1, 0); }
        else if (S === 3 && R.chance(.4)) sit(c, 2, R.chance(.3) ? 'k' : 'a', 1, 0);   // a tuk-tuk: two on the bench
        if (S > 5 && R.chance(.5)) for (let n = 4; n < S; n++) if (R.chance(.6)) sit(c, n, R.chance(.7) ? 'k' : 'a', 1, 0);
        if ((kind === 'car_van' || kind === 'car_xl') && !solo && R.chance(.15)) horsebox();
        if (c.veh.bed && R.chance(.7)) { const col = R.pick(TOWN_COL.car), bz = c.veh.bz || 20, by = c.veh.bed; beast(c, 'bag', -4, bz + 4, by, col); beast(c, 'bag', 4, bz - 4, by, col); }   // goods on the bed of a cargo trike
        if (S > 3 && R.chance(.22)) { let n = S - 1; while (n > 1 && c.occ[n]) n--; const st = n > 1 ? c.veh.seats[n] : null; if (st) beast(c, 'pet_dog', st[0], st[1], c.veh.hip - 2, R.pick(LIFE_FUR)[0]); }   // the dog rides on a back seat, nose at the window
      }
    }
    // now and then a car on holiday: a caravan, a teardrop camper or a big car with a boat on its trailer, on the ball hitch (78_hitch.js),
    // its band in a colour of the street
    if (!solo && c.units.length === 1 && /^car(_xl|_van|_pickup|_mini)?$/.test(kind)) {
      const q = R(), id = q < .032 && kind !== 'car_mini' ? 'caravan' : q < .05 ? 'camper' : q < .065 && /_xl|_pickup/.test(kind) ? 'trailer_boat' : null;
      if (id) { const t = unit(id, null); if (t) { t.units = [t]; t.kind = t.id; t.seed = (seed ^ 0x51ed) >>> 0; t.empty = true; t.inst.slots[id === 'trailer_boat' ? SLIP.sl + 1 : 1][0] = R.pick(TOWN_COL.car); instColors(t.inst); Hitch.join(c, t, 'ball', false, 1); } }
    }
    // how far the chain reaches beyond the main unit, ahead and behind
    c.head = 0; c.tail = 0; for (const u of c.units) { u.car = c; c.head = Math.max(c.head, u.off + u.len / 2 - c.len / 2); c.tail = Math.max(c.tail, -u.off + u.len / 2 - c.len / 2); }
    // the driver's own pace (c.dv: 0 calm … 1 brisk): a share of the top of the class; the limit of the road caps it where it is lower (lim)
    { const K = Vcls.get(c); c.vmax = K.top * (VCLS[K.cls].p || .85) * (.88 + c.dv * .24); }
    c.v = Math.min(c.vmax, TOWN_VL) * .8; c.dist = 0; c.stopT = 0; c.honkT = 0; c.seed = seed;
    return c;
  },
  // a unit of a vehicle: a model on the road with seats, a crew and a solid shape
  unit(id, slots, x, z, yaw, it) {
    it = it || this.it(id); if (!it) return null;
    const u = this.make(it, slots || defSlots(it), x, LG, z, yaw), s = it.model.size;
    u.id = id; u.dir = Math.sin(yaw) < 0 ? -1 : 1; u.len = s[2] / 4; u.wid = s[0] / 4; u.off = 0; u.roll = 0; u.crew = []; u.occ = []; u.sto = []; u.veh = it.veh || TOWN_VEH[id] || {};   // occ, sto: who has which seat and which standing place
    if (u.veh.sway) u.bp = u.veh.hip;   // a pacing camel rolls about the line through its saddle (see Drive.stride)
    // the solid shape: the top of every 20 cm column of the model (moving parts left out), in whole cells
    u.hc = it.model.hc || (it.model.hc = Uint8Array.from(it.model.hmap, v => v ? Math.max(1, Math.round(v / 4)) : 0));
    return u;
  },
  // a person takes seat n of the unit (and frees the place they had)
  seat(u, o, n) {
    const st = u.veh.seats[n]; if (o.st != null) o.inst.legs = u.veh.st != null ? 0 : 1; this.vacate(u, o);   // off a standing place: sits down, or on a deck stands at the bar
    if (o.inst.legs === 1 && u.veh.floor != null) o.inst.legs = 6;   // a bus or a plane has a floor in sight under the seat: the feet go down to it (posed in 76_life.js)
    o.sx = st[0] / 4; o.sz = (st[1] - u.it.model.size[2] / 2) / 4; o.sy = u.veh.st != null ? u.veh.st / 4 : (u.veh.hip - o.inst.hip + ((o.inst.legs === 1 || o.inst.legs === 6) && o.inst.hip < 8 ? 2 : 0)) / 4; o.ry = 0; u.occ[n] = o; o.seat = n;
  },
  // a person takes standing place k of the unit: on the floor, facing ahead or the aisle; on the deck of a scooter behind the rider,
  // holding on to them with both hands
  stand(u, o, k) {
    const st = u.veh.stand[k], deck = u.veh.floor == null; this.vacate(u, o); o.inst.legs = 0; o.inst.arms = deck ? 4 : 0;
    o.sx = st[0] / 4; o.sz = (st[1] - u.it.model.size[2] / 2) / 4; o.sy = (deck ? u.veh.st : u.veh.floor) / 4; o.ry = st[2] * Math.PI / 2; u.sto[k] = o; o.st = k;
  },
  // The vehicle goes back to the last pose it had that was one, its springs at rest, and whoever placed it so is told once by name (the
  // error keeps the stack of the caller). Build 484: a police car with the player in it had a height that was not a number, and kept it
  // for good (its height follows itself), the camera and the ears with it: the ears threw in every frame
  sane(c) {
    const bad = POSE.filter(k => c[k] != null && c[k] - c[k] !== 0), f = (v, d) => v - v === 0 ? v : d;
    for (const k in c) if (c[k] !== c[k] && !bad.includes(k)) { bad.push(k); c[k] = 0; }   // what was already made from it: the way driven, the wheels, the place along the way
    Guard.fail('Town.place', new Error(`${c.id || c.kind} (${c.mode || '?'}): ${bad.map(k => k + ' ' + (POSE.includes(k) ? c[k] : NaN)).join(', ')} is not a number`));
    c.x = f(c.okx, f(c.x, 0)); c.y = f(c.oky, f(c.y, LG)); c.z = f(c.okz, f(c.z, 0)); c.yaw = f(c.oka, f(c.yaw, 0)); c.v = f(c.v, 0);
    c.tilt = 0; c.jy = 0; c.vy = 0; c.tw = 0; if (c.bank != null) c.bank = 0; if (c.bw != null) c.bw = 0; c.sg = null; c.air = 0;
    if (c.rl || c.tpd || c.tp) { c.rl = null; c.tpd = 0; c.tp = 0; c.tpw = 0; }   // on its wheels: a tumble carries its speeds in its own record (78_roll.js), which the look above does not open, and would make the same height from them in the next frame
  },
  // Do the pose and the speed of a vehicle hold numbers? Asked twice a frame: where its step begins (Town.update, before any driver reads
  // them: a speed that was not a number went into the place along the way, the way driven and the wheels, and place() at the end of the
  // step saw only the pose made from them, every frame anew), and where it ends (place(): what the step itself made).
  whole(c) { let s = 0; for (const k of POSE) { const v = c[k]; if (v != null) s += v; } if (s - s === 0) return true; this.sane(c); return false; },
  vacate(u, o) { if (o.seat != null && u.occ[o.seat] === o) u.occ[o.seat] = null; if (o.st != null && u.sto[o.st] === o) u.sto[o.st] = null; o.seat = o.st = null; },
  // the units follow the main one along its heading; wheels roll with the distance driven, hooves trot while moving
  // the front wheels show where the front axle goes (Kin.wheels, 73_kin.js), and the wheel in the hands of a driver of the traffic with them
  place(c, dt) {
    // A pose that is not a number goes no further than here (every vehicle passes this place every frame, and its riders, its camera and
    // its sounds take their places from it): whole(), sane()
    if (this.whole(c)) { c.okx = c.x; c.oky = c.y; c.okz = c.z; c.oka = c.yaw; }
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), wk = Kin.wheels(c, dt), hs = wk ? c.steer || 0 : Kin.geo(c).st ? Kin.hands(c) : c.steer || 0;
    for (const u of c.units) {
      u.x = c.x + fx * u.off; u.z = c.z + fz * u.off; u.y = c.y; u.yaw = c.yaw; u.tilt = c.tilt || 0; u.jy = c.jy || 0; u.inst.steer = u === c ? hs : 0; u.inst.wa = u === c ? c.wa || 0 : 0;
      if (u.veh.wr) Legs.roll(u, c.dist, c.v, dt); else if (u.veh.per) u.jy += Drive.stride(u, c.v, dt); else u.gait += ((Math.abs(c.v) > .5 ? 1 : 0) - u.gait) * Math.min(1, dt * 6);
      if (KICK_VEH[u.id]) { if (u.kq) u.kq = 0; else Kick.seen(u, c.v, dt); }   // whoever rides a kick scooter pushes it along with a foot (78_glide.js); kq: its own pedal did this step
    }
    if (c.units.length > 1) Kin.tow(c, dt);   // a trailer swings on its hitch
  },
  stepCar(c, dt, p) {
    // once: how to get a lift (the tip is remembered between sessions)
    if (!this.tip && !Walk.ride && Math.abs(c.x - p.x) < 60 && Math.abs(c.z - p.z) < 34 && p.y < LG + 12) { this.tip = 1; let seen = 0; try { seen = localStorage.getItem('hsh.tipHail'); localStorage.setItem('hsh.tipHail', '1'); } catch (e) {} if (!seen) toast(tr('🚗 Коснитесь проезжающей машины: она остановится, и можно сесть рядом с водителем или за руль', '🚗 Tap a passing vehicle: it stops, and you can sit next to the driver or take the wheel'), 5200); }
    // the street ends here (a turning circle or a ring, Terr.rdc): turn around and drive back in the other lane, the way a driver returns to the lane (Drive.pilot)
    const rc = this.w.T.rdc; if (rc && c.dir === rc.side && (c.x - rc.x) * rc.side > -10) { c.dir = -c.dir; c.mode = 'back'; c.stuck = 0; c.rev = 0; c.lost = 0; return; }
    const front = c.x + c.dir * (c.len / 2 + c.head), lane = c.z;
    // the nearest obstacle ahead: r — distance from the front bumper, b — how far before it to stop
    // out of its lane only to go round what stands in it for good, through the other lane (Town.round, 74_town_round.js)
    const lz = (c.edge ? TOWN_EDGE : TOWN_LANE)[c.dir], B = Pilot.ray(lz, c.dir); this.round(c, B, c.x * c.dir, dt);
    const sh = c.loS != null, W = sh ? this.avWay(c, B) : B;
    let gap = 1e9, why = null, gk = null, gd = 0; const rg = this.roundGap(c);
    const obst = (r, b, w, k) => { if (r > -1.5 && r - b < gap) { gap = r - b; why = w; gk = k || null; gd = r; } };
    this.avS.c = null;   // (the line of the last look is not this one's: Town.avHit walks it again)
    for (const k of this.cars) {
      if (k === c) continue;
      if (k.mode === 'lane') {
        if (k.dir === c.dir) { if (!k.edge === !c.edge || Math.abs(k.z - c.z) < (k.wid + c.wid) / 2 + .3) obst(((k.x - k.dir * (k.len / 2 + k.tail)) - front) * c.dir, 5 + Math.max(0, c.v - k.v) * .5 + c.v * .3, null, k); }
        // one of the two is out of its lane, going round something: whoever comes the other way in the same strip of the road is in the way
        // (the one that is out looks along its own line, which leaves that strip again; both reckon with the way the other still rolls)
        else if (sh) { const d = this.avHit(c, W, c.x * c.dir, k); if (d != null) obst(d, 5 + Math.max(0, k.v) * c.v / 30 + c.v * .3, null); }
        else if (k.loS != null && Math.abs(k.z - c.z) < (k.wid + c.wid) / 2 + .5) obst((k.x - front) * c.dir - k.len / 2 - k.head, 5 + Math.max(0, k.v) * c.v / 30 + c.v * .3, null);
      }   // (more room at speed, and more still when closing in; a cyclist at the edge counts too when a wide vehicle leaves no room to pass)
      // a vehicle that left its lane (the player drives it, or its driver is on the way back) and stands across this one
      else if (sh) { if (Math.abs(k.y - c.y) < 8) { const d = this.avHit(c, W, c.x * c.dir, k); if (d != null) obst(d, 4, k.mode === 'you' ? 'you' : null, k); } }   // (out of its lane: along its own line)
      else for (const u of k.units) if (Math.abs(u.y - c.y) < 8 && Math.abs(u.z - lane) < c.wid / 2 + u.wid / 2 + u.len / 2 * Math.abs(Math.cos(u.yaw)) + .5) obst((u.x - front) * c.dir - u.len / 2 * Math.abs(Math.sin(u.yaw)) - u.wid / 2 * Math.abs(Math.cos(u.yaw)), rg && this.stood(k) ? Math.max(4, rg) : 4, k.mode === 'you' ? 'you' : null, k);
    }
    // somebody coming the other way is out of its lane, round something: its whole line up to where it is back is taken (Town.avClaim)
    if (!sh) for (const k of this.cars) if (k !== c && k.loS != null && Math.cos(k.yaw - c.yaw) < 0 && Math.abs(k.y - c.y) < 8) { const C = this.avClaim(k); if (C) for (const q of C) if (Math.abs(q[1] - lane) < (k.wid + c.wid) / 2 + .5) { const r = (q[0] - front) * c.dir; if (r > -1.5) obst(r, 4 + c.v * .3, null); } }
    // people and animals on the road, or about to step onto it: everybody stops in front of them, in both lanes
    for (const n of this.road) if (Math.abs(n.y - c.y) < 6) obst((n.x - front) * c.dir, n.no ? 6 : 7, n.no ? n : null);
    // somebody waits at the kerb to cross: whoever can still stop gently lets them go first
    { let y = null; for (const x of this.cross) { const d = (x - front) * c.dir; if (d > 1.5 && (c.yx === x || d - 7 > c.v * c.v / 60 || c.v < 1)) { obst(d, Math.min(7, d), null); y = x; } } c.yx = y; }   // (once it has decided to let them go, it does)
    // the player on the road in this lane (on foot or flying low); a player who rides on a roof is not in the way
    if (!this.ride && !Walk.ride && p.z < ROAD.z1 + 2 && p.z > ROAD.z0 - 2 && Math.abs(p.z - lane) < (c.edge ? 3 : 9) && p.y < LG + 10) obst((p.x - front) * c.dir, 6, 'you');
    // the traffic light at the junction with the road to town
    const N = this._net; if (N) { const d = (N.kx - c.dir * (N.k.w + 5.5) - front) * c.dir, g = this.sigState(0); if (d > -2 && d < 90 && (g === 0 || g === 1 && d > c.v * c.v / 50)) obst(Math.max(d, 0), .3, null); }
    // something built across the lane (blocks the player put on the road): stop in front of it; a driver kept there long enough rams it (ram)
    const sf = c.x * c.dir + c.len / 2 + c.head, wd = this.wallAhead(c, dt, sh ? k => { const a = W.at(sf + k); return [a[0], a[1], 0, 1]; } : k => [front + c.dir * k, lane, 0, 1]); if (!c.ram && wd < 1e8) obst(wd, Math.max(3, rg), 'wall');
    c.gb = why === 'wall' ? { d: wd, wall: 1 } : gk ? { d: gd, k: gk } : null;   // (what holds it up: Town.round looks at it at the next step)
    let vt = gap <= 0 ? 0 : Math.min(this.lim(c, TOWN_VL * (this.w.T.hw && !c.edge ? 1.45 : 1)), Math.sqrt(2 * 30 * gap));
    if (c.ram) { Pilot.off(c); const r = this.ram(c, dt, wd, c.x + c.dir * Math.max(c.v, 0) * dt, c.z); if (r != null) { if (r) { c.x += c.dir * c.v * dt; c.dist += c.v * dt; } this.place(c, dt); return; } }
    if (this.hailed(c, dt, p)) vt = 0;
    if (rc && c.dir === rc.side) vt = Math.min(vt, 8 + Math.sqrt(60 * Math.max(0, -(c.x - rc.x) * rc.side - 10)));   // slowly into the turning circle
    // the driver keeps to the middle of the lane with the wheel and to vt with the pedals (73_pilot.js); far away the car slides along the lane
    if (c.phy && vt > 0) { const lv = Pilot.life(c, W, c.x * c.dir); if (lv < vt) { vt = lv; why = this.heldBy(c, why); } }
    if (c.pvm) vt = Math.min(vt, c.pvm);   // (round it at an easy pace)
    if (c.pyb === 1) vt = -Math.min(5, Math.max(0, this.behind(c) - 1.5) * 2);   // too close to turn out: a little back first
    if (Pilot.drive(c, W, c.x * c.dir, vt, dt, sh ? { thr: PILOT_TR.thr, ctl: Town.loCtl } : PILOT_TR) == null) {
      Pilot.speed(c, vt, dt, PILOT_TR); c.x += c.dir * c.v * dt; c.dist += c.v * dt;
      if (dt) { c.z += (lz - c.z) * Math.min(1, dt * 2); c.yaw = _turn(c.yaw, c.dir * Math.PI / 2, dt * 2); } this.place(c, dt);
    }
    this.beep(c, dt, p, c.v < .5 && (why === 'you' || why === 'wall'), why === 'wall'); this.shoo(c, dt, p, c.v < .5 && why && why.no ? why : null);
  },
  // A unit with two looks of itself (the beacons of the police, the fire engine, the works truck: swapped several times a second). Both are
  // made here and nowhere else, so that whatever changes the unit's item (Dent.bake) finds every look of it: wear()
  looks(c, sl) { c.instA = c.inst; c.instB = makeInst(c.it, 0, 0, 0, 0, sl); return c; },
  wear(u, it) { u.it = it; if (u.inst) u.inst.it = it; if (u.instA) u.instA.it = it; if (u.instB) u.instB.it = it; },
  // ---- emergency calls ----
  // Town.dispatch(call) takes over the vehicle of a call made elsewhere (Fire.callOf): { id, kind, from, to, curb: { x, z, ux, uz }, t0, tArrive, tDone, tBack }
  // in hours of the world clock. The engine leaves `from`, stands at `curb` from tArrive to tDone and drives back; calls: id → its vehicle.
  // Returns true when a vehicle of ours serves the call (the caller then draws none of its own).
  dispatch(q) {
    if (this.calls.has(q.id)) return true;
    if (q.kind !== 'fire' || !this.it('car_fire')) return false;
    const seed = (hash2(q.to.x | 0, q.to.z | 0, 71) * 4294967296) >>> 0, c = this.build('car_fire', q.from.x, q.from.z, 0, { R: RNG(seed), seed, solo: true, col: '#c8281e' }); if (!c) return false;
    const T = Life.T, sec = h => (h - T) * HOUR_S;   // the clock of the call in seconds from now
    Object.assign(c, { mode: 'call', call: q, ct: 0, cA: sec(q.tArrive), cD: sec(q.tDone) + 5, cq: 0, v: 0, edge: false, dir: 1 });
    const sl = defSlots(c.it); sl[9][0] = '#f4f6ff'; sl[4][0] = '#ffffff'; this.looks(c, sl);
    c.y = Spawn.level(c, c.x, c.z); this.stepCall(c, 0); Spawn.track(c); this.calls.set(q.id, c);   // (its way and the clock of the call are its track: 71_spawn.js)
    // the way along the roads (Navi.way, 73_navi.js): there and back, each on its own side of the road. Until it is found the engine goes
    // straight; it keeps its time of arrival, so on a longer way it drives faster (up to twice)
    Navi.way(this.w, [q.from.x, q.from.z], [q.curb.x, q.curb.z], (l, raw) => { if (this.calls.get(q.id) !== c) return; c.cwy = l; c.cwb = Navi.carWay(raw.slice().reverse()); c.cwV = clamp(l.L / Math.max(1, c.cA - c.ct), 70, 140); }, null, Vcls.lim(c));
    return true;
  },
  stepCall(c, dt, p) {
    const q = c.call, k = q.curb, D = Math.hypot(q.from.x - k.x, q.from.z - k.z), K = Vcls.get(c); c.ct += dt;
    const back = c.ct > c.cD, l = c.cwy && (back ? c.cwb : c.cwy), L = l ? l.L : D, V = Math.min(c.cwy ? c.cwV : 70, K.top);
    if (!!c.cb !== back) { c.cb = back; c.cq = 0; c.cAt = 0; c.cgo = 0; c.cl = null; }   // the way back begins
    // the way: along the roads (c.cwy there, c.cwb back: names of the call alone, c.rl is the tumble of the body, 78_roll.js); before it is found, straight across the country to the spot (or back from it)
    const W = l ? Pilot.navi(l) : back ? (c.wB || (c.wB = { L: D, at: s => [k.x + k.ux * s, k.z + k.uz * s, Math.atan2(k.ux, k.uz)] })) : (c.wG || (c.wG = { L: D, at: s => [k.x + k.ux * (D - s), k.z + k.uz * (D - s), Math.atan2(-k.ux, -k.uz)] }));
    if (c.cl !== W) { if (c.cl) c.cq = Pilot.proj(W, c.x, c.z, c.cq * L / c.cl.L, 60, 60); c.cl = W; }   // the way came while it was on its way: from the point of it nearest to the engine
    // it sets off when it is time to (it keeps the time of arrival: on a longer way faster, as fast as the engine goes) and stops at the end
    if (!back && !c.cgo && (c.cA - c.ct) * V <= L - c.cq) c.cgo = 1;
    const rest = L - c.cq, go = (back || c.cgo) && rest > .3;
    let vt = go ? Math.min(V, Pilot.bend(c, W, c.cq, 34), Math.sqrt(2 * K.brk * .5 * rest) + .5) : 0;
    if (Arm.busy(c)) vt = 0;   // the ladder still up or folding (79_arm.js)
    const ns = Pilot.drive(c, W, c.cq, vt && Pilot.clear(c, W, c.cq) ? vt : 0, dt, PILOT_GO), mv = go || Math.abs(c.v) > .3;
    if (ns != null) c.cq = ns;
    else {
      Pilot.speed(c, vt, dt, PILOT_GO); c.cq = clamp(c.cq + c.v * dt, 0, L);
      const s = c.cq, a = W.at(s); let x, z, yaw;
      if (l) { Kin.follow(c, l, s, mv ? dt : 0); x = c.x; z = c.z; yaw = c.yaw; }   // front axle on the way, the rear one trailing (73_kin.js)
      else { x = a[0]; z = a[1]; yaw = a[2]; }
      const fx = Math.sin(yaw), fz = Math.cos(yaw), hl = c.len * .35;
      const gy = (x, z) => Ground.road(x, z, c.y), gf = gy(x + fx * hl, z + fz * hl), gr = gy(x - fx * hl, z - fz * hl), y = (gf + gr) / 2,   // (on the level of its way: a deck stays a deck where its blocks are not made yet, 71_ground.js)
      e = dt ? Math.min(1, dt * 10) : 1;
      c.x = x; c.z = z; c.yaw = yaw; c.dist += c.v * dt; c.y += (y - c.y) * e; c.tilt = (c.tilt || 0) + (clamp(Math.atan2(gr - gf, hl * 2), -.45, .45) - (c.tilt || 0)) * (dt ? Math.min(1, dt * 6) : 1);
    }
    if (!back && rest < 2 && Math.abs(c.v) < .5) c.cAt = 1;   // on the spot: the crew gets out (79_fire.js)
    if (back && c.cq >= L - 1) { this.calls.delete(q.id); const i = this.cars.indexOf(c); if (i >= 0 && (!Walk.ride || Walk.ride.car !== c)) this.cars.splice(i, 1); else { c.mode = 'park'; c.ghost = false; } return; }   // home again
    // the beacons flash all the way and on the spot; the siren howls while it drives near the player
    c.inst = Math.floor(Anim.t * 5) % 2 ? c.instB : c.instA;
    if (mv && p && (c.sirT = (c.sirT || 0) - dt) <= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 700) { c.sirT = 1.3; Sfx.play('siren', c); }
    if (ns == null) this.place(c, dt);
  },
  // the player waved at this vehicle (a tap, see tap): it pulls up and waits for them, longer while they are walking up to it
  hailed(c, dt, p) {
    if (!(c.hail > 0)) return false;
    if (Walk.ride && Walk.ride.car === c) { c.hail = 0; return false; }
    const near = Math.hypot(c.x - p.x, c.z - p.z) < 26; c.hail -= dt; c.hailT += dt; if (near && c.hail < 4 && c.hailT < 40) c.hail = 4;
    return c.hail > 0;
  },
  // What holds a vehicle up is told by whoever stopped it. The driver leaves people and animals more room than the body of the vehicle
  // takes (Pilot.life: half a width and 1.3 cells; c.wq: who it waits for), and the look ahead of the step names only what stands in
  // the body's own way: an animal in the strip between the two stopped a car with no reason told. Nobody sent it off the road
  // (Town.shoo asks for the reason), the car stood for as long as the animal did (57 s with seven cars behind it at the end of a road:
  // tools/rdend.test.mjs), and a car that stood with its way free counted as one before a wall: the honk at a wall, in the end the ram
  heldBy(c, why) { return !why && c.wq && c.wq.no ? c.wq : why; },
  // waiting for the player for a while → a friendly beep (a bell, a neigh)
  beep(c, dt, p, blocked, wall) {
    if (!blocked) { c.stopT = 0; if (!c.ram) c.wallT = 0; return; }
    c.stopT += dt; c.honkT -= dt;
    if (wall) {   // a wall across the road: honking now and then, and after two to three minutes (the driver's own patience) the ram
      c.wallT = (c.wallT || 0) + dt;
      const fed = c.wallT > TOWN_RAGE[0] + hash2(c.seed | 0, 3, 77) * TOWN_RAGE[1] && !c.ram, weak = c.kind === 'bike' || c.kind === 'scoot' || c.kind === 'rider' || c.kind === 'wagon' || Vcls.get(c).m < .4;
      if (fed && weak) { c.wallT = 0; if (c.mode === 'lane') { c.dir = -c.dir; c.mode = 'back'; c.stuck = 0; c.rev = 0; c.lost = 0; } else c.gone = 1; return; }   // horses and the light ones only honk, then turn back (or leave the road once nobody looks)
      if (fed) { c.ramN = 0; this.ramFrom(c); if (Math.hypot(c.x - p.x, c.z - p.z) < 120) toast((TOWN_EMO[c.id] || '🚗') + tr(' 😡 Ну всё! Сейчас я это снесу!', ' 😡 That is it! I am going through!'), 2200); }
      if (c.stopT > 2.5 && c.honkT <= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 90) { c.honkT = 9 + hash2(c.seed | 0, c.wallT | 0, 5) * 8; Horn.toot(c, 3); if (c.wallT < 40) toast((TOWN_EMO[c.id] || '🚗') + tr(' Бип-бип! Кто загородил дорогу?', ' Beep beep! Who blocked the road?'), 1500); }
      return;
    }
    if (c.stopT > 2.5 && c.honkT <= 0 && Math.hypot(c.x - p.x, c.z - p.z) < 90) {
      c.honkT = 5;
      if (c.kind === 'rider' || c.kind === 'wagon') { Sfx.animal('horse', c); toast(tr('🐎 Тпру! Дайте проехать', '🐎 Whoa! Let us through'), 1500); }
      else if (c.edge) { Sfx.play('bell', c); toast(tr('🚲 Дзынь-дзынь! Дайте проехать', '🚲 Ring ring! Let me through'), 1500); }
      else { Horn.toot(c); toast((TOWN_EMO[c.id] || '🚗') + tr(' Бип-бип! Дайте проехать', ' Beep beep! Let me through'), 1500); }
    }
  },
  // an animal stands in the way: the driver waits a little, then sounds the horn and the animal trots off the road
  shoo(c, dt, p, a) {
    if (!a) { c.shooT = 0; return; }
    if ((c.shooT = (c.shooT || 0) + dt) < 1.6) return; c.shooT = 0;
    // off the way where the animal stands (square to it there, to the side it is on), not square to the vehicle: in a loop or a bend the
    // side of the vehicle points across the way further on, and the animal ran back onto it (a bus waited minutes at a ferry turning place)
    const u = c.units[0], P = c.route && c.route.path, W = P && Pilot.arr(P), q = W && W.at(Pilot.proj(W, a.x, a.z, c.route.s + 10, 10, 70));
    if (q) Fauna.shoo(a, q[0], q[1], q[2]); else Fauna.shoo(a, u.x, u.z, u.yaw);
    if (c.kind === 'rider' || c.kind === 'wagon') Sfx.animal('horse', c); else Horn.toot(c);
  },
  // ---- everybody who has a body, for Nav.crowd: walkers give way to each other, to those who stand or sit, to the player and to vehicles ----
  gather(p) {
    const road = this.road; road.length = 0;
    const walk = (a, dx, dz) => { const x = a.x + dx, z = a.z + dz, L = Life.lotAt(x, z); if (L ? L.ok[Life.cell(L, x, z)] : Nav.free(x, z, a.y, Nav.MAN)) { a.x = x; a.z = z; } };
    const trot = (a, dx, dz) => { if (Nav.free(a.x + dx, a.z + dz, a.y, Nav.DOG)) { a.x += dx; a.z += dz; } };
    const hop = (a, dx, dz) => { if (Nav.foot(a, a.x + dx, a.z + dz) !== null) { a.x += dx; a.z += dz; } };
    const onRoad = q => { const z = q.z + (q.vz || 0) * .7; if (q.z < ROAD.z1 + 1 && q.z > ROAD.z0 - 1 || z < ROAD.z1 && z > ROAD.z0) road.push(q); };
    // and whoever stands on their feet is kept out of the walls at the end of the frame (Nav.keep): not those who sit, lie, use a thing
    // or ride, nor those another device moves
    for (const a of this.ppl) { const s = a.steps[0]; Nav.add(a, 1.1, !(s && s.on && (s.t === 'go' || s.t === 'roam') && a.gait > .3), walk); onRoad(a); if (!a.hide && !a.seat && (!s || s.t !== 'do' && s.t !== 'hide') && !a.inst.legs && !Net.puppet(a)) Nav.mind(a, Nav.MAN, 0); }
    for (const d of Life.dogs) { Nav.add(d, .8, d.gait < .3, trot); onRoad(d); if (!d.hide) Nav.mind(d, Nav.DOG, 0); }
    for (const c of Folk.list) if (c.ag) { Nav.add(c, 1.1, !c.mob, Folk.aside); if (c.inst.legs !== 1 && !c.on && !c.hide) Nav.mind(c, Nav.MAN, 1); } else if (c.dog) { Nav.add(c, .8, true, null); Nav.mind(c, Nav.DOG, 1); }
    for (const c of Fauna.list) if (!c.in && !c.surfer && (c.mv === 'walk' || c.mv === 'hop')) { Nav.add(c, c.cr, !c.go || c.frozen, hop); onRoad(c); if (!c.frozen && !Net.led(c)) Nav.mind(c, c.no, 0); }
    Law.gather();   // the police officers on foot (79_law.js)
    if (!Walk.ride && !p.fly) Nav.add(p, 1.1, true, null);
    for (const b of Net.walkers()) { Nav.add(b, 1.1, true, null); onRoad(b); }   // the other players: everybody walks around them, the traffic waits for them (81_net.js)
    // vehicles: a row of discs along each unit
    for (const k of this.cars) if (k.mode !== 'call' && k.mode !== 'ferry' && k.kind !== 'dragon' && k.kind !== 'boat' && Math.hypot(k.x - p.x, k.z - p.z) < Sim.R + 60) for (const u of k.units) {
      const n = Math.max(1, Math.round(u.len / u.wid)), fx = Math.sin(u.yaw), fz = Math.cos(u.yaw);
      for (let j = 0; j < n; j++) { const o = (j + .5) / n * u.len - u.len / 2, e = u.nb || (u.nb = []), b = e[j] || (e[j] = {}); b.x = u.x + fx * o; b.z = u.z + fz * o; b.y = u.y; Nav.add(b, u.wid * .62 + .3, true, null); Nav.bodies[Nav.bn - 1].car = 1; }
    }
  },
  // ---- car parks ----
  // The places of a car park that the traffic does not drive to (all but the ones beside the avenue) are filled as the car park comes into view: how full
  // follows from the hour and from whose car park it is, which cars from the place and the day, the same on every device. Their owners are in the shop or at work.
  still(seed, x, z, y, yaw, kerb) {   // kerb: parked at a kerb, nose with the traffic
    if (this.cars.some(k => k.seed === seed)) return null;
    const R = RNG(seed), c = this.build(carPick(R), x, z, yaw + (R.chance(.2) && !kerb ? Math.PI : 0), { R, seed, solo: true }); if (!c) return null;
    c.edge = false; c.mode = 'park'; c.dir = 1; c.v = 0; c.empty = true; c.still = 1; return Spawn.place(c, 'skip', y);   // a place that is taken (a block, another car, somebody standing there) stays empty
  },
  // a stall a visitor from the road is driving to (roadIn): nobody else is put there meanwhile
  held(q) { return !!(q && q.vc && this.cars.includes(q.vc)); },
  lots(p) {
    const w = this.w, h = Life.h, D = Folk.dayN(), day = h > 7.5 && h < 20.5, hb = D * 8 + (h / 4 | 0); let n = 0; for (const c of this.cars) if (c.still) n++;
    const s = Settle.at(w.T, p.x, p.z);
    const P = s && Math.hypot(p.x - s.x, p.z - s.z) < s.R + Sim.r(260) ? Settle.soon(w, s) : null, nr = Sim.r(300), cap = Sim.E ? 60 : 18, urb = P && P.zones && lifeOn(w.opt, 'people');   // a planned town: the residents park their own cars, strangers get the few stalls left to them (q.vis, 77_folk_cars.js)
    if (P && !(urb && !P.own)) for (const lot of P.parking) {
      if (lot.ave) continue; const near = Math.hypot(lot.x - p.x, lot.z - p.z) < nr;
      if (near && !lot.seen) { const fill = urb ? (day ? .8 : .3) : lot.shop ? (day ? .7 : .12) : day ? .6 : .4, yaw = [0, -Math.PI / 2, Math.PI, Math.PI / 2][lot.dir & 3]; for (const q of lot.stalls) if (n < cap && !(urb && !q.vis) && !this.held(q) && hash2(q.x, q.z, 911 + hb) < fill && this.still((hash2(q.x, q.z, 77 + D) * 4294967296) >>> 0, q.x + .5, q.z + .5, s.y, yaw)) n++; }
      lot.seen = near;
    }
    if (P && P.garages) Garage.cars(P, s, p, h, D, hb);   // the decks of the multistorey car parks (37_garage.js)
    // the bays along the kerbs of the streets with a parking strip fuller at night, when people are home
    // (since build 443 most of them belong to the residents of a planned town, whose cars stand there by their own plans: only the rest is strangers')
    if (P && P.kerb) { const ks = P._ks || (P._ks = new Uint8Array(P.kerb.length)), kn = Sim.r(240), kc = cap + (Sim.E ? 40 : 14); P.kerb.forEach((b, i) => { if (b.st && !b.st.vis && urb && P.own) return; if (this.held(b.st)) return; const near = Math.abs(b.x - p.x) < kn && Math.abs(b.z - p.z) < kn && Math.hypot(b.x - p.x, b.z - p.z) < kn; if (near && !ks[i] && n < kc && hash2(Math.round(b.x), Math.round(b.z), 913 + hb) < (day ? .42 : .62) && this.still((hash2(Math.round(b.x), Math.round(b.z), 79 + D) * 4294967296) >>> 0, b.x, b.z, s.y, b.yaw, 1)) n++; ks[i] = near ? 1 : 0; }); }
    // the shops of the home street
    if (Math.abs(p.z) < Sim.r(330)) for (let i = Math.floor((p.x - nr) / SLOT); i <= Math.floor((p.x + nr) / SLOT); i++) {
      const L = this.shopLot(i); if (!L) continue; const sl = L[0].sl, near = Math.abs(sl.x0 + 60 - p.x) < nr - 10;
      if (near && !sl.lotSeen) for (const sp of L) if (n < cap && hash2(i, sp.j, 40 + hb) < (day ? .34 : .12) && this.free(sp) && this.still((hash2(i * 8 + sp.j, 5, 500 + D) * 4294967296) >>> 0, sp.x, sp.z, LG, 0)) n++;
      sl.lotSeen = near;
    }
  },
  // the car park of a shop on the home street: three places on each side of the entrance (46_shop.js); null — the shop has none
  shopLot(i) {
    const w = this.w; if (!w.opt || w.T.noRoad || !w.T.built(i)) return null; const sl = w.slot(i); if (!sl.shop) return null;
    return sl.lot || (sl.lot = [14, 26, 38, 82, 94, 106].map((x, j) => ({ x: sl.x0 + x + .5, z: 14.5, i, j, sl, car: null, path: null })));
  },
  free(sp) { if (sp.car && this.cars.indexOf(sp.car) >= 0) return false; for (const k of this.cars) for (const u of k.units) if (Math.abs(u.x - sp.x) < 9 && Math.abs(u.z - sp.z) < 16) return false; return true; },
  // now and then a car of the street turns into the car park of a shop: its people go in, come back with a bag, and the car backs out into its lane and drives on.
  // Whether it does follows from its seed, so every device sees the same cars turn in
  shopCars() {
    for (const c of this.cars) {
      if (c.mode !== 'lane' || c.dir !== 1 || c.edge || c.units.length > 1 || c.kind === 'car_bus' || c.kind.slice(0, 3) !== 'car' || c.hail > 0 || c.own || Walk.ride && Walk.ride.car === c) continue;
      const i = Math.floor((c.x + 100) / SLOT); if (c.shopI === i) continue; const L = this.shopLot(i); if (!L || L[5].x - c.x < 50 || L[0].x - c.x > 110) continue;
      c.shopI = i; if (hash2(c.seed & 65535, i, 71) > (Walk.night ? .08 : .25)) continue;
      for (let k = 0, j0 = (c.seed >>> 3) % 6; k < 6; k++) { const sp = L[(j0 + k) % 6]; if (sp.x - c.x > 50 && this.free(sp)) { this.shopTrip(c, sp, null); break; } }
    }
  },
  // c leaves its lane for the place sp; s0 — where on that way it is (null: where it drives now)
  shopTrip(c, sp, s0) {
    const lz = TOWN_LANE[1], xa = sp.x - 260, P = sp.path || (sp.path = this.pathOf([xa, lz, sp.x - 27, lz, sp.x, lz, sp.x, sp.z + 9.5, sp.x, lz, sp.x - 27, lz, sp.x, lz, sp.x + 160, lz], [3, 5]));
    const R = RNG((c.seed ^ 0x51ed) >>> 0), t = 30 + R() * 90, s = s0 == null ? clamp(c.x - xa, 0, P.st - 8) : clamp(s0, 0, P.n - 40), at = Math.abs(s - P.st) < 2, sl = sp.sl;
    c.mode = 'route'; c.dir = 1; c.shopI = sp.i; sp.car = s < P.st + 2 ? c : null;
    c.route = { path: P, s, stops: [{ s: P.st, t, park: sp }, { s: P.rv[1], t: .7, pause: 1 }].filter(q => q.s > s - 2), i: 0, wait: at ? R() * t * .6 : 0, at: at ? 1 : 0, trip: sp, shop: 1 };
    if (at) { c.v = 0; c.empty = true; }
    // the way of its people to the door of the shop and back
    const dx = sl.x0 + 60, pts = [[sp.x + 5.6, sp.z], [sp.x + 5.6, 27.5], [dx, 27.5], [dx, 30.5]], L = [0]; let len = 0; for (let k = 1; k < pts.length; k++) L.push(len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    c.goal = { pts, L, len, sh: sl, bag: SHOPS[sl.shop].acc };
    this.placeRoute(c, 0); return c;
  },
  // the fields of a row that say where a vehicle's trip goes: a parking place of the avenue (1 + its index) or a place at a shop of the home street (3000 + …);
  // −1 a car of the stream of a road on its lane, −2 − k one that has come into the town at the end of its road, on its way to stall k (rdTraffic, roadIn),
  // −2e6 − n one that drives on along the streets there with no stall, leg n (roam), −1e6 one that turned back at the end of its road (rdTurn)
  rtOf(c) { const r = c.route; return c.rj != null && r ? (r.visit ? -2 - (r.vi | 0) : r.rm != null ? -2e6 - r.rm : r.back ? -1e6 : -1) : !r || !r.trip ? 0 : r.shop ? 3000 + (r.trip.i + 400) * 8 + r.trip.j : this._net.a.spots.indexOf(r.trip) + 1; },
  // ---- the road to town: routes ----
  // The home street, the road to town (Terr.mkLink), the avenue and the roundabout around the central square (Settle.plan) make one
  // long path: along the street towards the junction, down to town, around the square, back and on along the street past the house.
  // A path is a list of points one cell apart with a speed limit at each. Buses follow it and stop at the bus stops (pulling into a
  // bay by the kerb); cars on a trip follow the same path with a detour into one parking place at the kerb of the avenue.
  // Whoever is on a path keeps a distance to everything ahead of it and waits at the traffic light of the junction.
  net() {
    if (this._net !== undefined) return this._net;
    const w = this.w, T = w.T; T.at(0, 0); const k = T.link; if (!k) return this._net = null;
    const Pl = Settle.soon(w, k.s); if (!Pl) return null;   // (the plan of the town is under way: no net this frame, asked again the next)
    this._net = null; const a = Pl.ave; if (!a) return null;
    const N = { k, a, kx: k.x, sg: k.sg, hs: k.hs, term: T.rdc && T.rdc.term ? T.rdc : null, zo: TOWN_LANE[-k.sg], zi: TOWN_LANE[k.sg], far: Math.abs(T.lx / 2 - k.x) + 1200, cz: k.s.z, y: k.s.y, busT: [-1e9, -1e9], col: TOWN_BUS[((k.s.seed | 0) >>> 3) % TOWN_BUS.length] };
    const bays = a.stops.map(z => [z, a.bay, 32, 30]), P = N.bus = this.path(N, bays, bays), st = (s, name) => ({ s, name, t: 5, bus: 1 });
    const zs = a.stops.slice().sort((p, q) => q - p), nm = i => zs.length > 1 && i === 0 ? 'gate' : 'centre';
    N.busStops = [st(this.pathAt(P, k.hs, 0, 0), 'home'), ...zs.map((z, i) => st(this.pathAt(P, z, 1, 0), nm(i))), ...zs.map((z, i) => st(this.pathAt(P, z, 1, 1), nm(i))).reverse(), st(this.pathAt(P, k.hs, 0, 1), 'home')];
    return this._net = N;
  },
  // bi, bo — detours to the kerb on the way to town and back: [z, how far from the middle of the avenue, half of the straight part, the length of the way in and out]
  // A fifth value marks a place of a car park beside the avenue: the car turns out of its lane nose first into the place, and leaves it backwards along the
  // same bend into the lane (P.st — where it stands, P.rv — the part of the path that is driven backwards)
  path(N, bi, bo) {
    const { kx, sg, zo, zi, a } = N, V = [], L = a.lane, add = (x, z) => V.push(x, z), marks = [];
    const stall = (sd, z, dx, tr, up) => { const lx = kx + sd * L; add(lx, z + up * (tr + 11)); add(lx, z); marks.push(V.length >> 1); add(kx + sd * (dx + 9.5), z); add(lx, z); marks.push(V.length >> 1); add(lx, z + up * (tr + 11)); add(lx, z); };
    const arc = (px, pz, ax, az, bx, bz, r) => { for (let i = 0; i <= 8; i++) { const t = i / 8 * Math.PI / 2, sn = Math.sin(t) * r, cs = Math.cos(t) * r; add(px - ax * r + bx * r + ax * sn - bx * cs, pz - az * r + bz * r + az * sn - bz * cs); } };
    // The street ends in a turning place on the home side (Terr.rdc.term, the quay of a ferry): the path is a closed loop. It starts on the street
    // right behind the turning place, and comes back into it at the end: a wide circle and an S-bend into the lane back (tl — those points).
    const rc = N.term, tl = [], bx = rc ? rc.bx || 42 : 0;
    if (rc && rc.D) {
      // since QUAY_GW (Terr.rdc.L, .D): the loop of radius L and the bend of the same radius back into the lane, both as wide as the longest bus turns.
      // Drawn for sg > 0 (coming along zi towards the water, which lies on +x): the top of the circle, clockwise round to where the bend round D
      // takes over, the bend up to the lane zo; for sg < 0 the same picture mirrored and driven the other way round
      const L = rc.L, D = rc.D, zl = (zi - zo) * sg / (2 * L), T = 1.5 * Math.PI - Math.asin(zl), f0 = Math.asin(zl), dD = (D[0] - rc.x) * sg, Q = [[-(bx + 12), zi * (sg > 0) + zo * (sg < 0)]];
      for (let i = 0; i <= 24; i++) { const t = T * i / 24; Q.push([L * Math.sin(t), rc.z + L * Math.cos(t)]); }
      for (let i = 1; i <= 8; i++) { const f = f0 + (Math.PI / 2 - f0) * i / 8; Q.push([dD + L * Math.cos(f), D[1] + L * Math.sin(f)]); }
      Q.push([-(bx + 16), zo * (sg > 0) + zi * (sg < 0)]);
      if (sg < 0) Q.reverse();
      for (const [x, z] of Q) tl.push(rc.x + sg * x, z);
    } else if (rc) {
      const cx = rc.x, cz = rc.z, circ = (a, b) => { for (let i = 0; i <= 12; i++) { const t = a + (b - a) * i / 12; tl.push(cx + 28 * Math.sin(t), cz + 28 * Math.cos(t)); } };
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
    if (rc) { let bd = 1e9; for (let i = n - 110; i < n - 40; i++) { const d = Math.hypot(px[i] - px[0], pz[i] - pz[0]); if (d < bd) { bd = d; P.loop = i; } } }   // here the loop is back at its start
    // the stop lines of the traffic light: on the street before the junction and at the end of the road from town
    for (let i = 0; i < mid; i++) if ((px[i] - kx) * sg <= N.k.w + 5.5) { P.lights.push({ s: i, g: 0 }); break; }
    for (let i = mid; i < n; i++) if (pz[i] >= ROAD.side0 - 22.5) { P.lights.push({ s: i, g: 1 }); break; }
    return P;
  },
  // a path from its corner points V = [x, z, …]: a point per cell, corners rounded by smoothing, then exactly one cell apart again, with the speed limits.
  // marks — the numbers of the two corners where a car turns round: the end of a parking place and the end of the way back out of it
  // (raw: from this point of V on the way is taken as it is, not smoothed: a lane of a town, Urban.lane, rounds its own corners)
  pathOf(V, marks, raw, r0) {   // (raw, r0: only the stretch from point r0 of V (the start) to point raw is rounded: a join of two ways that are round already)
    const X = [], Z = [], dv = [];
    for (let i = 0; i + 3 < V.length; i += 2) { dv[i >> 1] = X.length; const n = Math.max(1, Math.round(Math.hypot(V[i + 2] - V[i], V[i + 3] - V[i + 1]))); for (let j = 0; j < n; j++) { X.push(lerp(V[i], V[i + 2], j / n)); Z.push(lerp(V[i + 1], V[i + 3], j / n)); } }
    X.push(V[V.length - 2]); Z.push(V[V.length - 1]);
    const se = raw != null ? Math.min(X.length - 5, dv[raw] + 1) : X.length - 5; const s0 = Math.max(5, r0 != null ? dv[r0] : 0); for (let it = 0; it < 3; it++) for (const A of [X, Z]) { const B = A.slice(); for (let i = s0; i < se; i++) { let q = 0; for (let j = -5; j <= 5; j++) q += B[i + j]; A[i] = q / 11; } }
    const px = [X[0]], pz = [Z[0]], ov = (marks || []).map(j => dv[j]), mo = []; let need = 1;
    for (let i = 1; i < X.length; i++) { for (let j = 0; j < ov.length; j++) if (ov[j] === i) mo[j] = px.length; let ax = X[i - 1], az = Z[i - 1], d = Math.hypot(X[i] - ax, Z[i] - az); while (d >= need) { const t = need / d; ax += (X[i] - ax) * t; az += (Z[i] - az) * t; px.push(ax); pz.push(az); d -= need; need = 1; } need -= d; }
    // the speed limit: slower in the bends, and early enough to brake for them
    const n = px.length, vm = new Float32Array(n).fill(60);
    for (let i = 4; i < n - 4; i++) { const k = Math.abs(_wrap(Math.atan2(px[i + 4] - px[i], pz[i + 4] - pz[i]) - Math.atan2(px[i] - px[i - 4], pz[i] - pz[i - 4]))) / 4; vm[i] = clamp(Math.sqrt(20 / Math.max(k, 1e-4)), 8, 60); }
    if (mo.length === 2) for (let i = Math.max(0, mo[0] - 30); i < Math.min(n, mo[1] + 8); i++) vm[i] = Math.min(vm[i], i < mo[0] ? 12 : 9);
    for (let i = n - 2; i >= 0; i--) vm[i] = Math.min(vm[i], Math.sqrt(vm[i + 1] * vm[i + 1] + 24));
    return { x: Float32Array.from(px), z: Float32Array.from(pz), n, vm, mid: 0, lights: [], loop: 0, st: mo.length === 2 ? mo[0] : 0, rv: mo.length === 2 ? mo : null };
  },
  // the point of a path nearest to x on the street (ax = 0) or to z on the road to town and the avenue (ax = 1); leg 0 — to town, 1 — back
  pathAt(P, v, ax, leg) {
    let b = 0, bd = 1e9;
    for (let i = leg ? P.mid : 0, e = leg ? P.n : P.mid; i < e; i++) { if (ax ? P.z[i] > ROAD.side0 : P.z[i] < ROAD.z0) continue; const d = Math.abs((ax ? P.z[i] : P.x[i]) - v); if (d < bd) { bd = d; b = i; } }
    return b;
  },
  // the path of a trip to one parking place (kept with the place)
  tripPath(sp) {
    if (!sp.path) { const N = this._net, b = [sp.lot ? [sp.z, sp.dx, 0, 16, 1] : [sp.z, N.a.w - 4.5, 9, 16]]; sp.path = this.path(N, sp.sd > 0 ? b : [], sp.sd > 0 ? [] : b); sp.s = sp.path.st || this.pathAt(sp.path, sp.z, 1, sp.sd > 0 ? 0 : 1); }
    return sp.path;
  },
  // the traffic light: 0 — red, 1 — yellow, 2 — green; group 0 — the street, 1 — the road from town
  sigState(g) { const t = this.sigT % 32; return g === 0 ? (t < 17 ? 2 : t < 19.5 ? 1 : 0) : t >= 21 && t < 28 ? 2 : t >= 28 && t < 30.5 ? 1 : 0; },
  lights() {
    const N = this._net; if (!N) return null; if (N.lamps) return N.lamps;
    const it = this.it('traffic_light'); if (!it) return null;
    const cols = [['#ff3b30', '#4a1512'], ['#ffc400', '#4a3c10'], ['#35d04a', '#12401c']];
    const mk = (x, z, yaw, g) => ({ g, st: [0, 1, 2].map(q => { const sl = defSlots(it); for (let i = 0; i < 3; i++) sl[i][0] = cols[i][i === q ? 0 : 1]; return this.make(it, sl, x, LG, z, yaw); }) });
    const o = N.k.w + 2.5; return N.lamps = [mk(N.kx - o, -3.5, -Math.PI / 2, 0), mk(N.kx + o, ROAD.side0 + 2.5, Math.PI / 2, 0), mk(N.kx - o, ROAD.fw, Math.PI, 1)];
  },
  // where the wheels stand at (x, z): the real ground where the world is built, otherwise what the generator will make there
  hAt(x, z, P, y) {
    // a path of the road network: the level of that very road (its deck, its bore: Ground.way), the blocks where they are made. A way of a
    // town's streets that takes over from a road (P.via) begins on that road's last cells: where the road comes in over a bridge they are on
    // its deck, which was somebody else's bridge to the way and its height the ground under it (a car that had just turned onto the streets
    // took the abutment for a wall and stood before it for a minute, a row behind it)
    if (P && P.rd) return Ground.road(x, z, y, 0, { r: P.rd.town ? P.via : P.rd });
    const N = this._net, a = z > ROAD.side0 - .5 ? LG : z > N.k.z1 ? Math.floor(this.w.T.linkH(z)) : N.y;
    if (this.loaded(x, z)) { const g = Ground.at(x, z, a); if (g != null) return g; }
    return a;
  },
  // the indices at which a path comes into the circle of radius r around the player
  entries(P, p, r) { const out = []; let was = true; for (let i = 0; i < P.n; i += 6) { const inn = Math.hypot(P.x[i] - p.x, P.z[i] - p.z) < r; if (inn && !was) out.push(i); was = inn; } return out; },
  addRoute(kind, P, s, stops, opt) {
    const x = P.x[s | 0], z = P.z[s | 0];
    if (!opt.seed) for (const k of this.cars) for (const u of k.units) if (Math.hypot(u.x - x, u.z - z) < 45) return null;
    const c = this.build(kind, x, z, 0, opt); if (!c) return null;
    c.edge = false; c.mode = 'route'; c.dir = 1; c.route = { path: P, s, stops, i: 0, wait: 0, at: 0 }; c.v = Math.min(this.lim(c, P.vl || TOWN_VL), P.vm[s | 0]) * .9;
    return Spawn.way(c, opt.seed ? 'fit' : 'skip', { y: P.rd ? null : this.hAt(x, z, P), r: P.rd && P.rd.town ? P.via : P.rd, put: () => this.placeRoute(c, 0) });   // on the level of its own road: a deck, a bore (71_spawn.js)
  },
  // a car on a trip to the parking place sp: e — where on the path it appears (null: it is found parked there already)
  trip(sp, e, r) {
    const R = this.R, P = this.tripPath(sp), back = e != null && e > sp.s;   // back: already on the way home
    const c = this.addRoute(r ? r.kind : carPick(R), P, e == null ? sp.s : e, back ? (P.rv && e < P.rv[1] ? [{ s: P.rv[1], t: .7, pause: 1 }] : []) : [{ s: sp.s, t: (sp.lot ? 40 : 25) + R() * (sp.lot ? 110 : 70), park: sp }].concat(P.rv ? [{ s: P.rv[1], t: .7, pause: 1 }] : []), { solo: true, seed: r ? r.seed : null }); if (!c) return null;
    c.route.trip = sp; if (!back) sp.car = c;
    if (e == null) { c.v = 0; c.route.at = 1; c.route.wait = R() * 20; c.empty = true; }
    return c;
  },
  // a bus or a car on a trip from the last session (a row of the 'cars' kind): back on its path where it was
  reroute(r) {
    if (r.rt >= 3000) {   // it was on its way to a shop of the home street, standing there, or on its way out
      const q = r.rt - 3000, L = this.shopLot((q >> 3) - 400), sp = L && L[q & 7]; if (!sp || sp.car && this.cars.indexOf(sp.car) >= 0) return null;
      const c = this.spawnCar(Walk.p, { seed: r.seed, kind: r.kind, x: sp.x - 60, z: TOWN_LANE[1], y: LG, yaw: Math.PI / 2, v: 0, mode: 0 }); if (!c || c.units.length > 1) return c || null;
      return this.shopTrip(c, sp, r.rs - 1);
    }
    const N = this.net(); if (!N) return null; const sp = r.rt ? N.a.spots[r.rt - 1] : null; if (r.rt && !sp) return null;
    const P = sp ? this.tripPath(sp) : N.bus, s = clamp(r.rs - 1, 0, P.n - 40); if (sp && sp.car && s < sp.s + 2) return null;   // its parking place is taken
    const c = sp ? this.trip(sp, Math.abs(s - sp.s) < 2 ? null : s, r) : this.addRoute('car_bus', P, s, N.busStops, { col: N.col, seed: r.seed }); if (!c) return null;
    if (TOWN_MODES[r.mode] !== 'route') { for (const u of c.units) { u.x = r.x; u.z = r.z; u.y = r.y; u.yaw = r.yaw; } c.v = 0; c.empty = false; c.mode = 'back'; this.place(c, 1); }   // the player had taken it for a drive
    return c;
  },
  // is it the turn of a bus? Enough cars have come into view since the last bus, and no bus is on its way into view yet
  busDue() { return this.met >= this.busAt && !this.cars.some(k => k.kind === 'car_bus' && !k.met); },
  // count the vehicles that come into view: each once, when it first drives within BUS_SEE of the player; a bus seen starts the next count
  meet(p) {
    for (const c of this.cars) if (!c.met && c.v > 1 && Math.abs(c.x - p.x) < BUS_SEE && Math.abs(c.z - p.z) < BUS_SEE && Math.hypot(c.x - p.x, c.z - p.z) < BUS_SEE) {
      c.met = 1; const k = c.kind;
      if (k === 'car_bus') this.busAt = this.met + BUS_EVERY; else if (CARS_N[k]) this.met++;
    }
  },
  // how fast a driver goes under a speed limit: about the limit (a brisk one a little over it, a calm one under), never above their own pace
  lim(c, vl) { return Math.min(c.vmax, vl * (.92 + (c.dv || .5) * .16)); },
  // how far ahead (cells from the front) the way is blocked by blocks: pt(k) → [x, z, sx, sz, y], the middle of the way k cells ahead and the
  // sideways direction there, and the height of the way there (none: the vehicle's own). Looked up a few times a second near the player and
  // carried forward by the distance driven in between
  wallAhead(c, dt, pt) {
    if ((c.wdT = (c.wdT || 0) - dt) > 0) return c.wd - (c.dist - c.wdS);
    c.wdT = .25; c.wdS = c.dist; c.wd = 1e9;
    const p = Walk.p, w = this.w; if (!w.inf || Math.abs(c.x - p.x) > 260 || Math.abs(c.z - p.z) > 260) return 1e9;   // (cyclists at the edge too: the physics would run them into it, 73_pilot.js)
    // (only where the blocks are made: a look ahead never makes land on this thread; past the land around the player nothing is known)
    // (each k from the height of the way there, when pt gives it: a long vehicle on a climbing deck, its middle 20 cells behind its front,
    // took the road ahead of it for a wall and stood, the traffic queued behind it: seed 20261129, the viaduct into Königsstadt; a way that
    // gives no height: over the ground under the middle of the way as it goes, from that under the front, Pilot.foot: a flight of steps or
    // a slope is no wall)
    let y = null; const hw = c.wid / 2 - .5;
    for (let k = 0; k < 64; k++) { const [x, z, sx, sz, yw] = pt(k), X0 = Math.floor(x), Z0 = Math.floor(z);
      if (yw != null) y = Math.round(yw);
      else if (w.cols.has(ckey(X0 >> 4, Z0 >> 4))) { const y1 = y == null ? Pilot.foot(c, x, z, 1) : y; const t = Ground.cell(w, X0, Z0, y1 + DRIVE_STEP, y1 - 7); y = t >= 0 ? t : y1; }
      if (y == null) continue;
      for (const b of [-hw, 0, hw]) { const X = Math.floor(x + sx * b), Z = Math.floor(z + sz * b); if (!w.cols.has(ckey(X >> 4, Z >> 4))) continue; if (!Ground.clear(w, X, Z, y + DRIVE_STEP, y + 7)) return (c.wd = k); } }
    return 1e9;
  },
  // an angry driver: back up for a run, then drive at the wall as hard as the vehicle can, through the same blow as the player's (Crash.hit,
  // ½·m·v² of the class: a bus goes through what a small car only dents), and again after each dent; done when the way is clear.
  // nx, nz: where the front unit would be this frame. Returns null when not ramming, true to move on, false to stand
  ram(c, dt, wd, nx, nz) {
    const K = Vcls.get(c);
    if (c.ram === 1) {   // backing up for a run, as far as the queue behind lets it
      c.v = Math.max(c.v - K.brk * dt, -10);
      if (c.ramD - c.dist > c.ramB) { c.ram = 2; c.v = 0; c.ramW = c.dist + (wd < 1e8 ? wd : c.ramB); }
      return true;
    }
    if (wd > 60 && c.dist > c.ramW + 2) { c.ram = 0; c.wallT = 0; return null; }   // through: carry on
    c.v = Math.min(K.top, c.v + K.acc * dt);
    if (!Crash.scan(c, nx, nz, c.yaw)) return true;
    const h = Crash.hit(c, nx, nz, c.yaw); c.ramN++;
    if (h === 1) return true;
    c.v = 0; if (c.ramN > 12) { c.ram = 0; c.wallT = -60; } else this.ramFrom(c); return false;   // a dent or nothing: back for another run (after a dozen it gives up for a while)
  },
  ramFrom(c) { const K = Vcls.get(c); c.ram = 1; c.ramD = c.dist; c.ramB = clamp(this.behind(c) - 2, 2, 26 + K.top * .3); },
  // the free way behind a vehicle in its lane or on its path, up to the next vehicle there
  behind(c) {
    let r = 1e9; const R = c.route;
    for (const k of this.cars) {
      if (k === c) continue;
      const d = R ? k.route && k.route.path === R.path ? R.s - k.route.s : -1 : k.mode === 'lane' && k.dir === c.dir && !k.edge === !c.edge ? (c.x - k.x) * c.dir : -1;
      if (d > 0) r = Math.min(r, d - (c.len + k.len) / 2 - c.tail - k.head);
    }
    return r;
  },
  spawnRoute(p) {
    const N = this._net, R = this.R, night = Walk.night, a = N.a;
    // the cars parked along the avenue are there as it comes into view
    for (const sp of a.spots) {
      if (sp.car && this.cars.indexOf(sp.car) < 0) sp.car = null;
      const near = Math.hypot(sp.x - p.x, sp.z - p.z) < Sim.r(400);
      if (near && !sp.seen && !sp.car && R.chance(night ? .25 : .5)) this.trip(sp, null);
      sp.seen = near;
    }
    // buses: the next one comes into view about a minute after the previous one, in each direction
    for (const e of this.entries(N.bus, p, Sim.r(420))) {
      const leg = e < N.bus.mid ? 0 : 1; if (this.sigT - N.busT[leg] < (night ? 110 : 55) || !this.busDue()) continue;
      if (this.cars.some(k => k.route && k.route.path === N.bus && Math.abs(k.route.s - e) < 500)) continue;
      if (this.addRoute('car_bus', N.bus, e, N.busStops, { col: N.col })) N.busT[leg] = this.sigT;
    }
    // cars on a trip to town: on the way there (to a free parking place) or on the way back home
    if (a.spots.length && R.chance(.6) && this.cars.filter(k => k.route && k.route.trip && !k.route.at).length < (night ? 2 : 5)) {
      const free = a.spots.filter(q => !q.car); if (free.length) { const sp = R.pick(free), es = this.entries(this.tripPath(sp), p, Sim.r(420)); if (es.length) this.trip(sp, R.pick(es)); }
    }
  },
  // ---- traffic on the road network (35_roads.js) ----
  // Every lane of a road is a path of its own (pathOf), made when the road comes near; cars appear where a lane enters the circle around the
  // player and leave at its end, in a settlement (or drive on into the town there: roadIn). They are not saved, and each device makes
  // them from the same stream (rdTraffic): only a car a player rides or touches goes over the net (rdn, rk, rj; Net.trSkip).
  rdN: 0,
  rdPath(r, dir, lane) {
    const tp = r.tp || (r.tp = []), k = dir * 4 + lane; if (tp[k]) return tp[k];
    const C = RD_CLS[r.cls], off = C.md ? C.md + 1.4 + (C.w - 4 - C.md) / C.ln * (lane + .5) : C.ln ? C.w * .5 : 0, V = [], n = r.n;   // (a road with no lanes marked, a dirt track: down the middle, both ways; see pass)
    for (let j = 0; j < n; j += 2) { const i = dir ? n - 1 - j : j, a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), sg = dir ? -1 : 1, dx = (r.px[b] - r.px[a]) * sg, dz = (r.pz[b] - r.pz[a]) * sg, l = Math.hypot(dx, dz) || 1; V.push(r.px[i] - dz / l * off, r.pz[i] + dx / l * off); }
    const T = this.w.T, I = Xing.isls(T, T._rn || Roads.init(T), r); for (let q = 0; q < V.length; q += 2) for (const s of I) {   // round the island of a roundabout on the right-hand side, like the ring lane
      const dx = V[q] - s.x, dz = V[q + 1] - s.z, d = Math.hypot(dx, dz), R = s.ri + 4.5; if (d < R && d > .01) { V[q] = s.x + dx / d * R; V[q + 1] = s.z + dz / d * R; }
    }
    const P = tp[k] = this.pathOf(V); P.rd = r; P.vl = RD_CLS[r.cls].vl; P.one = !C.ln; if (r.cls > 2) for (let i = 0; i < P.n; i++) P.vm[i] *= 1.5; return P;
  },
  // The traffic of a lane is a stream that is a function of the world clock and nothing else (Anton, 2026-12-02: every inhabitant follows
  // its own deterministic algorithm, so the owner of a world and a guest see the same cars and nothing goes over the net for them). Car j
  // of the stream sets off from the start of the lane at j·D seconds (D = G/v: G the gap in cells, v the pace of the road); whether it runs
  // at all, its kind, its seed (the crew, the model, the colours) and its driver's pace (dv) follow from a hash of the lane and j, and where
  // it is now from the time it takes to drive the lane at its own pace, bend by bend, as stepRoute drives it (rdProf). A car of the stream
  // is made once (P.made) where its place is in the circle around the player: at the edge as it comes in, or anywhere in it when the lane
  // first comes into reach (arriving, the big map moving on), never in sight on a lane already in reach. Once made it drives like any other
  // car of the road; a player who rides it or does something to it makes it travel over the net (rk, rj; Net.rdHot).
  rdI: 0, feK: 0, feE: null,
  rdTraffic(p) {
    const T = this.w.T; if (!Roads.ok(T)) return;
    const rr = Sim.r(520), E = Sim.E, I = ++this.rdI, me = Walk.p, t = Wx.clock();
    for (const r of Roads.list(T, p.x - rr, p.z - rr, p.x + rr, p.z + rr, 1)) {
      if (r.ring) continue;
      const C = RD_CLS[r.cls];
      for (let dir = 0; dir < 2; dir++) for (let lane = 0; lane < Math.max(1, C.ln); lane++) {
        const P = this.rdPath(r, dir, lane), Q = this.rdQ(P, r, dir, lane), fresh = P.on !== I - 1 || !!E && P.fe !== this.feK; P.on = I; P.fe = this.feK;
        const R = E ? E.r : Sim.r(440), see = Sim.r(320), made = P.made || (P.made = new Set());
        for (const j of made) if (t - j * Q.D > Q.tmax) made.delete(j);   // long past the end of the lane: forgotten
        for (let j = Math.floor((t - Q.tmax) / Q.D), j1 = Math.floor(t / Q.D); j <= j1; j++) {
          if (made.has(j) || !this.rdOn(Q, j, t)) continue;   // made, or a gap in the stream (most of them at night)
          const J = this.rdCar(Q, j), s = this.rdAt(P, J, t - j * Q.D), i = s | 0; if (i < 0 || s > P.n - 80 || Math.hypot(P.x[i] - p.x, P.z[i] - p.z) > R) continue;
          if (!fresh && Math.hypot(P.x[i] - me.x, P.z[i] - me.z) < see) continue;   // it would appear before the eyes: it stays a place in the stream
          if (this.cars.some(k => k.route && k.route.path === P && Math.abs(k.route.s - s) < 40)) continue;   // a car of the lane is still there (held up): later
          if (Shut.at(P.x[i], P.z[i])) continue;   // its place in the stream is where the way is closed (the arms of a crossing are down, a bascule span opens): it comes once the way is open
          if (this.rdMake(P, Q, j, s)) made.add(j);
        }
      }
    }
  },
  rdKinds(r, lane) { return r.cls === 1 ? ['tractor', 'car_pickup', 'quad', 'moto'] : lane ? ['car', 'car', 'car_mini', 'moto', 'car_tri'] : ['car', 'car', 'car_mini', 'car_van', 'car_pickup', 'car_van', 'car_xl', 'moto']; },
  // How many cars a lane carries, as real roads do (Anton, 2026-12-02, found the roads emptier than real ones): the flow of the busiest hour of
  // a weekday, vehicles an hour per lane (a dirt track a dozen; a road of one lane each way about 380, as a busy regional road; on a road of
  // two or three lanes each way the right lane 900 to 1000, the others less), and the share of it at each hour (the usual weekday curve
  // of traffic counts: next to nothing at 3, the morning peak at 8, a plateau over the day, the evening peak at 17). The stream of a lane
  // is laid out at the headway of its busiest hour; at another hour that share of its places runs (rdTraffic)
  rdPeak(cls, lane) { return cls === 1 ? 12 : cls === 2 ? 380 : cls === 3 ? (lane ? 600 : 900) : cls === 4 ? (lane ? 750 : 1000) : 500; },
  // does car j of a stream run: the share of the hour it set off at (not of the hour it is looked at: a car that is on its way stays on
  // it, so the cars far away, which are worked out again every frame, neither vanish nor appear on the road as the hours go by)
  rdOn(Q, j, t) { return hash2(Q.sd, j, 311) <= this.rdShare(this.rdHour(t - j * Q.D)); },
  // the hour of the day τ seconds ago, as the day runs (Life.hourOf of the day timer)
  rdHour(tau) { return Life.hourOf((((Walk.dayT || 0) - tau) % CYC_S + CYC_S) % CYC_S); },
  rdShare(h) { const H = RD_HOURS, a = ((h % 24) + 24) % 24, i = a | 0, f = a - i; return H[i] + (H[(i + 1) % 24] - H[i]) * f; },
  // the constants of the stream of a lane: v its pace, G the gap between the cars at the busiest hour (cells), D the time between them,
  // sd the key of the lane, ks the kinds on it, tmax the longest a car may take to drive it (at 4 cells a second)
  rdQ(P, r, dir, lane) {
    if (P.q) return P.q; const v = Math.min(P.vl || TOWN_VL, 60), G = Math.max(60, v * 3600 / this.rdPeak(r.cls, lane));
    return P.q = { v, G, D: G / v, sd: Math.floor(r.px[0] * 7 + r.pz[0] * 13) * 8 + dir * 4 + lane, ks: this.rdKinds(r, lane), tmax: P.n / 4 };
  },
  rdSeed(Q, j) { return (hash2(Q.sd, j, 313) * 4294967296) >>> 0 || 1; },
  // car j of a stream: its kind, seed, driver (dv: 0 calm … 1 brisk) and top pace, as build makes them (Vcls of the look of that seed)
  rdCar(Q, j) {
    const kind = this.force || Q.ks[Math.floor(hash2(Q.sd, j, 312) * Q.ks.length)], seed = this.rdSeed(Q, j), dv = hash2(Q.sd, j, 314), vn = CARS_N[kind];
    const A = VCLS[Vcls.name({ id: kind, it: vn ? { vn: (Math.imul(seed, 2654435761) >>> 9) % vn } : null })] || VCLS.sedan;
    return { kind, seed, dv, top: A.top * (A.p || .85) * (.88 + dv * .24) };
  },
  // where on the lane a car of the stream is τ seconds after it set off (−1: not yet): the time to each point at its pace, min(its top,
  // the limit of the road × its driver, a fifth more on a long open stretch, the pace of the bend: stepRoute), kept every 8 points
  rdAt(P, J, tau) {
    if (tau < 0) return -1;
    const T = this.rdTab(P, J); let lo = 0, hi = T.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= tau) lo = m; else hi = m; }
    return hi >= T.length - 1 ? P.n + 1 : lo * 8 + 8 * (tau - T[lo]) / ((T[hi] - T[lo]) || 1);
  },
  // the table of a lane for a driver and a top pace: the time to every eighth point of it (made once, kept on the lane). Cars of nearly
  // one pace share a table, so it is made from the rounded pace and driver, the key itself, never from the car that asked first: with that
  // car's own driver in it, where a car was depended on who had been asked about before it (up to 4 % of the way it had driven, tens of
  // cells far down a lane, and another place on another device)
  rdTab(P, J) {
    const dq = Math.round(J.dv * 4), k = .92 + dq / 4 * .16, key = Math.round(J.top / 3) * 16 + dq, M = P.tt || (P.tt = new Map()); let T = M.get(key);
    if (!T) {
      const n = P.n, vl = P.vl || TOWN_VL, top = Math.round(J.top / 3) * 3, w = Math.round(60 + Math.min(vl * 1.2, 60) * 2.5);
      if (!P.op) { P.op = new Uint8Array(n); let bad = 1e9; for (let i = n - 1; i >= 0; i--) { if (P.vm[i] < 55) bad = i; P.op[i] = P.rd && bad - i > w ? 1 : 0; } }
      T = new Float32Array((n >> 3) + 2); let a = 0; for (let i = 0; i < n; i++) { if (!(i & 7)) T[i >> 3] = a; a += 1 / Math.max(.5, Math.min(top, k * vl * (P.op[i] ? 1.2 : 1), P.vm[i])); }
      T[(n >> 3) + 1] = 1e9; if (!(n & 7)) T[n >> 3] = a; M.set(key, T);
    }
    return T;
  },
  // the same place for one who asks about the same car again and again as it drives on (the far look of the stream, RdFar): the search
  // goes on from where it stood last time (o.lo) instead of starting over; T the car's table (rdTab), tau ≥ 0
  rdGo(P, T, tau, o) {
    let lo = o.lo | 0; if (T[lo] > tau) lo = 0; const m = T.length - 2; while (lo < m && T[lo + 1] <= tau) lo++; o.lo = lo;
    return lo >= m ? P.n + 1 : lo * 8 + 8 * (tau - T[lo]) / ((T[lo + 1] - T[lo]) || 1);
  },
  rdMake(P, Q, j, s) {
    const J = this.rdCar(Q, j), c = this.addRoute(J.kind, P, clamp(s, 0, P.n - 2), [], { solo: true, seed: J.seed }); if (!c) return null;
    c.dv = J.dv; c.vmax = Math.min(J.top, Vcls.get(c).top); c.v = Math.min(c.v, c.vmax); c.rdn = 1; c.rk = P; c.rj = j; for (const u of c.units) { u.far = 1e6; u.whole = 1; }; return c;   // (the driver of the stream: as its place in the stream reckons; drawn as long as it is there: beyond the circle its far look goes on, RdFar)
  },
  // a car of the stream leaves the circle of the living ones on its lane: its place in the stream is free again (it is made anew should
  // the player catch it up; meanwhile its far look drives on, RdFar). Not when its place is still in the circle (it was held up far
  // behind it): it would be made before the eyes
  rdGone(c) {
    const P = c.rk, R = c.route; if (c.rj == null || !P || !P.made || c.mode !== 'route' || !R || R.path !== P || R.visit) return;
    const Q = P.q, e = Sim.eye(Walk.p), s = Q ? this.rdAt(P, this.rdCar(Q, c.rj), Wx.clock() - c.rj * Q.D) : -1, i = clamp(s | 0, 0, P.n - 1);
    if (s >= 0 && Math.hypot(P.x[i] - e.x, P.z[i] - e.z) > (Sim.E ? Sim.E.r : Sim.r(440))) P.made.delete(c.rj);
  },
  // the paint of the main unit of a vehicle of this kind and seed, as build gives it (a car of the generator from the palette of its kit,
  // a catalog vehicle the second draw of its seed)
  paintOf(kind, seed) {
    const vn = CARS_N[kind]; if (vn) return Cars.paint(kind, (Math.imul(seed, 2654435761) >>> 9) % vn, Math.imul(seed ^ 0x9e3779b9, 2246822519) >>> 0);
    const R = RNG(seed); R.pick(TOWN_COL.skin); return R.pick(TOWN_COL.car);
  },
  // the car of the stream with this seed near x, z (a row of another player: Net.trIn): its lane and number, or null
  rdFind(seed, x, z, sec) {
    const T = this.w.T; if (!Roads.ok(T)) return null; const t = Wx.clock();
    for (const r of Roads.list(T, x - 900, z - 900, x + 900, z + 900, 1)) {
      if (r.ring) continue;
      for (let dir = 0; dir < 2; dir++) for (let lane = 0; lane < Math.max(1, RD_CLS[r.cls].ln); lane++) {
        const P = this.rdPath(r, dir, lane), Q = this.rdQ(P, r, dir, lane);
        for (let j = Math.floor((t - Q.tmax - (sec || 600)) / Q.D), j1 = Math.floor(t / Q.D); j <= j1; j++) if (this.rdSeed(Q, j) === seed) return { P, Q, j };   // (sec: how long it may have been off its lane)
      }
    }
    return null;
  },
  // a row of another player about a car of the stream (Net.trIn; rt −1 on its lane, −2 − k come into the town, to stall k, −2e6 − n on
  // along the streets, leg n, −1e6 turned back: rtOf): made here as the stream has it
  rdRevive(seed, a) {
    const rt = a[9], off = rt <= -2, vis = off && rt > -1e6, f = this.rdFind(seed, a[2], a[4], off ? 3600 : 600); if (!f) return null; const { P, Q, j } = f;
    (P.made || (P.made = new Set())).add(j);
    const c = this.rdMake(P, Q, j, off ? P.n - 40 : a[8] - 1); if (!c) return null;
    if (vis) { const n = this.roadIn(c, -2 - rt, { x: a[2], z: a[4], yaw: a[5], own: 1 }) || this.roadIn(c, -2 - rt); if (n) { c.route = n; n.visit.vc = c; } else c.route = null; }   // (no way to that stall here: it stands where that player says, Net.trFix)
    else if (rt <= -2e6) c.route = this.roam(c, -2e6 - rt, { x: a[2], z: a[4], yaw: a[5], own: 1 }, 1) || null;   // (from where that player has it)
    else if (off) { const B = this.rdBack(P); c.route = B ? { path: B, s: clamp(a[8] - 1, 0, B.n - 2), stops: [], i: 0, wait: 0, at: 0, back: 1 } : null; }
    return c;
  },
  // the place on its route of a car another device has at row a. On a lane of a road it is the s of the row: the lane is the same
  // everywhere (and so are the rounds of the vans of a town). In a town each device takes the way of a car of the stream up from
  // where the car is at that moment (a leg along the streets, the way to a stall from the end of one), so there it is the point of
  // this device's way nearest to where the row has the car (all: looked for along the whole way, for a car just made; else around
  // where it is)
  rowS(c, a, all) { const R = c.route, P = R.path, h = P.n / 2; return c.rj != null && P.rd && P.rd.town ? clamp(Pilot.proj(Pilot.arr(P), a[2], a[4], all ? h : R.s, all ? h : 80, all ? h : 240), 0, P.n - 2) : a[8] - 1; },
  // …one that player rides: not made here meanwhile (they take it away with them; when they get off, it comes back in their rows)
  rdHold(seed, x, z, rt) { const f = this.rdFind(seed, x, z, rt <= -2 ? 3600 : 600); if (f) (f.P.made || (f.P.made = new Set())).add(f.j); },
  // …and one this device has too: on its lane here and in the town there, it turns in here as well; false while they still differ
  rdSame(c, rt) {
    const R = c.route; if (!R || c.mode !== 'route') return true;
    if (rt <= -2e6) { if (R.rm !== -2e6 - rt) { const n = this.roam(c, -2e6 - rt, null, 1); if (n) { if (R.visit && R.visit.vc === c) R.visit.vc = null; c.route = n; } } return c.route.rm != null; }   // (on along the streets there: the same leg here)
    if (rt === -1e6) { if (!R.back) { const B = !R.visit && R.rm == null && this.rdBack(R.path); if (B) { c.route = { path: B, s: clamp(Pilot.proj(Pilot.arr(B), c.x, c.z, B.n - 1 - R.s, 80, 80), 0, B.n - 2), stops: [], i: 0, wait: 0, at: 0, back: 1 }; c.ps = c.route.s; } } return !!c.route.back; }   // (turned back there)
    if (rt === -1 && (R.rm != null || R.back)) return false;
    if (rt <= -2 && !(R.visit && R.vi === -2 - rt)) { const n = R.next && R.next.vi === -2 - rt ? R.next : this.roadIn(c, -2 - rt); if (n) { if (R.visit && R.visit.vc === c) R.visit.vc = null; c.route = n; n.visit.vc = c; } }   // (to the stall it goes to there)
    return (rt <= -2) === !!(c.route && c.route.visit);
  },
  // a lane car at an open end of the home street runs on along the road that starts there
  rdOut(c) {
    const T = this.w.T, sd = c.x > T.rdx1 ? 1 : -1; if (c.edge || c.dir !== sd || !(sd > 0 ? T.se1 : T.se0) || !Roads.ok(T)) return false;
    const r = Roads.list(T, c.x - 40, c.z - 40, c.x + 40, c.z + 40, 1).find(q => q.home === sd); if (!r) return false;
    const P = this.rdPath(r, 0, 0); c.mode = 'route'; c.rdn = 1; c.route = { path: P, s: clamp(Math.abs(c.x - (sd > 0 ? T.rdx1 : T.rdx0)), 0, 40), stops: [], i: 0, wait: 0, at: 0 }; return true;
  },
  // and one that arrives along that road joins the lane of the street
  rdIn(c) {
    const r = c.route && c.route.path.rd, T = this.w.T; if (!r || !r.home || c.route.path !== (r.tp && r.tp[4]) || c.units.length > 1) return false;
    const dir = -r.home; c.mode = 'lane'; c.route = null; c.rdn = 0; c.goal = null; c.dir = dir; c.z = TOWN_LANE[dir]; c.yaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2; c.x = (r.home > 0 ? T.rdx1 : T.rdx0) - r.home * 6; c.y = LG; c.stuck = 0; c.rev = 0; this.place(c, 1); return true;
  },
  // is a vehicle of the road before anybody's eyes? (the player rides it, or it is near enough to be seen)
  seen(c, p) { return !!(Walk.ride && Walk.ride.car === c) || Math.hypot(c.x - p.x, c.z - p.z) < Sim.r(320); },
  // A vehicle of a road between towns comes to the town at its end (the road ends at the edge of the town). Anton, 2026-12-02: a
  // motorcyclist who had given him a ride vanished with his motorcycle there the moment he got off; every inhabitant may go anywhere and
  // acts deterministically. In a planned town (37_urban.js) it drives on along the streets to a stall left to
  // strangers (q.vis, 77_folk_cars.js), parks, and its people walk to the nearest door (afoot). The way: the rest of the road, then the
  // lane of the town from the street the road meets (Urban.gate) to the stall, as for the cars of the residents (Urban.way, Urban.lane).
  // False — no planned town there, no free stall or no way: then it drives on along the streets (roam), or, with no streets to take, turns
  // back (rdTurn). The lane at the end of a road is nobody's parking place: with the stalls of a town taken, the cars of the morning
  // peak stood there in a row a dozen long within two minutes (Königsstadt of seed 20261129), and at every village for good.
  roadIn(c, want, at) {
    if (c.units.length > 1) return this.roadNo = 'tow', false;
    const F = this.rdFrom(c, at); if (!F) return false; const { P, g, ex, ez } = F;
    // the stalls left to strangers (all of them when nobody of the town has a car yet), free of cars, nearest first
    // want: the stall another player's device has sent it to (its number in this list, Net.trIn): that one, whatever is near it here
    const L = P.lots || P.parking.concat(Urban.kerbs(P)), cand = []; let vi = -1;
    for (const lot of L) for (const q of lot.stalls) {
      if (want != null) { if (++vi === want && q.g) cand.push([0, q, vi]); continue; }
      vi++; if (!q.g || P.lots && !q.vis || this.held(q)) continue;
      const qx = q.x + .5, qz = q.z + .5, d = Math.hypot(qx - ex, qz - ez);
      if (this.cars.some(k => k.units.some(u => Math.abs(u.x - qx) < 4 && Math.abs(u.z - qz) < 4))) continue;
      cand.push([d, q, vi]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    for (let k = 0, kn = Math.min(8, cand.length), f0 = null, f1 = null; k < kn; k++) {
      const [, q, qi] = cand[(k + (c.seed >>> 3)) % kn], pts = g.go ? this.rmTo(f0 || (f0 = this.rmField(P, F.net, g)), q.g) || this.rmTo(f1 || (f1 = this.rmField(P, F.net, g, 1)), q.g) : Urban.way(P, g, q.g) || Urban.way(P, g, q.g, 1), r = pts && Urban.lane(pts, null, q, P); if (!r) continue;   // (in the town already, g.go: on the way it faces)
      const V = this.rdJoin(F, r.p);
      // on, straight, past the middle of the stall: the route's point is the middle of the car, which steers by its front wheels (Kin) and
      // so needs the way under them up to the stop (a path ending in the stall stood the car half a length short of it)
      const qx = q.x + .5, qz = q.z + .5, m = V.length, fx = V[m - 2] - V[m - 4], fz = V[m - 1] - V[m - 3], fl = Math.hypot(fx, fz) || 1; V.push(qx + fx / fl * (c.len * .5 + 2), qz + fz / fl * (c.len * .5 + 2));
      const W = this.pathOf(V, null, F.raw, F.r0); W.rd = { town: 1 }; W.via = F.via; W.vl = F.vl;
      let sq = W.n - 2, bq = 1e9; for (let i = W.n - 1; i > W.n - 80 && i > 0; i--) { const d = Math.hypot(W.x[i] - qx, W.z[i] - qz); if (d < bq) { bq = d; sq = i; } }
      // (the smoothed way as the car will drive it, up to the stall, its body clear of every building of the plan, as Town.wallAhead looks; else the next stall)
      if (want == null && Urban.blocked(P, W.x, W.z, sq, c.wid / 2 - .5)) { this.roadNo = 'blocked'; continue; }
      // the people: out of the car, onto the sidewalk (a kerb bay has its point there), to the nearest door of a venue
      const a = q.pl || { x: qx, z: qz }; let sh = null, bd = 160; for (const v of P.shops) if (!v.v.y0) { const d = Math.hypot(v.x - a.x, v.z - a.z); if (d < bd) { bd = d; sh = v; } }
      const gp = [[qx, qz], [a.x, a.z]]; if (sh) gp.push([sh.x, sh.z]); const GL = [0]; let gl = 0; for (let i = 1; i < gp.length; i++) GL.push(gl += Math.hypot(gp[i][0] - gp[i - 1][0], gp[i][1] - gp[i - 1][1]));
      c.goal = { pts: gp, L: GL, len: gl, sh, bag: 0 }; q.vc = c;
      return { path: W, s: this.rdS0(W, F), stops: [{ s: sq, t: 1e9, park: { car: c }, visit: 1 }], i: 0, wait: 0, at: 0, visit: q, vi: qi };
    }
    return this.roadNo = cand.length ? 'no way to ' + cand.length + ' stalls' : 'no free stall', false;
  },
  // where the way of a car of the stream into the town at the end of its road goes on from: { P the plan, net, g the point of the net,
  // ex, ez, V the way up to there, raw (pathOf), vl }. Still on its road: the last cells of the lane and the street the road meets
  // (Urban.gate); in the town already (it drove on along the streets, or `at` says where another player has it): where it is, on in
  // the direction it faces. Null: no planned town there, no streets, no street near (roadNo)
  // the first cells of a way (rdFrom) and the lane p it goes on along, as one line. Behind a tail the lane begins beside the car, where
  // the net is nearest: its points under the body are left out (the way went to the nose, back to them and on again, and the car
  // stood turned round 24 cells ahead)
  rdJoin(F, p) {
    const V = F.V.slice(), x0 = V[2], z0 = V[3], m = V.length; let lead = !!F.tl;
    for (let i = 0; i < p.length; i += 2) {
      if (lead) { const dx = p[i] - x0, dz = p[i + 1] - z0; if (Math.hypot(dx, dz) < F.hn + 4 && dx * (V[m - 2] - x0) + dz * (V[m - 1] - z0) < F.hn * F.hn) continue; lead = false; }
      if (Math.hypot(p[i] - V[V.length - 2], p[i + 1] - V[V.length - 1]) > .5) V.push(p[i], p[i + 1]);
    }
    return V;
  },
  // where on a way W made by rdFrom the car is at its start: 0, or behind a tail (F.tl) the point of the way nearest to its place
  rdS0(W, F) { if (!F.tl) return 0; let b = 0, bd = 1e9; for (let i = 0, n = Math.min(W.n - 1, Math.ceil(F.tl * 3)); i <= n; i++) { const d = Math.hypot(W.x[i] - F.V[2], W.z[i] - F.V[3]); if (d < bd) { bd = d; b = i; } } return b; },
  rdFrom(c, at) {
    const w = this.w, P0 = c.route.path, in0 = !!at || !P0.rd || !!P0.rd.town, n0 = P0.n, q = at || c, ex = in0 ? q.x : P0.x[n0 - 1], ez = in0 ? q.z : P0.z[n0 - 1];
    const s = Settle.at(w.T, ex, ez), P = s && Settle.soon(w, s); if (!P || !P.zones) return this.roadNo = s && !s.plan ? 'the plan of the town is under way' : 'no planned town', null;
    const net = Urban.net(P); if (!net || !net.E.length) return this.roadNo = 'no streets', null;
    let g; if (in0) g = this.onNet(net, q.x, q.z, q.yaw); else { const hx = ex - P0.x[n0 - 8], hz = ez - P0.z[n0 - 8], hl = Math.hypot(hx, hz) || 1; g = Urban.gate(P, net, ex, ez, hx / hl, hz / hl); }
    if (!g) return this.roadNo = 'no gate', null;
    const i0 = n0 - 34;   // (from where it is when it turns onto this way: n0 − 34)
    // (at.own: the place is the middle of the car itself with its heading, as another device has it. A way is driven by the middle of
    // the car with the chord of its body on the way (placeRoute): a way that began at the middle stood the car 0.4 of its length further
    // on, and one that turned off at the middle swung a long body in a bend 8 cells aside. So the way begins behind the car (tl), runs
    // straight on under it to its nose (hn) and only then turns for its lane; the car starts at s0, where it is and as it stands)
    const kg = at && at.own ? Kin.geo(c) : null, ax = kg ? Math.max(Math.abs(kg.af), Math.abs(kg.ar)) + 2 : 0;   // (the axles of a steered car: both on the straight piece)
    const tl = kg ? Math.max(1, c.len * .4, ax) : 0, hn = Math.max(1, c.len * .32, ax) + 1, sx = tl ? Math.sin(q.yaw) : 0, cz = tl ? Math.cos(q.yaw) : 0;
    // (via: the road the way sets out on. Its first cells are the road's own last ones, on the road's deck or in its tunnel where it has one)
    return { P, net, g, ex, ez, via: P0.via || (P0.rd && !P0.rd.town ? P0.rd : null), tl, hn, V: tl ? [q.x - sx * tl, q.z - cz * tl, q.x, q.z, q.x + sx * hn, q.z + cz * hn] : in0 ? [q.x, q.z] : [P0.x[i0], P0.z[i0], P0.x[n0 - 18], P0.z[n0 - 18], ex, ez], raw: tl || !in0 ? 3 : 1, r0: tl ? 2 : null, vl: Math.min(in0 ? TOWN_VL : P0.vl || TOWN_VL, 40) };
  },
  // the point of the streets a car at (x, z) facing yaw is on: the nearest piece of the net that runs its way, left towards the end it faces (go)
  onNet(net, x, z, yaw) {
    const N = net.N, E = net.E, fx = Math.sin(yaw), fz = Math.cos(yaw); let b = null, bd = 60;
    for (let i = 0; i < E.length; i++) {
      const e = E[i], A = N[e.a], B = N[e.b]; if (A.g !== net.main) continue;
      const hx = B.x - A.x, hz = B.z - A.z, h2 = hx * hx + hz * hz || 1, t = clamp(((x - A.x) * hx + (z - A.z) * hz) / h2, 0, 1), px = A.x + hx * t, pz = A.z + hz * t, al = (hx * fx + hz * fz) / Math.sqrt(h2);
      const d = Math.hypot(px - x, pz - z) + (Math.abs(al) < .7 ? 30 : 0); if (d < bd) { bd = d; b = { e: i, t, x: px, z: pz, go: al > 0 ? 'b' : 'a' }; }
    }
    return b;
  },
  // No stall for a car that has come to a town with streets (they are taken, or there is no way to one): it drives on along the streets,
  // as one looking for a place does. A leg takes it to the middle of a piece of street some way off; which one follows from its seed and
  // the number of the leg (n, n + 1, …: the first it has a way to that keeps its body clear of what is built), so every device sends
  // the same car the same way and a row of it carries only that number (rtOf). At the end of a leg it looks for a stall again from
  // there (stepRoute), then for the next leg. at: where it is (the end of its leg; where another player has it, rdRevive); same: the
  // leg another player has it on is taken as it is, from wherever on it the car is. Null: no way on from here. The work of a call has a
  // ceiling: two searches over the net (rmField) and four lanes
  roam(c, n, at, same) {
    const F = this.rdFrom(c, at); if (!F) return null; const { P, net, g } = F, N = net.N, E = net.E;
    const C = this.rmE(P, net); if (!C.length) return this.roadNo = 'no street to drive on to', null;
    const f0 = this.rmField(P, net, g); let f1 = null;
    for (let k = n, dear = 0; k < n + 24 && dear < 4; k++) {
      const ei = C[Math.floor(hash2(c.seed, k, 3307) * C.length) % C.length], e = E[ei], A = N[e.a], B = N[e.b], t = { e: ei, t: .5, x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 };
      const it = same && k === n;   // (the leg another device has it on: that very one, from wherever it is on it)
      if (!it && Math.hypot(t.x - g.x, t.z - g.z) < 160) continue;
      const pts = this.rmTo(f0, t) || (it || k >= n + 12) && this.rmTo(f1 || (f1 = this.rmField(P, net, g, 1)), t); if (!pts) continue;   // (no way to a dozen of them without a sharp turn: with one)
      dear++; const r = Urban.lane(pts, null, null, P); if (!r) continue;
      const V = this.rdJoin(F, r.p); if (V.length < 6) continue;
      const W = this.pathOf(V, null, F.raw, F.r0); W.rd = { town: 1 }; W.via = F.via; W.vl = F.vl;
      if (Urban.blocked(P, W.x, W.z, W.n, c.wid / 2 - .5) || !it && k < n + 12 && this.rmSharp(W)) continue;
      return { path: W, s: this.rdS0(W, F), stops: [], i: 0, wait: 0, at: 0, rm: k };
    }
    return this.roadNo = 'no way on along the streets', null;
  },
  // a way that turns round on the spot somewhere: its heading changes by more than 120° within 16 cells (two right corners a short piece
  // apart do that, which the rule of rmField about one corner lets through). A leg takes such a way only when a dozen had none without
  rmSharp(W) {
    for (let i = 8; i + 8 < W.n; i += 2) { const ax = W.x[i] - W.x[i - 8], az = W.z[i] - W.z[i - 8], bx = W.x[i + 8] - W.x[i], bz = W.z[i + 8] - W.z[i]; if (ax * bx + az * bz < -.5 * Math.hypot(ax, az) * Math.hypot(bx, bz)) return true; }
    return false;
  },
  // The cheapest ways along the streets for a car on the move, from point g of the net (as Urban.gate gives it; g.go: the end of its
  // piece the car faces) to everywhere: one search for all the places a leg or a stall may be at (rmTo reads a way out of it).
  // Urban.way plans a drive that starts from a stall, where a car backs out and may set off either way; its cheapest way to somewhere
  // behind a car on the move is on to the next corner and straight back, through the short links of a crossing. So here the search
  // goes over the pieces as driven (2·piece + the end it is driven to), and at a corner takes no turn sharper than 135° from the way
  // it came, does not come back along the piece it left, and takes no piece a car's body does not fit through (rmBad). The streets of
  // a grown town are cut into short pieces with links across the crossings, which point any way: a piece shorter than 8 cells keeps
  // the heading of the long piece before it and is turned down only when it runs straight back, one shorter than 4 never. any: no
  // rule about the turns (when there is no way otherwise). { d the cost to the end of each piece as driven, from the one before it }
  // in arrays kept on the net (the next search writes over them)
  rmField(P, net, g, any) {
    const N = net.N, E = net.E, bad = this.rmBad(P, net), n2 = E.length * 2, S = net.rmS || (net.rmS = [0, 1].map(() => ({ d: new Float64Array(n2), from: new Int32Array(n2), hx: new Float32Array(n2), hz: new Float32Array(n2), heap: [], hk: [] }))), F = S[any ? 1 : 0], { d, from, hx, hz, heap, hk } = F;
    d.fill(1e18); from.fill(-1); heap.length = hk.length = 0; F.g = g; F.net = net;
    const push = (n, k) => { let i = heap.length; heap.push(n); hk.push(k); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = n; hk[i] = k; };
    const pop = () => { const top = heap[0], n = heap.pop(), k = hk.pop(), len = heap.length; if (len) { let i = 0; for (;;) { let q = 2 * i + 1; if (q >= len) break; if (q + 1 < len && hk[q + 1] < hk[q]) q++; if (hk[q] >= k) break; heap[i] = heap[q]; hk[i] = hk[q]; i = q; } heap[i] = n; hk[i] = k; } return top; };
    // (a piece driven: its heading, or the one before it for a short link)
    const head = (s, pr) => { const e = E[s >> 1], A = N[s & 1 ? e.b : e.a], B = N[s & 1 ? e.a : e.b]; if (e.len < 8 && pr >= 0) { hx[s] = hx[pr]; hz[s] = hz[pr]; } else { hx[s] = (B.x - A.x) / (e.len || 1); hz[s] = (B.z - A.z) / (e.len || 1); } };
    const e0 = E[g.e], ow0 = e0.p && e0.p.ow;
    if (g.go !== 'a') { const s = g.e * 2; d[s] = (1 - g.t) * e0.c; head(s, -1); push(s, d[s]); }
    if (g.go !== 'b' && !ow0) { const s = g.e * 2 + 1; d[s] = g.t * e0.c; head(s, -1); push(s, d[s]); }
    while (heap.length) {
      const k = hk[0], s = pop(); if (k > d[s] + 1e-9) continue;
      const ei = s >> 1, e = E[ei], n = s & 1 ? e.a : e.b;
      for (const ej of N[n].e) {
        if (ej === ei || ej === g.e || bad[ej]) continue; const f = E[ej]; if (f.p && !Street.go(f, n)) continue;
        const s2 = ej * 2 + (f.a === n ? 0 : 1), o = N[f.a === n ? f.b : f.a], l = f.len || 1;
        if (!any && f.len >= 4 && ((o.x - N[n].x) * hx[s] + (o.z - N[n].z) * hz[s]) / l < (f.len < 8 ? -.92 : -.7)) continue;
        const c = k + f.c; if (c < d[s2]) { d[s2] = c; from[s2] = s; head(s2, s); push(s2, c); }
      }
    }
    return F;
  },
  // the way of a search (rmField) to point t of the net (t.come: the end of its piece a kerb bay is come into from): the points as
  // Urban.way gives them ([x, z, half width, profile]), or null (no way, or t is on the piece the car is on)
  rmTo(F, t) {
    const net = F.net, N = net.N, E = net.E, g = F.g, et = E[t.e], d = F.d, s0 = t.e * 2, s1 = s0 + 1;
    const c0 = t.come === 'b' ? 1e18 : d[s0] - (1 - t.t) * et.c, c1 = t.come === 'a' ? 1e18 : d[s1] - t.t * et.c, end = c0 <= c1 ? s0 : s1;
    if (t.e === g.e || Math.min(c0, c1) > 1e17) return null;
    const seq = []; for (let s = F.from[end]; s >= 0; s = F.from[s]) seq.push(s); seq.reverse();
    const e0 = E[g.e], pts = [[g.x, g.z, e0.w, e0.p]];
    for (let i = 0; i < seq.length; i++) { const e = E[seq[i] >> 1], n = N[seq[i] & 1 ? e.a : e.b], f = i + 1 < seq.length ? E[seq[i + 1] >> 1] : et; pts.push([n.x, n.z, f.w, f.p]); }
    pts.push([t.x, t.z, et.w, et.p]); return pts;
  },
  // the pieces of the net a car's body does not fit through (kept on the plan): something stands on the street there (Urban.obst: a
  // building put over it later, a lamp, a trunk) across the middle line and across the lane to either side of it
  rmBad(P, net) {
    if (P.rmB) return P.rmB;
    const N = net.N, E = net.E, bad = P.rmB = new Uint8Array(E.length);
    for (let i = 0; i < E.length; i++) { const e = E[i], A = N[e.a], B = N[e.b], l = e.len || 1, dir = [(B.x - A.x) / l, (B.z - A.z) / l], a = [A.x, A.z], b = [B.x, B.z], o = Math.max(0, Math.min(e.w / 2, e.w - 4.4)); if (e.len >= 2 && Urban.hits(P, a, b, dir, 0) && Urban.hits(P, a, b, dir, o) && Urban.hits(P, a, b, dir, -o)) bad[i] = 1; }
    return bad;
  },
  // the pieces of street a leg may end on (kept on the plan): of the main net, wide enough for a car, two-way, and on a round of streets,
  // so that whoever stops there can drive on without turning round: not a dead end and not the only link between two parts of the town
  // (the bridges of the graph: a search in depth, low[] the earliest corner reached from below a piece without it)
  rmE(P, net) {
    if (P.rmE) return P.rmE;
    const N = net.N, E = net.E, n = N.length, disc = new Int32Array(n).fill(-1), low = new Int32Array(n), br = new Uint8Array(E.length); let t = 0;
    for (let r = 0; r < n; r++) {
      if (disc[r] >= 0 || N[r].g !== net.main) continue;
      const st = [[r, -1, 0]]; disc[r] = low[r] = t++;
      while (st.length) {
        const f = st[st.length - 1], u = f[0], es = N[u].e;
        if (f[2] < es.length) { const ei = es[f[2]++]; if (ei === f[1]) continue; const e = E[ei], v = e.a === u ? e.b : e.a; if (disc[v] < 0) { disc[v] = low[v] = t++; st.push([v, ei, 0]); } else if (disc[v] < low[u]) low[u] = disc[v]; }
        else { st.pop(); if (st.length) { const q = st[st.length - 1][0]; if (low[u] < low[q]) low[q] = low[u]; if (low[u] > disc[q]) br[f[1]] = 1; } }
      }
    }
    return P.rmE = E.map((e, i) => i).filter(i => { const e = E[i]; return N[e.a].g === net.main && !br[i] && !this.rmBad(P, net)[i] && e.w >= 3.5 && e.len >= 6 && !(e.p && e.p.ow); });
  },
  // the lane the other way of the road of a lane (where there are several each way, the one by the middle)
  rdBack(P) { const r = P.rd, k = r && r.tp ? r.tp.indexOf(P) : -1; return k < 0 ? null : this.rdPath(r, (k >> 2) ^ 1, 0); },
  // Nowhere to go on at the end of its road (a village has no streets for cars; a road that does not reach a street of its town): the
  // driver turns round where it stands, forward and back as it takes, through the one physics of every vehicle (Pilot.job works the manoeuvre out a
  // few milliseconds a frame while the car stands, Pilot.man drives it: 73_pilot.js), and drives back along the lane the other way.
  // No room to turn: it stands, and looks again in a few seconds (something may have moved). B = route.tb: { P the lane back, j the
  // job, m the manoeuvre, t when to look again, f how often there was no way }
  rdTurn(c, dt) {
    const R = c.route, B = R.tb, P2 = B.P || (B.P = this.rdBack(R.path)); if (!P2 || c.units.length > 1) return;
    const busy = k => k !== c && k.route && k.route.tb && (k.route.tb.j || k.route.tb.m) && Math.hypot(k.x - c.x, k.z - c.z) < 70;   // (one at a time on a stretch of road: each needs the room)
    if (B.m) {
      if (!Pilot.man(c, B.m, dt)) return;
      Kin.sync(c, false); c.lo = 0; const s = clamp(Pilot.proj(Pilot.arr(P2), c.x, c.z, B.s, 60, 160), 0, P2.n - 2);
      c.route = { path: P2, s, stops: [], i: 0, wait: 0, at: 0, back: 1 }; c.ps = s; return;
    }
    if (B.j) { const M = B.j.step(PILOT_MS); if (M === undefined) return; B.j = null; if (M) B.m = M; else { B.f = (B.f | 0) + 1; B.t = Math.min(30, 3 * B.f); } return; }
    if (B.t > 0) { B.t -= dt; return; }
    if (this.cars.some(busy)) return;
    const W = Pilot.arr(P2), s0 = B.s = clamp(P2.n - 1 - R.s, 0, P2.n - 2), q = Pilot.goal(c, W, s0);
    if (!q) { B.f = (B.f | 0) + 1; B.t = Math.min(30, 3 * B.f); B.why = 'g'; return; }
    B.j = Pilot.job(c, q[0], q[1], q[2], { R: 30 });
  },
  stopName(n) { return n === 'home' ? tr('Дом', 'Home') : n === 'gate' ? tr('Городские ворота', 'Town gate') : tr('Центральная площадь', 'Central square'); },
  // a bus at a stop: some passengers get off, some get on; a car at its parking place: everybody goes about their business
  arrive(c, st, p) {
    const R = this.R;
    if (st.pause) return;
    if (st.park) { c.empty = true; return; }
    Sfx.play('door', c);
    // In the morning and evening rush more people travel. Those who stood sit down on the seats that got free; those at the stop take
    // a seat, then a place to stand, and when the bus is full they wait for the next one (st.q: how many were left behind)
    const h = Life.h, rush = (h > 7.3 && h < 9.2) || (h > 16.8 && h < 18.8);
    for (let n = Math.floor(R() * (rush ? 4 : 3)); n > 0; n--) { const out = c.crew.filter(o => o.seat !== 0 && o.back == null); if (out.length < 3) break; const o = R.pick(out); this.vacate(c, o); c.crew.splice(c.crew.indexOf(o), 1); }
    this.settle(c);
    let n = Math.floor(R() * (rush ? 8 : 4)) + (st.q | 0); while (n > 0 && this.board(c, R)) n--; st.q = Math.min(n, 8);
    if (Walk.ride && Walk.ride.car === c) toast(tr('🚏 Остановка «{0}»', '🚏 Stop: {0}', this.stopName(st.name)), 2600);
  },
  // ---- the people of a parked car on foot ----
  // The car stands at the kerb for st.t seconds, and where each of its people is follows from how long it has stood (route.wait): out of the door,
  // onto the sidewalk, along it to the door of a shop or an office (or just for a stroll), inside for a while, and back in time. Whoever went shopping
  // comes back with a bag in the colour of the shop and puts it in the boot before getting in.
  why(v) { return [0, 0, 1, 2][(v.seed >>> 5) % 4]; },   // what they came for: 0 — shopping, 1 — work, 2 — a walk
  errand(v) {
    if (v.goal) return v.goal;
    const N = this._net, sp = v.route.trip, a = N.a, P = N.P || (N.P = Settle.plan(this.w, N.k.s)), q = this.why(v), sx = a.x + sp.sd * (a.w + 2.5);
    let best = null, bd = 95; if (q < 2) for (const sh of P.shops) { if ((sh.x - a.x) * sp.sd <= 0 || (q === 0 && (sh.kind !== 'market' && (FOLK_WEEK[sh.kind] || FOLK_ALWAYS[sh.kind]) || !VENUES[sh.kind].c))) continue; const d = Math.abs(sh.z - sp.z) + Math.abs(sh.x - sx); if (d < bd) { bd = d; best = sh; } }
    let pts;
    if (sp.lot) {   // a place of a car park: between the cars to the walk in front of the shop and along it to the door; from a public car park to the sidewalk of the avenue
      const sh = sp.lot.shop, zz = sp.z + 5.6; best = sh || best;
      if (sh) pts = [[sp.x, zz], [sh.x - sp.sd * 2, zz], [sh.x - sp.sd * 2, sh.z], [sh.x, sh.z]];
      else { pts = [[sp.x, zz], [sx, zz]]; if (best) pts.push([sx, best.z], [best.x, best.z]); else pts.push([sx, zz + (Math.round(sp.z / 7) % 2 ? 40 : -40)]); }
    } else { pts = [[sp.x + sp.sd * 2.6, sp.z], [sx, sp.z]]; if (best) pts.push([sx, best.z], [best.x, best.z]); else pts.push([sx, sp.z + (Math.round(sp.z / 7) % 2 ? 30 : -30)]); }
    const L = [0]; let len = 0; for (let i = 1; i < pts.length; i++) L.push(len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return v.goal = { pts, L, len, sh: best, bag: best && q === 0 ? VENUES[best.kind].c : 0 };
  },
  afoot(v, c, one) {
    const R = v.route, st = R.stops[R.i]; if (!st || !st.park || !v.goal && !this._net) return;
    const g = v.goal || this.errand(v), W = st.t, w = R.wait, SP = 6.5, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw); let k = 0;
    for (const o of c.crew) {
      if (!o.inst.hip) { o.x = c.x + cs * o.sx + sn * o.sz; o.z = c.z - sn * o.sx + cs * o.sz; o.y = c.y + o.sy; o.yaw = c.yaw; one(o); continue; }   // the dog waits in the car
      if (o.l0 == null) { o.l0 = o.inst.legs; o.a0 = o.inst.arms; }
      const lag = k * .9, far = Math.min(g.len, Math.max(0, (W - 4 - lag) / 2) * SP), dOut = (w - lag) * SP, dBack = (W - 3 - w) * SP, back = dBack < dOut, d = Math.max(0, Math.min(dOut, far, dBack)), carry = back && g.bag && !k; k++;
      if (g.sh && d >= g.len - .05) continue;   // inside
      let i = 1; while (i < g.L.length - 1 && g.L[i] < d) i++;
      const A = g.pts[i - 1], B = g.pts[i], f = (d - g.L[i - 1]) / (g.L[i] - g.L[i - 1] || 1); let x = A[0] + (B[0] - A[0]) * f, z = A[1] + (B[1] - A[1]) * f + (d < .05 ? (k - 1) * 1.6 - .8 : 0), yaw = Math.atan2((B[0] - A[0]) * (back ? -1 : 1), (B[1] - A[1]) * (back ? -1 : 1)), move = d > .05 && d < far - .05 || d > .05 && back;
      if (carry && dBack <= 0) { x = c.x - sn * (c.len / 2 + 1.3); z = c.z - cs * (c.len / 2 + 1.3); yaw = c.yaw; move = 0; }   // at the boot
      else if (d < .05) yaw = Math.atan2(c.x - x, c.z - z);
      o.x = x; o.z = z; o.y = this.hAt(x, z); o.yaw = yaw; o.gait = move ? 1 : 0; o.inst.legs = 0; o.inst.arms = carry ? (dBack <= 0 ? 4 : 7) : 0; Nav.mind(o, Nav.MAN, 1); one(o);
      if (carry) { const b = v.bagO || (v.bagO = Folk.prop('bag', o, g.bag)); if (b) { if (b.col !== g.bag) { b.col = b.inst.slots[0][0] = g.bag; instColors(b.inst); } const bc = Math.cos(yaw), bs = Math.sin(yaw); if (dBack <= 0) { b.x = x + bs * .9; b.z = z + bc * .9; b.y = o.y + 1.3; } else { b.x = x + bc * 1.45; b.z = z - bs * 1.45; b.y = o.y + Math.max(0, o.inst.hip - 7) / 4; } b.yaw = yaw; one(b); } }
    }
  },
  depart(c, st, p) {
    if (st.pause) return;
    if (st.park) {
      c.empty = false; st.park.car = null;
      for (const o of c.crew) if (o.l0 != null) { o.inst.legs = o.l0; o.inst.arms = o.a0; o.l0 = null; }   // back in their seats
      const g = c.goal; c.goal = null; if (g && g.bag && c.kind === 'car_pickup' && c.crew.every(o => o.inst.hip)) { const b = Folk.prop('bag', c, g.bag); if (b) { b.sx = 0; b.sz = ((c.veh.bz || 30) - 4 - c.it.model.size[2] / 2) / 4; b.sy = (c.veh.bed || 11) / 4; c.crew.push(b); } }   // the shopping rides in the bed
      return;
    }
    Sfx.play('door', c);
  },
  // Passing on a track with no lanes (a dirt road): both drivers keep to the middle; one coming the other way makes each move over to its
  // right as they roll, half the room the two need each (their widths and 1.5 cells between), or more when the other has no room for its
  // half (a wall, a ditch, the player who does not move over). The room to the right is felt for where the body will be (Drive.worldFree:
  // a verge the wheels take is room, a fence, a ditch or water is not).
  // When there is too little room for both, or they meet too close to move over as they roll (a bend, a lane between walls), they do as
  // drivers on a single-track road do: one of them pulls into a place with room (a passing place) and waits there, the other drives by.
  // The place is the cheapest one either of them can get to: ahead on its way short of the other, or behind it (backing up costs double);
  // the other holds back clear of it meanwhile. The two share the plan (c.enc, made once, so they never both wait or both go).
  // c.lo: the line it steers for (loWay), c.lroom: the room it found, c.pyb: backing up (1 to the passing place, 2 to get unstuck)
  pass(c, P, s, dt) {
    // (along the way, not the car: one turned to pull over still sees the other; and one it is passing with stays seen till it is by)
    const q0 = Pilot.arr(P).at(s), fx = Math.sin(q0[2]), fz = Math.cos(q0[2]), look = 40 + Math.abs(c.v) * 2.5 + c.len, E0 = c.enc; let k0 = null, best = 1e9;
    for (const k of this.cars) {
      if (k === c || k.edge || k.hid || Math.abs(k.y - c.y) > 8 || Math.cos(k.yaw - q0[2]) > -.3) continue;   // (the same way: following, the probe)
      const ek = E0 && E0.cars.includes(k), dx = k.x - c.x, dz = k.z - c.z, a = dx * fx + dz * fz; if (a <= 0 || a > look + k.len / 2 + Math.abs(k.v) * 2.5 + (ek ? 120 : 0)) continue;
      if (Math.abs(dx * fz - dz * fx) > (c.wid + k.wid) / 2 + (ek ? 24 : 10)) continue;
      if (a < best) { best = a; k0 = k; }
    }
    c.loA = -(c.x - q0[0]) * Math.cos(q0[2]) + (c.z - q0[1]) * Math.sin(q0[2]);   // (how far over it is now)
    let tgt = 0; c.phold = 1e9; c.pvm = 0; const pyb0 = c.pyb; c.pyb = 0;
    if (!k0) {
      c.enc = null; c.lroom = null; c.pk0 = null;
      // back to the middle, but no S from here is free (it stands at the mouth of a lane it pulled over before): back up along its line
      // till one is
      if (Math.abs(c.loA) > 1 && Math.abs(c.lo || 0) < .5 && (c.rbk || s < (c.loS || 0) + 2)) {   // (before it sets off back, not on the way)
        if ((c.rbT = (c.rbT || 0) - dt) <= 0) { c.rbT = .4; c.rbk = !this.backLen(c, P, s, c.loA, 0, true); } if (c.rbk && s > 5) c.pyb = 1; }
      else c.rbk = false;
    }
    else {
      const ko = !!(k0.route && k0.route.path.one && k0.mode === 'route'), need = (c.wid + k0.wid) / 2 + 1.5, gap0 = best - (c.len + k0.len) / 2;
      if (c.pk0 !== k0) { c.pk0 = k0; c.prT = 0; c.pid = c.pid || ++this.pidN; c.pst = 0; }
      let E = c.enc; if (!E || !E.cars.includes(k0)) E = c.enc = ko && k0.enc && k0.enc.cars.includes(c) ? k0.enc : { cars: [c, k0], mode: 0, t: 0 };
      if (ko) k0.enc = E;
      if ((c.prT -= dt) <= 0) { c.prT = .4; c.lroom = Pilot.near(c) ? this.passRoom(c, P, s, need, best / 2 + c.len / 2) : need / 2; }
      const other = ko ? k0.lroom == null ? need / 2 : k0.lroom : 0;
      if (!E.mode) {
        // each moves over as it rolls; too little room, or too close to finish that: a passing place (decided once, by whichever sees it first)
        tgt = Math.min(c.lroom, Math.max(need / 2, need - other));
        // (the way each still needs to get over: what is left of the turn it is on, or a whole one)
        const kt = ko ? Math.min(other, Math.max(need / 2, need - c.lroom)) : 0, rest = (x, t) => { const d = Math.abs(t - (x.loA || 0)); return d < .5 ? 0 : x.loS != null && (x.lo || 0) > need / 4 ? Math.max(0, x.loS + x.loL - x.route.s) : this.loLen(x, d); };
        const rs = rest(c, tgt) + (ko ? rest(k0, kt) : 0);
        if ((E.wait = (E.wait || 0) - dt) <= 0 && (c.lroom + other < need - .3 || rs > 0 && gap0 - 4 < rs)) this.passPlan(E, c, k0, need, ko, best, other);
        // both standing a while (it went wrong somehow): the one with less room backs up two lengths
        c.pst = Math.abs(c.v) < .3 && Math.abs(k0.v) < .3 ? c.pst + dt : 0;
        const far = gap0 >= Math.max(c.len, k0.len) * 2;
        if (pyb0 === 2 && !far && s > 5 || c.pst > 3 && !far && (!ko || c.lroom < other - .5 || Math.abs(c.lroom - other) <= .5 && c.pid > (k0.pid || 0))) c.pyb = 2;
      }
      if (E.mode) {
        E.t += dt / (ko ? 2 : 1);   // (both step it)
        if (E.pl === c) {
          // to the passing place (backing up to it, or on along the middle), then over, then wait there till the other is by
          const Lc = this.loLen(c, E.o);
          if (s > E.sp + .5 && E.back) { c.pyb = 1; tgt = c.lo || 0; }
          else {
            E.back = false; tgt = s >= E.sp ? E.o : 0; const end = E.sp + Lc + c.len * .6; c.pvm = 9;   // (at an easy pace; it stands once straight, a little over half a length on from the end of its turn at most)
            c.phold = Math.max(0, end - s) + 3;
            if (tgt && (Math.abs(c.loA - E.o) < .6 && Math.abs(Math.sin(c.yaw - q0[2])) < .03 && s >= E.sp + Lc - 1 || s >= end - 1 && Math.abs(c.v) < .3 || E.over)) { c.phold = 0; E.over = true; }   // (waits once over and straight)
          }
          c.lroom = E.o;
        } else {
          // the one that drives by: holds back clear of where the other moves over, then goes by in what room is left
          const pl = E.pl, ps = pl.route ? pl.route.s : 0, Lp = this.loLen(pl, E.o);
          // (how far the other still comes this way: to the end of its place; and the way this one needs to move over for the rest, if any)
          const rest = need - E.o > .5 ? this.loLen(c, need - E.o) : 0;
          if (!E.over) c.phold = Math.max(0, gap0 - Math.max(0, E.sp + Lp + pl.len * .6 - ps) - rest - 4);
          tgt = Math.min(c.lroom, Math.max(0, need - E.o));
        }
        if (E.t > 40) { c.enc = null; if (ko) k0.enc = null; }   // (it did not work out: think again)
      }
    }
    // the line: from where the plan had it (or where the car is, when it starts backing up or is off it) over to tgt along the way (loLen)
    const yb = c.pyb === 1 || c.pyb === 2, re = c.loS == null || yb !== !!c.loB || Math.abs(c.loA - this.loOf(c, s)) > 4;   // (far off it: pushed, or a new path)
    if (re || Math.abs(tgt - (c.lo || 0)) > .05) { c.loE = re ? c.loA : this.loOf(c, s); c.loS = s; c.lo = tgt; c.loB = yb; c.loL = Math.abs(tgt) < Math.abs(c.loE) - .5 ? this.backLen(c, P, s, c.loE, tgt) : this.loLen(c, tgt - c.loE); }
    // on the turn over, no faster than a gentle sway takes it (the sideways pull of the S at most 6 cells/s², about 1.2 m/s²: the wheel
    // keeps up, the nose does not swing past the line)
    const kq = 6 * Math.abs((c.lo || 0) - (c.loE || 0)) / ((c.loL || 1) * (c.loL || 1)); if (kq > 1e-4 && s < c.loS + c.loL) { const vm = Math.max(5, Math.sqrt(6 / kq)); c.pvm = c.pvm ? Math.min(c.pvm, vm) : vm; }
    return c.lo;
  },
  // the passing place for the two of E: for each of them that can pull over (a car of the road traffic on a track like this) the cheapest
  // place on its own way where it can move over far enough (`need` less the room the other has where it stands, never less than half of
  // it) and stand: ahead, short of the other with room to spare, costs the way to it; behind costs twice that (backing up). The cheaper wins
  passPlan(E, c, k0, need, ko, best, other) {
    let win = null;
    for (const full of [1, 0]) for (const x of win ? [] : ko ? [c, k0] : [c]) {   // (all the way over first: the other may have no room where they meet)
      const y = x === c ? k0 : c, oth = x === c ? other : c.lroom || 0, R = x.route, P = R.path, s = R.s;
      const ahead = best - (c.len + k0.len) / 2 - y.v * y.v / 24 - 6, oMin = full ? need : Math.max(need / 2, need - oth), Lx = this.loLen(x, need);
      const fwd = Math.min(ahead - Lx - x.len / 2, P.n - 40 - s), back = Math.min(220, s - 6), cand = [];
      for (let d = 0; d <= fwd; d += 3) cand.push([s + d, d]);
      for (let d = 3; d <= back; d += 3) cand.push([s - d, d * 2 + 12]);
      cand.sort((p, q) => p[1] - q[1]);
      for (const [sp, cost] of cand) {
        if (win && cost >= win.cost) break;
        const o = this.placeFits(x, P, sp, need + 2, oMin);   // (two cells over the need where it can: it may stand not quite straight)
        if (o != null) { win = { x, sp, o, cost, back: sp < s - .5 }; break; }
      }
    }
    if (!win) { E.wait = 1.5; return; }   // (nowhere: look again in a while, the two may have moved)
    E.mode = 1; E.pl = win.x; E.sp = win.sp; E.o = win.o; E.back = win.back; E.over = false; E.t = 0;
  },
  // can x move over to the right of P from sp on, as far as want (or less, down to oMin), stand there and get back to the middle after: the
  // largest that fits, or null
  placeFits(x, P, sp, want, oMin) {
    const W = Pilot.arr(P);
    const os = [want, (want + oMin) / 2, oMin, want * .85, want * .7, want * .55].filter(o => o >= oMin - .01).sort((p, q) => q - p);
    for (const o of os) {
      const Lc = this.loLen(x, o), Lb = this.loLen(x, o); let ok = true;   // (back with the usual S: backLen takes a gentler one where there is room)
      for (let a = 0, h = x.len * .6; a <= Lc + h + Lb && ok; a += 1.5) {   // (over, a little more than half a length standing (it stops there once straight), back)
        const i = a <= Lc, b = Math.max(0, a - Lc - h), q = W.at(sp + a), e = i ? this.loAt(0, o, a, Lc) : this.loAt(o, 0, b, Lb), y = q[2] - Math.atan(i ? this.loSl(0, o, a, Lc) : this.loSl(o, 0, b, Lb)), m = e + Math.max(.8, Math.min(2, e * .6));   // (two cells to spare on the side it moves to, once it is over: the nose swings a little past the line)
        if (!Drive.worldFree(x, q[0] - Math.cos(q[2]) * m, q[1] + Math.sin(q[2]) * m, y, DRIVE_STEP + .6)) ok = false;
      }
      if (ok) return o;
    }
    return null;
  },
  pidN: 0,
  // the wheel on a track with no lanes (the S over to the side and back): pursuit and the heading of the line half and half (Pilot.steer;
  // the S curves of pass, picked on tools/escape.mjs meet: pursuit alone swings the nose past the line at the end of each S)
  loCtl: { ...PILOT_CTL, pp: .7, st: .7 },
  // how far to the right of P (cells, up to want) the body stands free all the way from where it is now to `ahead` cells on (where the two
  // will be beside each other), moving over as it rolls (loAt): a car still in a narrow stretch finds the room it has there, not the
  // room past its end (moving over early would put its tail into the side)
  passRoom(c, P, s, want, ahead) {
    const W = Pilot.arr(P), a1 = Math.max(4, ahead), e0 = c.loA || 0;
    for (const f of [1, .8, .6, .45, .3, .15, 0]) {
      const o = want * f, Lc = this.loLen(c, o - e0); let ok = true;
      for (let a = 3; a <= a1 + 1e-6 && ok; a += a < Lc ? 3 : 6) {
        const q = W.at(s + a), e = this.loAt(e0, o, a, Lc), y = q[2] - Math.atan(this.loSl(e0, o, a, Lc)), m = e + Math.sign(e - e0 || 1) * 1.2;   // (a cell to spare past it on the side it moves to: the wheel wanders a little)
        if (!Drive.worldFree(c, q[0] - Math.cos(q[2]) * m, q[1] + Math.sin(q[2]) * m, y, DRIVE_STEP + .6)) ok = false;
      }
      if (ok) return o;
    }
    return 0;
  },
  // how far over the line is `a` cells on, from e0 (where the car is) to o, a smooth turn over Lc cells; and its slope (over per cell)
  loAt(e0, o, a, Lc) { const t = clamp(a / Lc, 0, 1); return e0 + (o - e0) * t * t * (3 - 2 * t); },
  loOf(c, u) { return c.loS == null ? c.loA || 0 : this.loAt(c.loE, c.lo || 0, u - c.loS, c.loL || c.len * 2); },
  // how long a way it takes to move over by d: two turns of the wheel the other way each (an S of two arcs of the tightest circle takes
  // 2·√(R·d)), a fifth again for an easy hand on the wheel; never under a length, never over two. Back to the middle (back) there is no
  // hurry: a quarter as long again, the body sways less (the wheel lags behind the line on the way out of the S)
  loLen(c, d, back) { const k = back ? 1.25 : 1; return clamp(2.4 * k * Math.sqrt(Kin.rmin(c) * Math.abs(d)), c.len * k, c.len * 2 * k); },
  // the way back towards the middle (from e0 to o at s): the longest of a gentle, a usual and a short S that the body sweeps free (a lane
  // or a wall just ahead makes it come back sooner and steeper); the short one when none is free
  backLen(c, P, s, e0, o, strict) {
    const W = Pilot.arr(P), Ls = [this.loLen(c, o - e0, true), this.loLen(c, o - e0), Math.max(c.len * .8, 2 * Math.sqrt(Kin.rmin(c) * Math.abs(o - e0)))];
    for (const L of strict ? Ls.slice(0, 2) : Ls) {   // (strict: the short one is a last resort, the wheel cannot quite follow it)
      let ok = true;
      for (let a = 3; a <= L + 3 && ok; a += 3) { const q = W.at(s + a), e = this.loAt(e0, o, a, L), y = q[2] - Math.atan(this.loSl(e0, o, a, L)); for (const m of [e + 1.2, e - 1.2]) if (ok && !Drive.worldFree(c, q[0] - Math.cos(q[2]) * m, q[1] + Math.sin(q[2]) * m, y, DRIVE_STEP + .6)) ok = false; }   // (a cell to spare either side: the wheel lags the line)
      if (ok) return L;
    }
    return strict ? 0 : Ls[2];
  },
  loSl(e0, o, a, Lc) { const t = clamp(a / Lc, 0, 1); return (o - e0) * 6 * t * (1 - t) / Lc; },
  // the way the car steers along: from where the plan put it (c.loE at c.loS, see pass) over to c.lo to the right of P in two lengths, and
  // behind that the line it was on (backing up goes straight back, not swinging its nose over)
  loWay(c, P) {
    const B = Pilot.arr(P), W = c.loW && c.loW.P === P ? c.loW : (c.loW = { P, L: B.L, at(s) { const q = B.at(s), o = Town.loOf(c, s), sl = c.loS == null ? 0 : Town.loSl(c.loE, c.lo || 0, s - c.loS, c.loL || c.len * 2); return [q[0] - Math.cos(q[2]) * o, q[1] + Math.sin(q[2]) * o, q[2] - Math.atan(sl)]; } });   // (heading along the turn over: the wheel follows it)
    return W;
  },
  // one step along the path; false — the end of the path is reached
  stepRoute(c, dt, p) {
    if (c.route.tb && c.route.tb.m) { this.rdTurn(c, dt); return true; }   // turning round at the end of its road
    const R = c.route, P = R.path, front = R.s + c.len / 2 + c.head;
    let lim = 1e9, why = null;   // how far the vehicle may still go
    while (R.i < R.stops.length && R.stops[R.i].s < R.s - 2) R.i++;
    const st = R.stops[R.i]; if (st) lim = Math.max(0, st.s - R.s);
    // on a track with no lanes one ahead has nowhere to go on and turns round at the end (rdTurn): whoever follows keeps well back,
    // so that it has the room, and the two the way it takes to move over for each other as they roll when it comes back (pass)
    if (P.one && c.rdn && R.s > P.n - 500) for (const k of this.cars) if (k !== c && k.route && k.route.path === P && k.route.dead && k.route.s > R.s) lim = Math.min(lim, Math.max(0, k.route.s - 110 - R.s));
    for (const l of P.lights) { const d = l.s - front; if (d > -2 && d < 90) { const g = this.sigState(l.g); if (g === 0 || g === 1 && d > c.v * c.v / 50) lim = Math.min(lim, Math.max(0, d)); } }
    lim = Math.min(lim, Shut.stop(c, P, front));   // a level crossing with its lights on, a bascule span about to open (79_bascule.js)
    // on a track with no lanes the car keeps to the middle and moves over to the right for one coming the other way (pass): its line is
    // the path moved by c.lo, for the wheel and for what is ahead
    const inLot = P.rv && R.s > P.rv[0] - 50 && R.s < P.rv[1] + 4;   // in a car park the neighbours stand a hand's breadth from the way in
    // on a road with lanes it leaves its lane only to go round what stands in it for good, through the other lane (Town.round, 74_town_round.js)
    const B = Pilot.arr(P); if (P.one) this.pass(c, P, R.s, dt); else this.round(c, B, R.s, dt, inLot || st && st.s - R.s < (c.gb ? c.gb.d : 0) + 70);   // (not past its own stop)
    const sh = P.one || c.loS != null, W = P.one ? this.loWay(c, P) : sh ? this.avWay(c, B) : B;
    // whoever is on the path ahead: vehicles (a row of discs each), people, dogs and the player
    const hw = c.wid / 2 + .3, s0 = Math.min(P.n - 1, front | 0); let gap = 1e9, gk = null;
    const probe = (x, z, r, who, k) => {
      if (Math.abs(x - c.x) > 110 || Math.abs(z - c.z) > 110) return; const q = (hw + r) * (hw + r);
      for (let d = 0; d < 60 && d - r < gap; d += 2) { const j = Math.min(P.n - 1, s0 + d), a = sh ? W.at(j) : null, dx = (a ? a[0] : P.x[j]) - x, dz = (a ? a[1] : P.z[j]) - z; if (dx * dx + dz * dz < q) { gap = d - r; why = who; gk = k || null; return; } }
    };
    // the one coming the other way while the two pass: its body as it stands against this one's as it rolls along its line (discs round
    // either would see a corner of a car still turning over as a wall, and the two would wait for each other for good)
    const k0 = P.one && c.pk0, me = k0 && { len: c.units[0].len + 1, wid: c.units[0].wid + .6 };   // (half a hand's breadth round it)
    if (k0) {
      const B0 = Pilot.arr(P);   // (e0: how far over it is now; it gets to its line over two lengths)
      if (c.phold < gap) { gap = c.phold; why = null; }   // (the other backs up or moves over: wait well short of it)
      for (let d = 0; d < 60 && d < gap; d += 1.5) { const q = B0.at(R.s + d), o = this.loOf(c, R.s + d), x = q[0] - Math.cos(q[2]) * o, z = q[1] + Math.sin(q[2]) * o; if (k0.units.some(u => Drive.rects(me, x, z, q[2], u))) { gap = Math.max(0, d - 1); why = null; break; } }
    }
    for (const k of this.cars) if (k !== c && k !== k0 && !k.edge && !(inLot && k.route && k.route.at && k.route.path.rv && !k.v)) for (const u of k.units) { const n = Math.max(1, Math.round(u.len / u.wid)), fx = Math.sin(u.yaw), fz = Math.cos(u.yaw); if (Math.abs(u.y - c.y) < 8) for (let j = 0; j < n; j++) { const o = (j + .5) / n * u.len - u.len / 2; probe(u.x + fx * o, u.z + fz * o, u.wid / 2, k.mode === 'you' ? 'you' : null, k); } }
    for (const k of this.cars) if (k !== c && k.loS != null && Math.cos(k.yaw - c.yaw) < 0 && Math.abs(k.y - c.y) < 8) { const C = this.avClaim(k); if (C) for (const q of C) probe(q[0], q[1], k.wid / 2, null); }   // (the line of one that is out of its lane the other way: Town.avClaim)
    // people and animals: where they are, and where they will be in a moment (so the vehicle brakes for somebody who is stepping onto the road)
    for (const e of Nav.bodies) { const q = e.o; if (e.car || q === p || Math.abs(q.y - c.y) > 6) continue; const w = q.no ? q : null; probe(q.x, q.z, .5, w); if (q.vx * q.vx + q.vz * q.vz > 1) probe(q.x + q.vx * .8, q.z + q.vz * .8, .5, w); }
    if (!Walk.ride && (!this.ride || this.ride.car !== c) && Math.abs(p.y - c.y) < 8) probe(p.x, p.z, .7, 'you');
    // a gap to what is ahead that grows with the speed (about two thirds of a second): a driver never closes up at speed
    const rg = P.one ? 0 : this.roundGap(c), hd = Math.max(3 + Math.max(0, c.v) * .65, gk && rg && this.stood(gk) ? rg : 0); if (gap - hd < lim) lim = Math.max(0, gap - hd); else { why = null; gk = null; }
    const wd = this.wallAhead(c, dt, k => { const j = Math.min(P.n - 2, s0 + k); if (sh && !P.one) { const a = W.at(j); return [a[0], a[1], -Math.cos(a[2]), Math.sin(a[2]), this.hAt(P.x[j], P.z[j], P)]; } const dx = P.x[j + 1] - P.x[j], dz = P.z[j + 1] - P.z[j], l = Math.hypot(dx, dz) || 1; return [P.x[j], P.z[j], -dz / l, dx / l, this.hAt(P.x[j], P.z[j], P)]; });
    if (!c.ram && wd < 1e8 && wd - Math.max(3, rg) < lim) { lim = Math.max(0, wd - Math.max(3, rg)); why = 'wall'; gk = null; }   // (wd < 1e8: a way with no wall and no other limit is not a wall, see Town.heldBy)
    c.gb = why === 'wall' ? { d: wd, wall: 1 } : gk ? { d: gap, k: gk } : null;   // (what holds it up: Town.round looks at it at the next step)
    if (c.ram) { Pilot.off(c); const r = this.ram(c, dt, wd, c.x + Math.sin(c.yaw) * Math.max(c.v, 0) * dt, c.z + Math.cos(c.yaw) * Math.max(c.v, 0) * dt); if (r != null) { if (r) { R.s = Math.max(0, R.s + c.v * dt); c.dist += c.v * dt; } this.placeRoute(c, dt); return true; } }
    // the pace: the limit of the road, slower in the bends (P.vm: braking for them early, see pathOf), and as slow as this car needs to turn
    // its wheels far enough for them (Pilot.lock: a long bus far slower than a car in a tight loop); on a road between towns a long straight
    // ahead lets the driver go a fifth over the limit, as far as the car and the driver's own pace allow
    const si = Math.min(P.n - 1, R.s | 0); let open = !!P.rd; for (let j = si; open && j < Math.min(P.n - 1, si + 60 + c.v * 2.5); j += 4) if (P.vm[j] < 55) open = false;
    let vt = this.hailed(c, dt, p) || lim <= .05 ? 0 : Math.min(this.lim(c, (P.vl || TOWN_VL) * (open ? 1.2 : 1)), P.vm[si], Pilot.lock(c, W, R.s), Math.sqrt(24 * lim));
    const stand = st && st.s - R.s < .6 && c.v < 4;
    if (stand) {   // standing at the stop
      vt = 0; c.v = 0; if (!R.at) { R.at = 1; R.wait = 0; this.arrive(c, st, p); }
      R.wait += dt;
      const hold = st.bus && !Walk.ride && R.wait < 14 && Math.abs(p.y - c.y) < 6 && Math.hypot(p.x - c.x, p.z - c.z) < 32;   // somebody is about to get on
      if (R.wait > st.t && !hold) { R.at = 0; R.i++; this.depart(c, st, p); }
    }
    // the driver works the pedals and the wheel, the physics moves the car (73_pilot.js); far from the player, and in a car park where it
    // squeezes out between the neighbours, the car goes along its path at the speed the same pedals give
    if (c.phy && vt > 0) { const lv = Pilot.life(c, W, R.s); if (lv < vt) { vt = lv; why = this.heldBy(c, why); } }   // people and animals: let them go, behind them only (73_pilot.js)
    if (c.pvm) vt = Math.min(vt, c.pvm);   // (pulling over at an easy pace, pass)
    if ((c.pyb === 1 || c.pyb === 2) && !stand) vt = -Math.min(5, Math.sqrt(24 * Math.max(0, R.s - 4)), P.one ? 5 : Math.max(0, this.behind(c) - 1.5) * 2);   // giving way: backing up to where the two can pass (pass)
    const ns = inLot ? (Pilot.off(c), null) : Pilot.drive(c, W, R.s, vt, dt, sh && Town.loCtl ? { thr: PILOT_TR.thr, ctl: Town.loCtl } : PILOT_TR);
    if (ns == null) { if (!stand) Pilot.speed(c, vt, dt, PILOT_TR); R.s += c.v * dt; c.dist += c.v * dt; } else R.s = ns;
    if (c.edgeT > 1.5) { c.edgeT = 0; c.eg = 1; c.mode = 'back'; c.stuck = 0; c.rev = 0; c.lost = 0; return true; }   // its path leads it to the water or over an edge (a bend too tight for it): a manoeuvre round it (Drive.pilotRoute)
    if (P.loop && R.s >= P.loop + 2) { R.s -= P.loop; R.i = 0; c.ps = R.s; }   // a closed loop: the next round
    // the end of a road between towns, at the edge of the town it leads to: a vehicle seen there drives on into the town as a visitor
    // (roadIn), or pulls up and waits; one nobody sees is let go (it is made again from the same seed when it comes into sight)
    // (worked out a little before the end, taken at the end itself: the road keeps its own heights up to the town)
    // (no stall for it: on along the streets, roam; no streets to take: it turns round and drives back, rdTurn)
    if (c.rdn && !R.visit && R.rm == null && !R.tried && R.s > P.n - 100 && this.seen(c, p)) { R.tried = 1; if (!(R.next = this.roadIn(c) || this.roam(c, 0))) { R.dead = 1; R.stops.push({ s: P.n - 32, t: 1e9, pause: 1, end: 1 }); } }
    if (R.next && R.rm == null && R.s >= P.n - 34) { c.route = R.next; if (c.route.visit) c.route.visit.vc = c; c.ps = 0; return true; }
    // (nowhere to go on: at the end, or held up short of it behind the others for a few seconds, the driver turns round where it stands, rdTurn)
    if (R.dead) { R.qs = Math.abs(c.v) < .3 ? (R.qs || 0) + dt : 0; if (!R.tb && (stand && st.end || R.qs > 3)) R.tb = { t: 0 }; if (R.tb) this.rdTurn(c, dt); }
    if (R.rm != null) {
      // a leg along the streets: a little before its end the driver looks for a stall from there, or for the next leg, and drives on
      // without stopping; nothing found, it pulls up at the end and looks again in a moment. One nobody sees is let go at the end of
      // its leg, as at the end of a road
      const e = P.n - 1, at = () => ({ x: P.x[e], z: P.z[e], yaw: Math.atan2(P.x[e] - P.x[e - 4], P.z[e] - P.z[e - 4]) }), far = !this.seen(c, p);
      if (!R.tried && R.s > P.n - 70) { R.tried = 1; if (far) R.lost = 1; else if (!(R.next = this.roadIn(c, null, at()) || this.roam(c, R.rm + 1, at()))) R.stops.push({ s: P.n - 3, t: 1e9, pause: 1, rme: 1 }); }
      if (R.lost && R.s >= P.n - 14) { if (far) return false; R.lost = 0; R.tried = 0; }
      if (R.next && R.s >= P.n - 1.5) { c.route = R.next; if (c.route.visit) c.route.visit.vc = c; c.ps = 0; return true; }
      if (stand && st.rme) { if (far) return false; if ((R.rw = (R.rw || 4) - dt) <= 0) { R.rw = 4; R.rm += 24; if ((R.next = this.roadIn(c, null, at()) || this.roam(c, R.rm + 1, at()))) { c.route = R.next; if (c.route.visit) c.route.visit.vc = c; c.ps = 0; return true; } } }
      if (R.s > P.n - 1.01) { R.s = P.n - 1.01; c.v = 0; }
    }
    if (R.s >= P.n - 30 && !R.visit && R.rm == null) { if (!c.rdn || !this.seen(c, p)) return false; R.s = P.n - 30; c.v = 0; }   // nobody vanishes before the eyes
    if (ns == null) this.placeRoute(c, dt);
    this.beep(c, dt, p, c.v < .5 && (why === 'you' || why === 'wall'), why === 'wall'); if (c.gone && Math.hypot(c.x - p.x, c.z - p.z) > 60) return false; this.shoo(c, dt, p, c.v < .5 && why && why.no ? why : null);
    return true;
  },
  // every unit lies on the path as a chord (from near its tail to its front axle), so long vehicles and trailers swing through the bends
  // without throwing the tail into the next lane; the wheels follow the ground
  // A vehicle on its own with steered wheels (cars, buses, small ones) goes as a bicycle instead (Kin.track, 73_kin.js): the front axle on the
  // path, the rear one trailing and cutting the bends inwards; backing out of a parking place the rear axle leads
  placeRoute(c, dt) {
    const R = c.route, P = R.path, k = dt ? Math.min(1, dt * 10) : 1;
    const lo = P.one && c.lo || 0, at = s => { s = clamp(s, 0, P.n - 1.001); const i = s | 0, t = s - i, dx = P.x[i + 1] - P.x[i], dz = P.z[i + 1] - P.z[i], l = lo ? Math.hypot(dx, dz) || 1 : 1; return [P.x[i] + dx * t - dz / l * lo, P.z[i] + dz * t + dx / l * lo]; };   // (lo: over to the right, see pass)
    const kin = Kin.geo(c).st;
    for (const u of c.units) {
      const su = R.s + u.off, h = Math.max(1, u.len * .32), hr = Math.max(1, u.len * .4), rv = P.rv, back = rv && su >= rv[0] && su < rv[1], lo = !rv || su < rv[0] ? 0 : back ? rv[0] : rv[1], hi = !rv || su >= rv[1] ? P.n - 1 : back ? rv[1] : rv[0];
      let sa = su - (back ? h : hr), sb = su + (back ? hr : h); if (sb > hi) { sa -= sb - hi; sb = hi; } if (sa < lo) { sb += lo - sa; sa = lo; }   // the chord stays on one side of the point where the car changes direction
      const [ax, az] = at(sa), [bx, bz] = at(sb), ga = this.hAt(ax, az, P, u.y), gb = this.hAt(bx, bz, P, u.y);
      if (kin && u !== c) { if (u.off < 0) { /* towed: Kin.tow below */ } else { u.yaw = Math.atan2(bx - ax, bz - az); u.x = ax + Math.sin(u.yaw) * hr; u.z = az + Math.cos(u.yaw) * hr; } }
      else if (kin) {
        const g = Kin.geo(u), sg = back ? R.s - g.ar : R.s + g.af, [gx, gz] = at(sg), [hx, hz] = at(sg + 1), py = Math.atan2(hx - gx, hz - gz);
        Kin.track(u, gx, gz, back ? py + Math.PI : py, !!back, dt);
      }
      else if (back) { u.yaw = Math.atan2(ax - bx, az - bz); u.x = bx + Math.sin(u.yaw) * hr; u.z = bz + Math.cos(u.yaw) * hr; }
      else { u.yaw = Math.atan2(bx - ax, bz - az); u.x = ax + Math.sin(u.yaw) * hr; u.z = az + Math.cos(u.yaw) * hr; }
      u.dir = Math.sin(u.yaw) < 0 ? -1 : 1;
      u.y += ((ga + gb) / 2 - u.y) * k; u.tilt = (u.tilt || 0) + (Math.atan2(back ? gb - ga : ga - gb, h + hr) - (u.tilt || 0)) * (dt ? Math.min(1, dt * 6) : 1); u.jy = 0;
      if (u.veh.wr) Legs.roll(u, c.dist, c.v, dt); else if (u.veh.per) u.jy += Drive.stride(u, c.v, dt); else u.gait += ((Math.abs(c.v) > .5 ? 1 : 0) - u.gait) * Math.min(1, dt * 6);
      if (KICK_VEH[u.id]) { if (u.kq) u.kq = 0; else Kick.seen(u, c.v, dt); }   // whoever rides a kick scooter pushes it along with a foot (78_glide.js); kq: its own pedal did this step
    }
    if (kin && c.units.length > 1) Kin.tow(c, dt);
    Kin.wheels(c, dt); c.inst.wa = c.wa || 0; if (kin) c.inst.steer = Kin.hands(c);
  },
  // ---- solid vehicles ----
  // Every unit is a height field in its own cells (vehicles only drive along x, so it stays axis-aligned): the player's box hits it like blocks,
  // lands on top exactly at a cell height, and is carried along while standing there (see update and Walk.mantle / Walk.shift).
  // the highest column of the unit under the player's footprint, in cells above its wheels (0 — the footprint misses it)
  topU(u, x, z) {
    const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), dx = x - u.x, dz = z - u.z, a = dx * fx + dz * fz + u.len / 2, b = dx * fz - dz * fx + u.wid / 2, m = u.it.model, e = 1e-6, cw = u.cw || m.cw, cd = u.cd || m.cd;   // cw, cd: a ship has a height field of its own in world cells (77_ship.js)
    const k0 = Math.max(0, Math.floor(a - PW + e)), k1 = Math.min(cd - 1, Math.floor(a + PW - e)), i0 = Math.max(0, Math.floor(b - PW + e)), i1 = Math.min(cw - 1, Math.floor(b + PW - e));
    let t = 0; for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const h = u.hc[k * cw + i]; if (h > t) t = h; }
    if (t && u.kind === 'ship') t += Math.sin(u.bank) * (b - u.wid / 2) - Math.sin(u.tilt) * (a - u.len / 2);   // a ship pitching and rolling on the waves (Town.mat turns its model the same way)
    return t && u.veh.sh ? u.veh.sh : t;   // sh: a cyclist is solid together with the bicycle
  },
  // the footprint of unit u may reach (x, z): every unit is asked by itself (a 30 m plane, a train of 90 m: the units are far from the first one)
  nearU(u, x, z) { const r = Math.max(u.len, u.wid) / 2 + 2; return Math.abs(u.x - x) < r && Math.abs(u.z - z) < r; },
  hitU(u, x, y, z) { if (y + PH <= u.y || !this.nearU(u, x, z)) return false; const t = this.topU(u, x, z); return t > 0 && y < u.y + t - 1e-6; },
  // does the player's box at (x, y, z) run into a vehicle
  hit(x, y, z) { for (const c of this.cars) for (const u of c.units) if (this.hitU(u, x, y, z)) return true; return false; },
  // the height of the vehicle surface under the footprint (null — nothing there)
  top(x, z) { let t = null; for (const c of this.cars) for (const u of c.units) { if (!this.nearU(u, x, z)) continue; const h = this.topU(u, x, z); if (h && (t == null || u.y + h > t)) t = u.y + h; } return t; },
  // the unit the player stands on
  rideOf(p) { for (const c of this.cars) for (const u of c.units) { if (!this.nearU(u, p.x, p.z)) continue; const h = this.topU(u, p.x, p.z); if (h && Math.abs(p.y - u.y - h) < .05) return u; } return null; },
  update(dt, p) {
    const w = this.w; if (!w || !w.inf || !this.ready()) return;
    { const E = Sim.E, f = this.feE; if (!E) this.feE = null; else if (!f || Math.hypot(E.x - f.x, E.z - f.z) > E.r * .4 || E.r > f.r * 1.25) { this.feK++; this.feE = { x: E.x, z: E.z, r: E.r }; } }   // the map moved on: fill the lanes again (rdTraffic)
    const e = Sim.eye(p), town = Math.abs(e.z + 20) < Sim.r(320) && e.y < LG + 260;   // e: where the cars are made, the player or the middle of the big map (Sim.E)
    // (a machine of the fields among them comes back with its farmer: the rows wait until it is known who that is, a few seconds at most: 79_farm_folk.js)
    if (this.pend && !(now() - (this.pendT || (this.pendT = now())) < 8000 && this.pend.some(r => r.fk && !FarmFolk.readyKey(r.fk)))) { const rows = this.pend, keep = new Set(rows.map(r => r.tw).filter(Boolean)); this.pend = null; this.pendT = 0; Hitch.relink(rows, rows.map((r, i) => this.revive(r, p, r.tw || keep.has(i + 1)))); }   // (links of the hitch: 78_hitch.js)
    Occ.tick();   // vehicles let in before their land had loaded: checked now that it has (71_occ.js)
    this.cross.length = 0;
    // neighbours live their own lives (see Life); here is the list of those who can be seen
    if (lifeOn(w.opt, 'people')) Life.update(dt, p); else if (Life.fams.size) Life.reset(w);   // the "people" switch of the world
    this.ppl = Life.vis;
    Evt.tick(dt, p);   // events and the reactions of people to them (79_evt.js)
    Folk.update(dt, p, w, lifeOn(w.opt, 'people'));   // the people of cities and villages (77_folk.js)
    Mind.update(dt, p);   // characters: moods, words, toys, dodging cars (79_mind.js)
    this.gather(p); Nav.crowd(dt);   // nobody walks through anybody (71_nav.js)
    for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i]; if (c.mode === 'lane' && (c.x < w.T.rdx0 - 4 || c.x > w.T.rdx1 + 4) && this.rdOut(c)) continue; if ((Math.hypot(c.x - e.x, c.z - e.z) > Sim.r(c.mode === 'route' ? 480 : c.mode === 'ferry' ? 560 : 360) || c.mode === 'lane' && (c.x < w.T.rdx0 - 4 || c.x > w.T.rdx1 + 4)) && c.mode !== 'you' && c.mode !== 'call' && c.mode !== 'cop' && c.mode !== 'fix' && c.mode !== 'farm' && c.mode !== 'taxi' && !c.own && !Veh.has(c, 'roam') && (!Walk.ride || Walk.ride.car !== c)) { this.rdGone(c); this.cars.splice(i, 1); } }
    // cars move after the walkers, the car ahead first, so that the queue keeps its gaps
    this.cars.sort((a, b) => b.x * b.dir - a.x * a.dir);
    // whatever the player stands on carries them along; a bumper that reaches the player pushes them ahead
    const seated = !!Walk.ride, ride = this.ride = seated || Ships.go ? null : this.rideOf(p), ry = ride ? ride.yaw : 0, rl = ride ? Drive.local(ride, p.x, p.z) : null, ry0 = ride ? ride.y + this.topU(ride, p.x, p.z) : 0;
    const N = this.net(); if (N) this.sigT += dt;
    Ferry.update(dt, p);   // the ferry of an island (77_ferry.js)
    Shut.L.length = 0;   // the places where the traffic waits: those who keep them fill the list every frame (79_bascule.js)
    Train.update(dt, p);   // the trains of the railways (79_train.js)
    Coaster.update(dt, p);   // the roller coasters of the funfairs (79_coaster.js)
    Lift.update(dt, p);   // the chairlifts of the snowy slopes and their skis (77_lift.js)
    Mill.update(dt, p);   // the windmills and the wind turbines near the player (77_mill.js)
    Plane.update(dt, p);   // airliners of the timetable and the pilot's plane (77_plane.js)
    Ships.update(dt, p);   // the ships of the sea lines (77_ship.js)
    Bascule.update(dt, p);   // the bascule spans over their lanes (79_bascule.js)
    w.veh = 1;   // for the wheels a small mushroom is no wall: they knock it down (Land.solid, Grass.knock)
    try {
    for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i]; this.whole(c);   // its step begins with numbers (whole())
      if (c.mode !== 'ferry' && c.mode !== 'air' && c.mode !== 'rail' && c.mode !== 'coast' && c.mode !== 'lift' && c.mode !== 'mill' && c.mode !== 'sea' && Drive.tr && Drive.tr.u.car === c) { c.v = 0; continue; }   // it waits while the player climbs in or out
      if (c.mode === 'ferry') Ferry.step(c, dt, p); else if (c.mode === 'rail') Train.step(c, dt, p); else if (c.mode === 'coast') Coaster.step(c, dt, p); else if (c.mode === 'lift') Lift.step(c, dt, p); else if (c.mode === 'mill') Mill.step(c, dt); else if (c.mode === 'air') Plane.step(c, dt); else if (c.mode === 'sea') Ships.step(c, dt); else if (c.mode === 'lane') this.stepCar(c, dt, p); else if (c.mode === 'call') this.stepCall(c, dt, p); else if (c.mode === 'cop') Law.drive(c, dt, p); else if (c.mode === 'taxi') Taxi.drive(c, dt); else if (c.mode === 'fix') { /* the works truck: Fix.update moves it */ } else if (c.mode === 'farm') Farm.drive(c, dt, p); else if (c.mode === 'tow' && Hitch.held(c)) { /* on a winch cable: Hitch.tick drags it */ } else if (c.mode === 'hook') { /* it hangs on the hook of a crane: 79_arm.js moves it */ } else if (c.mode !== 'route') { if (!(c.still && c.empty)) Drive.step(c, dt, p); } else if (!this.stepRoute(c, dt, p) && (!Walk.ride || Walk.ride.car !== c)) { if (c.route.shop) { c.mode = 'lane'; c.route = null; c.goal = null; c.z = TOWN_LANE[1]; c.yaw = Math.PI / 2; c.dir = 1; this.place(c, 1); } else if (!this.rdIn(c)) this.cars.splice(i, 1); } }
    } finally { w.veh = 0; }
    Hitch.tick(dt);   // the winch cables drag what hangs on them (78_hitch.js)
    Slip.tick(dt, p);   // the boats off their trailers (79_slip.js)
    for (const c of this.cars) { Occ.keep(c, c.oq, dt); c.oq = Occ.pose(c); }   // no driver takes its vehicle into blocks, whoever moved it this frame (71_occ.js)
    if (ride) {
      const [nx, nz] = Drive.world(ride, rl[0], rl[1]), moved = Math.hypot(nx - p.x, nz - p.z);
      { const h = this.topU(ride, nx, nz); if (h) p.y += ride.y + h - ry0; }   // up and down with it first (a ship heaving on the waves, a car on its springs)
      Walk.shift(nx - p.x, nz - p.z); p.yaw += ride.yaw - ry; this.offT = 0;
      if (this.rideC !== ride.car && moved > 5 * dt && ride.car.kind !== 'ship') { this.rideC = ride.car; toast((TOWN_EMO[ride.id] || '🚗') + tr(' Поехали! Держись крепче', ' Off we go! Hold on tight'), 1800); }
    } else if ((this.offT += dt) > 1.5) this.rideC = null;
    if (!seated && !Ships.go) for (const c of this.cars) for (const u of c.units) if (this.hitU(u, p.x, p.y, p.z)) {   // (not while led up or down a gangway, 77_ship.js)
      const sg = c.v < 0 ? -1 : 1, fx = Math.sin(u.yaw) * sg, fz = Math.cos(u.yaw) * sg, need = (u.x - p.x) * fx + (u.z - p.z) * fz + u.len / 2 + PW + .02;
      if (need > 0 && need < 3) Walk.shift(fx * need, fz * need);
    }
    Drive.tick(dt, p); this.meet(p); Lamps.tick(dt);   // head lights, brake lights, turn signals (79_lamps.js)
    this.carT -= dt;
    if (N && (this.routeT -= dt) <= 0) { this.routeT = 1.5; this.spawnRoute(e); }
    if ((this.rdN -= dt) <= 0) { this.rdN = Sim.E ? .5 : 1.3; this.rdTraffic(e); }
    if ((this.lotT = (this.lotT || 0) - dt) <= 0) { this.lotT = Sim.E ? .4 : 1.2; this.lots(e); this.shopCars(); }
    else if (Garage.pend) { const g = Garage.pend; Garage.cars(g[0], g[1], e, g[2], g[3], g[4]); }   // a car park being filled goes on every frame, a few cars at a time
    if (this.carT <= 0) { this.carT = 1.6 + this.R() * 2; if (town && this.cars.length < Math.round((Walk.night ? 4 : 9) * (w.T.pop || 1))) this.spawnCar(e); }
  },
  // a door opens when a neighbour walks through it
  near(x, z, y) { for (const c of this.ppl) if (Math.abs(c.x - x) < 6 && Math.abs(c.z - z) < 6 && Math.abs(c.y - y) < 6) return true; return false; },
  // ---- drawing ----
  // the matrix of something drawn here (c.inst.M), model voxels → world: turned by the yaw around the vertical and, for those lying down,
  // tilted back around the feet; the old walk a little bent forward, with shorter and slower steps (79_mind.js: Mind.gaitOf). Returns
  // whether it is that old walk. Also used for the place of a part of a vehicle before it is drawn (63_grip.js: where the hands hold)
  mat(c) {
    const y = c.y + (c.jy || 0), old = c.role === 'o' && !c.inst.legs && !c.tilt, tl = old ? -.05 - .07 * Math.min(1, c.gait) : c.tilt;
    if (c.inst.hip) Side.put(c);   // a person: the side that leads, for the poses of the arms and the feet (63_side.js)
    const M = c.inst.M, s = c.it.model.size, vs = c.it.model.vs || .25, cs = Math.cos(c.yaw) * vs, sn = Math.sin(c.yaw) * vs, hx = s[0] / 2, hz = s[2] / 2, tc = tl ? Math.cos(tl) : 1, ts = tl ? Math.sin(tl) : 0;
    M[0] = cs; M[1] = 0; M[2] = -sn; M[3] = 0; M[4] = sn * ts; M[5] = vs * tc; M[6] = cs * ts; M[7] = 0; M[8] = sn * tc; M[9] = -vs * ts; M[10] = cs * tc; M[11] = 0;
    const ty = c.tp || 0;   // tp: the height of the line it tilts about (a rider leans about the hips, 63_legs.js); the feet otherwise
    M[12] = c.x - (M[0] * hx + M[4] * ty + M[8] * hz); M[13] = y + vs * ty - (M[5] * ty + M[9] * hz); M[14] = c.z - (M[2] * hx + M[6] * ty + M[10] * hz); M[15] = 1;
    // banking in a turn (a dragon in the air): a roll around the line through the rider's seat, bp voxels above the feet and bx to the side
    // of the middle (a car on two wheels rolls about the line of its outer wheels on the ground, Drive.tip)
    if (c.bank) { const bc = Math.cos(c.bank), bs = Math.sin(c.bank), py = c.bp || 0, px = c.bx || 0, x0 = M[0], x2 = M[2], y0 = M[4], y1 = M[5], y2 = M[6], qx = hx + px;
      const wx = M[0] * qx + M[4] * py + M[8] * hz + M[12], wy = M[5] * py + M[9] * hz + M[13], wz = M[2] * qx + M[6] * py + M[10] * hz + M[14];   // the point of the line, which stays
      M[0] = x0 * bc + y0 * bs; M[1] = y1 * bs; M[2] = x2 * bc + y2 * bs; M[4] = y0 * bc - x0 * bs; M[5] = y1 * bc; M[6] = y2 * bc - x2 * bs;
      M[12] = wx - (M[0] * qx + M[4] * py + M[8] * hz); M[13] = wy - (M[1] * qx + M[5] * py + M[9] * hz); M[14] = wz - (M[2] * qx + M[6] * py + M[10] * hz); }
    return old;
  },
  // a rider in a seat sits to the way it goes (Legs.seat): the hips up out of the saddle (rising trot, two-point) and the body leaning
  // forward about them; the feet stay where the vehicle puts them (Grip.hold, 63_legs.js) and the knees take up the rest
  sitTo(o, c, v, t0) {
    if (o.seat == null && o !== Walk.me && !o.gu || !o.inst.hip) { o.tp = 0; return; }
    const S0 = this._seatS || (this._seatS = {}); S0.hip = o.inst.hip; const S = Legs.seat(c, v.v, t0, S0); o.tp = S.up || S.lean ? o.inst.hip : 0; if (!o.tp) return;
    o.y += S.up * (o.it.model.vs || .25) * Math.cos(c.tilt || 0); o.tilt = (o.tilt || 0) + S.lean;
  },
  draw(cam, pass) {
    const _crewP = this._crewP || (this._crewP = [0, 0, 0]);
    const t0 = Anim.t, e = cam.eye; if (!pass) { Grip.reins.length = 0; Grip.fr++; }
    const one = c => {
      const r = Math.max(c.rad, c.ht, c.reach || 0) + 1, d = Math.hypot(c.x - e[0], c.z - e[2]), y = c.y + (c.jy || 0);   // reach: an arm out (79_arm.js)
      if (c === Feed.skip) return;
      const sh = Vis.see(c, d, cam, c.far || 120 + c.rad * 40);   // the one law of sight: no body comes or goes in one frame (71_vis.js); the limit is still the budget of this loop (vis.own)
      if (!sh || !cam.boxVisible(c.x - r, y - 3, c.z - r, c.x + r, y + Math.max(c.ht, c.reach || 0) + 2, c.z + r)) return;
      const old = this.mat(c); if (!pass) Shade.rec(c.inst); if (sh < 1) Vis.put(sh, pass);   // (its box stands in the way of the lamps, 19_shade.js)
      if (c.car && c.it._lp !== null) Lamps.paint(c);   // a vehicle: its lamps as they are now (79_lamps.js)
      c.inst.gait = old ? c.gait * .6 : c.gait; c.inst.roll = c.roll || 0; c.inst.crank = c.crank || 0; c.inst.tack = c.tk >= Grip.fr - 1 ? 1 : 0; Anim.t = (c.sc != null ? c.sc : old ? t0 * .72 : t0) + c.ph; drawInst(c.inst, pass); if (sh < 1) Vis.put(1);   // sc: a clock of its own that runs with the stride (Drive.stride)
    };
    if (!pass) { for (const c of this.ppl) one(c); for (const c of Life.dogs) one(c); for (const c of Life.bags) one(c); for (const c of Folk.list) if (!c.gu) one(c); else { const l0 = c.tilt; this.sitTo(c, c.gu, c.gu, t0); Grip.hold(c.inst, c.gu, c.gn, t0, 1, null); one(c); c.tilt = l0; c.tp = 0; } for (const c of Sport.units) one(c); for (const c of Ball.units) one(c); for (const c of Fire.units) one(c); for (const c of Law.units) one(c); for (const c of Fix.units) one(c); for (const c of Fest.units) one(c); for (const c of Pen.units) if (!c.hide) one(c); for (const c of Ferry.walk) one(c); for (const c of Ppl.show) one(c); Train.each(one); Bascule.each(one); for (const c of Mind.props) one(c); }
    // those inside sit in their seats and ride along (in a car only heads and shoulders show in the windows; on a scooter the second rider
    // stands behind and leans with it): the vehicles here and those of the other players (81_net.js: Net.crewOf)
    // (aboard is asked for every unit and for the bodies of the other players too: who has a crew is a vehicle, a body on foot has neither a crew nor c.veh)
    const aboard = (v, c) => {
      if (pass || v.empty || !c.crew || !c.crew.length) return; const lim = c.veh.ride ? Math.max(150, c.far || 120 + c.rad * 40) : 150; if (Math.hypot(c.x - e[0], c.z - e[2]) >= lim + (v.kind === 'ship' ? c.len / 2 : 0)) return;
      for (const o of c.crew) { if (c.veh.ride) o.far = lim;   /* (who rides in the open, on a motorcycle, a quad, a horse, is seen as far as the mount is) */ if (o.l0 != null) { o.inst.legs = o.l0; o.inst.arms = o.a0; o.l0 = null; } if (v.kind === 'plane') { Plane.seatOf(c, o); if (o.inst.hip) Grip.hold(o.inst, c, o.seat, t0, 1, o); one(o); continue; } const L = o.sl, lk = L ? L[3] * L[3] * (3 - 2 * L[3]) : 0, sx = o.sx + (L ? L[0] * lk : 0), sz = o.sz + (L ? L[2] * lk : 0); const q = Drive.body(c, sz, sx, o.sy + (L ? L[1] * lk : 0), _crewP); o.x = q[0]; o.y = q[1]; o.z = q[2]; o.yaw = c.yaw + (o.ry || 0) + Kick.face(c, o); const tt = o.tilt; o.tilt = (c.tilt || 0) + (tt || 0); this.sitTo(o, c, v, t0); if (!c.veh.sway) { o.bank = c.bank || 0; o.bp = 0; o.bx = 0; } if (o.inst.hip) Grip.hold(o.inst, c, o.seat, t0, 1, o); one(o); o.tilt = tt; o.tp = 0; if (!c.veh.lean) o.bank = 0; } };   // (they ride the body on its springs and its tipping about the line of its outer wheels: Drive.body; the driver's hands on the controls, 63_grip.js)
    if (!pass) for (const c of Fix.props) one(c);   // what the builders put down by the work: a stepladder (79_fix.js)
    // the player's own body: in the third person view, on the neighbours' screens and always as a shadow (seated in a vehicle it is drawn with the crew)
    // the player's own body in the seat, when the camera looks from outside (see the third-person view)
    const meIn = (c, v) => {
      const o = Walk.me, s = Drive.sit, q = Drive.seatP(c, Walk.seat), P = Walk.p, T = Drive.tr;   // climbing in or out it walks between the ground and the seat
      const st = c.veh.st;   // a deck to stand on (a scooter)
      o.x = P.x; o.z = P.z; o.y = st != null && s > .75 ? c.y + (c.jy || 0) + st / 4 : P.y + s * (EYE - (o.inst.hip + 18) / 4); o.inst.legs = s > .75 && st == null ? 1 : 0; o.gait = s > .75 || !T ? 0 : 1;
      o.yaw = s > .75 || !T ? c.yaw + Kick.face(c, o) : T.k === 'in' ? Math.atan2(q[0] - T.at[0], q[2] - T.at[2]) : Math.atan2(T.at[0] - q[0], T.at[2] - q[2]);
      o.bank = (v.bank || 0) * s; o.bp = c.veh.lean ? (c.y - o.y) * 4 : c.veh.sway ? (c.y + (c.jy || 0) + (c.bp || 0) / 4 - o.y) * 4 : o.inst.hip + 18;   // (the eyes ride the body on its springs and its tipping, Drive.hold: the body turns about them)
      const tt = o.tilt; o.tilt = (c.tilt || 0) * s; if (s > .75) this.sitTo(o, c, v, t0); else o.tp = 0;
      const gk = clamp((s - .75) / .25, 0, 1); Grip.hold(o.inst, c, Walk.seat, t0, gk * gk * (3 - 2 * gk), o); one(o); o.bank = 0; o.tilt = tt; o.tp = 0;   // the hands go to the wheel, the bars or the reins as the player sits down (63_grip.js)
    }, meOn = !pass && Walk.ride && Walk.me && Walk.tpOn && Walk.tpOn();
    if (!pass && Net.role) for (const c of Net.bodies()) { const y0 = c.y, l0 = c.tilt; if (c.gu) this.sitTo(c, c.gu, c.gu.car || c.gu, t0); if (c.inst.hip) Grip.hold(c.inst, c.gu, c.gn, t0, c.gu ? 1 : 0, c); one(c); c.y = y0; c.tilt = l0; c.tp = 0; aboard(c.car || c, c); if (meOn && Walk.ride === c) meIn(c, c.car || c); }   // the other players and their vehicles, maybe with me inside (81_net.js)
    // (the view in first person does not draw its own body, so nobody notes the share of it that is shown: it casts its whole shadow. Vis.see
    // gives the light the share the view showed, and without this line the player's shadow was gone: tools/shade.test.mjs)
    { const me = Walk.me; if (!pass && me && !Walk.ride && (Walk.body || cam === Feed.cam || cam.sh)) { const h = Fp.held(me); if (cam.sh && !Walk.body) { me._vs = 1; if (h) h._vs = 1; } one(me); if (h) one(h); } }   // with the tool in the hand that leads (79_fp.js)
    { const L = this.lights(); if (L) for (const l of L) { const u = l.st[this.sigState(l.g)]; u.whole = 1; one(u); } }   // (a state takes the place of the one before it: whole at once, Vis.see)
    if (Law.H) one(Law.H); for (const h of Law.air) one(h);
    for (const c of Art.units.values()) if (!Art.view || Art.view.u !== c) one(c);   // the things lying about (79_art.js; not the telescope one looks through): lenses and jars in the second pass   // the police helicopters (79_law.js): their glass in the second pass
    for (const v of this.cars) for (const c of v.units) {
      one(c);
      aboard(v, c);
      if (!pass && v.empty && c === v && v.route && (v.route.trip || v.route.visit) && v.route.at && Math.hypot(c.x - e[0], c.z - e[2]) < 170) this.afoot(v, c, one);   // its people are out on foot
      if (meOn && Walk.ride === c) meIn(c, v);
    }
    Anim.t = t0;
    // the picnic blankets with what is on them
    for (const i of Life.props) { const sh = Vis.see(i, Math.hypot(i.x - e[0], i.z - e[2]), cam, 160); if (!sh) continue; if (sh < 1) Vis.put(sh, pass); drawInst(i, pass); if (sh < 1) Vis.put(1); }
    for (const i of Folk.gl || []) drawInst(i, pass);   // the doors of the garages (Folk.garTick)
  },
  // a body that was taken away while it was shown, as it stood (Vis.ghosts): its matrix is as its last frame left it
  ghost(c) { const t0 = Anim.t; Anim.t = t0 + (c.ph || 0); drawInst(c.inst, 0); Anim.t = t0; },
  // the leashes are ropes of voxels (79_leash.js); the strings of kites are thin lines
  drawLines(cam) {
    let on = false; const e = cam.eye;
    Leash.draw(cam);
    // the strings of kites (79_mind.js: Mind.strings, [x0, y0, z0, x1, y1, z1] each), white and slightly sagging
    for (const q of Mind.strings) {
      if (Math.hypot(q[0] - e[0], q[2] - e[2]) > 140) continue;
      if (!this.lvao) { this.lvao = gl.createVertexArray(); gl.bindVertexArray(this.lvao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0); }
      if (!on) { on = true; gl.useProgram(PFLAT.p); gl.uniformMatrix4fv(PFLAT.u.uVP, false, cam.vp); gl.bindVertexArray(this.lvao); gl.depthMask(true); }
      gl.uniform4f(PFLAT.u.uColor, .95, .95, .92, 1); const mx = (q[0] + q[3]) / 2, my = (q[1] + q[4]) / 2 - Math.hypot(q[3] - q[0], q[5] - q[2]) * .08, mz = (q[2] + q[5]) / 2;
      gl.uniform3f(PFLAT.u.uOff, q[0], q[1], q[2]); gl.uniform3f(PFLAT.u.uSize, mx - q[0], my - q[1], mz - q[2]); gl.drawArrays(gl.LINES, 0, 2);
      gl.uniform3f(PFLAT.u.uOff, mx, my, mz); gl.uniform3f(PFLAT.u.uSize, q[3] - mx, q[4] - my, q[5] - mz); gl.drawArrays(gl.LINES, 0, 2);
      gl.uniform4f(PFLAT.u.uColor, .78, .16, .14, 1);
    }
    // the reins: from the fists of the riders to the bit, dark leather (63_grip.js)
    if (Grip.reins.length) Grip.lines((ax, ay, az, bx, by, bz) => {
      if (Math.hypot(ax - e[0], az - e[2]) > 90) return;
      if (!this.lvao) { this.lvao = gl.createVertexArray(); gl.bindVertexArray(this.lvao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0); }
      if (!on) { on = true; gl.useProgram(PFLAT.p); gl.uniformMatrix4fv(PFLAT.u.uVP, false, cam.vp); gl.bindVertexArray(this.lvao); gl.depthMask(true); }
      gl.uniform4f(PFLAT.u.uColor, .23, .14, .08, 1); gl.uniform3f(PFLAT.u.uOff, ax, ay, az); gl.uniform3f(PFLAT.u.uSize, bx - ax, by - ay, bz - az); gl.drawArrays(gl.LINES, 0, 2);
    });
    // the winch cables of tow trucks: steel, straight from the pulley to the hook (78_hitch.js)
    Hitch.lines((ax, ay, az, bx, by, bz) => {
      if (Math.hypot(ax - e[0], az - e[2]) > 160) return;
      if (!this.lvao) { this.lvao = gl.createVertexArray(); gl.bindVertexArray(this.lvao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0); }
      if (!on) { on = true; gl.useProgram(PFLAT.p); gl.uniformMatrix4fv(PFLAT.u.uVP, false, cam.vp); gl.bindVertexArray(this.lvao); gl.depthMask(true); }
      gl.uniform4f(PFLAT.u.uColor, .12, .12, .14, 1);
      for (const o of [[0, 0, 0], [.05, 0, 0], [0, .05, 0], [0, 0, .05]]) { gl.uniform3f(PFLAT.u.uOff, ax + o[0], ay + o[1], az + o[2]); gl.uniform3f(PFLAT.u.uSize, bx - ax, by - ay, bz - az); gl.drawArrays(gl.LINES, 0, 2); }
    });
    // the slings of what hangs on the hook of a crane (79_arm.js), steel grey
    Arm.lines((ax, ay, az, bx, by, bz, hose) => {
      if (!this.lvao) { this.lvao = gl.createVertexArray(); gl.bindVertexArray(this.lvao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0); }
      if (!on) { on = true; gl.useProgram(PFLAT.p); gl.uniformMatrix4fv(PFLAT.u.uVP, false, cam.vp); gl.bindVertexArray(this.lvao); gl.depthMask(true); }
      if (hose) { gl.uniform4f(PFLAT.u.uColor, .72, .1, .08, 1); for (const o of [[0, 0, 0], [.06, 0, 0], [0, .06, 0], [0, 0, .06], [.06, .06, .06]]) { gl.uniform3f(PFLAT.u.uOff, ax + o[0], ay + o[1], az + o[2]); gl.uniform3f(PFLAT.u.uSize, bx - ax, by - ay, bz - az); gl.drawArrays(gl.LINES, 0, 2); } return; }   // the hose of a fire engine: thicker, red
      gl.uniform4f(PFLAT.u.uColor, .3, .31, .33, 1); gl.uniform3f(PFLAT.u.uOff, ax, ay, az); gl.uniform3f(PFLAT.u.uSize, bx - ax, by - ay, bz - az); gl.drawArrays(gl.LINES, 0, 2);
    });
    if (on) { gl.depthMask(false); gl.useProgram(PM.p); }
    Law.lines(cam);   // the ropes of a SWAT team and the searchlight of the helicopter
  },
  // ---- tapping: a ray against the "balls" of walkers and cars ----
  // far — only passing traffic, from further away than the hand reaches: a wave that makes it stop (see tap)
  pick(o, d, maxT, far) {
    let best = null, bt = maxT;
    for (const c of far ? [].concat(...this.cars.filter(c => c.mode === 'lane' || c.mode === 'route').map(c => c.units)) : this.ppl.concat(Life.dogs, Folk.list, Fest.units, Pen.units.filter(c => !c.hide), ...this.cars.map(c => c.units))) {
      const r = Math.max(c.rad, c.ht / 2) * .9 + .5, cx = c.x - o[0], cy = c.y + c.ht / 2 - o[1], cz = c.z - o[2], tc = cx * d[0] + cy * d[1] + cz * d[2];
      if (tc < 0 || tc - r > bt) continue;
      const q = cx * cx + cy * cy + cz * cz - tc * tc; if (q > r * r) continue;
      const t = tc - Math.sqrt(r * r - q); if (t < bt) { bt = Math.max(0, t); best = c; }
    }
    return best ? { npc: best, t: bt } : null;
  },
  tap(c) {
    if (c.fest) return Fest.tap(c);   // a street-food cart, its vendor, a street act (79_fest.js)
    if (c.pen) return Pen.tap(c);   // the keeper of a pen or its gate (79_pen.js)
    if (c.kind === 'ferry' || c.kind === 'boat') return Ferry.tap(c);
    if (c.car && c.car.kind === 'ship') return Ships.tap(c.car);   // a ship of the sea lines (77_ship.js)
    if (c.car && c.car.kind === 'train') return Train.tap(c);
    if (c.car && c.car.kind === 'coaster') return Coaster.tap(c.car);
    if (c.car && c.car.res) return Folk.tapCar(c.car);   // a resident's car
    if (c.car && c.car.empty) { const q = this.why(c.car); return toast(q === 0 ? tr('🛒 Хозяева ушли в магазин', '🛒 The owners went shopping') : q === 1 ? tr('💼 Хозяева на работе', '💼 The owners are at work') : tr('🌳 Хозяева гуляют в парке', '🌳 The owners are out for a walk in the park'), 1800); }
    if (c.id === 'dragon') { Sfx.animal('dragon', c); return toast(tr('🐉 Р-р-рау! Садись верхом, полетаем 🔥', '🐉 Rooaar! Climb on, let us fly 🔥'), 1800); }
    // a wave at passing traffic: it stops and waits, so that the player can walk up and get in or take the wheel
    if (c.car && (c.car.mode === 'lane' || c.car.mode === 'route') && !(c.car.hail > 0) && !c.car.call) {
      const k = c.car; k.hail = 12; k.hailT = 0; Net.touch(k); if (k.kind === 'rider' || k.kind === 'wagon') Sfx.play('ui', k); else Horn.toot(k); if (k.kind === 'rider' || k.kind === 'wagon') Sfx.animal('horse', k);
      return toast((TOWN_EMO[k.id] || '🚗') + (k.kind === 'car_bus' ? tr(' Водитель: «Останавливаюсь, заходите!»', ' Driver: “Pulling up, hop in!”') : k.kind === 'rider' || k.kind === 'wagon' ? tr(' «Тпру! Подходите, подвезу»', ' “Whoa! Come over, I will give you a lift”') : k.kind === 'bike' ? tr(' «Торможу! Хотите прокатиться?»', ' “Stopping! Fancy a ride?”') : tr(' Водитель: «Останавливаюсь! Садитесь рядом или за руль»', ' Driver: “Pulling up! Sit next to me or take the wheel”')), 2600);
    }
    if (c.dir) {
      if (c.id === 'horse') { Sfx.animal('horse', c); toast(tr('🐎 Иго-го!', '🐎 Neigh!'), 1400); }
      else if (c.id === 'bicycle') { Sfx.play('bell', c); toast(tr('🚲 Дзынь-дзынь!', '🚲 Ring ring!'), 1400); }
      else { Horn.toot(c.car || c, 2, c); Evt.emit({ k: 'noise', x: c.x, z: c.z }); toast((TOWN_EMO[c.car.id] || '🚗') + tr(' Бип-бип!', ' Beep beep!'), 1400); }
      return;
    }
    if (c.folk) return Folk.tap(c);
    Life.tap(c);
  },
};

// ---- between sessions (see Ent) ----
// 'cars': everything that drives. seed — what the vehicle and its crew follow from (kind is kept too, in case the mix of the traffic changes), then where it is
// and how it moves; mode — an index into TOWN_MODES; you — 0, or 1 + unit * 64 + seat if the player sits in it;
// rs — 0, or 1 + the place on its path for a bus or a car on a trip (see Town.net), rt — 0 for a bus, or 1 + the index of the parking place of the trip;
// own — a piece of furniture the player took for a drive (kind is its item id, sl its colours, vo its height offset); dn — its dents (Dent.row, JSON);
// fk — a machine of the farming year the player took the wheel of (79_farm.js: its key; it goes back to its field when they get out);
// tw, tk, te, tl — on a hitch or a winch cable of the vehicle of row tw − 1 (78_hitch.js: Hitch.row, Hitch.mark).
// A new part of a vehicle's state (a route, a stop, a passenger…) is one more field of the row here.
const TOWN_MODES = ['lane', 'you', 'back', 'park', 'route', 'tow'];
Ent.reg('cars', { v: 1, q: { x: 8, y: 8, z: 8, yaw: 40, v: 4 },
  save() {
    const out = (Town.pend || []).slice(), idx = new Map();
    for (const c of Town.cars) { if (Veh.has(c, 'apart') || (Net.pk && Walk.ride && Walk.ride.car === c)) continue; out.push(Town.row(c)); idx.set(c, out.length);
      for (const u of c.units) if (u.hk && (u.seed != null || u.own)) out.push(Hitch.row(u, idx.get(c))); }   // what is on its hitch comes right after it
    Hitch.mark(out, idx);
    return out;
  },
  load(rows) { Town.pend = rows.length ? rows : null; },
});

// ---------- classes of vehicles: how fast each kind goes, how quickly it gets there and how heavy it is ----------
// One row per class, and everything that moves on wheels takes its numbers from here: the player's driving (78_drive.js), the traffic
// (74_town.js: each driver keeps an own pace below the class top, and the roads have limits of their own, RD_CLS[].vl in 35_roads.js)
// and the crashes (78_crash.js: the energy of a blow is ½·m·v², so twice the speed breaks four times as much, and a bus breaks what
// a golf cart only scratches). Speeds are in cells per second (5 cells = 1 m), the scale of the world: the tops are real speeds squeezed
// so a town of a few hundred metres still works; their order and the gaps between the classes are the real ones.
// top — the top speed, acc — the pull from standstill (cells/s², it fades towards the top), brk — the brakes, m — tonnes with a usual load,
// p — the share of the top a driver of the traffic goes at when the road allows (.85 if not given: pedals, hooves and small engines are kept lower),
// sa — how far the front wheels turn at full lock (radians, .6 if not given): with the wheelbase it gives the smallest turn (73_kin.js),
// nos — nitro, only in the fast ones: [extra pull (share), top speed while it burns (×), seconds a full charge lasts, seconds to refill it].
const VCLS = {
  sport:   { top: 72, acc: 34, brk: 85, m: 1.45, sa: .52, nos: [.9, 1.3, 4, 18] },
  coupe:   { top: 62, acc: 27, brk: 75, m: 1.4, nos: [.7, 1.22, 3.5, 20] },
  cabrio:  { top: 58, acc: 24, brk: 72, m: 1.5, nos: [.6, 1.2, 3, 22] },
  sedan:   { top: 54, acc: 21, brk: 70, m: 1.45 },
  estate:  { top: 52, acc: 19, brk: 70, m: 1.6 },
  hatch:   { top: 50, acc: 20, brk: 70, m: 1.2 },
  suv:     { top: 50, acc: 17, brk: 62, m: 2.2 },
  mini:    { top: 44, acc: 16, brk: 66, m: .95, sa: .68 },
  minivan: { top: 46, acc: 14, brk: 60, m: 1.9 },
  van:     { top: 42, acc: 12, brk: 55, m: 2.4 },
  pickup:  { top: 48, acc: 15, brk: 58, m: 2.2 },
  bigsuv:  { top: 50, acc: 16, brk: 60, m: 2.6 },          // three rows of seats (CAR.body.car_xl)
  suv7:    { top: 50, acc: 17, brk: 64, m: 2.1 },
  estate7: { top: 50, acc: 17, brk: 66, m: 1.9 },
  limo:    { top: 48, acc: 13, brk: 55, m: 3, sa: .5 },     // a stretch limousine: its wheelbase is 6 m, it turns wide
  bigvan:  { top: 40, acc: 11, brk: 52, m: 3 },
  tuk:     { top: 38, acc: 13, brk: 45, m: .45, p: .75, sa: .75 },     // three wheels (CAR.body.car_tri): they tip over in a hard turn (Kin.tip)
  cargo3:  { top: 32, acc: 10, brk: 42, m: .6, p: .75, sa: .7 },
  tri:     { top: 40, acc: 14, brk: 55, m: .5, sa: .65 },
  monster: { top: 46, acc: 22, brk: 48, m: 5, p: .7, sa: .5 },     // a monster truck (CAR.body.car_monster): five tonnes on 1.7 m tyres
  trike:   { top: 62, acc: 30, brk: 70, m: .55, sa: .55, nos: [.6, 1.2, 3, 20] },   // two wheels in front: it does not tip
  truck:   { top: 46, acc: 10, brk: 45, m: 14, sa: .55 },     // the fire engine
  crane:   { top: 34, acc: 6, brk: 40, m: 24, sa: .5 },      // the truck crane: 24 tonnes on three axles, slow to get going
  tow:     { top: 44, acc: 14, brk: 55, m: 4.2, sa: .55 },     // the tow truck (TOW in build/items/71_cars.mjs): what it tows adds its mass (78_hitch.js)
  dump:    { top: 40, acc: 8, brk: 42, m: 12, sa: .55 },     // a dump truck (79_till.js), empty; the snowplough is the same truck
  bus:     { top: 36, acc: 8, brk: 40, m: 12, sa: .7 },      // a 12 m bus turns sharper than a car (its wheelbase is 7 m)
  tractor: { top: 20, acc: 7, brk: 40, m: 4.5, p: .75, sa: .7 },
  combine: { top: 16, acc: 4, brk: 30, m: 14, p: .8, sa: 1 },      // a combine harvester (79_farm.js): 14 t, its steered rear wheels turn as far as 57°, so it turns round inside a plot onto the next strip of 31 cells
  moto:    { top: 66, acc: 34, brk: 75, m: .3, nos: [.8, 1.25, 3, 18] },     // with its rider
  moped:   { top: 38, acc: 14, brk: 50, m: .17, p: .7, sa: .7 },
  escoot:  { top: 26, acc: 10, brk: 40, m: .1, p: .66, sa: .75 },
  kick:    { top: 15, acc: 7, brk: 30, m: .085, p: .7, sa: .8 },
  board:   { top: 20, acc: 6, brk: 16, m: .08, p: .7 },   // a skateboard and roller skates: the top is what pushing gets to, a slope takes them past it (78_glide.js)
  lboard:  { top: 22, acc: 6, brk: 14, m: .09, p: .7 },   // a longboard: the same leg on easier wheels
  skates:  { top: 22, acc: 8, brk: 22, m: .08, p: .7 },
  ski:     { top: 9, acc: 5, brk: 14, m: .09, p: .7 },   // skis: poling on the flat goes slowly, the slope does the rest (78_glide.js)
  sboard:  { top: 5, acc: 3, brk: 16, m: .09, p: .7 },   // a snowboard: a push with the free foot on the flat
  bike:    { top: 26, acc: 10, brk: 45, m: .095, p: .55 },
  quad:    { top: 44, acc: 24, brk: 60, m: .42, p: .6, sa: .55 },
  golf:    { top: 18, acc: 7, brk: 35, m: .5, p: .66, sa: .65 },
  horse:   { top: 34, acc: 22, brk: 70, m: .55, p: .5 },
  unicorn: { top: 38, acc: 24, brk: 70, m: .55, p: .5 },
  camel:   { top: 33, acc: 11, brk: 45, m: .6, p: .5 },     // a little faster than a man runs (31), a little slower than a horse; slow to get going
  cart:    { top: 20, acc: 7, brk: 40, m: .6, p: .65 },      // trailers: only their mass counts
  trailer: { top: 30, acc: 7, brk: 40, m: 1.5 },
  caravan: { top: 30, acc: 7, brk: 40, m: 1.3 },   // a caravan on the ball hitch (78_hitch.js); a teardrop camper weighs half a tonne
  camper:  { top: 30, acc: 7, brk: 40, m: .5 },
  boat_tr: { top: 30, acc: 7, brk: 40, m: .9 },   // a boat trailer with its motorboat (79_slip.js), and without it
  boat_tr0: { top: 30, acc: 7, brk: 40, m: .3 },
  dragon:  { top: 70, acc: 30, brk: 60, m: 3 },
  plane:   { top: 300, acc: 30, brk: 45, m: 40 },   // the airliner (77_plane.js has its own flight model)
};
// the class of a car follows from its body (CAR.body in build/items/71_cars.mjs: the same order)
const VCLS_BODY = { car: ['sedan', 'hatch', 'estate', 'coupe', 'cabrio', 'sport', 'suv'], car_mini: ['mini', 'mini', 'mini'], car_van: ['minivan', 'van', 'van', 'minivan', 'bigvan'], car_pickup: ['pickup', 'pickup', 'pickup'],
  car_xl: ['bigsuv', 'suv7', 'estate7', 'limo'], car_tri: ['tuk', 'cargo3', 'cargo3', 'tri', 'trike'], car_monster: ['monster', 'monster', 'monster'] };
const VCLS_ID = { car_bus: 'bus', car_fire: 'truck', car_tow: 'tow', car_crane: 'crane', tractor: 'tractor', tractor_plow: 'tractor', tractor_mower: 'tractor', combine: 'combine', truck_dump: 'dump', truck_plow: 'dump', motorcycle: 'moto', scooter: 'moped', escooter: 'escoot', kick_scooter: 'kick', skateboard: 'board', longboard: 'lboard', roller_skates: 'skates', ski_pair: 'ski', snowboard: 'sboard', bicycle: 'bike', quad: 'quad', golf_cart: 'golf', horse: 'horse', unicorn: 'unicorn', camel: 'camel', cart_hay: 'cart', trailer_horse: 'trailer', trailer_boat: 'boat_tr', caravan: 'caravan', camper: 'camper', dragon: 'dragon', plane: 'plane', plane_prop: 'plane', plane_sea: 'plane' };
// Off the roads: the go / no-go limits of a class (the slope and the ford, as mobility models rate a vehicle: NRMM), read by the navigator
// when a way has to leave the roads. A low or a long body gives up on a gentler slope and in shallower water, big wheels take more
const VCLS_OFF = (() => { const low = { g: .25, f: 2 }, car = { g: .35, f: 3 }, hi = { g: .5, f: 4 }, O = { car, monster: { g: .7, f: 6 } };
  for (const n of ['sport', 'coupe', 'cabrio', 'limo', 'bus', 'crane', 'dump', 'truck', 'bigvan', 'golf', 'tuk', 'cargo3', 'tri', 'trike']) O[n] = low;
  for (const n of ['suv', 'bigsuv', 'suv7', 'pickup', 'tow', 'tractor', 'combine', 'quad']) O[n] = hi;
  return O; })();
const Vcls = {
  // the class name of one unit: a look of the car generator (u.it.vn), a catalog car (CAR.cat) or a kind of its own
  name(u) {
    const id = u.id, it = u.it;
    if (VCLS_BODY[id]) return VCLS_BODY[id][it && it.vn != null ? CAR.look(id, it.vn)[1] : CAR.cat[id] ? CAR.cat[id][1] : 0] || 'sedan';
    const q = CAR.cat[id]; if (q) return VCLS_BODY[q[0]][q[1]] || 'sedan';
    if (id === 'trailer_boat' && u.inst && u.inst.on) return 'boat_tr0';   // the boat is on the water (79_slip.js)
    return VCLS_ID[id] || 'sedan';
  },
  // the numbers of a whole vehicle: the one in front pulls, whatever it pulls adds its mass and takes from the pull (kept on the vehicle);
  // c.hm — a mass it drags on a taut cable (78_hitch.js). Something on the hitch keeps it below HITCH.top
  get(c) {
    const hm = c.hm || 0; if (c.vc && c.vc.n === c.units.length && c.vc.hm === hm) return c.vc;
    const A = VCLS[this.name(c)]; let m = A.m + hm, hk = 0; for (const u of c.units) if (u !== c) { m += VCLS[this.name(u)].m; if (u.hk) hk = 1; }
    return (c.vc = { n: c.units.length, hm, cls: this.name(c), top: hk ? Math.min(A.top, HITCH.top) : A.top, acc: A.acc * A.m / m, brk: A.brk, m, sa: A.sa || .6, nos: c.units.length === 1 && !hm ? A.nos : null });   // no nitro with a trailer
  },
  // what the vehicle takes off the roads (the navigator's search over the land, Navi.off): { g: the slope it climbs, rise over run, f: the
  // water it fords, cells }. c — a vehicle or the name of a class; a class with no row of its own in VCLS_OFF is an ordinary car
  lim(c) { const n = !c ? '' : typeof c === 'string' ? c : this.get(c).cls; return VCLS_OFF[n] || VCLS_OFF.car; },
  // the energy of a blow, kJ: ½·m·v² with v in m/s
  energy(c, v) { const s = v / 5; return .5 * this.get(c).m * s * s; },
};

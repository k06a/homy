// ---------- what a vehicle is: archetypes instead of lists of names in every system, and the register of everything that moves ----------
// Anton (2026-12-02): no inconsistencies, everything generalised as asked before. A system asks what a thing IS (it floats, it flies, one
// person rides it, it keeps living far from the player), never which name it has: a new vehicle gets its traits here once and every
// system treats it right. Two tables:
//  - VEH: every vehicle by item id and by kind of the street (Town.build kinds), its body and its traits (Veh.has / Veh.body);
//  - MOVERS: every way something moves in the world, the physics and the agent it moves by today, and the target for its body. The rule
//    (docs/ARCHITECTURE.md, "Everything that moves"): one entity pipeline. A plan (the clock, a timetable, a route) says where a thing
//    wants to be; an agent (Pilot for wheels, the helmsman for hulls, the pilot for wings) turns it into the same inputs the player gives;
//    the one physics of the body moves it. A pose set from the clock each frame is a prop, a kinematics of its own is a second physics:
//    both are debt. tools/movers.test.mjs counts the debt and the name checks left in the code (tools/rules/ratchet.json), and the counts
//    may only go down.
// Bodies: wheels (Drive.phys), board (Glide), legs (a mount: Drive.stride; walkers: Walk/Nav), hull (Boat.step), wing (Plane.fly, Drive.fly
// for a dragon), rail (the train along its track), saucer.
// Traits:
//   dry   — never drowns, nobody in it drowns (a hull, a wing, a rail car; a mount wades only under a rider, Drive.steed)
//   solo  — one rider, no doors: one gets on from anywhere next to it
//   steed — an animal one rides (not in front of a wagon: see Drive.steed)
//   towed — has no engine of its own: it is pulled (a trailer, a hay cart)
//   roam  — has its own life far from the player: never dropped by distance (a timetable, a pet that comes back)
//   apart — its own system shares it between players, not the rows of the street traffic
//   fly   — leaves the ground: getting off it in the air one goes on flying
//   unlit — no lamps yet (debt of rule F3 "dark means light")
const VEH_BIT = { dry: 1, solo: 2, steed: 4, towed: 8, roam: 16, apart: 32, fly: 64, unlit: 128, amber: 256, pump: 512, slip: 1024 };
const VEH = {};
(() => {
  const put = (body, tr, ...ids) => { let m = 0; for (const t of tr ? tr.split(' ') : []) { if (!VEH_BIT[t]) throw new Error('VEH: no trait ' + t); m |= VEH_BIT[t]; } for (const id of ids) VEH[id] = { body, m }; };
  put('wheels', '', 'car', 'car_mini', 'car_van', 'car_pickup', 'car_xl', 'car_tri', 'car_monster', 'car_bus', 'car_tow', 'car_police', 'car_ambulance', 'car_icecream', 'car_taxi',
    'tractor', 'tractor_plow', 'tractor_mower', 'truck_dump', 'truck_plow', 'combine', 'quad', 'golf_cart', 'motorcycle', 'scooter',
    'moto', 'golf', 'moped', 'tow', 'dump', 'circus');   // (the second row: kinds of the street, Town.build)
  put('wheels', 'pump', 'car_fire');
  put('wheels', 'amber', 'car_works', 'car_crane');
  put('wheels', 'solo', 'bicycle', 'kick_scooter', 'escooter', 'bike', 'scoot');
  put('wheels', 'towed', 'trailer_horse', 'caravan', 'camper', 'cart_hay', 'wagon');
  put('wheels', 'towed slip', 'trailer_boat');
  put('board', 'solo', 'skateboard', 'longboard', 'roller_skates');
  put('board', '', 'ski_pair', 'snowboard');
  put('board', 'apart', 'ski');   // skis and snowboards on the rack of a lift (77_lift.js): not in the rows of the street
  put('legs', 'steed solo', 'horse', 'unicorn', 'camel', 'rider');   // (dry only under a rider: Drive.steed)
  put('wing', 'dry roam apart fly unlit', 'plane', 'plane_prop', 'plane_sea');
  put('wing', 'dry solo roam apart fly', 'dragon');
  put('hull', 'dry apart', 'boat');
  put('hull', 'dry apart', 'ferry');
  put('hull', 'dry', 'boat_police');
  put('hull', 'dry roam apart', 'ship');
  put('hull', 'dry solo', 'rowboat', 'kayak');
  put('rail', 'dry roam apart', 'train', 'coaster', 'lift', 'mill', 'lift_cab');   // (a chair lift runs on its cable as a train on its rails)
  put('rotor', 'dry fly', 'heli_police');
  put('saucer', 'fly roam apart', 'ufo');
  if (typeof CAR !== 'undefined') for (const id in CAR.cat) if (!VEH[id]) VEH[id] = { body: 'wheels', m: 0 };   // every car of the generator (71_cars.mjs) is a car
})();
const Veh = {
  // the traits of a name, a unit (its item id, its kind, the kind of the vehicle it is part of) or a vehicle of the street
  m(x) {
    if (x == null) return 0; if (typeof x === 'string') { const e = VEH[x]; return e ? e.m : 0; }
    const e = (id) => (id && VEH[id] ? VEH[id].m : 0);
    return e(x.id) | e(x.kind) | (x.it ? e(x.it.id) : 0) | (x.car && x.car !== x ? e(x.car.kind) : 0);
  },
  has(x, t) { const b = VEH_BIT[t]; if (!b) throw new Error('Veh.has: no trait ' + t); return (this.m(x) & b) !== 0; },
  body(x) { if (x == null) return null; if (typeof x === 'string') return VEH[x] ? VEH[x].body : null; for (const k of [x.id, x.kind, x.it && x.it.id, x.car && x.car.kind]) if (k && VEH[k]) return VEH[k].body; return null; },
  drawn(x) { return !!(x && (this.has(x, 'steed') || Array.isArray(x.units) && x.units.some(u => this.has(u, 'steed')))); },
  bus(x) { return !!(x && x.veh && x.veh.stand && this.body(x) === 'wheels'); },
  plane(x) { return !!(x && this.body(x) === 'wing' && !this.has(x, 'solo')); },
  dragon(x) { return !!(x && this.body(x) === 'wing' && this.has(x, 'solo')); },
  ship(x) { return !!(x && this.body(x) === 'hull' && this.has(x, 'roam')); },
  pedal(x) { return !!(x && this.body(x) === 'wheels' && this.has(x, 'solo')); },
  bed(x) { return !!(x && x.veh && x.veh.bed != null); },
};
// The one physics each body moves by (what the player drives with), and what every mover of that body must use
const MOVE_PHYS = { wheels: 'drive', board: 'glide', legs: 'walk', hull: 'boat', wing: 'flight', rotor: 'rotor', rail: 'rail', saucer: 'hover', fins: 'swim' };
// the one agent of each body: what works the controls of anybody of it with the inputs the player has (Anton: repair crews, taxis and
// police obey the rules of every car and person; their own jobs are their agent's goals, not a way round the rules)
const MOVE_AGENT = { wheels: ['pilot'], board: ['pilot'], legs: ['life', 'etho'], hull: ['helm'], wing: ['pilot'], rotor: ['pilot'], rail: ['pilot'], saucer: ['pilot'], fins: ['etho'] };
// Everything that moves. src: the files that make or move it (the test checks that every file that puts something into Town.cars or
// Fauna.list, or places a member of the night life, is named here); mode: its branch of Town.update; phys: what moves it today —
// drive / glide / walk / boat / flight / rail / swim (the one physics of its body), clock (a pose taken from the clock every frame: a prop),
// own (a kinematics of its own), ghost (the shared physics, but through walls); agent: who works its controls (pilot, player, helm, none);
// owner: the thread that brings it onto the pipeline.
const MOVERS = [
  { id: 'player', what: 'whatever the player drives, rides or flies', body: '*', phys: 'drive', agent: 'player', src: ['78_drive.js', '78_drive_board.js', '78_glide.js', '78_hitch.js'], mode: 'you' },
  { id: 'traffic', what: 'cars, bikes, riders and wagons of the street', body: 'wheels', phys: 'drive', agent: 'pilot', src: ['74_town.js', '74_town_spawn.js', '71_occ.js', '71_spawn.js'], mode: 'lane', note: 'every car enters the street through Occ.add (only where it fits)' },
  { id: 'routes', what: 'buses, trips to shops and car parks, the circus caravan, the ice-cream van', body: 'wheels', phys: 'drive', agent: 'pilot', task: 'a line, an errand, a pitch', src: ['74_town.js', '74_town_spawn.js', '79_caravan.js', '79_icevan.js'], mode: 'route', note: 'Pilot + Drive.phys along route paths' },
  { id: 'calls', what: 'the fire engine and the other calls', body: 'wheels', phys: 'drive', agent: 'pilot', task: 'to the call with the siren on', src: ['74_town.js'], mode: 'call' },
  { id: 'parked', what: 'parked and abandoned vehicles, wrecks', body: 'wheels', phys: 'drive', agent: 'none', src: ['74_town.js', '74_town_spawn.js', '78_drive.js', '79_boom.js', '77_lift.js'], mode: 'park', idle: 1, note: 'standing still: nothing to drive' },
  { id: 'taxi', what: 'the taxi called from the map', body: 'wheels', phys: 'drive', agent: 'pilot', task: 'a fare from a mark on the map, or a ride without end (79_cruise.js)', src: ['79_taxi.js', '79_cruise.js'], mode: 'taxi', note: 'Taxi.drive: Pilot.drive + Drive.phys like any car of the traffic' },
  { id: 'police', what: 'police cars', body: 'wheels', phys: 'drive', agent: 'pilot', task: 'patrol, chase, arrest', src: ['79_law.js'], mode: 'cop', note: 'Law.drive: Pilot + Drive.phys, the brakes of its class (Vcls)' },
  { id: 'police_boat', what: 'police boats', body: 'hull', phys: 'boat', agent: 'helm', task: 'chase on the water', src: ['79_law.js', '77_hull.js'], mode: 'cop', note: 'Hull.phys with the helmsman Helm.follow' },
  { id: 'swat', what: 'the police and SWAT helicopters', body: 'rotor', phys: 'rotor', agent: 'pilot', task: 'chase from the air, hover over a hideout, lift the arrested', src: ['79_law.js', '78_rotor.js'], note: 'Rotor.step flown by Rotor.aim' },
  { id: 'works', what: 'the repair crews\' works truck', body: 'wheels', phys: 'drive', agent: 'pilot', task: 'to the broken place and back', src: ['79_fix.js'], mode: 'fix', note: 'Sim.step: Navi route pose in PLAN/COARSE, Pilot.drive + Drive.phys in EXACT' },
  { id: 'tow', what: 'a car dragged on the winch cable', body: 'wheels', phys: 'drive', agent: 'pilot', task: 'towed', src: ['78_hitch.js'], mode: 'tow', note: 'Pilot steering + Drive wheel kinematics along cable tension, Occ.solid clearance' },
  { id: 'folk_cars', what: 'the residents\' own cars driving to work and back', body: 'wheels', phys: 'drive', agent: 'pilot', src: ['77_folk_cars.js'], note: 'Sim.step: Urban.at2 in PLAN/COARSE, Pilot.drive + Drive.phys in EXACT' },
  { id: 'folk_bikes', what: 'residents riding their bicycles', body: 'wheels', phys: 'drive', agent: 'pilot', src: ['77_folk.js'], note: 'Sim.step: clock path in PLAN/COARSE, Pilot.drive + Drive.phys in EXACT' },
  { id: 'farm', what: 'combines, ploughing, sowing and mowing tractors in the fields', body: 'wheels', phys: 'drive', agent: 'pilot', task: 'the field work of the calendar', src: ['79_farm.js'], mode: 'farm', note: 'Farm.drive calls Pilot.go; far ones placed by Farm.put' },
  { id: 'rentals', what: 'kayaks moored at the rental jetties, boats slid off a trailer at a slipway', body: 'hull', phys: 'boat', agent: 'none', src: ['77_rent.js', '79_slip.js'], idle: 1, note: 'moored until somebody takes one (Boat.step)' },
  { id: 'ferry', what: 'the island ferry', body: 'hull', phys: 'boat', agent: 'helm', task: 'the crossings of its timetable', src: ['77_ferry.js', '77_hull.js'], mode: 'ferry', note: 'Hull.phys; Helm.follow near the player, Helm.keep on the plan far away' },
  { id: 'ships', what: 'ships of the sea lines', body: 'hull', phys: 'boat', agent: 'helm', task: 'the sea line', src: ['77_ship.js'], mode: 'sea', note: 'Hull.phys with Helm, as the ferry' },
  { id: 'planes', what: 'airliners of the timetable', body: 'wing', phys: 'flight', agent: 'pilot', task: 'the air timetable', src: ['77_plane.js'], mode: 'air', note: 'Sim.step: Air.pose in PLAN/COARSE, Plane.pilot + flight dynamics in EXACT' },
  { id: 'hooked', what: 'a vehicle hanging on the hook of a truck crane', body: '*', phys: 'hitch', agent: 'none', src: ['79_arm.js'], mode: 'hook', note: 'cargo on the crane boom and rope (79_arm.js)' },
  { id: 'lift', what: 'chair lifts of the ski slopes', body: 'rail', phys: 'rail', agent: 'pilot', task: 'up the slope and round', src: ['77_lift.js'], mode: 'lift', note: 'Sim.step + RailPhys.follow driven by the bull-wheel pilot' },
  { id: 'hoist', what: 'the cars of the lifts in tall buildings', body: 'rail', phys: 'rail', agent: 'pilot', task: 'the calls of the floors, collective control', src: ['77_hoist.js'], mode: 'lift', note: 'Sim.step + RailPhys.drive/step under the controller Hoist.ctl; the counterweight is the grade it feels' },
  { id: 'mill', what: 'windmills, wind pumps and wind turbines', body: 'rail', phys: 'rail', agent: 'pilot', task: 'the rotor on the wind run of the clock, the head into the wind', src: ['77_mill.js', '09_rphys.js'], mode: 'mill', note: 'RailPhys.follow; the miller is its agent' },
  { id: 'coaster', what: 'roller coaster trains of the funfairs', body: 'rail', phys: 'rail', agent: 'pilot', task: 'the lap: tyres, chain and brakes', src: ['79_coaster.js', '09_rphys.js'], mode: 'coast', note: 'RailPhys.follow along the coaster track' },
  { id: 'trains', what: 'trains on the railway loops', body: 'rail', phys: 'rail', agent: 'pilot', task: 'the timetable', src: ['79_train.js'], mode: 'rail', note: 'Train.drive keeps the timetable with throttle and brake (RailPhys.follow)' },
  { id: 'ufo', what: 'flying saucers at night', body: 'saucer', phys: 'hover', agent: 'pilot', task: 'the night visit', src: ['79_ufo.js', '78_hover.js'], note: 'Hover.phys / Hover.seek' },
  { id: 'dragons', what: 'wild and pet dragons in flight', body: 'wing', phys: 'flight', agent: 'pilot', src: ['72_fauna.js', '78_drive_board.js'], note: 'Sim.step: Pilot wing pursuit + Drive.fly' },
  { id: 'animals', what: 'animals walking, running, climbing', body: 'legs', phys: 'walk', agent: 'etho', src: ['72_fauna.js', '72_nest.js', '72_night.js', '72_cavern.js', '79_bloom.js', '79_leash.js', '72_flock.js', '72_herd.js', '79_pen.js'], note: 'Sim.step + Sim.walk steered by Etho and Flock' },
  { id: 'legends', what: 'the creatures of the legends', body: 'legs', phys: 'walk', agent: 'etho', src: ['72_legend.js'], note: 'Sim.step: haunt round in PLAN/COARSE, Etho meeting + Sim.walk in EXACT' },
  { id: 'water_life', what: 'fish, whales, the water life', body: 'fins', phys: 'swim', agent: 'etho', src: ['72_aqua.js'], note: 'Sim.step: route/school in PLAN/COARSE, Etho + Sim.swim in EXACT' },
  { id: 'people', what: 'residents and townsfolk on foot', body: 'legs', phys: 'walk', agent: 'life', src: ['76_life.js', '77_citizen.js', '77_folk.js', '79_fest.js', '79_plaza_life.js'], note: 'Citizen + Sim.step + Sim.walk' },
];
// the debt of a mover: it does not move by the one physics of its body, or it moves and the one agent of its body is not at the controls
// (task: the special job of a mover, carried by its agent as goals and destinations; a task is never a reason for a debt)
const Movers = {
  debt(m) { return m.body !== '*' && (m.phys !== MOVE_PHYS[m.body] || !(m.agent === 'player' || MOVE_AGENT[m.body].includes(m.agent) || m.agent === 'none' && m.idle)); },
  list() { return MOVERS.filter(m => this.debt(m)); },
};

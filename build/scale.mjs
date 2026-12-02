// The scale of the world: one table every size is measured against (tools/scale.test.mjs checks the game against it).
// Units: 1 cell = 20 cm, 1 model voxel = 5 cm (Town.make: a model of 4 voxels per cell). Every number below is in METRES of the game.
//
// The yardstick is the person: an adult is 1.75 m tall with eyes at 1.6 m (the camera), 0.6 m wide at the shoulders and 0.7 m with the
// arms; and the car: 2.1 m wide over the body. Our people are a little stocky (semi-chibi heads), so everything a person or a car has to
// pass through or sit in is WIDE × 1.15 … 1.2 of real life (doors, corridors, lanes, stalls, seats), while HEIGHTS are real (storeys,
// doors, lamps, clearances) and the LENGTHS of vehicles are real × 1 … 1.1. Furniture and animals are real size. Trees are not in it:
// the giant trees stay giant (Anton, 2026-12-01).
//
// A check: { id, what, lo, hi, real, own, todo }. lo / hi — the allowed range in game metres (null = no bound); real — the real-life size
// it comes from (for the reader); own — the part of the game (and the project thread) that owns it; todo — not done yet: the test prints
// it as pending and does not fail until the owner drops the flag (it prints a hint when the value is already in range).
export const CELL = 0.2, VOXEL = 0.05, WIDE = 1.15;
export const YARD = { person: { h: 1.75, eye: 1.6, w: 0.6, arms: 0.7 }, car: { w: 2.1 } };

const C = (id, what, lo, hi, real, own, todo) => ({ id, what, lo, hi, real, own, todo: !!todo });
export const SCALE = [
  // ---- people ----
  C('person.adult.h', 'adult height (PPL.build adult: legs + body + head)', 1.70, 1.80, '1.75', 'people'),
  C('person.tall.h', 'tall adult height', 1.80, 1.95, '1.85-1.90', 'people'),
  C('person.kid.h', 'child height', 1.05, 1.35, '1.1-1.3 (6-8 years)', 'people'),
  C('person.w', 'width of a person with the arms (model)', 0.6, 0.75, '0.5-0.6', 'people'),
  C('player.h', 'player body height (PH)', 1.68, 1.80, '1.75', 'people'),
  C('player.eye', 'player eye height (EYE)', 1.50, 1.65, '1.6', 'people'),
  // ---- vehicles (lengths real × 1 … 1.1, widths × 1.15) ----
  C('car.w', 'car body width (CAR, without mirrors)', 2.0, 2.2, '1.8 × 1.15', 'vehicles'),
  C('car.len', 'saloon or hatchback length', 3.8, 5.0, '4.0-4.9', 'vehicles'),
  C('car_mini.len', 'small car length (a Microlino is 2.5 m)', 2.5, 3.9, '2.5-3.9', 'vehicles'),
  C('car_van.len', 'van length', 4.7, 5.8, '4.7-5.4', 'vehicles'),
  C('car_pickup.len', 'pickup length', 5.0, 5.9, '5.3-5.9', 'vehicles'),
  C('car_xl.len', 'three-row car length (SUV, crossover, estate; a stretch limousine)', 4.7, 8.2, '4.8-5.3; limousine 7-8.5', 'vehicles'),
  C('car_tri.len', 'three-wheeler length (tuk-tuk, cargo trike, three-wheel car)', 2.6, 3.6, '2.6-3.4', 'vehicles'),
  C('car_tri.w', 'three-wheeler width', 1.4, 1.9, '1.3-1.5 × 1.15', 'vehicles'),
  C('car_monster.w', 'monster truck width over the tyres', 3.4, 3.9, '3.6-3.8 (not × 1.15: it is never passed through)', 'vehicles'),
  C('car_monster.tyre', 'monster truck tyre diameter', 1.55, 1.8, '1.68 (66 in)', 'vehicles'),
  C('car_monster.h', 'monster truck height', 2.6, 3.6, '3.0-3.5', 'vehicles'),
  C('bus.len', 'city bus length', 11.0, 12.5, '12', 'vehicles'),
  C('bus.w', 'city bus width', 2.7, 3.0, '2.55 × 1.15', 'vehicles'),
  C('bus.h', 'city bus height', 3.0, 3.4, '3.0-3.2', 'vehicles'),
  C('fire.len', 'fire engine length', 7.5, 9.5, '8-10', 'vehicles'),
  C('fire.w', 'fire engine width', 2.6, 3.0, '2.5 × 1.15', 'vehicles'),
  C('tractor.len', 'tractor length', 3.8, 5.0, '4-5', 'vehicles'),
  C('plane.len', 'airliner length (regional jet)', 26, 34, '30 (E-Jet, A220)', 'planes and airports'),
  C('plane.span', 'airliner wing span', 24, 32, '28', 'planes and airports'),
  C('prop.len', 'turboprop length (regional)', 22, 28, '22.7 (ATR 42), 27.2 (ATR 72)', 'planes and airports'),
  C('prop.span', 'turboprop wing span', 24, 30, '24.6 (ATR 42), 27 (ATR 72)', 'planes and airports'),
  C('sea.len', 'seaplane length (on floats)', 15, 19, '15.8 (Twin Otter), 16.8 on floats', 'planes and airports'),
  C('sea.span', 'seaplane wing span', 18, 23, '19.8 (Twin Otter)', 'planes and airports'),
  C('train.w', 'railway car width', 3.2, 3.6, '2.9-3.0 × 1.15', 'trains'),
  C('train.h', 'railway car height over the rail (a mainline coach: the 3.9 m one looked small beside the player)', 4.1, 4.5, '4.05-4.35', 'trains'),
  C('train.len', 'passenger coach length', 21, 27, '22-26.4', 'trains'),
  C('rail.gauge', 'track gauge', 1.4, 1.7, '1.435', 'trains'),
  C('rail.platform', 'platform height over the rail', 0.55, 1.1, '0.55-0.96', 'trains'),
  // ---- town streets (worlds of the current GENV.gw) ----
  C('street.lane.main', 'lane of a two-way avenue or main street', 3.8, 4.4, '3.5 × 1.15 (1.8 car widths)', 'streets'),
  C('street.lane.side', 'lane of a side street or a one-way lane', 2.8, 4.4, '2.75 × 1.15', 'streets'),
  C('street.lane.village', 'lane of a village street', 2.8, 4.0, '2.5-3.0 × 1.15', 'streets, villages'),
  C('street.parking', 'parking strip along the kerb', 2.4, 3.0, '2.0-2.5', 'streets'),
  C('street.walk', 'sidewalk (where there is one)', 1.2, 4.0, '1.5-3 (two people pass: 1.2)', 'streets'),
  C('street.walk.main', 'sidewalk of an avenue or a main street', 2.0, 4.0, '2.5-4', 'streets'),
  C('street.stall', 'parking stall width (town lots)', 2.8, 3.2, '2.5 × 1.15', 'streets'),
  C('street.stop', 'free kerb at a bus stop (half length)', 6.4, 12, 'the bus (12) + 1 m each way', 'scale'),
  C('lamp.town', 'street lamp of a town street (lowest)', 4.5, 7, '4-6 residential', 'scale'),
  C('lamp.city', 'street lamp of a city avenue (modern)', 7, 11, '8-10', 'scale'),
  C('lamp.village', 'street lamp of a village', 3.5, 6, '3.5-5', 'scale'),
  // ---- roads between towns (RD_CLS) ----
  C('road.track', 'dirt track, whole width', 3.0, 6.0, '3-3.5 (one car); 6 since build 390 (tracks 1.5 times wider: two of the grown cars pass)', 'roads between towns'),
  C('road.lane', 'lane of a 1+1, 2+2 or 3+3 road', 3.8, 4.4, '3.5-3.75 × 1.15', 'roads between towns'),
  C('road.ramp', 'interchange ramp, whole width', 4.6, 6.5, '4-5.5 (one lane + shoulders) × 1.15', 'bridges and interchanges'),
  // ---- bridges, interchanges, tunnels ----
  C('span.level', 'height between the two levels of an interchange', 4.8, 6.5, '4.5-5.0 clear + deck', 'bridges and interchanges'),
  C('span.rail', 'parapet or railing height of a bridge', 1.0, 1.4, '1.0-1.1', 'bridges and interchanges'),
  C('span.foot', 'footbridge or pedestrian deck width', 2.2, 4, '2-3 × 1.15', 'bridges and interchanges'),
  C('tunnel.h', 'road tunnel clear height', 4.6, 6.5, '4.5-5', 'tunnels'),
  C('tunnel.walk', 'walkway beside the lanes in a tunnel (each side)', 0.8, 1.4, '0.75-1.0', 'tunnels'),
  C('underpass.h', 'pedestrian underpass clear height', 2.5, 3.2, '2.5-3', 'tunnels', 1),
  // ---- buildings ----
  C('house.storey', 'house storey, floor to floor', 3.0, 3.6, '2.8-3.2', 'houses'),
  C('house.room', 'house room scale (plan k)', 1.0, 1.3, 'rooms real × 1.0-1.3', 'houses'),
  C('house.corridor', 'house corridor width', 1.2, 1.8, '1.0-1.5 × 1.15', 'houses'),
  C('house.door.w', 'house door opening width', 0.9, 1.3, '0.8-0.9 × 1.15', 'houses'),
  C('house.door.h', 'house door opening height', 2.1, 2.5, '2.0-2.1', 'houses'),
  C('house.stair', 'stair pitch (degrees, not metres)', 25, 38, '30-37°', 'houses'),
  C('house.garage.door.w', 'home garage door width', 2.8, 3.4, '2.4-2.5 × 1.15', 'houses'),
  C('house.garage.door.h', 'home garage door height', 2.2, 2.6, '2.0-2.25', 'houses'),
  C('town.storey', 'town building storey, floor to floor (lowest of the styles)', 3.0, 4.2, '3.0-3.5 (shops 4)', 'town buildings'),
  C('carpark.stall', 'multistorey car park stall width', 2.8, 3.2, '2.5 × 1.15', 'scale'),
  C('carpark.level', 'multistorey car park, deck to deck', 2.8, 3.4, '2.6-3.0', 'scale'),
  // ---- furniture and catalog items (real size) ----
  C('item.door', 'catalog door (opening item)', 2.1, 2.4, '2.0-2.1 tall', 'catalog'),
  C('item.bed_single', 'single bed length', 1.9, 2.3, '2.0-2.1', 'catalog'),
  C('item.bed_double', 'double bed width', 1.4, 1.9, '1.6-1.8', 'catalog'),
  C('item.chair', 'chair height (back)', 0.8, 1.05, '0.85-1.0', 'catalog'),
  C('item.desk', 'desk height', 0.7, 0.8, '0.72-0.76', 'catalog'),
  C('item.fridge', 'fridge height', 1.7, 2.0, '1.8-2.0', 'catalog'),
  C('item.wardrobe', 'wardrobe height', 1.9, 2.3, '2.0-2.2', 'catalog'),
  C('item.bathtub', 'bathtub length', 1.6, 1.9, '1.7-1.8', 'catalog'),
  C('item.sofa3', 'three-seat sofa width', 1.9, 2.4, '2.0-2.3', 'catalog'),
  C('item.bench_seat', 'bench seat height', 0.4, 0.5, '0.45', 'catalog'),
  C('item.street_lamp', 'garden lamp post (catalog)', 2.4, 3.5, '2.5-3', 'catalog'),
  // ---- animals (real size) ----
  C('animal.horse', 'horse height to the top of the head', 1.8, 2.4, '2.0-2.3 (1.6 at the withers)', 'animals'),
  C('animal.cow', 'cow height', 1.3, 1.7, '1.4-1.6', 'animals'),
  C('animal.dog', 'dog height (head)', 0.5, 0.85, '0.6-0.8 (a retriever)', 'animals'),
  C('animal.cat', 'cat height (head, ears)', 0.3, 0.6, '0.35-0.45', 'animals'),
];

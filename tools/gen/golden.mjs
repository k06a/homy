// Golden hashes: every layer of a few fixed worlds, compared with tools/gen/golden.json. The worlds pin every option (the house type too),
// so a new house type, style or option elsewhere leaves them alone; they also pin the generator versions (gh, gl, gw of GENV in
// 75_seed.js): a world made by an older build is grown with the rules of its version, so the hashes of an old version never change.
// A failure names the world and the layer that changed. If the change is meant to be:
//   · a new rule for new worlds: give it a new GENV version (old worlds keep theirs) and add a world with that version below;
//   · a fix that old worlds should get too: bump GEN in 75_save.js if saved worlds must be rebuilt;
//   · the far tiles (levels 2 and 5) are pictures of the land, not the land: a better way to draw them (as the majority colour of
//     build 243) changes them for every world; check that only the far tile layers changed and write the new hashes;
//   then write the new hashes: UPDATE=1 node tools/gen.test.mjs golden   (and say in the release notes what changed for players).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { house, land, fnv, hashArr, colHash, worldHash, instHash } from './lib.mjs';
const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'golden.json');
// one line per world; never edit a line (a changed spec is a new world): add new lines instead
export const WORLDS = [
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 1, gl: 1, gw: 6 },
  { seed: 4242, type: 'japan', site: ['sea', 'cliff'], biome: 'sakura', relief: ['volcano', 'cave'], gh: 1, gl: 1, gw: 6 },
  { seed: 777777, type: 'north', site: ['lake', 'forest', 'mount'], biome: 'snow', way: 'track', gh: 1, gl: 1, gw: 6 },
  { seed: 31337, type: 'villa', site: ['island'], biome: 'tropic', gh: 1, gl: 1, gw: 5 },
  { seed: 9000001, type: 'castle', site: ['town'], biome: 'autumn', nb: 'dense', gh: 1, gl: 1, gw: 3 },
  { seed: 123, type: 'izba', site: ['river', 'forest'], biome: 'meadow', gh: 0, gl: 0, gw: 0 },
  // build 239: GENV gh 2, gl 2, gw 9
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 2, gl: 2, gw: 9 },
  { seed: 5150, type: 'medit', site: ['town', 'sea'], biome: 'desert', nb: 'street', gh: 2, gl: 2, gw: 9 },
  { seed: 8086, type: 'any', site: ['forest', 'lake'], biome: 'autumn', relief: ['rift', 'sink'], gh: 2, gl: 2, gw: 9 },
  // build 242: GENV gh 3, gl 2, gw 10
  { seed: 8086, type: 'any', site: ['forest', 'lake'], biome: 'autumn', relief: ['rift', 'sink'], gh: 3, gl: 2, gw: 10 },
  { seed: 60606, type: 'any', site: ['town', 'cliff'], biome: 'snow', gh: 3, gl: 2, gw: 10 },
  // build 249: GENV gh 3, gl 2, gw 12 (the top 100 kinds of town buildings)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 3, gl: 2, gw: 12 },
  { seed: 5150, type: 'medit', site: ['town', 'sea'], biome: 'desert', nb: 'street', gh: 3, gl: 2, gw: 12 },
  // build 251: GENV gh 4, gl 3, gw 13 (the fixes of tools/gen/known.mjs: villa hip roofs on their walls, trees that hang together, stilt houses in the plan)
  { seed: 1812929753, type: 'pavilion', site: ['sea'], biome: 'tropic', gh: 4, gl: 3, gw: 13 },
  { seed: 144965597, type: 'any', site: ['town', 'forest'], biome: 'tropic', relief: ['cave'], gh: 4, gl: 3, gw: 13 },
  // build 258: GENV gw 14 (squares and parks from independent parts, 38_plaza.js)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 4, gl: 3, gw: 14 },
  { seed: 5150, type: 'medit', site: ['town', 'sea'], biome: 'desert', nb: 'street', gh: 4, gl: 3, gw: 14 },
  // build 281: GENV gw 16 (roads and footpaths keep their corridors through towns: no house stands on a road)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 4, gl: 3, gw: 16 },
  { seed: 8080, type: 'any', site: ['forest', 'lake'], biome: 'autumn', gh: 4, gl: 3, gw: 16 },
  // build 293: GENV gh 5, gl 4, gw 18 (rooms half as big again in width, depth and height: 40_house.js HM_XL)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', outs: ['shed', 'glass'], gh: 5, gl: 4, gw: 18 },
  { seed: 31337, type: 'villa', site: ['island'], biome: 'tropic', floors: 2, gh: 5, gl: 4, gw: 18 },
  // build 297: GENV gw 19 (village streets two cars wide, villages 6% wider; bandstand roofs without gaps)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 5, gl: 4, gw: 19 },
  { seed: 182254764, type: 'any', site: ['river', 'town'], biome: 'snow', relief: ['canyon', 'cave', 'volcano', 'rift', 'sink'], way: 'track', gh: 5, gl: 4, gw: 19 },
  // build 307: GENV gw 21 (cars 25% wider, streets grown for them: 34_settle.js CAR_GW)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 5, gl: 4, gw: 21 },
  // build 317: GENV gh 6, gl 5, gw 22 (houses true to the scale of the person: 3.0 m ceilings, 1.0 × 2.2 m doors, stairs of 40 cm treads, 40_house.js HM_REAL)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', outs: ['shed', 'glass'], gh: 6, gl: 5, gw: 22 },
  { seed: 31337, type: 'villa', site: ['island'], biome: 'tropic', floors: 2, gh: 6, gl: 5, gw: 22 },
  // build 319: GENV gw 23 (railways: loops of track past the towns, stations, bridges and level crossings, 35_track.js)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 6, gl: 5, gw: 23 },
  { seed: 5150, type: 'medit', site: ['town', 'sea'], biome: 'desert', nb: 'street', gh: 6, gl: 5, gw: 23 },
  // build 322: GENV gw 24 (villages grow along their streets and the land instead of filling a disc: 34_vill.js)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 6, gl: 5, gw: 24 },
  { seed: 20261160, type: 'any', site: ['town'], biome: 'meadow', gh: 6, gl: 5, gw: 24 },
  // build 323: GENV gw 25 (street lamps, bus stop kerbs and multistorey car parks on the scale of the person, 34_settle.js SCL_GW)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 6, gl: 5, gw: 25 },
  { seed: 5150, type: 'medit', site: ['town', 'sea'], biome: 'desert', nb: 'street', gh: 6, gl: 5, gw: 25 },
  // build 325: GENV gh 7, gl 6, gw 26 (door openings 1.2 × 2.4 m, a garage door a van gets through: 40_house.js HM_R7)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', outs: ['shed', 'glass'], extras: ['furnish', 'garage'], gh: 7, gl: 6, gw: 26 },
  { seed: 31337, type: 'villa', site: ['island'], biome: 'tropic', floors: 2, gh: 7, gl: 6, gw: 26 },
  // build 327: GENV gw 27 (roads between settlements built for the grown cars: 35_roads.js RDW_GW)
  { seed: 20261139, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 7, gl: 6, gw: 27 },
  // build 332: GENV gw 28 (every lane of a village street at least 14 cells: 34_settle.js VLN_GW)
  { seed: 20261160, type: 'any', site: ['town'], biome: 'meadow', gh: 7, gl: 6, gw: 28 },
  // build 337: GENV gw 31 (town storeys 3.6 m floor to floor instead of 2.6-3.0 m, windows with them: 34_settle.js TALL_GW)
  { seed: 5150, type: 'medit', site: ['town', 'sea'], biome: 'desert', nb: 'street', gh: 7, gl: 6, gw: 31 },
  { seed: 20261133, type: 'cottage', site: ['town', 'cliff', 'sea'], biome: 'meadow', gh: 7, gl: 6, gw: 31 },
  // build 352: GENV gw 32 (the home street with two lanes of about 4 m: 31_terrain.js HOME_GW)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 7, gl: 6, gw: 32 },
  { seed: 31337, type: 'villa', site: ['island'], biome: 'tropic', gh: 7, gl: 6, gw: 32 },
  // build 354: GENV gw 33 (the road to town and the avenue with lanes of about 4 m: 31_terrain.js LINK_GW)
  { seed: 5150, type: 'medit', site: ['town', 'sea'], biome: 'desert', nb: 'street', gh: 7, gl: 6, gw: 33 },
  { seed: 20261133, type: 'cottage', site: ['town', 'cliff', 'sea'], biome: 'meadow', gh: 7, gl: 6, gw: 33 },
  // build 355: GENV gh 8, gw 34 (house plans graded by the critic of 42_plan.js; the neighbours too: PLAN_GW)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 8, gl: 6, gw: 34 },
  { seed: 31337, type: 'villa', site: ['island'], biome: 'tropic', gh: 8, gl: 6, gw: 34 },
  // build 356: GENV gh 9, gw 36 (the Dubai villa: 40_house.js gulf, 41_villa.js GU; the neighbours by GULF_GW)
  { seed: 20261202, type: 'gulf', site: ['town'], biome: 'desert', gh: 9, gl: 6, gw: 36 },
  // build 363: GENV gw 37 (a door behind a porch stays at the front, a village house faces the street of its slot: 34_settle.js PRC_GW)
  { seed: 20261160, type: 'any', site: ['town'], biome: 'meadow', gh: 9, gl: 6, gw: 37 },
  // build 368: GENV gw 38 (the island bridge deck over the whole width of the street, a level street exactly at LG: 31_terrain.js BRG_GW)
  { seed: 5, type: 'any', site: ['island'], biome: 'meadow', gh: 9, gl: 6, gw: 38 },
  { seed: 123, type: 'any', site: ['river'], biome: 'meadow', gh: 9, gl: 6, gw: 38 },
  // build 370: GENV gw 39 (house insides to the person: stair strings and railings, the way in through the door, bedrooms the size of their bed: 49_dwell.js DW2_GW)
  { seed: 20261139, type: 'cottage', site: ['forest'], biome: 'meadow', gh: 9, gl: 6, gw: 39 },
  { seed: 20261133, type: 'cottage', site: ['town', 'cliff', 'sea'], biome: 'meadow', gh: 9, gl: 6, gw: 39 },
  // build 374: GENV gw 40 (kayak rentals by rivers and lakes: 35_rent.js RENT_GW)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 6, gw: 40 },
  { seed: 3, type: 'cottage', site: ['river'], biome: 'meadow', gh: 9, gl: 6, gw: 40 },
  // build 377: GENV gw 41 (the farming year: fields by the world clock, 79_farm.js FARM_GW; a golden world is made at clock 0);
  //   build 382 redrew it (hay meadows and straw bales, a field's picture by its step: fields are drawn by the clock, nothing of them is saved)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 6, gw: 41 },
  // build 380: GENV gw 42 (the road to town climbs evenly to a high or near town: 31_terrain.js GRADE_GW); 20261139 had a wall of 10 cells on it
  { seed: 20261139, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 6, gw: 42 },
  { seed: 20546223, type: 'medit', site: ['town', 'river'], biome: 'autumn', gh: 9, gl: 6, gw: 42 },
  // build 383: GENV gw 43 (odds and ends of the land, 33_odds.js)
  { seed: 11077, type: 'cottage', site: ['mount', 'lake'], biome: 'snow', gh: 9, gl: 6, gw: 43 },
  { seed: 22066, type: 'japan', site: ['sea'], biome: 'sakura', gh: 9, gl: 6, gw: 43 },
  // build 384: GENV gl 7 (a skateboard and roller skates lie about the lot: 45_furnish.js GLIDE_GL)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', extras: ['furnish', 'garage'], gh: 9, gl: 7, gw: 43 },
  // build 386: GENV gw 44 (house insides planned with the plan critic: the L round the stairs, kitchen-diners, cottage rooms: 49_dwell.js DW3_GW)
  { seed: 20261133, type: 'cottage', site: ['town', 'cliff', 'sea'], biome: 'meadow', gh: 9, gl: 7, gw: 44 },
  { seed: 7, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 7, gw: 44 },
  // build 389: GENV gw 46 (no road steeper than a car climbs, crests and dips rounded to a vertical curve: 35_span.js CLIMB_GW, Span.vc)
  { seed: 20261129, type: 'cottage', site: ['town'], biome: 'snow', gh: 9, gl: 7, gw: 46 },
  { seed: 123456, type: 'any', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 7, gw: 46 },
  // build 445: GENV gw 62 (sports grounds: yards of blocks, beach volleyball courts, the stadium track, meadows for games: 79_sport.js SPORT_GW)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  // build 390: GENV gw 47 (dirt tracks and footpaths 1.5 times wider: 31_terrain.js TRK_GW, 35_roads.js RD_W2)
  { seed: 777777, type: 'north', site: ['lake', 'forest', 'mount'], biome: 'snow', way: 'track', gh: 9, gl: 7, gw: 47 },
  { seed: 20261139, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 7, gw: 47 },
  // build 404: GENV gw 50 (the roads of a snowy land under a cell of fresh snow, near and in the far tiles: 31_terrain.js SNOWRD_GW)
  { seed: 60606, type: 'any', site: ['town', 'cliff'], biome: 'snow', gh: 9, gl: 7, gw: 50 },
  // GENV gl 8, gw 51 (strands hang right under a leaf: 33_species.js HANG_GW)
  { seed: 144965597, type: 'any', site: ['town', 'forest'], biome: 'tropic', relief: ['cave'], gh: 9, gl: 8, gw: 51 },
  { seed: 144965597, type: 'any', site: ['sea', 'island'], biome: 'tropic', relief: ['canyon', 'cave', 'volcano', 'rift', 'sink'], way: 'highway', gh: 9, gl: 8, gw: 51 },
  // GENV gw 52 (sea ports with piers and dredged basins: 38_port.js PORT_GW)
  { seed: 11, type: 'any', site: ['town', 'sea'], biome: 'meadow', gh: 9, gl: 8, gw: 52 },
  // build 414: GENV gw 53 (a roller coaster round the inside of the fence of a funfair: 79_coaster.js COAST_GW; tools/coaster.test.mjs)
  { seed: 7, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 8, gw: 53 },
  // build 430: GENV gw 56 (interchanges planned by nodes, roads into a city along a radius, forks of parallel roads: 35_span.js Xplan, 35_roads.js)
  { seed: 99, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 8, gw: 56 },
  { seed: 123456, type: 'any', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 8, gw: 56 },
  // build 431: GENV gw 57 (town sites and road lines read the land without the lava flows: 31_terrain.js SITE_GW, Terr.natC; tools/cone.test.mjs)
  { seed: 777, type: 'any', site: ['town', 'mount'], biome: 'meadow', relief: ['volcano', 'canyon'], gh: 9, gl: 8, gw: 57 },
  // GENV gw 59 (the police holding cell four times the floor: 47_venue.js JAIL_GW)
  { seed: 20261129, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 8, gw: 59 },
  // build 442: GENV gw 60 (venue floor plans: back of house, ways of the people, the café counter and tables: 47_vplan.js VPLAN_GW)
  { seed: 20261139, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 8, gw: 60 },
  { seed: 4242, type: 'any', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 8, gw: 60 },
  // GENV gw 61 (a railway loop stays in its towns' box, RL_REACH): Anton's desert scene of 2026-12-02 (tools/cone.test.mjs ring)
  { seed: 20261202, type: 'any', site: ['town'], biome: 'desert', gh: 9, gl: 8, gw: 61 },
  // build 446: GENV gw 63 (chairlifts on snowy slopes and their pistes: 35_ski.js SKI_GW; tools/ski.test.mjs, tools/lift.test.mjs)
  { seed: 4242, type: 'north', site: ['mount'], biome: 'snow', gh: 9, gl: 8, gw: 63 },
  // build 451: GENV gw 64 (seaplane docks off the shore of island villages and port towns: 38_dock.js DOCK_GW; tools/dock.test.mjs)
  { seed: 11, type: 'any', site: ['town', 'sea'], biome: 'meadow', gh: 9, gl: 8, gw: 64 },
  // build 453: GENV gw 65 (a stair down the cliff behind the lots: 35_stair.js STAIR_GW)
  { seed: 4242, type: 'japan', site: ['lake', 'cliff'], biome: 'sakura', gh: 9, gl: 8, gw: 65 },
  { seed: 20261204, type: 'any', site: ['cliff', 'island'], biome: 'meadow', gh: 9, gl: 8, gw: 65 },
  // build 454: GENV gw 66 (towns grow: 34_weave.js WEAVE_GW, the manhole ladder stile 35_under.js UG_LADDER_GW; tools/weave.test.mjs)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 8, gw: 66 },
  { seed: 5150, type: 'medit', site: ['town', 'sea'], biome: 'desert', nb: 'street', gh: 9, gl: 8, gw: 66 },
  // build 465: GENV gw 69 (boats moored over open water for the whole hull, no rentals on frozen rivers: Terr.moor, MOOR_GW)
  { seed: 2771481607, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 8, gw: 69 },
  { seed: 2285500403, type: 'cottage', site: ['river', 'forest'], biome: 'snow', gh: 9, gl: 8, gw: 69 },
  // build 466: GENV gw 70 (field plots clear of rocks, trees and their crowns, lairs and water, no steeper than 0.3, the machines' way inside each plot, whole bales: 79_farm.js FARM_HL_GW, 31_terrain.js onField)
  { seed: 5, type: 'cottage', site: ['lake'], biome: 'meadow', gh: 9, gl: 8, gw: 70 },
  // build 468: GENV gw 71 (roads without steps: the height across bends, Span.along; forks on the greater road's profile, Span.sib; ramps
  // under snow, SHSNOW_GW; markings as pixel lines, Roads.px; bridge decks as ramps, Span.ramp, SPD_GW): the desert scene of 2026-12-02
  // again, and a snowy one for the snow on the ramps
  { seed: 20261202, type: 'any', site: ['town'], biome: 'desert', gh: 9, gl: 8, gw: 71 },
  { seed: 4242, type: 'north', site: ['mount'], biome: 'snow', gh: 9, gl: 8, gw: 71 },
];
export function layers(W, spec) {
  const out = {}, h = house(W, spec);
  out.house = worldHash(h.lot).hex(); out.furniture = instHash(h.lot).hex();
  const w = land(W, spec, h), L = w.L, T = L.T;
  { const f = fnv(); for (let z = -2000; z <= 2000; z += 125) for (let x = -2000; x <= 2000; x += 125) f(Math.round(T.at(x, z) * 8)); out.terrain = f.hex(); }
  { const f = fnv(); for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) colHash(L, x, z, f); out['land at home'] = f.hex(); }
  { const f = fnv(); for (let z = 0; z < 2; z++) for (let x = 0; x < 2; x++) colHash(L, 200 + x, -150 + z, f); out['land in the wild'] = f.hex(); }
  for (const k of [2, 5]) { const st = 2 << k, d = L.lodData(1, -1, 32 * st, st, Math.max(1, st >> 1), 0), f = fnv(); for (const b of [d.buf, d.sbuf, d.gbuf]) if (b) hashArr(new Uint8Array(b.buffer || b), f); out['far tile level ' + k] = f.hex(); }
  const town = W.Settle.over(T, -3000, -3000, 3000, 3000, []).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
  if (town) { const P = W.Settle.plan(L, town), f = hashArr(P.m); for (const b of P.bld) for (const v of b.vols) { f(v.x0); f(v.z0); f(v.x1); f(v.z1); f(v.y0); f(v.h); } out['town ' + town.style] = f.hex();
    const f2 = fnv(); for (let z = 0; z < 2; z++) for (let x = 0; x < 2; x++) colHash(L, Math.floor(town.x / 16) + x, Math.floor(town.z / 16) + z, f2); out['land in the town'] = f2.hex(); }
  if (W.Roads.ok(T)) { const N = T._rn || W.Roads.init(T), f = fnv(); for (let gz = -3; gz <= 3; gz++) for (let gx = -3; gx <= 3; gx++) for (const e of W.Roads.own(T, N, gx, gz)) { for (const c of e.key) f(c.charCodeAt(0)); f(e.cls); } out.roads = f.hex(); }
  return out;
}
export async function run(R, W) {
  const gold = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {}, now = {}, upd = !!process.env.UPDATE, add = process.env.UPDATE === 'new';
  // UPDATE=new: only make the hashes of worlds that have none yet (a new GENV world), the others stay as they are and are not checked
  for (const spec of WORLDS) {
    const k0 = JSON.stringify(spec); if (add && gold[k0]) { now[k0] = gold[k0]; continue; }
    const k = k0, got = now[k] = layers(W, spec), was = gold[k];
    if (!was) { R.ok(upd, `${k}: no golden hashes yet: UPDATE=1 node tools/gen.test.mjs golden`); continue; }
    for (const [layer, v] of Object.entries(got)) R.ok(upd || was[layer] === v, () => `${k}: ${layer} changed (${was[layer] || 'none'} → ${v})`);
    for (const layer of Object.keys(was)) R.ok(upd || layer in got, `${k}: ${layer} is gone`);
    if (upd) for (const [layer, v] of Object.entries(got)) if (was[layer] !== v) R.log(`updated: ${k} ${layer} ${was[layer] || 'none'} → ${v}`);
  }
  if (upd) { fs.writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n'); R.log('written ' + path.relative(process.cwd(), FILE)); }
  else if (R.fails.length) R.log('if the change is meant to be, see the head of tools/gen/golden.mjs; then UPDATE=1 node tools/gen.test.mjs golden');
}

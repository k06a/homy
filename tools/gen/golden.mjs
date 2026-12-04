// Golden hashes: every layer of a few fixed worlds, compared with tools/gen/golden.json. The worlds pin every option (the house type too),
// so a new house type, style or option elsewhere leaves them alone; they also pin the generator versions (gh, gl, gw of GENV in
// 75_seed.js): a world made by an older build is grown with the rules of its version, so the hashes of an old version never change
// while its rules are kept. Old rules are not kept for ever (docs/ARCHITECTURE.md "Generator version floor"): when GFLOOR is raised, the
// worlds below it leave this list, and each of them that is not here already comes back once with the current numbers (what Seed.lift
// makes of it), its hashes written by the code BEFORE the collapse: the same hashes after it prove the collapse kept the current rules.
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
// one line per world; never edit a line (a changed spec is a new world): add new lines instead (only the floor takes lines away)
export const WORLDS = [
  // the floor gw 60 (build 468): the worlds of the older builds below it, lifted to the numbers of build 445 (gh 9, gl 8, gw 62)
  { seed: 4242, type: 'japan', site: ['sea', 'cliff'], biome: 'sakura', relief: ['volcano', 'cave'], gh: 9, gl: 8, gw: 62 },
  { seed: 777777, type: 'north', site: ['lake', 'forest', 'mount'], biome: 'snow', way: 'track', gh: 9, gl: 8, gw: 62 },
  { seed: 31337, type: 'villa', site: ['island'], biome: 'tropic', gh: 9, gl: 8, gw: 62 },
  { seed: 9000001, type: 'castle', site: ['town'], biome: 'autumn', nb: 'dense', gh: 9, gl: 8, gw: 62 },
  { seed: 123, type: 'izba', site: ['river', 'forest'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  { seed: 5150, type: 'medit', site: ['town', 'sea'], biome: 'desert', nb: 'street', gh: 9, gl: 8, gw: 62 },
  { seed: 8086, type: 'any', site: ['forest', 'lake'], biome: 'autumn', relief: ['rift', 'sink'], gh: 9, gl: 8, gw: 62 },
  { seed: 60606, type: 'any', site: ['town', 'cliff'], biome: 'snow', gh: 9, gl: 8, gw: 62 },
  { seed: 1812929753, type: 'pavilion', site: ['sea'], biome: 'tropic', gh: 9, gl: 8, gw: 62 },
  { seed: 144965597, type: 'any', site: ['town', 'forest'], biome: 'tropic', relief: ['cave'], gh: 9, gl: 8, gw: 62 },
  { seed: 8080, type: 'any', site: ['forest', 'lake'], biome: 'autumn', gh: 9, gl: 8, gw: 62 },
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', outs: ['shed', 'glass'], gh: 9, gl: 8, gw: 62 },
  { seed: 31337, type: 'villa', site: ['island'], biome: 'tropic', floors: 2, gh: 9, gl: 8, gw: 62 },
  { seed: 182254764, type: 'any', site: ['river', 'town'], biome: 'snow', relief: ['canyon', 'cave', 'volcano', 'rift', 'sink'], way: 'track', gh: 9, gl: 8, gw: 62 },
  { seed: 20261160, type: 'any', site: ['town'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', outs: ['shed', 'glass'], extras: ['furnish', 'garage'], gh: 9, gl: 8, gw: 62 },
  { seed: 20261139, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  { seed: 20261133, type: 'cottage', site: ['town', 'cliff', 'sea'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  { seed: 20261202, type: 'gulf', site: ['town'], biome: 'desert', gh: 9, gl: 8, gw: 62 },
  { seed: 5, type: 'any', site: ['island'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  { seed: 123, type: 'any', site: ['river'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  { seed: 20261139, type: 'cottage', site: ['forest'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  { seed: 3, type: 'cottage', site: ['river'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  { seed: 20261139, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  { seed: 20546223, type: 'medit', site: ['town', 'river'], biome: 'autumn', gh: 9, gl: 8, gw: 62 },
  { seed: 11077, type: 'cottage', site: ['mount', 'lake'], biome: 'snow', gh: 9, gl: 8, gw: 62 },
  { seed: 22066, type: 'japan', site: ['sea'], biome: 'sakura', gh: 9, gl: 8, gw: 62 },
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', extras: ['furnish', 'garage'], gh: 9, gl: 8, gw: 62 },
  { seed: 7, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  { seed: 20261129, type: 'cottage', site: ['town'], biome: 'snow', gh: 9, gl: 8, gw: 62 },
  { seed: 123456, type: 'any', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  { seed: 144965597, type: 'any', site: ['sea', 'island'], biome: 'tropic', relief: ['canyon', 'cave', 'volcano', 'rift', 'sink'], way: 'highway', gh: 9, gl: 8, gw: 62 },
  { seed: 11, type: 'any', site: ['town', 'sea'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  { seed: 99, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  { seed: 777, type: 'any', site: ['town', 'mount'], biome: 'meadow', relief: ['volcano', 'canyon'], gh: 9, gl: 8, gw: 62 },
  { seed: 20261129, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
  // build 442: GENV gw 60 (venue floor plans: back of house, ways of the people, the café counter and tables: 47_vplan.js)
  { seed: 20261139, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 8, gw: 60 },
  { seed: 4242, type: 'any', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 8, gw: 60 },
  // GENV gw 61 (a railway loop stays in its towns' box, RL_REACH): Anton's desert scene of 2026-12-02 (tools/cone.test.mjs ring)
  { seed: 20261202, type: 'any', site: ['town'], biome: 'desert', gh: 9, gl: 8, gw: 61 },
  // build 445: GENV gw 62 (sports grounds: yards of blocks, beach volleyball courts, the stadium track, meadows for games: 79_sport.js SPORT_GW)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 8, gw: 62 },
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
  // a city with manholes in its middle columns (35_under.js UG_LADDER_GW: the stile of a shaft ladder); written by main's code of build 458
  { seed: 144965597, site: ['sea', 'island'], biome: 'tropic', relief: ['canyon', 'cave', 'volcano', 'rift', 'sink'], way: 'highway', gh: 9, gl: 8, gw: 66 },
  // build 468: GENV gl 9 (the big trees of a lot on sites from the lot seed: 40_house.js LOTTREE_GL; tools/layers.test.mjs)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 9, gw: 66 },
  { seed: 4242, type: 'villa', site: ['lake'], biome: 'tropic', gh: 9, gl: 9, gw: 66 },
  // build 465: GENV gw 69 (boats moored over open water for the whole hull, no rentals on frozen rivers: Terr.moor, MOOR_GW)
  { seed: 2771481607, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 8, gw: 69 },
  { seed: 2285500403, type: 'cottage', site: ['river', 'forest'], biome: 'snow', gh: 9, gl: 8, gw: 69 },
  // build 466: GENV gw 70 (field plots clear of rocks, trees and their crowns, lairs and water, no steeper than 0.3, the machines' way inside each plot, whole bales: 79_farm.js FARM_HL_GW, 31_terrain.js onField)
  { seed: 5, type: 'cottage', site: ['lake'], biome: 'meadow', gh: 9, gl: 8, gw: 70 },
  // build 469: GENV gw 72 (estates: villages that are one estate, small estates inside towns, 37_estate.js)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 8, gw: 72 },
  { seed: 777777, type: 'north', site: ['lake', 'forest', 'mount'], biome: 'snow', way: 'track', gh: 9, gl: 8, gw: 72 },
  // build 487: GENV gw 78 (real sizes: 79_bldg.js REAL_GW, SPR, BLDG_RL; real goals, hoops, nets, seat rows, pools and bowling lots; tools/scale.test.mjs)
  { seed: 20261139, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 9, gw: 78 },
  { seed: 6767, type: 'any', site: ['town', 'lake'], biome: 'meadow', gh: 9, gl: 9, gw: 78 },
  // build 482: GENV gw 77 (roads without steps: the height across bends, Span.along; forks on the greater road's profile, Span.sib; ramps
  // under snow, SHSNOW_GW; markings as pixel lines, Roads.px; bridge decks as ramps, Span.ramp, SPD_GW): the desert scene of 2026-12-02
  // again, and a snowy one for the snow on the ramps
  { seed: 20261202, type: 'any', site: ['town'], biome: 'desert', gh: 9, gl: 9, gw: 77 },
  { seed: 4242, type: 'north', site: ['mount'], biome: 'snow', gh: 9, gl: 9, gw: 77 },
  // GENV gw 79 (towns to the measure of real small towns: fewer, narrower streets, a house on a street, roads reach the streets; 34_weave.js WVS_GW)
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 9, gw: 79 },
  { seed: 5150, type: 'medit', site: ['town', 'sea'], biome: 'desert', nb: 'street', gh: 9, gl: 9, gw: 79 },
  // build 488: GENV gw 80 (railway lines from town to town with termini, double track and block signals: 35_track_net.js LN_GW; tools/rline.test.mjs)
  { seed: 20261129, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 9, gw: 80 },
  { seed: 123456, type: 'any', site: ['town', 'forest'], biome: 'autumn', gh: 9, gl: 9, gw: 80 },
  // GENV gw 81 (the bed of a railway keeps the width of the segment a point is nearest to, 35_span.js SPW_GW: the land beside the ends of
  // a station hall is level again; tools/bed.test.mjs): the world whose border showed it to tools/seam.test.mjs
  { seed: 5, type: 'cottage', site: ['town', 'lake'], biome: 'meadow', gh: 9, gl: 9, gw: 81 },
  // GENV gw 82 (the water of the world is what the land holds: 31_terrain.js WL_EVEN_GW, CUT_DRY_GW, BROOK_GW; a street to the end of every
  // road at a village, 34_vill.js VIL_IN_GW; tools/water.test.mjs): the cliff world of the remark of 2026-12-02 and a cliff over a sea
  { seed: 7919914, type: 'any', site: ['cliff', 'mount'], biome: 'desert', relief: ['cave'], gh: 9, gl: 9, gw: 82 },
  { seed: 7, type: 'cottage', site: ['cliff', 'sea'], biome: 'meadow', gh: 9, gl: 9, gw: 82 },
  // GENV gw 83 (the drove way of a fold: the way from the gate to the pasture is kept open and trodden, 79_pen.js)
  { seed: 3575991462, type: 'cottage', site: ['forest'], biome: 'snow', gh: 9, gl: 9, gw: 83 },
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 9, gw: 83 },
  // GENV gw 84 (the underground, KARST_GW: deep cave systems, skylights of lava tubes): a mountain home with caves and a volcano
  { seed: 4, type: 'any', site: ['mount', 'town'], biome: 'meadow', relief: ['cave', 'volcano'], gh: 9, gl: 9, gw: 84 },
  // GENV gw 85 (lit signs in neon tubes by one rule: 19_neon.js NEON_GW, 47_venue.js sign)
  { seed: 20261129, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 9, gw: 85 },
  // GENV gw 86 (a lake of the top held by the rim of the basin has an outlet that runs down the rise as a stream, 31_terrforms.js
  // Terr.outlet; "dry" in Terr.at is the land as it lay before the earthwork that lowered it)
  { seed: 7, type: 'cottage', site: ['cliff'], biome: 'meadow', gh: 9, gl: 9, gw: 86 },
  // GENV gw 87 (more that glows at night, BIO_GW: moss in caves and on trunks, beads on lianas, the bed of the sea, night gardens): a jungle
  // shore whose home stands in a night garden, and a mountain world with caves
  { seed: 777777, type: 'cottage', site: ['sea', 'forest'], biome: 'tropic', relief: ['cave'], gh: 9, gl: 9, gw: 87 },
  { seed: 4242, type: 'cottage', site: ['mount', 'lake'], biome: 'swamp', gh: 9, gl: 9, gw: 87 },
  // GENV gw 88 (no crown hangs without its trunk: no tree at a cave mouth, no animal's hollow by a trunk; 31_terrain.js TRUNK_GW)
  { seed: 1258168502, type: 'cottage', site: ['town', 'river'], biome: 'snow', relief: ['cave', 'canyon'], gh: 9, gl: 9, gw: 88 },
  // GENV gw 89 (a footpath keeps its own height at a line only under a deck or over a tunnel, 35_span.js FP_ROOM_GW; the field of an
  // airport stands at the height of its town and holds its road as far as its pad reaches, AIR_RD_GW): a town with an airport road
  { seed: 20261129, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 9, gw: 89 },
  // GENV gw 90 (settlements of every size by rank, highways between neighbouring cities, the lane to an estate's gate): a town world and a city by the sea
  { seed: 20261139, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 9, gw: 90 },
  { seed: 4242, type: 'medit', site: ['town', 'sea'], biome: 'tropic', gh: 9, gl: 9, gw: 90 },
  // GENV gw 91 (the turning place at a ferry quay as big as a bus needs: a loop of 46 cells and the bend back into the lane, 31_terrain.js QUAY_GW)
  { seed: 3, type: 'cottage', site: ['island'], biome: 'meadow', ferry: 1, gh: 9, gl: 9, gw: 91 },
  // GENV gw 92 (trunk lines, 35_track_trunk.js TR_GW): a town world, its roads and railway near the home
  { seed: 99, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 9, gw: 92 },
  // GENV gw 93 (springs with brooks, boulders in rapids: 31_terrain.js SPRING_GW): a mountain home
  { seed: 2, type: 'any', site: ['mount', 'town'], biome: 'meadow', gh: 9, gl: 9, gw: 93 },
  // the same gw 93 (what rivers leave, RIVF_GW: islands and bars, fords, oxbow lakes): a town by a river
  { seed: 1, type: 'any', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 9, gw: 93 },
  // GENV gw 97 (a station's place along its line by its grade, the roads and the land at once, 35_track.js RL_OVER_GW): a town with a railway
  { seed: 4, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 9, gw: 97 },
  // GENV gw 99 (a sea port stands only where a ship can leave it, 38_port.js PORT_LEAVE_GW): a town by the sea, as it was made before and after
  { seed: 70, type: 'any', site: ['town', 'sea'], biome: 'meadow', gh: 9, gl: 9, gw: 97 },
  { seed: 70, type: 'any', site: ['town', 'sea'], biome: 'meadow', gh: 9, gl: 9, gw: 99 },
  // GENV gw 100 (every station has a road, 35_track.js RL_RD_GW): a town world, its station roads in the net and in the land
  { seed: 987654321, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 9, gw: 100 },
  // GENV gl 10 (the lot keeps a record of its ways and nothing of the yard stands on one: 40_house.js YARD_GL, tools/yard.test.mjs):
  // a cottage with outbuildings and a garage, a villa
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', outs: ['shed', 'glass'], extras: ['furnish', 'garage'], gh: 9, gl: 10, gw: 100 },
  { seed: 4242, type: 'villa', site: ['lake'], biome: 'tropic', gh: 9, gl: 10, gw: 100 },
  // GENV gw 102 (the finish of every building of a settlement, 36_detail.js DETAIL_GW): the same town world with gutters, pipes and chimney pots
  { seed: 987654321, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 10, gw: 102 },
  // GENV gw 103 (a door opens onto its street, 34_settle.js FACE_GW; every yard has its gate and garden buildings are buildings,
  // 37_estate.js YARD_GW): a town world
  { seed: 20261203, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 10, gw: 103 },
  // GENV gw 104 (the network fits what it meets, 31_terrain.js RD_FIT_GW): a town by a river, its road to town and the roads round the home
  { seed: 567378838, type: 'any', site: ['town', 'river'], biome: 'meadow', gh: 9, gl: 10, gw: 104 },
  // GENV gh 10, gw 105 (one law of rain for every house, 36_detail.js HFIN_GH, HFIN_GW): the home, its neighbours and the town with gutters and pipes from Detail.rain
  { seed: 20261204, type: 'cottage', site: ['town'], biome: 'meadow', nb: 'street', gh: 10, gl: 10, gw: 105 },
  // GENV gl 11, gw 106 (every thing of the catalog has a haunt: 45_furnish.js Haunt, FOUND_GL, FOUND_GW, tools/found.test.mjs): the things a
  // lot, the street and a town take from the shelves
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', outs: ['shed', 'glass'], extras: ['furnish', 'garage'], gh: 9, gl: 11, gw: 106 },
  { seed: 987654321, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 11, gw: 106 },
  // GENV gw 107 (a way lets the ships of a sea lane through, 38_seaway.js SEAWAY_GW: ports clear of the plans of ways, a bascule span on a road over a lane)
  { seed: 149, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 10, gw: 107 },
  // GENV gw 108 (no loop through a settlement whose level its track cannot meet, a track keeps its line beside two crossings: 35_track.js RL_MEET_GW)
  { seed: 20261202, type: 'cottage', site: ['town'], biome: 'meadow', gh: 9, gl: 10, gw: 108 },
  // GENV gw 109 (no settlement without a road, 35_roads.js RD_LONE_GW): a village beside the home street, its road round the home zone
  { seed: 1767951604, type: 'any', site: ['river', 'mount'], biome: 'meadow', gh: 9, gl: 10, gw: 109 },
  // GENV gw 110 (a footpath lies on the ground as it is made, 35_span.js FP_MADE_GW): a home in the forest whose town filled a strait
  { seed: 1034294781, type: 'any', site: ['forest'], biome: 'any', town: 2, gh: 9, gl: 10, gw: 110 },
  // GENV gw 111 (a building is as large as what is inside it needs, 49_dwell.js ROOMY_GW): a town world, its houses sized by their stairs and rooms
  { seed: 20261205, type: 'cottage', site: ['town'], biome: 'meadow', gh: 10, gl: 11, gw: 111 },
  // GENV gw 112 (the snow of a road is the road's, on a deck as on the land, 35_span.js DKSNOW_GW): a town in the land of snow, as it
  // was made before and after
  { seed: 20261129, type: 'cottage', site: ['town'], biome: 'snow', gh: 10, gl: 11, gw: 110 },
  { seed: 20261129, type: 'cottage', site: ['town'], biome: 'snow', gh: 10, gl: 11, gw: 112 },
  // GENV gw 113 (a house on posts takes its ground in the plan of its settlement, 36_arch.js POST_GW, tools/dwell.test.mjs): a village of
  // kampong houses beside the home, the trees of its yards drawn anew around the houses
  { seed: 31337, type: 'cottage', site: [], biome: 'tropic', gh: 10, gl: 11, gw: 113 },
  // GENV gh 11, gw 114 (a rain chain is whole and hangs from its eave, 36_detail.js CHAIN_GH, CHAIN_GW): a minka, its neighbours and the town
  { seed: 20261205, type: 'japan', site: ['town'], biome: 'sakura', nb: 'street', gh: 11, gl: 11, gw: 114 },
  // GENV gw 115 (a road is as long as its climb, 35_roads.js RD_CLIMB_GW; a crossing is held where its roads can be, 35_span.js
  // XS_REACH_GW): a mountain world with a village 116 cells over its neighbour
  { seed: 880612074, type: 'any', site: ['river', 'mount'], biome: 'meadow', gh: 11, gl: 11, gw: 115 },
  // GENV gw 116 (a tunnel is bored under a deck that clears it, 35_tunnel.js TN_UNDER_GW): a mountain world whose motorway passes in
  // its tunnel under three bridges
  { seed: 4242, type: 'any', site: ['river', 'mount'], biome: 'meadow', gh: 11, gl: 11, gw: 116 },
  // GENV gw 116 (a bridge keeps the clear way of every other road, 35_span.js SP_WAY_GW): a world whose home road and a track part on
  // a bridge over a lake
  { seed: 1532667026, type: 'any', site: ['forest'], biome: 'meadow', gh: 11, gl: 11, gw: 116 },
  // GENV gw 117 (wind farms along windy ridges, 35_mill.js MILL_GW)
  { seed: 2026, type: 'cottage', site: [], biome: 'meadow', gh: 11, gl: 11, gw: 117 },
  // GENV gw 117 (the water carries the ship that sails it, 38_port.js KEEL_GW: the ship of a voyage changes, the land does not; a port reads a footpath as its plan, PORT_FP_GW): a town by the sea at this version
  { seed: 70, type: 'cottage', site: ['town'], biome: 'meadow', gh: 11, gl: 11, gw: 117 },
  // GENV gl 12, gw 117 (the catalog grows by epochs, 45_furnish.js FOUND_EP, Haunt.ep): a furnished lot, its street and its town with the
  // shelves of today; the worlds above keep the shelves of their time
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', outs: ['shed', 'glass'], extras: ['furnish', 'garage'], gh: 11, gl: 12, gw: 117 },
  // GENV gh 12, gw 117 (balconies by one law for every house, 36_detail.js BALC_GH, BALC_GW): a chalet, its neighbours and the town
  { seed: 20261204, type: 'chalet', site: ['town'], biome: 'meadow', nb: 'street', gh: 12, gl: 11, gw: 117 },
  // GENV gw 117 (a waterfall is a step of its mountain, melt water from the snow line: 31_terrain.js FALL_GW; tools/falls.test.mjs)
  { seed: 8, type: 'any', site: ['sea', 'mount'], biome: 'meadow', gh: 11, gl: 11, gw: 117 },
  // GENV gw 117 (no road across a yard where its train stands, 35_track_net.js LN_PLAT_GW; a loop leaves a town out where two of its holds cannot be met, 35_track_route.js RL_PAIR_GW)
  { seed: 20, type: 'cottage', site: ['town'], biome: 'meadow', gh: 11, gl: 11, gw: 117 },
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
  if (T.gw >= W.MILL_GW) { const A = T.mills(-6000, -6000, 6000, 6000, []).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)), f = fnv();
    for (const r of A) { for (const c of r.kind) f(c.charCodeAt(0)); for (const m of r.ms) { f(m.x); f(m.y); f(m.z); } }
    if (A.length) { const m = A[0].ms[0]; for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) colHash(L, (m.x >> 4) + x, (m.z >> 4) + z, f); }
    out.mills = f.hex(); }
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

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
  // the floor gw 122 (Worldgen DAG v2): the worlds of the older builds below it, lifted to gh 12, gl 12, gw 122
  { seed: 4242, type: 'japan', site: ['sea', 'cliff'], biome: 'sakura', relief: ['volcano', 'cave'], gh: 12, gl: 12, gw: 122 },
  { seed: 777777, type: 'north', site: ['lake', 'forest', 'mount'], biome: 'snow', way: 'track', gh: 12, gl: 12, gw: 122 },
  { seed: 31337, type: 'villa', site: ['island'], biome: 'tropic', gh: 12, gl: 12, gw: 122 },
  { seed: 9000001, type: 'castle', site: ['town'], biome: 'autumn', nb: 'dense', gh: 12, gl: 12, gw: 122 },
  { seed: 123, type: 'izba', site: ['river', 'forest'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 5150, type: 'medit', site: ['town', 'sea'], biome: 'desert', nb: 'street', gh: 12, gl: 12, gw: 122 },
  { seed: 8086, type: 'any', site: ['forest', 'lake'], biome: 'autumn', relief: ['rift', 'sink'], gh: 12, gl: 12, gw: 122 },
  { seed: 60606, type: 'any', site: ['town', 'cliff'], biome: 'snow', gh: 12, gl: 12, gw: 122 },
  { seed: 1812929753, type: 'pavilion', site: ['sea'], biome: 'tropic', gh: 12, gl: 12, gw: 122 },
  { seed: 144965597, type: 'any', site: ['town', 'forest'], biome: 'tropic', relief: ['cave'], gh: 12, gl: 12, gw: 122 },
  { seed: 8080, type: 'any', site: ['forest', 'lake'], biome: 'autumn', gh: 12, gl: 12, gw: 122 },
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', outs: ['shed', 'glass'], gh: 12, gl: 12, gw: 122 },
  { seed: 31337, type: 'villa', site: ['island'], biome: 'tropic', floors: 2, gh: 12, gl: 12, gw: 122 },
  { seed: 182254764, type: 'any', site: ['river', 'town'], biome: 'snow', relief: ['canyon', 'cave', 'volcano', 'rift', 'sink'], way: 'track', gh: 12, gl: 12, gw: 122 },
  { seed: 20261160, type: 'any', site: ['town'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', outs: ['shed', 'glass'], extras: ['furnish', 'garage'], gh: 12, gl: 12, gw: 122 },
  { seed: 20261139, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 20261133, type: 'cottage', site: ['town', 'cliff', 'sea'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 20261202, type: 'gulf', site: ['town'], biome: 'desert', gh: 12, gl: 12, gw: 122 },
  { seed: 5, type: 'any', site: ['island'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 123, type: 'any', site: ['river'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 20261139, type: 'cottage', site: ['forest'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 3, type: 'cottage', site: ['river'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 20261139, type: 'cottage', site: ['town'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 20546223, type: 'medit', site: ['town', 'river'], biome: 'autumn', gh: 12, gl: 12, gw: 122 },
  { seed: 11077, type: 'cottage', site: ['mount', 'lake'], biome: 'snow', gh: 12, gl: 12, gw: 122 },
  { seed: 22066, type: 'japan', site: ['sea'], biome: 'sakura', gh: 12, gl: 12, gw: 122 },
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', extras: ['furnish', 'garage'], gh: 12, gl: 12, gw: 122 },
  { seed: 7, type: 'cottage', site: ['town'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 20261129, type: 'cottage', site: ['town'], biome: 'snow', gh: 12, gl: 12, gw: 122 },
  { seed: 123456, type: 'any', site: ['town', 'river'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 144965597, type: 'any', site: ['sea', 'island'], biome: 'tropic', relief: ['canyon', 'cave', 'volcano', 'rift', 'sink'], way: 'highway', gh: 12, gl: 12, gw: 122 },
  { seed: 11, type: 'any', site: ['town', 'sea'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 99, type: 'cottage', site: ['town'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 777, type: 'any', site: ['town', 'mount'], biome: 'meadow', relief: ['volcano', 'canyon'], gh: 12, gl: 12, gw: 122 },
  { seed: 20261129, type: 'cottage', site: ['town'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 4242, type: 'any', site: ['town', 'river'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 20261202, type: 'any', site: ['town'], biome: 'desert', gh: 12, gl: 12, gw: 122 },
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 4242, type: 'north', site: ['mount'], biome: 'snow', gh: 12, gl: 12, gw: 122 },
  { seed: 4242, type: 'japan', site: ['lake', 'cliff'], biome: 'sakura', gh: 12, gl: 12, gw: 122 },
  { seed: 20261204, type: 'any', site: ['cliff', 'island'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 144965597, site: ['sea', 'island'], biome: 'tropic', relief: ['canyon', 'cave', 'volcano', 'rift', 'sink'], way: 'highway', gh: 12, gl: 12, gw: 122 },
  { seed: 4242, type: 'villa', site: ['lake'], biome: 'tropic', gh: 12, gl: 12, gw: 122 },
  { seed: 2771481607, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 2285500403, type: 'cottage', site: ['river', 'forest'], biome: 'snow', gh: 12, gl: 12, gw: 122 },
  { seed: 5, type: 'cottage', site: ['lake'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 6767, type: 'any', site: ['town', 'lake'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 123456, type: 'any', site: ['town', 'forest'], biome: 'autumn', gh: 12, gl: 12, gw: 122 },
  { seed: 5, type: 'cottage', site: ['town', 'lake'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 7919914, type: 'any', site: ['cliff', 'mount'], biome: 'desert', relief: ['cave'], gh: 12, gl: 12, gw: 122 },
  { seed: 7, type: 'cottage', site: ['cliff', 'sea'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 3575991462, type: 'cottage', site: ['forest'], biome: 'snow', gh: 12, gl: 12, gw: 122 },
  { seed: 4, type: 'any', site: ['mount', 'town'], biome: 'meadow', relief: ['cave', 'volcano'], gh: 12, gl: 12, gw: 122 },
  { seed: 7, type: 'cottage', site: ['cliff'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 777777, type: 'cottage', site: ['sea', 'forest'], biome: 'tropic', relief: ['cave'], gh: 12, gl: 12, gw: 122 },
  { seed: 4242, type: 'cottage', site: ['mount', 'lake'], biome: 'swamp', gh: 12, gl: 12, gw: 122 },
  { seed: 1258168502, type: 'cottage', site: ['town', 'river'], biome: 'snow', relief: ['cave', 'canyon'], gh: 12, gl: 12, gw: 122 },
  { seed: 4242, type: 'medit', site: ['town', 'sea'], biome: 'tropic', gh: 12, gl: 12, gw: 122 },
  { seed: 3, type: 'cottage', site: ['island'], biome: 'meadow', ferry: 1, gh: 12, gl: 12, gw: 122 },
  { seed: 2, type: 'any', site: ['mount', 'town'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 1, type: 'any', site: ['town', 'river'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 4, type: 'cottage', site: ['town'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 70, type: 'any', site: ['town', 'sea'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 987654321, type: 'cottage', site: ['town'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 20261203, type: 'cottage', site: ['town'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 567378838, type: 'any', site: ['town', 'river'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 20261204, type: 'cottage', site: ['town'], biome: 'meadow', nb: 'street', gh: 12, gl: 12, gw: 122 },
  { seed: 149, type: 'cottage', site: ['town'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 20261202, type: 'cottage', site: ['town'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 1767951604, type: 'any', site: ['river', 'mount'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 1034294781, type: 'any', site: ['forest'], biome: 'any', town: 2, gh: 12, gl: 12, gw: 122 },
  { seed: 20261205, type: 'cottage', site: ['town'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 31337, type: 'cottage', site: [], biome: 'tropic', gh: 12, gl: 12, gw: 122 },
  { seed: 20261205, type: 'japan', site: ['town'], biome: 'sakura', nb: 'street', gh: 12, gl: 12, gw: 122 },
  { seed: 880612074, type: 'any', site: ['river', 'mount'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 4242, type: 'any', site: ['river', 'mount'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 1532667026, type: 'any', site: ['forest'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 2026, type: 'cottage', site: [], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 70, type: 'cottage', site: ['town'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 20261204, type: 'chalet', site: ['town'], biome: 'meadow', nb: 'street', gh: 12, gl: 12, gw: 122 },
  { seed: 8, type: 'any', site: ['sea', 'mount'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  { seed: 20, type: 'cottage', site: ['town'], biome: 'meadow', gh: 12, gl: 12, gw: 122 },
  // gh 13, gl 13, gw 123: semantic vista landmarks, geographic harbour/alpine town squares, solar garden room orientation, connected garden paths & tradition-matched interiors
  { seed: 20261206, type: 'japan', site: ['town', 'sea', 'cliff'], biome: 'sakura', outs: ['gazebo', 'bath'], extras: ['furnish'], gh: 13, gl: 13, gw: 123 },
  { seed: 20261207, type: 'chalet', site: ['town', 'mount', 'lake'], biome: 'snow', outs: ['shed', 'green'], extras: ['furnish', 'garage'], gh: 13, gl: 13, gw: 123 },
  // gw 124: a meeting is settled by needs and forms (the land's plants on the levelled ground of a place), a giant reads its own point
  { seed: 20261218, type: 'cottage', site: ['town', 'forest'], biome: 'meadow', gh: 13, gl: 13, gw: 124 },
  { seed: 20261219, type: 'any', site: ['town', 'river'], biome: 'autumn', relief: ['canyon'], gh: 13, gl: 13, gw: 124 },
  // gw 125: a meeting is a search by interests (Meet.seek): lifted crowns, trees aside on their patch
  { seed: 20261220, type: 'cottage', site: ['town', 'forest'], biome: 'meadow', gh: 13, gl: 13, gw: 125 },
  // gw 126: the trees a place plants are proposals settled by the search
  { seed: 20261221, type: 'cottage', site: ['town'], biome: 'meadow', gh: 13, gl: 13, gw: 126 },
  // gw 127: the pattern kin
  { seed: 20261222, type: 'cottage', site: ['town'], biome: 'autumn', gh: 13, gl: 13, gw: 127 },
  // gw 128: three times the flora (33_species.js FLORA_GW): more species of trees, the rosette form, bushes of more forms, climbers
  { seed: 20261219, type: 'any', site: ['forest', 'river'], biome: 'meadow', gh: 13, gl: 13, gw: 128 },
  { seed: 20261220, type: 'any', site: ['forest'], biome: 'tropic', gh: 13, gl: 13, gw: 128 },
  { seed: 20261221, type: 'japan', site: ['forest', 'lake'], biome: 'sakura', gh: 13, gl: 13, gw: 128 },
  { seed: 20261222, type: 'any', site: ['forest', 'lake'], biome: 'autumn', gh: 13, gl: 13, gw: 128 },
  // gw 129: a tree of the open land and the way beside it
  { seed: 20261224, type: 'cottage', site: ['town', 'forest'], biome: 'meadow', gh: 13, gl: 13, gw: 129 },
  // gw 130: the houses of a place meet each other (a wall and what stands before it, a lot and its neighbours)
  { seed: 20261225, type: 'cottage', site: ['town'], biome: 'meadow', gh: 13, gl: 13, gw: 130 },
  // gh 14, gw 131: houses laid out by a parti (43_parti.js): the home and the neighbours of its street
  { seed: 20261226, type: 'manor', site: ['town'], biome: 'meadow', nb: 'street', gh: 14, gl: 13, gw: 131 },
  { seed: 20261227, type: 'dutch', site: ['town', 'river'], biome: 'autumn', nb: 'dense', floors: 3, gh: 14, gl: 13, gw: 131 },
  // gw 132: a lift in every building whose top floor lies more than 12 m over the ground, towers as wide as stairs and lift want (49_dwell.js HOIST_GW)
  { seed: 20261228, type: 'cottage', site: ['town'], biome: 'meadow', gh: 14, gl: 13, gw: 132 },
  // gw 133: a fire escape on the back or the side wall of walk-up flats (36_detail.js ESCAPE_GW)
  { seed: 20261229, type: 'cottage', site: ['town'], biome: 'meadow', gh: 14, gl: 13, gw: 133 },
  // gw 134: the first shops of a residential quarter come with its eighth home (37_urban.js URB_SHOP_GW)
  { seed: 20261230, type: 'cottage', site: ['town'], biome: 'meadow', gh: 14, gl: 13, gw: 134 },
  // gw 135: only the grocery of a residential quarter comes with the eighth home (37_urban.js URB_SHOP1_GW)
  { seed: 20261231, type: 'cottage', site: ['town'], biome: 'meadow', gh: 14, gl: 13, gw: 135 },
  // gw 136: a free-standing house is as wide as a room to live in (36_arch.js ARCH_ROOM_GW)
  { seed: 20270101, type: 'cottage', site: ['town'], biome: 'meadow', gh: 14, gl: 13, gw: 136 },
  { seed: 20270102, type: 'cottage', site: ['town'], biome: 'meadow', gh: 14, gl: 13, gw: 137 },
  // gw 138: the hall of a place without stilts is built (34_settle_plan.js LMK_HALL_GW)
  { seed: 20270103, type: 'cottage', site: ['town'], biome: 'meadow', gh: 14, gl: 13, gw: 138 },
  // gw 139: nothing made stands across the way out of a door (34_settle_plan.js DOOR_FREE_GW)
  { seed: 20270104, type: 'cottage', site: ['town'], biome: 'meadow', gh: 14, gl: 13, gw: 139 },
  // gw 140: the boathouse stands where the made ground is under the water (31_terrain.js HUT_WET_GW)
  { seed: 20270105, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 14, gl: 13, gw: 140 },
  // gw 141: two held heights of a road are joined by one even grade (35_span.js SP_EVEN_GW)
  { seed: 20270106, type: 'cottage', site: ['town', 'mount'], biome: 'meadow', gh: 14, gl: 13, gw: 141 },
  { seed: 20270107, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 14, gl: 13, gw: 142 },
  // gw 143: the ways of a settlement cross the bed of a railway (35_track.js RL_LANE_GW)
  { seed: 20270108, type: 'cottage', site: ['town', 'river'], biome: 'meadow', gh: 14, gl: 13, gw: 143 },
  // gw 144: fields are blocks of one crop round the settlements (19_field.js FIELD_GW)
  { seed: 323441721, type: 'cottage', site: [], biome: 'meadow', gh: 14, gl: 13, gw: 144 },
  // gw 145: the ring of a town at water only, yards that keep their way in, roads whose corners are arcs (34_weave.js, 37_estate.js, 79_bldg.js, 35_roads.js)
  { seed: 987654321, type: 'cottage', site: ['mount'], biome: 'meadow', gh: 14, gl: 13, gw: 145 },
  // gw 146: a way round never breaks a platform, a loop keeps clear of the platform of a neighbour's town (35_track.js RL_WHOLE_GW)
  { seed: 55, type: 'cottage', site: ['town'], biome: 'meadow', gh: 14, gl: 13, gw: 146 },
  // gw 147: a village is built by its country (36_vern.js VERN_GW), its houses face the nearest street (34_vill.js lots)
  { seed: 20261311, type: 'cottage', site: ['town'], biome: 'meadow', gh: 14, gl: 13, gw: 147 },
  // gw 148: a village of the land of mushrooms, its trees with leaves of foliage (34_settle.js CAP_LEAF_GW)
  { seed: 777, type: 'cottage', site: ['island'], biome: 'meadow', gh: 14, gl: 13, gw: 148 },
  // gw 149: a settlement under the water beside it stands behind a bank (34_vill.js SET_DAM_GW), a junction beside tracks asks them (35_xing.js
  // XP_PAST_GW), the road of a halt starts at the kerb of its side (35_track.js RL_KERB_GW)
  { seed: 20261129, type: 'cottage', site: ['cliff', 'lake'], biome: 'meadow', gh: 14, gl: 13, gw: 149 },
  { seed: 99, type: 'cottage', site: ['river'], biome: 'meadow', gh: 14, gl: 13, gw: 149 },
  // gw 150: a train fits under every bridge and through every tunnel, and its long coaches past every wall on a curve (35_track.js RL_FIT_GW)
  { seed: 4242, type: 'cottage', site: ['river', 'mount'], biome: 'meadow', gh: 14, gl: 13, gw: 150 },
  // gw 153: a seam is a band, not a line (31_ecotone.js ECO_GW): snow and meadow, a town in a cut, the banks of the ways
  { seed: 777, type: 'cottage', site: ['town', 'river'], biome: 'snow', gh: 14, gl: 13, gw: 153 },
  // gw 154: roads and streets are marked where they meet (35_marks.js RD_MARK_GW)
  { seed: 20261129, type: 'cottage', site: ['town'], biome: 'meadow', gh: 14, gl: 13, gw: 154 },
  // gw 155: crags (31_terrcrag.js CRAG_GW): a dome and two ranks of slabs within 2000 cells of the home
  { seed: 4310, type: 'cottage', site: ['town'], biome: 'meadow', gh: 14, gl: 13, gw: 155 },
  // gw 156: a way turns white once (31_ecotone.js WAY_SNOW_GW)
  { seed: 777, type: 'cottage', site: ['town', 'river'], biome: 'snow', gh: 14, gl: 13, gw: 156 },
  // gw 157: the caves are one endless network with great halls (31_terrkarst_deep.js DEEP_GW): the hall nearest to the home is hashed too
  { seed: 1, type: 'cottage', site: ['town'], biome: 'meadow', gh: 14, gl: 13, gw: 157 },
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
  { const A = T.mills(-6000, -6000, 6000, 6000, []).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)), f = fnv();
    for (const r of A) { for (const c of r.kind) f(c.charCodeAt(0)); for (const m of r.ms) { f(m.x); f(m.y); f(m.z); } }
    if (A.length) { const m = A[0].ms[0]; for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) colHash(L, (m.x >> 4) + x, (m.z >> 4) + z, f); }
    out.mills = f.hex(); }
  if (T.gw >= W.DEEP_GW) { const c = T.karst(0, 0), q = c && c.halls.slice().sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0], f = fnv();
    if (q) for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) colHash(L, (q.x >> 4) + x, (q.z >> 4) + z, f); out.hall = f.hex(); }
  if (W.Roads.ok(T)) { const N = T._rn || W.Roads.init(T), f = fnv(); for (let gz = -3; gz <= 3; gz++) for (let gx = -3; gx <= 3; gx++) for (const e of W.Roads.own(T, N, gx, gz)) { for (const c of e.key) f(c.charCodeAt(0)); f(e.cls); } out.roads = f.hex(); }
  return out;
}
export async function run(R, W) {
  const gold = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {}, now = {}, upd = !!process.env.UPDATE, add = process.env.UPDATE === 'new';
  // UPDATE=new: only make the hashes of worlds that have none yet (a new GENV world), the others stay as they are and are not checked
  // GOLD=i/n: every n-th world from the i-th, so that the 17 minutes of the whole run can go side by side (never with UPDATE)
  const [gi, gn] = !upd && process.env.GOLD ? process.env.GOLD.split('/').map(Number) : [0, 1]; let w = 0;
  for (const spec of WORLDS) {
    if (w++ % gn !== gi) continue;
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

// v199: species of trees with sizes and forms of their own, undergrowth, thickets, fields; the lot grows the same species
import { game, view, LOAD } from './lib.mjs';
const Q = `(()=>{ G.Quality.lock=${process.env.Q || 5}; return 1 })()`;
const world = (site, biome, seed, more) => [...game({ site, biome, trees: 2, town: 1, lot: 5, area: 3, ...more }, seed), Q];
const SETTLE = [LOAD, 'wait:15000', LOAD, 'wait:12000'];
// the nearest place around the home where pred(T, x, z, G) holds (rings of growing radius), seen from dz cells before it and up cells above its ground
const spot = (pred, dz, up, pitch, yaw = 0) => [...view(`G => { const T = G.Walk.w.T, ok = ${pred}; let b = [60, -260];
  find: for (let r = 120; r <= 780; r += 30) for (let a = 0; a < 40; a++) { const x = Math.round(60 + Math.cos(a * .157 + r) * r), z = Math.round(60 + Math.sin(a * .157 + r) * r); if (ok(T, x, z, G)) { b = [x, z]; break find; } }
  return [b[0] - Math.sin(${yaw}) * ${dz}, b[1] - Math.cos(${yaw}) * ${dz}, T.at(b[0], b[1]) + ${up}, ${yaw}, ${pitch}]; }`, 0, 12000), ...SETTLE];
const at = fn => [...view(fn, 0, 12000), ...SETTLE];
const THICK = `(T, x, z, G) => { T.at(x, z); return !T.flat && T.h > T.wl + 3 && (T.b || T.f > .55) && G.dbg.vnoise(x / 230, z / 230, T.s + 131) > .76; }`;
// a gap in the thicket: no tree in the cell of the camera nor in the two cells it looks through
const GAP = `(T, x, z, G) => { const ok = ${THICK}, gx = Math.floor(x / 30), gz = Math.floor(z / 30); return ok(T, x, z, G) && ok(T, x, z + 90, G) && !T.small(gx, gz) && !T.small(gx, gz + 1) && !!T.small(gx, gz + 2) && !!T.small(gx + 1, gz + 1) && !!T.small(gx - 1, gz + 1); }`;
const WOOD = `(T, x, z) => { T.at(x, z); return !T.flat && T.h > T.wl + 3 && (T.b || T.f > .6) && T.m < .2; }`;
const CROP = `(T, x, z) => { T.at(x, z); return !T.flat && !T.sand && T.crop(x, z, T.b, T.m, T.f) === 1 && T.crop(x + 40, z + 40, T.b, T.m, T.f) > 0 && Math.abs(T.at(x, z - 120) - T.at(x, z)) < 8 && Math.abs(T.at(x - 50, z - 120) - T.at(x, z)) < 8 && Math.abs(T.at(x + 50, z - 120) - T.at(x, z)) < 8 && Math.abs(T.at(x, z - 60) - T.at(x, z)) < 8; }`;
const KIND = sp => `(T, x, z) => { const t = T.small(Math.floor(x / 30), Math.floor(z / 30)); return !!t && t.sp === '${sp}' && t.H > 34; }`;
export default {
  scenes: [
    { id: 'lot', start: world(['lake'], 'meadow', 323441721), shots: [
      { name: 'lot-trees', title: 'The lot: a weeping willow, pines and oaks as tall as their room lets them', steps: at('G => [60, G.Walk.w.lot.sz + 66, 130, 3.14, -.7]') },
      { name: 'meadow-flowers', title: 'A meadow of tall grass and wild flowers behind the fence', steps: at('G => [200, -150, 80, 3.9, -.2]') },
    ] },
    { id: 'forest', start: world(['forest'], 'meadow', 323441721), shots: [
      { name: 'forest-mixed', title: 'A mixed wood from above: stands of oak, birch, pine and spruce of every age', steps: spot(WOOD, 170, 190, -.7) },
    ] },
    { id: 'fields', start: world([], 'meadow', 7), shots: [
      { name: 'fields', title: 'Fields: wheat, rye, sunflowers, lavender and ploughed land in plots', steps: spot(CROP, 120, 90, -.5, 3.14) },
      { name: 'wheat', title: 'In the wheat', steps: spot(CROP, 14, 12, -.12) },
    ] },
    { id: 'snow', start: world(['forest'], 'snow', 323441721), shots: [
      { name: 'taiga', title: 'The snowy land: spruces, firs and larches under snow, pines and birches between', steps: spot(WOOD, 110, 95, -.45) },
    ] },
    { id: 'tropic', start: world(['forest'], 'tropic', 323441721), shots: [
      { name: 'jungle', title: 'The jungle: kapok trees above the canopy, lianas, a banyan on its aerial roots', steps: spot(KIND('kapok'), 90, 70, -.3) },
      { name: 'bamboo', title: 'A bamboo grove', steps: spot(KIND('bamboo'), 34, 16, .1) },
    ] },
    { id: 'autumn', start: world(['forest'], 'autumn', 323441721), shots: [
      { name: 'autumn-wood', title: 'Autumn: maples, golden birches and larches, dark spruces between', steps: spot(WOOD, 110, 95, -.45) },
    ] },
    { id: 'sakura', start: world(['lake'], 'sakura', 323441721), shots: [
      { name: 'sakura-garden', title: 'Sakura land: cherries, a red maple, a leaning black pine, a ginkgo, bamboo', steps: spot(WOOD, 100, 85, -.45) },
    ] },
    { id: 'savanna', start: world([], 'savanna', 323441721), shots: [
      { name: 'baobab', title: 'The savanna: a baobab among the acacias', steps: spot(KIND('baobab'), 70, 30, -.12) },
    ] },
    { id: 'swamp', start: world(['lake'], 'swamp', 323441721), shots: [
      { name: 'swamp-cypress', title: 'The swamp: cypresses with beards of moss, willows, dead trees', steps: spot(WOOD, 80, 50, -.3) },
    ] },
  ],
};

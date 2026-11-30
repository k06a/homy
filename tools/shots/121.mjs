// The composer of the scene: the same switches give different topologies from seed to seed
import { game, view } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, lot: 2, biome: 'meadow', town: 1, roof: 'any', style: 'any' };
const AIR = `G=>{const w=G.Walk.w; return [w.lot.sx/2, -200, 165, 0, -.52]}`, AIRL = `G=>{const w=G.Walk.w; return [-190, -120, 190, .6, -.6]}`, AIRR = `G=>{const w=G.Walk.w; return [w.lot.sx+190, -120, 190, -.6, -.6]}`;
const sc = (id, site, seed, title, cam = AIR, more = []) => ({ id, w: 1280, h: 720, dpr: 1, start: [...game({ ...P, site }, seed), 'G.Sea.max = 5; G.Quality.lock = 6; 1'], shots: [{ name: id, title, steps: view(cam, 2, 75000) }, ...more] });
export default { scenes: [
  sc('cape-river-mouth', ['sea', 'river', 'mount'], 1, 'Sea + river + mountain, seed 1: the house on a cape, the river comes under a street bridge, runs past the fence and falls into the sea at the corner of the garden', AIR,
    [{ name: 'cape-river-mouth-garden', title: 'The same mouth from the back fence', steps: view(`G=>{const w=G.Walk.w; return [w.lot.sx/2, w.lot.sz+8, 84, .95, -.2]}`, 2, 40000) }]),
  sc('mountain-into-sea', ['sea', 'river', 'mount'], 5, 'The same switches, seed 5: the river runs behind the neighbours to its mouth on the left, a mountain rises at the right fence and drops into the sea', AIRL),
  sc('gorge-behind', ['river', 'mount'], 1, 'River + mountain, seed 1: the river passes the side fence under a bridge, the mountain stands right behind the garden', AIR),
  sc('river-gorge', ['river', 'mount'], 5, 'The same switches, seed 5: the river runs along the back and cuts a gorge through the mountain at the right fence', AIRL),
  sc('corner', ['river', 'mount'], 7, 'The same switches, seed 7: mountains at the right and behind, the river on the left, a dirt track for a street', AIRL),
  sc('amphitheatre', ['mount'], 7, 'Mountain alone, seed 7: walls on both sides and behind, the house in a mountain amphitheatre at the end of a dirt track', AIR),
  sc('wall-and-cliff', ['sea', 'cliff', 'mount'], 1, 'Sea + cliff + mountain: the house on a ledge, a rock wall rises at one fence and the cliff drops to the sea behind', AIRL),
  sc('sea-inlet', ['sea'], 6, 'Sea alone, seed 6: a cove on the left, an inlet of the sea up to the street on the right', AIR),
] };

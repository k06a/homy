// The river mouth: with the sea and a river together the river falls into the sea beside the home
import { game, view } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, lot: 2, site: ['sea', 'river'], biome: 'meadow', town: 1, roof: 'any', style: 'any' };
export default {
  start: [...game(P, 4), 'G.Sea.max = 5; G.Quality.lock = 7; 1'],
  shots: [
    { name: 'mouth-from-above', title: 'Sea + river: the river runs behind the neighbours and falls into the sea right beside the home, through a funnel in the beach', steps: view(`G=>{const R=G.Walk.w.T.rm; return [R.x+R.e*70, R.z-160, 150, -R.e*.4, -.7]}`, 2, 60000) },
    { name: 'mouth-bar', title: 'A sand bar lies in front of the mouth: the swell breaks on it, the water behind it is the calm water of the river', steps: view(`G=>{const R=G.Walk.w.T.rm; return [R.x-R.e*120, R.z-30, 92, R.e*1.35, -.3]}`, 2, 40000) },
    { name: 'mouth-from-the-garden', title: 'The mouth seen from the beach behind the garden', steps: view(`G=>{const w=G.Walk.w,R=w.T.rm; return [w.lot.sx/2, w.lot.sz+14, 78, -R.e*.9, -.12]}`, 2, 40000) },
  ],
};

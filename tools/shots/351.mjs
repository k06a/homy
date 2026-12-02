// v351: no street lamp stands in the mouth of a road that meets the home street any more (Anton saw one in the middle of a T-junction).
// The desert world where the lamp of x −672 stood right in the road to Costa Sole: now the junction is clear, the lamps go on either side.
import { game, TOWN, view } from './lib.mjs';
export default {
  start: [...game({ ...TOWN, site: ['town', 'lake'], biome: 'desert' }, 1508953731), '(()=>{ G.Quality.lock = 3; G.Fp.on = false; G.Law.harm = () => false; G.Walk.dayT = 420; return 1 })()'],
  shots: [
    { name: 'junction', title: 'The road to the town meets the home street: the junction is clear, the street lamps stand beside it', steps: view('G=>[-672,2,76,Math.PI,-.18]', 0, 30000, true) },
  ],
};

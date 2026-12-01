// v217: waves all the way out, coarser with distance (rings of wave columns up to 410 m, the outer ones on a coarse depth field)
import { game, view } from './lib.mjs';
const Q = m => `(()=>{ G.Quality.lock=6; G.Sea.max=${m}; return 1 })()`;
const sea = fn => `G=>{const T=G.Walk.w.T, x=T.lx/2, z=T.coast(x); return (${fn})(x, z)}`;
export default {
  scenes: [
    { id: 'sea', start: [...game({ site: ['sea'], biome: 'meadow' }, 42), Q(7), 'wait:20000'], shots: [
      { name: 'waves-to-the-horizon', title: 'From a cliff: the swell goes on to the horizon, its steps coarser with distance, with no line where it ends', steps: view(sea(`(x,z)=>[x, z-30, 110, 0, -.12]`), 0, 60000) },
      { name: 'waves-before', title: 'The same view as it was: the waves stopped at 26 m on a phone', steps: [Q(3), 'wait:20000'] },
      { name: 'waves-low', title: 'At eye level over the water', steps: [Q(7), ...view(sea(`(x,z)=>[x, z+40, 70, .3, -.04]`), 0, 60000)] },
    ] },
  ],
};

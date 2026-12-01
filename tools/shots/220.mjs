// v220: the fog of war of a flat world as opaque pixel billows instead of a white tint
import { game, view } from './lib.mjs';
const FLAT = p => `(()=>{ G.Walk.planet=${p}; G.Quality.lock=5; return 1 })()`;
export default {
  start: [...game({ site: ['lake'] }, 323441721), FLAT(0), 'wait:5000'],
  shots: [
    { name: 'fog-flat', title: 'A flat world: the fog of war as opaque billows', steps: view('G=>[0,0,140,1.0,-.08]', 0, 90000) },
    { name: 'fog-flat-high', title: 'From high up', steps: view('G=>[0,0,600,1.0,-.35]', 0, 90000) },
  ],
};

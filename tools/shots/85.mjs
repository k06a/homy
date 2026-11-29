// the sea with a beach: waves in sets and surfers
import { game, view } from './lib.mjs';
// when somebody rides a wave: put the camera next to them and stop the animals, so the picture catches the ride
const ride = `(()=>{ if (G._sf) return 1; const c=G.Fauna.list.find(c=>c.sf===2&&c.rt<38&&c.rt>34); if(!c) return 0; const p=G.Walk.p; p.x=c.x+9; p.z=c.z-14; p.y=66; p.yaw=-.55; p.pitch=-.28; G._sf=1; G.Fauna.update=()=>{}; return 1 })()`;
const until = []; for (let i = 0; i < 40; i++) until.push(ride, 'wait:1000');
export default {
  start: game({ site: ['sea'], biome: 'meadow' }, 7),
  shots: [
    { name: 'sea-waves-surfers', title: 'The beach from above: waves come in sets, surfers wait beyond the surf line', steps: view(`G=>{const T=G.Walk.w.T; return [T.lx/2, T.coast(T.lx/2)+10, 110, 0, -.9]}`, 0, 50000) },
    { name: 'surfer-riding', title: 'A surfer rides the crest of a tall wave towards the shore', steps: [...view(`G=>{const T=G.Walk.w.T; return [T.lx/2, T.coast(T.lx/2)+10, 80, 0, -.35]}`, 0, 5000), ...until, 'wait:4000'] },
  ],
};

// the rowing boat at the jetty: moored, and under way with the player at the oars
import { game, view } from './lib.mjs';
export default {
  start: game({ site: ['island'], biome: 'meadow', ferry: 1 }, 3),
  shots: [
    { name: 'rowboat-at-the-jetty', title: 'The rowing boat moored at the jetty behind the garden', steps: view(`G=>{const k=G.Walk.w.T.walk; return [k.x-30, k.z1-30, 68, 1, -.3]}`, 0, 40000) },
    { name: 'rowboat-rowing', title: 'At the oars: rowing away from the island', steps: [`(()=>{const W=G.Walk,p=W.p,k=W.w.T.walk; p.fly=false; p.x=k.x-3.5; p.z=k.z1-13; p.y=W.w.T.wl+6; G.Drive.toggle(); W.keys.KeyW=true; return 1})()`, 'wait:14000', `(()=>{G.Walk.keys.KeyW=false; return 1})()`, 'wait:3000'] },
  ],
};

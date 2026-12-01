// v214: no fog on the little planet, the far layer at the resolution of its cubes, Hold FPS 30 / 40 / 50 / 60
import { game, view } from './lib.mjs';
const FL = on => `(()=>{ G.FarLayer.off=${!on}; return 1 })()`;
export default {
  start: [...game({ site: ['lake'] }, 323441721)],
  shots: [
    { name: 'horizon', title: 'From 60 m up: no fog, the curve of the little planet hides the edge of the world', steps: [...view('G=>[0,0,300,1.0,-.12]', 0, 30000, true)] },
    { name: 'horizon-sharp', title: 'The same view with the far layer at full resolution, for comparison', steps: [FL(false), 'wait:4000'] },
    { name: 'planet', title: 'From high above: the little planet, its edge below the horizon', steps: [FL(true), ...view('G=>[0,0,1200,1.0,-.5]', 0, 30000, true)] },
    { name: 'menu', title: 'Hold FPS: 30, 40, 50 or 60, 30 by default', steps: ['size:393,852', `G.Walk.act('menu'); 1`, 'wait:3000', `(()=>{ const e=document.querySelectorAll('.mrt'); e[3].scrollIntoView({block:'center'}); return 1 })()`, 'wait:3000'] },
  ],
};

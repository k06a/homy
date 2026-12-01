// v195: thin vertical lines at the stops of every menu slider
import { game } from './lib.mjs';
const AT = i => `(()=>{ const e=document.querySelectorAll('.mrt'); e[${i}].scrollIntoView({block:'center'}); return 1 })()`;
export default {
  start: [...game({ site: ['lake'] }, 323441721)],
  shots: [
    { name: 'sliders-moves', title: 'Sensitivity and flying: a line at every stop', steps: ['size:393,852', `G.Walk.act('menu'); 1`, 'wait:3000', AT(0), 'wait:3000'] },
    { name: 'sliders-picture', title: 'Hold FPS and sharpness or distance', steps: [AT(3), 'wait:3000'] },
  ],
};

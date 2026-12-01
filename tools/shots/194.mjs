// v194: notches on the "Sharpness ↔ distance" slider in the menu
import { game } from './lib.mjs';
export default {
  start: [...game({ site: ['lake'] }, 323441721)],
  shots: [
    { name: 'slider-notches', title: 'The slider with a notch at every stop', steps: ['size:393,852', `G.Walk.act('menu'); 1`, 'wait:3000', `(()=>{ document.querySelector('.mrt').scrollIntoView({block:'center'}); return 1 })()`, 'wait:3000'] },
  ],
};

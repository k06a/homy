// the time speed slider and the tidied ☰ menu: 🌙 / 🌞 and the slider on the World tab, no Map tile
import { game } from './lib.mjs';
// the ☰ menu open on the World tab with the clock at the given step of TIME_SPEEDS (moved as a finger would: input, then change)
const menu = i => `(()=>{const W=G.Walk; W.mtab='w'; if(document.querySelector('#menu').classList.contains('hidden')) W.menu(); else W.menu(1); const r=document.querySelector('[data-rng=tk]'); r.value=${i}; r.dispatchEvent(new Event('input',{bubbles:true})); r.dispatchEvent(new Event('change',{bubbles:true})); return W.tk})()`;
// let the world clock run for s seconds of real time at the current pace
const run = s => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${s}*30;i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return G.Life.time()})()`;
const P = { site: 'town', town: 2 };
export default {
  scenes: [
    { id: 'phone', w: 390, h: 844, dpr: 2, start: [...game(P, 20261129)], shots: [
      { name: 'menu-time-phone', title: 'Phone: ☰ → 🌍 World, the time row with 🌙 and the speed slider at ×60; four tiles on top, no Map tile', steps: [menu(6), 'wait:3000'] },
      { name: 'menu-time-night', title: 'Twelve seconds at ×60 later it is evening: the button now offers 🌞 (jump to the morning)', steps: [run(12), menu(6), 'wait:4000'] },
    ] },
    { id: 'land', w: 844, h: 390, dpr: 2, start: [...game(P, 20261129)], shots: [
      { name: 'menu-time-landscape', title: 'Phone on its side: the four tiles stand two by two, the time row on the World tab at ×120', steps: [menu(7), 'wait:3000'] },
    ] },
    { id: 'narrow', w: 320, h: 640, dpr: 2, start: [...game(P, 20261129)], shots: [
      { name: 'menu-time-320', title: 'A 320 px phone: the time row still fits on one line', steps: [menu(4), 'wait:3000'] },
    ] },
  ],
};

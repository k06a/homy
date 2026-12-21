// Build 684: lifts in tall town buildings (49_dwell.js HOIST_GW, 77_hoist.js). The scenes are the steps of tools/hoistride.test.mjs:
// the nearest building with a lift, the car called to the ground lobby, the ride, the lobby four floors up. The columns of the land
// are made by the page (GENW off), as in that test.
import { READY, TOWN, LOAD, view } from './lib.mjs';
import { FIND, CALL, BOARD, UP, OUT } from '../hoistride.test.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const start = ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(TOWN)}); G.UIStart.setSeed(20261133); 1`, 'wait:25000', READY,
  `G.Game.play(); 1`, 'until:!!G.Walk.w', 'wait:12000', HIDE, 'G.GENW.on = false; 1', FIND, LOAD, 'wait:15000', LOAD];
// the tower from the street: 90 cells before its front, looking up at it
const tower = view(`G=>{const b=window.HB.b, s=window.HB.s; return [(b.x0+b.x1)/2+70, b.z1+90, s.y+60, Math.atan2(-70,-90), .3]}`, 0, 45000);
export default { scenes: [
  { id: 'lift', start, shots: [
    { name: 'lift-lobby', note: 1, title: 'The lift has come to the call: its door stands open in the ground lobby', steps: [CALL, 'wait:4000'] },
    { name: 'lift-car', note: 1, title: 'In the car: the stick forward is up, back is down', steps: [BOARD, 'wait:4000'] },
    { name: 'lift-floor', note: 1, title: 'Four floors up: the car stopped level, the way out is its door', steps: [UP, OUT, LOAD, 'wait:4000'] },
    { name: 'lift-tower', note: 2, title: 'A building this tall has a lift beside its stairs', steps: tower },
  ] },
] };

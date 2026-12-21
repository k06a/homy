// Build 685: fire escapes on walk-up flats (36_detail.js Detail.escape, ESCAPE_GW). The scenes are the steps of
// tools/fireclimb.test.mjs: the nearest house whose escape stands on the ground, seen from the yard, from the foot of the bottom
// flight and from the top deck after the climb. The columns of the land are made by the page (hsh.nowork), as in that test.
import { READY, TOWN, LOAD } from './lib.mjs';
import { FIND, CLIMB, look } from '../fireclimb.test.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const DAY = `(()=>{ const W = G.Walk; W.night = false; W.dayT = 500; G.Wx.hold = 0; G.Wx.bolts.length = 0; G.Wx.setMode(1); return 1 })()`;
const start = ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); localStorage.setItem('hsh.nowork', '1'); Object.assign(G.P, ${JSON.stringify(TOWN)}); G.UIStart.setSeed(20261133); 1`, 'wait:25000', READY,
  `G.Game.play(); 1`, 'until:!!G.Walk.w', 'wait:12000', HIDE, 'G.GENW.on = false; 1', FIND, LOAD, 'wait:15000', LOAD];
export default { scenes: [
  { id: 'escape', start, shots: [
    { name: 'escape-yard', note: 1, title: 'A fire escape on the back wall: a deck at every storey, a flight between each two', steps: [DAY, look(11, 46, 30, 26), LOAD, 'wait:8000'] },
    { name: 'escape-foot', note: 1, title: 'The bottom flight stands in the yard', steps: [look(-7, 7, 3, 16), 'wait:4000'] },
    { name: 'escape-top', note: 1, title: 'On the top deck after the climb on foot: the well of the flight, the guard, the door into the room', steps: [look(1, 6, 1, 3), CLIMB, look(0, 2, 37, 34), 'wait:4000'] },
  ] },
] };

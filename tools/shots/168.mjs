// v168: the rebuilt game screen (src/game/70_walk.js): the green button and its petals, the hands, "nearer, farther", the left-handed mirror
import { game, TOWN } from './lib.mjs';
// stand in the living room and look at the sofa: the green button offers it
const SOFA = `(()=>{ const W=G.Walk,p=W.p; if (W.lh) W.act('m-hand'); W.pet(false); G.Build.select(null); W.setMode('look'); W.setZoom(0); p.fly=false; p.x=27; p.z=57; p.y=65; p.yaw=-1.57; p.pitch=-.3; return 1 })()`;
const PET = `(()=>{ const W=G.Walk; W.aim(); if (!W.foc) G.Build.select(W.w.insts.find(i=>i&&i.it.id.startsWith('sofa'))); W.act('pet'); return 1 })()`;
export default {
  start: [...game(TOWN, 20261129), SOFA, 'wait:4000'],
  shots: [
    { name: 'hud-phone', title: 'A phone held upright: the hands are one row of eight, the green button and the body sit above it under the right thumb', steps: ['size:393,852', SOFA, 'wait:6000'] },
    { name: 'hud-petals', title: 'Holding the green button opens the other actions around it: take, colours, one more, remove', steps: [PET, 'wait:3000'] },
    { name: 'hud-wide', title: 'A phone held sideways: the hands move into a block by the thumb, the bottom centre stays free', steps: ['size:852,393', SOFA, 'wait:6000'] },
    { name: 'hud-left', title: 'Left-handed mode mirrors the whole screen', steps: [`G.Walk.act('m-hand'); G.Walk.setMode('del'); 1`, 'wait:4000'] },
    { name: 'hud-third', title: '"Nearer, farther": the slider up, and the camera leaves the head and backs away', steps: ['size:1180,820', SOFA, `(()=>{ const W=G.Walk,p=W.p; p.x=30; p.z=-6; p.y=64; p.yaw=0; p.pitch=-.1; p.fly=true; W.act('fly'); W.setZoom(.6); return 1 })()`, 'wait:9000'] },
  ],
};

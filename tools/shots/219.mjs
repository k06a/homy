// crouch (▼ in flight) exactly the size of the jump (▲) above it, on the smallest and the largest phones, upright and on its side
import { game, TOWN } from './lib.mjs';
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
const start = [...game(TOWN, 20261129), Q, 'wait:20000'];
const fly = `(()=>{ const W = G.Walk; if (!W.p.fly) W.act('fly'); W.layoutHud(); return 1 })()`;
const walk = `(()=>{ const W = G.Walk; if (W.p.fly) W.act('fly'); W.layoutHud(); return 1 })()`;
export default {
  scenes: [
    { id: 'max', w: 430, h: 932, dpr: 2, start, shots: [
      { name: 'flying-pro-max', title: 'iPhone Pro Max, flying: ▼ is as large as ▲ above it', steps: [fly, 'wait:4000'] },
      { name: 'walking-pro-max', title: 'iPhone Pro Max, on foot: crouch ⤵️ is as large as the jump', steps: [walk, 'wait:4000'] },
    ] },
    { id: 'se', w: 320, h: 568, dpr: 2, start, shots: [
      { name: 'flying-320', title: 'The smallest phone (320×568), flying', steps: [fly, 'wait:4000'] },
    ] },
    { id: 'land', w: 852, h: 393, dpr: 2, start, shots: [
      { name: 'flying-landscape', title: 'Phone on its side, flying', steps: [fly, 'wait:4000'] },
    ] },
  ],
};

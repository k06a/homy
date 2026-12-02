// the backpack 🎒 beside ☰; the hand row in one line again; on a small phone the right column keeps clear of 🎥👁️🔭
import { game, TOWN } from './lib.mjs';
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
const start = [...game(TOWN, 20261129), Q, 'wait:20000'];
const tool = (m, lh) => `(()=>{ const W = G.Walk; if (!!W.lh !== ${!!lh}) W.act('m-hand'); W.setMode('${m}'); W.refreshSub(); W.layoutHud(); return 1 })()`;
export default {
  scenes: [
    { id: 'phone', w: 393, h: 852, dpr: 2, start, shots: [
      { name: 'backpack-by-menu', title: 'The backpack 🎒 beside ☰ at the top right; the eight hand buttons in one row at the bottom', note: 1, steps: [tool('look', 0), 'wait:4000'] },
    ] },
    { id: 'small', w: 320, h: 568, dpr: 2, start, shots: [
      { name: 'small-phone-pickaxe', title: 'A 320×568 phone, right hand, pickaxe: the green button sits clear of the 🎥👁️🔭 column', note: 1, steps: [tool('del', 0), 'wait:4000'] },
    ] },
  ],
};

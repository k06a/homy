// build 468: the settings tabs of ☰ are icons only
import { game, TOWN } from './lib.mjs';
const tab = t => `(()=>{const W=G.Walk; W.night=false; W.helpOn=false; W.mtab='${t}'; W.menu(1); return 1})()`;
export default {
  scenes: [
    { id: 'phone', w: 430, h: 860, start: game(TOWN, 20261139), shots: [
      { name: 'menu-icon-tabs', title: 'The settings tabs as icons only (World open)', note: 1, steps: [tab('w'), 'wait:3000'] },
    ] },
    { id: 'small', w: 320, h: 568, start: game(TOWN, 20261139), shots: [
      { name: 'menu-icon-tabs-320', title: 'Icons only on the smallest phone (System open)', note: 1, steps: [tab('s'), 'wait:3000'] },
    ] },
  ],
};

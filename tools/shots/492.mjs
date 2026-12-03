// build 486: every saved world says how much it weighs (the list of worlds and ☰ → 🌍 World)
import { game, TOWN } from './lib.mjs';
const SAVED = id => `until:(()=>{const e=G.Save.list().find(e=>e.id===${id}); return !!e && e.sz>0 && !G.Save.entBusy})()`;
export default {
  scenes: [
    { id: 'phone', w: 430, h: 860, start: game(TOWN, 20261139), shots: [
      { name: 'save-size-menu', title: 'The size of the save of this world on the World tab of the menu', note: 1,
        steps: ['G.Save.now(); G.Save.ent(); 1', SAVED('G.Save.id'), `(()=>{const W=G.Walk; W.night=false; W.helpOn=false; W.mtab='w'; W.menu(1); return 1})()`, 'wait:3000'] },
      { name: 'page-memory-system', title: 'The memory of the page on the System tab of the menu', note: 2,
        steps: [`(()=>{const W=G.Walk; W.mtab='s'; W.menu(1); return 1})()`, 'wait:3000'] },
      { name: 'save-size-list', title: 'The size of every saved world in the list of worlds', note: 1,
        steps: [`(()=>{window._id=G.Save.id; G.Walk.menu(0); G.Walk.exit(); return 1})()`, `until:G.Game.state!=='walk'`, SAVED('window._id'),
          `G.Save.clone(window._id).then(()=>{G.UIStart.pick(window._id)}); 1`, `until:G.Save.list().length===2 && document.querySelectorAll('.wlist .wsz').length===2`, 'wait:4000'] },
    ] },
  ],
};

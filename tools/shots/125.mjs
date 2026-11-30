// the start screen as one list: "New world" opening its options in place, saved worlds previewed before entering, the pack of house variants and floor cuts
import { READY } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#ver,#upd,#news,#toast{display:none!important}'; document.head.appendChild(s); return 1})()`;
const world = (P, seed) => [`Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.pick('new'); G.UIStart.render(); G.UIStart.setSeed(${seed}); 1`, 'wait:3000', 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:15000', 'G.Save.touch(); G.Save.now(); 1', 'wait:4000', 'G.Walk.exit(); 1', 'wait:3000'];
const CASTLE = { type: 'castle', floors: 3, site: ['sea', 'cliff'], biome: 'tropic', outs: ['shed', 'gazebo'] }, MINKA = { type: 'japan', floors: 1, site: ['lake', 'forest'], biome: 'sakura', outs: ['bath'] };
// a saved world chosen in the list, its surroundings loaded; the new world with every small picture taken
const SAVED = i => [`G.UIStart.pick(G.Save.list()[${i}].id); 1`, 'until:G.UIStart.sv && G.UIStart.sv.land && G.UIStart.sv.land._idle', 'wait:4000'];
const NEW = ['G.UIStart.pick("new"); 1', 'wait:2500', 'until:!G.UIStart.tq.length && !G.UIStart.tj', 'wait:6000'];
export default {
  start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); 1`, HIDE, READY, ...world(MINKA, 2024), ...world(CASTLE, 777)],
  shots: [
    { name: 'list-saved', title: 'One list: “New world” first, then the saved worlds with pictures. The chosen world is shown on the right as it was left, before entering; “Open” enters it', steps: SAVED(0) },
    { name: 'list-saved-other', title: 'Tapping another world shows that one; its actions (rename, seed, file, delete) sit in the chosen row', steps: SAVED(1) },
    { name: 'list-new', title: '“New world” opens its options in place; on the right the pack of house variants and the cuts floor by floor are pictures to tap', steps: [...NEW, 'G.UIStart.setVar(4); 1', ...NEW.slice(1)] },
    { name: 'list-new-floor', title: 'A floor picture cuts the house on the big view', steps: ['(()=>{const d=G.UIStart.demo; d.cut=d.plan.F; d.auto=false; d.pitch=1; G.UIStart.cutUI(); return 1})()', 'wait:5000'] },
    { name: 'ipad-landscape', title: 'iPad, landscape', steps: ['size:1024,768', ...SAVED(0)] },
    { name: 'ipad-portrait', title: 'iPad, portrait', steps: ['size:768,1024', ...NEW] },
    { name: 'phone-portrait-saved', title: 'Phone, portrait: the preview above, the list below', steps: ['size:393,852', ...SAVED(0)] },
    { name: 'phone-portrait-new', title: 'Phone, portrait: a new world', steps: NEW },
    { name: 'phone-landscape-new', title: 'Phone, landscape: a new world', steps: ['size:852,393', ...NEW] },
    { name: 'phone-landscape-saved', title: 'Phone, landscape: a saved world', steps: SAVED(1) },
  ],
};

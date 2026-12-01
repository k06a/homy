// a local copy of a world visited as a guest, kept among my worlds; 🧬 clones any saved world
import { READY } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#ver,#upd,#news,#toast{display:none!important}'; document.head.appendChild(s); return 1})()`;
const MINKA = { type: 'japan', floors: 1, site: ['lake', 'forest'], biome: 'sakura', outs: ['bath'] }, CASTLE = { type: 'castle', floors: 3, site: ['sea', 'cliff'], biome: 'tropic', outs: ['shed', 'gazebo'] };
const play = (P, seed) => [`Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.pick('new'); G.UIStart.render(); G.UIStart.setSeed(${seed}); 1`, 'wait:3000', 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:15000'];
// the second world plays the owner's world seen by a guest: the very code a guest runs on arrival (Save.visit) and while there (Save.mirror)
const VISIT = [`(()=>{ const S=G.Save; window._own=S.id; S.id=null; S.visit('demo|ABCDEF', S.name, 'Mila'); S.mirror(); return 1 })()`, 'wait:4000', 'G.Walk.exit(); 1', 'wait:3000', 'G.Save.remove(window._own).then(()=>G.UIStart.refresh()); 1', 'wait:2000'];
const SAVED = i => [`G.UIStart.pick(G.Save.list()[${i}].id); 1`, 'until:G.UIStart.sv && G.UIStart.sv.land && G.UIStart.sv.land._idle', 'wait:4000'];
export default {
  start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); 1`, HIDE, READY, ...play(MINKA, 2024), 'G.Save.touch(); G.Save.now(); 1', 'wait:4000', 'G.Walk.exit(); 1', 'wait:3000', ...play(CASTLE, 777), ...VISIT],
  shots: [
    { name: 'guest-copy', title: 'After a visit to somebody else\'s world its copy is in “My worlds”: “📋 Copy: world name (owner)”, ready to walk in alone', steps: SAVED(0) },
    { name: 'clone', title: '🧬 in the chosen row clones the world: a full copy with everything built, the residents and the player\'s spot, chosen at once', steps: ['document.querySelector(".wrow.on [data-act=clone]").click(); 1', 'wait:2000', 'until:G.UIStart.sv && G.UIStart.sv.land && G.UIStart.sv.land._idle', 'wait:4000'] },
    { name: 'phone-portrait', title: 'Phone, portrait: the actions of the chosen world sit under its name, so the name stays readable', steps: ['size:393,852', ...SAVED(1)] },
    { name: 'phone-narrow', title: 'The narrowest phone, 320 px', steps: ['size:320,640', 'wait:3000', 'document.querySelector(".wrow.on").scrollIntoView({ block: "center" }); 1', 'wait:2000'] },
  ],
};

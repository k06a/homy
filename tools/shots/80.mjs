// the tidied settings: the ☰ menu of the game and the world creation screen
import { TOWN } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
export default {
  start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(TOWN)}); G.UIStart.setSeed(20261129); 1`, HIDE, 'wait:25000'],
  shots: [
    { name: 'create-top', title: 'World creation: the seed has the only 🎲 for new variants, the 🔄 button under the house is gone', steps: [] },
    { name: 'create-world-view', title: 'World creation: the 🌍 World and 👀 View sections are named and built like the ones in the ☰ menu of the game', steps: [
      `document.querySelector('.opts').scrollTop = 99999; 1`, 'wait:1500'] },
    { name: 'menu', title: 'The ☰ menu: no minimap, third person and day and night switches; the help text is folded under ❓', steps: [
      'G.Game.play(); 1', 'wait:12000', `G.Walk.act('menu'); 1`, 'wait:4000'] },
    { name: 'menu-help', title: '❓ Help unfolds the controls reminder', steps: [`G.Walk.act('m-help'); 1`, 'wait:2000'] },
    { name: 'night-button', title: 'Day and night always cycle; 🌙 skips to the next nightfall (and 🌞 to the morning)', steps: [
      `G.Walk.act('menu'); G.Walk.act('night'); 1`, 'wait:9000'] },
  ],
};

// the last trims of the settings: no wind and walking sliders in the ☰ menu, no view distance on the world creation screen
import { TOWN } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
export default {
  start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(TOWN)}); G.UIStart.setSeed(20261129); 1`, HIDE, 'wait:25000'],
  shots: [
    { name: 'create-bottom', title: 'World creation ends with the 🌍 World section: the view distance control is gone, the preview follows the automatic quality', steps: [
      `document.querySelector('.opts').scrollTop = 99999; 1`, 'wait:1500'] },
    { name: 'menu', title: 'The ☰ menu: Hold FPS is the only quality control; the wind and walking speed sliders are gone', steps: [
      'G.Game.play(); 1', 'wait:12000', `G.Walk.act('menu'); 1`, 'wait:4000'] },
  ],
};

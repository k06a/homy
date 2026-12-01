// v203: denser screen settings, the little planet switch among them, a short name for the ⚖️ slider
import { game, TOWN } from './lib.mjs';
const menu = "(() => { const W = G.Walk; W.mtab = 'd'; W.helpOn = false; W.menu(1); })(); 1";
const tap = "document.querySelector('#menu [data-act=m-planet]').click(); 1";
// a software renderer takes longer over a picture than the message stays: keep it on screen for the shot
const keep = "(() => { const t = document.querySelector('#toast'); window._tk = new MutationObserver(() => { if (t.classList.contains('hidden')) t.classList.remove('hidden'); }); window._tk.observe(t, { attributes: true }); t.classList.remove('hidden'); return t.textContent; })()";
const drop = "(() => { window._tk.disconnect(); document.querySelector('#toast').classList.add('hidden'); return 1; })()";
export default {
  start: ['size:430,740', ...game(TOWN, 20261129, true), 'wait:2000'],
  shots: [
    { name: 'screen-tab', title: 'Screen and sound: four rows, the slider tracks are long', steps: [menu, 'wait:800'] },
    { name: 'screen-planet-tap', title: 'A tap on 🌎 names the switch and its new state', steps: [tap, keep, 'wait:300'] },
    { name: 'screen-landscape', title: 'The same phone on its side', steps: [drop, tap, 'wait:2500', drop, 'size:932,380', 'wait:1500', menu, 'wait:2500'] },
    { name: 'screen-small', title: 'A small phone (320 px wide)', steps: ['size:320,568', 'wait:1500', menu, 'wait:800'] },
  ],
};

// v200: the 🌎 "Little planet" switch in the ☰ menu
import { game, TOWN, view } from './lib.mjs';
const menu = "(() => { const W = G.Walk; W.mtab = 'w'; W.helpOn = false; W.menu(1); })(); 1";
const tap = "document.querySelector('#menu [data-act=m-planet]').click(); 1";
const shut = "(() => { const W = G.Walk; if (!document.querySelector('#menu').classList.contains('hidden')) W.menu(); })(); 1";
const high = '() => [0, 0, 150, .6, -.3]';
export default {
  start: ['size:900,560', ...game(TOWN, 20261129), 'wait:2000'],
  shots: [
    { name: 'planet-on', title: 'Little planet on (as before): the horizon is a curve', steps: [...view(high, 0, 30000, true)] },
    { name: 'planet-switch', title: 'The switch on the World tab of the ☰ menu', steps: [menu, 'wait:800'] },
    { name: 'planet-off', title: 'Switched off: a flat world up to the haze at the edge of the view', steps: [tap, 'wait:500', shut, 'wait:8000'] },
  ],
};

// Build 589: a shadow map answers for its box, and a shadow has the size of what casts it (Shadow in src/game/21_sun.js, shStill and
// shMove in src/game/20_gl.js). From the air: the land below and ahead is lit where nothing stands over it (a dark band lay across
// it from 60 m up, as wide as the shadow maps), and the player's own shadow on the sea from 12 m and from 60 m up.
import { game, TOWN, LOAD, view } from './lib.mjs';
import { LIB } from './shade.mjs';
const DAY = t => `(()=>{ const W = G.Walk; W.night = false; W.dayT = ${t}; G.Sky.t = null; G.Wx.mode = 1; G.Wx.dirty = true; if (!W.tp) W.act('tp'); return 1 })()`;
const HOME = up => view(`G => { const p = G.Walk.p, w = G.Walk.w; return [p.x, p.z, w.T.at(p.x, p.z) + ${up}, .6, -.75]; }`, 0, 9000, true);
export default {
  start: [...game(TOWN, 21), LIB],
  shots: [
    { name: 'flight-noon-140m', note: 1, title: 'A flight 140 m over the home at noon: the land and the sea below are lit, shadows lie only where something casts them. A dark band 64 m wide lay across the picture here', steps: [DAY(300), ...HOME(700)] },
    { name: 'flight-low-sun-40m', note: 1, title: 'The same 40 m up with a low sun: the long shadows are those of the trees and the hills, no band of shade under the player', steps: [DAY(40), ...HOME(200)] },
    { name: 'own-shadow-12m', note: 2, title: 'The player\'s own shadow on the sea from 12 m up, seen down the light: whole and sharp', steps: ['until:over(300, 60)', 'G.Walk.fov = 40; 1', 'wait:6000', LOAD, 'wait:9000'] },
    { name: 'own-shadow-60m', note: 2, title: 'From 60 m up the shadow has the same size (the rays of the sun are parallel) and is paler: the body covers less of the sun\'s disc', steps: ['until:over(300, 300)', 'G.Walk.fov = 12; 1', 'wait:6000', LOAD, 'wait:9000'] },
  ],
};

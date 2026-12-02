// Build 488: the water of the world is what the land holds (31_terrain.js WL_EVEN_GW, CUT_DRY_GW, BROOK_GW; 35_span.js). Each place twice:
// the world as it was made before the rule (its world version in the seed), and the same seed made now.
import { READY, LOAD, view } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// the world of the remark by its seed code (cliff + mountains, desert), typed into the start screen: a code keeps its world versions;
// now: the same code with the versions of this build
const CODE = '01712ad9782001431c3000a02281430c4000000200000000000000009204090180';
const code = now => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); G.UIStart.typed(${now ? `G.Seed.patch('${CODE}', G.GENV)` : `'${CODE}'`}); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'G.Wx.setMode && G.Wx.setMode(1); 1', 'wait:12000', HIDE, LOAD];
// a cliff world of seed 7 as it was made at world version gw (0: now)
const cliff = gw => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); G.UIStart.typed(G.Seed.enc(Object.assign({}, G.P, { site: ['cliff'], biome: 'meadow', town: 1 }, G.GENV${gw ? `, { gw: ${gw} }` : ''}), 7)); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'G.Wx.setMode && G.Wx.setMode(1); 1', 'wait:12000', HIDE, LOAD];
// looking at (tx, tz) from (x, z, y)
const look = (x, z, y, tx, tz, pitch) => view(`G => [${x}, ${z}, ${y}, Math.atan2(${tx} - ${x}, ${tz} - ${z}), ${pitch}]`, 0, 20000, true);
export default {
  scenes: [
    { id: 'cut-before', start: code(false), shots: [{ name: 'cut-before', note: 1, title: '🛣️ Before: right behind the house the cut of the road under the cliff filled with the water of the top, a wedge that ended in a wall at the asphalt', steps: look(318, 300, 118, 224, 378, -.6) }] },
    { id: 'cut-after', start: code(true), shots: [{ name: 'cut-after', note: 1, title: '🛣️ Now: the same place in the same seed. The road is drained and its slope is dry land', steps: look(318, 300, 118, 224, 378, -.6) }] },
    { id: 'seam-before', start: cliff(77), shots: [{ name: 'seam-before', note: 2, title: '🌊 Before: 1400 cells from the home the water level jumped from 20 to 60 along a straight line, the river and its bed stood as a wall of 40 cells', steps: look(1380, 600, 75, 1460, 537, -.4) }] },
    { id: 'seam-after', start: cliff(0), shots: [
      { name: 'seam-after', note: 2, title: '🏞️ Now: the same place in the same seed. The basin has a dry rim, no water stands against a wall', steps: look(1380, 600, 75, 1460, 537, -.4) },
      { name: 'rapids', note: 2, title: '🏞️ Now: the river leaves the basin as rapids, a step of one cell at a time, between dry banks', steps: look(1490, 590, 60, 1535, 537, -.45) }] },
  ],
};

// Build 512: two faults the test of borders found, both in the ways net. The same seeds twice: the world as it was made at the world
// version before each rule, and as it is made now.
//   the footpath: it kept its own height wherever the line it crossed was FP_CLR over it, also where that line lay on the ground: it
//   went through the embankment of a railway as a trench (35_span.js Span.fx, FP_ROOM_GW)
//   the airport road: the pad of the field levelled the land after the road was laid and cut the road down (38_air.js, AIR_RD_GW)
import { READY, LOAD, view } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// a world of the seed and its sites as it was made at world version gw (0: now)
const world = (seed, site, gw) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); G.UIStart.typed(G.Seed.enc(Object.assign({}, G.P, { site: ${JSON.stringify(site)}, biome: 'meadow', town: 1 }, G.GENV${gw ? `, { gw: ${gw} }` : ''}), ${seed})); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'G.Wx.setMode && G.Wx.setMode(1); 1', 'wait:12000', HIDE, LOAD];
// the camera at x, z, up cells over the higher of the land there and the land at tx, tz, looking at tx, tz
const AT = (x, z, tx, tz, up, pitch) => `G => { const T = G.Walk.w.T; return [${x}, ${z}, Math.max(T.at(${x}, ${z}), T.at(${tx}, ${tz})) + ${up}, Math.atan2(${tx} - ${x}, ${tz} - ${z}), ${pitch}]; }`;
const FOOT = AT(-2851, 1648, -2816, 1590, 22, -.55), AIR = AT(-1705, 4129, -1600, 4129, 14, -.28);
export default {
  scenes: [
    { id: 'foot-before', start: world(31337, ['cliff', 'sea'], 87), shots: [{ name: 'foot-before', note: 1, title: '🥾 Before: a footpath 19 cells under a railway went straight through its embankment and left a pit in the bed beside the track', steps: view(FOOT, 0, 20000, true) }] },
    { id: 'foot-after', start: world(31337, ['cliff', 'sea'], 0), shots: [{ name: 'foot', note: 1, title: '🥾 Now: the same place in the same seed. The footpath comes up onto the bed and crosses the track on it, and the bed is whole', steps: view(FOOT, 0, 20000, true) }] },
    { id: 'air-before', start: world(20261129, ['town'], 87), shots: [{ name: 'airroad-before', note: 2, title: '✈️ Before: the pad of the airport cut down the road that was already laid, and the road dropped into a pit in front of the terminal', steps: view(AIR, 0, 20000, true) }] },
    { id: 'air-after', start: world(20261129, ['town'], 0), shots: [{ name: 'airroad', note: 2, title: '✈️ Now: the same road in the same seed. The field stands at the height of its town and holds the road level as far as its pad reaches', steps: view(AIR, 0, 20000, true) }] },
  ],
};

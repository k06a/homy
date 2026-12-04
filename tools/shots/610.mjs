// Build 610: a waterfall is a step of its mountain (31_terrain.js Terr.fallOn, FALL_GW) and the snow of the heights feeds streams
// (Terr.melt). The place of the old home waterfall twice: the world as it was made a world version earlier (the tower) and the same
// seed made now; then the waterfall the new law finds on that mountain, and a melt water stream at the snow line.
import { READY, LOAD, view } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// a world by the sea under a mountain, seed 8, as it was made at world version gw (0: now), on a clear day
const world = gw => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); G.UIStart.typed(G.Seed.enc(Object.assign({}, G.P, { site: ['sea', 'mount'], biome: 'meadow', town: 1 }, G.GENV${gw ? `, { gw: ${gw} }` : ''}), 8)); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'G.Wx.mode = 1; G.Wx.dirty = true; G.Walk.night = false; G.Walk.dayT = 400; 1', 'wait:12000', HIDE, LOAD];
// the home waterfall of that world as it was made before (at -267,691, its foot at 93 and its top at 236: tools/falls.test.mjs gives
// the place): from the front, a little to the side and above
const OLD = `G => [-267 + 130, 691 - 280, 93 + 150, Math.atan2(-130, 300), -.3]`;
// the waterfall of the new law nearest the home: the home one, else the wild one of the squares around
const NEW = (side, back, up, pitch) => `G => { const T = G.Walk.w.T; let w = T.home; for (let r = 0; r < 5 && !w; r++) for (let j = -r; j <= r && !w; j++) for (let i = -r; i <= r && !w; i++) w = T.fall(i, j, false); const x = w.x + ${side}, z = w.z - ${back}; return [x, z, w.top + ${up}, Math.atan2(w.x - x, w.z + 10 - z), ${pitch}]; }`;
// a melt water stream: from over its bed a little way down, looking up it to the ice of the snout and the snow above
const MELT = `G => { const T = G.Walk.w.T; let w = null; for (let r = 0; r < 6 && !w; r++) for (let j = -r; j <= r && !w; j++) for (let i = -r; i <= r && !w; i++) { const v = T.spring(i, j); if (v && v.melt && T.stream(v).n >= 30) w = v; } const P = T.stream(w).P, k = 22 * 4, x = P[k], z = P[k + 1]; return [x, z, P[k + 2] + 14, Math.atan2(w.x - x, w.z - z), .12]; }`;
export default {
  scenes: [
    { id: 'tower-before', start: world(114), shots: [{ name: 'tower-before', note: 0, title: '🏔️ Before: the ledge of the waterfall behind the house is a block of rock of its own height, far over the land behind it', steps: view(OLD, 0, 20000, true) }] },
    { id: 'falls-after', start: world(0), shots: [
      { name: 'tower-gone', note: 0, title: '🏔️ Now: the same place in the same seed, the land as the mountain made it', steps: view(OLD, 0, 20000, true) },
      { name: 'fall', note: 1, title: '⛰️ The waterfall the mountain itself gives: a step of its slope, the top level with the land behind', steps: view(NEW(70, 150, 20, -.3), 0, 20000, true) },
      { name: 'fall-side', note: 1, title: '⛰️ The same waterfall from the side: nothing of it stands over the slope', steps: view(NEW(170, 20, 40, -.4), 0, 20000, true) },
      { name: 'melt', note: 2, title: '🧊 Melt water: a stream from under the ice at the lower edge of the permanent snow', steps: view(MELT, 0, 20000, true) }] },
  ],
};

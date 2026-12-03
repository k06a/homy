// v510: no crown hangs without its trunk (31_terrain.js TRUNK_GW, gw 87). Two places of two worlds made by the generators before (gw 86)
// and now (gw 87): a spruce whose trunk a bear's cave had cut through, a birch that stood in the mouth of a cave.
import { READY, LOAD, TOWN } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const P0 = { ...TOWN, biome: 'any', furnish: 0, relief: ['canyon', 'cave', 'volcano', 'rift', 'sink'] };
const start = (P, seed, gw) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); G.P.gw = ${gw}; G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE,
  `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; }; 1`,
  'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); 1', LOAD, 'wait:6000'];
// the eye D cells off (x, z) towards (ax, az), E cells over its ground, looking at the point H cells over the ground of (x, z)
const look = (x, z, ax, az, D, E, H) => [`(()=>{ const T = G.Walk.w.T, y = T.at(${x}, ${z}); return camAt(${x} + ${ax} * ${D}, ${z} + ${az} * ${D}, y + ${E}, ${x}, ${z}, y + ${H}); })()`, LOAD, 'wait:20000', LOAD, 'wait:6000'];
const pair = (id, P, seed, s) => [86, 87].map(gw => ({ id: `${id}-${gw === 86 ? 'before' : 'after'}`, w: 1280, h: 720, dpr: 1, start: start(P, seed, gw),
  shots: [{ name: `${s.name}-${gw === 86 ? 'before' : 'after'}`, title: (gw === 86 ? 'Before: ' : 'After: ') + s[gw], steps: s.steps }] }));
export default {
  scenes: [
    ...pair('lair', { ...P0, site: ['town', 'river'] }, 1258168502, { name: 'lair-hollow', steps: look(1239, -2141, 0, 1, 24, 10, 6),
      86: 'a bear dug its cave through the foot of a spruce 19 m tall: the trunk was cut and 9065 blocks of crown hung in the air', 87: 'no animal digs its cave, den or burrow by the trunk of a tree: the spruce stands on its trunk' }),
    ...pair('mouth', { ...P0, site: ['town'] }, 3600334687, { name: 'cave-mouth', steps: look(316, -3046, -.7, .7, 34, 12, 20),
      86: 'a birch stood in the mouth of a cave: nothing wild is drawn in such a column, so its trunk was gone and the crown hung over the hole', 87: 'no tree grows where a cave opens to the sky' }),
  ],
};

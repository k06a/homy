// v610: a road is as long as its climb (35_roads.js RD_CLIMB_GW, gw 115) and a crossing is held where its two roads can be (35_span.js
// XS_REACH_GW, gw 115), in the worlds where the critics found them (tools/critics.test.mjs, the same options), made by the generator
// before (gw 114) and now (gw 115).
import { READY, LOAD } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// the options a new player gets, as the critics make their worlds (tools/gen/lib.mjs DEF, tools/critics/lib.mjs spec)
const DEF = { type: 'any', floors: 2, beds: 3, baths: 2, area: 3, extras: ['furnish'], lot: 4, water: ['pool'], outs: [], yard: ['terrace', 'flowers'], trees: 1, fence: 1, roof: 'any', style: 'any', biome: 'any', town: 2, life: ['pet', 'wild', 'people', 'alien', 'magic'], relief: [], way: 'any', nb: 'any', hs: 0, ls: 0 };
const PA = { ...DEF, site: ['river', 'mount'] };
const start = (P, seed, gw) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); G.P.gw = ${gw}; G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE,
  `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; }; 1`,
  'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); 1', LOAD, 'wait:6000',
  `(()=>{ const T = G.Walk.w.T, k = T.link; return 'gw ' + T.gw + ' road to town: ' + (k ? k.s.name + ' at x ' + k.x + ', z ' + k.z0 + ' to ' + k.z1 : 'none'); })()`];
const SETTLE = [LOAD, 'wait:20000', LOAD, 'wait:6000'];
const at = (...a) => [`camAt(${a.join(', ')})`, ...SETTLE];
// the big map over a place: x, z, the cells across the screen
const MAP = (x, z, span) => `(()=>{ const B = G.BigMap; if (!B.on) B.open(); B.follow = false; B.cx = ${x}; B.cz = ${z}; const k = ${span} * B.k / Math.max(1, B.vw); B.zt = k; B.setZ(k); B.moved = true; return 'map z ' + k.toFixed(2) })()`;
// a road is as long as its climb: the track of Akurnes, a village 116 cells over its neighbour Seleyri (seed 880612074): 528 cells of
// line for a climb of 696
const B = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start(PA, 880612074, gw), shots: [
  t === 'before' ? { name: 'gate-before', note: 1, title: 'Before: the only road of the village of Akurnes ends 35 blocks under the village, at a wall of its ground', steps: at(3215, 2738, 172, 3345, 2765, 168) }
    : { name: 'gate-after', note: 2, title: 'After: the road comes into Akurnes at the level of its streets', steps: at(3330, 3052, 200, 3450, 3036, 186) },
  { name: 'climb-' + t, note: t === 'before' ? 1 : 2, title: t === 'before' ? 'Before, on the map: the track from Seleyri (left) runs straight up to Akurnes, 528 blocks for a climb that needs 696' : 'After, on the map: the track winds across the slope, 1104 blocks, and comes into Akurnes at the level of its streets', steps: [MAP(3100, 2750, 1300), 'wait:30000'] }] });
// a crossing is held where its two roads can be: the track of Santa Sole, a village 92 cells over its valley, and the motorway on the
// valley floor 400 cells out (seed 3477181103): the gate of the village
const D = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start(PA, 3477181103, gw), shots: [
  { name: 'cross-' + t, note: 4, title: t === 'before' ? 'Before: the track leaves the village of Santa Sole 42 blocks under its streets, held down by a crossing under the motorway of the valley 400 blocks on' : 'After: the track leaves Santa Sole at the level of its streets and comes down to the valley over the motorway', steps: at(-1700, 4540, 190, -1850, 4472, 135) }] });
// the motorway from the city of Huacheng down to Nordvik (seed 20261129): 320 cells for a fall of 36, steeper than its class in 19 places
const E = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start({ ...DEF, site: ['town', 'mount'] }, 20261129, gw), shots: [
  { name: 'motorway-' + t, note: 3, title: t === 'before' ? 'Before, on the map: the motorway from Huacheng (left) drops to Nordvik in 320 blocks, as steep as 1 in 4.5' : 'After, on the map: the same motorway leaves the city further north and comes down in a long curve of 864 blocks at 1 in 13', steps: [MAP(4800, 920, 1200), 'wait:30000'] }] });
export default {
  scenes: [B('climb-before', 114, 'before'), B('climb-after', 115, 'after'), D('cross-before', 114, 'before'), D('cross-after', 115, 'after'), E('motorway-before', 114, 'before'), E('motorway-after', 115, 'after')],
};

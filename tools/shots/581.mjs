// v581: a road is as long as its climb (35_roads.js RD_CLIMB_GW, gw 106) and a crossing is held where its two roads can be
// (35_span.js XS_REACH_GW, gw 106), in the worlds where the census of the gates found them (tools/gatelevel.test.mjs,
// tools/roadclimb.test.mjs), made by the generator before (gw 105) and now (gw 106).
import { READY, LOAD } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// the options a new player gets, as the critics make their worlds (tools/gen/lib.mjs DEF, tools/critics/lib.mjs spec)
const DEF = { type: 'any', floors: 2, beds: 3, baths: 2, area: 3, extras: ['furnish'], lot: 4, water: ['pool'], outs: [], yard: ['terrace', 'flowers'], trees: 1, fence: 1, roof: 'any', style: 'any', biome: 'any', town: 2, life: ['pet', 'wild', 'people', 'alien', 'magic'], relief: [], way: 'any', nb: 'any', hs: 0, ls: 0 };
const start = (P, seed, gw) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); G.P.gw = ${gw}; G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE,
  `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; }; 1`,
  'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); 1', LOAD, 'wait:6000',
  `(()=>{ const T = G.Walk.w.T; return 'gw ' + T.gw; })()`];
const SETTLE = [LOAD, 'wait:20000', LOAD, 'wait:6000'];
const at = (...a) => [`camAt(${a.join(', ')})`, ...SETTLE];
// the track of Akurnes, a village 116 cells over its neighbour Seleyri (seed 880612074): 528 cells of line for a climb of 696
const A = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start({ ...DEF, site: ['river', 'mount'] }, 880612074, gw), shots: [
  t === 'before' ? { name: 'gate-before', note: 1, title: 'Before: the only road of the village of Akurnes ends 35 blocks under the village, at a wall of its ground', steps: at(3215, 2738, 172, 3345, 2765, 168) }
    : { name: 'gate-after', note: 2, title: 'After: the road comes into Akurnes at the level of its streets', steps: at(3330, 3052, 200, 3450, 3036, 186) },
  { name: 'climb-' + t, note: t === 'before' ? 1 : 2, title: t === 'before' ? 'Before: the track runs straight up the mountain, too short for a climb of 116 blocks' : 'After: the same mountain, the track winds across the slope and round the cliffs', steps: at(2700, 2900, 380, 3200, 2780, 120) }] });
// the track of Santa Sole, a village 92 cells over its valley, and the motorway on the valley floor 400 cells out (seed 3477181103)
const B = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start({ ...DEF, site: ['river', 'mount'] }, 3477181103, gw), shots: [
  { name: 'cross-' + t, note: 4, title: t === 'before' ? 'Before: the track of Santa Sole was planned under the motorway on the valley floor and could not come down to it' : 'After: the same crossing, the track goes over the motorway', steps: at(-1560, 4250, 170, -1466, 4409, 80) }] });
// the motorway from the city of Huacheng down to Nordvik (seed 20261129): 320 cells for a fall of 36, steeper than its class in 19 places
const C = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start({ ...DEF, site: ['town', 'mount'] }, 20261129, gw), shots: [
  { name: 'motorway-' + t, note: 3, title: t === 'before' ? 'Before: the motorway from Huacheng drops to Nordvik in 320 blocks, steeper than a motorway goes' : 'After: the same motorway comes down in a long curve at 1 in 13', steps: at(4500, 1150, 330, 4850, 800, 80) }] });
export default {
  scenes: [A('climb-before', 105, 'before'), A('climb-after', 106, 'after'), B('cross-before', 105, 'before'), B('cross-after', 106, 'after'), C('motorway-before', 105, 'before'), C('motorway-after', 106, 'after')],
};

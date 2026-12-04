// v580: no settlement is left without a road by the home zone (35_roads.js RD_LONE_GW, gw 105), in the world where the reach critic
// found a village with no road (tools/critics.test.mjs, the same options: SEED=1767951604), made by the generator before (gw 104) and
// now (gw 105). Each place is shown from the same eye before and after.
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
const A = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start(PA, 1767951604, gw), shots: [
  { name: 'village-' + t, note: 1, title: t === 'before' ? 'Before: no road left the village of Hanahara, a river and the home street lay between it and its only neighbour' : 'After: a dirt road leaves Hanahara over the river towards the village on its own side of the home', steps: at(-40, 705, 96, -420, 745, 64) },
  { name: 'valley-' + t, note: 2, title: t === 'before' ? 'Before: the far bank of the river, fields all the way to the next village' : 'After: the road comes off the bridge and runs along the valley to Lipnik', steps: at(120, 860, 125, 230, 700, 64) }] });
// a gorge is closed over only in the land a road follows (35_span.js TN_GORGE_GW, gw 105): the motorway of seed 880612074 between
// two mountain cities, 1600 cells of it on a viaduct up to 110 cells over the land before, on the land and in its tunnels now
const B = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start(PA, 880612074, gw), shots: [
  { name: 'ridge-' + t, note: 5, title: t === 'before' ? 'Before: the motorway on a wall of fill over the fields of the valley, on its way up to a viaduct 110 blocks high, lifted there by a saddle in the ridge it should pass under' : 'After: the same valley, the motorway on the land', steps: at(1350, -3000, 300, 1718, -3394, 170) }] });
// the bed of a road keeps its cells under a footpath (35_span.js FP_BED_GW, gw 105): the dirt road of seed 1622755537 at 539,1253,
// its side cut down to the planks of the footbridge that runs along it over a gorge
const C = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start({ ...DEF, site: 'any' }, 1622755537, gw), shots: [
  { name: 'kerb-' + t, note: 4, title: t === 'before' ? 'Before: the footpath along the dirt road cut the side of its embankment down to the planks of its own bridge' : 'After: the same place, the bed of the road whole beside the footbridge', steps: at(560, 1262, 96, 520, 1250, 84) }] });
export default {
  scenes: [A('lone-before', 104, 'before'), A('lone-after', 105, 'after'), C('kerb-before', 104, 'before'), C('kerb-after', 105, 'after'), B('ridge-before', 104, 'before'), B('ridge-after', 105, 'after')],
};

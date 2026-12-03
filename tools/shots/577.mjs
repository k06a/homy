// v569: the network fits what it meets (31_terrain.js RD_FIT_GW, gw 103), in the worlds made by the generators before (gw 102) and now
// (gw 103): the two worlds of the reach critic's first run where villages were cut off from the roads (tools/critics.test.mjs, the
// same options: SEED=1548020161 and SEED=567378838). Each place is shown from the same eye before and after.
import { READY, LOAD } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// the options a new player gets, as the critics make their worlds (tools/gen/lib.mjs DEF, tools/critics/lib.mjs spec)
const DEF = { type: 'any', floors: 2, beds: 3, baths: 2, area: 3, extras: ['furnish'], lot: 4, water: ['pool'], outs: [], yard: ['terrace', 'flowers'], trees: 1, fence: 1, roof: 'any', style: 'any', biome: 'any', town: 2, life: ['pet', 'wild', 'people', 'alien', 'magic'], relief: [], way: 'any', nb: 'any', hs: 0, ls: 0 };
const PA = { ...DEF, site: ['river'] }, PB = { ...DEF, site: ['town', 'river'] };
const start = (P, seed, gw) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); G.P.gw = ${gw}; G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE,
  `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; }; 1`,
  'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); 1', LOAD, 'wait:6000',
  `(()=>{ const T = G.Walk.w.T, k = T.link; return 'gw ' + T.gw + ' road to town: ' + (k ? k.s.name + ' at x ' + k.x + ', z ' + k.z0 + ' to ' + k.z1 : 'none'); })()`];
const SETTLE = [LOAD, 'wait:20000', LOAD, 'wait:6000'];
const at = (...a) => [`camAt(${a.join(', ')})`, ...SETTLE];
const A = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start(PA, 1548020161, gw), shots: [
  { name: 'field-' + t, note: 2, title: t === 'before' ? 'Before: the airfield of Phrapang lay across the road from the home street to the city' : 'After: the road to Phrapang runs clear to the city, the airfield keeps off it', steps: at(2195, -1330, 170, 2195, -1700, 76) },
  { name: 'arch-' + t, note: 4, title: t === 'before' ? 'Before: the arch of a deck bridge rose through its own deck' : 'After: the arch stays under its deck', steps: at(-4466, 86, 123, -4430, -36, 109) }] });
const B = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start(PB, 567378838, gw), shots: [
  { name: 'mouth-' + t, note: 2, title: t === 'before' ? 'Before: a ridge stood across the mouth of the road to town, at a narrow home street' : 'After: the road to town starts at the middle of the home street', steps: at(798, -18, 84, 798, -120, 66) },
  { name: 'crossing-' + t, note: 3, title: t === 'before' ? 'Before: the bank of a railway across a dirt road under a motorway' : 'After: the dirt road meets the track on the level, the motorway passes over both', steps: at(1712, 1486, 108, 1632, 1588, 70) },
  { name: 'airfield-' + t, note: 6, title: t === 'before' ? 'Before: the airfield of San Rosa, a city on a plateau, was a table 9 m over the valley' : 'After: no airfield where the land is not at the height of its town', steps: at(-1180, 3120, 160, -700, 3360, 112) }] });
export default {
  scenes: [A('river-before', 102, 'before'), A('river-after', 103, 'after'), B('town-before', 102, 'before'), B('town-after', 103, 'after')],
};

// v590: a tunnel is bored under a deck that clears it (35_tunnel.js TN_UNDER_GW, gw 108), in the world where the reach critic found
// no way for a car to San Azzurro (tools/critics.test.mjs, SEED=4242 SITE=river+mount), made by the generator before (gw 107)
// and now (gw 108). The eye stands in the east tube of the motorway's tunnel, 60 cells before the bridge of the railway over it.
import { READY, LOAD } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// the options a new player gets, as the critics make their worlds (tools/gen/lib.mjs DEF, tools/critics/lib.mjs spec)
const DEF = { type: 'any', floors: 2, beds: 3, baths: 2, area: 3, extras: ['furnish'], lot: 4, water: ['pool'], outs: [], yard: ['terrace', 'flowers'], trees: 1, fence: 1, roof: 'any', style: 'any', biome: 'any', town: 2, life: ['pet', 'wild', 'people', 'alien', 'magic'], relief: [], way: 'any', nb: 'any', hs: 0, ls: 0 };
const start = (P, seed, gw) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); G.P.gw = ${gw}; G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE,
  `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; }; 1`,
  'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); 1', LOAD, 'wait:6000', `(()=>{ return 'gw ' + G.Walk.w.T.gw; })()`];
const SETTLE = [LOAD, 'wait:20000', LOAD, 'wait:6000'];
const at = (...a) => [`camAt(${a.join(', ')})`, ...SETTLE];
const A = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start({ ...DEF, site: ['river', 'mount'] }, 4242, gw), shots: [
  { name: 'tunnel-' + t, note: 1, title: t === 'before' ? 'Before: a wall of rock across the motorway tunnel, under the bridge of a railway that passes 34 blocks over it' : 'After: the same tunnel, bored through under the bridge', steps: at(-3316, -1954, 76, -3262, -1899, 73) },
  { name: 'bridge-' + t, note: 1, title: t === 'before' ? 'Before: the bridge of the railway in its rift, over the tunnel' : 'After: the bridge stands as it stood, the tunnel passes under the floor of the rift', steps: at(-3350, -1800, 150, -3288, -1870, 100) }] });
export default { scenes: [A('tunnel-before', 107, 'before'), A('tunnel-after', 108, 'after')] };

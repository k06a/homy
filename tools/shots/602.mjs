// v602: a tunnel is bored under a deck that clears it (35_tunnel.js TN_UNDER_GW, gw 112), in the mountain world whose motorway passes
// in its tunnel under three bridges (tools/tnunder.test.mjs, SEED=4242 SITE=river+mount), made by the generator before (gw 111)
// and now (gw 112). The eye stands in the east tube of the motorway's tunnel, 120 cells before the bridge of the railway over it.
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
  { name: 'tunnel-' + t, note: 1, title: t === 'before' ? 'Before: a wall of rock across the motorway tunnel, under the bridge of a railway that passes 39 blocks over it' : 'After: the same tunnel, bored through under the bridge', steps: at(-3411, -2069, 76, -3328, -1969, 73) }] });
// a bridge keeps the clear way of every other road (35_span.js SP_WAY_GW, gw 112): the home road of seed 1532667026 (forest) on its bridge
// over the lake, where a track leaves it. The eye stands over the lane a car takes, 60 cells before the fork
const B = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start({ ...DEF, site: ['forest'] }, 1532667026, gw), shots: [
  { name: 'fork-' + t, note: 5, title: t === 'before' ? 'Before: the hangers of the track\'s suspension bridge stand in the lane of the home road, where the track leaves it over the lake' : 'After: one plain deck where the two roads part, both lanes clear', steps: at(2300, -464, 76, 2380, -527, 70) }] });
// a tunnel begins outside the junction of its road (35_tunnel.js TN_JUNC_GW, gw 112): the roundabout of seed 2224388239 (river + mount)
// where the road to Bir Rimal meets the ring of the city under a mountain. The eye stands over the island and looks at the mouth
const C = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start({ ...DEF, site: ['river', 'mount'] }, 2224388239, gw), shots: [
  { name: 'ring-' + t, note: 8, title: t === 'before' ? 'Before: the mouth of a tunnel stands inside a roundabout, its wall between the two tubes across the ring' : 'After: the tunnel begins past the roundabout, the ring is clear all the way round', steps: at(-2215, -3462, 112, -2214, -3400, 98) }] });
// the seam of a tunnel and the bridge its road comes out onto (35_span.js Span.apply, TN_UNDER_GW): the motorway of seed 2071191325
// (town + mount) at 501,3596, out of its tunnel onto a viaduct. The eye stands over the south carriageway of the viaduct, 70 cells before the mouth
const D = (id, gw, t) => ({ id, w: 1280, h: 720, dpr: 1, start: start({ ...DEF, site: ['town', 'mount'] }, 2071191325, gw), shots: [
  { name: 'mouth-' + t, note: 4, title: t === 'before' ? 'Before: a wall of rock across the lanes where the motorway tunnel comes out onto its viaduct' : 'After: the tunnel runs out onto the viaduct', steps: at(430, 3565, 137, 500, 3568, 131) }] });
export default { scenes: [A('tunnel-before', 111, 'before'), A('tunnel-after', 112, 'after'), B('fork-before', 111, 'before'), B('fork-after', 112, 'after'), C('ring-before', 111, 'before'), C('ring-after', 112, 'after'), D('mouth-before', 111, 'before'), D('mouth-after', 112, 'after')] };

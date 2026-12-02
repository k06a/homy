// v430: interchanges planned by nodes (35_span.js Xplan, gw 56), roads into a city along a radius onto a roundabout on its ring
// (35_roads.js radial), two roads that leave a town the same way as one road with a fork (35_roads.js fork). The same places of the
// same worlds made by the generators before (gw 55) and now (gw 56), from above.
import { READY, LOAD, TOWN } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// a new game of these options and seed, built by the world generator gw
const start = (P, seed, gw) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); G.P.gw = ${gw}; G.UIStart.build(); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE,
  `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; }; 1`,
  'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); G.Quality.err=()=>2.2; G.Walk.w.lodC=260; 1', LOAD, 'wait:6000'];
// from above: the eye E cells up and back (south-west) of (x, z), looking down at it
const above = (x, z, E = 520) => [`(()=>{ const T = G.Walk.w.T, y = T.at(${x}, ${z}); return camAt(${x} - ${E} * .45, ${z} - ${E} * .45, y + ${E}, ${x}, ${z}, y); })()`, LOAD, 'wait:20000', LOAD, 'wait:6000'];
const pair = (id, seed, shots) => [55, 56].map(gw => ({ id: `${id}-${gw === 55 ? 'before' : 'after'}`, w: 1280, h: 720, dpr: 1, start: start(TOWN, seed, gw),
  shots: shots.filter(s => !s.only || s.only === gw).map(s => ({ name: `${s.name}-${gw === 55 ? 'before' : 'after'}`, title: (gw === 55 ? 'Before: ' : 'After: ') + s[gw], steps: s.steps })) }));
export default {
  scenes: [
    ...pair('ring', 99, [
      { name: 'ring-radial', steps: above(2073, 1703, 420), 55: 'a road into the city met its ring on a diamond whose ramps lay across the roads beside it', 56: 'the road comes into the city along a radius and meets the ring on a roundabout, level with it' },
      { name: 'corridor', steps: above(1976, 1906, 480), 55: 'two roads out of the city ran side by side, one on top of the other at another height', 56: 'one road out of the city, the lesser leaves it at a fork the way an exit leaves a motorway' },
    ]),
    ...pair('tangent', 123456, [
      { name: 'tangent', steps: above(830, -1420, 560), 55: 'a road grazed the ring of the city and lay on top of it before it crossed', 56: 'the road comes in square to the ring' },
      { name: 'motorway', steps: above(150, -930, 640), 55: 'a motorway into the city met its ring on a diamond squeezed between the ring and the streets', 56: 'the motorway comes in along a radius and meets the ring on a roundabout, level with it' },
    ]),
  ],
};

// Build 749: the traffic of the home street comes from its roads and goes on (tools/rdhome.test.mjs). Three minutes of traffic, then a look
// along the street from above the gate: cars in both lanes. (Before: an empty street, and a queue that stands where the road ends.)
import { game, TOWN } from './lib.mjs';
const LIVE = `(()=>{ const T = G.Town, p = G.Walk.p, x = p.x, z = p.z; G.Walk.night = false; G.Walk.dayT = 400; G.Fp.on = false; p.fly = true; if (!window.LV) { G.Bake.soft = make => make(); window.LV = 1; } for (let i = 0; i < 1800; i++) { p.x = x; p.z = z; T.update(1 / 30, p); } console.log('engine lanes', T.cars.filter(c => c.mode === 'lane').length); return 1 })()`;
const LOOK = `(()=>{ const T = G.Town, p = G.Walk.p, RD = G.dbg.ROAD; T.tip = 1; let best = p.x, n = -1; for (const c of T.cars) if (c.mode === 'lane' && Math.abs(c.x - p.x) < 700) { const k = T.cars.filter(q => q.mode === 'lane' && q.x > c.x - 5 && q.x < c.x + 160).length; if (k > n) { n = k; best = c.x; } } Object.assign(p, { x: best - 45, z: RD.c, vy: 0, yaw: Math.PI / 2, pitch: -.32 }); p.y = G.Ground.road(p.x, p.z) + 22; console.log('engine in view', n); return 1 })()`;
export default {
  start: game({ ...TOWN }, 20261139),
  shots: [{ name: 'home-street', note: 0, title: '🚗 The street by the house has its traffic again', steps: ['wait:9000', LIVE, 'wait:1500', LIVE, 'wait:1500', LIVE, LOOK, 'wait:9000', LOOK, 'wait:3000'] }],
};

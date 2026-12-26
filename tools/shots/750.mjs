// Build 750: a driver boxed in between two parked cars pulls out without touching them (tools/escape.lib.mjs, the scene boxed6), seen from
// above when his car is half out. (Before: come up to the van till the bumpers met he found no way, steered on without a plan and
// shoved the van out of its place.)
import { game, TOWN } from './lib.mjs';
import { lib } from '../escape.lib.mjs';
const COURSE = `(${lib.toString()})(); G.Town.update = () => {}; G.Bake.soft = make => make(); 1`;
const OVER = t => `(()=>{ const r = ESC.run('boxed6', 'new', { stop: ${t} }), W = G.Walk, p = W.p, c = ESC.it; W.night = false; W.dayT = 400; G.Fp.on = false; if (!p.fly) W.act('fly');
  const look = () => Object.assign(p, { x: ESC.ox - 6, z: ESC.oz - 26, y: ESC.y0 + 52, vy: 0, yaw: 0, pitch: -.86 }); for (let i = 0; i < 30; i++) { look(); W.update(1 / 60); } look(); return r.t + ' ' + r.how + ' touch ' + r.touch + ' at ' + (c.x - ESC.ox).toFixed(1) + ',' + (c.z - ESC.oz).toFixed(1); })()`.replace(/\n/g, ' ');
// (the floor of the course is 400 cells wide: the frames of a software card are few, its meshes are asked for here)
const MESHED = 'until:(() => { const w = G.Walk.w, p = G.Walk.p; for (let i = 0; i < 4; i++) w.update(p.x, p.y, p.z, 60); return !w.dirty.size && !w.gdirty.size; })()';
export default {
  start: game({ ...TOWN }, 20261129),
  shots: [{ name: 'boxed-in', note: 0, title: '🚗 Out from between two parked cars without a scratch', steps: ['wait:9000', COURSE, OVER(8), MESHED, 'wait:5000'] }],
};

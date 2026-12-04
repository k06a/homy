// Build 580: the finish of a house on a lot of its own (src/game/36_detail.js Detail.rain): gutters and downpipes, rain chains under
// upturned eaves, spouts through the parapet of an adobe roof
import { game, TOWN, LOAD } from './lib.mjs';
const run = secs => `(()=>{ const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z,yw=p.yaw,pt=p.pitch; for(let i=0;i<30*${secs};i++){ W.update(1/30); p.x=x;p.y=y;p.z=z;p.vy=0;p.yaw=yw;p.pitch=pt; } return 1 })()`;
// the camera before the wall of the home that carries what `pick` names (a pipe of the record of the finish, else the front corner):
// out cells off the wall, side cells along it, up cells over the ground
const cam = (pick, out, side, up) => `(()=>{ const W = G.Walk, w = W.w, l = w.lot, m = l.meta, f = m.fin || { pipes: [] }, P = m.plan, q = (${pick})(f, P) || [-1, -1, 30, 0, 0], p = W.p;
  const nx = q[0] - q[3], nz = q[1] - q[4], x = m.ox + q[0] + .5, z = m.oz + q[1] + .5; W.night = false; W.dayT = 400; p.fly = true;
  p.x = x + nx * ${out} - nz * ${side}; p.z = z + nz * ${out} + nx * ${side}; p.y = w.ly + ${up}; p.vy = 0; p.yaw = Math.atan2(x - p.x, z - p.z); p.pitch = Math.atan2(w.ly + q[2] * .62 - p.y, Math.hypot(p.x - x, p.z - z));
  return 'pipes ' + f.pipes.length + ' gutter ' + (f.gut | 0) + ' chains ' + (f.chains | 0) + ' spouts ' + (f.spouts | 0) + ' at ' + [p.x, p.y, p.z].map(Math.round); })()`.replace(/\n/g, ' ');
const front = `(f, P) => f.pipes.find(p => p[1] < 0) || f.pipes[0]`, corner = `(f, P) => [-1, -1, 40, 0, 0]`;
const scene = (id, P, seed, shots) => ({ id, start: [...game({ ...TOWN, site: ['river'], town: 0, garage: 0, trees: 0, flowers: 0, ...P }, seed, true), '(()=>{ G.Fp.on = false; G.Walk.night = false; G.Walk.dayT = 400; return 1 })()', LOAD], shots });
const shot = (name, note, title, pick, out, side, up) => ({ name, note, title, steps: [cam(pick, out, side, up), run(2), LOAD, 'wait:15000', LOAD, 'wait:8000'] });
export default { scenes: [
  scene('cottage', { type: 'cottage' }, 20261139, [
    shot('home-gutter', 1, 'The home: a gutter along the eaves, a downpipe down a whole piece of wall, a swan neck under the soffit', front, 58, 30, 34),
  ]),
  scene('minka', { type: 'japan', biome: 'sakura' }, 20261141, [
    shot('home-chains', 2, 'Rain chains under the upturned corners of a minka', corner, 50, 44, 30),
  ]),
  scene('adobe', { type: 'adobe', biome: 'desert' }, 20261142, [
    shot('home-spouts', 3, 'Spouts through the parapet of an adobe house', `(f, P) => [-1, P.D >> 1, 40, 0, P.D >> 1]`, 60, 30, 36),
  ]),
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };

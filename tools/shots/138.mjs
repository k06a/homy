// the horse and the unicorn swim in deep water instead of running along the bottom
import { game, TOWN } from './lib.mjs';
// lake(): the nearest deep water around the home → [x, z, surface]. mount(): a unicorn from the catalog under the player.
// drop(): the ridden unicorn is put over the lake and falls in. ride(n): n frames of full throttle. side(a, pitch): the camera.
const LIB = `window.lake = () => { const W = G.Walk, w = W.w, s = w.meta.spawn, wat = (x, y, z) => { const id = w.get(x, y, z); return id && w.transp[id] === 2; };
  for (let r = 8; r < 260; r += 4) for (let a = 0; a < 6.28; a += 4 / r) { const x = Math.floor(s.x + Math.cos(a) * r), z = Math.floor(s.z + Math.sin(a) * r);
    for (let y = Math.floor(s.y) + 12; y > s.y - 30; y--) { if (w.solid(x, y, z)) break; if (wat(x, y, z)) { let d = 0; while (wat(x, y - d, z)) d++; if (d >= 12 && wat(x + 14, y, z) && wat(x - 14, y, z) && wat(x, y, z + 14) && wat(x, y, z - 14)) return window.LK = [x + .5, z + .5, y + 1]; break; } } }
  return 'no lake'; };
window.mount = () => { const W = G.Walk, p = W.p, s = W.w.meta.spawn; if (p.fly) W.act('fly'); W.night = false; window.UC = G.Fauna.adopt(G.Town.it('unicorn'), p.x + 2, p.y, p.z, 0); G.Drive.enter({ beast: UC, n: 0, now: 1 }); return !!W.ride; };
window.hc = () => G.Walk.ride && G.Walk.ride.car;
window.drop = () => { const c = hc(); c.x = LK[0]; c.z = LK[1]; c.y = LK[2] + 3; c.v = 0; c.vy = 0; c.gnd = false; G.Town.place(c, 0); return 1; };
window.ride = n => { const W = G.Walk, c = hc(); W.joy = [0, -1]; let lo = 1e9, tr = []; for (let i = 0; i < n; i++) { W.update(1 / 60); lo = Math.min(lo, c.y - LK[2]); if (i % 12 === 0) tr.push((c.y - LK[2]).toFixed(1) + (c.swim ? 's' : '') + '/' + (c.x - LK[0]).toFixed(0) + '/' + c.vy.toFixed(0)); } window.TR = tr.join(' '); W.joy = [0, 0]; return [c.id, c.swim, G.Sea.h(c.x, c.z), G.Drive.horseSurf(c.x, c.z, c.y), (c.y - LK[2]).toFixed(2), lo.toFixed(2), c.v.toFixed(1), c.gnd, TR].join(' '); };
window.turn = n => { const W = G.Walk, c = hc(), y0 = c.yaw, x0 = c.x, z0 = c.z; W.joy = [1, 0]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; return ['turn', (c.yaw - y0).toFixed(2), Math.hypot(c.x - x0, c.z - z0).toFixed(2), c.gait.toFixed(2)].join(' '); }; window.side = (a, pt) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = hc().yaw + a; p.pitch = pt == null ? -.2 : pt; return 1; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
export default {
  start: [...game(TOWN, 20261129), LIB, Q, 'wait:20000', 'lake()', 'mount()', 'wait:2000', 'drop()', `(()=>{ const c = hc(); return [c.y - LK[2], c.vy, c.mode, c.swim].join(' ') })()`, 'wait:8000', `(()=>{ const c = hc(); return [c.y - LK[2], c.vy, c.mode, c.swim, c.x - LK[0], c.z - LK[1]].join(' ') })()`],
  shots: [
    { name: 'swim-side', title: 'In deep water the unicorn swims: the back and the rider stay above the surface', steps: ['ride(60)', 'side(1.9, -.2)', 'wait:8000'] },
    { name: 'swim-behind', title: 'The view from behind while swimming across the lake', steps: ['ride(12)', 'turn(41)', 'side(0, -.3)', 'wait:8000'] },
    { name: 'swim-shallows', title: 'Where the water gets shallow it stands on the bottom again', steps: ['ride(300)', 'side(2.2, -.2)', 'wait:8000'] },
  ],
};

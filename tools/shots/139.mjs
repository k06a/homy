// a vehicle at speed breaks through a fence and a house wall; the blocks scatter and stay as rubble; one undo step puts everything back
import { game, TOWN } from './lib.mjs';
// car(kind, x, z, yaw): a vehicle on the home lot with the player at the wheel. go(n, thr): n frames with the throttle held.
// ram(v, n): the same at a given speed. cam(yaw, pitch): the third person view. look(x, y, z, yaw, pitch): the player gets out and flies there.
const LIB = `window.car = (kind, x, z, yaw) => { const W = G.Walk, p = W.p; if (p.fly) W.act('fly'); W.night = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); }
  if (window.HC) { HC.mode = 'park'; HC.v = 0; }   /* the last test car stays where it was left: its driver would drive it off and crush or hit things into the undo list */
  const c = G.Town.build(kind, x, z, yaw, { solo: 1, seed: 7 }); c.empty = true; c.crew.length = 0; c.occ.length = 0;   /* (nobody in it, like a car left parked, 74_town.js: with every seat taken the wheel is not given up) */ if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = Math.floor(W.w.meta.spawn.y); c.mode = 'park'; c.v = 0; G.Town.place(c, 0);
  Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = yaw; return c.mode; };
window.go = (n, thr) => { const W = G.Walk, c = HC; G.Drive.tank = 1, W.joy = [0, thr == null ? -1 : thr]; for (let i = 0; i < n; i++) W.update(1 / 60); G.Drive.tank = 1, W.joy = [0, 0]; return [c.x.toFixed(1), c.z.toFixed(1), c.v.toFixed(1), G.Hist.list.map(h => h.cells).join('+'), G.Crash.list.length].join(' '); };
window.ram = (v, n) => { HC.v = v; return go(n); };
window.cam = (yaw, pitch) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = yaw; p.pitch = pitch; return 1; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (W.ride) { HC.v = 0; G.Drive.exit(true); G.Drive.end(); } if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, Q, 'wait:8000'],
  shots: [
    { name: 'crash-fence', title: 'A car at speed goes through the garden fence: the pickets fly apart', steps: ['car("car", 8.5, 22.5, Math.PI)', 'go(38)', 'cam(Math.PI + .9, -.35)', 'go(8)', 'go(10)', '(()=>{ G.Crash.hold = 1; return 1 })()', 'wait:4000'] },
    { name: 'crash-fence-rubble', title: 'The gap is as wide as the car, and the blocks of the fence lie on the road as ordinary blocks', steps: ['(()=>{ G.Crash.hold = 0; return 1 })()', 'go(60)', 'look(8.5, 84, 16, Math.PI, -1)', 'wait:6000'] },
    { name: 'crash-wall', title: 'A brick wall needs a good run-up: the car is inside the house, the rubble lies on both sides of the hole', steps: ['car("car", 78.5, 22.5, 0)', 'ram(45, 14)', 'ram(HC.v, 39)', 'look(97, 74, 14, -.62, -.28)', 'wait:8000'] },
    { name: 'crash-undo', title: 'One undo step puts the wall back and takes the rubble away', steps: ['(()=>{ G.Build.undoLast(); return G.Hist.at })()', 'wait:8000'] },
  ],
};

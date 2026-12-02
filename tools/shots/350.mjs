// v350: at the wheel the jump button is the horn (📯, hold it; Space too); a horse or a camel keeps its jump, a fast car its nitro
import { game, TOWN } from './lib.mjs';
// car(kind, x, z, yaw, seed): a vehicle on the street with the player at the wheel; go(n): n frames with the gas held; cam(yaw, pitch): third person
const LIB = `window.car = (kind, x, z, yaw, seed) => { const W = G.Walk, p = W.p, T = G.Town; if (p.fly) W.act('fly'); if (W.tp) W.act('tp'); W.night = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } T.carT = 1e9; T.routeT = 1e9; T.cars.length = 0;
  const c = T.build(kind, x, z, yaw, { solo: 1, seed }); T.cars.push(c); const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(W.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0; T.place(c, 0);
  Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = yaw; return c.id; };
window.go = (n, thr, st) => { const W = G.Walk; W.joy = [st || 0, thr == null ? -1 : thr]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; return HC.v.toFixed(1); };
window.cam = (yaw, pitch) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = yaw; p.pitch = pitch; return 1; }; 1`.replace(/\n/g, ' ');
// the button where the jump was: what it shows and what it holds
const BTN = `(()=>{ G.Walk.refreshActs(); const b = document.querySelector('#acts')._n[3]; return b.dataset.hold + ' ' + b.textContent; })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'horn-on-jump', title: 'At the wheel the jump button turned into the horn 📯: hold it to honk (Space and H do the same); 📻 the radio stays beside it', steps: ['car("car_mini", -40, -13.5, Math.PI / 2, 900)', 'go(40)', 'wait:3000', BTN, 'wait:300'] },
    { name: 'horn-on-jump-held', title: 'Held down: the button lights up and the car sounds its own two notes for as long as the finger stays', steps: ['cam(Math.PI / 2 + 2.3, -.3)', '(()=>{ G.Walk.keys.horn = true; const b = document.querySelector("#acts")._n[3]; b.classList.add("down"); return G.Walk.keys.horn })()', 'go(3)', 'wait:6000'] },
  ],
};

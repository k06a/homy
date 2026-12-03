// a scooter rider no longer jumps off: they step back on the deck and ride along behind the player, then take the scooter back
import { game, TOWN } from './lib.mjs';
// scoot(id, x, z, yaw): a scooter of the street with its rider by the house, the player gets on. go(n, thr, st): n frames with the joystick held.
// cam(dy, pitch): the third person view turned dy from the heading of the scooter. off(): the player gets off and the world runs 2 s.
const LIB = `window.scoot = (want, x, z, yaw) => { const W = G.Walk, p = W.p, T = G.Town; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (p.fly) W.act('fly'); W.night = false; T.carT = 1e9; T.routeT = 1e9; T.cars.length = 0;
  let c = null; for (let s = 1; s < 200 && !c; s++) { const q = T.build('scoot', x, z, yaw, { solo: 1, seed: s * 7919 }); if (q && q.id === want) c = q; }
  T.cars.push(c); const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(W.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0; T.place(c, 0);
  Object.assign(p, { x: x + 2, y: c.y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0 }); G.Drive.end(); return c.id; };
window.go = (n, thr, st) => { const W = G.Walk; W.joy = [st || 0, thr == null ? -1 : thr]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; return HC.v.toFixed(1); };
window.cam = (dy, pitch) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = HC.yaw + dy; p.pitch = pitch; return 1; };
window.off = () => { const W = G.Walk; W.joy = [0, 0]; G.Drive.exit(); for (let i = 0; i < 900 && W.ride; i++) { W.update(1 / 60); if (G.Drive.tr) G.Drive.end(); if (W.ride && !G.Drive.halt) G.Drive.exit(); } for (let i = 0; i < 120; i++) W.update(1 / 60); if (W.tp) W.act('tp'); const p = W.p; p.yaw = Math.atan2(HC.x - p.x, HC.z - p.z); p.pitch = -.15; return HC.mode; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'scooter-get-on', title: 'The player takes the deck of a kick scooter: its rider steps back and rides along instead of jumping off', steps: ['scoot("kick_scooter", -40, -13.5, Math.PI / 2)', 'cam(Math.PI / 2 + .35, -.22)', 'wait:5000'] },
    { name: 'kick-scooter-two-riders', title: 'Two on a kick scooter: the rider holds on behind the player and leans with it into the turn', steps: ['go(70)', 'go(22, -1, 1)', 'cam(-Math.PI / 2 - .3, -.2)', 'go(2, -1, 1)', 'wait:6000'] },
    { name: 'escooter-two-riders', title: 'The same on an electric scooter', steps: ['scoot("escooter", -40, -13.5, Math.PI / 2)', 'go(70)', 'go(22, -1, -1)', 'cam(Math.PI / 2 + .3, -.2)', 'go(2, -1, -1)', 'wait:6000'] },
    { name: 'rider-rides-away', title: 'The player gets off: the rider takes the bar again and rides on with their life', steps: ['off()', 'wait:6000'] },
  ],
};

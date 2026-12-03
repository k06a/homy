// v396: a horn makes the people in front step aside each in their own manner (79_mind.js MIND_DODGE): a child runs, the old shuffle,
// the frightened leap, the cross glare and shake a fist, the stubborn stand a moment, the kind wave the car on; drivers of the town honk too
import { game, TOWN } from './lib.mjs';
// car(kind, x, z, yaw, seed): a vehicle with the player at the wheel; cam(yaw, pitch): third person; mix(): the manners of everybody;
// crowd(): the car 16 cells behind the busiest spot among the people, facing it; honk(): the horn held 0.4 s, the manners of those who step aside
const LIB = `window.car = (kind, x, z, yaw, seed) => { const W = G.Walk, p = W.p, T = G.Town; if (p.fly) W.act('fly'); if (W.tp) W.act('tp'); W.night = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } T.carT = 1e9; T.routeT = 1e9;
  const c = T.build(kind, x, z, yaw, { solo: 1, seed }); T.cars.push(c); const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(W.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0; T.place(c, 0);
  Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = yaw; return c.id; };
window.cam = (yaw, pitch) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = yaw; p.pitch = pitch; return 1; };
window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.mix = () => { const M = G.Mind, h = {}; for (const c of M.bodies()) { const k = M.manner(c, 1234); h[k] = (h[k] || 0) + 1; } return JSON.stringify(h); };
window.line = () => { const T = G.Town, L = T.ppl.filter(c => c.inst && c.inst.hip && !c.dog); let i = 0;
  for (const c of L) { const x = -26 + (i % 4) * 3.2 + (i >> 2) * 1.6, z = -13.5 + ((i * 5) % 7 - 3) * 1.1; c.hide = false; c.x = x; c.z = z; const g = G.Ground.at(x, z, HC.y + 4); c.y = g == null ? HC.y : g; c.yaw = -Math.PI / 2 + (i % 3 - 1) * .8; c.steps = [{ t: 'wait', s: 120 }]; c.cur = null; c.pause = 0; c.dg = null; c.gait = 0; i++; }
  return L.length + ' people on the road'; };
window.fake = () => { G.Walk.keys.horn = false; G.Drive.exit(true); G.Drive.end(); const p = G.Walk.p; p.x = -30; p.z = -2; HC.mode = 'lane'; HC.v = 0; HC.wq = G.Town.ppl.find(c => c.inst && c.inst.hip && !c.dog); G.Pilot.honk(HC, { patience: 0, aggr: .9 }, 0); return 1; };
window.honk = () => { G.Walk.keys.horn = true; run(.4); G.Walk.keys.horn = false; const out = []; for (const c of G.Mind.bodies()) if (c.dg && c.dg.m) out.push(c.dg.m); return out.join(' '); }; 1`.replace(/\n/g, ' ');
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000', 'until:G.Mind.bodies().length > 6'],
  shots: [
    { name: 'honk-manners', title: 'A horn: the people on the road step aside each in their own way, and the nearest say why (the face shows the manner: 😜 a child runs off, 🧓 the old shuffle, 😱 a leap, 😤 a fist, 🤨 standing their ground, 🙏 a polite wave)', steps: ['mix()', 'car("car_mini", -44, -13.5, Math.PI / 2, 900)', 'line()', 'run(.3)', 'honk()', 'run(.4)', '(()=>{ cam(Math.PI / 2 - .3, -.3); return 1 })()', 'wait:5000'] },
    { name: 'honk-after', title: 'A moment later: the cross one still shakes a fist at the car, the kind one waves it on, a child is already off', steps: ['run(1.2)', 'wait:5000'] },
    { name: 'driver-honks', title: 'A driver of the town honks at whoever stands on the road and does not go (sooner and twice if impatient): the same manners answer', steps: ['line()', 'run(.3)', 'fake()', 'wait:1200', '(()=>{ G.Pilot.honk(HC, { patience: 0, aggr: .9 }, 0); return [...new Set(G.Mind.bodies().filter(c => c.dg).map(c => c.dg.m))].join(" ") })()', 'run(.8)', 'cam(-Math.PI / 2 - .9, -.3)', 'wait:5000'] },
  ],
};

// everything explodes: cars lose mass and burn (20–60%) until the fire brigade comes, or fly apart at once (≥60%); furniture breaks into cubes; one undo step
import { game, TOWN } from './lib.mjs';
// run(s): s seconds of game time. look(x, y, z, yaw, pitch): the player flies there. car(x, z, yaw): a parked car. put(x, z, n): a charge of power n.
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.gy = (x, z) => { const w = G.Walk.w; let y = Math.floor(w.T.at(x, z)) + 3; while (!w.get(x, y - 1, z)) y--; return y; };
window.put = (x, z, n, y) => { const w = G.Walk.w; y = (y == null ? gy(x, z) : y) - 1; G.Walk.setMode('boom'); G.Boom.setPow(n); G.Boom.last = 0; G.Build.tap({ x, y, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y, z) || 1 }); G.Walk.setMode('look'); return G.Boom.list.length; };
window.car = (x, z, yaw) => { const c = G.Town.build('car', x, z, yaw, { solo: 1, seed: 7 }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = gy(x, z); c.mode = 'park'; c.v = 0; G.Town.place(c, 0); return c; }; 1`.replace(/\n/g, ' ');
const hold = v => `(()=>{ G.Crash.hold = ${v}; return 1 })()`;
const CAM = 'look(-16, gy(-16, 22) + 22, 64, Math.PI, -.42)', NEAR = 'look(8.5, gy(8, 22) + 22, 40, Math.PI, -.85)';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, '(()=>{ G.Quality.lock = 7; G.Fp.on = false; return 1 })()', 'wait:6000',
    '(()=>{ window.C1 = car(8.5, 22.5, Math.PI / 2); window.C2 = car(-40.5, 22.5, Math.PI / 2); return G.Town.cars.length })()'],
  shots: [
    { name: 'boom-cars-set', title: 'Two parked cars and two charges: a weak one five cells from the red car, a strong one right by the far car', steps: ['put(8, 16, 2)', 'put(-40, 19, 6)', CAM, 'run(2)', 'wait:5000'] },
    { name: 'boom-cars-blast', title: 'The far car lost more than 60% of its mass: it flies apart at once, nothing is left to burn', steps: [CAM, 'run(8.2)', hold(1), 'wait:5000'] },
    { name: 'boom-car-fire', title: 'The red car lost about 45%: it is scorched and burns. A passer-by calls the fire brigade; without it the car would blow up in half a minute', steps: [hold(0), 'run(4)', 'G.Crash.settle()', NEAR, 'wait:5000'] },
    { name: 'boom-car-wreck', title: 'Where the far car stood only its cubes lie around', steps: ['look(-40.5, gy(-40, 22) + 22, 38, Math.PI, -.95)', 'wait:5000'] },
    { name: 'boom-car-repaired', title: 'The fire brigade came in time: the fire is out and the car is repaired', steps: ['run(26)', 'G.Crash.settle()', NEAR, 'wait:5000'] },
    { name: 'boom-cars-undo', title: 'Two undo steps: the blown-up car is back, and so are the lawn and the fence', steps: ['(()=>{ G.Build.undoLast(); G.Build.undoLast(); return run(.3) })()', CAM, 'wait:5000'] },
    { name: 'boom-yard-set', title: 'The garden table with its chairs and a charge of power 3 next to them', steps: ['(()=>{ const w = G.Walk.w, b = w.insts.find(i => i && /garden table/i.test(G.Cmd.iname(i))), d = G.Cmd.ibox(b); window.SP = [(d[0] + d[3]) >> 1, b.y, (d[2] + d[5]) >> 1]; return SP })()', '(()=>{ const [x, y, z] = SP; return put(x + 3, z, 3) })()', '(()=>{ const [x, y, z] = SP; return look(x + 3, y + 14, z + 20, Math.PI, -.55) })()', 'run(1)', 'wait:5000'] },
    { name: 'boom-yard', title: 'The table and the chairs break into cubes and fly apart with the lawn', steps: ['run(10)', 'G.Crash.settle()', 'wait:6000'] },
    { name: 'boom-yard-undo', title: 'One undo step puts the lawn and every piece of furniture back', steps: ['(()=>{ G.Build.undoLast(); return run(.3) })()', 'wait:6000'] },
  ],
};

// after a blast nothing hangs: things, parked cars, people and animals over a crater come down into it; one undo step puts them back
import { game, TOWN } from './lib.mjs';
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.gy = (x, z) => { const w = G.Walk.w; let y = Math.floor(w.T.at(x, z)) + 3; while (!w.get(x, y - 1, z)) y--; return y; };
window.car = (x, z, yaw) => { const c = G.Town.build('car', x, z, yaw, { solo: 1, seed: 7 }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = gy(x, z); c.mode = 'park'; c.v = 0; G.Town.place(c, 0); return c; };
window.tb = () => G.Walk.w.insts.find(i => i && /garden table/i.test(G.Cmd.iname(i)));
window.settle = () => { G.Crash.settle(); return 1; }; 1`.replace(/\n/g, ' ');
const steps = s => { const o = []; for (let i = 0; i < s; i++) o.push('run(1)', 'wait:250'); return o; };   // the gravity kernel answers between the steps
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, '(()=>{ G.Quality.lock = 7; G.Fp.on = false; return 1 })()', 'wait:6000',
    '(()=>{ window.C1 = car(8.5, 22.5, Math.PI / 2); window.CY0 = C1.y; const t = tb(), b = G.Cmd.ibox(t); window.TB = [(b[0] + b[3]) >> 1, t.y, (b[2] + b[5]) >> 1]; return TB })()'],
  shots: [
    { name: 'fall-set', title: 'Two charges in the ground: one under the garden table, one under a parked car', steps: ['(()=>{ const [x, y, z] = TB; G.Crash.hold = 1; G.Boom.add(x, y - 10, z, 4, 1.5, true); G.Boom.add(8, Math.round(C1.y) - 11, 22, 6, 1.6, true); return 1 })()', '(()=>{ const [x, y, z] = TB; return look(x + 2, y + 14, z + 22, Math.PI, -.5) })()', 'wait:5000'] },
    { name: 'fall-table', title: 'The ground under the table is gone: the table and its chairs come down to the bottom of the crater instead of hanging in the air', steps: ['(()=>{ G.Crash.hold = 0; return 1 })()', ...steps(9), 'settle()', 'wait:5000'] },
    { name: 'fall-car', title: 'The car went down into its crater too (it lost about half its mass, so it burns until the fire brigade comes)', steps: ['look(8.5, CY0 + 26, 46, Math.PI, -.8)', 'wait:5000'] },
    { name: 'fall-undo', title: 'Two undo steps: the lawn, the table, the chairs and the car are back where they were', steps: ['(()=>{ G.Build.undoLast(); G.Build.undoLast(); return run(.3) })()', '(()=>{ const [x, y, z] = TB; return look(x + 2, y + 14, z + 22, Math.PI, -.5) })()', 'wait:5000'] },
  ],
};

// v326: up to 32 charges at once and charge power up to 14 (reach 100 blocks). One charge of power 14 by the town, seen from above
import { game, TOWN, view } from './lib.mjs';
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.gy = (x, z) => { const w = G.Walk.w; let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; }; 1`.replace(/\n/g, ' ');
const steps = s => { const o = []; for (let i = 0; i < s; i++) o.push('run(.5)', 'wait:250'); return o; };
const EYE = view('G => [60, 150, gy(60, -40) + 200, Math.PI, -.8]', 0, 8000, true);
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, '(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Law.harm = () => false; return 1 })()', 'wait:6000'],
  shots: [
    { name: 'boom-r100-before', title: 'The town before: a charge of the new top power 14 (reach 100 blocks) is set by the houses', steps: [...EYE, 'wait:8000'] },
    { name: 'boom-r100-crater', title: 'One charge of power 14: a crater 200 blocks across. Most of what it tore out is dust, 20,000 blocks fly out and lie around the rim; undo brings all of it back', steps: ['(()=>{ G.Boom.add(60, gy(60, -40), -40, 14, .05, true); return 1 })()', ...steps(16), '(()=>{ G.Crash.settle(); return 1 })()', ...EYE, 'wait:8000'] },
  ],
};

// a hundred charges going off in one frame by the house (tools/boom100.bench.mjs measures the same field): the ball of each charge, the
// picture of the world for gravity and the spot where every piece of rubble lands are worked out in the Rust core (BoomCore, 79_boom.js)
import { game, TOWN } from './lib.mjs';
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.gy = (x, z) => { const w = G.Walk.w; let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
window.settle = () => { G.Crash.settle(); return 1; }; 1`.replace(/\n/g, ' ');
const steps = s => { const o = []; for (let i = 0; i < s; i++) o.push('run(.5)', 'wait:250'); return o; };   // the gravity kernel answers between the steps
const EYE = 'look(67, gy(67, -37) + 72, 4, Math.PI, -1.05)';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, '(()=>{ G.Quality.lock = 7; G.Fp.on = false; return 1 })()', 'wait:6000'],
  shots: [
    { name: 'boom100-set', title: 'A hundred charges of power 4 in a 10 × 10 grid by the house, all on the same fuse', steps: ['(()=>{ G.Crash.hold = 1; for (let j = 0; j < 100; j++) { const x = 40 + (j % 10) * 6, z = -10 - Math.floor(j / 10) * 6; G.Boom.add(x, gy(x, z), z, 4, 1.5, true); } return 1 })()', EYE, 'wait:6000'] },
    { name: 'boom100-after', title: 'They went off in one frame: one shared picture for gravity, the balls and the landing spots of the rubble in the Rust core. On a computer the whole blast took ~0.2 s of the longest frame instead of ~0.5 s, on a phone ~0.25 s instead of 1.7 s', steps: ['(()=>{ G.Crash.hold = 0; return 1 })()', ...steps(16), 'settle()', EYE, 'wait:8000'] },
    { name: 'boom100-undo', title: 'Every charge is one undo step: a hundred of them put the field back', steps: ['(()=>{ for (let i = 0; i < 100; i++) G.Build.undoLast(); return run(.3) })()', EYE, 'wait:6000'] },
  ],
};

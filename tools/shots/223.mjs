// dynamite after the fix: nothing vanishes, every block of the crater is thrown out and lands around; gravity brings down what lost its support; one undo step
import { game, TOWN } from './lib.mjs';
// run(s): s seconds of game time. stand(x, z, yaw, pitch): the player on the ground there. look(x, y, z, yaw, pitch): the player flies there.
// put(x, z, n, up): a charge of power n on the ground at (x, z), up cells above it. wall(x, z): the first z from z on where something stands at chest height.
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return [G.Boom.list.length, G.Crash.list.length, G.Hist.list.map(h => h.e + h.cells).join('+')].join(' '); };
window.stand = (x, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, z, y: Math.floor(W.w.T.at(x, z)), vy: 0, yaw, pitch }); run(.5); return p.y; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.gy = (x, z) => { const w = G.Walk.w; let y = Math.floor(w.T.at(x, z)) + 3; while (!w.get(x, y - 1, z)) y--; return y; };
window.put = (x, z, n) => { const w = G.Walk.w, y = gy(x, z) - 1; G.Walk.setMode('boom'); G.Boom.setPow(n); G.Boom.last = 0; G.Build.tap({ x, y, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y, z) }); return G.Boom.list.length; };
window.wall = (x, z) => { const w = G.Walk.w, y = Math.floor(w.T.at(x, z)) + 4; while (!w.get(x, y, z) && z < 200) z++; return z; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
const hold = v => `(()=>{ G.Crash.hold = ${v}; return 1 })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, Q, 'wait:8000'],
  shots: [
    { name: 'dynamite-set', title: 'Dynamite is a tool from the catalog: a tap sets a charge, the frame shows how far the blast will reach, ➖ ➕ change the power', steps: ['stand(8.5, 14.5, Math.PI, -.5)', 'put(8, 8, 6)', 'run(2)', '(()=>{ const y = gy(8, 5) - 1; G.Build.hit = { x: 8, y, z: 5, nx: 0, ny: 1, nz: 0, id: 1 }; return 1 })()', 'wait:4000'] },
    { name: 'dynamite-blast', title: 'Ten seconds later: the fireball, the smoke and the blocks flying out of the ball of the blast', steps: ['(()=>{ G.Fp.on = false; return 1 })()', 'look(22, gy(8, 8) + 14, 30, Math.PI + .6, -.4)', 'run(7.9)', hold(0), 'run(.18)', hold(1), 'wait:5000'] },
    { name: 'dynamite-crater', title: 'The crater in the lawn and the gap in the fence; the blocks that flew out lie around as ordinary blocks', steps: [hold(0), 'run(5)', 'look(8.5, gy(8, 8) + 22, 22, Math.PI, -1)', 'wait:8000'] },
    { name: 'dynamite-undo', title: 'One undo step puts back everything the blast took and takes the rubble away', steps: ['(()=>{ G.Build.undoLast(); return run(.2) })()', 'wait:8000'] },
    { name: 'dynamite-wall-set', title: 'A charge of full power at the wall of the neighbours’ house', steps: ['(()=>{ G.Fp.on = true; return 1 })()', '(()=>{ window.WZ = wall(78, 23); stand(78.5, WZ - 9, 0, -.35); return put(78, WZ - 1, 8) })()', 'run(3)', 'wait:5000'] },
    { name: 'dynamite-wall', title: 'The wall is gone, what hung over the hole came down with it, and the house stands open', steps: ['(()=>{ G.Fp.on = false; G.Walk.setMode("look"); return 1 })()', 'look(70, gy(78, WZ - 4) + 14, WZ - 42, .2, -.2)', 'run(12)', 'wait:9000'] },
    { name: 'dynamite-wall-undo', title: 'And one undo step rebuilds the house', steps: ['(()=>{ G.Build.undoLast(); return run(.2) })()', 'wait:9000'] },
  ],
};

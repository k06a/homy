// v482: a blast of the top power (14, reach 100 cells) on a phone takes ~145 MB at once instead of ~235 and keeps ~55 MB instead of ~100
// (typed cell lists, 10-byte undo records, undo steps made outside the blast); the crater is the same, undo still brings it all back
import { game, TOWN, LOAD } from './lib.mjs';
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.gy = (x, z) => { const w = G.Walk.w; let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
window.wall = (x, z) => { const w = G.Walk.w, y = Math.floor(w.T.at(x, z)) + 4; while (!w.get(x, y, z) && z < 200) z++; return z; }; 1`.replace(/\n/g, ' ');
const SET = `(()=>{ G.Mem.budget = 260; G.Fp.on = false; const W = G.Walk, w = W.w; W.setMode('boom'); G.Boom.setPow(1); for (let i = 0; i < 20; i++) W.act('pow+');
  const X = 78, Z = wall(78, 23) - 1, Y = gy(X, Z); window.SPOT = [X, Y, Z]; G.Boom.last = 0; G.Build.tap({ x: X, y: Y - 1, z: Z, nx: 0, ny: 1, nz: 0, id: w.get(X, Y - 1, Z) }); return G.Boom.pow })()`.replace(/\n/g, ' ');
const VIEW = `(()=>{ const [x, y, z] = SPOT; return look(x, y + 150, z + 210, Math.PI, -.6) })()`;
// in the air over the edge of the crater, where the exact voxels are drawn (seen from afar the far layers keep the old garden for a while)
const IN = `(()=>{ const [x, y, z] = SPOT; return look(x, y + 34, z + 88, Math.PI, -.62) })()`;
export default {
  scenes: [
    { id: 'top', w: 440, h: 796, start: [...game(TOWN, 20261129), LOAD, LIB, 'wait:3000', SET], shots: [
      { name: 'boom14-before', note: 1, title: 'A phone, power 14: the charge is set by the house', steps: [VIEW, 'wait:4000'] },
      { name: 'boom14-after', note: 1, title: 'The crater of power 14 on a phone: the same blast, about 90 MB less memory at its peak and half as much kept', steps: ['run(10.5)', 'wait:1500', 'run(3)', 'wait:1500', 'run(2)', '(()=>{ G.Crash.settle(); return 1 })()', IN, LOAD, 'wait:12000', LOAD, 'wait:6000'] },
      { name: 'boom14-undo', note: 1, title: 'One undo step brings it all back', steps: ['(()=>{ G.Build.undoLast(); return run(.3) })()', VIEW, LOAD, 'wait:12000', LOAD, 'wait:6000'] },
    ] },
  ],
};

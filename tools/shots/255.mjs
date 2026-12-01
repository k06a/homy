// the world core, step 2 and 3: a blast at a house wall whose collapse is solved by the Rust gravity kernel; a long flight away, while the
// columns of the crater are packed into the core's memory; back at the crater, everything is where it was
import { game, TOWN } from './lib.mjs';
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return [G.Boom.list.length, G.Crash.list.length, G.Fall.wx ? 'rust' : 'js'].join(' '); };
window.stand = (x, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, z, y: Math.floor(W.w.T.at(x, z)), vy: 0, yaw, pitch }); run(.5); return p.y; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.gy = (x, z) => { const w = G.Walk.w; let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
window.put = (x, z, n) => { const w = G.Walk.w, y = gy(x, z) - 1; G.Walk.setMode('boom'); G.Boom.setPow(n); G.Boom.last = 0; G.Build.tap({ x, y, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y, z) }); return G.Boom.list.length; };
window.wall = (x, z) => { const w = G.Walk.w, y = Math.floor(w.T.at(x, z)) + 4; while (!w.get(x, y, z) && z < 200) z++; return z; };
window.packed = () => { let n = 0, m = 0; for (const c of G.Walk.w.cols.values()) if (c.z) { n++; if (c.mod) m++; } return n + ' packed, ' + m + ' edited, ' + (G.Cold.bytes() / 1048576).toFixed(1) + ' MB'; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, '(()=>{ G.Quality.lock = 7; G.COLD.age = 40; G.COLD.every = 10; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'core-collapse', title: 'A charge of power 6 at the wall of the neighbours’ house: what came down over the hole was solved by the gravity kernel in Rust (the same cells as the JS one, about twice as fast)', steps: ['(()=>{ window.WZ = wall(78, 23); stand(78.5, WZ - 9, 0, -.35); G.Fp.on = false; return put(78, WZ - 1, 6) })()', '(()=>{ G.Walk.setMode("look"); return look(70, gy(78, WZ - 4) + 14, WZ - 42, .2, -.2) })()', 'run(12)', 'wait:9000'] },
    { name: 'core-away', title: 'Half a kilometre away: the columns of the crater nobody looks at are packed into the memory of the Rust core, 1 to 8 bits a block instead of 16', steps: ['look(560, 140, -300, 2.4, -.25)', 'wait:12000', 'packed()'] },
    { name: 'core-back', title: 'Back at the house: every block of the crater and the rubble is where it was, the columns came back from the core the moment they were needed', steps: ['look(70, gy(78, WZ - 4) + 14, WZ - 42, .2, -.2)', 'wait:12000'] },
  ],
};

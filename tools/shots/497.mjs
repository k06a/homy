// after a blast: nothing hangs within twice its reach, every inhabitant gets up and runs out of the danger zone, an animal in the crater
// stands on its feet
import { game, TOWN } from './lib.mjs';
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.gy = (x, z) => { const w = G.Walk.w; let y = Math.floor(w.T.at(x, z)) + 3; while (!w.get(x, y - 1, z)) y--; return y; };
window.pets = () => G.Fauna.list.filter(c => !c.in && !c.surfer && !c.aq && (c.mv === 'walk' || c.mv === 'hop')).slice(0, 6);
window.ring = (x, z, d) => { let k = 0; for (const c of pets()) { const a = k++ * 1.05 + .4; c.x = x + Math.sin(a) * (d + k % 3 * 3); c.z = z + Math.cos(a) * (d + k % 3 * 3); c.y = gy(Math.floor(c.x), Math.floor(c.z)); c.go = false; c.nv = null; c.em = null; c.wait = 3; } return k; };
window.settle = () => { G.Crash.settle(); return 1; }; 1`.replace(/\n/g, ' ');
const steps = s => { const o = []; for (let i = 0; i < s; i++) o.push('run(1)', 'wait:250'); return o; };   // the gravity kernel answers between the steps
export default {
  scenes: [
    { id: 'town',
    start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, '(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Law.harm = () => false; window.Y0 = gy(8, 8); window.H0 = G.Hist.at; return 1 })()', 'wait:6000'],
    shots: [
      { name: 'flee-before', title: 'The pets and the animals of the yard round a charge on the lawn (power 6): all of them are inside its danger zone, twice the reach of the blast', steps: ['(()=>{ ring(8, 8, 7); G.Crash.hold = 1; G.Boom.add(8, Y0, 8, 6, 1.2, true); return look(8.5, Y0 + 24, -14, 0, -.8) })()', 'wait:5000'] },
      { name: 'flee-run', title: 'Two seconds after the blast: everybody is on their feet and running out of the danger zone, whatever their temper (one rule for people, pets and wild animals)', steps: ['(()=>{ G.Crash.hold = 0; return run(3.2) })()', 'wait:300', 'run(.6)', '(()=>{ return look(8.5, Y0 + 36, -26, 0, -.8) })()', 'wait:5000'] },
      { name: 'flee-feet', title: 'An animal that ended up in the crater: it falls to the bottom, stands on its feet (it used to be drawn turned on its back) and scrambles out', steps: [...steps(8), 'settle()', '(()=>{ const c = pets()[0]; c.x = 8.5; c.z = 9.5; c.y = Y0 + 2; c.go = false; c.em = null; c.wait = 30; window.PC = c; return run(2.5) })()', '(()=>{ return look(PC.x + 1, PC.y + 7, PC.z - 9, 0, -.6) })()', 'wait:5000'] },
      { name: 'rim-far', title: 'A power-10 blast (reach 32 cells) by the house: within its reach and twice as far nothing is left hanging, the crater edge is ragged without lone floating cubes, earth and sand fell like everything else', steps: ['(()=>{ G.Boom.add(8, gy(8, 8), 8, 10, .3, true); return run(.5) })()', ...steps(14), 'settle()', ...steps(3), 'settle()', '(()=>{ return look(8, Y0 + 52, -62, 0, -.72) })()', 'wait:6000'] },
      { name: 'rim-close', title: 'The rim of the same crater up close: every block rests on a face of another, the house cut by the blast lost what no longer had support', steps: ['(()=>{ return look(8, Y0 + 14, -32, 0, -.45) })()', 'wait:6000'] },
      { name: 'rim-undo', title: 'Undo brings everything back, one step per blast (and one for each wall a driver has rammed since): the ground, the house, the trees', steps: ['(()=>{ window.HN = G.Hist.list.slice(H0, G.Hist.at).map(c => c.e).join(" "); while (G.Hist.at > H0) G.Build.undoLast(); return run(.5) })()', 'HN', '(()=>{ return look(8, Y0 + 52, -62, 0, -.72) })()', ...steps(12), 'wait:6000'] },   // (hundreds of chunks are meshed again, a few a frame)
    ],
    },
  ],
};

// v324: the repair crews run on the shared world tick (Lock, 71_lock.js), so every player sees the same truck, crew and cells at the same
// moment. The pictures follow one crew from the street; tools/lockfix.test.mjs (SHOTS=dir) makes the side-by-side of two devices.
import { game, TOWN } from './lib.mjs';
// run(s): s seconds of the world. till(cond): run until cond (at most 300 s). look(x, y, z, yaw, pitch): the player flies there.
// A0(): the state of the crew's Lock agent (ph 1 drive out, 2 work, 3 board, 4 drive back). The police are kept away (Law.harm)
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.till = (f, max) => { let i = 0; for (; i < (max || 300) * 10 && !f(); i++) run(.1); return i / 10; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.A0 = () => { const a = [...G.Lock.A.values()].find(a => a.k === 'fix' && !a.gone); return a && a.s; }; 1`.replace(/\n/g, ' ');
const TOP = 'look(-57, 122, -46, 0, -.78)', NEAR = 'look(-60, 82, -4, 0, -.42)', SIDE = 'look(-28, 86, -30, -.55, -.38)';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, '(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Law.harm = () => false; G.FIX.wait = 3; G.Walk.dayT = 420; return 1 })()', TOP, 'wait:4000',
    '(()=>{ G.Boom.blast({ x: -60, y: 65, z: 29, n: 3, own: true }); run(3); G.Crash.settle(); return G.Fix.sites.length })()'],
  shots: [
    { name: 'lock-arrive', title: 'The works truck has come along the street and the crew is out: on every player’s screen at the same tick, from one route event', steps: [
      'till(() => A0() && A0().ph === 2 && A0().t > 40)', TOP, 'wait:6000'] },
    { name: 'lock-work', title: 'The crew at work: which cell is done at which tick follows from the job event alone, so every device shows the same holes filled', steps: [
      'till(() => A0() && A0().ph === 2 && A0().w > 300)', NEAR, 'wait:5000'] },
    { name: 'lock-done', title: 'Done: the wall is as the world made it, the crew boards and the truck drives off', steps: [
      'till(() => !A0() || A0().ph >= 3)', 'run(1)', SIDE, 'wait:5000'] },
  ],
};

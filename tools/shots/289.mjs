// v289: the builders put the fallen bricks back into their own places. A blast at a neighbour's house; the crew comes, and every hole is
// matched with a fallen block of the same kind that flies from the heap back into it; only what is missing comes from the truck
import { game, TOWN } from './lib.mjs';
// run(s): s seconds of the world. till(cond): run until cond (at most 300 s). look(x, y, z, yaw, pitch): the player flies there.
// S0(): the repair site. The police are kept away (Law.harm) so that the player stays to watch
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.till = (f, max) => { let i = 0; for (; i < (max || 300) * 10 && !f(); i++) run(.1); return i / 10; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.S0 = () => G.Fix.sites[0]; 1`.replace(/\n/g, ' ');
const FAR = 'look(-34, 92, -52, -.32, -.42)', NEAR = 'look(-60, 82, -4, 0, -.42)', SIDE = 'look(-28, 86, -30, -.55, -.38)';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, '(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Law.harm = () => false; G.Walk.dayT = 420; return 1 })()', FAR, 'wait:4000'],
  shots: [
    { name: 'fix-heap', title: 'A charge of power 3 at the front of a neighbour’s house: the bricks of the wall lie scattered over the lawn', steps: [
      '(()=>{ G.Boom.blast({ x: -60, y: 65, z: 29, n: 3, own: true }); run(3); G.Crash.settle(); return G.Fix.sites.length })()', NEAR, 'wait:5000'] },
    { name: 'fix-back', title: 'The builders pick the fallen bricks up and put each back into its own place: the cubes fly from the heap into their holes', steps: [
      'till(() => S0().ph === 2 && S0().t > 22)', NEAR, 'wait:5000'] },
    { name: 'fix-whole', title: 'Done: the wall, the window and the lawn are as the world made them; only furniture bits went into the truck', steps: [
      'till(() => S0().ph !== 2)', 'run(1)', SIDE, 'wait:5000'] },
  ],
};

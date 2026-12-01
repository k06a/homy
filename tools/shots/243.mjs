// v243: repair crews. A blast at a neighbour's house: half a minute later a works truck with three builders in hard hats comes along the roads from the
// yard of the nearest town; they clear the debris into the bed and hammer the wall and the lawn back cube by cube, as the world made them
import { game, TOWN } from './lib.mjs';
// run(s): s seconds of the world. till(cond): run until cond (at most 300 s). look(x, y, z, yaw, pitch): the player flies there.
// S0(): the repair site. The police are kept away (Law.harm) so that the player stays to watch
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.till = (f, max) => { let i = 0; for (; i < (max || 300) * 10 && !f(); i++) run(.1); return i / 10; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.S0 = () => G.Fix.sites[0]; 1`.replace(/\n/g, ' ');
const FAR = 'look(-34, 92, -52, -.32, -.42)', NEAR = 'look(-60, 82, -4, 0, -.42)', ROAD = 'look(-36, 84, -48, -.72, -.4)', SIDE = 'look(-28, 86, -30, -.55, -.38)';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, '(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Law.harm = () => false; G.Walk.dayT = 420; return 1 })()', FAR, 'wait:4000'],
  shots: [
    { name: 'fix-damage', title: 'A charge of power 3 at the front of a neighbour’s house: a hole in the wall, a crater, debris all over the lawn', steps: [
      '(()=>{ G.Boom.blast({ x: -60, y: 65, z: 29, n: 3, own: true }); run(3); G.Crash.settle(); return G.Fix.sites.length })()', 'wait:5000'] },
    { name: 'fix-truck', title: 'Half a minute later the works truck comes from the yard of the nearest town, amber lamps blinking', steps: [
      ROAD, 'till(() => S0().ph === 1)', 'till(() => S0().t > S0().pk.dT - 1)', 'wait:5000'] },
    { name: 'fix-debris', title: 'Three builders in hard hats get out and first gather the debris into the bed of the truck', steps: [
      'till(() => S0().ph === 2 && S0().t > 28)', SIDE, 'wait:5000'] },
    { name: 'fix-build', title: 'Then they hammer the wall, the window and the lawn back cube by cube, exactly as the world made them', steps: [
      'till(() => S0().ph === 2 && S0().t > 64)', NEAR, 'wait:5000'] },
    { name: 'fix-done', title: 'Done: the house and the lawn are as they were; the crew walks back to the truck', steps: [
      'till(() => S0().ph !== 2)', 'run(1)', SIDE, 'wait:5000'] },
    { name: 'fix-leave', title: 'The truck drives off', steps: [ROAD, 'till(() => S0().ph === 4 && S0().t > .6)', 'wait:5000'] },
  ],
};

// the driver who manoeuvres (73_plan.js, 73_pilot.js): the cone course of tools/cones.mjs in the game, each exercise stopped half way
import { game, TOWN, LOAD } from './lib.mjs';
import { lib } from '../cones.lib.mjs';
// LIB: the course (CONES.run) on its floor high above the house; SEE(back, up, side): the eye behind and above the car of the course
const LIB = `(${lib.toString()})(); window.SEE = (back, up, side) => { const c = CONES.it, p = G.Walk.p, s = Math.sin(c.yaw), k = Math.cos(c.yaw); p.fly = true; p.x = c.x - s * back + k * side; p.z = c.z - k * back - s * side; p.y = c.y + up; p.vy = 0; p.yaw = Math.atan2(c.x - p.x, c.z - p.z); p.pitch = -Math.atan2(up - 2, Math.hypot(c.x - p.x, c.z - p.z)); G.Walk.night = false; G.Walk.dayT = 600; return 1; }; 1`;
const day = '(()=>{ G.Walk.dayT = 600; G.Fp.on = false; return 1 })()';
const ex = (name, title, stop, back, up, side) => ({ name: 'cones-' + name, title, steps: [`(()=>{ const r = CONES.run('${name}', null, null, false, ${stop}); SEE(${back}, ${up}, ${side}); return r.name + ' ' + r.t.toFixed(1) + ' s, cones hit ' + r.hits })()`, LOAD, 'wait:15000'] });
const cones = {
  id: 'cones', start: [...game(TOWN, 20261129), day, 'wait:20000', LIB],
  shots: [
    ex('parallel', 'Parallel parking between two cars outlined by cones: the driver backs in on the arc it planned, front wheels turned the way a real driver turns them', 5, -34, 40, 18),
    ex('garage', 'Backing into a box of cones from the lane passing it: two moves, no cone touched', 11, 30, 42, -20),
    ex('threept', 'Turning round in a street 1.5 car lengths wide: forward and back, a cell clear of the cones all the way', 9, 26, 46, 22),
    ex('deadend', 'Out of a blind alley: it backs out and turns round outside', 6, 34, 44, 16),
  ],
};
export default { scenes: [cones] };

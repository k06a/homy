// build 660: every driver sees the other vehicles and plans with their motion (Pilot.cars, 73_pilot.js): three stands of the arena
// (tools/arena.mjs) stopped part way, each driven by Pilot.drive alone (driver `bare`: what a taxi gets), the others by the same driver.
import { game, TOWN, LOAD } from './lib.mjs';
import { lib } from '../arena.lib.mjs';
const LIB = `(${lib.toString()})(); window.SEE = (back, up, side) => { const c = ARENA.it, p = G.Walk.p, s = Math.sin(c.yaw), k = Math.cos(c.yaw); p.fly = true; p.x = c.x - s * back + k * side; p.z = c.z - k * back - s * side; p.y = c.y + up; p.vy = 0; p.yaw = Math.atan2(c.x - p.x, c.z - p.z); p.pitch = -Math.atan2(up - 2, Math.hypot(c.x - p.x, c.z - p.z)); G.Walk.night = false; G.Walk.dayT = 600; return 1; }; 1`;
const day = '(()=>{ G.Walk.dayT = 600; G.Fp.on = false; return 1 })()';
const st = (stand, kind, title, stop, back, up, side) => ({ name: 'drivers-' + stand, title, steps: [`(()=>{ const r = ARENA.run('${stand}', 'bare', { stop: ${stop}, kind: '${kind}' }); SEE(${back}, ${up}, ${side}); return r.stand + ' ' + r.t.toFixed(1) + ' s, run into ' + r.bump })()`, LOAD, 'wait:15000'] });
const arena = {
  id: 'drivers', start: [...game(TOWN, 20261129), day, 'wait:20000', LIB],
  shots: [
    st('cross', 'car', 'A junction: the bus comes from the left and waits short of the crossing, the car on its right goes first', 5.2, -50, 70, 30),
    st('leader', 'car_van', 'A slow tractor ahead through an S: followed at a safe distance, not run into', 9, 60, 45, -30),
    st('oncoming', 'car', 'Two lanes through bends with a fire engine coming the other way: each keeps to its lane', 5.5, 50, 55, 0),
  ],
};
export default { scenes: [arena] };

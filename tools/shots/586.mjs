// the manoeuvre planner at work on the arena (tools/arena.mjs): the driver of the game stopped by a street half shut works out its way
// round; what the search costs is the `think` of the arena (tools/plancost.test.mjs holds it)
import { game, TOWN, LOAD } from './lib.mjs';
import { lib } from '../arena.lib.mjs';
const LIB = `(${lib.toString()})(); window.SEE = (back, up, side) => { const c = ARENA.it, p = G.Walk.p, s = Math.sin(c.yaw), k = Math.cos(c.yaw); p.fly = true; p.x = c.x - s * back + k * side; p.z = c.z - k * back - s * side; p.y = c.y + up; p.vy = 0; p.yaw = Math.atan2(c.x - p.x, c.z - p.z); p.pitch = -Math.atan2(up - 2, Math.hypot(c.x - p.x, c.z - p.z)); G.Walk.night = false; G.Walk.dayT = 600; return 1; }; 1`;
const day = '(()=>{ G.Walk.dayT = 600; G.Fp.on = false; return 1 })()';
const st = (name, stand, driver, title, stop, back, up, side) => ({ name, title, steps: [`(()=>{ const r = ARENA.run('${stand}', '${driver}', { stop: ${stop} }); SEE(${back}, ${up}, ${side}); return r.stand + ' ' + r.driver + ' ' + r.t.toFixed(1) + ' s, think ' + Math.round((G.Plan.work) / 1000) + 'k' })()`, LOAD, 'wait:15000'] });
const plan = {
  id: 'plancost', start: [...game(TOWN, 20261129), day, 'wait:20000', LIB],
  shots: [
    st('plan-round', 'obstacle', 'pilot', 'A street half shut: the driver of the game in the middle of the manoeuvre it worked out, forward and back between the kerbs. The search is the same as before and costs a third of the time', 30, 40, 50, 0),
    st('plan-past', 'obstacle', 'pilot', 'Past the second bar: three searches on this stand, 418 thousand bodies set against the blocks, the number the arena now scores', 60, 40, 50, 0),
  ],
};
export default { scenes: [plan] };

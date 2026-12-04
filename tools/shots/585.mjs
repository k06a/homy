// the driving arena (tools/arena.mjs) in the game, each stand stopped part way; the house is the corner a taxi once went through
import { game, TOWN, LOAD } from './lib.mjs';
import { lib } from '../arena.lib.mjs';
const LIB = `(${lib.toString()})(); window.SEE = (back, up, side) => { const c = ARENA.it, p = G.Walk.p, s = Math.sin(c.yaw), k = Math.cos(c.yaw); p.fly = true; p.x = c.x - s * back + k * side; p.z = c.z - k * back - s * side; p.y = c.y + up; p.vy = 0; p.yaw = Math.atan2(c.x - p.x, c.z - p.z); p.pitch = -Math.atan2(up - 2, Math.hypot(c.x - p.x, c.z - p.z)); G.Walk.night = false; G.Walk.dayT = 600; return 1; }; 1`;
const day = '(()=>{ G.Walk.dayT = 600; G.Fp.on = false; return 1 })()';
const st = (stand, driver, title, stop, back, up, side) => ({ name: 'arena-' + stand, title, steps: [`(()=>{ const r = ARENA.run('${stand}', '${driver}', { stop: ${stop} }); SEE(${back}, ${up}, ${side}); return r.stand + ' ' + r.driver + ' ' + r.t.toFixed(1) + ' s, hits ' + r.hits })()`, LOAD, 'wait:15000'] });
const arena = {
  id: 'arena', start: [...game(TOWN, 20261129), day, 'wait:20000', LIB],
  shots: [
    st('house', 'bare', 'A house two cells into the room the car needs on its way: the driver came at full speed and stands before the corner it used to go through', 12, 46, 30, -22),
    st('hairpins', 'pilot', 'Two hairpins back to back between kerbs: the nose swings wide of the way and still clears the outer kerb', 9, -30, 60, 20),
    st('obstacle', 'mpc', 'A street half shut from one side, then the other: a driver that rolls its plans forward goes round without stopping', 6.5, 40, 50, 0),
    st('humps', 'pilot', 'Humps, a kerb and a table ramp: what the springs meet at speed', 6.2, 44, 24, -26),
  ],
};
export default { scenes: [arena] };

// Drivers that turn round in several goes and pass each other on dirt roads (73_pilot.js, 73_plan.js, 74_town.js Town.pass): the scenes of
// the escape course (tools/escape.lib.mjs) on its floor high above the town, each stopped at its telling moment and seen from above.
import { game, TOWN } from './lib.mjs';
import { lib } from '../escape.lib.mjs';
const LIB = `(${lib.toString()})(); G.Town.update = () => {}; G.Quality.lock = 7; 1`;   // (the town traffic stands still: only the course moves)
// the camera over a point of the course: (x, z) local cells, h above the floor, looking along yaw, pitched down
const cam = `const W = G.Walk, p = W.p; W.night = false; G.Fp.on = false; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly');`;
const over = (x, z, h, yaw, pitch) => `(()=>{ ${cam} Object.assign(p, { x: ESC.ox + ${x}, z: ESC.oz + ${z}, y: ESC.y0 + ${h}, vy: 0, yaw: ${yaw}, pitch: ${pitch} }); const PITCH = ${pitch}; for (let i = 0; i < 30; i++) { W.update(1 / 60); p.pitch = PITCH; } return p.pitch.toFixed(2) + ' ' + (p.y - ESC.y0).toFixed(0) })()`;
// over the car of a turning run, from behind and above
const behind = (h, back, pitch) => `(()=>{ const c = ESC.it; ${cam} Object.assign(p, { x: c.x - Math.sin(c.yaw) * ${back}, z: c.z - Math.cos(c.yaw) * ${back}, y: ESC.y0 + ${h}, vy: 0, yaw: c.yaw, pitch: ${pitch} }); const PITCH = ${pitch}; for (let i = 0; i < 30; i++) { W.update(1 / 60); p.pitch = PITCH; } return p.pitch.toFixed(2) + ' ' + (p.y - ESC.y0).toFixed(0) })()`;
const run = (name, t) => `String(ESC.run('${name}', 'new', { stop: ${t} }).t)`;
const meet = (name, t) => `String(ESC.meet('${name}', { stop: ${t} }).t)`;
export default {
  start: [...game(TOWN, 20261129), LIB],
  shots: [
    { name: 'turn-bus', note: 1, title: '🔄 A bus turns round in a street not much wider than it is long: forward and back with the wheel turned, only the pedals and the wheel', steps: [run('narrow_car_bus', 30), behind(60, 40, -.95), 'wait:20000'] },
    { name: 'turn-yard', note: 1, title: 'Out of a yard strewn with crates and posts: the planner (hybrid A* with Reeds–Shepp curves) finds the way coarse to fine', steps: [run('clutter5', 9), behind(55, 30, -1.1), 'wait:20000'] },
    { name: 'bridge-ramp', note: 3, title: '🌉 Onto the bridge by its curved ramp: the room for a manoeuvre follows the real height of the ground, so the car no longer drops off it', steps: [run('bridge', 7), behind(26, 34, -.55), 'wait:20000'] },
    { name: 'dirt-pass', note: 4, title: '🛤️ On a dirt road both keep to the middle; meeting, each moves over to its right on a smooth S-curve', steps: [meet('meet', 8.6), over(0, -5, 75, Math.PI / 2, -1.5), 'wait:20000'] },
    { name: 'dirt-bay', note: 4, title: 'A single-track lane with a passing place: one waits in it, standing straight, the other drives by', steps: [meet('meetbay', 19.3), over(-8, 5, 80, Math.PI / 2, -1.5), 'wait:20000'] },
    { name: 'dirt-bus', note: 4, title: 'A car meets a bus in a lane with no room for both: the car backs up out of the lane and waits there while the bus comes through', steps: [meet('meetbus', 28.5), over(0, -65, 90, Math.PI / 2, -1.5), 'wait:20000'] },
  ],
};

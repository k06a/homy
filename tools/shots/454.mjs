// Build 454 (and the escape course, tools/escape.lib.mjs, for a bus backing out of a blind alley): the bus turns round at a ferry quay on a loop it can keep to (31_terrain.js QUAY_GW), the taxi as an ordinary car (79_taxi.js),
// a car waved down that stands (81_net.js trFix). Each scene in its own world.
import { game, TOWN } from './lib.mjs';
import { lib } from '../escape.lib.mjs';
const cam0 = `W.night = false; G.Fp.on = false; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly');`, cam = `const W = G.Walk, p = W.p; ${cam0}`;   // (cam0: where W and p are already there)
// the camera at (x, z), h above the ground there, looking along yaw, pitched down; the land around is made first
const at = (x, z, h, yaw, pitch) => `${cam} Object.assign(p, { x: ${x}, z: ${z}, y: G.Town.ground(${x}, ${z}, 90) + ${h}, vy: 0, yaw: ${yaw}, pitch: ${pitch} }); const PITCH = ${pitch}; for (let i = 0; i < 30; i++) { W.update(1 / 60); p.pitch = PITCH; }`;
// a bus put on the line of the ferry world some way before the turning place, driven by the physics until it comes within 8 cells of the
// point `pt` names (rc: the turning place), then everything stops and the camera looks down on it (the town runs again for the next shot)
const BUS = (pt, h) => `(()=>{ const w = G.Walk.w, rc = w.T.rdc, P = G.Town.net().bus, W = G.Walk, p = W.p; G.Law.harm = () => false;
  if (G.Town.u0) G.Town.update = G.Town.u0; else G.Town.u0 = G.Town.update;
  ${cam0} Object.assign(p, { x: rc.x, z: rc.z, y: G.Town.ground(rc.x, rc.z, 90) + 40 || 120, vy: 0 });
  for (let i = 0; i < 120; i++) { W.update(1 / 30); w.update(p.x, p.y, p.z, 60); }
  G.Town.cars.splice(0); const s0 = Math.max(10, P.loop - 160), c = G.Town.addRoute('car_bus', P, s0, [], { solo: true, seed: 11 }), [tx, tz] = (${pt})(rc); let f = 0, d = 1e9;
  for (; f < 30 * 60 && G.Town.cars.indexOf(c) >= 0 && (d = Math.hypot(c.x - tx, c.z - tz)) > 8; f++) { W.update(1 / 30); w.update(p.x, p.y, p.z, 60); }
  G.Town.update = () => {}; c.v = 0;
  Object.assign(p, { x: rc.x + rc.side * 20, z: rc.z - 30, y: G.Town.ground(rc.x, rc.z, 90) + ${h}, vy: 0, yaw: Math.PI, pitch: -1.45 }); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.pitch = -1.45; }
  return f + ' ' + Math.round(d) + ' ' + Math.round(c.x - rc.x) + ',' + Math.round(c.z - rc.z) })()`.replace(/\n/g, ' ');
// the taxi called to the player: frames until it stands at the kerb, then the camera behind and above the player
const TAXI = `(()=>{ const W = G.Walk, w = W.w, p = W.p; G.Law.harm = () => false; ${cam0} p.fly = false;
  Object.assign(p, { x: 40, z: -2, y: G.Town.ground(40, -2, 90) + 1, vy: 0 }); G.Taxi.call(p.x + 600, p.z); let f = 0;
  for (; f < 30 * 400 && G.Taxi.st !== 2; f++) { W.update(1 / 30); w.update(p.x, p.y, p.z, 60); }
  const c = G.Taxi.car; G.Town.update = () => {}; if (!c) return 'no taxi';
  Object.assign(p, { x: c.x - Math.sin(c.yaw) * 40 + 10, z: c.z + 22, y: c.y + 22, vy: 0, yaw: Math.atan2(c.x - (c.x - Math.sin(c.yaw) * 40 + 10), c.z - (c.z + 22)), pitch: -.45 }); if (!p.fly) W.act('fly');
  for (let i = 0; i < 30; i++) { W.update(1 / 60); p.pitch = -.45; }
  return G.Taxi.st + ' ' + f })()`.replace(/\n/g, ' ');
// a car of the street waved down: it pulls up and waits with all four indicators flashing
const HAIL = `(()=>{ const W = G.Walk, w = W.w, p = W.p, T = G.Town; G.Law.harm = () => false; let c = null, f = 0;
  for (; f < 30 * 120 && !c; f++) { W.update(1 / 30); w.update(p.x, p.y, p.z, 60); c = T.cars.find(c => c.mode === 'lane' && c.v > 3 && !c.empty && c.kind.slice(0, 3) === 'car' && Math.abs(c.x - p.x) < 50 && (c.x - p.x) * c.dir < -20) || null; }
  if (!c) return 'nothing came'; T.tap(c.units[0]);
  for (let i = 0; i < 30 * 5; i++) { W.update(1 / 30); w.update(p.x, p.y, p.z, 60); }
  T.update = () => {}; ${cam0} Object.assign(p, { x: c.x - c.dir * 26, z: c.z + 20, y: c.y + 14, vy: 0, yaw: Math.atan2(c.dir * 26, -20), pitch: -.35 }); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.pitch = -.35; }
  return Math.round(c.v * 10) / 10 + ' ' + c.kind })()`.replace(/\n/g, ' ');
// the escape course on its floor high above the town: the run stopped at t seconds, the camera straight above the bus moved by (x, z)
const ESCL = `(${lib.toString()})(); G.Town.update = () => {}; 1`;
const OVER = (name, t, x, z, h) => `(()=>{ const r = ESC.run('${name}', 'new', { stop: ${t} }); ${cam} const c = ESC.it; Object.assign(p, { x: c.x + ${x}, z: c.z + ${z}, y: ESC.y0 + ${h}, vy: 0, yaw: 0, pitch: -1.5 }); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.pitch = -1.5; } return r.t + ' ' + r.how })()`;
const S = (P, seed) => [...game(P, seed), `(()=>{ G.Quality.lock = 7; return 1 })()`, 'wait:8000'];
export default {
  scenes: [
    { id: 'quay', start: S({ ...TOWN, site: ['island'], biome: 'meadow', ferry: 1 }, 3), shots: [
      { name: 'quay-loop', note: 4, title: '⛴️ The turning place at the ferry fits a bus: it drives the loop it can keep to, the paving reaches where its nose swings, the quay edge stays clear', steps: [BUS('rc => [rc.x, rc.z - rc.L]', 150), 'wait:20000'] },
      { name: 'quay-bend', note: 4, title: 'Out of the loop on a curve of the same radius, back into the lane towards town', steps: [BUS('rc => [rc.D[0] + rc.side * rc.L * .7, rc.D[1] + rc.L * .7]', 150), 'wait:20000'] },
    ] },
    { id: 'taxi', start: S({ ...TOWN, site: ['town'] }, 20261129), shots: [
      { name: 'taxi-kerb', note: 1, title: '🚕 The taxi came the way any car drives, on the same physics, and waits at the kerb: a back seat or the front passenger seat, never the wheel', steps: [TAXI, 'wait:20000'] },
    ] },
    { id: 'hail', start: S({ ...TOWN, site: ['town'] }, 20261129), shots: [
      { name: 'hail-stop', note: 5, title: '✋ A car waved down pulls up and stands, hazard lights on (with a friend in the world too: an old speed from the network no longer gets it rolling)', steps: [HAIL, 'wait:20000'] },
    ] },
    { id: 'alley', start: [...S({ ...TOWN, site: ['town'] }, 20261129), ESCL], shots: [
      { name: 'alley-back', note: 2, title: '🔄 A bus nose first in a blind alley with no room to turn: it backs out the way it came, as a driver does', steps: [OVER('deadend_car_bus', 24, 0, 25, 115), 'wait:20000'] },
      { name: 'alley-turn', note: 2, title: 'Then it turns round in the street across the mouth, forward and back, its body kept clear of the walls by the swing about the rear axle', steps: [OVER('deadend_car_bus', 38, 15, 5, 115), 'wait:20000'] },
    ] },
  ],
};

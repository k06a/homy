// Build 468 (and the escape course, tools/escape.lib.mjs, for a bus backing out of a blind alley): the bus turns round at a ferry quay on a loop it can keep to (31_terrain.js QUAY_GW), the taxi as an ordinary car (79_taxi.js),
// a car waved down that stands (81_net.js trFix). Each scene in its own world.
import { game, TOWN } from './lib.mjs';
import { lib } from '../escape.lib.mjs';
const cam0 = `W.night = false; G.Fp.on = false; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly');`, cam = `const W = G.Walk, p = W.p; ${cam0}`;   // (cam0: where W and p are already there)
// the camera at (x, z), h above the ground there, looking along yaw, pitched down; the land around is made first
const at = (x, z, h, yaw, pitch) => `${cam} Object.assign(p, { x: ${x}, z: ${z}, y: G.Town.ground(${x}, ${z}, 90) + ${h}, vy: 0, yaw: ${yaw}, pitch: ${pitch} }); const PITCH = ${pitch}; for (let i = 0; i < 30; i++) { W.update(1 / 60); p.pitch = PITCH; }`;
// a bus put on the line of the ferry world some way before the turning place, driven by the physics until it is k cells of its
// path short of P.loop (where the line, out of the loop, comes back to its start), then everything stops and the camera looks down on it (the town runs again for the next shot)
// the player over the turning place first, and time for the land there to be made (in workers, between the frames of the page): before
// it is, a car there is placed on its way, not driven
const BUS0 = `(()=>{ const w = G.Walk.w, rc = w.T.rdc, W = G.Walk, p = W.p; G.Law.harm = () => false; if (G.Town.u0) G.Town.update = G.Town.u0; else G.Town.u0 = G.Town.update;
  ${cam0} Object.assign(p, { x: rc.x, z: rc.z, y: G.Town.ground(rc.x, rc.z, 90) + 40 || 120, vy: 0 }); return 1 })()`.replace(/\n/g, ' ');
const BUS = (k, h) => `(()=>{ const w = G.Walk.w, rc = w.T.rdc, P = G.Town.net().bus, W = G.Walk, p = W.p;
  G.Town.cars.splice(0); let s0 = P.loop; while (s0 > 10 && Math.hypot(P.x[s0] - rc.x, P.z[s0] - rc.z) > rc.R) s0--; while (s0 > 10 && Math.hypot(P.x[s0] - rc.x, P.z[s0] - rc.z) < rc.R + 40) s0--;
  const c = G.Town.addRoute('car_bus', P, Math.max(10, s0 - 40), [], { solo: true, seed: 11 }); let f = 0;
  for (; f < 30 * 120 && G.Town.cars.indexOf(c) >= 0 && c.route && c.route.s < P.loop - ${k}; f++) { W.update(1 / 30); w.update(p.x, p.y, p.z, 60); }
  G.Town.update = () => {}; c.v = 0;
  Object.assign(p, { x: rc.x + rc.side * 20, z: rc.z - 30, y: G.Town.ground(rc.x, rc.z, 90) + ${h}, vy: 0, yaw: Math.PI, pitch: -1.45 }); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.pitch = -1.45; }
  return f + ' ' + (c.phy ? 'phy ' : 'placed ') + Math.round(c.x - rc.x) + ',' + Math.round(c.z - rc.z) + ' ' + [c.mode, (c.edgeT || 0).toFixed(1), (+c.v).toFixed(1), c.wq ? (c.wq.sp != null ? 'animal' : 'person') : '-', c.route && Math.round(c.route.s), P.loop].join(' ') })()`.replace(/\n/g, ' ');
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
// the same course seen from the side: the camera level with the vehicle, d cells to its right, looking at it
const SIDE = (name, t, d, h) => `(()=>{ const r = ESC.run('${name}', 'new', { stop: ${t} }); ${cam} const c = ESC.it; Object.assign(p, { x: c.x + ${d}, z: c.z, y: c.y + ${h}, vy: 0, yaw: -Math.PI / 2, pitch: -.12 }); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.pitch = -.12; } return r.out + ' ' + (c.z - ESC.oz).toFixed(0) + ' y ' + (c.y - ESC.y0).toFixed(1) })()`;
// the taxi waiting at the kerb (TAXI first): a player at its back door on the side away from the driver gets the back seat of that side
// (Taxi.seat) and the door that opens is that one (Drive.door with where they stand); the door is held open, the camera a little further
// out on that side looking at it
const DOOR = `(()=>{ const W = G.Walk, p = W.p, D = G.Drive, c = G.Taxi.car; if (!c) return 'no taxi'; const u = c.units[0], sd = -Math.sign(u.veh.seats[0][0]) || -1;
  const [x, z] = D.world(u, -3, sd * (u.wid / 2 + 3)), n = G.Taxi.seat(u, { x, z }), d = D.door(u, n, [x, 0, z]); if (d < 0) return 'no door';
  u.inst.dr = [0, 0, 0, 0]; u.inst.dr[d] = 1; ${cam0} const [cx, cz] = D.world(u, -14, sd * (u.wid / 2 + 22));
  Object.assign(p, { x: cx, z: cz, y: c.y + 9, vy: 0, yaw: Math.atan2(c.x - cx, c.z - cz), pitch: -.3 }); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.pitch = -.3; u.inst.dr[d] = 1; }
  return 'seat ' + n + ' door ' + d + ' side ' + sd })()`.replace(/\n/g, ' ');
const S = (P, seed) => [...game(P, seed), `(()=>{ G.Quality.lock = 7; return 1 })()`, 'wait:8000'];
export default {
  scenes: [
    { id: 'quay', start: S({ ...TOWN, site: ['island'], biome: 'meadow', ferry: 1 }, 3), shots: [
      { name: 'quay-loop', note: 5, title: '🐢 The bus goes round the ferry loop at the pace its lock allows, on its path, the paving reaching where its nose swings, the quay edge clear', steps: [BUS0, 'wait:20000', BUS(240, 150), 'wait:20000'] },
      { name: 'quay-bend', note: 4, title: '⛴️ Out of the loop on a curve of the same radius, back into the lane towards town', steps: [BUS0, 'wait:5000', BUS(90, 150), 'wait:20000'] },
    ] },
    { id: 'taxi', start: S({ ...TOWN, site: ['town'] }, 20261129), shots: [
      { name: 'taxi-kerb', note: 1, title: '🚕 The taxi came the way any car drives, on the same physics, and waits at the kerb: a back seat or the front passenger seat, never the wheel', steps: [TAXI, 'wait:20000'] },
      { name: 'taxi-door', note: 10, title: '🚪 Standing at the taxi on the side away from the driver: the back seat of that side is yours, and the door that opens is the one by you', steps: [TAXI, DOOR, 'wait:20000'] },
    ] },
    { id: 'hail', start: S({ ...TOWN, site: ['town'] }, 20261129), shots: [
      { name: 'hail-stop', note: 8, title: '✋ A car waved down pulls up and stands, hazard lights on (with a friend in the world too: an old speed from the network no longer gets it rolling)', steps: [HAIL, 'wait:20000'] },
    ] },
    { id: 'alley', start: [...S({ ...TOWN, site: ['town'] }, 20261129), ESCL], shots: [
      { name: 'stairs-bus', note: 9, title: '🪜 A bus on a road of one-block steps, 1 in 5: it drives up at the pace of the road, no driver takes the steps for a wall', steps: [SIDE('stairs_car_bus', 5.2, 70, 14), 'wait:20000'] },
      { name: 'stairs-car', note: 9, title: 'A car coming down the same steps on the far side', steps: [SIDE('stairs', 10.5, 45, 8), 'wait:20000'] },
      { name: 'alley-back', note: 3, title: '🔄 A bus nose first in a blind alley with no room to turn: it backs out the way it came, as a driver does', steps: [OVER('deadend_car_bus', 24, 0, 25, 115), 'wait:20000'] },
      { name: 'alley-turn', note: 3, title: 'Then it turns round in the street across the mouth, forward and back, its body kept clear of the walls by the swing about the rear axle', steps: [OVER('deadend_car_bus', 38, 15, 5, 115), 'wait:20000'] },
    ] },
  ],
};

// v285: one physics for every vehicle (73_pilot.js): the drivers of the traffic only work the pedals and the wheel, Drive.phys moves the cars
import { game, TOWN, LOAD } from './lib.mjs';
// RUN(done, max): the frames of the game until done() (or max seconds of real time). AT(x, z): fly there and wait for the land.
// TURN(minWa): run until a car the physics drives has its front wheels turned by minWa near the player, then freeze the traffic for the
// picture (a software renderer draws a frame in seconds) and put the eye behind and above it
const LIB = `window.RUN = (done, max = 60) => { const W = G.Walk, w = W.w, t0 = performance.now(); while (performance.now() - t0 < max * 1000) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); if (done()) break; } return 1; };
window.TU = G.Town.update.bind(G.Town); window.FREEZE = on => { G.Town.update = on ? () => {} : window.TU; return 1; };
window.EYE = (c, back, up, side) => { const p = G.Walk.p, s = Math.sin(c.yaw), k = Math.cos(c.yaw); p.fly = true; p.x = c.x - s * back + k * side; p.z = c.z - k * back - s * side; p.y = c.y + up; p.vy = 0; p.yaw = Math.atan2(c.x - p.x, c.z - p.z); p.pitch = -Math.atan2(up - 2, Math.hypot(c.x - p.x, c.z - p.z)); return 1; };
window.TURN = (minWa, kinds, max = 90) => { let hit = null; const p = G.Walk.p, x0 = p.x, z0 = p.z; RUN(() => { p.x = x0; p.z = z0; p.vy = 0; hit = G.Town.cars.find(c => c.phy && Math.abs(c.wa || 0) > minWa && Math.abs(c.v) > 6 && (!kinds || kinds.includes(c.kind)) && Math.hypot(c.x - p.x, c.z - p.z) < 120); return !!hit; }, max); window.HIT = hit; FREEZE(1); return hit ? hit.kind + ' wa ' + hit.wa.toFixed(2) + ' v ' + hit.v.toFixed(1) : 'none'; };
window.AT = (x, z) => { const p = G.Walk.p; p.fly = true; p.x = x; p.z = z; p.y = G.Walk.w.T.at(Math.floor(x), Math.floor(z)) + 40; p.vy = 0; RUN(() => G.Town.loaded(x + 90, z) && G.Town.loaded(x - 90, z) && G.Town.loaded(x, z + 90) && G.Town.loaded(x, z - 90), 90); return 1; }; 1`.replace(/\n/g, ' ');
const day = '(()=>{ G.Walk.dayT = 420; G.Fp.on = false; return 1 })()';
export default {
  start: [...game(TOWN, 20261139, true), LIB, day, 'wait:4000'],
  shots: [
    { name: 'traffic-turn', title: 'A car of the traffic takes the turn at the junction by the wheel: its driver steers the front wheels and the same physics as the player\'s car swings it about the rear axle', steps: [
      '(()=>{ const N = G.Town.net(); AT(N.kx, (N.zo + N.zi) / 2); const r = TURN(.25); if (HIT) EYE(HIT, 16, 14, -9); return r })()', LOAD, 'wait:20000'] },
    { name: 'traffic-avenue', title: 'The avenue in town: every car here is driven through the physics (pedals of its class, the wheel, walls and the other cars), none is put on its way', steps: [
      '(()=>{ FREEZE(0); const N = G.Town.net(); AT(N.kx, N.cz + N.a.rr + 60); const r = TURN(.12); if (HIT) EYE(HIT, 30, 26, 12); return r })()', LOAD, 'wait:20000'] },
    { name: 'home-street', title: 'The home street: the cars keep to their lane with the wheel and brake with the pedal for the car ahead', steps: [
      '(()=>{ FREEZE(0); const s = G.Walk.w.meta.spawn; AT(s.x, -20); RUN(() => false, 8); const c = G.Town.cars.filter(c => c.phy && c.mode === "lane").sort((a, b) => Math.hypot(a.x - s.x, a.z + 20) - Math.hypot(b.x - s.x, b.z + 20))[0]; FREEZE(1); if (c) EYE(c, 22, 12, 10); return c ? c.kind : "none" })()', LOAD, 'wait:20000'] },
  ],
};

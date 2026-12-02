// v344: one physics for every vehicle (73_pilot.js): the drivers of the traffic only work the pedals and the wheel, Drive.phys moves the cars
import { game, TOWN, LOAD } from './lib.mjs';
import C from './139.mjs';   // car(), go(), cam(): the player's car on the home lot
// RUN(done, max): the frames of the game until done() (or max seconds of real time). AT(x, z): fly there and wait for the land.
// (the land is made by the workers while the game runs: AT waits for it between the frames, asynchronously)
// TURN(minWa): run until a car the physics drives has its front wheels turned by minWa near the player, then freeze the traffic for the
// picture (a software renderer draws a frame in seconds) and put the eye behind and above it
const LIB = `window.RUN = (done, max = 60) => { const W = G.Walk, w = W.w, t0 = performance.now(); while (performance.now() - t0 < max * 1000) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); if (done()) break; } return 1; };
window.TU = G.Town.update.bind(G.Town); window.FREEZE = on => { G.Town.update = on ? () => {} : window.TU; return 1; };
window.EYE = (c, back, up, side) => { const p = G.Walk.p, s = Math.sin(c.yaw), k = Math.cos(c.yaw); p.fly = true; p.x = c.x - s * back + k * side; p.z = c.z - k * back - s * side; p.y = c.y + up; p.vy = 0; p.yaw = Math.atan2(c.x - p.x, c.z - p.z); p.pitch = -Math.atan2(up - 2, Math.hypot(c.x - p.x, c.z - p.z)); return 1; };
window.TURN = (minWa, kinds, max = 90) => { let hit = null; const p = G.Walk.p, x0 = p.x, z0 = p.z; RUN(() => { p.x = x0; p.z = z0; p.vy = 0; hit = G.Town.cars.find(c => c.phy && Math.abs(c.wa || 0) > minWa && Math.abs(c.v) > 6 && (!kinds || kinds.includes(c.kind)) && Math.hypot(c.x - p.x, c.z - p.z) < 120); return !!hit; }, max); window.HIT = hit; FREEZE(1); return hit ? hit.kind + ' wa ' + hit.wa.toFixed(2) + ' v ' + hit.v.toFixed(1) : 'none'; };
window.AT = (x, z) => new Promise(ok => { const W = G.Walk, p = W.p, T = G.Town, t0 = Date.now(); W.keep = [x, z]; const f = () => { p.fly = true; p.x = x; p.z = z; p.y = W.w.T.at(Math.floor(x), Math.floor(z)) + 40; p.vy = 0; let n = 0; for (let a = 0; a < 16; a++) for (const d of [40, 90, 140]) n += T.loaded(x + Math.cos(a / 16 * 6.283) * d, z + Math.sin(a / 16 * 6.283) * d); if (n >= 44 || Date.now() - t0 > 150000) ok(n); else setTimeout(f, 500); }; f(); }); 1`.replace(/\n/g, ' ');
const day = '(()=>{ G.Walk.dayT = 420; G.Fp.on = false; return 1 })()';
// STUMP(h, wd): a lone wooden stump h high and wd × wd across, 3 cells before the bumper of the car HC (on the home street, the traffic
// cleared away). CRUSH(thr): pull away from a
// standstill until the stump is gone, a few frames more, then the flight of the splinters is held for the picture
const STUMP = `window.STUMP = (h, wd) => { const w = G.Walk.w, wood = w.bid(G.MAT.wood, '#7a5230'), a = HC.len / 2 + 3 + wd / 2, cx = HC.x + Math.sin(HC.yaw) * a, cz = HC.z + Math.cos(HC.yaw) * a, x0 = Math.round(cx - wd / 2), z0 = Math.round(cz - wd / 2), y0 = Math.floor(HC.y); window.ST = [];
  for (let i = 0; i < wd; i++) for (let j = 0; j < wd; j++) for (let Y = y0; Y < y0 + h; Y++) { w.set(x0 + i, Y, z0 + j, wood); ST.push([x0 + i, Y, z0 + j]); } return ST.length; };
window.CRUSH = thr => { const w = G.Walk.w; G.Crash.sync = 1; let n = 0; while (n < 400 && ST.some(q => w.get(q[0], q[1], q[2]))) { CLR(); go(1, thr); n++; } go(4, thr); G.Crash.hold = 1; HC.v = 0; return n + ' frames, ' + ST.filter(q => w.get(q[0], q[1], q[2])).length + ' left'; }; 1`.replace(/\n/g, ' ');
const traffic = {
  id: 'traffic', start: [...game(TOWN, 20261139, true), LIB, day, 'wait:4000'],
  shots: [
    { name: 'traffic-turn', title: 'A car of the traffic takes the turn at the junction by the wheel: its driver steers the front wheels and the same physics as the player\'s car swings it about the rear axle', steps: [
      '(async()=>{ const N = G.Town.net(); await AT(N.kx, (N.zo + N.zi) / 2); const r = TURN(.25); if (HIT) EYE(HIT, 16, 14, -9); return r })()', LOAD, 'wait:20000'] },
    { name: 'traffic-avenue', title: 'The avenue in town: every car here is driven through the physics (pedals of its class, the wheel, walls and the other cars), none is put on its way', steps: [
      '(async()=>{ FREEZE(0); const N = G.Town.net(); await AT(N.kx, N.cz + N.a.rr + 60); const r = TURN(.12); if (HIT) EYE(HIT, 30, 26, 12); return r })()', LOAD, 'wait:20000'] },
    { name: 'home-street', title: 'The home street: the cars keep to their lane with the wheel and brake with the pedal for the car ahead', steps: [
      '(async()=>{ FREEZE(0); const s = G.Walk.w.meta.spawn; await AT(s.x, -20); RUN(() => false, 8); const c = G.Town.cars.filter(c => c.phy && c.mode === "lane").sort((a, b) => Math.hypot(a.x - s.x, a.z + 20) - Math.hypot(b.x - s.x, b.z + 20))[0]; FREEZE(1); if (c) EYE(c, 22, 12, 10); return c ? c.kind : "none" })()', LOAD, 'wait:20000'] },
  ],
};
const crush = {
  id: 'crush', start: [...C.start, STUMP],
  shots: [
    { name: 'stump-before', title: 'A lone wooden stump three cells high and two across stands right before the car standing still', steps: [
      '(()=>{ window.CLR = () => { const T = G.Town; for (let i = T.cars.length; i--;) if (T.cars[i] !== HC && Math.abs(T.cars[i].z + 20) < 30 && Math.abs(T.cars[i].x - HC.x) < 90) T.cars.splice(i, 1); return 1; }; return car("car", G.Walk.w.meta.spawn.x + 14, -13.5, Math.PI / 2) })()', 'CLR()', 'STUMP(3, 2)', 'cam(Math.PI / 2 + .9, -.35)', 'go(2, 0)', 'wait:8000'] },
    { name: 'stump-crushed', title: 'The car pulls away gently and simply drives over it: the stump breaks into splinters under the front wheels', steps: [
      'CRUSH(-.35)', 'cam(Math.PI / 2 + 2.3, -.35)', 'wait:8000'] },
  ],
};
export default { scenes: [traffic, crush] };
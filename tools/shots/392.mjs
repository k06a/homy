// v392: the tumble (78_roll.js): a vehicle that went over rolls as a rigid body, corner after corner, until it rests
import S from './139.mjs';
// a slope across the strip (x): f(x) the height of the ground
const SLOPE = f => `(()=>{ const w = G.Walk.w, y0 = window.Y0 = Math.floor(w.meta.spawn.y) + 40, f = ${f};
  for (let x = -40; x <= 90; x++) for (let z = -60; z <= 120; z++) { const h = f(x); for (let Y = y0 - 2; Y < y0 + 44; Y++) { const b = Y < y0 + h ? (Y >= y0 + h - 1 ? 2 : 1) : 0; if (w.get(x, Y, z) !== b) w.set(x, Y, z, b); } } return 1; })()`.replace(/\n/g, ' ');
const HOLD = `(()=>{ G.Drive._phys = G.Drive._phys || G.Drive.phys; G.Drive.phys = () => 0; G.Walk.joy = [0, 0]; G.Crash.hold = 1; return 1; })()`;
const FREE = `(()=>{ if (G.Drive._phys) G.Drive.phys = G.Drive._phys; G.Crash.hold = 0; if (window.HC) { const i = G.Town.cars.indexOf(HC); if (i >= 0) G.Town.cars.splice(i, 1); } return 1; })()`;
// put the car k at (x, 20) at height h over Y0, let it go until cond or n frames (joy j)
const RUN = (k, x, h, v, cond, n = 900, j = '[0, 0]') => `(()=>{ const W = G.Walk; car('${k}', ${x}, 20, 0); HC.y = Y0 + ${h}; G.Town.place(HC, 0); HC.y = Y0 + ${h}; HC.v = ${v}; let i = 0;
  for (; i < ${n}; i++) { W.joy = ${j}; W.update(1 / 60); if (${cond}) break; } return [i, HC.x.toFixed(1), (HC.y - Y0).toFixed(1), ((HC.bank || 0) * 57.3).toFixed(0), HC.rl ? 'rolling' : 'wheels'].join(' '); })()`.replace(/\n/g, ' ');
const HILL = 'x => x < 0 ? 40 : x < 16 ? 40 - Math.floor(x * 2.5) : 0';
const CAM = `(()=>{ const W = G.Walk; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } const p = W.p; if (!p.fly) W.act('fly'); if (W.tp) W.act('tp'); Object.assign(p, { x: HC.x + 2, y: HC.y + 8, z: HC.z - 34, vy: 0, yaw: 0, pitch: -.18 }); return 1; })()`;
export default {
  start: [...S.start, '(()=>{ G.Fp.on = false; return 1 })()'],
  shots: [
    { name: 'roll-side', title: 'Across a steep slope the car goes over and lands on its side, still rolling downhill', steps: [SLOPE(HILL), 'wait:8000', RUN('car', 5.5, 27, 0, 'HC.rl && Math.abs(HC.bank) > 1.5'), HOLD, CAM, 'wait:9000'] },
    { name: 'roll-roof', title: 'On over its roof: nothing slows it but the ground it hits', steps: [FREE, RUN('car', 5.5, 27, 0, 'HC.rl && Math.abs(HC.bank) > 2.7'), HOLD, CAM, 'wait:9000'] },
    { name: 'roll-wheels', title: 'At the foot of the slope it comes back onto its wheels by itself and stands', steps: [FREE, RUN('car', 5.5, 27, 0, 'false', 300), HOLD, CAM, 'wait:9000'] },
    { name: 'tri-side', title: 'A three-wheeler in a hard turn at speed goes over onto its side and slides on it', steps: [FREE, SLOPE('x => 0'), RUN('car_tri', 30.5, 0, 38, 'HC.rl && HC.rl.hits', 300, '[1, 0]'), HOLD, CAM, 'wait:9000'] },
  ],
};

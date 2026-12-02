// v389: the suspension and the jumps (78_susp.js), and roads no steeper than a car climbs (35_span.js CLIMB_GW)
import S from './139.mjs';
// a strip of blocks over the home: f(z) the height of the ground along it
const STRIP = f => `(()=>{ const w = G.Walk.w, y0 = window.Y0 = Math.floor(w.meta.spawn.y) + 40, f = ${f};
  for (let x = -30; x <= 30; x++) for (let z = -140; z <= 260; z++) { const h = f(z); for (let Y = y0 - 2; Y < y0 + 12; Y++) { const b = Y < y0 + h ? (Y >= y0 + h - 1 ? 2 : 1) : 0; if (w.get(x, Y, z) !== b) w.set(x, Y, z, b); } } return 1; })()`.replace(/\n/g, ' ');
// the car stays as it is for the picture: no motion, no springs (FREE lets it go again)
const HOLD = `(()=>{ G.Drive._ride = G.Drive._ride || G.Drive.ride; G.Drive.ride = () => {}; HC.v = 0; HC.tw = HC.bw = 0; G.Walk.joy = [0, 0]; G.Crash.hold = 1; return 1; })()`;
const FREE = `(()=>{ if (G.Drive._ride) G.Drive.ride = G.Drive._ride; G.Crash.hold = 0; if (window.HC) { const i = G.Town.cars.indexOf(HC); if (i >= 0) G.Town.cars.splice(i, 1); } return 1; })()`;
// drive the car k from z at speed v with the throttle t until cond (JS on HC) or n frames
const RUN = (k, z, v, t, cond, n = 600, st = 0) => `(()=>{ const W = G.Walk; car('${k}', .5, ${z}, 0); HC.y = Y0 + 0; HC.v = ${v}; G.Town.place(HC, 0); let i = 0;
  for (; i < ${n}; i++) { W.joy = [${st}, ${t}]; W.update(1 / 60); if (${cond}) break; } return [i, HC.z.toFixed(1), (HC.y - Y0).toFixed(2), (HC.tilt * 57.3).toFixed(1), ((HC.bank || 0) * 57.3).toFixed(1), (HC.air || 0).toFixed(2)].join(' '); })()`.replace(/\n/g, ' ');
const KICK = 'z => z < 0 ? 0 : z < 34 ? Math.floor(z * z / 160) : z < 70 ? 0 : 0';
export default {
  start: [...S.start, '(()=>{ G.Fp.on = false; return 1 })()'],
  shots: [
    { name: 'jump-side', title: 'A sports car off a kicker at speed: in the air, nose up, the wheels hanging on the springs', steps: [STRIP(KICK), RUN('car_sport', -100, 75, -1, 'HC.air > .3'), HOLD, 'cam(Math.PI / 2 + .25, -.12)', 'wait:9000'] },
    { name: 'jump-cockpit', title: 'The same jump from the driver\'s seat: the view rides with the body', steps: [FREE, RUN('car_sport', -100, 75, -1, 'HC.air > .25'), HOLD, '(()=>{ const W = G.Walk; if (W.tp) W.act("tp"); W.p.pitch = -.05; return 1; })()', 'wait:9000'] },
    { name: 'landing', title: 'The landing: the springs take the blow and the nose dips', steps: [FREE, RUN('car_sport', -100, 75, -1, 'HC.air > .1 && (window.A = 1) && 0 || window.A && !HC.air && HC.tilt > .04'), HOLD, 'cam(Math.PI / 2 + .25, -.12)', 'wait:9000'] },
    { name: 'brake-dive', title: 'Hard braking from 60: the nose dips, the tail rises', steps: [FREE, STRIP('z => 0'), RUN('car', -100, 60, 1, 'HC.v < 30'), HOLD, 'cam(Math.PI / 2 + .1, -.08)', 'wait:9000'] },
    { name: 'turn-roll', title: 'A hard turn: the body rolls out of it', steps: [FREE, RUN('car', -60, 32, -.5, 'false', 70, 1), HOLD, '(()=>{ cam(HC.yaw + .15, -.06); return 1; })()', 'wait:9000'] },
    { name: 'ledge-crawl', title: 'Off a ledge at a crawl: the front wheels roll off, the nose drops and the car comes down (no edge holds it back)', steps: [FREE, STRIP('z => 0'), `(()=>{ const w = G.Walk.w; for (let x = -30; x <= 30; x++) for (let z = 40; z <= 260; z++) { for (let Y = Y0 - 2; Y < Y0 + 2; Y++) w.set(x, Y, z, 0); w.set(x, Y0 - 10, z, 1); } return 1; })()`, RUN('car', 20, 5, -.3, 'HC.tilt > .3 || (HC.v > 5 && (HC.v = 5) && false)', 600), HOLD, '(()=>{ cam(HC.yaw + 1.45, -.12); return 1; })()', 'wait:9000'] },
  ],
};

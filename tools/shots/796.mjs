// Build 796: a walker goes round a parked car (Folk.stands, 77_folk_ways.js): the car park of the town of seed 90210. The world runs
// until somebody of the town is a few steps from a car that stands in a stall, on foot, and is looked at from a height.
import { game, TOWN, view } from './lib.mjs';
const X = 1277, Z = -902;
const walker = `(()=>{ const W = G.Walk, p = W.p; const put = () => { p.x = ${X} + 30; p.z = ${Z} + 30; p.vy = 0; }; put(); let c = null;
  for (let i = 0; i < 9000 && !c; i++) { W.update(1 / 20); put(); c = i > 200 && G.Folk.list.find(c => c.mob && !c.hide && Math.hypot(c.x - ${X}, c.z - ${Z}) < 45 && G.Town.cars.some(q => q.mode === 'park' && Math.hypot(q.x - c.x, q.z - c.z) < 11)); }
  window.WHO = c ? [c.x, c.z, c.y] : null; console.log('walker ' + JSON.stringify(window.WHO)); const q = window.WHO || [${X}, ${Z}, p.y - 30]; p.x = q[0] + 2; p.z = q[1] - 9; p.y = q[2] + 34; p.yaw = Math.atan2(-2, 9); p.pitch = -Math.atan2(33, 9.2); G.Fp.on = 0; return 1; })()`;
export default {
  start: game({ ...TOWN, site: ['lake', 'mount'] }, 90210),
  shots: [{ name: 'car-park', note: 0, title: '🚶 A walker goes past the parked cars, not through them', steps: [...view(`G => { G.Walk.dayT = 330; G.Wx.setMode(1); return [${X} + 30, ${Z} + 30, G.Walk.w.T.at(${X}, ${Z}) + 40, 3.927, -.8]; }`, 0, 30000, true), walker, 'wait:3000'] }],
};

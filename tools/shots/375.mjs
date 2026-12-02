// v375: ruts as wide as the tyres (src/game/79_grass.js Grass.wheels: veh.tw, veh.clr from the CAR generator): a monster truck in tall
// grass leaves two ruts four cells wide and rolls over the grass between them high above it; an ordinary car beside it for
// comparison: two cells a rut and the grass pressed down to one cell.
import G from './grass.mjs';
// findWide(R, len, half): like findStrip, for tyres 2*half cells apart (and the middle). rig(kind, x, z, seed): the player at the wheel of
// that vehicle heading +z.
const LIB = `window.findWide = (R, len, half) => { const s = G.Walk.w.meta.spawn; let best = null, bn = 0; for (let gz = -R; gz <= R; gz += 6) for (let gx = -R; gx <= R; gx += 6) { const x = Math.floor(s.x + gx), z0 = Math.floor(s.z + gz); if (Math.abs(z0) < 50) continue; let n = 0; for (let k = -12; k < len + 12; k += 2) for (const d of [-half - 1, -half, -half + 1, 0, half - 1, half, half + 1]) n += Math.min(2, plants(x + d, z0 + k)); if (n > bn && flat(x, z0, len)) { bn = n; best = [x, z0]; } } window.S = best; window.SY = groundY(best[0], best[1]); return best.concat(bn); };
window.rig = (kind, x, z, seed) => { const W = G.Walk, p = W.p; if (p.fly) W.act('fly'); if (W.ride) { G.Drive.exit(true); G.Drive.end(); }
  const c = G.Town.build(kind, x, z, 0, { solo: 1, seed }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = groundY(Math.floor(x), Math.floor(z)); c.mode = 'park'; c.v = 0; G.Town.place(c, 0);
  Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw: 0, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = 0; return c.y; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...G.start.filter(s => !s.startsWith("(()=>JSON.stringify(findStrip")), LIB, '(()=>JSON.stringify(findWide(220, 60, 8)))()', 'wait:5000'],
  shots: [
    { name: 'monster-ruts', title: 'A monster truck (left) and an ordinary car (right) drove through the grass side by side: the monster truck ruts are four cells wide, the car ones two', steps: ['rig("car_monster", S[0] + .5, S[1] - 20, 4250)', 'go(240, -.6)', 'go(120, 0)', 'rig("car", S[0] - 19.5, S[1] - 20, 7)', 'go(240, -.6)', 'go(120, 0)', 'look(S[0] - 9, SY + 20, S[1] - 30, 0, -.42)', 'wait:25000'] },
    { name: 'monster-ruts-above', title: 'The same tracks from above: left the monster truck, right the car', steps: ['look(S[0] - 9, SY + 46, S[1] - 2, 0, -1.1)', 'wait:20000'] },
  ],
};

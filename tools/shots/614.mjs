// the wind is one field of the world clock, and gust fronts cross the land (src/game/22_wind.js, 19_gust.js): a forest and a meadow
// before a front, while it passes and across its leading edge. The clock is held at a moment the recipe finds in the field itself:
// the next strong front that reaches the place the camera looks at (Wind.gust), so the pictures show what any player there would see.
import { game, LOAD } from './lib.mjs';
const FOREST = { type: 'cottage', floors: 1, site: ['forest'], town: 0, biome: 'meadow', fence: 0, trees: 2, pets: 0 };
const MEADOW = { type: 'cottage', floors: 1, site: [], town: 0, biome: 'meadow', fence: 0, trees: 0, pets: 0 };
// front(x, z): the second of the clock the next strong front reaches (x, z). hold(t): the world clock stands at t (clear sky).
// cam(x, z, up, tx, tz, tup): the flying camera, heights over the ground of its place.
const LIB = `(()=>{ const W = G.Walk, Wd = G.Wind, wx = G.Wx; G.Fp && (G.Fp.on = false); W.night = false; wx.setMode && wx.setMode(1); window.C0 = wx.clock();
  window.front = (x, z) => { for (let t = C0; t < C0 + 7200; t += .25) if (Wd.gust(x, z, t) <= 0 && Wd.gust(x, z, t + .25) > 0) { let pk = 0; for (let u = 0; u < 4; u += .25) pk = Math.max(pk, Wd.gust(x, z, t + u)); if (pk > Wd.k) return t; } return -1; };
  window.hold = t => { wx.clock = () => t; Wd.tick(0); return 'clock ' + t.toFixed(1) + ' wind ' + Wd.s.toFixed(2) + ' front ' + Wd.g.toFixed(2); };
  window.cam = (x, z, up, tx, tz, tup) => { const p = W.p, T = W.w.T; W.night = false; if (!p.fly) W.act('fly'); const y = T.at(x, z) + up, ty = T.at(tx, tz) + tup; const put = () => { p.x = x; p.z = z; p.y = y; p.vy = 0; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = Math.atan2(ty - y, Math.hypot(tx - x, tz - z)); };
    put(); for (let i = 0; i < 20; i++) { W.update(1 / 60); put(); } return 1; };
  const s = W.w.meta.spawn; window.SX = s.x; window.SZ = s.z; return 'k ' + Wd.k.toFixed(2) + ' dir0 ' + Wd.dir0.toFixed(2) + ' clock ' + C0.toFixed(0); })()`.replace(/\n/g, ' ');
const SETTLE = [LOAD, 'wait:15000', LOAD, 'wait:5000'];
// the camera looks across the wind at a place P (px, pz from the start), from side cells aside and up cells high
const scene = (id, P, seed, px, pz, side, up, tup, titles) => ({ id, w: 1280, h: 720, dpr: 1, start: [...game(P, seed), LIB,
  `(()=>{ const Wd = G.Wind; window.PX = SX + ${px}; window.PZ = SZ + ${pz}; window.TF = front(PX, PZ); window.V = (Wd.way(TF + 1) - Wd.way(TF)); cam(PX - Wd.ez * ${side} - Wd.ex * 20, PZ + Wd.ex * ${side} - Wd.ez * 20, ${up}, PX, PZ, ${tup}); return 'front at ' + TF.toFixed(1) + ', ' + V.toFixed(0) + ' cells a second'; })()`, ...SETTLE],
  shots: [
    { name: id + '-before', note: 1, title: titles[0], steps: ['hold(TF - 6)', 'wait:4000'] },
    { name: id + '-edge', note: 2, title: titles[1], steps: [`hold(TF + ${Math.round(side * .35)} / V)`, 'wait:4000'] },
    { name: id + '-gust', note: 2, title: titles[2], steps: ['hold(TF + 260 / V)', 'wait:4000'] },
    { name: id + '-after', note: 1, title: titles[3], steps: ['hold(TF + 1100 / V)', 'wait:4000'] }] });
export default {
  scenes: [
    scene('forest', FOREST, 20261129, 200, 0, 90, 25, 35, ['A forest in the slow wind, six seconds before a gust front', 'The leading edge of the front crosses the view: the crowns it has reached are bent downwind, the others not yet',
      'The front over the forest: every crown leans the way the front travels', 'The front has gone by: the forest sways as before']),
    scene('meadow', MEADOW, 1, 0, 120, 60, 22, 2, ['A meadow in the slow wind before a gust front', 'The leading edge of the front crosses the meadow: the grass behind it lies down',
      'The front over the meadow', 'The front has gone by: the grass stands up again']),
  ],
};

// v408: the near detail keeps up at speed (Land.plan / due / LEAD, the worker's priority list), tall grass on the 0.4 m far level (Land.lodGrass).
// Seed 20261129 has an open meadow at 3540, -3740. The drive is real time with the draws skipped (a software renderer spends seconds on a
// frame, so a drawn drive would hardly move), then the land is stopped where it was and drawn: the picture shows what was ready at 18 m/s.
import { game, LOAD } from './lib.mjs';
const CLEAR = 'G.Wx.hold = 0; G.Wx.bolts.length = 0; G.Wx.setMode(1); W.night = false; W.dayT = 600;';
const AT = (x, z, up, pitch) => `(()=>{ const W = G.Walk, p = W.p, w = W.w; delete w.update; ${CLEAR} p.fly = true; p.x = ${x}; p.z = ${z}; p.y = w.T.at(${x}, ${z}) + ${up}; p.vy = 0; p.yaw = Math.PI / 2; p.pitch = ${pitch}; clearInterval(window.KEEP); window.KEEP = setInterval(() => { p.x = ${x}; p.z = ${z}; p.vy = 0; }, 50); return 1 })()`;
// along +x at v cells/s for secs, eye up cells over the ground; then the land stops and the draws come back
const DRIVE = (x, z, up, v, secs) => `(()=>{ const W = G.Walk, p = W.p, w = W.w; clearInterval(window.KEEP); ${CLEAR} p.fly = true; p.x = ${x}; p.z = ${z}; p.pitch = -.15;
  const gl = document.querySelector('canvas').getContext('webgl2'), C = window.NDC || (window.NDC = { off: 0 });
  if (!C.on) { C.on = 1; for (const k of ['drawArraysInstanced', 'drawElementsInstanced', 'drawArrays', 'drawElements']) { const o = gl[k].bind(gl); gl[k] = (...a) => { if (!C.off) o(...a); }; } }
  C.off = 1; let lt = 0, t0 = 0; const mv = t => { if (!t0) t0 = t; if (lt) { p.x += ${v} * Math.min(.1, (t - lt) / 1000); p.y = w.T.at(p.x, p.z) + ${up}; p.vy = 0; p.yaw = Math.PI / 2; } lt = t;
    if (t - t0 < ${secs * 1000}) requestAnimationFrame(mv); else { w.update = () => {}; C.off = 0; } }; requestAnimationFrame(mv); return 1 })()`;
export default {
  start: [...game({}, 20261129)],
  shots: [
    { name: 'grass-ahead-at-speed', title: 'Flying low at 18 m/s over a meadow, the land stopped at that moment: the tall grass and the flowers ahead are already there', note: 1,
      steps: [AT(2800, -3740, 12, -.15), 'wait:3000', LOAD, DRIVE(2800, -3740, 12, 90, 9), 'wait:12000', 'wait:40000'] },
    { name: 'meadow-far-grass', title: 'The tall grass of a meadow goes on past the exact voxels: on the 0.4 m far level it stands as often as it covers the ground', note: 2,
      steps: [AT(3540, -3740, 14, -.14), 'wait:3000', LOAD, 'wait:30000'] },
  ],
};

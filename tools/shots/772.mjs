// Build 772: the ride all around for a 360° video (79_pano.js), tools/pano.test.mjs. The picture is the whole sphere unrolled.
import { DRAW, NODRAW, RIDE } from './lib.mjs';
const AT = day => [NODRAW, `(()=>{ const W = G.Walk, up = W._up || (W._up = W.update); W.update = up; W.dayT = ${day}; G.Pano.on || G.Pano.start(720, 1920, 1080); const t0 = G.Cine.t; window.RODE = 0; W.update = function (dt) { const r = up.call(W, dt); if (G.Cine.t - t0 > 6 && W.w._idle) { W.update = () => {}; window.RODE = 1; } return r; }; return 1; })()`, 'until:window.RODE === 1', DRAW, 'wait:2500'];
export default {
  start: RIDE,
  shots: [
    { name: 'pano-night', note: 1, title: '🌐 The ride all around, by night', steps: AT(1250) },
    { name: 'pano-day', note: 1, title: '🌐 The ride all around, by day', steps: AT(560) },
  ],
};

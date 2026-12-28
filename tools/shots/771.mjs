// Build 771: the viewer looks around in the film of a ride (Cine.turn, Cine.zoom, Film.hand) and on the head (CINE_HELD.head), tools/ridelook.test.mjs;
// one ride for everybody (79_tour.js), tools/tour.test.mjs: here the first ride of the week.
// The view of a headset is shown as one eye of it: the camera on the head without a headset.
import { DRAW, NODRAW, RIDE, ride } from './lib.mjs';
const HELD = (js, secs) => [NODRAW, `(()=>{ const W = G.Walk, up = W._up || (W._up = W.update); W.update = up; ${js}; const t0 = G.Cine.t; window.RODE = 0; W.update = function (dt) { const r = up.call(W, dt); ${js}; if (G.Cine.t - t0 > ${secs} && W.w._idle) { W.update = () => {}; window.RODE = 1; } return r; }; return 1; })()`, 'until:!!window.RODE', DRAW, 'wait:6000'];
export default {
  start: [...RIDE, 'G.Walk.dayT = 700; 1'],
  shots: [
    { name: 'look-turn', note: 1, title: '👆 The camera turned by hand', steps: HELD(`if (G.Cine.turn(0, 0)) Object.assign(G.Cine.hold, { az: 2.5, el: .3, r: 34 })`, 4) },
    { name: 'look-near', note: 1, title: '👆 Nearer', steps: HELD(`if (G.Cine.turn(0, 0)) Object.assign(G.Cine.hold, { az: -1.2, el: .12, r: 20 })`, 4) },
    { name: 'look-tour', note: 3, title: '🚗 The ride everybody is in', steps: ride('chase', 6, 700) },
    // (last: it leaves the camera on the head)
    { name: 'look-head', note: 2, title: '🥽 Over the roof', steps: HELD(`G.VR.mode = 'film'; W.p.yaw = G.Taxi.car.yaw + .25; W.p.pitch = -.08`, 4) },
  ],
};

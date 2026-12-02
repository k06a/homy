// v419: the hose of the fire engine: on foot by an engine E (🧯) takes the nozzle and Shift (💦 on a touch screen) pours water from the hands
// towards the crosshair; the hose lies on the ground from the engine to the hands (79_arm.js)
import { game, TOWN, LOAD } from './lib.mjs';
import S400 from './417.mjs';
// engine(x, z): a fire engine of the street parked there (EC); stand(x, z): the player on foot there, looking at the burning tree (TT);
// the rest (run, aim, tree, look, cam…) as in 400.mjs
const LIB = `window.engine = (x, z) => { const T = G.Town, W = G.Walk; T.carT = 1e9; T.routeT = 1e9; T.rdN = 1e9; T.cars.length = 0; const c = other('car_fire', x, z, Math.PI / 2, 5, '#c8281e'); window.EC = c; return c.id; };
window.stand = (x, z) => { const W = G.Walk, p = W.p, T = W.w.T; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (p.fly) W.act('fly'); const g = G.Town.ground(x, z, T.at(x, z) + 20); Object.assign(p, { x, y: g == null ? Math.ceil(T.at(x, z)) : g, z, vy: 0, ground: true });
  if (window.TT) { p.yaw = Math.atan2(TT.x - x, TT.z - z); p.pitch = -.05; } return 1; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...S400.start, LIB],
  shots: [
    { name: 'fire-hose', note: 1, title: 'The hose of the fire engine: on foot by the engine, 🧯 (E) takes the nozzle and Shift (💦) pours water from the hands at the burning tree; the hose lies on the ground back to the engine', steps: [
      '(()=>{ const t = tree().split(",").map(Number); engine(t[0] - 30, t[1] + 4); stand(t[0] - 22, t[1] - 3); run(120); G.Fire._wet = G.Fire.wet; G.Fire.wet = () => 0; aim(TT.x, Math.floor(G.Walk.w.T.at(TT.x, TT.z)) + 5, TT.z); G.Walk.act("hose"); G.Walk.keys.ShiftLeft = true; run(90); return G.Arm.hose ? "held" : "none" })()',
      '(()=>{ const p = G.Walk.p; return cam(Math.atan2(TT.x - p.x, TT.z - p.z) - .9, -.28, .62) })()', LOAD, '(()=>{ G.Walk.keys.ShiftLeft = true; return 1 })()', 'wait:9000'] },
  ],
};

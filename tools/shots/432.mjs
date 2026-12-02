// legs of riders (src/game/63_legs.js): knees, feet on the pedals and in the stirrups, cadence by the speed, the seat by the gait.
// The world is frozen for each picture (FRZ: the vehicle's clock, the cranks and the stride stop where they are).
import S from './369.mjs';
const FRZ = `window.frz = on => { const W = G.Walk; if (!W._u) { W._u = W.update; W.update = function (dt) { if (window.FRZ) return; return W._u.call(W, dt); }; } window.FRZ = on; return 1; }; 1`;
// ride(kind, thr, n): the player on kind, n frames with the throttle thr held (keeps pedalling / the gait), then frozen
const RIDE = `window.ride = (kind, thr, n, seed) => { frz(0); car(kind, -60, -13.5, Math.PI / 2, seed || 5); HC.crew.length = 0; HC.out = null; const W = G.Walk; W.joy = [0, thr]; for (let i = 0; i < n; i++) W.update(1 / 60); return HC.v.toFixed(1) + ' ped ' + (HC.crank || 0).toFixed(2); };
window.more = n => { const W = G.Walk; frz(0); W.joy = [0, W.joy[1]]; for (let i = 0; i < n; i++) W.update(1 / 60); frz(1); return (HC.crank || 0).toFixed(2); }; 1`.replace(/\n/g, ' ');
const side = (yaw, pitch, zoom) => `(()=>{ cam(${yaw}, ${pitch}, ${zoom}); frz(0); G.Walk.update(1 / 60); frz(1); return 1 })()`;
export default {
  start: [...S.start, FRZ, RIDE],
  shots: [
    { name: 'legs-bike-pedals-1', note: 1, title: 'A cyclist pedals: the feet on the pedals, the knees bend and straighten as the cranks go round', steps: ['ride("bike", -.7, 150)', side('Math.PI', '-.12', '1'), 'wait:7000'] },
    { name: 'legs-bike-pedals-2', note: 1, title: 'A quarter of a turn of the cranks later', steps: ['more(13)', 'wait:6000'] },
    { name: 'legs-bike-pedals-3', note: 1, title: 'Half a turn later: the other leg pushes down', steps: ['more(13)', 'wait:6000'] },
    { name: 'legs-horse-trot', title: 'A rising trot: the rider rises out of the saddle once a stride, the feet stay in the stirrups', steps: ['ride("rider", -.55, 200, 21)', side('Math.PI', '-.15', '1.3'), 'wait:7000'] },
    { name: 'legs-horse-gallop', title: 'A gallop: the rider stands in the stirrups and leans forward (the two-point seat)', steps: ['ride("rider", -1, 260, 21)', side('Math.PI', '-.15', '1.3'), 'wait:7000'] },
    { name: 'legs-riders-row', title: 'Riders of the street at rest: on a horse the feet in the stirrups, on a camel against its saddle cloth, on a bicycle on the pedals', steps: ['frz(0)', 'row(["rider", "camel", "bike"], -40, -13.5, 14, Math.PI / 2, 900, "#c9a273")', 'look(-26, GY + 4, 3, Math.PI, -.15)', 'wait:9000'] },
    { name: 'legs-motor-row', title: 'A motorcycle, a moped and a quad bike: the feet on the pegs and the floor boards, a passenger behind', steps: ['frz(0)', 'row(["moto", "moped", "quad"], -40, -13.5, 12, Math.PI / 2, 520)', 'look(-28, GY + 5, 3, Math.PI, -.2)', 'wait:9000'] },
    { name: 'legs-dragon', title: 'A dragon rider kneels up on its back, the knees bent, the feet against its flanks', steps: ['frz(0)', 'drake(-40, -13.5, Math.PI / 2)', 'cam(Math.PI + .3, -.2, 1)', 'go(1, 0, 0)', 'wait:7000'] },
  ],
};

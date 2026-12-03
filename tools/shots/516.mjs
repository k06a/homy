// build 516: the records of the generator a system of the frame needs come from the workers (GenStore, 32_land.js). The first kind is the
// chairlift: the player is set down by a lift the page has never planned; the frames ask a worker for its record and the chairs come
// round the bull wheel as before, with no record planned inside a frame (the step before the picture says so).
import { game, LOAD } from './lib.mjs';
// the lift of grid cell 2,-1 of this world (tools/gen/genstore.mjs finds the same one): bottom station, heading, heights
const R = { x: 2033, z: -381, dx: -.997, dz: -.0775, y0: 67 };
const AT = (u, v) => [R.x + R.dx * u - R.dz * v, R.z + R.dz * u + R.dx * v];
const [px, pz] = AT(-34, -26), [tx, tz] = AT(40, 0), py = R.y0 + 22, ty = R.y0 + 10;
const GO = `(()=>{ const W = G.Walk, p = W.p; G.Wx.mode = 1; W.night = false; W.dayT = 480; G.Fp.on = false; window.FP0 = G.GenStore.fp; window.SK0 = W.w.T.skc ? W.w.T.skc.size : 0; p.fly = true; p.x = ${px}; p.z = ${pz}; p.y = ${py}; p.vy = 0; p.yaw = ${Math.atan2(tx - px, tz - pz)}; p.pitch = ${Math.atan2(ty - py, Math.hypot(tx - px, tz - pz))}; return 'lift cells the page had planned: ' + SK0; })()`;
const SAY = `'lifts with chairs: ' + G.Town.cars.filter(c => c.kind === 'lift').length + ', records from the workers: ' + (G.Walk.w.T.skc.size - SK0) + ', planned inside a frame: ' + (G.GenStore.fp - FP0)`;
export default {
  start: [...game({ type: 'north', site: ['mount'], biome: 'snow' }, 20261129)],
  shots: [
    { name: 'lift-asked', note: 1, title: 'A chairlift whose record a worker made for the frame: the chairs come round the bull wheel as before, and no frame planned it', steps: [GO, 'wait:25000', LOAD, 'wait:15000', SAY] },
  ],
};

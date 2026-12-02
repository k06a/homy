// v370: dents (src/game/59_dent.js, src/game/78_dent.js): the body of a vehicle is pushed in where the blow landed, as deep as the energy of
// the blow along it. Into a brick wall at the front, into a lamp post (narrow: deeper), backing into a wall, a pickup into the side of a parked
// car, a three-wheeler that tipped over (the side and the edge of the roof), a monster truck and a bus into a wall.
import { game, TOWN } from './lib.mjs';
import { DLIB } from '../dent.lib.mjs';
// back(d): the player's vehicle moved d cells back along its heading (out of the wall, to see the dent); unwall(z0, z1): the wall taken away
// (the camera stands where it was). view(c, az, el, k, f): the camera on a circle round vehicle c, az from its heading (0: in front), el up,
// k vehicle lengths away, looking at the point f lengths ahead of its middle
const LIB = `window.back = d => { const c = HC; c.v = 0; c.x -= Math.sin(c.yaw) * d; c.z -= Math.cos(c.yaw) * d; G.Town.place(c, 0); return 1; };
window.unwall = (z0, z1) => { const w = G.Walk.w; for (let x = -16; x <= 16; x++) for (let z = z0; z <= z1; z++) for (let Y = Y0; Y < Y0 + 12; Y++) w.set(x, Y, z, 0); return 1; };
window.view = (c, az, el, k, f) => { const L = c.units.reduce((a, u) => a + u.len, 0), r = k * L, d = c.yaw + az, tx = c.x + Math.sin(c.yaw) * L * f, tz = c.z + Math.cos(c.yaw) * L * f;
  return aim(tx + Math.sin(d) * r * Math.cos(el), Y0 + 1.5 + r * Math.sin(el), tz + Math.cos(d) * r * Math.cos(el), tx, Y0 + 1.5, tz); }; 1`.replace(/\n/g, ' ');
const wall = 'wall(-14, 14, 40, 43, 8)', off = 'unwall(38, 44)';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), DLIB, LIB, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'dent-front-wall', title: 'Into a brick wall at 30 km/h: the bonnet and the bumper pushed in, the lamps broken, the corners crumpled', steps: ['strip()', wall, 'drv("car", .5, 10, 0, 17)', 'run(42, 70)', 'idle(30)', 'back(8)', off, 'idle(10)', 'view(HC, .6, .32, .62, .3)', 'wait:8000'] },
    { name: 'dent-lamp-post', title: 'Into a lamp post at the same speed: narrow and deep, the post does not give', steps: ['strip()', 'lamp(2, 40)', 'drv("car", .5, 10, 0, 21)', 'run(42, 70)', 'idle(30)', 'back(8)', 'idle(10)', 'view(HC, -.75, .32, .62, .3)', 'wait:8000'] },
    { name: 'dent-rear', title: 'Backing into a wall: the dent is at the back', steps: ['strip()', 'wall(-14, 14, -20, -17, 8)', 'drv("car_van", .5, 10, 0, 3)', '(()=>{ HC.v = -16; const W = G.Walk; W.joy = [0, 1]; for (let i = 0; i < 80; i++) W.update(1 / 60); W.joy = [0, 0]; return 1 })()', 'idle(30)', 'back(-8)', 'unwall(-21, -16)', 'idle(10)', 'view(HC, Math.PI + .6, .32, .62, -.3)', 'wait:8000'] },
    { name: 'dent-side', title: 'A pickup into the side of a parked car: the doors of the one pushed in, the nose of the other', steps: ['strip()', '(()=>{ window.K = park("car", .5, 30, Math.PI / 2, 21); return 1 })()', 'drv("car_pickup", .5, 0, 0, 5)', 'run(36, 70)', 'idle(30)', '(()=>{ HC.v = 0; HC.x += 40; G.Town.place(HC, 0); return 1 })()', 'idle(10)', 'view(K, Math.PI / 2 + .4, .3, .7, 0)', 'wait:8000'] },
    { name: 'dent-rollover', title: 'A three-wheeler tipped over in a sharp turn: the side and the edge of the roof it landed on', steps: ['strip()', 'drv("car_tri", .5, -30, 0, 13)', '(()=>{ const W = G.Walk; HC.v = 38; for (let k = 0; k < 400 && !HC.tpd; k++) { W.joy = [1, k < 30 ? -1 : 0]; W.update(1 / 60); } W.joy = [0, 0]; for (let i = 0; i < 400; i++) W.update(1 / 60); return 1 })()', 'view(HC, .9, .45, .75, 0)', 'wait:8000'] },
    { name: 'dent-monster', title: 'A monster truck into a wall: a heavy body takes a deep dent', steps: ['strip()', wall, 'drv("car_monster", .5, 6, 0, 7)', 'run(36, 70)', 'idle(30)', 'back(10)', off, 'idle(10)', 'view(HC, -.6, .3, .7, .3)', 'wait:8000'] },
    { name: 'dent-bus', title: 'A bus into a wall: the front of the bus pushed in, the windscreen gone in the middle of the blow', steps: ['strip()', wall, 'drv("car_bus", .5, 0, 0, 7)', 'run(30, 80)', 'idle(30)', 'back(10)', off, 'idle(10)', 'view(HC, -.5, .28, .5, .4)', 'wait:8000'] },
  ],
};

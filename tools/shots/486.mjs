// build 486: one ground for everybody (src/game/71_ground.js). The link road from the home street of seed 20261139 climbs to the town along
// x = -643 as a ramp of shaped blocks (build 435). A townsperson, a parked car and a police car are put on it, each by the call its own
// module makes (Ground.at for feet, Ground.road for wheels): one finder, one sloped surface under all of them.
import { game, TOWN, LOAD } from './lib.mjs';
const AIM = (x, z, dy, tx, tz, tdy) => `(()=>{ const W=G.Walk,p=W.p,T=W.w.T; W.night=false; if(W.ride){ G.Drive.exit(true); G.Drive.end(); } if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); const y=T.at(${x},${z})+${dy}, ty=T.at(${tx},${tz})+${tdy}; Object.assign(p,{x:${x},y,z:${z},vy:0,yaw:Math.atan2(${tx}-(${x}),${tz}-(${z})),pitch:Math.atan2(ty-y,Math.hypot(${tx}-(${x}),${tz}-(${z})))}); return 1 })()`;
const SETTLE = [LOAD, 'wait:20000', LOAD, 'wait:8000'];
const PUT = `(()=>{ const { Town, Ground, Life, RNG, Walk } = G, T = Walk.w.T; Town.carT = 1e9; if (window._gr) { const o = window._gr[2]; if (o) { if (!Town.ppl.includes(o)) Town.ppl.push(o); o.hide = false; o.x = -643; o.z = -231; o.y = Ground.at(o.x, o.z, T.at(o.x, o.z) + 2) ?? o.y; } return 'kept ' + Town.ppl.includes(o) + ' ' + (o && [o.x, o.y, o.z].map(v => v.toFixed(1))); }
  const car = (id, x, z, seed) => { const c = Town.build(id, x, z, Math.PI, { solo: 1, seed }); if (!c) return null; c.mode = 'park'; c.v = 0; c.y = Ground.road(x, z); Town.place(c, 0); Town.cars.push(c); return c; };
  const a = car('car', -645.5, -212, 7), b = car('car_police', -640.5, -250, 3);
  const o = Life.person(RNG(5), 'a', 'f', '#c89a7a', -643, -231); if (o) { o.y = Ground.at(o.x, o.z, T.at(o.x, o.z) + 2) ?? o.y; o.yaw = 1.2; Town.ppl.push(o); }
  window._gr = [a, b, o]; return [a && a.y.toFixed(2), b && b.y.toFixed(2), o && o.y.toFixed(2)].join(' ') })()`.replace(/\n/g, ' ');
export default {
  start: game(TOWN, 20261139),
  shots: [
    { name: 'ground-ramp', note: 1, title: 'One ground for everybody: a townsperson, a parked car and a police car stand on the same sloped top of the road ramp, and each asked the same finder', steps: [AIM(-606, -231, 5, -643, -231, 1.5), ...SETTLE, PUT, 'wait:4000', PUT, 'wait:400'] },
  ],
};

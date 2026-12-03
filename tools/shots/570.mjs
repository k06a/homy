// The one law of the seats (Drive.cede, src/game/78_drive.js): whoever sat on the seat the player takes moves over and rides along,
// and a vehicle with no free place lets nobody in. The vehicles of 369.mjs with their crews, the player at the wheel in the third person.
import S from './369.mjs';
// who(): where everybody of the player's vehicle sits. one(kind, seed): the first seed from there on that builds this vehicle with one
// person aboard. full(kind, x, z, yaw, seed): a vehicle with every seat taken, the player beside it asking for the wheel (the answer
// and who sits where come back).
const LIB = `window.who = () => { const u = G.Walk.ride; return u ? u.occ.map((o, i) => i + ':' + (o === 'you' ? 'you' : o ? 'x' : '-')).join(' ') + ' deck ' + u.sto.filter(Boolean).length : 'on foot'; };
window.one = (kind, s) => { for (let i = 0; i < 400; i++, s += 7) { const c = G.Town.build(kind, -4000, -4000, 0, { solo: 1, seed: s }); if (c && c.crew.length === 1 && c.units.length === 1) return s; } return s; };
window.full = (kind, x, z, yaw, seed) => { const W = G.Walk, p = W.p, T = G.Town, D = G.Drive; G.Fp.on = true; if (p.fly) W.act('fly'); W.night = false; if (W.ride) { D.exit(true); D.end(); } T.carT = 1e9; T.routeT = 1e9; T.cars.length = 0;
  const c = T.build(kind, x, z, yaw, { solo: 1, seed }); T.cars.push(c); const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(W.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0;
  for (let j = 0; j < c.veh.seats.length; j++) if (!c.occ[j]) T.sit(c, j, 'a', 1, 0); T.place(c, 0);
  Object.assign(p, { x: x + 1, y: c.y, z: z + 7, vy: 0, yaw: Math.PI, pitch: -.15, ground: true }); window.HC = c; D.enter({ u: c, n: 0 }); W.update(1e-4);
  return (W.ride ? 'got in' : 'stayed outside') + ', aboard ' + c.crew.length + ' of ' + c.veh.seats.length; }; 1`.replace(/\n/g, ' ');
const SIDE = 'cam(Math.PI / 2 + 2.1, -.3)', at = (kind, seed) => `car("${kind}", -40, -13.5, Math.PI / 2, one("${kind}", ${seed}))`;
export default {
  start: [...S.start, LIB],
  shots: [
    { name: 'seat-motorcycle', note: 1, title: 'The player takes the bars of a motorcycle: its rider moves back and rides along as the second one', steps: [at('moto', 500), 'who()', SIDE, 'go(1, 0, 0)', 'wait:8000'] },
    { name: 'seat-horse', note: 1, title: 'On a horse the former rider sits behind the player', steps: [at('rider', 900), 'who()', SIDE, 'go(1, 0, 0)', 'wait:8000'] },
    { name: 'seat-kick-scooter', note: 1, title: 'On a kick scooter the former rider steps back on the deck and holds on', steps: [at('kick_scooter', 5), 'who()', SIDE, 'go(1, 0, 0)', 'wait:8000'] },
    { name: 'seat-car', note: 1, title: 'In a convertible the driver moves over to the seat beside and the player drives', steps: [at('car_cabrio', 77), 'who()', 'cam(Math.PI / 2 + 2.4, -.45, .6)', 'go(1, 0, 0)', 'wait:8000'] },
    { name: 'seat-full', note: 2, title: 'A sports car with both seats taken: nobody is put out, the player stays outside', steps: ['full("car_sport", -40, -13.5, Math.PI / 2, 900)', 'cam(Math.PI + .5, -.3, .8)', 'wait:8000'] },
    { name: 'seat-combine', note: 3, title: 'The cab of a combine has a second seat: the farmer moves over and rides along while the player reaps', steps: [at('combine', 3), 'who()', 'cam(Math.PI / 2 + 2.6, -.12, 1.5)', 'go(1, 0, 0)', 'wait:8000'] },
  ],
};

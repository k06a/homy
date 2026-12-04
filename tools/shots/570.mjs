// Nobody is put into a seat in view (docs/ARCHITECTURE.md "One concept, one way"): the officers of the car that takes an arrested player
// walk to the doors of their seats and get in by them (Law.backTick, Drive.board), and the car sets off when they are in (Law.dep).
import S from './369.mjs';
const FRZ = `window.frz = on => { const W = G.Walk; if (!W._u) { W._u = W.update; W.update = function (dt) { if (window.FRZ) return; return W._u.call(W, dt); }; } window.FRZ = on; return 1; }; 1`;
// arrest(): a patrol car on the street by the gate, its two officers get out, one of them arrests the player, the car comes up and the
// player is told to get in. till(f): on until f(officers still outside, the unit of the car) holds. side(a, pitch, zoom): the third
// person view from a radians round the nose of the car, the world frozen
const LIB = `window.arrest = () => { frz(0); const W = G.Walk, L = G.Law, w = W.w, p = W.p; G.Fp.on = false; W.night = false; W.dayT = 300; G.Wx.setMode(1); if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } L.reset(w); W.keys = {};
  const run = (s, f) => { for (let i = 0; i < s * 30; i++) { W.update(1 / 30); if (f && f()) return 1; } return 0; };
  const [gx, gz] = L.gate(); p.fly = false; p.x = gx + 6; p.z = gz; p.y = G.Ground.road(p.x, p.z) + 1; run(1); L.wanted(); L.sta = L.station(p.x, p.z); L.next = 1e9;
  const c = L.make('car_police', p.x + 16, p.z, -Math.PI / 2); if (!c) return 'no car'; G.Spawn.way(c, 'must'); L.cars.push(c); window.K = c;
  L.out(c); run(6, () => L.cops.length === 2 && !L.cops.some(o => o.brd)); const o = L.cops[0]; if (!o) return 'nobody got out';
  o.x = p.x + 1; o.z = p.z; o.y = p.y; L.arrest(o); run(90, () => L.st === 3);
  return 'st ' + L.st + ', in the seats ' + K.units[0].crew.filter(q => q.cop).length + ', outside ' + L.cops.filter(q => q.cop === K).length + ', the car is on the leg ' + (K.lg && K.lg.k); };
window.till = f => { frz(0); const W = G.Walk, L = G.Law, u = K.units[0]; let i = 0; for (; i < 2400; i++) { W.update(1 / 60); if (f(L.cops.filter(q => q.cop === K), u)) break; } return (i / 60).toFixed(1) + ' s, outside ' + L.cops.filter(q => q.cop === K).length + ', doors ' + (u.inst.dr || []).map(x => x.toFixed(2)) + ', the leg ' + (K.lg && K.lg.k) + ', v ' + K.v.toFixed(1); };
window.side = (a, pitch, zoom) => { cam(K.yaw + Math.PI + a, pitch, zoom); const W = G.Walk; frz(0); W.update(1e-4); frz(1); return 1; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...S.start, FRZ, LIB],
  shots: [
    { name: 'arrest-officers-at-their-doors', note: 1, title: '🚓 The arrested player is in the back seat, and the officers get in by their own doors: the door of a front seat is open and an officer steps through its opening while the car stands. They were put into the seats at once before', steps: ['arrest()', 'till((O, u) => O.some(q => q.brd && q.brd.m > .25 && q.brd.m < .6))', 'side(.5, -.2, 1.05)', 'wait:7000'] },
    { name: 'arrest-car-sets-off', note: 1, title: '🚓 Both officers are in, the doors are shut, and only now the car sets off for the station', steps: ['till((O, u) => !O.length && K.lg && (K.lg.k === "go" || K.lg.k === "home") && K.v > 3)', 'side(.5, -.2, 1.05)', 'wait:6000'] },
  ],
};

// the kick push (Kick, src/game/78_glide.js): a skateboard, a longboard and a kick scooter pushed along with a foot. The world is frozen
// for each picture where the cycle of the push is at the moment the title names.
import S from './369.mjs';
const FRZ = `window.frz = on => { const W = G.Walk; if (!W._u) { W._u = W.update; W.update = function (dt) { if (window.FRZ) return; return W._u.call(W, dt); }; } window.FRZ = on; return 1; }; 1`;
// board(id, x, z, yaw): the player on a board or a scooter of their own on the street. push(n): n frames with the stick held forward.
// till(st, u, thr): on until the cycle of the push is in state st (1 the foot planted, 2 the leg comes back, 0 both feet on the deck) and u of
// the way through it, the stick at thr. side(yaw, pitch, zoom): the third person view from there, the world frozen. lay(ids, x, z, dz): boards lying one behind the other
const LIB = `window.board = (id, x, z, yaw) => { frz(0); const W = G.Walk, p = W.p, T = G.Town, D = G.Drive; G.Fp.on = false; if (p.fly) W.act('fly'); W.night = false; if (W.ride) { const o = W.ride; o.own = null; D.exit(true); D.end(); } T.carT = 1e9; T.routeT = 1e9; T.cars.length = 0;
  const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2), y = g == null ? Math.floor(W.w.meta.spawn.y) : g, u = id === 'kick_scooter' ? T.build(id, x, z, yaw, { solo: 1, seed: 5 }) : D.own(id, null, x, y, z, yaw, 0); if (id === 'kick_scooter') { u.crew.length = 0; u.occ.fill(null); T.cars.push(u); } u.y = y; T.place(u, 0);
  Object.assign(p, { x: x + 2, y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = u; D.enter({ u, n: 0, now: 1 }); D.end(); p.yaw = yaw; return u.id; };
window.push = (n, st) => { const W = G.Walk; frz(0); for (let i = 0; i < n; i++) { W.joy = [st || 0, -1]; W.update(1 / 60); } return HC.v.toFixed(1); };
window.till = (st, u, thr) => { const W = G.Walk; frz(0); let i = 0; for (; i < 600; i++) { W.joy = [0, thr == null ? -1 : thr]; W.update(1 / 120); const k = HC.kk; if (k && k.st === st && (st === 0 || k.t / (st === 1 ? k.tc : .34) >= u)) break; } return i + ' v ' + HC.v.toFixed(1) + ' st ' + HC.kk.st; };
window.side = (yaw, pitch, zoom) => { cam(yaw, pitch, zoom); const W = G.Walk, j = W.joy; frz(0); W.update(1e-4); W.joy = j; frz(1); return 1; };
window.lay = (ids, x, z, dx) => { frz(0); const W = G.Walk, D = G.Drive, T = G.Town; if (W.ride) { const o = W.ride; o.own = null; D.exit(true); D.end(); } T.cars.length = 0; const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); ids.forEach((id, i) => { const u = D.own(id, null, x, g, z + i * dx, Math.PI / 2, 0); u.y = g; u.mode = 'park'; T.place(u, 0); }); window.GY = g; return 1; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...S.start, FRZ, LIB],
  shots: [
    { name: 'kick-skateboard-plant', title: 'A skateboard is pushed with a real kick: the rider turns to face ahead, sinks on the standing knee and plants the foot beside the deck', steps: ['board("skateboard", -70, -13.5, Math.PI / 2)', 'push(150)', 'till(1, .15)', 'side(0, -.12, .9)', 'wait:7000'] },
    { name: 'kick-skateboard-toe-off', title: 'The end of the same push: the foot stayed on its spot of the road while the board rolled on, the leg is stretched out behind', steps: ['till(1, .9)', 'side(0, -.12, .9)', 'wait:6000'] },
    { name: 'kick-skateboard-coast', title: 'Let go, the rider stands across the board again and coasts; the speed builds push by push and fades slowly', steps: ['till(0, 0, 0)', 'till(0, 0, 0)', 'side(0, -.12, .9)', 'wait:6000'] },
    { name: 'kick-longboard', title: 'A longboard: a long pintail deck, the trucks far apart, big soft wheels. The same leg takes it faster and it coasts half as far again', steps: ['board("longboard", -70, -13.5, Math.PI / 2)', 'push(170)', 'till(1, .55)', 'side(0, -.12, .9)', 'wait:7000'] },
    { name: 'kick-longboard-carve', title: 'A carve on the longboard: it leans into a wide arc, where a skateboard turns sharply', steps: ['till(0, 0, 0)', 'push(40, .8)', 'side(Math.PI / 2 + 2.4, -.3, .8)', 'wait:7000'] },
    { name: 'kick-scooter', title: 'A kick scooter is pushed the same way, by townsfolk too: one foot on the deck, the other on the road', steps: ['board("kick_scooter", -70, -13.5, Math.PI / 2)', 'push(120)', 'till(1, .5)', 'side(.5, -.2, .55)', 'wait:7000'] },
    { name: 'kick-boards', title: 'The skateboard and the longboard side by side', steps: ['lay(["longboard", "skateboard"], -40, -12.6, -3)', 'look(-40, GY + 3.2, -19.5, 0, -1.1)', 'wait:8000'] },
  ],
};

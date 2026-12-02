// Players in one vehicle (81_net.js give / hand / vhIn, 78_drive.js wheelFree / wheel / find). The release machine runs one page, so the
// other players are played here: Net.role 'host' with nobody connected, their poses and car rows made by hand (as tools/share.test.mjs
// does). The real exchange between two browsers is tools/pax.test.mjs.
import { game, TOWN, LOAD } from './lib.mjs';
const SETUP = `(()=>{ const N = G.Net, D = G.Drive, T = G.Town, W = G.Walk, p = W.p; W.night = false; G.Fp && (G.Fp.on = false); N.role = 'host'; N.pid = 0; N.cast = () => {}; T.carT = 1e9; T.routeT = 1e9;
  window.spot = skip => { for (let r = 10; r < 140; r += 3) for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = G.Ground.at(x, z, p.y + 2); if (y == null || skip && Math.hypot(x - skip[0], z - skip[2]) < 20) continue;
    const c = D.own('car', null, x, y, z, a, 0); if (!c) continue; const ok = D.worldFree(c, x, z, a, 1.4) && [8, 16].every(d => D.worldFree(c, x + Math.sin(a) * d, z + Math.cos(a) * d, a, 3)); T.cars.splice(T.cars.indexOf(c), 1); if (ok) return [x, y, z, a]; } return null; };
  window.run = s => { for (let i = 0; i < 30 * s; i++) { W.update(1 / 30); N.tick(1 / 30); } return 1; };
  window.player = (id, n, z) => { N.addPlayer({ id, n, u: n, z, me: G.Me.random() }); return N.players.get(id); };
  window.drives = (pl, s, d, seat) => { N.rideIn(pl, d); const a = new Float32Array(14); a[1] = s[0]; a[2] = s[1]; a[3] = s[2]; a[4] = s[3]; a[6] = seat || 0; a[7] = 1 << 3 | 64; a[8] = 1; a[9] = s[0]; a[10] = s[1]; a[11] = s[2]; a[12] = s[3]; N.got(pl, a); run(1); return pl.vu && pl.vu[0]; };
  return 1 })()`.replace(/\n/g, ' ');
// Mila drove us; she got out and her car came over to my device: I sit on in the passenger seat, the wheel is free, 🚗 moves me over
const CAME = `(()=>{ const N = G.Net, D = G.Drive, W = G.Walk, p = W.p, s = window.S1 = spot(); if (!s) return 'no spot';
  const mila = player(5, 'Mila', '🦊'), u = drives(mila, s, [['car~7', null, 0, [1, 0, 0, 0, 0], [], 0, 0, 1]]); if (!u) return 'no car'; D.enter({ u, n: 1, pl: mila, now: 1 }); run(1);
  N.rideIn(mila, null); mila.to = (() => { const a = new Float32Array(9), [x, z] = D.world(u, 0, -(u.wid / 2 + 2.5)); a[1] = x; a[2] = s[1]; a[3] = z; a[4] = u.yaw; return a; })();
  N.vhIn({ t: 'vh', f: 5, to: 0, r: { seed: 0, kind: 'car', x: u.x, y: u.y, z: u.z, yaw: u.yaw, v: 0, mode: 1, own: 1, vo: 0, sl: '', dn: '' }, s: [[0, 1]] }); run(2);
  W.tp = 1; W.tpZ = .8; p.yaw = W.ride.yaw - 2.3; p.pitch = -.3; run(1); return W.ride && W.ride.car.net == null && G.Drive.wheelFree() ? 'the car is mine, the wheel is free' : 'not mine' })()`.replace(/\n/g, ' ');
// Oleg sits in the passenger seat of his car with the wheel free: walking up to the driver's door offers "Drive", and the car comes to me
const WHEEL = `(()=>{ const N = G.Net, D = G.Drive, W = G.Walk, p = W.p; D.exit(true); if (D.tr) D.end(); run(1); for (const c of [...G.Town.cars]) if (c.own) G.Town.cars.splice(G.Town.cars.indexOf(c), 1); N.players.get(5).to = null; N.unbody(N.players.get(5)); N.players.delete(5);
  const s = spot(S1); if (!s) return 'no spot'; const oleg = player(6, 'Oleg', '🐻'), u = drives(oleg, s, [['car~3', null, 0, [0, 1, 0, 0, 0], [], 0, 0, 1]], 1); if (!u) return 'no car';
  const [a, b] = D.seatAB(u, 0), hw = (u.veh.hw || u.wid / 2) + 1.4, [x, z] = D.world(u, a + 1.5, Math.sign(b || 1) * hw); p.fly = false; Object.assign(p, { x, z, y: u.y + .2, vy: 0 }); p.yaw = Math.atan2(u.x - x, u.z - z) + .25; p.pitch = -.15; W.tp = 0; run(1); D.nearT = 0; run(1);
  return D.near && D.near.pl === oleg && D.near.n === 0 ? 'Drive offered' : 'no offer' })()`.replace(/\n/g, ' ');
// the rear seat of a friend's bicycle (and the second saddle of a horse, the stern of a boat): any place a townsperson takes
const BIKE = `(()=>{ const N = G.Net, D = G.Drive, W = G.Walk, p = W.p; const oleg = N.players.get(6); N.rideIn(oleg, null); oleg.to = null; N.unbody(oleg); N.players.delete(6); run(1);
  const s = spot(S1); if (!s) return 'no spot'; const bo = player(7, 'Bo', '🐼'), u = drives(bo, s, [['bicycle', null, 0, [1, 0], [], 0, 0, 1]]); if (!u) return 'no bike';
  D.enter({ u, n: 1, pl: bo, now: 1 }); run(1); W.tp = 1; W.tpZ = 1; p.yaw = u.yaw + 1.75; p.pitch = -.25; run(1); return W.ride === u && W.seat === 1 ? 'on the rear seat' : 'not on' })()`.replace(/\n/g, ' ');
export default {
  start: [...game(TOWN, 20261129, true), SETUP, LOAD, 'wait:8000'],
  shots: [
    { name: 'car-goes-to-the-passenger', title: 'The driver got out: the car came over to the passenger, who sits on; the wheel is free and 🚗 moves them over to it', steps: [CAME, LOAD, 'wait:20000'] },
    { name: 'take-the-free-wheel', title: 'A friend sits in the passenger seat: at the driver\'s door the green button offers 🚗 Drive, and the car comes over to you', steps: [WHEEL, LOAD, 'wait:20000'] },
    { name: 'rear-seat-of-a-bicycle', title: 'Riding on the rear seat of a friend\'s bicycle: any place a townsperson takes is a place for a player too', steps: [BIKE, LOAD, 'wait:20000'] },
  ],
};

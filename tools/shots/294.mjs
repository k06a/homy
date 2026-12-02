// v294: riding along in another player's vehicle (81_net.js paxTick / crewIn, 78_drive.js find). The release machine runs one page, so
// the other player is played here: Net.role 'host' with nobody connected, a player 5 whose pose says "I sit in seat 1 of player 0's
// car" (the owner's device keeps the seat and draws the body there), and a player 6 who drives a car of their own (its units follow
// that player's pose) with a free seat this page takes. The real exchange between two browsers is tools/pax.test.mjs.
import { game, TOWN, LOAD } from './lib.mjs';
// spot(): a place near home where a car stands free and can roll ahead → [x, y, z, yaw]
const SETUP = `(()=>{ const N = G.Net, D = G.Drive, T = G.Town, W = G.Walk, p = W.p; W.night = false; G.Fp && (G.Fp.on = false); N.role = 'host'; N.pid = 0;
  window.spot = (from, skip) => { for (let r = 10; r < 120; r += 3) for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, x = from[0] + Math.cos(a) * r, z = from[1] + Math.sin(a) * r, y = G.Ground.at(x, z, p.y + 2); if (y == null || skip && Math.hypot(x - skip[0], z - skip[2]) < 16) continue;
    const c = D.own('car', null, x, y, z, a, 0); if (!c) continue; const ok = D.worldFree(c, x, z, a, 1.4) && [8, 16].every(d => D.worldFree(c, x + Math.sin(a) * d, z + Math.cos(a) * d, a, 3)); T.cars.splice(T.cars.indexOf(c), 1); if (ok) return [x, y, z, a]; } return null; };
  window.run = s => { for (let i = 0; i < 60 * s; i++) { W.update(1 / 60); N.tick(1 / 60); } return 1; }; return 1 })()`.replace(/\n/g, ' ');
// I drive my car, Mila (player 5) sits next to me; the third-person camera looks at the car from her side
const DRIVER = `(()=>{ const N = G.Net, D = G.Drive, T = G.Town, W = G.Walk, p = W.p, s = spot([p.x, p.z]); if (!s) return 'no spot'; window.S1 = s;
  const c = D.own('car', null, s[0], s[1], s[2], s[3], 0); D.enter({ u: c, n: 0, now: 1 }); window.HC = c;
  N.addPlayer({ id: 5, n: 'Mila', u: 'mila', z: '🦊', me: G.Me.random() }); const pl = N.players.get(5), a = new Float32Array(9); a[1] = c.x; a[2] = c.y; a[3] = c.z; a[4] = c.yaw; a[5] = 0; a[6] = 1; a[7] = 1 << 3 | 256; pl.to = a;
  W.tp = 1; W.tpZ = .8; p.yaw = c.yaw + 2.2; p.pitch = -.3; run(2); return HC.units[0].np && HC.units[0].np[1] === 5 ? 'Mila in seat 1' : 'not seated' })()`.replace(/\n/g, ' ');
// Mila is out; Oleg (player 6) drives his car and I sit next to him: from outside, then my own view from the seat
const PAX = `(()=>{ const N = G.Net, D = G.Drive, W = G.Walk, p = W.p; N.players.get(5).to = null; N.unbody(N.players.get(5)); N.players.delete(5); D.exit(true); run(1); const w = W.w, i = w.insts.find(i => i && i.id === 'car' && Math.hypot(i.x - S1[0], i.z - S1[2]) < 12); if (i) w.removeInst(i);
  const s = spot([p.x, p.z], S1); if (!s) return 'no spot';
  N.addPlayer({ id: 6, n: 'Oleg', u: 'oleg', z: '🐻', me: G.Me.random(), v: [['car~7', null, 0, [1, 0, 0, 0, 0]]] }); const pl = N.players.get(6), a = new Float32Array(14);
  a[1] = s[0]; a[2] = s[1]; a[3] = s[2]; a[4] = s[3]; a[6] = 0; a[7] = 1 << 3 | 64; a[8] = 1; a[9] = s[0]; a[10] = s[1]; a[11] = s[2]; a[12] = s[3]; N.got(pl, a); run(1);
  const u = pl.vu && pl.vu[0]; if (!u) return 'no car'; D.enter({ u, n: 1, pl, now: 1 }); W.tp = 1; W.tpZ = .8; p.yaw = u.yaw - 2.2; p.pitch = -.3; run(2); return W.ride === u ? 'riding with Oleg' : 'not in' })()`.replace(/\n/g, ' ');
const FIRST = `(()=>{ const W = G.Walk, p = W.p; W.tp = 0; p.yaw = W.ride.yaw + .9; p.pitch = -.05; run(1); return 1 })()`;   // (run: the camera comes back into the head)
export default {
  start: [...game(TOWN, 20261129, true), SETUP, LOAD, 'wait:8000'],
  shots: [
    { name: 'friend-rides-with-you', title: 'You drive, a friend rides as a passenger: your device keeps the seat for them and draws them in it', steps: [DRIVER, LOAD, 'wait:20000'] },
    { name: 'ride-with-a-friend', title: 'You ride in a friend\'s car: walk up to a passenger door, "Ride as a passenger", and the car carries you', steps: [PAX, LOAD, 'wait:20000'] },
    { name: 'passenger-seat-view', title: 'The view from the passenger seat rides with the car; the friend is at the wheel', steps: [FIRST, 'wait:15000'] },
  ],
};

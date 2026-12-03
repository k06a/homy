// v331: a player who joins appears on foot beside the world owner's vehicle (81_net.js spawnFor), and the owner's car is not copied into
// the newcomer's world (Net.pk while Save.pack). The release machine runs one page, so this page is the owner driving its car and the
// newcomer (player 5) is placed where spawnFor puts a joining player. The real join between two browsers is tools/pax.test.mjs.
import { game, TOWN, LOAD } from './lib.mjs';
const SETUP = `(()=>{ const N = G.Net, D = G.Drive, T = G.Town, W = G.Walk, p = W.p; W.night = false; G.Fp && (G.Fp.on = false); N.role = 'host'; N.pid = 0;
  window.spot = from => { for (let r = 10; r < 120; r += 3) for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, x = from[0] + Math.cos(a) * r, z = from[1] + Math.sin(a) * r, y = G.Ground.at(x, z, p.y + 2); if (y == null) continue;
    const c = D.own('car', null, x, y, z, a, 0); if (!c) continue; const ok = D.worldFree(c, x, z, a, 1.4) && [8, 16].every(d => D.worldFree(c, x + Math.sin(a) * d, z + Math.cos(a) * d, a, 3)); T.cars.splice(T.cars.indexOf(c), 1); if (ok) return [x, y, z, a]; } return null; };
  window.run = s => { for (let i = 0; i < 60 * s; i++) { W.update(1 / 60); N.tick(1 / 60); } return 1; }; return 1 })()`.replace(/\n/g, ' ');
// I sit in my car; Mila joins: the spot the owner gives her is on the ground beside the car, and she stands there on foot
const JOIN = `(()=>{ const N = G.Net, D = G.Drive, W = G.Walk, p = W.p, s = spot([p.x, p.z]); if (!s) return 'no spot';
  const c = D.own('car', null, s[0], s[1], s[2], s[3], 0); D.enter({ u: c, n: 0, now: 1 }); run(1); const at = N.spawnFor(W.w); if (!at || at === W.w.meta.spawn) return 'no spot beside';
  N.addPlayer({ id: 5, n: 'Mila', u: 'mila', z: '🦊', me: G.Me.random() }); const pl = N.players.get(5), a = new Float32Array(9); a[1] = at.x; a[2] = at.y; a[3] = at.z; a[4] = at.yaw; pl.to = a;
  W.tp = 1; W.tpZ = .9; p.yaw = Math.atan2(at.x - c.x, at.z - c.z) + .5; p.pitch = -.35; run(2);
  return 'Mila on foot ' + Math.hypot(at.x - c.x, at.z - c.z).toFixed(1) + ' cells from the car' })()`.replace(/\n/g, ' ');
export default {
  start: [...game(TOWN, 20261129, true), SETUP, LOAD, 'wait:8000'],
  shots: [
    { name: 'joins-beside-your-car', title: 'A friend joins while you drive: they appear on foot beside your car, and there is still only one car', steps: [JOIN, LOAD, 'wait:20000'] },
  ],
};

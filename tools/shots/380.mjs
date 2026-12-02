// v380: the road from the home street to town climbs evenly (31_terrain.js GRADE_GW, GENV gw 42): on seed 20261139 it had a wall of 10 cells
// two steps from the street, where the taxi stood, went round and was let out. Now the ride goes up the slope and on to the very end. Goes round only on the carriageway (79_taxi.js paved, TAXI_OFF);
// after a reload the car comes back on the bridge deck of the street, not under it (Law.ground, Ent 'taxi' cy)
import { game, TOWN, LOAD, view } from './lib.mjs';
const LIB = `window.RUN = (done, max = 60) => { G.Taxi.hold = 0; const W = G.Walk, w = W.w, t0 = performance.now(); while (performance.now() - t0 < max * 1000) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); if (done()) break; } return 1; };
window.MARK = (x, z) => { const B = G.BigMap, w = G.Walk.w; if (!B.on) B.open(); const i = G.Navi.add(w, x, z); B.edit(i); return i; };
window.MAP = (x, z, zoom) => { const B = G.BigMap, p = G.Walk.p; if (!B.on) B.open(); B.follow = false; B.cx = (x + p.x) / 2; B.cz = (z + p.z) / 2; B.zt = zoom; B.setZ(zoom); B.moved = true; return 1; };
window.CALL = (x, z) => { MARK(x, z); document.querySelector('#bmap [data-bm=taxi]').click(); return 1; };
window.BOARD = () => { const T = G.Taxi, c = T.car, u = c.units[0], p = G.Walk.p, D = G.Drive, [a, b] = D.seatAB(u, 2), [x, z] = D.world(u, a, Math.sign(b) * (u.wid / 2 + 1.5)); p.x = x; p.z = z; p.y = c.y + 1; p.fly = false; RUN(() => true); const s0 = T.st, f = D.find(p); G.Walk.act('ride'); RUN(() => !D.tr, 5); return JSON.stringify({ s0, f: f ? [f.u === u, f.n] : 0, in: G.Walk.ride === u, st: T.st, hold: T.hold }); };
window.TP = z => { G.Walk.setZoom(z, true); return 1; };
window.KEEP = () => { document.querySelectorAll('.toast-keep').forEach(e => e.remove()); const t = document.querySelector('#toast'); if (t && !t.classList.contains('hidden')) { const c = t.cloneNode(true); c.id = ''; c.classList.add('toast-keep'); t.parentNode.appendChild(c); } return 1; };
window.TOWNAT = () => { const N = G.Town.net(), p = G.Walk.p; if (!N) return [p.x + 2400, p.z]; const dx = N.kx - p.x, dz = N.cz - p.z; return [Math.round(N.kx + dx * .8), Math.round(N.cz + dz * .8)]; };
window.AIM = (yaw, pitch, z) => { const p = G.Walk.p; TP(z); p.yaw = yaw; p.pitch = pitch; G.Walk.tpL = null; G.Taxi.hold = 1; return 1; }; 1`.replace(/\n/g, ' ');
const day = '(()=>{ G.Walk.dayT = 420; G.Fp.on = false; return 1 })()';
export default {
  start: [...game(TOWN, 20261139, true), LIB, day, 'wait:4000'],
  shots: [
    { name: 'link-climb', note: 1, title: 'The road from the home street to town climbs evenly up to a town that stands high (before, in half of the worlds a wall of up to 2 m rose two steps from the street)', steps: [
      ...view(`G => { const k = G.Walk.w.T.link; const x = k.x + 70, z = k.z0 - 40; return [x, z, 100, Math.atan2(k.x - x, k.z0 - 130 - z), -.38]; }`, 1, 30000)] },
    { name: 'taxi-street', note: 2, title: 'On the way along the home street with a passenger: the taxi keeps to its lane of the carriageway in the morning traffic', steps: [
      '(()=>{ const W = G.Walk, p = W.p; p.fly = false; p.x = W.w.T.lx / 2; p.z = -3; p.y = 70; RUN(() => false, 3); CALL(Math.round(p.x - 160), -12); RUN(() => G.Taxi.st === 2, 120); const r = BOARD(); RUN(() => G.Taxi.st >= 4, 400); const st = G.Taxi.st; KEEP(); RUN(() => !G.Walk.ride, 8); const c = G.Taxi.car; return AIM(c ? Math.atan2(c.x - p.x, c.z - p.z) + .5 : p.yaw, -.45, .9) + " " + r + " st " + st + " now " + G.Taxi.st + " at " + p.x.toFixed(0) + "," + p.z.toFixed(0) })()', LOAD, 'wait:20000'] },
  ],
};

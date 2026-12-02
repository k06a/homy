// v356: the road from the home street to town climbs evenly (31_terrain.js GRADE_GW, GENV gw 35): on seed 20261139 it had a wall of 10 cells
// two steps from the street, where the taxi stood, went round and was let out. Now the ride goes up the slope and on to the very end (the
// second shot is the real "here we are" that the v353 release meant to show). Goes round only on the carriageway (79_taxi.js paved, TAXI_OFF)
import { game, TOWN, LOAD } from './lib.mjs';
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
    { name: 'taxi-link-climb', title: 'The road to town climbs evenly from the home street (it had a wall of 10 cells here in half of the worlds): the taxi with its passenger goes up the slope', steps: [
      '(()=>{ const [x, z] = TOWNAT(); CALL(x, z); RUN(() => G.Taxi.st === 2, 120); const r = BOARD(); const T = G.Walk.w.T, k = T.link; RUN(() => !G.Taxi.car || G.Taxi.car.z < (k ? k.z0 - 70 : -120), 200); const c = G.Taxi.car; return AIM(c.yaw + 2.1, -.3, 1.2) + " " + r + " x " + c.x.toFixed(0) + " z " + c.z.toFixed(0) + " y " + c.y })()', LOAD, 'wait:20000'] },
    { name: 'taxi-arrived', title: 'Here we are: the ride reached the end of the road to the mark and the passenger gets out', steps: [
      '(()=>{ RUN(() => G.Taxi.st >= 4, 600); const st = G.Taxi.st; KEEP(); RUN(() => !G.Walk.ride, 8); const c = G.Taxi.car, p = G.Walk.p; return AIM(c ? Math.atan2(c.x - p.x, c.z - p.z) + .5 : p.yaw, -.5, .9) + " st " + st + " now " + G.Taxi.st })()', LOAD, 'wait:20000'] },
  ],
};

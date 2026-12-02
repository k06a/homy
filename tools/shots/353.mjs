// v353: the taxi keeps its pose of the frame while the driver looks out for people (79_taxi.js, 73_pilot.js): a ride through the town with
// people by the street goes on to the end instead of the car and its passenger turning to NaN (the b[0] error of build 348)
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
    { name: 'taxi-past-people', title: 'A taxi ride through the town with people by the street: the car stays on its way and the ride goes on (build 348 froze here with "null is not an object (evaluating b[0])")', steps: [
      '(()=>{ const [x, z] = TOWNAT(); CALL(x, z); RUN(() => G.Taxi.st === 2, 120); const r = BOARD(); RUN(() => false, 25); const c = G.Taxi.car; return AIM(c.yaw + .7, -.42, 1) + " " + r + " x " + c.x.toFixed(0) + " z " + c.z.toFixed(0) })()', LOAD, 'wait:20000'] },
    { name: 'taxi-arrived', title: 'Still on the way after 150 s: the taxi with its passenger stands in the street traffic behind a car, the ride goes on', steps: [
      '(()=>{ RUN(() => G.Taxi.st === 4, 150); KEEP(); RUN(() => !G.Walk.ride, 8); const c = G.Taxi.car, p = G.Walk.p; return AIM(c ? Math.atan2(c.x - p.x, c.z - p.z) + .5 : p.yaw, -.5, .9) + " st " + G.Taxi.st })()', LOAD, 'wait:20000'] },
  ],
};

// v299: the taxi drives the whole way (no black moment that skips the middle), brakes for cars, people and walls, nudges a car that does
// not give way, stops only on the street; 🚕 in the picker of a mark says how long the ride takes and the hour of arrival
import { game, TOWN, LOAD } from './lib.mjs';
// RUN(done, max): the frames of the walk until done() (or max seconds of real time); the taxi does not wait for the land here (TAXI.land = 0:
// a picture run never yields to the workers inside RUN; the LOAD step makes the land before each picture)
const LIB = `window.RUN = (done, max = 60) => { G.Taxi.hold = 0; const W = G.Walk, w = W.w, t0 = performance.now(); while (performance.now() - t0 < max * 1000) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); if (done()) break; } return 1; };
window.MARK = (x, z) => { const B = G.BigMap, w = G.Walk.w; if (!B.on) B.open(); const i = G.Navi.add(w, x, z); B.edit(i); return i; };
window.MAP = (x, z, zoom) => { const B = G.BigMap, p = G.Walk.p; if (!B.on) B.open(); B.follow = false; B.cx = (x + p.x) / 2; B.cz = (z + p.z) / 2; B.zt = zoom; B.setZ(zoom); B.moved = true; return 1; };
window.CALL = (x, z) => { MARK(x, z); document.querySelector('#bmap [data-bm=taxi]').click(); return 1; };
window.BOARD = () => { const T = G.Taxi, c = T.car, u = c.units[0], p = G.Walk.p, D = G.Drive, [a, b] = D.seatAB(u, 2), [x, z] = D.world(u, a, Math.sign(b) * (u.wid / 2 + 1.5)); p.x = x; p.z = z; p.y = c.y + 1; p.fly = false; RUN(() => true); const s0 = T.st, f = D.find(p); G.Walk.act('ride'); RUN(() => !D.tr, 5); return JSON.stringify({ s0, f: f ? [f.u === u, f.n] : 0, in: G.Walk.ride === u, st: T.st, hold: T.hold }); };
window.TP = z => { G.Walk.setZoom(z, true); return 1; };
window.KEEP = () => { document.querySelectorAll('.toast-keep').forEach(e => e.remove()); const t = document.querySelector('#toast'); if (t && !t.classList.contains('hidden')) { const c = t.cloneNode(true); c.id = ''; c.classList.add('toast-keep'); t.parentNode.appendChild(c); } return 1; };
window.TOWNAT = () => { const N = G.Town.net(), p = G.Walk.p; if (!N) return [p.x + 2400, p.z]; const dx = N.kx - p.x, dz = N.cz - p.z; return [Math.round(N.kx + dx * .8), Math.round(N.cz + dz * .8)]; };
window.AIM = (yaw, pitch, z) => { const p = G.Walk.p; TP(z); p.yaw = yaw; p.pitch = pitch; G.Walk.tpL = null; G.Taxi.hold = 1; return 1; }; 1`.replace(/\n/g, ' ');
const day = '(()=>{ G.Walk.dayT = 420; G.Fp.on = false; G.TAXI.land = 0; return 1 })()';
export default {
  start: [...game(TOWN, 20261139, true), LIB, day, 'wait:4000'],
  shots: [
    { name: 'taxi-eta', title: 'A mark on the big map: 🚕 in its picker says how long a taxi takes there (⏱ minutes:seconds, the wait and the ride) and the hour of the game clock on arrival (🕐)', steps: [
      '(()=>{ const [x, z] = TOWNAT(); window.TG = [x, z]; MAP(x, z, 9); MARK(x, z); return 1 })()', 'until:/⏱/.test(document.querySelector("#bmap [data-bm=taxi]").textContent)', 'wait:20000'] },
    { name: 'taxi-whole-way', title: 'The whole way is driven: the taxi takes the streets all the way to the mark, slower in bends and behind other cars, never through them', steps: [
      '(()=>{ document.querySelector("#bmap [data-bm=taxi]").click(); RUN(() => G.Taxi.st === 2, 120); TP(0); BOARD(); RUN(() => G.Taxi.car && G.Taxi.car.lg && G.Taxi.car.lg.s > 300, 120); const c = G.Taxi.car; return AIM(c.yaw + .7, -.42, 1) })()', LOAD, 'wait:20000'] },
    { name: 'taxi-arrival', title: 'Here we are: the taxi stops on the street at the kerb nearest to the mark (never in a yard), the doors open and you step out', steps: [
      '(()=>{ RUN(() => G.Taxi.st === 4, 180); KEEP(); RUN(() => !G.Walk.ride, 12); const c = G.Taxi.car, p = G.Walk.p; return AIM(c ? Math.atan2(c.x - p.x, c.z - p.z) + .5 : p.yaw, -.5, .9) })()', LOAD, 'wait:20000'] },
  ],
};

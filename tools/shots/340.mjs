// v340: a taxi that touches a wall with a corner backs straight away from it instead of standing there for good; a standing taxi never slides.
// Earlier, v338: the taxi never drives through a house: a wall on the way is passed round off the road (over open ground), or another way is taken
// (half as long again as what is left at first, then longer), and the ride is never given up on the way. Sidesteps keep to the lanes.
// Earlier, v313: the top line of a taxi ride says how long is left; v308: the taxi drives the whole way, brakes for cars, people and walls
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
    { name: 'taxi-clear', title: 'A wall put across the street ahead of the taxi: it gets past and drives on along the street, clear of the lamps and the kerb, with the time and distance left on the top line (before, a taxi that touched something with a corner could stand there for good)', steps: [
      '(()=>{ const [x, z] = TOWNAT(); CALL(x, z); RUN(() => G.Taxi.st === 2, 120); TP(0); BOARD(); RUN(() => G.Taxi.car && G.Taxi.car.lg && G.Taxi.car.lg.s > 150, 120); const c = G.Taxi.car, L = c.lg, w = G.Walk.w, a = G.Navi.at(L.l, L.s + 60), nx = Math.cos(a.yaw), nz = -Math.sin(a.yaw), id = w.bid(G.MAT.brick, "#a0442c"), y0 = Math.round(c.y); window.WALL = [a.x, a.z]; for (let k = -9; k <= 9; k += .5) for (let y = y0 - 1; y < y0 + 7; y++) w.set(Math.floor(a.x + nx * k), y, Math.floor(a.z + nz * k), id); RUN(() => L.dt > 0 || L.rr > 0 || c.lg !== L, 120); const s0 = c.lg.s; RUN(() => c.lg.s > s0 + 25, 60); const p = G.Walk.p; return AIM(Math.atan2(WALL[0] - c.x, WALL[1] - c.z), -.55, 2) })()', LOAD, 'wait:20000'] },
  ],
};

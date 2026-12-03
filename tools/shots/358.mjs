// v358: the taxi notices a street lamp post one cell thin and does not drive through it: its body test and its look ahead check points under .7 cells
// apart (3 lines along the car before, a thin post slipped between them). The guard itself came back in v353 (Pilot.life keeps c.wq now).
// Earlier, v340: a taxi that touches a wall with a corner backs straight away from it; v338: never through a house, round it or another way.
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
    { name: 'taxi-lamp', title: 'A street lamp (a modern one, the "cross") put on the street right in front of the taxi, a little off the middle: the taxi sees the post one cell thin and stops short of it, its nose clear of the post (before, the post passed through the car)', steps: [
      '(()=>{ const [x, z] = TOWNAT(); CALL(x, z); RUN(() => G.Taxi.st === 2, 120); TP(0); BOARD(); RUN(() => G.Taxi.car && G.Taxi.car.lg && G.Taxi.car.lg.s > 150 && G.Taxi.car.v > 10, 120); const c = G.Taxi.car, L = c.lg, w = G.Walk.w, a = G.Navi.at(L.l, L.s + 70), nx = Math.cos(a.yaw), nz = -Math.sin(a.yaw), X = Math.floor(a.x + nx * 1.5), Z = Math.floor(a.z + nz * 1.5), y0 = G.Ground.road(X + .5, Z + .5, c.y + 4), k = w.bid(G.MAT.metal, "#2b2d33"), lit = w.bid(G.MAT.glow, "#ffe9a0"), h = y0 + 22; for (let y = y0; y <= h; y++) w.set(X, y, Z, k); for (let d = -2; d <= 2; d++) w.set(X + d, h + 1, Z, k); for (const d of [-2, -1, 1, 2]) w.set(X + d, h, Z, lit); window.LAMP = [X + .5, Z + .5]; RUN(() => Math.hypot(c.x - LAMP[0], c.z - LAMP[1]) < 13 || G.Taxi.st !== 3, 60); return AIM(Math.atan2(LAMP[0] - c.x, LAMP[1] - c.z) + .5, -.35, 2) })()', LOAD, 'wait:20000'] },
  ],
};

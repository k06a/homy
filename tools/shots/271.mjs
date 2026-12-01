// v271: a taxi instead of the teleport (79_taxi.js): 🚕 in the picker of a mark, the car along the streets to the kerb, the back seat, the ride,
// the arrival; the ☰ menu with the time row and the time speed slider in the World tab
import { game, TOWN, LOAD } from './lib.mjs';
// RUN(done, max): the frames of the walk until done() (or max seconds of real time). MARK(x, z): a mark and its picker. CALL(x, z): 🚕 for it
// BOARD(): the player walks up to the back door of the waiting taxi and taps 🚕 Get in. TP(z): third person at distance z (0: own eyes)
// KEEP(): a copy of the message on the screen stays there for the picture (a software renderer takes longer to draw a frame than a message lasts)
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
    { name: 'taxi-picker', title: 'A tap on the big map sets a mark; its picker has 🚕 next to 🧭 the way: a taxi takes you there', steps: [
      '(()=>{ const [x, z] = TOWNAT(); window.TG = [x, z]; MAP(x, z, 9); MARK(x, z); return 1 })()', 'wait:30000'] },
    { name: 'taxi-waiting', title: 'The taxi came along the streets and waits at the kerb next to you; the line at the top says so (✕ cancels the call)', steps: [
      '(()=>{ document.querySelector("#bmap [data-bm=taxi]").click(); RUN(() => G.Taxi.st === 2, 120); KEEP(); const c = G.Taxi.car, p = G.Walk.p; return AIM(Math.atan2(c.x - p.x, c.z - p.z) + .45, -.62, 1) })()', LOAD, 'wait:20000'] },
    { name: 'taxi-back-seat', title: 'On the back seat, never at the wheel: the driver drives, and the view rides with the car', steps: [
      '(()=>{ document.querySelectorAll(".toast-keep").forEach(e => e.remove()); TP(0); const r = BOARD(); RUN(() => G.Taxi.car.v > 25, 20); RUN(() => false, 1.5); const c = G.Taxi.car; AIM(c.yaw + .18, -.1, 0); return r + " st" + G.Taxi.st })()', LOAD, 'wait:20000'] },
    { name: 'taxi-ride', title: 'The ride from outside: the taxi takes the streets of the town to the mark, the line at the top counts the way left', steps: [
      '(()=>{ RUN(() => false, 3); const c = G.Taxi.car; return AIM(c.yaw + .7, -.42, 1) })()', LOAD, 'wait:20000'] },
    { name: 'taxi-arrival', title: 'Here we are: the taxi stops at the kerb nearest to the mark, the doors open and you step out; then it drives off', steps: [
      '(()=>{ RUN(() => G.Taxi.st === 4, 120); KEEP(); RUN(() => !G.Walk.ride, 8); const c = G.Taxi.car, p = G.Walk.p; return AIM(c ? Math.atan2(c.x - p.x, c.z - p.z) + .5 : p.yaw, -.5, .9) })()', LOAD, 'wait:20000'] },
    { name: 'menu-world', title: '☰ → 🌍 World: the time of day (🌙 night / 🌞 morning) and the time speed slider from ×1 to ×60; no day and no map tiles on top any more', steps: [
      '(()=>{ document.querySelectorAll(".toast-keep").forEach(e => e.remove()); TP(0); const W = G.Walk; W.mtab = "w"; W.setTk(20); W.menu(1); return 1 })()', 'wait:8000'] },
  ],
};

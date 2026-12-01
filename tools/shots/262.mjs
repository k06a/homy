// v262: teleport. A mark on the big map, 🌀 in its picker, the swirl while the land is made, the landing on dry ground (79_tp.js)
import { game, TOWN, LOAD } from './lib.mjs';
// TRIP(x, z): a mark there, its picker, the 🌀 button, the frames of the walk until the player stands at the place (returns the landing)
// KEEP(): a copy of the message on the screen stays there for the picture (a software renderer takes longer to draw a frame than a message lasts)
// SEA(): a point with open water (not the ice of a snowy lake) for 160 cells along a ray from the house
// MAP(x, z, zoom): the big map centred between the player and (x, z). LOOK(x, z, pitch): the player turns to (x, z)
const LIB = `window.RUN = () => { const W = G.Walk, w = W.w, t0 = performance.now(); let n = 0; while (performance.now() - t0 < 60000) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); if (!G.Tp.st && ++n > 3) break; } return 1; };
window.MARK = (x, z) => { const B = G.BigMap, w = G.Walk.w; if (!B.on) B.open(); const i = G.Navi.add(w, x, z); B.edit(i); return i; };
window.TRIP = (x, z) => { MARK(x, z); document.querySelector('#bmap [data-bm=tp]').click(); RUN(); return [G.Walk.p.x, G.Walk.p.z]; };
window.MAP = (x, z, zoom) => { const B = G.BigMap, p = G.Walk.p; if (!B.on) B.open(); B.follow = false; B.cx = (x + p.x) / 2; B.cz = (z + p.z) / 2; B.zt = zoom; B.setZ(zoom); B.moved = true; return 1; };
window.LOOK = (x, z, pitch) => { const p = G.Walk.p; p.yaw = Math.atan2(x - p.x, z - p.z); p.pitch = pitch; return 1; };
window.KEEP = () => { document.querySelectorAll('.toast-keep').forEach(e => e.remove()); const t = document.querySelector('#toast'); if (t && !t.classList.contains('hidden')) { const c = t.cloneNode(true); c.id = ''; c.classList.add('toast-keep'); t.parentNode.appendChild(c); } return 1; };
window.TOWNAT = () => { const N = G.Town.net(); return N ? [Math.round(N.kx), Math.round(N.cz + N.a.rr + 60)] : [1600, 400]; };
window.SEA = () => { const p = G.Walk.p, T = G.Walk.w.T; for (const a of [0, 1.57, 3.14, 4.71, .78, 2.35, 3.93, 5.5]) { let run = 0; for (let r = 0; r < 30000; r += 4) { const x = Math.round(p.x + Math.cos(a) * r), z = Math.round(p.z + Math.sin(a) * r); const l = G.Tp.lvl(T, x, z); run = l[0] >= l[1] || l[2] || T.b === 1 ? 0 : run + 4; if (run >= 160) return [x, z]; } } return [p.x + 3000, p.z]; }; 1`.replace(/\n/g, ' ');
const day = '(()=>{ G.Walk.dayT = 420; G.Fp.on = false; return 1 })()';
export default {
  start: [...game(TOWN, 20261139, true), LIB, day, 'wait:4000'],
  shots: [
    { name: 'tp-picker', title: 'A tap on the big map sets a mark; its picker now has 🌀 next to 🧭 the way: one more tap and you are there', steps: [
      '(()=>{ const [x, z] = TOWNAT(); window.TG = [x, z]; MAP(x, z, 9); MARK(x, z); return 1 })()', 'wait:30000'] },
    { name: 'tp-swirl', title: 'On the way: the screen turns into a swirl while the land at the mark is made, so you never land in a half-built place', steps: [
      '(()=>{ G.BigMap.close(); G.Tp.ui(); G.Tp.el.classList.add("on"); return 1 })()', 'wait:3000'] },
    { name: 'tp-arrival', title: 'Arrived: in the middle of the town by its avenue, standing beside the roadway, never inside a wall, a tree or a car', steps: [
      '(()=>{ G.Tp.el.classList.remove("on"); const [x, z] = TG; TRIP(x, z); const p = G.Walk.p; LOOK(p.x + 40, p.z - 60, -.05); return 1 })()', LOAD, 'wait:15000'] },
    { name: 'tp-shore', title: 'A mark out on the water: the landing moves to the nearest shore, looking out to where the mark was, and a note says so', steps: [
      '(()=>{ const [x, z] = SEA(); window.SX = [x, z]; MARK(x, z); document.querySelector("#bmap [data-bm=tp]").click(); KEEP(); RUN(); LOOK(x, z, -.12); return 1 })()', LOAD, 'wait:15000'] },
    { name: 'tp-police', title: 'With the police after you the teleport does not work: no running away by magic', steps: [
      '(()=>{ const L = G.Law; L.st = 1; L.hold = 1; L.ui(); G.Tp.go(G.Walk.p.x + 900, G.Walk.p.z); return KEEP() })()', 'wait:3000'] },
  ],
};

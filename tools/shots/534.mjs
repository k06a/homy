// Build 527: a square is paved and furnished (37_urban.js Urban.stands, Urban.bypass; 73_navi.js): a taxi ride through the town of the
// report goes round the main square by the street about it, where its way used to run through a market stall. And a tow truck with a
// car on its wheel-lift sees what is behind it (78_drive.js worldFree): on the home street the rig backs up towards a wall across its
// lane and stops short of it.
// And the taxi called to the street of the report comes up to the person (73_navi.js Navi.lane, 79_taxi.js Taxi.stop): the way of a car
// used to end in a hook a lane wide there, and the taxi drove past and stood before a kerb.
import { game, byCode, TOWN } from './lib.mjs';
// the world of the report (an island town in the desert, the worlds of gw 89) and the ride in it: from a street east of the square to a
// mark far to the west, so the way passes the square
const CODE = '010314c84f8000431c1800101981400c010a000400000000000000009224830080';
const RIDE = `window.RUNF = (done, max) => { const W = G.Walk, w = W.w, t0 = performance.now(); let n = 0; while (performance.now() - t0 < max * 1000) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); n++; if (done()) break; } return n; };
window.GO = (x, z) => { const W = G.Walk, p = W.p, T = G.Town; G.Law.harm = () => false; W.night = false; if (!p.fly) W.act('fly'); p.x = x; p.z = z; p.y = 140; p.vy = 0;
  RUNF(() => T.loaded(x, z) && T.loaded(x - 150, z + 100) && T.loaded(x - 250, z + 60), 240); const g = G.Ground.road(x, z); p.y = (g == null ? G.Ground.at(x, z, 120) : g) + 1; W.act('fly'); RUNF(() => false, 1); return 1; };
window.CALL = (x, z) => { const B = G.BigMap, w = G.Walk.w; B.open(); const i = G.Navi.add(w, x, z); B.edit(i); document.querySelector('#bmap [data-bm=taxi]').click(); RUNF(() => G.Taxi.st === 2, 240); return G.Taxi.st; };
window.BOARD = () => { const T = G.Taxi, c = T.car, u = c.units[0], p = G.Walk.p, D = G.Drive, [a, b] = D.seatAB(u, 2), [x, z] = D.world(u, a, Math.sign(b) * (u.wid / 2 + 1.5));
  p.x = x; p.z = z; p.y = c.y + 1; p.fly = false; RUNF(() => true, 1); D.near = D.find(p); G.Walk.act('ride'); RUNF(() => !D.tr, 5); return T.st; };
window.TO = (x, z, r) => { const T = G.Taxi; RUNF(() => !T.car || T.st !== 3 || Math.hypot(T.car.x - x, T.car.z - z) < r, 300); const c = T.car; return c ? [T.st, c.x | 0, c.z | 0, +(c.v || 0).toFixed(1)].join(' ') : 'no taxi'; };
window.FACE = () => { const W = G.Walk, p = W.p, c = G.Taxi.car; if (!W.tp) W.act('tp'); W.setZoom(1, true); p.yaw = Math.atan2(c.x - p.x, c.z - p.z); p.pitch = -.3; RUNF(() => false, 1); p.yaw = Math.atan2(c.x - p.x, c.z - p.z); p.pitch = -.3; return [G.Taxi.st, Math.round(Math.hypot(c.x - p.x, c.z - p.z))].join(' '); };
window.LOOK = (yaw, pitch) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); W.setZoom(1, true); p.yaw = yaw; p.pitch = pitch; return 1; };
{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); } 1`.replace(/\n/g, ' ');
// rig(sec): a tow truck of the street with a car on its lift, a wall 7 cells behind the tail of the car; its driver backs up for sec
// seconds as one that is stuck does (Pilot.safe on the one physics); the camera beside it. Returns what happened to the wall.
const RIG = `window.rig = (sec) => { const T = G.Town, W = G.Walk, w = W.w, D = G.Drive, H = G.Hitch, R = G.dbg.ROAD, p = W.p, z = R.ln[1], x0 = Math.round(w.meta.spawn.x) + 60;
  G.Law.harm = () => false; T.update = () => {}; T.cars.splice(0); H.reset(); W.night = false; G.Fp.on = false; G.Crash.sync = 1; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly');
  const g = G.Ground.at(x0, z, w.meta.spawn.y + 2), a = T.build('car_tow', x0, z, Math.PI / 2, { solo: 1, seed: 7 }); a.y = g; a.mode = 'drill'; a.v = 0; a.kt = null; T.place(a, 0); a.y = g; T.cars.push(a);
  const b = T.build('car', x0 - 60, z, Math.PI / 2, { solo: 1, seed: 4950 }); b.y = g; b.mode = 'park'; b.v = 0; b.empty = true; T.place(b, 0); T.cars.push(b); H.join(a, b, 'lift', false, 1); T.place(a, 0);
  const tail = () => Math.min(...a.units.map(u => u.x - u.len / 2)), xf = Math.floor(tail() - 7), stone = w.bid(G.MAT.stone, '#8d8a84'), cells = [];
  for (let q = Math.floor(z - 9); q <= z + 9; q++) for (let y = g; y < g + 5; y++) { w.set(xf, y, q, stone); cells.push([xf, y, q]); }
  let braked = 0; for (let f = 0; f < 60 * sec; f++) { const [thr, st] = G.Pilot.safe(a, -.8, 0); if (thr > -.8) braked++; D.phys(a, thr, st, 1 / 60); a.jy = 0; T.place(a, 1 / 60); }
  const xm = (a.x + xf) / 2; Object.assign(p, { x: xm - 6, z: z - 30, y: g + 17, vy: 0, yaw: .2, pitch: -.5 }); for (let i = 0; i < 20; i++) { W.update(1 / 60); p.pitch = -.5; }
  return a.units.length + ' units, ' + (tail() - xf - 1).toFixed(1) + ' cells short, braked ' + braked + ' frames, broke ' + cells.filter(q => !w.solid(q[0], q[1], q[2])).length; };
{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); } 1`.replace(/\n/g, ' ');
export default {
  scenes: [
    { id: 'square', start: [...byCode(CODE), RIDE, '(()=>{ G.Quality.lock = 7; return 1 })()', 'GO(-3533, 786)', 'CALL(-11000, 2586)', 'BOARD()'], shots: [
      { name: 'square-round', note: 1, title: 'The taxi and the square: the ride goes round the main square by the street about it, past the market stalls its way used to run through', steps: ['TO(-3716, 858, 9)', 'LOOK(Math.PI, -.5)', 'wait:20000'] },
    ] },
    { id: 'came', start: [...byCode(CODE), RIDE, '(()=>{ G.Quality.lock = 7; return 1 })()', 'GO(-3533, 786)', 'CALL(-11000, 2586)'], shots: [
      { name: 'taxi-came', note: 4, title: 'The taxi called to the street of the report waits by the person: it used to drive past, round a hook at the end of its way, and stand before a kerb', steps: ['FACE()', 'wait:20000'] },
    ] },
    { id: 'tow', start: [...game({ ...TOWN, site: ['town'] }, 20261139), RIG, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'], shots: [
      { name: 'tow-wall', note: 3, title: 'A tow truck with a car on its lift backs up towards a wall across the lane: its driver feels the car behind and stops short of the wall', steps: ['rig(8)', 'wait:12000'] },
    ] },
  ],
};

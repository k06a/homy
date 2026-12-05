// one person per place: the bus has a seat at each window and standing places in the aisle, nobody sticks out of its walls;
// on a bench of a settlement two people sit side by side and the rest stand in front of it
import { game, TOWN } from './lib.mjs';
// bus(seed, n): a bus on the home street with n more passengers than its seed gives. look(...): fly there.
// ride(n, yaw, pitch): the player takes seat n (for checks by hand). bench(n): n townspeople who all planned to sit on the same place of one bench.
const LIB = `window.bus = (seed, fill) => { const W = G.Walk, sp = W.w.meta.spawn; W.night = false;
  const c = G.Town.build('car_bus', sp.x + .5, -20.5, Math.PI / 2, { solo: 1, seed }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = Math.floor(sp.y); c.mode = 'park'; c.v = 0; G.Town.place(c, 0); window.HC = c;
  for (let n = 0; n < (fill || 0); n++) { let j = c.veh.seats.findIndex((s, i) => i > 0 && !c.occ[i]); if (j > 0) { G.Town.sit(c, j, 'a', 1, 0); continue; } j = (c.veh.stand || []).findIndex((s, i) => !c.sto[i]); if (j >= 0) G.Town.sit(c, ~j, 'a', 0, 0); else break; } return JSON.stringify({ seated: c.occ.filter(Boolean).length, standing: c.sto.filter(Boolean).length }); };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (!p.fly) W.act('fly'); Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); W.refreshActs(); return 1; };
window.ride = (n, yaw, pitch) => { const p = G.Walk.p; G.Drive.enter({ u: HC, n, now: 1 }); G.Drive.end(); p.yaw = yaw; p.pitch = pitch; return JSON.stringify({ seated: HC.occ.filter(Boolean).length, standing: HC.sto.filter(Boolean).length, out: (HC.out || []).length }); };
window.bench = n => { const F = G.Folk, W = G.Walk, w = W.w, s = w.T.link.s, P = G.Settle.plan(w, s), pop = F.pop(P, s), D = F.dayN();
  let q = null, bd = 1e9; P.seats.forEach((t, j) => { if (j & 1) return; const d = Math.hypot(t.x - s.x, t.z - s.z), lone = P.seats.every(u => u === t || u === P.seats[j + 1] || Math.hypot(u.x - t.x, u.z - t.z) > 16); if (lone && d > 12 && d < bd) { bd = d; q = t; } });
  F.reset(); F.s = s; F.P = P; F.pp = W.p; const list = [], at = [];
  for (let i = 0; i < n; i++) { const ag = pop[i * 4 + 2], c = F.body(ag, q.x, q.z, D), st = { x: q.x, z: q.z, yaw: q.yaw, pose: 2, go: 0, move: 0, v: { p: { seat: q }, tx: '' } };
    F.act.set(ag.i, c); F.claim(P, c, st); F.place(c, st, s.y, -1); list.push(c); at.push([+c.x.toFixed(1), +c.z.toFixed(1), c.inst.legs]); }
  F.list = list; F.update = () => {}; window.BQ = q; window.BY = s.y; return JSON.stringify(at); }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, Q, 'wait:6000'],
  shots: [
    { name: 'bus-side', title: 'A full bus from the side: every passenger at a window of their own, the rest stand in the aisle, nothing sticks out of the walls', steps: ['bus(7, 20)', 'look(HC.x + 2, HC.y + 7.5, HC.z + 25, Math.PI, -.1)', 'wait:20000'] },
    { name: 'bus-front', title: 'Through the windscreen: the driver, a seat at each window and people standing between them', steps: ['look(HC.x + 29, HC.y + 7, HC.z + 1.2, -Math.PI / 2 - .04, -.1)', 'wait:15000'] },
    { name: 'bus-rear-corner', title: 'The rear corner from outside: heads stay inside the windows', steps: ['look(HC.x - 27, HC.y + 9, HC.z + 9, Math.PI * .72, -.28)', 'wait:15000'] },
    { name: 'bench', title: 'Five people wanted the same place on a bench: two sit side by side, three stand in front of it (seen from above, the bench is under the two who sit)', steps: [
      `(()=>{ const p = G.Walk.p, s = G.Walk.w.T.link.s; look(s.x, s.y + 30, s.z, 0, -1); return 1 })()`, 'wait:40000', 'bench(5)',
      `(()=>{ const q = BQ, f = [Math.sin(q.yaw), Math.cos(q.yaw)], x = q.x + f[0] * 9 + 1.5 * Math.abs(f[1]), z = q.z + f[1] * 9 + 1.5 * Math.abs(f[0]); return look(x, BY + 13, z, q.yaw + Math.PI, -1.05) })()`, 'wait:30000'] },
  ],
};

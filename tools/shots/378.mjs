// build 378: lake ice gives way under heavy vehicles (79_ice.js). A snowy world by a lake (seed 20261129): a sedan on the ice with the
// hint of how much it holds, a monster truck cracking it, the plate dropping, the truck sinking nose first, the driver thrown out to
// swim, and the hole frozen over with young dark ice later.
import { game, view } from './lib.mjs';
// deep(): a spot of lake ice at least 7 cells over deep water, with ice all around; car(kind): the player at the wheel there.
// go(n): n steps of the walk with nothing pressed (the page's own frames are stopped while FRZ is set, so a picture keeps its moment).
const LIB = `window.deep = () => { const W = G.Walk, w = W.w, s = w.meta.spawn; let best = null, bd = 0;
  for (let r = 20; r < 500 && bd < 14; r += 8) for (let a = 0; a < 48 && bd < 14; a++) { const x = Math.round(s.x + Math.cos(a / 48 * 6.283) * r), z = Math.round(s.z + Math.sin(a / 48 * 6.283) * r);
    let y = 90; for (; y > 30 && !w.get(x, y, z); y--); if (w.get(x, y, z) !== G.Ice.B.ice) continue; let d = 0; for (let k = y - 1; k > y - 40 && w.transp[w.get(x, k, z)] === 2; k--) d++;
    if (d < 7) continue; let ok = true; for (let dz = -20; dz <= 20 && ok; dz += 2) for (let dx = -20; dx <= 20 && ok; dx += 2) ok = w.get(x + dx, y, z + dz) === G.Ice.B.ice && !w.get(x + dx, y + 1, z + dz);
    if (ok && d > bd) { bd = d; best = [x + .5, y, z + .5, d]; } }
  window.ICEAT = best; return JSON.stringify(best); };
window.U = G.Walk._u || (G.Walk._u = G.Walk.update); G.Walk.update = function (dt) { if (!window.FRZ) return U.call(G.Walk, dt); };
window.go = n => { const W = G.Walk; W.joy = [0, 0]; for (let i = 0; i < n; i++) U.call(W, 1 / 60); return [HC.y.toFixed(1), HC.ice ? HC.ice.D.toFixed(2) : '-', !!W.ride].join(' '); };
window.car = (kind, x, z, yaw) => { const W = G.Walk, p = W.p; window.FRZ = 0; if (p.fly) W.act('fly'); W.night = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); }
  if (window.HC) { const i = G.Town.cars.indexOf(HC); if (i >= 0) G.Town.cars.splice(i, 1); }
  const c = G.Town.build(kind, x, z, yaw, { solo: 1, seed: 7 }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.y = ICEAT[1] + 1; c.mode = 'park'; c.v = 0; G.Town.place(c, 0);
  Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = yaw; return G.Vcls.get(c).cls; };
window.cam = (yaw, pitch) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = yaw; p.pitch = pitch; return 1; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
const FRZ = `(()=>{ window.FRZ = 1; return 1 })()`;
// the frozen sea: the nearest ice of the sea to the spawn, seen from above the shore
const ICESEA = `G => { const w = G.Walk.w, s = w.meta.spawn; for (let r = 8; r < 400; r += 4) for (let a = 0; a < 64; a++) { const x = Math.round(s.x + Math.cos(a / 64 * 6.283) * r), z = Math.round(s.z + Math.sin(a / 64 * 6.283) * r); let y = 120; for (; y > 1 && !w.get(x, y, z); y--); if (w.get(x, y, z) === G.Ice.B.ice && w.T.at(x + 30, z + 30) < w.T.wl) return [x - 14, z - 14, y + 26, .785, -.62]; } return [s.x, s.z, 90, 0, -.5]; }`;
export default { scenes: [{ id: 'lake',
  start: [...game({ site: ['lake'], biome: 'snow' }, 20261129, true), LIB, Q, 'deep()', 'wait:8000'],
  shots: [
    { name: 'ice-hint', note: 1, title: 'A sedan drives out onto a frozen lake early in the winter: the ice is about 24 cm and holds about 5 t, the car (1.45 t) is safe', steps: ['car("car", ICEAT[0], ICEAT[2], 0)', 'cam(2.5, -.42)', 'go(12)', FRZ, 'wait:12000'] },
    { name: 'ice-cracks', note: 3, title: 'A five-tonne monster truck at the same spot: radial cracks run out from under it, then the ring crack, the ice rings and creaks', steps: ['car("car_monster", ICEAT[0], ICEAT[2], 0)', 'cam(2.5, -.48)', `(()=>{ for (let i = 0; i < 2000 && (!HC.ice || HC.ice.D < .9); i++) go(1); G.Ice.hold = 1; return go(0) })()`, FRZ, 'wait:12000'] },
    { name: 'ice-break', note: 3, title: 'The plate inside the ring drops: a splash, shards of ice, floes of cracked ice around open water', steps: [`(()=>{ G.Ice.hold = 0; for (let i = 0; i < 2000 && HC.ice; i++) go(1); return go(5) })()`, FRZ, 'wait:12000'] },
    { name: 'ice-sinking', note: 3, title: 'The truck goes down nose first (the engine is the heavy end) and bubbles come up', steps: ['go(45)', FRZ, 'wait:12000'] },
    { name: 'ice-swim', note: 4, title: 'When the water reaches the seats the driver is thrown out to swim; nobody can get into a sunken vehicle (no "Drive" button)', steps: [`(()=>{ for (let i = 0; i < 2000 && G.Walk.ride; i++) go(1); const W = G.Walk; W.keys.Space = true; for (let i = 0; i < 90; i++) U.call(W, 1 / 60); W.keys.Space = false; return go(10) })()`, 'cam(2.2, -.55)', 'go(2)', FRZ, 'wait:12000'] },
    { name: 'ice-refrozen', note: 5, title: 'Five game hours of frost later the hole is closed by young dark ice, thin and weak at first; the truck stays on the bottom', steps: [`(()=>{ window.FRZ = 0; const L = G.Life; for (let h = 0; h < 5; h += .25) { L.T += .25; G.Ice.t = 0; G.Ice.tick(1, G.Walk.p); } return G.Ice.holes.size })()`, `look(ICEAT[0] - 26, ICEAT[1] + 34, ICEAT[2] - 26, .785, -.85)`, 'go(2)', FRZ, 'wait:15000'] },
  ],
}, { id: 'sea',
  start: [...game({ site: ['sea'], biome: 'snow' }, 42, true), Q, 'wait:8000'],
  shots: [
    { name: 'ice-sea', note: 6, title: 'A frozen sea in a snowy world: flat ice to the horizon, no waves and no foam on it (before, the sheet of sea waves was drawn over the ice)', steps: [...view(ICESEA, 0, 20000)] },
  ],
}] };

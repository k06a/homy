// neon signs (19_neon.js): the lit signs of a town after sunset, the same street by day, a close look at one sign
import { game, TOWN, LOAD } from './lib.mjs';
// night(h): the clock at hour h, the sky settled at once; signs(): the lit signs of the settlement around the home that has the most of them
// (ST, its plan SP); look(i, d): stand d cells from the i-th sign (the busiest spots first) and face it; clock(t): the world's
// clock for the programs of the signs
const LIB = `window.night = h => { const W = G.Walk; W.dayT = h < 21 && h >= 7 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360; G.Life.h = h; G.Sky.t = null; G.Sky.tick(0, W.dayT); return G.Render.day.toFixed(2); };
window.signs = () => { const W = G.Walk, L = W.w, p = W.p, T = []; for (let gz = -5; gz <= 5; gz++) for (let gx = -5; gx <= 5; gx++) { const q = G.Settle.cell(L.T, gx, gz).s; if (q) T.push(q); } T.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
  let best = null; for (const s of T) { const P = G.Settle.plan(L, s), out = [];
    for (const sh of P.shops) { const inn = sh.inn || (sh.inn = G.Venue.inner(P, sh)), q = inn.x.find(b => b[7] && b[7].k === 5); if (!q) continue; const e = L.pal[q[7].fg]; if (e[0] !== G.MAT.neon) continue;
      out.push({ kind: sh.kind, q, x: (q[0] + q[3]) / 2 + .5, z: (q[2] + q[5]) / 2 + .5, y: s.y + (q[1] + q[4]) / 2, ax: q[0] === q[3] ? 0 : 1, code: +e[1].split('~')[1], hex: e[1] }); }
    if (!best || out.length > best.out.length) best = { s, P, out }; }
  const out = best.out; window.ST = best.s; window.SP = best.P; for (const a of out) a.near = out.filter(b => Math.hypot(a.x - b.x, a.z - b.z) < 60).length; out.sort((a, b) => b.near - a.near); return window.SG = out; };
window.look = (i, d, side, up) => { const W = G.Walk, p = W.p, a = (window.SG || signs())[i]; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); const dx = a.ax ? 0 : (side || 1), dz = a.ax ? (side || 1) : 0, eh = W.cam.eye[1] - p.y || 8;
  Object.assign(p, { x: a.x + dx * d, z: a.z + dz * d, y: a.y - eh + (up || 0), vy: 0, yaw: Math.atan2(-dx, -dz), pitch: -Math.atan2(up || 0, d) }); return a.kind + ' ' + a.hex + ' near ' + a.near + ' in ' + (ST.cu || ST.style); };
window.clock = t => { G.Wind.t = t; G.Wind.tick = () => {}; return t; }; 1`.replace(/\n/g, ' ');
export default { scenes: [{ id: 'neon', w: 1180, h: 820, start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, '(()=>{ G.Quality.lock = 7; G.Fp.on = false; return signs().length })()', 'wait:4000'], shots: [
  { name: 'neon-street-night', note: 1, title: 'A street after sunset: the lit signs of its venues in neon tubes', steps: ['night(23)', 'look(0, 24, 1, 3)', LOAD, 'wait:15000'] },
  { name: 'neon-street-day', note: 1, title: 'The same street by day: the tubes are dull glass', steps: ['night(13)', 'wait:8000'] },
  { name: 'neon-sign-close', note: 3, title: 'One sign close up: the pictogram of its trade in tubes', steps: ['night(23)', 'look(0, 11, 1, 0)', LOAD, 'wait:12000'] },
  { name: 'neon-other-side', note: 2, title: 'Another lit corner of the town', steps: ['look(Math.min(SG.length - 1, 5), 20, 1, 2)', LOAD, 'wait:15000'] },
] }] };

// Build 610: balconies by one law for every house (src/game/36_detail.js Detail.balcony, BALC_GH, BALC_GW): a large real one with its
// door, guard and seat on a house of a lot, on a villa and on a building of a town; the small ones of a facade
import { game, TOWN, LOAD } from './lib.mjs';
const run = secs => `(()=>{ const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z,yw=p.yaw,pt=p.pitch; for(let i=0;i<30*${secs};i++){ W.update(1/30); p.x=x;p.y=y;p.z=z;p.vy=0;p.yaw=yw;p.pitch=pt; } return 1 })()`;
// the camera before large balcony number `n` of the home (the widest first): out cells off its rail, side cells along it, up cells over its deck
const lot = (n, out, side, up) => `(()=>{ const W = G.Walk, w = W.w, m = w.lot.meta, B = m.balc || { large: [], small: 0 }, L = B.large.slice().sort((a, b) => (b.x1 - b.x0 + b.z1 - b.z0) - (a.x1 - a.x0 + a.z1 - a.z0)), q = L[Math.min(${n}, L.length - 1)], p = W.p;
  W.night = false; W.dayT = 400; p.fly = true; if (!q) return 'no large balcony, small ' + B.small;
  const cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, d = q.door[0], onX = d[1] < q.z0 || d[1] > q.z1, nx = onX ? 0 : Math.sign(cx - d[0]), nz = onX ? Math.sign(cz - d[1]) : 0, x = m.ox + cx + .5, z = m.oz + cz + .5, y = w.ly + q.y - 10;
  p.x = x + nx * ${out} - nz * ${side}; p.z = z + nz * ${out} + nx * ${side}; p.y = y + ${up}; p.vy = 0; p.yaw = Math.atan2(x - p.x, z - p.z); p.pitch = Math.atan2(y + 3 - p.y, Math.hypot(p.x - x, p.z - z));
  return 'large ' + B.large.length + ' small ' + B.small + ' at ' + [p.x, p.y, p.z].map(Math.round); })()`.replace(/\n/g, ' ');
// the camera before the front of the home: its small balconies
const front = (out, side, up) => `(()=>{ const W = G.Walk, w = W.w, m = w.lot.meta, P = m.plan, B = m.balc || { large: [], small: 0 }, p = W.p; W.night = false; W.dayT = 400; p.fly = true;
  const x = m.ox + P.W / 2, z = m.oz; p.x = x + ${side}; p.z = z - ${out}; p.y = w.ly + ${up}; p.vy = 0; p.yaw = Math.atan2(x - p.x, z - p.z); p.pitch = Math.atan2(w.ly + 22 - p.y, Math.hypot(p.x - x, p.z - z)); return 'large ' + B.large.length + ' small ' + B.small; })()`.replace(/\n/g, ' ');
// the building of the nearest towns with the widest large balcony low enough to see from the street; the camera before it
const town = (out, side, up) => `(()=>{ const W = G.Walk, w = W.w, p = W.p, T = []; for (let gz = -6; gz <= 6; gz++) for (let gx = -6; gx <= 6; gx++) { const q = G.Settle.cell(w.T, gx, gz).s; if (q && q.kind >= 1) T.push(q); }
  T.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)); let best = null, n = 0, sm = 0;
  for (const s of T.slice(0, 3)) { const P = G.Settle.plan(w, s); for (const b of P.bld) { G.Detail.plan(P, s, b); const f = b.bal; if (!f) continue; sm += f.small; for (const q of f.large) { n++; const k = (q.x1 - q.x0 + q.z1 - q.z0) - (q.y > 40 ? 99 : 0); if (!best || k > best.k) best = { k, q, s }; } } if (best) break; }
  W.night = false; W.dayT = 400; p.fly = true; if (!best) return 'no large balcony in the towns near, small ' + sm;
  const q = best.q, s = best.s, cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, nx = q.sd === 1 ? 1 : q.sd === 3 ? -1 : 0, nz = q.sd === 0 ? -1 : q.sd === 2 ? 1 : 0, x = cx + .5, z = cz + .5, y = s.y + q.y;
  p.x = x + nx * ${out} - nz * ${side}; p.z = z + nz * ${out} + nx * ${side}; p.y = y + ${up}; p.vy = 0; p.yaw = Math.atan2(x - p.x, z - p.z); p.pitch = Math.atan2(y + 3 - p.y, Math.hypot(p.x - x, p.z - z));
  return s.name + ' (' + s.style + '): large ' + n + ' small ' + sm + ' at ' + [p.x, p.y, p.z].map(Math.round); })()`.replace(/\n/g, ' ');
const scene = (id, P, seed, shots) => ({ id, start: [...game({ ...TOWN, site: ['river'], town: 0, garage: 0, trees: 0, flowers: 0, ...P }, seed, true), '(()=>{ G.Fp.on = false; G.Walk.night = false; G.Walk.dayT = 400; G.Wx.mode = 1; G.Wx.hold = 0; G.Wx.dirty = true; return 1 })()', LOAD], shots });
const shot = (name, note, title, step) => ({ name, note, title, steps: [step, run(2), LOAD, 'wait:15000', LOAD, 'wait:8000'] });
export default { scenes: [
  scene('chalet', { type: 'chalet', floors: 2 }, 20261204, [
    shot('balcony-large', 1, 'A large balcony of a chalet: a deck at the level of the floor, a guard 1.2 m high, a door to step out through', lot(0, 26, 12, 8)),
    shot('balcony-seat', 1, 'The same balcony from its end: the chair, the box of flowers and the door of the house', lot(0, 12, 20, 13)),
  ]),
  scene('villa', { type: 'villa', floors: 2 }, 20261207, [
    shot('balcony-villa', 1, 'A large balcony of a villa, with a glass guard', lot(0, 26, 12, 8)),
  ]),
  scene('mansard', { type: 'french', floors: 3 }, 20261205, [
    shot('balcony-small', 2, 'Small balconies of a mansard house: a shelf and a rail before each French window, no door', front(44, 20, 14)),
  ]),
  { id: 'town', start: [...game({ ...TOWN, site: ['town'], town: 2 }, 123456, true), '(()=>{ G.Fp.on = false; G.Walk.night = false; G.Walk.dayT = 400; G.Wx.mode = 1; G.Wx.hold = 0; G.Wx.dirty = true; return 1 })()', LOAD], shots: [
    shot('balcony-town', 1, 'A large balcony of a town house: the people of the flat step out through its door', town(30, 14, 8)),
  ] },
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };

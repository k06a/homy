// Build 589: the builders mend with their hands (79_fix.js): armfuls of blocks carried on foot, a stepladder as tall as the work,
// the wall growing from what stands
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garden: 1, trees: 2, site: ['town'], biome: 'meadow', town: 1, roof: 'any', style: 'any' };
// a blast on the wall of a neighbour's house (the wall is found as tools/fixhand.test.mjs finds it); window.RUN runs the world
const setup = `(()=>{ const W=G.Walk, w=W.w, F=G.Fix, T=w.T; G.Law.harm=()=>false; G.FIX.wait=3; G.Wx.hold=0; G.Wx.setMode(1); W.night=false; G.Fp.on=false;
  window.RUN = s => { for (let i = 0; i < s * 30; i++) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); } return 1; };
  window.crew = () => { const out = []; for (const a of G.Lock.A.values()) if (a.k === 'fix' && !a.gone && a.v && a.v.crew) for (const o of a.v.crew) out.push(o); return out; };
  const gen = (x, y, z) => w.baseAt(x, y, z), gtop = (x, z) => { let y = 300; while (y > 0 && !gen(x, y, z)) y--; return y; };
  let at = null;
  for (let x = -60; x > -400 && !at; x--) for (let z = 6; z < 60; z++) { if (!F.lot(T, x, z)) continue; const y = gtop(x, z); if (F.roof(x, z) >= 0 && y > 20 && w.get(x, y, z) && !F.plant(w.get(x, y, z)) && !F.wild(w.get(x, y, z))) { let h = 0, y0 = y; while (y0 > 0 && gen(x, y0, z) && !F.wild(gen(x, y0, z))) { y0--; h++; } if (h >= 30) { at = [x, y0 + 1, z]; break; } } }
  if (!at) return 0; window._at = at;
  Object.assign(W.p, { x: at[0] + 14, y: at[1] + 30, z: at[2] - 30, fly: true }); RUN(1);
  G.Boom.blast({ x: at[0] + .5, y: at[1] + 12, z: at[2] + .5, n: 4, own: true }); G.Crash.settle(); RUN(.5); return 1 })()`;
// the world runs until a builder fits `pick`; then the camera stands by him (dx, dy, dz off him), looking at him
const till = (pick, dx, dy, dz) => `until:(()=>{ RUN(2); const o = crew().find(o => ${pick}); if (!o) return 0; const p = G.Walk.p; Object.assign(p, { x: o.x + ${dx}, y: o.y + ${dy}, z: o.z + ${dz}, fly: true, vy: 0 }); p.yaw = Math.atan2(o.x - p.x, o.z - p.z); p.pitch = -.14; G.Walk.update(0); return 1 })()`;
const wall = `(()=>{ const a = window._at, p = G.Walk.p; Object.assign(p, { x: a[0] + 22, y: a[1] + 16, z: a[2] - 34, fly: true, vy: 0 }); p.yaw = Math.atan2(a[0] - p.x, a[2] + 4 - p.z); p.pitch = -.08; G.Walk.update(0); return 1 })()`;
export default { scenes: [
  { id: 'hands', start: [...game(P, 20261129, true), setup], shots: [
    { name: 'armful', note: 1, title: 'A builder carries an armful of blocks from the heap to the wall', steps: [till('o.hn > 2 && !o.lad && !o.cl', 7, 3, -9), LOAD] },
    { name: 'ladder', note: 2, title: 'High blocks are set from a stepladder as tall as the work needs', steps: [till('o.lad && o.y - o.lad.f >= 8', 14, 5, -18), LOAD] },
    { name: 'grows', note: 3, title: 'The wall grows from what stands: no block hangs in the air', steps: ['RUN(40)', wall, LOAD] },
  ] },
].map(c => ({ w: 1180, h: 820, dpr: 2, ...c })) };

// v462: pens with a shepherd and a herding dog (79_pen.js), wild herds (72_herd.js) and fish schools (72_aqua.js), all on the flock rules
// of 72_flock.js. A sheepfold through a day: the flock on its pasture at noon, the dog bringing it in at dusk, the gate shut behind the last
// one; the other pens; feeding over the fence; a wild herd grazing and bolting from the player; antelope and zebras on the savanna; schools.
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, site: [], biome: 'meadow', trees: 1, flowers: 1, garden: 1, fence: 1, furnish: 1, town: 0, life: ['pet', 'wild', 'people'] };
// the helpers every scene uses: the eye at (x, y, z) looking at (tx, ty, tz); the clock at hour h of world day D; n world steps
const HELP = `(()=>{ const W = G.Walk; window.eyeAt = (x, y, z, tx, ty, tz) => { const p = W.p; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; W.eyeY = y; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = Math.atan2(ty - y, Math.hypot(tx - x, tz - z)); return 1; };
  window.hourAt = (D, h) => { const L = G.Life; L.T = D * 24 + h; L.h = h; W.dayT = h >= 7 && h < 21 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360; G.Sky.t = null; return 1; };
  window.run = (n, f) => { for (let i = 0; i < n; i++) { W.update(1 / 30); if (f) f(); } return 1; };
  window.hold = n => { const p = W.p, x = p.x, y = p.y, z = p.z, yw = p.yaw, pt = p.pitch; return run(n, () => { p.x = x; p.y = y; p.z = z; p.vy = 0; p.yaw = yw; p.pitch = pt; }); };
  window.near = (a, s) => a.sort((u, v) => Math.hypot((u.x0 + u.x1) / 2 - s.x, (u.z0 + u.z1) / 2 - s.z) - Math.hypot((v.x0 + v.x1) / 2 - s.x, (v.z0 + v.z1) / 2 - s.z));
  G.Quality.lock = 5; G.Wx.hold = 0; G.Wx.setMode(1); return 1; })()`.replace(/\n/g, ' ');
// the nearest pen of a kind (a fold with its pasture), the eye above, between the pen and its pasture, looking across both
const pen = (kind, D, h, R = 5000) => `(()=>{ const W = G.Walk, w = W.w, s = w.meta.spawn; hourAt(${D}, ${h});
  const a = near(w.T.pens(s.x - ${R}, s.z - ${R}, s.x + ${R}, s.z + ${R}, []).filter(q => q.kind === '${kind}' && (q.kind !== 'fold' || q.px != null)), s); if (!a.length) return 'no ${kind}'; { const g = a.filter(q => q.b === 0 || q.b === 4); if (g.length) a.splice(0, a.length, ...g); }
  const q = window.PQ = a[0], cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, mx = q.px != null ? (cx + q.px) / 2 : cx, mz = q.pz != null ? (cz + q.pz) / 2 : cz, L = q.px != null ? 95 : 42;
  const ax = q.nz, az = -q.nx; const ex = mx + ax * L - q.nx * 10, ez = mz + az * L - q.nz * 10; let ey = q.y + L * (q.px != null ? .75 : 1.25); for (let i = 0; i <= 8; i++) ey = Math.max(ey, w.T.at(ex + (mx - ex) * i / 8, ez + (mz - ez) * i / 8) + 14 + (8 - i) * 2); eyeAt(ex, ey, ez, mx, q.y, mz); return '${kind} ' + q.sp + ' x' + q.n + ' at ' + [cx, cz].map(Math.round); })()`.replace(/\n/g, ' ');
// the pen comes to life once its land is built: a few seconds of the world with the eye held
const wake = `(()=>{ hold(45); const st = [...G.Pen.live.values()].find(t => t.q.key === PQ.key); window.ST = st; if (!st) { const Pn = G.Pen, e = G.Walk.p, cx = (PQ.x0 + PQ.x1) / 2, cz = (PQ.z0 + PQ.z1) / 2; return 'not awake: on ' + Pn.on() + ', loaded ' + G.Fauna.loaded(cx, cz) + ', eye ' + Math.round(Math.hypot(cx - e.x, cz - e.z)) + ', live ' + Pn.live.size + ', lib ' + G.Lib.done + ' ' + G.Lib.loaded + '/' + G.Lib.total + ', item ' + !!G.Lib.byId[PQ.sp]; } return st.m.length + ' animals, keeper ' + !!st.man + ', dog ' + !!st.dog + ', ' + st.ph; })()`;
// the world runs until the flock is in and the gate is shut (or 4 minutes), the eye held
const penned = `(()=>{ const st = ST; if (!st) return 'no pen'; let t = 0; for (; t < 240; t++) { hold(30); if (st.m.every(c => G.Flock.inPen(st.P, c.sx, c.sz)) && !st.gw && !st.ga) break; } return 'penned after ' + t + ' s'; })()`;
// the eye behind the dog at work, looking past it at the flock
const dogCam = `(()=>{ const st = ST, d = st && st.dog; if (!d) return 'no dog'; const m = G.Flock.mid(st.m, {}), dx = m.x - d.x, dz = m.z - d.z, l = Math.hypot(dx, dz) || 1;
  eyeAt(d.x - dx / l * 16 + dz / l * 8, d.y + 14, d.z - dz / l * 16 - dx / l * 8, (d.x + m.x) / 2, d.y + 2, (d.z + m.z) / 2); return 'dog ' + d.mode + ', ' + Math.round(l) + ' cells from the flock'; })()`.replace(/\n/g, ' ');
// the player on foot at the fence of the pen (the side away from the gate), facing in; the green button offers food
const atFence = `(()=>{ const st = ST, P = st.P, W = G.Walk, p = W.p, o = G.Pen.at(P, P.hw + 3, -P.hd * .3); p.fly = false; p.x = o.x; p.z = o.z; p.y = st.q.y + 1; p.vy = 0; W.eyeY = null; p.yaw = Math.atan2(P.cx - o.x, P.cz - o.z); p.pitch = -.18; run(20); return G.Pen.lab; })()`;
const feed = `(()=>{ const W = G.Walk, p = W.p; G.Pen.feed(); const x = p.x, z = p.z; run(450, () => { p.x = x; p.z = z; }); return G.Pen.lab; })()`;
// a wild herd of a species: the nearest cell that has one, the eye off its grounds; the herd wakes around them
const herd = (sp, D, h) => `(()=>{ const W = G.Walk, s = W.w.meta.spawn, Hd = G.Herd, o = [0, 0]; hourAt(${D}, ${h}); Hd.on = () => true; let b = null, bd = 1e9;
  for (let gz = -5; gz <= 5; gz++) for (let gx = -5; gx <= 5; gx++) { const g = Hd.cell(Math.floor(s.x / 512) + gx, Math.floor(s.z / 512) + gz); if (!g || g.sp !== '${sp}') continue; Hd.at(g, G.Life.T, o); const d = Math.hypot(o[0] - s.x, o[1] - s.z); if (d < bd) { bd = d; b = g; } }
  if (!b) return 'no ${sp} herd'; Hd.at(b, G.Life.T, o); window.HB = b; const y = W.w.T.at(o[0], o[1]); eyeAt(o[0] - 70, y + 40, o[1] - 70, o[0], y, o[1]); return '${sp} herd of ' + b.n + ' at ' + o.map(Math.round); })()`.replace(/\n/g, ' ');
const herdWake = `(()=>{ hold(60); const g = G.Herd.live.get(HB.id); if (!g) return 'not awake'; const m = G.Flock.mid(g.mem, {}), c = g.mem[0], y = c.y; eyeAt(m.x - 34, y + 18, m.z - 30, m.x, y + 2, m.z); hold(20); return g.mem.length + ' ' + g.sp + ', alarm ' + g.al.toFixed(2); })()`;
// the player walks in on foot from the side of the eye: the herd bolts together; the eye follows from behind and above
const bolt = `(()=>{ const g = G.Herd.live.get(HB.id); if (!g) return 'no herd'; const W = G.Walk, p = W.p, m0 = G.Flock.mid(g.mem, {}); p.fly = false; p.x = m0.x - 26; p.z = m0.z - 22; p.y = g.mem[0].y + 2; W.eyeY = null;
  run(45); const m = G.Flock.mid(g.mem, {}), dx = m.x - p.x, dz = m.z - p.z, l = Math.hypot(dx, dz) || 1; let mx = 0; for (const c of g.mem) mx = Math.max(mx, Math.hypot(c.vx, c.vz));
  eyeAt(m.x - dx / l * 40, g.mem[0].y + 26, m.z - dz / l * 40, m.x + dx / l * 10, g.mem[0].y, m.z + dz / l * 10); hold(1); return 'alarm ' + g.al.toFixed(2) + ', fastest ' + mx.toFixed(1) + ' cells/s, ' + Math.round(l) + ' cells away'; })()`.replace(/\n/g, ' ');
// a fish school (Aqua): the nearest group of the species, the camera above the water over its middle (the surface is 66% opaque: close)
const school = (id, h) => `(()=>{ const W = G.Walk, p = W.p, A = G.Aqua; A.calm = 1; hourAt(44, ${h}); p.fly = true; let b = null, bd = 1e9;
  for (let gz = Math.floor((p.z - 600) / 48); gz <= (p.z + 600) / 48; gz++) for (let gx = Math.floor((p.x - 600) / 48); gx <= (p.x + 600) / 48; gx++) { const l = A.cell(0, gx, gz); if (l) for (const g of l) if (g.it.id === '${id}') { const d = Math.hypot(g.cx - p.x, g.cz - p.z); if (d < bd) { bd = d; b = g; } } }
  if (!b) return 'no ${id}'; window.SB = b; const wl = W.w.T.wl; eyeAt(b.cx, wl + 30, b.cz - 1, b.cx, wl, b.cz); return '${id} x' + b.n; })()`.replace(/\n/g, ' ');
const schoolCam = (up, back) => `(()=>{ const W = G.Walk, A = G.Aqua, b = SB; A.hold = 0; let i = 0; for (; i < 600; i++) { const c = b.mem; W.update(1 / 30); if (c.length > 4 && i > 60 && !c[0].in) break; } const c = b.mem; if (!c.length) return 'asleep';
  let x = 0, z = 0; for (const f of c) { x += f.x / c.length; z += f.z / c.length; } const y = Math.max(...c.map(f => f.y)); A.hold = 1; eyeAt(x - Math.sin(c[0].yaw) * ${back}, W.w.T.wl + ${up}, z - Math.cos(c[0].yaw) * ${back}, x, y, z); return c.length + ' fish'; })()`.replace(/\n/g, ' ');
const SAV = { ...P, biome: 'savanna' }, LAKE = { ...P, site: ['lake'] }, SEA = { ...P, site: ['sea'], biome: 'tropic' };
export default {
  scenes: [
    { id: 'fold', start: [...game(P, 20261129), HELP, 'wait:3000'], shots: [
      { name: 'fold-pasture', note: 1, title: 'A sheepfold on the meadow: a rail fence with a gate, a shelter with hay, a trough; the flock grazes on its pasture with the shepherd and the dog', steps: [pen('fold', 50, 12), LOAD, wake, LOAD, 'wait:20000'] },
      { name: 'fold-dog-at-work', note: 2, title: 'At dusk the dog runs wide round the flock, picks up the stragglers and drives them to the open gate', steps: [`(()=>{ hourAt(50, 18.6); hold(240); return ST.dog.mode + ', ' + ST.m.filter(c => G.Flock.inPen(ST.P, c.sx, c.sz)).length + ' in'; })()`, dogCam, LOAD, 'wait:20000'] },
      { name: 'fold-penned', note: 2, title: 'Everybody is home: the shepherd shuts the gate behind the last sheep', steps: [penned, pen('fold', 50, 19.2), LOAD, 'wait:20000'] },
      { name: 'fold-feed', note: 3, title: 'Feeding over the fence: the sheep hurry over for a treat', steps: [atFence, feed, 'wait:20000'] },
    ] },
    { id: 'pens', start: [...game(P, 20261129), HELP, 'wait:3000'], shots: [
      { name: 'cattle-paddock', note: 1, title: 'A cattle paddock with its keeper', steps: [pen('paddock', 51, 11), LOAD, wake, LOAD, 'wait:20000'] },
      { name: 'horse-corral', note: 1, title: 'A horse corral', steps: [pen('corral', 51, 11, 10000), LOAD, wake, LOAD, 'wait:20000'] },
      { name: 'pigsty', note: 1, title: 'A pigsty with a muddy floor', steps: [pen('sty', 51, 11), LOAD, wake, LOAD, 'wait:20000'] },
    ] },
    { id: 'wild', start: [...game(P, 20261129), HELP, 'wait:3000'], shots: [
      { name: 'herd-grazing', note: 4, title: 'A wild herd grazes together on its grounds', steps: [herd('horse', 52, 10), LOAD, herdWake, LOAD, 'wait:20000'] },
      { name: 'herd-bolting', note: 4, title: 'The player comes close and the whole herd bolts as one', steps: [bolt, LOAD, 'wait:20000'] },
      { name: 'deer-herd', note: 4, title: 'Deer in the meadow', steps: [herd('deer', 52, 9), LOAD, herdWake, LOAD, 'wait:20000'] },
    ] },
    { id: 'savanna', start: [...game(SAV, 20261129), HELP, 'wait:3000'], shots: [
      { name: 'antelope-herd', note: 4, title: 'Antelope on the savanna', steps: [herd('antelope', 52, 10), LOAD, herdWake, LOAD, 'wait:20000'] },
      { name: 'zebra-herd', note: 4, title: 'Zebras on the savanna', steps: [herd('zebra', 52, 10), LOAD, herdWake, LOAD, 'wait:20000'] },
    ] },
    { id: 'lake', start: [...game(LAKE, 42), HELP, 'wait:3000'], shots: [
      { name: 'roach-school', note: 5, title: 'A school of roach in the lake, drawn out along its way', steps: [school('roach', 12), LOAD, schoolCam(9, 3), 'wait:20000'] },
    ] },
    { id: 'sea', start: [...game(SEA, 42), HELP, 'wait:3000'], shots: [
      { name: 'sardine-school', note: 5, title: 'Sardines in the warm sea', steps: [school('sardine', 12), LOAD, schoolCam(12, 4), 'wait:20000'] },
    ] },
  ],
};

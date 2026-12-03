// v463: pens with a shepherd and a herding dog (79_pen.js), wild herds (72_herd.js) and fish schools (72_aqua.js), all on the flock rules
// of 72_flock.js. A sheepfold through a day: the flock on its pasture at noon, the dog bringing it in at dusk, the gate shut behind the last
// one; the other pens; feeding over the fence; a wild herd grazing and bolting from the player; antelope and zebras on the savanna; schools.
import { game, LOAD } from './lib.mjs';
export const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, site: [], biome: 'meadow', trees: 1, flowers: 1, garden: 1, fence: 1, furnish: 1, town: 0, life: ['pet', 'wild', 'people'] };
// the helpers every scene uses: the eye at (x, y, z) looking at (tx, ty, tz); the clock at hour h of world day D; n world steps
export const HELP = `(()=>{ const W = G.Walk; G.Fp.on = false;
  window.eyeAt = (x, y, z, tx, ty, tz) => { const p = W.p; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; W.eyeY = y; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = Math.atan2(ty - y, Math.hypot(tx - x, tz - z)); return 1; };
  window.hourAt = (D, h) => { const L = G.Life; L.T = D * 24 + h; L.h = h; W.dayT = h >= 7 && h < 21 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360; G.Sky.t = null; return 1; };
  window.run = (n, f) => { for (let i = 0; i < n; i++) { W.update(1 / 30); if (f) f(); } return 1; };
  window.hold = n => { const p = W.p, x = p.x, y = p.y, z = p.z, yw = p.yaw, pt = p.pitch; return run(n, () => { p.x = x; p.y = y; p.z = z; p.vy = 0; p.yaw = yw; p.pitch = pt; }); };
  window.cut = (ex, ey, ez, tx, ty, tz, y0) => { const w = W.w, dx = tx - ex, dy = ty - ey, dz = tz - ez, L = Math.hypot(dx, dy, dz); let n = 0;
    for (let t = 0; t < L - 5; t++) { const y = Math.floor(ey + dy * t / L); if (y > y0 && w.get(Math.floor(ex + dx * t / L), y, Math.floor(ez + dz * t / L))) n += t < 14 ? 8 : 1; } return n; };
  window.clearEye = (tx, ty, tz, az, dist, up, sp, pts, y0, gap) => { const T = W.w.T; let b = null, bs = 1e9; y0 = y0 == null ? -1 : y0; gap = gap == null ? 25 : gap;
    for (let k = 0; k < 25; k++) for (const m of [1, 1.25, .85]) { const s = (k & 1 ? 1 : -1) * Math.ceil(k / 2), a = az + s * sp / 12, ex = tx + Math.sin(a) * dist * m, ez = tz + Math.cos(a) * dist * m, ey = Math.max(ty + up * m, T.at(ex, ez) + gap);
      let c = Math.abs(s) * .6 + (m === 1 ? 0 : 1.5) + cut(ex, ey, ez, tx, ty, tz, y0) * 2; for (const q of pts || []) c += cut(ex, ey, ez, q[0], q[1], q[2], y0);
      for (let i = -3; i <= 3; i += 3) for (let j = -3; j <= 3; j += 3) for (let l = -3; l <= 3; l += 3) if (W.w.get(Math.floor(ex) + i, Math.floor(ey) + l, Math.floor(ez) + j)) c += 20;
      if (c < bs) { bs = c; b = [ex, ey, ez]; } }
    eyeAt(b[0], b[1], b[2], tx, ty, tz); return 'cut ' + bs.toFixed(1); };
  window.frame = (pts, az, sp, k, y0) => { let x = 0, y = 0, z = 0; for (const q of pts) { x += q[0] / pts.length; y += q[1] / pts.length; z += q[2] / pts.length; } let R = 0; for (const q of pts) R = Math.max(R, Math.hypot(q[0] - x, q[2] - z));
    const d = Math.max(24, R * 1.55) * (k || 1); return clearEye(x, y, z, az, d, d * .72, sp, pts, y0); };
  G.Quality.lock = 5; G.Wx.hold = 0; G.Wx.setMode(1); return 1; })()`.replace(/\n/g, ' ');
// the pen of a kind for the picture: near home, on open grass (a meadow before snow, few trees at the pen and on its pasture); the eye high above it for now
// (wood: the other way round, the fold deepest in a wood)
export const pen = (kind, D, h, R = 5000, wood = 0) => `(()=>{ const W = G.Walk, w = W.w, T = w.T, s = w.meta.spawn; hourAt(${D}, ${h});
  const a = T.pens(s.x - ${R}, s.z - ${R}, s.x + ${R}, s.z + ${R}, []).filter(q => q.kind === '${kind}' && (q.kind !== 'fold' || q.px != null)); if (!a.length) return 'no ${kind}';
  const sc = q => { const cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2; let f = 0, n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { T.at(cx + i * 40, cz + j * 40); f += T.f; n++; if (q.px != null) { T.at(q.px + i * 40, q.pz + j * 40); f += T.f; n++; } }
    q._f = f / n; return Math.hypot(cx - s.x, cz - s.z) * ${wood ? .2 : 1} + (${wood} ? -q._f * 20000 : (q.b === 0 || q.b === 4 ? 0 : q.b === 1 ? 9000 : 3000) + q._f * 20000); };
  for (const q of a) q._s = sc(q); a.sort((u, v) => u._s - v._s); const q = window.PQ = a[0], cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, mx = q.px != null ? (cx + q.px) / 2 : cx, mz = q.pz != null ? (cz + q.pz) / 2 : cz;
  eyeAt(mx, T.at(mx, mz) + 60, mz - 1, mx, q.y, mz); return '${kind} ' + q.sp + ' x' + q.n + ' at ' + [cx, cz].map(Math.round) + ', biome ' + q.b + ', trees ' + q._f.toFixed(2) + ', of ' + a.length; })()`.replace(/\n/g, ' ');
// the pen comes to life once its land is built: a few seconds of the world with the eye held
export const wake = `(()=>{ hold(45); const st = [...G.Pen.live.values()].find(t => t.q.key === PQ.key); window.ST = st; if (!st) { const Pn = G.Pen, e = G.Walk.p, cx = (PQ.x0 + PQ.x1) / 2, cz = (PQ.z0 + PQ.z1) / 2; return 'not awake: on ' + Pn.on() + ', loaded ' + G.Fauna.loaded(cx, cz) + ', eye ' + Math.round(Math.hypot(cx - e.x, cz - e.z)) + ', live ' + Pn.live.size + ', lib ' + G.Lib.done + ' ' + G.Lib.loaded + '/' + G.Lib.total + ', item ' + !!G.Lib.byId[PQ.sp]; } return st.m.length + ' animals, keeper ' + !!st.man + ', dog ' + !!st.dog + ', ' + st.ph; })()`;
// what a picture of the pen shows: its corners, its animals, the keeper and the dog
export const PTS = `const st = ST, q = st.q, P = st.P, cs = [[q.x0, q.y + 3, q.z0], [q.x1, q.y + 3, q.z0], [q.x0, q.y + 3, q.z1], [q.x1, q.y + 3, q.z1]], an = st.m.map(c => [c.x, c.y + 2, c.z]), az = Math.atan2(P.nx, P.nz); for (const c of [st.man, st.dog]) if (c) an.push([c.x, c.y + 2, c.z]);`;
// the whole pen from the side of its gate (a little round the corner), the eye where no tree stands in the way
export const penCam = `(()=>{ if (!ST) return 'no pen'; ${PTS} return frame([...cs, ...an], az + .6, 2.4); })()`;
// the flock on its pasture, the pen behind it
export const flockCam = `(()=>{ if (!ST) return 'no pen'; ${PTS} const m = G.Flock.mid(st.m, {}); return frame(an, Math.atan2(m.x - P.cx, m.z - P.cz), 2.6, 1.15) + ', ' + Math.round(Math.hypot(m.x - P.cx, m.z - P.cz)) + ' cells from the pen'; })()`;
// the world runs until the dog is driving the flock home (the eye high above: nobody scares the sheep)
export const dusk = `(()=>{ const st = ST; if (!st) return 'no pen'; hourAt(50, 18.6); let t = 0; for (; t < 90; t++) { hold(30); if (st.dog && st.dog.mode === 'drive' && t > 6) break; } return st.dog.mode + ' after ' + t + ' s, ' + st.m.filter(c => G.Flock.inPen(st.P, c.sx, c.sz)).length + ' in'; })()`;
// the eye behind the dog at work, looking past it at the flock and on to the pen
export const dogCam = `(()=>{ if (!ST || !ST.dog) return 'no dog'; ${PTS} const d = st.dog, m = G.Flock.mid(st.m, {}), l = Math.hypot(m.x - d.x, m.z - d.z);
  return frame(an, Math.atan2(d.x - m.x, d.z - m.z), 1.6, 1.1) + ', dog ' + d.mode + ', ' + Math.round(l) + ' cells from the flock'; })()`.replace(/\n/g, ' ');
// the world runs until the flock is in and the gate is shut (or 5 minutes), the eye held
export const penned = `(()=>{ const st = ST; if (!st) return 'no pen'; let t = 0; for (; t < 300; t++) { hold(30); if (st.m.every(c => G.Flock.inPen(st.P, c.sx, c.sz)) && !st.gw && !st.ga) break; } return 'penned after ' + t + ' s'; })()`;
// the player on foot at the fence of the pen (the side away from the gate), facing in; the green button offers food
const atFence = `(()=>{ const st = ST, P = st.P, W = G.Walk, p = W.p, o = G.Pen.at(P, P.hw + 3, -P.hd * .3); p.fly = false; p.x = o.x; p.z = o.z; p.y = st.q.y + 1; p.vy = 0; W.eyeY = null; p.yaw = Math.atan2(P.cx - o.x, P.cz - o.z); p.pitch = -.18; run(20); return G.Pen.lab; })()`;
const feed = `(()=>{ const W = G.Walk, p = W.p, st = ST; G.Pen.feed(); const x = p.x, z = p.z; run(450, () => { p.x = x; p.z = z; }); let n = 0; for (const c of st.m) if (Math.hypot(c.x - x, c.z - z) < 16) n++; return G.Pen.lab + ', ' + n + ' of ' + st.m.length + ' at the player'; })()`;
// a wild herd of a species: the nearest cell that has one, the eye high above its grounds; the herd wakes around them
const herd = (sp, D, h) => `(()=>{ const W = G.Walk, T = W.w.T, s = W.w.meta.spawn, Hd = G.Herd, o = [0, 0]; hourAt(${D}, ${h}); Hd.on = () => true; let b = null, bd = 1e9;
  for (let gz = -5; gz <= 5; gz++) for (let gx = -5; gx <= 5; gx++) { const g = Hd.cell(Math.floor(s.x / 512) + gx, Math.floor(s.z / 512) + gz); if (!g || g.sp !== '${sp}') continue; Hd.at(g, G.Life.T, o); T.at(o[0], o[1]); const d = Math.hypot(o[0] - s.x, o[1] - s.z) + T.f * 6000; if (d < bd) { bd = d; b = g; } }
  if (!b) return 'no ${sp} herd'; Hd.at(b, G.Life.T, o); window.HB = b; const y = T.at(o[0], o[1]); eyeAt(o[0], y + 60, o[1] - 1, o[0], y, o[1]); return '${sp} herd of ' + b.n + ' at ' + o.map(Math.round) + ', trees ' + T.f.toFixed(2); })()`.replace(/\n/g, ' ');
// the herd at peace: the eye stays high enough not to scare it
const herdWake = `(()=>{ hold(60); const g = G.Herd.live.get(HB.id); if (!g) return 'not awake'; const r = frame(g.mem.map(c => [c.x, c.y + 2, c.z]), -2.3, Math.PI); hold(20); return g.mem.length + ' ' + g.sp + ', alarm ' + g.al.toFixed(2) + ', ' + r; })()`;
// the player walks in on foot: the herd bolts together; the eye then looks on from behind and above
const bolt = `(()=>{ const g = G.Herd.live.get(HB.id); if (!g) return 'no herd'; const W = G.Walk, p = W.p, m0 = G.Flock.mid(g.mem, {}); p.fly = false; p.x = m0.x - 26; p.z = m0.z - 22; p.y = g.mem[0].y + 2; W.eyeY = null;
  run(45); const m = G.Flock.mid(g.mem, {}), dx = m.x - p.x, dz = m.z - p.z, l = Math.hypot(dx, dz) || 1; let mx = 0; for (const c of g.mem) mx = Math.max(mx, Math.hypot(c.vx, c.vz));
  const r = frame(g.mem.map(c => [c.x, c.y + 2, c.z]), Math.atan2(-dx, -dz), 1.8, 1.15); hold(1); return 'alarm ' + g.al.toFixed(2) + ', fastest ' + mx.toFixed(1) + ' cells/s, ' + Math.round(l) + ' cells away, ' + r; })()`.replace(/\n/g, ' ');
// a fish school (Aqua): the nearest group of the species, the eye above the water over its middle for now
const school = (id, h) => `(()=>{ const W = G.Walk, p = W.p, A = G.Aqua; A.calm = 1; hourAt(44, ${h}); p.fly = true; let b = null, bd = 1e9;
  for (let gz = Math.floor((p.z - 600) / 48); gz <= (p.z + 600) / 48; gz++) for (let gx = Math.floor((p.x - 600) / 48); gx <= (p.x + 600) / 48; gx++) { const l = A.cell(0, gx, gz); if (l) for (const g of l) if (g.it.id === '${id}') { const d = Math.hypot(g.cx - p.x, g.cz - p.z); if (d < bd) { bd = d; b = g; } } }
  if (!b) return 'no ${id}'; window.SB = b; const wl = W.w.T.wl; eyeAt(b.cx, wl + 30, b.cz - 1, b.cx, wl, b.cz); return '${id} x' + b.n; })()`.replace(/\n/g, ' ');
// the school swims until it is under way, then the clock stands still; the eye above the water behind it (the surface is 66% opaque: close), clear of the trees of the shore
const schoolCam = (up, back) => `(()=>{ const W = G.Walk, A = G.Aqua, b = SB; A.hold = 0; let i = 0; for (; i < 600; i++) { const c = b.mem; W.update(1 / 30); if (c.length > 4 && i > 60 && !c[0].in) break; } const c = b.mem; if (!c.length) return 'asleep';
  let x = 0, z = 0; for (const f of c) { x += f.x / c.length; z += f.z / c.length; } const y = Math.max(...c.map(f => f.y)), wl = W.w.T.wl; A.hold = 1;
  return c.length + ' fish, ' + clearEye(x, y, z, c[0].yaw + Math.PI, ${back}, wl + ${up} - y, Math.PI, c.map(f => [f.x, f.y, f.z]), Math.ceil(wl), 6); })()`.replace(/\n/g, ' ');
const SAV = { ...P, biome: 'savanna' }, LAKE = { ...P, site: ['lake'] }, SEA = { ...P, site: ['sea'], biome: 'tropic' };
export default {
  scenes: [
    { id: 'fold', start: [...game(P, 20261129), HELP, 'wait:3000'], shots: [
      { name: 'fold-pasture', note: 1, title: 'A sheepfold on the meadow: a rail fence with a gate, a shelter with hay, a trough; the flock grazes on its pasture with the shepherd and the dog', steps: [pen('fold', 50, 12), LOAD, wake, LOAD, flockCam, LOAD, 'wait:20000'] },
      { name: 'fold-dog-at-work', note: 2, title: 'At dusk the dog runs wide round the flock, picks up the stragglers and drives them to the open gate', steps: [pen('fold', 50, 18.6), dusk, dogCam, LOAD, 'wait:20000'] },
      { name: 'fold-penned', note: 2, title: 'Everybody is home: the shepherd shuts the gate behind the last sheep', steps: [pen('fold', 50, 18.7), penned, penCam, LOAD, 'wait:20000'] },
      { name: 'fold-feed', note: 3, title: 'Feeding over the fence: the sheep hurry over for a treat', steps: [atFence, feed, 'wait:20000'] },
    ] },
    { id: 'pens', start: [...game(P, 20261129), HELP, 'wait:3000'], shots: [
      { name: 'cattle-paddock', note: 1, title: 'A cattle paddock with its keeper', steps: [pen('paddock', 51, 11), LOAD, wake, LOAD, penCam, LOAD, 'wait:20000'] },
      { name: 'horse-corral', note: 1, title: 'A horse corral', steps: [pen('corral', 51, 11, 10000), LOAD, wake, LOAD, penCam, LOAD, 'wait:20000'] },
      { name: 'pigsty', note: 1, title: 'A pigsty with a muddy floor', steps: [pen('sty', 51, 11), LOAD, wake, LOAD, penCam, LOAD, 'wait:20000'] },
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

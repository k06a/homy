// Build 743: a driver sends an animal off the edge of the lane and goes on (tools/rdend.test.mjs part 5). A sheep that does not move by
// itself stands 8 cells from the middle of the road into the nearest town, a car comes up to it; the picture is taken 25 s later.
import { game, TOWN } from './lib.mjs';
const SCENE = `(()=>{ const W = G.Walk, T = G.Town, F = G.Fauna, p = W.p, w = W.w, L = []; G.Bake.soft = make => make(); G.Fp.on = false; W.night = false; W.dayT = 400;
  for (const r of G.Roads.list(w.T, p.x - 5000, p.z - 5000, p.x + 5000, p.z + 5000, 1)) if (!r.ring && r.cls >= 2) for (const dir of [0, 1]) { const P = T.rdPath(r, dir, 0), e = P.n - 1; if (P.n < 500) continue;
    const s = G.Settle.at(w.T, P.x[e], P.z[e]); if (!s) continue; const q = G.Settle.plan(w, s); if (!q || !q.zones) continue; L.push({ d: Math.hypot(P.x[e] - p.x, P.z[e] - p.z), r, dir }); }
  const E = L.sort((a, b) => a.d - b.d)[0], P = T.rdPath(E.r, E.dir, 0), Q = T.rdQ(P, E.r, E.dir, 0), s = P.n - 190, dx = P.x[s + 1] - P.x[s], dz = P.z[s + 1] - P.z[s], l = Math.hypot(dx, dz) || 1, y = T.hAt(P.x[s], P.z[s], P);
  const ex = P.x[s] + dz / l * 16 - dx / l * 34, ez = P.z[s] - dx / l * 16 - dz / l * 34, tx = P.x[s] - dz / l * 4 - ex, tz = P.z[s] + dx / l * 4 - ez;
  window.SC = { P, Q, s, x: P.x[s] - dz / l * 8, z: P.z[s] + dx / l * 8, y }; window.here = () => { p.fly = true; p.x = ex; p.z = ez; p.y = y + 26; p.vy = 0; p.yaw = Math.atan2(tx, tz); p.pitch = -.6; }; here(); return 1 })()`.replace(/\n\s*/g, ' ');
const RIDE = `(()=>{ const T = G.Town, F = G.Fauna, W = G.Walk, S = window.SC, P = S.P, M = P.made || (P.made = new Set()), run = n => { for (let i = 0; i < n * 30; i++) W.update(1 / 30); };
  let a = null, sent = false; const hold = () => { if (!a || sent) return; a.x = S.x; a.z = S.z; a.wait = 1e9; a.go = false; if (!F.list.includes(a)) F.list.push(a); }; const up = W.update; W.update = function () { hold(); here(); const r = up.apply(this, arguments); here(); return r; }; run(10);
  for (let i = T.cars.length - 1; i >= 0; i--) if (T.cars[i].rj != null) T.cars.splice(i, 1);
  let c = null; for (let j = Math.floor(G.Wx.clock() / S.Q.D) - 1, k = 0; k < 400 && !c; k++, j--) { if (M.has(j)) continue; M.add(j); c = T.rdMake(P, S.Q, j, S.s - 130); if (c && (c.units.length > 1 || c.kind !== 'car_van')) { T.cars.splice(T.cars.indexOf(c), 1); c = null; } }
  const g = G.Ground.at(S.x, S.z, S.y + 12); a = F.make(G.Lib.items.find(i => i.id === 'sheep'), S.x, g == null ? S.y : g, S.z, 0, null, false); const f = F.shoo; F.shoo = function (q) { if (q === a) sent = true; return f.apply(this, arguments); };
  run(25); console.log('sheep', c && c.kind, c && c.wid, sent ? 'sent off' : 'still there', c && T.cars.includes(c) ? (c.route.path === P ? Math.round(c.route.s - S.s) : 'past') + ' v ' + c.v.toFixed(1) : 'car gone'); return 1 })()`.replace(/\n\s*/g, ' ');
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), SCENE, 'wait:20000'],
  shots: [{ name: 'sheep-by-the-lane', note: 1, title: '🐑 A driver sends a sheep off the roadside and goes on', steps: [RIDE, 'wait:12000'] }],
};

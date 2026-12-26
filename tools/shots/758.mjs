// Build 758: cars leave the town the player is in (tools/rdstream.test.mjs), and take turns where their ways cross (tools/giveway.test.mjs).
// The player spends two and a half minutes at the road out of the nearest planned town; then the eye goes to the first car that has left
// the town along its road, and to the place in the streets where most cars are.
import { game, view, TOWN } from './lib.mjs';
// (the time passes in one script, so no worker can answer in it: a model is made where it is asked for)
const NOW = `(()=>{ G.Bake.soft = make => make(); G.Fp.on = false; return 1 })()`;
const OUT = `G => { const W = G.Walk, p = W.p, T = G.Town, w = W.w, L = [];
  for (const r of G.Roads.list(w.T, p.x - 4000, p.z - 4000, p.x + 4000, p.z + 4000, 1)) if (!r.ring && r.cls >= 2) for (const dir of [0, 1]) {
    const P = T.rdPath(r, dir, 0); if (P.n < 700) continue; const s = G.Settle.at(w.T, P.x[0], P.z[0]); if (!s) continue; const Q = G.Settle.plan(w, s); if (!Q || !Q.zones) continue;
    L.push({ d: Math.hypot(P.x[0] - p.x, P.z[0] - p.z), P }); }
  const P = L.sort((a, b) => a.d - b.d)[0].P, a = 250, b = 450, ux = P.x[b] - P.x[a], uz = P.z[b] - P.z[a];
  console.log('the road out', P.n, T.cars.filter(c => c.route && c.route.path === P && c.route.s < 400).map(c => c.kind + ' ' + (c.route.s | 0)).join(', '));
  return [P.x[a], P.z[a], T.hAt(P.x[a], P.z[a], P) + 30, Math.atan2(-ux, -uz), -.4]; }`;
// (up to two minutes more, until a car that came from the streets is on a road out of the town; then the traffic stands still)
const CAR = `(()=>{ const W = G.Walk, p = W.p, { x, y, z } = p, out = () => G.Town.cars.find(c => c.rdn && c.rj == null && c.route && c.route.path.rd && !c.route.path.rd.town && c.route.s > 70 && c.route.s < 260);
  let c = null; for (let i = 0; i < 3600 && !(c = out()); i++) { W.update(1 / 30); Object.assign(p, { x, y, z, vy: 0 }); } window.LEFT = c; G.Town.update = () => {}; return c ? c.kind : 'nobody'; })()`;
const LEFT = `G => { const c = window.LEFT || G.Town.cars.find(c => c.route), R = c.route, P = R.path, i = Math.max(0, R.s | 0), j = Math.min(P.n - 1, i + 46), ux = P.x[j] - c.x, uz = P.z[j] - c.z;
  console.log('left the town', c.kind, c.x | 0, c.z | 0); return [P.x[j], P.z[j], c.y + 24, Math.atan2(c.x - P.x[j], c.z - P.z[j]), -.42]; }`;
const BUSY = `G => { const W = G.Walk, T = G.Town, L = T.cars.filter(c => c.route && c.mode === 'route' && c.route.path.rd && c.route.path.rd.town && !c.route.at); let b = null, n = 0;
  for (const c of L) { const k = L.filter(o => Math.hypot(o.x - c.x, o.z - c.z) < 45).length; if (k > n) { n = k; b = c; } }
  b = b || T.cars[0]; console.log('busiest', n, 'of', L.length, b.x | 0, b.z | 0); return [b.x, b.z - 34, b.y + 74, 0, -1.12]; }`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), NOW],
  shots: [{ name: 'road-out-of-town', note: 1, title: '🚗 Cars leave the town you are in again', steps: [...view(OUT, 0, 1000), ...view(OUT, 150, 1000), CAR, ...view(LEFT, 0, 40000)] },
    { name: 'busy-street', note: 2, title: '🚦 Cars take turns where their ways cross', steps: view(BUSY, 0, 40000) }],
};

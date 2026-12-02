// Build 469: railway and road faults fixed in the generators (35_track.js Rail.reachW, Rail.slack, Rail.twin; 34_vill.js; 35_span.js
// Span.fx) and the drivers' look-ahead on climbing decks (74_town.js Town.wallAhead).
import { game, TOWN, LOAD, view } from './lib.mjs';
// a station of a loop by its town's name: [x, z, y, tangent x, tangent z] of its platform
const ST = name => `(()=>{ const T = G.Walk.w.T, G0 = 1600 * 4; for (const r of G.Rail.list(T, -3 * G0, -3 * G0, 3 * G0, 3 * G0, 1)) for (const q of r.st) if (q.name === ${JSON.stringify(name)}) { const i = q.i, j = Math.min(r.n - 1, i + 1); window.STA = [r.px[i], r.pz[i], r.hy[i], r.px[j] - r.px[i], r.pz[j] - r.pz[i]]; return 1 } return 0 })()`;
// the road into the planned town nearest to the home (Königsstadt on seed 20261129) and a lorry on it, 700 cells before its end
const LORRY = `(()=>{ const W = G.Walk, p = W.p, T = G.Town, w = W.w, L = [];
  for (const r of G.Roads.list(w.T, p.x - 4000, p.z - 4000, p.x + 4000, p.z + 4000, 1)) if (!r.ring) for (const dir of [0, 1]) {
    const P = T.rdPath(r, dir, 0), e = P.n - 1; if (P.n < 800) continue; const s = G.Settle.at(w.T, P.x[e], P.z[e]); if (!s) continue; const Q = G.Settle.plan(w, s); if (!Q || !Q.zones) continue;
    L.push({ d: Math.hypot(P.x[e] - p.x, P.z[e] - p.z), P }); }
  L.sort((a, b) => a.d - b.d); const P = window.RP = L[0].P; T.cars.length = 0; T.carT = 1e9; T.routeT = 1e9; T.rdN = 1e9;
  T.force = 'car_xl'; const c = window.HC = T.addRoute('car_xl', P, P.n - 700, [], { solo: true, seed: 0x5eed }); T.force = null; c.rdn = 1;
  for (let f = 0; f < 30 * 60 && c.route && c.route.s < P.n - 110; f++) { p.fly = true; p.x = c.x + 20; p.z = c.z + 20; p.y = c.y + 30; W.update(1 / 30); }
  return Math.round(c.route.s) + ' of ' + P.n })()`.replace(/\n/g, ' ');
export default {
  scenes: [
    { id: 'viaduct', start: [...game({ ...TOWN, site: ['town'] }, 20261129), LOAD],
      shots: [
        { name: 'viaduct-lorry', note: 3, title: '🚛 A lorry with a trailer climbs the viaduct into Königsstadt: it used to stand here for minutes, taking its own road ahead for a wall',
          steps: [LORRY, ...view('G => { const c = HC, x = c.x - 44 * Math.sin(c.yaw) + 34 * Math.cos(c.yaw), z = c.z - 44 * Math.cos(c.yaw) - 34 * Math.sin(c.yaw); return [x, z, c.y + 16, Math.atan2(c.x - x, c.z - z), -.25] }', 0, 15000, true)] },
        { name: 'village-net', note: 5, title: '🏘️ Leeuwijk from above: the footpaths that come to the village go on as lanes to its streets, and the streets are one net',
          steps: view('G => [-365, -654 + 260, 85 + 260, Math.PI, -.78]', 0, 20000, true) },
      ] },
    { id: 'east-plaza', start: [...game({ ...TOWN, site: ['town'] }, 99), LOAD],
      shots: [
        { name: 'east-plaza', note: 1, title: '🛤️ The station of East Plaza (seed 99) now stands where its platform is level and the line reaches the town 9 cells below in time',
          steps: [ST('East Plaza'), ...view('G => { const [x, z, y, tx, tz] = STA, l = Math.hypot(tx, tz), nx = -tz / l, nz = tx / l; return [x + nx * 140 - tx / l * 120, z + nz * 140 - tz / l * 120, y + 70, Math.atan2(-(nx * 140 - tx / l * 120), -(nz * 140 - tz / l * 120)), -.42] }', 0, 20000, true)] },
      ] },
    { id: 'crossing', start: [...game({ ...TOWN, site: ['town'] }, 4242), LOAD],
      shots: [
        { name: 'twin-crossing', note: 2, title: '🌉 The road at -3535,-4706 (seed 4242) crosses the line on a bridge, as at its other crossing close by; it used to come down to a level crossing 10 cells above the rails',
          steps: view('G => [-3535 + 150, -4706 + 150, 79 + 110, Math.atan2(-150, -150), -.55]', 0, 20000, true) },
      ] },
  ],
};

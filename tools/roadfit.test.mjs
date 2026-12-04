// The network fits what it meets: node tools/roadfit.test.mjs      (no build, no browser: the whole game in a Node vm)
// Rules of worlds since RD_FIT_GW (src/game/35_roads.js; docs/ARCHITECTURE.md "The network fits what it meets"). Each was found by the
// reach critic as a village no car comes to (tools/critics/reach.mjs), and each is a place where one maker did not know what
// another had laid:
//   1. the road to town (Terr.mkLink, a road of the land) runs from the middle of the home street into the ground of its town
//      without a step, no airfield lies on it, and nothing stands in the way over its carriageway (the parapet of the ring's
//      viaduct, the terminal of the airport, a moat between its end and the town's ground, a ridge across its mouth);
//   2. an airfield stands at the height of its town only where the land is at that height (within AIR_OFF);
//   3. a lesser road leaves a greater one where the greater lies on the ground (Roads.fork): never on its bridge or in its tunnel;
//   4. nothing of a bridge stands in the clear way over a deck: the arch of a deck bridge stays under its deck, the piers of a
//      viaduct start over the deck they cross (the named places).
// Knobs: V=1 lists every finding, GW=<n> another world version (the rules hold since RD_FIT_GW: before it the test only counts).
import { game } from './gen/load.mjs';
import { world, forget } from './critics/lib.mjs';
const W = await game(), { Roads, Air, Span, RD_CLS, ROAD } = W, E = process.env, V = !!E.V, GW = E.GW ? +E.GW : W.GENV.gw, ON = GW >= W.RD_FIT_GW;
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }, miss = m => { if (ON) fail(m); else if (V) console.log('  (old world) ' + m); };
const mk = (seed, site) => world(W, seed, { spec: Object.assign({ gw: GW }, site ? { site } : {}) });
const at = (T, x, z) => { T.q = 0; return T.at(x, z); };
// what stands from y0 to y1 over column x, z: the first solid cell, or -1
const over = (L, x, z, y0, y1) => { for (let y = y0; y <= y1; y++) if (L.get(x, y, z)) return y; return -1; };

// 1. the road to town
let links = 0, steps = 0, blocked = 0, fields = 0;
for (const seed of [1548020161, 567378838, 20261129, 4]) {
  const K = mk(seed), { T, L } = K; at(T, 0, 0); const k = T.link; if (!k) { console.log(`  seed ${seed}: no road to town`); continue; } links++;
  const zA = T.trk(k.x) ? Math.floor(ROAD.c) : k.z0, zB = k.z1 - 6; let ws = 0, wz = 0, hb = 0, hz = 0, fl = 0;
  for (const dx of [-k.w + 3, 0, k.w - 3]) { let p = at(T, k.x + dx, zA); for (let z = zA - 1; z >= zB; z--) { const h = at(T, k.x + dx, z), d = Math.abs(h - p); if (d > ws) { ws = d; wz = z; } p = h; } }
  for (let z = zA; z >= zB; z -= 4) if (Air.at(T, k.x, z)) fl++;
  for (let z = k.z0 - 8; z >= zB; z -= 3) for (const dx of [-k.w + 4, 0, k.w - 4]) { const x = Math.round(k.x + dx), h = Math.floor(at(T, x, z)); if (T.rd || T.dk) continue; const y = over(L, x, z, h + 2, h + 9); if (y >= 0) { hb++; if (!hz) hz = z; } }
  forget(K);
  console.log(`  seed ${seed} ${K.id.split(' ').slice(2).join(' ')}: road to town ${k.s.name}, ${zA - zB} cells: worst step ${ws.toFixed(1)} at z ${wz}, ${hb} columns blocked${hb ? ' (first at z ' + hz + ')' : ''}, ${fl} points on an airfield`);
  if (ws > 1.5) { steps++; miss(`seed ${seed}: the road to town ${k.s.name} has a step of ${ws.toFixed(1)} cells at ${Math.round(k.x)},${wz}`); }
  if (hb) { blocked++; miss(`seed ${seed}: ${hb} columns of the road to town ${k.s.name} have something in the way of a car, the first at ${Math.round(k.x)},${hz}`); }
  if (fl) { fields++; miss(`seed ${seed}: an airfield lies on the road to town ${k.s.name}`); }
}
console.log(`${ON && !steps && !blocked && !fields ? '✓' : '·'} roads to town: ${links}, with a step ${steps}, with something in the way ${blocked}, under an airfield ${fields}`);

// 2. the airfields
{ let n = 0, off = 0, worst = 0;
  for (const seed of [567378838, 23388844, 4, 1]) { const K = mk(seed), { T } = K;
    for (let rz = -2; rz <= 1; rz++) for (let rx = -2; rx <= 1; rx++) { const A = Air.site(T, rx, rz); if (!A) continue; let sum = 0, m = 0;
      for (let v = -70; v <= 459; v += 47) for (let u = -480; u <= 480; u += 68) { const h = T.natC(A.x + u * A.dx + v * A.nx, A.z + u * A.dz + v * A.nz); if (h < W.getWL() + 1) continue; sum += h; m++; }
      const d = Math.abs(A.y - sum / m); n++; if (d > worst) worst = d; if (d > 16.5) { off++; miss(`seed ${seed}: the airfield of ${A.name} at ${Math.round(A.x)},${Math.round(A.z)} stands at ${A.y}, its land lies at ${(sum / m).toFixed(0)}`); } } }
  console.log(`${ON && !off ? '✓' : '·'} airfields: ${n}, more than 16 cells off their land ${off} (the farthest ${worst.toFixed(1)})`); }

// 3. the forks
{ let n = 0, deck = 0;
  for (const seed of [20261129, 4, 1548020161]) { const K = mk(seed), { T } = K, N = T._rn || Roads.init(T), S = K.ST;
    for (const r of new Set(Roads.list(T, -2 * S, -2 * S, 3 * S, 3 * S, 1))) if (r.fk) for (const f of r.fk) if (f) { const g = f.r; Roads.prof(T, N, g); n++;
      let b = 0; for (let c = Math.max(0, f.k - 1); c <= Math.min(g.n - 1, f.k + 1); c++) if (g.br && g.br[c] >= .5 || g.tn && g.tn[c]) b = 1;
      if (b) { deck++; miss(`seed ${seed}: road ${r.key} leaves ${g.key} at ${Math.round(f.x)},${Math.round(f.z)} on its bridge or in its tunnel`); } } }
  console.log(`${ON && !deck ? '✓' : '·'} forks: ${n}, on a bridge or in a tunnel of the greater road ${deck}`); }

// 4. the clear way over a deck (the named places: seed, site, x, z, radius, what stood there)
{ let n = 0, hit = 0;
  for (const [seed, x, z, R, was] of [[1548020161, -4446, -13, 60, 'the arch of a deck bridge through its own deck'], [1548020161, -3044, -1898, 60, 'the arch of a deck bridge through its own deck']]) {
    const K = mk(seed), { T, L } = K, N = T._rn || Roads.init(T); let h = 0;
    for (const r of new Set(Roads.list(T, x - R, z - R, x + R, z + R, 1))) { if (r.cls > 4) continue; Roads.prof(T, N, r);
      for (let i = 0; i < r.n - 1; i++) { if (Math.hypot(r.px[i] - x, r.pz[i] - z) > R || !(r.br && r.br[i] >= .5)) continue; const tx = r.px[i + 1] - r.px[i], tz = r.pz[i + 1] - r.pz[i], l = Math.hypot(tx, tz) || 1;
        for (let a = 0; a < l; a += 2) for (let o = -(r.w - 4); o <= r.w - 4; o += 3) { const cx = Math.round(r.px[i] + tx * a / l - tz / l * o), cz = Math.round(r.pz[i] + tz * a / l + tx / l * o), y = Math.round(r.hy[i] + (r.hy[i + 1] - r.hy[i]) * a / l); n++; if (over(L, cx, cz, y + 2, y + 9) >= 0) h++; } } }
    forget(K); if (h) { hit += h; miss(`seed ${seed} at ${x},${z}: ${h} columns of a deck have something in the clear way over them (${was})`); } }
  console.log(`${ON && !hit ? '✓' : '·'} decks at the named places: ${n} columns, with something in the way ${hit}`); }

console.log(bad ? `\n${bad} FAILED` : '\n✓ roadfit'); process.exit(bad ? 1 : 0);

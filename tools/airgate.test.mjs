// A settlement knows the road of its airport and brings a street to it: node tools/airgate.test.mjs
//   SEEDS=n worlds (default 12) · GW=<n> the world version · V=1 lists every road · SEED=<n> SITE=town+river one world
// The road to an airport (Air.road, 38_air.js) starts at the edge of its settlement, as the roads between the settlements end there,
// and the settlement runs a street from its square to the place each road comes in (Roads.into, Edge.gates). The critic of reach
// (tools/critics.test.mjs, 2026-12-03, seed 567378838) could not drive to the airport of city Porto Sole: the way left the streets,
// crossed 122 cells of yards and stopped at a fence. Roads.into had asked for the airport roads round the centre of the settlement
// only, where the box of no such road reaches, so no settlement of any world knew the road of its airport: no gate, no street.
// The rule (AIR_GATE_GW, 35_roads.js): a settlement is asked about every road by its whole extent, whoever lays the road.
// What is checked, for every road of an airport that starts at a settlement within R cells of the home:
//   gate    the road is among the gates of the settlement (Edge.gates)
//   street  a carriageway of the plan (Settle.way) lies within NEAR cells of the place the road comes in
import { game, world, forget } from './critics/lib.mjs';
import { seeds } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const W = await game(), gw = +(process.env.GW || GW), N = +process.env.SEEDS || 12, V = process.env.V, R = 6000, NEAR = 12, MIN = 8, KIND = ['village', 'town', 'city'];
const SITES = [['town', 'river'], ['town'], ['town', 'sea'], ['forest'], ['river'], ['town', 'mount'], ['lake'], ['mount']];
const list = process.env.SEED ? [[+process.env.SEED, (process.env.SITE || 'town+river').split('+')]] : [[567378838, ['town', 'river']], ...seeds(N - 1, 4411).map((s, i) => [s, SITES[(i + 1) % SITES.length]])];
let bad = 0, n = 0, gate = 0, street = 0, far = 0; const fail = m => { bad++; console.log('✗ ' + m); };
for (const [seed, site] of list) {
  let K; try { K = world(W, seed, { spec: { site, gw } }); } catch (e) { fail(`seed ${seed} ${JSON.stringify(site)}: the world threw ${e.message}`); continue; }
  const T = K.T, L = K.L; T.q = 0;
  for (const s of W.Settle.over(T, -R, -R, R, R, [])) {
    if (s.ham) continue;
    for (const r of W.Air.roads(T, s.x - s.R - 100, s.z - s.R - 100, s.x + s.R + 100, s.z + s.R + 100, [])) {
      if (r.a !== s) continue; n++; const x = r.px[0], z = r.pz[0], who = `seed ${seed} ${JSON.stringify(site)}: ${KIND[s.kind]} ${s.name}, the road of its airport ${r.key} from ${Math.round(x)},${Math.round(z)}`;
      const g = W.Edge.gates(T, s).some(g => g.k === 'road' && g.id === String(r.key)); if (g) gate++;
      // the nearest carriageway of the plan to the place the road comes in
      let d = Infinity; try { const P = W.Settle.plan(L, s), vil = s.kind === 0; for (let j = -40; j <= 40; j++) for (let i = -40; i <= 40; i++) { const e = Math.hypot(i, j); if (e < d && W.Settle.way(P, vil, Math.round(x) + i, Math.round(z) + j)) d = e; } }
      catch (e) { fail(`${who}: the plan threw ${e.message}`); continue; }
      if (d <= NEAR) street++; far = Math.max(far, Math.min(d, 99));
      if (V || !g || d > NEAR) console.log(`  ${who}: ${g ? 'a gate' : 'NOT a gate'}, the nearest carriageway ${d === Infinity ? 'over 40' : d.toFixed(1)} cells away`);
    }
  }
  forget(K);
}
console.log(`${list.length} worlds at version ${gw}: ${n} roads of airports start at a settlement; ${gate} are gates of it, a street comes within ${NEAR} cells of ${street} (the furthest ${far.toFixed(1)})`);
if (n < MIN) fail(`too few airport roads to say anything: ${n} (at least ${MIN})`);
if (gate < n) fail(`${n - gate} of ${n} roads of airports are not gates of their settlement`);
if (street < n) fail(`no street comes to ${n - street} of ${n} roads of airports`);
if (bad) { console.log(`airgate: ${bad} failed`); process.exit(1); }
console.log('airgate: ok');

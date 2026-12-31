// A road comes into a settlement at the settlement's level: node tools/gatelevel.test.mjs
//   SEEDS=n worlds (default 10) · GW=<n> the world version · V=1 lists every gate off the level · SEED=<n> SITE=town+mount one world
// A settlement levels its land and paves its streets at one height (s.y), and the end of every road that comes to it is held at that
// height as far as the skirt of the settlement reaches (Xing.pin, Span.prof). The critics of the worlds (tools/critics.test.mjs,
// 2026-12-03) met a wall of 4 cells at the edge of a city of seed 20261129 (3412,1424): the junction of a road with the ring road
// of the city, both inside the streets of the city, had been brought 4 cells under the city by the heights of another junction of that
// road 33 points on (Xplan.fit), the ring dipped to it on a deck, and the earthwork of the road cut the land under the paving of the city.
// The rule (XN_PIN_GW, 35_span.js): where both roads of a junction lie in the streets of a settlement, the ground of the settlement
// decides its height; what holds the roads elsewhere gives way.
// What is checked: the place each road hands over to each settlement (Edge.gates, 39_edge.js) lies within TOL cells of the settlement's
// level. KNOWN names the gates that do not yet and whose cause is another's, by world and road: any other gate fails.
import { game, world, forget } from './critics/lib.mjs';
import { seeds } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const W = await game(), gw = +(process.env.GW || GW), N = +process.env.SEEDS || 10, V = process.env.V, TOL = 1, R = 5000;
// seed 3418645655 town: the roads e2147581953:2147647489 and e2147581953:2147647491 fly over the railway ln2147516416 beside town
// Puerto Lucía and come in 19 and 15 cells above it (one road, 10 cells, before the stations took their places of world version 97)
// (seed 880612074 river+mount is a world named here: the only road of the village of Akurnes, on a shelf 116 cells over its neighbour,
// came in 66 cells under the village until a road was as long as its climb, RD_CLIMB_GW)
// seed 2224388239 river+mount, since gw 155 (a town beside it stands elsewhere, and so does the line between them): the same case, a double line held
// level with Villa Paz 17 points from its gate. The road can be at 97 there, over the line it must be at 109, and under the line there is no room either.
// The cure of both: a crossing a road cannot climb to costs the ROUTE of the line (35_track_route.js)
const KNOWN = ['3418645655 e2147581953:2147647491', '2224388239 e2147581953:2147581955'];
const SITES = [['town', 'mount'], ['town'], ['river'], ['town', 'lake'], ['mount'], ['town', 'sea'], ['forest'], ['town', 'river'], ['lake', 'forest'], ['river', 'mount']];
const list = process.env.SEED ? [[+process.env.SEED, (process.env.SITE || 'town+mount').split('+')]] : [[20261129, ['town', 'mount']], ...seeds(N - 1, 211).map((s, i) => [s, SITES[(i + 1) % SITES.length]]), [880612074, ['river', 'mount']]];
let bad = 0, gates = 0, off = 0; const lines = [], seen = [], fail = m => { bad++; console.log('✗ ' + m); }, KIND = ['village', 'town', 'city'];
for (const [seed, site] of list) {
  let K; try { K = world(W, seed, { spec: { site, gw } }); } catch (e) { fail(`seed ${seed} ${JSON.stringify(site)}: the world threw ${e.message}`); continue; }
  const T = K.T, E = K.G.Edge;
  for (const s of W.Settle.over(T, -R, -R, R, R, [])) {
    if (s.ham) continue; let gs; try { gs = E.gates(T, s); } catch (e) { fail(`seed ${seed} ${JSON.stringify(site)}: the gates of ${s.name} threw ${e.message}`); continue; }
    for (const g of gs) { if (g.k !== 'road') continue; gates++; const d = g.y - s.y; if (Math.abs(d) <= TOL) continue; off++; seen.push(seed + ' ' + g.id);
      lines.push(`  seed ${seed} ${JSON.stringify(site)}: ${KIND[s.kind]} ${s.name} at level ${s.y}: the road ${g.id} (class ${g.c}) comes in at ${Math.round(g.x)},${Math.round(g.z)} ${Math.abs(d).toFixed(1)} cells ${d > 0 ? 'above' : 'below'} it`); }
  }
  forget(K);
}
const fresh = seen.filter(k => !KNOWN.includes(k)), gone = KNOWN.filter(k => !seen.includes(k));
if (V || fresh.length) for (const l of lines) console.log(l);
console.log(`gw ${gw}: ${list.length} worlds, ${gates} gates of roads into settlements, ${off} off the level of the settlement by more than ${TOL} (known: ${KNOWN.length})`);
if (fresh.length) fail(`${fresh.length} roads come into a settlement off its level that are not known: ${fresh.join(', ')}`);
if (!process.env.SEED && !process.env.SEEDS && gw === GW && gone.length) fail(`on the level now, take off KNOWN in tools/gatelevel.test.mjs: ${gone.join(', ')}`);
if (gates < 100 && !process.env.SEED) fail(`only ${gates} gates looked at: the test has lost its worlds`);
console.log(bad ? `FAIL ${bad}` : 'ok   every road comes into its settlement at the settlement\'s level'); process.exit(bad ? 1 : 0);

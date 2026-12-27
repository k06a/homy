// A larger size never costs a city its place: node tools/cityland.test.mjs
//   SEEDS=n worlds (default 30) · V=1 lists every city
// The case (CITY_GW of 34_settle.js): cities were made larger, every one of them was asked for a radius from the upper third of its range, and
// where the land did not take that the search went on with the next kind down: two cities of 24 became a town and a village.
// The rule: the sizes of a kind are tried from the largest down and the last one is the size the place had before (as TOWN_LAND does for towns).
// The test makes the 25 cells round the home of every world at the version before the rule and at the version of now and wants:
//   place  — where a city stood, a city stands;
//   radius — it is not smaller than it was;
//   took   — cities do take the land: half of them and more are larger than they were.
import { game, world, forget } from './critics/lib.mjs';
import { seeds } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const W = await game(), BEFORE = 150, N = +process.env.SEEDS || 30, V = process.env.V;
const SITES = [['town'], ['river'], ['town', 'lake'], ['forest'], ['town', 'sea'], ['river', 'mount'], ['lake', 'forest'], ['mount']], KIND = ['nothing', 'village', 'town', 'city'];
let bad = 0, n = 0, more = 0; const fail = m => { bad++; console.log('✗ ' + m); };
for (const [i, seed] of seeds(N, 4711).entries()) {
  const site = SITES[i % SITES.length], cells = gw => {
    const K = world(W, seed, { spec: { site, gw } }), o = []; K.T.q = 0;
    for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) { const s = W.Settle.cell(K.T, x, z).s; o.push(s ? { at: `${x},${z}`, kind: s.kind, R: s.R, name: s.name } : { at: `${x},${z}`, kind: -1, R: 0, name: '' }); }
    forget(K); return o;
  };
  const was = cells(BEFORE), now = cells(GW);
  was.forEach((a, k) => {
    if (a.kind !== 2) return; n++; const b = now[k], who = `seed ${seed} ${JSON.stringify(site)}: the city ${a.name} of the cell ${a.at}, radius ${a.R}`;
    if (V) console.log(`  ${who} → ${KIND[b.kind + 1]} ${b.name}, radius ${b.R}`);
    if (b.kind < 2) fail(`${who}, is a ${KIND[b.kind + 1]} now (radius ${b.R})`); else if (b.R < a.R) fail(`${who}, is smaller now (radius ${b.R})`); else if (b.R > a.R) more++;
  });
}
if (n < 12 * N / 30) fail(`only ${n} cities in ${N} worlds: the test has lost its places`);
if (more * 2 < n) fail(`${more} of ${n} cities are larger than in world version ${BEFORE}: half and more should take the land`);
console.log(`${bad ? 'FAIL' : 'ok'}: ${n} cities of ${N} worlds, ${bad} lost or smaller, ${more} larger than in world version ${BEFORE}`);
process.exit(bad ? 1 : 0);

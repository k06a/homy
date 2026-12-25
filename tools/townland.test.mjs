// A town takes the land its place offers: node tools/townland.test.mjs
//   SEEDS=n worlds (default 12) · GW=<n> the world version · V=1 lists every place
// The loss (the roomy houses, ROOMY_GW of 49_dwell.js): a house got the room people need, lots of 28 × 27 cells and up, and the same
// ground of a town held 43 % fewer residents (the 46 towns of tools/sport.test.mjs: 14203 → 8119). The decision was to give the towns
// more land rather than more storeys.
// The rule (TOWN_LAND_GW, Settle.geoSite): a cell of the lattice holds one place. A city fills its cell; a town used 336 to 484 cells of
// radius where its cell gives 600 and more. So the size of a town is tried from the largest down and the first the land takes stands;
// the last size tried is the one the town had before the rule, so no town is lost to it.
// The test makes the nine cells round the home of every world at the version before the roomy houses (BEFORE) and at the version of
// now, plans every place and counts its residents (Folk.pop), and wants:
//   cell      — the ground of every place lies inside its cell (the land looks a place up by the cell of the point: Settle.at);
//   least     — no town is smaller than the least a town was before the rule;
//   took      — towns do take the land: a third of them and more stand larger than the largest town of before;
//   towns     — the towns hold the residents they held before the roomy houses, and more;
//   all       — before VERN_GW all places together hold FLOOR of what they held before (a ratchet that only rises: the cities have no land left in
//               their cell, their share comes back when a city may reach over a border of its cell).
//   villages  — since VERN_GW a village is built of the houses of its country, a family to a house. In version 144 blocks of flats stood in
//               nine of these 29 villages, 891 of their 1386 residents lived there (six to 28 to a building, two or three in the rest).
//               One sum would hide a loss of the towns behind the flats of the villages, so each is asked for its own share of what it
//               held before the roomy houses: the villages HAMLET of their 805, the towns and cities together URBAN of their 3872.
import { game, world, forget } from './critics/lib.mjs';
import { seeds } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const W = await game(), gw = +(process.env.GW || GW), N = +process.env.SEEDS || 12, V = process.env.V, G = W.ST_G;
const BEFORE = 110, LEAST = 336, MOST = 484, FLOOR = .95, HAMLET = .85, URBAN = .82, VERN = 145;
const SITES = [['town'], ['river'], ['town', 'lake'], ['forest'], ['town', 'sea'], ['river', 'mount'], ['lake', 'forest'], ['mount']];
const list = seeds(N, 4711).map((s, i) => [s, SITES[i % SITES.length]]), KIND = ['village', 'town', 'city'];
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); };
function census(v) {
  const t = [0, 1, 2].map(() => ({ n: 0, R: 0, bld: 0, pop: 0, big: 0 })); let out = 0, small = 0;
  for (const [seed, site] of list) { const K = world(W, seed, { spec: { site, gw: v } }), T = K.T; T.q = 0;
    for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) { if (W.Settle.kmax(T, gx, gz) < 0) continue; const s = W.Settle.cell(T, gx, gz).s; if (!s) continue;
      const P = W.Settle.plan(K.L, s); P.s = s; const A = W.G.Folk.pop(P, s), q = t[s.kind]; q.n++; q.R += s.R; q.bld += P.bld.length; q.pop += A.length; if (s.kind === 1 && s.R > MOST) q.big++;
      if (V) console.log(`  version ${v} seed ${seed} ${JSON.stringify(site)}: ${KIND[s.kind]} ${s.name} at ${s.x},${s.z}, radius ${s.R}: ${P.bld.length} buildings, ${A.length} residents`);
      if (v !== gw) continue;
      if (s.kind && (s.x - s.R < s.gx * G || s.x + s.R > (s.gx + 1) * G || s.z - s.R < s.gz * G || s.z + s.R > (s.gz + 1) * G)) { out++; fail(`seed ${seed} ${JSON.stringify(site)}: ${KIND[s.kind]} ${s.name} at ${s.x},${s.z} with the radius ${s.R} reaches over a border of its cell ${s.gx},${s.gz}`); }
      if (s.kind === 1 && s.R < LEAST) { small++; fail(`seed ${seed} ${JSON.stringify(site)}: town ${s.name} at ${s.x},${s.z} has the radius ${s.R}: less than the least of a town (${LEAST})`); } }
    forget(K); }
  return { t, all: t[0].pop + t[1].pop + t[2].pop };
}
// World version BEFORE lies below the version floor now (75_seed.js GFLOOR): no build makes it, so its census is the one taken while it
// could be made (these 12 worlds, the day the rule was built): 1784 residents in the towns, 2088 in the cities, 4677 in all places.
const b = { rec: 1, t: [{ pop: 805 }, { pop: 1784 }, { pop: 2088 }], all: 4677 }, a = census(gw), NAMES = [['village', 'villages'], ['town', 'towns'], ['city', 'cities']], row = c => c.t.map((q, k) => `${q.n} ${NAMES[k][q.n === 1 ? 0 : 1]} (radius ${Math.round(q.R / Math.max(1, q.n))}, ${q.bld} buildings, ${q.pop} residents)`).join(', ');
console.log(`  version ${BEFORE} (as recorded): towns ${b.t[1].pop}, cities ${b.t[2].pop}: ${b.all} residents`); console.log(`  version ${gw}: ${row(a)}: ${a.all} residents`);
const T1 = a.t[1];
if (gw >= 117) {
  if (T1.n < 8) fail(`only ${T1.n} towns in these worlds: the test has lost its places`);
  if (T1.big * 3 < T1.n) fail(`${T1.big} of ${T1.n} towns are larger than the largest town of before (radius ${MOST}): a third and more should take the land their cell gives`);
  if (T1.pop < b.t[1].pop) fail(`the towns hold ${T1.pop} residents: fewer than the ${b.t[1].pop} of world version ${BEFORE}, before the roomy houses`);
  const urb = T1.pop + a.t[2].pop, was = b.t[1].pop + b.t[2].pop, vil = a.t[0].pop;
  if (gw >= VERN) {
    if (vil < HAMLET * b.t[0].pop) fail(`the villages hold ${vil} residents: under ${HAMLET} of the ${b.t[0].pop} of world version ${BEFORE} (${(vil / b.t[0].pop).toFixed(3)})`);
    if (urb < URBAN * was) fail(`the towns and cities hold ${urb} residents: under ${URBAN} of the ${was} of world version ${BEFORE} (${(urb / was).toFixed(3)})`);
  } else if (a.all < FLOOR * b.all) fail(`all places hold ${a.all} residents: under ${FLOOR} of the ${b.all} of world version ${BEFORE} (${(a.all / b.all).toFixed(3)})`);
}
console.log(`${bad ? 'FAIL' : 'ok'}: world version ${gw} against ${BEFORE}, ${list.length} worlds of 9 cells: towns ${b.t[1].pop} → ${T1.pop} residents (${T1.big} of ${T1.n} larger than a town was), all places ${b.all} → ${a.all} (${(a.all / b.all).toFixed(3)}), villages ${b.t[0].pop} → ${a.t[0].pop}`);
process.exit(bad ? 1 : 0);

// A bus stop stands at a kerb, never across a street: node tools/busstop.test.mjs
//   SEEDS=n worlds (default 16) · GW=<n> the world version · V=1 lists every stop
// The defect (seed 1950325096, a home by a town in the mountains, found by the reach critic as a wall of glass at 1020,-929): the two
// stops of the avenue of a town stood at fixed places along it, and a stop of a street where its middle cell was pavement. In São Real
// a street 40 cells wide joins the avenue right there: the glass back of the shelter stood across its mouth, and the way to a village
// and to the station ended at it. The rule (STOP_KERB_GW, 34_settle.js): the ground under the shelter of a stop (its posts, glass,
// bench and sign: 5 cells before the stop and 7 after along its street, on its line and 1 behind) holds no carriageway; a stop looks
// along its street for the nearest such place, the two stops of the avenue together, and where none is near there is no stop.
// The same check runs on every world of the critics (tools/critics/towns.mjs, town.stop).
import { game, world, forget } from './critics/lib.mjs';
import { seeds } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const W = await game(), gw = +(process.env.GW || GW), N = +process.env.SEEDS || 16, V = process.env.V, SM = W.SM;
const SITES = [['town'], ['river', 'mount'], ['town', 'lake'], ['forest'], ['town', 'sea'], ['river'], ['lake', 'forest'], ['mount'], ['town', 'mount']];
const list = [[1950325096, ['town', 'mount']], ...seeds(N - 1, 733).map((s, i) => [s, SITES[i % SITES.length]])];
let stops = 0, bad = 0, towns = 0, ave = 0, pairs = 0, lone = 0, fails = 0; const fail = m => { fails++; console.log('✗ ' + m); };
for (const [seed, site] of list) {
  let K; try { K = world(W, seed, { spec: { site, gw } }); } catch (e) { fail(`seed ${seed} ${JSON.stringify(site)}: the world threw ${e.message}`); continue; }
  const T = K.T; T.q = 0; if (T.link === undefined) T.mkLink(); const g0 = Math.floor(T.lx / 2 / W.ST_G), seen = new Set();
  for (let gz = -2; gz <= 1; gz++) for (let gx = g0 - 2; gx <= g0 + 2; gx++) {
    const s = W.Settle.cell(T, gx, gz).s; if (!s || seen.has(s)) continue; seen.add(s); const P = W.Settle.plan(K.L, s), S = P.S, m = P.m, A = (P.stops || []).filter(b => b.ave); towns++;
    for (const b of P.stops || []) { stops++; let on = 0;
      for (let a = -5; a <= 7; a++) for (let d = 0; d <= 1; d++) { const x = b.hz ? b.x + a : b.x + d * b.sg, z = b.hz ? b.z + d * b.sg : b.z + a, i = x - P.ox, j = z - P.oz, v = i >= 0 && j >= 0 && i < S && j < S ? m[j * S + i] : 0; if (v === SM.ROAD || v === SM.LINE) on++; }
      if (V) console.log(`  seed ${seed} ${s.name}: stop at ${b.x},${b.z}${b.ave ? ' (avenue)' : ''}${on ? ' on ' + on + ' cells of a carriageway' : ''}`);
      if (on) { bad++; console.log(`  seed ${seed} ${JSON.stringify(site)}, ${['village', 'town', 'city'][s.kind]} ${s.name}: the shelter of the stop at ${b.x},${b.z}${b.ave ? ' of the avenue' : ''} stands on ${on} cells of a carriageway`); } }
    // the stops of the avenue come in pairs at one place along it, one at each kerb, and the bus net knows the place (P.ave.stops)
    ave += A.length; for (const b of A) { const o = A.find(q => q !== b && q.z === b.z && q.sg === -b.sg); if (!o) lone++; else if (b.sg > 0) pairs++; if (!P.ave || !P.ave.stops.includes(b.z)) fail(`seed ${seed}, ${s.name}: the stop of the avenue at ${b.x},${b.z} is not a place of the bus net (${JSON.stringify(P.ave && P.ave.stops)})`); }
    if (P.ave && P.ave.stops.length !== A.filter(b => b.sg > 0).length) fail(`seed ${seed}, ${s.name}: the bus net knows ${P.ave.stops.length} places of the avenue, ${A.filter(b => b.sg > 0).length} have a shelter`);
  }
  forget(K);
}
console.log(`gw ${gw}: ${list.length} worlds, ${towns} settlements, ${stops} bus stops (${ave} of an avenue in ${pairs} pairs), ${bad} with the shelter on a carriageway`);
if (bad) fail(`${bad} bus stops stand on a carriageway`);
if (lone) fail(`${lone} stops of an avenue have no stop at the other kerb`);
if (!stops || !pairs) fail('the worlds have no bus stops to look at');
console.log(fails ? `FAIL ${fails}` : 'ok   a bus stop stands at a kerb');
process.exit(fails ? 1 : 0);

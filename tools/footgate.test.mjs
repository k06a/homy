// A footpath that comes to a settlement is met by a way of its plan: node tools/footgate.test.mjs
//   SEEDS=n worlds (default 16) · GW=<n> the world version · V=1 lists every gate
// The defect (tools/navi.test.mjs, seed 20261140 ['river'], the footpath between the towns North Harbor and Inverloch): a footpath of the
// network ends 14 cells inside the disc of the settlement it goes to (Roads.clip). A town that grew (34_weave.js) levels only the ground of
// its streets and blocks, and its plan paints nothing off that ground: the path the plan ran on from the gate was painted only on its last
// run of level ground, so between the gate at 887,-1936 and the first street of North Harbor lay 230 cells of land with no way on it. The
// navigator crossed it in a straight line, a walker went through the bushes. A village has brought its footpaths in by a lane since
// VIL_NET_GW (34_vill.js); a town did not.
// The rule (FOOT_IN_GW, 34_weave.js, 34_settle.js): whatever the network brings to the border of a settlement, the settlement takes over
// there. A footpath is brought in like a road: by the cheapest way over the land from its gate to the first street it meets (the search of
// the roads, Weave.grow `way`), the ground is levelled along it, and the plan paints it as a path. The test starts at every gate of kind
// 'foot' (Edge.gates), walks the ways of the plan from there (path, street, sidewalk, square) and wants a street of the town among them.
import { game, world, forget } from './critics/lib.mjs';
import { seeds } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const W = await game(), gw = +(process.env.GW || GW), N = +process.env.SEEDS || 16, V = process.env.V, SM = W.SM;
const SITES = [['river'], ['town'], ['river', 'mount'], ['town', 'lake'], ['forest'], ['town', 'sea'], ['lake', 'forest'], ['mount']];
const list = [[20261140, ['river']], [20261129, ['town']], ...seeds(N - 2, 911).map((s, i) => [s, SITES[i % SITES.length]])];
const WAY = new Set([SM.PATH, SM.ROAD, SM.WALK, SM.LINE, SM.PLAZA]), REACH = 4, KNOWN = +(process.env.KNOWN ?? 0);
let bad = 0, gates = 0, met = 0, towns = 0, far = 0; const fail = m => { bad++; console.log('✗ ' + m); };
// the ways of the plan that hang together with the gate: how many cells, is a street among them, how far the nearest street lies
function walk(P, s, g) {
  const S = P.S, m = P.m, gx = Math.round(g.x - P.ox), gz = Math.round(g.z - P.oz), seen = new Set(), Q = [];
  for (let dz = -REACH; dz <= REACH; dz++) for (let dx = -REACH; dx <= REACH; dx++) { const x = gx + dx, z = gz + dz; if (x < 0 || z < 0 || x >= S || z >= S || !WAY.has(m[z * S + x])) continue; seen.add(z * S + x); Q.push(z * S + x); }
  let street = false;
  for (let h = 0; h < Q.length && Q.length < 4e5; h++) { const q = Q[h], x = q % S, z = (q - x) / S, v = m[q]; if (v === SM.ROAD || v === SM.LINE || s.kind === 0 && h > 300) { street = true; break; }
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Z = z + dz, k = Z * S + X; if (X < 0 || Z < 0 || X >= S || Z >= S || seen.has(k) || !WAY.has(m[k])) continue; seen.add(k); Q.push(k); } }
  let near = 1e9; if (!street) for (let r = 1; r < 400 && near > 1e8; r++) for (let a = 0; a < 64; a++) { const x = Math.round(gx + Math.cos(a / 64 * 6.2832) * r), z = Math.round(gz + Math.sin(a / 64 * 6.2832) * r); if (x >= 0 && z >= 0 && x < S && z < S && (m[z * S + x] === SM.ROAD || s.kind === 0 && m[z * S + x] === SM.PATH)) { near = r; break; } }
  return { street, cells: Q.length, near };
}
for (const [seed, site] of list) {
  const K = world(W, seed, { spec: { site, gw } }), T = K.T; T.q = 0;
  for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) {
    if (W.Settle.kmax(T, gx, gz) < 0) continue; const s = W.Settle.cell(T, gx, gz).s; if (!s) continue;
    const G = W.Edge.gates(T, s).filter(g => g.k === 'foot'); if (!G.length) continue; const P = W.Settle.plan(K.L, s); towns++;
    for (const g of G) { gates++; const r = walk(P, s, g);
      if (r.street) met++; else { if (r.near < 1e8) far = Math.max(far, r.near); (KNOWN ? console.log : fail)(`${KNOWN ? '· ' : ''}seed ${seed} ${JSON.stringify(site)}: ${['village', 'town', 'city'][s.kind]} ${s.name}: the footpath ${g.id} comes to ${Math.round(g.x)},${Math.round(g.z)} and no way of the plan leads on to a street (${r.cells} cells of way at the gate, the nearest street ${r.near > 1e8 ? 'not within 400' : r.near} cells off)`); }
      if (V) console.log(`  seed ${seed} ${s.name} kind ${s.kind} gate ${Math.round(g.x)},${Math.round(g.z)}: ${r.street ? 'met' : 'NOT met'}, ${r.cells} cells walked`); }
  }
  forget(K);
}
const un = gates - met;
if (KNOWN && un > KNOWN) fail(`${un} footpaths end at a settlement with no way on: more than the ${KNOWN} known`);
if (gates < 12) fail(`only ${gates} footpaths come to the settlements of these worlds: the test has lost its places`);
console.log(`${bad ? 'FAIL' : 'ok'}: world version ${gw}, ${list.length} worlds, ${towns} settlements with a footpath, ${gates} footpaths come in, ${met} met by a way to a street, ${un} not${un ? ` (the farthest street ${far} cells from its gate)` : ''}`);
process.exit(bad ? 1 : 0);

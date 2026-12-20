// What the page hangs on a road stays on the page: node tools/rdcache.test.mjs
//   SEEDS=n worlds (default 3) · V=1 prints every world
// A cell of roads travels between threads as plain data (Roads.pack → Roads.take, Facts 'rdc'). The page hangs its own working state on
// the roads it drives along: the lane paths of the traffic (r.tp, Town.rdPath), and on a lane path the set of stream cars already made
// (P.made), the time tables of the paces (P.tt, a Map), the far cars (P.fw). The pack copied all of it, and a Set or a Map copied key by
// key is an empty object. The way it came back to the page: the page makes a cell and shares it with the workers; under a tight
// memory budget the page lets the cell go (Roads.fit) and asks a worker for it again; the worker answers with the copy it was given, and
// the road of that copy carries lane paths whose `made` is `{}`. The traffic of the roads then threw at its first loop over the set,
// eight times in two seconds on a phone, and the system rested (a player's report: riding along a road out of a town).
// The rule: a pack carries what a road IS (its line, heights, ends, junctions). What a thread keeps ON a road to work with it (caches,
// sets of the living, tables) stays behind, and nothing is ever carried as an empty shell of itself.
// What is checked:
//   1. a packed road has no lane paths, whatever the traffic has hung on the road before the pack;
//   2. no Set and no Map goes into a pack as an empty object (a property that cannot be carried is left out);
//   3. the round of the report: page makes and drives → shares → lets go → takes the worker's answer: the traffic of the roads runs
//      with no throw, and every lane path the traffic gets then has a real set of the cars made;
//   4. the pack of a cell is the same data before and after the traffic used its roads (nothing of the page's work leaks into it).
import { game, world, forget } from './critics/lib.mjs';
import { seeds } from './gen/lib.mjs';
const W = await game(), R = W.Roads, Tn = W.G.Town, G = W.ST_G, N = +process.env.SEEDS || 3, V = process.env.V;
const SITES = [['town'], ['town', 'forest'], ['river'], ['town', 'sea']];
const list = [[7906812, ['town', 'forest'], 'tropic'], ...seeds(N - 1, 4411).map((s, i) => [s, SITES[i % SITES.length], 'meadow'])];
let bad = 0, lanes = 0, packed = 0; const fail = m => { bad++; if (bad <= 20) console.log('✗ ' + m); };
const shell = (v, path, seen = new Set()) => {   // the first place in a pack where something that is not plain data sits
  if (v === null || typeof v !== 'object' || ArrayBuffer.isView(v) || seen.has(v)) return null; seen.add(v);
  const tag = Object.prototype.toString.call(v); if (tag !== '[object Object]' && tag !== '[object Array]') return path + ' ' + tag;
  for (const k in v) { const s = shell(v[k], path + '.' + k, seen); if (s) return s; } return null;
};
const sig = m => JSON.stringify(m.roads.map(r => Object.keys(r).sort()));
for (const [seed, site, biome] of list) {
  const K = world(W, seed, { spec: { site, biome, town: 2 } }), T = K.T, L = K.L, id = `seed ${seed} ${JSON.stringify(site)}`;
  Tn.w = L; const Np = T._rn || R.init(T), cells = [];
  for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) cells.push([gx, gz, R.cell(T, Np, gx, gz)]);
  const before = cells.map(c => sig(R.pack(T, c[2])));
  // the traffic of the page uses the roads: lane paths, the set of the cars made, a table of a pace
  const use = r => {
    if (r.rail || r.cls === 5 || r.stub || r.ring || !r.hy) return;
    for (let dir = 0; dir < 2; dir++) for (let lane = 0; lane < Math.max(1, W.RD_CLS[r.cls].ln); lane++) {
      const P = Tn.rdPath(r, dir, lane), Q = Tn.rdQ(P, r, dir, lane); (P.made || (P.made = new Set())).add(7); Tn.rdTab(P, Tn.rdCar(Q, 7)); lanes++;
    }
  };
  for (const c of cells) for (const r of c[2].roads) if (r) { if (!r.hy && !r.rail) try { R.prof(T, Np, r); } catch (e) {} use(r); }
  if (cells[4][2].roads[0]) cells[4][2].roads[0].zs = new Set([1, 2]), cells[4][2].roads[0].zm = new Map([[1, 2]]);
  // 1, 2, 4: the pack after the use
  const packs = cells.map(c => structuredClone(R.pack(T, c[2])));
  packs.forEach((m, i) => {
    packed += m.roads.length;
    for (const r of m.roads) if (r && r.tp) { fail(`${id}: the packed road ${r.key} carries the lane paths of the page's traffic`); break; }
    const s = shell(m.roads, 'roads') || shell(m.isl, 'isl'); if (s) fail(`${id}: cell ${cells[i][0]},${cells[i][1]}: not plain data in the pack at ${s}`);
    for (const r of m.roads) if (r && (r.zs || r.zm)) { fail(`${id}: a Set or a Map of the road ${r.key} went into the pack as ${JSON.stringify(r.zs || r.zm)}`); break; }
    const prof = k => k !== 'hy' && k !== 'fy';   // (heights are made on demand: they may be there now)
    const a = JSON.parse(before[i]).map(k => k.filter(prof).join()), b = JSON.parse(sig(m)).map(k => k.filter(prof).join());
    for (let q = 0; q < a.length; q++) if (a[q] !== b[q]) { fail(`${id}: cell ${cells[i][0]},${cells[i][1]}: the pack of road ${m.roads[q].key} changed after the traffic used it: +[${b[q].split(',').filter(k => !a[q].split(',').includes(k))}]`); break; }
  });
  // 3: the round of the report. A worker takes the cells the page shared, the page lets them go and asks the worker
  T._rn = null; R.init(T); for (let i = 0; i < cells.length; i++) R.take(T, cells[i][0], cells[i][1], packs[i]);
  const back = cells.map(c => structuredClone(R.pack(T, R.cell(T, T._rn, c[0], c[1]))));
  T._rn = Np; for (const c of cells) { const k = R.key(c[0], c[1]), o = Np.cells.get(k); Np.cells.delete(k); Np.cb -= o.nb; } Np.lc = null;
  for (let i = 0; i < cells.length; i++) R.take(T, cells[i][0], cells[i][1], back[i]);
  let got = 0;
  for (const r of R.list(T, -G, -G, 2 * G, 2 * G, 1)) {
    if (r.ring) continue;
    for (let dir = 0; dir < 2; dir++) for (let lane = 0; lane < Math.max(1, W.RD_CLS[r.cls].ln); lane++) {
      const P = Tn.rdPath(r, dir, lane); got++;
      if (P.made && typeof P.made.has !== 'function') { fail(`${id}: road ${r.key}: the set of the cars made on a lane came back as ${JSON.stringify(P.made)}`); dir = lane = 9; }
      else if (P.tt && typeof P.tt.get !== 'function') { fail(`${id}: road ${r.key}: the time tables of a lane came back as ${JSON.stringify(P.tt).slice(0, 40)}`); dir = lane = 9; }
    }
  }
  const p = { x: T.rdx1 > 1e8 ? 0 : T.rdx1 - 30, z: -30 };
  try { W.Walk.p = W.Walk.p || { x: p.x, y: 80, z: p.z }; Tn.rdI = 0; Tn.rdTraffic(p); Tn.rdTraffic(p); } catch (e) { fail(`${id}: the traffic of the roads threw after the round: ${e.message}`); }
  if (V) console.log(`${id}: ${cells.length} cells, ${got} lanes after the round`);
  forget(K);
}
console.log(`${list.length} worlds, ${lanes} lanes used by the traffic, ${packed} packed roads`);
if (lanes < 8) fail(`only ${lanes} lanes met: the test has lost its worlds`);
console.log(bad ? `FAIL ${bad}` : 'ok   the page\'s work on a road stays on the page: a cell that went to a worker and back brings none of it'); process.exit(bad ? 1 : 0);

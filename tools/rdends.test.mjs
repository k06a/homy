// A road carries its ends in the graph from its making: node tools/rdends.test.mjs
//   SEEDS=n worlds (default 4) · V=1 prints every world
// The navigator enters the network at the road nearest to an end of the way (Roads.snap) and goes on from the two graph nodes of that
// road (r.na, r.nb). A road between two settlements names them by its ends. The roads that run on from the open ends of the home
// street have no settlement at their first end: their nodes ('h-1', 'h1') were written onto them as a side effect of another call
// (Roads.local), on the objects the page had made. A cell of roads that comes from a worker (Roads.pack → Roads.take, Facts 'rdc')
// brings its own copies of the roads, and Roads.list answers with them once the cells of the box are there: the copy of such a road
// had no nodes, snap read the settlement of an end that has none and threw. Setting a point on the big map near the end of the home
// street (the way of a taxi, the way of the player) ended in that error on the world of a player's report (seed 12759943).
// The rule: what a road is in the graph is part of the road, set where the road is made, so every copy of it carries the same.
// What is checked:
//   1. the world of the report, cells handed over the way a worker does it before the page asked anything: snap by the end of the
//      home street answers, and a way of a car and of a walker from there is found;
//   2. on every world, every road Roads.list gives (made by the page, and taken from packed cells) that has no settlement at its first
//      end names its nodes already, with no snap run before, and the nodes are places of the graph (Roads.node);
//   3. snap gives the same answer (road, point, distance) on the page's own net and on the net of taken cells, for points all around
//      the home, for a car and for a walker.
import { game, world, forget } from './critics/lib.mjs';
import { seeds } from './gen/lib.mjs';
const W = await game(), R = W.Roads, G = W.ST_G, N = +process.env.SEEDS || 4, V = process.env.V;
const SITES = [['town'], ['town', 'mount'], ['river'], ['town', 'sea']];
const list = [[12759943, ['river', 'sea', 'cliff', 'forest'], [1419, -33]], ...seeds(N - 1, 977).map((s, i) => [s, SITES[i % SITES.length], null])];
let bad = 0, looks = 0, spurs = 0; const fail = m => { bad++; if (bad <= 20) console.log('✗ ' + m); };
const named = (T, r, id) => {
  if (r.ring || r.a) return;
  spurs++;
  if (typeof r.na !== 'string' || typeof r.nb !== 'string') return fail(`${id}: the road ${r.key} (class ${r.cls}) has no settlement at its first end and names no graph nodes (${r.na}, ${r.nb})`);
  if (!R.node(T, r.na) || !R.node(T, r.nb)) fail(`${id}: the nodes of the road ${r.key} (${r.na}, ${r.nb}) are no places of the graph`);
};
for (const [seed, site, at] of list) {
  const K = world(W, seed, { spec: { site, biome: 'meadow', town: 2 } }), T = K.T, id = `seed ${seed} ${JSON.stringify(site)}`;
  const c = at || [T.rdx1 > 1e8 ? 0 : T.rdx1 - 30, -30], B = [c[0] - 1800, c[1] - 1800, c[0] + 1800, c[1] + 1800];
  const pts = []; for (let dz = -900; dz <= 900; dz += 300) for (let dx = -900; dx <= 900; dx += 300) pts.push([c[0] + dx, c[1] + dz]);
  // the page's own net: cells made, packed as a worker packs them, before anything asked for a place in the graph
  let Np = T._rn || R.init(T); const packs = [];
  for (let gz = Math.floor(B[1] / G); gz <= Math.floor(B[3] / G); gz++) for (let gx = Math.floor(B[0] / G); gx <= Math.floor(B[2] / G); gx++) packs.push([gx, gz, structuredClone(R.pack(T, R.cell(T, Np, gx, gz)))]);
  for (const r of R.list(T, ...B, 0)) named(T, r, id + ', page');
  const ask = foot => pts.map(p => { looks++; try { const q = R.snap(T, p[0], p[1], 900, foot); return q ? `${q.r.key} ${q.i.toFixed(3)} ${q.d.toFixed(2)} ${q.r.na} ${q.r.nb}` : 'none'; } catch (e) { return 'threw: ' + e.message; } });
  const own = [ask(0), ask(1)];
  // the net of a page that got every cell from a worker and made none itself
  T._rn = null; R.init(T); for (const [gx, gz, m] of packs) R.take(T, gx, gz, m);
  for (const r of R.list(T, ...B, 0)) named(T, r, id + ', taken');
  const got = [ask(0), ask(1)];
  for (const f of [0, 1]) for (let i = 0; i < pts.length; i++) {
    if (/^threw/.test(got[f][i]) || /^threw/.test(own[f][i])) fail(`${id}: snap at ${pts[i]} (${f ? 'walker' : 'car'}) ${/^threw/.test(got[f][i]) ? 'on taken cells ' + got[f][i] : 'on the page ' + own[f][i]}`);
    else if (got[f][i] !== own[f][i]) fail(`${id}: snap at ${pts[i]} (${f ? 'walker' : 'car'}): the page says "${own[f][i]}", the taken cells "${got[f][i]}"`);
  }
  if (at) for (const car of [1, 0]) for (const to of [[at[0] - 700, at[1] + 40], [at[0] + 900, at[1] - 500]]) {
    try { const o = K.G.Navi.route(K.L, at, to, car); if (!o || !o.pts || o.pts.length < 2) fail(`${id}: no way of a ${car ? 'car' : 'walker'} from ${at} to ${to}`); }
    catch (e) { fail(`${id}: the way of a ${car ? 'car' : 'walker'} from ${at} to ${to} threw: ${e.message}`); }
  }
  if (V) console.log(`${id}: ${packs.length} cells, ${pts.length} points`);
  forget(K);
}
console.log(`${list.length} worlds, ${looks} snaps, ${spurs} roads from the ends of a home street`);
if (spurs < 4) fail(`only ${spurs} roads from the ends of a home street met: the test has lost its worlds`);
console.log(bad ? `FAIL ${bad}` : 'ok   a road names its graph nodes wherever it was made, and snap answers the same on cells of a worker'); process.exit(bad ? 1 : 0);

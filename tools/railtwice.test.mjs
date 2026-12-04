// A road and a railway that cross twice have two crossings: node tools/railtwice.test.mjs      (no build, no browser: the game in a Node vm)
// The rule of worlds since XS_RAIL_GW (src/game/35_span.js Xplan.xs). Two roads that cross again within 160 cells make one junction
// of it, and the planner dropped every crossing nearer than that to one it kept, of a road with a railway too. A level crossing takes
// a road's width of the track, not 160 cells: a loop that turned back in a hairpin crossed its road again 73 cells past their level
// crossing, and there nothing was decided. The two heights met by chance, until the road was moved 4 cells over the rails (seed
// 987654321: the rails critic's rail.lost, a track with no surface under a road's bed for 18 cells).
//   1. the census: in the worlds of the list every place where the lines of a road and a railway cross has a decided crossing
//      within XS_RAIL cells of it;
//   2. the named place: the road and the loop of seed 987654321 at 3968,2913 have a crossing there, and the road lies at the
//      height it was decided at.
// Knobs: V=1 lists every finding, GW=<n> another world version (the rule holds since XS_RAIL_GW: before it the test only counts).
import { game } from './gen/load.mjs';
import { world, forget } from './critics/lib.mjs';
const W = await game(), { Roads, Xing, Xplan, XS_RAIL } = W, E = process.env, V = !!E.V, GW = E.GW ? +E.GW : W.GENV.gw, ON = GW >= W.XS_RAIL_GW;
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }, miss = m => { if (ON) fail(m); else if (V) console.log('  (old world) ' + m); };
const R = 5000, NAMED = [987654321, 'mount', 'e2147647489:2147713026', 'ln2147516416', 3968, 2913];
const at = (r, i) => { const a = Math.max(0, Math.min(r.n - 2, Math.floor(i))), f = i - a; return r.hy[a] * (1 - f) + r.hy[a + 1] * f; };
let all = 0, lost = 0;
for (const [seed, site] of [[987654321, 'mount'], [20261129], [4242], [123456, 'town']]) {
  const K = world(W, seed, { spec: Object.assign({ gw: GW }, site ? { site: [site] } : {}) }), { T } = K; T.q = 0; T.at(0, 0); const N = T._rn || Roads.init(T);
  const A = Roads.all(T, N, -R, -R, R, R).roads, rails = A.filter(r => r.rail), roads = A.filter(r => !r.rail && r.cls <= 4 && !r.ring); let n = 0, l = 0, first = '', named = false;
  for (const r of rails) for (const o of roads) { if (o.x1 < r.x0 || o.x0 > r.x1 || o.z1 < r.z0 || o.z0 > r.z1) continue; const raw = []; Roads.cross(r, o, raw); if (!raw.length) continue;
    const L = Xing.pair(T, N, r, o);
    // 1. every place the two lines cross is a crossing or lies at one
    for (let q = 0; q < raw.length; q += 3) { const x = raw[q + 1], z = raw[q + 2]; n++; if (L.some(j => Math.hypot(j.x - x, j.z - z) < XS_RAIL)) continue; l++; if (!first) first = `track ${r.key} and road ${o.key} (class ${o.cls}) cross at ${x},${z}, the nearest crossing decided for them is ${Math.round(Math.min(...L.map(j => Math.hypot(j.x - x, j.z - z))))} cells away`; }
    // 2. the named place
    if (seed === NAMED[0] && String(o.key) === NAMED[2] && String(r.key) === NAMED[3]) { named = true; const j = L.find(j => Math.hypot(j.x - NAMED[4], j.z - NAMED[5]) < 16);
      if (!j) miss(`seed ${seed}: the road ${o.key} and the track ${r.key} have no crossing decided at ${NAMED[4]},${NAMED[5]}`);
      else { const yo = j.A === o ? j.yA : j.yB, io = j.A === o ? j.iA : j.iB, h = at(o, io);
        if (Math.abs(h - yo) > 1) miss(`seed ${seed}: the road ${o.key} lies at ${h.toFixed(1)} at its crossing at ${NAMED[4]},${NAMED[5]}, decided at ${yo.toFixed(1)}`);
        else if (V) console.log(`  seed ${seed}: the road ${o.key} crosses the track ${r.key} at ${NAMED[4]},${NAMED[5]} at ${h.toFixed(1)}, ${j.lc ? 'on the level' : 'apart'} (decided ${yo.toFixed(1)})`); } }
  }
  if (seed === NAMED[0] && !named && ON) { if (V) console.log(`  seed ${seed}: the track ${NAMED[3]} does not cross the road ${NAMED[2]} any more (the place is tried no longer)`); }
  all += n; lost += l;
  if (l) miss(`seed ${seed}: ${l} of ${n} places where a road and a railway cross have no crossing decided: ${first}`); else if (V) console.log(`  seed ${seed}: ${n} places where a road and a railway cross, each with its crossing`);
  forget(K);
}
console.log(`  ${all} places where a road and a railway cross, ${lost} of them with no crossing decided`);
if (ON && !all) fail('no road crosses a railway in the worlds of the list: the rule is not tried');
console.log(bad ? `\n${bad} FAILED` : '\n✓ railtwice'); process.exit(bad ? 1 : 0);

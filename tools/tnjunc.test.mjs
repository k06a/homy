// A tunnel begins outside the junction of its road: node tools/tnjunc.test.mjs      (no build, no browser: the game in a Node vm)
// The rule of worlds since TN_JUNC_GW (src/game/35_tunnel.js Tunnel.mark). The tunnel of a road was marked wherever the natural land
// lies far over the road, and nobody asked what else is built there. A road that meets the ring of its city under a mountain has a
// roundabout in an open cutting, and its tunnel began 61 cells from the middle of a roundabout whose ring runs at 66: the wall between
// the two tubes and the lining of the mouth stood across the ring (seed 2224388239 river + mount at -2212,-3408: a wall of concrete
// 28 cells high on the roundabout, the city of Bir Rimal and its station cut off). Since this version a road has no tunnel point
// inside what a junction at its level holds of it: the mouth stands past the junction, the road between is in the cutting.
//   1. the census: in the worlds of the list no road has a tunnel point inside the hold of a level junction;
//   2. the named place: the ring of the roundabout of seed 2224388239 is clear on the real blocks all the way round.
// Knobs: V=1 lists every finding, GW=<n> another world version (the rule holds since TN_JUNC_GW: before it the test only counts).
import { game } from './gen/load.mjs';
import { world, forget } from './critics/lib.mjs';
const W = await game(), { Roads, Xing } = W, E = process.env, V = !!E.V, GW = E.GW ? +E.GW : W.GENV.gw, ON = true;
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }, miss = m => { if (ON) fail(m); else if (V) console.log('  (old world) ' + m); };
const R = 5000, WORLDS = [[2224388239, 'river', 'mount'], [4242, 'river', 'mount'], [3477181103, 'river', 'mount'], [1433777947, 'mount'], [880612074, 'river', 'mount'], [20261129, 'town', 'mount']];
// (the ring is named by its place: the key of a junction carries the cell it was found at, which moves by a cell with any gate that moves
// the line of its road, and the name went with it once: the ring nearest to the place within NEAR cells is the one)
const NEAR = 48, near = (roads, [x, z]) => roads.filter(r => /:o0$/.test(String(r.key))).map(r => [(m => m ? Math.hypot(+m[1] - x, +m[2] - z) : 1e9)(/@(-?\d+),(-?\d+):o0$/.exec(String(r.key))), r]).filter(e => e[0] <= NEAR).sort((a, b) => a[0] - b[0]).map(e => e[1])[0];
// (and it is looked at in the last world version that has it: a later one laid its cities and roads anew, NAMED_GW)
const NAMED_GW = Math.min(GW, 150);
const NAMED = { 2224388239: { ring: [-2215, -3476], what: 'the roundabout of the road to Bir Rimal and the ring of the city, under the mountain' } };
let holds = 0, shut = 0, tuns = 0;
for (const [seed, ...site] of WORLDS) {
  const K = world(W, seed, { spec: Object.assign({ gw: GW }, site.length ? { site } : {}) }), { T, L } = K; T.q = 0; T.at(0, 0); const N = T._rn || Roads.init(T), roads = Roads.all(T, N, -R, -R, R, R).roads;
  let n = 0, s = 0, t = 0, first = '';
  for (const r of roads) { if (r.rail || r.cls > 4) continue; if (r.tn) t += r.tns.length; for (const h of Xing.holds(T, N, r)) { const j = h.j; if (j.far || j.up >= 0) continue; n++; let c = 0;
    if (r.tn) for (let i = Math.max(0, Math.ceil(h.c - h.k - .5)); i <= Math.min(r.n - 1, Math.floor(h.c + h.k + .5)); i++) if (r.tn[i]) c++;
    if (c) { s++; const m = `road ${r.key} (class ${r.cls}) has ${c} tunnel points inside its junction at ${Math.round(j.x)},${Math.round(j.z)} (${h.k.toFixed(1)} points to either side of its point ${h.c.toFixed(1)})`; if (!first) first = m; if (V) console.log('    ' + m); } } }
  // 2. the named ring on the real blocks: a bus (13 cells) over its axis and both its lanes, and its surface where the ring is
  const nm = NAMED[seed]; if (nm) { const o = GW === NAMED_GW ? null : world(W, seed, { spec: Object.assign({ gw: NAMED_GW }, site.length ? { site } : {}) }), L = (o || K).L, lines = o ? (o.T.q = 0, o.T.at(0, 0), Roads.all(o.T, o.T._rn || Roads.init(o.T), -R, -R, R, R).roads) : roads, r = near(lines, nm.ring); if (!r) fail(`seed ${seed}: the named ring at ${nm.ring} is not in the world`); else { let wall = 0, hole = 0, at = '';
    for (let i = 0; i + 1 < r.n; i++) for (let u = 0; u < 1; u += .25) { const dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], d = Math.hypot(dx, dz) || 1, y = Math.floor(r.hy[i] + (r.hy[i + 1] - r.hy[i]) * u);
      for (const l of [-4, 0, 4]) { const X = Math.round(r.px[i] + dx * u - dz / d * l), Z = Math.round(r.pz[i] + dz * u + dx / d * l); if (!L.get(X, y - 1, Z) && !L.get(X, y - 2, Z)) hole++; for (let Y = y + 1; Y <= y + 13; Y++) if (L.get(X, Y, Z)) { wall++; if (!at) at = `${X},${Y},${Z}`; } } }
    if (wall || hole) miss(`seed ${seed}: ${nm.what}: ${wall} blocks in the 13 cells over its ring${at ? ', the first at ' + at : ''}, ${hole} columns with no surface`); else if (V) console.log(`  seed ${seed}: ${nm.what}: the ring is clear all the way round`); } if (o) forget(o); }
  holds += n; shut += s; tuns += t;
  if (s) miss(`seed ${seed}: ${s} of ${n} level junctions have a tunnel inside: ${first}`); else if (V) console.log(`  seed ${seed}: ${n} level junctions of roads, none with a tunnel inside, ${t} road tunnels`);
  forget(K);
}
console.log(`  ${holds} level junctions of roads, ${shut} with a tunnel inside; ${tuns} road tunnels`);
if (ON && !tuns) fail('no road tunnel in the worlds of the list: the rule is not tried');
console.log(bad ? `\n${bad} FAILED` : '\n✓ tnjunc'); process.exit(bad ? 1 : 0);

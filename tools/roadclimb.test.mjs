// A road is as long as its climb: node tools/roadclimb.test.mjs      (no build, no browser: the game in a Node vm)
// The rule of worlds since RD_CLIMB_GW (src/game/35_roads.js Roads.short, Roads.climb). The line of a road was bent on the coarse
// relief alone, and nothing asked whether a road of its class gains the height of its place on it. A track 528 cells long to a
// village 116 cells over its neighbour (a track climbs 1 in 6: 696 cells) kept its slope and came in 35 cells under the village:
// a wall across the only road of Akurnes (seed 880612074; 18 of 1966 gates of 40 worlds lay off their settlement's level).
//   1. the census: in the worlds of the list no line of a track or of a road with a lane each way is too short for its climb
//      (Roads.short: the free profile of the line breaks the slope of its class by no more than RD_CL_TOL a step);
//   2. the named roads come into their two places at the levels of the places, keep the slope of their class and bend no
//      tighter than a bus turns;
//   3. every line the search laid in these worlds bends no tighter than a bus turns (a hairpin is one a bus takes) and does not
//      cross itself (the search keeps within 90° of the way to its goal: it winds, it never loops).
// Knobs: V=1 lists every finding, GW=<n> another world version (the rule holds since RD_CLIMB_GW: before it the test only counts).
import { game } from './gen/load.mjs';
import { world, forget } from './critics/lib.mjs';
const W = await game(), { Roads, RD_CLS, RD_CL_TOL, KIN_R } = W, E = process.env, V = !!E.V, GW = E.GW ? +E.GW : W.GENV.gw, ON = GW >= W.RD_CLIMB_GW;
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }, miss = m => { if (ON) fail(m); else if (V) console.log('  (old world) ' + m); };
const R = 5000, TOL = 1.5, WORLDS = [[880612074], [1532667026, 'forest'], [1188258139, 'mount'], [3477181103, 'river', 'mount']];
const NAMED = { 880612074: ['e2147581953:2147647489'], 1532667026: ['e2147516413:2147516414'], 1188258139: ['e2147581950:2147647486'], 3477181103: ['e2147385344:2147385345'] };
// the tightest bend of a line (the radius of the circle through three points in a row, as the roads critic measures it) and its steepest step off a deck
const bend = r => { let m = 1e9; for (let i = 1; i + 1 < r.n; i++) { const ux = r.px[i] - r.px[i - 1], uz = r.pz[i] - r.pz[i - 1], vx = r.px[i + 1] - r.px[i], vz = r.pz[i + 1] - r.pz[i], cr = Math.abs(ux * vz - uz * vx); if (cr > 1e-6) m = Math.min(m, Math.hypot(ux, uz) * Math.hypot(vx, vz) * Math.hypot(ux + vx, uz + vz) / (2 * cr)); } return m; };
const grade = r => { let m = 0; for (let i = 0; i + 1 < r.n; i++) if (!(r.br && (r.br[i] || r.br[i + 1]))) m = Math.max(m, Math.abs(r.hy[i + 1] - r.hy[i]) / (Math.hypot(r.px[i + 1] - r.px[i], r.pz[i + 1] - r.pz[i]) || 1)); return m; };
// does a line cross itself (two of its pieces that are not neighbours)
const cross = r => { const n = r.n, s = (ax, az, bx, bz, cx, cz) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  for (let i = 0; i + 1 < n; i++) for (let j = i + 2; j + 1 < n; j++) { const a = s(r.px[i], r.pz[i], r.px[i + 1], r.pz[i + 1], r.px[j], r.pz[j]), b = s(r.px[i], r.pz[i], r.px[i + 1], r.pz[i + 1], r.px[j + 1], r.pz[j + 1]), c = s(r.px[j], r.pz[j], r.px[j + 1], r.pz[j + 1], r.px[i], r.pz[i]), d = s(r.px[j], r.pz[j], r.px[j + 1], r.pz[j + 1], r.px[i + 1], r.pz[i + 1]); if (a * b < 0 && c * d < 0) return [Math.round(r.px[i]), Math.round(r.pz[i])]; }
  return null; };
let lines = 0, short = 0, laid = 0;
for (const [seed, ...site] of WORLDS) {
  const K = world(W, seed, { spec: Object.assign({ gw: GW }, site.length ? { site } : {}) }), { T } = K; T.q = 0; T.at(0, 0); const N = T._rn || Roads.init(T), want = new Set(NAMED[seed] || []);
  let n = 0, s = 0, first = '';
  for (const r of Roads.all(T, N, -R, -R, R, R).roads) { if (r.cls > 2 || r.rail || r.ramp || r.ring || !r.a || !r.b) continue; n++;
    // 1. the line is as long as its climb
    const d = Roads.short(T, r); if (d > RD_CL_TOL) { s++; if (!first) first = `the line of road ${r.key} (class ${r.cls}, ${r.a.name} at ${r.a.y} to ${r.b.name} at ${r.b.y}, ${(r.n - 1) * 16} cells) breaks the slope of its class by ${d.toFixed(1)} cells a step`; }
    // 3. a searched line is one a bus takes
    if (r.climb) { laid++; const b = bend(r), x = cross(r); if (x) fail(`seed ${seed}: the searched line of road ${r.key} crosses itself at ${x}`); if (b < KIN_R) fail(`seed ${seed}: the searched line of road ${r.key} bends at a radius of ${b.toFixed(0)} cells, a bus turns at ${KIN_R}`); else if (V) console.log(`  seed ${seed}: road ${r.key} (class ${r.cls}) ${r.a.name} to ${r.b.name} is searched: ${(r.n - 1) * 16} cells, its tightest bend ${b.toFixed(0)}`); }
    // 2. the named roads
    if (!want.delete(String(r.key))) continue; const C = RD_CLS[r.cls], e0 = r.fk && r.fk[0] ? 0 : r.hy[0] - r.a.y, e1 = r.fk && r.fk[1] ? 0 : r.hy[r.n - 1] - r.b.y, g = grade(r), b = bend(r);
    if (Math.abs(e0) > TOL) miss(`seed ${seed}: road ${r.key} comes into ${r.a.name} ${Math.abs(e0).toFixed(1)} cells ${e0 > 0 ? 'above' : 'below'} its level`);
    if (Math.abs(e1) > TOL) miss(`seed ${seed}: road ${r.key} comes into ${r.b.name} ${Math.abs(e1).toFixed(1)} cells ${e1 > 0 ? 'above' : 'below'} its level`);
    if (g > C.sl * 1.25 + .01) miss(`seed ${seed}: road ${r.key} climbs 1 in ${(1 / g).toFixed(1)}, its class 1 in ${Math.round(1 / C.sl)}`);
    if (b < KIN_R) miss(`seed ${seed}: road ${r.key} bends at a radius of ${b.toFixed(0)} cells, a bus turns at ${KIN_R}`);
    if (V) console.log(`  seed ${seed}: road ${r.key} (class ${r.cls}) ${r.a.name} at ${r.a.y} to ${r.b.name} at ${r.b.y}: ${(r.n - 1) * 16} cells, ends ${e0.toFixed(1)} and ${e1.toFixed(1)} off, steepest 1 in ${(1 / g).toFixed(1)}, tightest bend ${b.toFixed(0)}`);
  }
  for (const k of want) fail(`seed ${seed}: the named road ${k} is not in the world`);
  lines += n; short += s;
  if (s) miss(`seed ${seed}: ${s} of ${n} lines of tracks and roads are too short for their climb: ${first}`); else if (V) console.log(`  seed ${seed}: ${n} lines of tracks and roads, each as long as its climb`);
  forget(K);
}
console.log(`  ${lines} lines of tracks and roads, ${short} too short for their climb, ${laid} laid by the search`);
if (ON && !laid) fail('the search laid no line in the worlds of the list: the rule is not tried');
console.log(bad ? `\n${bad} FAILED` : '\n✓ roadclimb'); process.exit(bad ? 1 : 0);

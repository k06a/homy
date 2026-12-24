// A road is as long as its climb: node tools/roadclimb.test.mjs      (no build, no browser: the game in a Node vm)
// The rule of worlds since RD_CLIMB_GW (src/game/35_roads.js Roads.short, Roads.climb). The line of a road was bent on the coarse
// relief alone, and nothing asked whether a road of its class gains the height of its place on it. A track 528 cells long to a
// village 116 cells over its neighbour (a track climbs 1 in 6: 696 cells) kept its slope and came in 35 cells under the village:
// a wall across the only road of Akurnes (seed 880612074; 20 of 1960 gates of 40 worlds lay off their settlement's level).
//   1. the census: in the worlds of the list no line of a road between two places is too short for its climb
//      (Roads.short: the free profile of the line breaks the slope of its class by no more than RD_CL_TOL a step);
//   2. the named roads come into their two places at the levels of the places, keep the slope of their class and bend no
//      tighter than a bus turns;
//   3. every line the search laid in these worlds bends no tighter than a bus turns (a hairpin is one a bus takes) and does not
//      cross itself (the search keeps within 90° of the way to its goal: it winds, it never loops).
//   4. the crossings (worlds since XS_REACH_GW, src/game/35_span.js Xplan.reach): every crossing of two roads in these worlds is
//      held at heights both roads can have from the grounds of their places (Xing.cone). The track of Santa Sole, a village 92
//      cells over its valley, was planned under a motorway 25 points on and came out of the village 42 cells under it.
// Knobs: V=1 lists every finding, GW=<n> another world version (the rule holds since RD_CLIMB_GW: before it the test only counts).
import { game } from './gen/load.mjs';
import { world, forget } from './critics/lib.mjs';
const W = await game(), { Roads, Xing, RD_CLS, RD_CL_TOL, KIN_R } = W, E = process.env, V = !!E.V, GW = E.GW ? +E.GW : W.GENV.gw, ON = true;
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }, miss = m => { if (ON) fail(m); else if (V) console.log('  (old world) ' + m); };
const R = 5000, TOL = 1.5, WORLDS = [[880612074], [1532667026, 'forest'], [1188258139, 'mount'], [3477181103, 'river', 'mount'], [20261129, 'town', 'mount']];
const NAMED = { 20261129: ['e2147647488:2147713024'], 880612074: ['e2147581953:2147647489'], 1532667026: ['e2147581949:2147516414', 'e2147516414:2147581951'], 1188258139: ['e2147581950:2147647486'], 3477181103: ['e2147385346:2147450882', 'e2147385346:2147385347'] };
// (a road is named by the cells of its two places. The villages at cell 0,-3 of seed 1532667026 and at -2,1 of seed 3477181103 are no
// more since towns take more land, and their roads went with them: in the first world another steep road of the same neighbour is
// named in its stead, Monte Velha at 66 to Sun Park at 185; the second keeps the two roads of Santa Sole)
// the tightest bend of a line (the radius of the circle through three points in a row, as the roads critic measures it) and its steepest step off a deck
const bend = r => { let m = 1e9; for (let i = 1; i + 1 < r.n; i++) { const ux = r.px[i] - r.px[i - 1], uz = r.pz[i] - r.pz[i - 1], vx = r.px[i + 1] - r.px[i], vz = r.pz[i + 1] - r.pz[i], cr = Math.abs(ux * vz - uz * vx); if (cr > 1e-6) m = Math.min(m, Math.hypot(ux, uz) * Math.hypot(vx, vz) * Math.hypot(ux + vx, uz + vz) / (2 * cr)); } return m; };
const grade = r => { let m = 0; for (let i = 0; i + 1 < r.n; i++) if (!(r.br && (r.br[i] || r.br[i + 1]))) m = Math.max(m, Math.abs(r.hy[i + 1] - r.hy[i]) / (Math.hypot(r.px[i + 1] - r.px[i], r.pz[i + 1] - r.pz[i]) || 1)); return m; };
// does a line cross itself (two of its pieces that are not neighbours)
const cross = r => { const n = r.n, s = (ax, az, bx, bz, cx, cz) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  for (let i = 0; i + 1 < n; i++) for (let j = i + 2; j + 1 < n; j++) { const a = s(r.px[i], r.pz[i], r.px[i + 1], r.pz[i + 1], r.px[j], r.pz[j]), b = s(r.px[i], r.pz[i], r.px[i + 1], r.pz[i + 1], r.px[j + 1], r.pz[j + 1]), c = s(r.px[j], r.pz[j], r.px[j + 1], r.pz[j + 1], r.px[i], r.pz[i]), d = s(r.px[j], r.pz[j], r.px[j + 1], r.pz[j + 1], r.px[i + 1], r.pz[i + 1]); if (a * b < 0 && c * d < 0) return [Math.round(r.px[i]), Math.round(r.pz[i])]; }
  return null; };
// RAIL: the named roads that a railway holds at a height the road cannot have from its two places (Xing.cone past the flat of the hold):
// the line of the road is long enough, the railway crosses it where no arrangement fits. The class is the railways' (a track crosses a
// road only where the road can carry the crossing); the count may only fall.
//   none today. (Seed 1188258139 mount: the road from Granvik (124) to Coalfield (159) went over the double track ln2147516415 at
//   3085,-2835 on a deck held at 149.6, where from Granvik it reached 140.9 only: the railways' later rules took the hold away.)
const RAIL = 0;
let lines = 0, short = 0, laid = 0, xs = 0, xo = 0, held = 0;
for (const [seed, ...site] of WORLDS) {
  const K = world(W, seed, { spec: Object.assign({ gw: GW }, site.length ? { site } : {}) }), { T } = K; T.q = 0; T.at(0, 0); const N = T._rn || Roads.init(T), want = new Set(NAMED[seed] || []);
  let n = 0, s = 0, first = '';
  const ALL = Roads.all(T, N, -R, -R, R, R).roads;
  for (const r of ALL) { if (r.cls > 4 || r.rail || r.ramp || r.ring || !r.a || !r.b) continue; n++;
    // 1. the line is as long as its climb
    const d = Roads.short(T, r); if (d > RD_CL_TOL) { s++; if (!first) first = `the line of road ${r.key} (class ${r.cls}, ${r.a.name} at ${r.a.y} to ${r.b.name} at ${r.b.y}, ${(r.n - 1) * 16} cells) breaks the slope of its class by ${d.toFixed(1)} cells a step`; }
    // 3. a searched line is one a bus takes
    if (r.climb) { laid++; const b = bend(r), x = cross(r); if (x) fail(`seed ${seed}: the searched line of road ${r.key} crosses itself at ${x}`); if (b < KIN_R) fail(`seed ${seed}: the searched line of road ${r.key} bends at a radius of ${b.toFixed(0)} cells, a bus turns at ${KIN_R}`); else if (V) console.log(`  seed ${seed}: road ${r.key} (class ${r.cls}) ${r.a.name} to ${r.b.name} is searched: ${(r.n - 1) * 16} cells, its tightest bend ${b.toFixed(0)}`); }
    // 2. the named roads
    if (!want.delete(String(r.key))) continue;
    { const h = Xing.holds(T, N, r).find(h => !h.j.far && (h.j.A.rail || h.j.B.rail) && (c => !c || h.y < c.lo - TOL || h.y > c.hi + TOL)(Xing.cone(r, h.c, h.k)));
      if (h) { held++; const c = Xing.cone(r, h.c, h.k), o = h.j.A.rail ? h.j.A : h.j.B, can = c ? `can be between ${c.lo.toFixed(1)} and ${c.hi.toFixed(1)} there` : `has no height it can keep over the ${h.k.toFixed(1)} points of the hold to either side`;
        if (V || held > RAIL) console.log(`  seed ${seed}: road ${r.key} (${r.a.name} to ${r.b.name}) is held at ${h.y.toFixed(1)} by the railway ${o.key} at ${Math.round(h.j.x)},${Math.round(h.j.z)}, and ${can}`); continue; } }
    const C = RD_CLS[r.cls], e0 = r.fk && r.fk[0] ? 0 : r.hy[0] - r.a.y, e1 = r.fk && r.fk[1] ? 0 : r.hy[r.n - 1] - r.b.y, g = grade(r), b = bend(r);
    if (Math.abs(e0) > TOL) miss(`seed ${seed}: road ${r.key} comes into ${r.a.name} ${Math.abs(e0).toFixed(1)} cells ${e0 > 0 ? 'above' : 'below'} its level`);
    if (Math.abs(e1) > TOL) miss(`seed ${seed}: road ${r.key} comes into ${r.b.name} ${Math.abs(e1).toFixed(1)} cells ${e1 > 0 ? 'above' : 'below'} its level`);
    if (g > C.sl * 1.25 + .01) miss(`seed ${seed}: road ${r.key} climbs 1 in ${(1 / g).toFixed(1)}, its class 1 in ${Math.round(1 / C.sl)}`);
    if (b < KIN_R) miss(`seed ${seed}: road ${r.key} bends at a radius of ${b.toFixed(0)} cells, a bus turns at ${KIN_R}`);
    if (V) console.log(`  seed ${seed}: road ${r.key} (class ${r.cls}) ${r.a.name} at ${r.a.y} to ${r.b.name} at ${r.b.y}: ${(r.n - 1) * 16} cells, ends ${e0.toFixed(1)} and ${e1.toFixed(1)} off, steepest 1 in ${(1 / g).toFixed(1)}, tightest bend ${b.toFixed(0)}`);
  }
  for (const k of want) fail(`seed ${seed}: the named road ${k} is not in the world`);
  // 4. a crossing is held where its two roads can be
  { const M = ALL.filter(r => !r.rail && !r.ramp && r.cls <= 4); let x = 0, o = 0, f1 = '';
    for (let a = 0; a < M.length; a++) for (let b = a + 1; b < M.length; b++) { const A = M[a], B = M[b]; if (A.x1 < B.x0 || A.x0 > B.x1 || A.z1 < B.z0 || A.z0 > B.z1) continue;
      for (const j of Xing.pair(T, N, A, B)) { if (j.sg || j.far) continue; x++; const sm = Math.max(.42, j.sn), cs = Math.sqrt(Math.max(0, 1 - j.sn * j.sn));
        for (const [P, i, y, O] of [[j.A, j.iA, j.yA, j.B], [j.B, j.iB, j.yB, j.A]]) { const wP = RD_CLS[P.ring ? 3 : P.cls].w, wO = RD_CLS[O.ring ? 3 : O.cls].w, c = Xing.cone(P, i, (wO + wP * cs + 6) / sm / 16); if (!c || y >= c.lo - TOL && y <= c.hi + TOL) continue;
          o++; if (!f1) f1 = `road ${P.key} (class ${P.cls}) is held at ${y.toFixed(1)} where it crosses ${O.key} at ${Math.round(j.x)},${Math.round(j.z)}, and can be between ${c.lo.toFixed(1)} and ${c.hi.toFixed(1)} there`; } } }
    xs += x; xo += o; if (o) miss(`seed ${seed}: ${o} holds of ${x} crossings lie where their road cannot be: ${f1}`); else if (V) console.log(`  seed ${seed}: ${x} crossings of roads, each held where its two roads can be`); }
  lines += n; short += s;
  if (s) miss(`seed ${seed}: ${s} of ${n} lines of roads are too short for their climb: ${first}`); else if (V) console.log(`  seed ${seed}: ${n} lines of roads, each as long as its climb`);
  forget(K);
}
console.log(`  ${lines} lines of roads, ${short} too short for their climb, ${laid} laid by the search; ${xs} crossings of roads, ${xo} holds where the road cannot be; ${held} named roads held by a railway where they cannot be (known: ${RAIL})`);
if (ON && !laid) fail('the search laid no line in the worlds of the list: the rule is not tried');
if (ON && held > RAIL) fail(`${held} named roads are held by a railway where they cannot be, ${RAIL} known`);
if (ON && held < RAIL) fail(`fewer named roads held by a railway than known (${held} of ${RAIL}): lower RAIL in tools/roadclimb.test.mjs`);
console.log(bad ? `\n${bad} FAILED` : '\n✓ roadclimb'); process.exit(bad ? 1 : 0);

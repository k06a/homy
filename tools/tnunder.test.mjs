// A tunnel is bored under a deck that clears it: node tools/tnunder.test.mjs      (no build, no browser: the game in a Node vm)
// The rule of worlds since TN_UNDER_GW (src/game/35_span.js Span.apply). A column took one of the two: "a deck over the point wins
// over a tunnel under it", whatever lay between them. A motorway in its tunnel 39 cells under the bridge of a railway, 80 under
// the bridge of the home road and 73 under a footbridge was left unbored in the columns of the three decks: three walls of rock
// across one tunnel, each as wide as the bridge over it (seed 4242, river + mount: the way of a car to San Azzurro stopped at a
// stone wall in it). Since this version both are built wherever the bore has room under the deck and under the land its
// piers stand on (the crown is cut flat where a deck is near), and the deck takes the column only where a bus would not pass.
//   1. the census: in the worlds of the list every inner point of a road's tunnel has its bore in the columns of its axis and of
//      the middles of its tubes;
//   2. the named places: the motorway of seed 4242 under the three bridges is open on the real blocks (air over its floor in both
//      tubes) and the three bridges stand over it as before;
//   3. the seam of a tunnel and the bridge its own road comes out onto: a road is one thing in a column, its tunnel up to the middle
//      of the step and its deck from there. The list of decks over a column held the deck of the road's own next step, and that
//      deck took the column from the tunnel while the land of the mountain's side stood over it: half a step with neither a bore
//      nor a deck, a lump of rock across the carriageway at the mouth (seed 2071191325 town + mount at 501,3596, a motorway onto
//      its viaduct; first met in seed 2224388239 river + mount at 2247,3022, a lump 6 cells high, before the routes of the
//      railways moved the bridge there). In the census every column of such a seam is the tunnel's or the deck's, and the named
//      mouths are open on the real blocks.
// Knobs: V=1 lists every finding, GW=<n> another world version (the rule holds since TN_UNDER_GW: before it the test only counts).
import { game } from './gen/load.mjs';
import { world, forget } from './critics/lib.mjs';
const W = await game(), { Roads, RD_CLS, TN_WK, TN_HS, TN_SLAB } = W, E = process.env, V = !!E.V, GW = E.GW ? +E.GW : W.GENV.gw, ON = true;
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }, miss = m => { if (ON) fail(m); else if (V) console.log('  (old world) ' + m); };
const R = 5000, WORLDS = [[4242, 'river', 'mount'], [2224388239, 'river', 'mount'], [880612074, 'river', 'mount'], [20261129, 'town', 'mount'], [1188258139, 'mount'], [3477181103, 'river', 'mount'], [2071191325, 'town', 'mount']];
const MOUTH = { 2224388239: { key: 'e2147581953:2147581955', at: [[2282, 3021, 'the mouth onto the bridge over the railway']] }, 2071191325: { key: 'e2147385346:2147581955', at: [[501, 3596, 'the mouth of the motorway onto its bridge']] } };
// (looked at in the last world version that has the place: a later one laid its cities and the roads between them anew)
const NAMED_GW = Math.min(GW, 150);
const NAMED = { 4242: { key: 'e2147188734:2147385343', at: [[-3359, -1946, 'the bridge of the railway'], [-3518, -2176, 'the bridge of the home road'], [-4080, -2669, 'the footbridge']] } };
// the columns of a tunnel point: its axis and the middle of each tube
const cols = (r, i) => { const C = RD_CLS[r.cls], dx = r.px[i + 1] - r.px[i - 1], dz = r.pz[i + 1] - r.pz[i - 1], d = Math.hypot(dx, dz) || 1, nx = -dz / d, nz = dx / d, m = C.md ? (C.md + 1 + C.w + TN_WK) / 2 : 0;
  return m ? [[r.px[i], r.pz[i]], [r.px[i] + nx * m, r.pz[i] + nz * m], [r.px[i] - nx * m, r.pz[i] - nz * m]] : [[r.px[i], r.pz[i]]]; };
function named(seed, site, nm, K, road) {
  const o = K ? null : K = world(W, seed, { spec: Object.assign({ gw: NAMED_GW }, site.length ? { site } : {}) }), { T, L } = K;
  if (o) { T.q = 0; T.at(0, 0); road = Roads.all(T, T._rn || Roads.init(T), -R, -R, R, R).roads.find(r => r.tn && !r.rail && String(r.key) === nm.key); }
  if (!road) fail(`seed ${seed}: the named road ${nm.key} is not in the world or has no tunnel`); else for (const [x, z, what] of nm.at) {
    let bi = 0, bd = 1e9; for (let i = 1; i + 1 < road.n; i++) { const d = Math.hypot(road.px[i] - x, road.pz[i] - z); if (d < bd) bd = d, bi = i; }
    // the two tubes along 4 points of the road round the place, a column every 4 cells
    const y = Math.floor(road.hy[bi]), m = cols(road, bi).length > 1 ? Math.hypot(cols(road, bi)[1][0] - road.px[bi], cols(road, bi)[1][1] - road.pz[bi]) : 0; let wall = 0, top = 0;
    for (let i = Math.max(1, bi - 2); i < Math.min(road.n - 2, bi + 2); i++) for (let t = 0; t < 1; t += .25) { const x0 = road.px[i] + (road.px[i + 1] - road.px[i]) * t, z0 = road.pz[i] + (road.pz[i + 1] - road.pz[i]) * t, dx = road.px[i + 1] - road.px[i], dz = road.pz[i + 1] - road.pz[i], d = Math.hypot(dx, dz) || 1, f = Math.floor(road.hy[i] + (road.hy[i + 1] - road.hy[i]) * t);
      for (const sg of m ? [-1, 1] : [0]) { const X = Math.round(x0 - dz / d * m * sg), Z = Math.round(z0 + dx / d * m * sg); for (let Y = f + 2; Y <= f + 10; Y++) if (L.get(X, Y, Z)) wall++; T.q = 0; T.at(X, Z); if (T.dk) for (const e of T.dk) top = Math.max(top, e.y); } }
    if (wall) miss(`seed ${seed}: the tunnel of road ${nm.key} under ${what} at ${x},${z} is shut: ${wall} blocks in the 9 cells over its floor ${y} along the middles of its tubes`);
    else if (V) console.log(`  seed ${seed}: the tunnel under ${what} at ${x},${z} is open, floor ${y}, the deck over it at ${top.toFixed(0)}`);
    if (!(top >= y + TN_HS + TN_SLAB + 2)) fail(`seed ${seed}: no deck stands over the tunnel at ${x},${z} (${what}): the place is not the one the test names`); }
  if (o) forget(o);
}
let pts = 0, shut = 0, under = 0, seams = 0, lost = 0;
for (const [seed, ...site] of WORLDS) {
  const K = world(W, seed, { spec: Object.assign({ gw: GW }, site.length ? { site } : {}) }), { T, L } = K; T.q = 0; T.at(0, 0); const N = T._rn || Roads.init(T), nm = NAMED[seed];
  let n = 0, s = 0, u = 0, first = '', road = null;
  for (const r of Roads.all(T, N, -R, -R, R, R).roads) { if (!r.tn || r.rail) continue; if (nm && String(r.key) === nm.key) road = r;
    for (let i = 1; i + 1 < r.n; i++) { if (!(r.tn[i] && r.tn[i - 1] && r.tn[i + 1])) continue; n++; let open = true, deck = false;
      for (const [x, z] of cols(r, i)) { T.q = 0; T.at(Math.round(x), Math.round(z)); if (!T.tn) open = false; if (T.dk && T.dk.length) deck = true; }
      if (deck) u++;
      if (!open) { s++; if (!first) first = `road ${r.key} (class ${r.cls}) has no bore at its point ${i}, ${Math.round(r.px[i])},${Math.round(r.pz[i])}, floor ${r.hy[i].toFixed(0)}`; } } }
  // 3. the seams of a tunnel and a bridge of one road: the tunnel's half of the step has its bore, the deck's half its deck (or the road on the land)
  let sm = 0, ls = 0, fs = '';
  for (const r of Roads.all(T, N, -R, -R, R, R).roads) { if (!r.tn || r.rail || !r.tns) continue; for (const run of r.tns) for (const [e, q] of [[run.i0, run.i0 - 1], [run.i1, run.i1 + 1]]) { if (q < 1 || q >= r.n - 1 || !r.br[q] || r.tn[q]) continue; sm++;
    const C = RD_CLS[r.cls], dx = r.px[q] - r.px[e], dz = r.pz[q] - r.pz[e], d = Math.hypot(dx, dz) || 1;   // every second column across the carriageway
    for (const u of [.1, .2, .3, .4, .6, .7, .8, .9]) for (let l = -C.w + 2; l <= C.w - 2; l += 2) { const x = Math.round(r.px[e] + dx * u - dz / d * l), z = Math.round(r.pz[e] + dz * u + dx / d * l), y = r.hy[e] + (r.hy[q] - r.hy[e]) * u; T.q = 0; const h = T.at(x, z);
      const ok = u < .5 ? !!T.tn : T.dk && T.dk.some(o => o.r === r) || h <= y + 1.5; if (!ok) { ls++; if (!fs) fs = `road ${r.key} (class ${r.cls}) at ${x},${z}: ${u < .5 ? 'no bore in the tunnel\'s half of the step' : 'no deck in the bridge\'s half of the step'}, the road at ${y.toFixed(0)}, the land at ${h.toFixed(0)}`; } } } }
  seams += sm; lost += ls;
  if (ls) miss(`seed ${seed}: ${ls} columns of ${sm} seams of a tunnel and a bridge are neither's: ${fs}`); else if (V) console.log(`  seed ${seed}: ${sm} seams of a tunnel and a bridge, every column the tunnel's or the deck's`);
  const mo = MOUTH[seed]; if (mo) { const rd = Roads.all(T, N, -R, -R, R, R).roads.find(r => String(r.key) === mo.key); if (!rd || !rd.tn) fail(`seed ${seed}: the named road ${mo.key} is not in the world or has no tunnel`); else for (const [x, z, what] of mo.at) {
    // (the mouth is the seam of this road's tunnel and its bridge nearest to the named place: the routes of later versions move a seam
    // along its road, and the place named once is then plain carriageway, where the test met a kerb wedge and called the mouth shut)
    let bi = -1, bd = 1e9; for (let i = 1; i + 2 < rd.n; i++) { const tb = j => rd.tn[i] && rd.br && rd.br[j] && !rd.tn[j], bt = j => rd.br && rd.br[i] && !rd.tn[i] && rd.tn[j]; if (!(tb(i + 1) || tb(i + 2) || bt(i + 1) || bt(i + 2))) continue; const d = Math.hypot(rd.px[i] - x, rd.pz[i] - z); if (d < bd) bd = d, bi = i; }
    if (bi < 0) { console.log(`  (seed ${seed}: road ${mo.key} has no seam of a tunnel and a bridge in this world version: the named mouth is not looked at)`); continue; }
    if (V) console.log(`  seed ${seed}: ${what}: the seam at ${Math.round(rd.px[bi])},${Math.round(rd.pz[bi])}, ${Math.round(bd)} cells from the place named`);
    const C = RD_CLS[rd.cls], in0 = C.md ? C.md / 2 + TN_WK + 2 : 0, ls = []; for (let l = in0; l <= C.w - 4; l += 4) { ls.push(l); if (l) ls.push(-l); } let wall = 0, at = '';   // the lanes of both tubes, clear of the wall between them and of the side walls
    for (let i = Math.max(1, bi - 2); i < Math.min(rd.n - 2, bi + 2); i++) for (let t = 0; t < 1; t += .125) { const x0 = rd.px[i] + (rd.px[i + 1] - rd.px[i]) * t, z0 = rd.pz[i] + (rd.pz[i + 1] - rd.pz[i]) * t, dx = rd.px[i + 1] - rd.px[i], dz = rd.pz[i + 1] - rd.pz[i], d = Math.hypot(dx, dz) || 1, f = Math.floor(rd.hy[i] + (rd.hy[i + 1] - rd.hy[i]) * t);
      for (const l of ls) { const X = Math.round(x0 - dz / d * l), Z = Math.round(z0 + dx / d * l); for (let Y = f + 2; Y <= f + 10; Y++) if (L.get(X, Y, Z)) { wall++; if (!at) at = `${X},${Y},${Z}`; } } }
    if (wall) miss(`seed ${seed}: ${what} of road ${mo.key} at ${x},${z} is shut: ${wall} blocks in the 9 cells over its floor along its lanes, the first at ${at}`); else if (V) console.log(`  seed ${seed}: ${what} at ${x},${z} is open`); } }
  // 2. the named places on the real blocks
  if (nm) named(seed, site, nm, GW === NAMED_GW ? K : null, road);
  pts += n; shut += s; under += u;
  if (s) miss(`seed ${seed}: ${s} of ${n} points of tunnels have no bore: ${first}`); else if (V) console.log(`  seed ${seed}: ${n} points of tunnels, each bored, ${u} of them under a deck`);
  forget(K);
}
console.log(`  ${pts} points of road tunnels, ${shut} with no bore, ${under} under a deck; ${seams} seams of a tunnel and a bridge, ${lost} columns neither's`);
if (ON && !under) fail('no tunnel passes under a deck in the worlds of the list: the rule is not tried');
console.log(bad ? `\n${bad} FAILED` : '\n✓ tnunder'); process.exit(bad ? 1 : 0);

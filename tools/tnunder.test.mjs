// A tunnel is bored under a deck that clears it: node tools/tnunder.test.mjs      (no build, no browser: the game in a Node vm)
// The rule of worlds since TN_UNDER_GW (src/game/35_span.js Span.apply). A column took one of the two: "a deck over the point wins
// over a tunnel under it", whatever lay between them. A motorway in its tunnel 34 cells under the bridge of a railway, 80 under
// the bridge of the home road and 73 under a footbridge was left unbored in the columns of the three decks: three walls of rock
// across one tunnel, each as wide as the bridge over it (seed 4242, river + mount: the way of a car to San Azzurro stopped at a
// stone wall at -3273,-1932). Since this version both are built wherever the bore has room under the deck and under the land its
// piers stand on (the crown is cut flat where a deck is near), and the deck takes the column only where a bus would not pass.
//   1. the census: in the worlds of the list every inner point of a road's tunnel has its bore in the columns of its axis and of
//      the middles of its tubes;
//   2. the named places: the motorway of seed 4242 under the three bridges is open on the real blocks (air over its floor in both
//      tubes) and the three bridges stand over it as before.
// Knobs: V=1 lists every finding, GW=<n> another world version (the rule holds since TN_UNDER_GW: before it the test only counts).
import { game } from './gen/load.mjs';
import { world, forget } from './critics/lib.mjs';
const W = await game(), { Roads, RD_CLS, TN_WK, TN_HS, TN_SLAB } = W, E = process.env, V = !!E.V, GW = E.GW ? +E.GW : W.GENV.gw, ON = GW >= W.TN_UNDER_GW;
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }, miss = m => { if (ON) fail(m); else if (V) console.log('  (old world) ' + m); };
const R = 5000, WORLDS = [[4242, 'river', 'mount'], [880612074, 'river', 'mount'], [20261129, 'town', 'mount'], [1188258139, 'mount'], [3477181103, 'river', 'mount']];
const NAMED = { 4242: { key: 'e2147188734:2147385343', at: [[-3288, -1870, 'the bridge of the railway'], [-3518, -2176, 'the bridge of the home road'], [-4080, -2669, 'the footbridge']] } };
// the columns of a tunnel point: its axis and the middle of each tube
const cols = (r, i) => { const C = RD_CLS[r.cls], dx = r.px[i + 1] - r.px[i - 1], dz = r.pz[i + 1] - r.pz[i - 1], d = Math.hypot(dx, dz) || 1, nx = -dz / d, nz = dx / d, m = C.md ? (C.md + 1 + C.w + TN_WK) / 2 : 0;
  return m ? [[r.px[i], r.pz[i]], [r.px[i] + nx * m, r.pz[i] + nz * m], [r.px[i] - nx * m, r.pz[i] - nz * m]] : [[r.px[i], r.pz[i]]]; };
let pts = 0, shut = 0, under = 0;
for (const [seed, ...site] of WORLDS) {
  const K = world(W, seed, { spec: Object.assign({ gw: GW }, site.length ? { site } : {}) }), { T, L } = K; T.q = 0; T.at(0, 0); const N = T._rn || Roads.init(T), nm = NAMED[seed];
  let n = 0, s = 0, u = 0, first = '', road = null;
  for (const r of Roads.all(T, N, -R, -R, R, R).roads) { if (!r.tn || r.rail) continue; if (nm && String(r.key) === nm.key) road = r;
    for (let i = 1; i + 1 < r.n; i++) { if (!(r.tn[i] && r.tn[i - 1] && r.tn[i + 1])) continue; n++; let open = true, deck = false;
      for (const [x, z] of cols(r, i)) { T.q = 0; T.at(Math.round(x), Math.round(z)); if (!T.tn) open = false; if (T.dk && T.dk.length) deck = true; }
      if (deck) u++;
      if (!open) { s++; if (!first) first = `road ${r.key} (class ${r.cls}) has no bore at its point ${i}, ${Math.round(r.px[i])},${Math.round(r.pz[i])}, floor ${r.hy[i].toFixed(0)}`; } } }
  // 2. the named places on the real blocks
  if (nm) { if (!road) fail(`seed ${seed}: the named road ${nm.key} is not in the world or has no tunnel`); else for (const [x, z, what] of nm.at) {
    let bi = 0, bd = 1e9; for (let i = 1; i + 1 < road.n; i++) { const d = Math.hypot(road.px[i] - x, road.pz[i] - z); if (d < bd) bd = d, bi = i; }
    // the two tubes along 4 points of the road round the place, a column every 4 cells
    const y = Math.floor(road.hy[bi]), m = cols(road, bi).length > 1 ? Math.hypot(cols(road, bi)[1][0] - road.px[bi], cols(road, bi)[1][1] - road.pz[bi]) : 0; let wall = 0, top = 0;
    for (let i = Math.max(1, bi - 2); i < Math.min(road.n - 2, bi + 2); i++) for (let t = 0; t < 1; t += .25) { const x0 = road.px[i] + (road.px[i + 1] - road.px[i]) * t, z0 = road.pz[i] + (road.pz[i + 1] - road.pz[i]) * t, dx = road.px[i + 1] - road.px[i], dz = road.pz[i + 1] - road.pz[i], d = Math.hypot(dx, dz) || 1, f = Math.floor(road.hy[i] + (road.hy[i + 1] - road.hy[i]) * t);
      for (const sg of m ? [-1, 1] : [0]) { const X = Math.round(x0 - dz / d * m * sg), Z = Math.round(z0 + dx / d * m * sg); for (let Y = f + 2; Y <= f + 10; Y++) if (L.get(X, Y, Z)) wall++; T.q = 0; T.at(X, Z); if (T.dk) for (const e of T.dk) top = Math.max(top, e.y); } }
    if (wall) miss(`seed ${seed}: the tunnel of road ${nm.key} under ${what} at ${x},${z} is shut: ${wall} blocks in the 9 cells over its floor ${y} along the middles of its tubes`);
    else if (V) console.log(`  seed ${seed}: the tunnel under ${what} at ${x},${z} is open, floor ${y}, the deck over it at ${top.toFixed(0)}`);
    if (!(top >= y + TN_HS + TN_SLAB + 2)) fail(`seed ${seed}: no deck stands over the tunnel at ${x},${z} (${what}): the place is not the one the test names`); } }
  pts += n; shut += s; under += u;
  if (s) miss(`seed ${seed}: ${s} of ${n} points of tunnels have no bore: ${first}`); else if (V) console.log(`  seed ${seed}: ${n} points of tunnels, each bored, ${u} of them under a deck`);
  forget(K);
}
console.log(`  ${pts} points of road tunnels, ${shut} with no bore, ${under} under a deck`);
if (ON && !under) fail('no tunnel passes under a deck in the worlds of the list: the rule is not tried');
console.log(bad ? `\n${bad} FAILED` : '\n✓ tnunder'); process.exit(bad ? 1 : 0);

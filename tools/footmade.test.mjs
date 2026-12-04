// A footpath lies on the ground as it is made: node tools/footmade.test.mjs
//   SEEDS=n worlds (default 8) · GW=<n> the world version · V=1 lists every fault
// The defect (seed 1034294781, town Ocean Park at 2682,5456, found by the towns critic as streets under water and a step of 17 cells):
// a footpath came into the town beside the gate of a road. Its heights were read from the land as nature left it (Span.fprof, T.nat),
// and there nature had a strait: the path kept a plank bridge at the water's level under ground the town had made 14 cells higher. The
// land under a deck is cut so that nothing reaches the deck (Span.lay), so the bridge cut a trench through the bed of the road and
// through the street of the town; the planks themselves were taken away where a road lay over them, the trench stayed, under water.
// The rules (FP_MADE_GW, 35_span.js):
//   made  — a footpath takes its heights from the ground as the settlements made it (Span.gnd), like every road: no point of a path
//           lies under made ground, and no bridge is kept over water that is no longer there;
//   bed   — the deck of a footbridge never cuts a way that lies on the ground: the land of a road cell beside or over a footbridge
//           stays at the height of its road.
import { game, world, forget } from './critics/lib.mjs';
import { seeds } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const W = await game(), gw = +(process.env.GW || GW), N = +process.env.SEEDS || 8, V = process.env.V, C = 2, STEP = W.RD_STEP;
const SITES = [['town'], ['town', 'lake'], ['town', 'sea'], ['river'], ['town', 'river'], ['lake', 'forest'], ['island', 'sea'], ['river', 'mount']];
const list = [[1034294781, ['forest']], ...seeds(N - 1, 911).map((s, i) => [s, SITES[i % SITES.length]])];
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }, tot = { paths: 0, made: 0, under: 0, decks: 0, cells: 0, cut: 0 }; let worstU = 0, worstC = 0;
for (const [seed, site] of list) {
  let K; try { K = world(W, seed, { spec: { site, gw } }); } catch (e) { fail(`seed ${seed} ${JSON.stringify(site)}: the world threw ${e.message}`); continue; }
  const T = K.T, Nw = T._rn || W.Roads.init(T), q0 = T.q; T.q = 0; const id = `seed ${seed} ${JSON.stringify(site)}`;
  for (let gz = -C; gz <= C; gz++) for (let gx = -C; gx <= C; gx++) for (const f of W.Roads.foot(T, Nw, gx, gz)) {
    const r = f.r || (f.r = W.Roads.walk(T, Nw, f)); if (!r) continue; W.Roads.fprof(T, r); tot.paths++;
    // made: the points of the path on ground a settlement raised
    for (let i = 0; i < r.n; i++) {
      const x = r.px[i], z = r.pz[i], nat = T.nat(x, z), g = W.Span.gnd(T, x, z); if (g - nat < 1.5) continue; tot.made++;
      if (r.hy[i] < g - 1.5) { tot.under++; worstU = Math.max(worstU, g - r.hy[i]); if (V || tot.under <= 4) console.log(`  ${id}: the path ${f.key} from ${f.a.name} lies ${(g - r.hy[i]).toFixed(1)} cells under the made ground at ${Math.round(x)},${Math.round(z)}`); }
    }
    // bed: the cells of the roads on the ground beside and over the decks of the path
    const w = W.RD_CLS[5].w + 2;
    for (let i = 0; i + 1 < r.n; i++) {
      if (!r.br[i] && !r.br[i + 1]) continue; tot.decks++;
      const ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
      for (let s = 0; s <= l; s += 2) for (let o = -w; o <= w; o += 2) {
        const x = Math.round(ax + dx * s / l + nx * o), z = Math.round(az + dz * s / l + nz * o); T.dk = null; const h = T.at(x, z), o2 = T.rdr;
        if (!T.rd || T.rd === 5 || !o2 || o2.rail || !o2.hy || T.rdl > W.RD_CLS[o2.ring ? 3 : o2.cls].w) continue;
        const fo = T.rdt / STEP; if (W.Span.over(o2, fo) || W.Span.bore(o2, fo)) continue;   // (its own bridge or tunnel: no bed on the ground)
        const j = Math.min(Math.floor(fo), o2.n - 2), yr = o2.hy[j] + (o2.hy[j + 1] - o2.hy[j]) * (fo - j); tot.cells++;
        if (yr - h > 2.5) { tot.cut++; worstC = Math.max(worstC, yr - h); if (V || tot.cut <= 4) console.log(`  ${id}: a class ${o2.cls} road at ${x},${z} stands ${(yr - h).toFixed(1)} cells over its own land, cut under the footbridge of the path ${f.key}`); }
      }
    }
  }
  T.q = q0; forget(K);
}
console.log(`gw ${gw}: ${list.length} worlds, ${tot.paths} footpaths, ${tot.made} of their points on made ground, ${tot.under} under it${tot.under ? ` (by up to ${worstU.toFixed(1)} cells)` : ''}; ${tot.decks} stretches of footbridge, ${tot.cells} road cells by them, ${tot.cut} cut${tot.cut ? ` (by up to ${worstC.toFixed(1)} cells)` : ''}`);
if (tot.under) fail(`${tot.under} points of footpaths lie under the ground a settlement made`);
if (tot.cut) fail(`${tot.cut} cells of roads on the ground are cut under a footbridge`);
if (tot.paths < 60) fail(`only ${tot.paths} footpaths looked at: the test has lost its worlds`);
if (tot.made < 20) fail(`only ${tot.made} points on made ground looked at`);
console.log(bad ? `FAIL ${bad}` : 'ok   a footpath lies on the ground as it is made'); process.exit(bad ? 1 : 0);

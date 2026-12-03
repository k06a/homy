// The home street hands over to the road of the world without a step: node tools/homeend.test.mjs
//   SEEDS=n worlds (default 10) · GW=<n> the world version · V=1 lists every spot · SEED=<n> SITE=town+mount one world
// The street of the home is a finite piece; each open end of it runs on as a road to the nearest settlement (Roads.spurs, r.home). The
// critics of the worlds (tools/critics.test.mjs, 2026-12-03) stopped every way east of the home of seed 20261129 at one place: where the
// street hands over to that road the ground lay 3 cells lower for 15 cells, and 15 of 21 destinations were cut off behind it. The road
// began as a bridge at its very first point (the land under the made ground of the street is wet there), and the land under a deck is cut
// 3 cells below it within the width of the road: round the first point that cut reached back into the street, where no deck is.
// The rule (ABUT_GW, 35_span.js): a bridge lands on an abutment; the end point of a road that is held at the level of what it joins
// stands on the ground, and the deck begins after it.
// What is checked, on the real blocks: a car's body driven (the sweep of the critics, tools/critics/lib.mjs) along the navigator's way
// from the home to a point on each such road, 12 points out, meets nothing that stops it within NEAR cells of the end of the street.
import { game, world, sweep, BODY, BLOCKS, forget } from './critics/lib.mjs';
import { way } from './critics/reach.mjs';
import { seeds } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const W = await game(), gw = +(process.env.GW || GW), N = +process.env.SEEDS || 10, V = process.env.V, NEAR = 140;
const SITES = [['town', 'mount'], ['town'], ['river'], ['town', 'lake'], ['mount'], ['town', 'sea'], ['forest'], ['town', 'river'], ['lake', 'forest'], ['river', 'mount']];
const list = process.env.SEED ? [[+process.env.SEED, (process.env.SITE || 'town+mount').split('+')]] : [[20261129, ['town', 'mount']], ...seeds(N - 1, 211).map((s, i) => [s, SITES[(i + 1) % SITES.length]])];
let bad = 0, ends = 0, cells = 0, spots = 0; const fail = m => { bad++; if (bad <= 30) console.log('✗ ' + m); };
for (const [seed, site] of list) {
  let K; try { K = world(W, seed, { spec: { site, gw } }); } catch (e) { fail(`seed ${seed} ${JSON.stringify(site)}: the world threw ${e.message}`); continue; }
  const T = K.T, R = W.Roads, id = `seed ${seed} ${JSON.stringify(site)}`, home = [T.lx / 2, W.ROAD.c];
  if (!R.ok(T) || T.rdx0 > T.rdx1) continue;
  for (const r of R.list(T, T.rdx0 - 400, -400, T.rdx1 + 400, 400, 1)) {
    if (!r.home) continue; const ex = r.home > 0 ? T.rdx1 : T.rdx0, k = Math.min(r.n - 1, 12); ends++;
    let w; try { w = way(K, home, [r.px[k], r.pz[k]]); } catch (e) { fail(`${id}: the navigator threw on the way to the road ${r.key}: ${e.message}`); continue; }
    if (w.straight) { fail(`${id}: no way along the home street to its own road ${r.key}`); continue; }
    const s = sweep(K, w.l, w.off[0] + 14, w.l.L - w.off[1] - 2, BODY.car); cells += s.n;
    const hits = s.spots.filter(q => BLOCKS[q.kind] && Math.abs(q.x - ex) <= NEAR); spots += hits.length;
    if (hits.length) fail(`${id}: the ${r.home > 0 ? 'east' : 'west'} end of the home street at x ${Math.round(ex)} (road ${r.key}, class ${r.cls}${r.br && r.br[0] ? ', a bridge from its first point' : ''}): ${hits.map(q => `${q.kind} at ${Math.round(q.x)},${Math.round(q.z)} (${q.what})`).join('; ')}`);
    if (V) for (const q of s.spots) console.log(`     ${q.kind} at ${Math.round(q.x)},${Math.round(q.z)} y ${Math.round(q.y)}: ${q.what}, ${q.n} cells`);
  }
  forget(K);
}
console.log(`gw ${gw}: ${list.length} worlds, ${ends} open ends of the home street, ${cells} cells of a car's way: ${spots} spots that stop a car within ${NEAR} cells of an end`);
if (!ends) fail('no open end of a home street was met: has the test lost its worlds?');
if (!bad) console.log('ok   the home street hands over to its roads without a step'); else process.exitCode = 1;

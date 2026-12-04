// The ring of a city keeps off the home street: node tools/ringhome.test.mjs
//   SEEDS=n worlds (default 40) · GW=<n> the world version · V=1 lists every fault
// The defect (seed 880612074, city Bellecourt at 855,-839, found by the reach critic as eight destinations cut at 898,-15 by a step of 6
// cells): a settlement keeps off the home street by the radius its place was chosen with, but a city then grows by its wider streets and
// lays a ring road round itself. The ring of Bellecourt ran along the home street 60 cells from its axis, its embankment 17 cells over the
// street buried the carriageway for 150 cells, and where the ring went on as a bridge the embankment ended in a wall across the street.
// The road from the street to the city lay inside the ring's bed for its whole length: the ring cut it with a step.
// The rules (RING_OFF_GW, 34_settle.js, 31_terrain.js):
//   band — what a city brings with it keeps off the home street: no cell of the street's level band lies off its level under the
//          ring of a city or the ring's earthwork;
//   cell — a town or a city lies inside its cell: the land looks a settlement up by the cell of the point (Settle.at), so the part of a
//          city the street had pushed over the border of its cell was no city to the land: no levelled ground, trees of the wild inside
//          its buildings, steps in its streets along the border (seed 205405151, city Bay Key, a tree in a bakery at 2421,1656);
//   link — the road from the home street to a settlement climbs no steeper than a road of its class may, meets the ring of a city at the
//          ring's level, and passes no other settlement: no step and no grade over the limit along its axis. A place it could reach only
//          otherwise is left to the roads of the network.
//   level — two places with a short way between them (LVL_GW, 34_settle.js: under LVL_FAR cells between what each holds level) lie
//          no further apart in height than a road of their class can climb on that way. Seed 99, the cities Isby and Norrstad: rings
//          238 cells apart, 26 cells of height on 38 cells of way, a roundabout between two walls (tools/xing.test.mjs, SEEDS=99).
//   ground — the law of the levels takes spots away and gives none: a spot is judged at the level of its own land first, then at the
//          level the law moves it to. Judged at the moved level alone, a spot the land had refused came back as a village with no
//          ground to build on (seed 1567756680 ['river', 'mount'], Isby at -3677,2454: no building, no road): every place of a pair
//          has a building in its plan.
//   start — the road to town starts on the ground of the street, whatever the street is: the land between the two is level (the rule of
//          RD_FIT_GW, 31_terrain.js: this test walks the road from the axis of the street).
import { game, world, forget } from './critics/lib.mjs';
import { seeds } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const W = await game(), gw = +(process.env.GW || GW), N = +process.env.SEEDS || 40, V = process.env.V;
const SITES = [['town'], ['river', 'mount'], ['town', 'lake'], ['forest'], ['town', 'sea'], ['river'], ['lake', 'forest'], ['mount']];
const list = [[880612074, ['river', 'mount']], [567378838, ['town', 'river']], [99, ['town']], [1567756680, ['river', 'mount']], ...seeds(N - 4, 733).map((s, i) => [s, SITES[i % SITES.length]])];
const C3 = W.RD_CLS[3], REACH = C3.w + C3.sk, RING = W.RD_RING, ROAD = W.ROAD, LG = W.LG, LIM = 1 / (W.RD_CLS[2].sl * 1.25 + .01);
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); }, tot = { places: 0, out: 0, cities: 0, near: 0, band: 0, off: 0, links: 0, city: 0, steps: 0, steep: 0, thru: 0, pairs: 0, lvl: 0, held: 0, empty: 0 }; let worstB = 0, worstS = 0, worstG = 0, worstL = 0;
for (const [seed, site] of list) {
  let K; try { K = world(W, seed, { spec: { site, gw } }); } catch (e) { fail(`seed ${seed} ${JSON.stringify(site)}: the world threw ${e.message}`); continue; }
  const T = K.T, q0 = T.q; T.q = 0; const id = `seed ${seed} ${JSON.stringify(site)}`, g0 = Math.floor(T.lx / 2 / W.ST_G); if (T.link === undefined) T.mkLink();
  if (T.rdx0 <= T.rdx1) for (let gz = -2; gz <= 1; gz++) for (let gx = g0 - 3; gx <= g0 + 3; gx++) {
    const s = W.Settle.cell(T, gx, gz).s; if (!s) continue;
    // cell: the ground of the place answers to its name: the points of its edge find it (the land looks a settlement up by the cell of the point)
    if (s.kind) { tot.places++; let out = 0; for (let a = 0; a < 64; a++) { const x = s.x + Math.cos(a / 64 * 2 * Math.PI) * (s.R - 2), z = s.z + Math.sin(a / 64 * 2 * Math.PI) * (s.R - 2); if (W.Settle.at(T, x, z) !== s) out++; }
      if (out) { tot.out++; console.log(`  ${id}: ${s.kind === 2 ? 'city' : 'town'} ${s.name} at ${s.x},${s.z} with the radius ${s.R} leaves its cell: ${out} of 64 points of its edge do not find it`); } }
    if (s.kind !== 2) continue; tot.cities++;
    const Rr = s.R + RING, x0 = Math.max(T.rdx0, s.x - Rr - REACH), x1 = Math.min(T.rdx1, s.x + Rr + REACH); let here = 0, w = 0, wx = 0, wz = 0;
    // band: the cells of the street's level band under the ring and its earthwork
    for (let x = Math.ceil(x0); x <= x1; x += 4) for (let z = ROAD.side0; z <= ROAD.side1; z += 4) {
      if (Math.abs(Math.hypot(x - s.x, z - s.z) - Rr) > REACH || T.flatAt(x, z) < .999) continue; tot.band++; here++;
      T.dk = null; const d = Math.abs(T.at(x, z) - LG); if (d > .5) { tot.off++; if (d > w) { w = d; wx = x; wz = z; } }
    }
    if (here) tot.near++;
    if (w) { worstB = Math.max(worstB, w); console.log(`  ${id}: the ring of ${s.name} (at ${s.x},${s.z}, radius ${Rr}) lies on the home street: its land is up to ${w.toFixed(1)} cells off the street's level at ${wx},${wz}`); }
  }
  // level: the pairs of places in cells that touch, the way between their grounds short
  if (W.Settle.lvlWay) { const P = [], near = new Set(); for (let gz = -3; gz <= 2; gz++) for (let gx = g0 - 4; gx <= g0 + 4; gx++) { const s = W.Settle.cell(T, gx, gz).s; if (s) P.push(s); }
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j]; if (Math.abs(a.gx - b.gx) > 1 || Math.abs(a.gz - b.gz) > 1) continue;
      const [run, sl] = W.Settle.lvlWay(a.x, a.z, a.R, a.kind, b.x, b.z, b.R, b.kind); if (run >= W.LVL_FAR) continue; tot.pairs++; near.add(a); near.add(b);
      const over = Math.abs(a.y - b.y) - sl * Math.max(0, run); if (over > 1) { tot.lvl++; worstL = Math.max(worstL, over); console.log(`  ${id}: ${a.name} (${a.x},${a.z}, level ${a.y}) and ${b.name} (${b.x},${b.z}, level ${b.y}) have ${Math.round(run)} cells of way between their grounds for ${Math.abs(a.y - b.y)} cells of height: ${over.toFixed(1)} more than a road can climb there`); } }
    // ground: a place the law looked at has ground to build on (the law takes spots away, it gives none: a spot the land refuses at its own level stays refused)
    for (const p of near) { tot.held++; let n = 0; try { n = (W.Settle.plan(K.L, p).bld || []).length; } catch (e) { n = -1; } if (n <= 0) { tot.empty++; console.log(`  ${id}: ${['village', 'town', 'city'][p.kind]} ${p.name} at ${p.x},${p.z} (level ${p.y}) has no building in its plan`); } } }
  // link: the axis of the road from the street to its settlement, from the street to the edge of the place (a city: to the inside of its ring)
  const k = T.link; if (k) { const s = k.s, Rr = s.R + RING; tot.links++; if (s.kind === 2) tot.city++;
    const zi = s.kind === 2 ? Math.max(k.z1, Math.round(s.z + Math.sqrt(Math.max(0, (Rr - C3.w - 8) ** 2 - (k.x - s.x) ** 2)))) : k.z1, H = [];
    // (from the axis of the street: a street that is a track is level only 14 cells either side of its axis, and the road to town
    // starts 26 cells from it. Seed 567378838, village Ciudad Antigua: the land between the two kept a hump of 15 cells across the way)
    const zs = k.x >= T.rdx0 && k.x <= T.rdx1 ? Math.floor(ROAD.c) : k.z0;
    for (let z = zs; z >= zi; z--) { T.dk = null; H.push(T.at(k.x, z)); }
    let st = 0, sz = 0, g = 0, gz2 = 0;
    for (let i = 1; i < H.length; i++) { const d = Math.abs(H[i] - H[i - 1]); if (d > st) { st = d; sz = zs - i; } if (i >= 16) { const e = Math.abs(H[i] - H[i - 16]) / 16; if (e > g) { g = e; gz2 = zs - i; } } }
    if (st > 1.01) { tot.steps++; worstS = Math.max(worstS, st); console.log(`  ${id}: the road from the home street to ${s.name} has a step of ${st.toFixed(1)} cells at ${k.x},${sz}`); }
    if (g > 1 / LIM) { tot.steep++; worstG = Math.max(worstG, g); console.log(`  ${id}: the road from the home street to ${s.name} climbs 1 in ${(1 / g).toFixed(1)} at ${k.x},${gz2}, the limit is 1 in ${LIM.toFixed(1)}`); }
    // and it passes no other settlement on its way
    for (let gz = -2; gz <= -1; gz++) for (let gx = g0 - 3; gx <= g0 + 3; gx++) { const o = W.Settle.cell(T, gx, gz).s; if (!o || o === s || o.z < s.z) continue;
      if (Math.abs(o.x - k.x) < o.R + k.w) { tot.thru++; console.log(`  ${id}: the road from the home street to ${s.name} runs through ${o.name} at ${k.x},${o.z}`); } }
  }
  T.q = q0; forget(K);
}
console.log(`gw ${gw}: ${list.length} worlds, ${tot.places} towns and cities round the home, ${tot.out} out of their cell; ${tot.cities} cities, ${tot.near} with the ring by the home street; ${tot.band} cells of the street by a ring, ${tot.off} off its level${tot.off ? ` (by up to ${worstB.toFixed(1)} cells)` : ''}; ${tot.links} roads from the street to a settlement (${tot.city} to a city), ${tot.thru} through another settlement, ${tot.steps} with a step${tot.steps ? ` (up to ${worstS.toFixed(1)} cells)` : ''}, ${tot.steep} too steep${tot.steep ? ` (up to 1 in ${(1 / worstG).toFixed(1)})` : ''}; ${tot.pairs} pairs of places with a short way between them, ${tot.lvl} further apart in height than their road can climb${tot.lvl ? ` (by up to ${worstL.toFixed(1)} cells)` : ''}`);
if (tot.out) fail(`${tot.out} towns and cities reach out of their cell: the land beyond its border does not know them`);
if (tot.off) fail(`${tot.off} cells of the home street lie off its level under the ring of a city`);
if (tot.steps) fail(`${tot.steps} roads from the home street to a settlement are cut by a step`);
if (tot.steep) fail(`${tot.steep} roads from the home street to a settlement climb steeper than their class may`);
if (tot.empty) fail(`${tot.empty} of ${tot.held} places with a short way to a neighbour have no building in their plan: the level they were given is not the level of their land`);
if (tot.lvl) fail(`${tot.lvl} pairs of places lie further apart in height than the road between them can climb (by up to ${worstL.toFixed(1)} cells)`);
if (W.Settle.way && tot.pairs < 8) fail(`only ${tot.pairs} pairs of places with a short way between them looked at`);
if (tot.thru) fail(`${tot.thru} roads from the home street run through another settlement`);
if (tot.links < 20) fail(`only ${tot.links} roads from the home street looked at`);
if (tot.cities < 20) fail(`only ${tot.cities} cities looked at: the test has lost its worlds`);
console.log(bad ? `FAIL ${bad}` : 'ok   the ring of a city keeps off the home street'); process.exit(bad ? 1 : 0);

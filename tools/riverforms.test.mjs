// What rivers leave in their beds and beside them (31_terrgeo.js RIVF_GW): islands and bars in mid-stream, fords, oxbow lakes.
// node tools/riverforms.test.mjs. The natural land (Terr.nat: towns level their own ground afterwards) with the rule is compared, point by point, with the same land without it:
//  1. inside the bed the rule only raises the ground (an island, a bar, a ford), outside it only digs (an oxbow; the rules that follow
//     may lift its rim by under a cell), and nothing changes
//     further than an oxbow lies from the bank, nor in an estuary; the same whatever was asked first;
//  2. a river stays a river: beside an island the outer part of the bed is under water as before (a channel on each side);
//  3. an island stands a little over the water (nobody builds a hill in a river), a ford is a cell or two deep over the whole bed,
//     an oxbow is a lake below the level of the river's water, on the plain (a tributary that crosses it keeps its own, deeper bed;
//     water that stood there before, a pond or a lake, is left to the rules that made it: only dry ground is judged);
//  4. all three really occur;
//  5. an oxbow is a horseshoe open to the river: a lake along the loop, a dry plug by the bank (a loop the mountains, a table land
//     or the coast took over shows no water at all: never a part of one).
import assert from 'node:assert';
import { game } from './gen/lib.mjs';
const W = await game(), W0 = await game({ patch: s => s.replace('if (e > .03) {   // (not in an estuary', 'if (false) {   // (not in an estuary').replace('if (e > .03 && m < .25) {   // the oxbow', 'if (false) {   // the oxbow') }), WL0 = W.WL0, GW = W.GENV.gw;
let riv = 0, isl = 0, ford = 0, ox = 0, shoes = 0; const fails = [], fail = m => { if (fails.length < 20) fails.push(m); };
for (const seed of [1, 2, 3]) {
  const mk = G => { const T = new G.Terr(seed, 120, 124, { site: ['town'], gw: GW }); T.q = 16; return T; }, A = mk(W), O = mk(W0), B = mk(W);
  const pts = []; for (let z = -8000; z <= 8000; z += 12) for (let x = -8000; x <= 8000; x += 12) if (Math.abs(x) > 2600 || Math.abs(z) > 2600) pts.push(x, z);
  const hb = new Float64Array(pts.length / 2); for (let i = pts.length - 2; i >= 0; i -= 2) hb[i / 2] = B.nat(pts[i], pts[i + 1]);   // asked backwards
  for (let i = 0; i < pts.length; i += 2) { const x = pts[i], z = pts[i + 1], ho = O.nat(x, z), d = O.grd, w = O.grw, e = O.gco, m = O.gm, lf = O.lf, h = A.nat(x, z), at = `seed ${seed} at ${x},${z}`;
    if (lf || A.lf) continue;   // a landform (a canyon, a sinkhole, a volcano) shapes its own ground from the land around it
    if (h !== hb[i / 2]) fail(`${at}: the land depends on what was asked first`);
    if (h === ho) { if (d < w) riv++; continue; }
    if (Math.abs(h - ho) > 6 && [-36, 36].some(o => (O.nat(x + o, z), O.lf) || (O.nat(x, z + o), O.lf))) continue;   // the wall of a landform follows the land around it
    if (!(d < w)) { const o = A.oxbow(Math.floor(x / 700), Math.floor(z / 700)); if (!o || Math.hypot(x - o.x, z - o.z) > o.r + o.w + 46) { fail(`${at}: the land changed ${Math.round(d - w)} cells from a river bank, away from any oxbow`); continue; } }
    if (e <= .03) fail(`${at}: the land changed in an estuary`);
    if (d < w) { riv++;
      if (h < ho) fail(`${at}: the bed was dug (${ho.toFixed(1)} → ${h.toFixed(1)})`);
      if (ho >= WL0) { if (h - ho > 10) fail(`${at}: dry land in a faded bed rose by ${(h - ho).toFixed(1)}`); }   // (where the geography fades into the home scene the bed is not under water)
      else if (h >= WL0) { isl++; if (d > w * .5) fail(`${at}: an island reaches ${(d / w).toFixed(2)} of the way to the bank (no channel is left)`); if (h > WL0 + 3) fail(`${at}: an island stands ${(h - WL0).toFixed(1)} cells over the water`); }
      else if (h > WL0 - 2.2 && ho < WL0 - 2.6) ford++; }
    else { if (h > ho + 1 && ho >= WL0) fail(`${at}: the bank was raised by ${(h - ho).toFixed(2)} (${ho.toFixed(1)}, ${Math.round(d - w)} cells from the bed, tributary ${Math.round(O.gtd)})`); if (h < WL0 - 4.5 && ho >= WL0 && O.gtd > 30) fail(`${at}: an oxbow is ${(WL0 - h).toFixed(1)} cells deep`); if (h < WL0 - .4) ox++; if (d < w + 23) fail(`${at}: an oxbow touches the river (${Math.round(d - w)} cells from the bank)`); }
  }
  // 5. an oxbow is a horseshoe: along the ring of the loop the part away from the river is a lake, the part by the bank is the dry plug
  for (let cz = -11; cz <= 11; cz++) for (let cx = -11; cx <= 11; cx++) { const o = A.oxbow(cx, cz); if (!o || (Math.abs(o.x) < 2900 && Math.abs(o.z) < 2900)) continue;
    let wet = 0, far = 0, plug = 0;
    for (let a = 0; a < 48; a++) { const x = o.x + Math.cos(a * Math.PI / 24) * o.r, z = o.z + Math.sin(a * Math.PI / 24) * o.r, ho = O.nat(x, z), d = O.grd, w = O.grw, h = A.nat(x, z);
      if (d < w) continue; if (d < w + 22) { plug++; if (h !== ho) fail(`seed ${seed}: the oxbow at ${Math.round(o.x)},${Math.round(o.z)} is open to the river`); }
      else if (d > w + 36 && ho >= WL0 + 1 && ho < WL0 + 18) { far++; if (h < WL0 - 1) wet++; } }
    if (wet && far >= 16 && wet < far * .8) fail(`seed ${seed}: the oxbow at ${Math.round(o.x)},${Math.round(o.z)} holds water on ${wet} of ${far} parts of its loop`);
    if (wet >= 20 && plug) shoes++; }
}
console.log(`riverforms: ${riv} river points in 3 worlds, ${isl} of islands and bars, ${ford} of fords, ${ox} of oxbow lakes, ${shoes} whole horseshoes`);
if (fails.length) { console.log('✗ riverforms:\n  ' + fails.join('\n  ')); process.exit(1); }
assert.ok(isl >= 300 && ford >= 300 && ox >= 300 && shoes >= 12, 'a kind is missing');
console.log('✓ riverforms');

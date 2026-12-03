// What rivers leave in their beds and beside them (31_terrgeo.js RIVF_GW): islands and bars in mid-stream, fords, oxbow lakes.
// node tools/riverforms.test.mjs. The natural land (Terr.nat: towns level their own ground afterwards) with the rule is compared, point by point, with the same land without it:
//  1. inside the bed the rule only raises the ground (an island, a bar, a ford), outside it only digs (an oxbow; the rules that follow
//     may lift its rim by under a cell), and nothing changes
//     further than an oxbow lies from the bank, nor in an estuary; the same whatever was asked first;
//  2. a river stays a river: beside an island the outer part of the bed is under water as before (a channel on each side);
//  3. an island stands a little over the water (nobody builds a hill in a river), a ford is a cell or two deep over the whole bed,
//     an oxbow is a lake below the level of the river's water, on the plain;
//  4. all three really occur.
import assert from 'node:assert';
import { game } from './gen/lib.mjs';
import fs from 'node:fs';
const W = await game(), WL0 = W.WL0, GW = +fs.readFileSync(new URL('../src/game/31_terrgeo.js', import.meta.url), 'utf8').match(/const RIVF_GW = (\d+)/)[1];   // the gate of the rule
let riv = 0, isl = 0, ford = 0, ox = 0; const fails = [], fail = m => { if (fails.length < 20) fails.push(m); };
for (const seed of [1, 2, 3]) {
  const mk = gw => { const T = new W.Terr(seed, 120, 124, { site: ['town'], gw }); T.q = 16; return T; }, A = mk(GW), O = mk(GW - 1), B = mk(GW);
  const pts = []; for (let z = -8000; z <= 8000; z += 12) for (let x = -8000; x <= 8000; x += 12) if (Math.abs(x) > 2600 || Math.abs(z) > 2600) pts.push(x, z);
  const hb = new Float64Array(pts.length / 2); for (let i = pts.length - 2; i >= 0; i -= 2) hb[i / 2] = B.nat(pts[i], pts[i + 1]);   // asked backwards
  for (let i = 0; i < pts.length; i += 2) { const x = pts[i], z = pts[i + 1], ho = O.nat(x, z), d = O.grd, w = O.grw, e = O.gco, m = O.gm, lf = O.lf, h = A.nat(x, z), at = `seed ${seed} at ${x},${z}`;
    if (lf || A.lf) continue;   // a landform (a canyon, a sinkhole, a volcano) shapes its own ground from the land around it
    if (h !== hb[i / 2]) fail(`${at}: the land depends on what was asked first`);
    if (h === ho) { if (d < w) riv++; continue; }
    if (!(d < w + 50)) { fail(`${at}: the land changed ${Math.round(d - w)} cells from a river bank`); continue; }
    if (e <= .03) fail(`${at}: the land changed in an estuary`);
    if (d < w) { riv++;
      if (h < ho) fail(`${at}: the bed was dug (${ho.toFixed(1)} → ${h.toFixed(1)})`);
      if (ho >= WL0) { if (h - ho > 10) fail(`${at}: dry land in a faded bed rose by ${(h - ho).toFixed(1)}`); }   // (where the geography fades into the home scene the bed is not under water)
      else if (h >= WL0) { isl++; if (d > w * .5) fail(`${at}: an island reaches ${(d / w).toFixed(2)} of the way to the bank (no channel is left)`); if (h > WL0 + 3) fail(`${at}: an island stands ${(h - WL0).toFixed(1)} cells over the water`); }
      else if (h > WL0 - 2.2 && ho < WL0 - 2.6) ford++; }
    else { if (h > ho + 1) fail(`${at}: the bank was raised by ${(h - ho).toFixed(2)} (${ho.toFixed(1)}, ${Math.round(d - w)} cells from the bed, tributary ${Math.round(O.gtd)})`); if (h < WL0 - 4) fail(`${at}: an oxbow is ${(WL0 - h).toFixed(1)} cells deep`); if (h < WL0 - .4) ox++; if (d < w + 34) fail(`${at}: an oxbow touches the river (${Math.round(d - w)} cells from the bank)`); }
  }
}
console.log(`riverforms: ${riv} river points in 3 worlds, ${isl} of islands and bars, ${ford} of fords, ${ox} of oxbow lakes`);
if (fails.length) { console.log('✗ riverforms:\n  ' + fails.join('\n  ')); process.exit(1); }
assert.ok(isl >= 300 && ford >= 300 && ox >= 300, 'a kind is missing');
console.log('✓ riverforms');

// The sky has a curve of its own (Wx.curve, src/game/25_wx.js; docs/ARCHITECTURE.md "The sky does not shrink with the view"):
//   node tools/skycurve.test.mjs
// On the little planet the land is bent so that its far edge sets behind the horizon, and that edge follows the view. Bent the same
// way, the clouds of a short view came down to the horizon a kilometre away and stood there as a white wall over the far land.
//   1. the defect in numbers: with the curve of the land of a short view the base of the clouds is under the eye's level within the view;
//   2. with the curve of the sky it stays over the eye's level as far as with the widest view of the map of the clouds;
//   3. the sky is the same at every quality: one curve for every view shorter than that;
//   4. a view wider than the map of the clouds bends them as it bends its land (never less than the land);
//   5. the map of the clouds is made as far as its curve shows it: every level;
//   6. the sources: the sky and its JS twin take their curve from Wx.curve, never from the camera's own.
import { game } from './gen/load.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const W = await game(), { Wx, Render, WX, WL0 } = W;
const E = WL0 + 20, H = WX.H - E;
// where the base of the clouds comes down to the level of the eye: H = k·(t − w)²
const sets = (k, w) => w + Math.sqrt(H / k);
const land = R => Render.planetK(R, E, R * .4, 0, [0, 0, 0, 0, 0]);
const S = Wx.skyR(), far = sets(land(S), S * .4);
console.log(`  the base of the clouds ${H.toFixed(0)} over the eye; the map of the clouds is made for a view of ${S.toFixed(0)}; there the base meets the eye's level at ${far.toFixed(0)}`);
const rows = [];
for (const R of [600, 1000, 1300, 2000, 4000]) {
  const k = land(R), old = sets(k, R * .4), c = Wx.curve(k, R * .4, E, [0, 0]), now = sets(c[0], c[1]);
  rows.push({ R, old, now, k: c[0], w: c[1] });
  console.log(`  view ${R}: with the curve of the land the base sets at ${old.toFixed(0)} (${(old / R).toFixed(2)} of the view), with the sky's at ${now.toFixed(0)}`);
}
ok(rows.filter(r => r.R <= 1300).every(r => r.old < r.R * 1.6), 'the defect: bent with the land of a short view the clouds come down to the level of the eye about where the view ends');
ok(rows.every(r => r.now >= far * .999), `with the curve of the sky they stay up as far as with the widest view (${far.toFixed(0)})`);
ok(rows.every(r => Math.abs(r.k - rows[0].k) < 1e-12 && r.w === rows[0].w), 'one sky for every view shorter than the map of the clouds');
{ const R = S * 3, k = land(R), c = Wx.curve(k, R * .4, E, [0, 0]); ok(Math.abs(c[0] - k) < 1e-15 && c[1] === R * .4, 'a view wider than the map of the clouds bends them as it bends its land'); }
{ const k = land(1000) , c = Wx.curve(k, 400, E, [0, 0]); ok(c[0] <= k, 'the sky is never bent more than the land'); }
ok(Wx.levels(S * 1.15) === WX.L, `the map of the clouds is made as far as its curve shows it: ${Wx.levels(S * 1.15)} levels of ${WX.L}`);
{ const src = fs.readFileSync(path.join(ROOT, 'src/game/25_wx.js'), 'utf8');
  ok(/this\.curve\(cam\.bk, cam\.bw, cam\.eye\[1\], pk\)/.test(src) && !/pk\[0\] = bent \? cam\.bk/.test(src), 'the sky takes its curve from Wx.curve, not the camera\'s own');
  ok(/this\.bent \? Math\.max\(w\.fogR \|\| 0, this\.skyR\(\)\)/.test(src), 'the levels follow the curve of the sky'); }
if (fail) { console.log(`skycurve.test: ${fail} failed`); process.exit(1); }
console.log('skycurve.test ok');

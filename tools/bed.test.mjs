// The bed of a railway is as wide as its nearest segment makes it: node tools/bed.test.mjs
// A line is laid by its nearest segment (Span.apply), and that segment says how wide the bed is: 8 cells of track, 22 with a platform,
// 58 on the side of a station hall (Rail.wAt). Since GENV.gw 77 the height along the line comes from the strip between the bisectors
// (Span.along), which may be the next segment; in gw 77 to 80 the width came from that segment too, while the distance stayed the one to
// the nearest: a point 55 cells from a hall's segment was held against the 22 cells of the platform beside it and the hill stayed, a wall
// of land up to 10 m high across the bed by the ends of a hall (found by tools/seam.test.mjs on a border of seed 5, town + lake).
// The check: by every station hall, each column the line's own rule calls bed (within the width of its nearest segment, a cell in from
// the edge, no bridge, no tunnel, no other way laid nearer) stands at the height of the line. GW=80 shows the fault.
import { load } from './roads.mjs';
import assert from 'node:assert';
const X = load(), RL = X.Rail, G = X.ST_G, GW = +(process.env.GW || (await import('./genv.mjs')).GW);
let bad = 0, halls = 0, cols = 0, worst = 0, other = 0, last = null;
const lay = X.Span.lay; X.Span.lay = function (T, x, z, r, i, t, d, h, iw) { const o = lay.call(this, T, x, z, r, i, t, d, h, iw); if (o !== h) last = r; return o; };   // whose height the column got
for (const [seed, site] of [[5, ['town', 'lake']], [20261129, ['town']], [4242, ['town', 'river']], [777, ['town']]]) {
  const T = new X.Terr(seed, 120, 124, { site, gw: GW }), seen = new Set();
  for (const r of RL.list(T, -3 * G, -3 * G, 4 * G, 4 * G, 1)) {
    if (!r.ws || seen.has(r.key)) continue; seen.add(r.key);
    const n = r.n, W = (i, x, z) => r.ws ? RL.wAt(r, i, x, z) : r.wd[i];
    for (const q of r.st) {
      if (!q.hall) continue; halls++; let off = 0, eg = '';
      const i0 = Math.max(0, q.i - 40), i1 = Math.min(n - 2, q.i + 40);
      for (let j = i0; j <= i1; j++) for (const f of [.25, .75]) for (let l = -60; l <= 60; l += 3) {
        const dx = r.px[j + 1] - r.px[j], dz = r.pz[j + 1] - r.pz[j], len = Math.hypot(dx, dz) || 1, x = Math.round(r.px[j] + dx * f - dz / len * l) + .5, z = Math.round(r.pz[j] + dz * f + dx / len * l) + .5;
        let b = null;   // the nearest segment by the laying rule (Span.apply: s = d - width on the hall's side)
        for (let i = i0; i <= i1; i++) { const ax = r.px[i], az = r.pz[i], ex = r.px[i + 1] - ax, ez = r.pz[i + 1] - az, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))), d = Math.hypot(x - ax - ex * t, z - az - ez * t), s = d - (r.ws[i] ? RL.wAt(r, i, x, z) : r.w); if (!b || s < b.s) b = { i, t, d, s }; }
        if (b.i <= i0 + 1 || b.i >= i1 - 1 || b.d > W(b.i, x, z) - 1) continue;
        let near = 0; for (let i = Math.max(0, b.i - 8); i <= Math.min(n - 1, b.i + 9); i++) if (r.br[i] || r.rtun && r.rtun[i] || r.tn && r.tn[i]) near = 1; if (near) continue;
        last = null; const h = T.at(x, z); if (T.dk || T.tn || T.rtn) continue;
        if (last && last !== r) { other++; continue; }   // another way is laid through the bed there, nearer than the line (a crossing: tools/seam.test.mjs counts those)
        const hy = r.hy[b.i] + (r.hy[b.i + 1] - r.hy[b.i]) * b.t, e = Math.abs(h - hy); cols++;
        if (e > 1.5) { off++; if (e > worst) worst = e; if (!eg) eg = `at ${x - .5}, ${z - .5}: the line at ${hy.toFixed(1)}, the land at ${h.toFixed(1)}`; }
      }
      if (off) { bad++; console.log(`FAIL ${seed}/${site.join('+')} loop ${r.key}, the hall by point ${q.i}: ${off} columns of the bed are not at the height of the line, e.g. ${eg}`); }
    }
  }
}
console.log(`gw ${GW}: ${halls} station halls, ${cols} columns of their beds (and ${other} where another way is laid through the bed), ${bad} halls with a bed off its line${bad ? ' (worst ' + worst.toFixed(1) + ' cells)' : ''}`);
assert.ok(halls >= 4, 'too few halls to tell');
if (bad) { console.log(bad + ' FAILED'); process.exit(1); }
console.log('ok');

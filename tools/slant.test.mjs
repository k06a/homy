// The way of a car that stands in the middle of a road eases into its lane (Navi.slant, src/game/73_navi.js; the rule "A way that starts
// where a car stands eases into its lane" of docs/ARCHITECTURE.md). Judged by the body: a long one drives with its middle on the way,
// along it, and its nose must stay over the lane's own strip.
// Run: node tools/slant.test.mjs
import assert from 'node:assert/strict';
import { game } from './gen/load.mjs';
const W = await game(), Navi = W.G.Navi, LEN = 42;
const side = (l, s) => { const p = Navi.at(l, s), q = Navi.at(l, Math.min(l.L, s + 1)), o = Navi.at(l, Math.max(0, s - 1)), d = Math.hypot(q.x - o.x, q.z - o.z) || 1; return { x: p.x + (q.x - o.x) / d * LEN / 2, z: p.z + (q.z - o.z) / d * LEN / 2 }; };   // where the nose is
// 1. a straight road, the lane 12 cells aside, to either side
for (const o of [12, -12]) { const P = [[0, 0]]; for (let x = 0; x <= 400; x += 8) P.push([x, o]); const l = Navi.line(P), s = Navi.slant(l, LEN * 2.3);
  const nose = l => { let m = 0; for (let i = 0; i < l.L - 2; i++) m = Math.max(m, side(l, i).z * Math.sign(o)); return m; };
  assert.ok(nose(l) > 20, `the bare way puts the nose over the kerb (${nose(l).toFixed(1)})`);
  assert.ok(nose(s) < 14, `the eased one keeps it by the lane (${nose(s).toFixed(1)}, the lane at 12)`);
  assert.deepEqual([...s.pts[0]], [0, 0]); assert.deepEqual([...s.pts[s.pts.length - 1]], [400, o]);
  assert.ok(s.pts.every((p, i) => !i || p[0] > s.pts[i - 1][0]), 'it never goes back');
  assert.ok(s.pts.filter(p => p[0] > LEN * 2.3).every(p => p[1] === o), 'past the ease it is the lane'); }
// … and with the corners of the step rounded, as the net gives it (the lane begins 9 cells on)
{ const P = [[0, 0], [1, 6], [2, 7], [2, 9], [4, 10], [6, 11], [8, 12], [9, 12]]; for (let x = 19; x <= 403; x += 16) P.push([x, 12]); const s = Navi.slant(Navi.line(P), LEN * 2.3); let m = 0; for (let i = 0; i < s.L - 2; i++) m = Math.max(m, side(s, i).z);
  assert.ok(m < 14, `a rounded step is eased too (the nose ${m.toFixed(1)}, the lane at 12)`); }
// 2. the road bends within the ease: the way keeps between the middle of the road and the lane
{ const R = 120, P = [[0, 0]]; for (let a = 0; a <= 1.5; a += .05) P.push([(R - 12) * Math.sin(a), R - (R - 12) * Math.cos(a)]); const s = Navi.slant(Navi.line(P), LEN * 2.3);
  for (const p of s.pts) { const r = Math.hypot(p[0], p[1] - R); assert.ok(r < R + .5 && r > R - 12.5, `a point ${(R - r).toFixed(1)} from the middle line`); } }
// 3. a way round a corner, a way that begins in its lane and one too short stay as they are
for (const P of [[[0, 0], [0, 24], [400, 24]], [[0, 0], [8, 0], [400, 0]], [[0, 0], [0, 12], [20, 12]]]) { const l = Navi.line(P); assert.equal(Navi.slant(l), l); }
console.log('✓ slant: out of the middle of the road into the lane, the nose over the lane all the way');

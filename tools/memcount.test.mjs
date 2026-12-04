// The count of what JavaScript holds keeps its own pace: node tools/memcount.test.mjs (no browser: the game in a Node vm)
// The efficiency audit of build 568 found the count among the costs of a quiet frame: Mem.step weighed one part a frame, so the parts
// that walk what they weigh (the lots of the street, the far tiles, the plans of the towns) were walked six times a second and left
// megabytes of garbage a second, for a number read once in five seconds (the Memory row of the menu, the line of the log).
// RULE ("The count of memory keeps its own pace", docs/ARCHITECTURE.md): a measure is taken as often as its reader reads it, not as
// often as the frame comes. Here:
// 1. after the first round no part is weighed more often than once in Mem.round, whatever the frame rate;
// 2. no frame weighs more than one part, and a frame between two weighings calls no part at all;
// 3. the first round goes one part a frame, so the count is whole within a dozen frames of a start;
// 4. a part with a longer period of its own (reg(..., every)) keeps it;
// 5. Mem.all() (a worker asked for its sum, a test) weighs every part at once, and the sum is the sum of the parts.
import { game } from './gen/lib.mjs';
const W = await game(), G = W.G, M = G.Mem;
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('✗ ' + m); } };
const ROUND = M.round;
ok(ROUND >= 2000 && ROUND <= 10000, `Mem.round ${ROUND} ms: between the reader's five seconds and a count that says nothing`);
ok(M.parts.length >= 8, 'the parts of 97_mem.js are registered: ' + M.parts.length);
const real = M.parts, calls = {}; let inFrame = 0;
M.parts = [['a', 0], ['b', 0], ['c', 0], ['slow', 12], ['d', 0]].map(([k, ev], i) => { calls[k] = []; return [k, () => { inFrame++; calls[k].push(T); return (i + 1) * 1000; }, ev * 1000, -1e9]; });
M.jsN = 0; M.js = 0; M.jsv = {}; M.jsT = -1e9;
let T = 1e6, most = 0; const N = M.parts.length;
// 3. the first round
for (let f = 0; f < N; f++) { inFrame = 0; M.step(false, T); most = Math.max(most, inFrame); T += 1000 / 60; }
ok(Object.values(calls).every(c => c.length === 1), 'the first round weighs every part once in as many frames as there are parts: ' + JSON.stringify(Object.values(calls).map(c => c.length)));
ok(M.js === 15000, 'the sum after the first round is the sum of the parts: ' + M.js);
// 1, 2, 4. sixty seconds at 60 and at 240 frames a second
for (const fps of [60, 240]) {
  for (const k in calls) calls[k].length = 0; const t0 = T, SEC = 60;
  for (let f = 0; f < SEC * fps; f++) { inFrame = 0; M.step(false, T); most = Math.max(most, inFrame); T += 1000 / fps; }
  for (const k in calls) {
    const c = calls[k], per = k === 'slow' ? 12000 : ROUND; let gap = 1e9; for (let i = 1; i < c.length; i++) gap = Math.min(gap, c[i] - c[i - 1]);
    ok(gap >= per - 1, `${fps} fps: part ${k} is weighed ${Math.round(gap)} ms after its last time, under its period of ${per}`);
    ok(c.length <= SEC * 1000 / per + 1, `${fps} fps: part ${k} weighed ${c.length} times in ${SEC} s`);
    ok(c.length >= SEC * 1000 / (per * 2.5), `${fps} fps: part ${k} weighed only ${c.length} times in ${SEC} s: the count went stale`);
  }
}
ok(most === 1, 'no frame weighs more than one part: ' + most);
// 5. the whole count at once
for (const k in calls) calls[k].length = 0; M.js = 0; M.jsv = {};
const sum = M.all();
ok(Object.values(calls).every(c => c.length === 1) && sum === 15000 && M.js === 15000, 'Mem.all weighs every part once: ' + sum);
// the real parts answer numbers in a world-less game too
M.parts = real; M.jsN = 0; M.js = 0; M.jsv = {};
const all = M.all(); ok(all > 0 && Number.isFinite(all), 'the real parts sum to a number: ' + all);
console.log(bad ? `✗ memcount: ${bad} failed` : `✓ memcount: the count of memory keeps its pace (round ${ROUND} ms, ${real.length} parts)`);
process.exit(bad ? 1 : 0);

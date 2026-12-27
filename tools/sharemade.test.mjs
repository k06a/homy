// What the page tells a worker of its settlements is what was sited, never what the game hung on them: node tools/sharemade.test.mjs
// A worker that starts later (the pool fell, or it rested while the page was hidden) is told every settlement the page knows
// (StShare.all). Those that came from a worker were copied as they stood, with a half-made plan (s.pj) that holds the land and its
// buffers of the graphics card: the copy threw, in every frame again, and the world stood still for good.
// 1. the settlements a page got from a worker, from its preview or made itself are told as they were sited, whatever hangs on them;
// 2. a land that cannot be told does not stop the game: the pool is down and starts again later, the page makes its land meanwhile.
import assert from 'node:assert/strict';
import { game, house, land } from './gen/lib.mjs';
const spec = { seed: 42 }, mk = async () => { const W = await game(); return { W, L: land(W, spec, house(W, spec)).L }; };
const A = await mk(), B = await mk(), WA = A.W, WB = B.W, TA = A.L.T, TB = B.L.T;
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
for (let gz = -3; gz <= 3; gz++) for (let gx = -3; gx <= 3; gx++) WA.Settle.cell(TA, gx, gz);
const told = structuredClone(WA.StShare.all(TA)), text = l => JSON.stringify([...l].sort((a, b) => a[0] - b[0]), (k, v) => ArrayBuffer.isView(v) ? [...v] : v);
WB.StShare.put(TB, structuredClone(told));
for (const [k] of told) assert.ok(TB._stm.has(k), 'the page has the cell');
const was = text(structuredClone(WB.StShare.all(TB)));
// the game hangs its own things on them: a half-made plan that holds what no message can carry, a record, a field nobody named here
let n = 0; const job = () => {}; for (const c of TB._stm.values()) if (c.s) { n++; c.s.pj = { L: B.L, vao: job }; c.s.plan = { L: B.L, f: job }; c.s.wv = { f: job }; c.s.other = job; }
assert.ok(n > 5, `settlements: ${n}`);
let now = null; try { now = text(structuredClone(WB.StShare.all(TB))); } catch (e) { assert.fail('the settlements cannot be told to a worker: ' + e.message); }
assert.equal(now, was, 'they are told as they were sited');
assert.ok(structuredClone(WB.StShare.since(TB, [])).length === TB._stm.size, 'and so are the ones since the preview');
pass(`${n} settlements with half-made plans on them are told as they were sited`);
{ const P = WB.LodPool, h = P.hello; let k = 0; P.hello = () => { throw new Error('test: it cannot be told'); }; const w = { postMessage() { k++; }, terminate() {} };
  P.ws = [w]; P.ok = true; B.L.pid = 0; let r = null; try { r = P.use(B.L); } catch (e) { assert.fail('the throw reaches the frame: ' + e.message); } finally { P.hello = h; }
  assert.ok(r === false && !P.ok && !B.L.pid && k === 0, 'the pool is down, the land has no workers');
  pass('a land that cannot be told: the pool is down for a while, the frame goes on'); }

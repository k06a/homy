// The performance pipeline itself (src/game/98_perf.js, tools/perf.lib.mjs), without a browser.
//   node tools/perf.test.mjs
// · the clocks: every per-frame entry of the game gets one (a renamed system must not fall out of the profile into the "dark" time);
// · the own time: nested clocks add up to the frame, never twice;
// · spikes: a frame three times the running median is caught with the systems that grew, ordinary frames are not;
// · the comparison: a change inside the noise of the turns is no change, a real one is caught, counters have their floors.
import { game } from './gen/load.mjs';
import { fold, compare, markdown, overBudget, METRICS } from './perf.lib.mjs';
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const W = await game(), P = W.Perf;
// ---- clocks ----
P.hook();
ok(P.miss.length === 0, 'every listed Land method exists' + (P.miss.length ? ': missing ' + P.miss.join(', ') : ''));
const must = ['Walk.update', 'Walk.draw', 'Walk.scene', 'Walk.casters', 'Town.update', 'Town.draw', 'Shadow.update', 'Land.gen', 'Land.update', 'Land.lightTick', 'Land.meshChunk', 'Land.lodPump', 'Render.frame', 'Quality.tick', 'Sea.tick', 'Fauna.update', 'BigMap.tick', 'Minimap.tick', 'Beam.frame'];
const lacking = must.filter(l => !P.ix.has(l));
ok(!lacking.length, `the main systems have clocks (${P.lab.length} labels)` + (lacking.length ? ': no ' + lacking.join(', ') : ''));
ok(Object.keys(W.PERF_BUDGET).filter(l => !/^\(/.test(l) && l !== 'gl.upload').every(l => P.ix.has(l)), 'every budget names a system that has a clock');
// own time: a fake system with a nested one; the outer one's own time excludes the inner one
{
  const o = { tick() { const t = performance.now(); while (performance.now() - t < 6); o.step(); }, step() { const t = performance.now(); while (performance.now() - t < 4); } };
  W.G.FakeSys = o; P.hooked = false; P.hook(); delete W.G.FakeSys;
  P.begin('own'); P.fb(performance.now()); o.tick(); P.fe(); const r = P.end();
  const a = r.sys['FakeSys.tick'], b = r.sys['FakeSys.step'];
  ok(a && b && Math.abs(a.mean - 6) < 1.5 && Math.abs(b.mean - 4) < 1.5, `own time: outer ${a && a.mean} ms (6), inner ${b && b.mean} ms (4)`);
  ok(r.dark < 1, `the clocks add up to the frame (dark ${r.dark} ms)`);
}
// spikes: 60 frames of ~2 ms, one of 30 ms
{
  P.begin('spk');
  for (let f = 0; f < 80; f++) { P.fb(performance.now()); P.ft0 = performance.now() - (f === 70 ? 30 : 2 + (f % 3) * .2); P.fe(); }
  const r = P.end();
  ok(r.spikes === 1 && r.spikeList[0].f === 70, `one spike, at frame 70 (${r.spikes}: ${JSON.stringify(r.spikeList.map(s => s.f))})`);
  ok(Math.abs(r.cpu.p50 - 2.2) < .3 && r.cpu.max >= 29, `frame times: p50 ${r.cpu.p50}, max ${r.cpu.max}`);
}
P.on = false;
// ---- the comparison ----
const rep = (name, cpu, o = {}) => ({ name, sec: 10, cpu: { mean: cpu, p95: cpu * 2, max: cpu * 4 }, spikes: o.spikes || 0, slow: o.slow || 0, miss: o.miss || 0, gens: o.gens || 0, upMB: 1, draws: o.draws || 500, tris: 3e5, dark: .2, sys: { 'Walk.scene': { mean: cpu / 3, budget: 2.5 }, 'Land.gen': { mean: o.gen || 0, budget: 0 } } });
const runs = (v, o) => v.map(c => [rep('drive', c, o)]);
{
  const A = fold(runs([10, 11, 10.5])), same = fold(runs([10.4, 10.9, 10.2])), slow = fold(runs([12.5, 13, 12.8])), fast = fold(runs([8, 8.2, 8.1]));
  ok(compare(A, same).verdict === 'ok', 'the same build in other turns: no verdict');
  const c = compare(A, slow); ok(c.verdict === 'worse' && c.worse.some(r => r.key === 'cpu.mean'), `20% slower is caught (cpu.mean ${c.rows.find(r => r.key === 'cpu.mean').ratio.toFixed(2)}×)`);
  ok(compare(A, fast).better.some(r => r.key === 'cpu.mean') && compare(A, fast).verdict === 'ok', '20% faster is reported as better, not as a failure');
  const noisy = fold(runs([8, 14, 11])), noisy2 = fold(runs([9, 15, 12.5]));
  ok(compare(noisy, noisy2).verdict === 'ok', 'a change inside the spread of the turns is not a regression');
  ok(compare(fold(runs([10, 10, 10], { draws: 500 })), fold(runs([10, 10, 10], { draws: 503 }))).verdict === 'ok', 'three more draws is under the floor');
  ok(compare(fold(runs([10, 10, 10], { draws: 500 })), fold(runs([10, 10, 10], { draws: 560 }))).worse.some(r => r.key === 'draws'), '60 more draws (12%) is a regression');
  ok(compare(fold(runs([10, 10, 10])), fold(runs([10, 10, 10], { gens: 20 }))).worse.some(r => r.key === 'sync gens'), 'columns made on the main thread where there were none: a regression');
  // a spike is relative to the running median: when every frame gets faster the same hitches stand out more and count as more spikes.
  // That must not fail a PR; frames over 50 ms (absolute, the hitch a player sees) are what gates.
  ok(compare(fold(runs([30, 30, 30], { spikes: 3, slow: 3 })), fold(runs([15, 15, 15], { spikes: 12, slow: 3 }))).verdict === 'ok', 'faster frames with the same hitches: more spikes by the median, no regression');
  // ...but with the frames as fast as before, more spikes are more jank: the ratchet on spikes/min (the flight of build 412: 12 → 30 a minute)
  { const c = compare(fold(runs([10, 10, 10], { spikes: 2 })), fold(runs([10, 10, 10], { spikes: 5 })));
    ok(c.verdict === 'worse' && c.worse.some(r => r.key === 'spikes/min'), `the same frame time with 2.5 times the spikes is a regression (${c.verdict}: ${c.worse.map(r => r.key)})`); }
  { const c = compare(fold(runs([10, 10, 10], { spikes: 5 })), fold(runs([10, 10, 10], { spikes: 2 })));
    ok(c.verdict === 'ok' && c.better.some(r => r.key === 'spikes/min'), 'fewer spikes at the same frame time: better, no regression'); }
  ok(compare(fold(runs([30, 30, 30], { slow: 3 })), fold(runs([30, 30, 30], { slow: 12 }))).worse.some(r => r.key === 'slow/min'), 'more frames over 50 ms: a regression');
  // a frame or two in a short scenario is the chance of a turn, not the build: the idle scenario of 8 s read 3.7 → 15 spikes a minute
  // (half a spike → two) for a PR that had not changed the game at all. The same rates over a scenario long enough to hold them still gate
  { const short = (v, o) => v.map((c, i) => [Object.assign(rep('idle', c, { spikes: o.spikes[i], slow: o.slow ? o.slow[i] : 0 }), { sec: 8 })]);
    const c = compare(fold(short([4, 4], { spikes: [0, 1] })), fold(short([4, 4], { spikes: [2, 2] })));
    ok(c.verdict === 'ok', `8 s, half a spike → two: no verdict (${c.worse.map(r => r.key)})`);
    ok(compare(fold(short([4, 4], { spikes: [0, 0], slow: [0, 1] })), fold(short([4, 4], { spikes: [0, 0], slow: [2, 2] }))).verdict === 'ok', '8 s, one more frame over 50 ms: no verdict');
    const d = compare(fold(short([4, 4], { spikes: [1, 1] })), fold(short([4, 4], { spikes: [6, 7] })));
    ok(d.worse.some(r => r.key === 'spikes/min'), '8 s, one spike → six: a regression');
    const long = (v, sp) => v.map((c, i) => [Object.assign(rep('soak', c, { spikes: sp[i] }), { sec: 120 })]);
    ok(compare(fold(long([4, 4], [7, 8])), fold(long([4, 4], [30, 30]))).worse.some(r => r.key === 'spikes/min'), 'two minutes, 3.7 → 15 spikes a minute: a regression'); }
  // a scenario where the world fills in while measured (cold): the faster build shows more in the same seconds, so its draws are no regression
  const fill = (v, o) => v.map(c => [Object.assign(rep('cold', c, o), { fill: 1 })]);
  ok(compare(fold(fill([10, 10, 10], { draws: 220 })), fold(fill([10, 10, 10], { draws: 320 }))).verdict === 'ok', 'more draws while the world fills in faster: not a regression');
  ok(compare(fold(fill([10, 10, 10])), fold(fill([13, 13, 13]))).worse.some(r => r.key === 'cpu.mean'), 'but a slower frame still is, in that scenario too');
  const md = markdown(slow, compare(A, slow), { a: 'main', b: 'PR' });
  ok(/❌/.test(md) && /\| drive \|/.test(md), 'the table names the failing metric and the scenario');
  const ob = overBudget(fold(runs([10, 10, 10], { gen: 5 })));
  ok(ob.length && ob[0][1] === 'Land.gen', 'systems over budget come first by how far over: ' + JSON.stringify(ob[0]));
  ok(Object.values(METRICS).every(m => m.length >= 4), 'every metric has a reader, a tolerance, a floor and a gate');
}
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);

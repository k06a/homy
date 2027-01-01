// The performance pipeline itself (src/game/98_perf.js, tools/perf.lib.mjs), without a browser.
//   node tools/perf.test.mjs
// · the clocks: every per-frame entry of the game gets one (a renamed system must not fall out of the profile into the "dark" time);
// · the own time: nested clocks add up to the frame, never twice;
// · spikes: a frame three times the running median is caught with the systems that grew, ordinary frames are not;
// · the comparison: a change inside the noise of the turns is no change, a real one is caught, counters have their floors;
// · the verdict: the same build against itself passes (two turns alone would fail it most of the time), a slow build fails, and only
//   the scenario under suspicion is run again.
import { game } from './gen/load.mjs';
import { fold, compare as compareN, ab, markdown, overBudget, again, METRICS, TURNS } from './perf.lib.mjs';
const compare = (A, B) => compareN(A, B, { turns: 2 });   // (what counts by its size; how many turns a verdict needs is tested after)
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const W = await game(), P = W.Perf;
// ---- clocks ----
P.hook();
ok(P.miss.length === 0, 'every listed Land method exists' + (P.miss.length ? ': missing ' + P.miss.join(', ') : ''));
const must = ['Walk.update', 'Walk.draw', 'Walk.scene', 'Walk.casters', 'Town.update', 'Town.draw', 'Shadow.update', 'Land.gen', 'Land.update', 'Land.lightTick', 'Land.meshChunk', 'Land.lodPump', 'Render.frame', 'Quality.tick', 'Sea.tick', 'Fauna.update', 'BigMap.tick', 'Minimap.tick', 'Beam.frame'];
const lacking = must.filter(l => !P.ix.has(l));
ok(!lacking.length, `the main systems have clocks (${P.lab.length} labels)` + (lacking.length ? ': no ' + lacking.join(', ') : ''));
// A system without a clock hides in the one that calls it: the turf that grows back (Relax.tick) took a tenth of a second of a phone and the
// report charged it to Walk.update. Whatever a system with a clock calls by the name of a per-frame entry has a clock of its own
{
  const HOOK = W.PERF_HOOK, hid = new Set();
  for (const [n, o] of Object.entries(W.G)) { if (!o || typeof o !== 'object' || n === 'Perf') continue; for (const k of Object.keys(o)) { let f = o[k]; if (!HOOK.test(k) || typeof f !== 'function') continue; while (f.__perf || f.__made && f.__perf) f = f.__perf;
    for (const m of Function.prototype.toString.call(f).matchAll(/\b([A-Z]\w+)\.(\w+)\(/g)) if (HOOK.test(m[2]) && m[1] !== 'InstBatch' && !W.G[m[1]]) hid.add(`${m[1]}.${m[2]} (called by ${n}.${k})`); } }   // (InstBatch: a class, its batches are named by who draws them)
  ok(!hid.size, 'every system called in a frame has a clock of its own' + (hid.size ? ': not ' + [...hid].join(', ') : ''));
}
ok(Object.keys(W.PERF_BUDGET).filter(l => !/^\(/.test(l) && l !== 'gl.upload').every(l => P.ix.has(l)), 'every budget names a system that has a clock');
// own time: a fake system with a nested one; the outer one's own time excludes the inner one. The clock is a made-up one that the fake
// system itself moves (6 ms, then 4 ms inside): on the real clock a busy machine stretched the waits and the check failed by chance
{
  const real = performance.now; let T = 1000; performance.now = () => T;
  try {
    const o = { tick() { T += 6; o.step(); }, step() { T += 4; } };
    W.G.FakeSys = o; P.hooked = false; P.hook(); delete W.G.FakeSys;
    P.begin('own'); P.fb(performance.now()); o.tick(); P.fe(); const r = P.end();
    const a = r.sys['FakeSys.tick'], b = r.sys['FakeSys.step'];
    ok(a && b && Math.abs(a.mean - 6) < .01 && Math.abs(b.mean - 4) < .01, `own time: outer ${a && a.mean} ms (6), inner ${b && b.mean} ms (4)`);
    ok(r.dark < .01 && Math.abs(r.cpu.mean - 10) < .01, `the clocks add up to the frame (frame ${r.cpu.mean} ms of 10, dark ${r.dark} ms)`);
  } finally { performance.now = real; }
}
// ---- NOTHING IS BUILT ON THE MAIN THREAD: the makers are found by their names; a build is charged with its own time (what a maker it
// called was charged with is not counted twice, what was too short to be one stays with the caller); a frame and the time beside the
// frames are told apart; where no worker lives the page is the builder and nothing is written down ----
{
  const real = performance.now; let T = 5000; performance.now = () => T;
  const pool = W.LodPool.ok, fr = W.Land.fr;
  try {
    const o = { make() { T += 3; o.cell(); o.plan(); }, cell() { T += 2; }, plan() { T += .2; }, look() { T += 9; } };
    W.G.FakeMk = o; P.hooked = false; P.hook(); delete W.G.FakeMk;
    ok(P.mdN > 100, `the makers are found, not listed: ${P.mdN} members are watched`);
    ok(!W.LodPool.gen.__made && !W.Land.prototype.lodTile.__made && !W.UIStart.build.__made, 'the door to the workers, the upload of a tile a worker made and the page\'s own panels are not builds');
    ok(['Settle.step', 'Land.gen', 'Land.remesh', 'Land.lodData'].every(l => { const [m, k] = l.split('.'); return (m === 'Land' ? W.Land.prototype : W.G[m])[k].__made; }), 'the per-frame entries that build in steps are watched too');
    P.md.clear(); W.LodPool.ok = true; W.Land.fr = 1; P.begin('made'); P.fb(performance.now()); o.make(); o.look(); P.fe();
    W.Land.fr = 0; o.cell(); const r = P.end();
    const L = Object.fromEntries(r.made.list.map(e => [e[0], e]));
    ok(L['FakeMk.make'] && Math.abs(L['FakeMk.make'][2] - 3.2) < .01, `a maker is charged with its own time and with what was too short to be a build (${L['FakeMk.make'] && L['FakeMk.make'][2]} ms of 3.2)`);
    ok(L['FakeMk.cell'] && L['FakeMk.cell'][1] === 2 && Math.abs(L['FakeMk.cell'][2] - 2) < .01 && Math.abs(L['FakeMk.cell'][3] - 2) < .01, 'the maker it called has its own line: 2 ms in the frame, 2 ms beside the frames');
    ok(!L['FakeMk.plan'] && !L['FakeMk.look'], 'a short call is no build, a member that makes nothing by its name is not watched');
    ok(Math.abs(r.made.ms - 5.2) < .01 && Math.abs(r.made.off - 2) < .01 && r.made.n === 3, `the report adds them up (${r.made.ms} ms in frames, ${r.made.off} beside, ${r.made.n} builds)`);
    ok(/BUILDS ON THE PAGE 3/.test(P.line(Object.assign({ over: [], blindBy: [] }, r))), 'the line of the run names the builds');
    P.md.clear(); W.LodPool.ok = false; o.make();
    ok(P.md.size === 0, 'where no worker lives the page is the only builder: nothing is written down');
  } finally { performance.now = real; W.LodPool.ok = pool; W.Land.fr = fr; }
}
// ---- whose the draw calls are: the innermost system with a clock, the shadow pass apart; a system's draws can be left out; and what
// the drawing of each system costs, found by leaving it out (Perf.gpu), on a made-up card whose costs are known ----
{
  const real = performance.now; let T = 5000; performance.now = () => T;
  try {
    const drawn = []; let ms = 0;   // the made-up card: a call of drawElements costs 1.5 ms, an instanced one 1.5 ms
    const g = { drawElements(m, n) { drawn.push('e' + n); ms += 1.5; }, drawArrays(m, f, n) { drawn.push('a' + n); }, drawElementsInstanced(m, n, t, o, k) { drawn.push('i' + n * k); }, drawArraysInstanced(m, f, n, k) { drawn.push('s' + n * k); ms += 1.5; } };
    const B = { draw() { g.drawArraysInstanced(5, 0, 4, 10); } }, A = { draw() { g.drawElements(4, 300); g.drawElements(4, 600); B.draw(); }, casters() { A.draw(); } };
    W.G.DrawA = A; W.G.DrawB = B; P.hooked = false; P.hook(); delete W.G.DrawA; delete W.G.DrawB; P.hookDraw(g);
    const ish0 = P.ish; P.ish = P.ix.get('DrawA.casters');
    g.drawElements(4, 3); ok(drawn.length === 1 && P.dn.every(v => !v), 'the profiler off: a draw call goes through and nothing is counted');
    P.begin('draws'); P.fb(T); A.draw(); A.casters(); g.drawArrays(4, 0, 30); P.fe(); let r = P.end();
    const by = Object.fromEntries(r.by.map(e => [e[0], e[1] + ' ' + e[2]]));
    ok(by['DrawA.draw'] === '2 300' && by['DrawB.draw'] === '1 20', `draws and triangles go to the innermost system with a clock (A ${by['DrawA.draw']}, B inside it ${by['DrawB.draw']})`);
    ok(by['shadow DrawA.draw'] === '2 300' && by['shadow DrawB.draw'] === '1 20', `the same systems in the shadow pass are counted apart (${by['shadow DrawA.draw']}, ${by['shadow DrawB.draw']})`);
    ok(by['(no clock)'] === '1 10', `a draw outside every clock has its own line (${by['(no clock)']})`);
    P.begin('skip'); P.skip = new Uint8Array(P.dn.length); P.skip[P.ix.get('DrawB.draw')] = 1; drawn.length = 0; A.draw(); P.skip = null; r = P.end();
    ok(drawn.join() === 'e300,e600' && r.by.some(e => e[0] === 'DrawB.draw'), `the draws of a system left out are counted and not drawn (drawn: ${drawn.join()})`);
    // the land by level of detail: the draws made under a tag (Land.drawPass: 1 exact voxels, 2 + k the far level k), the shadow pass apart
    P.begin('levels'); P.fb(T); P.tag = 1; g.drawElements(4, 300); P.tag = 3; g.drawElements(4, 60); g.drawElements(4, 30); P.tag = 0; g.drawElements(4, 9);
    P.sh++; P.tag = 2; g.drawElements(4, 12); P.tag = 0; P.sh--; P.fe(); r = P.end();
    const lv = Object.fromEntries(r.land.map(e => [e[0], e[1] + ' ' + e[2]]));
    ok(lv['exact voxels'] === '1 100' && lv['0.8 m cubes'] === '2 30' && lv['shadow 0.4 m cubes'] === '1 4' && r.land.length === 3, `the land's draws and triangles by level of detail (${JSON.stringify(lv)})`);
    P.begin('levels'); ok(P.tag === 0 && P.gn.every(v => !v), 'and a new stretch starts them from nothing');  P.end();
    // the bench: A's two calls 3 ms, B's one 1.5 ms, the shadows 2 ms, the pixels 4 ms (by their number), a little noise by turns
    const R = W.G.Render, S = W.G.Shadow, pix0 = R.pixel, sh0 = S.on; let k = 0;
    const draw = () => { ms = 0; A.draw(); if (S.on) ms += 2; ms += 4 * (R.pixel / pix0) ** 2; };
    const res = await P.gpu({ draw, one: async () => { draw(); T += ms; return ms + (k++ % 2 ? .04 : -.04); }, rep: 7, settle: 1, view: 'made-up' });
    const row = n => (res.rows.find(x => x.part.startsWith(n)) || {}).ms, near = (a, b) => Math.abs(a - b) < .15;   // (the noise of the made-up clock is ±.04, ×4/3 for the pixels)
    ok(near(res.full, 10.5), `the whole frame of the made-up card: ${res.full} ms (10.5)`);
    ok(near(row('DrawA.draw'), 3) && near(row('DrawB.draw'), 1.5), `the cost of a system is the frame less the frame without its draws (A ${row('DrawA.draw')} of 3, B ${row('DrawB.draw')} of 1.5)`);
    ok(near(row('shadows'), 2) && near(row('the pixels'), 4), `the shadows and the pixels have their cost too (${row('shadows')} of 2, ${row('the pixels')} of 4: a quarter of the pixels drawn, scaled to all)`);
    const AIR = ['the light in the air', 'the bloom', 'the tone of the hour'], own = res.rows.filter(x => !AIR.includes(x.part));
    ok(own[0].part.startsWith('the pixels') && own[own.length - 1].part === 'DrawB.draw' && res.rows.every((x, i) => !i || x.ms <= res.rows[i - 1].ms), 'the dearest part leads the table');
    ok(AIR.every(n => Math.abs(row(n)) < .15) && W.G.Shaft.on && W.G.Glare.on && W.G.Tone.on, `the light in the air, the bloom and the tone have a line each, nothing on a card where they cost nothing, and are on again after the bench (${AIR.map(row)})`);
    ok(P.skip === null && S.on === sh0 && R.pixel === pix0 && !P.hold && !P.on, 'after the bench everything is as it was (nothing left out, the shadows, the picture size, the game\'s own frames)');
    // a card that remakes what a change invalidated: after the size of the picture or the shadows changed, six frames cost 50 ms more
    // (targets allocated again, the shadow maps redrawn one a frame). The part that changed it and the part after it must not pay for that
    let lastPix = R.pixel, lastSh = S.on, redo = 0; k = 0;
    const draw2 = () => { if (R.pixel !== lastPix || S.on !== lastSh) { lastPix = R.pixel; lastSh = S.on; redo = 6; } draw(); if (redo > 0) { redo--; ms += 50; } };
    const res2 = await P.gpu({ draw: draw2, one: async () => { draw2(); T += ms; return ms + (k++ % 2 ? .04 : -.04); }, rep: 7, settle: 1, view: 'made-up' });
    const row2 = n => (res2.rows.find(x => x.part.startsWith(n)) || {}).ms;
    ok(near(res2.full, 10.5) && near(row2('DrawA.draw'), 3) && near(row2('DrawB.draw'), 1.5) && near(row2('shadows'), 2) && near(row2('the pixels'), 4),
      `a change that the card answers by remaking things (the picture size, the shadows) is waited out before the timed frame, for the part and for the one after it (whole ${res2.full} of 10.5, A ${row2('DrawA.draw')} of 3, B ${row2('DrawB.draw')} of 1.5, shadows ${row2('shadows')} of 2, pixels ${row2('the pixels')} of 4)`);
    // a device without the card's own timer (every iPhone): the clock is the wall, and the card works behind the page: what the frames
    // before the timed one left in its queue is waited out before the clock starts, or a part measured after 12 untimed frames and a
    // part measured after 4 are not the same measure (Anton's iPhone, 2026-12-03: every part "cost" 60% of the frame, 148 triangles too).
    // The made-up card: a draw takes the page .5 ms and leaves its work in the queue; waiting for the card (sync) pays the queue
    let queue = 0, syncs = 0; const drawQ = () => { draw(); queue += ms; T += .5; }, sync = () => { T += queue; queue = 0; syncs++; };
    const res3 = await P.gpu({ draw: drawQ, sync, wall: 1, rep: 5, settle: 3, burst: 4, view: 'no timer' });
    const row3 = n => (res3.rows.find(x => x.part.startsWith(n)) || {}).ms;
    ok(!res3.timer && near(res3.full, 11) && near(row3('DrawA.draw'), 3) && near(row3('DrawB.draw'), 1.5) && near(row3('shadows'), 2) && near(row3('the pixels'), 4),
      `without the card's timer a timed frame starts on an idle card and is the mean of a few frames in a row (whole ${res3.full} of 11: the card's 10.5 and the page's .5; A ${row3('DrawA.draw')} of 3, B ${row3('DrawB.draw')} of 1.5, shadows ${row3('shadows')} of 2, pixels ${row3('the pixels')} of 4)`);
    // the turn of the bench that ends on the quarter picture (Anton's iPhone, build 548: the view from above said 330×597 for a picture
    // of 660×1194, and the memory after it counted the render targets at the quarter size, 12 MB short): the size in the report is the
    // one the parts were counted at, and the bench hands the picture back at its own size, drawn, before anything reads the memory
    { const w0 = R.rt.w, h0 = R.rt.h; k = 0;
      const drawW = () => { R.rt.w = Math.round(1000 * R.pixel / pix0); R.rt.h = Math.round(600 * R.pixel / pix0); draw(); };
      const res4 = await P.gpu({ draw: drawW, one: async () => { drawW(); T += ms; return ms + (k++ % 2 ? .04 : -.04); }, rep: 6, settle: 1, view: 'made-up' });
      ok(res4.w === 1000 && res4.h === 600, `the picture size of a report is the size the frame was measured at, whichever part came last (${res4.w}×${res4.h} of 1000×600)`);
      ok(R.rt.w === 1000 && R.rt.h === 600, `after the bench the picture is back at its size, drawn, before the memory is read (${R.rt.w}×${R.rt.h} of 1000×600)`);
      R.rt.w = w0; R.rt.h = h0; }
    // a report copied before the run has ended says so (Anton's second report ended in "null": the second view was still being measured
    // and nothing on the screen said it), and the bench names the view it is measuring before the long wait
    ok(P.log.some(t => /no timer: measuring/.test(t)), 'the bench says which view it is measuring before it starts');
    const last0 = P.last, busy0 = P.busy; P.last = null; P.busy = 'gpu';
    ok(/still running/.test(P.copyText()) && !/\nnull$/.test(P.copyText()), 'a report copied while the run goes on says that it is not whole yet');
    P.busy = ''; P.last = [{ name: 'gpu' }]; ok(/\[\{"name":"gpu"\}\]$/.test(P.copyText()) && !/still running/.test(P.copyText()), 'and a finished one ends in its numbers');
    P.last = last0; P.busy = busy0;
    P.ish = ish0;
  } finally { performance.now = real; }
}
// the memory of a report: the game's own count, by part
{
  const M = W.Mem, g0 = M.gpu, t0 = M.texs.lv || 0; M.gpu = g0 + 10 * 1048576; M.setTex('lv', t0 + 31 * 1048576);
  const a = P.mem(); M.gpu = g0; M.setTex('lv', t0); const b = P.mem();
  ok(Math.abs(a.gpu - b.gpu - 10) < .11 && Math.abs(a.tex.lv - (b.tex.lv || 0) - 31) < .11 && Math.abs(a.all - b.all - 41) < .21, `the memory of a report follows the game's count (buffers +${(a.gpu - b.gpu).toFixed(1)} of 10, the light volume +${(a.tex.lv - (b.tex.lv || 0)).toFixed(1)} of 31, the sum +${(a.all - b.all).toFixed(1)} of 41 MB)`);
  ok(/memory .* MB: buffers /.test(P.memLine(a)), 'and reads as one line');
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
const rep = (name, cpu, o = {}) => ({ name, sec: 10, cpu: { mean: cpu, p95: cpu * 2, max: cpu * 4 }, spikes: o.spikes || 0, slow: o.slow || 0, miss: o.miss || 0, gens: o.gens || 0, mem: o.mem != null ? { all: o.mem } : undefined, upMB: 1, draws: o.draws || 500, tris: 3e5, dark: .2, sys: { 'Walk.scene': { mean: cpu / 3, budget: 2.5 }, 'Land.gen': { mean: o.gen || 0, budget: 0 } } });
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
  // memory: shown and compared, not gating yet; a bench in the run (its own report) is left out of the fold
  { const c = compare(fold(runs([10, 10, 10], { mem: 100 })), fold(runs([10, 10, 10], { mem: 130 })));
    ok(c.rows.some(r => r.key === 'mem MB' && r.verdict === 'worse' && !r.gate) && c.verdict === 'ok', '30 MB more of counted memory is shown as worse and does not fail the check yet');
    const f = fold([[rep('drive', 10), { name: 'gpu', bench: 1, views: {} }]]); ok(f.drive && !f.gpu, 'a bench among the reports is not folded with the scenarios'); }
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
  // ---- the verdict needs turns ----
  { const c = compareN(A, slow); ok(c.verdict === 'ok' && c.suspect.some(r => r.key === 'cpu.mean'), `three turns of a build 20% slower: a suspicion, no verdict yet (${TURNS} turns make one)`); }
  const a8 = [10, 11, 10.5, 10.2, 10.8, 10.4, 10.6, 10.1], b8 = [12.5, 13, 12.8, 12.6, 13.1, 12.7, 12.9, 12.4];
  { const c = compareN(fold(runs(a8)), fold(runs(b8))); ok(c.verdict === 'worse' && !c.suspect.length, 'eight turns of it: a regression'); }
  { const c = compareN(fold(runs(a8)), fold(runs([...b8.slice(0, 7), 10.7]))); ok(c.verdict === 'worse', 'one lucky turn of the slow build among eight does not hide it (3 pairs of 64 the wrong way round)'); }
  { const c = compareN(fold(runs([...a8.slice(0, 7), 13.2])), fold(runs(b8))); ok(c.verdict === 'ok' && !c.suspect.length, 'one turn of the base slower than every turn of the head: the turns mix, no regression (the medians alone differ by 20%)'); }
}
// the whole A/B (ab) on made-up turns with the noise of a cloud runner: each number of a turn is its true value times a log-normal factor
{
  let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296, gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const SC = ['idle', 'night', 'drive', 'flight', 'tunnel'], noise = s => Math.exp(s * gauss());
  const one = (name, k) => { const cpu = 10 * k * noise(.08); return { name, sec: 8, cpu: { mean: cpu, p95: cpu * 2 * noise(.1), max: cpu * 5 * noise(.4) }, spikes: Math.round(8 * noise(.5)), slow: Math.round(6 * noise(.5)), miss: .2 * noise(.3), gens: Math.round(12 * noise(.8)), upMB: 1, draws: Math.round(300 * noise(.03)), tris: 3e5, dark: .2, sys: {} }; };
  const trial = async slowIn => { const asked = []; const r = await ab(async scen => { asked.push(scen); return [(scen || SC).map(n => one(n, 1)), (scen || SC).map(n => one(n, slowIn === n ? 1.3 : 1))]; }, { rep: 2 }); return { r, asked }; };
  let fp = 0, two = 0, extra = 0; const N = 3000;
  for (let i = 0; i < N; i++) { const { r, asked } = await trial(null); if (r.cmp.verdict === 'worse') fp++; if (asked.length > 2) two++; extra += asked.slice(2).reduce((a, s) => a + s.length, 0); }
  ok(two / N > .5, `two turns alone suspect the same build in ${(two / N * 100).toFixed(0)}% of the runs (that was the verdict before)`);
  ok(fp / N < .015, `the same build against itself: called slower in ${(fp / N * 100).toFixed(2)}% of ${N} runs (under 1.5%)`);
  ok(extra / N < 9, `and that costs ${(extra / N).toFixed(1)} more scenario turns a run on average (10 are the two turns of five scenarios)`);
  let hit = 0, only = 0; const M = 300;
  for (let i = 0; i < M; i++) { const { r, asked } = await trial('drive'); if (r.cmp.verdict === 'worse' && r.cmp.worse.some(q => q.scen === 'drive' && q.key === 'cpu.mean')) hit++; if (r.more.drive === TURNS - 2) only++; }
  ok(hit / M > .85, `a scenario 30% slower under the same noise: caught in ${(hit / M * 100).toFixed(0)}% of ${M} runs`);
  ok(only / M > .85, `with ${TURNS} turns of that scenario and no more`);
}
// ---- a browser that only ran out of time to start is started again; anything else fails at once ----
{
  const T = () => Object.assign(new Error('Timed out after 30000 ms while waiting for the WS endpoint URL to appear in stdout!'), { name: 'TimeoutError' });
  let n = 0; const v = await again(async () => { if (++n < 3) throw T(); return 'up'; });
  ok(v === 'up' && n === 3, `a start that timed out twice is tried a third time (${n} tries)`);
  n = 0; let e1 = null; try { await again(async () => { n++; throw T(); }); } catch (e) { e1 = e; }
  ok(e1 && n === 3, `after three timeouts the failure is the run's (${n} tries)`);
  n = 0; let e2 = null; try { await again(async () => { n++; throw new Error('Failed to launch the browser process: no such file'); }); } catch (e) { e2 = e; }
  ok(e2 && n === 1, `a failure that is not a timeout is not tried again (${n} tries)`);
}
// ---- a run that starts by itself (?perf=…, ?lbench) begins when the game has started, not after a number of seconds: a saved world that
// is still being opened is neither the start screen nor a world yet, and a run that took it for the start screen broke on the first step ----
{
  const G = W.Game, U = W.UIStart, L = W.Lib, K = W.Walk, keep = { sleep: P.sleep, setSeed: U.setSeed, play: G.play, demo: U.demo, state: G.state, up: G.up, done: L.done, loaded: L.loaded, total: L.total, w: K.w, boot: P.BOOT };
  const seeds = []; let plays = 0;
  P.sleep = ms => new Promise(r => setTimeout(r, Math.min(ms, 2))); U.setSeed = v => { if (!U.demo) throw new TypeError('no preview'); seeds.push(v); }; G.play = () => { plays++; K.w = {}; };
  const go = async o => { try { await P.start(o); return null; } catch (e) { return e; } };
  try {
    // the saved world of the last visit comes up half a second after the run was asked for (a phone needs longer than a computer)
    U.demo = null; G.state = 'start'; G.up = false; K.w = null; setTimeout(() => { G.state = 'walk'; G.up = true; K.w = {}; }, 500);
    P.log.length = 0; const pr = go(); await new Promise(r => setTimeout(r, 20)); const said = P.log.slice();
    let e = await pr;
    ok(said.some(t => /waiting for the game to start/.test(t)), 'a run is never silent: while the game starts, the screen says what the run waits for' + (said.length ? '' : ' (nothing was said)'));
    ok(!e && !seeds.length && !plays && G.state === 'walk', 'a saved world being opened: the run waits for it and goes on in it' + (e ? ` (${e.message})` : seeds.length ? ' (another world was asked of a start screen that is not there)' : ''));
    // no saved world: the start screen comes up, the run makes the world of the scenarios from it
    U.demo = null; G.state = 'start'; G.up = false; K.w = null; L.done = true; L.loaded = L.total = 1;
    setTimeout(() => { U.demo = { seed: 1 }; G.up = true; }, 300);
    e = await go({ seed: 777 });
    ok(!e && seeds.join() === '777' && plays === 1, `the start screen: the world of the scenarios is made once the screen is there (${e ? e.message : 'seed ' + seeds.join() + ', entered ' + plays})`);
    // the game never starts (a question on the screen waits for the player): the run says so in words, it does not break inside the start screen
    U.demo = null; G.state = 'start'; G.up = false; K.w = null; seeds.length = 0; P.BOOT = 300;
    e = await go();
    ok(e && /has not started/.test(e.message) && !seeds.length, `a game that does not start: the run ends with a line that says it (${e ? e.message : 'no error'})`);
  } finally { L.loaded = keep.loaded; L.total = keep.total; P.sleep = keep.sleep; U.setSeed = keep.setSeed; G.play = keep.play; U.demo = keep.demo; G.state = keep.state; G.up = keep.up; L.done = keep.done; K.w = keep.w; P.BOOT = keep.boot; }
  // a run that broke off (the browser killed the page and loaded it again: the same address, the same run, the same death, and nothing
  // on the screen): the next start says where it broke off, and after PERF_AGAIN such starts the run is not begun again
  { const km = P.mark, kd = P.marked, r0 = P.run0; let box = null; P.mark = o => { box = o ? JSON.stringify(o) : null; }; P.marked = () => box && JSON.parse(box);
    try {
      const load = names => { P.run0 = null; P.log.length = 0; return P.resume(names); };   // (a page loaded anew)
      let go1 = load(['drive', 'flight']); P.say('drive: setting up…');
      ok(go1 && P.marked().n === 1 && P.marked().at === 'drive: setting up…' && !P.log.some(t => /loaded again/.test(t)), 'a run keeps for its tab what it is at: ' + box);
      go1 = load(['drive', 'flight']);
      ok(go1 && P.log.some(t => /loaded again in the middle of this run \(1 time\).*"drive: setting up…"/.test(t)), 'the page came anew in the middle of a run: the run says where it broke off and is begun once more (' + P.log.join(' | ') + ')');
      ok(load(['idle']) && P.marked().n === 1 && !P.log.length, 'another run asked for is a new run');
      for (let i = 1; i < W.PERF_AGAIN; i++) load(['idle']);
      const go3 = load(['idle']);
      ok(!go3 && box === null && P.log.some(t => /not begun again/.test(t)), `after ${W.PERF_AGAIN} starts that broke off the run is not begun again and the screen says so (` + P.log.join(' | ') + ')');
      ok(load(['idle']), 'and the address opened once more tries again');
    } finally { P.mark = km; P.marked = kd; P.run0 = r0; P.log.length = 0; } }
  // no run of the page is started by a clock: the lines that read the address start their run at once, and the run waits for the game
  const fs = await import('node:fs'), bad = [];
  for (const f of fs.readdirSync(new URL('../src/game/', import.meta.url))) fs.readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8').split('\n').forEach((l, i) => { if (/location\.search/.test(l) && /\.run\(/.test(l) && /}?,\s*[1-9]\d*\)\s*;?\s*$/.test(l)) bad.push(`${f}:${i + 1}`); });
  const m = /\n}, (\d+)\);[^\n]*\s*$/.exec(fs.readFileSync(new URL('../src/game/98_perf.js', import.meta.url), 'utf8')); if (!m || +m[1] > 0) bad.push('98_perf.js: ' + (m ? m[1] + ' ms' : 'the line that starts the run was not found'));
  ok(!bad.length, 'a run asked for in the address starts with the game, not after a number of seconds' + (bad.length ? ': ' + bad.join(', ') : ''));
}
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);

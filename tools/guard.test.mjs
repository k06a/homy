// Guard (src/game/01_guard.js): no error of one system stops the game, freezes are seen, the error card carries a full report.
//   node tools/guard.test.mjs        (PART=unit: the Node vm part only; PART=page: the browser part only; SHOTS=dir: pictures)
// @parts PART=unit,page
// unit (no browser, the game in a Node vm):
//   1. Guard.run returns what the function returns, keeps `this`, and turns a throw into undefined, counted per kind with its stack;
//   2. the circuit breaker: a system failing on every call rests (back0, then twice as long after a failed try), a healthy try ends the rest;
//   2b. an error reported from outside run() (the frame's own, a worker's, a promise's) is counted and never "rests": nothing would rest;
//   3. the slow list names the deepest slow call (Town.update › Folk.update), the report has build, errors, freezes, systems and the log;
//   4. wrap(): the wrapped method is called through run with its arguments, wrapping twice does nothing;
// page (headless Chrome, a real world; faults injected into live systems):
//   4b. no timer of Guard reads the GPU's state (gl.getError is a sync point): the GL error flag is read when a report is made;
//   5. every module's tick / update / frame is guarded (Guard.armed), a system that throws every frame leaves the frames going,
//      opens the error card once, rests, and works again once the fault is gone;
//   6. the card's report (copied to the clipboard) has the build, the world code, the place, the system, the message and the stack;
//   7. a rejected promise and an error of a page script reach the report; a worker failure is reported as worker:…;
//   8. a freeze: a system that holds a frame for 1.2 s is named in the report; a page script that holds the main thread for 6 s is seen
//      by the watchdog worker (which wrote its note to IndexedDB and takes it back once the page beats again);
//   9. a hang that never ended: the watchdog's note found at the next start makes the crash card say the last visit froze.
import { game } from './gen/lib.mjs';
import assert from 'node:assert/strict';

const PART = process.env.PART || '';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);

if (!PART || PART === 'unit') {
  const W = await game(), G = W.G, Gd = G.Guard, C = G.GUARD;
  // ---- 1. run ----
  const obj = { k: 7, f(a, b) { return this.k + a + b; } };
  assert.equal(Gd.run('T.ok', obj.f, obj, [1, 2]), 10, 'the result and `this` pass through');
  assert.equal(Gd.run('T.bad', () => { throw new TypeError("null is not an object (evaluating 'e.vu[0]')"); }, null, []), undefined, 'a throw becomes undefined');
  const E = [...Gd.errs.values()].find(e => e.sys === 'T.bad');
  assert.ok(E && E.n === 1 && /TypeError/.test(E.msg) && /vu\[0\]/.test(E.msg) && E.stack.includes('guard'), 'the error is kept with its kind and stack: ' + JSON.stringify(E));
  for (let i = 0; i < 3; i++) Gd.run('T.bad', () => { throw new TypeError("null is not an object (evaluating 'e.vu[0]')"); }, null, []);
  assert.equal(E.n, 4, 'the same error is one kind with a count');
  pass('run: result, this, a throw counted per kind with its stack');
  // (the stack of the report shows who asked: the address of the page is cut from every line, the name of a file kept, so 40 calls fit)
  { const st = Gd.trace({ stack: 'TypeError: x\n    at Object.near4 (https://k06a.github.io/homy/?coi=1:807:730658)\n    at Object.walk (blob:https://k06a.github.io/0192178f-ec27:8:677276)\n    at f (file:///a/b/guard.test.mjs:31:46)' });
    assert.ok(!/https?:|blob:|file:/.test(st) && st.includes('near4 :807:730658') && st.includes('walk :8:677276') && st.includes('guard.test.mjs:31:46'), 'the stack of the report without the address of the page: ' + st);
    const long = 'E: x\n' + Array.from({ length: 40 }, (_, i) => '    at Object.f' + i + ' (https://k06a.github.io/homy/?coi=1:807:' + (700000 + i) + ')').join('\n');
    assert.ok(Gd.trace({ stack: long }).includes('f39 :807:700039'), 'a stack of 40 calls is kept whole');
    pass('the stack of a report: 40 calls, no address of the page'); }

  // ---- 2. the circuit breaker ----
  Object.assign(C, { burst: 5, win: 1000, back0: 150, backMax: 1000, heal: 400 });
  let calls = 0, broken = true; const sys = () => { calls++; if (broken) throw new Error('every call'); return 1; };
  for (let i = 0; i < 5; i++) Gd.run('T.loop', sys, null, []);
  const r = Gd.sys.get('T.loop'); assert.ok(r.off > 0 && r.back === 150, 'five errors in a row: the system rests 150 ms (off ' + r.off + ', back ' + r.back + ')');
  for (let i = 0; i < 20; i++) Gd.run('T.loop', sys, null, []);
  assert.equal(calls, 5, 'a resting system is not called');
  await sleep(170); Gd.run('T.loop', sys, null, []);
  assert.equal(calls, 6, 'after the rest one try is made'); assert.equal(r.back, 300, 'the try failed: the next rest is twice as long'); assert.ok(r.off > 0);
  broken = false; await sleep(320);
  assert.equal(Gd.run('T.loop', sys, null, []), 1, 'the fault is gone: the try works'); assert.equal(r.off, 0); assert.equal(r.probe, false);
  for (let i = 0; i < 10; i++) Gd.run('T.loop', sys, null, []);
  assert.equal(calls, 17, 'and the system runs on every call again');
  await sleep(450); Gd.run('T.loop', sys, null, []); assert.equal(r.back, 0, 'a while with no error: the rests start short again');
  pass('circuit breaker: rests 150 → 300 ms, a healthy try ends it, the rests heal');
  // ---- 2b. only what runs through run() can rest ----
  // Anton, build 484: the frame's own error (Guard.fail('frame', e), 1192 of them in 10 s) was put to "rest" 149 times: the log filled
  // with `[frame] rests 60 s`, the report said `resting 60 s` and nothing rested, since nobody calls the frame through run()
  { const n0 = G.Log.lines.length, logs = () => G.Log.lines.slice(n0).filter(l => /\[frame\] rests/.test(JSON.stringify(l))).length;
    for (let i = 0; i < 200; i++) Gd.fail('frame', new Error('every frame'));
    const f = Gd.sys.get('frame'); assert.equal(f.err, 200, 'every error is counted'); assert.equal(f.rests, 0, 'an error reported from outside run() puts nothing to rest'); assert.equal(f.off, 0);
    assert.equal(logs(), 0, 'and the log has no "rests" line for it');
    assert.ok(!/frame: 200 errors.*rest/.test(Gd.report()), 'the report does not say the frame rests');
    pass('errors reported from outside run() are counted and never "rest"'); }

  // ---- 3. slow calls, the report ----
  Object.assign(C, { slow: 20 });
  const busy = ms => { const t = performance.now(); while (performance.now() - t < ms); };
  const t0 = Gd.begin();
  Gd.run('Town.update', () => { busy(5); Gd.run('Folk.update', () => busy(60), null, []); Gd.run('Mind.update', () => busy(2), null, []); }, null, []);
  assert.ok(Gd.slow.some(s => s[0] === 'Town.update › Folk.update' && s[1] >= 55), 'the slow list holds the nested path: ' + JSON.stringify(Gd.slow));
  Object.assign(C, { freeze: 40 }); Gd.end(t0);
  // (in the vm document.hidden is the worker "hole", which reads as true: the freeze rule is checked in the page part; here froze() itself)
  Gd.froze(1234, 'Town.update › Folk.update 1200 ms');
  const rep = Gd.report();
  for (const want of ['=== Homy error report · v0', '--- errors:', '[T.bad] ×4', "evaluating 'e.vu[0]'", '--- freezes: 1 ---', '1234 ms: Town.update › Folk.update', '--- systems with errors ---', 'T.loop:', '--- log ---'])
    assert.ok(rep.includes(want), `the report has "${want}":\n${rep.slice(0, 1500)}`);
  pass('slow calls name the deepest system; the report has build, errors, freezes, systems, log');

  // ---- 4. wrap ----
  const M = { n: 0, tick(a) { this.n += a; return 'r'; } };
  assert.ok(Gd.wrap(M, 'tick', 'M.tick')); assert.equal(Gd.wrap(M, 'tick', 'M.tick'), false, 'twice: no second wrapper');
  assert.equal(M.tick(3), 'r'); assert.equal(M.n, 3); assert.equal(Gd.sys.get('M.tick').n, 1, 'the call went through run');
  M.tick.guarded = (() => { throw new Error('x'); });   // (the wrapper calls the function it closed over, not this property)
  assert.equal(M.tick(1), 'r');
  pass('wrap: arguments, this and result pass, one wrapper only');
}

if (!PART || PART === 'page') {
  const { page: pageTest } = await import('./guard.page.mjs');
  await pageTest(pass);
}
console.log(`✓ guard ok (${ok} checks)`);
process.exit(0);

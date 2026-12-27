// The pool of workers outlives its failures: node tools/poolwatch.test.mjs
// Reported on build 533 (Anton, 2026-12-03, the world 014a…0180): from the air the land was islands with the sky between them, and the
// land a flight came to stayed white for seconds. The log of the report: six workers at the start, none five seconds later. The
// answer of a worker to the question about its memory threw (a renamed function), and ANY error from a worker ended the pool for the
// whole visit (LodPool.fail), so the page made the whole view alone on its one thread.
// RULE (docs/ARCHITECTURE.md, the pool of workers): a failure belongs to what failed. A question that fails in a worker costs that
// question alone; workers that are gone are started again. In that world, with a worker made to fail (PRE below):
// 1. the game is played past the first question about memory: the workers are all there;
// 2. the answer about memory fails: reported, the same workers go on, the question is asked again later;
// 3. columns and far tiles fail in the workers: reported, the same workers go on, the page makes those few itself (Land.gbad, lbad),
//    the land of a new place comes whole (nothing asked for is left, no hand of a worker stays taken) and the workers made most of it;
// 4. a worker dies (a script error): the pool is down, the land goes on, and the pool is back within the first wait (POOLW.t0) with
//    as many workers, the land told to them anew; the land of a new place comes from them;
// 5. it keeps dying: every wait is twice the last one and never over POOLW.max; after a calm time the first wait again;
// 6. a worker that cannot take the land (the 'land' message fails): all of them are started anew, and the land comes.
// And the pool gives back what is not in use (tools/wkmem.test.mjs holds the bounds of a worker itself):
// 7. the page is hidden with no shared world to keep going: the workers are ended, not as a failure (nothing reported, no wait), and
//    none is started while it stays hidden; shown again, as many are started at once, the land is told to them and comes from them;
// 8. the view is complete and nothing is asked for WK_CAP.idle seconds: the lands of the workers are told anew (LodPool.renew), and
//    the land of a new place comes from them.
// PAGE=/path/old.html runs it on another build, LOG=1 prints the log of the game at the end.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { NODRAW } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CODE = '014a961f120001411c780030a2098b0cc3080004000000000000000092c48b0180';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
// In every worker: a message { t: 'boom', on: { kind: n } } makes the next n answers of that kind throw inside LodPool.serve (the
// worker's own code is the page's script, so the lines are added to it where the page makes its Blob).
const INJ = `;(() => { const P = globalThis.G && G.LodPool; if (!P) return; const s = P.serve; let on = {};
  P.serve = function (m) { if (m.t === 'boom') { on = m.on; return null; } if (on[m.t] > 0) { on[m.t]--; throw new Error('test-boom ' + m.t); } return s.call(this, m); }; })();`;
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 400, height: 300, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(inj => { const B = Blob; window.Blob = function (parts, o) { if (o && o.type === 'text/javascript' && typeof parts[0] === 'string' && parts[0].length > 1e5) parts = [parts[0] + inj]; return new B(parts, o); }; window.Blob.prototype = B.prototype;
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 6 }); }, INJ);   // (two workers on any machine)
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')), { timeout: 120000 });
  const ev = js => page.evaluate(js);
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what + ' ' + await ev('JSON.stringify(window.poolSt ? poolSt() : 0)').catch(() => '') + await alive()); };
  // does the game still draw frames: a wait that never ends is told apart from a game that stands
  const alive = async () => { const r = await ev(`new Promise(res => { let n = 0; const w = G.Walk.w, t0 = w.tick, k = () => { n++; requestAnimationFrame(k); }; k();
    setTimeout(() => res(JSON.stringify({ frames: n, steps: w.tick - t0, state: G.Game.state, hidden: document.hidden, errs: [...G.Guard.errs.values()].map(E => E.sys + ': ' + E.msg + ' ×' + E.n + ' ' + String(E.stack || '').slice(0, 400)) })), 2000); })`).catch(e => String(e)); return ' the game in two seconds: ' + r; };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); G.UIStart.typed(${JSON.stringify(CODE)}); 1`); await sleep(8000);
  await ev('G.Game.play(); 1'); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await ev(NODRAW);
  await ev(`window.poolSt = () => { const P = G.LodPool, w = G.Walk.w; return { ok: P.ok, n: P.ws.length, pid: w.pid, busy: P.ws.map(x => [x.busy, x.gb, x.lb, x.ll].join('/')).join(' '), jobs: P.jobs.size, cnt: P.cnt, back: P.back, downs: P.downs,
      todo: w.ltodo.length, loc: w.lloc.length, out: w.lpend.size, ready: w.lready.length, gpend: w.gpend.size, q: w.queue.length, idle: !!w._idle, gbad: w.gbad.size, lbad: w.lbad ? w.lbad.size : -1, genN: w.genN,
      errs: [...G.Guard.errs.values()].filter(E => /^worker/.test(E.sys)).map(E => E.sys + ': ' + E.msg + ' ×' + E.n) }; };
    window.boom = on => { for (const x of G.LodPool.ws) x.postMessage({ t: 'boom', on }); };
    window.jump = d => { const p = G.Walk.p; if (!p.fly) G.Walk.act('fly'); p.x += d; p.y = 150; p.vy = 0; G.Walk.w.lplan = null; };
    window.SETTLED = () => { const s = poolSt(); return !s.todo && !s.loc && !s.out && !s.ready && !s.gpend && !s.q && s.idle; }; 1`);
  const st = async () => JSON.parse(await ev('JSON.stringify(poolSt())'));
  // 1. past the first question about memory (asked 5 s into the game)
  await sleep(9000);
  const s1 = await st(); console.log('the start', JSON.stringify(s1));
  assert.ok(s1.ok && s1.n >= 2 && s1.pid, `the workers are there after the first seconds of the game: ${JSON.stringify(s1)}`);
  assert.equal(s1.errs.length, 0, 'no worker has failed: ' + s1.errs.join(' | '));
  pass(`${s1.n} workers are there 9 s into the game, nothing failed`);
  const N = s1.n;
  await ev('window.WS0 = G.LodPool.ws.slice(); 1');
  const same = () => ev('G.LodPool.ok && G.LodPool.ws.length === WS0.length && G.LodPool.ws.every((w, i) => w === WS0[i])');
  // 2. the answer about memory fails
  await ev('boom({ mem: 1 }); G.Mem.askT = 0; 1');
  await until(`poolSt().errs.some(e => /test-boom mem/.test(e))`, 'the failed answer about memory is reported', 60);
  assert.ok(await same(), 'the same workers go on after a failed answer about memory: ' + JSON.stringify(await st()));
  await ev('for (const w of G.LodPool.ws) w.mheld = -1; G.Mem.askT = 0; 1');
  await until('G.LodPool.ws.every(w => w.mheld >= 0)', 'the question about memory is asked and answered again', 60);
  pass('a failed answer about memory is reported, the workers stay and answer the next one');
  // 3. columns and far tiles fail in the workers
  await until('SETTLED()', 'the land of the start', 600);
  const c0 = (await st()).cnt, g0 = (await st()).genN;
  await ev('boom({ gen: 2, lod: 3 }); jump(3000); 1');
  await until(`poolSt().errs.some(e => /test-boom gen/.test(e)) && poolSt().errs.some(e => /test-boom lod/.test(e))`, 'the failed column and far tile are reported', 240);
  assert.ok(await same(), 'the same workers go on after failed columns and far tiles: ' + JSON.stringify(await st()));
  await until('SETTLED() && poolSt().gbad >= 2 && poolSt().lbad >= 3', 'the land of the new place comes whole', 900);
  await until('/^(0\\/0\\/0\\/0 ?)+$/.test(poolSt().busy)', 'the hands of the workers are free (a fact or a plan may still be under way when the land is whole)', 60);
  const s3 = await st(); console.log('after failed jobs', JSON.stringify(s3));
  assert.ok(await same(), 'the same workers at the end');
  assert.ok(s3.gbad >= 2 && s3.gbad <= 2 * N, `only the failed columns are the page's: ${s3.gbad}`);
  assert.ok(s3.lbad >= 3 && s3.lbad <= 3 * N, `only the failed far tiles are the page's: ${s3.lbad}`);
  assert.ok(/^(0\/0\/0\/0 ?)+$/.test(s3.busy), `no hand of a worker stays taken once the land is whole: ${s3.busy}`);
  assert.ok(s3.cnt - c0 > 20 && s3.genN - g0 > 20, `the workers made the land of the new place: ${s3.cnt - c0} far tiles, ${s3.genN - g0} columns`);
  const holes = await ev(`(() => { const w = G.Walk.w; w.lplan = null; w.lodPlan(); return w.ltodo.length + w.lloc.length; })()`);
  assert.ok(holes <= 8, `a plan made anew wants next to nothing more: ${holes} tiles`);
  pass(`failed jobs (${s3.gbad} columns, ${s3.lbad} far tiles) are made by the page, the same ${N} workers made the rest (${s3.cnt - c0} far tiles, ${s3.genN - g0} columns), no hand left taken`);
  // 4. a worker dies
  const t0 = await ev('G.POOLW.t0');
  await ev(`G.LodPool.upT = performance.now() - 1e6; G.LodPool.ws[0].onerror({ message: 'worker-boom', lineno: 7, preventDefault() {} }); window.TD = performance.now(); 1`);
  const s4 = await st();
  assert.ok(s4.back === t0, `the first wait is POOLW.t0 (${t0} s): ${s4.back}`);
  await until('G.LodPool.ok && !!G.Walk.w.pid', 'the pool is back and holds the land', 40);   // (the workers are told the land at the next look of the game for it, a moment after they are back)
  const s4b = await st(), took = await ev('(performance.now() - TD) / 1000');
  assert.ok(s4b.n === N && s4b.pid && s4b.pid !== s3.pid, `as many workers again, the land told anew: ${JSON.stringify(s4b)}`);
  assert.ok(!(await same()), 'new workers');
  await ev('window.WS0 = G.LodPool.ws.slice(); 1');
  const c1 = s4b.cnt; await ev('jump(6000); 1'); await sleep(1000);
  await until('SETTLED()', 'the land after the new start', 900);
  const s4c = await st(); console.log('after the new start', JSON.stringify(s4c));
  assert.ok(await same() && s4c.cnt - c1 > 20, `the new workers made the land: ${s4c.cnt - c1} far tiles`);
  assert.ok(/^(0\/0\/0\/0 ?)+$/.test(s4c.busy), `no hand stays taken: ${s4c.busy}`);
  pass(`a dead worker: the pool was back in ${took.toFixed(1)} s with ${N} workers and made the land (${s4c.cnt - c1} far tiles)`);
  // 5. it keeps dying
  const waits = [];
  for (let i = 0; i < 7; i++) { await ev(`G.LodPool.reT = 1; G.Walk.w.update(G.Walk.p.x, G.Walk.p.y, G.Walk.p.z, 4, 1, 0); G.LodPool.ws[0] && G.LodPool.ws[0].onerror({ message: 'worker-boom', preventDefault() {} }); 1`); waits.push((await st()).back); }
  const mx = await ev('G.POOLW.max'); console.log('the waits', waits.join(' '));
  for (let i = 1; i < waits.length; i++) assert.ok(waits[i] === Math.min(mx, waits[i - 1] * 2), 'every wait is twice the last one, up to POOLW.max: ' + waits.join(' '));
  assert.ok(waits[waits.length - 1] === mx, 'the longest wait is POOLW.max');
  await ev(`G.LodPool.reT = 1; G.Walk.w.update(G.Walk.p.x, G.Walk.p.y, G.Walk.p.z, 4, 1, 0); G.LodPool.upT = performance.now() - G.POOLW.calm * 1000 - 1; G.LodPool.ws[0].onerror({ message: 'worker-boom', preventDefault() {} }); 1`);
  assert.equal((await st()).back, t0, 'after a calm time the first wait again');
  pass(`a pool that keeps dying waits ${waits.join(', ')} s, and ${t0} s again after a calm time`);
  // 6. a worker that cannot take the land
  await ev('G.LodPool.reT = 1; 1'); await until('G.LodPool.ok && !!G.Walk.w.pid', 'the pool is back', 40);
  const d0 = (await st()).downs;
  await ev(`boom({ land: 1 }); G.LodPool.upT = performance.now() - 1e6; G.LodPool.drop(G.Walk.w); 1`);
  await until(`poolSt().downs > ${d0} && G.LodPool.ok && !!G.Walk.w.pid`, 'the workers are started anew after a land that failed', 60);
  const c2 = (await st()).cnt; await ev('jump(3000); 1'); await sleep(1000);
  await until('SETTLED()', 'the land after that', 900);
  const s6 = await st(); console.log('after a failed land', JSON.stringify(s6));
  assert.ok(s6.ok && s6.n === N && s6.cnt - c2 > 20, `the workers made the land: ${s6.cnt - c2} far tiles`);
  pass(`a worker that could not take the land: all started anew, the land came (${s6.cnt - c2} far tiles)`);
  // 7. hidden and shown
  const vis = on => ev(`(() => { const on = ${on}; Object.defineProperty(document, 'hidden', { configurable: true, get: () => on }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => on ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); })()`);
  const d7 = (await st()).downs, e7 = (await st()).errs.length;
  await ev('G.WK_CAP.nap0 = G.WK_CAP.nap; G.WK_CAP.nap = 1; 1'); await vis(true);
  await until('!G.LodPool.ok && G.LodPool.ws.length === 0 && !G.Walk.w.pid', 'the workers rest once the page is hidden', 30);
  await sleep(4000); const s7 = await st();
  assert.ok(!s7.ok && s7.n === 0 && s7.downs === d7 && s7.errs.length === e7, `hidden: no worker, none started, nothing reported as a failure: ${JSON.stringify(s7)}`);
  await vis(false); await until(`G.LodPool.ok && G.LodPool.ws.length === ${N} && !!G.Walk.w.pid`, 'the workers are back when the page is shown', 30);
  const c7 = (await st()).cnt; await ev('G.WK_CAP.nap = G.WK_CAP.nap0; jump(3000); 1'); await sleep(1000); await until('SETTLED()', 'the land after the rest', 900);
  const s7b = await st(); assert.ok(s7b.ok && s7b.n === N && s7b.cnt - c7 > 20 && s7b.downs === d7, `the land came from the workers started again: ${JSON.stringify(s7b)}`);
  pass(`hidden: the ${N} workers rest; shown: they are back at once and made the land (${s7b.cnt - c7} far tiles)`);
  // 8. nothing to make
  const r8 = await ev('G.LodPool.renN || 0');
  await ev('G.WK_CAP.keep = [G.WK_CAP.idle, G.WK_CAP.low, G.WK_CAP.rest, G.WK_CAP.tight]; G.WK_CAP.idle = 2; G.WK_CAP.low = 0; G.WK_CAP.rest = 0; 1');
  // (facts of the land and models baked ahead still come after the view is complete, on a slow machine for a minute: idle is counted from the last answer)
  await until('SETTLED() && !G.LodPool.jobs.size && performance.now() - G.LodPool.jobT > 2500', 'the workers have nothing to make', 900);
  // (a device with room keeps its workers: a renewal makes the next land late, and is worth it only where memory is short)
  await ev('G.Mem.askT = 0; 1'); await sleep(4000); const roomy = await ev('[G.LodPool.renN || 0, +G.Mem.over().toFixed(2)]');
  assert.equal(roomy[0], r8, `with room in the budget (${roomy[1]} of it in use) the idle workers are kept`);
  await ev('G.WK_CAP.tight = 0; 1');
  await until(`(G.Mem.askT = 0, (G.LodPool.renN || 0) > ${r8})`, 'the idle workers are renewed', 300).catch(async e => { throw new Error(e.message + '\nwhat holds it: ' + await ev('JSON.stringify({ over: G.Mem.over(), cap: G.WK_CAP, land: G.LodPool.ws.map(w => [w.mland, w.memQ, w.busy]), jobs: G.LodPool.jobs.size, held: G.LodPool.jobsHeld(), quiet: (performance.now() - G.LodPool.jobT) / 1000, renT: G.LodPool.renT })')); });
  await ev('[G.WK_CAP.idle, G.WK_CAP.low, G.WK_CAP.rest, G.WK_CAP.tight] = G.WK_CAP.keep; 1');
  const c8 = (await st()).cnt; await ev('jump(3000); 1'); await sleep(1000); await until('SETTLED()', 'the land after the renewal', 900);
  const s8 = await st(); assert.ok(s8.ok && s8.n === N && s8.cnt - c8 > 20, `the land came from the renewed workers: ${JSON.stringify(s8)}`);
  pass(`nothing to make: the lands of the workers are told anew, the next land came from them (${s8.cnt - c8} far tiles)`);
  if (process.env.LOG) console.log(await ev('G.Log.lines.map(l => l.join(" ")).join("\\n")'));
  const bad = errs.filter(e => !/boom/.test(e)); assert.equal(bad.length, 0, 'no error of the page: ' + bad.join(' | '));
  console.log('\nall ' + ok + ' passed');
} finally { await browser.close(); }

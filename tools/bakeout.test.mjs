// A big model is made by a worker: node tools/test.mjs bakeout
// The profile of the flight (build 665) found the picture frozen for a second each time an airport came into sight: the first
// airliner was drawn and meshed inside a frame (0.9 s), and the parts of a windmill likewise (0.5 s a part on a slow machine).
// RULE ("A big model is made by a worker", docs/ARCHITECTURE.md; since "No model is drawn in a frame that can wait for it" every model
// can be asked of a worker, tools/bakewait.test.mjs): a model too big for a frame is drawn and meshed by a worker of
// the pool and the page only takes its buffers; who puts such a thing into the world on its own clock asks first and comes again.
// Here, in the built game:
// 1. the model a worker makes is the model the page makes, byte for byte (every big model of the catalog, parts of mills);
// 2. the first airliner comes into the world with no long piece of work on the page: asking is a millisecond, taking the buffers and
//    making the unit stay under the bound (the code before the rule took the whole second here);
// 3. a part of a mill is asked of a worker and comes by itself; a mill appears only when all its parts are there;
// 4. with no worker the model is made on the page at once, as before; a worker that never answers is given up after Bake.wait.
import './chrome.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), LONG = +(process.env.LONG || 120);   // ms: a long piece (software drawing, 4 cores)
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 800, height: 500, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(250); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, { type: 'cottage', site: [], biome: 'meadow', town: 1 }); G.UIStart.setSeed(${+(process.env.SEED || 20261129)}); G.Game.play(); 1`);
  await until('!!G.Walk.w && !!G.Walk.hud && G.Town.ready()', 'the world');
  const OLD = await page.evaluate(() => !G.Lib.warm);   // (the code before the rule: only part 2 can be asked of it, and it is red there)
  const pool = await page.evaluate(() => !!(G.LodPool.ok && G.LodPool.ws && G.LodPool.ws.length));
  assert.ok(pool, 'the pool of workers is up');
  await page.evaluate(() => {
    window.same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
    window.big = () => G.Lib.items.filter(it => { const S = it.meta.size; return S[0] * S[1] * S[2] > 250 ** 3; }).map(it => it.id);
    window.timed = f => { const t = performance.now(), r = f(); return [performance.now() - t, r]; };
  });

  // 2. the first airliner (asked first: nothing has drawn its model yet)
  const first = await page.evaluate(async () => {
    const it = G.Town.it('plane'), r = { had: !!it._model }, p = G.Walk.p; let ask = 0, n = 0;
    const t0 = performance.now(); let ready;
    for (;;) { const [ms, ok] = timed(() => G.Lib.warm ? G.Lib.warm(it) : true); ask = Math.max(ask, ms); n++; if (ok) break; if (performance.now() - t0 > 60000) { r.late = 1; break; } await new Promise(f => setTimeout(f, 30)); }
    r.wait = Math.round(performance.now() - t0); r.ask = ask; r.asks = n; r.byWorker = !!it._model;
    const [unit, u] = timed(() => G.Town.unit('plane', null, p.x, p.z, 0)); r.unit = unit; r.made = !!u; r.nq = u ? u.it.model.nq : 0; r.bakes = G.Lib.bakes;
    return r;
  });
  assert.ok(!first.had, 'nothing drew the airliner before the test');
  assert.ok(first.made && first.nq > 1000, 'the airliner is made: ' + JSON.stringify(first));
  assert.ok(first.ask <= LONG && first.unit <= LONG, `the first airliner comes with no long piece of work on the page: asking ${first.ask.toFixed(0)} ms, the unit ${first.unit.toFixed(0)} ms (a long piece: over ${LONG} ms)`);
  assert.ok(!first.late && first.byWorker && first.asks > 1, 'a worker made the model while the page went on: ' + JSON.stringify(first));
  console.log(`ok 2 the first airliner: asked in ${first.ask.toFixed(1)} ms, a worker made it in ${first.wait} ms, the unit took ${first.unit.toFixed(0)} ms on the page`);
  if (OLD) throw new Error('unreachable: the code before the rule fails above');

  // 1. byte for byte
  const eq = await page.evaluate(async () => {
    const out = [], keys = big().map(id => ['lib', id]).concat([['mill', 'rot tower 0'], ['mill', 'head post 1'], ['mill', 'tow turbine'], ['mill', 'rot turbine 0']]);
    for (const [k, key] of keys) {
      const a = await new Promise(f => { if (!G.Bake.ask(k, key, f)) f(null); }), b = G.Bake.make(k, key);
      if (!a || !b) { out.push([k, key, 'no model: worker ' + !!a + ', page ' + !!b]); continue; }
      const bad = []; if (a.nq !== b.nq) bad.push('nq'); if (!same(new Uint8Array(a.buf), new Uint8Array(b.buf))) bad.push('buf');
      for (const f of ['mask', 'hmap', 'body']) if (!same(a.o[f], b.o[f])) bad.push(f);
      if ((a.o.body === a.o.mask) !== (b.o.body === b.o.mask)) bad.push('body is the mask on one side only');
      const plain = o => { const seen = new Map(); return JSON.stringify(o, (k, v) => { if (ArrayBuffer.isView(v)) return '[' + v.length + ']'; if (v && typeof v === 'object') { if (seen.has(v)) return '~' + seen.get(v); seen.set(v, seen.size); } return v; }); };   // (the parts of a model name each other: a ring)
      if (k === 'lib' ? plain(a.meta.parts) !== plain(b.meta.parts) || plain(a.meta.size) !== plain(b.meta.size) : plain(a.meta) !== plain(b.meta)) bad.push('meta');   // (of a catalog item the page takes the parts alone: its names are the page's) if (plain(a.o) !== plain(b.o)) bad.push('fields'); if (plain(a.x) !== plain(b.x)) bad.push('x');
      out.push([k, key, bad.join(', '), b.nq]);
    }
    return out;
  });
  for (const e of eq) assert.equal(e[2], '', `the model of ${e[0]} "${e[1]}" from a worker differs from the page's: ${e[2]}`);
  assert.ok(eq.filter(e => e[0] === 'lib').length >= 3, 'the catalog has big models: ' + eq.map(e => e[1]).join(', '));
  console.log('ok 1 a worker makes the same model as the page, byte for byte: ' + eq.map(e => `${e[1]} (${e[3]} faces)`).join(', '));

  // 3. the parts of a mill
  const mill = await page.evaluate(async () => {
    const M = G.Mill, key = 'rot medit 2', r = { had: M.M.has(key) }; const [ms, asked] = timed(() => M.ask(key)); r.ask = ms; r.asked = asked; r.now = M.M.has(key);
    const t0 = performance.now(); while (!M.M.has(key) && performance.now() - t0 < 60000) await new Promise(f => setTimeout(f, 30)); r.wait = Math.round(performance.now() - t0);
    const it = M.M.get(key); r.ok = !!it && it.model.nq > 0 && it.model.vs != null && !it.model.buf && !!it.model._mesh; r.again = M.ask(key);
    return r;
  });
  assert.ok(!mill.had && mill.asked && !mill.now && mill.ask <= LONG, 'a part of a mill is asked of a worker, not drawn in the frame: ' + JSON.stringify(mill));
  assert.ok(mill.ok && mill.again === false, 'the part came by itself, with what the unit reads beside the model: ' + JSON.stringify(mill));
  console.log(`ok 3 a part of a mill: asked in ${mill.ask.toFixed(1)} ms, there after ${mill.wait} ms`);

  // 4. no worker: made here at once
  const solo = await page.evaluate(() => {
    const it = G.Town.it('plane_prop'), P = G.LodPool, ok = P.ok, r = {}; if (it._model) { it._model.free(); it._model = null; } it.wk = 0;
    P.ok = false; try { r.warm = G.Lib.warm(it); r.model = !!it.model && it.model.nq > 0; const M = G.Mill, key = 'head tower 3'; M.A && M.A.delete(key); r.ask = M.ask(key); r.it = !!M.it(key).model; } finally { P.ok = ok; }
    return r;
  });
  assert.ok(solo.warm === true && solo.model && solo.ask === false && solo.it, 'with no worker a big model is made on the page as before: ' + JSON.stringify(solo));
  // ... and a worker that never answers (it was renewed, it died) is not waited for for ever
  const late = await page.evaluate(() => {
    const it = G.Town.it('plane_sea'), P = G.LodPool, bake = P.bake, r = {}; if (it._model) { it._model.free(); it._model = null; } it.wk = 0;
    P.bake = () => 1e9; try { r.first = G.Lib.warm(it); r.wait = G.Lib.warm(it); it.wkT -= G.Bake.wait + 1000; r.after = G.Lib.warm(it); r.model = !!it.model && it.model.nq > 0;
      const M = G.Mill, key = 'head tower 2'; M.A && M.A.delete(key); r.m1 = M.ask(key); M.A.set(key, M.A.get(key) - G.Bake.wait - 1000); r.m2 = M.ask(key); } finally { P.bake = bake; G.Bake.jobs.delete(1e9); }
    return r;
  });
  assert.ok(late.first === false && late.wait === false && late.after === true && late.model && late.m1 === true && late.m2 === false, 'a worker that never answers is given up after Bake.wait and the model is made here: ' + JSON.stringify(late));
  console.log('ok 4 with no worker, or one that never answers, the model is made on the page');
  assert.deepEqual(errs, [], 'no page errors: ' + errs.join(' | '));
  console.log('✓ bakeout: a big model is made by a worker');
} finally { await browser.close(); }

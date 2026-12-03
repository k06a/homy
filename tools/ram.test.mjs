// The memory of the page in ☰ → ⚙️ System (src/game/00_util.js Mem.heap / Mem.page, src/game/70_walk.js Walk.ramLine): node tools/ram.test.mjs
// The System tab says how much memory the page takes right now, apart from the device line: what the browser tells (the whole page
// where it measures one, the JS heap in Chromium) and what the game counts itself against its budget. The budget alone is not the
// memory in use, so it no longer stands in the device line as if it were.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 430, height: 860 });
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); G.I18N.set('en'); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && G.Walk.w.inf', 'the world'); await sleep(2000);
  const row = t => ev(`(() => { const W = G.Walk; W.helpOn = false; W.mtab = ${JSON.stringify(t)}; W.menu(1); const b = document.querySelector('#menu .mram'); return b ? G.loc(b.textContent) : null; })()`);

  // ----- the row: what the browser tells of the page, then what the game counts of its budget -----
  const s = await row('s'); assert.ok(s, 'the System tab has the memory row');
  const m = /^JS (\d+) MB · game (\d+) of (\d+) MB · data (\d+) MB(?:, threads (\d+) MB)?$/.exec(s); assert.ok(m, 'Chromium tells the JS heap; the game counts its own: ' + s);
  assert.ok(+m[4] > 0, 'what JavaScript holds besides, by the game\'s own count (Mem.js): ' + s);
  const f = await ev(`[performance.memory.usedJSHeapSize / 1048576, G.Mem.mb(), G.Mem.budget]`);
  assert.ok(Math.abs(+m[1] - f[0]) < Math.max(40, f[0] * .3), `the heap as the browser tells it: ${m[1]} vs ${f[0]}`);
  assert.ok(Math.abs(+m[2] - f[1]) < Math.max(20, f[1] * .3), `the game's own count: ${m[2]} vs ${f[1]}`);
  assert.equal(+m[3], Math.round(f[2]), 'the budget');
  assert.ok(+m[1] > 0 && +m[2] > 0, 'a running game takes memory');
  for (const t of ['w', 'c', 'd']) assert.equal(await row(t), null, 'the memory lives on the System tab alone (' + t + ')');
  // the budget is not said twice, and not as if it were the memory in use
  assert.doesNotMatch(await ev(`G.loc(G.Walk.devLine())`), /memory/i, 'the device line names the device, the memory has its own row');

  // ----- a browser that tells nothing of its heap (Safari, Firefox): only the game's own count, no empty part -----
  await ev(`G.Mem._heap = G.Mem.heap; G.Mem.heap = () => 0; 1`);
  assert.match(await row('s'), /^game \d+ of \d+ MB · data \d+ MB(, threads \d+ MB)?$/);
  // ----- a browser that measures the whole page (cross-origin isolated): that number comes first and is named a page -----
  await ev(`G.Mem.heap = G.Mem._heap; G.Mem.page = 734 * 1048576; 1`);
  assert.match(await row('s'), /^page 734 MB · JS \d+ MB · game \d+ of \d+ MB · data \d+ MB(, threads \d+ MB)?$/);
  // ----- the worker threads, when there are any, under their own name; none: no empty part -----
  // (the number is held still for the reading: the workers' answers set it every 5 s)
  const hold = v => ev(`Object.defineProperty(G.Mem, 'wk', { configurable: true, get: () => ${v}, set() {} }); 1`);
  await hold('55 * 1048576'); assert.match(await row('s'), / · data \d+ MB, threads 55 MB$/);
  await hold(0); assert.match(await row('s'), / · data \d+ MB$/); await ev(`Object.defineProperty(G.Mem, 'wk', { configurable: true, writable: true, enumerable: true, value: 0 }); 1`);
  await ev(`G.Mem.page = 0; 1`);

  // ----- the row fits the smallest phone -----
  await page.setViewport({ width: 320, height: 568 }); await sleep(300); await row('s');
  assert.equal(await ev(`(() => { const m = document.querySelector('#menu'), b = m.querySelector('.mram').getBoundingClientRect(), r = m.getBoundingClientRect(); return b.left >= r.left - 1 && b.right <= r.right + 1 && m.scrollWidth <= m.clientWidth + 1; })()`), true, 'inside the menu at 320 px');

  assert.deepEqual(errs, [], 'no page errors');
  console.log('ram ok');
} finally { await browser.close(); }

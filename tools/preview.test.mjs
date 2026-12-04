// The world of the start-screen preview is made by the workers, as the world of the game is: node tools/preview.test.mjs
// The preview is the same generator as the game (one Land, the seed of the card), but up to build 609 its land was kept away from the
// workers, so the page made everything in its frames, and everything the generator learned to do slowed the start screen: the same
// world (a town by a lake and the sea) cost the page 6.1 s at build 357 and 10 s at build 609, with frames of up to 1.4 s, most of it
// the road net of the cells around, made by whatever read the ground first. For a town world and a plain one:
// 1. the preview land is known to the workers, and they make its columns and far tiles (the page makes the lots only);
// 2. after the land is constructed the page makes no cell of the road net: a column that needs one waits for it (Land.tryCol);
// 3. the preview fills: no tile or column is left on its way, nothing waited out its bound;
// 4. the page's share is bounded: all its land work for one preview, and the longest single step (measured 2.2 s and 0.27 s for the
//    town world where build 609 took 12.6 s and 1.5 s; the bounds leave room for a loaded runner);
// 5. the next seed lets the old land go in the workers too.
import './chrome.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SUM = +(process.env.PV_SUM || 7000), MAX = +(process.env.PV_MAX || 1000);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 400, height: 300, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')), { timeout: 120000 });
  const ev = js => page.evaluate(js);
  for (let i = 0; ; i++) { if (await ev('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total').catch(() => false)) break; if (i > 600) throw new Error('timed out: the library'); await sleep(500); }
  // the frames of the start screen without the drawing (a software card draws a frame a second): the lot's meshes and the land's own
  // update, a frame every 16 ms, until nothing is on its way and the land has been idle for a second
  await ev(`(() => { const U = G.UIStart; U.draw = () => {}; const R = G.Roads, g = R.all; window.PV = { cells: 0 }; R.all = function () { PV.cells++; return g.apply(this, arguments); };
    window.pvRun = async seed => { const old = U.demo.land; U.setSeed(seed); PV.cells = 0; const late0 = R.late, d = U.demo, L = d.land, w = d.world, tx = w.sx / 2, tz = w.sz / 2;
      let n = 0, sum = 0, mx = 0, idle = 0; const t0 = performance.now();
      while (n < 9000 && idle < 60) { const t = performance.now(); w.remesh(10); L.update(tx, 20 + L.ly, tz, 10); const dt = performance.now() - t; n++; sum += dt; if (dt > mx) mx = dt;
        idle = dt < 1 && !L.lpend.size && !L.gpend.size && !L.jq.size ? idle + 1 : 0; await new Promise(r => setTimeout(r, Math.max(0, 16 - dt))); }
      let lods = 0; for (const m of L.lods) lods += m.size;
      return { seed, site: U.PP.site.join('+'), pid: L.pid, ok: G.LodPool.ok, fresh: L !== old && (!old || !old.pid), frames: n, sum: Math.round(sum), max: Math.round(mx), wall: Math.round((performance.now() - t0) / 100) / 10, cols: L.cols.size, here: L.hereN, lods,
        cells: PV.cells, late: R.late - late0, heldN: L.heldN, heldOut: L.heldOut, pend: L.lpend.size + L.gpend.size, idle }; }; })()`);
  for (const seed of (process.env.SEEDS || '777,42').split(',')) {
    const r = await ev(`pvRun(${seed})`); console.log(JSON.stringify(r));
    assert.ok(r.ok && r.pid > 0, 'the preview land is known to the workers'); assert.ok(r.lods > 20 && r.cols > 100, `the preview has its land (${r.cols} columns, ${r.lods} far tiles)`);
    assert.ok(r.cols - r.here > 40, `the workers make columns (${r.cols - r.here} of ${r.cols}; the page makes the row of lots)`);
    pass(`seed ${seed} (${r.site}): ${r.cols} columns (${r.here} by the page) and ${r.lods} far tiles, the workers know the land`);
    assert.equal(r.cells, 0, 'the page made no cell of the road net after the land was constructed'); assert.equal(r.late, 0);
    pass(`the page made no cell of the road net; its columns gave a try up ${r.heldN} times and waited`);
    assert.ok(r.idle >= 60 && r.pend === 0, 'the preview fills'); assert.equal(r.heldOut, 0, 'no column waited out its bound');
    pass(`the preview filled in ${r.wall} s (${r.frames} frames)`);
    assert.ok(r.sum < SUM, `the page's own work for a preview: ${r.sum} ms (bound ${SUM})`); assert.ok(r.max < MAX, `the longest step of the page: ${r.max} ms (bound ${MAX})`);
    pass(`the page's share: ${r.sum} ms in all, the longest step ${r.max} ms`);
    assert.ok(r.fresh, 'the land of the seed before was let go by the workers');
  }
  pass('a new seed lets the old land go');
  assert.deepEqual(errs, [], 'no errors on the page');
  console.log(`\n${ok} checks passed`);
} finally { await browser.close(); }

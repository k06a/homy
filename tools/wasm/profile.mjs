// CPU profile of the real game in headless Chrome: where does the JS time go while the world is built and while flying.
// node tools/wasm/profile.mjs <html> [seed]   (html: a MINIFY=0 build, so the function names are readable)
import '../chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const html = process.argv[2], seed = +(process.argv[3] || 20261129), out = process.env.OUT || '/tmp/prof';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=1180,820'] });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 820 });
page.on('pageerror', e => console.log('[pageerror]', e.stack || e.message));
await page.evaluateOnNewDocument(CORE => { localStorage.setItem('hsh.nowork', '1'); localStorage.setItem('hsh.core', CORE); localStorage.setItem('hsh.lang', '"en"'); }, process.env.CORE || '0');
await page.goto('file://' + html);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async js => { for (let i = 0; i < 1200; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(250); } throw new Error('gave up: ' + js); };
await sleep(4000); await until('!!(G.UIStart && G.UIStart.demo)');
await page.evaluate(s => { G.UIStart.setSeed(s); }, seed);
await sleep(8000); await until('G.Lib.done && G.Lib.loaded >= G.Lib.total');
const cdp = await page.createCDPSession();
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
const phase = async (name, fn) => {
  await cdp.send('Profiler.start'); const t0 = Date.now(); const info = await fn(); const { profile } = await cdp.send('Profiler.stop');
  fs.writeFileSync(`${out}.${name}.cpuprofile`, JSON.stringify(profile)); console.log(name, Date.now() - t0, 'ms', JSON.stringify(info || ''));
};
// 1. world creation: from the button to a fully loaded view at quality q
await phase('create', async () => { await page.evaluate(() => { G.Game.play(); }); await until('!!G.Walk.w'); });
const Q = +(process.env.Q || 5);
const load = `(()=>{const w=G.Walk.w,p=G.Walk.p,t=performance.now(); G.Quality.lock=${Q}; w.fogR=G.Quality.view(); do w.update(p.x,p.y,p.z,200,w.fx,w.fz); while (!w._idle&&performance.now()-t<4000); return w._idle})()`;
await phase('load', async () => { await until(load); return page.evaluate(() => { const w = G.Walk.w; return { cols: w.cols.size, lod: w.lodCnt, lodMs: w.lodMs }; }); });
// 2. flight: 1200 cells in a straight line, the world is built as it comes, no drawing (the software renderer would hide everything else)
await phase('fly', async () => page.evaluate(() => { const W = G.Walk, w = W.w, p = W.p; p.fly = true; p.y += 60; const c0 = w.lodCnt; let gens = 0; const g0 = w.gen; w.gen = function (a, b) { gens++; return g0.call(this, a, b); };
  for (let i = 0; i < 600; i++) { p.x += 2; for (let k = 0; k < 6 && !w.update(p.x, p.y, p.z, 30, 1, 0); k++); } w.gen = g0; return { gens, lod: w.lodCnt - c0, core: G.Core.on, meshed: G.Core.n, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0 }; }));
// 3. real frames standing still (per-frame JS: simulation, culling, draw calls)
await phase('frames', async () => { await sleep(20000); return page.evaluate(() => document.querySelector('#fps')?.textContent); });
await browser.close();

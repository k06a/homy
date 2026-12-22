// What a far-tile worker costs and gives (LodPool.count, 32_land_pool.js): headless Chromium, the renderer's PSS (all its threads, workers
// included) on the start screen and after the cold scenario (98_perf.js: a jump 60 km away, seconds until the land under the camera, the
// 3×3 around and everything is made), with the workers the build decides on, or none (NW=0: localStorage hsh.nowork).
//   node tools/wcost.bench.mjs [a.html b.html …]       PHONE=1: an iPhone (Mem: a phone, budget 260 MB)   CORES (default 8)   REP (1)
//   THROTTLE=4: the page's main thread 4× slower (CDP Emulation.setCPUThrottlingRate; the workers run at full speed)
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const htmls = process.argv.slice(2); if (!htmls.length) htmls.push('index.html');
const PHONE = !!process.env.PHONE, CORES = +(process.env.CORES || 8), REP = +(process.env.REP || 1), THR = +(process.env.THROTTLE || 1), NW0 = process.env.NW === '0';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
async function once(html) {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0, args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=960,600'] });
  try {
    const page = await browser.newPage(); await page.setViewport({ width: 960, height: 600 });
    if (PHONE) { await page.setUserAgent(IPHONE); await page.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => undefined })); }   // Safari has no deviceMemory
    await page.evaluateOnNewDocument(nw0 => { localStorage.setItem('hsh.lang', '"en"'); if (nw0) localStorage.setItem('hsh.nowork', '1'); }, NW0);
    await page.evaluateOnNewDocument(c => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => c }), CORES);
    await page.goto('file://' + path.resolve(html));
    for (let i = 0; i < 240 && !await page.evaluate('!!(window.G && G.UIStart && G.UIStart.demo)').catch(() => false); i++) await sleep(500);
    const pss = () => { let r = 0; for (const p of fs.readdirSync('/proc').filter(p => /^\d+$/.test(p))) { try { const c = fs.readFileSync(`/proc/${p}/cmdline`, 'utf8'); if (!c.includes('--type=renderer') || c.includes('extension')) continue; r += +/Pss:\s+(\d+)/.exec(fs.readFileSync(`/proc/${p}/smaps_rollup`, 'utf8'))[1]; } catch (e) {} } return Math.round(r / 1024); };
    await sleep(5000);
    const env = await page.evaluate(() => ({ nw: G.LodPool.ws ? G.LodPool.ws.length : 0, mb: Math.round(G.Mem.budget), phone: G.Mem.phone }));
    const p0 = pss();
    if (THR > 1) { const c = await page.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: THR }); }
    const res = await page.evaluate(() => G.Perf.run(['cold'], {}));
    const r = res.find(x => x.name === 'cold') || {};
    // each worker's own memory: its JS heap and the buffers outside it (typed arrays), after a collection
    const wk = []; for (const w of page.workers()) { try { await w.client.send('HeapProfiler.collectGarbage').catch(() => {}); const h = await w.client.send('Runtime.getHeapUsage'); const mb = Math.round((h.totalSize + (h.backingStorageSize || 0)) / 1048576); if (mb > 3) wk.push(mb); } catch (e) {} }
    return { html: path.basename(html), ...env, pss0: p0, pss1: pss(), workerMB: wk, ready: r.ready, work: r.work };
  } finally { await browser.close(); }
}
for (let i = 0; i < REP; i++) for (const h of htmls) console.log(JSON.stringify(await once(h)));

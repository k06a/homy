// Whole CPU profiles and allocation profiles of the perf scenarios, kept as files (tools/perf.mjs keeps only the top functions).
//   node tools/prof.mjs [html]      Env: SCEN (drive,taxi,flight,idle,blast), OUT (tmp/prof), CORES, SEC
//   ISO=1 serves the page isolated, as the site does (file:// is not: the kernels stay on the main thread there and the numbers lie);
//   PRE=<js> is run in the page before the scenarios (an experiment, a switch, a probe), POST=<js> after them: its value is printed.
// Per scenario: OUT/<name>.main.cpuprofile, OUT/<name>.w<i>.cpuprofile, OUT/<name>.heap.json (sampled allocations, the collected ones
// included: what the page allocates, not what it holds), OUT/<name>.report.json (the Perf report). Read them with tools/profup.mjs.
// "blast" is not a Perf scenario: a charge of the top power goes off beside the player in the home street and 12 s are profiled.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = process.argv[2] || path.join(ROOT, 'index.html'), OUT = process.env.OUT || path.join(ROOT, 'tmp/prof');
const SCEN = (process.env.SCEN || 'drive,taxi,flight,idle,blast').split(','), SEC = +(process.env.SEC || 0);
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0, timeout: 90000,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=960,600', '--enable-precise-memory-info'] });
try {
  const page = await browser.newPage(); await page.setViewport({ width: 960, height: 600 });
  page.on('pageerror', e => console.log('pageerror', (e.stack || e.message).slice(0, 300)));
  page.on('console', m => { const t = m.text(); if (t.startsWith('[perf]')) console.log(t.slice(7)); });
  await page.evaluateOnNewDocument(() => localStorage.setItem('hsh.lang', '"en"'));
  if (process.env.CORES) await page.evaluateOnNewDocument(c => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => c }), +process.env.CORES);
  const LIVE = !!process.env.LIVE, c0 = await page.createCDPSession();   // LIVE=1: what the page still holds at the end, by the place that allocated it (OUT/live.heap.json)
  if (LIVE) await c0.send('HeapProfiler.startSampling', { samplingInterval: 8192 });
  // ISO=1: the page served isolated (COOP + COEP), as the worker of the site serves it: shared memory, the kernels on threads of their own
  let url = 'file://' + path.resolve(html);
  if (process.env.ISO) { const srv = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }); r.end(fs.readFileSync(html)); });
    await new Promise(r => srv.listen(0, '127.0.0.1', r)); srv.unref(); url = `http://127.0.0.1:${srv.address().port}/`; }
  await page.goto(url);
  for (let i = 0; i < 240 && !await page.evaluate('!!(window.G && G.UIStart && G.UIStart.demo)').catch(() => false); i++) await sleep(500);
  await page.evaluate(() => { const g = document.querySelector('canvas').getContext('webgl2'), S = G.Stats;
    g.drawElements = (m, n) => { S.draws++; S.tris += n / 3; }; g.drawArrays = (m, f, n) => { S.draws++; S.tris += n / 3; };
    g.drawElementsInstanced = (m, n, t, o, k) => { S.draws++; S.tris += n / 3 * k; }; g.drawArraysInstanced = (m, f, n, k) => { S.draws++; S.tris += (n - 2) * k; }; });
  const cdp = await page.createCDPSession(); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 });
  let wks = [];
  const begin = async () => { if (LIVE) return; await cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    await cdp.send('Profiler.start'); wks = [];
    for (const w of page.workers()) { try { await w.client.send('Profiler.enable'); await w.client.send('Profiler.setSamplingInterval', { interval: 250 }); await w.client.send('Profiler.start'); wks.push(w.client); } catch (e) {} } };
  const end = async name => { if (LIVE) return 1; const m = (await cdp.send('Profiler.stop')).profile; fs.writeFileSync(path.join(OUT, `${name}.main.cpuprofile`), JSON.stringify(m));
    const h = (await cdp.send('HeapProfiler.stopSampling')).profile; fs.writeFileSync(path.join(OUT, `${name}.heap.json`), JSON.stringify(h));
    let i = 0; for (const c of wks) { const p = await c.send('Profiler.stop').then(r => r.profile).catch(() => null); if (p) fs.writeFileSync(path.join(OUT, `${name}.w${i++}.cpuprofile`), JSON.stringify(p)); }
    return 1; };
  await page.exposeFunction('__pb', begin); await page.exposeFunction('__pe', end);
  await page.evaluate(() => { const P = G.Perf, b = P.begin, e = P.end; window.__w = [];
    P.begin = function (n) { if (n !== 'live') { window.__n = n; window.__w.push(window.__pb()); } return b.call(this, n); };
    P.end = function () { const r = e.call(this); if (r && r.name !== 'live') window.__w.push(window.__pe(r.name)); return r; }; });
  const names = SCEN.filter(n => n !== 'blast');
  if (process.env.PRE) await page.evaluate(process.env.PRE);
  const res = names.length ? await page.evaluate((n, o) => G.Perf.run(n, o), names, { sec: SEC || undefined }) : [];
  await page.evaluate(() => Promise.all(window.__w));
  for (const r of res) fs.writeFileSync(path.join(OUT, `${r.name}.report.json`), JSON.stringify(r));
  if (SCEN.includes('blast')) {
    if (!names.length) await page.evaluate(() => G.Perf.start({}));
    await page.evaluate(() => G.Perf.settle(20000));
    const r = await page.evaluate(async sec => { const P = G.Perf, p = G.Walk.p, B = G.Boom; P.put(p.x, p.y + 6, p.z, p.yaw, -.4);
      const x = Math.round(p.x + Math.sin(p.yaw) * 30), z = Math.round(p.z + Math.cos(p.yaw) * 30), y = Math.round(P.ground(x, z)) + 1;
      P.begin('blast'); B.add(x, y, z, 8, .5, true); await P.sleep(sec * 1000); return P.end(); }, SEC || 12);
    await page.evaluate(() => Promise.all(window.__w)); fs.writeFileSync(path.join(OUT, 'blast.report.json'), JSON.stringify(r));
  }
  if (LIVE) { await c0.send('HeapProfiler.collectGarbage'); fs.writeFileSync(path.join(OUT, 'live.heap.json'), JSON.stringify((await c0.send('HeapProfiler.stopSampling')).profile)); }
  if (process.env.POST) console.log('POST', JSON.stringify(await page.evaluate(process.env.POST)));
  const mem = await page.evaluate(() => ({ iso: self.crossOriginIsolated, mem: G.Perf.mem(), js: (G.Mem.all(), G.Mem.jsv), wk: G.Mem.wk, wks: G.Mem.wks, heap: performance.memory && { used: performance.memory.usedJSHeapSize / 1048576, total: performance.memory.totalJSHeapSize / 1048576 } }));
  fs.writeFileSync(path.join(OUT, 'mem.json'), JSON.stringify(mem)); console.log('mem', JSON.stringify(mem));
} finally { await browser.close(); }

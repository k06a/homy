// A trial: the page made cross-origin isolated by the service worker (sw.js, ?coi=1), so that the Rust kernels may one day run on
// threads over shared memory although GitHub Pages sends no headers of ours: node tools/coi.test.mjs
// (docs/ARCHITECTURE.md "Threads for the kernels: a trial of an isolated page"). Checked in headless Chrome against a server that,
// like Pages, sends no COOP / COEP:
// 1. a plain visit is as before: not isolated, the worker keeps its copy;
// 2. the same page opened with ?coi=1 is isolated, from the kept copy: SharedArrayBuffer is there;
// 3. on it the game starts, its world workers answer (far land is built), and a WASM memory shared with a worker is written by the
//    worker and read by the page (what threads of a kernel need);
// 4. with the server gone the isolated page still starts (the copy carries the headers too);
// 5. a plain visit afterwards is plain again: the trial leaves nothing behind.
// What this cannot see and a person has to try on the devices: iPhone Safari, and MQTT, WebRTC and voice on an isolated page.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pageB = fs.readFileSync(path.join(ROOT, 'index.html')), ver = fs.readFileSync(path.join(ROOT, 'version.json')), sw = fs.readFileSync(path.join(ROOT, 'sw.js'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let down = false;
const server = http.createServer((q, r) => {
  if (down) return q.socket.destroy();
  const u = q.url.split('?')[0];
  if (u === '/sw.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(sw); }
  if (u === '/version.json') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(ver); }
  if (u !== '/' && u !== '/index.html') { r.writeHead(404); return r.end('no'); }
  r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': pageB.length }); r.end(pageB);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=900,700'],
});
const page = await browser.newPage(); await page.setViewport({ width: 900, height: 700 });
const errs = []; page.on('pageerror', e => { errs.push(e.message); console.log('[pageerror]', e.message); });
const until = async (js, what, ms = 120000) => { for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (await page.evaluate(js).catch(() => false)) return; await sleep(250); } assert.fail('timeout: ' + what); };
const state = () => page.evaluate(() => ({ iso: self.crossOriginIsolated === true, sab: typeof SharedArrayBuffer === 'function' }));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);

try {
  // ----- 1. a plain visit -----
  await page.goto(URL0); await until('window.G && navigator.serviceWorker.controller', 'the worker took the page');
  await until(`caches.open('homy-app').then(c => c.match('app')).then(r => !!r)`, 'the copy is kept');
  assert.equal((await state()).iso, false, 'a plain visit is not isolated'); pass('a plain visit is as before');

  // ----- 2. the trial -----
  await page.goto(URL0 + '?coi=1'); await until('window.G && document.querySelector("#ver")', 'the game started on the isolated page');
  assert.deepEqual(await state(), { iso: true, sab: true }, 'the page opened with ?coi=1 is isolated and has SharedArrayBuffer'); pass('?coi=1 gives an isolated page with SharedArrayBuffer');

  // ----- 3. what threads need -----
  const shared = await page.evaluate(async () => {
    const mem = new WebAssembly.Memory({ initial: 1, maximum: 2, shared: true });
    const w = new Worker(URL.createObjectURL(new Blob(['onmessage = e => { const a = new Int32Array(e.data.buffer); Atomics.store(a, 0, 4242); Atomics.notify(a, 0); postMessage(self.crossOriginIsolated === true); };'], { type: 'text/javascript' })));
    const iso = await new Promise((res, rej) => { w.onmessage = e => res(e.data); w.onerror = e => rej(new Error(e.message)); w.postMessage(mem); });
    w.terminate(); return { iso, v: Atomics.load(new Int32Array(mem.buffer), 0), sh: mem.buffer instanceof SharedArrayBuffer };
  });
  assert.deepEqual(shared, { iso: true, v: 4242, sh: true }, 'a WASM memory shared with a worker'); pass('a worker writes into a shared WASM memory and the page reads it');
  // the game's own workers on the isolated page: they are made from the page's text and build the far land
  await until('G.LodPool && G.LodPool.ws && G.LodPool.ws.length > 0', 'the world workers are there on the isolated page');
  assert.equal(errs.length, 0, 'no error on the isolated page: ' + errs.join(' | ')); pass('the game and its world workers run on the isolated page');

  // ----- 4. no network -----
  down = true; await page.reload(); await until('window.G && document.querySelector("#ver")', 'the isolated page started with no server');
  assert.equal((await state()).iso, true, 'the copy is isolated too'); pass('with the server gone the isolated page still starts');
  down = false;

  // ----- 5. nothing left behind -----
  // (in a tab of its own: leaving an isolated page changes the browsing context group, and the driver loses the old tab's handle)
  const p2 = await browser.newPage(); await p2.goto(URL0);
  for (const t0 = Date.now(); !(await p2.evaluate('!!window.G').catch(() => false));) { assert.ok(Date.now() - t0 < 120000, 'timeout: the plain page'); await sleep(250); }
  assert.equal(await p2.evaluate(() => self.crossOriginIsolated === true), false, 'a plain visit after the trial is plain'); pass('a plain visit afterwards is plain again');
  console.log('coi.test ok');
} finally { await browser.close(); server.close(); }

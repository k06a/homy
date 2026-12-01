// The update is on the device before the game offers it (sw.js, News.stage in src/game/99_main.js):
//   A=dir of the running build B=dir of the next build node tools/update.test.mjs     (each dir holds index.html and version.json)
// A small server of this test plays GitHub Pages and its failures. Checked in headless Chrome:
// 1. the worker keeps a copy of the page, and the game starts with the server gone;
// 2. a new build whose download is cut, changed, replaced by another page or not yet published shows no button and leaves
//    the kept copy alone (the game still starts from it with no network);
// 3. no button while the download is on its way; the button comes when the whole build is kept;
// 4. with the server gone, the button brings the new build.
// SHOTS=dir also writes pictures.
// @needs A,B
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = d => ({ page: fs.readFileSync(path.join(d, 'index.html')), ver: fs.readFileSync(path.join(d, 'version.json')) });
const A = load(process.env.A), B = load(process.env.B), nA = JSON.parse(A.ver).n, nB = JSON.parse(B.ver).n, sw = fs.readFileSync(path.join(ROOT, 'sw.js'));
assert.ok(nB > nA, 'B is the newer build');
const SHOTS = process.env.SHOTS; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

// what the server gives: ver = version.json, page = the page, how = 'ok' | 'down' (no answer at all) | 'cut' (the page stops
// half way) | 'slow' (the second half comes after 4 s)
const S = { ver: A.ver, page: A.page, how: 'ok', pages: 0 };
const server = http.createServer((q, r) => {
  if (S.how === 'down') return q.socket.destroy();
  const u = q.url.split('?')[0];
  if (u === '/sw.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(sw); }
  if (u === '/version.json') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(S.ver); }
  if (u !== '/' && u !== '/index.html') { r.writeHead(404); return r.end('no'); }
  S.pages++; r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': S.page.length });
  const half = S.page.length >> 1;
  if (S.how === 'cut') { r.write(S.page.subarray(0, half)); return setTimeout(() => q.socket.destroy(), 200); }
  if (S.how === 'slow') { r.write(S.page.subarray(0, half)); return setTimeout(() => r.end(S.page.subarray(half)), 4000); }
  r.end(S.page);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`;

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=900,700'],
});
const page = await browser.newPage(); await page.setViewport({ width: 900, height: 700 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
const until = async (js, what, ms = 90000) => { for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (await page.evaluate(js).catch(() => false)) return; await sleep(250); } assert.fail('timeout: ' + what); };
const kept = () => page.evaluate(async () => { const r = await (await caches.open('homy-app')).match('app'); return r ? +r.headers.get('x-build') : 0; });
const running = () => page.evaluate(() => +document.querySelector('#ver').textContent.match(/v(\d+)/)[1]);
const button = () => page.evaluate(() => !!document.querySelector('#upd'));
const check = () => page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });   // what the game does every 45 s
const shot = async name => { if (SHOTS) { await sleep(1500); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); } };
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);

try {
  // ----- 1. the copy -----
  await page.goto(URL0); await until('window.G && navigator.serviceWorker.controller', 'the worker took the page');
  await until(`caches.open('homy-app').then(c => c.match('app')).then(r => !!r)`, 'the copy is kept');
  assert.equal(await kept(), nA); pass(`the worker keeps build ${nA}`);
  S.how = 'down'; await page.reload(); await until('window.G && document.querySelector("#ver")', 'the game started with no server');
  assert.equal(await running(), nA); pass('the game starts with the server gone');
  S.how = 'ok'; await sleep(5000);   // the first check of this page has passed

  // ----- 2. downloads that must not count -----
  const bad = Buffer.from(B.page); bad[bad.length >> 1] ^= 1;
  const cases = [
    ['the download stops half way', { ver: B.ver, page: B.page, how: 'cut' }],
    ['one byte differs from what was published', { ver: B.ver, page: bad, how: 'ok' }],
    ['another page answers (a Wi-Fi sign-in)', { ver: B.ver, page: Buffer.from('<!doctype html><html><body>Sign in to the network</body></html>'), how: 'ok' }],
    ['the new version.json is out, the page is not yet', { ver: B.ver, page: A.page, how: 'ok' }],
  ];
  for (const [what, s] of cases) {
    Object.assign(S, s); const p0 = S.pages;
    assert.equal(await page.evaluate(() => G.News.stage()), nA, what + ': nothing new is ready');
    await check(); await sleep(2500);
    assert.ok(S.pages > p0, what + ': the page was asked for'); assert.equal(await button(), false, what + ': no button'); assert.equal(await kept(), nA, what + ': the copy stays');
    pass(what + ': no button, the copy stays');
  }
  S.how = 'down'; await page.reload(); await until('window.G && document.querySelector("#ver")', 'the game started after the failed downloads');
  assert.equal(await running(), nA); assert.equal(await button(), false); pass('after the failed downloads the game still starts with no network');
  Object.assign(S, { ver: A.ver, page: A.page, how: 'ok' }); await sleep(5000);

  // ----- 3. the button comes after the whole download -----
  Object.assign(S, { ver: B.ver, page: B.page, how: 'slow' });
  await check(); await sleep(2000);
  assert.equal(await button(), false); assert.equal(await kept(), nA); pass('no button while the download is on its way');
  await until('document.querySelector("#upd")', 'the button', 20000);
  assert.equal(await kept(), nB); assert.match(await page.evaluate(() => document.querySelector('#upd').textContent), new RegExp('v' + nB));
  pass(`the button shows with build ${nB} kept on the device`);
  await shot('update-ready');

  // ----- 4. the update with no network -----
  S.how = 'down';
  await page.evaluate(() => document.querySelector('#news [data-act="upd"]').click());
  await until(`window.G && document.querySelector('#ver') && +document.querySelector('#ver').textContent.match(/v(\\d+)/)[1] === ${nB}`, 'the new build runs', 30000);
  assert.equal(await button(), false); pass(`with the server gone the button brought build ${nB}`);
  await shot('updated-offline');
  console.log('all ' + ok + ' passed');
} finally { await browser.close(); server.close(); }

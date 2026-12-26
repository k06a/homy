// The crash log (Log in src/game/00_util.js, the 'log' card of News in src/game/99_main.js), checked in headless Chrome:
// 1. errors, rejected promises and console output land in the log with their stacks, and the log is in localStorage at once;
// 2. the updates card (a tap on the version) has the 🧾 Log button, the card shows the current visit;
// 3. a page that crashes (the renderer is killed, as a phone kills a page that took too much memory) leaves its log behind:
//    the next start opens the "The game crashed" card with that log (Copy puts it on the clipboard, Share hands over a .txt file: 4b);
// 4. a normal reload shows no card (the crash log stays for ☰ → 🧾); 4b. once it was copied or shared it is not told again (no report,
//    no storage, no 💥 row); 4c. a crash of an older build nobody took leaves once a newer build ended a visit well;
// 5. a lost graphics context is written at once and the reload it causes opens the card with the reason.
// SHOTS=dir also writes pictures.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = fs.readFileSync(path.join(ROOT, 'index.html'));
const SHOTS = process.env.SHOTS; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const server = http.createServer((q, r) => {
  const u = q.url.split('?')[0];
  if (u !== '/' && u !== '/index.html') { r.writeHead(404); return r.end('no'); }   // no sw.js, no version.json: the log only
  r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(PAGE);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=420,800'],
});
await browser.defaultBrowserContext().overridePermissions(URL0, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
const open = async () => { const p = await browser.newPage(); await p.setViewport({ width: 390, height: 760, deviceScaleFactor: 2 }); p.on('pageerror', () => {}); await p.goto(URL0); await until(p, 'window.G && G.Log && document.querySelector("#ver")', 'the game started'); return p; };
const until = async (p, js, what, ms = 90000) => { for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (await p.evaluate(js).catch(() => false)) return; await sleep(250); } assert.fail('timeout: ' + what); };
const card = p => p.evaluate(() => { const n = document.querySelector('#news'); return n && !n.classList.contains('hidden') && G.News.mode === 'log' ? { head: n.querySelector('.nh').textContent, why: n.querySelector('.nv').textContent, log: n.querySelector('.nlog').textContent } : null; });
const shot = async (p, name) => { if (SHOTS) { await sleep(800); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); } };
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);

try {
  // ----- 1. what goes into the log -----
  let page = await open();
  // (from a script of the page itself: errors of code that puppeteer injects come muted, as "Script error.")
  await page.evaluate(() => { const s = document.createElement('script'); s.textContent = "console.warn('warn-test', { a: 1 }); setTimeout(function boom() { throw new Error('boom-test'); }); Promise.reject(new Error('rej-test'));"; document.body.appendChild(s); });
  await sleep(600);
  const L = await page.evaluate(() => G.Log.lines.map(l => l[1] + ' ' + l[2]));
  assert.ok(L.some(s => s.startsWith('warn warn-test {"a":1}')), 'console.warn is kept: ' + L.join(' | '));
  assert.ok(L.some(s => /^err .*boom-test.*\n.*boom/.test(s)), 'an error is kept with its stack: ' + JSON.stringify(L));
  assert.ok(L.some(s => s.startsWith('err promise: ') && s.includes('rej-test')), 'a rejected promise is kept');
  assert.ok((await page.evaluate(() => localStorage.getItem('hsh.log'))).includes('boom-test'), 'an error is written to storage at once');
  const dev = await page.evaluate(() => (G.Log.ctx = G.Log.snap(), G.Log.text(G.Log.rec())));
  assert.match(dev, /^Homy v\d+ · .* · running\n.*Mozilla.*\nlast: \d\d:\d\d:\d\d start · Q/, 'the head: build, device, state: ' + dev.slice(0, 300));
  pass('errors, rejections and console output are kept, with the device and the state');

  // ----- 2. the updates card leads to the log -----
  await page.evaluate(() => document.querySelector('#ver').click()); await until(page, `G.News.mode === 'diag'`, 'the updates card');
  assert.ok(await page.evaluate(() => { const b = document.querySelector('#news [data-act="log"]'); G.News.diagUp(); G.News.st.at = Date.now(); G.News.diagUp(); return b && b.isConnected; }), 'a check that ends draws the card again and leaves its buttons in place (a button replaced under the finger gets no click)');
  await page.click('#news [data-act="log"]'); await until(page, `G.News.mode === 'log'`, 'the log card');
  let c = await card(page); assert.ok(c && c.log.includes('=== NOW ===') && c.log.includes('boom-test'), 'the log card shows this visit');
  await shot(page, 'log-from-updates'); await page.click('#news [data-act="later"]');
  pass('the updates card has the 🧾 Log button');

  // ----- 3. a crash -----
  await sleep(2500);   // the state of the last 2 s is written too
  const cdp = await page.createCDPSession(); cdp.send('Page.crash').catch(() => {}); await sleep(1500); await page.close().catch(() => {});
  await sleep(9000);   // the "alive" mark is older than 8 s: no other tab of the game is open
  page = await open();
  await until(page, `G.News.mode === 'log' && !document.querySelector('#news').classList.contains('hidden')`, 'the crash card opens by itself', 20000);
  c = await card(page);
  assert.ok(/crashed/.test(c.head), 'the head says the game crashed: ' + c.head);
  assert.ok(c.log.includes('boom-test') && c.log.includes('ended without a goodbye') && !c.log.includes('=== NOW ==='), 'the card shows the log of the crashed visit');
  assert.equal(await page.evaluate(() => G.Log.crash.why), 'gone');
  // 3b. a report says how its visit began: the first page of its tab here, and the visit after it began after one with no goodbye
  assert.match(c.log, /\nstart: navigate · page 1 of this tab · first visit\n/, 'the report of the crashed visit says how it began: ' + c.log.slice(0, 400));
  const how = await page.evaluate(() => [G.Log.how, G.Log.born({ n: 7, ts: 1000, end: 'bye' }, 4400, 'reload', 3), G.Log.born({ n: 7, end: '' }, 5000, '', 2), G.Log.text({ n: 1, t0: 0, lines: [] }).includes('start:')]);
  assert.match(how[0], /^navigate · page 1 of this tab · \d+ s after v\d+ \(no goodbye\)$/, 'the visit after a crash: ' + how[0]);
  assert.equal(how[1], 'reload · page 3 of this tab · 3 s after v7 (closed normally)');
  assert.equal(how[2], '? · page 2 of this tab', 'a record of an older build has no time: nothing is said of it');
  assert.equal(how[3], false, 'a log without it has no such line');
  await shot(page, 'crash-card');
  await page.click('#news [data-act="later"]');
  pass('after a crash the next start opens the card with the log of that visit');

  // ----- 4. a normal reload: the crash was not handed over yet, it is kept -----
  await page.reload(); await until(page, 'window.G && G.Log', 'reloaded'); await sleep(4000);
  assert.equal(await card(page), null, 'no crash card after a normal reload');
  assert.match(await page.evaluate(() => G.Log.how), /^reload · page 2 of this tab · \d+ s after v\d+ \(closed normally\)$/, 'a reload is the second page of its tab, after a visit that closed normally');
  assert.equal(await page.evaluate(() => G.Log.crash && G.Log.crash.why), 'gone', 'the crash log is kept for ☰ → 🧾');
  assert.ok((await page.evaluate(() => G.Log.all())).startsWith('=== CRASH ==='), 'the log tells the crash that nobody took yet');
  pass('a normal reload shows no card and keeps the crash log');

  // ----- 4b. handed over (Copy, Share): told once, never again -----
  // Anton, build 485: the freeze of build 481 still headed every report of the builds after it, where nothing of it was left
  await page.evaluate(() => G.News.log(true)); await until(page, `G.News.mode === 'log'`, 'the crash card');
  await page.click('#news [data-act="lcopy"]'); await sleep(400);
  assert.ok((await page.evaluate(() => navigator.clipboard.readText())).includes('boom-test'), 'Copy puts the log on the clipboard');
  await page.evaluate(() => { navigator.share = d => { window.__sh = d; return Promise.resolve(); }; navigator.canShare = () => true; G.News.render(); });
  await page.click('#news [data-act="lshare"]'); await sleep(300);
  const sh = await page.evaluate(async () => { const f = window.__sh && window.__sh.files && window.__sh.files[0]; return f ? { name: f.name, text: await f.text() } : null; });
  assert.ok(sh && /^homy-v\d+-\d{12}\.txt$/.test(sh.name) && sh.text.includes('boom-test'), 'Share hands over a .txt file (the card keeps the crash it shows): ' + (sh && sh.name));
  await page.click('#news [data-act="later"]');
  let told = await page.evaluate(() => ({ all: G.Log.all(), rep: G.Guard.report(), st: localStorage.getItem('hsh.logc'), row: G.Walk.crashAt() }));
  assert.ok(told.all.startsWith('=== NOW ===') && !told.all.includes('=== CRASH ==='), 'after Copy the log of this visit no longer tells the crash');
  assert.ok(!told.rep.includes('the last visit that broke off'), 'nor does an error report'); assert.equal(told.st, null, 'it left the storage'); assert.equal(told.row, '✅', 'the 💥 row of ☰ is clear');
  await page.reload(); await until(page, 'window.G && G.Log', 'reloaded'); await sleep(1500);
  assert.equal(await page.evaluate(() => G.Log.crash), null, 'the next visit knows no crash');
  pass('a crash that was copied or shared is not told again');

  // ----- 4c. a crash of an older build nobody took: gone once a newer build ended a visit well -----
  const old = await page.evaluate(() => { const r = G.Log.rec(); return JSON.stringify({ ...r, n: r.n - 4, why: 'freeze', at: Date.now() - 6e5, lines: [[100, 'err', 'old-build-crash']] }); });
  await page.evaluate(v => localStorage.setItem('hsh.logc', v), old);
  // (this visit is one of the newer build, and it ends well with the reload)
  await page.reload(); await until(page, 'window.G && G.Log', 'reloaded'); await sleep(1500);
  told = await page.evaluate(() => ({ c: G.Log.crash, all: G.Log.all(), st: localStorage.getItem('hsh.logc') }));
  assert.ok(told.c === null && told.st === null && !told.all.includes('old-build-crash'), 'after the newer build ended a visit well the old crash is gone');
  await page.evaluate(v => localStorage.setItem('hsh.logc', v), JSON.stringify({ ...JSON.parse(old), n: JSON.parse(old).n + 4 }));
  await page.reload(); await until(page, 'window.G && G.Log', 'reloaded'); await sleep(1500); await page.reload(); await until(page, 'window.G && G.Log', 'reloaded'); await sleep(1500);
  assert.equal(await page.evaluate(() => G.Log.crash && G.Log.crash.why), 'freeze', 'a crash of this very build stays through good visits until somebody takes it');
  await page.evaluate(() => { G.Log.sent(); });
  pass('a crash of an older build leaves once a newer build ended a visit well; one of this build stays until taken');

  // ----- 5. a lost graphics context -----
  const nav = page.waitForNavigation({ timeout: 60000 });
  await page.evaluate(() => document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await nav; await until(page, 'window.G && G.Log', 'reloaded after the lost context');
  await until(page, `G.News.mode === 'log'`, 'the card after the lost context', 20000);
  c = await card(page);
  assert.ok(/graphics context/.test(c.why) && c.log.includes('[gl] webglcontextlost'), 'the card names the lost context: ' + c.why);
  pass('a lost graphics context opens the card with the reason');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); server.close(); }

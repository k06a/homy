// The update is on the device before the game offers it (sw.js, News.stage in src/game/99_main.js):
//   node tools/update.test.mjs                   the committed build is N; the next build N+1 (and N+2) is the same page renumbered
//   A=dir B=dir node tools/update.test.mjs       two real builds (each dir holds index.html and version.json)
// A small server of this test plays GitHub Pages and its failures. Checked in headless Chrome:
// 1. the worker keeps a copy of the page, and the game starts with the server gone;
// 2. a new build whose download is cut, changed, replaced by another page or not yet published shows no button and leaves
//    the kept copy alone (the game still starts from it with no network);
// 3. no button while the download is on its way; the button comes when the whole build is kept;
// 4. with the server gone, the button brings the new build;
// 2b. a server that never answers does not stop the checks for good (each request has a time limit), and the ☰ / version card
//     says why no update is offered;
// 5. during the game a newer build shows the button on top of the HUD (nothing covers it), and it works there too.
// Runs on every pull request, so a change to sw.js, News or the HUD that loses the button is caught.
// SHOTS=dir also writes pictures.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = d => ({ page: fs.readFileSync(path.join(d, 'index.html')), ver: fs.readFileSync(path.join(d, 'version.json')) });
// the same build under another number: what a deploy looks like to the worker and the page (BUILD.n, version.json n and h)
const bump = (b, n) => {
  const text = b.page.toString('utf8'), re = /const BUILD=\{"n":\d+/;
  assert.equal(text.split('const BUILD={"n":').length, 2, 'one BUILD in the page');
  const page = Buffer.from(text.replace(re, 'const BUILD={"n":' + n)), v = JSON.parse(b.ver);
  return { page, ver: Buffer.from(JSON.stringify({ ...v, n, h: crypto.createHash('sha256').update(page).digest('hex'), hc: crypto.createHash('sha256').update([...page.toString('utf8').matchAll(/<script(?:\s+id="(?:homy_(?:blob|boot)|dz-langz[^"]*)"[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1] + '\n').join('')).digest('hex'), len: page.length, notes: [[n, ['проверка'], ['test']], ...(v.notes || [])] })) };
};
const A = load(process.env.A || ROOT), nA = JSON.parse(A.ver).n, B = process.env.B ? load(process.env.B) : bump(A, nA + 1), nB = JSON.parse(B.ver).n;
const C = bump(B, nB + 1), nC = nB + 1, sw = fs.readFileSync(path.join(ROOT, 'sw.js'));
assert.ok(nB > nA, 'B is the newer build');
const SHOTS = process.env.SHOTS; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

// what the server gives: ver = version.json, page = the page, how = 'ok' | 'down' (no answer at all) | 'cut' (the page stops
// half way) | 'slow' (the second half comes after 4 s) | 'hang' (version.json is never answered)
const S = { ver: A.ver, page: A.page, how: 'ok', pages: 0 };
const server = http.createServer((q, r) => {
  if (S.how === 'down') return q.socket.destroy();
  const u = q.url.split('?')[0];
  if (S.how === 'hang' && u === '/version.json') return;   // the request stays open forever
  if (u === '/sw.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(sw); }
  if (u === '/version.json') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(S.ver); }
  if (u !== '/' && u !== '/index.html') { r.writeHead(404); return r.end('no'); }
  S.pages++;
  // 'flip': one byte differs at another place each time (a transfer that breaks on the way, never the same bytes twice)
  if (S.how === 'flip') { const p = Buffer.from(S.page); p[(p.length >> 1) + S.pages] ^= 1; r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': p.length }); return r.end(p); }
  r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': S.page.length });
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
  const cases = [
    ['the download stops half way', { ver: B.ver, page: B.page, how: 'cut' }, 'net', '📡'],
    ['one byte differs from what was published, at another place each time', { ver: B.ver, page: B.page, how: 'flip' }, 'hash', '⚠️'],
    ['another page answers (a Wi-Fi sign-in)', { ver: B.ver, page: Buffer.from('<!doctype html><html><body>Sign in to the network</body></html>'), how: 'ok' }, 'build', '⏳'],
    ['the new version.json is out, the page is not yet', { ver: B.ver, page: A.page, how: 'ok' }, 'build', '⏳'],
  ];
  await until('G.News.going === 0 && G.News.st.at > 0', 'the first check is over', 60000);
  await page.evaluate(() => G.News.check(true));   // (the first one may have run while the server was still down: the page starts as fast as the machine is)
  assert.equal(await page.evaluate(() => G.News.icon()), '✅'); pass('with nothing new the state says: the latest version');
  for (const [what, s, why, icon] of cases) {
    Object.assign(S, s); const p0 = S.pages;
    assert.equal(await page.evaluate(() => G.News.stage()), nA, what + ': nothing new is ready');
    await check(); await sleep(2500);
    assert.ok(S.pages > p0, what + ': the page was asked for'); assert.equal(await button(), false, what + ': no button'); assert.equal(await kept(), nA, what + ': the copy stays');
    assert.equal(await page.evaluate(() => G.News.st.last && G.News.st.last.why), why, what + ': the reason kept by the worker');
    assert.equal(await page.evaluate(() => G.News.icon()), icon, what + ': the sign in ☰');
    pass(what + `: no button, the copy stays, the reason is "${why}"`);
  }
  // the card behind the version label tells the same
  await page.evaluate(() => document.querySelector('#ver').click()); await until(`document.querySelector('#news .nd')`, 'the update card');
  assert.match(await page.evaluate(() => document.querySelector('#news').textContent), new RegExp('v' + nB + '.*(still being published|выкладывается)'));
  pass('a tap on the version label shows the state and the reason');
  await shot('update-state');
  await page.evaluate(() => document.querySelector('#news [data-act="later"]').click());

  // ----- 2b. a server that never answers -----
  await until('G.News.going === 0', 'the check of the card is over', 150000);
  Object.assign(S, { ver: A.ver, page: A.page, how: 'hang' });
  await page.evaluate(() => { G.News.check(); }); await sleep(1000);   // (not awaited: evaluate would wait for the whole check)
  assert.ok(await page.evaluate(() => G.News.going > 0), 'the check waits');
  await until('G.News.going === 0', 'the check gives up', 30000);
  assert.equal(await page.evaluate(() => G.News.st.err), 'net'); assert.equal(await page.evaluate(() => G.News.icon()), '📡');
  S.how = 'ok'; await page.evaluate(() => G.News.check()); await until('G.News.going === 0 && !G.News.st.err', 'the next check', 20000);
  pass('a request that never ends gives up in 20 s: the next check runs and says no connection meanwhile');
  S.how = 'down'; await page.reload(); await until('window.G && document.querySelector("#ver")', 'the game started after the failed downloads');
  assert.equal(await running(), nA); assert.equal(await button(), false); pass('after the failed downloads the game still starts with no network');
  Object.assign(S, { ver: A.ver, page: A.page, how: 'ok' }); await sleep(5000);

  // ----- 2c. a page that is not the published bytes but is what this device always gets -----
  // an antivirus puts a script tag of its own into the page: the game's code still matches (hc), the build is kept
  const inj = Buffer.from(B.page.toString('utf8').replace('<head>', '<head><script type="text/javascript" src="https://av.example/inject.js" charset="UTF-8"></script>'));
  Object.assign(S, { ver: B.ver, page: inj, how: 'ok' });
  assert.equal(await page.evaluate(() => G.News.stage()), nB, 'a page with a script put in on the way is kept');
  const l = await page.evaluate(() => G.News.st.last); assert.equal(l.why, 'core'); assert.equal(l.len, inj.length); assert.deepEqual(l.src, ['https://av.example/inject.js']);
  pass('a page with a script put in by an antivirus is kept: the game in it is the published one (the card names the script)');
  // undo: the copy goes back to A for the next parts
  await page.evaluate(async () => { const c = await caches.open('homy-app'); await c.delete('app'); });
  Object.assign(S, { ver: A.ver, page: A.page, how: 'ok' }); await page.evaluate(() => G.News.stage()); assert.equal(await kept(), nA);
  // any other change that comes the same way twice in a row is what a reload would show too: kept, never stuck on the old copy
  const odd = Buffer.from(B.page.toString('utf8').replace('<script>', '<script>;')); Object.assign(S, { ver: B.ver, page: odd, how: 'ok' });
  assert.equal(await page.evaluate(() => G.News.stage()), nB); assert.equal(await page.evaluate(() => G.News.st.last.why), 'twice');
  pass('a page that differs from the published one the same way twice in a row is kept');
  await page.evaluate(async () => { const c = await caches.open('homy-app'); await c.delete('app'); });
  Object.assign(S, { ver: A.ver, page: A.page, how: 'ok' }); await page.evaluate(() => G.News.stage()); assert.equal(await kept(), nA);
  await page.evaluate(() => { G.News.ready = 0; G.News.known = 0; });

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

  // ----- 5. in the game -----
  Object.assign(S, { ver: B.ver, page: B.page, how: 'ok' }); await sleep(5000);
  await page.evaluate(() => G.Game.play()); await until(`G.Game.state === 'walk'`, 'the game', 60000); await sleep(3000);
  assert.equal(await button(), false, 'no button with nothing new');
  Object.assign(S, { ver: C.ver, page: C.page }); await check();
  await until('document.querySelector("#upd")', 'the button in the game', 30000); await sleep(500);
  const top = await page.evaluate(() => { const r = document.querySelector('#upd').getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return { on: r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight, top: !!e && !!e.closest('#upd'), card: !document.querySelector('#news') || document.querySelector('#news').classList.contains('hidden') }; });
  assert.ok(top.on, 'the button is on the screen'); assert.ok(top.top, 'nothing covers the button'); assert.ok(top.card, 'no card over the game');
  assert.equal(await kept(), nC); pass(`in the game the button for build ${nC} is on top of the HUD`);
  await shot('in-game-button');
  await page.evaluate(() => document.querySelector('#upd').click()); await until('document.querySelector("#news [data-act=upd]")', 'the card');
  await page.evaluate(() => document.querySelector('#news [data-act="upd"]').click());
  await until(`window.G && document.querySelector('#ver') && +document.querySelector('#ver').textContent.match(/v(\\d+)/)[1] === ${nC}`, 'build ' + nC + ' runs', 60000);
  pass(`the button in the game brought build ${nC}`);
  console.log('all ' + ok + ' passed');
} finally { await browser.close(); server.close(); }

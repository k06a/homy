// What crosses between the threads (docs/ARCHITECTURE.md, "What crosses between threads"): node tools/farkeep.test.mjs
// 1. the chunks of the land go to the mesher worker in packs: many chunks a message, their buffers handed over (MeshW.flush);
// 2. the page writes no far tile into the store: the worker that built a tile writes it (FarCache.want / wput / note);
// 3. the tiles the workers wrote are whole in the store, and the same world started again reads them instead of building.
import './chrome.mjs';   // Chrome as shipped in cloud containers
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: [], biome: 'meadow', town: 1, pets: 0 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  await undrawn(page); page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  // what the page itself sends and writes, counted under the game
  await page.evaluateOnNewDocument(() => { const S = window.__S = { puts: 0, packs: 0, chunks: 0, copied: 0 }, pm = Worker.prototype.postMessage, ip = IDBObjectStore.prototype.put;
    Worker.prototype.postMessage = function (m, tr) { if (m && m.q && Array.isArray(m.p)) { S.packs++; S.chunks += m.p.length; const r = pm.call(this, m, tr); for (const a of m.p) if (a.byteLength) S.copied++; return r; } return pm.call(this, m, tr); };   // (a buffer handed over is empty here afterwards)
    IDBObjectStore.prototype.put = function (...a) { if (this.name === 't') S.puts++; return ip.apply(this, a); }; });
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  const start = async () => {
    await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
    await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library'); await sleep(8000);
    if (await ev('!!(G.Walk.w && G.Walk.hud)')) return;   // (the page opens the world it was in)
    await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261203); 1`); await sleep(6000);
    await ev('G.Game.play(); 1'); await until('!!G.Walk.w && !!G.Walk.hud', 'the world');
  };
  const keys = () => ev(`new Promise(res => G.FarCache.db().then(db => { const o = db.transaction('t', 'readonly').objectStore('t'), q = o.getAll(G.FarCache.range(G.FarCache.ns)); q.onsuccess = () => res(q.result.map(d => [d.x0 != null ? 1 : 0, (d.buf ? d.buf.byteLength : 0) + (d.sbuf ? d.sbuf.byteLength : 0) + (d.gbuf ? d.gbuf.byteLength : 0)])); q.onerror = () => res(null); }))`);
  await start();
  assert(await ev('G.FarCache.on && G.LodPool.ok'), 'the store and the workers are on');
  await until('G.FarCache.put0 >= 40 && G.MeshW.sent >= 300', 'far tiles kept and chunks meshed');
  // (the page counts a tile when its worker tells of it, the store has it a little sooner or later: on a busy machine the page's count
  // was 9 and the store held 17. Both are asked, one right after the other, until they agree;
  // the tiles of the view behind the menu are of another world, G.FarCache.put0 counts them too)
  let s, K; for (let i = 0; i < 40; i++) { await sleep(1500); K = await keys(); s = await ev('Object.assign({ kept: [...G.FarCache.have].filter(k => k.startsWith(G.FarCache.ns + "|")).length, built: G.LodPool.cnt, sent: G.MeshW.sent, msgs: G.MeshW.msgs, b: G.FarCache.b }, __S)'); if (K && Math.abs(K.length - s.kept) <= K.length * .03) break; }
  console.log('mesher:', s.chunks, 'chunks in', s.packs, 'messages (' + (s.chunks / s.packs).toFixed(1), 'a message), copied instead of handed over:', s.copied);
  assert(s.chunks >= 300 && s.chunks <= s.sent, 'the chunks were seen on their way'); assert(s.chunks / s.packs >= 4, 'chunks cross in packs, not one a message'); assert.equal(s.copied, 0, 'every padded copy is handed over');
  console.log('far tiles: built', s.built, 'kept', s.kept, 'in the store', K && K.length, 'written by the page', s.puts);
  assert.equal(s.puts, 0, 'the page writes no far tile'); assert(K && K.length >= s.kept * .9, 'the tiles the page counted are in the store');
  assert(K.every(k => k[0] && k[1] > 0), 'every kept tile is whole'); const bytes = K.reduce((a, k) => a + k[1] + 64, 0); assert(Math.abs(bytes - s.b) <= Math.max(s.b, bytes) * .15, `the page's count of the store (${s.b}) is its size (${bytes})`);
  // 3. the same world opened again: its tiles are read
  // (a world opened again is not the namespace of the world just made: the page opens its save)
  await page.goto('about:blank'); await start(); await until('G.FarCache.have && [...G.FarCache.have].filter(k => k.startsWith(G.FarCache.ns + "|")).length >= 80', 'far tiles of the opened world kept'); await sleep(1500);
  // (80 tiles of this very world: put0 counts the menu's view too, so 40 of it could be 18 of the world, and the reads waited for below
  // could never be 20. What is asked before the list of the store is read is built anew, so not every tile kept is read)
  await page.goto('about:blank'); await start(); await until('G.FarCache.hit >= 20', 'kept tiles read back');
  const h = await ev('[G.FarCache.hit, G.LodPool.cnt, __S.puts]'); console.log('started again: read from the store', h[0], 'built', h[1]);
  assert.equal(h[2], 0, 'the page writes no far tile');
  assert.deepEqual(errs, [], 'no errors');
  console.log('farkeep: ok');
} finally { await browser.close(); }

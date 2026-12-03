// The light kernel on a thread of its own (src/game/35_light.js, LightT; docs/ARCHITECTURE.md "Threads for the kernels: the page is
// isolated"): node tools/thread.test.mjs
// In headless Chrome, against a server that sends no COOP / COEP (as GitHub Pages), with the service worker of the game:
// 1. the first visit is not isolated: the kernel runs on the page as before and the light is made;
// 2. a visit under the worker is isolated: the kernel runs on its thread over a shared memory, and the light is made;
// 3. the thread gives the bytes the page's kernel gives for the same window (the world does not depend on the number of threads);
// 4. while the thread spreads, the light takes no time of a frame: Land.lightTick returns at once;
// 5. a thread that fails hands the volume to the kernel of the page, and the light is made again;
// 6. the patch itself: a module whose memory is declared shared still has one memory, shared, and nothing else is changed.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(p).pipe(r);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${srv.address().port}/`;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=800,600'] });
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
// (the second visit may come back into the world the first one left, with no start screen: both are a started game)
const open = async () => {
  const page = await browser.newPage(); page.on('pageerror', e => console.log('[pageerror]', e.stack || e.message));
  await page.evaluateOnNewDocument(() => localStorage.setItem('hsh.lang', '"en"'));
  const until = async (js, what, ms = 120000) => { for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (await page.evaluate(js).catch(() => false)) return; await sleep(250); } assert.fail('timeout: ' + what); };
  await page.goto(URL0); await until('!!(window.G && (G.Walk.w && G.Walk.w.inf || G.UIStart && G.UIStart.demo))', 'the game started');
  return { page, until };
};
const play = async ({ page, until }) => {
  if (!await page.evaluate(() => !!(G.Walk.w && G.Walk.w.inf))) {
    await page.evaluate(() => G.UIStart.setSeed(20261129)); await sleep(3000); await until('G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
    await page.evaluate(() => G.Game.play());
  }
  await until('!!G.Walk.w && G.Walk.w.lv && G.Walk.w.lv.tex && !G.Walk.w.lv.job', 'the light of the world', 240000);
};
try {
  // ----- 1. the first visit: the kernel on the page -----
  const a = await open(); await a.until('navigator.serviceWorker.controller', 'the worker took the page');
  await a.until(`caches.open('homy-app').then(c => c.match('app')).then(r => !!r)`, 'the copy is kept');
  await play(a);
  const one = await a.page.evaluate(() => ({ iso: self.crossOriginIsolated === true, W: !!G.Walk.w.lv.W, th: !!(G.Walk.w.lv.W && G.Walk.w.lv.W.thread) }));
  assert.deepEqual(one, { iso: false, W: true, th: false }, 'the first visit lights on the page'); pass('not isolated: the kernel runs on the page and the light is made');
  await a.page.close();

  // ----- 2. under the worker: the kernel on its thread -----
  const b = await open(); await play(b);
  const two = await b.page.evaluate(() => { const x = G.Walk.w.lv.W; return { iso: self.crossOriginIsolated === true, th: !!(x && x.thread), sh: !!(x && x.memory && x.memory.buffer instanceof SharedArrayBuffer), bad: x && x.bad }; });
  assert.deepEqual(two, { iso: true, th: true, sh: true, bad: 0 }, 'an isolated page lights on a thread'); pass('isolated: the kernel runs on its thread over a shared memory and the light is made');

  // ----- 3. the same bytes -----
  const same = await b.page.evaluate(async () => {
    const w = G.Walk.w, lv = w.lv, n = lv.sx * lv.sy * lv.sz, out = [];
    const wait = async () => { for (const t0 = performance.now(); performance.now() - t0 < 120000;) { if (w.lightTick(1) && !lv.job) return true; await new Promise(r => setTimeout(r, 20)); } return false; };
    let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296, ids = {};
    for (let id = 1; id < w.pal.length; id++) { const m = w.pm[id]; if (w.transp[id] === 1 && ids.g == null) ids.g = id; if (w.transp[id] === 2 && ids.wt == null) ids.wt = id; if ((m === G.MAT.glow || m === G.MAT.lava) && ids.l == null) ids.l = id; if (m === G.MAT.biolum && ids.b == null) ids.b = id; }
    const box = w.box;
    for (const kind of ['world', 'sprinkled']) {
      // the window as the land gives it, with glass, water, lamps and glowing plants sprinkled in for the second case
      w.box = function (blk, ...a) { const r = box.call(this, blk, ...a); if (kind === 'sprinkled') { let t = 777; const q = () => (t = (t * 1103515245 + 12345) >>> 0) / 4294967296; for (let k = 0; k < 4000; k++) { const i = Math.floor(q() * n), r = q(); const id = r < .3 ? ids.g : r < .6 ? ids.wt : r < .8 ? ids.l : ids.b; if (id) blk[i] = id; } } return r; };
      // (the lamps of the things that move are where they were when the thread was started: the page's kernel gets the same ones)
      const T = lv.W, go = T.go; let S = null; T.go = function (q) { S = Int32Array.from(q); return go.call(this, q); };
      w.ltDirty = true; w.ltT = -1e9; if (!await wait() || !S) return { err: 'the thread did not finish: ' + kind };
      T.go = go; const L = lv.L.slice(), blk = lv.blk.slice(), M = T.memory.buffer;
      // the kernel of the page over the same blocks, tables and lamps
      const x = G.LightW.get(); x.size(lv.sx, lv.sy, lv.sz); const v = new G.LightVol(lv.sx, lv.sy, lv.sz); v.W = x; v.wb = null; v.view().set(blk);
      for (const k of ['tr_ptr', 'sf_ptr', 'glow_ptr']) new Uint8Array(x.memory.buffer, x[k](), 65536).set(new Uint8Array(M, T[k](), 65536));
      const t0 = performance.now(); new Int32Array(x.memory.buffer, x.seeds(S.length / 3), S.length).set(S); x.begin(); while (!x.tick(65536)); const ms = performance.now() - t0; v.wb = null;
      const R = v.view() && v.L; let d = 0, lit = 0; for (let i = 0; i < n * 4; i++) { if (L[i] !== R[i]) d++; if (L[i] && (i & 3) !== 3) lit++; }
      out.push({ kind, d, lit, ms });
    }
    w.box = box; return { out };
  });
  assert.ok(!same.err, same.err); for (const r of same.out) { assert.equal(r.d, 0, `the thread and the page differ in ${r.d} bytes (${r.kind})`); assert.ok(r.lit > 10000, 'the window is lit: ' + r.lit); }
  pass('the thread gives the bytes of the page\'s kernel: ' + same.out.map(r => `${r.kind} ${r.lit} lit bytes`).join(', '));

  // ----- 4. no time of a frame -----
  const cost = await b.page.evaluate(async () => {
    const w = G.Walk.w, lv = w.lv; let most = 0, n = 0, start = 0;
    w.ltDirty = true; w.ltT = -1e9; { const t0 = performance.now(); w.lightTick(1); start = performance.now() - t0; }
    for (const t0 = performance.now(); performance.now() - t0 < 120000 && lv.W.run;) { const t = performance.now(); w.lightTick(1); most = Math.max(most, performance.now() - t); n++; await new Promise(r => setTimeout(r, 4)); }
    return { most, n, start, run: lv.W.run };
  });
  assert.equal(cost.run, 0, 'the thread finished'); assert.ok(cost.n > 0, 'the page went on while the thread spread'); assert.ok(cost.most < 1, `a tick while the thread spreads took ${cost.most.toFixed(2)} ms`);
  console.log(`   the frames' share of one relight: on the page ${same.out.map(r => r.ms.toFixed(0)).join(' / ')} ms of spreading (in portions of the budget), on the thread 0`);
  pass(`while the thread spreads a tick costs the frame ${cost.most.toFixed(3)} ms at most (${cost.n} ticks; handing the window over ${cost.start.toFixed(1)} ms)`);

  // ----- 5. a thread that fails -----
  const fall = await b.page.evaluate(async () => {
    const w = G.Walk.w, lv = w.lv; lv.W.thread.onmessage({ data: { err: 'made up' } });
    w.ltDirty = false; for (const t0 = performance.now(); performance.now() - t0 < 60000;) { if (w.lightTick(1e6) && !w.ltDirty && !lv.job) break; await new Promise(r => setTimeout(r, 50)); }   // (edits are followed a few times a second: LIGHT_GAP)
    let lit = 0; const L = lv.L; for (let i = 0; i < L.length; i += 4) if (L[i]) lit++;
    return { W: !!lv.W, th: !!(lv.W && lv.W.thread), job: !!lv.job, lit, ok: G.LightT.ok };
  });
  assert.deepEqual({ W: fall.W, th: fall.th, job: fall.job, ok: fall.ok }, { W: true, th: false, job: false, ok: false }, 'the kernel of the page took over'); assert.ok(fall.lit > 10000, 'and made the light again');
  pass('a thread that fails hands the volume to the kernel of the page, and the light is made again');

  // ----- 6. the patch -----
  const patch = await b.page.evaluate(() => {
    const s = atob(G.LIGHT_B64), bin = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bin[i] = s.charCodeAt(i);
    const sb = G.LightT.shared(bin, 1024), x = new WebAssembly.Instance(new WebAssembly.Module(sb), {}).exports, y = new WebAssembly.Instance(new WebAssembly.Module(bin), {}).exports;
    return { grew: sb.length - bin.length, sh: x.memory.buffer instanceof SharedArrayBuffer, plain: y.memory.buffer instanceof ArrayBuffer, same: Object.keys(x).join() === Object.keys(y).join(), none: G.LightT.shared(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]), 4) };
  });
  assert.ok(patch.sh && patch.plain && patch.same && patch.grew >= 0 && patch.grew <= 4 && patch.none === null, 'the patch: ' + JSON.stringify(patch));
  pass('the module with a shared memory is the same module but for its memory section');
  console.log('thread.test ok');
} finally { await browser.close(); srv.close(); }

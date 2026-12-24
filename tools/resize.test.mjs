// No layout is written inside a ResizeObserver callback: node tools/resize.test.mjs
// Anton, build 461 on an iPhone: the error card showed "ResizeObserver loop completed with undelivered notifications". The HUD laid itself
// out (styles, sizes) inside the callback of its ResizeObserver (70_walk.js): a size it changes there is observed again in the same frame,
// and the browser reports the notifications it had to leave for the next one as an error. The rule (docs/ARCHITECTURE.md): an observer
// callback only asks for a layout in the next frame, the layout itself runs outside of it.
// 1. every ResizeObserver callback of the page writes nothing to the DOM (no style, class or element changes while it runs: a MutationObserver
//    takes the records written inside), over turns of the screen, the tools, flying and the menu;
// 2. the HUD is still laid out after each change of size (the corner column keeps clear of the bottom rows: the layout ran);
// 3. no ResizeObserver loop error and no other error on the page.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.evaluateOnNewDocument(() => {
    // every observer of the page reports the DOM writes made while its callback runs
    window.__ro = { calls: 0, writes: [], loop: 0 };
    addEventListener('error', e => { if (/ResizeObserver/.test(e.message || '')) window.__ro.loop++; });
    const RO = window.ResizeObserver;
    window.ResizeObserver = class extends RO {
      constructor(cb) {
        let mo = null;
        super((es, o) => {
          if (!mo) { mo = new MutationObserver(() => {}); mo.observe(document.documentElement, { attributes: true, childList: true, subtree: true, characterData: true }); }
          mo.takeRecords(); window.__ro.calls++;
          try { cb(es, o); } finally { for (const r of mo.takeRecords()) if (window.__ro.writes.length < 20) window.__ro.writes.push(r.type + ' ' + (r.attributeName || '') + ' ' + (r.target.id || r.target.className || r.target.nodeName)); }
        });
      }
    };
  });
  await page.setViewport({ width: 440, height: 796, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const ev = js => page.evaluate(js);
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); G.UIStart.setSeed(7); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(3000);
  // the column of the hand keeps clear of the bottom rows: the layout ran after the last change of size
  const clear = `(() => { const h = G.Walk.hud, a = [...h.querySelectorAll('#acts .btn')].map(e => e.getBoundingClientRect()).filter(r => r.width), b = [...h.querySelectorAll('#bottom .btn')].map(e => e.getBoundingClientRect()).filter(r => r.width);
    return a.every(p => !b.some(q => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom)); })()`;
  for (const [w, h] of [[796, 440], [375, 667], [852, 393], [440, 796], [1180, 820], [440, 796]]) {
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: true, isMobile: false }); await sleep(400);
    for (const m of ['boom', 'del', 'add', 'look']) { await ev(`(G.Walk.setMode('${m}'), 1)`); await sleep(150); }
    for (const a of ['fly', 'pow+', 'pow-', 'fly', 'menu', 'menu']) { await ev(`(G.Walk.act('${a}'), 1)`).catch(() => 0); await sleep(150); }
    await ev(`(() => { const t = document.querySelector('#hint'); t.textContent = 'a long hint for the corner '.repeat(${w > h ? 8 : 2}); return 1; })()`); await sleep(300);
    for (let t = Date.now(); Date.now() - t < 5000 && !(await ev(clear));) await sleep(200);   // (the layout runs in a frame, and a frame of a software renderer under load takes seconds)
    assert.ok(await ev(clear), `${w}×${h}: the hand column keeps clear of the bottom rows (the layout ran after the change)`);
  }
  pass('the HUD is laid out after every change of size');
  const r = await ev('window.__ro');
  console.log('observer callbacks', r.calls, 'writes inside them', r.writes.length, r.writes.slice(0, 6));
  assert.ok(r.calls > 0, 'the observers were called');
  assert.deepEqual(r.writes, [], 'no ResizeObserver callback writes to the DOM: the layout runs in the next frame');
  pass(`${r.calls} observer callbacks wrote nothing to the DOM`);
  assert.equal(r.loop, 0, 'no ResizeObserver loop error'); assert.deepEqual(errs, [], 'no page errors');
  pass('no ResizeObserver loop error, no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }

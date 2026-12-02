// The strongest charge a phone may set fits the phone's memory: node tools/boommem.test.mjs
// Anton, build 448 on an iPhone: nine taps on ➕ took dynamite to the top power, and ten seconds later (the fuse) the page was killed
// without a goodbye. Measured here as a phone (its user agent, no deviceMemory: Mem.budget 260 MB): a blast of power 14 (reach 100
// cells) took about 200 MB at once (the JS heap of its cell lists, the undo record, new columns) on top of a world already at its budget.
// 1. as a phone, ➕ stops at the power the device can afford (Boom.top(), from Mem.budget), and the strongest charge it lets go off
//    takes at most BOOM.mem of the budget (JS heap not yet collected + array buffers + WebAssembly memory, against the world before it);
// 2. a computer budget keeps every power (BOOM.top).
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), MB = 1048576;
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1');
  await page.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => undefined }));
  await page.setViewport({ width: 440, height: 796, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const cdp = await page.createCDPSession(), ev = js => page.evaluate(js);
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  const budget = await ev('G.Mem.budget'), share = await ev('G.BOOM.mem || .3');
  assert.ok(budget <= 300, 'the page is a phone: budget ' + budget);
  // ➕ as many times as Anton did and more: the power stops where the device says
  const top = await ev(`(() => { const W = G.Walk; W.setMode('boom'); G.Boom.setPow(1); for (let i = 0; i < 20; i++) W.act('pow+'); return G.Boom.pow; })()`);
  console.log(`phone budget ${budget} MB: ➕ stops at power ${top} (reach ${await ev(`G.BOOM.R(${top})`)}), the game has ${await ev('G.BOOM.top')}`);
  await ev(`(() => {
    const W = G.Walk, w = W.w;
    window.run = s => { for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
    window.gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
    window.wall = (x, z) => { const y = Math.floor(w.T.at(x, z)) + 4; while (!w.get(x, y, z) && z < 200) z++; return z; };
    const p = W.p; if (!p.fly) W.act('fly'); Object.assign(p, { x: 40, y: 120, z: -40, vy: 0 }); return 1; })()`);
  const gc = async () => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); };
  const use = async () => { const u = await cdp.send('Runtime.getHeapUsage'); return { js: u.usedSize / MB, ext: (u.backingStorageSize || 0) / MB, wasm: await ev('G.Core && G.Core.buf ? G.Core.buf.byteLength / 1048576 : 0') }; };
  const X = 78, Z = (await ev('wall(78, 23)')) - 1, Y = await ev(`gy(${X}, ${Z})`);
  await gc(); const u0 = await use();
  assert.equal(await ev(`(() => { const w = G.Walk.w, k = G.Boom.list.length; G.Boom.last = 0; G.Build.tap({ x: ${X}, y: ${Y} - 1, z: ${Z}, nx: 0, ny: 1, nz: 0, id: w.get(${X}, ${Y} - 1, ${Z}) }); return G.Boom.list.length - k; })()`), 1, 'the charge is set');
  await ev('run(10.4)'); const u1 = await use();   // (not collected yet: what the blast made, garbage included, is still there)
  await until('!G.Crash.jobs.size && !G.Crash.bat', 'gravity'); await ev('run(2)'); const u2 = await use();
  const took = Math.max(u1.js, u2.js) - u0.js + Math.max(u1.ext, u2.ext) - u0.ext + Math.max(u1.wasm, u2.wasm) - u0.wasm;
  console.log(`power ${top}: took ${took.toFixed(0)} MB (js ${u0.js.toFixed(0)}→${Math.max(u1.js, u2.js).toFixed(0)}, buffers ${u0.ext.toFixed(0)}→${Math.max(u1.ext, u2.ext).toFixed(0)}, wasm ${u0.wasm.toFixed(0)}→${Math.max(u1.wasm, u2.wasm).toFixed(0)}), ${await ev('G.Hist.cells')} cells in the undo record`);
  assert.ok(took <= budget * share, `the strongest charge of a phone takes ${took.toFixed(0)} MB, over ${share * 100}% of its ${budget} MB budget`);
  const est = await ev(`G.BOOM.mb(${top})`);
  assert.ok(took <= est * 1.25, `the estimate of a power-${top} blast (BOOM.mb ${est.toFixed(0)} MB) is too low for the ${took.toFixed(0)} MB it took`);
  assert.ok(await ev(`G.BOOM.mb(${top} + 1) > G.Mem.budget * G.BOOM.mem`), 'the next power would not fit');
  pass(`a phone stops at power ${top} and its blast takes ${took.toFixed(0)} MB of ${budget} MB`);
  // a computer: every power
  const all = await ev(`(() => { const b = G.Mem.budget; G.Mem.budget = 2048; const t = G.Boom.top ? G.Boom.top() : G.BOOM.top; G.Mem.budget = b; return t; })()`);
  assert.equal(all, await ev('G.BOOM.top'), 'a computer keeps every power');
  pass('a computer keeps every power');
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }

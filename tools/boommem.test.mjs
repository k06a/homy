// What the strongest charge costs in memory on a phone, held by a ratchet: node tools/boommem.test.mjs   (UPDATE=1 lowers the ceiling)
// Anton, build 448 on an iPhone: the page was killed ten seconds after nine taps on ➕ (power 14). Measured here as a phone (its user
// agent, no deviceMemory: Mem.budget 260 MB) a power-14 blast (reach 100 cells) took ~215 MB at once (the JS heap of its cell lists, the
// undo record, the columns of the crater). Build 452 capped phones at power 10; Anton asked not to limit the dynamite,
// since it already worked fine on his iPhone (build 459 on), so the cap went and the cost is what may only go down (docs/ARCHITECTURE.md):
// 1. as a phone, ➕ reaches every power (BOOM.top);
// 2. the blast of the top power takes at once (JS heap not yet collected + array buffers + WebAssembly memory, against the world
//    before it) at most the ceiling in tools/boommem.json; UPDATE=1 writes a lower ceiling after a saving, never a higher one;
// 3. what it keeps after a collection (its undo record, the chunks it wrote) stays under the second ceiling there.
// Anton, build 461 on the iPhone again: killed right after ×12 ➕ (237 of 260 MB before). The blast took 215-286 MB at once and kept
// ~100 MB: its cell lists were JS arrays (8 bytes a number and the doubling slack), the undo record 16 bytes a change with the slack of
// the gravity that followed, and the undo steps of furniture and cars were closures made inside Boom.blast, which kept the whole cell
// list of the ball alive for as long as the step was in the history. Now: typed cell lists, 10-byte records packed after each
// batch, the undo closures made outside blast: ~145 MB at once, ~55 MB kept.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), MB = 1048576, CEIL = path.join(ROOT, 'tools/boommem.json'), ceil = JSON.parse(fs.readFileSync(CEIL, 'utf8'));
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
  const budget = await ev('G.Mem.budget');
  assert.ok(budget <= 300, 'the page is a phone: budget ' + budget);
  // ➕ as many times as Anton did and more: the power stops where the device says
  const top = await ev(`(() => { const W = G.Walk; W.setMode('boom'); G.Boom.setPow(1); for (let i = 0; i < 20; i++) W.act('pow+'); return G.Boom.pow; })()`);
  console.log(`phone budget ${budget} MB: ➕ reaches power ${top} (reach ${await ev(`G.BOOM.R(${top})`)}) of ${await ev('G.BOOM.top')}`);
  assert.equal(top, await ev('G.BOOM.top'), 'a phone reaches every power');
  pass('a phone reaches every power: ' + top);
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
  // what stays once the garbage is collected: the undo record, the chunks the blast and its rubble wrote, nothing of the work lists
  await gc(); const u3 = await use(), kept = u3.js - u0.js + u3.ext - u0.ext + u3.wasm - u0.wasm;
  console.log(`power ${top}: keeps ${kept.toFixed(0)} MB after a collection (js ${u3.js.toFixed(0)}, buffers ${u3.ext.toFixed(0)}, wasm ${u3.wasm.toFixed(0)})`);
  if (process.env.UPDATE) {
    if (took < ceil.mb / 1.1) { ceil.mb = Math.ceil(took * 1.1); console.log('ceiling lowered to ' + ceil.mb + ' MB'); }
    if (kept < ceil.kept / 1.1) { ceil.kept = Math.ceil(kept * 1.1); console.log('ceiling of what stays lowered to ' + ceil.kept + ' MB'); }
    fs.writeFileSync(CEIL, JSON.stringify(ceil, null, 1) + '\n');
  }
  assert.ok(kept <= ceil.kept, `a power-${top} blast keeps ${kept.toFixed(0)} MB after a collection, over the ceiling of ${ceil.kept} MB (tools/boommem.json): something holds the work of the blast (a closure in the history keeps its context)`);
  pass(`a power-${top} blast keeps ${kept.toFixed(0)} MB once collected (ceiling ${ceil.kept} MB)`);
  assert.ok(took <= ceil.mb, `a power-${top} blast took ${took.toFixed(0)} MB at once, over the ceiling of ${ceil.mb} MB (tools/boommem.json): make it cheaper`);
  pass(`a power-${top} blast takes ${took.toFixed(0)} MB at once (ceiling ${ceil.mb} MB, phone budget ${budget} MB)`);
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }

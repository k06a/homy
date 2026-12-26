// What the strongest charge costs in memory on a phone, held by a ratchet: node tools/boommem.test.mjs   (UPDATE=1 lowers the ceiling)
// Anton, build 448 on an iPhone: the page was killed ten seconds after nine taps on ➕ (power 14). Measured here as a phone (its user
// agent, no deviceMemory: Mem.budget 260 MB) a power-14 blast (reach 100 cells) took ~215 MB at once (the JS heap of its cell lists, the
// undo record, the columns of the crater). Build 452 capped phones at power 10; Anton asked not to limit the dynamite,
// since it already worked fine on his iPhone (build 459 on), so the cap went and the cost is what may only go down (docs/ARCHITECTURE.md):
// 1. as a phone, ➕ reaches every power (BOOM.top), and the largest charge is 50 cells across (10 m), the same on every device: the
//    size of the largest blast is a choice of the game's design (Anton, 2026-12-03), never a limit of one device;
// 2. the blast of the top power holds at once (JS heap + array buffers + WebAssembly memory alive at the worst moment of its job and
//    of the gravity after it, against the world before it) at most the ceiling in tools/boommem.json; UPDATE=1 writes a lower ceiling
//    after a saving, never a higher one. (Until build 515 this was two looks at fixed times without a collection: the same build gave
//    149 to 193 MB, and on a slow machine the first look fell in the middle of the job: red on main without any change of the blast);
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
  assert.equal(2 * await ev(`G.BOOM.R(${top})`), 50, 'the largest charge is 50 cells across');
  assert.equal(await ev(`(() => { const B = G.Boom; B.setPow(99); const a = B.pow; B.add(0, -500, 0, 99, .05, false); const d = B.list.pop(); B.unbody(d); return [a, d && d.n].join(); })()`), top + ',' + top, 'no way round the largest charge: neither the buttons nor a charge that comes from elsewhere');
  pass('the largest charge is 50 cells across, whoever sets it');
  await ev(`(() => {
    const W = G.Walk, w = W.w;
    window.run = s => { for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
    window.gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
    window.wall = (x, z) => { const y = Math.floor(w.T.at(x, z)) + 4; while (!w.get(x, y, z) && z < 200) z++; return z; };
    const p = W.p; if (!p.fly) W.act('fly'); Object.assign(p, { x: 40, y: 120, z: -40, vy: 0 }); return 1; })()`);
  const gc = async () => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); };
  const use = async () => { const u = await cdp.send('Runtime.getHeapUsage'); return { js: u.usedSize / MB, ext: (u.backingStorageSize || 0) / MB, wasm: await ev('G.Core && G.Core.buf ? G.Core.buf.byteLength / 1048576 : 0') }; };
  const X = 78, Z = (await ev('wall(78, 23)')) - 1, Y = await ev(`gy(${X}, ${Z})`);
  // (the world goes on loading for a while after the walk began, the land round the charge and the things of the home: measured from the
  // moment it has stopped growing, or what arrives meanwhile counts as kept by the blast)
  await gc(); let u0 = await use(); for (let i = 0, still = 0; i < 40 && still < 3; i++) { await ev('run(1)'); await sleep(300); await gc(); const u = await use(); still = Math.abs(u.js + u.ext - u0.js - u0.ext) < 1 ? still + 1 : 0; u0 = u; }
  assert.equal(await ev(`(() => { const w = G.Walk.w, k = G.Boom.list.length; G.Boom.last = 0; G.Build.tap({ x: ${X}, y: ${Y} - 1, z: ${Z}, nx: 0, ny: 1, nz: 0, id: w.get(${X}, ${Y} - 1, ${Z}) }); return G.Boom.list.length - k; })()`), 1, 'the charge is set');
  // (the job of the blast takes BOOM.ms of real time a frame, so a busy machine needs more frames for it: measured when it is over, not
  // after a fixed time. Measured in the middle of the job, its work lists are still alive and count as kept)
  // What the blast holds at once: the most that is alive at any moment of its job and of the gravity after it, looked at every quarter
  // of a second of game time with the garbage collected first. (Two looks at fixed times without a collection measured the collector as
  // much as the blast: 149 to 193 MB for the same build, and the first look fell in the middle of the job on a slow machine)
  const U = []; const look = async () => { await gc(); U.push(await use()); };
  await ev('run(10.4)'); await look(); let more = 0; for (; more < 480 && await ev('G.Boom.jobs.length'); more++) { await ev('run(.25)'); await look(); }
  assert.equal(await ev('G.Boom.jobs.length'), 0, 'the job of the blast is over');
  await until('!G.Crash.jobs.size && !G.Crash.bat', 'gravity'); await look(); await ev('run(2)'); await look();
  const peak = k => Math.max(...U.map(u => u[k])), took = Math.max(...U.map(u => u.js + u.ext + u.wasm)) - u0.js - u0.ext - u0.wasm;
  console.log(`power ${top}: holds ${took.toFixed(0)} MB at once (js ${u0.js.toFixed(0)}→${peak('js').toFixed(0)}, buffers ${u0.ext.toFixed(0)}→${peak('ext').toFixed(0)}, wasm ${u0.wasm.toFixed(0)}→${peak('wasm').toFixed(0)}; ${U.length} looks), ${await ev('G.Hist.bytes')} bytes in the undo record, the job took ${(.4 + more * .25).toFixed(1)} s of game time after the bang`);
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
  assert.ok(took <= ceil.mb, `a power-${top} blast holds ${took.toFixed(0)} MB at once, over the ceiling of ${ceil.mb} MB (tools/boommem.json): make it cheaper`);
  pass(`a power-${top} blast holds ${took.toFixed(0)} MB at once (ceiling ${ceil.mb} MB, phone budget ${budget} MB)`);
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }

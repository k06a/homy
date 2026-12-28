// The mesher worker (MeshW in src/game/09_core.js) in the built game: node tools/meshw.test.mjs
// 1. a flight over new land with the worker and without it: how long the main thread spends meshing, and how many chunks the worker took;
// 2. every chunk the worker meshed is the same, byte for byte, as the main thread makes it.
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
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(6000);
  await ev(`(() => { const W = G.Walk, w = W.w, p = W.p, pr = Object.getPrototypeOf(w), m0 = pr.meshChunk;
    window.mt = 0; window.mc = 0; pr.meshChunk = function (c, cy) { mc++; const t = performance.now(); m0.call(this, c, cy); mt += performance.now() - t; };
    if (!p.fly) W.act('fly'); window.requestAnimationFrame = () => 0; return 1 })()`);   // no more drawn frames (a software renderer takes seconds for one): the test runs the land itself
  // a flight: n steps of 24 cells along x, each step the land loads with the time it gets in a frame, then the worker answers
  const fly = async (on, x0) => {
    await ev(`(() => { G.MeshW.on = ${on}; mt = 0; mc = 0; G.MeshW.cnt = 0; return 1 })()`);
    for (let i = 0; i < 24; i++) {
      await ev(`(async () => { const W = G.Walk, w = W.w, p = W.p; Object.assign(p, { x: ${x0} + ${i} * 24, y: 140, z: 30, vy: 0 }); for (let k = 0; k < 8; k++) { w.update(p.x, p.y, p.z, 6, 1, 0); await new Promise(r => setTimeout(r, 16)); } return 1 })()`);   // one update a frame, the worker answers between them
    }
    await until(`(() => { const w = G.Walk.w; w.update(G.Walk.p.x, 140, 30, 6, 1, 0); return !w.queue.length && !w.dirty.size && !G.MeshW.n })()`, 'the land loaded');
    return ev('[Math.round(mt), G.MeshW.cnt, mc]');
  };
  // Both ways over the same two pieces of land, for one piece may hold twice the work of another (a flight without the worker cost 1716 ms
  // over the one and 944 over the other), and by the chunk, for a flight loads more or less of what lies beside it. (On a machine of two
  // cores the worker and the main thread share them: what else runs only adds to a time, so the least of the rounds is the time of the
  // work: a second and a third round over new land, only while the first does not tell.)
  let a = 1e9, b = 1e9, n = 0, last = 0;
  for (let k = 0; k < 3 && !(b < a * .8); k++) {
    const at = [2000 + k * 1200, -2000 - k * 1200], r = []; for (const on of [false, true]) for (const x of at) r.push(await fly(on, x));
    const per = (p, q) => (p[0] + q[0]) / (p[2] + q[2]); a = Math.min(a, per(r[0], r[1])); b = Math.min(b, per(r[2], r[3])); n = r[2][1] + r[3][1]; last = at[1];
    console.log('ms and chunks: without the worker', r[0][0], r[0][2], 'and', r[1][0], r[1][2], '; with it', r[2][0], r[2][2], 'and', r[3][0], r[3][2]);
  }
  const c = await ev('[G.MeshW.over || 0, G.MeshW.sent || 0]');
  console.log('sent to the worker', c[1], 'meshed here because the worker had enough in hand', c[0]);
  console.log('main thread meshing: without the worker', a.toFixed(3), 'ms a chunk; with it', b.toFixed(3), 'ms, the worker meshed', n, 'chunks');
  assert(n > 200, 'the worker meshed the loading land'); assert(b < a * .8, 'the main thread meshes less')   // 0.5 to 0.65 of the time without the worker: the copy of the blocks stays here;
  // 2. the same meshes
  const same = await ev(`(() => { const w = G.Walk.w, h = a => { let s = 0; for (let i = 0; i < a.length; i++) s = (s * 31 + a[i]) | 0; return s; }; let n = 0, bad = 0;
    G.MeshW.on = false;
    for (const c of w.cols.values()) { if (!c.mesh || !c.ready || c.cx * 16 > ${last} + 24 * 24 || c.cx * 16 < ${last} - 100) continue;
      for (let cy = 0; cy < 24; cy++) { const m = w.quads(c, cy), A = m ? h(m.vo) + ':' + h(m.vt) : ''; w.meshChunk(c, cy); const q = c.mesh[cy], B = q ? h(q.vo) + ':' + h(q.vt) : ''; n++; if (A !== B) bad++; } }
    G.MeshW.on = true; return [n, bad] })()`);
  console.log('chunks meshed again on the main thread', same[0], 'different', same[1]);
  assert(same[0] > 500, 'enough chunks compared'); assert.equal(same[1], 0, 'the worker gives the same meshes');
  assert.deepEqual(errs, [], 'no errors');
  console.log('meshw: ok');
} finally { await browser.close(); }

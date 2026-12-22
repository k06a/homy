// Columns of exact voxels generated in the workers (LodPool.gen in src/game/32_land_pool.js, Land.gotGen in 32_land_stream.js) in the built game: node tools/genw.test.mjs
// 1. every column a worker may make is the same, block for block, as the page makes it at the moment it would join the land (towns, the sea,
//    forests, roads, far and near); one that lava or a fire came over while the worker made it is left to the page (Land.hot);
// 2. a flight over new land with the workers and without them: how long the main thread spends generating.
import './chrome.mjs';   // Chrome as shipped in cloud containers
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 0 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.text().startsWith('left to')) console.log(m.text()); }); page.on('console', m => { if (m.type() === 'error' || /worker/.test(m.text())) errs.push(m.text()); });
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${process.env.SEED || 20261129}); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(6000);
  await ev(`(() => { const W = G.Walk, w = W.w, p = W.p, pr = Object.getPrototypeOf(w), g0 = pr.gen;
    window.gt = 0; pr.gen = function (a, b) { const t = performance.now(); const r = g0.call(this, a, b); gt += performance.now() - t; return r; };
    const u0 = pr.update; window.ut = 0; pr.update = function (...a) { const t = performance.now(); const r = u0.apply(this, a); ut += performance.now() - t; return r; };
    if (!p.fly) W.act('fly'); window.requestAnimationFrame = () => 0; return 1 })()`);   // no more drawn frames: the test runs the land itself
  const pool = await ev('[G.LodPool.ok, G.LodPool.ws.length, G.Walk.w.pid]'); console.log('workers', pool); assert(pool[0] && pool[1] > 0 && pool[2], 'the workers are there');
  // 1. the same columns: the worker's answers are caught before they join the land, and the page makes each column itself right then (the lava of
  //    an eruption grows meanwhile: what the page draws later is not what it would have drawn when the column joined)
  //    A column the page made itself meanwhile (Land.col: anything that reads its blocks) has nothing to compare against: left to the page.
  const same = await ev(`(async () => { const w = G.Walk.w, L = G.LodPool, got = new Map(); let cur = null; G.GENW.tap = (k, ch, m) => got.set(k, { ch, ms: m.ms, page: w.gen(cur.cx, cur.cz).ch }); const g0 = w.gotGen; w.gotGen = function (J, m, wk) { if (!m.bad && w.cols.has(J.g)) m.bad = 'the page made it meanwhile'; if (m.bad) { w.gpend.delete(J.g); got.set(J.g, m); return; } cur = J; const r = g0.call(this, J, m, wk); if (m.bad) got.set(J.g, m); return r; };
    for (let i = 0; i < 5; i++) w.bid(G.MAT.plain, '#0102' + (10 + i));   // colours only the page has: the new colours of the workers get other ids here, the columns are mapped
    const want = []; for (let cz = -180; cz <= 180; cz += 9) for (let cx = -180; cx <= 180; cx += 9) { const k = G.ckey(cx, cz); if (w.genOk(cx, cz, k)) want.push([cx, cz, k]); }
    for (const [cx, cz] of want) { while (!L.gen(w, cx, cz)) await new Promise(r => setTimeout(r, 2)); }
    const t = performance.now(); while (want.some(q => !got.has(q[2])) && performance.now() - t < 120000) await new Promise(r => setTimeout(r, 20));
    w.gotGen = g0; G.GENW.tap = null; let bad = 0, diff = 0, ms = 0; const where = [], why = new Map(); for (const m of got.values()) if (m.bad) why.set(String(m.bad).slice(0, 160), (why.get(String(m.bad).slice(0, 160)) || 0) + 1); console.log('left to the page: ' + JSON.stringify([...why]));
    for (const [cx, cz, k] of want) { const m = got.get(k); if (!m || m.bad) { bad++; continue; } ms += m.ms; const c = m.page; let d = 0, f0 = null;
      for (let cy = 0; cy < c.length; cy++) { const a = c[cy], b = m.ch[cy]; if (typeof a === 'number' || typeof b === 'number') { if (a !== b && !(typeof a !== 'number' && a.every(v => v === b)) && !(typeof b !== 'number' && b.every(v => v === a))) d++; } else { for (let i = 0; i < 4096; i++) if (a[i] !== b[i]) { d++; if (!f0) f0 = [cy * 16 + (i >> 8), (i >> 4) & 15, i & 15, w.pal[a[i]], w.pal[b[i]]]; break; } } }
      if (d) { diff++; if (where.length < 8) where.push(cx + ',' + cz + ':' + d + (f0 ? ' ' + JSON.stringify(f0) : '')); } }
    return [want.length, want.filter(q => got.has(q[2])).length, bad, diff, Math.round(ms / Math.max(1, want.length - bad) * 10) / 10, where.join(' '), [...w.gmaps.values()].some(M => M.lo < 65536), G.Lava.pic && [G.Lava.pic.x0, G.Lava.pic.z0, G.Lava.pic.w, G.Lava.pic.h]] })()`);
  console.log('columns asked', same[0], 'answered', same[1], 'left to the page', same[2], 'different', same[3], 'ms a column in a worker', same[4], same[5], 'mapped', same[6], 'lava', JSON.stringify(same[7]));
  assert(same[0] > 800, 'enough columns'); assert.equal(same[1], same[0], 'every column answered'); assert(same[2] < same[0] * .05, 'few columns left to the page'); assert.equal(same[3], 0, 'the workers make the same columns'); assert(same[6], 'some colours of a worker got other ids on the page (the mapping was checked)');
  // 2. a flight: n steps of 24 cells along x, each step the land loads with the time it gets in a frame, the workers answer in between
  const fly = async (on, x0, mw = true) => {
    await ev(`(() => { G.GENW.on = ${on}; G.MeshW.on = ${mw}; gt = 0; ut = 0; G.Walk.w.genN = 0; G.GENW.here = G.GENW.no = 0; return 1 })()`);
    for (let i = 0; i < 24; i++) await ev(`(async () => { const W = G.Walk, w = W.w, p = W.p; Object.assign(p, { x: ${x0} + ${i} * 24, y: 140, z: 30, vy: 0 }); for (let k = 0; k < 8; k++) { w.update(p.x, p.y, p.z, 6, 1, 0); await new Promise(r => setTimeout(r, 16)); } return 1 })()`);
    await until(`(() => { const w = G.Walk.w; w.update(G.Walk.p.x, 140, 30, 6, 1, 0); return !w.queue.length && !w.dirty.size && !w.gpend.size && !w.gwait.size && !G.MeshW.n })()`, 'the land loaded').catch(async e => { console.log(await ev('(() => { const w = G.Walk.w; return JSON.stringify([w.queue.length, w.dirty.size, w.gpend.size, w.gwait.size, G.MeshW.n, G.LodPool.ws.map(x => [x.busy, x.gb]), [...w.gwait].slice(0, 3).map(k => { const c = w.cols.get(k); return [c.cx, c.cz, c.todo]; })]) })()')); throw e; });
    return ev('[Math.round(gt), G.Walk.w.genN, G.GENW.here, G.GENW.no, G.Walk.w.gbad.size, Math.round(ut)]');
  };
  const z = await fly(false, 2600 - 1300, false), a = await fly(false, 2600), b = await fly(true, -2600);
  console.log('the land of a flight on the main thread (Land.update): with no worker', z[5], 'ms; with the mesher', a[5], 'ms; with the mesher and the generators', b[5], 'ms');
  console.log('main thread generating over the flight: without the workers', a[0], 'ms; with them', b[0], 'ms, the workers made', b[1], 'columns', b);
  assert(b[1] > 300, 'the workers made the loading land'); assert(b[0] < a[0] * .5, 'the main thread generates much less');
  assert.deepEqual(errs, [], 'no errors');
  console.log('genw: ok');
} finally { await browser.close(); }

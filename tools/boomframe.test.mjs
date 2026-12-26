// A blast never freezes the game: node tools/boomframe.test.mjs
// Anton's v465 report (2026-12-02) showed Boom.update holding a frame for about 1.45 s three times, a blast of power 14 each. A blast is some 2 s of work
// on one thread (the ball, the picture for gravity, removing and throwing tens of thousands of blocks); since build 466 it runs as a job
// that each frame continues for BOOM.ms only (Boom.work). Since 2026-12-03 the largest charge is 50 cells across (BOOM.top, power 9), and
// charges that go off in one frame are still one job. Checks, for the largest charge and for power 8 on the home lawn of a town world:
// 1. no frame spends more than BUDGET ms (default 60: BOOM.ms of the job plus the blast's own first moment) in Boom.update;
// 2. the crater is carved within a few seconds of game time all the same (the job ends);
// 3. the blocks the blast removes are the very same as when the whole blast is done in one frame (BOOM.ms = Infinity), and as many are
//    thrown (where each lands may differ: water runs into the crater and columns load meanwhile, as they would in any later frame);
// 4. undo while a blast is still being carved finishes it first and then takes all of it back.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const BUDGET = +(process.env.BUDGET || (process.env.GITHUB_ACTIONS ? 90 : 60));   // (a runner of GitHub shares its cores with others)
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const ev = js => page.evaluate(js), until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  if (process.env.PROF) await ev('window.PROF = 1');
  await ev(`(() => {
    const W = G.Walk, w = W.w; G.Law.harm = () => false; G.Grass.on = 0; G.Grass.reset(w);   // (trails in the grass, 79_grass.js, are not the blast's: none are made, those there are forgotten)
   
    window.gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
    window.put = (x, y, z, n) => { W.setMode('boom'); G.Boom.setPow(n); G.Boom.last = 0; const k = G.Boom.list.length; G.Build.tap({ x, y: y - 1, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y - 1, z) }); W.setMode('walk'); return G.Boom.list.length - k; };
    // the time Boom.update takes in each frame
    const u = G.Boom.update; window.BT = 0; G.Boom.update = function (dt) { const t = performance.now(); try { return u.call(this, dt); } finally { BT = performance.now() - t; } };
    if (window.PROF) { window.PT = {}; const wrap = (o, k) => { const f = o[k]; o[k] = function () { const t = performance.now(); try { return f.apply(this, arguments); } finally { PT[k] = (PT[k] || 0) + performance.now() - t; } }; }; for (const k of ['work', 'after', 'burnTick', 'land', 'fx']) wrap(G.Boom, k); wrap(G.LodPool, 'fall'); wrap(G.Fall, 'solve'); wrap(G.Crash, 'collapse'); wrap(G.Crash, 'flush'); wrap(G.Crash, 'update'); wrap(G.Flood, 'near'); wrap(G.Grass, 'lift'); wrap(G.Ice, 'on'); wrap(w, 'modEdit'); wrap(w, 'modMark'); wrap(w, 'clear'); window.FL = []; const f0 = G.Crash.flush; G.Crash.flush = function (n) { const t = performance.now(), b = this.bat; const r = f0.call(this, n); if (b) FL.push([performance.now() - t, b.nx, b.ny, b.nz, n, this.sync]); return r; }; }
    // the record of a blast as it is pushed to the history: every block it removes and where every thrown one is to land
    const bp = G.Build.push; window.RH = null; G.Build.push = function (c) { if (c && c.e === '🧨' && c.rec) { const R = c.rec; let h = 0, n = 0, t = 0; for (let i = 0; i < R.length; i++) if (R.to(i)) t++; else { n++; h = (Math.imul(h, 31) + (R.x(i) * 7 + R.y(i) * 131 + R.z(i) * 3) * (R.was(i) + 1)) | 0; } RH = [h, n, t]; } return bp.apply(this, arguments); };
    window.frames = n => { let max = 0, at = -1; for (let i = 0; i < n; i++) { if (window.PT) for (const k in PT) PT[k] = 0; W.update(1 / 30); if (BT > max) { max = BT; at = i; } if (window.PT && BT > (window.PB || 0)) { window.PB = BT; window.PMAX = Object.assign({ BT, i }, PT); } } return [max, at]; };
    // every block in the box round the blast (and twice its reach), as one hash
    window.sum = (x, y, z, r) => { let h = 0; for (let Y = Math.max(1, y - r); Y <= y + r; Y++) for (let Z = z - r; Z <= z + r; Z++) for (let X = x - r; X <= x + r; X++) h = (Math.imul(h, 31) + w.get(X, Y, Z) * (X * 7 + Y * 131 + Z * 3) | 0) | 0; return h; };
    { const g = w.gen; window.GEN = [0, 0]; w.gen = function () { const t = performance.now(); try { return g.apply(this, arguments); } finally { GEN[0]++; GEN[1] += performance.now() - t; } }; }
    const p = W.p; if (!p.fly) W.act('fly'); Object.assign(p, { x: 300, y: 160, z: 8, vy: 0 }); return 1; })()`);
  for (let k = 0; k < 10; k++) { await ev('frames(20)'); await sleep(300); }
  const X = 8, Z = 8, y = await ev(`gy(${X}, ${Z})`);
  // a blast with the job spread over frames, then the same blast in one frame: the same world
  const one = async (n, ms) => {
    const R = await ev(`G.BOOM.R(${n})`), r = Math.min(2 * R, 120), at = await ev('G.Hist.at');
    await ev(`G.BOOM.ms = ${ms}; 1`);
    const h0 = await ev(`sum(${X}, ${y}, ${Z}, ${r})`);
    assert.equal(await ev(`put(${X}, ${y}, ${Z}, ${n})`), 1, 'a charge is set');
    let max = 0, frames = 0, done = -1;
    for (let s = 0; s < 40 && done < 0; s++) { const [m] = await ev('frames(15)'); if (process.env.TRACE) console.log(s, m.toFixed(0), JSON.stringify(await ev(`(() => { const B = G.Boom, d = B.list[0], w = G.Walk.w, g = GEN.slice(); GEN[0] = GEN[1] = 0; return { pre: d && d.pre && d.pre.length, ph: B.jobs.length ? B.ph : '', cols: w.cols.size, held: w.held.size, gpend: w.gpend.size, gen: g[0], genMs: Math.round(g[1]) }; })()`))); frames += 15; if (s > 18) max = Math.max(max, m); if (s > 20 && await ev('!(G.Boom.jobs || []).length && !G.Boom.list.length')) done = frames; await sleep(20); }
    const rh = await ev('RH'); await ev('G.Crash.settle(); 1'); const h1 = await ev(`sum(${X}, ${y}, ${Z}, ${r})`);
    while (await ev('G.Hist.at') > at) await ev('G.Build.undoLast(); 1');
    await ev('frames(30); G.Crash.settle(); 1'); const h2 = await ev(`sum(${X}, ${y}, ${Z}, ${r})`);
    return { max, done: done / 30 - 10, h0, h1, h2, rh };
  };
  const TOP = await ev('G.BOOM.top');
  for (const n of (process.env.ONLY ? [] : [TOP, 8])) {
    await ev('G.Boom.slow && (G.Boom.slow = [0, ""]); 1'); const a = await one(n, 10), slow = await ev('G.Boom.slow ? G.Boom.slow[0].toFixed(0) + " ms in " + G.Boom.slow[1] : ""'); if (process.env.PROF) console.log('slowest frame', JSON.stringify(await ev('window.PMAX')), 'slowest step', JSON.stringify(await ev('G.Boom.slow')), 'flushes', JSON.stringify(await ev('FL'))); const b = await one(n, 1e9);
    console.log(`power ${n}: in slices the slowest frame of Boom.update ${a.max.toFixed(0)} ms (the longest step of the job: ${slow}), carved ${a.done.toFixed(1)} s after the fuse; in one frame ${b.max.toFixed(0)} ms`);
    assert.ok(a.max <= BUDGET, `power ${n}: a frame of Boom.update took ${a.max.toFixed(0)} ms (budget ${BUDGET})`);
    pass(`power ${n}: no frame of the blast over ${BUDGET} ms (${a.max.toFixed(0)} ms; in one frame it was ${b.max.toFixed(0)} ms)`);
    assert.ok(a.done > 0 && a.done < 8, `power ${n}: the crater is carved within 8 s (${a.done})`);
    pass(`power ${n}: the crater is carved ${a.done.toFixed(1)} s after the fuse runs out`);
    assert.notEqual(a.h1, a.h0, 'the blast changed the world');
    assert.ok(a.rh && b.rh && a.rh[0] === b.rh[0] && a.rh[1] === b.rh[1], `power ${n}: the blast in slices removes the very same blocks as in one frame (${a.rh} vs ${b.rh})`);
    assert.ok(Math.abs(a.rh[2] - b.rh[2]) <= b.rh[2] * .02, `power ${n}: as many blocks thrown (${a.rh[2]} vs ${b.rh[2]})`);
    pass(`power ${n}: in slices or in one frame, the same ${a.rh[1]} blocks removed, ${a.rh[2]} thrown (in one frame ${b.rh[2]})`);
    assert.equal(a.h2, a.h0, `power ${n}: undo brings the world back`); assert.equal(b.h2, b.h0);
    pass(`power ${n}: undo takes it all back`);
  }
  // undo in the middle of carving: the blast is finished first, then taken back whole
  {
    await ev('G.BOOM.ms = 1; 1'); const at = await ev('G.Hist.at'), h0 = await ev(`sum(${X}, ${y}, ${Z}, 60)`);   // (a short slice: the job of the largest charge takes many frames on any machine)
    const pn = await ev(`put(${X}, ${y}, ${Z}, ${TOP})`); for (let s = 0; s < 150 && !(await ev("G.Boom.jobs.length")); s++) await ev("frames(3)");
    assert.ok(await ev('G.Boom.jobs.length'), 'caught the blast in the middle of its work: ' + await ev(`JSON.stringify({ put: ${pn}, list: G.Boom.list.length, at: G.Walk.w.get(${X}, ${y}, ${Z}), under: G.Walk.w.get(${X}, ${y} - 1, ${Z}), hist: G.Hist.at, flying: G.Crash.list.length, q: G.Boom.q.length })`));
    await ev('frames(3)'); await ev('G.Build.undoLast(); 1');   // the player presses undo while the crater is being carved
    assert.equal(await ev('G.Boom.jobs.length'), 0, 'undo finished the job first');
    assert.equal(await ev('G.Hist.at'), at, 'and took back the blast itself (not the step before it)');
    while (await ev('G.Hist.at') > at) await ev('G.Build.undoLast(); 1');
    await ev('frames(30); G.Crash.settle(); frames(5); G.Crash.settle(); 1'); while (await ev('G.Hist.at') > at) await ev('G.Build.undoLast(); 1');
    assert.equal(await ev(`sum(${X}, ${y}, ${Z}, 60)`), h0, 'the world is back as it was');
    pass('undo in the middle of carving finishes the blast first and takes all of it back');
  }
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }

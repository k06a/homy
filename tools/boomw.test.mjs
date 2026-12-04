// Blasts in the Rust core (BoomCore in src/game/79_boom.js, wasm/src/world.rs) against their JS twins: node tools/boomw.test.mjs
// 1. with G.Core.verify every kernel call is checked against the JS loop at the same moment (the ball of a charge, the picture for
//    gravity, where each thrown block lands): no difference allowed;
// 2. the same charges in a page without them: they run on the JS twins alone, with no errors and about the same amount moved.
// Charges: a 10 × 10 grid by the house going off in one frame (one shared picture), a strong one inside the house (furniture), a few
// on their own along the street; tyre tracks lie over the lawns around them (the flattened plants stand up when a chunk is first cut);
// then a grid with a tenth of the frame's budget: nothing lands while its charges work, and somebody builds in the staged box meanwhile.
import './chrome.mjs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
const run = async core => {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage(), errs = [];   // a fresh profile: the first run's saved world must not be loaded by the second
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const ev = js => page.evaluate(js), until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(6000);
  await ev(`(async () => { const W = G.Walk, w = W.w, p = W.p; window.requestAnimationFrame = () => 0; if (!p.fly) W.act('fly'); Object.assign(p, { x: 60, y: 140, z: -60, vy: 0, pitch: -.6 });
    const t = performance.now(); while (performance.now() - t < 90000) { w.update(p.x, p.y, p.z, 12, w.fx, w.fz); if (w._idle) break; await new Promise(r => setTimeout(r, 4)); } return 1 })()`);
  return ev(`(async () => { const W = G.Walk, w = W.w, p = W.p, B = G.Boom, BC = G.BoomCore; BC.use = ${core}; G.Core.verify = ${core}; G.Core.bad = 0; G.Core.why = {}; G.Core.ex = []; G.Crash.sync = true;   // gravity solved in the frame (a worker answers whenever it answers: the two pages would differ by that)
    G.Fix.on = 0;   // no repair crews: they put blocks back by their own clock, so how much a stage counts would depend on how many frames the page waited for its workers
    // what the charges moved is the sum over their own commands (Boom.cmd), not everything in the history: the drivers held up by the rubble
    // on the street ram their way through it (Town.ram, a command of the history per crash) for as long as a stage lasts, and how long
    // that is depends on the page (measured: the blasts of two pages differ by 4 cells of 102 600, the ramming by 600 to 5 400)
    // (nor the blast of a car the charges set on fire: it burns for half a minute and goes off in whichever stage that falls into on this
    // page, some 700 cells that made two pages differ by more than the half percent allowed; its command is not one of the charges')
    // (nor what the charges do to the vehicles and to whoever stands around: a wrecked car is thrown as some 700 blocks of its own in
    // the command of the charge, and a block never lands inside a body, so the traffic of the page decided up to an eighth of a stage
    // of three charges, 7 989 cells on one page and 9 036 on the other. At the bang there are no vehicles and nobody is in the way:
    // tools/boomhang.test.mjs does the same for the blast it repeats)
    { const bs = B.blastsG; B.blastsG = function* (D) { G.Town.cars.splice(0); yield* bs.call(this, D); }; G.Occ.body = () => null; }
    const own = [], bc = B.cmd, bg = B.blastG; let car = false; B.blastG = function* (d, I) { car = !!d.car; yield* bg.call(this, d, I); }; B.cmd = function (...a) { const c = bc.apply(this, a); if (!car) own.push(c); return c; }; const moved = () => own.reduce((s, c) => s + c.cells, 0);
    const n = { ball: 0, rest: 0, snap: 0, fling: 0 }; for (const k of Object.keys(n)) { const f = BC[k]; BC[k] = function (...a) { n[k]++; return f.apply(this, a); }; }
    const gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
    const step = () => { W.update(1 / 30); w.update(p.x, p.y, p.z, 8, w.fx, w.fz); };
    const st = [], cnt = () => { let n = 0; for (let x = -60; x <= 140; x++) for (let z = -100; z <= 60; z++) for (let y = 0; y < 160; y++) if (w.get(x, y, z)) n++; return n; };
    const settle = async () => { for (let i = 0; i < 30 * 14; i++) { step(); if (i % 4 === 0) await new Promise(r => setTimeout(r, 0)); } const g = performance.now(); while ((G.Crash.jobs.size || G.Crash.bat || B.q.length || G.Crash.list.length) && performance.now() - g < 60000) { step(); await new Promise(r => setTimeout(r, 2)); } st.push([moved(), cnt(), G.Hist.cells]); };
    // tyre tracks over the lawns around the charges (79_grass.js): their plants stand up again in a chunk the moment it is first cut
    // (Land.clear), so the copy in the core and the picture for gravity have to be taken of the land as the charges will find it
    const T = G.Grass.T(); for (let x = -40; x <= 120; x++) for (let z = -80; z <= 40; z += 2) G.Grass.mark(x, gy(x, z) - 1, z, T, 0);
    for (const r of G.Grass.pend.splice(0)) G.Grass.show(r, T); const tracks = [...G.Grass.cells.values()].filter(r => r.ap).length;
    for (let j = 0; j < 100; j++) { const x = 40 + (j % 10) * 6, z = -10 - Math.floor(j / 10) * 6; B.add(x, gy(x, z), z, 4, 3, true); }   // one frame, one picture
    await settle();
    B.add(8, gy(8, 8) + 1, 8, 8, 3, true); await settle();   // a strong one by the house and its furniture
    for (const [x, z, k] of [[-30, 20, 2], [-24, 20, 3], [110, -20, 5]]) B.add(x, gy(x, z), z, k, 3, true);   // a pair close together, one alone
    await settle();
    // SLOW FRAMES (a phone, a loaded runner): the work of the charges of one frame takes many frames. A tenth of the frame's budget and
    // 36 charges over the craters and the rubble of the first hundred:
    // - nothing they throw is laid while they still work (laid): what a blast does may not depend on the frame times. It did: rubble
    //   of the first charges came down in the balls of the last, which took it on a slow device only;
    // - the world is written by others meanwhile (here somebody builds: a block a frame near the charges still to go off, put), and
    //   the copy of the land in the core is told at the doors of the land: every call is still the same as its twin. The copy knew
    //   only of what the charges took: one ball of 104 differed on a runner of the merge queue, 90 of 100 at this budget
    let laid = 0, put = 0;
    if (${core}) { const ms = G.BOOM.ms, L = G.Crash.lay, wk = B.work, Q = [], id = w.get(43, gy(43, -13) - 1, -13); G.BOOM.ms = 1; G.Crash.lay = function () { if (B.jobs.length) laid++; return L.apply(this, arguments); };
      for (let j = 0; j < 36; j++) { const x = 43 + (j % 6) * 6, z = -13 - Math.floor(j / 6) * 6, y = gy(x, z); Q.push([x, y, z]); B.add(x, y, z, 4, 3, true); }
      let k = 0; B.work = function (b) { if (this.jobs.length) { const c = Q[35 - k * 7 % 36], x = c[0] + 1 + k % 3, y = c[1] + 1 + (k / 3 | 0) % 4, z = c[2] + 1; k++; if (!w.get(x, y, z)) { w.set(x, y, z, id); put++; } } return wk.call(this, b); };
      await settle(); G.BOOM.ms = ms; G.Crash.lay = L; B.work = wk; }
    return { laid, put, st, bad: G.Core.bad, why: G.Core.why, ex: G.Core.ex, n, tracks, hist: G.Hist.cells, errs: 0 } })()`).then(async r => { r.errs = errs; await ctx.close(); return r; });
};
try {
  const a = await run(true); console.log('kernels:', JSON.stringify(a));
  assert(a.n.ball >= 100 && a.n.fling >= 100 && a.n.snap >= 1, 'the kernels ran');
  assert(a.tracks > 300, 'tyre tracks lie where the charges go off: ' + a.tracks);
  assert.equal(a.laid, 0, 'nothing the charges threw was laid while they still worked');
  assert(a.put > 30, 'with slow frames somebody built in the box while its charges worked: ' + a.put + ' blocks');
  assert.equal(a.bad, 0, 'every kernel call gave what its JS twin gives: ' + JSON.stringify(a.why) + ' ' + JSON.stringify(a.ex));
  const b = await run(false); console.log('JS only:', JSON.stringify(b));
  assert.equal(b.n.ball + b.n.rest + b.n.snap + b.n.fling, 0, 'no kernels without them');
  // two page loads are not the same world to the block (traffic, people and the clock differ between them), so the identity is checked
  // call by call above; here the same blasts only have to do the same amount: their own commands, within half a percent
  for (let k = 0; k < 3; k++) assert(a.st[k][0] > 50000 && Math.abs(a.st[k][0] - b.st[k][0]) < a.st[k][0] * .005, 'the charges moved as many cells at stage ' + k + ': ' + a.st[k][0] + ' and ' + b.st[k][0]);
  assert.deepEqual([...a.errs, ...b.errs], [], 'no errors');
  console.log('boomw: ok');
} finally { await browser.close(); }

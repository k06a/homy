// A world entered far from home starts with frames, not with a freeze: node tools/arrive.test.mjs
// Anton, build 485, reported 2.2 s in the first Walk.update after an update in place: the game was resumed where the player had stood,
// far from home, and the first frame made the land under the body itself (and the columns for the look ahead), and with them the plans
// of the region for everybody who asked in that frame; then the furniture of the saved game was put, all of it in one frame, and
// every thing made the columns of the house it stands in (50 of them, 0.7 s). Now the body waits for its ground (Walk.arriving): the
// page's own plans of the place are made in a frame of their own, then the columns around the body, one a frame; the things are put a
// few a frame (Walk.things), and what a thing takes of a column is kept without the column (Land.occOf).
// 0. a new game: no call of Walk.update takes as long as a freeze (700 ms);
// A game saved far from home, standing on the ground and flying high, then the page is loaded again and the game resumed:
// 1. no call of Walk.update takes as long as a freeze, and none makes more than one column of the land (the nine around the body at most);
// 2. the wait ends by itself, and the player is where they were: on the ground they stood on (not fallen through it), or in the air;
// 3. a thing put where no land is loaded makes none; its cells are taken when the land comes, and free when it was taken away before.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 1, pets: 0 };
const SEED = 20261129, AT = [1301, 1416], LONG = 700;   // ms: a frame this long is a freeze (GUARD.freeze); the first Walk.update took 1800 here
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 400, height: 300, deviceScaleFactor: 1 });
  // every Walk.update from the first one of a visit: how long it took, and the columns of the land made inside it
  await page.evaluateOnNewDocument(() => { window.WU = { n: 0, long: 0, at: -1, gens: 0, most: 0, held: 0, wait: 0, here: -1, who: {} }; let inU = 0, L = null; const iv = setInterval(() => {
    if (!window.G || !G.Walk || G.Walk.__w) return; clearInterval(iv); const W = G.Walk, f = W.update; W.__w = 1;
    const land = () => { const q = W.w && Object.getPrototypeOf(W.w); if (!q || q === L || !q.gen) return; L = q; const g = q.gen; q.gen = function () { if (inU) { WU.gens++; const s = new Error().stack.split('\n').slice(2, 12).map(l => l.trim().split(' ')[1]).join(' < '); WU.who[s] = (WU.who[s] || 0) + 1; } return g.apply(this, arguments); }; };
    const near = () => { const w = W.w, p = W.p, cx = Math.floor(p.x) >> 4, cz = Math.floor(p.z) >> 4; let n = 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (w.cols.has((cx + dx + 32768) * 65536 + (cz + dz + 32768))) n++; return n; };
    W.update = function () { land(); const t = performance.now(), was = !!W.arr, pre = was ? near() : 0, g0 = WU.gens; if (was && !WU.t0) WU.t0 = t; inU = 1;
      try { return f.apply(this, arguments); } finally { inU = 0; const d = performance.now() - t; if (d > WU.long) { WU.long = d; WU.at = WU.n; } WU.n++; WU.most = Math.max(WU.most, WU.gens - g0); if (W.arr) WU.held++; else if (was) { WU.wait = Math.round(t - WU.t0); WU.here = pre; WU.cols = W.w.cols.size; } } }; }, 2); });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')), { timeout: 120000 });
  const ev = js => page.evaluate(js);
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${SEED}); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(4000);
  assert.ok(await ev('G.LodPool.ok && !!G.Walk.w.pid'), 'the game runs with workers');
  { const s = await ev('WU'); console.log('a new game', JSON.stringify(s));
    assert.ok(s.n > 3 && s.long < LONG, `a new game: no Walk.update as long as a freeze: the longest (call ${s.at} of ${s.n}) took ${Math.round(s.long)} ms (a freeze is ${LONG})`);
    pass(`a new game starts with frames (the longest Walk.update ${Math.round(s.long)} ms)`); }
  for (const fly of [false, true]) {
    const what = fly ? 'flying high' : 'standing on the ground';
    // put the player there, let the land come, save
    await ev(`(() => { const W = G.Walk, p = W.p, T = W.w.T; p.x = ${AT[0]} + .5; p.z = ${AT[1]} + .5; p.fly = true; p.y = ${fly ? 174 : 'Math.max(T.at(p.x, p.z), T.wl) + 30'}; p.vy = 0; return 1; })()`); await sleep(6000);
    if (!fly) { await ev('(() => { const W = G.Walk; W.p.fly = false; W.p.ground = false; W.syncButtons(); return 1; })()'); await until('G.Walk.p.ground && !G.Walk.p.fly', 'the player on the ground', 240); }
    await sleep(3000);
    const was = await ev('(() => { const p = G.Walk.p; G.Save.now(); return { x: p.x, y: p.y, z: p.z, fly: !!p.fly, ground: !!p.ground }; })()'); await sleep(2500);
    await page.reload({ timeout: 120000 }); await until('!!(window.G && G.UIStart && G.Lib.done && G.Lib.loaded >= G.Lib.total)', 'the page again'); await sleep(2000);
    await ev(`(() => { if (G.Walk.w) return 1; const b = [...document.querySelectorAll('button')].find(b => /resume|continue/i.test(b.textContent)); if (b) b.click(); return 1; })()`);
    await until('!!G.Walk.w && !!G.Walk.hud && WU.n > 0', 'the world again');
    await until('!G.Walk.arr', 'the body has its ground', 40); await sleep(5000);
    const r = await ev('(() => { const p = G.Walk.p; return { x: p.x, y: p.y, z: p.z, fly: !!p.fly, ground: !!p.ground, WU, cols: G.Walk.w.cols.size, frz: G.Log.lines.filter(l => l[1] === "freeze").map(l => l[2]) }; })()');
    console.log(what, 'saved', JSON.stringify(was), 'resumed', JSON.stringify(r));
    assert.ok(Math.hypot(r.x - was.x, r.z - was.z) < 2, what + ': resumed where the game was saved');
    assert.ok(r.WU.long < LONG, `${what}: no Walk.update as long as a freeze: the longest (call ${r.WU.at} of ${r.WU.n}) took ${Math.round(r.WU.long)} ms (a freeze is ${LONG})`);
    assert.ok(r.WU.most <= 1 && r.WU.gens <= 9, `${what}: Walk.update makes a column a call at most, the nine around the body at most (${r.WU.most} in a call, ${r.WU.gens} in all: ${JSON.stringify(r.WU.who)})`);
    if (fly) assert.ok(r.fly && Math.abs(r.y - was.y) < 3, 'still in the air at the same height');
    else assert.ok(!r.fly && r.ground && Math.abs(r.y - was.y) < 2, `on the ground they stood on (y ${was.y.toFixed(1)} → ${r.y.toFixed(1)}, ground ${r.ground})`);
    pass(`${what}: the resumed game starts with frames (the longest Walk.update ${Math.round(r.WU.long)} ms, the body waited ${r.WU.held} frames, ${r.WU.wait} ms, and made ${r.WU.gens} of its columns)`);
  }
  // 3. things where no land is loaded (the game stands far from home here; outside a frame a read makes the column, as a tool's does)
  const occ = JSON.parse(await ev(`(() => { const w = G.Walk.w, p = G.Walk.p, it = G.Lib.items.find(i => i.state === 2 && !i.meta.walk && !i.veh && i.model && i.model.cw <= 8), X = Math.round(p.x) + 3000, Z = Math.round(p.z) + 3000, Y = 200;
    const mk = x => G.dbg.makeInst(it, x, Y, Z, 0, null, 0, 0), cells = i => { const o = []; G.dbg.maskCells(i.it, i.r, (a, b, c) => o.push([i.x + a, i.y + b, i.z + c]), i.h); return o; };
    const n0 = w.cols.size, a = mk(X), b = mk(X + 64); G.Net.mute++; let ia, ib; try { ia = w.addInst(a); ib = w.addInst(b); w.removeInst(b); } finally { G.Net.mute--; }
    const made = w.cols.size - n0, kept = w.occs.size, ca = cells(a), cb = cells(b);
    const o = { it: it.id, cells: ca.length, made, kept, a: ca.filter(c => w.occAt(c[0], c[1], c[2]) === ia + 1).length, b: cb.filter(c => w.occAt(c[0], c[1], c[2]) !== 0).length, loaded: w.cols.size - n0 };
    G.Net.mute++; try { w.removeInst(a); } finally { G.Net.mute--; } o.gone = ca.filter(c => w.occAt(c[0], c[1], c[2]) !== 0).length; return JSON.stringify(o); })()`));
  console.log('things where no land is loaded', JSON.stringify(occ));
  assert.equal(occ.made, 0, 'putting a thing where no land is loaded, and taking one away, makes no column');
  assert.ok(occ.cells > 0 && occ.kept > 0 && occ.loaded > 0, 'its cells are kept without the column, and the test then loads it');
  assert.equal(occ.a, occ.cells, 'every cell of the thing is taken when its land comes');
  assert.equal(occ.b, 0, 'no cell of the thing that was taken away before its land came is taken');
  assert.equal(occ.gone, 0, 'the cells are free once the thing is taken away');
  pass(`a thing of ${occ.cells} cells put where no land is loaded makes no column; its cells are taken when the land comes`);
  const ge = await ev('[...G.Guard.errs.values()].map(e => e.sys + ": " + e.msg)'); assert.deepEqual(ge, [], 'no error');
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }

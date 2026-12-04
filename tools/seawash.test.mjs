// Where water may show (23_sea.js, Sea.cover / VS_SEAC): node tools/seawash.test.mjs
// A world by the sea (seed 42) with the pier from the back gate, rocks and a beach; the swell is made 2.5 times taller (a storm).
// Over 40 moments of the storm the columns of the wave sheet are read back from the GPU (Sea.peek) and checked against the voxels:
// 1. no column of water rises through a solid voxel (a pier deck, its posts, a rock, the sand of the beach): a column stands only where
//    the cells over the still water are open, or over the top of a solid;
// 2. the waves run up the fronts and spill over the tops: on the pier deck and up the beach there is white water, and a cell of the deck
//    is wet at some moments and dry at others (the water drains back between the crests);
// 3. under the pier deck the water stays below the planks;
// 3b. the spilt water is one level: a post or a rock on a flooded top sticks out of it, it never carries a pillar of water of its own;
// 4. calm sea: no water on the deck at any moment;
// 5. the JS mirror (Sea.lift, Sea.spill, that floating things and swimmers use) agrees with the drawn columns of the nearest ring.
// Env: SHOTS=dir for pictures, PAGE.
import './chrome.mjs';   // Chrome as shipped in cloud containers
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms)), SHOTS = process.env.SHOTS; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
let fail = 0, took = ''; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) fail++; };
try {
  const page = await (await browser.createBrowserContext()).newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 640, height: 480, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')), { timeout: 0 }); const T0 = Date.now();
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, { site: ['sea'], biome: 'meadow' }); G.UIStart.setSeed(42); G.Game.play(); 1`);
  await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(6000);
  await until('!G.Walk.w.T.wS || G.Sea.cur >= 16384', 'the depth field of the sea');
  const pier = await page.evaluate(async () => {
    const S = G.Sea; window.AMP = 2.5;   // a storm: the swell 2.5 times taller
    if (!S._c0) { S._c0 = S.clock; S.clock = function (t) { S._c0.call(this, t); const k = window.AMP; this.wv.forEach((w, i) => { w.a *= k; this.K[i * 4 + 3] = w.a; }); this.sum *= k; }; }
    const W = G.Walk, w = W.w, p = W.p, wk = w.T.walk; if (!wk) return null;
    Object.assign(p, { fly: true, x: wk.x + .5, y: 72, z: wk.z1 - 20, vy: 0, yaw: 0, pitch: -.6 });
    const t = performance.now(); w.fogR = G.Quality.view(); do { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } while (!w._idle && performance.now() - t < 300000);   // yields: the workers' columns
    window.LOADED = [w._idle, Math.round((performance.now() - t) / 100) / 10]; return wk;
  });
  ok(!!pier, 'a pier from the back gate: ' + JSON.stringify(pier));
  if (!pier) throw new Error('no pier');
  // What the checks below read must be there first: the columns under the pier and along the beach beside it, exact and meshed, and
  // the mask of solids read from every one of them. On a busy runner the land comes slowly (its columns are made in workers that share
  // the cores with other tests), and a storm over land that is not there yet spills nowhere: every check of the deck and the beach then
  // read 0 without a word about why (red on main for hours, 2026-12-03). The land is waited for, and its state is a check of its own.
  // (A column at rest is kept packed, c.z in place of c.ch: it is as exact as a spread one. The check took it for land that had not
  // come once the test stood two minutes by the pier before it looked.)
  const ready = () => page.evaluate(() => {
    const S = G.Sea, K = S.Mk, w = G.Walk.w, wk = w.T.walk, ml = K.gl, o = { cols: 0, meshed: 0, masked: 0, planks: 0, known: 0, ml, todo: K.todo | 0, read: K.n };
    for (let cz = (wk.z0 - 16) >> 4; cz <= (wk.z1 + 16) >> 4; cz++) for (let cx = (wk.x - 40) >> 4; cx <= (wk.x + 40) >> 4; cx++) {
      const c = w.cols.get(G.ckey(cx, cz)); o.cols++; if (!c || !c.mesh || !(c.ch || c.z)) continue; o.meshed++; if (K.col[(cz & 15) * 16 + (cx & 15)] === c) o.masked++; }
    if (ml > 0) for (let z = wk.z0 + 20; z <= wk.z1 - 9; z++) for (let x = wk.x - 3; x <= wk.x + 3; x++) {
      const c = w.cols.get(G.ckey(x >> 4, z >> 4)), id = c && c.mesh && (c.ch || c.z) ? w.get(x, ml + 3, z) : 0; if (!id || w.transp[id] === 2 || w.plant[id]) continue;
      o.planks++; const m = S.cover(x + .5, z + .5); if (m && m[0] !== 255) o.known++; }
    return o;
  });
  let land = null; for (let i = 0; i < 600; i++) { land = await ready(); if (land.ml > 0 && land.meshed === land.cols && land.masked === land.cols && !land.todo && land.planks >= 100 && land.known === land.planks) break; await sleep(500); }
  const loaded = await page.evaluate(() => window.LOADED); took = `, the land round the pier was there ${((Date.now() - T0) / 1000).toFixed(0)} s after the page`;
  console.log(`land: ${loaded[0] ? 'at rest' : 'NOT at rest'} after ${loaded[1]} s; round the pier ${JSON.stringify(land)}`);
  ok(land.meshed === land.cols && land.planks >= 100, `the pier and the beach beside it are loaded: ${land.meshed} of ${land.cols} columns exact and meshed, ${land.planks} planks of the deck 3 cells over the still water (level ${land.ml})`);
  ok(land.masked === land.cols && land.known === land.planks, `the mask of solids has read them: ${land.masked} of ${land.cols} columns, ${land.known} of ${land.planks} planks known as solids`);
  await until('G.Sea.Mk.on && G.Sea.Mk.gl > 0 && !G.Sea.Mk.todo && !G.Sea.Mk.ch', 'the mask of solids'); await sleep(2000);
  console.log('mask: ' + await page.evaluate(() => { const K = G.Sea.Mk, t = performance.now(); K.dtT = -9; K.ch = true; G.Sea.mask(G.Walk.w, G.Walk.p.x, G.Walk.p.z, 0); return `${K.n} blocks read, the way to open water in ${(performance.now() - t).toFixed(1)} ms`; }));
  // the moments of the storm: the sea sheet computed at each, its columns read back and checked against the voxels
  const run = async (amp, n) => page.evaluate((amp, n) => {
    window.AMP = amp; const S = G.Sea, W = G.Walk, w = W.w, p = W.p, R = G.Render, wk = w.T.walk, ml = S.Mk.gl, t0 = R.time;
    // a solid voxel of a column that is loaded (the sheet knows nothing of the columns that are not there yet, nor does the player see them)
    const solid = (x, y, z) => { const c = w.cols.get(G.ckey(x >> 4, z >> 4)); if (!c || !c.mesh || !c.ch) return false; const id = w.get(x, y, z); return id && w.transp[id] !== 2 && !w.plant[id]; };
    const deck = (x, z) => Math.abs(x - wk.x) <= 3 && z >= wk.z0 + 20 && z <= wk.z1 - 9 && solid(x, ml + 3, z);   // the plank deck over the water (LG - 1)
    const dk = new Map(), o = { cols: 0, through: 0, ex: [], deckWet: 0, deckDry: 0, deckCells: 0, drains: 0, beachWet: 0, beachDry: 0, underHigh: 0, pillars: 0, pex: [], mirror: 0, mirrorBad: 0, mex: [] };
    for (let i = 0; i < n; i++) {
      R.time = t0 + i * .37; S.tick(w, p.x, p.z, 0); let dw = 0, bw = 0;
      const sp = new Map();   // the spilt columns of the nearest ring: x,z → [foot, top]
      for (let r = 0; r < 3; r++) for (const [x0, z0, s, wl, foot, top] of S.peek(r)) {
        if (r === 0 && foot > 0) sp.set(x0 + ',' + z0, [foot, top]);
        o.cols++; let hit = 0;
        for (let z = z0; z < z0 + s; z++) for (let x = x0; x < x0 + s; x++) for (let y = wl + foot; y < wl + top; y++) if (solid(x, y, z)) hit++;
        if (hit) { o.through++; if (o.ex.length < 4) { const c = w.cols.get(G.ckey(x0 >> 4, z0 >> 4)), K = S.Mk, sl = ((z0 >> 4) & 15) * 16 + ((x0 >> 4) & 15);
          o.ex.push([i, x0, z0, s, wl, foot, top, (S.cover(x0 + .5, z0 + .5) || []).join('/'), K.col[sl] === c ? 'same' : 'other', K.sv[sl], c.sv]); } }
        if (s === 1 && foot > 0 && deck(x0, z0)) { dw++; const k = x0 + ',' + z0; dk.set(k, (dk.get(k) || 0) + 1); }
        if (s === 1 && foot >= 0 && solid(x0, wl - 1, z0) && !solid(x0, wl, z0) && w.get(x0, wl - 1, z0) === w.B.sand) bw++;
        if (s === 1 && !foot && deck(x0, z0) && wl + top > ml + 3) o.underHigh++;
        if (s === 1 && Math.abs(x0 - p.x) < 24 && Math.abs(z0 - p.z) < 24) {   // the JS mirror
          o.mirror++; const sp = S.spill(x0 + .5, z0 + .5), js = sp ? sp[1] : S.lift(x0 + .5, z0 + .5), jf = sp ? sp[0] : 0;
          if (Math.abs(js - top) > 1 || jf !== foot) { o.mirrorBad++; if (o.mex.length < 4) o.mex.push([x0, z0, foot, top, jf, js]); }
        }
      }
      // one level of spilt water: over a higher solid (a post, a rock on the deck) it never stands higher than over the lower top beside it,
      // unless a roof over that lower top holds the water down (a rail bar over the deck)
      for (const [k, [f, t]] of sp) { const [x, z] = k.split(',').map(Number);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const b = sp.get((x + dx) + ',' + (z + dz)); if (!b || b[0] >= f || t <= b[1] + 1) continue;
          const m = S.cover(x + dx + .5, z + dz + .5); if (m && m[2] !== 255 && m[1] + m[2] <= b[1]) continue;
          o.pillars++; if (o.pex.length < 4) o.pex.push([i, x, z, f, t, b[0], b[1]]); } }
      if (dw) o.deckWet++; else o.deckDry++; if (bw) o.beachWet++; else o.beachDry++;
    }
    for (const v of dk.values()) { o.deckCells++; if (v < n) o.drains++; }   // a cell of the deck that was wet at some moments and dry at others
    R.time = t0; return o;
  }, amp, n);
  const st = await run(2.5, 40);
  console.log('storm: ' + JSON.stringify(st));
  ok(st.cols > 5000 && st.through === 0, `no column of water rises through a solid voxel (${st.through} of ${st.cols} columns)`);
  ok(st.deckWet >= 3 && st.deckCells >= 10 && st.drains * 2 >= st.deckCells, `waves spill over the pier deck and drain off it (wet at ${st.deckWet} of 40 moments, ${st.deckCells} cells of the deck got wet, ${st.drains} of them dried again in between)`);
  ok(st.beachWet >= 3, `waves run up the beach (swash on the sand at ${st.beachWet} of 40 moments)`);
  ok(st.underHigh === 0, `under the deck the water stays below the planks (${st.underHigh} columns over them)`);
  ok(st.pillars === 0, `the spilt water is one level: no pillar of water on a post or a rock over the water beside it (${st.pillars})`);
  ok(st.mirror > 500 && st.mirrorBad * 50 < st.mirror, `the JS mirror agrees with the drawn columns (${st.mirrorBad} of ${st.mirror} differ by more than a cell)`);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'seawash-storm.png') });
  const calm = await run(.15, 20);
  console.log('calm: ' + JSON.stringify(calm));
  ok(calm.through === 0 && calm.deckWet === 0, `a calm sea leaves the deck dry (wet at ${calm.deckWet} of 20 moments)`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
} catch (e) { console.log('✗ ' + (e.stack || e)); fail++; }
await browser.close();
console.log(fail ? fail + ' failed' : 'seawash: all good' + took); process.exit(fail ? 1 : 0);

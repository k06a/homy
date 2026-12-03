// The ships of far ports never stop a frame: node tools/shipplan.test.mjs
// Anton, build 484, reported a frame of half a second inside Ships.update. Once a second the page looked for the sea ports of 7 × 7
// settlement cells around the player and tried their lanes over the landscape: every read of the ground there (Terr.at) made the roads
// and the town plans of a region the page holds no land of, up to 0.45 s for one read. What sails from a cell is a pure function of the
// seed with plain data for an answer, so a worker works it out now (Ships.spec there, LodPool.port) and the page takes the answer.
// On a walk over port cells far from home (the game keeps running):
// 1. no call of Ships.update takes long, and the page itself finds no port and tries no lane meanwhile;
// 2. the answers come, and they are what the page itself works out for the same cell (one function of the seed on both threads);
// 3. the voyages are built from them: every berth knows its port, and a tap on a home ship names its port (the port of a home
//    voyage was lost in a comment: the tap threw, and nobody could board a cruise round the bay);
// 4. without workers the page works the same answers out itself, a cell a scan.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 1, pets: 0 };
const SEED = 20261129, CELLS = [[-4, -4], [5, 2]];   // settlement cells with ports and lanes within three cells of them, far from home
const LONG = 60;   // ms: the longest call of Ships.update allowed (it took 420 to 730 ms on these cells)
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
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')), { timeout: 120000 });
  const ev = js => page.evaluate(js);
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${SEED}); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(5000);
  assert.ok(await ev('G.LodPool.ok && !!G.Walk.w.pid'), 'the game runs with workers');
  await ev(`(() => { const S = G.Ships, Po = G.Port, T = G.Walk.w.T, N = window.N = { find: 0, clear: 0, swing: 0, roads: 0, long: 0, calls: 0 };
    const count = (o, k, n) => { const f = o[k]; o[k] = function () { if (window.inUp) N[n]++; return f.apply(this, arguments); }; };
    count(Po, 'find', 'find'); count(Po, 'clear', 'clear'); count(Po, 'swing', 'swing'); count(G.Roads, 'near', 'roads');
    // every call of Ships.update, the game's own too: the longest, and what the page worked out inside it
    const up = S.update; S.update = function () { const t = performance.now(); window.inUp = 1; try { return up.apply(this, arguments); } finally { window.inUp = 0; const d = performance.now() - t; N.calls++; if (d > N.long) N.long = d; } };
    // a scan around the middle of a settlement cell, as if the player stood there
    window.scanAt = (gx, gz) => { S.scanT = 0; S.update(1 / 30, { x: gx * 1600 + 800, y: 70, z: gz * 1600 + 800 }); return S.list.length; };
    window.ids = () => S.list.map(v => v.id).sort();
    return 1; })()`);
  // 1 + 2. the walk: a scan at each cell again and again until every cell around it has its answer
  await ev(`window.around = (gx, gz) => { const S = G.Ships; if (!S.cells) return false; for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (!S.cells.has(G.Port.key(gx + dx, gz + dz))) return false; return true; }; 1`);
  for (const [gx, gz] of CELLS) {
    for (let i = 0; i < 400; i++) { await ev(`scanAt(${gx}, ${gz})`); if (await ev(`around(${gx}, ${gz})`)) break; await sleep(300); }
    const n = await ev('JSON.stringify(N)'); console.log(`around cell ${gx},${gz}:`, n);
    const N = JSON.parse(n);
    assert.ok(N.long < LONG, `no call of Ships.update takes long around cell ${gx},${gz}: the longest of ${N.calls} took ${Math.round(N.long)} ms (allowed ${LONG})`);
    assert.equal(N.find + N.clear + N.swing, 0, `the page finds no port and tries no lane in Ships.update (found ${N.find}, lanes ${N.clear}, basins ${N.swing})`);
    assert.ok(await ev(`around(${gx}, ${gz})`), `the answers for the 49 cells around ${gx},${gz} came`);
  }
  pass('on the walk no call of Ships.update takes long, and the page works out no port in it');
  // the answers of the worker against the page's own (outside Ships.update: this is the dear call): every cell with a port, and some without
  const known = JSON.parse(await ev('JSON.stringify([...G.Ships.cells.values()])')), ports = known.filter(c => c.P), some = ports.concat(known.filter(c => !c.P).slice(0, 6));
  let lines = 0, homes = 0;
  for (const c of some) {
    const mine = await ev(`JSON.stringify(G.Ships.spec(G.Walk.w.T, ${c.gx}, ${c.gz}))`);
    assert.equal(JSON.stringify(c), mine, `the worker's answer for cell ${c.gx},${c.gz} is the page's own`);
    for (const v of c.vs) v.kind === 'line' ? lines++ : homes++;
    if (c.P) console.log(`cell ${c.gx},${c.gz}: port ${c.P.name}, voyages ${c.vs.map(v => v.id + ' ' + v.ship.id).join(', ') || 'none'}`);
  }
  assert.ok(ports.length > 0 && homes > 0, `ports with home voyages are among the ${known.length} cells (${ports.length} ports, ${homes} home voyages)`);
  pass(`a worker's answer is the page's own (${some.length} cells: ${ports.length} ports, ${lines} ends of lines, ${homes} home voyages)`);
  // 3. the voyages around a cell with a port: built, every berth with its port; the tap names it
  const { gx: px, gz: pz } = ports.find(c => c.vs.some(v => v.kind === 'home'));
  await until(`(scanAt(${px}, ${pz}), G.Ships.ask.size === 0)`, 'every cell around the port answered', 400);
  const V = await ev(`(() => { scanAt(${px}, ${pz}); const S = G.Ships, bad = [], said = []; const t0 = window.toast;
    for (const v of S.list) { if (!v.ends.every(b => b.P && b.P.name && isFinite(b.x + b.z + b.sx + b.sz + b.yaw))) bad.push(v.id + ': a berth without its port'); if (!(v.T > 0) || !v.legs.every(l => l.T >= 0)) bad.push(v.id + ': legs');
      try { S.tap({ G: v, veh: { pax: 1 } }); } catch (e) { bad.push(v.id + ': tap threw ' + e.message); } }
    return { n: S.list.length, kinds: S.list.map(v => v.kind), bad, known: S.cells.size }; })()`);
  console.log('voyages', JSON.stringify(V));
  assert.ok(V.n > 0 && V.kinds.includes('home'), 'voyages sail around the port, a home voyage among them');
  assert.deepEqual(V.bad, [], 'every voyage is whole');
  pass(`${V.n} voyages built from the answers, every berth knows its port (${V.known} cells known)`);
  // 4. without workers: the same voyages, worked out by the page a cell a scan
  const withW = await ev('ids()');
  const noW = await ev(`(() => { const S = G.Ships, p = G.LodPool.port; G.LodPool.port = () => 0; S.cells = new Map(); S.vg = new Map(); let n = 0;
    try { for (let i = 0; i < 60; i++) { scanAt(${px}, ${pz}); n++; let all = true; for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (!S.cells.has(G.Port.key(${px} + dx, ${pz} + dz))) all = false; if (all) break; } scanAt(${px}, ${pz}); return { n, ids: ids() }; } finally { G.LodPool.port = p; } })()`);
  console.log('without workers', JSON.stringify(noW));
  assert.ok(noW.n >= 49, 'a cell a scan at most on the page: ' + noW.n + ' scans for 49 cells');
  assert.deepEqual(noW.ids, withW, 'the same voyages without workers');
  pass('without workers the page works out the same voyages, a cell a scan');
  const ge = await ev('[...G.Guard.errs.values()].map(e => e.sys + ": " + e.msg)'); assert.deepEqual(ge.filter(e => /Ships|worker/.test(e)), [], 'no error of the ships or the workers');
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }

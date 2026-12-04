// The depth field of the sea never reads the ground inside a frame: node tools/seafill.test.mjs
// Sea.fill sampled the terrain texel by texel in Sea.tick, under a budget of 1 ms looked at every 64 texels. On land the page holds
// nothing of (a new game, a jump, the way out of the menu on a new land) the first read of the ground plans a whole region, roads and
// towns with it: one Sea.tick of half a second was measured on a phone. It is the defect of the far ports and the lifts
// (tools/facts.test.mjs), so the field goes the same way: blocks of 32 × 32 texels are facts of the seed ('sea', 'sea4'; Facts,
// 32_land.js) a worker works out, and the page copies what came. In a new game by the sea:
// 1. from the first frame of the game on Sea.tick reads no ground (Terr.at);
// 2. the fields fill (the fine one, then the coarse one) and there is sea in them;
// 3. every texel is what the page itself works out for the place;
// 4. a sea block is due by its distance, before the land that is asked last, never after it (the water under the eye is seen);
// 5. after a jump of 30 km the same holds: no ground read in Sea.tick, the field of the new place fills;
// 6. without workers the page works out a block a tick, and the field fills all the same;
// 7. a fact its asker copied is not kept (the field is the copy).
import './chrome.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');   // (the length of a tick is printed, not judged: on a loaded runner a tick that reads nothing took 182 ms, its first upload and shader; the reads are the measure)
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 400, height: 300, deviceScaleFactor: 1 });
  // every Sea.tick from the first one: how long it took and how many reads of the ground were made inside it; every fact job: how soon it is due
  await page.evaluateOnNewDocument(() => { window.WQ = { land: 0, sea: 1e9, seas: 0 }; const pm = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (m) { if (m && (m.t === 'gen' || m.t === 'lod')) { if (m.p > WQ.land) WQ.land = m.p; } else if (m && m.t === 'fact' && (m.k === 'sea' || m.k === 'sea4')) { WQ.seas++; if (m.p < WQ.sea) WQ.sea = m.p; } return pm.apply(this, arguments); }; });
  await page.evaluateOnNewDocument(() => { window.ST = { n: 0, long: 0, ats: 0 }; let inS = 0, TP = null; const iv = setInterval(() => {
    if (!window.G || !G.Sea || !G.Walk || G.Sea.__w) return; clearInterval(iv); const S = G.Sea, f = S.tick; S.__w = 1;
    const terr = w => { const q = w && w.T && Object.getPrototypeOf(w.T); if (!q || q === TP || !q.at) return; TP = q; const g = q.at; q.at = function () { if (inS) ST.ats++; return g.apply(this, arguments); }; };
    // (only the ticks of the game's land: on the start screen the sea of the preview lot ticks too, and that land has no workers by design,
    // so the page works its few blocks out itself there, a block a tick. A slow start let some of those ticks into the count: 4096 reads)
    S.tick = function (w) { const game = w === G.Walk.w; terr(w); inS = game ? 1 : 0; const t = performance.now(); try { return f.apply(this, arguments); } finally { inS = 0; if (game) { const d = performance.now() - t; if (d > ST.long) ST.long = d; ST.n++; } } }; }, 2); });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')), { timeout: 120000 });
  const ev = js => page.evaluate(js);
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, { site: ['sea'], biome: 'meadow' }); G.UIStart.setSeed(42); G.Game.play(); 1`);
  await until('!!G.Walk.w && !!G.Walk.hud && ST.n > 20', 'the world');
  assert.ok(await ev('G.LodPool.ok && !!G.Walk.w.pid && !!G.Walk.w.T.wS'), 'the game runs with workers in a world with a sea');
  { const e = await ev('({ n: ST.n, ats: ST.ats, long: ST.long })'); assert.equal(e.ats, 0, `the first ${e.n} ticks of the sea read no ground (${e.ats} reads, the longest tick ${Math.round(e.long)} ms)`); }
  const FULL = 'G.Sea.w === G.Walk.w && G.Sea.cur >= 65536 && G.Sea.F2.cur >= 65536';
  // (a software card draws three rings of waves, so the coarse field of the outer rings is never asked for there: the test asks for it)
  await ev(`setInterval(() => { const S = G.Sea; if (S.w && S.w === G.Walk.w && S.cur >= 65536) S.fill(S.F2, S.cx, S.cz); }, 50); 1`);
  await until(FULL, 'the depth fields of the sea', 480);
  // 1, 2
  const s0 = await ev('({ n: ST.n, long: ST.long, ats: ST.ats, nsea: G.Sea.n, nsea2: G.Sea.F2.n })'); console.log('the start', JSON.stringify(s0));
  assert.equal(s0.ats, 0, `Sea.tick reads no ground (${s0.ats} reads in ${s0.n} ticks)`);
  pass(`a new game: ${s0.n} ticks of the sea without a read of the ground, the longest ${s0.long.toFixed(1)} ms`);
  assert.ok(s0.nsea > 500 && s0.nsea2 > 500, 'there is sea in both fields');
  pass(`both fields are whole: ${s0.nsea} texels of sea in the fine one, ${s0.nsea2} in the coarse one`);
  // 3
  const CMP = `(() => { const S = G.Sea, T = G.Walk.w.T, o = { n: 0, bad: 0, first: '' };
    for (const F of [S, S.F2]) for (let q = 0; q < 65536; q += 37) { const i = F.wx[q], k = F.wz[q]; if (i > 1e8) continue; const tq = T.q; T.q = 0; const h = T.at((i + .5) * F.tx, (k + .5) * F.tx), v = T.sea && !T.pool && !(T.b === 1 && !T.pool) ? Math.max(0, Math.min(255, Math.round((T.wl - h) * 4))) : 0; T.q = tq;
      o.n++; if (F.data[q * 4] !== v || (v && F.data[q * 4 + 1] !== Math.max(0, Math.min(255, T.wl)))) { o.bad++; if (!o.first) o.first = F.kind + ' ' + i + ',' + k + ': ' + F.data[q * 4] + ' for ' + v; } }
    return o; })()`;
  const c0 = await ev(CMP); console.log('texels', JSON.stringify(c0));
  assert.ok(c0.n > 3000 && c0.bad === 0, `every texel is the page's own answer (${c0.bad} of ${c0.n} differ; ${c0.first})`);
  pass(`${c0.n} texels looked at, each is what the page works out for its place`);
  // 4
  const q0 = await ev('WQ'); console.log('due', JSON.stringify(q0));
  assert.ok(q0.seas >= 100 && q0.sea < 1 && q0.sea < q0.land, `the nearest block of the sea is due in ${q0.sea} s, the last of the land in ${q0.land} s`);
  pass(`${q0.seas} blocks asked of the workers, the nearest due in ${q0.sea} s (the land up to ${q0.land.toFixed(1)} s)`);
  // 5
  await ev(`(() => { const p = G.Walk.p; p.fly = true; p.x += 150000; p.y += 60; p.vy = 0; G.Walk.syncButtons(); ST.n = 0; ST.long = 0; ST.ats = 0; })()`);
  await until('ST.n > 20 && ' + FULL, 'the fields after the jump', 480);
  const s1 = await ev('({ n: ST.n, long: ST.long, ats: ST.ats })'), c1 = await ev(CMP); console.log('after the jump', JSON.stringify(s1), JSON.stringify(c1));
  assert.equal(s1.ats, 0, `after a jump Sea.tick reads no ground (${s1.ats} reads)`);
  assert.equal(c1.bad, 0, `after the jump every texel is the page's own answer (${c1.first})`);
  pass(`a jump of 30 km: ${s1.n} ticks without a read of the ground, the longest ${s1.long.toFixed(1)} ms, the field of the new place whole`);
  // 6
  const nw = await ev(`(() => { const S = G.Sea, F = G.Facts, w = G.Walk.w, f = G.LodPool.fact, u = G.LodPool.use; G.LodPool.fact = () => 0; G.LodPool.use = () => null; let n = 0, most = 0;
    try { S.w = null; S.bind(w); S.cur = 0; F.got = new Map(); F.ask = new Map(); F.n = {};
      for (; n < 200 && S.cur < 65536; n++) { const a = ST.ats; S.tick(w, S.cx, S.cz, 1); most = Math.max(most, ST.ats - a); } return { n, most, cur: S.cur, nsea: S.n }; } finally { G.LodPool.fact = f; G.LodPool.use = u; } })()`);
  console.log('without workers', JSON.stringify(nw));
  assert.ok(nw.cur >= 65536 && nw.n >= 60 && nw.most <= 1024, `without workers the field fills a block a tick (${nw.n} ticks, at most ${nw.most} reads in one)`);
  pass(`without workers: the field whole after ${nw.n} ticks, a block (${nw.most} reads) in a tick at most`);
  // 7
  await until(FULL, 'the fields again', 240);
  const kept = await ev(`[...G.Facts.got.keys()].filter(k => k.startsWith('sea')).length`);
  assert.equal(kept, 0, 'no block of the sea stays among the facts once the field has it');
  pass('the field is the only copy of a block');
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n${ok} checks passed`);
} finally { await browser.close(); }

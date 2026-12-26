// The wild herds do not freeze the first frames of a game resumed far from home: node tools/herdstart.test.mjs   (headless Chrome)
// Seen in the freeze lines of the game's own log (Guard), two runs of about ten of a game resumed in a city: "Walk.update > Herd.update
// 749 ms" and 853 ms. The first Herd.update of a visit worked out every cell of herds round the player at once (Herd.scan), and the
// grounds of a herd are asked of the generator far beyond the land the page holds: measured, 2 cells of 20 cost 200 ms each, all of
// it in the first Terr.at near a far road, which makes the roads and the villages of that region on the page. So the herd of a cell is
// a fact of the seed now (Facts, 32_land.js): a worker works it out, and the page waits for the answer.
// Here: a new game, the player flies to the middle of the nearest city and lands, the game is saved, the page loaded again and
// the game resumed (as tools/townstart.test.mjs does). Every Herd.update of the visit is timed, and what it made:
//  1. no call of Herd.update costs more than LONG ms of the reference machine (tools/cost.mjs: by the gauge taken in the page right
//     after the call; the least of two visits, so a pause of the machine is not counted);
//  2. the page works out no cell of herds itself (the workers do);
//  3. the cells round the player are all known within WHOLE seconds (the herds are late, not gone; the headless page draws about a
//     frame a second and asks three cells at a time, so the bound is wide: a real device has them in a few seconds).
// env SEED, LONG, WHOLE, HTML (another bundle: its numbers).
import './chrome.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
import { COST_REF, PAGE_GAUGE } from './cost.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261129), LONG = +(process.env.LONG || 20), WHOLE = +(process.env.WHOLE || (process.env.GITHUB_ACTIONS ? 450 : 150));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 400, height: 300, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(PAGE_GAUGE);
  await page.evaluateOnNewDocument(() => { window.HS = { n: 0, calls: [], makes: 0, t0: 0, whole: 0 }; const iv = setInterval(() => {
    if (!window.G || !G.Herd || !G.Walk || G.Herd.__w) return; clearInterval(iv); const H = G.Herd; H.__w = 1; let made = 0, mt = 0;
    const mk = H.make; H.make = function () { const t = performance.now(); try { return mk.apply(this, arguments); } finally { made++; HS.makes++; mt += performance.now() - t; } };
    const u = H.update; H.update = function () { const t = performance.now(); made = 0; mt = 0; if (!HS.t0) HS.t0 = t;
      try { return u.apply(this, arguments); } finally { const d = performance.now() - t; HS.calls.push([d, made, HS.n++, d > 4 ? d / gaugeMs(12) : 0, Math.round(mt)]); if (!HS.whole && H.whole && H.whole()) HS.whole = Math.round(t - HS.t0) + 1; } }; }, 2); });
  await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')), { timeout: 120000 });
  const ev = js => page.evaluate(js);
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, P, { site: ['town'] }); G.UIStart.setSeed(seed); G.Game.play(); }, TOWN, SEED);
  await until('!!G.Walk.w && !!G.Walk.hud && G.Town.ready()', 'the world'); await sleep(4000);
  const town = await ev(`(() => { const W = G.Walk, w = W.w, p = W.p, S = []; G.Settle.over(w.T, p.x - 9000, p.z - 9000, p.x + 9000, p.z + 9000, S);
    const s = S.filter(s => s.kind > 0).sort((a, b) => b.kind - a.kind || Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!s) return null;
    p.x = s.x + .5; p.z = s.z + 20.5; p.fly = true; p.y = Math.max(w.T.at(p.x, p.z), w.T.wl) + 40; p.vy = 0; return { name: s.name, kind: s.kind, far: Math.round(Math.hypot(s.x, s.z)) }; })()`);
  assert.ok(town, 'a planned town within 9000 cells of the home'); console.log('the town', JSON.stringify(town));
  await sleep(8000); await ev('(() => { const W = G.Walk; W.p.fly = false; W.p.ground = false; W.syncButtons(); return 1; })()'); await until('G.Walk.p.ground && !G.Walk.p.fly', 'the player on the ground', 240); await sleep(4000);
  const was = await ev('(() => { const p = G.Walk.p; G.Save.now(); return { x: p.x, y: p.y, z: p.z }; })()'); await sleep(2500);
  const visits = [];
  for (let v = 0; v < 2; v++) {
    await page.reload({ timeout: 120000 }); await until('!!(window.G && G.UIStart && G.Lib.done && G.Lib.loaded >= G.Lib.total)', 'the page again'); await sleep(2000);
    await ev(`(() => { if (G.Walk.w) return 1; const b = [...document.querySelectorAll('button')].find(b => /resume|continue/i.test(b.textContent)); if (b) b.click(); return 1; })()`);
    await until('!!G.Walk.w && !!G.Walk.hud && HS.n > 0', 'the world again'); await until('!G.Walk.arr', 'the body has its ground', 60); await sleep(15000); for (let i = 0; i < (WHOLE - 15) * 2 && !(await ev('HS.whole')); i++) await sleep(500);
    const r = await ev('(() => { const p = G.Walk.p, H = G.Herd; return { x: p.x, z: p.z, HS, cells: H.cells.size, live: H.live.size, frz: G.Log.lines.filter(l => l[1] === "freeze").map(l => l[2]) }; })()');
    const top = r.HS.calls.slice().sort((a, b) => b[3] - a[3]).slice(0, 3).map(c => [Math.round(c[3] * COST_REF), c[2], c[1], Math.round(c[0]), c[4]]);
    const most = Math.max(...r.HS.calls.map(c => c[1]));
    visits.push({ r, top, long: top[0][0], most });
    console.log(`visit ${v + 1}: ${r.HS.n} calls of Herd.update, the longest ${top.map(t => `${t[0]} ms (call ${t[1]}: ${t[2]} cells made in ${t[4]} ms, ${t[3]} ms on the clock)`).join(', ')}; ${r.HS.makes} cells made in all, at most ${most} in a call, ${r.cells} known, ${r.live} herds awake; whole after ${r.HS.whole} ms${r.frz.length ? '; freezes: ' + r.frz.join(' | ') : ''}`);
    assert.ok(Math.hypot(r.x - was.x, r.z - was.z) < 3, 'resumed where the game was saved');
    if (process.env.HTML) continue; if (top[0][0] <= LONG) break;
  }
  if (process.env.HTML) { console.log('another bundle: its numbers above'); process.exit(0); }
  const best = visits.sort((a, b) => a.long - b.long)[0], r = best.r;
  assert.ok(best.long <= LONG, `no call of Herd.update costs more than ${LONG} ms: the longest took ${best.long} ms`);
  pass(`the longest Herd.update of the visit costs ${best.long} ms of the reference machine (at most ${LONG})`);
  assert.equal(r.HS.makes, 0, `the page works out no cell of herds itself where workers work (${r.HS.makes})`);
  pass('the page works out no cell of herds itself: they come from the workers');
  assert.ok(r.HS.whole > 0 && r.HS.whole < WHOLE * 1000 && r.cells >= 9, `the cells of herds round the player are known within ${WHOLE} s (${r.HS.whole} ms, ${r.cells} cells)`);
  pass(`${r.cells} cells of herds known ${r.HS.whole} ms after the first call`);
  assert.deepEqual(errs, [], 'no page errors');
} finally { await browser.close(); }

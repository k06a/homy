// A taxi keeps to its way where the blocks are not made yet (Ground.way, src/game/71_ground.js; the one way into the world: 71_spawn.js).
//   node tools/taxi.bridge.test.mjs   (env SEED)
// Build 517 and before: a level was asked of the blocks, and where they were not made yet the answer was the land of the column. A taxi
// called across a river came over the bridge before the bridge was there (a phone makes the land slower than a taxi drives), took the
// water under the deck for its road, and when the deck appeared it stood in the river under it.
// Here, in a world with a river (seed 20261139), on the first road bridge of 6 points and more that is over 14 cells above what is under
// it (water or a valley), by rings round the home: the player stands behind the far end, the taxi comes over the bridge, and the land is withheld from it (Town.loaded says no) until it is in the middle of the deck.
//  1. while nothing is made the taxi is never more than 3 cells under the deck over the whole bridge (it used to be the river: 25 and more);
//  2. when the blocks are given, its wheels are on them within half a second;
//  3. it arrives, and where it waits there is no deck over it.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261139);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
let perr = 0; page.on('pageerror', e => { perr++; console.log('[pageerror]', e.message); });
await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, { ...TOWN, site: ['river'], town: 1 }, SEED);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready() && G.Town.it("car_taxi")', { timeout: 0, polling: 500 }); await sleep(4000);
// the first road bridge high over the water, by rings round the home
const B = await page.evaluate(() => {
  const W = G.Walk, T = W.w.T, p = W.p;
  for (let r = 40; r < 4000; r += 12) { const n = Math.round(6.283 * r / 12); for (let i = 0; i < n; i++) { const x = Math.round(p.x + Math.cos(i / n * 6.283) * r), z = Math.round(p.z + Math.sin(i / n * 6.283) * r), h = T.at(x, z), dk = T.dk;
    if (dk) for (const e of dk) if (e.d <= 2 && e.r.cls < 5 && !e.r.rail && e.y - Math.max(h, T.wl) > 14) { const R = e.r; let i0 = e.i, i1 = e.i; while (i0 > 0 && R.br[i0 - 1] >= .5) i0--; while (i1 < R.n - 1 && R.br[i1 + 1] >= .5) i1++; if (i1 - i0 >= 6 && i1 + 3 < R.n) return [x, z, Math.round(e.y), Math.round(e.y - Math.max(h, T.wl))]; } } }
  return null;
});
if (!B) { console.log('FAILED: no road bridge high over what is under it round the home of seed ' + SEED); await browser.close(); process.exit(1); }
await page.evaluate(B => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); p.x = B[0] + .5; p.z = B[1] + .5; p.y = B[2] + 30; p.vy = 0; if (!p.fly) W.act('fly'); }, B);
await page.waitForFunction(B => [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60], [120, 0], [-120, 0], [0, 120], [0, -120]].every(([a, b]) => G.Town.loaded(B[0] + a, B[1] + b)), { timeout: 180000, polling: 500 }, B); await sleep(5000);
const r = await page.evaluate(async B => {
  const { Walk: W, Taxi, Ground, Town } = G, T = W.w.T, p = W.p, out = { log: [] };
  T.at(B[0], B[1]); const e = T.dk.find(e => e.d <= 2), r = e.r; let i0 = e.i, i1 = e.i; while (i0 > 0 && r.br[i0 - 1] >= .5) i0--; while (i1 < r.n - 1 && r.br[i1 + 1] >= .5) i1++;
  const ie = Math.min(r.n - 1, i1 + 3), im = (i0 + i1) >> 1; out.log.push(`the bridge at ${B[0]}, ${B[1]}: points ${i0}..${i1} of a road of ${r.n}, the deck at ${B[2]}, ${B[3]} cells over what is under it; the player by point ${ie}`);
  if (p.fly) W.act('fly'); p.x = r.px[ie] + .5; p.z = r.pz[ie] + .5; p.y = r.hy[ie] + 2; p.vy = 0; for (let i = 0; i < 30; i++) W.update(1 / 60);
  const ld = Town.loaded; Town.loaded = () => false;   // nothing is made yet
  out.call = Taxi.call(r.px[0], r.pz[0]);
  let given = 0, over = 0, low = 0, onAt = -1, c = null; out.arrived = false;
  for (let i = 0; i < 60 * 60; i++) {
    W.update(1 / 60); c = Taxi.car; if (!c) break; if (c.hid) { if (i % 20 === 0) await new Promise(r => setTimeout(r, 1)); continue; }
    T.at(c.x, c.z); const dk = T.dk && T.dk.filter(e => e.r === r && e.d <= e.r.w - 4).map(e => e.y)[0];
    if (dk != null) { over++; low = Math.max(low, dk - c.y); if (!given && Math.hypot(c.x - r.px[im], c.z - r.pz[im]) < 14) { Town.loaded = ld; given = i; out.log.push(`the blocks are given at frame ${i}: the taxi at ${c.y.toFixed(1)}, the deck at ${dk.toFixed(1)}`); } }
    if (given && onAt < 0 && i - given <= 30) { const g = Ground.at(c.x, c.z, c.y + 1); if (g != null && Math.abs(g - c.y) <= 1) onAt = i - given; }
    if (Taxi.st !== 1) { out.arrived = Taxi.st === 2; const g = Ground.at(c.x, c.z, c.y + 1); out.end = { st: Taxi.st, y: +c.y.toFixed(1), floor: g, deck: dk == null ? null : +dk.toFixed(1), wl: T.wl, d: +Math.hypot(c.x - p.x, c.z - p.z).toFixed(0) }; break; }
  }
  Town.loaded = ld; Object.assign(out, { given, over, low: +low.toFixed(1), onAt }); return out;
}, B);
console.log(r.log.join('\n'));
const bad = [];
if (!r.call) bad.push('the taxi was not called');
if (r.over < 100) bad.push(`the taxi was over the deck for ${r.over} frames only: it did not cross the bridge`);
if (r.low > 3) bad.push(`with nothing made the taxi was ${r.low} cells under the deck`);
if (!r.given) bad.push('the blocks were never given: the taxi did not reach the middle of the deck');
if (r.onAt < 0) bad.push('half a second after the blocks were given the wheels are not on them');
if (!r.arrived) bad.push('the taxi did not arrive: ' + JSON.stringify(r.end || null));
else if (r.end.floor == null || Math.abs(r.end.floor - r.end.y) > 1.5 || r.end.y <= r.end.wl) bad.push('where it waits it does not stand on a floor over the water: ' + JSON.stringify(r.end));
if (perr) bad.push(perr + ' page errors');
console.log(bad.length ? 'FAILED:\n  ' + bad.join('\n  ') : `ok: the taxi crossed a bridge that was not made yet on the level of its deck (${r.over} frames over it, at most ${r.low} cells under its level; the wheels on the blocks ${r.onAt} frames after they were given) and arrived: ${JSON.stringify(r.end)}`);
await browser.close(); process.exit(bad.length ? 1 : 0);

// A car on a road bridge stays on the deck: never down on the water under it, never standing under it with its roof through the road.
//   node tools/taxi.deck.test.mjs        (SEED=n: another world)
// Build 454 (Anton): a taxi called to the player on a road bridge over a river came to wait UNDER the deck, its roof through the road.
// The cause, in the generator of heights the drivers use (Law.ground, 79_law.js): a car on its way (y known) looked for the ground from y
// down; where the blocks were not made yet that was the land alone, the water under the bridge, so a car going on across a bridge out in
// the unmade land sank to the water, and when the blocks came it stood there, under the deck. Taxi.gnd then only asked for room for a step
// over that floor, not for the car (a bridge high enough for a step but not for a taxi).
// Checked on every road bridge over water found around the home (the decks of Roads.list with heights, Terr.at's T.dk):
//  1. far from the player (blocks not made): Law.ground at the deck height gives the deck, not the water;
//  2. near the player (blocks made): Taxi.gnd for a car of a taxi's height on the deck gives the deck, and one put down on the water
//     under it (a car that sank there before) the deck too: no car stands on the water.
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
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, TOWN, SEED);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready() && G.Town.it("car_taxi")', { timeout: 0, polling: 500 }); await sleep(3000);

// the bridges: points of roads whose deck is more than 5 cells over water, one a bridge (at least 60 cells apart), the middle of each
const decks = await page.evaluate(() => {
  const T = G.Walk.w.T, p = G.Walk.p, out = [];
  for (const [dx, dz] of [[0, 0], [-2000, 0], [2000, 0], [0, -2000], [0, 2000]]) {
    const x0 = p.x + dx - 1000, z0 = p.z + dz - 1000;
    for (const r of G.Roads.list(T, x0, z0, x0 + 2000, z0 + 2000, 1)) {
      if (!r.hy || r.ring) continue; let run = [];
      const flush = () => { if (run.length > 3) { const q = run[run.length >> 1]; if (!out.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 60)) out.push(q); } run = []; };
      for (let i = 0; i < r.n; i++) {
        const x = r.px[i], z = r.pz[i], y = r.hy[i], land = T.at(x, z);
        if (y - land > 5 && T.dk && T.dk.some(e => e.r === r && Math.abs(e.y - y) < 1.5)) run.push({ x, z, y: Math.ceil(y), land: Math.ceil(land), cls: r.cls }); else flush();
      }
      flush();
    }
  }
  return out.slice(0, 12);
});
console.log('bridges found:', decks.length, JSON.stringify(decks.slice(0, 4)));
if (!decks.length) { console.log('FAIL no road bridge over water around the home of this world'); await browser.close(); process.exit(1); }
let bad = 0;
// 1. far (not made): the deck
const far = await page.evaluate(D => D.map(d => ({ ...d, made: G.Town.loaded(d.x, d.z), g: G.Law.ground(d.x, d.z, d.y), g1: G.Law.ground(d.x, d.z, d.y + 1) })), decks);
for (const d of far) {
  if (d.made) continue;
  const ok = d.g >= d.y - 1 && d.g1 >= d.y - 1; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} not made  ${Math.round(d.x)},${Math.round(d.z)} deck ${d.y} land ${d.land}: ground from the deck ${d.g}, from a cell over it ${d.g1}`);
}
// 2. made: over at each bridge in turn, the blocks made, a taxi's height put at the water under the deck
for (const d of decks.slice(0, 4)) {
  await page.evaluate(d => { const p = G.Walk.p; if (!p.fly) G.Walk.act('fly'); Object.assign(p, { x: d.x + 30, z: d.z, y: d.y + 30, vy: 0 }); }, d);
  try { await page.waitForFunction(d => G.Town.loaded(d.x, d.z), { timeout: 60000, polling: 500 }, d); } catch { console.log('skip  never made', d.x, d.z); continue; }
  await sleep(1500);
  const r = await page.evaluate(d => {
    const ht = (G.Town.build('car_taxi', d.x, d.z, 0, { solo: 1, seed: 1 }) || { units: [{ ht: 8 }] }).units[0].ht;
    const wet = G.Fauna.water(d.x, d.land - .5, d.z) || G.Fauna.water(d.x, d.land + .5, d.z);
    return { ht, wet, low: wet ? G.Taxi.gnd(d.x, d.z, d.land, ht) : null, on: G.Taxi.gnd(d.x, d.z, d.y, ht), none: G.Taxi.gnd(d.x, d.z, null, ht), law: G.Law.ground(d.x, d.z, d.y) };
  }, d);
  const ok = r.on >= d.y - 1 && r.none >= d.y - 1 && (r.low == null || r.low >= d.y - 1); if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} made      ${Math.round(d.x)},${Math.round(d.z)} deck ${d.y} land ${d.land}: a taxi (${r.ht.toFixed(1)} high) from the deck ${r.on}, ${r.wet ? 'from the water ' + r.low : 'no water under it'}, put there ${r.none} (Law.ground ${r.law})`);
}
await browser.close();
if (perr) { bad++; console.log('FAIL page errors', perr); }
console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);

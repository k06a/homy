// A vehicle the player waves down (Town.tap → c.hail, Town.hailed) comes to rest: whatever its kind, near the player (driven through the one
// physics, Pilot.drive) or farther (the same pedals without it, Pilot.speed). It must stand (v < .5) within 12 s of the wave and stay standing
// while it waits. tools/net.test.mjs waves one down from the guest; this is the same on one page, for every kind that comes by.
// Every second car is waved down by "another player" whose device then stalls (a slow phone, a hidden tab, a lost link): this page is the
// owner, and the rows of that player (Net.trIn → trFix, fl 6: it was acted on, it waits for that player) keep telling the speed the car had
// at the wave, four times a second. A stale row must not keep it rolling: the owner's driver brakes it to rest all the same.
//   node tools/hail.test.mjs            (SEED=20261129 N=8)
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261129), N = +(process.env.N || 8);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, { ...TOWN, site: ['town'] }, SEED);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
const KINDS = ['car', 'car_van', 'car_mini', 'car_pickup', 'car_xl', 'moto', 'car_tri', 'car_bus'];
let bad = 0, n = 0;
const done = new Set();
for (let k = 0; k < N * 3 && n < N; k++) {
  const r = await page.evaluate((done, stale, KINDS) => {
    const W = G.Walk, w = W.w, p = W.p, T = G.Town, RD = G.dbg.ROAD; G.Law.harm = () => false;
    // the player stands on the sidewalk by the home street; frames go on until something drives by close
    const step = () => { W.update(1 / 30); w.update(p.x, p.y, p.z, 60); };
    // (the traffic of a street sets off past the reach of the eye, farther than this street is long, and its models come from workers that
    // cannot answer inside one script: each driver of the test is put on the street 75 cells up its lane, as a saved car is)
    let c = null;
    for (let f = 0; f < 30; f++) step();
    for (let i = 0; i < 40 && !c; i++) {
      const seed = 9001 + done.length * 97 + i, kind = KINDS[done.length % KINDS.length];
      const q = T.spawnCar(p, { seed, x: p.x - 75, kind, z: RD.ln[1], y: 64, yaw: Math.PI / 2, v: 0 }); if (!q) continue;
      q.mode = 'lane'; q.x = p.x - q.dir * 75; if (!q.edge) q.z = RD.ln[q.dir]; q.yaw = q.dir * Math.PI / 2; q.v = 15; T.place(q, 1); c = q;
    }
    for (let f = 0; f < 30 * 12 && c && Math.abs(c.x - p.x) > 45; f++) step();
    if (!c) return null;
    const v0 = c.v, tr = [], row = G.Net.trRow(c, 6);
    if (stale) { c.hail = 1.5; c.hailT = 0; } else T.tap(c.units[0]);
    const net = () => { const was = G.Net.role; G.Net.role = 'host'; G.Net.trFix(c, row, c.mode, false, 6); G.Net.role = was; c.hail = Math.max(c.hail || 0, 1.5); c.hailT = 0; };   // (as trIn does with such a row)
    let t = 0, stood = null, after = 0;
    for (let f = 0; f < 30 * 20; f++) { if (stale && f % 12 === 0 && t < 14) net(); step(); t += 1 / 30; if (T.cars.indexOf(c) < 0) return { seed: c.seed, kind: c.kind, gone: 1 };
      if (f % 15 === 0) tr.push(+c.v.toFixed(2));
      if (stood == null && Math.abs(c.v) < .5) stood = t; else if (stood != null && t > stood + 1 && c.hail > 0 && Math.abs(c.v) > after) after = Math.abs(c.v); }   // (while it still waits: then it drives on)
    return { stale, seed: c.seed, kind: c.kind, mode: c.mode, v0: +v0.toFixed(1), stood: stood && +stood.toFixed(1), after: +after.toFixed(2), phy: c.phy, hail: +(c.hail || 0).toFixed(1), tr: tr.join(' ') };
  }, [...done], n % 2 === 1, KINDS);
  if (!r) { console.log('nothing drove by'); continue; }
  done.add(r.seed); if (r.gone) continue; n++;
  const f = [r.stood == null && 'never stood (speed ' + r.tr + ')', r.stood > 12 && 'stood only after ' + r.stood + ' s', r.after > .5 && 'rolled again at ' + r.after].filter(Boolean);
  if (f.length) bad++;
  console.log(`${f.length ? 'FAIL' : 'ok  '} ${r.kind.padEnd(10)} ${r.stale ? 'stale rows' : 'one device'} ${r.mode} from ${r.v0}: stood after ${r.stood} s ${f.join(', ')}`);
}
await browser.close();
if (!n) { console.log('FAIL nothing was waved down'); process.exit(1); }
console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);

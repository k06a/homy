// How often buses come compared with cars (Anton: buses about 20 times rarer than cars), measured in headless Chrome.
//   node tools/traffic.test.mjs            — several worlds, several places in each, a day and a night
//   SEEDS=1,2,3 MIN=10 node tools/traffic.test.mjs
// For every world: a new game in a town house, then the traffic alone (Town.update, no drawing) is run for MIN minutes of game time
// at each watch point: the house on the home street, the junction with the road to town, the middle of that road, the avenue in town,
// and the house again as if the world had no road to town (street: buses come along the street with the rest of the traffic).
// A vehicle counts once, when it first drives (v > 1) within R cells of the watcher. Cars = car, car_mini, car_van, car_pickup (all looks);
// buses = car_bus. Fails unless there is about one bus per 20 cars over the worlds of the run: as many as chance allows round that share
// (buses come one by one, so their number spreads as its square root: Poisson), or if no bus came on any bus line.
// @parts PART=1,2,3,4
// Two worlds are a job of their own: with cars on every road a minute of a world costs six seconds, and ten places by a dozen minutes
// took twenty minutes for one world. Three minutes a place meet as many cars as the dozen did while the roads were empty.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEEDS = (process.env.SEEDS || '20261139,20261140,20261146,20261133,20261137,777,4242,90210').split(',').map(Number);
if (process.env.PART && !process.env.SEEDS) { const k = process.env.PART * 2 - 2; SEEDS.splice(0, SEEDS.length, ...SEEDS.slice(k, k + 2)); }
const MIN = +(process.env.MIN || 3), R = +(process.env.R || 220);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const tot = { car: 0, bus: 0, other: 0 }, rows = [];
let lineWorlds = 0, lineBus = 0;
for (const seed of SEEDS) {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage(); await undrawn(page); await page.setViewport({ width: 400, height: 300 });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
  await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, TOWN, seed);
  await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
  await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
  const res = await page.evaluate((MIN, R) => {
    G.Bake.soft = make => make();   // (no worker answers inside one script: a car waiting for its looks never came)
    const W = G.Walk, T = G.Town, p = W.p, N = T.net(), out = [];
    const pts = [['house', p.x, p.z]];
    if (N) { const P = N.bus, at = f => { const i = Math.floor(P.n * f); return [P.x[i], P.z[i]]; }; pts.push(['junction', N.kx, (N.zo + N.zi) / 2], ['road', ...at(.2)], ['avenue', N.kx, N.cz + N.a.rr + 60]); }
    pts.push(['street', p.x, p.z, 1]);   // the same house as if the world had no road to town: buses come along the street with the other traffic
    for (const night of [0, 1]) for (const [name, x, z, solo] of pts) {
      T._net = solo ? null : N; T.cars.length = 0; if (N) { N.busT = [-1e9, -1e9]; for (const sp of N.a.spots) { sp.car = null; sp.seen = false; } }
      W.night = !!night; p.x = x; p.z = z; p.y = G.Walk.w.T.at(Math.floor(x), Math.floor(z)) + 2; p.fly = true;
      const seen = new Set(), n = { car: 0, bus: 0, other: 0 }, dt = 1 / 20;
      for (let i = 0; i < MIN * 60 / dt; i++) {
        T.update(dt, p);
        for (const c of T.cars) if (!seen.has(c) && c.v > 1 && Math.hypot(c.x - p.x, c.z - p.z) < R) { seen.add(c); const k = c.kind; n[k === 'car_bus' ? 'bus' : /^car(_mini|_van|_pickup|_xl|_tri)?$/.test(k) ? 'car' : 'other']++; }
      }
      out.push({ name, night, line: !!N && !solo, ...n });
    }
    T._net = N; return out;
  }, MIN, R).catch(e => [{ err: e.message }]);
  for (const r of res) {
    if (r.err) { console.log(seed, 'ERROR', r.err); continue; }
    tot.car += r.car; tot.bus += r.bus; tot.other += r.other;
    if (r.line) lineBus += r.bus;
    console.log(`${seed} ${r.line ? 'line ' : 'street'} ${r.name.padEnd(8)} ${r.night ? 'night' : 'day  '}  cars ${String(r.car).padStart(3)}  buses ${String(r.bus).padStart(2)}  other ${String(r.other).padStart(3)}`);
  }
  if (res.some(r => r.line)) lineWorlds++;
  await ctx.close();
}
await browser.close();
const ratio = tot.bus ? tot.car / tot.bus : Infinity;
console.log(`\ntotal: cars ${tot.car}, buses ${tot.bus}, other ${tot.other}: one bus per ${ratio.toFixed(1)} cars`);
let bad = 0;
const want = tot.car / 20, off = (tot.bus - want) / Math.sqrt(want || 1);
if (tot.car < 100 || Math.abs(off) > 2.2) { console.log(`FAIL: not about one bus per 20 cars: ${want.toFixed(1)} buses expected of ${tot.car} cars, ${off.toFixed(1)} sigma off`); bad = 1; }
if (lineWorlds && !lineBus) { console.log('FAIL: no bus came on any bus line'); bad = 1; }
process.exit(bad);

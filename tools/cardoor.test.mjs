// The door that opens is the door the person passes through: one rule for every vehicle with doors and everybody who gets in or out.
//   node tools/cardoor.test.mjs
// Build 468: a player getting into the back of a called taxi at the door by them saw the door on the other side open (Taxi.seat liked
// the seat behind the empty front seat, over the car from them), and one who got out on the other side (their own side blocked) climbed out
// through a door that stayed shut. Drive.door(u, seat, at) now opens the door on the side of `at` (where they come from or step out to), in
// the row of the seat (a back seat of a car with two doors: the front door of that side). Checked on the cars from parts, each seat, both sides:
//  1. the door part that opens (its hinge, a.p, in the voxels of the model) is on the side of the car where the person stands, and in the
//     row of the seat when that row has doors of its own;
//  2. a called taxi puts a player standing on either side on a back seat of that side (Taxi.seat).
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
let perr = 0; page.on('pageerror', e => { perr++; console.log('[pageerror]', e.message); });
await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(2000);
await page.evaluate(P => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(20261129); }, TOWN);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(2000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(2000);
const R = await page.evaluate(() => {
  const D = G.Drive, out = [], p = G.Walk.p;
  for (const kind of ['car', 'car_taxi', 'car_van', 'car_xl', 'car_mini', 'car_police', 'car_bus']) for (const seed of [1, 2, 3, 4, 5, 6]) {
    const c = G.Town.build(kind, p.x + 40, p.z, .7, { solo: 1, seed }); if (!c) continue; const u = c.units[0], it = u.it, S = u.veh.seats, W = it.model.size[0], hw = u.wid / 2 + 2;
    const parts = it.model.parts.filter(q => q.a && q.a.d != null); if (!parts.length) continue;
    const row = d => d >> 1, side = d => d & 1;
    for (let n = 0; n < S.length; n++) for (const sg of [1, -1]) {
      const [a] = D.seatAB(u, n), [x, z] = D.world(u, a, sg * hw), d = D.door(u, n, [x, 0, z]); if (d < 0) continue;
      const q = parts.find(q => q.a.d === d), hingeB = (q.a.p[0] - W / 2) / 4;   // the hinge across the car: + on the side of b > 0
      const rows = new Set(parts.map(q => row(q.a.d))), want = rows.size > 1 && n >= 2 ? 1 : 0;   // (seats 0 and 1 are the front row: the back rows have the back doors, if any)
      out.push({ kind, seed, n, sg, d, ok: Math.sign(hingeB) === sg && (rows.size < 2 || row(d) === Math.min(want, Math.max(...rows))), hingeB: +hingeB.toFixed(2) });
    }
    if (kind === 'car_taxi') for (const sg of [1, -1]) {
      const [x, z] = D.world(u, -2, sg * hw), n = G.Taxi.seat(u, { x, z }), b = n >= 0 ? D.seatAB(u, n)[1] : 0;
      out.push({ kind: 'taxi seat', seed, n, sg, ok: n >= 2 && Math.sign(b) === sg });
    }
  }
  return out;
});
await browser.close();
let bad = R.filter(r => !r.ok).length;
const by = {}; for (const r of R) { const k = r.kind; (by[k] = by[k] || [0, 0])[r.ok ? 0 : 1]++; }
for (const [k, [ok, no]] of Object.entries(by)) console.log(`${no ? 'FAIL' : 'ok  '} ${k.padEnd(10)} ${ok} right${no ? ', ' + no + ' wrong: ' + JSON.stringify(R.filter(r => r.kind === k && !r.ok).slice(0, 3)) : ''}`);
if (!R.length) { bad++; console.log('FAIL no car with doors'); }
if (perr) { bad++; console.log('FAIL page errors', perr); }
console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);

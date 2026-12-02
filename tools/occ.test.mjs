// Nothing is inside anything (src/game/71_occ.js, docs/ARCHITECTURE.md "Nothing is inside anything"), in headless Chrome:
//   node tools/occ.test.mjs                 — several worlds of different scenes; in each the world runs by itself (traffic, parked cars,
//                                             townsfolk, animals, the rowing boat, kayaks, taxis, police, works trucks) while the watcher
//                                             stands at the house, in the middle of the nearest town, at a kayak rental, at the boat's
//                                             mooring; every few seconds Occ.scan lists every body that shares space with blocks or with
//                                             another body. The test fails on any, and on any vehicle that was let in without a free place
//                                             (Occ.miss). Then the player gets in and out of the nearest car: out onto free floor, never into a wall.
//   SEEDS=1,2 SEC=60 node tools/occ.test.mjs
// @parts SEEDS=20261129,538604872,2285500403,2771481607,20261139,4242,777,90210
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORLDS = [
  [20261129, { site: 'town', town: 2 }], [538604872, { site: 'river' }], [2285500403, { site: ['river', 'forest'] }], [2771481607, { site: ['town', 'river'] }],
  [20261139, { site: 'lake' }], [4242, { site: 'sea' }], [777, { site: 'island' }], [90210, { site: ['lake', 'mount'] }],
];
const pick = process.env.SEEDS ? process.env.SEEDS.split(',').map(Number) : null;
const SEC = +(process.env.SEC || 20);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const HOUSE = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, trees: 2, fence: 1, furnish: 1, roof: 'any', style: 'any', biome: 'any', town: 1, pets: 1, life: ['pet', 'wild', 'people'] };
let bad = 0, worlds = 0, scans = 0;
for (const [seed, P] of WORLDS.filter(w => !pick || pick.includes(w[0]))) {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage(); await page.setViewport({ width: 400, height: 300 });
  const errs = []; page.on('pageerror', e => { errs.push(e.message); console.log('[pageerror]', e.message); });
  await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
  await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, { ...HOUSE, ...P }, seed);
  await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
  await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(3000);
  // the places to watch from: the house, the boat's mooring, the nearest kayak rental, the middle of the nearest town
  const spots = await page.evaluate(() => {
    const W = G.Walk, w = W.w, T = w.T, p = W.p, out = [['house', p.x, p.z]];
    const m = T.moor && T.moor(); if (m) out.push(['mooring', m.x, m.z]);
    const r = (T.rents ? T.rents(p.x - 1500, p.z - 1500, p.x + 1500, p.z + 1500, []) : []).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (r) out.push(['kayak rental', r.x + r.dx * (r.b + 8), r.z + r.dz * (r.b + 8)]);
    const t = G.Settle.over(T, p.x - 2500, p.z - 2500, p.x + 2500, p.z + 2500, []).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (t) out.push(['town', t.x, t.z]);
    return out;
  });
  worlds++; const seen = new Map();
  for (const [where, x, z] of spots) {
    // the watcher flies over the place; the land loads; then the world runs by itself, looked at every 2 s of game time
    const res = await page.evaluate(async (x, z, SEC) => {
      const W = G.Walk, w = W.w, p = W.p; p.fly = true; p.x = x; p.z = z; p.y = Math.max(w.T.at(Math.floor(x), Math.floor(z)), w.T.wl) + 30; p.vy = 0;
      const put = () => { p.x = x; p.z = z; p.vy = 0; };
      for (let t = performance.now(); !w._idle && performance.now() - t < 60000;) { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 0)); }
      const out = []; G.Occ.miss = 0;
      for (let s = 0; s < SEC * 20; s++) {
        W.update(1 / 20); put();
        if (s % 40 === 39) { for (const v of G.Occ.scan(p, 170)) out.push(v); if (s % 200 === 199) await new Promise(r => setTimeout(r, 0)); }
      }
      return { out, miss: G.Occ.miss, last: G.Occ.last, n: G.Town.cars.length, ppl: G.Town.ppl.length + G.Folk.list.length, fauna: G.Fauna.list.length };
    }, x, z, SEC).catch(e => ({ err: e.message }));
    if (res.err) { bad++; console.log(`✗ ${seed} ${where}: ${res.err}`); continue; }
    scans++;
    for (const v of res.out) { const k = `${v.what}: ${v.a}${v.b ? ' / ' + v.b : ''}`; if (!seen.has(k)) seen.set(k, { ...v, where }); }
    if (res.miss) { bad++; console.log(`✗ ${seed} ${where}: ${res.miss} vehicles let in with no free place (last: ${JSON.stringify(res.last)})`); }
    console.log(`  ${seed} ${JSON.stringify(P.site)} ${where}: ${res.n} vehicles, ${res.ppl} people, ${res.fauna} animals, ${res.out.length} overlaps seen`);
  }
  for (const [k, v] of seen) { bad++; console.log(`✗ ${seed} ${v.where}: ${k} at ${v.x.toFixed(1)},${v.z.toFixed(1)}${v.at ? ' (cell ' + v.at.join(',') + ')' : ''}`); }
  // getting out of a vehicle: in at the driver's door, out again: the feet on a floor, the body in no block and in no vehicle
  const ex = await page.evaluate(() => {
    const W = G.Walk, p = W.p; p.fly = false; const c = G.Town.cars.filter(c => c.units[0].veh.seats && c.kind !== 'plane' && c.kind !== 'dragon').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!c) return null;
    const u = c.units[0], k = u.occ[0]; if (k) { u.occ[0] = null; } G.Drive.enter({ u, n: 0, now: 1 }); G.Drive.exit(1);
    const [hh] = G.Occ.size(p); return { id: u.id, in: G.Occ.foot(p.x, p.y, p.z, hh, .3), car: !!G.Occ.onCar(p.x, p.y, p.z, hh), ride: !!W.ride };
  }).catch(e => ({ err: e.message }));
  if (ex && (ex.err || ex.in || ex.car || ex.ride)) { bad++; console.log(`✗ ${seed}: getting out of ${ex.id}: ${JSON.stringify(ex)}`); }
  for (const e of errs) { bad++; console.log(`✗ ${seed}: page error ${e}`); }
  await ctx.close();
}
await browser.close();
console.log(bad ? `✗ ${bad} problems in ${worlds} worlds (${scans} places watched)` : `✓ nothing inside anything: ${worlds} worlds, ${scans} places watched ${SEC} s each`);
process.exit(bad ? 1 : 0);

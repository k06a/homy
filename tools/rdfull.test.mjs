// A road sends no more cars than its end takes in (74_town_spawn.js: Town.rdFull, rdTraffic), in headless Chrome:   node tools/rdfull.test.mjs
// A wide road came to a village with no streets to drive on along: every car turned round there, one at a time, some ten seconds each,
// while the lane sends one every four or five. Within five minutes twenty cars and more stood in the lane, the row grew without a bound and
// a patrol car on a call stood in it. The cure is that of the ramp meters and of the gates round a crowded town (the flow in is held to
// the flow out: Papageorgiou's ALINEA, 1991; Daganzo, "Urban gridlock", 2007): while a few cars wait to turn at the end of a lane, the
// lane sends none.
//   1. the end takes nobody in for three minutes of the morning peak (nobody can turn round, and no way leads on): the row is bounded, whoever sent its cars
//      (the stream of the lane, the home street, a town a car leaves: Town.rdOut, leave);
//   2. it takes them in again: they drive on through the village or turn back, and the lane sends others;
//   3. it is held whatever the cars stand for, not at a dead end alone: a row that stands in the lane, or the streets round its end full of cars
//      that stand. Those that are parked or on the move hold nobody. (650 cars stood round two towns after an hour: the end there is a gate.)
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const t0 = Date.now(), page = await browser.newPage(); page.on('pageerror', e => console.log('[pageerror]', e.message)); await undrawn(page);
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
const wait = { timeout: 300000, polling: 300 };
await page.waitForFunction('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', wait);
await page.evaluate((P, seed) => { Object.assign(G.P, P, { site: ['town'] }); G.UIStart.setSeed(seed); G.Game.play(); }, TOWN, +(process.env.SEED || 20261129));
await page.waitForFunction('!!G.Walk.w && G.Town.ready()', wait); await new Promise(r => setTimeout(r, 3000));

// the nearest wide road that ends at a settlement without planned streets; the player stands above it, 300 cells before the end
const road = await page.evaluate(() => {
  window.requestAnimationFrame = () => 0; G.Bake.soft = make => make();
  const W = G.Walk, p = W.p, T = G.Town, w = W.w, L = [];
  for (const r of G.Roads.list(w.T, p.x - 5000, p.z - 5000, p.x + 5000, p.z + 5000, 1)) if (!r.ring && r.cls > 1) for (const dir of [0, 1]) {
    if (r.home && dir) continue;   // (this end is the home street: the cars go on along it, Town.rdIn)
    const e = dir ? 0 : r.n - 1; L.push({ d: Math.hypot(r.px[e] - p.x, r.pz[e] - p.z), r, dir, e });
  }
  // (the nearest first: a plan is made only until one fits)
  L.sort((a, b) => a.d - b.d); let o = null;
  for (const q of L) {
    const s = G.Settle.at(w.T, q.r.px[q.e], q.r.pz[q.e]); if (!s || s.kind > 0) continue; const Q = G.Settle.plan(w, s); if (!Q || Q.zones) continue;
    const P = T.rdPath(q.r, q.dir, 0); if (P.n >= 700) { o = { P, cls: q.r.cls, name: s.name }; break; }
  }
  if (!o) return null; const P = window.RP = o.P, i = P.n - 300; window.AT = [P.x[i], T.hAt(P.x[i], P.z[i], P) + 60, P.z[i]];
  return { name: o.name, cls: o.cls, n: P.n };
});
if (!road) { console.log('FAIL: no wide road ends at a village'); process.exit(1); }
await page.evaluate(() => { const p = G.Walk.p; p.fly = true; [p.x, p.y, p.z] = AT; }); await new Promise(r => setTimeout(r, 4000));   // (its land comes)
const watch = async (sec, shut) => {
  const row = [], back = new Set(), on = new Set(), came = new Set();
  for (let k = 0; k < sec / 5; k++) {
    const r = await page.evaluate(shut => {
      const W = G.Walk, p = W.p, T = G.Town, here = () => { p.fly = true; [p.x, p.y, p.z] = AT; p.vy = 0; }; W.night = false;
      window.WAYS ||= Object.fromEntries(['rdTurn', 'roadIn', 'leave', 'roam', 'tee'].map(k => [k, T[k]])); for (const k in WAYS) T[k] = shut ? () => null : WAYS[k];
      for (let f = 0; f < 150; f++) { W.dayT = 1 / 14 * 1080; here(); W.update(1 / 30); }   // 8:00, the morning peak
      const L = T.cars.filter(c => c.rk === RP && c.route); return { on: T.cars.filter(c => c.route && c.route.path !== RP && c.rdn).map(c => c.seed), row: T.cars.filter(c => c.route && c.route.path === RP && Math.abs(c.v) < .5).length, back: L.filter(c => c.route.back).map(c => c.seed), came: L.map(c => c.seed) };
    }, shut);
    row.push(r.row); for (const s of r.back) back.add(s); for (const s of r.on) on.add(s); for (const s of r.came) came.add(s); await new Promise(r => setTimeout(r, 20));
  }
  return { row, back, on, came };
};
const A = await watch(180, 1), B = await watch(90, 0);
// (the rule alone: who stands where. The lane is asked with cars put into the list by hand)
const rule = await page.evaluate(() => {
  const T = G.Town, was = T.cars, P = RP, e = P.n - 1, O = {}, at = (s, o = {}) => ({ x: P.x[s], z: P.z[s], v: 0, route: { path: P, s, ...o.r }, ...o.c }), street = (i, o) => ({ x: P.x[e] + 20 + i * 24, z: P.z[e] + 30, v: 0, route: { path: { rd: { town: 1 } }, s: 5, ...(o && o.r) }, ...(o && o.c) });
  const ask = (k, L) => { T.cars = L; O[k] = !!T.rdFull(P); }, many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  try {
    ask('nobody', []); ask('two that turn round', many(2, i => at(e - 40 - i * 30, { r: { dead: 1 } })));
    ask('a few that stand', many(3, i => at(e - 40 - i * 30))); ask('a row that stands', many(8, i => at(e - 700 + i * 30))); ask('as many on the move', many(8, i => at(e - 700 + i * 30, { c: { v: 40 } })));
    ask('streets that stand', many(14, i => street(i))); ask('as many parked', many(14, i => street(i, { r: { at: 1, visit: {} } }))); ask('as many that drive', many(14, i => street(i, { c: { v: 20 } })));
  } finally { T.cars = was; } return O;
});
await browser.close();
const top = Math.max(...A.row), fails = [], sent = [...B.came].filter(s => !A.came.has(s)).length, on = [...A.came].filter(s => B.on.has(s)).length;
console.log(`road of class ${road.cls} into ${road.name} (${road.n} cells) at 8:00, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
console.log(`1. its end shut for 3 min: standing in the lane every 5 s: ${A.row.join(' ')}`);
console.log(`2. open again for 90 s: ${B.row.join(' ')}; ${on} drove on, ${B.back.size} turned back, ${sent} more were sent`);
if (top < 2) fails.push('1: nobody came to the end');
if (top > 8) fails.push(`1: ${top} cars stood in the lane at once, and more came`);
if (on + B.back.size < 3) fails.push(`2: ${on + B.back.size} cars drove on or turned back in 90 s`);
if (!sent) fails.push('2: the lane sends nobody after its end was full once');
console.log('3. is the lane full: ' + Object.entries(rule).map(([k, v]) => k + (v ? ' yes' : ' no')).join(', '));
for (const [k, v] of Object.entries({ nobody: false, 'two that turn round': true, 'a few that stand': false, 'a row that stands': true, 'as many on the move': false, 'streets that stand': true, 'as many parked': false, 'as many that drive': false })) if (rule[k] !== v) fails.push(`3: with ${k} the lane is ${rule[k] ? '' : 'not '}full`);
for (const f of fails) console.log('FAIL ' + f);
console.log(fails.length ? 'FAILED' : 'OK'); process.exit(fails.length ? 1 : 0);

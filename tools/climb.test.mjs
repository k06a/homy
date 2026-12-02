// Every kind of road vehicle climbs a bridge ramp at the full grade of its road without taking the road ahead for a wall (Town.wallAhead,
// src/game/74_town.js), in headless Chrome:   node tools/climb.test.mjs
// Found in the release shots of build 452 (seed 20261129, the TOWN house): a tractor with a hay trailer stood two minutes at the viaduct
// into Königsstadt with the traffic queued behind it. The look-ahead compared every cell of the way ahead with the vehicle's own height,
// the middle of the vehicle: on a deck climbing at 1/9 the road 20 cells ahead of the middle of a long vehicle is more than a step higher,
// so its own front stood "against a wall". Now each cell of the way is measured from the height of the way there; a real wall on the
// way (blocks built across it) still stops the vehicle.
//   1. each kind of the road traffic (Town.rdKinds of both classes) alone on the road into the town, from 700 cells before its end: it gets
//      to the end and never stands more than 2 s;
//   2. a wall of blocks across the deck: the vehicle stands in front of it (the look-ahead still sees walls).
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')), { timeout: 0 });
const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, P, { site: ['town'] }); G.UIStart.setSeed(seed); G.Game.play(); }, TOWN, +(process.env.SEED || 20261129));
await until('!!G.Walk.w && G.Town.ready()', 'the world'); await sleep(3000);
const fails = [], fail = m => { fails.push(m); console.log('FAIL', m); };
// the road into a planned town nearest to the home, and the steepest stretch of it (on seed 20261129 the viaduct into Königsstadt)
const road = await page.evaluate(() => {
  const W = G.Walk, p = W.p, T = G.Town, w = W.w, L = [];
  for (const r of G.Roads.list(w.T, p.x - 4000, p.z - 4000, p.x + 4000, p.z + 4000, 1)) if (!r.ring) for (const dir of [0, 1]) {
    const P = T.rdPath(r, dir, 0), e = P.n - 1; if (P.n < 800) continue; const s = G.Settle.at(w.T, P.x[e], P.z[e]); if (!s) continue; const Q = G.Settle.plan(w, s); if (!Q || !Q.zones) continue;
    L.push({ d: Math.hypot(P.x[e] - p.x, P.z[e] - p.z), r, P, town: s.name });
  }
  L.sort((a, b) => a.d - b.d); const o = L[0]; if (!o) return null; window.RP = o.P; window.RR = o.r;
  let rise = 0; for (let i = o.P.n - 700; i + 40 < o.P.n - 60; i += 8) rise = Math.max(rise, T.hAt(o.P.x[i + 40], o.P.z[i + 40], o.P) - T.hAt(o.P.x[i], o.P.z[i], o.P));
  W.p.fly = true; W.p.x = o.P.x[o.P.n - 400]; W.p.z = o.P.z[o.P.n - 400]; W.p.y = T.hAt(W.p.x, W.p.z, o.P) + 40; W.night = false;
  return { town: o.town, n: o.P.n, cls: o.r.cls, rise: +rise.toFixed(1), kinds: [...new Set(T.rdKinds({ cls: 1 }, 0).concat(T.rdKinds({ cls: 2 }, 0), T.rdKinds({ cls: 2 }, 1)))] };
});
if (!road) { console.log('FAIL: no road into a planned town'); process.exit(1); }
console.log('road into', road.town, 'cls', road.cls, 'of', road.n, 'cells, the most it climbs over 40 cells', road.rise);
if (road.rise < 4) fail(`the road climbs only ${road.rise} cells over 40: not the case under test`);
await sleep(12000);
// one vehicle of a kind alone on the road: frames until it is 60 cells from the end, the longest stand, where
const drive = (kind, wall) => page.evaluate((kind, wall) => {
  const W = G.Walk, T = G.Town, P = RP, p = W.p, w = W.w; T.cars.length = 0; T.carT = 1e9; T.routeT = 1e9; T.rdN = 1e9;
  T.force = kind; const c = T.addRoute(kind, P, P.n - 700, [], { solo: true, seed: 0x5eed }); T.force = null; if (!c) return { err: 'no ' + kind }; c.rdn = 1;
  let wl = null; if (wall) {   // a wall of stone across the way 300 cells before the end, as high as a person
    const s = P.n - 300, dx = P.x[s + 1] - P.x[s], dz = P.z[s + 1] - P.z[s], l = Math.hypot(dx, dz), y = Math.round(T.hAt(P.x[s], P.z[s], P)), B = w.B || {}, id = B.stone || B.brick || 1; wl = s;
    for (let b = -20; b <= 20; b++) for (let Y = y; Y < y + 9; Y++) w.set(Math.floor(P.x[s] - dz / l * b), Y, Math.floor(P.z[s] + dx / l * b), id);
  }
  let still = 0, worst = 0, at = null, f = 0;
  for (; f < 30 * 100 && T.cars.includes(c) && c.route && c.route.s < P.n - 60; f++) {
    p.fly = true; p.x = c.x + 20; p.z = c.z + 20; p.y = c.y + 30; W.update(1 / 30);
    if (c.v < .5) { if (++still > worst) { worst = still; at = [Math.round(c.x), Math.round(c.y), Math.round(c.z), Math.round(c.route.s)]; } } else still = 0;
  }
  return { kind, len: c.len, s: c.route ? Math.round(c.route.s) : -1, stand: +(worst / 30).toFixed(1), at, wl };
}, kind, wall);
for (const kind of road.kinds) {
  const r = await drive(kind, false); console.log(JSON.stringify(r));
  if (r.err) { fail(r.err); continue; }
  if (r.s < road.n - 60) fail(`${kind} (${r.len} cells long) did not get to the end of the road: stopped at ${r.s} of ${road.n}`);
  if (r.stand > 2) fail(`${kind} (${r.len} cells long) stood ${r.stand} s on the way at ${r.at}`);
}
{ const r = await drive('car_xl', true); console.log('wall:', JSON.stringify(r));
  if (r.s > r.wl) fail(`car_xl drove through a wall across the road at ${r.wl} (got to ${r.s})`);
  if (r.stand < 2) fail('car_xl did not stand in front of a wall across the road'); }
await browser.close();
console.log(fails.length ? `${fails.length} FAILED` : 'ok'); process.exit(fails.length ? 1 : 0);

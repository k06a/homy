// Teleport from a mark of the big map (src/game/79_tp.js), checked in headless Chrome.
//   node tools/tp.test.mjs                 — one town world, N random marks around the house plus the edge cases
//   SEED=777 N=30 node tools/tp.test.mjs
// Every trip goes through the real button (🌀 in the picker of the mark) and the real frames of the walk (Walk.update + the land made
// around the player as Walk.draw does). A landing passes when the body fits (no wall, tree or car), the feet are dry and above the
// water level, the player stands on something, and the spot is within reach of the mark (or of the shore it was moved to).
// Edge cases: a mark far out on the water (moved to the shore), the police after the player (refused).
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261139), N = +(process.env.N || 16);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, TOWN, SEED);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
await page.evaluate(() => {
  // the frames of the walk without drawing: the player's systems, then the land around the player
  window.RUN = (max = 40) => { const W = G.Walk, w = W.w, t0 = performance.now(); let n = 0; while (performance.now() - t0 < max * 1000) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); n++; if (!G.Tp.st && n > 3) break; } return n; };
  // a trip through the button of the picker; returns what the landing looks like
  window.TRIP = (x, z) => {
    const B = G.BigMap, W = G.Walk, w = W.w; B.open(); const i = G.Navi.add(w, x, z); B.edit(i);
    document.querySelector('#bmap [data-bm=tp]').click(); const ok = G.Tp.st === 1, t0 = performance.now(); RUN();
    const p = W.p, X = Math.floor(p.x), Y = Math.floor(p.y), Z = Math.floor(p.z), wl = G.Tp.lvl(w.T, p.x, p.z)[1];
    const wet = (y) => { const id = w.get(X, y, Z); return id !== 0 && w.transp[id] === 2; };
    const r = { ok, open: B.on, st: G.Tp.st, x: p.x, y: p.y, z: p.z, tx: G.Tp.x, tz: G.Tp.z, d: Math.hypot(p.x - G.Tp.x, p.z - G.Tp.z), moved: Math.hypot(G.Tp.x - x, G.Tp.z - z),
      hit: W.hitTest(p.x, p.y, p.z), dry: !wet(Y) && !wet(Y + 1), above: p.y >= Math.ceil(wl), under: w.solid(X, Y - 1, Z), road: [w.B.asph, w.B.line].includes(w.get(X, Y - 1, Z)) || G.Tp.lvl(w.T, p.x, p.z)[3], fly: p.fly, s: ((performance.now() - t0) / 1000).toFixed(1) };
    G.Navi.del(w, i); return r;
  };
});
let bad = 0;
const check = (name, r, reach = 26) => {
  const f = [!r.ok && 'not started', r.open && 'map open', r.st && 'still going', r.hit && 'in a solid', !r.dry && 'wet', !r.above && 'below water', !r.under && 'nothing under', r.fly && 'flying', r.d > reach && 'far from the mark'].filter(Boolean);
  if (f.length) bad++;
  console.log(`${f.length ? 'FAIL' : 'ok  '} ${name.padEnd(22)} → ${r.x.toFixed(0)},${r.y.toFixed(0)},${r.z.toFixed(0)}  off ${r.d.toFixed(1)}${r.moved > 1 ? '  shore +' + r.moved.toFixed(0) : ''}  ${r.s}s ${f.join(', ')}`);
};
// random marks in rings around the house, up to 4 km (5 cells a metre)
const pts = await page.evaluate(N => { const p = G.Walk.p, out = []; let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < N; i++) { const a = rnd() * 6.283, r = 200 + rnd() * 20000; out.push([Math.round(p.x + Math.cos(a) * r), Math.round(p.z + Math.sin(a) * r)]); } return out; }, N);
for (const [x, z] of pts) check(`mark ${x},${z}`, await page.evaluate((x, z) => TRIP(x, z), x, z));
// on a street of the town: the landing keeps off the roadway
{ const r = await page.evaluate(() => { const N = G.Town.net(); return N ? TRIP(Math.round(N.kx), Math.round(N.cz + N.a.rr + 60)) : null; });
  if (r) { check('town street', r); if (r.road) { bad++; console.log('FAIL landed on the roadway'); } } }
// out on the water: walk a ray from the house until 60 cells of water in a row
const sea = await page.evaluate(() => { const p = G.Walk.p, T = G.Walk.w.T; for (const a of [0, 1.57, 3.14, 4.71, .78, 2.35, 3.93, 5.5]) { let run = 0; for (let r = 0; r < 30000; r += 4) { const x = Math.round(p.x + Math.cos(a) * r), z = Math.round(p.z + Math.sin(a) * r); run = G.Tp.dry(T, x, z) ? 0 : run + 4; if (run >= 120) return [x, z]; } } return null; });
if (sea) { const r = await page.evaluate((x, z) => TRIP(x, z), ...sea); check('on the water', r, 26); if (r.moved < 30) { bad++; console.log('FAIL the water mark was not moved to the shore'); } }
else console.log('skip: no water found around');
// the police are after the player: nothing happens
{ const r = await page.evaluate(() => { const L = G.Law, p = G.Walk.p, x0 = p.x; L.st = 1; const ok = G.Tp.go(p.x + 900, p.z); L.st = 0; return { ok, st: G.Tp.st, same: p.x === x0 }; });
  console.log(`${!r.ok && !r.st && r.same ? 'ok  ' : 'FAIL'} wanted: refused`); if (r.ok || r.st) bad++; }
console.log(bad ? `${bad} FAILED` : 'all passed');
await browser.close(); process.exit(bad ? 1 : 0);

// Tyre prints on bare soft ground (src/game/79_grass.js, Grass.sv), in headless Chrome:
//   node tools/snow.test.mjs
// A meadow world (seed 7): the test lays a level strip of snow near the start (the ground block of each cell turned into the land's snow,
// nothing over it), drives a van along it, then a monster truck along a strip of sand. Then:
//   - the van leaves two prints in the snow: the ground under its tyres takes the pressed colour, nothing else changes (no edit);
//   - the monster truck's tyres (12 voxels of tread) leave prints at least three cells wide, wider than the van's;
//   - snow fills the prints in after GRASS.snow minutes of the world clock, sand after GRASS.sand; then no record is left.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate(() => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, { type: 'cottage', floors: 1, site: [], town: 0, biome: 'meadow', fence: 0, trees: 0, pets: 0 }); G.UIStart.setSeed(7); });
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
const res = await page.evaluate(() => {
  const W = G.Walk, L = W.w, Gr = G.Grass, GR = G.GRASS, M = G.MAT, out = {};
  const step = n => { for (let i = 0; i < n; i++) W.update(1 / 60); };
  const flush = () => { Gr.fT = 1; Gr.gT = 1; step(1); };
  const ground = (x, z) => { for (let y = 300; y > 0; y--) { const id = L.get(x, y, z); if (id && !L.soft[id] && L.transp[id] !== 2 && [M.grass, M.dirt, M.sand, M.stone, M.plain].includes(L.pm[id])) return y; } return -1; };
  // a level strip 21 wide and 110 long, open over it, 80+ cells from the start
  const s0 = L.meta.spawn; let B = null;
  for (let r = 80; r < 400 && !B; r += 6) for (let a = 0; a < 12 && !B; a++) {
    const x = Math.floor(s0.x + Math.cos(a / 12 * 6.283) * r), z = Math.floor(s0.z + Math.sin(a / 12 * 6.283) * r), g = ground(x, z); if (g < 0) continue;
    let ok = true; for (let k = -30; k <= 80 && ok; k++) for (let d = -10; d <= 10 && ok; d++) { const gg = ground(x + d, z + k); if (gg !== g) ok = false; for (let y = gg + 1; y < gg + 14 && ok; y++) { const id = L.get(x + d, y, z + k); if (id && !L.plant[id] || L.occAt(x + d, y, z + k)) ok = false; } }
    if (ok) B = { x, z, g };
  }
  if (!B) return { err: 'no level open ground' };
  const lay = id => { for (let k = -30; k <= 80; k++) for (let d = -10; d <= 10; d++) { const x = B.x + d, z = B.z + k; for (let y = B.g + 1; y < B.g + 14; y++) L.put(x, y, z, 0); L.put(x, B.g, z, id); } for (const [k, r] of [...Gr.cells]) Gr.drop(r); Gr.bare.clear(); };
  const drive = (kind, thr) => {
    const c = G.Town.build(kind, B.x + .5, B.z - 20, 0, { solo: 1, seed: 7 }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.mode = 'park'; c.v = 0; c.x = B.x + .5; c.z = B.z - 20; c.y = B.g + 1; c.yaw = 0; G.Town.place(c, 0);
    Object.assign(W.p, { x: c.x + 3, y: c.y, z: c.z, vy: 0, yaw: 0, ground: true }); G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end();
    G.Drive.tank = 1, W.joy = [0, thr]; for (let i = 0; i < 900 && c.z < B.z + 55; i++) step(1); G.Drive.tank = 1, W.joy = [0, 0]; c.v = 0; step(30); flush(); flush();
    const d = c.z - (B.z - 20); G.Drive.exit(true); G.Drive.end(); c.hid = 1; Object.assign(W.p, { x: B.x + 40, y: ground(B.x + 40, B.z) + 1, z: B.z }); return d;   // (out of the strip: the player's own footprints are not what this test counts)
  };
  // cells of the strip whose ground shows the pressed colour, per row across: the widest run
  // (wmax: the widest run the most rows have: a townsman's scooter or other traffic crossing the strip leaves a slanting track of its own)
  const prints = id => { const t = Gr.trod(L, id), H = {}; let n = 0; for (let k = 0; k < 40; k++) { let run = 0, w = 0; for (let d = -10; d <= 10; d++) { if (L.get(B.x + d, B.g, B.z + k) === t) { n++; run++; w = Math.max(w, run); } else run = 0; } if (w) H[w] = (H[w] || 0) + 1; }
    const wmax = +(Object.entries(H).sort((a, b) => b[1] - a[1])[0] || [0])[0]; return { n, wmax }; };
  const inStrip = () => [...Gr.cells.values()].filter(r => Math.abs(r.x - B.x) <= 10 && r.z >= B.z - 30 && r.z <= B.z + 80).length;   // (traffic elsewhere leaves its own)
  const mods = () => [...L.cols.values()].filter(o => o.mod).length;
  const grow = k => { G.Life.T += GR.grow * k; flush(); };
  // the van in snow
  lay(L.B.snow); const m0 = mods();
  out.snowDrove = +drive('car_van', -.6).toFixed(1); out.snow = prints(L.B.snow); out.snowMods = mods() - m0; out.snowRecs = inStrip();
  grow(GR.snow - 1 + .02); out.snowLeft = prints(L.B.snow).n; grow(1.01); out.snowBack = prints(L.B.snow).n; out.snowRecsAfter = inStrip();
  // the monster truck in sand
  lay(L.B.sand); out.sandDrove = +drive('car_monster', -.6).toFixed(1); out.sand = prints(L.B.sand);
  grow(GR.sand + .02); out.sandBack = prints(L.B.sand).n; out.sandRecsAfter = inStrip();
  // the van in sand for the width
  lay(L.B.sand); drive('car_van', -.6); out.vanSand = prints(L.B.sand);
  return out;
});
console.log(JSON.stringify(res));
await browser.close();
const fail = [];
if (res.err) fail.push(res.err);
else {
  if (!(res.snowDrove > 50)) fail.push('the van did not drive: ' + res.snowDrove);
  if (!(res.snow.n > 40)) fail.push('no prints in the snow: ' + JSON.stringify(res.snow));
  if (res.snowMods) fail.push('chunks edited: ' + res.snowMods);
  if (!(res.snowLeft > 0)) fail.push('the snow filled in too early');
  if (res.snowBack || res.snowRecsAfter) fail.push('the snow did not fill in: ' + res.snowBack + ' ' + res.snowRecsAfter);
  if (!(res.sand.n > 40) || !(res.sand.wmax >= 4)) fail.push('the monster truck left no wide prints in the sand: ' + JSON.stringify(res.sand));
  if (!(res.sand.wmax > res.vanSand.wmax)) fail.push('monster prints not wider than a van\'s: ' + res.sand.wmax + ' vs ' + res.vanSand.wmax);
  if (res.sandBack || res.sandRecsAfter) fail.push('the sand did not even out: ' + res.sandBack);
}
console.log(fail.length ? 'FAIL: ' + fail.join('; ') : 'OK');
process.exit(fail.length ? 1 : 0);

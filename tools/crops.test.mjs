// Tyre tracks in a field of sunflowers (src/game/79_grass.js), in headless Chrome:
//   node tools/crops.test.mjs
// A meadow world (seed 7): the test plants a patch of sunflowers the way the fields grow them on level ground near the start and drives a
// van through it. The van stays on
// the ground (not on top of the crop), breaks none of it for good, leaves ruts down to the ground through the tall stalks and a strip
// pressed down to one cell under its body, and no stalk stands up through the bonnet while it is in the field; the leaves and head middles that hang beside a stalk over air are no obstacle either.
// Then dense reeds 8-11 cells tall with cattail heads: the van drives through them slowly without slowing to a stop and breaks none.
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
  const W = G.Walk, L = W.w, Gr = G.Grass, M = G.MAT, p = W.p, out = {}, FF = L.ffx();
  const step = n => { for (let i = 0; i < n; i++) W.update(1 / 60); };
  const flush = () => { Gr.fT = 1; Gr.gT = 1; step(1); };
  const ground = (x, z) => { for (let y = 300; y > 0; y--) { const id = L.get(x, y, z); if (id && !L.soft[id] && L.transp[id] !== 2 && [M.grass, M.dirt, M.sand, M.stone].includes(L.pm[id])) return y; } return -1; };
  const c = G.Town.build('car_van', L.meta.spawn.x, L.meta.spawn.z, 0, { solo: 1, seed: 7 }), hl = Math.ceil(c.units[0].len / 2), hw = Math.ceil(c.units[0].wid / 2);
  // a patch of sunflowers as the field generator makes them (32_land.js, crop 3: every third cell a stalk of 5-6, a head over it, a leaf
  // sticking out beside the stalk two or three cells up, now and then the brown middle of the head beside it), written into the land data
  // on level open ground near the start: the fields themselves lie wherever the farmland of the seed is
  const s0 = L.meta.spawn, B0 = L.B; let B = null;
  for (let r = 80; r < 400 && !B; r += 6) for (let a = 0; a < 12 && !B; a++) {
    const x = Math.floor(s0.x + Math.cos(a / 12 * 6.283) * r), z = Math.floor(s0.z + Math.sin(a / 12 * 6.283) * r), g = ground(x, z); if (g < 0) continue;
    let ok = true; for (let k = -2 * hl - 8; k <= 40 && ok; k++) for (let d = -hw - 2; d <= hw + 2 && ok; d++) { const gg = ground(x + d, z + k); if (gg !== g) ok = false; for (let y = gg + 1; y < gg + 12 && ok; y++) { const id = L.get(x + d, y, z + k); if (id && !L.plant[id] || L.occAt(x + d, y, z + k)) ok = false; } }
    if (ok) B = { x, z, g };
  }
  if (!B) return { err: 'no level open ground' };
  let n = 0;
  for (let z = B.z - 1; z < B.z + 30; z++) for (let x = B.x - hw - 2; x <= B.x + hw + 2; x++) for (let y = B.g + 1; y < B.g + 12; y++) L.put(x, y, z, 0);
  for (let z = B.z; z < B.z + 30; z++) for (let x = B.x - hw - 1; x <= B.x + hw + 1; x++) {
    if (x % 3 || (z + (x & 1)) % 3) continue; const r = Math.abs(Math.sin(x * 12.9898 + z * 78.233)), hh = 5 + (x + z & 1), h = B.g + 1;
    for (let j = 0; j < hh; j++) L.put(x, h + j, z, B0.stem); L.put(x, h + hh, z, FF.sun); L.put(x + 1, h + 2 + (z & 1), z, B0.tuft); if (r < .5) L.put(x, h + hh, z - 1, FF.sunc); n++;
  }
  B.n = n;
  out.at = [B.x, B.z, B.n]; const mods0 = [...L.cols.values()].filter(o => o.mod).length;
  c.x = B.x + .5; c.z = B.z - hl - 4; c.y = B.g + 1; if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); c.mode = 'park'; c.v = 0; G.Town.place(c, 0);
  Object.assign(p, { x: c.x + 3, y: c.y, z: c.z, vy: 0, yaw: 0, ground: true }); G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end();
  // once the whole van is in the field (and again where it stops): no plant stands higher than the body leaves inside the van's outline,
  // nothing pokes up through the bonnet (the bumper presses the crop before the wheels get there)
  const u0 = c.units[0], keep = Math.max(...Gr.wheels(u0).map(w => w[2])), poke = () => { flush(); let k = 0;
    for (let z = Math.ceil(c.z - u0.len / 2); z < c.z + u0.len / 2; z++) for (let x = Math.ceil(c.x - u0.wid / 2); x < c.x + u0.wid / 2; x++) for (let y = B.g + 1 + keep; y < B.g + 12; y++) if (L.plant[L.get(x, y, z)]) k++;
    return k; };
  out.poke = [];
  const ys = []; G.Drive.tank = 1, W.joy = [0, -.6]; for (let i = 0; i < 400 && c.z < B.z + 30; i++) { step(1); if (!out.poke.length && c.z > B.z + u0.len / 2 + 2) out.poke.push(poke()); if (i % 10 === 0) ys.push(+(c.y - ground(Math.floor(c.x), Math.floor(c.z))).toFixed(1)); if (i % 40 === 0) (out.vs = out.vs || []).push([+c.v.toFixed(1), +(c.z - B.z).toFixed(1), c.blk || "", G.Drive.halt]); } G.Drive.tank = 1, W.joy = [0, 0]; c.v = 0; step(30); flush(); out.poke.push(poke());
  out.drove = c.z - B.z + hl + 4; out.ys = ys; out.mods = [...L.cols.values()].filter(o => o.mod).length - mods0;
  const R = [...Gr.cells.values()].filter(r => r.ap && r.z >= B.z && r.z < B.z + 30);
  out.tall = R.filter(r => r.ids.length >= 5).length; out.flat = R.filter(r => r.ids.length >= 5 && !r.c).every(r => { for (let i = 0; i < r.ids.length; i++) if (L.get(r.x, r.gy + 1 + i, r.z)) return false; return true; });
  out.under = R.filter(r => r.ids.length >= 5 && r.c === 1).length;
  // a sunflower's leaf beside its stalk and the middle of its head are no obstacle either
  let side = 0, sideOk = 0; for (let z = B.z; z < B.z + 30; z++) for (let x = B.x - hw - 1; x <= B.x + hw + 1; x++) for (let y = B.g + 2; y < B.g + 9; y++) { const id = L.get(x, y, z); if ((id === L.ffx().sunc || id === L.B.tuft) && !L.get(x, y - 1, z)) { side++; if (!L.solid(x, y, z)) sideOk++; } }
  out.side = [side, sideOk]; out.solidAt = []; for (let z = B.z - 1; z < B.z + 30; z++) for (let x = B.x - hw - 2; x <= B.x + hw + 2; x++) for (let y = B.g + 1; y < B.g + 12; y++) if (L.get(x, y, z) && L.solid(x, y, z) && out.solidAt.length < 5) out.solidAt.push([x - B.x, y - B.g, z - B.z, L.get(x, y, z), L.get(x, y - 1, z)]);
  // then reeds and cattails as dense as on a river bank, taller than a wheel lays down in one go (10 cells, a brown head on top): the van,
  // slow this time, goes through them too and breaks none of them
  for (const [k, r] of [...Gr.cells]) if (r.z >= B.z - 1 && r.z < B.z + 30) { Gr.cells.delete(k); }
  for (let z = B.z - 1; z < B.z + 30; z++) for (let x = B.x - hw - 2; x <= B.x + hw + 2; x++) for (let y = B.g + 1; y < B.g + 14; y++) L.put(x, y, z, 0);
  let nr = 0; for (let z = B.z; z < B.z + 30; z++) for (let x = B.x - hw - 1; x <= B.x + hw + 1; x++) {
    if ((x + 2 * z) % 3 === 0) continue; const hh = 8 + ((x * 7 + z * 13) & 3); for (let j = 0; j < hh; j++) L.put(x, B.g + 1 + j, z, B0.reed); if ((x + z) & 1) L.put(x, B.g + 1 + hh, z, B0.cat); nr++;
  }
  const mods1 = [...L.cols.values()].filter(o => o.mod).length;
  c.x = B.x + .5; c.z = B.z - hl - 4; c.y = B.g + 1; c.v = 0; c.yaw = 0; G.Town.place(c, 0);
  G.Drive.tank = 1, W.joy = [0, -.3]; let vmin = 9; for (let i = 0; i < 900 && c.z < B.z + 30; i++) { step(1); if (i > 60 && c.z > B.z - hl && c.z < B.z + 20) vmin = Math.min(vmin, Math.abs(c.v)); }
  G.Drive.tank = 1, W.joy = [0, 0];
  let solid = 0; L.veh = 1; for (let z = B.z; z < B.z + 30; z++) for (let x = B.x - hw - 1; x <= B.x + hw + 1; x++) for (let y = B.g + 1; y < B.g + 13; y++) if (L.get(x, y, z) && L.solid(x, y, z)) solid++; L.veh = 0;
  out.reed = { n: nr, drove: +(c.z - B.z + hl + 4).toFixed(1), vmin: +vmin.toFixed(2), mods: [...L.cols.values()].filter(o => o.mod).length - mods1, solid };
  return out;
});
console.log(JSON.stringify(res));
await browser.close();
const fail = [];
if (res.err) fail.push(res.err);
else {
  if (!(res.drove > 40)) fail.push('the van did not drive through: ' + res.drove);
  if (res.ys.some(y => y > 1.6)) fail.push('the van rode over the crop: ' + res.ys);
  if (res.mods) fail.push('chunks edited (the crop broke): ' + res.mods);
  if (!(res.tall > 10) || !res.flat) fail.push('no ruts in the sunflowers: ' + res.tall);
  if (!(res.under > 3)) fail.push('nothing pressed down under the body: ' + res.under);
  if (res.poke.length < 2 || res.poke.some(k => k)) fail.push('plants stand up through the body: ' + res.poke);
  if (!(res.side[0] > 0) || res.side[1] !== res.side[0]) fail.push('side leaves solid: ' + res.side);
  const R = res.reed;
  if (!(R.drove > 40) || !(R.vmin > .5)) fail.push('the van stuck in the reeds: ' + JSON.stringify(R));
  if (R.mods) fail.push('reeds broke like a wall: ' + R.mods);
  if (R.solid) fail.push('reeds solid for a vehicle: ' + R.solid);
}
console.log(fail.length ? 'FAIL: ' + fail.join('; ') : 'OK');
process.exit(fail.length ? 1 : 0);

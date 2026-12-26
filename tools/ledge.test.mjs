// A vehicle never stays hung up over the ground: node tools/ledge.test.mjs. Rule of docs/ARCHITECTURE.md "Out of what it is in by the
// shortest way, and down to its wheels". The physics lifted a car that was caught in something straight up until it was free: one pressed
// into the foot of a monument rose 13 cells to the first ledge that carried its tail and stayed there for good, the wheels in the air
// (law:e: the patrol car with the arrested player on board).
// 1. the tail of a car in the foot of a tower with ledges: put out beside it, on the ground;
// 2. blocks through a car on open ground, lower than a step or two: it stands on them, where it was (no jump to the side);
// 3. a car that hangs by its nose, its tail, its middle or a side on something 13 cells up slides off and stands on its wheels; nobody
//    works its pedals.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await undrawn(page); await page.setViewport({ width: 900, height: 600 });
  await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
  const ev = js => page.evaluate(js), until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  const find = () => ev(`(() => { const W = G.Walk, w = W.w; G.Bake.soft = make => make(); G.Town.update = () => {}; let at = null;
    window.gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.solid(x, y - 1, z)) y--; return y; };
    const flat = (x, z, y) => { for (let k = -20; k <= 20; k++) for (let i = -20; i <= 20; i++) { if (Math.abs(gy(x + i, z + k) - y) > 1) return false; for (let Y = y + 1; Y < y + 24; Y += 2) if (w.solid(x + i, Y, z + k)) return false; } return true; };
    for (let r = 20; r < 200 && !at; r += 4) for (let a = 0; a < 32 && !at; a++) { const x = Math.round(8 + r * Math.cos(a * Math.PI / 16)), z = Math.round(8 + r * Math.sin(a * Math.PI / 16)); if (G.Town.loaded(x - 20, z - 20) && G.Town.loaded(x + 20, z + 20) && flat(x, z, gy(x, z))) at = [x, z, gy(x, z)]; }
    window.AT = at; if (!at) return null; G.Town.cars = G.Town.cars.filter(c => Math.hypot(c.x - at[0], c.z - at[1]) > 60); const id = window.ID = w.get(at[0], at[2] - 1, at[1]);
    window.box = (x0, x1, y0, y1, z0, z1, on) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) w.set(at[0] + x, at[2] + y, at[1] + z, on ? id : 0); };
    window.car = dy => { const c = G.Town.build('car', at[0] + .5, at[1] + .5, 0, { solo: 1, seed: 9 }); if (G.Town.cars.indexOf(c) < 0) G.Town.cars.push(c); Object.assign(c, { y: at[2] + dy, mode: 'back', dir: 1, v: 0, edge: false, empty: true, tilt: 0, bank: 0, vy: 0, sg: null }); G.Town.place(c, 0); return c; };
    window.gone = c => G.Town.cars.splice(G.Town.cars.indexOf(c), 1);
    window.go = (c, s) => { for (let i = 0; i < s * 30; i++) G.Drive.phys(c, 0, 0, 1 / 30); return { y: +(c.y - gy(Math.floor(c.x), Math.floor(c.z))).toFixed(2), off: +Math.hypot(c.x - at[0] - .5, c.z - at[1] - .5).toFixed(1), air: +(c.air || 0).toFixed(1), vy: +(c.vy || 0).toFixed(1), stuck: G.Drive.buried(c, c.x, c.z, c.yaw, 1) }; };
    return at; })()`);
  let at = null; for (let i = 0; i < 60 && !(at = await find()); i++) await sleep(1000);   // (the land round the home comes in a while)
  assert.ok(at, 'open flat ground near the home');
  const down = (r, t) => assert.ok(Math.abs(r.y) < 1.5 && r.air < .3 && !r.stuck, t + ' ' + JSON.stringify(r));

  // 1. a tower with ledges behind the car, its foot in the tail
  const foot = await ev(`(() => { box(-3, 3, 0, 12, -14, -9, 1); box(-1, 1, 13, 20, -13, -11, 1); const c = car(0), was = G.Drive.buried(c, c.x, c.z, c.yaw, 1), r = go(c, 1.5); r.was = was; gone(c); box(-3, 3, 0, 20, -14, -9, 0); return r; })()`);
  assert.ok(foot.was, 'the tail is in the foot of the tower'); down(foot, 'a car with its tail in the foot of a tower is put out beside it, on the ground:'); assert.ok(foot.off < 9, 'by a short way: ' + JSON.stringify(foot));
  pass('a car caught in the foot of a tower stands beside it: ' + JSON.stringify(foot));

  // 2. three layers of blocks through the car
  const low = await ev(`(() => { const c = car(0); box(-6, 6, 0, 2, -14, 14, 1); const r = go(c, 1.5); r.up = +(c.y - AT[2]).toFixed(1); gone(c); box(-6, 6, 0, 2, -14, 14, 0); return r; })()`);
  assert.ok(!low.stuck && low.off < 1 && Math.abs(low.up - 3) < 1, 'it stands on blocks that came under it, where it was: ' + JSON.stringify(low));
  pass('blocks a step or two high under a car: it stands on them ' + JSON.stringify(low));

  // 3. hung up 13 cells over the ground
  for (const [name, b] of [['its tail', [-3, 3, -13, -8]], ['its nose', [-3, 3, 8, 13]], ['its middle', [-1, 1, -1, 1]], ['its left side', [3, 9, -2, 2]], ['a mast under it', [0, 0, 2, 2]]]) {
    const r = await ev(`(() => { const [x0, x1, z0, z1] = ${JSON.stringify(b)}; box(x0, x1, 0, 12, z0, z1, 1); const c = car(13), a = go(c, .5), r = go(c, 8); r.hung = a.y; gone(c); box(x0, x1, 0, 12, z0, z1, 0); return r; })()`);
    down(r, 'a car hung by ' + name + ' comes down onto its wheels:'); assert.ok(r.off < 26, 'and lies near: ' + JSON.stringify(r));
    pass(`hung by ${name}: down on its wheels ${JSON.stringify(r)}`);
  }
  assert.deepEqual(errs, [], 'no errors');
  console.log(`✅ ${ok} checks passed`);
} finally { await browser.close(); }

// What gives way to a body does not hold the eye (Land.eyeRay, Land.yields, Land.stem), in headless Chrome:
//   node tools/eyeway.test.mjs      (HTML=<page>: another build)
//  1. a walk through the reeds and flowers of a pond into a field with the camera behind the back: it stays as far off as it is set. A ray that took the stalks
//     for walls pulled it to the neck of the player and let it go again several times in ten seconds;
//  2. a wall still holds it: the same camera, a wall of stone three cells behind the back;
//  3. a walk through glowing flowers of a wood (a pale stem of mushroom flesh, a glow on it): the feet stay on the ground. The stems were
//     steps to climb, each of them a hop of the eye;
//  4. the flowers walked over lie down whole, grow back with their heads on (no stem alone stands up in the way) and end as they were.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(), errs = []; await page.setViewport({ width: 390, height: 300 }); page.on('pageerror', e => errs.push(e.message));
await undrawn(page); await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 300 }); await sleep(1500);
await page.evaluate(() => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, { type: 'cottage', site: [], biome: 'meadow', trees: 2, town: 1, lot: 5, area: 3 }); G.UIStart.setSeed(323441721); });
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 500 });
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 300 }); await sleep(1000);
await page.evaluate(() => {
  const W = G.Walk, w = W.w, p = W.p, cam = { eye: [0, 0, 0], f: [0, 0, 0], fov: W.cam.fov, near: W.cam.near };
  window.go = async (x, z, yaw, zoom) => {
    if (p.fly) W.act('fly'); Object.assign(p, { x, z, y: w.T.at(x, z) + 3, vy: 0, yaw, pitch: -.15 }); W.setZoom(zoom); const t = performance.now();
    do { w.update(p.x, p.y, p.z, 100, 0, 1); await new Promise(r => setTimeout(r, 0)); } while (!w._idle && performance.now() - t < 20000); W.joy[0] = W.joy[1] = 0; for (let i = 0; i < 120; i++) { W.update(1 / 60); eye(); }
  };
  window.eye = () => { const c = Math.cos(p.pitch); cam.eye = [p.x, W.eyeY, p.z]; cam.f = [c * Math.sin(p.yaw), Math.sin(p.pitch), c * Math.cos(p.yaw)]; W.third(cam, 1 / 60); return W.tpD; };
  const low = id => w.plant[id] || id === w.B.dot || w.transp[id] === 2;
  window.ground0 = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 8, id; for (; y > 0 && (!(id = w.get(x, y, z)) || low(id)); y--); return y + 1; };
  window.walk = (n, f) => { for (let i = 0; i < n; i++) { W.joy[0] = 0; W.joy[1] = -1; W.update(1 / 60); f(eye()); } W.joy[1] = 0; };
});
const reeds = await page.evaluate(async () => {
  const p = G.Walk.p, w = G.Walk.w, D = []; await go(30, -386, .7, .4); const x0 = p.x, z0 = p.z; let stalks = 0;
  walk(600, d => { D.push(d); if (w.plant[w.get(Math.floor(p.x), Math.floor(p.y) + 2, Math.floor(p.z))]) stalks++; });
  let jumps = 0; for (let i = 1; i < D.length; i++) if (D[i] < D[i - 1] - 1) jumps++; return { went: Math.hypot(p.x - x0, p.z - z0), min: Math.min(...D), max: Math.max(...D), jumps, stalks };
});
console.log('  reeds', JSON.stringify(reeds));
ok(reeds.went > 100 && reeds.stalks > 60, 'the way goes through tall plants'); ok(!reeds.jumps && reeds.min > reeds.max - .5, `the camera keeps its distance among them (${reeds.min.toFixed(1)} to ${reeds.max.toFixed(1)}, ${reeds.jumps} jumps)`);
const wall = await page.evaluate(() => {
  const p = G.Walk.p, w = G.Walk.w, g = Math.floor(p.y), fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), was = [];
  for (let s = -8; s <= 8; s++) for (const b of [4, 5]) for (let y = g; y < g + 22; y++) { const c = [Math.floor(p.x - fx * b + fz * s), y, Math.floor(p.z - fz * b - fx * s)]; was.push([...c, w.get(...c)]); w.set(...c, w.B.stone); }
  let d = 0; for (let i = 0; i < 30; i++) d = eye(); for (const c of was.reverse()) w.set(...c); return d;
});
ok(wall < 6, `a wall behind the back holds it (${wall.toFixed(1)})`);
const wood = await page.evaluate(async () => {
  const W = G.Walk, p = W.p, w = W.w, dot = w.B.dot, bio = G.MAT.biolum, Gr = G.Grass;
  // a wood with glowing flowers: the first column of the land with many of them (the places move with the generator)
  let at = null; for (let k = 0; k < 1600 && !at; k++) { const cx = 60 - 3 * (k / 40 | 0), cz = 3 * (k % 40) - 60; w.sg = 1; w.col(cx, cz); w.sg = 0; let n = 0;
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { const X = cx * 16 + x, Z = cz * 16 + z, g = Math.floor(w.T.at(X, Z)); for (let y = g - 2; y < g + 4; y++) if (w.get(X, y, Z) === dot && w.pm[w.get(X, y + 1, Z)] === bio) n++; } if (n > 22) at = [cx * 16 + 8, cz * 16 + 8]; }
  if (!at) return null; await go(...at, 0, 0);
  const flower = (x, z) => { const g = Math.floor(w.T.at(x, z)); for (let y = g - 2; y < g + 4; y++) if (w.get(x, y, z) === dot) { let a = y; while (w.get(x, a, z) === dot) a++; return a - y < 4 && w.pm[w.get(x, a, z)] === bio && !w.get(x, a + 1, z) ? [y, a] : null; } return null; };
  // the way of 24 cells along +z with the most flowers under the feet, on ground a body steps over, nothing else in the way
  let best = null, n0 = 0;
  for (let X = at[0] - 40; X < at[0] + 40; X++) for (let Z = at[1] - 44; Z < at[1] + 24; Z += 4) {
    let n = 0, free = true, q = null;
    for (let k = -2; k < 26 && free; k++) { const g = ground0(X, Z + k); if (q != null && Math.abs(g - q) > 1) free = false; q = g; for (let d = -2; d <= 2 && free; d++) { if (Math.abs(ground0(X + d, Z + k) - g) > 1) free = false; else if (flower(X + d, Z + k)) n++; } }
    if (free && n > n0) { n0 = n; best = [X, Z, ground0(X, Z)]; }
  }
  if (!best) return null; const [X, Z, g] = best; Gr.heal(); const cells = () => { const o = []; for (let z = Z - 4; z < Z + 34; z++) for (let x = X - 4; x <= X + 4; x++) for (let y = g - 8; y < g + 14; y++) o.push(w.get(x, y, z)); return o; };
  const was = cells(), stumps = () => { let n = 0; for (let z = Z - 4; z < Z + 34; z++) for (let x = X - 4; x <= X + 4; x++) for (let y = g - 8; y < g + 14; y++) if (w.get(x, y, z) === dot && !w.get(x, y + 1, z)) n++; return n; }, st0 = stumps();
  Object.assign(p, { x: X + .5, y: g + 1, z: Z - 1, vy: 0, yaw: 0, ground: true }); W.eyeY = g + 7; W.setZoom(0); let hop = 0, top = 0; for (let i = 0; i < 30; i++) W.update(1 / 60);
  for (let i = 0; i < 400 && p.z < Z + 24; i++) { W.joy[0] = 0; W.joy[1] = -.6; W.update(1 / 60); let q = 0; for (let x = Math.floor(p.x - .8); x <= p.x + .8; x++) for (let z = Math.floor(p.z - .8); z <= p.z + .8; z++) q = Math.max(q, ground0(x, z)); const h = p.ground ? p.y - q : 0; if (h > .01) hop++; top = Math.max(top, h); } W.joy[1] = 0;
  const went = p.z - Z; Object.assign(p, { x: X + 40.5, z: Z - 30, y: w.T.at(X + 40, Z - 30) + 2 }); for (let i = 0; i < 60; i++) W.update(1 / 60);
  let lay = 0; const trod = cells(); for (let i = 0; i < was.length; i++) if (was[i] === dot && trod[i] !== dot) lay++; const st = [stumps() - st0];
  const downs = () => { const c = cells(); let n = 0; for (let i = 0; i < was.length; i++) if (was[i] === dot && c[i] !== dot) n++; return n; }, left = [];
  for (let k = 0; k < 6; k++) { G.Life.T += G.GRASS.grow; for (let i = 0; i < 90; i++) W.update(1 / 60); st.push(stumps() - st0); left.push(downs()); }
  Gr.heal(); const end = cells(); let diff = 0; for (let i = 0; i < was.length; i++) if (was[i] !== end[i]) diff++;
  return { best, flowers: n0, went, hop, top, lay, left, st, diff };
});
console.log('  wood', JSON.stringify(wood));
if (wood) {
  ok(wood.flowers > 5 && wood.went > 20, 'the way goes through the flowers'); ok(!wood.hop, `the feet stay on the ground among the flowers (${wood.hop} frames up to ${wood.top.toFixed(1)} cells over it)`);
  ok(wood.lay > 2 && !wood.left[5] && wood.st.every(n => n <= 0), `the flowers walked over lie down and grow back with their heads on (${wood.lay} cells of stems down, stems alone: ${wood.st})`); ok(!wood.diff, 'and end as they were');
} else ok(false, 'no flowers found');
ok(!errs.length, 'no errors ' + errs.slice(0, 2)); await browser.close(); console.log(fails ? `eyeway: ${fails} failed` : 'eyeway ok'); process.exit(fails ? 1 : 0);

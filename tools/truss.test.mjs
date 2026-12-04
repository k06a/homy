// No driver takes its vehicle into the blocks (src/game/71_occ.js Occ.keep, docs/ARCHITECTURE.md "Nothing is inside anything").
//   node tools/truss.test.mjs        (SEED=…; IDX=path/to/index.html to run an older build)
// A taxi went into the green girders of a steel truss bridge (seed 20261129, build 466): its own guard against houses looked at the
// middle 70 % of its width only, and a body already inside was not looked at at all. Checked here on the nearest truss bridge:
//  1. the taxi's guard (Taxi.core) sees the girders as soon as the body itself does (Occ.solid, every column of the model): poses across
//     the deck, along the road and turned 20° to it;
//  2. a taxi pushed toward the girders (going round something on its right, the shift forced, its look ahead blinded) never has its
//     body in them: the guard holds it;
//  3. any vehicle moved by somebody else (a works truck, moved by its crew's code, mode 'fix'; a car of the traffic) into the girders is
//     put back by the shared guard at the end of Town.update (Occ.keep), and the overlap scan (Occ.scan) sees ghosts too.
//     What the guard notes about the block that stopped it never lands in a field of the physics (c.bw is the roll rate of the springs:
//     a block written there made the pose of a held car not a number on its next frame).
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261129), IDX = process.env.IDX || path.join(ROOT, 'index.html');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
let perr = 0; page.on('pageerror', e => { perr++; console.log('[pageerror]', e.message); });
await page.goto('file://' + IDX); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, TOWN, SEED);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(2000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready() && G.Town.it("car_taxi")', { timeout: 0, polling: 500 }); await sleep(2000);
const r = await page.evaluate(async () => {
  const { Walk, Town, Taxi, Navi, Occ, Span, Drive, RNG } = G, w = Walk.w, T = w.T, p = Walk.p, out = { miss: [], drive: null, moved: [] };
  const B = Span.find(T, p.x, p.z, 4000, 3).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!B) return { err: 'no truss bridge within 4 km' };
  const R = B.r, m = (B.sp.i0 + B.sp.i1) >> 1, dx = R.px[m + 1] - R.px[m - 1], dz = R.pz[m + 1] - R.pz[m - 1], d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, ry = Math.atan2(ux, uz);
  const nx = Math.cos(ry), nz = -Math.sin(ry);   // to the right of the way (Taxi: x + cos(yaw)·lo)
  const X0 = R.px[m], Z0 = R.pz[m]; out.at = [Math.round(X0), Math.round(Z0)]; out.w = R.w;
  p.fly = true; p.x = X0; p.z = Z0; p.y = B.y + 30;
  for (let t = performance.now(); performance.now() - t < 90000;) { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); if (w._idle && Town.loaded(X0 + nx * 20, Z0 + nz * 20) && Town.loaded(X0 + ux * 40, Z0 + uz * 40) && Town.loaded(X0 - ux * 40, Z0 - uz * 40)) break; await new Promise(r => setTimeout(r, 0)); }
  const gnd = (x, z) => G.Ground.road(x, z);
  const taxi = () => { const c = Town.build('car_taxi', X0, Z0, ry, { R: RNG(5), seed: 5, solo: true, col: '#f2c230' }); Object.assign(c, { mode: 'taxi', ghost: true, v: 0, edge: false, dir: 1, empty: false, hid: 0 }); c.x = X0; c.z = Z0; c.yaw = ry; c.y = gnd(X0, Z0); c.tilt = 0; Town.place(c, 0); return c; };
  // 1. the guard and the body agree, across the deck
  { const c = taxi(), y = c.y;
    for (const a of [0, .35, -.35]) { let fine = null, core = null;
      for (let o = 0; o <= R.w + 4 && (fine == null || core == null); o += .1) { const x = X0 + nx * o, z = Z0 + nz * o;
        if (fine == null && Occ.solid(c, x, z, ry + a, { fine: 1, soft: 1 })) fine = o; if (core == null && Taxi.core(c, x, z, ry + a, y, 0)) core = o; }
      out.miss.push({ turn: a, body: fine, guard: core }); } }
  // 2. a taxi going round something on the right, the shift forced toward the girders
  { Taxi.drop && Taxi.car && Taxi.drop(); const c = taxi(); Town.cars.push(c); Taxi.car = c; Taxi.st = 3; c.v = 8; c.lo = R.w - c.wid / 2 - 3;
    const l = Navi.line([[X0 - ux * 40, Z0 - uz * 40], [X0 + ux * 120, Z0 + uz * 120]]), L = c.lg = { k: 'go', l, s: 40, V: 30, o: [X0 - ux * 40, Z0 - uz * 40] };
    let n = 0, deep = 0, held = 0, side = 0; const ahead = Town.ahead; Town.ahead = () => 1e9;   // a look ahead that misses the girders: only the guard is left
    try {
    for (let f = 0; f < 240; f++) { c.rnd = { o: R.w + 6, s: L.s + 200 }; c.wt = 0; c.v = Math.max(c.v, 6); const q = Occ.pose && Occ.pose(c); Taxi.drive0(c, 1 / 30); if (Occ.keep) Occ.keep(c, q, 1 / 30);   // (as Town.update does after every driver; an older build has no shared guard) held += c.hit ? 1 : 0;
      side = Math.max(side, (c.x - X0) * nx + (c.z - Z0) * nz); if (Occ.solid(c, c.x, c.z, c.yaw, { soft: 1 })) n++; let k = 0; for (let o = 0; o < 3 && Occ.solid(c, c.x - nx * o * .5, c.z - nz * o * .5, c.yaw, { fine: 1, soft: 1 }); o++) k = o + 1; deep = Math.max(deep, k * .5); }
    } finally { Town.ahead = ahead; }
    out.drive = { inBlocks: n, deep, held, side: +side.toFixed(2) };
    Taxi.drop(); }
  // 3. moved by somebody else, through Town.update: a works truck (mode 'fix') and a car of the traffic ('lane'), 0.2 cells a frame to the right
  for (const mode of ['fix', 'park']) {
    const c = taxi(); c.mode = mode; c.still = mode === 'park'; c.empty = true; Town.cars.push(c); let n = 0;
    for (let f = 0; f < 200; f++) { c.x += nx * .2; c.z += nz * .2; Walk.update(1 / 60); p.x = X0; p.z = Z0; p.y = B.y + 30; if (Occ.solid(c, c.x, c.z, c.yaw, { soft: 1 })) n++; }
    const seen = Occ.scan({ x: c.x, z: c.z }, 30).filter(v => v.a && v.a.startsWith(c.units[0].id)).length;
    out.moved.push({ mode, inBlocks: n, side: +((c.x - X0) * nx + (c.z - Z0) * nz).toFixed(2), scan: seen, held: Occ.held > 0, roll: c.bw == null ? 'number' : typeof c.bw, pose: Number.isFinite(c.x + c.y + c.z + c.yaw + (c.tilt || 0) + (c.bank || 0)) });
    // the scan sees a ghost in blocks: put it there by hand
    c.ghost = true; c.x = X0 + nx * (R.w + 1); c.z = Z0 + nz * (R.w + 1); Town.place(c, 0); out.moved.at(-1).ghostSeen = Occ.scan({ x: c.x, z: c.z }, 30).some(v => v.a && v.a.startsWith(c.units[0].id));
    Town.cars.splice(Town.cars.indexOf(c), 1);
  }
  return out;
}).catch(e => ({ err: e.message }));
const f = [];
if (r.err) f.push(r.err);
else {
  for (const q of r.miss) if (q.body != null && (q.guard == null || q.guard > q.body + .5)) f.push(`guard sees the girders ${q.guard == null ? 'never' : (q.guard - q.body).toFixed(1) + ' cells later'} than the body touches them (turned ${q.turn})`);
  if (r.drive.inBlocks || r.drive.deep > .5) f.push(`the taxi going round drove its body into the girders (${r.drive.inBlocks} frames, ${r.drive.deep} cells deep)`);
  for (const q of r.moved) { if (q.inBlocks) f.push(`a '${q.mode}' vehicle moved into the girders stayed there ${q.inBlocks} frames`); if (!q.ghostSeen) f.push(`the scan does not see a ghost '${q.mode}' vehicle in the girders`);
    if (q.roll !== 'number' || !q.pose) f.push(`a '${q.mode}' vehicle held by the guard has springs or a pose that are not numbers (the roll rate c.bw is a ${q.roll}: the guard wrote the block that stopped it there)`); }
}
if (perr) f.push(perr + ' page errors');
console.log(JSON.stringify(r));
console.log(f.length ? '✗ ' + f.join('\n✗ ') : `✓ no driver into the truss: bridge at ${r.at}, guard = body (${r.miss.map(q => (q.guard ?? -1).toFixed(1) + '/' + (q.body ?? -1).toFixed(1)).join(', ')}), the taxi going round kept ${r.drive.side} cells right of the middle at most`);
await browser.close(); process.exit(f.length ? 1 : 0);

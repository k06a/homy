// One physics for every vehicle (73_pilot.js): the drivers of the traffic work the pedals and the wheel, the physics moves the cars.
//   node tools/pilot.test.mjs                 SEEDS=20261139,777 SEC=40 node tools/pilot.test.mjs
// For every world: a new game in a town house; at a few watch points (the house on the home street, the junction with the road to town,
// the avenue in town) the land around is loaded and the traffic alone (Town.update) runs for SEC seconds of game time, and then the same
// with the physics switched off (Pilot.R = 0) for the cost. Measured over the cars near the watcher:
//   phy — the share of car frames driven through the physics; dev — how far a car got from its way (max, cells); lap — frames where two
//   vehicles overlap; bur — frames where a car is in the blocks; v — the mean speed of the cars in the physics on the roads, not at a stop or in a car park (the traffic flows);
//   ms — Town.update per frame with the physics and without.
// Fails on overlaps or cars in the blocks, a car more than 7 cells (more than a lane) off its way, no car in the physics at all, or standing traffic.
import { undrawn } from './undrawn.mjs';
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEEDS = (process.env.SEEDS || '20261139,777').split(',').map(Number), SEC = +(process.env.SEC || 40);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
let bad = 0, phyAll = 0;
for (const seed of SEEDS) {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage(); await undrawn(page); await page.setViewport({ width: 400, height: 300 });
  page.on('pageerror', e => { console.log('[pageerror]', e.message); bad = 1; });
  await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
  await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, TOWN, seed);
  await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
  await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
  await page.evaluate(() => { G.Bake.soft = make => make(); });   // the traffic runs inside one call, where no worker can answer: a car is made at once (else none came on a slow machine)
  const pts = await page.evaluate(() => { const p = G.Walk.p, N = G.Town.net(), out = [['house', p.x, p.z]]; if (N) out.push(['junction', N.kx, (N.zo + N.zi) / 2], ['avenue', N.kx, N.cz + N.a.rr + 60]); return out; });
  for (const [name, x, z] of pts) {
    // the land around the watcher is made by the workers of the game while it runs: wait until it is there
    await page.evaluate((x, z) => { const W = G.Walk, w = W.w, p = W.p; W.keep = [x, z]; p.x = x; p.z = z; p.y = w.T.at(Math.floor(x), Math.floor(z)) + 30; p.fly = true; p.vy = 0; }, x, z);
    await page.waitForFunction((x, z) => { const T = G.Town, p = G.Walk.p; p.x = x; p.z = z; p.vy = 0; let n = 0; for (let a = 0; a < 16; a++) for (const d of [40, 90, 140]) n += T.loaded(x + Math.cos(a / 16 * 6.283) * d, z + Math.sin(a / 16 * 6.283) * d); return n >= 44; }, { timeout: process.env.GITHUB_ACTIONS ? 480000 : 120000, polling: 500 }, x, z).catch(() => console.log('  (the land did not load in time)'));
    const r = await page.evaluate((x, z, SEC) => {
      const W = G.Walk, T = G.Town, D = G.Drive, Pi = G.Pilot, w = W.w, p = W.p;
      const run = (R, n) => {
        Pi.R = R; const dt = 1 / 30, S = { f: 0, near: 0, phy: 0, mv: 0, dev: 0, lap: 0, bur: 0, vs: 0, ms: 0, who: '' };
        for (let i = 0; i < n; i++) {
          const a = performance.now(); T.update(dt, p); S.ms += performance.now() - a; S.f++;
          const near = T.cars.filter(c => Math.hypot(c.x - p.x, c.z - p.z) < 180 && c.mode !== 'park');
          for (const c of near) {
            S.near++; if (!c.phy) continue; S.phy++; if (!(c.route && (c.route.at || c.route.path.vm[c.route.s | 0] < 12))) { S.mv++; S.vs += Math.abs(c.v); }   // (a car at its stop, or creeping about a car park, is not the traffic)
            let d = 0;
            if (c.mode === 'route' && c.route) { const q = Pi.arr(c.route.path).at(c.route.s); d = Math.hypot(q[0] - c.x, q[1] - c.z); }
            else if (c.mode === 'lane') d = Math.abs(c.z - G.dbg.ROAD.ln[c.dir]) * (c.edge ? 0 : 1);
            if (d > S.dev) { S.dev = d; S.who = c.kind + ' ' + c.mode; if (c.route) { const W = Pi.arr(c.route.path), s = c.route.s, y = k => W.at(s + k)[2], bend = Math.abs(((y(8) - y(-8) + 9.42) % 6.283) - 3.14) / 16; S.who += ` v ${c.v.toFixed(1)} R ${(1 / Math.max(bend, 1e-3)).toFixed(0)} rmin ${G.Kin.rmin(c).toFixed(1)} vm ${c.route.path.vm[s | 0].toFixed(0)} wa ${(c.wa || 0).toFixed(2)}`; } }
            if (D.buried(c, c.x, c.z, c.yaw, 1)) S.bur++;
          }
          for (let j = 0; j < near.length; j++) for (let k = j + 1; k < near.length; k++) { const A = near[j], B = near[k]; if (!A.phy && !B.phy) continue; if (Math.hypot(A.x - B.x, A.z - B.z) > (A.len + B.len) / 2 + 1 || Math.abs(A.y - B.y) > 6) continue; if (A.units.some(u => B.units.some(o => D.rects(u, u.x, u.z, u.yaw, o)))) S.lap++; }
        }
        S.ms /= S.f; return S;
      };
      const on = run(Pi.R || 200, SEC * 30); const off = run(0, 300); Pi.R = 200;
      return { on, off: off.ms, cars: T.cars.length };
    }, x, z, SEC).catch(e => ({ err: e.message }));
    if (r.err) { console.log(seed, name, 'ERROR', r.err); bad = 1; continue; }
    const S = r.on, share = S.near ? S.phy / S.near : 0, v = S.mv ? S.vs / S.mv : 0; phyAll += S.phy;
    console.log(`${seed} ${name.padEnd(8)} cars ${String(r.cars).padStart(3)}  phy ${(share * 100).toFixed(0).padStart(3)}%  dev ${S.dev.toFixed(2)} (${S.who})  lap ${S.lap}  bur ${S.bur}  v ${v.toFixed(1)}  ms ${S.ms.toFixed(2)} / ${r.off.toFixed(2)}`);
    if (S.lap || S.bur || S.dev > 7) bad = 1;   // (a corner tighter than the smallest turn of the car: it swings out as a real one, a lane at most)
    if (S.mv > 300 && v < 2) { console.log('  FAIL: the traffic stands'); bad = 1; }
  }
  await ctx.close();
}
await browser.close();
if (!phyAll) { console.log('FAIL: no car was driven through the physics'); bad = 1; }
console.log(bad ? 'FAIL' : 'ok'); process.exit(bad);

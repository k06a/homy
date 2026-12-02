// What the repair crews mend (79_fix.js, Fix.mends): node tools/fixnat.test.mjs
// Anton (2026-12-02): "the builders mend only the shared infrastructure, roads, poles, stops, houses; they do not fill pits on a beach".
// What people built and the ground that holds it up (under a road, a street, a lot or a built block) is mended; nature's ground anywhere
// else stays as it was left: a pit dug or blown in the wild is never put into the work list and sends no truck.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=900,700'],
});
const p = await browser.newPage(); await p.setViewport({ width: 900, height: 640 });
p.on('console', m => { if (m.type() === 'error' && !/WebGL|GroupMarker|GPU stall|Failed to load resource/.test(m.text())) console.log('[page]', m.text().slice(0, 600)); });
p.on('pageerror', e => console.log('[pageerror]', e.stack || e.message));
const until = async (js, ms = 240000) => { const t = Date.now(); for (;;) { if (await p.evaluate(js).catch(() => false)) return; if (Date.now() - t > ms) throw new Error('timed out: ' + js); await sleep(500); } };
const fails = [], check = (ok, msg) => { console.log((ok ? '✓ ' : '✗ ') + msg); if (!ok) fails.push(msg); };
try {
  await p.goto('file://' + path.join(ROOT, 'index.html'));
  await until('window.G && G.Lib.done && G.Lib.loaded >= G.Lib.total');
  await p.evaluate(() => { Object.assign(G.P, { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garden: 1, trees: 2, site: ['forest'], biome: 'meadow', town: 1, roof: 'any', style: 'any' }); G.UIStart.setSeed(21); });
  await sleep(1500); await p.evaluate(() => G.Game.play()); await until('!!G.Walk.w && G.Game.state === "walk"'); await sleep(3000);
  await p.evaluate(() => {
    G.Law.harm = () => false; G.FIX.wait = 3;
    window.RUN = s => { const W = G.Walk, w = W.w; for (let i = 0; i < s * 30; i++) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); } return G.Lock.n; };
    window.fly = (x, z) => { Object.assign(G.Walk.p, { x, y: 120, z, fly: true }); RUN(.3); };
    window.crew = () => [...G.Lock.A.values()].filter(a => a.k === 'fix' && !a.gone).length;
    const w = G.Walk.w, F = G.Fix;
    // the generated block at a cell, and the top of the ground in a column
    window.gen = (x, y, z) => { const g = F.gen(x >> 4, z >> 4)[y >> 4]; return typeof g === 'number' ? g : g[(y & 15) << 8 | (z & 15) << 4 | (x & 15)]; };
    window.gtop = (x, z) => { let y = 300; while (y > 0 && !gen(x, y, z)) y--; return y; };
    // a blast; its holes (cells the generator filled that are empty now) split into what the builders mend and what they leave
    window.boom = (x, z) => {
      const y = gtop(x, z); G.Boom.blast({ x: x + .5, y: y + 1, z: z + .5, n: 3, own: true }); G.Crash.settle();
      const H = []; for (let yy = y - 12; yy <= y + 4; yy++) for (let zz = z - 12; zz <= z + 12; zz++) for (let xx = x - 12; xx <= x + 12; xx++) { const v = gen(xx, yy, zz); if (v && w.get(xx, yy, zz) !== v && !F.plant(v)) H.push([xx, yy, zz, v, F.mends && F.mends(xx, yy, zz, v) ? 1 : 0]); }
      return H;
    };
    window.still = H => H.filter(h => w.get(h[0], h[1], h[2]) !== h[3]).length;
  });

  // 1. the rule itself, on single cells: the road and the ground under it are mended, nature's ground off the road is not
  {
    const r = await p.evaluate(() => {
      const F = G.Fix, w = G.Walk.w, x = -150, z = -21; if (!F.mends) return null; fly(x, z); const y = gtop(x, z), v = gen(x, y, z);
      let wx = 0, wz = 0; for (let z2 = -140; z2 < -60 && !wx; z2 += 3) for (let x2 = -300; x2 < 300; x2 += 7) { const t = gtop(x2, z2), u = gen(x2, t, z2); if (u && w.nat[u] === 1 && !F.plant(u) && F.roof(x2, z2) < 0 && !F.paved(w.T, x2, z2)) { wx = x2; wz = z2; break; } }
      const wy = gtop(wx, wz);
      return { road: [v, w.nat[v], F.mends(x, y, z, v)], under: [gen(x, y - 3, z), F.mends(x, y - 3, z, gen(x, y - 3, z))], wild: [wx, wz, gen(wx, wy, wz), F.mends(wx, wy, wz, gen(wx, wy, wz)), F.mends(wx, wy - 2, wz, gen(wx, wy - 2, wz))], own: F.mends(0, gtop(0, 20), 20, gen(0, gtop(0, 20), 20)) };
    });
    console.log('cells', JSON.stringify(r));
    if (!r) check(false, 'the rule is there (Fix.mends)'); else {
    check(r.road[2] === true, 'the road surface is mended');
    check(r.under[0] && r.under[1] === true, 'the ground under the road is mended');
    check(r.wild[0] && r.wild[3] === false && r.wild[4] === false, 'nature\'s ground off the roads is not');
    check(r.own === false, 'the player\'s own lot is never the builders\''); }
  }
  // 2. a pit blown in the wild, where builders would come (a town around): the site finds nothing to mend, no truck, the pit stays
  {
    const r = await p.evaluate(() => {
      const F = G.Fix, w = G.Walk.w; let wx = 0, wz = 0;
      for (let z2 = -140; z2 < -60 && !wx; z2 += 3) for (let x2 = -300; x2 < 300; x2 += 7) { let ok = true; for (let d = -10; d <= 10 && ok; d += 2) for (let e = -10; e <= 10 && ok; e += 2) { const t = gtop(x2 + d, z2 + e), u = gen(x2 + d, t, z2 + e); ok = u && w.nat[u] === 1 && !F.plant(u) && (!F.roof || F.roof(x2 + d, z2 + e) < 0) && !F.paved(w.T, x2 + d, z2 + e); } if (ok) { wx = x2; wz = z2; break; } }
      if (!wx) return null; fly(wx, wz + 20);
      const z0 = F.zone; F.zone = () => 1; let H; try { H = boom(wx, wz); } finally { F.zone = z0; }
      const made = F.sites.length; let seen = 0, n = 0; for (let i = 0; i < 40 && F.sites.length; i++) { RUN(.5); seen = Math.max(seen, crew()); for (const s of F.sites) if (s.job) n = Math.max(n, s.job.n); }
      return { at: [wx, wz], holes: H.length, mended: H.filter(h => h[4]).length, made, now: F.sites.length, seen, n, still: still(H) };
    });
    console.log('pit', JSON.stringify(r));
    check(r && r.holes > 20, 'the blast dug a pit in the wild');
    check(r && r.mended === 0, 'none of its cells is the builders\' (' + (r && r.mended) + ')');
    check(r && r.made >= 1 && r.now === 0 && r.seen === 0 && r.n === 0, 'the site closes with an empty list and no truck comes');
    check(r && r.still === r.holes, 'the pit stays as it was left');
  }
  // 3. a blast on the verge of the road: the builders come and mend the road and the ground under it, and leave nature's ground beside it
  {
    const r = await p.evaluate(() => {
      const F = G.Fix, T = G.Walk.w.T; let zb = -20; while (zb > -200 && F.paved(T, -150, zb - 1)) zb--;   // the edge of the home road's ground, the wild begins past it
      fly(-150, zb); const H = boom(-150, zb); let seen = 0;
      for (let i = 0; i < 400 && (F.sites.length || crew()); i++) { RUN(.5); seen = Math.max(seen, crew()); }
      const M = H.filter(h => h[4]), N = H.filter(h => !h[4]);
      return { holes: H.length, mend: M.length, left: still(M), wild: N.length, wildStill: still(N), seen, sites: F.sites.length };
    });
    console.log('road', JSON.stringify(r));
    check(r.mend > 20 && r.seen >= 1, 'the builders came to the road');
    check(r.left === 0, 'every cell of the road and its bed is back (' + r.left + ' of ' + r.mend + ' missing)');
    check(r.wild > 20 && r.wildStill === r.wild, 'nature\'s ground beside the road is left as it is (' + r.wildStill + ' of ' + r.wild + ')');
  }
  assert.deepStrictEqual(fails, [], fails.join('\n'));
  console.log('ok');
} finally { await browser.close(); }

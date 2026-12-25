// What the repair crews mend (79_fix.js, Fix.mends): node tools/fixnat.test.mjs
// Anton (2026-12-02): the builders mend only the shared infrastructure, roads, poles, stops, houses; they do not fill pits on a beach.
// What people built and the ground that holds it up (the bed of a way, the ground under a built block) is mended; nature's ground anywhere
// else (a beach or a lawn beside a house too) stays as it was left: a pit dug or blown there is never put into the work list and sends no truck.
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
let p = null;
const open = async () => {   // every world on a page of its own context: nothing of the last one (its save) is there
  if (p) await p.close(); const c = await browser.createBrowserContext(); p = await c.newPage(); await p.setViewport({ width: 900, height: 640 });
  p.on('console', m => { if (m.type() === 'error' && !/WebGL|GroupMarker|GPU stall|Failed to load resource/.test(m.text())) console.log('[page]', m.text().slice(0, 600)); });
  p.on('pageerror', e => console.log('[pageerror]', e.stack || e.message));
};
const until = async (js, ms = 240000) => { const t = Date.now(); for (;;) { if (await p.evaluate(js).catch(() => false)) return; if (Date.now() - t > ms) throw new Error('timed out: ' + js); await sleep(500); } };
const fails = [], check = (ok, msg) => { console.log((ok ? '✓ ' : '✗ ') + msg); if (!ok) fails.push(msg); };
const start = async (site, seed) => {   // a fresh page with a new world
  await open();
  await p.goto('file://' + path.join(ROOT, 'index.html'));
  await until('window.G && G.Lib.done && G.Lib.loaded >= G.Lib.total');
  await p.evaluate((site, seed) => { Object.assign(G.P, { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garden: 1, trees: 2, site: [site], biome: 'meadow', town: 1, roof: 'any', style: 'any' }); G.UIStart.setSeed(seed); }, site, seed);
  await sleep(1500); await p.evaluate(() => G.Game.play()); await until('!!G.Walk.w && G.Game.state === "walk"'); await sleep(3000);
  await p.evaluate(() => {
    globalThis.Relax.on = 0; /* (the grass that grows back over a scrape by itself, 79_relax.js, is not the builders' work) */ G.Law.harm = () => false; G.FIX.wait = 3; G.FIX.hand = 20; G.FIX.clear = 20; G.FIX.trip = 1; G.FIX.trips = 1; G.FIX.late = 2;   /* (not the pace of the hands is looked at here: tools/fixhand.test.mjs) */
    window.RUN = s => { const W = G.Walk, w = W.w; for (let i = 0; i < s * 30; i++) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); } return G.Lock.n; };
    window.fly = (x, z) => { Object.assign(G.Walk.p, { x, y: 120, z, fly: true }); RUN(.3); };
    window.crew = () => [...G.Lock.A.values()].filter(a => a.k === 'fix' && !a.gone).length;
    const w = G.Walk.w, F = G.Fix;
    // the generated block at a cell, and the top of the ground in a column
    window.gen = (x, y, z) => G.Walk.w.baseAt(x, y, z);
    window.gtop = (x, z) => { let y = 300; while (y > 0 && !gen(x, y, z)) y--; return y; };
    // a blast; its holes (cells the generator filled that are empty now) split into what the builders mend and what they leave
    window.boom = (x, z) => {
      const y = gtop(x, z); G.Boom.blast({ x: x + .5, y: y + 1, z: z + .5, n: 3, own: true }); G.Crash.settle();
      const H = []; for (let yy = y - 12; yy <= y + 4; yy++) for (let zz = z - 12; zz <= z + 12; zz++) for (let xx = x - 12; xx <= x + 12; xx++) { const v = gen(xx, yy, zz); if (v && w.get(xx, yy, zz) !== v && !F.plant(v)) H.push([xx, yy, zz, v, F.mends && F.mends(xx, yy, zz, v) ? 1 : 0]); }
      return H;
    };
    window.still = H => H.filter(h => w.get(h[0], h[1], h[2]) !== h[3]).length;
  });

};
try {
  await start('forest', 21);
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
  // 4. by the sea (2026-12-03: the builders came to fill a pit dug in the sand beside the house). The strip the neighbours' lots
  // stand in is nature's wherever nobody built: the made layer is a record (a way, a lot, a built block), never a band of coordinates
  await start('sea', 21);
  {
    const r = await p.evaluate(() => {
      const F = G.Fix, w = G.Walk.w, T = w.T, R = G.dbg.ROAD, SLOT = G.dbg.SLOT;
      // told apart here by the generator's own records, not by Fix: a way (the home street, a road), a block people made higher in the column
      const way = (x, z) => !T.noRoad && z >= R.side0 - 4 && z < 0 || (T.at(x, z), T.rd > 0);
      const held = (x, y, z) => { for (let yy = y + 1; yy < 300; yy++) { const v = gen(x, yy, z); if (v && !w.nat[v] && !G.Law.nat.includes(w.pm[v])) return true; } return false; };
      let seen = 0, bad = 0, sand = 0, first = null;
      for (let z = 4; z < SLOT + 40; z += 3) for (let x = -2 * SLOT; x < 3 * SLOT; x += 3) {
        if (F.own(x, z)) continue; const t = gtop(x, z);
        for (const y of [t, t - 2]) { const v = gen(x, y, z); if (!v || !w.nat[v] || F.plant(v) || way(x, z) || held(x, y, z)) continue; seen++; if (w.pm[v] === G.MAT.sand) sand++; if (F.mends(x, y, z, v)) { bad++; first = first || [x, y, z]; } }
      }
      // the lots that are there: a neighbour's wall is the builders', and so is the ground under it
      let wall = null; for (let i = -3; i <= 3 && !wall; i++) if (i && T.built(i)) { const b = w.slot(i).box, x = b.x0, z = (b.z0 + b.z1) >> 1; fly(x, z); for (let y = gtop(x, z); y > 0; y--) { const v = gen(x, y, z); if (v && !w.nat[v] && !G.Law.nat.includes(w.pm[v])) { wall = [i, F.mends(x, y, z, v), F.mends(x, 2, z, gen(x, 2, z)), F.lot ? F.lot(T, x, z) : null]; break; } } }
      let empty = null; for (let i = -6; i <= 6 && empty == null; i++) if (i && !T.built(i)) empty = F.lot ? F.lot(T, i * SLOT + 88, 60) : null;
      return { seen, sand, bad, first, wall, empty };
    });
    console.log('sea cells', JSON.stringify(r));
    check(r.sand > 500, 'there is a beach beside the house (' + r.sand + ' cells of sand looked at)');
    check(r.bad === 0, 'no cell of nature\'s ground off the ways and not under something built is the builders\' (' + r.bad + ' of ' + r.seen + (r.first ? ', first at ' + r.first : '') + ')');
    check(r.wall && r.wall[1] === true && r.wall[2] === true && r.wall[3] === true, 'a neighbour\'s wall and the ground under it are');
    check(r.empty === false || r.empty === null && r.wall, 'a slot nobody built on is not a lot');
  }
  // 5. a pit dug in that sand with the pickaxe: nothing to mend, no truck, the pit stays
  {
    const r = await p.evaluate(() => {
      const F = G.Fix, w = G.Walk.w, T = w.T; let at = null;
      for (let z = 40; z < 150 && !at; z += 4) for (let x = -20; x > -300 && !at; x -= 4) { let ok = true; for (let d = -4; d <= 4 && ok; d++) for (let e = -4; e <= 4 && ok; e++) { const t = gtop(x + d, z + e), v = gen(x + d, t, z + e); ok = w.pm[v] === G.MAT.sand && F.roof(x + d, z + e) < 0 && (T.at(x + d, z + e), !T.rd); } if (ok) at = [x, z]; }
      if (!at) return null; fly(at[0], at[1] + 12);
      const cells = [], y0 = gtop(at[0], at[1]); for (let d = -2; d <= 2; d++) for (let e = -2; e <= 2; e++) for (let y = gtop(at[0] + d, at[1] + e); y > y0 - 3; y--) cells.push([at[0] + d, y, at[1] + e, 0]);
      const H = cells.map(c => [c[0], c[1], c[2], gen(c[0], c[1], c[2])]).filter(h => h[3]);
      const z0 = F.zone; F.zone = () => 1; G.Walk.setMode('del'); try { G.Build.setBlocks(cells); } finally { F.zone = z0; G.Walk.setMode('look'); }
      const made = F.sites.length; let seen = 0, n = 0; for (let i = 0; i < 40 && F.sites.length; i++) { RUN(.5); seen = Math.max(seen, crew()); for (const s of F.sites) if (s.job) n = Math.max(n, s.job.n); }
      return { at, holes: H.length, mended: H.filter(h => F.mends(h[0], h[1], h[2], h[3])).length, made, now: F.sites.length, seen, n, still: still(H) };
    });
    console.log('sand pit', JSON.stringify(r));
    check(r && r.holes >= 50, 'a pit was dug in the sand beside the house');
    check(r && r.mended === 0, 'none of its cells is the builders\' (' + (r && r.mended) + ')');
    check(r && r.made >= 1 && r.now === 0 && r.seen === 0 && r.n === 0, 'the site closes with an empty list and no truck comes');
    check(r && r.still === r.holes, 'the pit stays as the child left it');
  }
  // ---- the lanes, streets and squares of a settlement are made ground, whatever they are made of: the earth of a village lane is the
  // builders' to clear and to mend, the meadow beside it is not. Said by the type of the block (Land.made), not by where it lies ----
  console.log('settlement ground');
  await start('town', 20261129);
  {
    const r = await p.evaluate(() => {
      const w = G.Walk.w, F = G.Fix, T = w.T, SM = { ROAD: 1, WALK: 2, PLAZA: 3, PATH: 5 }, s = G.Settle.at(T, 0, 0); if (!s) return null;
      const P = G.Settle.plan(w, s), o = { ways: 0, cleared: 0, mended: 0, earth: 0, wild: 0, wildMended: 0, clash: w.clash | 0, kinds: {} };
      for (let z = s.z - s.R; z < s.z + s.R; z += 2) for (let x = s.x - s.R; x < s.x + s.R; x += 2) {
        if (Math.hypot(x - s.x, z - s.z) >= s.R) continue; const lx = x - P.ox, lz = z - P.oz; if (lx < 0 || lz < 0 || lx >= P.S || lz >= P.S) continue;
        const k = P.m[lz * P.S + lx]; let y = 300; while (y > 0 && !w.baseAt(x, y, z)) y--; const id = w.baseAt(x, y, z);
        if (k === SM.ROAD || k === SM.WALK || k === SM.PLAZA || k === SM.PATH) {
          if (id !== P.sf[k]) continue;   // (something stands on it, or snow lies on it)
          o.ways++; o.kinds[k] = (o.kinds[k] | 0) + 1; if (G.Law.nat.includes(w.pm[id])) o.earth++;
          if (F.clears(x, z, w.B.dirt)) o.cleared++; if (F.mends(x, y, z, id)) o.mended++;
        } else if (!k && w.nat[id] === 1 && F.roof(x, z) < 0 && !F.way(T, x, z)) { o.wild++; if (F.mends(x, y, z, id) || F.clears(x, z, w.B.dirt)) o.wildMended++; }
      }
      return o;
    });
    check(r && r.ways > 500 && r.earth > 100, 'a settlement with lanes of earth is found (' + (r && r.ways) + ' cells of made ground, ' + (r && r.earth) + ' of them earth or sand; by kind ' + JSON.stringify(r && r.kinds) + ')');
    check(r && r.cleared === r.ways, 'a fallen block is cleared from every one of them (' + (r && r.cleared) + ')');
    check(r && r.mended === r.ways, 'and every one of them is mended (' + (r && r.mended) + ')');
    check(r && r.wild > 500 && r.wildMended === 0, 'the wild ground between them is not the builders\' (' + (r && r.wildMended) + ' of ' + (r && r.wild) + ')');
    check(r && r.clash === 0, 'no type of made ground is one of nature\'s (' + (r && r.clash) + ')');
  }
  assert.deepStrictEqual(fails, [], fails.join('\n'));
  console.log('ok');
} finally { await browser.close(); }

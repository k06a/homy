// Repair crews and trees (79_fix.js): node tools/fixtree.test.mjs
// The builders never grow a tree back. A fallen tree is carted off whole when it touches something built (a road, a lot, a house);
// one that fell in the forest stays where it fell, and a site with nothing else to do sends no truck.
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
p.on('console', m => { if (m.text().startsWith('forest tree')) console.log(m.text()); if (m.type() === 'error' && !/WebGL|GroupMarker|GPU stall|Failed to load resource/.test(m.text())) console.log('[page]', m.text().slice(0, 600)); });
p.on('pageerror', e => console.log('[pageerror]', e.stack || e.message));
const until = async (js, ms = 240000) => { const t = Date.now(); for (;;) { if (await p.evaluate(js).catch(() => false)) return; if (Date.now() - t > ms) throw new Error('timed out: ' + js); await sleep(500); } };
try {
  await p.goto('file://' + path.join(ROOT, 'index.html'));
  await until('window.G && G.Lib.done && G.Lib.loaded >= G.Lib.total');
  // a house at the edge of the forest: the home street with neighbours' lots on one side, the wild wood across the road
  await p.evaluate(() => { Object.assign(G.P, { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garden: 1, trees: 2, site: ['forest'], biome: 'meadow', town: 1, roof: 'any', style: 'any' }); G.UIStart.setSeed(21); });
  await sleep(1500); await p.evaluate(() => G.Game.play()); await until('!!G.Walk.w && G.Game.state === "walk"'); await sleep(3000);
  await p.evaluate(() => {
    G.Law.harm = () => false; G.FIX.wait = 3; G.FIX.hand = 20; G.FIX.clear = 20; G.FIX.trip = 1; G.FIX.trips = 1; G.FIX.late = 2;   /* (not the pace of the hands is looked at here: tools/fixhand.test.mjs) */
    window.RUN = s => { const W = G.Walk, w = W.w; for (let i = 0; i < s * 30; i++) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); } return G.Lock.n; };
    window.fly = (x, z) => { Object.assign(G.Walk.p, { x, y: 120, z, fly: true }); RUN(.3); };
    const w = G.Walk.w, T = w.T, F = G.Fix, bark = id => id && w.nat[id] === 2 && w.pm[id] === 2;   // (wood marked as a tree's: Land.nat)
    // the trunks in a box: [x, y of the foot, z, height of the straight trunk], at most one in 8 cells, slim ones (a giant is not cut by a car)
    window.trunks = (x0, x1, z0, z1, h0, h1) => {
      const out = [];
      for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
        const g = Math.ceil(T.at(x, z)); let y = g - 2; while (y < g + 3 && !bark(w.get(x, y, z))) y++; if (y >= g + 3) continue;
        let H = 0; while (w.nat[w.get(x, y + H, z)] === 2) H++; let wd = 0; for (let d = -4; d <= 4; d++) if (bark(w.get(x + d, y + 3, z))) wd++;
        if (H >= h0 && H < h1 && wd <= 3 && !out.some(q => Math.abs(q[0] - x) < 8 && Math.abs(q[2] - z) < 8)) out.push([x, y, z, H]);
      }
      return out;
    };
    // a car cuts the trunk over its foot: the tree lies down towards yaw. The changes of the crash: its debris and the holes of the tree
    window.fell = (x, z, yaw, r = 3) => {   // (r: the cut reaches r cells from the axis: a thick trunk needs more)
      let y = Math.ceil(T.at(x, z)) - 2; while (!bark(w.get(x, y, z)) && y < 300) y++;
      const cells = []; for (let yy = y + 1; yy <= y + r; yy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const id = w.get(x + dx, yy, z + dz); if (id && w.nat[id] === 2) cells.push(x + dx, yy, z + dz, id); }
      G.Crash.cur = null; G.Crash.smash({ shake: 0, units: [] }, cells, x + .5, z + .5, yaw, 1, 8, false, 40, false); for (let i = 0; i < 4; i++) G.Crash.settle();
      const R = G.Crash.cur.rec, deb = [], holes = [];
      for (let i = 0; i < R.length; i++) { if (!R.was(i) && R.to(i)) deb.push([R.x(i), R.y(i), R.z(i), R.to(i)]); else if (R.was(i) && !R.to(i)) holes.push([R.x(i), R.y(i), R.z(i)]); }
      return { deb, holes, paved: deb.filter(d => F.paved(T, d[0], d[2])).length };
    };
    window.left = (deb) => deb.filter(d => w.get(d[0], d[1], d[2]) === d[3]).length;
    window.grown = (holes, deb) => { const d = new Set(deb.map(q => q[0] + ',' + q[1] + ',' + q[2])); return holes.filter(h => w.get(h[0], h[1], h[2]) && !d.has(h[0] + ',' + h[1] + ',' + h[2])).length; };   // (debris may lie where the tree stood)
    window.crew = () => [...G.Lock.A.values()].filter(a => a.k === 'fix' && !a.gone).length;
  });

  // 1. a tree of the wild wood falls in the wood: no site, it lies where it fell
  {
    const t = await p.evaluate(() => trunks(-200, 200, -140, -60, 20, 70).filter(t => t[2] < -90)[0]); assert(t, 'a forest tree south of the road'); console.log('forest tree', t);
    const r = await p.evaluate(t => { fly(t[0], t[2] + 20); const n = G.Fix.sites.length, f = fell(t[0], t[2], Math.PI, 5); return { n: G.Fix.sites.length - n, deb: f.deb.length, paved: f.paved }; }, t);
    console.log('  felled in the wood:', r.deb, 'blocks lie,', r.paved, 'on paved ground, new sites', r.n);
    assert(r.deb > 100, 'the tree came down'); assert.equal(r.paved, 0); assert.equal(r.n, 0, 'nobody is called for a tree in the wood');
  }
  // 2. the same, but where the builders would come (a town around it): the site finds nothing to do and sends no truck; the tree stays
  {
    const L = await p.evaluate(() => trunks(-200, 200, -140, -60, 20, 70).filter(t => t[2] < -90).slice(1, 6)); assert(L.length, 'more forest trees');
    const r = await p.evaluate(L => {
      const F = G.Fix, z0 = F.zone; F.zone = () => 1; let f, t; try { for (t of L) { fly(t[0], t[2] + 20); f = fell(t[0], t[2], Math.PI, 5); if (f.deb.length > 100) break; } } finally { F.zone = z0; }
      console.log('forest tree ' + t);
      const made = F.sites.length; let seen = 0; for (let i = 0; i < 40 && F.sites.length; i++) { RUN(.5); seen = Math.max(seen, crew()); }
      return { made, now: F.sites.length, seen, deb: f.deb.length, left: left(f.deb), grown: grown(f.holes, f.deb) };
    }, L);
    assert(r.deb > 100, 'the tree came down'); console.log('  in a town: site made', r.made, '→', r.now, 'trucks', r.seen, '; debris left', r.left + '/' + r.deb);
    assert(r.made >= 1); assert.equal(r.now, 0, 'the site closes by itself'); assert.equal(r.seen, 0, 'no truck'); assert.equal(r.left, r.deb, 'the tree lies where it fell'); assert.equal(r.grown, 0);
  }
  // 3. a tree on a neighbour's lot falls across the street: the builders cart off all of it (on the lot too) and grow nothing back
  {
    // (one with open sky over the street it falls across: under the crown of a giant the blocks find no room to land)
    const t = await p.evaluate(() => { const w = G.Walk.w, clear = t => { for (let z = t[2] - 36; z < t[2] - 4; z++) for (let y = t[1] + t[3] + 12; y < t[1] + 140; y++) if (w.get(t[0], y, z)) return false; return true; };
      return [...trunks(-300, -6, 6, 40, 12, 60), ...trunks(120, 320, 6, 40, 12, 60)].filter(clear).sort((a, b) => a[2] - b[2])[0]; });
    assert(t, 'a tree on a neighbour lot'); console.log('lot tree', t);
    const f = await p.evaluate(t => { fly(t[0], -25); window.F3 = fell(t[0], t[2], Math.PI); return { deb: F3.deb.length, paved: F3.paved, holes: F3.holes.length, s: G.Fix.sites.length }; }, t);
    console.log('  felled across the street:', f.deb, 'blocks lie,', f.paved, 'on the road or the lot,', f.holes, 'holes; sites', f.s);
    assert(f.deb > 100 && f.paved > 0 && f.s === 1);
    await p.evaluate(() => { const F = G.Fix, t0 = F.trees, s0 = F.split; window.TL = []; F.trees = function (P) { const n = P.pl.length / 4, o = P.out.length / 5, S = new Set(); for (let i = 0; i < P.pl.length; i += 4) S.add(P.pl.slice(i, i + 3).join()); const miss = F3.deb.filter(d => !S.has(d.slice(0, 3).join())); t0.call(this, P); TL.push([n, o, P.out.length / 5, P.bb.join(), P.cols.length / 2, miss.length, JSON.stringify(miss.slice(0, 3)), miss.map(d => F.deb.has(G.Crash.ck(d[0], d[1], d[2])) ? 1 : 0).join('')]); }; F.split = function (s, L, bb) { const r = s0.call(this, s, L, bb); TL.push(['split', L.length / 5, s.job && s.job.n]); return r; }; });
    const r9 = await p.evaluate(() => { for (let i = 0; i < 40; i++) RUN(.5); return JSON.stringify(TL); }); console.log('TRACE ' + r9); process.exit(0);
    const r = await p.evaluate(() => { let seen = 0, n = 0; for (let i = 0; i < 700 && (G.Fix.sites.length || crew()); i++)   /* (until they have left: a tree of 4500 blocks takes two minutes) */
        { RUN(.5); seen = Math.max(seen, crew()); n = Math.max(n, ...[...G.Lock.A.values()].filter(a => a.k === 'fix' && a.s && a.s.job).map(a => a.s.job.n)); } return { seen, n, left: left(F3.deb), grown: grown(F3.holes, F3.deb), sites: G.Fix.sites.length }; });
    console.log('  the crew came:', r.seen, 'truck,', r.n, 'cells in the list; left', r.left + '/' + f.deb, ', grown back', r.grown + '/' + f.holes);
    assert.equal(r.seen, 1); assert(r.n >= f.deb * .9, 'the list holds the whole tree'); assert.equal(r.left, 0, 'all of the tree is gone'); assert.equal(r.grown, 0, 'no tree grows back'); assert.equal(r.sites, 0);
  }
  console.log('ok');
} finally { await browser.close(); }

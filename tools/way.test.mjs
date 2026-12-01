// The way to the house (the Road row of the World section, Terr opt.road): node tools/way.test.mjs
// The built game in headless Chrome, on the start screen; the terrain function alone is asked, over several seeds and places:
// 1. nothing chosen: the world is the one the seed gave before the option existed;
// 2. none: no street surface anywhere, no towns along it, no road to town, no bridge (the neighbours near home stay, as a hamlet in the wild);
// 3. track: bare earth and no asphalt in front of the house; 4. road: asphalt with sidewalks in front of the house;
// 5. highway: asphalt with solid edge lines and no sidewalks or curbs along the street; 6. the seed string carries the choice.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  for (let i = 0; ; i++) { if (await page.evaluate('typeof G !== "undefined" && !!G.dbg && !!G.UIStart.demo').catch(() => false)) break; if (i > 600) throw new Error('the game did not start'); await sleep(500); }
  // the street as numbers: how many cells of each surface lie in the band of the street near home and far along it, the lots that are built up,
  // the road to town, the bridge, and the ground heights away from the street
  await page.evaluate(`window.T = (seed, site, road) => {
    const sx = 140, sz = 200, T = new G.dbg.Terr(seed | 0, sx, sz, { site, biome: 'meadow', town: 1, life: [], bx: 70, road });
    const cnt = (x0, x1) => { const c = [0, 0, 0, 0, 0, 0]; for (let x = x0; x < x1; x += 3) for (let z = -44; z <= 2; z++) c[T.road(x, z)]++; return c; };
    let built = 0; for (let i = -40; i <= 40; i++) if (Math.abs(i) >= 12 && T.built(i)) built++;
    const hs = []; for (let i = 0; i < 200; i++) { const a = i * 2.399963, r = 400 + i * 9; hs.push(Math.round(T.at(70 + Math.cos(a) * r, 300 + Math.abs(Math.sin(a)) * r) * 10)); }
    let brg = 0; for (let x = -3000; x < 3000; x += 7) if (T.brg(x)) brg++;
    return { k: T.rdk, near: cnt(-200, 340), far: cnt(4000, 4600), built, link: !!T.link, brg, land: hs.join(), isl: !!T.isl, rv: !!T.rv, fer: !!T.fer };
  }; 1`);
  const take = (seed, site, road) => page.evaluate(`T(${seed}, ${JSON.stringify(site)}, ${JSON.stringify(road)})`);
  const kinds = new Set(); let n = 0;
  for (const site of [['forest'], ['town'], ['lake', 'forest'], ['island'], ['river'], ['sea', 'cliff'], ['mount']]) for (const seed of [4242, 918273, 31337, 5]) {
    const tag = site.join('+') + ' #' + seed + ': ', A = await take(seed, site, undefined); n++;
    assert.deepEqual(await take(seed, site, null), A, tag + 'nothing chosen is the world the seed gave before');
    const N = await take(seed, site, 'none');
    assert.equal(N.near.slice(1).concat(N.far.slice(1)).reduce((a, b) => a + b, 0), 0, tag + 'none: no street surface');
    assert.equal(N.built, 0, tag + 'none: no towns along a street that is not there (the row near home stays as a hamlet)'); assert.ok(!N.link && !N.brg && !N.fer, tag + 'none: no road to town, no bridge, no ferry');
    const K = await take(seed, site, 'track');
    assert.equal(K.k, 'track', tag + 'track'); if (!K.isl && !K.rv) { assert.ok(K.near[5] > 50, tag + 'track: bare earth in front of the house'); assert.equal(K.near[1] + K.near[2], 0, tag + 'track: no asphalt in front of the house'); }
    const R = await take(seed, site, 'road'); kinds.add(R.k);
    assert.ok(['through', 'dead', 'loop', 'grid'].includes(R.k), tag + 'road: an asphalt street, got ' + R.k); assert.ok(R.near[1] > 300 && R.near[2] > 100, tag + 'road: asphalt and sidewalks in front of the house');
    const H = await take(seed, site, 'highway');
    assert.equal(H.k, 'through', tag + 'highway passes by'); assert.ok(H.near[1] > 400 && H.near[4] > 60, tag + 'highway: asphalt and lines');
    if (!H.fer) assert.equal(H.far[2] + H.far[3], 0, tag + 'highway: no sidewalks or curbs along it'); assert.ok(H.far[1] > R.far[1] || !R.far[1], tag + 'highway: wider than a street');
  }
  for (let seed = 100; seed < 140; seed++) kinds.add((await take(seed, ['town'], 'road')).k);
  assert.ok(kinds.size >= 3, 'the street takes different forms from seed to seed: ' + [...kinds]);
  // the seed string carries the choice; an old seed has none
  const rt = await page.evaluate(`['any', 'none', 'track', 'road', 'highway'].map(w => G.Seed.dec(G.Seed.enc(Object.assign({}, G.P, { way: w }), 4242)).P.way).join()`);
  assert.equal(rt, 'any,none,track,road,highway');
  assert.equal(await page.evaluate(`G.Seed.dec('0136efcdab0100407c0000a019114a0c01').P.way`), 'any');
  // the Neighbours scale: a step sets how many houses the row has and whether they stand next door, whatever the place; 🎲 leaves both as they were
  const nb = await page.evaluate(`['any', 'none', 'hamlet', 'street', 'dense'].map(k => { const U = G.UIStart; Object.assign(G.P, { site: ['lake', 'town'], town: 2, nb: k }); const b = U.make(4242, 4242), r = b.PP.town + ':' + b.PP.site.join('+'); b.world.free(); return r; }).join()`);
  assert.equal(nb, '2:lake+town,0:lake,1:lake,1:town+lake,2:town+lake');
  assert.equal(await page.evaluate(`G.Seed.dec(G.Seed.enc(Object.assign({}, G.P, { nb: 'hamlet' }), 4242)).P.nb + G.Seed.dec('0136efcdab0100407c0000a019114a0c01').P.nb`), 'hamletany');
  assert.deepEqual(errs, [], 'page errors');
  console.log(`way: ok (${n} worlds × 5 choices, street forms: ${[...kinds].join(', ')})`);
} finally { await browser.close(); }

// Three layers, three seeds (the house, the lot, the world around): node tools/layers.test.mjs
// The built game in headless Chrome, on the start screen. The promise that is checked:
// 1. another house leaves the lot (its size, its trees) and the world around as they were;
// 2. another lot leaves the house and the world as they were;
// 3. another world leaves the house and the lot as they were, voxel for voxel, also when the seed picks the nature and the house type;
// 4. the seed string carries all three seeds and gives the same house, lot and world back.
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
  for (let i = 0; ; i++) { if (await page.evaluate('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total && !!G.UIStart.demo').catch(() => false)) break; if (i > 600) throw new Error('the library did not load'); await sleep(500); }
  // one world of the start screen as numbers: the plan, the size of the lot, a hash of the house voxels (relative to the house corner),
  // a hash of the whole lot, the trees of the lot, the ground heights of the world around
  await page.evaluate(`{ let x = 20261130; Math.random = () => { x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return (x >>> 8) / 16777216; }; }`);   // the same dice every run
  await page.evaluate(`window.T = {
    P(o) { const U = G.UIStart; Object.assign(G.P, { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, extras: [], lot: 5, water: ['pool', 'pond'], outs: ['shed', 'gazebo'], yard: ['terrace', 'flowers'], trees: 2, fence: 1, roof: 'any', style: 'any', site: ['lake', 'forest'], biome: 'meadow', town: 1, life: [], relief: [], hs: 0, ls: 0 }, o); },
    hash(w, x0, z0, x1, z1) { let h = 2166136261; for (let y = 0; y < w.sy; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { const id = w.get(x, y, z); if (id) { const b = w.pal[id]; h = Math.imul(h ^ (x - x0 + y * 977 + (z - z0) * 131071), 16777619); h = Math.imul(h ^ (b ? (b.m | 0) * 31 + String(b.c).length : id), 16777619); } } return h >>> 0; },
    take(seed) {
      const U = G.UIStart; U.demo.seed = seed >>> 0; U.demo.v = 0; const b = U.make(U.seed(), U.hseed()), w = b.world, m = w.meta, PP = b.PP, pl = b.plan;
      const T = new G.dbg.Terr(seed | 0, w.sx, w.sz, { site: PP.site, biome: PP.biome, town: PP.town, life: [], bx: m.back, road: PP.road, ferry: PP.ferry, hut: PP.hutOut, relief: PP.relief });
      const hs = []; for (let i = 0; i < 400; i++) { const a = i * 2.399963, r = 40 + i * 2.2; hs.push(Math.round(T.at(w.sx / 2 + Math.cos(a) * r, w.sz / 2 + Math.sin(a) * r) * 100)); }
      const r = { type: pl.type, plan: [pl.W, pl.D, pl.F, pl.style, pl.roof, pl.wl | 0, pl.wr | 0, pl.wb | 0, pl.area].join(), size: [w.sx, w.sz].join(), at: [m.ox, m.oz].join(), back: m.back,
        house: this.hash(w, m.ox, m.oz, m.ox + pl.W + 2, m.oz + pl.D + 2), lot: this.hash(w, 0, 0, w.sx, w.sz), trees: m.trees.map(t => t[0] + ':' + t[1]), pond: m.pond ? m.pond.cx + ':' + m.pond.cz : '', outs: m.outs.map(o => o.k + o.x0 + ':' + o.z0).join(),
        biome: PP.biome, site: PP.site.join(), land: hs.join() };
      w.free(); return r;
    } }; 1`);
  const take = (o, seed) => page.evaluate(`T.P(${JSON.stringify(o)}); T.take(${seed})`);
  const W1 = 4242, W2 = 918273, H1 = 1111111, H2 = 2222222, L1 = 3333333, L2 = 4444444;
  const A = await take({ hs: H1, ls: L1 }, W1);
  assert.deepEqual(await take({ hs: H1, ls: L1 }, W1), A, 'the same three seeds give the same world twice');

  // 1. another house
  let same = 0, n = 0; const all = [A];
  for (const h of [H2, 5, 777777, 31337, 99991]) {
    const B = await take({ hs: h, ls: L1 }, W1); all.push(B);
    assert.notEqual(B.plan + B.house, A.plan + A.house, 'another house seed gives another house');
    assert.equal(B.size, A.size, 'another house: the lot keeps its size');
    assert.equal(B.back, A.back, 'another house: the back gate stays');
    assert.equal(B.land, A.land, 'another house: the world around stays');
  }
  // the lot bends around the house (a tree cannot stand in a wing), so not every tree can stay: over all pairs of houses most of them do
  for (const a of all) { if (process.env.DEBUG) console.log(a.plan, a.at, '| pond', a.pond, '| outs', a.outs, '|', a.trees.join(' ')); for (const b of all) if (a !== b) { n += a.trees.length; same += a.trees.filter(t => b.trees.includes(t)).length; } }
  assert.ok(A.trees.length >= 3, 'the lot has big trees to compare');
  assert.ok(same >= n * .7, `another house: most big trees of the lot stay where they were (${same} of ${n})`);

  // 2. another lot
  const D = await take({ hs: H1, ls: L2 }, W1);
  assert.equal(D.plan, A.plan, 'another lot: the plan of the house stays'); assert.equal(D.house, A.house, 'another lot: the house stays voxel for voxel');
  assert.equal(D.size, A.size, 'another lot: the size follows the options, not the seed'); assert.equal(D.land, A.land, 'another lot: the world around stays');
  assert.notEqual(D.lot, A.lot, 'another lot seed gives another lot'); assert.notEqual(D.trees.join(), A.trees.join(), 'another lot: the trees move');

  // 3. another world
  const C = await take({ hs: H1, ls: L1 }, W2);
  assert.equal(C.lot, A.lot, 'another world: the house and the lot stay voxel for voxel'); assert.equal(C.at + C.size, A.at + A.size);
  assert.notEqual(C.land, A.land, 'another world seed gives another world');
  // (under another nature the same house may carry snow on its roof, so its voxels are compared within one nature)
  // …also through the 🎲 of the world when the seed picks the nature, the place and the house type
  const viaDice = async k => { await page.evaluate(`G.UIStart.dice('${k}'); 1`); return page.evaluate(`(() => { const U = G.UIStart, P = G.P, s = U.demo.seed, r = T.take(s); r.hs = U.hseed(); r.ls = U.lseed(); r.seed = s; r.code = U.code(); return r })()`); };
  await page.evaluate(`T.P({ type: 'any', biome: 'any', site: 'any' }); G.UIStart.setSeed(${W1}); 1`);
  const E0 = await page.evaluate(`(() => { const U = G.UIStart, r = T.take(U.demo.seed); r.code = U.code(); return r })()`);
  let worlds = new Set([E0.land]), E = E0;
  for (let i = 0; i < 6; i++) { E = await viaDice('w'); worlds.add(E.land); assert.equal(E.plan, E0.plan, 'the 🎲 of the world keeps the plan of the house'); assert.equal(E.type, E0.type, 'the 🎲 of the world keeps the house type'); if (E.biome === E0.biome) assert.equal(E.house, E0.house, 'the 🎲 of the world keeps the house'); assert.equal(E.outs + E.pond, E0.outs + E0.pond, 'the 🎲 of the world keeps the buildings and the pond of the lot'); assert.equal(E.size, E0.size); }   // the plants and the ground of the lot follow the nature of the new world
  assert.ok(worlds.size >= 6, 'the 🎲 of the world gives other worlds');
  const F = await viaDice('h'); assert.notEqual(F.house + F.plan, E.house + E.plan, 'the 🎲 of the house gives another house'); assert.equal(F.land, E.land, 'the 🎲 of the house keeps the world'); assert.equal(F.size, E.size);
  const Gl = await viaDice('l'); assert.equal(Gl.house, F.house, 'the 🎲 of the lot keeps the house'); assert.equal(Gl.land, F.land, 'the 🎲 of the lot keeps the world'); assert.notEqual(Gl.lot, F.lot, 'the 🎲 of the lot gives another lot');

  // 4. the seed string holds all three: typed into a clean start screen it gives the same house, lot and world; a house variant is in it too
  await page.evaluate(`G.UIStart.setVar(3); 1`);
  const V = await page.evaluate(`(() => { const U = G.UIStart, b = U.make(U.seed(), U.hseed()), r = { code: U.code(), plan: [b.plan.W, b.plan.D, b.plan.seed].join(), lot: T.hash(b.world, 0, 0, b.world.sx, b.world.sz) }; b.world.free(); return r })()`);
  const back = await page.evaluate(`(() => { const U = G.UIStart, r = G.Seed.dec(${JSON.stringify(V.code)}); T.P({}); Object.assign(G.P, r.P); U.demo.seed = r.seed; U.demo.v = 0; const b = U.make(U.seed(), U.hseed()), o = { ok: r.ok, newer: r.newer, code: U.code(), plan: [b.plan.W, b.plan.D, b.plan.seed].join(), lot: T.hash(b.world, 0, 0, b.world.sx, b.world.sz) }; b.world.free(); return o })()`);
  assert.ok(back.ok && !back.newer); assert.equal(back.plan, V.plan, 'the seed string gives the same house variant back'); assert.equal(back.lot, V.lot, 'the seed string gives the same lot back'); assert.equal(back.code, V.code);
  // an old seed (no seeds of its own for the house and the lot): everything grows from the one seed, as before
  const old = await page.evaluate(`(() => { const r = G.Seed.dec('0136efcdab0100407c0000a019114a0c01'); return [r.P.hs, r.P.ls, r.seed] })()`);
  assert.deepEqual(old, [0, 0, 11259375]);
  assert.deepEqual(errs, [], 'page errors');
  console.log(`layers: ok (trees kept under another house: ${same} of ${n})`);
} finally { await browser.close(); }

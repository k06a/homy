// A home is furnished however soon one enters it: node tools/homefurn.test.mjs      (needs the bundle)
// The start screen furnishes a house in two steps: what is seen from outside first (Picker.furnExt), all of it some frames later
// (Picker.ensureFullFurn). "Create" pressed between the two takes the house as it is, and the rest is set down after the first frame of the
// walk (Game.enter, 99_main.js). The land has then exactly the things a house furnished on the start screen has: every door, every room.
// (found 2026-12-25: the second step was asked of the land, which has no plan of the house, after the first things were taken away: the home
// stood without a door or a chair)
import './chrome.mjs';   // Chrome as shipped in cloud containers
import assert from 'node:assert'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 2, baths: 1, area: 2, extras: ['furnish'], lot: 5, water: ['pool'], outs: ['shed', 'bath'], yard: ['terrace', 'flowers'], trees: 1, fence: 1, roof: 'any', style: 'any', site: ['forest'], biome: 'meadow', town: 1, nb: 'none' };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.stack || e.message)); await page.setViewport({ width: 640, height: 360, deviceScaleFactor: 1 });
  const until = async (js, what, n = 400) => { for (let i = 0; i < n; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(300); } throw new Error('timed out: ' + what); };
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  // the things of a world as a sorted list "id x y z turn", counted from the ground of the lot
  await page.evaluate(`window.thingsOf = (w, ly) => w.insts.filter(i => i && !i.tmp).map(i => [i.it.id, i.x, i.y - ly, i.z, i.r].join(' ')).sort(); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261202); 1`);
  // the house as the start screen furnishes it, and at once a fresh one that is entered before it is furnished
  const want = await page.evaluate(() => { G.UIStart.build(); const w = G.UIStart.demo.world; G.Picker.ensureFullFurn(w, G.UIStart.PP || G.P); const l = thingsOf(w, 0); w.meta.furnExt = false; return l; });
  const early = await page.evaluate(() => { const d = G.UIStart.demo; d.lotSig = ''; G.UIStart.build(); const f = !!d.world.meta.furn; G.Game.play(); return { furn: f, n: thingsOf(G.Walk.w, G.Walk.w.ly).length }; });
  ok(!early.furn && early.n < want.length, `entered before the house was furnished: ${early.n} things of ${want.length} stand`);
  await until(`thingsOf(G.Walk.w, G.Walk.w.ly).length >= ${want.length}`, 'the rest of the furniture', 100).catch(() => {});
  const got = await page.evaluate(() => thingsOf(G.Walk.w, G.Walk.w.ly)), G1 = new Set(got), W1 = new Set(want), miss = want.filter(k => !G1.has(k)), more = got.filter(k => !W1.has(k));
  ok(want.some(k => k.startsWith('door')) && got.filter(k => k.startsWith('door')).length === want.filter(k => k.startsWith('door')).length, `doors ${got.filter(k => k.startsWith('door')).length} of ${want.filter(k => k.startsWith('door')).length}`);
  ok(!miss.length, `things that are not there: ${miss.length} of ${want.length} ${miss.slice(0, 4).join(' / ')}`);
  ok(!more.length, `things nobody planned: ${more.length} ${more.slice(0, 4).join(' / ')}`);
  ok(!errs.length, 'no errors ' + errs.slice(0, 2).join(' | '));
} finally { await browser.close(); }
if (bad) { console.log(bad + ' failed'); process.exit(1); } console.log('homefurn: ok');

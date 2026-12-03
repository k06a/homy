// The ways of the animals in the real game (headless Chrome): node tools/etho.game.test.mjs
//   HTML=/path/to/index.html node tools/etho.game.test.mjs   — against another build
// Checked: every animal of a fresh world has its rules (except the water life and the fairy-tale ones); the house cat, in the real
// furnished house, finds high places (sofas, tables, shelves, sills) and gets onto them by jumps within its reach, never inside a block;
// a minute of the world with wild animals around the player runs with no errors, and the time the animals take stays small.
import './chrome.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261129);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); const errs = []; page.on('pageerror', e => { errs.push(e.message); console.log('page error:', e.message); });
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
const until = async (js, what) => { for (let i = 0; i < 1200; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
await until('!!(window.G && G.UIStart && G.UIStart.demo && G.Lib)', 'the page');
await sleep(4000);
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, { ...TOWN, pets: 1 }, SEED);
await sleep(8000); await until('G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
await page.evaluate(() => G.Game.play()); await until('!!G.Walk.w', 'the world');
// the land is made in the workers (Land GENW): the loop yields so their columns come back to the page
await page.evaluate(async () => { const W = G.Walk, w = W.w, s = w.meta.spawn, t = performance.now(); do { w.update(s.x, s.y, s.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } while (!w._idle && performance.now() - t < 90000); return 1; });
await until('G.Fauna.list.some(c => c.it.id === "pet_cat" && c.own)', 'the cat');
let fails = 0; const ok = (c, what, more) => { if (!c) fails++; console.log((c ? '  ✓ ' : '  ✗ ') + what + (more !== undefined ? ' — ' + JSON.stringify(more) : '')); };

const r = await page.evaluate(() => {
  const W = G.Walk, w = W.w, F = G.Fauna, E = G.Etho, cat = F.list.find(c => c.it.id === 'pet_cat' && c.own);
  const inside = c => { const hh = Math.max(1, Math.min(4, Math.ceil(c.ht))); for (let k = 0; k < hh; k++) if (w.solid(Math.floor(c.x), Math.floor(c.y + .01) + k, Math.floor(c.z))) return true; return false; };
  const no = F.list.filter(c => !c.eth && !c.aq && !c.lg && G.Etho.of(c.it.id)).map(c => c.it.id);
  const y0 = cat.y, tops = new Set(); let jumps = 0, maxUp = 0, wallIn = 0, plans = 0, ms = 0;
  W.p.x = cat.x + 40; W.p.z = cat.z + 40;   // the player away (the cat trusts people anyway)
  for (let k = 0; k < 16; k++) {
    E.left = 1; const t0 = performance.now(); const ok = E.reach(cat, k % 3 === 2 ? 'down' : 'perch'); ms += performance.now() - t0; if (ok) plans++;
    for (let i = 0; i < 300; i++) { F.update(1 / 60, W.p); if (cat.j && !cat._jw) { cat._jw = 1; jumps++; maxUp = Math.max(maxUp, cat.j.y1 - cat.j.y0); } if (!cat.j) cat._jw = 0; if (!cat.j && !cat.cl && inside(cat)) wallIn++; if (!cat.j && cat.em === 'perch') tops.add(Math.round(cat.y - y0)); }
  }
  return { no, plans, jumps, maxUp, wallIn, tops: [...tops].sort((a, b) => a - b), ms: ms / 16, n: F.list.length, eth: F.list.filter(c => c.eth).length };
});
ok(!r.no.length, 'every animal with rules has them', r.no);
ok(r.plans >= 10 && r.jumps >= 4, 'the house cat finds high places and jumps onto them', { plans: r.plans, jumps: r.jumps });
ok(r.maxUp <= 7 && r.wallIn === 0, 'within its reach, never inside a block', { maxUp: r.maxUp, wallIn: r.wallIn });
ok(r.tops.some(h => h >= 2), 'it sat up high in the house', r.tops);
ok(r.ms < 15, 'a 3D search in the real house is quick', +r.ms.toFixed(2));
// a minute of the world out in the wild: animals of the forest and the meadow around, nothing throws
const r2 = await page.evaluate(() => {
  const W = G.Walk, F = G.Fauna, p = W.p, t0 = performance.now(); let tF = 0; const ems = {};
  p.x += 160; p.z += 60;
  for (let i = 0; i < 3600; i++) { const a = performance.now(); F.update(1 / 60, p); tF += performance.now() - a; if (i % 30 === 0) for (const c of F.list) if (c.eth) ems[c.it.id + ':' + (c.em || '-')] = 1; if (i % 120 === 0) p.x += 2; }
  return { ms: tF / 3600, n: F.list.length, kinds: [...new Set(F.list.map(c => c.it.id))], ems: Object.keys(ems).sort(), wall: performance.now() - t0 };
});
console.log('  animals:', r2.n, r2.kinds.join(' ')); console.log('  states:', r2.ems.join(' '));
ok(!errs.length, 'a minute with the animals runs with no errors', errs.slice(0, 3));
ok(r2.ms < 4, 'the animals take little time per frame', +r2.ms.toFixed(3));
await browser.close();
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);

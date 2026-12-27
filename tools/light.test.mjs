// The light volume: the WebAssembly twin (wasm/light, LightW) must give the same bytes as the JS LightVol (35_light.js), and how fast each is.
// node tools/light.test.mjs [html]   (default index.html). Exit code 1 on any difference.
// Windows of the real world around the player (day and the lamps of the house), plus the same windows with glass, water, lamps and
// glowing plants sprinkled in, so every path of the spreading is taken.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VOID = 65535;   // LIGHT_VOID (35_light.js): the block of a column that is not there yet
const html = process.argv[2] || path.join(ROOT, 'index.html');
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=800,600'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log('[pageerror]', e.stack || e.message));
await page.evaluateOnNewDocument(() => localStorage.setItem('hsh.lang', '"en"'));
await page.goto('file://' + html);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async js => { for (let i = 0; i < 2400; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(250); } throw new Error('gave up: ' + js); };
await sleep(3000); await until('!!(G.UIStart && G.UIStart.demo)');
await page.evaluate(() => G.UIStart.setSeed(20261129));
await sleep(6000); await until('G.Lib.done && G.Lib.loaded >= G.Lib.total');
await page.evaluate(() => G.Game.play()); await until('!!G.Walk.w && G.Walk.w.lv && G.Walk.w.lv.tex');
// (the window with the land in it: asked as soon as the volume was there it held no column yet on a busy machine, all of it LIGHT_VOID, and
// both twins gave the same bytes of nothing)
await until(`(() => { const w = G.Walk.w, v = w.lv.view(); let n = 0, k = 0; for (let i = 7; i < v.length; i += 97) { k++; if (v[i] === ${VOID}) n++; } return n < k * .02; })()`);
const res = await page.evaluate(VOID => {
  const w = G.Walk.w, lv = w.lv, out = [], x = G.LightW.get();
  if (!x || !lv.W) return { err: 'no WebAssembly light in the game (LightW ' + !!x + ', lv.W ' + !!lv.W + ')' };
  const base = lv.view().slice(), n = base.length, ids = [];
  for (let id = 1; id < w.pal.length; id++) { const m = w.pm[id]; if (w.transp[id] === 1 && ids.g == null) ids.g = id; if (w.transp[id] === 2 && ids.wt == null) ids.wt = id; if ((m === G.MAT.glow || m === G.MAT.lava) && ids.l == null) ids.l = id; if (m === G.MAT.biolum && ids.b == null) ids.b = id; }
  let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296;
  const cases = [['world', base]];
  { const b = base.slice(); for (let k = 0; k < 4000; k++) { const i = Math.floor(rnd() * n), r = rnd(); const id = r < .3 ? ids.g : r < .6 ? ids.wt : r < .8 ? ids.l : ids.b; if (id) b[i] = id; } cases.push(['sprinkled', b]); }
  { const b = base.slice(); for (let k = 0; k < 200000; k++) { const i = Math.floor(rnd() * n); b[i] = rnd() < .5 ? 0 : (ids.g || 0); } cases.push(['holes and glass', b]); }
  { const b = cases[1][1].slice(), xz = lv.sx * lv.sz; for (let i = 0; i < n; i++) if (i % lv.sx + ((i % xz) / lv.sx | 0) < lv.sx) b[i] = VOID; for (let k = 0; k < 400; k++) { const i = Math.floor(rnd() * n); b[i] = ids.l; } cases.push(['half there', b]); }
  // the JS twin starts a column at the top the land has written down for it (Land.topOf): blocks strewn in above that are not in the
  // records, so for them it reads the whole column
  const bare = Object.create(w, { cols: { value: null } }), W0 = w;
  const run = (blk, useW) => { const w = blk === base ? W0 : bare;
    const v = new G.LightVol(lv.sx, lv.sy, lv.sz); v.ox = lv.ox; v.oy = lv.oy; v.oz = lv.oz;
    if (useW) { v.useW(); v.view().set(blk); } else v.blk = blk.slice();
    const t0 = performance.now(); v.begin(w); const t1 = performance.now(); while (!v.tick(1e9, w)) ; const ms = performance.now() - t0;
    const L = v.L.slice(); v.free(); return { L, ms, b: t1 - t0 };
  };
  for (const [name, blk] of cases) {
    run(blk, false); run(blk, true);   // warm both up (the JIT, the memory of the WebAssembly)
    const a = run(blk, false), b = run(blk, true), a2 = run(blk, false), b2 = run(blk, true), a3 = run(blk, false), b3 = run(blk, true); let diff = 0, first = -1;
    for (let i = 0; i < a.L.length; i++) if (a.L[i] !== b.L[i]) { diff++; if (first < 0) first = i; }
    let lit = [0, 0, 0]; for (let i = 0; i < a.L.length; i += 4) for (let c = 0; c < 3; c++) if (a.L[i + c]) lit[c]++;
    out.push({ name, diff, first, js: Math.min(a.ms, a2.ms, a3.ms), wasm: Math.min(b.ms, b2.ms, b3.ms), jb: Math.min(a.b, a2.b, a3.b), wb: Math.min(b.b, b2.b, b3.b), lit });
  }
  lv.useW(); w.ltDirty = true;   // the game's own window is spread again
  return { out, ids: { ...ids } };
}, VOID);
if (res.err) { console.log('FAIL', res.err); process.exit(1); }
let bad = 0; console.log('ids', JSON.stringify(res.ids));
if (!res.out.every(r => r.lit[0]) || !res.out[1].lit[1]) { bad++; console.log('FAIL the windows hold no light of a lamp: nothing is compared'); }
for (const r of res.out) { console.log(`${r.name.padEnd(16)} ${r.diff ? 'DIFF ' + r.diff + ' bytes, first ' + r.first : 'same bytes'}   JS ${r.js.toFixed(1)} ms   WASM ${r.wasm.toFixed(1)} ms   (×${(r.js / r.wasm).toFixed(2)}; of it the sky pass JS ${r.jb.toFixed(1)}, WASM ${r.wb.toFixed(1)})   lit sky/lamp/plant ${r.lit.join('/')}`); if (r.diff) bad++; }
await browser.close();
process.exit(bad ? 1 : 0);

// What the exact voxels of a loaded world are made of, and what reading a box of them costs: node tools/vox.stat.mjs [html]
// (numbers behind docs/VOXTREE.md; not a test)
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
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
await page.evaluate(s => G.UIStart.setSeed(s), +(process.env.SEED || 20261139));
await sleep(6000); await until('G.Lib.done && G.Lib.loaded >= G.Lib.total');
await page.evaluate(() => G.Game.play()); await until('!!G.Walk.w && G.Walk.w.lv && G.Walk.w.lv.tex'); await sleep(+(process.env.WAIT || 20000));
const res = await page.evaluate(() => {
  const w = G.Walk.w, out = {};
  let cols = 0, cold = 0, uni = 0, air = 0, arr = 0, mod = 0; const pal = [0, 0, 0, 0, 0, 0], seen = new Map(), map = new Uint16Array(65536);
  let surf = 0, m8 = 0, m4 = 0, m2 = 0;   // bricks whose 8³/4³/2³ quarters are all one block
  const hash = a => { let h = 2166136261; for (let i = 0; i < 4096; i++) { h ^= a[i]; h = Math.imul(h, 16777619); } return h >>> 0; };
  for (const c of w.cols.values()) {
    cols++; if (c.z) { cold++; continue; } if (c.mod) mod++;
    for (const a of c.ch) {
      if (typeof a === 'number') { uni++; if (!a) air++; continue; }
      arr++; const ww = G.coldEnc(a, map), n = ww[0] & 0xffff; pal[n === 0 ? 5 : n <= 1 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 16 ? 3 : 4]++;
      const h = hash(a); seen.set(h, (seen.get(h) || 0) + 1);
      const same = s => { for (let y = 0; y < 16; y += s) for (let z = 0; z < 16; z += s) for (let x = 0; x < 16; x += s) { const v = a[y << 8 | z << 4 | x]; for (let j = 0; j < s; j++) for (let k = 0; k < s; k++) for (let i = 0; i < s; i++) if (a[(y + j) << 8 | (z + k) << 4 | (x + i)] !== v) return false; } return true; };
      if (same(8)) m8++; else if (same(4)) m4++; else if (same(2)) m2++;
    }
  }
  out.bricks = { cols, cold, edited: mod, uniform: uni, air, arrays: arr, palette: { one: pal[0], two: pal[1], four: pal[2], sixteen: pal[3], byte: pal[4], raw: pal[5] }, distinct: seen.size, coarse: { m8, m4, m2 } };
  out.mem = { hotMB: +(arr * 8192 / 1048576).toFixed(1), coldMB: +(G.Cold.bytes() / 1048576).toFixed(2) };
  // the light window: gather as the game does it, timed alone
  const lv = w.lv, LW = lv.sx, LH = lv.sy, D = new Uint16Array(LW * LH * LW), X = lv.ox, Y = lv.oy, Z = lv.oz, ckey = G.ckey;
  const old = () => { for (let cz = Z >> 4; cz < (Z + LW) >> 4; cz++) for (let cx = X >> 4; cx < (X + LW) >> 4; cx++) {
    const col = w.cols.has(ckey(cx, cz)) ? w.col(cx, cz) : null, bx = cx * 16 - X, bz = cz * 16 - Z;
    if (!col) { for (let y = 0; y < LH; y++) for (let lz = 0; lz < 16; lz++) { const o = (y * LW + bz + lz) * LW + bx; D.fill(0, o, o + 16); } continue; }
    for (let cy = Y >> 4; cy < (Y + LH) >> 4; cy++) { const src = col.ch[cy], by = cy * 16 - Y;
      for (let ly = 0; ly < 16; ly++) for (let lz = 0; lz < 16; lz++) { const o = ((by + ly) * LW + bz + lz) * LW + bx; if (typeof src === 'number') D.fill(src, o, o + 16); else D.set(src.subarray(ly << 8 | lz << 4, (ly << 8 | lz << 4) + 16), o); } } } };
  const loop = () => w.box(D, X, Y, Z, LW, LH, LW);
  const time = f => { f(); f(); const a = []; for (let i = 0; i < 9; i++) { const t = performance.now(); f(); a.push(performance.now() - t); } a.sort((p, q) => p - q); return +a[4].toFixed(2); };
  out.gather = { rows: time(old), box: time(loop) };
  return out;
});
console.log(JSON.stringify(res, null, 1));
await browser.close();

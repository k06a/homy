// Records the inputs of the model mesher (Core.box, 09_core.js) in the game while a town street fills with cars and their people
// (each new car look and person is put together and meshed then) → models.json for tools/wasm/model.bench.mjs.
// node tools/wasm/model.rec.mjs <html> <out.json>   Env: SEED (20261139), CARS (60)
import '../chrome.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { TOWN } from '../shots/lib.mjs';
const [html, out] = process.argv.slice(2), SEED = +(process.env.SEED || 20261139), CARS = +(process.env.CARS || 60);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('file://' + html); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate((P, s) => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, P); G.UIStart.setSeed(s); }, TOWN, SEED);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
const r = await page.evaluate(N => {
  const T = G.Town, w = G.Walk.w, W = G.Walk; G.Core.brec = []; w.T.pop = N / 9;
  const t0 = performance.now(); let n = 0; while (performance.now() - t0 < 60000 && T.cars.length < N) { T.carT = 0; W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); n++; }
  const R = G.Core.brec; G.Core.brec = null;
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
  return { frames: n, cars: T.cars.length, list: R.map(e => ({ d: e.d, tr: b64(e.tr), data: b64(e.data) })) };
}, CARS);
console.log(`${r.frames} frames, ${r.cars} cars, ${r.list.length} model parts recorded`);
fs.writeFileSync(out, JSON.stringify(r.list));
await browser.close();

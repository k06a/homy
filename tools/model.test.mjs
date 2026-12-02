// The model mesher of the Rust core (Core.box, 09_core.js; mesh_box in wasm/src/mesh.rs) against its JS twin (greedyQuads, 10_vox.js)
// in the built game: every catalog item, every car look (Cars.it) and a line of people (Ppl.bake) are meshed by both, and the quads
// must be the same in the same order (Core.verify). Prints the time of a car model with the models in JS and in Rust.
// node tools/model.test.mjs [html]
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), html = process.argv[2] || path.join(ROOT, 'index.html');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + html); await page.waitForFunction('window.G && G.Lib && G.Lib.done', { timeout: 0, polling: 250 }); await sleep(2000);
const r = await page.evaluate(() => {
  const C = G.Core, out = { core: !!(C.x && C.x.mesh_box), on: C.on };
  if (!out.core || !C.on) return out;
  C.verify = true; C.bad = 0; const n0 = C.nb;
  // every catalog item (the ones drawn already are drawn again)
  let items = 0; for (const it of G.Lib.items) { if (it.state !== 2) continue; if (it._model) { it._model.free(); it._model = null; } G.Lib.bake(it); items++; if (it._model) { it._model.free(); it._model = null; } }
  // every look of every class of car
  const N = { car: 96, car_mini: 36, car_van: 40, car_pickup: 36, car_xl: 40, car_tri: 40, car_monster: 12 }; let cars = 0;
  for (const k in N) for (let n = 0; n < N[k]; n++) { G.Cars.m.clear(); const it = G.Cars.it(k, n); it.model.free(); G.Cars.m.clear(); cars++; }
  // people of every kind
  let ppl = 0; for (let k = 0; k < 8; k++) for (let n = 0; n < 12; n++) { try { const it = G.Ppl.bake(G.Ppl.look(k, n)); it.model.free(); ppl++; } catch (e) { break; } }
  out.items = items; out.cars = cars; out.ppl = ppl; out.parts = C.nb - n0; out.bad = C.bad; C.verify = false;
  // the time of a car model, models in JS and in Rust (the DSL drawing and the upload are in both)
  const keys = []; for (const k in N) for (let n = 0; n < N[k]; n += 3) keys.push([k, n]);
  const one = mb => { C.mb = mb; const s = performance.now(); for (const [k, n] of keys) { G.Cars.m.clear(); G.Cars.it(k, n).model.free(); } G.Cars.m.clear(); return (performance.now() - s) / keys.length; };
  one(false); one(true); let js = 1e9, rs = 1e9; for (let i = 0; i < 3; i++) { js = Math.min(js, one(false)); rs = Math.min(rs, one(true)); } C.mb = true;
  out.ms = [+js.toFixed(2), +rs.toFixed(2)];
  return out;
});
await browser.close();
console.log(JSON.stringify(r));
const fail = [!r.core && 'no model mesher in the core', r.core && !r.on && 'the core is off', r.bad && r.bad + ' model parts differ from the JS twin', r.core && !(r.parts > 1000) && 'too few parts meshed: ' + r.parts, ...errs.map(e => 'page error: ' + e)].filter(Boolean);
if (r.ms) console.log(`a car model: ${r.ms[0]} ms with the models in JS, ${r.ms[1]} ms in Rust (${((1 - r.ms[1] / r.ms[0]) * 100).toFixed(0)}% less)`);
console.log(fail.length ? 'FAIL ' + fail.join('; ') : `ok: ${r.items} catalog items, ${r.cars} car looks, ${r.ppl} people, ${r.parts} model parts, all quads equal`);
process.exit(fail.length ? 1 : 0);

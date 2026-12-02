// A world in a headless page, then JS from a file run in it (dev helper): node tools/page.mjs <seed> <site,site> <file.js> [args JSON]
import './chrome.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [seed, site, file, args] = process.argv.slice(2);
const P0 = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', biome: 'meadow', town: 2, pets: 0, site: site.split(',') };
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0, args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms));
  page.on('pageerror', e => console.log('pageerror', e.message)); page.on('console', m => process.env.LOG && console.log('log', m.text()));
  await page.setViewport({ width: 400, height: 300, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async js => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timeout ' + js); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total');
  await page.evaluate(`Object.assign(G.P, ${JSON.stringify(P0)}); G.UIStart.setSeed(${seed}); G.Game.play(); 1`);
  await until('!!G.Walk.w && !!G.Walk.hud'); await sleep(2000);
  await page.evaluate('window.requestAnimationFrame = () => 0; 1');
  const res = await page.evaluate(`(${fs.readFileSync(file, 'utf8')})(${args || 'null'})`);
  console.log(typeof res === 'string' ? res : JSON.stringify(res, null, 1));
} finally { await browser.close(); }

// Nobody but the land itself and the player's own body makes a column on the main thread: node tools/readgen.test.mjs
//   HTML=/path/to/index.html — another build;  SCEN=idle,drive — which scenes;  SEC=5 — seconds measured per scene
// A block read in a column that is not loaded makes that column on the spot (Land.col): 3 to 30 ms taken from a frame, and worst exactly
// when the stream of columns is already behind (arriving somewhere, driving fast). A system of the world reads a loaded column or
// nothing (Land.has, peek, firm; a ray ends where the loaded land ends), see 32_land.js. The game counts every column made by a read
// (Land.rgen) and writes down who read (Perf.read: the methods on the stack). Here, in the built game in headless Chrome:
//  1. the start of the game, until the land around home has been made
//  2. the scenes of the performance pipeline (98_perf.js PERF_SCEN: a still street, the town at night, 216 km/h across the land, a flight,
//     a road tunnel, a taxi ride) with their jumps from place to place, the time between the scenes too
// and not one column may be made by a read. A failure names the readers: give each a loaded-or-nothing read, never raise the count.
import './chrome.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCEN = (process.env.SCEN || 'idle,night,drive,flight,tunnel,taxi').split(',').filter(Boolean), SEC = +(process.env.SEC || 0);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fail = 0; const check = (what, ok, info) => { console.log((ok ? '✓ ' : '✗ ') + what + (ok ? '' : '\n    ' + info)); if (!ok) fail++; };
const who = by => Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} × ${k}`).join('\n    ');
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=640,400'] });
try {
  const page = await browser.newPage(); await page.setViewport({ width: 640, height: 400 }); page.on('pageerror', e => { console.log('page error:', e.message); fail++; });
  await page.evaluateOnNewDocument(() => localStorage.setItem('hsh.lang', '"en"'));
  page.on('console', m => { const t = m.text(); if (t.startsWith('[perf]')) console.log('  ' + t.slice(7)); });
  await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')), { waitUntil: 'domcontentloaded', timeout: 0 });
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await page.evaluate(js).catch(() => false)) return true; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('!!(window.G && G.UIStart && G.UIStart.demo && G.Lib && G.Perf)', 'the page');
  if (!await page.evaluate(() => typeof G.Perf.watch === 'function')) { console.log('✗ this build does not count the columns made by a read (Perf.watch)'); process.exitCode = 1; throw new Error('old build'); }
  await page.evaluate(() => {   // count the draws as the game does, draw nothing (software WebGL would take seconds per frame, tools/perf.mjs)
    const g = document.querySelector('canvas').getContext('webgl2'), S = G.Stats;
    g.drawElements = (m, n) => { S.draws++; S.tris += n / 3; }; g.drawArrays = (m, f, n) => { S.draws++; S.tris += n / 3; };
    g.drawElementsInstanced = (m, n, t, o, k) => { S.draws++; S.tris += n / 3 * k; }; g.drawArraysInstanced = (m, f, n, k) => { S.draws++; S.tris += (n - 2) * k; };
  });
  // 1. the start
  await page.evaluate(async () => { G.Perf.watch(); await G.Perf.start(); await G.Perf.settle(120000); });
  const start = await page.evaluate(() => G.Perf.rd);
  check(`the start of the game: no column made by a read (${start.n})`, start.n === 0, who(start.by));
  // 2. the scenes
  const res = await page.evaluate(async (names, sec) => { G.Perf.watch(); const r = await G.Perf.run(names, { sec: sec || undefined }); return { r: r.map(x => ({ name: x.name, skip: x.skip, reads: x.reads, by: x.readBy, gens: x.gens, fps: x.fps })), all: G.Perf.rd }; }, SCEN, SEC);
  let inScen = 0; const seen = {};
  for (const r of res.r) {
    if (r.skip) { console.log(`– ${r.name}: skipped (${r.skip})`); continue; }
    inScen += r.reads; for (const [k, n] of r.by) seen[k] = (seen[k] || 0) + n;
    check(`${r.name}: no column made by a read (${r.reads}; ${r.gens} frames made columns in all, ${r.fps} fps)`, r.reads === 0, r.by.map(([k, n]) => `${n} × ${k}`).join('\n    '));
  }
  const between = {}; for (const [k, n] of Object.entries(res.all.by)) { const d = n - (seen[k] || 0); if (d > 0) between[k] = d; }
  check(`between the scenes (the jumps from place to place): no column made by a read (${res.all.n - inScen})`, res.all.n - inScen === 0, who(between));
  // the whole stacks of the first few readers (build with MINIFY=0 to read the names)
  for (const st of [...(start.st || []), ...(res.all.st || [])]) console.log('  read from:\n' + st.split('\n').slice(2, 12).map(l => '    ' + l.trim()).join('\n'));
  check('at least three scenes ran', res.r.filter(r => !r.skip).length >= Math.min(3, SCEN.length), JSON.stringify(res.r.map(r => r.skip || r.name)));
} finally { await browser.close(); }
console.log(fail ? `\n${fail} failed` : '\nok');
process.exit(fail ? 1 : 0);

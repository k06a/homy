// A read never makes land: node tools/readgen.test.mjs
//   HTML=/path/to/index.html — another build;  SCEN=idle,drive — which scenes;  SEC=5 — seconds measured per scene
// A block read in a column that is not loaded used to make that column on the spot (Land.col): 3 to 30 ms taken from a frame, by a lamp
// looking for a roof, a driver feeling for a wall, a walker asking for the floor ahead, and worst exactly when the stream of columns
// is already behind. Who reads changes from run to run, so the rule is the land's own (32_land.js, block access): inside a frame a read
// of a column that is not loaded finds nothing and makes nothing; the land itself, every write and the player's own body make columns;
// outside a frame a read makes the column as ever. Here, in the built game in headless Chrome:
//  1. the rule itself, asked inside a frame of the game and outside one at places far from the loaded land: get, solid, occAt, raycast,
//     has, peek, firm; an own scope; a write; a direct call of col (the one way left to break the rule, and it is counted)
//  2. the start of the game and the scenes of the performance pipeline (98_perf.js PERF_SCEN: a still street, the town at night,
//     216 km/h across the land, a flight, a road tunnel, a taxi ride): not one column made inside a frame outside the own scopes
// The looks past the loaded land (blind reads) are printed with who looked: they cost nothing, but a system that keeps what it read
// there keeps a picture of nothing and has to ask Land.has first (Life.buildGrid).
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
  await page.evaluate(() => {   // count the draws as the game does, draw nothing (software WebGL would take seconds per frame, tools/perf.mjs)
    const g = document.querySelector('canvas').getContext('webgl2'), S = G.Stats;
    g.drawElements = (m, n) => { S.draws++; S.tris += n / 3; }; g.drawArrays = (m, f, n) => { S.draws++; S.tris += n / 3; };
    g.drawElementsInstanced = (m, n, t, o, k) => { S.draws++; S.tris += n / 3 * k; }; g.drawArraysInstanced = (m, f, n, k) => { S.draws++; S.tris += (n - 2) * k; };
  });
  // 2a. the start
  await page.evaluate(async () => { G.Perf.watch(); await G.Perf.start(); await G.Perf.settle(120000); });
  if (!await page.evaluate(() => typeof G.Walk.w.look === 'function')) { console.log('✗ this build has no loaded-or-nothing reads (Land.look)'); fail++; throw new Error('old build'); }
  const start = await page.evaluate(() => ({ fgen: G.Walk.w.fgen, rd: G.Perf.rd }));
  check(`the start of the game: no column made inside a frame outside the own scopes (${start.fgen})`, start.fgen === 0, 'Land.fgen ' + start.fgen);
  // 1. the rule. A probe runs once inside a frame (as the first thing of Walk.update) and once outside one, each at its own far places
  const R = await page.evaluate(async () => {
    const W = G.Walk, w = W.w, p = W.p, out = {};
    const at = k => { const X = Math.floor(p.x) + 6000 + k * 64, Z = Math.floor(p.z) + 6000, h = Math.ceil(w.T.at(X, Z)); return [X, h, Z]; };   // (a far place: not loaded, and the stream does not come there)
    const probe = k0 => {
      const o = {}, n0 = w.cols.size, f0 = w.fgen, m0 = w.rmiss;
      { const [X, h, Z] = at(k0); o.has = w.has(X, Z); o.get = w.get(X, h - 3, Z); o.solid = w.solid(X, h - 3, Z); o.occ = w.occAt(X, h, Z); o.peek = w.peek(X, h - 3, Z); o.firm = w.firm(X, h - 3, Z);
        o.ray = !!w.raycast(X + .5, h + 40, Z + .5, 0, -1, 0, 80, 0); o.made = w.cols.size - n0; o.miss = w.rmiss - m0; o.fgen = w.fgen - f0; }
      { const [X, h, Z] = at(k0 + 1), n = w.cols.size; w.sg++; try { o.ownSolid = w.solid(X, h - 3, Z); } finally { w.sg--; } o.ownMade = w.cols.size - n; o.ownHas = w.has(X, Z); o.fgenOwn = w.fgen - f0; }
      { const [X, h, Z] = at(k0 + 2), n = w.cols.size, id = w.get(Math.floor(p.x), Math.floor(p.y) - 1, Math.floor(p.z)) || 1; w.put(X, h + 5, Z, id); o.putMade = w.cols.size - n; o.putKept = w.get(X, h + 5, Z) === id; o.fgenPut = w.fgen - f0; }
      { const [X, , Z] = at(k0 + 3), n = w.cols.size; w.col(X >> 4, Z >> 4); o.colMade = w.cols.size - n; o.fgenCol = w.fgen - f0; }
      return o;
    };
    out.frame = await new Promise(res => { const f = W.update; W.update = function () { W.update = f; let o; try { o = probe(0); } catch (e) { o = { err: String(e && e.stack || e) }; } res(o); return f.apply(this, arguments); }; });
    out.free = probe(8);
    return out;
  });
  const F = R.frame, O = R.free; console.log('  inside a frame ' + JSON.stringify(F) + '\n  outside a frame ' + JSON.stringify(O));
  check('inside a frame a read of land that is not loaded finds nothing: no block, nothing solid, no thing, no hit of a ray', !F.err && F.get === 0 && F.solid === false && F.occ === 0 && F.peek === 0 && F.firm === false && F.ray === false && F.has === false, JSON.stringify(F));
  check('and makes nothing: the column is still not there, the look is counted', F.made === 0 && F.miss >= 1 && F.fgen === 0, JSON.stringify(F));
  check('an own scope makes the column and reads it (the land itself, the player\'s body)', F.ownSolid === true && F.ownMade === 1 && F.ownHas === true && F.fgenOwn === 0, JSON.stringify(F));
  check('a write makes the column and what is put is kept', F.putMade === 1 && F.putKept === true && F.fgenPut === 0, JSON.stringify(F));
  check('a direct call of col inside a frame makes the column and is counted as the fault it is', F.colMade === 1 && F.fgenCol === 1, JSON.stringify(F));
  check('outside a frame a read makes the column, as ever (the game being set up, a tool, a test)', O.has === true && O.solid === true && O.made === 1 && O.miss === 0 && O.ray === true && O.fgen === 0 && O.fgenCol === 0, JSON.stringify(O));
  // 2b. the scenes
  const res = await page.evaluate(async (names, sec) => { const w = G.Walk.w, f0 = w.fgen; G.Perf.watch(); const r = await G.Perf.run(names, { sec: sec || undefined });
    return { r: r.map(x => ({ name: x.name, skip: x.skip, reads: x.reads, blind: x.blind, by: x.blindBy, gens: x.gens, fps: x.fps })), fgen: G.Walk.w.fgen - (G.Walk.w === w ? f0 : 0), all: G.Perf.rd }; }, SCEN, SEC);
  let inScen = 0;
  for (const r of res.r) {
    if (r.skip) { console.log(`– ${r.name}: skipped (${r.skip})`); continue; }
    inScen += r.reads;
    check(`${r.name}: no column made inside a frame outside the own scopes (${r.reads}; ${r.gens} frames in which the land or the player's body made columns, ${r.fps} fps)`, r.reads === 0, 'Land.fgen grew by ' + r.reads);
    if (r.blind) console.log(`    ${r.blind} looks past the loaded land: ` + r.by.map(([k, n]) => `${n} × ${k}`).join(', '));
  }
  check(`between the scenes (the jumps from place to place): none either (${res.fgen - inScen})`, res.fgen - inScen === 0, 'Land.fgen grew by ' + (res.fgen - inScen));
  check('at least three scenes ran', res.r.filter(r => !r.skip).length >= Math.min(3, SCEN.length), JSON.stringify(res.r.map(r => r.skip || r.name)));
} finally { await browser.close(); }
console.log(fail ? `\n${fail} failed` : '\nok');
process.exit(fail ? 1 : 0);

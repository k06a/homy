// What a blast throws comes down to the ground: node tools/rubble.test.mjs
// After a blast with everything at rest, no block the blast laid (thrown rubble, what came down with a building) has nothing under it.
// The stones of a blast are laid where they were to land when the charge went off; the roof they were to land on may come down a
// moment later, and then they are let down too, the heap layer by layer (Crash.firm). The report: after a blast, scattered stones
// sometimes stop in the air (2026-12-03); in world 20261139 the first blast below left 15 of them 13 to 15 cells over the ground
import './chrome.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const SEED = +(process.env.SEED || 20261139), POW = +(process.env.POW || 0), K = (process.env.K || '0,1,4').split(',').map(Number);   // K: which of the places round home (0 a blast by a house, 1 and 4 open land, a smaller and the largest charge)
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0, args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  const page = await browser.newPage(); page.on('pageerror', e => console.log('PAGE ERROR', e.message));
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(ROOT, process.env.PAGE || 'index.html'));
  const ev = js => page.evaluate(js), until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${SEED}); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(4000);
  await ev(`(() => { const W = G.Walk; window.run = s => { for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; }; G.Law.harm = () => false; G.Fix.on = 0; if (!W.p.fly) W.act('fly'); window.H0 = [W.p.x, W.p.y, W.p.z]; return 1; })()`);
  let bad = 0; const errs = []; page.on('pageerror', e => errs.push(e.message));
  // the last blast goes off AMONG BODIES: one landing in five comes down where somebody stands (Occ.body, asked as a block lands) and
  // crumbles there. The cell kept for it was kept for good, and a stone laid on it hung one cell over the ground (the blast that
  // failed one run in several, by where the people of the town happened to be)
  for (const [k, bodies] of [...K.map(k => [k, 0]), [2, 1]]) {
    if (bodies) await ev(`(() => { const O = G.Occ, ob = O.body; let on = 0; window.unbody = () => { O.body = ob; G.Crash.land = cl; G.Boom.land = bl; }; O.body = function (x, y, z) { return on && ((x * 7 + z * 13 + y * 3) % 5 + 5) % 5 === 0 || ob.apply(this, arguments); };
      const cl = G.Crash.land, bl = G.Boom.land; G.Crash.land = function (p) { on++; try { return cl.call(this, p); } finally { on--; } }; G.Boom.land = function (p) { on++; try { return bl.call(this, p); } finally { on--; } }; return 1; })()`);
    const a = k * 2.4, d = 30 + k * 22, at = await ev(`(async () => { const W = G.Walk, w = W.w, p = W.p, x = Math.floor(H0[0] + Math.sin(${a}) * ${d}), z = Math.floor(H0[2] + Math.cos(${a}) * ${d}); Object.assign(p, { x: x + .5, z: z + 20.5, vy: 0 }); for (let i = 0; i < 8; i++) { const t = performance.now(); do { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } while (!w._idle && performance.now() - t < 1200); } let y = 250; while (y > 2 && !(w.get(x, y, z) && w.transp[w.get(x, y, z)] !== 2)) y--; p.y = y + 25; return [x, y + 1 + ${k % 3 === 2 ? 6 : 0}, z]; })()`);
    await ev(`(() => { G.Boom.add(${at[0]}, ${at[1]}, ${at[2]}, (${POW} || G.BOOM.top) - ${(k % 2) * 3}, .2, true); return 1; })()`);
    await ev('run(1.5)'); for (let i = 0; i < 160 && await ev('G.Boom.jobs.length + G.Boom.list.length'); i++) await ev('run(.25)');
    for (let i = 0; i < 60; i++) { await ev('run(.5)'); await sleep(250); if (!(await ev('G.Crash.wait.size + G.Crash.jobs.size + (G.Crash.bat ? 1 : 0) + G.Boom.aft.length + G.Crash.list.length + G.Crash.parts.length + G.Boom.q.length + (G.Flood.busy() ? 1 : 0)'))) break; }
    await ev('run(3)');
    const r = await ev(`(() => { const w = G.Walk.w, C = G.Crash, c = G.Hist.list.filter(c => c.e === '🧨').pop(); if (!c) return { no: 1 }; const R = c.rec, L = [], seen = new Set(); let lay = 0;
      for (let i = 0; i < R.length; i++) { const id = R.to(i); if (!id || w.transp[id] === 2) continue; const x = R.x(i), y = R.y(i), z = R.z(i), k = x + ',' + y + ',' + z; if (seen.has(k) || w.get(x, y, z) !== id) continue; seen.add(k); lay++;
        const u = w.get(x, y - 1, z), solid = q => q && w.transp[q] !== 2; if (solid(u) || w.occAt(x, y - 1, z)) continue;
        let n = 0; for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0]]) if (solid(w.get(x + dx, y + dy, z + dz))) n++;
        let g = y - 1; while (g > 1 && !solid(w.get(x, g, z))) g--;
        L.push([x, y, z, 'under:' + u, 'sides:' + n, 'drop:' + (y - 1 - g), 'row:' + i + '/' + R.length]); }
      return { cells: R.length, lay, hang: L.length, ex: L.slice(0, 8), inHist: G.Hist.list.indexOf(c) >= 0, wait: C.wait.has(c) }; })()`);
    if (bodies) await ev('unbody(), 1');
    console.log('blast', k, JSON.stringify(at), 'charge', k % 2 ? 'top - 3' : 'top', bodies ? 'among bodies' : '', JSON.stringify(r)); bad += r.hang || 0;
    assert(!r.no && r.lay > 500, 'the blast threw rubble that lies: ' + r.lay); assert.equal(r.hang, 0, 'no block the blast laid has nothing under it: ' + JSON.stringify(r.ex));
  }
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${K.length + 1} blasts, one among bodies: all the rubble lies on something`);
} finally { await browser.close(); }

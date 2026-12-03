// Water thrown by a blast is spray: it stays only where the land holds it. node tools/spray.test.mjs
// Anton (2026-12-03, build 566) found a street of his town under a sheet of water one cell deep and 600 cells long, cars driving in
// it, and asked whether rain could have done that: rain may leave puddles in pits only. Rain puts no water into the world. The water
// was the river's: charges set off in the river by the bridge tore balls of water out of it, every cell that flew came down as a
// cell of water (8400 from one charge of power 9, the endless river filled the hole again at once), and the cells ran to the lowest
// place around, the street between its banks: 5000 of them lay on the road after one charge. Each was a drop of the water engine on
// its way, and every drop that stood on the sheet searched the whole sheet: Flood.tick held the frame for 8.1 s.
// The rule (docs/ARCHITECTURE.md, Liquids): water that came down from the air is spray, and a cell of it is water again only where
// the land holds it (Flood.holds: something under it, all four sides closed). The same world, the same charge:
// 1. the water of the ball flies (the blast still throws it), 2. no sheet of water lies on the road, 3. no water above the river has
// an open side or nothing under it (no film, no sheet), 4. the water engine had a handful of drops to move, not thousands.
import './chrome.mjs';   // Chrome as shipped in cloud containers
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CODE = '01fe0b065f0c01441c480030aa80890c010a0004000000000000000012a5040280';   // the world of the report (seed 6227467: a town, a river, a lake)
const BX = -54, BZ = -75, N = 9;   // in the river, 20 cells north of the bridge of the street (z -54..-12)
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewport({ width: 640, height: 360, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')), { timeout: 120000 });
  const until = async (js, what) => { for (let i = 0; i < 1200; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); G.UIStart.typed(${JSON.stringify(CODE)}); 1`); await sleep(6000);
  await ev('G.Game.play(); 1'); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(6000);
  await ev(`(() => { const g = document.getElementById('c').getContext('webgl2'); for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) g[f] = () => {}; return 1 })()`);   // nothing is looked at: no frame is drawn
  await ev(`(() => { const W = G.Walk, p = W.p, w = W.w, B = w.B, F = G.Flood; if (!p.fly) W.act('fly'); G.Law.harm = () => false; G.Fix.on = 0;
    const here = () => { p.x = ${BX - 10}; p.z = ${BZ + 40}; p.y = 80; p.vy = 0; }; here();
    window.run = s => { for (let i = 0; i < s * 60; i++) { here(); W.update(1 / 60); } return 1; };
    window.water = id => !!id && w.pm[id] === G.MAT.water;
    const road = new Set([].concat(B.asph, B.line, B.walk, B.curb)), shut = (x, y, z) => { const id = w.get(x, y, z); return !!id && !w.plant[id]; };
    // the water above the river in the box round the charge: all of it, what lies on a block of a road, what has an open side or no floor
    window.cnt = L => { let all = 0, onRoad = 0, film = 0, hi = 0; for (let z = ${BZ} - 100; z <= ${BZ} + 110; z++) for (let x = ${BX} - 200; x <= ${BX} + 120; x++) for (let y = L + 1; y < 120; y++) { if (!water(w.get(x, y, z))) continue;
      all++; if (y > hi) hi = y; if (road.has(w.get(x, y - 1, z))) onRoad++; if (!(shut(x, y - 1, z) && shut(x + 1, y, z) && shut(x - 1, y, z) && shut(x, y, z + 1) && shut(x, y, z - 1))) film++; } return { all, onRoad, film, hi }; };
    window.DMAX = 0; window.TMAX = 0; const T = F.tick.bind(F); F.tick = w => { const t = performance.now(); DMAX = Math.max(DMAX, F.dr.length); T(w); TMAX = Math.max(TMAX, performance.now() - t); };
    return 1 })()`);
  await until(`(() => { const w = G.Walk.w, p = G.Walk.p, t = performance.now(); do w.update(p.x, p.y, p.z, 200, w.fx, w.fz); while (!w._idle && performance.now() - t < 8000); return w._idle })()`, 'the land');
  await ev('run(2)');
  const top = await ev(`(() => { const w = G.Walk.w; let y = 140; while (y > 0 && !w.get(${BX}, y, ${BZ})) y--; return [y, water(w.get(${BX}, y, ${BZ})), water(w.get(${BX}, y - 4, ${BZ}))]; })()`);
  assert.ok(top[1] && top[2], `the charge stands on the river (the top block at ${BX}, ${BZ} is at ${top[0]}: water ${top[1]}, deep ${top[2]}); the world of the code has changed, pick the river again`);
  const L = top[0], c0 = await ev(`cnt(${L})`), h0 = await ev('G.Hist.at');
  assert.equal(c0.onRoad, 0, 'the road is dry before the blast');
  await ev(`(() => { const W = G.Walk, w = W.w; W.setMode('boom'); G.Boom.setPow(${N}); G.Boom.last = 0; G.Build.tap({ x: ${BX}, y: ${L}, z: ${BZ}, nx: 0, ny: 1, nz: 0, id: w.get(${BX}, ${L}, ${BZ}) }); W.setMode('walk'); return 1 })()`);
  await ev('run(10.4)'); await until('(run(.5), !G.Boom.jobs.length && !G.Crash.jobs.size && !G.Crash.bat)', 'gravity'); await ev('run(4)');
  for (let k = 0; k < 400 && (await ev('G.Hist.at')) === h0; k++) await ev('run(.5)');
  for (let k = 0; k < 200 && await ev('(run(1), G.Flood.dr.length || G.Flood.hq.length || G.Crash.list.some(q => q.cmd) || G.Boom.q.length)'); k++) await sleep(20);
  await ev('G.Crash.settle(); run(3)');
  const c = await ev(`(() => { const c = G.Hist.list[G.Hist.at - 1], R = c.rec; let out = 0, back = 0; for (let i = 0; i < R.length; i++) { if (water(R.was(i)) && !R.to(i)) out++; if (water(R.to(i))) back++; } return [G.Hist.at, out, back]; })()`);
  const c1 = await ev(`cnt(${L})`), dm = await ev('DMAX'), tm = Math.round(await ev('TMAX'));
  console.log(`a charge of power ${N} in the river at ${BX}, ${L}, ${BZ}: ${c[1]} cells of water torn out, ${c[2]} came down as water; above the river ${c1.all} cells of water (${c0.all} before), ${c1.onRoad} on the road, ${c1.film} with an open side (${c0.film} before); the most drops at once ${dm}, the longest tick ${tm} ms`);
  assert.equal(c[0], h0 + 1, 'one step of the history'); assert.ok(c[1] > 3000, `the blast tears the water of the ball out (${c[1]} cells)`);
  pass(`the blast throws the water of the river: ${c[1]} cells torn out`);
  assert.ok(c1.onRoad < 100, `no sheet of water lies on the road (${c1.onRoad} cells of water over its blocks, each closed in by rubble; 5056 before the rule)`);
  pass(`no sheet on the road: ${c1.onRoad} cells of water over its blocks, each in a hole of the rubble`);
  assert.equal(c1.film, c0.film, `no water above the river has an open side or nothing under it (${c1.film} cells, ${c0.film} before the blast; 8407 came down before the rule)`);
  assert.ok(c1.all - c0.all < 600, `what stays is puddles in holes, not a flood (${c1.all - c0.all} cells)`);
  pass(`${c1.all - c0.all} cells stay, each in a hole that holds it`);
  assert.ok(dm < 300, `the water engine moved a handful of drops (${dm} at once; 1933 before the rule)`);
  pass(`the most drops at once: ${dm}`);
  await ev('G.Build.undoLast(); 1'); await ev('run(1)');
  assert.deepEqual(await ev(`cnt(${L})`), c0, 'undo takes the puddles back');
  pass('undo gives the water back as it was');
  assert.deepEqual(errs, [], 'no errors');
  console.log('spray: ok');
} finally { await browser.close(); }

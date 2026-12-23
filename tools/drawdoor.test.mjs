// What a draw is told goes through one door, whichever renderer draws (docs/ARCHITECTURE.md "One door for what a draw is told"):
// node tools/test.mjs drawdoor
// The flying cubes of an eruption stood round the origin of the world, four times their size, when the second renderer drew the
// frame: the crater threw them 750 cells away, and they rose out of the ground by the home. The cubes (and the smoke, the first
// person's own body, a hanging load, a jet, the marks of the block tools) told their matrix to the first renderer alone, so the
// second one drew them on the matrix of whatever was drawn before them.
//  1. (the sources) no file tells a mesh its matrix, its light or its slot colours past the door (useModel, useLit, useSlots):
//     a write of uModel, uLit, uSlotCol or uSlotMat stands in the door and in the frame set-up of each renderer only;
//  2. (the page, the first renderer) a cube thrown at a place is drawn on the matrix of the cubes: 1/16 of a cell about the first
//     cube, and the smoke on its own: 1/8 of a cell about the cell of the eye;
//  3. the second renderer is told the same for the same frame, and the matrix left for what comes next is the one of the blocks.
import './chrome.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ----- 1. the sources -----
{
  const dir = path.join(ROOT, 'src/game'), bad = [];
  // the door itself and the set-up of a frame (20_gl.js), the depth pass that stands in for the main program (21_sun.js), the far
  // program of the first renderer (20_gl_far.js), the second renderer (20_wgpu*.js)
  const own = /^(20_gl|20_gl_far|21_sun|20_wgpu\w*)\.js$/;
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.js') || own.test(f)) continue;
    fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((l, i) => {
      if (/gl\.uniform\w+\(\s*(PM\.)?\w+\.(uModel|uLit|uSlotCol|uSlotMat)\b/.test(l) || /Wgpu\.(setModel|setLit|setSlots)\(/.test(l)) bad.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(bad, [], 'a matrix, a light or slot colours told past the door (useModel, useLit, useSlots of 20_gl.js)');
  const gl = fs.readFileSync(path.join(dir, '20_gl.js'), 'utf8');
  for (const n of ['useModel', 'useLit', 'useSlots']) assert.ok(new RegExp(`function ${n}\\(`).test(gl), `the door ${n} is in 20_gl.js`);
  console.log('ok 1 the sources tell a draw its matrix, light and slots through the door only');
}

// ----- 2, 3. the page -----
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'),
  headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--enable-unsafe-webgpu', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-background-timer-throttling'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 800, height: 500, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')), { timeout: 120000 });
  await sleep(1000);
  await page.evaluate(() => {
    const code = G.Seed.enc(Object.assign({ type: 'cottage', site: ['town', 'river'], biome: 'meadow', extras: ['furnish'] }, G.GENV), 4242);
    G.UIStart.typed(code); G.Game.play();
  });
  await page.waitForFunction('!!G.Walk.w', { timeout: 120000 });
  await sleep(3000);
  // one frame with cubes and smoke 300 cells from the eye, as the renderer `how` draws it: the matrices their meshes were drawn on.
  // 'rec': what the second renderer is told as it records the frame; 'gl': the first renderer, read at the uniform of the main program
  const frame = how => page.evaluate(how => {
    const W = G.Walk, p = W.p, w = W.w, C = G.Crash, S = G.Smoke, Wg = G.Wgpu, at = [Math.floor(p.x) + 300, Math.floor(p.y) + 40, Math.floor(p.z) + 200];
    C.list.length = 0; S.list.length = 0;
    const id = w.bid(G.MAT.stone, '#808080');
    C.dust(at[0], at[1], at[2], id, 0, 0, 0, 60, 2, 0); C.dirty = true;
    { const q = S.puff('ash', p.x + 6, p.y + 3, p.z + 6, 0, 0, 0, 3, 60); q.t = 5; q.a = .4; }   // (a puff some seconds old: it covers something)
    const seen = [], Mesh = G.dbg.Mesh, dm = Wg.drawMesh, md = Mesh.prototype.draw, gl = document.getElementById('c').getContext('webgl2');
    // (the first renderer: the program in use at the draw is asked; the depth pass of the shadows has no uLit)
    const uni = () => { const P = gl.getParameter(gl.CURRENT_PROGRAM); if (!P) return null; const a = gl.getUniformLocation(P, 'uModel'), b = gl.getUniformLocation(P, 'uLit'); return a ? [Array.from(gl.getUniform(P, a)), b ? gl.getUniform(P, b) : 1] : null; };
    if (how === 'rec') Wg.drawMesh = function (m, q0, n, mats, count) { if (!this.inSh) seen.push([m, Array.from(this.curM), this.curLit]); return dm.call(this, m, q0, n, mats, count); };
    else Mesh.prototype.draw = function (q0, n) { const v = uni(); if (v) seen.push([this, v[0], v[1]]); return md.call(this, q0, n); };
    let after = null;
    try { G.Render.frame(performance.now() / 1000, 0); after = how === 'rec' ? Array.from(Wg.curM) : null; }
    finally { Wg.drawMesh = dm; Mesh.prototype.draw = md; }
    if (how === 'rec' && !Wg.active) return { skip: Wg.err || Wg.state };
    const of = m => seen.filter(s => s[0] === m).map(s => [s[1], s[2]]);
    return { at, cube: of(C.mesh), smoke: of(S.mesh), eye: Array.from(W.cam.eye), after, n: seen.length };
  }, how);
  const check = (r, how) => {
    assert.ok(!r.skip, `${how}: the renderer draws the frame (${r.skip})`);
    assert.ok(r.n > 3, `${how}: the frame draws meshes (${r.n})`);
    assert.ok(r.cube.length >= 1, `${how}: the flying cube is drawn`);
    for (const [M, lit] of r.cube) {
      assert.deepEqual([M[0], M[5], M[10]], [1 / 16, 1 / 16, 1 / 16], `${how}: a cube is drawn in sixteenths of a cell, not on the matrix of what was drawn before it`);
      assert.deepEqual([M[12], M[13], M[14]], r.at, `${how}: about the cell of the first cube`);
      assert.equal(lit, 1);
    }
    assert.ok(r.smoke.length >= 1, `${how}: the smoke is drawn`);
    for (const [M] of r.smoke) {
      assert.equal(M[0], 1 / 8, `${how}: smoke is drawn in eighths of a cell`);
      assert.deepEqual([M[12], M[13], M[14]], r.eye.map(Math.floor), `${how}: about the cell of the eye`);
    }
    if (r.after) assert.deepEqual(r.after, [.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, 0, 0, 0, 1], `${how}: what comes after is drawn on the matrix of the blocks again`);
  };
  check(await frame('gl'), 'first renderer');
  console.log('ok 2 the first renderer draws the cubes and the smoke on their own matrices');
  const has = await page.evaluate(async () => { if (!navigator.gpu) return false; try { await G.Wgpu.ensure(false); G.Wgpu.set(true); return !!G.Wgpu.dev; } catch (e) { return false; } });
  if (has) { await sleep(500); check(await frame('rec'), 'second renderer'); console.log('ok 3 the second renderer is told the same'); }
  else console.log('skipped 3 (no WebGPU adapter in this headless environment)');
  assert.deepEqual(errs, [], '0 page errors');
  console.log('\n✅ drawdoor.test ok');
} finally { await browser.close(); }

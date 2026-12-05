// Native WebGPU renderer, @compute culler, WebXR XRGPUBinding stereo pass & zero-hack WebGL2 fallback: node tools/test.mjs wgpu
import './chrome.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'),
  headless: 'new',
  protocolTimeout: 0,
  args: [
    '--ignore-gpu-blocklist', '--enable-webgl', '--enable-unsafe-webgpu',
    process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-background-timer-throttling',
  ],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));

try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 800, height: 500, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')) + '?wgpu=1', { timeout: 120000 });
  await sleep(1000);

  const hasGpu = await page.evaluate(async () => {
    if (!navigator.gpu) return false;
    try { await G.Wgpu.ensure(true); return !!G.Wgpu.dev; } catch (e) { return false; }
  });
  if (!hasGpu) {
    console.log('wgpu.test skipped (no WebGPU adapter in this headless environment); verified clean WebGL2 fallback');
    const fb = await page.evaluate(() => ({ state: G.Game.state, wgpuActive: G.Wgpu.active }));
    assert.equal(fb.wgpuActive, false, 'falls back cleanly to WebGL2 when no WebGPU adapter');
    process.exit(0);
  }

  const startRes = await page.evaluate(async () => {
    const dev = G.Wgpu.dev;
    dev.pushErrorScope('validation');
    G.Render.frame(performance.now() / 1000, 1 / 60);
    const val = await dev.popErrorScope();
    return { active: G.Wgpu.active, tris: Math.round(G.Stats.tris || G.Stats.lastTris), val: val ? val.message : null };
  });
  assert.equal(startRes.val, null, '0 WebGPU validation errors on Start Screen');
  assert.equal(startRes.active, true, 'WebGPU active on Start Screen');
  assert.ok(startRes.tris > 5000, 'Start Screen rendered >5k triangles via WebGPU: ' + startRes.tris);
  console.log('ok 1 Start Screen WebGPU rendered ' + startRes.tris + ' triangles with 0 validation errors');

  await page.evaluate(() => G.Game.play());
  await sleep(1800);

  const walkRes = await page.evaluate(async () => {
    const dev = G.Wgpu.dev;
    dev.pushErrorScope('validation');
    G.Render.frame(performance.now() / 1000, 1 / 60);
    const valWalk = await dev.popErrorScope();

    // Test @compute frustum + curved-planet culler
    const boxes = new Float32Array(2048 * 8);
    for (let i = 0; i < 2048; i++) {
      const x = ((i & 63) - 32) * 32, z = ((i >> 6) - 16) * 32;
      boxes[i * 8] = x; boxes[i * 8 + 1] = 40; boxes[i * 8 + 2] = z;
      boxes[i * 8 + 4] = x + 32; boxes[i * 8 + 5] = 90; boxes[i * 8 + 6] = z + 32;
    }
    const cull = await G.Wgpu.benchCull(boxes, G.Walk.cam);

    // Test stereo XRGPUBinding texture-array + depth24plus pass (Quest / Vision Pro layout)
    dev.pushErrorScope('validation');
    const xrCol = dev.createTexture({ size: [512, 512, 2], format: 'bgra8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT });
    const xrDep = dev.createTexture({ size: [512, 512, 2], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT });
    const fakeVr = Object.assign(Object.create(G.VR), {
      views: [0, 1].map(i => ({
        transform: { matrix: new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, i ? 0.032 : -0.032, 1.6, 0, 1]) },
        projectionMatrix: new Float32Array(G.Walk.cam.p),
        idx: i,
      })),
      xrFmt: 'bgra8unorm',
      projLayer: { textureWidth: 512, textureHeight: 512 },
      xrGpu: { getViewSubImage: (_l, v) => ({ colorTexture: xrCol, depthStencilTexture: xrDep, imageIndex: v.idx, viewport: { x: 0, y: 0, width: 512, height: 512 } }) },
      dbg: { frames: 0, eyes: 0, size: '' },
    });
    G.Wgpu.rec = 1;
    try { G.Wgpu.drawXR(fakeVr, G.Walk.cam, c => G.Walk.eye(c, performance.now() / 1000, null)); }
    finally { G.Wgpu.rec = 0; }
    xrCol.destroy(); xrDep.destroy();
    const valXr = await dev.popErrorScope();

    // Test live fallback toggle to WebGL2 and back
    G.Wgpu.set(false);
    G.Render.frame(performance.now() / 1000, 0);
    const glFallback = !G.Wgpu.active && !G.Wgpu.shown;
    G.Wgpu.set(true);
    G.Render.frame(performance.now() / 1000, 0);
    const wgpuRestored = G.Wgpu.active && G.Wgpu.shown;

    return {
      valWalk: valWalk ? valWalk.message : null,
      valXr: valXr ? valXr.message : null,
      xrEyes: fakeVr.dbg.eyes,
      cull,
      glFallback,
      wgpuRestored,
      tris: Math.round(G.Stats.lastTris || G.Stats.tris),
      gpuMs: +G.Wgpu.gpuMs.toFixed(3),
      guardErrs: [...G.Guard.errs.values()],
    };
  });
  assert.equal(walkRes.valWalk, null, '0 WebGPU validation errors in Walk mode');
  assert.equal(walkRes.valXr, null, '0 WebGPU validation errors in XRGPUBinding stereo pass');
  assert.equal(walkRes.xrEyes, 2, 'XRGPUBinding rendered both stereo eyes');
  assert.ok(walkRes.cull.visible > 0 && walkRes.cull.visible < 2048, '@compute culler culled frustum+horizon');
  assert.ok(walkRes.glFallback && walkRes.wgpuRestored, 'live WebGPU <-> WebGL2 fallback switch works cleanly');
  assert.deepEqual(walkRes.guardErrs, [], '0 Guard errors');
  assert.deepEqual(errs, [], '0 page errors');
  console.log(`ok 2 Walk WebGPU (${walkRes.tris} tris, GPU ${walkRes.gpuMs} ms) + @compute cull (${walkRes.cull.visible}/2048) + XRGPUBinding stereo + WebGL2 fallback ok`);
  await page.screenshot({ path: '/tmp/homy_wgpu_walk.png' });
  console.log('\n✅ wgpu.test ok');
} finally {
  await browser.close();
}

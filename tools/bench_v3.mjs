// Performance & Memory Architecture v3 Benchmark Suite: node tools/bench_v3.mjs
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
  const page = await browser.newPage();
  await page.setViewport({ width: 960, height: 600, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')) + '?wgpu=1', { timeout: 120000 });
  await sleep(1000);

  // 1. Create New World instant handoff benchmark
  const createBench = await page.evaluate(async () => {
    G.UIStart.typed('0108e5433a5801417c600030990053040100000000000000000000001846170180');
    const t0 = performance.now();
    G.Game.play();
    const enterMs = +(performance.now() - t0).toFixed(2);
    let houseQuads = 0;
    if (G.Walk.w._bootLot) for (const g of G.Walk.w._bootLot.groups) if (g) houseQuads += g.no + g.nt;
    return { enterMs, houseQuads, furnBatches: G.Walk.w.fb.size };
  });
  console.log('1. New World Create Handoff:', createBench);
  assert.ok(createBench.enterMs < 150 && createBench.houseQuads > 10000, 'Instant <150ms Create World with full house on Frame 1');

  await sleep(4000);

  // 2. coldEnc zero-allocation packing throughput + SoA _grpSync + Dual-Context VBO VRAM deduplication + WebGPU/WebGL2 frame bench
  const archBench = await page.evaluate(async () => {
    const w = G.Walk.w;
    // coldEnc throughput
    const ch = new Uint16Array(4096), map = new Uint16Array(65536);
    for (let i = 0; i < 4096; i++) ch[i] = (i & 7) + 1;
    const tc0 = performance.now();
    for (let i = 0; i < 2000; i++) G.coldEnc(ch, map);
    const coldMsPer1k = +((performance.now() - tc0) / 2).toFixed(2);

    // SoA _grpSync frustum scan over 1000 frames
    const GL = w._grpSync(), GB = w._grpBox, cam = G.Walk.cam;
    const ts0 = performance.now();
    let visSum = 0;
    for (let f = 0; f < 1000; f++) {
      for (let i = 0, n = GL.length; i < n; i++) {
        const o = i * 6;
        if (cam.boxVisible(GB[o], GB[o + 1], GB[o + 2], GB[o + 3], GB[o + 4], GB[o + 5])) visSum++;
      }
    }
    const soaCull1kFramesMs = +(performance.now() - ts0).toFixed(2);

    // Check deferred WebGL VBO upload while WebGPU is active
    let deferredGlVbos = 0, totalGroups = 0;
    for (const g of w.groups.values()) {
      totalGroups++;
      if (g.mesh && g.mesh._glDirty) deferredGlVbos++;
    }

    // Measure 60 frames WebGPU CPU + GPU timestamp
    let wgpuCpuMs = -1, wgpuGpuMs = -1;
    if (G.Wgpu.dev) {
      await G.Wgpu.ensure(true);
      const t0 = performance.now();
      for (let i = 0; i < 60; i++) G.Render.frame((performance.now() + i * 16) / 1000, 0);
      await G.Wgpu.dev.queue.onSubmittedWorkDone();
      wgpuCpuMs = +((performance.now() - t0) / 60).toFixed(2);
      wgpuGpuMs = +G.Wgpu.gpuMs.toFixed(3);
    }

    // Measure ViewSnap pack + cold Save.resume
    const tp0 = performance.now();
    G.Save.now();
    const saveSnapMs = +(performance.now() - tp0).toFixed(2);
    const saveId = G.Save.id;

    return {
      coldMsPer1kChunks: coldMsPer1k,
      soaCull1kFramesMs,
      visAvg: Math.round(visSum / 1000),
      totalGroups,
      deferredGlVbos,
      wgpuCpuMs,
      wgpuGpuMs,
      saveSnapMs,
      memMb: +G.Mem.mb().toFixed(1),
      cols: w.cols.size,
      frz: G.Guard.frz.length,
      errs: G.Guard.errs.size,
      saveId,
    };
  });
  console.log('2. Engine Architecture v3 Benchmarks:', JSON.stringify(archBench, null, 2));
  assert.equal(archBench.frz, 0, '0 freezes');
  assert.equal(archBench.errs, 0, '0 errors');
  assert.ok(archBench.coldMsPer1kChunks < 80, 'coldEnc packs 1000 chunks in <80ms: ' + archBench.coldMsPer1kChunks);
  assert.ok(archBench.soaCull1kFramesMs < 35, 'SoA frustum cull scans 1000 frames in <35ms: ' + archBench.soaCull1kFramesMs);
  if (archBench.wgpuCpuMs > 0 && archBench.totalGroups > 0) {
    assert.ok(archBench.deferredGlVbos > 0, 'Duplicate WebGL VBO uploads skipped while WebGPU is active (' + archBench.deferredGlVbos + '/' + archBench.totalGroups + ')');
  }
  console.log('\n✅ bench_v3 ok');
} finally {
  await browser.close();
}

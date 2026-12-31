// Native WebGPU renderer: 4-cascade shadows, volumetric sun beams, matte procedural voxels, @compute culler, XRGPUBinding & WebGL2 fallback: node tools/test.mjs wgpu
// @parts PART=walk,grass
import './chrome.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
    // (WebGPU without a graphics card: the canvas of the page and WebGPU share a picture only through Vulkan. Without these the process
    // of the GPU fell at the first frame, "Instance dropped in popErrorScope")
    ...(process.platform === 'darwin' ? [] : ['--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader']),
    '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-background-timer-throttling',
  ],
});
const PARTS = (process.env.PART || 'walk,grass').split(',');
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

  await page.evaluate(() => {
    const code = G.Seed.enc(Object.assign({ type: 'cottage', site: ['town', 'river'], biome: 'meadow', extras: ['furnish'] }, G.GENV), 4242);
    G.UIStart.typed(code);
    G.Game.play();
  });
  await sleep(3000);

  if (PARTS.includes('walk')) {
  const walkRes = await page.evaluate(async () => {
    const dev = G.Wgpu.dev;
    G.Wx.mode = 1; G.Wx.dirty = true;
    for (let i = 0; i < 6; i++) G.Wx.tick(0.1, G.Walk.p, G.Walk.w, false);
    G.Walk.dayT = 140; G.Sky.t = 140; G.Sky.tick(0.016, 140);
    G.Walk.p.fly = true; G.Walk.p.vx = G.Walk.p.vy = G.Walk.p.vz = 0;
    G.Walk.p.x = -12; G.Walk.p.z = 55; G.Walk.p.y = 75; G.Walk.eyeY = 82;
    G.Walk.p.yaw = 1.45; G.Walk.p.pitch = -0.18;

    dev.pushErrorScope('validation');
    G.Shadow.on = true; G.Shadow.off();
    for (let i = 0; i < 10; i++) G.Render.frame(10 + i * 0.05, 0.016);
    const valWalk = await dev.popErrorScope();
    // a buffer that grows (or a mesh that goes) between two passes of one frame: the first pass still holds the old one until it is sent
    dev.pushErrorScope('validation');
    const enc0 = G.Wgpu.encodeScenePass; G.Wgpu.encodeScenePass = function () { this.quadIdx(this.qIdxCap + 1); return enc0.apply(this, arguments); };
    try { G.Render.frame(10.6, 0.016); } finally { G.Wgpu.encodeScenePass = enc0; }
    const valGrow = await dev.popErrorScope();

    const grab = async () => {
      const w = G.Render.rt.w, h = G.Render.rt.h, bpr = (w * 4 + 255) & ~255;
      const outTex = dev.createTexture({ size: [w, h], format: G.Wgpu.fmt, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
      const rdBuf = dev.createBuffer({ size: bpr * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const pipes = G.Wgpu.initPipes(dev, 'rgba16float');
      const enc = dev.createCommandEncoder();
      const ppass = enc.beginRenderPass({ colorAttachments: [{ view: outTex.createView(), clearValue: { r: 0, g: 0, b: 0, a: 1 }, loadOp: 'clear', storeOp: 'store' }] });
      ppass.setPipeline(pipes.pPost); ppass.setBindGroup(0, G.Wgpu.postBG); ppass.draw(3, 1, 0, 0); ppass.end();
      enc.copyTextureToBuffer({ texture: outTex }, { buffer: rdBuf, bytesPerRow: bpr }, [w, h]);
      dev.queue.submit([enc.finish()]);
      await rdBuf.mapAsync(GPUMapMode.READ);
      const u8 = new Uint8Array(rdBuf.getMappedRange()).slice();
      rdBuf.unmap(); rdBuf.destroy(); outTex.destroy();
      return { u8, w, h, bpr };
    };

    const withSh = await grab();
    const put = (i, v) => { const o = G.Wgpu.postData[i]; G.Wgpu.postData[i] = v; dev.queue.writeBuffer(G.Wgpu.postBuf, 0, G.Wgpu.postData); return o; };
    const air = put(12, 0), noRay = await grab(); put(12, air);   // (the light in the air left out of the post pass: the rest of the picture is the same)
    const sat = put(19, -1), noTone = await grab(); put(19, sat);
    G.Shadow.on = false; G.Shadow.off();
    for (let i = 0; i < 4; i++) G.Render.frame(11 + i * 0.05, 0.016);
    const noSh = await grab();
    G.Shadow.on = true; G.Shadow.off();
    for (let i = 0; i < 6; i++) G.Render.frame(12 + i * 0.05, 0.016);

    let shDarkPx = 0, rayLitPx = 0, tonePx = 0, overWhitePx = 0;
    const { w, h, bpr } = withSh;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = y * bpr + x * 4;
      const lw = withSh.u8[o] + withSh.u8[o + 1] + withSh.u8[o + 2];
      const ln = noSh.u8[o] + noSh.u8[o + 1] + noSh.u8[o + 2];
      const lr = noRay.u8[o] + noRay.u8[o + 1] + noRay.u8[o + 2];
      if (ln - lw > 25) shDarkPx++;
      if (lw - lr > 6) rayLitPx++;
      if (Math.abs(withSh.u8[o] - noTone.u8[o]) + Math.abs(withSh.u8[o + 1] - noTone.u8[o + 1]) + Math.abs(withSh.u8[o + 2] - noTone.u8[o + 2]) > 6) tonePx++;
    }

    // no matte surface is blown out: looked at from above, with no sky in the picture (a cloud in the sun is white, and may be)
    G.Walk.p.pitch = -0.95; for (let i = 0; i < 4; i++) G.Render.frame(13 + i * 0.05, 0.016);
    { const a = await grab(); for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const o = y * a.bpr + x * 4; if (a.u8[o] === 255 && a.u8[o + 1] === 255 && a.u8[o + 2] === 255) overWhitePx++; } }
    G.Walk.p.pitch = -0.18; for (let i = 0; i < 2; i++) G.Render.frame(14 + i * 0.05, 0.016);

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
    G.Wgpu.beginRec(512, 512);
    try { G.Wgpu.drawXR(fakeVr, G.Walk.cam, c => G.Walk.eye(c, performance.now() / 1000, null)); }
    finally { G.Wgpu.rec = 0; }
    xrCol.destroy(); xrDep.destroy();
    const valXr = await dev.popErrorScope();

    // Test live fallback toggle to WebGL2 and back
    G.Wgpu.set(false);
    G.Render.frame(performance.now() / 1000, 0);
    const glFallback = !G.Wgpu.active && !G.Wgpu.shown;
    G.Wgpu.set(true);
    // (a frame for the picture of a save is drawn by WebGL2, Wgpu.canFrame: the switch is back once such frames are over)
    for (let i = 0; i < 40 && !G.Wgpu.active; i++) { await new Promise(r => setTimeout(r, 50)); G.Render.frame(performance.now() / 1000, 0); }
    const wgpuHeld = JSON.stringify({ state: G.Wgpu.state, err: G.Wgpu.err, can: G.Wgpu.canFrame(), thumb: !!G.Save.wantThumb, active: G.Wgpu.active, shown: G.Wgpu.shown, glFallback });
    const wgpuRestored = G.Wgpu.active && G.Wgpu.shown;

    return {
      valWalk: valWalk ? valWalk.message : null,
      valGrow: valGrow ? valGrow.message : null,
      valXr: valXr ? valXr.message : null,
      xrEyes: fakeVr.dbg.eyes,
      shDarkPx,
      rayLitPx,
      tonePx,
      air, bloom: G.WgpuAir.n,
      overWhitePx,
      cull,
      glFallback,
      wgpuRestored,
      wgpuHeld,
      tris: Math.round(G.Stats.lastTris || G.Stats.tris),
      gpuMs: +G.Wgpu.gpuMs.toFixed(3),
      guardErrs: [...G.Guard.errs.values()],
    };
  });
  assert.equal(walkRes.valWalk, null, '0 WebGPU validation errors in Walk mode');
  assert.equal(walkRes.valGrow, null, 'an index buffer that grows between two passes of a frame is not destroyed before the frame is sent');
  assert.equal(walkRes.valXr, null, '0 WebGPU validation errors in XRGPUBinding stereo pass');
  assert.equal(walkRes.xrEyes, 2, 'XRGPUBinding rendered both stereo eyes');
  assert.ok(walkRes.shDarkPx > 5000, '4-cascade shadows cast real dynamic shade across scene: ' + walkRes.shDarkPx + ' px');
  assert.ok(walkRes.rayLitPx > 3000, 'the air is lit where the sun reaches it: ' + walkRes.rayLitPx + ' px');
  assert.ok(walkRes.air === 1 && walkRes.bloom >= 3, 'the light in the air and the bloom are drawn by WebGPU: ' + walkRes.air + ', levels ' + walkRes.bloom);
  assert.ok(walkRes.tonePx > 3000, 'the tone of the hour is laid over the picture: ' + walkRes.tonePx + ' px');
  assert.equal(walkRes.overWhitePx, 0, '0 shiny blown-out matte pixels');
  assert.ok(walkRes.cull.visible > 0 && walkRes.cull.visible < 2048, '@compute culler culled frustum+horizon');
  assert.ok(walkRes.glFallback && walkRes.wgpuRestored, 'live WebGPU <-> WebGL2 fallback switch works cleanly: ' + walkRes.wgpuHeld);
  assert.deepEqual(walkRes.guardErrs, [], '0 Guard errors');
  assert.deepEqual(errs, [], '0 page errors');
  console.log(`ok 2 Walk WebGPU (${walkRes.tris} tris, GPU ${walkRes.gpuMs} ms) + shadows (${walkRes.shDarkPx} px) + sunbeams (${walkRes.rayLitPx} px) + 0 glare + XRGPUBinding + WebGL2 fallback ok`);
  }

  if (PARTS.includes('grass')) {
  // Grass: the same blades with either renderer (docs/ARCHITECTURE.md, "Both renderers grow the same blades"). One frame of a meadow drawn by
  // each, looked at from above so there is no sky in it: as many triangles of grass, the same colour in every patch of 20 × 20 pixels
  // and the same grain (how far a pixel is from the next one). Without its blades the frame has another grain, so the measure does see the grass
  const gr = await page.evaluate(async out => {
    const dev = G.Wgpu.dev, W = G.Walk, p = W.p, B = G.dbg.Blade, can = G.Wgpu.canFrame, T = 20; G.Shadow.on = false; G.Shadow.off(); G.Wx.take(1);
    const put = () => { p.fly = true; p.x = 60; p.z = 90; p.y = W.w.T.at(60, 90) + 14; W.eyeY = p.y + 7; p.yaw = 1.45; p.pitch = -.7; p.vx = p.vy = p.vz = 0; W.night = false; W.dayT = 140; G.Sky.t = 140; G.Sky.tick(.016, 140); };   // (a dry noon: the drops of the rain are drawn by the first renderer alone)
    const fr = G.Render.frame; G.Render.frame = () => {};   // (a software card draws a frame in a second or two: none while the land is made)
    // the land and its light are made whole first, however long this machine takes: what came in between the two frames was in one of them only
    const w = W.w, t0 = performance.now(), late = () => performance.now() - t0 > 240e3, nap = ms => new Promise(r => setTimeout(r, ms));
    for (let i = 0; (i < 40 || !w._idle) && !late(); i++) { put(); w.update(p.x, p.y, p.z, 40, 0, 0); await nap(30); }
    while ((!w.lightTick(40) || w.lv.job || w.ltBox || w.ltDirty || w.ltIn) && !late()) await nap(10);
    const made = !late();
    const px = async wg => {   // the picture of a frame: rows of RGBA, from the top
      G.Wgpu.canFrame = wg ? can : () => false; for (let i = 0; i < 3; i++) { put(); fr.call(G.Render, T, 0); }
      const w = G.Render.rt.w, h = G.Render.rt.h, C = document.createElement('canvas'), c = C.getContext('2d'); C.width = w; C.height = h;
      if (!wg) { c.drawImage(document.getElementById('c'), 0, 0, w, h); return { w, h, d: c.getImageData(0, 0, w, h).data, tris: B.tris, on: G.Wgpu.active }; }
      const bpr = (w * 4 + 255) & ~255, tex = dev.createTexture({ size: [w, h], format: G.Wgpu.fmt, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }), buf = dev.createBuffer({ size: bpr * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const e = dev.createCommandEncoder(), q = e.beginRenderPass({ colorAttachments: [{ view: tex.createView(), loadOp: 'clear', storeOp: 'store' }] }); q.setPipeline(G.Wgpu.initPipes(dev, 'rgba16float').pPost); q.setBindGroup(0, G.Wgpu.postBG); q.draw(3); q.end();
      e.copyTextureToBuffer({ texture: tex }, { buffer: buf, bytesPerRow: bpr }, [w, h]); dev.queue.submit([e.finish()]); await buf.mapAsync(GPUMapMode.READ);
      const u = new Uint8Array(buf.getMappedRange()), d = new Uint8Array(w * h * 4), k = G.Wgpu.fmt[0] === 'b' ? 2 : 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * bpr + x * 4, i = (y * w + x) * 4; d[i] = u[o + k]; d[i + 1] = u[o + 1]; d[i + 2] = u[o + 2 - k]; }
      buf.destroy(); tex.destroy(); return { w, h, d, tris: B.tris, on: G.Wgpu.active };
    };
    // the mean difference of the patches of two pictures, 0 to 255
    const diff = (a, b) => { let s = 0, n = 0; for (let y = 0; y + 20 <= a.h; y += 20) for (let x = 0; x + 20 <= a.w; x += 20) for (let k = 0; k < 3; k++) { let q = 0; for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) { const o = ((y + j) * a.w + x + i) * 4 + k; q += a.d[o] - b.d[o]; } s += Math.abs(q) / 400; n++; } return s / n; };
    const grain = a => { let s = 0, n = 0; for (let y = 0; y < a.h; y++) for (let x = 1; x < a.w; x++) { const o = (y * a.w + x) * 4; s += Math.abs(a.d[o + 1] - a.d[o - 3]); n++; } return s / n; };
    dev.pushErrorScope('validation'); const wg = await px(true), val = await dev.popErrorScope(), g = await px(false), draw = B.draw; B.draw = () => {}; const bare = await px(true); B.draw = draw; G.Wgpu.canFrame = can; G.Render.frame = fr;
    const rnd = v => +v.toFixed(2), png = a => { const C = document.createElement('canvas'), c = C.getContext('2d'), I = c.createImageData(C.width = a.w, C.height = a.h); I.data.set(a.d); for (let i = 3; i < I.data.length; i += 4) I.data[i] = 255; c.putImageData(I, 0, 0); return C.toDataURL().split(',')[1]; };
    return { made, png: out ? [wg, g, bare].map(png) : null, val: val && val.message, on: [wg.on, g.on], tris: [wg.tris, g.tris], same: rnd(diff(wg, g)), grain: [wg, g, bare].map(a => rnd(grain(a))), errs: [...G.Guard.errs.values()] };
  }, !!process.env.OUT);
  if (gr.png) ['wgpu', 'webgl', 'bare'].forEach((n, i) => fs.writeFileSync(path.join(process.env.OUT, n + '.png'), Buffer.from(gr.png[i], 'base64')));   // (OUT=<folder>: the pictures)
  delete gr.png; console.log('grass ' + JSON.stringify(gr));
  assert.ok(gr.made, 'the land and its light are there before the pictures');
  assert.equal(gr.val, null, '0 WebGPU validation errors with grass in the picture');
  assert.deepEqual(gr.on, [true, false], 'one picture by each renderer');
  assert.ok(gr.tris[0] > 5e4 && gr.tris[0] === gr.tris[1], 'as much grass with either renderer: ' + gr.tris);
  assert.ok(gr.same < 1.5, 'a meadow has the same colours with either renderer: ' + gr.same);
  const [gw, gg, g0] = gr.grain; assert.ok(Math.abs(gw - gg) < .15 * gg, 'and the same grain: ' + gr.grain);
  assert.ok(Math.abs(gw - g0) > 3 * Math.abs(gw - gg), 'the measure tells a meadow without its blades: ' + gr.grain);
  assert.deepEqual(gr.errs, [], '0 Guard errors');
  console.log('ok 3 the same grass with either renderer');
  }
  console.log('\n✅ wgpu.test ok');
} finally {
  await browser.close();
}

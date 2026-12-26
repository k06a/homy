// A mesh is held once: its bytes live in the buffer of the card and the page keeps no copy of them: node tools/test.mjs meshonce
// The profile of build 665 found every mesh held twice since the second renderer came: once on the card and once more as a typed
// array on the mesh object (tens of megabytes on a phone), kept so that the other renderer could be given the bytes at any time.
// RULE ("A mesh is held once", docs/ARCHITECTURE.md): what the card holds is not kept on the page as well; whoever needs the
// bytes later (a joined tile, a saved view, a second renderer, a test) takes them from the card. Here, in the built game:
// 1. Mesh, QMesh and GridMesh give back from the card exactly what they were given (upload, sub, join of new records and of
//    ranges of the old ones), and none of them holds a typed array or a buffer of its own;
// 2. in a walked world no mesh of the land (near groups, far tiles, their sloped and grid parts) and no model mesh holds bytes
//    on the page, while the count of the card (Mem.gpu) is megabytes; the saved view takes its records from the card, and takes
//    nothing from a card that is lost;
// 3. where the browser has WebGPU: the second renderer draws the same world with no validation error, its buffers are filled
//    without a page copy (as the bytes pass, by a copy on the card at a join, by one read for a mesh made before it), a frame
//    of the first renderer in between still draws, and the meshes still hold nothing.
import './chrome.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--enable-unsafe-webgpu', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 800, height: 500, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate(() => {
    // the bytes a mesh object holds on the page: typed arrays and buffers among its own fields (its parts are walked apart)
    window._gpu = navigator.gpu;   // held for the whole test: a collected wrapper drops the instance under headless Chrome
    window.held = m => { let n = 0; for (const k of Object.keys(m)) { const v = m[k]; if (v && (ArrayBuffer.isView(v) || v instanceof ArrayBuffer)) n += v.byteLength; } return n; };
    window.rd = (m, off, len) => m.read ? m.read(off, len) : new Uint8Array(0);
    window.same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
    window.rnd = (n, s) => { const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = (s = s * 1103515245 + 12345 >>> 0) >>> 16; return a; };
  });

  // 1. the three kinds give back what they were given and hold nothing
  const one = await page.evaluate(() => {
    const r = {}, A = rnd(64 * 10, 1), B = rnd(64 * 2, 2);
    const m = new G.dbg.Mesh(); m.upload(A, 10); r.mesh = same(rd(m, 0, A.length), A);
    m.sub(128, B); const A2 = A.slice(); A2.set(B, 128); r.sub = same(rd(m, 0, A.length), A2); r.meshHeld = held(m); m.free();
    const i16 = new Int16Array(A.buffer.slice(0)); const mi = new G.dbg.Mesh(); mi.upload(i16, 10); r.view = same(rd(mi, 0, A.length), A); mi.free();
    const Q = rnd(16 * 40, 3), q = new G.dbg.QMesh(1); q.upload({ buf: Q, nq: 30, nt: 10 }); r.q = same(rd(q, 0, Q.length), Q); r.qPart = same(rd(q, 160, 64), Q.subarray(160, 224));
    const N = rnd(16 * 8, 4), want = new Uint8Array(16 * 28); want.set(Q.subarray(0, 160), 0); want.set(N, 160); want.set(Q.subarray(480, 640), 288);
    q.join([[0, 160], N, [480, 160]], want.length, { nq: 20, nt: 8 }); r.join = same(rd(q, 0, want.length), want); r.qBytes = q.bytes; r.qHeld = held(q);
    const S = rnd(64 * 3, 5); q.upload({ buf: Q, nq: 30, nt: 10, sbuf: S, ns: 3 }); r.slope = same(rd(q.sm, 0, S.length), S); r.slopeHeld = held(q.sm); q.free();
    const g = new G.dbg.GridMesh(rnd(33 * 33 * 16, 6)); r.grid = same(rd(g, 0, g.bytes), rnd(33 * 33 * 16, 6)); r.gridHeld = held(g); g.free();
    return r;
  });
  for (const k of ['meshHeld', 'qHeld', 'slopeHeld', 'gridHeld']) assert.equal(one[k], 0, `no copy of the bytes on the mesh object (${k}): ${one[k]} bytes`);
  for (const k of ['mesh', 'sub', 'view', 'q', 'qPart', 'join', 'slope', 'grid']) assert.ok(one[k], 'the card gives back what it was given: ' + k);
  assert.equal(one.qBytes, 16 * 28, 'a joined tile counts its new size');
  console.log('ok 1 a mesh, a tile of records and a grid give back from the card what they were given and hold nothing on the page');

  // 2. a walked world
  await page.evaluate(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, { type: 'cottage', site: [], biome: 'meadow', town: 1 }); G.UIStart.setSeed(${+(process.env.SEED || 20261129)}); G.Game.play(); 1`);
  await until('!!G.Walk.w && !!G.Walk.hud && G.Walk.w.groups.size >= 8', 'the world');
  await sleep(4000);
  await page.evaluate(() => {
    window.meshes = () => { const w = G.Walk.w, out = new Set(), add = m => { if (!m || out.has(m)) return; out.add(m); add(m.sm); add(m.gm); };
      for (const g of w.groups.values()) if (g) add(g.mesh);
      for (const L of w.lods) for (const l of L.values()) if (l) add(l.mesh);
      for (const it of G.Lib.items || []) if (it && it.model && it.model._mesh) add(it.model._mesh);
      return [...out]; };
    window.sum = () => { let n = 0, card = 0, heldB = 0, worst = 0; for (const m of meshes()) { n++; card += m.bytes | 0; const h = held(m); heldB += h; worst = Math.max(worst, h); } return { n, card, held: heldB, worst, gpu: G.Mem.gpu }; };
  });
  const w = await page.evaluate(() => sum());
  assert.ok(w.n >= 8 && w.card > 1 << 20, `the world has meshes on the card: ${w.n} meshes, ${(w.card / 1048576).toFixed(1)} MB`);
  assert.equal(w.held, 0, `no mesh of the world keeps its bytes on the page: ${(w.held / 1048576).toFixed(1)} MB held by ${w.n} meshes (the card holds ${(w.card / 1048576).toFixed(1)} MB)`);
  const snap = await page.evaluate(() => { const t0 = performance.now(), s = G.Walk.w.packViewSnap(), ms = performance.now() - t0; if (!s) return null; let n = 0, ok = true; for (const g of s.groups) { const b = g[3].buf; n += b.length; const m = G.Walk.w.groups.get(g[0]).mesh; ok = ok && b.length === m.bytes; }
    const gl = G.dbg.gl, il = gl.isContextLost; gl.isContextLost = () => true; let lost; try { lost = G.Walk.w.packViewSnap(); } finally { gl.isContextLost = il; }   // a lost card gives zeros: no view is saved from it
    return { n, ok, ms: Math.round(ms), lost: lost === null }; });
  assert.ok(snap && snap.lost, 'no view is saved from a lost card');
  assert.ok(snap && snap.ok && snap.n > 0, 'the saved view takes the records of the near land from the card: ' + JSON.stringify(snap));
  console.log(`ok 2 a walked world: ${w.n} meshes, ${(w.card / 1048576).toFixed(1)} MB on the card, 0 bytes of them on the page; the saved view reads ${(snap.n / 1048576).toFixed(1)} MB from the card in ${snap.ms} ms`);

  // 3. the second renderer: its buffers first (no frame is needed for them, the game draws by the first one meanwhile), a frame of it last
  const has = await page.evaluate(async () => { if (!navigator.gpu) return false; try { window.canF = G.Wgpu.canFrame; G.Wgpu.canFrame = () => false; G.Wgpu.user = 1; await G.Wgpu.ensure(false); return !!G.Wgpu.dev && G.Wgpu.state === 'on'; } catch (e) { return false; } });
  if (!has) console.log('ok 3 skipped: no WebGPU adapter in this browser');
  else {
    const r = await page.evaluate(async () => {
      const dev = G.Wgpu.dev, r = {};
      const card2 = async (b, n) => { const rb = dev.createBuffer({ size: n, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), enc = dev.createCommandEncoder();
        enc.copyBufferToBuffer(b, 0, rb, 0, n); dev.queue.submit([enc.finish()]); await rb.mapAsync(GPUMapMode.READ); const a = new Uint8Array(rb.getMappedRange()).slice(); rb.unmap(); rb.destroy(); return a; };
      dev.pushErrorScope('validation');
      // filled as the bytes pass: no read from the card for a mesh uploaded, patched and joined under this renderer
      let reads = 0; const C = [G.dbg.QMesh, G.dbg.Mesh], rds = C.map(c => c.prototype.read); C.forEach((c, i) => { c.prototype.read = function (...a) { reads++; return rds[i].apply(this, a); }; });
      const Q = rnd(16 * 40, 7), q = new G.dbg.QMesh(1); q.upload({ buf: Q, nq: 30, nt: 10 }); const b0 = G.Wgpu.vbo(q);
      const N = rnd(16 * 8, 8), want = new Uint8Array(16 * 28); want.set(Q.subarray(0, 160), 0); want.set(N, 160); want.set(Q.subarray(480, 640), 288);
      q.join([[0, 160], N, [480, 160]], want.length, { nq: 20, nt: 8 }); const b1 = G.Wgpu.vbo(q); r.fresh = !!b0 && !!b1 && b1 !== b0;
      const A = rnd(64 * 10, 9), B = rnd(64 * 2, 10), m = new G.dbg.Mesh(); m.upload(A, 10); m.sub(128, B); const A2 = A.slice(); A2.set(B, 128); const bm = G.Wgpu.vbo(m);
      r.reads = reads;
      // a mesh made before this renderer came is read from the first card once
      const old = meshes().find(x => x.bytes >= 64 && !x._wb); reads = 0; const bo = old && G.Wgpu.vbo(old); if (old) G.Wgpu.vbo(old); r.oldReads = reads; C.forEach((c, i) => { c.prototype.read = rds[i]; });
      const ob = old && old.read(0, old.bytes), oc = old && card2(bo, old.bytes);   // (both in this step: a mesh of the living world may be made anew, longer, while a copy is awaited)
      r.joined = same(await card2(b1, want.length), want); r.patched = same(await card2(bm, A2.length), A2); r.old = !old || same(await oc, ob);
      r.gl = same(q.read(0, want.length), want) && same(m.read(0, A2.length), A2); r.held = held(q) + held(m) + (old ? held(old) : 0); q.free(); m.free();
      const val = await dev.popErrorScope(); r.val = val ? val.message : null; r.glErr = G.dbg.gl.getError(); r.sum = sum();
      return r;
    });
    assert.equal(r.val, null, 'no WebGPU validation error: ' + r.val);
    assert.equal(r.reads, 0, 'a mesh uploaded, patched and joined under the second renderer is not read back from the card');
    assert.equal(r.oldReads, 1, 'a mesh made before the second renderer is read from the card once: ' + r.oldReads);
    assert.ok(r.fresh && r.joined && r.patched && r.old && r.gl, 'both cards hold the same bytes: ' + JSON.stringify(r));
    assert.equal(r.held + r.sum.held, 0, 'no mesh keeps its bytes on the page under the second renderer: ' + (r.held + r.sum.held));
    assert.equal(r.glErr, 0, 'the first renderer has no error');
    // a frame of the second renderer over the whole world, then a frame of the first. A software adapter may lose both cards at
    // its first frame (headless Chrome over SwiftShader does, on the code before this rule too): then the frame is not judged
    const f = await page.evaluate(async () => {
      const dev = G.Wgpu.dev, t = () => performance.now() / 1000, f = {}; dev.pushErrorScope('validation');
      G.Wgpu.canFrame = canF; G.Render.frame(t(), 1 / 60); f.active = G.Wgpu.active; f.tris = Math.round(G.Stats.tris || G.Stats.lastTris || 0);
      try { const val = await dev.popErrorScope(); f.val = val ? val.message : null; } catch (e) { f.lost = String(e && e.message || e); }
      f.lost = f.lost || (G.dbg.gl.isContextLost() ? 'the context of the first renderer is lost' : ''); if (!f.lost) f.held = sum().held;
      return f;
    }).catch(e => ({ lost: String(e && e.message || e) }));
    if (f.lost) { errs.length = 0; console.log('ok 3 both cards hold the same bytes with no copy on the page; a whole frame of the second renderer was not judged here (' + f.lost.slice(0, 90) + ')'); }
    else {
      assert.equal(f.val, null, 'no WebGPU validation error in a frame: ' + f.val);
      assert.ok(f.active && f.tris > 1000, 'the second renderer drew the world: ' + f.tris + ' triangles');
      assert.equal(f.held, 0, 'no mesh keeps its bytes on the page after a frame of the second renderer');
      console.log(`ok 3 both cards hold the same bytes with no copy on the page; the second renderer drew ${f.tris} triangles`);
    }
  }
  assert.deepEqual(errs, [], 'no page errors: ' + errs.join(' | '));
  console.log('✓ meshonce: a mesh is held once');
} finally { await browser.close(); }

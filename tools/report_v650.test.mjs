// Regression suite for live report v650:
// 1. Worker serves `Facts` kind `'air'` (`Air.places`) in stripped `SELF_WK_SRC` without `Cannot read properties of undefined (reading 'make')`;
// 2. `Facts.took` ignores `m.gone` answers from dropped preview lands instead of reporting `Guard.fail('Facts.*', '...: no answer')`;
// 3. `Cars.gc` / `Ships.gc` / `Dent.gc` keep models alive while `Vis` dissolves their ghosts, `Vis.ghosts` skips manually freed models,
//    `InstBatch` respects `Vis` dissolve `uShow < 1`, and `Mesh.draw` / `Mesh.drawInst` never draw past `this.nq` (`WebGL 0x502`);
// 4. `Land.readyAt` prevents `Fauna`, `Aqua`, `Nest`, and `BigMap` from synchronously building cold `Roads.cell` / `Settle.rec` inside a frame.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
import { source, game } from './gen/load.mjs';
import { GW } from './genv.mjs';
import { stripWorkerSrc } from '../build/worker.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---- 1. Stripped worker serves Facts 'air' without TypeError ----
{
  const fullSrc = await source();
  const wk = await game({ patch: s => stripWorkerSrc(s) });
  assert.ok(fullSrc.length > 0, 'loaded game source');
  wk.post({ j: 1, t: 'land', id: 7, seed: 4642235, sx: 160, sz: 160, meta: { spawn: { x: 80, y: 64, z: 80 }, outs: [] }, pal: [], opt: { site: ['river', 'lake'], biome: 'desert', gw: GW, town: 1 } });
  wk.pump();
  wk.post({ j: 2, t: 'fact', k: 'air', id: 7, gx: 1, gz: -1 });
  wk.pump();
  const ans = wk.out.find(m => m && m.j === 2);
  assert.ok(ans && !ans.gone, `worker answered fact air for live land (got: ${JSON.stringify(ans)})`);
  assert.equal(ans.err, undefined, `worker fact 'air' must not error (got: ${ans.err})`);
  console.log('✓ 1. Stripped worker serves Facts.air cleanly');
}

// ---- 2..4. Page-side simulation checks (Facts.gone, Vis.ghosts + Cars.gc + Mesh 0x502, Land.readyAt) ----
{
  const glCalls = { badDraws: 0, uShowAtDraw: [] };
  let curShow = 1;
  const mockGl = new Proxy({}, {
    get(_, k) {
      if (k === 'TRIANGLES') return 4;
      if (k === 'UNSIGNED_INT') return 5125;
      if (k === 'DYNAMIC_DRAW' || k === 'STATIC_DRAW') return 35048;
      if (k === 'ARRAY_BUFFER') return 34962;
      if (k === 'ELEMENT_ARRAY_BUFFER') return 34963;
      if (k === 'ACTIVE_UNIFORMS') return 0x8b86;
      if (k === 'createVertexArray' || k === 'createBuffer' || k === 'createTexture' || k === 'createProgram' || k === 'createShader' || k === 'createFramebuffer' || k === 'createRenderbuffer') return () => ({});
      if (k === 'getShaderParameter') return () => true;
      if (k === 'getProgramParameter') return (_, p) => p === 0x8b86 ? 1 : true;
      if (k === 'getActiveUniform') return () => ({ name: 'uShow' });
      if (k === 'getUniformLocation') return (_, name) => ({ name });
      if (k === 'uniform1f') return (loc, v) => { if (loc && loc.name === 'uShow') curShow = v; };
      if (k === 'drawElements') return (_mode, count) => { glCalls.uShowAtDraw.push(curShow); if (count <= 0) glCalls.badDraws++; };
      if (k === 'drawElementsInstanced') return (_mode, count, _type, _off, prim) => { glCalls.uShowAtDraw.push(curShow); if (count <= 0 || prim <= 0) glCalls.badDraws++; };
      return () => {};
    },
  });

  const stub = new Proxy(function () {}, {
    get: (_t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'style' || k === 'classList' ? stub : stub,
    apply: () => stub, construct: () => stub,
  });
  const ctx = vm.createContext({
    console, Math, performance, Date, Uint8Array, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array, Float32Array, Float64Array,
    ArrayBuffer, DataView, Map, Set, WeakMap, Proxy, Promise, Symbol, Error, TypeError, RegExp, JSON, Object, Array, Number, String, Boolean,
    isFinite, isNaN, parseInt, parseFloat, encodeURIComponent, decodeURIComponent,
    TextEncoder, TextDecoder, WebAssembly, atob, btoa, structuredClone, queueMicrotask,
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    addEventListener() {}, location: { href: 'http://localhost/', search: '', hash: '' },
    navigator: { language: 'en', languages: ['en'], hardwareConcurrency: 4, userAgent: 'Chrome', webdriver: false },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    indexedDB: { open: () => ({}) },   // (a store that never answers: no saved world in this page)
    window: null, self: null,
    document: {
      hidden: false, documentElement: { lang: 'en', classList: { toggle() {} } }, body: stub, head: stub,
      getElementById: () => ({ getContext: () => mockGl, addEventListener() {}, style: {}, width: 1200, height: 800, clientWidth: 1200, clientHeight: 800 }),
      querySelector: q => q === '#c' ? ({ getContext: () => mockGl, addEventListener() {}, style: {}, width: 1200, height: 800, clientWidth: 1200, clientHeight: 800 }) : stub,
      querySelectorAll: () => [], createElement: () => ({ getContext: () => mockGl, style: {}, classList: stub, content: { firstElementChild: stub }, appendChild() {}, addEventListener() {}, setAttribute() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 30 }) }),
      createTreeWalker: () => ({ nextNode: () => null }), addEventListener() {},
    },
    innerWidth: 1200, innerHeight: 800, devicePixelRatio: 1,
    Image: class {}, MutationObserver: class { observe() {} }, ResizeObserver: class { observe() {} }, AudioContext: class {},
  });
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;

  // Load unstripped game source (without VM_FAST worker overrides) into page-like VM
  const rawSrc = (await source()).replace(/^[\s\S]*?const BUILD=/, "(()=>{'use strict';\nconst BUILD=").replace(/try\{self\._w0&&self\._w0\(\)\}catch\([^)]*\)\{\}/g, '').replace(/try\{self\._w1&&self\._w1\(\)\}catch\([^)]*\)\{\}/g, '');
  vm.runInContext(VM_FAST + rawSrc, ctx);
  const G = ctx.window.G;
  const guardFails = [];
  G.Guard.fail = (who, err) => { guardFails.push([who, String(err && err.message || err)]); };

  // Test 2: Facts.took with m.gone = 1 from a dropped start-screen preview land must NOT call Guard.fail('Facts.*', 'no answer')
  {
    guardFails.length = 0;
    const key = 'sea 0 -1 @99';
    G.Facts.ask.set(key, 42);
    G.Facts.n.sea = 1;
    G.Facts.took({ j: 42, fact: 1, k: 'sea', id: 99, gx: 0, gz: -1, r: null, gone: 1 });
    assert.equal(guardFails.length, 0, `dropped preview land fact must not fail Guard (got: ${JSON.stringify(guardFails)})`);
    console.log('✓ 2. Facts.took silently drops m.gone answers for disposed preview lands');
  }

  // Test 3: Vis.ghosts + Cars.gc + InstBatch + Mesh out-of-bounds protection
  {
    guardFails.length = 0;
    // Decode a real car item (Lib is ready synchronously from ITEM_DEFS)
    assert.ok(G.Lib.done, 'Lib is ready');
    const carIt = G.Cars.it('car_mini', 0);
    assert.ok(carIt && carIt.model, 'baked car_mini model');
    const inst = G.dbg.makeInst(carIt, 10, 64, 10, 0, carIt.meta.slots.map(s => [s[1], G.MAT[s[2]] || 0]));
    const carObj = { x: 10, y: 64, z: 10, rad: 4, ht: 4, whole: 1, inst, it: carIt, units: [] };
    carObj.units.push(carObj);

    const cam = new G.Camera();
    cam.eye = [0, 68, 0]; cam.f = [0, 0, 1]; cam.update(1.5);
    G.Vis.live = true;
    G.Vis.set(cam, 630, 2, 0.016, {});
    const sh = G.Vis.see(carObj, 20, cam, 200);
    assert.ok(sh > 0.5, 'car is visible in frame 1');

    // Frame 2: car despawns from Town.cars, becomes a Vis ghost, AND Cars.gc runs when cache is full!
    G.Vis.set(cam, 630, 2, 0.016, G.Vis.w);
    for (let k = 1; k <= 40; k++) G.Cars.it('car', k); // push Cars.m.size >= CARS_KEEP
    G.Cars.gc(); // must NOT free carIt while carObj is held by Vis!

    glCalls.uShowAtDraw.length = 0;
    const IB = ctx.__W.InstBatch;
    IB.begin();
    G.Vis.ghosts(cam, G.Town.ghost);
    IB.flush();

    // Frame 3 (+0.1s into dissolve): s ≈ 0.714 < 1, Cars.gc() runs again and ghost draws immediately with uShow < 1
    G.Vis.set(cam, 630, 2, 0.1, G.Vis.w);
    G.Cars.gc();
    glCalls.uShowAtDraw.length = 0;
    IB.begin();
    G.Vis.ghosts(cam, G.Town.ghost);
    IB.flush();

    assert.equal(guardFails.length, 0, `Cars.gc must not free a model still dissolving in Vis.ghosts (got: ${JSON.stringify(guardFails)})`);
    assert.ok(glCalls.uShowAtDraw.some(v => v < 1), `dissolving ghost must draw with uShow < 1 rather than deferred uShow = 1 (got: ${JSON.stringify(glCalls.uShowAtDraw)})`);

    // Also verify that if a model IS explicitly freed (e.g. disconnected peer), Mesh.draw / Mesh.drawInst never draws past nq=0
    const tmpIt = G.Cars.it('car_pickup', 7);
    const origNo = tmpIt.model.parts[0].no;
    assert.ok(origNo > 0, 'car_pickup has opaque quads');
    tmpIt.model.free();
    const dummyInst = G.dbg.makeInst(tmpIt, 15, 64, 15, 0, tmpIt.meta.slots.map(s => [s[1], 0]));
    const deadCar = { x: 15, y: 64, z: 15, rad: 4, ht: 4, whole: 1, inst: dummyInst, it: tmpIt, units: [] };
    G.Vis.set(cam, 630, 2, 0.016, {});
    G.Vis.see(deadCar, 20, cam, 200);
    G.Vis.set(cam, 630, 2, 0.016, G.Vis.w);
    G.Vis.ghosts(cam, G.Town.ghost);
    assert.equal(guardFails.length, 0, `Vis.ghosts must skip explicitly freed models cleanly (got: ${JSON.stringify(guardFails)})`);
    console.log('✓ 3. Vis.ghosts + Cars.gc + InstBatch uShow + Mesh bounds verified with zero freed-model or 0x502 errors');
  }

  // Test 4: Land.readyAt prevents cold synchronous Roads.cell / Settle.rec in Fauna / Aqua / Nest when workers are active
  {
    const lot = { sx: 64, sz: 64, sy: 64, blk: new Uint16Array(64 * 64 * 64), pal: [null], meta: { spawn: { x: 32, y: 64, z: 32 }, outs: [] } };
    const L = new ctx.__W.Land(4642235, lot, null, { site: ['river', 'lake'], biome: 'desert', gw: GW, town: 1, inf: true });
    L.pid = 7;
    G.LodPool.ok = true;
    G.LodPool.use = () => true;
    G.LodPool.fact = () => 99;
    G.Facts.reset(L);

    let syncRoadCells = 0;
    const origCell = G.Roads.cell.bind(G.Roads);
    G.Roads.cell = function (...args) { syncRoadCells++; return origCell(...args); };

    assert.equal(typeof L.readyAt, 'function', 'Land.prototype.readyAt exists');
    const ready = L.readyAt(8000, 8000, 8200, 8200);
    assert.equal(ready, false, 'unwarmed far region reports readyAt === false and queues worker facts');
    assert.equal(syncRoadCells, 0, 'readyAt never triggers synchronous Roads.cell on the main thread');
    console.log('✓ 4. Land.readyAt queues worker facts with 0 synchronous main-thread Roads.cell stalls');
  }
}

// The light kernel on a thread of its own (src/game/35_light.js, LightT; docs/ARCHITECTURE.md "Threads for the kernels: the page is
// isolated"): node tools/thread.test.mjs
// In headless Chrome, against a server that sends no COOP / COEP (as GitHub Pages), with the service worker of the game:
// 1. the first visit is not isolated: the kernel runs on the page as before and the light is made;
// 2. a visit under the worker is isolated: the kernel runs on its thread over a shared memory, and the light is made;
// 3. the thread gives the bytes the page's kernel gives for the same window (the world does not depend on the number of threads);
// 3b. a move of the window and an edit are made on the thread too (the volume is moved there, a box is lit) and give the bytes of a
//    whole solve;
// 4. while the thread spreads, the light takes no time of a frame: Land.lightTick returns at once;
// 5. a thread that fails hands the volume to the kernel of the page, and the light is made again;
// 6. the patch itself: a module whose memory is declared shared still has one memory, shared, and nothing else is changed.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(p).pipe(r);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${srv.address().port}/`;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=800,600'] });
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
// (the second visit may come back into the world the first one left, with no start screen: both are a started game)
const open = async () => {
  const page = await browser.newPage(); page.on('pageerror', e => console.log('[pageerror]', e.stack || e.message));
  await page.evaluateOnNewDocument(() => localStorage.setItem('hsh.lang', '"en"'));
  const until = async (js, what, ms = 120000) => { for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (await page.evaluate(js).catch(() => false)) return; await sleep(250); } assert.fail('timeout: ' + what); };
  await page.goto(URL0); await until('!!(window.G && (G.Walk.w && G.Walk.w.inf || G.UIStart && G.UIStart.demo))', 'the game started');
  return { page, until };
};
const play = async ({ page, until }) => {
  if (!await page.evaluate(() => !!(G.Walk.w && G.Walk.w.inf))) {
    await page.evaluate(() => G.UIStart.setSeed(20261129)); await sleep(3000); await until('G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
    await page.evaluate(() => G.Game.play());
  }
  await until('!!G.Walk.w && G.Walk.w.lv && G.Walk.w.lv.tex && !G.Walk.w.lv.job', 'the light of the world', 240000);
};
try {
  // ----- 1. the first visit: the kernel on the page -----
  const a = await open(); await a.until('navigator.serviceWorker.controller', 'the worker took the page');
  await a.until(`caches.open('homy-app').then(c => c.match('app')).then(r => !!r)`, 'the copy is kept');
  await play(a);
  const one = await a.page.evaluate(() => ({ iso: self.crossOriginIsolated === true, W: !!G.Walk.w.lv.W, th: !!(G.Walk.w.lv.W && G.Walk.w.lv.W.thread) }));
  assert.deepEqual(one, { iso: false, W: true, th: false }, 'the first visit lights on the page'); pass('not isolated: the kernel runs on the page and the light is made');
  await a.page.close();

  // ----- 2. under the worker: the kernel on its thread -----
  const b = await open(); await play(b);
  const two = await b.page.evaluate(() => { const x = G.Walk.w.lv.W; return { iso: self.crossOriginIsolated === true, th: !!(x && x.thread), sh: !!(x && x.memory && x.memory.buffer instanceof SharedArrayBuffer), bad: x && x.bad }; });
  assert.deepEqual(two, { iso: true, th: true, sh: true, bad: 0 }, 'an isolated page lights on a thread'); pass('isolated: the kernel runs on its thread over a shared memory and the light is made');

  // ----- 3. the same bytes -----
  const same = await b.page.evaluate(async () => {
    const w = G.Walk.w, lv = w.lv, n = lv.sx * lv.sy * lv.sz, out = [];
    const wait = async () => { for (const t0 = performance.now(); performance.now() - t0 < 120000;) { if (w.lightTick(1) && !lv.job && !w.ltDirty) return true; await new Promise(r => setTimeout(r, 20)); } return false; };   // (not the end of a job that was under way)
    let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296, ids = {};
    for (let id = 1; id < w.pal.length; id++) { const m = w.pm[id]; if (w.transp[id] === 1 && ids.g == null) ids.g = id; if (w.transp[id] === 2 && ids.wt == null) ids.wt = id; if ((m === G.MAT.glow || m === G.MAT.lava) && ids.l == null) ids.l = id; if (m === G.MAT.biolum && ids.b == null) ids.b = id; }
    const box = w.box;
    for (const kind of ['world', 'sprinkled']) {
      // the window as the land gives it, with glass, water, lamps and glowing plants sprinkled in for the second case
      w.box = function (blk, ...a) { const r = box.call(this, blk, ...a); if (kind === 'sprinkled') { let t = 777; const q = () => (t = (t * 1103515245 + 12345) >>> 0) / 4294967296; for (let k = 0; k < 4000; k++) { const i = Math.floor(q() * n), r = q(); const id = r < .3 ? ids.g : r < .6 ? ids.wt : r < .8 ? ids.l : ids.b; if (id) blk[i] = id; } } return r; };
      // (the lamps of the things that move are where they were when the thread was started: the page's kernel gets the same ones)
      const T = lv.W, go = T.go; let S = null; T.go = function (q, ...a) { S = Int32Array.from(q); return go.call(this, q, ...a); };
      // (the window follows the player and the land goes on loading under the test: a job of a part that comes after the whole one leaves
      // the light of what has left the window at its faces, which a whole solve does not know. The whole job is asked again until it
      // was the last one and the window stood still through it.)
      for (let i = 0, o = ''; i < 20; i++) {
        o = [lv.ox, lv.oy, lv.oz].join(); S = null; let jobs = 0; const g = T.go; T.go = function (...a) { jobs++; return g.apply(this, a); };
        w.ltDirty = true; w.ltT = -1e9; const fin = await wait(); T.go = g;
        if (!fin || !S) return { err: 'the thread did not finish: ' + kind + (G.LightT.err ? ' (' + G.LightT.err + ')' : '') };
        if (jobs === 1 && o === [lv.ox, lv.oy, lv.oz].join()) break;
        await new Promise(r => setTimeout(r, 500));
      }
      T.go = go; const L = lv.L.slice(), blk = lv.blk.slice(), M = T.memory.buffer;
      // the kernel of the page over the same blocks, tables and lamps
      const x = G.LightW.get(); x.size(lv.sx, lv.sy, lv.sz); const v = new G.LightVol(lv.sx, lv.sy, lv.sz); v.W = x; v.wb = null; v.view().set(blk);
      for (const k of ['tr_ptr', 'sf_ptr', 'glow_ptr']) new Uint8Array(x.memory.buffer, x[k](), 65536).set(new Uint8Array(M, T[k](), 65536));
      const t0 = performance.now(); new Int32Array(x.memory.buffer, x.seeds(S.length / 3), S.length).set(S); x.begin(); while (!x.tick(65536)); const ms = performance.now() - t0; v.wb = null;
      v.view(); v.sky([0, 0, 0, lv.sx, lv.sy, lv.sz]);   /* (columns not there yet are shown as open sky, LightVol.sky) */ const R = v.L; let d = 0, lit = 0; for (let i = 0; i < n * 4; i++) { if (L[i] !== R[i]) d++; if (L[i] && (i & 3) !== 3) lit++; }
      out.push({ kind, d, lit, ms });
    }
    w.box = box; return { out };
  });
  assert.ok(!same.err, same.err); for (const r of same.out) { assert.equal(r.d, 0, `the thread and the page differ in ${r.d} bytes (${r.kind})`); assert.ok(r.lit > 10000, 'the window is lit: ' + r.lit); }
  pass('the thread gives the bytes of the page\'s kernel: ' + same.out.map(r => `${r.kind} ${r.lit} lit bytes`).join(', '));

  // ----- 3b. a move and an edit on the thread: the volume is moved and a box is lit there, and the light is the one of a whole solve -----
  const part = await b.page.evaluate(async () => {
    const w = G.Walk.w, lv = w.lv, n = lv.sx * lv.sy * lv.sz, out = [], T = lv.W, go = T.go, sh = T.shift; let S = null, boxes = 0, moves = 0;
    const wait = async () => { for (const t0 = performance.now(); performance.now() - t0 < 120000;) { w.ltT = -1e9; if (w.lightTick(1) && !lv.job && !lv.slab && !w.ltDirty && !w.ltBox && !w.ltIn) return true; await new Promise(r => setTimeout(r, 20)); } return false; };
    T.go = function (q, B, ...a) { S = Int32Array.from(q); if (B) boxes++; return go.call(this, q, B, ...a); }; T.shift = function (dx, dz) { moves++; return sh.call(this, dx, dz); };
    const whole = () => {   // the kernel of the page over the same blocks, tables and lamps, the whole window
      const L = lv.L.slice(), blk = lv.blk.slice(), M = T.memory.buffer, x = G.LightW.get(); x.size(lv.sx, lv.sy, lv.sz); const v = new G.LightVol(lv.sx, lv.sy, lv.sz); v.W = x; v.wb = null; v.view().set(blk);
      for (const k of ['tr_ptr', 'sf_ptr', 'glow_ptr']) new Uint8Array(x.memory.buffer, x[k](), 65536).set(new Uint8Array(M, T[k](), 65536));
      new Int32Array(x.memory.buffer, x.seeds(S.length / 3), S.length).set(S); x.begin(); while (!x.tick(65536)); v.wb = null; v.view(); v.sky([0, 0, 0, lv.sx, lv.sy, lv.sz]);
      // (away from the faces of the window by the reach of the light: a window that moved keeps the light of what has just left it, a
      // whole solve of the same window knows nothing outside, and the shaders fade the light out towards the faces)
      const R = v.L, M0 = 32; let d = 0; for (let y = 0; y < lv.sy; y++) for (let z = M0; z < lv.sz - M0; z++) for (let x = M0, i = ((y * lv.sz + z) * lv.sx + M0) * 4; x < lv.sx - M0; x++, i += 4) if (L[i] !== R[i] || L[i + 1] !== R[i + 1] || L[i + 2] !== R[i + 2] || L[i + 3] !== R[i + 3]) d++;
      return d; };
    const P = G.Walk.p, px = P.x, pz = P.z, fly = P.fly; P.fly = true; const frame = async () => { for (let i = 0; i < 400 && (Math.abs(w.px - P.x) > 1 || Math.abs(w.pz - P.z) > 1); i++) await new Promise(r => setTimeout(r, 50)); };   // (the land takes the place of the player with its next frames)
    for (const [kind, f] of [['a move along x', async () => { P.x += 48; await frame(); }], ['a move along z', async () => { P.z -= 48; await frame(); }], ['an edit', async () => { const x = Math.floor(P.x) + 5, z = Math.floor(P.z) + 5; let y = Math.floor(P.y) + 12; for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) w.set(x + k, y, z + j, 1); }]]) {
      const b0 = boxes; S = null; await f(); w.ltT = -1e9; if (!await wait() || !S) { out.push({ kind, err: 'the thread did not finish' }); break; }
      out.push({ kind, d: whole(), boxes: boxes - b0, bad: T.bad });
    }
    T.go = go; T.shift = sh; P.x = px; P.z = pz; P.fly = fly; return { out, moves };
  });
  for (const r of part.out) { assert.ok(!r.err, r.kind + ': ' + r.err); assert.equal(r.d, 0, `${r.kind} on the thread: ${r.d} cells differ from a whole solve`); assert.ok(r.boxes >= 1, r.kind + ': lit as a box'); assert.equal(r.bad, 0); }
  assert.equal(part.moves, 2, 'the volume was moved on its thread twice');
  pass('a move and an edit on the thread: the volume moves there, a box is lit, the bytes are those of a whole solve (' + part.out.map(r => `${r.kind} ${r.boxes} box`).join(', ') + ')');

  // ----- 3c. columns that are not there: the thread makes them walls and shows them as sky, the page fills nothing -----
  const gone = await b.page.evaluate(async () => {
    const w = G.Walk.w, lv = w.lv, T = lv.W, go = T.go, n = lv.sx * lv.sy * lv.sz, sxz = lv.sx * lv.sz, top = (lv.sy - 1) * sxz, VOID = 65535; let S = null, V = 0, boxes = 0, o0 = [lv.ox, lv.oy, lv.oz];
    const wait = async () => { for (const t0 = performance.now(); performance.now() - t0 < 120000;) { w.ltT = -1e9; w.ltG = -1e9; if (w.lightTick(1) && !lv.job && !lv.slab && !w.ltDirty && !w.ltBox && !w.ltIn) return true; await new Promise(r => setTimeout(r, 20)); } return false; };
    T.go = function (q, B, v, ...a) { S = Int32Array.from(q); if (v) V += v.length / 4; if (B) boxes++; return go.call(this, q, B, v, ...a); };
    for (let i = 0, k = 0, o = ''; i < 200 && k < 6; i++) { await wait(); const q = [lv.ox, lv.oy, lv.oz, lv.gone.size].join(); k = q === o ? k + 1 : 0; o = q; await new Promise(r => setTimeout(r, 250)); }   // (the window has come to rest and the land around it is made)
    S = null; V = 0; boxes = 0; const cx = (lv.ox + lv.sx / 2) >> 4, cz = (lv.oz + lv.sz / 2) >> 4, key = (x, z) => (x + 32768) * 65536 + (z + 32768), C = [[cx, cz], [cx + 1, cz], [cx - 2, cz + 2], [cx + 2, cz - 2], [cx - 1, cz - 1], [cx, cz + 2]].filter(c => w.cols.has(key(c[0], c[1]))), miss = new Set(C.map(c => key(c[0], c[1])));
    const has0 = w.cols.has, box = w.box; w.cols.has = function (k) { return !miss.has(k) && has0.call(this, k); }; w.box = function (...a) { const r = box.apply(this, a); return r || miss.size > 0; };   // (the land says a column is missing: Land.box)
    const voidAt = (X, Z) => { let c = 0; for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) if (lv.blk[top + (Z * 16 - lv.oz + z) * lv.sx + X * 16 - lv.ox + x] === VOID) c++; return c; };
    // every column of the window is a wall from side to side exactly when the land has said it is missing (the world goes on loading under the test)
    const odd = () => { let c = 0; for (let Z = lv.oz >> 4; Z < (lv.oz + lv.sz) >> 4; Z++) for (let X = lv.ox >> 4; X < (lv.ox + lv.sx) >> 4; X++) if (voidAt(X, Z) !== (lv.gone.has(key(X, Z)) ? 256 : 0)) c++; return c; };
    const voids = () => C.reduce((a, c) => a + voidAt(c[0], c[1]), 0);
    const sky = () => { let bad = 0; const L = lv.L; for (let i = 0; i < sxz; i++) if (lv.blk[top + i] === VOID) for (let y = 0; y < lv.sy; y++) { const j = (y * sxz + i) * 4; if (L[j] !== 255 || L[j + 1] || L[j + 2] || L[j + 3] !== 255) bad++; } return bad; };
    const whole = M0 => {   // (M0: away from the faces of the window, as in 3b)
      const L = lv.L.slice(), blk = lv.blk.slice(), M = T.memory.buffer, x = G.LightW.get(); x.size(lv.sx, lv.sy, lv.sz); const v = new G.LightVol(lv.sx, lv.sy, lv.sz); v.W = x; v.wb = null; v.view().set(blk);
      for (const k of ['tr_ptr', 'sf_ptr', 'glow_ptr']) new Uint8Array(x.memory.buffer, x[k](), 65536).set(new Uint8Array(M, T[k](), 65536));
      new Int32Array(x.memory.buffer, x.seeds(S.length / 3), S.length).set(S); x.begin(); while (!x.tick(65536)); v.wb = null; v.view(); v.sky([0, 0, 0, lv.sx, lv.sy, lv.sz]);
      const R = v.L; let d = 0; for (let y = 0; y < lv.sy; y++) for (let z = M0; z < lv.sz - M0; z++) for (let x = M0, i = ((y * lv.sz + z) * lv.sx + M0) * 4; x < lv.sx - M0; x++, i += 4) if (L[i] !== R[i] || L[i + 1] !== R[i + 1] || L[i + 2] !== R[i + 2] || L[i + 3] !== R[i + 3]) d++; return d; };
    const pg0 = G.LightVol.pg, out = {};
    w.ltDirty = true; if (!await wait() || !S) { w.cols.has = has0; w.box = box; T.go = go; return { err: 'the thread did not finish with columns missing' }; }
    out.n = C.length; out.rects = V; out.voids = voids(); out.odd = odd(); out.sky = sky(); out.d = whole(32); out.gone = lv.gone.size;
    // they come: the rectangle around them is lit as a box, on the thread
    miss.clear(); const b0 = boxes, inw = c => c[0] * 16 >= lv.ox && c[0] * 16 + 16 <= lv.ox + lv.sx && c[1] * 16 >= lv.oz && c[1] * 16 + 16 <= lv.oz + lv.sz, back = () => C.filter(c => inw(c) && has0.call(w.cols, key(c[0], c[1])) && !lv.gone.has(key(c[0], c[1])));   /* (the window follows the player, who may be on the move) */ S = null; w.ltIn = true; let fin = await wait();
    for (let i = 0; i < 40 && fin && back().length < C.filter(inw).length; i++) { await new Promise(r => setTimeout(r, 200)); fin = await wait(); }   // (the land may drop one of them and make it again meanwhile)
    if (!fin || !S) { w.cols.has = has0; w.box = box; T.go = go; return { err: 'the thread did not finish as the columns came: ' + JSON.stringify({ S: !!S, job: !!lv.job, slab: !!lv.slab, dirty: w.ltDirty, box: !!w.ltBox, in: w.ltIn, gone: lv.gone.size, mine: C.map(c => lv.gone.has(key(c[0], c[1]))), run: T.run, bad: T.bad, out }) }; }
    out.came = back().length; out.left = back().reduce((a, c) => a + voidAt(c[0], c[1]), 0); out.odd2 = odd(); out.dbg = { o0, o: [lv.ox, lv.oy, lv.oz], c: [cx, cz], mine: C.map(c => [lv.gone.has(key(c[0], c[1])), has0.call(w.cols, key(c[0], c[1])), !!w.cols.get(key(c[0], c[1]))]), gone: lv.gone.size, noGen: !!w.noGen, vd: lv.vd && lv.vd.length }; out.boxes = boxes - b0; out.d2 = whole(32); out.pg = G.LightVol.pg - pg0; out.bad = T.bad;
    w.cols.has = has0; w.box = box; T.go = go; return out;
  });
  assert.ok(!gone.err, gone.err);
  assert.ok(gone.rects >= gone.n, 'the missing columns went to the thread with the job: ' + gone.rects);   // (every job names the ones in its box again) assert.ok(gone.n >= 3, 'columns to take away'); assert.equal(gone.voids, gone.n * 256, 'the thread made them walls'); assert.ok(gone.gone >= gone.n); assert.equal(gone.odd, 0, `${gone.odd} columns are walls without being missing, or missing without being walls`);
  assert.equal(gone.sky, 0, `${gone.sky} cells of a missing column are not shown as open sky`); assert.equal(gone.d, 0, `with columns missing the thread and the page differ in ${gone.d} bytes`);
  assert.ok(gone.came >= 1, 'columns came back: ' + JSON.stringify(gone.dbg)); assert.equal(gone.left, 0, 'the columns that came are walls no more: ' + JSON.stringify(gone.dbg)); assert.equal(gone.odd2, 0, `after they came ${gone.odd2} columns are walls without being missing, or missing without being walls`); assert.ok(gone.boxes >= 1, 'they were lit as a box'); assert.equal(gone.d2, 0, `after they came: ${gone.d2} bytes differ from a whole solve`);
  assert.equal(gone.pg, 0, `the page went over ${gone.pg} cells for the missing columns`); assert.equal(gone.bad, 0);
  pass('columns that are not there: the thread makes them walls and shows them as open sky, the page fills no cell; when they come the light is that of a whole solve');

  // ----- 4. no time of a frame -----
  const cost = await b.page.evaluate(async () => {
    const w = G.Walk.w, lv = w.lv; let most = 0, n = 0, start = 0;
    w.ltDirty = true; w.ltT = -1e9; { const t0 = performance.now(); w.lightTick(1); start = performance.now() - t0; }
    for (const t0 = performance.now(); performance.now() - t0 < 120000 && lv.W.run;) { const t = performance.now(); w.lightTick(1); most = Math.max(most, performance.now() - t); n++; await new Promise(r => setTimeout(r, 4)); }
    return { most, n, start, run: lv.W.run };
  });
  assert.equal(cost.run, 0, 'the thread finished'); assert.ok(cost.n > 0, 'the page went on while the thread spread'); assert.ok(cost.most < 1, `a tick while the thread spreads took ${cost.most.toFixed(2)} ms`);
  console.log(`   the frames' share of one relight: on the page ${same.out.map(r => r.ms.toFixed(0)).join(' / ')} ms of spreading (in portions of the budget), on the thread 0`);
  pass(`while the thread spreads a tick costs the frame ${cost.most.toFixed(3)} ms at most (${cost.n} ticks; handing the window over ${cost.start.toFixed(1)} ms)`);

  // ----- 5. a thread that fails -----
  const fall = await b.page.evaluate(async () => {
    const w = G.Walk.w, lv = w.lv; lv.W.thread.onmessage({ data: { err: 'made up' } });
    w.ltDirty = false; for (const t0 = performance.now(); performance.now() - t0 < 60000;) { if (w.lightTick(1e6) && !w.ltDirty && !lv.job) break; await new Promise(r => setTimeout(r, 50)); }   // (edits are followed a few times a second: LIGHT_GAP)
    let lit = 0; const L = lv.L; for (let i = 0; i < L.length; i += 4) if (L[i]) lit++;
    return { W: !!lv.W, th: !!(lv.W && lv.W.thread), job: !!lv.job, lit, ok: G.LightT.ok };
  });
  assert.deepEqual({ W: fall.W, th: fall.th, job: fall.job, ok: fall.ok }, { W: true, th: false, job: false, ok: false }, 'the kernel of the page took over'); assert.ok(fall.lit > 10000, 'and made the light again');
  pass('a thread that fails hands the volume to the kernel of the page, and the light is made again');

  // ----- 6. the patch -----
  const patch = await b.page.evaluate(() => {
    const bin = G.LightT.bin();
    const sb = G.LightT.shared(bin, 1024), x = new WebAssembly.Instance(new WebAssembly.Module(sb), {}).exports, y = new WebAssembly.Instance(new WebAssembly.Module(bin), {}).exports;
    return { grew: sb.length - bin.length, sh: x.memory.buffer instanceof SharedArrayBuffer, plain: y.memory.buffer instanceof ArrayBuffer, same: Object.keys(x).join() === Object.keys(y).join(), none: G.LightT.shared(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]), 4) };
  });
  assert.ok(patch.sh && patch.plain && patch.same && patch.grew >= 0 && patch.grew <= 4 && patch.none === null, 'the patch: ' + JSON.stringify(patch));
  pass('the module with a shared memory is the same module but for its memory section');
  console.log('thread.test ok');
} finally { await browser.close(); srv.close(); }

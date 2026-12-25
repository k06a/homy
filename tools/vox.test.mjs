// A region of the exact voxels is read in one place (src/game/32_vox.js Vox.box, Land.box in 32_land.js; docs/VOXTREE.md):
//   node tools/vox.test.mjs unit       the kernel and the rule, no browser
//   node tools/vox.test.mjs page       the window of the light in the built game (index.html) holds the blocks of the world
//  1. the meaning: every cell of a box is the block a cell-by-cell read gives, for boxes of any place and size (not aligned to bricks,
//     across zero, above and below the world), over columns of bricks of one block, of many, and columns that are not there (air,
//     counted); nothing is written past the box;
//  2. the rule: the light window is filled by Land.box, and Land.box never makes a column;
//  3. (page) after a walk the light's window is, cell by cell, what the land answers there, and a read of it costs a few ms.
// @parts PART=unit,page
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VM_FAST } from './vmfast.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
const PART = process.env.PART || process.argv[2] || '';   // none: both
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('✗ ' + m); } else console.log('✓ ' + m); };

if (!PART || PART === 'unit') {
  const LSY = 384, LNCY = 24, ctx = vm.createContext({ console, Math, Uint16Array, Uint32Array, Int32Array, Map, LSY, LNCY, Core: {}, store: { get: (k, d) => d } });
  vm.runInContext(VM_FAST + fs.readFileSync(path.join(SRC, '32_cold.js'), 'utf8') + fs.readFileSync(path.join(SRC, '32_vox.js'), 'utf8') + '\nglobalThis.X = { Vox, Cold };', ctx);
  const { Vox, Cold } = ctx.X;
  let s = 20261203; const rnd = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  // a world of columns −4..3 in both ways: a third of the bricks air, a third one block, a third mixed; some columns missing
  const cols = new Map(), key = (cx, cz) => cx * 4096 + cz;
  for (let cz = -4; cz < 4; cz++) for (let cx = -4; cx < 4; cx++) {
    if (rnd() < .15) continue; const ch = [];
    for (let cy = 0; cy < LNCY; cy++) { const r = rnd(); if (r < .33) ch.push(0); else if (r < .66) ch.push(ri(1, 60000)); else { const a = new Uint16Array(4096), k = ri(1, 5); for (let i = 0; i < 4096; i++) a[i] = rnd() < .3 ? 0 : 100 * k + ri(0, k); ch.push(a); } }
    cols.set(key(cx, cz), ch);
  }
  const at = (cx, cz) => cols.get(key(cx, cz)) || null;
  const get = (x, y, z, of) => { if (y < 0 || y >= LSY) return 0; const ch = of || at(x >> 4, z >> 4); if (!ch) return 0; const a = ch[y >> 4]; return typeof a === 'number' ? a : a[(y & 15) << 8 | (z & 15) << 4 | (x & 15)]; };
  const check = (x0, y0, z0, nx, ny, nz) => {
    const n = nx * ny * nz, d = new Uint16Array(n + 7).fill(4242), miss = Vox.box(at, d, x0, y0, z0, nx, ny, nz); let bad = 0, m = 0;
    for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) if (d[(y * nz + z) * nx + x] !== get(x0 + x, y0 + y, z0 + z)) bad++;
    for (let i = n; i < n + 7; i++) if (d[i] !== 4242) bad++;
    for (let cz = z0 >> 4; cz <= (z0 + nz - 1) >> 4; cz++) for (let cx = x0 >> 4; cx <= (x0 + nx - 1) >> 4; cx++) if (!at(cx, cz)) m++;
    return bad + (m !== miss ? 1 : 0);
  };
  ok(check(-64, 0, -64, 128, LSY, 128) === 0, 'the whole made-up world, brick aligned: every cell as a cell-by-cell read, missing columns counted');
  ok(check(-16, 64, -16, 16, 16, 16) === 0 && check(0, 0, 0, 16, 16, 16) === 0, 'one brick');
  ok(check(-3, 17, 5, 1, 1, 1) === 0 && check(-1, 15, -1, 2, 2, 2) === 0, 'one cell, and two cells across the corner of eight bricks');
  ok(check(-40, -30, -40, 50, 80, 60) === 0, 'a box that starts below the world: air below');
  ok(check(-10, LSY - 20, 3, 33, 60, 21) === 0, 'a box that ends above the world: air above');
  ok(check(-200, 100, -200, 90, 20, 90) === 0 && check(70, 0, 70, 30, 30, 30) === 0, 'a box partly, and a box wholly, where no column is: air, counted');
  // the same box read straight into its place in a wider volume: the cells of the box as above, every other cell of the volume untouched
  { let bad = 0; for (let k = 0; k < 60; k++) { const nx = ri(1, 40), ny = ri(1, 40), nz = ri(1, 40), X = nx + ri(0, 9), Y = ny + ri(0, 5), Z = nz + ri(0, 9), px = ri(0, X - nx), py = ri(0, Y - ny), pz = ri(0, Z - nz), x0 = ri(-80, 60), y0 = ri(-20, LSY), z0 = ri(-80, 60);
      const V = new Uint16Array(X * Y * Z).fill(4242), d = new Uint16Array(nx * ny * nz), m1 = Vox.box(at, d, x0, y0, z0, nx, ny, nz), m2 = Vox.box(at, V, x0, y0, z0, nx, ny, nz, (py * Z + pz) * X + px, X, X * Z); if (m1 !== m2) bad++;
      for (let y = 0; y < Y; y++) for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) { const inb = x >= px && x < px + nx && y >= py && y < py + ny && z >= pz && z < pz + nz; if (V[(y * Z + z) * X + x] !== (inb ? d[((y - py) * nz + z - pz) * nx + x - px] : 4242)) bad++; } }
    ok(bad === 0, `60 boxes read into their place in a wider volume: ${bad} cells differ or are touched outside the box`); }
  { let bad = 0; for (let k = 0; k < 300; k++) bad += check(ri(-80, 60), ri(-20, LSY), ri(-80, 60), ri(1, 45), ri(1, 45), ri(1, 45)); ok(bad === 0, `300 boxes of any place and size: ${bad} differ`); }
  // one column: a cell read and written, the brick of one block, the highest cell, two bricks compared
  {
    let bad = 0, n = 0; const os = [0, 17, 255, 128];
    for (const ch of cols.values()) { for (const o of os) for (let y = -2; y < LSY + 2; y += 3) { n++; if (Vox.at(ch, o, y) !== get(o & 15, y, o >> 4, ch)) bad++; } if (n > 6000) break; }
    ok(bad === 0 && n > 1000, `Vox.at is the block a hand read gives, above and below the world too (${n} cells, ${bad} differ)`);
    bad = 0; n = 0;
    for (const ch of cols.values()) { for (const o of os) { let t = -1; for (let y = LSY - 1; y >= 0; y--) if (get(o & 15, y, o >> 4, ch)) { t = y; break; } if (Vox.top(ch, o) !== t) bad++; const y0 = ri(0, LSY + 5); t = -1; for (let y = Math.min(y0, LSY - 1); y >= 0; y--) if (get(o & 15, y, o >> 4, ch)) { t = y; break; } if (Vox.top(ch, o, y0) !== t) bad++; n += 2; } }
    ok(bad === 0 && Vox.top(new Array(LNCY).fill(0), 5) === -1 && Vox.top(new Array(LNCY).fill(0), 5, 40) === -1, `Vox.top is the highest cell that is not air, from any height down; -1 in a column of air (${n} asked, ${bad} differ)`);
    const ch = new Array(LNCY).fill(0); ch[3] = 7;
    Vox.put(ch, 9, 50, 7); ok(ch[3] === 7, 'a block put into a brick made of that block: the brick stays a number');
    Vox.put(ch, 9, 50, 8); ok(ch[3] instanceof Uint16Array && Vox.at(ch, 9, 50) === 8 && Vox.at(ch, 10, 50) === 7 && Vox.at(ch, 9, 51) === 7 && Vox.uni(ch, 3) === -1, 'another block: the brick is spread out, its other cells keep the block');
    Vox.put(ch, 9, 5, 4); ok(Vox.at(ch, 9, 5) === 4 && Vox.at(ch, 9, 6) === 0 && Vox.uni(ch, 1) === 0 && Vox.uni(ch, 0) === -1, 'a block into a brick of air; Vox.uni: 0 for air, -1 for a brick of cells');
    Vox.put(ch, 9, -1, 4); Vox.put(ch, 9, LSY, 4); ok(Vox.at(ch, 9, -1) === 0 && Vox.at(ch, 9, LSY) === 0 && ch.length === LNCY, 'a block put above or below the world goes nowhere');
    const A = new Uint16Array(4096).fill(3), B = new Uint16Array(4096).fill(3), C = new Uint16Array(4096).fill(3); C[4095] = 2;
    ok(Vox.same(3, 3) && !Vox.same(3, 4) && Vox.same(A, 3) && Vox.same(3, A) && Vox.same(A, B) && !Vox.same(A, C) && !Vox.same(C, 3) && !Vox.same(3, C) && Vox.same(0, new Uint16Array(4096)), 'Vox.same: two bricks are the same blocks however each is kept, and differ by one cell');
  }
  {
    const ch = new Array(LNCY).fill(0); Vox.put(ch, 3, 20, 9); const a = ch[1];
    ok(Vox.brick(ch, 1) === a && Vox.brick(ch, 0) === 0 && !Vox.fold(ch, 1) && ch[1] === a, 'Vox.brick gives a brick as it is kept; a brick of two blocks does not fold');
    a.fill(9); ok(Vox.fold(ch, 1) && ch[1] === 9 && Vox.fold(ch, 0), 'a brick whose cells all became one block folds back to that number; a number is folded already');
    Vox.put(ch, 3, 20, 0); Vox.put(ch, 3, 20, 9); ok(ch[1] instanceof Uint16Array && Vox.fold(ch, 1) && ch[1] === 9, 'spread out by a write and written back: folds again');
    Vox.fill(ch, 5, 77); ok(Vox.uni(ch, 5) === 77 && Vox.at(ch, 200, 5 * 16 + 9) === 77, 'Vox.fill: a brick made of one block');
  }
  // the rule in the source
  const land = fs.readFileSync(path.join(SRC, '32_land_stream.js'), 'utf8'), lt = land.slice(land.indexOf('  lightTick(ms) {'), land.indexOf('  ltAt(', land.indexOf('  lightTick(ms) {')));   // (the light of the land is in its streaming file)
  ok(/this\.box\(lv\.view\(\) \|\| lv\.blk, lv\.ox, lv\.oy, lv\.oz, LW, LH, LW\)/.test(lt) && /this\.box\(lv\.view\(\) \|\| lv\.blk, lv\.ox \+ x0, lv\.oy \+ y0, lv\.oz \+ z0, x1 - x0, y1 - y0, z1 - z0, \(y0 \* LW \+ z0\) \* LW \+ x0, LW, LW \* LW\)/.test(lt) && !/subarray|\.ch\[/.test(lt), 'the light window is filled by Land.box, not by a walk of its own');
  const land0 = fs.readFileSync(path.join(SRC, '32_land.js'), 'utf8'), box = land0.slice(land0.indexOf('  box(dst, x0, y0, z0, nx, ny, nz, o0, rx, rxz) {'), land0.indexOf('  // ---- one column of the tree'));
  ok(box.length > 50 && !/this\.(?:col|own|gen|look)\(/.test(box), 'Land.box makes no column: it reads the ones there');
  // 5. a packed column (32_cold.js: a brick kept as minus the handle of its packed words) reads as the same column spread out: a cell,
  //    the one block of a brick, the top of a place, two bricks compared and a region, for bricks of every size of palette (1, 2, 4,
  //    16, 256 ids and more than 256: kept as they are); the packed bricks are not spread by any of it
  {
    const mk = n => { const a = new Uint16Array(4096); if (n > 256) for (let i = 0; i < 4096; i++) a[i] = 1000 + i % n; else for (let i = 0; i < 4096; i++) a[i] = rnd() < .4 ? 0 : 7 + 31 * ri(0, n - 2 < 0 ? 0 : n - 2); if (n > 1) a[ri(0, 4095)] = 5; return a; };
    const sizes = [1, 2, 3, 4, 9, 16, 60, 256, 700], raw = [], pk = new Int32Array(LNCY);
    for (let cy = 0; cy < LNCY; cy++) { const r = cy % 12; if (r === 9) raw.push(0); else if (r === 10) raw.push(321); else if (r === 11) raw.push(mk(1).fill(0)); else raw.push(mk(sizes[r])); }
    for (let cy = 0; cy < LNCY; cy++) { const a = raw[cy]; pk[cy] = typeof a === 'number' ? a : -Cold.pack(a); }
    let bad = 0, n = 0; const t = new Uint16Array(4096);
    for (let cy = 0; cy < LNCY; cy++) { const a = raw[cy]; if (typeof a === 'number') continue; const h = -pk[cy]; Cold.into(h, t); for (let i = 0; i < 4096; i++) { n++; if (Cold.at(h, i) !== a[i] || t[i] !== a[i]) bad++; } }
    ok(n > 80000 && !bad, 'a cell and a brick read from the packed words are the cells that were packed, for every size of palette (' + n + ' cells, ' + bad + ' differ)');
    bad = 0; for (let k = 0; k < 20000; k++) { const o = ri(0, 255), y = ri(-3, LSY + 2); if (Vox.at(pk, o, y) !== Vox.at(raw, o, y)) bad++; }
    for (let k = 0; k < 4000; k++) { const o = ri(0, 255), y = ri(0, LSY + 20); if (Vox.top(pk, o, y) !== Vox.top(raw, o, y)) bad++; }
    for (let cy = 0; cy < LNCY; cy++) { if (Vox.uni(pk, cy) !== Vox.uni(raw, cy)) bad++; for (let c2 = 0; c2 < LNCY; c2++) if (Vox.same(pk[cy], raw[c2]) !== Vox.same(raw[cy], raw[c2]) || Vox.same(pk[cy], pk[c2]) !== Vox.same(raw[cy], raw[c2]) || Vox.same(raw[c2], pk[cy]) !== Vox.same(raw[c2], raw[cy])) bad++; }
    ok(!bad, 'a cell, the top of a place, the one block of a brick and two bricks compared answer the same over a packed column and over the same column spread out (' + bad + ' differ)');
    const A = new Uint16Array(40 * 400 * 40), B = new Uint16Array(A.length); bad = 0;
    for (let k = 0; k < 30; k++) { const x0 = ri(-20, 10), z0 = ri(-20, 10), y0 = ri(-10, LSY - 30), nx = ri(1, 40), nz = ri(1, 40), ny = ri(1, 60); const m1 = Vox.box((cx, cz) => cx === 0 && cz === 0 ? pk : null, A, x0, y0, z0, nx, ny, nz), m2 = Vox.box((cx, cz) => cx === 0 && cz === 0 ? raw : null, B, x0, y0, z0, nx, ny, nz); if (m1 !== m2) bad++; for (let i = 0; i < nx * ny * nz; i++) if (A[i] !== B[i]) { bad++; break; } }
    ok(!bad, 'a region read over a packed column is the region read over the same column spread out (' + bad + ' of 30 boxes differ)');
    ok(pk.every((v, cy) => typeof raw[cy] === 'number' ? v === raw[cy] : v < 0), 'and the packed bricks stayed packed: a read spreads nothing');
    // a brick of cells is never compared with a number: `cells < 0` turns 4096 ids into a string first (the mesher and the region read
    // did it for every brick, 27 ms a frame in a tunnel; nothing was wrong but the time). An array that refuses to become a primitive:
    { const T = Uint16Array.prototype; T[Symbol.toPrimitive] = () => { throw new Error('a brick of cells was turned into a primitive'); }; let err = '';
      try { for (let cy = 0; cy < LNCY; cy++) { Vox.at(raw, 5, cy * 16 + 3); Vox.uni(raw, cy); Vox.same(raw[cy], raw[(cy + 1) % LNCY]); Vox.same(pk[cy], raw[cy]); } Vox.top(raw, 9); Vox.box((cx, cz) => cx === 0 && cz === 0 ? raw : null, A, -3, 0, -3, 30, 384, 30); } catch (e) { err = e.message; }
      delete T[Symbol.toPrimitive]; ok(!err, 'no kernel compares a brick of cells with a number' + (err ? ': ' + err : '')); }
  }
}
if (!PART || PART === 'page') {
  await import('./chrome.mjs');
  const puppeteer = (await import('puppeteer-core')).default;
  const html = process.env.PAGE || path.join(ROOT, 'index.html');
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
    args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=800,600'] });
  try {
    const page = await browser.newPage(); page.on('pageerror', e => { fails++; console.log('[pageerror]', e.stack || e.message); });
    await page.evaluateOnNewDocument(() => localStorage.setItem('hsh.lang', '"en"'));
    await page.goto('file://' + html);
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const until = async js => { for (let i = 0; i < 2400; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(250); } throw new Error('gave up: ' + js); };
    await until('typeof G !== "undefined" && !!(G.UIStart && G.UIStart.demo)'); await page.evaluate(() => G.UIStart.setSeed(20261129));
    await until('G.Lib.done && G.Lib.loaded >= G.Lib.total'); await page.evaluate(() => G.Game.play()); await until('!!G.Walk.w && !!G.Walk.w.lv && !!G.Walk.w.lv.tex && !G.Walk.w.lv.job && G.Walk.w.lv.gone.size < G.Walk.w.cols.size');   // (the light window is there before the first land is: wait till most of it was spread over told columns)
    const r = await page.evaluate(() => {
      const w = G.Walk.w, lv = w.lv, nx = lv.sx, ny = lv.sy, nz = lv.sz, D = new Uint16Array(nx * ny * nz), have = w.cols.size;
      const miss = w.box(D, lv.ox, lv.oy, lv.oz, nx, ny, nz), made = w.cols.size - have;
      // cell by cell against the land's own answer, where the column is loaded (a read by get outside a frame would make the others)
      let bad = 0, n = 0, solid = 0;
      for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const there = w.cols.has(G.ckey((lv.ox + x) >> 4, (lv.oz + z) >> 4)); for (let y = 0; y < ny; y++) { const v = D[(y * nz + z) * nx + x]; n++; if (v) solid++; if (v !== (there ? w.get(lv.ox + x, lv.oy + y, lv.oz + z) : 0)) bad++; } }
      // the game's own window was filled the same way (unless an edit came since: none in this test)
      const B = lv.view(); let diff = 0; for (let i = 0; i < D.length; i++) if (B[i] !== D[i]) diff++;
      // (the fastest of 25: the workers are still making land on the same cores)
      const ts = []; for (let i = 0; i < 25; i++) { const t = performance.now(); w.box(D, lv.ox, lv.oy, lv.oz, nx, ny, nz); ts.push(performance.now() - t); } ts.sort((a, b) => a - b);
      return { n, bad, solid, miss, made, diff, lvMiss: lv.gone.size, ms: ts[0], cols: (nx >> 4) * (nz >> 4) };
    });
    console.log(r);
    ok(r.bad === 0, `the box of the light window, ${r.n} cells (${r.solid} of them blocks): ${r.bad} differ from the land's answers`);
    ok(r.made === 0, `reading it made ${r.made} columns (${r.miss} of ${r.cols} are not loaded)`);
    ok(r.solid > 100000, 'the window holds the land (not a window of air)');
    ok(r.diff === 0 || r.lvMiss > 0, `the window the light was spread from holds the same blocks (${r.diff} differ; columns the window still waits for ${r.lvMiss}, missing now ${r.miss})`);
    ok(r.ms < 8, `a read of the window takes ${r.ms.toFixed(2)} ms (it was 11.7 ms row by row on this machine)`);
  } finally { await browser.close(); }
}
if (fails) { console.log(`\n${fails} failed`); process.exit(1); }
console.log('\nvox ok');

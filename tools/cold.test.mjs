// Cold columns (src/game/32_cold.js, wasm/src/store.rs) in the built game: node tools/cold.test.mjs
// 1. the Rust store and its JS twin give the same words for every chunk of the loaded world and for made-up chunks, and both give
//    the chunk back exactly;
// 2. columns read far from the player are packed after a while and come back unchanged when read again, edited ones too;
// 3. above the budget the packed columns nobody edited are dropped and made again by the generator, the edited ones stay;
// 4. the same with the JS twin alone (no core).
import './chrome.mjs';   // Chrome as shipped in cloud containers
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: [], biome: 'meadow', town: 1, pets: 0 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${+(process.env.SEED || 20261129)}); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  assert(await ev('!!G.Cold.x'), 'the core has the store');
  // 1. parity
  const par = await ev(`(() => {
    const w = G.Walk.w, C = G.Cold, map = new Uint16Array(65536), list = [];
    for (let k = -8; k < 8; k++) for (let i = -8; i < 8; i++) w.col((Math.floor(G.Walk.p.x) >> 4) + i, (Math.floor(G.Walk.p.z) >> 4) + k);   // generated land around (enough of it by itself: how much the game has loaded by now is not this test's matter)
    for (const c of w.cols.values()) if (c.ch) for (const a of c.ch) if (typeof a !== 'number') list.push(a);
    const mk = f => { const a = new Uint16Array(4096); for (let i = 0; i < 4096; i++) a[i] = f(i); return a; };
    list.push(mk(i => 7), mk(i => i === 5 ? 9 : 7), mk(i => (i % 13) * 1000), mk(i => i % 256), mk(i => i * 7919 % 65536), mk(i => i % 257), mk(i => 65535 - (i & 3)));
    let bad = 0, back = 0, wb = 0, raw = 0; const kinds = {};
    for (const a of list) {
      const h = C.pack(a), ww = C.words(h), wj = G.coldEnc(a, map);
      if (ww.length !== wj.length || ww.some((v, i) => v !== wj[i])) bad++;
      const b = C.take(h), d = G.coldDec(wj, new Uint16Array(4096)); if (b.some((v, i) => v !== a[i]) || d.some((v, i) => v !== a[i])) back++;
      wb += wj.byteLength; const k = wj[0] >>> 16; kinds[k] = (kinds[k] || 0) + 1;
    }
    return { n: list.length, bad, back, kb: Math.round(list.length * 8), packedKb: Math.round(wb / 1024), kinds, used: C.bytes() };
  })()`);
  console.log('parity', par);
  assert(par.n > 300, 'enough chunks'); assert.equal(par.bad, 0, 'the same words'); assert.equal(par.back, 0, 'the same chunks back'); assert.equal(par.used, 0, 'every block freed');
  // 2. far columns get packed and come back
  const freeze = async (tag) => {
    const r = await ev(`(() => {
      const W = G.Walk, w = W.w, p = W.p; G.COLD.age = 20; G.COLD.every = 5; G.COLD.ms = 50;
      window.run = n => { for (let i = 0; i < n; i++) { W.update(1 / 60); w.update(p.x, p.y, p.z, 4, 0, 1); } return 1; };
      window.colOf = (x, z) => { for (const c of w.cols.values()) if (c.cx === x >> 4 && c.cz === z >> 4) return c; return null; };
      let x0 = Math.floor(p.x) + 260; const z0 = Math.floor(p.z) - 40; while (w.xkeep && [0, 79].some(d => w.xkeep.has(G.ckey((x0 + d) >> 6, z0 >> 6)) || w.xkeep.has(G.ckey((x0 + d) >> 6, (z0 + 79) >> 6)))) x0 += 64;   // beyond the tiles of exact voxels
      window.sum = () => { let s = 0; for (let z = z0; z < z0 + 80; z++) for (let x = x0; x < x0 + 80; x++) for (let y = 0; y < 200; y++) { const id = w.get(x, y, z); if (id) s = (s + id * ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791))) | 0; } return s; };
      window.packed = () => { let n = 0; for (const c of w.cols.values()) if (c.z) n++; return n; };
      const s0 = sum(); const y = (() => { for (let y = 200; y > 0; y--) if (w.get(x0 + 40, y, z0 + 40)) return y; })();
      w.set(x0 + 40, y, z0 + 40, 0); w.set(x0 + 41, y + 1, z0 + 40, w.B.stone);   // an edit far away
      window.ed = [x0 + 40, y, z0 + 40, x0 + 41, y + 1, z0 + 40];
      return [s0, sum()]; })()`);
    await ev('run(90)');
    const p1 = await ev('packed()'), b1 = await ev('G.Cold.bytes()'), mod = await ev('(() => { const c = colOf(ed[0], ed[2]); return [!!c, !!(c && c.z), c && c.mod] })()');
    const s2 = await ev('sum()'), e2 = await ev('[G.Walk.w.get(ed[0], ed[1], ed[2]), G.Walk.w.get(ed[3], ed[4], ed[5]) === G.Walk.w.B.stone]');
    console.log(tag, 'sums', r, 'packed columns', p1, 'bytes', b1, 'edited column', mod, 'after', s2, e2);
    assert(p1 > 20, 'columns were packed'); assert(b1 > 0, 'bytes in the store'); assert(mod[1], 'the edited column was packed too');
    assert.equal(s2, r[1], 'the land reads back the same'); assert.deepEqual(e2, [0, true], 'the edit is still there');
    // 3. the budget
    await ev('run(90)'); const kept = await ev('(() => { const w = G.Walk.w; G.COLD.max = 1; run(10); const c = colOf(ed[0], ed[2]); let n = 0; for (const c of w.cols.values()) if (c.z && !c.mod && !c.mesh) n++; return [n, !!c, c && c.mod] })()');
    console.log(tag, 'after the budget: unedited packed', kept[0], 'edited kept', kept[1]); assert.equal(kept[0], 0, 'unedited packed columns nobody draws dropped'); assert(kept[1] && kept[2], 'the edited column stays');
    assert.equal(await ev('sum()'), r[1], 'the land is the same after the drop');
    await ev('G.COLD.max = 24 << 20; 1');
  };
  await freeze('core');
  // 4. the JS twin alone
  await ev(`(() => { const w = G.Walk.w; for (const c of w.cols.values()) if (c.z) w.thaw(c); G.Cold.x = null; const C = w.cols; for (const [k, c] of C) if (!c.mod && !c.mesh) C.delete(k); w.lastCol = null; return 1 })()`);
  await freeze('js');
  assert.deepEqual(errs, [], 'no errors');
  console.log('cold: ok');
} finally { await browser.close(); }

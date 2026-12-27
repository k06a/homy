// The window of light follows the player by moving what it holds and lighting only what came in; an edit lights only its own place;
// the texture takes only what changed (Land.lightTick, LightVol.begin / shift / put): node tools/lightwin.test.mjs
// In the built game, by the house of a town:
// 1. the window is moved six times along x and z (and both at once); after every move its light is compared with two full
//    recomputes made on the spot: the truth (a window wider by more than the reach of the light) and a fresh window of the same
//    place. Never above the truth, never below the fresh window, equal to the truth in the core, the same roofs;
// 2. the same after edits: a block put, a block dug, a lamp put and taken, a roof laid over a yard;
// 3. the texture, read back layer by layer, holds the window's light where the shaders look for it (it goes round in x and z);
// 4. a move uploads less than half of the texture and an edit less than a fifth, and a move takes less time than the whole window.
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
  await until('!!G.Walk.w.lv && !!G.Walk.w.lv.tex && !G.Walk.w.lv.job', 'the first light');
  await ev(`(() => { const W = G.Walk, w = W.w, p = W.p, LW = w.lv.sx, LH = w.lv.sy, P = 40;
    window.run = n => { for (let i = 0; i < n; i++) { W.update(1 / 60); w.update(p.x, p.y, p.z, 4, 0, 1); } return 1; };
    const vol = (n, ox, oz) => { const v = new G.LightVol(n, LH, n); if (!v.useW()) v.blk = new Uint16Array(n * LH * n); v.ox = ox; v.oy = w.lv.oy; v.oz = oz; v.done = function () { this.job = null; return true; }; w.box(v.view() || v.blk, ox, v.oy, oz, n, LH, n); v.begin(w); v.tick(1e9, w); v.view(); return v; };
    // the land the comparison needs is made first: a column that is not there would be air in one window and land in another
    window.land = () => { const lv = w.lv; for (let cz = (lv.oz - P - 64) >> 4; cz <= (lv.oz + LW + P + 64) >> 4; cz++) for (let cx = (lv.ox - P - 64) >> 4; cx <= (lv.ox + LW + P + 64) >> 4; cx++) w.col(cx, cz); };
    let jobs = 0; const bg = w.lv.begin; w.lv.begin = function (...a) { jobs++; return bg.apply(this, a); };
    window.light = () => { let n = 0; const j = jobs; w.ltT = -1e9; while ((!w.lightTick(1e6) || w.lv.job || w.ltBox || w.ltDirty || w.ltIn) && n++ < 50) w.ltT = w.ltG = -1e9; return jobs - j; };   // every job of the light that is due, to its end; how many they were
    window.cmp = () => { const lv = w.lv, T = vol(LW + 2 * P, lv.ox - P, lv.oz - P), F = vol(LW, lv.ox, lv.oz), L = lv.L, n2 = LW + 2 * P; let lo = 0, hi = 0, core = 0, a = 0, blk = 0, lit = 0; const B = lv.view() || lv.blk;
      const kind = id => w.transp[id] | w.soft[id] << 4 | (w.pm[id] === G.MAT.glow || w.pm[id] === G.MAT.lava ? 256 : w.pm[id] === G.MAT.biolum ? 512 : 0) | (id ? 1024 : 0);   // what the light asks of a block (grass trodden flat is another block and the same to the light)
      for (let i = 0; i < B.length; i++) if (B[i] !== F.blk[i] && kind(B[i]) !== kind(F.blk[i])) blk++;
      for (let y = 0; y < LH; y++) for (let z = 0; z < LW; z++) for (let x = 0; x < LW; x++) { const i = ((y * LW + z) * LW + x) * 4, t = ((y * n2 + z + P) * n2 + x + P) * 4, inner = x >= 34 && x < LW - 34 && z >= 34 && z < LW - 34;
        for (let c = 0; c < 3; c++) { const v = L[i + c]; if (c && v) lit++; if (v < F.L[i + c]) lo++; if (v > T.L[t + c]) hi++; if (inner && v !== T.L[t + c]) core++; } if (L[i + 3] !== F.L[i + 3]) a++; }
      T.free(); F.free(); return { blk, lo, hi, core, a, lit, up: lv.up, gone: lv.gone.size }; };
    // the texture read back: every cell of three layers where the shaders look for it
    window.tex = () => { const lv = w.lv, gl = G.dbg.gl, fb = gl.createFramebuffer(), buf = new Uint8Array(LW * LW * 4), L = lv.L; let bad = 0, n = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      for (const y of [3, 40, 77, LH - 1]) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, lv.tex, 0, y); gl.readPixels(0, 0, LW, LW, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        for (let z = 0; z < LW; z++) for (let x = 0; x < LW; x++) { const i = ((y * LW + z) * LW + x) * 4, t = ((((lv.tz + z) % LW + LW) % LW) * LW + ((lv.tx + x) % LW + LW) % LW) * 4; n++; if (buf[t] !== L[i] || buf[t + 1] !== L[i + 1] || buf[t + 2] !== L[i + 2] || buf[t + 3] !== L[i + 3]) bad++; } }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); return [n, bad]; };
    window.go = (dx, dz) => { land(); light(); p.x += dx; p.z += dz; w.px = p.x; w.pz = p.z; land(); const o = [w.lv.ox, w.lv.oz], t = performance.now(), jobs = light(), ms = performance.now() - t; run(1); light(); return { ms, jobs, by: [w.lv.ox - o[0], w.lv.oz - o[1]], ...cmp(), tex: tex() }; };
    land(); run(1); w.ltDirty = true; const t = performance.now(); light(); window.r0 = { ms: performance.now() - t, ...cmp(), tex: tex() }; return 1; })()`);
  const all = 160 * 128 * 160 * 4, r0 = await ev('r0'); console.log('the whole window', JSON.stringify(r0));
  const good = (r, what) => { assert.equal(r.blk, 0, what + ': the window holds the blocks of the land (as far as the light can tell them apart)'); assert.equal(r.hi, 0, what + ': no cell above the truth'); assert.equal(r.lo, 0, what + ': no cell below a fresh window'); assert.equal(r.core, 0, what + ': the core is the truth'); assert.equal(r.a, 0, what + ': the same roofs'); assert.equal(r.tex[1], 0, what + ': the texture holds the light where the shaders look'); };
  good(r0, 'whole'); assert(r0.lit > 1000, 'lamps light the place (' + r0.lit + ' cells)'); assert.equal(r0.up, all, 'the whole texture went up');
  // 1. moves
  const each = [];   // (the middle one of the moves and of three whole windows: one pause of the machine is not the cost)
  for (const [dx, dz] of [[36, 0], [0, 40], [-33, 0], [0, -50], [40, 37], [-36, -36]]) { const r = await ev(`go(${dx}, ${dz})`); console.log('moved', dx, dz, JSON.stringify(r)); good(r, 'move ' + dx + ',' + dz);
    assert(r.by[0] || r.by[1], 'the window moved'); assert(r.up < all * .5, 'a move uploads less than half of the texture (' + (r.up / all).toFixed(2) + ')'); assert(r.jobs >= 1, 'the move was a job of the light'); each.push(r.ms / r.jobs); }
  const whole = await ev('(() => { const w = G.Walk.w, L = []; for (let i = 0; i < 3; i++) { land(); light(); const t = performance.now(); w.ltDirty = true; light(); L.push(performance.now() - t); } return L; })()'), mid = L => L.sort((a, b) => a - b)[L.length >> 1], one = mid(each), all1 = mid(whole);
  console.log('a move takes', one.toFixed(1), 'ms, the whole window', all1.toFixed(1)); assert(one < all1 * .6, 'a move costs less than the whole window');
  // 1b. a column of the slab that came in is not there yet: it is shown as open sky, and when it comes only its own place is made
  { const r = await ev(`(() => { const w = G.Walk.w, p = G.Walk.p, lv = w.lv, LW = lv.sx, LH = lv.sy; land(); light(); p.x += 36; w.px = p.x; land();
      const cx = (lv.ox + 32 + LW - 16) >> 4, cz = (lv.oz + 64) >> 4, k = G.ckey(cx, cz), c = w.cols.get(k); w.cols.delete(k); light();
      const x = cx * 16 - lv.ox, z = cz * 16 - lv.oz, L = lv.L; let sky = 0; for (let y = 0; y < LH; y++) for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const q = ((y * LW + z + j) * LW + x + i) * 4; if (L[q] === 255 && L[q + 3] === 255 && !L[q + 1]) sky++; }
      const was = lv.gone.has(k), t0 = tex(); w.cols.set(k, c); const jobs = light(); return { x, z, sky, was, t0, jobs, ...cmp(), tex: tex() }; })()`);
    console.log('a column came late', JSON.stringify(r)); assert(r.was && r.sky === 16 * 16 * 128, 'the column that is not there is remembered and shown as open sky (' + r.sky + ' cells)'); assert.equal(r.t0[1], 0, 'the texture shows it so');
    assert.equal(r.jobs, 1, 'its coming is one job of the light'); assert(r.up < all * .05, 'which uploads its own place and what it lit around (' + (r.up / all).toFixed(3) + ' of the texture)'); good(r, 'a column that came late'); assert.equal(r.gone, 0, 'nothing is missing any more'); }
  // 2. edits
  const ed = async (what, js) => { const r = await ev(`(() => { const w = G.Walk.w, p = G.Walk.p, x = Math.floor(p.x) + 3, z = Math.floor(p.z) + 5; let y = Math.floor(p.y) + 6; while (y > 0 && !w.get(x, y, z)) y--; light(); ${js}; const t = performance.now(), jobs = light(), ms = performance.now() - t; run(1); light(); return { ms, jobs, y, ...cmp(), tex: tex() }; })()`);
    console.log(what, JSON.stringify(r)); good(r, what); assert(r.jobs >= 1 && r.up < all * .2, what + ': uploads less than a fifth of the texture (' + (r.up / all).toFixed(3) + ')'); return r; };
  await ed('a block put', 'w.set(x, y + 1, z, w.B.stone)');
  await ed('a block dug', 'w.set(x, y + 1, z, 0); w.set(x + 1, y, z, 0)');
  const lamp = await ed('a lamp block put', 'const id = w.pal.findIndex((q, i) => i && (w.pm[i] === G.MAT.glow || w.pm[i] === G.MAT.lava)); window.LID = id; w.set(x + 2, y + 2, z + 2, id)'); assert(await ev('LID > 0'), 'a glowing block exists');
  const dark = await ed('the lamp taken', 'w.set(x + 2, y + 2, z + 2, 0)'); assert(lamp.lit > dark.lit, 'the lamp lit cells and its light went with it (' + lamp.lit + ' → ' + dark.lit + ')');
  await ed('a roof laid', 'for (let i = -4; i < 5; i++) for (let k = -4; k < 5; k++) w.set(x + i, y + 5, z + k, w.B.stone)');
  await ed('the roof taken', 'for (let i = -4; i < 5; i++) for (let k = -4; k < 5; k++) w.set(x + i, y + 5, z + k, 0)');
  assert.deepEqual(errs, [], 'no errors');
  console.log('lightwin: ok');
} finally { await browser.close(); }

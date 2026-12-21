// What a phone holds, and what its budget sees: node tools/slim.test.mjs   (needs a built index.html)
// Two reports of one phone (1320×2388 device pixels, the sharpest picture chosen): each visit ended seconds after the quality had
// stepped to the screen's own pixels. That one step asked 47 MB of textures at once and was taken at 84% of the budget; the budget
// counted the picture and the land only, while JavaScript and the worker held 90 to 130 MB more; and 56 MB were two buffers held at
// the size of the largest case at any quality. Rules (docs/ARCHITECTURE.md, "One budget for all threads"):
//  canvas: the canvas holds the game's pixels and the browser stretches them; a pass that draws finer takes the screen's and gives
//          them back;
//  light:  the window of light takes the size the device's budget allows, and its edge is as far from the player as the large one's;
//  whole:  the whole count (the picture and the land, JavaScript, the workers) has a bound of its own, and the fuller of the two rules;
//  step:   a step of the quality is weighed before it is taken: the one that does not fit is not taken, the one that fits is;
//  report: the report of a visit that ended names its world (the place alone cannot be visited again).
// @parts PART=canvas,light,whole,step,report
import './chrome.mjs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PART = process.env.PART || '', MB = 1048576;
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + m); };
const on = p => !PART || PART === p;
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  // the phone of the reports: its user agent, no navigator.deviceMemory, 440×796 points of view at three device pixels a point
  await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1');
  await page.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => undefined }));
  await page.setViewport({ width: 440, height: 796, deviceScaleFactor: 3, hasTouch: true });
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  const until = async (js, what, s = 300) => { for (let i = 0; i < s * 2; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && !!G.UIStart.demo', 'the start screen');
  await ev(`G.UIStart.setSeed(20261129); 1`); await sleep(3000); await until('!G.UIStart.regenT && !!G.UIStart.demo.world', 'the preview');
  await ev(`G.Game.play(); 1`); await until('!!G.Walk.w && G.Walk.w.inf && !!G.Walk.w.lv && !!G.Walk.w.lv.tex', 'the world with its light'); await sleep(1500);

  if (on('canvas')) {
    console.log('canvas: the game\'s pixels, stretched by the browser');
    const cv = () => ev(`(() => { const c = document.getElementById('c'), r = c.getBoundingClientRect(), R = G.Render; return { w: c.width, h: c.height, rw: R.rt.w, rh: R.rt.h, k: R.rt.k, ck: R.rt.ck, dpr: R.dpr, l: r.left, b: innerHeight - r.bottom, cw: r.width, ch: r.height, iw: innerWidth, ih: innerHeight, rt: G.Mem.texs.rt, ir: getComputedStyle(c).imageRendering }; })()`);
    const a = await cv();
    ok(a.k >= 2, `a phone draws ${a.k}×${a.k} screen pixels a game pixel`);
    ok(a.w === a.rw && a.h === a.rh && a.ck === 1, `the canvas holds the game's pixels (${a.w}×${a.h}), not the screen's (${a.iw * a.dpr}×${a.ih * a.dpr})`);
    ok(a.ir === 'pixelated', 'the browser stretches it without smoothing');
    ok(Math.abs(a.l) < .01 && Math.abs(a.b) < .01 && a.cw >= a.iw && a.cw < a.iw + a.k / a.dpr + .01 && a.ch >= a.ih && a.ch < a.ih + a.k / a.dpr + .01, `it covers the screen from the lower left corner (${a.cw.toFixed(2)}×${a.ch.toFixed(2)} points of ${a.iw}×${a.ih})`);
    ok(Math.abs(a.cw - a.rw * a.k / a.dpr) < .02 && Math.abs(a.ch - a.rh * a.k / a.dpr) < .02, 'a whole number of screen pixels a game pixel');
    ok(a.rt === a.rw * a.rh * 28 || a.rt === a.rw * a.rh * 24, `the targets and the canvas are counted at that size (${(a.rt / MB).toFixed(1)} MB; a canvas of the screen's size alone was ${(a.iw * a.dpr * a.ih * a.dpr * 8 / MB).toFixed(1)})`);
    // the picture on the screen is the picture of the targets: the middle of every game pixel, read from a screenshot of the page
    const px = await ev(`(() => { const R = G.Render, rt = R.rt, c = document.getElementById('c'), g = c.getContext('webgl2'); G.frame(performance.now()); const a = new Uint8Array(rt.w * rt.h * 4); g.bindFramebuffer(g.READ_FRAMEBUFFER, null); g.readPixels(0, 0, rt.w, rt.h, g.RGBA, g.UNSIGNED_BYTE, a); let s = 0, d = 0; for (let i = 0; i < a.length; i += 4) { s += a[i] + a[i + 1] + a[i + 2]; if (i >= 4 && (a[i] !== a[i - 4] || a[i + 1] !== a[i - 3])) d++; } return { s: s / (a.length / 4 * 3), d: d / (a.length / 4) }; })()`);
    ok(px.s > 8 && px.d > .01, `the whole picture is on the canvas (mean ${px.s.toFixed(0)} of 255, ${(px.d * 100).toFixed(0)}% of the pixels differ from their neighbour)`);
    // a pass that draws finer than a game pixel takes the screen's own pixels, and gives them back
    await ev(`G.Optic.on = true; G.Optic.A = G.Optic.A || { f: 'c' }; G.frame(performance.now()); 1`); await until('G.Render.rt.big', 'the next frame', 30); const b = await cv();
    ok(b.w === b.iw * b.dpr && b.h === b.ih * b.dpr && b.ck === b.k && b.rw === a.rw, `an instrument looked through draws on the screen's pixels (${b.w}×${b.h})`);
    await ev(`G.Optic.on = false; G.frame(performance.now()); 1`); await until('!G.Render.rt.big', 'the next frame', 30); const c = await cv();
    ok(c.w === a.w && c.h === a.h && c.rt === a.rt, 'and the canvas is small again after it');
  }

  if (on('light')) {
    console.log('light: the window of light of a small budget');
    const lv = await ev(`(() => { const w = G.Walk.w, lv = w.lv; return { small: G.Mem.small(), s: [lv.sx, lv.sy, lv.sz], tex: G.Mem.texs.lv, LV: G.LV, same: G.LVS === G.LV.small }; })()`);
    ok(lv.small && lv.same && lv.s[0] === lv.LV.small.w && lv.s[1] === lv.LV.small.h && lv.s[2] === lv.LV.small.w, `a device of a small budget takes the small window (${lv.s.join('×')})`);
    ok(lv.tex === lv.s[0] * lv.s[1] * lv.s[2] * 10 && lv.tex <= lv.LV.big.w * lv.LV.big.w * lv.LV.big.h * 10 * .55, `it weighs half the large one or less (${(lv.tex / MB).toFixed(1)} MB of ${(lv.LV.big.w * lv.LV.big.w * lv.LV.big.h * 10 / MB).toFixed(1)})`);
    // Wherever the player goes, on foot or at the speed of a flight, the edge of the window is never nearer than the light of the sky
    // spreads (32 cells): the small window promises what the large one does. And a step to and fro over a line of the grid makes no
    // new window.
    const mg = await ev(`(() => { const L = G.Walk.w.constructor, out = {}; let s = 7;
      const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      for (const k of ['big', 'small']) for (const sp of [20, 200]) { const S = G.LV[k]; let p = [1000.5, 90, -500.5], lv = null, min = 1e9, up = 1e9, dn = 1e9, n = 0, flips = 0, a = 0;
        for (let i = 0; i < 60000; i++) {
          let vx = 0, vz = 0;
          if (i < 30000) { a += (rnd() - .5) * .3; vx = Math.cos(a) * sp; vz = Math.sin(a) * sp; p[0] += vx / 60; p[2] += vz / 60; p[1] = 150 + 110 * Math.sin(i / 900); } else p[0] += i & 1 ? 1 : -1;   // then: to and fro across one cell
          const o = L.lvo(S, p[0], p[1], p[2], vx, vz, Math.hypot(vx, vz)); if (!lv || L.lvm(S, o, lv)) { lv = { ox: o[0], oy: o[1], oz: o[2] }; n++; if (i >= 30000) flips++; }
          min = Math.min(min, p[0] - lv.ox, lv.ox + S.w - p[0], p[2] - lv.oz, lv.oz + S.w - p[2]); dn = Math.min(dn, p[1] - lv.oy); up = Math.min(up, lv.oy + S.h - p[1]);
        }
        out[k + sp] = { min, up, dn, n, flips }; }
      return out; })()`);
    for (const sp of [20, 200]) ok(mg['small' + sp].min >= 32 && mg['big' + sp].min >= 32, `at ${sp} cells a second the edge stays 32 cells from the player at the least in either window (large ${mg['big' + sp].min.toFixed(1)}, small ${mg['small' + sp].min.toFixed(1)}; new windows ${mg['big' + sp].n} and ${mg['small' + sp].n})`);
    ok(mg.small20.dn >= 16 && mg.small20.up >= 24 && mg.big20.dn >= 12, `and it keeps the ground under the feet and the room over the head (small: ${mg.small20.dn.toFixed(0)} cells under, ${mg.small20.up.toFixed(0)} over; large: ${mg.big20.dn.toFixed(0)} and ${mg.big20.up.toFixed(0)})`);
    ok(mg.small20.flips <= 1 && mg.big20.flips <= 1, 'a step to and fro makes no new window');
  }

  // the state of the count is set by hand in the two parts below and put back after each
  const HOLD = `const M = G.Mem, Q = G.Quality, keep = { gpu: M.gpu, cpu: M.cpu, tex: M.tex, world: M.world, js: M.js, wk: M.wk, wover: M.wover, budget: M.budget }, back = () => Object.assign(M, keep), MB = ${MB};`;
  if (on('whole')) {
    console.log('whole: the budget sees the whole count');
    const r = await ev(`(() => { ${HOLD} const at = (game, js, wk) => { M.gpu = game * MB; M.cpu = M.tex = M.world = M.wover = 0; M.js = js * MB; M.wk = wk * MB; return M.over(); };
      M.budget = 260; const out = { all: G.MEM_ALL, alone: at(130, 0, 0), light: at(130, 30, 0), a: at(246, 57, 54), b: at(248, 53, 36), c: at(184, 49, 39), d: at(149, 32, 0), more: (M.gpu = 130 * MB, M.js = M.wk = 0, M.over(26 * MB)), whole: (at(100, 20, 30), M.whole()) };
      back(); return out; })()`);
    ok(Math.abs(r.alone - .5) < 1e-9 && Math.abs(r.light - .5128) < 1e-3, `with little held beside it the picture's own bound rules: ${r.alone.toFixed(2)} at 130 of 260 MB, ${r.light.toFixed(2)} with 30 MB of JavaScript`);
    ok(r.whole === 150, `the whole count is the sum of the three (${r.whole} MB)`);
    ok(r.a > 1 && r.b > 1, `the two states the phone ended in are over the bound: ×${r.a.toFixed(2)} (246 + 57 + 54 MB) and ×${r.b.toFixed(2)} (248 + 53 + 36), where the picture alone read ×${(246 / 260).toFixed(2)} and ×${(248 / 260).toFixed(2)}`);
    ok(r.c < 1 && r.d < .85, `and the states it lived in are not: ×${r.c.toFixed(2)} (184 + 49 + 39), ×${r.d.toFixed(2)} (149 + 32 + 0)`);
    ok(Math.abs(r.more - .6) < 1e-9, `bytes a step is about to add are weighed like bytes held: ${r.more.toFixed(2)} with 26 MB more`);
    ok(r.all > 1 && r.all <= 337 / 260, `the bound of the whole (${(r.all * 260).toFixed(0)} MB on this phone) is under what it ended at (337)`);
  }

  if (on('step')) {
    console.log('step: a step of the quality is weighed before it is taken');
    // the picture of this screen by pixel size, as a rule on numbers
    const P = await ev(`(() => { const R = G.Render, a = R.plan(1320, 2388, 600), b = R.plan(1320, 2388, 900); return { a, b, wa: R.weigh(a[1], a[2], 1320, 2388, 20, false), wb: R.weigh(b[1], b[2], 1320, 2388, 20, false), big: R.weigh(a[1], a[2], 1320, 2388, 20, true) }; })()`);
    ok(P.a[0] === 2 && P.a[1] === 660 && P.a[2] === 1194 && P.b[0] === 1 && P.b[1] === 1320, `the pixels move in whole steps of the screen: ${P.a[1]}×${P.a[2]} at two screen pixels a game pixel, then ${P.b[1]}×${P.b[2]}`);
    ok(P.wb - P.wa > 60 * MB && P.wa < 24 * MB && P.big - P.wa > 18 * MB, `that one step is ${((P.wb - P.wa) / MB).toFixed(0)} MB (${(P.wa / MB).toFixed(0)} → ${(P.wb / MB).toFixed(0)}; a canvas of the screen's size made the smaller picture ${(P.big / MB).toFixed(0)})`);
    // the controller: the sharpest picture chosen, the quality one step under the screen's own pixels, good frames, everything else free
    const run = `(pad) => { ${HOLD} const R = G.Render, w = G.Walk.w, kq = { lock: Q.lock, q: Q.q, bias: Q.bias, mt: Q.memTest, best: Q.best };
      Q.bias = -2; Q.lock = null; Q.q = 3.3; R.pixel = Q.px(); R.resize(); const k0 = R.rt.k, g = Q.grow(3.8);
      M.world = w.mem(); M.js = 45 * MB; M.wk = 40 * MB; M.wover = 0; const free = 312 - M.whole(); M.setTex('pad', Math.max(0, free - pad) * MB);   // pad: MB left under the bound of the whole
      const before = M.over(), fits = Q.fits(3.8), fits2 = Q.fits(3.55);
      const rb0 = Q.rb; Q.rb = Q.RB0;   // (the reach has had its first share of the frames to spare: the step under test is the quality's)
      Q.skip = false; Q.good = 4; Q.bad = 0; Q.cap = Q.mcap = 99; Q.lim = 0; Q.sb = 1; Q.dn = null; Q.downs = 0; Q.sT = performance.now() + 1e6; Q.vr = false; const t = performance.now() + 5000; Q.t = t - 1000; Q.n = 59; Q.tick(t, 1 / 60);
      const q = Q.q, px = Q.px(q); M.setTex('pad', 0); Q.rb = rb0; Object.assign(Q, { lock: kq.lock, q: kq.q, bias: kq.bias, best: kq.best }); R.pixel = Q.px(); back(); return { k0, g: g / MB, before, fits, fits2, q, k1: R.plan(1320, 2388, px)[0], fps: Q.fps }; }`;
    const tight = await ev(`(${run})(${60})`), loose = await ev(`(${run})(${140})`);
    ok(tight.k0 === 2 && tight.g > 60, `one step of the quality from here is the screen's own pixels: ${tight.g.toFixed(0)} MB of textures`);
    ok(tight.before < .85 && !tight.fits && !tight.fits2, `at ×${tight.before.toFixed(2)} of the budget (under the old line of ×0.85) the step does not fit`);
    ok(tight.q === 3.3 && tight.k1 === 2, `and is not taken: the quality stays at ${tight.q} after good frames (${tight.fps.toFixed(0)} a second)`);
    ok(loose.fits && loose.q > 3.3 && loose.k1 === 1, `with room for it (×${loose.before.toFixed(2)}) the same step is taken: quality ${loose.q}, the screen's own pixels`);
  }
  if (on('report')) {
    console.log('report: a report of a visit names its world');
    const r = await ev(`(() => { const L = G.Log, w = G.Walk.w, Q = G.Quality, b = Q.bias, rec = L.rec(), t = L.text(rec); Q.bias = -2; const s2 = L.snap(); Q.bias = 0; const s0 = L.snap(); Q.bias = b;
      return { wd: rec.wd, code: w.code, dec: !!G.Seed.dec(rec.wd).ok, line: t.split('\\n').indexOf('world: ' + rec.wd), none: L.text({ n: 1, t0: 0, ctx: 'x', dev: 'd', lines: [] }).includes('world:'), s2: / · Q[\\d.]+ bias -2 · /.test(s2), s0: !/bias/.test(s0) }; })()`);
    ok(r.wd && r.dec && r.wd.length >= 10, `the log keeps the code of the world played in (${String(r.wd).slice(0, 16)}…), a seed the start screen reads`);
    ok(r.line === 3 && !r.none, 'the report shows it in a line of its own under the last state, and a log without a world has no such line');
    ok(r.s2 && r.s0, 'the state names the choice between sharpness and distance when one was made');
  }
  ok(errs.length === 0, 'no errors on the page' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log(bad ? `slim.test: ${bad} of ${n} checks FAILED` : `slim.test: ${n} checks passed`);
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);

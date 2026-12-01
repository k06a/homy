// The sound comes back after the background (src/game/15_sfx.js): node tools/audio.test.mjs
// The built game in headless Chrome, with the tab faked hidden and shown again and the context made to fail the ways iOS does:
// 1. hidden: the context sleeps; shown: it runs again, the same one;
// 2. a context that does not wake (resume does nothing, as after an iOS interruption) is replaced by itself, without a touch;
// 3. a context that says 'running' with a frozen clock is replaced too;
// 4. on iOS the first touch after the background always starts a new context (an old one there can run and be silent);
// 5. what plays builds itself again on the new context: the music, the bus, the instruments.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  const until = async (js, what, n = 60) => { for (let i = 0; i < n; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(250); } throw new Error('timed out: ' + what + ' ' + await page.evaluate(() => JSON.stringify({ st: G.Sfx.ctx && G.Sfx.ctx.state, n: G.Sfx.n }))); };
  const ev = (f, ...a) => page.evaluate(f, ...a);
  await until('typeof G !== "undefined" && !!G.Sfx', 'the game', 400);
  const vis = on => ev(on => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => !on }); document.dispatchEvent(new Event('visibilitychange')); }, on);
  await ev(() => { G.Sfx.init(); window.C0 = G.Sfx.ctx; }); await until('G.Sfx.ctx.state === "running"', 'the first context runs');
  // 1. an ordinary trip to the background
  await vis(false); await until('G.Sfx.ctx.state === "suspended"', 'asleep while hidden');
  await vis(true); await until('G.Sfx.ctx.state === "running"', 'awake again'); await sleep(900);
  assert.ok(await ev(() => G.Sfx.ctx === C0), 'a context that wakes is kept');
  // 2. it does not wake: resume does nothing
  await sleep(1100);
  await vis(false); await until('G.Sfx.ctx.state === "suspended"', 'asleep');
  await ev(() => { C0.resume = () => Promise.reject(new Error('interrupted')); });
  await vis(true); await until('G.Sfx.ctx !== C0 && G.Sfx.ctx.state === "running"', 'a stuck context is replaced by a new one that runs');
  assert.equal(await ev(() => C0.state), 'closed', 'the old one is closed');
  // 3. 'running' with a frozen clock
  await sleep(1100);
  await ev(() => { const c = window.C1 = G.Sfx.ctx, t = c.currentTime; Object.defineProperty(c, 'currentTime', { configurable: true, get: () => t }); window.dispatchEvent(new Event('focus')); });
  await until('G.Sfx.ctx !== C1 && G.Sfx.ctx.state === "running"', 'a frozen clock is replaced');
  // 4. iOS: the first touch after the background starts a new context, the next touches keep it
  await sleep(1100);
  await ev(() => { G.Sfx.ios = true; window.C2 = G.Sfx.ctx; }); await vis(false); await vis(true); await sleep(900);
  assert.ok(await ev(() => G.Sfx.ctx === C2), 'nothing changes before the touch');
  await ev(() => { document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); document.body.dispatchEvent(new Event('touchend', { bubbles: true })); });
  await until('G.Sfx.ctx !== C2 && G.Sfx.ctx.state === "running"', 'a new context on the first touch');
  await ev(() => { window.C3 = G.Sfx.ctx; document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }); await sleep(300);
  assert.ok(await ev(() => G.Sfx.ctx === C3), 'later touches keep it');
  // 5. everything that plays follows the new context
  await ev(() => { G.Music.tick(); G.Sfx.tone(440, 440, .05, 'sine', .01); });
  assert.ok(await ev(() => G.Music.g && G.Music.g.c === G.Sfx.ctx && G.Sfx.busC === G.Sfx.ctx), 'the music and the bus are on the new context');
  assert.deepEqual(errs, []);
  console.log('audio ok, contexts made again:', await ev(() => G.Sfx.n));
} finally { await browser.close(); }

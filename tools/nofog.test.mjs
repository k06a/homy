// The world has no fog of war: node tools/test.mjs nofog
// A flat world ended in a bank of opaque white clouds at 60% of the view: 21% of the picture round the horizon was that cloud, and what
// stood behind it (the far shore, the trees on it) was hidden though it was drawn. The same billows rose over the horizon in the sky.
// RULE ("The world has no fog of war", docs/ARCHITECTURE.md): nothing stands at the edge of the view. Where the land of a flat world
// ends it goes over into the colour of the sky at the horizon, in the last part of the view only (FADE0..FADE1, 20_gl.js); the little
// planet needs nothing: its land goes under its own horizon. Here, in the built game:
// 1. no shader draws the billows and nothing switches them on (both renderers, the sky, the pass of the far land);
// 2. nothing is hidden before 82% of the view, and the land is the sky's colour only at its very end;
// 3. a flat world seen from the air towards the horizon: no bank of white stands round the horizon (the code before the rule: 21%).
import './chrome.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), WHITE = +(process.env.WHITE || .06);
// 1. the sources
const src = f => fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8'), all = ['20_gl.js', '20_wgpu.js', '20_wgpu_sh.js', '20_wgpu_vox.js', '33_ray.js', '70_walk.js', '73_minimap_big.js', '50_picker.js'];
for (const f of all) { const s = src(f);
  assert.ok(!/fogA\b/.test(s), `${f}: nothing switches a bank of fog on over the horizon`);
  assert.ok(!/fogC\(|fogCW\(.*fN|fogN\(|fogNW\(normalize/.test(s.replace(/^fn fog\w+\(.*$/gm, '')), `${f}: no shader draws the billows`);
  assert.ok(!/step\((uFogR|sc\.fogC\.w) ?\* ?0?\.6/.test(s), `${f}: no wall at 60% of the view`); }
// (the pair stands in a file of the workers, 19_wx.js: the far ray is one, and reads it while it loads; tools/wkplain.test.mjs)
const F = /const FADE0 = ([\d.]+), FADE1 = ([\d.]+)/.exec(src('19_wx.js')); assert.ok(F, 'the two ends of the fade are named in 19_wx.js');
const F0 = +F[1], F1 = +F[2]; assert.ok(F0 >= .8 && F1 > F0 && F1 <= 1, `nothing is hidden before 80% of the view: the fade runs ${F0}..${F1}`);
for (const [f, re] of [['20_gl.js', /smoothstep\(uFogR\*\$\{FADE0\}, uFogR\*\$\{FADE1\}/], ['33_ray.js', /smoothstep\(uFogR\*\$\{FADE0\}, uFogR\*\$\{FADE1\}/], ['20_wgpu_vox.js', /smoothstep\(sc\.fogC\.w \* \$\{FADE0\}, sc\.fogC\.w \* \$\{FADE1\}/]]) assert.ok(re.test(src(f)), `${f}: the end of the view is the one fade`);
console.log(`ok 1 no shader draws the billows; the end of the view is one fade, ${F0}..${F1} of it, in the three shaders that draw land`);

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 440, height: 796, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => { window.SHS = []; const f = WebGL2RenderingContext.prototype.shaderSource; WebGL2RenderingContext.prototype.shaderSource = function (sh, src) { if (/uFogR/.test(src) && /gl_FragColor|out vec4|layout\(location/.test(src) && !/gl_Position/.test(src)) window.SHS.push(src); return f.call(this, sh, src); }; });   // (the fragment shaders the page compiles)
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(250); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: 'town', biome: 'meadow', town: 2, pets: 1 }); G.UIStart.setSeed(${+(process.env.SEED || 20261129)}); G.Game.play(); 1`);
  await until('!!G.Walk.w && !!G.Walk.hud && G.Town.ready()', 'the world');
  // 2. the shader the page compiled
  const sh = await page.evaluate(() => ({ n: SHS.length, fade: SHS.filter(s => /smoothstep\(uFogR\*[\d.]+, uFogR\*[\d.]+/.test(s)).length, ends: (/smoothstep\(uFogR\*([\d.]+), uFogR\*([\d.]+)/.exec(SHS[0] || '') || []).slice(1).map(Number), cloud: SHS.filter(s => /fogC\(|fogN\(|uFogR\*\.6/.test(s)).length, fogA: 'fogA' in G.Render }));
  assert.ok(sh.n >= 1 && sh.fade === sh.n && !sh.cloud && !sh.fogA && sh.ends[0] === F0 && sh.ends[1] === F1, 'every shader of the page that knows the end of the view fades its last part and draws no cloud: ' + JSON.stringify(sh));
  console.log('ok 2 the page: nothing is hidden before ' + F0 * 100 + '% of the view');
  // 3. a flat world from the air, towards the horizon
  await page.evaluate(() => { const W = G.Walk, p = W.p; G.Quality.lock = 1.5; W.planet = 0; W.night = false; W.dayT = 400; p.fly = true; p.y += 60; p.vy = 0; p.pitch = -.12; for (const e of document.querySelectorAll('.toast')) e.remove(); });
  const idle = () => page.evaluate(() => { const w = G.Walk.w, p = G.Walk.p, t = performance.now(); do w.update(p.x, p.y, p.z, 200, w.fx, w.fz); while (!w._idle && performance.now() - t < 8000); return w._idle; });
  await sleep(5000); for (let i = 0; i < 12 && !await idle(); i++) await sleep(1000); await sleep(4000);
  const png = await page.screenshot({ encoding: 'base64' });
  const r = await page.evaluate(async b64 => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const W = c.width - 70, y0 = Math.round(c.height * .4), y1 = Math.round(c.height * .6), d = x.getImageData(0, y0, W, y1 - y0).data; let n = 0;   // (the buttons at the right edge are not the world)
    for (let i = 0; i < d.length; i += 4) { const lo = Math.min(d[i], d[i + 1], d[i + 2]), hi = Math.max(d[i], d[i + 1], d[i + 2]); if (lo > 185 && hi - lo < 40) n++; }
    return { white: n / (d.length / 4), planet: G.Walk.planet, fogR: Math.round(G.Walk.w.fogR), y: Math.round(G.Walk.p.y) }; }, png);
  assert.ok(!r.planet, 'the world is flat: ' + JSON.stringify(r));
  assert.ok(r.white <= WHITE, `no bank of white stands round the horizon of a flat world: ${(r.white * 100).toFixed(1)}% of the picture there is cloud-white (at most ${WHITE * 100}%; the fog of war was 21%)`);
  console.log(`ok 3 a flat world from the air (view ${r.fogR}): ${(r.white * 100).toFixed(1)}% of the picture round the horizon is cloud-white`);
  assert.deepEqual(errs, [], 'no page errors: ' + errs.join(' | '));
  console.log('✓ nofog: the world has no fog of war');
} finally { await browser.close(); }

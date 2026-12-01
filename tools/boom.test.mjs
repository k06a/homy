// Dynamite end to end (src/game/79_boom.js) in the built game: node tools/boom.test.mjs
// 1. charges of every power at a house wall and on open ground go off without an error; the blast and what gravity brings down after it
//    (77_fall.js, through Crash.note / flush) are one command of the history, and one undo step gives back exactly the world before it;
// 2. an error inside a blast never stops the game loop; 3. a charge restored from a save with its fuse almost out waits a few seconds.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  await ev(`(() => {
    const W = G.Walk, w = W.w;
    window.run = s => { for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
    window.gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (!w.get(x, y - 1, z)) y--; return y; };
    window.put = (x, y, z, n) => { W.setMode('boom'); G.Boom.setPow(n); G.Boom.last = 0; const k = G.Boom.list.length; G.Build.tap({ x, y: y - 1, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y - 1, z) }); return G.Boom.list.length - k; };
    window.sum = (x, y, z, r) => { let s = 0, n = 0; for (let Y = y - r; Y <= y + r + 40; Y++) for (let Z = z - r; Z <= z + r; Z++) for (let X = x - r; X <= x + r; X++) { const id = w.get(X, Y, Z); if (id) { n++; s = (s + id * ((X * 73856093) ^ (Y * 19349663) ^ (Z * 83492791))) | 0; } } return n + ':' + s; };
    window.snapR = (x, y, z, r) => { const m = new Map(); for (let Y = y - r; Y <= y + r + 40; Y++) for (let Z = z - r; Z <= z + r; Z++) for (let X = x - r; X <= x + r; X++) { const id = w.get(X, Y, Z); if (id) m.set(X + ',' + Y + ',' + Z, id); } return m; };
    window.diff = (a, b) => { const o = []; for (const [k, v] of a) if (b.get(k) !== v) o.push(k + ' ' + v + '>' + b.get(k) + ' ' + JSON.stringify(w.pal[v])); for (const [k, v] of b) if (!a.has(k)) o.push(k + ' new ' + v + ' ' + JSON.stringify(w.pal[v])); return o.slice(0, 20); };
    window.wall = (x, z) => { const y = Math.floor(w.T.at(x, z)) + 4; while (!w.get(x, y, z) && z < 200) z++; return z; };
    const p = W.p; if (!p.fly) W.act('fly'); Object.assign(p, { x: 40, y: 120, z: -40, vy: 0 }); return 1; })()`);
  // 1. every power, at the wall of the neighbours' house and on the lawn by the fence
  const WZ = await ev('wall(78, 23)');
  for (const [x, z, n] of [[8, 8, 8], [78, WZ - 1, 8], [8, 8, 3], [78, WZ - 1, 1], [78, WZ - 1, 5]]) {
    const y = await ev(`gy(${x}, ${z})`), R = 2 + 2 * n, before = await ev(`sum(${x}, ${y}, ${z}, ${R + 45})`), h0 = await ev('G.Hist.at');
    await ev(`window.S0 = snapR(${x}, ${y}, ${z}, ${R + 45}); 1`);
    assert.equal(await ev(`put(${x}, ${y}, ${z}, ${n})`), 1, 'a charge is set');
    await ev('run(10.4)'); await until('!G.Crash.jobs.size && !G.Crash.bat', 'the gravity kernel answers'); await ev('run(3)'); await ev('G.Crash.settle(); 1');
    const c = await ev(`(() => { const c = G.Hist.list[G.Hist.at - 1]; return [G.Hist.at, c.e, c.rec.filter(r => !r[4]).length, c.rec.length] })()`);
    assert.equal(c[0], h0 + 1, 'one step of the history'); assert.equal(c[1], '🧨');
    assert(c[2] > 0, `power ${n}: blocks were blown out`);
    const kept = await ev(`(() => { const c = G.Hist.list[G.Hist.at - 1]; let out = 0, back = 0; for (const r of c.rec) { if (r[3] && !r[4]) out++; if (!r[3] && r[4]) back++; } return [out, back]; })()`); assert(kept[1] >= kept[0] * .9, `power ${n}: the blocks land around (${kept})`);
    const after = await ev(`sum(${x}, ${y}, ${z}, ${R + 45})`); assert.notEqual(after, before);
    await ev('G.Build.undoLast(); 1'); const lost = await ev(`diff(S0, snapR(${x}, ${y}, ${z}, ${R + 45}))`); if (lost.length) console.log(lost); assert.equal(await ev(`sum(${x}, ${y}, ${z}, ${R + 45})`), before, `power ${n} at ${x},${z}: one undo gives the world back`);
    console.log(`power ${n} at ${x},${z}: ${c[2]} blocks out, ${c[3]} changes, undone`);
  }
  assert.deepEqual(errs, [], 'no errors');
  // 2. an error inside a blast is caught: the game goes on
  await ev(`(() => { window.N0 = G.Crash.note; G.Crash.note = () => { throw new Error('test') }; return put(8, gy(8, 8), 8, 2) })()`);
  await ev('run(11)'); await ev(`(() => { G.Crash.note = N0; return 1 })()`);
  assert.equal(await ev('G.Boom.list.length'), 0); assert.equal(await ev('run(1)'), 1, 'the loop runs on');
  assert(errs.length === 1 && /test/.test(errs[0]), 'the error is only logged: ' + errs); errs.length = 0;
  // 3. a saved charge with its fuse almost out
  await ev(`(() => { G.Ent.kinds.boom.load([{ x: 8, y: gy(8, 8), z: 8, n: 4, t: .01 }, { x: 'bad' }]); return 1 })()`);
  { const t = await ev('G.Boom.list.map(d => d.t)'); assert(t.length === 1 && t[0] > 2.5, 'restored with 3 s on the fuse, the bad row dropped: ' + t); }
  await ev('run(3.5)'); await until('!G.Crash.jobs.size && !G.Crash.bat', 'the gravity kernel answers'); await ev('G.Build.undoLast(); 1');
  assert.deepEqual(errs, [], 'no errors');
  console.log('ok');
} finally { await browser.close(); }

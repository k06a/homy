// Water runs into holes next to it (src/game/77_flood.js) in the built game: node tools/flood.test.mjs
// 1. a charge on the beach by the sea: the crater fills with water up to the level of the sea, never above it;
// 2. one undo step takes the water away together with the crater, redo brings both back;
// 3. a pit dug with the pickaxe inland, away from water, stays dry.
import './chrome.mjs';   // Chrome as shipped in cloud containers
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['sea'], biome: 'meadow', town: 0, pets: 0 };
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
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${+(process.env.SEED || 3)}); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  const shore = await ev(`(() => {
    const W = G.Walk, w = W.w, p = W.p, water = id => id && w.pm[id] === G.MAT.water;
    window.run = s => { for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
    window.ytop = (x, z) => { for (let y = 300; y > 0; y--) { const id = w.get(x, y, z); if (id) return [y, id]; } return [0, 0]; };
    window.wet = (x0, z0, r) => { let n = 0, hi = -1; for (let z = z0 - r; z <= z0 + r; z++) for (let x = x0 - r; x <= x0 + r; x++) for (let y = 0; y < 300; y++) { const id = w.get(x, y, z); if (water(id)) { n++; if (y > hi) hi = y; } } return [n, hi]; };
    window.sum = (x0, z0, r) => { let s = 0; for (let z = z0 - r; z <= z0 + r; z++) for (let x = x0 - r; x <= x0 + r; x++) for (let y = 0; y < 300; y++) { const id = w.get(x, y, z); if (id) s = (s + id * ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791))) | 0; } return s; };
    // a land cell by the sea: its top is ground one or two cells above the water next to it
    const px = Math.floor(p.x), pz = Math.floor(p.z);
    for (let r = 4; r < 200; r += 2) for (let a = 0; a < 64; a++) {
      const x = px + Math.round(Math.cos(a / 64 * 6.283) * r), z = pz + Math.round(Math.sin(a / 64 * 6.283) * r), t = ytop(x, z); if (!t[1] || water(t[1])) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = ytop(x + dx * 3, z + dz * 3); if (water(u[1]) && t[0] - u[0] >= 0 && t[0] - u[0] <= 2) return [x, t[0], z, u[0], x + dx * 3, z + dz * 3]; }
    }
    return null; })()`);
  assert(shore, 'a beach by the sea');
  const [x, y, z, wl] = shore; console.log('beach', shore);
  const R = 9, w0 = await ev(`wet(${x}, ${z}, ${R + 6})`), s0 = await ev(`sum(${x}, ${z}, ${R + 6})`), h0 = await ev('G.Hist.at');
  await ev(`(() => { const W = G.Walk, w = W.w; W.setMode('boom'); G.Boom.setPow(3); G.Boom.last = 0; G.Build.tap({ x: ${x}, y: ${y}, z: ${z}, nx: 0, ny: 1, nz: 0, id: w.get(${x}, ${y}, ${z}) }); return G.Boom.list.length })()`);
  await ev('run(10.4)'); await until('!G.Crash.jobs.size && !G.Crash.bat', 'gravity'); await ev('run(4)');
  await until('(run(1), !G.Flood.n)', 'the water stops');
  const w1 = await ev(`wet(${x}, ${z}, ${R + 6})`), c = await ev('(() => { const c = G.Hist.list[G.Hist.at - 1]; return [G.Hist.at, c.e, c.wet ? c.wet.length : 0] })()');
  console.log('water cells before', w0, 'after', w1, 'command', c);
  assert.equal(c[0], h0 + 1, 'one step of the history'); assert(c[2] > 20, 'water ran into the crater: ' + c[2]);
  assert(w1[0] > w0[0] + 20, 'more water than before');
  // the sea never rises: no water above its level stands on the sea (what the blast threw may lie above it only as puddles on the ground)
  const up = await ev(`(() => { const w = G.Walk.w, water = id => id && w.pm[id] === G.MAT.water; let n = 0; for (let z = ${z} - ${R + 6}; z <= ${z} + ${R + 6}; z++) for (let x = ${x} - ${R + 6}; x <= ${x} + ${R + 6}; x++) for (let y = ${wl} + 1; y < 300; y++) { if (!water(w.get(x, y, z))) continue; let d = y; while (d > ${wl} && water(w.get(x, d - 1, z))) d--; if (d <= ${wl}) n++; } return n; })()`);
  assert.equal(up, 0, `never above the sea: ${up} cells of water stand on it above its level ${wl} (highest water ${w1[1]})`);
  await ev('G.Build.undoLast(); 1'); await ev('run(1)');
  assert.deepEqual(await ev(`wet(${x}, ${z}, ${R + 6})`), w0, 'undo takes the water away'); assert.equal(await ev(`sum(${x}, ${z}, ${R + 6})`), s0, 'undo gives the world back');
  await ev('G.Build.redo(); 1'); await ev('run(1)');
  assert.deepEqual(await ev(`wet(${x}, ${z}, ${R + 6})`), w1, 'redo brings the water back');
  await ev('G.Build.undoLast(); 1');
  // 3. a pit far from water stays dry
  const dry = await ev(`(() => { const W = G.Walk, w = W.w, p = W.p; for (let r = 10; r < 120; r += 3) for (let a = 0; a < 32; a++) { const X = Math.floor(p.x + Math.cos(a / 5.1) * r), Z = Math.floor(p.z + Math.sin(a / 5.1) * r), t = ytop(X, Z); if (!t[1] || w.pm[t[1]] === G.MAT.water) continue; if (wet(X, Z, 8)[0]) continue;
    W.setMode('del'); const cells = []; for (let y = t[0] - 5; y <= t[0]; y++) for (let k = -2; k <= 2; k++) for (let i = -2; i <= 2; i++) cells.push([X + i, y, Z + k, 0]); G.Build.setBlocks(cells); return [X, Z]; } return null })()`);
  assert(dry, 'an inland spot'); await ev('run(3)');
  assert.equal((await ev(`wet(${dry[0]}, ${dry[1]}, 8)`))[0], 0, 'an inland pit stays dry');
  // 4. a cell opens next to a water whose source is measured but whose way has not started yet (Anton, build 465: a repair crew put a
  // block back in that frame, Flood.open took the water as running and pushed into its queue before invade made it: P.B was null).
  // The cell joins the seeds and the water runs from it too
  const late = await ev(`(() => {
    const F = G.Flood, w = G.Walk.w; F.reset();
    const dx = Math.sign(${shore[4] - x}), dz = Math.sign(${shore[5] - z}), wl = ${shore[3]};
    w.set(${shore[4]} - dx, wl, ${shore[5]} - dz, 0);   // a hole in the beach next to the sea
    const P = F.ps[0]; if (!P) return 'no water woke';
    while (P.st < 2) F.lake(P, 1e15);   // the source is measured; the frame ends before invade
    const X = ${shore[4]} - 2 * dx, Z = ${shore[5]} - 2 * dz; w.set(X, wl, Z, 0); F.ps.length = 1;   // (the second hole as a crew writes it: its own water wakes later)
    let e = null; try { F.open(w, X, wl, Z, P.L, P.f, P.id, P.c, P.wx, P.wz); } catch (err) { e = String(err); }
    const seed = P.seeds.slice(-3).join(','); let k = 0; while (F.ps.length && k++ < 600) G.Walk.update(1 / 60);
    return [P.st, e, seed, [X, wl, Z].join(',')];
  })()`);
  console.log('a cell opened before the way started', late);
  assert.ok(Array.isArray(late), 'water woke at the hole: ' + late);
  assert.equal(late[1], null, 'opening a cell next to a water whose way has not started throws nothing');
  assert.equal(late[2], late[3], 'the cell joins the seeds of that water');
  assert.deepEqual(errs, [], 'no errors');
  console.log('flood: ok');
} finally { await browser.close(); }

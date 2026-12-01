// The police (src/game/79_law.js) in the built game: node tools/law.test.mjs
// 1. the player's own house and lot are theirs: the pickaxe all over the lot and full-power dynamite at its corners and fences call nobody;
// 2. a hole in the neighbours' house does; 3. the patrol cars set out from the police station and drive the roads (never appear next to the
// player); 4. an officer has to hold on to the player for two seconds before the arrest.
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
    const W = G.Walk, w = W.w, T = w.T, L = G.Law;
    window.run = (s, cond) => { for (let i = 0; i < s * 30; i++) { W.update(1 / 30); if (cond && cond()) break; } return L.st; };
    window.gy = (x, z) => { let y = Math.floor(T.at(x, z)) + 3; while (!w.get(x, y - 1, z)) y--; return y; };
    window.put = (x, z, n) => { const y = gy(x, z) - 1; W.setMode('boom'); G.Boom.setPow(n); G.Boom.last = 0; G.Build.tap({ x, y, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y, z) }); W.setMode('look'); return G.Boom.list.length; };
    window.dig = (x, z, h) => { const g = Math.floor(T.at(x, z)), c = []; for (let y = g + 1; y < g + (h || 5); y++) if (w.get(x, y, z)) c.push([x, y, z, 0]); if (!c.length) return 0; W.setMode('del'); G.Build.setBlocks(c); W.setMode('look'); return c.length; };
    window.called = () => L.st || (L.alarm ? 1 : 0);
    return 1; })()`);
  // 1. the own lot
  {
    const n = await ev('(() => { const T = G.Walk.w.T; let n = 0; for (let x = 0; x < T.lx; x += 5) for (let z = 0; z < T.lz; z += 5) n += dig(x, z) ? 1 : 0; return n })()');
    assert(n > 20, 'something was dug on the own lot: ' + n);
    assert.equal(await ev('run(10)'), 0, 'the pickaxe on the own lot calls nobody'); assert.equal(await ev('called()'), 0);
    const T = await ev('[G.Walk.w.T.lx, G.Walk.w.T.lz]');
    for (const [x, z] of [[T[0] >> 1, 30], [2, 6], [T[0] - 3, 6], [2, T[1] >> 1], [T[0] - 3, T[1] >> 1], [T[0] >> 1, 1], [2, T[1] - 3], [T[0] - 3, T[1] - 3]]) {
      await ev(`(() => { G.Law.reset(G.Walk.w); return put(${x}, ${z}, 8) })()`); const st = await ev('run(16)');
      assert.equal(st + await ev('called()'), 0, `full-power dynamite at ${x},${z} on the own lot calls nobody`);
      await ev('G.Build.undoLast(); 1');
    }
    console.log(`own lot: ${n} pickaxe holes and 8 blasts, no police`);
  }
  // 2. the neighbours' house
  {
    const b = await ev(`(() => { const w = G.Walk.w, T = w.T, L = G.Law, ok = (x, y, z) => { const id = w.get(x, y, z); return id && !L.nat.includes(w.pm[id]) && w.transp[id] !== 2 && L.born(x, y, z, id); };
      for (let x = -30; x > -170; x--) for (let z = 4; z < 60; z++) { const g = Math.floor(T.at(x, z)); let wall = true; for (let y = g + 1; y < g + 4 && wall; y++) if (!ok(x, y, z)) wall = false; if (wall) return [x, z]; } return null })()`);
    assert(b, 'a neighbours\' house');
    await ev(`(() => { G.Law.reset(G.Walk.w); return dig(${b[0]}, ${b[1]}) })()`);
    assert.equal(await ev('run(12, () => G.Law.st)'), 1, 'a hole in the neighbours\' house brings the police');
    console.log('neighbours\' house at ' + b + ': the police are called');
  }
  // 3. the cars come from the station along the roads
  {
    const r = await ev(`(() => { const L = G.Law, p = G.Walk.p, S = L.sta; let first = null, far = 0;
      for (let i = 0; i < 90 * 30 && !(L.cars[0] && L.cars[0].lg && L.cars[0].lg.done); i++) { G.Walk.update(1 / 30); const c = L.cars[0]; if (c && !c.hid && !first) first = [c.x, c.z]; }
      const c = L.cars[0]; return { S: S && [S.x, S.z], first, d0: first && Math.hypot(first[0] - p.x, first[1] - p.z), dS: first && S && Math.hypot(first[0] - S.x, first[1] - S.z), road: c && c.lg && c.lg.l && c.lg.l.pts.length, done: c && c.lg && c.lg.done } })()`);
    assert(r.S && r.first, 'a station and a car: ' + JSON.stringify(r));
    assert(r.dS < 60, 'the car sets out from the station: ' + JSON.stringify(r)); assert(r.d0 > 300, 'not next to the player');
    assert(r.road > 4, 'its way follows the roads'); assert(r.done, 'it arrives');
    console.log(`the car set out ${Math.round(r.d0)} cells away at the station and came along ${r.road} points of road`);
  }
  // 4. two seconds to arrest
  {
    const r = await ev(`(() => { const L = G.Law, p = G.Walk.p; run(30, () => L.cops.length); const o = L.cops[0]; if (!o) return null;
      const hold = () => { o.x = p.x + 1; o.z = p.z; o.y = p.y; o.cl = null; }; const a = []; for (let i = 0; i < 45; i++) { hold(); G.Walk.update(1 / 30); } a.push(L.st);
      for (let i = 0; i < 25 && L.st === 1; i++) { hold(); G.Walk.update(1 / 30); } a.push(L.st); return a })()`);
    assert(r, 'officers out'); assert.equal(r[0], 1, 'not yet after 1.5 s'); assert.equal(r[1], 2, 'arrested after 2 s');
    console.log('arrest after two seconds');
  }
  assert.deepEqual(errs, [], 'no errors');
  console.log('ok');
} finally { await browser.close(); }

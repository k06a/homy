// The police and the town underground (src/game/35_under.js, 79_law.js) in the built game: node tools/ugcop.test.mjs
// 1. the green button over a manhole takes the player down the shaft and back up;
// 2. officers who saw the player go down follow them down the same shaft, along the tunnels, and the arrest brings the player up into the street;
// 3. when nobody saw it, the officers only look round the street where the player was lost, nobody comes down, no new cars are sent,
//    and every minute in hiding one of the hunt gives up until the search is called off.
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
  // the nearest town, its underground and the collector manhole nearest to its middle
  const town = await ev(`(() => {
    const W = G.Walk, w = W.w, L = G.Law, U0 = G.Under; let s = null;
    for (let gz = -6; gz <= 6; gz++) for (let gx = -6; gx <= 6; gx++) { const q = G.Settle.cell(w.T, gx, gz).s; if (q && q.kind >= 1 && (!s || Math.hypot(q.x, q.z) < Math.hypot(s.x, s.z))) s = q; }
    if (!s) return null; const U = G.Under.lay(G.Settle.plan(w, s)); if (!U || !U.M.length) return null;
    const by = m => Math.hypot(m.x - s.x, m.z - s.z), M = U.M.filter(m => m.how === 'col').sort((a, b) => by(a) - by(b))[0] || U.M.slice().sort((a, b) => by(a) - by(b))[0];
    window.U = U; window.M = M;
    window.run = (s, cond) => { for (let i = 0; i < s * 30; i++) { W.update(1 / 30); if (cond && cond()) return true; } return false; };
    window.load = () => { const p = W.p, t = performance.now(); w.fogR = Math.min(w.fogR || 200, 200); do w.update(p.x, p.y, p.z, 200, w.fx, w.fz); while (!w._idle && performance.now() - t < 8000); return w._idle; };
    window.mhTop = () => { const p = W.p; if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } L.reset(w); U0.reset(); p.fly = false; p.x = M.x; p.z = M.z; p.y = U.gy + .5; p.vy = 0; p.yaw = 0; p.pitch = -.3; return 1; };
    // a patrol car at (dx, dz) from the manhole, its two officers out on the street
    window.crew = (dx, dz) => { const c = L.make('car_police', M.x + dx, M.z + dz, 0); c.y = G.Ground.road(c.x, c.z); G.Town.place(c, 0); G.Town.cars.push(c); L.cars.push(c); L.out(c); const n = L.cops.length; run(.7); return n; };   // (they step out by their doors first)
    window.downs = () => L.cops.filter(o => U0.under(o)).length;
    return { name: s.name, gw: w.opt && w.opt.gw, M: [M.x, M.z, M.how], gy: U.gy, F: U.F, n: [U.E.length, U.M.length, U.C.length, U.B.length, U.Q.length] };
  })()`);
  assert(town, 'a town with an underground near the home');
  console.log(`${town.name} (gw ${town.gw}): tunnels/manholes/chambers/basements/passages ${town.n.join('/')}, manhole ${town.M.join(' ')}, street ${town.gy}, floor ${town.F}`);
  // 1. down the shaft and up again with the green button
  {
    await ev('mhTop(); 1'); for (let i = 0; i < 6 && !(await ev('load()')); i++) await sleep(1500);
    assert(await ev('run(3, () => G.Under.lab === "down")'), 'standing on the manhole shows "Down the manhole"');
    assert.equal(await ev('(G.Walk.focus() || {}).a'), 'hatch', 'the green button goes down the manhole');
    await ev('G.Walk.act("hatch"); 1');
    assert(await ev('run(4, () => !G.Under.cl && G.Under.inn)'), 'down the shaft');
    const y = await ev('G.Walk.p.y'); assert(Math.abs(y - town.F) < 1.5, 'on the tunnel floor: ' + y);
    assert(await ev('run(2, () => G.Under.lab === "up")'), 'at the foot of the shaft: "Climb out"');
    assert(!(await ev('run(2, () => Math.abs(G.Walk.p.y - ' + town.F + ') > 1.5)')), 'the player stands on the tunnel floor (does not fall through)');
    await ev('G.Walk.act("hatch"); 1');
    assert(await ev('run(4, () => !G.Under.cl && !G.Under.inn)'), 'up the shaft');
    const y2 = await ev('G.Walk.p.y'); assert(Math.abs(y2 - town.gy) < 1.6, 'back in the street: ' + y2);
    console.log(`1. down the shaft to ${y.toFixed(1)} and back up to ${y2.toFixed(1)}`);
  }
  // 2. seen: they follow down the shaft and along the tunnels, the arrest brings the player up
  {
    await ev('mhTop(); G.Law.wanted(); G.Law.next = 1e9; 1');
    assert.equal(await ev('crew(6, 0)'), 2, 'two officers out next to the manhole');
    await ev('G.Under.toggle(); 1');
    assert.equal(await ev('G.Under.known'), 1, 'the officers next to the manhole saw the player go down');
    await ev('run(2.2); 1');
    assert(await ev('run(20, () => downs() > 0)'), 'an officer came down after the player');
    assert(await ev('run(30, () => G.Law.st >= 2)'), 'the officers caught the player under the ground');
    await ev('run(2.5)');
    const y = await ev('G.Walk.p.y'), inn = await ev('G.Under.inn');
    assert(!inn && Math.abs(y - town.gy) < 2, 'the arrest brings the player up into the street: ' + y);
    console.log(`2. seen: an officer followed down the shaft, the arrest brought the player up (y ${y.toFixed(1)}, state ${await ev('G.Law.st')})`);
  }
  // 3. unseen: nobody comes down, no new cars, one of the hunt gives up every minute
  {
    await ev('mhTop(); G.Law.wanted(); G.Law.next = 1e9; 1');
    await ev('crew(95, 0); G.Law.cops.forEach(o => { o.x = M.x + 95; o.z = M.z + 4 }); 1');
    await ev('G.Under.toggle(); run(2.2); 1');
    assert.equal(await ev('G.Under.known'), 0, 'officers far away did not see the player go down');
    assert.equal(await ev('G.Under.inn'), 1);
    const h0 = await ev('G.Law.next = 8; G.Law.hunters()'), c0 = await ev('G.Law.cars.length');
    assert(!(await ev('run(40, () => downs() > 0)')), 'nobody comes down after a player nobody saw');
    const c1 = await ev('G.Law.cars.length'); assert.equal(c1, c0, 'no new cars are sent while the player hides');
    const near = await ev('Math.min(...G.Law.cops.map(o => Math.hypot(o.x - M.x, o.z - M.z)))');
    assert(near < 40, 'the officers search the street where the player was lost: ' + near.toFixed(0));
    await ev('run(25)'); const h1 = await ev('G.Law.hunters()');
    assert.equal(h1, h0 - 1, `one gave up after the first minute (${h0} → ${h1})`);
    assert(await ev('run(65, () => G.Law.st === 0)'), 'the search is called off when the last one gives up');
    assert(!(await ev('run(10, () => downs() > 0)')), 'nobody came down');
    console.log(`3. unseen: they searched the street (nearest ${near.toFixed(0)} cells from the manhole), no new cars, hunters ${h0} → ${h1} after a minute → search called off`);
  }
  const bad = errs.filter(e => !/favicon|net::ERR|WebGL|GPU stall/i.test(e));
  assert.deepEqual(bad, [], 'no errors');
  console.log('ok');
} finally { await browser.close(); }

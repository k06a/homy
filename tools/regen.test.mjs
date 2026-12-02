// A saved world below the generator version floor (src/game/75_seed.js GFLOOR, 75_save.js Save.stale / Save.ask): node tools/regen.test.mjs
// Old generator rules are deleted (docs/ARCHITECTURE.md "Generator version floor"), so an old world never runs them: opening it shows ONE
// card. "Not now" leaves it untouched; "Rebuild the surroundings" makes them by the current rules, keeps the lot (the house and what was
// built on it), lifts the numbers of the world (its options and its seed) and the next opening asks nothing. A seed typed on the start
// screen with old numbers is lifted too.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 1000, height: 700 });
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  const { GENV, GFLOOR } = await ev('({ GENV: G.GENV, GFLOOR: G.GFLOOR })'), OLD = GFLOOR.gw - 1;
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); G.I18N.set('en'); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && G.Walk.w.inf', 'the world'); await sleep(3000);
  // a block on the lot (it must stay) and the world saved
  const at = await ev(`(() => { const W = G.Walk, w = W.w, p = W.p, x = Math.round(p.x) + 4, y = Math.round(p.y) + 2, z = Math.round(p.z) + 4; w.set(x, y, z, w.bid(1, '#12ab34')); return [x, y, z]; })()`);
  const id = await ev('G.Save.now(); G.Save.id'); await sleep(800);
  assert.equal(await ev('G.Walk.w.opt.gw'), GENV.gw, 'a new world is made by the current numbers');
  // a save of a new world is current and opens without a question: a saved world is judged by the layer it still generates (gw, Seed.SAVED);
  // its house and lot are stored as built, so their numbers are not in its options at all (every reload asked to rebuild: found by copy.test and leash.test)
  assert.equal(await ev(`G.DB.get(${JSON.stringify(id)}).then(d => [G.Save.stale(d), 'gh' in d.opt, 'gl' in d.opt].join())`), 'false,false,false', 'a save of a new world is not stale');
  await ev(`G.Walk.exit(); 1`); await until(`G.Game.state !== 'walk'`, 'back at the start'); await sleep(1500);
  await ev(`window._v = undefined; G.Save.resume(${JSON.stringify(id)}).then(v => window._v = v); 1`);
  await until(`window._v !== undefined || !!document.querySelector('#regen')`, 'the new world opened again');
  assert.equal(await ev(`!!document.querySelector('#regen')`), false, 'a new world asks nothing when opened again');
  await until(`window._v === true && G.Game.state === 'walk' && G.Walk.w && G.Walk.w.inf`, 'in the new world again'); assert.equal(await ev('G.Walk.w.old ? 1 : 0'), 0);
  // the save turned into one made by an old generator: its options and its seed say gw OLD
  await ev(`G.Walk.exit(); 1`); await until(`G.Game.state !== 'walk'`, 'back at the start'); await sleep(1500);
  await ev(`(async () => { const d = await G.DB.get(${JSON.stringify(id)}); d.opt.gw = ${OLD}; d.code = G.Seed.patch(d.code, { gw: ${OLD} }); await G.DB.put(${JSON.stringify(id)}, d); return 1 })()`);
  assert.equal(await ev(`G.DB.get(${JSON.stringify(id)}).then(d => G.Save.stale(d))`), true, 'a save below the floor is stale');

  // ----- "Not now": nothing opens and nothing changes -----
  await ev(`window._r = G.Save.resume(${JSON.stringify(id)}).then(v => window._v = v); 1`);
  await until(`!!document.querySelector('#regen')`, 'the card');
  assert.match(await ev(`G.loc(document.querySelector('#regen').innerText)`), /old version[\s\S]*house, the lot and everything on it stay/u, 'the card says what happens');
  await ev(`document.querySelector('#regen [data-act=no]').click(); 1`); await until(`window._v !== undefined`, 'the answer');
  assert.equal(await ev('window._v'), false); assert.notEqual(await ev('G.Game.state'), 'walk', 'not now: the world is not opened');
  assert.equal(await ev(`!!document.querySelector('#regen')`), false, 'the card is gone');
  assert.equal(await ev(`G.DB.get(${JSON.stringify(id)}).then(d => d.opt.gw)`), OLD, 'not now: the save is untouched');

  // ----- "Rebuild the surroundings": the current rules, the lot kept, the numbers lifted -----
  await ev(`window._v = undefined; G.Save.resume(${JSON.stringify(id)}).then(v => window._v = v); 1`);
  await until(`!!document.querySelector('#regen [data-act=yes]')`, 'the card again');
  await ev(`document.querySelector('#regen [data-act=yes]').click(); 1`);
  await until(`window._v === true && G.Game.state === 'walk' && G.Walk.w && G.Walk.w.inf`, 'the rebuilt world'); await sleep(2000);
  const w = await ev(`(() => { const w = G.Walk.w, r = G.Seed.dec(w.code); return { old: !!w.old, gw: w.opt.gw, T: w.T.gw, code: r.ok && r.P.gw } })()`);
  assert.deepEqual(w, { old: true, gw: GENV.gw, T: GENV.gw, code: GENV.gw }, 'the world, its land and its seed carry the current numbers');
  assert.equal(await ev(`(() => { const w = G.Walk.w, b = w.get(${at.join(',')}); return b ? w.pal[b].join() : '' })()`), '1,#12ab34', 'the lot is kept');
  await ev('G.Save.now(); 1'); await sleep(800);
  assert.equal(await ev(`G.DB.get(${JSON.stringify(id)}).then(d => G.Save.stale(d) ? 'stale' : 'gh' in d.opt || 'gl' in d.opt ? 'house numbers in a world' : d.opt.gw)`), GENV.gw, 'the save is current now');
  await ev(`G.Walk.exit(); 1`); await until(`G.Game.state !== 'walk'`, 'back at the start'); await sleep(1500);
  // the next opening asks nothing
  await ev(`window._v = undefined; G.Save.resume(${JSON.stringify(id)}).then(v => window._v = v); 1`);
  await until(`window._v === true && G.Game.state === 'walk'`, 'opened without a question');
  assert.equal(await ev('G.Walk.w.old ? 1 : 0'), 0, 'a current world is not rebuilt again');
  await ev(`G.Walk.exit(); 1`); await until(`G.Game.state !== 'walk'`, 'back at the start'); await sleep(1500);

  // ----- a seed with old numbers typed on the start screen -----
  const old = await ev(`G.Seed.enc(Object.assign({}, G.P, { gw: ${OLD}, gh: 1, gl: 0 }), 4242)`);
  await ev(`G.UIStart.typed(${JSON.stringify(old)}); 1`);
  assert.deepEqual(await ev('[G.P.gw, G.P.gh, G.P.gl]'), [GENV.gw, GENV.gh, GENV.gl], 'a typed seed is lifted to the current numbers');
  assert.equal(await ev(`G.Seed.dec(G.UIStart.code()).P.gw`), GENV.gw, 'the seed shown is the lifted one');

  assert.deepEqual(errs, [], 'no page errors');
  console.log('regen: ok, floor gw', GFLOOR.gw, 'current gw', GENV.gw);
} finally { await browser.close(); }

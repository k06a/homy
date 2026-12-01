// Local copies of visited worlds and clones (src/game/75_save.js: Save.visit, Save.mirror, Save.own, Save.clone): node tools/copy.test.mjs
// A guest's arrival is played by the very calls Net.welcome makes (Save.visit, then the autosave writes Save.mirror); the whole way through
// the network is checked by tools/net.test.mjs (the copy and its name right after the guest enters).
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
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); G.I18N.set('en'); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && G.Walk.w.inf', 'the world'); await sleep(3000);
  const put = c => ev(`(() => { const W = G.Walk, w = W.w, p = W.p, x = Math.round(p.x) + 4, y = Math.round(p.y) + ${c}, z = Math.round(p.z) + 4; w.set(x, y, z, w.bid(1, '#12ab3${c}')); return [x, y, z]; })()`);
  const cell = ([x, y, z]) => ev(`(() => { const w = G.Walk.w, id = w.get(${x}, ${y}, ${z}); return id ? w.pal[id].join() : ''; })()`);
  const walkIn = async id => { await ev(`G.Save.resume(${JSON.stringify(id)}); 1`); await until(`G.Game.state === 'walk' && G.Walk.w && G.Walk.w.inf && G.Save.id === ${JSON.stringify(id)}`, 'in the world ' + id); await sleep(1500); };
  const entry = id => ev(`G.Save.list().find(e => e.id === ${JSON.stringify(id)}) || null`);
  const own = await ev('G.Save.now(); G.Save.id');

  // ----- a visit: the copy appears among my worlds, named after the world and its owner -----
  const a = await put(1);
  await ev(`(() => { const S = G.Save; S.id = null; window._fresh = S.visit('u1|ABCDEF', S.name, 'Mila'); S.cpT = 0; S.tick(); return 1 })()`);
  assert.equal(await ev('window._fresh'), true, 'the first visit makes a new copy');
  const cp = await ev('G.Save.cp'); await until(`G.Save.list().some(e => e.id === ${JSON.stringify(cp)} && e.cp)`, 'the copy in the list');
  let e = await entry(cp); assert.equal(e.cp, 'u1|ABCDEF');
  assert.match(await ev(`G.loc(${JSON.stringify(e.name)})`), /^📋 Copy: 🏡 Home 1 \(Mila\)$/u, 'the name says it is a copy and whose');
  // the same visit goes on: the same copy is refreshed with what happens there
  const b = await put(2); await ev('G.Save.cpT = 0; G.Save.tick(); 1'); await sleep(1000);
  assert.equal(await ev('G.Save.list().filter(e => e.cp).length'), 1, 'one copy per world');
  // a renamed copy keeps its name; leaving writes it once more
  await ev(`(() => { const l = G.Save.list(); l.find(e => e.id === ${JSON.stringify(cp)}).name = 'Mila place'; localStorage.setItem('hsh.worlds', JSON.stringify(l)); return 1 })()`);
  const c = await put(3); await ev('G.Walk.exit(); 1'); await until(`G.Game.state !== 'walk' && !G.Save.cp`, 'back at the start'); await sleep(1500);
  e = await entry(cp); assert.equal(e.name, 'Mila place', 'a renamed copy keeps its name');
  // a second visit to the same world refreshes the same copy
  assert.equal(await ev(`G.Save.visit('u1|ABCDEF', 'x', 'Mila')`), false); assert.equal(await ev('G.Save.cp'), cp); await ev('G.Save.cp = null; 1');
  // another world of another owner: another copy
  assert.equal(await ev(`G.Save.visit('u2|GHIJKL', 'x', 'Ann')`), true); assert.notEqual(await ev('G.Save.cp'), cp); await ev('G.Save.cp = null; 1');

  // ----- the copy is walkable alone and holds everything up to the moment of leaving -----
  await walkIn(cp);
  for (const [p, k] of [[a, 1], [b, 2], [c, 3]]) assert.equal(await cell(p), '1,#12ab3' + k, 'the copy holds edit ' + k);
  assert.equal((await entry(cp)).cp, 'u1|ABCDEF', 'walking in changes nothing yet');
  // a change made in the copy makes it the player's own: the next visit keeps a new copy beside it
  await put(4); await ev('G.Save.touch(); G.Save.now(); 1'); await sleep(800);
  assert.equal((await entry(cp)).cp, undefined, 'changed by the player: their own world now');
  await ev('G.Walk.exit(); 1'); await until(`G.Game.state !== 'walk'`, 'back at the start');
  assert.equal(await ev(`G.Save.visit('u1|ABCDEF', 'x', 'Mila')`), true, 'the next visit makes a new copy'); await ev('G.Save.cp = null; 1');

  // ----- 🧬: a clone of a saved world is a world of its own, chosen at once -----
  const n0 = await ev('G.Save.list().length');
  await ev(`G.UIStart.pick(${JSON.stringify(cp)}); 1`); await until(`!!document.querySelector('.wrow.on [data-act=clone]')`, 'the clone button in the chosen row');
  await ev(`document.querySelector('.wrow.on [data-act=clone]').click(); 1`); await until(`G.Save.list().length === ${n0 + 1}`, 'one more world');
  const cl = await ev('G.Save.list()[0].id'); assert.notEqual(cl, cp); await until(`G.UIStart.sel === ${JSON.stringify(cl)}`, 'the clone is chosen');
  assert.equal(await ev(`G.loc(G.Save.list()[0].name)`), 'Mila place (copy)'); assert.equal((await entry(cl)).cp, undefined, 'a clone is nobody\'s copy');
  await walkIn(cl); for (const [p, k] of [[a, 1], [c, 3]]) assert.equal(await cell(p), '1,#12ab3' + k, 'the clone holds edit ' + k); await ev('G.Walk.exit(); 1'); await until(`G.Game.state !== 'walk'`, 'back');
  // the original and the clone are separate: deleting one leaves the other
  await ev(`G.Save.remove(${JSON.stringify(cp)})`); await walkIn(cl); assert.equal(await cell(a), '1,#12ab31');
  assert.deepEqual(errs, [], 'no page errors');
  console.log('copy ok');
} finally { await browser.close(); }

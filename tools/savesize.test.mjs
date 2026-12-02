// The size of a saved world (src/game/75_save.js: bytesOf, DB.w, Save.size, Save.fmt, Save.weigh): node tools/savesize.test.mjs
// The player sees how much every saved world weighs: in the list of worlds on the start screen and on the World tab of ☰ for the
// world they are in. The number is measured where the records are written (DB.put), so every way a world gets into the storage
// (autosave, a guest's copy, a clone, an imported file) has it, and a world saved by an older build is weighed once when the list shows.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ----- the measure and its text, without a browser -----
{
  const tr = (ru, en, ...a) => en.replace(/\{(\d)\}/g, (m, i) => a[i]);
  const util = fs.readFileSync(path.join(ROOT, 'src/game/00_util.js'), 'utf8'), fb = /^function fmtBytes\(n\) \{.*\}$/m.exec(util);
  assert.ok(fb, 'one formatter of bytes for the whole game (00_util.js)');
  assert.match(fs.readFileSync(path.join(ROOT, 'src/game/81_net.js'), 'utf8'), /bytes\(n\) \{ return fmtBytes\(n\); \}/, 'the traffic of playing together reads in the same units');
  const { bytesOf, Save } = new Function('tr', fb[0] + ';' + fs.readFileSync(path.join(ROOT, 'src/game/75_save.js'), 'utf8') + '; return { bytesOf, Save };')(tr);
  assert.equal(bytesOf(null), 0); assert.equal(bytesOf(undefined), 0);
  assert.equal(bytesOf(1.5), 8); assert.equal(bytesOf(true), 1);
  assert.equal(bytesOf('abc'), 3); assert.equal(bytesOf('дом'), 6, 'text weighs as UTF-8'); assert.equal(bytesOf('🏡'), 4);
  assert.equal(bytesOf(new Uint16Array(100)), 200); assert.equal(bytesOf(new Float64Array(3)), 24); assert.equal(bytesOf(new ArrayBuffer(7)), 7);
  assert.equal(bytesOf(new Uint16Array(new ArrayBuffer(64), 8, 4)), 8, 'a view weighs what it shows');
  assert.equal(bytesOf([1, 'ab', [new Uint8Array(5)]]), 15);
  assert.equal(bytesOf({ ab: 1, c: 'x' }), 2 + 8 + 1 + 1, 'names of fields count too');
  assert.equal(bytesOf(new Set([1, 2])), 16); assert.equal(bytesOf(new Map([['a', 1]])), 9);
  const big = { chunks: Array.from({ length: 300 }, (_, i) => [i, i, 0, new Uint16Array(4096)]) };
  assert.equal(bytesOf(big), 6 + 300 * (24 + 8192));
  assert.equal(Save.fmt(0), ''); assert.equal(Save.fmt(undefined), '');
  assert.equal(Save.fmt(512), '512 B'); assert.equal(Save.fmt(1536), '2 KB'); assert.equal(Save.fmt(20000), '20 KB');
  assert.equal(Save.fmt(2.34e6), '2.3 MB'); assert.equal(Save.fmt(123.4e6), '123 MB'); assert.equal(Save.fmt(5e9), '5.00 GB');
}

// ----- in the game -----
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
  const J = JSON.stringify;
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); G.I18N.set('en'); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && G.Walk.w.inf', 'the world'); await sleep(3000);
  const entry = id => ev(`G.Save.list().find(e => e.id === ${J(id)}) || null`);
  // what the storage really holds for a world, measured from the records themselves
  const real = id => ev(`(async () => { const d = await G.DB.get(${J(id)}), e = await G.DB.get(${J(id + '.e')}).catch(() => null); return [G.dbg.bytesOf(d), e ? G.dbg.bytesOf(e) : 0]; })()`);
  const id = await ev('G.Save.now(); G.Save.ent(); G.Save.id');
  await until(`(() => { const e = G.Save.list().find(e => e.id === ${J(id)}); return e && e.sz > 0 && G.DB.w[${J(id + '.e')}] > 0; })()`, 'the size of the first save');

  // ----- a save knows its size: the world and those who live in it -----
  await ev('G.Save.now(); 1'); await until(`G.Save.list()[0].se > 0`, 'the living world counted'); await until('!G.Save.entBusy', 'the write of the living world');
  let e = await entry(id), [sz, se] = await real(id);
  assert.equal(e.sz, sz, 'the list holds the weight of the world record');
  assert.ok(sz > 1000, 'a world is more than a kilobyte: ' + sz);
  assert.equal(await ev(`G.Save.size(${J(id)})`), sz + se, 'the size is the world and its living record together');

  // ----- ☰ → 🌍: the world the player is in shows its size beside the export -----
  await ev(`G.Walk.mtab = 'w'; G.Walk.menu(1); 1`);
  const row = await ev(`(() => { const b = document.querySelector('#menu [data-act=m-exp]'), r = b && b.closest('.mrow'), s = r && r.querySelector('.msz'); return s ? G.loc(s.textContent) : null; })()`);
  assert.equal(row, await ev(`G.loc(G.Save.fmt(G.Save.size(${J(id)})))`), 'the World tab shows the size of this world');
  assert.match(row, /^\d+(\.\d)? (B|KB|MB)$/, 'a number and a unit: ' + row);
  for (const t of ['c', 'd', 's']) { await ev(`G.Walk.mtab = ${J(t)}; G.Walk.menu(1); 1`); assert.equal(await ev(`!!document.querySelector('#menu .msz')`), false, 'the size lives on the World tab alone (' + t + ')'); }
  await ev(`G.Walk.menu(0); 1`);

  // ----- the size follows what is built: thousands of new blocks make the save heavier -----
  await ev(`(() => { const W = G.Walk, w = W.w, p = W.p, x0 = Math.round(p.x) + 6, y0 = Math.round(p.y) + 3, z0 = Math.round(p.z) + 6; for (let i = 0; i < 4000; i++) w.set(x0 + i % 20, y0 + (i / 400 | 0), z0 + (i / 20 | 0) % 20, w.bid(1, '#' + (0x100000 + i * 37 % 0xeffff).toString(16))); G.Save.touch(); G.Save.now(); return 1; })()`);
  await until(`G.Save.list()[0].sz > ${sz}`, 'a heavier save after building');
  const grown = (await entry(id)).sz; assert.equal(grown, (await real(id))[0]);

  // ----- the list of worlds: every row says how much it weighs -----
  await ev('G.Walk.exit(); 1'); await until(`G.Game.state !== 'walk'`, 'back at the start'); await sleep(1000);
  const rows = () => ev(`[...document.querySelectorAll('.wlist .wrow')].map(r => [r.dataset.id, (r.querySelector('.wsz') || {}).textContent || '']).map(r => [r[0], G.loc(r[1])])`);
  // the save written on the way out lands after the list is first drawn: the row follows it by itself
  await until(`!G.Save.entBusy && (() => { const s = document.querySelector('.wlist .wrow .wsz'); return s && G.loc(s.textContent) === G.loc(G.Save.fmt(G.Save.size(${J(id)}))); })()`, 'the row redrawn after the last save');
  let rs = await rows(); assert.equal(rs.length, 1);
  assert.equal(rs[0][1], await ev(`G.loc(G.Save.fmt(G.Save.size(${J(id)})))`), 'the row shows the size of its world');
  assert.match(rs[0][1], /^\d+(\.\d)? (KB|MB)$/);
  e = await entry(id); assert.ok(e.sz >= grown, 'leaving wrote the world once more');

  // ----- 🧬 a clone weighs what its original does -----
  const cl = await ev(`G.Save.clone(${J(id)})`); assert.ok(cl);
  const c = await entry(cl), o = await entry(id); assert.equal(c.sz, o.sz, 'the clone holds the same world'); assert.equal(c.se, o.se);
  assert.deepEqual(await real(cl), [c.sz, c.se]);

  // ----- a world saved by a build that kept no sizes is weighed when the list shows, and stays where it was in the list -----
  await ev(`(() => { const l = G.Save.list(); for (const e of l) { delete e.sz; delete e.se; } localStorage.setItem('hsh.worlds', JSON.stringify(l)); for (const k in G.DB.w) delete G.DB.w[k]; G.UIStart.refresh(); return 1; })()`);
  const before = await ev('G.Save.list().map(e => [e.id, e.t])');
  await until(`G.Save.list().every(e => e.sz > 0)`, 'old worlds weighed');
  assert.deepEqual(await ev('G.Save.list().map(e => [e.id, e.t])'), before, 'weighing neither reorders the list nor touches the dates');
  assert.equal((await entry(id)).sz, o.sz); assert.equal((await entry(id)).se, o.se);
  await until(`[...document.querySelectorAll('.wlist .wrow .wsz')].length === 2 && [...document.querySelectorAll('.wlist .wrow .wsz')].every(s => /\\d/.test(s.textContent))`, 'the rows show the sizes once weighed');

  // ----- 📥 an imported file has its size at once; a deleted world leaves no weight behind -----
  const imp = await ev(`(async () => { const d = await G.DB.get(${J(id)}); const f = new File([G.Save.enc({ hsh: 2, build: 1, name: 'In', pl: null, data: d })], 'w.homy'); return G.Save.import(f); })()`);
  assert.ok(imp); const ie = await entry(imp); assert.equal(ie.sz, (await real(imp))[0], 'an imported world is weighed as it is written'); assert.ok(Math.abs(ie.sz - o.sz) < 64, 'and weighs what the world it came from does');
  await ev(`G.Save.remove(${J(imp)})`); assert.equal(await ev(`G.DB.w[${J(imp)}]`), undefined, 'no weight of a deleted world');
  assert.equal(await ev(`G.Save.size(${J(imp)})`), 0);

  // ----- a narrow phone: the date and the size fit their row -----
  await page.setViewport({ width: 320, height: 568 }); await ev('G.UIStart.refresh(); 1'); await sleep(300);
  assert.equal(await ev(`(() => { const l = document.querySelector('#start .list'); return l.scrollWidth <= l.clientWidth + 1; })()`), true, 'no sideways overflow at 320 px');

  assert.deepEqual(errs, [], 'no page errors');
  console.log('savesize ok');
} finally { await browser.close(); }

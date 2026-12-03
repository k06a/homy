// The book of finds in the game (src/game/79_finds.js): node tools/findspage.test.mjs
// The law and the records are checked without a page in tools/finds.test.mjs. Here, in the real game:
//   · standing in the world the player finds what is in their view, by sight alone, and only what the world really shows there;
//   · ☰ has the 📖 tile; the panel lists every section with found / known, a section lists its shelves, a kind not found yet is a
//     black silhouette named ???, a found one shows its picture and name;
//   · a tap on a found kind tells the day, the hour and how far from home it was first seen, and 🗺️ opens the big map on that place
//     with its sign standing there until the map is closed;
//   · Esc and leaving the game close the panel; the records survive the store.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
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
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); G.I18N.set('en'); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && G.Walk.w.inf', 'the world');
  await until('!!G.Finds.E', 'the first frames');

  // ----- found by sight: the frames name the bodies, the clock of the book is run by hand (a software renderer draws a frame a second) -----
  const run = `(() => { const F = G.Finds, p = G.Walk.p; for (let i = 0; i < 400; i++) F.tick(.05, p); return F.n; })()`;
  const n0 = await ev(run);
  assert.ok(n0 > 0, 'standing in the garden the player has found something: ' + n0);
  const fair = await ev(`(() => { const F = G.Finds, w = G.Walk.w, E = F.E, o = [0, 0, 0, 0], here = new Set(w.insts.filter(Boolean).map(i => i.id)), bad = [];
    for (const [k, r] of F.got) { const q = F.by.get(k); if (!q.it) continue; if (!here.has(k)) bad.push(k + ' is not in the world'); const d = Math.hypot(r.x - E[0], r.y - E[1], r.z - E[2]), m = q.it._model, R = Math.max(m.cw, m.ch, m.cd) / 2; if (d > R + 1 && 2 * R < G.FINDS.ANG * (d - 1)) bad.push(k + ' is too small from ' + d.toFixed(0)); }
    return bad; })()`);
  assert.deepEqual(fair, [], 'every find is a thing of the world, big enough from where the player stands');
  assert.equal(await ev(`G.Finds.see('fox', G.Walk.p.x + 30, G.Walk.p.y, G.Walk.p.z + 40)`), true, 'the signal');

  // ----- the tile of ☰ and the panel -----
  await ev(`G.Walk.menu(1); 1`);
  assert.ok(await ev(`!!document.querySelector('#menu .mtiles [data-act=fd-open]')`), '☰ has the 📖 tile');
  await ev(`document.querySelector('#menu [data-act=fd-open]').click(); 1`);
  let st = await ev(`(() => { const e = document.querySelector('#finds'), F = G.Finds; return { open: F.isOpen(), menu: !document.querySelector('#menu').classList.contains('hidden'), hd: e.querySelector('.hd b').textContent, secs: [...e.querySelectorAll('.fs')].map(b => [b.dataset.k, b.querySelector('small').textContent]), want: F.secs.map(s => [s.k, s.got + '/' + s.all]), n: F.n, all: F.kinds.length, fit: e.getBoundingClientRect().right <= innerWidth && e.getBoundingClientRect().left >= 0 }; })()`);
  assert.ok(st.open && !st.menu, 'the tile opens the panel and closes the menu');
  assert.ok(st.hd.includes(st.n + '/' + st.all), 'the head counts found / known: ' + st.hd);
  assert.deepEqual(st.secs, st.want, 'every section with its count');
  assert.ok(st.fit, 'the panel is on the screen');
  await ev(`document.querySelector('#finds [data-act=fd-sec][data-k=animal]').click(); 1`);
  st = await ev(`(() => { const e = document.querySelector('#finds'), F = G.Finds, un = [...e.querySelectorAll('.fc.un')], got = [...e.querySelectorAll('.fc:not(.un)')];
    return { heads: e.querySelectorAll('.fh').length, shelves: F.secs.find(s => s.k === 'animal').sh.length, un: un.length, got: got.map(b => b.dataset.k), q: un.every(b => b.querySelector('span').textContent === '???'), dark: getComputedStyle(un[0].querySelector('img, i')).filter, names: un.some(b => /fox/i.test(b.textContent)) }; })()`);
  assert.equal(st.heads, st.shelves, 'a section lists its shelves');
  assert.deepEqual(st.got, ['fox'], 'the found kind is shown');
  assert.ok(st.un === (await ev(`G.Finds.count('animal')[1]`)) - 1 && st.q && /brightness\(0\)/.test(st.dark) && !st.names, 'the others are silhouettes named ???: ' + JSON.stringify(st));
  await until(`[...document.querySelectorAll('#finds .fc img')].filter(i => i.src.startsWith('data:image')).length > 3`, 'the pictures in view are drawn');
  await ev(`document.querySelector('#finds [data-k=fox]').click(); 1`);
  st = await ev(`(() => { const c = document.querySelector('#finds .fcard'); return c && { txt: c.textContent, map: !!c.querySelector('[data-act=fd-map]') }; })()`);
  assert.ok(st && /Fox/.test(st.txt) && /Day \d+, \d+:\d\d/.test(st.txt) && /\d+ m from home/.test(st.txt) && st.map, 'the card of a find: when and where ' + JSON.stringify(st));
  await ev(`document.querySelector('#finds [data-act=fd-map]').click(); 1`);
  // (the sign shows when the map has drawn its place: waited for by the clock, a loaded machine takes seconds)
  await until(`(() => { const pe = document.querySelector('#bmap .bmpin'); return G.BigMap.on && !!pe && !pe.classList.contains('hidden'); })()`, 'the sign of the find on the big map');
  st = await ev(`(() => { const B = G.BigMap, r = G.Finds.rec('fox'), pe = document.querySelector('#bmap .bmpin'); return { on: B.on, at: Math.hypot(B.cx - r.x, B.cz - r.z), pin: pe && !pe.classList.contains('hidden') && pe.textContent, panel: G.Finds.isOpen() }; })()`);
  assert.ok(st.on && st.at < 1 && st.pin === '🦊' && !st.panel, '🗺️ opens the big map on the place with its sign: ' + JSON.stringify(st));
  await ev(`G.BigMap.close(true); 1`);
  assert.ok(await ev(`G.BigMap.pin === null`), 'the sign goes with the map');

  // ----- Esc, the store, leaving -----
  await ev(`G.Walk.act('fd-open'); 1`); assert.ok(await ev(`G.Finds.isOpen()`)); await ev(`G.Walk.act('esc'); 1`); assert.ok(!(await ev(`G.Finds.isOpen()`)), 'Esc closes the panel');
  st = await ev(`(() => { const F = G.Finds, w = G.Walk.w, a = JSON.stringify([...F.got.keys()].sort()), d = G.Ent.pack(w); F.reset(w); const z = F.n; G.Ent.load(d, w); return { same: a === JSON.stringify([...F.got.keys()].sort()), z, n: F.n, bytes: G.Ent.size(d).finds }; })()`);
  assert.ok(st.same && st.z === 0 && st.n === n0 + 1, 'the book comes back from the store: ' + JSON.stringify(st));
  assert.ok(st.bytes[1] < 40 * st.n + 200, 'a find weighs a few bytes in the save: ' + JSON.stringify(st.bytes));
  await ev(`G.Walk.act('fd-open'); 1`); await ev(`G.Walk.shut(); 1`); assert.ok(!(await ev(`G.Finds.isOpen()`)), 'leaving the game closes the panel');
  assert.deepEqual(errs, [], 'no errors on the page');
  console.log('findspage: ok, ' + n0 + ' kinds found by sight in the garden');
} finally { await browser.close(); }

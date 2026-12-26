// The screen of the game (the HUD skeleton in src/game/70_walk.js): node tools/hud.test.mjs
// The built game in headless Chrome, on four screens and for both hands:
// 1. nothing overlaps, nothing leaves the screen, the frequent targets are large enough and lie under the thumbs;
// 2. the green button: it offers the furniture under the crosshair, a press takes it, the petals open and act, undo brings things back;
// 3. "nearer, farther" is one axis from binoculars to the third person; flying turns jump and crouch into up and down.
// Each part below loads its own world, so the parts run side by side (tools/test.mjs): PART=menu1 node tools/hud.test.mjs runs one,
// PART=green+zoom several, no PART all of them in one page.
// @parts PART=layout,column,tools,menu1,menu2,green,zoom,catalog,map
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { NODRAW, DRAW } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, biome: 'meadow', town: 1, roof: 'any', style: 'any', site: [], furnish: 1 };
const PART = process.env.PART || '', on = p => !PART || PART.split('+').includes(p);
const SCREENS = [[393, 852, 44], [852, 393, 44], [375, 667, 40], [1180, 820, 44]];   // width, height, the least size of a hand target

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  const T0 = Date.now(), mark = t => { if (process.env.DEBUG) console.log(((Date.now() - T0) / 1000).toFixed(0) + ' s', t); };
  const until = async (js, what) => { mark('until ' + what); for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  const ev = js => page.evaluate(js);
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(7); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(6000);
  await until('G.Walk.w.insts.some(i => i && !i.it.meta.walk)', 'the things of the home');   // (they come after the hud: a petal needs a piece of furniture)

  if (on('layout')) {
    // --- 1. layout ---
    // the rectangles of every visible target by group; groups must not overlap each other
    const rects = `(() => { const h = G.Walk.hud, q = (n, s) => [...h.querySelectorAll(s)].map(e => e.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0).map(r => [n, Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]);
      return [...q('hands', '#tools .btn'), ...q('sub', '#sub .btn'), ...q('acts', '#acts .btn'), ...q('zoom', '#zoom'), ...q('top', '#tr > *'), ...q('map', '.mmw, .mmz'), ...q('pet', '#pet .btn')]; })()`;
    for (const [w, h, min] of SCREENS) for (const lh of [0, 1]) for (const mode of ['look', 'del', 'pet']) {
      if (!lh && mode === 'look') mark('layout ' + w + '×' + h);
      await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
      await ev(`(() => { const W = G.Walk; if (!!W.lh !== !!${lh}) W.act('m-hand'); W.pet(false); G.Build.select(null); W.setMode('${mode === 'del' ? 'del' : 'look'}');
        if ('${mode}' === 'pet') { G.Build.select(W.w.insts.find(i => i && !i.it.meta.walk)); W.act('pet'); } W.layoutHud(); return 1; })()`);
      await sleep(350);
      const R = await ev(rects), tag = `${w}×${h} ${lh ? 'left' : 'right'} hand, ${mode}`;
      for (const r of R) assert(r[1] >= 0 && r[2] >= 0 && r[3] <= w && r[4] <= h, `${tag}: ${r[0]} leaves the screen: ${r}`);
      for (let i = 0; i < R.length; i++) for (let k = i + 1; k < R.length; k++) {
        const a = R[i], b = R[k]; if (a[0] === b[0] || [a[0], b[0]].includes('pet') && [a[0], b[0]].includes('acts')) continue;   // a petal may touch the column it grows from
        if ('${mode}' === 'pet' && [a[0], b[0]].includes('zoom')) continue;
        assert(!(a[1] < b[3] && b[1] < a[3] && a[2] < b[4] && b[2] < a[4]) || mode === 'pet' && [a[0], b[0]].includes('zoom'), `${tag}: ${a} overlaps ${b}`);
      }
      for (const r of R.filter(r => r[0] === 'acts')) assert(r[3] - r[1] >= 32 && r[4] - r[2] >= 32, `${tag}: a button of the hand column is too small: ${r}`);
      { const low = await ev(`[...G.Walk.hud.querySelectorAll('#acts .low2 .btn')].map(b => { const r = b.getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); })`); assert(low.length === 2 && low.every(v => v >= min - 1), `${tag}: wings and crouch are smaller than ${min}: ${low}`); }
      const hands = R.filter(r => r[0] === 'hands'); assert.equal(hands.length, 8, tag + ': eight hand targets');
      for (const r of hands) assert(r[3] - r[1] >= min - 1 && r[4] - r[2] >= min - 1, `${tag}: a hand target is smaller than ${min}: ${r}`);
      // the green button lies under the thumb of the leading hand: within 300 px of its bottom corner
      const go = await ev(`(() => { const r = G.Walk.hud.querySelector('#acts .go').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; })()`);
      assert(Math.hypot(go[0] - (lh ? 0 : w), go[1] - h) < 300, `${tag}: the green button is out of reach: ${go}`); assert(go[2] >= 56, tag + ': the green button is small');
      assert.equal(go[0] > w / 2, !lh, tag + ': the green button is on the side of the leading hand');
      if (mode === 'pet') assert.equal(R.filter(r => r[0] === 'pet').length, 4, tag + ': four petals for a piece of furniture');
    }
    await ev(`(() => { const W = G.Walk; if (W.lh) W.act('m-hand'); W.pet(false); G.Build.select(null); W.setMode('look'); return 1; })()`);
  }
  if (on('column')) {
    // crouch (▼ in flight) is exactly the size of the jump (▲) above it, and the whole column is in sight, from the smallest phone to the largest, upright and on its side
    for (const [w, h] of [[320, 568], [375, 667], [393, 852], [430, 932], [430, 740], [568, 320], [667, 375], [932, 430], [932, 380]]) for (const fly of [0, 1]) for (const lh of [0, 1]) {
      if (!fly && !lh) mark('crouch ' + w + '×' + h);
      await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
      await ev(`(() => { const W = G.Walk; if (!!W.lh !== !!${lh}) W.act('m-hand'); if (!!W.p.fly !== !!${fly}) W.act('fly'); W.layoutHud(); return 1; })()`); await sleep(250);
      const [j, d, col] = await ev(`(() => { const h = G.Walk.hud, r = s => { const q = h.querySelector(s).getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(v => Math.round(v * 10) / 10); };
        return [r('#acts > .btn[data-hold]'), r('#acts .low2 .btn:last-child'), [...h.querySelectorAll('#acts .btn')].map(b => b.getBoundingClientRect()).filter(q => q.width).map(q => [q.left, q.top, q.right, q.bottom])]; })()`);
      const tag = `${w}×${h} ${lh ? 'left' : 'right'} hand${fly ? ', flying' : ''}`;
      assert(Math.abs((d[2] - d[0]) - (j[2] - j[0])) < .6 && Math.abs((d[3] - d[1]) - (j[3] - j[1])) < .6, `${tag}: crouch ${d} is not the size of the jump ${j}`);
      assert(Math.abs(lh ? d[0] - j[0] : d[2] - j[2]) < .6, `${tag}: crouch ${d} is not right under the jump ${j}`);
      for (const q of col) assert(q[0] >= 0 && q[1] >= 0 && q[2] <= w + .5 && q[3] <= h + .5, `${tag}: a button of the hand column is cut by the screen edge: ${q}`);
    }
    await ev(`(() => { const W = G.Walk; if (W.lh) W.act('m-hand'); if (W.p.fly) W.act('fly'); return 1; })()`);
  }
  if (on('tools')) {
    // every tool with its row of options (⛏️ ➖ 3×3×3 ➕ 📐 Область is the longest), on foot and flying: no button touches another and none leaves the screen
    // (the wings beside crouch stood on the pickaxe row of an iPhone and hid 📐)
    const q0 = await ev(`G.Quality.lock`); await ev(`G.Quality.lock = 0; 1`);   // layout only: the smallest picture keeps software rendering fast
    await ev(NODRAW);   // …and nothing is drawn at all: only where the buttons lie is asked
    for (const [w, h] of [[320, 568], [375, 667], [430, 838], [667, 375]]) { mark('tools ' + w + '×' + h); await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: true, isMobile: false }); await sleep(300); for (const lh of [0, 1]) for (const fly of [0, 1]) for (const m of ['add', 'del', 'boom']) {
      await ev(`(() => { const W = G.Walk; G.I18N.set('ru', true); if (!!W.lh !== !!${lh}) W.act('m-hand'); if (!!W.p.fly !== !!${fly}) W.act('fly'); W.setMode('${m}'); G.Build.dig = 3; W.refreshSub(); W.layoutHud(); return 1; })()`); await sleep(200);
      await ev(`new Promise(r => { let n = 2; const f = () => n-- ? requestAnimationFrame(f) : r(1); f(); })`);   // (a row that grew after that is laid out anew in the next frame, and a frame drawn in software takes longer than the wait)
      const o = await ev(`(() => { const h = G.Walk.hud, q = (n, s) => [...h.querySelectorAll(s)].map(e => [n + ' ' + (e.dataset.act || e.dataset.mode || e.dataset.hold || e.textContent.trim().slice(0, 9)), e.getBoundingClientRect()]).filter(([, r]) => r.width > 0 && r.height > 0);
        const R = [...q('hands', '#tools .btn'), ...q('sub', '#sub .btn, #sub .digv'), ...q('acts', '#acts .btn, #acts > .selname'), ...q('zoom', '#zoom'), ...q('top', '#tr > *'), ...q('map', '.mmw, .mmz')], o = [], s = r => [r.left, r.top, r.right, r.bottom].map(Math.round).join();
        for (const [n, r] of R) if (r.left < -.5 || r.top < -.5 || r.right > innerWidth + .5 || r.bottom > innerHeight + .5) o.push(n + ' [' + s(r) + '] leaves the screen');
        for (let i = 0; i < R.length; i++) for (let k = i + 1; k < R.length; k++) { const [a, A] = R[i], [b, B] = R[k]; if (a.split(' ')[0] !== b.split(' ')[0] && A.left < B.right && B.left < A.right && A.top < B.bottom && B.top < A.bottom) o.push(a + ' [' + s(A) + '] overlaps ' + b + ' [' + s(B) + ']'); }
        return o; })()`);
      assert.deepEqual(o, [], `${w}×${h} ${lh ? 'left' : 'right'} hand, ${m}${fly ? ', flying' : ''}`);
    } }
    await ev(DRAW); await ev(`G.Quality.lock = ${q0}; 1`);
    await ev(`(() => { const W = G.Walk; G.I18N.set('en', true); if (W.lh) W.act('m-hand'); if (W.p.fly) W.act('fly'); W.setMode('look'); return 1; })()`);
  }
  for (const half of ['menu1', 'menu2']) if (on(half)) {
    // the ☰ menu in every language on the narrowest phones: no label leaves its button, no button leaves the panel
    // …and the whole menu in sight with nothing to scroll, tab by tab, from the smallest phone to a tablet, upright and on its side
    // (430 × 740 and 932 × 380: the largest iPhone inside the browser, with its bars)
    for (const [w, h] of [[320, 568], [375, 667], [393, 852], [430, 740], [568, 320], [667, 375], [932, 380]].filter(([w, h]) => (w === 320 || w === 430) === (half === 'menu1'))) {
      mark('menu ' + w + '×' + h);
      await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
      // every language on the tightest screens, the longest ones elsewhere; one trip into the page for a screen (layout is read at once)
      await sleep(150);
      const langs = (w * h < 200000 || w === 430 ? 'en zh hi es ar fr bn pt ru uk be id ur de ja mr te tr ta vi ko fa it sw pa th fil' : 'en ru de ta').split(' ');
      const res = await ev(`(() => { const out = [], W = G.Walk;
        for (const l of ${JSON.stringify(langs)}) { G.I18N.set(l, true);
          for (const tab of ['w', 'n', 'c', 'd', 's', '?']) { W.mtab = tab === '?' ? 'w' : tab; W.helpOn = tab === '?'; W.menu(1);
            const m = W.hud.querySelector('#menu'), M = m.getBoundingClientRect(), o = [];
            if (M.left < 0 || M.right > innerWidth + .5) o.push('panel ' + Math.round(M.left) + '..' + Math.round(M.right));
            for (const b of m.querySelectorAll('button, select')) { const r = b.getBoundingClientRect(); if (b.scrollWidth > b.clientWidth + 1 || r.left < M.left - .5 || r.right > M.right + .5) o.push((b.dataset.act || b.tagName) + ' ' + b.scrollWidth + '>' + b.clientWidth + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); }
            const x = m.querySelector('[data-act=m-exit]'), r = x.getBoundingClientRect(), t = m.querySelector('.mtiles'), all = [...m.querySelectorAll('button')];
            out.push({ l, tab, bad: o, tabTxt: [...m.querySelectorAll('.mtabs button')].map(b => [b.textContent.trim(), b.title, b.getAttribute('aria-label')]), photo: !!m.querySelector('[data-act=clean]'), acts: tab === '?' ? [] : [...m.querySelectorAll('.mbody [data-act], .mbody select')].map(b => b.dataset.act || b.className), st: { last: all[all.length - 1] === x, bottom: Math.round(M.bottom - r.bottom), seen: r.bottom <= innerHeight && r.top >= M.top, tiles: t.querySelectorAll('.mt').length, first: m.firstElementChild === t, h: Math.round(r.height), secs: m.querySelectorAll('.mtabs button').length, scroll: m.scrollHeight > m.clientHeight + 1 || m.querySelector('.mbody').scrollHeight > m.querySelector('.mbody').clientHeight + 1, top: Math.round(M.top), tabsSeen: [...m.querySelectorAll('.mtabs button, .mt')].every(b => { const q = b.getBoundingClientRect(); return q.top >= M.top && q.bottom <= r.bottom + 400 && q.bottom <= innerHeight; }) } });
          } }
        return out; })()`);
      assert.equal(res.length, langs.length * 6);
      // (the help text is the one thing that may scroll, inside its own body: Exit and the tabs stay put)
      // every control has one home (Anton, 2026-12-02: version and crashes under System, buttons sorted by meaning): the game itself (version,
      // what is new, crashes and the log, language) lives on ⚙️ System, nothing hides the interface from ☰, and no control is on two tabs
      for (const l of langs) {
        const T = Object.fromEntries(res.filter(r => r.l === l).map(r => [r.tab, r.acts]));
        for (const a of ['m-ver', 'm-new', 'm-log', 'langsel']) assert.ok(T.s.includes(a) && ['w', 'n', 'c', 'd'].every(k => !T[k].includes(a)), `${w}×${h}, ${l}: ${a} is on the System tab only ` + JSON.stringify(T));
        const seen = {}; for (const k of ['w', 'n', 'c', 'd', 's']) for (const a of new Set(T[k])) { assert.ok(!seen[a] || a.startsWith('net'), `${w}×${h}, ${l}: ${a} is on tab ${seen[a]} and on tab ${k}`); seen[a] = k; }
        assert.ok(!res.some(r => r.l === l && r.photo), `${w}×${h}, ${l}: no photo mode in ☰`);
        // the tabs are icons alone, their names only in the tooltip and for screen readers (Anton, 2026-12-02)
        for (const r of res.filter(r => r.l === l)) for (const [txt, ti, al] of r.tabTxt) assert.ok(txt && !/\p{L}/u.test(txt) && ti && al === ti, `${w}×${h}, ${l}: a tab shows only its icon, named in title and aria-label ` + JSON.stringify(r.tabTxt));
      }
      // the 📱 line names the graphics chip in a few words, whatever the browser reports
      assert.deepEqual(await ev(`['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Max, Unspecified Version)', 'Apple GPU', 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 (0x00002206) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Adreno (TM) 740'].map(r => G.Walk.gpuName(r))`),
        ['Vulkan 1.3.0', 'Apple M5 Max', 'Apple GPU', 'NVIDIA GeForce RTX 3080', 'Adreno (TM) 740'], 'the GPU name of the System tab');
      for (const { l, tab, bad, st } of res) {
        assert.deepEqual(bad, [], `${w}×${h}, ${l}, tab ${tab}: the menu does not fit`);
        // the structure: actions as tiles on top, the way out is the last thing in the menu, at its bottom edge and in sight without scrolling
        assert.ok(st.last && st.seen && st.bottom >= 0 && st.bottom <= 20 && st.h >= 44, `${w}×${h}, ${l}: Exit is the last button, at the bottom of the menu and in sight ` + JSON.stringify(st));
        assert.ok(st.first && st.tiles === 4 && st.secs === 5, `${w}×${h}, ${l}: four action tiles on top (📍 🧍 📖 ❓, no 📷 photo), five sections of settings (👥 playing together and ⚙️ System among them) ` + JSON.stringify(st));
        assert.ok((tab === '?' || !st.scroll) && st.tabsSeen && st.top >= 0, `${w}×${h}, ${l}: the whole menu is in sight, nothing scrolls (tab ${tab}) ` + JSON.stringify(st));
      }
    }
    await ev(`G.I18N.set('en', true); G.Walk.helpOn = false; G.Walk.menu(); 1`);
  }
  if (on('green')) {
    await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false }); await sleep(400);
    // --- 2. the green button ---
    // stand in front of a piece of furniture and look at it: the button offers it without a tap
    const found = await ev(`(async () => { const W = G.Walk, w = W.w, p = W.p, sleep = ms => new Promise(r => setTimeout(r, ms));
      for (const i of w.insts) { if (!i || i.it.meta.walk || i.it.meta.sit || G.Use.can(i)) continue;
        const d = i.d, cx = i.x + d[0] / 2, cy = i.y + d[1] / 2, cz = i.z + d[2] / 2;
        for (const [ox, oz] of [[0, -9], [0, 9], [-9, 0], [9, 0]]) {
          const x = cx + ox, z = cz + oz, y = Math.floor(i.y); if (W.hitTest(x, y, z) || !w.solid(Math.floor(x), y - 1, Math.floor(z))) continue;
          p.x = x; p.y = y; p.z = z; p.vy = 0; p.fly = false; p.yaw = Math.atan2(cx - x, cz - z); p.pitch = Math.atan2(cy - (y + 8), Math.hypot(ox, oz)); W.setZoom(0);
          for (let n = 0; n < 12 && W.foc !== i; n++) { await sleep(250); W.aim(); }
          if (W.foc === i) { window.T = i; return [i.it.id, i.x, i.y, i.z]; }
        } }
      return null; })()`);
    assert(found, 'a piece of furniture to look at'); console.log('looking at', found.join(' '));
    assert.deepEqual(await ev(`[G.Walk.fc.e, G.Walk.fc.a, G.Walk.fc.pet.length, !!G.Build.sel]`), ['✋', 'move', 4, false], 'the crosshair offers "take" and four petals, nothing is selected yet');
    await ev(`G.Walk.act('go'); 1`); await sleep(300);
    assert.deepEqual(await ev(`[G.Build.mode, G.Build.ghost && G.Build.ghost.moving === T, G.Walk.fc.e, G.Walk.fc.pet.map(q => q[0]).join()]`), ['place', true, '✅', 'rot,r45,esc'], 'a press takes the piece: it rides on the crosshair, green places it');
    await ev(`G.Walk.act('esc'); 1`); await sleep(300);
    assert.deepEqual(await ev(`[G.Build.mode, G.Walk.w.insts.includes(T)]`), ['look', true], 'cancel puts it back');
    // the petals: open on a hold, a petal acts on the piece, undo brings it back
    await ev(`G.Build.select(null); G.Walk.aim(); G.Walk.act('pet'); 1`); await sleep(300);
    assert.deepEqual(await ev(`[G.Walk.petOn, G.Build.sel === T, [...G.Walk.hud.querySelectorAll('#pet button')].map(b => b.dataset.act).join()]`), [true, true, 'move,color,copy,del'], 'the petals of a piece of furniture');
    const at = `G.Walk.w.insts.some(i => i && i.it === T.it && i.x === T.x && i.y === T.y && i.z === T.z)`;
    { const r = await ev(`(() => { const r = G.Walk.hud.querySelector('#pet [data-act=del]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`); await page.touchscreen.tap(r[0], r[1]); await sleep(500); }
    assert.deepEqual(await ev(`[G.Walk.petOn, ${at}]`), [false, false], 'a tap on the red petal removes the piece and closes the fan');
    await ev(`G.Walk.act('undo'); 1`); await sleep(300); assert.equal(await ev(at), true, 'undo brings it back');
    // a held green button and a slide onto a petal
    await ev(`G.Build.select(null); G.Walk.foc = null; G.Walk.aim(); 1`); await sleep(300);
    assert.equal(await ev(`!!G.Walk.foc && G.Walk.foc.it === T.it`), true, 'the crosshair finds the piece again');
    { const g = await ev(`(() => { const r = G.Walk.hud.querySelector('#acts .go').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
      const cdp = await page.createCDPSession(), t = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
      await t('touchStart', g[0], g[1]); await until('G.Walk.petOn', 'holding the green button opens the petals');
      const c = await ev(`(() => { const r = G.Walk.hud.querySelector('#pet [data-act=copy]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
      await t('touchMove', c[0], c[1]); await sleep(100); await t('touchEnd'); await sleep(400);
      assert.deepEqual(await ev(`[G.Build.mode, !!G.Build.ghost && !G.Build.ghost.moving, G.Walk.petOn]`), ['place', true, false], 'sliding onto "one more" and letting go starts placing a copy');
      await ev(`G.Walk.act('esc'); 1`); }

  }
  if (on('zoom')) {
    await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false }); await sleep(400);
    // --- 3. nearer, farther; flying ---
    assert.deepEqual(await ev(`(() => { const W = G.Walk, o = []; for (const v of [-1, -.5, 0, .03, .5, 1]) { W.setZoom(v); o.push(W.tp + ':' + Math.round(W.fov)); } W.setZoom(0); return o; })()`),
      ['0:30', '0:57', '0:84', '0:84', '1:84', '1:84'], 'binoculars narrow the view, own eyes in the middle, above them the camera leaves the head');
    assert.equal(await ev(`(() => { const W = G.Walk; W.setZoom(.2); const a = W.tpZ; W.setZoom(.9); return W.tpZ > a; })()`), true, 'farther along the axis: the camera backs away');
    await ev(`G.Walk.setZoom(0); G.Walk.act('fly'); 1`); await sleep(200);
    assert.deepEqual(await ev(`[...G.Walk.hud.querySelectorAll('#acts [data-hold]')].map(b => b.dataset.hold).join()`), 'hold_up,hold_down', 'flying: jump and crouch become up and down');
    await ev(`G.Walk.act('fly'); 1`); await sleep(200);
    assert.equal(await ev(`[...G.Walk.hud.querySelectorAll('#acts [data-hold]')].map(b => b.dataset.hold).join()`), 'jump', 'on foot again');
    // the joystick follows the leading hand
    { const cdp = await page.createCDPSession(), t = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 2 }] });
      await t('touchStart', 80, 300); await sleep(100); assert.equal(await ev(`G.Walk.joyId != null`), true, 'right hand leads: the joystick is on the left'); await t('touchEnd'); await sleep(100);
      await ev(`G.Walk.act('m-hand'); 1`); await t('touchStart', 80, 200); await sleep(100); assert.equal(await ev(`G.Walk.joyId != null`), false, 'left hand leads: the left side looks around'); await t('touchEnd'); await sleep(100);
      await t('touchStart', 780, 200); await sleep(100); assert.equal(await ev(`G.Walk.joyId != null`), true, 'and the joystick is on the right'); await t('touchEnd'); await ev(`G.Walk.act('m-hand'); 1`); }
  }
  if (on('catalog')) {
    await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false }); await sleep(400);
    // --- 4. the catalog: kinds, tools, the seventh hand ---
    const cl = sel => ev(`G.Catalog.click({ target: G.Catalog.root.querySelector('${sel}') }); 1`);
    await ev(`G.Walk.setMode('look'); G.Walk.act('cat'); 1`); await until(`G.Catalog.root.getBoundingClientRect().height > 150`, 'the catalog opens');
    assert.equal(await ev(`[...G.Catalog.root.querySelectorAll('[data-kind]')].map(b => b.dataset.kind).join()`), 'x,home,out,ride,pets,tool', 'six kinds on top of the catalog');
    { const r = await ev(`(() => { const r = G.Catalog.root.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, innerWidth, innerHeight]; })()`); assert(r[0] >= 0 && r[1] >= 0 && r[2] <= r[4] && r[3] <= r[5] && r[3] - r[1] > 150, 'the catalog panel is on the screen: ' + r); }
    for (const k of ['home', 'out', 'ride', 'pets', 'x']) { await cl(`[data-kind=${k}]`); assert(await ev(`G.Catalog.root.querySelectorAll('.ctree > [data-nav]').length`) >= 1, 'folders of the kind ' + k); assert.equal(await ev(`G.Catalog.kind`), k); }
    await cl('[data-kind=tool]'); assert.equal(await ev(`[...G.Catalog.root.querySelectorAll('[data-tool]')].map(b => b.dataset.tool).join()`), 'fire,flame,water,boom', 'four tools');
    await cl('[data-tool=flame]'); await sleep(200);
    assert.deepEqual(await ev(`[G.Catalog.isOpen(), G.Build.mode, G.Walk.slot.t, G.Walk.hud.querySelector('#tools [data-slot]').dataset.mode, G.Walk.fc.hold]`), [false, 'flame', 'flame', 'flame', 'act'], 'a tool from the catalog goes into the seventh hand and the green button uses it');
    assert.deepEqual(await ev(`(() => { const h = G.Walk.pick(innerWidth / 2, innerHeight / 2); for (let i = 0; i < 30; i++) { if (i % 10 === 0) G.Tool.use('flame', h); G.Jet.update(1 / 60); } return [G.Jet.on, G.Jet.list.length > 30, G.Jet.list.some(p => p.k === 0)]; })()`), ['flame', true, true], 'the flamethrower sends a jet while it is held');
    assert.equal(await ev(`G.Fire.douse(0, 0)`), 0, 'no fire to put out here');
    // a piece of furniture taken from the catalog replaces the tool in the seventh hand and becomes the newest recent one
    await ev(`(() => { const C = G.Catalog, it = G.Lib.get('nightstand'); G.Walk.setMode('look'); C.open(); C.showItem(it); C.click({ target: C.root.querySelector('[data-act=place]') }); return 1; })()`); await sleep(300);
    assert.deepEqual(await ev(`[G.Build.mode, G.Walk.slot.i, G.Walk.recent[0], G.Walk.hud.querySelector('#tools [data-slot]').dataset.act]`), ['place', 'nightstand', 'nightstand', 'rc'], 'the taken piece sits in the seventh hand');
    await ev(`G.Walk.act('esc'); G.Walk.act('rc'); 1`); await sleep(200);
    assert.deepEqual(await ev(`[G.Build.mode, G.Build.ghost.it.id]`), ['place', 'nightstand'], 'a tap on the seventh hand takes one more');
    await ev(`G.Walk.act('esc'); G.Walk.setSlot({ t: 'fire' }); 1`);
  }
  if (on('map')) {
    // --- 5. the big map: a tap on the minimap opens it, a tap on it sets a point, the minimap leads to the point ---
    await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 1, hasTouch: true, isMobile: false }); await sleep(600);
    await ev(`(() => { const W = G.Walk; if (G.Catalog.isOpen()) G.Catalog.close(); W.pet(false); W.w.way = null; W.hud.querySelector('.mmw').click(); return 1 })()`);
    await until('G.BigMap.on && G.BigMap.fp > 3000', 'the big map opens and fills');
    const bm = await ev(`(() => { const e = G.BigMap.el.getBoundingClientRect(), b = [...G.BigMap.el.querySelectorAll('.bmb .btn:not(.hidden), .bmx [data-bm=x], .bmg')].map(x => x.getBoundingClientRect()); return { w: e.width, h: e.height, n: b.length, min: Math.min(...b.map(r => Math.min(r.width, r.height))), in: b.every(r => r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight) } })()`);
    assert.ok(bm.w === 393 && bm.h === 852, 'the big map covers the screen'); assert.ok(bm.n === 6 && bm.min >= 44 && bm.in, 'its buttons (+ − 🎯 🔍 below, ✕ above, 🎮 Play) are large and on the screen: ' + JSON.stringify(bm));
    await page.touchscreen.tap(300, 300); await sleep(400);
    const way = await ev(`(() => { const W = G.Walk, B = G.BigMap, w = W.w.way; return w && { d: Math.hypot(w.x - W.p.x, w.z - W.p.z), want: Math.hypot(300 - 393 / 2, 300 - 852 / 2) / B.k * B.z, del: !B.el.querySelector('[data-bm=del]').classList.contains('hidden') } })()`);
    await until('!G.BigMap.el.querySelector("[data-bm=del]").classList.contains("hidden")', 'the remove button appears');
    assert.ok(way && Math.abs(way.d - way.want) < 3 * 16, 'a tap sets the point under the finger: ' + JSON.stringify(way));
    await ev(`G.BigMap.scale(1); G.BigMap.scale(-1); G.BigMap.el.querySelector('[data-bm=x]').click(); 1`);
    await until('!G.BigMap.on && G.Minimap.ltxt.startsWith("📍")', 'the minimap shows the distance to the point');
    assert.equal(await ev(`G.Minimap.wmark.classList.contains('hidden') !== G.Minimap.parrow.classList.contains('hidden')`), true, 'the point is on the minimap or an arrow on its rim leads to it');
    // walking onto the point removes it; the point survives a save
    assert.ok(await ev(`(() => { const d = G.Save.pack ? G.Save.pack(G.Walk.w) : null; return !d || (d.way && d.way.x === G.Walk.w.way.x) })()`), 'the point is kept in the save');
    await ev(`(() => { const W = G.Walk, w = W.w.way; W.p.x = w.x + 2; W.p.z = w.z; return 1 })()`);
    await until('!G.Walk.w.way && G.Minimap.ltxt.startsWith("🏠")', 'the point is removed on arrival');
  }
  assert.deepEqual(errs, [], 'no errors on the page');
  console.log('hud: ok');
} finally { await browser.close(); }

// The history of edits (src/game/68_hist.js) and its buttons: node tools/undo.test.mjs
// 1. the Command model on a fake world; 2. the built game in headless Chrome: ↩️ ↪️ sit in the bottom row of world tools on a phone
// screen (upright and on its side), a tap undoes exactly one step, a hold opens the history panel, a tap on a step shows the world
// right after it, "as it was" puts everything back. NO_BROWSER=1 runs only the first part.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

{ // ----- 1. the model -----
  const src = fs.readFileSync(path.join(ROOT, 'src/game/68_hist.js'), 'utf8');
  const tr = (ru, en, ...a) => en.replace(/\{(\d)\}/g, (_, i) => a[i]), instDims = () => [2, 3, 1], instColors = () => {}, Net = { tint() {} };
  // the water that runs into opened holes (77_flood.js), as seen by the history: the command being done is Flood.cur, undo and redo are mute
  const Flood = { cur: null, mute: 0, seen: [], cancelled: [], cancel(c) { this.cancelled.push(c); }, ext: new Map(), uses: () => false, reset() { this.cur = null; } };
  const { Cmd, Hist } = new Function('tr', 'instDims', 'instColors', 'Net', 'Flood', 'now', src + '; return { Cmd, Hist };')(tr, instDims, instColors, Net, Flood, () => performance.now());
  const cells = new Map(), insts = new Set(), key = (x, y, z) => x + ',' + y + ',' + z;
  const w = { set: (x, y, z, id) => { Flood.seen.push([Flood.cur, Flood.mute]); id ? cells.set(key(x, y, z), id) : cells.delete(key(x, y, z)); }, get: (x, y, z) => cells.get(key(x, y, z)) || 0, addInst: i => insts.add(i), removeInst: i => insts.delete(i), markInst() {} };
  const state = () => [...cells].sort().join(' ') + ' | ' + [...insts].map(i => i.id + ':' + i.slots).sort().join(' ');
  const sofa = { id: 'sofa', x: 5, y: 0, z: 5, r: 0, slots: [['a']], it: { name: 'Sofa', meta: { emoji: '🛋️' } } }, sofa2 = { ...sofa, id: 'sofa2', x: 9 };
  const steps = [
    Cmd.blocks('add', [[1, 0, 1, 0, 7], [1, 1, 1, 0, 7], [2, 0, 1, 0, 7]]),
    Cmd.blocks('paint', [[1, 0, 1, 7, 9]]),
    Cmd.add(sofa),
    Cmd.col(sofa, [['a']], [['b']]),
    Cmd.blocks('del', [[1, 1, 1, 7, 0]]),
    Cmd.del(sofa),
  ];
  const seen = [state()];
  for (const c of steps) { Hist.exec(w, c); seen.push(state()); }
  assert.equal(new Set(seen).size, seen.length, 'every step changes the world');
  assert.equal(steps[0].n, 'Blocks placed: 3'); assert.deepEqual(steps[0].box, [1, 0, 1, 2, 1, 1]); assert.equal(steps[2].n, 'Placed: 🛋️ Sofa'); assert.deepEqual(steps[2].box, [5, 0, 5, 6, 2, 5]);
  assert(Flood.seen.length && Flood.seen.every(([c, m]) => c && steps.includes(c) && !m), 'a command is Flood.cur while it is done'); assert.equal(Flood.cur, null);
  Flood.seen.length = 0;
  for (let k = steps.length; k--;) { Hist.undo(w); assert.equal(state(), seen[k], 'undo to step ' + k); assert.equal(Flood.cancelled.at(-1), steps[k], 'undo takes the water of its step along'); }
  assert(Flood.seen.every(([c, m]) => !c && m === 1) && Flood.mute === 0, 'undo wakes no water');
  assert.equal(Hist.undo(w), null);
  for (let k = 1; k <= steps.length; k++) { Hist.redo(w); assert.equal(state(), seen[k], 'redo to step ' + k); }
  assert.equal(Hist.redo(w), null);
  for (const k of [2, 5, 0, 6, 3, 3, 1]) { Hist.go(w, k); assert.equal(state(), seen[k], 'jump to step ' + k); assert.equal(Hist.at, k); }
  // a new edit after going back forgets the undone tail
  Hist.exec(w, Cmd.blocks('add', [[4, 0, 4, 0, 3]])); assert.equal(Hist.list.length, 2); assert.equal(Hist.redo(w), null);
  // a move is recorded after it has been done by hand
  Hist.go(w, 0); Hist.reset(); insts.clear(); insts.add(sofa2); Hist.push(Cmd.mov(sofa2, sofa));
  Hist.undo(w); assert.deepEqual([...insts], [sofa]); Hist.redo(w); assert.deepEqual([...insts], [sofa2]);
  // the budget: the oldest steps leave, the position follows
  Hist.reset(); for (let i = 0; i < Hist.MAX + 20; i++) Hist.exec(w, Cmd.blocks('add', [[i, 9, 9, 0, 1]]));
  assert.equal(Hist.list.length, Hist.MAX); assert.equal(Hist.at, Hist.MAX); assert.ok(Hist.bytes < Hist.MAX * 1000, 'a step of one block holds little: ' + Hist.bytes / Hist.MAX);
  // The budget is the bytes the history holds. A step that is over is packed before anything is forgotten: forty blasts, each over a
  // quarter of the budget as it was made, all stay
  Hist.reset(); const ball = (X, r = 23) => { const o = []; for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) if (x * x + y * y + z * z <= r * r) o.push([X + x, 60 + y, z, y > 9 ? 3 : y > 5 ? 4 : 5, 0]); return Cmd.blocks('del', o); };
  const one = ball(0).rec.bytes; assert.ok(one * 4 > Hist.MAXB, 'a blast as it is made: ' + one); for (let i = 0; i < 40; i++) Hist.exec(w, ball(i * 60));
  assert.equal(Hist.list.length, 40, 'forty blasts in a row can all be taken back'); assert.ok(Hist.bytes < Hist.MAXB, 'within the budget: ' + Hist.bytes);
  // one that is still at work is never packed (a piece of it in the air holds the number of its row), nor pushed out while it is new
  const was = Hist.still; Hist.still = () => false; Hist.reset(); for (let i = 0; i < 4; i++) Hist.exec(w, ball(i * 60)); assert.ok(Hist.list.every(c => !c.rec.zip), 'a step at work keeps its rows'); Hist.still = was;
  // … and in play a step is packed by and by, once it has stood still from one look to the next
  for (let i = 0; i < 4000 && !Hist.list.every(c => c.rec.zip); i++) Hist.tidy(.5); assert.ok(Hist.list.every(c => c.rec.zip), 'packed by and by'); assert.ok(Hist.bytes < one / 4, Hist.bytes + ' bytes of ' + one * 4);
  // a step that changes while it is being packed is left spread out, with its change
  { Hist.reset(); const c = ball(0); Hist.exec(w, c); for (let i = 0; i < 9 && !Hist.job; i++) Hist.tidy(.5); assert.ok(Hist.job, 'being packed'); const n = c.rec.push(9, 200, 9, 0, 7); Hist.tidy(.5); assert.ok(!c.rec.zip && !Hist.job); assert.deepEqual(c.rec.row(n), [9, 200, 9, 0, 7]); }
  // a step over the whole budget is not lost to the next small one (a car that bumps a fence after the blast is a step too): the newest
  // Hist.KEEP steps stay whatever they weigh, the budget takes the older ones. (Changes with no order in them: packing helps little)
  let s0 = 5; const rnd = () => (s0 = Math.imul(s0, 1103515245) + 12345 >>> 0) >>> 16;
  Hist.reset(); const wild = b => { const n = b / 10 | 0, c = Cmd.diff('🧨'); c.rec.room(n); for (let i = 0; i < n; i++) c.rec.push(i % 400, i / 4e4 | 0, (i / 400 | 0) % 100, rnd() | 1, 0); c.grow(0); c.do = c.undo = () => {}; return c; }, few = () => Cmd.blocks('add', [[1, 1, 1, 0, 1]]);
  const top = wild(Hist.MAXB * 3); top.rec.seal(); assert.ok(Hist.weight(top) > Hist.MAXB && Hist.weight(top) < Hist.HARD, 'packed it is over the budget still: ' + Hist.weight(top)); Hist.exec(w, few()); Hist.exec(w, top); Hist.exec(w, few());
  assert.equal(Hist.list.length, 3, 'a small step after a big one: the big one can still be taken back'); assert.equal(Hist.at, 3);
  for (let i = 0; i < Hist.KEEP - 2; i++) Hist.exec(w, few());
  assert.equal(Hist.list.length, Hist.KEEP, 'the newest steps stay'); assert.equal(Hist.list[0], top, 'the big step is the oldest of them'); assert.equal(Hist.at, Hist.KEEP);
  Hist.exec(w, few()); assert.equal(Hist.list.length, Hist.KEEP, 'one more step'); assert.ok(!Hist.list.includes(top), 'the big step is older than the newest now: the budget takes it'); assert.equal(Hist.at, Hist.KEEP);
  // the newest steps have a bound of their own (Hist.HARD): steps that are over it together do not all stay, the one just made always does
  Hist.reset(); const A = wild(Hist.HARD * .7), B = wild(Hist.HARD * .7), D = wild(Hist.HARD * .7); Hist.exec(w, A); Hist.exec(w, few()); Hist.exec(w, B); Hist.exec(w, D);
  assert.ok(!Hist.list.includes(A) && Hist.list.at(-1) === D, 'over the hard bound the oldest leaves at once'); assert.ok(Hist.bytes <= Hist.HARD); assert.equal(Hist.at, Hist.list.length);
  const E = wild(Hist.HARD * 1.5); Hist.exec(w, E); assert.deepEqual(Hist.list, [E], 'the step just made always stays'); assert.equal(Hist.at, 1);
  // Steps at work together: a step goes on writing after a newer one was done (its rubble comes down in the newer crater, gravity takes
  // what the newer one left). In any order of writes, taking all back gives the world as it was, and doing all again the world as it became
  { const pick = n => Math.floor(rnd() / 65536 * n); let met = 0;
    for (let run = 0; run < 400; run++) {
      Hist.reset(); cells.clear(); insts.clear(); for (let x = 0; x < 12; x++) if (rnd() & 1) w.set(x, 0, 0, 1 + pick(3)); const a = state(), C = [], done = new Set();
      const write = c => { const x = pick(12), id = pick(4), o = w.get(x, 0, 0); if (o === id) return; const from = c.rec.length; c.rec.push(x, 0, 0, o, id); w.set(x, 0, 0, id); c.grow(from); };
      for (let i = 0; i < 3 + pick(4); i++) {
        const c = Cmd.diff('🧨'); for (let k = 1 + pick(5); k--;) write(c); Hist.push(c); C.push(c);
        for (let k = pick(8); k--;) { const o = C[pick(C.length)]; if (!done.has(o)) { write(o); if (o !== c) met++; } }
        if (!pick(3)) { const o = C[pick(C.length)]; done.add(o); for (const q of Hist.list) if (done.has(q) && Hist.ready(q)) Hist.seal(q); }
      }
      const b = state(), n = Hist.at;
      for (let turn = 0; turn < 2; turn++) { Hist.go(w, 0); assert.equal(state(), a, `run ${run}: all taken back`); Hist.go(w, n); assert.equal(state(), b, `run ${run}: all done again`); }
      const k = pick(n + 1); Hist.go(w, k); const m = state(); Hist.go(w, 0); Hist.go(w, k); assert.equal(state(), m, 'the same world after k steps each time'); Hist.go(w, 0); assert.equal(state(), a);
    }
    assert.ok(met > 1000, 'steps met: ' + met); }
  console.log('ok: history model');
}

if (!process.env.NO_BROWSER) { // ----- 2. the game -----
  const puppeteer = (await import('puppeteer-core')).default;
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new',
    args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
  });
  try {
    const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
    page.on('pageerror', e => errs.push(e.message)); await undrawn(page);   // (the buttons, the panel and where the camera looks are asked of the page, no picture is)
    // the game lays out its panels and turns the camera in its frame: wait for two of them (software rendering draws about one a second)
    const frames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const size = async (w, h) => { await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: true, isMobile: false }); await sleep(600); await frames().catch(() => {}); };
    await size(393, 852);
    await page.goto('file://' + path.join(ROOT, 'index.html'));
    const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
    await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
    await page.evaluate('G.UIStart.setSeed(20261129); G.Game.play(); 1'); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(3000);
    const cdp = await page.createCDPSession();
    // the finger goes down and up on the clock of the test, not of the page: software rendering stalls for longer than a tap lasts
    const press = async ([x, y], ms) => { const a = cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 0 }] }); await sleep(ms); await Promise.all([a, cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })]); await sleep(1200); await frames(); };
    const tap = at => press(at, 40), hold = at => press(at, 800);
    const mid = async q => { const at = await page.evaluate(q => { const e = document.querySelector(q); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, q); assert.ok(at, 'on the screen: ' + q); return at; };
    // three edits through the same door the tools use
    await page.evaluate(`(() => { const W = G.Walk, B = G.Build, w = W.w, p = W.p, x = Math.round(p.x + Math.sin(p.yaw) * 12), z = Math.round(p.z + Math.cos(p.yaw) * 12), y = Math.round(p.y) + 1, id = w.bid(0, '#ff0000');
      window.T = [x, y, z]; W.setMode('add'); B.setBlocks([[x, y, z, id], [x, y + 1, z, id]]); B.setBlocks([[x + 2, y, z, id]]); W.setMode('del'); B.setBlocks([[x, y + 1, z, 0]]); W.setMode('look'); })()`);
    const st = () => page.evaluate(`(() => { const w = G.Walk.w, [x, y, z] = window.T; return { at: G.Hist.at, n: G.Hist.list.length, blk: [w.get(x, y, z), w.get(x, y + 1, z), w.get(x + 2, y, z)].map(v => v ? 1 : 0).join(''), open: G.HistPanel.isOpen(), box: !!G.Walk.histBox } })()`);
    assert.deepEqual(await st(), { at: 3, n: 3, blk: '101', open: false, box: false });
    for (const [w, h] of [[393, 852], [852, 393], [375, 667]]) {   // the buttons are in the bottom row on every phone screen and nothing covers them
      await size(w, h);
      for (const a of ['undo', 'redo']) {
        const q = `#tools [data-act=${a}]`, at = await mid(q); assert.ok(at, `${a} button is shown in the bottom row at ${w}×${h}`);
        assert.ok(at[0] > 0 && at[0] < w && at[1] > h / 2 && at[1] < h, `${a} button is on the lower half of the screen at ${w}×${h}`);
        assert.equal(await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.dataset.act; }, at), a, `${a} button is not covered at ${w}×${h}`);
      }
    }
    await size(393, 852);
    await tap(await mid('[data-act=undo]')); assert.deepEqual(await st(), { at: 2, n: 3, blk: '111', open: false, box: false }, 'one tap undoes one step');
    await tap(await mid('[data-act=undo]')); assert.equal((await st()).blk, '110');
    await tap(await mid('[data-act=redo]')); await tap(await mid('[data-act=redo]')); assert.deepEqual(await st(), { at: 3, n: 3, blk: '101', open: false, box: false }, 'redo returns the steps');
    await hold(await mid('[data-act=undo]')); assert.deepEqual(await st(), { at: 3, n: 3, blk: '101', open: true, box: false }, 'a hold opens the history and undoes nothing');
    assert.equal(await page.evaluate('document.querySelectorAll("#hist .hr").length'), 4);
    await tap(await mid('#hist [data-i="1"]')); assert.deepEqual(await st(), { at: 1, n: 3, blk: '110', open: true, box: true }, 'a tap on a step shows the world right after it');
    // the view turns so that the change is seen in the part of the screen the panel leaves free: above it on an upright screen
    const seen = () => page.evaluate(`(() => { const W = G.Walk, c = W.cam, p = W.p, [x, y, z] = window.T, d = [x + .5 - p.x, y + 1 - W.eyeY, z + .5 - p.z], dot = v => v[0] * d[0] + v[1] * d[1] + v[2] * d[2], t = Math.tan(c.fov / 2), R = document.querySelector('#hist').getBoundingClientRect();
      return { front: dot(c.f) > 0, x: (1 + dot(c.r) / dot(c.f) / t / (innerWidth / innerHeight)) / 2 * innerWidth, y: (1 - dot(c.u) / dot(c.f) / t) / 2 * innerHeight, left: R.left, top: R.top } })()`);
    // the camera takes the new view with the next frame: software rendering draws about one a second, so wait for it
    const view = async ok => { let s; for (let i = 0; i < 20; i++) { s = await seen(); if (ok(s)) break; await sleep(500); } return s; };
    let s = await view(s => s.front && s.y > 60 && s.y < s.top - 30 && Math.abs(s.x - 196) < 60); assert.ok(s.front && s.y > 60 && s.y < s.top - 30 && Math.abs(s.x - 196) < 60, 'the change is in sight above the panel: ' + JSON.stringify(s));
    await size(852, 393); await tap(await mid('#hist [data-i="2"]')); await tap(await mid('#hist [data-i="1"]'));
    s = await view(s => s.front && s.x > 40 && s.x < s.left - 40 && Math.abs(s.y - 196) < 90); assert.ok(s.front && s.x > 40 && s.x < s.left - 40 && Math.abs(s.y - 196) < 90, 'on a screen lying on its side the change is in sight to the left of the panel: ' + JSON.stringify(s));
    await size(393, 852);
    await tap(await mid('#hist [data-i="0"]')); assert.equal((await st()).blk, '000');
    await tap(await mid('#hist .hf [data-act=h-back]')); assert.deepEqual(await st(), { at: 3, n: 3, blk: '101', open: false, box: false }, '"as it was" puts the world back');
    await hold(await mid('[data-act=undo]')); await tap(await mid('#hist [data-i="2"]')); await tap(await mid('#hist [data-act=h-keep]'));
    assert.deepEqual(await st(), { at: 2, n: 3, blk: '111', open: false, box: false }, '"keep this" leaves the chosen step');
    await page.keyboard.press('KeyZ'); assert.equal((await st()).at, 1); await page.keyboard.press('KeyY'); assert.equal((await st()).at, 2);
    assert.deepEqual(errs, []);
    console.log('ok: history buttons and panel in the game');
  } finally { await browser.close(); }
}

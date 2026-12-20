// The act lands where its mark is (docs/ARCHITECTURE.md "The act lands where its mark is"): node tools/tapaim.test.mjs
// A hand with a tool draws the mark of what it will do at the crosshair. On a touch screen a tap used to act under the finger instead:
// the box of the pickaxe was shown in one place and the blocks went in another. Here, on a touch screen, with real touches away from
// the crosshair:
// - the pickaxe (one block and a wide box), the block in the hand and the brush act on the very cell their mark is drawn at, and the
//   cell under the finger stays as it was;
// - a blast is set at the cell its mark shows;
// - asked hand by hand, the tap of a hand with a mark is the pick of the crosshair; free hands and a thing being placed (where the
//   tap is what sets the mark) take the place under the finger.
import './chrome.mjs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, biome: 'meadow', town: 1, roof: 'any', style: 'any', site: [], furnish: 1 };
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0, args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  const page = await browser.newPage(), errs = []; page.on('pageerror', e => { errs.push(e.message); console.log('PAGE ERROR', e.message); });
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const ev = js => page.evaluate(js), until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(7); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(6000);
  let ok = 0; const check = (c, what) => { assert(c, what); ok++; console.log('✓', what); };
  // the eye looks down at the ground before the home; nobody comes to mend or to judge, the low plants stay as they are
  await ev(`(() => { const W = G.Walk; G.Law.harm = () => false; G.Fix.on = 0; G.Grass.tick = () => {}; if (W.tp) W.act('tp'); W.p.pitch = -.75; return 1; })()`);
  // a hand is taken and its mark is drawn (the mark is the pick of a frame)
  const hand = async js => { await ev(`G.Build.hit = null; ${js}; 1`); await until('!!G.Build.hit && G.Build.hit.x != null', 'the mark of the hand'); };
  // a finger that comes down away from the crosshair, over a cell that is not the marked one and not next to it
  const far = async () => { for (const [x, y] of [[426, 110], [300, 150], [560, 150], [426, 300], [250, 250], [600, 250]]) {
    const r = await ev(`(() => { const W = G.Walk, a = G.Build.hit, b = W.pick(${x}, ${y}); return a && b && a.x != null && b.x != null && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) >= 3 && document.elementFromPoint(${x}, ${y}).id === 'look' ? [[a.x, a.y, a.z, a.nx, a.ny, a.nz], [b.x, b.y, b.z, b.nx, b.ny, b.nz]] : null; })()`);
    if (r) return { x, y, mark: r[0], finger: r[1] }; } throw new Error('no place for the finger away from the mark: ' + await ev(`JSON.stringify([G.Build.mode, G.Build.hit && [G.Build.hit.x, G.Build.hit.y, G.Build.hit.z, G.Build.hit.t], G.Walk.p.x, G.Walk.p.y, G.Walk.p.z, G.Walk.p.pitch, [[426, 110], [300, 150], [560, 150], [426, 300]].map(q => { const b = G.Walk.pick(q[0], q[1]); return [b && [b.x, b.y, b.z], document.elementFromPoint(q[0], q[1]).id]; })])`)); };
  const get = c => ev(`G.Walk.w.get(${c[0]}, ${c[1]}, ${c[2]})`);
  // a tap of a finger on the screen, as the screen hears it: down and up in one place at once (a frame of a software renderer takes
  // seconds, so a touch sent from outside would come up too late to be a tap); then a frame, for the mark to be drawn anew
  const tap = async f => { await ev(`(() => { const l = G.Walk.hud.querySelector('#look'), o = { pointerId: 7, pointerType: 'touch', clientX: ${f.x}, clientY: ${f.y}, bubbles: true, isPrimary: true }; l.setPointerCapture = () => {};
    l.dispatchEvent(new PointerEvent('pointerdown', o)); l.dispatchEvent(new PointerEvent('pointerup', o)); G.Build.hit = null; return 1; })()`); await until('!!G.Build.hit', 'a frame after the tap'); };

  // 1. the pickaxe, one block
  await hand(`G.Walk.setMode('del'); G.Build.setDig(1)`);
  { const f = await far(), a0 = await get(f.mark), b0 = await get(f.finger); check(a0 && b0, 'the mark of the pickaxe ' + f.mark.slice(0, 3) + ' and the cell under the finger ' + f.finger.slice(0, 3) + ' are two blocks');
    await tap(f);
    check(await get(f.mark) === 0, 'the pickaxe takes the block its mark was on'); check(await get(f.finger) === b0, 'the block under the finger stays'); }
  // 2. the wide pickaxe: the box that was drawn is the box that is taken
  await hand(`G.Build.setDig(3)`);
  { const f = await far(), bx = await ev(`G.Build.digBox(G.Build.hit)`), n = c => ev(`(() => { const w = G.Walk.w, b = ${JSON.stringify(c)}; let n = 0; for (let y = b[1]; y <= b[4]; y++) for (let z = b[2]; z <= b[5]; z++) for (let x = b[0]; x <= b[3]; x++) if (w.get(x, y, z)) n++; return n; })()`);
    const n0 = await n(bx), b0 = await get(f.finger), out = f.finger.slice(0, 3).some((v, i) => v < bx[i] || v > bx[i + 3]); check(n0 > 0, 'the box of the wide pickaxe holds ' + n0 + ' blocks');
    await tap(f);
    check(await n(bx) === 0, 'the wide pickaxe empties the box that was drawn'); if (out) check(await get(f.finger) === b0, 'the block under the finger, outside the box, stays'); }
  // 3. the block in the hand goes where its mark was
  await hand(`G.Build.setDig(1); G.Walk.setMode('add')`);
  { const f = await far(), at = [f.mark[0] + f.mark[3], f.mark[1] + f.mark[4], f.mark[2] + f.mark[5]], fa = [f.finger[0] + f.finger[3], f.finger[1] + f.finger[4], f.finger[2] + f.finger[5]];
    check(await get(at) === 0 && await get(fa) === 0, 'the place of the new block ' + at + ' and the place over the finger ' + fa + ' are empty');
    await tap(f);
    check(await get(at) !== 0, 'the block is put where its mark was'); check(await get(fa) === 0, 'no block is put under the finger'); }
  // 4. the brush paints the cube it marks (another colour is taken into the hand: the marked cube is the block put a step ago)
  await hand(`G.Build.blk = { m: G.Build.blk.m, c: '#3060e0' }; G.Walk.setMode('paint')`);
  { const f = await far(), a0 = await get(f.mark), b0 = await get(f.finger), id = await ev(`G.Walk.w.bid(G.Build.blk.m, G.Build.blk.c)`);
    check(a0 !== id, 'the marked block is not of the colour in the hand yet'); await tap(f);
    check(await get(f.mark) === id, 'the brush paints the block its mark was on'); check(await get(f.finger) === b0, 'the block under the finger keeps its colour'); }
  // 5. a blast is set at the cell of its mark
  await hand(`G.Walk.setMode('boom'); G.Boom.last = 0`);
  { const f = await far(), want = await ev(`G.Boom.cell(G.Build.hit)`), k = await ev('G.Boom.list.length');
    await tap(f);
    const got = await ev(`(() => { const b = G.Boom.list[${k}]; return b ? [b.x, b.y, b.z].map(Math.floor) : null; })()`);
    check(got && want && got.every((v, i) => Math.abs(v - want[i]) <= 1), 'the charge lies at the cell of its mark: ' + got + ' for ' + want);
    await ev(`G.Boom.list.length = ${k}; 1`); }
  // 6. the tap of every hand is one pick: asked for each hand, with the finger away from the crosshair
  { const r = await ev(`(() => { const W = G.Walk, B = G.Build, o = {}, m0 = B.mode, c = h => h && h.x != null ? [h.x, h.y, h.z].join() : String(h && (h.winst || h.npc || h.crt) ? 'thing' : null);
      for (const m of ['add', 'del', 'paint', 'boom', 'fire', 'flame', 'water', 'look', 'place']) { B.mode = m; o[m] = [c(W.tapHit(300, 150)), c(W.pick(innerWidth / 2, innerHeight / 2, true)), c(W.pick(300, 150, true))]; }
      B.mode = m0; return o; })()`);
    for (const m of ['add', 'del', 'paint', 'boom', 'fire', 'flame', 'water']) check(r[m][0] === r[m][1] && r[m][1] !== r[m][2], 'the hand "' + m + '" acts at the crosshair: ' + r[m]);
    for (const m of ['look', 'place']) check(r[m][0] === r[m][2], 'the hand "' + m + '" takes the place under the finger: ' + r[m]); }
  await ev(`G.Walk.setMode('look'); 1`);
  assert.deepEqual(errs, [], 'no errors on the page');
  console.log('tapaim.test: ' + ok + ' checks passed');
} finally { await browser.close(); }

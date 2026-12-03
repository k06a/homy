// A coarser level stays drawn until its finer replacement is there: node tools/handover.test.mjs
// Reported on build 533 (Anton, 2026-12-03, the world 014a…0180): a view seen far away, flown to, first turned white and only seconds
// later came back in fine detail. The far land is drawn in levels, each in its ring round the player; a place the player flies to
// passes from a coarser level to a finer one. Up to build 544 the coarser tile was let go by the distance alone (nearer than 0.6 of
// its ring), and the first level of the ray horizon was never drawn inside its ring: when the finer tiles were late (slow workers,
// or none: tools/poolwatch.test.mjs) the place had nothing to draw, and the hole showed the fog.
// RULE (docs/ARCHITECTURE.md, Performance): a tile leaves only when what replaces it is taken in; nothing that was drawn and is still
// in view stops being drawn. Here, in that world, from the air:
// 1. the land settled, then a flight of 1.5 rings of the ray horizon with every tile of the mesh level next to it 1.5 s late (slow
//    workers): no point of the land that was drawn and is still in view loses its picture (Land.covered / lodPast / lodOver /
//    rayIn; the model of what is drawn is COV below);
// 2. the picture itself, where the flight stopped: against the picture of the same view
//    once the fine tiles have come (that level held back altogether at the stop), few pixels differ much (the build before: a band
//    of fog across the ground);
// 3. the finer tiles are let in: the land settles, the tiles kept for them are gone (none nearer than its ring once a new plan is
//    made), the ray horizon starts at its ring again;
// 4. a flight with the workers at work, nothing held back: no point loses its picture either.
// PAGE=/path/old.html runs it on another build (1 and 2 fail there; SOFT=1 goes on past 1 to the picture), SHOT=dir keeps the two
// pictures of part 2.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { NODRAW, DRAW } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIMIT = .25;   // the share of the ground's pixels that may differ much between the coarse stand-in and the fine land (measured: 15% with the stand-in, which is lit a little darker than the meshes; 47% on the build before, where the sky showed through)
const CODE = '014a961f120001411c780030a2098b0cc3080004000000000000000092c48b0180';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
// COV: is the land at (x, z) drawn. A mesh tile draws wherever it is taken in (a coarser one owns every quarter the finer level has
// not built, Land.drawPass), the exact voxels where they are built; a field of the ray horizon draws in the ring of its level, the
// first level also inside its ring from Land.rayIn on, and a level stands in for the next finer or coarser one where that is not loaded (FS_RAY).
// WATCH: points of a grid fixed to the world; a point drawn once and still in view (0.9 of the view radius at the time it was first
// drawn and now) must stay drawn. lost: the points that did not, counted once each.
const LIB = `window.COV = (x, z) => { const w = G.Walk.w, L = w.lods, RK = G.RayFar.on ? 3 : 99, top = w.lodTop(), d = Math.hypot(x - w.px, z - w.pz), nw = typeof w.rayIn === 'function', T = 32;
    if (w.fineReady(Math.floor(x / 64), Math.floor(z / 64))) return 1;
    for (let k = 0; k <= top; k++) { const s = T * (2 << k), has = L[k].has(G.ckey(Math.floor(x / s), Math.floor(z / s)));
      if (k < RK) { if (has) return 1; continue; }
      const r0 = w.lodR(k), r1 = k >= top ? w.farR() + 40 : w.lodR(k + 1), a = k === RK && nw ? r0 * w.rin : r0;
      if (has && d >= a && d <= r1) return 1;
      if (nw && has && k > RK && d >= w.lodR(k - 1) * (k - 1 === RK ? w.rin : 1) && d < r0) return 1;
      if (nw && has && k < top && d > r1 && d <= (k + 1 >= top ? w.farR() + 40 : w.lodR(k + 2))) return 1; }
    return 0; };
  window.WATCH = { ever: new Map(), lost: 0, back: 0, x0: -1e9, n: 0, worst: [], on: 0 };
  window.watch = () => { const W = WATCH, w = G.Walk.w, R = w.farR() * .9, G0 = 96, px = w.px, pz = w.pz, a0 = Math.floor((px - R) / G0), a1 = Math.ceil((px + R) / G0), b0 = Math.floor((pz - R) / G0), b1 = Math.ceil((pz + R) / G0); W.n++;
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const x = a * G0 + 48, z = b * G0 + 48; if (Math.hypot(x - px, z - pz) > R) continue; const key = a + ',' + b, e = W.ever.get(key), c = COV(x, z);
      if (c) { if (e === undefined) W.ever.set(key, 1); } else if (e === 1) { W.ever.set(key, 2); if (x < W.x0) { W.back++; continue; } W.lost++; if (W.worst.length < 6) W.worst.push([Math.round(x - px), Math.round(z - pz), W.n]); } }
    for (const [key, e] of W.ever) { const q = key.split(','), x = q[0] * G0 + 48, z = q[1] * G0 + 48; if (Math.hypot(x - px, z - pz) > R) W.ever.delete(key); } };
  window.FLY = { v: 0, y: 190, left: 0 };
  { const W = G.Walk, f = W.update; W.update = function (dt) { const p = W.p; if (FLY.left > 0) { const s = Math.min(FLY.left, FLY.v * Math.min(dt, .05)); p.x += s; FLY.left -= s; } p.y = FLY.y; p.vy = 0; const r = f.apply(this, arguments); if (WATCH.on && W.w && !(WATCH.t = (WATCH.t | 0) + 1 & 3)) watch(); return r; }; }
  window.farSt = () => { const w = G.Walk.w; return { x: Math.round(w.px), lodC: Math.round(w.lodC), far: Math.round(w.farR()), ring: Math.round(w.lodR(3)), top: w.lodTop(), todo: w.ltodo.length, loc: w.lloc.length, out: w.lpend.size, ready: w.lready.length, idle: !!w._idle, lods: w.lods.map(m => m.size).join(','), rin: w.rin === undefined ? null : +w.rin.toFixed(3), workers: G.LodPool.ws.length,
    ever: WATCH.ever.size, lost: WATCH.lost, back: WATCH.back, worst: WATCH.worst }; };
  window.SETTLED = () => { const s = farSt(), w = G.Walk.w; return !s.todo && !s.loc && !s.out && !s.ready && s.idle; };
  /* the mesh level next to the ray horizon is held back: no worker and no kept tile gives one of its tiles sooner than LATE ms after it was first asked for (on = 2: never) */
  window.LATE = 1500; window.ASKED = new Map();
  window.late = (on, id) => { if (on === 2) return true; let t = ASKED.get(id); if (t === undefined) ASKED.set(id, t = performance.now()); return performance.now() - t < LATE; };
  window.hold = on => { const P = G.LodPool, F = G.FarCache; if (!P.send0) { P.send0 = P.send; F.kept0 = F.kept; } P.send = on ? function (L, t, id, p) { return t[0] === 2 && late(on, id) ? 0 : P.send0.call(P, L, t, id, p); } : P.send0; F.kept = on ? function (L, t) { return t[0] === 2 ? false : F.kept0.call(F, L, t); } : F.kept0; return 1; };
  /* one frame drawn and read back */
  window.snap = () => { const c = document.getElementById('c'), g = c.getContext('webgl2'); G.frame(performance.now()); const w = c.width, h = c.height, px = new Uint8Array(w * h * 4); g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px); return { w, h, px }; };
  1`.replace(/\n/g, ' ');
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 480, height: 300, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 6 }));   // (two workers on any machine)
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')), { timeout: 120000 });
  const ev = js => page.evaluate(js);
  const st = async () => JSON.parse(await ev('JSON.stringify(farSt())'));
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what + ' ' + JSON.stringify(await st().catch(() => 0))); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); G.UIStart.typed(${JSON.stringify(CODE)}); 1`); await sleep(8000);
  await ev('G.Game.play(); 1'); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await ev(NODRAW);
  await ev(`(() => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); W.night = false; W.dayT = 300; G.Wx.mode = 1; G.Wx.dirty = true; G.Fp.on = false; G.Quality.lock = 5; p.yaw = Math.PI / 2; p.pitch = -.3; return 1; })()`);
  await ev(LIB); await sleep(3000);
  await until('SETTLED()', 'the land of the start', 1200);
  const s0 = await st(); console.log('settled', JSON.stringify(s0));
  assert.ok(s0.top >= 4, 'the view reaches past the first two levels of the ray horizon: top level ' + s0.top);
  // 1. a flight with the mesh levels held back
  const D = Math.round(s0.ring * 1.5);
  await ev(`hold(1); WATCH.on = 1; watch(); FLY.v = 104; FLY.left = ${D}; 1`);
  await until('FLY.left <= 0', 'the flight', 600); await ev('hold(2); watch(); 1'); await sleep(1000); await ev('watch(); 1');
  const s1 = await st(); console.log('after the flight, the mesh levels held back', JSON.stringify(s1));
  assert.ok(s1.ever > 300, 'the land was watched: ' + s1.ever + ' points');
  if (!process.env.SOFT) assert.equal(s1.lost, 0, `no point of the land that was drawn and is still in view lost its picture: ${s1.lost} of ${s1.ever} did (dx, dz from the player, sample: ${JSON.stringify(s1.worst)})`);
  if (!process.env.SOFT) assert.ok(s1.rin < 1, 'the ray horizon is drawn inside its ring while the meshes are on their way: ' + s1.rin);
  pass(`a flight of ${D} cells with the mesh level next to the ray horizon 1.5 s late: none of ${s1.ever} watched points lost its picture (the ray horizon drawn from ${s1.rin} of its ring)`);
  // 2. the picture
  await ev(`(() => { const p = G.Walk.p; p.yaw = Math.PI / 2; p.pitch = -.42; return 1; })()`); await ev(DRAW); await sleep(1500);
  await ev('window.S1 = snap(); 1'); await sleep(500); await ev('window.S1 = snap(); 1');
  if (process.env.SHOT) { fs.mkdirSync(process.env.SHOT, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOT, 'handover-held.png') }); }
  // 3. the finer tiles are let in
  await ev(NODRAW); await ev('hold(0); G.Walk.w.lplan = null; 1');
  await until('SETTLED()', 'the land with the fine tiles', 1200);
  await ev('G.Walk.w.lplan = null; 1'); await sleep(1500); await until('SETTLED()', 'the land after a new plan', 600);
  await ev(DRAW); await sleep(1500); await ev('window.S2 = snap(); 1'); await sleep(500); await ev('window.S2 = snap(); 1');
  if (process.env.SHOT) await page.screenshot({ path: path.join(process.env.SHOT, 'handover-fine.png') });
  // (rows from the bottom of the picture up to the horizon; a hole shows the sky where the final picture shows land)
  const diff = await ev(`(() => { const a = S1.px, b = S2.px, w = S1.w, h = S1.h, top = Math.floor(h * .72); let n = 0, d = 0; for (let y = 0; y < top; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; n++; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 120) d++; } return d / n; })()`);
  console.log('the picture: pixels of the ground far from the final picture while the fine tiles are held back', diff.toFixed(3));
  assert.ok(diff < LIMIT, `the picture with the coarse land standing in is near the final one: ${(diff * 100).toFixed(1)}% of the ground's pixels far apart (at most ${LIMIT * 100}%)`);
  pass(`the picture: ${(diff * 100).toFixed(1)}% of the ground's pixels differ much from the final picture while the fine tiles are held back`);
  await ev(NODRAW);
  const s3 = await st(), kept = await ev(`(() => { const w = G.Walk.w; let n = 0; for (let k = 1; k <= w.lodTop(); k++) { const rin = w.lodR(k); for (const l of w.lods[k].values()) if (Math.hypot(Math.max(w.px - l.x0, l.x1 - w.px), Math.max(w.pz - l.z0, l.z1 - w.pz)) < rin * .6) n++; } return n; })()`);
  console.log('settled again', JSON.stringify(s3), 'tiles nearer than their ring', kept);
  assert.equal(kept, 0, 'no tile nearer than its ring is kept once the finer ones are there: ' + kept);
  assert.ok(s3.rin === null || s3.rin === 1, 'the ray horizon starts at its ring again: ' + s3.rin);
  pass('the fine tiles came: no coarser tile is kept nearer than its ring, the ray horizon starts at its ring');
  // 4. a flight with the workers at work
  await ev(`WATCH.ever.clear(); WATCH.lost = 0; WATCH.x0 = -1e9; WATCH.back = 0; WATCH.worst = []; watch(); FLY.v = 208; FLY.left = ${D * 2}; 1`);
  await until('FLY.left <= 0', 'the flight', 600); await sleep(2000); await ev('watch(); 1');
  const s4 = await st(); console.log('after a flight with the workers at work', JSON.stringify(s4));
  assert.equal(s4.lost, 0, `no point lost its picture in a flight with the workers at work: ${s4.lost} of ${s4.ever} (sample: ${JSON.stringify(s4.worst)})`);
  pass(`a flight of ${D * 2} cells with ${s4.workers} workers at work: none of the watched points lost its picture`);
  const bad = errs; assert.equal(bad.length, 0, 'no error of the page: ' + bad.join(' | '));
  console.log('\nall ' + ok + ' passed');
} finally { await browser.close(); }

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
// 5. from the far levels to the near ones (reported again on build 548: the land was wiped before the near view of it was built): a
//    flight low over the land, where exact voxels are wanted, with the two finest far levels 1.5 s late: no point loses its picture
//    (a coarser tile waits for the finer tile or for the exact voxels of all its place, Land.covered down to fineReady);
// 6. down from high over the land (no exact voxels are wanted or drawn there, Land.aloft) to the ground: the 0.4 m level stands under
//    every tile until its exact voxels are all built and their meshes are in the groups (COV asks the group, not the column).
// 7. the binoculars (🔭) and back to the eyes: the size of a cell on the screen changes, so every ring grows about three times and
//    shrinks again, and each place passes to another level at once: no point loses its picture either way. (Reported on build 548: the
//    change from the far view to the near one wiped the land first. Up to build 557 (measured on 551): 11,866 of 12,726 points lost on the way out, 7,062
//    on the way back: the texture of the ray horizon changed its side and every tile of it was thrown away and asked for again,
//    RayFar.resize; the levels over the new top one went at once, Land.lodAbove);
// 8. the picture itself when that texture changes its side: the next frame is the same picture (0.1% of the pixels differ much;
//    5.7% on build 551, the far land gone).
// 9. the land left behind (found on build 568: a point 950 cells behind the player lost its picture in one flight of four): a tile
//    farther than its ring went at 2.6 of the ring whether or not a coarser tile of its place had come. With the mesh levels over the
//    finest one late by 832 cells of the flight no point loses its picture (it failed every time before); the tiles those tiles wait
//    for are asked as soon as the tiles ahead (owe in Land.lodPlan);
// 10. and the bound of what is kept is memory: with no coarser level at all the finest level keeps LODKEEP of its ring and no more.
// The lateness is counted on the clock of the flight (FLY.t), not on the wall: the same stretch of land on any machine.
// ZOOM=1 runs parts 7 and 8 alone, BACK=1 parts 9 and 10.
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
const SAME = .01;   // the share of the pixels that may differ much when the texture of the ray horizon changes its side (measured below)
const CODE = '014a961f120001411c780030a2098b0cc3080004000000000000000092c48b0180';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
// COV: is the land at (x, z) drawn. A mesh tile draws wherever it is taken in (a coarser one owns every quarter the finer level has
// not built, Land.drawPass), the exact voxels where the whole tile is built and their meshes are in a group (or join it at the next
// update of the land, before anything is drawn: gdirty); the ray horizon draws from the ring of its first level on (inside it from
// Land.rayIn on); in the ring of a level it reads that level's field, or where that is not loaded the next finer one or any coarser one (FS_RAY).
// WATCH: points of a grid fixed to the world; a point drawn once and still in view (0.9 of the view radius at the time it was first
// drawn and now) must stay drawn. lost: the points that did not, counted once each.
// In view: a point behind the horizon of the little planet, whatever stands on it (Land.hzPast, src/game/19_horizon.js), is hidden by the
// globe; its land is not drawn and since build 600 not made, so it is not watched until it comes over the horizon again.
const LIB = `window.COV = (x, z) => { const w = G.Walk.w, L = w.lods, RK = G.RayFar.on ? 3 : 99, top = w.lodTop(), d = Math.hypot(x - w.px, z - w.pz), nw = typeof w.rayIn === 'function', T = 32;
    if (!w.noX && w.fineReady(Math.floor(x / 64), Math.floor(z / 64))) { const gk = G.ckey(Math.floor(x / 32), Math.floor(z / 32)); return w.groups.has(gk) || w.gdirty.has(gk) ? 1 : 0; }
    const has = k => L[k].has(G.ckey(Math.floor(x / (T * (2 << k))), Math.floor(z / (T * (2 << k))))), up = typeof w.lodAbove === 'function';
    for (let k = 0; k < Math.min(RK, top + 1); k++) if (has(k)) return 1;
    if (top < RK || d < w.lodR(RK) * (nw ? w.rin : 1) || d > w.farR() + 40) return 0;
    let kd = RK; while (kd < top && d > w.lodR(kd + 1)) kd++;   /* the level of the ray horizon whose ring the place is in */
    if (has(kd)) return 1; if (!nw) return 0;
    if (kd > RK && has(kd - 1)) return 1;   /* the finer tiles of a place left behind */
    for (let j = kd + 1; j <= (up ? 7 : Math.min(top, kd + 1)); j++) if (has(j)) return 1;   /* a coarser tile kept in its place (up to build 557: of the next level only, and none over the top level) */
    return 0; };
  window.dif = (A, B) => { const a = A.px, b = B.px, n = A.w * A.h; let d = 0; for (let q = 0; q < n; q++) { const i = q * 4; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 120) d++; } return +(d / n).toFixed(4); };
  window.WHY = (x, z) => { const w = G.Walk.w, tx = Math.floor(x / 64), tz = Math.floor(z / 64), c = w.cols.get(G.ckey(Math.floor(x / 16), Math.floor(z / 16))); let cs = '';
    for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { const q = w.cols.get(G.ckey(tx * 4 + i, tz * 4 + k));
    cs += !q ? '-' : q.ready ? (q.mesh ? 'R' : 'r') : q.todo ? 't' : q.mesh ? 'm' : '.';
    } return (w.noX ? 'X' : '') + (w.fineReady(tx, tz) ? 'fine' : 'part') + ' ' + cs + (w.groups.has(G.ckey(Math.floor(x / 32), Math.floor(z / 32))) ? ' group' : ' nogroup') + ' col ' + (c ? (c.ready ? 'ready' : 'not') + (c.mesh ? '+mesh' : '') : 'none') + ' L ' + w.lods.slice(0, 4).map((m, k) => m.has(G.ckey(Math.floor(x / (64 << k)), Math.floor(z / (64 << k)))) ? k : '_').join('');
    };
  window.WATCH = { log: [], byD: [], ever: new Map(), lost: 0, back: 0, x0: -1e9, n: 0, worst: [], on: 0 };
  window.watch = () => { const l0 = WATCH.lost; watch1(); if (WATCH.lost > l0 && WATCH.log.length < 40) { const w = G.Walk.w;
    WATCH.log.push([WATCH.n, Math.round(w.lodC), w.lodTop(), +(w.rin || 0).toFixed(2), WATCH.lost - l0, WATCH.byD.join(' ')]); } };
    window.HID = (x, z) => { const w = G.Walk.w, d = Math.hypot(x - w.px, z - w.pz); return typeof w.hzPast === 'function' && w.hzPast(d, d); };
    window.watch1 = () => { const W = WATCH, w = G.Walk.w, R = w.farR() * .9, G0 = 96, px = w.px, pz = w.pz, a0 = Math.floor((px - R) / G0), a1 = Math.ceil((px + R) / G0), b0 = Math.floor((pz - R) / G0), b1 = Math.ceil((pz + R) / G0);
    W.n++;
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const x = a * G0 + 48, z = b * G0 + 48; if (Math.hypot(x - px, z - pz) > R) continue; if (HID(x, z)) { W.ever.delete(a + ',' + b); continue; } const key = a + ',' + b, e = W.ever.get(key), c = COV(x, z);
      if (c) { if (e === undefined) W.ever.set(key, 1); } else if (e === 1) { W.ever.set(key, 2); if (x < W.x0) { W.back++; continue; } W.lost++; { const b = Math.floor(Math.hypot(x - px, z - pz) / 500); W.byD[b] = (W.byD[b] | 0) + 1; } if (W.worst.length < 6) W.worst.push([Math.round(x - px), Math.round(z - pz), W.n, WHY(x, z)]); } }
    for (const [key, e] of W.ever) { const q = key.split(','), x = q[0] * G0 + 48, z = q[1] * G0 + 48; if (Math.hypot(x - px, z - pz) > R) W.ever.delete(key); } };
  window.FLY = { v: 0, y: 190, left: 0, t: 0, dir: 1 };
  { const W = G.Walk, f = W.update; W.update = function (dt) { const p = W.p; FLY.t += Math.min(dt, .05); if (FLY.left > 0) { const s = Math.min(FLY.left, FLY.v * Math.min(dt, .05)); p.x += s * FLY.dir; FLY.left -= s; } p.y = FLY.y; p.vy = 0; const r = f.apply(this, arguments); if (WATCH.on && W.w && !(WATCH.t = (WATCH.t | 0) + 1 & 3)) watch(); return r; }; }
  window.farSt = () => { const w = G.Walk.w; return { x: Math.round(w.px), lodC: Math.round(w.lodC), far: Math.round(w.farR()), ring: Math.round(w.lodR(3)), top: w.lodTop(), todo: w.ltodo.length, loc: w.lloc.length, out: w.lpend.size, ready: w.lready.length, idle: !!w._idle, lods: w.lods.map(m => m.size).join(','), rin: w.rin === undefined ? null : +w.rin.toFixed(3), workers: G.LodPool.ws.length,
    ever: WATCH.ever.size, byD: Array.from(WATCH.byD, v => v | 0).join(' '), lost: WATCH.lost, back: WATCH.back, worst: WATCH.worst }; };
  window.SETTLED = () => { const s = farSt(), w = G.Walk.w; return !s.todo && !s.loc && !s.out && !s.ready && s.idle; };
  /* the mesh level next to the ray horizon is held back: no worker and no kept tile gives one of its tiles sooner than LATE ms after it was first asked for (on = 2: never). ONE CLOCK: the ms are those of the flight (FLY.t, the time the game steps by), so a tile is late by the same stretch of the flight on a fast machine and a slow one */
  window.LATE = 1500; window.ASKED = new Map();
  window.late = (on, id) => { if (on === 2) return true; const n = FLY.t * 1000; let t = ASKED.get(id); if (t === undefined) ASKED.set(id, t = n); return n - t < LATE; };
  window.HOLDK = [2]; window.hold = on => { const P = G.LodPool, F = G.FarCache; if (!P.send0) { P.send0 = P.send; F.kept0 = F.kept; } P.send = on ? function (L, t, id, p) { return HOLDK.includes(t[0]) && late(on, id) ? 0 : P.send0.call(P, L, t, id, p); } : P.send0; F.kept = on ? function (L, t) { return HOLDK.includes(t[0]) ? false : F.kept0.call(F, L, t); } : F.kept0; return 1; };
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
  const reset = `WATCH.ever.clear(); WATCH.lost = 0; WATCH.x0 = -1e9; WATCH.back = 0; WATCH.worst = []; WATCH.byD = []; WATCH.log = []; ASKED.clear();`;
  if (!process.env.ZOOM) {   // (ZOOM=1: part 7 alone)
  const D = Math.round(s0.ring * 1.5);
  if (!process.env.BACK) {   // (BACK=1: parts 9 and 10 alone)
  // 1. a flight with the mesh levels held back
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
  if (!process.env.SOFT) assert.ok(diff < LIMIT, `the picture with the coarse land standing in is near the final one: ${(diff * 100).toFixed(1)}% of the ground's pixels far apart (at most ${LIMIT * 100}%)`);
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
  if (!process.env.SOFT) assert.equal(s4.lost, 0, `no point lost its picture in a flight with the workers at work: ${s4.lost} of ${s4.ever} (sample: ${JSON.stringify(s4.worst)})`);
  pass(`a flight of ${D * 2} cells with ${s4.workers} workers at work: none of the watched points lost its picture`);
  } else { await ev('G.Walk.p.x = 6048; 1'); await sleep(3000); }   // (where part 4 ends: the land west of the start is as high as the flight)
  // 9. the land left behind: the two mesh levels over the finest one 8 s of the flight late (832 cells: the workers busy ahead)
  await until('SETTLED()', 'the land before the flight away', 1200);
  // (back over the land of the flight before: the way on is shut by a mountain higher than the flight)
  await ev(`${reset} window.X4 = G.Walk.p.x; G.Walk.p.yaw = -Math.PI / 2; FLY.dir = -1; HOLDK = [1, 2]; LATE = 8000; hold(1); watch(); FLY.v = 104; FLY.left = 1500; 1`);
  await until('FLY.left <= 0', 'the flight away', 900); await ev('watch(); 1');
  const s9 = await st(), x9 = await ev('X4 - G.Walk.p.x'), k9 = await ev('JSON.stringify(G.Walk.w.lkeep || null)'); console.log('after a flight with the land behind late', JSON.stringify(s9), 'kept past their rings by level', k9);
  if (s9.lost) console.log('  when:', await ev('WATCH.log.map(l => l.join(" | ")).join("\\n")'));
  assert.ok(s9.ever > 300 && x9 > 1400, 'the land was watched and flown over: ' + s9.ever + ' points, ' + x9 + ' cells');
  if (!process.env.SOFT) assert.equal(s9.lost, 0, `left behind: no point that was drawn and is still in view lost its picture: ${s9.lost} of ${s9.ever} did (dx, dz from the player, sample: ${JSON.stringify(s9.worst)})`);
  pass(`left behind: a flight of 1500 cells with the coarser mesh levels 832 cells late: none of ${s9.ever} watched points lost its picture`);
  if (process.env.SHOT) {   // (the look back at the land left behind, the late levels kept away meanwhile)
    await ev('hold(2); G.Walk.p.yaw = Math.PI / 2; G.Walk.p.pitch = -.42; FLY.y = 520; 1'); await sleep(600); await ev(DRAW); await sleep(2500); fs.mkdirSync(process.env.SHOT, { recursive: true });
    await page.screenshot({ path: path.join(process.env.SHOT, 'behind.png') }); await ev(NODRAW); await ev('G.Walk.p.yaw = -Math.PI / 2; G.Walk.p.pitch = -.3; FLY.y = 190; 1');
  }
  // 10. and what is kept is bounded: no coarser level is there or comes at all (those tiles are let go here), the flight goes on, the finest level keeps no more than LODKEEP of its ring
  await ev(`(() => { const w = G.Walk.w; HOLDK = [1, 2, 3]; hold(2); for (const k of HOLDK) { for (const l of w.lods[k].values()) l.mesh.free(); w.lods[k].clear(); } w.lplan = null; FLY.left = 2500; return 1; })()`); await until('FLY.left <= 0', 'the flight on', 900); await ev('G.Walk.w.lplan = null; 1'); await sleep(1500);
  const b10 = JSON.parse(await ev(`(() => { const w = G.Walk.w, rout = w.lodR(1), lim = rout * 1.3 + 32; let n = 0, all = 0; for (const l of w.lods[0].values()) { all++; if (Math.hypot(Math.max(l.x0 - w.px, 0, w.px - l.x1), Math.max(l.z0 - w.pz, 0, w.pz - l.z1)) > lim) n++; } return JSON.stringify({ n, all, cap: Math.ceil(2 * Math.PI * rout * rout / 4096), keep: w.lkeep }); })()`));
  console.log('after a flight with no coarser level at all: tiles of the finest level past their ring', JSON.stringify(b10));
  if (!process.env.SOFT) assert.ok(b10.n > b10.cap * .5 && b10.n <= b10.cap, `the finest level keeps its tiles past the ring up to the bound and no more: ${b10.n} kept, bound ${b10.cap}`);
  pass(`no coarser level at all: the finest level keeps ${b10.n} tiles past its ring (the bound ${b10.cap}, ${b10.all} tiles in all)`);
  await ev('hold(0); HOLDK = [2]; LATE = 1500; FLY.dir = 1; G.Walk.p.yaw = Math.PI / 2; G.Walk.p.x = X4; G.Walk.w.lplan = null; 1'); await sleep(2000);
  if (!process.env.BACK) {
  // 5. from the far levels to the near ones: the two finest far levels 1.5 s late on a flight low over the land (exact voxels wanted)
  await until('SETTLED()', 'the land before the low flight', 1200);
  await ev(`${reset} HOLDK = [0, 1]; hold(1); watch(); FLY.v = 104; FLY.left = ${D}; 1`);
  await until('FLY.left <= 0', 'the low flight', 600); await sleep(1000); await ev('watch(); 1');
  const s5 = await st(), x5 = await ev('!!G.Walk.w.noX'); console.log('after a low flight, the two finest far levels held back', JSON.stringify(s5));
  assert.equal(x5, false, 'the flight was low enough for exact voxels to be wanted');
  assert.ok(s5.ever > 300, 'the land was watched: ' + s5.ever + ' points');
  if (!process.env.SOFT) assert.equal(s5.lost, 0, `far to near: no point that was drawn and is still in view lost its picture: ${s5.lost} of ${s5.ever} did (sample: ${JSON.stringify(s5.worst)})`);
  pass(`far to near: a flight of ${D} cells low over the land with the two finest far levels 1.5 s late: none of ${s5.ever} watched points lost its picture`);
  // 6. down from high over the land (no exact voxels wanted or drawn there) to the ground: the far levels stand until the exact voxels of each tile are built
  await ev('hold(0); HOLDK = [2]; G.Walk.w.lplan = null; FLY.y = 700; 1'); await sleep(2000); await until('SETTLED() && !!G.Walk.w.noX', 'the land seen from high up', 1200);
  const gy = await ev('(() => { const w = G.Walk.w, p = G.Walk.p; return Math.round(Math.max(w.T.at(p.x, p.z), 0)); })()');
  await ev(`${reset} watch(); FLY.y = ${gy + 30}; 1`);
  let part = 0; for (let i = 0; i < 400; i++) { const q = await ev('(() => { const w = G.Walk.w; let n = 0, f = 0; for (const t of w.want) { n++; if (w.fineReady(t[0], t[1])) f++; } return [f, n, !!w.noX]; })()'); if (!q[2] && q[0] > 0 && q[0] < q[1]) part++; if (!q[2] && q[1] > 0 && q[0] === q[1]) break; await sleep(50); }
  await until('SETTLED()', 'the land on the ground', 1200); await ev('watch(); 1');
  const s6 = await st(); console.log('down from high up to the ground', JSON.stringify(s6), 'looks with the exact voxels partly built', part);
  assert.ok(s6.ever > 300, 'the land was watched: ' + s6.ever + ' points');
  assert.equal(s6.lost, 0, `down to the ground: no point lost its picture while the exact voxels were built: ${s6.lost} of ${s6.ever} (sample: ${JSON.stringify(s6.worst)})`);
  pass(`down from high over the land to the ground: none of ${s6.ever} watched points lost its picture while the exact voxels took over`);
  } }
  if (process.env.BACK) { console.log('\nall ' + ok + ' passed (parts 9 and 10)'); process.exitCode = 0; } else {
  // 7. the binoculars and back: the rings of all the levels grow and shrink at once
  await ev(`FLY.y = 190; WATCH.on = 1; 1`); await sleep(1500); await until('SETTLED()', 'the land before the binoculars', 1200);
  const c0 = (await st()).lodC, calm = async what => { let c = -1; for (let i = 0; i < 240; i++) { const n = await ev('G.Walk.w.lodC'); if (Math.abs(n - c) < .5 && await ev('SETTLED()')) return; c = n; await sleep(500); } throw new Error('timed out: ' + what + ' ' + JSON.stringify(await st())); };
  await ev(`${reset} watch(); G.Walk.setZoom(-1); 1`); await calm('the land through the binoculars'); await ev('watch(); 1');
  const s7 = await st(); console.log('through the binoculars', JSON.stringify(s7)); if (s7.lost) console.log('  when (look, cell size, top level, ray from, lost, lost by 500 cells of distance):', await ev('WATCH.log.map(l => l.join(" | ")).join("\\n")'));
  assert.ok(s7.lodC > c0 * 1.5, `the binoculars push the rings out: ${c0} → ${s7.lodC} cells`);
  if (!process.env.SOFT) assert.equal(s7.lost, 0, `to the binoculars: no point lost its picture while the rings grew: ${s7.lost} of ${s7.ever} (sample: ${JSON.stringify(s7.worst)})`);
  await ev(`${reset} watch(); G.Walk.setZoom(0); 1`); await calm('the land with the eyes again'); await ev('watch(); 1');
  const s8 = await st(); console.log('back to the eyes', JSON.stringify(s8));
  assert.ok(s8.lodC < s7.lodC / 1.5, `the eyes pull the rings back in: ${s7.lodC} → ${s8.lodC} cells`);
  if (!process.env.SOFT) assert.equal(s8.lost, 0, `back from the binoculars: no point lost its picture while the rings shrank: ${s8.lost} of ${s8.ever} (sample: ${JSON.stringify(s8.worst)})`);
  pass(`the binoculars and back (rings ${c0} → ${s7.lodC} → ${s8.lodC} cells): none of the watched points lost its picture (lost on the way out ${s7.lost}, on the way back ${s8.lost})`);
  // 8. the picture when the texture of the ray horizon changes its side (what the binoculars and the frame-rate controller do on the way)
  await ev(`(() => { const p = G.Walk.p; p.yaw = Math.PI / 2; p.pitch = -.2; FLY.y = 400; return 1; })()`); await sleep(1500); await until('SETTLED()', 'the land for the picture', 1200);
  await ev(DRAW); await sleep(1500); await ev('window.P1 = snap(); 1'); await sleep(500); await ev('window.P1 = snap(); 1');
  if (process.env.SHOT) { fs.mkdirSync(process.env.SHOT, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOT, 'side-before.png') }); }
  const rs0 = await ev('G.RayFar.rs'), rs1 = rs0 === 512 ? 1024 : 512;
  await ev(`G.RayFar.need0 = G.RayFar.need; G.RayFar.need = () => ${rs1}; window.P2 = snap(); 1`); const rsA = await ev('G.RayFar.rs');
  if (process.env.SHOT) await page.screenshot({ path: path.join(process.env.SHOT, 'side-changed.png') });
  await ev(`G.RayFar.need = () => ${rs0}; window.P3 = snap(); G.RayFar.need = G.RayFar.need0; 1`); const rsB = await ev('G.RayFar.rs');
  const d2 = await ev('dif(P1, P2)'), d3 = await ev('dif(P1, P3)'); await ev(NODRAW);
  console.log(`the picture after the side of the texture changed ${rs0} → ${rsA} → ${rsB}: pixels far from the picture before`, d2, d3, 'tiles moved', await ev('G.RayFar.moved | 0'), 'pushed out', await ev('G.RayFar.pushed | 0'));
  assert.ok(rsA === rs1 && rsB === rs0, `the side of the texture changed: ${rs0} → ${rsA} → ${rsB}`);
  if (!process.env.SOFT) assert.ok(d2 < SAME && d3 < SAME, `the picture stays when the texture of the ray horizon changes its side: ${(d2 * 100).toFixed(1)}% and ${(d3 * 100).toFixed(1)}% of the pixels differ much (at most ${SAME * 100}%)`);
  pass(`the side of the ray horizon's texture ${rs0} → ${rsA} → ${rsB}: the picture stays (${(d2 * 100).toFixed(1)}% and ${(d3 * 100).toFixed(1)}% of the pixels differ much)`);
  console.log('\nall ' + ok + ' passed'); }
  const bad = errs; assert.equal(bad.length, 0, 'no error of the page: ' + bad.join(' | '));
} finally { await browser.close(); }

// Does the near detail (exact voxels: tall grass, flowers, small plants) keep up in front of a fast player, and where does the time go?
// node tools/drive.prof.mjs [html]   (html: best a MINIFY=0 build, so the CPU profile has readable names; default index.html)
// Env: SEED (20261129), SPEEDS (cells/s, comma list, default "50,90,300": a car, a sport car on nitro, a plane low over the land),
//      SEC (seconds per run, 10), UP (cells above the ground, 8), LODC (force the far-level constant, e.g. 560 for a 1600 px tall
//      screen; default: what the headless screen gives), OUT (/tmp/driveprof), NOWORK=1, NODRAW=1 (draws only counted), PRE (JS run first),
//      SHOT=1 (a picture at the end of each run, OUT.v<speed>.png: the land is stopped and drawn as it was; best with NODRAW=1),
//      X0, Z0 (where the first lane starts, -600 and -400).
// The player is carried along a straight line at the given speed in real time (every animation frame, like a car would be) while the game
// runs as usual. Every frame it measures how far ahead the exact voxels reach: along the heading and on rays ±15° and ±30° beside it
// (the middle of the view), the nearest place where the land is not drawn with exact voxels although they are wanted there (inside the
// exact ring the 0.4 m far level shows instead: no grass, no flowers). It prints that reach (p5 / p50 and the share of frames under
// 20 m and 40 m), the main thread's busy time per frame split into stages, and what the worker threads did.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = process.argv[2] || path.join(ROOT, 'index.html'), seed = +(process.env.SEED || 20261129), SEC = +(process.env.SEC || 10), OUT = process.env.OUT || '/tmp/driveprof';
const SPEEDS = (process.env.SPEEDS || '50,90,300').split(',').map(Number), UP = +(process.env.UP || 8), LODC = +(process.env.LODC || 0);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=1180,820'] });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 820 });
page.on('pageerror', e => console.log('[pageerror]', e.stack || e.message));
page.on('console', m => { const t = m.text(); if (/^\[prof\]/.test(t)) console.log(t); });
page.on('console', m => { const t = m.text(); if (/^\[prof\]/.test(t)) console.log(t); });
await page.evaluateOnNewDocument(nw => { localStorage.setItem('hsh.lang', '"en"'); if (nw) localStorage.setItem('hsh.nowork', '1'); }, !!process.env.NOWORK);
await page.goto('file://' + html);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (js, n = 2400) => { for (let i = 0; i < n; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(250); } throw new Error('gave up: ' + js); };
await sleep(3000); await until('!!(G.UIStart && G.UIStart.demo)');
await page.evaluate(s => G.UIStart.setSeed(s), seed);
await sleep(6000); await until('G.Lib.done && G.Lib.loaded >= G.Lib.total');
await page.evaluate(() => G.Game.play()); await until('!!G.Walk.w');
await sleep(4000);
await page.evaluate(nd => {
  const gl = document.querySelector('canvas').getContext('webgl2'), C = window.GLC = { d: 0, t: 0, fd: 0, ft: 0, fn: 0, nd };
  const w = (k, f) => { const o = gl[k].bind(gl); gl[k] = (...a) => { C.d++; C.t += f(a); if (!C.nd) o(...a); }; };
  w('drawArraysInstanced', a => (a[2] - 2) * a[3]); w('drawElementsInstanced', a => a[1] / 3 * a[4]); w('drawArrays', a => a[2] / 3); w('drawElements', a => a[1] / 3);
  const raf = () => { if (C.d) { C.fd += C.d; C.ft += C.t; C.fn++; } C.d = C.t = 0; requestAnimationFrame(raf); }; requestAnimationFrame(raf);
  window.ND = nd;
}, !!process.env.NODRAW);
await page.evaluate(L => {
  const P = window.PROF = { self: {}, tot: {}, n: {}, stack: [] };
  const wrap = (o, k, lab) => { const f = o[k]; if (typeof f !== 'function' || f.__p) return; const g = function (...a) { const t0 = performance.now(); P.stack.push(0); try { return f.apply(this, a); } finally { const d = performance.now() - t0, inner = P.stack.pop(); P.tot[lab] = (P.tot[lab] || 0) + d; P.self[lab] = (P.self[lab] || 0) + d - inner; P.n[lab] = (P.n[lab] || 0) + 1; if (P.stack.length) P.stack[P.stack.length - 1] += d; } }; g.__p = 1; o[k] = g; };
  P.wrap = wrap;
  const W = G.Walk, w = W.w, LP = Object.getPrototypeOf(w);
  wrap(W, 'draw', 'frame (rest)'); wrap(W, 'update', 'walk.update (sim)'); wrap(W, 'scene', 'render: Walk.scene'); wrap(W, 'casters', 'render: shadow casters');
  for (const k of ['lightTick', 'remesh', 'lodPlan', 'lodPump', 'lodTile', 'lodOne', 'lodFeed', 'extra', 'populate', 'trim', 'modPump', 'gen', 'meshChunk', 'buildGroup', 'drawPass', 'gotGen', 'gtest', 'cool']) wrap(LP, k, 'land.' + k);
  wrap(LP, 'update', 'land.update (rest)');
  const lv = w.lv; if (lv) { const VP = Object.getPrototypeOf(lv); wrap(VP, 'begin', 'light.begin'); wrap(VP, 'tick', 'light.tick'); }
  wrap(G.Shadow, 'update', 'shadow.update'); wrap(G.Minimap, 'tick', 'minimap.tick'); wrap(G.Sea, 'tick', 'sea.tick'); wrap(G.Stock, 'tick', 'stock.tick');
  for (const k of ['send', 'done', 'gen']) wrap(G.LodPool, k, 'pool.' + k);
  if (L) { const up = LP.update; LP.update = function (...a) { this.lodC = L; return up.apply(this, a); }; }
  // how far ahead exact voxels are drawn: the nearest wanted-but-not-drawn place on five rays in the middle of the view
  P.reach = () => {
    const w = G.Walk.w, p = G.Walk.p, r0 = w.lodR(0), dir = P.dir, out = [];
    for (const a of [0, -.26, .26, -.52, .52]) {
      const c = Math.cos(a), s = Math.sin(a), dx = dir[0] * c - dir[1] * s, dz = dir[0] * s + dir[1] * c; let d = 0;
      for (; d < 600; d += 4) {
        const x = p.x + dx * d, z = p.z + dz * d, tx = Math.floor(x / 64), tz = Math.floor(z / 64);
        const ring = Math.max(Math.abs(tx - Math.floor(p.x / 64)), Math.abs(tz - Math.floor(p.z / 64))) <= 1 || (w.xt || []).some(t => t[0] === tx && t[1] === tz);   // wanted: the 3×3 or the exact ring's list
        if (!ring) { d = 600; break; }   // the end of the ring: beyond it the far level is meant to be there
        if (!w.fineReady(tx, tz)) break;
      }
      out.push(d);
    }
    return out;
  };
  P.reset = () => { P.self = {}; P.tot = {}; P.n = {}; P.frames = 0; P.ft = []; P.lt = 0; P.rs = []; P.ends = []; const C = window.GLC; C.fd = C.ft = C.fn = 0; };
  P.reset();
  const raf = t => { if (P.lt) P.ft.push(t - P.lt); P.lt = t; P.frames++; requestAnimationFrame(raf); }; requestAnimationFrame(raf);
}, LODC);
if (process.env.PRE) await page.evaluate(process.env.PRE);
const cdp = await page.createCDPSession();
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 });
const wks = [];
for (const wk of page.workers()) { try { const c = wk.client; await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 500 }); wks.push(c); } catch (e) { console.log('worker attach', e.message); } }
console.log('workers profiled:', wks.length);
const report = {};
let lane = 0;
for (const v of SPEEDS) {
  // each run on a lane of its own (fresh land in front), along +x, settled first at its start
  const z = process.env.Z0 ? +process.env.Z0 - 700 * lane++ : -400 - 700 * lane++, x0 = process.env.X0 ? +process.env.X0 : -600;
  await page.evaluate((x, z, up) => { const W = G.Walk, p = W.p; if (W.ride) G.Drive.exit(true); p.fly = true; p.x = x; p.z = z; p.y = W.w.T.at(x, z) + up; p.yaw = Math.PI / 2; p.pitch = -.15; p.vy = 0; window.PROF.dir = [1, 0]; }, x0, z, UP);
  await until('G.Walk.w._idle', 400).catch(() => console.log('(start not idle)'));
  await sleep(3000);
  await page.evaluate((v, up) => {
    const P = window.PROF, W = G.Walk; let lt = 0;
    P.mv = t => { if (!P.mv) return; const p = W.p; if (lt) { const dt = Math.min(.1, (t - lt) / 1000); p.x += v * dt; p.y = W.w.T.at(p.x, p.z) + up; p.yaw = Math.PI / 2; p.vy = 0; const r = P.reach(); P.rs.push(Math.min(...r)); P.ends.push(r); } lt = t; requestAnimationFrame(P.mv); };
    requestAnimationFrame(P.mv); P.reset(); P.x0 = W.p.x; P.g0 = { here: G.GENW ? G.GENW.here : 0 };
  }, v, UP);
  await cdp.send('Profiler.start'); for (const c of wks) await c.send('Profiler.start').catch(() => {});
  const T0 = Date.now(); await sleep(SEC * 1000); const wall = Date.now() - T0;
  const { profile } = await cdp.send('Profiler.stop'); const wp = []; for (const c of wks) wp.push(await c.send('Profiler.stop').then(r => r.profile).catch(() => null));
  const st = await page.evaluate(() => { const P = window.PROF; P.mv = null; const ft = P.ft.slice().sort((a, b) => a - b), rs = P.rs.slice().sort((a, b) => a - b), W = G.Walk.w;
    return { frames: P.frames, self: P.self, n: P.n, p50: ft[ft.length >> 1], p95: ft[Math.floor(ft.length * .95)], max: ft[ft.length - 1], dist: G.Walk.p.x - P.x0,
      r5: rs[Math.floor(rs.length * .05)], r50: rs[rs.length >> 1], u100: rs.filter(r => r < 100).length / rs.length, u200: rs.filter(r => r < 200).length / rs.length, rmin: rs[0],
      cols: W.cols.size, lods: W.lods.map(m => m.size), queue: W.queue.length, dirty: W.dirty.size, gpend: W.gpend.size, gwait: W.gwait.size, xt: (W.xt || []).length, lpend: W.lpend.size, ltodo: W.ltodo.length,
      draws: GLC.fd / Math.max(1, GLC.fn), tris: GLC.ft / Math.max(1, GLC.fn), lodC: W.lodC, r0: W.lodR(0), pool: G.LodPool.ok ? G.LodPool.ws.length : -1, genN: W.genN, genMs: W.genMs, lodAvg: G.LodPool.ms / Math.max(1, G.LodPool.cnt), here: G.GENW ? G.GENW.here : -1, vs: W.vs || 0 }; });
  // SHOT: the land stops right here (no more loading), drawing comes back on, and the picture shows what was ready at that moment
  if (process.env.SHOT) { await page.evaluate(() => { window.PROF.mv = null; const W = G.Walk.w; W._upd = W.update; W.update = () => {}; GLC.nd = false; }); await sleep(30000); await page.screenshot({ path: `${OUT}.v${v}.png` }); await page.evaluate(() => { const W = G.Walk.w; W.update = W._upd; delete W._upd; GLC.nd = !!window.ND; }); }
  fs.writeFileSync(`${OUT}.v${v}.cpuprofile`, JSON.stringify(profile));
  const top = prof => { const byId = new Map(), self = new Map(); let tot = 0; for (const n of prof.nodes) byId.set(n.id, n); const dt = prof.timeDeltas; for (let i = 0; i < prof.samples.length; i++) { const n = byId.get(prof.samples[i]), d = (dt[i + 1] ?? 0) / 1000; const cf = n.callFrame, k = `${cf.functionName || '(anon)'}:${cf.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + d); tot += d; } return { tot, list: [...self].sort((a, b) => b[1] - a[1]) }; };
  const m = top(profile), idle = m.list.filter(([k]) => /^\(idle\)/.test(k)).reduce((a, b) => a + b[1], 0);
  const out = [], M = c => (c / 5).toFixed(0) + ' m';
  out.push(`\n=== ${v} cells/s (${(v / 5).toFixed(0)} m/s): ${wall} ms wall, ${st.frames} frames (${(st.frames / wall * 1000).toFixed(1)} fps), frame p50 ${st.p50?.toFixed(0)} p95 ${st.p95?.toFixed(0)} max ${st.max?.toFixed(0)} ms; main busy ${(m.tot - idle).toFixed(0)} ms of ${m.tot.toFixed(0)}; moved ${M(st.dist)}`);
  out.push(`   exact voxels ahead: p5 ${M(st.r5)}, p50 ${M(st.r50)}, min ${M(st.rmin)}; frames under 20 m ${(st.u100 * 100).toFixed(0)}%, under 40 m ${(st.u200 * 100).toFixed(0)}%  (ring r0 ${M(st.r0)}, lodC ${st.lodC.toFixed(0)}, 600 = the whole ring is there)`);
  out.push(`   cols ${st.cols} queue ${st.queue} dirty ${st.dirty} gpend ${st.gpend} gwait ${st.gwait} xt ${st.xt} | far: lods ${st.lods.join('/')} pend ${st.lpend} todo ${st.ltodo} | pool ${st.pool}, far tile ${st.lodAvg.toFixed(0)} ms, column ${(st.genMs / Math.max(1, st.genN)).toFixed(1)} ms, made on page ${st.here} | ${st.draws.toFixed(0)} draws, ${(st.tris / 1e6).toFixed(2)} M tris`);
  const fr = Math.max(1, st.frames);
  for (const [k, val] of Object.entries(st.self).sort((a, b) => b[1] - a[1])) if (val > 1) out.push(`   ${k.padEnd(28)} ${val.toFixed(0).padStart(6)} ms  ${(val / fr).toFixed(2).padStart(7)} ms/frame  ${String(st.n[k]).padStart(6)} calls`);
  out.push('   -- main thread top self (CPU profile) --');
  for (const [k, val] of m.list.slice(0, 18)) out.push(`   ${k.slice(0, 50).padEnd(50)} ${val.toFixed(0).padStart(6)} ms`);
  let wt = 0; const wl = new Map(); for (const p of wp) if (p) { const r = top(p); for (const [k, val] of r.list) { if (/^\(idle\)|^\(program\)/.test(k)) continue; wt += val; wl.set(k, (wl.get(k) || 0) + val); } }
  out.push(`   -- workers: ${wt.toFixed(0)} ms busy in total over ${wp.filter(Boolean).length} workers (${(wt / wall * 100).toFixed(0)}% of one core) --`);
  for (const [k, val] of [...wl].sort((a, b) => b[1] - a[1]).slice(0, 12)) out.push(`   ${k.slice(0, 50).padEnd(50)} ${val.toFixed(0).padStart(6)} ms`);
  console.log(out.join('\n')); report[v] = { st, wall, busy: m.tot - idle, top: m.list.slice(0, 40), workers: wt, wtop: [...wl].sort((a, b) => b[1] - a[1]).slice(0, 30) };
}
fs.writeFileSync(OUT + '.json', JSON.stringify(report, null, 1));
await browser.close();

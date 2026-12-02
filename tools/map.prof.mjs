// Where the time goes while the big map is panned and zoomed fast (73_minimap_big.js).
// node tools/map.prof.mjs [html]   (html: best a MINIFY=0 build, so the CPU profile has readable names; default index.html)
// Env: SEED (20261129), SCEN (comma list of scenario names, default all), SEC (seconds per scenario, 8), OUT (/tmp/mapprof), NOWORK=1,
//      PRE (JS run in the page first; it may set window.PROF_MARK(name), called as a scenario starts, and PROF_END(), whose text is printed with it).
// For every scenario it prints frames, the main thread's busy time per frame split into stages (own time of wrapped functions,
// nested ones subtracted), the top functions of a CPU profile of the main thread, and the CPU time of the worker threads.
// Software WebGL (swiftshader) runs in the GPU process: its cost is not in these numbers; only the JS that issues the draws is.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = process.argv[2] || path.join(ROOT, 'index.html'), seed = +(process.env.SEED || 20261129), SEC = +(process.env.SEC || 8), OUT = process.env.OUT || '/tmp/mapprof';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=1180,820'] });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 820 });
page.on('pageerror', e => console.log('[pageerror]', e.stack || e.message));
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
// triangles and draws per frame, instanced ones included; NODRAW=1 turns the draws into counters only (the CPU side at a real frame rate:
// software WebGL would otherwise take seconds per frame and hide everything else)
await page.evaluate(nd => {
  const gl = document.querySelector('canvas').getContext('webgl2'), C = window.GLC = { d: 0, t: 0, fd: 0, ft: 0, fn: 0 };
  const w = (k, f) => { const o = gl[k].bind(gl); gl[k] = (...a) => { C.d++; C.t += f(a); if (!nd) o(...a); }; };
  w('drawArraysInstanced', a => (a[2] - 2) * a[3]); w('drawElementsInstanced', a => a[1] / 3 * a[4]); w('drawArrays', a => a[2] / 3); w('drawElements', a => a[1] / 3);
  const raf = () => { if (C.d) { C.fd += C.d; C.ft += C.t; C.fn++; } C.d = C.t = 0; requestAnimationFrame(raf); }; requestAnimationFrame(raf);
}, !!process.env.NODRAW);
// the stage clocks: each wrapped function adds its own time (minus wrapped calls inside it) to its label
await page.evaluate(() => {
  const P = window.PROF = { self: {}, tot: {}, n: {}, stack: [] };
  const wrap = (o, k, lab) => { const f = o[k]; if (typeof f !== 'function' || f.__p) return; const g = function (...a) { const t0 = performance.now(); P.stack.push(0); try { return f.apply(this, a); } finally { const d = performance.now() - t0, inner = P.stack.pop(); P.tot[lab] = (P.tot[lab] || 0) + d; P.self[lab] = (P.self[lab] || 0) + d - inner; P.n[lab] = (P.n[lab] || 0) + 1; if (P.stack.length) P.stack[P.stack.length - 1] += d; } }; g.__p = 1; o[k] = g; };
  P.wrap = wrap;
  const W = G.Walk, w = W.w, L = Object.getPrototypeOf(w);
  wrap(W, 'draw', 'frame (rest)'); wrap(W, 'update', 'walk.update (sim)'); wrap(W, 'scene', 'render: Walk.scene'); wrap(W, 'casters', 'render: shadow casters');
  for (const k of ['update', 'lightTick', 'remesh', 'lodPlan', 'lodPump', 'lodTile', 'lodOne', 'lodFeed', 'extra', 'populate', 'trim', 'modPump', 'gen', 'meshChunk', 'buildGroup', 'drawPass']) wrap(L, k, 'land.' + k);
  wrap(L, 'update', 'land.update (rest)');
  const lv = w.lv; if (lv) { const LP = Object.getPrototypeOf(lv); wrap(LP, 'begin', 'light.begin'); wrap(LP, 'tick', 'light.tick'); }
  for (const k of ['tick', 'sample', 'compose', 'roads', 'plans', 'drawRoads', 'over', 'draw3d', 'under', 'roof', 'focus', 'level', 'place', 'marks']) wrap(G.BigMap, k, 'map.' + k);
  wrap(G.Shadow, 'update', 'shadow.update'); wrap(G.Minimap, 'tick', 'minimap.tick'); wrap(G.Navi, 'tick', 'navi.tick'); wrap(G.Sea, 'tick', 'sea.tick'); wrap(G.Stock, 'tick', 'stock.tick');
  for (const k of ['plan', 'cell']) wrap(G.Settle, k, 'settle.' + k);
  for (const k of ['list', 'paths', 'own']) wrap(G.Roads, k, 'roads.' + k);
  for (const k of ['send', 'done']) wrap(G.LodPool, k, 'pool.' + k);
  P.reset = () => { P.self = {}; P.tot = {}; P.n = {}; P.frames = 0; P.ft = []; P.lt = 0; const C = window.GLC; C.fd = C.ft = C.fn = 0; };
  P.reset();
  const raf = t => { if (P.lt) P.ft.push(t - P.lt); P.lt = t; P.frames++; requestAnimationFrame(raf); }; requestAnimationFrame(raf);
});
// the map opens where the player stands; each scenario moves it like fingers would, every animation frame
const SCEN = {
  // a fast drag across a town and its fields, close in (a cell = a few pixels): one screen width a second
  'pan close z=1': { z: 1, js: `(dt, B) => { B.cx += B.vw / B.k * B.z * dt / 1000; B.moved = true; }` },
  'pan mid z=8': { z: 8, js: `(dt, B) => { B.cx += B.vw / B.k * B.z * dt / 1000; B.moved = true; }` },
  'pan far z=64': { z: 64, js: `(dt, B) => { B.cx += B.vw / B.k * B.z * dt / 1000; B.moved = true; }` },
  // back and forth over the same ground (half the time each way): what is built again when the map comes back to where it was
  'pan back z=1': { z: 1, js: `(dt, B, t) => { B.cx += (Math.floor(t / 2000) % 2 ? -1 : 1) * B.vw / B.k * B.z * dt / 1000; B.moved = true; }` },
  'pan back z=8': { z: 8, js: `(dt, B, t) => { B.cx += (Math.floor(t / 2000) % 2 ? -1 : 1) * B.vw / B.k * B.z * dt / 1000; B.moved = true; }` },
  // zooming in and out all the time between 1 and 64 around the same place (wheel / pinch)
  'zoom 1..64': { z: 1, js: `(dt, B, t) => { const z = Math.exp(Math.log(64) * (.5 - .5 * Math.cos(t / 2500 * Math.PI))); B.zt = z; B.setZ(z); }` },
  // the map lies still after the movement: how long does the work go on
  'still after pan': { z: 8, js: `(dt, B) => {}` },
  'still z=64': { z: 64, js: `(dt, B) => {}`, settle: 1 },
  'still z=1': { z: 1, js: `(dt, B) => {}`, settle: 1 },
};
if (process.env.PRE) await page.evaluate(process.env.PRE);   // an experiment: any JS run in the page before the scenarios
const names = (process.env.SCEN || Object.keys(SCEN).join(',')).split(',');
const cdp = await page.createCDPSession();
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 });
const wks = [];
for (const wk of page.workers()) { try { const c = wk.client; await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 500 }); wks.push(c); } catch (e) { console.log('worker attach', e.message); } }
console.log('workers profiled:', wks.length);
const report = {};
for (const name of names) {
  const s = SCEN[name]; if (!s) { console.log('no scenario', name); continue; }
  await page.evaluate(z => { const B = G.BigMap, W = G.Walk; if (!B.on) B.toggle(); B.follow = false; B.cx = W.p.x; B.cz = W.p.z; B.zt = z; B.setZ(z); B.moved = true; }, s.z);
  if (name !== 'still after pan') await sleep(s.settle ? 40000 : 12000);   // settle first, so the scenario measures moving, not the first load
  await page.evaluate(js => { const P = window.PROF, B = G.BigMap, f = (0, eval)(js); let lt = 0; const t0 = performance.now(); P.mv = t => { if (lt) f(t - lt, B, t - t0); lt = t; if (P.mv) requestAnimationFrame(P.mv); }; requestAnimationFrame(P.mv); P.reset(); }, s.js);
  await page.evaluate(n => window.PROF_MARK && PROF_MARK(n), name);   // a PRE experiment may count something over the scenario
  await cdp.send('Profiler.start'); for (const c of wks) await c.send('Profiler.start').catch(() => {});
  const T0 = Date.now(); await sleep(SEC * 1000); const wall = Date.now() - T0;
  const { profile } = await cdp.send('Profiler.stop'); const wp = []; for (const c of wks) wp.push(await c.send('Profiler.stop').then(r => r.profile).catch(() => null));
  const st = await page.evaluate(() => { const P = window.PROF; P.mv = null; const ft = P.ft.slice().sort((a, b) => a - b); const W = G.Walk.w;
    return { frames: P.frames, self: P.self, n: P.n, p50: ft[ft.length >> 1], p95: ft[Math.floor(ft.length * .95)], max: ft[ft.length - 1], cols: W.cols.size, lods: W.lods.map(m => m.size), lpend: W.lpend.size, ltodo: W.ltodo.length, lready: W.lready.length, pool: G.LodPool.ok ? G.LodPool.cnt : -1, draws: GLC.fd / Math.max(1, GLC.fn), tris: GLC.ft / Math.max(1, GLC.fn), lodC: W.lodC, top: W.lodTop(), mapR: W.mapR, rth: G.Render.rt.h, ppc: G.BigMap.k / G.BigMap.z }; });
  fs.writeFileSync(`${OUT}.${name.replace(/\W+/g, '_')}.cpuprofile`, JSON.stringify(profile));
  // self time by function from the main thread profile
  const top = prof => { const byId = new Map(), self = new Map(); let tot = 0; for (const n of prof.nodes) byId.set(n.id, n); const dt = prof.timeDeltas; for (let i = 0; i < prof.samples.length; i++) { const n = byId.get(prof.samples[i]), d = (dt[i + 1] ?? 0) / 1000; const cf = n.callFrame, k = `${cf.functionName || '(anon)'}:${cf.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + d); tot += d; } return { tot, list: [...self].sort((a, b) => b[1] - a[1]) }; };
  const m = top(profile), idle = m.list.filter(([k]) => /^\(idle\)/.test(k)).reduce((a, b) => a + b[1], 0);
  const out = [];
  out.push(`\n=== ${name}: ${wall} ms wall, ${st.frames} frames (${(st.frames / wall * 1000).toFixed(1)} fps), frame p50 ${st.p50?.toFixed(0)} p95 ${st.p95?.toFixed(0)} max ${st.max?.toFixed(0)} ms; main busy ${(m.tot - idle).toFixed(0)} ms of ${m.tot.toFixed(0)}`);
  out.push(`   cols ${st.cols} lods ${st.lods.join('/')} pend ${st.lpend} todo ${st.ltodo} ready ${st.lready} pool ${st.pool}; per frame ${st.draws.toFixed(0)} draws, ${(st.tris / 1e6).toFixed(2)} M triangles; lodC ${st.lodC.toFixed(0)} top ${st.top} mapR ${st.mapR.toFixed(0)} rt.h ${st.rth} px/cell ${st.ppc.toFixed(3)}`);
  { const x = await page.evaluate(() => window.PROF_END ? PROF_END() : ''); if (x) out.push('   ' + x); }
  const fr = Math.max(1, st.frames);
  for (const [k, v] of Object.entries(st.self).sort((a, b) => b[1] - a[1])) if (v > 1) out.push(`   ${k.padEnd(28)} ${v.toFixed(0).padStart(6)} ms  ${(v / fr).toFixed(2).padStart(7)} ms/frame  ${String(st.n[k]).padStart(6)} calls`);
  out.push('   -- main thread top self (CPU profile) --');
  for (const [k, v] of m.list.slice(0, 22)) out.push(`   ${k.slice(0, 50).padEnd(50)} ${v.toFixed(0).padStart(6)} ms`);
  let wt = 0; const wl = new Map(); for (const p of wp) if (p) { const r = top(p); for (const [k, v] of r.list) { if (/^\(idle\)|^\(program\)/.test(k)) continue; wt += v; wl.set(k, (wl.get(k) || 0) + v); } }
  out.push(`   -- workers: ${wt.toFixed(0)} ms busy in total over ${wp.filter(Boolean).length} workers --`);
  for (const [k, v] of [...wl].sort((a, b) => b[1] - a[1]).slice(0, 8)) out.push(`   ${k.slice(0, 50).padEnd(50)} ${v.toFixed(0).padStart(6)} ms`);
  console.log(out.join('\n')); report[name] = { st, wall, busy: m.tot - idle, top: m.list.slice(0, 40), workers: wt };
}
fs.writeFileSync(OUT + '.json', JSON.stringify(report, null, 1));
await browser.close();

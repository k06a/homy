// A hundred charges going off at once: node tools/boom100.bench.mjs [power=4]   (PHONE=1: a phone's budget, no worker; PAGE=: another index.html)
// The built game in headless Chrome; 100 charges in a 10 × 10 grid, 6 cells apart, by the town house, all on the same fuse. Measured:
// the frames of the game around the blasts (W.update, no drawing: the software renderer would hide the CPU), the gravity jobs,
// the garbage collector (V8's --trace-gc lines of the page), the memory after it settled. Prints one JSON line at the end (for A/B tables).
import './chrome.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const POW = +(process.argv[2] || 4), PHONE = !!process.env.PHONE, MB = 1048576;
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  if (PHONE) {
    await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
    await page.evaluateOnNewDocument(() => Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => undefined }));
  }
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const cdp = await page.createCDPSession(), ev = js => page.evaluate(js);
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(6000);
  // no drawn frames from here on: the game runs by W.update alone, the land loads with yields so the workers answer
  await ev(`(async () => { const W = G.Walk, w = W.w, p = W.p; window.requestAnimationFrame = () => 0; if (!p.fly) W.act('fly'); Object.assign(p, { x: 60, y: 140, z: -60, vy: 0, pitch: -.6 });
    const t = performance.now(); while (performance.now() - t < 90000) { w.update(p.x, p.y, p.z, 12, w.fx, w.fz); if (w._idle) break; await new Promise(r => setTimeout(r, 4)); } return 1 })()`);
  const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); const u = await cdp.send('Runtime.getHeapUsage'); return { js: u.usedSize / MB, ab: (u.backingStorageSize || 0) / MB }; };
  const h0 = await heap();
  // the charges: a grid on the ground east of the house, by the street and the neighbours
  if (process.env.VERIFY) await ev('G.Core.verify = true; G.Core.bad = 0; 1');   // VERIFY=1: the Rust kernels and their JS twins both run, differences counted
  if (process.env.NOCORE) await ev('G.BoomCore.use = false; 1');   // NOCORE=1: the blast kernels in JS (the rest of the core stays on)
  const placed = await ev(`(() => { const w = G.Walk.w, B = G.Boom; let n = 0;
    const gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
    const N = ${+(process.env.N ?? 100)}; for (let j = 0; j < N; j++) { const i = j % 10, k = Math.floor(j / 10); const x = 40 + i * 6, z = -10 - k * 6, y = gy(x, z); B.add(x, y, z, ${POW}, 3, true); n++; }
    return n })()`);
  await page.tracing.start({ categories: ['devtools.timeline', 'disabled-by-default-v8.gc'] }); const t0 = Date.now();
  // WRAP=Crash.snap,Boom.blast,...: time (with what they call) and calls of these functions over the blasts; w. = the land
  if (process.env.WRAP) await ev(`(() => { window.__T = {}; for (const n of ${JSON.stringify((process.env.WRAP || '').split(','))}) { const [o, f] = n.split('.'), O = o === 'w' ? Object.getPrototypeOf(G.Walk.w) : /^[A-Z][a-z]+[A-Z]?[a-z]*$/.test(o) && G[o] && G[o].prototype && G[o].prototype[f] ? G[o].prototype : G[o], g = O[f]; const T = __T[n] = [0, 0, 0];
    O[f] = function (...a) { const t = performance.now(); try { return g.apply(this, a); } finally { const d = performance.now() - t; T[0] += d; T[1]++; if (d > T[2]) T[2] = d; } }; } return 1 })()`);
  if (process.env.PROFAT) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 100 }); cdp.on('Profiler.consoleProfileFinished', e => { const pr = e.profile, self = new Map(), dt = pr.timeDeltas, byId = new Map(pr.nodes.map(n => [n.id, n]));
    for (let i = 0; i < pr.samples.length; i++) { const cf = byId.get(pr.samples[i]).callFrame, k = (cf.functionName || '(anon)') + ':' + cf.lineNumber; self.set(k, (self.get(k) || 0) + (dt[i] || 0) / 1000); }
    console.log('own time in frame ' + process.env.PROFAT + ', ms:'); for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log('  ' + v.toFixed(1).padStart(7) + '  ' + k); }); }   // PROFAT=90: the own time by function in that one frame (90 = the blast)
  if (process.env.PROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
  // 3 s of fuse, then 12 s of the world after (rubble, gravity, water): frame by frame, the page breathes between batches of frames
  const fr = await ev(`(async () => { const W = G.Walk, ft = [], C = G.Crash; let fall = 0, wait = 0;
    const F = G.Fall, s0 = F.solve; F.solve = function (...a) { const t = performance.now(); const r = s0.apply(this, a); fall += performance.now() - t; return r; };
    const w = W.w, p = W.p, step = () => { W.update(1 / 30); w.update(p.x, p.y, p.z, G.Quality.loadMs(), w.fx, w.fz); w.lightTick(3); };   // a frame of the game without the drawing: the world, then the land with its time budget (as Walk.draw does)
    G.MeshW.cnt = 0; G.MeshW.over = 0; let clear = -1; const T0 = () => window.__T ? Object.fromEntries(Object.entries(__T).map(([k, v]) => [k, v[0]])) : {}; let worst = { ms: 0 };
    for (let i = 0; i < 15 * 30; i++) { const a0 = T0(), t = performance.now(); if (i === ${+(process.env.PROFAT || -1)}) console.profile('at'); step(); if (i === ${+(process.env.PROFAT || -1)}) console.profileEnd('at'); const d = performance.now() - t; ft.push(d); if (d > worst.ms) { const a1 = T0(); worst = { ms: Math.round(d), i, by: Object.fromEntries(Object.keys(a1).map(k => [k, Math.round(a1[k] - a0[k])]).filter(e => e[1] > 0)) }; } if (clear < 0 && i > 90 && !w.dirty.size && !G.Boom.list.length) clear = i - 90; { const q = performance.now(); await new Promise(r => setTimeout(r, 0)); wait += performance.now() - q; } }
    const g = performance.now(); while ((C.jobs.size || C.bat) && performance.now() - g < 60000) { const t = performance.now(); step(); ft.push(performance.now() - t); await new Promise(r => setTimeout(r, 4)); }
    F.solve = s0; ft.sort((a, b) => b - a); const sum = ft.reduce((s, v) => s + v, 0);
    return { worst, frames: ft.length, sum: Math.round(sum), max: Math.round(ft[0]), p99: Math.round(ft[Math.floor(ft.length * .01)]), over33: ft.filter(v => v > 33).length, fall: Math.round(fall), clear, meshw: G.MeshW.cnt, meshwFull: G.MeshW.over, left: G.Boom.list.length, bad: G.Core.bad, flying: C.list.length, hist: G.Hist.cells } })()`);
  const wall = Date.now() - t0; if (process.env.WRAP) console.log('worst frame', JSON.stringify(fr.worst));
  if (process.env.WRAP) for (const [n, T] of Object.entries(await ev('__T'))) console.log('  ' + n.padEnd(20) + T[0].toFixed(0).padStart(6) + ' ms in ' + T[1] + ' calls, longest ' + T[2].toFixed(0) + ' ms');
  if (process.env.PROF) {   // the main thread's own time by function over the blasts (a MINIFY=0 build gives the names)
    const { profile: pr } = await cdp.send('Profiler.stop'), self = new Map(), dt = pr.timeDeltas, byId = new Map(pr.nodes.map(n => [n.id, n]));
    for (let i = 0; i < pr.samples.length; i++) { const n = byId.get(pr.samples[i]), cf = n.callFrame, k = (cf.functionName || '(anon)') + ':' + cf.lineNumber + (/^wasm/.test(cf.functionName) ? ' ' + cf.url.slice(-30) + ' #' + cf.scriptId : ''); self.set(k, (self.get(k) || 0) + (dt[i] || 0) / 1000); }
    console.log('own time, ms:'); for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, +process.env.PROF || 25)) console.log('  ' + v.toFixed(0).padStart(6) + '  ' + k);
  }
  // the collector: the GC events of the page's main thread in a trace of the blasts
  const tr = JSON.parse(Buffer.from(await page.tracing.stop()).toString("utf8")), evs = tr.traceEvents || tr, gc = { scav: 0, scavMs: 0, mark: 0, markMs: 0, maxMs: 0 }, names = new Map();
  for (const e of evs) { if (e.ph !== 'X' || !e.dur) continue; if (/GC/i.test(e.name)) names.set(e.name, (names.get(e.name) || 0) + 1); const ms = e.dur / 1000;
    if (e.name === 'MinorGC') { gc.scav++; gc.scavMs += ms; gc.maxMs = Math.max(gc.maxMs, ms); } else if (e.name === 'MajorGC') { gc.mark++; gc.markMs += ms; gc.maxMs = Math.max(gc.maxMs, ms); } }
  if (process.env.GCNAMES) console.log([...names].join(' '));
  const h1 = await heap(), world = await ev('G.Walk.w.mem() / ' + MB);
  const r = { power: POW, phone: PHONE, charges: placed, wallMs: wall, ...fr, gc: { scav: gc.scav, scavMs: Math.round(gc.scavMs), mark: gc.mark, markMs: Math.round(gc.markMs), maxMs: Math.round(gc.maxMs) }, before: { js: +h0.js.toFixed(1), ab: +h0.ab.toFixed(1) }, after: { js: +h1.js.toFixed(1), ab: +h1.ab.toFixed(1), world: +world.toFixed(1) }, errs: errs.slice(0, 3) };
  console.log(`${placed} charges of power ${POW}${PHONE ? ' (phone)' : ''}: ${fr.frames} frames, game time ${fr.sum} ms, worst frame ${fr.max} ms, 99th ${fr.p99} ms, ${fr.over33} frames over 33 ms; the craters drawn ${fr.clear} frames after the blast; ${fr.meshw} chunks meshed in the worker`);
  console.log(`collector: ${gc.scav} minor (${Math.round(gc.scavMs)} ms), ${gc.mark} major (${Math.round(gc.markMs)} ms), longest pause ${Math.round(gc.maxMs)} ms`);
  console.log(`memory: JS ${h0.js.toFixed(1)} → ${h1.js.toFixed(1)} MB, ArrayBuffers ${h0.ab.toFixed(1)} → ${h1.ab.toFixed(1)} MB, world ${world.toFixed(1)} MB`);
  console.log(JSON.stringify(r));
} finally { await browser.close(); }

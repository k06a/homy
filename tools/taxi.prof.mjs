// What slows a taxi ride to a remote part of the world down, and does the taxi ever wait for the land? (src/game/79_taxi.js, 32_land.js)
//   node tools/taxi.prof.mjs [html]      (html: best a MINIFY=0 build, so the CPU profile has readable names; default index.html)
// Env: SEED (20261139, a town world), DIST (cells to the mark, 6000 = 1.2 km), SEC (seconds of the ride measured, 60), NODRAW (1: draws only
//      counted, the default, since a software renderer spends seconds a frame; 0 draws), OUT (/tmp/taxiprof), TEST=1 (fail when the taxi
//      waits for the land), LAND (TEST: the most seconds it may wait for the land, 0.5), PRE (JS run first),
//      FROM (cells the taxi goes before the measuring starts, 1000: out of the home town; 0 from the start).
// The taxi is called through the real 🚕 of a big-map mark, comes (fast-forwarded), the player gets in, and the ride is measured in real
// time with the game's own frame loop: every frame the speed of the taxi and what holds it (Town.ahead: 'land' = blocks not made yet),
// the main thread's time per system (the land, the light, the town, the taxi, the people...), the slow frames with the systems that took
// them, a CPU profile of the main thread and the workers.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = process.argv[2] || path.join(ROOT, 'index.html'), SEED = +(process.env.SEED || 20261139), DIST = +(process.env.DIST || 6000), SEC = +(process.env.SEC || 60);
const FROM = +(process.env.FROM ?? 1000), OUT = process.env.OUT || '/tmp/taxiprof', ND = process.env.NODRAW !== '0', TEST = !!process.env.TEST, LAND = +(process.env.LAND || .5);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=1180,820'] });
const page = await browser.newPage(); await page.setViewport({ width: 1180, height: 820 });
const errs = []; page.on('pageerror', e => { errs.push(e.message); console.log('[pageerror]', e.stack || e.message); });
page.on('console', m => { const t = m.text(); if (/^\[prof\]|^ERR /.test(t)) console.log(t.slice(0, 1500)); });
await page.evaluateOnNewDocument(() => localStorage.setItem('hsh.lang', '"en"'));
await page.goto('file://' + html); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate((P, seed) => { Object.assign(G.P, P); G.UIStart.setSeed(seed); }, TOWN, SEED);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
await page.evaluate(nd => {
  G.Law.harm = () => false;   // a ride never offends anybody
  const gl = document.querySelector('canvas').getContext('webgl2'), C = window.GLC = { nd };
  for (const k of ['drawArraysInstanced', 'drawElementsInstanced', 'drawArrays', 'drawElements']) { const o = gl[k].bind(gl); gl[k] = (...a) => { if (!C.nd) o(...a); }; }
  window.RUN = (done, max = 60) => { const W = G.Walk, w = W.w, t0 = performance.now(); let n = 0; while (performance.now() - t0 < max * 1000) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); n++; if (done()) break; } return n; };
  window.CALL = (x, z) => { const B = G.BigMap, w = G.Walk.w; B.open(); const i = G.Navi.add(w, x, z); B.edit(i); const b = document.querySelector('#bmap [data-bm=taxi]'); if (b) b.click(); else B.close(); return G.Taxi.st; };
  window.BOARD = () => { const T = G.Taxi, c = T.car, u = c.units[0], p = G.Walk.p, D = G.Drive, [a, b] = D.seatAB(u, 2), [x, z] = D.world(u, a, Math.sign(b) * (u.wid / 2 + 1.5));
    p.x = x; p.z = z; p.y = c.y + 1; p.fly = false; RUN(() => true); D.near = D.find(p); G.Walk.act('ride'); RUN(() => !D.tr, 5); return T.st; };
  // stage clocks: self time per system (the time inside a wrapped call minus the wrapped calls in it)
  const P = window.PROF = { self: {}, n: {}, stack: [] };
  const wrap = (o, k, lab) => { const f = o && o[k]; if (typeof f !== 'function' || f.__p) return; const g = function (...a) { const t0 = performance.now(); P.stack.push(0); try { return f.apply(this, a); } finally { const d = performance.now() - t0, inner = P.stack.pop(); P.self[lab] = (P.self[lab] || 0) + d - inner; P.n[lab] = (P.n[lab] || 0) + 1; if (P.stack.length) P.stack[P.stack.length - 1] += d; } }; g.__p = 1; o[k] = g; };
  const W = G.Walk, w = W.w, LP = Object.getPrototypeOf(w);
  wrap(W, 'draw', 'frame (rest of draw)'); wrap(W, 'update', 'walk.update (rest)'); wrap(W, 'scene', 'render: scene'); wrap(W, 'casters', 'render: shadow casters');
  for (const k of ['lightTick', 'remesh', 'lodPlan', 'lodPump', 'lodTile', 'lodOne', 'extra', 'populate', 'trim', 'modPump', 'gen', 'meshChunk', 'buildGroup', 'drawPass', 'gotGen', 'gtest', 'cool', 'plan', 'wayTiles', 'genFeed', 'freeze', 'thaw']) wrap(LP, k, 'land.' + k);
  wrap(LP, 'update', 'land.update (rest)');
  const lv = w.lv; if (lv) { const VP = Object.getPrototypeOf(lv); wrap(VP, 'begin', 'light.begin'); wrap(VP, 'tick', 'light.tick'); }
  const sys = { Town: ['update', 'ahead1', 'place', 'spawn'], Taxi: ['tick', 'drive0', 'core', 'clear', 'reroute', 'detour'], Fauna: ['update'], Law: ['update'], Navi: ['work', 'way'], Fix: ['update'], Fest: ['tick'], PlazaLife: ['tick'],
    Dwell: ['tick'], Stock: ['tick'], Grass: ['tick'], Leash: ['tick'], Sit: ['tick'], Fire: ['update'], Volc: ['update'], Shadow: ['update'], Minimap: ['tick'], Sea: ['tick'], Wx: ['tick', 'update'], Pilot: ['life', 'tick'], Drive: ['update', 'ride'], Crash: ['update'], Music: ['tick'], Sfx: ['tick'], Ppl: ['tick'], Ent: ['tick', 'save'], FarCache: ['put', 'get'], RayFar: ['update', 'draw'], LodPool: ['send', 'done', 'gen'] };
  for (const [o, ks] of Object.entries(sys)) for (const k of ks) wrap(G[o], k, o.toLowerCase() + '.' + k);
  // every frame: the taxi's speed and what holds it, the frame time, and for a slow frame the systems that took it
  P.reset = () => { P.self = {}; P.n = {}; P.fr = []; P.lt = 0; P.spk = []; P.snap = {}; P.land = 0; P.landN = 0; P.blk = {}; P.v = []; P.s0 = null; P.ws = []; P.why = {}; P.beh = {}; };
  P.reset();
  const raf = t => { requestAnimationFrame(raf); if (!P.on) { P.lt = 0; return; } const T = G.Taxi, c = T.car, dt = P.lt ? t - P.lt : 0; P.lt = t;
    if (dt) { P.fr.push(dt); const d = {}; for (const k in P.self) { const v = P.self[k] - (P.snap[k] || 0); if (v > .5) d[k] = v; } P.snap = { ...P.self };
      if (dt > 50) P.spk.push([Math.round(dt), Object.entries(d).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + ' ' + v.toFixed(0)).join(', ')]); }
    if (c && T.st === 3) { const b = c.blk || '-'; P.blk[b] = (P.blk[b] || 0) + dt / 1000; P.v.push(c.v || 0); if (b === 'land') { if (!P.inL) P.landN++; P.inL = 1; P.land += dt / 1000; } else P.inL = 0; if (b === 'car' && c.bo && dt) { const q = c.bo, k = 'behind ' + (q.mode || '?') + (q.kind ? '/' + q.kind : '') + ' at ' + Math.round((q.v || 0) / 5 * 3.6) + ' km/h'; P.beh[k] = (P.beh[k] || 0) + dt / 1000; } if (b !== '-' && (c.v || 0) < 1 && dt) { const k = b + ' at ' + Math.round(c.x) + ',' + Math.round(c.z) + (c.blkAt ? ' (' + c.blkAt.slice(0, 4).join(',') + ')' : ''); P.why[k] = (P.why[k] || 0) + dt / 1000; } if (!P.s0) P.s0 = [c.x, c.z]; P.s1 = [c.x, c.z]; const w = G.Walk.w; P.ws.push(w.rway ? w.rway.size : 0); } };
  requestAnimationFrame(raf);
}, ND);
if (process.env.PRE) await page.evaluate(process.env.PRE);
// a mark far away that takes a taxi: tried round the compass
let st = 0, mark = null;
for (let i = 0; i < 8 && st !== 1; i++) { const a = i * Math.PI / 4, p = await page.evaluate(() => [G.Walk.p.x, G.Walk.p.z]); mark = [Math.round(p[0] + Math.cos(a) * DIST), Math.round(p[1] + Math.sin(a) * DIST)]; st = await page.evaluate((x, z) => { G.Taxi.drop(); RUN(() => true); return CALL(x, z); }, ...mark); }
if (st !== 1) { console.log('no taxi could be called'); await browser.close(); process.exit(1); }
const come = await page.evaluate(() => { const n = RUN(() => G.Taxi.st !== 1, 240); return [n, G.Taxi.st]; });
if (come[1] !== 2) { console.log('the taxi did not come', come); await browser.close(); process.exit(1); }
st = await page.evaluate(() => BOARD()); if (st !== 3) { console.log('could not get in', st); await browser.close(); process.exit(1); }
const L = await page.evaluate(() => { const c = G.Taxi.car; return c.lg && c.lg.l ? Math.round(c.lg.l.L) : 0; });
console.log(`mark ${mark}, way ${(L / 5).toFixed(0)} m; riding ${SEC} s in real time${ND ? ' (draws skipped)' : ''}`);
// out of the home town first (its streets and lots are another story): the ride is measured from FROM cells on
if (FROM) { const t0 = Date.now(); const p0 = await page.evaluate(() => [G.Taxi.car.x, G.Taxi.car.z]); while (Date.now() - t0 < 600000) { await sleep(2000); const q = await page.evaluate(() => G.Taxi.st === 3 ? [G.Taxi.car.x, G.Taxi.car.z] : null); if (!q || Math.hypot(q[0] - p0[0], q[1] - p0[1]) >= FROM) break; }
  console.log(`measured from ${FROM} cells on, reached in ${((Date.now() - t0) / 1000).toFixed(0)} s`); }
// the ride, profiled
const cdp = await page.createCDPSession(); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 });
const wks = []; for (const wk of page.workers()) { try { const c = wk.client; await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 500 }); wks.push(c); } catch (e) { } }
await page.evaluate(() => { PROF.reset(); PROF.on = 1; });
await cdp.send('Profiler.start'); for (const c of wks) await c.send('Profiler.start').catch(() => {});
const T0 = Date.now(); while (Date.now() - T0 < SEC * 1000) { await sleep(1000); if (await page.evaluate(() => G.Taxi.st !== 3)) break; }
const wall = Date.now() - T0;
const { profile } = await cdp.send('Profiler.stop'); const wp = []; for (const c of wks) wp.push(await c.send('Profiler.stop').then(r => r.profile).catch(() => null));
const r = await page.evaluate(() => { const P = PROF; P.on = 0; const fr = P.fr.slice().sort((a, b) => a - b), v = P.v.slice().sort((a, b) => a - b), q = (a, f) => a[Math.min(a.length - 1, Math.floor(a.length * f))] || 0;
  return { st: G.Taxi.st, frames: fr.length, p50: q(fr, .5), p95: q(fr, .95), max: fr[fr.length - 1] || 0, v50: q(v, .5), v90: q(v, .9), self: P.self, n: P.n, spk: P.spk.sort((a, b) => b[0] - a[0]).slice(0, 12), land: P.land, landN: P.landN, blk: P.blk,
    moved: P.s0 && P.s1 ? Math.hypot(P.s1[0] - P.s0[0], P.s1[1] - P.s0[1]) : 0, way: Math.max(0, ...P.ws), cols: G.Walk.w.cols.size, here: G.GENW.here, pool: G.LodPool.ws.length, top: G.TAXI ? G.TAXI.top : 0, why: Object.entries(P.why).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => k + ': ' + v.toFixed(1) + ' s'), beh: Object.entries(P.beh).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => k + ': ' + v.toFixed(1) + ' s'), dump: window.PROF_DUMP ? PROF_DUMP() : '' }; });
const top = prof => { const byId = new Map(), self = new Map(); let tot = 0; for (const n of prof.nodes) byId.set(n.id, n); const dt = prof.timeDeltas; for (let i = 0; i < prof.samples.length; i++) { const n = byId.get(prof.samples[i]), d = (dt[i + 1] ?? 0) / 1000; const cf = n.callFrame, k = `${cf.functionName || '(anon)'}:${cf.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + d); tot += d; } return { tot, list: [...self].sort((a, b) => b[1] - a[1]) }; };
const m = top(profile), idle = m.list.filter(([k]) => /^\(idle\)/.test(k)).reduce((a, b) => a + b[1], 0), fr = Math.max(1, r.frames), kmh = v => (v / 5 * 3.6).toFixed(0);
const out = [];
out.push(`ride ${(wall / 1000).toFixed(0)} s: ${r.frames} frames (${(r.frames / wall * 1000).toFixed(1)} fps), frame p50 ${r.p50.toFixed(0)} p95 ${r.p95.toFixed(0)} max ${r.max.toFixed(0)} ms; main busy ${(m.tot - idle).toFixed(0)} ms of ${m.tot.toFixed(0)}; moved ${(r.moved / 5).toFixed(0)} m`);
out.push(`taxi: speed p50 ${kmh(r.v50)} km/h, p90 ${kmh(r.v90)} km/h (top ${kmh(r.top)}); waited for the land ${r.land.toFixed(1)} s in ${r.landN} stops; held by ${Object.entries(r.blk).map(([k, v]) => k + ' ' + v.toFixed(1) + ' s').join(', ')}`);
out.push('stood still (what, where, how long): ' + r.why.join('; '));
out.push('following a car: ' + r.beh.join('; '));
if (r.dump) out.push(r.dump);
out.push(`land: cols ${r.cols}, tiles of the way ahead up to ${r.way}, columns made on the page ${r.here}, workers ${r.pool}`);
out.push('-- main thread per system (self ms, ms per frame, calls) --');
for (const [k, v] of Object.entries(r.self).sort((a, b) => b[1] - a[1])) if (v > wall / 1000) out.push(`   ${k.padEnd(28)} ${v.toFixed(0).padStart(6)} ms  ${(v / fr).toFixed(2).padStart(7)} ms/frame  ${String(r.n[k]).padStart(7)} calls`);
out.push('-- the slowest frames (ms: the systems in them) --'); for (const [d, s] of r.spk) out.push(`   ${String(d).padStart(5)}: ${s}`);
out.push('-- main thread top self (CPU profile) --'); for (const [k, v] of m.list.slice(0, 16)) out.push(`   ${k.slice(0, 50).padEnd(50)} ${v.toFixed(0).padStart(6)} ms`);
let wt = 0; const wl = new Map(); for (const p of wp) if (p) { const q = top(p); for (const [k, v] of q.list) { if (/^\(idle\)|^\(program\)/.test(k)) continue; wt += v; wl.set(k, (wl.get(k) || 0) + v); } }
out.push(`-- workers: ${wt.toFixed(0)} ms busy over ${wp.filter(Boolean).length} (${(wt / wall * 100).toFixed(0)}% of one core) --`); for (const [k, v] of [...wl].sort((a, b) => b[1] - a[1]).slice(0, 10)) out.push(`   ${k.slice(0, 50).padEnd(50)} ${v.toFixed(0).padStart(6)} ms`);
console.log(out.join('\n'));
fs.writeFileSync(OUT + '.json', JSON.stringify({ r, wall, top: m.list.slice(0, 40), wtop: [...wl].sort((a, b) => b[1] - a[1]).slice(0, 30) }, null, 1)); fs.writeFileSync(OUT + '.cpuprofile', JSON.stringify(profile));
await browser.close();
if (errs.length) { console.log('page errors:', errs.slice(0, 3)); process.exit(1); }
if (TEST) { if (r.land > LAND) { console.log(`FAIL: the taxi waited ${r.land.toFixed(1)} s for the land (at most ${LAND})`); process.exit(1); } console.log('taxi.prof: ok'); }

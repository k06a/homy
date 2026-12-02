// Where the CPU goes in a busy town, standing and riding fast through it (taxi: the real car physics of every driver), with the
// voxel physics (Drive.worldFree / buried / free, Town.ground, Land.get / solid) and the meshing measured apart.
// node tools/wasm/town.prof.mjs [html]   (html: best a MINIFY=0 build, so the names in the CPU profile are readable)
// Env: SEED (20261139), SEC (seconds per scenario, 10), SCEN (town,taxi), OUT (/tmp/townprof), PRE (JS run in the page first: an A/B
// switch such as "G.Core.on=false"), NOWORK=1 (no far-tile workers), TAXI (x,z of the mark relative to the player, default 700,500).
// The frames are the walk's own (Walk.update(1/30) + Land.update as Walk.draw calls it) without drawing: the GPU side is not in these numbers.
import '../chrome.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from '../shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const html = process.argv[2] || path.join(ROOT, 'index.html'), SEED = +(process.env.SEED || 20261139), SEC = +(process.env.SEC || 10), OUT = process.env.OUT || '/tmp/townprof';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => console.log('[pageerror]', e.message)); page.on('console', m => { const t = m.text(); if (t.startsWith('ERR ') || t.startsWith('[prof]')) console.log(t.slice(0, 1500)); });
await page.evaluateOnNewDocument(nw => { localStorage.setItem('hsh.lang', '"en"'); if (nw) localStorage.setItem('hsh.nowork', '1'); }, !!process.env.NOWORK);
await page.goto('file://' + html); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate((P, seed) => { Object.assign(G.P, P); G.UIStart.setSeed(seed); }, TOWN, SEED);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
if (process.env.PRE) console.log('PRE', await page.evaluate(process.env.PRE));
await page.evaluate(() => {
  G.Law.harm = () => false;
  window.RUN = (done, max = 60) => { const W = G.Walk, w = W.w, t0 = performance.now(); let n = 0; while (performance.now() - t0 < max * 1000) { try { W.update(1 / 30); } catch (e) { console.log('ERR ' + e.stack); throw e; } w.update(W.p.x, W.p.y, W.p.z, 60); n++; if (done()) break; } return n; };
  window.CALL = (x, z) => { const B = G.BigMap, w = G.Walk.w; B.open(); const i = G.Navi.add(w, x, z); B.edit(i); document.querySelector('#bmap [data-bm=taxi]').click(); return { st: G.Taxi.st, open: B.on }; };
  window.BOARD = () => {
    const T = G.Taxi, c = T.car, u = c.units[0], p = G.Walk.p, D = G.Drive, [a, b] = D.seatAB(u, 2), [x, z] = D.world(u, a, Math.sign(b) * (u.wid / 2 + 1.5));
    p.x = x; p.z = z; p.y = c.y + 1; p.fly = false; RUN(() => true);
    D.near = D.find(p); G.Walk.act('ride'); RUN(() => !D.tr, 5); return { seat: G.Walk.seat, st: T.st };
  };
  // the stage clocks: own time of each wrapped function (wrapped calls inside it subtracted)
  const P = window.PROF = { self: {}, n: {}, stack: [] };
  const wrap = (o, k, lab) => { const f = o && o[k]; if (typeof f !== 'function' || f.__p) return; const g = function (...a) { const t0 = performance.now(); P.stack.push(0); try { return f.apply(this, a); } finally { const d = performance.now() - t0, inner = P.stack.pop(); P.self[lab] = (P.self[lab] || 0) + d - inner; P.n[lab] = (P.n[lab] || 0) + 1; if (P.stack.length) P.stack[P.stack.length - 1] += d; } }; g.__p = 1; o[k] = g; };
  const W = G.Walk, L = Object.getPrototypeOf(W.w), D = G.Drive;
  wrap(W, 'update', 'walk.update (rest)');
  for (const k of ['meshChunk', 'gen', 'buildGroup', 'remesh', 'lodPump', 'lodTile', 'lightTick', 'modPump', 'populate', 'trim']) wrap(L, k, 'land.' + k);
  wrap(L, 'update', 'land.update (rest)');
  for (const k of ['worldFree', 'buried', 'free', 'glide', 'shove', 'phys', 'pilot', 'step', 'horse']) wrap(D, k, 'drive.' + k);
  for (const k of ['ground']) wrap(G.Town, k, 'town.' + k);
  for (const k of ['update', 'tick']) wrap(G.Town, k, 'town.' + k);
  wrap(G.Taxi, 'drive', 'taxi.drive'); wrap(G.Pilot, 'step', 'pilot.step');
  for (const o of ['Folk', 'Fauna', 'Life', 'Sim', 'Law', 'Fix', 'Lock']) if (G[o]) for (const k of ['tick', 'update']) wrap(G[o], k, o.toLowerCase() + '.' + k);
  P.reset = () => { P.self = {}; P.n = {}; P.frames = 0; P.gets = 0; P.spawns = 0; };
  { const S = G.Town.spawnCar; G.Town.spawnCar = function (...a) { const c = S.apply(this, a); if (c) P.spawns++; return c; }; }
  // counters of the finest queries (no clocks: a clock around a call of 50 ns is the measurement itself)
  const G0 = L.get, S0 = L.solid; L.get = function (x, y, z) { P.gets++; return G0.call(this, x, y, z); }; L.solid = function (x, y, z) { P.sol = (P.sol || 0) + 1; return S0.call(this, x, y, z); };
  window.COUNT = on => { if (on) { L.get = function (x, y, z) { P.gets++; return G0.call(this, x, y, z); }; L.solid = function (x, y, z) { P.sol = (P.sol || 0) + 1; return S0.call(this, x, y, z); }; } else { L.get = G0; L.solid = S0; } };
  window.COUNT(false);
});
const cdp = await page.createCDPSession();
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
const top = prof => { const byId = new Map(), self = new Map(); let tot = 0; for (const n of prof.nodes) byId.set(n.id, n); const dt = prof.timeDeltas;
  for (let i = 0; i < prof.samples.length; i++) { const n = byId.get(prof.samples[i]), d = (dt[i + 1] ?? 0) / 1000, cf = n.callFrame, k = `${cf.functionName || '(anon)'} ${cf.url ? cf.url.split('/').pop().slice(0, 12) + ':' + cf.lineNumber : ''}`; self.set(k, (self.get(k) || 0) + d); tot += d; }
  return { tot, list: [...self].sort((a, b) => b[1] - a[1]) }; };
// time inside named functions with everything they call (decodeItem: the model mesher of a car or a person coming into the street)
const subtree = (prof, names) => { const byId = new Map(), self = new Map(), out = {}; for (const n of prof.nodes) byId.set(n.id, n); const dt = prof.timeDeltas;
  for (let i = 0; i < prof.samples.length; i++) self.set(prof.samples[i], (self.get(prof.samples[i]) || 0) + (dt[i + 1] ?? 0) / 1000);
  const tot = id => { const n = byId.get(id); let t = self.get(id) || 0; for (const c of n.children || []) t += tot(c); return t; };
  const walk = (id, inside) => { const n = byId.get(id), nm = n.callFrame.functionName, hit = names.includes(nm) && !inside.has(nm); if (hit) out[nm] = (out[nm] || 0) + tot(id); const s = hit ? new Set([...inside, nm]) : inside; for (const c of n.children || []) walk(c, s); };
  walk(prof.nodes[0].id, new Set()); return out; };
const SUB = (process.env.SUB || 'decodeItem,greedyQuads,meshChunk,spawnCar').split(',');
const report = {};
const measure = async (name, js) => {
  await page.evaluate(() => { PROF.reset(); });
  await cdp.send('Profiler.start'); const T0 = Date.now();
  const r = await page.evaluate(js); const { profile } = await cdp.send('Profiler.stop'); const wall = Date.now() - T0;
  // the same run again with the finest queries counted (a second short window: the counting slows it down)
  const st = await page.evaluate(() => ({ self: PROF.self, n: PROF.n, cars: G.Town.cars.length, moving: G.Town.cars.filter(c => Math.abs(c.v || 0) > .5).length, ppl: G.Town.ppl.length, folk: G.Folk ? G.Folk.list.length : 0, fauna: G.Fauna ? G.Fauna.list.length : 0, cols: G.Walk.w.cols.size, core: G.Core.on, meshw: G.MeshW.cnt }));
  fs.writeFileSync(`${OUT}.${name}.cpuprofile`, JSON.stringify(profile));
  const m = top(profile), idle = m.list.filter(([k]) => /^\(idle\)|^\(program\)|^\(garbage/.test(k)).reduce((a, b) => a + b[1], 0), fr = Math.max(1, r.frames);
  const out = [`\n=== ${name}: ${r.frames} frames in ${wall} ms (${(r.frames / wall * 1000).toFixed(1)} sim fps), ${(r.ms / fr).toFixed(2)} ms/frame; cars ${st.cars} (moving ${st.moving}), people ${st.ppl}, folk ${st.folk}, fauna ${st.fauna}, cols ${st.cols}, core ${st.core}, meshw jobs ${st.meshw} ${r.info || ''}`];
  const sb = subtree(profile, SUB), sp = await page.evaluate(() => [PROF.spawns || 0, G.Core.nb]);
  out.push(`   inside (CPU profile, with callees): ${SUB.map(k => `${k} ${(sb[k] || 0).toFixed(0)} ms`).join(', ')}; cars spawned ${sp[0]}${sp[0] ? `, decodeItem per spawned car ${((sb.decodeItem || 0) / sp[0]).toFixed(1)} ms` : ''}; model parts meshed in Rust ${sp[1]}`);
  for (const [k, v] of Object.entries(st.self).sort((a, b) => b[1] - a[1])) if (v > 1) out.push(`   ${k.padEnd(24)} ${v.toFixed(0).padStart(6)} ms  ${(v / fr).toFixed(3).padStart(8)} ms/frame  ${String(st.n[k]).padStart(7)} calls  ${(v / st.n[k] * 1000).toFixed(1).padStart(8)} µs/call`);
  out.push('   -- top self (CPU profile, main thread) --');
  for (const [k, v] of m.list.slice(0, 30)) out.push(`   ${k.slice(0, 54).padEnd(54)} ${v.toFixed(0).padStart(6)} ms ${(v / fr).toFixed(3).padStart(8)} ms/frame`);
  console.log(out.join('\n')); report[name] = { r, st, wall, top: m.list.slice(0, 60) };
};
// the voxel queries of the frames as they came (Land.solid, Land.get, Town.ground with their arguments), recorded for a few seconds of
// the scenario and replayed on the frozen world: ns per query now and with other lookups of the column
const QBENCH = async () => page.evaluate(async () => {
  const w = G.Walk.w, L = Object.getPrototypeOf(w), T = G.Town, S0 = L.solid, G0 = L.get, TG = T.ground, rs = [], rg = [], rt = [];
  L.solid = function (x, y, z) { if (rs.length < 3e6) rs.push(x, y, z, this.veh | 0); return S0.call(this, x, y, z); };
  L.get = function (x, y, z) { if (rg.length < 3e6) rg.push(x, y, z); return G0.call(this, x, y, z); };
  T.ground = function (x, z, y) { if (rt.length < 3e6) rt.push(x, z, y, w.veh | 0); return TG.call(this, x, z, y); };
  const t0 = performance.now(); let n = 0; while (performance.now() - t0 < 4000) { const t1 = performance.now(); n += RUN(() => performance.now() - t1 > 250, 1); await new Promise(r => setTimeout(r, 20)); }
  L.solid = S0; L.get = G0; T.ground = TG;
  const S = Int32Array.from(rs), Gq = Int32Array.from(rg), Tq = Float64Array.from(rt), res = { frames: n, solid: S.length / 4 / n, get: Gq.length / 3 / n, ground: Tq.length / 4 / n };
  // replays: the same calls in the same order, best of 5
  const best = f => { let b = 1e9, r; for (let k = 0; k < 5; k++) { const t = performance.now(); r = f(); b = Math.min(b, performance.now() - t); } return [b, r]; };
  const play = () => ({
    solid: best(() => { let s = 0; for (let i = 0; i < S.length; i += 4) { w.veh = S[i + 3]; s += w.solid(S[i], S[i + 1], S[i + 2]) ? 1 : 0; } w.veh = 0; return s; }),
    get: best(() => { let s = 0; for (let i = 0; i < Gq.length; i += 3) s += w.get(Gq[i], Gq[i + 1], Gq[i + 2]); return s; }),
    ground: best(() => { let s = 0; for (let i = 0; i < Tq.length; i += 4) { w.veh = Tq[i + 3]; const g = T.ground(Tq[i], Tq[i + 1], Tq[i + 2]); s += g == null ? -1 : g; } w.veh = 0; return s; }),
  });
  const ns = (r, len, k) => +(r[0] * 1e6 / (len / k)).toFixed(1);
  const show = (p, tag) => ({ tag, solid: ns(p.solid, S.length, 4), get: ns(p.get, Gq.length, 3), ground: ns(p.ground, Tq.length, 4), sums: [p.solid[1], p.get[1], p.ground[1]] });
  // which columns the calls stay in: how often the next call is in the same column as the one before (what lastCol catches)
  let same = 0, prev = -1; for (let i = 0; i < Gq.length; i += 3) { const k = (Gq[i] >> 4) * 65536 + (Gq[i + 2] >> 4); if (k === prev) same++; prev = k; }
  res.sameCol = +(same / (Gq.length / 3)).toFixed(3);
  const out = [show(play(), 'now')];
  if (window.ALT) for (const [tag, on, off] of window.ALT) { on(); out.push(show(play(), tag)); off(); }
  res.out = out; return res;
});
const names = (process.env.SCEN || 'town,taxi').split(',');
for (const name of names) {
  if (name === 'town') {
    await page.evaluate(() => RUN(() => false, 6));   // settle
    await measure('town', `(() => { const t0 = performance.now(); const n = RUN(() => false, ${SEC}); return { frames: n, ms: performance.now() - t0 }; })()`);
    const c = await page.evaluate(`(() => { COUNT(true); PROF.gets = PROF.sol = 0; const n = RUN(() => false, 3); COUNT(false); return { n, gets: PROF.gets / n, sol: PROF.sol / n }; })()`);
    console.log(`   queries per frame: Land.get ${c.gets.toFixed(0)}, Land.solid ${c.sol.toFixed(0)}`);
  }
  if (name === 'traffic') {   // the street with many more cars than its own stream: what N moving vehicles cost
    const N = +(process.env.CARS || 40);
    const k = await page.evaluate(N => { const T = G.Town, w = G.Walk.w, pop = w.T.pop; w.T.pop = N / 9; const t0 = performance.now(); RUN(() => { T.carT = 0; return T.cars.length >= N || performance.now() - t0 > 60000; }, 70); RUN(() => false, 4); return { cars: T.cars.length, pop }; }, N);
    console.log('traffic', JSON.stringify(k));
    await measure('traffic', `(() => { const t0 = performance.now(); const n = RUN(() => { G.Town.carT = 0; return false; }, ${SEC}); return { frames: n, ms: performance.now() - t0 }; })()`);
  }
  if (name === 'taxi') {
    const [dx, dz] = (process.env.TAXI || '700,500').split(',').map(Number);
    const c = await page.evaluate((dx, dz) => { const p = G.Walk.p; G.Taxi.drop(); RUN(() => true); return CALL(p.x + dx, p.z + dz); }, dx, dz);
    const w = await page.evaluate(() => { const n = RUN(() => G.Taxi.st !== 1, 120); return { n, st: G.Taxi.st }; });
    const b = w.st === 2 ? await page.evaluate(() => BOARD()) : null;
    console.log('taxi', JSON.stringify(c), JSON.stringify(w), JSON.stringify(b));
    if (!b || b.st !== 3) { console.log('the taxi ride did not start: skipped'); continue; }
    // the ride in pieces of a quarter second with the page breathing in between (land comes from workers)
    if (process.env.QB) { const q = await QBENCH(); console.log('voxel queries per frame:', JSON.stringify({ frames: q.frames, solid: +q.solid.toFixed(0), get: +q.get.toFixed(0), ground: +q.ground.toFixed(0), sameCol: q.sameCol })); for (const o of q.out) console.log('  ns/query', JSON.stringify(o)); continue; }
    await measure('taxi', `(async () => { const t0 = performance.now(), T = G.Taxi, c = T.car, x0 = c.x, z0 = c.z; let n = 0, busy = 0, vm = 0; while (performance.now() - t0 < ${SEC * 1000} && T.st === 3) { const t1 = performance.now(); n += RUN(() => { vm = Math.max(vm, Math.abs(T.car ? T.car.v : 0)); return performance.now() - t1 > 250; }, 1); busy += performance.now() - t1; await new Promise(r => setTimeout(r, 20)); } return { frames: n, ms: busy, info: 'ride ' + Math.hypot(c.x - x0, c.z - z0).toFixed(0) + ' cells, top ' + (vm / 5 * 3.6).toFixed(0) + ' km/h, st ' + T.st }; })()`);
  }
}
fs.writeFileSync(OUT + '.json', JSON.stringify(report, null, 1));
await browser.close();

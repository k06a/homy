// A walk into a town gets its plan from a worker, ahead of the player, and never makes it inside a frame: node tools/townwalk.test.mjs
//   SEED=<n> another world · V=1 the flight every 5 s · PROF=1 what the longest Walk.update of each part was made of (the members of
//   the modules of the settlements, the roads and the town, by the time spent in each, nested calls counted in both)
// The plan of a settlement was one piece of work in the frame that first asked for it (0.1..0.8 s on a phone, the report of the residents'
// start, 2026-12-03). tools/townplan.test.mjs proves the steps themselves (the same plan, hidden while half made, short steps) without a
// page; here the page is asked, with every system of the frame running. Since nothing is built on the main thread (docs/ARCHITECTURE.md)
// the page with workers does not make the plan at all: its steps only ask a worker and wait (Settle.ask), the plan comes whole
// (Settle.pgot, tools/planwork.test.mjs proves it is the same plan). So "in steps" reads here: asked ahead, waited for, come from a worker,
// and no call of the page for it longer than a wait:
// 0. a new game beside a town: no plan is brought to its end inside a frame (Settle.late, Settle.spy names who asked);
// 1. a flight to another settlement at the speed of a car (a 10th of a second of the way every frame: a phone under heavy load, the fewest frames the
//    plan gets; so a slow machine tests the same thing): its plan is asked of the land's queue ahead, made in steps, and whole before the player is at the settlement's edge; nobody
//    brings it to its end inside a frame (the flight goes through a village on the way: the land's own columns and the player's body
//    wait for its plan, they do not make it), and no step is long;
// 2. a jump into the middle of a settlement nobody planned (the map, a taxi, a saved game go the way of tools/arrive.test.mjs; this is
//    the bare case): the systems of the frame wait (Settle.soon), the plan comes in steps, and the town stands there afterwards.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { COST_REF, PAGE_GAUGE } from './cost.mjs';
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 0 };
const SEED = +process.env.SEED || 20261129, LONG = 700, STEP = 20, V = 75;   // ms: a frame this long is a freeze (GUARD.freeze) · ms: no call of the page for a plan is this long here: it asks a worker and waits (under 1 measured; the steps the page made itself took 19..67 in this page under a software renderer, the plans 525..750 in one piece) · cells a second: 15 m/s, a car on a road between towns
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = []; await undrawn(page);   // (no picture is looked at)
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 200, height: 150, deviceScaleFactor: 1 });   // (a software renderer draws a frame of a town for seconds: the fewer pixels the more frames, and the plan is made by the frame)
  // TW: who brought a plan to its end inside a frame; the steps of every plan (calls of Settle.step with a budget that left it unfinished
  // or finished it), the longest of them; the longest Walk.update; the flight (go: the target, at: how far from its centre the plan was whole)
  await page.evaluateOnNewDocument(PAGE_GAUGE); await page.evaluateOnNewDocument(`window.COST_REF = ${COST_REF}`);   // (the gauge of tools/cost.mjs in the page: gaugeMs)
  await page.evaluateOnNewDocument(() => { window.TW = { late: [], by: {}, wk: {}, long: 0, wu: 0, n: 0, go: null, prof: '', cur: null }; const iv = setInterval(() => {
    if (!window.G || !G.Settle || !G.Walk || G.Settle.__w) return; clearInterval(iv); const S = G.Settle, W = G.Walk, st = S.step, up = W.update, pg = S.pgot; S.__w = 1;
    S.pgot = function (m) { const q = S.wq.get(m.j), s = q && q.s, had = s && !!s.plan; try { return pg.apply(this, arguments); } finally { if (s && !had && s.plan) TW.wk[s.gx + ',' + s.gz] = 1; } };   // (whose plan came from a worker)
    const id = s => s.gx + ',' + s.gz;
    Error.stackTraceLimit = 40; S.spy = s => TW.late.push(id(s) + ' ← ' + new Error().stack.split('\n').slice(3, 22).map(l => l.trim().split(' ')[1]).join(' < '));
    S.step = function (L, s, ms) { const had = !!s.plan, own = !S.pj || S.pj.s === s, t = performance.now(); try { return st.apply(this, arguments); } finally {
      if (!had && own && ms !== Infinity) { let d = performance.now() - t; if (d > 40 && window.gaugeMs) d = Math.min(d, d / gaugeMs(12) * COST_REF); TW.by[id(s)] = (TW.by[id(s)] || 0) + 1; if (d > TW.long) TW.long = d; } } };   // (a step that looks long is weighed by the gauge taken right after it, under the same load: a renderer that takes the processors away is not the step's length)
    W.update = function () { const g = TW.go, p = W.p;
      if (g && !g.done) { const dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz), slow = g.slow = TW.n % 12 === 0 && window.gaugeMs ? Math.max(1, gaugeMs(12) / COST_REF) : g.slow || 1, k = Math.min(1, g.v / 10 / slow / (d || 1)), T = W.w.T; p.x += dx * k; p.z += dz * k; p.fly = true; p.vy = 0; p.y = Math.max(T.at(p.x, p.z), T.wl) + 200;
        if (g.s.plan && !g.s.pj && g.at < 0) g.at = d; if (d < g.stop) g.done = true; }
      if (window.TWP && !W.__p) { W.__p = 1; for (const nm of ['Settle', 'Town', 'Folk', 'Urban', 'Street', 'Roads', 'Navi', 'Law', 'Fix', 'Vill', 'Weave', 'Estate', 'Garage', 'Bldg', 'Dwell', 'Venue']) { const O = G[nm]; if (O) for (const k of Object.keys(O)) { const f = O[k]; if (typeof f === 'function') O[k] = function () { const c = TW.cur; if (!c) return f.apply(this, arguments); const t = performance.now(); try { return f.apply(this, arguments); } finally { c[nm + '.' + k] = (c[nm + '.' + k] || 0) + performance.now() - t; } }; } } }
      if (window.TWP) TW.cur = {};
      const t = performance.now(); try { return up.apply(this, arguments); } finally { let d = performance.now() - t; TW.n++; if (d > 300 && window.gaugeMs) d = Math.min(d, d / gaugeMs(12) * COST_REF);   /* (weighed as a step of a plan above: 809 ms once on a runner with three more jobs) */ if (d > TW.wu) { TW.wu = d; if (TW.cur) TW.prof = Object.entries(TW.cur).filter(e => e[1] > 20).sort((a, b) => b[1] - a[1]).map(e => e[0] + ' ' + Math.round(e[1])).join(', '); } TW.cur = null; } }; }, 20); });
  if (process.env.PROF) await page.evaluateOnNewDocument(() => { window.TWP = 1; });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')), { timeout: 120000 });
  const ev = js => page.evaluate(js);
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); localStorage.setItem('hsh.fog', JSON.stringify(500)); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${SEED}); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  assert.ok(await ev('G.LodPool.ok && !!G.Walk.w.pid && !!G.Settle.__w'), 'the game runs with workers, and the test listens');
  { const r = await ev('({ late: TW.late, by: TW.by, long: TW.long, wu: TW.wu, n: TW.n, home: (() => { const k = G.Walk.w.T.link, s = k && k.s; return s ? { id: s.gx + "," + s.gz, kind: s.kind, whole: !!s.plan && !s.pj } : null; })() })'); console.log('a new game', JSON.stringify(r));
    assert.deepEqual(r.late, [], 'a new game: no plan is brought to its end inside a frame');
    assert.ok(r.wu < LONG, `a new game: no Walk.update as long as a freeze (${Math.round(r.wu)} ms)`);
    pass(`a new game beside a ${['village', 'town', 'city'][r.home ? r.home.kind : 0]}: no plan made inside a frame (the longest Walk.update ${Math.round(r.wu)} ms)`);
    if (r.home) { await until('(() => { const s = G.Walk.w.T.link.s; return !!s.plan && !s.pj; })()', 'the plan of the home settlement', 240); const n = await ev(`TW.by["${r.home.id}"] || 0`), l = await ev('TW.late'), wk = await ev(`!!TW.wk["${r.home.id}"]`);
      assert.deepEqual(l, [], 'the plan of the home settlement is not brought to its end inside a frame'); assert.ok(n >= 1 && wk, `the plan of the home settlement is asked of a worker and comes from it: ${n} calls of the page, from a worker: ${wk}`); pass(`the plan of the home settlement comes from a worker (${n} calls of the page that waited)`); } }
  // the settlements of the cells around that nobody planned yet, the nearest first; the larger kinds first among them
  const list = await ev(`(() => { const W = G.Walk, T = W.w.T, S = G.Settle, p = W.p, g = ${1600}, cx = Math.floor(p.x / g), cz = Math.floor(p.z / g), o = [];
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const s = S.cell(T, cx + dx, cz + dz).s; if (s && !s.plan && !s.pj) o.push({ gx: s.gx, gz: s.gz, x: s.x, z: s.z, R: s.R, kind: s.kind, d: Math.round(Math.hypot(s.x - p.x, s.z - p.z)) }); }
    return o.sort((a, b) => b.kind - a.kind || a.d - b.d); })()`);
  assert.ok(list.length >= 2, 'the world has two settlements nobody planned yet: ' + JSON.stringify(list));
  const A = list[0], B = list[1], pick = s => `G.Settle.cell(G.Walk.w.T, ${s.gx}, ${s.gz}).s`;
  { // 1. the flight: start 1000 cells out of the disc (the plan is asked 900 out at the nearest), on the side the player is on; a few seconds for the land there, then go
    const d0 = A.R + 1000, t0 = Date.now();
    await ev(`(() => { const W = G.Walk, p = W.p, s = ${pick(A)}, dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 1, T = W.w.T; p.x = s.x + dx / d * ${d0}; p.z = s.z + dz / d * ${d0}; p.fly = true; p.vy = 0; p.y = Math.max(T.at(p.x, p.z), T.wl) + 200; return 1; })()`); await sleep(6000);
    assert.ok(await ev(`!${pick(A)}.plan`), 'the settlement is not planned from 1000 cells away');
    await ev(`(() => { const s = ${pick(A)}; TW.wu = 0; TW.long = 0; TW.n = 0; TW.prof = ''; TW.go = { s, x: s.x, z: s.z, v: ${V}, stop: ${A.R - 20}, at: -1, done: false }; return 1; })()`);
    for (let i = 0; !(await ev('TW.go.done')); i++) { if (i >= 240) throw new Error('timed out: the flight to the settlement'); await sleep(5000); if (process.env.V) console.log(await ev('(() => { const g = TW.go, p = G.Walk.p; return JSON.stringify({ d: Math.round(Math.hypot(g.x - p.x, g.z - p.z)), n: TW.n, at: Math.round(g.at), steps: TW.by, wu: Math.round(TW.wu), q: G.Walk.w.jq.h.length, fly: p.fly, arr: !!G.Walk.arr }); })()')); }
    const r = await ev(`({ late: TW.late, wk: !!TW.wk["${A.gx},${A.gz}"], steps: TW.by["${A.gx},${A.gz}"] || 0, long: TW.long, wu: TW.wu, prof: TW.prof, n: TW.n, at: TW.go.at, whole: !!TW.go.s.plan && !TW.go.s.pj, frz: G.Log.lines.filter(l => l[1] === "freeze").map(l => l[2]) })`); console.log('the flight', Math.round((Date.now() - t0) / 1000) + ' s', JSON.stringify(A), JSON.stringify(r));
    await ev('TW.go = null, 1');
    assert.deepEqual(r.late, [], 'the flight: no plan is brought to its end inside a frame');
    assert.ok(r.whole && r.at > A.R, `the plan is whole before the player is at the settlement's edge: whole at ${Math.round(r.at)} cells from the centre, the edge is at ${A.R}`);
    assert.ok(r.steps >= 1 && r.wk, `the plan is asked ahead and comes from a worker: ${r.steps} calls of the page, from a worker: ${r.wk}`);
    assert.ok(r.long < STEP, `the page makes none of the plan: its longest call for it ${Math.round(r.long)} ms (${STEP} at most)`);
    pass(`a ${['village', 'town', 'city'][A.kind]} of radius ${A.R} approached at ${V} cells a second: its plan came from a worker (${r.steps} calls of the page that waited, the longest ${r.long.toFixed(1)} ms), whole ${Math.round(r.at - A.R)} cells before its edge; the longest Walk.update ${Math.round(r.wu)} ms${r.prof ? ': ' + r.prof : ''}`);
  }
  { // 2. the jump into the middle of another one
    await ev(`(() => { const W = G.Walk, p = W.p, s = ${pick(B)}, T = W.w.T; TW.wu = 0; TW.long = 0; TW.n = 0; TW.prof = ''; p.x = s.x + .5; p.z = s.z + .5; p.fly = true; p.vy = 0; p.y = Math.max(T.at(p.x, p.z), T.wl) + 40; return 1; })()`);   // (near the ground: high over the land no columns are made)
    await until(`(() => { const s = ${pick(B)}; return !!s.plan && !s.pj; })()`, 'the plan of the settlement jumped into', 720); await sleep(6000);
    const r = await ev(`(() => { const W = G.Walk, s = ${pick(B)}, p = W.p; return { late: TW.late, wk: !!TW.wk["${B.gx},${B.gz}"], steps: TW.by["${B.gx},${B.gz}"] || 0, long: TW.long, wu: TW.wu, prof: TW.prof, n: TW.n, lots: (s.plan.lots || []).length, cols: W.w.cols.size, here: W.w.cols.has(((Math.floor(p.x) >> 4) + 32768) * 65536 + ((Math.floor(p.z) >> 4) + 32768)) }; })()`); console.log('the jump', JSON.stringify(B), JSON.stringify(r));
    assert.deepEqual(r.late, [], 'the jump: no plan is brought to its end inside a frame');
    const am = await ev('[16, 50, 100, 2000].map(g => G.Walk.arrMs(g))');   // (the wait gives the plan a share of a slow frame: counted in seconds, not in frames)
    assert.deepEqual(am, [8, 12.5, 25, 60], 'the plan a body waits for gets 8 ms of a frame at 60 frames a second, a quarter of a slower frame, at most 60 ms');
    assert.ok(r.steps >= 1 && r.wk, `the plan is waited for and comes from a worker: ${r.steps} calls of the page, from a worker: ${r.wk}`);
    assert.ok(r.here, 'the land under the player stands once the plan is whole');
    assert.ok(r.long < STEP, `the page makes none of the plan: its longest call for it ${Math.round(r.long)} ms (${STEP} at most)`);
    pass(`a jump into a ${['village', 'town', 'city'][B.kind]} nobody planned: its plan came from a worker (${r.steps} calls of the page that waited, the longest ${r.long.toFixed(1)} ms), the longest Walk.update ${Math.round(r.wu)} ms${r.prof ? ': ' + r.prof : ''}`);
  }
  const ge = await ev('[...G.Guard.errs.values()].map(e => e.sys + ": " + e.msg)'); assert.deepEqual(ge, [], 'no error');
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }

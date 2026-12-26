// What the seed says of far cells comes from a worker, the lifts of the snowy slopes too: node tools/facts.test.mjs
// Twice a second the page looked for the chairlifts of the cells of the ski grid around the player (Lift.update → Terr.lifts): a snowy
// slope is looked for at points all over a cell of 896 × 896, and every read of the ground there made the roads and the town plans of a
// region the page holds no land of. Every new game began with a second in there (2 s in the second Walk.update of a mountain world).
// It is the defect of the far ports (tools/shipplan.test.mjs), so both go one way now: Facts (32_land.js), a fact of the seed about a
// cell, worked out by a worker and taken by the page. In a new game in a snowy mountain world (the world of tools/lift.test.mjs):
// 1. from the first frame on no call of Walk.update takes as long as a freeze, and Lift.update looks for no lift itself (Terr.lift);
// 2. beside a lift the answers come, each is what the page itself works out for the same cell, and the chairs of the lift go round;
// 3. what the page's own generator knows already is taken as it is (a tool that asked for the lifts, land the page made itself);
// 4. without workers the page works out a cell a scan, and the lift is there all the same;
// 5. a worker makes the land first: a fact is due after every column and far tile asked of it (found in tools/net.test.mjs: a guest's one
//    worker spent the first minutes on the ports of far cells, due in 2 s, ahead of every column more than 25 cells behind the player).
//    Four kinds are the land itself and are not judged: the roads and the ground of the cell the player is in, and the far sea round it.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'north', site: ['mount'], biome: 'snow' }, SEED = 20261129, LONG = 700;   // ms: a frame this long is a freeze (GUARD.freeze)
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = [];
  await undrawn(page); page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 400, height: 300, deviceScaleFactor: 1 });
  // every Walk.update from the first one: how long it took; every Lift.update: the lifts the page looked for inside it
  // every job handed to a worker: how soon it is due (p, seconds): the latest column and far tile, the earliest fact
  // (the road net and the ground record of a cell are the land itself, what its columns are made of: due as the land is, tools/rdcell.test.mjs)
  await page.evaluateOnNewDocument(() => { window.WQ = { gens: 0, gen: 0, lod: 0, facts: 0, fact: 1e9 }; const pm = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (m) { if (m && m.t === 'gen') { WQ.gens++; if (m.p > WQ.gen) WQ.gen = m.p; } else if (m && m.t === 'lod') { if (m.p > WQ.lod) WQ.lod = m.p; } else if (m && m.t === 'fact' && !['rdc', 'grd', 'sea', 'sea4'].includes(m.k)) { WQ.facts++; if (m.p < WQ.fact) WQ.fact = m.p; } return pm.apply(this, arguments); }; });
  await page.evaluateOnNewDocument(() => { window.WU = { n: 0, long: 0, at: -1, lifts: 0, scans: 0 }; let inL = 0, TP = null; const iv = setInterval(() => {
    if (!window.G || !G.Walk || !G.Lift || G.Walk.__w) return; clearInterval(iv); const W = G.Walk, f = W.update, L = G.Lift, lu = L.update; W.__w = 1;
    // (the picture of the view kept for the next start, Land.packViewSnap, reads the meshes back from the card: 2.6 s on the software
    // card of a test machine, 5 ms on a phone. It is no read of the land and no build: its time is taken off the call it falls in)
    let SN = 0, SP = null; const snap = () => { const q = W.w && Object.getPrototypeOf(W.w); if (!q || q === SP || !q.packViewSnap) return; SP = q; const g = q.packViewSnap; q.packViewSnap = function () { const t = performance.now(); try { return g.apply(this, arguments); } finally { SN += performance.now() - t; } }; };
    const terr = () => { const q = W.w && W.w.T && Object.getPrototypeOf(W.w.T); if (!q || q === TP || !q.lift) return; TP = q; const g = q.lift; q.lift = function () { if (inL) WU.lifts++; return g.apply(this, arguments); }; };
    L.update = function () { terr(); snap(); inL = 1; WU.scans++; try { return lu.apply(this, arguments); } finally { inL = 0; } };
    W.update = function () { const t = performance.now(), s0 = SN; try { return f.apply(this, arguments); } finally { const d = performance.now() - t - (SN - s0); if (d > WU.long) { WU.long = d; WU.at = WU.n; } WU.n++; } }; }, 2); });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')), { timeout: 120000 });
  const ev = js => page.evaluate(js);
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${SEED}); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud && WU.n > 20', 'the world'); await sleep(6000);
  assert.ok(await ev('G.LodPool.ok && !!G.Walk.w.pid'), 'the game runs with workers');
  // 1. the start of the game
  const s0 = await ev('WU'); console.log('the start', JSON.stringify(s0));
  assert.ok(s0.scans > 0, 'Lift.update ran');
  assert.ok(s0.long < LONG, `no Walk.update of the start as long as a freeze: the longest (call ${s0.at} of ${s0.n}) took ${Math.round(s0.long)} ms (a freeze is ${LONG})`);
  assert.equal(s0.lifts, 0, `Lift.update looks for no lift itself (${s0.lifts} cells tried on the page in ${s0.scans} scans)`);
  pass(`a new game starts without a freeze of the walk (the longest Walk.update ${Math.round(s0.long)} ms) and the page looks for no lift in ${s0.scans} scans`);
  // 2. beside the nearest lift (the generator's own list finds it; its cache is emptied, so the page knows nothing of the lifts again)
  const r = JSON.parse(await ev(`(() => { const W = G.Walk, p = W.p, T = W.w.T, all = G.Lift.near(p.x, p.z, 4000).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)), r = all[0];
    T.skc = null; G.Facts.got = new Map(); if (!r) return 'null'; p.fly = true; p.x = r.x + .5; p.z = r.z + .5; p.y = r.y0 + 12; p.vy = 0; W.syncButtons(); return JSON.stringify({ key: r.key, gx: r.gx, gz: r.gz, x: r.x, z: r.z, D: r.D }); })()`));
  assert.ok(r, 'a lift within 4000 cells of the start');
  await until(`G.Facts.has('lift', ${r.gx}, ${r.gz}) && G.Facts.ask.size === 0 && G.Lift.Q.has(${r.key})`, 'the lift beside the player is known', 240);
  await until(`G.Town.cars.some(c => c.kind === 'lift' && c.lk === ${r.key})`, 'the chairs of the lift', 120);
  const cmp = JSON.parse(await ev(`(() => { const T = G.Walk.w.T, F = G.Facts, o = { n: 0, lifts: 0, bad: [] };
    for (const [k, v] of F.got) { const [kind, gx, gz] = k.split(' '); if (kind !== 'lift') continue; o.n++; if (v) o.lifts++; const mine = T.lift(+gx, +gz, T.liftKey(+gx, +gz)); if (JSON.stringify(mine) !== JSON.stringify(v)) o.bad.push(gx + ',' + gz); }
    o.chairs = G.Town.cars.filter(c => c.kind === 'lift' && c.lk === ${r.key}).reduce((n, c) => n + c.units.length, 0); return JSON.stringify(o); })()`));
  const s1 = await ev('WU'); console.log('beside the lift', JSON.stringify(r), JSON.stringify(cmp), JSON.stringify(s1));
  assert.ok(cmp.lifts >= 1 && cmp.n > cmp.lifts, `cells with a lift and cells without one were answered (${cmp.lifts} of ${cmp.n})`);
  assert.deepEqual(cmp.bad, [], 'every answer of a worker is what the page works out itself');
  assert.ok(cmp.chairs >= 4, 'the chairs of the lift go round: ' + cmp.chairs);
  assert.equal(s1.lifts, 0, `Lift.update looked for no lift itself on the way (${s1.lifts} cells tried on the page)`);
  pass(`beside a lift: ${cmp.n} cells answered by a worker (${cmp.lifts} with a lift), each the page's own answer; ${cmp.chairs} chairs go round`);
  // 3. what the page's generator knows is taken as it is: no worker is asked
  const pk = JSON.parse(await ev(`(() => { const F = G.Facts, T = G.Walk.w.T, f = G.LodPool.fact; let asked = 0; G.LodPool.fact = function () { asked++; return f.apply(this, arguments); };
    try { F.got = new Map(); const a = F.get('lift', ${r.gx}, ${r.gz}); return JSON.stringify({ asked, key: a && a.key }); } finally { G.LodPool.fact = f; } })()`));
  assert.deepEqual(pk, { asked: 0, key: r.key }, 'the lift the generator of the page knows is the fact, and no worker is asked');
  pass('what the page\'s own generator knows already is the fact (no worker asked)');
  // 4. without workers: a cell a scan on the page
  const noW = JSON.parse(await ev(`(() => { const F = G.Facts, L = G.Lift, T = G.Walk.w.T, p = G.Walk.p, f = G.LodPool.fact; G.LodPool.fact = () => 0; F.got = new Map(); T.skc = null; L.Q = new Map(); const l0 = WU.lifts; let n = 0, most = 0;
    try { for (; n < 40 && !L.Q.has(${r.key}); n++) { const b = WU.lifts; L.t = 0; L.update(1 / 30, p); most = Math.max(most, WU.lifts - b); } return JSON.stringify({ n, most, has: L.Q.has(${r.key}), tried: WU.lifts - l0 }); } finally { G.LodPool.fact = f; } })()`));
  console.log('without workers', JSON.stringify(noW));
  assert.ok(noW.has, 'the lift is found without workers');
  assert.ok(noW.most <= 1, 'a cell a scan at most on the page: ' + noW.most);
  pass(`without workers the page finds the lift itself, a cell a scan (${noW.n} scans)`);
  // 5. a fact waits for the land: whatever the eyes wait for (a column, a far tile) is due in a worker before a fact asked at the same moment
  const q = await ev('WQ'); console.log('due in a worker', JSON.stringify(q));
  assert.ok(q.facts > 0 && q.gens > 0, 'facts and columns were asked of the workers');
  assert.ok(q.fact > q.gen && q.fact > q.lod, `a fact is due after every column and far tile asked: the earliest fact in ${q.fact.toFixed(1)} s, the latest column in ${q.gen.toFixed(1)} s, the latest far tile in ${q.lod.toFixed(1)} s`);
  pass(`a fact never goes ahead of the land in a worker (due in ${q.fact.toFixed(1)} s; the latest column in ${q.gen.toFixed(1)} s)`);
  const ge = await ev('[...G.Guard.errs.values()].map(e => e.sys + ": " + e.msg)'); assert.deepEqual(ge.filter(e => /Lift|Facts|worker/.test(e)), [], 'no error of the lifts or the workers');
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }

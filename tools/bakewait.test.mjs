// No model is drawn in a frame that can wait for it: node tools/test.mjs bakewait
// The profile of a drive (build 684) found the picture frozen for 440 ms when a train came into sight: its two models were drawn and
// meshed inside the frame (316 ms; neither is "big": a box of 1.3 million cells), and so was the look of every passenger (107 ms).
// A crane truck of one million cells costs as much to draw as a hall of fifteen, so the size of the box says nothing about the frame.
// RULE (docs/ARCHITECTURE.md): a worker can draw every model of the catalog and every look of a person; a maker that comes again asks
// first (Lib.warm), makes its thing with stand-ins while the looks are drawn (Bake.soft) and puts it into the world when all are there.
// Here, in the built game:
// 1. a worker draws every model of the catalog, and looks of people, as the page draws them, byte for byte;
// 2. a train comes into the world with no long piece of work on the page (the code before the rule took 0.4 s in one frame), a worker
//    drew its cars and its people, and nobody aboard wears a stand-in;
// 3. a maker that comes again asks for all the looks in one pass, and what it made of stand-ins is not in the world;
// 4. with no worker the train is made on the page at once, as before;
// 5. a car of the road traffic (a body put together from parts, one of some dozens of its kind: 9-60 ms each on the page, and the
//    flight over a motorway met 430 ms of them in one frame) is drawn by a worker as the page draws it, and the maker that comes
//    again gets nothing until the body and the looks of its crew are there; who cannot come again gets the car at once.
import './chrome.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), LONG = +(process.env.LONG || 120);   // ms: a long piece (software drawing, 4 cores)
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
try {
  const page = await browser.newPage(), sleep = ms => new Promise(r => setTimeout(r, ms)), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 800, height: 500, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(250); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, { type: 'cottage', site: [], biome: 'meadow', town: 1 }); G.UIStart.setSeed(${+(process.env.SEED || 20261129)}); G.Game.play(); 1`);
  await until('!!G.Walk.w && !!G.Walk.hud && G.Town.ready()', 'the world');
  const OLD = await page.evaluate(() => !G.Bake.soft);   // (the code before the rule: only part 2 can be asked of it, and it is red there)
  assert.ok(await page.evaluate(() => !!(G.LodPool.ok && G.LodPool.ws && G.LodPool.ws.length)), 'the pool of workers is up');
  await page.evaluate(() => {
    window.same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
    window.timed = f => { const t = performance.now(), r = f(); return [performance.now() - t, r]; };
    // a railway loop of the world with its trains (the one Train.update would find when the player comes near)
    window.loop = () => { const T = G.Walk.w.T, RL = G.Rail; for (let d = 0; d <= 2; d++) for (let rz = -d; rz <= d; rz++) for (let rx = -d; rx <= d; rx++) { if (Math.max(Math.abs(rx), Math.abs(rz)) !== d) continue;
      const r = RL.loop(T, rx, rz); if (!r || !r.st.length || r.ln || !RL.tt(r).m) continue; RL.prof(T, T._rn || G.Roads.init(T), r); return r; } return null; };
    window.cold = () => { for (const id of ['train_loco', 'train_car']) { const it = G.Town.it(id); if (it._model) { it._model.free(); it._model = null; } it.wk = 0; const k = G.Lib.live.indexOf(it); if (k >= 0) G.Lib.live.splice(k, 1); }
      if (G.Ppl.A) G.Ppl.A.clear(); for (const [k, it] of G.Ppl.m) if (!G.Life.vis || !G.Town.cars.some(c => (c.units || []).some(u => (u.crew || []).some(o => o.it === it)))) { /* a look somebody may wear stays */ } };
  });

  // 2. the train (asked first: nothing has drawn its models yet)
  const tr = await page.evaluate(async () => {
    const r = loop(); if (!r) return { none: 1 };
    const T = G.Train, S = G.Wx.clock(), o = { had: !!G.Town.it('train_loco')._model || !!G.Town.it('train_car')._model, looks0: G.Ppl.m.size, n: 0, long: 0 }, t0 = performance.now(); let c = null;
    for (;;) { const [ms, x] = timed(() => T.make(r, 0, S)); o.long = Math.max(o.long, ms); o.n++; if (x) { c = x; break; } if (performance.now() - t0 > 90000) { o.late = 1; break; } await new Promise(f => setTimeout(f, 30)); }
    o.wait = Math.round(performance.now() - t0); if (!c) return o;
    o.units = c.units.length; o.crew = 0; o.standin = 0; o.looks = new Set();
    for (const u of c.units) for (const p of u.crew) { o.crew++; const it = G.Ppl.m.get(p.lk[0] * 1000 + p.lk[1]); o.looks.add(p.lk[0] * 1000 + p.lk[1]); if (p.it !== it || !it._model) o.standin++; }
    o.looks = o.looks.size; o.in = G.Town.cars.indexOf(c) >= 0; o.key = c.tk; o.rk = r.key;
    const k = G.Town.cars.indexOf(c); if (k >= 0) G.Town.cars.splice(k, 1);
    return o;
  });
  assert.ok(!tr.none, 'the world has a railway loop with trains near home');
  assert.ok(!tr.had, 'nothing drew the train before the test');
  assert.ok(tr.units >= 3 && tr.crew >= 4 && tr.in, 'the train is made and is in the world: ' + JSON.stringify(tr));
  assert.ok(tr.long <= LONG, `the train comes with no long piece of work on the page: the longest pass took ${tr.long.toFixed(0)} ms (a long piece: over ${LONG} ms)`);
  if (OLD) throw new Error('unreachable: the code before the rule fails above');
  assert.ok(!tr.late && tr.n > 1, 'workers drew the models while the page went on: ' + JSON.stringify(tr));
  assert.equal(tr.standin, 0, 'nobody aboard wears a stand-in: ' + JSON.stringify(tr));
  console.log(`ok 2 a train of ${tr.units} cars with ${tr.crew} people in ${tr.looks} looks: there after ${tr.wait} ms and ${tr.n} passes, the longest ${tr.long.toFixed(1)} ms on the page`);

  // 1. byte for byte
  const eq = await page.evaluate(async () => {
    const out = [], keys = G.Lib.items.filter(it => it.def && !it.base).map(it => ['lib', it.id]); for (let i = 0; i < 12; i++) keys.push(['ppl', G.Ppl.look(i % 8, i * 3 + 1)]);
    const plain = o => { const seen = new Map(); return JSON.stringify(o, (k, v) => { if (ArrayBuffer.isView(v)) return '[' + v.length + ']'; if (v && typeof v === 'object') { if (seen.has(v)) return '~' + seen.get(v); seen.set(v, seen.size); } return v; }); };   // (the parts of a model name each other: a ring)
    const one = async ([k, key]) => { const a = await new Promise(f => { if (!G.Bake.ask(k, key, f)) f(null); }), b = G.Bake.make(k, key), id = k === 'lib' ? key : 'look ' + plain(key);
      if (!a || !b) return [k, id, 'no model: worker ' + !!a + ', page ' + !!b];
      const bad = []; if (a.nq !== b.nq) bad.push('nq'); if (!same(new Uint8Array(a.buf), new Uint8Array(b.buf))) bad.push('buf');
      for (const f of ['mask', 'hmap', 'body']) if (!same(a.o[f], b.o[f])) bad.push(f);
      if (plain(a.meta.parts) !== plain(b.meta.parts) || plain(a.meta.size) !== plain(b.meta.size)) bad.push('meta'); if (plain(a.x) !== plain(b.x)) bad.push('x');
      return [k, id, bad.join(', ')]; };
    for (let i = 0; i < keys.length; i += 16) out.push(...await Promise.all(keys.slice(i, i + 16).map(one)));
    return out;
  });
  const bad = eq.filter(e => e[2]);
  assert.deepEqual(bad.slice(0, 8), [], `${bad.length} models from a worker differ from the page's`);
  assert.ok(eq.length > 1000, 'the whole catalog was asked: ' + eq.length);
  console.log(`ok 1 a worker draws ${eq.filter(e => e[0] === 'lib').length} models of the catalog and ${eq.filter(e => e[0] === 'ppl').length} looks of people as the page does, byte for byte`);

  // 3. one pass asks for all the looks; nothing made of stand-ins is in the world
  const soft = await page.evaluate(() => {
    const P = G.Ppl, B = G.Bake, o = { cars: G.Town.cars.length, fauna: G.Fauna.list.length }, want = []; for (let n = 20; n < 40 && want.length < 6; n++) if (!P.m.has(5000 + n)) want.push(n);
    const j0 = B.jobs.size, m0 = B.miss, p = G.Walk.p; let made = null;
    const [ms, r] = timed(() => B.soft(() => (made = want.map(n => G.Life.wear([5, n, ['#c99', '#321', '#246', '#333', '#222', '#111', '#555', '#111', '#777']], p.x, p.z)))));
    o.ms = ms; o.r = r; o.asked = B.jobs.size - j0; o.miss = B.miss - m0; o.want = want.length; o.stand = made.filter(q => q.it._model).length; o.on = B.on;
    o.cars1 = G.Town.cars.length; o.fauna1 = G.Fauna.list.length; o.none = B.soft(() => 7);
    let n = 0; B.soft(() => (n++, G.Ppl.it(6, 39)), 'x'); B.soft(() => (n++, G.Ppl.it(6, 39)), 'x'); o.passes = n;   // (the second pass waits for the workers)
    return o;
  });
  assert.ok(soft.want >= 3 && soft.r === null && soft.asked === soft.want && soft.miss === soft.want && soft.stand === soft.want && soft.on === 0, 'one pass asks a worker for every look and gives nothing back: ' + JSON.stringify(soft));
  assert.ok(soft.cars === soft.cars1 && soft.fauna === soft.fauna1 && soft.none === 7 && soft.passes === 1 && soft.ms <= LONG, 'a pass puts nothing into the world, a maker that lacked nothing keeps what it made, and a pass is not made again while the workers draw: ' + JSON.stringify(soft));
  console.log(`ok 3 a maker that comes again: ${soft.want} looks asked in one pass of ${soft.ms.toFixed(1)} ms, nothing of it in the world`);

  // 4. no worker: made here at once
  const solo = await page.evaluate(() => {
    const P = G.LodPool, ok = P.ok, r = loop(), o = {}; cold(); const m = new Map(G.Ppl.m); G.Ppl.m.clear();
    P.ok = false; try { const c = G.Train.make(r, 1 % G.Rail.tt(r).m, G.Wx.clock() + 3600); o.made = !!c; o.crew = c ? c.units.reduce((n, u) => n + u.crew.length, 0) : 0; o.model = !!G.Town.it('train_car')._model; const k = G.Town.cars.indexOf(c); if (k >= 0) G.Town.cars.splice(k, 1); }
    finally { P.ok = ok; for (const [k, it] of m) if (!G.Ppl.m.has(k)) G.Ppl.m.set(k, it); }
    return o;
  });
  assert.ok(solo.made && solo.crew >= 1 && solo.model, 'with no worker the train is made on the page at once: ' + JSON.stringify(solo));
  console.log('ok 4 with no worker the train is made on the page');
  // 5. a car of the traffic
  const car = await page.evaluate(async () => {
    const T = G.Town, C = G.Cars, B = G.Bake, p = G.Walk.p, o = { n: 0, long: 0, tried: 0 }, opt = s => ({ solo: true, seed: s, soft: 1 }); let seed = 0, c = null, key = null;
    for (let s = 7001; s < 7200 && !key; s++) { const m0 = new Set(C.A.keys()); o.tried++; const [ms, x] = timed(() => T.build('car', p.x + 30, p.z, 0, opt(s))); o.long = Math.max(o.long, ms);
      if (!x && B.lacked) for (const k of C.A.keys()) if (!m0.has(k)) { key = k; seed = s; } }
    if (!key) return o;
    o.key = key; o.cars0 = T.cars.length; const t0 = performance.now();
    for (;;) { const [ms, x] = timed(() => T.build('car', p.x + 30, p.z, 0, opt(seed))); o.long = Math.max(o.long, ms); o.n++; if (x) { c = x; break; } if (performance.now() - t0 > 60000) { o.late = 1; break; } await new Promise(f => setTimeout(f, 30)); }
    o.wait = Math.round(performance.now() - t0); if (!c) return o;
    const it = C.m.get(key); o.same = c.units[0].it === it || c.units[0].it.dbase === it; o.crew = c.units[0].crew.length; o.standin = c.units[0].crew.filter(q => !q.it._model || G.Ppl.m.get(q.lk[0] * 1000 + q.lk[1]) !== q.it).length; o.in = T.cars.length - o.cars0;
    // the worker's body and the page's: the same bytes
    const a = await new Promise(f => { if (!B.ask('car', key, f)) f(null); }), b = B.make('car', key);
    o.eq = !!a && !!b && a.nq === b.nq && same(new Uint8Array(a.buf), new Uint8Array(b.buf)) && same(a.o.mask, b.o.mask) && same(a.o.hmap, b.o.hmap) && JSON.stringify(a.meta.size) === JSON.stringify(b.meta.size);
    o.seats = JSON.stringify(it.veh.seats) === JSON.stringify(C.blank(it.id, it.vn).veh.seats) && it.veh.seats.length > 0;
    // a fresh body waits for its maker: the sweep of bodies nobody uses leaves it
    it.nw = performance.now(); C.gc(); o.kept = C.m.get(key) === it;
    // who cannot come again (a saved car, a tap) gets the car at once, drawn here
    let s2 = 0; for (let s = 9001; s < 9200 && !s2; s++) { const n0 = C.m.size, a0 = C.A.size, x = T.build('car', p.x + 30, p.z, 0, { solo: true, seed: s }); if (!x) { o.hard = 'no car for seed ' + s; break; } if (C.m.size > n0 || C.A.size === a0) { s2 = s; o.hard = C.A.size === a0 ? 'at once' : 'asked a worker'; } }
    return o;
  });
  assert.ok(car.key, 'a car whose body is not there is asked of a worker and the pass gives nothing: ' + JSON.stringify(car));
  assert.ok(!car.late && car.n > 1 && car.same && car.in === 0, 'the maker that comes again gets the car when a worker has drawn its body, and nothing of the passes is in the world: ' + JSON.stringify(car));
  assert.ok(car.long <= LONG, `no pass is a long piece of work on the page: the longest took ${car.long.toFixed(0)} ms (over ${LONG} ms is long)`);
  assert.ok(car.crew >= 1 && car.standin === 0, 'its crew is aboard and nobody wears a stand-in: ' + JSON.stringify(car));
  assert.ok(car.eq && car.seats, 'a worker draws the body as the page does, byte for byte, and its seats are the seats of that body: ' + JSON.stringify(car));
  assert.ok(car.kept, 'a body a worker has just drawn is not swept away before its maker comes for it');
  assert.equal(car.hard, 'at once', 'who cannot come again gets the car at once');
  console.log(`ok 5 a car of the traffic (${car.key}) with ${car.crew} aboard: there after ${car.wait} ms and ${car.n} passes, the longest ${car.long.toFixed(1)} ms on the page`);
  assert.deepEqual(errs, [], 'no page errors: ' + errs.join(' | '));
  console.log('✓ bakewait: no model is drawn in a frame that can wait for it');
} finally { await browser.close(); }

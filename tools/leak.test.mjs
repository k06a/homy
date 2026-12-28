// Memory leaks that came back would fail here: node tools/leak.test.mjs
// The built game in headless Chrome. The long hunt is tools/leak.soak.mjs (hours of play measured round by round); this test keeps
// the leaks it found from coming back, in a few minutes:
// 1. out to the start screen and into the world again, four times: the JS heap and the array buffers stay where the first world
//    left them. Before build 3xx every exit kept the whole old world alive (the town plans in Settle.lru hold their land, P.L): about
//    7 MB of heap and 48 MB of buffers more with every entry, up to 14 old worlds (8 on a phone);
// 2. nothing global keeps a land that is gone: the town plans, the palette tables of the Rust core and of the mesher worker;
// 3. the lava kernel (a WebAssembly instance of 23 MB) lives only while a flow uses it on this thread: the flows of a computer run
//    in the worker, and it was kept on the page from the first frames of every world;
// 4. the coarse caches of the terrain that grow with the area seen (the relief under the roads, the waterfalls) stay bounded.
// 5. the worker threads (each a second copy of the game) let a world go when the page does: nothing global there holds a dropped land
//    (the town plans, the flow of a volcano), and the heaps of the workers stay where the first world left them. Before build 517 the
//    one worker of a phone held 27 MB more after one exit and entry, 38 MB after three;
// 6. the light kernel (WebAssembly) lives and dies with its volume: its memory after four more entries is what it was after the first
//    (the one instance of the page grew from 26.7 to 45.6 MB: a WebAssembly memory never shrinks);
// 7. `ascii`: the game's script is ASCII alone, so the browser keeps its text at one byte a character (two with a single Cyrillic letter
//    or emoji in it: 3 MB more in the page and in every worker);
// 8. `count`: the game's own count of what JavaScript holds (Mem.js on the page, Mem.wk for the workers, 97_mem.js) stays near what the
//    browser says of the same memory. A new cache that nobody weighs moves the two apart: give it a line in 97_mem.js;
// 9. `renew`: workers that hold more for the land than WK_CAP have their lands told anew (LodPool.renew), and the land goes on loading
//    from them; a worker is asked for nothing while that would lose a job for good;
// 10. `lists`: memos keyed by a body do not keep the body (Ball.vel), memos keyed by a place are bounded (Art.no).
// 11. `ground`: the ground records of settlements (Vill, Weave) are let go when unread for ST_KEEP.age s above ST_KEEP.n of them, never
//     under a built plan, and a record made again is the same record.
// 12. `blast`: the kernel of the blasts is its own instance: after the last charge and job it is gone, and the memory of the core that
//     keeps the columns has grown by no more than the columns packed there meanwhile (a strong charge took tens of MB of scratch there
//     for the life of the page).
// Limits are measured values plus a margin; a change that needs more must raise them on purpose.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = process.env.PAGE || path.join(ROOT, 'index.html'), MB = 1048576, N = +(process.env.N || 4);
const LIMIT = { heap: 6, buffers: 30, worker: 12, light: 1.05, count: .35 };   // worker: MB a worker's heap and buffers may gain over the entries; count: how far the own count may be from the browser's
import fs from 'node:fs';
   // MB more than after the first entry (measured: +1 and +2; before the fix +29 and +190)
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=480,360'] });
let fail = 0; const check = (ok, msg) => { if (!ok) fail++; console.log((ok ? '  ✓ ' : '  ✗ ') + msg); };
{ // the text of the game inside the page: either plain <script> or compressed #homy_blob (.cache/game.min.js)
  const html = fs.readFileSync(PAGE, 'utf8'), minF = path.join(ROOT, '.cache/game.min.js');
  const scr = html.includes('id="homy_blob"') && fs.existsSync(minF) ? fs.readFileSync(minF, 'utf8') : [...html.matchAll(/<script(?:\s+id="homy_blob"[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0] || '';
  const bad = scr.match(/[^\x00-\x7f]/g) || [];
  check(scr.length > 5e5 && (process.env.MINIFY0 || !bad.length), `ascii: the game's script (${(scr.length / 1048576).toFixed(1)} M characters) is ASCII alone: ${bad.length} other characters${bad.length ? ' (' + [...new Set(bad)].slice(0, 8).join('') + ')' : ''}`); }
try {
  const page = await browser.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 480, height: 360 });
  await page.evaluateOnNewDocument(() => { localStorage.setItem('hsh.lang', '"en"'); localStorage.setItem('hsh.seen', '99999'); });
  await page.goto('file://' + PAGE);
  const cdp = await page.createCDPSession(), ev = js => page.evaluate(js);
  const until = async (js, what, ms = 300000) => { const t = Date.now(); for (;;) { if (await ev(js).catch(() => false)) return; if (Date.now() - t > ms) throw new Error('timed out: ' + what); await sleep(400); } };
  // the lowest of six readings over five seconds: the buffers of the land being meshed come and go (55, 91 and 60 MB in three entries on end), while
  // what is held stays held in every reading
  const heap1 = async () => { for (let i = 0; i < 3; i++) { await cdp.send('HeapProfiler.collectGarbage'); await sleep(100); } const u = await cdp.send('Runtime.getHeapUsage'); return { js: u.usedSize / MB, buf: (u.backingStorageSize || 0) / MB }; };
  const heap = async () => { const h = await heap1(); h.top = h.buf; for (let i = 0; i < 5; i++) { await sleep(700); const q = await heap1(); h.js = Math.min(h.js, q.js); h.top = Math.max(h.top, q.buf); h.buf = Math.min(h.buf, q.buf); } return h; };
  // the world in view, built with the page yielding in between (workers answer only then), as a player standing there would see it
  const LOAD = `(async()=>{ const w=G.Walk.w,p=G.Walk.p,t=performance.now(); for(;performance.now()-t<30000;){ w.update(p.x,p.y,p.z,60,w.fx,w.fz); if(w._idle) break; await new Promise(r=>setTimeout(r,0)); } return 1 })()`;
  const enter = async () => { await ev('G.Game.play(); 1'); await until('!!G.Walk.w && !!G.Walk.hud && G.Game.state === "walk"', 'the world'); await sleep(3000); await ev(LOAD); await sleep(2000); await ev(LOAD); };
  // what may hold a land: everything global that points at one must point at the land of the world
  const holders = `(()=>{ const w = G.Walk.w, bad = []; for (const s of G.Settle.lru) if (s.plan && s.plan.L !== w) bad.push('Settle.lru'); if (G.Core.land && G.Core.land !== w) bad.push('Core.land'); if (G.MeshW.land && G.MeshW.land !== w) bad.push('MeshW.land'); return bad; })()`;
  await until('window.G && G.UIStart && G.UIStart.demo && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the start screen');
  await page.evaluate((P) => { Object.assign(G.P, P); G.UIStart.setSeed(20261129); }, P); await sleep(4000);
  await enter();
  // the workers that are a copy of the game: their heaps and buffers (CDP), what they say they hold and what they hold of dropped lands
  const wheap = async () => { let n = 0; for (const w of page.workers()) { try { const c = w.client; await c.send('HeapProfiler.collectGarbage').catch(() => {}); const u = await c.send('Runtime.getHeapUsage'); if (u.usedSize > 4 * MB) n += (u.usedSize + (u.backingStorageSize || 0)) / MB; } catch (e) {} } return n; };
  const ask = async () => { await ev('for (const w of G.LodPool.ws) w.mheld = -1; G.LodPool.ask(); 1'); await until('G.LodPool.ws.every(w => w.mheld >= 0)', 'the answer of the workers', 60000); return ev('({ held: G.LodPool.ws.reduce((n, w) => n + w.mheld, 0), wk: G.Mem.wk / 1048576, js: G.Mem.all() / 1048576, n: G.LodPool.ws.length })'); };
  const light = () => ev('G.Walk.w.lv && G.Walk.w.lv.W ? G.Walk.w.lv.W.memory.buffer.byteLength / 1048576 : 0');
  const w0 = await wheap(), l0 = await light();
  const h0 = await heap(); console.log(`in the world: heap ${h0.js.toFixed(1)} MB, array buffers ${h0.buf.toFixed(1)} MB, plans kept ${await ev('G.Settle.lru.filter(s => s.plan).length')}`);
  // the lava kernel: kept only while this thread runs a flow
  { const r = await ev('({ one: !!G.LavaW.one, sim: !!G.Lava.sim, v: !!G.Lava.v, pool: !!G.LodPool.ok })');
    check(r.pool ? !r.one && !r.sim : r.one === r.sim, `the lava kernel is kept only with a flow on this thread, and the flows of a computer run in the worker (instance ${r.one}, flow here ${r.sim}, volcano near ${r.v}, worker ${r.pool})`); }
  let h = h0;
  for (let i = 1; i <= N; i++) {
    await ev('G.Walk.exit(); 1'); await until('G.Game.state === "start" && !!G.UIStart.demo', 'the start screen again'); await sleep(4000);
    await enter(); h = await heap(); console.log(`entered again ${i}: heap ${h.js.toFixed(1)} MB, array buffers ${h.buf.toFixed(1)} MB (at most ${h.top.toFixed(1)})`);
    check((await ev(holders)).length === 0, `nothing global holds an old land: ${JSON.stringify(await ev(holders))}`);
  }
  { const w1 = await wheap(), a = await ask(), l1 = await light();
    check(a.held === 0, `no worker holds a land the page has dropped: ${a.held} held by ${a.n} worker(s)`);
    check(w1 <= w0 + LIMIT.worker * a.n, `the workers after ${N} more entries: ${w1.toFixed(1)} MB ≤ ${w0.toFixed(1)} + ${LIMIT.worker} × ${a.n}`);
    check(!l0 || l1 <= l0 * LIMIT.light, `the light kernel's memory after ${N} more entries: ${l1.toFixed(1)} MB ≤ ${l0.toFixed(1)} × ${LIMIT.light}`);
    // the own count against the browser: the page (heap + buffers, less what Mem counts elsewhere: the columns, the models, the light volume) and the workers
    const own = await ev('({ world: G.Walk.w.mem() / 1048576, cpu: G.Mem.cpu / 1048576, lv: (G.Mem.texs.lv || 0) * .6 / 1048576, code: (G.Mem.jsv.code || 0) / 1048576 })');
    const truth = h.js + h.buf - own.world - own.cpu - own.lv + own.code, d = Math.abs(a.js - truth) / truth, dw = Math.abs(a.wk - w1) / w1;
    check(d <= LIMIT.count, `count: the page's own count ${a.js.toFixed(1)} MB against the browser's ${truth.toFixed(1)} MB (off by ${(d * 100).toFixed(0)}% ≤ ${LIMIT.count * 100}%)`);
    check(dw <= LIMIT.count, `count: the workers' own count ${a.wk.toFixed(1)} MB against the browser's ${w1.toFixed(1)} MB (off by ${(dw * 100).toFixed(0)}% ≤ ${LIMIT.count * 100}%)`); }
  // renew: with a cap of nothing the next answer of the workers has their lands told anew; the land then loads on from them
  { const r0 = await ev('G.LodPool.renN || 0'), n = await ev('G.LodPool.ws.length'); await ev('G.WK_CAP.keep = [G.WK_CAP.max, G.WK_CAP.rest]; G.WK_CAP.max = 0; G.WK_CAP.rest = 0; G.Mem.askT = 1e15; 1'); await ask(); await sleep(500);   // (askT: the game's own question, every 5 s, would bring a second round of answers in)
    const r1 = await ev('G.LodPool.renN || 0'); await ev('[G.WK_CAP.max, G.WK_CAP.rest] = G.WK_CAP.keep; G.Mem.askT = 0; 1');
    check(r1 > r0 && r1 <= r0 + n, `renew: over the cap the workers' lands are told anew (${r1 - r0} time, an answer of ${n} workers each)`);   // (each answer finds a worker over a cap of nothing, but while a job is held)
    // fly a kilometre off: new columns and far tiles must come from the renewed workers
    const c0 = await ev('G.LodPool.cnt'); await ev('(() => { const p = G.Walk.p; p.fly = true; p.x += 1000; p.y = Math.max(G.Walk.w.T.at(p.x, p.z) + 30, 60); return 1; })()'); await ev(LOAD); await sleep(2000); await ev(LOAD);
    const r = await ev('({ cnt: G.LodPool.cnt, ok: G.LodPool.ok, idle: !!G.Walk.w._idle, pid: G.Walk.w.pid, gbad: G.Walk.w.gbad.size })'), a = await ask();
    check(r.ok && r.cnt > c0 + 4 && r.pid > 0, `renew: the land loads on from the renewed workers (${r.cnt - c0} far tiles since, columns refused ${r.gbad})`);
    check(a.held === 0, `renew: no worker holds the land it had before (${a.held})`); }
  // blast: a charge of power 9 by the house; the scratch of its box lives in the blasts' own kernel and goes with it
  { const b0 = await ev(`(async () => { const W = G.Walk, w = W.w, p = W.p, x = Math.round(p.x + 12), z = Math.round(p.z + 9); let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--;
      const h0 = G.Hist.at, c0 = G.Core.x ? G.Core.x.memory.buffer.byteLength : 0, s0 = G.Core.x && G.Core.x.st_size ? G.Core.x.st_size() : 0; let peak = 0; W.setMode('boom'); G.Boom.setPow(9); G.Boom.last = 0; const k = G.Boom.list.length;
      G.Build.tap({ x, y: y - 1, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y - 1, z) }); const put = G.Boom.list.length - k, core = G.BoomCore.on();
      const done = () => !G.Boom.list.length && !G.Boom.jobs.length && !G.Crash.jobs.size && !G.Crash.bat;
      for (let s = 0; s < 900 && !done(); s++) { const t = performance.now(); while (performance.now() - t < 150 && !done()) { W.update(1 / 30); w.update(p.x, p.y, p.z, 60); peak = Math.max(peak, G.BoomCore.bytes()); } await new Promise(r => setTimeout(r, 40)); }
      const ended = done(); for (let s = 0; s < 30; s++) { W.update(1 / 30); w.update(p.x, p.y, p.z, 60); }
      W.setMode('walk'); let u = 0; while (G.Hist.at > h0 && G.Hist.undo(w)) u++;
      return { c0, s0, put, core, ended, peak, c1: G.Core.x ? G.Core.x.memory.buffer.byteLength : 0, s1: G.Core.x && G.Core.x.st_size ? G.Core.x.st_size() : 0, k: !!G.BoomCore.k, u }; })()`), b1 = b0;
    check(b0.ended, 'blast: the charge went off and its jobs ended');
    check(b0.put === 1, 'blast: a charge was placed');
    if (b0.core) check(b1.peak > 0, `blast: the box was staged in the blasts' own kernel (${(b1.peak / 1048576).toFixed(1)} MB at its most)`);
    check(!b1.k, 'blast: the kernel of the blasts is gone after the last charge and job');
    // (the core's memory holds the packed columns too, and those keep coming while the charge works: columns of the land around are
    // packed COLD.age frames after they were made. What the store took is its own; the memory may grow by that, in steps of 1 MB)
    const grew = b1.c1 - b0.c0, st = b1.s1 - b0.s0;
    check(grew <= st + MB && st < 8 * MB, `blast: the memory of the core that keeps the columns grew by no more than its packed columns did (${(b0.c0 / MB).toFixed(1)} MB → ${(b1.c1 / MB).toFixed(1)} MB, the packed columns by ${(st / MB).toFixed(2)} MB)`); }
  // lists: a memo keyed by a body lets the body go; a memo keyed by a place has a bound
  { const r = await ev('({ vel: G.Ball.vel instanceof WeakMap, no: G.ART_NO })'), src = fs.readFileSync(path.join(ROOT, 'src/game/79_art.js'), 'utf8');
    { const f = await ev(`(() => { const F = G.Folk, P = G.Settle.lru.map(s => s.plan).filter(p => p && p.nav), big = Math.max(0, ...P.map(p => p.nav.W * p.nav.W)); return { n: P.length, own: P.filter(p => p.nav.g || p.nav.from || p.nav.st).length, sc: F.sc.n, big, wk: G.Mem.wk }; })()`);
      check(f.own === 0 && f.sc <= Math.max(f.big, 1) * 4, `lists: the path search has one working memory for all towns (${f.n} walking grids, ${f.own} with their own; ${f.sc} cells)`);
      check(f.wk > 0, `count: the workers answer what they hold (${(f.wk / 1048576).toFixed(1)} MB)`); }
    check(r.vel, 'lists: the velocities of the bodies near a ball are kept by the bodies themselves (a WeakMap)');
    check(r.no > 0 && /this\.no\.size > ART_NO\) this\.no\.clear\(\); this\.no\.set\(k, r\)/.test(src), `lists: the memo of what lies where starts over above ${r.no} places`); }
  // ground: records of settlements nobody reads are let go, the read and the planned ones stay, and a record comes back the same
  { const r = await ev(`(() => { const K = G.ST_KEEP, N = K.n + 12, M = new Map(), T = { _stm: M };
      for (let i = 0; i < N; i++) M.set(i, { s: i % 3 ? { wv: { i } } : { vg: { i } } });
      const few = new Map([...M].slice(0, K.n)); G.Settle.trim({ _stm: few }, 0); const lowCut = G.Settle.trim({ _stm: few }, 1e6);
      for (const c of M.values()) c.s.wt = undefined;
      const c0 = G.Settle.trim(T, 1000); M.get(1).s.plan = {}; G.Settle.trim(T, 1000 + K.age - 1); G.Weave.make(null, M.get(2).s);
      const c1 = G.Settle.trim(T, 1000 + K.age + 1); let left = 0; for (const c of M.values()) if (c.s.wv || c.s.vg) left++;
      const W = G.Walk.w, t = W.T; let s = null; for (const c of t._stm.values()) if (c.s && c.s.kind > 0 && G.Weave.on(t, c.s)) { s = c.s; break; }
      let same = null; if (s) { const a = JSON.stringify(G.Weave.make(t, s)), keep = s.wv; s.wv = null; same = JSON.stringify(G.Weave.make(t, s)) === a; s.wv = keep; }
      return { N, lowCut, c0, c1, left, plan: !!M.get(1).s.wv, read: !!M.get(2).s.wv, same }; })()`);
    check(r.lowCut === 0, `ground: up to ST_KEEP.n records nothing is let go (${r.lowCut})`);
    check(r.c0 === 0 && r.c1 === r.N - 2 && r.left === 2, `ground: of ${r.N} records unread for the age all but the planned and the read one are let go (${r.c1}, left ${r.left})`);
    check(r.plan && r.read, 'ground: a record under a built plan and one just read stay');
    check(r.same !== false, 'ground: a record made again is the same record' + (r.same === null ? ' (no grown town here)' : '')); }
  check(h.js <= h0.js + LIMIT.heap, `the JS heap after ${N} more entries: ${h.js.toFixed(1)} MB ≤ ${h0.js.toFixed(1)} + ${LIMIT.heap}`);
  check(h.buf <= h0.buf + LIMIT.buffers, `array buffers after ${N} more entries: ${h.buf.toFixed(1)} MB ≤ ${h0.buf.toFixed(1)} + ${LIMIT.buffers}`);
  // the coarse caches stay bounded however much land is seen
  { const r = await ev(`(()=>{ const T = G.Walk.w.T, R = G.Roads, N = T._rn || R.init(T); for (let i = 0; i < 30000; i++) R.latN(T, N, 1000 + i, -7000); for (let i = 0; i < 6000; i++) T.fall(500 + i, 900, false); return { lat: N.lat.size, falls: T.falls.size }; })()`);
    check(r.lat <= 20001 && r.falls <= 4001, `the relief under the roads and the waterfalls are kept within bounds: ${r.lat} ≤ 20001, ${r.falls} ≤ 4001`); }
  check(!errs.length, 'no errors on the page' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
} finally { await browser.close(); }
if (fail) { console.log(`\n${fail} check(s) failed`); process.exit(1); }
console.log('\nleaks: all checks passed');

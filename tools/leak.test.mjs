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
// Limits are measured values plus a margin; a change that needs more must raise them on purpose.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = process.env.PAGE || path.join(ROOT, 'index.html'), MB = 1048576, N = +(process.env.N || 4);
const LIMIT = { heap: 6, buffers: 30 };   // MB more than after the first entry (measured: +1 and +2; before the fix +29 and +190)
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=480,360'] });
let fail = 0; const check = (ok, msg) => { if (!ok) fail++; console.log((ok ? '  ✓ ' : '  ✗ ') + msg); };
try {
  const page = await browser.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 480, height: 360 });
  await page.evaluateOnNewDocument(() => { localStorage.setItem('hsh.lang', '"en"'); localStorage.setItem('hsh.seen', '99999'); });
  await page.goto('file://' + PAGE);
  const cdp = await page.createCDPSession(), ev = js => page.evaluate(js);
  const until = async (js, what, ms = 300000) => { const t = Date.now(); for (;;) { if (await ev(js).catch(() => false)) return; if (Date.now() - t > ms) throw new Error('timed out: ' + what); await sleep(400); } };
  const heap = async () => { for (let i = 0; i < 3; i++) { await cdp.send('HeapProfiler.collectGarbage'); await sleep(100); } const u = await cdp.send('Runtime.getHeapUsage'); return { js: u.usedSize / MB, buf: (u.backingStorageSize || 0) / MB }; };
  // the world in view, built with the page yielding in between (workers answer only then), as a player standing there would see it
  const LOAD = `(async()=>{ const w=G.Walk.w,p=G.Walk.p,t=performance.now(); for(;performance.now()-t<30000;){ w.update(p.x,p.y,p.z,60,w.fx,w.fz); if(w._idle) break; await new Promise(r=>setTimeout(r,0)); } return 1 })()`;
  const enter = async () => { await ev('G.Game.play(); 1'); await until('!!G.Walk.w && !!G.Walk.hud && G.Game.state === "walk"', 'the world'); await sleep(3000); await ev(LOAD); await sleep(2000); await ev(LOAD); };
  // what may hold a land: everything global that points at one must point at the land of the world
  const holders = `(()=>{ const w = G.Walk.w, bad = []; for (const s of G.Settle.lru) if (s.plan && s.plan.L !== w) bad.push('Settle.lru'); if (G.Core.land && G.Core.land !== w) bad.push('Core.land'); if (G.MeshW.land && G.MeshW.land !== w) bad.push('MeshW.land'); return bad; })()`;
  await until('window.G && G.UIStart && G.UIStart.demo && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the start screen');
  await page.evaluate((P) => { Object.assign(G.P, P); G.UIStart.setSeed(20261129); }, P); await sleep(4000);
  await enter();
  const h0 = await heap(); console.log(`in the world: heap ${h0.js.toFixed(1)} MB, array buffers ${h0.buf.toFixed(1)} MB, plans kept ${await ev('G.Settle.lru.filter(s => s.plan).length')}`);
  // the lava kernel: kept only while this thread runs a flow
  { const r = await ev('({ one: !!G.LavaW.one, sim: !!G.Lava.sim, v: !!G.Lava.v, pool: !!G.LodPool.ok })');
    check(r.pool ? !r.one && !r.sim : r.one === r.sim, `the lava kernel is kept only with a flow on this thread, and the flows of a computer run in the worker (instance ${r.one}, flow here ${r.sim}, volcano near ${r.v}, worker ${r.pool})`); }
  let h = h0;
  for (let i = 1; i <= N; i++) {
    await ev('G.Walk.exit(); 1'); await until('G.Game.state === "start" && !!G.UIStart.demo', 'the start screen again'); await sleep(4000);
    await enter(); h = await heap(); console.log(`entered again ${i}: heap ${h.js.toFixed(1)} MB, array buffers ${h.buf.toFixed(1)} MB`);
    check((await ev(holders)).length === 0, `nothing global holds an old land: ${JSON.stringify(await ev(holders))}`);
  }
  check(h.js <= h0.js + LIMIT.heap, `the JS heap after ${N} more entries: ${h.js.toFixed(1)} MB ≤ ${h0.js.toFixed(1)} + ${LIMIT.heap}`);
  check(h.buf <= h0.buf + LIMIT.buffers, `array buffers after ${N} more entries: ${h.buf.toFixed(1)} MB ≤ ${h0.buf.toFixed(1)} + ${LIMIT.buffers}`);
  // the coarse caches stay bounded however much land is seen
  { const r = await ev(`(()=>{ const T = G.Walk.w.T, R = G.Roads, N = T._rn || R.init(T); for (let i = 0; i < 30000; i++) R.latN(T, N, 1000 + i, -7000); for (let i = 0; i < 6000; i++) T.fall(500 + i, 900, false); return { lat: N.lat.size, falls: T.falls.size }; })()`);
    check(r.lat <= 20001 && r.falls <= 4001, `the relief under the roads and the waterfalls are kept within bounds: ${r.lat} ≤ 20001, ${r.falls} ≤ 4001`); }
  check(!errs.length, 'no errors on the page' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
} finally { await browser.close(); }
if (fail) { console.log(`\n${fail} check(s) failed`); process.exit(1); }
console.log('\nleaks: all checks passed');

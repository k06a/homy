// The memory footprint of the game: node tools/mem.test.mjs
// The built game in headless Chrome, on the screen of a phone. A phone kills a page that takes too much memory (the page
// "reloads by itself"), so the big things are counted and held to budgets:
// 1. the start screen: bytes of vertex buffers, drawn catalog models, worker threads;
// 2. a phone (its user agent, no deviceMemory): the small budget, no worker, small shadow maps;
// 3. standing in the world: the count of the game (Mem) against the budget, and against the real buffers of the context;
// 4. the quality gives way to memory: started far too high, it comes down until the count fits the budget of the phone;
// 5. a long flight down the street and back: nothing grows (columns, furniture batches, buffers, lots, drawn models);
// 6. leaving the world and entering again, three times: the buffers come back to the same number.
// The counts come from the page itself: every bufferData / deleteBuffer of the WebGL context is recorded before the game
// starts, so a buffer the game forgot to count or to free shows up here.
// Limits are the measured values plus about a quarter; a change that needs more must raise them on purpose.
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: 'town', biome: 'meadow', town: 2, pets: 1 };
const SEED = 20261129, MB = 1048576;
const LIMIT = {
  startBuf: 14,      // MB of vertex buffers on the start screen (56 before the models were drawn on demand)
  startModels: 180,  // catalog models drawn for the start screen (766 before)
  idle: 110,         // MB the game counts standing in the world at quality 3
  phoneFit: 260,     // MB: the budget of a phone
  phoneQ: 2,         // the quality a phone must still reach inside its budget
  walkPeak: 150,     // MB at any stop of the flight at quality 3
};

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
// counts every buffer of the WebGL context and every worker; phone: look like an iPhone (no navigator.deviceMemory there)
const HOOK = phone => {
  const M = window.__M = { buf: 0, nbuf: 0, workers: 0 };
  const C = WebGL2RenderingContext.prototype, sz = new WeakMap(), bound = {};
  const bb = C.bindBuffer; C.bindBuffer = function (t, b) { bound[t] = b; return bb.call(this, t, b); };
  const bd = C.bufferData; C.bufferData = function (t, d) { const b = bound[t], n = typeof d === 'number' ? d : d ? d.byteLength : 0; if (b) { M.buf += n - (sz.get(b) || 0); if (!sz.has(b)) M.nbuf++; sz.set(b, n); } return bd.apply(this, arguments); };
  const db = C.deleteBuffer; C.deleteBuffer = function (b) { if (b && sz.has(b)) { M.buf -= sz.get(b); M.nbuf--; sz.delete(b); } return db.call(this, b); };
  const W = window.Worker; window.Worker = function (u, o) { M.workers++; return new W(u, o); };
  if (phone) Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => undefined });
};
async function open(phone) {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  if (phone) await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.evaluateOnNewDocument(HOOK, phone);
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  const ev = js => page.evaluate(js);
  const until = async (js, what) => { for (let i = 0; i < 1200; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && !!G.UIStart.demo', 'the start screen');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${SEED}); 1`);
  await sleep(6000); await until('!G.UIStart.regenT && !!G.UIStart.demo.world', 'the preview');
  // build everything in view without waiting for frames (a software renderer draws one in seconds)
  const LOAD = `(()=>{ const w=G.Walk.w,p=G.Walk.p,t=performance.now(); w.fogR=G.Quality.view(); for(;!w._idle&&performance.now()-t<4000;) w.update(p.x,p.y,p.z,200,w.fx,w.fz); return w._idle })()`;
  const load = async () => { await until(LOAD, 'the world in view'); await sleep(1500); await until(LOAD, 'the world in view'); };
  const stat = () => ev(`(()=>{ const w=G.Walk.w, M=window.__M, L=G.Lib, m=G.Mem; let cols=0, lods=0; if(w){ cols=w.cols.size; for(const k of w.lods) lods+=k.size; }
    return { mem: m.mb(), gpu: m.gpu/${MB}, buf: M.buf/${MB}, nbuf: M.nbuf, workers: M.workers, budget: m.budget, models: L.live.length, lib: L.mem()/${MB}, cols, lods, fb: w?w.fb.size:0, groups: w?w.groups.size:0, slots: w?w.slots.size:0, insts: w?w.insts.filter(Boolean).length:0, q: G.Quality.cur(), shadow: G.Shadow.size }; })()`);
  const play = async q => { await ev('G.Game.play(); 1'); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(3000); await ev(`G.Quality.lock = ${q}; 1`); await sleep(2500); await load(); };
  return { page, ev, until, load, stat, play, errs };
}
const r1 = v => +v.toFixed(1), show = (t, s) => console.log(t.padEnd(26), Object.entries(s).map(([k, v]) => k + ' ' + (typeof v === 'number' ? r1(v) : v)).join(' · '));
let fail = 0;
const check = (ok, msg) => { if (!ok) { fail++; console.log('  ✗ ' + msg); } else console.log('  ✓ ' + msg); };

try {
  { // ----- a computer (the test machine reports its memory): the start screen, the world, the flight, entering again -----
    const T = await open(false);
    let s = await T.stat(); show('1. start screen', s);
    check(s.buf <= LIMIT.startBuf, `vertex buffers on the start screen: ${r1(s.buf)} MB ≤ ${LIMIT.startBuf}`);
    check(s.models <= LIMIT.startModels, `catalog models drawn for the start screen: ${s.models} ≤ ${LIMIT.startModels} of ${await T.ev('G.Lib.total')}`);
    check(s.workers <= 1, `worker threads on four cores: ${s.workers} ≤ 1`);
    check(await T.ev('G.Lib.loaded >= G.Lib.total'), 'the library is ready at once');

    await T.play(3); s = await T.stat(); show('3. in the world, q 3', s); const idle = s;
    check(s.mem <= LIMIT.idle, `the game counts ${r1(s.mem)} MB ≤ ${LIMIT.idle}`);
    check(Math.abs(s.buf - s.gpu) <= 3, `the count of vertex buffers is honest: the game says ${r1(s.gpu)} MB, the context holds ${r1(s.buf)} MB`);
    await T.ev('G.Lib.trim(performance.now() / 1000 + 600); 1');   // ten minutes later: models nobody uses may go when they are over their share
    check((await T.stat()).lib <= s.budget * .1 + .5, 'drawn models stay within a tenth of the budget');

    // ----- 5. a flight of 3 km down the street and back, stopping every 32 m to load everything -----
    const base = await T.stat(); let peak = 0;
    const step = dx => T.ev(`(()=>{ const p=G.Walk.p; p.fly=true; p.x+=${dx}; p.y=Math.max(p.y,90); p.vy=0; for(let i=0;i<3;i++) G.Walk.update(1/60); return 1 })()`);
    for (const dx of [160, -160]) for (let i = 0; i < 30; i++) { await step(dx); await T.until(`(()=>{ const w=G.Walk.w,p=G.Walk.p,t=performance.now(); for(;!w._idle&&performance.now()-t<4000;) w.update(p.x,p.y,p.z,200,w.fx,w.fz); return w._idle })()`, 'a stop of the flight'); const m = await T.ev('G.Mem.mb()'); if (m > peak) peak = m; if (i === 29 && dx > 0) show('5. 3 km away', await T.stat()); }
    await T.load(); s = await T.stat(); show('5. back home', s);
    check(peak <= LIMIT.walkPeak, `the most the game counted on the way: ${r1(peak)} MB ≤ ${LIMIT.walkPeak}`);
    check(s.mem <= base.mem * 1.1 + 4, `back home the count is where it was: ${r1(s.mem)} MB against ${r1(base.mem)}`);
    check(s.buf <= base.buf * 1.1 + 3 && s.nbuf <= base.nbuf * 1.15 + 10, `and so are the vertex buffers: ${r1(s.buf)} MB in ${s.nbuf} against ${r1(base.buf)} MB in ${base.nbuf}`);
    check(s.cols <= base.cols * 1.1 + 16, `columns of voxels: ${s.cols} against ${base.cols}`);
    check(s.fb <= base.fb + 8, `furniture batches: ${s.fb} against ${base.fb}`);
    check(s.slots <= 48, `lots of the street kept: ${s.slots} ≤ 48`);

    // ----- 6. out to the start screen and in again -----
    const first = await T.stat();
    for (let i = 0; i < 3; i++) {
      await T.ev('G.Walk.exit(); 1'); await T.until('G.Game.state === "start" && !!G.UIStart.demo', 'the start screen again'); await sleep(4000);
      await T.until('!G.UIStart.regenT && !!G.UIStart.demo.world', 'the preview again');
      if (!i) { const z = await T.stat(); show('6. start screen again', z); check(z.buf <= LIMIT.startBuf + 6, `the world is gone from the graphics card: ${r1(z.buf)} MB`); }
      await T.play(3);
    }
    s = await T.stat(); show('6. entered 3 more times', s);
    check(s.buf <= idle.buf * 1.15 + 4 && s.nbuf <= idle.nbuf * 1.2 + 12, `vertex buffers after entering again: ${r1(s.buf)} MB in ${s.nbuf} against ${r1(idle.buf)} MB in ${idle.nbuf}`);
    check(s.mem <= idle.mem * 1.15 + 5, `the count after entering again: ${r1(s.mem)} MB against ${r1(idle.mem)}`);
    check(!T.errs.length, 'no errors on the page' + (T.errs.length ? ': ' + T.errs.slice(0, 3).join(' | ') : ''));
    void first; await T.page.close();
  }
  { // ----- a phone -----
    const T = await open(true);
    let s = await T.stat(); show('2. phone, start screen', s);
    check(s.budget <= LIMIT.phoneFit, `the budget of a phone: ${r1(s.budget)} MB`);
    check(s.workers === 0, `no worker thread on a phone: ${s.workers}`);
    // far too high a quality, with the far cubes as fine as the screen of a real phone asks for (the test window is small)
    await T.play(9);
    await T.ev(`(()=>{ const w=G.Walk.w; Object.defineProperty(w,'lodC',{get:()=>240,set(){}}); G.Quality.memTest=true; return 1 })()`);
    await T.load(); s = await T.stat(); show('4. phone, q 9', s);
    const over = s.mem > s.budget;
    for (let i = 0; i < 40 && (await T.ev('G.Mem.over()')) > 1; i++) { await T.ev('G.Quality.tick(performance.now() + 4000 * ' + (i + 1) + ', .016); G.Quality.t = 0; 1'); await T.load(); }
    s = await T.stat(); show('4. phone, settled', s);
    check(s.mem <= s.budget, `the quality came down until the count fits: ${r1(s.mem)} MB ≤ ${r1(s.budget)} at quality ${r1(s.q)}` + (over ? '' : ' (it fitted from the start)'));
    check(s.q >= LIMIT.phoneQ, `and the phone still gets quality ${r1(s.q)} ≥ ${LIMIT.phoneQ}`);
    check(s.shadow <= 1024, `small shadow maps on a phone: ${s.shadow}`);
    check(!T.errs.length, 'no errors on the page' + (T.errs.length ? ': ' + T.errs.slice(0, 3).join(' | ') : ''));
    await T.page.close();
  }
} finally { await browser.close(); }
if (fail) { console.log(`\n${fail} check(s) failed`); process.exit(1); }
console.log('\nmemory: all checks passed');

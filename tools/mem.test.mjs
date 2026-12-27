// The memory footprint of the game: node tools/mem.test.mjs
// The built game in headless Chrome, on the screen of a phone. A phone kills a page that takes too much memory (the page
// "reloads by itself"), so the big things are counted and held to budgets:
// 1. the start screen: bytes of vertex buffers, drawn catalog models, worker threads;
// 2. a phone (its user agent, no deviceMemory): the small budget, one worker with a copy of the game (the few MB mesher worker is there too), small shadow maps;
// 3. standing in the world: the count of the game (Mem) against the budget, and against the real buffers of the context;
// 4. the quality gives way to memory: started far too high, it comes down until the count fits the budget of the phone;
// 5. a flight of a kilometre down the street and back: nothing grows (columns, furniture batches, buffers, lots, drawn models);
// 6. leaving the world and entering again, three times: the buffers come back to the same number.
// The counts come from the page itself: every bufferData / deleteBuffer of the WebGL context is recorded before the game
// starts, so a buffer the game forgot to count or to free shows up here.
// Limits are the measured values plus about a quarter; a change that needs more must raise them on purpose.
// 7. the ladder of the budget (Anton, build 516: four reports of an iPhone in six minutes, each visit ended without a goodbye and took a
//    third of the budget: 260 → 169 → 110 → 90 MB; from 110 on the quality stood at 0, the picture was 189×342, the worker was gone,
//    and the page died as before): the ladder has a bottom where the quality still has something to give. A phone whose store says
//    six deaths starts at the bottom, keeps its worker, and its quality settles inside the budget at 2 or more.
//    And the ladder has a way back up (build 525 on Anton's iPhone: the budget stayed at the bottom for good, since only a new build gave
//    a level back): ten minutes of play on screen without a death give a level back; a death that follows a level given back doubles the
//    wait, a level that held halves it again (Mem.turn, checked as a rule on plain objects and by a start with ten good minutes stored).
// @parts ONLY=computer,phone,ladder
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: 'town', biome: 'meadow', town: 2, pets: 1 };
const SEED = 20261129, MB = 1048576, ONLY = process.env.ONLY || '';   // ONLY=phone or ONLY=computer runs one half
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
const HOOK = (phone, mem) => {
  if (mem) try { localStorage.setItem('hsh.mem', JSON.stringify(mem)); } catch (e) {}   // what the last visits left: the level of the ladder
  const M = window.__M = { buf: 0, nbuf: 0, workers: 0 };
  const C = WebGL2RenderingContext.prototype, sz = new WeakMap(), bound = {};
  const bb = C.bindBuffer; C.bindBuffer = function (t, b) { bound[t] = b; return bb.call(this, t, b); };
  const bd = C.bufferData; C.bufferData = function (t, d) { const b = bound[t], n = typeof d === 'number' ? d : d ? d.byteLength : 0; if (b) { M.buf += n - (sz.get(b) || 0); if (!sz.has(b)) M.nbuf++; sz.set(b, n); } return bd.apply(this, arguments); };
  const db = C.deleteBuffer; C.deleteBuffer = function (b) { if (b && sz.has(b)) { M.buf -= sz.get(b); M.nbuf--; sz.delete(b); } return db.call(this, b); };
  const W = window.Worker; window.Worker = function (u, o) { M.workers++; return new W(u, o); };
  if (phone) Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => undefined });
};
async function open(phone, mem = null) {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage(), errs = [];   // a context of its own: no saved worlds from the other part of the test
  page.on('pageerror', e => errs.push(e.message));
  if (phone) await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.evaluateOnNewDocument(HOOK, phone, mem);
  await page.goto('file://' + path.join(ROOT, 'index.html'));
  const ev = js => page.evaluate(js);
  const until = async (js, what) => { let err = ''; for (let i = 0; i < 400; i++) { if (await ev(js).catch(e => { err = e.message; return false; })) return; if (err && i > 20) break; await sleep(500); } throw new Error('timed out: ' + what + (err ? ' (' + err.slice(0, 600) + ')' : '')); };
  await until('typeof G !== "undefined" && !!G.UIStart.demo', 'the start screen');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${SEED}); 1`);
  await sleep(6000); await until('!G.UIStart.regenT && !!G.UIStart.demo.world', 'the preview');
  // build everything in view without waiting for frames (a software renderer draws one in seconds); the loop yields
  // between steps, so the far tiles built by the worker thread can come back
  // (no pictures are drawn meanwhile: the software renderer would take all the cores)
  const LOAD = `(async()=>{ const w=G.Walk.w,p=G.Walk.p,t=performance.now(),R=G.Render,f=R.frame; w.fogR=G.Quality.view(); R.frame=()=>{};
    try { for(;performance.now()-t<20000;){ w.update(p.x,p.y,p.z,60,w.fx,w.fz); if(w._idle) break; await new Promise(r=>setTimeout(r,0)); } } finally { R.frame=f; } return w._idle })()`;
  const load = async () => { await until(LOAD, 'the world in view'); await sleep(800); await until(LOAD, 'the world in view'); };
  const stat = () => ev(`(()=>{ const w=G.Walk.w, M=window.__M, L=G.Lib, m=G.Mem; let cols=0, lods=0; if(w){ cols=w.cols.size; for(const k of w.lods) lods+=k.size; }
    if (w) m.world = w.mem(); return { mem: m.mb(), world: m.world/${MB}, gpu: m.gpu/${MB}, buf: M.buf/${MB}, nbuf: M.nbuf, workers: G.LodPool.ws ? G.LodPool.ws.length : 0, meshw: G.MeshW.w ? 1 : 0, budget: m.budget, models: L.live.length, lib: L.mem()/${MB}, cols, lods, fb: w?w.fb.size:0, groups: w?w.groups.size:0, slots: w?w.slots.size:0, insts: w?w.insts.filter(Boolean).length:0, q: G.Quality.cur(), shadow: G.Shadow.size }; })()`);
  // lodC: the far rings as wide as they get at this quality on this screen, fixed from the start (in the game they widen over the first seconds)
  const play = async (q, lodC = 64) => { await ev('G.Game.play(); 1'); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(3000); await ev(`(()=>{ G.Quality.lock = ${q}; Object.defineProperty(G.Walk.w, 'lodC', { get: () => ${lodC}, set() {} }); return 1 })()`); await sleep(1500); await load(); };
  return { page, ev, until, load, load1: () => until(LOAD, 'a stop of the flight'), stat, play, errs };
}
const r1 = v => +v.toFixed(1), show = (t, s) => console.log(t.padEnd(26), Object.entries(s).map(([k, v]) => k + ' ' + (typeof v === 'number' ? r1(v) : v)).join(' · '));
let fail = 0;
const check = (ok, msg) => { if (!ok) { fail++; console.log('  ✗ ' + msg); } else console.log('  ✓ ' + msg); };

try {
  if (!ONLY || ONLY === 'computer') { // ----- a computer (the test machine reports its memory): the start screen, the world, the flight, entering again -----
    const T = await open(false);
    let s = await T.stat(); show('1. start screen', s);
    check(s.buf <= LIMIT.startBuf, `vertex buffers on the start screen: ${r1(s.buf)} MB ≤ ${LIMIT.startBuf}`);
    check(s.models <= LIMIT.startModels, `catalog models drawn for the start screen: ${s.models} ≤ ${LIMIT.startModels} of ${await T.ev('G.Lib.total')}`);
    check(s.workers <= 2, `worker threads with a copy of the game on four cores (half the cores, LodPool.count): ${s.workers} ≤ 2 (and the mesher worker of the Rust core: ${s.meshw})`);
    check(await T.ev('G.Lib.loaded >= G.Lib.total'), 'the library is ready at once');

    await T.play(3); s = await T.stat(); show('3. in the world, q 3', s); const idle = s;
    check(s.mem <= LIMIT.idle, `the game counts ${r1(s.mem)} MB ≤ ${LIMIT.idle}`);
    check(Math.abs(s.buf - s.gpu) <= 3, `the count of vertex buffers is honest: the game says ${r1(s.gpu)} MB, the context holds ${r1(s.buf)} MB`);
    await T.ev('G.Lib.trim(performance.now() / 1000 + 600); 1');   // ten minutes later: models nobody uses may go when they are over their share
    check((await T.stat()).lib <= s.budget * .1 + .5, 'drawn models stay within a tenth of the budget');

    // ----- 5. a flight of 1 km down the street and back, stopping every 80 m to load everything; then the same again -----
    // The first trip changes the world for good: the houses along the street get their furniture (it is part of the saved
    // world from then on, and a few more houses get theirs on the second trip). So the second trip is the measure: after it
    // the count may differ only by that furniture.
    const step = dx => T.ev(`(()=>{ const p=G.Walk.p; p.fly=true; p.x+=${dx}; p.y=Math.max(p.y,90); p.vy=0; for(let i=0;i<3;i++) G.Walk.update(1/60); return 1 })()`);
    const settle = async () => { await T.load(); await T.ev('(()=>{ const w=G.Walk.w; for(let i=0;i<50&&w.fdirty.size;i++) w.drawFurn(G.Walk.cam,0); return 1 })()');
      let z = await T.stat(); for (let i = 0, same = 0; i < 30 && same < 3; i++) { await sleep(1000); const q = await T.stat(); same = q.cols === z.cols ? same + 1 : 0; z = q; } return z; };   // furniture batches are built as they are drawn; what the place left behind held is dropped over the next frames, and a runner draws a few a second
    let peak = 0; const trip = async tag => {
      for (const dx of [400, -400]) for (let i = 0; i < 12; i++) { await step(dx); await T.load1(); const m = await T.ev('G.Mem.world = G.Walk.w.mem(), G.Mem.mb()'); if (m > peak) peak = m; if (i === 11 && dx > 0) show(`5. ${tag}: 1 km away`, await T.stat()); }
      const z = await settle(); show(`5. ${tag}: back home`, z); return z;
    };
    const one = await trip('first trip'), two = await trip('second trip'); s = two;
    check(peak <= LIMIT.walkPeak, `the most the game counted on the way: ${r1(peak)} MB ≤ ${LIMIT.walkPeak}`);
    check(two.mem <= one.mem * 1.1 + 4, `after the second trip the count is where it was after the first: ${r1(two.mem)} MB against ${r1(one.mem)}`);
    check(two.buf <= one.buf * 1.1 + 4 && two.nbuf <= one.nbuf * 1.1 + 16, `and so are the vertex buffers: ${r1(two.buf)} MB in ${two.nbuf} against ${r1(one.buf)} MB in ${one.nbuf}`);
    check(two.cols <= one.cols * 1.05 + 16, `columns of voxels: ${two.cols} against ${one.cols}`);
    check(await T.ev('(()=>{ const w=G.Walk.w, px=w.px, pz=w.pz; let n=0; for(const b of w.fb.values()) if(Math.hypot(Math.max(b.x0-px,0,px-b.x1),Math.max(b.z0-pz,0,pz-b.z1))>1100) n++; return n })()') === 0, 'no furniture batch is kept further than it is drawn from');
    check(s.slots <= 48, `lots of the street kept: ${s.slots} ≤ 48`);

    // ----- 6. out to the start screen and in again -----
    // the measure is the world as it was left (after the trips more houses have their furniture, and the preview shows it too)
    const first = await T.stat();
    for (let i = 0; i < 3; i++) {
      await T.ev('G.Walk.exit(); 1'); await T.until('G.Game.state === "start" && !!G.UIStart.demo', 'the start screen again'); await sleep(5000);
      if (!i) { const z = await T.stat(); show('6. start screen again', z); check(z.buf <= first.buf + 4 && z.cols === 0, `the world is gone from the graphics card (the start screen shows the saved world from afar): ${r1(z.buf)} MB against ${r1(first.buf)} in the world`); }
      await T.play(3);
    }
    s = await T.stat(); show('6. entered 3 more times', s);
    // against the world as it was left: the saved world keeps the furniture of the houses passed on the trips, and how much
    // of it is loaded at a given moment varies from run to run (the first measure in the world may come before it all is)
    check(s.buf <= first.buf * 1.15 + 4 && s.nbuf <= first.nbuf * 1.2 + 12, `vertex buffers after entering again: ${r1(s.buf)} MB in ${s.nbuf} against ${r1(first.buf)} MB in ${first.nbuf}`);
    check(s.mem <= first.mem * 1.15 + 5, `the count after entering again: ${r1(s.mem)} MB against ${r1(first.mem)}`);
    check(!T.errs.length, 'no errors on the page' + (T.errs.length ? ': ' + T.errs.slice(0, 3).join(' | ') : ''));
    await T.page.close();
  }
  if (!ONLY || ONLY === 'phone') { // ----- a phone -----
    const T = await open(true);
    let s = await T.stat(); show('2. phone, start screen', s);
    check(s.budget <= LIMIT.phoneFit, `the budget of a phone: ${r1(s.budget)} MB`);
    check(s.workers === 1, `one worker thread with a copy of the game on a phone (counted at what it holds, LodPool.count; tools/wcount.test.mjs): ${s.workers} (the small mesher worker of the Rust core is there: ${s.meshw})`);
    // far too high a quality, with the far cubes as fine as the screen of a real phone asks for (the test window is small)
    await T.play(9, 240); await T.ev('G.Quality.memTest = true; 1');
    await T.load(); s = await T.stat(); show('4. phone, q 9', s);
    const over = s.mem > s.budget;
    for (let i = 0; i < 40 && (await T.ev('G.Mem.world = G.Walk.w.mem(), G.Mem.over()')) > 1; i++) { await T.ev('G.Quality.t = 0; G.Quality.mT = 0; G.Quality.tick(performance.now(), .016); 1'); await T.load(); }
    s = await T.stat(); show('4. phone, settled', s);
    check(s.mem <= s.budget, `the quality came down until the count fits: ${r1(s.mem)} MB ≤ ${r1(s.budget)} at quality ${r1(s.q)}` + (over ? '' : ' (it fitted from the start)'));
    check(s.q >= LIMIT.phoneQ, `and the phone still gets quality ${r1(s.q)} ≥ ${LIMIT.phoneQ}`);
    check(s.shadow <= 1024, `small shadow maps on a phone: ${s.shadow}`);
    check(!T.errs.length, 'no errors on the page' + (T.errs.length ? ': ' + T.errs.slice(0, 3).join(' | ') : ''));
    await T.page.close();
  }
  if (!ONLY || ONLY === 'ladder') { // ----- 7. a phone at the bottom of the ladder -----
    const n = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).n;
    // (one page at a time: a second page beside a running game does not load in time on a software renderer)
    { const B = await open(true, { lvl: 2, n, t: 600 }), b = await B.ev('({ lvl: G.Mem.lvl, budget: G.Mem.budget, t: G.Mem.st.t })'); await sleep(7500);
      const b1 = await B.ev('({ t: G.Mem.st.t, owes: G.Mem.owes(G.Mem.st) })'); await B.page.close();
      check(b.lvl === 1 && Math.round(b.budget) === 169 && b.t < 120, `a phone at the bottom that played ten minutes without a death starts a level higher: level ${b.lvl}, ${Math.round(b.budget)} MB`);
      check(b1.owes && b1.t - b.t >= 3 && b1.t - b.t <= 9, `and its count began again, the page on screen counts its good time: ${b1.t - b.t} s in 7.5 s`); }
    const T = await open(true, { lvl: 6, n });
    const L = await T.ev(`(() => { const M = G.Mem, at = b => [0, 1, 2, 3, 4, 5, 6].map(k => Math.round(M.at(b, k))); return { floor: Math.min(...at(260)), phone: at(260), pad: at(420), pc: at(2048), low: at(140), top: M.top, rungs: [M.rungs(260), M.rungs(420), M.rungs(2048), M.rungs(140)], lvl: M.lvl, wk: [0, 1, 2, 3, 4, 5, 6].map(k => G.LodPool.count(4, M.at(260, k))) }; })()`);
    console.log('7. the ladder'.padEnd(26), JSON.stringify(L));
    check(L.floor >= 165 && L.phone[0] === 260 && L.phone[1] === 169, `a phone's budget by deaths never goes under the bottom: ${L.phone.join(', ')} MB`);
    check(L.pad.every((v, i) => !i || v <= L.pad[i - 1]) && L.pc.every((v, i) => !i || v <= L.pc[i - 1]) && Math.min(...L.pad, ...L.pc) >= L.floor, `nor a tablet's or a computer's: ${L.pad.join(', ')} · ${L.pc.join(', ')}`);
    check(L.low.every(v => v === 140) && L.rungs[3] === 0, `a device whose budget is under the bottom from the start keeps it: ${L.low[0]} MB, ${L.rungs[3]} rungs`);
    check(L.lvl === L.top && L.top === L.rungs[0] && L.top <= 2, `a level stored deeper is brought up to the deepest rung: ${L.lvl} of ${L.top}`);
    check(L.wk.every(k => k >= 1), `the worker stays at every level (the land is not made on the page): ${L.wk.join(', ')}`);
    // the way back up, as a rule: starts in a row over one stored state (died / seconds of play since the last start)
    const U = await T.ev(`(() => { const M = G.Mem, st = { lvl: 2, n: 7 }, go = (died, secs) => { st.t = (st.t || 0) + secs; M.turn(st, 2, died, 7); return [st.lvl, st.k, M.wait(st)]; };
      const a = [go(0, 0), go(0, 590), go(0, 10), go(0, 600)];                       /* 600 s without a death: a level back, twice */
      const b = [go(1, 100), go(0, 600), go(0, 600), go(0, 1200), go(1, 5), go(0, 600)];   /* a death after a level given back doubles the wait; a level that held halves it; a death after that doubles nothing */
      const c = { lvl: 2, n: 7, t: 50 }; M.turn(c, 2, 0, 8); const d = { lvl: 0, n: 7, t: 9999 }; M.turn(d, 2, 0, 7); const e = { lvl: 0, n: 7 }; for (let i = 0; i < 20; i++) { e.t = 1e6; M.turn(e, 2, 0, 7); M.turn(e, 2, 1, 7); }
      return { a, b, c: [c.lvl, c.t], d: [d.lvl, M.owes(d)], e: [e.lvl, e.k, M.wait(e)] }; })()`);
    console.log('7. the way back up'.padEnd(26), JSON.stringify(U));
    check(String(U.a.map(v => v[0])) === '2,2,1,0', `ten minutes of play without a death give a level back, and ten more the next one: levels ${U.a.map(v => v[0]).join(', ')}`);
    check(String(U.b.map(v => v[0])) === '1,1,0,0,1,0' && String(U.b.map(v => v[2])) === '1200,1200,1200,600,600,600', `a death right after a level given back doubles the wait, a level that held halves it: levels ${U.b.map(v => v[0]).join(', ')}, waits ${U.b.map(v => v[2]).join(', ')} s`);
    check(U.c[0] === 1 && U.c[1] === 0 && U.d[0] === 0 && !U.d[1], 'a new build gives a level back and starts the count again; at the top there is nothing to count');
    check(U.e[0] === 1 && U.e[2] <= 600 * 64, `a device that dies every time it is given its level back is asked rarely, and the wait has an end: ${U.e[2] / 3600} h of play`);
    let s = await T.stat(); show('7. phone, six deaths', s);
    check(s.budget >= L.floor && s.workers === 1, `the phone starts at the bottom with its worker: ${r1(s.budget)} MB, ${s.workers} worker`);
    // (from the highest quality a small device starts at: the far cubes of quality 9 never come to rest in the caches of this budget)
    await T.play(4, 120); await T.ev('G.Quality.memTest = true; 1'); await T.load();
    for (let i = 0; i < 40 && (await T.ev('G.Mem.world = G.Walk.w.mem(), G.Mem.over()')) > 1; i++) { await T.ev('G.Quality.t = 0; G.Quality.mT = 0; G.Quality.tick(performance.now(), .016); 1'); await T.load(); }
    s = await T.stat(); show('7. phone, settled', s);
    check(s.mem <= s.budget, `the quality came down until the count fits the bottom: ${r1(s.mem)} MB ≤ ${r1(s.budget)}`);
    check(s.q >= LIMIT.phoneQ, `and there is a picture left: quality ${r1(s.q)} ≥ ${LIMIT.phoneQ}`);
    check(!T.errs.length, 'no errors on the page' + (T.errs.length ? ': ' + T.errs.slice(0, 3).join(' | ') : ''));
    await T.page.close();
  }
} finally { await browser.close(); }
if (fail) { console.log(`\n${fail} check(s) failed`); process.exit(1); }
console.log('\nmemory: all checks passed');

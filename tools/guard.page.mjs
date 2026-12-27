// The browser part of tools/guard.test.mjs (PART=page): faults injected into a live world in headless Chrome. See the list there (5 to 9).
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.SHOTS; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function page(pass) {
  const PAGE = fs.readFileSync(path.join(ROOT, 'index.html'));
  const server = http.createServer((q, r) => {
    const u = q.url.split('?')[0];
    if (u !== '/' && u !== '/index.html') { r.writeHead(404); return r.end('no'); }
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(PAGE);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const URL0 = `http://127.0.0.1:${server.address().port}/`;
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
    args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=900,700'],
  });
  await browser.defaultBrowserContext().overridePermissions(URL0, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
  const until = async (p, js, what, ms = 90000) => { if (process.env.GITHUB_ACTIONS) ms *= 3; /* (a runner with four jobs at once draws a frame in seconds) */ for (const t0 = Date.now(); Date.now() - t0 < ms;) { if (await p.evaluate(js).catch(() => false)) return; await sleep(250); } assert.fail('timeout: ' + what); };
  const open = async (pre) => { const p = await browser.newPage(); await p.setViewport({ width: 900, height: 640, deviceScaleFactor: 1 }); p.on('pageerror', () => {}); if (pre) await p.evaluateOnNewDocument(pre); await p.goto(URL0); await until(p, 'window.G && G.Guard && document.querySelector("#ver")', 'the game started'); return p; };
  const shot = async (p, name) => { if (SHOTS) { await sleep(600); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); } };
  const card = p => p.evaluate(() => { const n = document.querySelector('#news'); return n && !n.classList.contains('hidden') ? { mode: G.News.mode, head: n.querySelector('.nh').textContent, text: n.textContent } : null; });
  const frames = p => p.evaluate(() => window.__fr || 0);
  try {
    let pg = await open();
    await pg.evaluate(() => { G.Guard.ui = true; window.__fr = 0; (function f() { window.__fr++; requestAnimationFrame(f); })(); });
    await until(pg, 'G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library', 180000);
    await pg.evaluate(() => G.Game.play());
    await until(pg, `G.Game.state === 'walk' && G.Walk.w && G.Town.ready && G.Town.ready()`, 'the world', 180000);
    await sleep(3000);
    // (swiftshader draws a frame or two a second: the thresholds are scaled to that, the rules stay the same)
    await pg.evaluate(() => Object.assign(G.GUARD, { burst: 3, win: 20000, rel: 0, freeze: 700 }));

    // ----- 4b. watching costs nothing: no timer of Guard reads the GPU's state. gl.getError() waits for the GPU to finish every queued
    // command (a sync point); polled every 2 s (build 434) it held the main thread 2 to 9 s each time on a software GPU, so two players
    // never got a direct link, and the world clock and the horn of tools/lockfix.test.mjs and tools/pax.test.mjs ran late
    const ge = await pg.evaluate(async () => {
      const P = WebGL2RenderingContext.prototype, f = P.getError; let n = 0; P.getError = function () { if (/glCheck/.test(new Error().stack)) n++; return f.call(this); };
      await new Promise(r => setTimeout(r, 6500)); P.getError = f; return n;
    });
    assert.equal(ge, 0, 'Guard read gl.getError() ' + ge + ' times in 6.5 s of play with no report asked for');
    assert.ok(/--- log ---/.test(await pg.evaluate(() => G.Guard.report())), 'the report still reads the GL error flag when it is made');
    pass('watching is free: no GPU sync point on a timer, the GL error flag is read when a report is made');

    // ----- 5. every system guarded; one that throws every frame -----
    const A = await pg.evaluate(() => G.Guard.armed);
    for (const k of ['Lamps.tick', 'Town.update', 'Walk.update', 'Net.tick', 'Fauna.update', 'Quality.tick', 'Beam.frame']) assert.ok(A.includes(k), k + ' is guarded: ' + A.length + ' armed');
    assert.ok(A.length >= 50, A.length + ' entry points guarded');
    // the fault goes into the real Lamps.tick (called from Town.update inside Walk.update), as in Anton's v392 log
    await pg.evaluate(() => {
      const L = G.Lamps, f = L.tick.guarded; window.__fault = 0;
      L.tick = function () { if (window.__fault === 1) throw new TypeError("null is not an object (evaluating 'e.vu[0]') injected"); if (window.__fault === 2) { window.__fault = 0; const t = performance.now(); while (performance.now() - t < 1200); } return f.apply(this, arguments); };
      G.Guard.wrap(L, 'tick', 'Lamps.tick');
    });
    const f0 = await frames(pg); await pg.evaluate(() => { window.__fault = 1; });
    await until(pg, `(G.Guard.sys.get('Lamps.tick') || {}).off > 0`, 'Lamps.tick rests after failing on every frame', 60000);
    const f1 = await frames(pg); assert.ok(f1 - f0 >= 3, `the frames go on while a system throws (${f1 - f0} frames)`);
    let c = await card(pg);
    assert.ok(c && c.mode === 'err' && /Lamps\.tick/.test(c.text) && /injected/.test(c.text), 'the error card opened by itself: ' + JSON.stringify(c).slice(0, 300));
    assert.ok(await pg.evaluate(() => /^⚠️ \d+/.test(document.querySelector('#gerr').textContent)), 'the ⚠️ button counts the errors');
    assert.ok(await pg.evaluate(() => G.Log.lines.some(l => l[1] === 'warn' && /\[Lamps\.tick\] rests/.test(l[2]))), 'the rest is in the log');
    await shot(pg, 'error-card');
    await pg.evaluate(() => { window.__fault = 0; });
    await until(pg, `(() => { const r = G.Guard.sys.get('Lamps.tick'); return r.off === 0 && !r.probe && r.n > (window.__n0 || (window.__n0 = r.n)) + 5; })()`, 'Lamps.tick works again after its rest', 60000);
    pass('every system is guarded; a system failing every frame leaves the frames going, opens the card, rests and comes back');

    // ----- 6. the report on the clipboard -----
    await pg.evaluate(() => G.News.err());
    await pg.click('#news [data-act="lcopy"]'); await sleep(500);
    const rep = await pg.evaluate(() => navigator.clipboard.readText());
    for (const want of [/^=== Homy error report · v\d+ /, /\nworld: seed -?\d+ · code \S+/, /\nwhere: walk @-?\d+,-?\d+,-?\d+/, /\ndevice: Mozilla/, /\[Lamps\.tick\] ×\d+/, /evaluating 'e\.vu\[0\]'\) injected/, /\n {2}(at |\S*@)/, /Lamps\.tick: \d+ errors in \d+ calls · rested \d+×/, /--- log ---/])
      assert.match(rep, want, 'the copied report: ' + rep.slice(0, 900));
    pass('Copy report: build, world code, place, device, the error with its count and stack, the systems, the log');
    // Share hands over the report and the picture of the moment
    await pg.evaluate(() => { navigator.share = d => { window.__sh = d; return Promise.resolve(); }; navigator.canShare = () => true; G.News.render(); });
    await pg.click('#news [data-act="lshare"]'); await sleep(300);
    const sh = await pg.evaluate(async () => { const F = (window.__sh && window.__sh.files) || []; return F.map(f => [f.name, f.type, f.size]); });
    assert.ok(sh.length === 2 && /\.txt$/.test(sh[0][0]) && sh[1][1] === 'image/jpeg' && sh[1][2] > 2000, 'Share: the report and the picture: ' + JSON.stringify(sh));
    await pg.click('#news [data-act="later"]');
    pass('Share: the report as .txt and the picture of the moment as .jpg');

    // ----- 7. a page script, a promise, a worker -----
    await pg.evaluate(() => { const s = document.createElement('script'); s.textContent = "setTimeout(function pageBoom() { throw new Error('page-boom'); }); Promise.reject(new Error('rej-boom'));"; document.body.appendChild(s); });
    await sleep(600);
    const ks = await pg.evaluate(() => [...G.Guard.errs.values()].map(E => E.sys + ': ' + E.msg));
    assert.ok(ks.some(s => s.startsWith('page: ') && s.includes('page-boom')), 'an error of a page script: ' + ks.join(' | '));
    assert.ok(ks.some(s => s.startsWith('promise: ') && s.includes('rej-boom')), 'a rejected promise');
    const wk = await pg.evaluate(() => { const w = G.LodPool.ws && G.LodPool.ws[0]; if (!w) return 'none'; w.onerror({ message: 'worker-boom', lineno: 7, preventDefault() {} }); return [...G.Guard.errs.values()].some(E => E.sys === 'worker:far tiles' && /worker-boom/.test(E.msg)) ? 'ok' : 'missed'; });
    assert.notEqual(wk, 'missed', 'a failed worker reaches the report');
    pass('a page script error, a rejected promise' + (wk === 'ok' ? ' and a failed worker' : '') + ' reach the report');

    // ----- 8. freezes -----
    await pg.evaluate(() => { window.__fault = 2; });
    await until(pg, `G.Guard.frz.some(f => /Lamps\\.tick \\d+ ms/.test(f.what) && f.ms > 1100)`, 'a 1.2 s system names itself in the freezes', 60000);
    const fz = await pg.evaluate(() => G.Guard.frz.map(f => f.what));
    assert.ok(fz.some(w => /Walk\.update › .*Lamps\.tick \d+ ms/.test(w)), 'the freeze names the path to the slow system: ' + fz.join(' | '));
    await pg.evaluate(() => { window.__fault = 0; });
    const hangT = await pg.evaluate(() => Date.now());
    await pg.evaluate(() => { const s = document.createElement('script'); s.textContent = "setTimeout(function hang() { const t = Date.now(); while (Date.now() - t < 6500); }, 50);"; document.body.appendChild(s); });
    await sleep(7000);
    await until(pg, `G.Guard.frz.some(f => /watchdog/.test(f.what) && f.ms > 4000)`, 'the watchdog saw the main thread stand', 20000);
    await until(pg, `new Promise(res => { const q = indexedDB.open('hsh-guard', 1); q.onsuccess = () => { const g = q.result.transaction('k').objectStore('k').get('stall'); g.onsuccess = () => res(!g.result || g.result.since > ${hangT} + 6000); }; q.onerror = () => res(false); })`, 'the page came back: the watchdog took its note of the hang back (from its own thread; a slow headless frame may leave a newer one)', 20000);
    const rep2 = await pg.evaluate(() => G.Guard.report());
    assert.match(rep2, /--- freezes: \d+ ---[\s\S]*Lamps\.tick[\s\S]*watchdog/, 'the report lists both freezes');
    pass('a slow system and a hung main thread are both caught and named');

    // ----- 8b. time away is no freeze -----
    // Anton, build 523: the game was left for 12.3 s (another app) and the report counted them as a freeze of 12753 ms between frames,
    // written a moment before the page was shown: on a phone the first frame back runs before the browser says so, so the quiet time after
    // a change of visibility had not begun. The same order here: hidden, 9 s without a frame, a frame, then "visible".
    const aw = await pg.evaluate(() => { const Gd = G.Guard, cnt = () => Gd.frz.reduce((a, f) => a + (f.n || 1), 0), hid = v => Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }), vis = () => document.dispatchEvent(new Event('visibilitychange'));
      // (a list of its own: the full one drops an old freeze for every new one; and the beat of a quick machine: a runner that had just stood still for seconds takes 9 s for a frame)
      const list = Gd.frz, avg = Gd.fAvg; Gd.frz = []; Gd.fAvg = 16;
      let n = cnt(), t = performance.now(); Gd.visT = t - 60000; Gd.fT = t - 9000; Gd.fMs = 16; Gd.begin(); const ctl = cnt() - n;   // on screen all the while: a freeze
      hid(true); vis(); n = cnt(); t = performance.now(); Gd.visT = t - 9000; Gd.fT = t - 9000; Gd.fMs = 16; hid(false); Gd.begin(); const away = cnt() - n;
      vis(); delete document.hidden; Gd.frz = list; Gd.fAvg = avg; return { ctl, away, hid: Gd.hid }; });
    assert.equal(aw.ctl, 1, 'a gap of 9 s between frames with the page on screen is a freeze'); assert.equal(aw.away, 0, 'the same gap spent away from the screen is none: ' + JSON.stringify(aw));
    pass('time away from the screen is no freeze, whichever comes first on the way back: the frame or the word of the browser');

    // ----- 9. a hang that never ended -----
    await pg.evaluate(() => new Promise(res => { const q = indexedDB.open('hsh-guard', 1); q.onsuccess = () => { const t = q.result.transaction('k', 'readwrite'); t.objectStore('k').put({ at: Date.now(), since: Date.now() - 5000, c: 'walk @1,2,3 net host 1' }, 'stall'); t.oncomplete = res; }; }));
    await sleep(2500);
    const cdp = await pg.createCDPSession(); cdp.send('Page.crash').catch(() => {}); await sleep(1500); await pg.close().catch(() => {});
    await sleep(9000);   // (the "alive" mark of the crashed tab is stale)
    // a slow start (a phone building the world): the main thread stands 5.5 s before the first frame. The new visit's own watchdog must
    // not take that for a hang and write over (or take back) the note of the last visit before the start has read it
    pg = await open(() => addEventListener('DOMContentLoaded', () => { const t = Date.now(); while (Date.now() - t < 5500); }));
    const st9 = () => pg.evaluate(() => JSON.stringify({ fresh: G.Log.fresh, why: G.Log.crash && G.Log.crash.why, gone: G.Mem.gone, prev: G.Guard.prev, mode: G.News.mode, hidden: document.querySelector('#news').classList.contains('hidden') })).catch(e => e.message);
    await until(pg, `G.News.mode === 'log' && !document.querySelector('#news').classList.contains('hidden') && G.Log.crash && G.Log.crash.why === 'freeze'`, 'the crash card says the last visit froze', 30000).catch(async e => { e.message += ' · ' + await st9(); throw e; });
    c = await card(pg);
    assert.ok(/froze/.test(c.text) && /walk @1,2,3/.test(c.text), 'the card says where it froze: ' + c.text.slice(0, 400));
    await shot(pg, 'froze-card');
    pass('a hang that never ended: the next start says the last visit froze, and where');
  } finally { await browser.close(); server.close(); }
}

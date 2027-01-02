// A game resumed in a town starts with frames, not with a freeze: node tools/townstart.test.mjs   (headless Chrome)
// A report from a phone (build 566): the first frames of a visit froze for 881 ms in Folk.update and 515 ms in Town.update. The game
// had been left in a town: the first frame that asked made the page's plan of the town (Settle.plan), and the frame of the people made
// their census, the net of their ways and the days of everybody who drives, all at once. Now the plan is made, a few ms a frame
// (Settle.step), while the body waits for its ground (Walk.arriving), and the people come in steps of a few ms a frame (Folk.warm;
// tools/warm.test.mjs checks the steps without a browser). Here: a new game, the player flies to the middle of the nearest city
// (else the nearest planned town) and lands, the game is saved,
// the page loaded again and the game resumed:
//  1. the plan of the town is made in steps while the body waits, not in a frame of the game;
//  2. no call of Town.update (the people are a part of it) costs more than LONG ms of the reference machine (tools/cost.mjs: by the
//     gauge taken in the page right after the call, under the same load; the least of two visits, so a pause is not counted).
//     Before: 198 to 240 in the first frame of a city of 193 people with 7 drivers;
//  3. the people are whole within WHOLE seconds, and by day some of them have bodies.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
import { COST_REF, PAGE_GAUGE } from './cost.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261129), LONG = +(process.env.LONG || 120), WHOLE = +(process.env.WHOLE || 20);   // LONG: a call this slow is one the game itself remembers (GUARD.slow)
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
try {
  const page = await browser.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 400, height: 300, deviceScaleFactor: 1 });
  // every Town.update of a visit: how long it took and what was first made inside it; every plan of a settlement: made while the body waited?
  await page.evaluateOnNewDocument(PAGE_GAUGE);   // (the gauge of tools/cost.mjs in the page: gaugeMs)
  await page.evaluateOnNewDocument(() => { window.TS = { n: 0, calls: [], plans: [], whole: 0, bodies: 0, t0: 0, walk: 0, inT: 0 }; const iv = setInterval(() => {
    if (!window.G || !G.Town || !G.Settle || !G.Folk || !G.Walk || G.Town.__w) return; clearInterval(iv); G.Town.__w = 1; let inT = 0, made = '';
    const wu = G.Walk.update; G.Walk.update = function () { const t = performance.now(), a = G.Walk.arr, n = a ? a.n : -1; try { return wu.apply(this, arguments); } finally { const d = performance.now() - t; if (d > TS.walk) { TS.walk = d; TS.wn = n; } } };
    // (a plan is made in steps, Settle.step: the steps of each are summed, and where the step that made it whole ran is kept)
    const PS = new Map(), st = G.Settle.step; G.Settle.step = function (L, s) { if (s.plan) return st.apply(this, arguments); if (inT) TS.inT++; const t = performance.now(), r = st.apply(this, arguments), d = performance.now() - t, e = PS.get(s) || [0, 0, 0]; PS.set(s, e); e[0] += d; e[1]++; if (d > e[2]) e[2] = d;
      if (s.plan && !s.pj) { TS.plans.push([s.name, Math.round(e[0]), inT ? 'Town.update' : G.Walk.arr ? 'wait' : 'other', e[1], Math.round(e[2])]); if (inT) made += ' plan'; } return r; };
    for (const [M, f, nm] of [[G.Folk, 'popG', ' census'], [G.Folk, 'navG', ' ways'], [G.Folk, 'poolG', ' stalls'], [G.Folk, 'pop', ''], [G.Folk, 'pool', '']]) { const f0 = M[f]; if (f0 && nm) M[f] = function () { if (inT) made += nm; return f0.apply(this, arguments); }; }
    if (!G.Folk.popG) { const p0 = G.Folk.pop, q0 = G.Folk.pool; G.Folk.pop = function (P) { if (inT && !P.folk) made += ' census'; return p0.apply(this, arguments); }; G.Folk.pool = function () { if (inT) made += ' stalls'; return q0.apply(this, arguments); }; }
    const u = G.Town.update; G.Town.update = function () { const t = performance.now(); inT = 1; made = ''; if (!TS.t0) TS.t0 = t;
      try { return u.apply(this, arguments); } finally { inT = 0; const d = performance.now() - t, F = G.Folk, P = F.P; TS.calls.push([d, made, TS.n++, d > 6 ? d / gaugeMs(12) : 0]);   // (a call that took a while: the gauge right after it, under the same load)
        if (!TS.whole && P && P.folk && (!P.own || !P.own.length || P.pm && P.pm.get(F.D))) { TS.whole = Math.round(t - TS.t0) + 1; TS.nw = TS.n; } if (F.list.length > TS.bodies) { if (!TS.bodies) TS.nb = TS.n; TS.bodies = F.list.length; } } }; }, 2); });
  await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')), { timeout: 120000 });
  const ev = js => page.evaluate(js);
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, P, { site: ['town'] }); G.UIStart.setSeed(seed); G.Game.play(); }, TOWN, SEED);
  await until('!!G.Walk.w && !!G.Walk.hud && G.Town.ready()', 'the world'); await sleep(4000);
  // noon, and to the middle of the nearest city (else the nearest planned town) (a street or a square near its middle: not onto a roof)
  const town = await ev(`(() => { const W = G.Walk, w = W.w, p = W.p, L = G.Life, S = []; G.Settle.over(w.T, p.x - 9000, p.z - 9000, p.x + 9000, p.z + 9000, S);
    const s = S.filter(s => s.kind > 0).sort((a, b) => b.kind - a.kind || Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!s) return null;   // (the nearest city, else the nearest town)
    const hd = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < 12 && d < 1e5) d++; W.dayT = d; L.T += 12 - hd; L.h = 12; W.night = false;
    p.x = s.x + .5; p.z = s.z + 20.5; p.fly = true; p.y = Math.max(w.T.at(p.x, p.z), w.T.wl) + 40; p.vy = 0; window.S0 = s; return { name: s.name, kind: s.kind, R: s.R, far: Math.round(Math.hypot(s.x, s.z)) }; })()`);
  assert.ok(town, 'a planned town within 9000 cells of the home'); console.log('the town', JSON.stringify(town));
  await sleep(8000); await ev('(() => { const W = G.Walk; W.p.fly = false; W.p.ground = false; W.syncButtons(); return 1; })()'); await until('G.Walk.p.ground && !G.Walk.p.fly', 'the player on the ground', 240); await sleep(4000);
  const was = await ev('(() => { const p = G.Walk.p; G.Save.now(); return { x: p.x, y: p.y, z: p.z }; })()'); await sleep(2500);
  const visits = [];
  for (let v = 0; v < 2; v++) {
    await page.reload({ timeout: 120000 }); await until('!!(window.G && G.UIStart && G.Lib.done && G.Lib.loaded >= G.Lib.total)', 'the page again'); await sleep(2000);
    await ev(`(() => { if (G.Walk.w) return 1; const b = [...document.querySelectorAll('button')].find(b => /resume|continue/i.test(b.textContent)); if (b) b.click(); return 1; })()`);
    await until('!!G.Walk.w && !!G.Walk.hud && TS.n > 0', 'the world again'); await until('!G.Walk.arr', 'the body has its ground', 60);
    // (the people come a few ms a frame, Folk.warm: on a renderer that draws a frame in seconds, the software GL of a cloud machine,
    // they are whole after as many frames as on a phone and many times the seconds. So the wait and the rule count frames there)
    await until(`TS.whole > 0 || TS.n >= ${WHOLE * 10}`, 'the people of the town', 720).catch(() => 0); await sleep(6000);
    await until('TS.bodies > 0 || TS.n >= TS.nw + 40', 'the frames of the people', 600).catch(() => 0);   // (the people are looked through in frames, not in seconds: a renderer of 3 frames a second has had 20 of them by now,
    // and a runner of GitHub that draws one in 5 seconds had 13 of the 40 in the minute this wait had)
    const r = await ev('(() => { const p = G.Walk.p, F = G.Folk; return { x: p.x, z: p.z, h: G.Life.h, TS, folk: F.P && F.P.folk ? F.P.folk.length : 0, own: F.P && F.P.own ? F.P.own.length : 0, town: F.s && F.s.name, frz: G.Log.lines.filter(l => l[1] === "freeze").map(l => l[2]) }; })()');
    const top = r.TS.calls.slice().sort((a, b) => b[3] - a[3]).slice(0, 4).map(c => [Math.round(c[3] * COST_REF), c[2], c[1].trim()]);
    visits.push({ r, top, long: top[0][0] });
    console.log(`visit ${v + 1}: ${r.TS.n} frames of the town, the longest ${top.map(t => `${t[0]} ms (frame ${t[1]}${t[2] ? ': ' + t[2] : ''})`).join(', ')}; plans ${JSON.stringify(r.TS.plans)}; ${r.folk} people, ${r.own} drivers whole after ${r.TS.whole} ms, ${r.TS.bodies} bodies, the first in frame ${r.TS.nb} (whole in ${r.TS.nw}); the longest Walk.update ${Math.round(r.TS.walk)} ms on the clock (${r.TS.wn < 0 ? 'in the game' : 'step ' + r.TS.wn + ' of the wait'}); freezes ${JSON.stringify(r.frz)}`);
    assert.ok(Math.hypot(r.x - was.x, r.z - was.z) < 3, 'resumed where the game was saved');
    if (visits.length > 1 || top[0][0] <= LONG) break;
  }
  const best = visits.sort((a, b) => a.long - b.long)[0], r = best.r, mine = r.TS.plans.filter(p => p[0] === town.name);
  assert.equal(r.town, town.name, 'the people of the frame are the town the player stands in');
  // (the plan comes from a worker where there are workers, Land.townAsk: then no step of it runs on the page at all; without them
  // it is made in steps while the body waits. Never a step inside a frame of the game)
  assert.ok(!mine.length || mine.length === 1 && mine[0][2] === 'wait' && mine[0][3] > 1, `the plan of ${town.name} is made by a worker or in steps while the body waits for its ground (${JSON.stringify(r.TS.plans)})`);
  assert.ok(r.TS.inT === 0, `no step of a plan runs inside Town.update (${r.TS.inT})`);
  pass(mine.length ? `the plan of ${town.name} (${mine[0][1]} ms in ${mine[0][3]} steps, the longest ${mine[0][4]} ms on the clock) is made while the body waits` : `the plan of ${town.name} came from a worker: no step of it on the page`);
  // (a pause of a shared machine falls on any frame; work that is really in a frame is there in both visits: at the same frame, or making
  // the same thing. A runner of GitHub paused one frame of 44 in each of four visits, never the same one)
  const over = visits.map(v => v.top.filter(t => t[0] > LONG)), twice = over.length > 1 ? over[0].filter(a => over[1].some(b => a[1] === b[1] || a[2] && a[2] === b[2])) : over[0];
  assert.ok(best.long <= LONG || !twice.length && over.every(o => o.length < 2), `no call of Town.update costs more than ${LONG} ms: the longest took ${best.top.map(t => `${t[0]} ms (frame ${t[1]}${t[2] ? ': ' + t[2] : ''})`).join(', ')}`);
  pass(`the longest Town.update of the visit costs ${best.long} ms of the reference machine (at most ${LONG}${best.long > LONG ? '; a pause: not the same call in both visits' : ''})`);
  assert.ok(r.TS.whole > 0 && (r.TS.whole < WHOLE * 1000 || r.TS.nw <= WHOLE * 10) && r.folk > 0, `the people of the town are whole within ${WHOLE} s, or within ${WHOLE * 10} frames where a frame takes longer than a tenth of a second (${r.TS.whole} ms, frame ${r.TS.nw}, ${r.folk} people)`);
  assert.ok(r.TS.bodies > 0, `at noon some of the ${r.folk} people near the player have bodies`);
  pass(`${r.folk} people (${r.own} drivers) whole ${r.TS.whole} ms and ${r.TS.nw} frames after the first frame of the town, ${r.TS.bodies} bodies`);
  const ge = await ev('[...G.Guard.errs.values()].map(e => e.sys + ": " + e.msg)'); assert.deepEqual(ge, [], 'no error of a system');
  assert.deepEqual(errs, [], 'no page errors');
  console.log(`\n✅ ${ok} checks passed`);
} finally { await browser.close(); }

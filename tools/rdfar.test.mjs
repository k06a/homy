// The cars of the roads beyond the circle of the living ones (74_town_far.js: RdFar), in headless Chrome:   node tools/rdfar.test.mjs
// A living car is kept within some 90 m of the player; the roads are seen for a kilometre and more, and they were empty there: the
// world showed more road than cars. The traffic of a road is a stream of the world clock, so the cars far away are worked out from
// the seed and the clock every frame and drawn as a few boxes each. What must hold:
//   1. far cars are there, each at its place in the stream of its lane (Town.rdAt), on the road (its height is the road's), none inside
//      the circle of the living cars and none where a living car of the same number is;
//   2. the same car all the way: a living car of the stream is made where its far look was on the frame before (the same number of the
//      same lane, a few cells away), and the far look is gone from then on; one that leaves the circle goes on as its far look;
//   3. the far look is the real car's: its length and width and its paint are those of the vehicle built from the same kind and seed;
//   4. nothing but the seed and the clock: a device that has just come works out the same cars at the same places, and where a car
//      is does not depend on which car of its lane was asked about first (the tables of a lane are shared by cars of one pace);
//   5. as many as the flow asks for: the far cars of the lanes of the road against the headway of the hour;
//   6. a road with no heights has no cars (nothing is drawn under the ground or in the air while a worker has not answered);
//   7. after dark every far car carries its lamps;
//   8. it costs next to nothing: the time of a frame of it;
//   9. a far car is placed anew only as often as the eye could tell: the cars are in sets by distance, filled every frame, every 2nd,
//      4th and 8th; whatever set a car is in, where it is shown is never further from where the stream has it than RDFAR.lag pixels
//      (with a margin for the frame time), the far sets are in use, and the place found step by step (Town.rdGo) is the place found
//      by the search (Town.rdAt);
//  10. the page plans no junction for a road it only shows cars on: the islands of the roundabouts, which the lanes go round, come
//      from the worker with the heights (planning them on the page cost 2 to 3 ms a road and 60 ms at an interchange, in the frame),
//      and they are the islands the page itself would find.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { undrawn } from './undrawn.mjs';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await undrawn(page); await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, P, { site: ['town'] }); G.UIStart.setSeed(seed); G.Game.play(); }, TOWN, +(process.env.SEED || 20261129));
await until('!!G.Walk.w', 'the world'); await sleep(6000);
const fails = [];

// the road into the nearest planned town (as rdstream.test.mjs); the player over it some way before its end, at the morning peak
const town = await page.evaluate(() => {
  const W = G.Walk, p = W.p, T = G.Town, w = W.w, L = [];
  for (const r of G.Roads.list(w.T, p.x - 4000, p.z - 4000, p.x + 4000, p.z + 4000, 1)) if (!r.ring) for (const dir of [0, 1]) {
    const P = T.rdPath(r, dir, 0), e = P.n - 1; if (P.n < 400) continue; const s = G.Settle.at(w.T, P.x[e], P.z[e]); if (!s) continue; const Q = G.Settle.plan(w, s); if (!Q || !Q.zones) continue;
    L.push({ d: Math.hypot(P.x[e] - p.x, P.z[e] - p.z), r, dir, town: s.name, ln: G.RD_CLS[r.cls].ln ? 1 : 0 });
  }
  L.sort((a, b) => b.ln - a.ln || a.d - b.d);   // (a road with lanes first: a dirt track has a car every five minutes at its busiest hour, Town.rdPeak, and since SIZE_GW the nearest road into a town is often a track from a village)
  if (!L.length) return null; const o = L[0], P = window.RP = T.rdPath(o.r, o.dir, 0);
  const s = Math.max(0, P.n - 700); p.fly = true; p.x = P.x[s] + 12; p.z = P.z[s] + 12; p.y = T.hAt(P.x[s], P.z[s], P) + 30; W.night = false; W.dayT = 1080 / 14; G.Wx.hold = 0; G.Wx.setMode(1); G.RdFar.keep = true;
  return o.town + ' ' + P.n;
});
if (!town) { console.log('FAIL: no road ends at a planned town'); process.exit(1); }
console.log('road into', town);
await page.evaluate(`window.hold = () => { const W = G.Walk, p = W.p, x = p.x, y = p.y, z = p.z; return () => { p.x = x; p.y = y; p.z = z; p.vy = 0; }; };
window.lanes = () => { const m = new Map(); for (const r of G.RdFar.L) for (const P of r.tp || []) if (P && P.fw) m.set(P.fw.id, P); return m; };
window.run = s => { const back = hold(); for (let f = 0; f < 30 * s; f++) { G.Walk.update(1 / 30); back(); } }; 1`);
// the heights of the far roads come from a worker: wait until every road around has them
await page.evaluate(() => run(2));
for (let i = 0; i < 80; i++) { const o = await page.evaluate(() => { run(.5); const F = G.RdFar; return { hy: F.L.filter(r => r.hy || r.fy).length, n: F.L.length, pend: F.pend.size, no: F.L.filter(r => r.fno).length }; }); if (o.n && o.hy + o.no >= o.n && !o.pend) break; await sleep(400); }

// ----- 1. far cars, each at its place in the stream, on the road, outside the circle -----
const one = await page.evaluate(() => {
  const W = G.Walk, T = G.Town, F = G.RdFar, p = W.p, t = G.Wx.clock(), M = lanes(), Rin = G.Sim.visR(10, 44), live = new Set(T.cars.filter(c => c.rj != null && c.rk.fw).map(c => c.rk.fw.id + ':' + c.rj));
  F.all = true; F.frame(p, 0); const rows = F.cars.slice(); let off = 0, dy = 0, my = 0, bad = [], inside = 0, twin = 0, far = 0, hs = 0;
  for (const c of rows) {
    const P = M.get(c[0]), Q = P.q, s = T.rdAt(P, T.rdCar(Q, c[1]), t - c[1] * Q.D), i = s | 0, f = s - i, x = P.x[i] + (P.x[i + 1] - P.x[i]) * f, z = P.z[i] + (P.z[i + 1] - P.z[i]) * f, d = Math.hypot(c[2] - p.x, c[4] - p.z);
    off = Math.max(off, Math.hypot(c[2] - x, c[4] - z)); if (d < Rin - G.RDFAR.hys - 1 && !(P.due && P.due.has(c[1]))) inside++;   /* (one whose living car is being made stays a few seconds more) */ if (live.has(c[0] + ':' + c[1])) twin++; if (d > 600) far++;
    if (d < 1600) { const h = T.hAt(c[2], c[4], P), e = Math.abs(c[3] - h); hs++; dy = Math.max(dy, e); my += c[3] - h; if (e > 2) bad.push(`${c[6]} ${d.toFixed(0)} away: y ${c[3].toFixed(1)}, the road ${h}`); }
  }
  return { n: rows.length, drawn: F.n, boxes: F.boxes(), lanes: F.lanes, roads: F.L.length, R: Math.round(F.R), far, off: +off.toFixed(2), dy: +dy.toFixed(2), my: +(my / (hs || 1)).toFixed(2), hs, bad: bad.slice(0, 5), nbad: bad.length, inside, twin, pool: G.LodPool.ok };
});
console.log('1. far cars:', JSON.stringify(one));
if (one.n < 6) fails.push(`1: only ${one.n} far cars around at the morning peak (${one.roads} roads, ${one.lanes} lanes within ${one.R})`);
if (one.far < 3) fails.push(`1: only ${one.far} cars further than 600 cells`);
if (one.off > .5) fails.push(`1: a far car is ${one.off} cells from its place in the stream`);
// (one in ten; of the 17 cars of this place two may be by the luck of the traffic on the one stretch where the road is made 2.4 off its profile)
if (one.nbad > Math.max(2, one.hs * .1)) fails.push(`1: ${one.nbad} of ${one.hs} far cars are not on their road: ${one.bad.join('; ')}`);
if (one.inside) fails.push(`1: ${one.inside} far cars deep inside the circle of the living ones`);
if (one.twin) fails.push(`1: ${one.twin} far cars where their living car is`);

// ----- 2. the same car all the way -----
// (the model of a car comes from a worker, and an answer of a worker comes in only between two scripts: the frames here give way to
// them, as the frames of the game do; the game's own frames are held meanwhile, or a car made in one of them would be new here)
const two = await page.evaluate(async () => {
  const raf = window.requestAnimationFrame, held = []; window.requestAnimationFrame = f => { held.push(f); return 0; }; await new Promise(r => setTimeout(r, 60));
  const W = G.Walk, T = G.Town, F = G.RdFar, p = W.p, back = hold(), key = c => c.rk.fw ? c.rk.fw.id + ':' + c.rj : null;
  const seen = new Map(), o = { made: 0, noFar: [], jump: 0, up: 0, look: [], twins: 0, born: 0, left: 0, lost: [], on: 0 }; let prev = new Map();
  // (what the message of a car out of nowhere tells: when the makers of the stream tried it, and whether it was made before and taken away)
  const was = new Map(), log = new Map(), inn = new Set(), mk = T.rdMake, gone = T.rdGone; let fr = 0;
  T.rdMake = function (P, Q, j, s, late) { const c = mk.call(this, P, Q, j, s, late), k = T.rdSeed(Q, j), L = log.get(k) || []; log.set(k, L); if (c && late) inn.add(c); if (L.length < 6) L.push(`${c ? 'made' : 'tried'} at frame ${fr}`); return c; };
  T.rdGone = function (c) { const L = log.get(c.seed); if (L && L.length < 6) L.push(`gone at frame ${fr}`); return gone.call(this, c); };
  for (const c of T.cars) if (c.rj != null) seen.set(c.seed, c);
  for (let f = 0; f < 30 * 75; f++) {
    // (nothing is drawn, so the clock of the game runs many times faster than the workers do: every sixth frame waits for the models and the heights they were asked for)
    if (f % 6 === 5) { const t0 = performance.now(); do await new Promise(r => setTimeout(r, 4)); while ((G.Bake.jobs.size || F.pend.size) && performance.now() - t0 < 300); }
    fr = f; W.update(1 / 30); back();
    const far = new Map(F.cars.map(c => [c[0] + ':' + c[1], c])), now = new Set();
    for (const c of T.cars) if (c.rj != null) {
      const k = key(c); now.add(c.seed); if (k && far.has(k)) o.twins++;
      if (seen.has(c.seed)) continue; seen.set(c.seed, c); o.made++;
      // (a lane that begins inside the circle: its car was never outside, so it has no far look; the makers put it in where it leaves the circle of sight, Sim.visR(10, 32), as rdTraffic does with every car)
      if (k && !was.has(k) && Math.hypot(c.rk.x[0] - p.x, c.rk.z[0] - p.z) < (G.Sim.E ? G.Sim.E.r : G.Sim.visR(10, 44)) && Math.hypot(c.x - p.x, c.z - p.z) > G.Sim.visR(10, 32) - 20) { o.born++; continue; }
      if (inn.has(c) && !c.units[0].whole && Math.hypot(c.x - p.x, c.z - p.z) > 290) { o.inn = (o.inn || 0) + 1; continue; }   // (it set off inside the circle, from the town the player is at: made no nearer than RD_NEAR, and it dissolves in)
      const q = k && prev.get(k); if (!q) { const e = c.rk.fw && c.rk.fw.es.find(e => e.j === c.rj), t0 = c.rk.due0 && c.rk.due0.get(c.rj), tc = G.Wx.clock(); o.noFar.push(`${c.kind} ${Math.hypot(c.x - p.x, c.z - p.z).toFixed(0)} away at frame ${f}, at ${Math.round(c.route.s)} of ${c.rk.n}, ${e ? 'listed, on its lane for ' + (tc - e.t0).toFixed(1) + ' s' : c.rk.fw ? 'not listed' : 'a lane with no far look'}; ${(log.get(c.seed) || ['never tried']).join(', ')}; the last far look ${[...was].filter(([k, v]) => k === key(c)).map(([k, v]) => 'at frame ' + v)[0] || 'never'}`); continue; }
      o.jump = Math.max(o.jump, Math.hypot(q[2] - c.x, q[4] - c.z)); o.up = Math.max(o.up, Math.abs(q[3] - c.y)); if (q[6] !== c.kind || q[7] !== c.seed) o.look.push(`${q[6]} became ${c.kind}`);
    }
    // a living car of the stream that is gone this frame, on its lane and not held up: its far look is there
    for (const [seed, c] of seen) if (c && !now.has(seed)) {
      seen.set(seed, null); if (!c.rk) continue;   // (it had left the road before: a guest of a town is no car of the stream any more, and has no far look)
      const Q = c.rk.q, R = c.route, onLane = c.mode === 'route' && R && R.path === c.rk && !R.visit, s = T.rdAt(c.rk, T.rdCar(Q, c.rj), G.Wx.clock() - c.rj * Q.D);
      if (!onLane || s > c.rk.n - 90 || Math.abs(s - R.s) > 60) continue;
      o.left++; const q = far.get(key(c)); if (!q) { const e = c.rk.fw && c.rk.fw.es.find(e => e.j === c.rj), i = Math.min(c.rk.n - 1, s | 0); o.lost.push(`${c.kind} at ${Math.round(R.s)} of ${c.rk.n}, its place ${Math.round(s)}, ${Math.hypot(c.x - p.x, c.z - p.z).toFixed(0)} away (its place ${Math.hypot(c.rk.x[i] - p.x, c.rk.z[i] - p.z).toFixed(0)}), listed ${!!e}${e ? ' end ' + e.end : ''}, on ${T.rdOn(Q, c.rj, G.Wx.clock())}, made ${c.rk.made.has(c.rj)}`); } else o.on = Math.max(o.on, Math.hypot(q[2] - c.x, q[4] - c.z));
    }
    prev = far; for (const k of far.keys()) was.set(k, f);
  }
  window.requestAnimationFrame = raf; for (const f of held) raf(f);
  T.rdMake = mk; T.rdGone = gone;
  o.jump = +o.jump.toFixed(1); o.up = +o.up.toFixed(2); o.on = +o.on.toFixed(1); o.noFar = o.noFar.slice(0, 5); return o;
});
console.log('2. the same car:', JSON.stringify(two));
if (two.made < 2) fails.push(`2: only ${two.made} cars came into the circle in 75 s`);
if (two.born > two.made / 4) fails.push(`2: ${two.born} of ${two.made} cars were made without a far look, on lanes that begin inside the circle`);
if (two.noFar.length) fails.push(`2: a living car came out of nowhere, there was no far look of it the frame before: ${two.noFar.join('; ')}`);
if (two.jump > 14) fails.push(`2: a car was made ${two.jump} cells from where its far look was`);
if (two.up > 2) fails.push(`2: a car was made ${two.up} cells above or below its far look`);
if (two.look.length) fails.push(`2: another car than its far look: ${two.look.join('; ')}`);
if (two.twins) fails.push(`2: ${two.twins} frames with a far look drawn where its living car is`);
if (two.lost.length) fails.push(`2: a car that left the circle did not go on as its far look: ${two.lost.join('; ')}`);
if (two.on > 70) fails.push(`2: a car that left the circle goes on ${two.on} cells from where it was`);

// ----- 11. a car nobody could make in time is given up, both looks of it -----
// (the first asking for each car gets no model, and the time it has waited is set past RDFAR.due: its far look goes, and it is not made in plain sight at the next asking; one that sets off inside the circle has no far look to give up)
const eleven = await page.evaluate(async () => {
  const raf = window.requestAnimationFrame, held = []; window.requestAnimationFrame = f => { held.push(f); return 0; }; await new Promise(r => setTimeout(r, 60));
  const W = G.Walk, T = G.Town, F = G.RdFar, back = hold(), mk = T.rdMake, o = { asked: 0, gone: 0, late: [] }, asked = new Map(), seen = new Set(T.cars.filter(c => c.rj != null).map(c => c.seed)); let old = [];
  T.rdMake = function (P, Q, j, s, late) { const k = P.fw && P.fw.id + ':' + j; if (!k || late || asked.has(k)) return mk.call(this, P, Q, j, s, late); asked.set(k, G.Wx.clock()); old.push([P, j]); return null; };
  for (let f = 0; f < 30 * 15; f++) {
    if (f % 6 === 5) { const t0 = performance.now(); do await new Promise(r => setTimeout(r, 4)); while ((G.Bake.jobs.size || F.pend.size) && performance.now() - t0 < 300); }
    W.update(1 / 30); back();
    for (const [P, j] of old) if (P.due && P.due.has(j)) P.due.set(j, G.Wx.clock() - G.RDFAR.due - .1); old = [];
    const far = new Set(F.cars.map(c => c[0] + ':' + c[1]));
    for (const [k, t] of asked) if (t > 0 && G.Wx.clock() - t > .5 && !far.has(k)) { o.gone++; asked.set(k, -t); }
    for (const c of T.cars) if (c.rj != null && c.rk.fw && !seen.has(c.seed)) { seen.add(c.seed); if (asked.has(c.rk.fw.id + ':' + c.rj)) o.late.push(`${c.kind} at frame ${f}`); }
  }
  T.rdMake = mk; window.requestAnimationFrame = raf; for (const f of held) raf(f); o.asked = asked.size; return o;
});
console.log('11. given up:', JSON.stringify(eleven));
if (eleven.gone < 2) fails.push(`11: only ${eleven.gone} of ${eleven.asked} cars were given up`);
if (eleven.late.length) fails.push(`11: a car was made after its far look had been given up: ${eleven.late.join('; ')}`);

// ----- 3. the far look is the real car's -----
const three = await page.evaluate(() => {
  const T = G.Town, F = G.RdFar, bad = [], kinds = new Set(); let n = 0;
  const Qs = []; for (const P of lanes().values()) Qs.push(P.q);
  for (const Q of Qs.slice(0, 12)) for (let j = 100; j < 112; j++) {
    const J = T.rdCar(Q, j), c = T.build(J.kind, 0, 0, 0, { solo: true, seed: J.seed }); if (!c) continue; n++; kinds.add(J.kind);
    const A = F.shape(J), col = T.paintOf(J.kind, J.seed), real = c.inst.slots[0][0];
    if (Math.abs(A.len - c.len) > .01 || Math.abs(A.wid - c.wid) > .01) bad.push(`${J.kind}: ${A.wid} × ${A.len} cells, the real one ${c.wid} × ${c.len}`);
    if (col !== real) bad.push(`${J.kind}: painted ${col}, the real one ${real}`);
    const B = A.b0; if (B.length !== 7 || !A.b1.length || A.b2.length <= A.b1.length) bad.push(`${J.kind}: its boxes ${A.b0.length / 7}, ${A.b1.length / 7}, ${A.b2.length / 7}`);
    for (const L of [A.b0, A.b1, A.b2]) for (let i = 0; i < L.length; i += 7) if (Math.abs(L[i]) + L[i + 3] / 2 > A.wid / 2 + .51 || Math.abs(L[i + 2]) + L[i + 5] / 2 > A.len / 2 + .51 || L[i + 1] < 0 || L[i + 1] + L[i + 4] > A.ht + 5.5) bad.push(`${J.kind}: a box sticks out of the vehicle`);
  }
  return { n, kinds: [...kinds], bad: [...new Set(bad)].slice(0, 6) };
});
console.log('3. the look:', JSON.stringify(three));
if (three.n < 40 || three.kinds.length < 5) fails.push(`3: only ${three.n} cars of ${three.kinds.length} kinds compared`);
if (three.bad.length) fails.push(`3: ${three.bad.join('; ')}`);

// ----- 4. nothing but the seed and the clock; 5. as many as the flow asks for; 8. the cost -----
const four = await page.evaluate(() => {
  const W = G.Walk, T = G.Town, F = G.RdFar, p = W.p, w = W.w, key = () => F.cars.map(c => [c[0] + ':' + c[1], c[6], c[7], c[2].toFixed(2), c[3].toFixed(2), c[4].toFixed(2)].join()).sort();
  F.all = true; F.frame(p, 0); const a = key(), ids = lanes();
  // a device that has just come: no lists of cars, no shapes; its own random numbers drawn in between
  for (const P of ids.values()) P.fw.es = [], P.fw.ej = new Set(), P.fw.at = -1e9; F.sh.clear(); for (let i = 0, n = 1 + (Date.now() % 97); i < n; i++) T.R(); Math.random();
  // (what is new to a frame is taken in while the frame has time for it, RDFAR.bud: a few frames until everybody is there)
  let fr = 0; do { F.all = true; F.frame(p, 0); } while (F.late && ++fr < 400); F.all = true; F.frame(p, 0);
  const b = key(); let diff = 0; const B = new Set(b); for (const k of a) if (!B.has(k)) diff++;
  // (counted as far as a car is shown, F.Rd0: by day it is gone under a pixel, long before the end of the view F.R)
  // the flow: the far cars of every lane against its headway (G cells at the busiest hour) and the share of the hour
  let want = 0, got = 0; const R = F.Rd0, Rin = G.Sim.visR(10, 44), by = new Map(); for (const c of F.cars) by.set(c[0], (by.get(c[0]) || 0) + 1);
  for (const [id, P] of ids) { if (P.rd.cls < 2) continue; let len = 0; for (let i = 0; i < P.n - 80; i += 4) { const d = Math.hypot(P.x[i] - p.x, P.z[i] - p.z); if (d < R && d > Rin) len += 4; } want += len / P.q.G * T.rdShare(G.Life.h); got += by.get(id) || 0; }
  // the cost of a frame of it
  const t0 = performance.now(); for (let i = 0; i < 300; i++) F.frame(p, 1 / 60); const ms = (performance.now() - t0) / 300;
  return { n: a.length, same: a.length === b.length && !diff, diff, fr, want: +want.toFixed(1), got, h: +G.Life.h.toFixed(2), ms: +ms.toFixed(3), boxes: F.boxes(), full: F.full() };
});
console.log('4, 5, 8. the stream, the flow, the cost:', JSON.stringify(four));
if (four.fr >= 400) fails.push(`4: a device that has just come is still taking the cars in after ${four.fr} frames`);
if (!four.same) fails.push(`4: a device that has just come has other far cars (${four.diff} of ${four.n} differ)`);
if (four.got < four.want * .55 - 2 || four.got > four.want * 1.6 + 3) fails.push(`5: ${four.got} far cars on the roads, the flow of the hour asks for about ${four.want}`);
if (four.ms > .3) fails.push(`8: a frame of the far cars takes ${four.ms} ms (${four.n} cars)`);
if (four.full) fails.push(`8: a set of boxes is full (${four.boxes} boxes)`);

// ----- 9. placed anew only as often as the eye could tell -----
const nine = await page.evaluate(() => {
  const W = G.Walk, T = G.Town, F = G.RdFar, p = W.p, back = hold(), M = lanes(), o = { px: 0, worst: '', sets: [0, 0, 0, 0], old: [0, 0, 0, 0], frames: 0, go: 0, n: 0 };
  const cam = W.cam, ppr = G.Render.rt.h / (2 * Math.tan((cam && cam.fov || 1.2) / 2)); o.ppr = Math.round(ppr);
  for (let f = 0; f < 30 * 12; f++) {
    W.update(1 / 30); back(); const t = G.Wx.clock(); o.frames++;
    for (const c of F.cars) {
      const P = M.get(c[0]); if (!P) continue; const Q = P.q, s = T.rdAt(P, T.rdCar(Q, c[1]), t - c[1] * Q.D); if (s < 0 || s > P.n - 2) continue;
      const i = s | 0, g = s - i, x = P.x[i] + (P.x[i + 1] - P.x[i]) * g, z = P.z[i] + (P.z[i + 1] - P.z[i]) * g, d = Math.hypot(c[2] - p.x, c[4] - p.z), px = Math.hypot(c[2] - x, c[4] - z) / (d / ppr);
      if (px > o.px) { o.px = px; o.worst = `${c[6]} ${d.toFixed(0)} cells away in set ${c[10]}, ${Math.hypot(c[2] - x, c[4] - z).toFixed(1)} cells behind`; }
      if (f === 30 * 12 - 1) { o.sets[c[10]]++; o.n++; } o.old[c[10]] = Math.max(o.old[c[10]], t - c[9]);
    }
  }
  o.px = +o.px.toFixed(2); o.old = o.old.map(v => +v.toFixed(3)); o.E = F.E.map(Math.round); o.lag = G.RDFAR.lag;
  // the place found step by step is the place found by the search
  let n = 0; const R = G.RNG ? G.RNG(7) : Math.random;
  for (const P of M.values()) { const Q = P.q; for (let j = 300; j < 306; j++) { const J = T.rdCar(Q, j), Tb = T.rdTab(P, J), e = { lo: 0 }; let tau = 0; for (let k = 0; k < 60; k++) { tau += (k % 7 === 3 ? -40 : 1) * (k * 3.7 % 11); if (tau < 0) tau = 0; const a = T.rdAt(P, J, tau), b = T.rdGo(P, Tb, tau, e); n++; if (Math.abs(a - b) > 1e-6) o.go++; } } }
  o.asked = n;
  // the place of a car does not depend on whose table of the lane was made first: two cars of one table (the same rounded top pace and
  // driver) asked in either order on a lane with no tables yet
  o.ord = 0; o.pairs = 0; o.dAB = 0;
  for (const P of M.values()) { const Q = P.q, by = new Map(); if (o.pairs >= 40) break;
    for (let j = 400; j < 700; j++) { const J = T.rdCar(Q, j), k = Math.round(J.top / 3) * 16 + Math.round(J.dv * 4), A = by.get(k); if (!A) { by.set(k, J); continue; } if (Math.abs(A.dv - J.dv) < .08) continue;
      const tau = P.n / 60, keep = P.tt; P.tt = null; const a = T.rdAt(P, A, tau); P.tt = null; T.rdAt(P, J, tau); const b = T.rdAt(P, A, tau); P.tt = keep; o.pairs++; o.dAB = Math.max(o.dAB, Math.abs(a - b)); if (Math.abs(a - b) > 1e-3) o.ord++; by.delete(k); if (o.pairs >= 40) break; } }
  o.dAB = +o.dAB.toFixed(2);
  return o;
});
console.log('9. as often as the eye could tell:', JSON.stringify(nine));
if (nine.px > nine.lag * 1.6) fails.push(`9: a far car is shown ${nine.px} pixels from where the stream has it (${nine.worst}); the most allowed is ${nine.lag}`);
if (nine.n > 20 && nine.sets[1] + nine.sets[2] + nine.sets[3] < nine.n * .3) fails.push(`9: the far sets are hardly in use: ${nine.sets.join(', ')} cars by set (the sets begin at ${nine.E.join(', ')} cells)`);
if (nine.pairs < 5) fails.push(`4: only ${nine.pairs} pairs of cars with one table of a lane found`);
if (nine.ord) fails.push(`4: where a car is depends on which car of its lane was asked about first: ${nine.ord} of ${nine.pairs} pairs, up to ${nine.dAB} cells apart`);
if (nine.go) fails.push(`9: the place found step by step differs from the searched one for ${nine.go} of ${nine.asked}`);

// ----- 7. after dark: lamps -----
const seven = await page.evaluate(() => {
  const W = G.Walk, F = G.RdFar, p = W.p; W.dayT = 1080 + 2 * 36; run(3); F.all = true; F.frame(p, 0);   // 23:00
  let glow = 0; for (const S of F.sets) { const u8 = S.u8; for (let i = 0; i < S.n; i++) if (u8[i * 24 * 16 + 13] === 15) glow++; }
  return { dark: G.Lamps.dark, n: F.n, boxes: F.boxes(), glow };
});
console.log('7. after dark:', JSON.stringify(seven));
if (!seven.dark) fails.push('7: it is not dark at 23:00');
if (seven.n && seven.glow < seven.n * 2) fails.push(`7: ${seven.n} far cars carry ${seven.glow} lamps`);
if (!seven.n) fails.push('7: no far cars at 23:00');

// ----- 10. no junction is planned on the page for a far road -----
// (a new place 2 km on, and only the far cars run there: the land of the page, which profiles the roads it comes to, stays where it was)
await page.evaluate(() => { const p = G.Walk.p, X = G.Xing, f = X.isl1, R = G.Roads, pf = R.prof; window.I1 = { n: 0, f, prof: 0, pf }; X.isl1 = function () { I1.n++; return f.apply(this, arguments); }; R.prof = function (T, N, r) { if (!r.hy && !r.rail) { I1.prof++; I1.by = I1.by || new Error().stack.split("\n").slice(2, 8).map(l => l.trim().split(" ")[1]).join(" < "); } return pf.apply(this, arguments); }; p.x += 9000; p.z += 2500; G.RdFar.all = true; });
let ten = null;
for (let i = 0; i < 80; i++) {
  ten = await page.evaluate(() => { const F = G.RdFar, p = G.Walk.p; for (let f = 0; f < 20; f++) F.frame(p, 1 / 30); const far = F.L.filter(r => r.fy && !r.hy);
    return { roads: F.L.length, far: far.length, pend: F.pend.size, no: F.L.filter(r => r.fno).length, own: F.L.filter(r => r.hy).length, lanes: far.reduce((a, r) => a + (r.tp || []).filter(P => P && P.fw).length, 0), calls: I1.n, prof: I1.prof, by: I1.by, workers: !!G.LodPool.ok }; });
  if (ten.roads && ten.far + ten.own + ten.no >= ten.roads && !ten.pend && ten.lanes >= Math.min(8, ten.far)) break; await sleep(300);
}
Object.assign(ten, await page.evaluate(() => {
  const X = G.Xing, T = G.Walk.w.T, N = T._rn || G.Roads.init(T), F = G.RdFar, key = I => JSON.stringify(I.map(s => [+s.x.toFixed(3), +s.z.toFixed(3), +s.ri.toFixed(3)])); X.isl1 = I1.f; G.Roads.prof = I1.pf; let isl = 0, diff = 0, none = 0;
  for (const r of F.L) if (r.fy && !r.hy) { if (!r.isl0) { none++; continue; } const own = X.isl1(T, N, r); if (own.length) isl++; if (key(own) !== key(r.isl0)) diff++; }
  return { isl, diff, none };
}));
// …and on roads that do have roundabouts (looked for with the page's own plans, which the game would not make): the worker's islands are the page's
const rb = await page.evaluate(() => {
  const X = G.Xing, W = G.Walk, w = W.w, T = w.T, N = T._rn || G.Roads.init(T), F = G.RdFar, p = W.p, L = [];
  for (const r of G.Roads.list(T, p.x - 7000, p.z - 7000, p.x + 7000, p.z + 7000, 0)) { if (L.length >= 3) break; if (r.ring || r.rail || r.hy || !G.RD_CLS[r.cls] || r.cls < 2) continue; const own = X.isl1(T, N, r); if (!own.length) continue; r.fy = null; r.fno = 0; r.isl0 = null; if (G.LodPool.roadH(w, r)) { F.pend.set(r.key, { r, t: performance.now() }); L.push({ r, own }); } }
  window.RB = L; return L.length;
});
for (let i = 0; i < 100 && rb; i++) { if (await page.evaluate(() => RB.every(o => o.r.fy || o.r.fno))) break; await sleep(300); }
Object.assign(ten, await page.evaluate(() => { const key = I => JSON.stringify((I || []).map(s => [+s.x.toFixed(3), +s.z.toFixed(3), +s.ri.toFixed(3)])); let same = 0, other = 0, late = 0; for (const o of RB) { if (!o.r.fy) late++; else if (key(o.r.isl0) === key(o.own)) same++; else other++; } return { rb: RB.length, same, other, late }; }));
console.log('10. no junction planned on the page:', JSON.stringify(ten));
if (!ten.workers) console.log('    (no worker on this machine: nothing to check)');
else {
  // (the roads of a streamed world come to the page in the cells of the net a worker made, heights and all (Roads.take): `own` are
  // those; `far` are roads the page knows as lines only, whose heights a worker is asked for one by one. Either way the page works out none)
  if (ten.far + ten.own < 1) fails.push(`10: no road around the new place has heights (${ten.roads} roads, ${ten.no} refused)`);
  if (ten.prof) fails.push(`10: the page worked out the heights of ${ten.prof} roads itself (Roads.prof): they come from a worker; asked by ${ten.by}`);
  if (ten.calls) fails.push(`10: the page worked out the islands of ${ten.calls} far roads itself (Xing.isl1): they come from the worker with the heights`);
  if (ten.none) fails.push(`10: ${ten.none} roads with a worker's heights have no list of islands from it`);
  if (ten.diff || ten.other) fails.push(`10: the islands from the worker differ from the page's own on ${ten.diff + ten.other} roads`);
  if (ten.late) fails.push(`10: ${ten.late} of ${ten.rb} roads with roundabouts had no answer from the worker in 30 s`);
}

// ----- 6. a road with no heights has no cars -----
// (at the place of 10. The roads there came with their heights in the cells of the net, so the heights are taken from them for the one
// frame of this check, and nobody answers for them)
const six = await page.evaluate(() => {
  const W = G.Walk, F = G.RdFar, p = W.p, ask = G.LodPool.roadH, own = G.Roads.hy; let asked = 0;
  const had = F.L.map(r => [r, r.hy, r.fy, r.fno]); for (const r of F.L) { r.hy = null; r.fy = null; r.fno = 0; }
  G.LodPool.roadH = () => { asked++; return 1; }; G.Roads.hy = () => { asked++; return null; };   // nobody answers
  F.pend.clear(); F.all = true; F.frame(p, 0); const on = F.cars.length, n = F.L.length;
  G.LodPool.roadH = ask; G.Roads.hy = own; F.pend.clear(); for (const [r, hy, fy, fno] of had) { r.hy = hy; r.fy = fy; r.fno = fno; } F.all = true; F.frame(p, 0);
  return { asked, on, n, back: F.cars.length };
});
console.log('6. no heights:', JSON.stringify(six));
if (!six.asked) fails.push(`6: the heights of no road were asked for (${six.n} roads without them)`);
if (six.on) fails.push(`6: ${six.on} far cars on roads whose heights are not known`);

await browser.close();
if (fails.length) { console.log('FAIL\n' + fails.join('\n')); process.exit(1); }
console.log('OK');

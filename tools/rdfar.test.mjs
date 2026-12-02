// The cars of the roads beyond the circle of the living ones (74_town_far.js: RdFar), in headless Chrome:   node tools/rdfar.test.mjs
// A living car is kept within some 90 m of the player; the roads are seen for a kilometre and more, and they were empty there: the
// world showed more road than cars. The traffic of a road is a stream of the world clock, so the cars far away are worked out from
// the seed and the clock every frame and drawn as a few boxes each. What must hold:
//   1. far cars are there, each at its place in the stream of its lane (Town.rdAt), on the road (its height is the road's), none inside
//      the circle of the living cars and none where a living car of the same number is;
//   2. the same car all the way: a living car of the stream is made where its far look was on the frame before (the same number of the
//      same lane, a few cells away), and the far look is gone from then on; one that leaves the circle goes on as its far look;
//   3. the far look is the real car's: its length and width and its paint are those of the vehicle built from the same kind and seed;
//   4. nothing but the seed and the clock: a device that has just come works out the same cars at the same places;
//   5. as many as the flow asks for: the far cars of the lanes of the road against the headway of the hour;
//   6. a road with no heights has no cars (nothing is drawn under the ground or in the air while a worker has not answered);
//   7. after dark every far car carries its lamps;
//   8. it costs next to nothing: the time of a frame of it.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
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
    L.push({ d: Math.hypot(P.x[e] - p.x, P.z[e] - p.z), r, dir, town: s.name });
  }
  L.sort((a, b) => a.d - b.d); if (!L.length) return null; const o = L[0], P = window.RP = T.rdPath(o.r, o.dir, 0);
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
  const W = G.Walk, T = G.Town, F = G.RdFar, p = W.p, t = G.Wx.clock(), M = lanes(), Rin = G.Sim.r(440), live = new Set(T.cars.filter(c => c.rj != null && c.rk.fw).map(c => c.rk.fw.id + ':' + c.rj));
  F.frame(p, 0); const rows = F.cars.slice(); let off = 0, dy = 0, my = 0, bad = [], inside = 0, twin = 0, far = 0, hs = 0;
  for (const c of rows) {
    const P = M.get(c[0]), Q = P.q, s = T.rdAt(P, T.rdCar(Q, c[1]), t - c[1] * Q.D), i = s | 0, f = s - i, x = P.x[i] + (P.x[i + 1] - P.x[i]) * f, z = P.z[i] + (P.z[i + 1] - P.z[i]) * f, d = Math.hypot(c[2] - p.x, c[4] - p.z);
    off = Math.max(off, Math.hypot(c[2] - x, c[4] - z)); if (d < Rin - G.RDFAR.hys - 1) inside++; if (live.has(c[0] + ':' + c[1])) twin++; if (d > 600) far++;
    if (d < 1600) { const h = T.hAt(c[2], c[4], P), e = Math.abs(c[3] - h); hs++; dy = Math.max(dy, e); my += c[3] - h; if (e > 2) bad.push(`${c[6]} ${d.toFixed(0)} away: y ${c[3].toFixed(1)}, the road ${h}`); }
  }
  return { n: rows.length, drawn: F.n, boxes: F.set.n, lanes: F.lanes, roads: F.L.length, R: Math.round(F.R), far, off: +off.toFixed(2), dy: +dy.toFixed(2), my: +(my / (hs || 1)).toFixed(2), hs, bad: bad.slice(0, 5), nbad: bad.length, inside, twin, pool: G.LodPool.ok };
});
console.log('1. far cars:', JSON.stringify(one));
if (one.n < 6) fails.push(`1: only ${one.n} far cars around at the morning peak (${one.roads} roads, ${one.lanes} lanes within ${one.R})`);
if (one.far < 3) fails.push(`1: only ${one.far} cars further than 600 cells`);
if (one.off > .5) fails.push(`1: a far car is ${one.off} cells from its place in the stream`);
if (one.nbad > one.hs * .1) fails.push(`1: ${one.nbad} of ${one.hs} far cars are not on their road: ${one.bad.join('; ')}`);
if (one.inside) fails.push(`1: ${one.inside} far cars deep inside the circle of the living ones`);
if (one.twin) fails.push(`1: ${one.twin} far cars where their living car is`);

// ----- 2. the same car all the way -----
const two = await page.evaluate(() => {
  const W = G.Walk, T = G.Town, F = G.RdFar, p = W.p, back = hold(), key = c => c.rk.fw ? c.rk.fw.id + ':' + c.rj : null;
  const seen = new Map(), o = { made: 0, noFar: [], jump: 0, up: 0, look: [], twins: 0, left: 0, lost: [], on: 0 }; let prev = new Map();
  for (const c of T.cars) if (c.rj != null) seen.set(c.seed, c);
  for (let f = 0; f < 30 * 75; f++) {
    W.update(1 / 30); back();
    const far = new Map(F.cars.map(c => [c[0] + ':' + c[1], c])), now = new Set();
    for (const c of T.cars) if (c.rj != null) {
      const k = key(c); now.add(c.seed); if (k && far.has(k)) o.twins++;
      if (seen.has(c.seed)) continue; seen.set(c.seed, c); o.made++;
      const q = k && prev.get(k); if (!q) { o.noFar.push(`${c.kind} ${Math.hypot(c.x - p.x, c.z - p.z).toFixed(0)} away at frame ${f}`); continue; }
      o.jump = Math.max(o.jump, Math.hypot(q[2] - c.x, q[4] - c.z)); o.up = Math.max(o.up, Math.abs(q[3] - c.y)); if (q[6] !== c.kind || q[7] !== c.seed) o.look.push(`${q[6]} became ${c.kind}`);
    }
    // a living car of the stream that is gone this frame, on its lane and not held up: its far look is there
    for (const [seed, c] of seen) if (c && !now.has(seed)) {
      seen.set(seed, null); const Q = c.rk.q, R = c.route, onLane = c.mode === 'route' && R && R.path === c.rk && !R.visit, s = T.rdAt(c.rk, T.rdCar(Q, c.rj), G.Wx.clock() - c.rj * Q.D);
      if (!onLane || s > c.rk.n - 90 || Math.abs(s - R.s) > 60) continue;
      o.left++; const q = far.get(key(c)); if (!q) { const e = c.rk.fw.es.find(e => e.j === c.rj), i = Math.min(c.rk.n - 1, s | 0); o.lost.push(`${c.kind} at ${Math.round(R.s)} of ${c.rk.n}, its place ${Math.round(s)}, ${Math.hypot(c.x - p.x, c.z - p.z).toFixed(0)} away (its place ${Math.hypot(c.rk.x[i] - p.x, c.rk.z[i] - p.z).toFixed(0)}), listed ${!!e}${e ? ' end ' + e.end : ''}, on ${T.rdOn(Q, c.rj, G.Wx.clock())}, made ${c.rk.made.has(c.rj)}`); } else o.on = Math.max(o.on, Math.hypot(q[2] - c.x, q[4] - c.z));
    }
    prev = far;
  }
  o.jump = +o.jump.toFixed(1); o.up = +o.up.toFixed(2); o.on = +o.on.toFixed(1); o.noFar = o.noFar.slice(0, 5); return o;
});
console.log('2. the same car:', JSON.stringify(two));
if (two.made < 2) fails.push(`2: only ${two.made} cars came into the circle in 75 s`);
if (two.noFar.length) fails.push(`2: a living car came out of nowhere, there was no far look of it the frame before: ${two.noFar.join('; ')}`);
if (two.jump > 14) fails.push(`2: a car was made ${two.jump} cells from where its far look was`);
if (two.up > 2) fails.push(`2: a car was made ${two.up} cells above or below its far look`);
if (two.look.length) fails.push(`2: another car than its far look: ${two.look.join('; ')}`);
if (two.twins) fails.push(`2: ${two.twins} frames with a far look drawn where its living car is`);
if (two.lost.length) fails.push(`2: a car that left the circle did not go on as its far look: ${two.lost.join('; ')}`);
if (two.on > 70) fails.push(`2: a car that left the circle goes on ${two.on} cells from where it was`);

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
  F.frame(p, 0); const a = key(), ids = lanes();
  // a device that has just come: no lists of cars, no shapes; its own random numbers drawn in between
  for (const P of ids.values()) P.fw.es = [], P.fw.at = -1e9; F.sh.clear(); for (let i = 0, n = 1 + (Date.now() % 97); i < n; i++) T.R(); Math.random();
  F.frame(p, 0); const b = key(); let diff = 0; const B = new Set(b); for (const k of a) if (!B.has(k)) diff++;
  // the flow: the far cars of every lane against its headway (G cells at the busiest hour) and the share of the hour
  let want = 0, got = 0; const R = F.R, Rin = G.Sim.r(440), by = new Map(); for (const c of F.cars) by.set(c[0], (by.get(c[0]) || 0) + 1);
  for (const [id, P] of ids) { if (P.rd.cls < 2) continue; let len = 0; for (let i = 0; i < P.n - 80; i += 4) { const d = Math.hypot(P.x[i] - p.x, P.z[i] - p.z); if (d < R && d > Rin) len += 4; } want += len / P.q.G * T.rdShare(G.Life.h); got += by.get(id) || 0; }
  // the cost of a frame of it
  const t0 = performance.now(); for (let i = 0; i < 300; i++) F.frame(p, 1 / 60); const ms = (performance.now() - t0) / 300;
  return { n: a.length, same: a.length === b.length && !diff, diff, want: +want.toFixed(1), got, h: +G.Life.h.toFixed(2), ms: +ms.toFixed(3), boxes: F.set.n, max: F.set.max };
});
console.log('4, 5, 8. the stream, the flow, the cost:', JSON.stringify(four));
if (!four.same) fails.push(`4: a device that has just come has other far cars (${four.diff} of ${four.n} differ)`);
if (four.got < four.want * .55 - 2 || four.got > four.want * 1.6 + 3) fails.push(`5: ${four.got} far cars on the roads, the flow of the hour asks for about ${four.want}`);
if (four.ms > 1.5) fails.push(`8: a frame of the far cars takes ${four.ms} ms (${four.n} cars)`);
if (four.boxes >= four.max) fails.push(`8: the boxes are full (${four.boxes})`);

// ----- 7. after dark: lamps -----
const seven = await page.evaluate(() => {
  const W = G.Walk, F = G.RdFar, p = W.p; W.dayT = 1080 + 2 * 36; run(3); F.frame(p, 0);   // 23:00
  const S = F.set, u8 = S.u8; let glow = 0; for (let i = 0; i < S.n; i++) if (u8[i * 24 * 16 + 13] === 15) glow++;
  return { dark: G.Lamps.dark, n: F.n, boxes: S.n, glow };
});
console.log('7. after dark:', JSON.stringify(seven));
if (!seven.dark) fails.push('7: it is not dark at 23:00');
if (seven.n && seven.glow < seven.n * 2) fails.push(`7: ${seven.n} far cars carry ${seven.glow} lamps`);
if (!seven.n) fails.push('7: no far cars at 23:00');

// ----- 6. a road with no heights has no cars -----
const six = await page.evaluate(() => {
  const W = G.Walk, F = G.RdFar, p = W.p, ask = G.LodPool.roadH, own = G.Roads.hy; let asked = 0;
  for (const r of F.L) if (r.fy) { r.fy = null; r.fno = 0; }
  G.LodPool.roadH = () => { asked++; return 1; }; G.Roads.hy = () => { asked++; return null; };   // nobody answers
  F.pend.clear(); F.frame(p, 0); const M = lanes(), on = F.cars.filter(c => { const r = M.get(c[0]).rd; return !r.hy; }).length, n = F.cars.length;
  G.LodPool.roadH = ask; G.Roads.hy = own; F.pend.clear();
  return { asked, on, n };
});
console.log('6. no heights:', JSON.stringify(six));
if (!six.asked) fails.push('6: no road had its heights from a worker (nothing to check)');
if (six.on) fails.push(`6: ${six.on} far cars on roads whose heights are not known`);

await browser.close();
if (fails.length) { console.log('FAIL\n' + fails.join('\n')); process.exit(1); }
console.log('OK');

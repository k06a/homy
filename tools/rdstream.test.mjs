// The traffic of the roads between towns is the same on every device (74_town.js: Town.rdTraffic, rdQ, rdFind; 81_net.js: rdHot, trIn),
// in headless Chrome:   node tools/rdstream.test.mjs
// Anton, 2026-12-02, as a guest: a motorcyclist gave him a ride and vanished. His rule: "У каждого обитателя должен работать свой
// детерминистичный алгоритм… если игрок на него влияет, то ведет себя детерминистично от инпута юзера и синкаем инпут по сети, а после
// расставания с игроком продолжает вести себя детерминистично и синкать ничего не надо". The cars of the roads used to be drawn from the
// random stream of each device, so the owner of the world and the guest never had the same ones, and the one the guest rode was nowhere on
// the owner's screen. Now the stream of a lane is a function of the world clock:
//   1. a device that has been driving the world for a while and one that has just arrived have the same cars on the lanes around them
//      (the same seeds and kinds), and what a device makes does not depend on its own random numbers;
//   2. once a lane is in reach, its cars come in at the edge of the circle, never in sight;
//   3. a car of the stream is not sent while nobody touches it; one a player rides or has just pushed is; the row of another player
//      brings a missing one back where that player has it, on its lane or in the town at the end of its road; a car another player rides
//      is not made here meanwhile.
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
const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, P, { site: ['town'] }); G.UIStart.setSeed(seed); G.Game.play(); }, TOWN, +(process.env.SEED || 20261129));
await until('!!G.Walk.w && G.Town.ready()', 'the world'); await sleep(3000);
const fails = [];

// a road into a planned town (as in roadin.test.mjs); the player stands by it, some way before its end
const town = await page.evaluate(() => {
  const W = G.Walk, p = W.p, T = G.Town, w = W.w, L = [];
  for (const r of G.Roads.list(w.T, p.x - 4000, p.z - 4000, p.x + 4000, p.z + 4000, 1)) if (!r.ring) for (const dir of [0, 1]) {
    const P = T.rdPath(r, dir, 0), e = P.n - 1; if (P.n < 400) continue; const s = G.Settle.at(w.T, P.x[e], P.z[e]); if (!s) continue; const Q = G.Settle.plan(w, s); if (!Q || !Q.zones) continue;
    L.push({ d: Math.hypot(P.x[e] - p.x, P.z[e] - p.z), r, dir, town: s.name });
  }
  L.sort((a, b) => a.d - b.d); if (!L.length) return null; const o = L[0], P = window.RP = T.rdPath(o.r, o.dir, 0); window.RQ = T.rdQ(P, o.r, o.dir, 0);
  const s = Math.max(0, P.n - 700); p.fly = true; p.x = P.x[s] + 12; p.z = P.z[s] + 12; p.y = T.hAt(P.x[s], P.z[s], P) + 30; W.night = false; return o.town + ' ' + P.n;
});
if (!town) { console.log('FAIL: no road ends at a planned town'); process.exit(1); }
console.log('road into', town); await sleep(6000);

// the lanes in reach forget what they made: a device that has just come here
const LIB = `window.fresh = () => { const T = G.Town, W = G.Walk, p = W.p, rr = G.Sim.r(900);
  T.cars = T.cars.filter(c => c.rj == null || W.ride && W.ride.car === c);
  for (const r of G.Roads.list(W.w.T, p.x - rr, p.z - rr, p.x + rr, p.z + rr, 1)) for (const P of r.tp || []) if (P) { P.made = null; P.on = -9; } };
window.cars = () => G.Town.cars.filter(c => c.rj != null).map(c => ({ seed: c.seed, kind: c.kind, j: c.rj, x: c.x, z: c.z, s: c.route ? c.route.s : -1, n: c.route ? c.route.path.n : 0, vis: !!(c.route && c.route.visit), lane: c.route && c.route.path === c.rk, rk: c.rk }));
window.hold = () => { const W = G.Walk, p = W.p, x = p.x, y = p.y, z = p.z; return () => { p.x = x; p.y = y; p.z = z; p.vy = 0; }; }; 1`;
await page.evaluate(LIB);

// ----- 1. one stream for every device -----
const one = await page.evaluate(() => {
  const W = G.Walk, T = G.Town, back = hold(), e = G.Sim.eye(W.p);
  // a device that has just come: twice, with different numbers drawn from its own random stream in between
  fresh(); T.rdTraffic(e); const a = cars();
  fresh(); for (let i = 0, n = 1 + (Date.now() % 97); i < n; i++) T.R(); T.rdTraffic(e); const b = cars();
  const key = L => L.map(c => c.seed + c.kind + Math.round(c.s)).sort().join();
  const same = key(a) === key(b);
  // a device that drives the world on for 40 s, then one that comes in at that moment
  const t0 = G.Wx.clock(); let early = [], seen = new Set(a.map(c => c.seed)), R = G.Sim.r(300);
  for (let f = 0; f < 30 * 40; f++) {
    W.update(1 / 30); back();
    if (f > 60) for (const c of T.cars) if (c.rj != null && !seen.has(c.seed)) { seen.add(c.seed); const d = Math.hypot(c.x - W.p.x, c.z - W.p.z); if (d < R) early.push(`${c.kind} ${d.toFixed(0)} cells away at frame ${f}`); }
  }
  const dt = G.Wx.clock() - t0, A = cars().filter(c => c.lane && c.s < c.n - 120);   // (lane cars not about to turn into the town)
  fresh(); T.rdTraffic(G.Sim.eye(W.p)); const B = cars(), bs = new Map(B.map(c => [c.seed, c]));
  const both = A.filter(c => bs.has(c.seed)), kinds = both.filter(c => bs.get(c.seed).kind === c.kind).length;
  return { a: a.length, same, dt: +dt.toFixed(1), A: A.length, B: B.length, both: both.length, kinds, early, miss: A.filter(c => !bs.has(c.seed)).map(c => { const P = c.rk || {}, Q = P.q || {}, S = G.Wx.clock() * Q.v, s = S - c.j * Q.G, i = Math.max(0, Math.min(P.n - 1, s | 0)); return [c.kind, Math.round(c.s), Math.round(s), P.n, Math.round(Math.hypot(P.x[i] - W.p.x, P.z[i] - W.p.z))]; }), gaps: both.map(c => Math.round(Math.abs(bs.get(c.seed).s - c.s))).sort((x, y) => x - y) };
});
console.log('1. stream:', JSON.stringify({ ...one, early: one.early.length }));
if (!one.same) fails.push('1: the cars a device makes depend on its own random numbers');
if (one.a < 3) fails.push(`1: too few cars on the lanes around to tell (${one.a})`);
if (one.dt < 30) fails.push(`1: the world clock moved ${one.dt} s in 40 s of frames`);
if (one.A < 3) fails.push(`1: too few cars left on the lanes after 40 s (${one.A})`);
else if (one.both < one.A * .85) fails.push(`1: a device coming in has ${one.both} of the ${one.A} cars of the device that was there`);
if (one.kinds !== one.both) fails.push(`1: ${one.both - one.kinds} cars of the same seed are of another kind`);

// ----- 2. never in sight -----
for (const l of one.early.slice(0, 6)) fails.push('2: a car of the stream appeared in sight: ' + l);

// ----- 3. over the net only what a player touches -----
const net = await page.evaluate(() => {
  const W = G.Walk, T = G.Town, N = G.Net, P = RP, Q = RQ, out = {}, near = (c, a) => Math.hypot(c.x - a[2], c.z - a[4]);
  const role = N.role, pid = N.pid; N.role = 'guest'; N.pid = 5;
  try {
    const L = T.cars.filter(c => c.rj != null && c.route && c.route.path === c.rk); out.cars = L.length; if (!L.length) return out;
    const c = L[0];
    out.untouched = L.filter(k => !N.trSkip(k)).length;                    // nobody touched them: nothing to send
    N.touch(c); out.touched = !N.trSkip(c); c.mineT = 0;                     // pushed: sent for a moment
    // the row of another player (number 2) about a car missing here: back on its lane where that player has it
    for (let f = 0; f < 60; f++) W.update(1 / 30);
    const a = N.trRow(c, 2), j = c.rj; T.cars.splice(T.cars.indexOf(c), 1); c.rk.made.delete(j);
    N.trIn([a], 2); const b = T.cars.find(k => k.seed === c.seed);
    out.back = b ? { rj: b.rj === j, lane: !!(b.route && b.route.path === c.rk), off: +near(b, a).toFixed(1) } : null;
    // that player rides it: the copy here goes and is not made again while they ride
    const r = N.trRow(b || c, 1); N.trIn([r], 2); for (let f = 0; f < 90; f++) { W.update(1 / 30); T.rdTraffic(G.Sim.eye(W.p)); }
    out.ridden = T.cars.filter(k => k.seed === c.seed).length;
    // a car of the stream that has come into the town at the end of its road: brought back in the town, on its way to a stall
    const sv = W.p, s0 = P.n - 40; let v = null;
    for (let j = Math.floor((G.Wx.clock() * Q.v - s0) / Q.G); j > 0 && !v; j--) { if (T.cars.some(k => k.seed === T.rdSeed(Q, j))) continue; v = T.rdMake(P, Q, j, s0); }
    if (!v) return out;
    W.p.x = P.x[P.n - 1] + 10; W.p.z = P.z[P.n - 1] + 10;
    const n = T.roadIn(v); out.why = T.roadNo; if (!n) return out; v.route = n; n.visit.vc = v;
    for (let f = 0; f < 30 * 8; f++) W.update(1 / 30);
    const q = N.trRow(v, 2); out.rt = q[9]; T.cars.splice(T.cars.indexOf(v), 1); if (n.visit.vc === v) n.visit.vc = null;
    N.trIn([q], 2); const u = T.cars.find(k => k.seed === v.seed);
    out.visit = u ? { vis: !!(u.route && u.route.visit), off: +near(u, q).toFixed(1) } : null; out.why2 = T.roadNo;
    return out;
  } finally { N.role = role; N.pid = pid; }
});
console.log('3. net:', JSON.stringify(net));
if (!net.cars) fails.push('3: no car of the stream to try');
else {
  if (net.untouched) fails.push(`3: ${net.untouched} cars nobody touched would be sent`);
  if (!net.touched) fails.push('3: a pushed car of the stream is not sent');
  if (!net.back) fails.push('3: the row of another player did not bring a missing car of the stream back');
  else { if (!net.back.rj || !net.back.lane) fails.push('3: brought back, but not as that car of its lane'); if (net.back.off > 3) fails.push(`3: brought back ${net.back.off} cells off`); }
  if (net.ridden) fails.push(`3: a car another player rides is here too (${net.ridden})`);
  if (net.rt !== -2) fails.push(`3: a car in the town is sent with rt ${net.rt} (${net.why || ''})`);
  else if (!net.visit) fails.push('3: the row of a car in the town did not bring it back');
  else { if (!net.visit.vis) fails.push('3: brought back, but not on its way into the town'); if (net.visit.off > 3) fails.push(`3: brought back in the town ${net.visit.off} cells off`); }
}
await browser.close();
if (fails.length) { for (const f of fails) console.log('FAIL ' + f); process.exit(1); }
console.log('OK');

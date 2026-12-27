// The taxi from a mark of the big map (src/game/79_taxi.js), checked in headless Chrome.
//   node tools/taxi.test.mjs              — one town world, N random marks around the house plus the edge cases
//   SEED=777 N=6 node tools/taxi.test.mjs
//   TOUR=a node tools/taxi.test.mjs       — a part: a the first two marks, b the other marks and the town square, c getting out, cancelling, the water, the police
// @parts TOUR=a,b,c
// Every trip goes through the real button (🚕 in the picker of the mark), the real frames of the walk (Walk.update + the land made around
// the player as Walk.draw does) and the real 🚕 Get in button. A trip passes when the taxi comes and stops near the player, the player gets a
// back seat (never the wheel), the taxi drives off with them, and they are let out standing (no wall, tree or car) near the mark.
// Edge cases: getting out on the way (the taxi pulls up first), ✕ cancels, a mark on the water (the nearest shore), the police (refused).
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261139), N = +(process.env.N || 5);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await undrawn(page); await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => console.log('[pageerror]', e.message)); page.on('console', m => { const t = m.text(); if (t.startsWith('ERR ')) console.log(t.slice(0, 1500)); });
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html'))); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, TOWN, SEED);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
await page.evaluate(() => {
  G.Law.harm = () => false;   // a test never offends anybody
  // the frames of the walk without drawing, until done() or max seconds of real time; returns the frames run
  window.RUN = (done, max = 60) => { const W = G.Walk, w = W.w, t0 = performance.now(); let n = 0; while (performance.now() - t0 < max * 1000) { try { W.update(1 / 30); } catch (e) { console.log('ERR ' + e.stack); throw e; } w.update(W.p.x, W.p.y, W.p.z, 60); n++; if (done()) break; } return n; };   // (max: seconds of the clock on the wall, so a bound for a hang, not for how long a thing takes: a busy machine makes a tenth of the frames)
  window.CALL = (x, z) => { const B = G.BigMap, w = G.Walk.w; B.open(); const i = G.Navi.add(w, x, z); B.edit(i); document.querySelector('#bmap [data-bm=taxi]').click(); return { st: G.Taxi.st, open: B.on }; };
  // the player walks up to the waiting taxi (put next to its back door) and taps 🚕 Get in
  window.BOARD = () => {
    const T = G.Taxi, c = T.car, u = c.units[0], p = G.Walk.p, D = G.Drive, [a, b] = D.seatAB(u, 2), [x, z] = D.world(u, a, Math.sign(b) * (u.wid / 2 + 1.5));
    p.x = x; p.z = z; p.y = c.y + 1; p.fly = false; RUN(() => true);
    const n = D.find(p); D.near = n; const lab = G.loc(D.btn() || '').replace(/<[^>]+>/g, '');   // (a string of the game is a key until it is shown: G.loc reads it)
    G.Walk.act('ride'); RUN(() => !D.tr, 5);
    return { n: n && n.n, lab, seat: G.Walk.seat, ride: G.Walk.ride === u, st: T.st };
  };
  // a car whose body has gone into the blocks (Drive.buried, soft blocks do not count; the taxi too: a car like any other): deeper than where
  // it last stood free of them (c._bp). A touch the outline had missed there, its points are a cell apart, is no way in: it may drive off along
  // it (Occ.leaves). That pose is kept until the car is free again, so one that creeps in goes past it. Blocks made around a car do not count
  window.BODY = (c, R, kind) => { if (!G.Town.loaded(c.x, c.z)) { c._bp = null; return; } const t = (q, leave) => G.Drive.buried(c, q[0], q[1], q[2], 1, leave), now = [c.x, c.z, c.yaw], p = c._bp;
    if (!t(now)) { c._bp = now; return; } if (!p) return; if (t(p)) { c._bp = null; return; }
    R.gz = (R.gz || 0) + 1; if (!t(now, p)) return;
    const o = R.bur[kind] || (R.bur[kind] = { n: 0, at: [] }); o.n++; if (o.at.length < 3) o.at.push([c.x | 0, c.z | 0, c.mode, +(c.v || 0).toFixed(1), 'from', ...p.map((v, i) => +(v - now[i]).toFixed(2)), 'at', ...G.Occ.at || []]); c._bp = null; };
  // the taxi on a road of the network with a corner of its body off the lanes (on the verge or the median): frames counted, where
  window.VERGE = (c, R) => { const T = G.Walk.w.T, on = (x, z) => { const q0 = T.q; T.q = 0; T.at(x, z); const k = T.rd, d = Math.abs(T.rdl || 0); T.q = q0; if (!k || !G.RD_CLS[k].ln) return -1; const C = G.RD_CLS[k]; return d <= C.w - 1.2 && !(C.md && d < C.md + .7) ? 1 : 0; };
    if (on(c.x, c.z) !== 1) return; const s = Math.sin(c.yaw), cs = Math.cos(c.yaw), hl = c.len / 2 * .8, hw = c.wid / 2 * .8;
    for (const [a, b] of [[hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw]]) if (on(c.x + s * a + cs * b, c.z + cs * a - s * b) === 0) { R.vg = (R.vg || 0) + 5; if (!R.vat) R.vat = [c.x | 0, c.z | 0, c.lo && +c.off.toFixed(1), c.rnd ? 'side' : '']; return; } };
  // the taxi's own move is checked right after it (Taxi.drive), against the blocks as they were then: what the guard against houses saw.
  // Blocks made later around a car that stands there (a house that comes in after the land) are counted apart (late)
  { const D0 = G.Taxi.drive; G.Taxi.drive = function (c, dt) { D0.call(this, c, dt); if (window.RD && G.Taxi.st === 3) BODY(c, window.RD, 'taxi'); }; }
  { const LV = G.Taxi.leave, DR = G.Taxi.drop; const why = k => { const R = window.RD, T = G.Taxi, c = T.car; if (R && T.st === 3 && !R.end3) R.end3 = { k, ride: !!G.Walk.ride, me: G.Walk.ride === T.unit(), dmg: c && c.dmg, burn: !!(c && c.burn), law: G.Law.st, at: c && [c.x | 0, c.z | 0], s: c && c.lg && c.lg.s | 0, L: c && c.lg && c.lg.l && c.lg.l.L | 0, tr: G.Drive.tr, stack: new Error().stack.split('\n').slice(2, 7).join(' | ') }; };
    G.Taxi.leave = function () { why('leave'); return LV.apply(this, arguments); }; G.Taxi.drop = function () { why('drop'); return DR.apply(this, arguments); };
    const EX = G.Drive.exit; G.Drive.exit = function () { const R = window.RD, T = G.Taxi; if (R && T.st === 3 && !R.ex3) R.ex3 = new Error().stack.split('\n').slice(2, 7).join(' | '); return EX.apply(this, arguments); }; }
  window.LATE = (c, R) => { const b = G.Town.loaded(c.x, c.z) && G.Taxi.core(c, c.x, c.z, c.yaw, c.y, c.tilt); if (b && c._lt === false) R.late = (R.late || 0) + 1; c._lt = b; };
  window.STAND = () => { const W = G.Walk, p = W.p, w = W.w, X = Math.floor(p.x), Y = Math.floor(p.y), Z = Math.floor(p.z), hit = W.hitTest(p.x, p.y, p.z); let what = ''; if (hit) { for (let dy = 0; dy < 8; dy++) for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const id = w.get(X + dx, Y + dy, Z + dz); if (id && w.solid(X + dx, Y + dy, Z + dz) && !what) what = 'block ' + id + ' at +' + dx + ',' + dy + ',' + dz; } if (!what) what = 'a car or a thing'; } return { x: p.x, y: p.y, z: p.z, hit, what, under: p.ground || w.solid(X, Y - 1, Z), below: w.get(X, Y - 1, Z) + '/' + w.get(X, Y - 2, Z) + ' y ' + p.y.toFixed(2) + ' fly ' + p.fly + ' swim ' + !!p.swim, ride: !!W.ride }; };
});
await page.evaluate(t => { window.TRACE = t; }, !!process.env.TRACE);   // TRACE=1: every 2 s of a ride (s, way length, x, z, v, J/M a manoeuvre, L.tq, off the way, blk, physics, its height, the height of the road at its place on the way)
let bad = 0; const other = [];
const fail = (name, f, info = '') => { if (f.length) bad++; console.log(`${f.length ? 'FAIL' : 'ok  '} ${name.padEnd(24)} ${info} ${f.join(', ')}`); };
const trip = async (name, x, z, reach = 60) => {
  const t0 = Date.now(); await page.evaluate(() => { G.Taxi.drop(); RUN(() => true); });
  const c = await page.evaluate((x, z) => CALL(x, z), x, z);
  if (c.st !== 1 || c.open) return fail(name, ['not called']);
  const w = await page.evaluate(() => { const n = RUN(() => G.Taxi.st !== 1, 90), T = G.Taxi, c = T.car, p = G.Walk.p; return { n, st: T.st, d: c ? Math.hypot(c.x - p.x, c.z - p.z) : -1, v: c ? c.v : -1 }; });
  if (w.st !== 2) return fail(name, ['taxi did not arrive (st ' + w.st + ')']);
  const b = await page.evaluate(() => BOARD());
  const f1 = [!(b.n >= 1) && 'no seat found', b.seat === 0 && 'at the wheel', !b.ride && 'not inside', b.st !== 3 && 'ride did not start', !/taxi/i.test(b.lab) && 'button: ' + b.lab].filter(Boolean);
  if (f1.length) return fail(name, f1, `came to ${w.d.toFixed(0)} cells`);
  // (the jump of a frame is measured within the steps of the test: between them the page's own frames run in real time, at whatever step)
  // the ride in pieces of a quarter of a second, with the page breathing in between (land comes from workers: a page that never yields never gets it)
  await page.evaluate(() => { const T = G.Taxi; window.RD = { bur: {}, px: T.car.x, pz: T.car.z, mj: 0, vm: 0, f: 0, h: {}, tr: TRACE ? [] : null }; });
  // as long as the ride goes on: a long way (the full way round a river, kilometres) takes a while where the land ahead comes in slowly, so
  // the trip ends only when the taxi has made no headway for two minutes (or after half an hour in all)
  for (let t1 = Date.now(), t0 = t1, dd = -1; Date.now() - t1 < 120000 && Date.now() - t0 < 1800000;) {
    { const d = await page.evaluate(() => G.Taxi.dd || 0); if (d > dd + 1) { dd = d; t1 = Date.now(); } }
    const st = await page.evaluate(() => { const T = G.Taxi, R = window.RD; if (T.car) { R.px = T.car.x; R.pz = T.car.z; } RUN(() => { const c = T.car; if (c && T.st === 3) { const P = c.lg && c.lg.l && c.lg.l.pts; if (P) R.end = P[P.length - 1]; R.f++; if (R.f % 60 === 0 && R.tr) { const L = c.lg, q = L && L.l && G.Navi.at(L.l, L.s); R.tr.push([R.f / 30 | 0, L && L.s | 0, L && L.l && L.l.L | 0, c.x | 0, c.z | 0, +(c.v || 0).toFixed(1), c.tj ? 'J' : c.tm ? 'M' : '', +(L && L.tq || 0).toFixed(1), q ? +((c.x - q.x) * Math.cos(q.yaw) - (c.z - q.z) * Math.sin(q.yaw)).toFixed(1) : null, c.blk || '', c.phy ? 1 : 0, Math.round(c.y), q ? Math.round(G.Ground.road(q.x, q.z)) : null]); } R.mj = Math.max(R.mj, Math.hypot(c.x - R.px, c.z - R.pz)); if (R.tr && Math.hypot(c.x - R.px, c.z - R.pz) > 5) R.tr.push(['jump', R.f, R.px | 0, R.pz | 0, c.x | 0, c.z | 0, c.phy ? 1 : 0, R.ph, c.tm ? 'M' : c.tj ? 'J' : '', c.pk > 0 ? 1 : 0, +(c.v || 0).toFixed(1), +(R.pv || 0).toFixed(1), +c.y.toFixed(1), +(R.py || 0).toFixed(1), c.lg && c.lg.s | 0, R.ls]); R.ph = c.phy ? 1 : 0; R.pv = c.v; R.py = c.y; R.ls = c.lg && c.lg.s | 0; R.vm = Math.max(R.vm, c.v); R.h[c.blk || '-'] = (R.h[c.blk || '-'] || 0) + 1; if (c.blk && c.blk !== 'land' && c.v < 1) { const q = c.bo, L = c.lg, A = L && L.l ? G.Navi.at(L.l, L.s + c.len / 2 + c.be) : { x: 0, z: 0 }; const bw = c.blk === 'wall' && c.wbk, W = G.Walk.w; R.why = { on: c.lg && c.lg.on, L: c.lg && c.lg.l ? c.lg.l.L | 0 : -1, bw: bw && [...bw, W.get(bw[0], bw[1], bw[2]), W.pm[W.get(bw[0], bw[1], bw[2])], W.occAt(bw[0], bw[1], bw[2])], blk: c.blk, be: c.be, s: L.s, at: [A.x | 0, A.z | 0], me: [c.x | 0, c.z | 0, c.y | 0, +c.yaw.toFixed(2)], q: q && { id: q.id, mode: q.mode, v: q.v, x: q.x | 0, z: q.z | 0, yaw: +(q.yaw || 0).toFixed(2), len: q.len, wid: q.wid, units: q.units && q.units.length, hid: q.hid } }; } } if (c) { R.px = c.x; R.pz = c.z; LATE(c, R); if (R.f % 5 === 0) VERGE(c, R); if (c.lg) { R.dt = Math.max(R.dt || 0, c.lg.dt || 0); R.rr = Math.max(R.rr || 0, c.lg.rr || 0); } if (R.f % 15 === 0) for (const q of G.Town.cars) if (q !== c && !q.hid && Math.abs(q.x - c.x) < 160 && Math.abs(q.z - c.z) < 160) BODY(q, R, q.mode); } return T.st === 0 || T.st === 5; }, .25); return T.st; });
    if (st === 0 || st === 5) break; await sleep(30);
  }
  if (process.env.TRACE) console.log(JSON.stringify(await page.evaluate(() => window.RD.tr)));
  const r = await page.evaluate((x, z) => { const T = G.Taxi, R = window.RD; if (R.why) R.why.rp = T.car && T.car.rp; let k = 0; RUN(() => ++k > 45, 30); const s = STAND(); return { late: R.late || 0, gz: R.gz || 0, e3: R.end3, x3: R.ex3, blocked: T.blocked, vg: R.vg || 0, vat: R.vat, bur: R.bur, dt: R.dt || 0, rr: R.rr || 0, n: R.f, mj: R.mj, vm: R.vm, f: R.f, h: JSON.stringify(R.h) + ' ' + JSON.stringify(R.why), st: T.st, ...s, d: (() => { const P = R.end; return P ? Math.hypot(s.x - P[0], s.z - P[1]) : Math.hypot(s.x - T.x, s.z - T.z); })(), dm: Math.hypot(s.x - x, s.z - z) }; }, x, z);
  const f = [!(r.st === 0 || r.st === 5) && 'still riding (st ' + r.st + ')', r.ride && 'still inside', r.hit && 'in a solid (' + r.what + ')', !r.under && 'nothing under (' + r.below + ')', r.d > reach && !r.blocked && 'far from the place', r.mj > 8 && 'the car jumped ' + r.mj.toFixed(0) + ' cells in a frame', r.bur.taxi && 'the taxi went into a house ' + JSON.stringify(r.bur.taxi)].filter(Boolean);
  if (Object.keys(r.bur).some(k => k !== 'taxi')) { other.push(name + ' ' + JSON.stringify(r.bur)); }
  if (process.env.SHOTWALL && /wall/.test(r.h)) {   // a look at what stopped it (debugging)
    await page.setViewport({ width: 900, height: 600 });
    await page.evaluate(() => { const R = window.RD, W = G.Walk, p = W.p, b = R.why && R.why.bw; if (b) { W.setZoom(1, true); p.yaw = Math.atan2(b[0] - p.x, b[2] - p.z); p.pitch = -.35; } });
    await sleep(15000); await page.screenshot({ path: `/tmp/wall-${name.replace(/\W+/g, '_')}.png` }); await page.setViewport({ width: 400, height: 300 });
  }
  if (r.blocked && !f.length) { console.log(`warn ${name.padEnd(24)} the way was blocked (${r.blocked}): let out ${r.d.toFixed(0)} before the stop ${r.h}`); return; }
  fail(name, f, `came ${w.d.toFixed(0)}, seat ${b.seat}, out ${r.d.toFixed(0)} from the stop on the street (${r.dm.toFixed(0)} from the mark), detours ${r.dt}, other ways ${r.rr}, touching for ${r.gz} steps, blocks made around it ${r.late}, off the lanes ${r.vg} frames ${JSON.stringify(r.vat || '')}, ${r.e3 ? 'ended ' + JSON.stringify(r.e3) + ' ' + (r.x3 || '') + ', ' : ''}ride ${(r.f / 30).toFixed(0)} s up to ${(r.vm / 5 * 3.6).toFixed(0)} km/h ${r.h}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
};
const pts = await page.evaluate(N => { const p = G.Walk.p, out = []; let s = 4242; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < N; i++) { const a = rnd() * 6.283, r = 400 + rnd() * 1400; out.push([Math.round(p.x + Math.cos(a) * r), Math.round(p.z + Math.sin(a) * r)]); } return out; }, N);
// 🚕 in the picker says how long: a time for the wait and the ride, and the game clock on arrival
{ const e = await page.evaluate(() => new Promise(res => { const p = G.Walk.p; G.Taxi.eta(p.x + 1500, p.z, (s, h) => res({ s, h })); setTimeout(() => res(null), 20000); (function k() { G.Navi.work(G.Walk.w); setTimeout(k, 10); })(); }));
  fail('time in the picker', [!e && 'no answer', e && !(e.s > 20 && e.s < 600) && 'seconds ' + (e && e.s), e && !(e.h >= 0 && e.h < 24) && 'hour ' + (e && e.h)].filter(Boolean), e ? `${e.s.toFixed(0)} s, arrives at ${e.h.toFixed(2)} h` : ''); }
// what BODY counts, on a car in the air beside a wall of blocks: creeping into it by the hair is a way in, driving off from a touch is none
await page.waitForFunction('G.Town.loaded(G.Walk.p.x, G.Walk.p.z)', { timeout: 0, polling: 500 });
{ const r = await page.evaluate(() => { const W = G.Walk, w = W.w, p = W.p, X = Math.floor(p.x), Z = Math.floor(p.z), Y = Math.floor(p.y) + 60, id = w.get(X, Math.floor(p.y) - 1, Z) || 1, out = {};
    const c = G.Town.build('car', X + .5, Z + .5, 0, { solo: 1, seed: 9 }), hl = c.len / 2, wz = Math.floor(c.z + hl) + 3; c.y = Y; for (const u of c.units) u.y = Y;
    for (let y = Y - 2; y < Y + 12; y++) for (let x = X - 12; x <= X + 12; x++) w.set(x, y, wz, id);
    const go = (z0, dz, n) => { const R = { bur: {} }; c._bp = null; c.z = z0; for (let i = 0; i < n; i++) { window.BODY(c, R, 'taxi'); c.z += dz; } return [R.bur.taxi ? R.bur.taxi.n : 0, R.gz || 0]; };
    out.creep = go(c.z, .04, 200); out.fast = go(wz - hl - 3, .6, 10); out.off = go(wz - hl - .1, -.04, 60);
    for (let y = Y - 2; y < Y + 12; y++) for (let x = X - 12; x <= X + 12; x++) w.set(x, y, wz, 0);
    return out; });
  fail('the measure', [!r.creep[0] && 'a car that creeps into a wall is not counted', !r.fast[0] && 'a car that drives into a wall is not counted', r.off[0] && 'a car that drives off from a wall is counted'].filter(Boolean), JSON.stringify(r)); }
if (process.env.MARK) { await trip('mark ' + process.env.MARK, ...process.env.MARK.split(',').map(Number)); await browser.close(); process.exit(bad ? 1 : 0); }   // MARK=x,z: that trip alone
const TOUR = process.env.TOUR || '', on = p => !process.env.OUT && (!TOUR || TOUR === p) || !!process.env.OUT && p === 'c';
for (const [x, z] of pts.filter((_, i) => on(i < 2 ? 'a' : 'b'))) await trip(`mark ${x},${z}`, x, z);   // OUT=1: only the steps from "get out on the way" on
if (process.env.ONE || TOUR === 'a') { await browser.close(); process.exit(bad ? 1 : 0); }
// a mark in the middle of the town: let out at the kerb nearest to it
if (on('b')) { const q = await page.evaluate(() => { const N = G.Town.net(); return N ? [Math.round(N.kx), Math.round(N.cz)] : null; }); if (q) await trip('town square', ...q); }
if (!on('c')) { await browser.close(); process.exit(bad ? 1 : 0); }
// get out on the way: the taxi pulls up first, then the doors open; it waits by the kerb as long as its driver's mood lets it, then drives off
// (well away from where it was called to: it took whoever got out there for one who had walked off, and came to them anew instead of waiting)
{ const p0 = await page.evaluate(() => { G.Taxi.drop(); return [G.Walk.p.x, G.Walk.p.z]; });
  await page.evaluate((x, z) => CALL(x, z), p0[0] + 3000, p0[1]); await page.evaluate(() => RUN(() => G.Taxi.st !== 1, 90));
  const b = await page.evaluate(() => BOARD());
  const r = await page.evaluate(async () => { window.RD = { bur: {}, h: {} }; const f0 = [G.Walk.ride.x, G.Walk.ride.z], far = () => !G.Taxi.car || G.Taxi.car.v > 30 && Math.hypot(G.Taxi.car.x - f0[0], G.Taxi.car.z - f0[1]) > 120;
    for (let i = 0; i < 400 && !far(); i++) { let n = 0; RUN(() => far() || ++n > 9, 5); await new Promise(r => setTimeout(r, 15)); }   // (in small steps: the land ahead comes from workers, and none of them answers inside one run. The taxi stood before land that was not there for as long as it lasted)
    const end = window.RD.end3, ex = window.RD.ex3; window.RD = null; if (!G.Taxi.car) console.log('ERR the ride ended: ' + JSON.stringify(end) + ' ' + ex); const v0 = G.Taxi.car ? G.Taxi.car.v : -1, st0 = G.Taxi.st; G.Walk.act('ride'); const halt = G.Drive.halt; RUN(() => !G.Walk.ride, 20); const st1 = G.Taxi.st, lim = G.Taxi.waitLimit; G.Taxi.t = (lim || 0) + 1; RUN(() => G.Taxi.st !== 2, 5); return { v0, st0, halt, st1, lim, v: G.Taxi.car ? G.Taxi.car.v : 0, st: G.Taxi.st, ...STAND() }; });
  fail('get out on the way', [b.st !== 3 && 'no ride', r.v0 < 0 && 'no taxi on the way (st ' + r.st0 + ')', !r.halt && 'did not pull up first', r.ride && 'still inside', (r.st1 !== 2 || !(r.lim > 0)) && 'the taxi does not wait by the kerb (st ' + r.st1 + ', wait ' + r.lim + ')', r.st !== 5 && r.st !== 0 && 'taxi did not leave when its wait was over (st ' + r.st + ')', r.hit && 'in a solid'].filter(Boolean), `at ${r.v0.toFixed(0)} cells/s`); }
// ✕ cancels a taxi on its way
{ const r = await page.evaluate(() => { const p = G.Walk.p; CALL(p.x - 2500, p.z + 300); RUN(() => G.Taxi.car && !G.Taxi.car.hid, 20); document.querySelector('#taxb [data-act=taxi-x]') && G.Walk.act('taxi-x'); return { st: G.Taxi.st }; });
  fail('cancel', [r.st !== 5 && r.st !== 0 && 'st ' + r.st].filter(Boolean)); await page.evaluate(() => { G.Taxi.drop(); }); }
// out on the water: walk a ray from the house until 120 cells of water in a row
const sea = await page.evaluate(() => { const p = G.Walk.p, T = G.Walk.w.T; for (const a of [0, 1.57, 3.14, 4.71, .78, 2.35, 3.93, 5.5]) { let run = 0; for (let r = 0; r < 30000; r += 4) { const x = Math.round(p.x + Math.cos(a) * r), z = Math.round(p.z + Math.sin(a) * r); run = G.Taxi.dry(T, x, z) ? 0 : run + 4; if (run >= 120) return [x, z]; } } return null; });
if (sea) await trip('on the water', ...sea); else console.log('skip: no water found around');
// the police are after the player: no taxi
{ const r = await page.evaluate(() => { const L = G.Law, T = G.Taxi, p = G.Walk.p, n = T.n; L.st = 1; const ok = T.call(p.x + 900, p.z); L.st = 0; return { ok, n: T.n - n }; });
  fail('wanted: refused', [(r.ok || r.n) && 'called'].filter(Boolean)); }
for (const o of other) console.log('note other cars into a house:', o);
console.log(bad ? `${bad} FAILED` : 'all passed');
await browser.close(); process.exit(bad ? 1 : 0);

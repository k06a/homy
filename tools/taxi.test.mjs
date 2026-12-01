// The taxi from a mark of the big map (src/game/79_taxi.js), checked in headless Chrome.
//   node tools/taxi.test.mjs              — one town world, N random marks around the house plus the edge cases
//   SEED=777 N=6 node tools/taxi.test.mjs
// Every trip goes through the real button (🚕 in the picker of the mark), the real frames of the walk (Walk.update + the land made around
// the player as Walk.draw does) and the real 🚕 Get in button. A trip passes when the taxi comes and stops near the player, the player gets a
// back seat (never the wheel), the taxi drives off with them, and they are let out standing (no wall, tree or car) near the mark.
// Edge cases: getting out on the way (the taxi pulls up first), ✕ cancels, a mark on the water (the nearest shore), the police (refused).
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261139), N = +(process.env.N || 5);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => console.log('[pageerror]', e.message)); page.on('console', m => { const t = m.text(); if (t.startsWith('ERR ')) console.log(t.slice(0, 1500)); });
await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, TOWN, SEED);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
await page.evaluate(() => {
  G.Law.harm = () => false;   // a test never offends anybody
  // the frames of the walk without drawing, until done() or max seconds of real time; returns the frames run
  window.RUN = (done, max = 60) => { const W = G.Walk, w = W.w, t0 = performance.now(); let n = 0; while (performance.now() - t0 < max * 1000) { try { W.update(1 / 30); } catch (e) { console.log('ERR ' + e.stack); throw e; } w.update(W.p.x, W.p.y, W.p.z, 60); n++; if (done()) break; } return n; };
  window.CALL = (x, z) => { const B = G.BigMap, w = G.Walk.w; B.open(); const i = G.Navi.add(w, x, z); B.edit(i); document.querySelector('#bmap [data-bm=taxi]').click(); return { st: G.Taxi.st, open: B.on }; };
  // the player walks up to the waiting taxi (put next to its back door) and taps 🚕 Get in
  window.BOARD = () => {
    const T = G.Taxi, c = T.car, u = c.units[0], p = G.Walk.p, D = G.Drive, [a, b] = D.seatAB(u, 2), [x, z] = D.world(u, a, Math.sign(b) * (u.wid / 2 + 1.5));
    p.x = x; p.z = z; p.y = c.y + 1; p.fly = false; RUN(() => true);
    const n = D.find(p); D.near = n; const lab = (D.btn() || '').replace(/<[^>]+>/g, '');
    G.Walk.act('ride'); RUN(() => !D.tr, 5);
    return { n: n && n.n, lab, seat: G.Walk.seat, ride: G.Walk.ride === u, st: T.st };
  };
  window.STAND = () => { const W = G.Walk, p = W.p, w = W.w, X = Math.floor(p.x), Y = Math.floor(p.y), Z = Math.floor(p.z), hit = W.hitTest(p.x, p.y, p.z); let what = ''; if (hit) { for (let dy = 0; dy < 8; dy++) for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const id = w.get(X + dx, Y + dy, Z + dz); if (id && w.solid(X + dx, Y + dy, Z + dz) && !what) what = 'block ' + id + ' at +' + dx + ',' + dy + ',' + dz; } if (!what) what = 'a car or a thing'; } return { x: p.x, y: p.y, z: p.z, hit, what, under: p.ground || w.solid(X, Y - 1, Z), below: w.get(X, Y - 1, Z) + '/' + w.get(X, Y - 2, Z) + ' y ' + p.y.toFixed(2) + ' fly ' + p.fly + ' swim ' + !!p.swim, ride: !!W.ride }; };
});
let bad = 0;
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
  // the ride in pieces of a quarter of a second, with the page breathing in between (land comes from workers: a page that never yields never gets it)
  await page.evaluate(() => { const T = G.Taxi; window.RD = { px: T.car.x, pz: T.car.z, mj: 0, vm: 0, f: 0, h: {} }; });
  for (const t1 = Date.now(); Date.now() - t1 < 400000;) {
    const st = await page.evaluate(() => { const T = G.Taxi, R = window.RD; RUN(() => { const c = T.car; if (c && T.st === 3) { const P = c.lg && c.lg.l && c.lg.l.pts; if (P) R.end = P[P.length - 1]; R.f++; R.mj = Math.max(R.mj, Math.hypot(c.x - R.px, c.z - R.pz)); R.vm = Math.max(R.vm, c.v); R.h[c.blk || '-'] = (R.h[c.blk || '-'] || 0) + 1; if (c.blk && c.blk !== 'land' && c.v < 1) { const q = c.bo, L = c.lg, A = L && L.l ? G.Navi.at(L.l, L.s + c.len / 2 + c.be) : { x: 0, z: 0 }; const bw = c.blk === 'wall' && c.bw, W = G.Walk.w; R.why = { on: c.lg && c.lg.on, L: c.lg && c.lg.l ? c.lg.l.L | 0 : -1, bw: bw && [...bw, W.get(bw[0], bw[1], bw[2]), W.occAt(bw[0], bw[1], bw[2])], blk: c.blk, be: c.be, s: L.s, at: [A.x | 0, A.z | 0], me: [c.x | 0, c.z | 0, c.y | 0, +c.yaw.toFixed(2)], q: q && { id: q.id, mode: q.mode, v: q.v, x: q.x | 0, z: q.z | 0, yaw: +(q.yaw || 0).toFixed(2), len: q.len, wid: q.wid, units: q.units && q.units.length, hid: q.hid } }; } } if (c) { R.px = c.x; R.pz = c.z; } return T.st === 0 || T.st === 5; }, .25); return T.st; });
    if (st === 0 || st === 5) break; await sleep(30);
  }
  const r = await page.evaluate((x, z) => { const T = G.Taxi, R = window.RD; if (R.why) R.why.rp = T.car && T.car.rp; let k = 0; RUN(() => ++k > 45, 30); const s = STAND(); return { blocked: T.blocked, n: R.f, mj: R.mj, vm: R.vm, f: R.f, h: JSON.stringify(R.h) + ' ' + JSON.stringify(R.why), st: T.st, ...s, d: (() => { const P = R.end; return P ? Math.hypot(s.x - P[0], s.z - P[1]) : Math.hypot(s.x - T.x, s.z - T.z); })(), dm: Math.hypot(s.x - x, s.z - z) }; }, x, z);
  const f = [!(r.st === 0 || r.st === 5) && 'still riding (st ' + r.st + ')', r.ride && 'still inside', r.hit && 'in a solid (' + r.what + ')', !r.under && 'nothing under (' + r.below + ')', r.d > reach && !r.blocked && 'far from the place', r.mj > 8 && 'the car jumped ' + r.mj.toFixed(0) + ' cells in a frame'].filter(Boolean);
  if (process.env.SHOTWALL && /wall/.test(r.h)) {   // a look at what stopped it (debugging)
    await page.setViewport({ width: 900, height: 600 });
    await page.evaluate(() => { const R = window.RD, W = G.Walk, p = W.p, b = R.why && R.why.bw; if (b) { W.setZoom(1, true); p.yaw = Math.atan2(b[0] - p.x, b[2] - p.z); p.pitch = -.35; } });
    await sleep(15000); await page.screenshot({ path: `/tmp/wall-${name.replace(/\W+/g, '_')}.png` }); await page.setViewport({ width: 400, height: 300 });
  }
  if (r.blocked && !f.length) { console.log(`warn ${name.padEnd(24)} the way was blocked (${r.blocked}): let out ${r.d.toFixed(0)} before the stop ${r.h}`); return; }
  fail(name, f, `came ${w.d.toFixed(0)}, seat ${b.seat}, out ${r.d.toFixed(0)} from the stop on the street (${r.dm.toFixed(0)} from the mark), ride ${(r.f / 30).toFixed(0)} s up to ${(r.vm / 5 * 3.6).toFixed(0)} km/h ${r.h}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
};
const pts = await page.evaluate(N => { const p = G.Walk.p, out = []; let s = 4242; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < N; i++) { const a = rnd() * 6.283, r = 400 + rnd() * 1400; out.push([Math.round(p.x + Math.cos(a) * r), Math.round(p.z + Math.sin(a) * r)]); } return out; }, N);
// 🚕 in the picker says how long: a time for the wait and the ride, and the game clock on arrival
{ const e = await page.evaluate(() => new Promise(res => { const p = G.Walk.p; G.Taxi.eta(p.x + 1500, p.z, (s, h) => res({ s, h })); setTimeout(() => res(null), 20000); (function k() { G.Navi.work(G.Walk.w); setTimeout(k, 10); })(); }));
  fail('time in the picker', [!e && 'no answer', e && !(e.s > 20 && e.s < 600) && 'seconds ' + (e && e.s), e && !(e.h >= 0 && e.h < 24) && 'hour ' + (e && e.h)].filter(Boolean), e ? `${e.s.toFixed(0)} s, arrives at ${e.h.toFixed(2)} h` : ''); }
for (const [x, z] of pts) await trip(`mark ${x},${z}`, x, z);
// a mark in the middle of the town: let out at the kerb nearest to it
{ const q = await page.evaluate(() => { const N = G.Town.net(); return N ? [Math.round(N.kx), Math.round(N.cz)] : null; }); if (q) await trip('town square', ...q); }
// get out on the way: the taxi pulls up first, then the doors open; it drives off
{ const p0 = await page.evaluate(() => { G.Taxi.drop(); return [G.Walk.p.x, G.Walk.p.z]; });
  await page.evaluate((x, z) => CALL(x, z), p0[0] + 3000, p0[1]); await page.evaluate(() => RUN(() => G.Taxi.st !== 1, 90));
  const b = await page.evaluate(() => BOARD());
  const r = await page.evaluate(() => { RUN(() => G.Taxi.car && G.Taxi.car.v > 30, 20); const v0 = G.Taxi.car.v; G.Walk.act('ride'); const halt = G.Drive.halt; RUN(() => !G.Walk.ride, 20); return { v0, halt, v: G.Taxi.car ? G.Taxi.car.v : 0, st: G.Taxi.st, ...STAND() }; });
  fail('get out on the way', [b.st !== 3 && 'no ride', !r.halt && 'did not pull up first', r.ride && 'still inside', r.st !== 5 && 'taxi did not leave (st ' + r.st + ')', r.hit && 'in a solid'].filter(Boolean), `at ${r.v0.toFixed(0)} cells/s`); }
// ✕ cancels a taxi on its way
{ const r = await page.evaluate(() => { const p = G.Walk.p; CALL(p.x - 2500, p.z + 300); RUN(() => G.Taxi.car && !G.Taxi.car.hid, 20); document.querySelector('#taxb [data-act=taxi-x]') && G.Walk.act('taxi-x'); return { st: G.Taxi.st }; });
  fail('cancel', [r.st !== 5 && r.st !== 0 && 'st ' + r.st].filter(Boolean)); await page.evaluate(() => { G.Taxi.drop(); }); }
// out on the water: walk a ray from the house until 120 cells of water in a row
const sea = await page.evaluate(() => { const p = G.Walk.p, T = G.Walk.w.T; for (const a of [0, 1.57, 3.14, 4.71, .78, 2.35, 3.93, 5.5]) { let run = 0; for (let r = 0; r < 30000; r += 4) { const x = Math.round(p.x + Math.cos(a) * r), z = Math.round(p.z + Math.sin(a) * r); run = G.Taxi.dry(T, x, z) ? 0 : run + 4; if (run >= 120) return [x, z]; } } return null; });
if (sea) await trip('on the water', ...sea); else console.log('skip: no water found around');
// the police are after the player: no taxi
{ const r = await page.evaluate(() => { const L = G.Law, T = G.Taxi, p = G.Walk.p, n = T.n; L.st = 1; const ok = T.call(p.x + 900, p.z); L.st = 0; return { ok, n: T.n - n }; });
  fail('wanted: refused', [(r.ok || r.n) && 'called'].filter(Boolean)); }
console.log(bad ? `${bad} FAILED` : 'all passed');
await browser.close(); process.exit(bad ? 1 : 0);

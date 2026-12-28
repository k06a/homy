// A long ride in the taxi (src/game/79_taxi.js), measured: does it get on for ten minutes in a row, and what holds it when it does not.
//   node tools/taxi.ride.mjs                      — ten minutes of the game from the house of a town world, from settlement to settlement
//   SEED=777 MIN=10 HTML=/path/index.html node tools/taxi.ride.mjs
//   AT=x,z,yaw TO=x,z: one place again: the ride starts there and goes to TO first
//   TRACE=1: a line of the car every 5 s · JSON=file: the whole record
// The player calls the taxi by the button of a mark, gets in at the back and rides. Nothing is drawn; land comes from the workers of the
// game and other cars live as they do for a player. FAST=4: up to four seconds of the game in one of the clock. When the taxi arrives before
// the time is up it is given the next place, as a player does who taps another mark from the back seat.
// Every halt of a second or more is written down: where, how long, what Town.ahead gave as its cause, who stood ahead and what held that one.
// A ride is without a jam when no halt is longer than STUCK (20 s), the driver never gives up, and the car never jumps.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), env = process.env;
const SEED = +(env.SEED || 20261139), MIN = +(env.MIN || 10), STUCK = +(env.STUCK || 20), FAST = env.FAST == null ? 4 : +env.FAST;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=640,400'] });
const page = await browser.newPage(); await undrawn(page); await page.setViewport({ width: 640, height: 400 });
page.on('pageerror', e => console.log('[pageerror]', e.message)); page.on('console', m => { const t = m.text(); if (/^(ERR|LOG) /.test(t)) console.log(t.slice(0, 1500)); });
await page.goto('file://' + (env.HTML || path.join(ROOT, 'index.html'))); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P); G.UIStart.setSeed(seed); }, TOWN, SEED);
await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(8000);
await page.evaluate(seed => {
  const T = G.Taxi, R = window.RR = { t: 0, d: 0, halts: [], h: null, legs: [], jump: 0, ends: [], tr: [], back: 0, wait: 0, rr: 0, dt: 0, man: 0, real: 0, been: [], blk: {} };
  const who = q => q && q.x != null ? { id: q.id, m: q.mode, k: q.kind || (q.units && q.units[0] && q.units[0].id), v: +(q.v || 0).toFixed(1), at: [q.x | 0, q.z | 0], y: q.y | 0, blk: q.blk, pk: q.pk, yaw: +(q.yaw || 0).toFixed(2), ld: q.ld && q.ld.mode, wq: q.wq && [q.wq.x | 0, q.wq.z | 0], cwt: q.cwt && [q.cwt.x | 0, q.cwt.z | 0], rest: q.rest, st: q.st, fol: !!q.fol } : null;
  window.WHO = who;
  const D0 = T.drive; let px = 0, pz = 0, pr = 0, nt = 0;
  T.drive = function (c, dt) {
    D0.call(this, c, dt); if (c !== T.car || T.st !== 3 || !(dt > 0)) { px = 0; return; }
    const L = c.lg, n = performance.now(); R.t += dt; if (pr) R.real += Math.min(2, (n - pr) / 1000); pr = n;
    if (px) { const j = Math.hypot(c.x - px, c.z - pz); R.d += j; if (j > Math.abs(c.v || 0) * dt * 2 + 4) R.jump++, R.tr.push(['JUMP', +R.t.toFixed(1), +j.toFixed(1), c.x | 0, c.z | 0]); } px = c.x; pz = c.z;
    if ((c.v || 0) < -.3) R.back += dt; if (c.tm || c.tj) R.man += dt;
    const slow = Math.abs(c.v || 0) < 1; const b = c.tm ? 'turning' : c.tj ? 'planning a turn' : L && L.rq ? 'looking for a way' : !L || !L.l ? 'no way yet' : c.hme ? 'me' : c.blk || (c.cwt ? 'gives way' : '-');
    if (slow) R.wait += dt;
    if (slow && !R.h) R.h = { t0: R.t, at: [c.x | 0, c.y | 0, c.z | 0], why: {}, s: L && L.s | 0, L: L && L.l && L.l.L | 0 };
    if (R.h) { const h = R.h; h.why[b] = (h.why[b] || 0) + dt; if (R.t - h.t0 > 3 && !h.bo) { h.bo = who(c.bo); h.cwt = who(c.cwt); h.wq = c.wq && { k: c.wq.kind || c.wq.role || (c.wq.who && 'person'), act: c.wq.act && (c.wq.act.k || c.wq.act), at: [c.wq.x | 0, c.wq.z | 0], v: +Math.hypot(c.wq.vx || 0, c.wq.vz || 0).toFixed(1) }; h.wbk = c.wbk; h.be = c.be; }
      // a halt is over when the car has got 12 cells from it (a car that hitches on by a hair stands in the same jam)
      if (Math.hypot(c.x - h.at[0], c.z - h.at[2]) > 12) { h.d = +(R.t - h.t0).toFixed(1); if (h.d >= 1) R.halts.push(h); R.h = null; } }
    R.blk[b] = (R.blk[b] || 0) + dt;
    if (R.t > nt) { nt = R.t + 5; R.tr.push([+R.t.toFixed(0), c.x | 0, c.y | 0, c.z | 0, +(c.v || 0).toFixed(0), L && L.s | 0, L && L.l && L.l.L | 0, b, c.stk && +c.stk.toFixed(1), c.phy ? 1 : 0]); }
  };
  const wrap = (k, f) => { const o = T[k]; T[k] = function (...a) { f(...a); return o.apply(this, a); }; };
  wrap('arrived', k => { if (k === 'go') R.ends.push({ t: +R.t.toFixed(0), blocked: T.blocked, at: [T.car.x | 0, T.car.z | 0], to: [T.x, T.z] }); });
  wrap('reroute', () => { if (T.st === 3) { R.rr++; R.tr.push(['REROUTE', +R.t.toFixed(1), T.car.x | 0, T.car.z | 0, JSON.stringify(T.car.wbk)]); } });
  wrap('detour', () => { if (T.st === 3) R.dt++; });
  for (const k of ['leave', 'drop']) wrap(k, () => { if (T.st === 3) R.tr.push([k.toUpperCase(), +R.t.toFixed(1), new Error().stack.split('\n').slice(2, 6).join('|')]); });
  // the next place: a settlement on ahead, far enough for the ride to run through roads and towns (the rule of the endless ride)
  window.NEXT = () => { const p = T.car || G.Walk.p, w = G.Walk.w, T0 = w.T, S = [], cx = Math.floor(p.x / 1600), cz = Math.floor(p.z / 1600); for (let z = cz - 4; z <= cz + 4; z++) for (let x = cx - 4; x <= cx + 4; x++) { const s = G.Settle.cell(T0, x, z).s; if (s && s.kind) S.push(s); }
    const s = G.Cruise.pick(S, p.x, p.z, T.car ? T.car.yaw : 0, R.been, seed)[0]; if (!s) return null; R.been.push(G.Cruise.key(s)); return { x: s.x, z: s.z, kind: s.kind, d: Math.hypot(s.x - p.x, s.z - p.z) | 0 }; };
}, SEED);
const have = await page.evaluate(() => ({ s: !!G.Settle, c: !!G.Cruise, day: G.Walk.dayT, dl: G.DAY_LEN }));
if (!have.s || !have.c) { console.log('the page does not show what the ride needs', have); await browser.close(); process.exit(2); }
const AT = env.AT && env.AT.split(',').map(Number), TO = env.TO && env.TO.split(',').map(Number);
if (AT) { await page.evaluate(([x, z]) => { const p = G.Walk.p; p.x = x; p.z = z + 14; p.y = G.Walk.w.T.at(x, z) + 40; p.fly = true; }, AT); await page.waitForFunction(([x, z]) => G.Town.loaded(x, z) && G.Town.loaded(x + 60, z) && G.Town.loaded(x - 60, z), { timeout: 0, polling: 500 }, AT); await sleep(6000);
  await page.evaluate(([x, z]) => { const s = G.Occ.stand(x, G.Walk.w.T.at(x, z + 14) + 2, z + 14, 12), p = G.Walk.p; p.fly = false; if (s) { p.x = s.x ?? s[0]; p.y = s.y ?? s[1]; p.z = s.z ?? s[2]; } }, AT); }
const go = await page.evaluate(TO => { const n = TO ? { x: TO[0], z: TO[1] } : NEXT(); if (!n) return null; const B = G.BigMap, w = G.Walk.w; B.open(); const i = G.Navi.add(w, Math.round(n.x), Math.round(n.z)); B.edit(i); document.querySelector('#bmap [data-bm=taxi]').click(); return { ...n, st: G.Taxi.st }; }, TO);
console.log('seed', SEED, 'to', JSON.stringify(go), JSON.stringify(have));
if (!go || go.st !== 1) { console.log('no taxi came'); await browser.close(); process.exit(1); }
await page.waitForFunction('G.Taxi.st !== 1', { timeout: 300000, polling: 200 }).catch(() => {});
if (await page.evaluate(() => G.Taxi.st) !== 2) { console.log('the taxi did not arrive'); await browser.close(); process.exit(1); }
await page.evaluate(() => { const T = G.Taxi, c = T.car, u = c.units[0], p = G.Walk.p, D = G.Drive, [a, b] = D.seatAB(u, 2), [x, z] = D.world(u, a, Math.sign(b) * (u.wid / 2 + 1.5)); p.x = x; p.z = z; p.y = c.y + 1; p.fly = false; const n = D.find(p); D.near = n; G.Walk.act('ride'); });
await page.waitForFunction('G.Taxi.st === 3', { timeout: 30000, polling: 100 }).catch(() => {});
if (AT) await page.evaluate(([x, z, yaw], [tx, tz]) => { const c = G.Taxi.car; c.x = x; c.z = z; c.yaw = yaw; c.v = 0; G.Kin.sync(c, false); G.Town.place(c, 0); G.Taxi.call(tx, tz); }, AT, TO);
// the frames of the walk without the renderer from here on: steps of 1/30 s of the game, as fast as the machine goes but no faster than FAST
// times the clock (land comes from workers, and they answer only between the steps). FAST=0: the page runs by its own frames, in real time
await page.evaluate(FAST => { if (!FAST) return; window.requestAnimationFrame = () => 0; const W = G.Walk, w = W.w, t0 = performance.now(); let n = 0; window.OFF = 0;
  const go = () => { if (window.OFF) return; const t1 = performance.now(); while (performance.now() - t1 < 40 && n / 30 < (performance.now() - t0) / 1000 * FAST) { n++; try { W.update(1 / 30); } catch (e) { console.log('ERR ' + e.stack); window.OFF = 1; return; } w.update(W.p.x, W.p.y, W.p.z, 8); } setTimeout(go, 0); }; go(); }, FAST);
let shot = 0, calls = 0, gave = 0, said = 0; const T1 = Date.now();
for (;;) {
  const s = await page.evaluate(() => { const T = G.Taxi, c = T.car, R = window.RR; return { st: T.st, t: R.t, h: R.h && R.t - R.h.t0, blocked: T.blocked, ride: !!G.Walk.ride, at: c && [c.x | 0, c.z | 0] }; });
  if (s.t >= MIN * 60) break; if (Date.now() - T1 > MIN * 60000 * 6) { console.log('out of real time'); break; }
  if (s.st === 4 || s.st === 3 && s.blocked) { if (s.blocked) gave++; if (++calls > 40) break; const n = await page.evaluate(() => { const n = NEXT(); if (!n) return null; n.ok = G.Taxi.call(n.x, n.z); return n; }); console.log(`  ${s.t.toFixed(0)} s: ${s.blocked ? 'GAVE UP (' + s.blocked + ')' : 'arrived'} at ${s.at}, on to ${JSON.stringify(n)}`); if (!n) break; }
  else if (s.st !== 3) { console.log('the ride ended, st', s.st, JSON.stringify(s)); break; }
  if (s.h > STUCK && !shot) { shot = 1; const q = await page.evaluate(() => { const c = G.Taxi.car, L = c.lg, near = G.Town.cars.filter(o => o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 120).map(o => ({ d: Math.hypot(o.x - c.x, o.z - c.z) | 0, ...WHO(o) })).sort((a, b) => a.d - b.d).slice(0, 14); return { me: WHO(c), bo: WHO(c.bo), be: c.be, stk: c.stk, stl: c.stl, wbk: c.wbk, edgeT: c.edgeT, tg: c.tg, near, way: L && L.l && [0, 10, 20, 30, 40, 60].map(d => { const a = G.Navi.at(L.l, L.s + d); return [a.x | 0, a.z | 0, +a.yaw.toFixed(2)]; }) }; }); console.log('STUCK', s.t.toFixed(0), JSON.stringify(q)); if (env.SHOT) await page.evaluate(() => 0); }
  if (s.h == null) shot = 0;
  if (env.TRACE && s.t > said + 30) { said = s.t; console.log(`  … ${s.t.toFixed(0)} s of the game in ${((Date.now() - T1) / 1000).toFixed(0)} s, at ${s.at}`); }
  await sleep(150);
}
const R = await page.evaluate(() => { const R = window.RR; if (R.h) { R.h.d = +(R.t - R.h.t0).toFixed(1); R.h.open = 1; if (R.h.d >= 1) R.halts.push(R.h); } return R; });
if (env.TRACE) for (const l of R.tr) console.log('  ', JSON.stringify(l)); else for (const l of R.tr) if (typeof l[0] === 'string') console.log('  ', JSON.stringify(l));
const fix = o => JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +v.toFixed(1)])));
for (const h of R.halts.filter(h => h.d >= 5)) console.log(`   halt ${h.d} s at ${h.t0.toFixed(0)} s, ${h.at}, ${fix(h.why)} ahead ${JSON.stringify(h.bo)} ${h.cwt ? 'gives way to ' + JSON.stringify(h.cwt) : ''} ${h.wq ? 'waits for ' + JSON.stringify(h.wq) : ''} ${h.wbk ? 'block ' + h.wbk : ''}`);
const top = Math.max(0, ...R.halts.map(h => h.d)), jam = R.halts.filter(h => h.d > STUCK).length, ok = !jam && !gave && !R.jump && R.t >= MIN * 60;
console.log(`${ok ? 'ok  ' : 'FAIL'} seed ${SEED}: ${(R.t / 60).toFixed(1)} min, ${(R.d / 5000).toFixed(1)} km (${(R.d / R.t * .72).toFixed(0)} km/h), stood ${(R.wait / R.t * 100).toFixed(0)} %, halts ${R.halts.length}, longest ${top} s, over ${STUCK} s: ${jam}, gave up ${gave}, arrived ${R.ends.filter(e => !e.blocked).length}, other ways ${R.rr}, detours ${R.dt}, turning ${R.man.toFixed(0)} s, back ${R.back.toFixed(0)} s, jumps ${R.jump}; game/real ${(R.t / R.real).toFixed(2)}; by cause ${fix(R.blk)}`);
if (env.JSON) fs.writeFileSync(env.JSON, JSON.stringify(R));
await browser.close(); process.exit(ok ? 0 : 1);

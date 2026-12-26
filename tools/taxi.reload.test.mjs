// A taxi trip survives a reload or a game update (Ent 'taxi', src/game/79_taxi.js), checked in headless Chrome.
//   node tools/taxi.reload.test.mjs
// The ride starts, then the state goes through the real store (Ent.pack → JSON → Ent.load, the columns and their rounding included) while
// the world is reset as a reload resets it; the car must come back where it was, with the player on the same back seat, and drive on to
// the same place. Then the same with a taxi on its way (it comes back and comes on) and a save of an older build (no taxi: nothing breaks).
// And no taxi to the police station (the jail) or from its cell.
// On seed 20261139 the ride is on the bridge of the home street when it is saved: before build 359 the car came back under the deck (Law.ground
// looked from the river bed), saw walls all round, backed up to the kerb and let the player out; now the row keeps its height (cy).
// Earlier notes of the trip test follow:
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
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEED = +(process.env.SEED || 20261139), N = +(process.env.N || 5);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await undrawn(page); await page.setViewport({ width: 400, height: 300 });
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
await page.evaluate(() => {
  // a reload as Walk.enter does one: the player out of any car, the cars of the town and the taxi forgotten, then the saved rows loaded
  window.RELOAD = (old) => { const W = G.Walk, w = W.w, E = G.Ent, d = JSON.parse(JSON.stringify(E.pack(w))); if (old) delete d.k.taxi;
    if (W.ride) G.Drive.exit(true); const T = G.Taxi, c = T.car; T.car = null; T.st = 0; if (c) { const i = G.Town.cars.indexOf(c); if (i >= 0) G.Town.cars.splice(i, 1); } T.reset();
    if (!T.restore0) { T.restore0 = T.restore; T.restore = function (p) { const ok = this.restore0(p); if (ok) window.RST = SNAP(); return ok; }; } window.RST = null;
    const K = E.kinds.taxi; K.load(E.rows(d.k.taxi), d.k.taxi ? d.k.taxi.v : 0, w); return { pend: !!T.pend, row: d.k.taxi ? E.rows(d.k.taxi)[0] : null }; };
  window.SNAP = () => { const T = G.Taxi, c = T.car, W = G.Walk, L = c && c.lg; return { st: T.st, x: T.x, z: T.z, cx: c ? c.x : 0, cz: c ? c.z : 0, yaw: c ? c.yaw : 0, seat: W.seat, ride: !!(c && W.ride === c.units[0]), k: L && L.k, s: L ? L.s : 0, L: L && L.l ? L.l.L : 0, v: c ? c.v : 0, pend: !!T.pend }; };
});
const steps = async (done, max) => { for (const t1 = Date.now(); Date.now() - t1 < max * 1000;) { if (await page.evaluate(`(() => { RUN(() => false, .25); return !!(${done}) })()`)) return true; await sleep(30); } return false; };
const p0 = await page.evaluate(() => [G.Walk.p.x, G.Walk.p.z]);
// 1. in the ride
{ await page.evaluate(() => CALL(1650, -10));   // (a mark the trip test reaches on this seed)
  await steps('G.Taxi.st !== 1', 120); const b = await page.evaluate(() => BOARD());
  await steps('G.Taxi.car && G.Taxi.car.lg && G.Taxi.car.lg.s > 120', 200);
  const [a, rl] = await page.evaluate(() => [SNAP(), RELOAD()]);   // (in one go: the game draws frames of its own between two evaluates)
  const back = await steps('!G.Taxi.pend', 60); const r = await page.evaluate(() => window.RST || SNAP());
  await steps('G.Taxi.car && G.Taxi.car.lg && G.Taxi.car.lg.l && G.Taxi.car.lg.s > ' + (a.s + 40), 60); const m = await page.evaluate(() => SNAP()), pill = await page.evaluate(() => { G.Taxi.ui(); const e = document.querySelector('#taxb span'); return e ? G.loc(e.textContent) : ''; });
  if (process.env.DBG) console.log(JSON.stringify(await page.evaluate(() => { const c = G.Taxi.car, b = c && c.wbk, w = G.Walk.w; if (!b) return null; const out = []; for (let y = b[1] - 5; y <= b[1] + 4; y++) { const id = w.get(b[0], y, b[2]); out.push([y, id, id && w.pm[id], G.MAT && Object.keys(G.MAT).find(k => G.MAT[k] === w.pm[id])]); } return { bw: b, gy: c.y, out, lamp: JSON.stringify(G.Town.cars.filter(q => Math.hypot(q.x - b[0], q.z - b[2]) < 12).map(q => [q.kind, q.x | 0, q.z | 0])) }; })));
  fail('reload in the ride', [b.st !== 3 && 'no ride before', !rl.pend && 'nothing saved', !back && 'not restored', r.st !== 3 && 'stage ' + r.st, !r.ride && 'not inside', r.seat !== a.seat && `seat ${r.seat} (was ${a.seat})`, Math.hypot(r.cx - a.cx, r.cz - a.cz) > 2 && 'car moved ' + Math.hypot(r.cx - a.cx, r.cz - a.cz).toFixed(1) + ` (${a.cx.toFixed(1)},${a.cz.toFixed(1)} → ${r.cx.toFixed(1)},${r.cz.toFixed(1)})`,
    (r.x !== a.x || r.z !== a.z) && 'another place', !/⏱\d+:\d\d · /.test(pill) && 'top line: ' + pill, m.k !== 'go' && 'not driving on', !(m.s > a.s + 40) && 'did not move on', Math.abs(m.L - a.L) > 20 && `another way: ${m.L.toFixed(0)} long (was ${a.L.toFixed(0)})`, !(m.s >= a.s) && `went back to ${m.s.toFixed(0)} (was ${a.s.toFixed(0)})`].filter(Boolean),
    `at ${a.s.toFixed(0)} of ${a.L.toFixed(0)}, seat ${a.seat}, top line ${pill}, row ${JSON.stringify(rl.row)}`); }
// 2. on its way to the player
{ await page.evaluate(() => { G.Taxi.drop(); if (G.Walk.ride) G.Drive.exit(true); }); await steps('true', 1);
  await page.evaluate((x, z) => CALL(x, z), p0[0] - 1500, p0[1]); await steps('G.Taxi.car && !G.Taxi.car.hid && G.Taxi.car.lg && G.Taxi.car.lg.s > 30', 60);
  const [a, rl] = await page.evaluate(() => [SNAP(), RELOAD()]), back = await steps('!G.Taxi.pend', 60), r = await page.evaluate(() => window.RST || SNAP());
  const came = await steps('G.Taxi.st === 2', 120);
  fail('reload while it comes', [!rl.pend && 'nothing saved', !back && 'not restored', r.st !== 1 && 'stage ' + r.st, Math.hypot(r.cx - a.cx, r.cz - a.cz) > 2 && 'car moved ' + Math.hypot(r.cx - a.cx, r.cz - a.cz).toFixed(1), !came && 'never came'].filter(Boolean)); }
// 3. a save of an older build: no taxi row, nothing breaks, no taxi
{ const rl = await page.evaluate(() => RELOAD(true)); await steps('true', 1); const r = await page.evaluate(() => SNAP());
  fail('older save', [rl.pend && 'a taxi from nowhere', r.st !== 0 && 'stage ' + r.st].filter(Boolean)); }
// 4. no taxi to the jail (a mark at the police station) nor from a cell
{ const r = await page.evaluate(() => { const p = G.Walk.p, S = G.Law.station(p.x, p.z); if (!S) return null; G.Taxi.drop(); const ok = G.Taxi.call(S.sh.x, S.sh.z), st0 = G.Taxi.st; const L = G.Law, s0 = L.st; L.st = 4; const why = G.loc(G.Taxi.why()); L.st = s0; return { ok, st0, why }; });
  fail('no taxi to jail', [!r && 'no station', r && r.ok && 'a taxi to the station', r && !/cell/.test(r.why) && 'from the cell: ' + (r && r.why)].filter(Boolean), r ? r.why : ''); }
await browser.close(); console.log(bad ? `${bad} failed` : 'all ok'); process.exit(bad ? 1 : 0);

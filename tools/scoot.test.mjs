// A second rider on a scooter (74_town.js stand places on a deck, 78_drive.js cede / leave, 81_net.js crewNow / crewOf): node tools/scoot.test.mjs
// Anton: the scooter rider must not jump off but stand behind the player as a second rider until the player leaves. For a kick scooter
// and an electric one: the player takes the deck, its rider steps back to the rear of the deck (not off it), holds on with both hands,
// rides along leaning with the scooter in a turn; another player's screen gets the same person on the same place (their looks travel
// with the vehicle); when the player gets off, the rider takes the bar again and drives away. Env: SHOTS=dir for pictures, PAGE.
import './chrome.mjs';   // Chrome as shipped in cloud containers
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms)), SHOTS = process.env.SHOTS; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const P0 = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 0 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
let fail = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) fail++; };
try {
  const page = await (await browser.createBrowserContext()).newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 640, height: 480, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P0)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`);
  await until('!!G.Walk.w && !!G.Walk.hud && G.Town.ready()', 'the world'); await sleep(3000);
  // helpers in the page: a scooter of the street with its rider parked by the house, the player gets on it; n frames with the joystick held
  await page.evaluate(() => {
    window.scoot = (want, x, z, yaw) => {
      const W = G.Walk, p = W.p, T = G.Town; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (p.fly) W.act('fly'); if (W.tp) W.act('tp'); W.night = false; T.carT = 1e9; T.routeT = 1e9; T.cars.length = 0;
      let c = null; for (let s = 1; s < 200 && !c; s++) { const q = T.build('scoot', x, z, yaw, { solo: 1, seed: s * 7919 }); if (q && q.id === want) c = q; }
      T.cars.push(c); const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(W.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0; T.place(c, 0);
      Object.assign(p, { x: x + 2, y: c.y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = c; return c;
    };
    window.go = (n, thr, st) => { const W = G.Walk; G.Drive.tank = 1, W.joy = [st || 0, thr == null ? -1 : thr]; for (let i = 0; i < n; i++) W.update(1 / 60); G.Drive.tank = 1, W.joy = [0, 0]; return HC.v; };
    return 1;
  });
  for (const id of ['kick_scooter', 'escooter']) {
    // 1. the player takes the deck: its rider steps back to the rear of it and holds on, nobody waits by the road
    const a = await page.evaluate(id => {
      const c = scoot(id, -40, -13.5, Math.PI / 2), o = c.occ[0], lk = JSON.stringify(o.lk), v = c.veh;
      G.Drive.enter({ u: c, n: 0 }); G.Drive.end();
      return { lk: !!o.lk, you: c.occ[0] === 'you' && G.Walk.ride === c, crew: c.crew.length, aboard: c.crew.includes(o), st: o.st, sto: c.sto[0] === o, back: o.back, out: (c.out || []).length, legs: o.inst.legs, arms: o.inst.arms, sy: o.sy, deck: v.st / 4, sz: o.sz, seat: (v.seats[0][1] - c.it.model.size[2] / 2) / 4, look: lk };
    }, id);
    ok(a.lk && a.you, `${id}: the player is on the deck`);
    ok(a.aboard && a.crew === 1 && a.out === 0, `${id}: the rider stays aboard (crew ${a.crew}, waiting outside ${a.out})`);
    ok(a.st === 0 && a.sto && a.back === 0, `${id}: the rider stands on the standing place of the deck and remembers the bar (st ${a.st}, back ${a.back})`);
    ok(a.legs === 0 && a.arms === 4 && Math.abs(a.sy - a.deck) < 1e-9, `${id}: on the deck (legs ${a.legs}, arms ${a.arms}, feet ${a.sy} = deck ${a.deck})`);
    ok(a.sz < a.seat - 1.5, `${id}: behind the player (${a.sz.toFixed(2)} behind ${a.seat.toFixed(2)})`);
    // 2. a ride with a turn: the rider is drawn behind the player and leans with the scooter
    await page.evaluate(() => { go(90); go(30, -1, 1); G.Drive.tank = 1, G.Walk.joy = [1, -1]; return 1; });
    await sleep(2500);
    const b = await page.evaluate(() => { const c = HC, o = c.crew[0], fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), dx = o.x - c.x, dz = o.z - c.z; G.Drive.tank = 1, G.Walk.joy = [0, 0]; return { v: c.v, along: dx * fx + dz * fz, side: Math.abs(dx * fz - dz * fx + (o.sy || 0) * Math.sin(c.bank || 0)),   /* aside of the deck: it leans, and the feet on it with it (Drive.body) */ dy: o.y - c.y, bank: c.bank || 0, ob: o.bank || 0 }; });
    ok(Math.abs(b.v) > 3, `${id}: it rides (${b.v.toFixed(1)} cells/s)`);
    ok(b.along < -.3 && b.along > -3 && b.side < .3, `${id}: the rider is drawn behind on the deck (${b.along.toFixed(2)} along, ${b.side.toFixed(2)} aside of the leaning deck)`);
    ok(Math.abs(b.bank) > .02 && Math.abs(b.ob - b.bank) < 1e-6, `${id}: the rider leans with the scooter in the turn (bank ${b.bank.toFixed(3)}, rider ${b.ob.toFixed(3)})`);
    if (SHOTS) { await page.evaluate(() => { const W = G.Walk; if (!W.tp) W.act('tp'); W.p.yaw = HC.yaw + 2.4; W.p.pitch = -.25; return 1; }); await sleep(6000); await page.screenshot({ path: path.join(SHOTS, id + '-two-riders.png') }); await page.evaluate(() => { if (G.Walk.tp) G.Walk.act('tp'); return 1; }); }
    // 3. another player sees the same person in the same place: the looks travel with the vehicle (Net.rideNow → Net.units)
    const n = await page.evaluate(lk => {
      const d = JSON.parse(JSON.stringify(G.Net.rideNow())), pl = { id: 99, vd: d, vu: null }, U = G.Net.units(pl), o = HC.crew[0], g = U && U[0] && U[0].crew[0];
      const r = { sent: d[0][4], n: U ? U[0].crew.length : -1, same: !!g && JSON.stringify(g.lk) === lk, place: g && [g.sx, g.sy, g.sz, g.inst.legs, g.inst.arms].join() === [o.sx, o.sy, o.sz, o.inst.legs, o.inst.arms].join(), books: U ? U[0].occ.length + U[0].sto.length : -1 };
      // a changed crew alone (the rider gone) changes the people, not the units
      const d2 = JSON.parse(JSON.stringify(d)); d2[0][4] = []; const u0 = U[0]; G.Net.rideIn(pl, d2); r.kept = pl.vu && pl.vu[0] === u0; r.gone = u0.crew.length;
      // and nonsense from the network is dropped
      const d3 = JSON.parse(JSON.stringify(d)); d3[0][4] = [[0, 99, 1, ['x'], 0, 0], [-7, 1, 1, d[0][4][0][3], 0, 0], 'junk']; G.Net.rideIn(pl, d3); r.junk = u0.crew.length;
      return r;
    }, a.look);
    ok(n.sent.length === 1 && n.sent[0][0] === -1, `${id}: the rider travels with the vehicle to the other players (${JSON.stringify(n.sent.map(q => q[0]))})`);
    ok(n.n === 1 && n.same && n.place, `${id}: on another screen the same person stands on the same place`);
    ok(n.books === 0, `${id}: the seats there stay books of the driver's device`);
    ok(n.kept && n.gone === 0 && n.junk === 0, `${id}: a new crew keeps the units; bad entries are dropped`);
    // 4. the player asks to get off (it brakes first) and steps off: the rider takes the bar again and rides on
    const e = await page.evaluate(() => {
      const W = G.Walk, c = HC, o = c.crew[0]; G.Drive.tank = 1, W.joy = [0, 0]; G.Drive.exit(); for (let i = 0; i < 900 && W.ride; i++) { W.update(1 / 60); if (G.Drive.tr) G.Drive.end(); if (W.ride && !G.Drive.halt) G.Drive.exit(); }   // it brakes, then the player steps off
      return { off: !G.Walk.ride, seat: o.seat, occ: c.occ[0] === o, st: o.st, sto: c.sto[0] || null, back: o.back, legs: o.inst.legs, arms: o.inst.arms, mode: c.mode };
    });
    ok(e.off && e.seat === 0 && e.occ && e.st == null && !e.sto && e.back == null, `${id}: the player is off, the rider is back at the bar`);
    ok(e.legs === 0 && e.arms === 4, `${id}: standing with the hands on the bar (legs ${e.legs}, arms ${e.arms})`);
    ok(e.mode === 'back', `${id}: and rides away on their own (mode ${e.mode})`);
  }
  // the moped keeps its saddle for two: its rider moves over to the back seat, as before
  const m = await page.evaluate(() => { const T = G.Town, c = T.build('moped', -40, -13.5, Math.PI / 2, { solo: 1, seed: 3 }); T.cars.length = 0; T.cars.push(c); c.y = HC.y; c.mode = 'park'; c.v = 0; T.place(c, 0); const o = c.occ[0]; if (c.occ[1]) { c.crew.splice(c.crew.indexOf(c.occ[1]), 1); T.vacate(c, c.occ[1]); }
    G.Drive.enter({ u: c, n: 0 }); G.Drive.end(); const r = { seat: o.seat, legs: o.inst.legs }; G.Drive.exit(true); G.Drive.end(); return r; });
  ok(m.seat === 1, `moped: the rider sits behind on the saddle (seat ${m.seat})`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
} finally { await browser.close(); }
console.log(fail ? `FAILED: ${fail}` : 'ok: the scooter rider rides along behind the player and takes the scooter back');
process.exit(fail ? 1 : 0);

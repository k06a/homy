// Players in one vehicle (81_net.js handy / aboard / heir / give / hand / vhIn / crewIn / paxTick, 78_drive.js find / wheelFree / wheel / leave):
// node tools/share.test.mjs. Anton: let players get into one car too. The rule: a vehicle lives on the device of whoever sits at its wheel
// (else of the player nearest to it); everybody else rides along in that device's poses. One page plays both sides: Net.role 'host' with
// nobody connected, other players are hand-made poses and 'v' rows, and what this page would send is caught from Net.cast. The real exchange
// between two browsers is tools/pax.test.mjs. Env: PAGE.
import './chrome.mjs';   // Chrome as shipped in cloud containers
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const P0 = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 0 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
let fail = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) fail++; };
try {
  const page = await (await browser.createBrowserContext()).newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 480, height: 360, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P0)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`);
  await until('!!G.Walk.w && !!G.Walk.hud && G.Town.ready()', 'the world'); await sleep(3000);
  // helpers in the page: a free spot for a car, frames of the game (with the net tick), a fake player whose pose says where they are,
  // a car of another player drawn from its 'v' row and its pose, what this page sends
  await page.evaluate(() => {
    const N = G.Net, D = G.Drive, T = G.Town, W = G.Walk, p = W.p; W.night = false; if (G.Fp) G.Fp.on = false; T.carT = 1e9; T.routeT = 1e9; N.role = 'host'; N.pid = 0;
    window.sent = []; N.cast = o => { sent.push(JSON.parse(JSON.stringify(o))); };
    window.spot = skip => { for (let r = 10; r < 140; r += 3) for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = G.Ground.at(x, z, p.y + 2); if (y == null || skip && skip.some(s => Math.hypot(x - s[0], z - s[2]) < 16)) continue;
      const c = D.own('car', null, x, y, z, a, 0); if (!c) continue; const good = D.worldFree(c, x, z, a, 1.4) && [8, 16].every(d => D.worldFree(c, x + Math.sin(a) * d, z + Math.cos(a) * d, a, 3)); T.cars.splice(T.cars.indexOf(c), 1); if (good) return [x, y, z, a]; } return null; };
    window.run = n => { for (let i = 0; i < n; i++) { W.update(1 / 30); N.tick(1 / 30); } return 1; };
    window.player = (id, n) => { N.addPlayer({ id, n, u: n, z: '', me: G.Me.random() }); return N.players.get(id); };
    window.sits = (pl, owner, code, x, y, z) => { const a = new Float32Array(9); a[1] = x; a[2] = y; a[3] = z; a[5] = owner; a[6] = code; a[7] = 1 << 3 | 256; pl.to = a; };
    window.drives = (pl, s, d) => { N.rideIn(pl, d); const a = new Float32Array(14); a[1] = s[0]; a[2] = s[1]; a[3] = s[2]; a[4] = s[3]; a[7] = 1 << 3 | 64; a[8] = 1; a[9] = s[0]; a[10] = s[1]; a[11] = s[2]; a[12] = s[3]; N.got(pl, a); run(2); return pl.vu && pl.vu[0]; };
    window.carsNear = s => W.w.insts.filter(i => i && i.id === 'car' && Math.hypot(i.x + i.d[0] / 2 - s[0], i.z + i.d[2] / 2 - s[2]) < 12).length;
    window.exitNow = () => { D.exit(true); if (D.tr) D.end(); run(2); return !W.ride; };
    return 1;
  });

  // 1. I drive my car, player 5 sits next to me (my device keeps the seat); I get out: the car goes over to them, nothing is parked here
  const a = await page.evaluate(() => {
    const N = G.Net, D = G.Drive, T = G.Town, W = G.Walk, s = window.S1 = spot(); if (!s) return null;
    const c = window.HC = D.own('car', null, s[0], s[1], s[2], s[3], 0); D.enter({ u: c, n: 0, now: 1 }); const mila = player(5, 'Mila'); sits(mila, 0, 1, s[0], s[1], s[2]); run(3);
    const r = { seated: (c.np || {})[1] === 5 && c.occ[1] === 'net', handy: N.handy(c), aboard: N.aboard(c), heir: N.heir(c), flag: N.rideNow()[0][7], code: N.rideNow()[0][3][1] };
    sent.length = 0; r.out = exitNow(); r.msg = sent.find(o => o.t === 'vh') || null; r.inCars = T.cars.includes(c); r.parked = carsNear(s); r.net = c.net; return r;
  });
  ok(a && a.seated, 'a player sits in my car: my device keeps their seat');
  ok(a && a.handy && a.flag === 1 && a.code === 7, `my car may go over to another device, and says so in its row (handy ${a && a.handy}, flag ${a && a.flag}, seat code ${a && a.code})`);
  ok(a && JSON.stringify(a.aboard) === '[[5,1]]' && a.heir === 5, `who is aboard and who gets the car: ${a && JSON.stringify(a.aboard)}, heir ${a && a.heir}`);
  ok(a && a.out && a.msg && a.msg.to === 5 && a.msg.f === 0 && a.msg.r.own === 1 && a.msg.r.kind === 'car' && JSON.stringify(a.msg.s) === '[[5,1]]', `I get out: the car goes over to the passenger (${a && JSON.stringify(a.msg && { to: a.msg.to, s: a.msg.s, own: a.msg.r.own })})`);
  ok(a && !a.inCars && a.parked === 0 && a.net === 5, `no car is left behind at mine, not even parked (in my traffic ${a && a.inCars}, parked ${a && a.parked})`);

  // 2. without anybody aboard my car is parked as before
  const b = await page.evaluate(() => {
    const N = G.Net, D = G.Drive, W = G.Walk; N.players.get(5).to = null; N.unbody(N.players.get(5)); N.players.delete(5);
    const s = window.S2 = spot([S1]); const c = D.own('car', null, s[0], s[1], s[2], s[3], 0); D.enter({ u: c, n: 0, now: 1 }); run(2); sent.length = 0;
    return { heir: N.heir(c), out: exitNow(), msg: sent.some(o => o.t === 'vh'), parked: carsNear(s), here: G.Town.cars.includes(c) && c.net == null, all: W.w.insts.filter(i => i && i.id === "car").map(i => [i.x - s[0], i.z - s[2]].map(Math.round)) };
  });
  ok(b.heir == null && b.out && !b.msg && (b.parked === 1 || b.here), `alone in it: no heir, it stays here, parked (as furniture ${b.parked}, as a vehicle ${b.here}, message ${b.msg}) ${JSON.stringify(b.all)}`);

  // 3. player 6 drives a car of their own and I sit next to them; the vehicle goes over to me (their message): I sit on in the same seat,
  // now in a car of my own traffic, the wheel is free, and the free-wheel button moves me over to it and I drive
  const c = await page.evaluate(() => {
    const N = G.Net, D = G.Drive, T = G.Town, W = G.Walk, p = W.p, s = window.S3 = spot([S1, S2]); if (!s) return null; W.w.insts.filter(i => i && i.id === 'car').forEach(i => W.w.removeInst(i));
    const oleg = player(6, 'Oleg'), u = drives(oleg, s, [['car', null, 0, [1, 0, 0, 0, 0], [], 0, 0, 1]]); if (!u) return null;
    const r = {}; { const [a, b] = D.seatAB(u, 1), [x, z] = D.world(u, a, Math.sign(b || 1) * ((u.veh.hw || u.wid / 2) + .8)); Object.assign(p, { x, z, y: u.y }); } const nb = D.find(p); r.offer = nb && nb.pl === oleg ? nb.n : -1;
    D.enter({ u, n: 1, pl: oleg, now: 1 }); run(2); r.ride = W.ride === u && W.seat === 1;
    // the pose stops carrying the car (Oleg got out) before the message: the seat waits
    oleg.to = (() => { const a = new Float32Array(9); a[1] = s[0] + 3; a[2] = s[1]; a[3] = s[2]; a[7] = 0; return a; })(); N.rideIn(oleg, null); run(2); r.waits = !!W.ride && W.ride.car.net === 6;
    const row = { seed: 0, kind: 'car', x: u.x, y: u.y, z: u.z, yaw: u.yaw, v: 0, mode: 1, you: 0, rs: 0, rt: 0, own: 1, vo: 0, sl: '', dn: '' };
    N.vhIn({ t: 'vh', f: 6, to: 0, r: row, s: [[0, 1]] }); run(2);
    const v = W.ride; r.mine = !!v && v.car.net == null && T.cars.includes(v.car) && W.seat === 1 && v.occ[1] === 'you'; r.mode = v && v.car.mode; r.near = v && Math.hypot(v.x - s[0], v.z - s[2]);
    r.free = D.wheelFree(); r.btn = !!document.querySelector('#acts [data-act=wheel], #hud [data-act=wheel]'); D.nearT = 0; run(1); r.btn = r.btn || !!document.querySelector('[data-act=wheel]');
    W.act('wheel'); for (let i = 0; i < 60 && D.tr; i++) run(1); r.wheel = W.seat === 0 && v.occ[0] === 'you' && !v.occ[1] && v.car.mode === 'you';
    const x0 = v.x, z0 = v.z; D.tank = 1; W.joy = [0, -1]; run(60); W.joy = [0, 0]; r.moved = Math.hypot(v.x - x0, v.z - z0); window.MC = v.car;
    return r;
  });
  ok(c && c.offer === 1, `beside another player's car the passenger seat is offered (seat ${c && c.offer})`);
  ok(c && c.ride, 'I ride along in their car');
  ok(c && c.waits, 'their pose drops the car before the message comes: I stay in my seat for a moment');
  ok(c && c.mine && c.near < 1, `the car comes over to my device: same seat, same place (${c && c.near && c.near.toFixed(2)} cells)`);
  ok(c && c.mode === 'park' && c.free, `nobody at the wheel: it rolls to a stop, and the wheel is free for me (mode ${c && c.mode})`);
  ok(c && c.btn, 'the free-wheel button shows');
  ok(c && c.wheel, 'the button moves me over to the wheel: I drive it');
  ok(c && c.moved > 2, `and it goes (${c && c.moved.toFixed(1)} cells)`);

  // 4. I sit in the passenger seat of my car (the wheel free), player 7 reaches for the wheel: the car goes over to them and I ride on
  // in my seat, now in their poses; when their car shows here I sit in it
  const d = await page.evaluate(() => {
    const N = G.Net, D = G.Drive, W = G.Walk, v = W.ride, c = MC; W.joy = [0, 0]; c.v = 0; run(2);
    v.occ[0] = null; v.occ[1] = 'you'; W.seat = 1; c.mode = 'park'; run(2); const r = { free: D.wheelFree() };
    const ivan = player(7, 'Ivan'); sits(ivan, 0, 0, c.x, c.y, c.z); sent.length = 0; run(2);
    const m = sent.find(o => o.t === 'vh'); r.msg = m && { to: m.to, s: m.s }; r.pax = W.ride === v && c.net === 7 && W.seat === 1; r.gone = !G.Town.cars.includes(c);
    // Ivan's device has it now: its row and its pose; I sit in his car (and say so in my pose)
    const u = drives(ivan, [c.x, c.y, c.z, c.yaw], [['car', null, 0, [1, 2, 0, 0, 0], [], 0, 0, 1]]); run(2);
    r.moved = !!u && W.ride === u && W.seat === 1; const a = N.pose(); r.pose = [a[5], a[6], (a[7] & 256) ? 1 : 0];
    return r;
  });
  ok(d.free, 'in my passenger seat the wheel of my car is free');
  ok(d.msg && d.msg.to === 7 && JSON.stringify(d.msg.s) === '[[7,0],[0,1]]', `another player takes the free wheel: the car goes over to them, I stay aboard (${JSON.stringify(d.msg)})`);
  ok(d.pax && d.gone, 'my device lets the car go and I ride on as a passenger');
  ok(d.moved, 'when their car shows here, I sit in it in the same seat');
  ok(JSON.stringify(d.pose) === '[7,1,1]', `my pose says: in Ivan's car, seat 1 (${JSON.stringify(d.pose)})`);

  // 5. the vehicles that cannot go over: a horse, a dragon, a taxi; a seat claim of the wheel there is not taken. And other players'
  // vehicles: the wheel is offered only with the flag and when free; the second place of a bicycle is offered (no longer "solo")
  const e = await page.evaluate(() => {
    const N = G.Net, D = G.Drive, T = G.Town, W = G.Walk, p = W.p; exitNow(); const r = {};
    const s = S3, h = D.own('horse', null, s[0], s[1], s[2], s[3], 0); r.horse = N.handy(h); T.cars.splice(T.cars.indexOf(h), 1);
    const k = D.own('car', null, s[0], s[1], s[2], s[3], 0); r.car = N.handy(k); k.mode = 'taxi'; r.taxi = N.handy(k); k.mode = 'park'; k.rdn = 1; r.rdn = N.handy(k); T.cars.splice(T.cars.indexOf(k), 1);
    const z = player(8, 'Zoe'), u = drives(z, S2, [['car', null, 0, [0, 0, 0, 0, 0], [], 0, 0, 0]]);
    r.noflag = N.seatFree(z, 0, 0); N.rideIn(z, [['car', null, 0, [0, 0, 0, 0, 0], [], 0, 0, 1]]); run(2); r.flag = N.seatFree(z, 0, 0);
    N.rideIn(z, [['car', null, 0, [1, 0, 0, 0, 0], [], 0, 0, 1]]); run(2); r.held = N.seatFree(z, 0, 0);
    const bk = player(9, 'Bo'), bu = drives(bk, S1, [['bicycle', null, 0, [1, 0], [], 0, 0, 1]]); r.bike = !!bu && N.seatFree(bk, 0, 1);
    if (bu) { const [a, b] = D.seatAB(bu, 1), hw = (bu.veh.hw || bu.wid / 2) + .8, [x, zz] = D.world(bu, a, hw); Object.assign(p, { x, z: zz, y: bu.y }); const n = D.find(p); r.bikeOffer = n && n.pl === bk ? n.n : -1; }
    // the second saddle of a horse, the stern of a rowing boat: offered from beside it
    for (const q of [z, bk]) { N.rideIn(q, null); q.to = null; N.unbody(q); N.players.delete(q.id); }
    for (const [id, pid] of [['horse', 10], ['rowboat', 11]]) {
      const pl = player(pid, id), w = drives(pl, S1, [[id, null, 0, [1, 0], [], 0, 0, 0]]); if (!w) { r[id + 'Offer'] = 'none'; continue; }
      const [a, b] = D.seatAB(w, 1), hw = (w.veh.hw || w.wid / 2) + .8, [x, zz] = D.world(w, a, hw); Object.assign(p, { x, z: zz, y: w.y }); const n = D.find(p); r[id + 'Offer'] = n && n.pl === pl ? n.n : -1;
      N.rideIn(pl, null); pl.to = null; N.unbody(pl); N.players.delete(pid);
    }
    return r;
  });
  ok(e.horseOffer === 1 && e.rowboatOffer === 1, `the second saddle of a horse and the stern of a rowing boat are offered (${e.horseOffer}, ${e.rowboatOffer})`);
  ok(!e.horse && e.car && !e.taxi && !e.rdn, `what can go over: a car yes; a horse, a taxi, a route bus of every device no (${JSON.stringify(e)})`);
  ok(!e.noflag && e.flag && !e.held, 'the wheel of another player\'s vehicle: only with its flag and only when free');
  ok(e.bike && e.bikeOffer === 1, `the rear seat of another player's bicycle is offered (seat ${e.bikeOffer})`);

  // 6. alone, a passenger seat of an empty parked car: the free wheel is offered here too, and taken
  const f = await page.evaluate(() => {
    const N = G.Net, D = G.Drive, T = G.Town, W = G.Walk; N.role = ''; for (const id of [6, 7, 8, 9]) { const pl = N.players.get(id); if (pl) N.unbody(pl); } N.players.clear();
    const s = S2, c = D.own('car', null, s[0], s[1], s[2], s[3], 0); D.enter({ u: c, n: 1, now: 1 }); run(2); const r = { seat: W.seat, free: D.wheelFree() };
    D.wheel(); for (let i = 0; i < 60 && D.tr; i++) run(1); r.drive = W.seat === 0 && c.mode === 'you'; return r;
  });
  ok(f.seat === 1 && f.free && f.drive, `alone: from the passenger seat to the free wheel (${JSON.stringify(f)})`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
} catch (e) { console.log('✗', e.stack || e); fail++; }
finally { await browser.close(); }
console.log(fail ? `share: ${fail} failed` : 'share ok'); process.exit(fail ? 1 : 0);

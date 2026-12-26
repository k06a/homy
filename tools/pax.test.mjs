// Riding along in another player's vehicle (81_net.js paxTick / crewIn, 78_drive.js find / enter): node tools/pax.test.mjs
// The owner of a world drives a car, a guest walks up to its passenger door, gets the "Ride as a passenger" offer over the green button and sits down;
// the owner's device keeps that seat for the guest and draws the guest's body in it, the guest's view rides in the seat of the car
// as it is drawn there, a seat given to somebody else sends the guest to the next free one, getting out frees the seat. One vehicle
// lives on the device of whoever is at its wheel: when the driver gets out the car goes over to the passenger's device (who stays seated
// and may move over to the free wheel), a player who takes the free wheel from outside gets it, and whoever stays aboard rides on. Same meeting point and browser set-up as net.test.mjs (in a cloud container
// the link goes round through the meeting point, as when WebRTC cannot connect). SHOTS=dir also writes pictures from both sides.
import { undrawn } from './undrawn.mjs';
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import fs from 'node:fs';
import http from 'node:http';
import assert from 'node:assert';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ----- a meeting point for the test: MQTT 3.1.1 at QoS 0 over a WebSocket, nothing more -----
let page = fs.readFileSync(path.join(ROOT, 'index.html'));
const subs = new Map(); let published = 0; const seenTopics = new Set();
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page); });
server.on('upgrade', (req, sock) => {
  const key = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${key}\r\nSec-WebSocket-Protocol: mqtt\r\n\r\n`);
  let buf = Buffer.alloc(0), mq = Buffer.alloc(0);
  const send = b => { const h = b.length < 126 ? Buffer.from([0x82, b.length]) : Buffer.from([0x82, 126, b.length >> 8, b.length & 255]); try { sock.write(Buffer.concat([h, b])); } catch (e) {} };
  const packet = (type, flags, body) => {
    if (type === 1) send(Buffer.from([0x20, 2, 0, 0]));
    else if (type === 8) { const tl = body.readUInt16BE(2), t = body.subarray(4, 4 + tl).toString(); if (!subs.has(t)) subs.set(t, new Set()); subs.get(t).add(send); send(Buffer.from([0x90, 3, body[0], body[1], 0])); }
    else if (type === 3) { const tl = body.readUInt16BE(0), t = body.subarray(2, 2 + tl).toString(); published++; seenTopics.add(t); payloads.push(body.subarray(2 + tl)); const len = []; let r = body.length; do { let b = r & 127; r >>= 7; if (r) b |= 128; len.push(b); } while (r); for (const s of subs.get(t) || []) s(Buffer.concat([Buffer.from([0x30, ...len]), body])); }
    else if (type === 12) send(Buffer.from([0xd0, 0]));
  };
  sock.on('data', d => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      if (buf.length < 2) return; let len = buf[1] & 127, at = 2; if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); at = 4; } else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); at = 10; }
      if (buf.length < at + 4 + len) return; const mask = buf.subarray(at, at + 4), pl = Buffer.from(buf.subarray(at + 4, at + 4 + len)), op = buf[0] & 15; buf = buf.subarray(at + 4 + len);
      for (let i = 0; i < pl.length; i++) pl[i] ^= mask[i & 3];
      if (op === 8) { sock.end(); return; } if (op !== 2) continue;
      mq = Buffer.concat([mq, pl]);
      for (;;) { if (mq.length < 2) break; let l = 0, sh = 0, i = 1, more = true; while (more && i < mq.length) { l |= (mq[i] & 127) << sh; sh += 7; more = (mq[i++] & 128) !== 0; } if (more || mq.length < i + l) break; const type = mq[0] >> 4, fl = mq[0] & 15, body = mq.subarray(i, i + l); mq = mq.subarray(i + l); packet(type, fl, body); }
    }
  });
  sock.on('close', () => { for (const s of subs.values()) s.delete(send); }); sock.on('error', () => {});
});
const payloads = [];
await new Promise(r => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port, URL0 = `http://127.0.0.1:${PORT}/`;

const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0, dumpio: !!process.env.DUMPIO,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=900,700',
    '--disable-features=WebRtcHideLocalIpsWithMdns', '--allow-loopback-in-peer-connection', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
});
const SHOTS = process.env.SHOTS; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const open = async (url, name, w = 900, h = 700) => {
  const ctx = await browser.createBrowserContext(), p = await ctx.newPage(); if (!SHOTS) await undrawn(p);
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: true });
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/WebGL|GroupMarker|GPU stall|Failed to load resource/.test(t)) console.log(`[${name}]`, t.slice(0, 600)); });
  p.on('pageerror', e => console.log(`[${name} pageerror]`, e.stack || e.message));
  p.on('error', e => console.log(`[${name} crashed]`, e && e.message));
  await p.evaluateOnNewDocument((port, nick, relay) => { localStorage.setItem('hsh.netb', JSON.stringify([`ws://127.0.0.1:${port}/mqtt`])); localStorage.setItem('hsh.netice', '[]'); localStorage.setItem('hsh.lang', '"en"'); localStorage.setItem('hsh.seen', '99999'); if (relay) localStorage.setItem('hsh.netpol', '"relay"'); if (nick) localStorage.setItem('hsh.nick', JSON.stringify(nick)); }, PORT, name === 'host' ? 'Anton' : name === 'guest' ? 'Mila' : '', !!process.env.RELAY);
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 0 }); return p;   // two pages load the big page at once: on a small CI machine that takes longer than the default 30 s
};
const SLOW = +(process.env.SLOW || 1);   // a software renderer that draws a frame in 5 to 10 s (cloud containers): every wait on game time gets longer
// a move into or out of a seat is 0.6 to 0.95 s of game time, and a frame counts 0.05 s at most (99_main.js): 12 to 19 frames. Two
// pages on SwiftShader draw 0.1 to 0.3 frames a second each, so every wait that ends with a seat move gets 300 s, not a guess per step
const SEAT_MS = 300000;
const until = async (p, js, what, ms = 240000) => { const t = Date.now(); ms *= SLOW; for (;;) { const v = await p.evaluate(js).catch(() => false); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + (what || js) + ' ' + await p.evaluate(() => JSON.stringify(window.G ? { town: [G.Town.ready(), G.Lib.done, G.Lib.loaded, G.Lib.total, !!(G.Town.w && G.Town.w.inf), (G.Guard.sys.get('Town.update') || {}).n, (G.Guard.sys.get('Walk.update') || {}).n], dtr: G.Drive.tr && [G.Drive.tr.k, G.Drive.tr.t, G.Drive.tr.T, G.Drive.tr.seat], errs: [...G.Guard.errs.values()].map(e => e.sys + ' ×' + e.n + ': ' + e.msg + ' ' + e.stack.split('\n').slice(1, 4).join(' ')), resting: [...G.Guard.sys.values()].filter(r => r.off > performance.now()).map(r => r.name), st: G.Net.st, role: G.Net.role, mq: G.Net.linked(), game: G.Game.state, inWorld: G.Net.inWorld, peers: G.Net.peers.size, knocks: G.Net.knocks.size, links: [...G.Net.peers.values()].map(P => P.link ? { k: P.k, open: P.open, ready: P.ready, out: P.out.length, bi: P.bi, bo: P.bo, next: P.link.next, got: P.link.got.size, seq: P.link.seq, un: P.link.un.size, unB: P.link.unB, rto: P.link.rto, moved: Math.round(performance.now() - P.link.moved), heard: Math.round(performance.now() - P.link.heard), dead: P.link.dead, low: !!P.r.onbufferedamountlow, thr: P.r.bufferedAmountLowThreshold } : { k: P.k, direct: 1, open: P.open }) } : { noG: document.readyState })).catch(e => String(e))); await sleep(300); } };
const shot = async (p, name) => { if (SHOTS) { await sleep(1500); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); } };

try {
  // ----- the owner makes a world and opens it -----
  const host = await open(URL0, 'host');
  await until(host, 'window.G && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'library');
  await host.evaluate(() => { Object.assign(G.P, { site: ['town'], biome: 'meadow', town: 2 }); G.UIStart.setSeed(20261129); });
  await sleep(1500); await host.evaluate(() => { G.Game.play(); }); await until(host, '!!G.Walk.w && G.Game.state === "walk"', 'host world');
  await sleep(3000);
  assert.equal(await host.evaluate(() => G.Net.role), '');
  await host.evaluate(() => G.Net.open()); await until(host, 'G.Net.role === "host" && G.Net.linked() === 1', 'host at the meeting point');
  const code = await host.evaluate(() => G.Net.code), link = await host.evaluate(() => G.Net.link());
  assert.match(code, /^[2-9A-HJ-NP-Z]{6}$/); assert.equal(link, URL0 + '#j=' + code);
  // everything of playing together is the 👥 tab of the ☰ menu (as in net.test): the code there, 🔳 shows the QR code
  assert.ok(await host.evaluate(() => G.Net.isOpen() && document.querySelector('#menu .ncode b').textContent === G.Net.code), 'the 👥 tab shows the invitation');
  await host.evaluate(() => document.querySelector('#menu [data-act=net-qr]').click()); await until(host, `!!document.querySelector('#menu .nqr svg path')`, 'the tab shows a QR code');

  // ----- the owner gets into a car of their own, standing where it can roll ahead, before anybody joins -----
  await until(host, '!G.Walk.starterQ', 'the yard is furnished (a dog house may come to stand where the car would drive)');
  const placed = await host.evaluate(() => {
    const p = G.Walk.p, D = G.Drive, T = G.Town;
    for (let r = 8; r < 90; r += 3) for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = G.Ground.at(x, z, p.y + 2); if (y == null) continue;
      const c = D.own('car', null, x, y, z, a, 0); if (!c) continue;
      if (!D.settle(c) || Math.abs(c.y - y) > 1.5) { T.cars.splice(T.cars.indexOf(c), 1); continue; }   // (on its wheels: a car put on top of a hedge finds the way free over the fences)
      if (G.Occ.free(c, x, z, a) && [10, 20, 30].every(d => G.Occ.free(c, x + Math.sin(a) * d, z + Math.cos(a) * d, a))) { window.HC = c; D.enter({ u: c, n: 0, now: 1 }); return [x, y, z, a]; }
      T.cars.splice(T.cars.indexOf(c), 1);
    }
    return null;
  });
  assert.ok(placed, 'a spot for the owner\'s car'); console.log('car at', placed.map(v => Math.round(v)));
  assert.ok(await host.evaluate(() => G.Walk.ride === HC && G.Walk.seat === 0));
  // ----- a guest opens the link: a knock, and nothing else before the owner answers -----
  const guest = await open(link, 'guest');
  await until(guest, 'window.G && G.Net.st === "ask"', 'guest is waiting for the owner', 60000).catch(async e => { const d = p => p.evaluate(() => { const N = G.Net; return { st: N.st, role: N.role, code: N.code, room: N.room, key: !!N.key, gid: N.gid, kpk: !!N.kpk, ksg: !!N.ksg, mqs: N.mqs.map(m => [m.ok, [...m.subs]]), knocks: N.knocks.size, vq: N.vq.size, no: N.no.size, ok: N.ok.size, seen: N.seen.size }; }).catch(String); throw new Error(e.message + ' | published ' + published + ' topics ' + [...seenTopics] + ' subs ' + [...subs].map(([t, v]) => t + ':' + v.size) + ' | guest ' + JSON.stringify(await d(guest)) + ' | host ' + JSON.stringify(await d(host))); });
  await until(host, 'G.Net.knocks.size === 1', 'the knock reaches the owner');
  await sleep(4000);   // a few more knocks: still one request, still no connection
  assert.deepEqual(await host.evaluate(() => [G.Net.knocks.size, G.Net.peers.size, G.Net.players.size]), [1, 0, 0]);
  assert.deepEqual(await guest.evaluate(() => [G.Net.peers.size, G.Net.inWorld, G.Game.state]), [0, false, 'start']);
  assert.ok(await host.evaluate(() => /Mila/.test(document.querySelector('#netk').textContent)), 'the owner sees who knocks');
  assert.ok(!payloads.some(b => /sdp|Mila|"t"/.test(b.toString('latin1'))), 'what goes through the meeting point is sealed');
  for (const t of seenTopics) assert.ok(/^homy\/[0-9a-f]{20}\/(h|g\/[a-z0-9]+)$/.test(t) && !t.includes(code), 'the topic does not show the code: ' + t);
  await host.evaluate(() => { G.Net.close(); });
  await host.evaluate(() => document.querySelector('#netk [data-act=net-yes]').click());
  await until(guest, 'G.Net.inWorld && G.Game.state === "walk" && G.Net.st === "on"', 'the guest is in the world').catch(async e => { throw new Error(e.message + ' | host ' + await host.evaluate(() => JSON.stringify([...G.Net.peers.values()].map(P => P.link ? { k: P.k, open: P.open, hi: P.hi, pid: P.pid, ready: P.ready, out: P.out.length, bo: P.bo, next: P.link.next, seq: P.link.seq, un: P.link.un.size, unB: P.link.unB, rto: P.link.rto, moved: Math.round(performance.now() - P.link.moved), heard: Math.round(performance.now() - P.link.heard), low: !!P.r.onbufferedamountlow, thr: P.r.bufferedAmountLowThreshold, rlT: !!G.Net.rlT } : { direct: 1 })))); });
  await until(host, 'G.Net.players.size === 1', 'the owner sees the guest');

  const via = await guest.evaluate(() => G.Net.peers.get('host').link ? 'round through the meeting point' : 'direct'); console.log('link', via);
  // ----- the guest appears on foot beside the owner's car: not in it, not on it, and with no copy of it -----
  { await sleep(3000); const hc = await host.evaluate(() => [HC.x, HC.y, HC.z, HC.len]);
    const g = await guest.evaluate(hc => ({ ride: !!G.Walk.ride, fly: !!G.Walk.p.fly, p: [G.Walk.p.x, G.Walk.p.y, G.Walk.p.z], cars: G.Town.cars.filter(c => c.own || c.mode === 'you').length, furn: G.Walk.w.insts.filter(i => i && i.id === 'car' && Math.hypot(i.x - hc[0], i.z - hc[2]) < 12).length }), hc);
    const d = Math.hypot(g.p[0] - hc[0], g.p[2] - hc[2]);
    assert.ok(!g.ride && !g.fly, 'the guest stands on foot: ' + JSON.stringify(g)); assert.equal(g.cars, 0, 'no copy of the owner\'s vehicle at the guest\'s'); assert.equal(g.furn, 0, 'nor a parked copy of it');
    assert.ok(d > hc[3] / 2 + 1 && d < 60 && Math.abs(g.p[1] - hc[1]) < 8, 'beside the owner\'s car, not in or on it: ' + JSON.stringify({ d, g, hc })); console.log('joined beside the car', d.toFixed(1), 'cells from it'); }
  const gid = await guest.evaluate(() => G.Net.pid); assert.ok(gid > 0);

  await until(guest, '(()=>{ const pl = G.Net.players.get(0); return pl && pl.vn === 1 && pl.vu[0].car.net === 0 && pl.vu[0].veh.seats.length >= 2 })()', 'the owner\'s car is drawn at the guest\'s with its seats');
  assert.equal(await guest.evaluate(() => G.Net.seatCode(G.Net.players.get(0), 0, 0)), 1, 'the wheel is taken');
  assert.equal(await guest.evaluate(() => G.Net.seatFree(G.Net.players.get(0), 0, 0)), false, 'the wheel is never offered');

  // ----- the radio and the horn (78_radio.js): the guest learns the station of the owner's car, the horn travels as two stamped events -----
  assert.ok(await guest.evaluate(() => Math.abs(G.Radio.skew) < 2000), 'the guest knows the owner\'s clock');
  const st0 = await host.evaluate(() => G.Radio.mine()); assert.ok(st0 >= 0, 'the car has a station');
  await until(guest, `G.Net.players.get(0).rd === ${st0}`, 'the guest learns the station of the owner\'s car', 30000);
  const st1 = await host.evaluate(() => { G.Radio.next(1); return G.Radio.mine(); }); assert.notEqual(st1, st0);
  await until(guest, `G.Net.players.get(0).rd === ${st1}`, 'and the next one when the driver switches', 30000);
  const got0 = await guest.evaluate(() => G.Horn.got || 0);
  await host.evaluate(() => { G.Walk.keys.horn = true; }); await until(host, '!!G.Horn.on', 'the driver sounds the horn', 30000);
  await until(guest, `(G.Horn.got || 0) > ${got0}`, 'the guest hears the horn', 30000);
  await sleep(1500); await host.evaluate(() => { G.Walk.keys.horn = false; }); await until(host, '!G.Horn.on', 'let go', 30000);
  await until(guest, 'G.Horn.gotD != null', 'the horn stops on the guest\'s side too', 30000);
  const held = await guest.evaluate(() => G.Horn.gotD); assert.ok(held > 1 && held < 15, 'as long as it was held: ' + held); console.log('radio and horn ok, horn held', held.toFixed(2), 's');

  // ----- the guest walks up to a passenger door: the button, and in -----
  const door = () => guest.evaluate(() => { const pl = G.Net.players.get(0), u = pl.vu[0], D = G.Drive, [a, b] = D.seatAB(u, 1), hw = (u.veh.hw || u.wid / 2) + .8, [x, z] = D.world(u, a, Math.sign(b || 1) * hw), p = G.Walk.p; p.fly = false; Object.assign(p, { x, z, y: u.y + .2, vy: 0 }); p.yaw = Math.atan2(u.x - x, u.z - z); });
  await door();
  await until(guest, '!!(G.Drive.near && G.Drive.near.pl)', 'the guest is offered a seat in the owner\'s car', 60000).catch(async e => { throw new Error(e.message + ' ' + await guest.evaluate(() => JSON.stringify({ near: G.Drive.near && Object.keys(G.Drive.near), p: [G.Walk.p.x, G.Walk.p.y, G.Walk.p.z], u: (u => [u.x, u.y, u.z, u.yaw])(G.Net.players.get(0).vu[0]) }))); });
  const seat = await guest.evaluate(() => G.Drive.near.n); assert.ok(seat >= 1, 'a passenger seat');
  await until(guest, '/Ride as a passenger/.test((document.querySelector("#acts .selname") || {}).textContent || "")', 'the "Ride as a passenger" offer over the green button', 30000);
  await guest.evaluate(() => G.Walk.act('ride'));
  await until(guest, 'G.Walk.ride && G.Walk.ride.car.net === 0 && G.Drive.sit === 1 && !G.Drive.tr', 'the guest sits in the owner\'s car', SEAT_MS).catch(async e => { throw new Error(e.message + ' ' + await guest.evaluate(() => JSON.stringify({ ride: G.Walk.ride && [G.Walk.ride.car.net, G.Walk.seat], sit: G.Drive.sit, trT: G.Drive.tr && G.Drive.tr.t, near: G.Drive.near && G.Drive.near.n }))); });
  assert.equal(await guest.evaluate(() => G.Walk.seat), seat);
  await until(host, `(HC.units[0].np || {})[${seat}] === ${gid} && G.Net.rideNow()[0][3][${seat}] === ${gid + 2} && HC.units[0].occ[${seat}] === 'net'`, 'the owner\'s device keeps the seat for the guest', 60000);
  await until(guest, `G.Net.seatCode(G.Net.players.get(0), 0, ${seat}) === ${gid + 2}`, 'and the guest learns that the seat is theirs', 60000);
  const inSeat = `(()=>{ const pl = G.Net.players.get(${gid}), c = pl && pl.c, u = HC.units[0], D = G.Drive, [a, b] = D.seatAB(u, ${seat}), [x, z] = D.world(u, a, b); return c && pl.e && Math.hypot(c.x - x, c.z - z) < .3 && c.inst.legs === 1 && Math.abs(c.y - u.y) < 3 })()`;
  await until(host, inSeat, 'the owner sees the guest sitting in that seat', 60000);
  await until(guest, `G.Radio.mine() === ${st1}`, 'the passenger listens to the driver\'s station', 30000); assert.equal(await guest.evaluate(() => G.Radio.can()), false, 'and does not switch it');
  if (SHOTS) {
    await host.evaluate(() => { G.Walk.tp = true; G.Walk.p.yaw = HC.yaw + 2.4; G.Walk.p.pitch = -.25; }); await guest.evaluate(() => { G.Walk.tp = true; G.Walk.p.pitch = -.2; });
    await shot(host, 'driver-sees-passenger'); await shot(guest, 'passenger-third-person');
    await guest.evaluate(() => { G.Walk.tp = false; G.Walk.p.pitch = 0; }); await sleep(20000); await shot(guest, 'passenger-first-person');
    await host.evaluate(() => { G.Walk.tp = false; });
  }

  // ----- the owner drives: the guest rides along, the view in the seat of the car as it is drawn there -----
  const g0 = await guest.evaluate(() => [G.Walk.p.x, G.Walk.p.z]), h0 = await host.evaluate(() => [HC.x, HC.z]);
  assert.ok(Math.hypot(h0[0] - placed[0], h0[1] - placed[2]) < .5, 'a parked car stays where it was left: ' + JSON.stringify([placed, h0]));
  await host.evaluate(() => { G.Walk.keys.KeyW = true; });
  let worst = 0, lag = 0;
  for (let t = Date.now(); ;) {
    const g = await guest.evaluate(() => { const u = G.Walk.ride, D = G.Drive; if (!u) return null; const [a, b] = D.seatAB(u, G.Walk.seat), [x, , z] = D.body(u, a, b, (u.veh.hip + 18) / 4);   /* the head over the seat, leaning with the car: 1.3 cells aside on a verge */ return [G.Walk.p.x, G.Walk.p.z, Math.hypot(G.Walk.p.x - x, G.Walk.p.z - z), u.x, u.z]; });
    assert.ok(g, 'still seated while the car moves'); worst = Math.max(worst, g[2]);
    const h = await host.evaluate(() => [HC.x, HC.z]); lag = Math.max(lag, Math.hypot(h[0] - g[3], h[1] - g[4]));
    if (Math.hypot(h[0] - h0[0], h[1] - h0[1]) > 12 && Math.hypot(g[0] - g0[0], g[1] - g0[1]) > 8) break;
    if (Date.now() - t > 240000 * SLOW) assert.fail('the car did not take the guest along: ' + JSON.stringify({ h, h0, g, g0, car: await host.evaluate(() => { const o = {}; for (const k in HC) if (typeof HC[k] === 'number' || typeof HC[k] === 'boolean') o[k] = +(+HC[k]).toFixed(2); return [o, G.Walk.ride && G.Walk.seat, !!G.Drive.tr, G.Town.cars.filter(c => c !== HC && Math.hypot(c.x - HC.x, c.z - HC.z) < 40).map(c => [c.kind, c.mode, Math.round(c.x - HC.x), Math.round(c.z - HC.z)])]; }) }));
    await sleep(400);
  }
  await host.evaluate(() => { G.Walk.keys.KeyW = false; });
  assert.ok(worst < .3, 'the guest\'s eyes stay in the seat: ' + worst); console.log('ride along ok, eyes off the seat at most', worst.toFixed(3), 'cells; drawn car behind the real one at most', lag.toFixed(1), 'cells');
  await until(host, inSeat, 'the guest\'s body is still in the seat at the owner\'s after the drive', 60000);
  await until(guest, 'G.Walk.ride.car.spd < .5', 'the car stops at the guest\'s too', 120000);

  // ----- somebody else is given the seat: the guest moves over to a free one -----
  const seat2 = await guest.evaluate(s => { const pl = G.Net.players.get(0); pl.vd[0][3][s] = 99; return s; }, seat);
  await until(guest, `G.Walk.ride && G.Walk.seat !== ${seat2}`, 'the guest moves over to another seat', 60000);
  const seat3 = await guest.evaluate(() => G.Walk.seat); assert.ok(seat3 >= 1);
  await until(host, `(HC.units[0].np || {})[${seat3}] === ${gid} && (HC.units[0].np || {})[${seat}] == null && HC.units[0].occ[${seat}] == null`, 'the owner moves the guest\'s seat too', 60000);

  // ----- out and in again; then the driver gets out: the ride is over for the passenger -----
  await guest.evaluate(() => G.Drive.exit()); await until(guest, '!G.Walk.ride && !G.Drive.tr', 'the guest gets out', SEAT_MS).catch(async e => { throw new Error(e.message + ' ' + await guest.evaluate(() => JSON.stringify({ ride: !!G.Walk.ride, tr: G.Drive.tr && [G.Drive.tr.k, G.Drive.tr.t], halt: G.Drive.halt }))); });   // (the climb out takes a second of game time: many slow frames here)
  await until(host, `!Object.keys(HC.units[0].np || {}).length && !G.Net.rideNow()[0][3].includes(${gid + 2})`, 'the seat is free again at the owner\'s', 60000);
  await until(host, `!(G.Net.players.get(${gid}).to[7] & 256)`, 'the guest walks again at the owner\'s', 60000);
  await door(); await until(guest, '!!(G.Drive.near && G.Drive.near.pl)', 'offered again', 60000); await guest.evaluate(() => G.Walk.act('ride'));
  await until(host, `Object.values(HC.units[0].np || {}).includes(${gid})`, 'seated again', 300000);
  // ----- the driver gets out: the car goes over to the passenger's device (Net.give, vhIn), who sits on in the same seat; nothing is left at the owner's -----
  const seatG = await guest.evaluate(() => G.Walk.seat), at0 = await host.evaluate(() => [HC.x, HC.z]);
  await host.evaluate(() => G.Drive.exit(true));
  await until(guest, 'G.Walk.ride && G.Walk.ride.car.net == null && G.Town.cars.includes(G.Walk.ride.car) && !!G.Walk.ride.car.own', 'the car comes over to the passenger', 120000);
  assert.equal(await guest.evaluate(() => G.Walk.seat), seatG, 'in the same seat');
  assert.ok(await host.evaluate(() => !G.Town.cars.includes(HC) && !G.Walk.ride), 'the owner is out, the car is no longer the owner\'s');
  await until(host, `(()=>{ const pl = G.Net.players.get(${gid}); return pl && pl.vn === 1 && pl.vu[0].car.net === ${gid} })()`, 'the owner sees the car in the guest\'s poses now', 120000);
  const parked = page => page.evaluate(at => G.Walk.w.insts.filter(i => i && i.id === 'car' && Math.hypot(i.x + i.d[0] / 2 - at[0], i.z + i.d[2] / 2 - at[1]) < 40).length, at0);
  assert.equal(await parked(host), 0, 'nothing parked at the owner\'s'); assert.equal(await parked(guest), 0, 'nor at the guest\'s');
  console.log('the car went over to the passenger');

  // ----- the guest moves over to the free wheel and drives; the owner walks up to the guest's car and rides along -----
  await until(guest, 'G.Drive.wheelFree() && !!document.querySelector("[data-act=wheel]")', 'the free-wheel button', SEAT_MS).catch(async e => { throw new Error(e.message + ' ' + await guest.evaluate(() => { const u = G.Walk.ride, c = u && u.car; return JSON.stringify({ free: G.Drive.wheelFree(), seat: G.Walk.seat, tr: !!G.Drive.tr, halt: G.Drive.halt, mode: c && c.mode, net: c && c.net, first: c && c.units[0] === u, occ: u && u.occ.map(o => typeof o === 'string' ? o : o ? 'obj' : 0), btn: !!document.querySelector('[data-act=wheel]'), label: G.Drive.label, errs: [...G.Guard.errs.values()].map(e => e.sys + ' ×' + e.n + ': ' + e.msg + ' ' + e.stack.split('\n').slice(1, 4).join(' ')) }); })); });
  await guest.evaluate(() => G.Walk.act('wheel'));
  await until(guest, 'G.Walk.seat === 0 && !G.Drive.tr && G.Walk.ride.car.mode === "you"', 'the guest at the wheel', SEAT_MS);
  // a page walks up to the door of a seat of another player's car (as drawn there)
  const doorOf = (page, owner, seat) => page.evaluate((owner, seat) => { const pl = G.Net.players.get(owner), u = pl.vu[0], D = G.Drive, [a, b] = D.seatAB(u, seat), hw = (u.veh.hw || u.wid / 2) + .8, [x, z] = D.world(u, a, Math.sign(b || 1) * hw), p = G.Walk.p; p.fly = false; Object.assign(p, { x, z, y: u.y + .2, vy: 0 }); p.yaw = Math.atan2(u.x - x, u.z - z); }, owner, seat);
  await until(host, `(()=>{ const pl = G.Net.players.get(${gid}); return pl && pl.vn === 1 })()`, 'the guest\'s car is drawn at the owner\'s', 60000);
  await doorOf(host, gid, seatG);
  await until(host, `!!(G.Drive.near && G.Drive.near.pl && G.Drive.near.pl.id === ${gid} && G.Drive.near.n >= 1)`, 'the owner is offered a seat in the guest\'s car', 60000);
  await host.evaluate(() => G.Walk.act('ride'));
  await until(host, `G.Walk.ride && G.Walk.ride.car.net === ${gid} && G.Drive.sit === 1 && !G.Drive.tr`, 'the owner rides with the guest', SEAT_MS);
  await until(guest, 'Object.values(G.Walk.ride.car.np || {}).includes(0)', 'the guest\'s device keeps the seat for the owner', 60000);
  { const h0 = await host.evaluate(() => [G.Walk.p.x, G.Walk.p.z]); await guest.evaluate(() => { G.Walk.keys.KeyW = true; });
    await until(host, `Math.hypot(G.Walk.p.x - ${h0[0]}, G.Walk.p.z - ${h0[1]}) > 6`, 'the guest drives the owner along', 240000);
    await guest.evaluate(() => { G.Walk.keys.KeyW = false; G.Walk.ride.car.v = 0; }); }   // (stopped at once: braking is not what this test is about, and late in a long run a cloud page gets few frames)
  console.log('the guest drives the owner');

  // ----- the guest gets out: back to the owner, in the passenger seat; the guest walks up to the driver's door and takes the free wheel:
  // the car goes over to the guest again, and the owner rides on in the same seat -----
  const seatH = await host.evaluate(() => G.Walk.seat);
  await guest.evaluate(() => G.Drive.exit(true)); await until(guest, '!G.Walk.ride && !G.Drive.tr', 'the guest is out', 120000);
  await until(host, `G.Walk.ride && G.Walk.ride.car.net == null && G.Walk.seat === ${seatH} && G.Town.cars.includes(G.Walk.ride.car)`, 'the car comes back to the owner', 120000);
  await until(guest, '(()=>{ const pl = G.Net.players.get(0); return pl && pl.vn === 1 && G.Net.seatFree(pl, 0, 0) })()', 'the guest sees the owner\'s car with its wheel free', 120000);
  await doorOf(guest, 0, 0);
  await until(guest, '!!(G.Drive.near && G.Drive.near.pl && G.Drive.near.n === 0)', 'the guest is offered the free wheel of the owner\'s car', 60000);
  await until(guest, '/Drive/.test((document.querySelector("#acts .selname") || {}).textContent || "")', 'the "Drive" offer over the green button', 30000);
  await guest.evaluate(() => G.Walk.act('ride'));
  await until(guest, 'G.Walk.ride && G.Walk.ride.car.net == null && G.Walk.seat === 0 && G.Walk.ride.car.mode === "you" && G.Town.cars.includes(G.Walk.ride.car)', 'the car goes over to the guest at the wheel', 180000);
  await until(host, `G.Walk.ride && G.Walk.ride.car.net === ${gid} && G.Walk.seat === ${seatH}`, 'the owner rides on in the same seat, now in the guest\'s car', 120000);
  await until(guest, `(G.Walk.ride.np || {})[${seatH}] === 0`, 'the guest\'s device keeps the owner\'s seat', 60000);
  console.log('the wheel taken from outside');

  // ----- everybody out: the guest leaves (the car goes to the owner), the owner leaves alone: parked as furniture, at both -----
  await guest.evaluate(() => G.Drive.exit(true));
  await until(host, 'G.Walk.ride && G.Walk.ride.car.net == null', 'back to the owner once more', 120000);
  await host.evaluate(() => G.Drive.exit(true)); await until(host, '!G.Walk.ride', 'the owner is out', 120000);
  const furn = page => page.evaluate(() => G.Walk.w.insts.some(i => i && i.id === 'car' && Math.hypot(i.x + i.d[0] / 2 - G.Walk.p.x, i.z + i.d[2] / 2 - G.Walk.p.z) < 40));
  await until(host, `(${'G.Walk.w.insts.some(i => i && i.id === "car" && Math.hypot(i.x + i.d[0] / 2 - G.Walk.p.x, i.z + i.d[2] / 2 - G.Walk.p.z) < 40)'}) || G.Town.cars.some(c => c.own && c.mode === 'park' && c.net == null)`, 'parked at the owner\'s (as furniture, or as a vehicle where there is no room)', 60000);
  if (await furn(host)) await until(guest, `G.Walk.w.insts.some(i => i && i.id === 'car' && Math.hypot(i.x + i.d[0] / 2 - G.Walk.p.x, i.z + i.d[2] / 2 - G.Walk.p.z) < 60)`, 'the parked car shows at the guest\'s too', 60000);
  await until(guest, '!G.Walk.ride && !G.Net.players.get(0).vn', 'nobody rides', 60000);
  console.log('pax ok');
} finally { await browser.close(); server.close(); }

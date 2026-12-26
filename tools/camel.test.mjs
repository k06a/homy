// Riding a camel (78_drive.js stride / kneel, 81_net.js paced; camel homes of GENV.gw 30 in 31_terrain.js lair): node tools/camel.test.mjs
// A desert world: camels live by oases, the same for the same seed; one rests kneeling, the 🐪 button, it kneels for the rider and rises,
// the ride is between a run and a car and sways from side to side; a guest sees the rider in the saddle, the camel pace, sway and kneel.
// Same meeting point and browser set-up as pax.test.mjs.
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
const until = async (p, js, what, ms = 240000) => { const t = Date.now(); for (;;) { const v = await p.evaluate(js).catch(() => false); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + (what || js) + ' ' + await p.evaluate(() => JSON.stringify(window.G ? { st: G.Net.st, role: G.Net.role, mq: G.Net.linked(), game: G.Game.state, inWorld: G.Net.inWorld, peers: G.Net.peers.size, knocks: G.Net.knocks.size, links: [...G.Net.peers.values()].map(P => P.link ? { k: P.k, open: P.open, ready: P.ready, out: P.out.length, bi: P.bi, bo: P.bo, next: P.link.next, got: P.link.got.size, seq: P.link.seq, un: P.link.un.size, unB: P.link.unB, rto: P.link.rto, moved: Math.round(performance.now() - P.link.moved), heard: Math.round(performance.now() - P.link.heard), dead: P.link.dead, low: !!P.r.onbufferedamountlow, thr: P.r.bufferedAmountLowThreshold } : { k: P.k, direct: 1, open: P.open }) } : { noG: document.readyState })).catch(e => String(e))); await sleep(300); } };
const shot = async (p, name) => { if (SHOTS) { await sleep(1500); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); } };

const P = { site: ['forest'], biome: 'desert', town: 0 };
try {
  // ----- the owner makes a desert world: camels live by oases, in the same places for the same seed -----
  const host = await open(URL0, 'host');
  await until(host, 'window.G && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'library');
  await host.evaluate(P => { Object.assign(G.P, P); G.UIStart.setSeed(777); }, P);
  await sleep(1500); await host.evaluate(() => { G.Game.play(); }); await until(host, '!!G.Walk.w && G.Game.state === "walk"', 'host world');
  const homes = await host.evaluate(() => { const T = G.Walk.w.T, p = G.Walk.p, q = () => T.lairs(p.x - 600, p.z - 600, p.x + 600, p.z + 600, []).filter(l => l.sp === 'camel').map(l => [l.kind, l.x, l.y, l.z, l.n].join()).sort(); const a = q(); T.lc.clear(); return [T.gw, a, q()]; });
  assert.ok(homes[0] >= 30, 'a world of GENV.gw 30 or later'); assert.ok(homes[1].length > 3, 'camel homes around a desert home: ' + homes[1].length);
  assert.deepEqual(homes[1], homes[2], 'the homes follow from the seed alone'); assert.ok(homes[1].some(h => h.startsWith('oasis')), 'an oasis among them');
  await host.evaluate(() => { const W = G.Walk, p = W.p, L = W.w.T.lairs(p.x - 600, p.z - 600, p.x + 600, p.z + 600, []).filter(l => l.sp === 'camel'); L.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    p.fly = true; Object.assign(p, { x: L[0].x - 20, z: L[0].z - 20, y: L[0].y + 20, vy: 0 }); });   // over the nearest home: the land loads, its camels come out
  await until(host, 'G.Fauna.list.some(c => c.it.id === "camel" && c.home)', 'a camel of a home is out', 180000);

  // ----- it rests kneeling, the 🐪 button, and in: it kneels, takes the rider and rises -----
  await host.evaluate(() => { const W = G.Walk, p = W.p, c = G.Fauna.list.find(c => c.it.id === 'camel' && c.home); window.CM = c; c.go = false; c.wait = 1e9; W.night = false; p.fly = false;
    Object.assign(p, { x: c.x + Math.cos(c.yaw) * 4.5, z: c.z - Math.sin(c.yaw) * 4.5, y: c.y + .2, vy: 0 }); p.yaw = Math.atan2(c.x - p.x, c.z - p.z);
    window.step = n => { for (let i = 0; i < n; i++) { G.Walk.update(1 / 60); for (const o of G.Fauna.list) if (o !== CM && o.it.id === 'camel' && Math.hypot(o.x - p.x, o.z - p.z) < 14) { const a = Math.atan2(o.x - p.x, o.z - p.z); o.x = p.x + Math.sin(a) * 14; o.z = p.z + Math.cos(a) * 14; o.tx = o.x; o.tz = o.z; } } }; step(260); });   // the rest of the herd stays a little away, so the button is for this one
  assert.ok(await host.evaluate(() => CM.kn > .95), 'a camel left standing kneels down to rest');
  await until(host, 'G.Drive.label === "camel0"', 'the mount button next to the camel', 30000);
  assert.ok(await host.evaluate(() => /Mount/.test(document.querySelector('#acts').textContent)), 'the button says Mount');
  const climb = await host.evaluate(() => { G.Walk.act('ride'); const u = G.Walk.ride, r = []; for (let i = 0; i < 200 && G.Drive.tr; i++) { step(1); if (i % 10 === 0) r.push([+(u.inst.act || 0).toFixed(2), +G.Drive.sit.toFixed(2)]); } return { id: u.id, r, solo: G.Fauna.list.indexOf(CM) < 0, same: u.beast === CM }; });
  assert.equal(climb.id, 'camel'); assert.ok(climb.same, 'the camel next to the player is mounted'); assert.ok(climb.solo, 'while ridden the camel is a vehicle, not an animal of the list');
  assert.ok(climb.r[0][0] > .9, 'a resting camel stays down for the rider: ' + JSON.stringify(climb.r[0]));
  assert.ok(climb.r.some(([k, s]) => k > .9 && s > 0 && s < 1), 'the rider climbs on while it kneels');
  assert.ok(climb.r[climb.r.length - 1][0] < .1, 'and it stands up again');

  // ----- the ride: between a walk and a car, it paces and sways; the rider's eyes sway with the saddle -----
  // the ride goes the way with the longest clear run: a cactus, a palm or the fence of a lot stops a camel as a wall stops a car,
  // and what stands around a desert home follows the seed and the world version, so a fixed heading may meet one
  const ride = await host.evaluate(() => { const W = G.Walk, c = W.ride.car, b = [], e = [], w = W.w;
    const run = (a, ox = c.x, oz = c.z, oy = c.y) => { const sx = Math.sin(a), sz = Math.cos(a); let s = Math.floor(oy + .01), d = 0; for (; d < 200; d++) { for (let q = -4; q <= 4; q++) { const X = Math.floor(ox + sx * d + sz * q), Z = Math.floor(oz + sz * d - sx * q); for (let Y = s + 1; Y < s + 9; Y++) if (w.solid(X, Y, Z)) return d; } const X = Math.floor(ox + sx * d), Z = Math.floor(oz + sz * d); let Y = s; while (Y > s - 15 && !w.solid(X, Y - 1, Z)) Y--; if (Y <= s - 15) return d; s = Y; } return d; };   // feet height s carried along, a step of one cell up at most
    // (a camel of a home rests in its pen now, 79_pen.js: the ride begins on the open ground beside the home, the nearest place with a clear run)
    out: for (let r = 24; r <= 160; r += 12) for (let k = 0; k < 12; k++) { const x = c.x + Math.sin(k * Math.PI / 6) * r, z = c.z + Math.cos(k * Math.PI / 6) * r, g = G.Ground.at(x, z, c.y + 40); if (g == null || w.solid(Math.floor(x), Math.floor(g) + 1, Math.floor(z))) continue; for (let h = 0; h < 8; h++) if (run(h * Math.PI / 4, x, z, g) >= 150) { c.x = x; c.z = z; c.y = g; c.v = 0; G.Town.place(c, 0); break out; } }
    let ba = c.yaw, bd = -1; for (let k = 0; k < 32; k++) { const a = c.yaw + k * Math.PI / 16, d = run(a); if (d > bd) { bd = d; ba = a; } } c.yaw = ba; window.RS = [c.x, c.y, c.z]; G.Drive.tank = 1, W.joy = [0, -1]; for (let i = 0; i < 360; i++) { step(1); if (i > 240) { b.push(c.bank); e.push(G.Walk.p.x * Math.cos(c.yaw) - G.Walk.p.z * Math.sin(c.yaw)); } } G.Drive.tank = 1, W.joy = [0, 0];
    return { run: bd, v: c.v, top: G.Vcls.get(c).top, lo: Math.min(...b), hi: Math.max(...b), gait: c.gait, sc: c.sc != null, flips: b.reduce((n, x, i) => n + (i && Math.sign(x) !== Math.sign(b[i - 1]) ? 1 : 0), 0) }; });
  console.log('ride', JSON.stringify(ride));
  assert.ok(ride.top > 31 && ride.top < 45, 'a camel is faster than a running man and slower than a car: ' + ride.top);
  assert.ok(ride.run >= 150, 'the ride has open ground before it: ' + ride.run);
  assert.ok(ride.v > 25, 'it gets going: ' + ride.v);
  assert.ok(ride.lo < -.03 && ride.hi > .03 && ride.flips >= 4, 'it rolls from side to side as it paces');
  assert.ok(ride.gait > 1.5 && ride.sc, 'longer steps on its own clock at speed');

  // ----- a guest joins: they see the camel with its rider, swaying and kneeling -----
  // (back to where the ride began: it ended by whatever ends the clear run, and there is no second ride from there)
  await host.evaluate(() => { const c = G.Walk.ride.car; [c.x, c.y, c.z] = RS; c.v = 0; G.Town.place(c, 0); G.Net.open(); }); await until(host, 'G.Net.role === "host" && G.Net.linked() === 1', 'host at the meeting point');
  const guest = await open(await host.evaluate(() => G.Net.link()), 'guest');
  await until(host, 'G.Net.knocks.size === 1', 'the knock reaches the owner'); await host.evaluate(() => { G.Net.close(); document.querySelector('#netk [data-act=net-yes]').click(); });
  await until(guest, 'G.Net.inWorld && G.Game.state === "walk" && G.Net.st === "on"', 'the guest is in the world');
  await until(guest, '(()=>{ const pl = G.Net.players.get(0); return pl && pl.vn === 1 && pl.vu[0].id === "camel" })()', 'the owner\'s camel is drawn at the guest\'s');
  await guest.evaluate(() => { const pl = G.Net.players.get(0), u = pl.vu[0], p = G.Walk.p; p.fly = true; Object.assign(p, { x: u.x + 14, y: u.y + 6, z: u.z, vy: 0 }); window.U = u; window.PL = pl; });
  const inSeat = '(()=>{ const c = PL.c, u = U, D = G.Drive, [a, b] = D.seatAB(u, 0), [x, z] = D.world(u, a, b); return !!c && PL.e && Math.hypot(c.x - x, c.z - z) < .4 && c.inst.legs === 1 && c.y > u.y + 4 })()';
  await until(guest, inSeat, 'the guest sees the owner sitting in the saddle', 60000);
  // (two pages drawn in software run the game clock slowly, and the one behind gets hardly any frames: both are stepped here, the poses go out as usual)
  await host.evaluate(() => { G.Walk.keys.KeyW = true; });
  let seen = null;
  for (const t = Date.now(); !seen;) {
    await host.evaluate(() => { for (let i = 0; i < 8; i++) { G.Walk.update(1 / 60); G.Net.tick(1 / 60); } }); await sleep(250);
    seen = await guest.evaluate(() => { for (let i = 0; i < 4; i++) G.Net.tick(1 / 60); const r = window.RB || (window.RB = []); r.push([U.bank, U.gait, U.dv]); if (r.length > 200) r.shift(); const b = r.map(q => q[0]); return U.dv > 3 && Math.min(...b) < -.02 && Math.max(...b) > .02 && U.gait > .8 ? [U.dv, Math.min(...b), Math.max(...b), U.gait] : null; });
    if (Date.now() - t > 240000) assert.fail('the guest does not see the camel pace and sway: ' + await guest.evaluate(() => JSON.stringify(window.RB.slice(-5))));
  }
  console.log('guest sees', JSON.stringify(seen));
  await host.evaluate(() => { G.Walk.keys.KeyW = false; });
  await until(guest, inSeat, 'the rider is still in the saddle after the ride', 60000);
  await host.evaluate(() => { G.Walk.ride.car.v = 0; }); await sleep(8000);   // it stands: the guest's slow frames see it stop
  await host.evaluate(() => { G.Drive.exit(); });
  let knelt = false;
  for (const t = Date.now(); !(await host.evaluate(() => !G.Walk.ride && !G.Drive.tr));) {
    await host.evaluate(() => { for (let i = 0; i < 2; i++) { G.Walk.update(1 / 60); G.Net.tick(1 / 60); } }); await sleep(250);
    knelt = knelt || await guest.evaluate(() => { for (let i = 0; i < 4; i++) G.Net.tick(1 / 60); const pl = G.Net.players.get(0); return !!(pl && pl.vn === 1 && pl.vu[0].inst.act > .7); });
    if (process.env.DBG) console.log(await host.evaluate(() => { const T = G.Drive.tr, u = G.Walk.ride; return [T && T.k, T && T.t.toFixed(2), u && (u.jy || 0).toFixed(2), u && (u.inst.act || 0).toFixed(2)].join(); }), await guest.evaluate(() => { const pl = G.Net.players.get(0), u = pl && pl.vn && pl.vu[0]; return u ? [(u.dv || 0).toFixed(2), (u.inst.act || 0).toFixed(2), (G.Ground.at(u.x, u.z, u.y + 5.8) - u.y).toFixed(2), pl.to[10].toFixed(2), u.y.toFixed(2)].join() : 'none ' + (pl && pl.to && pl.to[8]); }));
    if (Date.now() - t > 240000) assert.fail('the owner did not get off');
  }
  assert.ok(knelt, 'the guest sees the camel kneel to let the rider off');
  await until(host, '!G.Walk.ride && !G.Drive.tr && G.Fauna.list.includes(CM)', 'off: the camel is an animal of the list again', 300000);
  await until(guest, '!G.Net.players.get(0).vn', 'and the guest sees the owner on foot', 120000);
  console.log('camel ok');
} finally { await browser.close(); server.close(); }

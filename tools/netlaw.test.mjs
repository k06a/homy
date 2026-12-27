// The police of every player are seen by the others when playing together (79_law.js Law.netRows / netIn, 81_net.js 'lw'):
// node tools/netlaw.test.mjs. An owner and a guest in separate browser profiles, a small MQTT broker of this test as the meeting point
// @parts LINK=direct,relay
// LINK=relay: only the way round through the meeting point (v278), as on a network with no direct way between the devices.
// 1. the owner is wanted: the guest sees the same patrol cars at the same places, a helicopter and the officers on foot;
// 2. the guest is wanted: the owner sees the guest's police (the owner passes it on); 3. called off: the copies go.
// 4. the police are each player's own: the guest, driven home by the police, reloads the page (as when the owner updates the game and the
// guests follow): the ride goes on, and the owner's parole (sent to the guest inside the world) never becomes the guest's.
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
  await p.evaluateOnNewDocument((port, nick, relay) => { localStorage.setItem('hsh.netb', JSON.stringify([`ws://127.0.0.1:${port}/mqtt`])); localStorage.setItem('hsh.netice', '[]'); if (relay) localStorage.setItem('hsh.netpol', '"relay"'); localStorage.setItem('hsh.lang', '"en"'); localStorage.setItem('hsh.seen', '99999'); if (nick) localStorage.setItem('hsh.nick', JSON.stringify(nick)); }, PORT, name === 'host' ? 'Anton' : name === 'guest' ? 'Mila' : '', process.env.LINK === 'relay');
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 0 }); return p;   // two pages load the big page at once: on a small CI machine that takes longer than the default 30 s
};
const until = async (p, js, what, ms = 240000) => { const t = Date.now(); for (;;) { const v = await p.evaluate(js).catch(() => false); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + (what || js) + ' ' + await p.evaluate(() => JSON.stringify(window.G ? { st: G.Net.st, role: G.Net.role, mq: G.Net.linked(), game: G.Game.state, inWorld: G.Net.inWorld, peers: G.Net.peers.size, knocks: G.Net.knocks.size, links: [...G.Net.peers.values()].map(P => P.link ? { k: P.k, open: P.open, ready: P.ready, out: P.out.length, bi: P.bi, bo: P.bo, next: P.link.next, got: P.link.got.size, seq: P.link.seq, un: P.link.un.size, unB: P.link.unB, rto: P.link.rto, moved: Math.round(performance.now() - P.link.moved), heard: Math.round(performance.now() - P.link.heard), dead: P.link.dead, low: !!P.r.onbufferedamountlow, thr: P.r.bufferedAmountLowThreshold } : { k: P.k, direct: 1, open: P.open }) } : { noG: document.readyState })).catch(e => String(e))); await sleep(300); } };

try {
  const host = await open(URL0, 'host');
  await until(host, 'window.G && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'library');
  await host.evaluate(() => { Object.assign(G.P, { site: ['town'], biome: 'meadow', town: 2 }); G.UIStart.setSeed(20261129); });
  await sleep(1500); await host.evaluate(() => { G.Game.play(); }); await until(host, '!!G.Walk.w && G.Game.state === "walk"', 'host world');
  await sleep(3000);
  await host.evaluate(() => G.Net.open()); await until(host, 'G.Net.role === "host" && G.Net.linked() === 1', 'host at the meeting point');
  const link = await host.evaluate(() => G.Net.link());
  const guest = await open(link, 'guest');
  await until(host, 'G.Net.knocks.size === 1', 'the knock reaches the owner');
  await host.evaluate(() => { G.Net.close(); document.querySelector('#netk [data-act=net-yes]').click(); });
  await until(guest, 'G.Net.inWorld && G.Game.state === "walk" && G.Net.st === "on"', 'the guest is in the world');
  await until(host, 'G.Net.players.size === 1', 'the owner sees the guest');
  console.log('joined', await guest.evaluate(() => G.Net.peers.get('host').link ? 'round through the meeting point' : 'direct'));
  // the guest stands next to the owner, so that both see the same street
  await guest.evaluate(() => { const p = G.Walk.p; p.x += 6; p.fly = false; });
  // police of one page (a car out of the station, a helicopter, two officers on foot), seen by the other: the copies near the originals
  const make = pg => pg.evaluate(() => { const L = G.Law, p = G.Walk.p; L.wanted(); L.next = 1e9; L.send(); const c = L.cars[0]; return !!c; });
  const shown = pg => pg.evaluate(() => { const L = G.Law; if (!L.cars.length) return null; const c = L.cars.find(c => !c.hid); if (!c) return null;
    if (!L.air.length) L.chopper(); if (!L.cops.length) L.out(c); return { cars: L.cars.filter(c => !c.hid).map(c => [c.x, c.z]), air: L.air.map(h => [h.x, h.z]), cops: L.cops.map(o => [o.x, o.z]) }; });
  const seen = (pg, from) => pg.evaluate(f => { const L = G.Law, E = [...L.rem.entries()].find(([k]) => k === f); if (!E) return null; const m = [...E[1].m.values()];
    return { cars: m.filter(o => o.units && G.Town.cars.includes(o)).map(c => [c.x, c.z]), air: G.Law.rh.map(h => [h.x, h.z]), cops: G.Law.rp.map(o => [o.x, o.z]) }; }, from);
  const near = (a, b, r) => a.every(([x, z]) => b.some(([X, Z]) => Math.hypot(x - X, z - Z) < r));
  for (const [who, pg, other, from] of [['owner', host, guest, 0], ['guest', guest, host, await guest.evaluate(() => G.Net.pid)]]) {
    assert.ok(await make(pg), who + ': a patrol car');
    let mine = null; for (let i = 0; i < 120 && !(mine = await shown(pg)); i++) await sleep(1000);
    assert.ok(mine, who + ': the car is on its way');
    let theirs = null;
    for (let i = 0; i < 60; i++) { await sleep(1000); mine = await shown(pg); theirs = await seen(other, from); if (theirs && theirs.cars.length === mine.cars.length && theirs.air.length === mine.air.length && theirs.cops.length >= 2) break; }
    assert.ok(theirs, `${who}'s police reach the other player`);
    assert.ok(theirs.cars.length === mine.cars.length && near(mine.cars, theirs.cars, 40), `${who}'s cars where they are: ${JSON.stringify({ mine, theirs })}`);
    assert.ok(theirs.air.length === mine.air.length && near(mine.air, theirs.air, 60), `${who}'s helicopter: ${JSON.stringify({ mine, theirs })}`);
    assert.ok(theirs.cops.length >= 2 && near(mine.cops, theirs.cops, 20), `${who}'s officers: ${JSON.stringify({ mine, theirs })}`);
    console.log(`${who}: ${mine.cars.length} car(s), ${mine.air.length} helicopter(s), ${mine.cops.length} officers seen by the other player`);
    // called off: the copies go
    await pg.evaluate(() => { const L = G.Law; L.reset(G.Walk.w); });
    await until(other, `(() => { const E = G.Law.rem.get(${from}); return (!E || !E.m.size) && !G.Town.cars.some(c => c.nrem && c.net === ${from}); })()`, `${who}'s police gone on the other side`, 30000);
    console.log(`${who}: called off, the copies are gone`);
  }
  // 4. a guest's own police story outlives a reload; the owner's stays the owner's
  await host.evaluate(() => { const L = G.Law; L.st = 6; L.t = 150; });
  await guest.evaluate(() => { const L = G.Law, w = G.Walk.w; L.reset(w); G.Ent.kinds.law.load([{ s: 5 }], 2, w); });
  await until(guest, '!G.Law.pend && G.Law.st === 5 && !!G.Walk.ride && G.Law.car && G.Walk.ride.car === G.Law.car', 'the guest on the ride home', 120000);
  await sleep(3000);
  const rid = await guest.evaluate(() => { const c = G.Law.car; return [c.x, c.z]; });
  await guest.reload({ waitUntil: 'domcontentloaded', timeout: 0 });
  for (let i = 0; i < 240; i++) {
    if (await guest.evaluate(() => !!(window.G && G.Net.inWorld && G.Game.state === 'walk' && G.Net.st === 'on')).catch(() => false)) break;
    await host.evaluate(() => { const b = G.Net.knocks.size && document.querySelector('#netk [data-act=net-yes]'); if (b) b.click(); }).catch(() => {}); await sleep(1000);
  }
  await until(guest, '!G.Law.pend && G.Law.st === 5', 'the guest\'s ride comes back after the reload', 180000);
  const back = await guest.evaluate(() => { const L = G.Law, c = L.car, W = G.Walk; return { st: L.st, k: c && c.lg && c.lg.k, ride: !!(W.ride && c && W.ride.car === c), at: c && [c.x, c.z] }; });
  assert.ok(back.st === 5 && back.ride && back.k === 'home', 'the guest rides home again after the reload: ' + JSON.stringify(back));
  assert.ok(Math.hypot(back.at[0] - rid[0], back.at[1] - rid[1]) < 40, 'from where the car was: ' + JSON.stringify({ back, rid }));
  assert.equal(await host.evaluate(() => G.Law.st), 6, 'the owner is still on parole');
  console.log('guest reload: the ride home goes on, the owner\'s parole stays the owner\'s');
  console.log('ok');
} finally { await browser.close(); server.close(); }

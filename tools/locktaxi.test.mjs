// The taxi (79_taxi.js) on the world tick of Lock (71_lock.js), played together: node tools/locktaxi.test.mjs
// An owner and a guest in separate browser profiles, a small MQTT broker of this test as the meeting point. The owner calls a taxi: its
// rider must have the same state on both devices at every tick they both stepped, the guest must draw the car where the owner's car is at
// the same tick (while it comes and waits), hide it while the owner rides inside (then it is the owner's vehicle), and draw it again driving off.
import { undrawn } from './undrawn.mjs';
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import fs from 'node:fs';
import http from 'node:http';
import assert from 'node:assert';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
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
const open = async (url, name, w = 360, h = 260) => {
  const ctx = await browser.createBrowserContext(), p = await ctx.newPage(); if (!SHOTS) await undrawn(p);
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: true });
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/WebGL|GroupMarker|GPU stall|Failed to load resource/.test(t)) console.log(`[${name}]`, t.slice(0, 600)); });
  p.on('pageerror', e => console.log(`[${name} pageerror]`, e.stack || e.message));
  p.on('error', e => console.log(`[${name} crashed]`, e && e.message));
  await p.evaluateOnNewDocument((port, nick, relay) => { localStorage.setItem('hsh.netb', JSON.stringify([`ws://127.0.0.1:${port}/mqtt`])); localStorage.setItem('hsh.netice', '[]'); if (relay) localStorage.setItem('hsh.netpol', '"relay"'); localStorage.setItem('hsh.lang', '"en"'); localStorage.setItem('hsh.seen', '99999'); if (nick) localStorage.setItem('hsh.nick', JSON.stringify(nick)); }, PORT, name === 'host' ? 'Anton' : name === 'guest' ? 'Mila' : '', process.env.LINK === 'relay');
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 0 }); return p;   // two pages load the big page at once: on a small CI machine that takes longer than the default 30 s
};
const until = async (p, js, what, ms = 240000) => { const t = Date.now(); for (;;) { const v = await p.evaluate(js).catch(() => false); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + (what || js) + ' ' + await p.evaluate(() => JSON.stringify(window.G ? { st: G.Net.st, role: G.Net.role, mq: G.Net.linked(), game: G.Game.state, inWorld: G.Net.inWorld, peers: G.Net.peers.size, knocks: G.Net.knocks.size, links: [...G.Net.peers.values()].map(P => P.link ? { k: P.k, open: P.open, ready: P.ready, out: P.out.length, bi: P.bi, bo: P.bo, next: P.link.next, got: P.link.got.size, seq: P.link.seq, un: P.link.un.size, unB: P.link.unB, rto: P.link.rto, moved: Math.round(performance.now() - P.link.moved), heard: Math.round(performance.now() - P.link.heard), dead: P.link.dead, low: !!P.r.onbufferedamountlow, thr: P.r.bufferedAmountLowThreshold } : { k: P.k, direct: 1, open: P.open }) } : { noG: document.readyState })).catch(e => String(e))); await sleep(300); } };


// Two devices step the same Lock agents (src/game/71_lock.js): every tick both know is compared by the hash of every agent.
const same = async (A, B, what) => {
  const [a, b] = await Promise.all([A, B].map(p => p.evaluate(() => { const T = G.Lock.trace, out = {}; for (const [t, m] of T) out[t] = [...m].sort().map(x => x.join(':')).join(' '); return { n: G.Lock.n, out, sent: G.Lock.sent, got: G.Lock.got, fixes: G.Lock.fixes }; })));
  const lo = Math.max(Math.min(...Object.keys(a.out).map(Number)), Math.min(...Object.keys(b.out).map(Number))), hi = Math.min(a.n, b.n) - 40;   // (the last two seconds may still be stepped back by a late event)
  let n = 0, bad = []; for (let t = lo; t <= hi; t++) { if (a.out[t] === undefined || b.out[t] === undefined) continue; n++; if (a.out[t] !== b.out[t]) bad.push(t); }
  console.log(`${what}: ${n} ticks compared (${lo}..${hi}), ${bad.length} differ; events sent ${a.sent}/${b.sent}, got ${a.got}/${b.got}, corrections ${a.fixes}`);
  if (bad.length) console.log('first difference at', bad[0], '\n owner:', a.out[bad[0]], '\n guest:', b.out[bad[0]]);
  return { n, bad: bad.length };
};
try {
  const host = await open(URL0, 'host');
  await until(host, 'window.G && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'library');
  await host.evaluate(P => { Object.assign(G.P, P); G.UIStart.setSeed(20261129); }, { ...TOWN, site: ['town'] });   // (the street of tools/shots/289.mjs)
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
  await until(guest, 'G.Lock.synced', 'the guest has the world clock');
  // headless pages take seconds to draw a frame: the test steps the game itself (the frames of the walk without drawing, as tools/taxi.test.mjs)
  for (const p of [host, guest]) await p.evaluate(() => { window.RUN = s => { const W = G.Walk, w = W.w; for (let i = 0; i < s * 30; i++) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); } return G.Lock.n; }; });
  // small steps with the messages flowing in between (a burst of 20 ticks would outrun the 6 ticks an event is stamped ahead)
  // (and each step waits till the other device has every event of it: a slow runner delivered them up to 78 ticks late)
  const count = p => p.evaluate(() => [G.Lock.sent, G.Lock.got, G.Lock.at()]);
  let level = async () => {};
  const both = async s => { for (let k = 0; k < s * 5; k++) {
    await level();
    await Promise.all([host, guest].map(p => p.evaluate(() => RUN(.2)))); await sleep(15);
    for (let i = 0; i < 400; i++) { const [a, b] = await Promise.all([count(host), count(guest)]); if (b[1] - got0 >= a[0] - sent0) break; await sleep(10); }
  } };
  // the game's own frames are held: they ran beside the steps of the test, more of them on one page than on the other, and the clocks of
  // the two devices drifted apart by seconds. The guest's clock is asked for until it stands with the owner's
  for (const p of [host, guest]) await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await sleep(500); let [[sent0], [, got0]] = await Promise.all([count(host), count(guest)]);
  { let k = 0, off = 0; for (; k < 90; k++) { await both(1); const [a, b] = await Promise.all([count(host), count(guest)]); off = b[2] - a[2]; if (k > 3 && Math.abs(off) < 4) break; } console.log(`the clocks stand together after ${k} s of the game, ${off.toFixed(2)} ticks apart`); assert.ok(Math.abs(off) < 4, 'the guest has the clock of the owner'); }
  // From here on the two are stepped alike and the guest asks for the time no more: the time of an answer on its way is told by the clock on
  // the wall, the steps of the test are another clock, and under load the guest was put 50 ticks ahead of the owner
  await guest.evaluate(k => { const L = G.Lock; L.sync = () => {}; L.rate = 20; L.B = { k, t: L.gs }; }, (await count(host))[2]);
  level = async () => { const d = (await count(host))[2] - (await count(guest))[2]; if (d > .5) await guest.evaluate(s => RUN(s), d / 20); };   // (a step the owner took alone: getting in and out)
  const both0 = s => Promise.all([host, guest].map(p => p.evaluate(s => RUN(s), s)));
  // every tick: where the owner's car is (host) and where the guest draws it
  for (const p of [host, guest]) await p.evaluate(() => { G.Lock.trace = new Map(); G.Law.harm = () => false; window.REC = new Map(); const W0 = G.Walk.update;
    G.Walk.update = function (dt) { W0.call(this, dt); const T = G.Taxi, c = G.Net.role === 'host' ? T.car : G.Town.cars.find(c => c.tlk); const a = [...G.Lock.A.values()].find(a => a.k === 'taxi' && !a.gone);
      REC.set(G.Lock.n, { c: c && !c.hid && G.Town.cars.includes(c) ? [c.x, c.z] : null, ph: a && a.s ? a.s.ph : -1, st: T.st, x: c && c.lg && c.lg.l && a && a.s ? (() => { const L = c.lg, q = G.Navi.at(L.l, L.s), dx = c.x - q.x, dz = c.z - q.z; return [+L.s.toFixed(1), +a.s.s.toFixed(1), +(c.lo || 0).toFixed(1), +(dx * Math.cos(q.yaw) - dz * Math.sin(q.yaw)).toFixed(1), +(dx * Math.sin(q.yaw) + dz * Math.cos(q.yaw)).toFixed(1), c.phy ? 1 : 0, +(c.v || 0).toFixed(1), c.tj || c.tm ? 1 : 0]; })() : c && a && a.s ? [c.ll === G.Lock.line(a.s.r) ? 1 : 0, +(c.ls || 0).toFixed(1), +a.s.s.toFixed(1), c.lh ? c.lh.map(v => +v.toFixed(1)) : null, a.s.h] : null }); if (REC.size > 8000) REC.delete(REC.keys().next().value); }; });
  await guest.evaluate(() => { window.LATE = []; const P0 = G.Lock.put; G.Lock.put = function (e, mine) { if (!mine && e && e.t) LATE.push(G.Lock.n - e.t); return P0.call(this, e, mine); }; });
  const call = await host.evaluate(() => { const p = G.Walk.p; for (const [dx, dz] of [[220, 0], [0, 220], [-220, 0], [0, -220], [160, 160]]) if (G.Taxi.call(p.x + dx, p.z + dz)) return [dx, dz, G.Taxi.st]; return null; });
  console.log('called', JSON.stringify(call)); assert.ok(call, 'a taxi was called');
  const st = () => host.evaluate(() => G.Taxi.st);
  let shot = 0;
  for (let i = 0; i < 200 && await st() === 1; i++) {
    await both(1); await sleep(50);
    // SHOTS=dir: both screens from one spot above the coming taxi at one tick, side by side
    if (SHOTS && !shot && await guest.evaluate(() => !!G.Town.cars.find(c => c.tlk)) && await host.evaluate(() => { const c = G.Taxi.car, L = c && c.lg; return L && L.l && L.l.L - L.s > 60 && c.dist > 150; })) {
      shot = 1; const at = await host.evaluate(() => { const c = G.Taxi.car, L = c.lg, a = G.Navi.at(L.l, Math.min(L.l.L, L.s + 24)); return [a.x, a.z, c.y]; });
      const cam = at => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; G.Walk.dayT = 420; Object.assign(p, { x: at[0] - 26, y: at[2] + 26, z: at[1] - 26, vy: 0, yaw: Math.PI / 4, pitch: -.62 });
        const N = G.Net; if (!N._body) { N._body = N.body; N.body = () => null; } for (const pl of N.players.values()) N.unbody(pl); return 1; };
      const n = await Promise.all([host, guest].map(p => p.evaluate(() => G.Lock.n))), T = Math.max(...n) + 12;
      for (const p of [host, guest]) await p.evaluate(T => { G.Lock.cap = T; }, T);
      // both at the moment T exactly: the owner's clock to T (its car is where it is at T), the guest's clock held at T (its rider drawn at T)
      for (let k = 0; k < 40 && await guest.evaluate(T => RUN(Math.max(.05, (T - G.Lock.n) / 20 + .05)) < T, T); k++);
      for (let k = 0; k < 80 && await host.evaluate(T => G.Lock.gt < T - 1.5 && (RUN(Math.max(.05, (T - 1.5 - G.Lock.gt) / 20)), true), T); k++);
      await host.evaluate(T => { const W = G.Walk; for (let i = 0; i < 4 && G.Lock.gt < T - 1e-6; i++) W.update(Math.min(.25, (T - G.Lock.gt) / 20 + 1e-9)); return G.Lock.gt; }, T);
      await guest.evaluate(T => { const L = G.Lock; L._at = L.at; L.at = () => T; G.Walk.update(1e-4); return L.f; }, T);
      for (const p of [host, guest]) await p.evaluate(() => { const p = G.Walk.p; window.P0 = { x: p.x, y: p.y, z: p.z, fly: p.fly }; G.Taxi.hold = 1; });   // (the owner's car stands for the picture; the player comes back after it)
      for (const p of [host, guest]) { await p.setViewport({ width: 640, height: 420, deviceScaleFactor: 1, hasTouch: true }); await p.evaluate(cam, at); }
      for (let k = 0; k < 3; k++) { for (const p of [host, guest]) await p.evaluate(async () => { const w = G.Walk.w, p = G.Walk.p, t = performance.now(); w.fogR = G.Quality.view(); do { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } while (!w._idle && performance.now() - t < 8000); return w._idle; }); /* yields: the page goes on ticking with the other player while its land comes */ await sleep(6000); }
      for (const p of [host, guest]) await p.evaluate(cam, at);
      const t0 = await Promise.all([host, guest].map(p => p.evaluate(() => G.Lock.n)));
      const [A, B] = await Promise.all([host.screenshot({ type: 'png' }), guest.screenshot({ type: 'png' })]);
      fs.writeFileSync(path.join(SHOTS, 'taxi-owner.png'), A); fs.writeFileSync(path.join(SHOTS, 'taxi-guest.png'), B); console.log('shots at ticks', t0.join('/'));
      for (const p of [host, guest]) { await p.setViewport({ width: 360, height: 260, deviceScaleFactor: 1, hasTouch: true }); await p.evaluate(() => { G.Lock.cap = Infinity; const N = G.Net; if (N._body) { N.body = N._body; delete N._body; } G.Taxi.hold = 0; Object.assign(G.Walk.p, P0, { vy: 0 }); if (G.Lock._at) { G.Lock.at = G.Lock._at; delete G.Lock._at; } }); }
    }
  }
  console.log('host taxi stage', await st());
  assert.equal(await st(), 2, 'the taxi came and waits');
  await both(2);
  // the owner gets in the back and rides a while
  const b = await host.evaluate(() => { const T = G.Taxi, c = T.car, u = c.units[0], p = G.Walk.p, D = G.Drive, [a, b] = D.seatAB(u, 2), [x, z] = D.world(u, a, Math.sign(b) * (u.wid / 2 + 1.5));
    p.fly = false; p.x = x; p.z = z; p.y = c.y + 1; RUN(.1); const n = D.find(p); D.near = n; G.Walk.act('ride'); for (let i = 0; i < 60 && D.tr; i++) RUN(1 / 30); return { st: T.st, ride: G.Walk.ride === u }; });
  console.log('boarded', JSON.stringify(b)); assert.ok(b.ride, 'the owner is inside');
  for (let i = 0; i < 12; i++) { await both(1); await sleep(50); }
  // out on the way: the taxi drives off
  await host.evaluate(() => { G.Drive.exit(true); RUN(.2); });
  for (let i = 0; i < 25 && await st() === 5; i++) { await both(1); await sleep(50); }
  await both(3);
  const r = await same(host, guest, 'taxi');
  const [H, Gs] = await Promise.all([host, guest].map(p => p.evaluate(() => [...REC.entries()])));
  const g = new Map(Gs), D = []; let n = 0, sum = 0, max = 0, hid = 0, rideT = 0, offT = 0, offSeen = 0, comeSeen = 0;
  for (const [t, h] of H) { const q = g.get(t); if (!q) continue;
    if (q.ph === 3 || q.ph === 4) { rideT++; if (!q.c) hid++; continue; }
    if (!h.c) continue; if (q.ph === 5) { offT++; if (q.c) offSeen++; } else if (q.ph === 1 || q.ph === 2) { if (q.c) comeSeen++; }
    if (!q.c) continue; const d = Math.hypot(h.c[0] - q.c[0], h.c[1] - q.c[1]); n++; sum += d; max = Math.max(max, d); D.push(d); }
  D.sort((a, b) => a - b); const p95 = D[Math.floor(D.length * .95)] || 0;
  console.log(`the guest's car against the owner's at the same tick: ${n} ticks, mean ${(sum / Math.max(1, n)).toFixed(2)}, 95% within ${p95.toFixed(2)}, max ${max.toFixed(2)} cells; drawn while coming ${comeSeen}, hidden during the ride ${hid}/${rideT}, drawn driving off ${offSeen}/${offT}`);
  const late = await guest.evaluate(() => LATE); console.log('owner events reach the guest this many ticks after their tick (negative: in time):', late.length ? `min ${Math.min(...late)} mean ${(late.reduce((a, b) => a + b, 0) / late.length).toFixed(1)} max ${Math.max(...late)}` : 'none');
  { const bad = []; for (const [t, h] of H) { const q = g.get(t); if (q && q.c && h.c) { const d = Math.hypot(h.c[0] - q.c[0], h.c[1] - q.c[1]); if (d > 4) bad.push([t, q.ph, +d.toFixed(1)]); } } console.log('ticks over 4 cells apart:', bad.length, JSON.stringify(bad.slice(0, 30))); if (process.env.LDBG) { const HM = new Map(H); for (const [t] of bad.filter((_, i) => i % 15 === 0)) { const h = HM.get(t), q = g.get(t); console.log(t, q.ph, JSON.stringify(h.x), JSON.stringify(q.x), 'host', h.c.map(v => +v.toFixed(1)), 'guest', q.c.map(v => +v.toFixed(1))); } } }
  assert.ok(r.n > 200 && r.bad === 0, 'the same rider states on both devices at every tick');
  assert.ok(comeSeen > 50 && n > 50, 'the guest drew the taxi coming');
  if (!SHOTS) assert.ok(sum / n < 2.5 && p95 < 6, 'where the owner has it');   // (a car that scrapes a wall backs off it on its own body: the copy shows the way until the next correction)   // (a picture stops both devices a while: their clocks part for a moment after it)
  assert.ok(rideT > 0 && hid === rideT, 'hidden while the owner rides inside (Net shows that vehicle)');
  assert.ok(offT === 0 || offSeen > 0, 'drawn again driving off');
  console.log('ok');
} finally { await browser.close(); server.close(); }

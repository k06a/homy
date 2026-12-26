// Repair crews (79_fix.js) on the world tick of Lock (71_lock.js), played together: node tools/lockfix.test.mjs
// An owner and a guest in separate browser profiles, a small MQTT broker of this test as the meeting point. The owner blasts a neighbour's
// house; the builders' site becomes a Lock agent: both devices must have the same state of it at every tick they both stepped (hash of
// every agent per tick), and both draw the truck.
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
  const both = s => Promise.all([host, guest].map(p => p.evaluate(s => RUN(s), s)));
  for (const p of [host, guest]) await p.evaluate(() => { G.Lock.trace = new Map(); G.Law.harm = () => false; G.FIX.wait = 3; G.FIX.hand = 20; G.FIX.clear = 20; G.FIX.trip = 1; G.FIX.trips = 1; G.FIX.late = 2;   /* (not the pace of the hands is looked at here: tools/fixhand.test.mjs) */ const p = G.Walk.p; Object.assign(p, { x: -60, y: 82, z: -4, fly: true }); });
  const off = await guest.evaluate(() => G.Lock.at() - G.Lock.n);
  console.log('clocks: guest ahead of its last tick by', off.toFixed(2), 'ticks; rtt', await guest.evaluate(() => G.Lock.rtt.map(r => r[0].toFixed(0)).join(',')));
  // the owner blasts a neighbour's house: the builders come, on both screens
  await sleep(4000); console.log('damage', await host.evaluate(() => { G.Boom.blast({ x: -60, y: 65, z: 29, n: 3, own: true }); G.Crash.settle(); return new Promise(r => setTimeout(() => r(JSON.stringify(G.Fix.sites.map(s => [s.ph, s.rub.size, s.x0, s.x1, s.z0, s.z1]))), 3000)); }));
  for (let i = 0; i < 60 && !(await host.evaluate(() => [...G.Lock.A.values()].some(a => a.k === 'fix'))); i++) { await both(.5); await sleep(100); }
  for (let i = 0; i < 60 && !(await guest.evaluate(() => [...G.Lock.A.values()].some(a => a.k === 'fix'))); i++) { await both(.5); await sleep(100); }
  const st = p => p.evaluate(() => { const a = [...G.Lock.A.values()].find(a => a.k === 'fix'); if (!a || !a.s) return { none: 1, n: G.Lock.n, at: +G.Lock.at().toFixed(1), A: [...G.Lock.A.keys()], net: G.Net.st, gone: a && a.gone }; const V = a.v, c = V && V.car; return { n: G.Lock.n, ph: a.s.ph, t: a.s.t, w: a.s.w, job: a.s.job ? a.s.job.n : -1, way: !!a.s.rt, car: c ? [+c.x.toFixed(2), +c.z.toFixed(2)] : null, crew: V && V.crew ? V.crew.length : 0 }; });
  const seen = new Set(); let truckBoth = 0, jobs = 0, shot = 0;
  for (let i = 0; i < 400; i++) {
    let [a, b] = await Promise.all([st(host), st(guest)]); if (a.none && b.none && seen.size) break; if (a.none) a = null; if (b.none) { if (i % 5 === 0) console.log('guest has none', JSON.stringify(b)); b = null; }
    if (a) seen.add(a.ph); if (a && b && a.car && b.car) truckBoth++; if (a && b && a.job > 0 && a.job === b.job) jobs = a.job;
    if (i % 5 === 0 || process.env.CLK) console.log('owner', JSON.stringify(a), '\nguest', JSON.stringify(b), process.env.CLK ? await guest.evaluate(() => JSON.stringify([G.Lock.gs, G.Lock.rate, G.Lock.B, G.Lock.rtt.slice(-3)])) : '');
    // SHOTS=dir: both screens from the same spot at the same moment of the work, side by side
    if (SHOTS && !shot && a && b && a.ph === 2 && b.ph === 2 && a.w > 160) {
      shot = 1; const cam = () => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; G.Walk.dayT = 420; Object.assign(p, { x: -57, y: 122, z: -46, vy: 0, yaw: 0, pitch: -.78 }); const N = G.Net; if (!N._body) { N._body = N.body; N.body = () => null; } for (const pl of N.players.values()) N.unbody(pl); return 1; };   // (both stand on one spot: the other player's body would fill the screen)
      const T = Math.max(a.n, b.n) + 10; for (const p of [host, guest]) await p.evaluate(T => { G.Lock.cap = T; }, T);   // both stop at one tick
      for (const p of [host, guest]) { await p.setViewport({ width: 640, height: 420, deviceScaleFactor: 1, hasTouch: true }); await p.evaluate(cam); }
      for (const p of [host, guest]) for (let i = 0; i < 40 && await p.evaluate(T => RUN(Math.max(.05, (T - G.Lock.n) / 20 + .05)) < T, T); i++);
      for (let k = 0; k < 3; k++) { for (const p of [host, guest]) await p.evaluate(async () => { const w = G.Walk.w, p = G.Walk.p, t = performance.now(); w.fogR = G.Quality.view(); do { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } while (!w._idle && performance.now() - t < 8000); return w._idle; }); /* yields: the page goes on ticking with the other player while its land comes */ await sleep(8000); }
      for (const p of [host, guest]) await p.evaluate(cam);
      const t0 = await Promise.all([host, guest].map(p => p.evaluate(() => G.Lock.n)));
      const [A, B] = await Promise.all([host.screenshot({ type: 'png' }), guest.screenshot({ type: 'png' })]);
      fs.writeFileSync(path.join(SHOTS, 'owner.png'), A); fs.writeFileSync(path.join(SHOTS, 'guest.png'), B);
      console.log('shots at ticks', t0.join('/'));
      for (const p of [host, guest]) { await p.setViewport({ width: 360, height: 260, deviceScaleFactor: 1, hasTouch: true }); await p.evaluate(() => { G.Lock.cap = Infinity; const N = G.Net; if (N._body) { N.body = N._body; delete N._body; } }); }
    }
    if (a && a.ph >= 4 && seen.has(2)) break;
    await both(1); await sleep(100);
  }
  const r = await same(host, guest, 'repair crew');
  assert.ok(seen.has(1) && seen.has(2) && jobs > 0, 'the truck came and the crew worked: phases ' + [...seen] + ', list ' + jobs);
  assert.ok(r.n > 200 && r.bad === 0, 'the same states on both devices at every tick');
  assert.ok(truckBoth > 0, 'both drew the truck');
  console.log('ok');
} finally { await browser.close(); server.close(); }

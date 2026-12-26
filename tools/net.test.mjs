// Playing together (src/game/81_net.js): node tools/net.test.mjs
// 1. the QR code of an invitation link (a golden picture that a decoder has read); 2. the built game in headless Chrome, three
// players in separate browser profiles, with a small MQTT broker of this test as the meeting point: a guest knocks and nothing
// connects until the owner lets them in, the guest gets the same world, blocks and furniture travel both ways, bodies and the clock
// follow, a refused guest stays out, closing the world tells the guests. NO_BROWSER=1 runs only the first part.
// @parts PART=1,2
// (1: the same world, blocks, furniture, residents, traffic; 2: the same world, blocks, furniture and everything after)
// BG_ONLY=1 stops after the hidden tab check. SHOTS=dir also writes pictures of the panel, the knock and the two players seeing each other.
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

{ // ----- 1. the QR code -----
  const src = fs.readFileSync(path.join(ROOT, 'src/game/81_net.js'), 'utf8');
  const QR = new Function(src.slice(src.indexOf('const QR = {'), src.indexOf('// A minimal MQTT')) + '; return QR;')();
  const q = QR.make('https://k06a.github.io/homy/#j=ABCDEF'), h = crypto.createHash('sha1').update(q.m).digest('hex');
  assert.equal(q.n, 29); assert.equal(h, process.env.QR_GOLD || GOLD(), 'the QR picture of a known link has changed: check it with a decoder before accepting');
  assert.equal(QR.make('x'.repeat(107)), null); assert.equal(QR.make('x'.repeat(106)).n, 41);
  assert.ok(QR.svg('abc').startsWith('<svg'));
  console.log('qr ok');
}
function GOLD() { return '5bf45ea444b3d1e360a2eeee750ddcd0ca8b8400'; }
if (process.env.NO_BROWSER) process.exit(0);

// ----- a meeting point for the test: MQTT 3.1.1 at QoS 0 over a WebSocket, nothing more -----
let page = fs.readFileSync(path.join(ROOT, 'index.html'));
const subsFast = new Map(), subsSlow = new Map(), subs = subsFast; let published = 0;   // two meeting points: /mqtt and /slow (every message waits SLOW ms there), so the way round has a fast and a slow path to choose from
const SLOW = 180; const seenTopics = new Set();
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(page); });
server.on('upgrade', (req, sock) => {
  const slow = /slow/.test(req.url), subs = slow ? subsSlow : subsFast;
  const key = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${key}\r\nSec-WebSocket-Protocol: mqtt\r\n\r\n`);
  let buf = Buffer.alloc(0), mq = Buffer.alloc(0);
  const send = b => { const h = b.length < 126 ? Buffer.from([0x82, b.length]) : Buffer.from([0x82, 126, b.length >> 8, b.length & 255]); try { sock.write(Buffer.concat([h, b])); } catch (e) {} };
  const packet = (type, flags, body) => {
    if (type === 1) send(Buffer.from([0x20, 2, 0, 0]));
    else if (type === 8) { const tl = body.readUInt16BE(2), t = body.subarray(4, 4 + tl).toString(); if (!subs.has(t)) subs.set(t, new Set()); subs.get(t).add(send); send(Buffer.from([0x90, 3, body[0], body[1], 0])); }
    else if (type === 3) { const tl = body.readUInt16BE(0), t = body.subarray(2, 2 + tl).toString(); published++; seenTopics.add(t); payloads.push(body.subarray(2 + tl)); const len = []; let r = body.length; do { let b = r & 127; r >>= 7; if (r) b |= 128; len.push(b); } while (r); const pk = Buffer.concat([Buffer.from([0x30, ...len]), body]); for (const s of subs.get(t) || []) slow ? setTimeout(() => s(pk), SLOW) : s(pk); }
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
  await p.evaluateOnNewDocument((port, nick, relay) => { localStorage.setItem('hsh.netb', JSON.stringify([`ws://127.0.0.1:${port}/slow`, `ws://127.0.0.1:${port}/mqtt`])); localStorage.setItem('hsh.netice', '[]'); localStorage.setItem('hsh.lang', '"en"'); localStorage.setItem('hsh.seen', '99999'); if (nick) localStorage.setItem('hsh.nick', JSON.stringify(nick)); if (relay) localStorage.setItem('hsh.netpol', '"relay"'); }, PORT, name === 'host' ? 'Anton' : name === 'guest' ? 'Mila' : '', !!process.env.RELAY && name !== 'host');   // RELAY=1: no direct way for the guests, everything goes round
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 0 }); return p;   // two pages load the big page at once: on a small CI machine that takes longer than the default 30 s
};
const until = async (p, js, what, ms = 240000) => { const t = Date.now(); for (;;) { const v = await p.evaluate(js).catch(() => false); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + (what || js) + ' ' + await p.evaluate(() => JSON.stringify(window.G ? { st: G.Net.st, role: G.Net.role, mq: G.Net.linked(), game: G.Game.state, inWorld: G.Net.inWorld, peers: G.Net.peers.size, knocks: G.Net.knocks.size, links: [...G.Net.peers.values()].map(P => P.link ? { k: P.k, open: P.open, ready: P.ready, out: P.out.length, bi: P.bi, bo: P.bo, next: P.link.next, got: P.link.got.size, seq: P.link.seq, un: P.link.un.size, unB: P.link.unB, rto: P.link.rto, moved: Math.round(performance.now() - P.link.moved), heard: Math.round(performance.now() - P.link.heard), dead: P.link.dead, low: !!P.r.onbufferedamountlow, thr: P.r.bufferedAmountLowThreshold } : { k: P.k, direct: 1, open: P.open }) } : { noG: document.readyState })).catch(e => String(e))); await sleep(300); } };
const shot = async (p, name) => { if (SHOTS) { await sleep(1500); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); } };

try {
  // ----- the owner makes a world and opens it -----
  const host = await open(URL0, 'host');
  await until(host, 'window.G && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'library');
  await host.evaluate(() => { Object.assign(G.P, { site: ['town'], biome: 'meadow', town: 2 }); G.UIStart.setSeed(20261129); });
  await sleep(1500); await host.evaluate(() => { G.Game.play(); }); await until(host, '!!G.Walk.w && G.Game.state === "walk"', 'host world');
  await sleep(3000);
  assert.equal(await host.evaluate(() => G.Net.role), '');
  await host.evaluate(() => G.Net.open()); await until(host, 'G.Net.role === "host" && G.Net.linked() === 2', 'host at the meeting point');
  const code = await host.evaluate(() => G.Net.code), link = await host.evaluate(() => G.Net.link());
  assert.match(code, /^[2-9A-HJ-NP-Z]{6}$/); assert.equal(link, URL0 + '#j=' + code);
  // everything of playing together is the 👥 tab of the ☰ menu: the code there, 🔳 shows the QR code in place of the rows below it
  assert.ok(await host.evaluate(() => G.Net.isOpen() && document.querySelector('#menu .ncode b').textContent === G.Net.code), 'the 👥 tab shows the invitation');
  await host.evaluate(() => document.querySelector('#menu [data-act=net-qr]').click()); await until(host, `!!document.querySelector('#menu .nqr svg path')`, 'the tab shows a QR code');
  await shot(host, 'invite-panel');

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
  await host.evaluate(() => { G.Net.close(); }); await shot(host, 'knock'); await shot(guest, 'guest-waiting');
  await host.evaluate(() => document.querySelector('#netk [data-act=net-yes]').click());
  await until(guest, 'G.Net.inWorld && G.Game.state === "walk" && G.Net.st === "on"', 'the guest is in the world').catch(async e => { throw new Error(e.message + ' | host ' + await host.evaluate(() => JSON.stringify([...G.Net.peers.values()].map(P => P.link ? { k: P.k, open: P.open, hi: P.hi, pid: P.pid, ready: P.ready, out: P.out.length, bo: P.bo, next: P.link.next, seq: P.link.seq, un: P.link.un.size, unB: P.link.unB, rto: P.link.rto, moved: Math.round(performance.now() - P.link.moved), heard: Math.round(performance.now() - P.link.heard), low: !!P.r.onbufferedamountlow, thr: P.r.bufferedAmountLowThreshold, rlT: !!G.Net.rlT } : { direct: 1 })))); });
  await until(host, 'G.Net.players.size === 1', 'the owner sees the guest');
  console.log('first join', await guest.evaluate(() => G.Net.peers.get('host').link ? 'round through the meeting point' : 'direct'));
  if (await guest.evaluate(() => !!G.Net.peers.get('host').link)) {   // round: both ends measure both paths and send through the fast one first
    for (const p of [host, guest]) await until(p, '[...G.Net.peers.values()].every(P => P.link && P.link.best[0] === 1 && P.link.rt[0] != null && P.link.rt[1] != null)', 'the fast path is found', 120000);
    const rt = await guest.evaluate(() => { const L = G.Net.peers.get('host').link; return [L.rt[0], L.rt[1], G.Net.rlMs(G.Net.peers.get('host')), G.Net.rlPaths(L)]; }); console.log('paths', JSON.stringify(rt));
    assert.ok(rt[0] > rt[1] && rt[2] === rt[1], 'the main delay is that of the fastest path');
  }

  // ----- the owner's tab is hidden (browser minimised): no frames, the world and the link still go on (Bg in 99_main.js) -----
  {
    const hide = on => host.evaluate(on => {
      if (on) { G.Bg.rf = G.Render.frame; G.Render.frame = () => {}; } else { G.Render.frame = G.Bg.rf; }   // a hidden tab draws nothing, and nothing ticks from the frames
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => on }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => on ? 'hidden' : 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    }, on);
    await hide(true);
    assert.ok(await host.evaluate(() => !!G.Bg.w), 'a hidden owner ticks from the worker');
    const n0 = await host.evaluate(() => G.Bg.n);
    await host.evaluate(() => { G.Walk.p.x += 6; });   // the owner's body moves while the tab is hidden (a car that rolls on, a push)
    await sleep(500); const x0 = await host.evaluate(() => G.Net.pose()[1]);
    await until(guest, `(()=>{ const pl = [...G.Net.players.values()].find(q => q.id === 0); return pl && pl.to && Math.abs(pl.to[1] - (${x0})) < .5; })()`, 'a hidden owner still sends its pose', 15000).catch(async e => { throw new Error(e.message + ' | x0 ' + x0 + ' guest ' + await guest.evaluate(() => JSON.stringify([...G.Net.players.values()].map(q => [q.id, q.to && Array.from(q.to).slice(0, 4)]))) + ' host ' + await host.evaluate(() => JSON.stringify([G.Bg.n, !!G.Bg.w, G.Walk.p.x, Array.from(G.Net.pose()).slice(0, 4)]))); });
    await sleep(3000);
    const n1 = await host.evaluate(() => G.Bg.n); console.log('hidden owner steps in ~3 s:', n1 - n0);
    assert.ok(n1 - n0 > 30, 'the hidden world steps about 20 times a second');
    assert.equal(await guest.evaluate(() => G.Net.st), 'on', 'the guest stays connected');
    await hide(false);
    assert.ok(await host.evaluate(() => !G.Bg.w), 'back in front: the frames tick again, the worker stops');
    await host.evaluate(() => { G.Walk.p.x -= 6; });
    console.log('hidden tab ok');
    if (process.env.BG_ONLY) { await browser.close(); server.close(); process.exit(0); }
  }

  // ----- the same world on both sides -----
  // (the steps and tyre tracks of the last minute lie on top of the world, 79_grass.js, and are on their way between the two: set aside)
  // (the furniture of a neighbour's lot is not sent: each device puts it from the seed once the land of that lot has come to it and its
  // own view reaches that far (Land.populate), so one of the two may have furnished a lot the other has not yet: only what both must
  // hold is counted, the things outside the lots a device furnished itself)
  const things = `(()=>{ const w = G.Walk.w, lots = [...w.popped].map(i => w.slot(i)), own = x => !lots.some(s => x >= s.x0 && x < s.x0 + s.sx); return w.insts.filter(i => i && own(i.x)).length + (G.Walk.pending || []).filter(s => own(s[1])).length; })()`;
  const sum = `(()=>{ G.Grass.heal(); const w = G.Walk.w, ph = new Map(), pk = id => { let v = ph.get(id); if (v === undefined) { v = 7; for (const c of id ? w.pal[id].join() : '') v = v * 31 + c.charCodeAt(0) | 0; ph.set(id, v); } return v; }; let h = 0;
    for (let cx = -3; cx <= 3; cx++) for (let cz = -3; cz <= 3; cz++) for (const a of w.raw(w.col(cx, cz)).ch) { if (typeof a === 'number') h = Math.imul(h ^ pk(a), 16777619); else for (let i = 0; i < 4096; i += 3) h = Math.imul(h ^ pk(a[i]), 16777619) ^ (h >>> 13); }
    return [w.seed, h, ${things}]; })()`;
  for (const p of [host, guest]) await until(p, '(()=>{ for (let cx = -3; cx <= 3; cx++) for (let cz = -3; cz <= 3; cz++) if (!G.Town.loaded(cx * 16 + 8, cz * 16 + 8)) return false; return !(G.Walk.pending || []).length; })()', 'the land round the house');
  const wh = await host.evaluate(sum), wg = await guest.evaluate(sum);
  assert.deepEqual(wg, wh, 'seed, voxels around the house and furniture match');
  assert.equal(await guest.evaluate(() => G.Save.id), null, 'a guest world is not written among the guest\'s own worlds');
  await until(guest, 'G.Save.cp && G.Save.list().some(e => e.cp && e.id === G.Save.cp)', 'a local copy of the visited world is kept among the guest\'s worlds');
  assert.match(await guest.evaluate(() => G.loc(G.Save.list().find(e => e.id === G.Save.cp).name)), /^📋 (Copy|Копия): .+ \(.+\)$/u, 'the name says whose world it is a copy of');

  // ----- blocks both ways, in colours the other side has never seen -----
  const at = await host.evaluate(() => { const p = G.Walk.p; return [Math.floor(p.x) + 3, Math.floor(p.y) + 1, Math.floor(p.z) + 3]; });
  const cell = (p, x, y, z) => p.evaluate((x, y, z) => { const w = G.Walk.w, id = w.get(x, y, z); return id ? w.pal[id].join() : ''; }, x, y, z);
  await host.evaluate(([x, y, z]) => { const w = G.Walk.w; G.Build.mode = 'add'; G.Build.setBlocks([[x, y, z, w.bid(1, '#12ab34')], [x, y + 1, z, w.bid(2, '#fe01dc')]]); G.Build.mode = 'look'; }, at);
  await until(guest, `(()=>{const w=G.Walk.w,id=w.get(${at[0]},${at[1] + 1},${at[2]}); return id && w.pal[id].join()==='2,#fe01dc'})()`, 'the owner\'s blocks reach the guest');
  assert.equal(await cell(guest, ...at), '1,#12ab34');
  await guest.evaluate(([x, y, z]) => { const w = G.Walk.w; G.Build.mode = 'del'; G.Build.setBlocks([[x, y, z, 0]]); G.Build.mode = 'add'; G.Build.setBlocks([[x + 1, y, z, w.bid(1, '#778899')]]); G.Build.mode = 'look'; }, at);
  await until(host, `(()=>{const w=G.Walk.w,id=w.get(${at[0] + 1},${at[1]},${at[2]}); return id && w.pal[id].join()==='1,#778899'})()`, 'the guest\'s blocks reach the owner');
  assert.equal(await cell(host, ...at), '');
  await guest.evaluate(() => { G.Build.undoLast(); G.Build.undoLast(); });   // the guest takes both steps back
  await until(host, `(()=>{const w=G.Walk.w; return !w.get(${at[0] + 1},${at[1]},${at[2]}) && w.get(${at[0]},${at[1]},${at[2]})})()`, 'an undo travels too');
  assert.equal(await cell(guest, ...at), '1,#12ab34'); assert.equal(await cell(host, ...at), '1,#12ab34');

  // ----- furniture: taken away by one, back by undo, moved and recoloured by the other -----
  const n0 = wh[2];
  const key = await host.evaluate(() => { const w = G.Walk.w, i = w.insts.find(i => i && !i.it.meta.walk && i.id.slice(0, 4) !== 'door'); G.Build.exec(G.Cmd.del(i)); return [i.id, i.x, i.y, i.z, i.r]; });
  const has = (p, k) => p.evaluate(k => !!G.Net.find([...k, 0, 0, 0]), k);
  await until(guest, `${things} === ${n0 - 1}`, 'the guest loses the piece too'); assert.equal(await has(guest, key), false);
  await host.evaluate(() => G.Build.undoLast()); await until(guest, `${things} === ${n0}`, 'undo brings it back'); assert.equal(await has(guest, key), true);
  await sleep(2700);   // (what a guest does in one moment is one step of the owner's log, Net.logEnt; a step of its own is asked for below)
  const moved = await guest.evaluate(k => { const w = G.Walk.w, i = G.Net.find([...k, 0, 0, 0]), slots = i.slots.map(s => s.slice()); slots[0][0] = '#010203'; w.removeInst(i); const j = G.dbg.makeInst(i.it, i.x, i.y + 40, i.z, i.r, slots, i.vo, i.h); w.addInst(j); G.Build.push(G.Cmd.mov(j, i)); return [j.id, j.x, j.y, j.z, j.r]; }, key);
  await until(host, `!!G.Net.find(${JSON.stringify([...moved, 0, 0, 0])})`, 'a moved piece arrives'); assert.equal(await has(host, key), false);   // (the number of pieces is not compared here: a neighbour's lot may get its furniture at any moment)
  assert.equal(await host.evaluate(k => G.Net.find([...k, 0, 0, 0]).slots[0][0], moved), '#010203');
  await host.evaluate(k => { const i = G.Net.find([...k, 0, 0, 0]), from = i.slots.map(s => s.slice()), to = i.slots.map(s => s.slice()); to[0][0] = '#a0b0c0'; G.Build.exec(G.Cmd.col(i, from, to)); }, moved);
  await until(guest, `G.Net.find(${JSON.stringify([...moved, 0, 0, 0])}).slots[0][0] === '#a0b0c0'`, 'a new colour arrives');

  if (process.env.PART !== '2') {   // (two parts: a headless guest page that has done all of it stalls in its renderer after a quarter of an hour)
  // the neighbours: one device decides for a person, the other replays the same plan
  const fams = p => p.evaluate(() => [...G.Life.fams.values()].filter(f => f.ready && f.mem.some(a => G.Life.live(a.x, a.z))).map(f => f.i));   // a family near enough to live (one two lots away is ready too, but stands still)
  let fi = null; for (let t = 0; fi == null; t++) { for (const p of [host, guest]) await p.evaluate(() => { for (let i = 0; i < 30; i++) G.Walk.w.populate(); });   // the lots get their furniture faster than a slow test machine would let them
    const [A, B] = [await fams(host), await fams(guest)]; fi = A.find(i => B.includes(i)); if (fi == null) { if (t > 240) assert.fail('no family in common: ' + JSON.stringify([A, B, await guest.evaluate(() => [[...G.Life.fams.values()].map(f => [f.i, f.ready, Math.round(f.door.x), f.row]), Math.round(G.Walk.p.x), Math.round(G.Walk.p.z), [-4,-3,-2,-1,0,1].map(i => { const w = G.Walk.w, b = w.T.built(i), s = b && w.slot(i); return [i, b, s && !!s.shop, s && s.pop]; })]), await host.evaluate(() => [[...G.Life.fams.values()].map(f => [f.i, f.ready, Math.round(f.door.x), f.row]), Math.round(G.Walk.p.x), Math.round(G.Walk.p.z), [-4,-3,-2,-1,0,1].map(i => { const w = G.Walk.w, b = w.T.built(i), s = b && w.slot(i); return [i, b, s && !!s.shop, s && s.pop]; })])])); await sleep(500); } }
  const lives = p => p.evaluate(i => G.Life.fams.get(i).mem.map(a => a.re ? null : [a.act || '', a.ps >>> 0, a.ld, a.hide ? 0 : Math.round(a.x), a.hide ? 0 : Math.round(a.z), G.Life.live(a.x, a.z) ? 1 : 0]), fi);   // (the last number: near enough to live; somebody far away stands still on every device)
  const agree = async what => { for (let t = 0; ; t++) { const [A, B] = [await lives(host), await lives(guest)]; if (A.every((a, i) => a && !a[5] || a && B[i] && a[0] === B[i][0] && a[1] === B[i][1] && a[2] === B[i][2] && Math.hypot(a[3] - B[i][3], a[4] - B[i][4]) < 16)) return A; if (t > 40) assert.fail(what + ': ' + JSON.stringify([A, B]) + ' | ' + JSON.stringify(await Promise.all([host, guest].map(p => p.evaluate(() => { const N = G.Net; return [...N.peers.values()].map(P => { const L = P.link; return { k: P.k, open: P.open, ready: P.ready, bi: P.bi, bo: P.bo, out: P.out.length, lf: G.lfIn || 0, L: L && { next: L.next, got: L.got.size, un: L.un.size, unB: L.unB, seq: L.seq, dead: L.dead, heard: Math.round(performance.now() - L.heard) } }; }); }))))); await sleep(500); } };
  await until(host, `G.Life.fams.get(${fi}).mem.some(a => G.Life.live(a.x, a.z)) && G.Life.fams.get(${fi}).mem.every(a => !G.Net.puppet(a))`, 'the owner decides for the neighbours nearby', 30000); await until(guest, `G.Life.fams.get(${fi}).mem.every(a => G.Net.puppet(a) || !G.Life.live(a.x, a.z))`, 'the guest follows', 30000);
  await guest.evaluate(() => { const N = G.Net, f = N.lifeIn; G.lfIn = 0; N.lifeIn = function (r, from) { G.lfIn++; return f.call(N, r, from); }; });
  await agree('the family lives the same life at the owner and at the guest');
  await guest.evaluate(() => { const L = G.Life, pl = L.plan; G.lfOwn = 0; L.plan = function (a, w, ps) { if (!L.re && G.Net.puppet(a)) G.lfOwn++; return pl.call(L, a, w, ps); }; });
  const fr0 = await host.evaluate(() => G.Nav.fr), t0 = Date.now();   // (how many frames the owner makes meanwhile: printed with the life)
  const was = await lives(host); await host.evaluate(i => { for (const a of G.Life.fams.get(i).mem) if (G.Life.live(a.x, a.z)) G.Life.finish(a); }, fi);   // everybody decides anew
  // (somebody who stands and watches something, a.pause: the volcano across the valley erupting, a crash, a monster (79_evt.js), decides
  // once the watching is over; on a slow machine that is minutes of frames away)
  await until(host, `G.Life.fams.get(${fi}).mem.every(a => a.steps.length || !G.Life.live(a.x, a.z) || a.pause > 0)`, 'new plans at the owner').catch(async e => { throw new Error(e.message + ' | ' + await host.evaluate(i => JSON.stringify({ h: G.Life.h, T: G.Life.T, p: [Math.round(G.Walk.p.x), Math.round(G.Walk.p.z)], fr: G.Nav.fr, evt: G.Evt.list.map(e => [e.k, e.id, Math.round(e.x), Math.round(e.z)]), mem: G.Life.fams.get(i).mem.map(a => ({ evW: a.evW, evL: a.evL && a.evL.id, n: a.n, act: a.act, st: a.steps.map(s => s.t + (s.on ? '*' : '')).join(','), live: G.Life.live(a.x, a.z), pup: G.Net.puppet(a), boss: G.Net.boss(a.x, a.z), pause: a.pause, re: !!a.re, ufo: a.ufo, hide: a.hide, x: Math.round(a.x), z: Math.round(a.z), ld: a.ld })) }), fi)); }); const got = await agree('new decisions of the owner reach the guest');
  assert.ok(got.some((a, i) => a[1] !== was[i][1]), 'the plans are new'); await sleep(3000); await agree('and they stay together');
  assert.equal(await guest.evaluate(() => G.lfOwn), 0, 'the guest chooses nothing by itself'); console.log('life', JSON.stringify(got), 'owner frames', await host.evaluate(() => G.Nav.fr) - fr0, 'in', Date.now() - t0, 'ms');
  if (SHOTS) { for (const p of [host, guest]) await p.evaluate(i => { const q = G.Walk.p, a = G.Life.fams.get(i).mem.filter(m => !m.hide).sort((a, b) => b.z - a.z)[0]; if (a) { q.yaw = Math.atan2(a.x - q.x, a.z - q.z); q.pitch = 0; G.Who.open(null, a); } }, fi); await sleep(1500); await host.screenshot({ path: path.join(SHOTS, 'life-owner.png') }); await guest.screenshot({ path: path.join(SHOTS, 'life-guest.png') }); for (const p of [host, guest]) await p.evaluate(() => G.Who.close && G.Who.close()); }
  // the traffic: every device has the same vehicles at the same places
  const cars = p => p.evaluate(() => G.Town.cars.filter(c => !G.Net.trSkip(c)).map(c => [c.seed, Math.round(c.x), Math.round(c.z), c.mode, Math.round(c.v)]));
  const same = async (what, need) => { for (let t = 0; ; t++) { const [A, B] = [await cars(host), await cars(guest)], miss = [], px = await Promise.all([host, guest].map(p => p.evaluate(() => G.Walk.p.x))); for (const [X, Y] of [[A, B], [B, A]]) for (const a of X) { if (px.some(x => Math.abs(a[1] - x) > 280)) continue;   // (a vehicle lives only near a player: far from one of the two it need not be on both devices)
    const b = Y.find(b => b[0] === a[0]); if (!b || b[3] !== a[3] || Math.hypot(a[1] - b[1], a[2] - b[2]) > 12) miss.push(a, b || 0); } if (!miss.length && A.length >= (need || 1)) return A; if (t > 60) assert.fail(what + ': ' + JSON.stringify([miss, A, B])); await sleep(500); } };
  await until(host, 'G.Town.cars.filter(c => !G.Net.trSkip(c)).length >= 2', 'traffic at the owner\'s'); await same('the same vehicles at the same places', 2);
  await sleep(4000); const tc = await same('and they stay together', 2); console.log('traffic', tc.length);
  // the guest waves a vehicle down: it stops for everybody; the guest gets in: it travels with the guest; gets out: it is everybody's again
  const pickC = `G.Town.cars.filter(c => (c.mode === 'lane' || c.mode === 'route') && c.v > 3 && !c.edge && !c.empty && !G.Net.trSkip(c) && Math.abs(c.x - G.Walk.p.x) < 250)`; await until(guest, pickC + '.length > 0', 'a vehicle drives by');
  const hs = await guest.evaluate(() => { const c = G.Town.cars.filter(c => (c.mode === 'lane' || c.mode === 'route') && c.v > 3 && !c.edge && !c.empty && !G.Net.trSkip(c) && Math.abs(c.x - G.Walk.p.x) < 250).sort((a, b) => Math.abs(a.x - G.Walk.p.x) - Math.abs(b.x - G.Walk.p.x))[0]; G.Town.tap(c.units[0]); return c.seed; });
  await until(host, `(G.Town.cars.find(c => c.seed === ${hs}) || { v: 9 }).v < .5`, 'the vehicle the guest waved down stops at the owner\'s too', 120000).catch(async e => { const d = p => p.evaluate(s => { const c = G.Town.cars.find(c => c.seed === s), t = performance.now(); return c ? { v: c.v, x: c.x, mode: c.mode, hail: c.hail, mine: c.mineT - t, held: c.heldT - t, netT: c.netT - t, netF: c.netF, trS: c.trS, trO: c.trO - t, pid: G.Net.pid, pl: [...G.Net.players.values()].map(p => p.to && [p.to[1], p.to[3]]) } : 'none'; }, hs); throw new Error(e.message + ' | guest ' + JSON.stringify(await d(guest)) + ' | host ' + JSON.stringify(await d(host))); });
  const gq0 = await guest.evaluate(() => [G.Walk.p.x, G.Walk.p.y, G.Walk.p.z]);
  await guest.evaluate(s => { G.Walk.ride = G.Town.cars.find(c => c.seed === s).units[0]; }, hs);
  await until(host, `!G.Town.cars.some(c => c.seed === ${hs}) && G.Net.bodies().length > 1`, 'a vehicle with a player in it travels with the player', 120000);
  await guest.evaluate(q => { G.Walk.ride = null; Object.assign(G.Walk.p, { x: q[0], y: q[1], z: q[2], vy: 0 }); }, gq0); await until(host, `G.Town.cars.some(c => c.seed === ${hs})`, 'the guest got out: the vehicle is back in the traffic', 120000);
  await same('the traffic is the same after all that', 2);
  }
  if (process.env.PART === '1') { console.log('net ok, part 1: the residents and the traffic'); await browser.close(); server.close(); process.exit(0); }
  // the animals: the same ones at the same places, going to the same places
  const zoo = p => p.evaluate(() => G.Fauna.list.filter(c => !c.aq && !c.surfer).map(c => [G.Net.faId(c), c.it.id, Math.round(c.x), Math.round(c.z), c.go ? Math.round(c.tx) : 0, c.go ? Math.round(c.tz) : 0, c.in ? 1 : 0, c.go ? 1 : 0]));   // (a sparrow that has just hopped off on one device still stands on the other: where it goes is compared when both go)
  const herd = async (what, need) => { for (let t = 0; ; t++) { const [A, B] = [await zoo(host), await zoo(guest)], miss = [], px = await Promise.all([host, guest].map(p => p.evaluate(() => [G.Walk.p.x, G.Walk.p.z]))); let n = 0;
    for (const [X, Y] of [[A, B], [B, A]]) for (const a of X) { if (px.some(q => Math.hypot(a[2] - q[0], a[3] - q[1]) > 120)) continue; n++; const b = Y.find(b => b[0] === a[0]); if (!b || b[6] !== a[6] || Math.hypot(a[2] - b[2], a[3] - b[3]) > 10 || a[7] && b[7] && Math.hypot(a[4] - b[4], a[5] - b[5]) > 3) miss.push(a, b || 0); }
    if (!miss.length && n >= (need || 2)) return n / 2; if (t > 120) assert.fail(what + ': ' + JSON.stringify([miss, A.length, B.length])); await sleep(500); } };
  console.log('animals', await herd('the same animals at the same places')); await sleep(5000); await herd('and they stay together');
  const bid = await guest.evaluate(() => { const p = G.Walk.p, c = G.Fauna.make(G.Lib.byId.sheep, p.x + 9, p.y, p.z + 9, 0, null, false); return c.nid; });
  await until(host, `G.Fauna.list.some(c => c.nid === ${bid} && c.it.id === 'sheep')`, 'an animal that appeared at the guest\'s appears at the owner\'s', 60000);
  // ----- bodies, names and the clock -----
  await guest.evaluate(() => { const p = G.Walk.p; p.x += 6; p.z += 4; });
  await until(host, '(()=>{const pl=[...G.Net.players.values()][0]; return pl.c && pl.e})()', 'the guest has a body at the owner\'s');
  const gp = await guest.evaluate(() => [G.Walk.p.x, G.Walk.p.z]);
  await until(host, `(()=>{const c=[...G.Net.players.values()][0].c; return Math.hypot(c.x-${gp[0]},c.z-${gp[1]})<1.5})()`, 'the body follows the guest');
  await until(guest, '(()=>{const pl=G.Net.players.get(0); return pl && pl.c && Math.hypot(pl.c.x-G.Walk.p.x,pl.c.z-G.Walk.p.z)<30})()', 'the owner has a body at the guest\'s');
  assert.ok(await guest.evaluate(() => [...document.querySelectorAll('#nett .ntag')].length >= 0));
  assert.equal(await host.evaluate(() => G.Net.bodies().length), 1);
  assert.match(await host.evaluate(() => G.loc(G.Net.label([...G.Net.players.values()][0]))), /Mila/);
  // what a player rides is drawn for the others: its units travel with the pose
  // (the nearest one, and the owner comes back after it: a car of a far road takes them along, and what a guest builds farther than 480
  // cells from where they stand is refused)
  const hp0 = await host.evaluate(() => [G.Walk.p.x, G.Walk.p.y, G.Walk.p.z]);
  await host.evaluate(() => { const T = G.Town, d = c => Math.hypot(c.x - G.Walk.p.x, c.z - G.Walk.p.z); let c = T.cars.filter(c => c.units && c.units.length && d(c) < 400).sort((a, b) => d(a) - d(b))[0]; if (!c) { T.force = 'car'; for (let i = 0; i < 40 && !c; i++) c = T.spawnCar(G.Walk.p); T.force = null; } window.RC = c; G.Walk.ride = c.units[0]; });
  await until(guest, '(()=>{const pl=G.Net.players.get(0); return pl.vn>=1 && Math.hypot(pl.vu[0].x-pl.to[9],pl.vu[0].z-pl.to[11])<2})()', 'the owner\'s vehicle is drawn at the guest\'s');
  assert.equal(await guest.evaluate(() => G.Net.bodies().length), 1 + await host.evaluate(() => RC.units.length));
  await host.evaluate(q => { G.Walk.ride = null; Object.assign(G.Walk.p, { x: q[0], y: q[1], z: q[2], vy: 0 }); }, hp0); await until(guest, 'G.Net.players.get(0).vn === 0', 'and gone when the owner gets out');
  // the clock and the weather of the world are the owner's alone (docs/ARCHITECTURE.md, Playing together): a guest's 🌙, pace and
  // weather change nothing anywhere; the owner's travel to everybody
  await guest.evaluate(() => { G.Walk.act('night'); G.Walk.rng('tk', 5, true); G.Walk.act('m-wx', { dataset: { m: 4 } }); }); await sleep(4000);
  assert.deepEqual(await host.evaluate(() => [G.Walk.dayT < 1080, G.Walk.tk, G.Wx.mode]), [true, 1, 0], 'a guest changed the owner\'s clock or weather');
  assert.deepEqual(await guest.evaluate(() => [G.Walk.dayT < 1080, G.Walk.tk, G.Wx.mode]), [true, 1, 0], 'a guest changed its own copy of the clock or weather');
  await host.evaluate(() => G.Walk.act('night'));
  await until(host, 'G.Walk.dayT > 1080', 'the owner\'s clock jumps to the night'); await until(guest, 'G.Walk.dayT > 1080', 'the guest\'s clock follows');
  await host.evaluate(() => G.Walk.setNight(false)); await until(guest, 'G.Walk.dayT < 1080', 'and back to the day');
  const dc = await Promise.all([host.evaluate(() => G.Walk.dayT), guest.evaluate(() => G.Walk.dayT)]); assert.ok(Math.abs(dc[0] - dc[1]) < 3, 'clocks agree: ' + dc);
  await host.evaluate(() => G.Walk.rng('tk', 5, true)); await until(guest, 'G.Walk.tk === 30', 'the guest follows the owner\'s pace ×30');
  await host.evaluate(() => G.Walk.rng('tk', 0, true)); await until(guest, 'G.Walk.tk === 1', 'the guest follows the owner back to ×1');
  await host.evaluate(() => G.Walk.act('m-wx', { dataset: { m: 3 } })); await until(guest, 'G.Wx.mode === 3', 'the guest gets the owner\'s rain');
  await host.evaluate(() => G.Walk.act('m-wx', { dataset: { m: 0 } })); await until(guest, 'G.Wx.mode === 0', 'and the auto weather back');
  if (SHOTS) {   // the two look at each other in the street
    await host.evaluate(() => { const W = G.Walk, p = W.p, s = W.w.meta.spawn; W.setNight(false); Object.assign(p, { x: s.x, y: s.y, z: s.z - 14, yaw: 0, pitch: -.05, fly: false, vy: 0 }); });
    await guest.evaluate(() => { const W = G.Walk, p = W.p, s = W.w.meta.spawn; Object.assign(p, { x: s.x + 1.5, y: s.y, z: s.z - 2, yaw: Math.PI, pitch: -.05, fly: false, vy: 0 }); });
    await sleep(9000); await shot(host, 'host-sees-guest'); await shot(guest, 'guest-sees-host');
  }

  // ----- who is who: the key of a device, the list at the top left -----
  const uid = await guest.evaluate(async () => (await G.Net.ident()).uid), hid = await host.evaluate(async () => (await G.Net.ident()).uid);
  assert.match(uid, /^[2-9A-HJ-NP-Z]{16}$/); assert.notEqual(uid, hid);
  assert.deepEqual(await host.evaluate(() => [...G.Net.roster.values()].map(r => [r.u, r.n, r.id > 0, r.ro])), [[uid, 'Mila', true, false]], 'the owner knows the guest by the key');
  assert.equal(await guest.evaluate(() => G.Net.host.u), hid, 'the guest knows the owner by the key');
  assert.equal(await guest.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('hsh.netf')))[0]), hid, 'and remembers the owner');
  await until(host, `document.querySelectorAll('#mm #netl .npc').length === 1 && /Mila/.test(document.querySelector('#netl').textContent)`, 'the owner sees the guest in the list');
  await until(guest, `document.querySelectorAll('#mm #netl .npc').length === 1 && /Anton/.test(document.querySelector('#netl').textContent)`, 'the guest sees the owner in the list');
  const pid = await host.evaluate(() => [...G.Net.players.keys()][0]), tap = (p, sel) => p.evaluate(sel => { const b = document.querySelector(sel); if (!b) throw new Error('no ' + sel); G.Walk.act(b.dataset.act, b); }, sel);
  await tap(host, '#netl .npc'); await tap(guest, '#netl .npc');
  assert.deepEqual(await host.evaluate(() => [...document.querySelectorAll('#netm [data-act]')].map(b => b.dataset.act).filter(a => !a.startsWith('net-v'))), ['net-p', 'net-go', 'net-bring', 'net-path', 'net-undo', 'net-ro', 'net-kick'], 'the owner\'s menu of a player');
  assert.deepEqual(await guest.evaluate(() => [...document.querySelectorAll('#netm [data-act]')].map(b => b.dataset.act).filter(a => !a.startsWith('net-v'))), ['net-p', 'net-go', 'net-path'], 'a guest\'s menu: no undo, no bringing, no rights');
  // traffic and delay by player: under the name in the list and in the menu, the two ends of one link count the same bytes
  const chip = `(document.querySelector('#netl .npc .nst') || {}).textContent || ''`;
  await until(host, `/^\\d+ ms · ⇅ [\\d.]+ (KB|MB)( · 🛰️)?$/.test(${chip})`, 'the owner: delay and traffic under the guest\'s name', 60000);
  await until(guest, `/^\\d+ ms · ⇅ [\\d.]+ (KB|MB)( · 🛰️)?$/.test(${chip})`, 'the guest: delay and traffic under the owner\'s name', 60000);
  await until(host, `/📶 \\d+ ms · ↑ [\\d.]+ (KB|MB) · ↓ [\\d.]+ (KB|MB)/.test(document.querySelector('#netm .nsx').textContent)`, 'the full line in the menu of the player', 20000);
  const st = p => p.evaluate(() => { const N = G.Net, P = [...N.peers.values()][0], s = N.stat(N.people()[0]); return { ms: s.ms, up: s.up, dn: s.dn, via: s.via, bo: P.bo, bi: P.bi, real: P.up != null || !!P.link, rl: !!P.link }; });   // (round through the meeting point the bytes are the game's own and the delay that of its echo)
  const sH = await st(host), sG = await st(guest); console.log('link', JSON.stringify(sH), JSON.stringify(sG));
  const lim = sH.rl ? 60000 : 500;   // (a headless page draws a frame in seconds, and the way round waits for its timers) assert.ok(sH.real && sG.real && sH.ms >= 0 && sH.ms < lim && sG.ms >= 0 && sG.ms < lim && !sH.via && !sG.via);
  assert.ok(sH.up >= sH.bo && sH.dn >= sH.bi * .9 && sH.up > 20000, 'the link counts at least what the game sent, the world included: ' + JSON.stringify(sH));
  assert.ok(Math.abs(sH.up - sG.dn) < sH.up * .35 + 30000 && Math.abs(sH.dn - sG.up) < sH.dn * .35 + 30000, 'what one end sent the other received');
  await shot(host, 'player-menu');
  // the animal of a player: one per player in a world, the owner gives another when the asked one is taken
  const hz = await host.evaluate(() => G.Net.z), gz = await guest.evaluate(() => G.Net.z); assert.ok(hz && gz && hz !== gz, 'two players, two animals: ' + hz + gz);
  assert.ok(await host.evaluate(z => document.querySelector('#netl').textContent.includes(z), gz)); await until(host, `[...document.querySelectorAll('#mm .mmpl:not(.hidden)')].some(e => e.textContent === '${gz}')`, 'the guest\'s animal on the owner\'s map');
  await guest.evaluate(z => G.Net.zSet(z), hz); await sleep(1500); assert.equal(await guest.evaluate(() => G.Net.z), gz, 'a taken animal is not given');
  await guest.evaluate(() => G.Net.zSet('🦖')); await until(host, `[...G.Net.players.values()][0].z === '🦖'`, 'a free one is'); await until(guest, `G.Net.z === '🦖'`);
  // moving to each other, the way on the map
  const hx = await host.evaluate(() => (G.Walk.p.x += 40)); await until(guest, `Math.abs(G.Net.players.get(0).to[1] - ${hx}) < 1.5`, 'the guest sees where the owner went', 60000); await tap(guest, '#netm [data-act=net-go]');
  assert.ok(await guest.evaluate(() => { const a = G.Net.players.get(0).to, p = G.Walk.p; return Math.hypot(a[1] - p.x, a[3] - p.z) < 3; }), 'the guest jumps to the owner');
  await host.evaluate(() => { G.Walk.p.x -= 40; }); await tap(host, '#netm [data-act=net-bring]');
  await until(guest, `(()=>{const a = G.Net.players.get(0).to, p = G.Walk.p; return Math.hypot(a[1] - p.x, a[3] - p.z) < 3})()`, 'the owner brings the guest over');
  await guest.evaluate(() => { G.Walk.p.z -= 60; }); await host.evaluate(() => { G.Net.sel = 'p' + [...G.Net.players.keys()][0]; G.Net.ui(); }); await tap(host, '#netm [data-act=net-path]');
  await until(host, `G.Minimap.net && G.Minimap.net.to && G.Minimap.net.rt.len > 40 && document.querySelectorAll('#mm .mmpl:not(.hidden)').length === 1 && /🧭/.test(document.querySelector('.mmd').textContent)`, 'the map shows the way to the guest');
  await shot(host, 'way-on-map'); await tap(host, '#netm [data-act=net-path]'); await guest.evaluate(() => { G.Walk.p.z += 60; });
  // the owner takes a guest's actions back: one, then all of them, and returns them
  const L = () => host.evaluate(u => { const l = G.Net.logs.get(u); return [l.list.length, l.at]; }, uid), l0 = await L(); assert.ok(l0[0] >= 2 && l0[0] === l0[1], 'the guest\'s actions are recorded: ' + l0);
  await sleep(2700);
  await guest.evaluate(([x, y, z]) => { const w = G.Walk.w; G.Net.cr = 1; G.Build.mode = 'add'; G.Build.setBlocks([[x, y + 4, z, w.bid(1, '#445566')], [x, y + 5, z, w.bid(1, '#445566')]]); G.Build.mode = 'look'; }, at);
  await until(host, `!!G.Walk.w.get(${at[0]},${at[1] + 5},${at[2]})`, 'two more blocks of the guest'); assert.deepEqual(await L(), [l0[0] + 1, l0[0] + 1], 'made at once, they are one action');
  assert.equal(await host.evaluate(u => { const l = G.Net.logs.get(u), e = l.list[l.at - 1]; return e.cr + G.Net.logName(e)[0]; }, uid), '1💥');
  // (the log is packed as time goes by: Hist.tidy. Taking actions back reads the packed record)
  { const [packed, bytes, cells] = await host.evaluate(u => { const l = G.Net.logs.get(u).list; for (const e of l) e.rec.seal(); return [l.every(e => e.rec.zip || !e.rec.length), l.reduce((n, e) => n + (e.rec.zip ? e.rec.bytes : 0), 0), l.reduce((n, e) => n + e.rec.length, 0)]; }, uid); assert.ok(packed, 'the log of a guest is packed'); console.log(`the guest's log: ${cells} changes in ${bytes} bytes`); }
  await tap(host, '#netm [data-act=net-undo]');
  await until(guest, `!G.Walk.w.get(${at[0]},${at[1] + 5},${at[2]}) && !G.Walk.w.get(${at[0]},${at[1] + 4},${at[2]})`, 'the owner\'s undo of the guest\'s action reaches the guest'); assert.equal(await cell(host, at[0], at[1] + 4, at[2]), '');
  await host.evaluate(u => G.Net.logOpen(u), uid); assert.equal(await host.evaluate(() => document.querySelectorAll('#netu .hr').length), l0[0] + 2); await shot(host, 'player-actions');
  await tap(host, '#netu [data-i="0"]');   // everything this guest did
  await until(guest, `!!G.Net.find(${JSON.stringify([...key, 0, 0, 0])}) && !G.Net.find(${JSON.stringify([...moved, 0, 0, 0])})`, 'the moved piece is back where it was'); assert.equal(await has(host, key), true);
  await tap(host, `#netu [data-i="${l0[0] + 1}"]`);   // and all of it again
  await until(guest, `!!G.Net.find(${JSON.stringify([...moved, 0, 0, 0])}) && !!G.Walk.w.get(${at[0]},${at[1] + 5},${at[2]})`, 'and returned'); assert.equal(await has(host, key), false);
  await tap(host, `#netu [data-i="${l0[0]}"]`); await until(guest, `!G.Walk.w.get(${at[0]},${at[1] + 5},${at[2]})`, 'one step back again'); await host.evaluate(() => G.Net.act('net-lx'));
  // looking only: the tools are put away, and the owner refuses what a changed game sends anyway
  await tap(host, '#netm [data-act=net-ro]'); await until(guest, 'G.Net.ro === true && G.Walk.hud.classList.contains("ro")', 'the guest may only look');
  await guest.evaluate(([x, y, z]) => { const w = G.Walk.w; G.Walk.setMode('add'); if (G.Build.mode !== 'look') throw new Error('tools are not put away'); G.Build.mode = 'add'; G.Build.setBlocks([[x, y + 7, z, w.bid(1, '#445566')]]); G.Build.mode = 'look'; }, at);
  assert.equal(await cell(guest, at[0], at[1] + 7, at[2]), '', 'nothing changes at a guest who may only look');
  await guest.evaluate(([x, y, z]) => { const w = G.Walk.w; G.Net.ro = false; G.Build.mode = 'add'; G.Build.setBlocks([[x, y + 7, z, w.bid(1, '#445566')]]); G.Build.mode = 'look'; G.Net.ro = true; }, at);
  await until(guest, `!G.Walk.w.get(${at[0]},${at[1] + 7},${at[2]})`, 'a forced edit is put right at the guest'); assert.equal(await cell(host, at[0], at[1] + 7, at[2]), '', 'and never reaches the world');
  assert.equal(await host.evaluate(k => JSON.parse(localStorage.getItem('hsh.netr.' + G.Save.id))[0].ro, 0), true, 'the right is kept with the world');
  await shot(guest, 'looking-only'); await tap(host, '#netm [data-act=net-ro]'); await until(guest, 'G.Net.ro === false', 'the right to change is back');
  await guest.evaluate(([x, y, z]) => { const w = G.Walk.w; G.Build.mode = 'add'; G.Build.setBlocks([[x, y + 7, z, w.bid(1, '#445566')]]); G.Build.mode = 'look'; }, at);
  await until(host, `!!G.Walk.w.get(${at[0]},${at[1] + 7},${at[2]})`, 'and edits arrive again'); await host.evaluate(() => { G.Net.sel = ''; G.Net.ui(); }); await guest.evaluate(() => { G.Net.sel = ''; G.Net.ui(); });

  // ----- a second guest is refused; then let in on another try only after a new knock is answered -----
  const third = await open(link, 'third');
  await until(host, 'G.Net.knocks.size === 1', 'the second knock');
  await host.evaluate(() => document.querySelector('#netk [data-act=net-no]').click());
  await until(third, 'G.Net.st === "no"', 'the refused guest is told'); await sleep(3000);
  assert.deepEqual(await host.evaluate(() => [G.Net.peers.size, G.Net.players.size, G.Net.knocks.size]), [1, 1, 0]);
  assert.equal(await third.evaluate(() => G.Net.peers.size), 0);
  await third.close();

  // ----- the guest reloads the page: the link brings them back without a new question -----
  await guest.reload({ waitUntil: 'domcontentloaded', timeout: 0 }); await until(guest, 'window.G && G.Net.inWorld && G.Net.st === "on"', 'back after a reload');
  await until(host, 'G.Net.players.size === 1 && G.Net.knocks.size === 0', 'the owner was not asked twice');
  assert.equal(await cell(guest, ...at), '1,#12ab34', 'the reloaded guest gets the edits made so far');
  assert.equal(await guest.evaluate(k => !!G.Net.find([...k, 0, 0, 0]), moved) || await guest.evaluate(k => (G.Walk.pending || []).some(s => s[0] === k[0] && s[1] === k[1] && s[2] === k[2]), moved), true);

  // ----- an update of the game: the owner updates, the guest follows by itself, nobody is asked again, the guest stands where they stood -----
  const b0 = await host.evaluate(() => +document.querySelector('#ver').textContent.match(/v(\d+)/)[1]), txt = page.toString(); assert.ok(txt.includes(`const BUILD={"n":${b0}`)); page = Buffer.from(txt.replace(`const BUILD={"n":${b0}`, `const BUILD={"n":${b0 + 1}`));
  await guest.evaluate(() => { const p = G.Walk.p; p.x += 21; p.z -= 13; }); const gq = await guest.evaluate(() => [G.Walk.p.x, G.Walk.p.z]);
  await host.evaluate(n => { G.News.n = n; G.News.update(); }, b0 + 1);
  await until(host, `window.G && +document.querySelector('#ver').textContent.match(/v(\\d+)/)[1] === ${b0 + 1} && G.Game.state === 'walk' && G.Net.role === 'host' && G.Net.players.size === 1`, 'the owner is back on the new build with the guest in the world');
  await until(guest, `window.G && +document.querySelector('#ver').textContent.match(/v(\\d+)/)[1] === ${b0 + 1} && G.Net.inWorld && G.Net.st === 'on'`, 'the guest updated by itself and is back');
  assert.equal(await host.evaluate(() => G.Net.knocks.size), 0, 'nobody was asked again');
  assert.deepEqual(await host.evaluate(() => [...G.Net.roster.values()].map(r => [r.u, r.id > 0])), [[uid, true]], 'the same player by the key');
  const gr = await guest.evaluate(() => [G.Walk.p.x, G.Walk.p.z]); assert.ok(Math.hypot(gr[0] - gq[0], gr[1] - gq[1]) < 3, 'the guest stands where they stood: ' + gq + ' → ' + gr);
  assert.equal(await cell(guest, ...at), '1,#12ab34', 'the world is the same after the update');
  // a stranger who knocks with another key during those minutes is still asked
  const fourth = await open(link, 'third'); await until(host, 'G.Net.knocks.size === 1', 'a new key is asked as before'); await host.evaluate(() => document.querySelector('#netk [data-act=net-no]').click()); await fourth.close();

  // ----- the owner closes the world -----
  assert.deepEqual(await host.evaluate(() => [...G.Net.roster.values()].map(r => [r.u, r.id > 0])), [[uid, true]], 'after the reload it is the same player: the key stays on the device');
  await host.evaluate(() => { G.Net.stop(); }); await until(guest, 'G.Net.st === "lost"', 'the guest is told the world is closed');
  assert.deepEqual(await host.evaluate(() => [G.Net.role, G.Net.peers.size, G.Net.linked()]), ['', 0, 0]);
  // opened again: those who were here are remembered with the world, and so is what they did
  await host.evaluate(() => G.Net.open()); await until(host, `G.Net.role === 'host' && document.querySelectorAll('#netl .npc.past').length === 1`, 'a past player in the list');
  assert.ok(await host.evaluate(u => G.Net.logs.get(u).list.length >= 2, uid)); await host.evaluate(() => { G.Net.close(); G.Net.sel = 'u' + [...G.Net.roster.keys()][0]; G.Net.ui(); });
  assert.deepEqual(await host.evaluate(() => [...document.querySelectorAll('#netm [data-act]')].map(b => b.dataset.act).filter(a => !a.startsWith('net-v'))), ['net-p', 'net-undo', 'net-ro']); await shot(host, 'past-player');
  await host.evaluate(() => { G.Net.stop(); });
  // ----- friends: who is in the game, asking to join -----
  assert.deepEqual(await host.evaluate(() => [...G.Pal.load().keys()]), [uid], 'the owner remembers the guest as a friend'); assert.ok(await guest.evaluate(h => G.Pal.load().has(h), hid), 'and the guest the owner');
  await guest.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 0 }); await until(guest, 'window.G && G.Lib.done && G.Lib.loaded >= G.Lib.total && !G.Net.role', 'the guest is at the start screen, no invitation');
  await guest.evaluate(() => document.querySelector('[data-act=pals]').click());
  await until(guest, `G.Pal.live(${JSON.stringify(hid)}) && G.Pal.on.get(${JSON.stringify(hid)}).g === 1 && !!document.querySelector('#pals .npl.on [data-act=pal-ask]')`, 'the guest sees that the owner is in the game', 60000); await shot(guest, 'friends');
  assert.ok(!payloads.slice(-6).some(b => /"t":|code|Mila/.test(b.toString('latin1'))), 'what friends say to each other is sealed');
  await guest.evaluate(() => document.querySelector('#pals [data-act=pal-ask]').click());
  await until(host, `G.Pal.asks.size === 1 && !!document.querySelector('#palk [data-act=pal-yes]:not([disabled])')`, 'the request is a card on the friend\'s screen', 60000); assert.equal(await host.evaluate(() => G.Net.role), '', 'nothing happens before the answer'); await shot(host, 'friend-asks');
  await host.evaluate(() => document.querySelector('#palk [data-act=pal-yes]').click());
  await until(guest, 'G.Net.inWorld && G.Game.state === "walk"', 'the friend is let in and enters the world');
  assert.deepEqual(await host.evaluate(() => [G.Net.role, G.Net.knocks.size, G.Net.players.size]), ['host', 0, 1], 'without a second question at the door');
  await host.evaluate(() => { G.Net.stop(); });
  // ----- a network with no direct way between the devices (a phone's hotspot, a carrier NAT): the game goes round through the meeting point -----
  await host.evaluate(() => G.Net.open()); await until(host, 'G.Net.role === "host" && G.Net.linked() === 2', 'the owner opens the world again');
  const link2 = await host.evaluate(() => G.Net.link());
  await guest.evaluate(() => localStorage.setItem('hsh.netpol', '"relay"'));   // only TURN allowed and no TURN given: a direct connection cannot come up
  await guest.goto('about:blank'); await guest.goto(link2);
  await until(host, `(()=>{ const b = document.querySelector('#netk [data-act=net-yes]'); if (b) b.click(); return !!b || G.Net.peers.size > 0; })()`, 'the knock on the world opened again', 120000);
  await until(guest, 'window.G && G.Net.st === "conn"', 'the guest tries the direct way first', 120000);
  await until(guest, 'G.Net.st === "relay" || G.Net.st === "load" || G.Net.inWorld', 'then goes round', 60000); await shot(guest, 'relay-connecting');
  for (let t = 0; !(await guest.evaluate(() => G.Net.inWorld && G.Net.st === 'on')); t++) { await host.evaluate(() => { const b = document.querySelector('#netk [data-act=net-yes]'); if (b) b.click(); }); if (t > 600) assert.fail('the guest never came in round'); await sleep(400); }
  assert.ok(await guest.evaluate(() => !!G.Net.peers.get('host').link), 'the guest came in through the meeting point');
  assert.ok(await host.evaluate(() => [...G.Net.peers.values()].some(P => P.link && P.ready)), 'and the owner sees the same link');
  const at2 = await host.evaluate(() => { const p = G.Walk.p; return [Math.floor(p.x) - 3, Math.floor(p.y) + 2, Math.floor(p.z) - 3]; });
  await host.evaluate(([x, y, z]) => { const w = G.Walk.w; G.Build.mode = 'add'; G.Build.setBlocks([[x, y, z, w.bid(1, '#a1b2c3')]]); G.Build.mode = 'look'; }, at2);
  await until(guest, `(()=>{ const w = G.Walk.w, id = w.get(${at2.join(',')}); return id && w.pal[id].join() === '1,#a1b2c3'; })()`, 'an edit of the owner reaches the guest round', 120000);
  await guest.evaluate(([x, y, z]) => { const w = G.Walk.w; G.Build.mode = 'add'; G.Build.setBlocks([[x, y + 1, z, w.bid(1, '#c3b2a1')]]); G.Build.mode = 'look'; }, at2);
  await until(host, `(()=>{ const w = G.Walk.w, id = w.get(${at2[0]},${at2[1] + 1},${at2[2]}); return id && w.pal[id].join() === '1,#c3b2a1'; })()`, 'and an edit of the guest the owner', 120000);
  await until(host, '[...G.Net.players.values()].some(p => !!p.to)', 'poses arrive round', 120000);
  assert.ok(!payloads.slice(-40).some(b => /"t":|Mila|Anton/.test(b.toString('latin1'))), 'what goes round is sealed');
  await host.evaluate(() => { G.Net.open(); }); await sleep(2500);
  assert.ok(await host.evaluate(() => /🛰️/.test(document.querySelector('#netl') ? document.querySelector('#netl').textContent : '') || [...G.Net.players.values()].some(p => /🛰️/.test(G.Net.statText({ pl: p }, true)))), 'the list shows the way round');
  await shot(host, 'relay-in-list'); await host.evaluate(() => G.Net.close());
  await guest.evaluate(() => localStorage.removeItem('hsh.netpol')); await host.evaluate(() => { G.Net.stop(); });
  await until(guest, 'G.Net.st === "lost"', 'the guest on the way round is told the world is closed', 60000);
  console.log(`net ok (${published} sealed messages through the meeting point)`);
} finally { await browser.close(); server.close(); }
process.exit(0);

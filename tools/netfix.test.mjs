// The builders' work costs the network nothing: node tools/netfix.test.mjs
// Anton (2026-12-02): the builders work deterministically, so their work need not be synced between the players (he saw the traffic grow
// during repairs). An owner and a guest in separate browser profiles (a small MQTT broker of this test as the meeting point). A house of
// the world is blasted, first by the owner, then by the guest (the builders' decisions are then the guest's, passed on by the owner):
//  - the repaired blocks are the same on both devices, cell by cell, and they are the generator's again;
//  - while the crew works not one block edit ('b') travels, the list of work is worked out on each device (no copy of it asked for);
//  - a guest that does not know the debris (as one that came in after the blast) asks for a copy of the list once and mends the same;
//  - the bytes of the builders' agent (Lock events) stay under a budget, and every kind of message is listed in bytes a second (the audit).
// The budget is a ratchet: tools/netfix.budget.json holds the most a repair may cost; lower it when the test prints that it fits lower.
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



const BUDGET_F = path.join(ROOT, 'tools/netfix.budget.json'), BUDGET = JSON.parse(fs.readFileSync(BUDGET_F, 'utf8'));
// the bytes by kind of message since the start of each page (Net.tl)
const tally = p => p.evaluate(() => JSON.parse(JSON.stringify(G.Net.tl)));
const diff = (b, a) => { const out = {}; for (const t of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = b[t] || { o: 0, i: 0, no: 0, ni: 0 }, y = a[t] || { o: 0, i: 0, no: 0, ni: 0 }; const d = { o: x.o - y.o, i: x.i - y.i, no: x.no - y.no, ni: x.ni - y.ni }; if (d.o || d.i) out[t] = d; } return out; };
const table = (what, d, sec) => { const rows = Object.entries(d).sort((x, y) => y[1].o + y[1].i - x[1].o - x[1].i); console.log(`${what} (${sec.toFixed(1)} s of the world):`); for (const [t, e] of rows) console.log(`  ${t.padEnd(5)} out ${(e.o / sec).toFixed(0).padStart(7)} B/s (${e.no} msgs)   in ${(e.i / sec).toFixed(0).padStart(7)} B/s (${e.ni} msgs)`); };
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
  await until(guest, 'G.Lock.synced', 'the guest has the world clock');
  // block ids are each device's own (the palette grows in the order a device meets colours): the guest's are pushed apart from the owner's
  // here, so a list compared by ids instead of the blocks' names fails every time, not now and then (2026-12-02: 2 asks for a copy in one run of three)
  await guest.evaluate(() => { const w = G.Walk.w; for (let i = 0; i < 7; i++) w.bid(1, '#0a0b' + (10 + i)); });
  {   // one brick that each device met at its own time: a different id on each, the same block. A list holding it hashes the same on both,
      // and a copy of it from the owner comes out as the guest's own id for it
    const one = p => p.evaluate(() => { const id = G.Walk.w.bid(1, '#0a0c99'), L = new Int32Array([5, 6, 7, id, 1]); return { id, h: G.Fix.hashL(L), b: [...G.Fix.toBytes(L)] }; });
    const [o, g] = await Promise.all([one(host), one(guest)]);
    const back = await guest.evaluate(b => { const L = G.Fix.fromBytes(new Uint8Array(b)); return L && [...L]; }, o.b);
    console.log('a new block: id', o.id, 'on the owner,', g.id, 'on the guest; hashes', o.h, g.h, '; the copy on the guest', back);
    assert.notStrictEqual(o.id, g.id, 'the guest numbers its blocks apart from the owner (the test needs that)');
    assert.strictEqual(o.h, g.h, 'a list hashes the same on every device: blocks by name, not by id');
    assert.deepStrictEqual(back, [5, 6, 7, g.id, 1], 'a copy of a list comes out in the guest\'s own ids');
  }
  // headless pages take seconds to draw a frame: the test steps the game itself (the frames of the walk without drawing)
  for (const p of [host, guest]) await p.evaluate(() => {
    window.RUN = s => { const W = G.Walk, w = W.w; for (let i = 0; i < s * 30; i++) { W.update(1 / 30); w.update(W.p.x, W.p.y, W.p.z, 60); G.Net.tick(1 / 30); } return G.Lock.n; };
    // the blocks of a box: a hash of them all, and the holes left (cells where the generator has a block of a house or a road and the world not)
    // (the steps of the crew and of whoever walks by lie on top of the world for a minute, each device its own, 79_grass.js: set aside)
    window.BOX = b => {
      G.Grass.heal();
      const w = G.Walk.w, F = G.Fix; let h = 0x811c9dc5 | 0, holes = 0, n = 0;
      for (let y = b[4] - 2; y <= b[5] + 2; y++) for (let z = b[2] - 2; z <= b[3] + 2; z++) for (let x = b[0] - 2; x <= b[1] + 2; x++) {
        const u = w.get(x, y, z); h = Math.imul(h ^ F.bk(u), 16777619); n++;   // (by the block's name: every device numbers its blocks for itself)
        const v = w.cell(w.base(x >> 4, z >> 4), (z & 15) << 4 | (x & 15), y);   // (the generator's answer for the cell, through the land's doors)
        if (u !== v && F.mends(x, y, z, v) && !w.occAt(x, y, z)) holes++;   // (what the builders mend: Fix.mends)
      }
      return { h: h >>> 0, holes, n };
    };
    { const sp = G.Fix.split; G.Fix.split = function (s, L, bb) { G.Fix.lastL = L; return sp.call(this, s, L, bb); }; }   // (the last list, to show how two lists differ)
    G.Law.harm = () => false; G.FIX.wait = 3; G.FIX.hand = 20; G.FIX.clear = 20; G.FIX.trip = 1; G.FIX.trips = 1; G.FIX.late = 2;   /* (not the pace of the hands is looked at here: tools/fixhand.test.mjs) */ const p = G.Walk.p; Object.assign(p, { x: -60, y: 82, z: -4, fly: true });
  });
  const both = s => Promise.all([host, guest].map(p => p.evaluate(s => RUN(s), s)));
  const agent = p => p.evaluate(() => { const a = [...G.Lock.A.values()].find(a => a.k === 'fix' && !a.gone && a.s); const V = a && a.v, c = V && V.car; return a ? { id: a.id, ph: a.s.ph, w: a.s.w, n: G.Lock.n, job: a.s.job ? a.s.job.n : -1, bb: a.s.job && a.s.job.bb || a.s.bb, car: c && G.Town.cars.includes(c) && c.mode === 'fix' ? [+c.x.toFixed(2), +c.z.toFixed(2)] : null, mode: c ? c.mode : '', crew: V && V.crew ? V.crew.length : c ? c.crew.length : 0 } : { n: G.Lock.n }; });
  const fails = [];
  // one repair: `who` blasts the house, the builders come, the network is watched from the moment the truck sets out to the end
  const repair = async (who, name, forget) => {
    await both(1);
    const dmg = await who.evaluate(() => { G.Boom.blast({ x: -60, y: 65, z: 29, n: 3, own: true }); G.Crash.settle(); return G.Fix.sites.map(s => [s.ph, s.rub.size]); });
    await both(.2); const [h00, g00] = await Promise.all([tally(host), tally(guest)]);   // (the blast's own edits are out: from here on the builders' events)
    let a = {}, b = {};
    for (let i = 0; i < 120 && !(a.id && b.id); i++) { await both(.5); [a, b] = await Promise.all([agent(host), agent(guest)]); }
    assert.ok(a.id && b.id && a.id === b.id, name + ': the builders set out on both devices');
    // as a guest who came in after the blast: it knows no debris, has no damaged place of its own and no list worked out before (it had one
    // when the builders set out late: then it had nothing to ask for, two runs of three); it cannot work the list out, it asks for a copy
    if (forget) await guest.evaluate(() => { const F = G.Fix; F.deb.clear(); F.got.clear(); F.sites.length = 0; for (const a of G.Lock.A.values()) if (a.k === 'fix' && a.v) a.v.ja = a.v.job = a.v.mk = null; });
    const [h0, g0] = await Promise.all([tally(host), tally(guest)]), n0 = a.n, id = a.id; let bb = null, phs = new Set(), seen = { owner: 0, guest: 0, park: [] };
    for (let i = 0; i < 500; i++) {
      await both(1); [a, b] = await Promise.all([agent(host), agent(guest)]); if (a.ph) phs.add(a.ph); if (a.bb) bb = a.bb;
      for (const q of [a, b]) if (q.mode && q.mode !== 'fix') seen.taken = q.mode;   // (Anton, 2026-12-02: the second player does not see the builders: the owner's traffic rows made the guest's truck a car of the lane)
      if (a.ph === 2 && a.car && a.crew === 3) seen.owner++; if (b.ph === 2 && b.car && b.crew === 3) seen.guest++;   // the truck parked and the crew out, on each screen
      if (a.ph === 2 && b.ph === 2 && a.car && b.car) seen.park.push(Math.hypot(a.car[0] - b.car[0], a.car[1] - b.car[1]));
      if (i % 10 === 0) console.log(name, 'owner', JSON.stringify(a), 'guest', JSON.stringify(b));
      if (!a.id && !b.id) break;
    }
    await both(5);   // (a cell somebody stood in waits for them to step aside; the last cubes land)
    const [h1, g1] = await Promise.all([tally(host), tally(guest)]), n1 = await host.evaluate(() => G.Lock.n), sec = (n1 - n0) / 20;
    const dh = diff(h1, h0), dg = diff(g1, g0), eh = diff(h1, h00), eg = diff(g1, g00);
    table(name + ': the owner of the world', dh, sec); table(name + ': the guest', dg, sec);
    const [A, B] = await Promise.all([host, guest].map(p => p.evaluate(bb => BOX(bb), bb)));
    // the cells that differ, with what stands there on either side: [cell, owner, guest, the generator's, is a thing there]
    if (A.h !== B.h || A.holes || B.holes) {
      const cells = await Promise.all([host, guest].map(p => p.evaluate(b => { const w = G.Walk.w, out = []; for (let y = b[4] - 2; y <= b[5] + 2; y++) for (let z = b[2] - 2; z <= b[3] + 2; z++) for (let x = b[0] - 2; x <= b[1] + 2; x++) { const u = w.get(x, y, z), v = w.cell(w.base(x >> 4, z >> 4), (z & 15) << 4 | (x & 15), y); if (u !== v) out.push([x, y, z, w.pal[u] ? w.pal[u].join('.') : u, w.pal[v] ? w.pal[v].join('.') : v, w.occAt(x, y, z) ? 1 : 0].join(' ')); } return out; }, bb)));
      const [a, b] = cells.map(c => new Set(c)); console.log(name, 'only the owner', [...a].filter(k => !b.has(k)).slice(0, 20), 'only the guest', [...b].filter(k => !a.has(k)).slice(0, 20));
    }
    const asks = (dh.Lj ? dh.Lj.no + dh.Lj.ni : 0) + (dg.Lj ? dg.Lj.no + dg.Lj.ni : 0);
    const r = { name, damage: dmg, phases: [...phs], bb, owner: A, guest: B, b: (dh.b ? dh.b.o : 0) + (dg.b ? dg.b.o : 0), le: (eh.Le ? eh.Le.o : 0) + (eg.Le ? eg.Le.o : 0), asks, sec };
    console.log(name, JSON.stringify(r));
    if (asks && !forget) {   // which cells the two devices saw differently
      const own = await host.evaluate(() => G.Fix.lastL ? [...G.Fix.lastL] : []);
      const mine = await guest.evaluate(() => G.Fix.miss ? [...G.Fix.miss.L] : []);
      const set = L => { const m = new Map(); for (let i = 0; i < L.length; i += 5) m.set(L.slice(i, i + 3).join(','), L.slice(i + 3, i + 5).join('/')); return m; };
      const A1 = set(own), B1 = set(mine), d = [];
      for (const [k, v] of A1) if (B1.get(k) !== v) d.push('owner ' + k + ' ' + v + ' guest ' + B1.get(k));
      for (const [k, v] of B1) if (!A1.has(k)) d.push('guest only ' + k + ' ' + v);
      console.log(name, 'lists', own.length / 5, mine.length / 5, 'differ in', d.length, d.slice(0, 30));
    }
    const check = (ok, msg) => { if (!ok) { fails.push(name + ': ' + msg); console.log('✗ ' + name + ': ' + msg); } };
    check(phs.has(2) && bb, 'the crew worked (phases ' + [...phs] + ')');
    check(!seen.taken, `the works truck stays the builders' on both screens (another device's traffic rows took it over: ${seen.taken})`);
    check(seen.owner > 0 && seen.guest > 0, `both draw the parked truck and the three builders at work (owner ${seen.owner}, guest ${seen.guest} looks)`);
    check(seen.park.length && Math.max(...seen.park) < .5, `the truck stands at the same place on both screens (${seen.park.map(d => d.toFixed(2))})`);
    check(A.h === B.h, `the same blocks on both devices (${A.h} vs ${B.h})`);
    check(A.holes === 0 && B.holes === 0, `every hole mended (owner ${A.holes}, guest ${B.holes} of ${A.n} cells)`);
    check(r.b === 0, `no block edit travels while the builders work (${r.b} bytes of 'b')`);
    if (forget) check(dh.LJ && dg.LJ && dg.LJ.ni >= 1, `the guest that could not work the list out got a copy (${JSON.stringify([dh.Lj, dh.LJ, dg.Lj, dg.LJ])})`);
    else check(asks === 0, `each device works the list out itself (${asks} asks for a copy)`);
    check(r.le <= BUDGET.le, `the builders' agent costs at most ${BUDGET.le} bytes (${r.le})`);
    if (r.le < BUDGET.le / 2) console.log(`(the budget of ${BUDGET.le} bytes could be lowered: this repair cost ${r.le})`);
    return r;
  };
  await sleep(2000);
  if (process.env.ONLY !== 'guest') await repair(host, 'owner blasts');
  if (!process.env.ONLY || process.env.ONLY === 'guest') await repair(guest, 'guest blasts');
  if (!process.env.ONLY) await repair(host, 'owner blasts, the guest has to ask for a copy', true);
  assert.deepStrictEqual(fails, [], fails.join('\n'));
  console.log('ok');
} finally { await browser.close(); server.close(); }

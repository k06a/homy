// A crater blown by a guest floods on every device, the same (77_flood.js, 81_net.js): node tools/floodnet.test.mjs
// Anton (build 414): a huge dynamite pit filled with water slowly, and in a game together a pit blown by a guest did not flood at all.
// The rule (docs/ARCHITECTURE.md "Liquids in the voxel world"): only the player's input travels (the charge, the blocks it took), each
// device lets the water run itself with the same engine. Two browsers through a meeting point of this test (as net.test.mjs, pax.test.mjs):
// the owner of a world by the sea, a guest beside them; the guest puts a charge on the beach. Both devices are stepped by hand (frames of
// 1/60 s, the messages pass between the steps). Then on both: the water in the crater, the cells below the sea still dry (0), the cells
// of the box the same; the guest's undo takes the water away on both, redo brings it back on both.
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
  const ctx = await browser.createBrowserContext(), p = await ctx.newPage();
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: true });
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/WebGL|GroupMarker|GPU stall|Failed to load resource/.test(t)) console.log(`[${name}]`, t.slice(0, 600)); });
  p.on('pageerror', e => console.log(`[${name} pageerror]`, e.stack || e.message));
  p.on('error', e => console.log(`[${name} crashed]`, e && e.message));
  await p.evaluateOnNewDocument((port, nick, relay) => { localStorage.setItem('hsh.netb', JSON.stringify([`ws://127.0.0.1:${port}/mqtt`])); localStorage.setItem('hsh.netice', '[]'); localStorage.setItem('hsh.lang', '"en"'); localStorage.setItem('hsh.seen', '99999'); if (relay) localStorage.setItem('hsh.netpol', '"relay"'); if (nick) localStorage.setItem('hsh.nick', JSON.stringify(nick)); }, PORT, name === 'host' ? 'Anton' : name === 'guest' ? 'Mila' : '', !!process.env.RELAY);
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 0 }); return p;   // two pages load the big page at once: on a small CI machine that takes longer than the default 30 s
};
const SLOW = +(process.env.SLOW || 1);   // a software renderer that draws a frame in 5 to 10 s (cloud containers): every wait on game time gets longer
const until = async (p, js, what, ms = 240000) => { const t = Date.now(); ms *= SLOW; for (;;) { const v = await p.evaluate(js).catch(() => false); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + (what || js) + ' ' + await p.evaluate(() => JSON.stringify(window.G ? { st: G.Net.st, role: G.Net.role, mq: G.Net.linked(), game: G.Game.state, inWorld: G.Net.inWorld, peers: G.Net.peers.size, knocks: G.Net.knocks.size, links: [...G.Net.peers.values()].map(P => P.link ? { k: P.k, open: P.open, ready: P.ready, out: P.out.length, bi: P.bi, bo: P.bo, next: P.link.next, got: P.link.got.size, seq: P.link.seq, un: P.link.un.size, unB: P.link.unB, rto: P.link.rto, moved: Math.round(performance.now() - P.link.moved), heard: Math.round(performance.now() - P.link.heard), dead: P.link.dead, low: !!P.r.onbufferedamountlow, thr: P.r.bufferedAmountLowThreshold } : { k: P.k, direct: 1, open: P.open }) } : { noG: document.readyState })).catch(e => String(e))); await sleep(300); } };
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['sea'], biome: 'meadow', town: 0, pets: 0 };
const POW = +(process.env.POW || 9);   // the largest charge (50 cells across)
// the helpers of both pages: stepping by hand, the top of a column, the dry cells below the surface joined to water (the truth of
// tools/flood.bench.mjs), a hash of the cells of a box
const HELP = () => { window.requestAnimationFrame = () => 0; const W = G.Walk, water = id => id && W.w.pm[id] === G.MAT.water;
  G.Fix.on = 0;   // no repair crews: what they put back is nobody's, so the world after a redo would differ from the one they had worked on by then (a block of theirs coming down into water: tools/boomwater.test.mjs 4)
  window.step = n => { for (let i = 0; i < n; i++) { try { W.update(1 / 60); } catch (e) { console.error('update', e.message); } G.Net.tick(1 / 60); } return 1; };
  window.ytop = (x, z) => { for (let y = 300; y > 0; y--) { const id = W.w.get(x, y, z); if (id) return [y, id]; } return [0, 0]; };
  window.dry = (x0, z0, r, wl) => { const w = W.w, S = 2 * r + 1, H = wl + 1, k = (x, y, z) => ((y * S) + (z - z0 + r)) * S + (x - x0 + r), seen = new Uint8Array(S * S * H), q = [];
    for (let z = z0 - r; z <= z0 + r; z++) for (let x = x0 - r; x <= x0 + r; x++) for (let y = 1; y <= wl; y++) if (water(w.get(x, y, z))) { seen[k(x, y, z)] = 1; q.push(x, y, z); }
    let n = 0; for (let i = 0; i < q.length; i += 3) { const x = q[i], y = q[i + 1], z = q[i + 2];
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) { const X = x + dx, Y = y + dy, Z = z + dz; if (Y < 1 || Y > wl || Math.abs(X - x0) > r || Math.abs(Z - z0) > r) continue; const j = k(X, Y, Z); if (seen[j]) continue; seen[j] = 1; const id = w.get(X, Y, Z);
        if (id === 0 && !w.occAt(X, Y, Z)) { n++; q.push(X, Y, Z); if (window.dryL && dryL.length < 40) dryL.push([X, Y, Z, w.get(X + 1, Y, Z), w.get(X - 1, Y, Z), w.get(X, Y + 1, Z), w.get(X, Y - 1, Z), w.get(X, Y, Z + 1), w.get(X, Y, Z - 1)].join(' ')); } else if (water(id)) q.push(X, Y, Z); } }
    return n; };
  window.box = (x0, z0, r, y0, y1) => { const w = W.w; let h = 0, wet = 0; for (let y = y0; y <= y1; y++) for (let z = z0 - r; z <= z0 + r; z++) for (let x = x0 - r; x <= x0 + r; x++) { const id = w.get(x, y, z), p = id ? w.pal[id] : null; if (water(id)) wet++; h = (Math.imul(h, 31) + (p ? (p[0] * 977 + (parseInt(String(p[1]).slice(1), 16) | 0)) : 0)) | 0; } return { h, wet }; };
  window.why = () => ({ fl: G.Flood.busy(), ps: G.Flood.ps.map(P => [P.st, P.L, P.A, P.NS | 0].join(':')).join(' '), dr: G.Flood.dr.length, drop: G.Flood.dr.slice(0, 4).map(d => [d.x, d.y, d.z, d.a, d.w].join(',')).join(' '), hq: G.Flood.hq.length, rq: G.Flood.rq.length, rc: G.Crash.rc.size, boom: G.Boom.list.length, jobs: G.Crash.jobs.size, bat: !!G.Crash.bat, cl: G.Crash.list.length, bq: G.Net.bq.length });
  window.calm = () => !G.Flood.busy() && !G.Boom.list.length && !G.Crash.jobs.size && !G.Crash.bat && !G.Net.bq.length;
  return 1; };
// both devices a little at a time, the messages pass in between; until both are calm for a while
const both = async (pages, sec, need) => { let calm = 0; for (let t = 0; t < sec * 60; t += 30) { for (const p of pages) await p.evaluate('step(30)'); await sleep(60); const c = (await Promise.all(pages.map(p => p.evaluate('calm()')))).every(Boolean); calm = c ? calm + 1 : 0; if (t >= need * 60 && calm >= 6) return t / 60; } console.log('not calm', await Promise.all(pages.map(p => p.evaluate('why()')))); return -1; };
try {
  const host = await open(URL0, 'host');
  await until(host, 'window.G && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'library');
  await host.evaluate(p => { Object.assign(G.P, p); G.UIStart.setSeed(3); }, P);
  await sleep(1500); await host.evaluate(() => { G.Game.play(); }); await until(host, '!!G.Walk.w && G.Game.state === "walk"', 'host world');
  await sleep(6000);
  await host.evaluate(() => G.Net.open()); await until(host, 'G.Net.role === "host" && G.Net.linked() === 1', 'host at the meeting point');
  const link = await host.evaluate(() => G.Net.link());
  const guest = await open(link, 'guest');
  await until(guest, 'window.G && G.Net.st === "ask"', 'guest is waiting for the owner').catch(async e => { throw new Error(e.message + '\nthe host meanwhile: ' + await host.evaluate(() => JSON.stringify({ st: G.Net.st, role: G.Net.role, mq: G.Net.linked(), game: G.Game.state, knocks: G.Net.knocks.size, hidden: document.hidden }))); });
  await until(host, 'G.Net.knocks.size === 1', 'the knock reaches the owner');
  await host.evaluate(() => { G.Net.close(); });
  await host.evaluate(() => document.querySelector('#netk [data-act=net-yes]').click());
  await until(guest, 'G.Net.inWorld && G.Game.state === "walk" && G.Net.st === "on"', 'the guest is in the world');
  await until(host, 'G.Net.players.size === 1', 'the owner sees the guest');
  await sleep(8000);
  for (const p of [host, guest]) await p.evaluate(HELP);
  // WATCH=x,y,z: who writes that cell, on both devices (a debugging aid: the calls that change it, with where they came from)
  if (process.env.WATCH) for (const p of [host, guest]) await p.evaluate(`(() => { const [x, y, z] = [${process.env.WATCH}], w = G.Walk.w; window.WL = []; let fr = 0; const W = G.Walk, up = W.update; W.update = function () { fr++; return up.apply(this, arguments); };
    const wrap = (o, n) => { const f = o[n]; o[n] = function () { const a = w.get(x, y, z), r = f.apply(this, arguments), b = w.get(x, y, z); if (a !== b && WL.length < 80) WL.push(fr + ' ' + n + ' ' + JSON.stringify(w.pal[a] || 0) + '>' + JSON.stringify(w.pal[b] || 0) + ' ph ' + G.Boom.ph + ' sides ' + [[1, 0], [-1, 0], [0, 1], [0, -1]].map(d => w.get(x + d[0], y, z + d[1]) + '/' + w.get(x + d[0], y - 1, z + d[1])).join(' ') + ' under ' + w.get(x, y - 1, z) + ' over ' + w.get(x, y + 1, z) + ' ' + (new Error().stack || '').split('\\n').slice(2, 7).map(s => s.trim().replace(/ \\(.*\\)/, '').replace('at ', '')).join('<')); return r; }; };
    wrap(w, 'set'); wrap(w, 'put'); wrap(w, 'clear'); wrap(G.Flood, 'wr'); wrap(G.Crash, 'put'); wrap(G.Net, 'blocksIn');
    // what the water engine did with that cell: every time it was told of it (near), offered to a pour (open, push), and the stage of every pour then
    { const F = G.Flood, ST = () => F.ps.map(P => P.st + (P.bh ? 'h' : '') + ':L' + P.L + ':' + (P.c ? P.c.e || 'cmd' : P.c) + ':' + (F.has(P, x, y, z) ? 'has' : 'no') + ':A' + P.A).join(',') || 'no pour';
      const at = (n, i) => { const f = F[n]; F[n] = function () { const A = arguments; if (A[i] !== x || A[i + 1] !== y || A[i + 2] !== z) return f.apply(this, A); const b = ST(), r = f.apply(this, A); if (WL.length < 80) WL.push(fr + ' ' + n + (n === 'push' ? ' o=' + A[4] : '') + ' ph ' + G.Boom.ph + ' pours before [' + b + '] after [' + ST() + '] cell ' + w.get(x, y, z)); return r; }; };
      at('near', 1); at('open', 1); at('push', 1); at('drip', 0); at('hang', 1); }
    window.SEQ = []; const F = G.Flood, fu = F.fu, rm = F.remote, wetN = () => { let n = 0; for (let y = 20; y < 70; y++) for (let Z = z - 40; Z <= z + 40; Z++) for (let X = x - 10; X <= x + 60; X++) if (w.pm[w.get(X, y, Z)] === G.MAT.water) n++; return n; };
    F.fu = function (f, k, u) { const h = F.ext.get(f + ':' + k), a = wetN(); const r = fu.apply(this, arguments); SEQ.push(fr + ' fu ' + f + ':' + k + ' u=' + u + ' record ' + (h ? h.wet ? h.wet.length + ' cells' : 'no water' : 'none') + ' water ' + a + '>' + wetN()); return r; };
    F.remote = function (f, k, fn) { const r = rm.apply(this, arguments); if (SEQ.length < 60 && (k < 0 || SEQ.length < 6)) SEQ.push(fr + ' edits ' + f + ':' + k); return r; }; return 1; })()`);
  // a beach by the sea near the owner (the guest stands beside them), loaded on both devices
  const shore = await host.evaluate(() => { const W = G.Walk, w = W.w, p = W.p, water = id => id && w.pm[id] === G.MAT.water, px = Math.floor(p.x), pz = Math.floor(p.z);
    for (let r = 4; r < 200; r += 2) for (let a = 0; a < 64; a++) {
      const x = px + Math.round(Math.cos(a / 64 * 6.283) * r), z = pz + Math.round(Math.sin(a / 64 * 6.283) * r), t = ytop(x, z); if (!t[1] || water(t[1])) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = ytop(x + dx * 3, z + dz * 3); if (water(u[1]) && t[0] - u[0] >= 0 && t[0] - u[0] <= 2) return [x, t[0], z, u[0]]; }
    }
    return null; });
  assert.ok(shore, 'a beach near the owner'); console.log('players', await host.evaluate(() => [G.Walk.p.x, G.Walk.p.z].map(Math.round)), await guest.evaluate(() => [G.Walk.p.x, G.Walk.p.z].map(Math.round))); const [x, y, z, wl] = shore, R = await guest.evaluate(`G.BOOM.R(${POW})`), r = R + 10;
  const same0 = await Promise.all([host, guest].map(p => p.evaluate(`box(${x}, ${z}, ${r}, ${wl - R - 2}, ${wl})`)));
  assert.equal(same0[0].h, same0[1].h, 'the same beach on both devices before the blast'); console.log('beach', shore, 'reach', R, 'water in the box', same0[0].wet);
  // the guest puts the charge (the same tap as a player's)
  await guest.evaluate(`(() => { const W = G.Walk, w = W.w; W.setMode('boom'); G.Boom.setPow(${POW}); G.Boom.last = 0; G.Build.tap({ x: ${x}, y: ${y}, z: ${z}, nx: 0, ny: 1, nz: 0, id: w.get(${x}, ${y}, ${z}) }); W.setMode('look'); return G.Boom.list.length })()`);
  await until(host, 'G.Boom.list.length === 1', 'the owner sees the charge', 30000);
  const t1 = await both([host, guest], 180, 14); assert.ok(t1 > 0, 'both devices calm down');
  const res = await Promise.all([host, guest].map(p => p.evaluate(`({ ...box(${x}, ${z}, ${r}, ${wl - R - 2}, ${wl}), dry: dry(${x}, ${z}, ${r}, ${wl}), ext: G.Flood.ext ? G.Flood.ext.size : -1 })`)));
  console.log('after the blast', { game_s: t1, host: res[0], guest: res[1] });
  if (process.env.WATCH) for (const p of [host, guest]) console.log('writes of ' + process.env.WATCH + ':\n' + (await p.evaluate('WL')).join('\n'));
  if (process.env.DBG) for (const p of [host, guest]) console.log(await p.evaluate(`(window.dryL = [], dry(${x}, ${z}, ${r}, ${wl}), dryL.join('\\n'))`));
  if (process.env.DBG) { const hs = await Promise.all([host, guest].map(p => p.evaluate(`(() => { const w = G.Walk.w, o = {}; for (let y = ${wl - R - 2}; y <= ${wl + 3}; y++) { let n = 0; for (let z = ${z - r}; z <= ${z + r}; z++) for (let x = ${x - r}; x <= ${x + r}; x++) if (w.pm[w.get(x, y, z)] === G.MAT.water) n++; o[y] = n; } return o; })()`))); console.log('layers', JSON.stringify(hs[0]), '\n', JSON.stringify(hs[1])); } if (process.env.DBG) { const ds = await Promise.all([host, guest].map(p => p.evaluate(`(() => { const w = G.Walk.w, a = []; for (let y = ${wl - R - 2}; y <= ${wl + 3}; y++) for (let z = ${z - r}; z <= ${z + r}; z++) for (let x = ${x - r}; x <= ${x + r}; x++) a.push(w.get(x, y, z)); return a; })()`))); const S = 2 * r + 1, dc = []; let n = 0, kinds = {}; for (let i = 0; i < ds[0].length; i++) if (ds[0][i] !== ds[1][i]) { const k = ds[0][i] + '/' + ds[1][i]; kinds[k] = (kinds[k] || 0) + 1; const y = Math.floor(i / (S * S)) + wl - R - 2, zz = Math.floor(i / S) % S + z - r, xx = i % S + x - r; if (dc.length < 80) dc.push([xx, y, zz]); if (n++ < 12) console.log('diff', xx, y, zz, k); } console.log('diff kinds', JSON.stringify(kinds));
    console.log('rows of the guest\'s command at those cells', await guest.evaluate(`(() => { const w = G.Walk.w, c = G.Hist.list[G.Hist.at - 1], R = c.rec, D = new Set(${JSON.stringify(dc)}.map(q => q.join(','))), o = []; for (let i = 0; i < R.n; i++) { const k = R.x(i) + ',' + R.y(i) + ',' + R.z(i); if (D.has(k)) o.push(k + ' row ' + i + ' ' + R.was(i) + '>' + R.to(i)); } return [c.e, R.n, JSON.stringify(w.pal[7]), JSON.stringify(w.pal[83]), JSON.stringify(w.pal[62]), o.join(' | ')]; })()`)); }
  assert.ok(res[1].wet > same0[1].wet + 500, 'the crater floods on the guest\'s device: ' + (res[1].wet - same0[1].wet));
  assert.ok(res[0].wet > same0[0].wet + 500, 'the crater floods on the owner\'s device: ' + (res[0].wet - same0[0].wet));
  assert.equal(res[0].dry, 0, 'nothing dry below the sea at the owner\'s'); assert.equal(res[1].dry, 0, 'nothing dry below the sea at the guest\'s');
  assert.equal(res[0].wet, res[1].wet, 'the same water on both devices'); assert.equal(res[0].h, res[1].h, 'the same cells on both devices');
  // the guest's undo: the water and the hole go on both; redo: back on both
  await guest.evaluate(() => { G.Hist.undo(G.Walk.w); return 1; }); const t2 = await both([host, guest], 30, 2);
  const un = await Promise.all([host, guest].map(p => p.evaluate(`box(${x}, ${z}, ${r}, ${wl - R - 2}, ${wl})`)));
  console.log('after undo', { game_s: t2, host: un[0], guest: un[1] });
  assert.equal(un[1].h, same0[1].h, 'undo gives the guest the beach back'); assert.equal(un[0].h, same0[0].h, 'and the owner too');
  await guest.evaluate(() => { G.Hist.redo(G.Walk.w); return 1; }); const t3 = await both([host, guest], 30, 2);
  const re = await Promise.all([host, guest].map(p => p.evaluate(`box(${x}, ${z}, ${r}, ${wl - R - 2}, ${wl})`)));
  console.log('after redo', { game_s: t3, host: re[0], guest: re[1] });
  if (process.env.WATCH) console.log('the owner: messages of edits, undo and redo\n' + (await host.evaluate('SEQ')).join('\n'));
  assert.equal(re[1].h, res[1].h, 'redo brings the crater and its water back to the guest'); assert.equal(re[0].h, res[0].h, 'and to the owner');
  console.log('floodnet: ok');
} finally { await browser.close(); server.close(); }

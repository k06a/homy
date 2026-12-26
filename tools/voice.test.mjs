// Voice between players (src/game/82_voice.js): node tools/voice.test.mjs
// 1. the Opus line of a session description; 2. the built game in headless Chrome with a fake microphone (a beep), an owner and
// two guests through a small MQTT broker of this test: the lines come up after the join, a guest's voice reaches the owner and,
// through the owner, the other guest; Opus runs with DTX and FEC under the bitrate cap; direction, distance and walls shape
// the sound; muting a player, switching the sound off and the microphone off stop the voice at the owner; a reloaded guest
// gets its lines again; the three states of the microphone (off, near, everywhere) and the ducking of the game sounds. NO_BROWSER=1 runs only the first part. SHOTS=dir also writes pictures.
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

{ // ----- 1. the Opus line -----
  const src = fs.readFileSync(path.join(ROOT, 'src/game/82_voice.js'), 'utf8');
  const V = new Function('VOICE_BPS', 'return ({' + src.slice(src.indexOf('  tune(sdp) {'), src.indexOf('  opusOnly(')) + '})')(24000);
  const sdp = 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111 0\r\na=rtpmap:111 opus/48000/2\r\na=fmtp:111 minptime=10;useinbandfec=1\r\na=rtpmap:0 PCMU/8000\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=rtpmap:111 opus/48000/2\r\na=fmtp:111 minptime=10;useinbandfec=0;stereo=1\r\n';
  const out = V.tune(sdp), lines = out.split('\r\n').filter(l => l.startsWith('a=fmtp:111'));
  assert.equal(lines.length, 2); for (const l of lines) for (const k of ['useinbandfec=1', 'usedtx=1', 'stereo=0', 'maxaveragebitrate=24000', 'minptime=10']) assert.ok(l.split(/[ ;]/).includes(k), l + ' has ' + k);
  assert.equal(V.tune(out), out, 'tuning twice changes nothing');
  assert.ok(V.tune('m=audio 9 X 96\r\na=rtpmap:96 opus/48000/2\r\na=sendrecv\r\n').includes('a=rtpmap:96 opus/48000/2\r\na=fmtp:96 minptime=10;useinbandfec=1;usedtx=1'), 'a line is added when there was none');
  const plain = 'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n'; assert.equal(V.tune(plain), plain);
  console.log('opus line ok');
}
if (process.env.NO_BROWSER) process.exit(0);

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

// the fake microphone plays a file: a voice-like buzz (a sawtooth whose pitch wanders, cut into syllables), which the noise
// suppression of the browser lets through, unlike the built-in beep
const WAV = path.join(fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'homy-voice-')), 'voice.wav');
{ const sr = 48000, n = sr * 8, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  let ph = 0, lp = 0; for (let i = 0; i < n; i++) { const t = i / sr, f = 150 + 50 * Math.sin(t * 2.1) + 25 * Math.sin(t * 7.3); ph = (ph + f / sr) % 1; const syl = Math.max(0, Math.sin(t * Math.PI * 5)) ** .5, saw = 2 * ph - 1; lp += (saw - lp) * (.15 + .1 * Math.sin(t * 3.7)); b.writeInt16LE(Math.round(lp * syl * 14000), 44 + i * 2); }
  fs.writeFileSync(WAV, b); }
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=900,700',
    '--disable-features=WebRtcHideLocalIpsWithMdns', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-audio-capture=' + WAV, '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
});
const SHOTS = process.env.SHOTS; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const open = async (url, name, w = 900, h = 700) => {
  const ctx = await browser.createBrowserContext(), p = await ctx.newPage(); if (!SHOTS) await undrawn(p);
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: true });
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/WebGL|GroupMarker|GPU stall|Failed to load resource/.test(t)) console.log(`[${name}]`, t.slice(0, 600)); });
  p.on('pageerror', e => console.log(`[${name} pageerror]`, e.stack || e.message));
  await p.evaluateOnNewDocument((port, nick) => { localStorage.setItem('hsh.netb', JSON.stringify([`ws://127.0.0.1:${port}/mqtt`])); localStorage.setItem('hsh.netice', '[]'); localStorage.setItem('hsh.lang', '"en"'); localStorage.setItem('hsh.seen', '99999'); if (nick) localStorage.setItem('hsh.nick', JSON.stringify(nick)); }, PORT, name === 'host' ? 'Anton' : name);
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 0 }); return p;   // two pages load the big page at once: on a small CI machine that takes longer than the default 30 s
};
const until = async (p, js, what, ms = 240000) => { const t = Date.now(); for (;;) { const v = await p.evaluate(js).catch(() => false); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + (what || js) + ' ' + await p.evaluate(() => JSON.stringify(window.G ? { st: G.Net.st, role: G.Net.role, mq: G.Net.linked(), game: G.Game.state, inWorld: G.Net.inWorld, peers: G.Net.peers.size, knocks: G.Net.knocks.size } : { noG: document.readyState })).catch(e => String(e))); await sleep(300); } };
const shot = async (p, name) => { if (SHOTS) { await sleep(1500); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); } };

try {
  const world = async p => { await until(p, 'G.Net.inWorld && G.Game.state === "walk" && G.Net.st === "on"', 'in the world'); await p.evaluate(() => G.Sfx.init()); };
  const host = await open(URL0, 'host');
  await until(host, 'window.G && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'library');
  await host.evaluate(() => { Object.assign(G.P, { site: ['town'], biome: 'meadow', town: 2 }); G.UIStart.setSeed(20261129); });
  await sleep(1500); await host.evaluate(() => { G.Game.play(); }); await until(host, '!!G.Walk.w && G.Game.state === "walk"', 'host world');
  await sleep(3000); await host.evaluate(() => { G.Sfx.init(); return G.Net.open(); }); await until(host, 'G.Net.role === "host" && G.Net.linked() === 1', 'host at the meeting point');
  const link = await host.evaluate(() => G.Net.link()); await host.evaluate(() => G.Net.close());
  assert.equal(await host.evaluate(() => !!document.querySelector('#netl .nvr')), false, 'alone: no voice switches');
  const letIn = async n => { await until(host, 'G.Net.knocks.size === 1', 'a knock'); await host.evaluate(() => document.querySelector('#netk [data-act=net-yes]').click()); await until(host, 'G.Net.players.size === ' + n, 'the owner sees guest ' + n); };
  const A = await open(link, 'Mila'); await letIn(1); await world(A);
  const B = await open(link, 'Tom'); await letIn(2); await world(B);
  const [a, b] = await host.evaluate(() => [...G.Net.players.values()].map(p => p.id)); assert.deepEqual([a, b], [1, 2]);

  // ----- the lines come up by themselves, silent -----
  const linked = 'G.Voice.links.size && [...G.Voice.links.values()].every(L => L.ok)';
  await until(host, 'G.Voice.links.size === 2 && [...G.Voice.links.values()].every(L => L.ok)', 'the owner has a line to each guest'); await until(A, linked, 'A has its line'); await until(B, linked, 'B has its line');
  assert.deepEqual(await B.evaluate(() => [G.Voice.ears.size, !!G.Voice.mic, G.Voice.spk]), [3, false, true], 'three slots to listen to, the microphone is off until asked');
  assert.deepEqual(await host.evaluate(() => [...G.Voice.links.values()].map(L => L.slot)), [[-1, -1, -1], [-1, -1, -1]]);
  await until(B, `!!document.querySelector('#netl .nvr [data-act=net-vmic].off') && !!document.querySelector('#netl .nvr [data-act=net-vspk]')`, 'the two switches stand above the list of players', 30000)   // the list is drawn in the next frame
    .catch(async e => { throw new Error(e.message + ' | B ' + await B.evaluate(() => { const N = G.Net, L = N.lbox; return JSON.stringify({ pl: N.players.size, lbox: !!L, conn: !!L && L.isConnected, par: L && L.parentNode && L.parentNode.id, mm: !!document.querySelector('#mm'), root: !!G.Minimap.root, hud: !!G.Walk.hud, inHud: !!(G.Walk.hud && G.Walk.hud.isConnected), h: L ? L.innerHTML.slice(0, 400) : '', mic: !!G.Voice.mic, frames: G.Nav.fr }); }).catch(String)); });
  const stats = p => p.evaluate(async () => { const P = [...G.Net.peers.values()][0], out = { codecs: [], sent: 0, recv: 0, ts: 0, state: P.pc.connectionState }; (await P.pc.getStats()).forEach(s => { if (s.type === 'codec') out.codecs.push(s.mimeType + ' ' + s.sdpFmtpLine); if (s.type === 'outbound-rtp') { out.sent += s.bytesSent; out.ts = Math.max(out.ts, s.timestamp); } if (s.type === 'inbound-rtp') out.recv += s.bytesReceived; }); return out; });
  assert.equal((await stats(A)).sent, 0, 'no microphone: nothing is sent');
  assert.deepEqual(await A.evaluate(() => [G.Net.st, G.Net.peers.get('host').r.readyState]), ['on', 'open'], 'the game channels live through the new lines');

  // ----- A switches the microphone on: the owner hears A, and B hears A through the owner -----
  await A.evaluate(() => document.querySelector('#netl [data-act=net-vmic]').click());
  await until(A, '!!G.Voice.mic && G.Voice.talk.has(G.Net.pid)', 'A has a microphone and sees itself talking'); assert.equal(await A.evaluate(() => G.Voice.mode), 1, 'the first tap: heard nearby');
  await until(host, `G.Voice.talk.has(${a})`, 'the owner sees A talking');
  const heard = (p, pid) => p.evaluate(pid => { let m = 0; for (const e of G.Voice.ears.values()) if (e.pid === pid && e.an) m = Math.max(m, G.Voice.peak(e.an)); return m; }, pid);
  const hears = async (p, pid, what) => { for (let i = 0; i < 80; i++) { if (await heard(p, pid) > .01) return; await sleep(250); } throw new Error('silence: ' + what); };
  await hears(host, a, 'the owner hears A');
  await until(B, `G.Voice.talk.has(${a}) && [...G.Voice.links.values()][0].slot.includes(${a})`, 'B is told A talks and has A in a slot');
  await hears(B, a, 'B hears A through the owner');
  await until(B, `document.querySelector('#netl [data-pk=p${a}]').classList.contains('talk')`, 'the chip of the one who talks is lit', 20000);
  assert.equal(await heard(A, a), 0, 'nobody hears themselves');
  const sa = await stats(A); assert.ok(sa.codecs.some(c => /opus/i.test(c) && /usedtx=1/.test(c) && /useinbandfec=1/.test(c) && /maxaveragebitrate=24000/.test(c)), 'Opus with DTX and FEC: ' + sa.codecs.join(' | '));
  assert.ok(sa.codecs.every(c => /opus/i.test(c)), 'only Opus: ' + sa.codecs.join(' | '));
  const sh = await host.evaluate(async () => { const out = []; for (const P of G.Net.peers.values()) { const st = await P.pc.getStats(), ids = new Set(); st.forEach(s => { if (s.type === 'outbound-rtp' && s.codecId) ids.add(s.codecId); }); st.forEach(s => { if (s.type === 'codec' && ids.has(s.id)) out.push(s.sdpFmtpLine); }); } return out; });
  assert.ok(sh.length && sh.every(c => /usedtx=1/.test(c) && /useinbandfec=1/.test(c)), 'the owner forwards with the same settings: ' + sh.join(' | '));
  await sleep(1000); const s0 = await stats(A); await sleep(6000); const s1 = await stats(A), kbps = (s1.sent - s0.sent) * 8 / (s1.ts - s0.ts);   // over the time between the two reports (a busy page answers late)
  console.log('A sends', kbps.toFixed(1), 'kbit/s'); assert.ok(kbps > 1 && kbps < 34, 'the voice stays under the cap: ' + kbps);

  // ----- traffic and delay by player: a guest's link is to the owner, another guest is reached through the owner -----
  const nst = pid => `(document.querySelector('#netl [data-pk=p${pid}] .nst') || {}).textContent || ''`;
  await until(B, `/^≈\\d+ ms · ↓ [\\d.]+ (B|KB|MB)$/.test(${nst(a)})`, 'B: A is two legs away, and only what came from A is counted', 60000);
  await until(B, `/^\\d+ ms · ⇅ [\\d.]+ (KB|MB)$/.test(${nst(0)})`, 'B: the link to the owner', 60000);
  await until(host, `/^\\d+ ms · ⇅ /.test(${nst(a)}) && /^\\d+ ms · ⇅ /.test(${nst(b)})`, 'the owner: a link to each guest', 60000);
  const nstat = (p, pid) => p.evaluate(pid => { const N = G.Net, s = N.stat(N.people().find(x => x.pl && x.pl.id === pid)), P = N.role === 'host' ? N.peer(pid) : N.peers.get('host'); return { ms: s.ms, up: s.up, dn: s.dn, via: s.via, bo: P.bo, hp: N.hping.get(pid) }; }, pid);
  const nA = await nstat(A, 0), nBA = await nstat(B, a), nB = await nstat(B, 0); console.log('stat', JSON.stringify([nA, nBA, nB]));
  assert.ok(nA.up > nA.bo + 15000, 'the voice is counted, not only the game messages: ' + JSON.stringify(nA));
  assert.ok(nBA.via === 1 && nBA.dn > 0 && nBA.dn < nB.dn && nBA.hp >= 0 && nBA.ms >= nB.ms, 'through the owner: a part of the link and both legs of the delay');
  await B.evaluate(a => { G.Net.sel = 'p' + a; G.Net.ui(); }, a);
  assert.match(await B.evaluate(() => document.querySelector('#netm .nsx').textContent), /📶 ≈\d+ ms via the owner · ↓ [\d.]+ (B|KB|MB)$/); if (process.env.SHOTS) { await sleep(1500); await B.screenshot({ path: process.env.SHOTS + '/guest-sees-guest.png' }); await host.screenshot({ path: process.env.SHOTS + '/owner-list.png' }); }
  await B.evaluate(() => { G.Net.sel = ''; G.Net.ui(); });

  await until(B, 'G.Sfx.busV < .5 && G.Sfx.busG.gain.value < .5', 'the game sounds are pushed down on B'); assert.ok(await B.evaluate(() => G.Voice.outG.gain.value > 1.5), 'and the voices are boosted');
  assert.equal(await A.evaluate(() => G.Sfx.busV === undefined || G.Sfx.busV === 1), true, 'the one who talks alone keeps the game sounds');

  // ----- where the voice comes from -----
  // the second tap: A is heard everywhere
  await A.evaluate(() => document.querySelector('#netl [data-act=net-vmic]').click()); assert.deepEqual(await A.evaluate(() => [G.Voice.mode, document.querySelector('#netl [data-act=net-vmic]').textContent]), [2, '📡']);
  await until(B, `G.Voice.wide.has(${a})`, 'B is told that A talks to everywhere');
  // B stands still and looks along +z; A is put around B
  const yaw0 = 0; await B.evaluate(y => { const p = G.Walk.p, w = G.Walk.w; p.fly = true; p.y += 30;
    // in the open: no voxel on the lines to where A will stand (to the right and left, up to 40 m ahead), whatever houses and trees the world puts around the spot where B came in
    const open = Y => { for (let x = Math.floor(p.x) - 10; x <= Math.floor(p.x) + 10; x++) for (let z = Math.floor(p.z) - 10; z <= Math.floor(p.z) + 190; z++) for (let k = -2; k <= 16; k++) if (w.solid(x, Math.floor(Y) + k, z)) return false; return true; };
    for (let i = 0; i < 40 && !open(p.y); i++) p.y += 8;
    p.yaw = y; p.pitch = 0; window.B0 = [p.x, p.y, p.z]; }, yaw0);
  const b0 = await B.evaluate(() => B0);
  const putA = async (dx, dy, dz) => { await A.evaluate((x, y, z) => { const p = G.Walk.p; p.fly = true; window.HOLD = [x, y, z]; if (!window.HT) window.HT = setInterval(() => { p.x = HOLD[0]; p.y = HOLD[1]; p.z = HOLD[2]; p.vy = 0; }, 30); }, b0[0] + dx, b0[1] + dy, b0[2] + dz);
    await until(B, `(()=>{ const t = G.Net.players.get(${a}).to; return t && Math.hypot(t[1] - ${b0[0] + dx}, t[3] - ${b0[2] + dz}) < 1 && Math.abs(G.Walk.cam.eye[0] - ${b0[0]}) < 1 })()`, 'A is seen at the new place'); await sleep(1500); };
  // the voice is steered in the game's frame: wait for two frames first (software rendering draws about one a second)
  const ear = () => B.evaluate(a => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))).then(() => B.evaluate(a => { const e = [...G.Voice.ears.values()].find(e => e.pid === a); return e && { far: e.far, gain: e.gain, wall: e.wall, x: e.at[0], z: e.at[2], lp: e.at[3], hp: 60 + 340 * e.far }; }, a));   // what the voice is steered to (the audio parameters glide there)
  await B.evaluate(() => { window.BT = setInterval(() => { const p = G.Walk.p; p.x = B0[0]; p.y = B0[1]; p.z = B0[2]; p.vy = 0; p.yaw = 0; p.pitch = 0; }, 30); });
  // the camera follows in B's next frames (about one a second in software): read it only once it stands at B0, eyes above the feet
  await until(B, 'Math.abs(G.Walk.cam.eye[0] - B0[0]) < 1 && Math.abs(G.Walk.cam.eye[2] - B0[2]) < 1 && G.Walk.cam.eye[1] > B0[1] && G.Walk.cam.eye[1] < B0[1] + 20', 'B\'s camera stands at B0', 30000);
  await B.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const R = await B.evaluate(() => [...G.Walk.cam.r]), EO = await B.evaluate(() => G.Walk.cam.eye[1] - B0[1]) - 7;   // the right hand of B's camera; EO puts A's head level with B's eyes
  await putA(R[0] * 8, EO, R[2] * 8); let e = await ear(); console.log('right', JSON.stringify(e));
  assert.ok(e.x > .8 && Math.abs(e.z) < .4, 'a voice on the right is heard on the right'); assert.ok(e.gain > .99 && e.far === 0 && e.wall === 0 && e.lp > 15000, 'close and in the open: full and clear');
  await until(B, `(()=>{ const e = [...G.Voice.ears.values()].find(e => e.pid === ${a}); return e.g.gain.value > .9 && e.pan.positionX.value > .7 })()`, 'the audio nodes follow', 30000);
  await putA(-R[0] * 8, EO, -R[2] * 8); e = await ear(); assert.ok(e.x < -.8, 'on the left: on the left');
  await putA(0, EO, 100); e = await ear(); console.log('20 m ahead', JSON.stringify(e)); assert.ok(e.gain < .4 && e.gain >= .22 && e.z < -.9 && Math.abs(e.x) < .2, '20 m ahead: quieter, in front');
  await putA(R[0] * 2000, EO, R[2] * 2000); e = await ear(); console.log('400 m', JSON.stringify(e));
  assert.ok(Math.abs(e.gain - .22) < .001 && e.far === 1 && Math.abs(e.x) < .05 && e.lp < 3600 && e.hp > 350, 'far away: the quiet radio voice in the middle');
  await hears(B, a, 'B still hears A from far away');
  // heard nearby only: far away the voice is gone, and the owner does not even send it
  await A.evaluate(() => G.Voice.micSet(1)); await until(B, `!G.Voice.wide.has(${a}) && ![...G.Voice.links.values()][0].slot.includes(${a})`, 'a near voice is not sent to a far listener'); e = await ear(); assert.equal(e, undefined);
  await putA(0, EO, 100); await until(B, `[...G.Voice.links.values()][0].slot.includes(${a})`, 'at 20 m it is sent again'); await sleep(800); e = await ear(); console.log('near mode, 20 m', JSON.stringify(e)); assert.ok(Math.abs(e.gain - .2) < .02 && e.far === 0 && e.lp > 15000, 'near mode at 20 m: quiet and natural, no radio');
  await putA(0, EO, 185); await sleep(1500); e = await ear(); assert.ok(!e || e.gain === 0, 'past 30 m a near voice is not heard');
  await A.evaluate(() => G.Voice.micSet(2)); await until(B, `G.Voice.wide.has(${a})`, 'everywhere again');
  // a wall of voxels between the two
  await putA(0, EO, 20); e = await ear(); assert.equal(e.wall, 0); const open0 = e.gain;
  await B.evaluate(() => { const w = G.Walk.w, id = w.bid(1, '#808080'), q = []; for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) for (let z = 9; z <= 11; z++) q.push([Math.floor(B0[0]) + x, Math.floor(G.Walk.cam.eye[1]) + y, Math.floor(B0[2]) + z, id]); G.Build.mode = 'add'; G.Build.setBlocks(q); G.Build.mode = 'look'; });
  await sleep(2500); e = await ear(); console.log('behind a wall', JSON.stringify(e)); assert.ok(Math.abs(e.wall - 3.3) < .05, 'three voxels of brick are counted, by what brick does to sound (SFX_AC: 1.1 a voxel)'); assert.ok(e.gain < open0 * .8 && e.lp < 5000, 'a wall muffles the voice');
  if (SHOTS) { await A.evaluate(() => { HOLD[2] -= 8; }); await B.evaluate(() => { G.Build.undoLast(); G.Net.sel = 'p1'; G.Net.ui(); }); await sleep(4000); await shot(B, 'voice-talking'); await B.evaluate(() => { G.Net.sel = ''; G.Net.ui(); }); }

  // ----- B does not want to hear A -----
  // read in the same task as the tap: "at once" means before any frame or message (later the owner stops sending and the ear may go)
  const gm = await B.evaluate(a => { G.Net.sel = 'p' + a; G.Net.ui(); document.querySelector('#netm [data-act=net-vm]').click(); const e = [...G.Voice.ears.values()].find(e => e.pid === a); return e ? e.gain : null; }, a);
  assert.equal(gm, 0, 'muted at once on B\'s side');
  await until(host, `[...G.Voice.links.values()].find(L => L.P.pid === ${b}).m.has(${a})`, 'the owner is told'); await until(B, `![...G.Voice.links.values()][0].slot.includes(${a})`, 'and stops sending A to B');
  assert.ok(await B.evaluate(a => /🔇/.test(document.querySelector(`#netl [data-pk=p${a}]`).textContent) && document.querySelector('#netm [data-act=net-vm]').classList.contains('on'), a), 'the list and the menu show it');
  if (SHOTS) await shot(B, 'voice-muted-player');
  const r0 = (await stats(B)).recv; await sleep(3000); const r1 = (await stats(B)).recv; assert.ok(r1 - r0 < 1500, 'a muted voice does not travel: ' + (r1 - r0));
  await B.evaluate(() => { document.querySelector('#netm [data-act=net-vm]').click(); G.Net.sel = ''; G.Net.ui(); }); await until(B, `[...G.Voice.links.values()][0].slot.includes(${a})`, 'unmuted: A is back'); await hears(B, a, 'B hears A again');
  assert.deepEqual(await B.evaluate(() => JSON.parse(localStorage.getItem('hsh.vmute'))), [], 'the choice is kept on the device');

  // ----- B switches all the sound off, the owner talks too -----
  await host.evaluate(() => G.Voice.micSet(2)); await until(A, 'G.Voice.talk.has(0)', 'A sees the owner talking'); await hears(A, 0, 'A hears the owner'); await hears(B, 0, 'B hears the owner');
  assert.deepEqual(await B.evaluate(() => [...G.Voice.links.values()][0].slot.slice().sort()), [-1, 0, a].sort(), 'two voices in two slots');
  await B.evaluate(() => document.querySelector('#netl [data-act=net-vspk]').click());
  await until(B, `[...G.Voice.links.values()][0].slot.every(x => x === -1)`, 'sound off: nothing is sent to B'); assert.ok(await B.evaluate(() => [...G.Voice.ears.values()].every(e => e.g.gain.value === 0 || e.gain === 0)));
  if (SHOTS) await shot(B, 'voice-sound-off');
  await B.evaluate(() => document.querySelector('#netl [data-act=net-vspk]').click()); await until(B, `[...G.Voice.links.values()][0].slot.includes(0)`, 'sound on again');
  // B talks as well: three voices, everybody hears the two others
  await B.evaluate(() => G.Voice.micSet(2)); await hears(A, b, 'A hears B'); await hears(host, b, 'the owner hears B'); await hears(A, 0, 'A hears the owner at the same time');

  // ----- A switches the microphone off -----
  await A.evaluate(() => document.querySelector('#netl [data-act=net-vmic]').click());   // the third tap
  await until(host, `![...G.Voice.links.values()].find(L => L.P.pid === ${b}).slot.includes(${a}) && !G.Voice.talk.has(${a})`, 'A is out of the slots and no longer talking');
  assert.deepEqual(await A.evaluate(() => [!!G.Voice.mic, document.querySelector('#netl [data-act=net-vmic]').classList.contains('off')]), [false, true]);
  const t0 = (await stats(A)).sent; await sleep(2500); assert.ok((await stats(A)).sent - t0 < 600, 'a microphone that is off sends nothing');

  // ----- a reloaded guest gets its lines back, with the microphone it had on -----
  await B.evaluate(() => { clearInterval(BT); }); await B.reload({ waitUntil: 'domcontentloaded', timeout: 0 });   // (three pages run at once: the big page takes longer than 30 s to load again on a small CI machine)
  await until(B, 'window.G && G.Net.inWorld && G.Net.st === "on"', 'B is back'); await B.evaluate(() => G.Sfx.init());
  await until(B, linked, 'B has a line again'); await until(B, '!!G.Voice.mic && G.Voice.mode === 2', 'and the microphone that was on, in the same state'); await until(host, 'G.Voice.links.size === 2 && [...G.Voice.links.values()].every(L => L.ok)', 'the owner has two lines again');
  const b2 = await host.evaluate(() => Math.max(...G.Net.players.keys())); await hears(B, 0, 'B hears the owner after the reload'); await hears(A, b2, 'A hears B after the reload');

  // ----- the end of a session lets everything go -----
  await host.evaluate(() => G.Net.stop()); await until(host, '!G.Voice.links.size && !G.Voice.mic && !G.Voice.ears.size', 'the owner lets the microphone and the lines go');
  await A.evaluate(() => { G.Net.stop(); }); await until(A, '!G.Voice.links.size && !G.Voice.ears.size', 'a guest too');
  console.log('voice ok');
} finally { await browser.close(); server.close(); }

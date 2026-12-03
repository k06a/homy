// Memory leak hunt: long play sessions in headless Chrome, measured after every round.
//   (POW=<1-14>: the power of the charges of boom; every round prints the peak it held)
//   node tools/leak.soak.mjs [scenario ...]      scenarios: walk drive taxi map boom vis net (default: all but net)
// Env: PAGE (an html file, default index.html; a MINIFY=0 build gives readable names in heap snapshots), CYC (rounds per scenario, 6),
//      PHONE=1 (iPhone user agent: the small budget, no LodPool worker), SNAP=1 (heap snapshots of the second and the last round,
//      compared by constructor), OUT (folder for soak.json, default tmp/soak), SEED (20261129).
// What is counted, after two forced garbage collections:
//  - the JS heap of the page and of every worker (CDP Runtime.getHeapUsage), array buffers outside the heap, WebAssembly memories;
//  - WebGL: buffers, textures (bytes estimated from their formats), renderbuffers, framebuffers, programs, vertex arrays;
//  - live objects of the platform, by FinalizationRegistry: workers, audio contexts and nodes, peer connections, data channels,
//    web sockets, 2D canvases (and their pixels), image bitmaps, object URLs; timers (intervals, pending timeouts, frames asked);
//  - listeners on window and document, DOM nodes and listeners (CDP Memory.getDOMCounters), storage (navigator.storage, localStorage);
//  - a census of the game: the size of every Map, Set, array and typed array reachable from G within four steps.
// A round of a scenario should leave the page where the round before left it; what grows round after round is printed.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { retained } from './heapdom.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = process.env.PAGE || path.join(ROOT, 'index.html'), CYC = +(process.env.CYC || 6), PHONE = !!process.env.PHONE, SNAP = !!process.env.SNAP;
const OUT = process.env.OUT || path.join(ROOT, 'tmp/soak'), SEED = +(process.env.SEED || 20261129), MB = 1048576;
const ALL = ['walk', 'drive', 'taxi', 'map', 'mapfar', 'boom', 'vis'], SCEN = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- the page over http (a secure context, as on the site) and a small MQTT meeting point for the net scenario ----------
const html = fs.readFileSync(PAGE);
const subs = new Map();
const server = http.createServer((q, r) => {
  const u = q.url.split('?')[0].split('#')[0];
  if (u === '/' || u === '/index.html') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return r.end(html); }
  const f = path.join(ROOT, path.normalize(u).replace(/^(\.\.[/\\])+/, ''));
  if (f.startsWith(ROOT) && fs.existsSync(f) && fs.statSync(f).isFile()) { r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); return r.end(fs.readFileSync(f)); }
  r.writeHead(404); r.end();
});
server.on('upgrade', (req, sock) => {   // MQTT 3.1.1 at QoS 0 over a WebSocket (as in net.test.mjs)
  const key = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${key}\r\nSec-WebSocket-Protocol: mqtt\r\n\r\n`);
  let buf = Buffer.alloc(0), mq = Buffer.alloc(0);
  const send = b => { const h = b.length < 126 ? Buffer.from([0x82, b.length]) : Buffer.from([0x82, 126, b.length >> 8, b.length & 255]); try { sock.write(Buffer.concat([h, b])); } catch (e) {} };
  const packet = (type, body) => {
    if (type === 1) send(Buffer.from([0x20, 2, 0, 0]));
    else if (type === 8) { const tl = body.readUInt16BE(2), t = body.subarray(4, 4 + tl).toString(); if (!subs.has(t)) subs.set(t, new Set()); subs.get(t).add(send); send(Buffer.from([0x90, 3, body[0], body[1], 0])); }
    else if (type === 3) { const tl = body.readUInt16BE(0), t = body.subarray(2, 2 + tl).toString(); const len = []; let r = body.length; do { let b = r & 127; r >>= 7; if (r) b |= 128; len.push(b); } while (r); const pk = Buffer.concat([Buffer.from([0x30, ...len]), body]); for (const s of subs.get(t) || []) s(pk); }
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
      for (;;) { if (mq.length < 2) break; let l = 0, sh = 0, i = 1, more = true; while (more && i < mq.length) { l |= (mq[i] & 127) << sh; sh += 7; more = (mq[i++] & 128) !== 0; } if (more || mq.length < i + l) break; const type = mq[0] >> 4, body = mq.subarray(i, i + l); mq = mq.subarray(i + l); packet(type, body); }
    }
  });
  sock.on('close', () => { for (const s of subs.values()) s.delete(send); }); sock.on('error', () => {});
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port, URL0 = `http://127.0.0.1:${PORT}/`;

// ---------- the counters put into the page before any of its code runs ----------
export const HOOK = (phone, port) => {
  const L = window.__L = { gl: { buf: 0, nbuf: 0, tex: 0, ntex: 0, rb: 0, nrb: 0, fb: 0, prog: 0, sh: 0, vao: 0, q: 0 }, live: {}, made: {}, lis: {}, iv: new Map(), to: new Set(), raf: 0, urls: new Set(), mems: [], cvs: [] };
  const reg = new FinalizationRegistry(k => { L.live[k]--; });
  const born = (o, k) => { L.live[k] = (L.live[k] || 0) + 1; L.made[k] = (L.made[k] || 0) + 1; reg.register(o, k); return o; };
  L.born = born;
  // ---- WebGL ----
  const BPP = { 0x8058: 4, 0x8C43: 4, 0x881A: 8, 0x8814: 16, 0x8229: 1, 0x822B: 2, 0x822D: 2, 0x822E: 4, 0x8230: 8, 0x822F: 4, 0x81A5: 2, 0x81A6: 4, 0x8CAC: 4, 0x88F0: 4, 0x8CAD: 8, 0x8D62: 2, 0x8D48: 1, 0x1908: 4, 0x1907: 3, 0x1909: 1, 0x190A: 2, 0x1906: 1, 0x8051: 3, 0x8C3A: 4, 0x8D7C: 16, 0x8D70: 16, 0x8D76: 4, 0x8D88: 8, 0x8D8E: 4, 0x8D94: 4, 0x8D82: 16, 0x8D7D: 4 };
  for (const C of [window.WebGL2RenderingContext && WebGL2RenderingContext.prototype, window.WebGLRenderingContext && WebGLRenderingContext.prototype].filter(Boolean)) {
    const G = L.gl, bsz = new WeakMap(), tsz = new WeakMap(), rsz = new WeakMap(), st = new WeakMap();
    const S = gl => { let s = st.get(gl); if (!s) st.set(gl, s = { buf: {}, unit: 0, tex: {}, rb: null }); return s; };
    C.bindBuffer = (o => function (t, b) { S(this).buf[t] = b; return o.call(this, t, b); })(C.bindBuffer);
    C.bufferData = (o => function (t, d) { const b = S(this).buf[t], n = typeof d === 'number' ? d : d ? d.byteLength : 0; if (b) { G.buf += n - (bsz.get(b) || 0); if (!bsz.has(b)) G.nbuf++; bsz.set(b, n); } return o.apply(this, arguments); })(C.bufferData);
    C.deleteBuffer = (o => function (b) { if (b && bsz.has(b)) { G.buf -= bsz.get(b); G.nbuf--; bsz.delete(b); } return o.call(this, b); })(C.deleteBuffer);
    C.activeTexture = (o => function (u) { S(this).unit = u; return o.call(this, u); })(C.activeTexture);
    C.bindTexture = (o => function (t, x) { const s = S(this); s.tex[s.unit + ':' + t] = x; return o.call(this, t, x); })(C.bindTexture);
    const tset = (gl, t, key, n) => { const s = S(gl), tg = t >= 0x8515 && t <= 0x851A ? 0x8513 : t, x = s.tex[s.unit + ':' + tg]; if (!x) return; let m = tsz.get(x); if (!m) { tsz.set(x, m = new Map()); G.ntex++; } G.tex += n - (m.get(key) || 0); m.set(key, n); };
    const dims = s => s ? [s.videoWidth || s.naturalWidth || s.displayWidth || s.width || 0, s.videoHeight || s.naturalHeight || s.displayHeight || s.height || 0] : [0, 0];
    C.texImage2D = (o => function (t, lv, ifmt) { try { let w, h; if (arguments.length >= 8) { w = arguments[3]; h = arguments[4]; } else [w, h] = dims(arguments[5]); tset(this, t, t + ':' + lv, w * h * (BPP[ifmt] || 4)); } catch (e) {} return o.apply(this, arguments); })(C.texImage2D);
    C.texStorage2D = (o => function (t, lv, ifmt, w, h) { tset(this, t, 's', w * h * (BPP[ifmt] || 4) * (lv > 1 ? 4 / 3 : 1)); return o.apply(this, arguments); })(C.texStorage2D);
    C.texImage3D && (C.texImage3D = (o => function (t, lv, ifmt, w, h, d) { tset(this, t, t + ':' + lv, w * h * d * (BPP[ifmt] || 4)); return o.apply(this, arguments); })(C.texImage3D));
    C.texStorage3D && (C.texStorage3D = (o => function (t, lv, ifmt, w, h, d) { tset(this, t, 's', w * h * d * (BPP[ifmt] || 4)); return o.apply(this, arguments); })(C.texStorage3D));
    C.deleteTexture = (o => function (x) { const m = x && tsz.get(x); if (m) { for (const n of m.values()) G.tex -= n; G.ntex--; tsz.delete(x); } return o.call(this, x); })(C.deleteTexture);
    C.bindRenderbuffer = (o => function (t, x) { S(this).rb = x; return o.call(this, t, x); })(C.bindRenderbuffer);
    const rbs = (gl, w, h, f, n) => { const x = S(gl).rb; if (!x) return; const v = w * h * (BPP[f] || 4) * (n || 1); if (!rsz.has(x)) G.nrb++; G.rb += v - (rsz.get(x) || 0); rsz.set(x, v); };
    C.renderbufferStorage = (o => function (t, f, w, h) { rbs(this, w, h, f, 1); return o.apply(this, arguments); })(C.renderbufferStorage);
    C.renderbufferStorageMultisample && (C.renderbufferStorageMultisample = (o => function (t, n, f, w, h) { rbs(this, w, h, f, Math.max(1, n)); return o.apply(this, arguments); })(C.renderbufferStorageMultisample));
    C.deleteRenderbuffer = (o => function (x) { if (x && rsz.has(x)) { G.rb -= rsz.get(x); G.nrb--; rsz.delete(x); } return o.call(this, x); })(C.deleteRenderbuffer);
    for (const [mk, dl, k] of [['createFramebuffer', 'deleteFramebuffer', 'fb'], ['createProgram', 'deleteProgram', 'prog'], ['createShader', 'deleteShader', 'sh'], ['createVertexArray', 'deleteVertexArray', 'vao'], ['createQuery', 'deleteQuery', 'q']]) {
      if (!C[mk]) continue; const ls = new WeakSet();
      C[mk] = (o => function () { const x = o.apply(this, arguments); if (x) { ls.add(x); G[k]++; } return x; })(C[mk]);
      C[dl] = (o => function (x) { if (x && ls.has(x)) { ls.delete(x); G[k]--; } return o.apply(this, arguments); })(C[dl]);
    }
  }
  // ---- live platform objects ----
  const sub = (name, k) => { const B = window[name]; if (!B) return; const S = class extends B { constructor(...a) { super(...a); born(this, k); } }; Object.defineProperty(S, 'name', { value: name }); window[name] = S; return S; };
  const WK = sub('Worker', 'worker'); if (WK) { const t = Worker.prototype.terminate; WK.prototype.terminate = function () { if (!this.__t) { this.__t = 1; L.made.workerEnd = (L.made.workerEnd || 0) + 1; } return t.call(this); }; }
  sub('AudioContext', 'actx'); sub('webkitAudioContext', 'actx'); sub('OfflineAudioContext', 'offactx');
  sub('RTCPeerConnection', 'pc'); sub('WebSocket', 'ws'); sub('OffscreenCanvas', 'ocanvas'); sub('MediaStream', 'mstream');
  sub('Image', 'img'); sub('Audio', 'audioEl');
  if (window.RTCPeerConnection) { const c = RTCPeerConnection.prototype.createDataChannel; RTCPeerConnection.prototype.createDataChannel = function () { return born(c.apply(this, arguments), 'dc'); }; }
  if (window.BaseAudioContext) for (const k of Object.getOwnPropertyNames(BaseAudioContext.prototype)) {
    if (!/^create(?!Buffer$|PeriodicWave$)/.test(k)) continue; const f = BaseAudioContext.prototype[k]; if (typeof f !== 'function') continue;
    BaseAudioContext.prototype[k] = function () { return born(f.apply(this, arguments), 'anode'); };
  }
  if (window.AudioContext) { const f = AudioContext.prototype.createMediaStreamSource; if (f) AudioContext.prototype.createMediaStreamSource = function () { return born(f.apply(this, arguments), 'anode'); }; }
  if (window.BaseAudioContext) { const f = BaseAudioContext.prototype.createBuffer; BaseAudioContext.prototype.createBuffer = function (ch, n) { const b = f.apply(this, arguments); L.live.abufB = (L.live.abufB || 0); born(b, 'abuf'); return b; }; }
  const ce = Document.prototype.createElement; Document.prototype.createElement = function (t) { const e = ce.apply(this, arguments); if (/^canvas$/i.test(t)) { born(e, 'canvas'); L.cvs.push(new WeakRef(e)); } return e; };
  const cib = window.createImageBitmap; if (cib) window.createImageBitmap = function () { return cib.apply(this, arguments).then(b => born(b, 'bitmap')); };
  const cu = URL.createObjectURL, ru = URL.revokeObjectURL; URL.createObjectURL = function (o) { const u = cu.call(URL, o); L.urls.add(u); return u; }; URL.revokeObjectURL = function (u) { L.urls.delete(u); return ru.call(URL, u); };
  // WebAssembly memories (the core, the kernels; a Memory is reachable from the exports of its instance)
  const WA = WebAssembly, keep = m => { if (m instanceof WA.Memory) L.mems.push(new WeakRef(m)); };
  const IN = WA.Instance; WA.Instance = function (m, i) { const x = new IN(m, i); born(x, 'wasm'); for (const v of Object.values(x.exports)) keep(v); return x; }; WA.Instance.prototype = IN.prototype;
  const MM = WA.Memory; WA.Memory = function (d) { const m = new MM(d); keep(m); return m; }; WA.Memory.prototype = MM.prototype;
  const wi = WA.instantiate; WA.instantiate = function () { return wi.apply(WA, arguments).then(r => { const x = r.instance || r; born(x, 'wasm'); for (const v of Object.values(x.exports)) keep(v); return r; }); };
  // ---- timers ----
  const si = window.setInterval, ci = window.clearInterval, sto = window.setTimeout, cto = window.clearTimeout, ra = window.requestAnimationFrame, ca = window.cancelAnimationFrame;
  window.setInterval = function (f, ms) { const id = si.apply(window, arguments); L.iv.set(id, (new Error().stack || '').split('\n').slice(2, 4).join(' ').replace(/https?:\/\/[^)\s]+\//g, '').slice(0, 160) + ' @' + ms); return id; };
  window.clearInterval = function (id) { L.iv.delete(id); return ci.call(window, id); };
  window.setTimeout = function (f, ms, ...a) { let id; const g = typeof f === 'function' ? function () { L.to.delete(id); return f.apply(this, arguments); } : f; id = sto.call(window, g, ms, ...a); L.to.add(id); return id; };
  window.clearTimeout = function (id) { L.to.delete(id); return cto.call(window, id); };
  // ---- listeners on the long-lived targets ----
  const lk = new WeakMap(), long = t => t === window || t === document || t === document.documentElement || t === document.body || t === window.visualViewport || (window.screen && t === screen.orientation) || t instanceof MediaQueryList;
  const ae = EventTarget.prototype.addEventListener, re = EventTarget.prototype.removeEventListener;
  const lab = (t, ty) => (t === window ? 'window' : t === document ? 'document' : t.constructor.name) + ':' + ty;
  EventTarget.prototype.addEventListener = function (ty, fn, o) { try { if (fn && long(this)) { let m = lk.get(this); if (!m) lk.set(this, m = new Set()); const k = ty + '|' + (typeof o === 'object' ? !!(o && o.capture) : !!o); let s = m[k]; if (!s) s = m[k] = new Set(); if (!s.has(fn)) { s.add(fn); const l = lab(this, ty); L.lis[l] = (L.lis[l] || 0) + 1; } } } catch (e) {} return ae.apply(this, arguments); };
  EventTarget.prototype.removeEventListener = function (ty, fn, o) { try { const m = lk.get(this), k = ty + '|' + (typeof o === 'object' ? !!(o && o.capture) : !!o), s = m && m[k]; if (s && s.delete(fn)) L.lis[lab(this, ty)]--; } catch (e) {} return re.apply(this, arguments); };
  if (phone) Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => undefined });
  if (port) { localStorage.setItem('hsh.netb', JSON.stringify([`ws://127.0.0.1:${port}/mqtt`])); localStorage.setItem('hsh.netice', '[]'); }
  localStorage.setItem('hsh.lang', '"en"'); localStorage.setItem('hsh.seen', '99999');
  // ---- the census: every Map, Set, array and typed array reachable from G within a few steps ----
  L.census = (maxD = 4) => {
    const out = {}, seen = new WeakSet(); let budget = 200000;
    const size = v => v instanceof Map || v instanceof Set ? v.size : Array.isArray(v) ? v.length : ArrayBuffer.isView(v) ? v.byteLength : v instanceof ArrayBuffer ? v.byteLength : -1;
    const walk = (o, p, d) => {
      if (!o || typeof o !== 'object' || seen.has(o) || --budget < 0) return; seen.add(o);
      if (o instanceof Node || o === window || o instanceof WebGLRenderingContext || o instanceof WebGL2RenderingContext || o instanceof WebAssembly.Memory) return;
      const n = size(o); if (n >= 0) { out[p] = n; return; }
      if (d >= maxD || o instanceof Promise || o instanceof WeakMap || o instanceof WeakSet) return;
      let ks; try { ks = Object.keys(o); } catch (e) { return; }
      if (ks.length > 400) { out[p + '{}'] = ks.length; return; }
      for (const k of ks) { const ds = Object.getOwnPropertyDescriptor(o, k); if (!ds || !('value' in ds)) continue; const v = ds.value; if (v && typeof v === 'object') walk(v, p + '.' + k, d + 1); }
    };
    const ks = Object.keys(window.G || {}), first = ['Walk', 'Town', 'Life', 'Folk', 'Net'];   // the owners first: a land is named Walk.w, not MeshW.land
    for (const k of [...first.filter(k => ks.includes(k)), ...ks.filter(k => !first.includes(k))]) { const v = G[k]; if (v && typeof v === 'object') walk(v, k, 1); }
    return out;
  };
  L.read = async () => {
    let wasm = 0, nmem = 0; L.mems = L.mems.filter(r => { const m = r.deref(); if (m) { wasm += m.buffer.byteLength; nmem++; } return !!m; });
    let cpx = 0, ncv = 0; L.cvs = L.cvs.filter(r => { const c = r.deref(); if (c) { cpx += c.width * c.height * 4; ncv++; } return !!c; });
    let st = 0; try { st = (await navigator.storage.estimate()).usage || 0; } catch (e) {}
    let ls = 0; const lsk = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), n = k.length + (localStorage.getItem(k) || '').length; ls += n; lsk[k] = n; }
    const dom = {}; for (const e of document.querySelectorAll('*')) { const k = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : ''); dom[k] = (dom[k] || 0) + 1; }
    let ss = 0; for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i); ss += k.length + (sessionStorage.getItem(k) || '').length; }
    const lis = {}; let nlis = 0; for (const [k, v] of Object.entries(L.lis)) if (v) { lis[k] = v; nlis += v; }
    return { gl: { ...L.gl }, live: { ...L.live }, made: { ...L.made }, lis, nlis, iv: L.iv.size, ivs: [...L.iv.values()], to: L.to.size, lsk, dom, urls: L.urls.size, wasm, nmem, cpx, ncv, storage: st, ls, ss };
  };
};

// ---------- the browser ----------
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=480,360',
    '--disable-features=WebRtcHideLocalIpsWithMdns', '--allow-loopback-in-peer-connection', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
});
const pages = [];
async function open(url, name, phone) {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => { errs.push(e.message); if (errs.length < 6) console.log(`[${name} pageerror]`, (e.stack || e.message).slice(0, 600)); });
  page.on('console', m => { const t = m.text(); if (t.startsWith('SOAK ')) console.log(t); });
  page.on('error', e => console.log(`[${name} crashed]`, e && e.message));
  if (phone) await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
  await page.setViewport({ width: 480, height: 360, deviceScaleFactor: 1, hasTouch: true });
  await page.evaluateOnNewDocument(HOOK, phone, PORT);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 0 });
  const cdp = await page.createCDPSession(); await cdp.send('Performance.enable');
  const ev = (js, ...a) => page.evaluate(js, ...a);
  const until = async (js, what, ms = 300000) => { const t = Date.now(); let err = ''; for (;;) { const v = await ev(js).catch(e => { err = e.message; return false; }); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + what + (err ? ' (' + err.slice(0, 400) + ')' : '')); await sleep(400); } };
  const P = { page, cdp, ev, until, errs, name };
  pages.push(P); return P;
}

// what a worker is, asked inside it: a copy of the game (far tiles and columns, the mesher's land) or a small one of a single purpose
const WKIND = `(() => { try { return typeof LodPool !== 'undefined' ? 'game' : typeof Core !== 'undefined' ? 'mesh' : 'small'; } catch (e) { return 'small'; } })()`;
// everything counted, after the garbage is collected
// the most a round held at any moment (a spike kills a phone as surely as a leak): the heaps asked twice a second, nothing collected
function peak(T) {
  const top = { js: 0, ext: 0, wk: 0, all: 0 }; let on = true;
  const run = (async () => { while (on) { try {
    const u = await T.cdp.send('Runtime.getHeapUsage'); let wk = 0; for (const w of T.page.workers()) { try { const h = await w.client.send('Runtime.getHeapUsage'); wk += h.usedSize + (h.backingStorageSize || 0); } catch (e) {} }
    const js = u.usedSize / MB, ext = (u.backingStorageSize || 0) / MB; top.js = Math.max(top.js, js); top.ext = Math.max(top.ext, ext); top.wk = Math.max(top.wk, wk / MB); top.all = Math.max(top.all, js + ext + wk / MB);
  } catch (e) {} await sleep(500); } })();
  return async () => { on = false; await run; return top; };
}
async function measure(T, extra) {
  const { cdp, page } = T;
  for (let i = 0; i < 3; i++) { await cdp.send('HeapProfiler.collectGarbage'); await sleep(150); }
  const u = await cdp.send('Runtime.getHeapUsage'), dom = await cdp.send('Memory.getDOMCounters'), pm = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  await page.evaluate(() => { try { for (const w of G.LodPool.ws || []) w.postMessage({ t: 'mem', j: 0, dbg: 1 }); } catch (e) {} }); await sleep(1500);
  const r = await page.evaluate(() => window.__L.read());
  // every worker by itself: its JS heap, its buffers, and what it is (a copy of the game names its own count of what it holds)
  let wjs = 0, wext = 0, nw = 0; const ws = [];
  for (const w of page.workers()) { try { const c = w.client; await c.send('HeapProfiler.collectGarbage').catch(() => {}); await c.send('HeapProfiler.collectGarbage').catch(() => {}); const h = await c.send('Runtime.getHeapUsage'); wjs += h.usedSize; wext += h.backingStorageSize || 0; nw++;
    const k = await c.send('Runtime.evaluate', { expression: WKIND, returnByValue: true }).then(r => r.result.value, () => '?'); ws.push({ kind: k, js: h.usedSize / MB, ext: (h.backingStorageSize || 0) / MB }); } catch (e) {} }
  const g = await page.evaluate(() => { const L = window.__L, w = G.Walk.w, M = G.Mem; if (w) M.world = w.mem(); return { own: M.all ? { js: M.all() / 1048576, wk: (M.wk || 0) / 1048576, parts: Object.fromEntries(Object.entries(M.jsv).map(([k, v]) => [k, Math.round(v / 104857.6) / 10])), wtop: (G.LodPool.ws || []).map(w => (w.mtop || []).join(', ')), tk: M.dbg ? M.dbg() + ' || worker: ' + ((G.LodPool.ws || [])[0] || {}).mdbg : '', ren: G.LodPool.renN || 0 } : null, mem: M.mb(), gpu: M.gpu / 1048576, world: M.world / 1048576, cpu: M.cpu / 1048576, lvcpu: (M.texs.lv || 0) * .6 / 1048576, tex: (M.tex || 0) / 1048576, census: L.census(), q: G.Quality.cur(), state: G.Game.state, x: G.Walk.p && Math.round(G.Walk.p.x), z: G.Walk.p && Math.round(G.Walk.p.z) }; }).catch(e => ({ census: {}, err: e.message }));
  return {
    js: u.usedSize / MB, ext: (u.backingStorageSize || 0) / MB, emb: (u.embedderHeapUsedSize || 0) / MB, wjs: wjs / MB, wext: wext / MB, nworkers: nw, ws,
    nodes: dom.nodes, docs: dom.documents, domlis: dom.jsEventListeners, layout: pm.LayoutObjects,
    glbuf: r.gl.buf / MB, nglbuf: r.gl.nbuf, gltex: r.gl.tex / MB, ngltex: r.gl.ntex, glrb: r.gl.rb / MB, glfb: r.gl.fb, glprog: r.gl.prog, glvao: r.gl.vao,
    wasm: r.wasm / MB, nmem: r.nmem, canvas: r.cpx / MB, ncanvas: r.ncv, live: r.live, made: r.made, lis: r.lis, nlis: r.nlis, iv: r.iv, ivs: r.ivs, to: r.to, urls: r.urls,
    storage: r.storage / MB, ls: r.ls / 1024, ss: r.ss / 1024, lsk: r.lsk, dom: r.dom, ...g, ...extra,
  };
}

// a heap snapshot summed by constructor (or by type for strings, code, arrays of the engine)
async function snapshot(T, tag) {
  const { cdp } = T; let chunks = []; const on = e => chunks.push(e.chunk); cdp.on('HeapProfiler.addHeapSnapshotChunk', on);
  for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false, captureNumericValue: false }); cdp.off('HeapProfiler.addHeapSnapshotChunk', on);
  const txt = chunks.join(''); chunks = null; if (tag) fs.writeFileSync(path.join(OUT, tag + '.heapsnapshot'), txt);
  const s = JSON.parse(txt); s.ret = retained(s, 3);
  const m = s.snapshot.meta, F = m.node_fields.length, ti = m.node_fields.indexOf('type'), ni = m.node_fields.indexOf('name'), si = m.node_fields.indexOf('self_size'), types = m.node_types[0], agg = new Map();
  for (let i = 0; i < s.nodes.length; i += F) { const t = types[s.nodes[i + ti]], name = t === 'object' || t === 'native' || t === 'closure' ? (t === 'closure' ? 'ƒ ' : '') + s.strings[s.nodes[i + ni]].slice(0, 80) : '(' + t + ')', k = agg.get(name) || [0, 0]; k[0]++; k[1] += s.nodes[i + si]; agg.set(name, k); }
  agg.ret = s.ret; return agg;
}
// what grew between two snapshots, by the paths from G (retained sizes)
function retDiff(a, b, top = 25) {
  const rows = [...b.ret].map(([p, r]) => [p, r.ret - (a.ret.get(p) ? a.ret.get(p).ret : 0), r.ret]).filter(r => r[0] !== '(total)').sort((x, y) => y[1] - x[1]);
  console.log(`  retained by paths from G, round 1 → last (total ${f1(a.ret.get('(total)').ret / MB)} → ${f1(b.ret.get('(total)').ret / MB)} MB):`);
  for (const [p, d, r] of rows.slice(0, top)) if (d > 32768) console.log('   ', ((d / 1024).toFixed(0) + ' KB').padStart(9), ' now', ((r / 1024).toFixed(0) + ' KB').padStart(9), p);
}
function snapDiff(a, b, top = 25) {
  const rows = []; for (const [k, v] of b) { const o = a.get(k) || [0, 0]; rows.push([k, v[0] - o[0], v[1] - o[1], v[0], v[1]]); }
  for (const [k, o] of a) if (!b.has(k)) rows.push([k, -o[0], -o[1], 0, 0]);
  const byN = rows.slice().sort((x, y) => y[1] - x[1]).slice(0, top), byB = rows.slice().sort((x, y) => y[2] - x[2]).slice(0, top);
  return { byN, byB };
}

// ---------- reading the rounds: what grows ----------
const NUM = ['js', 'ext', 'wjs', 'wext', 'nodes', 'domlis', 'glbuf', 'nglbuf', 'gltex', 'ngltex', 'glrb', 'glfb', 'glprog', 'glvao', 'wasm', 'nmem', 'canvas', 'ncanvas', 'nlis', 'iv', 'to', 'urls', 'storage', 'ls', 'ss', 'mem', 'gpu', 'world'];
const f1 = v => typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(1)) : String(v);
function line(tag, s) {
  const lv = s.live || {};
  console.log(`${tag.padEnd(14)} js ${f1(s.js)} ext ${f1(s.ext)} wjs ${f1(s.wjs)}+${f1(s.wext)}/${s.nworkers}${(s.ws || []).length ? ' [' + s.ws.map(w => w.kind + ' ' + f1(w.js) + '+' + f1(w.ext)).join(', ') + ']' : ''} | gl buf ${f1(s.glbuf)}/${s.nglbuf} tex ${f1(s.gltex)}/${s.ngltex} rb ${f1(s.glrb)} fb ${s.glfb} prog ${s.glprog} vao ${s.glvao} | wasm ${f1(s.wasm)}/${s.nmem} cv ${f1(s.canvas)}/${s.ncanvas} | nodes ${s.nodes} domlis ${s.domlis} lis ${s.nlis} iv ${s.iv} to ${s.to} urls ${s.urls} | ` +
    Object.entries(lv).filter(([, v]) => v).map(([k, v]) => k + ' ' + v).join(' ') + ` | st ${f1(s.storage)} ls ${f1(s.ls)}K | game ${f1(s.mem)} (gpu ${f1(s.gpu)} world ${f1(s.world)}) q ${f1(s.q)} @${s.x},${s.z}`);
  // the game's own count of what JavaScript holds (Mem.js, Mem.wk) beside what the browser says of the same
  if (s.own) console.log(`${''.padEnd(14)} own count: page ${f1(s.own.js)} MB of ${f1(s.js + s.ext - s.world - (s.cpu || 0) - (s.lvcpu || 0))} [${Object.entries(s.own.parts).filter(e => e[1] >= .5).map(e => e[0] + ' ' + e[1]).join(', ')}] | workers ${f1(s.own.wk)} MB of ${f1(s.wjs + s.wext)} [${s.own.wtop.join(' | ')}] renewed ${s.own.ren}${s.own.tk ? ' | terrain KB: ' + s.own.tk : ''}`);
}
// the growth over the rounds after the first: a key grows when its last value is above the second round's by more than the noise and it
// never fell back to the start on the way
function growth(rows, from = 1) {
  if (rows.length < from + 2) return [];
  const a = rows[from], z = rows[rows.length - 1], out = [];
  const keys = new Set([...NUM, ...Object.keys(z.live || {}).map(k => 'live.' + k), ...Object.keys(z.lis || {}).map(k => 'lis.' + k), ...Object.keys(z.census || {}).map(k => 'c.' + k), ...Object.keys(z.lsk || {}).map(k => 'ls.' + k), ...Object.keys(z.dom || {}).map(k => 'dom.' + k)]);
  const get = (r, k) => k.startsWith('live.') ? (r.live || {})[k.slice(5)] || 0 : k.startsWith('lis.') ? (r.lis || {})[k.slice(4)] || 0 : k.startsWith('c.') ? (r.census || {})[k.slice(2)] || 0 : k.startsWith('ls.') ? (r.lsk || {})[k.slice(3)] || 0 : k.startsWith('dom.') ? (r.dom || {})[k.slice(4)] || 0 : r[k] || 0;
  for (const k of keys) {
    const s = rows.slice(from).map(r => get(r, k)), v0 = s[0], v1 = s[s.length - 1], d = v1 - v0;
    const noise = k.startsWith('dom.') ? 0 : k.startsWith('ls.') ? 256 : k.startsWith('c.') ? Math.max(8, v0 * .15) : /^(js|ext|wjs|wext|mem|gpu|world|glbuf|gltex|canvas|storage)$/.test(k) ? Math.max(1.5, v0 * .06) : Math.max(2, v0 * .05);
    let up = 0; for (let i = 1; i < s.length; i++) if (s[i] > s[i - 1]) up++;
    if (d > noise && up >= Math.ceil((s.length - 1) * .6) && Math.min(...s.slice(1)) >= v0) out.push({ k, v0, v1, d, per: d / (s.length - 1), s });
  }
  return out.sort((x, y) => (y.d / Math.max(1, y.v0)) - (x.d / Math.max(1, x.v0)));
}

// ---------- the game, ready to play ----------
const P0 = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
async function enter(T) {
  await T.until('window.G && G.UIStart && G.UIStart.demo && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the start screen');
  await T.ev((P, s) => { Object.assign(G.P, P); G.UIStart.setSeed(s); }, P0, SEED); await sleep(3000);
  await T.ev(() => G.Game.play()); await T.until('!!G.Walk.w && !!G.Walk.hud && G.Game.state === "walk"', 'the world'); await sleep(4000);
  await T.ev(() => {
    G.Law.harm = () => false;   // nobody is offended by the test
    const W = G.Walk;
    // the frames of play without drawing, until done() or max seconds of real time
    window.RUN = (done, max = 30, dt = 1 / 30) => { const w = W.w, t0 = performance.now(); let n = 0; while (performance.now() - t0 < max * 1000) { W.update(dt); w.update(W.p.x, W.p.y, W.p.z, 60); n++; if (done && done()) break; } return n; };
    // the land in view, built with the page yielding in between (workers and the mesher answer only then)
    window.LOAD = async (ms = 15000) => { const w = W.w, p = W.p, t = performance.now(); for (; performance.now() - t < ms;) { w.update(p.x, p.y, p.z, 60, w.fx, w.fz); if (w._idle) break; await new Promise(r => setTimeout(r, 0)); } return w._idle; };
    // settlements around, nearest first
    window.TOWNS = (R = 4) => { const T = W.w.T, p = W.p, G0 = 1600, out = []; for (let gz = -R; gz <= R; gz++) for (let gx = -R; gx <= R; gx++) { const X = Math.floor(p.x / G0) + gx, Z = Math.floor(p.z / G0) + gz; if (G.Settle.kmax(T, X, Z) < 0) continue; const s = G.Settle.cell(T, X, Z).s; if (s && s.name) out.push({ n: s.name, kind: s.kind, x: Math.round(s.x), z: Math.round(s.z), R: s.R, d: Math.hypot(s.x - p.x, s.z - p.z) }); } return out.sort((a, b) => a.d - b.d); };
    window.HOME = { x: W.p.x, y: W.p.y, z: W.p.z };
  });
  await T.ev(() => LOAD(40000)); await sleep(5000); await T.ev(() => LOAD(20000));   // everything in view before the first measure
}

// ---------- the scenarios: one round each ----------
const SC = {
  // walking: fly from town to town (the land loads and unloads around), then walk the streets of each for a while
  async walk(T, i) {
    if (!T.towns) { T.towns = (await T.ev(() => TOWNS(5))).slice(0, 5); console.log('towns', T.towns.map(t => `${t.n} (${t.kind}) ${Math.round(t.d)}`).join(', ')); }
    for (const t of [...T.towns, { x: Math.round(await T.ev(() => HOME.x)), z: Math.round(await T.ev(() => HOME.z)) }]) {
      await T.ev((x, z) => { const W = G.Walk, p = W.p; if (W.ride) G.Drive.exit(true); p.fly = true; p.x = x + 0.5; p.z = z + 0.5; p.y = Math.max(W.w.T.at(x, z) + 30, 60); p.vy = 0; RUN(null, .2); }, t.x, t.z);
      await T.ev(() => LOAD(20000));
      // down to the ground and a walk: forward a few seconds, turning
      await T.ev(() => { const W = G.Walk, p = W.p; p.fly = false; RUN(() => p.ground, 5); W.keys = { KeyW: true }; for (let k = 0; k < 4; k++) { p.yaw += 1.4; RUN(null, 1.2); } W.keys = {}; return 1; });
      await sleep(1500);   // a few real frames: the drawing side of each place
    }
  },
  // play as on a phone: a minute of real frames on foot by the house (the page draws, the workers answer), turning now and then
  async play(T, i) {
    await T.ev(() => { const W = G.Walk, p = W.p; if (W.ride) G.Drive.exit(true); p.fly = false; W.keys = { KeyW: true }; window.__turn = setInterval(() => { p.yaw += .5; }, 2500); });
    await sleep(60000);
    await T.ev(() => { clearInterval(window.__turn); G.Walk.keys = {}; }); await sleep(500);
  },
  // driving: a car of one's own put on the road between the towns next to the house, driven along it for two minutes of real time
  // with the player's own inputs (the same physics as a person at the wheel), away from home and back on alternate rounds
  async drive(T, i) {
    const r = await T.ev(async (i) => {
      const W = G.Walk, D = G.Drive, R = G.Roads, w = W.w, p = W.p; if (W.ride) D.exit(true);
      if (!window.ROAD) { const B = R.snap(w.T, HOME.x, HOME.z, 3000); if (!B) return 'no road'; window.ROAD = { x: B.x, z: B.z }; }
      p.fly = true; p.x = ROAD.x; p.z = ROAD.z; p.y = w.T.at(p.x, p.z) + 20; await LOAD(15000);
      let B = R.snap(w.T, ROAD.x, ROAD.z, 200); if (!B) return 'lost the road';
      const dir = i % 2 ? 1 : -1, at = k => { const r = B.r, j = Math.max(0, Math.min(r.n - 1, Math.floor(B.i) + k * dir)); return [r.px[j], r.pz[j]]; };
      const [tx, tz] = at(2), yaw = Math.atan2(tx - B.x, tz - B.z), y = G.Ground.at(B.x, B.z, w.T.at(B.x, B.z) + 4) ?? w.T.at(B.x, B.z) + 1;
      const c = D.own('car', null, B.x, y, B.z, yaw, 0); if (!c) return 'no car'; p.fly = false; D.enter({ u: c, n: 0, now: 1 }); RUN(() => !D.tr, 5);
      if (W.ride !== c) return 'not inside';
      let dist = 0, stuck = 0, vm = 0; const t0 = performance.now();
      while (performance.now() - t0 < 120000) {
        B = R.snap(w.T, c.x, c.z, 200) || B; const [gx, gz] = at(3), d = ((Math.atan2(gx - c.x, gz - c.z) - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, x0 = c.x, z0 = c.z;
        if (stuck >= 3) { W.keys = { KeyS: true }; RUN(null, 1); stuck = 0; }
        W.keys = { KeyW: Math.abs(d) < 1.2 || c.v < 10, [d > .08 ? 'KeyA' : d < -.08 ? 'KeyD' : 'x']: true }; RUN(null, .5);
        const m = Math.hypot(c.x - x0, c.z - z0); dist += m; vm = Math.max(vm, c.v || 0); stuck = m < 1 ? stuck + 1 : 0;
        await LOAD(250);
      }
      W.keys = { KeyS: true }; RUN(() => Math.abs(c.v) < 1, 5); W.keys = {}; D.exit(true); RUN(null, .5);
      const k = G.Town.cars.indexOf(c); if (k >= 0) G.Town.cars.splice(k, 1);
      return 'drove ' + Math.round(dist / 5) + ' m, up to ' + Math.round(vm / 5 * 3.6) + ' km/h';
    }, i);
    console.log('  drive:', r);
  },
  // a long taxi ride to a mark 1.5 km away and the next round back: called through the map, boarded, ridden to the end
  async taxi(T, i) {
    const r = await T.ev(async (i) => {
      const W = G.Walk, Tx = G.Taxi, D = G.Drive, p = W.p, B = G.BigMap; if (W.ride) D.exit(true); Tx.drop(); RUN(() => true);
      p.fly = false; const a = i * 2.4, x = Math.round(HOME.x + Math.cos(a) * 1500), z = Math.round(HOME.z + Math.sin(a) * 1500);
      B.open(); const k = G.Navi.add(W.w, x, z); B.edit(k); const btn = document.querySelector('#bmap [data-bm=taxi]'); if (!btn) { B.close(true); return 'no taxi button'; } btn.click(); B.close(true);
      if (Tx.st !== 1) return 'not called ' + Tx.st;
      RUN(() => Tx.st !== 1, 90); if (Tx.st !== 2) return 'did not arrive ' + Tx.st;
      const c = Tx.car, u = c.units[0], [sa, sb] = D.seatAB(u, 2), [bx, bz] = D.world(u, sa, Math.sign(sb) * (u.wid / 2 + 1.5)); p.x = bx; p.z = bz; p.y = c.y + 1; RUN(() => true);
      D.near = D.find(p); W.act('ride'); RUN(() => !D.tr, 5); if (Tx.st !== 3) return 'no ride ' + Tx.st;
      const t0 = performance.now(); while (performance.now() - t0 < 240000 && Tx.st === 3) { RUN(() => Tx.st !== 3, .5); await new Promise(r => setTimeout(r, 20)); }
      RUN(null, 1.5); const out = Tx.st; G.Navi.del && G.Navi.del(W.w, k); return 'ride ended st ' + out + ' after ' + Math.round((performance.now() - t0) / 1000) + ' s at ' + Math.round(Math.hypot(p.x - x, p.z - z)) + ' from the mark';
    }, i);
    console.log('  taxi:', r);
  },
  // the big map: open with the flight out of the body, zoom out far and in close (3D close in, 2D far), pan, close back into the eyes
  async map(T, i) {
    await T.ev(() => { G.BigMap.open(); });
    await sleep(1500);
    for (const z of [1, 4, 16, 64, 256, 64, 8, 1]) { await T.ev(z => { const B = G.BigMap; B.zoom(z, B.vw / 2, B.vh / 2); B.moved = true; }, z); await sleep(900); for (let k = 0; k < 3; k++) { await T.ev(k => { const B = G.BigMap; B.cx += B.vw / B.k * B.z * .4 * (k % 2 ? -1 : 1); B.cz += B.vh / B.k * B.z * .3; B.moved = true; }, k); await sleep(500); } }
    await T.ev(() => { const B = G.BigMap; B.cx = G.Walk.p.x; B.cz = G.Walk.p.z; B.moved = true; B.close(); }); await sleep(2500);
    // the top-down play view and back (the same flight)
    await T.ev(() => { const W = G.Walk; if (W.act) try { W.act('top'); } catch (e) {} }); await sleep(2000); await T.ev(() => { const W = G.Walk; if (W.act) try { W.act('top'); } catch (e) {} }); await sleep(1500);
  },
  // browsing the map far away: every round looks at ten new places a few kilometres apart (the world is endless, what was seen must not pile up)
  async mapfar(T, i) {
    await T.ev(() => { G.BigMap.open(); }); await sleep(1200);
    for (let k = 0; k < 10; k++) {
      const n = (i - 1) * 10 + k, a = n * 2.4, r = 3000 + n * 700;
      for (const z of [64, 8]) { await T.ev((a, r, z) => { const B = G.BigMap; B.cx = HOME.x + Math.cos(a) * r; B.cz = HOME.z + Math.sin(a) * r; B.zoom(z, B.vw / 2, B.vh / 2); B.moved = true; }, a, r, z); await sleep(1200); }
    }
    await T.ev(() => { const B = G.BigMap; B.cx = G.Walk.p.x; B.cz = G.Walk.p.z; B.moved = true; B.close(true); }); await sleep(1500);
  },
  // blasts: three charges by the house, the craters fall, then everything is undone (the world is back to how it was)
  async boom(T, i) {
    const r = await T.ev(async (i, POW) => {
      const W = G.Walk, w = W.w, p = W.p; if (W.ride) G.Drive.exit(true); p.fly = true; Object.assign(p, { x: HOME.x + 20, y: HOME.y + 30, z: HOME.z + 20, vy: 0 }); await LOAD(10000);
      const gy = (x, z) => { let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
      const put = (x, y, z, n) => { W.setMode('boom'); G.Boom.setPow(n); G.Boom.last = 0; const k = G.Boom.list.length; G.Build.tap({ x, y: y - 1, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y - 1, z) }); return G.Boom.list.length - k; };
      const h0 = G.Hist.at; let n = 0;
      for (let k = 0; k < 3; k++) { const x = Math.round(HOME.x + 14 + k * 7), z = Math.round(HOME.z + 10 - k * 5), y = gy(x, z); n += put(x, y, z, POW); RUN(null, 9); for (let s = 0; s < 60 && (G.Crash.jobs.size || G.Crash.bat); s++) { await new Promise(r => setTimeout(r, 200)); RUN(null, .2); } RUN(null, 2); }
      W.setMode('walk'); let u = 0; while (G.Hist.at > h0 && G.Hist.undo(w)) u++; RUN(null, 2);
      return n + ' charges, ' + u + ' undone';
    }, i, +(process.env.POW || 6));
    console.log('  boom:', r);
  },
  // out to the start screen and into the world again (a new land, terrain, workers' lands, sound, the start screen's preview)
  async reenter(T, i) {
    await T.ev(() => G.Walk.exit()); await T.until('G.Game.state === "start" && !!G.UIStart.demo', 'the start screen'); await sleep(6000);
    await T.ev(() => G.Game.play()); await T.until('!!G.Walk.w && !!G.Walk.hud && G.Game.state === "walk"', 'the world again'); await sleep(3000);
    await T.ev(() => { G.Law.harm = () => false; return LOAD(30000); }); await sleep(3000);
  },
  // the start screen: other seeds tried in the preview, then back to the first one (each preview is a land of its own)
  async preview(T, i) {
    if (await T.ev(() => G.Game.state) !== 'start') { await T.ev(() => G.Walk.exit()); await T.until('G.Game.state === "start" && !!G.UIStart.demo', 'the start screen'); }
    for (const sd of [SEED + i * 3 + 1, SEED + i * 3 + 2, SEED]) {
      await T.ev(sd => G.UIStart.setSeed(sd), sd); await sleep(4000);
      await T.until('!G.UIStart.regenT && !!G.UIStart.demo.world && !!G.UIStart.demo.land && G.UIStart.demo.land._idle', 'the preview', 120000).catch(e => console.log('  ' + e.message));
    }
  },
  // the tab hidden and shown again, ten times (the page is told the way a phone tells it when the game is minimised)
  async vis(T, i) {
    for (let k = 0; k < 10; k++) {
      for (const on of [true, false]) {
        await T.ev(on => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => on }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => on ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); if (on) dispatchEvent(new Event('blur')); else { dispatchEvent(new Event('focus')); dispatchEvent(new Event('pageshow')); } }, on);
        await sleep(on ? 1200 : 1500);
      }
    }
  },
};

// ---------- the run ----------
const all = {};
try {
  if (SCEN.some(s => s !== 'net')) {
    const T = await open(URL0, 'solo', PHONE); await enter(T);
    for (const sc of SCEN.filter(s => s !== 'net')) {
      if (!SC[sc]) { console.log('no scenario', sc); continue; }
      console.log(`\n== ${sc} (${CYC} rounds)`);
      const rows = all[sc] = []; let s0 = null;
      const m0 = await measure(T, { scen: sc, cyc: 0 }); rows.push(m0); line('  start', m0);
      for (let i = 1; i <= CYC; i++) {
        const t = Date.now(), pk = peak(T); await SC[sc](T, i); const top = await pk(); console.log(`  peak ${i}: page js ${f1(top.js)} buffers ${f1(top.ext)} | workers ${f1(top.wk)} | all ${f1(top.all)} MB (no collection, twice a second)`); const m = await measure(T, { scen: sc, cyc: i, sec: (Date.now() - t) / 1000 }); rows.push(m); line(`  round ${i} ${Math.round(m.sec)}s`, m);
        if (SNAP && i === 1) s0 = await snapshot(T, sc + '-1');
        if (SNAP && i === CYC && s0) { const s1 = await snapshot(T, sc + '-' + i), d = snapDiff(s0, s1); retDiff(s0, s1); console.log('  heap snapshot, round 1 → ' + CYC + ', most new objects:'); for (const [k, n, b, N, B] of d.byN.slice(0, 18)) console.log('   ', String(n).padStart(7), (b / 1024).toFixed(0).padStart(7) + ' KB', ' now', N, k); console.log('  most new bytes:'); for (const [k, n, b, N, B] of d.byB.slice(0, 12)) console.log('   ', (b / 1024).toFixed(0).padStart(7) + ' KB', String(n).padStart(7), ' now', (B / 1024).toFixed(0) + ' KB', k); }
      }
      const g = growth(rows); console.log(`  grows over rounds 1..${CYC}:`, g.length ? '' : 'nothing');
      for (const x of g.slice(0, 30)) console.log('   ', x.k.padEnd(48), f1(x.v0), '→', f1(x.v1), `(+${f1(x.per)}/round)`, x.s.map(f1).join(' '));
      const ivs = rows[rows.length - 1].ivs; if (rows[rows.length - 1].iv > rows[1].iv) console.log('  intervals:', ivs.join(' | '));
      fs.writeFileSync(path.join(OUT, 'soak.json'), JSON.stringify(all));
    }
    if (T.errs.length) console.log('page errors:', T.errs.slice(0, 5));
    if (process.env.WHO) await who(T);
    if (process.env.DROP) await drop(T);
  }
  if (SCEN.includes('net')) await netSoak();
} finally { await browser.close(); server.close(); }

// ---------- playing together: a guest joins and leaves, again and again; the owner's page is measured ----------
async function netSoak() {
  const H = await open(URL0, 'host', PHONE); await enter(H);
  await H.ev(() => G.Net.open()); await H.until('G.Net.role === "host" && G.Net.linked() >= 1', 'the owner at the meeting point');
  const link = await H.ev(() => G.Net.link());
  console.log(`\n== net (${CYC} rounds)`); const rows = all.net = []; let s0 = null;
  const m0 = await measure(H, { scen: 'net', cyc: 0 }); rows.push(m0); line('  start', m0);
  let Gs = null;
  for (let i = 1; i <= CYC; i++) {
    const t = Date.now();
    if (!Gs) { Gs = await open(link, 'guest', false); } else { await Gs.page.goto(link, { waitUntil: 'domcontentloaded', timeout: 0 }); await Gs.page.reload({ waitUntil: 'domcontentloaded', timeout: 0 }); }
    await H.until('G.Net.knocks.size >= 1 || G.Net.players.size >= 1', 'the knock', 120000);
    await H.ev(() => { const b = document.querySelector('#netk [data-act=net-yes]'); if (b) b.click(); });
    await Gs.until('G.Net.inWorld && G.Game.state === "walk" && G.Net.st === "on"', 'the guest in the world', 240000);
    await H.until('G.Net.players.size === 1', 'the owner sees the guest');
    await sleep(8000);   // play together a little: poses, the clock, life
    await Gs.ev(() => G.Walk.exit()); await H.until('G.Net.players.size === 0 && G.Net.peers.size === 0', 'the guest is gone', 60000); await sleep(3000);
    const m = await measure(H, { scen: 'net', cyc: i, sec: (Date.now() - t) / 1000 }); rows.push(m); line(`  round ${i} ${Math.round(m.sec)}s`, m);
    if (SNAP && i === 1) s0 = await snapshot(H, 'net-1');
    if (SNAP && i === CYC && s0) { const s1 = await snapshot(H, 'net-' + i), d = snapDiff(s0, s1); retDiff(s0, s1); console.log('  heap snapshot, most new objects:'); for (const [k, n, b, N] of d.byN.slice(0, 18)) console.log('   ', String(n).padStart(7), (b / 1024).toFixed(0).padStart(7) + ' KB', ' now', N, k); }
  }
  const g = growth(rows); console.log(`  grows over rounds 1..${CYC}:`, g.length ? '' : 'nothing');
  for (const x of g.slice(0, 30)) console.log('   ', x.k.padEnd(48), f1(x.v0), '→', f1(x.v1), `(+${f1(x.per)}/round)`, x.s.map(f1).join(' '));
  fs.writeFileSync(path.join(OUT, 'soak.json'), JSON.stringify(all));
}

// ---------- WHO=1: who holds the memory at the end, in the page and in every worker that is a copy of the game: the biggest holders by
// the paths from G (retained sizes, buffers outside the heap included: V8 counts a buffer's bytes on the node of its data) ----------
async function snapOf(cdp, file) {
  let chunks = []; const on = e => chunks.push(e.chunk); cdp.on('HeapProfiler.addHeapSnapshotChunk', on);
  for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false, captureNumericValue: false }); cdp.off('HeapProfiler.addHeapSnapshotChunk', on);
  const txt = chunks.join(''); chunks = null; fs.writeFileSync(file, txt); return JSON.parse(txt);
}
async function who(T) {
  const D = +process.env.WHO > 1 ? +process.env.WHO : 3, show = (tag, s) => {
    const r = retained(s, D); console.log(`\n== who holds ${tag}: ${f1((r.get('(total)') || { ret: 0 }).ret / MB)} MB in all`);
    for (const [p, v] of [...r].filter(x => x[0] !== '(total)').sort((a, b) => b[1].ret - a[1].ret).slice(0, 70)) if (v.ret > 262144) console.log('   ', ((v.ret / 1024).toFixed(0) + ' KB').padStart(10), p, ' ', v.type);
  };
  show('the page', await snapOf(T.cdp, path.join(OUT, 'who-page.heapsnapshot')));
  let k = 0; for (const w of T.page.workers()) { try { const h = await w.client.send('Runtime.getHeapUsage'); if (h.usedSize < 4 * MB) continue; await w.client.send('HeapProfiler.enable').catch(() => {}); show('worker ' + k, await snapOf(w.client, path.join(OUT, `who-worker${k}.heapsnapshot`))); k++; } catch (e) { console.log('  worker snapshot:', e.message); } }
}

// ---------- DROP=1: who holds the heap. At the end every big collection of the census is emptied in turn, biggest first, and the
// JS heap measured after a collection: the drop is about what that collection kept alive (the game is not usable afterwards) ----------
async function drop(T) {
  const gc = async () => { for (let i = 0; i < 3; i++) await T.cdp.send('HeapProfiler.collectGarbage'); return (await T.cdp.send('Runtime.getHeapUsage')).usedSize / MB; };
  const c = await T.ev(() => window.__L.census(5)), list = Object.entries(c).filter(([, n]) => n >= 50).sort((a, b) => b[1] - a[1]).slice(0, +process.env.DROP > 1 ? +process.env.DROP : 80);
  await T.ev(() => { G.Render.frame = () => {}; G.Walk.update = () => {}; });   // nothing runs any more
  let h = await gc(); console.log(`\n== drop: the JS heap ${f1(h)} MB; each line: what emptying it freed`); const out = [];
  for (const [p, n] of list) {
    const ok = await T.ev(p => { const k = p.split('.'); let o = G; for (let i = 0; i < k.length - 1; i++) { o = o && o[k[i]]; } const v = o && o[k[k.length - 1]]; if (!v) return 0; if (v.clear) v.clear(); else if (Array.isArray(v)) v.length = 0; else if (ArrayBuffer.isView(v)) o[k[k.length - 1]] = null; else return 0; return 1; }, p).catch(() => 0);
    if (!ok) continue; const h1 = await gc(); out.push([p, n, h - h1]); h = h1;
  }
  for (const [p, n, d] of out.sort((a, b) => b[2] - a[2]).slice(0, 40)) console.log('   ', (d * 1024).toFixed(0).padStart(7), 'KB', String(n).padStart(7), p);
}
